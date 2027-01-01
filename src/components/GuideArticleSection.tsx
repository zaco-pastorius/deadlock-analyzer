import React, { useEffect } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  HelpCircle,
  Layers,
  Lightbulb,
  LineChart,
  Monitor,
  Play,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { AppPage } from '../seo/routes';
import { getAwardCatalog } from '../utils/awards';
import { AwardCatalogGrid } from './AwardCatalog';
import { useCanOfferInstaller } from '../utils/useStoreInstall';
import { BetaSection, usePublicBeta } from './BetaSection';
import { DesktopAppSection } from './DesktopAppSection';
import { MicrosoftStoreSection } from './MicrosoftStoreSection';
import { isTauriDesktop } from '../utils/desktopBridge';

interface GuideArticleSectionProps {
  onLoadSample: () => void;
  onNavigateTab: (tab: AppPage) => void;
}

const GUIDE_AWARD_COUNTS = (() => {
  const list = getAwardCatalog('ja');
  return {
    total: list.length,
    match: list.filter((e) => e.scope === 'match').length,
    profile: list.filter((e) => e.scope === 'profile').length,
    hero: list.filter((e) => e.scope === 'hero').length,
  };
})();

export const GuideArticleSection: React.FC<GuideArticleSectionProps> = ({
  onLoadSample,
  onNavigateTab,
}) => {
  const { tx, isEn } = useI18n();
  const canOfferInstaller = useCanOfferInstaller();
  const beta = usePublicBeta();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (hash === '#guide-awards-catalog' || hash === '#guide-desktop-app' || hash === '#microsoft-store') {
      const targetId = hash.slice(1);
      const el = document.getElementById(targetId);
      if (el) {
        requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    }
  }, []);

  return (
    <section
      id="deadlock-analyzer-guide"
      aria-labelledby="guide-main-heading"
      className="space-y-6"
    >
      {/* Article Container */}
      <article className="bg-dl-panel border border-dl-border rounded-2xl overflow-hidden">
        {/* Header Banner */}
        <div className="px-5 sm:px-8 py-6 sm:py-7 border-b border-dl-border bg-gradient-to-r from-dl-card via-dl-panel to-dl-card/60">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-dl-amber/12 border border-dl-amber/35 text-[11px] font-semibold text-dl-amberLight mb-3">
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {tx(
                '使い方・分析項目・勝率アップ実践ガイド',
                'User Guide · Metrics Breakdown · Match Review Tips'
              )}
            </span>
          </div>
          <h2
            id="guide-main-heading"
            className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug"
          >
            {tx(
              'Deadlock Analyzer の使い方と試合振り返りの完全ガイド',
              'Complete Guide to Deadlock Analyzer & Post-Game Review'
            )}
          </h2>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-4xl">
            {tx(
              '「DLAZ - Deadlock Analyzer」は、Valve の 6vs6 ヒーローシューター × MOBA タイトル『Deadlock』の試合データを直感的に可視化し、次の試合で勝率を上げるための改善ポイントを整理する無料分析ツールです。アカウント登録やログインは不要で、プレイヤー名・Steam ID・Match ID を入力するだけで最新順の戦績集計、全12人スコアボード、日英対応のビルド購入順タイムライン、敵構成へのカウンター診断、さらに AI コーチング用プロンプトの自動生成まで一気に行えます。',
              'DLAZ - Deadlock Analyzer is a free post-game analytics tool built for Valve’s 6v6 hero shooter MOBA, Deadlock. No account registration or Steam login is required: simply enter a player name, Steam ID, or Match ID to view recent match trends, full 12-player scoreboards, purchase-order build timelines, enemy composition counter diagnostics, and one-click AI coaching prompts.'
            )}
          </p>

          {/* Quick Jump TOC */}
          <nav
            aria-label={tx('ガイド目次', 'Guide Table of Contents')}
            className="mt-5 flex flex-wrap items-center gap-2 text-xs"
          >
            <span className="text-slate-400 font-medium mr-1">{tx('目次:', 'Contents:')}</span>
            {!isTauriDesktop() && (
              <a
                href="#microsoft-store"
                className="px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/50 text-sky-200 font-semibold hover:bg-sky-400 hover:text-black transition"
              >
                {tx('Microsoft Store版', 'Microsoft Store')}
              </a>
            )}
            {canOfferInstaller && (
              <a
                href="#guide-desktop-app"
                className="px-3 py-1.5 rounded-lg bg-dl-spirit/15 border border-dl-spirit/50 text-dl-spirit font-semibold hover:bg-dl-spirit hover:text-black transition inline-flex items-center gap-1.5"
              >
                <Monitor className="w-3.5 h-3.5 shrink-0" />
                {tx('Windowsアプリ (.exe)', 'Windows App (.exe)')}
              </a>
            )}
            {beta && (
              <a
                href="#beta"
                className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-spirit/50 text-dl-spirit font-semibold hover:bg-dl-spirit hover:text-black transition"
              >
                {tx('β版を試す', 'Try the beta')}
              </a>
            )}
            <a
              href="#guide-awards-catalog"
              className="px-3 py-1.5 rounded-lg bg-dl-amber/15 border border-dl-amber/50 text-dl-amberLight font-semibold hover:bg-dl-amber hover:text-black transition inline-flex items-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              {tx(`称号・勲章一覧（全${GUIDE_AWARD_COUNTS.total}種）`, `All ${GUIDE_AWARD_COUNTS.total} Titles & Medals`)}
            </a>
            <a
              href="#guide-how-to-use"
              className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition"
            >
              {tx('1. ツールの基本的な使い方', '1. How to Use')}
            </a>
            <a
              href="#guide-metrics"
              className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition"
            >
              {tx('2. 分析項目と4大指標の解説', '2. Key Metrics & Diagnostics')}
            </a>
            <a
              href="#guide-review-tips"
              className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition"
            >
              {tx('3. 試合振り返りのコツ', '3. Match Review Tips')}
            </a>
            <a
              href="#guide-faq"
              className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/60 hover:text-dl-amberLight transition"
            >
              {tx('4. よくある質問', '4. FAQ')}
            </a>
          </nav>
        </div>

        {beta && <BetaSection beta={beta} />}
        {!isTauriDesktop() && <MicrosoftStoreSection />}
        {canOfferInstaller && <DesktopAppSection />}

        <div className="p-5 sm:p-8 space-y-10">
          {/* Featured Section: Titles & Medals Catalog */}
          <section
            id="guide-awards-catalog"
            aria-labelledby="heading-awards-catalog"
            className="below-header space-y-4 pb-8 border-b border-dl-border/70"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-dl-amber/15 border border-dl-amber/40 flex items-center justify-center text-dl-amberLight shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h3 id="heading-awards-catalog" className="text-lg font-bold text-white">
                  {tx(`称号・勲章一覧（全${GUIDE_AWARD_COUNTS.total}種）`, `All Titles & Medals Catalog (${GUIDE_AWARD_COUNTS.total})`)}
                </h3>
                <p className="text-xs text-slate-400">
                  {tx(
                    `試合ごとに付く「試合称号（${GUIDE_AWARD_COUNTS.match}種）」、全キャラ通算の「プロフィール勲章（${GUIDE_AWARD_COUNTS.profile}種）」、キャラ単位の「ヒーロー勲章（${GUIDE_AWARD_COUNTS.hero}種）」の条件とアイコン一覧`,
                    `Full list of unlock conditions and icons for ${GUIDE_AWARD_COUNTS.match} Match Titles, ${GUIDE_AWARD_COUNTS.profile} Profile Medals, and ${GUIDE_AWARD_COUNTS.hero} Hero Medals.`
                  )}
                </p>
              </div>
            </div>

            <AwardCatalogGrid initialScope="all" />
          </section>

          {/* Section 1: How to Use */}
          <section id="guide-how-to-use" aria-labelledby="heading-how-to-use" className="below-header space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-dl-amber/15 border border-dl-amber/40 flex items-center justify-center text-dl-amber shrink-0">
                <Play className="w-4 h-4" />
              </div>
              <h3 id="heading-how-to-use" className="text-lg font-bold text-white">
                {tx('1. このツールの基本的な使い方（3ステップ）', '1. How to Use This Tool (3 Simple Steps)')}
              </h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {tx(
                '初めて使う方でも数秒で試合分析を始められるよう、3つのステップで構成されています。まだ自分の ID を手元に用意していない場合は、右上の「サンプル試合データ（5試合分）を読み込む」ボタンから実際の診断画面をそのまま体験できます。',
                'Start reviewing your Deadlock games in seconds. Don’t have your Steam ID handy yet? Click "Load Sample Matches (5)" in the top bar to explore every feature immediately with real match data.'
              )}
            </p>

            <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <li className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-dl-amber">STEP 01</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-slate-300">
                    {tx('データ読み込み', 'Load Matches')}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  {tx('プレイヤー名 / Steam ID・Match ID を入力', 'Enter Player Name, Steam ID, or Match ID')}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn ? (
                    <>
                      Enter a <strong>Steam player name</strong>, <strong>32-bit / 64-bit Steam ID</strong>, or profile URL in the lookup panel to fetch your last 6–20 matches sorted newest first. To inspect a single game, enter a <strong>Match ID</strong> on the right to pull the full 12-player scoreboard directly.
                    </>
                  ) : (
                    <>
                      「Deadlock API 連携取得」パネルに <strong>Steam のプレイヤー名</strong>、<strong>32-bit / 64-bit Steam ID</strong>、またはプロフィール URL を入力して「検索 / 取得」を押すと、直近 6〜20 試合を新しい順で自動取得します。特定の1試合だけを調べたい場合は、右側の <strong>Match ID</strong> 入力欄から直接スコアボードとビルドを呼び出せます。
                    </>
                  )}
                </p>
              </li>

              <li className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-dl-spirit">STEP 02</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-slate-300">
                    {tx('一覧＆スコア確認', 'Review & Compare')}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  {tx('全体傾向と試合ごとの全12人スコアを確認', 'Check Trends & 12-Player Scoreboard')}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '上部のサマリーカードで勝率・平均 KDA・ソウル効率（Souls/分）・オブジェクトダメージの全体傾向を把握した上で、「記録済み試合一覧」から振り返りたい試合を選択します。全12人スコアボードでは味方・敵の誰でもクリックでき、他プレイヤー視点のビルドや貢献度も比較できます。',
                    'Review your overall Win Rate, KDA, Souls/min, and Objective Damage in the KPI cards, then pick any match from the list. Click any ally or opponent on the 12-player scoreboard to inspect their exact build order and performance.'
                  )}
                </p>
              </li>

              <li className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-dl-vitality">STEP 03</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-slate-300">
                    {tx('改善点とAI活用', 'Diagnose & Improve')}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  {tx('診断タブの確認と AI 用プロンプトのコピー', 'Inspect the Diagnosis Tabs & Copy the AI Prompt')}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '診断パネルで「まとめ」「詳細分析」「チーム」「ビルド」「敵対策」の5タブを確認します。「その他」から AI コーチング用プロンプトをコピーすれば、ChatGPT や Gemini などでさらに深い個別レビューを受けられます。',
                    'Explore the 5 diagnosis tabs: Summary, Details, Team, Build, and Counters. Then copy the structured AI coaching prompt from the More menu into ChatGPT or Gemini for deeper personalized feedback.'
                  )}
                </p>
              </li>
            </ol>

            {/* Sub-features & Sample CTA */}
            <div className="rounded-xl bg-dl-bg/70 border border-dl-border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-white">
                  {tx(
                    '戦績診断に加えて、メタ研究・アイテム学習・マクロ確認も1つの画面で完結',
                    'All-in-One Workspace: Meta Tiers, Item Encyclopedia & Macro Timeline'
                  )}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {tx(
                    '上部ナビゲーションから、ランク帯別の勝率・ピック率を確認できる「ヒーローTier・統計メタ」、日英対訳と効果解説付きの「全アイテム解説」、時間経過ごとの目標を整理した「マクロ・時間軸ガイド」へいつでも切り替えられます。',
                    'Use the top navigation bar to switch anytime between Hero Meta & Tiers by rank bracket, the full Item Encyclopedia with pick/win rates, and the interactive Macro & Timeline Guide.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onLoadSample();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold bg-dl-amber text-black hover:bg-dl-amberLight transition cursor-pointer whitespace-nowrap"
                >
                  {tx('サンプルデータで試す', 'Try Sample Data')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateTab('meta');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber/50 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Flame className="w-3.5 h-3.5 text-dl-weapon" />
                  <span>{tx('ヒーローTierを見る', 'Hero Meta & Tiers')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateTab('macro');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-dl-card border border-dl-border text-slate-200 hover:border-dl-spirit/50 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5 text-dl-spirit" />
                  <span>{tx('マクロガイドを見る', 'Macro Timeline Guide')}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Section 2: Metrics & Analysis Items */}
          <section id="guide-metrics" aria-labelledby="heading-metrics" className="below-header space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-dl-spirit/15 border border-dl-spirit/40 flex items-center justify-center text-dl-spirit shrink-0">
                <LineChart className="w-4 h-4" />
              </div>
              <h3 id="heading-metrics" className="text-lg font-bold text-white">
                {tx(
                  '2. 主な分析項目と4大パフォーマンス指標の解説',
                  '2. Key Analysis Metrics & The 4 Core Performance KPIs'
                )}
              </h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {tx(
                'Deadlock はエイム力だけでなく、ファーム速度（ソウル獲得効率）、デスの少なさ、オブジェクト破壊、そして状況に応じたアイテム選択が複雑に絡み合うゲームです。本ツールでは試合の振り返りを客観的に行うため、以下の4大 KPI と詳細診断項目を自動算出しています。',
                'Winning in Deadlock depends on far more than aim: soul farming efficiency, death discipline, objective conversion, and adaptive itemization all determine outcomes. This analyzer calculates 4 core KPIs plus deeper diagnostics to give you objective post-game feedback.'
              )}
            </p>

            <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <dt className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    {tx('勝率 (Win Rate) ＆ ヒーロー別成績', 'Win Rate & Per-Hero Breakdown')}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-dl-vitality/15 text-dl-vitality border border-dl-vitality/30">
                    {tx('全体安定度', 'Consistency')}
                  </span>
                </dt>
                <dd className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '読み込んだ試合全体の勝敗比率と、ヒーローごとの勝率・平均 KDA・平均ソウル効率を集計します。単発の連敗に引きずられず、「どのヒーローなら安定してキャリーできているか」「特定のロールで勝率が落ちていないか」をデータで切り分けることができます。',
                    'Aggregates overall win/loss ratio alongside per-hero Win Rate, KDA, and Souls/min. Instead of reacting to a single rough loss, identify which heroes and roles reliably carry games.'
                  )}
                </dd>
              </div>

              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <dt className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    {tx('平均 KDA レシオ（目安: 2.5 以上）', 'Avg KDA Ratio (Target: 2.5+)')}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-dl-spirit/15 text-dl-spirit border border-dl-spirit/30">
                    {tx('生存＆交戦関与', 'Survival & Impact')}
                  </span>
                </dt>
                <dd className="text-xs text-slate-300 leading-relaxed">
                  {isEn ? (
                    <>
                      Calculated as <code className="text-slate-200">(Kills + Assists) ÷ max(1, Deaths)</code>. Late-game respawn timers in Deadlock are punishing—one avoidable death often hands over Mid Boss or Patron. Aim for strong fight participation while keeping deaths low.
                    </>
                  ) : (
                    <>
                      <code className="text-slate-200">(Kills + Assists) ÷ max(1, Deaths)</code> で算出します。
                      Deadlock では終盤になるほどリスポーン時間が長くなり、1回の不要なデスが Mid Boss や Patron 陥落に直結します。
                      キル数そのものよりも、デスを抑えつつアシストを含めて集団戦に関与できているかを確認する指標です。
                    </>
                  )}
                </dd>
              </div>

              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <dt className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    {tx('平均 ソウル効率 (Souls/分・目安: 1,000 超)', 'Avg Souls / min (Target: 1,000+)')}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-dl-amber/15 text-dl-amberLight border border-dl-amber/30">
                    {tx('ファーム速度', 'Economy')}
                  </span>
                </dt>
                <dd className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '1分あたりに獲得したソウル量（SPM）です。レーン戦でのラストヒットとディナイ、ウェーブ間の空き時間に行う中立キャンプ・Sinner\'s Sacrifice・木箱回収、さらに Soul Urn の運搬効率がそのまま反映されます。1,000 Souls/分を超えると中盤以降の装備差で有利を築きやすくなります。',
                    'Measures Souls earned per minute (SPM), reflecting lane last-hits/denies, neutral camps, Sinner’s Sacrifice machines, breakable crates, and Soul Urn deliveries. Consistently exceeding 1,000 SPM creates a reliable mid-game item advantage.'
                  )}
                </dd>
              </div>

              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <dt className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    {tx('平均 オブジェクトダメージ', 'Avg Objective Damage')}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-dl-weapon/15 text-dl-weapon border border-dl-weapon/30">
                    {tx('勝利への変換力', 'Win Conversion')}
                  </span>
                </dt>
                <dd className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    'Guardian・Walker・Base Guardian・Shrine・Patron といった建造物に与えたダメージ量です。キルや対ヒーローダメージが高くてもオブジェクトダメージが低い場合、戦闘に勝った後にレーンを押し上げずリコール・ジャングルへ戻ってしまっているサインになります。',
                    'Tracks total damage dealt to Guardians, Walkers, Base Guardians, Shrines, and the Patron. High hero damage paired with low objective damage is a classic sign of winning fights without converting them into map control.'
                  )}
                </dd>
              </div>
            </dl>

            {/* Detailed Analysis Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
              <div className="rounded-xl bg-dl-bg/70 border border-dl-border p-4 space-y-2">
                <div className="flex items-center gap-2 text-dl-weapon font-bold text-xs">
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>
                    {tx(
                      'ビルド購入順タイムライン＆4,800投資スパイク',
                      'Build Order Timeline & 4,800 Investment Spikes'
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '試合中に購入したアイテムを時系列で並べ替え、売却・上位アップグレード済みアイテムも区別して表示します。Weapon（武器）・Vitality（耐久）・Spirit（スピリット）各カテゴリの投資バランスや、序盤〜中盤の 4,800 ソウル投資によるボーナスパワースパイクの到達状況を確認できます。',
                    'Displays every purchased item in chronological order, separating active, upgraded, and sold items. Check your Weapon / Vitality / Spirit balance and verify when you hit key 4,800-soul category investment spikes.'
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-dl-bg/70 border border-dl-border p-4 space-y-2">
                <div className="flex items-center gap-2 text-dl-vitality font-bold text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {tx('敵構成＆ビルドに対するカウンター診断', 'Enemy Comp & Build Counter Analysis')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '全12人スコアボードの情報を解析し、敵チームのダメージ傾向（弾丸偏重・スピリット偏重）や高回復ヒーロー、強力な CC（行動妨害）・高機動ヒーローの有無を自動判定します。実際に自分が購入した対策アイテムが十分だったか、次に積むべき候補は何だったかを一目で振り返れます。',
                    'Analyzes the enemy team’s 6 heroes and builds to detect heavy bullet/spirit skew, high sustain/healing, strong CC, or hyper-mobility threats, showing whether your counter items covered those win conditions.'
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-dl-bg/70 border border-dl-border p-4 space-y-2">
                <div className="flex items-center gap-2 text-dl-amberLight font-bold text-xs">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {tx('役割別評価（S〜Dランク）＆ AI コーチング出力', 'Role-Aware Grades (S–D) & AI Coach Prompt')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '使用ヒーローのコミュニティ統計ベンチマークと比較し、キャリー・フロントライン・サポートなど役割に応じた貢献度を評価します。試合データを構造化した AI コーチング用プロンプトをワンクリックで生成できるため、振り返りの言語化もスムーズです。',
                    'Benchmarks your stats against community averages for your specific hero and role (M1 Carry, Frontline, Support, etc.), and builds a structured AI coaching prompt ready to paste into your favorite AI assistant.'
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* Section 3: Practical Review Tips */}
          <section id="guide-review-tips" aria-labelledby="heading-review-tips" className="below-header space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-dl-vitality/15 border border-dl-vitality/40 flex items-center justify-center text-dl-vitality shrink-0">
                <Lightbulb className="w-4 h-4" />
              </div>
              <h3 id="heading-review-tips" className="text-lg font-bold text-white">
                {tx(
                  '3. Deadlock の試合振り返りで勝率を伸ばす4つのコツ',
                  '3. Four Practical Tips for Reviewing Deadlock Matches'
                )}
              </h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {tx(
                'リプレイを最初から最後まで毎回見直すのは時間がかかります。まずは本ツールの数値とタイムラインで「試合が動いた原因」に当たりをつけてから、必要な場面だけをピンポイントで確認すると、短時間でも着実にプレイングが改善します。',
                'Watching full replays after every match is time-consuming. Use the metrics and build timeline here to pinpoint what decided the game first, then review only the pivotal moments.'
              )}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Target className="w-4 h-4 text-dl-amber shrink-0" />
                  <span>
                    {tx(
                      'コツ1：負けた試合は「ソウル差が開いた理由」を最初に切り分ける',
                      'Tip 1: Separate Economy Gaps from Teamfight Execution'
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    'Souls/分 が 900 を下回っていた場合、撃ち合い以前の「レーン処理の取りこぼし」「無理なガンクでウェーブを捨てている」「中盤にサイドレーンのトルーパーを放置している」ことが原因になりがちです。逆にソウルは勝っているのに負けた場合は、集団戦の立ち位置やビルドの防御不足を疑いましょう。',
                    'If your SPM fell below 900, the issue is usually missed trooper waves, over-roaming, or uncontested side lanes before fights even start. If you led in souls yet still lost, examine positioning and defensive item timing instead.'
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Crosshair className="w-4 h-4 text-dl-spirit shrink-0" />
                  <span>
                    {tx(
                      'コツ2：キルが取れた試合ほど「オブジェクトダメージ」を確認する',
                      'Tip 2: Check Objective Damage After High-KDA Losses'
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    'KDA が 4.0 以上あるのに勝てない試合は、敵を倒した直後に Walker や Mid Boss・Soul Urn へ繋げられていないケースが多く見られます。人数有利を作った後の 20〜30 秒でどのオブジェクトを削れたか、スコアボードの味方・敵の値と比較してみてください。',
                    'Losing with a 4.0+ KDA often means kills weren’t converted into Walkers, Soul Urn, or Mid Boss pressure. Compare your objective damage against allies and enemies on the scoreboard to see where tempo stalled.'
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <CheckCircle2 className="w-4 h-4 text-dl-vitality shrink-0" />
                  <span>
                    {tx(
                      'コツ3：固定ビルドを卒業し、3〜4手目で対策アイテムを挟む',
                      'Tip 3: Adapt Your Build by Slot 3–4 Instead of Following Static Guides'
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '人気ビルドを上から順に買うだけでは、回復力の高い敵や強力なスタン・サイレンス持ちに押し切られやすくなります。本ツールの「敵構成カウンター対策」タブを参考に、ヒールベイン・ディケイ・ディスペルマジック・メタルスキン・ノックダウン などの対策アイテムを中盤の早い段階で組み込む習慣をつけましょう。',
                    'Blindly buying a static guide leaves you vulnerable to heavy healing, lockdown, or burst comps. Use the Enemy Counters tab to weave in items like Healbane, Decay, Dispel Magic, Metal Skin, or Knockdown earlier in mid-game.'
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-dl-card border border-dl-border p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <LineChart className="w-4 h-4 text-dl-weapon shrink-0" />
                  <span>
                    {tx(
                      'コツ4：1試合ごとに「次の1試合で意識すること」を1つだけ決める',
                      'Tip 4: Set One Actionable Goal per Match'
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {tx(
                    '課題が多すぎると実戦では意識できません。「10分までにデスを1回以下に抑える」「Walker 前に必ずサイドウェーブを押す」のように、具体的な行動目標を1つだけ決めて、推移グラフで数試合単位の変化を追うのがもっとも効果的です。',
                    'Trying to fix five things at once rarely sticks. Pick a single concrete focus, such as "max 1 death before 10:00" or "shove side wave before Walker", and track your progress across 5–10 games on the trend chart.'
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* Section 4: FAQ */}
          <section id="guide-faq" aria-labelledby="heading-faq" className="below-header space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-dl-amber/15 border border-dl-amber/40 flex items-center justify-center text-dl-amber shrink-0">
                <HelpCircle className="w-4 h-4" />
              </div>
              <h3 id="heading-faq" className="text-lg font-bold text-white">
                {tx('4. よくある質問（FAQ）', '4. Frequently Asked Questions (FAQ)')}
              </h3>
            </div>

            <dl className="space-y-3">
              <div className="rounded-xl bg-dl-card/80 border border-dl-border p-4">
                <dt className="text-xs sm:text-sm font-bold text-white">
                  {tx(
                    'Q. 利用料金や Steam ログインは必要ですか？',
                    'Q. Is this tool free? Do I need to sign in with Steam?'
                  )}
                </dt>
                <dd className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  {tx(
                    'A. 完全無料でご利用いただけます。Steam アカウントでのログインやパスワード入力は一切不要です。公開されているプレイヤー名・Steam ID・Match ID を入力するだけで戦績を取得できます。',
                    'A. It is completely free and requires no Steam sign-in or password. Just enter a public player name, Steam ID, or Match ID to fetch your matches.'
                  )}
                </dd>
              </div>

              <div className="rounded-xl bg-dl-card/80 border border-dl-border p-4">
                <dt className="text-xs sm:text-sm font-bold text-white">
                  {tx(
                    'Q. 読み込んだ試合データやメモはどこに保存されますか？',
                    'Q. Where are my loaded matches and notes stored?'
                  )}
                </dt>
                <dd className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  {tx(
                    'A. 辞書キャッシュや設定・メモなどはご利用中のブラウザ内（localStorage）にのみ保存され、当サイト独自のサーバーへ個人データを送信・蓄積することはありません。右上の「全データ消去」からいつでも初期化できます。',
                    'A. Dictionary caches, preferences, and notes are stored strictly in your browser’s localStorage—never uploaded to a custom backend server. You can clear everything anytime via "Clear All Data" in the top bar.'
                  )}
                </dd>
              </div>

              <div className="rounded-xl bg-dl-card/80 border border-dl-border p-4">
                <dt className="text-xs sm:text-sm font-bold text-white">
                  {tx(
                    'Q. 直近の試合が表示されない・取得に失敗する場合はどうすればいいですか？',
                    'Q. Why is a recent match missing or failing to load?'
                  )}
                </dt>
                <dd className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                  {tx(
                    'A. 本ツールはコミュニティ提供の Deadlock API から試合データを取得しています。試合終了直後でまだサーバー側へ反映されていない場合や、Steam プロフィールが非公開設定の場合、一時的な API レート制限時は取得できないことがあります。時間を置いて再試行するか、ゲーム内の試合履歴に表示される Match ID を直接入力してお試しください。',
                    'A. Match data comes from the community Deadlock API. Very recent games may take a few minutes to index, private profiles may be hidden, or the API may be temporarily rate-limited. Try again shortly or enter the Match ID directly from your in-game match history.'
                  )}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </article>
    </section>
  );
};
