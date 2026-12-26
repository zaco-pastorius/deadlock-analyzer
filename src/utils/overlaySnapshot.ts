import type { HeroCommunityBenchmark, MatchRecord } from '../types/deadlock';
import { localizeMatchEvaluation } from '../i18n/localizeAnalysis';
import { computeMatchTitles } from './awards';
import { evaluateMatch, getDurationMinutesFloat } from './deadlockLogic';

export const OVERLAY_SNAPSHOT_STORAGE_KEY = 'deadlock_overlay_snapshot_v1';

export interface OverlayLatestMatch {
  matchId?: string;
  heroId?: number | null;
  heroNameJa: string;
  heroNameEn: string;
  heroImageUrl?: string;
  result: 'Win' | 'Loss';
  kills: number;
  deaths: number;
  assists: number;
  durationMin: number;
  titlesJa: string[];
  titlesEn: string[];
}

export interface OverlayMatchSnapshot {
  updatedAt: number;
  todayWins: number;
  todayLosses: number;
  todayWinRatePct: number | null;
  streakType: 'win' | 'loss' | 'none';
  streakCount: number;
  latestMatch: OverlayLatestMatch | null;
  reflectionJa: string | null;
  reflectionEn: string | null;
  reflectionSourceJa: string | null;
  reflectionSourceEn: string | null;
}

function isSameLocalDay(tsA: number, tsB: number): boolean {
  const a = new Date(tsA);
  const b = new Date(tsB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function parseHeroDisplayNames(hero: string): { ja: string; en: string } {
  const raw = String(hero || '').trim();
  if (!raw) return { ja: '不明', en: 'Unknown' };
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(raw);
  if (m) {
    return {
      ja: m[1].trim() || m[2].trim(),
      en: m[2].trim() || m[1].trim(),
    };
  }
  return { ja: raw, en: raw };
}

function trimOneLine(text: string | undefined | null, maxLen: number): string | null {
  if (!text) return null;
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return null;
  if (normalized.length <= maxLen) return normalized;
  return `${normalized.slice(0, Math.max(10, maxLen - 1)).trim()}…`;
}

export function buildOverlaySnapshot(params: {
  matches: MatchRecord[];
  matchRosters?: Record<string, MatchRecord[]>;
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null;
  heroImageMap?: Record<number, string> | null;
  now?: number;
}): OverlayMatchSnapshot {
  const { matches, matchRosters, heroStatsMap, heroImageMap, now = Date.now() } = params;

  if (!Array.isArray(matches) || matches.length === 0) {
    return {
      updatedAt: now,
      todayWins: 0,
      todayLosses: 0,
      todayWinRatePct: null,
      streakType: 'none',
      streakCount: 0,
      latestMatch: null,
      reflectionJa: null,
      reflectionEn: null,
      reflectionSourceJa: null,
      reflectionSourceEn: null,
    };
  }

  let todayWins = 0;
  let todayLosses = 0;
  for (const m of matches) {
    if (typeof m.timestamp === 'number' && isSameLocalDay(m.timestamp, now)) {
      if (m.result === 'Win') todayWins += 1;
      else todayLosses += 1;
    }
  }
  const todayTotal = todayWins + todayLosses;
  const todayWinRatePct =
    todayTotal > 0 ? Number(((todayWins / todayTotal) * 100).toFixed(1)) : null;

  const firstResult = matches[0].result;
  let streakCount = 0;
  for (const m of matches) {
    if (m.result === firstResult) streakCount += 1;
    else break;
  }
  const streakType: 'win' | 'loss' | 'none' =
    streakCount > 0 ? (firstResult === 'Win' ? 'win' : 'loss') : 'none';

  const newest = matches[0];
  const roster = newest.matchId && matchRosters ? matchRosters[String(newest.matchId)] || null : null;
  const diagJa = evaluateMatch(newest, heroStatsMap || null, roster);
  const diagEn = localizeMatchEvaluation(diagJa, newest, 'en');

  const titlesJa = computeMatchTitles({
    player: newest,
    roster,
    diag: diagJa,
    lang: 'ja',
  })
    .slice(0, 2)
    .map((t) => t.label);
  const titlesEn = computeMatchTitles({
    player: newest,
    roster,
    diag: diagEn,
    lang: 'en',
  })
    .slice(0, 2)
    .map((t) => t.label);

  const names = parseHeroDisplayNames(newest.hero);
  const heroImageUrl =
    newest.heroId && heroImageMap ? heroImageMap[newest.heroId] : undefined;

  const reflectionJa = trimOneLine(
    diagJa.coachingSummary.nextMatchActions?.[0]?.action ||
      diagJa.coachingSummary.primaryBottleneck ||
      diagJa.coachingSummary.headline,
    90
  );
  const reflectionEn = trimOneLine(
    diagEn.coachingSummary.nextMatchActions?.[0]?.action ||
      diagEn.coachingSummary.primaryBottleneck ||
      diagEn.coachingSummary.headline,
    120
  );

  return {
    updatedAt: now,
    todayWins,
    todayLosses,
    todayWinRatePct,
    streakType,
    streakCount,
    latestMatch: {
      matchId: newest.matchId ? String(newest.matchId) : undefined,
      heroId: newest.heroId ?? null,
      heroNameJa: names.ja,
      heroNameEn: names.en,
      heroImageUrl,
      result: newest.result,
      kills: newest.kills || 0,
      deaths: newest.deaths || 0,
      assists: newest.assists || 0,
      durationMin: Math.round(getDurationMinutesFloat(newest)),
      titlesJa,
      titlesEn,
    },
    reflectionJa,
    reflectionEn,
    reflectionSourceJa: reflectionJa
      ? `前試合の診断 (${names.ja} ${newest.result === 'Win' ? 'WIN' : 'LOSS'})`
      : null,
    reflectionSourceEn: reflectionEn
      ? `Last Match Diagnosis (${names.en} ${newest.result === 'Win' ? 'WIN' : 'LOSS'})`
      : null,
  };
}

export function loadOverlaySnapshotFromStorage(): OverlayMatchSnapshot | null {
  try {
    const raw = window.localStorage.getItem(OVERLAY_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OverlayMatchSnapshot;
    if (!parsed || typeof parsed.updatedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveOverlaySnapshotToStorage(snapshot: OverlayMatchSnapshot): void {
  try {
    window.localStorage.setItem(OVERLAY_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}
