import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL } from '../api.js';

// STUN servers help browsers find each other on the internet.
// Some strict networks also need a TURN server (optional, set in .env).
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
if (import.meta.env.VITE_TURN_URL) {
  ICE.iceServers.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME,
    credential: import.meta.env.VITE_TURN_CREDENTIAL,
  });
}

const CHUNK = 16 * 1024; // files are sent in 16 KB pieces
export const MAX_FILE = 25 * 1024 * 1024; // 25 MB

/*
  How the call works (mesh):
  - Everyone connects to everyone else with an RTCPeerConnection.
  - The server (Socket.io) only passes the "offer / answer / candidate" messages.
  - Video + audio go directly between browsers, encrypted with DTLS-SRTP.
  - Chat + files go over an RTCDataChannel, also encrypted (DTLS).
*/
export default function useRoom(code, localStream, startMedia) {
  const [status, setStatus] = useState('connecting'); // connecting | joined | error
  const [error, setError] = useState('');
  const [peers, setPeers] = useState([]); // [{ id, name, stream, media }]
  const [media, setMedia] = useState(startMedia); // my { audio, video, screen }
  const [screenStream, setScreenStream] = useState(null);
  const [messages, setMessages] = useState([]);

  const socketRef = useRef(null);
  const peersRef = useRef(new Map()); // socketId -> peer object
  const joinedRef = useRef(new Map()); // socketId -> { name, media } for people who just joined
  const screenRef = useRef(null);
  const mediaRef = useRef(startMedia);
  const wbRef = useRef({ segments: [], onDraw: null, onClear: null, onReset: null });

  // ---------- small helpers ----------
  const addMessage = (m) => setMessages((list) => [...list, { id: crypto.randomUUID(), time: Date.now(), ...m }]);
  const system = (text) => addMessage({ system: true, text });

  const syncPeers = () =>
    setPeers([...peersRef.current.entries()].map(([id, p]) => ({ id, name: p.name, stream: p.stream, media: p.media })));

  // which track should I send for "audio" or "video"?
  const myTrack = (kind) => {
    if (kind === 'video' && screenRef.current) return screenRef.current.getVideoTracks()[0];
    return localStream?.getTracks().find((t) => t.kind === kind) || null;
  };

  const send = (to, data) => socketRef.current?.emit('signal', { to, data });

  // ---------- data channel: chat + files ----------
  const setupChannel = (peer, dc) => {
    dc.binaryType = 'arraybuffer';
    dc.bufferedAmountLowThreshold = 256 * 1024;
    peer.dc = dc;
    dc.onmessage = (e) => {
      if (typeof e.data !== 'string') {
        if (peer.file) {
          peer.file.chunks.push(e.data);
          peer.file.received += e.data.byteLength;
        }
        return;
      }
      const msg = JSON.parse(e.data);
      if (msg.type === 'chat') addMessage({ from: peer.name, text: msg.text });
      if (msg.type === 'file-start') peer.file = { ...msg, chunks: [], received: 0 };
      if (msg.type === 'file-end' && peer.file) {
        const f = peer.file;
        const url = URL.createObjectURL(new Blob(f.chunks, { type: f.mime || 'application/octet-stream' }));
        addMessage({ from: peer.name, file: { name: f.name, size: f.size, mime: f.mime, url } });
        peer.file = null;
      }
    };
  };

  // ---------- one connection per person ----------
  const createPeer = (id, name, iAmCaller) => {
    const info = joinedRef.current.get(id);
    const pc = new RTCPeerConnection(ICE);
    const peer = {
      pc,
      dc: null,
      name,
      stream: null,
      media: info?.media || { audio: true, video: true, screen: false },
      pending: [],
      file: null,
    };
    peersRef.current.set(id, peer);
    joinedRef.current.delete(id);

    if (iAmCaller) {
      // one audio + one video slot each, even if my camera is off (so screen share can use it later)
      for (const kind of ['audio', 'video']) pc.addTransceiver(myTrack(kind) || kind, { direction: 'sendrecv' });
      setupChannel(peer, pc.createDataChannel('data'));
    } else {
      pc.ondatachannel = (e) => setupChannel(peer, e.channel);
    }

    pc.onicecandidate = (e) => e.candidate && send(id, { candidate: e.candidate });
    pc.ontrack = (e) => {
      const others = peer.stream ? peer.stream.getTracks().filter((t) => t.kind !== e.track.kind) : [];
      peer.stream = new MediaStream([...others, e.track]);
      syncPeers();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') pc.restartIce?.();
    };

    syncPeers();
    return peer;
  };

  const removePeer = (id) => {
    const peer = peersRef.current.get(id);
    if (!peer) return;
    peer.pc.close();
    peersRef.current.delete(id);
    syncPeers();
    system(`${peer.name} left`);
  };

  // I joined: call everyone who is already in the room
  const callPeer = async (id, name) => {
    const peer = createPeer(id, name, true);
    const offer = await peer.pc.createOffer();
    await peer.pc.setLocalDescription(offer);
    send(id, { sdp: peer.pc.localDescription });
  };

  const handleSignal = async ({ from, user, data }) => {
    let peer = peersRef.current.get(from);
    try {
      if (data.sdp) {
        if (data.sdp.type === 'offer') {
          if (!peer) peer = createPeer(from, user.name, false);
          const pc = peer.pc;
          await pc.setRemoteDescription(data.sdp);
          // answer with my own audio/video in the same slots
          for (const t of pc.getTransceivers()) {
            t.direction = 'sendrecv';
            await t.sender.replaceTrack(myTrack(t.receiver.track.kind));
          }
          await pc.setLocalDescription(await pc.createAnswer());
          send(from, { sdp: pc.localDescription });
        } else if (peer) {
          await peer.pc.setRemoteDescription(data.sdp);
        }
        // add network info that arrived too early
        if (peer) {
          for (const c of peer.pending) await peer.pc.addIceCandidate(c).catch(() => {});
          peer.pending = [];
        }
      } else if (data.candidate && peer) {
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(data.candidate).catch(() => {});
        else peer.pending.push(data.candidate);
      }
    } catch (err) {
      console.error('Signal error', err);
    }
  };

  // ---------- connect to the room ----------
  useEffect(() => {
    const socket = io(API_URL, { auth: { token: localStorage.getItem('token') } });
    socketRef.current = socket;

    socket.on('connect', () => socket.emit('join-room', { code, media: mediaRef.current }));
    socket.on('connect_error', (err) => {
      setError(err.message || 'Could not connect to the server');
      setStatus('error');
    });
    socket.on('join-error', (msg) => {
      setError(msg);
      setStatus('error');
    });

    socket.on('all-users', (users) => {
      setStatus('joined');
      users.forEach((u) => {
        joinedRef.current.set(u.socketId, { name: u.user.name, media: u.media });
        callPeer(u.socketId, u.user.name);
      });
    });
    socket.on('user-joined', ({ socketId, user, media }) => {
      joinedRef.current.set(socketId, { name: user.name, media });
      system(`${user.name} joined`);
    });
    socket.on('signal', handleSignal);
    socket.on('user-left', removePeer);
    socket.on('media-state', ({ from, media }) => {
      const peer = peersRef.current.get(from);
      if (peer) {
        peer.media = media;
        syncPeers();
      }
    });

    // whiteboard
    socket.on('wb-history', (segments) => {
      wbRef.current.segments = segments;
      wbRef.current.onReset?.();
    });
    socket.on('wb-draw', (seg) => {
      wbRef.current.segments.push(seg);
      wbRef.current.onDraw?.(seg);
    });
    socket.on('wb-clear', ({ by }) => {
      wbRef.current.segments = [];
      wbRef.current.onClear?.();
      system(`${by} cleared the whiteboard`);
    });

    return () => {
      socket.disconnect();
      peersRef.current.forEach((p) => p.pc.close());
      peersRef.current.clear();
      screenRef.current?.getTracks().forEach((t) => t.stop());
      screenRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // ---------- controls ----------
  const updateMedia = (patch) => {
    const next = { ...mediaRef.current, ...patch };
    mediaRef.current = next;
    setMedia(next);
    socketRef.current?.emit('media-state', next);
  };

  const toggleAudio = () => {
    const track = localStream?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    updateMedia({ audio: track.enabled });
  };

  const toggleVideo = () => {
    const track = localStream?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    updateMedia({ video: track.enabled });
  };

  // put a new video track in every connection (camera <-> screen)
  const replaceVideo = (track) => {
    peersRef.current.forEach(({ pc }) => {
      const t = pc.getTransceivers().find((x) => x.receiver.track.kind === 'video');
      t?.sender.replaceTrack(track);
    });
  };

  const stopScreen = () => {
    screenRef.current?.getTracks().forEach((t) => t.stop());
    screenRef.current = null;
    setScreenStream(null);
    replaceVideo(localStream?.getVideoTracks()[0] || null);
    updateMedia({ screen: false });
  };

  const startScreen = async () => {
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenRef.current = screen;
      setScreenStream(screen);
      const track = screen.getVideoTracks()[0];
      track.onended = stopScreen; // the browser's own "Stop sharing" button
      replaceVideo(track);
      updateMedia({ screen: true });
    } catch {
      // user pressed cancel
    }
  };

  const sendChat = (text) => {
    const msg = JSON.stringify({ type: 'chat', text });
    peersRef.current.forEach(({ dc }) => dc?.readyState === 'open' && dc.send(msg));
    addMessage({ from: 'You', mine: true, text });
  };

  // send a file to everyone, piece by piece
  const sendFile = async (file) => {
    if (file.size > MAX_FILE) throw new Error('File is too big (max 25 MB)');
    const buffer = await file.arrayBuffer();
    const channels = [...peersRef.current.values()].map((p) => p.dc).filter((dc) => dc?.readyState === 'open');

    await Promise.all(
      channels.map(async (dc) => {
        dc.send(JSON.stringify({ type: 'file-start', name: file.name, size: file.size, mime: file.type }));
        for (let i = 0; i < buffer.byteLength; i += CHUNK) {
          if (dc.bufferedAmount > 1024 * 1024) {
            await new Promise((ok) => dc.addEventListener('bufferedamountlow', ok, { once: true }));
          }
          dc.send(buffer.slice(i, i + CHUNK));
        }
        dc.send(JSON.stringify({ type: 'file-end' }));
      })
    );

    const url = URL.createObjectURL(file);
    addMessage({ from: 'You', mine: true, file: { name: file.name, size: file.size, mime: file.type, url } });
  };

  // whiteboard actions
  const whiteboard = {
    ref: wbRef,
    draw: (seg) => {
      wbRef.current.segments.push(seg);
      socketRef.current?.emit('wb-draw', seg);
    },
    clear: () => {
      wbRef.current.segments = [];
      socketRef.current?.emit('wb-clear');
    },
  };

  return {
    status,
    error,
    peers,
    media,
    screenStream,
    messages,
    toggleAudio,
    toggleVideo,
    startScreen,
    stopScreen,
    sendChat,
    sendFile,
    whiteboard,
  };
}
