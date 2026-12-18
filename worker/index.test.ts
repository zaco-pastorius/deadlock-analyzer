import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { cleanToken, timingSafeEqual, type Env } from './index.ts';

function fakeEnv(withDb = true): { env: Env; rows: unknown[][] } {
  const rows: unknown[][] = [];
  const stmt = (sql: string) => ({
    args: [] as unknown[],
    bind(...v: unknown[]) { this.args = v; return this; },
    async run() { if (sql.startsWith('INSERT')) rows.push(this.args); return {}; },
    async all() { return { results: [] }; },
  });
  const env = {
    ASSETS: { fetch: async () => new Response('asset') },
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

test('other paths fall through to assets', async () => {
  const { env } = fakeEnv();
  assert.equal(await (await worker.fetch(new Request('https://x.test/admin'), env)).text(), 'asset');
});
