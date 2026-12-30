import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Download, FlaskConical } from 'lucide-react';
import { useI18n } from '../i18n';
import { trackEvent } from '../utils/analytics';
import { isTauriDesktop } from '../utils/desktopBridge';

export interface PublicBeta {
  version: string;
  file: string;
  size: number;
  released: string;
}

let request: Promise<PublicBeta | null> | null = null;

/** The beta on offer. Always null in the desktop app: the copy under Microsoft Store review must not point to it. */
export function usePublicBeta(): PublicBeta | null {
  const [beta, setBeta] = useState<PublicBeta | null>(null);
  useEffect(() => {
    if (isTauriDesktop()) return;
    let current = true;
    request ??= fetch('/api/beta')
      .then(async (res) => (res.ok ? ((await res.json()) as { beta: PublicBeta | null }).beta : null))
      .catch(() => null);
    void request.then((next) => { if (current) setBeta(next); });
    return () => { current = false; };
  }, []);
  return beta;
}

function externalReferrer(): string {
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    return host === window.location.hostname.replace(/^www\./, '') ? '' : host;
  } catch {
    return '';
  }
}

export function BetaSection({ beta }: { beta: PublicBeta }) {
  const { tx, lang } = useI18n();
  const ref = useRef<HTMLElement>(null);

  // The section appears after the page has loaded, so the browser cannot jump to #beta on its own
  useEffect(() => {
    if (window.location.hash === '#beta') ref.current?.scrollIntoView({ block: 'start' });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      trackEvent('beta_view', lang);
      observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
    // Once per visit to the page, whatever the language is switched to later
  }, []);

  const params = new URLSearchParams({ lang });
  const from = externalReferrer();
  if (from) params.set('r', from);
  const details = [
    `v${beta.version}`,
    beta.size > 0 ? `${(beta.size / (1024 * 1024)).toFixed(1)} MB` : '',
    beta.released ? tx(`${beta.released} 公開`, `Released ${beta.released}`) : '',
  ].filter(Boolean).join(' · ');

  return (
    <section
      id="beta"
      ref={ref}
      aria-labelledby="beta-heading"
      className="px-5 sm:px-8 py-6 sm:py-7 border-b border-dl-border space-y-5 scroll-mt-32"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
        <div className="space-y-3 max-w-3xl">
          <h3 id="beta-heading" className="flex items-center gap-2 text-lg sm:text-xl font-bold text-white leading-snug">
            <FlaskConical className="w-5 h-5 text-dl-spirit shrink-0" />
            {tx('次のバージョンを先に試す（β版）', 'Try the next version early (beta)')}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            {tx(
              '正式版の前の、試験用の Windows アプリです。試合中に敵との相性とおすすめのカウンターを出すオーバーレイを試せます。不具合が残っていることがあるので、安定した版を使いたい方は上の正式版をどうぞ。',
              'This is a test build of the Windows app, released before the official version. It adds an in-game overlay with matchups and suggested counters. Expect some bugs. If you want the stable version, use the official download above.'
            )}
          </p>
          <ul className="text-[13px] text-slate-300 leading-relaxed list-disc pl-5 space-y-1">
            <li>
              {tx(
                '署名がないため、ダウンロード時や初回の起動時に警告が出ます。Windows の警告は「詳細情報」→「実行」で進めます。',
                'The app is not code signed, so you will see a warning when you download it or first run it. In the Windows warning, choose "More info", then "Run anyway".'
              )}
            </li>
            <li>
              {tx(
                'オーバーレイは、ゲームの画面設定を「ボーダーレスウィンドウ」にすると使えます。1920×1080 以外の画面では、まだ十分に試せていません。',
                'The overlay needs the game to run in borderless window mode. Screens other than 1920×1080 are not well tested yet.'
              )}
            </li>
            <li>
              {tx(
                '新しいβ版が出ても、アプリには通知されません。このページから入れ直してください。',
                'The app does not tell you about newer betas. Come back to this page to get them.'
              )}
            </li>
          </ul>
        </div>

        <div className="shrink-0 space-y-2 lg:text-center">
          <a
            id="btn-download-beta"
            href={`/api/download/beta?${params.toString()}`}
            rel="nofollow"
            className="w-full sm:w-auto px-5 py-3 rounded-xl border border-dl-spirit bg-dl-spirit/15 hover:bg-dl-spirit hover:text-black text-dl-spirit font-bold text-sm transition inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            {tx('β版をダウンロード (.exe)', 'Download the beta (.exe)')}
          </a>
          <p className="text-xs text-slate-400">{details}</p>
          <p className="text-xs text-slate-400">{tx('Windows 10 / 11（64-bit）', 'Windows 10 / 11 (64-bit)')}</p>
        </div>
      </div>

      <BetaFeedbackForm version={beta.version} />
    </section>
  );
}

