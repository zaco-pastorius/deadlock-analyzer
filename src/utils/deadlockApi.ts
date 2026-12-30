import { BUILTIN_HERO_ID_MAP } from '../data/heroes';
import { extractDamageTaken } from './damageTaken';
import {
  extractDeathEvents,
  normTeam,
  extractObjectiveEvents,
  extractObjectiveFieldsFromMetadata,
  preserveUserObjectiveEdits,
} from './objectives';
import {
  BUILTIN_HERO_BENCHMARKS_BY_ID,
  parseRawHeroStatToBenchmark,
  type RawHeroStatApiRow,
} from '../data/heroProfiles';
import {
  getBrokerImageUrl,
  isBrokerHolidayItem,
  lookupBrokerHolidayItem,
} from '../data/brokerHolidayItems';
import type {
  HeroCommunityBenchmark,
  HeroItemStatEntry,
  HeroItemStatsSnapshot,
  HeroMetaPopularItem,
  ItemDictionaryEntry,
  ItemGuideEffectSection,
  ItemGuideEntry,
  ItemGuideLinkRef,
  ItemGuideStat,
  MatchRecord,
  MatchTimeSnapshot,
  PlayerHeroCareerStats,
  RankTierFilterKey,
  RawItemEntry,
  SteamPlayerSearchCandidate,
} from '../types/deadlock';
import {
  deriveItemGuideMeta,
  formatItemPropertyValue,
  sanitizeDeadlockRichText,
  type RawItemPropertyLike,
} from './itemGuide';
import {
  determineMatchWin,
  extractPlayerCombatStats,
  extractPurchasedItems,
  formatBilingualHeroName,
  isRawClassName,
  lookupItemInCache,
  normalizeMatchId,
  normalizeSteamAccountId,
  parseStartTimeMs,
  prettifyClassName,
  rankSteamSearchCandidates,
  resolveHeroName,
} from './deadlockLogic';

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_DEADLOCK_API_BASE) ||
  'https://api.deadlock-api.com';
const LEGACY_ASSETS_BASE = 'https://assets.deadlock-api.com';

export type DeadlockApiErrorCode =
  | 'invalid_match_id'
  | 'invalid_account_id'
  | 'match_not_found'
  | 'match_stats_missing'
  | 'account_matches_empty'
  | 'network_error'
  | 'timeout'
  | 'rate_limited'
  | 'server_error'
  | 'http_error';

export class DeadlockApiError extends Error {
  readonly code: DeadlockApiErrorCode;
  readonly status?: number;
  readonly matchId?: string;
  /** 429 のとき、API が指定した待ち時間（秒） */
  readonly retryAfterSec?: number;
  /** 429 のとき、上限を数える期間（秒）。Steam 経由の取得枠は 1 時間単位 */
  readonly quotaPeriodSec?: number;

  constructor(
    code: DeadlockApiErrorCode,
    message: string,
    options?: {
      status?: number;
      matchId?: string;
      retryAfterSec?: number;
      quotaPeriodSec?: number;
      cause?: unknown;
    }
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'DeadlockApiError';
    this.code = code;
    this.status = options?.status;
    this.matchId = options?.matchId;
    this.retryAfterSec = options?.retryAfterSec;
    this.quotaPeriodSec = options?.quotaPeriodSec;
  }
}

export function isDeadlockApiConnectivityError(err: unknown): boolean {
  if (err instanceof DeadlockApiError) {
    return (
      err.code === 'network_error' ||
      err.code === 'timeout' ||
      err.code === 'rate_limited' ||
      err.code === 'server_error'
    );
  }
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    if (err.name === 'AbortError') return true;
    if (/failed to fetch|networkerror|load failed/i.test(err.message)) return true;
  }
  return false;
}

export const STEAM_QUOTA_PERIOD_SEC = 3600;

function formatRetryWait(retryAfterSec: number | undefined, isEn: boolean): string {
  if (!retryAfterSec) return isEn ? 'a little while' : '少し時間';
  const minutes = Math.ceil(retryAfterSec / 60);
  return isEn ? `about ${minutes} minute${minutes === 1 ? '' : 's'}` : `約${minutes}分`;
}

const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;

export function formatDeadlockApiError(err: unknown, lang: 'ja' | 'en'): string {
  const isEn = lang === 'en';
  if (err instanceof DeadlockApiError) {
    switch (err.code) {
      case 'invalid_match_id':
        return isEn
          ? 'Please enter a numeric Match ID (e.g. 152981296).'
          : '数値形式の Match ID（例: 152981296）を入力してください。';
      case 'invalid_account_id':
        return isEn
          ? 'Invalid Steam Account ID format.'
          : 'Steam Account ID の形式が正しくありません。';
      case 'match_not_found':
        return isEn
          ? err.matchId
            ? `Match ID ${err.matchId} was not found. Please check that the ID is correct.`
            : 'Match was not found. Please check that the Match ID is correct.'
          : err.matchId
            ? `Match ID: ${err.matchId} が見つかりませんでした。IDに間違いがないかご確認ください。`
            : '試合が見つかりませんでした。Match ID に間違いがないかご確認ください。';
      case 'match_stats_missing':
        return isEn
          ? 'Player stats were not found for this match.'
          : 'この試合のプレイヤー統計データが見つかりませんでした。';
      case 'account_matches_empty':
        return isEn
          ? 'No match history was found for this account (the profile may be private or the ID may be incorrect).'
          : '取得できた試合履歴が0件でした（プロフィール非公開またはID相違の可能性があります）。';
      case 'network_error':
        return isEn
          ? 'Could not connect to the Deadlock API. Check your internet connection or try again shortly.'
          : 'Deadlock API に接続できませんでした。インターネット接続や API の障害状況を確認して、時間をおいて再試行してください。';
      case 'timeout':
        return isEn
          ? 'The request to the Deadlock API timed out. Please try again shortly.'
          : 'Deadlock API からの応答がタイムアウトしました。時間をおいて再試行してください。';
      case 'rate_limited': {
        const wait = formatRetryWait(err.retryAfterSec, isEn);
        if (err.matchId && (err.quotaPeriodSec ?? 0) >= STEAM_QUOTA_PERIOD_SEC) {
          return isEn
            ? `The Deadlock API has no saved data for Match ID ${err.matchId} yet, and its hourly limit for fetching new matches from Steam has been reached (HTTP 429). Check the ID, then try again in ${wait}.`
            : `Match ID: ${err.matchId} の詳細は Deadlock API にまだ保存されておらず、Steam から新しく取り寄せる回数も上限（1時間ごと）に達しています（HTTP 429）。IDを確認のうえ、${wait}おいて再試行してください。`;
        }
        return isEn
          ? `The Deadlock API is temporarily rate-limiting requests (HTTP 429). Please wait ${wait} and try again.`
          : `Deadlock API のアクセス制限（HTTP 429）に達しました。${wait}おいて再試行してください。`;
      }
      case 'server_error':
        return isEn
          ? err.status
            ? `The Deadlock API returned a server error (HTTP ${err.status}). Please try again later.`
            : 'The Deadlock API returned an invalid response. Please try again later.'
          : err.status
            ? `Deadlock API 側でサーバーエラーが発生しました（HTTP ${err.status}）。時間をおいて再試行してください。`
            : 'Deadlock API から正しい応答を受け取れませんでした。時間をおいて再試行してください。';
      case 'http_error':
        return isEn
          ? err.status
            ? `The Deadlock API returned an error (HTTP ${err.status}).`
            : 'The Deadlock API returned an unexpected HTTP error.'
          : err.status
            ? `Deadlock API からエラー応答を受け取りました（HTTP ${err.status}）。`
            : 'Deadlock API からエラー応答を受け取りました。';
    }
  }

  if (err instanceof TypeError) {
    return isEn
      ? 'Could not connect to the Deadlock API. Check your internet connection or try again shortly.'
      : 'Deadlock API に接続できませんでした。インターネット接続や API の障害状況を確認して、時間をおいて再試行してください。';
  }

  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return isEn
        ? 'The request to the Deadlock API timed out. Please try again shortly.'
        : 'Deadlock API からの応答がタイムアウトしました。時間をおいて再試行してください。';
    }
    if (/failed to fetch|networkerror|load failed/i.test(err.message)) {
      return isEn
        ? 'Could not connect to the Deadlock API. Check your internet connection or try again shortly.'
        : 'Deadlock API に接続できませんでした。インターネット接続や API の障害状況を確認して、時間をおいて再試行してください。';
    }
    const trimmed = err.message.trim();
    if (trimmed) {
      if (isEn && JAPANESE_CHAR_RE.test(trimmed)) {
        return 'An unexpected error occurred while contacting the API.';
      }
      return trimmed;
    }
  }

  return isEn
    ? 'An unexpected error occurred while contacting the API.'
    : 'APIとの通信中に不明なエラーが発生しました。';
}

function classifyHttpStatusError(res: Response): DeadlockApiError {
  const { status } = res;
  if (status === 429) {
    return new DeadlockApiError('rate_limited', `HTTP ${status}`, {
      status,
      retryAfterSec: parsePositiveHeader(res, 'retry-after'),
      quotaPeriodSec: parsePositiveHeader(res, 'ratelimit-period'),
    });
  }
  if (status >= 500) {
    return new DeadlockApiError('server_error', `HTTP ${status}`, { status });
  }
  return new DeadlockApiError('http_error', `HTTP ${status}`, { status });
}

function parsePositiveHeader(res: Response, name: string): number | undefined {
  const value = Number(res.headers.get(name));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** これ以下の待ち時間なら、画面にエラーを出さず 1 回だけ自動で取り直す */
const AUTO_RETRY_MAX_WAIT_SEC = 10;

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 15000,
  options?: { acceptRateLimitedArray?: boolean }
): Promise<T> {
  try {
    return await fetchJsonOnce<T>(url, timeoutMs, options);
  } catch (err) {
    const waitSec = err instanceof DeadlockApiError && err.code === 'rate_limited' ? err.retryAfterSec : undefined;
    if (!waitSec || waitSec > AUTO_RETRY_MAX_WAIT_SEC) throw err;
    await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
    return fetchJsonOnce<T>(url, timeoutMs, options);
  }
}

async function fetchJsonOnce<T>(
  url: string,
  timeoutMs: number,
  options?: { acceptRateLimitedArray?: boolean }
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      if (res.status === 429 && options?.acceptRateLimitedArray) {
        const body: unknown = await res.json().catch(() => null);
        if (Array.isArray(body)) return body as T;
      }
      throw classifyHttpStatusError(res);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DeadlockApiError) {
      throw err;
    }
    if (timedOut || (err as Error)?.name === 'AbortError') {
      throw new DeadlockApiError('timeout', 'Request timed out', { cause: err });
    }
    if (err instanceof SyntaxError) {
      throw new DeadlockApiError('server_error', 'Invalid API response', { cause: err });
    }
    throw new DeadlockApiError('network_error', 'Could not reach the Deadlock API', { cause: err });
  } finally {
    clearTimeout(timer);
  }
}

