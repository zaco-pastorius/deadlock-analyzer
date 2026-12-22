import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { cleanToken, rewriteHtmlForSeo, timingSafeEqual, type Env } from './index.ts';

const INDEX_HTML = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function fakeEnv(withDb = true, htmlAsset = false): { env: Env; rows: unknown[][] } {
  const rows: unknown[][] = [];
  const stmt = (sql: string) => ({
    args: [] as unknown[],
    bind(...v: unknown[]) { this.args = v; return this; },
    async run() { if (sql.startsWith('INSERT')) rows.push(this.args); return {}; },
    async all() { return { results: [] }; },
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
  return { env, rows };
}
const post = (body: unknown, h: Record<string, string> = {}) =>
  new Request('https://x.test/api/collect', { method: 'POST', body: JSON.stringify(body), headers: h });

test('helpers', () => {
  assert.equal(cleanToken('abc.def'), 'abc.def');
  assert.equal(cleanToken('a b'), null);
  assert.equal(cleanToken(5), null);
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
