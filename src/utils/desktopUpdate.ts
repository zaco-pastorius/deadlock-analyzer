export const GITHUB_RELEASES_API_URL =
  'https://api.github.com/repos/zaco-pastorius/deadlock-analyzer/releases/latest';
export const ALLOWED_RELEASE_DOWNLOAD_PREFIX =
  'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/';
export const GITHUB_RELEASES_PAGE_URL =
  'https://github.com/zaco-pastorius/deadlock-analyzer/releases/latest';

export interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size?: number;
  digest?: string | null;
}

export interface DesktopUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  releaseUrl: string;
  downloadUrl: string;
  assetName: string;
  assetSize: number;
  sha256: string | null;
  publishedAt: string | null;
  notes: string;
}

/** How long "Later" keeps the update question away. A newer version asks again at once. */
export const UPDATE_SNOOZE_MS = 24 * 60 * 60 * 1000;

export function snoozeUpdate(version: string, now: number): string {
  return JSON.stringify({ version, until: now + UPDATE_SNOOZE_MS });
}

export function isUpdateSnoozed(saved: string | null, version: string, now: number): boolean {
  try {
    const parsed = JSON.parse(saved ?? 'null') as { version?: unknown; until?: unknown } | null;
    // `until` too far ahead means the PC clock was wrong when it was saved
    return (
      parsed?.version === version &&
      typeof parsed.until === 'number' &&
      now < parsed.until &&
      parsed.until <= now + UPDATE_SNOOZE_MS
    );
  } catch {
    return false;
  }
}

export function parseSemver(raw: string): [number, number, number] | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('+')[0];
  const match = cleaned.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  return compareSemver(candidate, current) > 0;
}

export function extractSha256Hex(digest?: string | null): string | null {
  if (!digest || typeof digest !== 'string') return null;
  const trimmed = digest.trim().replace(/^sha256:/i, '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(trimmed) ? trimmed : null;
}

function isTrustedExeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith(ALLOWED_RELEASE_DOWNLOAD_PREFIX)) return false;
  if (/\s/.test(trimmed) || trimmed.includes('..') || trimmed.includes('?') || trimmed.includes('#') || trimmed.includes('\\')) {
    return false;
  }
  return /\.exe$/i.test(trimmed);
}

export function selectWindowsInstallerAsset(assets: GitHubReleaseAsset[]): GitHubReleaseAsset | null {
  if (!Array.isArray(assets)) return null;
  const trusted = assets.filter(
    (a) => a && typeof a.name === 'string' && isTrustedExeUrl(a.browser_download_url)
  );
  return (
    trusted.find((a) => /-setup\.exe$/i.test(a.name)) ||
    trusted.find((a) => /setup.*\.exe$/i.test(a.name)) ||
    trusted[0] ||
    null
  );
}

export async function checkForDesktopUpdate(
  currentVersion: string,
  fetchImpl: typeof fetch = fetch
): Promise<{
  hasUpdate: boolean;
  latestVersion: string;
  update: DesktopUpdateInfo | null;
}> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetchImpl(GITHUB_RELEASES_API_URL, {
      headers: { accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      published_at?: string;
      body?: string;
      assets?: GitHubReleaseAsset[];
    };
    const tagName = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const latestVersion = tagName.replace(/^v/i, '');
    if (!parseSemver(latestVersion)) {
      return { hasUpdate: false, latestVersion: currentVersion, update: null };
    }
    if (!isNewerVersion(latestVersion, currentVersion)) {
      return { hasUpdate: false, latestVersion, update: null };
    }
    const asset = selectWindowsInstallerAsset(Array.isArray(data.assets) ? data.assets : []);
    if (!asset) {
      return { hasUpdate: false, latestVersion, update: null };
    }
    return {
      hasUpdate: true,
      latestVersion,
      update: {
        currentVersion,
        latestVersion,
        tagName: tagName || `v${latestVersion}`,
        releaseUrl:
          typeof data.html_url === 'string' && data.html_url.startsWith('https://github.com/')
            ? data.html_url
            : GITHUB_RELEASES_PAGE_URL,
        downloadUrl: asset.browser_download_url,
        assetName: asset.name,
        assetSize: Math.max(0, Number(asset.size || 0)),
        sha256: extractSha256Hex(asset.digest),
        publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
        notes: typeof data.body === 'string' ? data.body : '',
      },
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}
