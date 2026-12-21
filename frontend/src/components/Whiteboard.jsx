import { useEffect, useRef, useState } from 'react';

const COLORS = ['#0f172a', '#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#a855f7'];
const SIZES = [3, 6, 12];

// Shared drawing board. Points are saved from 0 to 1, so it looks the same on every screen size.
export default function Whiteboard({ whiteboard }) {
  const canvasRef = useRef(null);
  const boxRef = useRef(null);
  const last = useRef(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[0]);
  const [eraser, setEraser] = useState(false);

  const drawSegment = (seg) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.strokeStyle = seg.color;
    ctx.lineWidth = (seg.size * w) / 1000;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(seg.x0 * w, seg.y0 * h);
    ctx.lineTo(seg.x1 * w, seg.y1 * h);
    ctx.stroke();
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    whiteboard.ref.current.segments.forEach(drawSegment);
  };

  // Listen for drawings from others, and resize with the window
  useEffect(() => {
    const wb = whiteboard.ref.current;
    wb.onDraw = drawSegment;
    wb.onClear = redraw;
    wb.onReset = redraw;

    const resize = () => {
      const canvas = canvasRef.current;
      const box = boxRef.current;
      if (!canvas || !box) return;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = box.clientWidth * ratio;
      canvas.height = box.clientHeight * ratio;
      redraw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(boxRef.current);
    resize();

    return () => {
      observer.disconnect();
      wb.onDraw = wb.onClear = wb.onReset = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const point = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  };

  const onDown = (e) => {
    canvasRef.current.setPointerCapture(e.pointerId);
    last.current = point(e);
  };

  const onMove = (e) => {
    if (!last.current) return;
    const p = point(e);
    const seg = {
      x0: last.current.x,
      y0: last.current.y,
      x1: p.x,
      y1: p.y,
      color: eraser ? '#ffffff' : color,
      size: eraser ? size * 4 : size,
    };
    drawSegment(seg);
    whiteboard.draw(seg);
    last.current = p;
  };

  const onUp = () => (last.current = null);

  const download = () => {
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = 'whiteboard.png';
    a.click();
  };

  const clear = () => {
    whiteboard.clear();
    redraw();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-white text-slate-800">
      {/* Tools */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-2">
        <div className="flex gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              title="Pen colour"
              onClick={() => { setColor(c); setEraser(false); }}
              className={`h-7 w-7 rounded-full border-2 ${color === c && !eraser ? 'border-slate-900 ring-2 ring-blue-300' : 'border-white'}`}
              style={{ background: c }}
            />
          ))}
        </div>
        <div className="flex gap-1">
          {SIZES.map((s) => (
            <button
              key={s}
              title="Pen size"
              onClick={() => setSize(s)}
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${size === s ? 'bg-blue-100' : 'hover:bg-slate-100'}`}
            >
              <span className="rounded-full bg-slate-800" style={{ width: s + 2, height: s + 2 }} />
            </button>
          ))}
        </div>
        <button onClick={() => setEraser(!eraser)} className={`rounded-lg px-3 py-1.5 text-sm ${eraser ? 'bg-blue-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}>
          🧽 Eraser
        </button>
        <div className="ml-auto flex gap-2">
          <button onClick={download} className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm hover:bg-slate-200">⬇️ Save</button>
          <button onClick={clear} className="rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-600 hover:bg-red-100">🗑️ Clear all</button>
        </div>
      </div>

      {/* Drawing area */}
      <div ref={boxRef} className="relative flex-1">
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          className={`absolute inset-0 h-full w-full touch-none ${eraser ? 'cursor-cell' : 'cursor-crosshair'}`}
        />
      </div>
    </div>
  );
}
