import React from 'react';
import { Bell, Monitor, Pin, RefreshCw, SearchCheck, UserCheck } from 'lucide-react';
import { DESKTOP_APP_VERSION, type DetectedSteamAccount } from '../utils/desktopBridge';
import { useI18n } from '../i18n';

interface DesktopControlBarProps {
  detectedAccounts: DetectedSteamAccount[];
  currentAccountId: string;
  isDetectingSteam: boolean;
  autoWatchEnabled: boolean;
  minimizeToTray: boolean;
  isCheckingLatest: boolean;
  lastWatchCheckLabel: string | null;
  onRedetectSteam: () => void;
  onSelectSteamAccount: (account: DetectedSteamAccount) => void;
  onToggleAutoWatch: (enabled: boolean) => void;
  onToggleMinimizeToTray: (enabled: boolean) => void;
  onCheckLatestNow: () => void;
  onTestNotification: () => void;
}

export const DesktopControlBar: React.FC<DesktopControlBarProps> = ({
  detectedAccounts,
  currentAccountId,
  isDetectingSteam,
  autoWatchEnabled,
  minimizeToTray,
  isCheckingLatest,
  lastWatchCheckLabel,
  onRedetectSteam,
  onSelectSteamAccount,
  onToggleAutoWatch,
  onToggleMinimizeToTray,
  onCheckLatestNow,
  onTestNotification,
}) => {
  const { tx } = useI18n();

  return (
    <section
      id="desktop-control-bar"
      className="rounded-xl border border-dl-spirit/40 bg-gradient-to-r from-dl-spirit/12 via-dl-panel to-dl-card/85 px-4 py-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-dl-spirit/20 border border-dl-spirit/45 text-[11px] font-bold text-dl-spirit whitespace-nowrap">
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            <span>{tx(`Windowsアプリモード v${DESKTOP_APP_VERSION}`, `Desktop Mode v${DESKTOP_APP_VERSION}`)}</span>
          </span>
          {lastWatchCheckLabel && (
            <span className="text-[11px] font-mono text-slate-400">
              {tx(`最終監視: ${lastWatchCheckLabel}`, `Last check: ${lastWatchCheckLabel}`)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
        </div>
      </div>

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

        {/* Resident & Auto-watch Toggles */}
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
        </div>
      </div>
    </section>
  );
};
