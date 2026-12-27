// Anonymous, cookieless usage events (web only; disabled in desktop app). No identifiers are stored client-side.
import { isTauriDesktop } from './desktopBridge';

export type AnalyticsEvent =
  | 'pageview' | 'load_sample' | 'api_fetch' | 'manual_submit' | 'share_card'
  | 'backup_export' | 'backup_import' | 'copy_prompt' | 'view_meta' | 'view_items' | 'view_macro' | 'view_guide' | 'award_request' | 'lang_switch' | 'desktop_download';

export function trackEvent(event: AnalyticsEvent, lang: 'ja' | 'en'): void {
  try {
    if (isTauriDesktop()) return;
    if (!import.meta.env.PROD) return;
    if (navigator.doNotTrack === '1') return;
    if (location.pathname.startsWith('/admin')) return;
    const w = window.innerWidth;
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch { /* ignore */ }
    if (ref === location.hostname) ref = '';
    const body = JSON.stringify({ e: event, l: lang, d: w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop', r: ref });
    fetch('/api/collect', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
  } catch { /* analytics must never break the app */ }
}
