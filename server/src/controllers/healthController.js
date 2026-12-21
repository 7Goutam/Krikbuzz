import { getDbStatus } from '../config/db.js';
import { env } from '../config/env.js';
import { getAiStatus } from '../services/aiService.js';
import { getSocketStats } from '../sockets/socketServer.js';

export const getHealth = (_req, res) => {
  const database = getDbStatus();
  const isHealthy = database.connected;

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    service: 'krikbuzz-live-server',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database,
    realtime: getSocketStats(),
    ai: getAiStatus(),
  });
};
