import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow, LogicalSize } from '@tauri-apps/api/window';

export interface DetectedSteamAccount {
  accountId: string;
  steamId64: string;
  personaName: string;
  accountName: string;
  mostRecent: boolean;
  timestamp: number;
}

export const DESKTOP_APP_VERSION = '1.3.5';
export const DESKTOP_AUTO_WATCH_KEY = 'deadlock_desktop_auto_watch_v1';
export const DESKTOP_MINIMIZE_TO_TRAY_KEY = 'deadlock_desktop_minimize_tray_v1';
export const DESKTOP_AUTO_UPDATE_KEY = 'deadlock_desktop_auto_update_v1';
export const DESKTOP_UPDATE_SNOOZE_KEY = 'deadlock_desktop_update_snooze_v1';
export const DESKTOP_DISCORD_ACTIVITY_KEY = 'deadlock_desktop_discord_activity_v1';
export const DESKTOP_OVERLAY_OPACITY_KEY = 'deadlock_overlay_opacity_v1';
export const DESKTOP_OVERLAY_SIZE_KEY = 'deadlock_overlay_size_v2';
export const DESKTOP_OVERLAY_TOGGLE_KEY = 'deadlock_overlay_toggle_hotkey_v1';
export const DESKTOP_OVERLAY_LOCK_KEY = 'deadlock_overlay_lock_hotkey_v1';
export const DESKTOP_OVERLAY_SCAN_KEY = 'deadlock_overlay_scan_hotkey_v1';
export const DESKTOP_OVERLAY_AUTO_SHOW_KEY = 'deadlock_overlay_auto_show_v1';
export const DESKTOP_OVERLAY_AUTO_TAB_KEY = 'deadlock_overlay_auto_tab_v1';
export const DESKTOP_OVERLAY_AUTO_ITEMS_KEY = 'deadlock_overlay_auto_items_v1';
export const DESKTOP_OVERLAY_CUSTOM_NOTE_KEY = 'deadlock_overlay_custom_note_v1';
export const DESKTOP_OVERLAY_PINNED_KEY = 'deadlock_overlay_lesson_pinned_v1';
export const DESKTOP_OVERLAY_LINEUP_FOLD_KEY = 'deadlock_overlay_lineup_fold_v1';
const DESKTOP_OVERLAY_LINEUP_OPENED_KEY = 'deadlock_overlay_lineup_opened_v1';

export const DESKTOP_COUNTER_POSITION_KEY = 'deadlock_counter_window_position_v1';
export const DESKTOP_OVERLAY_POSITION_KEY = 'deadlock_overlay_position_v1';

/** Width of the small counter window; its height follows the content. */
export const COUNTER_WINDOW_WIDTH = 236;

/** Fits above the minimap and beside the TAB scoreboard on a 1920x1080 screen. */
export const DEFAULT_OVERLAY_SIZE = { width: 316, height: 480 };
/** Extra height for the lineup section, which starts folded at the default size. */
const DEFAULT_OVERLAY_LINEUP_HEIGHT = 260;

export const OVERLAY_SIZE_PRESETS = {
  sm: { width: 328, height: 480 },
  md: { width: 392, height: 640 },
  lg: { width: 472, height: 740 },
} as const;

export type OverlaySizePreset = keyof typeof OVERLAY_SIZE_PRESETS;
export type ResizeDirection =
  | 'East'
  | 'North'
  | 'NorthEast'
  | 'NorthWest'
  | 'South'
  | 'SouthEast'
  | 'SouthWest'
  | 'West';

export const DEFAULT_OVERLAY_TOGGLE_SHORTCUT = 'Alt+Shift+O';
export const DEFAULT_OVERLAY_LOCK_SHORTCUT = 'Alt+Shift+L';
export const DEFAULT_OVERLAY_SCAN_SHORTCUT = 'F8';

