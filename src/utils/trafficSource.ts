// Traffic source helpers shared by the site beacon, the Worker and the admin dashboard.

export const TAG_MAX = 32;

/** Tidy a tag so that it survives the URL and the Worker's token check: a-z, 0-9, "_", "-", ".". */
export function toTag(raw: string | null | undefined): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, TAG_MAX);
}

export interface CampaignTag {
  source: string;
  campaign: string;
}

export function readCampaignTag(search: string): CampaignTag {
  const params = new URLSearchParams(search);
  const source = toTag(params.get('utm_source'));
  return { source, campaign: source ? toTag(params.get('utm_campaign')) : '' };
}

/** Drop utm_* so that a visitor who copies the address does not pass the tag on. */
export function stripCampaignTag(search: string): string {
  const params = new URLSearchParams(search);
  const keys = [...params.keys()].filter((k) => k.startsWith('utm_'));
  if (keys.length === 0) return search;
  keys.forEach((k) => params.delete(k));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function buildTaggedUrl(pageUrl: string, source: string, campaign: string): string {
  const url = new URL(pageUrl);
  const src = toTag(source);
  if (!src) return url.toString();
  url.searchParams.set('utm_source', src);
  const camp = toTag(campaign);
  if (camp) url.searchParams.set('utm_campaign', camp);
  return url.toString();
}

const SOURCE_RULES: [RegExp, string][] = [
  [/^(mail\.google\.com|com\.google\.android\.gm)$/, 'Gmail'],
  [/^gemini(\.google\.com)?$/, 'Gemini'],
  [/^(google|([\w-]+\.)*google\.[a-z]{2,3}(\.[a-z]{2})?|com\.google\.android\.googlequicksearchbox)$/, 'Google'],
  [/^(bing|([\w-]+\.)*bing\.com)$/, 'Bing'],
  [/^(yahoo|([\w-]+\.)*yahoo\.(com|co\.jp))$/, 'Yahoo'],
  [/^(duckduckgo|([\w-]+\.)*duckduckgo\.com)$/, 'DuckDuckGo'],
  [/^(ig|instagram|([\w-]+\.)*instagram\.com|com\.instagram\.android)$/, 'Instagram'],
  [/^(x|twitter|t\.co|([\w-]+\.)*(x|twitter)\.com|com\.twitter\.android)$/, 'X'],
  [/^(threads|([\w-]+\.)*threads\.(net|com))$/, 'Threads'],
  [/^(facebook|([\w-]+\.)*facebook\.com)$/, 'Facebook'],
  [/^(youtube|youtu\.be|([\w-]+\.)*youtube\.com)$/, 'YouTube'],
  [/^(tiktok|([\w-]+\.)*tiktok\.com)$/, 'TikTok'],
  [/^(discord|([\w-]+\.)*(discord|discordapp)\.com|com\.discord)$/, 'Discord'],
  [/^(reddit|([\w-]+\.)*reddit\.com|com\.reddit\.frontpage)$/, 'Reddit'],
  [/^(steam|([\w-]+\.)*(steampowered|steamcommunity)\.com)$/, 'Steam'],
  [/^(chatgpt|([\w-]+\.)*(chatgpt|openai)\.com)$/, 'ChatGPT'],
  [/^(github|([\w-]+\.)*github\.com)$/, 'GitHub'],
];

/** Group hosts and tags of one service under one name. '' stays '' (direct or unknown). */
export function sourceLabel(raw: string): string {
  const key = raw.trim().toLowerCase();
  return SOURCE_RULES.find(([re]) => re.test(key))?.[1] ?? key;
}

export interface SourceCounts {
  visitors: number;
  analyzed: number;
  shared: number;
  analyzedShared: number;
  downloaded: number;
}

export interface SourceGroupRow extends SourceCounts {
  source: string;
  campaign: string;
}

export interface TrafficInsights {
  funnel: SourceCounts;
  sources: (SourceCounts & { k: string })[];
  campaigns: SourceGroupRow[];
}

const emptyCounts = (): SourceCounts => ({ visitors: 0, analyzed: 0, shared: 0, analyzedShared: 0, downloaded: 0 });

function addCounts(to: SourceCounts, from: SourceCounts): void {
  (Object.keys(emptyCounts()) as (keyof SourceCounts)[]).forEach((k) => {
    to[k] += Number(from[k]) || 0;
  });
}

/** Rows must count each visitor once, so that sums over sources stay correct. */
export function summarizeTraffic(rows: SourceGroupRow[]): TrafficInsights {
  const funnel = emptyCounts();
  const bySource = new Map<string, SourceCounts>();
  const byCampaign = new Map<string, SourceGroupRow>();
  for (const row of rows) {
    const k = sourceLabel(row.source ?? '');
    addCounts(funnel, row);
    const s = bySource.get(k) ?? emptyCounts();
    addCounts(s, row);
    bySource.set(k, s);
    if (row.campaign) {
      const key = `${k}\n${row.campaign}`;
      const c = byCampaign.get(key) ?? { source: k, campaign: row.campaign, ...emptyCounts() };
      addCounts(c, row);
      byCampaign.set(key, c);
    }
  }
  const byVisitors = (a: SourceCounts, b: SourceCounts) => b.visitors - a.visitors;
  return {
    funnel,
    sources: [...bySource].map(([k, c]) => ({ k, ...c })).sort(byVisitors),
    campaigns: [...byCampaign.values()].sort(byVisitors),
  };
}

/** Change against the previous period in percent; null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}
