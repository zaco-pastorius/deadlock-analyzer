import { CHEAP_ITEMS, ITEM_LEAVE_RATE_BY_HERO } from '../data/itemLeaveStats';
import { OFFICIAL_ITEM_NAMES_JA } from '../data/itemNamesJa';
import type { ItemDictionaryEntry } from '../types/deadlock';
import { getAllComponents } from './itemScanner';
import {
  computeOverlayCounterRecommendations,
  type CounterItemSummary,
  type OverlayCounterItem,
} from './overlayCounter';

export const ITEM_SLOT_COUNT = 12;
/** Every player starts with this many slots; the rest unlock during the match. */
const STARTING_SLOT_COUNT = 9;
/** The leave rates come from matches at least this long. */
export const LONG_MATCH_MINUTES = 35;
/** Only bigger items are worth giving up a slot for. */
const MIN_TARGET_COST = 3200;
/** Items most players keep are never offered up; no suggestion is better than a doubtful one. */
const MIN_LEAVE_RATE = 40;

export interface ItemSwap {
  out: CounterItemSummary;
  in: CounterItemSummary & Pick<OverlayCounterItem, 'cost' | 'purposeLabel'>;
  /** The old item is built into the new one, so nothing has to be sold. */
  isUpgrade: boolean;
  /** Share (%) of players of this hero who had given the old item up by the end of long matches. */
  leaveRate: number;
}

function findImageUrl(
  enName: string,
  itemMap?: Record<string, ItemDictionaryEntry> | null
): string | undefined {
  return Object.values(itemMap ?? {}).find((i) => i.enName === enName && i.imageUrl)?.imageUrl;
}

/**
 * With every unlocked slot full: the best counter still missing, and the cheap item to give up for it.
 * Null when the slots are not all known or nothing is clearly worth replacing.
 */
export function suggestItemSwap(
  params: Omit<
    Parameters<typeof computeOverlayCounterRecommendations>[0],
    'gameStage' | 'threatFilter' | 'limit' | 'ownedItemNames'
  > & {
    /** English names of the items in the slots right now. */
    slotItems: readonly string[];
    /** How many slots are unlocked. */
    slotCount?: number;
    /** Items the player marked as bought, which are not suggested again. */
    purchased?: readonly string[];
  }
): ItemSwap | null {
  const { slotItems, slotCount = ITEM_SLOT_COUNT, purchased = [], ...rest } = params;
  if (slotItems.length !== slotCount || slotCount < STARTING_SLOT_COUNT || rest.selfHeroId === null) return null;

  const scoreAll = (ownedItemNames: readonly string[]) =>
    (['early', 'mid', 'late'] as const).flatMap(
      (gameStage) =>
        computeOverlayCounterRecommendations({ ...rest, gameStage, ownedItemNames, limit: 99 })
          .recommendations
    );
  const unavailable = new Set([...slotItems, ...purchased, ...slotItems.flatMap(getAllComponents)]);
  const targets = scoreAll([...unavailable])
    .filter((i) => i.cost >= MIN_TARGET_COST)
    .sort((a, b) => b.score - a.score || a.cost - b.cost);
  // Locked slots mean the match is not late yet, when the most expensive items are out of reach
  const affordable = slotCount < ITEM_SLOT_COUNT && targets.find((i) => i.cost === MIN_TARGET_COST);
  const target = affordable || targets[0];
  if (!target) return null;

  // An item that already answers these enemies well is worth keeping
  const scoreOf = new Map(scoreAll([]).map((i) => [i.enName, i.score]));
  const components = getAllComponents(target.enName);
  const candidates = CHEAP_ITEMS.flatMap(([enName, , category, overallRate], index) => {
    if (!slotItems.includes(enName)) return [];
    const leaveRate = ITEM_LEAVE_RATE_BY_HERO[rest.selfHeroId as number]?.[index] ?? overallRate;
    const usefulness = Math.min(1, (scoreOf.get(enName) ?? 0) / target.score);
    return [
      {
        enName,
        category,
        leaveRate,
        isUpgrade: components.includes(enName),
        rank: leaveRate * (1 - usefulness / 2),
      },
    ];
  }).sort((a, b) => Number(b.isUpgrade) - Number(a.isUpgrade) || b.rank - a.rank);
  const out = candidates[0];
  if (!out || (!out.isUpgrade && out.rank < MIN_LEAVE_RATE)) return null;

  return {
    out: {
      enName: out.enName,
      name: rest.lang === 'en' ? out.enName : (OFFICIAL_ITEM_NAMES_JA[out.enName] ?? out.enName),
      category: out.category,
      imageUrl: findImageUrl(out.enName, rest.itemMap),
    },
    in: {
      enName: target.enName,
      name: target.name,
      category: target.category,
      imageUrl: target.imageUrl,
      cost: target.cost,
      purposeLabel: target.purposeLabel,
    },
    isUpgrade: out.isUpgrade,
    leaveRate: out.leaveRate,
  };
}
