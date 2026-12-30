import type {
  BuildItem,
  MapSpot,
  MatchDeathEvent,
  MatchEvaluation,
  MatchItemEntry,
  MatchObjectiveEvent,
  MatchRecord,
} from '../types/deadlock';
import { isBrokerHolidayItem } from '../data/brokerHolidayItems';

/** Number of always-available item slots. */
export const BASE_SLOT_COUNT = 9;
/** Max Flex slots (one per enemy Walker destroyed). */
export const MAX_FLEX_SLOTS = 3;
export const TOTAL_SLOT_COUNT = BASE_SLOT_COUNT + MAX_FLEX_SLOTS;

// Deadlock API `team_objective_id` values (ECitadelTeamObjective).
const GUARDIAN_IDS = new Set([1, 2, 3, 4]); // Tier 1 (Guardian)
const WALKER_IDS = new Set([5, 6, 7, 8]); // Tier 2 (Walker)
const PATRON_ID = 9; // Titan / Patron phase 1 -> destroyed = final form

export interface ObjectiveFields {
  walkerKills: number;
  walkerDestroyTimesS: number[];
  guardianKills: number;
  midBossTokens: number;
  patronFinalFormTimeS: number | null;
  ownWalkersLost: number;
  ownGuardiansLost: number;
  objectiveSource: 'api';
}

