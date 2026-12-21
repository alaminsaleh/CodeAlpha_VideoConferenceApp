import express from 'express';
import crypto from 'crypto';
import Room from '../models/Room.js';
import protect from '../middleware/auth.js';

const router = express.Router();

// Random meeting code like "kfq-wxzt-pmd"
const letters = 'abcdefghijkmnpqrstuvwxyz';
const part = (n) => Array.from({ length: n }, () => letters[crypto.randomInt(letters.length)]).join('');
const makeCode = () => `${part(3)}-${part(4)}-${part(3)}`;

const DAY = 24 * 60 * 60 * 1000;

// POST /api/rooms   body: { title, scheduledFor? }   (start now, or schedule for later)
router.post('/', protect, async (req, res) => {
  let scheduledFor = null;
  if (req.body.scheduledFor) {
    scheduledFor = new Date(req.body.scheduledFor);
    if (isNaN(scheduledFor)) return res.status(400).json({ message: 'Invalid date' });
    if (scheduledFor < Date.now() - 60 * 1000) return res.status(400).json({ message: 'Pick a time in the future' });
    if (scheduledFor > Date.now() + 60 * DAY) return res.status(400).json({ message: 'You can schedule up to 60 days ahead' });
  }

  let code = makeCode();
  while (await Room.exists({ code })) code = makeCode();
  const title = (req.body.title || '').trim().slice(0, 80) || (scheduledFor ? 'Scheduled meeting' : 'Quick meeting');

  const room = await Room.create({
    code,
    title,
    host: req.userId,
    participants: [req.userId],
    scheduledFor,
    ...(scheduledFor && { endedAt: scheduledFor }), // not live until someone joins
  });
  res.status(201).json(room);
});

// GET /api/rooms/mine   (my meetings: live, upcoming, or can still be rejoined)
router.get('/mine', protect, async (req, res) => {
  const rooms = await Room.find({ participants: req.userId })
    .sort({ updatedAt: -1 })
    .limit(50)
    .populate('host', 'name');

  const open = rooms
    .filter((r) => r.isOpen())
    .map((r) => ({
      ...r.toObject(),
      state: r.state(),
      live: r.state() === 'live',
      msLeft: r.msLeft(),
      isHost: r.host?._id.toString() === req.userId,
    }));
  res.json(open);
});

// GET /api/rooms/:code   (check a meeting before joining, and remember that I joined)
router.get('/:code', protect, async (req, res) => {
  const code = req.params.code.trim().toLowerCase();
  const room = await Room.findOne({ code });
  if (!room) return res.status(404).json({ message: 'Meeting not found. Check the code.' });
  if (!room.isOpen()) return res.status(410).json({ message: 'This meeting has ended' });

  room.participants.addToSet(req.userId);
  await room.save();
  await room.populate('host', 'name');
  res.json(room);
});

// DELETE /api/rooms/:code   (host cancels a scheduled meeting before it starts)
router.delete('/:code', protect, async (req, res) => {
  const room = await Room.findOne({ code: req.params.code });
  if (!room) return res.status(404).json({ message: 'Meeting not found' });
  if (room.host.toString() !== req.userId) return res.status(403).json({ message: 'Only the host can cancel' });
  if (room.state() !== 'upcoming') return res.status(400).json({ message: 'Only meetings that have not started can be cancelled' });
  await room.deleteOne();
  res.json({ message: 'Cancelled' });
});

export default router;