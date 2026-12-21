import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import useRoom from '../hooks/useRoom.js';
import VideoTile from '../components/VideoTile.jsx';
import Whiteboard from '../components/Whiteboard.jsx';
import ChatPanel from '../components/ChatPanel.jsx';

// Step 1: check the meeting exists. Step 2: camera check ("lobby"). Step 3: the call.
export default function Room() {
  const { code } = useParams();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(null); // { stream, media } after pressing "Join now"

  useEffect(() => {
    api(`/rooms/${code}`).then(setRoom).catch((e) => setError(e.message));
  }, [code]);

  // Stop camera and mic when leaving the page
  useEffect(() => () => joined?.stream?.getTracks().forEach((t) => t.stop()), [joined]);

  if (error)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-900 p-6 text-center text-white">
        <p className="text-5xl">😕</p>
        <h1 className="text-2xl font-bold">{error}</h1>
        <Link to="/" className="btn">Back to home</Link>
      </div>
    );
  if (!room) return <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-300">Loading meeting...</div>;
  if (!joined) return <Lobby room={room} onJoin={setJoined} />;
  return <Call room={room} stream={joined.stream} startMedia={joined.media} />;
}

// ---------- Lobby: preview camera before joining ----------
function Lobby({ room, onJoin }) {
  const { user } = useAuth();
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [media, setMedia] = useState({ audio: true, video: true, screen: false });
  const [note, setNote] = useState('');
  const [ready, setReady] = useState(false);
  const handedOver = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let mine = null;

    const start = async () => {
      // Try camera + mic, then mic only, then nothing
      const tries = [{ video: true, audio: true }, { audio: true }];
      for (const constraints of tries) {
        try {
          mine = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch {
          /* try the next one */
        }
      }
      if (cancelled) return mine?.getTracks().forEach((t) => t.stop());
      if (!mine) setNote('Camera and microphone are blocked. You can still join, chat and use the whiteboard.');
      else if (!mine.getVideoTracks().length) setNote('No camera found. Joining with microphone only.');
      setStream(mine);
      setMedia({ audio: !!mine?.getAudioTracks().length, video: !!mine?.getVideoTracks().length, screen: false });
      setReady(true);
    };
    start();

    return () => {
      cancelled = true;
      if (!handedOver.current) mine?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  const toggle = (kind) => {
    const track = kind === 'audio' ? stream?.getAudioTracks()[0] : stream?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMedia({ ...media, [kind]: track.enabled });
  };

  const join = () => {
    handedOver.current = true;
    onJoin({ stream, media });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 p-4">
      <div className="grid w-full max-w-5xl items-center gap-8 md:grid-cols-2">
        <div className="relative aspect-video overflow-hidden rounded-3xl bg-slate-800">
          <video ref={videoRef} autoPlay playsInline muted className={`h-full w-full -scale-x-100 object-cover ${media.video ? '' : 'invisible'}`} />
          {!media.video && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-600 text-4xl font-bold uppercase text-white">{user.name[0]}</span>
            </div>
          )}
          <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-3">
            <button onClick={() => toggle('audio')} disabled={!stream?.getAudioTracks().length} className={`ctrl ${media.audio ? 'bg-slate-700/80 hover:bg-slate-600' : 'bg-red-600'} disabled:opacity-40`}>
              {media.audio ? '🎙️' : '🔇'}
            </button>
            <button onClick={() => toggle('video')} disabled={!stream?.getVideoTracks().length} className={`ctrl ${media.video ? 'bg-slate-700/80 hover:bg-slate-600' : 'bg-red-600'} disabled:opacity-40`}>
              {media.video ? '📷' : '🚫'}
            </button>
          </div>
        </div>

        <div className="text-center text-white md:text-left">
          <p className="text-sm uppercase tracking-widest text-blue-300">Ready to join?</p>
          <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">{room.title}</h1>
          <p className="mt-2 text-slate-400">Hosted by {room.host?.name} · Code <span className="font-mono text-slate-200">{room.code}</span></p>
          {room.scheduledFor && (
            <p className="mt-1 text-sm text-blue-300">
              📅 Scheduled for {new Date(room.scheduledFor).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
          {note && <p className="mt-4 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">⚠️ {note}</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
            <button onClick={join} disabled={!ready} className="btn px-8 py-3 text-base">
              {ready ? 'Join now' : 'Checking camera...'}
            </button>
            <Link to="/" className="rounded-lg border border-slate-600 px-6 py-3 text-slate-200 hover:bg-slate-800">Cancel</Link>
          </div>
          <p className="mt-6 text-xs text-slate-500">🔒 Video, audio, chat and files are encrypted and sent directly between browsers.</p>
        </div>
      </div>
    </div>
  );
}

// ---------- The call ----------
function Call({ room, stream, startMedia }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const call = useRoom(room.code, stream, startMedia);
  const [panel, setPanel] = useState(false); // chat open?
  const [board, setBoard] = useState(false); // whiteboard open?
  const [seen, setSeen] = useState(0); // messages already read
  const [copied, setCopied] = useState(false);
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (panel) setSeen(call.messages.length);
  }, [panel, call.messages.length]);

  const unread = call.messages.filter((m) => !m.system && !m.mine).length - call.messages.slice(0, seen).filter((m) => !m.system && !m.mine).length;

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/room/${room.code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (call.status === 'error')
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-900 p-6 text-center text-white">
        <p className="text-5xl">⚠️</p>
        <h1 className="text-2xl font-bold">{call.error}</h1>
        <Link to="/" className="btn">Back to home</Link>
      </div>
    );

  // Everyone in the call, me first
  const me = { id: 'me', name: user.name, stream: call.screenStream || stream, media: call.media, isMe: true };
  const everyone = [me, ...call.peers];
  const presenter = everyone.find((p) => p.media?.screen && !p.isMe);
  const cols = everyone.length === 1 ? 'grid-cols-1' : everyone.length <= 4 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 lg:grid-cols-3';

  return (
    <div className="flex h-screen flex-col bg-slate-900 text-white">
      {/* Top bar */}
      <header className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate font-semibold">{room.title}</h1>
          <p className="text-xs text-slate-400">
            {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {everyone.length} in call ·{' '}
            <span className="text-emerald-400">🔒 Encrypted</span>
          </p>
        </div>
        <button onClick={copyLink} className="shrink-0 rounded-lg bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700">
          {copied ? '✓ Link copied' : `🔗 ${room.code}`}
        </button>
      </header>

      {/* Main area */}
      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3">
        <main className="flex min-w-0 flex-1 flex-col gap-3">
          {board || presenter ? (
            <>
              {/* small videos on top when the whiteboard or a shared screen is the main view */}
              <div className="flex gap-2 overflow-x-auto">
                {everyone.filter((p) => board || p !== presenter).map((p) => (
                  <VideoTile key={p.id} small stream={p.stream} name={p.name} media={p.media} isMe={p.isMe} />
                ))}
              </div>
              <div className="min-h-0 flex-1">
                {board ? (
                  <Whiteboard whiteboard={call.whiteboard} />
                ) : (
                  <VideoTile stream={presenter.stream} name={`${presenter.name} is presenting`} media={presenter.media} />
                )}
              </div>
            </>
          ) : (
            <div className={`grid min-h-0 flex-1 auto-rows-fr gap-3 ${cols}`}>
              {everyone.map((p) => (
                <VideoTile key={p.id} stream={p.stream} name={p.name} media={p.media} isMe={p.isMe} />
              ))}
            </div>
          )}

          {everyone.length === 1 && !board && (
            <div className="rounded-2xl bg-slate-800 p-4 text-center text-sm text-slate-300">
              You're the only one here. Share the link to invite others:{' '}
              <button onClick={copyLink} className="font-semibold text-blue-400 hover:underline">
                {copied ? 'Copied!' : 'Copy invite link'}
              </button>
            </div>
          )}
        </main>

        {panel && (
          <aside className="w-full max-w-sm shrink-0 max-md:fixed max-md:inset-0 max-md:z-40 max-md:max-w-none max-md:p-3">
            <ChatPanel messages={call.messages} onSend={call.sendChat} onFile={call.sendFile} peopleCount={everyone.length} onClose={() => setPanel(false)} />
          </aside>
        )}
      </div>

      {/* Controls */}
      <footer className="flex items-center justify-center gap-3 pb-4">
        <Ctrl on={call.media.audio} onClick={call.toggleAudio} disabled={!stream?.getAudioTracks().length} title={call.media.audio ? 'Mute' : 'Unmute'} icon={call.media.audio ? '🎙️' : '🔇'} danger />
        <Ctrl on={call.media.video} onClick={call.toggleVideo} disabled={!stream?.getVideoTracks().length} title={call.media.video ? 'Turn camera off' : 'Turn camera on'} icon={call.media.video ? '📷' : '🚫'} danger />
        <Ctrl
          on={!call.media.screen}
          onClick={call.media.screen ? call.stopScreen : call.startScreen}
          disabled={!navigator.mediaDevices?.getDisplayMedia}
          title={call.media.screen ? 'Stop sharing' : 'Share your screen'}
          icon="🖥️"
          active={call.media.screen}
        />
        <Ctrl on={!board} onClick={() => setBoard(!board)} title="Whiteboard" icon="✏️" active={board} />
        <div className="relative">
          <Ctrl on={!panel} onClick={() => setPanel(!panel)} title="Chat and files" icon="💬" active={panel} />
          {!panel && unread > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 text-xs font-bold">{unread}</span>
          )}
        </div>
        <button onClick={() => navigate('/')} title="Leave call" className="ctrl w-16 bg-red-600 hover:bg-red-700">📞</button>
      </footer>
    </div>
  );
}

// Round control button
function Ctrl({ on, onClick, disabled, title, icon, danger, active }) {
  const color = active ? 'bg-blue-600 hover:bg-blue-500' : !on && danger ? 'bg-red-600 hover:bg-red-500' : 'bg-slate-700 hover:bg-slate-600';
  return (
    <button onClick={onClick} disabled={disabled} title={title} className={`ctrl ${color} disabled:opacity-40`}>
      {icon}
    </button>
  );
}