import { BUILTIN_HERO_ID_MAP } from '../data/heroes';
import { BUILTIN_HERO_BENCHMARKS_BY_ID } from '../data/heroProfiles';
import type {
  HeroCommunityBenchmark,
  HeroItemStatsSnapshot,
  ItemDictionaryEntry,
  MatchRecord,
} from '../types/deadlock';
import {
  extractPurchasedItems,
  lookupItemInCache,
  resolveHeroName,
  sortMatchesNewestFirst,
} from './deadlockLogic';

export const STORAGE_KEY = 'deadlock_postmatch_reviews_v7';
export const LEGACY_STORAGE_KEYS = [
  'deadlock_postmatch_reviews_v6',
  'deadlock_postmatch_reviews_v5',
  'deadlock_postmatch_reviews_v4',
];
export const HERO_CACHE_KEY = 'deadlock_hero_dictionary_v6';
export const HERO_IMAGE_CACHE_KEY = 'deadlock_hero_images_v1';
export const HERO_CARD_IMAGE_CACHE_KEY = 'deadlock_hero_card_images_v1';
export const PLAYABLE_HERO_IDS_CACHE_KEY = 'deadlock_playable_hero_ids_v1';
export const HERO_STATS_STORAGE_KEY = 'deadlock_hero_stats_v1';
export const HERO_ITEM_STATS_STORAGE_KEY = 'deadlock_hero_item_stats_v1';
export const ITEM_CACHE_KEY = 'deadlock_item_dictionary_v6';
export const ACCOUNT_ID_KEY = 'deadlock_last_steam_id_v1';

export function loadHeroStatsCache(): Record<number, HeroCommunityBenchmark> {
  try {
    const raw = localStorage.getItem(HERO_STATS_STORAGE_KEY);
    if (raw) {
      return { ...BUILTIN_HERO_BENCHMARKS_BY_ID, ...JSON.parse(raw) };
    }
  } catch {
    // ignore corrupted storage
  }
  return { ...BUILTIN_HERO_BENCHMARKS_BY_ID };
}

