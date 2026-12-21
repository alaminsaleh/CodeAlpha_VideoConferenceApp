import { useEffect, useRef, useState } from 'react';
import { MAX_FILE } from '../hooks/useRoom.js';

const niceSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);
const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// Chat + file sharing (sent directly between browsers, encrypted)
export default function ChatPanel({ messages, onSend, onFile, peopleCount, onClose }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  };

  const pickFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE) return setError('File is too big (max 25 MB)');
    setError('');
    setSending(true);
    try {
      await onFile(file);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full flex-col rounded-2xl bg-white text-slate-800">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h3 className="font-bold text-slate-900">In-call messages</h3>
          <p className="text-xs text-slate-500">
            🔒 Encrypted · {peopleCount < 2 ? 'waiting for others' : `sent directly to ${peopleCount - 1} ${peopleCount === 2 ? 'person' : 'people'}`}
          </p>
        </div>
        <button onClick={onClose} className="text-2xl text-slate-400 hover:text-slate-600">×</button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="mt-10 text-center text-sm text-slate-400">No messages yet. Say hi 👋<br />Messages are not saved after the call.</p>
        )}

        {messages.map((m) =>
          m.system ? (
            <p key={m.id} className="text-center text-xs text-slate-400">{m.text}</p>
          ) : (
            <div key={m.id} className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
              <span className="mb-0.5 text-xs text-slate-500">{m.from} · {time(m.time)}</span>
              {m.file ? (
                <a
                  href={m.file.url}
                  download={m.file.name}
                  className={`flex max-w-full items-center gap-3 rounded-2xl border px-3 py-2 ${m.mine ? 'border-blue-200 bg-blue-50' : 'border-slate-200 bg-slate-50'} hover:shadow`}
                >
                  {m.file.mime?.startsWith('image/') ? (
                    <img src={m.file.url} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  ) : (
                    <span className="text-2xl">📄</span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-800">{m.file.name}</span>
                    <span className="text-xs text-slate-500">{niceSize(m.file.size)} · Download</span>
                  </span>
                </a>
              ) : (
                <p className={`max-w-[85%] break-words rounded-2xl px-3 py-2 text-sm ${m.mine ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-800'}`}>{m.text}</p>
              )}
            </div>
          )
        )}
        <div ref={endRef} />
      </div>

      {error && <p className="mx-4 mb-2 rounded-lg bg-red-50 p-2 text-xs text-red-600">⚠️ {error}</p>}
      {sending && <p className="mx-4 mb-2 text-xs text-blue-600">Sending file...</p>}

      <form onSubmit={submit} className="flex gap-2 border-t border-slate-200 p-3">
        <input ref={fileRef} type="file" className="hidden" onChange={pickFile} />
        <button
          type="button"
          title="Share a file (max 25 MB)"
          onClick={() => fileRef.current.click()}
          disabled={sending || peopleCount < 2}
          className="rounded-lg bg-slate-100 px-3 text-lg hover:bg-slate-200 disabled:opacity-40"
        >
          📎
        </button>
        <input className="input" placeholder={peopleCount < 2 ? 'Waiting for others...' : 'Send a message'} value={text} onChange={(e) => setText(e.target.value)} disabled={peopleCount < 2} />
        <button className="btn" disabled={peopleCount < 2 || !text.trim()}>➤</button>
      </form>
    </div>
  );
}
