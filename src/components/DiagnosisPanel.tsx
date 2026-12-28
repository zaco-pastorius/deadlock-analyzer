import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  Check,
  Copy,
  Pencil,
  RefreshCw,
  Download,
  ShieldCheck,
  AlertTriangle,
  Lightbulb,
  ArrowRightLeft,
  ArrowRight,
  Compass,
  Target,
  CheckCircle2,
  Medal,
  Clock,
  ListFilter,
  ShieldAlert,
  FileText,
  Layers,
  Loader2,
  Scale,
  Share2,
  Users,
  UserSearch,
  Award,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
} from 'lucide-react';
import { HeroIcon, ItemIcon } from './DeadlockIcons';
import { AwardBadgeList } from './AwardBadge';
import { AwardCatalogModal } from './AwardCatalog';
import { SlotLoadoutPanel } from './SlotLoadoutPanel';
import { MatchRadarChart } from './MatchRadarChart';
import { summarizeObjectivesForPrompt, type RecentAverageRadar } from '../utils/objectives';
import { ALL_AWARD_ICON_KEYS, computeMatchTitles } from '../utils/awards';
import {
  LATE_GAME_CATEGORY_PRINCIPLES_EN,
  localizeBuildEvaluation,
  localizeBuildTimeline,
  localizeContribution,
  localizeEnemyCounters,
  localizeMatchEvaluation,
} from '../i18n/localizeAnalysis';
import type {
  BuildItem,
  BuildTimelineItem,
  DiagnosticGradeLevel,
  HeroCommunityBenchmark,
  HeroItemStatsSnapshot,
  ItemDictionaryEntry,
  MatchItemEntry,
  MatchRecord,
} from '../types/deadlock';
import {
  analyzeEnemyTeamCounters,
  buildCoachingPrompt,
  computeBuildTimeline,
  computeMatchContributionAssessment,
  computeRosterMatchContext,
  evaluateItemBuild,
  evaluateMatch,
  formatDurationMMSS,
  formatSecondsMMSS,
  getDurationSeconds,
  getItemName,
  LATE_GAME_CATEGORY_PRINCIPLES,
} from '../utils/deadlockLogic';

const DiagnosisScoreboardTab = lazy(() =>
  import('./DiagnosisScoreboardTab').then((m) => ({ default: m.DiagnosisScoreboardTab }))
);
const ShareCardModal = lazy(() =>
  import('./ShareCardModal').then((m) => ({ default: m.ShareCardModal }))
);

interface DiagnosisPanelProps {
  match: MatchRecord | null;
  matchIndex: number;
  dictStatusNote: string;
  isSyncingDict: boolean;
  isLoadingRoster: boolean;
  isFetchingApi?: boolean;
  rosterRecords: MatchRecord[] | null;
  heroStatsMap: Record<number, HeroCommunityBenchmark> | null;
  heroItemStats: HeroItemStatsSnapshot | null;
  itemMap?: Record<string, ItemDictionaryEntry> | null;
  heroImageMap?: Record<number, string> | null;
  recentAvgRadar?: RecentAverageRadar | null;
  onSyncDictionaries: () => void;
  onLoadMatchRoster: (matchId: string, preferredAccountId?: string | null) => void;
  onSelectParticipant?: (matchId: string, accountId: string) => void;
  onFetchPlayerProfile?: (accountId: string, personaName?: string | null) => void;
  onLoadSample: () => void;
  onCopyPrompt: (text: string) => void;
  onShareMatch?: (matchId: string, accountId?: string | null) => void;
  onUpdateMemo: (matchId: string, newMemo: string) => void;
  onUpdateMatch?: (matchId: string, patch: Partial<MatchRecord>) => void;
  onToast?: (title: string, message: string, isError?: boolean) => void;
}

type DiagnosisTabKey = 'overview' | 'metrics' | 'build' | 'scoreboard' | 'counters' | 'notes';
type BuildViewMode = 'timeline' | 'status';

function getSlotAccentClasses(slot: string): string {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') {
    return 'bg-dl-weapon/12 border-dl-weapon/40 text-dl-weapon';
  }
  if (s === 'vitality' || s === 'mods_armor') {
    return 'bg-dl-vitality/12 border-dl-vitality/40 text-dl-vitality';
  }
  if (s === 'spirit' || s === 'mods_tech') {
    return 'bg-dl-spirit/12 border-dl-spirit/40 text-dl-spirit';
  }
  return 'bg-dl-panel border-dl-border text-dl-amberLight';
}

function getItemSlotClasses(item: MatchItemEntry, variant: 'active' | 'upgraded' | 'sold'): string {
  const slot = typeof item === 'object' ? (item.slot || '').toLowerCase() : '';
  const styleModifier =
    variant === 'sold'
      ? 'opacity-75 border-dashed'
      : variant === 'upgraded'
        ? 'opacity-85 border-dotted'
        : '';

  return `${getSlotAccentClasses(slot)} ${styleModifier}`.trim();
}

function getGradeBadgeClasses(level: DiagnosticGradeLevel): string {
  switch (level) {
    case 'S':
      return 'text-dl-vitality border-dl-vitality/40 bg-dl-vitality/10';
    case 'A':
      return 'text-dl-spirit border-dl-spirit/40 bg-dl-spirit/10';
    case 'B':
      return 'text-dl-amber border-dl-amber/40 bg-dl-amber/10';
    case 'C':
      return 'text-dl-danger border-dl-danger/40 bg-dl-danger/10';
    case 'D':
      return 'text-rose-200 border-rose-500/70 bg-rose-500/20';
  }
}

function getSlotDotClass(slot: BuildTimelineItem['slot']): string {
  switch (slot) {
    case 'weapon':
      return 'bg-dl-weapon';
    case 'vitality':
      return 'bg-dl-vitality';
    case 'spirit':
      return 'bg-dl-spirit';
    default:
      return 'bg-dl-amber';
  }
}

import { useI18n } from '../i18n';
import { trackEvent } from '../utils/analytics';