/** Steam 側の枠切れでは、match-history は 429 のまま保存済みの履歴を本文で返す */
const HISTORY_FETCH_OPTIONS = { acceptRateLimitedArray: true };

async function fetchFirstAvailableDetailed<T>(
  urls: string[],
  timeoutMs = 15000
): Promise<{ data: T | null; errors: DeadlockApiError[] }> {
  const errors: DeadlockApiError[] = [];
  for (const url of urls) {
    try {
      const data = await fetchJsonWithTimeout<T>(url, timeoutMs);
      if (data) return { data, errors };
    } catch (err) {
      const apiErr =
        err instanceof DeadlockApiError
          ? err
          : new DeadlockApiError('network_error', 'Could not reach the Deadlock API', { cause: err });
      errors.push(apiErr);
      if (
        apiErr.code === 'network_error' ||
        apiErr.code === 'timeout' ||
        apiErr.code === 'rate_limited'
      ) {
        break;
      }
    }
  }
  return { data: null, errors };
}

async function fetchFirstAvailable<T>(urls: string[], timeoutMs = 15000): Promise<T | null> {
  const { data } = await fetchFirstAvailableDetailed<T>(urls, timeoutMs);
  return data;
}

interface RawHeroAsset {
  id: number;
  name?: string;
  class_name?: string;
  player_selectable?: boolean;
  disabled?: boolean;
  in_development?: boolean;
  needs_testing?: boolean;
  limited_testing?: boolean;
  images?: {
    icon_image_small_webp?: string;
    icon_image_small?: string;
    icon_hero_card_webp?: string;
    icon_hero_card?: string;
    minimap_image_webp?: string;
    minimap_image?: string;
  };
}

export async function syncHeroDictionaryFromApi(
  currentCache: Record<number, string>,
  currentImageCache: Record<number, string> = {},
  currentCardImageCache: Record<number, string> = {}
): Promise<{
  map: Record<number, string>;
  imageMap: Record<number, string>;
  cardImageMap: Record<number, string>;
  playableIds: number[];
  synced: boolean;
}> {
  const [jaList, enList] = await Promise.all([
    fetchFirstAvailable<RawHeroAsset[]>([
      `${API_BASE}/v1/assets/heroes?language=japanese`,
      `${LEGACY_ASSETS_BASE}/v2/heroes?language=japanese`,
    ]),
    fetchFirstAvailable<RawHeroAsset[]>([
      `${API_BASE}/v1/assets/heroes?language=english`,
      `${LEGACY_ASSETS_BASE}/v2/heroes?language=english`,
      `${API_BASE}/v1/assets/heroes`,
    ]),
  ]);

  const hasData = (Array.isArray(jaList) && jaList.length > 0) || (Array.isArray(enList) && enList.length > 0);
  if (!hasData) {
    return {
      map: { ...BUILTIN_HERO_ID_MAP, ...currentCache },
      imageMap: { ...currentImageCache },
      cardImageMap: { ...currentCardImageCache },
      playableIds: [],
      synced: false,
    };
  }

  const byId: Record<
    number,
    {
      ja?: string;
      en?: string;
      img?: string;
      cardImg?: string;
      hasSelectableFlag?: boolean;
      playerSelectable?: boolean;
      blocked?: boolean;
    }
  > = {};
  const extractHeroImg = (h: RawHeroAsset): string | undefined =>
    h.images?.icon_image_small_webp ||
    h.images?.icon_image_small ||
    h.images?.minimap_image_webp ||
    h.images?.icon_hero_card_webp ||
    h.images?.icon_hero_card ||
    undefined;

  const extractHeroCardImg = (h: RawHeroAsset): string | undefined =>
    h.images?.icon_hero_card_webp ||
    h.images?.icon_hero_card ||
    h.images?.icon_image_small_webp ||
    h.images?.icon_image_small ||
    undefined;

  const mergeFlags = (id: number, h: RawHeroAsset) => {
    const prev = byId[id] || {};
    const hasSelectableFlag = prev.hasSelectableFlag || typeof h.player_selectable === 'boolean';
    const playerSelectable =
      typeof h.player_selectable === 'boolean'
        ? prev.playerSelectable === false
          ? false
          : h.player_selectable
        : prev.playerSelectable;
    const blocked = Boolean(
      prev.blocked ||
        h.disabled === true ||
        h.in_development === true ||
        h.needs_testing === true ||
        h.limited_testing === true
    );
    return { hasSelectableFlag, playerSelectable, blocked };
  };

  (enList || []).forEach((h) => {
    const id = Number(h.id);
    if (!Number.isNaN(id) && id > 0) {
      byId[id] = {
        ...(byId[id] || {}),
        ...mergeFlags(id, h),
        en: (h.name || prettifyClassName(h.class_name) || '').trim(),
        img: extractHeroImg(h) || byId[id]?.img,
        cardImg: extractHeroCardImg(h) || byId[id]?.cardImg,
      };
    }
  });
  (jaList || []).forEach((h) => {
    const id = Number(h.id);
    if (!Number.isNaN(id) && id > 0) {
      byId[id] = {
        ...(byId[id] || {}),
        ...mergeFlags(id, h),
        ja: (h.name || prettifyClassName(h.class_name) || '').trim(),
        img: extractHeroImg(h) || byId[id]?.img,
        cardImg: extractHeroCardImg(h) || byId[id]?.cardImg,
      };
    }
  });

  const freshMap: Record<number, string> = {};
  const freshImageMap: Record<number, string> = { ...currentImageCache };
  const freshCardImageMap: Record<number, string> = { ...currentCardImageCache };
  const playableIds: number[] = [];
  for (const [idStr, info] of Object.entries(byId)) {
    const idNum = Number(idStr);
    const formatted = formatBilingualHeroName(info.ja, info.en);
    if (formatted) freshMap[idNum] = formatted;
    if (info.img) freshImageMap[idNum] = info.img;
    if (info.cardImg) freshCardImageMap[idNum] = info.cardImg;
    if (info.hasSelectableFlag && info.playerSelectable === true && !info.blocked) {
      playableIds.push(idNum);
    }
  }

  return {
    map: { ...BUILTIN_HERO_ID_MAP, ...currentCache, ...freshMap },
    imageMap: freshImageMap,
    cardImageMap: freshCardImageMap,
    playableIds,
    synced: true,
  };
}

export function getBadgeParamsForRankFilter(rankFilter: RankTierFilterKey): {
  minBadge?: number;
  maxBadge?: number;
} {
  switch (rankFilter) {
    case 'low_mid':
      return { minBadge: 10, maxBadge: 69 }; // Initiate .. Ritualist
    case 'oracle_plus':
      return { minBadge: 80 }; // Oracle+
    case 'phantom_plus':
      return { minBadge: 90 }; // Phantom+
    case 'eternus_asc':
      return { minBadge: 100 }; // Ascendant .. Eternus
    default:
      return {};
  }
}

export async function syncHeroStatsFromApi(
  currentCache: Record<number, HeroCommunityBenchmark> = {},
  rankFilter: RankTierFilterKey = 'all'
): Promise<{ map: Record<number, HeroCommunityBenchmark>; synced: boolean }> {
  try {
    const { minBadge, maxBadge } = getBadgeParamsForRankFilter(rankFilter);
    const params = new URLSearchParams();
    if (minBadge !== undefined) params.set('min_average_badge', String(minBadge));
    if (maxBadge !== undefined) params.set('max_average_badge', String(maxBadge));
    const qs = params.toString();
    const url = `${API_BASE}/v1/analytics/hero-stats${qs ? `?${qs}` : ''}`;

    const rows = await fetchJsonWithTimeout<RawHeroStatApiRow[]>(url, 12000);
    if (!Array.isArray(rows) || rows.length === 0) {
      return {
        map: rankFilter === 'all' ? { ...BUILTIN_HERO_BENCHMARKS_BY_ID, ...currentCache } : {},
        synced: false,
      };
    }

    const nextMap: Record<number, HeroCommunityBenchmark> =
      rankFilter === 'all' ? { ...BUILTIN_HERO_BENCHMARKS_BY_ID, ...currentCache } : {};
    let parsedCount = 0;

    for (const row of rows) {
      const parsed = parseRawHeroStatToBenchmark(row, true);
      if (parsed) {
        nextMap[parsed.heroId] = parsed;
        parsedCount += 1;
      }
    }

    return {
      map: nextMap,
      synced: parsedCount > 0,
    };
  } catch {
    return {
      map: rankFilter === 'all' ? { ...BUILTIN_HERO_BENCHMARKS_BY_ID, ...currentCache } : {},
      synced: false,
    };
  }
}

interface RawItemStatApiRow {
  item_id: number;
  wins?: number;
  losses?: number;
  matches?: number;
  avg_buy_time_s?: number;
  sold?: number;
}

