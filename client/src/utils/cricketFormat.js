export const getBallBadgeClasses = (ball) => {
  if (ball.isWicket) {
    return 'bg-red-500/20 text-red-400 border-red-500/50 shadow-[0_0_12px_rgba(239,68,68,0.2)]';
  }
  if (ball.runsOffBat === 6 && (ball.extraType === 'none' || ball.extraType === 'noball')) {
    return 'bg-emerald-500 text-slate-950 border-emerald-400 font-extrabold shadow-[0_0_14px_rgba(34,197,94,0.35)]';
  }
  if (ball.runsOffBat === 4 && (ball.extraType === 'none' || ball.extraType === 'noball')) {
    return 'bg-sky-500/25 text-sky-300 border-sky-400/50 font-bold';
  }
  if (ball.extraType === 'wide' || ball.extraType === 'noball') {
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  }
  if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
    return 'bg-violet-500/20 text-violet-300 border-violet-500/40';
  }
  if (ball.totalRuns === 0) {
    return 'bg-slate-800/80 text-slate-400 border-slate-700';
  }
  return 'bg-slate-700/70 text-slate-100 border-slate-600';
};

export const calcStrikeRate = (runs, balls) => {
  if (!balls || balls <= 0) return '0.0';
  return ((runs / balls) * 100).toFixed(1);
};

export const calcEconomy = (runsConceded, legalBalls) => {
  if (!legalBalls || legalBalls <= 0) return '0.00';
  return ((runsConceded / legalBalls) * 6).toFixed(2);
};

export const formatClockTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};
