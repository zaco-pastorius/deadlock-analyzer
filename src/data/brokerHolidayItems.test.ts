import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BROKER_ALL_KNOWN_ITEMS,
  BROKER_HOLIDAY_ITEMS,
  BROKER_INTERNAL_COMPANION_ITEMS,
  getBrokerImageUrl,
  isBrokerHolidayItem,
  lookupBrokerHolidayItem,
} from './brokerHolidayItems.ts';

const JP_RE = /[\u3040-\u30ff\u3400-\u9faf]/;

test('BROKER_HOLIDAY_ITEMS contains exact 67 playable items with exact tier, slot, active, and restriction counts', () => {
  assert.equal(BROKER_HOLIDAY_ITEMS.length, 67);
  assert.equal(BROKER_INTERNAL_COMPANION_ITEMS.length, 2);
  assert.equal(BROKER_ALL_KNOWN_ITEMS.length, 69);

  // Unique IDs and classNames across all 69 entries
  assert.equal(new Set(BROKER_ALL_KNOWN_ITEMS.map((i) => i.id)).size, 69);
  assert.equal(new Set(BROKER_ALL_KNOWN_ITEMS.map((i) => i.className)).size, 69);

  // Per-tier counts: 14 / 16 / 19 / 18
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.tier === 1).length, 14);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.tier === 2).length, 16);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.tier === 3).length, 19);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.tier === 4).length, 18);

  // Per-slot counts: 22 Weapon / 23 Vitality / 22 Spirit
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.slot === 'weapon').length, 22);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.slot === 'vitality').length, 23);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.slot === 'spirit').length, 22);

  // Active / Passive counts: 30 / 37
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.isActive).length, 30);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => !i.isActive).length, 37);

  // Mode & team restrictions: 11 unavailable in Street Brawl, 5 one-per-team
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.unavailableInBrawl).length, 11);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.onePerTeam).length, 5);

  // Power Tier counts: 12 S+ / 15 S / 19 A / 14 B / 7 C (= 67)
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.powerTier === 'S+').length, 12);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.powerTier === 'S').length, 15);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.powerTier === 'A').length, 19);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.powerTier === 'B').length, 14);
  assert.equal(BROKER_HOLIDAY_ITEMS.filter((i) => i.powerTier === 'C').length, 7);
});

test('all Broker holiday items have valid URLs, power tiers, and zero Japanese characters in EN fields', () => {
  const validTiers = new Set(['S+', 'S', 'A', 'B', 'C']);
  for (const item of BROKER_ALL_KNOWN_ITEMS) {
    assert.ok(validTiers.has(item.powerTier), `Invalid powerTier: ${item.className}`);
    assert.ok(item.jaName.trim().length > 0, `Missing jaName: ${item.className}`);
    assert.ok(item.enName.trim().length > 0, `Missing enName: ${item.className}`);
    assert.ok(item.jaSummary.trim().length > 0, `Missing jaSummary: ${item.className}`);
    assert.ok(item.enSummary.trim().length > 0, `Missing enSummary: ${item.className}`);
    assert.ok(item.statsJa.trim().length > 0, `Missing statsJa: ${item.className}`);
    assert.ok(item.statsEn.trim().length > 0, `Missing statsEn: ${item.className}`);
    assert.ok(item.pickReasonJa.trim().length > 0, `Missing pickReasonJa: ${item.className}`);
    assert.ok(item.pickReasonEn.trim().length > 0, `Missing pickReasonEn: ${item.className}`);

    assert.ok(!JP_RE.test(item.enName), `JP leaked in enName: ${item.enName}`);
    assert.ok(!JP_RE.test(item.enSummary), `JP leaked in enSummary: ${item.className}`);
    assert.ok(!JP_RE.test(item.statsEn), `JP leaked in statsEn: ${item.className}`);
    assert.ok(!JP_RE.test(item.pickReasonEn), `JP leaked in pickReasonEn: ${item.className}`);
    if (item.catchEn) {
      assert.ok(!JP_RE.test(item.catchEn), `JP leaked in catchEn: ${item.className}`);
    }

    const url = getBrokerImageUrl(item);
    assert.ok(url.includes('/seasonal/christmas/') && url.endsWith('.webp'), `Bad icon URL: ${url}`);
  }
});

test('isBrokerHolidayItem and lookupBrokerHolidayItem accurately classify holiday vs standard shop items', () => {
  for (const item of BROKER_ALL_KNOWN_ITEMS) {
    assert.equal(isBrokerHolidayItem({ id: item.id }), true);
    assert.equal(isBrokerHolidayItem({ className: item.className }), true);
    assert.equal(lookupBrokerHolidayItem({ id: item.id })?.className, item.className);
  }

  assert.equal(
    isBrokerHolidayItem({
      imageUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/images/items/seasonal/christmas/secret_santa.webp',
    }),
    true
  );
  assert.equal(isBrokerHolidayItem({ name: 'シークレットサンタ (Secret Santa)' }), true);
  assert.equal(isBrokerHolidayItem({ isBroker: true }), true);

  // Standard shop items must return false
  assert.equal(isBrokerHolidayItem({ name: 'リコシェット (Ricochet)', enName: 'Ricochet' }), false);
  assert.equal(isBrokerHolidayItem({ name: 'アンストッパブル (Unstoppable)', className: 'upgrade_unstoppable' }), false);
  assert.equal(
    isBrokerHolidayItem({
      imageUrl: 'https://assets-bucket.deadlock-api.com/assets-api-res/images/items/weapon/ricochet.webp',
    }),
    false
  );
});
