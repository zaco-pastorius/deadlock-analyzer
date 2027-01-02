import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import worker, {
  classifyReleaseAssetFormat,
  cleanText,
  cleanToken,
  resetGitHubReleasesCacheForTest,
  resetPublicBetaCacheForTest,
  parsePublicBeta,
  PUBLIC_BETA_BASE,
  resolveDesktopDownloadTarget,
  rewriteHtmlForSeo,
  sanitizeInstallerAssetName,
  sanitizeVersionTag,
  summarizeGitHubReleases,
  timingSafeEqual,
  type Env,
} from './index.ts';

import { resetMsStoreCacheForTest, type MsStoreStats } from './msStore.ts';

const INDEX_HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

interface MockRequestRow {
  id: number;
  ts: number;
  category: string;
  title: string;
  description: string;
  condition_idea: string;
  submitter: string;
  lang: string;
  status: string;
  vid: string;
}

interface MockDownloadRow {
  ts: number;
  day: string;
  channel: string;
  version: string;
  asset: string;
  lang: string;
  device: string;
  ref: string;
  country: string;
  region: string;
  vid: string;
}

interface MockAnnouncementRow {
  id: number;
  slug: string;
  category: string;
  title_ja: string;
  title_en: string;
  body_ja: string;
  body_en: string;
  link_url: string;
  link_label_ja: string;
  link_label_en: string;
  pinned: number;
  published: number;
  target: string;
  expires_at: number | null;
  created_at: number;
  updated_at: number;
}

function fakeEnv(
  withDb = true,
  htmlAsset = false,
  fetchGithub?: typeof fetch
): {
  env: Env;
  rows: unknown[][];
  awardRows: MockRequestRow[];
  downloadRows: MockDownloadRow[];
  announcementRows: MockAnnouncementRow[];
} {
  const rows: unknown[][] = [];
  const awardRows: MockRequestRow[] = [];
  const downloadRows: MockDownloadRow[] = [];
  const announcementRows: MockAnnouncementRow[] = [];
  const appMeta = new Map<string, string>();
  let nextReqId = 1;
  let nextAnnId = 1;

  const stmt = (sql: string) => ({
    args: [] as unknown[],
    bind(...v: unknown[]) { this.args = v; return this; },
    async run() {
      if (sql.startsWith('INSERT INTO events')) {
        rows.push(this.args);
      } else if (sql.startsWith('INSERT INTO desktop_downloads')) {
        const [ts, day, channel, version, asset, lang, device, ref, country, region, vid] = this.args;
        downloadRows.push({
          ts: Number(ts),
          day: String(day),
          channel: String(channel),
          version: String(version),
          asset: String(asset),
          lang: String(lang),
          device: String(device),
          ref: String(ref),
          country: String(country),
          region: String(region),
          vid: String(vid),
        });
      } else if (sql.startsWith('INSERT INTO award_requests')) {
        const [ts, category, title, description, condition_idea, submitter, lang, status, vid] = this.args;
        awardRows.push({
          id: nextReqId++,
          ts: Number(ts),
          category: String(category),
          title: String(title),
          description: String(description),
          condition_idea: String(condition_idea),
          submitter: String(submitter),
          lang: String(lang),
          status: String(status),
          vid: String(vid),
        });
      } else if (sql.startsWith('UPDATE award_requests SET status = ? WHERE id = ?')) {
        const [status, id] = this.args;
        const target = awardRows.find((r) => r.id === Number(id));
        if (target) target.status = String(status);
      } else if (sql.startsWith('DELETE FROM award_requests WHERE id = ?')) {
        const [id] = this.args;
        const idx = awardRows.findIndex((r) => r.id === Number(id));
        if (idx >= 0) awardRows.splice(idx, 1);
      } else if (sql.startsWith('INSERT OR IGNORE INTO app_meta')) {
        const [k, v] = this.args;
        if (!appMeta.has(String(k))) appMeta.set(String(k), String(v));
      } else if (sql.startsWith('INSERT OR REPLACE INTO app_meta')) {
        const [k, v] = this.args;
        appMeta.set(String(k), String(v));
      } else if (
        sql.startsWith('INSERT OR IGNORE INTO announcements') ||
        sql.startsWith('INSERT INTO announcements')
      ) {
        const [
          slug,
          category,
          title_ja,
          title_en,
          body_ja,
          body_en,
          link_url,
          link_label_ja,
          link_label_en,
          pinned,
          published,
          target,
          expires_at,
          created_at,
          updated_at,
        ] = this.args;
        const slugStr = String(slug ?? '');
        if (slugStr && announcementRows.some((r) => r.slug === slugStr)) {
          return {};
        }
        announcementRows.push({
          id: nextAnnId++,
          slug: slugStr,
          category: String(category),
          title_ja: String(title_ja),
          title_en: String(title_en),
          body_ja: String(body_ja),
          body_en: String(body_en),
          link_url: String(link_url),
          link_label_ja: String(link_label_ja),
          link_label_en: String(link_label_en),
          pinned: Number(pinned),
          published: Number(published),
          target: String(target),
          expires_at: expires_at === null || expires_at === undefined ? null : Number(expires_at),
          created_at: Number(created_at),
          updated_at: Number(updated_at),
        });
      } else if (sql.startsWith('UPDATE announcements SET')) {
        const [
          category,
          title_ja,
          title_en,
          body_ja,
          body_en,
          link_url,
          link_label_ja,
          link_label_en,
          pinned,
          published,
          target,
          expires_at,
          updated_at,
          id,
        ] = this.args;
        const row = announcementRows.find((r) => r.id === Number(id));
        if (row) {
          row.category = String(category);
          row.title_ja = String(title_ja);
          row.title_en = String(title_en);
          row.body_ja = String(body_ja);
          row.body_en = String(body_en);
          row.link_url = String(link_url);
          row.link_label_ja = String(link_label_ja);
          row.link_label_en = String(link_label_en);
          row.pinned = Number(pinned);
          row.published = Number(published);
          row.target = String(target);
          row.expires_at = expires_at === null || expires_at === undefined ? null : Number(expires_at);
          row.updated_at = Number(updated_at);
        }
      } else if (sql.startsWith('DELETE FROM announcements WHERE id = ?')) {
        const [id] = this.args;
        const idx = announcementRows.findIndex((r) => r.id === Number(id));
        if (idx >= 0) announcementRows.splice(idx, 1);
      }
      return {};
    },
    async all() {
      if (sql.startsWith('SELECT value FROM app_meta WHERE key = ?')) {
        const val = appMeta.get(String(this.args[0]));
        return { results: val !== undefined ? [{ value: val }] : [] };
      }
      if (sql.includes('FROM announcements')) {
        if (sql.includes('WHERE slug = ?')) {
          const found = announcementRows.filter((r) => r.slug === String(this.args[0]));
          return { results: found.slice(0, 1) };
        }
        if (sql.includes('WHERE id = ?')) {
          const found = announcementRows.filter((r) => r.id === Number(this.args[0]));
          return { results: found.slice(0, 1) };
        }
        const onlyPub = sql.includes('WHERE published = 1');
        const list = (onlyPub ? announcementRows.filter((r) => r.published === 1) : announcementRows)
          .slice()
          .sort((a, b) => b.pinned - a.pinned || b.created_at - a.created_at || b.id - a.id);
        return { results: list };
      }
      if (sql.startsWith('SELECT COUNT(*) AS n FROM award_requests WHERE vid = ? AND ts >= ?')) {
        const [vid, since] = this.args;
        const n = awardRows.filter((r) => r.vid === String(vid) && r.ts >= Number(since)).length;
        return { results: [{ n }] };
      }
      if (sql.startsWith('SELECT status, COUNT(*) AS n FROM award_requests GROUP BY status')) {
        const map = new Map<string, number>();
        for (const r of awardRows) map.set(r.status, (map.get(r.status) ?? 0) + 1);
        return { results: Array.from(map.entries()).map(([status, n]) => ({ status, n })) };
      }
      if (sql.includes('FROM award_requests')) {
        const filterStatus = sql.includes('WHERE status = ?') ? String(this.args[0]) : null;
        const filtered = (filterStatus ? awardRows.filter((r) => r.status === filterStatus) : awardRows)
          .slice()
          .sort((a, b) => b.ts - a.ts || b.id - a.id)
          .map(({ vid: _vid, ...pub }) => pub);
        return { results: filtered };
      }
      if (sql.includes('FROM desktop_downloads')) {
        const filterDayEq = sql.includes('WHERE day = ?') ? String(this.args[0]) : null;
        const filterDayGe = sql.includes('WHERE day >= ?') ? String(this.args[0]) : null;
        const subset = downloadRows.filter((r) => {
          if (filterDayEq && r.day !== filterDayEq) return false;
          if (filterDayGe && r.day < filterDayGe) return false;
          return true;
        });
        if (sql.startsWith('SELECT COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors FROM desktop_downloads')) {
          return { results: [{ n: subset.length, visitors: new Set(subset.map((r) => r.vid)).size }] };
        }
        if (sql.startsWith('SELECT COUNT(*) AS n FROM desktop_downloads')) {
          return { results: [{ n: subset.length }] };
        }
        if (sql.includes('GROUP BY day ORDER BY day')) {
          const map = new Map<string, { downloads: number; vids: Set<string> }>();
          for (const r of subset) {
            const cur = map.get(r.day) ?? { downloads: 0, vids: new Set() };
            cur.downloads += 1;
            cur.vids.add(r.vid);
            map.set(r.day, cur);
          }
          return {
            results: Array.from(map.entries())
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([day, v]) => ({ day, downloads: v.downloads, visitors: v.vids.size })),
          };
        }
        if (sql.includes('SELECT country AS k, COUNT(*) AS n, COUNT(DISTINCT vid) AS visitors')) {
          const map = new Map<string, { n: number; vids: Set<string> }>();
          for (const r of subset) {
            const cur = map.get(r.country) ?? { n: 0, vids: new Set() };
            cur.n += 1;
            cur.vids.add(r.vid);
            map.set(r.country, cur);
          }
          return {
            results: Array.from(map.entries())
              .sort((a, b) => b[1].n - a[1].n)
              .map(([k, v]) => ({ k, n: v.n, visitors: v.vids.size })),
          };
        }
        if (sql.includes('GROUP BY country, region')) {
          const map = new Map<string, number>();
          for (const r of subset) {
            if (!r.region) continue;
            const key = `${r.country}\0${r.region}`;
            map.set(key, (map.get(key) ?? 0) + 1);
          }
          return {
            results: Array.from(map.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([key, n]) => {
                const [country, region] = key.split('\0');
                return { country, region, n };
              }),
          };
        }
        const simpleGroupMatch = /^SELECT (\w+) AS k, COUNT\(\*\) AS n FROM desktop_downloads/.exec(sql);
        if (simpleGroupMatch) {
          const col = simpleGroupMatch[1] as keyof MockDownloadRow;
          const map = new Map<string, number>();
          for (const r of subset) {
            const k = String(r[col] ?? '');
            map.set(k, (map.get(k) ?? 0) + 1);
          }
          return {
            results: Array.from(map.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([k, n]) => ({ k, n })),
          };
        }
        if (sql.startsWith('SELECT ts, day, channel, version, asset, country, region, lang, device, ref FROM desktop_downloads')) {
          return {
            results: subset
              .slice()
              .sort((a, b) => b.ts - a.ts)
              .slice(0, 25)
              .map(({ vid: _vid, ...pub }) => pub),
          };
        }
      }
      return { results: [] };
    },
  });
  const env = {
    ASSETS: {
      fetch: async () =>
        htmlAsset
          ? new Response(INDEX_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } })
          : new Response('asset'),
    },
    ADMIN_TOKEN: 'secret-token',
    FETCH_GITHUB: fetchGithub,
    DB: withDb ? { prepare: (q: string) => stmt(q), exec: async () => ({}) } : undefined,
  } as unknown as Env;
  return { env, rows, awardRows, downloadRows, announcementRows };
}
const post = (body: unknown, h: Record<string, string> = {}) =>
  new Request('https://x.test/api/collect', { method: 'POST', body: JSON.stringify(body), headers: h });

