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
  type SlotsRead,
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
function drawItem(
  rgba: Uint8Array,
  slot: number,
  name: string,
  hiddenRows = 0,
  barTop = 50
): void {
  const signature = ITEM_ICON_SIGNATURES.find((s) => s[0] === name);
  assert.ok(signature, name);
  const pixels = Buffer.from(signature[2], 'base64');
  const left = 10 + (slot % 6) * 62;
  const top = barTop + Math.floor(slot / 6) * 62;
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
    for (const isShopOpen of [false, true]) {
      const rgba = emptySlots();
      names.forEach((name, slot) => drawItem(rgba, slot, name, 0, isShopOpen ? 10 : 50));
      const read = readOwnItems(rgba, width, height, templates);
      assert.deepEqual(read.names, names);
      assert.equal(read.isShopOpen, isShopOpen);
    }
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
  assert.equal(slots?.[(50 * width + 10) * 4], 200);
});

test('every recommended counter has an icon to recognise', () => {
  const known = new Set(ITEM_ICON_SIGNATURES.map((s) => s[0]));
  assert.deepEqual(OVERLAY_COUNTER_ITEM_NAMES.filter((name) => !known.has(name)), []);
});

const seen = (names: string[], extra: Partial<SlotsRead> = {}): SlotsRead => ({
  names,
  components: [],
  traces: [],
  emptySlots: 6,
  lockedSlots: 0,
  isBarVisible: true,
  isShopOpen: false,
  ...extra,
});

/** Feeds reads one after another and collects what was reported. */
function player() {
  let state = NO_OWN_ITEMS;
  return (read: SlotsRead, times = 1) => {
    const owned = new Set<string>();
    const changed: string[] = [];
    for (let i = 0; i < times; i += 1) {
      const result = addOwnItemsRead(state, read);
      state = result.state;
      result.owned.forEach((name) => owned.add(name));
      changed.push(...result.changed);
    }
    return { owned: [...owned].sort(), changed: changed.sort() };
  };
}

test('the bar counts as visible when empty slots or items can be made out', () => {
  const rgba = emptySlots();
  assert.equal(readOwnItems(rgba, width, height, templates).isBarVisible, false);
  for (let slot = 0; slot < 12; slot += 1) {
    const left = 10 + (slot % 6) * 62;
    const top = 50 + Math.floor(slot / 6) * 62;
    for (let y = top; y < top + 54; y += 1) {
      for (let x = left; x < left + 54; x += 1) {
        const at = (y * width + x) * 4;
        rgba.set(rgba.subarray(at, at + 3).map((value) => value + 12), at);
      }
    }
  }
  assert.equal(readOwnItems(rgba, width, height, templates).isBarVisible, true);
});

test('an item counts after two reads in a row, even while another one flickers', () => {
  const read = player();
  assert.deepEqual(read(seen(['Healbane'])).owned, []);
  assert.deepEqual(read(seen(['Extra Regen'])).owned, []);
  assert.deepEqual(read(seen(['Extra Regen', 'Grit'])).owned, ['Extra Regen']);
  assert.deepEqual(read(seen(['Extra Regen'])).changed, []);
});

test('a sold item is reported once, and again when bought back and sold', () => {
  const read = player();
  read(seen(['Healbane']), 2);
  assert.deepEqual(read(seen([])).changed, []);
  assert.deepEqual(read(seen([]), 5).changed, ['Healbane']);
  assert.deepEqual(read(seen(['Healbane']), 5).changed, ['Healbane']);
  assert.deepEqual(read(seen([]), 5).changed, ['Healbane']);

  read(seen(['Healbane', 'Grit', 'Leech']), 2);
  assert.deepEqual(read(seen(['Grit', 'Leech']), 5).changed, ['Healbane']);
});

test('the shop shows a sale at once and is believed even when everything changed', () => {
  const read = player();
  const shop = { isShopOpen: true };
  read(seen(['Healbane', 'Grit', 'Leech']), 2);
  assert.deepEqual(read(seen(['Grit', 'Leech'], shop)).changed, ['Healbane']);
  assert.deepEqual(read(seen(['Healbane', 'Grit', 'Leech'], shop), 2).changed, ['Healbane']);
  const result = read(seen(['Metal Skin', 'Decay'], shop), 2);
  assert.deepEqual(result.owned, ['Decay', 'Metal Skin']);
  assert.deepEqual(result.changed, ['Decay', 'Grit', 'Healbane', 'Leech', 'Metal Skin']);
});

test('an item that is hidden, greyed out or used up is not reported as sold', () => {
  const read = player();
  read(seen(['Extra Spirit', 'Cold Front', 'Grit']), 2);
  assert.deepEqual(read(seen([], { isBarVisible: false }), 20).changed, []);
  assert.deepEqual(read(seen(['Extra Spirit', 'Grit'], { traces: ['Cold Front'] }), 20).changed, []);

  const rgba = emptySlots();
  ['Improved Spirit', 'Cold Front', 'Grit'].forEach((name, slot) => drawItem(rgba, slot, name));
  const upgraded = readOwnItems(rgba, width, height, templates);
  assert.deepEqual(upgraded.components, ['Extra Spirit']);
  assert.deepEqual(read(upgraded, 5).changed, ['Improved Spirit']);
});

