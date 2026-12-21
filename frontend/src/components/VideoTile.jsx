import { useEffect, useRef } from 'react';

const COLORS = ['bg-blue-600', 'bg-emerald-600', 'bg-purple-600', 'bg-rose-600', 'bg-amber-600', 'bg-cyan-600'];
const colorFor = (name = '') => COLORS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length];

// One person's video box
export default function VideoTile({ stream, name, media = {}, isMe, small }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && videoRef.current.srcObject !== stream) videoRef.current.srcObject = stream || null;
  }, [stream]);

  const showVideo = stream && (media.video || media.screen);

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-slate-800 ${small ? 'h-28 w-44 shrink-0' : 'h-full min-h-40 w-full'}`}>
      {/* The video element always stays, so we can still hear the person when their camera is off */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isMe}
        className={`h-full w-full ${media.screen ? 'object-contain' : 'object-cover'} ${isMe && !media.screen ? '-scale-x-100' : ''} ${showVideo ? '' : 'invisible'}`}
      />

      {!showVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`flex items-center justify-center rounded-full font-bold uppercase text-white ${colorFor(name)} ${small ? 'h-12 w-12 text-xl' : 'h-20 w-20 text-3xl'}`}>
            {name?.[0] || '?'}
          </span>
        </div>
      )}

      <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-lg bg-black/50 px-2 py-1 text-xs text-white backdrop-blur">
        {media.audio === false && <span title="Muted">🔇</span>}
        {media.screen && <span title="Presenting">🖥️</span>}
        <span className="max-w-32 truncate">{isMe ? `${name} (You)` : name}</span>
      </div>

      {!stream && !isMe && (
        <div className="absolute right-2 top-2 rounded-lg bg-black/50 px-2 py-1 text-xs text-slate-200">Connecting...</div>
      )}
    </div>
  );
}
