import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export const meetingLink = (code) => `${window.location.origin}/room/${code}`;

// "in 2 h 15 min", "in 5 min", "now"
export function startsIn(date, now = Date.now()) {
    const min = Math.round((new Date(date) - now) / 60000);
    if (min <= 0) return 'Starting now';
    if (min < 60) return `Starts in ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `Starts in ${h} h ${min % 60} min`;
    const d = Math.round(h / 24);
    return `Starts in ${d} day${d > 1 ? 's' : ''}`;
}

// Link that opens Google Calendar with the meeting filled in (1 hour long)
export function googleCalendarLink(room) {
    const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const start = new Date(room.scheduledFor);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: room.title,
        dates: `${fmt(start)}/${fmt(end)}`,
        details: `Join on LinkUp: ${meetingLink(room.code)}`,
    });
    return `https://calendar.google.com/calendar/render?${params}`;
}

export default function UpcomingMeetings({ refreshKey }) {
    const [rooms, setRooms] = useState([]);
    const [now, setNow] = useState(Date.now());
    const [copied, setCopied] = useState('');

    const load = () =>
        api('/rooms/mine')
            .then((list) =>
                setRooms(list.filter((r) => r.state === 'upcoming').sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor)))
            )
            .catch(() => { });

    useEffect(() => {
        load();
        const poll = setInterval(load, 30000);
        const tick = setInterval(() => setNow(Date.now()), 30000);
        return () => {
            clearInterval(poll);
            clearInterval(tick);
        };
    }, [refreshKey]);

    const copy = async (code) => {
        await navigator.clipboard.writeText(meetingLink(code));
        setCopied(code);
        setTimeout(() => setCopied(''), 2000);
    };

    const cancel = async (code) => {
        if (!confirm('Cancel this meeting?')) return;
        await api(`/rooms/${code}`, { method: 'DELETE' }).catch((e) => alert(e.message));
        load();
    };

    if (rooms.length === 0) return null;

    return (
        <div className="mt-10">
            <h2 className="mb-3 text-lg font-bold text-slate-900">📅 Upcoming meetings</h2>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 bg-white">
                {rooms.map((r) => {
                    const start = new Date(r.scheduledFor);
                    const soon = start - now < 10 * 60 * 1000; // within 10 minutes

                    return (
                        <div key={r._id} className="flex flex-wrap items-center gap-4 p-4">
                            {/* Date badge */}
                            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                                <span className="text-[10px] font-semibold uppercase">{start.toLocaleDateString([], { month: 'short' })}</span>
                                <span className="text-xl font-extrabold leading-none">{start.getDate()}</span>
                            </div>

                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-slate-900">{r.title}</p>
                                <p className="text-xs text-slate-500">
                                    {start.toLocaleDateString([], { weekday: 'long' })} · {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Host: {r.host?.name}
                                </p>
                                <p className={`text-xs font-medium ${soon ? 'text-emerald-600' : 'text-blue-600'}`}>⏰ {startsIn(r.scheduledFor, now)}</p>
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2">
                                <button onClick={() => copy(r.code)} className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700 hover:bg-slate-200">
                                    {copied === r.code ? '✓ Copied' : '🔗 Copy link'}
                                </button>
                                <a href={googleCalendarLink(r)} target="_blank" rel="noreferrer" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700 hover:bg-slate-200">
                                    📆 Calendar
                                </a>
                                {r.isHost && (
                                    <button onClick={() => cancel(r.code)} className="rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50">Cancel</button>
                                )}
                                <Link
                                    to={`/room/${r.code}`}
                                    className={`rounded-lg px-4 py-2 text-sm font-medium ${soon ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'}`}
                                >
                                    {soon ? 'Join' : 'Join early'}
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}