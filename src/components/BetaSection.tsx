import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Download, FlaskConical, X } from 'lucide-react';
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

/** What the overlay looks like over a match. The windows are drawn from the app itself, placed on a game screenshot. */
function OverlayPicture({ small = false, className }: { small?: boolean; className: string }) {
  const { tx, isEn } = useI18n();
  return (
    <img
      src={`/assets/overlay-${small ? 'mini-' : ''}${isEn ? 'en' : 'ja'}.webp`}
      width={small ? 1200 : 1300}
      height={small ? 600 : 1060}
      alt={tx(
        '試合の画面に重ねたオーバーレイ。敵6人に合わせて、おすすめのカウンターが並んでいる',
        'The overlay on top of a match, listing suggested counters for the six enemies'
      )}
      className={className}
    />
  );
}

const PROMO_FOLDED_KEY = 'dlaz_overlay_promo_folded_v1';

/** Promotes the overlay near the top of the home page. Closing it leaves one line, so the beta stays findable. */
export function BetaTopBar({ href, onOpen }: { href: string; onOpen: () => void }) {
  const { tx } = useI18n();
  const beta = usePublicBeta();
  const [folded, setFolded] = useState(() => {
    try { return window.localStorage.getItem(PROMO_FOLDED_KEY) === '1'; } catch { return false; }
  });
  if (!beta) return null;

  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onOpen();
  };
  const fold = () => {
    setFolded(true);
    try { window.localStorage.setItem(PROMO_FOLDED_KEY, '1'); } catch { /* folds for this visit only */ }
  };

  if (folded) {
    return (
      <a
        id="home-beta-bar"
        href={href}
        onClick={open}
        className="flex items-center justify-between gap-3 rounded-xl border border-dl-spirit/50 bg-dl-spirit/10 hover:bg-dl-spirit/20 px-3.5 sm:px-4 py-2.5 text-sm transition"
      >
        <span className="font-bold text-white">{tx('試合中オーバーレイ（β版）', 'In-game overlay (beta)')}</span>
        <span className="font-semibold text-dl-spirit whitespace-nowrap">{tx('試してみる', 'Try it')}</span>
      </a>
    );
  }

  return (
    <section
      id="home-beta-promo"
      aria-labelledby="home-beta-promo-heading"
      className="relative overflow-hidden rounded-2xl border border-dl-spirit/50 bg-dl-panel sm:flex sm:items-stretch"
    >
      <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-3">
        <h2 id="home-beta-promo-heading" className="pr-10 sm:pr-0 text-xl sm:text-2xl font-bold text-white leading-snug">
          {tx('試合中オーバーレイ、新登場！', 'New: the in-game overlay')}
        </h2>
        <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
          {tx(
            '敵6人を画面から読み取り、次に買うカウンターアイテムを試合中に表示します。',
            'It reads the six enemies from your screen and shows which counter items to buy next, during the match.'
          )}
        </p>
        <ul className="list-disc pl-5 text-sm text-slate-300 space-y-1">
          <li>{tx('買ったアイテムは、候補から自動で消える', 'Items you buy drop off the list automatically')}</li>
          <li>{tx('自分のヒーローと敵の相性も分かる', 'See how your hero matches up with each enemy')}</li>
        </ul>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          <a
            id="home-beta-bar"
            href={href}
            onClick={open}
            className="px-5 py-2.5 rounded-xl bg-dl-spirit hover:brightness-110 text-black font-bold text-sm transition whitespace-nowrap"
          >
            {tx('無料のβ版を試す', 'Try the free beta')}
          </a>
          <span className="text-xs text-slate-400">
            {tx('Windows 用・Valve 非公式の個人開発ツール', 'For Windows. Unofficial, not made or endorsed by Valve')}
          </span>
        </div>
      </div>
      <OverlayPicture small className="block w-full h-auto sm:w-[46%] sm:max-h-72 object-cover" />
      <button
        type="button"
        onClick={fold}
        aria-label={tx('この案内を小さくする', 'Shrink this notice')}
        className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-dl-bg/85 border border-dl-border text-slate-200 hover:text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </section>
  );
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
            {tx('試合中オーバーレイ、新登場！（β版）', 'New: the in-game overlay (beta)')}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            {tx(
              '敵6人を画面から読み取り、相性と、次に買うカウンターアイテムを試合中に表示します。オーバーレイはまだ正式版にはなく、試験用のβ版だけで使えます。不具合が残っていることがあるので、安定した版を使いたい方は下の正式版をどうぞ。',
              'It reads the six enemies from your screen, then shows matchups and which counter items to buy next, during the match. The overlay is only in this test build, not in the official version yet. Expect some bugs. If you want the stable version, use the official download below.'
            )}
          </p>
          <p className="text-[13px] text-slate-400 leading-relaxed">
            {tx(
              '画面の画像を読み取る方式で、ゲームのメモリは読みません。Valve とは関係のない、非公式の個人開発ツールです。',
              'It works from screen images and does not read game memory. This is an unofficial tool, not made or endorsed by Valve.'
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
          <OverlayPicture className="block w-full lg:w-80 h-auto rounded-xl border border-dl-border" />
          <p className="text-xs text-slate-400">{tx('試合の画面に重ねた例', 'Example over a match')}</p>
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
