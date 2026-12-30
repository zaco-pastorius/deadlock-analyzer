import { ITEM_COMPONENTS } from '../data/itemComponents';

/** Reads the player's own items from the 2x6 item slots at the bottom left of the game screen. */

export const ICON_SIZE = 16;

/** The captured area and the slots inside it, in pixels of a 1080-pixel-tall screen. */
export const SLOT_AREA = { x: 16, bottom: 184, width: 384, height: 176 };
/** Top of the slots in the area. The game moves them up by 40 pixels while the shop is open. */
const SLOT_TOP = { match: 50, shop: 10 };
const SLOT = { x: 10, size: 54, pitch: 62, columns: 6, rows: 2 };

/** Real icons score 0.98 or more on the sample screens; anything else stays below 0.89. */
const MIN_SCORE = 0.94;
const MIN_LEAD = 0.05;
/** Slots scoring below this at the expected spot are empty, so no finer search is made. */
const MIN_ROUGH_SCORE = 0.7;
const MAX_SHIFT = 2;

/**
 * An active item on cooldown is darkened in a wedge that shrinks clockwise towards 12 o'clock.
 * Its colours there are about this share of the normal ones.
 */
const COOLDOWN_BRIGHTNESS = 0.3;
const COOLDOWN_STEPS = 48;
/** Real icons on cooldown score 0.98; other images stay below 0.87 even when brightened. */
const MIN_COOLDOWN_SCORE = 0.92;

/** An item scoring this much in any slot may still be there, greyed out or partly hidden. */
const MIN_TRACE_SCORE = 0.6;
/** Empty slots are slightly brighter than the gaps around them, on all four sides. */
const EMPTY_EDGE = { min: 1, max: 35 };
const MIN_EMPTY_SLOTS_FOR_VISIBLE_BAR = 6;
/** Padlocks of locked slots score 0.64 or more on the sample screens, empty slots up to 0.33. */
const MIN_LOCK_SCORE = 0.55;
/** A moving background can hide a padlock for a moment, so this many reads must miss it. */
const READS_TO_UNLOCK = 4;
/** How many reads in a row must miss an item before it counts as sold outside the shop. */
const READS_TO_SELL = 2;
/** Fewer clear items than this may be something else drawn over the slots. */
const MIN_ITEMS_FOR_FULL_BAR = 6;

/** How many reads in a row may disagree with the known items before they are believed. */
const DISAGREEING_READS_LIMIT = 40;

export interface IconTemplate {
  name: string;
  isRound: boolean;
  vector: Float32Array;
  /** Everything used up on the way to this item. */
  components: string[];
}

export interface SlotsRead {
  /** English names of the items read with confidence. */
  names: string[];
  /** Items used up when the ones above were bought. */
  components: string[];
  /** Items that may be in a slot without being clear enough. */
  traces: string[];
  /** Free slots, which can take another item. */
  emptySlots: number;
  /** Slots that show a padlock because the team has not earned them yet. */
  lockedSlots: number;
  /** False when something such as a menu may cover the slots. */
  isBarVisible: boolean;
  /** The shop always shows the player's own items, never a teammate's. */
  isShopOpen: boolean;
}

/** Averages an area of the image down to ICON_SIZE x ICON_SIZE RGB values. */
export function sampleIcon(
  rgba: Uint8Array,
  imageWidth: number,
  left: number,
  top: number,
  width: number,
  height: number
): Float32Array {
  const out = new Float32Array(ICON_SIZE * ICON_SIZE * 3);
  for (let row = 0; row < ICON_SIZE; row += 1) {
    const y0 = top + (row * height) / ICON_SIZE;
    const y1 = top + ((row + 1) * height) / ICON_SIZE;
    for (let col = 0; col < ICON_SIZE; col += 1) {
      const x0 = left + (col * width) / ICON_SIZE;
      const x1 = left + ((col + 1) * width) / ICON_SIZE;
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      for (let y = Math.floor(y0); y < y1; y += 1) {
        const wy = Math.min(y1, y + 1) - Math.max(y0, y);
        for (let x = Math.floor(x0); x < x1; x += 1) {
          const weight = wy * (Math.min(x1, x + 1) - Math.max(x0, x));
          const at = (y * imageWidth + x) * 4;
          r += rgba[at] * weight;
          g += rgba[at + 1] * weight;
          b += rgba[at + 2] * weight;
          total += weight;
        }
      }
      const to = (row * ICON_SIZE + col) * 3;
      out[to] = r / total;
      out[to + 1] = g / total;
      out[to + 2] = b / total;
    }
  }
  return out;
}

