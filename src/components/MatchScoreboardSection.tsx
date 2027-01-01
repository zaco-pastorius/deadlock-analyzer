import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  MousePointerClick,
  RefreshCw,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
  UserSearch,
} from 'lucide-react';
import type { HeroCommunityBenchmark, MatchRecord, RosterPlayerAccountability } from '../types/deadlock';
import {
  computeLaneMatchupComparison,
  computeMatchTimelineComparison,
  computeRosterAccountabilityBreakdown,
  computeRosterMatchContext,
  computeTeamCompositionAnalysis,
  formatDurationMMSS,
  formatSecondsMMSS,
} from '../utils/deadlockLogic';
import { HeroIcon } from './DeadlockIcons';
import { AwardBadgeList, AwardBadgePill } from './AwardBadge';
import { useI18n } from '../i18n';
import {
  localizeAccountability,
  localizeLaneMatchup,
  localizeMatchTimeline,
  localizeTeamComposition,
} from '../i18n/localizeAnalysis';
import { trackEvent } from '../utils/analytics';
import { computeMatchTitles, type AwardBadge } from '../utils/awards';

const ShareCardModal = lazy(() =>
  import('./ShareCardModal').then((m) => ({ default: m.ShareCardModal }))
);

interface MatchScoreboardSectionProps {
  match: MatchRecord | null;
  rosterRecords: MatchRecord[] | null;
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null;
  heroImageMap?: Record<number, string> | null;
  isLoadingRoster: boolean;
  isFetchingApi?: boolean;
  onLoadMatchRoster: (matchId: string, preferredAccountId?: string | null) => void;
  onSelectParticipant: (matchId: string, accountId: string) => void;
  onFetchPlayerProfile?: (accountId: string, personaName?: string | null) => void;
  onShareMatch?: (matchId: string, accountId?: string | null) => void;
  onToast?: (title: string, msg: string, isError?: boolean) => void;
}

type ScoreboardSubTab = 'scoreboard' | 'timeline_lane';

function getShortLaneTag(laneId: number | null | undefined, isEn = false): string | null {
  switch (laneId) {
    case 1:
      return isEn ? 'Left (Yellow)' : '左 (Yellow)';
    case 2:
    case 3:
      return isEn ? 'Mid-Left' : '中左';
    case 4:
      return isEn ? 'Mid (Blue)' : '中央 (Blue)';
    case 5:
      return isEn ? 'Mid-Right' : '中右';
    case 6:
      return isEn ? 'Right (Green)' : '右 (Green)';
    default:
      return laneId ? `Lane ${laneId}` : null;
  }
}