export interface OverlayState {
  /** The large panel: lineup, matchups, stats and settings. */
  visible: boolean;
  /** The small window that only lists the next counter items. */
  counterVisible: boolean;
  /** Whether the panel comes up together with the counter window. */
  panelOpen: boolean;
  clickThrough: boolean;
  toggleShortcut: string;
  lockShortcut: string;
  scanShortcut: string;
  shortcutsError: string | null;
}

export interface CapturedHudStrip {
  width: number;
  height: number;
  monitorWidth: number;
  monitorHeight: number;
  rgbaBase64: string;
  /** Canonical x ranges hidden behind our own visible windows. */
  coveredX?: [number, number][] | null;
}

export interface UpdateDownloadProgress {
  downloaded: number;
  total: number;
  percent: number;
}

export function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function getDesktopAppVersion(): Promise<string> {
  if (!isTauriDesktop()) return DESKTOP_APP_VERSION;
  try {
    const version = await invoke<string>('get_desktop_app_version');
    return typeof version === 'string' && version.trim() ? version.trim() : DESKTOP_APP_VERSION;
  } catch {
    return DESKTOP_APP_VERSION;
  }
}

let storeInstallCheck: Promise<boolean> | null = null;

/** True in the Microsoft Store copy, which must only be updated through the Store. */
export function isStoreInstall(): Promise<boolean> {
  if (!isTauriDesktop()) return Promise.resolve(false);
  storeInstallCheck ??= invoke<boolean>('is_store_install').catch(() => false);
  return storeInstallCheck;
}

/** True while the game is open, in a match or not. */
export async function isDeadlockRunning(): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  return invoke<boolean>('is_deadlock_running').catch(() => false);
}

export async function installDesktopUpdate(params: {
  downloadUrl: string;
  version: string;
  expectedSha256?: string | null;
  silent?: boolean;
}): Promise<void> {
  if (!isTauriDesktop()) {
    throw new Error('Desktop updater is only available inside the Windows desktop app.');
  }
  await invoke('install_desktop_update', {
    downloadUrl: params.downloadUrl,
    version: params.version,
    expectedSha256: params.expectedSha256 ?? null,
    silent: Boolean(params.silent),
  });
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

/** Shows or clears the DLAZ activity in the Discord client running on this PC. */
export async function setDiscordActivity(enabled: boolean): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    await invoke('set_discord_activity', { enabled });
  } catch {
    // ignore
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

/** Windows notification that stays until answered. The answer arrives through `listenUpdateAnswer`. */
export async function sendUpdateNotification(
  title: string,
  body: string,
  updateLabel: string,
  laterLabel: string
): Promise<void> {
  if (!isTauriDesktop()) return;
  await invoke('send_update_notification', { title, body, updateLabel, laterLabel }).catch(() => {});
}

export type UpdateAnswer = 'update' | 'later' | 'open';

export async function listenUpdateAnswer(handler: (answer: UpdateAnswer) => void): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen<UpdateAnswer>('notification-update-answer', (event) => handler(event.payload));
  } catch {
    return () => {};
  }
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

export async function listenTrayCheckUpdate(handler: () => void): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen('tray-check-update', () => {
      handler();
    });
  } catch {
    return () => {};
  }
}

