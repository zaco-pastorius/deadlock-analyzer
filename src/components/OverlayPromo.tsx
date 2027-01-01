import { useEffect, useState, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import { MicrosoftStoreButton } from './MicrosoftStoreSection';
import { useI18n } from '../i18n';
import { isTauriDesktop } from '../utils/desktopBridge';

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

/** Promotes the overlay near the top of the home page, in the browser only. Closing it leaves one line. */
export function OverlayPromo({ href, onOpen }: { href: string; onOpen: () => void }) {
  const { tx } = useI18n();
  const isShown = !isTauriDesktop();
  const [folded, setFolded] = useState(() => {
    try { return window.localStorage.getItem(PROMO_FOLDED_KEY) === '1'; } catch { return false; }
  });
  const [active, setActive] = useState(0);
  // Moves through the features by itself until the visitor picks one
  const [isPicked, setIsPicked] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const [isHeld, setIsHeld] = useState(false);
  const isTurning = isShown && !folded && !isPicked && !isHeld;
  useEffect(() => {
    if (!isTurning) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % OVERLAY_FEATURES.length), FEATURE_TURN_MS);
    return () => window.clearInterval(timer);
  }, [isTurning]);
  if (!isShown) return null;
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
        id="home-overlay-link"
        href={href}
        onClick={open}
        className="flex items-center justify-between gap-3 rounded-xl border border-dl-spirit/50 bg-dl-spirit/10 hover:bg-dl-spirit/20 px-3.5 sm:px-4 py-2.5 text-sm transition"
      >
        <span className="font-bold text-white">{tx('試合中オーバーレイ', 'In-game overlay')}</span>
        <span className="font-semibold text-dl-spirit whitespace-nowrap">{tx('試してみる', 'Try it')}</span>
      </a>
    );
  }

  return (
    <section
      id="home-overlay-promo"
      aria-labelledby="home-overlay-promo-heading"
      className="relative overflow-hidden rounded-2xl border border-dl-spirit/50 bg-dl-panel sm:flex sm:items-stretch"
    >
      <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-3">
        <h2 id="home-overlay-promo-heading" className="pr-10 sm:pr-0 text-xl sm:text-2xl font-bold text-white leading-snug">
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
          <MicrosoftStoreButton
            id="btn-microsoft-store-overlay"
            className="px-5 py-2.5 rounded-xl bg-dl-spirit hover:brightness-110 text-black font-bold text-sm transition inline-flex items-center gap-2 whitespace-nowrap"
          />
          <a
            id="home-overlay-link"
            href={href}
            onClick={open}
            className="text-sm font-semibold text-dl-spirit hover:underline whitespace-nowrap"
          >
            {tx('常に最新の版を使う（.exe・β版）', 'Always the newest version (.exe, beta)')}
          </a>
          <span className="text-xs text-slate-400">
            {tx('Windows 用・Valve 非公式の個人開発ツール', 'For Windows. Unofficial, not made or endorsed by Valve')}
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

/** What the overlay does, on the guide page. */
export function OverlayGuideSection() {
  const { tx } = useI18n();
  return (
    <section
      id="overlay"
      aria-labelledby="overlay-heading"
      className="below-header px-5 sm:px-8 py-6 sm:py-7 border-b border-dl-border space-y-4"
    >
      <h3 id="overlay-heading" className="text-lg sm:text-xl font-bold text-white leading-snug">
        {tx('試合中オーバーレイでできること', 'What the in-game overlay does')}
      </h3>
      <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
        {tx(
          'Microsoft Store 版と .exe 版のどちらでも使えます。ゲームの画面設定は「ボーダーレスウィンドウ」にしてください。1920×1080 以外の画面では、まだ十分に試せていません。',
          'It is in both the Microsoft Store version and the .exe version. Set the game to borderless window mode. Screens other than 1920×1080 are not well tested yet.'
        )}
      </p>
      <p className="text-[13px] text-slate-400 leading-relaxed max-w-3xl">
        {tx(
          '画面の画像を読み取る方式で、ゲームのメモリは読みません。Valve とは関係のない、非公式の個人開発ツールです。',
          'It works from screen images and does not read game memory. This is an unofficial tool, not made or endorsed by Valve.'
        )}
      </p>
      <FeatureCards />
    </section>
  );
}
