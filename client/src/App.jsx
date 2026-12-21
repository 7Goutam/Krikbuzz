function App() {
  return (
    <div className="min-h-screen bg-pitch-bg flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-pitch-border bg-pitch-card p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Krikbuzz <span className="text-cricket-green">Live</span>
          </h1>
          <span className="inline-flex items-center gap-2 rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-live-red">
            <span className="h-2 w-2 rounded-full bg-live-red animate-live-pulse" />
            SETUP
          </span>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          Phase 1 complete. React, Vite, and Tailwind CSS v4 are configured and
          ready for Krikbuzz Live.
        </p>
        <div className="mt-6 rounded-lg border border-pitch-border bg-pitch-surface p-3 font-mono text-xs text-cricket-green">
          API Target: {import.meta.env.VITE_API_URL || 'not configured'}
        </div>
      </div>
    </div>
  );
}

export default App;
