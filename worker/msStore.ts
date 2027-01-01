// Reads the app's own acquisition and install counts from the Microsoft Store analytics API.
// The key can also change the Store listing, so this file must only ever send GET requests to the analytics paths.
// https://learn.microsoft.com/windows/uwp/monetize/access-analytics-data-using-windows-store-services

const STORE_APP_ID = '9NTXWBSKW220';
const STORE_RESOURCE = 'https://manage.devcenter.microsoft.com';
/** One day before the first Store version went live. */
const STORE_FIRST_DAY = '2026-12-30';
const PAGE_SIZE = 10000;
const MAX_PAGES = 5;
const CACHE_TTL_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 20000;

export interface MsStoreEnv {
  MS_STORE_TENANT_ID?: string;
  MS_STORE_CLIENT_ID?: string;
  MS_STORE_CLIENT_SECRET?: string;
  FETCH_MS_STORE?: typeof fetch;
}

interface StoreRow { day: string; market: string; version: string; n: number }
interface StoreMetric { rows: StoreRow[]; error: string | null }
interface StoreData { acquisitions: StoreMetric; installs: StoreMetric }

interface StoreMetricSummary {
  allTime: number;
  period: number;
  daily: { day: string; n: number }[];
  countries: { k: string; n: number }[];
  versions: { k: string; n: number }[];
  error: string | null;
}

export interface MsStoreStats {
  configured: boolean;
  fetchedAt: string | null;
  error: string | null;
  acquisitions: StoreMetricSummary | null;
  installs: StoreMetricSummary | null;
}

let cache: { fetchedAt: number; data: StoreData } | null = null;

export function resetMsStoreCacheForTest(): void {
  cache = null;
}

async function fetchToken(env: MsStoreEnv, doFetch: typeof fetch): Promise<string> {
  const tenant = encodeURIComponent(env.MS_STORE_TENANT_ID!.trim());
  const res = await doFetch(`https://login.microsoftonline.com/${tenant}/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: env.MS_STORE_CLIENT_ID!.trim(),
      client_secret: env.MS_STORE_CLIENT_SECRET!.trim(),
      resource: STORE_RESOURCE,
    }).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: unknown; error_description?: unknown };
  if (res.ok && typeof body.access_token === 'string') return body.access_token;
  // Only the code: the full description carries the tenant and client IDs
  const code = /AADSTS\d+/.exec(String(body.error_description ?? ''))?.[0];
  throw new Error(`Microsoft sign-in HTTP ${res.status}${code ? ` (${code})` : ''}`);
}

/** The API takes month/day/year. */
const toApiDate = (day: string) => `${day.slice(5, 7)}/${day.slice(8, 10)}/${day.slice(0, 4)}`;

async function fetchRows(
  doFetch: typeof fetch,
  token: string,
  path: 'appacquisitions' | 'installs',
  groupby: string,
  countField: 'acquisitionQuantity' | 'successfulInstallCount',
  today: string
): Promise<StoreRow[]> {
  const rows: StoreRow[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({
      applicationId: STORE_APP_ID,
      startDate: toApiDate(STORE_FIRST_DAY),
      endDate: toApiDate(today),
      aggregationLevel: 'day',
      groupby,
      orderby: 'date',
      top: String(PAGE_SIZE),
      skip: String(page * PAGE_SIZE),
    });
    const res = await doFetch(`${STORE_RESOURCE}/v1.0/my/analytics/${path}?${query}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Microsoft Store API HTTP ${res.status}`);
    const body = (await res.json()) as { Value?: unknown };
    if (!Array.isArray(body.Value)) throw new Error('Microsoft Store API: unexpected response');
    for (const raw of body.Value as Record<string, unknown>[]) {
      const n = Number(raw[countField]);
      if (!Number.isFinite(n) || n === 0) continue;
      rows.push({
        day: String(raw.date ?? '').slice(0, 10),
        market: String(raw.market ?? ''),
        version: String(raw.packageVersion ?? ''),
        n,
      });
    }
    if (body.Value.length < PAGE_SIZE) return rows;
  }
  throw new Error('Microsoft Store API: too many rows');
}

function sumBy(rows: StoreRow[], key: 'day' | 'market' | 'version'): { k: string; n: number }[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row[key], (totals.get(row[key]) ?? 0) + row.n);
  return [...totals].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
}

function summarize(metric: StoreMetric, since: string): StoreMetricSummary {
  const inPeriod = metric.rows.filter((r) => r.day >= since);
  const total = (rows: StoreRow[]) => rows.reduce((sum, r) => sum + r.n, 0);
  return {
    allTime: total(metric.rows),
    period: total(inPeriod),
    daily: sumBy(inPeriod, 'day').map(({ k, n }) => ({ day: k, n })).sort((a, b) => a.day.localeCompare(b.day)),
    countries: sumBy(inPeriod, 'market').slice(0, 30),
    versions: sumBy(inPeriod, 'version').filter((v) => v.k).slice(0, 15),
    error: metric.error,
  };
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

export async function msStoreStats(env: MsStoreEnv, since: string, forceRefresh: boolean): Promise<MsStoreStats> {
  if (!env.MS_STORE_TENANT_ID || !env.MS_STORE_CLIENT_ID || !env.MS_STORE_CLIENT_SECRET) {
    return { configured: false, fetchedAt: null, error: null, acquisitions: null, installs: null };
  }
  const now = Date.now();
  let error: string | null = null;
  if (forceRefresh || !cache || now - cache.fetchedAt >= CACHE_TTL_MS) {
    try {
      const doFetch: typeof fetch = env.FETCH_MS_STORE ?? ((input, init) => fetch(input, init));
      const token = await fetchToken(env, doFetch);
      const today = new Date(now).toISOString().slice(0, 10);
      const [acquisitions, installs] = await Promise.allSettled([
        fetchRows(doFetch, token, 'appacquisitions', 'date,market', 'acquisitionQuantity', today),
        fetchRows(doFetch, token, 'installs', 'date,market,packageVersion', 'successfulInstallCount', today),
      ]);
      if (acquisitions.status === 'rejected' && installs.status === 'rejected') throw acquisitions.reason;
      const toMetric = (r: PromiseSettledResult<StoreRow[]>): StoreMetric =>
        r.status === 'fulfilled' ? { rows: r.value, error: null } : { rows: [], error: messageOf(r.reason) };
      const data = { acquisitions: toMetric(acquisitions), installs: toMetric(installs) };
      // A half-failed answer is shown but not kept, so that the next load asks again
      const complete = !data.acquisitions.error && !data.installs.error;
      if (complete) cache = { fetchedAt: now, data };
      else {
        return {
          configured: true,
          fetchedAt: new Date(now).toISOString(),
          error: null,
          acquisitions: summarize(data.acquisitions, since),
          installs: summarize(data.installs, since),
        };
      }
    } catch (err) {
      error = messageOf(err);
    }
  }
  return {
    configured: true,
    fetchedAt: cache ? new Date(cache.fetchedAt).toISOString() : null,
    error,
    acquisitions: cache ? summarize(cache.data.acquisitions, since) : null,
    installs: cache ? summarize(cache.data.installs, since) : null,
  };
}
