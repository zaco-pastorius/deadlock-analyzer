// Cloudflare Worker: anonymous, cookieless usage analytics + token-protected admin stats + edge SEO metadata.
// Static assets are served through the ASSETS binding; /api/* and SPA routes run the Worker first.

import {
  buildPageUrl,
  getRouteSeo,
  normalizePathname,
  resolveHeroFromPath,
  resolvePageFromLocation,
  resolvePageFromPath,
  type SeoLang,
} from '../src/seo/routes.ts';
import {
  ALLOWED_ANNOUNCEMENT_CATEGORIES,
  ALLOWED_ANNOUNCEMENT_TARGETS,
  DEFAULT_SEED_ANNOUNCEMENTS,
  normalizeAnnouncementRow,
  sanitizeAnnouncementLinkUrl,
  sortAnnouncements,
  isAnnouncementActive,
  MS_STORE_LAUNCH_ANNOUNCEMENT_SLUG,
  X_LAUNCH_ANNOUNCEMENT_SLUG,
  type AnnouncementCategory,
  type AnnouncementItem,
  type AnnouncementTarget,
} from '../src/utils/announcements.ts';
import { msStoreStats, type MsStoreEnv } from './msStore.ts';
import { parseTzOffset, summarizeUsageHours, wholeDayRange, type UsageHours } from '../src/utils/usageHours.ts';
import { summarizeTraffic, type SourceGroupRow } from '../src/utils/trafficSource.ts';

interface D1Result<T> { results: T[] }
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}
interface D1DB { prepare(q: string): D1Stmt; exec(q: string): Promise<unknown> }

export interface Env extends MsStoreEnv {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DB?: D1DB;
  ADMIN_TOKEN?: string;
  ANALYTICS_SALT?: string;
  GITHUB_TOKEN?: string;
  FETCH_GITHUB?: typeof fetch;
}

export const ALLOWED_EVENTS = new Set([
  'pageview', 'load_sample', 'api_fetch', 'manual_submit', 'share_card',
  'backup_export', 'backup_import', 'copy_prompt', 'view_meta', 'view_heroes', 'view_items', 'view_macro', 'view_guide', 'award_request', 'lang_switch',
  'desktop_download', 'beta_view',
]);

export const ALLOWED_REQUEST_CATEGORIES = new Set(['title', 'medal', 'spicy']);
export const ALLOWED_REQUEST_STATUSES = new Set(['new', 'adopted', 'archived']);
export const ALLOWED_DOWNLOAD_CHANNELS = new Set(['exe', 'msi', 'releases', 'ms_store'] as const);
export type DownloadChannel = 'exe' | 'msi' | 'releases' | 'ms_store';

export const GITHUB_RELEASES_API_URL =
  'https://api.github.com/repos/zaco-pastorius/deadlock-analyzer/releases?per_page=30';
export const GITHUB_RELEASES_LATEST_PAGE_URL =
  'https://github.com/zaco-pastorius/deadlock-analyzer/releases/latest';
export const GITHUB_RELEASE_DOWNLOAD_PREFIX =
  'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/';
export const GITHUB_RELEASE_TAG_PREFIX =
  'https://github.com/zaco-pastorius/deadlock-analyzer/releases/tag/';
export const MS_STORE_URL = 'https://apps.microsoft.com/detail/9NTXWBSKW220';

export type ReleaseAssetFormat = 'exe' | 'msi' | 'msix' | 'other';

export interface GitHubReleaseAssetSummary {
  name: string;
  format: ReleaseAssetFormat;
  size: number;
  downloadCount: number;
  browserDownloadUrl: string;
}

export interface GitHubReleaseItemSummary {
  tagName: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  prerelease: boolean;
  installerDownloads: number;
  assets: GitHubReleaseAssetSummary[];
}