export async function listenUpdateDownloadProgress(
  handler: (progress: UpdateDownloadProgress) => void
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen<UpdateDownloadProgress>('update-download-progress', (event) => {
      if (event.payload && typeof event.payload.percent === 'number') {
        handler(event.payload);
      }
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

export const DEFAULT_OVERLAY_STATE: OverlayState = {
  visible: false,
  counterVisible: false,
  panelOpen: true,
  clickThrough: false,
  toggleShortcut: DEFAULT_OVERLAY_TOGGLE_SHORTCUT,
  lockShortcut: DEFAULT_OVERLAY_LOCK_SHORTCUT,
  scanShortcut: DEFAULT_OVERLAY_SCAN_SHORTCUT,
  shortcutsError: null,
};

export async function showMainWindow(): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    await invoke('show_main_window');
  } catch {
    // ignore
  }
}

export async function getOverlayState(): Promise<OverlayState> {
  if (!isTauriDesktop()) return DEFAULT_OVERLAY_STATE;
  try {
    return await invoke<OverlayState>('get_overlay_state');
  } catch {
    return DEFAULT_OVERLAY_STATE;
  }
}

export async function setOverlayVisible(visible: boolean): Promise<OverlayState> {
  if (!isTauriDesktop()) return { ...DEFAULT_OVERLAY_STATE, visible };
  try {
    return await invoke<OverlayState>('set_overlay_visible', { visible });
  } catch {
    return DEFAULT_OVERLAY_STATE;
  }
}

export async function setCounterVisible(visible: boolean): Promise<OverlayState> {
  if (!isTauriDesktop()) return { ...DEFAULT_OVERLAY_STATE, counterVisible: visible };
  try {
    return await invoke<OverlayState>('set_counter_visible', { visible });
  } catch {
    return DEFAULT_OVERLAY_STATE;
  }
}

/** Hides both overlay windows if any is up; otherwise brings back the ones the user keeps open. */
export async function toggleOverlayVisible(): Promise<OverlayState> {
  if (!isTauriDesktop()) return DEFAULT_OVERLAY_STATE;
  try {
    return await invoke<OverlayState>('toggle_overlay_visible');
  } catch {
    return DEFAULT_OVERLAY_STATE;
  }
}

export async function setOverlayClickThrough(locked: boolean): Promise<OverlayState> {
  if (!isTauriDesktop()) return { ...DEFAULT_OVERLAY_STATE, clickThrough: locked };
  try {
    return await invoke<OverlayState>('set_overlay_click_through', { locked });
  } catch {
    return DEFAULT_OVERLAY_STATE;
  }
}

export async function setOverlayShortcuts(
  toggleShortcut: string,
  lockShortcut: string,
  scanShortcut: string = DEFAULT_OVERLAY_SCAN_SHORTCUT
): Promise<OverlayState> {
  if (!isTauriDesktop()) {
    return {
      ...DEFAULT_OVERLAY_STATE,
      toggleShortcut,
      lockShortcut,
      scanShortcut,
    };
  }
  return await invoke<OverlayState>('set_overlay_shortcuts', {
    toggleShortcut,
    lockShortcut,
    scanShortcut,
  });
}

export async function captureHudTopStrip(): Promise<CapturedHudStrip> {
  if (!isTauriDesktop()) {
    throw new Error('Screen capture is only available in the Windows desktop app.');
  }
  return await invoke<CapturedHudStrip>('capture_hud_top_strip');
}

/** Captures the top strip without hiding the overlay. Returns null unless Deadlock is in front. */
export async function captureHudIfInGame(): Promise<CapturedHudStrip | null> {
  if (!isTauriDesktop()) return null;
  return await invoke<CapturedHudStrip | null>('capture_hud_if_in_game');
}

export interface CapturedItemSlots {
  width: number;
  height: number;
  rgbaBase64: string;
}

/**
 * Captures the player's own item slots. Returns null unless Deadlock is in front, or when one of
 * our windows covers the slots and cannot be left out of the picture.
 */
export async function captureItemSlotsIfInGame(): Promise<CapturedItemSlots | null> {
  if (!isTauriDesktop()) return null;
  return await invoke<CapturedItemSlots | null>('capture_item_slots_if_in_game');
}

/** Shows the overlay while leaving keyboard and mouse focus on the game. */
export async function showOverlayWithoutFocus(): Promise<void> {
  if (!isTauriDesktop()) return;
  await invoke('show_overlay_without_focus');
}

/** Fires more than once a second while Deadlock is the foreground window. */
export async function listenOverlayAutoTick(handler: () => void): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen('overlay-auto-tick', () => {
      handler();
    });
  } catch {
    return () => {};
  }
}

type OverlayAutoSettingKey =
  | typeof DESKTOP_OVERLAY_AUTO_SHOW_KEY
  | typeof DESKTOP_OVERLAY_AUTO_TAB_KEY
  | typeof DESKTOP_OVERLAY_AUTO_ITEMS_KEY;

