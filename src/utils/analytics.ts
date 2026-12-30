// Anonymous, cookieless usage events (web only; disabled in desktop app). No identifiers are stored client-side.
import { isTauriDesktop } from './desktopBridge';
import { readCampaignTag, stripCampaignTag, type CampaignTag } from './trafficSource';

// Read once at load, before the app rewrites the address. Kept in memory only.
const landingTag: CampaignTag = takeLandingTag();

function takeLandingTag(): CampaignTag {
  try {
    const { pathname, search, hash } = window.location;
    const tag = readCampaignTag(search);
    const rest = stripCampaignTag(search);
    if (rest !== search) window.history.replaceState(window.history.state, '', `${pathname}${rest}${hash}`);
    return tag;
  } catch {
    return { source: '', campaign: '' };
  }
}

export type AnalyticsEvent =
  | 'pageview' | 'load_sample' | 'api_fetch' | 'manual_submit' | 'share_card'
  | 'backup_export' | 'backup_import' | 'copy_prompt' | 'view_meta' | 'view_heroes' | 'view_items' | 'view_macro' | 'view_guide' | 'award_request' | 'lang_switch' | 'desktop_download' | 'beta_view';

function canTrack(): boolean {
  return !isTauriDesktop() && import.meta.env.PROD && navigator.doNotTrack !== '1' && !location.pathname.startsWith('/admin');
}

export type SearchKind = 'player' | 'match' | 'name';

const loggedSearches = new Set<string>();

/**
 * Record what was searched, never who searched: no referrer, device, language or visitor data goes with it.
 * kind 'name' is a player name that matched nobody. Repeats within one page load count once.
 */
export function trackSearch(kind: SearchKind, query: string, ok: boolean, label = ''): void {
  try {
    if (!canTrack()) return;
    const key = `${kind}:${query}`;
    if (loggedSearches.has(key)) return;
    loggedSearches.add(key);
    const body = JSON.stringify({ k: kind, q: query, n: label, ok });
    fetch('/api/collect-search', {
      method: 'POST', body, keepalive: true, referrerPolicy: 'no-referrer', headers: { 'content-type': 'text/plain' },
    }).catch(() => {});
  } catch { /* analytics must never break the app */ }
}

export function trackEvent(event: AnalyticsEvent, lang: 'ja' | 'en'): void {
  try {
    if (!canTrack()) return;
    const w = window.innerWidth;
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch { /* ignore */ }
    if (ref === location.hostname) ref = '';
    const body = JSON.stringify({ e: event, l: lang, d: w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop', r: ref, s: landingTag.source, c: landingTag.campaign });
    fetch('/api/collect', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
  } catch { /* analytics must never break the app */ }
}
