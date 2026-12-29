import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_ICON_SIGNATURES } from '../data/itemIconSignatures';
import {
  addOwnItemsRead,
  buildIconTemplates,
  cropItemSlots,
  ICON_SIZE,
  NO_OWN_ITEMS,
  readOwnItems,
  SLOT_AREA,
} from './itemScanner';
import { OVERLAY_COUNTER_ITEM_NAMES } from './overlayCounter';

const templates = buildIconTemplates(ITEM_ICON_SIGNATURES);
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
    assert.deepEqual(readOwnItems(rgba, width, height, templates), names);
  }
});

test('empty, covered or unexpected images give no items', () => {
  assert.deepEqual(readOwnItems(emptySlots(), width, height, templates), []);
  const covered = emptySlots();
  drawItem(covered, 0, 'Healbane', 27);
  assert.deepEqual(readOwnItems(covered, width, height, templates), []);
  assert.deepEqual(readOwnItems(new Uint8Array(16), 2, 2, templates), []);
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

test('an item counts after two reads in a row', () => {
  const first = addOwnItemsRead(NO_OWN_ITEMS, ['Healbane']);
  assert.deepEqual(first.confirmed, []);
  assert.deepEqual(addOwnItemsRead(first.state, ['Extra Regen']).confirmed, []);
  assert.deepEqual(addOwnItemsRead(first.state, ['Healbane']).confirmed, ['Healbane']);
});

test("a teammate's items shown while dead are held back", () => {
  let state = NO_OWN_ITEMS;
  const read = (names: string[]) => {
    const result = addOwnItemsRead(state, names);
    state = result.state;
    return result.confirmed;
  };
  const own = ['Healbane', 'Extra Regen', 'Extra Stamina'];
  const teammate = ['Metal Skin', 'Extra Regen', 'Grit', 'Leech'];
  read(own);
  assert.deepEqual(read(own), own);
  for (let i = 0; i < 20; i += 1) assert.deepEqual(read(teammate), []);
  read([]);
  read([...own, 'Toxic Bullets']);
  assert.deepEqual(read([...own, 'Toxic Bullets']), [...own, 'Toxic Bullets']);
  // A lasting difference means the known items were wrong
  let believed: string[] = [];
  for (let i = 0; i < 60 && believed.length === 0; i += 1) believed = read(teammate);
  assert.deepEqual(believed, teammate);
});