export const DiagnosisPanel: React.FC<DiagnosisPanelProps> = ({
  match,
  matchIndex,
  dictStatusNote,
  isSyncingDict,
  isLoadingRoster,
  isFetchingApi = false,
  rosterRecords,
  heroStatsMap,
  heroItemStats,
  itemMap,
  heroImageMap,
  recentAvgRadar,
  onSyncDictionaries,
  onLoadMatchRoster,
  onSelectParticipant,
  onFetchPlayerProfile,
  onLoadSample,
  onCopyPrompt,
  onShareMatch,
  onUpdateMemo,
  onUpdateMatch,
  onToast,
}) => {
  const { lang, tx, isEn, formatHeroName, formatItemName, formatRoleShort } = useI18n();
  const [activeTab, setActiveTab] = useState<DiagnosisTabKey>('overview');
  const [buildViewMode, setBuildViewMode] = useState<BuildViewMode>('timeline');
  const [isEditingMemo, setIsEditingMemo] = useState(false);
  const [memoDraft, setMemoDraft] = useState('');
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const [showRadarSection, setShowRadarSection] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );
  const [showContribution, setShowContribution] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );
  const [showDeepSummary, setShowDeepSummary] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showLobbyDetail, setShowLobbyDetail] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showAwardCatalog, setShowAwardCatalog] = useState(false);

  useEffect(() => {
    if (!showMoreMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!moreMenuRef.current?.contains(e.target as Node)) setShowMoreMenu(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showMoreMenu]);

  useEffect(() => {
    setShowMoreMenu(false);
    setIsEditingMemo(false);
    setMemoDraft(match?.memo || '');
  }, [match?.id, match?.memo]);

  if (!match) {
    return (
      <div className="lg:col-span-7 bg-dl-panel border border-dl-border rounded-xl p-6 flex items-center justify-center">
        <div id="diagnosis-empty" className="py-12 text-center space-y-4 max-w-md">
          <div className="mx-auto h-12 w-12 rounded-xl bg-dl-card border border-dl-border flex items-center justify-center text-dl-amber">
            <BarChart2 className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-white">
              {tx('試合が選択されていません', 'No Match Selected')}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {tx(
                '上部の「Deadlock API 連携取得」または「手入力」から戦績を登録するか、サンプル試合データを読み込んでください。',
                'Fetch match history via API, log a match manually above, or load the sample matches to explore.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-dl-amber text-black hover:bg-dl-amberLight transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {tx('サンプル試合データ（5試合分）を読み込む', 'Load Sample Matches (5)')}
          </button>
        </div>
      </div>
    );
  }

  const rawDiag = evaluateMatch(match, heroStatsMap, rosterRecords);
  const rawBuildEval = evaluateItemBuild(match, rawDiag, rosterRecords, heroItemStats, itemMap);
  const rawTimeline = computeBuildTimeline(match);
  const rosterCtx = computeRosterMatchContext(match, rosterRecords);
  const rawEnemyCounters = analyzeEnemyTeamCounters(match, rosterRecords, rawDiag, heroItemStats, itemMap);
  const rawContribution = computeMatchContributionAssessment(match, rosterRecords, rawDiag, heroStatsMap);

  const diag = localizeMatchEvaluation(rawDiag, match, lang);
  const buildEval = localizeBuildEvaluation(rawBuildEval, lang);
  const timeline = localizeBuildTimeline(rawTimeline, lang);
  const enemyCounters = localizeEnemyCounters(rawEnemyCounters, lang);
  const contribution = localizeContribution(rawContribution, rawDiag, match, lang);
  const matchTitles = computeMatchTitles({
    player: match,
    roster: rosterRecords,
    accountability: contribution.accountability?.currentPlayerVerdict ?? null,
    diag: rawDiag,
    lang,
  });
  const categoryPrinciples = isEn ? LATE_GAME_CATEGORY_PRINCIPLES_EN : LATE_GAME_CATEGORY_PRINCIPLES;
  const displayMemo = isEn && match.enMemo ? match.enMemo : match.memo;

  const objSum = summarizeObjectivesForPrompt(match);
  const isWin = match.result === 'Win';
  const heroDisp = formatHeroName(match.hero);

  const rawPromptText = buildCoachingPrompt(match, rawDiag, rawBuildEval, rosterCtx, rawEnemyCounters, rawContribution);
  const enWalkerTimes =
    objSum.walkerTimesS.length > 0
      ? ` (Timeline: ${objSum.walkerTimesS.map((t, i) => `#${i + 1} ${formatSecondsMMSS(t)}`).join(', ')})`
      : '';
  const promptText = isEn
    ? [
        `Please act as a high-rank Deadlock coach and review my match in English.`,
        ``,
        `## Match Overview`,
        `- Hero: ${heroDisp} (Role: ${formatRoleShort(diag.heroRole.role, diag.heroRole.roleShortLabel)})`,
        `- Result: ${isWin ? 'VICTORY' : 'DEFEAT'} · Duration: ${formatDurationMMSS(match)}${match.matchId ? ` · Match ID: ${match.matchId}` : ''}`,
        `- K / D / A: ${match.kills} / ${match.deaths} / ${match.assists} (Deaths/10m: ${diag.dpm10.toFixed(2)})`,
        `- Souls: ${match.souls.toLocaleString()} (${diag.spm.toLocaleString()} Souls/min) · LH/Denies: ${match.lastHits}/${match.denies}`,
        `- Hero Damage: ${match.playerDamage.toLocaleString()} · Objective Damage: ${match.objectiveDamage.toLocaleString()} · Healing: ${(match.healing || 0).toLocaleString()}`,
        `- Enemy Walkers Destroyed: ${objSum.walkerKills ?? objSum.flexSlots} (Flex Slots Unlocked: ${objSum.flexSlots} · Filled: ${objSum.filledFlex}/${objSum.flexSlots}${objSum.emptyFlex > 0 ? `, Unused: ${objSum.emptyFlex}` : ''})${enWalkerTimes}`,
        `- Mid Boss (Rejuvenator) Claims: ${objSum.midBossTokens !== null ? objSum.midBossTokens : 'N/A'}${objSum.guardianKills !== null ? ` · Enemy Guardians Destroyed: ${objSum.guardianKills}/3` : ''}${objSum.patronFinalFormTimeS ? ` · Patron Final Form: ${formatSecondsMMSS(objSum.patronFinalFormTimeS)}` : ''}`,
        `- Build Correctness Score: ${buildEval.available ? `${buildEval.buildCorrectnessPct}%` : 'N/A'}`,
        `- Active Items: ${(Array.isArray(match.items) ? match.items : [])
          .filter((it) => !(typeof it === 'object' && it.sold))
          .map((it) => formatItemName(it))
          .join(', ') || 'None recorded'}`,
        displayMemo ? `- My Note: ${displayMemo}` : '',
        ``,
        `## Questions`,
        `1. What was the biggest bottleneck in my economy, Flex slot utilization, deaths, or objective conversion?`,
        `2. How did my soul efficiency compare to our Walker destruction pace and Mid Boss claims, and how can I convert teamfight wins into Walkers/Guardians better?`,
        `3. Give me 3 concrete action items (including build order and counter-item timing) for my next Deadlock match.`,
      ]
        .filter(Boolean)
        .join('\n')
    : rawPromptText;

  const allItems: MatchItemEntry[] =
    Array.isArray(match.items) && match.items.length > 0 ? match.items : [tx('未記録', 'Not recorded')];
  const activeItems = allItems.filter((it) => !(typeof it === 'object' && it.sold));
  const upgradedItems = allItems.filter((it): it is BuildItem => typeof it === 'object' && Boolean(it.sold) && Boolean(it.upgraded));
  const soldItems = allItems.filter((it): it is BuildItem => typeof it === 'object' && Boolean(it.sold) && !it.upgraded);

  const handleCopy = () => {
    onCopyPrompt(promptText);
    setCopiedJustNow(true);
    setTimeout(() => setCopiedJustNow(false), 1800);
  };

  const handleSaveMemo = () => {
    onUpdateMemo(match.id, memoDraft.trim() || tx('メモなし', 'No notes'));
    setIsEditingMemo(false);
  };

  const renderItemChip = (item: MatchItemEntry, idx: number, variant: 'active' | 'upgraded' | 'sold') => {
    const rawName = getItemName(item);
    const name = formatItemName(item);
    const isObj = typeof item === 'object' && item !== null;
    const buyStr = isObj && typeof item.buyTimeS === 'number' ? formatSecondsMMSS(item.buyTimeS) : '';
    const soldStr = isObj && variant !== 'active' && typeof item.soldTimeS === 'number' ? formatSecondsMMSS(item.soldTimeS) : '';

    return (
      <span
        key={`${rawName}-${idx}`}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-medium ${getItemSlotClasses(item, variant)}`}
      >
        <ItemIcon
          itemMap={itemMap}
          itemId={isObj ? item.id : undefined}
          name={rawName}
          slot={isObj ? item.slot : ''}
          size="xs"
        />
        <span className={variant === 'sold' ? 'line-through decoration-slate-400/70' : ''}>{name}</span>
        {isObj && item.cost ? (
          <span className="opacity-75 text-[10px] font-mono tabular-nums">{item.cost.toLocaleString()}</span>
        ) : null}
        {variant === 'active' && buyStr ? (
          <span className="text-[10px] opacity-75 font-mono tabular-nums">@{buyStr}</span>
        ) : null}
        {variant !== 'active' && (buyStr || soldStr) ? (
          <span className="text-[10px] px-1 py-0.5 rounded bg-black/30 text-slate-300 font-mono tabular-nums">
            {buyStr ? `${buyStr}${tx('買→', '→')}` : ''}
            {soldStr
              ? `${soldStr}${variant === 'upgraded' ? tx('強化', ' upg') : tx('売', ' sold')}`
              : variant === 'upgraded'
                ? tx('強化', 'Upgraded')
                : tx('売却', 'Sold')}
          </span>
        ) : null}
      </span>
    );
  };

  const highSeverityCount = enemyCounters.filter((th) => th.severity === 'high').length;
  const unequippedCounterCount = enemyCounters.reduce(
    (acc, th) => acc + (th.counters.some((c) => c.alreadyOwned) ? 0 : 1),
    0
  );

  const menuItemClass =
    'w-full px-3 py-2.5 flex items-center gap-2 text-left hover:bg-dl-panel hover:text-white transition cursor-pointer disabled:opacity-50';

  const mainStats: { id?: string; label: string; value: string; note: string | null }[] = [
    {
      label: 'K / D / A',
      value: `${match.kills} / ${match.deaths} / ${match.assists}`,
      note: tx(`デス / 10分 ${diag.dpm10.toFixed(2)}`, `${diag.dpm10.toFixed(2)} deaths / 10m`),
    },
    {
      label: tx('Souls / 分', 'Souls / min'),
      value: diag.spm.toLocaleString(),
      note: rosterCtx
        ? tx(
            `チーム${rosterCtx.soulsRankTeam}位（全体${rosterCtx.soulsRankAll}位）`,
            `Team #${rosterCtx.soulsRankTeam} (lobby #${rosterCtx.soulsRankAll})`
          )
        : null,
    },
    {
      id: 'diag-pdmg',
      label: tx('対ヒーローDmg', 'Hero Damage'),
      value: match.playerDamage.toLocaleString(),
      note: rosterCtx
        ? tx(`チーム${rosterCtx.playerDmgRankTeam}位`, `Team #${rosterCtx.playerDmgRankTeam}`)
        : null,
    },
    {
      id: 'diag-odmg',
      label: tx('対Obj Dmg', 'Obj Damage'),
      value: match.objectiveDamage.toLocaleString(),
      note: rosterCtx
        ? tx(`チーム${rosterCtx.objDmgRankTeam}位`, `Team #${rosterCtx.objDmgRankTeam}`)
        : null,
    },
  ];
  const subStats: { id?: string; label: string; value: string }[] = [
    { label: tx('総獲得ソウル', 'Total Souls'), value: match.souls.toLocaleString() },
    { label: 'LH / Deny', value: `${match.lastHits} / ${match.denies}` },
    { id: 'diag-healing', label: tx('回復量', 'Healing'), value: (match.healing || 0).toLocaleString() },
  ];

  const tabs: {
    key: DiagnosisTabKey;
    id: string;
    label: string;
    badge?: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'overview',
      id: 'tab-diag-overview',
      label: tx('総合診断', 'Overview'),
      badge: tx('5軸', '5-Axis'),
      icon: <Compass className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'metrics',
      id: 'tab-diag-metrics',
      label: tx('6指標詳細', '6 Metrics'),
      badge: tx(`${diag.cards.length}項目`, `${diag.cards.length}`),
      icon: <BarChart2 className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'build',
      id: 'tab-diag-build',
      label: tx('スロット・ビルド', 'Slots & Build'),
      badge: buildEval.available ? `${buildEval.buildCorrectnessPct}%` : `${objSum.flexSlots}/3F`,
      icon: <Layers className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'scoreboard',
      id: 'tab-diag-scoreboard',
      label: tx('12人・レーン戦', '12P & Lane'),
      badge: rosterRecords
        ? `${rosterRecords.length}`
        : match.matchId
          ? tx('取得可', 'API')
          : undefined,
      icon: <Users className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'counters',
      id: 'tab-diag-counters',
      label: tx('敵ビルド対策', 'Counters'),
      badge:
        rosterRecords && enemyCounters.length > 0
          ? tx(`${enemyCounters.length}件`, `${enemyCounters.length}`)
          : match.matchId && !rosterRecords
            ? tx('取得可', 'Ready')
            : undefined,
      icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      key: 'notes',
      id: 'tab-diag-notes',
      label: tx('メモ・AI', 'Notes & AI'),
      icon: <FileText className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  return (
    <div id="diagnosis-content" className="lg:col-span-7 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4">
      {/* Header */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <HeroIcon heroId={match.heroId} heroName={match.hero} heroImageMap={heroImageMap} size="md" />
            <div className="min-w-0">
              <h3 id="diag-hero" className="text-lg sm:text-xl font-bold text-white leading-snug">{heroDisp}</h3>
              <p className="text-xs text-slate-400">
                <strong className={isWin ? 'text-dl-vitality' : 'text-dl-danger'}>{isWin ? 'VICTORY' : 'DEFEAT'}</strong>
                {' · '}<span className="font-mono">{formatDurationMMSS(match)}</span>
                {' · '}{formatRoleShort(diag.heroRole.role, diag.heroRole.roleShortLabel)}
                {matchIndex === 0 ? tx(' · 最新の試合', ' · Latest') : ` · #${matchIndex + 1}`}
              </p>
            </div>
          </div>
          <div ref={moreMenuRef} className="relative flex items-center gap-2">
            <button
              id="btn-open-share-card"
              type="button"
              onClick={() => { trackEvent('share_card', lang); setShowShareModal(true); }}
              className="px-3 py-2 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber hover:text-white transition flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{tx('診断カード画像', 'Share Card PNG')}</span>
            </button>
            <button
              id="btn-diag-more"
              type="button"
              aria-expanded={showMoreMenu}
              aria-controls="diag-more-menu"
              onClick={() => setShowMoreMenu((v) => !v)}
              className="px-3 py-2 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber hover:text-white transition flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <span>{tx('その他', 'More')}</span>
              {showMoreMenu ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showMoreMenu && (
              <div
                id="diag-more-menu"
                className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 z-20 w-72 rounded-lg bg-dl-card border border-dl-border shadow-2xl py-1 text-xs text-slate-200"
              >
                <button id="btn-copy-prompt" type="button" onClick={handleCopy} className={menuItemClass}>
                  {copiedJustNow ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {copiedJustNow
                      ? tx('コピーしました', 'Copied!')
                      : tx('Geminiコーチング用プロンプトをコピー', 'Copy AI Coaching Prompt')}
                  </span>
                </button>
                {match.matchId && onShareMatch && (
                  <button
                    id="btn-share-match-diag"
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onShareMatch(match.matchId!, match.accountId);
                    }}
                    className={menuItemClass}
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{tx('結果URL共有', 'Share URL')}</span>
                  </button>
                )}
                {onFetchPlayerProfile &&
                  match.accountId &&
                  /^\d{4,}$/.test(match.accountId.trim()) && (
                    <button
                      id="btn-fetch-player-profile"
                      type="button"
                      disabled={isFetchingApi}
                      onClick={() => {
                        setShowMoreMenu(false);
                        onFetchPlayerProfile(match.accountId!.trim(), match.personaName);
                      }}
                      className={menuItemClass}
                    >
                      {isFetchingApi ? (
                        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                      ) : (
                        <UserSearch className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{tx('この人の戦績を取得', 'Load Player Stats')}</span>
                    </button>
                  )}
                <button
                  id="btn-open-award-catalog-diag"
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowAwardCatalog(true);
                  }}
                  className={menuItemClass}
                >
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {tx(
                      `称号・勲章一覧 (${ALL_AWARD_ICON_KEYS.length})`,
                      `All Titles (${ALL_AWARD_ICON_KEYS.length})`
                    )}
                  </span>
                </button>
                <p className="px-3 py-2 mt-1 border-t border-dl-border text-[11px] leading-relaxed text-slate-400 font-mono tabular-nums break-words">
                  {tx('記録日時', 'Recorded')}: {match.date}
                  {match.matchId ? ` · Match ID: ${match.matchId}` : ''}
                  {match.accountId
                    ? ` · ${match.personaName ? `${match.personaName} (${match.accountId})` : `Account: ${match.accountId}`}`
                    : ''}
                </p>
              </div>
            )}
          </div>
        </div>
        {matchTitles.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <AwardBadgeList badges={matchTitles} size="md" />
            <span className="text-[10px] text-slate-500 whitespace-nowrap">
              {tx('※ ホバー／タップで説明', '* Hover/tap for details')}
            </span>
          </div>
        )}
      </div>

      {/* Match stats: 4 main + minor row, with lobby ranks (when 12-player roster is loaded) */}
      <div className="rounded-lg bg-dl-card border border-dl-border">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-4 px-4 py-3.5">
          {mainStats.map((st) => (
            <div key={st.label} className="min-w-0">
              <span className="block text-[11px] text-slate-400">{st.label}</span>
              <span id={st.id} className="block text-base sm:text-lg font-bold font-mono tabular-nums text-white whitespace-nowrap">
                {st.value}
              </span>
              {st.note && <span className="block text-[11px] text-slate-400">{st.note}</span>}
            </div>
          ))}
        </div>
        <div className="px-4 py-2 border-t border-dl-border/70 text-[11px] text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
          {subStats.map((st) => (
            <span key={st.label} className="whitespace-nowrap">
              {st.label}{' '}
              <strong id={st.id} className="font-mono tabular-nums text-slate-200">{st.value}</strong>
            </span>
          ))}
          {rosterCtx && (
            <button
              id="btn-toggle-lobby-rank"
              type="button"
              aria-expanded={showLobbyDetail}
              aria-controls="lobby-rank-bar"
              onClick={() => setShowLobbyDetail((v) => !v)}
              className="ml-auto inline-flex items-center gap-0.5 py-0.5 font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              {tx('チーム比較', 'Team comparison')}
              {showLobbyDetail ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
        {rosterCtx && showLobbyDetail && (
          <div
            id="lobby-rank-bar"
            className="px-4 py-2.5 border-t border-dl-border/70 space-y-1.5 text-[11px] font-mono tabular-nums"
          >
            <div className="flex items-center gap-1.5 font-sans font-bold text-dl-spirit">
              <Medal className="w-3.5 h-3.5 shrink-0" />
              <span>
                {tx(
                  `ロビー内順位・チーム比較 (${rosterCtx.totalPlayers}人中)`,
                  `Lobby Ranks & Team Diff (${rosterCtx.totalPlayers} Players)`
                )}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-200">
              <span>
                {tx('ソウル', 'Souls')}{' '}
                <strong className="text-dl-amber">
                  {tx(`${rosterCtx.soulsRankAll}位`, `#${rosterCtx.soulsRankAll}`)}
                </strong>
                /{rosterCtx.totalPlayers}
                {tx('人', '')}
                <span className="text-slate-400">
                  {' '}
                  ({tx(`チーム${rosterCtx.soulsRankTeam}位`, `Team #${rosterCtx.soulsRankTeam}`)}·{rosterCtx.soulsSharePct}%)
                </span>
              </span>
              <span>
                {tx('対人Dmg', 'Hero Dmg')}{' '}
                <strong className="text-dl-spirit">
                  {tx(`チーム${rosterCtx.playerDmgRankTeam}位`, `Team #${rosterCtx.playerDmgRankTeam}`)}
                </strong>
                <span className="text-slate-400"> ({rosterCtx.playerDmgSharePct}%)</span>
              </span>
              <span>
                {tx('対Obj', 'Obj Dmg')}{' '}
                <strong className="text-dl-weapon">
                  {tx(`チーム${rosterCtx.objDmgRankTeam}位`, `Team #${rosterCtx.objDmgRankTeam}`)}
                </strong>
              </span>
              <span className={rosterCtx.playerTeamSoulDiff >= 0 ? 'text-dl-vitality font-bold' : 'text-dl-danger font-bold'}>
                {tx('チーム差', 'Team Diff')}{' '}
                {rosterCtx.playerTeamSoulDiff >= 0 ? `+${rosterCtx.playerTeamSoulDiff.toLocaleString()}` : rosterCtx.playerTeamSoulDiff.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Section Tabs (underlined row; 3x2 text grid where one row does not fit). Badge shows on the open tab. */}
      <div
        id="diagnosis-tabs"
        role="tablist"
        aria-label={tx('詳細分析タブ', 'Detailed analysis tabs')}
        className="grid grid-cols-3 md:flex lg:grid xl:flex border-b border-dl-border"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              id={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`px-1 py-2.5 -mb-px border-b-2 text-xs font-semibold transition flex flex-wrap items-center justify-center gap-x-1.5 min-w-0 md:flex-auto cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-dl-amber text-dl-amber'
                  : 'border-transparent text-slate-300 hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {isActive && tab.badge && (
                <span className="text-[10px] font-mono text-slate-400">{tab.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview (Slot Loadout + 5-Axis Radar + Contribution Verdict & Coaching) */}
      {activeTab === 'overview' && (
        <div id="auto-diagnosis-section" className="space-y-3">
          {/* Visual 9 Base + 3 Flex Slot Loadout & Walker Controls */}
          <SlotLoadoutPanel
            match={match}
            itemMap={itemMap}
            onUpdateMatch={onUpdateMatch}
            compact
          />

          {/* 5-Axis Performance Radar & Objective Capture Speed (Collapsible on Mobile) */}
          <div className="rounded-xl bg-dl-card/80 border border-dl-border overflow-hidden">
            <button
              id="btn-toggle-radar-section"
              type="button"
              aria-expanded={showRadarSection}
              onClick={() => setShowRadarSection((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-dl-panel/60 transition cursor-pointer"
            >
              <span className="text-xs font-bold text-white flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-dl-spirit shrink-0" />
                <span className="truncate">
                  {tx('5大指標レーダー ＆ オブジェクト速度', '5-Axis Radar & Objective Speed')}
                </span>
              </span>
              <span className="text-[11px] text-dl-spirit inline-flex items-center gap-0.5 font-semibold shrink-0">
                {showRadarSection ? (
                  <>
                    {tx('折りたたむ', 'Hide')}
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    {tx('表示する', 'Show')}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </span>
            </button>
            {showRadarSection && (
              <div className="p-2.5 sm:p-3 border-t border-dl-border/60">
                <MatchRadarChart match={match} diag={diag} recentAvgRadar={recentAvgRadar} />
              </div>
            )}
          </div>

          {/* Win/Loss Contribution & Team Context Card */}
          {(() => {
            const toneBadgeClass =
              contribution.verdictBadgeTone === 'vitality'
                ? 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/40'
                : contribution.verdictBadgeTone === 'spirit'
                  ? 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/40'
                  : contribution.verdictBadgeTone === 'danger'
                    ? 'bg-dl-danger/15 text-dl-danger border-dl-danger/40'
                    : 'bg-dl-amber/15 text-dl-amber border-dl-amber/40';
            const borderToneClass =
              contribution.verdictBadgeTone === 'vitality'
                ? 'border-dl-vitality/40'
                : contribution.verdictBadgeTone === 'spirit'
                  ? 'border-dl-spirit/40'
                  : contribution.verdictBadgeTone === 'danger'
                    ? 'border-dl-danger/40'
                    : 'border-dl-amber/40';

            return (
              <div
                id="match-contribution-card"
                className={`rounded-lg bg-dl-card border ${borderToneClass} overflow-hidden`}
              >
                <button
                  id="btn-toggle-contribution"
                  type="button"
                  aria-expanded={showContribution}
                  onClick={() => setShowContribution((v) => !v)}
                  className="w-full px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-dl-panel/60 transition cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Scale className="w-4 h-4 text-dl-amber shrink-0" />
                        <span className="text-xs font-bold text-white">
                          {contribution.isWin
                            ? tx('勝利寄与度 ＆ 味方運診断', 'Win Contribution & Team Context')
                            : tx('敗北寄与度 ＆ 味方運診断', 'Loss Factors & Team Context')}
                        </span>
                      </span>
                      <span
                        id="contribution-verdict-badge"
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${toneBadgeClass}`}
                      >
                        {contribution.verdictLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-dl-panel border border-dl-border text-slate-300">
                        {contribution.allyLuckLabel}
                      </span>
                    </div>
                    {!showContribution && (
                      <p className="text-[11px] text-slate-300 truncate mt-0.5">
                        {contribution.summaryHeadline}
                      </p>
                    )}
                  </div>
                  <span className="text-[11px] text-dl-spirit inline-flex items-center gap-0.5 font-semibold shrink-0">
                    {showContribution ? (
                      <>
                        {tx('折りたたむ', 'Hide')}
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        {tx('表示する', 'Show')}
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </span>
                </button>

                {showContribution && (
                  <div className="p-3.5 sm:p-4 space-y-3 border-t border-dl-border/60">
                    {/* Score & Self vs Teammate Split Gauge */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
                      <div className="sm:col-span-4 rounded-md bg-dl-panel/90 border border-dl-border/80 px-3 py-2 flex flex-col justify-center">
                        <span className="text-[10px] text-slate-400">
                          {contribution.isWin
                            ? tx('勝利寄与スコア', 'Win Impact Score')
                            : tx('個人の踏ん張り・貢献度', 'Personal Resilience Score')}
                        </span>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span
                            id="contribution-score-value"
                            className="text-lg font-bold font-mono tabular-nums text-dl-amber"
                          >
                            {contribution.contributionScore}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">/ {tx('100点', '100')}</span>
                        </div>
                      </div>

                      <div className="sm:col-span-8 rounded-md bg-dl-panel/90 border border-dl-border/80 px-3 py-2 space-y-1.5 flex flex-col justify-center">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                          <span className="text-dl-amber font-bold">
                            {tx(`あなたの影響 ${contribution.selfImpactPct}%`, `Your Impact ${contribution.selfImpactPct}%`)}
                          </span>
                          <span className="text-dl-spirit font-bold">
                            {tx(`味方・チーム運 ${contribution.teammateFactorPct}%`, `Team Factor ${contribution.teammateFactorPct}%`)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full overflow-hidden bg-dl-card flex border border-dl-border/80">
                          <div
                            style={{ width: `${contribution.selfImpactPct}%` }}
                            className="bg-dl-amber h-full transition-all"
                          />
                          <div
                            style={{ width: `${contribution.teammateFactorPct}%` }}
                            className="bg-dl-spirit h-full transition-all"
                          />
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {contribution.hasRosterData
                            ? tx(
                                `個人6指標(${contribution.personalScore}点) × チーム内シェア(${contribution.teamRankScore}点) × 味方5人の仕上がり(${contribution.allyQualityScore}点)から算出`,
                                `Calculated from personal metrics (${contribution.personalScore}) × team share (${contribution.teamRankScore}) × 5 allies' output (${contribution.allyQualityScore})`
                              )
                            : tx(
                                '個人6指標からの暫定判定（全12人データ読込でチームシェア＆味方5人の比較が反映されます）',
                                'Estimated from personal stats (load 12-player roster to factor in exact team shares)'
                              )}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-100 leading-relaxed font-medium">
                      {contribution.summaryHeadline}
                    </p>

                    {contribution.accountability && (() => {
                      const acc = contribution.accountability;
                      const myTeamLadder = contribution.isWin ? acc.winDrivers : acc.lossPlayers;
                      return (
                        <div
                          id="contribution-team-ladder"
                          className="rounded-md bg-dl-panel/80 border border-dl-border/80 p-3 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                            <span className="font-bold text-white">
                              {contribution.isWin
                                ? tx('勝利チーム6人の貢献ランキング', 'Winning Team Contribution Ranking (6 Players)')
                                : tx('敗北チーム6人の抗戦 ＆ 敗因ランキング', 'Losing Team Impact & Tough Matchup Breakdown (6 Players)')}
                            </span>
                            {acc.currentPlayerVerdict && (
                              <span
                                className={`font-mono font-bold ${
                                  acc.currentPlayerIsCulprit
                                    ? 'text-dl-danger'
                                    : acc.currentPlayerVerdict.result === 'Loss' &&
                                        acc.currentPlayerVerdict.teamRank <= 2
                                      ? 'text-dl-spirit'
                                      : 'text-dl-vitality'
                                }`}
                              >
                                {tx(
                                  `あなた: ${myTeamLadder.length}人中 第${acc.currentPlayerVerdict.teamRank}位 (${acc.currentPlayerVerdict.roleLabel})`,
                                  `You: #${acc.currentPlayerVerdict.teamRank} of ${myTeamLadder.length} (${acc.currentPlayerVerdict.roleLabel})`
                                )}
                              </span>
                            )}
                          </div>

                          {acc.currentPlayerResistanceSummary && (
                            <p
                              className={`text-[11px] leading-relaxed px-2.5 py-1.5 rounded border ${
                                acc.currentPlayerIsCulprit
                                  ? 'bg-dl-danger/10 border-dl-danger/35 text-rose-100'
                                  : acc.currentPlayerVerdict?.result === 'Loss' &&
                                      (acc.currentPlayerVerdict?.teamRank ?? 9) <= 2
                                    ? 'bg-dl-spirit/10 border-dl-spirit/35 text-sky-100'
                                    : 'bg-dl-card/70 border-dl-border/70 text-slate-200'
                              }`}
                            >
                              {acc.currentPlayerResistanceSummary}
                            </p>
                          )}

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                            {myTeamLadder.map((p) => {
                              const isCulprit =
                                p.roleKey === 'loss_culprit' || p.roleKey === 'win_carried';
                              const toneText =
                                p.roleKey === 'win_mvp' || p.roleKey === 'win_key'
                                  ? 'text-dl-vitality'
                                  : p.roleKey === 'loss_resisted' || p.roleKey === 'loss_fought'
                                    ? 'text-dl-spirit'
                                    : p.roleKey === 'loss_culprit'
                                      ? 'text-dl-danger'
                                      : p.roleKey === 'win_carried' || p.roleKey === 'loss_culprit_sub'
                                        ? 'text-dl-amber'
                                        : 'text-slate-300';
                              const barBg =
                                p.roleKey === 'loss_culprit'
                                  ? 'bg-dl-danger'
                                  : p.roleKey === 'win_carried' || p.roleKey === 'loss_culprit_sub'
                                    ? 'bg-dl-amber'
                                    : contribution.isWin
                                      ? 'bg-dl-vitality'
                                      : 'bg-dl-spirit';
                              const meterPct = isCulprit
                                ? p.burdenScore
                                : contribution.isWin
                                  ? p.impactScore
                                  : p.resistanceScore;
                              const canSwitch = Boolean(
                                onSelectParticipant && match.matchId && p.accountId && !p.isCurrentPlayer
                              );

                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  disabled={!canSwitch}
                                  onClick={() => {
                                    if (canSwitch && match.matchId && p.accountId) {
                                      onSelectParticipant!(match.matchId, p.accountId);
                                    }
                                  }}
                                  className={`text-left rounded border px-2.5 py-1.5 space-y-1 transition ${
                                    p.isCurrentPlayer
                                      ? 'bg-dl-card border-dl-amber text-white'
                                      : canSwitch
                                        ? 'bg-dl-card/55 border-dl-border/70 text-slate-200 hover:border-dl-spirit cursor-pointer'
                                        : 'bg-dl-card/55 border-dl-border/70 text-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className={`font-mono tabular-nums font-bold w-4 shrink-0 ${toneText}`}>
                                        #{p.teamRank}
                                      </span>
                                      <HeroIcon
                                        heroId={p.heroId}
                                        heroName={p.hero}
                                        heroImageMap={heroImageMap}
                                        size="xs"
                                      />
                                      <span className="font-semibold truncate">
                                        {formatHeroName(p.hero).split(' (')[0]}
                                        {p.isCurrentPlayer && (
                                          <span className="ml-1 text-dl-amber font-bold">
                                            {tx('[あなた]', '[YOU]')}
                                          </span>
                                        )}
                                      </span>
                                      <span className={`text-[9.5px] font-semibold shrink-0 ${toneText}`}>
                                        {p.roleLabel}
                                      </span>
                                    </div>
                                    <span className={`font-mono tabular-nums text-[10px] font-bold shrink-0 ${toneText}`}>
                                      {isCulprit
                                        ? tx(`負荷${p.burdenScore}`, `Pressure ${p.burdenScore}`)
                                        : contribution.isWin
                                          ? tx(`${p.impactScore}点`, `${p.impactScore} pts`)
                                          : tx(`抗戦${p.resistanceScore}`, `Effort ${p.resistanceScore}`)}
                                    </span>
                                  </div>
                                  <div className="h-1 w-full rounded-full bg-dl-panel overflow-hidden">
                                    <div className={`h-full ${barBg}`} style={{ width: `${meterPct}%` }} />
                                  </div>
                                  <div className="text-[9.5px] text-slate-400 truncate font-mono tabular-nums">
                                    {p.kills}/{p.deaths}/{p.assists} · {p.primaryReason}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    <ul className="space-y-1 text-[11px] text-slate-300 bg-dl-panel/70 rounded-md border border-dl-border/70 px-3 py-2">
                      {contribution.evidencePoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-dl-amber shrink-0">•</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <p className="text-slate-200 leading-relaxed">
                        <span className="font-bold text-dl-spirit">{tx('判定メモ: ', 'Verdict Note: ')}</span>
                        {contribution.nextMatchAdvice}
                      </p>
                      {!contribution.hasRosterData && match.matchId && (
                        <button
                          id="btn-load-roster-from-contribution"
                          type="button"
                          disabled={isLoadingRoster}
                          onClick={() => onLoadMatchRoster(match.matchId as string, match.accountId)}
                          className="px-2.5 py-1 rounded bg-dl-spirit text-black font-bold text-[10px] hover:opacity-90 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {isLoadingRoster ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                          <span>
                            {isLoadingRoster
                              ? tx('読込中...', 'Loading...')
                              : tx('全12人で味方運を精密判定', 'Load 12P Roster for Impact Split')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Hero Role, Situational Axis & Coaching Summary (Collapsible on Mobile) */}
          <div className="rounded-lg bg-dl-card/80 border border-dl-border overflow-hidden">
            <button
              id="btn-toggle-deep-summary"
              type="button"
              aria-expanded={showDeepSummary}
              onClick={() => setShowDeepSummary((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-dl-panel/60 transition cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Compass className="w-4 h-4 text-dl-amber shrink-0" />
                  <span className="text-xs font-bold text-white">
                    {tx('総合コーチング総括・状況適応軸', 'Coaching Summary & Role Context')}
                  </span>
                  <span
                    className={`hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      diag.heroBenchmark.isLiveApi
                        ? 'bg-dl-vitality/10 border-dl-vitality/35 text-dl-vitality'
                        : 'bg-dl-panel border-dl-border text-slate-300'
                    }`}
                  >
                    {diag.heroBenchmark.isLiveApi
                      ? tx('Deadlock API統計比較中', 'Live API Benchmarks')
                      : tx('ヒーロー別基準統計', 'Hero Baseline')}
                  </span>
                </div>
                {!showDeepSummary && (
                  <p className="text-[11px] text-slate-300 truncate mt-0.5">
                    {diag.coachingSummary.headline}
                  </p>
                )}
              </div>
              <span className="text-[11px] text-dl-spirit inline-flex items-center gap-0.5 font-semibold shrink-0">
                {showDeepSummary ? (
                  <>
                    {tx('折りたたむ', 'Hide')}
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    {tx('総括を開く', 'Show')}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </span>
            </button>

            {showDeepSummary && (
            <div className="p-3 pt-2.5 space-y-3 border-t border-dl-border/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-200">
                    {tx(
                      `自動パフォーマンス診断（${diag.heroRole.roleShortLabel}・同ヒーロー統計比較）`,
                      `Automated Performance Diagnosis (${diag.heroRole.roleShortLabel} · Hero Benchmark)`
                    )}
                  </h4>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {diag.mitigationPct !== null && (
                    <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-slate-300">
                      {tx(`被ダメ軽減率 ${diag.mitigationPct}%`, `Mitigation ${diag.mitigationPct}%`)}
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                      diag.heroBenchmark.isLiveApi
                        ? 'bg-dl-vitality/10 border-dl-vitality/35 text-dl-vitality'
                        : 'bg-dl-panel border-dl-border text-slate-300'
                    }`}
                  >
                    {diag.heroBenchmark.isLiveApi
                      ? tx('Deadlock API統計比較中', 'Live Deadlock API Benchmarks')
                      : tx('ヒーロー別基準統計で評価中', 'Role & Hero Baseline')}
                  </span>
                </div>
              </div>

          {/* Hero Role & Community Benchmark Banner */}
          <div
            id="hero-role-banner"
            className="rounded-lg bg-dl-card/90 border border-dl-spirit/35 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-dl-spirit/15 border border-dl-spirit/40 text-dl-spirit">
                  {diag.heroRole.roleLabel}
                </span>
                <span className="text-[11px] text-slate-200">{diag.heroRole.roleDescription}</span>
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {tx(
                  `同ヒーロー統計勝率 ${diag.heroBenchmark.winRatePct}% · 平均K/D/A ${diag.heroBenchmark.avgKills}/${diag.heroBenchmark.avgDeaths}/${diag.heroBenchmark.avgAssists}`,
                  `Hero Win Rate ${diag.heroBenchmark.winRatePct}% · Avg K/D/A ${diag.heroBenchmark.avgKills}/${diag.heroBenchmark.avgDeaths}/${diag.heroBenchmark.avgAssists}`
                )}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] pt-1 border-t border-dl-border/60">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400 font-semibold">{tx('キャラ適性:', 'Profile:')}</span>
                <span className="px-1.5 py-0.5 rounded bg-dl-panel border border-dl-border text-dl-amber">
                  {diag.heroRole.combatStyleLabel}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-dl-panel border border-dl-border text-slate-200">
                  {diag.heroRole.siegeCapabilityLabel}
                </span>
                {diag.heroRole.focusMetrics.map((metric) => (
                  <span
                    key={metric}
                    className="px-1.5 py-0.5 rounded bg-dl-panel border border-dl-border text-slate-300"
                  >
                    {metric}
                  </span>
                ))}
              </div>
              <span className="font-mono tabular-nums text-slate-400">
                {tx(
                  `平均目安: ${diag.heroBenchmark.spmBenchmark.toLocaleString()}/分 · 対人 ${diag.heroBenchmark.heroDmgPerMinBenchmark.toLocaleString()}/分 · 対物 ${diag.heroBenchmark.objDmgPerMinBenchmark}/分`,
                  `Targets: ${diag.heroBenchmark.spmBenchmark.toLocaleString()}/m · Hero ${diag.heroBenchmark.heroDmgPerMinBenchmark.toLocaleString()}/m · Obj ${diag.heroBenchmark.objDmgPerMinBenchmark}/m`
                )}
              </span>
            </div>
          </div>

          {/* Situational Disadvantage & Survival-vs-Aggression Trade-off Axis */}
          {(() => {
            const ax = diag.situationalAxis;
            const envTone =
              ax.environmentKey === 'heavy_disadvantage'
                ? 'border-dl-danger/45 bg-dl-danger/10 text-dl-danger'
                : ax.environmentKey === 'moderate_disadvantage'
                  ? 'border-dl-amber/45 bg-dl-amber/10 text-dl-amber'
                  : ax.environmentKey === 'advantage'
                    ? 'border-dl-vitality/45 bg-dl-vitality/10 text-dl-vitality'
                    : 'border-dl-spirit/40 bg-dl-spirit/10 text-dl-spirit';
            return (
              <div
                id="situational-tradeoff-card"
                className="rounded-lg bg-dl-card border border-dl-border p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Scale className="w-4 h-4 text-dl-spirit shrink-0" />
                    <h5 className="text-xs font-bold text-white">
                      {tx('状況適応・生存規律 vs 攻めリスク評価軸', 'Situational Discipline vs Risk Tradeoff')}
                    </h5>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${envTone}`}>
                      {ax.environmentLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getGradeBadgeClasses(ax.postureGrade)}`}
                    >
                      {ax.postureGrade} ({ax.postureLabel})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-md bg-dl-panel/80 border border-dl-border/70 p-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        {tx('生存・デス損失抑止', 'Survival & Death Control')}
                      </span>
                      <span className="font-mono font-bold text-dl-vitality">{ax.survivalScore}/100</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-dl-card overflow-hidden">
                      <div
                        className="h-full bg-dl-vitality rounded-full"
                        style={{ width: `${ax.survivalScore}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-mono text-slate-300">
                      {tx(`10分デス ${diag.dpm10.toFixed(2)}`, `Deaths/10m ${diag.dpm10.toFixed(2)}`)}
                      {ax.myDeathSharePct !== null
                        ? tx(` · チームデス占有 ${ax.myDeathSharePct}%`, ` · Death Share ${ax.myDeathSharePct}%`)
                        : ''}
                    </p>
                  </div>

                  <div className="rounded-md bg-dl-panel/80 border border-dl-border/70 p-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        {tx('火力・対物リスク投入', 'Damage & Aggression Risk')}
                      </span>
                      <span className="font-mono font-bold text-dl-amber">{ax.aggressionRiskScore}/100</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-dl-card overflow-hidden">
                      <div
                        className="h-full bg-dl-amber rounded-full"
                        style={{ width: `${ax.aggressionRiskScore}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-mono text-slate-300">
                      {tx(
                        `1死与ダメ ${diag.dmgPerDeath.toLocaleString()} (基準 ${ax.heroExpectedDmgPerDeath.toLocaleString()})`,
                        `Dmg/Death ${diag.dmgPerDeath.toLocaleString()} (Target ${ax.heroExpectedDmgPerDeath.toLocaleString()})`
                      )}
                    </p>
                  </div>

                  <div className="rounded-md bg-dl-panel/80 border border-dl-border/70 p-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        {tx('1デス効率・チーム関与', 'Dmg/Death Ratio & KP')}
                      </span>
                      <span className="font-mono font-bold text-dl-spirit">
                        {Math.round(ax.dmgPerDeathRatio * 100)}%
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-slate-200 leading-snug">
                      {ax.hasRosterContext
                        ? tx(
                            `KP ${ax.myKillParticipationPct}% · 与ダメシェア ${ax.myDmgSharePct}%`,
                            `KP ${ax.myKillParticipationPct}% · Dmg Share ${ax.myDmgSharePct}%`
                          )
                        : ax.postureBadge}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate" title={ax.environmentSummary}>
                      {ax.environmentSummary}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{ax.tradeoffSummary}</p>
                <p className="text-[11px] text-slate-400 leading-relaxed">{ax.heroCapabilityNote}</p>
                <div className="rounded bg-dl-panel/85 border-l-2 border-dl-amber/80 px-2.5 py-1.5 text-[11px] text-slate-200 leading-relaxed">
                  <span className="font-bold text-dl-amber">{tx('状況踏まえた次戦方針: ', 'Situational Gameplan: ')}</span>
                  {ax.tacticalAdvice}
                </div>
              </div>
            );
          })()}

          {/* Overall Coaching Summary & Bottleneck Plan */}
          <div
            id="coaching-summary-card"
            className="rounded-lg bg-dl-card border border-dl-amber/35 p-3.5 sm:p-4 space-y-3"
          >
            <div className="space-y-2.5">
              <p className="text-xs sm:text-sm font-bold text-white leading-relaxed">
                {diag.coachingSummary.headline}
              </p>

              {diag.coachingSummary.winningConditionFocus && (
                <div className="rounded-md bg-dl-spirit/10 border border-dl-spirit/35 px-3 py-2 flex items-start gap-2 text-[11px]">
                  <Compass className="w-3.5 h-3.5 text-dl-spirit shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-dl-spirit">
                      {tx('勝率最大化フォーカス・総合方針', 'Win-Rate Focus & Strategy')}
                    </span>
                    <p className="text-slate-100 leading-relaxed mt-0.5">
                      {diag.coachingSummary.winningConditionFocus}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-md bg-dl-danger/10 border border-dl-danger/30 px-2.5 py-2 flex items-start gap-2">
                  <Target className="w-3.5 h-3.5 text-dl-danger shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-[10px] font-bold text-dl-danger">
                      {tx('最重要ボトルネック', 'Primary Bottleneck')}
                    </span>
                    <span className="text-slate-200">{diag.coachingSummary.primaryBottleneck}</span>
                  </div>
                </div>
                <div className="rounded-md bg-dl-vitality/10 border border-dl-vitality/30 px-2.5 py-2 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-dl-vitality shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold text-dl-vitality">
                      {tx('今試合の明確な強み', 'Key Strengths')}
                    </span>
                    <div className="flex flex-wrap gap-1.5 mt-0.5">
                      {diag.coachingSummary.strengths.length > 0 ? (
                        diag.coachingSummary.strengths.map((s) => (
                          <span
                            key={s}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-dl-panel border border-dl-vitality/30 text-slate-200"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-300">
                          {tx(
                            '突出した強み指標なし（基礎指標から立て直し優先）',
                            'No standout highs — focus on core consistency first'
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {diag.coachingSummary.keyTakeaways && diag.coachingSummary.keyTakeaways.length > 0 && (
                <div className="rounded-md bg-dl-panel/70 border border-dl-border/80 px-3 py-2 space-y-1">
                  <span className="block text-[10px] font-bold text-dl-amber">
                    {tx(
                      '多角的コーチング総括（デス効率・実戦還元・試合状況の統合所見）',
                      'Multi-Angle Coaching Takeaways'
                    )}
                  </span>
                  <ul className="space-y-1 text-[11px] text-slate-200 leading-relaxed">
                    {diag.coachingSummary.keyTakeaways.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-dl-amber font-bold shrink-0">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-dl-border/70 space-y-1.5">
              <span className="block text-[10px] font-bold text-dl-amber">
                {tx(
                  `次の試合で意識すべき時間帯別コーチングプラン（${diag.heroRole.roleShortLabel}向け）`,
                  `Phase-by-Phase Next Match Action Plan (${diag.heroRole.roleShortLabel})`
                )}
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {diag.coachingSummary.nextMatchActions.map((step) => (
                  <div
                    key={step.phase}
                    className="rounded-md bg-dl-panel/80 border border-dl-border/80 p-2.5 space-y-1"
                  >
                    <span className="block text-[10px] font-bold text-dl-spirit">{step.phase}</span>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{step.action}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          </div>
            )}
          </div>

          {/* Compact 6-Metric Grade Summary Card (links directly to dedicated 6 Metrics tab) */}
          <div id="overview-metrics-summary" className="rounded-lg bg-dl-card/80 border border-dl-border p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-6 w-6 rounded-md bg-dl-amber/15 border border-dl-amber/30 flex items-center justify-center shrink-0">
                  <BarChart2 className="w-3.5 h-3.5 text-dl-amber" />
                </div>
                <span className="text-xs font-bold text-white">
                  {tx('6指標サマリー', '6-Metric Summary')}
                </span>
              </div>
              <button
                id="btn-open-metrics-tab"
                type="button"
                onClick={() => setActiveTab('metrics')}
                className="shrink-0 px-2.5 py-1 rounded-md bg-dl-spirit/15 border border-dl-spirit/50 text-[11px] font-bold text-dl-spirit hover:bg-dl-spirit hover:text-black transition cursor-pointer whitespace-nowrap"
              >
                {tx('6指標詳細タブで開く →', 'Open 6 Metrics →')}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {diag.cards.map((c) => (
                <button
                  key={`summary-${c.title}`}
                  type="button"
                  onClick={() => setActiveTab('metrics')}
                  className="rounded-md bg-dl-panel/75 hover:bg-dl-panel border border-dl-border/80 hover:border-dl-spirit/50 px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition cursor-pointer min-w-0"
                >
                  <span className="text-[11px] text-slate-200 font-medium truncate">
                    {c.title}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 ${getGradeBadgeClasses(c.level)}`}
                  >
                    {c.level}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Jump Strip to Build, Scoreboard & Counter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-dl-card/70 border border-dl-border px-3.5 py-2.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              {buildEval.available ? (
                <>
                  <span className="font-semibold text-slate-200">{tx('ビルド適正度:', 'Build Score:')}</span>
                  <span
                    id="overview-build-pct"
                    className={`font-mono font-bold px-2 py-0.5 rounded border ${
                      buildEval.buildVerdictTone === 'vitality'
                        ? 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/40'
                        : buildEval.buildVerdictTone === 'spirit'
                          ? 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/40'
                          : buildEval.buildVerdictTone === 'danger'
                            ? 'bg-dl-danger/15 text-dl-danger border-dl-danger/40'
                            : 'bg-dl-amber/15 text-dl-amber border-dl-amber/40'
                    }`}
                  >
                    {buildEval.buildCorrectnessPct}% {!isEn ? `· ${buildEval.buildVerdictLabel}` : ''}
                  </span>
                </>
              ) : (
                <span>
                  {tx(
                    '購入順タイムライン・12人スコアボード・敵ビルド対策もタブから確認できます。',
                    'Check item timelines, the 12-player scoreboard, and enemy counters via the tabs above.'
                  )}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('build')}
                className="px-2.5 py-1 rounded bg-dl-panel border border-dl-border text-dl-amber hover:border-dl-amber transition cursor-pointer font-semibold"
              >
                {tx('スロット・ビルドを見る →', 'View Slots & Build →')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('scoreboard')}
                className="px-2.5 py-1 rounded bg-dl-panel border border-dl-border text-dl-spirit hover:border-dl-spirit transition cursor-pointer font-semibold"
              >
                {tx('12人・レーン戦を見る →', '12P & Lane Matchup →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Dedicated Detailed 6-Metric Diagnosis */}
      {activeTab === 'metrics' && (
        <div id="detailed-metrics-section" className="space-y-3">
          <div className="rounded-lg bg-dl-card/80 border border-dl-border px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-7 w-7 rounded-md bg-dl-amber/15 border border-dl-amber/30 flex items-center justify-center shrink-0">
                <BarChart2 className="w-4 h-4 text-dl-amber" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-white leading-tight">
                  {tx(
                    `6指標の詳細診断（${diag.heroRole.roleShortLabel}基準）`,
                    `Detailed 6-Metric Diagnosis (${formatRoleShort(diag.heroRole.role, diag.heroRole.roleShortLabel)} Benchmark)`
                  )}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                  {tx(
                    '各指標の数値根拠・多角的評価ポイント・次戦アクションチェックリストを確認できます。',
                    'Review metric breakdowns, key factors, and next-match action checklists.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-wrap shrink-0">
              {diag.cards.map((c) => (
                <span
                  key={`pill-${c.title}`}
                  title={c.title}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${getGradeBadgeClasses(c.level)}`}
                >
                  {c.level}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {diag.cards.map((c) => (
              <div key={c.title} className="rounded-lg bg-dl-card border border-dl-border p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{c.title}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${getGradeBadgeClasses(c.level)}`}>
                      {c.grade}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-dl-amber">
                    {c.metricSummary}
                  </div>
                  {c.benchmarkNote && (
                    <div className="text-[10px] font-mono tabular-nums text-slate-400">
                      {tx('比較:', 'Bench:')} {c.benchmarkNote}
                    </div>
                  )}

                  {c.subMetrics && c.subMetrics.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      {c.subMetrics.map((sm) => {
                        const toneClass =
                          sm.tone === 'good'
                            ? 'text-dl-vitality'
                            : sm.tone === 'warn'
                              ? 'text-dl-amber'
                              : sm.tone === 'bad'
                                ? 'text-dl-danger'
                                : 'text-slate-200';
                        return (
                          <div
                            key={sm.label}
                            className="rounded bg-dl-panel/85 border border-dl-border/70 px-2 py-1 flex items-center justify-between gap-1.5 text-[10px]"
                          >
                            <span className="text-slate-400 truncate">{sm.label}</span>
                            <span className={`font-mono font-semibold tabular-nums shrink-0 ${toneClass}`}>
                              {sm.value}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-xs text-slate-300 leading-relaxed">{c.desc}</p>

                  {c.diagnosisFactors && c.diagnosisFactors.length > 0 && (
                    <div className="rounded bg-dl-panel/70 border border-dl-border/60 px-2.5 py-1.5 space-y-1">
                      <span className="block text-[10px] font-bold text-slate-300">
                        {tx('多角的評価ポイント', 'Key Factors')}
                      </span>
                      <ul className="space-y-0.5 text-[10px] text-slate-300 leading-relaxed">
                        {c.diagnosisFactors.map((factor, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-1.5">
                            <span className="text-dl-amber shrink-0">▪</span>
                            <span>{factor}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="rounded bg-dl-panel/85 border-l-2 border-dl-spirit/80 px-2.5 py-2 space-y-1.5 text-[11px] text-slate-200 leading-relaxed">
                  <div>
                    <span className="font-bold text-dl-spirit">{tx('次戦アクション: ', 'Next Action: ')}</span>
                    {c.coachingTip}
                  </div>
                  {c.actionChecklist && c.actionChecklist.length > 0 && (
                    <ul className="space-y-1 pt-1 border-t border-dl-border/50 text-[10px] text-slate-300">
                      {c.actionChecklist.map((step, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-1.5">
                          <Check className="w-3 h-3 text-dl-spirit shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Slot Loadout, Purchase Timeline & Item Build Evaluation */}
      {activeTab === 'build' && (
        <div className="space-y-4">
          {/* Primary Visual 9 Base + 3 Flex Slot Loadout */}
          <SlotLoadoutPanel
            match={match}
            itemMap={itemMap}
            onUpdateMatch={onUpdateMatch}
          />

          {/* Purchased Build Card (Timeline vs Status Toggle) */}
          <div className="bg-dl-card/70 border border-dl-border rounded-lg p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-xs font-bold text-white">
                  {tx('購入順タイムライン・装備履歴', 'Purchase Timeline & Item History')}
                </p>
                <button
                  type="button"
                  disabled={isSyncingDict}
                  onClick={onSyncDictionaries}
                  className="px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-[10px] text-dl-spirit hover:border-dl-spirit transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingDict ? 'animate-spin' : ''}`} />
                  {tx('アイテム名再解決', 'Resync Item Names')}
                </button>
              </div>

              {/* View Mode Switcher */}
              <div className="inline-flex rounded-md bg-dl-panel border border-dl-border p-0.5 text-[11px]">
                <button
                  id="btn-build-view-timeline"
                  type="button"
                  onClick={() => setBuildViewMode('timeline')}
                  className={`px-2.5 py-1 rounded flex items-center gap-1 font-semibold transition cursor-pointer ${
                    buildViewMode === 'timeline'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {tx('購入順タイムライン', 'Timeline')}
                </button>
                <button
                  id="btn-build-view-status"
                  type="button"
                  onClick={() => setBuildViewMode('status')}
                  className={`px-2.5 py-1 rounded flex items-center gap-1 font-semibold transition cursor-pointer ${
                    buildViewMode === 'status'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ListFilter className="w-3 h-3" />
                  {tx('状態別一覧', 'By Status')}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>{isEn ? 'Shop item dictionary active' : dictStatusNote}</span>
              <div className="flex items-center gap-3 text-[10px]">
                <span className="text-dl-weapon">{tx('武器 (Weapon)', 'Weapon')}</span>
                <span className="text-dl-vitality">{tx('バイタリティ (Vitality)', 'Vitality')}</span>
                <span className="text-dl-spirit">{tx('スピリット (Spirit)', 'Spirit')}</span>
              </div>
            </div>

            {buildViewMode === 'timeline' ? (
              <div id="build-timeline-view" className="space-y-3 pt-1">
                {timeline.milestones.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {timeline.milestones.map((ms) => (
                      <div
                        key={ms.label}
                        className="rounded-md bg-dl-panel border border-dl-amber/30 px-2.5 py-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]"
                      >
                        <span className="text-[10px] font-bold text-dl-amber whitespace-nowrap">{ms.label}</span>
                        <span className="font-mono tabular-nums text-white font-bold whitespace-nowrap">
                          @{formatSecondsMMSS(ms.timeS)}
                        </span>
                        <span className="text-slate-300 truncate max-w-[190px]">{ms.itemName}</span>
                      </div>
                    ))}
                  </div>
                )}

                {timeline.phases.length > 0 ? (
                  <div className="space-y-3">
                    {timeline.phases.map((phase) => (
                      <div key={phase.phase} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-dl-spirit">{phase.label}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {tx(`${phase.items.length}件`, `${phase.items.length}`)}
                          </span>
                        </div>
                        <div className="border-l-2 border-dl-border pl-3 space-y-1.5">
                          {phase.items.map((item, idx) => (
                            <div
                              key={`${phase.phase}-${item.name}-${idx}`}
                              className="rounded-md bg-dl-panel/85 border border-dl-border/80 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${getSlotDotClass(item.slot)}`} />
                                <span className="font-mono tabular-nums text-[11px] font-bold text-dl-amber shrink-0 min-w-[46px]">
                                  {item.buyTimeS !== null ? formatSecondsMMSS(item.buyTimeS) : '--:--'}
                                </span>
                                <ItemIcon
                                  itemMap={itemMap}
                                  itemId={item.itemId}
                                  name={item.name}
                                  slot={item.slot}
                                  size="sm"
                                />
                                <span
                                  className={`px-2 py-0.5 rounded border text-[11px] font-medium truncate max-w-[230px] ${getSlotAccentClasses(
                                    item.slot
                                  )} ${item.status === 'sold' ? 'line-through opacity-75' : ''}`}
                                >
                                  {item.name}
                                </span>
                                {item.isBroker ? (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-semibold shrink-0">
                                    {tx('🎁 0ソウル', '🎁 Broker (0)')}
                                  </span>
                                ) : item.cost > 0 ? (
                                  <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                                    {item.cost.toLocaleString()}
                                  </span>
                                ) : null}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {item.tier > 0 && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-dl-card border border-dl-border text-slate-300">
                                    T{item.tier}
                                  </span>
                                )}
                                {item.status === 'active' ? (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-dl-vitality/15 text-dl-vitality border border-dl-vitality/30">
                                    {tx('装備中', 'Equipped')}
                                  </span>
                                ) : item.status === 'upgraded' ? (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-dl-spirit/15 text-dl-spirit border border-dl-spirit/30 font-mono tabular-nums">
                                    {item.soldTimeS
                                      ? `${formatSecondsMMSS(item.soldTimeS)} ${tx('強化済', 'Upg')}`
                                      : tx('上位強化済', 'Upgraded')}
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-dl-danger/15 text-dl-danger border border-dl-danger/30 font-mono tabular-nums">
                                    {item.soldTimeS
                                      ? `${formatSecondsMMSS(item.soldTimeS)} ${tx('売却', 'Sold')}`
                                      : tx('途中売却', 'Sold')}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-2">
                    {tx(
                      'この試合のアイテム購入履歴は記録されていません。',
                      'No item purchase history recorded for this match.'
                    )}
                  </p>
                )}
              </div>
            ) : (
              <div id="build-status-view" className="space-y-3 pt-1">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                    {tx('最終所持ビルド（装備中）', 'Final Equipped Build')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeItems.length > 0 ? activeItems : [tx('最終所持アイテムなし', 'No equipped items')]).map((it, idx) =>
                      renderItemChip(it, idx, 'active')
                    )}
                  </div>
                </div>

                {upgradedItems.length > 0 && (
                  <div className="pt-2 border-t border-dl-border/70">
                    <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                      {tx('上位アイテムへアップグレード済み', 'Upgraded to Higher Tier')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {upgradedItems.map((it, idx) => renderItemChip(it, idx, 'upgraded'))}
                    </div>
                  </div>
                )}

                {soldItems.length > 0 && (
                  <div className="pt-2 border-t border-dl-border/70">
                    <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                      {tx('途中売却アイテム', 'Sold Mid-Game Items')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {soldItems.map((it, idx) => renderItemChip(it, idx, 'sold'))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Item Build Evaluation Card */}
          <div id="build-evaluation-section" className="bg-dl-card border border-dl-border rounded-lg p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-xs font-bold text-white">
                  {tx('アイテムビルド自動評価', 'Automated Item Build Evaluation')}
                </h4>
                {buildEval.available && (
                  <span className="text-[11px] text-slate-300 font-medium">
                    · {buildEval.archetype}
                  </span>
                )}
              </div>
              <span
                id="build-eval-grade"
                className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${getGradeBadgeClasses(buildEval.grade)}`}
              >
                {buildEval.gradeLabel}
              </span>
            </div>

            {buildEval.available && (
              <>
                {/* Objective At-a-Glance Build Correctness % Banner */}
                {(() => {
                  const toneBorder =
                    buildEval.buildVerdictTone === 'vitality'
                      ? 'border-dl-vitality/45 bg-dl-vitality/8'
                      : buildEval.buildVerdictTone === 'spirit'
                        ? 'border-dl-spirit/45 bg-dl-spirit/8'
                        : buildEval.buildVerdictTone === 'danger'
                          ? 'border-dl-danger/45 bg-dl-danger/8'
                          : 'border-dl-amber/45 bg-dl-amber/8';
                  const toneText =
                    buildEval.buildVerdictTone === 'vitality'
                      ? 'text-dl-vitality'
                      : buildEval.buildVerdictTone === 'spirit'
                        ? 'text-dl-spirit'
                        : buildEval.buildVerdictTone === 'danger'
                          ? 'text-dl-danger'
                          : 'text-dl-amber';
                  const toneBadge =
                    buildEval.buildVerdictTone === 'vitality'
                      ? 'bg-dl-vitality/20 text-dl-vitality border-dl-vitality/40'
                      : buildEval.buildVerdictTone === 'spirit'
                        ? 'bg-dl-spirit/20 text-dl-spirit border-dl-spirit/40'
                        : buildEval.buildVerdictTone === 'danger'
                          ? 'bg-dl-danger/20 text-dl-danger border-dl-danger/40'
                          : 'bg-dl-amber/20 text-dl-amber border-dl-amber/40';

                  return (
                    <div id="build-verdict-banner" className={`rounded-lg border p-3.5 space-y-3 ${toneBorder}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3">
                          <div className="rounded-md bg-dl-panel border border-dl-border px-3 py-1.5 text-center shrink-0">
                            <span className="block text-[9px] font-semibold text-slate-400">
                              {tx('ビルド適正度', 'Build Score')}
                            </span>
                            <span
                              id="build-correctness-pct"
                              className={`text-xl font-bold font-mono tabular-nums ${toneText}`}
                            >
                              {buildEval.buildCorrectnessPct}%
                            </span>
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                id="build-verdict-label"
                                className={`px-2 py-0.5 rounded text-[11px] font-bold border ${toneBadge}`}
                              >
                                {buildEval.buildVerdictLabel}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                                  buildEval.usedHeroItemApiStats
                                    ? 'bg-dl-vitality/10 text-dl-vitality border-dl-vitality/30'
                                    : 'bg-dl-panel text-slate-400 border-dl-border'
                                }`}
                              >
                                {buildEval.usedHeroItemApiStats
                                  ? tx('APIヒーロー統計照合済み', 'Verified vs Hero API Stats')
                                  : tx('構造・経済・ロール基準', 'Structure & Economy Baseline')}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-200 leading-relaxed">
                              {buildEval.buildVerdictSummary}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* 4 Objective Pillars */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {buildEval.objectivePillars.map((pillar) => {
                          const barColor =
                            pillar.scorePct >= 80
                              ? 'bg-dl-vitality'
                              : pillar.scorePct >= 65
                                ? 'bg-dl-spirit'
                                : pillar.scorePct >= 50
                                  ? 'bg-dl-amber'
                                  : 'bg-dl-danger';
                          const textColor =
                            pillar.scorePct >= 80
                              ? 'text-dl-vitality'
                              : pillar.scorePct >= 65
                                ? 'text-dl-spirit'
                                : pillar.scorePct >= 50
                                  ? 'text-dl-amber'
                                  : 'text-dl-danger';

                          return (
                            <div
                              key={pillar.key}
                              className="rounded-md bg-dl-panel/90 border border-dl-border/80 px-2.5 py-2 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-slate-200 truncate">
                                  {pillar.label}
                                  <span className="ml-1 text-[9px] font-mono text-slate-400">
                                    ({tx(`比重${pillar.weightPct}%`, `Weight ${pillar.weightPct}%`)})
                                  </span>
                                </span>
                                <span className={`font-mono font-bold tabular-nums shrink-0 ${textColor}`}>
                                  {pillar.scorePct}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full overflow-hidden bg-dl-card border border-dl-border/60">
                                <div style={{ width: `${pillar.scorePct}%` }} className={`h-full ${barColor}`} />
                              </div>
                              <p className="text-[10px] text-slate-400 leading-snug">{pillar.detail}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="bg-dl-panel rounded-md p-2.5 border border-dl-border/80">
                    <span className="block text-[10px] text-slate-400">
                      {tx('装備総額 / 変換率', 'Build Value / Efficiency')}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-dl-amber">
                      {buildEval.totalEquippedCost > 0
                        ? `${buildEval.totalEquippedCost.toLocaleString()} (${buildEval.soulEfficiencyPct}%)`
                        : tx(`${buildEval.equippedCount}枠 (価格未取得)`, `${buildEval.equippedCount} items (no cost)`)}
                    </span>
                  </div>
                  <div className="bg-dl-panel rounded-md p-2.5 border border-dl-border/80">
                    <span className="block text-[10px] text-slate-400">
                      {tx('枠構成 / 売買履歴', 'Items / Trade History')}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-white">
                      {tx(
                        `${buildEval.equippedCount}装備 · ${buildEval.upgradedCount}強化 · ${buildEval.soldCount}売`,
                        `${buildEval.equippedCount} Eq · ${buildEval.upgradedCount} Upg · ${buildEval.soldCount} Sold`
                      )}
                    </span>
                  </div>
                  <div className="bg-dl-panel rounded-md p-2.5 border border-dl-border/80">
                    <span className="block text-[10px] text-slate-400">
                      {tx('ティア内訳', 'Tier Breakdown')}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-200">
                      T4:{buildEval.tierCounts.t4} / T3:{buildEval.tierCounts.t3} / T2:{buildEval.tierCounts.t2} / T1:{buildEval.tierCounts.t1}
                    </span>
                  </div>
                  <div className="bg-dl-panel rounded-md p-2.5 border border-dl-border/80">
                    <span className="block text-[10px] text-slate-400">
                      {tx('スパイク到達 / アクティブ', 'Spike Timing / Actives')}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-dl-spirit">
                      {buildEval.firstT3BuyS !== null
                        ? `T3@${formatSecondsMMSS(buildEval.firstT3BuyS)}`
                        : tx('時刻未記録', 'No timing')}
                      {buildEval.firstT4BuyS !== null ? ` · T4@${formatSecondsMMSS(buildEval.firstT4BuyS)}` : ''}
                      {` · Act:${buildEval.activeItemCount}`}
                    </span>
                  </div>
                </div>

                {(() => {
                  const totalKnownSpend =
                    buildEval.slotSpend.weapon + buildEval.slotSpend.vitality + buildEval.slotSpend.spirit;
                  const totalKnownCount =
                    buildEval.slotCounts.weapon + buildEval.slotCounts.vitality + buildEval.slotCounts.spirit;
                  const basisW = totalKnownSpend > 0 ? buildEval.slotSpend.weapon : buildEval.slotCounts.weapon;
                  const basisV = totalKnownSpend > 0 ? buildEval.slotSpend.vitality : buildEval.slotCounts.vitality;
                  const basisS = totalKnownSpend > 0 ? buildEval.slotSpend.spirit : buildEval.slotCounts.spirit;
                  const basisSum = basisW + basisV + basisS;

                  if (basisSum === 0 && totalKnownCount === 0) return null;

                  const wPct = Math.round((basisW / basisSum) * 100);
                  const vPct = Math.round((basisV / basisSum) * 100);
                  const sPct = Math.max(0, 100 - wPct - vPct);

                  return (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                        <span className="text-dl-weapon">
                          Weapon {buildEval.slotCounts.weapon}{tx('枠', '')} ({wPct}%)
                        </span>
                        <span className="text-dl-vitality">
                          Vitality {buildEval.slotCounts.vitality}{tx('枠', '')} ({vPct}%)
                        </span>
                        <span className="text-dl-spirit">
                          Spirit {buildEval.slotCounts.spirit}{tx('枠', '')} ({sPct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full overflow-hidden bg-dl-panel flex border border-dl-border/70">
                        {wPct > 0 && <div style={{ width: `${wPct}%` }} className="bg-dl-weapon h-full" />}
                        {vPct > 0 && <div style={{ width: `${vPct}%` }} className="bg-dl-vitality h-full" />}
                        {sPct > 0 && <div style={{ width: `${sPct}%` }} className="bg-dl-spirit h-full" />}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[10px]">
                        <span className={buildEval.hasDefenseOrCounter ? 'text-dl-vitality' : 'text-slate-500'}>
                          {buildEval.hasDefenseOrCounter
                            ? tx('✓ 自衛・耐久対策あり', '✓ Defense / Counter online')
                            : tx('－ 自衛・対策枠なし', '－ No Defense / Counter')}
                        </span>
                        <span className={buildEval.hasAntiHealOrControl ? 'text-dl-vitality' : 'text-slate-500'}>
                          {buildEval.hasAntiHealOrControl
                            ? tx('✓ 回復阻害/CCあり', '✓ Anti-Heal / CC online')
                            : tx('－ 回復阻害/CCなし', '－ No Anti-Heal / CC')}
                        </span>
                        <span className={buildEval.hasMobility ? 'text-dl-vitality' : 'text-slate-500'}>
                          {buildEval.hasMobility
                            ? tx('✓ 機動力装備あり', '✓ Mobility item online')
                            : tx('－ 機動力装備なし', '－ No Mobility item')}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}

            {/* Per-Item Objective Check (API Hero Item Stats) */}
            {buildEval.available && buildEval.equippedItemStats.length > 0 && (
              <details
                id="equipped-item-stats-details"
                open
                className="rounded-md bg-dl-panel/65 border border-dl-border/80 px-3 py-2"
              >
                <summary className="cursor-pointer text-[11px] font-semibold text-white select-none flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {tx(
                      `装備別 客観データチェック（${buildEval.equippedItemStats.length}枠 · 適正◎ ${buildEval.equippedItemStats.filter((s) => s.verdict === 'optimal').length} / 標準 ${buildEval.equippedItemStats.filter((s) => s.verdict === 'standard').length} / 要見直し ${buildEval.equippedItemStats.filter((s) => s.verdict === 'questionable').length}）`,
                      `Per-Item Data Audit (${buildEval.equippedItemStats.length} items · Optimal ${buildEval.equippedItemStats.filter((s) => s.verdict === 'optimal').length} / Standard ${buildEval.equippedItemStats.filter((s) => s.verdict === 'standard').length} / Review ${buildEval.equippedItemStats.filter((s) => s.verdict === 'questionable').length})`
                    )}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {buildEval.usedHeroItemApiStats
                      ? tx('勝率は同Tier平均との差で補正', 'Win rate adjusted vs same-Tier avg')
                      : tx('ヒーロー統計読込で勝率比較を表示', 'Load hero API stats for win-rate delta')}
                  </span>
                </summary>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {buildEval.equippedItemStats.map((st, idx) => {
                    const verdictChipClass =
                      st.verdict === 'optimal'
                        ? 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/40'
                        : st.verdict === 'questionable'
                          ? 'bg-dl-danger/15 text-dl-danger border-dl-danger/40'
                          : 'bg-dl-card text-slate-300 border-dl-border';
                    return (
                      <div
                        key={`${st.name}-${idx}`}
                        className="rounded bg-dl-card/85 border border-dl-border/80 px-2.5 py-1.5 space-y-1 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] font-medium truncate max-w-[215px] ${getSlotAccentClasses(
                              st.slot
                            )}`}
                          >
                            <ItemIcon itemMap={itemMap} name={st.name} slot={st.slot} size="xs" />
                            <span className="truncate">{st.name}</span>
                          </span>
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${verdictChipClass}`}>
                            {st.verdict === 'optimal' ? tx('○ ', '✓ ') : st.verdict === 'questionable' ? tx('△ ', '! ') : tx('・', '· ')}
                            {st.verdictLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400">
                          <span>{st.note}</span>
                          {st.heroWinRatePct !== null && (
                            <span className="font-mono tabular-nums text-slate-300 shrink-0">
                              {tx(`勝率${st.heroWinRatePct}%`, `WR ${st.heroWinRatePct}%`)}
                              {st.avgBuyTimeS !== null ? ` · ${tx('平均', 'Avg')}@${formatSecondsMMSS(st.avgBuyTimeS)}` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </details>
            )}

            {/* Evaluation Insights */}
            <div className="space-y-2">
              {buildEval.insights.map((ins, i) => {
                const borderClass =
                  ins.kind === 'good'
                    ? 'border-dl-vitality/30 bg-dl-vitality/8'
                    : ins.kind === 'warn'
                      ? 'border-dl-danger/35 bg-dl-danger/8'
                      : 'border-dl-amber/30 bg-dl-amber/8';
                const iconColor =
                  ins.kind === 'good'
                    ? 'text-dl-vitality'
                    : ins.kind === 'warn'
                      ? 'text-dl-danger'
                      : 'text-dl-amber';
                return (
                  <div key={`${ins.title}-${i}`} className={`rounded-md border p-2.5 text-xs space-y-1 ${borderClass}`}>
                    <div className={`font-bold flex items-center gap-1.5 ${iconColor}`}>
                      {ins.kind === 'good' ? (
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      ) : ins.kind === 'warn' ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{ins.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{ins.detail}</p>
                  </div>
                );
              })}
            </div>

            {/* Late-Game Item Replacement Suggestions */}
            {buildEval.available &&
              (buildEval.lateGameReplacements.length > 0 ||
                getDurationSeconds(match) >= 24 * 60 ||
                match.souls >= 26000) && (
                <div id="late-game-replacements-section" className="pt-3 border-t border-dl-border/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <ArrowRightLeft className="w-3.5 h-3.5 text-dl-amber shrink-0" />
                      <h5 className="text-xs font-bold text-white">
                        {tx('終盤の枠整理・入れ替え候補', 'Late-Game Slot Optimization & Upgrades')}
                      </h5>
                    </div>
                    {buildEval.lateGameReplacements.length > 0 && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-dl-amber/15 text-dl-amber border border-dl-amber/30">
                        {tx(
                          `売却・置換候補 ${buildEval.lateGameReplacements.length}件`,
                          `${buildEval.lateGameReplacements.length} Upgrade Candidates`
                        )}
                      </span>
                    )}
                  </div>

                  {buildEval.lateGameReplacements.length > 0 ? (
                    <div className="space-y-3">
                      {buildEval.lateGameReplacements.map((rep, idx) => (
                        <div
                          key={`${rep.currentItemName}-${idx}`}
                          className="rounded-md bg-dl-panel/85 border border-dl-border p-3 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                  rep.priority === 'high'
                                    ? 'bg-dl-danger/15 text-dl-danger border-dl-danger/35'
                                    : 'bg-dl-amber/15 text-dl-amber border-dl-amber/35'
                                }`}
                              >
                                {rep.priority === 'high'
                                  ? tx('売却優先', 'Priority Swap')
                                  : tx('置換検討', 'Consider Swap')}
                              </span>
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-300 line-through decoration-slate-400/80">
                                <ItemIcon itemMap={itemMap} name={rep.currentItemName} slot={rep.currentCategory} size="xs" />
                                <span>{rep.currentItemName}</span>
                                <span className="text-[10px] font-mono text-slate-400 no-underline inline-block">
                                  ({rep.currentCost.toLocaleString()})
                                </span>
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-dl-amber shrink-0" />
                              <span className="text-[10px] text-slate-400">
                                {tx(`推奨代替 ${rep.replacementDetails.length}件`, `${rep.replacementDetails.length} Options`)}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-[11px] leading-relaxed">
                            <p className="text-slate-200">
                              <span className="font-semibold text-dl-spirit">{tx('上位入替の根拠: ', 'Why Upgrade: ')}</span>
                              {rep.reason}
                            </p>
                            <p className="text-amber-200/90 bg-dl-amber/8 border-l-2 border-dl-amber/70 pl-2.5 py-1 rounded-r">
                              <span className="font-semibold text-dl-amber">{tx('手放す際の注意点: ', 'Sell Tradeoff: ')}</span>
                              {rep.tradeoff}
                            </p>
                          </div>

                          <div className="space-y-1.5 pt-1 border-t border-dl-border/60">
                            <p className="text-[10px] font-semibold text-slate-400">
                              {tx('代替候補ごとの採用根拠', 'Recommended Upgrades')}
                            </p>
                            <div className="space-y-1.5">
                              {rep.replacementDetails.map((opt) => {
                                const badgeClasses =
                                  opt.category === 'weapon'
                                    ? 'bg-dl-weapon/12 border-dl-weapon/40 text-dl-weapon'
                                    : opt.category === 'spirit'
                                      ? 'bg-dl-spirit/12 border-dl-spirit/40 text-dl-spirit'
                                      : 'bg-dl-vitality/12 border-dl-vitality/40 text-dl-vitality';
                                return (
                                  <div
                                    key={opt.name}
                                    className="rounded bg-dl-card/70 border border-dl-border/70 px-2.5 py-1.5 flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-2.5"
                                  >
                                    <span
                                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 self-start ${badgeClasses}`}
                                    >
                                      <ItemIcon itemMap={itemMap} name={opt.name} slot={opt.category} size="xs" />
                                      <span>{opt.name}</span>
                                      <span className="text-[10px] font-mono opacity-80">
                                        ({opt.cost.toLocaleString()})
                                      </span>
                                    </span>
                                    <span className="text-[11px] text-slate-300 leading-relaxed">
                                      {opt.rationale}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-dl-vitality bg-dl-vitality/8 border border-dl-vitality/25 rounded-md px-2.5 py-2">
                      {tx(
                        '終盤の枠整理チェック: 最終装備に売却・入替を急ぐべき低ティア装備（800〜1,600帯）は残っていません。',
                        'Late-game check passed: No low-tier (800–1,600) items remain that urgently need replacing.'
                      )}
                    </p>
                  )}

                  <details id="category-scaling-guide" className="rounded-md bg-dl-panel/60 border border-dl-border/80 px-3 py-2">
                    <summary className="cursor-pointer text-[11px] font-semibold text-dl-amber select-none">
                      {tx(
                        'ガン・バイタル・スピリット別：なぜ終盤に高い装備へ替えるべきか / 手放すと困る性能一覧',
                        'Category Scaling Guide (Weapon / Vitality / Spirit Late-Game Swaps)'
                      )}
                    </summary>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5">
                      {categoryPrinciples.map((guide) => {
                        const accentClass =
                          guide.category === 'weapon'
                            ? 'text-dl-weapon border-dl-weapon/30'
                            : guide.category === 'vitality'
                              ? 'text-dl-vitality border-dl-vitality/30'
                              : 'text-dl-spirit border-dl-spirit/30';
                        return (
                          <div
                            key={guide.category}
                            className={`rounded-md bg-dl-card/80 border p-2.5 space-y-1.5 text-[11px] leading-relaxed ${accentClass}`}
                          >
                            <div className="font-bold">{guide.title}</div>
                            <p className="text-slate-200">
                              <span className="font-semibold text-white">{tx('スケーリング根拠: ', 'Why Scale: ')}</span>
                              {guide.whyScale}
                            </p>
                            <p className="text-amber-200/90">
                              <span className="font-semibold text-dl-amber">{tx('売却時に落ちやすい性能: ', 'Sell Caution: ')}</span>
                              {guide.sellCaution}
                            </p>
                            <p className="text-slate-300">
                              <span className="font-semibold text-dl-vitality">{tx('失敗しない入替基準: ', 'Safe Swap Rule: ')}</span>
                              {guide.keepOrUpgradeTip}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                </div>
              )}
          </div>
        </div>
      )}

      {/* TAB 3: 12-Player Scoreboard & Auto-Detected Lane Matchup */}
      {activeTab === 'scoreboard' && (
        <Suspense
          fallback={
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-dl-spirit" />
              <span>{tx('12人スコアボードを読み込み中...', 'Loading 12-player scoreboard...')}</span>
            </div>
          }
        >
          <DiagnosisScoreboardTab
            match={match}
            rosterRecords={rosterRecords}
            heroImageMap={heroImageMap}
            isLoadingRoster={isLoadingRoster}
            onLoadMatchRoster={onLoadMatchRoster}
            onSelectParticipant={onSelectParticipant}
          />
        </Suspense>
      )}

      {/* TAB 4: Enemy Team Build Analysis & Counter Recommendations */}
      {activeTab === 'counters' && (
        <div id="enemy-counters-section" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-dl-amber shrink-0" />
              <h4 className="text-xs font-bold text-white">
                {tx('敵チームのビルド分析・カウンター装備提案', 'Enemy Team Build & Counter-Item Analysis')}
              </h4>
            </div>
            {rosterRecords && enemyCounters.length > 0 && (
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded bg-dl-danger/15 text-dl-danger border border-dl-danger/35">
                  {tx(`対策優先 ${highSeverityCount}件`, `High Priority: ${highSeverityCount}`)}
                </span>
                <span className="px-2 py-0.5 rounded bg-dl-amber/15 text-dl-amber border border-dl-amber/35">
                  {tx(`未対策脅威 ${unequippedCounterCount}件`, `Uncountered: ${unequippedCounterCount}`)}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-md bg-dl-card/80 border border-dl-border/80 px-3 py-2 text-[11px] text-slate-300 leading-relaxed">
            {isEn ? (
              <>
                Counter picks tailored to your role (<span className="font-bold text-dl-spirit">{diag.heroRole.roleShortLabel}</span>), your Weapon / Vitality / Spirit investment, and Deadlock API hero item win rates.
              </>
            ) : (
              <>
                あなたのロール「<span className="font-bold text-dl-spirit">{diag.heroRole.roleShortLabel}</span>」と現在の投資軸（Weapon / Vitality / Spirit）および Deadlock APIのヒーロー別アイテム統計を参照し、固定の防具だけに偏らない最適カウンターを選出しています。
              </>
            )}
          </div>

          {!match.matchId ? (
            <div className="rounded-lg bg-dl-card border border-dl-border p-5 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-200">
                {tx('Match ID がないデータでは敵ビルドを取得できません', '12-Player Match ID Required for Enemy Counters')}
              </p>
              <p className="text-[11px] text-slate-400">
                {tx(
                  'Steam ID または Match ID から試合を取得すると、敵6人の実際の購入アイテムを解析してカウンター装備を自動提案します。',
                  'Fetch any match by Player Name, Steam ID, or Match ID to analyze enemy items and recommend role-tailored counters.'
                )}
              </p>
            </div>
          ) : !rosterRecords ? (
            <div className="rounded-lg bg-dl-card border border-dl-spirit/35 p-5 text-center space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-bold text-white">
                  {tx('敵チームのビルドデータを読み込むと自動提案を表示します', 'Load Enemy Team Builds for Counter Suggestions')}
                </p>
                <p className="text-[11px] text-slate-400">
                  {tx(
                    `Match ID: ${match.matchId} の全12人分の装備を取得し、敵の回復・銃火力・スキルバースト・CC・機動力を分析します。`,
                    `Fetches all 12 players' items for Match ID ${match.matchId} to detect enemy sustain, gun carries, spirit burst, CC, and mobility.`
                  )}
                </p>
              </div>
              <button
                id="btn-load-roster-from-counters"
                type="button"
                disabled={isLoadingRoster}
                onClick={() => onLoadMatchRoster(match.matchId as string, match.accountId)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-dl-spirit text-black hover:opacity-90 transition cursor-pointer disabled:opacity-50"
              >
                {isLoadingRoster ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>
                  {isLoadingRoster
                    ? tx('敵ビルドを取得中...', 'Loading Enemy Builds...')
                    : tx('全12人のビルドを取得してカウンター分析する', 'Fetch 12P Roster & Analyze Counters')}
                </span>
              </button>
            </div>
          ) : enemyCounters.length === 0 ? (
            <div className="rounded-lg bg-dl-card border border-dl-vitality/30 p-4 text-xs text-dl-vitality">
              {tx(
                '敵6人のビルドから突出した対策必須脅威は検出されませんでした。汎用的なコア火力・耐久強化を優先してください。',
                'No extreme single-category enemy threat detected. Prioritize your core damage and defensive scaling.'
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {enemyCounters.map((threat) => {
                const threatSolved = threat.counters.some((c) => c.alreadyOwned);
                return (
                  <div
                    key={threat.id}
                    className="rounded-lg bg-dl-card border border-dl-border p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            threat.severity === 'high'
                              ? 'bg-dl-danger/15 text-dl-danger border-dl-danger/40'
                              : 'bg-dl-amber/15 text-dl-amber border-dl-amber/40'
                          }`}
                        >
                          {threat.severity === 'high' ? tx('対策優先', 'High Priority') : tx('注意', 'Watch')}
                        </span>
                        <h5 className="text-xs sm:text-sm font-bold text-white">{threat.threatTitle}</h5>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          threatSolved
                            ? 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/35'
                            : 'bg-dl-panel text-slate-300 border-dl-border'
                        }`}
                      >
                        {threatSolved
                          ? tx('✓ 対策枠を所持済み', '✓ Counter Equipped')
                          : tx('対策枠の追加を推奨', 'Counter Recommended')}
                      </span>
                    </div>

                    {/* Matched Enemy Triggers */}
                    <div className="rounded-md bg-dl-panel/80 border border-dl-border/80 p-2.5 space-y-1.5">
                      <p className="text-[10px] font-semibold text-slate-400">{threat.triggerSummary}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {threat.matchedEnemies.map((enemy) => (
                          <div
                            key={`${threat.id}-${enemy.hero}-${enemy.personaName || ''}`}
                            className="rounded bg-dl-card border border-dl-border px-2 py-1 text-[11px] flex flex-wrap items-center gap-1.5"
                          >
                            <HeroIcon heroName={enemy.hero} heroImageMap={heroImageMap} size="xs" />
                            <span className="font-bold text-white">
                              {formatHeroName(enemy.hero).split(' (')[0]}
                              {enemy.personaName ? ` (${enemy.personaName})` : ''}
                            </span>
                            <span className="text-slate-400 text-[10px]">· {enemy.triggers.join(' / ')}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Counter Recommendations */}
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-semibold text-slate-400">
                        {tx(
                          `${diag.heroRole.roleShortLabel}・現在ビルド向けの推奨カウンター候補`,
                          `Recommended Counters for ${diag.heroRole.roleShortLabel}`
                        )}
                      </p>
                      <div className="space-y-1.5">
                        {threat.counters.map((counter) => (
                          <div
                            key={`${threat.id}-${counter.name}`}
                            className={`rounded-md border px-2.5 py-2 space-y-1.5 ${
                              counter.alreadyOwned
                                ? 'bg-dl-vitality/8 border-dl-vitality/30'
                                : 'bg-dl-panel/75 border-dl-border/80'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium ${getSlotAccentClasses(
                                    counter.category
                                  )}`}
                                >
                                  <ItemIcon
                                    itemMap={itemMap}
                                    itemId={counter.itemId}
                                    name={counter.name}
                                    slot={counter.category}
                                    size="xs"
                                  />
                                  <span>{counter.name}</span>
                                  <span className="text-[10px] font-mono opacity-80">
                                    ({counter.cost.toLocaleString()})
                                  </span>
                                </span>
                                {counter.alreadyOwned ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dl-vitality/20 text-dl-vitality border border-dl-vitality/40 text-[10px] font-bold">
                                    <Check className="w-3 h-3" />
                                    {tx('既に装備済み', 'Equipped')}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-dl-amber/15 text-dl-amber border border-dl-amber/35 text-[10px] font-bold">
                                    {tx('未所持・導入推奨', 'Recommended')}
                                  </span>
                                )}
                                {counter.fitTag && !counter.alreadyOwned && (
                                  <span className="px-1.5 py-0.5 rounded bg-dl-spirit/15 text-dl-spirit border border-dl-spirit/35 text-[10px] font-semibold">
                                    {counter.fitTag}
                                  </span>
                                )}
                              </div>
                              {counter.heroWinRatePct !== null && counter.heroWinRatePct !== undefined && (
                                <span className="text-[10px] font-mono tabular-nums text-slate-400">
                                  {tx(`統計勝率 ${counter.heroWinRatePct}%`, `WR ${counter.heroWinRatePct}%`)}
                                  {counter.wrDeltaVsTierPct !== null && counter.wrDeltaVsTierPct !== undefined
                                    ? ` (${tx('同Tier比', 'vs Tier')} ${counter.wrDeltaVsTierPct >= 0 ? '+' : ''}${counter.wrDeltaVsTierPct}%)`
                                    : ''}
                                  {counter.pickRatePct !== null && counter.pickRatePct !== undefined
                                    ? ` · ${tx(`採用${counter.pickRatePct}%`, `Pick ${counter.pickRatePct}%`)}`
                                    : ''}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">{counter.reason}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Memo, Prompt & Raw JSON */}
      {activeTab === 'notes' && (
        <div className="space-y-4">
          {/* Editable Reflection Memo */}
          <div className="bg-dl-card/70 border border-dl-border rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-300">{tx('振り返りメモ', 'Review Notes')}</p>
              {!isEditingMemo && (
                <button
                  type="button"
                  onClick={() => setIsEditingMemo(true)}
                  className="text-[11px] text-dl-spirit hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  {tx('メモを編集', 'Edit Note')}
                </button>
              )}
            </div>
            {isEditingMemo ? (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={memoDraft}
                  onChange={(e) => setMemoDraft(e.target.value)}
                  aria-label={tx('振り返りメモ編集', 'Edit review note')}
                  className="w-full rounded-md bg-dl-panel border border-dl-border px-3 py-2 text-xs text-white focus:border-dl-amber focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingMemo(false);
                      setMemoDraft(match.memo);
                    }}
                    className="px-3 py-1 rounded text-xs text-slate-300 bg-dl-panel border border-dl-border cursor-pointer"
                  >
                    {tx('キャンセル', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveMemo}
                    className="px-3 py-1 rounded text-xs font-bold text-black bg-dl-amber cursor-pointer"
                  >
                    {tx('保存', 'Save')}
                  </button>
                </div>
              </div>
            ) : (
              <p id="diag-memo" className="text-xs text-slate-200 leading-relaxed">
                {displayMemo || tx('メモなし', 'No notes')}
              </p>
            )}
          </div>

          {/* Coaching Prompt Preview */}
          <div className="bg-dl-bg border border-dl-border rounded-lg p-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-dl-amber">
                {tx(
                  '生成されたGeminiコーチング用プロンプト（チャット欄にそのまま貼り付け可能）',
                  'Generated AI Coaching Prompt (Ready to paste into Gemini / ChatGPT)'
                )}
              </span>
            </div>
            <textarea
              id="prompt-preview-text"
              readOnly
              rows={8}
              value={promptText}
              aria-label={tx('生成されたGeminiコーチング用プロンプト', 'Generated AI coaching prompt')}
              className="w-full bg-transparent text-xs text-slate-300 focus:outline-none resize-y leading-relaxed"
            />
          </div>

          {/* Raw JSON Inspector */}
          <details className="bg-dl-bg border border-dl-border rounded-lg p-3">
            <summary className="cursor-pointer text-[11px] font-semibold text-slate-400 select-none">
              {tx('生データ（JSON / 順序メタ情報）を確認する', 'Inspect Raw Match JSON & Metadata')}
            </summary>
            <pre className="mt-2 max-h-44 overflow-auto text-[11px] font-mono text-slate-400 bg-dl-panel p-2.5 rounded border border-dl-border/70">
              {JSON.stringify(
                {
                  id: match.id,
                  matchId: match.matchId,
                  timestamp: match.timestamp,
                  hero: match.hero,
                  heroId: match.heroId,
                  durationSec: getDurationSeconds(match),
                  items: match.items,
                  rawSource: match.rawSource || null,
                },
                null,
                2
              )}
            </pre>
          </details>
        </div>
      )}

      {showShareModal && (
        <Suspense fallback={null}>
          <ShareCardModal
            match={match}
            diag={diag}
            contribution={contribution}
            matchTitles={matchTitles}
            recentAvgRadar={recentAvgRadar}
            onClose={() => setShowShareModal(false)}
            onToast={onToast}
          />
        </Suspense>
      )}

      {showAwardCatalog && (
        <AwardCatalogModal
          initialScope="match"
          earnedIds={new Set(matchTitles.map((b) => b.id))}
          onClose={() => setShowAwardCatalog(false)}
        />
      )}
    </div>
  );
};
