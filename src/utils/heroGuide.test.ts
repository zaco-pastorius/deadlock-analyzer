import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HERO_ABILITY_PROFILES } from '../data/heroAbilityProfiles';
import { HERO_GUIDE_SKILLS } from '../data/heroGuideSkills';
import { HERO_GUIDE_ITEMS, HERO_GUIDE_STATS } from '../data/heroGuideStats';
import { HERO_GUIDE_TEXT } from '../data/heroGuideText';
import { getHeroRoleTags } from '../data/heroRoleTags';
import { BUILTIN_HEROES } from '../data/heroes';
import { buildPageUrl, getRouteSeo, heroSlug, resolveHeroFromPath, resolvePageFromPath } from '../seo/routes';
import {
  describeEffect,
  describeExperience,
  describeMainSpike,
  describeTiming,
  getBetterBuild,
  getMaxOrder,
  getOddLength,
  getTimingKind,
} from './heroGuide';

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff\uff01-\uff60]/;
const length = (...winPcts: number[]) => winPcts.map((winPct) => ({ matches: 20_000, winPct }));

test('every hero has guide text and stats, and quoted ability names exist', () => {
  for (const h of BUILTIN_HEROES) {
    const text = HERO_GUIDE_TEXT[h.id];
    const stats = HERO_GUIDE_STATS[h.id];
    assert.ok(text && stats, h.en);
    assert.ok(stats.builds.length > 0 && stats.spikes.length > 0, h.en);
    const names = HERO_ABILITY_PROFILES[h.id].abilities.map((a) => a.nameJa);
    const pairs = [text.tagline, ...text.strengths, ...text.weaknesses, ...Object.values(text.plan)];
    for (const [ja, en] of pairs) {
      assert.ok(!JAPANESE.test(en), `${h.en}: ${en}`);
      for (const [, quoted] of ja.matchAll(/「([^」]+)」/g)) {
        assert.ok(names.includes(quoted), `${h.en}: ${quoted} is not one of ${names.join(', ')}`);
      }
    }
  }
});

test('generated stats are complete and consistent', () => {
  for (const h of BUILTIN_HEROES) {
    const s = HERO_GUIDE_STATS[h.id];
    const ids = [
      ...s.powerItems.map((x) => x.id),
      ...s.spikes.flatMap((x) => x.items.map((i) => i.id)),
      ...s.builds.flatMap((x) => x.items.map((i) => i.id)),
    ];
    for (const id of ids) assert.ok(HERO_GUIDE_ITEMS[id], `${h.en}: item ${id}`);
    assert.equal(s.winByLength.length, 4);
    assert.deepEqual([...getMaxOrder(s.skillOrder)].sort(), [1, 2, 3, 4]);
    for (const x of [...s.strongVs, ...s.weakVs, ...s.mates]) {
      assert.ok(BUILTIN_HEROES.some((o) => o.id === x.id && o.id !== h.id), h.en);
    }
  }
});

test('English guide sentences contain no Japanese', () => {
  for (const h of BUILTIN_HEROES) {
    const s = HERO_GUIDE_STATS[h.id];
    const timing = describeTiming(s, 'en');
    const lines = [timing.headline, timing.soWhat, describeMainSpike(s, 'en'), describeExperience(s, 'en')];
    for (const x of [...s.spikes, ...s.powerItems]) lines.push(describeEffect(x.effect, 'en'));
    for (const line of lines) assert.ok(!JAPANESE.test(line), line);
  }
});

test('timing kind follows the win rate by match length', () => {
  assert.equal(getTimingKind(length(55, 54, 50, 49)), 'early');
  assert.equal(getTimingKind(length(45, 46, 50, 52)), 'late');
  assert.equal(getTimingKind(length(50, 50.4, 50.2, 50)), 'steady');
  // One odd length is reported instead of hidden in "steady"
  assert.deepEqual(getOddLength(length(46, 51, 51, 51))?.index, 0);
  assert.equal(getOddLength(length(50, 50.4, 50.2, 50)), null);
  // Same gap, but far too few matches to call it
  assert.equal(getTimingKind(length(55, 54, 50, 49).map((r) => ({ ...r, matches: 50 }))), 'steady');
});