/** Automatic overlay features are on unless the user turned them off. */
export function loadOverlayAutoSetting(key: OverlayAutoSettingKey): boolean {
  try {
    return window.localStorage.getItem(key) !== '0';
  } catch {
    return true;
  }
}

export function saveOverlayAutoSetting(key: OverlayAutoSettingKey, enabled: boolean): void {
  try {
    window.localStorage.setItem(key, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export async function fetchDeadlockAssetDataUrl(url: string): Promise<string> {
  if (!isTauriDesktop()) {
    throw new Error('Asset proxy is only available in the Windows desktop app.');
  }
  return await invoke<string>('fetch_deadlock_asset_data_url', { url });
}

export async function listenOverlayScanHud(handler: () => void): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen('overlay-scan-hud', () => {
      handler();
    });
  } catch {
    return () => {};
  }
}

/** Moves the current window to where the user last dragged it, or to its default spot. */
async function restoreWindowPosition(key: string): Promise<void> {
  let saved: { x?: unknown; y?: unknown } | null = null;
  try {
    saved = JSON.parse(window.localStorage.getItem(key) || 'null');
  } catch {
    // fall back to the default spot
  }
  try {
    await invoke('place_overlay_window', {
      x: Number.isInteger(saved?.x) ? saved?.x : null,
      y: Number.isInteger(saved?.y) ? saved?.y : null,
    });
  } catch {
    // ignore
  }
}

/**
 * Restores the current window's position and remembers it whenever the user drags the title bar.
 * Moves made by the app itself (first placement, position reset) are not the user's choice, so only
 * moves after a press on the title bar (`data-tauri-drag-region`) count.
 */
export function keepWindowPosition(key: string): () => void {
  if (!isTauriDesktop()) return () => {};
  let disposed = false;
  let unlisten: (() => void) | null = null;
  let isDragging = false;
  const onPointerDown = (e: PointerEvent) => {
    isDragging = e.target instanceof Element && e.target.hasAttribute('data-tauri-drag-region');
  };
  window.addEventListener('pointerdown', onPointerDown, true);
  void restoreWindowPosition(key);
  void getCurrentWindow()
    .onMoved(({ payload }) => {
      if (!isDragging) return;
      try {
        window.localStorage.setItem(key, JSON.stringify({ x: payload.x, y: payload.y }));
      } catch {
        // ignore storage errors
      }
    })
    .then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    })
    .catch(() => {});
  return () => {
    disposed = true;
    window.removeEventListener('pointerdown', onPointerDown, true);
    unlisten?.();
  };
}

export async function setCounterWindowHeight(height: number): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    await getCurrentWindow().setSize(new LogicalSize(COUNTER_WINDOW_WIDTH, Math.ceil(height)));
  } catch {
    // ignore if unsupported or denied
  }
}

const OVERLAY_SHARED_EVENT = 'overlay-shared-value';

/**
 * Stores a value and hands it to the other app windows. The value travels with the event because
 * another window's localStorage can still be a moment behind when the event arrives.
 */
export function publishSharedValue(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
  if (isTauriDesktop()) void emit(OVERLAY_SHARED_EVENT, { key, value }).catch(() => {});
}

export function readSharedValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function subscribeSharedValue(key: string, handler: (value: string) => void): () => void {
  // In the app the event below covers every window, so storage events are only for the browser preview
  if (!isTauriDesktop()) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue !== null) handler(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }
  let disposed = false;
  let unlisten: (() => void) | null = null;
  void listen<{ key: string; value: string }>(OVERLAY_SHARED_EVENT, ({ payload }) => {
    if (payload.key === key) handler(payload.value);
  })
    .then((fn) => {
      if (disposed) {
        fn();
        return;
      }
      unlisten = fn;
      // Catch up on anything published before the listener was ready
      const current = readSharedValue(key);
      if (current !== null) handler(current);
    })
    .catch(() => {});
  return () => {
    disposed = true;
    unlisten?.();
  };
}

