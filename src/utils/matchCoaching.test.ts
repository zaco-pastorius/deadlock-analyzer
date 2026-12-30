import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchDeathEvent, MatchObjectiveEvent, MatchRecord } from '../types/deadlock';
import { extractDeathEvents, extractObjectiveEvents } from './objectives';
import { computeMatchCoaching, getSpikeTime } from './matchCoaching';

const JA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;
const DUR = 2100;
const ALLIES = [13, 11, 25, 31, 2, 4];
const ENEMIES = [1, 3, 6, 7, 8, 10];

const death = (timeS: number, killerHeroId: number | null = 3, extra: Partial<MatchDeathEvent> = {}): MatchDeathEvent => ({
  timeS,
  respawnS: 30,
  killerHeroId,
  enemySideDepth: 0,
  ...extra,
});

function player(heroId: number, team: 0 | 1, won: boolean, deaths: MatchDeathEvent[], events: MatchObjectiveEvent[], endSouls = 35000): MatchRecord {
  return {
    id: `p${heroId}`,
    matchId: '1',
    accountId: String(heroId),
    source: 'api',
    team,
    assignedLane: null,
    orderIndex: 1,
    timestamp: 1,
    date: '',
    heroId,
    hero: `h${heroId}`,
    result: won ? 'Win' : 'Loss',
    durationSec: DUR,
    duration: DUR / 60,
    kills: 0,
    deaths: deaths.length,
    assists: 0,
    souls: endSouls,
    lastHits: 0,
    denies: 0,
    playerDamage: 0,
    objectiveDamage: 0,
    healing: 0,
    items: [],
    memo: '',
    deathEvents: deaths,
    objectiveEvents: events,
    timelineSnapshots: [540, 720, 900, 1200, 1500, 1800, DUR].map((t) => ({
      timeStampS: t,
      netWorth: Math.round((endSouls * t) / DUR),
      kills: 0,
      deaths: 0,
      assists: 0,
      creepKills: 0,
      denies: 0,
      playerDamage: t * 10,
      bossDamage: t,
      goldBreakable: t,
    })),
  };
}

function match(opts: { won?: boolean; mine?: MatchDeathEvent[]; ally?: Record<number, MatchDeathEvent[]>; enemy?: Record<number, MatchDeathEvent[]>; events?: MatchObjectiveEvent[] }) {
  const won = opts.won ?? true;
  const events = opts.events ?? [{ timeS: 600, kind: 'guardian', team: 1, lane: 1 }];
  const roster = [
    ...ALLIES.map((id, i) => player(id, 0, won, i === 0 ? (opts.mine ?? []) : (opts.ally?.[id] ?? []), events)),
    ...ENEMIES.map((id) => player(id, 1, !won, opts.enemy?.[id] ?? [], events)),
  ];
  return { me: roster[0], roster };
}
const ids = (list: { id: string }[]) => list.map((x) => x.id);

test('coaching needs all players and their death times', () => {
  const { me, roster } = match({});
  assert.equal(computeMatchCoaching(me, null, 'ja'), null);
  assert.equal(computeMatchCoaching(me, roster.map((r) => ({ ...r, deathEvents: undefined })), 'ja'), null);
  assert.ok(computeMatchCoaching(me, roster, 'ja'));
});

test('names the enemy who keeps killing the player and when', () => {
  const { me, roster } = match({ mine: [death(700), death(1000), death(1300), death(1700, 6)] });
  const x = computeMatchCoaching(me, roster, 'ja')!.play.find((i) => i.id === 'same_killer');
  assert.match(x!.title, /ヴィンディクタに3回/);
  assert.match(x!.what, /11:40/);
});

test('a death counts as alone only when nobody else fell around it', () => {
  const mine = [death(700, 1), death(1000, 3), death(1300, 6), death(1700, 7)];
  const alone = match({ mine });
  assert.ok(ids(computeMatchCoaching(alone.me, alone.roster, 'ja')!.play).includes('solo_deaths'));
  const withAlly = match({ mine: mine.map((d) => ({ ...d, alliesNear: 1 })) });
  assert.ok(!ids(computeMatchCoaching(withAlly.me, withAlly.roster, 'ja')!.play).includes('solo_deaths'));
  const fights = match({ mine, enemy: { 1: mine.map((d) => death(d.timeS + 5, 13)) } });
  assert.ok(!ids(computeMatchCoaching(fights.me, fights.roster, 'ja')!.play).includes('solo_deaths'));
});

