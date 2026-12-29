/** Reads the player's own items from the 2x6 item slots at the bottom left of the game screen. */

export const ICON_SIZE = 16;

/** The captured area and the slots inside it, in pixels of a 1080-pixel-tall screen. */
export const SLOT_AREA = { x: 16, bottom: 144, width: 384, height: 136 };
const SLOT = { x: 10, y: 10, size: 54, pitch: 62, columns: 6, rows: 2 };

/** Real icons score 0.98 or more on the sample screens; anything else stays below 0.89. */
const MIN_SCORE = 0.94;
const MIN_LEAD = 0.05;
/** Slots scoring below this at the expected spot are empty, so no finer search is made. */
const MIN_ROUGH_SCORE = 0.7;
const MAX_SHIFT = 2;

/** How many reads in a row may disagree with the known items before they are believed. */
const DISAGREEING_READS_LIMIT = 40;

export interface IconTemplate {
  name: string;
  isRound: boolean;
  vector: Float32Array;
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

export function buildIconTemplates(
  signatures: readonly (readonly [string, 0 | 1, string])[]
): IconTemplate[] {
  return signatures.map(([name, round, base64]) => {
    const pixels = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    return { name, isRound: round === 1, vector: toVector(pixels, round === 1) };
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

/** The item in one slot, or null when it is empty, hidden or not clear enough. */
function readSlot(
  rgba: Uint8Array,
  imageWidth: number,
  x: number,
  y: number,
  templates: IconTemplate[]
): string | null {
  const scores = new Float32Array(templates.length).fill(-1);
  const sampleAt = (dx: number, dy: number) =>
    raiseScores(
      scores,
      sampleIcon(rgba, imageWidth, x + dx, y + dy, SLOT.size, SLOT.size),
      templates
    );
  sampleAt(0, 0);
  if (Math.max(...scores) < MIN_ROUGH_SCORE) return null;
  for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy += 1) {
    for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx += 1) {
      if (dx !== 0 || dy !== 0) sampleAt(dx, dy);
    }
  }
  let best = 0;
  let second = -1;
  for (let i = 1; i < scores.length; i += 1) {
    if (scores[i] > scores[best]) {
      second = scores[best];
      best = i;
    } else if (scores[i] > second) second = scores[i];
  }
  return scores[best] >= MIN_SCORE && scores[best] - second >= MIN_LEAD
    ? templates[best].name
    : null;
}

/** English names of the items that can be read with confidence from a SLOT_AREA image. */
export function readOwnItems(
  rgba: Uint8Array,
  width: number,
  height: number,
  templates: IconTemplate[]
): string[] {
  if (width !== SLOT_AREA.width || height !== SLOT_AREA.height || templates.length === 0) return [];
  const names = new Set<string>();
  for (let row = 0; row < SLOT.rows; row += 1) {
    for (let col = 0; col < SLOT.columns; col += 1) {
      const name = readSlot(
        rgba,
        width,
        SLOT.x + col * SLOT.pitch,
        SLOT.y + row * SLOT.pitch,
        templates
      );
      if (name) names.add(name);
    }
  }
  return [...names];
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
}

export const NO_OWN_ITEMS: OwnItemsState = { known: [], previousRead: [], disagreeingReads: 0 };

/**
 * Takes in one read. Items count once two reads in a row show the same set. While dead, the game
 * may show a teammate instead, so a read that lacks most of the known items is held back.
 */
export function addOwnItemsRead(
  state: OwnItemsState,
  read: string[]
): { state: OwnItemsState; confirmed: string[] } {
  const isStable =
    read.length > 0 &&
    read.length === state.previousRead.length &&
    read.every((name) => state.previousRead.includes(name));
  if (!isStable) return { state: { ...state, previousRead: read }, confirmed: [] };
  const shared = read.filter((name) => state.known.includes(name)).length;
  if (shared * 2 < state.known.length && state.disagreeingReads < DISAGREEING_READS_LIMIT) {
    return { state: { ...state, disagreeingReads: state.disagreeingReads + 1 }, confirmed: [] };
  }
  return { state: { known: read, previousRead: read, disagreeingReads: 0 }, confirmed: read };
}
