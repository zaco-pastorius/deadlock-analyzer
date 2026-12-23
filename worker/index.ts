// Cloudflare Worker: anonymous, cookieless usage analytics + token-protected admin stats + edge SEO metadata.
// Static assets are served through the ASSETS binding; /api/* and SPA routes run the Worker first.

import {
  ROUTE_SEO_MAP,
  buildPageUrl,
  normalizePathname,
  resolvePageFromLocation,
  resolvePageFromPath,
  type SeoLang,
} from '../src/seo/routes.ts';

interface D1Result<T> { results: T[] }
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}
interface D1DB { prepare(q: string): D1Stmt; exec(q: string): Promise<unknown> }

export interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DB?: D1DB;
  ADMIN_TOKEN?: string;
  ANALYTICS_SALT?: string;
}

export const ALLOWED_EVENTS = new Set([
  'pageview', 'load_sample', 'api_fetch', 'manual_submit', 'share_card',
  'backup_export', 'backup_import', 'copy_prompt', 'view_meta', 'view_items', 'view_macro', 'view_guide', 'award_request', 'lang_switch',
]);

export const ALLOWED_REQUEST_CATEGORIES = new Set(['title', 'medal', 'spicy']);
export const ALLOWED_REQUEST_STATUSES = new Set(['new', 'adopted', 'archived']);

const SCHEMA = `CREATE TABLE IF NOT EXISTS events (
  ts INTEGER NOT NULL, day TEXT NOT NULL, event TEXT NOT NULL,
  lang TEXT, device TEXT, ref TEXT, country TEXT, vid TEXT
)`;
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
const initializedDbs = new WeakSet<D1DB>();

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });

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
  const baseMeta = ROUTE_SEO_MAP[page][lang];
  const meta = isBrokerSub
    ? lang === 'en'
      ? {
          title: 'Deadlock Holiday Broker Items (All 67 Free Gifts) | Deadlock Analyzer',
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
          title: '【Deadlock】ホリデー・ブローカー限定67種 全効果・代償一覧（日英対応） | Deadlock 戦績アナライザー',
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
  const canonicalBase = buildPageUrl(page, lang);
  const jaBase = buildPageUrl(page, 'ja');
  const enBase = buildPageUrl(page, 'en');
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
  await db.exec(REQUESTS_SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(REQUESTS_INDEX);
  initializedDbs.add(db);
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
  const country = (req as Request & { cf?: { country?: string } }).cf?.country ?? '';
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const vid = await computeVisitorHash(req, env, day);
  try {
    await ensure(env.DB);
    await env.DB.prepare('INSERT INTO events (ts, day, event, lang, device, ref, country, vid) VALUES (?,?,?,?,?,?,?,?)')
      .bind(now.getTime(), day, event, lang, device, ref, country, vid).run();
    if (Math.random() < 0.01) {
      const cutoff = new Date(now.getTime() - 120 * 86400000).toISOString().slice(0, 10);
      await env.DB.prepare('DELETE FROM events WHERE day < ?').bind(cutoff).run();
    }
  } catch { /* never surface analytics errors */ }
  return new Response(null, { status: 204 });
}

async function stats(req: Request, env: Env): Promise<Response> {
  const denied = requireAdmin(req, env);
  if (denied) return denied;
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 14));
  const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
  await ensure(env.DB!);
  const q = async <T,>(sql: string) => (await env.DB!.prepare(sql).bind(since).all<T>()).results;
  const [daily, events, langs, devices, refs, countries] = await Promise.all([
    q<{ day: string; views: number; visitors: number }>(`SELECT day, COUNT(*) views, COUNT(DISTINCT vid) visitors FROM events WHERE event='pageview' AND day>=? GROUP BY day ORDER BY day`),
    q<{ event: string; n: number; visitors: number }>(`SELECT event, COUNT(*) n, COUNT(DISTINCT vid) visitors FROM events WHERE day>=? GROUP BY event ORDER BY n DESC`),
    q<{ k: string; n: number }>(`SELECT lang k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY lang ORDER BY n DESC`),
    q<{ k: string; n: number }>(`SELECT device k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY device ORDER BY n DESC`),
    q<{ k: string; n: number }>(`SELECT ref k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY ref ORDER BY n DESC LIMIT 10`),
    q<{ k: string; n: number }>(`SELECT country k, COUNT(*) n FROM events WHERE event='pageview' AND day>=? GROUP BY country ORDER BY n DESC LIMIT 10`),
  ]);
  return json({ days, since, daily, events, langs, devices, refs, countries });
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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    if (pathname === '/api/collect' && req.method === 'POST') return collect(req, env);
    if (pathname === '/api/award-requests' && req.method === 'POST') return submitAwardRequest(req, env);
    if (pathname === '/api/admin/stats' && req.method === 'GET') return stats(req, env);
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
