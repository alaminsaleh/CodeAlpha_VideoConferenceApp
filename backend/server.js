import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import authRoutes from './routes/auth.js';
import roomRoutes from './routes/rooms.js';
import Room from './models/Room.js';
import setupSocket from './socket.js';

const app = express();
const CLIENT_URL = process.env.CLIENT_URL || '*';

// 1. Middleware
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

// 2. Routes
app.get('/', (req, res) => res.send('LinkUp API is running'));
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);

// Any error in a route ends up here
app.use((err, req, res, next) => {
  console.log(err);
  res.status(500).json({ message: err.message || 'Server error' });
});

// 3. Socket.io (real-time signaling, whiteboard) runs on the same server
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_URL } });
setupSocket(io, {
  canJoin: async (code) => {
    const room = await Room.findOne({ code });
    return !!room && room.isOpen();
  },
  onLive: (code) => Room.updateOne({ code }, { endedAt: null, hasStarted: true }),
  onEmpty: (code) => Room.updateOne({ code }, { endedAt: new Date() }),
});

// 4. Connect to MongoDB, then start
const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected');
    // If the server restarted during calls, those calls are no longer live
    await Room.updateMany({ endedAt: null }, { endedAt: new Date() });
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => console.log('MongoDB error:', err.message));