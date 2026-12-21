import { Ball } from '../models/Ball.js';
import { generateAiText } from './aiService.js';
import { getMatchOrThrow } from './matchService.js';

const buildMatchContext = async (matchId) => {
  const match = await getMatchOrThrow(matchId);
  const summary = match.toSummary();

  const recentBalls = await Ball.find({ matchId: match.matchId })
    .sort({ seq: -1 })
    .limit(15)
    .lean();

  const totalBallsStored = await Ball.countDocuments({ matchId: match.matchId });

  const battingCard = (match.battingCard ?? []).map((b) => ({
    name: b.name,
    runs: b.runs,
    balls: b.balls,
    fours: b.fours,
    sixes: b.sixes,
    strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
    isOut: b.isOut,
    dismissal: b.dismissal || 'not out',
  }));

  const bowlingCard = (match.bowlingCard ?? []).map((bw) => ({
    name: bw.name,
    overs: bw.overs,
    legalBalls: bw.legalBalls,
    runsConceded: bw.runsConceded,
    wickets: bw.wickets,
    economy:
      bw.legalBalls > 0
        ? Number(((bw.runsConceded / bw.legalBalls) * 6).toFixed(2))
        : 0,
  }));

  const topScorer = [...battingCard].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] ?? null;
  const topWicketTaker =
    [...bowlingCard].sort(
      (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
    )[0] ?? null;

  const totalFours = battingCard.reduce((sum, b) => sum + b.fours, 0);
  const totalSixes = battingCard.reduce((sum, b) => sum + b.sixes, 0);
  const currentInningsOvers = (match.overSummaries ?? []).filter(
    (o) => o.innings === match.innings
  );
  const highestOver =
    [...currentInningsOvers].sort((a, b) => b.runs - a.runs)[0] ?? null;

  const contextData = {
    match: {
      matchId: summary.matchId,
      title: summary.title,
      format: summary.format,
      totalOvers: summary.totalOvers,
      venue: summary.venue,
      status: summary.status,
      result: summary.result,
      innings: summary.innings,
      battingTeam: summary.battingTeam,
      bowlingTeam: summary.bowlingTeam,
      target: summary.target,
      runsNeeded: summary.runsNeeded,
      ballsRemaining: summary.ballsRemaining,
      requiredRunRate: summary.requiredRunRate,
      lastSeq: summary.lastSeq,
    },
    score: summary.score,
    firstInningsScore: summary.firstInningsScore,
    currentPlayers: summary.currentPlayers,
    battingCard,
    bowlingCard,
    overSummaries: match.overSummaries ?? [],
    computedLeaders: {
      topScorer,
      topWicketTaker,
      totalFours,
      totalSixes,
      highestOver,
    },
    recentBalls: recentBalls.map((b) => ({
      seq: b.seq,
      label: b.label,
      innings: b.innings,
      batter: b.batter,
      bowler: b.bowler,
      displayToken: b.displayToken,
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
      commentary: b.commentary,
    })),
  };

  return {
    contextData,
    factsUsed: {
      score: `${summary.score.runs}/${summary.score.wickets}`,
      overs: summary.score.overs,
      runRate: summary.score.runRate,
      latestSeq: summary.lastSeq,
      ballsAnalyzed: totalBallsStored,
    },
  };
};

/**
 * Deterministic DB-grounded answer generator used when no LLM API key is configured
 * or if the AI provider times out. Explicitly refuses out-of-scope questions to prevent hallucinations.
 */
