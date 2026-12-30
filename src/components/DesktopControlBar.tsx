import React, { useEffect, useState } from 'react';
import {
  Bell,
  Download,
  ExternalLink,
  Keyboard,
  Gamepad2,
  Info,
  Layers,
  Lock,
  Monitor,
  Pin,
  RefreshCw,
  RotateCcw,
  SearchCheck,
  Sparkles,
  Unlock,
  UserCheck,
  Upload,
} from 'lucide-react';
import {
  formatKeyboardEventToShortcut,
  DESKTOP_OVERLAY_AUTO_SHOW_KEY,
  DESKTOP_OVERLAY_AUTO_TAB_KEY,
  loadOverlayAutoSetting,
  saveOverlayAutoSetting,
  type DetectedSteamAccount,
  type OverlayState,
  type UpdateDownloadProgress,
} from '../utils/desktopBridge';
import type { DesktopUpdateInfo } from '../utils/desktopUpdate';
import { useI18n } from '../i18n';
import { InstagramFollowButton } from './InstagramFollowButton';

export type DesktopUpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'up_to_date'
  | 'error';

interface DesktopControlBarProps {
  appVersion: string;
  detectedAccounts: DetectedSteamAccount[];
  currentAccountId: string;
  isDetectingSteam: boolean;
  autoWatchEnabled: boolean;
  minimizeToTray: boolean;
  autoUpdateEnabled: boolean;
  /** False in the Microsoft Store copy, which the Store updates. */
  canOfferInstaller: boolean;
  /** null until the user has answered the first-launch question. */
  discordActivityChoice: boolean | null;
  /** null until the user has answered; nothing is read or sent before that. */
  matchSaltsChoice: boolean | null;
  updateStatus: DesktopUpdateStatus;
  availableUpdate: DesktopUpdateInfo | null;
  updateProgress: UpdateDownloadProgress | null;
  updateError: string | null;
  isCheckingLatest: boolean;
  lastWatchCheckLabel: string | null;
  overlayState: OverlayState;
  onToggleOverlay: () => void;
  onToggleOverlayLock: () => void;
  onSaveOverlayHotkeys: (
    toggleShortcut: string,
    lockShortcut: string,
    scanShortcut: string
  ) => Promise<void>;
  onResetOverlayPosition: () => void;
  onRedetectSteam: () => void;
  onSelectSteamAccount: (account: DetectedSteamAccount) => void;
  onToggleAutoWatch: (enabled: boolean) => void;
  onToggleMinimizeToTray: (enabled: boolean) => void;
  onToggleAutoUpdate: (enabled: boolean) => void;
  onToggleDiscordActivity: (enabled: boolean) => void;
  onToggleMatchSalts: (enabled: boolean) => void;
  onCheckForUpdate: () => void;
  onInstallUpdate: () => void;
  onCheckLatestNow: () => void;
  onTestNotification: () => void;
}