test('differences inside the margin of error are not reported', () => {
  assert.equal(describeEffect({ win: 2, winSe: 1, kills: 6, killsSe: 4 }, 'en'), 'No clear difference');
  assert.equal(describeEffect({ win: 3, winSe: 1, kills: -20, killsSe: 2 }, 'en'), 'Win rate +3 pts, kills −20%');
  const build = { style: 'weapon' as const, matches: 1000, sharePct: 60, winPct: 50, winSe: 0.5, items: [] };
  const other = { ...build, style: 'spirit' as const, sharePct: 20 };
  assert.equal(getBetterBuild([build, { ...other, winPct: 51 }]), null);
  assert.equal(getBetterBuild([build, { ...other, winPct: 54 }])?.style, 'spirit');
});

test('max order ranks abilities by when they get their last upgrade', () => {
  assert.deepEqual(getMaxOrder([1, 1, 2, 3, 1, 1, 2, 2, 2, 3, 3, 4]), [1, 2, 3, 4]);
  assert.deepEqual(getMaxOrder([3, 1, 2, 4, 3, 3, 3, 1, 1]), [3, 1, 2, 4]);
});

test('each hero has its own address and page metadata', () => {
  assert.equal(new Set(BUILTIN_HEROES.map(heroSlug)).size, BUILTIN_HEROES.length);
  for (const h of BUILTIN_HEROES) {
    const path = `/heroes/${heroSlug(h)}`;
    assert.equal(resolveHeroFromPath(`${path}/`)?.id, h.id);
    assert.equal(resolvePageFromPath(path), 'heroes');
    assert.ok(getRouteSeo('heroes', 'ja', h).title.includes(h.ja));
    assert.ok(!JAPANESE.test(Object.values(getRouteSeo('heroes', 'en', h)).join(' ')));
  }
  assert.equal(buildPageUrl('heroes', 'en', BUILTIN_HEROES.find((h) => h.id === 18)), 'https://dlaz.win/heroes/mo-krill?lang=en');
  assert.equal(resolvePageFromPath('/heroes/nobody'), null);
  assert.equal(resolvePageFromPath('/heroes'), 'heroes');
});

test('every hero has role tags, and the M1 and spirit tags match what players buy', () => {
  for (const h of BUILTIN_HEROES) {
    const tags = getHeroRoleTags(h.id);
    assert.ok(tags.length >= 1 && tags.length <= 3 && new Set(tags).size === tags.length, h.en);
    const share = (styles: string[]) =>
      HERO_GUIDE_STATS[h.id].builds.filter((b) => styles.includes(b.style)).reduce((sum, b) => sum + b.sharePct, 0);
    const weapon = share(['weapon', 'weapon_vitality']);
    const spirit = share(['spirit', 'vitality_spirit']);
    const both = share(['weapon_spirit']);
    if (tags.includes('m1_carry')) assert.ok(weapon + both >= spirit, `${h.en}: buys spirit, tagged M1 carry`);
    if (tags.includes('spirit_nuker') || tags.includes('spirit_carry')) assert.ok(spirit + both >= weapon, `${h.en}: buys weapon, tagged as a spirit hero`);
  }
});

test('every hero explains its four skills in both languages', () => {
  for (const h of BUILTIN_HEROES) {
    const skills = HERO_GUIDE_SKILLS[h.id];
    assert.equal(skills?.length, 4, h.en);
    assert.deepEqual(HERO_ABILITY_PROFILES[h.id].abilities.map((a) => a.slot), [1, 2, 3, 4], h.en);
    for (const { icon, text: [ja, en] } of skills) {
      assert.match(icon, /^abilities\/.+\.webp$/, h.en);
      assert.ok(JAPANESE.test(ja) && en && !JAPANESE.test(en), `${h.en}: ${en}`);
    }
  }
});

test('a large gain from practice is reported even when newcomer matches are few', () => {
  const row = (matches: number, winPct: number) => ({ matches, winPct });
  const withExperience = (...rows: ReturnType<typeof row>[]) =>
    ({ ...HERO_GUIDE_STATS[1], winByExperience: rows }) as (typeof HERO_GUIDE_STATS)[number];
  const few = describeExperience(withExperience(row(234, 49.1), row(2000, 55.7), row(3000, 56.6)), 'ja');
  assert.match(few, /8ポイント高く.*目安/);
  assert.ok(!few.includes('あまり変わりません'));
  assert.doesNotMatch(describeExperience(withExperience(row(9000, 45), row(9000, 50), row(9000, 53)), 'ja'), /目安/);
  assert.match(describeExperience(withExperience(row(9000, 50), row(9000, 50), row(9000, 51)), 'ja'), /あまり変わりません/);
});
