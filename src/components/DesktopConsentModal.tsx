import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2, Upload } from 'lucide-react';
import { SUPPORTED_LANGUAGES, useI18n } from '../i18n';
import {
  isConsentComplete,
  type DesktopConsentAnswers,
  type DesktopConsentId,
} from '../utils/desktopConsent';

interface DesktopConsentModalProps {
  /** Questions without an answer yet. Must not be empty. */
  asked: DesktopConsentId[];
  onAnswer: (id: DesktopConsentId, agreed: boolean) => void;
  /** Called after confirming, and when closed without an answer. Closing alone answers nothing. */
  onClose: () => void;
}

export const DesktopConsentModal: React.FC<DesktopConsentModalProps> = ({
  asked,
  onAnswer,
  onClose,
}) => {
  const { lang, setLang, tx } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<DesktopConsentAnswers>({ discord: null, matchSalts: null });
  const canConfirm = isConsentComplete(asked, draft);

  // The native modal dialog keeps the keyboard inside and the page behind it inactive
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const questions = {
    discord: {
      icon: Gamepad2,
      title: tx('Discordに「DLAZを利用中」と表示しますか？', 'Show that you are using DLAZ on Discord?'),
      body: tx(
        'アプリの利用中であることと起動時刻をDiscordへ伝えます。ほかのDiscord利用者に見えることがあります。試合データやSteamの情報は伝えません。',
        'This tells Discord that the app is in use and when it was started. Other Discord users may see it. No match data or Steam details are shared.'
      ),
      no: tx('表示しない', 'Do not show'),
      yes: tx('表示する', 'Show'),
    },
    matchSalts: {
      icon: Upload,
      title: tx(
        'ゲーム内で開いた試合を Deadlock API に登録しますか？',
        'Register matches you open in the game with the Deadlock API?'
      ),
      body: tx(
        'まだ収録されていない試合も見られるようになります。Steam が PC に残すファイルから試合の番号・サーバー番号・取得用の鍵を読み、外部の Deadlock API に送ります。Steam アカウントの情報は付けません。',
        'This lets you load matches the API has not saved yet. The app reads the match number, server number, and download key from files Steam keeps on your PC and sends them to the Deadlock API, an outside service. No Steam account details are attached.'
      ),
      no: tx('登録しない', 'Do not register'),
      yes: tx('登録する', 'Register'),
    },
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    for (const id of asked) onAnswer(id, draft[id] === true);
    onClose();
  };

  return (
    <dialog
      id="desktop-consent-modal"
      ref={dialogRef}
      aria-labelledby="desktop-consent-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-dl-border bg-dl-panel text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <div className="px-5 pt-4 pb-3 border-b border-dl-border bg-dl-card/60 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 id="desktop-consent-title" className="text-base font-bold text-white">
            {tx('はじめに確認させてください', 'Before you start')}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            {tx(
              '同意するまで、ここに書いた情報は送りません。どれを選んでも、ほかの機能は使えます。',
              'Nothing described here is sent unless you agree. Everything else works whichever you choose.'
            )}
          </p>
        </div>
        {/* The page's own language switch cannot be reached while this is open */}
        <div className="flex items-center gap-1 shrink-0">
          {SUPPORTED_LANGUAGES.map((opt) => (
            <button
              key={opt.code}
              type="button"
              lang={opt.code}
              aria-pressed={lang === opt.code}
              onClick={() => setLang(opt.code)}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                lang === opt.code ? 'bg-dl-border text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 divide-y divide-dl-border">
        {asked.map((id) => {
          const q = questions[id];
          const Icon = q.icon;
          return (
            <fieldset key={id} id={`desktop-consent-${id}`} className="py-4 min-w-0">
              <legend className="sr-only">{q.title}</legend>
              <div className="flex items-start gap-2.5">
                <Icon className="w-4 h-4 text-dl-spirit shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p aria-hidden="true" className="text-sm font-semibold text-slate-100">
                    {q.title}
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">{q.body}</p>
                  <div className="grid grid-cols-2 gap-2 pt-1.5">
                    {[false, true].map((value) => (
                      <label
                        key={String(value)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                          draft[id] === value
                            ? 'border-dl-spirit bg-dl-spirit/15 text-white'
                            : 'border-dl-border bg-dl-card text-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`desktop-consent-${id}`}
                          checked={draft[id] === value}
                          onChange={() => setDraft((prev) => ({ ...prev, [id]: value }))}
                          className="accent-dl-spirit w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>{value ? q.yes : q.no}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="px-5 py-3.5 border-t border-dl-border bg-dl-card/60 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-slate-400 leading-relaxed flex-1 basis-56">
          {tx(
            'あとから、アプリ上部のチェックでいつでも変えられます。「あとで決める」を押すと何も送らず、次の起動時にもう一度確認します。',
            'You can change these at any time with the checkboxes at the top of the app. "Decide later" sends nothing and asks again next time you start the app.'
          )}
        </p>
        <div className="flex items-center gap-2 ml-auto">
          <button
            id="btn-desktop-consent-later"
            type="button"
            onClick={onClose}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer whitespace-nowrap"
          >
            {tx('あとで決める', 'Decide later')}
          </button>
          <button
            id="btn-desktop-consent-confirm"
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="px-5 py-2 rounded-lg bg-dl-spirit text-black text-xs font-bold hover:brightness-110 transition cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {tx('決定', 'Confirm')}
          </button>
        </div>
      </div>
    </dialog>
  );
};