test('helpers', () => {
  assert.equal(cleanToken('abc.def'), 'abc.def');
  assert.equal(cleanToken('a b'), null);
  assert.equal(cleanToken(5), null);
  assert.equal(cleanText('  hello\u0000world  ', 8), 'hellowor');
  assert.equal(cleanText(123, 10), '');
  assert.ok(timingSafeEqual('a', 'a'));
  assert.ok(!timingSafeEqual('a', 'b'));
  assert.ok(!timingSafeEqual('a', 'ab'));
});

test('collect stores allowed events only, never raw IP', async () => {
  const { env, rows } = fakeEnv();
  const ok = await worker.fetch(post({ e: 'pageview', l: 'en', d: 'mobile', r: 'google.com' }, { 'cf-connecting-ip': '1.2.3.4' }), env);
  assert.equal(ok.status, 204);
  assert.equal(rows.length, 1);
  assert.ok(!JSON.stringify(rows).includes('1.2.3.4'));
  assert.equal((await worker.fetch(post({ e: 'evil' }), env)).status, 400);
  assert.equal((await worker.fetch(post({ e: 'pageview' }, { dnt: '1' }), env)).status, 204);
  assert.equal(rows.length, 1);
});

test('admin stats requires bearer token', async () => {
  const { env } = fakeEnv();
  const get = (h: Record<string, string> = {}) => worker.fetch(new Request('https://x.test/api/admin/stats', { headers: h }), env);
  assert.equal((await get()).status, 401);
  assert.equal((await get({ authorization: 'Bearer nope' })).status, 401);
  assert.equal((await get({ authorization: 'Bearer secret-token' })).status, 200);
  const noTok = { ...env, ADMIN_TOKEN: undefined } as Env;
  assert.equal((await worker.fetch(new Request('https://x.test/api/admin/stats'), noTok)).status, 503);
});

// The traffic queries rely on window functions, so they run on real SQLite instead of the hand-written matcher.
function sqliteEnv() {
  const db = new DatabaseSync(':memory:');
  const prepare = (sql: string) => {
    let args: SQLInputValue[] = [];
    const stmt = {
      bind(...v: SQLInputValue[]) { args = v; return stmt; },
      async run() { return db.prepare(sql).run(...args); },
      async all() { return { results: db.prepare(sql).all(...args) }; },
    };
    return stmt;
  };
  const env = {
    ASSETS: { fetch: async () => new Response('asset') },
    ADMIN_TOKEN: 'secret-token',
    DB: { prepare, exec: async (sql: string) => db.exec(sql) },
  } as unknown as Env;
  return { db, env };
}

test('admin stats: tagged links, behaviour by source, funnel and previous period on a pre-tag table', async () => {
  const { db, env } = sqliteEnv();
  db.exec('CREATE TABLE events (ts INTEGER NOT NULL, day TEXT NOT NULL, event TEXT NOT NULL, lang TEXT, device TEXT, ref TEXT, country TEXT, vid TEXT)');
  const DAY = 86400000;
  const old = (agoMs: number, event: string, vid: string, ref = '') => {
    const ts = Date.now() - agoMs;
    db.prepare('INSERT INTO events (ts, day, event, lang, device, ref, country, vid) VALUES (?,?,?,?,?,?,?,?)')
      .run(ts, new Date(ts).toISOString().slice(0, 10), event, 'ja', 'mobile', ref, 'JP', vid);
  };
  const stats = async () => {
    const res = await worker.fetch(
      new Request('https://x.test/api/admin/stats?days=7', { headers: { authorization: 'Bearer secret-token' } }), env);
    assert.equal(res.status, 200);
    return res.json() as Promise<any>;
  };
  // Old rows, without the tag columns
  old(2 * DAY, 'pageview', 'g1', 'google.co.jp');
  old(2 * DAY - 1000, 'pageview', 'g1'); // reload without a referrer must not add a visitor
  old(2 * DAY - 2000, 'api_fetch', 'g1');
  old(7 * DAY + 60000, 'pageview', 'p1');
  assert.equal((await stats()).previous, null, 'the data does not cover the whole previous period');
  old(13 * DAY, 'pageview', 'p2');

  const visit = async (ip: string, events: string[], tag: Record<string, string> = {}, r = '') => {
    for (const e of events) {
      assert.equal((await worker.fetch(post({ e, l: 'ja', d: 'mobile', r, ...tag }, { 'cf-connecting-ip': ip }), env)).status, 204);
    }
  };
  await visit('1.1.1.1', ['pageview', 'api_fetch', 'share_card'], { s: 'instagram', c: 'reel1' });
  await visit('2.2.2.2', ['pageview', 'share_card'], {}, 'l.instagram.com');
  await visit('3.3.3.3', ['pageview', 'desktop_download'], { s: '<script>', c: 'x' });

  const s = await stats();
  assert.deepEqual(s.totals, { views: 5, visitors: 4, analyzed: 2 });
  assert.deepEqual(s.previous, { views: 2, visitors: 2, analyzed: 0 });
  assert.deepEqual(s.traffic.funnel, { visitors: 4, analyzed: 2, shared: 2, analyzedShared: 1, downloaded: 1 });
  const by = Object.fromEntries(s.traffic.sources.map((x: any) => [x.k, [x.visitors, x.analyzed, x.shared, x.downloaded]]));
  assert.deepEqual(by, { Instagram: [2, 1, 2, 0], Google: [1, 1, 0, 0], '': [1, 0, 0, 1] });
  assert.deepEqual(s.traffic.campaigns.map((c: any) => [c.source, c.campaign, c.visitors]), [['Instagram', 'reel1', 1]]);
});

