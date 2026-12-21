import { useCallback, useEffect, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import { fetchLeaderboard } from '../api/predictionsApi.js';
import { useAuth } from '../context/AuthContext.jsx';

const rankStyle = (rank) => {
  if (rank === 1) return 'bg-amber-400 text-slate-950';
  if (rank === 2) return 'bg-slate-300 text-slate-950';
  if (rank === 3) return 'bg-amber-700 text-white';
  return 'bg-slate-800 text-slate-300';
};

export const LeaderboardCard = ({ matchId, predictionEvent, refreshKey }) => {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadBoard = useCallback(async () => {
    try {
      const data = await fetchLeaderboard(matchId);
      setRows(data.leaderboard ?? []);
    } catch {
      // Quietly ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard, refreshKey]);

  useEffect(() => {
    if (predictionEvent?.leaderboard) {
      setRows(predictionEvent.leaderboard);
      setLoading(false);
    }
  }, [predictionEvent]);

  return (
    <section className="rounded-2xl border border-pitch-border bg-pitch-card/90 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-pitch-border pb-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-bold text-white">Prediction Leaderboard</h2>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          {rows.length} ranked
        </span>
      </div>

      {loading ? (
        <div className="mt-4 h-24 animate-pulse rounded-xl bg-slate-900/60" />
      ) : rows.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-700/80 py-6 text-center text-xs text-slate-400">
          <Award className="h-6 w-6 text-slate-600" />
          <p>No scored predictions yet. Make a pick for the next over to claim #1!</p>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {rows.map((entry) => {
            const isMe = user?.id === entry.userId;
            return (
              <div
                key={entry.userId}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                  isMe
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-pitch-border/60 bg-pitch-surface/80'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-extrabold ${rankStyle(
                    entry.rank
                  )}`}
                >
                  {entry.rank}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {entry.userName}
                    {isMe && (
                      <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                        You
                      </span>
                    )}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {entry.totalPredictions} picks • {entry.exactHits} exact • ±{entry.avgError}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-base font-extrabold text-emerald-400">
                    {entry.totalPoints}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    pts
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
