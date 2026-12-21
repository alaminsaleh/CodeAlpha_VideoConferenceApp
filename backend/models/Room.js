import mongoose from 'mongoose';

// After everyone leaves, the meeting can be rejoined for 2 minutes. Then it closes.
export const REJOIN_MS = 2 * 60 * 1000;
// A scheduled meeting that nobody joins closes 30 minutes after its start time.
export const NO_SHOW_MS = 30 * 60 * 1000;

const roomSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // e.g. abc-defg-hij
    title: { type: String, default: 'Quick meeting' },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // everyone who joined
    scheduledFor: { type: Date, default: null }, // null = instant meeting
    hasStarted: { type: Boolean, default: false }, // has anyone joined the call yet?
    // null = someone is in the call right now. A date = when the call became empty.
    endedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// live | upcoming | ended
roomSchema.methods.state = function () {
  if (this.endedAt === null) return 'live';
  if (this.scheduledFor && !this.hasStarted) return 'upcoming';
  return 'ended';
};

// Can people still join?
roomSchema.methods.isOpen = function () {
  const state = this.state();
  if (state === 'live') return true;
  if (state === 'upcoming') return Date.now() < this.scheduledFor.getTime() + NO_SHOW_MS;
  return Date.now() - this.endedAt.getTime() < REJOIN_MS;
};

// How many milliseconds are left to rejoin (only for ended meetings)
roomSchema.methods.msLeft = function () {
  if (this.state() !== 'ended') return null;
  return Math.max(0, REJOIN_MS - (Date.now() - this.endedAt.getTime()));
};

export default mongoose.model('Room', roomSchema);