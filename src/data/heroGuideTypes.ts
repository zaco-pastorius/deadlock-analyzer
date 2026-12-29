export type HeroGuideSlot = 'weapon' | 'vitality' | 'spirit';

export const HERO_BUILD_STYLES = [
  'weapon',
  'vitality',
  'spirit',
  'weapon_vitality',
  'weapon_spirit',
  'vitality_spirit',
] as const;
export type HeroBuildStyle = (typeof HERO_BUILD_STYLES)[number];

/** Difference against the same hero at the same minute with the same total spend. */
export interface StatDiff {
  /** Win rate, percentage points, with its standard error */
  win: number;
  winSe: number;
  /** Kills in the next five minutes, percent, with its standard error */
  kills: number;
  killsSe: number;
}

export interface HeroGuideStats {
  /** Difficulty shown in the game, 1 (easy) to 4 */
  complexity: number;
  matches: number;
  winPct: number;
  pickPct: number;
  kda: [number, number, number];
  /** Win rate in matches of under 25, 25-35, 35-45 and 45+ minutes */
  winByLength: { matches: number; winPct: number }[];
  /** Damage to heroes in minutes 0-9, 9-18, 18-27 and 27-36; 100 = average of all heroes */
  damageByPhase: number[];
  /** Souls at 9 minutes; 100 = average of all heroes */
  laneSouls: number;
  /** Players with 1-19, 20-99 and 100+ matches on the hero */
  winByExperience: { matches: number; winPct: number }[];
  /** Which category reaches 4,800 souls first */
  spikes: {
    slot: HeroGuideSlot;
    sharePct: number;
    minute: number;
    items: { id: number; pct: number }[];
    effect: StatDiff | null;
  }[];
  /** Commonly bought items of 3,200+ souls */
  powerItems: { id: number; pickPct: number; minute: number; effect: StatDiff | null }[];
  /**
   * Where the souls went by 20 minutes: one category with half or more, or else the top two.
   * Win rates are compared at an equal total spend.
   */
  builds: {
    style: HeroBuildStyle;
    matches: number;
    sharePct: number;
    winPct: number;
    winSe: number;
    items: { id: number; pct: number; minute: number }[];
  }[];
  maxFirst: { slot: number; sharePct: number; winPct: number }[];
  skillOrder: number[];
  /** Win rate against / with that hero, compared with what both win rates predict */
  strongVs: { id: number; diff: number }[];
  weakVs: { id: number; diff: number }[];
  mates: { id: number; diff: number }[];
}
