import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGroundedLine, fallbackCommentary, answerFrom, guessIntent, factsOf, fallbackHighlights }
  from '../src/grounding.js';

const b = (o) => ({ innings: 1, over_no: 1, ball_no: 1, batter: 'Arjun', bowler: 'Rohan',
  runs: 0, extras: 0, extra_type: null, wicket: false, ...o });

test('commentary guard rejects invented numbers and stats', () => {
  const ball = b({ runs: 4 });
  assert.equal(isGroundedLine('FOUR! Arjun finds the gap.', ball), true);
  assert.equal(isGroundedLine('Arjun hits his 5th four of the day', ball), false);
  assert.equal(isGroundedLine('That brings up his fifty', ball), false);
  assert.equal(isGroundedLine('Arjun smashes 6 runs', ball), false);
});

test('fallback commentary covers every kind of ball', () => {
  const kinds = [{}, { runs: 1 }, { runs: 2 }, { runs: 3 }, { runs: 4 }, { runs: 6 }, { wicket: true },
    { extras: 1, extra_type: 'wide' }, { extras: 1, extra_type: 'noball' },
    { extras: 1, extra_type: 'noball', runs: 4 }];
  for (const k of kinds) assert.ok(fallbackCommentary(b(k)).length > 5);
});

test('Ask the match answers come from the data', () => {
  const balls = [b({ runs: 6 }), b({ runs: 4, ball_no: 2 }),
    b({ batter: 'Vikram', runs: 1, ball_no: 3 }), b({ wicket: true, ball_no: 4 })];
  assert.match(answerFrom(balls, 'top_scorer'), /Arjun leads with 10 runs/);
  assert.match(answerFrom(balls, 'sixes'), /1 six/);
  assert.match(answerFrom(balls, 'current_score'), /11\/1 after 0\.4 overs/);
  assert.match(answerFrom(balls, 'player_runs', 'Vikram'), /Vikram .*1 run/);
  assert.match(answerFrom(balls, 'player_runs', 'Kohli'), /don't have/);
  assert.match(answerFrom(balls, 'unknown'), /only answer/);
  assert.match(answerFrom([], 'top_scorer'), /No balls/);
});

test('keyword fallback picks the right question', () => {
  const names = ['Arjun', 'Rohan'];
  assert.equal(guessIntent('Who is the top scorer?', names).intent, 'top_scorer');
  assert.equal(guessIntent('how many sixes?', names).intent, 'sixes');
  assert.equal(guessIntent('How many runs has Arjun scored', names).player, 'Arjun');
  assert.equal(guessIntent('Will it rain in Mumbai?', names).intent, 'unknown');
});

test('innings highlights are always three', () => {
  const h = fallbackHighlights(factsOf([b({ runs: 6 }), b({ runs: 4, ball_no: 2 }), b({ wicket: true, ball_no: 3 })]));
  assert.equal(h.length, 3);
  assert.match(h[0], /Arjun.*10/);
});