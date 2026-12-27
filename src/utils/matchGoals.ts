import type { MatchRecord } from '../types/deadlock';
import { getDurationMinutesFloat } from './deadlockLogic';

export const MATCH_GOALS_STORAGE_KEY = 'deadlock_match_goals_v1';
export const MAX_ACTIVE_GOALS = 3;
const MAX_REVISIONS = 10;
const MAX_RESULTS = 30;
const RECENT_AVERAGE_MATCHES = 10;

export type GoalMetricKey =
  | 'deathsPer10'
  | 'soulsPerMin'
  | 'kda'
  | 'heroDamagePerMin'
  | 'objectiveDamage'
  | 'denies';

export interface GoalMetricDef {
  key: GoalMetricKey;
  ja: string;
  en: string;
  /** 'max' = the value must stay at or below the target. */
  direction: 'min' | 'max';
  decimals: number;
  step: number;
  /** Value is only present in match metadata, not in the match-history summary. */
  needsMetadata: boolean;
  compute: (m: MatchRecord) => number;
}

export const GOAL_METRICS: GoalMetricDef[] = [
  {
    key: 'deathsPer10',
    ja: 'デス / 10分',
    en: 'Deaths / 10m',
    direction: 'max',
    decimals: 1,
    step: 0.1,
    needsMetadata: false,
    compute: (m) => (m.deaths / getDurationMinutesFloat(m)) * 10,
  },
  {
    key: 'soulsPerMin',
    ja: 'ソウル / 分',
    en: 'Souls / min',
    direction: 'min',
    decimals: 0,
    step: 10,
    needsMetadata: false,
    compute: (m) => m.souls / getDurationMinutesFloat(m),
  },
  {
    key: 'kda',
    ja: 'KDA',
    en: 'KDA',
    direction: 'min',
    decimals: 1,
    step: 0.1,
    needsMetadata: false,
    compute: (m) => (m.kills + m.assists) / Math.max(1, m.deaths),
  },
  {
    key: 'heroDamagePerMin',
    ja: '対ヒーローDmg / 分',
    en: 'Hero Dmg / min',
    direction: 'min',
    decimals: 0,
    step: 10,
    needsMetadata: true,
    compute: (m) => m.playerDamage / getDurationMinutesFloat(m),
  },
  {
    key: 'objectiveDamage',
    ja: '対オブジェクトDmg',
    en: 'Objective Dmg',
    direction: 'min',
    decimals: 0,
    step: 100,
    needsMetadata: true,
    compute: (m) => m.objectiveDamage,
  },
  {
    key: 'denies',
    ja: 'ディナイ数',
    en: 'Denies',
    direction: 'min',
    decimals: 0,
    step: 1,
    needsMetadata: false,
    compute: (m) => m.denies,
  },
];

const METRIC_BY_KEY = new Map(GOAL_METRICS.map((d) => [d.key, d]));

export interface MatchGoal {
  metric: GoalMetricKey;
  target: number;
}

/** Goals in force from `setAt` until the next revision. Empty goals = goals switched off. */
export interface GoalRevision {
  setAt: number;
  goals: MatchGoal[];
}

export interface GoalOutcome extends MatchGoal {
  value: number;
  achieved: boolean;
}

export interface GoalResult {
  matchId: string;
  timestamp: number;
  hero: string;
  outcomes: GoalOutcome[];
}

export interface AccountGoals {
  /** Oldest first. */
  revisions: GoalRevision[];
  /** Newest first. */
  results: GoalResult[];
}

export type MatchGoalsStore = Record<string, AccountGoals>;

