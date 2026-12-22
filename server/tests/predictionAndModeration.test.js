import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chatRateLimiter } from '../src/middleware/chatRateLimiter.js';
import {
  calculatePredictionPoints,
  getOpenPredictionWindow,
} from '../src/services/predictionService.js';

describe('Prediction Rules & Scoring', () => {
  it('awards exact and proximity points properly', () => {
    assert.equal(calculatePredictionPoints(10, 10), 10);
    assert.equal(calculatePredictionPoints(9, 10), 6);
    assert.equal(calculatePredictionPoints(11, 10), 6);
    assert.equal(calculatePredictionPoints(8, 10), 4);
    assert.equal(calculatePredictionPoints(13, 10), 2);
    assert.equal(calculatePredictionPoints(14, 10), 0);
  });

  it('locks predictions accurately based on match state', () => {
    assert.deepEqual(
      getOpenPredictionWindow({ status: 'completed', innings: 2, totalOvers: 10, score: { legalBalls: 60 } }),
      { open: false, reason: 'Match is completed' }
    );

    const beforeBall1 = getOpenPredictionWindow({
      status: 'live',
      innings: 1,
      totalOvers: 10,
      cycleCount: 0,
      score: { legalBalls: 0 },
    });
    assert.equal(beforeBall1.open, true);
    assert.equal(beforeBall1.targetOver, 1);

    const midOver1 = getOpenPredictionWindow({
      status: 'live',
      innings: 1,
      totalOvers: 10,
      cycleCount: 0,
      score: { legalBalls: 2 },
    });
    assert.equal(midOver1.open, true);
    assert.equal(midOver1.targetOver, 2);

    const finalOver = getOpenPredictionWindow({
      status: 'live',
      innings: 1,
      totalOvers: 10,
      cycleCount: 0,
      score: { legalBalls: 55 },
    });
    assert.equal(finalOver.open, false);

    const breakWin = getOpenPredictionWindow({
      status: 'innings_break',
      innings: 1,
      totalOvers: 10,
      cycleCount: 2,
      score: { legalBalls: 60 },
    });
    assert.equal(breakWin.open, true);
    assert.equal(breakWin.innings, 2);
    assert.equal(breakWin.targetOver, 1);
    assert.equal(breakWin.cycleCount, 2);
  });
});

describe('Chat Rate Limiter (5 messages / 10s per user)', () => {
  const invokeLimiter = (userId) =>
    new Promise((resolve) => {
      const headers = {};
      const req = { user: { id: userId }, ip: '127.0.0.1' };
      const res = {
        set(k, v) {
          headers[k] = v;
        },
      };
      chatRateLimiter(req, res, (err) => {
        resolve({ err, headers });
      });
    });

  it('allows 5 messages, blocks the 6th with 429, and isolates different users', async () => {
    const userA = `test-user-a-${Date.now()}`;
    const userB = `test-user-b-${Date.now()}`;

    for (let i = 0; i < 5; i++) {
      const r = await invokeLimiter(userA);
      assert.equal(r.err, undefined, `Message ${i + 1} should be allowed`);
    }

    const sixth = await invokeLimiter(userA);
    assert.equal(sixth.err?.statusCode, 429);
    assert.ok(sixth.headers['Retry-After'], 'Should set Retry-After header');

    const otherUser = await invokeLimiter(userB);
    assert.equal(otherUser.err, undefined, 'Different user must not be blocked');
  });
});
