import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchRecord } from '../types/deadlock';
import {
  GOAL_METRICS,
  computeGoalStreak,
  computeRecentAverage,
  evaluateGoal,
  getActiveGoals,
  parseMatchGoalsStore,
  recordGoalResults,
  setAccountGoals,
  suggestTarget,
} from './matchGoals';

const JA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;
const ACC = '123';

function makeMatch(overrides: Partial<MatchRecord>): MatchRecord {
  return {
    id: `api-${overrides.matchId ?? '1'}`,
    matchId: '1',
    accountId: ACC,
    source: 'api',
    orderIndex: 100,
    timestamp: 2000,
    date: '',
    heroId: 13,
    hero: 'ヘイズ (Haze)',
    result: 'Win',
    durationSec: 1800,
    duration: 30,
    kills: 8,
    deaths: 6,
    assists: 10,
    souls: 30000,
    lastHits: 120,
    denies: 5,
    playerDamage: 27000,
    objectiveDamage: 6000,
    healing: 0,
    items: [],
    memo: '',
    ...overrides,
  };
}

test('evaluateGoal handles "at most" and "at least" goals, including an exact hit', () => {
  const m = makeMatch({});
  assert.deepEqual(evaluateGoal({ metric: 'deathsPer10', target: 2 }, m), {
    metric: 'deathsPer10',
    target: 2,
    value: 2,
    achieved: true,
  });
  assert.equal(evaluateGoal({ metric: 'deathsPer10', target: 1.9 }, m).achieved, false);
  assert.equal(evaluateGoal({ metric: 'soulsPerMin', target: 1000 }, m).achieved, true);
  assert.equal(evaluateGoal({ metric: 'soulsPerMin', target: 1010 }, m).achieved, false);
  assert.equal(evaluateGoal({ metric: 'kda', target: 3 }, m).value, 3);
  assert.equal(evaluateGoal({ metric: 'kda', target: 18 }, makeMatch({ deaths: 0 })).achieved, true);
});

test('only matches that start after the goal was set are judged, once each', () => {
  const store = setAccountGoals({}, ACC, [{ metric: 'denies', target: 5 }], 1500);
  const before = makeMatch({ matchId: '1', timestamp: 1000 });
  const after = makeMatch({ matchId: '2', timestamp: 2000 });
  const next = recordGoalResults(store, [after, before]);
  assert.deepEqual(next[ACC].results.map((r) => r.matchId), ['2']);
  assert.equal(recordGoalResults(next, [after, before]), next);
});

test('a match is judged by the goals in force when it started, even if loaded after an edit', () => {
  let store = setAccountGoals({}, ACC, [{ metric: 'denies', target: 5 }], 1000);
  store = setAccountGoals(store, ACC, [{ metric: 'denies', target: 9 }], 3000);
  store = recordGoalResults(store, [
    makeMatch({ matchId: '2', timestamp: 4000 }),
    makeMatch({ matchId: '1', timestamp: 2000 }),
  ]);
  assert.deepEqual(
    store[ACC].results.map((r) => [r.matchId, r.outcomes[0].target, r.outcomes[0].achieved]),
    [['2', 9, false], ['1', 5, true]]
  );
  const off = setAccountGoals(store, ACC, [], 5000);
  assert.deepEqual(getActiveGoals(off[ACC]), []);
  assert.equal(recordGoalResults(off, [makeMatch({ matchId: '3', timestamp: 6000 })]), off);
});

test('other accounts, samples and manual entries are never judged', () => {
  const store = setAccountGoals({}, ACC, [{ metric: 'denies', target: 1 }], 1000);
  const same = recordGoalResults(store, [
    makeMatch({ matchId: '1', accountId: '999' }),
    makeMatch({ matchId: '2', source: 'sample' }),
    makeMatch({ matchId: '3', source: 'manual' }),
    makeMatch({ matchId: null }),
  ]);
  assert.equal(same, store);
});

test('damage goals wait until match details are published instead of failing on zeros', () => {
  const store = setAccountGoals({}, ACC, [{ metric: 'objectiveDamage', target: 5000 }], 1000);
  const partial = makeMatch({ objectiveDamage: 0, rawSource: { metaMatched: false } });
  assert.equal(recordGoalResults(store, [partial]), store);
  const full = makeMatch({ rawSource: { metaMatched: true } });
  assert.equal(recordGoalResults(store, [full])[ACC].results[0].outcomes[0].achieved, true);
  assert.equal(computeRecentAverage('objectiveDamage', [partial]), null);
  assert.equal(computeRecentAverage('objectiveDamage', [partial, full]), 6000);
});

test('streak counts the newest matches where every goal was met', () => {
  let store = setAccountGoals({}, ACC, [{ metric: 'denies', target: 5 }], 1000);
  assert.equal(computeGoalStreak(store[ACC].results), 0);
  store = recordGoalResults(store, [
    makeMatch({ matchId: '4', timestamp: 5000 }),
    makeMatch({ matchId: '3', timestamp: 4000 }),
    makeMatch({ matchId: '2', timestamp: 3000, denies: 0 }),
    makeMatch({ matchId: '1', timestamp: 2000 }),
  ]);
  assert.equal(computeGoalStreak(store[ACC].results), 2);
});

test('suggested targets are always better than the average', () => {
  assert.equal(suggestTarget('deathsPer10', 2), 1.8);
  assert.equal(suggestTarget('deathsPer10', 0.1), 0);
  assert.equal(suggestTarget('soulsPerMin', 1000), 1100);
  assert.equal(suggestTarget('denies', 0), 1);
  assert.equal(suggestTarget('kda', 3), 3.3);
});

test('stored goals survive a round trip and broken data is dropped', () => {
  const store = recordGoalResults(
    setAccountGoals({}, ACC, [{ metric: 'kda', target: 3 }], 1000),
    [makeMatch({})]
  );
  assert.deepEqual(parseMatchGoalsStore(JSON.stringify(store)), store);
  assert.deepEqual(parseMatchGoalsStore('{oops'), {});
  assert.deepEqual(parseMatchGoalsStore('[]'), {});
  assert.deepEqual(
    parseMatchGoalsStore(
      JSON.stringify({ [ACC]: { revisions: [{ setAt: 1, goals: [{ metric: 'nope', target: 1 }] }] } })
    ),
    { [ACC]: { revisions: [], results: [] } }
  );
});

test('English metric labels contain no Japanese characters', () => {
  for (const def of GOAL_METRICS) assert.doesNotMatch(def.en, JA_REGEX);
});