export async function fetchHeroPopularItemsFromApi(params: {
  heroId: number;
  rankFilter: RankTierFilterKey;
  itemMap: Record<string, ItemDictionaryEntry>;
  heroTotalMatches?: number;
}): Promise<HeroMetaPopularItem[]> {
  const { heroId, rankFilter, itemMap, heroTotalMatches } = params;
  if (!heroId || heroId <= 0) return [];
  try {
    const { minBadge, maxBadge } = getBadgeParamsForRankFilter(rankFilter);
    const qs = new URLSearchParams({ hero_id: String(heroId) });
    if (minBadge !== undefined) qs.set('min_average_badge', String(minBadge));
    if (maxBadge !== undefined) qs.set('max_average_badge', String(maxBadge));

    const rows = await fetchJsonWithTimeout<RawItemStatApiRow[]>(
      `${API_BASE}/v1/analytics/item-stats?${qs.toString()}`,
      12000
    );
    if (!Array.isArray(rows) || rows.length === 0) return [];

    const maxMatches = rows.reduce((mx, r) => Math.max(mx, Number(r?.matches || 0)), 0);
    const baseTotal = heroTotalMatches && heroTotalMatches > maxMatches ? heroTotalMatches : maxMatches;

    const list: HeroMetaPopularItem[] = [];
    for (const row of rows) {
      const itemId = Number(row?.item_id);
      const matches = Number(row?.matches || 0);
      if (!itemId || matches <= 0) continue;
      const dict = lookupItemInCache(itemId, itemMap);
      if (!dict || !dict.isUpgrade || dict.isBroker) continue;

      const wins = Number(row?.wins || 0);
      const winRatePct = Number(((wins / matches) * 100).toFixed(1));
      const pickRatePct = baseTotal > 0 ? Number(Math.min(100, (matches / baseTotal) * 100).toFixed(1)) : null;
      const tier =
        dict.tier ||
        (dict.cost >= 6400 ? 4 : dict.cost >= 3200 ? 3 : dict.cost >= 1600 ? 2 : 1);
      const slot =
        dict.slot === 'weapon' || dict.slot === 'vitality' || dict.slot === 'spirit'
          ? dict.slot
          : 'other';

      list.push({
        itemId,
        name: dict.name,
        slot,
        tier,
        cost: dict.cost || 0,
        winRatePct,
        pickRatePct,
        avgBuyTimeS: Math.round(Number(row?.avg_buy_time_s || 0)),
        matches,
        imageUrl: dict.imageUrl,
      });
    }

    // Prioritize meaningful mid/late shop items (Tier 2..4) with solid pick + winrate
    return list
      .filter((it) => it.tier >= 2 && (it.pickRatePct === null || it.pickRatePct >= 4))
      .sort((a, b) => {
        const scoreA = (a.pickRatePct || 0) * 0.65 + (a.winRatePct - 48) * 1.5;
        const scoreB = (b.pickRatePct || 0) * 0.65 + (b.winRatePct - 48) * 1.5;
        return scoreB - scoreA;
      })
      .slice(0, 12);
  } catch {
    return [];
  }
}

