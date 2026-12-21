import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
      <img src="/favicon.svg" alt="" className="h-9 w-9 drop-shadow" />
      <span>Link<span className="text-blue-600">Up</span></span>
    </Link>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [now, setNow] = useState(new Date());
  const [open, setOpen] = useState(false); // profile menu
  const [scrolled, setScrolled] = useState(false);
  const [starting, setStarting] = useState(false);
  const menuRef = useRef(null);

  // Clock, shadow on scroll, and close the menu when clicking outside
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    const onScroll = () => setScrolled(window.scrollY > 10);
    const onClick = (e) => menuRef.current && !menuRef.current.contains(e.target) && setOpen(false);
    window.addEventListener('scroll', onScroll);
    document.addEventListener('mousedown', onClick);
    return () => {
      clearInterval(t);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  // One click: create a meeting and go to it
  const quickMeeting = async () => {
    setStarting(true);
    try {
      const room = await api('/rooms', { method: 'POST', body: {} });
      navigate(`/room/${room.code}`);
    } finally {
      setStarting(false);
    }
  };

  return (
    <nav className={`sticky top-0 z-30 bg-white/80 backdrop-blur-lg transition-shadow ${scrolled ? 'shadow-md' : 'border-b border-slate-100'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Logo />

        {user ? (
          <div className="flex items-center gap-3 sm:gap-5">
            {/* Time and date, like Google Meet */}
            <div className="hidden text-right leading-tight md:block">
              <p className="text-sm font-semibold text-slate-800">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              <p className="text-xs text-slate-500">{now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}</p>
            </div>
            <span className="hidden h-8 w-px bg-slate-200 md:block" />

            <button onClick={quickMeeting} disabled={starting} className="btn flex items-center gap-1.5 shadow-sm shadow-blue-200">
              <span className="text-lg leading-none">＋</span>
              <span className="hidden sm:inline">{starting ? 'Starting...' : 'New meeting'}</span>
            </button>

            {/* Profile menu */}
            <div ref={menuRef} className="relative">
              <button
                onClick={() => setOpen(!open)}
                className="flex items-center gap-2 rounded-full p-1 pr-2 transition hover:bg-slate-100"
                title="Account"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 font-bold uppercase text-white">
                  {user.name[0]}
                </span>
                <span className="text-xs text-slate-400">▼</span>
              </button>

              {open && (
                <div className="absolute right-0 mt-2 w-64 animate-[pop_0.15s_ease-out] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl">
                  <div className="flex items-center gap-3 bg-slate-50 p-4">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 text-lg font-bold uppercase text-white">
                      {user.name[0]}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                  <Link to="/" onClick={() => setOpen(false)} className="block px-4 py-3 text-sm text-slate-700 hover:bg-slate-50">
                    🏠 Home
                  </Link>
                  <button onClick={() => { setOpen(false); quickMeeting(); }} className="block w-full px-4 py-3 text-left text-sm text-slate-700 hover:bg-slate-50">
                    🎥 Start a new meeting
                  </button>
                  <button
                    onClick={() => { setOpen(false); logout(); navigate('/'); }}
                    className="block w-full border-t border-slate-100 px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    ↪ Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-4">
            <a href="#features" className="hidden text-sm text-slate-600 hover:text-blue-600 sm:inline">Features</a>
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Log in</Link>
            <Link to="/register" className="btn shadow-sm shadow-blue-200">Sign up free</Link>
          </div>
        )}
      </div>
    </nav>
  );
}