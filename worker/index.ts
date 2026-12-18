// Cloudflare Worker: anonymous, cookieless usage analytics + token-protected admin stats.
// Static assets are served through the ASSETS binding; only /api/* runs the Worker first.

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
  'backup_export', 'backup_import', 'copy_prompt', 'view_meta', 'view_items', 'view_macro', 'lang_switch',
]);

const SCHEMA = `CREATE TABLE IF NOT EXISTS events (
  ts INTEGER NOT NULL, day TEXT NOT NULL, event TEXT NOT NULL,
  lang TEXT, device TEXT, ref TEXT, country TEXT, vid TEXT
)`;
const INDEX = `CREATE INDEX IF NOT EXISTS idx_events_day ON events(day, event)`;
let ready = false;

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

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function ensure(db: D1DB) {
  if (ready) return;
  await db.exec(SCHEMA.replace(/\n\s*/g, ' '));
  await db.exec(INDEX);
  ready = true;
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
  // Daily-rotating anonymous hash: not linkable across days, raw IP/UA never stored.
  const ip = req.headers.get('cf-connecting-ip') ?? '';
  const vid = await sha256(`${ip}|${req.headers.get('user-agent') ?? ''}|${day}|${env.ANALYTICS_SALT ?? 'dl'}`);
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
  const token = env.ADMIN_TOKEN;
  if (!token) return json({ error: 'ADMIN_TOKEN is not configured' }, 503);
  const auth = req.headers.get('authorization') ?? '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!timingSafeEqual(given, token)) return json({ error: 'unauthorized' }, 401);
  if (!env.DB) return json({ error: 'D1 binding DB is not configured' }, 503);
  const days = Math.min(90, Math.max(1, Number(new URL(req.url).searchParams.get('days')) || 14));
  const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
  await ensure(env.DB);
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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === '/api/collect' && req.method === 'POST') return collect(req, env);
    if (pathname === '/api/admin/stats' && req.method === 'GET') return stats(req, env);
    if (pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    return env.ASSETS.fetch(req);
  },
};