export async function fetchHeroItemStatsFromApi(params: {
  heroId: number;
  itemMap: Record<string, ItemDictionaryEntry>;
  heroTotalMatches?: number;
}): Promise<HeroItemStatsSnapshot | null> {
  const { heroId, itemMap, heroTotalMatches } = params;
  if (!heroId || heroId <= 0) return null;

  try {
    const rows = await fetchJsonWithTimeout<RawItemStatApiRow[]>(
      `${API_BASE}/v1/analytics/item-stats?hero_id=${heroId}`,
      12000
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const maxItemMatches = rows.reduce((mx, r) => Math.max(mx, Number(r?.matches || 0)), 0);
    const totalBase =
      heroTotalMatches && heroTotalMatches > maxItemMatches ? heroTotalMatches : maxItemMatches;

    const byItemId: Record<number, HeroItemStatEntry> = {};
    const tierAccum: Record<number, { wins: number; matches: number }> = {
      1: { wins: 0, matches: 0 },
      2: { wins: 0, matches: 0 },
      3: { wins: 0, matches: 0 },
      4: { wins: 0, matches: 0 },
    };

    for (const row of rows) {
      const itemId = Number(row?.item_id);
      const matches = Number(row?.matches || 0);
      if (!itemId || matches <= 0) continue;

      const wins = Number(row?.wins || 0);
      const losses = Number(row?.losses || Math.max(0, matches - wins));
      const winRatePct = Number(((wins / matches) * 100).toFixed(1));
      const pickRatePct = totalBase > 0 ? Number(Math.min(100, (matches / totalBase) * 100).toFixed(1)) : null;
      const avgBuyTimeS = Math.round(Number(row?.avg_buy_time_s || 0));
      const soldRatePct = Math.round((Number(row?.sold || 0) / matches) * 100);

      const entry: HeroItemStatEntry = {
        itemId,
        matches,
        wins,
        losses,
        winRatePct,
        pickRatePct,
        avgBuyTimeS,
        soldRatePct,
      };
      byItemId[itemId] = entry;

      const dictEntry = lookupItemInCache(itemId, itemMap);
      const tier =
        dictEntry?.tier ||
        (dictEntry?.cost
          ? dictEntry.cost >= 6400
            ? 4
            : dictEntry.cost >= 3200
              ? 3
              : dictEntry.cost >= 1600
                ? 2
                : 1
          : 0);
      if (tier >= 1 && tier <= 4 && matches >= 500) {
        tierAccum[tier].wins += wins;
        tierAccum[tier].matches += matches;
      }
    }

    const tierAvgWinRatePct: Record<number, number> = {};
    for (const t of [1, 2, 3, 4]) {
      if (tierAccum[t].matches > 0) {
        tierAvgWinRatePct[t] = Number(((tierAccum[t].wins / tierAccum[t].matches) * 100).toFixed(1));
      } else {
        tierAvgWinRatePct[t] = t === 4 ? 56.0 : t === 3 ? 49.5 : t === 2 ? 48.0 : 47.0;
      }
    }

    return {
      heroId,
      totalHeroMatches: totalBase,
      byItemId,
      tierAvgWinRatePct,
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

interface RawItemTooltipSection {
  section_type?: string;
  section_attributes?: {
    loc_string?: string;
    properties?: string[];
    elevated_properties?: string[];
    important_properties?: string[];
  }[];
}

interface RawItemAsset {
  id: number;
  name?: string;
  class_name?: string;
  type?: string;
  disabled?: boolean;
  shopable?: boolean;
  item_slot_type?: string;
  slot_type?: string;
  item_tier?: number;
  cost?: number;
  is_active_item?: boolean;
  activation?: string;
  image?: string;
  image_webp?: string;
  shop_image?: string;
  shop_image_webp?: string;
  description?: {
    desc?: string;
  };
  properties?: Record<string, RawItemPropertyLike>;
  tooltip_sections?: RawItemTooltipSection[];
  component_items?: string[];
}

export async function syncItemDictionaryFromApi(
  currentCache: Record<string, ItemDictionaryEntry>
): Promise<{ map: Record<string, ItemDictionaryEntry>; synced: boolean; note: string }> {
  const [jaUpgrades, enUpgrades] = await Promise.all([
    fetchFirstAvailable<RawItemAsset[]>([
      `${API_BASE}/v1/assets/items/by-type/upgrade?language=japanese`,
      `${LEGACY_ASSETS_BASE}/v2/items/by-type/upgrade?language=japanese`,
    ]),
    fetchFirstAvailable<RawItemAsset[]>([
      `${API_BASE}/v1/assets/items/by-type/upgrade?language=english`,
      `${LEGACY_ASSETS_BASE}/v2/items/by-type/upgrade?language=english`,
      `${API_BASE}/v1/assets/items/by-type/upgrade`,
    ]),
  ]);

  const nextMap: Record<string, ItemDictionaryEntry> = { ...currentCache };
  const enById = new Map<number, RawItemAsset>();
  for (const item of enUpgrades || []) {
    if (item && item.id !== undefined) enById.set(Number(item.id), item);
  }

  const jaById = new Map<number, RawItemAsset>();
  for (const item of jaUpgrades || []) {
    if (item && item.id !== undefined) jaById.set(Number(item.id), item);
  }

  const allIds = new Set<number>([...enById.keys(), ...jaById.keys()]);
  let loaded = 0;

  for (const id of allIds) {
    const ja = jaById.get(id);
    const en = enById.get(id);
    const className = ja?.class_name || en?.class_name || '';
    const rawSlot = String(ja?.item_slot_type || en?.item_slot_type || ja?.slot_type || en?.slot_type || '').toLowerCase();

    const imageUrlRaw =
      ja?.shop_image_webp ||
      en?.shop_image_webp ||
      ja?.image_webp ||
      en?.image_webp ||
      ja?.shop_image ||
      en?.shop_image ||
      ja?.image ||
      en?.image ||
      undefined;

    const isBroker = isBrokerHolidayItem({ id, className, imageUrl: imageUrlRaw });
    const brokerMeta = isBroker ? lookupBrokerHolidayItem({ id, className }) : null;

    const enRawName = (en?.name || '').trim();
    const enDisplay =
      enRawName && !isRawClassName(enRawName)
        ? enRawName
        : brokerMeta?.enName || prettifyClassName(en?.class_name || ja?.class_name);

    const jaRawName = (ja?.name || '').trim();
    const jaValid = jaRawName && !isRawClassName(jaRawName);
    const resolvedJa = jaValid ? jaRawName : brokerMeta?.jaName || '';

    let displayName = '';
    if (resolvedJa && enDisplay && resolvedJa.toLowerCase() !== enDisplay.toLowerCase()) {
      displayName = `${resolvedJa} (${enDisplay})`;
    } else if (resolvedJa) {
      displayName = resolvedJa;
    } else {
      displayName = enDisplay || prettifyClassName(className);
    }

    if (!displayName) continue;

    const rawCost = isBroker ? 0 : Number(ja?.cost ?? en?.cost ?? 0);
    const rawTier =
      Number(ja?.item_tier ?? en?.item_tier ?? 0) ||
      brokerMeta?.tier ||
      (rawCost >= 6400 ? 4 : rawCost >= 3200 ? 3 : rawCost >= 1600 ? 2 : rawCost >= 800 ? 1 : 0);
    const rawActive = Boolean(
      ja?.is_active_item ??
        en?.is_active_item ??
        brokerMeta?.isActive ??
        ((ja?.activation || en?.activation || '').toLowerCase() !== '' &&
          (ja?.activation || en?.activation || '').toLowerCase() !== 'passive')
    );

    const imageUrl = imageUrlRaw || (brokerMeta ? getBrokerImageUrl(brokerMeta) : undefined);

    const rawDisabled = Boolean(ja?.disabled ?? en?.disabled ?? false);
    const rawShopable = (ja?.shopable ?? en?.shopable) !== false;

    const entry: ItemDictionaryEntry = {
      name: displayName,
      enName: enDisplay || undefined,
      className,
      type: 'upgrade',
      slot: rawSlot || brokerMeta?.slot || '',
      tier: rawTier || undefined,
      cost: rawCost,
      isUpgrade: true,
      isActive: rawActive,
      imageUrl,
      disabled: rawDisabled || undefined,
      shopable: rawShopable,
      isBroker: isBroker || undefined,
    };

    nextMap[String(id)] = entry;
    nextMap[String(id >>> 0)] = entry;
    loaded += 1;
  }

  if (loaded > 0) {
    return {
      map: nextMap,
      synced: true,
      note: `アイテム辞書同期済み (${loaded}種のショップアイテム / 日英対応)`,
    };
  }

  const existingCount = Object.keys(currentCache).length;
  return {
    map: nextMap,
    synced: existingCount > 0,
    note:
      existingCount > 0
        ? `キャッシュ済みアイテム辞書 (${existingCount}件) を使用中`
        : 'アイテム辞書を取得できませんでした（再同期ボタンをお試しください）',
  };
}

export async function resolveMissingItemIdsFromApi(
  ids: (number | string)[],
  itemMapCache: Record<string, ItemDictionaryEntry>
): Promise<Record<string, ItemDictionaryEntry>> {
  const uniqueIds = [...new Set(ids.map((id) => String(Number(id))))].filter(
    (id) => id !== 'NaN' && id !== '0' && !lookupItemInCache(id, itemMapCache)
  );
  if (uniqueIds.length === 0) return itemMapCache;

  const updated = { ...itemMapCache };
  const targets = uniqueIds.slice(0, 40);

  for (let i = 0; i < targets.length; i += 4) {
    const batch = targets.slice(i, i + 4);
    await Promise.all(
      batch.map(async (id) => {
        const [ja, en] = await Promise.all([
          fetchFirstAvailable<RawItemAsset>(
            [`${API_BASE}/v1/assets/items/${id}?language=japanese`, `${LEGACY_ASSETS_BASE}/v2/items/${id}?language=japanese`],
            8000
          ),
          fetchFirstAvailable<RawItemAsset>(
            [`${API_BASE}/v1/assets/items/${id}?language=english`, `${LEGACY_ASSETS_BASE}/v2/items/${id}?language=english`],
            8000
          ),
        ]);
        const src = ja || en;
        if (!src) return;
        const rawType = String(src.type || '').toLowerCase();
        const rawSlot = String(src.item_slot_type || src.slot_type || '').toLowerCase();
        const isUpgrade = rawType === 'upgrade';
        const imageUrlRaw =
          ja?.shop_image_webp ||
          en?.shop_image_webp ||
          ja?.image_webp ||
          en?.image_webp ||
          ja?.shop_image ||
          en?.shop_image ||
          ja?.image ||
          en?.image ||
          undefined;
        const isBroker = isBrokerHolidayItem({
          id,
          className: src.class_name,
          imageUrl: imageUrlRaw,
        });
        const brokerMeta = isBroker
          ? lookupBrokerHolidayItem({ id, className: src.class_name })
          : null;
        const enName =
          (en?.name && !isRawClassName(en.name)
            ? en.name
            : brokerMeta?.enName || prettifyClassName(src.class_name)) || '';
        const jaName =
          ja?.name && !isRawClassName(ja.name) ? ja.name : brokerMeta?.jaName || '';
        const name = jaName && enName && jaName.toLowerCase() !== enName.toLowerCase()
          ? `${jaName} (${enName})`
          : jaName || enName;
        if (!name) return;

        const rawCost = isBroker ? 0 : Number(src.cost || 0);
        const rawTier =
          Number(src.item_tier || 0) ||
          brokerMeta?.tier ||
          (rawCost >= 6400 ? 4 : rawCost >= 3200 ? 3 : rawCost >= 1600 ? 2 : rawCost >= 800 ? 1 : 0);
        const rawActive = Boolean(
          src.is_active_item ??
            brokerMeta?.isActive ??
            ((src.activation || '').toLowerCase() !== '' &&
              (src.activation || '').toLowerCase() !== 'passive')
        );

        const imageUrl = imageUrlRaw || (brokerMeta ? getBrokerImageUrl(brokerMeta) : undefined);

        const entry: ItemDictionaryEntry = {
          name,
          enName: enName || undefined,
          className: src.class_name || '',
          type: rawType,
          slot: rawSlot || brokerMeta?.slot || '',
          tier: rawTier || undefined,
          cost: rawCost,
          isUpgrade,
          isActive: rawActive,
          imageUrl,
          isBroker: isBroker || undefined,
        };
        updated[id] = entry;
        updated[String(Number(id) >>> 0)] = entry;
      })
    );
  }

  return updated;
}

interface MatchHistoryRow {
  account_id?: number;
  match_id?: number;
  hero_id?: number;
  hero_name?: string;
  start_time?: number | string;
  match_duration_s?: number;
  player_kills?: number;
  kills?: number;
  player_deaths?: number;
  deaths?: number;
  player_assists?: number;
  assists?: number;
  net_worth?: number;
  souls?: number;
  last_hits?: number;
  denies?: number;
  player_team?: number;
  match_result?: number;
  player_match_outcome?: number;
  items?: RawItemEntry[];
}

interface MatchMetadataPayload {
  match_info?: {
    duration_s?: number;
    winning_team?: number;
    start_time?: number | string;
    players?: Record<string, unknown>[];
    objectives?: Record<string, unknown>[];
    mid_boss?: Record<string, unknown>[];
    damage_matrix?: unknown;
    game_mode?: number;
    match_paths?: unknown;
  };
  duration_s?: number;
  winning_team?: number;
  start_time?: number | string;
  players?: Record<string, unknown>[];
  objectives?: Record<string, unknown>[];
  mid_boss?: Record<string, unknown>[];
  damage_matrix?: unknown;
  game_mode?: number;
  match_paths?: unknown;
}

/** Crates and statues in `gold_sources` */
const BREAKABLE_GOLD_SOURCE = 12;

function mapSnapshotsFromPlayerStats(rawStatsArr: Record<string, unknown>[]): MatchTimeSnapshot[] {
  return rawStatsArr
    .filter((s) => s && typeof s.time_stamp_s === 'number')
    .map((s) => {
      const optNum = (val: unknown): number | undefined =>
        typeof val === 'number' && Number.isFinite(val) ? val : undefined;
      return {
        timeStampS: Number(s.time_stamp_s || 0),
        netWorth: Number(s.net_worth || 0),
        kills: Number(s.kills || 0),
        deaths: Number(s.deaths || 0),
        assists: Number(s.assists || 0),
        creepKills: Number(s.creep_kills || 0),
        denies: Number(s.denies || 0),
        playerDamage: Number(s.player_damage || 0),
        bossDamage: Number(s.boss_damage || 0),
        neutralKills: optNum(s.neutral_kills),
        goldLaneCreep: optNum(s.gold_lane_creep),
        goldLaneCreepOrbs: optNum(s.gold_lane_creep_orbs),
        goldNeutralCreep: optNum(s.gold_neutral_creep),
        goldNeutralCreepOrbs: optNum(s.gold_neutral_creep_orbs),
        goldPlayer: optNum(s.gold_player),
        goldDenied: optNum(s.gold_denied),
        goldTreasure: optNum(s.gold_treasure),
        goldDeathLoss: optNum(s.gold_death_loss),
        goldBreakable: Array.isArray(s.gold_sources)
          ? optNum(s.gold_sources.find((g) => g?.source === BREAKABLE_GOLD_SOURCE)?.gold)
          : undefined,
      };
    });
}

function extractLaneFirstGuardianFallSec(
  objectives: Record<string, unknown>[] | undefined,
  assignedLane: number | null
): number | null {
  if (!Array.isArray(objectives) || objectives.length === 0) return null;
  const laneToObjectiveId: Record<number, number> = {
    1: 1,
    4: 3,
    6: 4,
  };
  const targetObjId = assignedLane ? laneToObjectiveId[assignedLane] : undefined;
  if (targetObjId) {
    const laneFalls = objectives
      .filter((o) => Number(o?.team_objective_id) === targetObjId && Number(o?.destroyed_time_s) > 0)
      .map((o) => Number(o.destroyed_time_s));
    if (laneFalls.length > 0) {
      return Math.min(...laneFalls);
    }
  }
  const anyGuardianFalls = objectives
    .filter((o) => {
      const id = Number(o?.team_objective_id);
      const t = Number(o?.destroyed_time_s);
      return id >= 1 && id <= 4 && t > 0 && t <= 1200;
    })
    .map((o) => Number(o.destroyed_time_s));
  return anyGuardianFalls.length > 0 ? Math.min(...anyGuardianFalls) : null;
}

function buildRosterRecordsFromMetadataInfo(params: {
  matchId: string;
  info: MatchMetadataPayload['match_info'] | MatchMetadataPayload;
  heroMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  profileMap?: Record<string, string>;
  orderIndex: number;
}): MatchRecord[] {
  const { matchId, info, heroMap, itemMap, profileMap = {}, orderIndex } = params;
  const players = info?.players || [];
  if (players.length === 0) return [];

  const durationSec = Math.max(60, Number(info?.duration_s || 1800));
  const matchTs = parseStartTimeMs(info?.start_time, 0);
  const formattedDate = new Date(matchTs).toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const objectiveEvents = extractObjectiveEvents(info?.objectives, info?.mid_boss);
  const damageTaken = extractDamageTaken(info?.damage_matrix, players);

  return players.map((p, idx) => {
    const resolvedPlayerAccountId = p.account_id ? String(p.account_id) : `player-${idx + 1}`;
    const personaName = profileMap[resolvedPlayerAccountId] || null;
    const rawList = (p.items as RawItemEntry[] | undefined) || [];
    const heroId = (p.hero_id as number | undefined) ?? null;
    const resolvedHero = resolveHeroName(
      { heroId, heroName: heroId ? null : (p.hero_name as string | undefined) },
      heroMap
    );
    const isWin = determineMatchWin(p, info?.winning_team);
    const rawTeamNum = Number(p.team ?? p.player_team);
    const teamVal: 0 | 1 | null = rawTeamNum === 0 || rawTeamNum === 1 ? rawTeamNum : null;
    const combatStats = extractPlayerCombatStats(p);
    const extractedItems = extractPurchasedItems(rawList, itemMap);

    const rawStatsArr = Array.isArray(p.stats) ? (p.stats as Record<string, unknown>[]) : [];
    const timelineSnapshots = mapSnapshotsFromPlayerStats(rawStatsArr);
    const assignedLaneNum = Number(p.assigned_lane);
    const assignedLane = Number.isFinite(assignedLaneNum) && assignedLaneNum > 0 ? assignedLaneNum : null;
    const firstGuardianFallSec = extractLaneFirstGuardianFallSec(info?.objectives, assignedLane);
    const objectiveFields = extractObjectiveFieldsFromMetadata(info?.objectives, info?.mid_boss, teamVal);

    return {
      ...(objectiveFields || {}),
      source: 'api' as const,
      id: `api-${resolvedPlayerAccountId}-${matchId}`,
      matchId: String(matchId),
      accountId: resolvedPlayerAccountId,
      personaName,
      team: teamVal,
      assignedLane,
      firstGuardianFallSec,
      timelineSnapshots: timelineSnapshots.length > 0 ? timelineSnapshots : undefined,
      deathEvents: extractDeathEvents(p, players, info),
      mapTurned: normTeam(p.team ?? p.player_team) === 1,
      objectiveEvents,
      damageFrom: damageTaken.get(Number(p.player_slot)),
      orderIndex,
      timestamp: matchTs,
      heroId,
      hero: resolvedHero,
      result: isWin ? 'Win' : 'Loss',
      durationSec,
      duration: Number((durationSec / 60).toFixed(2)),
      kills: Number(p.kills ?? 0),
      deaths: Number(p.deaths ?? 0),
      assists: Number(p.assists ?? 0),
      souls: Number(p.net_worth ?? 0),
      lastHits: Number(p.last_hits ?? 0),
      denies: Number(p.denies ?? 0),
      playerDamage: combatStats.playerDamage,
      objectiveDamage: combatStats.objectiveDamage,
      healing: combatStats.healing,
      damageMitigated: combatStats.damageMitigated,
      damageTaken: combatStats.damageTaken,
      items: extractedItems.length > 0 ? extractedItems : ['ビルド情報なし (API未収録)'],
      rawItemEntries: rawList,
      memo: `Match ID: ${matchId} (${personaName ? `${personaName} / ` : ''}Account: ${resolvedPlayerAccountId})`,
      date: formattedDate,
      rawSource: {
        matchId,
        playerAccountId: p.account_id,
        personaName,
        itemCount: extractedItems.length,
      },
    };
  });
}

export type SavedRosterLoader = (matchIds: string[]) => Promise<Record<string, MatchRecord[]>>;

export async function fetchAccountMatchesFromApi(params: {
  accountId: string;
  limit: number;
  heroMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  existingMatches: MatchRecord[];
  onProgress?: (msg: string) => void;
  /** 端末に保存済みの12人分の記録。ある試合は API に聞かない */
  loadSavedRosters?: SavedRosterLoader;
}): Promise<{
  accountId: string;
  matches: MatchRecord[];
  rostersByMatchId: Record<string, MatchRecord[]>;
  importedCount: number;
  totalAvailableCount: number;
  heroMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
}> {
  const { limit, existingMatches, onProgress } = params;
  const parsedAccount = normalizeSteamAccountId(params.accountId);
  if (!parsedAccount.valid) {
    throw new DeadlockApiError('invalid_account_id', 'Invalid Steam Account ID format.');
  }
  const canonicalAccountId = parsedAccount.accountId;
  let { heroMap, itemMap } = params;

  onProgress?.(`Steam ID (${canonicalAccountId}) の対戦履歴を取得中...`);
  let history: MatchHistoryRow[];
  try {
    history = await fetchJsonWithTimeout<MatchHistoryRow[]>(
      `${API_BASE}/v1/players/${canonicalAccountId}/match-history`,
      15000,
      HISTORY_FETCH_OPTIONS
    );
  } catch (err) {
    if (err instanceof DeadlockApiError && err.code === 'http_error' && err.status === 404) {
      throw new DeadlockApiError('account_matches_empty', 'No match history found.');
    }
    throw err;
  }

  if (!Array.isArray(history) || history.length === 0) {
    throw new DeadlockApiError('account_matches_empty', 'No match history found.');
  }

  // Prefer the canonical account_id returned by the API if present
  const resolvedAccountId = String(history.find((h) => h.account_id)?.account_id ?? canonicalAccountId);

  const sortedHistory = [...history].sort((a, b) => {
    const tA = parseStartTimeMs(a.start_time, 0);
    const tB = parseStartTimeMs(b.start_time, 0);
    if (tB !== tA) return tB - tA;
    return (Number(b.match_id) || 0) - (Number(a.match_id) || 0);
  });

  const slice = sortedHistory.slice(0, limit);
  const existingByMatchId = new Map<string, MatchRecord>();
  for (const m of existingMatches) {
    const mAcc = m.accountId ? String(m.accountId) : '';
    const sameAccount =
      mAcc === resolvedAccountId || (!mAcc && m.memo.includes(`Account: ${resolvedAccountId}`));
    if (m.matchId && sameAccount) {
      existingByMatchId.set(String(m.matchId), m);
    }
  }

  const savedRosters = params.loadSavedRosters
    ? await params.loadSavedRosters(slice.filter((m) => m.match_id).map((m) => String(m.match_id)))
    : {};
  const findSavedRecord = (m: MatchHistoryRow): MatchRecord | undefined =>
    savedRosters[String(m.match_id)]?.find((r) => r.accountId === String(m.account_id ?? resolvedAccountId));

  const metaResults: {
    m: MatchHistoryRow;
    idx: number;
    metaPlayer: Record<string, unknown> | null;
    metaInfo: MatchMetadataPayload['match_info'] | MatchMetadataPayload | null;
  }[] = new Array(slice.length);

  // Batch metadata requests (concurrency 4) to prevent 429 rate-limits while supporting up to 20 matches
  const batchSize = 4;
  for (let start = 0; start < slice.length; start += batchSize) {
    const end = Math.min(start + batchSize, slice.length);
    onProgress?.(`試合詳細・購入ビルドを取得中 (${end} / ${slice.length} 試合)...`);
    const chunk = slice.slice(start, end);
    const chunkRes = await Promise.all(
      chunk.map(async (m, offset) => {
        const idx = start + offset;
        let metaPlayer: Record<string, unknown> | null = null;
        let metaInfo: MatchMetadataPayload['match_info'] | MatchMetadataPayload | null = null;
        const targetPlayerId = String(m.account_id ?? resolvedAccountId);
        if (m.match_id && !findSavedRecord(m)) {
          try {
            // Steam からの取り寄せは 1 IP あたり 1 時間 2 回まで。最新の試合だけに使い、残りは保存済みの分だけ読む
            const query = idx === 0 ? '' : '?disable_steam=true';
            const meta = await fetchJsonWithTimeout<MatchMetadataPayload>(
              `${API_BASE}/v1/matches/${m.match_id}/metadata${query}`,
              12000
            );
            metaInfo = meta.match_info || meta;
            const players = metaInfo?.players || [];
            metaPlayer = players.find((p) => String(p.account_id) === targetPlayerId) || null;
          } catch {
            // graceful degradation to history summary if single metadata fails
          }
        }
        return { m, idx, metaPlayer, metaInfo };
      })
    );
    chunkRes.forEach((res) => {
      metaResults[res.idx] = res;
    });
  }

  // Resolve any item IDs across ALL roster players that weren't in the bulk dictionary (shop items only)
  const missingItemIds: (number | string)[] = [];
  for (const { m, metaPlayer, metaInfo } of metaResults) {
    const rosterPlayers = Array.isArray(metaInfo?.players) ? metaInfo.players : [];
    const itemArrays: RawItemEntry[][] =
      rosterPlayers.length > 0
        ? rosterPlayers.map((rp) => (rp?.items as RawItemEntry[] | undefined) || [])
        : [(metaPlayer?.items as RawItemEntry[] | undefined) || m.items || []];
    for (const rawItems of itemArrays) {
      for (const entry of rawItems) {
        if (entry && typeof entry === 'object' && entry.upgrade_id === 1) {
          const id = entry.item_id ?? entry.id;
          if (id && !lookupItemInCache(id, itemMap)) {
            missingItemIds.push(id);
          }
        }
      }
    }
  }

  // Fetch Steam persona names immediately for the newest matches (up to 36 unique IDs) so initial scoreboard is complete
  const initialProfileIds: string[] = [];
  for (const res of metaResults.slice(0, 3)) {
    const players = res?.metaInfo?.players || [];
    for (const pl of players) {
      if (pl?.account_id) initialProfileIds.push(String(pl.account_id));
    }
  }

  const [resolvedItemMap, initialProfileMap] = await Promise.all([
    missingItemIds.length > 0
      ? (() => {
          onProgress?.(`未登録アイテム (${missingItemIds.length}件) を照会中...`);
          return resolveMissingItemIdsFromApi(missingItemIds, itemMap);
        })()
      : Promise.resolve(itemMap),
    initialProfileIds.length > 0
      ? fetchSteamProfilesByIds(initialProfileIds)
      : Promise.resolve({} as Record<string, string>),
  ]);
  itemMap = resolvedItemMap;

  let baseOrder = existingMatches.reduce((max, item) => Math.max(max, item.orderIndex || 0), 1000);
  const rostersByMatchId: Record<string, MatchRecord[]> = {};

  const imported: MatchRecord[] = metaResults.map(({ m, idx, metaPlayer, metaInfo }) => {
    const durationSec = Math.max(60, Number(metaInfo?.duration_s ?? m.match_duration_s ?? 1800));
    const heroId = (metaPlayer?.hero_id as number | undefined) ?? m.hero_id ?? null;
    const resolvedHero = resolveHeroName(
      {
        heroId,
        heroName: heroId ? null : m.hero_name || null,
      },
      heroMap
    );

    const isWin =
      metaInfo && metaPlayer
        ? determineMatchWin(metaPlayer, metaInfo.winning_team)
        : determineMatchWin(m as unknown as Record<string, unknown>);

    const matchTs = parseStartTimeMs(metaInfo?.start_time ?? m.start_time, idx);
    const combatStats = extractPlayerCombatStats(metaPlayer, m as unknown as Record<string, unknown>);
    const rawItemEntries = (metaPlayer?.items as RawItemEntry[] | undefined) || m.items || [];
    const extractedItems = extractPurchasedItems(rawItemEntries, itemMap);

    const prev = m.match_id ? existingByMatchId.get(String(m.match_id)) : undefined;
    const defaultMemo = `Match ID: ${m.match_id || 'N/A'} (Account: ${resolvedAccountId} / API取得)`;
    const preservedMemo =
      prev && prev.memo && !prev.memo.startsWith('Match ID:') ? prev.memo : defaultMemo;

    baseOrder += 10;
    const rowOrderIndex = baseOrder + (slice.length - idx) * 10;

    const saved = findSavedRecord(m);
    if (saved) {
      rostersByMatchId[String(m.match_id)] = savedRosters[String(m.match_id)].map((r) => ({
        ...r,
        orderIndex: rowOrderIndex,
      }));
      return { ...saved, ...preserveUserObjectiveEdits(prev), orderIndex: rowOrderIndex, memo: preservedMemo };
    }

    if (m.match_id && metaInfo && Array.isArray(metaInfo.players) && metaInfo.players.length > 0) {
      const rosterList = buildRosterRecordsFromMetadataInfo({
        matchId: String(m.match_id),
        info: metaInfo,
        heroMap,
        itemMap,
        profileMap: initialProfileMap,
        orderIndex: rowOrderIndex,
      });
      if (rosterList.length > 0) {
        rostersByMatchId[String(m.match_id)] = rosterList;
      }
    }

    const rawStatsArr = Array.isArray(metaPlayer?.stats) ? (metaPlayer.stats as Record<string, unknown>[]) : [];
    const timelineSnapshots = mapSnapshotsFromPlayerStats(rawStatsArr);
    const assignedLaneNum = Number(metaPlayer?.assigned_lane);
    const assignedLane = Number.isFinite(assignedLaneNum) && assignedLaneNum > 0 ? assignedLaneNum : null;
    const firstGuardianFallSec = extractLaneFirstGuardianFallSec(metaInfo?.objectives, assignedLane);
    const rawMetaTeam = Number(metaPlayer?.team ?? metaPlayer?.player_team);
    const metaTeam: 0 | 1 | null = rawMetaTeam === 0 || rawMetaTeam === 1 ? rawMetaTeam : null;
    const objectiveFields = extractObjectiveFieldsFromMetadata(metaInfo?.objectives, metaInfo?.mid_boss, metaTeam);

    return {
      ...(objectiveFields || {}),
      ...preserveUserObjectiveEdits(prev),
      source: 'api' as const,
      id: `api-${resolvedAccountId}-${m.match_id || matchTs}`,
      matchId: m.match_id ? String(m.match_id) : null,
      accountId: resolvedAccountId,
      personaName: initialProfileMap[resolvedAccountId] || undefined,
      assignedLane,
      firstGuardianFallSec,
      timelineSnapshots: timelineSnapshots.length > 0 ? timelineSnapshots : undefined,
      deathEvents: extractDeathEvents(metaPlayer, metaInfo?.players, metaInfo),
      mapTurned: normTeam(metaPlayer?.team ?? metaPlayer?.player_team) === 1,
      objectiveEvents: metaInfo ? extractObjectiveEvents(metaInfo.objectives, metaInfo.mid_boss) : undefined,
      orderIndex: rowOrderIndex,
      timestamp: matchTs,
      heroId,
      hero: resolvedHero,
      result: isWin ? 'Win' : 'Loss',
      durationSec,
      duration: Number((durationSec / 60).toFixed(2)),
      kills: Number(metaPlayer?.kills ?? m.player_kills ?? m.kills ?? 0),
      deaths: Number(metaPlayer?.deaths ?? m.player_deaths ?? m.deaths ?? 0),
      assists: Number(metaPlayer?.assists ?? m.player_assists ?? m.assists ?? 0),
      souls: Number(metaPlayer?.net_worth ?? m.net_worth ?? m.souls ?? 0),
      lastHits: Number(metaPlayer?.last_hits ?? m.last_hits ?? 0),
      denies: Number(metaPlayer?.denies ?? m.denies ?? 0),
      playerDamage: combatStats.playerDamage,
      objectiveDamage: combatStats.objectiveDamage,
      healing: combatStats.healing,
      damageMitigated: combatStats.damageMitigated,
      damageTaken: combatStats.damageTaken,
      items: extractedItems.length > 0 ? extractedItems : ['ビルド情報なし (API未収録)'],
      rawItemEntries,
      memo: preservedMemo,
      date: new Date(matchTs).toLocaleString('ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      rawSource: {
        accountId: resolvedAccountId,
        history: m,
        metaMatched: Boolean(metaPlayer),
        itemCount: extractedItems.length,
      },
    };
  });

  return {
    accountId: resolvedAccountId,
    matches: imported,
    rostersByMatchId,
    importedCount: imported.length,
    totalAvailableCount: history.length,
    heroMap,
    itemMap,
  };
}

export async function fetchSteamProfilesByIds(
  accountIds: (string | number)[]
): Promise<Record<string, string>> {
  const uniqueIds = [...new Set(accountIds.map((id) => String(id).trim()).filter((id) => /^\d+$/.test(id)))];
  if (uniqueIds.length === 0) return {};

  try {
    const list = await fetchJsonWithTimeout<{ account_id?: number; personaname?: string }[]>(
      `${API_BASE}/v1/players/steam?account_ids=${uniqueIds.join(',')}`,
      5000
    );
    const map: Record<string, string> = {};
    if (Array.isArray(list)) {
      for (const row of list) {
        if (row?.account_id && row?.personaname) {
          map[String(row.account_id)] = String(row.personaname);
        }
      }
    }
    return map;
  } catch {
    return {};
  }
}

interface RawSteamSearchProfile {
  account_id?: number;
  personaname?: string;
  profileurl?: string;
  avatar?: string;
  avatarmedium?: string;
  avatarfull?: string;
  countrycode?: string | null;
  matches_played_last_30d?: number;
}

export async function searchSteamPlayersByName(
  rawQuery: string,
  options?: { limit?: number; signal?: AbortSignal }
): Promise<SteamPlayerSearchCandidate[]> {
  const query = String(rawQuery || '').trim();
  if (!query) return [];

  const limit = Math.max(1, Math.min(100, options?.limit ?? 50));
  const controller = new AbortController();
  const externalSignal = options?.signal;
  const abortFromExternal = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', abortFromExternal, { once: true });
    }
  }
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 12000);

  try {
    const url =
      `${API_BASE}/v1/players/steam-search?search_query=${encodeURIComponent(query)}` +
      `&limit=${limit}&min_matches_played_last_30d=0`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.status === 404) {
      return [];
    }
    if (!res.ok) {
      throw classifyHttpStatusError(res);
    }
    const rows = (await res.json()) as RawSteamSearchProfile[];
    if (!Array.isArray(rows) || rows.length === 0) return [];

    const mapped: SteamPlayerSearchCandidate[] = rows
      .filter((r) => r && r.account_id && r.personaname)
      .map((r) => ({
        accountId: String(r.account_id),
        personaName: String(r.personaname),
        avatarUrl: String(r.avatarmedium || r.avatar || ''),
        profileUrl: String(r.profileurl || ''),
        countryCode: r.countrycode ? String(r.countrycode) : null,
        matchesPlayedLast30d: Math.max(0, Number(r.matches_played_last_30d || 0)),
      }));

    return rankSteamSearchCandidates(mapped, query);
  } catch (err) {
    if (externalSignal?.aborted) {
      throw err;
    }
    if (err instanceof DeadlockApiError) {
      throw err;
    }
    if (timedOut || (err as Error)?.name === 'AbortError') {
      throw new DeadlockApiError('timeout', 'Request timed out', { cause: err });
    }
    if (err instanceof SyntaxError) {
      throw new DeadlockApiError('server_error', 'Invalid API response', { cause: err });
    }
    throw new DeadlockApiError('network_error', 'Could not reach the Deadlock API', { cause: err });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', abortFromExternal);
    }
  }
}

