import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { matchEvents } from '../utils/eventBus.js';
import { verifyAccessToken } from '../utils/jwt.js';

const MAX_REPLAY_BATCH = 500;
const INITIAL_HISTORY_COUNT = 18;

let ioInstance = null;
let listenersAttached = false;

export const getMatchRoom = (matchId) =>
  `match:${String(matchId).trim().toLowerCase()}`;

const sanitizeMatchId = (rawMatchId) => {
  const value = String(rawMatchId ?? env.demoMatchId)
    .trim()
    .toLowerCase();
  return value || env.demoMatchId;
};

const parseSinceParam = (rawSince) => {
  if (rawSince === undefined || rawSince === null || rawSince === '') {
    return { provided: false, value: null };
  }
  const parsed = Number(rawSince);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return { provided: false, value: null };
  }
  return { provided: true, value: parsed };
};

const sendBallIfNew = (socket, payload) => {
  const highest = socket.data.highestSentSeq ?? -1;
  if (payload.seq <= highest) return false;
  socket.data.highestSentSeq = payload.seq;
  socket.emit('ball', payload);
  return true;
};

const replayMissedBalls = async (socket, matchId, sinceSeq) => {
  let cursor = sinceSeq;
  let totalReplayed = 0;

  while (true) {
    const batch = await Ball.find({
      matchId,
      seq: { $gt: cursor },
    })
      .sort({ seq: 1 })
      .limit(MAX_REPLAY_BATCH)
      .lean();

    if (batch.length === 0) break;

    for (const ball of batch) {
      const sent = sendBallIfNew(socket, {
        type: 'ball',
        seq: ball.seq,
        matchId: ball.matchId,
        ball,
        replayed: true,
      });
      cursor = ball.seq;
      if (sent) totalReplayed += 1;
    }

    if (batch.length < MAX_REPLAY_BATCH) break;
  }

  return { totalReplayed, latestReplayedSeq: cursor };
};

const flushPendingLiveBalls = (socket) => {
  const pending = socket.data.pendingLive;
  socket.data.pendingLive = [];
  socket.data.syncing = false;

  if (!Array.isArray(pending) || pending.length === 0) return;

  pending.sort((a, b) => a.seq - b.seq);
  for (const payload of pending) {
    sendBallIfNew(socket, payload);
  }
};

const syncSocketToMatch = async (socket, matchId, sinceInfo) => {
  socket.data.syncing = true;
  socket.data.pendingLive = [];
  socket.data.highestSentSeq = sinceInfo.provided ? sinceInfo.value : -1;

  try {
    const match = await Match.findOne({ matchId });
    if (!match) {
      socket.emit('error:match', {
        type: 'error',
        code: 'MATCH_NOT_FOUND',
        message: `Match "${matchId}" not found`,
      });
      return;
    }

    let replayedCount = 0;
    let fromSeq = sinceInfo.value;

    if (sinceInfo.provided) {
      if (sinceInfo.value < match.lastSeq) {
        const replayResult = await replayMissedBalls(
          socket,
          matchId,
          sinceInfo.value
        );
        replayedCount = replayResult.totalReplayed;
      }
      // Fast path: client is already caught up, skip Ball.find() query entirely
    } else {
      // First-time viewer without ?since=: send only the latest over-ish window for fast initial paint
      const recent = await Ball.find({ matchId })
        .sort({ seq: -1 })
        .limit(INITIAL_HISTORY_COUNT)
        .lean();
      recent.reverse();

      fromSeq = recent.length > 0 ? recent[0].seq - 1 : match.lastSeq;
      for (const ball of recent) {
        const sent = sendBallIfNew(socket, {
          type: 'ball',
          seq: ball.seq,
          matchId: ball.matchId,
          ball,
          replayed: true,
        });
        if (sent) replayedCount += 1;
      }
    }

    // Drain any live deliveries that arrived while MongoDB replay was in flight (zero gaps, zero dupes!)
    flushPendingLiveBalls(socket);

    socket.emit('sync', {
      type: 'sync',
      matchId,
      match: match.toSummary(),
      battingCard: match.battingCard,
      bowlingCard: match.bowlingCard,
      overSummaries: match.overSummaries,
      fromSeq,
      replayedCount,
      latestSeq: Math.max(match.lastSeq, socket.data.highestSentSeq ?? 0),
    });
  } finally {
    if (socket.data.syncing) {
      flushPendingLiveBalls(socket);
    }
  }
};

const emitBallToRoom = (io, roomName, payload) => {
  const room = io.sockets.adapter.rooms.get(roomName);
  if (!room || room.size === 0) return;

  for (const socketId of room) {
    const socket = io.sockets.sockets.get(socketId);
    if (!socket) continue;

    if (socket.data.syncing) {
      socket.data.pendingLive.push(payload);
    } else {
      sendBallIfNew(socket, payload);
    }
  }
};

