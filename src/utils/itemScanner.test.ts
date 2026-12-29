import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_COMPONENTS, ITEM_ICON_SIGNATURES } from '../data/itemIconSignatures';
import {
  addOwnItemsRead,
  buildIconTemplates,
  cropItemSlots,
  ICON_SIZE,
  NO_OWN_ITEMS,
  readOwnItems,
  SLOT_AREA,
  type SlotsRead,
} from './itemScanner';
import { OVERLAY_COUNTER_ITEM_NAMES } from './overlayCounter';

const templates = buildIconTemplates(ITEM_ICON_SIGNATURES, ITEM_COMPONENTS);
const { width, height } = SLOT_AREA;

function emptySlots(): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      rgba.set([60 + (x % 50), 70 + (y % 40), 110 + ((x + y) % 30), 255], (y * width + x) * 4);
    }
  }
  return rgba;
}

/** Draws an item the way the game does: a 54-pixel icon with a coloured top right corner. */
function drawItem(rgba: Uint8Array, slot: number, name: string, hiddenRows = 0): void {
  const signature = ITEM_ICON_SIGNATURES.find((s) => s[0] === name);
  assert.ok(signature, name);
  const pixels = Buffer.from(signature[2], 'base64');
  const left = 10 + (slot % 6) * 62;
  const top = 10 + Math.floor(slot / 6) * 62;
  for (let y = hiddenRows; y < 54; y += 1) {
    for (let x = 0; x < 54; x += 1) {
      const from =
        (Math.floor((y * ICON_SIZE) / 54) * ICON_SIZE + Math.floor((x * ICON_SIZE) / 54)) * 3;
      const color = x - y > 25 ? [240, 150, 20] : pixels.subarray(from, from + 3);
      rgba.set(color, ((top + y) * width + left + x) * 4);
    }
  }
}

test('every item icon is read back as itself', () => {
  for (let start = 0; start < ITEM_ICON_SIGNATURES.length; start += 12) {
    const names = ITEM_ICON_SIGNATURES.slice(start, start + 12).map((s) => s[0]);
    const rgba = emptySlots();
    names.forEach((name, slot) => drawItem(rgba, slot, name));
    assert.deepEqual(readOwnItems(rgba, width, height, templates).names, names);
  }
});

test('empty, covered or unexpected images give no items', () => {
  assert.deepEqual(readOwnItems(emptySlots(), width, height, templates).names, []);
  const covered = emptySlots();
  drawItem(covered, 0, 'Healbane', 27);
  assert.deepEqual(readOwnItems(covered, width, height, templates).names, []);
  assert.deepEqual(readOwnItems(new Uint8Array(16), 2, 2, templates).names, []);
  assert.equal(cropItemSlots(new Uint8Array(16), 2, 2), null);
});

test('the slots are cut out of a full screenshot at the right place', () => {
  const screen = new Uint8Array(1920 * 1080 * 4);
  screen[(946 * 1920 + 26) * 4] = 200;
  const slots = cropItemSlots(screen, 1920, 1080);
  assert.equal(slots?.length, width * height * 4);
  assert.equal(slots?.[(10 * width + 10) * 4], 200);
});

test('every recommended counter has an icon to recognise', () => {
  const known = new Set(ITEM_ICON_SIGNATURES.map((s) => s[0]));
  assert.deepEqual(OVERLAY_COUNTER_ITEM_NAMES.filter((name) => !known.has(name)), []);
});

const seen = (names: string[], extra: Partial<SlotsRead> = {}): SlotsRead => ({
  names,
  components: [],
  traces: [],
  isBarVisible: true,
  ...extra,
});

/** Feeds reads one after another and collects what was reported. */
function player() {
  let state = NO_OWN_ITEMS;
  return (read: SlotsRead, times = 1) => {
    const bought = new Set<string>();
    const sold: string[] = [];
    for (let i = 0; i < times; i += 1) {
      const result = addOwnItemsRead(state, read);
      state = result.state;
      result.bought.forEach((name) => bought.add(name));
      sold.push(...result.sold);
    }
    return { bought: [...bought], sold };
  };
}

test('the bar counts as visible when empty slots or items can be made out', () => {
  const rgba = emptySlots();
  assert.equal(readOwnItems(rgba, width, height, templates).isBarVisible, false);
  for (let slot = 0; slot < 12; slot += 1) {
    const left = 10 + (slot % 6) * 62;
    const top = 10 + Math.floor(slot / 6) * 62;
    for (let y = top; y < top + 54; y += 1) {
      for (let x = left; x < left + 54; x += 1) {
        const at = (y * width + x) * 4;
        rgba.set(rgba.subarray(at, at + 3).map((value) => value + 12), at);
      }
    }
  }
  assert.equal(readOwnItems(rgba, width, height, templates).isBarVisible, true);
});

test('an item counts after two reads in a row', () => {
  const read = player();
  assert.deepEqual(read(seen(['Healbane'])).bought, []);
  assert.deepEqual(read(seen(['Extra Regen'])).bought, []);
  assert.deepEqual(read(seen(['Extra Regen'])).bought, ['Extra Regen']);
});

test('a sold item is reported once, and again when bought back and sold', () => {
  const read = player();
  read(seen(['Healbane']), 2);
  assert.deepEqual(read(seen([])).sold, []);
  assert.deepEqual(read(seen([]), 5).sold, ['Healbane']);
  assert.deepEqual(read(seen(['Healbane']), 2).bought, ['Healbane']);
  assert.deepEqual(read(seen([]), 5).sold, ['Healbane']);

  read(seen(['Healbane', 'Grit', 'Leech']), 2);
  assert.deepEqual(read(seen(['Grit', 'Leech']), 5).sold, ['Healbane']);
});

test('an item that is hidden, greyed out or used up is not reported as sold', () => {
  const read = player();
  read(seen(['Extra Spirit', 'Cold Front', 'Grit']), 2);
  assert.deepEqual(read(seen([], { isBarVisible: false }), 20).sold, []);
  assert.deepEqual(read(seen(['Extra Spirit', 'Grit'], { traces: ['Cold Front'] }), 20).sold, []);

  const rgba = emptySlots();
  ['Improved Spirit', 'Cold Front', 'Grit'].forEach((name, slot) => drawItem(rgba, slot, name));
  const upgraded = readOwnItems(rgba, width, height, templates);
  assert.deepEqual(upgraded.components, ['Extra Spirit']);
  const result = read(upgraded, 5);
  assert.deepEqual(result.sold, []);
  assert.ok(result.bought.includes('Improved Spirit'));
});

test("a teammate's items shown while dead are held back", () => {
  const read = player();
  const own = ['Healbane', 'Extra Regen', 'Extra Stamina'];
  const teammate = ['Metal Skin', 'Extra Regen', 'Grit', 'Leech'];
  assert.deepEqual(read(seen(own), 2).bought, own);
  assert.deepEqual(read(seen(teammate), 20), { bought: [], sold: [] });
  assert.deepEqual(read(seen([...own, 'Toxic Bullets']), 3).bought, [...own, 'Toxic Bullets']);
  // A lasting difference means the known items were wrong
  assert.deepEqual(read(seen(teammate), 60).bought, teammate);
});
