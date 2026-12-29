import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DeadlockApiError,
  type DeadlockApiErrorCode,
  fetchAccountMatchesFromApi,
  fetchSingleMatchFromApi,
  formatDeadlockApiError,
  isDeadlockApiConnectivityError,
  searchSteamPlayersByName,
} from './deadlockApi';

const JAPANESE_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;

function withMockFetch<T>(
  mock: typeof globalThis.fetch,
  fn: () => Promise<T>
): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  return fn().finally(() => {
    globalThis.fetch = originalFetch;
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const ALL_ERROR_CODES: DeadlockApiErrorCode[] = [
  'invalid_match_id',
  'invalid_account_id',
  'match_not_found',
  'match_stats_missing',
  'account_matches_empty',
  'network_error',
  'timeout',
  'rate_limited',
  'server_error',
  'http_error',
];

test('fetchSingleMatchFromApi throws match_not_found when both endpoints return HTTP 404', async () => {
  const calledUrls: string[] = [];
  await withMockFetch(
    async (input) => {
      calledUrls.push(String(input));
      return jsonResponse({ detail: 'not found' }, 404);
    },
    async () => {
      await assert.rejects(
        () =>
          fetchSingleMatchFromApi({
            matchId: '999999999',
            heroMap: {},
            itemMap: {},
            orderIndex: 1,
          }),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'match_not_found');
          assert.equal(err.matchId, '999999999');
          assert.equal(err.status, 404);
          assert.equal(isDeadlockApiConnectivityError(err), false);
          return true;
        }
      );
    }
  );
  assert.equal(calledUrls.length, 2);
  assert.match(calledUrls[1], /\?is_custom=true$/);
});

test('fetchSingleMatchFromApi succeeds when first endpoint returns 404 and custom match endpoint returns 200', async () => {
  const payload = {
    match_info: {
      match_id: 123456789,
      duration_s: 1800,
      start_time: 1700000000,
      winning_team: 0,
      players: [
        {
          account_id: 1001,
          hero_id: 6,
          team: 0,
          kills: 5,
          deaths: 2,
          assists: 8,
          net_worth: 25000,
          last_hits: 100,
          denies: 10,
          items: [],
        },
      ],
    },
  };

  await withMockFetch(async (input) => {
    const url = String(input);
    if (url.includes('/v1/matches/123456789/metadata?is_custom=true')) {
      return jsonResponse(payload, 200);
    }
    if (url.includes('/v1/matches/123456789/metadata')) {
      return jsonResponse({ detail: 'not found' }, 404);
    }
    if (url.includes('/v1/players/steam')) {
      return jsonResponse([{ account_id: 1001, personaname: 'TestPlayer' }], 200);
    }
    return jsonResponse({}, 404);
  }, async () => {
    const result = await fetchSingleMatchFromApi({
      matchId: '123456789',
      heroMap: { 6: 'Haze' },
      itemMap: {},
      orderIndex: 10,
    });
    assert.equal(result.allPlayerRecords.length, 1);
    assert.equal(result.match.accountId, '1001');
  });
});

test('fetchSingleMatchFromApi throws network_error without retrying on fetch failure', async () => {
  let calls = 0;
  await withMockFetch(
    async () => {
      calls += 1;
      throw new TypeError('Failed to fetch');
    },
    async () => {
      await assert.rejects(
        () =>
          fetchSingleMatchFromApi({
            matchId: '123456789',
            heroMap: {},
            itemMap: {},
            orderIndex: 1,
          }),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'network_error');
          assert.equal(isDeadlockApiConnectivityError(err), true);
          return true;
        }
      );
    }
  );
  assert.equal(calls, 1);
});

test('fetchSingleMatchFromApi classifies HTTP 503 as server_error and HTTP 429 as rate_limited', async () => {
  await withMockFetch(
    async () => jsonResponse({ error: 'service unavailable' }, 503),
    async () => {
      await assert.rejects(
        () =>
          fetchSingleMatchFromApi({
            matchId: '123456789',
            heroMap: {},
            itemMap: {},
            orderIndex: 1,
          }),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'server_error');
          assert.equal(err.status, 503);
          assert.equal(isDeadlockApiConnectivityError(err), true);
          return true;
        }
      );
    }
  );

  let calls429 = 0;
  await withMockFetch(
    async () => {
      calls429 += 1;
      return jsonResponse({ error: 'rate limit' }, 429);
    },
    async () => {
      await assert.rejects(
        () =>
          fetchSingleMatchFromApi({
            matchId: '123456789',
            heroMap: {},
            itemMap: {},
            orderIndex: 1,
          }),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'rate_limited');
          assert.equal(err.status, 429);
          assert.equal(isDeadlockApiConnectivityError(err), true);
          return true;
        }
      );
    }
  );
  assert.equal(calls429, 1);
});

