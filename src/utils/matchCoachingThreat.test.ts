import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITY_CLASS_NAMES } from '../data/abilityClassNames';
import { BUILTIN_HEROES } from '../data/heroes';
import type { BuildItem, MatchDamageFrom, MatchDeathEvent, MatchRecord } from '../types/deadlock';
import { classifyDamageSource, extractDamageTaken } from './damageTaken';
import { computeThreatReport } from './matchCoachingThreat';

const JA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;
const DUR = 2100;

const from = (heroId: number, total: number, kind: 'bullet' | 'ability' = 'bullet'): MatchDamageFrom => ({
  heroId,
  total,
  healthBars: total / 2000,
  kinds: { bullet: 0, ability: 0, melee: 0, [kind]: total },
  parts: kind === 'bullet' ? { gun: total } : { 1: total * 0.7, 4: total * 0.3 },
});
const buy = (enName: string, buyTimeS: number): BuildItem => ({ name: enName, enName, buyTimeS });

function report(opts: { deaths: number[]; items?: BuildItem[]; company?: number[]; alliesNear?: number; lang?: 'ja' | 'en'; kind?: 'bullet' | 'ability' }) {
  const player = (heroId: number, team: 0 | 1, deaths: MatchDeathEvent[]): MatchRecord => ({
    id: `p${heroId}`, matchId: '1', accountId: String(heroId), source: 'api', team, orderIndex: 1, timestamp: 1, date: '',
    heroId, hero: `h${heroId}`, result: team === 0 ? 'Loss' : 'Win', durationSec: DUR, duration: DUR / 60,
    kills: 0, deaths: deaths.length, assists: 0, souls: 30000, lastHits: 0, denies: 0, playerDamage: 0, objectiveDamage: 0,
    healing: 0, items: [], memo: '', deathEvents: deaths,
    objectiveEvents: [{ timeS: 600, kind: 'guardian', team: 1, lane: 1 }],
    timelineSnapshots: [600, 1200, DUR].map((t) => ({
      timeStampS: t, netWorth: t * 15, kills: 0, deaths: 0, assists: 0, creepKills: 0, denies: 0, playerDamage: 0, bossDamage: 0,
    })),
  });
  const death = (timeS: number): MatchDeathEvent => ({ timeS, respawnS: 20, killerHeroId: 1, enemySideDepth: 0 });
  const me = player(13, 0, opts.deaths.map((s) => ({ ...death(s), alliesNear: opts.alliesNear })));
  me.items = opts.items ?? [];
  me.damageFrom = [from(1, 9000, opts.kind), from(3, 3000)];
  // An enemy who falls at the same time means the player was not caught alone
  const enemies = [1, 3, 6, 7, 8, 10].map((id) => player(id, 1, id === 6 ? (opts.company ?? opts.deaths).map(death) : []));
  const allies = [11, 25, 31, 2, 4].map((id) => player(id, 0, []));
  return computeThreatReport(me, [me, ...allies, ...enemies], opts.lang ?? 'ja')!;
}

test('every hero has four ability class names', () => {
  for (const h of BUILTIN_HEROES) assert.equal(new Set(ABILITY_CLASS_NAMES[h.id]).size, 4, h.en);
});

test('damage sources map to skill slots, gun, melee and items', () => {
  assert.equal(classifyDamageSource('ability_afterburn', 1), 3);
  assert.equal(classifyDamageSource('citadel_ability_shiv_dagger_dot', 19), 1);
  assert.equal(classifyDamageSource('ability_priest_weaponswap', 65), 4);
  assert.equal(classifyDamageSource('ability_werewolf_frenzy', 80), 4);
  assert.equal(classifyDamageSource('citadel_weapon_haze_set_crit', 13), 'gun');
  assert.equal(classifyDamageSource('ability_melee_haze', 13), 'melee');
  assert.equal(classifyDamageSource('upgrade_ricochet', 13), 'item');
  assert.equal(classifyDamageSource('ability_afterburn', 60), 'other');
});