test('admin stats: usage by local hour and weekday, without today', async () => {
  const { db, env } = sqliteEnv();
  const stats = async (tz: number) => (await (await worker.fetch(
    new Request(`https://x.test/api/admin/stats?days=7&tz=${tz}`, { headers: { authorization: 'Bearer secret-token' } }), env)).json()) as any;
  assert.equal((await stats(540)).usage.days, 0);
  const todayJst = Math.floor((Date.now() + 9 * 3600000) / 86400000) * 86400000 - 9 * 3600000;
  const add = (ts: number, vid: string) => db
    .prepare("INSERT INTO events (ts, day, event, lang, device, ref, country, vid) VALUES (?,?,'pageview','ja','mobile','','JP',?)")
    .run(ts, new Date(ts).toISOString().slice(0, 10), vid);
  const yesterday21 = todayJst - 3 * 3600000;
  add(yesterday21, 'a'); add(yesterday21 + 60000, 'a'); add(yesterday21, 'b');
  add(todayJst - 2 * 86400000 + 30 * 60000, 'c'); // 00:30 two days ago
  add(todayJst, 'today');
  const jst = (await stats(540)).usage;
  assert.equal(jst.days, 2);
  assert.deepEqual([jst.hours[21], jst.hours[0], jst.hours.reduce((x: number, y: number) => x + y)], [2, 1, 3]);
  const weekday = new Date(yesterday21 + 9 * 3600000).getUTCDay();
  assert.equal(jst.weekdays[weekday], 2);
  assert.equal(jst.weekdays[(weekday + 6) % 7], 1);
  assert.equal((await stats(480)).usage.hours[20], 2, 'an hour earlier in UTC+8');
});

