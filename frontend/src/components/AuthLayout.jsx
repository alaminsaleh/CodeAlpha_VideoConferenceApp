// Shared look for the Login and Register pages
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">
        <div className="flex flex-col justify-center p-8 md:p-12">
          <h1 className="text-3xl font-extrabold text-slate-900">{title}</h1>
          <p className="mb-6 mt-2 text-sm text-slate-500">{subtitle}</p>
          {children}
        </div>

        <div className="relative hidden overflow-hidden bg-gradient-to-br from-blue-600 via-blue-500 to-cyan-400 p-10 text-white md:flex md:flex-col md:justify-center md:gap-6">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-white/10" />
          <h2 className="relative text-4xl font-extrabold leading-tight">Meet, share and create together.</h2>
          <ul className="relative space-y-3">
            {[
              ['🎥', 'HD group video calls'],
              ['🖥️', 'One-click screen sharing'],
              ['✏️', 'Live shared whiteboard'],
              ['🔒', 'Encrypted, browser to browser'],
            ].map(([icon, text]) => (
              <li key={text} className="flex items-center gap-3 rounded-2xl bg-white/15 p-3 backdrop-blur">
                <span className="text-2xl">{icon}</span>
                <span className="font-medium">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

// Label + input with an icon on the left
export function Field({ icon, label, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">{icon}</span>
        {children}
      </div>
    </div>
  );
}
