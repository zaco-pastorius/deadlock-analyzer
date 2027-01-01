import assert from 'node:assert/strict';
import { CHEAP_ITEMS } from '../data/itemLeaveStats';
import test from 'node:test';
import {
  computeOverlayCounterRecommendations,
  describeCounterItems,
  pickNextCounterItems,
} from './overlayCounter';
import {
  addReadItems,
  applyScreenItems,
  nextMiniStage,
  parseMiniPayload,
  parseMiniStage,
  parsePurchased,
  resolveAutoStage,
  restoreAll,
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
  const none = { names: [], restored: [], givenUp: [] };
  const marked = togglePurchasedName(togglePurchasedName(none, 'Healbane'), 'Metal Skin');
  assert.deepEqual(marked.names, ['Healbane', 'Metal Skin']);
  assert.deepEqual(togglePurchasedName(marked, 'Healbane').names, ['Metal Skin']);
  const raw = serializePurchased(marked, 1000);
  assert.deepEqual(parsePurchased(raw, 2000), marked);
  assert.deepEqual(parsePurchased(raw, 1000 + 91 * 60 * 1000), none);
  assert.deepEqual(parsePurchased('broken'), none);
  assert.deepEqual(parsePurchased(null), none);
  assert.deepEqual(
    describeCounterItems([...marked.names, 'Not An Item'], 'ja').map((i) => i.name),
    ['ヒールベイン', 'メタルスキン']
  );
});

test('items read from the screen are marked, except those the player put back', () => {
  const read = addReadItems({ names: ['Healbane'], restored: [], givenUp: [] }, ['Healbane', 'Metal Skin']);
  assert.deepEqual(read.names, ['Healbane', 'Metal Skin']);
  assert.equal(addReadItems(read, ['Metal Skin']), read);

  const putBack = togglePurchasedName(read, 'Metal Skin');
  assert.deepEqual(addReadItems(putBack, ['Metal Skin']).names, ['Healbane']);
  assert.deepEqual(togglePurchasedName(putBack, 'Metal Skin'), read);
  assert.deepEqual(addReadItems(restoreAll(read), ['Healbane', 'Extra Regen']).names, ['Extra Regen']);
  // Sold: suggested again, and marked again when bought back, even after putting it back by hand
  assert.deepEqual(applyScreenItems(read, ['Healbane'], ['Metal Skin']).names, ['Healbane']);
  assert.deepEqual(applyScreenItems(putBack, ['Metal Skin']).names, ['Healbane']);
  assert.deepEqual(
    applyScreenItems(putBack, ['Metal Skin'], ['Metal Skin']).names,
    ['Healbane', 'Metal Skin']
  );
  assert.equal(applyScreenItems(read, ['Healbane'], ['Leech']), read);
  // Marks stored by the previous version have no list of restored items
  assert.deepEqual(parsePurchased('{"names":["Healbane"],"updatedAt":1}', 2).restored, []);
});

test('an item sold to make room is remembered until it is bought again or everything is put back', () => {
  const start = { names: ['Healbane', 'Grit'], restored: [], givenUp: [] };
  const sold = applyScreenItems(start, ['Healbane'], ['Grit'], ['Grit']);
  assert.deepEqual(sold, { names: ['Healbane'], restored: [], givenUp: ['Grit'] });
  assert.equal(applyScreenItems(sold, ['Healbane']), sold);
  assert.deepEqual(parsePurchased(serializePurchased(sold, 1), 2), sold);
  const rebought = applyScreenItems(sold, ['Healbane', 'Grit'], ['Grit']);
  assert.deepEqual(rebought, { names: ['Healbane', 'Grit'], restored: [], givenUp: [] });
  assert.deepEqual(restoreAll(sold).givenUp, []);
});

test('the automatic stage follows TAB and moves on with the own items', () => {
  const cheap = CHEAP_ITEMS.map(([name]) => name);
  const big = ['Metal Skin', 'Leech', 'Healbane', 'Colossus', 'Boundless Spirit', 'Cheat Death'].filter(
    (name) => !cheap.includes(name)
  );
  const slots = (cheapCount: number, bigCount = 0) => ({
    names: [...cheap.slice(0, cheapCount), ...big.slice(0, bigCount)],
  });
  assert.ok(big.length >= 4);
  assert.equal(resolveAutoStage(undefined, slots(0)), 'early');
  assert.equal(resolveAutoStage('early', slots(5)), 'mid');
  assert.equal(resolveAutoStage('late', slots(5)), 'late');
  // Many cheap items are not the late game
  assert.equal(resolveAutoStage('mid', slots(12)), 'mid');
  assert.equal(resolveAutoStage(undefined, slots(9, 3)), 'mid');
  assert.equal(resolveAutoStage('mid', slots(4, 4)), 'late');
});

test('the stage switch cycles and unknown stored values fall back', () => {
  assert.equal(nextMiniStage('auto'), 'early');
  assert.equal(nextMiniStage('late'), 'auto');
  assert.equal(parseMiniStage('mid'), 'mid');
  assert.equal(parseMiniStage('x'), 'auto');
  assert.equal(parseMiniPayload('{"items":1}'), null);
});