test('search log: counts and times without visitor data, validation, retention and admin lists', async () => {
  const { db, env } = sqliteEnv();
  const send = async (body: unknown, h: Record<string, string> = {}) =>
    (await worker.fetch(new Request('https://x.test/api/collect-search', {
      method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': '9.8.7.6', 'user-agent': 'UA-secret', ...h },
    }), env)).status;
  assert.equal(await send({ k: 'player', q: '123', n: 'ザコ', ok: true }), 204);
  assert.equal(await send({ k: 'player', q: '123', n: '', ok: false }), 204);
  assert.equal(await send({ k: 'match', q: '555', ok: true }), 204);
  assert.equal(await send({ k: 'name', q: 'だれか', ok: false }), 204);
  assert.equal(await send({ k: 'match', q: '777', ok: true }, { dnt: '1' }), 204);
  for (const bad of [{ k: 'player', q: 'abc' }, { k: 'match', q: '' }, { k: 'name', q: 'me@example.com' }, { k: 'name', q: 'https://a.b/c' }, { k: 'other', q: '1' }]) {
    assert.equal(await send(bad), 400, JSON.stringify(bad));
  }
  const cols = db.prepare("SELECT name FROM pragma_table_info('search_daily')").all().map((c) => c.name);
  assert.deepEqual(cols, ['day', 'kind', 'query', 'label', 'n', 'failed']);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM events').get()?.n, 0);

  const dayAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const insert = db.prepare("INSERT INTO search_daily (day, kind, query, n) VALUES (?, 'match', '555', 4)");
  insert.run(dayAgo(29));
  insert.run(dayAgo(30));
  const res = await worker.fetch(
    new Request('https://x.test/api/admin/stats?days=90', { headers: { authorization: 'Bearer secret-token' } }), env);
  const { searches } = (await res.json()) as any;
  const logCols = db.prepare("SELECT name FROM pragma_table_info('search_log')").all().map((c) => c.name);
  assert.deepEqual(logCols, ['minute', 'kind', 'query', 'label', 'n', 'failed']);
  assert.match(searches.log[0].minute, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  // Summed, since the minute may turn between two searches
  const logged: Record<string, [number, number]> = {};
  for (const r of searches.log) {
    const [n, failed] = logged[`${r.kind}:${r.query}`] ?? [0, 0];
    logged[`${r.kind}:${r.query}`] = [n + r.n, failed + r.failed];
  }
  assert.deepEqual(logged, { 'match:555': [1, 0], 'name:だれか': [1, 1], 'player:123': [2, 1] });
  assert.deepEqual(searches.players, [{ kind: 'player', query: '123', label: 'ザコ', n: 2, failed: 1 }]);
  assert.deepEqual(searches.matches.map((m: any) => [m.query, m.n]), [['555', 5]]);
  assert.deepEqual(searches.names.map((m: any) => m.query), ['だれか']);
  assert.equal(db.prepare('SELECT MIN(day) AS d FROM search_daily').get()?.d, dayAgo(29), 'counts from before search_log keep the 30-day promise');

  // Once the log is running, what it covers is kept however old it is
  db.prepare("INSERT INTO search_log (minute, kind, query, n) VALUES (?, 'match', '9', 1)").run(`${dayAgo(400)}T23:59`);
  const oldDaily = db.prepare("INSERT INTO search_daily (day, kind, query, n) VALUES (?, 'match', '9', 1)");
  oldDaily.run(dayAgo(399));
  oldDaily.run(dayAgo(401));
  const admin = async (qs: string, token = 'secret-token') =>
    worker.fetch(new Request(`https://x.test/api/admin/searches?${qs}`, { headers: { authorization: `Bearer ${token}` } }), env);
  assert.equal((await admin('days=all', 'nope')).status, 401);
  const allTime = (await (await admin('days=all')).json()) as any;
  assert.ok(allTime.matches.some((m: any) => m.query === '9' && m.n === 1));
  assert.equal(allTime.log.at(-1).minute, `${dayAgo(400)}T23:59`);
  assert.equal(allTime.more, false);
  assert.ok(!((await (await admin('days=90')).json()) as any).log.some((r: any) => r.query === '9'));
  db.exec(`WITH RECURSIVE i(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM i WHERE x < 250)
    INSERT INTO search_log (minute, kind, query, n) SELECT '${dayAgo(200)}T10:00', 'match', 5000 + x, 1 FROM i`);
  const first = (await (await admin('days=all')).json()) as any;
  const second = (await (await admin('days=all&offset=200')).json()) as any;
  assert.deepEqual([first.log.length, first.more, second.more], [200, true, false]);
  const total = Number(db.prepare('SELECT COUNT(*) AS n FROM search_log').get()?.n);
  assert.equal(new Set([...first.log, ...second.log].map((r: any) => `${r.minute}${r.kind}${r.query}`)).size, total);

  // A flood of new queries stops at the daily cap, while known ones still count
  db.exec(`WITH RECURSIVE i(x) AS (SELECT 1000 UNION ALL SELECT x + 1 FROM i WHERE x < 4000)
    INSERT INTO search_daily (day, kind, query, n) SELECT '${dayAgo(0)}', 'match', x, 1 FROM i`);
  await send({ k: 'match', q: '99999', ok: true });
  await send({ k: 'match', q: '555', ok: true });
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM search_daily WHERE query = '99999'").get()?.n, 0);
  assert.equal(db.prepare("SELECT n FROM search_daily WHERE query = '555' AND day = ?").get(dayAgo(0))?.n, 2);
});

test('admin route sets x-robots-tag noindex header', async () => {
  const { env } = fakeEnv();
  const res = await worker.fetch(new Request('https://dlaz.win/admin'), env);
  assert.equal(await res.text(), 'asset');
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
});

test('rewriteHtmlForSeo rewrites title, canonical, hreflang, and OGP per route and language', () => {
  const itemsJa = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/items'));
  assert.match(itemsJa, /<html lang="ja"/);
  assert.match(itemsJa, /<title>Deadlock 全アイテム解説・効果＆ビルド図鑑/);
  assert.match(itemsJa, /<link rel="canonical" href="https:\/\/dlaz\.win\/items" \/>/);
  assert.match(itemsJa, /<link rel="alternate" hreflang="en" href="https:\/\/dlaz\.win\/items\?lang=en" \/>/);
  assert.match(itemsJa, /<meta property="og:url" content="https:\/\/dlaz\.win\/items" \/>/);

  const macroEn = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/macro?lang=en'));
  assert.match(macroEn, /<html lang="en"/);
  assert.match(macroEn, /<title>Deadlock Macro, 4\.8k Spike &amp; Objective Timeline Guide/);
  assert.match(macroEn, /<link rel="canonical" href="https:\/\/dlaz\.win\/macro\?lang=en" \/>/);
  assert.match(macroEn, /<meta property="og:locale" content="en_US" \/>/);

  const guideJa = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/guide'));
  assert.match(guideJa, /<html lang="ja"/);
  assert.match(guideJa, /<title>Deadlock Analyzer の使い方・分析指標ガイド＆FAQ/);
  assert.match(guideJa, /<link rel="canonical" href="https:\/\/dlaz\.win\/guide" \/>/);

  const guideEn = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/guide?lang=en'));
  assert.match(guideEn, /<html lang="en"/);
  assert.match(guideEn, /<title>Deadlock Analyzer User Guide, Metrics &amp; FAQ/);
  assert.match(guideEn, /<link rel="canonical" href="https:\/\/dlaz\.win\/guide\?lang=en" \/>/);

  const brokerJa = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/items?sub=broker'));
  assert.match(brokerJa, /<html lang="ja"/);
  assert.match(brokerJa, /ホリデー・ブローカー限定67種/);
  assert.match(brokerJa, /<link rel="canonical" href="https:\/\/dlaz\.win\/items\?sub=broker" \/>/);

  const brokerEn = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/items?sub=broker&lang=en'));
  assert.match(brokerEn, /<html lang="en"/);
  assert.match(brokerEn, /<title>Deadlock Holiday Broker Items \(All 67 Free Gifts\)/);
  assert.match(brokerEn, /<link rel="canonical" href="https:\/\/dlaz\.win\/items\?lang=en&amp;sub=broker" \/>/);
  assert.ok(!/[\u3040-\u30ff\u3400-\u9faf]/.test(brokerEn.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || ''));
  assert.ok(!/[\u3040-\u30ff\u3400-\u9faf]/.test(brokerEn.match(/og:description" content="([^"]*)"/i)?.[1] || ''));
});

test('rewriteHtmlForSeo gives each hero guide its own title and canonical URL', () => {
  const ja = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/heroes/haze'));
  assert.match(ja, /<title>ヘイズ（Haze）/);
  assert.match(ja, /<link rel="canonical" href="https:\/\/dlaz\.win\/heroes\/haze" \/>/);
  const en = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/heroes/haze?lang=en'));
  assert.match(en, /<title>Haze Guide/);
  assert.match(en, /<link rel="canonical" href="https:\/\/dlaz\.win\/heroes\/haze\?lang=en" \/>/);
});

test('worker rewrites HTML responses for /meta, /items, /macro, /guide', async () => {
  const { env } = fakeEnv(true, true);
  const res = await worker.fetch(new Request('https://dlaz.win/meta'), env);
  const body = await res.text();
  assert.equal(res.status, 200);
  assert.match(body, /Deadlock ヒーローTier表・勝率＆統計メタ一覧/);
  assert.match(body, /<link rel="canonical" href="https:\/\/dlaz\.win\/meta" \/>/);

  const guideRes = await worker.fetch(new Request('https://dlaz.win/guide'), env);
  const guideBody = await guideRes.text();
  assert.equal(guideRes.status, 200);
  assert.match(guideBody, /Deadlock Analyzer の使い方・分析指標ガイド＆FAQ/);
  assert.match(guideBody, /<link rel="canonical" href="https:\/\/dlaz\.win\/guide" \/>/);
});

test('award requests validate input, honor honeypot & rate limit, and never store raw IP', async () => {
  const { env, awardRows } = fakeEnv();
  const submit = (body: unknown, ip = '203.0.113.5') =>
    worker.fetch(
      new Request('https://dlaz.win/api/award-requests', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
      }),
      env
    );

  // Validation errors
  assert.equal((await submit({ category: 'bad', title: 't', conditionIdea: 'c' })).status, 400);
  assert.equal((await submit({ category: 'title', title: '   ', conditionIdea: 'c' })).status, 400);
  assert.equal((await submit({ category: 'medal', title: 'Valid', conditionIdea: '' })).status, 400);

  // Honeypot silently accepted without inserting
  const hp = await submit({ category: 'spicy', title: 'Spam', conditionIdea: 'spam', website: 'http://bot.example' });
  assert.equal(hp.status, 201);
  assert.equal(awardRows.length, 0);

  // Accept up to 5 valid requests per hour from same visitor
  for (let i = 1; i <= 5; i++) {
    const ok = await submit({
      category: i === 1 ? 'spicy' : i === 2 ? 'title' : 'medal',
      title: `案${i}`,
      conditionIdea: `条件${i}`,
      description: `説明${i}`,
      submitter: 'ZACO',
      lang: 'ja',
    });
    assert.equal(ok.status, 201);
  }
  assert.equal(awardRows.length, 5);
  assert.ok(!JSON.stringify(awardRows).includes('203.0.113.5'));

  // 6th request within 1 hour is rate limited
  const limited = await submit({ category: 'title', title: '案6', conditionIdea: '条件6' });
  assert.equal(limited.status, 429);
});

test('admin award requests endpoints require auth and support list, status update, and delete', async () => {
  const { env, awardRows } = fakeEnv();
  const authHeader = { authorization: 'Bearer secret-token' };

  // Seed one request
  const seed = await worker.fetch(
    new Request('https://dlaz.win/api/award-requests', {
      method: 'POST',
      body: JSON.stringify({
        category: 'spicy',
        title: 'パトロン前で散歩勢',
        conditionIdea: '勝利時に対物0',
        description: '観光しながら勝つ達人',
        submitter: 'Pancake',
        lang: 'ja',
      }),
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.7' },
    }),
    env
  );
  assert.equal(seed.status, 201);
  const createdId = awardRows[0].id;

  // Unauthorized rejected
  assert.equal((await worker.fetch(new Request('https://dlaz.win/api/admin/award-requests'), env)).status, 401);
  assert.equal(
    (await worker.fetch(new Request(`https://dlaz.win/api/admin/award-requests/${createdId}`, { method: 'PATCH', body: JSON.stringify({ status: 'adopted' }) }), env)).status,
    401
  );
  assert.equal(
    (await worker.fetch(new Request(`https://dlaz.win/api/admin/award-requests/${createdId}`, { method: 'DELETE' }), env)).status,
    401
  );

  // List returns request without exposing vid
  const listRes = await worker.fetch(new Request('https://dlaz.win/api/admin/award-requests', { headers: authHeader }), env);
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json() as { requests: Record<string, unknown>[]; counts: { total: number; new: number; adopted: number; archived: number } };
  assert.equal(listJson.requests.length, 1);
  assert.equal(listJson.requests[0].title, 'パトロン前で散歩勢');
  assert.equal('vid' in listJson.requests[0], false);
  assert.deepEqual(listJson.counts, { total: 1, new: 1, adopted: 0, archived: 0 });

  // Update status -> adopted
  const patchRes = await worker.fetch(
    new Request(`https://dlaz.win/api/admin/award-requests/${createdId}`, {
      method: 'PATCH',
      headers: { ...authHeader, 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'adopted' }),
    }),
    env
  );
  assert.equal(patchRes.status, 200);
  assert.equal(awardRows[0].status, 'adopted');

  // Invalid status rejected
  const badPatch = await worker.fetch(
    new Request(`https://dlaz.win/api/admin/award-requests/${createdId}`, {
      method: 'PATCH',
      headers: { ...authHeader, 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'nope' }),
    }),
    env
  );
  assert.equal(badPatch.status, 400);

  // Delete removes row
  const delRes = await worker.fetch(
    new Request(`https://dlaz.win/api/admin/award-requests/${createdId}`, {
      method: 'DELETE',
      headers: authHeader,
    }),
    env
  );
  assert.equal(delRes.status, 200);
  assert.equal(awardRows.length, 0);
});

