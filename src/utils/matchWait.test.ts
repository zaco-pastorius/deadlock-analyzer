import assert from 'node:assert/strict';
import test from 'node:test';
import { DeadlockApiError } from './deadlockApi';
import { createMatchWait, nextWaitStep } from './matchWait';

const MIN = 60_000;
const quotaError = (retryAfterSec?: number) =>
  new DeadlockApiError('rate_limited', 'HTTP 429', { matchId: '163276899', retryAfterSec, quotaPeriodSec: 3600 });

test('waits only for a match that is unsaved while the Steam quota is used up', () => {
  assert.equal(createMatchWait(quotaError(1500), '42', 0)?.matchId, '163276899');
  assert.equal(createMatchWait(new DeadlockApiError('match_not_found', 'x', { matchId: '1' }), '', 0), null);
  assert.equal(
    createMatchWait(new DeadlockApiError('rate_limited', 'x', { matchId: '1', quotaPeriodSec: 60 }), '', 0),
    null
  );
  assert.equal(createMatchWait(new Error('x'), '', 0), null);
});

test('uses the Steam quota only after the wait, and stops in the end', () => {
  const wait = createMatchWait(quotaError(1500), '', 0)!;
  assert.equal(nextWaitStep(wait, 24 * MIN), 'saved');
  assert.equal(nextWaitStep(wait, 25 * MIN), 'steam');
  assert.equal(nextWaitStep(wait, 180 * MIN), 'stop');
});

test('a second quota error moves the Steam retry but not the end', () => {
  const first = createMatchWait(quotaError(1500), '', 0)!;
  const second = createMatchWait(quotaError(), '', 25 * MIN, first)!;
  assert.equal(second.giveUpAt, first.giveUpAt);
  assert.equal(nextWaitStep(second, 84 * MIN), 'saved');
  assert.equal(nextWaitStep(second, 85 * MIN), 'steam');
});