test('fetchSingleMatchFromApi classifies AbortError as timeout without retrying', async () => {
  let calls = 0;
  await withMockFetch(
    async () => {
      calls += 1;
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    },
    async () => {
      await assert.rejects(
        () =>
          fetchSingleMatchFromApi({
            matchId: '123456789',
            heroMap: {},
            itemMap: {},
            orderIndex: 1,
          }),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'timeout');
          assert.equal(isDeadlockApiConnectivityError(err), true);
          return true;
        }
      );
    }
  );
  assert.equal(calls, 1);
});

test('fetchAccountMatchesFromApi distinguishes empty/404 history from network errors', async () => {
  for (const status of [200, 404]) {
    await withMockFetch(
      async () => jsonResponse(status === 200 ? [] : { detail: 'not found' }, status),
      async () => {
        await assert.rejects(
          () =>
            fetchAccountMatchesFromApi({
              accountId: '1227875613',
              limit: 5,
              heroMap: {},
              itemMap: {},
              existingMatches: [],
            }),
          (err: unknown) => {
            assert.ok(err instanceof DeadlockApiError);
            assert.equal(err.code, 'account_matches_empty');
            assert.equal(isDeadlockApiConnectivityError(err), false);
            return true;
          }
        );
      }
    );
  }

  await withMockFetch(
    async () => {
      throw new TypeError('Failed to fetch');
    },
    async () => {
      await assert.rejects(
        () =>
          fetchAccountMatchesFromApi({
            accountId: '1227875613',
            limit: 5,
            heroMap: {},
            itemMap: {},
            existingMatches: [],
          }),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'network_error');
          assert.equal(isDeadlockApiConnectivityError(err), true);
          return true;
        }
      );
    }
  );
});

test('searchSteamPlayersByName preserves AbortError on external cancel and classifies network/server failures', async () => {
  const controller = new AbortController();
  controller.abort();

  await withMockFetch(
    async () => {
      const abortErr = new Error('Cancelled');
      abortErr.name = 'AbortError';
      throw abortErr;
    },
    async () => {
      await assert.rejects(
        () => searchSteamPlayersByName('test', { signal: controller.signal }),
        (err: unknown) => {
          assert.ok(err instanceof Error);
          assert.equal(err.name, 'AbortError');
          assert.equal(err instanceof DeadlockApiError, false);
          return true;
        }
      );
    }
  );

  await withMockFetch(
    async () => {
      throw new TypeError('NetworkError');
    },
    async () => {
      await assert.rejects(
        () => searchSteamPlayersByName('test'),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'network_error');
          return true;
        }
      );
    }
  );

  await withMockFetch(
    async () => jsonResponse({ error: 'down' }, 502),
    async () => {
      await assert.rejects(
        () => searchSteamPlayersByName('test'),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'server_error');
          assert.equal(err.status, 502);
          return true;
        }
      );
    }
  );
});

test('formatDeadlockApiError never emits Japanese characters in EN mode and distinguishes error causes in JA mode', () => {
  for (const code of ALL_ERROR_CODES) {
    const err = new DeadlockApiError(code, 'test', { status: code === 'server_error' ? 503 : 400, matchId: '152981296' });
    const enMsg = formatDeadlockApiError(err, 'en');
    assert.ok(enMsg.length > 0, `EN message should be non-empty for ${code}`);
    assert.equal(
      JAPANESE_CHAR_RE.test(enMsg),
      false,
      `EN message for ${code} must not contain Japanese: ${enMsg}`
    );
  }

  const jaFallbackEn = formatDeadlockApiError(new Error('日本語エラー'), 'en');
  assert.equal(JAPANESE_CHAR_RE.test(jaFallbackEn), false);

  const notFoundJa = formatDeadlockApiError(
    new DeadlockApiError('match_not_found', 'not found', { matchId: '152981296' }),
    'ja'
  );
  const networkJa = formatDeadlockApiError(
    new DeadlockApiError('network_error', 'offline'),
    'ja'
  );
  const timeoutJa = formatDeadlockApiError(
    new DeadlockApiError('timeout', 'timeout'),
    'ja'
  );
  const serverJa = formatDeadlockApiError(
    new DeadlockApiError('server_error', 'HTTP 503', { status: 503 }),
    'ja'
  );

  assert.notEqual(notFoundJa, networkJa);
  assert.notEqual(notFoundJa, timeoutJa);
  assert.notEqual(notFoundJa, serverJa);
  assert.match(networkJa, /接続/);
  assert.match(timeoutJa, /タイムアウト/);
  assert.match(serverJa, /503/);
  assert.match(notFoundJa, /152981296/);
});