async function fetchMatchRoster(
  cleanMatchId: string,
  heroMap: Record<number, string>,
  initialItemMap: Record<string, ItemDictionaryEntry>,
  orderIndex: number,
  savedDataOnly: boolean
): Promise<{ allPlayerRecords: MatchRecord[]; itemMap: Record<string, ItemDictionaryEntry> }> {
  let itemMap = initialItemMap;
  const { data: meta, errors } = await fetchFirstAvailableDetailed<MatchMetadataPayload>(
    [`${API_BASE}/v1/matches/${cleanMatchId}/metadata${savedDataOnly ? '?disable_steam=true' : ''}`],
    15000
  );
  if (!meta) {
    const networkErr = errors.find((e) => e.code === 'network_error');
    if (networkErr) throw networkErr;
    const timeoutErr = errors.find((e) => e.code === 'timeout');
    if (timeoutErr) throw timeoutErr;
    const rateLimitErr = errors.find((e) => e.code === 'rate_limited');
    if (rateLimitErr) {
      throw new DeadlockApiError('rate_limited', rateLimitErr.message, {
        status: rateLimitErr.status,
        matchId: cleanMatchId,
        retryAfterSec: rateLimitErr.retryAfterSec,
        quotaPeriodSec: rateLimitErr.quotaPeriodSec,
        cause: rateLimitErr,
      });
    }
    const serverErr = errors.find((e) => e.code === 'server_error');
    if (serverErr) throw serverErr;
    const lastHttpError = errors.find((e) => e.code === 'http_error');
    throw new DeadlockApiError(
      'match_not_found',
      `Match ID ${cleanMatchId} was not found.`,
      { matchId: cleanMatchId, status: lastHttpError?.status }
    );
  }

  const info = meta.match_info || meta;
  const players = info?.players || [];
  if (players.length === 0) {
    throw new DeadlockApiError(
      'match_stats_missing',
      'Player stats were not found for this match.',
      { matchId: cleanMatchId }
    );
  }

  // Gather missing shop items across all players so switching between players in scoreboard is instant
  const missingItemSet = new Set<number>();
  for (const pl of players) {
    const rawList = (pl.items as RawItemEntry[] | undefined) || [];
    for (const e of rawList) {
      if (e && typeof e === 'object' && e.upgrade_id === 1) {
        const id = e.item_id ?? e.id;
        if (id && !lookupItemInCache(id, itemMap)) {
          missingItemSet.add(Number(id));
        }
      }
    }
  }

  const playerIds = players
    .map((pl) => (pl.account_id ? String(pl.account_id) : ''))
    .filter(Boolean);

  const [updatedItemMap, profileMap] = await Promise.all([
    missingItemSet.size > 0
      ? resolveMissingItemIdsFromApi([...missingItemSet], itemMap)
      : Promise.resolve(itemMap),
    fetchSteamProfilesByIds(playerIds),
  ]);
  itemMap = updatedItemMap;

  const allPlayerRecords = buildRosterRecordsFromMetadataInfo({
    matchId: String(cleanMatchId),
    info,
    heroMap,
    itemMap,
    profileMap,
    orderIndex,
  });

  return { allPlayerRecords, itemMap };
}

