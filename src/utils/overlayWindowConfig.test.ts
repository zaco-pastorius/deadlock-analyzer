import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getFoldedOverlayHeight } from './desktopBridge.ts';

interface WindowConfig {
  label: string;
  maximizable?: boolean;
}

const config = JSON.parse(
  readFileSync(new URL('../../src-tauri/tauri.conf.json', import.meta.url), 'utf8')
) as { app: { windows: WindowConfig[] } };

// Windows offers to snap (enlarge) any window with a maximize style that is dragged to a screen edge
test('overlay windows cannot be snapped, while the main window still can', () => {
  const maximizable = (label: string) =>
    config.app.windows.find((w) => w.label === label)?.maximizable ?? true;
  assert.equal(maximizable('overlay'), false);
  assert.equal(maximizable('counter'), false);
  assert.equal(maximizable('main'), true);
});

test('folding the lineup returns to the size before it was opened', () => {
  // Opened at 528 -> 730; picking enemies then made the lineup 400px tall
  const opened = { folded: 528, open: 730 };
  assert.equal(getFoldedOverlayHeight(730, 400, opened), 528);
  // A resize done while it was open is kept
  assert.equal(getFoldedOverlayHeight(780, 400, opened), 578);
  // The lineup was never folded before, so its measured height is used
  assert.equal(getFoldedOverlayHeight(730, 200, null), 530);
  assert.equal(getFoldedOverlayHeight(400, 300, null), 320);
});
