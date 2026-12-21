import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { AdminSimBar } from '../components/AdminSimBar.jsx';
import { AskMatchCard } from '../components/AskMatchCard.jsx';
import { CommentaryTimeline } from '../components/CommentaryTimeline.jsx';
import { FanChatCard } from '../components/FanChatCard.jsx';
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
    incomingChat,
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
          <AskMatchCard matchId={matchId} />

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

          <FanChatCard matchId={matchId} incomingChat={incomingChat} />
        </aside>
      </div>
    </main>
  );
};
