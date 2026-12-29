/**
 * Regenerates src/data/heroGuideStats.ts from the public Deadlock API.
 *
 *   npx tsx scripts/generate-hero-guide-stats.ts
 *
 * Run it after a balance patch, once about two weeks of matches have been played on it.
 * It downloads about 1 GB and takes a few minutes. Behind a proxy, set NODE_USE_ENV_PROXY=1.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { BUILTIN_HEROES } from '../src/data/heroes';
import { HERO_BUILD_STYLES, type HeroGuideStats, type StatDiff } from '../src/data/heroGuideTypes';
import { getJson } from './deadlock-api';
import { fetchSample, SLOTS, type PlayerRow, type ShopItem, type Slot } from './hero-guide-sample';

const DAYS = 14;
const MIN_BADGE = 61;
const SAMPLE_MATCHES = Number(process.env.SAMPLE_MATCHES || 60_000);
const OUT = new URL('../src/data/heroGuideStats.ts', import.meta.url);

/** Souls spent in one category at which its investment bonus jumps the most. */
const SPIKE = 4800;
const SPEND_BUCKET = 1600;
/** Spikes and items are judged between these minutes, by the kills of the next KILL_WINDOW_S. */
const GRID_FROM_MIN = 8;
const GRID_TO_MIN = 18;
const KILL_WINDOW_S = 300;
const BUILD_AT_S = 20 * 60;

const PHASES: [number, number][] = [
  [0, 540],
  [540, 1080],
  [1080, 1620],
  [1620, 2160],
];
const LENGTHS: [number, number][] = [
  [0, 1499],
  [1500, 2099],
  [2100, 2699],
  [2700, 7000],
];
const EXPERIENCE = [1, 20, 100];

interface HeroRow {
  hero_id: number;
  bucket: number;
  wins: number;
  matches: number;
  total_kills: number;
  total_deaths: number;
  total_assists: number;
}
interface CurvePoint {
  game_time: number;
  net_worth_avg: number;
  player_damage_avg: number;
}

/** Set SAMPLE_CACHE to a file path to reuse the download while changing the analysis. */
async function cachedSample(load: () => ReturnType<typeof fetchSample>) {
  const file = process.env.SAMPLE_CACHE;
  if (file && existsSync(file)) return deserialize(readFileSync(file)) as Awaited<ReturnType<typeof load>>;
  const sample = await load();
  if (file) writeFileSync(file, serialize(sample));
  return sample;
}

const round = (n: number, digits = 1) => Number(n.toFixed(digits));
const pct = (part: number, whole: number) => round((100 * part) / whole);
const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];
const logit = (p: number) => Math.log(p / (1 - p));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

async function pool<T, R>(list: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < list.length) {
        const i = next++;
        out[i] = await fn(list[i]);
      }
    })
  );
  return out;
}

/** One player at one minute of one match. */
interface Snapshot {
  player: number;
  stratum: string;
  kills: number;
  won: number;
  spent: Record<Slot, number>;
  owned: number[];
}

/**
 * Compares snapshots that satisfy `has` with those of the same hero at the same minute and
 * the same total spend that do not. Errors are clustered by player, who appears many times.
 */