test('the damage matrix is read without counting its totals twice', () => {
  const players = [
    { player_slot: 1, team: 0, hero_id: 13, stats: [{ time_stamp_s: 180, max_health: 1000 }, { time_stamp_s: 360, max_health: 2000 }] },
    { player_slot: 2, team: 0, hero_id: 11 },
    { player_slot: 7, team: 1, hero_id: 1 },
  ];
  const hit = (index: number, damage: number[], target = 1) => ({
    source_details_index: index,
    damage_to_players: [{ target_player_slot: target, damage }],
  });
  const matrix = {
    sample_time_s: [180, 360],
    source_details: { stat_type: [0, 0, 0, 0, 1], source_name: ['Bullet', 'Ability', 'citadel_weapon_inferno_set', 'ability_afterburn', 'ability_afterburn'] },
    damage_dealers: [
      { dealer_player_slot: 7, damage_sources: [hit(0, [500, 900]), hit(1, [400]), hit(2, [500, 900]), hit(3, [400]), hit(4, [999])] },
      { dealer_player_slot: 2, damage_sources: [hit(2, [50])] },
      { damage_sources: [hit(2, [70])] },
    ],
  };
  const rows = extractDamageTaken(matrix, players).get(1)!;
  // The single 400 belongs to the last sample: 500/1000 + 400/2000 + 400/2000
  assert.deepEqual(rows, [{ heroId: 1, total: 1300, healthBars: 0.9, kinds: { bullet: 900, ability: 400, melee: 0 }, parts: { gun: 900, 3: 400 } }]);
  assert.equal(extractDamageTaken(undefined, players).size, 0);
});

test('no protective item points to the build and names one to buy', () => {
  const x = report({ deaths: [700, 1000, 1300] });
  assert.equal(x.verdict, 'build');
  assert.equal(x.main.heroId, 1);
  assert.match(x.what, /75%/);
  assert.match(x.next, /16:40.*ソウル/);
});

test('dying alone without an item points to both', () => {
  assert.equal(report({ deaths: [700, 1000, 1300], company: [] }).verdict, 'both');
});

test('an item that ended the deaths counts as handled', () => {
  const x = report({ deaths: [500, 700], items: [buy('Battle Vest', 800)] });
  assert.equal(x.verdict, 'handled');
  assert.match(x.why, /バトルベスト/);
  // Bought at the very end proves nothing
  assert.notEqual(report({ deaths: [500, 1900], items: [buy('Battle Vest', 2000)] }).verdict, 'handled');
});

test('an item bought long after the last death gets no credit', () => {
  const deaths = [500, 700];
  const x = report({ deaths, items: [buy('Battle Vest', 1100)] });
  assert.equal(x.verdict, 'build');
  assert.match(x.title, /遅かった/);
  assert.match(x.why, /11:40.*おかげとは言えません/);
  assert.match(report({ deaths, items: [buy('Battle Vest', 1100)], lang: 'en' }).why, /11:40, well before/);
  // Bought within five minutes of the last death it still counts
  assert.equal(report({ deaths, items: [buy('Battle Vest', 1000)] }).verdict, 'handled');
});

test('a death with a teammate near is not a death alone', () => {
  const deaths = [700, 900, 1300];
  assert.match(report({ deaths, company: [], lang: 'en' }).why, /while you were alone/);
  assert.doesNotMatch(report({ deaths, company: [], lang: 'en', alliesNear: 1 }).why, /while you were alone/);
});

test('dying alone after buying the item points to positioning', () => {
  const x = report({ deaths: [700, 900, 1100], items: [buy('Battle Vest', 400)], company: [] });
  assert.equal(x.verdict, 'position');
});

test('an item against the other kind of damage does not count', () => {
  assert.equal(report({ deaths: [700, 1000], items: [buy('Battle Vest', 400)], kind: 'ability' }).verdict, 'build');
});

test('says so when the data cannot tell the cause', () => {
  assert.equal(report({ deaths: [700, 1000], items: [buy('Battle Vest', 400)] }).verdict, 'unclear');
});

test('one death to the top enemy is handled, and English has no Japanese', () => {
  assert.equal(report({ deaths: [700] }).verdict, 'handled');
  for (const deaths of [[], [700], [700, 1000, 1300]]) {
    for (const items of [[], [buy('Battle Vest', 400)], [buy('Battle Vest', 1100)]]) {
      for (const company of [undefined, []]) {
        assert.doesNotMatch(JSON.stringify(report({ deaths, items, company, lang: 'en' })), JA_REGEX);
      }
    }
  }
});
