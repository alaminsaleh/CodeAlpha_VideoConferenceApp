import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

const TOTAL = 120; // seconds you can rejoin after everyone leaves

// Circle that empties as time runs out. In the last minute it counts 59, 58, 57...
function CountdownRing({ secondsLeft }) {
    const r = 20;
    const length = 2 * Math.PI * r;
    const lastMinute = secondsLeft <= 60;
    const closed = secondsLeft <= 0;
    const color = closed ? '#94a3b8' : lastMinute ? '#ef4444' : '#2563eb';

    return (
        <div className="relative h-14 w-14 shrink-0">
            <svg viewBox="0 0 50 50" className="h-full w-full -rotate-90">
                <circle cx="25" cy="25" r={r} fill="none" stroke="#e2e8f0" strokeWidth="4" />
                <circle
                    cx="25"
                    cy="25"
                    r={r}
                    fill="none"
                    stroke={color}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={length}
                    strokeDashoffset={length * (1 - secondsLeft / TOTAL)}
                    className="transition-all duration-1000 ease-linear"
                />
            </svg>
            <span className={`absolute inset-0 flex items-center justify-center font-bold ${closed ? 'text-[10px] text-slate-400' : lastMinute ? 'text-base text-red-600' : 'text-[11px] text-blue-600'}`}>
                {closed ? 'Closed' : lastMinute ? secondsLeft : '2 min'}
            </span>
        </div>
    );
}

export default function RecentMeetings({ refreshKey }) {
    const [rooms, setRooms] = useState([]);
    const [now, setNow] = useState(Date.now());

    // The server says how many ms are left; we turn that into a time on our own clock
    const load = () =>
        api('/rooms/mine')
            .then((list) =>
                setRooms(
                    list
                        .filter((r) => r.state !== 'upcoming') // scheduled ones are shown in Upcoming
                        .map((r) => ({ ...r, deadline: r.live ? null : Date.now() + r.msLeft }))
                )
            )
            .catch(() => { });

    useEffect(() => {
        load();
        const poll = setInterval(load, 15000); // check every 15 s if a call became live or ended
        const tick = setInterval(() => setNow(Date.now()), 1000); // move the countdown every second
        return () => {
            clearInterval(poll);
            clearInterval(tick);
        };
    }, [refreshKey]);

    // Keep a closed meeting on screen for 3 seconds ("Closed"), then remove it
    const visible = rooms.filter((r) => r.live || r.deadline - now > -3000);
    if (visible.length === 0) return null;

    return (
        <div className="mt-10">
            <h2 className="mb-1 text-lg font-bold text-slate-900">Recent meetings</h2>
            <p className="mb-3 text-sm text-slate-500">You can rejoin a meeting for 2 minutes after everyone leaves.</p>

            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 bg-white">
                {visible.map((r) => {
                    const secondsLeft = r.live ? null : Math.max(0, Math.ceil((r.deadline - now) / 1000));
                    const closed = secondsLeft === 0;

                    return (
                        <div key={r._id} className={`flex items-center gap-4 p-4 transition-opacity duration-700 ${closed ? 'opacity-40' : ''}`}>
                            {r.live ? (
                                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-50">
                                    <span className="absolute h-4 w-4 animate-ping rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative h-3 w-3 rounded-full bg-emerald-500" />
                                </span>
                            ) : (
                                <CountdownRing secondsLeft={secondsLeft} />
                            )}

                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-slate-900">{r.title}</p>
                                <p className="text-xs text-slate-500">
                                    <span className="font-mono">{r.code}</span> · Host: {r.host?.name}
                                </p>
                                <p className={`text-xs font-medium ${r.live ? 'text-emerald-600' : closed ? 'text-slate-400' : 'text-red-500'}`}>
                                    {r.live ? 'Live now' : closed ? 'Meeting closed' : 'Everyone left · rejoin before time runs out'}
                                </p>
                            </div>

                            {closed ? (
                                <span className="shrink-0 rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-400">Closed</span>
                            ) : (
                                <Link
                                    to={`/room/${r.code}`}
                                    className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium ${r.live ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'}`}
                                >
                                    {r.live ? 'Join' : 'Rejoin'}
                                </Link>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}