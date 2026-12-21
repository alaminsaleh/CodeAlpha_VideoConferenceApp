import jwt from 'jsonwebtoken';

const MAX_PEOPLE = 6; // video goes directly between browsers, so keep rooms small
const whiteboards = new Map(); // roomCode -> list of drawn line segments

// Real-time part of the app.
// The server only passes messages between browsers ("signaling").
// Video, audio, chat and files go directly browser-to-browser over WebRTC (encrypted).
export default function setupSocket(io, { canJoin, onLive, onEmpty }) {
  // Only logged-in users can connect
  io.use((socket, next) => {
    try {
      const { id, name } = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET);
      socket.user = { id, name };
      next();
    } catch {
      next(new Error('Please log in again'));
    }
  });

  io.on('connection', (socket) => {
    // Join a meeting room
    socket.on('join-room', async ({ code, media }) => {
      if (typeof code !== 'string' || !(await canJoin(code))) return socket.emit('join-error', 'This meeting has ended or does not exist');

      const others = await io.in(code).fetchSockets();
      if (others.length >= MAX_PEOPLE) return socket.emit('join-error', `This meeting is full (max ${MAX_PEOPLE})`);

      socket.join(code);
      socket.roomCode = code;
      socket.media = media;
      await onLive(code); // the call is live

      // Tell the new user who is already here; they will call each of them
      socket.emit('all-users', others.map((s) => ({ socketId: s.id, user: s.user, media: s.media })));
      socket.emit('wb-history', whiteboards.get(code) || []);
      socket.to(code).emit('user-joined', { socketId: socket.id, user: socket.user, media });
    });

    // Pass WebRTC offers, answers and network info to one person
    socket.on('signal', ({ to, data }) => {
      io.to(to).emit('signal', { from: socket.id, user: socket.user, data });
    });

    // Mic / camera / screen on-off, so others can show the right icons
    socket.on('media-state', (media) => {
      socket.media = media;
      if (socket.roomCode) socket.to(socket.roomCode).emit('media-state', { from: socket.id, media });
    });

    // Shared whiteboard
    socket.on('wb-draw', (segment) => {
      const code = socket.roomCode;
      if (!code) return;
      const list = whiteboards.get(code) || [];
      if (list.length < 20000) list.push(segment);
      whiteboards.set(code, list);
      socket.to(code).emit('wb-draw', segment);
    });

    socket.on('wb-clear', () => {
      const code = socket.roomCode;
      if (!code) return;
      whiteboards.set(code, []);
      socket.to(code).emit('wb-clear', { by: socket.user.name });
    });

    // Leaving (closing the tab also counts)
    socket.on('disconnect', async () => {
      const code = socket.roomCode;
      if (!code) return;
      socket.to(code).emit('user-left', socket.id);
      const left = await io.in(code).fetchSockets();
      if (left.length === 0) {
        whiteboards.delete(code); // clear the board when everyone has left
        await onEmpty(code); // the 2-minute rejoin timer starts now
      }
    });
  });
}