/** Pixels that belong to the artwork: the game draws a coloured corner over the top right. */
function artworkPixels(isRound: boolean): number[] {
  const pixels: number[] = [];
  for (let row = 0; row < ICON_SIZE; row += 1) {
    for (let col = 0; col < ICON_SIZE; col += 1) {
      const x = col / (ICON_SIZE - 1);
      const y = row / (ICON_SIZE - 1);
      if (x - y >= 0.38) continue;
      if (isRound && Math.hypot(x - 0.5, y - 0.5) >= 0.47) continue;
      pixels.push(row * ICON_SIZE + col);
    }
  }
  return pixels;
}

const SQUARE_PIXELS = artworkPixels(false);
const ROUND_PIXELS = artworkPixels(true);

/** Removes each colour channel's mean and scales to length 1, so brightness does not matter. */
function toVector(icon: ArrayLike<number>, isRound: boolean): Float32Array {
  const pixels = isRound ? ROUND_PIXELS : SQUARE_PIXELS;
  const vector = new Float32Array(pixels.length * 3);
  let squares = 0;
  for (let c = 0; c < 3; c += 1) {
    let mean = 0;
    for (const p of pixels) mean += icon[p * 3 + c];
    mean /= pixels.length;
    pixels.forEach((p, i) => {
      const value = icon[p * 3 + c] - mean;
      vector[i * 3 + c] = value;
      squares += value * value;
    });
  }
  const length = Math.sqrt(squares) || 1;
  return vector.map((value) => value / length);
}

/** Everything used up on the way to an item. */
export function getAllComponents(enName: string): string[] {
  return (ITEM_COMPONENTS[enName] ?? []).flatMap((c) => [c, ...getAllComponents(c)]);
}

export function buildIconTemplates(
  signatures: readonly (readonly [string, 0 | 1, string])[]
): IconTemplate[] {
  return signatures.map(([name, round, base64]) => {
    const pixels = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    return {
      name,
      isRound: round === 1,
      vector: toVector(pixels, round === 1),
      components: getAllComponents(name),
    };
  });
}

let templatesPromise: Promise<IconTemplate[]> | null = null;

export function loadIconTemplates(): Promise<IconTemplate[]> {
  templatesPromise ??= import('../data/itemIconSignatures').then((m) =>
    buildIconTemplates(m.ITEM_ICON_SIGNATURES)
  );
  return templatesPromise;
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
}

function raiseScores(scores: Float32Array, icon: Float32Array, templates: IconTemplate[]): void {
  const square = toVector(icon, false);
  const round = toVector(icon, true);
  templates.forEach((t, i) => {
    scores[i] = Math.max(scores[i], dot(t.vector, t.isRound ? round : square));
  });
}

/**
 * For each size of the cooldown wedge, what to multiply every pixel by to undo the darkening.
 * Pixels on the edge of the wedge are only partly dark.
 */
