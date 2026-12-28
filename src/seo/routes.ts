export type AppPage = 'analyzer' | 'meta' | 'items' | 'macro' | 'guide';
export type SeoLang = 'ja' | 'en';

export interface RouteSeoMeta {
  page: AppPage;
  path: '/' | '/meta' | '/items' | '/macro' | '/guide';
  ja: {
    title: string;
    description: string;
    ogTitle: string;
    ogDescription: string;
    noscriptHeading: string;
    noscriptSummary: string;
  };
  en: {
    title: string;
    description: string;
    ogTitle: string;
    ogDescription: string;
    noscriptHeading: string;
    noscriptSummary: string;
  };
}

export const SITE_ORIGIN = 'https://dlaz.win';

export const ROUTE_SEO_MAP: Record<AppPage, RouteSeoMeta> = {
  analyzer: {
    page: 'analyzer',
    path: '/',
    ja: {
      title: 'Deadlock 戦績・試合後振り返りアナライザー | 無料診断ツール',
      description:
        'Deadlockの戦績を自動集計し、6指標診断・5軸レーダー・基本9枠+Flex3枠・全12人スコアボード・ヒーロー別通算傾向・AIコーチングプロンプトを生成する無料分析ツール。',
      ogTitle: 'Deadlock 戦績・試合後振り返りアナライザー | Deadlock Match Analyzer',
      ogDescription:
        'Deadlockの試合戦績を自動集計。6指標診断・基本9枠+Flex3枠・全12人スコアボード・共有カード画像・AIコーチング対応の無料ツール。',
      noscriptHeading: 'Deadlock 戦績・試合後振り返りアナライザー',
      noscriptSummary:
        'Deadlockの試合戦績を最新順で自動集計し、勝率・KDA・ソウル効率・オブジェクト関与・全12人スコアボード・ビルド購入順タイムライン・AIコーチング用プロンプト生成を行う無料ファンツールです。',
    },
    en: {
      title: 'Deadlock Match Analyzer & Post-Game Review | Free Stats Tool',
      description:
        'Free Deadlock match tracker and post-game analyzer with 5-axis radar, 9+3 Flex slot build timeline, 12-player scoreboard, career hero insights, and AI coaching prompts.',
      ogTitle: 'Deadlock Match Analyzer & Post-Game Review',
      ogDescription:
        '5-Axis Match Radar, 9+3 Flex Slot Build Tracker, 12-Player Scoreboard, Shareable Diagnosis Cards, and AI Coaching Prompts for Deadlock.',
      noscriptHeading: 'Deadlock Match Analyzer & Post-Game Review',
      noscriptSummary:
        'Analyze your Deadlock matches with automated KPI tracking, 12-player scoreboards, build timelines, career hero insights, and AI coaching prompts.',
    },
  },
  meta: {
    page: 'meta',
    path: '/meta',
    ja: {
      title: 'Deadlock ヒーローTier表・勝率＆統計メタ一覧 | Deadlock Match Analyzer',
      description:
        'Deadlockの全ヒーロー勝率・ピック率・ランク帯別Tier表（S〜D）とロール別統計メタを最新APIデータで一覧比較。現環境で強いキャラ・カウンター傾向が一目で分かります。',
      ogTitle: 'Deadlock ヒーローTier表・勝率＆統計メタ一覧',
      ogDescription:
        'ランク帯・ロール別に絞り込めるDeadlock最新ヒーローTier表＆勝率・ピック率統計メタ一覧。',
      noscriptHeading: 'Deadlock ヒーローTier表・勝率＆統計メタ一覧',
      noscriptSummary:
        'Deadlockの最新API統計データをもとに、全ヒーローの勝率・ピック率・ランク帯別Tier評価（S〜D）とロール別の強みを比較できるメタ分析ページです。',
    },
    en: {
      title: 'Deadlock Hero Tier List & Win Rate Meta Stats | Deadlock Match Analyzer',
      description:
        'Up-to-date Deadlock hero tier list (S to D), win rates, pick rates, and role benchmarks filtered by rank bracket using live community API statistics.',
      ogTitle: 'Deadlock Hero Tier List & Win Rate Meta Stats',
      ogDescription:
        'Filter Deadlock hero win rates, pick rates, and S-to-D tier rankings by rank bracket and role.',
      noscriptHeading: 'Deadlock Hero Tier List & Win Rate Meta Stats',
      noscriptSummary:
        'Explore live Deadlock hero win rates, pick rates, rank-bracket tiers, and role benchmarks.',
    },
  },
  items: {
    page: 'items',
    path: '/items',
    ja: {
      title: 'Deadlock 全アイテム解説・効果＆ビルド図鑑 | Deadlock Match Analyzer',
      description:
        'Deadlockの全アイテム（武器・バイタリティ・スピリット）を価格帯・用途タグ（回復阻害・CC・防御・アクティブ等）で検索できる日英対応アイテム解説＆ビルド図鑑。',
      ogTitle: 'Deadlock 全アイテム解説・効果＆ビルド図鑑',
      ogDescription:
        '武器・バイタリティ・スピリットの全アイテムを価格帯・用途タグ・買い時ガイド付きで検索できるDeadlockアイテム図鑑。',
      noscriptHeading: 'Deadlock 全アイテム解説・効果＆ビルド図鑑',
      noscriptSummary:
        'Deadlockの武器・バイタリティ・スピリット全アイテムの効果、価格帯、用途タグ、買い時・カウンター解説を一覧検索できる日英対応データベースです。',
    },
    en: {
      title: 'Deadlock Item Encyclopedia & Build Guide | Deadlock Match Analyzer',
      description:
        'Searchable Deadlock item encyclopedia covering Weapon, Vitality, and Spirit items by cost tier, purpose tags (anti-heal, CC, resist, active), and buy timing tips.',
      ogTitle: 'Deadlock Item Encyclopedia & Build Guide',
      ogDescription:
        'Browse all Deadlock Weapon, Vitality, and Spirit items with cost tiers, purpose tags, and practical build timing tips.',
      noscriptHeading: 'Deadlock Item Encyclopedia & Build Guide',
      noscriptSummary:
        'Complete searchable guide to Deadlock Weapon, Vitality, and Spirit items with cost tiers, counter tags, and timing advice.',
    },
  },
  macro: {
    page: 'macro',
    path: '/macro',
    ja: {
      title: 'Deadlock マクロ・4800スパイク＆時間軸ガイド | Deadlock Match Analyzer',
      description:
        'Deadlockの4800ソウル投資スパイク、Walker破壊とFlexスロット解放、橋バフ4種の効果、Midボス・裂け目・ソウル壺の攻略に加え、ラストヒットやパリィなどのミクロも解説する実践ガイド。',
      ogTitle: 'Deadlock マクロ・4800スパイク＆時間軸ガイド',
      ogDescription:
        '4800投資スパイク・Walker破壊・ソウル壺・MidボスなどDeadlockの勝敗を分ける時間軸マクロを徹底解説。',
      noscriptHeading: 'Deadlock マクロ・4800スパイク＆時間軸ガイド',
      noscriptSummary:
        'Deadlockのレーン戦から4800ソウル投資スパイク、Walker破壊によるFlexスロット解放、ソウル壺（Soul Urn）、Midボス（Rejuvenator）までを時間軸で整理した実践マクロガイドです。',
    },
    en: {
      title: 'Deadlock Macro, 4.8k Spike & Objective Timeline Guide | Deadlock Match Analyzer',
      description:
        'Practical Deadlock guide covering the 4,800 soul spike, Walker & Flex slots, all four bridge buffs, Mid Boss, Unstable Rift and Soul Urn, plus micro basics like last hits and parries.',
      ogTitle: 'Deadlock Macro, 4.8k Spike & Objective Timeline Guide',
      ogDescription:
        'Master Deadlock match timings: 4.8k investment spikes, Walker Flex unlocks, Soul Urn, and Mid Boss Rejuvenator.',
      noscriptHeading: 'Deadlock Macro, 4.8k Spike & Objective Timeline Guide',
      noscriptSummary:
        'Timeline-based Deadlock macro guide covering the 4.8k investment spike, Guardian/Walker Flex slots, Soul Urn, and Mid Boss timings.',
    },
  },
  guide: {
    page: 'guide',
    path: '/guide',
    ja: {
      title: 'Deadlock 戦績アナライザーの使い方・分析指標ガイド＆FAQ | Deadlock Match Analyzer',
      description:
        'Deadlock戦績アナライザーの基本的な使い方、4大KPI・6指標診断・称号＆勲章の見方、試合振り返りのコツとよくある質問（FAQ）をまとめた完全ガイド。',
      ogTitle: 'Deadlock 戦績アナライザーの使い方・分析指標ガイド＆FAQ',
      ogDescription:
        'プレイヤー名・Steam ID・Match IDからの戦績取得手順、診断項目の見方、振り返りのコツとFAQを分かりやすく解説。',
      noscriptHeading: 'Deadlock 戦績アナライザーの使い方＆FAQ',
      noscriptSummary:
        'Deadlock戦績アナライザーの基本操作、4大KPI・6指標の見方、試合振り返りのコツとFAQガイドです。',
    },
    en: {
      title: 'Deadlock Match Analyzer User Guide, Metrics & FAQ | Deadlock Match Analyzer',
      description:
        'Complete guide to Deadlock Match Analyzer: how to fetch matches by Steam name/ID or Match ID, understand KPIs & medals, review matches effectively, and FAQ.',
      ogTitle: 'Deadlock Match Analyzer User Guide, Metrics & FAQ',
      ogDescription:
        'Step-by-step guide to fetching matches, reading 6-metric diagnostics, reviewing games, and common FAQs.',
      noscriptHeading: 'Deadlock Match Analyzer User Guide & FAQ',
      noscriptSummary:
        'How to use Deadlock Match Analyzer, interpret KPIs and match diagnostics, and frequently asked questions.',
    },
  },
};