function clampInt(n: unknown, lo: number, hi: number): number {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

export function normTeam(v: unknown): 0 | 1 | null {
  if (v === 0 || v === '0' || v === 'Team0' || v === 'k_ECitadelLobbyTeam_Team0') return 0;
  if (v === 1 || v === '1' || v === 'Team1' || v === 'k_ECitadelLobbyTeam_Team1') return 1;
  return null;
}

/**
 * Derive objective stats of `myTeam` from match-metadata `objectives` + `mid_boss` arrays.
 * `team` on an objective is its OWNER, so enemy structures destroyed = objectives of the other team.
 */
export function extractObjectiveFieldsFromMetadata(
  objectives: Record<string, unknown>[] | undefined | null,
  midBoss: Record<string, unknown>[] | undefined | null,
  myTeam: 0 | 1 | null | undefined
): ObjectiveFields | null {
  if (myTeam !== 0 && myTeam !== 1) return null;
  if (!Array.isArray(objectives) || objectives.length === 0) return null;

  const destroyed = objectives
    .map((o) => ({
      id: Number(o?.team_objective_id),
      team: normTeam(o?.team),
      t: Number(o?.destroyed_time_s),
    }))
    .filter((o) => o.team !== null && Number.isFinite(o.id) && Number.isFinite(o.t) && o.t > 0);

  const enemy = destroyed.filter((o) => o.team !== myTeam);
  const own = destroyed.filter((o) => o.team === myTeam);

  const walkerTimes = enemy
    .filter((o) => WALKER_IDS.has(o.id))
    .map((o) => o.t)
    .sort((a, b) => a - b);
  const patron = enemy.filter((o) => o.id === PATRON_ID).map((o) => o.t);
  const claimed = Array.isArray(midBoss)
    ? midBoss.filter((b) => normTeam(b?.team_claimed) === myTeam).length
    : 0;

  return {
    walkerKills: Math.min(MAX_FLEX_SLOTS, walkerTimes.length),
    walkerDestroyTimesS: walkerTimes.slice(0, MAX_FLEX_SLOTS),
    guardianKills: enemy.filter((o) => GUARDIAN_IDS.has(o.id)).length,
    midBossTokens: claimed,
    patronFinalFormTimeS: patron.length > 0 ? Math.min(...patron) : null,
    ownWalkersLost: own.filter((o) => WALKER_IDS.has(o.id)).length,
    ownGuardiansLost: own.filter((o) => GUARDIAN_IDS.has(o.id)).length,
    objectiveSource: 'api',
  };
}

const OBJECTIVE_ID_TO_LANE: Record<number, number> = { 1: 1, 3: 4, 4: 6, 5: 1, 7: 4, 8: 6 };

/** Guardians, Walkers and Mid Bosses in the order they fell, for both teams. */
export function extractObjectiveEvents(
  objectives: Record<string, unknown>[] | undefined | null,
  midBoss: Record<string, unknown>[] | undefined | null
): MatchObjectiveEvent[] {
  const events: MatchObjectiveEvent[] = [];
  for (const o of Array.isArray(objectives) ? objectives : []) {
    const id = Number(o?.team_objective_id);
    const team = normTeam(o?.team);
    const timeS = Number(o?.destroyed_time_s);
    const kind = GUARDIAN_IDS.has(id) ? 'guardian' : WALKER_IDS.has(id) ? 'walker' : null;
    if (kind && team !== null && timeS > 0) {
      events.push({ timeS, kind, team, lane: OBJECTIVE_ID_TO_LANE[id] ?? null });
    }
  }
  for (const b of Array.isArray(midBoss) ? midBoss : []) {
    const team = normTeam(b?.team_claimed);
    const timeS = Number(b?.destroyed_time_s);
    if (team !== null && timeS > 0) events.push({ timeS, kind: 'midboss', team, lane: null });
  }
  return events.sort((a, b) => a.timeS - b.timeS);
}

/** How close counts as "near" around a death */
export const NEAR_M = 40;
export const UNITS_PER_M = 39.37;
/** A track this far from the recorded place of death does not match the clock */
const TRACK_MISMATCH = 2500;
/** Street Brawl is played on another map */
const STANDARD_GAME_MODE = 1;

interface MovePath {
  player_slot?: number;
  x_min: number;
  x_max: number;
  y_min: number;
  y_max: number;
  x_pos: number[];
  y_pos: number[];
  health: number[];
}

export interface MatchMapInfo {
  game_mode?: number;
  match_paths?: unknown;
}

/** Where everyone was, one entry per second. */
function readTracks(map: MatchMapInfo | undefined | null) {
  const raw = map?.match_paths as { x_resolution?: number; y_resolution?: number; paths?: MovePath[] } | undefined;
  const xRes = Number(raw?.x_resolution);
  const yRes = Number(raw?.y_resolution);
  if (!Array.isArray(raw?.paths) || !(xRes > 0) || !(yRes > 0)) return null;
  const bySlot = new Map(raw.paths.map((p) => [Number(p?.player_slot), p]));
  return (slot: number, s: number) => {
    const p = bySlot.get(slot);
    const x = p?.x_pos?.[s];
    const y = p?.y_pos?.[s];
    if (!p || typeof x !== 'number' || typeof y !== 'number') return null;
    const at = {
      x: p.x_min + (x / xRes) * (p.x_max - p.x_min),
      y: p.y_min + (y / yRes) * (p.y_max - p.y_min),
    };
    const health = p.health?.[s];
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y) || typeof health !== 'number') return null;
    return { ...at, alive: health > 0 };
  };
}

function toPoint(v: unknown): MapSpot | null {
  const p = v as { x?: unknown; y?: unknown } | null | undefined;
  return typeof p?.x === 'number' && typeof p.y === 'number' ? { x: p.x, y: p.y } : null;
}