const COOLDOWN_GAINS = Array.from({ length: COOLDOWN_STEPS - 1 }, (_, step) => {
  const wedgeStart = (step + 1) / COOLDOWN_STEPS;
  const parts = 4;
  return Array.from({ length: ICON_SIZE * ICON_SIZE }, (_, pixel) => {
    let dark = 0;
    for (let part = 0; part < parts * parts; part += 1) {
      const x = (pixel % ICON_SIZE) + ((part % parts) + 0.5) / parts - ICON_SIZE / 2;
      const y =
        Math.floor(pixel / ICON_SIZE) + (Math.floor(part / parts) + 0.5) / parts - ICON_SIZE / 2;
      // 0 at 12 o'clock, clockwise up to 1
      if ((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1 >= wedgeStart) dark += 1;
    }
    return 1 / (1 - (dark / (parts * parts)) * (1 - COOLDOWN_BRIGHTNESS));
  });
});

/** Scores the active items as if the icon were on cooldown, at the wedge that fits best. */
function readCoolingDownSlot(
  icons: Float32Array[],
  templates: IconTemplate[]
): { best: number; score: number; second: number } {
  const scores = new Float32Array(templates.length).fill(-1);
  for (const icon of icons) {
    for (const gains of COOLDOWN_GAINS) {
      const vector = toVector(
        icon.map((value, i) => value * gains[Math.floor(i / 3)]),
        true
      );
      templates.forEach((t, i) => {
        if (t.isRound) scores[i] = Math.max(scores[i], dot(t.vector, vector));
      });
    }
  }
  return pickBest(scores);
}

function pickBest(scores: Float32Array): { best: number; score: number; second: number } {
  let best = 0;
  let second = -1;
  for (let i = 1; i < scores.length; i += 1) {
    if (scores[i] > scores[best]) {
      second = scores[best];
      best = i;
    } else if (scores[i] > second) second = scores[i];
  }
  return { best, score: scores[best], second };
}

function brightness(rgba: Uint8Array, imageWidth: number, x: number, y: number): number {
  const at = (y * imageWidth + x) * 4;
  return rgba[at] * 0.3 + rgba[at + 1] * 0.59 + rgba[at + 2] * 0.11;
}

function looksEmpty(rgba: Uint8Array, imageWidth: number, x: number, y: number): boolean {
  const last = SLOT.size - 1;
  const steps: number[][] = [[], [], [], []];
  for (let i = 8; i < SLOT.size - 8; i += 1) {
    const at = (dx: number, dy: number) => brightness(rgba, imageWidth, x + dx, y + dy);
    steps[0].push(at(2, i) - at(-3, i));
    steps[1].push(at(last - 2, i) - at(last + 3, i));
    steps[2].push(at(i, 2) - at(i, -3));
    steps[3].push(at(i, last - 2) - at(i, last + 3));
  }
  return steps.every((step) => {
    const median = step.sort((a, b) => a - b)[step.length >> 1];
    return median >= EMPTY_EDGE.min && median <= EMPTY_EDGE.max;
  });
}

/** The padlock the game draws in the middle of a locked slot: a body and a shackle above it. */
const LOCK_AREA = { from: 8, to: 46 };
function isLockPixel(x: number, y: number): boolean {
  if (y >= 27) return y <= 39 && x >= 16 && x <= 37;
  if (y > 24) return false;
  const fromCenter = Math.hypot(x - 26.5, Math.min(0, y - 20));
  return fromCenter >= 3.7 && fromCenter <= 7.2;
}

function looksLocked(rgba: Uint8Array, imageWidth: number, x: number, y: number): boolean {
  const lock: number[] = [];
  const seen: number[] = [];
  for (let dy = LOCK_AREA.from; dy < LOCK_AREA.to; dy += 1) {
    for (let dx = LOCK_AREA.from; dx < LOCK_AREA.to; dx += 1) {
      lock.push(isLockPixel(dx, dy) ? 1 : 0);
      seen.push(brightness(rgba, imageWidth, x + dx, y + dy));
    }
  }
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const lockMean = mean(lock);
  const seenMean = mean(seen);
  let shared = 0;
  let lockSquares = 0;
  let seenSquares = 0;
  for (let i = 0; i < lock.length; i += 1) {
    const a = lock[i] - lockMean;
    const b = seen[i] - seenMean;
    shared += a * b;
    lockSquares += a * a;
    seenSquares += b * b;
  }
  return seenSquares > 0 && shared / Math.sqrt(lockSquares * seenSquares) >= MIN_LOCK_SCORE;
}

/** The item in one slot, if clear enough, and the items it might be otherwise. */
function readSlot(
  rgba: Uint8Array,
  imageWidth: number,
  x: number,
  y: number,
  templates: IconTemplate[]
): { name: string | null; traces: string[] } {
  const scores = new Float32Array(templates.length).fill(-1);
  const icons: Float32Array[] = [];
  const sampleAt = (dx: number, dy: number) => {
    const icon = sampleIcon(rgba, imageWidth, x + dx, y + dy, SLOT.size, SLOT.size);
    icons.push(icon);
    raiseScores(scores, icon, templates);
  };
  sampleAt(0, 0);
  const traces = templates.filter((_, i) => scores[i] >= MIN_TRACE_SCORE).map((t) => t.name);
  if (Math.max(...scores) >= MIN_ROUGH_SCORE) {
    for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy += 1) {
      for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx += 1) {
        if (dx !== 0 || dy !== 0) sampleAt(dx, dy);
      }
    }
    const { best, score, second } = pickBest(scores);
    if (score >= MIN_SCORE && score - second >= MIN_LEAD) {
      return { name: templates[best].name, traces };
    }
  }
  if (looksEmpty(rgba, imageWidth, x, y) || looksLocked(rgba, imageWidth, x, y)) {
    return { name: null, traces };
  }
  const { best, score, second } = readCoolingDownSlot(icons, templates);
  const isClear = score >= MIN_COOLDOWN_SCORE && score - second >= MIN_LEAD;
  return { name: isClear ? templates[best].name : null, traces };
}