function formatMb(bytes: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DesktopControlBar: React.FC<DesktopControlBarProps> = ({
  appVersion,
  detectedAccounts,
  currentAccountId,
  isDetectingSteam,
  autoWatchEnabled,
  minimizeToTray,
  autoUpdateEnabled,
  canOfferInstaller,
  discordActivityChoice,
  matchSaltsChoice,
  updateStatus,
  availableUpdate,
  updateProgress,
  updateError,
  isCheckingLatest,
  lastWatchCheckLabel,
  overlayState,
  onToggleOverlay,
  onToggleOverlayLock,
  onSaveOverlayHotkeys,
  onResetOverlayPosition,
  onRedetectSteam,
  onSelectSteamAccount,
  onToggleAutoWatch,
  onToggleMinimizeToTray,
  onToggleAutoUpdate,
  onToggleDiscordActivity,
  onToggleMatchSalts,
  onCheckForUpdate,
  onInstallUpdate,
  onCheckLatestNow,
  onTestNotification,
}) => {
  const { tx } = useI18n();
  const isBusyUpdating = updateStatus === 'downloading' || updateStatus === 'installing';
  const isCheckingUpdate = updateStatus === 'checking';
  const updateSizeLabel = availableUpdate ? formatMb(availableUpdate.assetSize) : '';

  const [showHotkeySettings, setShowHotkeySettings] = useState(false);
  const isOverlayShown = overlayState.visible || overlayState.counterVisible;
  const [toggleDraft, setToggleDraft] = useState(overlayState.toggleShortcut);
  const [lockDraft, setLockDraft] = useState(overlayState.lockShortcut);
  const [scanDraft, setScanDraft] = useState(overlayState.scanShortcut);
  const [overlayAutoShow, setOverlayAutoShow] = useState(() =>
    loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_SHOW_KEY)
  );
  const [overlayAutoTab, setOverlayAutoTab] = useState(() =>
    loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_TAB_KEY)
  );
  const [isSavingHotkeys, setIsSavingHotkeys] = useState(false);
  const [hotkeyFormError, setHotkeyFormError] = useState<string | null>(null);

  useEffect(() => {
    setToggleDraft(overlayState.toggleShortcut);
    setLockDraft(overlayState.lockShortcut);
    setScanDraft(overlayState.scanShortcut);
  }, [overlayState.toggleShortcut, overlayState.lockShortcut, overlayState.scanShortcut]);

  // The overlay window can change these settings too, so read them again each time the panel opens
  useEffect(() => {
    if (!showHotkeySettings) return;
    setOverlayAutoShow(loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_SHOW_KEY));
    setOverlayAutoTab(loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_TAB_KEY));
  }, [showHotkeySettings]);

  const handleShortcutKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    if (e.key === 'Tab') return;
    e.preventDefault();
    if (e.key === 'Backspace' || e.key === 'Delete') {
      setter('');
      return;
    }
    const combo = formatKeyboardEventToShortcut({
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      shiftKey: e.shiftKey,
      metaKey: e.metaKey,
    });
    if (combo) {
      setter(combo);
      setHotkeyFormError(null);
    }
  };

  const handleSaveHotkeysClick = async () => {
    setIsSavingHotkeys(true);
    setHotkeyFormError(null);
    try {
      await onSaveOverlayHotkeys(toggleDraft, lockDraft, scanDraft);
    } catch (err) {
      setHotkeyFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSavingHotkeys(false);
    }
  };

  return (
    <section
      id="desktop-control-bar"
      className="rounded-xl border border-dl-spirit/40 bg-gradient-to-r from-dl-spirit/12 via-dl-panel to-dl-card/85 px-4 py-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-dl-spirit/20 border border-dl-spirit/45 text-[11px] font-bold text-dl-spirit whitespace-nowrap">
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            <span>{tx(`Windowsアプリモード v${appVersion}`, `Desktop Mode v${appVersion}`)}</span>
          </span>
          {lastWatchCheckLabel && (
            <span className="text-[11px] font-mono text-slate-400">
              {tx(`最終監視: ${lastWatchCheckLabel}`, `Last check: ${lastWatchCheckLabel}`)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="btn-desktop-toggle-overlay"
            type="button"
            onClick={onToggleOverlay}
            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              isOverlayShown
                ? 'bg-dl-amber border-dl-amber text-black hover:bg-dl-amberLight'
                : 'bg-dl-card border-dl-border text-slate-200 hover:border-dl-amber hover:text-dl-amberLight'
            }`}
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span>
              {isOverlayShown
                ? tx('オーバーレイ表示中', 'Overlay On')
                : tx('オーバーレイ', 'Overlay')}
            </span>
          </button>
          <button
            id="btn-desktop-overlay-hotkeys"
            type="button"
            onClick={() => setShowHotkeySettings((v) => !v)}
            className={`px-2 py-1 rounded-md border text-[11px] font-semibold transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              showHotkeySettings || overlayState.shortcutsError
                ? 'bg-dl-spirit/20 border-dl-spirit/60 text-dl-spirit'
                : 'bg-dl-card border-dl-border text-slate-200 hover:border-dl-spirit hover:text-dl-spirit'
            }`}
            title={tx('オーバーレイのホットキー設定', 'Overlay Hotkey Settings')}
          >
            <Keyboard className="w-3 h-3 shrink-0" />
            <span>{tx('ホットキー', 'Hotkeys')}</span>
          </button>
          {canOfferInstaller && (
            <button
              id="btn-desktop-check-update"
              type="button"
              disabled={isCheckingUpdate || isBusyUpdating}
              onClick={availableUpdate ? onInstallUpdate : onCheckForUpdate}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                availableUpdate
                  ? 'bg-dl-amber border-dl-amber text-black hover:bg-dl-amberLight'
                  : 'bg-dl-card border-dl-border text-slate-200 hover:border-dl-amber hover:text-dl-amberLight'
              }`}
            >
              {availableUpdate ? (
                <Sparkles className="w-3 h-3 shrink-0" />
              ) : (
                <Download className={`w-3 h-3 shrink-0 ${isCheckingUpdate ? 'animate-pulse' : ''}`} />
              )}
              <span>
                {isCheckingUpdate
                  ? tx('更新確認中...', 'Checking...')
                  : availableUpdate
                    ? tx(`v${availableUpdate.latestVersion} あり`, `v${availableUpdate.latestVersion} ready`)
                    : updateStatus === 'up_to_date'
                      ? tx('最新です', 'Up to date')
                      : tx('更新確認', 'Check Updates')}
              </span>
            </button>
          )}
          <button
            id="btn-desktop-check-now"
            type="button"
            disabled={isCheckingLatest || !currentAccountId.trim()}
            onClick={onCheckLatestNow}
            className="px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-[11px] font-semibold text-slate-200 hover:border-dl-spirit hover:text-dl-spirit transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            <RefreshCw className={`w-3 h-3 ${isCheckingLatest ? 'animate-spin' : ''}`} />
            <span>{tx('今すぐ新着確認', 'Check Now')}</span>
          </button>
          <button
            id="btn-desktop-test-notif"
            type="button"
            onClick={onTestNotification}
            className="px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-[11px] font-semibold text-slate-200 hover:border-dl-amber hover:text-dl-amberLight transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3 h-3" />
            <span>{tx('通知テスト', 'Test Alert')}</span>
          </button>
          <InstagramFollowButton id="btn-desktop-instagram" variant="compact" />
        </div>
      </div>

      {discordActivityChoice === null && (
        <div
          id="desktop-discord-consent"
          role="region"
          aria-label={tx('Discordへの表示の確認', 'Discord status question')}
          className="rounded-lg border border-dl-spirit/45 bg-dl-card/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 basis-72">
            <Gamepad2 className="w-4 h-4 text-dl-spirit shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-100">
                {tx('Discordに「DLAZを利用中」と表示しますか？', 'Show that you are using DLAZ on Discord?')}
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {tx(
                  'アプリの利用中であることと起動時刻をDiscordへ伝えます。ほかのDiscord利用者に見えることがあります。試合データやSteamの情報は伝えません。あとからこの画面でいつでも変えられます。',
                  'This tells Discord that the app is in use and when it was started. Other Discord users may see it. No match data or Steam details are shared. You can change this here at any time.'
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-discord-consent-no"
              type="button"
              onClick={() => onToggleDiscordActivity(false)}
              className="px-3 py-1 rounded-md bg-dl-panel border border-dl-border text-[11px] font-semibold text-slate-200 hover:border-slate-400 transition cursor-pointer whitespace-nowrap"
            >
              {tx('表示しない', 'Do not show')}
            </button>
            <button
              id="btn-discord-consent-yes"
              type="button"
              onClick={() => onToggleDiscordActivity(true)}
              className="px-3 py-1 rounded-md bg-dl-spirit text-black text-[11px] font-bold hover:brightness-110 transition cursor-pointer whitespace-nowrap"
            >
              {tx('表示する', 'Show')}
            </button>
          </div>
        </div>
      )}

      {/* One question at a time: this one waits until the Discord question is answered */}
      {discordActivityChoice !== null && matchSaltsChoice === null && (
        <div
          id="desktop-match-salts-consent"
          role="region"
          aria-label={tx('試合の登録の確認', 'Match registration question')}
          className="rounded-lg border border-dl-spirit/45 bg-dl-card/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 basis-72">
            <Upload className="w-4 h-4 text-dl-spirit shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-100">
                {tx(
                  'ゲーム内で開いた試合を Deadlock API に登録しますか？',
                  'Register matches you open in the game with the Deadlock API?'
                )}
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {tx(
                  'まだ収録されていない試合も見られるようになります。Steam が PC に残すファイルから試合の番号・サーバー番号・取得用の鍵を読み、外部の Deadlock API に送ります。Steam アカウントの情報は付けません。あとからこの画面でいつでも変えられます。',
                  'This lets you load matches the API has not saved yet. The app reads the match number, server number, and download key from files Steam keeps on your PC and sends them to the Deadlock API, an outside service. No Steam account details are attached. You can change this here at any time.'
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-match-salts-consent-no"
              type="button"
              onClick={() => onToggleMatchSalts(false)}
              className="px-3 py-1 rounded-md bg-dl-panel border border-dl-border text-[11px] font-semibold text-slate-200 hover:border-slate-400 transition cursor-pointer whitespace-nowrap"
            >
              {tx('登録しない', 'Do not register')}
            </button>
            <button
              id="btn-match-salts-consent-yes"
              type="button"
              onClick={() => onToggleMatchSalts(true)}
              className="px-3 py-1 rounded-md bg-dl-spirit text-black text-[11px] font-bold hover:brightness-110 transition cursor-pointer whitespace-nowrap"
            >
              {tx('登録する', 'Register')}
            </button>
          </div>
        </div>
      )}

      {/* No window can be drawn over an exclusive fullscreen game, so say how to fix that here */}
      {(isOverlayShown || showHotkeySettings) && (
        <p
          id="desktop-overlay-borderless-note"
          className="flex items-start gap-1.5 text-[11px] text-slate-300 leading-relaxed"
        >
          <Info className="w-3.5 h-3.5 text-dl-amberLight shrink-0 mt-0.5" />
          <span>
            {tx(
              'ゲーム中にオーバーレイが出ない時は、Deadlockの設定の「ビデオ」で、「ウィンドウモード」を「ボーダーレスウィンドウ」に変えてください。灰色で選べない時は、先に「カスタム解像度」をオンにします。',
              'Overlay not showing in game? In Deadlock\'s video settings, change the window mode to borderless. If it is grayed out, turn on custom resolution first.'
            )}
          </span>
        </p>
      )}

      {/* Overlay Hotkey & Controls Drawer */}
      {showHotkeySettings && (
        <div
          id="desktop-overlay-settings"
          className="rounded-lg border border-dl-border bg-dl-card/90 px-3.5 py-2.5 space-y-2 text-[11px]"
        >
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-slate-300">
              <span className="whitespace-nowrap">{tx('表示/非表示:', 'Show/Hide:')}</span>
              <input
                type="text"
                readOnly
                value={toggleDraft}
                placeholder={tx('キーを押して設定', 'Press key combo')}
                onKeyDown={(e) => handleShortcutKeyDown(e, setToggleDraft)}
                className="w-36 px-2 py-1 rounded bg-dl-panel border border-dl-border font-mono text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-dl-amber cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-300">
              <span className="whitespace-nowrap">{tx('透過ロック:', 'Click-Through:')}</span>
              <input
                type="text"
                readOnly
                value={lockDraft}
                placeholder={tx('キーを押して設定', 'Press key combo')}
                onKeyDown={(e) => handleShortcutKeyDown(e, setLockDraft)}
                className="w-32 px-2 py-1 rounded bg-dl-panel border border-dl-border font-mono text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-dl-spirit cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-300">
              <span className="whitespace-nowrap">{tx('自動スキャン:', 'Scan HUD:')}</span>
              <input
                type="text"
                readOnly
                value={scanDraft}
                placeholder={tx('キーを押して設定', 'Press key combo')}
                onKeyDown={(e) => handleShortcutKeyDown(e, setScanDraft)}
                className="w-28 px-2 py-1 rounded bg-dl-panel border border-dl-border font-mono text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-dl-vitality cursor-pointer"
              />
            </label>

            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={onToggleOverlayLock}
                className={`px-2 py-1 rounded-md border font-semibold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap ${
                  overlayState.clickThrough
                    ? 'bg-dl-spirit/20 border-dl-spirit text-dl-spirit'
                    : 'bg-dl-panel border-dl-border text-slate-200 hover:border-dl-spirit'
                }`}
              >
                {overlayState.clickThrough ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <Unlock className="w-3 h-3" />
                )}
                <span>
                  {overlayState.clickThrough
                    ? tx('ロック解除', 'Unlock')
                    : tx('透過ロック', 'Lock')}
                </span>
              </button>
              <button
                type="button"
                onClick={onResetOverlayPosition}
                className="px-2 py-1 rounded-md bg-dl-panel border border-dl-border text-slate-200 hover:border-dl-amber inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{tx('位置リセット', 'Reset Pos')}</span>
              </button>
              <button
                type="button"
                disabled={isSavingHotkeys}
                onClick={() => void handleSaveHotkeysClick()}
                className="px-3 py-1 rounded-md bg-dl-amber hover:bg-dl-amberLight text-black font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isSavingHotkeys ? tx('保存中...', 'Saving...') : tx('保存', 'Save')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={overlayAutoShow}
                onChange={(e) => {
                  setOverlayAutoShow(e.target.checked);
                  saveOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_SHOW_KEY, e.target.checked);
                }}
                className="accent-dl-amber cursor-pointer"
              />
              <span>
                {tx(
                  '試合が始まったらオーバーレイを自動で表示',
                  'Show the overlay automatically when a match starts'
                )}
              </span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={overlayAutoTab}
                onChange={(e) => {
                  setOverlayAutoTab(e.target.checked);
                  saveOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_TAB_KEY, e.target.checked);
                }}
                className="accent-dl-amber cursor-pointer"
              />
              <span>
                {tx(
                  'TABを開いたら敵のビルドを自動で解析',
                  'Scan enemy builds automatically when TAB is open'
                )}
              </span>
            </label>
          </div>

          <p className="text-[10.5px] text-slate-400">
            {tx(
              '※ 入力欄をクリックして希望のキー組み合わせを押してください（Backspace / Delete で無効化）。他のアプリと競合する場合は別キーへ変更できます。',
              '* Click an input and press a key combo (Backspace/Delete disables it). Change keys if they conflict with another app.'
            )}
          </p>

          {(hotkeyFormError || overlayState.shortcutsError) && (
            <p className="text-[11px] text-dl-danger font-semibold">
              {hotkeyFormError || overlayState.shortcutsError}
            </p>
          )}
        </div>
      )}

      {/* Update Notification Banner */}
      {(availableUpdate || isBusyUpdating || (updateStatus === 'error' && updateError)) && (
        <div
          id="desktop-update-banner"
          role="status"
          className="rounded-lg border border-dl-amber/50 bg-dl-amber/12 px-3.5 py-2.5 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-dl-amberLight min-w-0">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="leading-snug">
                {availableUpdate
                  ? tx(
                      `アップデートが来ています（v${appVersion} → v${availableUpdate.latestVersion}${updateSizeLabel ? ` · ${updateSizeLabel}` : ''}）`,
                      `Update available (v${appVersion} → v${availableUpdate.latestVersion}${updateSizeLabel ? ` · ${updateSizeLabel}` : ''})`
                    )
                  : tx('アップデート処理中...', 'Processing update...')}
              </span>
            </div>

            {availableUpdate && !isBusyUpdating && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={availableUpdate.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-md bg-dl-panel border border-dl-border text-[11px] font-semibold text-slate-200 hover:border-dl-amberLight transition inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{tx('変更内容', 'Release Notes')}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <button
                  id="btn-desktop-install-update"
                  type="button"
                  onClick={onInstallUpdate}
                  className="px-3 py-1 rounded-md bg-dl-amber hover:bg-dl-amberLight text-black text-[11px] font-bold transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3 shrink-0" />
                  <span>{tx('今すぐアップデート', 'Update Now')}</span>
                </button>
              </div>
            )}
          </div>

          {updateStatus === 'downloading' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-200 font-mono">
                <span>{tx('インストーラーをダウンロード中...', 'Downloading installer...')}</span>
                <span>{updateProgress ? `${updateProgress.percent}%` : '...'}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-dl-bg/80 overflow-hidden">
                <div
                  className="h-full bg-dl-amber transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(4, updateProgress?.percent ?? 4))}%` }}
                />
              </div>
            </div>
          )}

          {updateStatus === 'installing' && (
            <p className="text-[11px] text-emerald-300 font-semibold">
              {tx(
                'インストーラーを起動しています（まもなくアプリが再起動します）...',
                'Launching installer (the app will restart shortly)...'
              )}
            </p>
          )}

          {updateError && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-dl-danger">
              <span>{updateError}</span>
              {availableUpdate && (
                <a
                  href={availableUpdate.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-dl-amberLight hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{tx('ブラウザから手動でDL', 'Download manually')}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 border-t border-dl-border/60">
        {/* Detected Steam Accounts */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] text-slate-400 font-semibold whitespace-nowrap">
            {tx('Steam自動検出:', 'Steam Detected:')}
          </span>
          {detectedAccounts.length === 0 ? (
            <span className="text-[11px] text-slate-500">
              {tx('未検出（下の入力欄からも指定可）', 'Not found (enter manually below)')}
            </span>
          ) : (
            detectedAccounts.map((acct) => {
              const isSelected = currentAccountId.trim() === acct.accountId;
              return (
                <button
                  key={acct.accountId}
                  type="button"
                  onClick={() => onSelectSteamAccount(acct)}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-dl-spirit text-black border-dl-spirit'
                      : 'bg-dl-card border-dl-border text-slate-200 hover:border-dl-spirit/60'
                  }`}
                >
                  <UserCheck className="w-3 h-3 shrink-0" />
                  <span>{acct.personaName || acct.accountName}</span>
                  <span className={`font-mono text-[10px] ${isSelected ? 'text-black/70' : 'text-slate-400'}`}>
                    ({acct.accountId})
                  </span>
                </button>
              );
            })
          )}
          <button
            id="btn-desktop-redetect-steam"
            type="button"
            disabled={isDetectingSteam}
            onClick={onRedetectSteam}
            className="px-2 py-0.5 rounded-md bg-dl-panel border border-dl-border text-[10.5px] text-dl-spirit hover:border-dl-spirit transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <SearchCheck className={`w-3 h-3 ${isDetectingSteam ? 'animate-pulse' : ''}`} />
            <span>{tx('Steam再検出', 'Rescan Steam')}</span>
          </button>
        </div>

        {/* Resident, Auto-watch & Auto-update Toggles */}
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer select-none whitespace-nowrap">
            <input
              id="toggle-desktop-autowatch"
              type="checkbox"
              checked={autoWatchEnabled}
              onChange={(e) => onToggleAutoWatch(e.target.checked)}
              className="accent-dl-spirit w-3.5 h-3.5 cursor-pointer"
            />
            <RefreshCw className="w-3 h-3 text-dl-spirit shrink-0" />
            <span>{tx('試合終了を自動監視 (90秒毎)', 'Auto-watch matches (90s)')}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer select-none whitespace-nowrap">
            <input
              id="toggle-desktop-tray"
              type="checkbox"
              checked={minimizeToTray}
              onChange={(e) => onToggleMinimizeToTray(e.target.checked)}
              className="accent-dl-amber w-3.5 h-3.5 cursor-pointer"
            />
            <Pin className="w-3 h-3 text-dl-amberLight shrink-0" />
            <span>{tx('×ボタンでトレイ常駐', 'Minimize to tray on close')}</span>
          </label>
          {canOfferInstaller && (
            <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer select-none whitespace-nowrap">
              <input
                id="toggle-desktop-autoupdate"
                type="checkbox"
                checked={autoUpdateEnabled}
                onChange={(e) => onToggleAutoUpdate(e.target.checked)}
                className="accent-emerald-400 w-3.5 h-3.5 cursor-pointer"
              />
              <Download className="w-3 h-3 text-emerald-300 shrink-0" />
              <span>{tx('自動アップデート', 'Auto-update')}</span>
            </label>
          )}
          <label className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer select-none whitespace-nowrap">
            <input
              id="toggle-desktop-discord"
              type="checkbox"
              checked={discordActivityChoice === true}
              onChange={(e) => onToggleDiscordActivity(e.target.checked)}
              className="accent-dl-spirit w-3.5 h-3.5 cursor-pointer"
            />
            <Gamepad2 className="w-3 h-3 text-dl-spirit shrink-0" />
            <span>{tx('Discordに利用中と表示', 'Show on Discord')}</span>
          </label>
          <label
            title={tx(
              'ゲーム内で開いた試合の番号と取得用の鍵を Deadlock API に送り、まだ収録されていない試合も見られるようにします。Steam アカウントの情報は送りません。',
              'Sends the number and download key of matches you open in the game to the Deadlock API, so matches it has not saved yet can be loaded. No Steam account details are sent.'
            )}
            className="inline-flex items-center gap-1.5 text-slate-200 cursor-pointer select-none whitespace-nowrap"
          >
            <input
              id="toggle-desktop-match-salts"
              type="checkbox"
              checked={matchSaltsChoice === true}
              onChange={(e) => onToggleMatchSalts(e.target.checked)}
              className="accent-dl-spirit w-3.5 h-3.5 cursor-pointer"
            />
            <Upload className="w-3 h-3 text-dl-spirit shrink-0" />
            <span>{tx('ゲームで開いた試合をAPIに登録', 'Register matches opened in game')}</span>
          </label>
        </div>
      </div>
    </section>
  );
};