export interface GitHubReleaseSummary {
  totalInstallerDownloads: number;
  auxiliaryDownloads: number;
  byFormat: Record<ReleaseAssetFormat, number>;
  latestTag: string;
  latestExeAsset: { tagName: string; name: string; browserDownloadUrl: string } | null;
  latestMsiAsset: { tagName: string; name: string; browserDownloadUrl: string } | null;
  releases: GitHubReleaseItemSummary[];
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS events (
  ts INTEGER NOT NULL, day TEXT NOT NULL, event TEXT NOT NULL,
  lang TEXT, device TEXT, ref TEXT, country TEXT, vid TEXT, src TEXT, camp TEXT
)`;
// Tables created before tagged links existed lack these columns.
const EVENTS_ADDED_COLUMNS = ['src', 'camp'];
const INDEX = `CREATE INDEX IF NOT EXISTS idx_events_day ON events(day, event)`;
const REQUESTS_SCHEMA = `CREATE TABLE IF NOT EXISTS award_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  condition_idea TEXT NOT NULL,
  submitter TEXT NOT NULL,
  lang TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  vid TEXT
)`;
const REQUESTS_INDEX = `CREATE INDEX IF NOT EXISTS idx_award_requests_ts ON award_requests(ts DESC)`;
const DESKTOP_DOWNLOADS_SCHEMA = `CREATE TABLE IF NOT EXISTS desktop_downloads (
  ts INTEGER NOT NULL,
  day TEXT NOT NULL,
  channel TEXT NOT NULL,
  version TEXT NOT NULL,
  asset TEXT NOT NULL,
  lang TEXT,
  device TEXT,
  ref TEXT,
  country TEXT,
  region TEXT,
  vid TEXT
)`;
const DESKTOP_DOWNLOADS_DAY_INDEX = `CREATE INDEX IF NOT EXISTS idx_desktop_downloads_day ON desktop_downloads(day)`;
const DESKTOP_DOWNLOADS_COUNTRY_INDEX = `CREATE INDEX IF NOT EXISTS idx_desktop_downloads_country ON desktop_downloads(country)`;
// Opens of the beta link that ZACO hands to testers. Kept apart from desktop_downloads so the public totals stay clean.
const BETA_DOWNLOADS_SCHEMA = `CREATE TABLE IF NOT EXISTS beta_downloads (
  ts INTEGER NOT NULL,
  day TEXT NOT NULL,
  lang TEXT,
  device TEXT,
  ref TEXT,
  country TEXT,
  vid TEXT,
  via TEXT
)`;
const BETA_DOWNLOADS_DAY_INDEX = `CREATE INDEX IF NOT EXISTS idx_beta_downloads_day ON beta_downloads(day)`;
// What people write in the feedback form of the beta section
const BETA_FEEDBACK_SCHEMA = `CREATE TABLE IF NOT EXISTS beta_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  kind TEXT NOT NULL,
  version TEXT NOT NULL,
  message TEXT NOT NULL,
  contact TEXT NOT NULL,
  lang TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  vid TEXT
)`;
const BETA_FEEDBACK_INDEX = `CREATE INDEX IF NOT EXISTS idx_beta_feedback_ts ON beta_feedback(ts DESC)`;
const APP_META_SCHEMA = `CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
)`;
const ANNOUNCEMENTS_SCHEMA = `CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE,
  category TEXT NOT NULL DEFAULT 'info',
  title_ja TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  body_ja TEXT NOT NULL DEFAULT '',
  body_en TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  link_label_ja TEXT NOT NULL DEFAULT '',
  link_label_en TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  target TEXT NOT NULL DEFAULT 'all',
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
)`;
const ANNOUNCEMENTS_INDEX = `CREATE INDEX IF NOT EXISTS idx_announcements_order ON announcements(published, pinned DESC, created_at DESC)`;
// What was searched, as daily counts. Holds nothing about the visitor. The time is in search_log.
const SEARCHES_SCHEMA = `CREATE TABLE IF NOT EXISTS search_daily (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  query TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, query)
) WITHOUT ROWID`;
// The same searches per minute, for the log in /admin. "minute" is UTC, such as 2027-01-02T12:34. It can be matched
// against the timestamps in events, which the privacy policy says.
const SEARCH_LOG_SCHEMA = `CREATE TABLE IF NOT EXISTS search_log (
  minute TEXT NOT NULL,
  kind TEXT NOT NULL,
  query TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (minute, kind, query)
) WITHOUT ROWID`;
const SEARCH_LOG_ROWS = 200;
const OLD_SEARCH_KEEP_DAYS = 30;
const SEARCH_MAX_ROWS_PER_DAY = 3000;
const initializedDbs = new WeakSet<D1DB>();
const seededAnnouncementDbs = new WeakSet<D1DB>();

const GITHUB_CACHE_TTL_MS = 5 * 60 * 1000;
// GitHub limits requests without a token per IP address, and Workers share theirs with other sites, so many requests
// are refused. The last good answer is kept in D1, where every Worker instance can use it.
const GITHUB_RELEASES_META_KEY = 'github_releases_v1';
let githubReleasesCache: { fetchedAt: number; summary: GitHubReleaseSummary } | null = null;

export function resetGitHubReleasesCacheForTest(): void {
  githubReleasesCache = null;
}

const json = (data: unknown, status = 200, extraHeaders?: Record<string, string>) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
      ...extraHeaders,
    },
  });

const PUBLIC_CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept',
};

/** The desktop app's own pages. Windows uses the http address; the others cover Tauri's other setups. */
const DESKTOP_APP_ORIGINS = new Set(['http://tauri.localhost', 'https://tauri.localhost', 'tauri://localhost']);

/** Lets the desktop app, and no other outside page, read the answer of a form it posts here. */
function desktopFormCors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  if (!DESKTOP_APP_ORIGINS.has(origin)) return { vary: 'origin' };
  return {
    vary: 'origin',
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
  };
}

function withHeaders(res: Response, extra: Record<string, string>): Response {
  const headers = new Headers(res.headers);
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export function cleanToken(v: unknown, max = 32): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().slice(0, max);
  return /^[\w.\-]*$/.test(s) && s ? s : null;
}

export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').trim().slice(0, max);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function rewriteHtmlForSeo(html: string, url: URL): string {
  const page = resolvePageFromLocation(url.pathname, url.search);
  const lang: SeoLang = url.searchParams.get('lang')?.toLowerCase() === 'en' ? 'en' : 'ja';
  const isBrokerSub = page === 'items' && url.searchParams.get('sub')?.toLowerCase() === 'broker';
  const hero = resolveHeroFromPath(url.pathname);
  const baseMeta = getRouteSeo(page, lang, hero);
  const meta = isBrokerSub
    ? lang === 'en'
      ? {
          title: 'Deadlock Holiday Broker Items (All 67 Free Gifts) | DLAZ - Deadlock Analyzer',
          description:
            'Complete guide to all 67 free Holiday Broker items from Deadlock December 2026 update. Check 7/14/21/28 min unlock tiers, stats, drawbacks, Secret Santa & Street Brawl exclusions.',
          ogTitle: 'Deadlock Holiday Broker Guide — All 67 Free Items',
          ogDescription:
            'Filter all 67 Broker items by tier (7/14/21/28m), slot, active/passive, and catches. Includes Secret Santa & Ghost mechanics FAQ.',
          noscriptHeading: 'Deadlock Holiday Broker Items Guide (All 67 Items)',
          noscriptSummary:
            'Browse all 67 free Holiday Broker items from the December 2026 update with 7/14/21/28-minute unlock schedules, stats, drawbacks, and mechanics FAQ.',
        }
      : {
          title: '【Deadlock】ホリデー・ブローカー限定67種 全効果・代償一覧（日英対応） | DLAZ - Deadlock Analyzer',
          description:
            '2026年クリスマスアプデ「The Broker Arrives」の全67種無料アイテムを日本語完全解説。7/14/21/28分解放ティア・数値・注意点・シークレットサンタ対策・Street Brawl対象外11種まで検索可能。',
          ogTitle: 'Deadlock ブローカー限定67種 全アイテム日英図鑑',
          ogDescription:
            'クリスマスアプデの0ソウル無料アイテム67種を解放時間・カテゴリ・効果・代償付きで検索！ショップロックや赤点滅マップのFAQも収録。',
          noscriptHeading: 'Deadlock ホリデー・ブローカー限定アイテム図鑑（全67種）',
          noscriptSummary:
            '2026年クリスマスアプデで登場した全67種の0ソウル無料アイテムを、解放時間（7/14/21/28分）・カテゴリ・効果・注意点・FAQ付きで解説しています。',
        }
    : baseMeta;
  const canonicalBase = buildPageUrl(page, lang, hero);
  const jaBase = buildPageUrl(page, 'ja', hero);
  const enBase = buildPageUrl(page, 'en', hero);
  const appendSub = (u: string) => {
    if (!isBrokerSub) return u;
    const parsed = new URL(u);
    parsed.searchParams.set('sub', 'broker');
    return parsed.toString();
  };
  const canonicalUrl = appendSub(canonicalBase);
  const jaUrl = appendSub(jaBase);
  const enUrl = appendSub(enBase);

  return html
    .replace(/<html\s+lang="[^"]*"/i, `<html lang="${lang}"`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/i,
      `<meta name="description" content="${escapeHtml(meta.description)}" />`
    )
    .replace(
      /<meta\s+property="og:title"[\s\S]*?\/>/i,
      `<meta property="og:title" content="${escapeHtml(meta.ogTitle)}" />`
    )
    .replace(
      /<meta\s+property="og:description"[\s\S]*?\/>/i,
      `<meta property="og:description" content="${escapeHtml(meta.ogDescription)}" />`
    )
    .replace(
      /<meta\s+property="og:url"[\s\S]*?\/>/i,
      `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
    )
    .replace(
      /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'ja_JP'}" />`
    )
    .replace(
      /<meta\s+property="og:locale:alternate"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:locale:alternate" content="${lang === 'en' ? 'ja_JP' : 'en_US'}" />`
    )
    .replace(
      /<link\s+rel="canonical"[\s\S]*?\/>/i,
      `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="ja"[\s\S]*?\/>/i,
      `<link rel="alternate" hreflang="ja" href="${escapeHtml(jaUrl)}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="en"[\s\S]*?\/>/i,
      `<link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />`
    )
    .replace(
      /<link\s+rel="alternate"\s+hreflang="x-default"[\s\S]*?\/>/i,
      `<link rel="alternate" hreflang="x-default" href="${escapeHtml(jaUrl)}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
      `<meta name="twitter:title" content="${escapeHtml(meta.ogTitle)}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
      `<meta name="twitter:description" content="${escapeHtml(meta.ogDescription)}" />`
    )
    .replace(
      /<h1\s+id="noscript-heading"[^>]*>[\s\S]*?<\/h1>/i,
      `<h1 id="noscript-heading" style="color:#fff;margin-top:0;">${escapeHtml(meta.noscriptHeading)}</h1>`
    )
    .replace(
      /<p\s+id="noscript-summary">[\s\S]*?<\/p>/i,
      `<p id="noscript-summary">${escapeHtml(meta.noscriptSummary)}</p>`
    );
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function ensure(db: D1DB) {
  if (initializedDbs.has(db)) return;
  await db.exec(SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(INDEX);
  for (const col of EVENTS_ADDED_COLUMNS) {
    try {
      await db.exec(`ALTER TABLE events ADD COLUMN ${col} TEXT`);
    } catch (e) {
      if (!/duplicate column/i.test(String(e))) throw e;
    }
  }
  await db.exec(REQUESTS_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(REQUESTS_INDEX);
  await db.exec(DESKTOP_DOWNLOADS_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(DESKTOP_DOWNLOADS_DAY_INDEX);
  await db.exec(DESKTOP_DOWNLOADS_COUNTRY_INDEX);
  await db.exec(BETA_DOWNLOADS_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(BETA_DOWNLOADS_DAY_INDEX);
  try {
    // Tables created before the public download existed lack this column. Their rows are all from the testers' link.
    await db.exec('ALTER TABLE beta_downloads ADD COLUMN via TEXT');
  } catch (e) {
    if (!/duplicate column/i.test(String(e))) throw e;
  }
  await db.exec(BETA_FEEDBACK_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(BETA_FEEDBACK_INDEX);
  await db.exec(APP_META_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(ANNOUNCEMENTS_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(ANNOUNCEMENTS_INDEX);
  await db.exec(SEARCHES_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(SEARCH_LOG_SCHEMA.replace(/\n\s*/g, ' '));
  initializedDbs.add(db);
}

async function ensureAnnouncementsSeeded(db: D1DB) {
  await ensure(db);
  if (seededAnnouncementDbs.has(db)) return;
  // Each group is added once, so a notice deleted in /admin does not come back.
  const addedLater = [X_LAUNCH_ANNOUNCEMENT_SLUG, MS_STORE_LAUNCH_ANNOUNCEMENT_SLUG];
  const seedsFor = (slug: string) => DEFAULT_SEED_ANNOUNCEMENTS.filter((s) => s.slug === slug);
  const groups: [string, AnnouncementItem[]][] = [
    ['announcements_seeded_v1', DEFAULT_SEED_ANNOUNCEMENTS.filter((s) => !addedLater.includes(s.slug))],
    ['announcements_seeded_x_launch', seedsFor(X_LAUNCH_ANNOUNCEMENT_SLUG)],
    ['announcements_seeded_ms_store', seedsFor(MS_STORE_LAUNCH_ANNOUNCEMENT_SLUG)],
  ];
  for (const [key, seeds] of groups) {
    const meta = await db
      .prepare('SELECT value FROM app_meta WHERE key = ?')
      .bind(key)
      .all<{ value: string }>();
    if ((meta.results?.length ?? 0) === 0) {
      for (const seed of seeds) {
        await db
          .prepare(
            'INSERT OR IGNORE INTO announcements (slug, category, title_ja, title_en, body_ja, body_en, link_url, link_label_ja, link_label_en, pinned, published, target, expires_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
          )
          .bind(
            seed.slug,
            seed.category,
            seed.titleJa,
            seed.titleEn,
            seed.bodyJa,
            seed.bodyEn,
            seed.linkUrl,
            seed.linkLabelJa,
            seed.linkLabelEn,
            seed.pinned ? 1 : 0,
            seed.published ? 1 : 0,
            seed.target,
            seed.expiresAt,
            seed.createdAt,
            seed.updatedAt
          )
          .run();
      }
      await db
        .prepare('INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)')
        .bind(key, '1')
        .run();
    }
  }
  seededAnnouncementDbs.add(db);
}

function requireAdmin(req: Request, env: Env): Response | null {
  const token = env.ADMIN_TOKEN;
  if (!token) return json({ error: 'ADMIN_TOKEN is not configured' }, 503);
  const auth = req.headers.get('authorization') ?? '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!timingSafeEqual(given, token)) return json({ error: 'unauthorized' }, 401);
  if (!env.DB) return json({ error: 'D1 binding DB is not configured' }, 503);
  return null;
}

async function computeVisitorHash(req: Request, env: Env, day: string): Promise<string> {
  // Daily-rotating anonymous hash: not linkable across days, raw IP/UA never stored.
  const ip = req.headers.get('cf-connecting-ip') ?? '';
  return sha256(`${ip}|${req.headers.get('user-agent') ?? ''}|${day}|${env.ANALYTICS_SALT ?? 'dl'}`);
}

async function collect(req: Request, env: Env): Promise<Response> {
  if (!env.DB) return new Response(null, { status: 204 });
  if (req.headers.get('dnt') === '1') return new Response(null, { status: 204 });
  let body: Record<string, unknown>;
  try { body = JSON.parse(await req.text()); } catch { return new Response(null, { status: 400 }); }
  const event = cleanToken(body.e);
  if (!event || !ALLOWED_EVENTS.has(event)) return new Response(null, { status: 400 });
  const lang = body.l === 'en' ? 'en' : 'ja';
  const device = body.d === 'mobile' || body.d === 'tablet' ? body.d : 'desktop';
  const ref = cleanToken(body.r, 64) ?? '';
  const src = cleanToken(body.s) ?? '';
  const camp = src ? cleanToken(body.c) ?? '' : '';
  const country = (req as Request & { cf?: { country?: string } }).cf?.country ?? '';
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const vid = await computeVisitorHash(req, env, day);
  try {
    await ensure(env.DB);
    await env.DB.prepare('INSERT INTO events (ts, day, event, lang, device, ref, country, vid, src, camp) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(now.getTime(), day, event, lang, device, ref, country, vid, src, camp).run();
    if (Math.random() < 0.01) {
      const cutoff = new Date(now.getTime() - 120 * 86400000).toISOString().slice(0, 10);
      await env.DB.prepare('DELETE FROM events WHERE day < ?').bind(cutoff).run();
    }
  } catch { /* never surface analytics errors */ }
  return new Response(null, { status: 204 });
}

/**
 * Searches are kept for good since the policy that says so, which went live together with search_log. Counts from before
 * that were collected under a promise to delete them after 30 days, so they still go.
 */
async function deleteSearchesPromisedShort(db: D1DB, now: number): Promise<void> {
  const firstKept = new Date(now - (OLD_SEARCH_KEEP_DAYS - 1) * 86400000).toISOString().slice(0, 10);
  await db
    .prepare("DELETE FROM search_daily WHERE day < ? AND day <= COALESCE((SELECT substr(MIN(minute), 1, 10) FROM search_log), '9999')")
    .bind(firstKept)
    .run();
}

async function collectSearch(req: Request, env: Env): Promise<Response> {
  if (!env.DB || req.headers.get('dnt') === '1') return new Response(null, { status: 204 });
  let body: Record<string, unknown>;
  try { body = JSON.parse(await req.text()); } catch { return new Response(null, { status: 400 }); }
  const kind = body.k;
  const query = cleanText(body.q, 40);
  const validQuery =
    kind === 'player' || kind === 'match' ? /^\d{1,12}$/.test(query)
    // Something pasted by mistake, such as an email address or a URL, is not a player name
    : kind === 'name' && query !== '' && !/\S@\S+\.\S|:\/\//.test(query);
  if (!validQuery) return new Response(null, { status: 400 });
  const label = kind === 'player' ? cleanText(body.n, 40) : '';
  const failed = body.ok === true ? 0 : 1;
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  try {
    await ensure(env.DB);
    await env.DB.prepare(
      `INSERT INTO search_daily (day, kind, query, label, n, failed)
      SELECT ?1, ?2, ?3, ?4, 1, ?5
      WHERE (SELECT COUNT(*) FROM search_daily WHERE day = ?1) < ?6
        OR EXISTS (SELECT 1 FROM search_daily WHERE day = ?1 AND kind = ?2 AND query = ?3)
      ON CONFLICT (day, kind, query) DO UPDATE SET
        n = n + 1, failed = failed + excluded.failed,
        label = CASE WHEN excluded.label <> '' THEN excluded.label ELSE label END`
    ).bind(day, kind, query, label, failed, SEARCH_MAX_ROWS_PER_DAY).run();
    await env.DB.prepare(
      `INSERT INTO search_log (minute, kind, query, label, n, failed)
      SELECT ?1, ?2, ?3, ?4, 1, ?5
      WHERE (SELECT COUNT(*) FROM search_log WHERE minute >= ?7) < ?6
        OR EXISTS (SELECT 1 FROM search_log WHERE minute = ?1 AND kind = ?2 AND query = ?3)
      ON CONFLICT (minute, kind, query) DO UPDATE SET
        n = n + 1, failed = failed + excluded.failed,
        label = CASE WHEN excluded.label <> '' THEN excluded.label ELSE label END`
    ).bind(new Date(now).toISOString().slice(0, 16), kind, query, label, failed, SEARCH_MAX_ROWS_PER_DAY, day).run();
    await deleteSearchesPromisedShort(env.DB, now);
  } catch { /* never surface analytics errors */ }
  return new Response(null, { status: 204 });
}

const SEARCH_TOP_SQL = `SELECT kind, query, MAX(label) AS label, SUM(n) AS n, SUM(failed) AS failed
FROM search_daily WHERE day >= ? AND kind = ? GROUP BY kind, query ORDER BY n DESC, query LIMIT 30`;

interface SearchRow {
  kind: 'player' | 'match' | 'name';
  query: string;
  label: string;
  n: number;
  failed: number;
}

async function searchLog(db: D1DB, since: string, offset: number) {
  const { results } = await db
    .prepare('SELECT minute, kind, query, label, n, failed FROM search_log WHERE minute >= ? ORDER BY minute DESC, n DESC, kind, query LIMIT ? OFFSET ?')
    .bind(since, SEARCH_LOG_ROWS + 1, offset)
    .all<SearchRow & { minute: string }>();
  return { log: results.slice(0, SEARCH_LOG_ROWS), more: results.length > SEARCH_LOG_ROWS };
}

async function searchStats(db: D1DB, since: string, now: number) {
  await deleteSearchesPromisedShort(db, now);
  const list = async (kind: SearchRow['kind']) =>
    (await db.prepare(SEARCH_TOP_SQL).bind(since, kind).all<SearchRow>()).results;
  const totals = (await db
    .prepare('SELECT kind, SUM(n) AS n, SUM(failed) AS failed FROM search_daily WHERE day >= ? GROUP BY kind')
    .bind(since)
    .all<{ kind: SearchRow['kind']; n: number; failed: number }>()).results;
  const [players, matches, names, log] = await Promise.all([list('player'), list('match'), list('name'), searchLog(db, since, 0)]);
  return { totals, players, matches, names, ...log };
}

/** The search panel on its own: over all time, or further back in the log. */
async function adminSearches(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  const now = Date.now();
  const days = Math.min(90, Math.max(1, Number(params.get('days')) || 14));
  const since = params.get('days') === 'all' ? '' : new Date(now - (days - 1) * 86400000).toISOString().slice(0, 10);
  const offset = Math.max(0, Math.trunc(Number(params.get('offset')) || 0));
  await ensure(env.DB!);
  return json(offset ? await searchLog(env.DB!, since, offset) : await searchStats(env.DB!, since, now));
}

async function usageHours(db: D1DB, days: number, now: number, tzMinutes: number): Promise<UsageHours> {
  const range = wholeDayRange(now, days, tzMinutes);
  // Inlined as an integer so that SQLite divides integers; parseTzOffset has already checked it
  const local = `(ts + ${Math.trunc(tzMinutes) * 60000})`;
  // `day` is the UTC day and carries the index; ts sets the exact limits
  const where = 'FROM events WHERE day >= ? AND ts >= ? AND ts < ?';
  const args = [new Date(range.from).toISOString().slice(0, 10), range.from, range.to];
  const [hours, perDay, start] = await Promise.all([
    db.prepare(`SELECT ${local} / 3600000 % 24 AS hour, COUNT(DISTINCT vid) AS visitors ${where} GROUP BY 1`).bind(...args).all<{ hour: number; visitors: number }>(),
    db.prepare(`SELECT ${local} / 86400000 AS d, COUNT(DISTINCT vid) AS visitors ${where} GROUP BY 1`).bind(...args).all<{ d: number; visitors: number }>(),
    db.prepare(`SELECT MIN(${local} / 86400000) AS d FROM events WHERE day = (SELECT MIN(day) FROM events)`).all<{ d: number | null }>(),
  ]);
  return summarizeUsageHours(range, start.results[0]?.d ?? null, hours.results, perDay.results);
}

// One row per source and tag. Each visitor (vid changes daily) counts once, under the first known source of the day.
const TRAFFIC_SQL = `WITH base AS (
  SELECT vid, event, ts, COALESCE(NULLIF(src, ''), ref, '') AS source, COALESCE(camp, '') AS campaign
  FROM events WHERE day >= ?
), landing AS (
  SELECT vid, source, campaign, ROW_NUMBER() OVER (PARTITION BY vid ORDER BY source = '', ts) AS rn
  FROM base WHERE event = 'pageview'
), acts AS (
  SELECT vid, MAX(event IN ('api_fetch', 'manual_submit')) AS analyzed,
    MAX(event = 'share_card') AS shared, MAX(event = 'desktop_download') AS downloaded
  FROM base GROUP BY vid
)
SELECT source, campaign, COUNT(*) AS visitors, SUM(analyzed) AS analyzed, SUM(shared) AS shared,
  SUM(analyzed * shared) AS analyzedShared, SUM(downloaded) AS downloaded
FROM landing JOIN acts ON acts.vid = landing.vid WHERE rn = 1 GROUP BY source, campaign`;

interface PeriodTotals {
  views: number;
  visitors: number;
  analyzed: number;
}

/** Totals for `days` calendar days ending at `until`. `covered` is false when the data starts later than the first of them. */
async function periodTotals(db: D1DB, days: number, until: number): Promise<{ totals: PeriodTotals; covered: boolean }> {
  const sinceDay = new Date(until - (days - 1) * 86400000).toISOString().slice(0, 10);
  const { results } = await db
    .prepare(
      `SELECT (SELECT MIN(day) FROM events) AS firstDay,
        COUNT(CASE WHEN event = 'pageview' THEN 1 END) AS views,
        COUNT(DISTINCT CASE WHEN event = 'pageview' THEN vid END) AS visitors,
        COUNT(DISTINCT CASE WHEN event IN ('api_fetch', 'manual_submit') THEN vid END) AS analyzed
      FROM events WHERE day >= ? AND ts <= ?`
    )
    .bind(sinceDay, until)
    .all<PeriodTotals & { firstDay: string | null }>();
  const { firstDay = null, views = 0, visitors = 0, analyzed = 0 } = results[0] ?? {};
  return { totals: { views, visitors, analyzed }, covered: firstDay !== null && firstDay <= sinceDay };
}

async function stats(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 14));
  const now = Date.now();
  const since = new Date(now - (days - 1) * 86400000).toISOString().slice(0, 10);
  await ensure(env.DB!);
  const q = async <T,>(sql: string) => (await env.DB!.prepare(sql).bind(since).all<T>()).results;
  const [daily, events, langs, devices, refs, countries, traffic, current, previous, searches, usage] = await Promise.all([
    q<{ day: string; views: number; visitors: number }>(`SELECT day, COUNT(*) views, COUNT(DISTINCT vid) visitors FROM events WHERE event='pageview' AND day>=? GROUP BY day ORDER BY day`),
    q<{ event: string; n: number; visitors: number }>(`SELECT event, COUNT(*) n, COUNT(DISTINCT vid) visitors FROM events WHERE day>=? GROUP BY event ORDER BY n DESC`),
    q<{ k: string; n: number }>(`SELECT lang k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY lang ORDER BY n DESC`),
    q<{ k: string; n: number }>(`SELECT device k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY device ORDER BY n DESC`),
    q<{ k: string; n: number }>(`SELECT ref k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY ref ORDER BY n DESC LIMIT 10`),
    q<{ k: string; n: number }>(`SELECT country k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY country ORDER BY n DESC LIMIT 10`),
    q<SourceGroupRow>(TRAFFIC_SQL),
    periodTotals(env.DB!, days, now),
    // Up to the same time of day, so that a half-finished today is not compared with a full day
    periodTotals(env.DB!, days, now - days * 86400000),
    searchStats(env.DB!, since, now),
    usageHours(env.DB!, days, now, parseTzOffset(new URL(req.url).searchParams.get('tz'))),
  ]);
  return json({
    days, since, daily, events, langs, devices, refs, countries,
    traffic: summarizeTraffic(traffic),
    totals: current.totals,
    previous: previous.covered ? previous.totals : null,
    searches,
    usage,
  });
}

async function submitAwardRequest(req: Request, env: Env): Promise<Response> {
  if (!env.DB) return json({ error: 'D1 binding DB is not configured' }, 503);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ error: 'invalid_json' }, 400);

  // Silent honeypot drop for bots
  if (cleanText(body.website, 100)) {
    return json({ ok: true }, 201);
  }

  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (!ALLOWED_REQUEST_CATEGORIES.has(category)) {
    return json({ error: 'invalid_category' }, 400);
  }

  const title = cleanText(body.title, 40);
  if (!title) return json({ error: 'title_required' }, 400);

  const conditionIdea = cleanText(body.conditionIdea, 200);
  if (!conditionIdea) return json({ error: 'condition_required' }, 400);

  const description = cleanText(body.description, 160);
  const submitter = cleanText(body.submitter, 32);
  const lang = body.lang === 'en' ? 'en' : 'ja';

  const now = new Date();
  const nowMs = now.getTime();
  const day = now.toISOString().slice(0, 10);
  const vid = await computeVisitorHash(req, env, day);

  await ensure(env.DB);
  const rateRes = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM award_requests WHERE vid = ? AND ts >= ?'
  ).bind(vid, nowMs - 3600000).all<{ n: number }>();
  if ((rateRes.results[0]?.n ?? 0) >= 5) {
    return json({ error: 'rate_limited' }, 429);
  }

  await env.DB.prepare(
    'INSERT INTO award_requests (ts, category, title, description, condition_idea, submitter, lang, status, vid) VALUES (?,?,?,?,?,?,?,?,?)'
  ).bind(nowMs, category, title, description, conditionIdea, submitter, lang, 'new', vid).run();

  return json({ ok: true }, 201);
}

async function listAwardRequests(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  await ensure(env.DB!);

  const rawStatus = new URL(req.url).searchParams.get('status') ?? 'all';
  const filterByStatus = ALLOWED_REQUEST_STATUSES.has(rawStatus);

  const rowsPromise = filterByStatus
    ? env.DB!.prepare(
        'SELECT id, ts, category, title, description, condition_idea, submitter, lang, status FROM award_requests WHERE status = ? ORDER BY ts DESC LIMIT 200'
      ).bind(rawStatus).all<Record<string, unknown>>()
    : env.DB!.prepare(
        'SELECT id, ts, category, title, description, condition_idea, submitter, lang, status FROM award_requests ORDER BY ts DESC LIMIT 200'
      ).all<Record<string, unknown>>();

  const countsPromise = env.DB!.prepare(
    'SELECT status, COUNT(*) AS n FROM award_requests GROUP BY status'
  ).all<{ status: string; n: number }>();

  const [rowsRes, countsRes] = await Promise.all([rowsPromise, countsPromise]);
  const counts = { total: 0, new: 0, adopted: 0, archived: 0 };
  for (const r of countsRes.results) {
    const n = Number(r.n) || 0;
    counts.total += n;
    if (r.status === 'new') counts.new = n;
    else if (r.status === 'adopted') counts.adopted = n;
    else if (r.status === 'archived') counts.archived = n;
  }

  return json({ requests: rowsRes.results, counts });
}

async function updateAwardRequestStatus(req: Request, env: Env, id: number): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  if (!Number.isSafeInteger(id) || id <= 0) return json({ error: 'invalid_id' }, 400);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const status = typeof body?.status === 'string' ? body.status.trim() : '';
  if (!ALLOWED_REQUEST_STATUSES.has(status)) return json({ error: 'invalid_status' }, 400);

  await ensure(env.DB!);
  await env.DB!.prepare('UPDATE award_requests SET status = ? WHERE id = ?').bind(status, id).run();
  return json({ ok: true, id, status });
}

async function deleteAwardRequest(req: Request, env: Env, id: number): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  if (!Number.isSafeInteger(id) || id <= 0) return json({ error: 'invalid_id' }, 400);

  await ensure(env.DB!);
  await env.DB!.prepare('DELETE FROM award_requests WHERE id = ?').bind(id).run();
  return json({ ok: true, id });
}

export function classifyReleaseAssetFormat(name: string): ReleaseAssetFormat | null {
  const lower = String(name || '').trim().toLowerCase();
  if (!lower) return null;
  if (/\.(sig|json|txt|sha256|sha512|yml|yaml|blockmap|asc|md)$/i.test(lower)) return null;
  if (lower.endsWith('.exe')) return 'exe';
  if (lower.endsWith('.msi')) return 'msi';
  if (lower.endsWith('.msix') || lower.endsWith('.msixbundle')) return 'msix';
  if (/\.(dmg|appimage|deb|rpm|zip)$/i.test(lower)) return 'other';
  return null;
}

export function sanitizeVersionTag(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, 32);
  if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) return null;
  if (!/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(trimmed)) return null;
  return trimmed.startsWith('v') || trimmed.startsWith('V') ? `v${trimmed.slice(1)}` : `v${trimmed}`;
}