const answerFromStoredRecords = (question, data) => {
  const q = question.toLowerCase();
  const { match, score, currentPlayers, computedLeaders, recentBalls, firstInningsScore } = data;

  // Reject out-of-scope historical/external/biographical queries immediately (prevents false keyword hits)
  if (
    /\b(19\d\d|20[01]\d|202[0-5]|world cup|ipl|ashes|champions trophy|olympics|birthday|age|wife|salary|net worth|weather|forecast|tomorrow|yesterday)\b/i.test(
      q
    )
  ) {
    return `I can only answer using the stored records for ${match.title} (currently ${match.battingTeam} ${score.runs}/${score.wickets} in ${score.overs} overs, seq #${match.lastSeq}). That information is not available in the match database.`;
  }

  if (/\b(result|who won|winner)\b/.test(q)) {
    return match.result
      ? `Match result: ${match.result}. Final chase score was ${match.battingTeam} ${score.runs}/${score.wickets} in ${score.overs} overs.`
      : `The match is still ${match.status.replace('_', ' ')} (${match.battingTeam} ${score.runs}/${score.wickets} in ${score.overs} overs), so no winner is decided yet.`;
  }

  if (/\b(target|need|required|rrr|chase)\b/.test(q)) {
    if (match.innings === 2 && match.target !== null) {
      return `${match.battingTeam} are chasing a target of ${match.target}. They need ${match.runsNeeded} more runs from ${match.ballsRemaining} balls (RRR: ${match.requiredRunRate ?? 'N/A'}).`;
    }
    return `We are currently in Innings 1 (${match.battingTeam} ${score.runs}/${score.wickets} in ${score.overs} overs). No target has been set yet.`;
  }

  if (/\b(top scorer|highest scorer|most runs|leading batter|best batter|who scored most)\b/.test(q)) {
    const t = computedLeaders.topScorer;
    if (!t) return 'No batting records have been stored for this innings yet.';
    const fourLabel = t.fours === 1 ? 'four' : 'fours';
    const sixLabel = t.sixes === 1 ? 'six' : 'sixes';
    return `${t.name} is the top scorer in this innings with ${t.runs} runs off ${t.balls} balls (${t.fours} ${fourLabel}, ${t.sixes} ${sixLabel}, SR ${t.strikeRate}).`;
  }

  if (/\b(best bowler|top wicket|most wickets|leading bowler|wickets)\b/.test(q)) {
    const bw = computedLeaders.topWicketTaker;
    if (!bw) return 'No bowling figures have been recorded yet.';
    const wLabel = bw.wickets === 1 ? 'wicket' : 'wickets';
    return `${bw.name} leads the bowling attack with ${bw.wickets} ${wLabel} for ${bw.runsConceded} runs in ${bw.overs} overs (economy ${bw.economy}).`;
  }

  if (/\b(extra|extras|wide|wides|no[- ]?ball|bye|leg[- ]?bye)\b/.test(q)) {
    const ex = score.extras;
    return `Total extras so far: ${ex.total} (Wides: ${ex.wides}, No-balls: ${ex.noballs}, Byes: ${ex.byes}, Leg-byes: ${ex.legbyes}).`;
  }

  if (/\b(four|fours|six|sixes|boundar)\b/.test(q)) {
    return `This innings has ${computedLeaders.totalFours} four(s) and ${computedLeaders.totalSixes} six(es) (${computedLeaders.totalFours + computedLeaders.totalSixes} total boundaries).`;
  }

  if (/\b(highest over|best over|biggest over|most expensive over)\b/.test(q)) {
    const ov = computedLeaders.highestOver;
    if (!ov) return 'No over summaries are stored for this innings yet.';
    return `The highest-scoring over in Innings ${ov.innings} so far is Over ${ov.overNumber} with ${ov.runs} runs and ${ov.wickets} wicket(s).`;
  }

  if (/\b(last ball|latest ball|previous ball|what happened)\b/.test(q)) {
    const last = recentBalls[0];
    if (!last) return 'No deliveries have been bowled yet.';
    return `Latest delivery (seq #${last.seq}, ${last.label}): ${last.displayToken} — ${last.commentary}`;
  }

  if (/\b(recent|last \d+ ball|last five|last over)\b/.test(q)) {
    const slice = recentBalls.slice(0, 6).reverse();
    if (slice.length === 0) return 'No recent deliveries are stored yet.';
    const tokens = slice.map((b) => `${b.label}:${b.displayToken}`).join(', ');
    return `Most recent deliveries: ${tokens}. Current score is ${match.battingTeam} ${score.runs}/${score.wickets} (${score.overs} overs).`;
  }

  if (/\b(striker|batting now|creased?|on strike|who is batting|current bowler|bowling now)\b/.test(q)) {
    return `At the crease: ${currentPlayers.striker} (striker) and ${currentPlayers.nonStriker} (non-striker). Currently bowling: ${currentPlayers.bowler}.`;
  }

  if (/\b(first innings|1st innings)\b/.test(q)) {
    return firstInningsScore?.battingTeam
      ? `First innings total: ${firstInningsScore.battingTeam} scored ${firstInningsScore.runs}/${firstInningsScore.wickets} in ${firstInningsScore.overs} overs (RR ${firstInningsScore.runRate}).`
      : `We are still in the first innings (${match.battingTeam} ${score.runs}/${score.wickets} in ${score.overs} overs).`;
  }

  if (/\b(score|run rate|crr|over|overs|status|summary|how is)\b/.test(q)) {
    const chaseNote =
      match.innings === 2 && match.target !== null
        ? ` Target is ${match.target} (need ${match.runsNeeded} off ${match.ballsRemaining} balls, RRR ${match.requiredRunRate}).`
        : '';
    return `${match.title}: ${match.battingTeam} are ${score.runs}/${score.wickets} after ${score.overs} overs (CRR ${score.runRate}).${chaseNote}`;
  }

  // Honest refusal for questions outside stored match data (prevents hallucinations!)
  return `I can only answer using the stored records for ${match.title} (currently ${match.battingTeam} ${score.runs}/${score.wickets} in ${score.overs} overs, seq #${match.lastSeq}). That specific information is not available in the match database. Try asking about the score, run rate, top scorer, best bowler, extras, recent balls, or target.`;
};

export const askTheMatch = async ({ matchId, question }) => {
  const { contextData, factsUsed } = await buildMatchContext(matchId);

  try {
    const aiReply = await generateAiText({
      systemPrompt: [
        'You are Krikbuzz Live\'s factual cricket match analyst.',
        'STRICT GROUNDING RULES:',
        '1. Answer ONLY using the MATCH_DATA JSON provided below.',
        '2. NEVER invent statistics, historical trivia, player biographies, or predictions about future events.',
        '3. If the answer cannot be found directly in MATCH_DATA, state clearly: "That information is not available in the stored match records."',
        '4. Be concise (2-4 sentences) and cite exact numbers/overs from MATCH_DATA.',
      ].join('\n'),
      userPrompt: `MATCH_DATA:\n${JSON.stringify(contextData)}\n\nQUESTION: ${question}`,
      timeoutMs: 6000,
      temperature: 0.1,
      maxTokens: 220,
    });

    if (aiReply?.text) {
      return {
        matchId: contextData.match.matchId,
        question,
        answer: aiReply.text,
        grounded: true,
        provider: aiReply.provider,
        factsUsed,
      };
    }
  } catch (err) {
    console.warn(`⚠️  Ask the Match AI fallback triggered: ${err.message}`);
  }

  return {
    matchId: contextData.match.matchId,
    question,
    answer: answerFromStoredRecords(question, contextData),
    grounded: true,
    provider: 'db-grounded-fallback',
    factsUsed,
  };
};