function compare(snaps: Snapshot[], has: (s: Snapshot) => boolean): StatDiff | null {
  const strata = new Map<string, { a: Snapshot[]; b: Snapshot[] }>();
  for (const s of snaps) {
    let st = strata.get(s.stratum);
    if (!st) strata.set(s.stratum, (st = { a: [], b: [] }));
    (has(s) ? st.a : st.b).push(s);
  }
  const mean = (list: Snapshot[], key: 'kills' | 'won') =>
    list.reduce((sum, s) => sum + s[key], 0) / list.length;
  let weight = 0;
  let win = 0;
  let killsA = 0;
  let killsB = 0;
  const winErr = new Map<number, number>();
  const killErr = new Map<number, number>();
  const players = new Set<number>();
  const add = (map: Map<number, number>, player: number, v: number) =>
    map.set(player, (map.get(player) ?? 0) + v);
  for (const { a, b } of strata.values()) {
    if (a.length < 5 || b.length < 5) continue;
    const q = (a.length * b.length) / (a.length + b.length);
    const [wa, wb, ka, kb] = [mean(a, 'won'), mean(b, 'won'), mean(a, 'kills'), mean(b, 'kills')];
    weight += q;
    win += q * (wa - wb);
    killsA += q * ka;
    killsB += q * kb;
    for (const s of a) {
      players.add(s.player);
      add(winErr, s.player, (q / a.length) * (s.won - wa));
      add(killErr, s.player, (q / a.length) * (s.kills - ka));
    }
    for (const s of b) {
      add(winErr, s.player, (-q / b.length) * (s.won - wb));
      add(killErr, s.player, (-q / b.length) * (s.kills - kb));
    }
  }
  if (players.size < 150 || killsB === 0) return null;
  const se = (map: Map<number, number>) =>
    Math.sqrt([...map.values()].reduce((sum, v) => sum + v * v, 0));
  return {
    win: round((100 * win) / weight),
    winSe: round((100 * se(winErr)) / weight),
    kills: Math.round(100 * (killsA / killsB - 1)),
    killsSe: Math.round((100 * se(killErr)) / killsB),
  };
}

