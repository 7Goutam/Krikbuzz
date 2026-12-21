import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Radio } from 'lucide-react';
import { fetchMatches } from '../api/matchesApi.js';
import { extractApiError } from '../api/client.js';

export const MatchesListPage = () => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const list = await fetchMatches();
        if (active) setMatches(list);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load matches'));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            Live & Recent Matches
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Jump into any match centre for real-time ball-by-ball updates.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-2xl border border-pitch-border bg-pitch-card/60" />
          <div className="h-44 animate-pulse rounded-2xl border border-pitch-border bg-pitch-card/60" />
        </div>
      ) : matches.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-700 bg-pitch-card/40 p-10 text-center text-slate-400">
          No matches found yet. Make sure the backend server is running so the{' '}
          <span className="font-mono text-emerald-400">demo</span> match seeds automatically.
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {matches.map((m) => (
            <Link
              key={m.matchId}
              to={`/matches/${m.matchId}`}
              className="group rounded-2xl border border-pitch-border bg-pitch-card p-5 transition hover:border-emerald-500/50 hover:shadow-[0_0_25px_rgba(34,197,94,0.12)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    m.status === 'live'
                      ? 'bg-red-500/20 text-red-400'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {m.status === 'live' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-live-pulse" />
                  )}
                  {m.status.replace('_', ' ')}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  {m.format} • {m.totalOvers} ov
                </span>
              </div>

              <h2 className="mt-3 text-lg font-bold text-white transition group-hover:text-emerald-400">
                {m.title}
              </h2>

              <div className="mt-4 flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    {m.battingTeam} batting
                  </p>
                  <p className="mt-0.5 font-mono text-3xl font-extrabold text-white">
                    {m.score.runs}/{m.score.wickets}{' '}
                    <span className="text-base font-medium text-slate-400">
                      ({m.score.overs})
                    </span>
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400 transition group-hover:bg-emerald-500 group-hover:text-slate-950">
                  <Radio className="h-3.5 w-3.5" />
                  Watch Live
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-pitch-border/70 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {m.venue}
                </span>
                <span className="font-mono text-emerald-400/80">
                  CRR {Number(m.score.runRate ?? 0).toFixed(2)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
};