export function sanitizeInstallerAssetName(raw: unknown, channel: 'exe' | 'msi'): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128 || trimmed.includes('..') || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trimmed)) {
    return null;
  }
  if (channel === 'exe' && !trimmed.toLowerCase().endsWith('.exe')) return null;
  if (channel === 'msi' && !trimmed.toLowerCase().endsWith('.msi')) return null;
  return trimmed;
}

export function emptyGitHubReleaseSummary(): GitHubReleaseSummary {
  return {
    totalInstallerDownloads: 0,
    auxiliaryDownloads: 0,
    byFormat: { exe: 0, msi: 0, msix: 0, other: 0 },
    latestTag: '',
    latestExeAsset: null,
    latestMsiAsset: null,
    releases: [],
  };
}

export function summarizeGitHubReleases(raw: unknown): GitHubReleaseSummary {
  const summary = emptyGitHubReleaseSummary();
  if (!Array.isArray(raw)) return summary;

  for (const rel of raw) {
    if (!rel || typeof rel !== 'object') continue;
    const r = rel as Record<string, unknown>;
    if (r.draft === true) continue;

    const tagName = typeof r.tag_name === 'string' ? r.tag_name.trim() : '';
    const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : tagName;
    const publishedAt =
      typeof r.published_at === 'string'
        ? r.published_at
        : typeof r.created_at === 'string'
          ? r.created_at
          : '';
    const htmlUrl =
      typeof r.html_url === 'string' && r.html_url.startsWith('https://github.com/zaco-pastorius/deadlock-analyzer/')
        ? r.html_url
        : GITHUB_RELEASES_LATEST_PAGE_URL;
    const prerelease = r.prerelease === true;
    const rawAssets = Array.isArray(r.assets) ? r.assets : [];

    let releaseInstallerDownloads = 0;
    const installerAssets: GitHubReleaseAssetSummary[] = [];

    for (const rawAsset of rawAssets) {
      if (!rawAsset || typeof rawAsset !== 'object') continue;
      const a = rawAsset as Record<string, unknown>;
      const assetName = typeof a.name === 'string' ? a.name.trim() : '';
      const dlCount = Math.max(0, Math.floor(Number(a.download_count) || 0));
      const size = Math.max(0, Math.floor(Number(a.size) || 0));
      const browserDownloadUrl =
        typeof a.browser_download_url === 'string' && a.browser_download_url.startsWith(GITHUB_RELEASE_DOWNLOAD_PREFIX)
          ? a.browser_download_url
          : '';

      const format = classifyReleaseAssetFormat(assetName);
      if (!format) {
        summary.auxiliaryDownloads += dlCount;
        continue;
      }

      releaseInstallerDownloads += dlCount;
      summary.totalInstallerDownloads += dlCount;
      summary.byFormat[format] += dlCount;
      installerAssets.push({
        name: assetName,
        format,
        size,
        downloadCount: dlCount,
        browserDownloadUrl,
      });
    }

    summary.releases.push({
      tagName,
      name,
      publishedAt,
      htmlUrl,
      prerelease,
      installerDownloads: releaseInstallerDownloads,
      assets: installerAssets,
    });

    if (!prerelease && !summary.latestTag && tagName) {
      summary.latestTag = tagName;
    }
    if (!prerelease && !summary.latestExeAsset) {
      const exe =
        installerAssets.find((a) => a.format === 'exe' && /setup/i.test(a.name) && a.browserDownloadUrl) ||
        installerAssets.find((a) => a.format === 'exe' && a.browserDownloadUrl);
      if (exe) {
        summary.latestExeAsset = { tagName, name: exe.name, browserDownloadUrl: exe.browserDownloadUrl };
      }
    }
    if (!prerelease && !summary.latestMsiAsset) {
      const msi = installerAssets.find((a) => a.format === 'msi' && a.browserDownloadUrl);
      if (msi) {
        summary.latestMsiAsset = { tagName, name: msi.name, browserDownloadUrl: msi.browserDownloadUrl };
      }
    }
  }

  return summary;
}