function readBar(
  rgba: Uint8Array,
  width: number,
  top: number,
  templates: IconTemplate[]
): { names: Set<string>; traces: Set<string>; emptySlots: number; lockedSlots: number } {
  const names = new Set<string>();
  const traces = new Set<string>();
  let emptySlots = 0;
  let lockedSlots = 0;
  for (let row = 0; row < SLOT.rows; row += 1) {
    for (let col = 0; col < SLOT.columns; col += 1) {
      const x = SLOT.x + col * SLOT.pitch;
      const y = top + row * SLOT.pitch;
      const slot = readSlot(rgba, width, x, y, templates);
      if (slot.name) names.add(slot.name);
      else if (looksLocked(rgba, width, x, y)) lockedSlots += 1;
      else if (looksEmpty(rgba, width, x, y)) emptySlots += 1;
      else slot.traces.forEach((name) => traces.add(name));
    }
  }
  return { names, traces, emptySlots, lockedSlots };
}

/** Reads a SLOT_AREA image. */
export function readOwnItems(
  rgba: Uint8Array,
  width: number,
  height: number,
  templates: IconTemplate[]
): SlotsRead {
  if (width !== SLOT_AREA.width || height !== SLOT_AREA.height || templates.length === 0) {
    return { names: [], components: [], traces: [], emptySlots: 0, lockedSlots: 0, isBarVisible: false, isShopOpen: false };
  }
  const inMatch = readBar(rgba, width, SLOT_TOP.match, templates);
  const inShop = readBar(rgba, width, SLOT_TOP.shop, templates);
  const isShopBetter =
    inShop.names.size > inMatch.names.size ||
    (inShop.names.size === inMatch.names.size &&
      inShop.emptySlots + inShop.lockedSlots > inMatch.emptySlots + inMatch.lockedSlots);
  const { names, traces, emptySlots, lockedSlots } = isShopBetter ? inShop : inMatch;
  const isBarVisible =
    names.size > 0 || emptySlots + lockedSlots >= MIN_EMPTY_SLOTS_FOR_VISIBLE_BAR;
  return {
    names: [...names],
    components: templates.filter((t) => names.has(t.name)).flatMap((t) => t.components),
    traces: [...traces],
    emptySlots,
    lockedSlots,
    isBarVisible,
    isShopOpen: isShopBetter && isBarVisible,
  };
}

/** Cuts the slot area out of a full screenshot. Only 1920x1080 is supported; others give null. */
export function cropItemSlots(rgba: Uint8Array, width: number, height: number): Uint8Array | null {
  if (width !== 1920 || height !== 1080) return null;
  const out = new Uint8Array(SLOT_AREA.width * SLOT_AREA.height * 4);
  for (let row = 0; row < SLOT_AREA.height; row += 1) {
    const from = ((height - SLOT_AREA.bottom + row) * width + SLOT_AREA.x) * 4;
    out.set(rgba.subarray(from, from + SLOT_AREA.width * 4), row * SLOT_AREA.width * 4);
  }
  return out;
}

