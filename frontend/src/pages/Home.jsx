import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import RecentMeetings from '../components/RecentMeetings.jsx';
import UpcomingMeetings, { googleCalendarLink, meetingLink, startsIn } from '../components/UpcomingMeetings.jsx';

const FEATURES = [
  ['🎥', 'Group video calls', 'Up to 6 people, face to face'],
  ['🖥️', 'Screen sharing', 'Show your slides, code or anything'],
  ['📁', 'File sharing', 'Send files up to 25 MB in the call'],
  ['✏️', 'Whiteboard', 'Draw and explain together, live'],
  ['💬', 'In-call chat', 'Talk without interrupting'],
  ['🔒', 'Encrypted', 'Sent directly browser to browser'],
];

export default function Home() {
  const { user } = useAuth();
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      {user ? <Dashboard /> : <Welcome />}

      <section id="features" className="mt-16 scroll-mt-24">
        <h2 className="mb-6 text-center text-2xl font-bold text-slate-900">Everything you need to meet online</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {FEATURES.map(([icon, title, text]) => (
            <div key={title} className="rounded-2xl border border-slate-100 bg-white p-5 transition hover:-translate-y-1 hover:shadow-lg">
              <span className="text-3xl">{icon}</span>
              <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
              <p className="text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

// For visitors who are not logged in
function Welcome() {
  return (
    <section className="grid items-center gap-10 md:grid-cols-2">
      <div>
        <p className="mb-3 inline-block rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700">Free · No download needed</p>
        <h1 className="text-4xl font-extrabold leading-tight text-slate-900 md:text-5xl">
          Video meetings, <span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">made simple.</span>
        </h1>
        <p className="mt-4 text-lg text-slate-600">Call, share your screen, send files and draw together, right in your browser.</p>
        <div className="mt-8 flex gap-3">
          <Link to="/register" className="btn px-6 py-3 text-base">Get started free</Link>
          <Link to="/login" className="rounded-lg border border-slate-300 px-6 py-3 font-medium text-slate-700 hover:bg-white">Log in</Link>
        </div>
      </div>
      <Preview />
    </section>
  );
}

// A small drawing of a call, for decoration
function Preview() {
  const people = [['A', 'bg-blue-600'], ['R', 'bg-emerald-600'], ['S', 'bg-purple-600'], ['N', 'bg-rose-600']];
  return (
    <div className="rounded-3xl bg-slate-900 p-4 shadow-2xl">
      <div className="grid grid-cols-2 gap-3">
        {people.map(([letter, color], i) => (
          <div key={letter} className="relative flex aspect-video items-center justify-center rounded-2xl bg-slate-800">
            <span className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl font-bold text-white ${color}`}>{letter}</span>
            {i === 0 && <span className="absolute bottom-2 left-2 rounded bg-black/50 px-2 text-xs text-white">🎙️ speaking</span>}
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-2">
        {['🎙️', '📷', '🖥️', '✏️', '💬'].map((i) => (
          <span key={i} className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-700">{i}</span>
        ))}
        <span className="flex h-10 w-14 items-center justify-center rounded-full bg-red-600">📞</span>
      </div>
    </div>
  );
}

// "2026-12-21T23:00" in my own time zone, for <input type="datetime-local">
const toInput = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const nextHour = () => {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return toInput(d);
};

// For logged-in users: start, schedule or join a meeting
function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('now'); // now | later
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState(nextHour());
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [scheduled, setScheduled] = useState(null); // the meeting just scheduled (shows a popup)
  const [refreshKey, setRefreshKey] = useState(0);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      if (mode === 'now') {
        const room = await api('/rooms', { method: 'POST', body: { title } });
        return navigate(`/room/${room.code}`);
      }
      const room = await api('/rooms', { method: 'POST', body: { title, scheduledFor: new Date(when).toISOString() } });
      setScheduled(room);
      setTitle('');
      setWhen(nextHour());
      setRefreshKey((k) => k + 1); // reload the Upcoming list
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  // Accept a code ("abc-defg-hij") or a full link
  const join = (e) => {
    e.preventDefault();
    const clean = code.trim().split('/').pop().toLowerCase();
    if (clean) navigate(`/room/${clean}`);
  };

  const tab = (m) => `flex-1 rounded-lg py-1.5 text-sm font-medium transition ${mode === m ? 'bg-white text-blue-700 shadow' : 'text-blue-50 hover:bg-white/10'}`;

  return (
    <section>
      <h1 className="text-3xl font-extrabold text-slate-900 md:text-4xl">Hi {user.name.split(' ')[0]} 👋</h1>
      <p className="mt-1 text-slate-500">Start a meeting now, schedule one for later, or join with a code.</p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <form onSubmit={create} className="rounded-3xl bg-gradient-to-br from-blue-600 to-cyan-500 p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-3xl">{mode === 'now' ? '🎥' : '📅'}</span>
            {/* Now / Later switch */}
            <div className="flex w-48 gap-1 rounded-xl bg-white/20 p-1">
              <button type="button" onClick={() => setMode('now')} className={tab('now')}>Now</button>
              <button type="button" onClick={() => setMode('later')} className={tab('later')}>Schedule</button>
            </div>
          </div>
          <h2 className="mt-2 text-xl font-bold">{mode === 'now' ? 'New meeting' : 'Schedule a meeting'}</h2>
          <p className="text-sm text-blue-100">{mode === 'now' ? 'Get a link you can share with others.' : 'Pick a date and time. Share the link in advance.'}</p>

          <input
            className="mt-4 w-full rounded-lg border-0 bg-white/20 px-3 py-2 text-white placeholder-blue-100 outline-none focus:bg-white/30"
            placeholder="Meeting name (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {mode === 'later' && (
            <input
              type="datetime-local"
              required
              min={toInput(new Date())}
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              className="mt-3 w-full rounded-lg border-0 bg-white/20 px-3 py-2 text-white outline-none [color-scheme:dark] focus:bg-white/30"
            />
          )}
          {error && <p className="mt-2 text-sm text-red-100">⚠️ {error}</p>}
          <button disabled={creating} className="mt-4 w-full rounded-lg bg-white py-2.5 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60">
            {creating ? 'Please wait...' : mode === 'now' ? 'Start meeting' : 'Schedule meeting'}
          </button>
        </form>

        <form onSubmit={join} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <span className="text-3xl">🔗</span>
          <h2 className="mt-2 text-xl font-bold text-slate-900">Join a meeting</h2>
          <p className="text-sm text-slate-500">Paste the code or the link you got.</p>
          <input className="input mt-4 font-mono" placeholder="abc-defg-hij" value={code} onChange={(e) => setCode(e.target.value)} />
          <button disabled={!code.trim()} className="btn mt-4 w-full py-2.5">Join</button>
        </form>
      </div>

      <UpcomingMeetings refreshKey={refreshKey} />
      <RecentMeetings refreshKey={refreshKey} />

      {scheduled && <ScheduledPopup room={scheduled} onClose={() => setScheduled(null)} />}
    </section>
  );
}

// "Meeting scheduled" popup with the link
function ScheduledPopup({ room, onClose }) {
  const [copied, setCopied] = useState(false);
  const start = new Date(room.scheduledFor);

  const copy = async () => {
    await navigator.clipboard.writeText(meetingLink(room.code));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md animate-[pop_0.25s_ease-out] rounded-3xl bg-white p-8 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-3xl">📅</div>
        <h2 className="text-2xl font-extrabold text-slate-900">Meeting scheduled!</h2>
        <p className="mt-1 text-slate-500">{room.title}</p>

        <div className="my-5 space-y-1 rounded-2xl bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-800">
            {start.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} · {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className="text-blue-600">⏰ {startsIn(room.scheduledFor)}</p>
          <p className="break-all pt-2 font-mono text-xs text-slate-500">{meetingLink(room.code)}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button onClick={copy} className="btn py-2.5">{copied ? '✓ Copied' : '🔗 Copy link'}</button>
          <a href={googleCalendarLink(room)} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-300 py-2.5 font-medium text-slate-700 hover:bg-slate-50">
            📆 Add to calendar
          </a>
        </div>
        <button onClick={onClose} className="mt-4 text-sm text-slate-500 hover:text-slate-700">Done</button>
      </div>
    </div>
  );
}