async function loadSavedGitHubReleases(env: Env): Promise<void> {
  if (!env.DB) return;
  try {
    // No ensure() here: its many round trips would hold up the download link on a new Worker instance.
    const row = await env.DB.prepare('SELECT value FROM app_meta WHERE key = ?')
      .bind(GITHUB_RELEASES_META_KEY)
      .all<{ value: string }>();
    if (!row.results[0]) return;
    const saved = JSON.parse(row.results[0].value) as NonNullable<typeof githubReleasesCache>;
    if (!githubReleasesCache || saved.fetchedAt > githubReleasesCache.fetchedAt) githubReleasesCache = saved;
  } catch {
    /* the saved copy is only a help; go on and ask GitHub */
  }
}

async function saveGitHubReleases(env: Env, entry: NonNullable<typeof githubReleasesCache>): Promise<void> {
  if (!env.DB) return;
  try {
    await env.DB.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)')
      .bind(GITHUB_RELEASES_META_KEY, JSON.stringify(entry))
      .run();
  } catch {
    /* the answer itself is still good */
  }
}

async function fetchGitHubReleaseStats(
  env: Env,
  forceRefresh = false
): Promise<{ summary: GitHubReleaseSummary; fetchedAt: string; cached: boolean; error: string | null }> {
  const now = Date.now();
  if (!githubReleasesCache || now - githubReleasesCache.fetchedAt >= GITHUB_CACHE_TTL_MS) {
    await loadSavedGitHubReleases(env);
  }
  if (!forceRefresh && githubReleasesCache && now - githubReleasesCache.fetchedAt < GITHUB_CACHE_TTL_MS) {
    return {
      summary: githubReleasesCache.summary,
      fetchedAt: new Date(githubReleasesCache.fetchedAt).toISOString(),
      cached: true,
      error: null,
    };
  }

  const fetchImpl = env.FETCH_GITHUB ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const headers: Record<string, string> = {
      accept: 'application/vnd.github+json',
      'user-agent': 'deadlock-analyzer-worker',
    };
    if (env.GITHUB_TOKEN) {
      headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;
    }
    const res = await fetchImpl(GITHUB_RELEASES_API_URL, { headers, signal: controller.signal });
    if (!res.ok) {
      const limited = res.headers.get('x-ratelimit-remaining') === '0';
      throw new Error(`GitHub API HTTP ${res.status}${limited ? ' (rate limit)' : ''}`);
    }
    const raw = await res.json();
    const summary = summarizeGitHubReleases(raw);
    githubReleasesCache = { fetchedAt: now, summary };
    await saveGitHubReleases(env, githubReleasesCache);
    return {
      summary,
      fetchedAt: new Date(now).toISOString(),
      cached: false,
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (githubReleasesCache) {
      return {
        summary: githubReleasesCache.summary,
        fetchedAt: new Date(githubReleasesCache.fetchedAt).toISOString(),
        cached: true,
        error: message,
      };
    }
    return {
      summary: emptyGitHubReleaseSummary(),
      fetchedAt: new Date(now).toISOString(),
      cached: false,
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function resolveDesktopDownloadTarget(
  params: { channel?: string | null; version?: string | null; asset?: string | null },
  latestSummary?: GitHubReleaseSummary | null
): { url: string; channel: DownloadChannel; version: string; asset: string } {
  const rawChannel = typeof params.channel === 'string' ? params.channel.trim().toLowerCase() : 'exe';
  const channel: DownloadChannel = ALLOWED_DOWNLOAD_CHANNELS.has(rawChannel as DownloadChannel)
    ? (rawChannel as DownloadChannel)
    : 'exe';
  const cleanVer = sanitizeVersionTag(params.version);

  if (channel === 'ms_store') {
    return {
      url: MS_STORE_URL,
      channel,
      version: cleanVer ?? latestSummary?.latestTag ?? '',
      asset: 'ms_store',
    };
  }

  if (channel === 'releases') {
    const tag = cleanVer ?? '';
    return {
      url: tag ? `${GITHUB_RELEASE_TAG_PREFIX}${encodeURIComponent(tag)}` : GITHUB_RELEASES_LATEST_PAGE_URL,
      channel,
      version: tag || latestSummary?.latestTag || '',
      asset: 'releases_page',
    };
  }

  const cleanAsset = sanitizeInstallerAssetName(params.asset, channel);
  if (cleanVer && cleanAsset) {
    return {
      url: `${GITHUB_RELEASE_DOWNLOAD_PREFIX}${encodeURIComponent(cleanVer)}/${encodeURIComponent(cleanAsset)}`,
      channel,
      version: cleanVer,
      asset: cleanAsset,
    };
  }

  const fallbackAsset = channel === 'msi' ? latestSummary?.latestMsiAsset : latestSummary?.latestExeAsset;
  if (fallbackAsset && fallbackAsset.browserDownloadUrl.startsWith(GITHUB_RELEASE_DOWNLOAD_PREFIX)) {
    return {
      url: fallbackAsset.browserDownloadUrl,
      channel,
      version: fallbackAsset.tagName || cleanVer || '',
      asset: fallbackAsset.name,
    };
  }

  return {
    url: cleanVer ? `${GITHUB_RELEASE_TAG_PREFIX}${encodeURIComponent(cleanVer)}` : GITHUB_RELEASES_LATEST_PAGE_URL,
    channel,
    version: cleanVer ?? latestSummary?.latestTag ?? '',
    asset: cleanAsset ?? 'releases_latest',
  };
}

function inferDeviceFromUa(ua: string): 'mobile' | 'tablet' | 'desktop' {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android.*mobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

function isLikelyPreviewBot(ua: string): boolean {
  return /\b(bot|crawler|spider|discordbot|twitterbot|facebookexternalhit|slackbot|linkedinbot|whatsapp|telegrambot|googlebot|bingbot|applebot|preview)\b/i.test(
    ua
  );
}

function extractReferrerHost(req: Request, queryRef: string | null, selfHost: string): string {
  const fromQuery = cleanToken(queryRef, 64);
  if (fromQuery && fromQuery !== selfHost) return fromQuery;
  const referer = req.headers.get('referer');
  if (!referer) return '';
  try {
    const host = new URL(referer).hostname.replace(/^www\./, '');
    if (!host || host === selfHost || host === selfHost.replace(/^www\./, '')) return '';
    return cleanToken(host, 64) ?? '';
  } catch {
    return '';
  }
}

async function recordDesktopDownload(
  req: Request,
  env: Env,
  data: {
    channel: DownloadChannel;
    version: string;
    asset: string;
    lang: 'ja' | 'en';
    device: 'mobile' | 'tablet' | 'desktop';
    ref: string;
  }
): Promise<void> {
  if (!env.DB) return;
  const cf = (req as Request & { cf?: { country?: string; region?: string; regionCode?: string } }).cf;
  const country = cleanToken(cf?.country, 8)?.toUpperCase() ?? '';
  // privacy.html says that the region is kept for downloads of the Windows app, and only there
  const region = cleanText(cf?.region ?? cf?.regionCode ?? '', 48);
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const vid = await computeVisitorHash(req, env, day);
  try {
    await ensure(env.DB);
    await Promise.all([
      env.DB.prepare(
        'INSERT INTO desktop_downloads (ts, day, channel, version, asset, lang, device, ref, country, region, vid) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
      )
        .bind(now.getTime(), day, data.channel, data.version, data.asset, data.lang, data.device, data.ref, country, region, vid)
        .run(),
      env.DB.prepare('INSERT INTO events (ts, day, event, lang, device, ref, country, vid) VALUES (?,?,?,?,?,?,?,?)')
        .bind(now.getTime(), day, 'desktop_download', data.lang, data.device, data.ref, country, vid)
        .run(),
    ]);
  } catch {
    /* never break download redirects due to analytics write issues */
  }
}

async function handleDesktopDownloadRedirect(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const channelParam = url.searchParams.get('channel');
  const versionParam = url.searchParams.get('version');
  const assetParam = url.searchParams.get('asset');

  const needsGitHubLookup =
    (channelParam === null || channelParam === 'exe' || channelParam === 'msi') &&
    (!sanitizeVersionTag(versionParam) ||
      !sanitizeInstallerAssetName(assetParam, channelParam === 'msi' ? 'msi' : 'exe'));

  let latestSummary: GitHubReleaseSummary | null = null;
  if (needsGitHubLookup) {
    const fetched = await fetchGitHubReleaseStats(env, false);
    latestSummary = fetched.summary;
  }

  const target = resolveDesktopDownloadTarget(
    { channel: channelParam, version: versionParam, asset: assetParam },
    latestSummary
  );

  const ua = req.headers.get('user-agent') ?? '';
  if (req.method === 'GET' && req.headers.get('dnt') !== '1' && !isLikelyPreviewBot(ua)) {
    const langParam = url.searchParams.get('lang')?.toLowerCase();
    const acceptLang = (req.headers.get('accept-language') ?? '').toLowerCase();
    const lang: 'ja' | 'en' =
      langParam === 'en' ? 'en' : langParam === 'ja' ? 'ja' : acceptLang.startsWith('ja') ? 'ja' : 'en';
    const device = inferDeviceFromUa(ua);
    const ref = extractReferrerHost(req, url.searchParams.get('r'), url.hostname);
    await recordDesktopDownload(req, env, {
      channel: target.channel,
      version: target.version,
      asset: target.asset,
      lang,
      device,
      ref,
    });
  }

  return new Response(null, {
    status: 302,
    headers: {
      location: target.url,
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

async function handleDesktopDownloadBeacon(req: Request, env: Env): Promise<Response> {
  if (!env.DB) return new Response(null, { status: 204 });
  if (req.headers.get('dnt') === '1') return new Response(null, { status: 204 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  const rawChannel = typeof body.channel === 'string' ? body.channel.trim().toLowerCase() : '';
  if (!ALLOWED_DOWNLOAD_CHANNELS.has(rawChannel as DownloadChannel)) {
    return new Response(null, { status: 400 });
  }
  const channel = rawChannel as DownloadChannel;
  const version = sanitizeVersionTag(body.version) ?? '';
  const asset =
    channel === 'exe' || channel === 'msi'
      ? sanitizeInstallerAssetName(body.asset, channel) ?? ''
      : cleanToken(body.asset, 64) ?? '';
  const lang: 'ja' | 'en' = body.lang === 'en' ? 'en' : 'ja';
  const device = body.device === 'mobile' || body.device === 'tablet' ? body.device : 'desktop';
  const ref = cleanToken(body.r, 64) ?? '';

  await recordDesktopDownload(req, env, { channel, version, asset, lang, device, ref });
  return new Response(null, { status: 204 });
}

async function desktopDownloadStats(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;

  const url = new URL(req.url);
  const rawDays = url.searchParams.get('days') ?? '30';
  const isAll = rawDays === 'all';
  const daysNum = isAll ? 0 : Math.min(365, Math.max(1, Number(rawDays) || 30));
  const now = Date.now();
  const todayStr = new Date(now).toISOString().slice(0, 10);
  const last7dStr = new Date(now - 6 * 86400000).toISOString().slice(0, 10);
  const since = isAll ? null : new Date(now - (daysNum - 1) * 86400000).toISOString().slice(0, 10);
  const sinceParam = since ?? '0000-01-01';
  const forceRefresh = url.searchParams.get('refresh') === '1';

  await ensure(env.DB!);
  const qSince = async <T,>(sql: string) => (await env.DB!.prepare(sql).bind(sinceParam).all<T>()).results;

  const [
    githubRes,
    allTimeRes,
    periodRes,
    todayRes,
    last7dRes,
    daily,
    countries,
    regions,
    channels,
    versions,
    langs,
    devices,
    refs,
    recent,
  ] = await Promise.all([
    fetchGitHubReleaseStats(env, forceRefresh),
    env.DB!.prepare('SELECT COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors FROM desktop_downloads').all<{
      n: number;
      visitors: number;
    }>(),
    qSince<{ n: number; visitors: number }>(
      'SELECT COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors FROM desktop_downloads WHERE day >= ?'
    ),
    env.DB!.prepare('SELECT COUNT(*) AS n FROM desktop_downloads WHERE day = ?').bind(todayStr).all<{ n: number }>(),
    env.DB!.prepare('SELECT COUNT(*) AS n FROM desktop_downloads WHERE day >= ?')
      .bind(last7dStr)
      .all<{ n: number }>(),
    qSince<{ day: string; downloads: number; visitors: number }>(
      'SELECT day, COUNT(*) AS downloads, COUNT(DISTINCT vid) AS visitors FROM desktop_downloads WHERE day >= ? GROUP BY day ORDER BY day'
    ),
    qSince<{ k: string; n: number; visitors: number }>(
      'SELECT country AS k, COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors FROM desktop_downloads WHERE day >= ? GROUP BY country ORDER BY n DESC LIMIT 30'
    ),
    qSince<{ country: string; region: string; n: number }>(
      `SELECT country, region, COUNT(*) AS n FROM desktop_downloads WHERE day >= ? AND region != '' GROUP BY country, region ORDER BY n DESC LIMIT 20`
    ),
    qSince<{ k: string; n: number }>(
      'SELECT channel AS k, COUNT(*) AS n FROM desktop_downloads WHERE day >= ? GROUP BY channel ORDER BY n DESC'
    ),
    qSince<{ k: string; n: number }>(
      'SELECT version AS k, COUNT(*) AS n FROM desktop_downloads WHERE day >= ? GROUP BY version ORDER BY n DESC LIMIT 15'
    ),
    qSince<{ k: string; n: number }>(
      'SELECT lang AS k, COUNT(*) AS n FROM desktop_downloads WHERE day >= ? GROUP BY lang ORDER BY n DESC'
    ),
    qSince<{ k: string; n: number }>(
      'SELECT device AS k, COUNT(*) AS n FROM desktop_downloads WHERE day >= ? GROUP BY device ORDER BY n DESC'
    ),
    qSince<{ k: string; n: number }>(
      'SELECT ref AS k, COUNT(*) AS n FROM desktop_downloads WHERE day >= ? GROUP BY ref ORDER BY n DESC LIMIT 15'
    ),
    env.DB!.prepare(
      'SELECT ts, day, channel, version, asset, country, region, lang, device, ref FROM desktop_downloads ORDER BY ts DESC LIMIT 25'
    ).all<{
      ts: number;
      day: string;
      channel: string;
      version: string;
      asset: string;
      country: string;
      region: string;
      lang: string;
      device: string;
      ref: string;
    }>(),
  ]);

  return json({
    days: isAll ? 'all' : daysNum,
    since,
    github: {
      ...githubRes.summary,
      fetchedAt: githubRes.fetchedAt,
      cached: githubRes.cached,
      error: githubRes.error,
    },
    tracked: {
      allTimeTotal: Number(allTimeRes.results[0]?.n) || 0,
      allTimeVisitors: Number(allTimeRes.results[0]?.visitors) || 0,
      periodTotal: Number(periodRes[0]?.n) || 0,
      periodVisitors: Number(periodRes[0]?.visitors) || 0,
      today: Number(todayRes.results[0]?.n) || 0,
      last7d: Number(last7dRes.results[0]?.n) || 0,
      daily,
      countries,
      regions,
      channels,
      versions,
      langs,
      devices,
      refs,
      recent: recent.results,
    },
  });
}

async function adminStoreStats(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  const rawDays = params.get('days') ?? '30';
  const days = Math.min(365, Math.max(1, Number(rawDays) || 30));
  const since =
    rawDays === 'all' ? '0000-01-01' : new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
  return json(await msStoreStats(env, since, params.get('refresh') === '1'));
}

// This repository is public, so the beta's real address and the link's code live only in D1, never in the code.
const BETA_URL_KEY = 'beta_url';
const BETA_CODE_KEY = 'beta_code';

async function readMeta(db: D1DB, key: string): Promise<string> {
  const res = await db.prepare('SELECT value FROM app_meta WHERE key = ?').bind(key).all<{ value: string }>();
  return res.results[0]?.value ?? '';
}

async function writeMeta(db: D1DB, key: string, value: string): Promise<void> {
  await db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').bind(key, value).run();
}

/** Returns the address as a normalized https URL, '' to stop handing out the beta, or null when it is not usable. */
export function sanitizeBetaUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * The public beta lives on its own branch, so that swapping it needs no change to the site and no GitHub release.
 * beta.json there looks like {"version":"1.2.20","file":"DLAZ-beta-1.2.20-setup.exe","size":4511440,"released":"2026-12-30"}.
 * Without that file the site shows no beta.
 */
export const PUBLIC_BETA_BASE = 'https://raw.githubusercontent.com/zaco-pastorius/deadlock-analyzer/beta-files/';
const PUBLIC_BETA_TTL_MS = 5 * 60 * 1000;

export interface PublicBeta {
  version: string;
  file: string;
  size: number;
  released: string;
}

let publicBetaCache: { fetchedAt: number; beta: PublicBeta | null } | null = null;

export function resetPublicBetaCacheForTest(): void {
  publicBetaCache = null;
}

export function parsePublicBeta(raw: unknown): PublicBeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const { version, file, size, released } = raw as Record<string, unknown>;
  if (typeof version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) return null;
  if (typeof file !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}\.exe$/.test(file)) return null;
  return {
    version,
    file,
    size: typeof size === 'number' && Number.isFinite(size) && size > 0 ? size : 0,
    released: typeof released === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(released) ? released : '',
  };
}

async function readPublicBeta(env: Env): Promise<PublicBeta | null> {
  const now = Date.now();
  if (publicBetaCache && now - publicBetaCache.fetchedAt < PUBLIC_BETA_TTL_MS) return publicBetaCache.beta;
  try {
    const res = await (env.FETCH_GITHUB ?? fetch)(`${PUBLIC_BETA_BASE}beta.json`, { signal: AbortSignal.timeout(5000) });
    if (res.status !== 404 && !res.ok) throw new Error(`HTTP ${res.status}`);
    publicBetaCache = { fetchedAt: now, beta: res.ok ? parsePublicBeta(await res.json()) : null };
  } catch {
    // Keep what was last known, and ask again on the next request
    return publicBetaCache?.beta ?? null;
  }
  return publicBetaCache.beta;
}

async function handlePublicBetaDownload(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const beta = await readPublicBeta(env);
  if (beta) await recordBetaDownload(req, env, 'site', url.searchParams.get('lang'), url.searchParams.get('r'));
  return new Response(null, {
    status: 302,
    headers: {
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
      location: beta ? `${PUBLIC_BETA_BASE}${beta.file}` : `${url.origin}/guide#guide-desktop-app`,
    },
  });
}

/** `via` is 'site' for the public button and 'link' for the link handed to testers. */
async function recordBetaDownload(
  req: Request,
  env: Env,
  via: 'site' | 'link',
  langParam: string | null = null,
  refParam: string | null = null
): Promise<void> {
  const ua = req.headers.get('user-agent') ?? '';
  if (!env.DB || req.method !== 'GET' || req.headers.get('dnt') === '1' || isLikelyPreviewBot(ua)) return;
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const accept = (req.headers.get('accept-language') ?? '').toLowerCase();
  const lang = langParam === 'ja' || langParam === 'en' ? langParam : accept.startsWith('ja') ? 'ja' : 'en';
  const cf = (req as Request & { cf?: { country?: string } }).cf;
  const country = cleanToken(cf?.country, 8)?.toUpperCase() ?? '';
  const ref = extractReferrerHost(req, refParam, new URL(req.url).hostname);
  try {
    await ensure(env.DB);
    await env.DB.prepare('INSERT INTO beta_downloads (ts, day, lang, device, ref, country, vid, via) VALUES (?,?,?,?,?,?,?,?)')
      .bind(now.getTime(), day, lang, inferDeviceFromUa(ua), ref, country, await computeVisitorHash(req, env, day), via)
      .run();
  } catch {
    /* the visitor still gets the file when counting fails */
  }
}

async function handleBetaRedirect(req: Request, env: Env, code: string): Promise<Response> {
  const headers = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };
  let target = '';
  if (env.DB) {
    await ensure(env.DB);
    const [savedCode, savedUrl] = await Promise.all([readMeta(env.DB, BETA_CODE_KEY), readMeta(env.DB, BETA_URL_KEY)]);
    if (savedCode && timingSafeEqual(code, savedCode)) target = savedUrl;
  }
  if (!target) {
    return new Response('このリンクは使えません。 / This link is not available.', {
      status: 404,
      headers: { ...headers, 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  await recordBetaDownload(req, env, 'link');
  return new Response(null, { status: 302, headers: { ...headers, location: target } });
}

async function betaDownloadStats(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  const db = env.DB!;
  await ensure(db);

  const rawDays = new URL(req.url).searchParams.get('days') ?? '30';
  const days = Math.min(365, Math.max(1, Number(rawDays) || 30));
  const dayBefore = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const since = rawDays === 'all' ? '0000-01-01' : dayBefore(days - 1);
  const q = async <T,>(sql: string, ...args: unknown[]) => (await db.prepare(sql).bind(...args).all<T>()).results;
  const countSince = async (day: string) =>
    Number((await q<{ n: number }>('SELECT COUNT(*) AS n FROM beta_downloads WHERE day >= ?', day))[0]?.n) || 0;
  const groupBy = (col: 'country' | 'device' | 'ref') =>
    q<{ k: string; n: number }>(
      `SELECT ${col} AS k, COUNT(*) AS n FROM beta_downloads WHERE day >= ? GROUP BY ${col} ORDER BY n DESC LIMIT 15`,
      since
    );

  const [published, url, code, allTime, period, last7d, today, daily, countries, devices, refs, recent, via, views, feedback] = await Promise.all([
    readPublicBeta(env),
    readMeta(db, BETA_URL_KEY),
    readMeta(db, BETA_CODE_KEY),
    countSince('0000-01-01'),
    countSince(since),
    countSince(dayBefore(6)),
    countSince(dayBefore(0)),
    q<{ day: string; n: number; visitors: number }>(
      'SELECT day, COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors FROM beta_downloads WHERE day >= ? GROUP BY day ORDER BY day',
      since
    ),
    groupBy('country'),
    groupBy('device'),
    groupBy('ref'),
    q<{ ts: number; country: string; device: string; lang: string; ref: string; via: string }>(
      "SELECT ts, country, device, lang, ref, COALESCE(via, 'link') AS via FROM beta_downloads WHERE day >= ? ORDER BY ts DESC LIMIT 25",
      since
    ),
    q<{ k: string; n: number; visitors: number }>(
      "SELECT COALESCE(via, 'link') AS k, COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors FROM beta_downloads WHERE day >= ? GROUP BY COALESCE(via, 'link')",
      since
    ),
    q<{ visitors: number }>("SELECT COUNT(DISTINCT vid) AS visitors FROM events WHERE event = 'beta_view' AND day >= ?", since),
    q<{ id: number; ts: number; kind: string; version: string; message: string; contact: string; lang: string; status: string }>(
      'SELECT id, ts, kind, version, message, contact, lang, status FROM beta_feedback ORDER BY ts DESC LIMIT 200'
    ),
  ]);
  return json({
    published, url, code, allTime, period, last7d, today, daily, countries, devices, refs, recent,
    via, viewers: Number(views[0]?.visitors) || 0, feedback,
  });
}

async function saveBetaLink(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  let body: { url?: unknown } | null;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const target = sanitizeBetaUrl(body?.url);
  if (target === null) return json({ error: 'invalid_url' }, 400);

  const db = env.DB!;
  await ensure(db);
  // The code never changes once made, so a link already sent to testers keeps working
  let code = await readMeta(db, BETA_CODE_KEY);
  if (!code) {
    code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
    await writeMeta(db, BETA_CODE_KEY, code);
  }
  await writeMeta(db, BETA_URL_KEY, target);
  return json({ ok: true, url: target, code });
}

export const BETA_FEEDBACK_KINDS = new Set(['bug', 'idea', 'impression']);

async function submitBetaFeedback(req: Request, env: Env): Promise<Response> {
  if (!env.DB) return json({ error: 'D1 binding DB is not configured' }, 503);
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ error: 'invalid_json' }, 400);
  // Silent honeypot drop for bots
  if (cleanText(body.website, 100)) return json({ ok: true }, 201);

  const kind = typeof body.kind === 'string' ? body.kind : '';
  if (!BETA_FEEDBACK_KINDS.has(kind)) return json({ error: 'invalid_kind' }, 400);
  const message = cleanText(body.message, 1000);
  if (!message) return json({ error: 'message_required' }, 400);

  const now = new Date();
  const vid = await computeVisitorHash(req, env, now.toISOString().slice(0, 10));
  await ensure(env.DB);
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM beta_feedback WHERE vid = ? AND ts >= ?')
    .bind(vid, now.getTime() - 3600000)
    .all<{ n: number }>();
  if ((recent.results[0]?.n ?? 0) >= 5) return json({ error: 'rate_limited' }, 429);

  await env.DB.prepare('INSERT INTO beta_feedback (ts, kind, version, message, contact, lang, status, vid) VALUES (?,?,?,?,?,?,?,?)')
    .bind(now.getTime(), kind, cleanText(body.version, 20), message, cleanText(body.contact, 80), body.lang === 'en' ? 'en' : 'ja', 'new', vid)
    .run();
  return json({ ok: true }, 201);
}

async function changeBetaFeedback(req: Request, env: Env, id: number): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  const db = env.DB!;
  await ensure(db);
  if (req.method === 'DELETE') {
    await db.prepare('DELETE FROM beta_feedback WHERE id = ?').bind(id).run();
    return json({ ok: true, id });
  }
  let body: { status?: unknown } | null;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  const status = body?.status;
  if (status !== 'new' && status !== 'done') return json({ error: 'invalid_status' }, 400);
  await db.prepare('UPDATE beta_feedback SET status = ? WHERE id = ?').bind(status, id).run();
  return json({ ok: true, id, status });
}

const ANNOUNCEMENT_SELECT_COLS =
  'id, slug, category, title_ja, title_en, body_ja, body_en, link_url, link_label_ja, link_label_en, pinned, published, target, expires_at, created_at, updated_at';

function parseOptionalExpiresAt(raw: unknown): { ok: true; value: number | null } | { ok: false } {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return { ok: true, value: Math.floor(raw) };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: true, value: null };
    const asNum = Number(trimmed);
    if (Number.isFinite(asNum) && asNum > 0) return { ok: true, value: Math.floor(asNum) };
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) return { ok: true, value: parsed };
  }
  return { ok: false };
}

async function listPublicAnnouncements(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const rawPlatform = (url.searchParams.get('platform') ?? '').trim().toLowerCase();
  const platform: 'web' | 'desktop' | null =
    rawPlatform === 'web' || rawPlatform === 'desktop' ? rawPlatform : null;
  const nowMs = Date.now();

  if (!env.DB) {
    const fallback = sortAnnouncements(
      DEFAULT_SEED_ANNOUNCEMENTS.filter((item) =>
        platform ? isAnnouncementActive(item, platform, nowMs) : item.published && (item.expiresAt === null || item.expiresAt > nowMs)
      )
    );
    return json({ announcements: fallback }, 200, PUBLIC_CORS_HEADERS);
  }

  await ensureAnnouncementsSeeded(env.DB);
  const res = await env.DB
    .prepare(
      `SELECT ${ANNOUNCEMENT_SELECT_COLS} FROM announcements WHERE published = 1 ORDER BY pinned DESC, created_at DESC, id DESC LIMIT 50`
    )
    .all<Record<string, unknown>>();

  const items = sortAnnouncements(
    res.results
      .map((row) => normalizeAnnouncementRow(row))
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .filter((item) =>
        platform
          ? isAnnouncementActive(item, platform, nowMs)
          : item.published && (item.expiresAt === null || item.expiresAt > nowMs)
      )
  );

  return json({ announcements: items }, 200, PUBLIC_CORS_HEADERS);
}

async function listAdminAnnouncements(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  await ensureAnnouncementsSeeded(env.DB!);

  const res = await env.DB!
    .prepare(
      `SELECT ${ANNOUNCEMENT_SELECT_COLS} FROM announcements ORDER BY pinned DESC, created_at DESC, id DESC LIMIT 200`
    )
    .all<Record<string, unknown>>();

  const nowMs = Date.now();
  const announcements = sortAnnouncements(
    res.results
      .map((row) => normalizeAnnouncementRow(row))
      .filter((item): item is NonNullable<typeof item> => item !== null)
  );

  const counts = { total: announcements.length, active: 0, draft: 0, expired: 0 };
  for (const item of announcements) {
    if (!item.published) counts.draft += 1;
    else if (item.expiresAt !== null && item.expiresAt <= nowMs) counts.expired += 1;
    else counts.active += 1;
  }

  return json({ announcements, counts });
}

async function createAdminAnnouncement(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ error: 'invalid_json' }, 400);

  const rawCategory = typeof body.category === 'string' ? body.category.trim() : 'info';
  if (!ALLOWED_ANNOUNCEMENT_CATEGORIES.has(rawCategory as AnnouncementCategory)) {
    return json({ error: 'invalid_category' }, 400);
  }
  const category = rawCategory as AnnouncementCategory;

  const rawTarget = typeof body.target === 'string' ? body.target.trim() : 'all';
  if (!ALLOWED_ANNOUNCEMENT_TARGETS.has(rawTarget as AnnouncementTarget)) {
    return json({ error: 'invalid_target' }, 400);
  }
  const target = rawTarget as AnnouncementTarget;

  const titleJa = cleanText(body.titleJa ?? body.title_ja, 120);
  if (!titleJa) return json({ error: 'title_required' }, 400);
  const titleEn = cleanText(body.titleEn ?? body.title_en, 140);
  const bodyJa = cleanText(body.bodyJa ?? body.body_ja, 400);
  const bodyEn = cleanText(body.bodyEn ?? body.body_en, 400);

  const linkCheck = sanitizeAnnouncementLinkUrl(body.linkUrl ?? body.link_url ?? '');
  if (!linkCheck.ok) return json({ error: 'invalid_link_url' }, 400);
  const linkLabelJa = cleanText(body.linkLabelJa ?? body.link_label_ja, 40);
  const linkLabelEn = cleanText(body.linkLabelEn ?? body.link_label_en, 40);

  const expiresCheck = parseOptionalExpiresAt(body.expiresAt ?? body.expires_at);
  if (!expiresCheck.ok) return json({ error: 'invalid_expires_at' }, 400);

  const pinned = body.pinned === true || body.pinned === 1 ? 1 : 0;
  const published = body.published === false || body.published === 0 ? 0 : 1;
  const nowMs = Date.now();
  const slug = `ann-${nowMs}-${Math.random().toString(36).slice(2, 8)}`;

  await ensureAnnouncementsSeeded(env.DB!);
  await env.DB!
    .prepare(
      'INSERT INTO announcements (slug, category, title_ja, title_en, body_ja, body_en, link_url, link_label_ja, link_label_en, pinned, published, target, expires_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    )
    .bind(
      slug,
      category,
      titleJa,
      titleEn,
      bodyJa,
      bodyEn,
      linkCheck.value,
      linkLabelJa,
      linkLabelEn,
      pinned,
      published,
      target,
      expiresCheck.value,
      nowMs,
      nowMs
    )
    .run();

  const createdRes = await env.DB!
    .prepare(`SELECT ${ANNOUNCEMENT_SELECT_COLS} FROM announcements WHERE slug = ? LIMIT 1`)
    .bind(slug)
    .all<Record<string, unknown>>();
  const announcement = createdRes.results[0]
    ? normalizeAnnouncementRow(createdRes.results[0])
    : null;

  return json({ ok: true, announcement }, 201);
}

async function updateAdminAnnouncement(req: Request, env: Env, id: number): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  if (!Number.isSafeInteger(id) || id <= 0) return json({ error: 'invalid_id' }, 400);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ error: 'invalid_json' }, 400);

  await ensureAnnouncementsSeeded(env.DB!);
  const existingRes = await env.DB!
    .prepare(`SELECT ${ANNOUNCEMENT_SELECT_COLS} FROM announcements WHERE id = ? LIMIT 1`)
    .bind(id)
    .all<Record<string, unknown>>();
  const existing = existingRes.results[0] ? normalizeAnnouncementRow(existingRes.results[0]) : null;
  if (!existing) return json({ error: 'not_found' }, 404);

  let category = existing.category;
  if (body.category !== undefined) {
    const rawCat = typeof body.category === 'string' ? body.category.trim() : '';
    if (!ALLOWED_ANNOUNCEMENT_CATEGORIES.has(rawCat as AnnouncementCategory)) {
      return json({ error: 'invalid_category' }, 400);
    }
    category = rawCat as AnnouncementCategory;
  }

  let target = existing.target;
  if (body.target !== undefined) {
    const rawTarget = typeof body.target === 'string' ? body.target.trim() : '';
    if (!ALLOWED_ANNOUNCEMENT_TARGETS.has(rawTarget as AnnouncementTarget)) {
      return json({ error: 'invalid_target' }, 400);
    }
    target = rawTarget as AnnouncementTarget;
  }

  const titleJa =
    body.titleJa !== undefined || body.title_ja !== undefined
      ? cleanText(body.titleJa ?? body.title_ja, 120)
      : existing.titleJa;
  if (!titleJa) return json({ error: 'title_required' }, 400);

  const titleEn =
    body.titleEn !== undefined || body.title_en !== undefined
      ? cleanText(body.titleEn ?? body.title_en, 140)
      : existing.titleEn;
  const bodyJa =
    body.bodyJa !== undefined || body.body_ja !== undefined
      ? cleanText(body.bodyJa ?? body.body_ja, 400)
      : existing.bodyJa;
  const bodyEn =
    body.bodyEn !== undefined || body.body_en !== undefined
      ? cleanText(body.bodyEn ?? body.body_en, 400)
      : existing.bodyEn;

  let linkUrl = existing.linkUrl;
  if (body.linkUrl !== undefined || body.link_url !== undefined) {
    const linkCheck = sanitizeAnnouncementLinkUrl(body.linkUrl ?? body.link_url);
    if (!linkCheck.ok) return json({ error: 'invalid_link_url' }, 400);
    linkUrl = linkCheck.value;
  }

  const linkLabelJa =
    body.linkLabelJa !== undefined || body.link_label_ja !== undefined
      ? cleanText(body.linkLabelJa ?? body.link_label_ja, 40)
      : existing.linkLabelJa;
  const linkLabelEn =
    body.linkLabelEn !== undefined || body.link_label_en !== undefined
      ? cleanText(body.linkLabelEn ?? body.link_label_en, 40)
      : existing.linkLabelEn;

  let expiresAt = existing.expiresAt;
  if (body.expiresAt !== undefined || body.expires_at !== undefined) {
    const expiresCheck = parseOptionalExpiresAt(body.expiresAt ?? body.expires_at);
    if (!expiresCheck.ok) return json({ error: 'invalid_expires_at' }, 400);
    expiresAt = expiresCheck.value;
  }

  const pinned =
    body.pinned !== undefined ? (body.pinned === true || body.pinned === 1 ? 1 : 0) : existing.pinned ? 1 : 0;
  const published =
    body.published !== undefined
      ? body.published === false || body.published === 0
        ? 0
        : 1
      : existing.published
        ? 1
        : 0;
  const updatedAt = Date.now();

  await env.DB!
    .prepare(
      'UPDATE announcements SET category = ?, title_ja = ?, title_en = ?, body_ja = ?, body_en = ?, link_url = ?, link_label_ja = ?, link_label_en = ?, pinned = ?, published = ?, target = ?, expires_at = ?, updated_at = ? WHERE id = ?'
    )
    .bind(
      category,
      titleJa,
      titleEn,
      bodyJa,
      bodyEn,
      linkUrl,
      linkLabelJa,
      linkLabelEn,
      pinned,
      published,
      target,
      expiresAt,
      updatedAt,
      id
    )
    .run();

  const updated = normalizeAnnouncementRow({
    id,
    slug: existing.slug,
    category,
    title_ja: titleJa,
    title_en: titleEn,
    body_ja: bodyJa,
    body_en: bodyEn,
    link_url: linkUrl,
    link_label_ja: linkLabelJa,
    link_label_en: linkLabelEn,
    pinned,
    published,
    target,
    expires_at: expiresAt,
    created_at: existing.createdAt,
    updated_at: updatedAt,
  });

  return json({ ok: true, announcement: updated });
}

async function deleteAdminAnnouncement(req: Request, env: Env, id: number): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  if (!Number.isSafeInteger(id) || id <= 0) return json({ error: 'invalid_id' }, 400);

  await ensureAnnouncementsSeeded(env.DB!);
  await env.DB!.prepare('DELETE FROM announcements WHERE id = ?').bind(id).run();
  return json({ ok: true, id });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    if (pathname === '/api/announcements' && req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: PUBLIC_CORS_HEADERS });
    }
    if (pathname === '/api/announcements' && req.method === 'GET') {
      return listPublicAnnouncements(req, env);
    }
    if (pathname === '/api/collect' && req.method === 'POST') return collect(req, env);
    if (pathname === '/api/collect-search' && req.method === 'POST') return collectSearch(req, env);
    if (pathname === '/api/desktop-download' && req.method === 'POST') return handleDesktopDownloadBeacon(req, env);
    if (pathname === '/api/download/desktop' && (req.method === 'GET' || req.method === 'HEAD')) {
      return handleDesktopDownloadRedirect(req, env);
    }
    if (pathname === '/api/award-requests' && req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: desktopFormCors(req) });
    }
    if (pathname === '/api/award-requests' && req.method === 'POST') {
      return withHeaders(await submitAwardRequest(req, env), desktopFormCors(req));
    }
    if (pathname === '/api/admin/stats' && req.method === 'GET') return stats(req, env);
    if (pathname === '/api/admin/searches' && req.method === 'GET') return adminSearches(req, env);
    if (pathname === '/api/admin/desktop-downloads' && req.method === 'GET') return desktopDownloadStats(req, env);
    if (pathname === '/api/admin/store-stats' && req.method === 'GET') return adminStoreStats(req, env);
    if (pathname === '/api/admin/beta-downloads' && req.method === 'GET') return betaDownloadStats(req, env);
    if (pathname === '/api/admin/beta-downloads' && req.method === 'PUT') return saveBetaLink(req, env);
    if (pathname === '/api/beta' && req.method === 'GET') return json({ beta: await readPublicBeta(env) });
    if (pathname === '/api/download/beta' && (req.method === 'GET' || req.method === 'HEAD')) return handlePublicBetaDownload(req, env);
    if (pathname === '/api/beta-feedback' && req.method === 'POST') return submitBetaFeedback(req, env);
    const feedbackMatch = /^\/api\/admin\/beta-feedback\/(\d{1,15})$/.exec(pathname);
    if (feedbackMatch && (req.method === 'PATCH' || req.method === 'DELETE')) {
      return changeBetaFeedback(req, env, Number(feedbackMatch[1]));
    }
    const betaMatch = /^\/beta\/([0-9a-f]+)\/?$/.exec(pathname);
    if (betaMatch && (req.method === 'GET' || req.method === 'HEAD')) return handleBetaRedirect(req, env, betaMatch[1]);
    if (pathname === '/api/admin/announcements' && req.method === 'GET') return listAdminAnnouncements(req, env);
    if (pathname === '/api/admin/announcements' && req.method === 'POST') return createAdminAnnouncement(req, env);
    const annMatch = /^\/api\/admin\/announcements\/(\d+)$/.exec(pathname);
    if (annMatch) {
      const id = Number(annMatch[1]);
      if (req.method === 'PATCH') return updateAdminAnnouncement(req, env, id);
      if (req.method === 'DELETE') return deleteAdminAnnouncement(req, env, id);
    }
    if (pathname === '/api/admin/award-requests' && req.method === 'GET') return listAwardRequests(req, env);
    const reqMatch = /^\/api\/admin\/award-requests\/(\d+)$/.exec(pathname);
    if (reqMatch) {
      const id = Number(reqMatch[1]);
      if (req.method === 'PATCH') return updateAwardRequestStatus(req, env, id);
      if (req.method === 'DELETE') return deleteAwardRequest(req, env, id);
    }
    if (pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);

    const norm = normalizePathname(pathname);
    if ((req.method === 'GET' || req.method === 'HEAD') && norm === '/admin') {
      const res = await env.ASSETS.fetch(req);
      const headers = new Headers(res.headers);
      headers.set('x-robots-tag', 'noindex, nofollow');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && resolvePageFromPath(norm) !== null) {
      const res = await env.ASSETS.fetch(req);
      const ct = res.headers.get('content-type') ?? '';
      if (ct.includes('text/html')) {
        const rewritten = rewriteHtmlForSeo(await res.text(), url);
        const headers = new Headers(res.headers);
        headers.delete('content-length');
        headers.set('content-type', 'text/html; charset=utf-8');
        return new Response(req.method === 'HEAD' ? null : rewritten, {
          status: res.status,
          statusText: res.statusText,
          headers,
        });
      }
      return res;
    }

    return env.ASSETS.fetch(req);
  },
};
