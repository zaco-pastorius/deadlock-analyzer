import { useCallback, useEffect, useState } from 'react';
import { publishSharedValue, readSharedValue, subscribeSharedValue } from './desktopBridge';
import type {
  CounterItemSummary,
  OverlayCounterItem,
  OverlayItemStage,
} from './overlayCounter';

export const COUNTER_MINI_ITEM_LIMIT = 3;
export const COUNTER_MINI_KEY = 'dl_overlay_counter_mini_v1';
const COUNTER_MINI_STAGE_KEY = 'dl_overlay_counter_mini_stage_v1';
const PURCHASED_KEY = 'dl_overlay_purchased_v1';
/** Longer than any match, so marks from an earlier session never hide items in a new one. */
const PURCHASED_TTL_MS = 90 * 60 * 1000;

/** Everything the small counter window shows, worked out by the overlay panel. */
export interface CounterMiniPayload {
  stage: OverlayItemStage;
  hasEnemies: boolean;
  /** Set when the user narrowed the counters down to certain enemies. */
  focusNames: string[];
  notice: string | null;
  items: (CounterItemSummary & Pick<OverlayCounterItem, 'cost' | 'purposeLabel'>)[];
  purchased: CounterItemSummary[];
}

/** 'auto' follows the stage read from the TAB scoreboard. */
export type CounterMiniStage = 'auto' | OverlayItemStage;

const MINI_STAGES: CounterMiniStage[] = ['auto', 'early', 'mid', 'late'];

export function nextMiniStage(current: CounterMiniStage): CounterMiniStage {
  return MINI_STAGES[(MINI_STAGES.indexOf(current) + 1) % MINI_STAGES.length];
}

export function parseMiniStage(raw: string | null): CounterMiniStage {
  return MINI_STAGES.find((stage) => stage === raw) ?? 'auto';
}

export function parseMiniPayload(raw: string | null): CounterMiniPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CounterMiniPayload | null;
    return parsed && Array.isArray(parsed.items) && Array.isArray(parsed.purchased) ? parsed : null;
  } catch {
    return null;
  }
}

export function serializePurchased(names: readonly string[], now = Date.now()): string {
  return JSON.stringify({ names, updatedAt: now });
}

export function parsePurchased(raw: string | null, now = Date.now()): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { names?: unknown; updatedAt?: unknown } | null;
    if (!parsed || !Array.isArray(parsed.names) || typeof parsed.updatedAt !== 'number') return [];
    if (now - parsed.updatedAt > PURCHASED_TTL_MS) return [];
    return parsed.names.filter((name): name is string => typeof name === 'string');
  } catch {
    return [];
  }
}

export function togglePurchasedName(names: readonly string[], enName: string): string[] {
  return names.includes(enName) ? names.filter((name) => name !== enName) : [...names, enName];
}

/** A value kept in step across the app's windows, starting from what was last stored. */
export function useSharedValue(key: string): [string | null, (value: string) => void] {
  const [value, setValue] = useState<string | null>(() => readSharedValue(key));
  useEffect(() => subscribeSharedValue(key, setValue), [key]);
  const publish = useCallback(
    (next: string) => {
      setValue(next);
      publishSharedValue(key, next);
    },
    [key]
  );
  return [value, publish];
}

export function useCounterMiniStage(): [CounterMiniStage, (stage: CounterMiniStage) => void] {
  const [raw, publish] = useSharedValue(COUNTER_MINI_STAGE_KEY);
  return [parseMiniStage(raw), publish];
}

/** Items the player marked as bought in this match (English names), shared by both windows. */
export function usePurchasedItems() {
  const [purchased, setPurchased] = useState<string[]>(() =>
    parsePurchased(readSharedValue(PURCHASED_KEY))
  );
  useEffect(
    () => subscribeSharedValue(PURCHASED_KEY, (raw) => setPurchased(parsePurchased(raw))),
    []
  );
  const save = useCallback((names: string[]) => {
    setPurchased(names);
    publishSharedValue(PURCHASED_KEY, serializePurchased(names));
  }, []);
  const togglePurchased = useCallback(
    (enName: string) => save(togglePurchasedName(purchased, enName)),
    [purchased, save]
  );
  const resetPurchased = useCallback(() => save([]), [save]);
  return { purchased, togglePurchased, resetPurchased };
}