export async function fetchSingleMatchFromApi(params: {
  matchId: string;
  accountId?: string;
  heroMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  orderIndex: number;
  /** true なら API に収録済みのものだけを読み、Steam から取り寄せる枠（1時間2回）を使わない */
  savedDataOnly?: boolean;
  /** 端末に保存済みの12人分の記録。あれば API に聞かない */
  loadSavedRosters?: SavedRosterLoader;
}): Promise<{
  match: MatchRecord;
  allPlayerRecords: MatchRecord[];
  itemMap: Record<string, ItemDictionaryEntry>;
  matchedByAccountId: boolean;
}> {
  const { matchId, accountId = '', heroMap, orderIndex } = params;
  let { itemMap } = params;

  const parsedMatch = normalizeMatchId(matchId);
  if (!parsedMatch.valid) {
    throw new DeadlockApiError('invalid_match_id', 'Please enter a numeric Match ID.');
  }
  const cleanMatchId = parsedMatch.matchId;

  let canonicalAccountId = '';
  if (accountId.trim()) {
    const parsedAcc = normalizeSteamAccountId(accountId);
    if (parsedAcc.valid) {
      canonicalAccountId = parsedAcc.accountId;
    }
  }

  const savedRoster = (await params.loadSavedRosters?.([cleanMatchId]))?.[cleanMatchId];
  let allPlayerRecords: MatchRecord[];
  if (savedRoster) {
    allPlayerRecords = savedRoster.map((r) => ({ ...r, orderIndex }));
  } else {
    ({ allPlayerRecords, itemMap } = await fetchMatchRoster(
      cleanMatchId,
      heroMap,
      itemMap,
      orderIndex,
      params.savedDataOnly ?? false
    ));
  }

  const trimmedNameQuery = !canonicalAccountId ? accountId.trim().toLowerCase() : '';
  const matchedByAccount = canonicalAccountId
    ? allPlayerRecords.find((r) => r.accountId === canonicalAccountId) || null
    : trimmedNameQuery
      ? allPlayerRecords.find((r) => r.personaName?.toLowerCase() === trimmedNameQuery) ||
        allPlayerRecords.find((r) => r.personaName?.toLowerCase().includes(trimmedNameQuery)) ||
        null
      : null;

  // Fallback to winning-team top soul earner (or overall top soul earner) when looking up by Match ID alone
  const defaultTopPlayer =
    [...allPlayerRecords].sort((a, b) => {
      if (a.result !== b.result) return a.result === 'Win' ? -1 : 1;
      return b.souls - a.souls;
    })[0] || allPlayerRecords[0];

  return {
    match: matchedByAccount || defaultTopPlayer,
    allPlayerRecords,
    itemMap,
    matchedByAccountId: Boolean(matchedByAccount),
  };
}