export interface OwnItemsState {
  /** Items believed to be the player's own. */
  known: string[];
  previousRead: string[];
  disagreeingReads: number;
  /** How many reads in a row each known item has been missing. */
  missing: Record<string, number>;
  /** Items last seen while no slot was free; selling one of these makes room for another. */
  crowded: string[];
  /** Whether the last read showed the bar without a free slot. */
  isFull: boolean;
  lockedSlots: number;
  /** How many reads in a row showed fewer padlocks than are known. */
  unlockReads: number;
}

export const NO_OWN_ITEMS: OwnItemsState = {
  known: [],
  previousRead: [],
  disagreeingReads: 0,
  missing: {},
  crowded: [],
  isFull: false,
  lockedSlots: 0,
  unlockReads: 0,
};

/**
 * Takes in one read. An item counts once two reads in a row show it. While dead, the game may show
 * a teammate instead, so a read that lacks most of the known items is held back, unless it shows
 * nothing else or the shop is open. Items gone from a visible bar were sold, or used up for a
 * bigger item. `owned` is what the player has, `changed` what was just bought or sold, and `givenUp`
 * the sold items that had to make room because every slot was taken.
 */
export function addOwnItemsRead(
  state: OwnItemsState,
  read: SlotsRead
): { state: OwnItemsState; owned: string[]; changed: string[]; givenUp: string[] } {
  const { names } = read;
  const next: OwnItemsState = { ...state, previousRead: names, missing: {} };
  const shared = names.filter((name) => state.known.includes(name)).length;
  const mayBeTeammate =
    !read.isShopOpen && shared < names.length && shared * 2 < state.known.length;
  if (mayBeTeammate && state.disagreeingReads < DISAGREEING_READS_LIMIT) {
    next.disagreeingReads += 1;
    return { state: next, owned: [], changed: [], givenUp: [] };
  }

  const owned = names.filter((name) => state.previousRead.includes(name));
  const changed = owned.filter((name) => !state.known.includes(name));
  const givenUp: string[] = [];
  const kept = state.known.filter((name) => {
    if (names.includes(name)) return true;
    if (!read.isBarVisible || read.traces.includes(name)) return true;
    const reads = (state.missing[name] ?? 0) + 1;
    if (!read.isShopOpen && reads < READS_TO_SELL) {
      next.missing[name] = reads;
      return true;
    }
    if (!read.components.includes(name)) {
      changed.push(name);
      if (state.crowded.includes(name)) givenUp.push(name);
    }
    return false;
  });
  next.known = [...new Set([...kept, ...owned])];
  if (read.isBarVisible) {
    // Slots never lock again, so a padlock that is gone for a moment was only hard to see
    const unlocked = state.lockedSlots - read.lockedSlots;
    const isStillLocked =
      unlocked > 0 &&
      read.emptySlots >= unlocked &&
      !read.isShopOpen &&
      state.unlockReads + 1 < READS_TO_UNLOCK;
    next.unlockReads = isStillLocked ? state.unlockReads + 1 : 0;
    next.lockedSlots = isStillLocked ? state.lockedSlots : read.lockedSlots;
    const freeSlots = isStillLocked ? read.emptySlots - unlocked : read.emptySlots;
    next.isFull = freeSlots === 0 && names.length >= MIN_ITEMS_FOR_FULL_BAR;
    if (next.isFull) next.crowded = next.known;
    // Several items may be sold in one visit to the shop before the new ones are bought
    else if (!read.isShopOpen) next.crowded = state.crowded.filter((n) => !names.includes(n));
  }
  // Kept while a long disagreement is being settled, which takes more than one read
  if (!mayBeTeammate && names.length > 0) next.disagreeingReads = 0;
  return { state: next, owned, changed, givenUp };
}