const SAMPLE_GITHUB_RELEASES = [
  {
    tag_name: 'v1.2.0',
    name: 'Deadlock Analyzer Desktop v1.2.0',
    draft: false,
    prerelease: false,
    published_at: '2026-12-26T06:00:00Z',
    html_url: 'https://github.com/zaco-pastorius/deadlock-analyzer/releases/tag/v1.2.0',
    assets: [
      {
        name: 'Deadlock.Analyzer_1.2.0_x64-setup.exe',
        size: 10_485_760,
        download_count: 42,
        browser_download_url:
          'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/Deadlock.Analyzer_1.2.0_x64-setup.exe',
      },
      {
        name: 'Deadlock.Analyzer_1.2.0_x64_en-US.msi',
        size: 12_582_912,
        download_count: 8,
        browser_download_url:
          'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/Deadlock.Analyzer_1.2.0_x64_en-US.msi',
      },
      {
        name: 'latest.json',
        size: 512,
        download_count: 300,
        browser_download_url:
          'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/latest.json',
      },
      {
        name: 'Deadlock.Analyzer_1.2.0_x64-setup.exe.sig',
        size: 256,
        download_count: 15,
        browser_download_url:
          'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/Deadlock.Analyzer_1.2.0_x64-setup.exe.sig',
      },
    ],
  },
  {
    tag_name: 'v1.1.0',
    name: 'Deadlock Analyzer Desktop v1.1.0',
    draft: false,
    prerelease: false,
    published_at: '2026-12-24T06:00:00Z',
    html_url: 'https://github.com/zaco-pastorius/deadlock-analyzer/releases/tag/v1.1.0',
    assets: [
      {
        name: 'Deadlock.Analyzer_1.1.0_x64-setup.exe',
        size: 10_000_000,
        download_count: 75,
        browser_download_url:
          'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.1.0/Deadlock.Analyzer_1.1.0_x64-setup.exe',
      },
    ],
  },
  {
    tag_name: 'v1.3.0-draft',
    name: 'Draft release',
    draft: true,
    prerelease: false,
    published_at: '2026-12-27T00:00:00Z',
    html_url: 'https://github.com/zaco-pastorius/deadlock-analyzer/releases/tag/v1.3.0-draft',
    assets: [
      {
        name: 'draft-setup.exe',
        size: 10_000_000,
        download_count: 999,
        browser_download_url:
          'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.3.0-draft/draft-setup.exe',
      },
    ],
  },
];

test('classifyReleaseAssetFormat and summarizeGitHubReleases sum installers and exclude metadata/drafts', () => {
  assert.equal(classifyReleaseAssetFormat('App_1.2.0_x64-setup.exe'), 'exe');
  assert.equal(classifyReleaseAssetFormat('App_1.2.0_x64.msi'), 'msi');
  assert.equal(classifyReleaseAssetFormat('App_1.2.0.msix'), 'msix');
  assert.equal(classifyReleaseAssetFormat('latest.json'), null);
  assert.equal(classifyReleaseAssetFormat('App_1.2.0_x64-setup.exe.sig'), null);
  assert.equal(classifyReleaseAssetFormat('SHA256SUMS.txt'), null);

  const summary = summarizeGitHubReleases(SAMPLE_GITHUB_RELEASES);
  assert.equal(summary.releases.length, 2); // draft skipped
  assert.equal(summary.totalInstallerDownloads, 42 + 8 + 75);
  assert.equal(summary.auxiliaryDownloads, 300 + 15);
  assert.deepEqual(summary.byFormat, { exe: 117, msi: 8, msix: 0, other: 0 });
  assert.equal(summary.latestTag, 'v1.2.0');
  assert.equal(summary.latestExeAsset?.name, 'Deadlock.Analyzer_1.2.0_x64-setup.exe');
  assert.equal(summary.latestMsiAsset?.name, 'Deadlock.Analyzer_1.2.0_x64_en-US.msi');
});

test('resolveDesktopDownloadTarget enforces strict allowlist and prevents open redirects', () => {
  assert.equal(sanitizeVersionTag('1.2.0'), 'v1.2.0');
  assert.equal(sanitizeVersionTag('v1.2.0'), 'v1.2.0');
  assert.equal(sanitizeVersionTag('../evil'), null);
  assert.equal(sanitizeInstallerAssetName('App_1.2.0_x64-setup.exe', 'exe'), 'App_1.2.0_x64-setup.exe');
  assert.equal(sanitizeInstallerAssetName('App_1.2.0.msi', 'exe'), null);
  assert.equal(sanitizeInstallerAssetName('../../evil.exe', 'exe'), null);
  assert.equal(sanitizeInstallerAssetName('https://evil.com/a.exe', 'exe'), null);

  const summary = summarizeGitHubReleases(SAMPLE_GITHUB_RELEASES);

  const directExe = resolveDesktopDownloadTarget(
    { channel: 'exe', version: 'v1.2.0', asset: 'Deadlock.Analyzer_1.2.0_x64-setup.exe' },
    summary
  );
  assert.equal(
    directExe.url,
    'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/Deadlock.Analyzer_1.2.0_x64-setup.exe'
  );

  // Path traversal / external host attempt safely falls back to allowlisted latest asset
  const attackAttempt = resolveDesktopDownloadTarget(
    { channel: 'exe', version: '../../evil', asset: 'https://evil.test/malware.exe' },
    summary
  );
  assert.ok(attackAttempt.url.startsWith('https://github.com/zaco-pastorius/deadlock-analyzer/releases/'));

  const msStore = resolveDesktopDownloadTarget({ channel: 'ms_store' }, summary);
  assert.equal(msStore.url, 'https://apps.microsoft.com/detail/9NTXWBSKW220');

  const releases = resolveDesktopDownloadTarget({ channel: 'releases', version: 'v1.2.0' }, summary);
  assert.equal(releases.url, 'https://github.com/zaco-pastorius/deadlock-analyzer/releases/tag/v1.2.0');
});

