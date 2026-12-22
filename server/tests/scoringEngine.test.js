import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyDeliveryToMatch,
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
  startSecondInnings,
} from '../src/services/scoringEngine.js';
import { buildInitialDemoMatch } from '../src/utils/demoMatchData.js';

describe('Cricket Scoring Engine', () => {
  it('formats overs and run rates accurately', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(5), '0.5');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(16), '2.4');
    assert.equal(formatOvers(60), '10.0');

    assert.equal(calculateRunRate(0, 0), 0);
    assert.equal(calculateRunRate(18, 12), 9);
    assert.equal(calculateRunRate(10, 6), 10);

    assert.equal(calculateRequiredRunRate(null, 0, 0, 10), null);
    assert.equal(calculateRequiredRunRate(101, 41, 30, 10), 12);
    assert.equal(calculateRequiredRunRate(101, 90, 60, 10), null);
  });

  it('handles wides, no-balls, byes, leg-byes, wickets, and strike rotation', () => {
    let state = buildInitialDemoMatch();
    const opener1 = state.currentPlayers.striker;
    const opener2 = state.currentPlayers.nonStriker;
    const firstBowler = state.currentPlayers.bowler;

    // 1 run -> rotates strike
    let res = applyDeliveryToMatch(state, { runsOffBat: 1 });
    state = res.nextMatchState;
    assert.equal(res.ballPayload.seq, 1);
    assert.equal(state.currentPlayers.striker, opener2);
    assert.equal(state.score.legalBalls, 1);

    // Wide + 1 extra -> illegal ball, 2 wide extras, rotates strike back
    res = applyDeliveryToMatch(state, { extraType: 'wide', extraRuns: 1 });
    state = res.nextMatchState;
    assert.equal(res.ballPayload.displayToken, 'WD+1');
    assert.equal(res.ballPayload.isLegalDelivery, false);
    assert.equal(state.score.legalBalls, 1);
    assert.equal(state.score.runs, 3);
    assert.equal(state.score.extras.wides, 2);
    assert.equal(state.currentPlayers.striker, opener1);

    // No-ball + 4 off bat -> illegal ball, 5 runs, batter credited 4 & ball faced
    res = applyDeliveryToMatch(state, { extraType: 'noball', runsOffBat: 4 });
    state = res.nextMatchState;
    assert.equal(res.ballPayload.displayToken, 'NB+4');
    assert.equal(state.score.legalBalls, 1);
    assert.equal(state.score.runs, 8);
    assert.equal(state.score.extras.noballs, 1);
    assert.equal(state.battingCard.find((b) => b.name === opener1).runs, 5);
    assert.equal(state.battingCard.find((b) => b.name === opener1).fours, 1);

    // Leg-bye 2 -> legal ball, bowler NOT charged
    res = applyDeliveryToMatch(state, { extraType: 'legbye', extraRuns: 2 });
    state = res.nextMatchState;
    assert.equal(res.ballPayload.displayToken, 'LB2');
    assert.equal(state.score.legalBalls, 2);
    assert.equal(state.score.extras.legbyes, 2);
    assert.equal(state.bowlingCard[0].runsConceded, 8);

    // Bye 1 -> legal ball, bowler NOT charged
    res = applyDeliveryToMatch(state, { extraType: 'bye', extraRuns: 1 });
    state = res.nextMatchState;
    assert.equal(res.ballPayload.displayToken, 'B1');
    assert.equal(state.score.legalBalls, 3);
    assert.equal(state.score.extras.byes, 1);

    // Bowled wicket -> bowler gets credit
    res = applyDeliveryToMatch(state, { isWicket: true, wicketType: 'bowled' });
    state = res.nextMatchState;
    assert.equal(state.score.wickets, 1);
    assert.equal(state.score.legalBalls, 4);
    assert.equal(state.bowlingCard[0].wickets, 1);

    // Run-out -> bowler does NOT get credit
    res = applyDeliveryToMatch(state, { isWicket: true, wicketType: 'runout' });
    state = res.nextMatchState;
    assert.equal(state.score.wickets, 2);
    assert.equal(state.score.legalBalls, 5);
    assert.equal(state.bowlingCard[0].wickets, 1);

    // Ball 6 single -> over completes, double rotation keeps batter on strike, bowler changes
    const ball6Batter = state.currentPlayers.striker;
    res = applyDeliveryToMatch(state, { runsOffBat: 1 });
    state = res.nextMatchState;
    assert.equal(res.events.overCompleted, true);
    assert.equal(res.events.completedOverNumber, 1);
    assert.equal(res.events.completedOverRuns, 12);
    assert.equal(state.score.overs, '1.0');
    assert.equal(state.currentPlayers.striker, ball6Batter);
    assert.notEqual(state.currentPlayers.bowler, firstBowler);
  });

  it('rejects impossible wicket combinations on wides and no-balls', () => {
    const state = buildInitialDemoMatch();
    assert.throws(() =>
      applyDeliveryToMatch(state, { extraType: 'wide', isWicket: true, wicketType: 'lbw' })
    );
    assert.throws(() =>
      applyDeliveryToMatch(state, { extraType: 'noball', isWicket: true, wicketType: 'bowled' })
    );
    assert.throws(() =>
      applyDeliveryToMatch(state, { extraType: 'bye', extraRuns: 0 })
    );
  });

  it('transitions innings cleanly and computes chase win, bowling win, and tie', () => {
    // Win by wickets
    let m1 = { ...buildInitialDemoMatch(), totalOvers: 1 };
    for (let i = 0; i < 6; i++) {
      m1 = applyDeliveryToMatch(m1, { runsOffBat: i === 0 ? 4 : 0 }).nextMatchState;
    }
    assert.equal(m1.status, 'innings_break');
    assert.equal(m1.target, 5);

    m1 = startSecondInnings(m1);
    const chaseRes = applyDeliveryToMatch(m1, { runsOffBat: 6 });
    assert.equal(chaseRes.nextMatchState.status, 'completed');
    assert.equal(chaseRes.nextMatchState.result, 'Delhi Strikers won by 10 wickets');

    // Match tied
    let m2 = { ...buildInitialDemoMatch(), totalOvers: 1 };
    for (let i = 0; i < 6; i++) {
      m2 = applyDeliveryToMatch(m2, { runsOffBat: 1 }).nextMatchState;
    }
    m2 = startSecondInnings(m2);
    for (let i = 0; i < 6; i++) {
      m2 = applyDeliveryToMatch(m2, { runsOffBat: 1 }).nextMatchState;
    }
    assert.equal(m2.result, 'Match tied');

    // Bowling team wins by runs
    let m3 = { ...buildInitialDemoMatch(), totalOvers: 1 };
    for (let i = 0; i < 6; i++) {
      m3 = applyDeliveryToMatch(m3, { runsOffBat: 2 }).nextMatchState;
    }
    m3 = startSecondInnings(m3);
    for (let i = 0; i < 6; i++) {
      m3 = applyDeliveryToMatch(m3, { runsOffBat: 1 }).nextMatchState;
    }
    assert.equal(m3.result, 'Mumbai Challengers won by 6 runs');
  });
});
