import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scorecard, bucketOf, pointsFor } from '../src/score.js';
import { localCheck } from '../src/moderation.js';

const ball = (o = {}) => ({ runs: 0, extras: 0, extra_type: null, wicket: false, ...o });

test('overs count legal balls only', () => {
  const s = scorecard([ball({ runs: 4 }), ball({ extras: 1, extra_type: 'wide' }), ball({ runs: 1 }),
    ball({ wicket: true }), ball(), ball(), ball()]);
  assert.deepEqual([s.runs, s.wickets, s.legal, s.overs, s.runRate], [6, 1, 6, '1.0', 6]);
});

test('run buckets', () => {
  assert.deepEqual([0, 5, 6, 10, 11, 20].map(bucketOf), ['0-5', '0-5', '6-10', '6-10', '11+', '11+']);
});

test('prediction points', () => {
  assert.equal(pointsFor('6-10', '6-10'), 10);
  assert.equal(pointsFor('0-5', '6-10'), 3);
  assert.equal(pointsFor('6-10', '11+'), 3);
  assert.equal(pointsFor('0-5', '11+'), 0);
});

test('moderation blocks abuse but not cricket talk', () => {
  assert.equal(localCheck('What a mishit by Kohli').allowed, true);
  assert.equal(localCheck('you bastard').allowed, false);
  assert.equal(localCheck('SH1T game').allowed, false);
});