import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeOverlayCounterRecommendations,
  describeCounterItems,
  pickNextCounterItems,
} from './overlayCounter';
import {
  nextMiniStage,
  parseMiniPayload,
  parseMiniStage,
  parsePurchased,
  serializePurchased,
  togglePurchasedName,
} from './overlayMini';

const ENEMIES = [13, 12, 16, 6, 72, 1];
const base = { selfHeroId: 19, enemyHeroIds: ENEMIES, lang: 'ja' as const };

test('a bought item disappears and the next one moves up', () => {
  const params = { ...base, stage: 'early' as const, limit: 3 };
  const before = pickNextCounterItems(params).map((i) => i.enName);
  const after = pickNextCounterItems({ ...params, ownedItemNames: [before[0]] }).map((i) => i.enName);
  assert.equal(before.length, 3);
  assert.equal(after.length, 3);
  assert.deepEqual(after.slice(0, 2), before.slice(1));
  assert.ok(!before.includes(after[2]));

  const full = computeOverlayCounterRecommendations({ ...base, ownedItemNames: [before[0]] });
  assert.ok(full.recommendations.every((i) => i.enName !== before[0]));
});

test('once a stage is bought out the later stages fill in, then the earlier ones', () => {
  const owned = computeOverlayCounterRecommendations({ ...base, gameStage: 'early', limit: 99 })
    .recommendations.map((i) => i.enName);
  const next = pickNextCounterItems({ ...base, stage: 'early', limit: 3, ownedItemNames: owned });
  assert.deepEqual(next.map((i) => i.stage), ['mid', 'mid', 'mid']);

  const late = computeOverlayCounterRecommendations({ ...base, gameStage: 'late', limit: 99 })
    .recommendations.map((i) => i.enName);
  const wrapped = pickNextCounterItems({ ...base, stage: 'late', limit: 3, ownedItemNames: late });
  assert.deepEqual(wrapped.map((i) => i.stage), ['mid', 'mid', 'mid']);
});

test('every suggestion has a short purpose, without Japanese in English mode', () => {
  for (const lang of ['ja', 'en'] as const) {
    const items = computeOverlayCounterRecommendations({ ...base, lang, limit: 99 }).recommendations;
    assert.ok(items.length > 0);
    for (const item of items) {
      assert.ok(item.purposeLabel.length > 0);
      if (lang === 'en') assert.doesNotMatch(item.purposeLabel, /[\u3040-\u30ff\u4e00-\u9fff]/);
    }
  }
  const healOnly = computeOverlayCounterRecommendations({ ...base, threatFilter: 'heal', limit: 99 });
  const healbane = healOnly.recommendations.find((i) => i.enName === 'Healbane');
  assert.equal(healbane?.purposeLabel, '回復対策');
});

test('bought marks toggle, survive a reload, and expire', () => {
  const marked = togglePurchasedName(togglePurchasedName([], 'Healbane'), 'Metal Skin');
  assert.deepEqual(marked, ['Healbane', 'Metal Skin']);
  assert.deepEqual(togglePurchasedName(marked, 'Healbane'), ['Metal Skin']);
  const raw = serializePurchased(marked, 1000);
  assert.deepEqual(parsePurchased(raw, 2000), marked);
  assert.deepEqual(parsePurchased(raw, 1000 + 91 * 60 * 1000), []);
  assert.deepEqual(parsePurchased('broken'), []);
  assert.deepEqual(parsePurchased(null), []);
  assert.deepEqual(
    describeCounterItems([...marked, 'Not An Item'], 'ja').map((i) => i.name),
    ['ヒールベイン', 'メタルスキン']
  );
});

test('the stage switch cycles and unknown stored values fall back', () => {
  assert.equal(nextMiniStage('auto'), 'early');
  assert.equal(nextMiniStage('late'), 'auto');
  assert.equal(parseMiniStage('mid'), 'mid');
  assert.equal(parseMiniStage('x'), 'auto');
  assert.equal(parseMiniPayload('{"items":1}'), null);
});
