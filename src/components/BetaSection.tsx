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
function OverlayPicture({ className }: { className: string }) {
  const { tx, isEn } = useI18n();
  return (
    <img
      src={`/assets/overlay-${isEn ? 'en' : 'ja'}.webp`}
      width={1300}
      height={1060}
      loading="lazy"
      alt={tx(
        '試合の画面に重ねたオーバーレイ。敵6人に合わせて、おすすめのカウンターが並んでいる',
        'The overlay on top of a match, listing suggested counters for the six enemies'
      )}
      className={className}
    />
  );
}

/** `key` names the picture. Each one shows what the app itself drew for that situation. */
const OVERLAY_FEATURES = [
  {
    key: 'next',
    ja: '敵6人に合わせて、次に買うものを表示',
    en: 'What to buy next against this team',
    bodyJa: '敵6人を画面から自動で読み取り、試合の時間帯に合う対策を3つまで出します。',
    bodyEn: 'It reads the six enemies from your screen and lists up to three counter items for the current stage of the match.',
  },
  {
    key: 'streak',
    ja: '連続キル中の敵への対策を優先',
    en: 'Enemies on a kill streak come first',
    bodyJa: '勢いに乗っている敵を見つけると、その敵に効くアイテムを上に出します。',
    bodyEn: 'When an enemy is on a kill streak, the items that work against them move up the list.',
  },
  {
    key: 'lane',
    ja: '対面の2人を自動で見分ける',
    en: 'Spots your two lane opponents',
    bodyJa: '画面上部の並びから対面を判定して、印を付けます。レーンを替わった時は、色のボタンで切り替えられます。',
    bodyEn: 'It works out your lane from the top bar and marks both opponents. If you swap lanes, pick the lane color.',
  },
  {
    key: 'swap',
    ja: '枠が満杯なら、入れ替え候補を提案',
    en: 'Suggests a swap when your slots are full',
    bodyJa: '手放す候補と、代わりに買う対策アイテムを1組だけ出します。替える価値がない時は出しません。',
    bodyEn: 'It shows one item to give up and the counter to buy instead, and nothing when no swap is worth it.',
  },
  {
    key: 'bought',
    ja: '買ったアイテムは自動で消える',
    en: 'Items you buy drop off the list',
    bodyJa: '自分のアイテム枠を読み取り、買ったものを候補から外して、次の候補に進みます。',
    bodyEn: 'It reads your own item slots, removes what you bought and moves on to the next suggestion.',
  },
  {
    key: 'tab',
    ja: 'TABを開くだけで敵のビルドを反映',
    en: 'Open TAB to factor in enemy builds',
    bodyJa: 'スコアボードから敵のビルドの傾向を読み取り、候補を選び直します。',
    bodyEn: 'It reads which way each enemy is building from the scoreboard and updates the suggestions.',
  },
] as const;

function FeaturePicture({ feature, className }: { feature: (typeof OVERLAY_FEATURES)[number]; className: string }) {
  const { tx, isEn } = useI18n();
  return (
    <img
      src={`/assets/overlay-${feature.key}-${isEn ? 'en' : 'ja'}.webp`}
      width={1200}
      height={750}
      loading="lazy"
      alt={tx(`オーバーレイの画面例：${feature.ja}`, `Overlay example: ${feature.en}`)}
      className={className}
    />
  );
}

