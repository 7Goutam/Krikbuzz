import { useState } from 'react';
import { calcEconomy, calcStrikeRate } from '../utils/cricketFormat.js';

export const ScorecardPanel = ({ match, battingCard, bowlingCard, overSummaries }) => {
  const [tab, setTab] = useState('batting');

  const currentOvers = overSummaries.filter((o) => o.innings === match?.innings);
  const maxOverRuns = Math.max(12, ...currentOvers.map((o) => o.runs));

  return (
    <div className="rounded-2xl border border-pitch-border bg-pitch-card/90 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pitch-border pb-3">
        <h2 className="text-base font-bold text-white">Live Scorecard</h2>
        <div className="flex items-center gap-1 rounded-xl bg-slate-900/80 p-1">
          {[
            { id: 'batting', label: 'Batting' },
            { id: 'bowling', label: 'Bowling' },
            { id: 'overs', label: 'Overs' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'batting' && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-pitch-border/70 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3 font-semibold">Batter</th>
                <th className="px-2 py-2 text-right font-semibold">R</th>
                <th className="px-2 py-2 text-right font-semibold">B</th>
                <th className="px-2 py-2 text-right font-semibold">4s</th>
                <th className="px-2 py-2 text-right font-semibold">6s</th>
                <th className="py-2 pl-2 text-right font-semibold">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pitch-border/50">
              {battingCard.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No batting stats yet.
                  </td>
                </tr>
              ) : (
                battingCard.map((b) => {
                  const isStriker = b.name === match?.currentPlayers?.striker && !b.isOut;
                  const isNonStriker = b.name === match?.currentPlayers?.nonStriker && !b.isOut;
                  return (
                    <tr key={b.name} className="transition hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3">
                        <p className={`font-medium ${b.isOut ? 'text-slate-400' : 'text-white'}`}>
                          {b.name}
                          {isStriker && (
                            <span className="ml-1.5 text-emerald-400">★</span>
                          )}
                          {isNonStriker && (
                            <span className="ml-1.5 text-xs text-slate-500">•</span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {b.isOut ? b.dismissal : 'not out'}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-bold text-white">
                        {b.runs}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-300">
                        {b.balls}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-400">
                        {b.fours}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-400">
                        {b.sixes}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-xs text-emerald-400">
                        {calcStrikeRate(b.runs, b.balls)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'bowling' && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-pitch-border/70 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3 font-semibold">Bowler</th>
                <th className="px-2 py-2 text-right font-semibold">O</th>
                <th className="px-2 py-2 text-right font-semibold">R</th>
                <th className="px-2 py-2 text-right font-semibold">W</th>
                <th className="py-2 pl-2 text-right font-semibold">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pitch-border/50">
              {bowlingCard.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No bowling stats yet.
                  </td>
                </tr>
              ) : (
                bowlingCard.map((bw) => {
                  const active = bw.name === match?.currentPlayers?.bowler;
                  return (
                    <tr key={bw.name} className="transition hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 font-medium text-white">
                        {bw.name}
                        {active && (
                          <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                            Now
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-300">
                        {bw.overs}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-slate-300">
                        {bw.runsConceded}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-bold text-emerald-400">
                        {bw.wickets}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-xs text-slate-300">
                        {calcEconomy(bw.runsConceded, bw.legalBalls)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'overs' && (
        <div className="mt-4 space-y-2.5">
          {currentOvers.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Over-by-over summary appears as balls are bowled.
            </p>
          ) : (
            currentOvers.map((ov) => {
              const pct = Math.min(100, Math.round((ov.runs / maxOverRuns) * 100));
              return (
                <div key={`${ov.innings}-${ov.overNumber}`} className="flex items-center gap-3">
                  <span className="w-14 shrink-0 font-mono text-xs font-semibold text-slate-400">
                    Ov {ov.overNumber}
                  </span>
                  <div className="h-6 flex-1 overflow-hidden rounded-lg bg-slate-900">
                    <div
                      className={`flex h-full items-center rounded-lg px-2 text-[11px] font-bold transition-all duration-300 ${
                        ov.wickets > 0
                          ? 'bg-gradient-to-r from-red-500/80 to-amber-500/80 text-white'
                          : 'bg-gradient-to-r from-emerald-600 to-emerald-400 text-slate-950'
                      }`}
                      style={{ width: `${Math.max(12, pct)}%` }}
                    >
                      {ov.runs}r
                    </div>
                  </div>
                  <span className="w-12 shrink-0 text-right font-mono text-xs text-slate-400">
                    {ov.wickets > 0 ? (
                      <span className="font-bold text-red-400">{ov.wickets}W</span>
                    ) : ov.completed ? (
                      'done'
                    ) : (
                      `${ov.legalBalls}/6`
                    )}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