const attachMatchEventBridge = (io) => {
  if (listenersAttached) return;
  listenersAttached = true;

  matchEvents.on('ball', ({ match, ball, events }) => {
    emitBallToRoom(io, getMatchRoom(match.matchId), {
      type: 'ball',
      seq: ball.seq,
      matchId: match.matchId,
      ball,
      match,
      events,
      replayed: false,
      broadcastAt: Date.now(),
    });
  });

  matchEvents.on('match:reset', ({ match }) => {
    io.to(getMatchRoom(match.matchId)).emit('match:reset', {
      type: 'match:reset',
      matchId: match.matchId,
      match,
    });
  });

  matchEvents.on('predictions:updated', (payload) => {
    io.to(getMatchRoom(payload.matchId)).emit('predictions:updated', {
      type: 'predictions:updated',
      ...payload,
    });
  });

  matchEvents.on('chat:message', ({ matchId, message }) => {
    io.to(getMatchRoom(matchId)).emit('chat:message', {
      type: 'chat:message',
      matchId,
      message,
    });
  });

  matchEvents.on('ball:aiCommentary', (payload) => {
    io.to(getMatchRoom(payload.matchId)).emit('ball:aiCommentary', {
      type: 'ball:aiCommentary',
      ...payload,
    });
  });
};

export const initSocketServer = (httpServer) => {
  if (ioInstance) return ioInstance;

  const io = new Server(httpServer, {
    path: '/ws',
    cors: {
      origin: env.clientOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  // Optional authentication: public fans can watch live scores without logging in,
  // while authenticated users get their identity attached for future chat/presence features.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();

    try {
      const decoded = verifyAccessToken(token);
      socket.data.user = {
        id: decoded.sub,
        name: decoded.name,
        email: decoded.email,
        role: decoded.role,
      };
    } catch {
      socket.data.user = null;
    }
    return next();
  });

  io.on('connection', async (socket) => {
    const matchId = sanitizeMatchId(socket.handshake.query?.matchId);
    const sinceInfo = parseSinceParam(socket.handshake.query?.since);

    socket.data.matchId = matchId;

    // CRITICAL: Join room BEFORE querying MongoDB for missed balls so any live ball
    // emitted during the DB read is NOT lost in the gap.
    await socket.join(getMatchRoom(matchId));

    try {
      await syncSocketToMatch(socket, matchId, sinceInfo);
    } catch (err) {
      console.error(`❌ Socket sync failed for ${matchId}:`, err.message);
      socket.emit('error:match', {
        type: 'error',
        code: 'SYNC_FAILED',
        message: 'Failed to synchronize match deliveries',
      });
    }

    // On-demand catch-up replay after client wakes from background / tab suspension
    socket.on('replay', async (payload = {}, ack) => {
      try {
        const targetMatchId = sanitizeMatchId(
          payload.matchId ?? socket.data.matchId
        );
        const sinceParsed = parseSinceParam(payload.since);
        if (!sinceParsed.provided) {
          ack?.({ ok: false, error: 'A non-negative integer since is required' });
          return;
        }
        const result = await replayMissedBalls(
          socket,
          targetMatchId,
          sinceParsed.value
        );
        ack?.({ ok: true, ...result });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    // Switch live match room without tearing down the WebSocket connection
    socket.on('match:switch', async (payload = {}, ack) => {
      try {
        const nextMatchId = sanitizeMatchId(payload.matchId);
        const prevMatchId = socket.data.matchId;

        if (prevMatchId && prevMatchId !== nextMatchId) {
          await socket.leave(getMatchRoom(prevMatchId));
        }
        await socket.join(getMatchRoom(nextMatchId));
        socket.data.matchId = nextMatchId;

        await syncSocketToMatch(
          socket,
          nextMatchId,
          parseSinceParam(payload.since)
        );
        ack?.({ ok: true, matchId: nextMatchId });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', () => {
      // Room cleanup is handled automatically by Socket.IO
    });
  });

  attachMatchEventBridge(io);
  ioInstance = io;
  console.log('🔌 Socket.IO server initialized at path /ws');
  return io;
};

export const getIO = () => ioInstance;

export const getSocketStats = () => {
  if (!ioInstance) {
    return { connectedClients: 0, path: '/ws', rooms: {} };
  }

  const rooms = {};
  for (const [roomName, members] of ioInstance.sockets.adapter.rooms) {
    if (roomName.startsWith('match:')) {
      rooms[roomName.slice(6)] = members.size;
    }
  }

  return {
    connectedClients: ioInstance.engine.clientsCount,
    path: '/ws',
    rooms,
  };
};

export const closeSocketServer = async () => {
  if (!ioInstance) return;
  await new Promise((resolve) => {
    ioInstance.close(() => resolve());
  });
  ioInstance = null;
  listenersAttached = false;
  matchEvents.removeAllListeners('ball');
  matchEvents.removeAllListeners('match:reset');
  matchEvents.removeAllListeners('predictions:updated');
  matchEvents.removeAllListeners('chat:message');
  matchEvents.removeAllListeners('ball:aiCommentary');
  console.log('🔌 Socket.IO server closed.');
};
