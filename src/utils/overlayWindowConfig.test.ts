import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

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
