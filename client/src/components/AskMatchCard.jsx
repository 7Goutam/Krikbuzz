import { useState } from 'react';
import { Bot, Database, Send, Sparkles } from 'lucide-react';
import { askMatchQuestion } from '../api/aiApi.js';
import { extractApiError } from '../api/client.js';

const SUGGESTIONS = [
  'Current score & run rate?',
  'Who is the top scorer?',
  'Best bowler so far?',
  'Extras breakdown?',
  'Last 6 balls?',
  'Target & required rate?',
];

export const AskMatchCard = ({ matchId }) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const submitQuestion = async (rawQuestion) => {
    const q = rawQuestion.trim();
    if (q.length < 3 || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await askMatchQuestion(matchId, q);
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          question: q,
          answer: res.answer,
          provider: res.provider,
          factsUsed: res.factsUsed,
        },
        ...prev,
      ].slice(0, 8));
      setQuestion('');
    } catch (err) {
      setError(extractApiError(err, 'Could not answer your question right now'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion(question);
  };

  return (
    <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-b from-[#11202b] via-pitch-card to-pitch-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-pitch-border pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Ask the Match</h2>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          <Database className="h-3 w-3" />
          DB Grounded
        </span>
      </div>

      {/* Quick prompts */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(s)}
            className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Question Input */}
      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, stats, overs, wickets…"
          disabled={loading}
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          aria-label="Ask question"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {error && (
        <p className="mt-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {/* Answers */}
      <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
        {loading && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-xs text-emerald-300">
            <Bot className="h-4 w-4 animate-pulse" />
            <span>Querying live match records…</span>
          </div>
        )}

        {history.length === 0 && !loading ? (
          <p className="rounded-xl border border-dashed border-slate-700/80 py-5 text-center text-xs text-slate-400">
            Every answer is strictly grounded in stored MongoDB match records — zero invented stats.
          </p>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className="space-y-1.5 rounded-xl border border-pitch-border/70 bg-pitch-surface/90 p-3 text-xs"
            >
              <p className="font-semibold text-emerald-300">Q: {item.question}</p>
              <p className="text-[13px] leading-relaxed text-slate-100">{item.answer}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-slate-500">
                <span>
                  {item.factsUsed?.score} ({item.factsUsed?.overs} ov) • seq #{item.factsUsed?.latestSeq}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-400">
                  {item.provider}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
