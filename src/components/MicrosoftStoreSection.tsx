import React from 'react';
import { ExternalLink, ShieldCheck, ShoppingBag } from 'lucide-react';
import { useI18n } from '../i18n';

const MS_STORE_URL = 'https://apps.microsoft.com/detail/9NTXWBSKW220';
/** The app as it is listed in the Store, which differs from the site's own name. */
const MS_STORE_APP_NAME = 'DLAZ - Match Analyzer for Deadlock';

/** Opens the Store page. In production the click is counted by the Worker, which then redirects. */
export const MicrosoftStoreButton: React.FC<{ id: string; className: string }> = ({ id, className }) => {
  const { tx, lang } = useI18n();
  return (
    <a
      id={id}
      href={import.meta.env.PROD ? `/api/download/desktop?channel=ms_store&lang=${lang}` : MS_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      <ShoppingBag className="w-4 h-4 shrink-0" />
      <span>{tx('Microsoft Storeから入手', 'Get it from Microsoft Store')}</span>
      <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
    </a>
  );
};

/** Browser only: people already in the desktop app have no use for it. */
export const MicrosoftStoreSection: React.FC = () => {
  const { tx } = useI18n();
  return (
    <section
      id="microsoft-store"
      aria-labelledby="microsoft-store-heading"
      className="below-header px-5 sm:px-8 py-6 border-b border-dl-border bg-gradient-to-r from-sky-500/12 via-dl-panel to-dl-panel flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="space-y-2 max-w-3xl">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/45 text-[11px] font-bold text-sky-200">
          <ShieldCheck className="w-3.5 h-3.5" />
          {tx('Microsoft の審査を通過', 'Passed Microsoft certification')}
        </span>
        <h3 id="microsoft-store-heading" className="text-lg sm:text-xl font-bold text-white leading-snug">
          {tx('Windowsアプリ版を Microsoft Store で公開しました', 'The Windows app is now on Microsoft Store')}
        </h3>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {tx(
            `無料です。Store から入れると、下の .exe 版で出ることがある「PCが保護されました」の警告なしで使えます。Store での名前は「${MS_STORE_APP_NAME}」です。`,
            `Free. Installing from the Store avoids the "Windows protected your PC" warning that the .exe below can show. It is listed there as "${MS_STORE_APP_NAME}".`
          )}
        </p>
        <p className="text-[11.5px] text-slate-400 leading-relaxed">
          {tx(
            '今 Store で配信しているのは v1.2.0 で、試合中オーバーレイはまだ入っていません。オーバーレイ入りの v1.3.0 は、審査に提出済みです。すでに .exe 版を使っている方は、入れ直さなくて大丈夫です。',
            'The Store currently offers v1.2.0, which does not include the in-game overlay yet. Version 1.3.0, which adds the overlay, has been submitted for review. If you already use the .exe version, there is no need to reinstall.'
          )}
        </p>
      </div>
      <MicrosoftStoreButton
        id="btn-microsoft-store"
        className="shrink-0 px-5 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-black font-bold text-sm transition inline-flex items-center justify-center gap-2 whitespace-nowrap"
      />
    </section>
  );
};
