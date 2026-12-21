import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, MessageSquare, Sparkles } from 'lucide-react';
import { AdminSimBar } from '../components/AdminSimBar.jsx';
import { CommentaryTimeline } from '../components/CommentaryTimeline.jsx';
import { LeaderboardCard } from '../components/LeaderboardCard.jsx';
import { PredictionCard } from '../components/PredictionCard.jsx';
import { RecentOverStrip } from '../components/RecentOverStrip.jsx';
import { ScoreboardHero } from '../components/ScoreboardHero.jsx';
import { ScorecardPanel } from '../components/ScorecardPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';

export const MatchCentrePage = () => {
  const { id } = useParams();
  const matchId = id || 'demo';
  const { isAdmin } = useAuth();
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);

  const {
    match,
    battingCard,
    bowlingCard,
    overSummaries,
    balls,
    connectionState,
    error,
    lastSeq,
    replayedNotice,
    flashEvent,
    predictionEvent,
    requestReplay,
  } = useMatchSocket(matchId);

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <ScoreboardHero
        match={match}
        battingCard={battingCard}
        bowlingCard={bowlingCard}
        connectionState={connectionState}
        lastSeq={lastSeq}
        flashEvent={flashEvent}
        replayedNotice={replayedNotice}
        onReplay={requestReplay}
      />

      {isAdmin && match && <AdminSimBar matchId={match.matchId} />}

      <RecentOverStrip balls={balls} />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <CommentaryTimeline balls={balls} />
          <ScorecardPanel
            match={match}
            battingCard={battingCard}
            bowlingCard={bowlingCard}
            overSummaries={overSummaries}
          />
        </div>

        <aside className="space-y-5 lg:col-span-5">
          <PredictionCard
            matchId={matchId}
            match={match}
            predictionEvent={predictionEvent}
            onSubmitted={() => setBoardRefreshKey((k) => k + 1)}
          />

          <LeaderboardCard
            matchId={matchId}
            predictionEvent={predictionEvent}
            refreshKey={boardRefreshKey}
          />

          {/* Upcoming AI & Chat modules (Phases 9–10) */}
          <div className="rounded-2xl border border-pitch-border bg-pitch-card/80 p-4 sm:p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Coming Up Next
            </h3>
            <div className="mt-3 space-y-2.5">
              {[
                {
                  icon: MessageSquare,
                  title: 'Moderated Fan Chat',
                  desc: 'Real-time stadium chat with 5 msg/10s limit & AI safety',
                  badge: 'Phase 9',
                  accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
                },
                {
                  icon: Sparkles,
                  title: 'AI Commentary & Ask the Match',
                  desc: 'Async AI insights grounded strictly in MongoDB records',
                  badge: 'Phase 10',
                  accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
                },
              ].map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.title}
                    className="flex items-start gap-3 rounded-xl border border-pitch-border/70 bg-pitch-surface/70 p-3"
                  >
                    <div className={`rounded-lg border p-2 ${mod.accent}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-100">
                          {mod.title}
                        </p>
                        <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                          {mod.badge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">{mod.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
};