export async function fetchAllItemGuidesFromApi(): Promise<ItemGuideEntry[]> {
  const recentSinceSec = Math.floor(Date.now() / 1000) - 14 * 86400;
  const [jaUpgrades, enUpgrades, recentItemStats, recentHeroStats] = await Promise.all([
    fetchFirstAvailable<RawItemAsset[]>([
      `${API_BASE}/v1/assets/items/by-type/upgrade?language=japanese`,
      `${LEGACY_ASSETS_BASE}/v2/items/by-type/upgrade?language=japanese`,
    ]),
    fetchFirstAvailable<RawItemAsset[]>([
      `${API_BASE}/v1/assets/items/by-type/upgrade?language=english`,
      `${LEGACY_ASSETS_BASE}/v2/items/by-type/upgrade?language=english`,
      `${API_BASE}/v1/assets/items/by-type/upgrade`,
    ]),
    fetchFirstAvailable<RawItemStatApiRow[]>(
      [
        `${API_BASE}/v1/analytics/item-stats?min_unix_timestamp=${recentSinceSec}`,
        `${API_BASE}/v1/analytics/item-stats`,
      ],
      12000
    ).catch(() => [] as RawItemStatApiRow[]),
    fetchFirstAvailable<RawHeroStatApiRow[]>(
      [
        `${API_BASE}/v1/analytics/hero-stats?min_unix_timestamp=${recentSinceSec}`,
        `${API_BASE}/v1/analytics/hero-stats`,
      ],
      12000
    ).catch(() => [] as RawHeroStatApiRow[]),
  ]);

  const jaById = new Map<number, RawItemAsset>();
  for (const item of jaUpgrades || []) {
    if (item && item.id !== undefined) jaById.set(Number(item.id), item);
  }
  const enById = new Map<number, RawItemAsset>();
  for (const item of enUpgrades || []) {
    if (item && item.id !== undefined) enById.set(Number(item.id), item);
  }

  const statsById = new Map<number, RawItemStatApiRow>();
  if (Array.isArray(recentItemStats)) {
    for (const st of recentItemStats) {
      if (st && st.item_id) statsById.set(Number(st.item_id), st);
    }
  }
  const totalHeroPicks = Array.isArray(recentHeroStats)
    ? recentHeroStats.reduce((sum, row) => sum + Number(row?.matches || 0), 0)
    : 0;

  const allIds = new Set<number>([...jaById.keys(), ...enById.keys()]);
  const rawShopItems: {
    id: number;
    className: string;
    jaName: string;
    enName: string;
    displayName: string;
    slot: 'weapon' | 'vitality' | 'spirit';
    tier: number;
    cost: number;
    isActive: boolean;
    imageUrl?: string;
    ja?: RawItemAsset;
    en?: RawItemAsset;
  }[] = [];

  for (const id of allIds) {
    const ja = jaById.get(id);
    const en = enById.get(id);
    const isDisabled = Boolean(ja?.disabled ?? en?.disabled);
    const isShopable = (ja?.shopable ?? en?.shopable) !== false;
    if (isDisabled || !isShopable) continue;

    const className = (ja?.class_name || en?.class_name || '').trim();
    const probeImageUrl =
      ja?.shop_image_webp ||
      en?.shop_image_webp ||
      ja?.image_webp ||
      en?.image_webp ||
      ja?.shop_image ||
      en?.shop_image ||
      ja?.image ||
      en?.image ||
      undefined;
    if (isBrokerHolidayItem({ id, className, imageUrl: probeImageUrl })) continue;

    const rawSlot = String(ja?.item_slot_type || en?.item_slot_type || ja?.slot_type || en?.slot_type || '').toLowerCase();
    const slot: 'weapon' | 'vitality' | 'spirit' =
      rawSlot === 'vitality' || rawSlot === 'mods_armor'
        ? 'vitality'
        : rawSlot === 'spirit' || rawSlot === 'mods_tech'
          ? 'spirit'
          : 'weapon';
    const enRawName = (en?.name || '').trim();
    const enName =
      enRawName && !isRawClassName(enRawName) ? enRawName : prettifyClassName(className);
    const jaRawName = (ja?.name || '').trim();
    const jaValid = jaRawName && !isRawClassName(jaRawName);
    const jaName = jaValid ? jaRawName : enName;
    const displayName =
      jaValid && enName && jaRawName.toLowerCase() !== enName.toLowerCase()
        ? `${jaRawName} (${enName})`
        : jaName || enName;

    if (!displayName) continue;

    const cost = Number(ja?.cost ?? en?.cost ?? 0);
    const tier =
      Number(ja?.item_tier ?? en?.item_tier ?? 0) ||
      (cost >= 6400 ? 4 : cost >= 3200 ? 3 : cost >= 1600 ? 2 : 1);

    const activation = (ja?.activation || en?.activation || '').toLowerCase();
    const isActive = Boolean(
      ja?.is_active_item ??
        en?.is_active_item ??
        (activation !== '' && activation !== 'passive')
    );

    const imageUrl =
      ja?.shop_image_webp ||
      en?.shop_image_webp ||
      ja?.image_webp ||
      en?.image_webp ||
      ja?.shop_image ||
      en?.shop_image ||
      ja?.image ||
      en?.image ||
      undefined;

    rawShopItems.push({
      id,
      className,
      jaName,
      enName,
      displayName,
      slot,
      tier,
      cost,
      isActive,
      imageUrl,
      ja,
      en,
    });
  }

  const refByClass = new Map<string, ItemGuideLinkRef>();
  for (const it of rawShopItems) {
    if (it.className) {
      refByClass.set(it.className, {
        id: it.id,
        className: it.className,
        name: it.displayName,
        enName: it.enName,
        cost: it.cost,
        tier: it.tier,
        slot: it.slot,
        imageUrl: it.imageUrl,
      });
    }
  }

  const upgradesIntoByClass = new Map<string, ItemGuideLinkRef[]>();
  for (const it of rawShopItems) {
    const comps = it.ja?.component_items || it.en?.component_items || [];
    const targetRef = refByClass.get(it.className);
    if (!targetRef) continue;
    for (const compClass of comps) {
      const list = upgradesIntoByClass.get(compClass) || [];
      if (!list.some((x) => x.id === targetRef.id)) {
        list.push(targetRef);
      }
      upgradesIntoByClass.set(compClass, list);
    }
  }

  const buildItemSections = (
    primaryAsset: RawItemAsset | undefined,
    fallbackAsset: RawItemAsset | undefined,
    isActive: boolean
  ): { innateStats: ItemGuideStat[]; effectSections: ItemGuideEffectSection[] } => {
    const props = primaryAsset?.properties || fallbackAsset?.properties || {};
    const sections = primaryAsset?.tooltip_sections || fallbackAsset?.tooltip_sections || [];

    const innateStats: ItemGuideStat[] = [];
    const seenInnate = new Set<string>();
    const effectSections: ItemGuideEffectSection[] = [];

    for (const sec of sections) {
      const sType = (sec.section_type || '').toLowerCase();
      const attrs = sec.section_attributes || [];

      if (sType === 'innate') {
        for (const attr of attrs) {
          const propKeys = [...(attr.elevated_properties || []), ...(attr.properties || [])];
          for (const pk of propKeys) {
            if (seenInnate.has(pk)) continue;
            const formatted = formatItemPropertyValue(pk, props[pk]);
            if (formatted) {
              seenInnate.add(pk);
              innateStats.push(formatted);
            }
          }
        }
      } else if (sType === 'passive' || sType === 'active') {
        for (const attr of attrs) {
          const text = sanitizeDeadlockRichText(attr.loc_string);
          const statList: ItemGuideStat[] = [];
          const seenEffectProp = new Set<string>();
          const propKeys = [
            ...(attr.important_properties || []),
            ...(attr.elevated_properties || []),
            ...(attr.properties || []),
          ];
          for (const pk of propKeys) {
            if (seenEffectProp.has(pk)) continue;
            const formatted = formatItemPropertyValue(pk, props[pk]);
            if (formatted) {
              seenEffectProp.add(pk);
              statList.push(formatted);
            }
          }
          if (text || statList.length > 0) {
            effectSections.push({
              kind: sType === 'active' ? 'active' : 'passive',
              text,
              stats: statList,
            });
          }
        }
      }
    }

    if (effectSections.length === 0) {
      const descText = sanitizeDeadlockRichText(
        primaryAsset?.description?.desc || fallbackAsset?.description?.desc
      );
      if (descText) {
        effectSections.push({
          kind: isActive ? 'active' : 'passive',
          text: descText,
          stats: [],
        });
      }
    }

    if (innateStats.length === 0) {
      for (const [pk, pVal] of Object.entries(props)) {
        if (pk === 'AbilityCooldown' || pk === 'AbilityDuration' || pk === 'AbilityCastRange') continue;
        const formatted = formatItemPropertyValue(pk, pVal);
        if (formatted) innateStats.push(formatted);
        if (innateStats.length >= 4) break;
      }
    }

    return { innateStats, effectSections };
  };

  const entries: ItemGuideEntry[] = rawShopItems.map((it) => {
    const props = it.ja?.properties || it.en?.properties || {};
    const { innateStats, effectSections } = buildItemSections(it.ja, it.en, it.isActive);
    const { innateStats: enInnateStats, effectSections: enEffectSections } = buildItemSections(
      it.en,
      it.ja,
      it.isActive
    );

    const rawCd = Number(props.AbilityCooldown?.value || 0);
    const cooldownS = !Number.isNaN(rawCd) && rawCd > 0 ? Math.round(rawCd) : null;

    const comps = (it.ja?.component_items || it.en?.component_items || [])
      .map((c) => refByClass.get(c))
      .filter((x): x is ItemGuideLinkRef => Boolean(x));
    const upgradesInto = upgradesIntoByClass.get(it.className) || [];

    const statRow = statsById.get(it.id);
    const globalMatches = Number(statRow?.matches || 0);
    const globalWins = Number(statRow?.wins || 0);
    const globalWinRatePct =
      globalMatches > 0 ? Number(((globalWins / globalMatches) * 100).toFixed(1)) : null;
    const pickRatePct =
      totalHeroPicks > 0 && globalMatches > 0 && it.tier < 5
        ? Number(Math.min(100, (globalMatches / totalHeroPicks) * 100).toFixed(1))
        : null;
    const avgBuyTimeS =
      globalMatches > 0 && statRow?.avg_buy_time_s
        ? Math.round(Number(statRow.avg_buy_time_s))
        : null;
    const soldRatePct =
      globalMatches > 0 && statRow?.sold !== undefined
        ? Math.round((Number(statRow.sold) / globalMatches) * 100)
        : null;

    const guideMeta = deriveItemGuideMeta({
      enName: it.enName,
      className: it.className,
      slot: it.slot,
      tier: it.tier,
      cost: it.cost,
      isActive: it.isActive,
      innateStats,
      effectSections,
      pickRatePct,
      globalWinRatePct,
      soldRatePct,
      upgradesIntoCount: upgradesInto.length,
      hasComponents: comps.length > 0,
    });

    return {
      id: it.id,
      className: it.className,
      jaName: it.jaName,
      enName: it.enName,
      displayName: it.displayName,
      slot: it.slot,
      tier: it.tier,
      cost: it.cost,
      isActive: it.isActive,
      cooldownS,
      imageUrl: it.imageUrl,
      innateStats,
      effectSections,
      enInnateStats,
      enEffectSections,
      componentItems: comps,
      upgradesInto,
      globalWinRatePct,
      globalMatches,
      pickRatePct,
      avgBuyTimeS,
      soldRatePct,
      ...guideMeta,
    };
  });

  return entries.sort((a, b) => a.tier - b.tier || a.cost - b.cost || a.displayName.localeCompare(b.displayName));
}

