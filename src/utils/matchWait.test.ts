import assert from 'node:assert/strict';
import test from 'node:test';
import { DeadlockApiError } from './deadlockApi';
import type { MatchRecord } from '../types/deadlock';
import { createMatchWait, keepsWaitingFor, nextWaitStep, shouldKeepView, waitAfterMiss } from './matchWait';

const MIN = 60_000;
const START = { accountId: '42', selectedAtStart: 'a' };
const record = (id: string, matchId: string, accountId: string) => ({ id, matchId, accountId }) as MatchRecord;
const quotaError = (retryAfterSec?: number) =>
  new DeadlockApiError('rate_limited', 'HTTP 429', { matchId: '163276899', retryAfterSec, quotaPeriodSec: 3600 });

test('waits only for a match that is unsaved while the Steam quota is used up', () => {
  assert.equal(createMatchWait(quotaError(1500), START, 0)?.matchId, '163276899');
  assert.equal(createMatchWait(new DeadlockApiError('match_not_found', 'x', { matchId: '1' }), START, 0), null);
  assert.equal(
    createMatchWait(new DeadlockApiError('rate_limited', 'x', { matchId: '1', quotaPeriodSec: 60 }), START, 0),
    null
  );
  assert.equal(createMatchWait(new Error('x'), START, 0), null);
});

test('uses the Steam quota only after the wait, and stops in the end', () => {
  const wait = createMatchWait(quotaError(1500), START, 0)!;
  assert.equal(nextWaitStep(wait, 24 * MIN), 'saved');
  assert.equal(nextWaitStep(wait, 25 * MIN), 'steam');
  assert.equal(nextWaitStep(wait, 180 * MIN), 'stop');
});

test('a second quota error moves the Steam retry but not the end', () => {
  const first = createMatchWait(quotaError(1500), START, 0)!;
  const second = waitAfterMiss(first, 'steam', quotaError(), 25 * MIN);
  assert.equal(second.giveUpAt, first.giveUpAt);
  assert.equal(nextWaitStep(second, 84 * MIN), 'saved');
  assert.equal(nextWaitStep(second, 85 * MIN), 'steam');
});

test('any failure of a Steam step waits before using the quota again', () => {
  const wait = createMatchWait(quotaError(1500), START, 0)!;
  const next = waitAfterMiss(wait, 'steam', new DeadlockApiError('server_error', 'x'), 25 * MIN);
  assert.equal(nextWaitStep(next, 26 * MIN), 'saved');
  assert.equal(nextWaitStep(next, 55 * MIN), 'steam');
  assert.equal(waitAfterMiss(wait, 'saved', new Error('x'), MIN), wait);
});

test('keeps the view only when another match was opened after the wait began', () => {
  const wait = createMatchWait(quotaError(), START, 0)!;
  const matches = [record('a', '1', '42'), record('b', '2', '42'), record('c', '163276899', '42')];
  assert.equal(shouldKeepView(wait, matches, 'a'), false);
  assert.equal(shouldKeepView(wait, matches, 'b'), true);
  assert.equal(shouldKeepView(wait, matches, 'c'), false);
  assert.equal(shouldKeepView(wait, matches, 'gone'), false);
});

test("another player's list ends the wait, a refresh of the same player does not", () => {
  const wait = createMatchWait(quotaError(), { ...START, accountId: '' }, 0)!;
  assert.equal(keepsWaitingFor(wait, [record('a', '1', '42')], '42'), true);
  assert.equal(keepsWaitingFor(wait, [record('a', '1', '42')], '7'), false);
  assert.equal(keepsWaitingFor({ ...wait, accountId: '7' }, [], '7'), true);
});
