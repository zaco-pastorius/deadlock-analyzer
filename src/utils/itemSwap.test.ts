import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_COMPONENTS } from '../data/itemComponents';
import { ITEM_ICON_SIGNATURES } from '../data/itemIconSignatures';
import { CHEAP_ITEMS, ITEM_LEAVE_RATE_BY_HERO } from '../data/itemLeaveStats';
import { OFFICIAL_ITEM_NAMES_JA } from '../data/itemNamesJa';
import { BUILTIN_HEROES } from '../data/heroes';
import { getAllComponents } from './itemScanner';
import { suggestItemSwap } from './itemSwap';

const INFERNUS = 1;
const base = { selfHeroId: INFERNUS, enemyHeroIds: [2, 3, 4, 7, 8, 10], lang: 'ja' as const };
const BUILD = [
  'Restorative Shot', 'Mystic Shot', 'Greater Expansion', 'Toxic Bullets', 'Boundless Spirit',
  'Leech', 'Extra Stamina', 'Mystic Vulnerability', 'Rapid Recharge', 'Ricochet', 'Capacitor',
  'Transcendent Cooldown',
];
const BIG_ITEMS = [
  'Greater Expansion', 'Toxic Bullets', 'Boundless Spirit', 'Leech', 'Rapid Recharge', 'Ricochet',
  'Capacitor', 'Transcendent Cooldown', 'Superior Duration', 'Silencer', 'Hollow Point', 'Berserker',
];

test('a full build gives one cheap item up for a bigger counter', () => {
  const swap = suggestItemSwap({ ...base, slotItems: BUILD });
  assert.ok(swap);
  assert.ok(['Restorative Shot', 'Extra Stamina', 'Mystic Vulnerability'].includes(swap.out.enName));
  assert.ok(swap.in.cost >= 3200);
  assert.ok(!BUILD.includes(swap.in.enName));
  assert.equal(swap.isUpgrade, false);
  // Bought or put aside by the player: the next best counter takes its place
  const next = suggestItemSwap({ ...base, slotItems: BUILD, purchased: [swap.in.enName] });
  assert.notEqual(next?.in.enName, swap.in.enName);
});

test('nothing is suggested when unsure', () => {
  assert.equal(suggestItemSwap({ ...base, slotItems: BUILD.slice(1) }), null);
  assert.equal(suggestItemSwap({ ...base, slotItems: [] }), null);
  assert.equal(suggestItemSwap({ ...base, slotItems: BIG_ITEMS }), null);
  assert.equal(suggestItemSwap({ ...base, selfHeroId: null, slotItems: BUILD }), null);
  assert.equal(suggestItemSwap({ ...base, enemyHeroIds: [], slotItems: BUILD }), null);
});

test('a part of the suggested item is upgraded instead of sold', () => {
  const target = suggestItemSwap({ ...base, slotItems: BUILD })!.in.enName;
  const part = getAllComponents(target).find((c) => CHEAP_ITEMS.some(([name]) => name === c));
  assert.ok(part, `${target} has a cheap component`);
  const swap = suggestItemSwap({ ...base, slotItems: [part, ...BUILD.slice(1)] });
  assert.equal(swap?.in.enName, target);
  assert.equal(swap?.out.enName, part);
  assert.equal(swap?.isUpgrade, true);
});

test('parts of owned items are never suggested, and English has no Japanese', () => {
  for (const { id } of BUILTIN_HEROES) {
    const swap = suggestItemSwap({ ...base, lang: 'en', selfHeroId: id, slotItems: BUILD });
    if (!swap) continue;
    assert.ok(!BUILD.flatMap(getAllComponents).includes(swap.in.enName));
    assert.doesNotMatch(JSON.stringify(swap), /[\u3040-\u30ff\u4e00-\u9fff]/);
  }
});

test('the generated tables fit together', () => {
  const known = new Set(ITEM_ICON_SIGNATURES.map((s) => s[0]));
  for (const [name] of CHEAP_ITEMS) {
    assert.ok(known.has(name), name);
    assert.ok(OFFICIAL_ITEM_NAMES_JA[name], name);
  }
  for (const parts of Object.values(ITEM_COMPONENTS)) assert.ok(parts.every((p) => known.has(p)));
  for (const { id } of BUILTIN_HEROES) {
    assert.equal(ITEM_LEAVE_RATE_BY_HERO[id]?.length, CHEAP_ITEMS.length);
  }
});

test('nine items are enough when the other slots are still locked', () => {
  const slotItems = BUILD.slice(0, 9);
  assert.equal(suggestItemSwap({ ...base, slotItems }), null);
  const swap = suggestItemSwap({ ...base, slotItems, slotCount: 9 });
  assert.ok(swap && slotItems.includes(swap.out.enName));
  assert.equal(swap.in.cost, 3200);
  assert.equal(suggestItemSwap({ ...base, slotItems: BUILD.slice(0, 8), slotCount: 8 }), null);
});