test('GET /api/download/desktop records country/region anonymously, redirects 302, and ignores HEAD/bots/Do Not Track', async () => {
  resetGitHubReleasesCacheForTest();
  const mockGithubFetch: typeof fetch = async () =>
    new Response(JSON.stringify(SAMPLE_GITHUB_RELEASES), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  const { env, rows, downloadRows } = fakeEnv(true, false, mockGithubFetch);

  const makeCfReq = (url: string, opts?: RequestInit, cf?: { country?: string; region?: string }) => {
    const req = new Request(url, opts);
    Object.defineProperty(req, 'cf', { value: cf });
    return req;
  };

  // Explicit exe download from Japan
  const resJp = await worker.fetch(
    makeCfReq(
      'https://dlaz.win/api/download/desktop?channel=exe&version=v1.2.0&asset=Deadlock.Analyzer_1.2.0_x64-setup.exe&lang=ja&r=x.com',
      { headers: { 'cf-connecting-ip': '203.0.113.10', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } },
      { country: 'JP', region: 'Tokyo' }
    ),
    env
  );
  assert.equal(resJp.status, 302);
  assert.equal(
    resJp.headers.get('location'),
    'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/Deadlock.Analyzer_1.2.0_x64-setup.exe'
  );
  assert.equal(downloadRows.length, 1);
  assert.equal(downloadRows[0].country, 'JP');
  assert.equal(downloadRows[0].region, 'Tokyo');
  assert.equal(downloadRows[0].channel, 'exe');
  assert.equal(downloadRows[0].version, 'v1.2.0');
  assert.equal(downloadRows[0].ref, 'x.com');
  assert.ok(!JSON.stringify(downloadRows).includes('203.0.113.10'));
  // Also recorded in events table
  assert.equal(rows.length, 1);
  assert.equal(rows[0][2], 'desktop_download');

  // Auto-resolved latest MSI download from US without asset param
  const resUs = await worker.fetch(
    makeCfReq(
      'https://dlaz.win/api/download/desktop?channel=msi&lang=en',
      { headers: { 'cf-connecting-ip': '198.51.100.20', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0)', referer: 'https://www.reddit.com/r/DeadlockTheGame/' } },
      { country: 'US', region: 'California' }
    ),
    env
  );
  assert.equal(resUs.status, 302);
  assert.equal(
    resUs.headers.get('location'),
    'https://github.com/zaco-pastorius/deadlock-analyzer/releases/download/v1.2.0/Deadlock.Analyzer_1.2.0_x64_en-US.msi'
  );
  assert.equal(downloadRows.length, 2);
  assert.equal(downloadRows[1].country, 'US');
  assert.equal(downloadRows[1].region, 'California');
  assert.equal(downloadRows[1].ref, 'reddit.com');

  // HEAD request redirects but does NOT inflate download counts
  const resHead = await worker.fetch(
    makeCfReq(
      'https://dlaz.win/api/download/desktop?channel=exe',
      { method: 'HEAD', headers: { 'user-agent': 'Mozilla/5.0' } },
      { country: 'JP', region: 'Osaka' }
    ),
    env
  );
  assert.equal(resHead.status, 302);
  assert.equal(downloadRows.length, 2);

  // Preview bot redirects but does NOT inflate download counts
  const resBot = await worker.fetch(
    makeCfReq(
      'https://dlaz.win/api/download/desktop?channel=exe',
      { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)' } },
      { country: 'US', region: 'Virginia' }
    ),
    env
  );
  assert.equal(resBot.status, 302);
  assert.equal(downloadRows.length, 2);

  // Do Not Track still gets the file, but nothing is recorded
  const resDnt = await worker.fetch(
    makeCfReq(
      'https://dlaz.win/api/download/desktop?channel=exe',
      { headers: { dnt: '1', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0)' } },
      { country: 'JP' }
    ),
    env
  );
  assert.equal(resDnt.status, 302);
  assert.equal(downloadRows.length, 2);
  assert.equal(rows.length, 2);
});

test('award requests can be posted from the desktop app, and from no other outside page', async () => {
  const { env } = fakeEnv(true);
  const send = (method: string, origin: string, body?: unknown) =>
    worker.fetch(
      new Request('https://dlaz.win/api/award-requests', {
        method,
        headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.77' },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env
    );
  const app = 'http://tauri.localhost';
  const preflight = await send('OPTIONS', app);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), app);
  assert.match(preflight.headers.get('access-control-allow-methods') ?? '', /POST/);
  assert.equal(preflight.headers.get('access-control-allow-headers'), 'content-type');

  const saved = await send('POST', app, { category: 'title', title: 'テスト', conditionIdea: '条件' });
  assert.equal(saved.status, 201);
  assert.equal(saved.headers.get('access-control-allow-origin'), app);
  // The app must be able to read why a request was refused
  const refused = await send('POST', app, { category: 'title' });
  assert.equal(refused.status, 400);
  assert.equal(refused.headers.get('access-control-allow-origin'), app);

  assert.equal((await send('OPTIONS', 'https://example.com')).headers.get('access-control-allow-origin'), null);
});

test('beta link: hidden until set, counts opens without touching the public totals, and can be switched off', async () => {
  resetPublicBetaCacheForTest();
  const { db, env: base } = sqliteEnv();
  const env = { ...base, FETCH_GITHUB: (async () => new Response('', { status: 404 })) as typeof fetch } as Env;
  const auth = { authorization: 'Bearer secret-token' };
  const api = 'https://dlaz.win/api/admin/beta-downloads';
  const save = (body: unknown, headers: Record<string, string> = auth) =>
    worker.fetch(new Request(api, { method: 'PUT', headers, body: JSON.stringify(body) }), env);
  const stats = async (days = '30') =>
    (await (await worker.fetch(new Request(`${api}?days=${days}`, { headers: auth }), env)).json()) as any;
  const open = (code: string, headers: Record<string, string> = {}, method = 'GET') => {
    const req = new Request(`https://dlaz.win/beta/${code}`, {
      method,
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0)', 'accept-language': 'ja-JP', 'cf-connecting-ip': '203.0.113.7', ...headers },
    });
    Object.defineProperty(req, 'cf', { value: { country: 'JP' } });
    return worker.fetch(req, env);
  };

  assert.equal((await worker.fetch(new Request(api), env)).status, 401);
  assert.equal((await save({ url: 'https://a.test/' }, {})).status, 401);
  for (const url of ['http://a.test/', 'javascript:alert(1)', 'not a link', 'https://u:p@a.test/', 5]) {
    assert.equal((await save({ url })).status, 400, String(url));
  }
  assert.equal((await save(null)).status, 400);
  assert.equal((await stats()).code, '');

  const target = 'https://drive.google.com/drive/folders/abc';
  const { code } = (await (await save({ url: ` ${target} ` })).json()) as { code: string };
  assert.match(code, /^[0-9a-f]{12}$/);

  const res = await open(code, { referer: 'https://discord.com/channels/1' });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), target);
  await open(code, { 'user-agent': 'Mozilla/5.0 (iPhone)' });
  // Still redirected, but not counted
  assert.equal((await open(code, { 'user-agent': 'Discordbot/2.0' })).status, 302);
  assert.equal((await open(code, { dnt: '1' })).status, 302);
  assert.equal((await open(code, {}, 'HEAD')).status, 302);
  // A wrong code reveals nothing
  const wrong = await open('0'.repeat(12));
  assert.equal(wrong.status, 404);
  assert.equal(wrong.headers.get('location'), null);

  const old = Date.now() - 40 * 86400000;
  db.prepare('INSERT INTO beta_downloads (ts, day, lang, device, ref, country, vid) VALUES (?,?,?,?,?,?,?)')
    .run(old, new Date(old).toISOString().slice(0, 10), 'ja', 'desktop', '', 'JP', 'x');
  const s = await stats();
  assert.deepEqual([s.period, s.today, s.last7d, s.allTime], [2, 2, 2, 3]);
  assert.equal((await stats('all')).period, 3);
  assert.deepEqual(s.countries, [{ k: 'JP', n: 2 }]);
  assert.deepEqual(new Set(s.devices.map((d: { k: string }) => d.k)), new Set(['desktop', 'mobile']));
  assert.ok(s.refs.some((r: { k: string }) => r.k === 'discord.com'));
  assert.equal('vid' in s.recent[0], false);
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM beta_downloads').all()).includes('203.0.113.7'));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM desktop_downloads').get()!.n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM events').get()!.n, 0);

  // Moving the beta keeps the link; an empty address switches it off
  const moved = (await (await save({ url: 'https://example.com/new' })).json()) as { code: string };
  assert.equal(moved.code, code);
  assert.equal((await open(code)).headers.get('location'), 'https://example.com/new');
  assert.equal((await save({ url: '' })).status, 200);
  assert.equal((await open(code)).status, 404);
  // Previews run without the database
  assert.equal((await worker.fetch(new Request(`https://dlaz.win/beta/${code}`), { ...env, DB: undefined } as Env)).status, 404);
});

test('public beta: follows beta.json, hides without it, counts apart from the testers link, and survives an old table', async () => {
  resetPublicBetaCacheForTest();
  const { db, env } = sqliteEnv();
  db.exec('CREATE TABLE beta_downloads (ts INTEGER NOT NULL, day TEXT NOT NULL, lang TEXT, device TEXT, ref TEXT, country TEXT, vid TEXT)');
  const today = new Date().toISOString().slice(0, 10);
  db.prepare('INSERT INTO beta_downloads VALUES (?,?,?,?,?,?,?)').run(Date.now(), today, 'ja', 'desktop', '', 'JP', 'tester');
  const good = { version: '1.2.20', file: 'DLAZ-beta-1.2.20-setup.exe', size: 4511440, released: '2026-12-30' };
  let reply: () => Response = () => new Response('not found', { status: 404 });
  const e = { ...env, FETCH_GITHUB: (async () => reply()) as typeof fetch } as Env;
  const beta = async () => ((await (await worker.fetch(new Request('https://dlaz.win/api/beta'), e)).json()) as any).beta;
  const download = (headers: Record<string, string> = {}, method = 'GET') =>
    worker.fetch(new Request('https://dlaz.win/api/download/beta?lang=en&r=t.co', { method, headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0)', ...headers } }), e);

  // Nothing published yet
  assert.equal(await beta(), null);
  assert.equal((await download()).headers.get('location'), 'https://dlaz.win/guide#guide-desktop-app');

  resetPublicBetaCacheForTest();
  reply = () => new Response(JSON.stringify(good));
  assert.deepEqual(await beta(), good);
  const res = await download();
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), PUBLIC_BETA_BASE + good.file);
  await download({ dnt: '1' });
  await download({ 'user-agent': 'Discordbot/2.0' });
  await download({}, 'HEAD');

  const stats = (await (await worker.fetch(new Request('https://dlaz.win/api/admin/beta-downloads', { headers: { authorization: 'Bearer secret-token' } }), e)).json()) as any;
  assert.deepEqual(Object.fromEntries(stats.via.map((v: any) => [v.k, v.n])), { site: 1, link: 1 });
  assert.deepEqual(stats.published, good);
  assert.ok(stats.refs.some((r: any) => r.k === 't.co'));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM desktop_downloads').get()!.n, 0);

  for (const bad of [null, {}, { ...good, version: 'x' }, { ...good, file: '../../evil/main/a.exe' }, { ...good, file: 'a.zip' }]) {
    assert.equal(parsePublicBeta(bad), null, JSON.stringify(bad));
  }
  resetPublicBetaCacheForTest();
});