export async function resetOverlayPosition(): Promise<OverlayState> {
  try {
    window.localStorage.removeItem(DESKTOP_COUNTER_POSITION_KEY);
    window.localStorage.removeItem(DESKTOP_OVERLAY_POSITION_KEY);
  } catch {
    // ignore storage errors
  }
  if (!isTauriDesktop()) return DEFAULT_OVERLAY_STATE;
  try {
    return await invoke<OverlayState>('reset_overlay_position');
  } catch {
    return DEFAULT_OVERLAY_STATE;
  }
}

export async function syncOverlaySnapshot(snapshotJson: string): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    await invoke('sync_overlay_snapshot', { snapshotJson });
  } catch {
    // ignore
  }
}

export async function getOverlaySnapshot(): Promise<string | null> {
  if (!isTauriDesktop()) return null;
  try {
    const res = await invoke<string | null>('get_overlay_snapshot');
    return typeof res === 'string' && res.trim() ? res : null;
  } catch {
    return null;
  }
}

export async function listenOverlayStateChanged(
  handler: (state: OverlayState) => void
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen<OverlayState>('overlay-state-changed', (event) => {
      if (event.payload && typeof event.payload.visible === 'boolean') {
        handler(event.payload);
      }
    });
  } catch {
    return () => {};
  }
}

export async function listenOverlaySnapshotUpdated(
  handler: (snapshotJson: string) => void
): Promise<() => void> {
  if (!isTauriDesktop()) return () => {};
  try {
    return await listen<string>('overlay-snapshot-updated', (event) => {
      if (typeof event.payload === 'string' && event.payload.trim()) {
        handler(event.payload);
      }
    });
  } catch {
    return () => {};
  }
}

const CODE_TO_KEY_MAP: Record<string, string> = {
  Space: 'Space',
  Tab: 'Tab',
  Escape: 'Escape',
  Insert: 'Insert',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Minus: 'Minus',
  Equal: 'Equal',
  BracketLeft: 'BracketLeft',
  BracketRight: 'BracketRight',
  Backslash: 'Backslash',
  Semicolon: 'Semicolon',
  Quote: 'Quote',
  Comma: 'Comma',
  Period: 'Period',
  Slash: 'Slash',
  Backquote: 'Backquote',
};

/**
 * Converts a browser KeyboardEvent into a canonical Tauri global-shortcut string.
 * Returns null when the event is a standalone modifier or an unsupported key.
 */
export function formatKeyboardEventToShortcut(e: {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}): string | null {
  const code = e.code || '';
  if (
    code.startsWith('Control') ||
    code.startsWith('Alt') ||
    code.startsWith('Shift') ||
    code.startsWith('Meta') ||
    code.startsWith('OS')
  ) {
    return null;
  }

  let mainKey: string | null = null;
  if (/^Key[A-Z]$/.test(code)) {
    mainKey = code.slice(3);
  } else if (/^Digit[0-9]$/.test(code)) {
    mainKey = code.slice(5);
  } else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
    mainKey = code;
  } else if (/^Numpad[0-9]$/.test(code)) {
    mainKey = code;
  } else if (CODE_TO_KEY_MAP[code]) {
    mainKey = CODE_TO_KEY_MAP[code];
  } else if (/^[a-zA-Z0-9]$/.test(e.key)) {
    mainKey = e.key.toUpperCase();
  }

  if (!mainKey) return null;

  const mods: string[] = [];
  if (e.ctrlKey) mods.push('Control');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');

  return [...mods, mainKey].join('+');
}

export function clampOverlaySize(width: number, height: number): { width: number; height: number } {
  return {
    width: Math.min(760, Math.max(300, Math.round(width))),
    height: Math.min(1080, Math.max(320, Math.round(height))),
  };
}