test("a teammate's items shown while dead are held back", () => {
  const read = player();
  const own = ['Extra Regen', 'Extra Stamina', 'Healbane'];
  const teammate = ['Extra Regen', 'Grit', 'Leech', 'Metal Skin'];
  assert.deepEqual(read(seen(own), 2).owned, own);
  assert.deepEqual(read(seen(teammate), 20), { owned: [], changed: [] });
  assert.deepEqual(read(seen([...own, 'Decay']), 3).owned, ['Decay', ...own]);
  // A lasting difference means the known items were wrong
  assert.deepEqual(read(seen(teammate), 60).owned, teammate);
});

test('active items are read at every point of their cooldown', () => {
  const active = ITEM_ICON_SIGNATURES.filter((s) => s[1] === 1).map((s) => s[0]);
  for (const turn of [0.05, 0.2, 0.5, 0.75, 0.95]) {
    for (let start = 0; start < active.length; start += 12) {
      const names = active.slice(start, start + 12);
      const rgba = emptySlots();
      names.forEach((name, slot) => {
        drawItem(rgba, slot, name);
        const left = 10 + (slot % 6) * 62;
        const top = 50 + Math.floor(slot / 6) * 62;
        for (let y = 0; y < 54; y += 1) {
          for (let x = 0; x < 54; x += 1) {
            const angle = (Math.atan2(x - 26.5, 26.5 - y) / (2 * Math.PI) + 1) % 1;
            if (x - y > 25 || angle < turn) continue;
            const at = ((top + y) * width + left + x) * 4;
            rgba.set(rgba.subarray(at, at + 3).map((value) => value * 0.3), at);
          }
        }
      });
      assert.deepEqual(readOwnItems(rgba, width, height, templates).names, names, `${turn}`);
    }
  }
});

test('only items sold while no slot was free count as given up', () => {
  let state = NO_OWN_ITEMS;
  const read = (names: string[], emptySlots: number, isShopOpen = false) => {
    const result = addOwnItemsRead(state, seen(names, { emptySlots, isShopOpen }));
    state = result.state;
    return result.givenUp;
  };
  const rest = ITEM_ICON_SIGNATURES.slice(0, 10).map((s) => s[0]);
  read([...rest, 'Grit', 'Healbane'], 0);
  read([...rest, 'Grit', 'Healbane'], 0);
  assert.equal(state.isFull, true);
  // Two sold in one visit to the shop
  assert.deepEqual(read([...rest, 'Healbane'], 1, true), ['Grit']);
  assert.deepEqual(read(rest, 2, true), ['Healbane']);
  assert.equal(state.isFull, false);
  read([...rest, 'Leech'], 1);
  read([...rest, 'Leech'], 1);
  read(rest, 2);
  assert.deepEqual(read(rest, 2), []);
  assert.equal(state.known.includes('Leech'), false);
});

/** Draws a free slot, or a locked one with the padlock the game shows. */
function drawFreeSlot(rgba: Uint8Array, slot: number, isLocked: boolean, barTop = 50): void {
  const left = 10 + (slot % 6) * 62;
  const top = barTop + Math.floor(slot / 6) * 62;
  for (let y = 0; y < 54; y += 1) {
    for (let x = 0; x < 54; x += 1) {
      const isBody = y >= 27 && y <= 39 && x >= 16 && x <= 37;
      const inArch = y >= 13 && y <= 24 && x >= 20 && x <= 33;
      const inHole = y >= 17 && x >= 24 && x <= 29;
      const light = isLocked && (isBody || (inArch && !inHole)) ? 30 : 12;
      const at = ((top + y) * width + left + x) * 4;
      rgba.set(rgba.subarray(at, at + 3).map((value) => value + light), at);
    }
  }
}

test('locked slots are told apart from free ones', () => {
  const names = ITEM_ICON_SIGNATURES.slice(0, 9).map((s) => s[0]);
  const order = [0, 1, 2, 3, 4, 6, 7, 8, 9];
  for (const barTop of [50, 10]) {
    const rgba = emptySlots();
    order.forEach((slot, i) => drawItem(rgba, slot, names[i], 0, barTop));
    [5, 10, 11].forEach((slot) => drawFreeSlot(rgba, slot, slot !== 10, barTop));
    const read = readOwnItems(rgba, width, height, templates);
    assert.deepEqual([read.names.length, read.emptySlots, read.lockedSlots], [9, 1, 2]);
  }
});

test('nine items with three padlocks are a full bar, even if a padlock is hard to see for a moment', () => {
  const names = ITEM_ICON_SIGNATURES.slice(0, 9).map((s) => s[0]);
  let state = NO_OWN_ITEMS;
  const read = (emptySlots: number, lockedSlots: number, times = 1) => {
    for (let i = 0; i < times; i += 1) {
      state = addOwnItemsRead(state, seen(names, { emptySlots, lockedSlots })).state;
    }
    return [state.isFull, state.lockedSlots];
  };
  assert.deepEqual(read(0, 3, 2), [true, 3]);
  assert.deepEqual(read(1, 2, 2), [true, 3]);
  assert.deepEqual(read(0, 3), [true, 3]);
  assert.deepEqual(read(1, 2, 5), [false, 2]);
});
