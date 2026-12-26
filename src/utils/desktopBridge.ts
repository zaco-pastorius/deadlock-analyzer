import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export interface DetectedSteamAccount {
  accountId: string;
  steamId64: string;
  personaName: string;
  accountName: string;
  mostRecent: boolean;
  timestamp: number;
}

export const DESKTOP_APP_VERSION = '1.0.0';
export const DESKTOP_AUTO_WATCH_KEY = 'deadlock_desktop_auto_watch_v1';
export const DESKTOP_MINIMIZE_TO_TRAY_KEY = 'deadlock_desktop_minimize_tray_v1';

export function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function detectLocalSteamAccounts(): Promise<DetectedSteamAccount[]> {
  if (!isTauriDesktop()) return [];
  try {
    const accounts = await invoke<DetectedSteamAccount[]>('detect_steam_accounts');
    return Array.isArray(accounts) ? accounts : [];
  } catch {
    return [];
  }
}

export async function setDesktopMinimizeToTray(enabled: boolean): Promise<boolean> {
  if (!isTauriDesktop()) return enabled;
  try {
    return await invoke<boolean>('set_minimize_to_tray', { enabled });
  } catch {
    return enabled;
  }
}

export interface DesktopNotificationOptions {
  matchId?: string;
  actionLabel?: string;
  onClick?: () => void;
}

export async function sendDesktopNotification(
  title: string,
  body: string,
  options?: DesktopNotificationOptions
): Promise<boolean> {
  if (isTauriDesktop()) {
    try {
      await invoke('send_match_notification', {
        title,
        body,
        matchId: options?.matchId ?? null,
        actionLabel: options?.actionLabel ?? null,
      });
      return true;
    } catch {
      // fall through to Web Notification API
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const showWeb = () => {
        const n = new Notification(title, { body });
        if (options?.onClick) {
          n.onclick = () => {
            window.focus();
            options.onClick?.();
          };
        }
      };
      if (Notification.permission === 'granted') {
        showWeb();
        return true;
      }
      if (Notification.permission !== 'denied') {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          showWeb();
          return true;
        }
      }
    } catch {
      return false;
    }
  }

  return false;
}

export async function listenTrayRefresh(handler: () => void): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen('tray-refresh-now', () => {
      handler();
    });
  } catch {
    return () => {};
  }
}

export async function listenNotificationOpenMatch(
  handler: (matchId: string) => void
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen<string>('notification-open-match', (event) => {
      if (typeof event.payload === 'string' && event.payload.trim()) {
        handler(event.payload.trim());
      }
    });
  } catch {
    return () => {};
  }
}
