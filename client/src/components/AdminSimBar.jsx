import { useState } from 'react';
import { RotateCcw, ShieldCheck, Zap } from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { simulateAdminBall } from '../api/matchesApi.js';

const ACTIONS = [
  { label: 'Random', payload: {}, cls: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' },
  { label: '0', payload: { runsOffBat: 0 }, cls: 'bg-slate-800 text-slate-200 hover:bg-slate-700' },
  { label: '1', payload: { runsOffBat: 1 }, cls: 'bg-slate-800 text-slate-200 hover:bg-slate-700' },
  { label: '4', payload: { runsOffBat: 4 }, cls: 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40 hover:bg-sky-500/30' },
  { label: '6', payload: { runsOffBat: 6 }, cls: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30' },
  { label: 'WD', payload: { extraType: 'wide', extraRuns: 0 }, cls: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-500/30' },
  { label: 'NB+4', payload: { extraType: 'noball', runsOffBat: 4 }, cls: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-500/30' },
  { label: 'W', payload: { isWicket: true, wicketType: 'bowled' }, cls: 'bg-red-500/20 text-red-300 ring-1 ring-red-500/40 hover:bg-red-500/30' },
];

export const AdminSimBar = ({ matchId }) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const runAction = async (label, payload) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await simulateAdminBall(matchId, payload);
      setFeedback({
        ok: true,
        text:
          res.action === 'reset'
            ? `Match reset (seq preserved at #${res.match.lastSeq})`
            : `Simulated ${res.ball.displayToken} (seq #${res.ball.seq})`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: extractApiError(err, `Failed: ${label}`) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
          <ShieldCheck className="h-4 w-4" />
          Admin Match Controls
        </div>
        {feedback && (
          <span
            className={`text-xs font-medium ${
              feedback.ok ? 'text-emerald-300' : 'text-red-400'
            }`}
          >
            {feedback.text}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {ACTIONS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={busy}
            onClick={() => runAction(item.label, item.payload)}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition disabled:opacity-50 ${item.cls}`}
          >
            {item.label === 'Random' && <Zap className="h-3.5 w-3.5" />}
            {item.label}
          </button>
        ))}

        <button
          type="button"
          disabled={busy}
          onClick={() => runAction('Reset', { action: 'reset' })}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-red-500/40 hover:text-red-300 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Match
        </button>
      </div>
    </div>
  );
};
