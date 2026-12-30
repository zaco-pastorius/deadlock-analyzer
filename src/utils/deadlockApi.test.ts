import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchRecord } from '../types/deadlock';
import {
  DeadlockApiError,
  type DeadlockApiErrorCode,
  fetchAccountMatchesFromApi,
  fetchLatestMatchIdForAccount,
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

test('fetchSingleMatchFromApi throws match_not_found on HTTP 404 without a second request', async () => {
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
  // 未収録の試合は 1 回ごとに Steam の取得枠（1時間2回）を使うため、同じ試合を二度聞かない
  assert.equal(calledUrls.length, 1);
});

test('fetchSingleMatchFromApi builds player records from match metadata', async () => {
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
    if (url.includes('/v1/matches/123456789/metadata')) {
      return jsonResponse(payload, 200);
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

function rateLimitedResponse(body: unknown, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status: 429, headers });
}

const HISTORY_ROWS = [1, 2, 3].map((n) => ({
  account_id: 1227875613,
  match_id: 100 + n,
  hero_id: 6,
  start_time: 1700000000 + n * 3600,
  match_duration_s: 1800,
  player_team: 0,
  match_result: 0,
}));

const HISTORY_PARAMS = {
  accountId: '1227875613',
  limit: 3,
  heroMap: { 6: 'Haze' },
  itemMap: {},
  existingMatches: [],
};

test('match history sent with HTTP 429 is used, and only the newest match may use the Steam quota', async () => {
  const metadataUrls: string[] = [];
  await withMockFetch(
    async (input) => {
      const url = String(input);
      if (url.includes('/match-history')) {
        return rateLimitedResponse(HISTORY_ROWS, { 'retry-after': '900', 'ratelimit-period': '3600' });
      }
      if (url.includes('/metadata')) metadataUrls.push(url);
      return jsonResponse({}, 404);
    },
    async () => {
      const result = await fetchAccountMatchesFromApi(HISTORY_PARAMS);
      assert.deepEqual(result.matches.map((m) => m.matchId), ['103', '102', '101']);
      assert.equal(await fetchLatestMatchIdForAccount('1227875613'), '103');
    }
  );
  const steamAllowed = metadataUrls.filter((u) => !u.includes('disable_steam=true'));
  assert.equal(metadataUrls.length, 3);
  assert.equal(steamAllowed.length, 1);
  assert.match(steamAllowed[0], /\/matches\/103\/metadata$/);
});

test('match history still reports rate_limited when HTTP 429 carries no history', async () => {
  await withMockFetch(
    async () => rateLimitedResponse({ status: 429 }, { 'retry-after': '40', 'ratelimit-period': '60' }),
    async () => {
      await assert.rejects(
        () => fetchAccountMatchesFromApi(HISTORY_PARAMS),
        (err: unknown) => {
          assert.ok(err instanceof DeadlockApiError);
          assert.equal(err.code, 'rate_limited');
          assert.match(formatDeadlockApiError(err, 'ja'), /約1分おいて/);
          return true;
        }
      );
    }
  );
});

test('a short Retry-After is waited out once without showing an error', async () => {
  let calls = 0;
  await withMockFetch(
    async (input) => {
      if (!String(input).includes('/match-history')) return jsonResponse({}, 404);
      calls += 1;
      return calls === 1
        ? rateLimitedResponse({ status: 429 }, { 'retry-after': '1' })
        : jsonResponse(HISTORY_ROWS);
    },
    async () => {
      const result = await fetchAccountMatchesFromApi(HISTORY_PARAMS);
      assert.equal(result.importedCount, 3);
    }
  );
  assert.equal(calls, 2);
});

test('an unsaved match blocked by the Steam quota explains the reason and the wait', async () => {
  let calls = 0;
  await withMockFetch(
    async () => {
      calls += 1;
      return rateLimitedResponse({ status: 429 }, { 'retry-after': '1500', 'ratelimit-period': '3600' });
    },
    async () => {
      await assert.rejects(
        () => fetchSingleMatchFromApi({ matchId: '123456789', heroMap: {}, itemMap: {}, orderIndex: 1 }),
        (err: unknown) => {
          const ja = formatDeadlockApiError(err, 'ja');
          const en = formatDeadlockApiError(err, 'en');
          assert.match(ja, /123456789 の詳細は Deadlock API にまだ保存されておらず/);
          assert.match(ja, /約25分おいて/);
          assert.match(en, /about 25 minutes/);
          assert.equal(JAPANESE_CHAR_RE.test(en), false);
          return true;
        }
      );
    }
  );
  assert.equal(calls, 1);
});

test('matches already saved on the device are not requested again', async () => {
  const player = (accountId: number, heroId: number) => ({
    account_id: accountId,
    hero_id: heroId,
    team: 0,
    kills: 7,
    net_worth: 25000,
    items: [],
  });
  const requested: string[] = [];
  const saved: Record<string, MatchRecord[]> = {};
  const load = () =>
    fetchAccountMatchesFromApi({
      ...HISTORY_PARAMS,
      loadSavedRosters: async (ids) =>
        Object.fromEntries(ids.filter((id) => saved[id]).map((id) => [id, saved[id]])),
    });
  await withMockFetch(
    async (input) => {
      const url = String(input);
      if (url.includes('/match-history')) return jsonResponse(HISTORY_ROWS);
      const id = url.match(/\/matches\/(\d+)\/metadata/)?.[1];
      if (!id) return jsonResponse([]);
      requested.push(id);
      return jsonResponse({
        match_info: { duration_s: 1800, winning_team: 0, players: [player(1227875613, 6), player(42, 7)] },
      });
    },
    async () => {
      const first = await load();
      saved['101'] = first.rostersByMatchId['101'];
      saved['103'] = first.rostersByMatchId['103'];
      requested.length = 0;

      const second = await load();
      assert.deepEqual(requested, ['102']);
      assert.deepEqual(second.matches.map((m) => m.matchId), ['103', '102', '101']);
      assert.deepEqual(second.matches.map((m) => m.kills), [7, 7, 7]);
      assert.equal(second.rostersByMatchId['103'].length, 2);

      requested.length = 0;
      const single = await fetchSingleMatchFromApi({
        matchId: '123456789',
        accountId: '42',
        heroMap: {},
        itemMap: {},
        orderIndex: 5,
        loadSavedRosters: async () => ({ '123456789': saved['103'] }),
      });
      assert.equal(single.match.accountId, '42');
      assert.deepEqual(requested, []);
    }
  );
});

test('a match loaded automatically never uses the Steam quota', async () => {
  for (const savedDataOnly of [true, false]) {
    const urls: string[] = [];
    await withMockFetch(
      async (input) => {
        urls.push(String(input));
        return jsonResponse({}, 404);
      },
      () =>
        assert.rejects(() =>
          fetchSingleMatchFromApi({ matchId: '123456789', heroMap: {}, itemMap: {}, orderIndex: 1, savedDataOnly })
        )
    );
    assert.deepEqual(urls.map((u) => u.includes('disable_steam=true')), [savedDataOnly]);
  }
});
