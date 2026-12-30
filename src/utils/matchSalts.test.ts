import test from 'node:test';
import assert from 'node:assert/strict';
import { submitSalts, type LocalMatchSalt } from './matchSalts';

const salt = (matchId: number): LocalMatchSalt => ({ matchId, clusterId: 404, metadataSalt: 937530290 });

async function submitWith(
  statusFor: (ids: number[]) => number,
  salts: LocalMatchSalt[],
  mayContinue?: () => boolean
) {
  const original = globalThis.fetch;
  const bodies: Record<string, unknown>[][] = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>[];
    bodies.push(body);
    return new Response(null, { status: statusFor(body.map((b) => Number(b.match_id))) });
  };
  try {
    return { result: await submitSalts(salts, mayContinue), bodies };
  } finally {
    globalThis.fetch = original;
  }
}

test('salts are sent in one request without any account details', async () => {
  const { result, bodies } = await submitWith(() => 200, [salt(1), salt(2)]);
  assert.deepEqual(result.accepted, ['1', '2']);
  assert.equal(bodies.length, 1);
  assert.deepEqual(bodies[0][0], {
    match_id: 1,
    cluster_id: 404,
    metadata_salt: 937530290,
    username: 'DLAZ',
  });
});

test('one rejected salt does not hold back the others and is not sent again', async () => {
  const { result } = await submitWith((ids) => (ids.includes(2) ? 400 : 200), [salt(1), salt(2), salt(3)]);
  assert.deepEqual(result.accepted, ['1', '3']);
  assert.deepEqual(result.handled, ['1', '2', '3']);
});

test('salts stay unsent when the API is busy, so they are tried again later', async () => {
  for (const status of [429, 500]) {
    const { result, bodies } = await submitWith(() => status, [salt(1), salt(2)]);
    assert.deepEqual(result, { accepted: [], handled: [] });
    assert.equal(bodies.length, 1);
  }
});

test('sending stops at the first rate limit while going one by one', async () => {
  const { result, bodies } = await submitWith(
    (ids) => (ids.length > 1 ? 400 : ids[0] === 2 ? 429 : 200),
    [salt(1), salt(2), salt(3), salt(4)]
  );
  assert.deepEqual(result, { accepted: ['1'], handled: ['1'] });
  assert.equal(bodies.length, 3);
});

test('nothing more is sent once the user turns registration off', async () => {
  const off = await submitWith(() => 200, [salt(1)], () => false);
  assert.equal(off.bodies.length, 0);

  let allowed = true;
  const midway = await submitWith(
    (ids) => {
      if (ids.length === 1) allowed = false;
      return ids.length > 1 ? 400 : 200;
    },
    [salt(1), salt(2), salt(3)],
    () => allowed
  );
  assert.deepEqual(midway.result.accepted, ['1']);
  assert.equal(midway.bodies.length, 2);
});