export function loadOverlaySizePreference(): { width: number; height: number } | null {
  try {
    const raw = window.localStorage.getItem(DESKTOP_OVERLAY_SIZE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { width?: number; height?: number };
    if (
      typeof parsed?.width === 'number' &&
      typeof parsed?.height === 'number' &&
      Number.isFinite(parsed.width) &&
      Number.isFinite(parsed.height)
    ) {
      return clampOverlaySize(parsed.width, parsed.height);
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveOverlaySizePreference(width: number, height: number): void {
  try {
    window.localStorage.setItem(
      DESKTOP_OVERLAY_SIZE_KEY,
      JSON.stringify(clampOverlaySize(width, height))
    );
  } catch {
    // ignore storage errors
  }
}

/**
 * Window height given up when the lineup section was folded, or null while it is open.
 * Kept across restarts so that opening it again restores the previous size.
 */
export function loadOverlayLineupFold(): number | null {
  try {
    // Until the user picks a size, the panel is too short for the open lineup
    if (window.localStorage.getItem(DESKTOP_OVERLAY_SIZE_KEY) === null) {
      return DEFAULT_OVERLAY_LINEUP_HEIGHT;
    }
    const raw = window.localStorage.getItem(DESKTOP_OVERLAY_LINEUP_FOLD_KEY);
    if (raw === null) return null;
    const removed = Number(raw);
    return Number.isFinite(removed) && removed >= 0 ? removed : 0;
  } catch {
    return null;
  }
}

export function saveOverlayLineupFold(removedHeight: number | null): void {
  try {
    if (removedHeight === null) window.localStorage.removeItem(DESKTOP_OVERLAY_LINEUP_FOLD_KEY);
    else window.localStorage.setItem(DESKTOP_OVERLAY_LINEUP_FOLD_KEY, String(removedHeight));
  } catch {
    // ignore storage errors
  }
}

/** Window heights around opening the folded lineup, so that folding it again returns to the same size. */
export interface OverlayLineupOpened {
  folded: number;
  open: number;
}

export function loadOverlayLineupOpened(): OverlayLineupOpened | null {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(DESKTOP_OVERLAY_LINEUP_OPENED_KEY) ?? 'null'
    ) as Partial<OverlayLineupOpened> | null;
    if (!parsed || !Number.isFinite(parsed.folded) || !Number.isFinite(parsed.open)) return null;
    return { folded: parsed.folded as number, open: parsed.open as number };
  } catch {
    return null;
  }
}

export function saveOverlayLineupOpened(opened: OverlayLineupOpened | null): void {
  try {
    if (opened === null) window.localStorage.removeItem(DESKTOP_OVERLAY_LINEUP_OPENED_KEY);
    else window.localStorage.setItem(DESKTOP_OVERLAY_LINEUP_OPENED_KEY, JSON.stringify(opened));
  } catch {
    // ignore storage errors
  }
}

/**
 * Height to use after folding the lineup. Enemies picked while it was open make the lineup taller
 * without making the window taller, so the lineup's own height alone would shrink the window a bit
 * more on every open and fold. A resize done while it was open is kept.
 */
export function getFoldedOverlayHeight(
  height: number,
  freed: number,
  opened: OverlayLineupOpened | null
): number {
  const next = opened ? opened.folded + (height - opened.open) : height - Math.max(0, freed);
  return Math.min(height, clampOverlaySize(0, next).height);
}

/**
 * Tauri maximizes a window when its drag region is double-clicked, even with `maximizable: false`.
 * The overlay windows must keep their size, so the second press never reaches Tauri's own listener.
 */
export function keepDoubleClickFromMaximizing(): void {
  window.addEventListener(
    'mousedown',
    (e) => {
      if (e.detail < 2 || !(e.target instanceof Element)) return;
      if (!e.target.hasAttribute('data-tauri-drag-region')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true
  );
}

export async function startOverlayResizeDragging(direction: ResizeDirection): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    await getCurrentWindow().startResizeDragging(direction);
  } catch {
    // ignore if unsupported or denied
  }
}

export async function setOverlayWindowSize(width: number, height: number): Promise<void> {
  const clamped = clampOverlaySize(width, height);
  if (!isTauriDesktop()) return;
  try {
    await getCurrentWindow().setSize(new LogicalSize(clamped.width, clamped.height));
  } catch {
    // ignore if unsupported or denied
  }
}