const FIELD = 'w-full px-3 py-2 rounded-lg bg-dl-bg border border-dl-border text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-dl-spirit';

function BetaFeedbackForm({ version: latest }: { version: string }) {
  const { tx, lang } = useI18n();
  const [kind, setKind] = useState<'bug' | 'idea' | 'impression'>('bug');
  const [version, setVersion] = useState(latest);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<'' | 'rate' | 'failed'>('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      const res = await fetch('/api/beta-feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, version, message, contact, lang, website }),
      });
      if (!res.ok) {
        setError(res.status === 429 ? 'rate' : 'failed');
        setState('idle');
        return;
      }
      setMessage('');
      setState('sent');
    } catch {
      setError('failed');
      setState('idle');
    }
  };

  const kinds = [
    ['bug', tx('不具合', 'Bug')],
    ['idea', tx('要望', 'Request')],
    ['impression', tx('感想', 'Impression')],
  ] as const;

  return (
    <details className="rounded-xl bg-dl-bg/75 border border-dl-border">
      <summary className="px-4 py-3 text-sm font-semibold text-white cursor-pointer">
        {tx('β版の不具合・感想を送る', 'Send feedback on the beta')}
      </summary>
      {state === 'sent' ? (
        <div role="status" className="px-4 pb-4 space-y-3">
          <p className="text-sm text-slate-200">{tx('届きました。ありがとうございます。', 'Received. Thank you.')}</p>
          <button type="button" onClick={() => setState('idle')} className="px-3 py-1.5 rounded-lg border border-dl-border text-xs cursor-pointer">
            {tx('もう1件送る', 'Send another')}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="px-4 pb-4 space-y-3">
          <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-200">
            <legend className="sr-only">{tx('種類', 'Type')}</legend>
            {kinds.map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="beta-feedback-kind" checked={kind === key} onChange={() => setKind(key)} className="accent-dl-spirit" />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="block space-y-1">
            <span className="text-xs text-slate-300">{tx('内容', 'Message')}</span>
            <textarea
              required
              rows={4}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                kind === 'bug'
                  ? tx('例：試合が始まってもオーバーレイが出ない。画面は 2560×1440。', 'Example: the overlay does not appear when a match starts. My screen is 2560×1440.')
                  : ''
              }
              className={`${FIELD} resize-y`}
            />
          </label>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">{tx('使った版', 'Version used')}</span>
              <input type="text" maxLength={20} value={version} onChange={(e) => setVersion(e.target.value)} className={FIELD} />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs text-slate-300">{tx('連絡先（任意・返信がほしい場合）', 'Contact (optional, if you want a reply)')}</span>
              <input type="text" maxLength={80} value={contact} onChange={(e) => setContact(e.target.value)} placeholder={tx('Discord 名など', 'Discord name, for example')} className={FIELD} />
            </label>
          </div>
          {/* Hidden from people; bots fill it in */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">{tx('書いた内容は開発者だけが読みます。', 'Only the developer reads what you write.')}</p>
            <button type="submit" disabled={state === 'sending'} className="px-4 py-2 rounded-lg bg-dl-spirit text-black text-sm font-bold cursor-pointer disabled:opacity-50">
              {state === 'sending' ? tx('送信中…', 'Sending…') : tx('送る', 'Send')}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-dl-danger">
              {error === 'rate'
                ? tx('続けて送れるのは1時間に5件までです。時間をおいて送ってください。', 'You can send up to 5 messages an hour. Please try again later.')
                : tx('送れませんでした。少し待ってからもう一度送ってください。', 'Could not send. Please wait a moment and try again.')}
            </p>
          )}
        </form>
      )}
    </details>
  );
}
