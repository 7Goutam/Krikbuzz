import { Activity, Flame, MapPin, Shield, Target } from 'lucide-react';
import { calcStrikeRate, calcEconomy } from '../utils/cricketFormat.js';
import { ConnectionBadge } from './ConnectionBadge.jsx';

export const ScoreboardHero = ({
  match,
  battingCard,
  bowlingCard,
  connectionState,
  lastSeq,
  flashEvent,
  replayedNotice,
  onReplay,
}) => {
  if (!match) {
    return (
      <div className="h-64 animate-pulse rounded-2xl border border-pitch-border bg-pitch-card/60" />
    );
  }

  const battingTeamObj =
    match.battingTeam === match.teams.teamA.name
      ? match.teams.teamA
      : match.teams.teamB;
  const bowlingTeamObj =
    match.bowlingTeam === match.teams.teamA.name
      ? match.teams.teamA
      : match.teams.teamB;

  const strikerStats = battingCard.find((b) => b.name === match.currentPlayers.striker);
  const nonStrikerStats = battingCard.find((b) => b.name === match.currentPlayers.nonStriker);
  const bowlerStats = bowlingCard.find((b) => b.name === match.currentPlayers.bowler);

  const flashClass =
    flashEvent?.type === 'wicket'
      ? 'ring-2 ring-red-500/70 shadow-[0_0_35px_rgba(239,68,68,0.25)]'
      : flashEvent?.type === 'six'
        ? 'ring-2 ring-emerald-400/80 shadow-[0_0_35px_rgba(34,197,94,0.25)]'
        : flashEvent?.type === 'four'
          ? 'ring-2 ring-sky-400/70 shadow-[0_0_30px_rgba(56,189,248,0.2)]'
          : '';

  const statusPill = () => {
    if (match.status === 'completed') {
      return { text: 'FINAL', cls: 'bg-slate-700/80 text-slate-200' };
    }
    if (match.status === 'innings_break') {
      return { text: 'INNINGS BREAK', cls: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30' };
    }
    return { text: 'LIVE', cls: 'bg-red-500/20 text-red-400 ring-1 ring-red-500/40' };
  };

  const st = statusPill();

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-pitch-border bg-gradient-to-br from-[#121c30] via-[#0d1526] to-[#0a1220] p-5 transition-all duration-300 sm:p-6 ${flashClass}`}
    >
      {/* Subtle pitch glow */}
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-sky-500/8 blur-3xl" />

      {/* Top metadata bar */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-pitch-border/70 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wider ${st.cls}`}>
            {match.status === 'live' && (
              <span className="h-2 w-2 rounded-full bg-red-500 animate-live-pulse" />
            )}
            {st.text}
          </span>
          <span className="rounded-md border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
            {match.format} • {match.totalOvers} Overs
          </span>
          <span className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex">
            <MapPin className="h-3.5 w-3.5" />
            {match.venue}
          </span>
        </div>

        <ConnectionBadge state={connectionState} lastSeq={lastSeq} onReplay={onReplay} />
      </div>

      {/* Reconnect sync notice & event flash */}
      {(replayedNotice || flashEvent) && (
        <div className="relative mt-3 flex flex-wrap items-center gap-2">
          {flashEvent && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
                flashEvent.type === 'wicket'
                  ? 'bg-red-500 text-white'
                  : flashEvent.type === 'six'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-sky-400 text-slate-950'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              {flashEvent.type === 'wicket'
                ? 'WICKET!'
                : flashEvent.type === 'six'
                  ? 'MASSIVE SIX!'
                  : 'BOUNDARY FOUR!'}
            </span>
          )}
          {replayedNotice && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Activity className="h-3.5 w-3.5" />
              {replayedNotice}
            </span>
          )}
        </div>
      )}

      {/* Main Score Block */}
      <div className="relative mt-5 grid gap-6 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-black text-slate-950 shadow-lg"
              style={{ backgroundColor: battingTeamObj.color || '#22c55e' }}
            >
              {battingTeamObj.shortName}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                Innings {match.innings} • Batting
              </p>
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                {match.battingTeam}
              </h1>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-mono text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
              {match.score.runs}/{match.score.wickets}
            </span>
            <span className="font-mono text-2xl font-bold text-slate-300">
              ({match.score.overs} <span className="text-base font-medium text-slate-400">/ {match.totalOvers}</span>)
            </span>
          </div>

          {/* Chase / Result Banner */}
          {match.result ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-sm font-semibold text-emerald-300">
              <Shield className="h-4 w-4" />
              {match.result}
            </div>
          ) : match.innings === 2 && match.target !== null ? (
            <div className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-sm font-medium text-sky-200">
              <Target className="h-4 w-4 text-sky-400" />
              <span>
                Need <strong className="font-mono text-white">{match.runsNeeded}</strong> runs from{' '}
                <strong className="font-mono text-white">{match.ballsRemaining}</strong> balls
              </span>
              {match.requiredRunRate !== null && (
                <span className="border-l border-sky-400/30 pl-2 font-mono text-xs text-sky-300">
                  RRR {match.requiredRunRate.toFixed(2)}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-2.5 text-sm text-slate-400">
              vs <span className="font-medium text-slate-200">{match.bowlingTeam}</span> ({bowlingTeamObj.shortName})
              {match.cycleCount > 0 && (
                <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  Demo Cycle #{match.cycleCount + 1}
                </span>
              )}
            </p>
          )}
        </div>

        {/* Stat Tiles */}
        <div className="grid grid-cols-3 gap-3 lg:col-span-5">
          <div className="rounded-xl border border-pitch-border bg-[#0a101d]/80 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Run Rate
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
              {Number(match.score.runRate ?? 0).toFixed(2)}
            </p>
          </div>

          <div className="rounded-xl border border-pitch-border bg-[#0a101d]/80 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {match.target !== null ? 'Target' : 'Extras'}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-white">
              {match.target !== null ? match.target : match.score.extras?.total ?? 0}
            </p>
          </div>

          <div className="rounded-xl border border-pitch-border bg-[#0a101d]/80 p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {match.firstInningsScore?.battingTeam ? '1st Inn' : 'Overs Left'}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-200">
              {match.firstInningsScore?.battingTeam
                ? `${match.firstInningsScore.runs}/${match.firstInningsScore.wickets}`
                : `${Math.floor(match.ballsRemaining / 6)}.${match.ballsRemaining % 6}`}
            </p>
          </div>
        </div>
      </div>

      {/* Crease & Bowler Strip */}
      <div className="relative mt-5 grid gap-3 border-t border-pitch-border/70 pt-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3.5 py-2.5 ring-1 ring-emerald-500/20">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              Striker ★
            </p>
            <p className="truncate text-sm font-semibold text-white">
              {match.currentPlayers.striker}
            </p>
          </div>
          {strikerStats && (
            <div className="text-right font-mono">
              <p className="text-sm font-bold text-white">
                {strikerStats.runs}
                <span className="text-xs font-normal text-slate-400"> ({strikerStats.balls})</span>
              </p>
              <p className="text-[10px] text-slate-400">
                SR {calcStrikeRate(strikerStats.runs, strikerStats.balls)}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3.5 py-2.5 ring-1 ring-slate-800">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Non-Striker
            </p>
            <p className="truncate text-sm font-semibold text-slate-200">
              {match.currentPlayers.nonStriker}
            </p>
          </div>
          {nonStrikerStats && (
            <div className="text-right font-mono">
              <p className="text-sm font-bold text-slate-200">
                {nonStrikerStats.runs}
                <span className="text-xs font-normal text-slate-400"> ({nonStrikerStats.balls})</span>
              </p>
              <p className="text-[10px] text-slate-400">
                SR {calcStrikeRate(nonStrikerStats.runs, nonStrikerStats.balls)}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-slate-900/60 px-3.5 py-2.5 ring-1 ring-sky-500/20">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
              Bowling
            </p>
            <p className="truncate text-sm font-semibold text-white">
              {match.currentPlayers.bowler}
            </p>
          </div>
          {bowlerStats && (
            <div className="text-right font-mono">
              <p className="text-sm font-bold text-white">
                {bowlerStats.wickets}-{bowlerStats.runsConceded}
                <span className="text-xs font-normal text-slate-400"> ({bowlerStats.overs})</span>
              </p>
              <p className="text-[10px] text-slate-400">
                Econ {calcEconomy(bowlerStats.runsConceded, bowlerStats.legalBalls)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Extras footer */}
      <div className="relative mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <span>
          Extras: <strong className="font-mono text-slate-200">{match.score.extras?.total ?? 0}</strong>
        </span>
        <span className="font-mono text-[11px]">
          (WD {match.score.extras?.wides ?? 0}, NB {match.score.extras?.noballs ?? 0}, B {match.score.extras?.byes ?? 0}, LB {match.score.extras?.legbyes ?? 0})
        </span>
      </div>
    </section>
  );
};