/** Team 0's base lies toward negative y, team 1's toward positive y. */
export function extractDeathEvents(
  player: Record<string, unknown> | undefined | null,
  players: Record<string, unknown>[] | undefined | null,
  map?: MatchMapInfo | null
): MatchDeathEvent[] | undefined {
  if (!Array.isArray(player?.death_details)) return undefined;
  const team = normTeam(player.team ?? player.player_team);
  const hasMap = team !== null && map?.game_mode === STANDARD_GAME_MODE;
  const trackAt = hasMap ? readTracks(map) : null;
  const turn = (p: MapSpot): MapSpot =>
    team === 1 ? { x: Math.round(-p.x), y: Math.round(-p.y) } : { x: Math.round(p.x), y: Math.round(p.y) };

  /** The second before the death: at the death itself the health is often already 0 */
  const countNear = (at: MapSpot, timeS: number) => {
    const own = trackAt?.(Number(player.player_slot), timeS - 1);
    if (!trackAt || !own || Math.hypot(own.x - at.x, own.y - at.y) > TRACK_MISMATCH) return {};
    let alliesNear = 0;
    let enemiesNear = 0;
    for (const p of players ?? []) {
      if (p === player || Number(p.player_slot) === Number(player.player_slot)) continue;
      const pos = trackAt(Number(p.player_slot), timeS - 1);
      const side = normTeam(p.team ?? p.player_team);
      if (!pos || side === null) return {};
      if (!pos.alive || Math.hypot(pos.x - at.x, pos.y - at.y) > NEAR_M * UNITS_PER_M) continue;
      if (side === team) alliesNear++;
      else enemiesNear++;
    }
    return { alliesNear, enemiesNear };
  };

  return (player.death_details as Record<string, unknown>[])
    .map((d) => {
      const killer = (players ?? []).find(
        (p) => p?.player_slot != null && Number(p.player_slot) === Number(d?.killer_player_slot)
      );
      const isEnemy = killer && normTeam(killer.team ?? killer.player_team) !== team;
      const pos = toPoint(d?.death_pos);
      const y = pos?.y ?? null;
      const timeS = Number(d?.game_time_s) || 0;
      const killerPos = isEnemy ? toPoint(d?.killer_pos) : null;
      return {
        timeS,
        respawnS: Number(d?.death_duration_s) || 0,
        killerHeroId: isEnemy ? Number(killer.hero_id) || null : null,
        enemySideDepth: y === null || team === null ? null : Math.round(team === 0 ? y : -y),
        ...(hasMap && pos ? { spot: turn(pos), ...countNear(pos, timeS) } : {}),
        ...(hasMap && pos && killerPos ? { killerSpot: turn(killerPos) } : {}),
      };
    })
    .filter((d) => d.timeS > 0)
    .sort((a, b) => a.timeS - b.timeS);
}

// ---------------------------------------------------------------------------
// Slot loadout
// ---------------------------------------------------------------------------

export function itemKey(item: BuildItem): string {
  return `${item.id ?? item.name}@${item.buyTimeS ?? 'x'}`;
}

export function toBuildItem(entry: MatchItemEntry): BuildItem | null {
  if (typeof entry === 'string') {
    if (!entry || entry.startsWith('ビルド情報なし') || entry === '未記録') return null;
    return { name: entry };
  }
  return entry && entry.name ? entry : null;
}

export function getBrokerBuildItems(m: Pick<MatchRecord, 'items'>): BuildItem[] {
  const list = Array.isArray(m.items) ? m.items : [];
  const out: BuildItem[] = [];
  for (const e of list) {
    const it = toBuildItem(e);
    if (!it || it.sold) continue;
    if (!isBrokerHolidayItem(it)) continue;
    out.push(it);
  }
  return out.sort((a, b) => {
    const ta = a.tier ?? 99;
    const tb = b.tier ?? 99;
    if (ta !== tb) return ta - tb;
    return (a.buyTimeS ?? 999999) - (b.buyTimeS ?? 999999);
  });
}

export function getActiveBuildItems(m: Pick<MatchRecord, 'items'>): BuildItem[] {
  const list = Array.isArray(m.items) ? m.items : [];
  const out: BuildItem[] = [];
  for (const e of list) {
    const it = toBuildItem(e);
    if (!it || it.sold) continue;
    if (isBrokerHolidayItem(it)) continue;
    out.push(it);
  }
  return out;
}