test('beta feedback: validates, limits, hides visitor data, and is managed by the admin only', async () => {
  const { db, env } = sqliteEnv();
  const auth = { authorization: 'Bearer secret-token' };
  const send = (body: unknown) =>
    worker.fetch(new Request('https://dlaz.win/api/beta-feedback', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.7' }, body: JSON.stringify(body) }), env);
  const item = (method: string, headers: Record<string, string>, body?: unknown) =>
    worker.fetch(new Request('https://dlaz.win/api/admin/beta-feedback/1', { method, headers, body: body ? JSON.stringify(body) : undefined }), env);

  assert.equal((await send(null)).status, 400);
  assert.equal((await send({ kind: 'other', message: 'x' })).status, 400);
  assert.equal((await send({ kind: 'bug', message: '  ' })).status, 400);
  assert.equal((await send({ kind: 'bug', message: 'x', website: 'spam' })).status, 201);

  assert.equal((await send({ kind: 'bug', version: '1.2.20', message: 'a'.repeat(1500), contact: 'me' })).status, 201);
  // Only this one is stored; the bot's was dropped
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM beta_feedback').get()!.n, 1);
  const row = db.prepare('SELECT * FROM beta_feedback').get()!;
  assert.equal(String(row.message).length, 1000);
  assert.ok(!JSON.stringify(row).includes('203.0.113.7'));
  for (let i = 0; i < 4; i++) assert.equal((await send({ kind: 'idea', message: 'x' })).status, 201);
  assert.equal((await send({ kind: 'idea', message: 'x' })).status, 429);

  resetPublicBetaCacheForTest();
  const e = { ...env, FETCH_GITHUB: (async () => new Response('', { status: 404 })) as typeof fetch } as Env;
  const stats = (await (await worker.fetch(new Request('https://dlaz.win/api/admin/beta-downloads', { headers: auth }), e)).json()) as any;
  assert.equal(stats.feedback.length, 5);
  assert.equal('vid' in stats.feedback[0], false);

  assert.equal((await item('PATCH', {}, { status: 'done' })).status, 401);
  assert.equal((await item('DELETE', {})).status, 401);
  assert.equal((await item('PATCH', auth, { status: 'x' })).status, 400);
  assert.equal((await item('PATCH', auth, { status: 'done' })).status, 200);
  assert.equal(db.prepare('SELECT status FROM beta_feedback WHERE id = 1').get()!.status, 'done');
  assert.equal((await item('DELETE', auth)).status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM beta_feedback').get()!.n, 4);
  resetPublicBetaCacheForTest();
});

test('GET /api/admin/desktop-downloads returns GitHub cumulative totals and country/region D1 analytics', async () => {
  resetGitHubReleasesCacheForTest();
  let githubCalls = 0;
  const mockGithubFetch: typeof fetch = async () => {
    githubCalls += 1;
    return new Response(JSON.stringify(SAMPLE_GITHUB_RELEASES), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  const { env } = fakeEnv(true, false, mockGithubFetch);
  const auth = { authorization: 'Bearer secret-token' };

  // Unauthorized rejected
  assert.equal(
    (await worker.fetch(new Request('https://dlaz.win/api/admin/desktop-downloads'), env)).status,
    401
  );

  // Record 2 downloads via beacon (JP + DE)
  const beaconReq = (body: unknown, ip: string, country: string, region: string) => {
    const req = new Request('https://dlaz.win/api/desktop-download', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
      body: JSON.stringify(body),
    });
    Object.defineProperty(req, 'cf', { value: { country, region } });
    return req;
  };
  assert.equal(
    (await worker.fetch(beaconReq({ channel: 'exe', version: 'v1.2.0', asset: 'Deadlock.Analyzer_1.2.0_x64-setup.exe', lang: 'ja', r: 'google.com' }, '192.0.2.1', 'JP', 'Tokyo'), env)).status,
    204
  );
  assert.equal(
    (await worker.fetch(beaconReq({ channel: 'exe', version: 'v1.2.0', asset: 'Deadlock.Analyzer_1.2.0_x64-setup.exe', lang: 'en', r: 'reddit.com' }, '192.0.2.2', 'DE', 'Berlin'), env)).status,
    204
  );
  assert.equal(
    (await worker.fetch(beaconReq({ channel: 'invalid' }, '192.0.2.3', 'US', 'Texas'), env)).status,
    400
  );

  // First admin fetch hits GitHub API
  const res1 = await worker.fetch(
    new Request('https://dlaz.win/api/admin/desktop-downloads?days=30', { headers: auth }),
    env
  );
  assert.equal(res1.status, 200);
  const data1 = (await res1.json()) as {
    github: { totalInstallerDownloads: number; cached: boolean; releases: unknown[] };
    tracked: {
      allTimeTotal: number;
      periodTotal: number;
      countries: { k: string; n: number; visitors: number }[];
      regions: { country: string; region: string; n: number }[];
      recent: Record<string, unknown>[];
    };
  };
  assert.equal(githubCalls, 1);
  assert.equal(data1.github.cached, false);
  assert.equal(data1.github.totalInstallerDownloads, 125);
  assert.equal(data1.github.releases.length, 2);
  assert.equal(data1.tracked.allTimeTotal, 2);
  assert.equal(data1.tracked.periodTotal, 2);
  assert.equal(data1.tracked.countries.length, 2);
  assert.equal(data1.tracked.regions.length, 2);
  assert.equal('vid' in data1.tracked.recent[0], false);

  // Second fetch uses cache; ?refresh=1 bypasses cache
  const res2 = await worker.fetch(
    new Request('https://dlaz.win/api/admin/desktop-downloads?days=all', { headers: auth }),
    env
  );
  const data2 = (await res2.json()) as { github: { cached: boolean } };
  assert.equal(githubCalls, 1);
  assert.equal(data2.github.cached, true);

  const res3 = await worker.fetch(
    new Request('https://dlaz.win/api/admin/desktop-downloads?days=30&refresh=1', { headers: auth }),
    env
  );
  const data3 = (await res3.json()) as { github: { cached: boolean } };
  assert.equal(githubCalls, 2);
  assert.equal(data3.github.cached, false);
});

test('GitHub release data is kept in D1, so a refused request still gives the totals and the installer link', async () => {
  resetGitHubReleasesCacheForTest();
  let refuse = false;
  let githubCalls = 0;
  const mockGithubFetch: typeof fetch = async () => {
    githubCalls += 1;
    return refuse
      ? new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } })
      : new Response(JSON.stringify(SAMPLE_GITHUB_RELEASES), { status: 200 });
  };
  const { env } = fakeEnv(true, false, mockGithubFetch);
  const stats = async (query: string) => {
    const res = await worker.fetch(
      new Request(`https://dlaz.win/api/admin/desktop-downloads?${query}`, { headers: { authorization: 'Bearer secret-token' } }),
      env
    );
    return ((await res.json()) as { github: { totalInstallerDownloads: number; cached: boolean; error: string | null } }).github;
  };
  const installerLink = async () =>
    (await worker.fetch(new Request('https://dlaz.win/api/download/desktop?channel=exe', { method: 'HEAD' }), env)).headers.get('location');

  // Nothing saved yet: the refusal is reported, and the link falls back to the release page
  refuse = true;
  const empty = await stats('days=30');
  assert.equal(empty.totalInstallerDownloads, 0);
  assert.match(empty.error ?? '', /HTTP 403.*rate limit/);
  assert.match((await installerLink()) ?? '', /\/releases\/latest$/);

  refuse = false;
  assert.equal((await stats('days=30')).totalInstallerDownloads, 125);
  githubCalls = 0;

  // Another Worker instance (empty memory) uses the saved copy without asking GitHub
  resetGitHubReleasesCacheForTest();
  const saved = await stats('days=30');
  assert.deepEqual([saved.totalInstallerDownloads, saved.cached, saved.error, githubCalls], [125, true, null, 0]);

  // A forced refresh that GitHub refuses still shows the saved numbers
  resetGitHubReleasesCacheForTest();
  refuse = true;
  const stale = await stats('days=30&refresh=1');
  assert.deepEqual([stale.totalInstallerDownloads, stale.cached, githubCalls], [125, true, 1]);
  assert.match(stale.error ?? '', /HTTP 403/);
  resetGitHubReleasesCacheForTest();
  assert.match((await installerLink()) ?? '', /\/releases\/download\/.*\.exe$/);
  resetGitHubReleasesCacheForTest();
});

test('GET /api/announcements seeds the default notices once, sets CORS for desktop, and supports admin CRUD', async () => {
  const { env } = fakeEnv();
  const auth = { authorization: 'Bearer secret-token', 'content-type': 'application/json' };

  // CORS preflight for desktop WebView
  const optRes = await worker.fetch(
    new Request('https://dlaz.win/api/announcements', { method: 'OPTIONS' }),
    env
  );
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('access-control-allow-origin'), '*');

  // Initial public fetch seeds X + Instagram + Playmaker medal
  const pubRes = await worker.fetch(
    new Request('https://dlaz.win/api/announcements?platform=desktop'),
    env
  );
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.headers.get('access-control-allow-origin'), '*');
  const pubData = (await pubRes.json()) as { announcements: { id: number; slug: string; pinned: boolean }[] };
  assert.equal(pubData.announcements.length, 3);
  assert.equal(pubData.announcements[1].slug, 'instagram-launch-2026');
  assert.equal(pubData.announcements[0].slug, 'x-launch-2026');
  assert.equal(pubData.announcements[0].pinned, true);
  assert.equal(pubData.announcements[2].slug, 'award-gamemaker-2026');

  // Admin auth required
  assert.equal(
    (await worker.fetch(new Request('https://dlaz.win/api/admin/announcements'), env)).status,
    401
  );
  assert.equal(
    (
      await worker.fetch(
        new Request('https://dlaz.win/api/admin/announcements', {
          method: 'POST',
          body: JSON.stringify({ titleJa: '無認証' }),
        }),
        env
      )
    ).status,
    401
  );

  // Validation rejects unsafe URLs and empty title
  assert.equal(
    (
      await worker.fetch(
        new Request('https://dlaz.win/api/admin/announcements', {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ titleJa: 'XSS', linkUrl: 'javascript:alert(1)' }),
        }),
        env
      )
    ).status,
    400
  );
  assert.equal(
    (
      await worker.fetch(
        new Request('https://dlaz.win/api/admin/announcements', {
          method: 'POST',
          headers: auth,
          body: JSON.stringify({ titleJa: '   ' }),
        }),
        env
      )
    ).status,
    400
  );

  // Create desktop-only announcement
  const createRes = await worker.fetch(
    new Request('https://dlaz.win/api/admin/announcements', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        category: 'update',
        target: 'desktop',
        titleJa: 'オーバーレイ新機能テスト開始',
        titleEn: 'Overlay preview testing is open',
        linkUrl: 'https://www.instagram.com/dlaz_zacopastorius/',
        linkLabelJa: '詳細を見る',
        pinned: true,
        published: true,
      }),
    }),
    env
  );
  assert.equal(createRes.status, 201);
  const createdData = (await createRes.json()) as { announcement: { id: number; target: string } };
  const createdId = createdData.announcement.id;
  assert.ok(createdId > 0);
  assert.equal(createdData.announcement.target, 'desktop');

  // Desktop sees 4 notices, Web sees 4 notices (the Store one is web only, the new one desktop only)
  const deskList = (await (
    await worker.fetch(new Request('https://dlaz.win/api/announcements?platform=desktop'), env)
  ).json()) as { announcements: { id: number }[] };
  const webList = (await (
    await worker.fetch(new Request('https://dlaz.win/api/announcements?platform=web'), env)
  ).json()) as { announcements: { id: number }[] };
  assert.equal(deskList.announcements.length, 4);
  assert.equal(webList.announcements.length, 4);

  // PATCH hide announcement -> disappears from public desktop endpoint
  const patchRes = await worker.fetch(
    new Request(`https://dlaz.win/api/admin/announcements/${createdId}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify({ published: false }),
    }),
    env
  );
  assert.equal(patchRes.status, 200);
  const afterHide = (await (
    await worker.fetch(new Request('https://dlaz.win/api/announcements?platform=desktop'), env)
  ).json()) as { announcements: { id: number }[] };
  assert.equal(afterHide.announcements.length, 3);

  // DELETE all announcements -> seeded announcements must NOT respawn!
  const adminAll = (await (
    await worker.fetch(new Request('https://dlaz.win/api/admin/announcements', { headers: auth }), env)
  ).json()) as { announcements: { id: number }[]; counts: { total: number; active: number; draft: number } };
  assert.equal(adminAll.counts.total, 5);
  assert.equal(adminAll.counts.active, 4);
  assert.equal(adminAll.counts.draft, 1);

  for (const item of adminAll.announcements) {
    const delRes = await worker.fetch(
      new Request(`https://dlaz.win/api/admin/announcements/${item.id}`, {
        method: 'DELETE',
        headers: auth,
      }),
      env
    );
    assert.equal(delRes.status, 200);
  }

  const afterDeleteAll = (await (
    await worker.fetch(new Request('https://dlaz.win/api/announcements?platform=web'), env)
  ).json()) as { announcements: unknown[] };
  assert.equal(afterDeleteAll.announcements.length, 0);
});

