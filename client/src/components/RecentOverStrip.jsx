import { getBallBadgeClasses } from '../utils/cricketFormat.js';

export const RecentOverStrip = ({ balls }) => {
  const recent = [...balls].slice(0, 12).reverse();

  return (
    <div className="rounded-2xl border border-pitch-border bg-pitch-card/90 px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Recent Deliveries
        </h2>
        <span className="text-[11px] font-medium text-slate-500">
          Latest {recent.length} balls (left → right)
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
        {recent.length === 0 ? (
          <p className="text-sm text-slate-500">Waiting for the next delivery…</p>
        ) : (
          recent.map((ball, idx) => {
            const isLatest = idx === recent.length - 1;
            return (
              <div key={ball.seq} className="flex shrink-0 flex-col items-center gap-1">
                <div
                  title={`Seq #${ball.seq} (${ball.label}): ${ball.commentary}`}
                  className={`flex h-10 min-w-10 items-center justify-center rounded-full border px-2 font-mono text-xs font-bold transition ${getBallBadgeClasses(
                    ball
                  )} ${isLatest ? 'ball-pop ring-2 ring-emerald-400/50 ring-offset-2 ring-offset-[#131c2e]' : ''}`}
                >
                  {ball.displayToken}
                </div>
                <span className="font-mono text-[10px] text-slate-500">{ball.label}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
