import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_RELEASE_DOWNLOAD_PREFIX,
  checkForDesktopUpdate,
  compareSemver,
  extractSha256Hex,
  isNewerVersion,
  isUpdateSnoozed,
  parseSemver,
  selectWindowsInstallerAsset,
  snoozeUpdate,
  UPDATE_SNOOZE_MS,
} from './desktopUpdate.ts';

test('parseSemver, compareSemver, and isNewerVersion handle v-prefixes and prerelease suffixes', () => {
  assert.deepEqual(parseSemver('v1.2.3'), [1, 2, 3]);
  assert.deepEqual(parseSemver('1.10.0-beta.1'), [1, 10, 0]);
  assert.equal(parseSemver('invalid'), null);
  assert.equal(parseSemver('1.2'), null);

  assert.equal(compareSemver('1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('1.10.0', '1.2.9'), 1);
  assert.equal(compareSemver('v1.0.0', '1.0.0'), 0);
  assert.equal(compareSemver('0.9.9', '1.0.0'), -1);

  assert.equal(isNewerVersion('v1.1.0', '1.0.0'), true);
  assert.equal(isNewerVersion('1.0.0', '1.0.0'), false);
  assert.equal(isNewerVersion('1.0.0', '1.2.0'), false);
});

test('extractSha256Hex extracts valid 64-char hex digests and rejects invalid values', () => {
  const digest = '58933761B2E78D3D7EF055DB38CF1E9F422ED771CAE48B9DA1DD7DF37EFA993C';
  assert.equal(extractSha256Hex(`sha256:${digest}`), digest.toLowerCase());
  assert.equal(extractSha256Hex(digest), digest.toLowerCase());
  assert.equal(extractSha256Hex('sha256:abcd'), null);
  assert.equal(extractSha256Hex(null), null);
});

test('selectWindowsInstallerAsset prefers setup.exe and rejects untrusted URLs', () => {
  const goodSetup = `${ALLOWED_RELEASE_DOWNLOAD_PREFIX}v1.1.0/Deadlock.Analyzer_1.1.0_x64-setup.exe`;
  const goodOther = `${ALLOWED_RELEASE_DOWNLOAD_PREFIX}v1.1.0/Deadlock.Analyzer_1.1.0_portable.exe`;
  const evil = 'https://evil.example/Deadlock.Analyzer_1.1.0_x64-setup.exe';
  const msi = `${ALLOWED_RELEASE_DOWNLOAD_PREFIX}v1.1.0/Deadlock.Analyzer_1.1.0_x64_en-US.msi`;

  const picked = selectWindowsInstallerAsset([
    { name: 'evil-setup.exe', browser_download_url: evil },
    { name: 'app.msi', browser_download_url: msi },
    { name: 'portable.exe', browser_download_url: goodOther },
    { name: 'Deadlock.Analyzer_1.1.0_x64-setup.exe', browser_download_url: goodSetup },
  ]);
  assert.equal(picked?.browser_download_url, goodSetup);

  assert.equal(
    selectWindowsInstallerAsset([{ name: 'evil-setup.exe', browser_download_url: evil }]),
    null
  );
  assert.equal(
    selectWindowsInstallerAsset([
      {
        name: 'bad.exe',
        browser_download_url: `${ALLOWED_RELEASE_DOWNLOAD_PREFIX}v1.1.0/bad.exe?redirect=1`,
      },
    ]),
    null
  );
});

test('checkForDesktopUpdate detects newer verified releases and ignores same/older versions', async () => {
  const fakeSha = '204ebe6eabc69d1ffc74404db35515d9ed1f5f2bb7fbe47ad1801c9361af6dc5';
  const fakeFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        tag_name: 'v1.1.0',
        html_url: 'https://github.com/zaco-pastorius/deadlock-analyzer/releases/tag/v1.1.0',
        published_at: '2026-12-26T00:00:00Z',
        body: 'Release notes',
        assets: [
          {
            name: 'Deadlock.Analyzer_1.1.0_x64-setup.exe',
            size: 3100000,
            digest: `sha256:${fakeSha}`,
            browser_download_url: `${ALLOWED_RELEASE_DOWNLOAD_PREFIX}v1.1.0/Deadlock.Analyzer_1.1.0_x64-setup.exe`,
          },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );

  const newer = await checkForDesktopUpdate('1.0.0', fakeFetch);
  assert.equal(newer.hasUpdate, true);
  assert.equal(newer.latestVersion, '1.1.0');
  assert.equal(newer.update?.sha256, fakeSha);
  assert.equal(newer.update?.assetSize, 3100000);

  const same = await checkForDesktopUpdate('1.1.0', fakeFetch);
  assert.equal(same.hasUpdate, false);
  assert.equal(same.update, null);
});

test('"Later" quiets one version for a day, and a newer version asks at once', () => {
  const now = 1_800_000_000_000;
  const saved = snoozeUpdate('1.3.3', now);
  assert.equal(isUpdateSnoozed(saved, '1.3.3', now + 1000), true);
  assert.equal(isUpdateSnoozed(saved, '1.3.3', now + UPDATE_SNOOZE_MS), false);
  assert.equal(isUpdateSnoozed(saved, '1.3.4', now + 1000), false);
  assert.equal(isUpdateSnoozed(saved, '1.3.3', now - UPDATE_SNOOZE_MS), false);
  for (const broken of [null, '', 'x', '{}', '{"version":"1.3.3"}']) {
    assert.equal(isUpdateSnoozed(broken, '1.3.3', now), false);
  }
});