export const MatchScoreboardSection: React.FC<MatchScoreboardSectionProps> = ({
  match,
  rosterRecords,
  heroStatsMap,
  heroImageMap,
  isLoadingRoster,
  isFetchingApi = false,
  onLoadMatchRoster,
  onSelectParticipant,
  onFetchPlayerProfile,
  onShareMatch,
  onToast,
}) => {
  const { lang, tx, isEn, formatHeroName, formatHeroShortName } = useI18n();
  const [isExpanded, setIsExpanded] = useState(true);
  const [subTab, setSubTab] = useState<ScoreboardSubTab>('scoreboard');
  const [rosterSortMode, setRosterSortMode] = useState<'accountability' | 'souls'>('accountability');
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);
  const [showSpotlightShareModal, setShowSpotlightShareModal] = useState(false);
  const [showSpotlight, setShowSpotlight] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );

  useEffect(() => {
    if (rosterRecords && rosterRecords.length > 0) {
      setIsExpanded(true);
    }
    setHoveredPointIdx(null);
  }, [match?.matchId, rosterRecords]);

  const rosterCtx = useMemo(
    () => (match && rosterRecords ? computeRosterMatchContext(match, rosterRecords) : null),
    [match, rosterRecords]
  );

  const accountability = useMemo(
    () =>
      match && rosterRecords
        ? localizeAccountability(
            computeRosterAccountabilityBreakdown(match, rosterRecords, heroStatsMap),
            lang
          ) ?? null
        : null,
    [match, rosterRecords, heroStatsMap, lang]
  );

  const compAnalysis = useMemo(
    () =>
      match && rosterRecords
        ? localizeTeamComposition(
            computeTeamCompositionAnalysis(match, rosterRecords, heroStatsMap),
            lang
          )
        : null,
    [match, rosterRecords, heroStatsMap, lang]
  );

  const timelineSummary = useMemo(
    () =>
      match && rosterRecords
        ? localizeMatchTimeline(computeMatchTimelineComparison(match, rosterRecords), lang)
        : null,
    [match, rosterRecords, lang]
  );

  const laneMatchup = useMemo(
    () =>
      match && rosterRecords
        ? localizeLaneMatchup(computeLaneMatchupComparison(match, rosterRecords), lang)
        : null,
    [match, rosterRecords, lang]
  );

  const titlesByPlayerId = useMemo(() => {
    const map = new Map<string, AwardBadge[]>();
    if (!rosterRecords || rosterRecords.length === 0) return map;
    const accMap = new Map<string, RosterPlayerAccountability>();
    if (accountability) {
      for (const v of accountability.winDrivers) accMap.set(v.id, v);
      for (const v of accountability.lossPlayers) accMap.set(v.id, v);
    }
    for (const pl of rosterRecords) {
      map.set(
        pl.id,
        computeMatchTitles({
          player: pl,
          roster: rosterRecords,
          accountability: accMap.get(pl.id) ?? null,
          lang,
        })
      );
    }
    return map;
  }, [rosterRecords, accountability, lang]);

  if (!match?.matchId) return null;

  const topSoulsAllId =
    rosterRecords && rosterRecords.length > 0
      ? [...rosterRecords].sort((a, b) => b.souls - a.souls)[0]?.accountId
      : null;
  const topDmgAllId =
    rosterRecords && rosterRecords.length > 0
      ? [...rosterRecords].sort((a, b) => b.playerDamage - a.playerDamage)[0]?.accountId
      : null;
  const topObjAllId =
    rosterRecords && rosterRecords.length > 0
      ? [...rosterRecords].sort((a, b) => b.objectiveDamage - a.objectiveDamage)[0]?.accountId
      : null;

  const totalCombinedSouls = rosterCtx
    ? Math.max(1, rosterCtx.winTeam.souls + rosterCtx.lossTeam.souls)
    : 1;
  const winSoulSharePct = rosterCtx
    ? Math.round((rosterCtx.winTeam.souls / totalCombinedSouls) * 100)
    : 50;

  return (
    <section
      id="match-scoreboard-section"
      aria-label={tx('試合スコアボード', 'Match Scoreboard')}
      className="bg-dl-panel border border-dl-border rounded-xl overflow-hidden"
    >
      <div className="px-4 sm:px-6 py-3 border-b border-dl-border bg-dl-card/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Users className="w-4 h-4 text-dl-spirit shrink-0" />
          <h2 className="text-read sm:text-sm font-bold text-white">
            {tx(`試合スコアボード（Match ID: ${match.matchId}）`, `Match Scoreboard (Match ID: ${match.matchId})`)}
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[12px] font-mono tabular-nums text-slate-400">
            <span>
              {formatDurationMMSS(match)} · {tx('診断対象:', 'Inspecting:')}
            </span>
            <HeroIcon
              heroId={match.heroId}
              heroName={match.hero}
              heroImageMap={heroImageMap}
              size="xs"
            />
            <strong className="text-dl-amber font-sans">{formatHeroName(match.hero)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onShareMatch && (
            <button
              id="btn-share-match-scoreboard"
              type="button"
              onClick={() => onShareMatch(match.matchId!, match.accountId)}
              className="px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-[12px] text-slate-200 hover:border-dl-spirit hover:text-dl-spirit transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{tx('URL共有', 'Share URL')}</span>
            </button>
          )}
          {!rosterRecords ? (
            <button
              id="btn-load-roster"
              type="button"
              disabled={isLoadingRoster}
              onClick={() => onLoadMatchRoster(match.matchId!, match.accountId)}
              className="px-3 py-1.5 rounded-md bg-dl-spirit text-black font-bold text-[12px] hover:bg-sky-300 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRoster ? 'animate-spin' : ''}`} />
              {isLoadingRoster
                ? tx('全12人スコアを自動取得中...', 'Loading 12-player roster...')
                : tx('全12人スコアボードを再読込', 'Load 12-Player Scoreboard')}
            </button>
          ) : (
            <button
              id="btn-toggle-scoreboard"
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-[12px] text-slate-300 hover:border-slate-500 transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>
                {isExpanded ? tx('折りたたむ', 'Collapse') : tx('12人スコアボードを開く', 'Expand Scoreboard')}
              </span>
            </button>
          )}
        </div>
      </div>

      {!rosterRecords ? (
        <div className="px-4 sm:px-6 py-3 text-[12px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <p>
            {isLoadingRoster
              ? tx(
                  '全12人分のK/D/A・ダメージ・勝因/敗因＆抗戦スポットライト・レーン対決を自動読み込みしています...',
                  'Loading all 12 players (KDA, damage, match impact breakdown & lane matchup)...'
                )
              : tx(
                  '全12人のスコアボードを取得できなかった場合は右上の「全12人スコアボードを再読込」から再試行できます。',
                  'Could not load the 12-player scoreboard automatically. Click "Load 12-Player Scoreboard" above to retry.'
                )}
          </p>
        </div>
      ) : (
        isExpanded && (
          <div className="p-4 sm:p-6 space-y-4">
            {/* Unmistakable Switcher Guidance Banner */}
            <div
              id="scoreboard-switch-guide"
              className="rounded-lg bg-dl-spirit/10 border border-dl-spirit/35 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-read"
            >
              <div className="flex items-center gap-2 text-dl-spirit font-semibold">
                <MousePointerClick className="w-4 h-4 shrink-0" />
                <span>
                  {tx(
                    '気になるプレイヤーをクリックすると、下の詳細診断・タイムライン・敵対策・レーン対決がその人視点に切り替わります',
                    'Click any player below to switch the Diagnosis Panel, Timeline, Counters & Lane Matchup to their perspective'
                  )}
                </span>
              </div>
              <span className="text-[12px] text-slate-300 font-mono">
                {tx('現在表示中:', 'Viewing:')}{' '}
                {match.personaName
                  ? `${match.personaName} (${formatHeroName(match.hero)})`
                  : formatHeroName(match.hero)}
              </span>
            </div>

            {/* Sub-tab Switcher: 12-player Scoreboard vs In-Match Timeline & Lane Matchup */}
            <div
              id="scoreboard-subtabs"
              role="tablist"
              aria-label={tx('スコアボード表示切替', 'Scoreboard view tabs')}
              className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-lg bg-dl-bg border border-dl-border"
            >
              <button
                id="tab-sb-roster"
                type="button"
                role="tab"
                aria-selected={subTab === 'scoreboard'}
                onClick={() => setSubTab('scoreboard')}
                className={`px-2 sm:px-3 py-1.5 rounded-md text-[12px] sm:text-read font-semibold transition flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap min-w-0 ${
                  subTab === 'scoreboard'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden truncate">{tx('12人スコア', '12P Roster')}</span>
                <span className="hidden sm:inline">{tx('12人スコア・構成有利度', '12-Player Roster & Draft Edge')}</span>
              </button>
              <button
                id="tab-sb-timeline-lane"
                type="button"
                role="tab"
                aria-selected={subTab === 'timeline_lane'}
                onClick={() => setSubTab('timeline_lane')}
                className={`px-2 sm:px-3 py-1.5 rounded-md text-[12px] sm:text-read font-semibold transition flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap min-w-0 ${
                  subTab === 'timeline_lane'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden truncate">{tx('ソウル・レーン', 'Timeline & Lane')}</span>
                <span className="hidden sm:inline">{tx('試合中ソウル推移・レーン対決', 'Soul Timeline & Lane Matchup')}</span>
                {laneMatchup && (
                  <span
                    className={`hidden sm:inline px-1.5 py-0.5 rounded text-[11px] font-mono font-bold ${
                      subTab === 'timeline_lane'
                        ? 'bg-black/15 text-black'
                        : laneMatchup.verdict === 'win'
                          ? 'bg-dl-vitality/15 text-dl-vitality'
                          : laneMatchup.verdict === 'loss'
                            ? 'bg-dl-danger/15 text-dl-danger'
                            : 'bg-dl-panel text-slate-300'
                    }`}
                  >
                    {laneMatchup.verdictLabel}
                  </span>
                )}
              </button>
            </div>

            {subTab === 'scoreboard' ? (
              <>
                {/* Team Comparison Summary + Phase-by-Phase Composition Advantage */}
                {rosterCtx && (
                  <div
                    id="team-comparison-bar"
                    className="rounded-lg bg-dl-card/80 border border-dl-border p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-1.5 font-bold text-white">
                        <Trophy className="w-3.5 h-3.5 text-dl-amber shrink-0" />
                        <span>{tx('チーム戦力比較（勝利 vs 敗北）', 'Team Comparison (Victory vs Defeat)')}</span>
                      </div>
                      <span className="font-mono tabular-nums text-[12px] text-dl-amber">
                        {tx('チーム総ソウル差:', 'Team Soul Gap:')} +{rosterCtx.soulDiffFromWin.toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px] font-mono tabular-nums">
                      <div className="rounded-md bg-dl-vitality/8 border border-dl-vitality/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-sans font-bold text-dl-vitality">
                          {tx(
                            `勝利チーム計${compAnalysis?.playerTeamResult === 'Win' ? ' (自軍)' : ' (相手)'}`,
                            `Winning Team${compAnalysis?.playerTeamResult === 'Win' ? ' (Ally)' : ' (Enemy)'}`
                          )}
                        </span>
                        <div className="flex flex-wrap items-center gap-2.5 text-slate-200">
                          <span>{rosterCtx.winTeam.kills} Kills</span>
                          <span className="text-dl-amber font-bold">{rosterCtx.winTeam.souls.toLocaleString()} Souls</span>
                          <span className="text-dl-spirit">{rosterCtx.winTeam.playerDamage.toLocaleString()} Dmg</span>
                          <span className="text-dl-weapon">{rosterCtx.winTeam.objectiveDamage.toLocaleString()} Obj</span>
                        </div>
                      </div>
                      <div className="rounded-md bg-dl-danger/8 border border-dl-danger/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-sans font-bold text-dl-danger">
                          {tx(
                            `敗北チーム計${compAnalysis?.playerTeamResult === 'Loss' ? ' (自軍)' : ' (相手)'}`,
                            `Losing Team${compAnalysis?.playerTeamResult === 'Loss' ? ' (Ally)' : ' (Enemy)'}`
                          )}
                        </span>
                        <div className="flex flex-wrap items-center gap-2.5 text-slate-200">
                          <span>{rosterCtx.lossTeam.kills} Kills</span>
                          <span className="text-dl-amber font-bold">{rosterCtx.lossTeam.souls.toLocaleString()} Souls</span>
                          <span className="text-dl-spirit">{rosterCtx.lossTeam.playerDamage.toLocaleString()} Dmg</span>
                          <span className="text-dl-weapon">{rosterCtx.lossTeam.objectiveDamage.toLocaleString()} Obj</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full overflow-hidden bg-dl-panel flex">
                        <div style={{ width: `${winSoulSharePct}%` }} className="bg-dl-vitality h-full" />
                        <div style={{ width: `${100 - winSoulSharePct}%` }} className="bg-dl-danger h-full" />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
                        <span>{tx(`勝利側ソウル占有率 ${winSoulSharePct}%`, `Win Team Soul Share ${winSoulSharePct}%`)}</span>
                        <span>{tx(`敗北側 ${100 - winSoulSharePct}%`, `Loss Team ${100 - winSoulSharePct}%`)}</span>
                      </div>
                    </div>

                    {compAnalysis && (
                      <div id="team-comp-advantage" className="pt-3 border-t border-dl-border/70 space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[12px] font-bold text-white">
                            <Scale className="w-3.5 h-3.5 text-dl-spirit shrink-0" />
                            <span>
                              {tx('構成有利度（時間帯別パワーバランス）', 'Team Composition Power Balance (By Phase)')}
                            </span>
                          </div>
                          <div className="text-[12px] font-mono tabular-nums text-slate-300">
                            {tx('総合:', 'Overall:')}{' '}
                            <span className="text-dl-vitality font-bold">
                              {tx(`勝利側 ${compAnalysis.overallWinTeamPct}%`, `Win ${compAnalysis.overallWinTeamPct}%`)}
                            </span>
                            <span className="text-slate-500 mx-1.5">/</span>
                            <span className="text-dl-danger font-bold">
                              {tx(`敗北側 ${compAnalysis.overallLossTeamPct}%`, `Loss ${compAnalysis.overallLossTeamPct}%`)}
                            </span>
                          </div>
                        </div>

                        <p className="text-[12px] text-slate-300 leading-snug">
                          {compAnalysis.overallHeadline}
                        </p>

                        {/* Phase-by-phase tug-of-war bars */}
                        <div className="divide-y divide-dl-border/50">
                          {compAnalysis.phases.map((phase) => {
                            const winLeadText =
                              phase.advantageSide === 'win'
                                ? tx('勝利側有利', 'Win Team Edge')
                                : phase.advantageSide === 'loss'
                                  ? tx('敗北側有利', 'Loss Team Edge')
                                  : tx('ほぼ互角', 'Even Draft');
                            const leadTextColor =
                              phase.advantageSide === 'win'
                                ? 'text-dl-vitality'
                                : phase.advantageSide === 'loss'
                                  ? 'text-dl-danger'
                                  : 'text-slate-300';

                            return (
                              <div key={phase.phaseKey} className="py-2 first:pt-0 last:pb-0 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-bold text-white">{phase.phaseLabel}</span>
                                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                      {phase.timeRangeLabel}
                                    </span>
                                    <span className={`text-[11px] font-semibold ${leadTextColor}`}>
                                      · {winLeadText}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 font-mono tabular-nums text-[12px]">
                                    <span className="text-dl-vitality font-bold">
                                      {tx(`勝利 ${phase.winTeamPct}%`, `Win ${phase.winTeamPct}%`)}
                                    </span>
                                    <span className="text-slate-500">vs</span>
                                    <span className="text-dl-danger font-bold">
                                      {tx(`${phase.lossTeamPct}% 敗北`, `${phase.lossTeamPct}% Loss`)}
                                    </span>
                                  </div>
                                </div>

                                <div className="relative h-2 w-full rounded-full overflow-hidden bg-dl-panel flex">
                                  <div
                                    style={{ width: `${phase.winTeamPct}%` }}
                                    className="bg-dl-vitality h-full transition-all duration-300"
                                  />
                                  <div
                                    style={{ width: `${phase.lossTeamPct}%` }}
                                    className="bg-dl-danger h-full transition-all duration-300"
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="absolute left-1/2 top-0 bottom-0 w-px bg-white/60 -translate-x-1/2"
                                  />
                                </div>

                                <p className="text-[12px] text-slate-400 leading-relaxed">
                                  {phase.summaryReason}
                                </p>
                              </div>
                            );
                          })}
                        </div>

                        {/* Two-column role & synergy profile (unboxed hairline layout) */}
                        <div className="pt-2.5 border-t border-dl-border/60 grid grid-cols-1 md:grid-cols-2 gap-4 text-[12px]">
                          {[
                            {
                              key: 'win',
                              title: tx(
                                `勝利チーム構成${compAnalysis.playerTeamResult === 'Win' ? ' (自軍)' : ' (相手)'}`,
                                `Winning Comp${compAnalysis.playerTeamResult === 'Win' ? ' (Ally)' : ' (Enemy)'}`
                              ),
                              titleColor: 'text-dl-vitality',
                              profile: compAnalysis.winTeamProfile,
                            },
                            {
                              key: 'loss',
                              title: tx(
                                `敗北チーム構成${compAnalysis.playerTeamResult === 'Loss' ? ' (自軍)' : ' (相手)'}`,
                                `Losing Comp${compAnalysis.playerTeamResult === 'Loss' ? ' (Ally)' : ' (Enemy)'}`
                              ),
                              titleColor: 'text-dl-danger',
                              profile: compAnalysis.lossTeamProfile,
                            },
                          ].map((side) => (
                            <div key={side.key} className="space-y-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className={`font-bold ${side.titleColor}`}>{side.title}</span>
                                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                                  {tx('バランス', 'Balance')} {side.profile.balanceScore}/100 · {tx('平均勝率', 'Avg WR')}{' '}
                                  {side.profile.avgHeroWinRatePct.toFixed(1)}%
                                </span>
                              </div>
                              <div className="text-[12px] text-slate-200 font-medium">
                                {side.profile.roleSummaryText}
                              </div>
                              <div className="text-[12px] text-slate-400 space-y-0.5 leading-relaxed">
                                {side.profile.strengths.slice(0, 2).map((s, idx) => (
                                  <div key={idx}>
                                    <span className="text-dl-vitality font-semibold">
                                      + {tx('強み:', 'Strength:')}{' '}
                                    </span>
                                    {s}
                                  </div>
                                ))}
                                {side.profile.weaknesses.slice(0, 2).map((w, idx) => (
                                  <div key={idx}>
                                    <span className="text-dl-amber font-semibold">
                                      - {tx('課題:', 'Weakness:')}{' '}
                                    </span>
                                    {w}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Win-MVP / Loss-Culprit / Loss-Resister At-a-Glance Spotlight */}
                {accountability && (
                  <div
                    id="match-accountability-spotlight"
                    className="rounded-lg bg-dl-card border border-dl-border p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1 basis-full sm:basis-0">
                        <Scale className="w-4 h-4 text-dl-amber shrink-0" />
                        <h3 className="text-read sm:text-sm font-bold text-white leading-snug">
                          {tx(
                            '勝因・敗因 ＆ 抗戦スポットライト',
                            'Match Impact Spotlight (Win Drivers, Loss Factors & Top Performers)'
                          )}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden lg:inline text-[11px] font-mono text-slate-400">
                          {tx(
                            'クリックでそのプレイヤー視点の6軸自責診断へ切替',
                            'Click any card to switch to their 6-Metric Diagnosis'
                          )}
                        </span>
                        <button
                          id="btn-open-spotlight-share-card"
                          type="button"
                          onClick={() => {
                            trackEvent('share_card', lang);
                            setShowSpotlightShareModal(true);
                          }}
                          className="px-2.5 py-1 rounded bg-dl-amber/15 border border-dl-amber/50 text-[12px] text-dl-amber hover:bg-dl-amber hover:text-black font-semibold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                        >
                          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{tx('投稿用画像', 'Share Image')}</span>
                        </button>
                        <button
                          id="btn-toggle-spotlight"
                          type="button"
                          aria-expanded={showSpotlight}
                          onClick={() => setShowSpotlight((v) => !v)}
                          className="md:hidden px-2 py-1 rounded bg-dl-panel border border-dl-border text-[12px] text-dl-spirit font-semibold inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>{showSpotlight ? tx('閉じる', 'Hide') : tx('内訳を開く', 'Details')}</span>
                          {showSpotlight ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Current Player Honest Verdict & Resistance Callout */}
                    {accountability.currentPlayerVerdict && (
                      <div
                        className={`rounded-md border px-3 py-2 text-[12px] flex flex-wrap items-center justify-between gap-2 ${
                          accountability.currentPlayerIsCulprit
                            ? 'bg-dl-danger/10 border-dl-danger/40 text-rose-100'
                            : accountability.currentPlayerVerdict.result === 'Loss' &&
                                accountability.currentPlayerVerdict.teamRank <= 2
                              ? 'bg-dl-spirit/10 border-dl-spirit/40 text-sky-100'
                              : accountability.currentPlayerVerdict.result === 'Win'
                                ? 'bg-dl-vitality/10 border-dl-vitality/35 text-emerald-100'
                                : 'bg-dl-panel border-dl-border text-slate-200'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          {accountability.currentPlayerIsCulprit ? (
                            <ShieldAlert className="w-4 h-4 text-dl-danger shrink-0 mt-0.5" />
                          ) : (
                            <ShieldCheck
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                accountability.currentPlayerVerdict.result === 'Loss'
                                  ? 'text-dl-spirit'
                                  : 'text-dl-vitality'
                              }`}
                            />
                          )}
                          <div className="min-w-0">
                            <span className="font-bold">
                              {tx(
                                `あなたの立ち位置（${accountability.currentPlayerVerdict.result === 'Win' ? '勝利側' : '敗北側'} 第${accountability.currentPlayerVerdict.teamRank}位 / ${accountability.currentPlayerVerdict.roleLabel}）:`,
                                `Your Standing (${accountability.currentPlayerVerdict.result === 'Win' ? 'Winning Side' : 'Losing Side'} #${accountability.currentPlayerVerdict.teamRank} / ${accountability.currentPlayerVerdict.roleLabel}):`
                              )}
                            </span>{' '}
                            <span className="leading-relaxed">
                              {accountability.currentPlayerResistanceSummary}
                            </span>
                          </div>
                        </div>
                        <div className="font-mono tabular-nums text-[11px] shrink-0 text-right">
                          {accountability.currentPlayerVerdict.result === 'Loss' ? (
                            <>
                              <span>
                                {tx(
                                  `抗戦 ${accountability.currentPlayerVerdict.resistanceScore}点`,
                                  `Effort ${accountability.currentPlayerVerdict.resistanceScore}`
                                )}
                              </span>
                              <span className="text-slate-500 mx-1">·</span>
                              <span className={accountability.currentPlayerIsCulprit ? 'text-dl-danger font-bold' : 'text-slate-300'}>
                                {tx(
                                  `負荷 ${accountability.currentPlayerVerdict.burdenScore}`,
                                  `Pressure ${accountability.currentPlayerVerdict.burdenScore}`
                                )}
                              </span>
                            </>
                          ) : (
                            <span>
                              {tx(
                                `勝利寄与 ${accountability.currentPlayerVerdict.impactScore}点`,
                                `Win Impact ${accountability.currentPlayerVerdict.impactScore}`
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 2-Column Split: Win MVP(s) vs Loss Factors + Standout Performers */}
                    <div className={showSpotlight ? 'grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch' : 'hidden md:grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch'}>
                      {/* Left: Victory Side - Who carried the win */}
                      <div className="rounded-md bg-dl-panel/80 border border-dl-vitality/30 p-3 space-y-2.5 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-bold text-dl-vitality flex items-center gap-1.5">
                              <Trophy className="w-3.5 h-3.5 shrink-0" />
                              {tx('勝利側：勝利の立役者 TOP', 'Winning Side: Top Win Drivers')}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 shrink-0">
                              {tx('勝利チーム上位貢献', 'Top Impact')}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {accountability.winMvps.map((vp, idx) => (
                              <button
                                key={vp.id}
                                type="button"
                                onClick={() => vp.accountId && onSelectParticipant(match.matchId!, vp.accountId)}
                                className={`w-full text-left rounded-md border px-2.5 py-2 transition cursor-pointer space-y-1.5 ${
                                  vp.isCurrentPlayer
                                    ? 'bg-dl-card border-dl-amber'
                                    : 'bg-dl-card/70 border-dl-vitality/30 hover:border-dl-vitality'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono tabular-nums text-[12px] font-bold text-dl-vitality w-5 shrink-0">
                                      #{idx + 1}
                                    </span>
                                    <HeroIcon heroId={vp.heroId} heroName={vp.hero} heroImageMap={heroImageMap} size="xs" />
                                    <div className="min-w-0">
                                      <div className="text-[12px] font-bold text-white truncate">
                                        <span className="sm:hidden">{formatHeroShortName(vp.hero)}</span>
                                        <span className="hidden sm:inline">{formatHeroName(vp.hero)}</span>
                                        {vp.personaName ? <span className="hidden sm:inline">{` (${vp.personaName})`}</span> : null}
                                        {vp.isCurrentPlayer && (
                                          <span className="ml-1.5 text-[11px] text-dl-amber">{tx('[あなた]', '[You]')}</span>
                                        )}
                                      </div>
                                      <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                        {vp.kills}/{vp.deaths}/{vp.assists} · {tx(`与ダメ${vp.dmgSharePct}%`, `Dmg ${vp.dmgSharePct}%`)} ·{' '}
                                        {tx(`対物${vp.objSharePct}%`, `Obj ${vp.objSharePct}%`)} · KP {vp.kpPct}%
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="block font-mono tabular-nums text-read font-bold text-dl-vitality">
                                      {tx(`${vp.impactScore}点`, `${vp.impactScore} pts`)}
                                    </span>
                                    <span className="block text-[11px] text-slate-400">{vp.roleLabel}</span>
                                  </div>
                                </div>
                                {(() => {
                                  const topBadge = titlesByPlayerId.get(vp.id)?.[0];
                                  return topBadge ? (
                                    <div className="flex flex-wrap items-center gap-1">
                                      <AwardBadgePill badge={topBadge} size="xs" />
                                    </div>
                                  ) : null;
                                })()}
                                <div className="h-1.5 w-full rounded-full bg-dl-panel overflow-hidden">
                                  <div className="h-full bg-dl-vitality" style={{ width: `${vp.impactScore}%` }} />
                                </div>
                                <div className="text-[12px] text-slate-200 leading-snug">
                                  {tx('勝因:', 'Key Factor:')} {vp.primaryReason}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>

                        {accountability.winWeakLinks.length > 0 && (
                          <div className="pt-2 border-t border-dl-border/60 text-[12px] text-slate-300 space-y-1">
                            <span className="font-semibold text-dl-amber block">
                              {tx(
                                '勝利側の要改善・乗り枠（味方キャリーに救われた側）:',
                                'Winning Side Quiet Games (Room to Scale):'
                              )}
                            </span>
                            {accountability.winWeakLinks.map((wl) => (
                              <button
                                key={wl.id}
                                type="button"
                                onClick={() => wl.accountId && onSelectParticipant(match.matchId!, wl.accountId)}
                                className="w-full text-left flex items-center justify-between gap-2 px-2 py-1 rounded bg-dl-card/50 border border-dl-border/60 hover:border-dl-amber cursor-pointer"
                              >
                                <span className="truncate flex items-center gap-1.5 min-w-0">
                                  <strong className="text-white shrink-0">
                                    <span className="sm:hidden">{formatHeroShortName(wl.hero)}</span>
                                    <span className="hidden sm:inline">{formatHeroName(wl.hero)}</span>
                                  </strong>
                                  {wl.isCurrentPlayer && (
                                    <span className="text-dl-amber font-bold shrink-0">{tx('[あなた]', '[You]')}</span>
                                  )}
                                  {(() => {
                                    const topBadge = titlesByPlayerId.get(wl.id)?.[0];
                                    return topBadge ? (
                                      <AwardBadgePill badge={topBadge} size="xs" className="shrink-0" />
                                    ) : null;
                                  })()}
                                  <span className="text-slate-400 truncate hidden sm:inline">· {wl.primaryReason}</span>
                                </span>
                                <span className="font-mono tabular-nums text-dl-amber shrink-0">
                                  {tx(`負荷 ${wl.burdenScore}`, `Pressure ${wl.burdenScore}`)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right: Loss Side - Loss factors AND standout performers */}
                      <div className="rounded-md bg-dl-panel/80 border border-dl-danger/30 p-3 space-y-2.5 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-bold text-dl-danger flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              {tx('敗北側：主な敗因・負荷ワースト', 'Losing Side: Loss Factors & Tough Matchups')}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 shrink-0">
                              {tx('負荷度・デス占有ベース', 'Deaths & Pressure Share')}
                            </span>
                          </div>

                          <div className="space-y-2">
                            {accountability.lossCulprits.map((cp, idx) => (
                              <button
                                key={cp.id}
                                type="button"
                                onClick={() => cp.accountId && onSelectParticipant(match.matchId!, cp.accountId)}
                                className={`w-full text-left rounded-md border px-2.5 py-2 transition cursor-pointer space-y-1.5 ${
                                  cp.isCurrentPlayer
                                    ? 'bg-dl-card border-dl-amber'
                                    : 'bg-dl-card/70 border-dl-danger/35 hover:border-dl-danger'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono tabular-nums text-[12px] font-bold text-dl-danger shrink-0">
                                      {tx(`要因${idx + 1}`, `#${idx + 1}`)}
                                    </span>
                                    <HeroIcon heroId={cp.heroId} heroName={cp.hero} heroImageMap={heroImageMap} size="xs" />
                                    <div className="min-w-0">
                                      <div className="text-[12px] font-bold text-white truncate">
                                        <span className="sm:hidden">{formatHeroShortName(cp.hero)}</span>
                                        <span className="hidden sm:inline">{formatHeroName(cp.hero)}</span>
                                        {cp.personaName ? <span className="hidden sm:inline">{` (${cp.personaName})`}</span> : null}
                                        {cp.isCurrentPlayer && (
                                          <span className="ml-1.5 text-[11px] text-dl-amber">{tx('[あなた]', '[You]')}</span>
                                        )}
                                      </div>
                                      <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                        {cp.kills}/{cp.deaths}/{cp.assists} · {tx(`デス占有${cp.deathSharePct}%`, `Death Share ${cp.deathSharePct}%`)} ·{' '}
                                        {tx(`与ダメ${cp.dmgSharePct}%`, `Dmg ${cp.dmgSharePct}%`)} · KP {cp.kpPct}%
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="block font-mono tabular-nums text-read font-bold text-dl-danger">
                                      {tx(`負荷 ${cp.burdenScore}`, `Pressure ${cp.burdenScore}`)}
                                    </span>
                                    <span className="block text-[11px] text-slate-400">{cp.roleLabel}</span>
                                  </div>
                                </div>
                                {(() => {
                                  const topBadge = titlesByPlayerId.get(cp.id)?.[0];
                                  return topBadge ? (
                                    <div className="flex flex-wrap items-center gap-1">
                                      <AwardBadgePill badge={topBadge} size="xs" />
                                    </div>
                                  ) : null;
                                })()}
                                <div className="h-1.5 w-full rounded-full bg-dl-panel overflow-hidden">
                                  <div className="h-full bg-dl-danger" style={{ width: `${cp.burdenScore}%` }} />
                                </div>
                                <div className="text-[12px] text-rose-200/95 leading-snug">
                                  {tx('主な敗因:', 'Main Factor:')} {cp.primaryReason}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Hardest Resisters on the Losing Team */}
                        <div className="pt-2 border-t border-dl-border/60 space-y-1.5">
                          <div className="flex items-center justify-between text-[12px]">
                            <span className="font-bold text-dl-spirit flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              {tx('敗北側で最も抗った人（抗戦MVP）', 'Losing Side Standout Performers (Top Effort)')}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 shrink-0">
                              {tx('粘り・抗戦スコア', 'Effort Score')}
                            </span>
                          </div>
                          {accountability.lossResisters.map((rs, rIdx) => (
                            <button
                              key={rs.id}
                              type="button"
                              onClick={() => rs.accountId && onSelectParticipant(match.matchId!, rs.accountId)}
                              className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border text-[12px] transition cursor-pointer ${
                                rs.isCurrentPlayer
                                  ? 'bg-dl-spirit/12 border-dl-amber text-white'
                                  : 'bg-dl-card/60 border-dl-spirit/30 text-slate-200 hover:border-dl-spirit'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-bold text-dl-spirit shrink-0">#{rIdx + 1}</span>
                                <HeroIcon heroId={rs.heroId} heroName={rs.hero} heroImageMap={heroImageMap} size="xs" />
                                <div className="min-w-0">
                                  <div className="font-semibold flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                    <span className="truncate">
                                      <span className="sm:hidden">{formatHeroShortName(rs.hero)}</span>
                                      <span className="hidden sm:inline">{formatHeroName(rs.hero)}</span>
                                    </span>
                                    {rs.isCurrentPlayer && (
                                      <span className="text-dl-amber font-bold">{tx('[あなた]', '[You]')}</span>
                                    )}
                                    <span className="text-slate-400 font-normal">
                                      ({rs.kills}/{rs.deaths}/{rs.assists})
                                    </span>
                                    {(() => {
                                      const topBadge = titlesByPlayerId.get(rs.id)?.[0];
                                      return topBadge ? <AwardBadgePill badge={topBadge} size="xs" /> : null;
                                    })()}
                                  </div>
                                  <div className="text-[11px] text-slate-300 truncate">{rs.primaryReason}</div>
                                </div>
                              </div>
                              <span className="font-mono tabular-nums font-bold text-dl-spirit shrink-0">
                                {tx(`抗戦 ${rs.resistanceScore}点`, `Effort ${rs.resistanceScore}`)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 12-Player Grid Sort Toggle + 6 vs 6 Roster */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-slate-400">
                    {tx(
                      '全12人詳細（行クリックでそのプレイヤーの自責6指標に切替）',
                      'All 12 Players (click any row to inspect their 6-Metric Diagnosis)'
                    )}
                  </span>
                  <div className="inline-flex items-center rounded-md bg-dl-card border border-dl-border p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setRosterSortMode('accountability')}
                      className={`px-2 py-1 rounded font-semibold transition cursor-pointer ${
                        rosterSortMode === 'accountability'
                          ? 'bg-dl-amber text-black'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tx('貢献・戦犯順', 'By Match Impact')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRosterSortMode('souls')}
                      className={`px-2 py-1 rounded font-semibold transition cursor-pointer ${
                        rosterSortMode === 'souls'
                          ? 'bg-dl-amber text-black'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tx('ソウル順', 'By Souls')}
                    </button>
                  </div>
                </div>

                {/* 12-Player Grid (6 vs 6) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      key: 'win',
                      label: tx('勝利チーム (VICTORY)', 'Winning Team (VICTORY)'),
                      list:
                        rosterSortMode === 'accountability' && accountability
                          ? accountability.winDrivers
                              .map((v) => rosterRecords.find((r) => r.id === v.id))
                              .filter((r): r is MatchRecord => Boolean(r))
                          : rosterRecords
                              .filter((r) => r.result === 'Win')
                              .sort((a, b) => b.souls - a.souls),
                      verdicts: accountability?.winDrivers || [],
                      badgeClass: 'text-dl-vitality border-dl-vitality/30 bg-dl-vitality/10',
                    },
                    {
                      key: 'loss',
                      label: tx('敗北チーム (DEFEAT)', 'Losing Team (DEFEAT)'),
                      list:
                        rosterSortMode === 'accountability' && accountability
                          ? accountability.lossPlayers
                              .map((v) => rosterRecords.find((r) => r.id === v.id))
                              .filter((r): r is MatchRecord => Boolean(r))
                          : rosterRecords
                              .filter((r) => r.result === 'Loss')
                              .sort((a, b) => b.souls - a.souls),
                      verdicts: accountability?.lossPlayers || [],
                      badgeClass: 'text-dl-danger border-dl-danger/30 bg-dl-danger/10',
                    },
                  ].map((group) => {
                    const verdictById = new Map<string, RosterPlayerAccountability>();
                    for (const v of group.verdicts) verdictById.set(v.id, v);
                    return (
                    <div key={group.key} className="space-y-1.5">
                      <div className={`px-2.5 py-1 rounded border text-[11px] font-bold flex flex-wrap items-center justify-between gap-1 ${group.badgeClass}`}>
                        <span>
                          {group.label} ({tx(`${group.list.length}人`, `${group.list.length}`)})
                        </span>
                        <span className="font-normal opacity-80">
                          {group.key === 'win'
                            ? tx('上ほど勝因MVP', 'Higher = Carry MVP')
                            : tx('上ほど抗戦 · 下ほど戦犯要因', 'Top = Standout · Bottom = Toughest Game')}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {group.list.map((pl) => {
                          const isCurrent = pl.accountId === match.accountId;
                          const isSoulLead = Boolean(pl.accountId && pl.accountId === topSoulsAllId);
                          const isDmgLead = Boolean(pl.accountId && pl.accountId === topDmgAllId);
                          const isObjLead = Boolean(pl.accountId && pl.accountId === topObjAllId);
                          const hasLeadBadge = isSoulLead || isDmgLead || isObjLead;
                          const playerTitles = titlesByPlayerId.get(pl.id) || [];
                          const laneTag = getShortLaneTag(pl.assignedLane, isEn);
                          const v = verdictById.get(pl.id);
                          const roleColor =
                            v?.roleKey === 'win_mvp' || v?.roleKey === 'win_key'
                              ? 'text-dl-vitality'
                              : v?.roleKey === 'loss_resisted' || v?.roleKey === 'loss_fought'
                                ? 'text-dl-spirit'
                                : v?.roleKey === 'loss_culprit'
                                  ? 'text-dl-danger'
                                  : v?.roleKey === 'win_carried' || v?.roleKey === 'loss_culprit_sub'
                                    ? 'text-dl-amber'
                                    : 'text-slate-300';
                          const barColor =
                            v?.roleKey === 'loss_culprit'
                              ? 'bg-dl-danger'
                              : v?.roleKey === 'win_carried' || v?.roleKey === 'loss_culprit_sub'
                                ? 'bg-dl-amber'
                                : group.key === 'win'
                                  ? 'bg-dl-vitality'
                                  : 'bg-dl-spirit';
                          const barWidth =
                            v?.roleKey === 'loss_culprit'
                              ? v.burdenScore
                              : v
                                ? group.key === 'loss'
                                  ? v.resistanceScore
                                  : v.impactScore
                                : 0;

                          return (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => pl.accountId && onSelectParticipant(match.matchId!, pl.accountId)}
                              className={`group w-full text-left px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-md border text-[12px] transition cursor-pointer space-y-1.5 ${
                                isCurrent
                                  ? 'bg-dl-card border-dl-amber ring-1 ring-dl-amber/40 text-white'
                                  : v?.roleKey === 'loss_culprit'
                                    ? 'bg-dl-danger/6 border-dl-danger/30 text-slate-200 hover:border-dl-danger'
                                    : 'bg-dl-card/45 border-dl-border/75 text-slate-300 hover:border-dl-spirit hover:bg-dl-card'
                              }`}
                            >
                              <div className="flex items-start sm:items-center justify-between gap-2.5 sm:gap-3">
                                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                                  {v && (
                                    <span className={`font-mono tabular-nums text-[12px] font-bold w-4 sm:w-5 shrink-0 ${roleColor}`}>
                                      #{v.teamRank}
                                    </span>
                                  )}
                                  <HeroIcon
                                    heroId={pl.heroId}
                                    heroName={pl.hero}
                                    heroImageMap={heroImageMap}
                                    size="sm"
                                  />
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="font-bold text-white text-read sm:text-[12px] leading-snug">
                                      <span className="sm:hidden">{formatHeroShortName(pl.hero)}</span>
                                      <span className="hidden sm:inline">{formatHeroName(pl.hero)}</span>
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate font-mono">
                                      {laneTag ? <span className="text-slate-300">{laneTag} · </span> : ''}
                                      {pl.personaName ? <span className="hidden sm:inline">{`${pl.personaName} · `}</span> : ''}
                                      <span className="hidden sm:inline">ID {pl.accountId}</span>
                                      <span className="sm:hidden">{pl.personaName || `ID ${pl.accountId}`}</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                                  <div className="text-right font-mono tabular-nums">
                                    <div className="text-slate-200 font-semibold text-[12px] whitespace-nowrap">
                                      {pl.kills}/{pl.deaths}/{pl.assists}
                                    </div>
                                    <div className="text-[11px] text-dl-amber whitespace-nowrap">
                                      {pl.souls.toLocaleString()}
                                      <span className="hidden sm:inline"> · {pl.playerDamage.toLocaleString()}dmg</span>
                                      <span className="hidden sm:inline text-slate-400">
                                        {' '}
                                        · {pl.objectiveDamage.toLocaleString()}obj
                                      </span>
                                    </div>
                                    <div className="sm:hidden text-[11px] text-slate-400 whitespace-nowrap">
                                      {Math.round(pl.playerDamage / 1000)}k dmg
                                    </div>
                                  </div>

                                  {onFetchPlayerProfile &&
                                    pl.accountId &&
                                    /^\d{4,}$/.test(pl.accountId.trim()) && (
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        title={tx('この人の全戦績を取得', 'Load player full history')}
                                        aria-label={tx(
                                          `${pl.personaName || pl.accountId}の全戦績を取得`,
                                          `Load stats for ${pl.personaName || pl.accountId}`
                                        )}
                                        aria-disabled={isFetchingApi}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          e.preventDefault();
                                          if (!isFetchingApi) {
                                            onFetchPlayerProfile(pl.accountId!.trim(), pl.personaName);
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.stopPropagation();
                                            e.preventDefault();
                                            if (!isFetchingApi) {
                                              onFetchPlayerProfile(pl.accountId!.trim(), pl.personaName);
                                            }
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1 p-1 sm:px-2 sm:py-1 rounded bg-dl-spirit/12 border border-dl-spirit/40 text-dl-spirit hover:bg-dl-spirit hover:text-black text-[11px] font-semibold transition shrink-0 ${
                                          isFetchingApi ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                                        }`}
                                      >
                                        <UserSearch className="w-3 h-3" />
                                        <span className="hidden lg:inline">{tx('戦績', 'Stats')}</span>
                                      </span>
                                    )}
                                  {isCurrent ? (
                                    <span
                                      aria-label={tx('診断中', 'Active')}
                                      className="inline-flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1 rounded bg-dl-amber text-black text-[11px] font-bold shrink-0"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span className="hidden sm:inline">{tx('診断中', 'Active')}</span>
                                    </span>
                                  ) : (
                                    <span
                                      aria-label={tx('切替', 'Inspect')}
                                      className="inline-flex items-center justify-center gap-0.5 p-1 sm:px-2 sm:py-1 rounded bg-dl-panel border border-dl-border text-slate-300 group-hover:border-dl-spirit group-hover:text-dl-spirit text-[11px] font-semibold transition shrink-0"
                                    >
                                      <span className="hidden sm:inline">{tx('切替', 'Inspect')}</span>
                                      <ArrowRight className="w-3 h-3" />
                                    </span>
                                  )}
                                </div>
                              </div>

                              {(hasLeadBadge || playerTitles.length > 0) && (
                                <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-7">
                                  {isSoulLead && (
                                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-dl-amber/15 border border-dl-amber/40 text-dl-amber font-semibold whitespace-nowrap">
                                      {tx('総ソウル1位', 'Top Souls')}
                                    </span>
                                  )}
                                  {isDmgLead && (
                                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-dl-spirit/15 border border-dl-spirit/40 text-dl-spirit font-semibold whitespace-nowrap">
                                      {tx('与ダメ1位', 'Top Damage')}
                                    </span>
                                  )}
                                  {isObjLead && (
                                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-dl-weapon/15 border border-dl-weapon/40 text-dl-weapon font-semibold whitespace-nowrap">
                                      {tx('対物1位', 'Top Obj')}
                                    </span>
                                  )}
                                  {playerTitles.length > 0 && (
                                    <AwardBadgeList badges={playerTitles} size="xs" maxMobile={1} />
                                  )}
                                </div>
                              )}

                              {v && (
                                <div className="flex items-center gap-2 pt-0.5 text-[11px]">
                                  <span className={`font-semibold shrink-0 ${roleColor}`}>
                                    {v.roleLabel}
                                  </span>
                                  <span className="text-slate-500 shrink-0">·</span>
                                  <span className="text-slate-300 truncate flex-1">{v.primaryReason}</span>
                                  <div className="w-16 h-1.5 rounded-full bg-dl-panel overflow-hidden shrink-0 hidden sm:block">
                                    <div className={`h-full ${barColor}`} style={{ width: `${barWidth}%` }} />
                                  </div>
                                  <span className={`font-mono tabular-nums font-bold shrink-0 ${roleColor}`}>
                                    {v.roleKey === 'loss_culprit'
                                      ? tx(`負荷${v.burdenScore}`, `Pressure ${v.burdenScore}`)
                                      : group.key === 'loss'
                                        ? tx(`抗戦${v.resistanceScore}`, `Effort ${v.resistanceScore}`)
                                        : tx(`${v.impactScore}点`, `${v.impactScore} pts`)}
                                  </span>
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                  })}
                </div>
              </>
            ) : (
              /* SUB-TAB 2: In-Match Net Worth Timeline + Lane Matchup Comparison */
              <div id="timeline-lane-panel" className="space-y-5">
                {/* 1. Team Net Worth Lead Timeline Graph */}
                <div className="rounded-lg bg-dl-card/80 border border-dl-border p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-dl-amber shrink-0" />
                      <h3 className="text-read sm:text-sm font-bold text-white">
                        {tx('試合中チーム総ソウル差の推移（勝利チーム基準）', 'Team Soul Lead Timeline (Winning Team Perspective)')}
                      </h3>
                    </div>
                    {timelineSummary && (
                      <div className="flex flex-wrap items-center gap-3 text-[12px] font-mono tabular-nums">
                        <span className="text-dl-vitality">
                          {tx(
                            `勝利側最大リード +${timelineSummary.maxWinLeadSouls.toLocaleString()} (${timelineSummary.maxWinLeadMinute})`,
                            `Win Team Peak Lead +${timelineSummary.maxWinLeadSouls.toLocaleString()} (${timelineSummary.maxWinLeadMinute})`
                          )}
                        </span>
                        {timelineSummary.maxLossLeadSouls > 0 && (
                          <span className="text-dl-danger">
                            {tx(
                              `敗北側最大リード +${timelineSummary.maxLossLeadSouls.toLocaleString()} (${timelineSummary.maxLossLeadMinute})`,
                              `Loss Team Peak Lead +${timelineSummary.maxLossLeadSouls.toLocaleString()} (${timelineSummary.maxLossLeadMinute})`
                            )}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {!timelineSummary ? (
                    <p className="text-read text-slate-400 py-4 text-center">
                      {tx(
                        'この試合には時間帯別スナップショットデータ（stats[]）が含まれていません。',
                        'No periodic match snapshots (stats[]) are available for this match.'
                      )}
                    </p>
                  ) : (
                    (() => {
                      const pts = timelineSummary.points;
                      const maxAbsLead = Math.max(
                        4000,
                        ...pts.map((p) => Math.abs(p.winLeadSouls))
                      );
                      const W = 720;
                      const H = 220;
                      const pad = { top: 20, right: 24, bottom: 32, left: 60 };
                      const plotW = W - pad.left - pad.right;
                      const plotH = H - pad.top - pad.bottom;
                      const midY = pad.top + plotH / 2;

                      const getX = (idx: number) =>
                        pts.length <= 1
                          ? pad.left + plotW / 2
                          : pad.left + (idx / (pts.length - 1)) * plotW;
                      const getY = (diff: number) =>
                        midY - (diff / maxAbsLead) * (plotH / 2);

                      const lineCoords = pts.map(
                        (p, i) => `${getX(i).toFixed(1)},${getY(p.winLeadSouls).toFixed(1)}`
                      );
                      const linePath = `M ${lineCoords.join(' L ')}`;
                      const areaPath = `${linePath} L ${getX(pts.length - 1).toFixed(1)},${midY} L ${getX(0).toFixed(1)},${midY} Z`;

                      const activePt =
                        hoveredPointIdx !== null
                          ? pts[hoveredPointIdx]
                          : pts[pts.length - 1];

                      return (
                        <div className="space-y-3">
                          <p className="text-read text-slate-200 leading-relaxed">
                            {timelineSummary.comebackSummary}
                          </p>

                          {/* Active point readout */}
                          <div className="rounded-md bg-dl-panel/85 border border-dl-border/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono tabular-nums">
                            <span className="font-sans font-bold text-white">
                              {tx(`${activePt.minuteLabel} 時点の戦況`, `Match State at ${activePt.minuteLabel}`)}
                            </span>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span className="text-dl-vitality">
                                {tx('勝利側', 'Win Side')} {activePt.winTeamSouls.toLocaleString()}
                              </span>
                              <span className="text-dl-danger">
                                {tx('敗北側', 'Loss Side')} {activePt.lossTeamSouls.toLocaleString()}
                              </span>
                              <span
                                className={
                                  activePt.winLeadSouls >= 0
                                    ? 'text-dl-vitality font-bold'
                                    : 'text-dl-danger font-bold'
                                }
                              >
                                {tx('差', 'Diff')} {activePt.winLeadSouls >= 0 ? `+${activePt.winLeadSouls.toLocaleString()}` : activePt.winLeadSouls.toLocaleString()}
                              </span>
                              {activePt.playerSouls !== null && (
                                <span className="text-dl-amber">
                                  {tx('対象プレイヤー', 'Selected')} {activePt.playerSouls.toLocaleString()}
                                  {activePt.laneOppAvgSouls !== null
                                    ? tx(
                                        ` vs 対面平均 ${activePt.laneOppAvgSouls.toLocaleString()}`,
                                        ` vs Lane Opp Avg ${activePt.laneOppAvgSouls.toLocaleString()}`
                                      )
                                    : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <svg
                            id="match-timeline-svg"
                            viewBox={`0 0 ${W} ${H}`}
                            className="w-full h-52 select-none overflow-visible"
                            role="img"
                            aria-label={tx('試合中のチーム間ソウル差グラフ', 'In-match team soul lead timeline graph')}
                          >
                            <defs>
                              <linearGradient id="timelineLeadGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="rgba(52, 211, 153, 0.35)" />
                                <stop offset="50%" stopColor="rgba(52, 211, 153, 0.03)" />
                                <stop offset="50%" stopColor="rgba(248, 113, 113, 0.03)" />
                                <stop offset="100%" stopColor="rgba(248, 113, 113, 0.35)" />
                              </linearGradient>
                            </defs>

                            {/* Horizontal ticks */}
                            {[-1, -0.5, 0, 0.5, 1].map((r) => {
                              const y = midY - r * (plotH / 2);
                              const val = Math.round(r * maxAbsLead);
                              return (
                                <g key={r}>
                                  <line
                                    x1={pad.left}
                                    y1={y}
                                    x2={W - pad.right}
                                    y2={y}
                                    stroke={r === 0 ? 'rgba(255,255,255,0.38)' : 'rgba(148,163,184,0.18)'}
                                    strokeDasharray={r === 0 ? undefined : '3 3'}
                                  />
                                  <text
                                    x={pad.left - 8}
                                    y={y + 3}
                                    textAnchor="end"
                                    fill={r > 0 ? '#34d399' : r < 0 ? '#f87171' : '#94a3b8'}
                                    fontSize="10"
                                    fontFamily="var(--font-mono)"
                                  >
                                    {val > 0 ? `+${Math.round(val / 1000)}k` : val < 0 ? `${Math.round(val / 1000)}k` : '0'}
                                  </text>
                                </g>
                              );
                            })}

                            <path d={areaPath} fill="url(#timelineLeadGrad)" />
                            <path
                              d={linePath}
                              fill="none"
                              stroke="#f5be4f"
                              strokeWidth={2.5}
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />

                            {pts.map((p, i) => {
                              const cx = getX(i);
                              const cy = getY(p.winLeadSouls);
                              const isPositive = p.winLeadSouls >= 0;
                              const isHover = hoveredPointIdx === i;
                              return (
                                <g
                                  key={`${p.timeStampS}-${i}`}
                                  className="cursor-pointer"
                                  onMouseEnter={() => setHoveredPointIdx(i)}
                                  onMouseLeave={() => setHoveredPointIdx(null)}
                                >
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r={isHover ? 6 : 4}
                                    fill={isPositive ? '#34d399' : '#f87171'}
                                    stroke="#0c0e12"
                                    strokeWidth={1.5}
                                  />
                                  <text
                                    x={cx}
                                    y={H - 10}
                                    textAnchor="middle"
                                    fill={isHover ? '#f5be4f' : '#94a3b8'}
                                    fontSize="10"
                                    fontFamily="var(--font-mono)"
                                  >
                                    {p.minuteLabel}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                      );
                    })()
                  )}
                </div>

                {/* 2. Lane Matchup Comparison (9~12 min) */}
                <div id="lane-matchup-card" className="rounded-lg bg-dl-card/80 border border-dl-border p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Swords className="w-4 h-4 text-dl-spirit shrink-0" />
                      <h3 className="text-read sm:text-sm font-bold text-white">
                        {tx('レーン対面比較（序盤レーニング評価）', 'Lane Matchup Comparison (Early Laning)')}
                      </h3>
                    </div>
                    {laneMatchup && (
                      <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono">
                        <span className="text-slate-300">
                          {laneMatchup.laneLabel} · {laneMatchup.snapshotMinuteLabel}
                          {laneMatchup.firstGuardianFallSec
                            ? tx(
                                ` (1stタワー ${formatSecondsMMSS(laneMatchup.firstGuardianFallSec)})`,
                                ` (1st Guardian ${formatSecondsMMSS(laneMatchup.firstGuardianFallSec)})`
                              )
                            : ''}
                        </span>
                        <span
                          id="lane-matchup-verdict"
                          className={`px-2 py-0.5 rounded font-bold border ${
                            laneMatchup.verdict === 'win'
                              ? 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/40'
                              : laneMatchup.verdict === 'loss'
                                ? 'bg-dl-danger/15 text-dl-danger border-dl-danger/40'
                                : 'bg-dl-amber/15 text-dl-amber border-dl-amber/40'
                          }`}
                        >
                          {laneMatchup.verdictLabel}
                        </span>
                      </div>
                    )}
                  </div>

                  {!laneMatchup ? (
                    <p className="text-read text-slate-400 py-3">
                      {tx(
                        'この試合には割り当てレーン（assigned_lane）情報が記録されていません。',
                        'Assigned lane metadata is not available for this match.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 text-read">
                        <p className="text-slate-200 leading-relaxed flex-1 min-w-[240px]">
                          {laneMatchup.summaryText}
                        </p>
                        <div className="font-mono tabular-nums text-[12px] text-slate-300 shrink-0 text-right space-y-0.5">
                          <div>
                            {tx('総ソウル(中立・キル込)', 'Total Souls (incl. Neutral/Kills)')}{' '}
                            <strong className="text-dl-vitality">{laneMatchup.allySouls10m.toLocaleString()}</strong>
                            <span className="mx-1.5 text-slate-500">vs</span>
                            <strong className="text-dl-danger">{laneMatchup.enemySouls10m.toLocaleString()}</strong>
                          </div>
                          {typeof laneMatchup.allyLaneOrbSouls === 'number' &&
                            typeof laneMatchup.enemyLaneOrbSouls === 'number' && (
                              <div className="text-[11px] text-slate-400">
                                {tx('純レーン+オーブ(中立・キル除外)', 'Pure Lane + Orbs (excl. Neutral/Kills)')}{' '}
                                <strong className="text-dl-spirit">
                                  {laneMatchup.allyLaneOrbSouls.toLocaleString()}
                                </strong>
                                <span className="mx-1 text-slate-500">vs</span>
                                <strong className="text-slate-200">
                                  {laneMatchup.enemyLaneOrbSouls.toLocaleString()}
                                </strong>
                              </div>
                            )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[
                          {
                            title: tx(`自軍レーン (${laneMatchup.laneLabel})`, `Ally Lane (${laneMatchup.laneLabel})`),
                            rows: laneMatchup.allies,
                            accent: 'text-dl-vitality border-dl-vitality/30 bg-dl-vitality/8',
                          },
                          {
                            title: tx('相手対面レーン', 'Opposing Lane'),
                            rows: laneMatchup.enemies,
                            accent: 'text-dl-danger border-dl-danger/30 bg-dl-danger/8',
                          },
                        ].map((side) => (
                          <div key={side.title} className="space-y-1.5">
                            <div className={`px-2.5 py-1 rounded border text-[11px] font-bold ${side.accent}`}>
                              {side.title}
                            </div>
                            <div className="divide-y divide-dl-border/60 rounded-md bg-dl-panel/75 border border-dl-border/80">
                              {side.rows.map((row) => (
                                <div
                                  key={row.accountId}
                                  className={`px-3 py-2 flex items-center justify-between gap-2 text-[12px] ${
                                    row.isCurrent ? 'bg-dl-amber/10' : ''
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <HeroIcon
                                      heroId={row.heroId}
                                      heroName={row.hero}
                                      heroImageMap={heroImageMap}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-semibold text-white truncate flex items-center gap-1.5">
                                        <span className="truncate">{formatHeroName(row.hero)}</span>
                                        {row.isCurrent && (
                                          <span className="px-1.5 py-0.2 rounded bg-dl-amber text-black text-[11px] font-bold shrink-0">
                                            {tx('対象', 'Selected')}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-slate-400 truncate font-mono">
                                        {row.personaName || `ID ${row.accountId}`}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right font-mono tabular-nums shrink-0">
                                    <div className="text-dl-amber font-bold">
                                      {row.souls10m.toLocaleString()} Souls
                                    </div>
                                    <div className="text-[11px] text-slate-300">
                                      LH {row.lh10m} / Deny {row.denies10m} · {row.kills10m}K/{row.deaths10m}D
                                    </div>
                                    {typeof row.laneCreepOrbSouls10m === 'number' && (
                                      <div className="text-[11px] text-slate-400">
                                        {tx('純レーン', 'Lane')} {row.laneCreepOrbSouls10m.toLocaleString()}
                                        {typeof row.neutralKills10m === 'number' && row.neutralKills10m > 0
                                          ? tx(
                                              ` · 中立${row.neutralKills10m}(+${(row.neutralSouls10m || 0).toLocaleString()})`,
                                              ` · Neutrals ${row.neutralKills10m} (+${(row.neutralSouls10m || 0).toLocaleString()})`
                                            )
                                          : ''}
                                        {typeof row.playerKillSouls10m === 'number' && row.playerKillSouls10m >= 150
                                          ? tx(
                                              ` · キル+${row.playerKillSouls10m.toLocaleString()}`,
                                              ` · Kills +${row.playerKillSouls10m.toLocaleString()}`
                                            )
                                          : ''}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      )}

      {showSpotlightShareModal && match && accountability && (
        <Suspense fallback={null}>
          <ShareCardModal
            match={match}
            accountability={accountability}
            matchTitles={titlesByPlayerId.get(match.id)}
            initialMode="spotlight"
            onClose={() => setShowSpotlightShareModal(false)}
            onToast={onToast}
          />
        </Suspense>
      )}
    </section>
  );
};
