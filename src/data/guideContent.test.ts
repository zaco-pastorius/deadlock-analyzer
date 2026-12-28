import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILTIN_HEROES } from './heroes';
import { getMacroGuideData } from './macroGuideData';
import * as micro from './microGuideData';
import * as detail from './objectiveDetailData';

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;

function collectEnglish(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((item) => collectEnglish(item, out));
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.en === 'string' && typeof record.ja === 'string') out.push(record.en);
    else Object.values(record).forEach((item) => collectEnglish(item, out));
  }
  return out;
}

test('guide English text contains no Japanese characters', () => {
  const english = [...collectEnglish({ ...detail }), ...collectEnglish({ ...micro })];
  assert.ok(english.length > 100);
  for (const text of english) assert.doesNotMatch(text, JAPANESE, text);
  assert.doesNotMatch(JSON.stringify(getMacroGuideData('en')), JAPANESE);
});

test('Japanese and English macro data cover the same entries', () => {
  const ja = getMacroGuideData('ja');
  const en = getMacroGuideData('en');
  assert.deepEqual(ja.milestones.map((m) => [m.id, m.minute]), en.milestones.map((m) => [m.id, m.minute]));
  assert.deepEqual(ja.objectives.map((o) => [o.id, o.firstSpawnMin]), en.objectives.map((o) => [o.id, o.firstSpawnMin]));
  assert.deepEqual(
    ja.soulSharingTiers.map((s) => [s.players, s.perPlayerPct, s.teamTotalPct]),
    en.soulSharingTiers.map((s) => [s.players, s.perPlayerPct, s.teamTotalPct])
  );
});

test('soul sharing totals equal per-player share times headcount', () => {
  for (const tier of getMacroGuideData('ja').soulSharingTiers) {
    assert.equal(tier.teamTotalPct, tier.perPlayerPct * tier.players);
  }
});

test('bridge buff values scale from 5:00 to 40:00 and clamp outside', () => {
  const health = detail.BRIDGE_BUFFS.find((b) => b.key === 'survival')!.effects[0];
  assert.equal(detail.formatBridgeBuffValue(health, 0), '+200');
  assert.equal(detail.formatBridgeBuffValue(health, 5), '+200');
  assert.equal(detail.formatBridgeBuffValue(health, 22.5), '+475');
  assert.equal(detail.formatBridgeBuffValue(health, 60), '+750');
});

test('timed objective rewards follow the game formulas', () => {
  assert.equal(detail.getMidBossHp(20), 17500);
  assert.equal(detail.getUrnSouls(5), null);
  assert.equal(detail.getUrnSouls(15), 1300);
  assert.equal(detail.getRiftSouls(10), 1482);
  assert.equal(detail.getRiftSouls(20), 3036);
});

test('stamina hero lists use registered hero names', () => {
  const names = new Set(BUILTIN_HEROES.map((h) => h.en));
  for (const name of [...micro.STAMINA_TWO_HEROES, ...micro.STAMINA_FOUR_HEROES]) assert.ok(names.has(name), name);
});
