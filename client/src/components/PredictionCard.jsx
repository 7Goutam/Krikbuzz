import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Lock, Target, TrendingUp } from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { fetchMyPredictions, submitPrediction } from '../api/predictionsApi.js';
import { useAuth } from '../context/AuthContext.jsx';

const QUICK_PICKS = [4, 6, 8, 10, 12, 16];

export const PredictionCard = ({ matchId, match, predictionEvent, onSubmitted }) => {
  const { isAuthenticated } = useAuth();
  const [openWindow, setOpenWindow] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [predictedRuns, setPredictedRuns] = useState('8');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const loadMine = useCallback(async () => {
    if (!isAuthenticated || !matchId) return;
    try {
      const data = await fetchMyPredictions(matchId);
      setMyPredictions(data.predictions ?? []);
      setOpenWindow(data.openWindow ?? null);
    } catch {
      // Quietly ignore transient errors
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    loadMine();
  }, [loadMine, match?.innings, match?.status, match?.score?.legalBalls, predictionEvent?.receivedAt]);

  const currentWindow =
    predictionEvent?.openWindow ??
    openWindow ??
    (() => {
      if (!match) return null;
      if (match.status === 'completed') return { open: false, reason: 'Match is completed' };
      if (match.status === 'innings_break') return { open: true, innings: 2, targetOver: 1, cycleCount: match.cycleCount ?? 0 };
      const legal = match.score?.legalBalls ?? 0;
      const targetOver = legal === 0 ? 1 : Math.floor(legal / 6) + 2;
      if (targetOver > match.totalOvers) {
        return { open: false, reason: 'Final over in progress' };
      }
      return { open: true, innings: match.innings, targetOver, cycleCount: match.cycleCount ?? 0 };
    })();

  const alreadyPredictedCurrent =
    currentWindow?.open &&
    myPredictions.find(
      (p) =>
        p.innings === currentWindow.innings &&
        p.targetOver === currentWindow.targetOver &&
        (p.cycleCount ?? 0) === (currentWindow.cycleCount ?? match?.cycleCount ?? 0)
    );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentWindow?.open) return;

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await submitPrediction(matchId, {
        predictedRuns: Number(predictedRuns),
        innings: currentWindow.innings,
        targetOver: currentWindow.targetOver,
      });
      setSuccessMsg(
        `Locked in ${res.prediction.predictedRuns} runs for Inn ${res.prediction.innings} Ov ${res.prediction.targetOver}!`
      );
      await loadMine();
      onSubmitted?.();
    } catch (err) {
      setError(extractApiError(err, 'Could not submit prediction'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-pitch-border bg-pitch-card/90 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2 border-b border-pitch-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-bold text-white">Predict Next Over</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Exact: <span className="font-mono text-emerald-400">10pt</span> • ±1: 6pt • ±2: 4pt • ±3: 2pt
          </p>
        </div>

        {currentWindow?.open && (
          <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
            Inn {currentWindow.innings} • Ov {currentWindow.targetOver}
          </span>
        )}
      </div>

      {!isAuthenticated ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-pitch-surface/60 p-4 text-center">
          <p className="text-sm text-slate-300">
            Sign in to predict runs for the upcoming over and earn leaderboard points.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Link
              to="/login"
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="rounded-lg border border-slate-700 px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500"
            >
              Sign up
            </Link>
          </div>
        </div>
      ) : !currentWindow?.open ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-xs font-medium text-amber-200">
          <Lock className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{currentWindow?.reason || 'Predictions are currently locked.'}</span>
        </div>
      ) : alreadyPredictedCurrent ? (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Prediction placed: <strong className="font-mono text-white">{alreadyPredictedCurrent.predictedRuns} runs</strong>
            </span>
          </div>
          <p className="mt-1 text-xs text-emerald-200/80">
            Locks automatically once Over {currentWindow.targetOver} begins and scores when it completes.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PICKS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setPredictedRuns(String(val))}
                className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition ${
                  Number(predictedRuns) === val
                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-500/50 hover:text-white'
                }`}
              >
                {val}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              max={60}
              required
              value={predictedRuns}
              onChange={(e) => setPredictedRuns(e.target.value)}
              aria-label="Predicted runs"
              className="w-24 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-sm font-bold text-white outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting
                ? 'Locking…'
                : `Predict Ov ${currentWindow.targetOver}`}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}
      {successMsg && (
        <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          {successMsg}
        </p>
      )}

      {/* User's recent prediction history */}
      {isAuthenticated && myPredictions.length > 0 && (
        <div className="mt-4 border-t border-pitch-border/70 pt-3">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3.5 w-3.5" />
            Your Recent Picks
          </p>
          <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {myPredictions.slice(0, 6).map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between rounded-lg bg-pitch-surface/80 px-2.5 py-1.5 text-xs"
              >
                <span className="font-mono text-slate-300">
                  I{p.innings} Ov {p.targetOver} • <strong className="text-white">{p.predictedRuns}r</strong>
                </span>
                {p.status === 'scored' ? (
                  <span className="flex items-center gap-1.5 font-mono">
                    <span className="text-slate-400">act {p.actualRuns}r</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        p.pointsAwarded > 0
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      +{p.pointsAwarded}
                    </span>
                  </span>
                ) : p.status === 'locked' ? (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                    <Lock className="h-2.5 w-2.5" />
                    Locked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                    <Clock className="h-2.5 w-2.5" />
                    Open
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
