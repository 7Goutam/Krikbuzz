import { ApiError } from '../utils/ApiError.js';

const MAX_MESSAGES = 5;
const WINDOW_MS = 10_000; // 10 seconds

// Per-user sliding window timestamps: Map<userId, number[]>
const userBuckets = new Map();

// Periodic cleanup keeps memory bounded for long-running servers
const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - WINDOW_MS;
  for (const [key, timestamps] of userBuckets) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      userBuckets.delete(key);
    } else {
      userBuckets.set(key, active);
    }
  }
}, 60_000);
cleanupTimer.unref?.();

/**
 * Enforces a strict maximum of 5 fan chat messages per 10 seconds per user.
 * Keyed by authenticated userId (fallback to IP) so campus/shared Wi-Fi users never collide.
 */
export const chatRateLimiter = (req, res, next) => {
  const key = req.user?.id || req.ip || 'anonymous';
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  const recent = (userBuckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= MAX_MESSAGES) {
    const oldestInWindow = recent[0];
    const retryAfterMs = Math.max(250, oldestInWindow + WINDOW_MS - now);
    const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);

    res.set('Retry-After', String(retryAfterSeconds));
    return next(
      new ApiError(
        429,
        `Chat limit reached: maximum ${MAX_MESSAGES} messages per 10 seconds. Please wait ${retryAfterSeconds}s.`,
        {
          code: 'CHAT_RATE_LIMITED',
          details: {
            maxMessages: MAX_MESSAGES,
            windowSeconds: WINDOW_MS / 1000,
            retryAfterSeconds,
          },
        }
      )
    );
  }

  recent.push(now);
  userBuckets.set(key, recent);
  return next();
};