function analyzeHero(rows: PlayerRow[], shop: Map<number, ShopItem>) {
  const cost = (id: number) => shop.get(id)!.cost!;
  const slot = (id: number) => shop.get(id)!.item_slot_type!;
  const ownedAt = (r: PlayerRow, t: number) =>
    r.items.filter(([from, to]) => from <= t && to > t).map(([, , id]) => id);
  const spentOn = (owned: number[]) => {
    const spent: Record<Slot, number> = { weapon: 0, vitality: 0, spirit: 0 };
    for (const id of owned) spent[slot(id)] += cost(id);
    return spent;
  };
  const total = (s: Record<Slot, number>) => s.weapon + s.vitality + s.spirit;

  const snaps: Snapshot[] = [];
  const firstSpike: Record<Slot, { at: number; won: boolean; owned: number[] }[]> = {
    weapon: [],
    vitality: [],
    spirit: [],
  };
  rows.forEach((r, player) => {
    for (const [at] of r.items) {
      const owned = ownedAt(r, at);
      const spent = spentOn(owned);
      const reached = SLOTS.find((s) => spent[s] >= SPIKE);
      if (reached) {
        firstSpike[reached].push({ at, won: r.won, owned: owned.filter((id) => slot(id) === reached) });
        break;
      }
    }
    for (let min = GRID_FROM_MIN; min <= GRID_TO_MIN; min += 1) {
      const t = min * 60;
      if (t + KILL_WINDOW_S > r.duration) break;
      const owned = ownedAt(r, t);
      const spent = spentOn(owned);
      snaps.push({
        player,
        stratum: `${min}:${Math.floor(total(spent) / SPEND_BUCKET)}`,
        kills: r.kills.filter((k) => k > t && k <= t + KILL_WINDOW_S).length,
        won: r.won ? 1 : 0,
        spent,
        owned,
      });
    }
  });

  const tally = (lists: number[][]) => {
    const seen = new Map<number, number>();
    for (const list of lists) for (const id of new Set(list)) seen.set(id, (seen.get(id) ?? 0) + 1);
    return [...seen].sort((a, b) => b[1] - a[1]);
  };
  const reachedAny = SLOTS.reduce((n, s) => n + firstSpike[s].length, 0);
  const spikes = SLOTS.map((s) => {
    const list = firstSpike[s];
    return {
      slot: s,
      sharePct: pct(list.length, reachedAny),
      minute: list.length ? Math.round(median(list.map((x) => x.at)) / 60) : 0,
      items: tally(list.map((x) => x.owned))
        .slice(0, 4)
        .map(([id, n]) => ({ id, pct: Math.round((100 * n) / list.length) })),
      effect: compare(snaps, (x) => x.spent[s] >= SPIKE),
    };
  })
    .filter((s) => s.sharePct >= 5)
    .sort((a, b) => b.sharePct - a.sharePct);

  const boughtAt = new Map<number, number[]>();
  for (const r of rows) {
    for (const [at, , id] of r.items) {
      if (cost(id) < 3200) continue;
      const list = boughtAt.get(id) ?? [];
      list.push(at);
      boughtAt.set(id, list);
    }
  }
  const powerItems = [...boughtAt]
    .map(([id, times]) => ({ id, times, minute: Math.round(median(times) / 60) }))
    .filter((x) => x.times.length >= rows.length * 0.08 && x.minute <= GRID_TO_MIN)
    .map((x) => ({
      id: x.id,
      pickPct: Math.round((100 * x.times.length) / rows.length),
      minute: x.minute,
      effect: compare(snaps, (s) => s.owned.includes(x.id)),
    }))
    .sort((a, b) => b.pickPct - a.pickPct)
    .slice(0, 6);

  // Builds: how the souls are split at 20 minutes
  type Style = HeroGuideStats['builds'][number]['style'];
  const styled = rows
    .filter((r) => r.duration > BUILD_AT_S)
    .map((r) => {
      const spent = spentOn(ownedAt(r, BUILD_AT_S));
      const sum = total(spent);
      const least = SLOTS.reduce((a, b) => (spent[b] < spent[a] ? b : a));
      const half = SLOTS.find((s) => spent[s] >= sum * 0.5);
      const style = half ?? (SLOTS.filter((s) => s !== least).join('_') as Style);
      return { r, sum, bucket: Math.floor(sum / SPEND_BUCKET), style };
    })
    .filter((x) => x.sum > 0);
  const wins = (list: typeof styled) => list.filter((x) => x.r.won).length;
  const builds = HERO_BUILD_STYLES
    .map((style) => {
      const list = styled.filter((x) => x.style === style);
      // Compared with the hero's other builds inside each spend bucket, then put back on
      // the scale of the hero's own win rate
      let weight = 0;
      let diff = 0;
      let variance = 0;
      for (const bucket of new Set(styled.map((x) => x.bucket))) {
        const here = styled.filter((x) => x.bucket === bucket);
        const mine = here.filter((x) => x.style === style);
        const rest = here.filter((x) => x.style !== style);
        if (mine.length < 5 || rest.length < 5) continue;
        const q = (mine.length * rest.length) / here.length;
        weight += q;
        diff += q * (wins(mine) / mine.length - wins(rest) / rest.length);
        variance += q * 0.25;
      }
      const others = 1 - list.length / styled.length;
      const base = wins(styled) / styled.length;
      const seen = new Map<number, number[]>();
      for (const { r } of list) {
        const mine = new Map<number, number>();
        for (const [at, , id] of r.items) if (cost(id) >= 1600 && !mine.has(id)) mine.set(id, at);
        for (const [id, at] of mine) {
          const times = seen.get(id);
          if (times) times.push(at);
          else seen.set(id, [at]);
        }
      }
      return {
        style,
        matches: list.length,
        sharePct: pct(list.length, styled.length),
        winPct: round(100 * (base + (weight ? (diff / weight) * others : 0))),
        winSe: weight ? round((100 * others * Math.sqrt(variance)) / weight) : 0,
        items: [...seen]
          .sort((a, b) => b[1].length - a[1].length)
          .slice(0, 8)
          .map(([id, times]) => ({
            id,
            pct: Math.round((100 * times.length) / list.length),
            minute: Math.round(median(times) / 60),
          }))
          .sort((a, b) => a.minute - b.minute),
      };
    })
    .filter((b) => b.sharePct >= 4 && b.matches >= 200)
    .sort((a, b) => b.sharePct - a.sharePct);

  return { spikes, powerItems, builds };
}