export const PAGE_PATHS: Record<AppPage, '/' | '/meta' | '/items' | '/macro' | '/guide'> = {
  analyzer: '/',
  meta: '/meta',
  items: '/items',
  macro: '/macro',
  guide: '/guide',
};

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function resolvePageFromPath(pathname: string): AppPage | null {
  const norm = normalizePathname(pathname);
  if (norm === '/') return 'analyzer';
  if (norm === '/meta') return 'meta';
  if (norm === '/items') return 'items';
  if (norm === '/macro') return 'macro';
  if (norm === '/guide') return 'guide';
  return null;
}

export function resolvePageFromLocation(pathname: string, search = ''): AppPage {
  const byPath = resolvePageFromPath(pathname);
  if (byPath && byPath !== 'analyzer') return byPath;
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  if (tab === 'meta' || tab === 'items' || tab === 'macro' || tab === 'guide') return tab;
  return 'analyzer';
}

export function buildPageUrl(page: AppPage, lang: SeoLang): string {
  const path = PAGE_PATHS[page];
  return lang === 'en' ? `${SITE_ORIGIN}${path}?lang=en` : `${SITE_ORIGIN}${path}`;
}

export function buildRelativePageUrl(page: AppPage, lang: SeoLang, currentSearch = ''): string {
  const path = PAGE_PATHS[page];
  const params = new URLSearchParams(currentSearch);
  params.delete('tab');
  if (lang === 'en') {
    params.set('lang', 'en');
  } else {
    params.delete('lang');
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
