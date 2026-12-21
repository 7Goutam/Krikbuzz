import { Ball } from '../models/Ball.js';
import { matchEvents } from '../utils/eventBus.js';
import { generateAiText, getAiStatus } from './aiService.js';

let commentaryHookAttached = false;

const buildCommentaryPrompt = ({ match, ball }) => {
  const situation =
    match.innings === 2 && match.target !== null
      ? `Chasing ${match.target}, need ${match.runsNeeded} off ${match.ballsRemaining} balls.`
      : `First innings (${match.totalOvers} overs).`;

  return [
    `Match: ${match.title} (${match.format}). ${situation}`,
    `Delivery: ${ball.label} (seq #${ball.seq}) — ${ball.bowler} to ${ball.batter}.`,
    `Outcome: ${ball.displayToken} (${ball.totalRuns} run(s), extra=${ball.extraType}, wicket=${ball.isWicket ? ball.wicketType : 'no'}).`,
    `Score after ball: ${match.battingTeam} ${match.score.runs}/${match.score.wickets} (${match.score.overs} ov, CRR ${match.score.runRate}).`,
    'Write ONE punchy, realistic TV-broadcast commentary sentence (max 24 words) using only these exact facts.',
  ].join('\n');
};

const generateForSingleBall = async ({ match, ball }) => {
  const aiStatus = getAiStatus();

  // If no LLM key is configured, mark skipped without delaying live broadcast
  if (!aiStatus.configured) {
    await Ball.updateOne(
      { matchId: match.matchId, seq: ball.seq },
      { $set: { aiCommentaryStatus: 'skipped' } }
    );
    return;
  }

  try {
    const result = await generateAiText({
      systemPrompt:
        'You are an energetic cricket TV commentator. Produce exactly one short sentence (max 24 words). Never invent facts or statistics beyond what is given.',
      userPrompt: buildCommentaryPrompt({ match, ball }),
      timeoutMs: 4500,
      temperature: 0.6,
      maxTokens: 70,
    });

    if (!result?.text) {
      await Ball.updateOne(
        { matchId: match.matchId, seq: ball.seq },
        { $set: { aiCommentaryStatus: 'skipped' } }
      );
      return;
    }

    const aiCommentary = result.text.replace(/^["']|["']$/g, '').trim();

    await Ball.updateOne(
      { matchId: match.matchId, seq: ball.seq },
      {
        $set: {
          aiCommentary,
          aiCommentaryStatus: 'generated',
        },
      }
    );

    matchEvents.emit('ball:aiCommentary', {
      matchId: match.matchId,
      seq: ball.seq,
      aiCommentary,
      aiCommentaryStatus: 'generated',
      provider: result.provider,
    });
  } catch (err) {
    console.warn(
      `⚠️  Non-blocking AI commentary failed for ${match.matchId}#${ball.seq}: ${err.message}`
    );
    await Ball.updateOne(
      { matchId: match.matchId, seq: ball.seq },
      { $set: { aiCommentaryStatus: 'failed' } }
    ).catch(() => {});
  }
};

/**
 * Subscribes to 'ball' events and runs AI commentary strictly asynchronously
 * using setImmediate so live ball broadcasting is NEVER blocked.
 */
export const attachAiCommentaryLifecycle = () => {
  if (commentaryHookAttached) return;
  commentaryHookAttached = true;

  matchEvents.on('ball', (payload) => {
    setImmediate(() => {
      generateForSingleBall(payload).catch(() => {});
    });
  });
};