export function getGoalMetric(key: GoalMetricKey): GoalMetricDef {
  return METRIC_BY_KEY.get(key)!;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function formatGoalValue(key: GoalMetricKey, value: number): string {
  const { decimals } = getGoalMetric(key);
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function hasMetadata(m: MatchRecord): boolean {
  return m.rawSource?.metaMatched !== false;
}

/** Compares at the displayed precision, so "2.0 vs target 2.0" never reads as a miss. */
export function evaluateGoal(goal: MatchGoal, m: MatchRecord): GoalOutcome {
  const def = getGoalMetric(goal.metric);
  const value = roundTo(def.compute(m), def.decimals);
  return {
    ...goal,
    value,
    achieved: def.direction === 'max' ? value <= goal.target : value >= goal.target,
  };
}

export function getActiveGoals(account: AccountGoals | undefined): MatchGoal[] {
  return account?.revisions[account.revisions.length - 1]?.goals ?? [];
}

export function setAccountGoals(
  store: MatchGoalsStore,
  accountId: string,
  goals: MatchGoal[],
  now: number
): MatchGoalsStore {
  const prev = store[accountId] ?? { revisions: [], results: [] };
  const revision = { setAt: now, goals: goals.slice(0, MAX_ACTIVE_GOALS) };
  return {
    ...store,
    [accountId]: { ...prev, revisions: [...prev.revisions, revision].slice(-MAX_REVISIONS) },
  };
}

/**
 * Judges a match against the goals that were in force when it started.
 * Returns null when no goal applied, or when the needed stats are not published yet.
 */
export function judgeMatch(account: AccountGoals | undefined, m: MatchRecord): GoalResult | null {
  if (!account || !m.matchId || m.source === 'sample' || m.source === 'manual') return null;
  let goals: MatchGoal[] = [];
  for (const rev of account.revisions) {
    if (rev.setAt < m.timestamp) goals = rev.goals;
  }
  if (goals.length === 0) return null;
  if (!hasMetadata(m) && goals.some((g) => getGoalMetric(g.metric).needsMetadata)) return null;
  return {
    matchId: String(m.matchId),
    timestamp: m.timestamp,
    hero: m.hero,
    outcomes: goals.map((g) => evaluateGoal(g, m)),
  };
}

/** Records results for newly loaded matches. Returns the same store object when nothing changed. */
export function recordGoalResults(store: MatchGoalsStore, matches: MatchRecord[]): MatchGoalsStore {
  let next = store;
  for (const m of matches) {
    const accountId = m.accountId ? String(m.accountId) : '';
    const account = Object.hasOwn(next, accountId) ? next[accountId] : undefined;
    if (!account || account.results.some((r) => r.matchId === String(m.matchId))) continue;
    const result = judgeMatch(account, m);
    if (!result) continue;
    const results = [...account.results, result]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, MAX_RESULTS);
    if (!results.includes(result)) continue;
    next = { ...next, [accountId]: { ...account, results } };
  }
  return next;
}

export function isFullyAchieved(result: GoalResult): boolean {
  return result.outcomes.every((o) => o.achieved);
}

/** Consecutive newest matches in which every goal was met. */
export function computeGoalStreak(results: GoalResult[]): number {
  const firstMiss = results.findIndex((r) => !isFullyAchieved(r));
  return firstMiss === -1 ? results.length : firstMiss;
}

/** Average over the newest matches, or null when no match has the stat. */
export function computeRecentAverage(key: GoalMetricKey, matches: MatchRecord[]): number | null {
  const def = getGoalMetric(key);
  const usable = matches
    .filter((m) => !def.needsMetadata || hasMetadata(m))
    .slice(0, RECENT_AVERAGE_MATCHES);
  if (usable.length === 0) return null;
  const sum = usable.reduce((acc, m) => acc + def.compute(m), 0);
  return roundTo(sum / usable.length, def.decimals);
}

/** A target about 10% better than the recent average, always at least one step better. */
export function suggestTarget(key: GoalMetricKey, average: number | null): number {
  const def = getGoalMetric(key);
  const base = average ?? 0;
  const steps = base / def.step;
  const target =
    def.direction === 'max'
      ? Math.min(Math.floor(steps * 0.9 + 1e-9), Math.ceil(steps) - 1)
      : Math.max(Math.ceil(steps * 1.1 - 1e-9), Math.floor(steps) + 1);
  return roundTo(Math.max(0, target) * def.step, def.decimals);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isGoal(v: unknown): v is MatchGoal {
  return (
    isRecord(v) && METRIC_BY_KEY.has(v.metric as GoalMetricKey) && Number.isFinite(v.target)
  );
}

function isRevision(v: unknown): v is GoalRevision {
  return isRecord(v) && Number.isFinite(v.setAt) && Array.isArray(v.goals) && v.goals.every(isGoal);
}

function isResult(v: unknown): v is GoalResult {
  return (
    isRecord(v) &&
    typeof v.matchId === 'string' &&
    Number.isFinite(v.timestamp) &&
    typeof v.hero === 'string' &&
    Array.isArray(v.outcomes) &&
    v.outcomes.every(
      (o) => isGoal(o) && Number.isFinite((o as GoalOutcome).value) && 'achieved' in o
    )
  );
}

export function parseMatchGoalsStore(raw: string | null): MatchGoalsStore {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    const store: MatchGoalsStore = {};
    for (const [accountId, account] of Object.entries(parsed)) {
      if (!isRecord(account)) continue;
      store[accountId] = {
        revisions: Array.isArray(account.revisions) ? account.revisions.filter(isRevision) : [],
        results: Array.isArray(account.results) ? account.results.filter(isResult) : [],
      };
    }
    return store;
  } catch {
    return {};
  }
}

export function loadMatchGoals(): MatchGoalsStore {
  try {
    return parseMatchGoalsStore(localStorage.getItem(MATCH_GOALS_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function saveMatchGoals(store: MatchGoalsStore): void {
  try {
    localStorage.setItem(MATCH_GOALS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function clearMatchGoals(): void {
  try {
    localStorage.removeItem(MATCH_GOALS_STORAGE_KEY);
  } catch {
    // ignore
  }
}
