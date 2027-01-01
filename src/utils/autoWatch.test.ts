import assert from 'node:assert/strict';
import test from 'node:test';
import { decideLatestMatchAction } from './autoWatch';

const own = { latestMatchId: '200', knownMatchId: '200', isListEmpty: false, isShowingPlayer: true, manual: false };
const elsewhere = { ...own, isShowingPlayer: false };

test('the automatic check never leaves another match or the sample when nothing is new', () => {
  assert.equal(decideLatestMatchAction(own), 'up-to-date');
  assert.equal(decideLatestMatchAction(elsewhere), 'up-to-date');
  assert.equal(decideLatestMatchAction({ ...elsewhere, knownMatchId: undefined }), 'remember');
});

test('a new match is loaded over own matches, and only announced over anything else', () => {
  assert.equal(decideLatestMatchAction({ ...own, latestMatchId: '201' }), 'load-new');
  assert.equal(decideLatestMatchAction({ ...elsewhere, latestMatchId: '201' }), 'notify-only');
});

test('an empty screen is filled, so a failed start recovers by itself', () => {
  const empty = { ...elsewhere, isListEmpty: true, knownMatchId: undefined };
  assert.equal(decideLatestMatchAction(empty), 'load');
});

test('a check the user asked for may switch to their own matches', () => {
  assert.equal(decideLatestMatchAction({ ...own, manual: true }), 'up-to-date');
  assert.equal(decideLatestMatchAction({ ...elsewhere, manual: true }), 'load');
  assert.equal(decideLatestMatchAction({ ...elsewhere, manual: true, latestMatchId: '201' }), 'load-new');
});
