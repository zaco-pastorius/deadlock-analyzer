import { useCallback, useEffect, useState } from 'react';
import { CHEAP_ITEMS } from '../data/itemLeaveStats';
import { publishSharedValue, readSharedValue, subscribeSharedValue } from './desktopBridge';
import type { ItemSwap } from './itemSwap';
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
  /** Shown for a few seconds after the screen was read. */
  readNote?: string | null;
  items: (CounterItemSummary & Pick<OverlayCounterItem, 'cost' | 'purposeLabel'>)[];
  purchased: CounterItemSummary[];
  /** Set while every item slot is full and one item is clearly worth replacing. */
  swap?: ItemSwap | null;
  /** How many items were read while no slot is free; null as long as there is room. */
  fullSlotsRead?: number | null;
  /** How many slots are unlocked. */
  slotCount?: number;
  /** Enemies on a kill streak, whose counters are moved up. */
  streakNames?: string[];
}

/** 'auto' follows the TAB scoreboard and the player's own items. */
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

/** Items up to 1,600 souls; everything else costs 3,200 or more. */
const CHEAP_ITEM_NAMES = new Set(CHEAP_ITEMS.map(([name]) => name));
/** Players hold this many items of 3,200+ at a median of 24 minutes, and rarely before 20. */
const LATE_BIG_ITEM_COUNT = 4;

/**
 * The stage for 'auto'. The TAB reading may be old or missing, so the player's own items can move
 * it on. Only the expensive ones count as late: cheap items can fill the slots in the mid game.
 */
export function resolveAutoStage(
  tabStage: OverlayItemStage | undefined,
  slots: { names: readonly string[] }
): OverlayItemStage {
  const { names } = slots;
  const bigCount = names.filter((name) => !CHEAP_ITEM_NAMES.has(name)).length;
  if (bigCount >= LATE_BIG_ITEM_COUNT || tabStage === 'late') return 'late';
  return names.length > 3 ? 'mid' : (tabStage ?? 'early');
}

export interface PurchasedMarks {
  /** English names of the items bought in this match. */
  names: string[];
  /** Items the player put back by hand; the automatic reading leaves these alone. */
  restored: string[];
  /** Items sold to make room for others, which are not suggested again in this match. */
  givenUp: string[];
}

const NO_MARKS: PurchasedMarks = { names: [], restored: [], givenUp: [] };

export function serializePurchased(marks: PurchasedMarks, now = Date.now()): string {
  return JSON.stringify({ ...marks, updatedAt: now });
}

export function parsePurchased(raw: string | null, now = Date.now()): PurchasedMarks {
  if (!raw) return NO_MARKS;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || !Array.isArray(parsed.names) || typeof parsed.updatedAt !== 'number') {
      return NO_MARKS;
    }
    if (now - parsed.updatedAt > PURCHASED_TTL_MS) return NO_MARKS;
    const strings = (list: unknown) =>
      Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : [];
    return {
      names: strings(parsed.names),
      restored: strings(parsed.restored),
      givenUp: strings(parsed.givenUp),
    };
  } catch {
    return NO_MARKS;
  }
}

export function togglePurchasedName(marks: PurchasedMarks, enName: string): PurchasedMarks {
  return marks.names.includes(enName)
    ? {
        ...marks,
        names: marks.names.filter((name) => name !== enName),
        restored: [...marks.restored, enName],
      }
    : {
        ...marks,
        names: [...marks.names, enName],
        restored: marks.restored.filter((name) => name !== enName),
      };
}

/** Marks items read from the screen. Returns the same object when nothing is new. */
export function addReadItems(marks: PurchasedMarks, enNames: readonly string[]): PurchasedMarks {
  const added = enNames.filter(
    (name) => !marks.names.includes(name) && !marks.restored.includes(name)
  );
  return added.length > 0 ? { ...marks, names: [...marks.names, ...added] } : marks;
}

/**
 * Takes over what the screen shows. Items just bought or sold start afresh, so one put back by
 * hand is marked again when it is bought again.
 */
export function applyScreenItems(
  marks: PurchasedMarks,
  owned: readonly string[],
  changed: readonly string[] = [],
  soldForRoom: readonly string[] = []
): PurchasedMarks {
  const isSold = (name: string) => changed.includes(name) && !owned.includes(name);
  const names = marks.names.filter((name) => !isSold(name));
  const restored = marks.restored.filter((name) => !changed.includes(name));
  const givenUp = [
    ...marks.givenUp.filter((name) => !owned.includes(name) && !soldForRoom.includes(name)),
    ...soldForRoom,
  ];
  const isSame =
    names.length === marks.names.length &&
    restored.length === marks.restored.length &&
    givenUp.join() === marks.givenUp.join();
  return addReadItems(isSame ? marks : { names, restored, givenUp }, owned);
}

/** Puts every item back by hand. */
export function restoreAll(marks: PurchasedMarks): PurchasedMarks {
  return {
    names: [],
    restored: [...new Set([...marks.restored, ...marks.names])],
    givenUp: [],
  };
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

/** Items bought in this match, marked by hand or read from the screen, shared by both windows. */
export function usePurchasedItems() {
  const [marks, setMarks] = useState<PurchasedMarks>(() =>
    parsePurchased(readSharedValue(PURCHASED_KEY))
  );
  useEffect(() => subscribeSharedValue(PURCHASED_KEY, (raw) => setMarks(parsePurchased(raw))), []);
  // Starts from the stored marks, because the other window may have changed them a moment ago
  const change = useCallback((update: (current: PurchasedMarks) => PurchasedMarks) => {
    const current = parsePurchased(readSharedValue(PURCHASED_KEY));
    const next = update(current);
    if (next === current) return;
    setMarks(next);
    publishSharedValue(PURCHASED_KEY, serializePurchased(next));
  }, []);
  return {
    purchased: marks.names,
    givenUp: marks.givenUp,
    togglePurchased: useCallback(
      (enName: string) => change((current) => togglePurchasedName(current, enName)),
      [change]
    ),
    updatePurchasedFromScreen: useCallback(
      (
        owned: readonly string[],
        changed: readonly string[] = [],
        soldForRoom: readonly string[] = []
      ) => change((current) => applyScreenItems(current, owned, changed, soldForRoom)),
      [change]
    ),
    restoreAllPurchased: useCallback(() => change(restoreAll), [change]),
    /** Clears everything for a new match. */
    resetPurchased: useCallback(() => change(() => ({ ...NO_MARKS })), [change]),
  };
}
