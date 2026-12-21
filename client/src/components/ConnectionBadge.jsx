import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

export const ConnectionBadge = ({ state, lastSeq, onReplay }) => {
  const configs = {
    connected: {
      label: 'LIVE FEED',
      classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
      icon: Wifi,
      dot: 'bg-emerald-400 animate-live-pulse',
    },
    connecting: {
      label: 'CONNECTING',
      classes: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
      icon: RefreshCw,
      dot: 'bg-amber-400 animate-pulse',
    },
    reconnecting: {
      label: 'RECONNECTING',
      classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      icon: RefreshCw,
      dot: 'bg-amber-400 animate-pulse',
    },
    disconnected: {
      label: 'OFFLINE',
      classes: 'border-red-500/30 bg-red-500/10 text-red-400',
      icon: WifiOff,
      dot: 'bg-red-400',
    },
  };

  const cfg = configs[state] ?? configs.disconnected;
  const Icon = cfg.icon;

  return (
    <div className="flex items-center gap-2">
      <div
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wider ${cfg.classes}`}
      >
        <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
        <Icon className={`h-3.5 w-3.5 ${state === 'reconnecting' ? 'animate-spin' : ''}`} />
        <span>{cfg.label}</span>
        {lastSeq > 0 && (
          <span className="border-l border-current/25 pl-2 font-mono text-[10px] opacity-90">
            #{lastSeq}
          </span>
        )}
      </div>

      {state === 'connected' && (
        <button
          type="button"
          onClick={onReplay}
          title="Sync any missed deliveries"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/70 text-slate-400 transition hover:border-emerald-500/40 hover:text-emerald-400"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};