export function saveHeroStatsCache(map: Record<number, HeroCommunityBenchmark>): void {
  try {
    localStorage.setItem(HERO_STATS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function loadHeroItemStatsCache(): Record<number, HeroItemStatsSnapshot> {
  try {
    const raw = localStorage.getItem(HERO_ITEM_STATS_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {
    // ignore corrupted storage
  }
  return {};
}

export function saveHeroItemStatsCache(map: Record<number, HeroItemStatsSnapshot>): void {
  try {
    const entries = Object.entries(map)
      .sort((a, b) => (b[1]?.fetchedAt || 0) - (a[1]?.fetchedAt || 0))
      .slice(0, 18);
    localStorage.setItem(HERO_ITEM_STATS_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore quota errors
  }
}

export function loadHeroCache(): Record<number, string> {
  try {
    const raw = localStorage.getItem(HERO_CACHE_KEY);
    if (raw) {
      return { ...BUILTIN_HERO_ID_MAP, ...JSON.parse(raw) };
    }
  } catch {
    // ignore corrupted storage
  }
  return { ...BUILTIN_HERO_ID_MAP };
}

export function saveHeroCache(map: Record<number, string>): void {
  try {
    localStorage.setItem(HERO_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function loadHeroImageCache(): Record<number, string> {
  try {
    const raw = localStorage.getItem(HERO_IMAGE_CACHE_KEY);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveHeroImageCache(map: Record<number, string>): void {
  try {
    localStorage.setItem(HERO_IMAGE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadHeroCardImageCache(): Record<number, string> {
  try {
    const raw = localStorage.getItem(HERO_CARD_IMAGE_CACHE_KEY);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveHeroCardImageCache(map: Record<number, string>): void {
  try {
    localStorage.setItem(HERO_CARD_IMAGE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadPlayableHeroIdsCache(): number[] {
  try {
    const raw = localStorage.getItem(PLAYABLE_HERO_IDS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((v) => Number(v))
          .filter((id) => Number.isFinite(id) && id > 0);
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function savePlayableHeroIdsCache(ids: number[]): void {
  try {
    const unique = Array.from(
      new Set(ids.map((v) => Number(v)).filter((id) => Number.isFinite(id) && id > 0))
    );
    localStorage.setItem(PLAYABLE_HERO_IDS_CACHE_KEY, JSON.stringify(unique));
  } catch {
    // ignore
  }
}

export function loadItemCache(): Record<string, ItemDictionaryEntry> {
  try {
    const raw = localStorage.getItem(ITEM_CACHE_KEY);
    if (raw) {
      return JSON.parse(raw) || {};
    }
  } catch {
    // ignore corrupted storage
  }
  return {};
}

export function saveItemCache(map: Record<string, ItemDictionaryEntry>): void {
  try {
    const compact: Record<string, ItemDictionaryEntry> = {};
    for (const [k, v] of Object.entries(map)) {
      compact[k] = {
        name: v.name,
        enName: v.enName,
        className: v.className,
        type: v.type,
        slot: v.slot,
        tier: v.tier,
        cost: v.cost,
        isUpgrade: v.isUpgrade,
        isActive: v.isActive,
        imageUrl: v.imageUrl,
        disabled: v.disabled || undefined,
        shopable: v.shopable === false ? false : undefined,
        isBroker: v.isBroker || undefined,
      };
    }
    localStorage.setItem(ITEM_CACHE_KEY, JSON.stringify(compact));
  } catch {
    // ignore quota errors
  }
}

export function reResolveMatches(
  list: MatchRecord[],
  heroMap: Record<number, string>,
  itemMap: Record<string, ItemDictionaryEntry>
): MatchRecord[] {
  return sortMatchesNewestFirst(
    list.map((m) => {
      const updated: MatchRecord = { ...m };

      if (updated.heroId) {
        updated.hero = resolveHeroName({ heroId: updated.heroId }, heroMap);
      } else if (updated.hero) {
        const hMatch = /^Hero #(\d+)$/i.exec(String(updated.hero).trim());
        if (hMatch) {
          updated.heroId = Number(hMatch[1]);
          updated.hero = resolveHeroName({ heroId: updated.heroId }, heroMap);
        } else {
          updated.hero = resolveHeroName({ heroName: updated.hero }, heroMap);
        }
      }

      if (Array.isArray(updated.rawItemEntries) && updated.rawItemEntries.length > 0) {
        const extracted = extractPurchasedItems(updated.rawItemEntries, itemMap);
        if (extracted.length > 0) {
          updated.items = extracted;
        }
      } else if (Array.isArray(updated.items)) {
        updated.items = updated.items.map((it) => {
          const name = typeof it === 'string' ? it : it.name;
          const match = /^Item #(\d+)$/i.exec(name || '');
          if (match) {
            const info = lookupItemInCache(match[1], itemMap);
            if (info) {
              return {
                ...(typeof it === 'object' ? it : {}),
                id: Number(match[1]),
                name: info.name,
                enName: info.enName,
                className: info.className,
                slot: info.slot || '',
                tier: info.tier,
                cost: info.isBroker ? 0 : info.cost || 0,
                isActive: info.isActive,
                isBroker: info.isBroker || undefined,
              };
            }
          }
          return it;
        });
      }

      return updated;
    })
  );
}

export function loadMatchesFromStorage(
  heroMap: Record<number, string>,
  itemMap: Record<string, ItemDictionaryEntry>
): MatchRecord[] {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        const legacyRaw = localStorage.getItem(legacyKey);
        if (legacyRaw) {
          raw = legacyRaw;
          break;
        }
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const normalized: MatchRecord[] = parsed.map((m, idx) => ({
      ...m,
      orderIndex: typeof m.orderIndex === 'number' ? m.orderIndex : (parsed.length - idx) * 100,
      timestamp: typeof m.timestamp === 'number' ? m.timestamp : Date.now() - idx * 60000,
    }));

    return reResolveMatches(normalized, heroMap, itemMap);
  } catch {
    return [];
  }
}

export function saveMatchesToStorage(list: MatchRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sortMatchesNewestFirst(list)));
  } catch {
    // ignore quota errors
  }
}

export function clearSavedAccountId(): void {
  try {
    localStorage.removeItem(ACCOUNT_ID_KEY);
  } catch {
    // ignore
  }
}

export function clearSavedMatchesStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(legacyKey);
    }
  } catch {
    // ignore
  }
}

export interface MatchesBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  accountId: string;
  matches: MatchRecord[];
}

export function exportMatchesBackupJson(matches: MatchRecord[], accountId: string): string {
  const payload: MatchesBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    accountId: accountId.trim(),
    matches: sortMatchesNewestFirst(matches),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseMatchesBackupJson(
  rawText: string,
  heroMap: Record<number, string>,
  itemMap: Record<string, ItemDictionaryEntry>
): { matches: MatchRecord[]; accountId?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file');
  }

  let rawMatches: unknown[] | null = null;
  let restoredAccountId: string | undefined;

  if (Array.isArray(parsed)) {
    rawMatches = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.matches)) {
      rawMatches = obj.matches;
      if (typeof obj.accountId === 'string' && obj.accountId.trim()) {
        restoredAccountId = obj.accountId.trim();
      }
    }
  }

  if (!rawMatches || rawMatches.length === 0) {
    throw new Error('No match records found in backup JSON');
  }

  const validRows = rawMatches.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) &&
      typeof item === 'object' &&
      (typeof (item as Record<string, unknown>).hero === 'string' ||
        typeof (item as Record<string, unknown>).heroId === 'number')
  );

  if (validRows.length === 0) {
    throw new Error('Backup JSON contains no valid Deadlock match records');
  }

  const normalized: MatchRecord[] = validRows.map((m, idx) => ({
    ...(m as unknown as MatchRecord),
    id:
      typeof m.id === 'string' && m.id.trim()
        ? m.id
        : `imported-${Date.now()}-${idx}`,
    orderIndex: typeof m.orderIndex === 'number' ? m.orderIndex : (validRows.length - idx) * 100,
    timestamp: typeof m.timestamp === 'number' ? m.timestamp : Date.now() - idx * 60000,
    result: m.result === 'Win' || m.result === 'Loss' ? m.result : 'Loss',
    durationSec: Number(m.durationSec || 1800),
    duration: Number(m.duration || 30),
    kills: Number(m.kills || 0),
    deaths: Number(m.deaths || 0),
    assists: Number(m.assists || 0),
    souls: Number(m.souls || 0),
    lastHits: Number(m.lastHits || 0),
    denies: Number(m.denies || 0),
    playerDamage: Number(m.playerDamage || 0),
    objectiveDamage: Number(m.objectiveDamage || 0),
    healing: Number(m.healing || 0),
    items: Array.isArray(m.items) ? (m.items as MatchRecord['items']) : [],
    memo: typeof m.memo === 'string' ? m.memo : '',
    date: typeof m.date === 'string' ? m.date : '',
  }));

  return {
    matches: reResolveMatches(normalized, heroMap, itemMap),
    accountId: restoredAccountId,
  };
}

export function mergeImportedMatches(
  existing: MatchRecord[],
  incoming: MatchRecord[]
): { merged: MatchRecord[]; addedCount: number; updatedCount: number } {
  const byIdentity = new Map<string, MatchRecord>();
  const keyOf = (m: MatchRecord) =>
    m.matchId ? `mid:${m.matchId}:${m.accountId || ''}` : `id:${m.id}`;

  for (const m of existing) {
    byIdentity.set(keyOf(m), m);
  }

  let addedCount = 0;
  let updatedCount = 0;
  for (const item of incoming) {
    const k = keyOf(item);
    if (byIdentity.has(k)) {
      const prev = byIdentity.get(k)!;
      byIdentity.set(k, { ...prev, ...item });
      updatedCount += 1;
    } else {
      byIdentity.set(k, item);
      addedCount += 1;
    }
  }

  return {
    merged: sortMatchesNewestFirst(Array.from(byIdentity.values())),
    addedCount,
    updatedCount,
  };
}