/** Effective unlocked Flex slot count. `inferred` is true when it is estimated from item count. */
export function resolveFlexSlots(m: MatchRecord): { flexSlots: number; inferred: boolean } {
  if (typeof m.walkerKills === 'number' && Number.isFinite(m.walkerKills)) {
    return { flexSlots: clampInt(m.walkerKills, 0, MAX_FLEX_SLOTS), inferred: false };
  }
  const active = getActiveBuildItems(m).length;
  return { flexSlots: clampInt(active - BASE_SLOT_COUNT, 0, MAX_FLEX_SLOTS), inferred: true };
}

export interface SlotCell {
  index: number;
  zone: 'base' | 'flex';
  /** 1..3 for Flex slots */
  flexNo: number | null;
  locked: boolean;
  item: BuildItem | null;
  /** Time (s) the Walker that unlocks this Flex slot fell (if known) */
  unlockTimeS: number | null;
}

export interface SlotLoadout {
  cells: SlotCell[];
  flexSlots: number;
  inferred: boolean;
  overflow: BuildItem[];
  brokerItems: BuildItem[];
  activeCount: number;
  emptyBase: number;
  emptyFlexUnlocked: number;
  filledFlex: number;
}

function defaultOrder(items: BuildItem[]): BuildItem[] {
  const allTimed = items.every((i) => typeof i.buyTimeS === 'number');
  if (!allTimed) return [...items];
  return [...items].sort((a, b) => (a.buyTimeS as number) - (b.buyTimeS as number));
}

export function computeSlotLoadout(m: MatchRecord): SlotLoadout {
  const { flexSlots, inferred } = resolveFlexSlots(m);
  const active = getActiveBuildItems(m);
  const brokerItems = getBrokerBuildItems(m);
  const times = Array.isArray(m.walkerDestroyTimesS) ? m.walkerDestroyTimesS : [];

  const cells: SlotCell[] = Array.from({ length: TOTAL_SLOT_COUNT }, (_, i) => {
    const isFlex = i >= BASE_SLOT_COUNT;
    const flexNo = isFlex ? i - BASE_SLOT_COUNT + 1 : null;
    return {
      index: i,
      zone: isFlex ? 'flex' : 'base',
      flexNo,
      locked: isFlex ? (flexNo as number) > flexSlots : false,
      item: null,
      unlockTimeS: isFlex && typeof times[(flexNo as number) - 1] === 'number' ? times[(flexNo as number) - 1] : null,
    };
  });

  const placed = new Set<BuildItem>();
  const layout = Array.isArray(m.slotLayout) ? m.slotLayout : null;
  if (layout) {
    const pool = new Map<string, BuildItem[]>();
    for (const it of active) {
      const k = itemKey(it);
      pool.set(k, [...(pool.get(k) || []), it]);
    }
    layout.slice(0, TOTAL_SLOT_COUNT).forEach((k, i) => {
      if (!k || cells[i].locked) return;
      const arr = pool.get(k);
      if (arr && arr.length > 0) {
        const it = arr.shift() as BuildItem;
        cells[i].item = it;
        placed.add(it);
      }
    });
  }

  const rest = defaultOrder(active.filter((it) => !placed.has(it)));
  const overflow: BuildItem[] = [];
  for (const it of rest) {
    const free = cells.find((c) => !c.locked && !c.item);
    if (free) free.item = it;
    else overflow.push(it);
  }

  const baseCells = cells.filter((c) => c.zone === 'base');
  const flexCells = cells.filter((c) => c.zone === 'flex' && !c.locked);
  return {
    cells,
    flexSlots,
    inferred,
    overflow,
    brokerItems,
    activeCount: active.length,
    emptyBase: baseCells.filter((c) => !c.item).length,
    emptyFlexUnlocked: flexCells.filter((c) => !c.item).length,
    filledFlex: flexCells.filter((c) => c.item).length,
  };
}

/** Return a 12-length layout (item keys) from the current computed arrangement. */
export function layoutFromLoadout(lo: SlotLoadout): (string | null)[] {
  return lo.cells.map((c) => (c.item ? itemKey(c.item) : null));
}

