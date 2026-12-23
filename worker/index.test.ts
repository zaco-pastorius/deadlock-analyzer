import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { cleanText, cleanToken, rewriteHtmlForSeo, timingSafeEqual, type Env } from './index.ts';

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

function fakeEnv(
  withDb = true,
  htmlAsset = false
): { env: Env; rows: unknown[][]; awardRows: MockRequestRow[] } {
  const rows: unknown[][] = [];
  const awardRows: MockRequestRow[] = [];
  let nextReqId = 1;

  const stmt = (sql: string) => ({
    args: [] as unknown[],
    bind(...v: unknown[]) { this.args = v; return this; },
    async run() {
      if (sql.startsWith('INSERT INTO events')) {
        rows.push(this.args);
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
      }
      return {};
    },
    async all() {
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
    DB: withDb ? { prepare: (q: string) => stmt(q), exec: async () => ({}) } : undefined,
  } as unknown as Env;
  return { env, rows, awardRows };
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
  assert.match(guideJa, /<title>Deadlock 戦績アナライザーの使い方・分析指標ガイド＆FAQ/);
  assert.match(guideJa, /<link rel="canonical" href="https:\/\/dlaz\.win\/guide" \/>/);

  const guideEn = rewriteHtmlForSeo(INDEX_HTML, new URL('https://dlaz.win/guide?lang=en'));
  assert.match(guideEn, /<html lang="en"/);
  assert.match(guideEn, /<title>Deadlock Match Analyzer User Guide, Metrics &amp; FAQ/);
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
  assert.match(guideBody, /Deadlock 戦績アナライザーの使い方・分析指標ガイド＆FAQ/);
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
