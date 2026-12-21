import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { fetchMatchDetail } from '../api/matchesApi.js';
import { getStoredToken } from '../api/client.js';

const MAX_BALLS_IN_MEMORY = 120;

const resolveWsUrl = () => {
  const configured = import.meta.env.VITE_WS_URL?.trim();
  if (configured) return configured;
  return undefined; // Same origin (uses Vite /ws proxy in dev)
};

export const useMatchSocket = (matchId) => {
  const [match, setMatch] = useState(null);
  const [battingCard, setBattingCard] = useState([]);
  const [bowlingCard, setBowlingCard] = useState([]);
  const [overSummaries, setOverSummaries] = useState([]);
  const [balls, setBalls] = useState([]);
  const [connectionState, setConnectionState] = useState('connecting');
  const [error, setError] = useState(null);
  const [lastSeq, setLastSeq] = useState(0);
  const [replayedNotice, setReplayedNotice] = useState(null);
  const [flashEvent, setFlashEvent] = useState(null);
  const [predictionEvent, setPredictionEvent] = useState(null);
  const [incomingChat, setIncomingChat] = useState(null);

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());
  const socketRef = useRef(null);
  const flashTimerRef = useRef(null);
  const replayTimerRef = useRef(null);

  const refreshScorecards = useCallback(async () => {
    try {
      const detail = await fetchMatchDetail(matchId);
      setMatch(detail.match);
      setBattingCard(detail.battingCard ?? []);
      setBowlingCard(detail.bowlingCard ?? []);
      setOverSummaries(detail.overSummaries ?? []);
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.error?.message || 'Unable to load match details');
    }
  }, [matchId]);

  const triggerFlash = useCallback((ball) => {
    let type = null;
    if (ball.isWicket) type = 'wicket';
    else if (ball.isBoundary && ball.runsOffBat === 6) type = 'six';
    else if (ball.isBoundary && ball.runsOffBat === 4) type = 'four';

    if (!type) return;

    setFlashEvent({ type, token: ball.displayToken, seq: ball.seq });
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashEvent(null), 2200);
  }, []);

  useEffect(() => {
    if (!matchId) return undefined;

    // Reset state cleanly when switching matchId
    lastSeqRef.current = 0;
    seenSeqsRef.current = new Set();
    setBalls([]);
    setLastSeq(0);
    setError(null);
    setConnectionState('connecting');
    setReplayedNotice(null);

    const token = getStoredToken();
    const socket = io(resolveWsUrl(), {
      path: '/ws',
      query: { matchId },
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    // Attach listeners BEFORE connection completes so fast initial replays are never missed
    socket.on('connect', () => {
      setConnectionState('connected');
      setError(null);
    });

    socket.on('disconnect', () => {
      setConnectionState('disconnected');
    });

    socket.on('connect_error', () => {
      setConnectionState('reconnecting');
    });

    // Dynamically send exact lastSeqRef on every automatic reconnect!
    socket.io.on('reconnect_attempt', () => {
      setConnectionState('reconnecting');
      socket.io.opts.query = {
        matchId,
        since: String(lastSeqRef.current),
      };
    });

    socket.on('sync', (payload) => {
      if (payload.match) setMatch(payload.match);
      if (payload.battingCard) setBattingCard(payload.battingCard);
      if (payload.bowlingCard) setBowlingCard(payload.bowlingCard);
      if (payload.overSummaries) setOverSummaries(payload.overSummaries);

      if (typeof payload.latestSeq === 'number' && payload.latestSeq > lastSeqRef.current) {
        lastSeqRef.current = payload.latestSeq;
        setLastSeq(payload.latestSeq);
      }

      if (payload.fromSeq !== null && payload.replayedCount > 0 && payload.fromSeq > 0) {
        setReplayedNotice(`Synced ${payload.replayedCount} missed ball${payload.replayedCount === 1 ? '' : 's'}`);
        if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
        replayTimerRef.current = setTimeout(() => setReplayedNotice(null), 3500);
      }
    });

    socket.on('ball', (payload) => {
      const incomingBall = payload?.ball;
      const seq = payload?.seq ?? incomingBall?.seq;
      if (!incomingBall || typeof seq !== 'number') return;

      // Client-side monotonic deduplication prevents any duplicate rendering
      if (seenSeqsRef.current.has(seq)) return;
      seenSeqsRef.current.add(seq);

      if (seq > lastSeqRef.current) {
        lastSeqRef.current = seq;
        setLastSeq(seq);
      }

      setBalls((prev) => {
        const next = [incomingBall, ...prev];
        next.sort((a, b) => b.seq - a.seq);
        return next.slice(0, MAX_BALLS_IN_MEMORY);
      });

      if (payload.match) {
        setMatch(payload.match);
      }

      if (!payload.replayed) {
        triggerFlash(incomingBall);
        // Keep batting/bowling/over cards fresh on live deliveries
        refreshScorecards();
      }
    });

    socket.on('match:reset', (payload) => {
      if (payload?.match) {
        setMatch(payload.match);
      }
      refreshScorecards();
    });

    socket.on('predictions:updated', (payload) => {
      setPredictionEvent({ ...payload, receivedAt: Date.now() });
    });

    socket.on('chat:message', (payload) => {
      if (payload?.message) {
        setIncomingChat({ ...payload.message, receivedAt: Date.now() });
      }
    });

    socket.on('ball:aiCommentary', (payload) => {
      if (typeof payload?.seq !== 'number' || !payload?.aiCommentary) return;
      setBalls((prev) =>
        prev.map((ball) =>
          ball.seq === payload.seq
            ? {
                ...ball,
                aiCommentary: payload.aiCommentary,
                aiCommentaryStatus: payload.aiCommentaryStatus ?? 'generated',
              }
            : ball
        )
      );
    });

    socket.on('error:match', (payload) => {
      setError(payload?.message || 'Match stream error');
    });

    // Catch up immediately when user switches back to this browser tab
    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        socket.connected &&
        lastSeqRef.current > 0
      ) {
        socket.emit('replay', { matchId, since: lastSeqRef.current });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [matchId, refreshScorecards, triggerFlash]);

  const requestReplay = useCallback(() => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('replay', { matchId, since: lastSeqRef.current });
  }, [matchId]);

  return {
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
    refreshScorecards,
  };
};
