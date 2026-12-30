import assert from 'node:assert/strict';
import test from 'node:test';
import type { MatchRecord } from '../types/deadlock';
import { areaLabel, areaOf, countAreas, describeDeaths, mapDeaths, matchesForMap, type AreaKey } from './deathMap';
import { extractDeathEvents } from './objectives';

/** A straight track: the same place for every second */
const track = (slot: number, x: number, y: number, health = 100) => ({
  player_slot: slot, x_min: x, x_max: x + 1, y_min: y, y_max: y + 1,
  x_pos: Array(200).fill(0), y_pos: Array(200).fill(0), health: Array(200).fill(health),
});
const players = [
  { player_slot: 1, team: 1, hero_id: 3, death_details: [
    { game_time_s: 100, death_duration_s: 8, killer_player_slot: 4, death_pos: { x: 1000, y: -3000, z: 0 }, killer_pos: { x: 1000, y: -2000, z: 0 } },
  ] },
  { player_slot: 2, team: 1, hero_id: 4 },
  { player_slot: 3, team: 1, hero_id: 5 },
  { player_slot: 4, team: 0, hero_id: 13 },
  { player_slot: 5, team: 0, hero_id: 14 },
];
const paths = (own = track(1, 1000, -3000)) => ({
  x_resolution: 100, y_resolution: 100,
  // Ally 2 is near, ally 3 is near but dead, enemy 4 is near, enemy 5 is far
  paths: [own, track(2, 1500, -3000), track(3, 1000, -3100, 0), track(4, 1000, -2000), track(5, 1000, 5000)],
});

test('reads the place of a death and who was near, with the own base at the bottom', () => {
  const [d] = extractDeathEvents(players[0], players, { game_mode: 1, match_paths: paths() })!;
  assert.deepEqual(d.spot, { x: -1000, y: 3000 });
  assert.deepEqual(d.killerSpot, { x: -1000, y: 2000 });
  assert.equal(d.enemySideDepth, 3000);
  assert.equal(d.alliesNear, 1);
  assert.equal(d.enemiesNear, 1);
});

test('leaves out what is not known', () => {
  const noPaths = extractDeathEvents(players[0], players, { game_mode: 1 })![0];
  assert.ok(noPaths.spot);
  assert.equal(noPaths.alliesNear, undefined);
  // The track does not agree with the recorded place
  const offClock = extractDeathEvents(players[0], players, { game_mode: 1, match_paths: paths(track(1, 1000, 8000)) })![0];
  assert.equal(offClock.alliesNear, undefined);
  // A broken track, or a player without a team
  const broken = { ...paths(), paths: paths().paths.map((t) => (t.player_slot === 4 ? { ...t, x_min: undefined } : t)) };
  assert.equal(extractDeathEvents(players[0], players, { game_mode: 1, match_paths: broken })![0].alliesNear, undefined);
  const noTeam = players.map((p) => (p.player_slot === 4 ? { ...p, team: undefined } : p));
  assert.equal(extractDeathEvents(noTeam[0], noTeam, { game_mode: 1, match_paths: paths() })![0].alliesNear, undefined);
  // Street Brawl has another map
  assert.equal(extractDeathEvents(players[0], players, { game_mode: 4, match_paths: paths() })![0].spot, undefined);
});

test('names the area from the lanes', () => {
  const cases: [number, number, AreaKey][] = [
    [-1279, -8034, 'ownBase'], [1279, 8049, 'enemyBase'],
    // Guardians and Walkers of both teams
    [-8193, -1856, 'left:middle'], [0, -1791, 'mid:middle'], [7040, -1985, 'right:middle'],
    [-6273, -4735, 'left:own'], [-1288, -3473, 'mid:own'], [5628, -5060, 'right:own'],
    [-5417, 5023, 'left:enemy'], [1288, 3473, 'mid:enemy'], [6445, 4776, 'right:enemy'],
    [-3800, 0, 'jungleLeft:middle'], [3800, 3000, 'jungleRight:enemy'],
    // Outside the outer lanes
    [-7500, 5000, 'left:enemy'], [7500, -5500, 'right:own'],
  ];
  for (const [x, y, key] of cases) {
    assert.equal(areaOf({ x, y }), key, `${x}, ${y}`);
    assert.doesNotMatch(areaLabel(key, 'en'), /[぀-ヿ一-鿿]/);
  }
});

const record = (id: string, spots: [number, number, number | undefined][], accountId = '1') =>
  ({
    id, accountId,
    deathEvents: spots.map(([x, y, alliesNear], i) => ({
      timeS: 300 + i * 400, respawnS: 10, killerHeroId: 13, enemySideDepth: y, spot: { x, y }, alliesNear, enemiesNear: 1,
    })),
  }) as unknown as MatchRecord;
const noteOf = (spots: [number, number, number | undefined][]) => describeDeaths(mapDeaths([record('a', spots)]), 'en');

test('picks what the places have in common', () => {
  assert.equal(noteOf([[0, 0, 0], [0, 0, 0]]).id, 'few');
  assert.equal(noteOf([[0, 4000, 0], [7000, 4000, 0], [0, 0, 2]]).id, 'deepAlone');
  assert.equal(noteOf([[0, 0, 0], [7000, 0, 0], [-7600, 0, 0], [0, -4000, 2]]).id, 'alone');
  assert.equal(noteOf([[0, 0, 1], [0, 100, 1], [0, 200, 1], [7000, 0, 2]]).id, 'sameArea');
  assert.equal(noteOf([[0, -4000, 1], [7000, -4000, 1], [-6500, -4000, 1]]).id, 'ownSide');
  assert.equal(noteOf([[0, 0, 1], [7000, 0, 1], [-7600, 0, 1]]).id, 'spread');
  // Unknown neighbors never count as alone
  assert.equal(noteOf([[0, 4000, undefined], [7000, 4000, undefined], [0, 0, undefined]]).id, 'spread');
});

test('shares of deaths alone leave out unknown neighbors', () => {
  const note = noteOf([[0, 0, 0], [7000, 0, 0], [-7600, 0, 0], [0, -4000, 1], [0, 100, undefined]]);
  assert.equal(note.id, 'alone');
  assert.match(note.title, /^3 of the 4 deaths/);
});

test('counts areas and keeps to one player', () => {
  const a = record('a', [[0, 0, 0], [0, 100, 1], [7600, 0, 1]]);
  const b = record('b', [[0, 0, 1]], '2');
  const old = { id: 'c', accountId: '1', deathEvents: [{ timeS: 1, respawnS: 1, killerHeroId: null, enemySideDepth: 0 }] } as unknown as MatchRecord;
  assert.deepEqual(matchesForMap(a, [a, b, old]).map((m) => m.id), ['a']);
  const [top] = countAreas(mapDeaths([a]));
  assert.deepEqual([top.key, top.total, top.alone], ['mid:middle', 2, 1]);
});