/** Every feature with its picture: swiped sideways on phones, a grid on wider screens. */
function FeatureCards({ className = '' }: { className?: string }) {
  const { tx } = useI18n();
  return (
    <ul className={`flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0 ${className}`}>
      {OVERLAY_FEATURES.map((feature) => (
        <li key={feature.key} className="w-[86%] shrink-0 snap-start sm:w-auto rounded-xl overflow-hidden border border-dl-border bg-dl-bg">
          <FeaturePicture feature={feature} className="block w-full h-auto" />
          <div className="p-3 space-y-1">
            <p className="text-sm font-bold text-white leading-snug">{tx(feature.ja, feature.en)}</p>
            <p className="text-[13px] text-slate-300 leading-relaxed">{tx(feature.bodyJa, feature.bodyEn)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const FEATURE_TURN_MS = 5000;

const PROMO_FOLDED_KEY = 'dlaz_overlay_promo_folded_v1';

/** Promotes the overlay near the top of the home page. Closing it leaves one line, so the beta stays findable. */
export function BetaTopBar({ href, onOpen }: { href: string; onOpen: () => void }) {
  const { tx } = useI18n();
  const beta = usePublicBeta();
  const [folded, setFolded] = useState(() => {
    try { return window.localStorage.getItem(PROMO_FOLDED_KEY) === '1'; } catch { return false; }
  });
  const [active, setActive] = useState(0);
  // Moves through the features by itself until the visitor picks one
  const [isPicked, setIsPicked] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const [isHeld, setIsHeld] = useState(false);
  const isTurning = beta !== null && !folded && !isPicked && !isHeld;
  useEffect(() => {
    if (!isTurning) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % OVERLAY_FEATURES.length), FEATURE_TURN_MS);
    return () => window.clearInterval(timer);
  }, [isTurning]);
  if (!beta) return null;
  const upcoming = (active + 1) % OVERLAY_FEATURES.length;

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
            '画面を読み取って、いま必要なことだけを試合中に教えます。',
            'It reads your screen and tells you what matters right now, during the match.'
          )}
        </p>
        <FeatureCards className="sm:hidden" />
        <div
          className="hidden sm:block space-y-2.5"
          onMouseEnter={() => setIsHeld(true)}
          onMouseLeave={() => setIsHeld(false)}
          onFocus={() => setIsHeld(true)}
          onBlur={() => setIsHeld(false)}
        >
          <ul className="grid grid-cols-1 lg:grid-cols-2 gap-1.5">
            {OVERLAY_FEATURES.map((feature, i) => (
              <li key={feature.key}>
                <button
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => { setActive(i); setIsPicked(true); }}
                  className={`w-full h-full px-3 py-2 rounded-lg border text-left text-[13px] font-semibold leading-snug transition cursor-pointer ${
                    i === active
                      ? 'border-dl-spirit bg-dl-spirit/15 text-white'
                      : 'border-dl-border bg-dl-bg/60 text-slate-300 hover:text-white hover:border-dl-spirit/60'
                  }`}
                >
                  {tx(feature.ja, feature.en)}
                </button>
              </li>
            ))}
          </ul>
          <p className="min-h-[2.75rem] text-sm text-slate-300 leading-relaxed">
            {tx(OVERLAY_FEATURES[active].bodyJa, OVERLAY_FEATURES[active].bodyEn)}
          </p>
        </div>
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
          <span className="basis-full text-xs text-slate-300">
            {tx(
              '正式版（v1.3.0）は Microsoft Store の審査に提出済みです。公開までは、β版で先に使えます。',
              'The official version (v1.3.0) has been submitted to Microsoft Store. Until it is out, you can use the overlay in the beta.'
            )}
          </span>
        </div>
      </div>
      <div className="hidden sm:block relative w-[46%] shrink-0 aspect-[8/5] self-center">
        {OVERLAY_FEATURES.map((feature, i) =>
          // The next picture loads ahead of time, so the change does not flash
          i === active || i === upcoming ? (
            <div key={feature.key} aria-hidden={i !== active} className={`absolute inset-0 transition-opacity duration-300 ${i === active ? 'opacity-100' : 'opacity-0'}`}>
              <FeaturePicture feature={feature} className="block w-full h-full object-cover" />
            </div>
          ) : null
        )}
      </div>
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
      className="below-header px-5 sm:px-8 py-6 sm:py-7 border-b border-dl-border space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
        <div className="space-y-3 max-w-3xl">
          <h3 id="beta-heading" className="flex items-center gap-2 text-lg sm:text-xl font-bold text-white leading-snug">
            <FlaskConical className="w-5 h-5 text-dl-spirit shrink-0" />
            {tx('試合中オーバーレイ、新登場！（β版）', 'New: the in-game overlay (beta)')}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            {tx(
              '敵6人を画面から読み取り、相性と、次に買うカウンターアイテムを試合中に表示します。オーバーレイ入りの正式版 v1.3.0 は Microsoft Store の審査に提出済みで、まだ公開されていません。公開までは、この試験用のβ版で先に使えます。不具合が残っていることがあるので、安定した版を使いたい方は下の正式版をどうぞ。',
              'It reads the six enemies from your screen, then shows matchups and which counter items to buy next, during the match. The official version with the overlay, v1.3.0, has been submitted to Microsoft Store and is not out yet. Until then, you can use the overlay in this test build. Expect some bugs. If you want the stable version, use the official download below.'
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

      <div className="space-y-3">
        <h4 className="text-base font-bold text-white">{tx('オーバーレイでできること', 'What the overlay does')}</h4>
        <FeatureCards />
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
