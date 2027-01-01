import React, { useEffect, useRef } from 'react';
import { useI18n } from '../i18n';
import type { UpdateDownloadProgress } from '../utils/desktopBridge';
import type { DesktopUpdateInfo } from '../utils/desktopUpdate';
import type { DesktopUpdateStatus } from './DesktopControlBar';

interface UpdatePromptModalProps {
  appVersion: string;
  update: DesktopUpdateInfo;
  status: DesktopUpdateStatus;
  progress: UpdateDownloadProgress | null;
  error: string | null;
  onInstall: () => void;
  onLater: () => void;
}

/** Asks whether to install a new version, then stays up with the progress until the app closes. */
export const UpdatePromptModal: React.FC<UpdatePromptModalProps> = ({
  appVersion,
  update,
  status,
  progress,
  error,
  onInstall,
  onLater,
}) => {
  const { tx } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const installRef = useRef<HTMLButtonElement>(null);
  const isBusy = status === 'downloading' || status === 'installing';
  const sizeMb = update.assetSize > 0 ? `${(update.assetSize / (1024 * 1024)).toFixed(1)} MB` : '';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    installRef.current?.focus();
  }, []);

  return (
    <dialog
      id="update-prompt-modal"
      ref={dialogRef}
      aria-labelledby="update-prompt-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!isBusy) onLater();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-dl-amber/60 bg-dl-panel p-5 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <h2 id="update-prompt-title" className="text-base font-bold text-white">
        {isBusy
          ? tx('更新しています', 'Updating')
          : tx('新しい版があります。更新しますか？', 'A new version is ready. Update now?')}
      </h2>
      <p className="mt-2 text-sm font-bold text-dl-amber">
        v{appVersion} → v{update.latestVersion}
        {sizeMb && <span className="ml-2 text-xs font-normal text-slate-400">{sizeMb}</span>}
      </p>
      <p className="mt-2 text-xs text-slate-300">
        {tx(
          'アプリが一度閉じて、新しい版で開き直します。設定はそのまま残ります。',
          'The app closes, then reopens on the new version. Your settings are kept.'
        )}
      </p>
      <a
        href={update.releaseUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-block text-xs text-dl-spirit underline"
      >
        {tx('変更内容を見る', 'See what changed')}
      </a>

      {isBusy && (
        <div className="mt-3" role="status">
          <p className="text-xs text-slate-200">
            {status === 'installing'
              ? tx('まもなくアプリが閉じます...', 'The app will close shortly...')
              : tx(`ダウンロード中... ${progress?.percent ?? 0}%`, `Downloading... ${progress?.percent ?? 0}%`)}
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-dl-card">
            <div
              className="h-full bg-dl-amber transition-all"
              style={{ width: `${Math.min(100, Math.max(4, progress?.percent ?? 4))}%` }}
            />
          </div>
        </div>
      )}
      {!isBusy && error && (
        <p className="mt-3 text-xs text-dl-danger" role="alert">
          {tx(`更新できませんでした（${error}）`, `The update failed (${error})`)}
        </p>
      )}

      {!isBusy && (
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            id="btn-update-later"
            type="button"
            onClick={onLater}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-dl-card border border-dl-border text-slate-200 hover:text-white cursor-pointer"
          >
            {tx('あとで', 'Later')}
          </button>
          <button
            id="btn-update-now"
            type="button"
            ref={installRef}
            onClick={onInstall}
            className="px-3 py-2 rounded-lg text-xs font-bold bg-dl-amber text-black hover:bg-dl-amberLight cursor-pointer"
          >
            {error ? tx('もう一度更新する', 'Try again') : tx('更新する', 'Update')}
          </button>
        </div>
      )}
    </dialog>
  );
};