test('dying after two allies is a lost fight only while outnumbered', () => {
  const t = [800, 1200, 1600];
  const ally = { 11: t.map((s) => death(s)), 25: t.map((s) => death(s + 2)) };
  const mine = t.map((s) => death(s + 10));
  const lost = match({ mine, ally });
  assert.ok(ids(computeMatchCoaching(lost.me, lost.roster, 'ja')!.play).includes('late_join'));
  const even = match({ mine, ally, enemy: { 1: ally[11], 6: ally[25] } });
  assert.ok(!ids(computeMatchCoaching(even.me, even.roster, 'ja')!.play).includes('late_join'));
});

test('fight wins are judged by what fell right after them', () => {
  const t = [700, 1100, 1500];
  const enemy = Object.fromEntries([1, 3, 6].map((id) => [id, t.map((s) => death(s, 13))]));
  const wasted = match({ enemy });
  assert.ok(ids(computeMatchCoaching(wasted.me, wasted.roster, 'ja')!.team).includes('wins_not_converted'));
  const events = t.map((s, i): MatchObjectiveEvent => ({ timeS: s + 40, kind: 'walker', team: 1, lane: [1, 4, 6][i] }));
  const paid = match({ enemy, events });
  const team = computeMatchCoaching(paid.me, paid.roster, 'ja')!.team;
  assert.match(team.find((x) => x.id === 'wins_converted')!.what, /Walker3本/);
});

test('the plan fills every phase, from the hero guide where the match gave no lesson', () => {
  const { me, roster } = match({});
  const plan = computeMatchCoaching(me, roster, 'ja')!.plan;
  assert.deepEqual(plan.map((p) => p.phase), ['early', 'mid', 'late']);
  assert.ok(plan.every((p) => p.fromHeroPlan && p.text.length > 5));
});

test('English coaching contains no Japanese', () => {
  const t = [300, 420, 540, 1000, 1080, 1500, 2060];
  const mine = t.map((s) => death(s, 3, { enemySideDepth: 4000 }));
  const { me, roster } = match({
    won: false,
    mine,
    ally: { 11: t.map((s) => death(s + 3)), 25: t.map((s) => death(s + 4)), 31: t.map((s) => death(s + 5)) },
    events: [{ timeS: 1030, kind: 'walker', team: 0, lane: 1 }, { timeS: 1530, kind: 'midboss', team: 1, lane: null }],
  });
  const en = computeMatchCoaching(me, roster, 'en')!;
  assert.ok(en.play.length + en.team.length >= 4);
  assert.doesNotMatch(JSON.stringify(en), JA_REGEX);
});

test('the 4,800 spike counts an upgrade once, not together with its component', () => {
  const item = (cost: number, buyTimeS: number, soldTimeS: number | null = null) => ({ name: 'x', slot: 'weapon', cost, buyTimeS, soldTimeS });
  const base = match({}).me;
  assert.deepEqual(getSpikeTime({ ...base, items: [item(1600, 300, 600), item(3200, 600), item(1600, 900)] }), { slot: 'weapon', timeS: 900 });
  assert.equal(getSpikeTime({ ...base, items: [item(3200, 600)] }), null);
});

test('reads deaths and objectives from match metadata', () => {
  const players = [
    { player_slot: 1, team: 0, hero_id: 13 },
    {
      player_slot: 7,
      team: 1,
      hero_id: 3,
      death_details: [
        { game_time_s: 400, death_duration_s: 12, killer_player_slot: 1, death_pos: { x: 0, y: -2500, z: 0 } },
        { game_time_s: 100, death_duration_s: 8, killer_player_slot: 0, death_pos: { x: 0, y: 900, z: 0 } },
      ],
    },
  ];
  assert.deepEqual(extractDeathEvents(players[1], players), [
    { timeS: 100, respawnS: 8, killerHeroId: null, enemySideDepth: -900 },
    { timeS: 400, respawnS: 12, killerHeroId: 13, enemySideDepth: 2500 },
  ]);
  assert.equal(extractDeathEvents(players[0], players), undefined);
  assert.deepEqual(
    extractObjectiveEvents(
      [
        { team_objective_id: 7, team: 1, destroyed_time_s: 900 },
        { team_objective_id: 1, team: 0, destroyed_time_s: 500 },
        { team_objective_id: 5, team: 0, destroyed_time_s: 0 },
        { team_objective_id: 9, team: 0, destroyed_time_s: 1500 },
      ],
      [{ team_claimed: 1, destroyed_time_s: 700 }]
    ),
    [
      { timeS: 500, kind: 'guardian', team: 0, lane: 1 },
      { timeS: 700, kind: 'midboss', team: 1, lane: null },
      { timeS: 900, kind: 'walker', team: 1, lane: 4 },
    ]
  );
});
