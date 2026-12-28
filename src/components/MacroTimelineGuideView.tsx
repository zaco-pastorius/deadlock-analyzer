import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Compass,
  Crosshair,
  Map as MapIcon,
  Search,
  Shield,
  Target,
  Users,
} from 'lucide-react';
import {
  getMacroGuideData,
  type DecisionSituationKey,
  type MacroPhaseKey,
  type ObjectiveCategoryFilter,
} from '../data/macroGuideData';
import type { MatchRecord } from '../types/deadlock';
import { formatDurationMMSS, getDurationSeconds } from '../utils/deadlockLogic';
import { ObjectiveIcon } from './DeadlockIcons';
import { MapObjectivesGuide } from './MapObjectivesGuide';
import { MicroGuideSection } from './MicroGuideSection';
import { useI18n } from '../i18n';

interface MacroTimelineGuideViewProps {
  selectedMatch: MatchRecord | null;
  onJumpToAnalyzer?: () => void;
}

const OBJECTIVE_FILTERS: { key: ObjectiveCategoryFilter; label: string; enLabel: string }[] = [
  { key: 'all', label: 'すべて', enLabel: 'All' },
  { key: 'early', label: '序盤資源 (0–5分)', enLabel: 'Early (0–5m)' },
  { key: 'mid', label: '中盤バフ・中立', enLabel: 'Mid Buffs & Neutrals' },
  { key: 'major', label: '重要オブジェクト', enLabel: 'Major Objectives' },
];

const SITUATION_OPTIONS: {
  key: DecisionSituationKey;
  label: string;
  enLabel: string;
  sub: string;
  enSub: string;
}[] = [
  { key: 'ahead', label: '有利・リード時', enLabel: 'Ahead / Leading', sub: 'スノーボール変換', enSub: 'Snowball Conversion' },
  { key: 'even', label: '互角・膠着時', enLabel: 'Even / Stalemate', sub: '二択と視界管理', enSub: 'Split Pressure & Vision' },
  { key: 'behind', label: '不利・逆転狙い', enLabel: 'Behind / Comeback', sub: '事故防止と壺/ボス', enSub: 'Defense & Urn/Boss' },
  { key: 'respawn', label: 'デス後・復帰時', enLabel: 'Post-Death / Respawn', sub: '動線とロス最小化', enSub: 'Routing & Recovery' },
];

type GuideView = 'timeline' | 'objectives' | 'micro';

const GUIDE_VIEWS: {
  key: GuideView;
  icon: typeof Clock;
  label: string;
  enLabel: string;
  sub: string;
  enSub: string;
}[] = [
  { key: 'timeline', icon: Clock, label: '時間帯と判断', enLabel: 'Timeline', sub: 'いつ何をするか', enSub: 'What to do and when' },
  { key: 'objectives', icon: MapIcon, label: 'バフ・ボス', enLabel: 'Buffs & Bosses', sub: '橋バフ・ミッドボス・壺', enSub: 'Bridge buffs, Mid Boss, Urn' },
  { key: 'micro', icon: Crosshair, label: 'ミクロ', enLabel: 'Micro', sub: '対面と操作の技術', enSub: 'Mechanics and duels' },
];

function readViewFromHash(): GuideView {
  if (typeof window === 'undefined') return 'timeline';
  const hash = window.location.hash.replace('#', '');
  return hash === 'objectives' || hash === 'micro' ? hash : 'timeline';
}