/** Move/swap the item at `from` into slot `to` (locked targets are rejected). */
export function moveSlotItem(m: MatchRecord, from: number, to: number): (string | null)[] | null {
  const lo = computeSlotLoadout(m);
  if (from === to) return null;
  if (from < 0 || to < 0 || from >= TOTAL_SLOT_COUNT || to >= TOTAL_SLOT_COUNT) return null;
  if (lo.cells[from].locked || lo.cells[to].locked) return null;
  const layout = layoutFromLoadout(lo);
  const tmp = layout[to];
  layout[to] = layout[from];
  layout[from] = tmp;
  return layout;
}

// ---------------------------------------------------------------------------
// Objective capture speed (5th diagnostic axis)
// ---------------------------------------------------------------------------

export interface ObjectiveSpeedResult {
  available: boolean;
  score: number; // 0..100
  walkerKills: number;
  firstWalkerTimeS: number | null;
  avgWalkerTimeS: number | null;
  level: 'fast' | 'average' | 'slow' | 'none';
  hasTimes: boolean;
}

const FAST_WALKER_S = 12 * 60;
const SLOW_WALKER_S = 30 * 60;

function walkerTimeScore(t: number): number {
  return clampScore(100 - ((t - FAST_WALKER_S) / (SLOW_WALKER_S - FAST_WALKER_S)) * 100);
}