async function main() {
  const until = Math.floor(Date.now() / 86_400_000) * 86_400;
  const since = until - DAYS * 86_400;
  const range = `min_unix_timestamp=${since}&max_unix_timestamp=${until}&min_average_badge=${MIN_BADGE}`;
  const heroIds = BUILTIN_HEROES.map((h) => h.id);

  const shop = new Map(
    (await getJson<ShopItem[]>('/assets/items'))
      .filter((i) => i.type === 'upgrade' && i.shopable && !i.disabled && i.cost && i.item_slot_type)
      .map((i) => [i.id, i])
  );
  const [sample, overall, byLength, experience, curves, pairs, mates, maxFirst, orders] =
    await Promise.all([
      cachedSample(() => fetchSample({ since, until, minBadge: MIN_BADGE, matches: SAMPLE_MATCHES, shop })),
      getJson<HeroRow[]>(`/analytics/hero-stats?${range}`),
      Promise.all(
        LENGTHS.map(([lo, hi]) =>
          getJson<HeroRow[]>(`/analytics/hero-stats?${range}&min_duration_s=${lo}&max_duration_s=${hi}`)
        )
      ),
      getJson<HeroRow[]>(
        `/analytics/hero-stats?${range}&hero_matches_total_buckets=${EXPERIENCE.join(',')}`
      ),
      pool(heroIds, 3, (id) =>
        getJson<CurvePoint[]>(`/analytics/player-performance-curve?hero_ids=${id}&resolution=0&${range}`)
      ),
      getJson<{ hero_id: number; enemy_hero_id: number; wins: number; matches_played: number }[]>(
        `/analytics/hero-counter-stats?same_lane_filter=false&${range}`
      ),
      getJson<{ hero_id1: number; hero_id2: number; wins: number; matches_played: number }[]>(
        `/analytics/hero-synergy-stats?same_lane_filter=false&${range}`
      ),
      pool(heroIds, 3, (id) =>
        getJson<{ ability_id: number | null; wins: number; matches: number }[]>(
          `/analytics/ability-max-first-stats?hero_id=${id}&${range}`
        )
      ),
      pool(heroIds, 3, (id) =>
        getJson<{ abilities: number[]; matches: number }[]>(
          `/analytics/ability-order-stats?hero_id=${id}&min_matches=50&${range}`
        )
      ),
    ]);
  const signatures = await pool(heroIds, 3, async (id) => {
    const hero = await getJson<{ items: Record<string, string>; complexity: number }>(`/assets/heroes/${id}`);
    const list = await getJson<{ id: number; class_name: string }[]>(`/assets/items/by-hero-id/${id}`);
    return {
      complexity: hero.complexity,
      ids: [1, 2, 3, 4].map((n) => list.find((a) => a.class_name === hero.items[`signature${n}`])!.id),
    };
  });
  console.log(`${sample.matches} matches sampled`);

  const row = (id: number) => overall.find((r) => r.hero_id === id)!;
  const rate = (id: number) => row(id).wins / row(id).matches;
  const heroMatches = overall.reduce((sum, r) => sum + r.matches, 0);

  // Value at a time, carried between the 3-minute samples of the API
  const at = (curve: CurvePoint[], t: number, key: 'net_worth_avg' | 'player_damage_avg') =>
    t === 0 ? 0 : curve.reduce((best, p) => (Math.abs(p.game_time - t) < Math.abs(best.game_time - t) ? p : best))[key];
  const damageIn = (i: number, [from, to]: [number, number]) =>
    at(curves[i], to, 'player_damage_avg') - at(curves[i], from, 'player_damage_avg');
  const soulsAt9 = (i: number) => at(curves[i], 540, 'net_worth_avg');
  const avg = (fn: (i: number) => number) => {
    let sum = 0;
    heroIds.forEach((id, i) => (sum += fn(i) * row(id).matches));
    return sum / heroMatches;
  };

  const edge = (wins: number, n: number, expected: number) => {
    const prior = 400;
    return round(100 * ((wins + prior * expected) / (n + prior) - expected));
  };

  const rowsByHero = new Map<number, PlayerRow[]>(heroIds.map((id) => [id, []]));
  for (const r of sample.rows) rowsByHero.get(r.hero)?.push(r);

  const stats: Record<number, HeroGuideStats> = {};
  heroIds.forEach((id, i) => {
    const r = row(id);
    const vs = pairs
      .filter((p) => p.hero_id === id && p.enemy_hero_id !== id && p.matches_played >= 300)
      .map((p) => ({
        id: p.enemy_hero_id,
        diff: edge(p.wins, p.matches_played, sigmoid(logit(rate(id)) - logit(rate(p.enemy_hero_id)))),
      }))
      .sort((a, b) => b.diff - a.diff);
    const mateRows = mates
      .filter((p) => (p.hero_id1 === id || p.hero_id2 === id) && p.matches_played >= 300)
      .map((p) => {
        const other = p.hero_id1 === id ? p.hero_id2 : p.hero_id1;
        return {
          id: other,
          diff: edge(p.wins, p.matches_played, sigmoid(logit(rate(id)) + logit(rate(other)))),
        };
      })
      .sort((a, b) => b.diff - a.diff);
    const slotOf = (abilityId: number) => signatures[i].ids.indexOf(abilityId) + 1;
    const maxed = maxFirst[i].filter((m) => m.ability_id !== null && slotOf(m.ability_id) > 0);
    const allMax = maxFirst[i].reduce((sum, m) => sum + m.matches, 0);
    const topOrder = [...orders[i]].sort((a, b) => b.matches - a.matches)[0];

    stats[id] = {
      complexity: signatures[i].complexity,
      matches: r.matches,
      winPct: pct(r.wins, r.matches),
      pickPct: pct(r.matches * 12, heroMatches),
      kda: [r.total_kills, r.total_deaths, r.total_assists].map((v) => round(v / r.matches)) as [
        number,
        number,
        number,
      ],
      winByLength: byLength.map((rows) => {
        const x = rows.find((y) => y.hero_id === id);
        return { matches: x?.matches ?? 0, winPct: x ? pct(x.wins, x.matches) : 0 };
      }),
      damageByPhase: PHASES.map((phase) =>
        Math.round((100 * damageIn(i, phase)) / avg((j) => damageIn(j, phase)))
      ),
      laneSouls: Math.round((100 * soulsAt9(i)) / avg(soulsAt9)),
      winByExperience: EXPERIENCE.map((bucket) => {
        const x = experience.find((y) => y.hero_id === id && y.bucket === bucket);
        return x ? { matches: x.matches, winPct: pct(x.wins, x.matches) } : { matches: 0, winPct: 0 };
      }),
      ...analyzeHero(rowsByHero.get(id)!, shop),
      maxFirst: maxed
        .map((m) => ({
          slot: slotOf(m.ability_id!),
          sharePct: pct(m.matches, allMax),
          winPct: pct(m.wins, m.matches),
        }))
        .filter((m) => m.sharePct >= 5)
        .sort((a, b) => b.sharePct - a.sharePct),
      skillOrder: topOrder.abilities.map(slotOf).filter((s) => s > 0),
      strongVs: vs.slice(0, 5),
      weakVs: vs.slice(-5).reverse(),
      mates: mateRows.slice(0, 5),
    };
  });

  const used = new Set<number>();
  for (const s of Object.values(stats)) {
    for (const x of [...s.powerItems, ...s.builds.flatMap((b) => b.items), ...s.spikes.flatMap((k) => k.items)]) {
      used.add(x.id);
    }
  }
  const day = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10);
  writeFileSync(
    OUT,
    `// Generated by scripts/generate-hero-guide-stats.ts. Do not edit by hand.
import type { HeroGuideStats } from './heroGuideTypes';

export const HERO_GUIDE_PERIOD = ${JSON.stringify({
      from: day(since),
      to: day(until - 1),
      minBadge: MIN_BADGE,
      sampleMatches: sample.matches,
    })};

/** Names of the items used below, in case the live item list is not loaded yet. */
export const HERO_GUIDE_ITEMS: Record<number, { en: string; slot: 'weapon' | 'vitality' | 'spirit'; cost: number }> = {
${[...used]
  .map((id) => shop.get(id)!)
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((i) => `  ${i.id}: ${JSON.stringify({ en: i.name, slot: i.item_slot_type, cost: i.cost })},`)
  .join('\n')}
};

export const HERO_GUIDE_STATS: Record<number, HeroGuideStats> = {
${heroIds.map((id) => `  ${id}: ${JSON.stringify(stats[id])}, // ${BUILTIN_HEROES.find((h) => h.id === id)!.en}`).join('\n')}
};
`
  );
}

await main();