export const MacroTimelineGuideView: React.FC<MacroTimelineGuideViewProps> = ({
  selectedMatch,
  onJumpToAnalyzer,
}) => {
  const { lang, tx, isEn, formatHeroName } = useI18n();
  const [view, setView] = useState<GuideView>(readViewFromHash);
  const [selectedMinute, setSelectedMinute] = useState<number>(8);
  const [walkerCount, setWalkerCount] = useState<number>(1);
  const [lanePlayersCount, setLanePlayersCount] = useState<number>(2);
  const [objCategory, setObjCategory] = useState<ObjectiveCategoryFilter>('all');
  const [objSearch, setObjSearch] = useState<string>('');
  const [situation, setSituation] = useState<DecisionSituationKey>('ahead');

  useEffect(() => {
    const onHashChange = () => setView(readViewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const selectView = (next: GuideView) => {
    setView(next);
    const { pathname, search } = window.location;
    window.history.replaceState(
      window.history.state,
      '',
      `${pathname}${search}${next === 'timeline' ? '' : `#${next}`}`
    );
  };

  const {
    phases,
    milestones,
    objectives,
    soulSharingTiers,
    structureProgression,
    decisionPlays,
  } = useMemo(() => getMacroGuideData(lang), [lang]);

  const activePhase = useMemo(() => {
    return (
      phases.find((p) => selectedMinute >= p.startMin && selectedMinute < p.endMin) ||
      phases[phases.length - 1]
    );
  }, [phases, selectedMinute]);

  const activeMilestone = useMemo(() => {
    const passed = milestones.filter((m) => m.minute <= selectedMinute);
    return passed[passed.length - 1] || milestones[0];
  }, [milestones, selectedMinute]);

  const unlockedAtSelectedMinute = useMemo(() => {
    return objectives.filter((o) => o.firstSpawnMin <= selectedMinute);
  }, [objectives, selectedMinute]);

  const nextSpawnEvent = useMemo(() => {
    const upcoming = milestones.find((m) => m.minute > selectedMinute);
    return upcoming || null;
  }, [milestones, selectedMinute]);

  const selectedSoulTier = useMemo(() => {
    return soulSharingTiers.find((t) => t.players === lanePlayersCount) || soulSharingTiers[1];
  }, [soulSharingTiers, lanePlayersCount]);

  const filteredObjectives = useMemo(() => {
    const q = objSearch.trim().toLowerCase();
    return objectives.filter((item) => {
      if (objCategory !== 'all' && item.category !== objCategory) return false;
      if (q) {
        const hay = `${item.name} ${item.enName} ${item.rewardSummary} ${item.meaning} ${item.howToTake} ${item.proTip}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [objectives, objCategory, objSearch]);

  const filteredPlays = useMemo(
    () => decisionPlays.filter((p) => p.situation === situation),
    [decisionPlays, situation]
  );

  const selectedMatchMinutes = selectedMatch
    ? Math.max(1, Math.min(40, Math.round(getDurationSeconds(selectedMatch) / 60)))
    : null;

  const totalItemSlots = 9 + walkerCount;

  const formatMinuteDisplay = (min: number) => `${String(min).padStart(2, '0')}:00`;

  const getPhaseLabelColor = (phase: MacroPhaseKey) => {
    switch (phase) {
      case 'early':
        return 'text-dl-vitality';
      case 'mid_transition':
        return 'text-dl-amber';
      case 'mid_objective':
        return 'text-dl-spirit';
      case 'late':
        return 'text-dl-weapon';
    }
  };

  return (
    <section id="macro-timeline-guide-view" className="space-y-6">
      <div
        className="grid grid-cols-3 gap-2"
        role="tablist"
        aria-label={tx('ガイドの種類', 'Guide sections')}
      >
        {GUIDE_VIEWS.map((item) => {
          const active = view === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              id={`guide-view-${item.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectView(item.key)}
              className={`px-2 sm:px-4 py-2.5 rounded-lg border text-left transition cursor-pointer min-w-0 ${
                active
                  ? 'bg-dl-amber text-black border-dl-amber'
                  : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs sm:text-sm font-bold">
                <Icon className="hidden sm:block w-4 h-4 shrink-0" />
                <span>{isEn ? item.enLabel : item.label}</span>
              </div>
              <div className={`hidden sm:block mt-0.5 text-[11px] ${active ? 'text-black/80' : 'text-slate-400'}`}>
                {isEn ? item.enSub : item.sub}
              </div>
            </button>
          );
        })}
      </div>

      {view === 'micro' && <MicroGuideSection />}

      {view === 'timeline' && (
        <>
      {/* 1. Interactive Match Time Scrubber & Phase Navigator */}
      <div className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-dl-border/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MapIcon className="w-4 h-4 text-dl-amber shrink-0" />
              <h2 className="text-base sm:text-lg font-bold text-white">
                {tx(
                  'マップ・マクロ仕様 ＆ 時間帯タイムラインガイド',
                  'Deadlock Map Macro & Match Timeline Guide'
                )}
              </h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
              {tx(
                '試合時間の経過で解禁されるオブジェクト・ソウル分配効率・WalkerによるFlexスロット解放・勝敗を分けるマクロ判断を1画面で確認できます。',
                'Explore spawn timers, soul-sharing math, Walker Flex Slot unlocks, and phase-by-phase macro decision frameworks in one interactive view.'
              )}
            </p>
          </div>

          {selectedMatch && selectedMatchMinutes !== null && (
            <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
              <span className="text-slate-400 font-mono tabular-nums">
                {tx('選択中の試合:', 'Selected Match:')}{' '}
                <strong className="text-white">
                  {isEn ? formatHeroName(selectedMatch.hero) : selectedMatch.hero.split(' (')[0]}
                </strong>{' '}
                · {formatDurationMMSS(selectedMatch)}
              </span>
              <button
                type="button"
                id="btn-sync-match-minute"
                onClick={() => setSelectedMinute(selectedMatchMinutes)}
                className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-amber/50 text-dl-amber hover:bg-dl-amber hover:text-black font-semibold transition cursor-pointer whitespace-nowrap"
              >
                {tx(`試合時間 (${selectedMatchMinutes}分) に合わせる`, `Sync to ${selectedMatchMinutes}m`)}
              </button>
              {onJumpToAnalyzer && (
                <button
                  type="button"
                  onClick={onJumpToAnalyzer}
                  className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-300 hover:text-white transition cursor-pointer whitespace-nowrap"
                >
                  {tx('試合診断へ戻る', 'Back to Analyzer')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Phase Quick Tabs */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 gap-2"
          role="tablist"
          aria-label={tx('時間帯フェーズ切替', 'Match phase selector')}
        >
          {phases.map((phase) => {
            const isCurrent = activePhase.key === phase.key;
            return (
              <button
                key={phase.key}
                id={`macro-phase-tab-${phase.key}`}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => setSelectedMinute(phase.startMin)}
                className={`text-left px-3.5 py-2.5 rounded-lg border transition cursor-pointer ${
                  isCurrent
                    ? 'bg-dl-amber text-black border-dl-amber'
                    : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="truncate">{phase.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] shrink-0 ${
                      isCurrent ? 'text-black/80' : 'text-dl-amber'
                    }`}
                  >
                    {phase.timeRange}
                  </span>
                </div>
                <p
                  className={`mt-1 text-[11px] line-clamp-1 ${
                    isCurrent ? 'text-black/80 font-medium' : 'text-slate-400'
                  }`}
                >
                  {phase.coreGoal}
                </p>
              </button>
            );
          })}
        </div>

        {/* Interactive Time Scrubber */}
        <div className="bg-dl-card border border-dl-border rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-baseline gap-3">
              <span className="text-xs font-semibold text-slate-400">
                {tx('経過時間シミュレーター', 'Match Time Simulator')}
              </span>
              <span
                id="macro-selected-time"
                className="text-2xl font-bold font-mono tabular-nums text-dl-amber"
              >
                {formatMinuteDisplay(selectedMinute)}
              </span>
              <span className={`text-xs font-bold ${getPhaseLabelColor(activePhase.key)}`}>
                {activePhase.label}
              </span>
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {tx(
                `解禁済みオブジェクト ${unlockedAtSelectedMinute.length} / ${objectives.length}種`,
                `Active Objectives: ${unlockedAtSelectedMinute.length} / ${objectives.length}`
              )}
              {nextSpawnEvent
                ? tx(
                    ` · 次イベント ${nextSpawnEvent.timeLabel} (${nextSpawnEvent.title})`,
                    ` · Next: ${nextSpawnEvent.timeLabel} (${nextSpawnEvent.title})`
                  )
                : tx(' · 終盤フル解禁帯', ' · All Objectives Active')}
            </div>
          </div>

          <div className="space-y-2">
            <input
              id="macro-minute-slider"
              type="range"
              min={0}
              max={35}
              step={1}
              value={selectedMinute}
              onChange={(e) => setSelectedMinute(Number(e.target.value))}
              aria-label={tx('試合経過時間（分）を選択', 'Select match minute')}
              className="w-full accent-[#d99b26] cursor-pointer"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {milestones.map((ms) => {
                const isSelected = activeMilestone.id === ms.id;
                return (
                  <button
                    key={ms.id}
                    id={`timeline-btn-${ms.minute}`}
                    type="button"
                    onClick={() => setSelectedMinute(ms.minute)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-mono tabular-nums transition cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-dl-spirit/20 border-dl-spirit text-dl-spirit font-bold'
                        : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {ms.timeLabel} · {ms.categoryLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Milestone + Phase Priorities */}
          <div className="pt-4 border-t border-dl-border/70 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-start gap-3">
                <ObjectiveIcon
                  objectiveId={activeMilestone.objectiveId}
                  name={activeMilestone.title}
                  size="lg"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-mono text-slate-400">
                    {tx(
                      `${activeMilestone.timeLabel} 節目のイベント · ${activeMilestone.categoryLabel}`,
                      `${activeMilestone.timeLabel} Milestone · ${activeMilestone.categoryLabel}`
                    )}
                  </div>
                  <h3 id="macro-active-milestone-title" className="text-sm sm:text-base font-bold text-white">
                    {activeMilestone.title}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeMilestone.summary}</p>
              <div className="pt-2 space-y-1.5 text-xs leading-relaxed">
                <p className="text-slate-200">
                  <span className="font-bold text-dl-vitality">{tx('推奨アクション: ', 'Action Tip: ')}</span>
                  {activeMilestone.actionTip}
                </p>
                <p className="text-slate-300">
                  <span className="font-bold text-dl-amber">{tx('注意点: ', 'Watch Out: ')}</span>
                  {activeMilestone.cautionTip}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:border-dl-border/70 lg:pl-5 space-y-2.5">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-dl-amber shrink-0" />
                <span>
                  {tx(
                    `${activePhase.label}（${activePhase.timeRange}）の重点`,
                    `${activePhase.label} (${activePhase.timeRange}) Priorities`
                  )}
                </span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                {activePhase.keyFocus.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-dl-amber font-bold shrink-0">0{idx + 1}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Economy & Flex Slot Mechanics (2-Column Interactive Tools) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Soul Sharing Simulator */}
        <div className="lg:col-span-7 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dl-border/80">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-dl-spirit shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {tx(
                    'レーンの人数とソウルの分け方',
                    'How Souls Split by Lane Headcount'
                  )}
                </h3>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {tx('1ウェーブ共有時の総取得率', 'Total Yield per Shared Wave')}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {tx(
                '近くにいる人数で、1人が受け取るソウルが変わります。合計は2〜3人で少し増えますが、1人あたりは減り、空いた他のレーンのウェーブも失います。',
                'Your share depends on how many allies are nearby. The total rises slightly with 2–3 players, but each share shrinks and the waves in empty lanes are lost.'
              )}
            </p>

            {/* Player Count Selector */}
            <div
              className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
              role="tablist"
              aria-label={tx('レーン人数選択', 'Select players sharing lane')}
            >
              {soulSharingTiers.map((tier) => {
                const isActive = lanePlayersCount === tier.players;
                return (
                  <button
                    key={tier.players}
                    id={`soul-share-btn-${tier.players}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setLanePlayersCount(tier.players)}
                    className={`py-2 px-2 rounded-lg border text-xs font-mono font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-dl-amber text-black border-dl-amber'
                        : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {tx(`${tier.players}人`, `${tier.players}P`)}
                  </button>
                );
              })}
            </div>

            {/* Selected Tier Readout */}
            <div className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-bold text-white">{selectedSoulTier.label}</span>
                <span
                  className={`text-xs font-bold ${
                    selectedSoulTier.teamTotalPct > 100
                      ? 'text-dl-vitality'
                      : selectedSoulTier.teamTotalPct >= 100
                        ? 'text-dl-spirit'
                        : 'text-dl-danger'
                  }`}
                >
                  {selectedSoulTier.verdict}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div>
                  <span className="block text-[11px] font-sans text-slate-400">
                    {tx('1人あたり取得率', 'Per-Player Share')}
                  </span>
                  <span id="soul-share-per-player" className="text-xl font-bold text-white">
                    {selectedSoulTier.perPlayerPct}%
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-sans text-slate-400">
                    {tx('チーム合計取得率', 'Total Team Yield')}
                  </span>
                  <span
                    id="soul-share-team-total"
                    className={`text-xl font-bold ${
                      selectedSoulTier.teamTotalPct > 100
                        ? 'text-dl-vitality'
                        : selectedSoulTier.teamTotalPct >= 100
                          ? 'text-dl-amber'
                          : 'text-dl-danger'
                    }`}
                  >
                    {selectedSoulTier.teamTotalPct}%
                  </span>
                </div>
              </div>

              {/* Visual Comparison Bars */}
              <div className="space-y-1.5 pt-1">
                {soulSharingTiers.map((tier) => {
                  const isSel = tier.players === lanePlayersCount;
                  const barWidth = Math.min(100, Math.round(tier.perPlayerPct));
                  const barColor =
                    tier.teamTotalPct > 100
                      ? 'bg-dl-vitality'
                      : tier.teamTotalPct >= 100
                        ? 'bg-dl-spirit'
                        : 'bg-dl-danger/80';
                  return (
                    <button
                      key={`bar-${tier.players}`}
                      type="button"
                      onClick={() => setLanePlayersCount(tier.players)}
                      className={`w-full flex items-center gap-2.5 text-[11px] font-mono tabular-nums py-0.5 cursor-pointer text-left ${
                        isSel ? 'text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span className="w-8 shrink-0">{tx(`${tier.players}人`, `${tier.players}P`)}</span>
                      <div className="flex-1 h-2 rounded-full bg-dl-panel overflow-hidden">
                        <div style={{ width: `${barWidth}%` }} className={`h-full ${barColor}`} />
                      </div>
                      <span className="w-28 text-right shrink-0">
                        {tx(
                          `個人${tier.perPlayerPct}% · 計${tier.teamTotalPct}%`,
                          `${tier.perPlayerPct}% ea · ${tier.teamTotalPct}% tot`
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed pt-1 border-t border-dl-border/70">
                {selectedSoulTier.explanation}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-dl-border/70 text-xs text-slate-300 space-y-1 leading-relaxed">
            <div>
              <strong className="text-dl-amber">
                {tx('非確定ソウル（Unsecured Souls）の鉄則：', 'Golden Rule of Unsecured Souls: ')}
              </strong>
              {tx(
                'ジャングル・木箱・Sinner’sで得たソウルは一定時間で確定化するまで「非確定（鞄アイコン）」となり、デスするとその場に落として敵に奪われます。大量に抱えたら無理に攻めずショップへ寄りましょう。',
                'Souls earned from jungle camps, crates, and Sinner’s Sacrifice stay "Unsecured" (bag icon) until they gradually convert. Dying drops them on the ground for enemies—visit a shop before taking risky fights.'
              )}
            </div>
          </div>
        </div>

        {/* Right: Flex Slots & Walker Progression */}
        <div className="lg:col-span-5 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dl-border/80">
              <div className="flex items-center gap-2 min-w-0">
                <ObjectiveIcon objectiveId="walker" name="Walker" size="sm" />
                <h3 className="text-sm sm:text-[15px] font-bold text-white leading-snug">
                  {tx('Walker破壊 ＆ Flexスロット解放', 'Walker Kills & Flex Slot Unlocks')}
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-dl-amber font-bold shrink-0 whitespace-nowrap">
                {tx(`装備上限 ${totalItemSlots} / 12枠`, `Cap: ${totalItemSlots} / 12 Slots`)}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  Every hero starts with <strong className="text-white font-mono">9 base slots</strong>. Destroying each enemy{' '}
                  <strong className="text-dl-amber">Walker unlocks +1 Flex Slot for your entire team</strong> (Guardians do not unlock Flex Slots).
                </>
              ) : (
                <>
                  現行ルールでは基本装備 <strong className="text-white font-mono">9枠</strong> に加え、敵{' '}
                  <strong className="text-dl-amber">Walkerを1本破壊するごとにチーム全員のFlex枠が1つ</strong> 解放されます（Guardian破壊では解放されません）。
                </>
              )}
            </p>

            {/* Interactive Walker Counter */}
            <div className="space-y-2">
              <span className="block text-[11px] font-semibold text-slate-400">
                {tx('破壊した敵Walker本数を切り替え', 'Select Enemy Walkers Destroyed')}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 1, 2, 3].map((cnt) => {
                  const active = walkerCount === cnt;
                  return (
                    <button
                      key={cnt}
                      id={`walker-flex-btn-${cnt}`}
                      type="button"
                      onClick={() => setWalkerCount(cnt)}
                      className={`py-2 px-1.5 rounded-lg border text-xs font-mono font-bold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-dl-amber text-black border-dl-amber'
                          : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {tx(`${cnt}本 (${9 + cnt}枠)`, `${cnt}W (${9 + cnt})`)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Slot Grid (9 Base in 3x3 + 3 Flex in 1x3) */}
            <div className="bg-dl-card border border-dl-border rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                <span>{tx('基本枠: 9スロット（初期解放）', 'Base Slots: 9 (Always Open)')}</span>
                <span className="text-dl-amber font-bold shrink-0 whitespace-nowrap">
                  {tx(`Flex枠: ${walkerCount} / 3解放`, `Flex: ${walkerCount} / 3 Open`)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div
                    key={`base-${i}`}
                    className="h-8 px-1.5 rounded border border-dl-border bg-dl-panel flex items-center justify-center text-[10px] font-mono text-slate-300 whitespace-nowrap"
                  >
                    {tx(`基本${i + 1}`, `Base ${i + 1}`)}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-dl-border/60">
                {[1, 2, 3].map((flexIdx) => {
                  const unlocked = flexIdx <= walkerCount;
                  return (
                    <div
                      key={`flex-${flexIdx}`}
                      className={`h-8 px-1.5 rounded border flex items-center justify-center text-[10px] font-mono font-bold transition whitespace-nowrap truncate ${
                        unlocked
                          ? 'border-dl-vitality/60 bg-dl-vitality/15 text-dl-vitality'
                          : 'border-dashed border-dl-border bg-dl-bg/60 text-slate-500'
                      }`}
                    >
                      {unlocked
                        ? tx(`Flex ${flexIdx} 解放済`, `Flex ${flexIdx} Open`)
                        : tx(`Flex ${flexIdx} (${flexIdx}本目)`, `Flex ${flexIdx} (${flexIdx}W)`)}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-dl-border/70 text-xs text-slate-300 leading-relaxed">
            <strong className="text-dl-vitality">{tx('実戦ポイント：', 'Key Takeaway: ')}</strong>
            {tx(
              '中盤に9枠が埋まったままWalkerを1本も折れていないと、どれだけソウルを稼いでも装備数を増やせず失速します。1本目のWalker破壊はチーム全員のパワーに直結します。',
              'If all 9 slots fill up with zero enemy Walkers down, even rich players hit an item cap wall. Securing the first Walker immediately spikes your whole team’s strength.'
            )}
          </div>
        </div>
      </div>

        </>
      )}

      {view === 'objectives' && (
        <>
      <MapObjectivesGuide />

      {/* 3. Map Objectives & Spawn Schedule Table */}
      <div className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-dl-border/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-dl-amber shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                {tx(
                  '全マップ資源・オブジェクト 出現時間＆攻略リファレンス',
                  'Map Objectives & Spawn Schedule Reference'
                )}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              {tx(
                '初回出現時刻・リポップ周期・獲得ソウル仕様・奪い方のコツを一覧で確認できます。',
                'Check first spawn timings, respawn intervals, soul mechanics, and capture tips at a glance.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="macro-obj-search"
                type="text"
                value={objSearch}
                onChange={(e) => setObjSearch(e.target.value)}
                placeholder={tx('オブジェクト名・効果検索...', 'Search objectives...')}
                aria-label={tx('オブジェクト検索', 'Search objectives')}
                className="pl-8 pr-3 py-1.5 rounded-md bg-dl-bg border border-dl-border text-xs text-white placeholder-slate-500 focus:border-dl-amber focus:outline-none w-52"
              />
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label={tx('オブジェクト分類フィルター', 'Objective category filter')}
        >
          {OBJECTIVE_FILTERS.map((f) => {
            const active = objCategory === f.key;
            return (
              <button
                key={f.key}
                id={`macro-obj-filter-${f.key}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setObjCategory(f.key)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-dl-amber text-black border-dl-amber'
                    : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {isEn ? f.enLabel : f.label}
              </button>
            );
          })}
        </div>

        {/* Clean High-Density Table */}
        <div className="overflow-x-auto border border-dl-border rounded-lg">
          <table id="macro-objectives-table" className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-dl-card/90 border-b border-dl-border text-[11px] text-slate-400">
                <th className="py-2.5 px-3 font-semibold min-w-[165px]">
                  {tx('資源・オブジェクト', 'Objective / Resource')}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {tx('初回出現', 'First Spawn')}
                </th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {tx('再湧き周期', 'Respawn')}
                </th>
                <th className="py-2.5 px-3 font-semibold min-w-[220px]">
                  {tx('報酬・ソウル仕様', 'Reward & Mechanics')}
                </th>
                <th className="py-2.5 px-3 font-semibold min-w-[240px]">
                  {tx('取り方・実戦のコツ', 'Capture Tips')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dl-border/60 text-xs">
              {filteredObjectives.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    {tx(
                      '条件に一致するオブジェクトが見つかりませんでした。',
                      'No objectives match your search or filter.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredObjectives.map((obj) => (
                  <tr key={obj.id} className="hover:bg-dl-card/45 transition align-top">
                    <td className="py-3 px-3">
                      <div className="flex items-start gap-2.5">
                        <ObjectiveIcon objectiveId={obj.id} name={obj.name} size="md" className="mt-0.5" />
                        <div className="min-w-0">
                          <div className="font-bold text-white">{obj.name}</div>
                          <div className="text-[11px] font-mono text-slate-400">{obj.enName}</div>
                          <div className="text-[11px] text-dl-spirit mt-0.5">{obj.soulType}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-dl-amber whitespace-nowrap">
                      {obj.firstSpawnLabel}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {obj.respawnLabel}
                    </td>
                    <td className="py-3 px-3 text-slate-300 leading-relaxed">
                      <div>{obj.rewardSummary}</div>
                      <div className="mt-1.5 text-white">
                        <span className="font-bold text-dl-amber">{tx('つまり: ', 'In short: ')}</span>
                        {obj.meaning}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-300 leading-relaxed space-y-1">
                      <div>{obj.howToTake}</div>
                      <div className="text-dl-vitality text-[11px]">
                        <span className="font-bold">{tx('要点: ', 'Pro Tip: ')}</span>
                        {obj.proTip}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Structure Progression (Guardian -> Walker -> Shrine -> Patron) */}
      <div className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dl-border/80">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-dl-weapon shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {tx(
                '防衛オブジェクト構造・耐性＆攻略順序',
                'Structure Progression, Resistances & Siege Order'
              )}
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {tx(
              '左レーン York (黄) · 中央 Broadway (青) · 右レーン Greenwich (緑)',
              'Left York (Yellow) · Mid Broadway (Blue) · Right Greenwich (Green)'
            )}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {structureProgression.map((st, idx) => (
            <div
              key={st.id}
              className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ObjectiveIcon objectiveId={st.id} name={st.name} size="md" />
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-xs font-bold text-dl-amber">0{idx + 1}.</span>
                      <h4 className="text-sm font-bold text-white">{st.name}</h4>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">{st.enName}</span>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400">{st.laneRule}</span>
              </div>

              <div className="text-xs space-y-1.5 leading-relaxed">
                <p className="text-dl-spirit font-medium">{st.flexUnlock}</p>
                <p className="text-white">
                  <span className="font-bold text-dl-amber">{tx('つまり: ', 'In short: ')}</span>
                  {st.meaning}
                </p>
                <p className="text-slate-300">
                  <span className="font-semibold text-slate-200">
                    {tx('耐性・ギミック: ', 'Mechanics & Resist: ')}
                  </span>
                  {st.resistanceMechanic}
                </p>
                <p className="text-slate-300">
                  <span className="font-semibold text-dl-amber">{tx('攻め方: ', 'Siege Tip: ')}</span>
                  {st.priorityTip}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

        </>
      )}

      {/* 5. Situational Macro Decision Playbook */}
      {view === 'timeline' && (
      <div className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-dl-border/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-dl-vitality shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                {tx(
                  '状況別マクロ判断プレイブック（「この場面どう動く？」）',
                  'Situational Macro Decision Playbook ("What Should I Do Now?")'
                )}
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              {tx(
                '試合展開ごとの「やるべき正解行動」と「やりがちな悪手」を切り替えて確認できます。',
                'Switch between game states to review high-value plays and common mistakes to avoid.'
              )}
            </p>
          </div>
        </div>

        <div
          className="grid grid-cols-2 lg:grid-cols-4 gap-2"
          role="tablist"
          aria-label={tx('試合状況フィルター', 'Match situation filter')}
        >
          {SITUATION_OPTIONS.map((opt) => {
            const active = situation === opt.key;
            return (
              <button
                key={opt.key}
                id={`macro-situation-${opt.key}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSituation(opt.key)}
                className={`px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                  active
                    ? 'bg-dl-amber text-black border-dl-amber'
                    : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold">{isEn ? opt.enLabel : opt.label}</div>
                <div className={`text-[11px] ${active ? 'text-black/80' : 'text-slate-400'}`}>
                  {isEn ? opt.enSub : opt.sub}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPlays.map((play) => (
            <article
              key={play.id}
              className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="text-[11px] font-mono text-dl-amber">
                  {tx('状況トリガー', 'Trigger')} · {play.trigger}
                </div>
                <h4 className="text-sm font-bold text-white leading-snug">{play.title}</h4>
                <div className="space-y-1.5 text-xs leading-relaxed pt-1">
                  <p className="text-slate-200">
                    <span className="font-bold text-dl-vitality">{tx('正解の判断: ', 'Best Play: ')}</span>
                    {play.doAction}
                  </p>
                  <p className="text-slate-300">
                    <span className="font-bold text-dl-danger">{tx('避けるべき悪手: ', 'Avoid: ')}</span>
                    {play.avoidAction}
                  </p>
                </div>
              </div>
              <p className="pt-2 border-t border-dl-border/70 text-[11px] text-slate-400 leading-relaxed">
                {tx('理由: ', 'Why: ')}
                {play.reason}
              </p>
            </article>
          ))}
        </div>
      </div>
      )}
    </section>
  );
};