test('a database seeded before the X and Store notices gets only those, and deleted ones stay deleted', async () => {
  const { env } = fakeEnv();
  await env.DB!.prepare('INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)').bind('announcements_seeded_v1', '1').run();
  const res = await worker.fetch(new Request('https://dlaz.win/api/announcements?platform=web'), env);
  const { announcements } = (await res.json()) as { announcements: { slug: string }[] };
  assert.deepEqual(announcements.map((a) => a.slug), ['ms-store-launch-2027', 'x-launch-2026']);
});

test('the Store notice link redirects to the Store page', async () => {
  const { env } = fakeEnv();
  const res = await worker.fetch(new Request('https://dlaz.win/api/download/desktop?channel=ms_store'), env);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), 'https://apps.microsoft.com/detail/9NTXWBSKW220');
});

test('GET /api/admin/store-stats reads Microsoft Store counts without exposing the key', async () => {
  resetMsStoreCacheForTest();
  const { env } = fakeEnv();
  const get = async (query: string, authed = true) =>
    worker.fetch(
      new Request(`https://dlaz.win/api/admin/store-stats${query}`, {
        headers: authed ? { authorization: 'Bearer secret-token' } : {},
      }),
      env
    );
  assert.equal((await get('', false)).status, 401);
  assert.equal(((await (await get('')).json()) as MsStoreStats).configured, false);

  const today = new Date().toISOString().slice(0, 10);
  const calls: { url: URL; init?: RequestInit }[] = [];
  let signInOk = false;
  let installsOk = false;
  Object.assign(env, {
    MS_STORE_TENANT_ID: 'tenant-1',
    MS_STORE_CLIENT_ID: 'client-1',
    MS_STORE_CLIENT_SECRET: 'top-secret',
    FETCH_MS_STORE: (async (input: string, init?: RequestInit) => {
      const url = new URL(input);
      calls.push({ url, init });
      if (url.hostname === 'login.microsoftonline.com') {
        return signInOk
          ? Response.json({ access_token: 'tok' })
          : Response.json({ error_description: 'AADSTS7000215: Invalid client secret for app client-1' }, { status: 401 });
      }
      if (url.pathname.endsWith('/installs')) {
        if (!installsOk) return new Response('', { status: 500 });
        return Response.json({ Value: [{ date: today, market: 'JP', packageVersion: '1.3.0.0', successfulInstallCount: 4 }] });
      }
      return Response.json({
        Value: [
          { date: '2026-12-31', market: 'JP', acquisitionQuantity: 2 },
          { date: today, market: 'JP', acquisitionQuantity: 3 },
          { date: today, market: 'US', acquisitionQuantity: 5 },
        ],
      });
    }) as typeof fetch,
  });

  const deniedText = await (await get('')).text();
  assert.match(deniedText, /AADSTS7000215/);
  assert.doesNotMatch(deniedText, /top-secret|client-1|tenant-1/);

  // One report failing leaves the other readable, and is asked for again next time
  signInOk = true;
  const half = (await (await get('?days=all')).json()) as MsStoreStats;
  assert.equal(half.acquisitions?.allTime, 10);
  assert.match(half.installs?.error ?? '', /HTTP 500/);

  installsOk = true;
  const full = (await (await get('?days=all')).json()) as MsStoreStats;
  assert.equal(full.installs?.period, 4);
  assert.deepEqual(full.installs?.versions, [{ k: '1.3.0.0', n: 4 }]);
  assert.deepEqual(full.acquisitions?.countries, [{ k: 'JP', n: 5 }, { k: 'US', n: 5 }]);

  const store = calls.filter((c) => c.url.hostname === 'manage.devcenter.microsoft.com');
  assert.equal(store[0].url.searchParams.get('startDate'), '12/30/2026');
  assert.ok(store.every((c) => (c.init?.method ?? 'GET') === 'GET' && c.url.pathname.startsWith('/v1.0/my/analytics/')));

  const before = calls.length;
  await get('?days=7');
  assert.equal(calls.length, before, 'answers from the cache');
  await get('?days=7&refresh=1');
  assert.equal(calls.length, before + 3);
});
