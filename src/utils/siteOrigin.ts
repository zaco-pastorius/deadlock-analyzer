import { SITE_ORIGIN } from '../seo/routes';
import { isTauriDesktop } from './desktopBridge';

/**
 * Where links for other people and calls to our own API go. Inside the desktop app the page's own
 * address (`tauri.localhost`) exists only on that PC, so the public site is used instead.
 */
export function publicSiteOrigin(): string {
  return typeof window === 'undefined' || isTauriDesktop() ? SITE_ORIGIN : window.location.origin;
}
