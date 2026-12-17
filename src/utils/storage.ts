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
export const HERO_STATS_STORAGE_KEY = 'deadlock_hero_stats_v1';
export const HERO_ITEM_STATS_STORAGE_KEY = 'deadlock_hero_item_stats_v1';
export const ITEM_CACHE_KEY = 'deadlock_item_dictionary_v4';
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
                cost: info.cost || 0,
                isActive: info.isActive,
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