function clampScore(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function computeObjectiveSpeed(m: MatchRecord): ObjectiveSpeedResult {
  if (typeof m.walkerKills !== 'number' || !Number.isFinite(m.walkerKills)) {
    return {
      available: false,
      score: 0,
      walkerKills: 0,
      firstWalkerTimeS: null,
      avgWalkerTimeS: null,
      level: 'none',
      hasTimes: false,
    };
  }
  const kills = clampInt(m.walkerKills, 0, MAX_FLEX_SLOTS);
  const times = (Array.isArray(m.walkerDestroyTimesS) ? m.walkerDestroyTimesS : [])
    .filter((t) => typeof t === 'number' && t > 0)
    .sort((a, b) => a - b)
    .slice(0, kills);
  const hasTimes = times.length > 0;
  const avg = hasTimes ? times.reduce((a, b) => a + b, 0) / times.length : null;
  const countScore = (kills / MAX_FLEX_SLOTS) * 100;
  const timeScore = avg !== null ? times.map(walkerTimeScore).reduce((a, b) => a + b, 0) / times.length : 50;
  let score = kills === 0 ? (getDur(m) < 15 * 60 ? 20 : 0) : 0.6 * countScore + 0.4 * timeScore;
  score = clampScore(score);
  const level: ObjectiveSpeedResult['level'] =
    kills === 0 ? 'none' : score >= 70 ? 'fast' : score >= 40 ? 'average' : 'slow';
  return {
    available: true,
    score,
    walkerKills: kills,
    firstWalkerTimeS: hasTimes ? times[0] : null,
    avgWalkerTimeS: avg,
    level,
    hasTimes,
  };
}

function getDur(m: MatchRecord): number {
  return m.durationSec || Math.round((m.duration || 0) * 60) || 0;
}

export interface RadarAxis {
  key: 'souls' | 'survival' | 'objective' | 'cs' | 'speed';
  score: number;
  available: boolean;
}

/** 5 axes (0-100): souls, survival, objective involvement, CS, objective capture speed. */
export function computeMatchRadar(m: MatchRecord, diag: MatchEvaluation): RadarAxis[] {
  const bench = diag.heroBenchmark;
  const mins = Math.max(1, getDur(m) / 60);
  const spmBench = bench?.spmBenchmark || 600;
  const objBench = bench?.objDmgPerMinBenchmark || 150;
  const soulsScore = clampScore((diag.spm / spmBench) * 80);
  const survivalScore = clampScore(100 - (diag.dpm10 - 1) * 33.3);
  const objScore = clampScore((m.objectiveDamage / mins / objBench) * 75);
  const csScore = clampScore((((m.lastHits || 0) + (m.denies || 0)) / mins / 7) * 100);
  const speed = computeObjectiveSpeed(m);
  return [
    { key: 'souls', score: soulsScore, available: true },
    { key: 'survival', score: survivalScore, available: true },
    { key: 'objective', score: objScore, available: true },
    { key: 'cs', score: csScore, available: true },
    { key: 'speed', score: speed.score, available: speed.available },
  ];
}

export interface RecentAverageRadar {
  axes: RadarAxis[];
  sampleSize: number;
}

/** Average the 5 radar axes across the most recent `maxCount` matches (requires >= 2 matches). */
export function computeRecentAverageRadar(
  matches: MatchRecord[],
  evaluateFn: (m: MatchRecord) => MatchEvaluation,
  maxCount = 10
): RecentAverageRadar | null {
  if (!Array.isArray(matches) || matches.length < 2) return null;
  const slice = matches.slice(0, Math.max(2, maxCount));
  const sums: Record<RadarAxis['key'], { total: number; count: number }> = {
    souls: { total: 0, count: 0 },
    survival: { total: 0, count: 0 },
    objective: { total: 0, count: 0 },
    cs: { total: 0, count: 0 },
    speed: { total: 0, count: 0 },
  };

  for (const m of slice) {
    const diag = evaluateFn(m);
    const axes = computeMatchRadar(m, diag);
    for (const ax of axes) {
      if (!ax.available) continue;
      sums[ax.key].total += ax.score;
      sums[ax.key].count += 1;
    }
  }

  const keys: RadarAxis['key'][] = ['souls', 'survival', 'objective', 'cs', 'speed'];
  return {
    sampleSize: slice.length,
    axes: keys.map((key) => {
      const entry = sums[key];
      return {
        key,
        score: entry.count > 0 ? Math.round(entry.total / entry.count) : 0,
        available: entry.count > 0,
      };
    }),
  };
}

/** Coaching-prompt friendly objective summary. */
export function summarizeObjectivesForPrompt(m: MatchRecord): {
  walkerKills: number | null;
  flexSlots: number;
  filledFlex: number;
  emptyFlex: number;
  guardianKills: number | null;
  midBossTokens: number | null;
  patronFinalFormTimeS: number | null;
  walkerTimesS: number[];
  inferred: boolean;
} {
  const lo = computeSlotLoadout(m);
  return {
    walkerKills: typeof m.walkerKills === 'number' ? m.walkerKills : null,
    flexSlots: lo.flexSlots,
    filledFlex: lo.filledFlex,
    emptyFlex: lo.emptyFlexUnlocked,
    guardianKills: typeof m.guardianKills === 'number' ? m.guardianKills : null,
    midBossTokens: typeof m.midBossTokens === 'number' ? m.midBossTokens : null,
    patronFinalFormTimeS: typeof m.patronFinalFormTimeS === 'number' ? m.patronFinalFormTimeS : null,
    walkerTimesS: Array.isArray(m.walkerDestroyTimesS) ? m.walkerDestroyTimesS : [],
    inferred: lo.inferred,
  };
}

/** When an API match is re-fetched, keep what the user edited by hand (Walker override, slot layout). */
export function preserveUserObjectiveEdits(prev: MatchRecord | undefined | null): Partial<MatchRecord> {
  if (!prev) return {};
  const out: Partial<MatchRecord> = {};
  if (Array.isArray(prev.slotLayout)) out.slotLayout = prev.slotLayout;
  if (prev.objectiveSource === 'manual') {
    out.walkerKills = prev.walkerKills;
    out.walkerDestroyTimesS = prev.walkerDestroyTimesS;
    out.guardianKills = prev.guardianKills;
    out.midBossTokens = prev.midBossTokens;
    out.patronFinalFormTimeS = prev.patronFinalFormTimeS;
    out.objectiveSource = 'manual';
  }
  return out;
}
