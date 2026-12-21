import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { formatClockTime, getBallBadgeClasses } from '../utils/cricketFormat.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'boundaries', label: '4s & 6s' },
  { id: 'wickets', label: 'Wickets' },
  { id: 'extras', label: 'Extras' },
];

export const CommentaryTimeline = ({ balls }) => {
  const [filter, setFilter] = useState('all');

  const filtered = balls.filter((ball) => {
    if (filter === 'boundaries') return ball.isBoundary;
    if (filter === 'wickets') return ball.isWicket;
    if (filter === 'extras') return ball.extraType !== 'none';
    return true;
  });

  return (
    <div className="rounded-2xl border border-pitch-border bg-pitch-card/90 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pitch-border pb-3.5">
        <div>
          <h2 className="text-base font-bold text-white">Ball-by-Ball Commentary</h2>
          <p className="text-xs text-slate-400">
            Live stream ordered by monotonic sequence number
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-900/80 p-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                filter === item.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 py-12 text-center text-sm text-slate-400">
            {balls.length === 0
              ? 'Connecting to live match commentary…'
              : `No deliveries match the "${filter}" filter yet.`}
          </div>
        ) : (
          filtered.map((ball, idx) => (
            <article
              key={ball.seq}
              className={`flex gap-3.5 rounded-xl border border-pitch-border/70 bg-pitch-surface/90 p-3.5 transition hover:border-slate-700 ${
                idx === 0 && filter === 'all' ? 'ball-pop border-emerald-500/30' : ''
              }`}
            >
              <div className="flex shrink-0 flex-col items-center gap-1.5">
                <div
                  className={`flex h-10 min-w-10 items-center justify-center rounded-full border px-2 font-mono text-xs font-bold ${getBallBadgeClasses(
                    ball
                  )}`}
                >
                  {ball.displayToken}
                </div>
                <span className="font-mono text-[11px] font-semibold text-slate-300">
                  {ball.label}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-300">
                    {ball.bowler} <span className="text-slate-500">to</span> {ball.batter}
                  </p>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                    {ball.scoreSnapshot && (
                      <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-slate-200">
                        {ball.scoreSnapshot.runs}/{ball.scoreSnapshot.wickets}
                      </span>
                    )}
                    <span className="text-emerald-400/90">seq #{ball.seq}</span>
                    {ball.timestamp && (
                      <span className="hidden sm:inline">{formatClockTime(ball.timestamp)}</span>
                    )}
                  </div>
                </div>

                <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                  {ball.commentary}
                </p>

                {ball.aiCommentary && (
                  <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-1.5 text-xs text-emerald-200">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{ball.aiCommentary}</span>
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