interface RawPlayerHeroStatsRow {
  account_id?: number;
  hero_id?: number;
  matches_played?: number;
  last_played?: number;
  time_played?: number;
  wins?: number;
  kills?: number;
  deaths?: number;
  assists?: number;
  total_player_damage?: number;
  total_player_damage_taken?: number;
  total_boss_damage?: number;
  denies_per_match?: number;
  kills_per_min?: number;
  deaths_per_min?: number;
  assists_per_min?: number;
  denies_per_min?: number;
  networth_per_min?: number;
  last_hits_per_min?: number;
  damage_per_min?: number;
  damage_per_soul?: number;
  damage_mitigated_per_min?: number;
  damage_taken_per_min?: number;
  creeps_per_min?: number;
  obj_damage_per_min?: number;
  accuracy?: number;
  crit_shot_rate?: number;
  mvp_rank_counts?: number[];
  mvp_rated_matches?: number;
}

export async function fetchPlayerCareerHeroStatsFromApi(params: {
  accountId: string;
  heroMap?: Record<number, string>;
}): Promise<PlayerHeroCareerStats[]> {
  const parsed = normalizeSteamAccountId(params.accountId);
  if (!parsed.valid) return [];

  const url = `${API_BASE}/v1/players/hero-stats?account_ids=${encodeURIComponent(parsed.accountId)}`;
  const raw = await fetchJsonWithTimeout<RawPlayerHeroStatsRow[]>(url, 15000);
  if (!Array.isArray(raw)) return [];

  const toPct = (v: unknown): number | null => {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return null;
    const pct = n <= 1.0001 ? n * 100 : n;
    return Math.round(pct * 10) / 10;
  };

  const rows: PlayerHeroCareerStats[] = [];
  for (const r of raw) {
    const games = Math.max(0, Math.round(Number(r.matches_played) || 0));
    const heroId = Number(r.hero_id);
    if (games <= 0 || !Number.isFinite(heroId)) continue;

    const wins = Math.max(0, Math.min(games, Math.round(Number(r.wins) || 0)));
    const losses = Math.max(0, games - wins);
    const kills = Math.max(0, Math.round(Number(r.kills) || 0));
    const deaths = Math.max(0, Math.round(Number(r.deaths) || 0));
    const assists = Math.max(0, Math.round(Number(r.assists) || 0));
    const timePlayedSec = Math.max(0, Math.round(Number(r.time_played) || 0));
    const totalMins = timePlayedSec > 0 ? timePlayedSec / 60 : games * 30;
    const avgDurationMin = Math.round((totalMins / games) * 10) / 10;

    const totalBossDamage = Math.max(0, Number(r.total_boss_damage) || 0);
    const totalPlayerDamage = Math.max(0, Number(r.total_player_damage) || 0);

    const kPerMin = Number.isFinite(Number(r.kills_per_min)) ? Number(r.kills_per_min) : kills / Math.max(1, totalMins);
    const dPerMin = Number.isFinite(Number(r.deaths_per_min)) ? Number(r.deaths_per_min) : deaths / Math.max(1, totalMins);
    const aPerMin = Number.isFinite(Number(r.assists_per_min)) ? Number(r.assists_per_min) : assists / Math.max(1, totalMins);
    const deniesPerMin = Number.isFinite(Number(r.denies_per_min)) ? Number(r.denies_per_min) : 0;
    const deniesPerMatch = Number.isFinite(Number(r.denies_per_match))
      ? Math.round(Number(r.denies_per_match) * 10) / 10
      : Math.round(deniesPerMin * avgDurationMin * 10) / 10;

    const avgSpm = Math.round(Number(r.networth_per_min) || 0);
    const heroDmgPerMin = Math.round(
      Number.isFinite(Number(r.damage_per_min)) ? Number(r.damage_per_min) : totalPlayerDamage / Math.max(1, totalMins)
    );
    const objDmgPerMin = Math.round(
      Number.isFinite(Number(r.obj_damage_per_min)) ? Number(r.obj_damage_per_min) : totalBossDamage / Math.max(1, totalMins)
    );
    const avgObj = Math.round(totalBossDamage > 0 ? totalBossDamage / games : objDmgPerMin * avgDurationMin);
    const lhPerMin = Math.round((Number(r.last_hits_per_min) || 0) * 100) / 100;

    const mvpCounts = Array.isArray(r.mvp_rank_counts) ? r.mvp_rank_counts : [];
    const mvpRank1 = Math.max(0, Math.round(Number(mvpCounts[0]) || 0));
    const mvpTop3 =
      mvpRank1 +
      Math.max(0, Math.round(Number(mvpCounts[1]) || 0)) +
      Math.max(0, Math.round(Number(mvpCounts[2]) || 0));
    const mvpRatedMatches = Math.max(0, Math.round(Number(r.mvp_rated_matches) || 0));

    const hero = resolveHeroName(
      { heroId },
      params.heroMap || BUILTIN_HERO_ID_MAP
    );

    rows.push({
      heroId,
      hero,
      games,
      wins,
      losses,
      winRate: Math.round((wins / games) * 100),
      timePlayedSec,
      avgDurationMin,
      lastPlayedSec: Number.isFinite(Number(r.last_played)) && Number(r.last_played) > 0 ? Math.round(Number(r.last_played)) : null,
      kills,
      deaths,
      assists,
      avgKills: Math.round((kills / games) * 10) / 10,
      avgDeaths: Math.round((deaths / games) * 10) / 10,
      avgAssists: Math.round((assists / games) * 10) / 10,
      avgKda: ((kills + assists) / Math.max(1, deaths)).toFixed(2),
      avgSpm,
      avgObj,
      heroDmgPerMin,
      objDmgPerMin,
      lhPerMin,
      deniesPerMatch,
      deniesPer10: Math.round(deniesPerMin * 100) / 10,
      deathsPer10: Math.round(dPerMin * 100) / 10,
      kaPer10: Math.round((kPerMin + aPerMin) * 100) / 10,
      creepsPerMin: Number.isFinite(Number(r.creeps_per_min)) ? Math.round(Number(r.creeps_per_min) * 10) / 10 : null,
      damagePerSoul: Number.isFinite(Number(r.damage_per_soul)) ? Math.round(Number(r.damage_per_soul) * 100) / 100 : null,
      damageTakenPerMin: Number.isFinite(Number(r.damage_taken_per_min)) ? Math.round(Number(r.damage_taken_per_min)) : null,
      damageMitigatedPerMin: Number.isFinite(Number(r.damage_mitigated_per_min))
        ? Math.round(Number(r.damage_mitigated_per_min))
        : null,
      accuracyPct: toPct(r.accuracy),
      critShotRatePct: toPct(r.crit_shot_rate),
      mvpRank1,
      mvpTop3,
      mvpRatedMatches,
      source: 'api',
    });
  }

  return rows.sort((a, b) => b.games - a.games || b.winRate - a.winRate || b.avgSpm - a.avgSpm);
}

/** Lightweight check for the newest match ID in a player's Deadlock match history. */
export async function fetchLatestMatchIdForAccount(rawAccountId: string): Promise<string | null> {
  const parsed = normalizeSteamAccountId(rawAccountId);
  if (!parsed.valid) return null;
  try {
    const rows = await fetchJsonWithTimeout<MatchHistoryRow[]>(
      `${API_BASE}/v1/players/${parsed.accountId}/match-history`,
      10000,
      HISTORY_FETCH_OPTIONS
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const sorted = [...rows]
      .filter((r) => r && r.match_id !== undefined && r.match_id !== null && Number(r.match_id) > 0)
      .sort((a, b) => {
        const ta = parseStartTimeMs(a.start_time) ?? 0;
        const tb = parseStartTimeMs(b.start_time) ?? 0;
        if (tb !== ta) return tb - ta;
        return Number(b.match_id || 0) - Number(a.match_id || 0);
      });
    const newest = sorted[0]?.match_id;
    return newest ? String(newest) : null;
  } catch {
    return null;
  }
}

