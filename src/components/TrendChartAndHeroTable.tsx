import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Filter,
  Loader2,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  HeroCommunityBenchmark,
  MatchRecord,
  PlayerHeroCareerStats,
} from '../types/deadlock';
import { getDurationMinutesFloat, resolveHeroName } from '../utils/deadlockLogic';
import { analyzeHeroCareer } from '../utils/heroCareerInsights';
import { ALL_AWARD_ICON_KEYS, computeHeroMedals, computeProfileMedals } from '../utils/awards';
import { useI18n } from '../i18n';
import { HeroIcon } from './DeadlockIcons';
import { AwardBadgeList } from './AwardBadge';
import { AwardCatalogModal } from './AwardCatalog';

interface TrendChartAndHeroTableProps {
  matches: MatchRecord[];
  selectedMatchId: string | null;
  careerHeroRows: PlayerHeroCareerStats[];
  loadedHeroRows: PlayerHeroCareerStats[];
  isLoadingCareerStats?: boolean;
  careerPlayerLabel?: string | null;
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null;
  matchRosters?: Record<string, MatchRecord[]> | null;
  activeHeroFilter: string | null;
  heroImageMap?: Record<number, string> | null;
  onSelectMatch: (id: string) => void;
  onToggleHeroFilter: (hero: string) => void;
  onCopyPrompt?: (text: string) => void;
}

function formatTotalHours(sec: number, isEn: boolean): string {
  const hours = sec / 3600;
  if (hours >= 10) return isEn ? `${Math.round(hours)}h` : `${Math.round(hours)}時間`;
  if (hours >= 1) return isEn ? `${hours.toFixed(1)}h` : `${hours.toFixed(1)}時間`;
  const mins = Math.max(1, Math.round(sec / 60));
  return isEn ? `${mins}m` : `${mins}分`;
}

export const TrendChartAndHeroTable: React.FC<TrendChartAndHeroTableProps> = ({
  matches,
  selectedMatchId,
  careerHeroRows,
  loadedHeroRows,
  isLoadingCareerStats = false,
  careerPlayerLabel = null,
  heroStatsMap = null,
  matchRosters = null,
  activeHeroFilter,
  heroImageMap,
  onSelectMatch,
  onToggleHeroFilter,
  onCopyPrompt,
}) => {
  const { lang, tx, isEn, formatHeroName, formatHeroShortName } = useI18n();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [scope, setScope] = useState<'career' | 'loaded'>('career');
  const [selectedHeroName, setSelectedHeroName] = useState<string | null>(null);
  const [showTrendChart, setShowTrendChart] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 768
  );
  const [catalogModalScope, setCatalogModalScope] = useState<'profile' | 'hero' | null>(null);

  const hasCareerRows = careerHeroRows.length > 0;
  const effectiveScope: 'career' | 'loaded' = hasCareerRows ? scope : 'loaded';
  const activeRows = effectiveScope === 'career' ? careerHeroRows : loadedHeroRows;

  const careerTotalGames = useMemo(
    () => careerHeroRows.reduce((sum, r) => sum + r.games, 0),
    [careerHeroRows]
  );
  const loadedTotalGames = useMemo(
    () => loadedHeroRows.reduce((sum, r) => sum + r.games, 0),
    [loadedHeroRows]
  );

  const summaryTotals = useMemo(() => {
    const totalGames = activeRows.reduce((s, r) => s + r.games, 0);
    const totalWins = activeRows.reduce((s, r) => s + r.wins, 0);
    const totalSec = activeRows.reduce((s, r) => s + r.timePlayedSec, 0);
    return {
      totalGames,
      totalWins,
      winRate: totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0,
      heroCount: activeRows.length,
      totalSec,
    };
  }, [activeRows]);

  // Switch back to all-time career automatically when a new career dataset arrives
  useEffect(() => {
    if (careerHeroRows.length > 0) {
      setScope('career');
    }
  }, [careerHeroRows]);

  // Keep selected hero valid within activeRows (default to most-played hero)
  useEffect(() => {
    if (activeRows.length === 0) {
      setSelectedHeroName(null);
      return;
    }
    if (!selectedHeroName || !activeRows.some((r) => r.hero === selectedHeroName)) {
      setSelectedHeroName(activeRows[0].hero);
    }
  }, [activeRows, selectedHeroName]);

  const selectedRow = useMemo(() => {
    if (activeRows.length === 0) return null;
    return activeRows.find((r) => r.hero === selectedHeroName) || activeRows[0];
  }, [activeRows, selectedHeroName]);

  const loadedMatchesCountForSelected = useMemo(() => {
    if (!selectedRow) return 0;
    return matches.filter((m) => {
      if (selectedRow.heroId && m.heroId && selectedRow.heroId === m.heroId) return true;
      return resolveHeroName({ heroId: m.heroId, heroName: m.hero }) === selectedRow.hero;
    }).length;
  }, [matches, selectedRow]);

  const heroInsight = useMemo(() => {
    if (!selectedRow) return null;
    return analyzeHeroCareer({
      row: selectedRow,
      heroStatsMap,
      recentMatches: matches,
      lang,
    });
  }, [selectedRow, heroStatsMap, matches, lang]);

  const profileMedals = useMemo(
    () => computeProfileMedals({ rows: activeRows, recentMatches: matches, matchRosters, lang }),
    [activeRows, matches, matchRosters, lang]
  );

  const heroMedals = useMemo(() => {
    if (!selectedRow || !heroInsight) return [];
    return computeHeroMedals({
      row: selectedRow,
      allRows: activeRows,
      heroInsight,
      lang,
    });
  }, [selectedRow, activeRows, heroInsight, lang]);

  const earnedMedalIds = useMemo(
    () => new Set([...profileMedals.map((m) => m.id), ...heroMedals.map((m) => m.id)]),
    [profileMedals, heroMedals]
  );

  // Trend chart data (unchanged: up to latest 12 loaded matches)
  const chartMatches = matches.slice(0, 12);
  const width = 640;
  const height = 240;
  const pad = { top: 20, right: 44, bottom: 38, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const spmValues = chartMatches.map((m) => Math.round(m.souls / getDurationMinutesFloat(m)));
  const kdaValues = chartMatches.map((m) =>
    Number(((m.kills + m.assists) / Math.max(1, m.deaths)).toFixed(2))
  );

  const maxSpm = Math.max(1400, Math.ceil((Math.max(0, ...spmValues) + 150) / 200) * 200);
  const maxKda = Math.max(6, Math.ceil(Math.max(0, ...kdaValues) + 1));

  const count = chartMatches.length;
  const slotW = count > 0 ? plotW / count : plotW;
  const barW = Math.min(34, Math.max(12, slotW * 0.52));

  const getXCenter = (i: number) => pad.left + slotW * i + slotW / 2;
  const getSpmY = (v: number) => pad.top + plotH - (v / maxSpm) * plotH;
  const getKdaY = (v: number) => pad.top + plotH - (v / maxKda) * plotH;

  const linePoints = chartMatches
    .map((_, i) => `${getXCenter(i).toFixed(1)},${getKdaY(kdaValues[i]).toFixed(1)}`)
    .join(' ');

  const hoveredMatch = hoveredIdx !== null ? chartMatches[hoveredIdx] : null;
  const isSampleCareer = effectiveScope === 'career' && careerHeroRows[0]?.source === 'sample';

  // Nothing to chart or list before the first search
  if (matches.length === 0 && careerHeroRows.length === 0 && !isLoadingCareerStats) return null;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Interactive Dual-Axis Trend Chart */}
      <div className="lg:col-span-7 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5 flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white">
              {tx(
                'ソウル効率 (Souls/分) ＆ KDA 推移（左が最新）',
                'Souls/min & KDA Trend (Newest Left)'
              )}
            </h2>
            <p className="text-read text-slate-400 hidden sm:block">
              {tx(
                'バーをクリックすると該当試合の詳細診断を表示します（最大直近12試合）',
                'Click any bar to inspect that match diagnosis (up to last 12 matches)'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-[12px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-dl-amber inline-block" />
                {tx('Souls/分', 'Souls/m')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-dl-spirit inline-block" />
                KDA
              </span>
            </div>
            <button
              id="btn-toggle-trend-chart"
              type="button"
              aria-expanded={showTrendChart}
              onClick={() => setShowTrendChart((v) => !v)}
              className="md:hidden px-2 py-1 rounded-md bg-dl-card border border-dl-border text-[12px] text-dl-spirit font-semibold inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
            >
              <span>{showTrendChart ? tx('閉じる', 'Hide') : tx('グラフを開く', 'Show')}</span>
              {showTrendChart ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className={showTrendChart ? 'block' : 'hidden md:block'}>
        {chartMatches.length === 0 ? (
          <div className="h-60 flex items-center justify-center rounded-lg border border-dashed border-dl-border text-read text-slate-400">
            {tx(
              '試合データが記録されると推移グラフが表示されます',
              'Trend chart appears once match data is loaded'
            )}
          </div>
        ) : (
          <div className="relative flex-1 min-h-[240px]">
            {hoveredMatch && hoveredIdx !== null && (
              <div className="mb-2 px-3 py-1.5 rounded-md bg-dl-card border border-dl-border text-[12px] font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans font-semibold text-white">
                  {hoveredIdx === 0 ? tx('#1 最新', '#1 Latest') : `#${hoveredIdx + 1}`} ·{' '}
                  {formatHeroName(hoveredMatch.hero)} (
                  {hoveredMatch.result === 'Win' ? tx('勝利', 'Win') : tx('敗北', 'Loss')})
                </span>
                <span className="text-slate-300">
                  <span className="text-dl-amber">{spmValues[hoveredIdx].toLocaleString()} souls/m</span>
                  {' · '}
                  <span className="text-dl-spirit">{kdaValues[hoveredIdx]} KDA</span>
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-60 select-none overflow-visible"
              role="img"
              aria-label={tx('ソウル効率とKDAの試合推移グラフ', 'Souls per minute and KDA trend chart')}
            >
              {/* Horizontal Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = pad.top + plotH * (1 - ratio);
                const spmTick = Math.round(maxSpm * ratio);
                const kdaTick = (maxKda * ratio).toFixed(1);
                return (
                  <g key={ratio}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={width - pad.right}
                      y2={y}
                      stroke="rgba(40,49,65,0.55)"
                      strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={pad.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {spmTick}
                    </text>
                    <text
                      x={width - pad.right + 8}
                      y={y + 3}
                      textAnchor="start"
                      fill="#38bdf8"
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {kdaTick}
                    </text>
                  </g>
                );
              })}

              {/* Bars (Souls/min) */}
              {chartMatches.map((m, i) => {
                const x = getXCenter(i) - barW / 2;
                const y = getSpmY(spmValues[i]);
                const barH = Math.max(2, pad.top + plotH - y);
                const isSelected = m.id === selectedMatchId;
                const label = i === 0 ? tx('最新', 'Latest') : `#${i + 1}`;
                return (
                  <g
                    key={m.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onSelectMatch(m.id)}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={4}
                      fill={isSelected ? 'rgba(245, 190, 79, 0.85)' : 'rgba(217, 155, 38, 0.55)'}
                      stroke={isSelected ? '#f5be4f' : '#d99b26'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <text
                      x={getXCenter(i)}
                      y={height - 14}
                      textAnchor="middle"
                      fill={i === 0 ? '#f5be4f' : '#94a3b8'}
                      fontSize="10"
                      fontWeight={i === 0 ? '700' : '500'}
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* KDA Line */}
              {count > 1 && (
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={linePoints}
                  pointerEvents="none"
                />
              )}

              {/* KDA Points */}
              {chartMatches.map((m, i) => (
                <circle
                  key={`pt-${m.id}`}
                  cx={getXCenter(i)}
                  cy={getKdaY(kdaValues[i])}
                  r={m.id === selectedMatchId ? 5 : 3.5}
                  fill="#38bdf8"
                  stroke="#0c0e12"
                  strokeWidth={1.5}
                  pointerEvents="none"
                />
              ))}
            </svg>
          </div>
        )}
        </div>
      </div>

      {/* Right: All-Time Career Hero Breakdown Table */}
      <div className="lg:col-span-5 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5 flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-white">
                {tx('ヒーロー別成績サマリー', 'Hero Performance Summary')}
              </h2>
              {isLoadingCareerStats ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-dl-spirit/15 text-dl-spirit border border-dl-spirit/30">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {tx('通算取得中', 'Syncing all-time')}
                </span>
              ) : effectiveScope === 'career' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-dl-amber/15 text-dl-amberLight border border-dl-amber/35">
                  {isSampleCareer
                    ? tx('サンプル通算', 'Sample All-Time')
                    : tx('全試合通算', 'All-Time Career')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-dl-card text-slate-300 border border-dl-border">
                  {tx('読み込み済のみ', 'Loaded Only')}
                </span>
              )}
            </div>
            <p className="text-read text-slate-400 mt-0.5">
              {tx(
                'ヒーロー行を選ぶと下に通算傾向とアドバイスを表示します',
                'Select a hero row to view career tendencies & tailored advice below'
              )}
            </p>
          </div>

          {hasCareerRows && (
            <div className="inline-flex rounded-lg bg-dl-bg border border-dl-border p-0.5 text-[12px]">
              <button
                id="btn-hero-scope-career"
                type="button"
                onClick={() => setScope('career')}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer whitespace-nowrap ${
                  effectiveScope === 'career'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tx(`通算 (${careerTotalGames})`, `All-Time (${careerTotalGames})`)}
              </button>
              <button
                id="btn-hero-scope-loaded"
                type="button"
                onClick={() => setScope('loaded')}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer whitespace-nowrap ${
                  effectiveScope === 'loaded'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tx(`直近 (${loadedTotalGames})`, `Recent (${loadedTotalGames})`)}
              </button>
            </div>
          )}
        </div>

        {/* Career totals mini strip */}
        {activeRows.length > 0 && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-dl-card/70 border border-dl-border/80 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span className="text-slate-300">
                <span className="text-slate-400 font-sans mr-1">{tx('合計', 'Total')}</span>
                <strong className="text-white">{summaryTotals.totalGames.toLocaleString()}</strong>
                {tx('戦', 'G')}
              </span>
              <span className={summaryTotals.winRate >= 50 ? 'text-dl-vitality font-semibold' : 'text-dl-danger font-semibold'}>
                {tx('勝率', 'WR')} {summaryTotals.winRate}%
              </span>
              <span className="text-slate-300">
                {summaryTotals.heroCount} {tx('ヒーロー', 'heroes')}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
              {effectiveScope === 'career' && careerPlayerLabel
                ? careerPlayerLabel
                : formatTotalHours(summaryTotals.totalSec, isEn)}
            </div>
          </div>
        )}

        <div
          id="profile-medals-bar"
          className="mb-3 px-3 py-2 rounded-lg bg-dl-bg/75 border border-dl-amber/25 flex flex-wrap items-center gap-2"
        >
          <span className="text-[11px] font-bold text-dl-amberLight uppercase tracking-wide shrink-0">
            {tx('プロフィール勲章', 'Profile Medals')}
          </span>
          {profileMedals.length > 0 ? (
            <AwardBadgeList badges={profileMedals} size="sm" />
          ) : (
            <span className="text-[11px] text-slate-500">
              {tx('データ追加で自動解放', 'Play or load more games to unlock')}
            </span>
          )}
          <button
            id="btn-open-award-catalog-profile"
            type="button"
            onClick={() => setCatalogModalScope('profile')}
            className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-dl-amber/40 bg-dl-amber/10 text-dl-amberLight hover:bg-dl-amber hover:text-black text-[11px] font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Award className="w-3 h-3 shrink-0" />
            <span>
              {tx(
                `勲章一覧 (${ALL_AWARD_ICON_KEYS.length})`,
                `All Medals (${ALL_AWARD_ICON_KEYS.length})`
              )}
            </span>
          </button>
        </div>

        <div className="overflow-x-auto max-h-[290px] overflow-y-auto rounded-lg border border-dl-border/50">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-dl-panel z-10">
              <tr className="border-b border-dl-border text-[11px] sm:text-[12px] text-slate-400">
                <th className="py-2 px-1.5 sm:px-2 font-semibold whitespace-nowrap">{tx('ヒーロー', 'Hero')}</th>
                <th className="py-2 px-1.5 sm:px-2 text-center font-semibold whitespace-nowrap">{tx('通算', 'Games')}</th>
                <th className="py-2 px-1.5 sm:px-2 text-center font-semibold whitespace-nowrap">{tx('勝率', 'WR')}</th>
                <th className="py-2 px-1.5 sm:px-2 text-right font-semibold whitespace-nowrap">{tx('KDA', 'KDA')}</th>
                <th className="py-2 px-1.5 sm:px-2 text-right font-semibold whitespace-nowrap">{tx('Souls/分', 'Souls/m')}</th>
              </tr>
            </thead>
            <tbody id="hero-table-body" className="divide-y divide-dl-border/60 text-[12px] sm:text-read font-mono tabular-nums">
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center font-sans text-slate-400">
                    {tx('データがありません', 'No data yet')}
                  </td>
                </tr>
              ) : (
                activeRows.map((row) => {
                  const isSelected = selectedRow?.hero === row.hero;
                  const isFiltered = activeHeroFilter === row.hero;
                  return (
                    <tr
                      key={row.hero}
                      data-hero-row={row.hero}
                      onClick={() => setSelectedHeroName(row.hero)}
                      className={`cursor-pointer transition ${
                        isSelected
                          ? 'bg-dl-amber/15'
                          : 'hover:bg-dl-card/60'
                      }`}
                    >
                      <td className="py-2 px-1.5 sm:px-2 font-sans font-bold text-white whitespace-nowrap">
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <span
                            className={`w-1 h-5 rounded-full shrink-0 ${
                              isSelected ? 'bg-dl-amber' : 'bg-transparent'
                            }`}
                          />
                          <HeroIcon
                            heroId={row.heroId}
                            heroName={row.hero}
                            heroImageMap={heroImageMap}
                            size="xs"
                          />
                          <span className="truncate max-w-[92px] sm:max-w-none">
                            <span className="sm:hidden">{formatHeroShortName(row.hero)}</span>
                            <span className="hidden sm:inline">{formatHeroName(row.hero)}</span>
                          </span>
                          {isFiltered && (
                            <span
                              className="hidden sm:inline px-1.5 py-0.2 rounded text-[11px] bg-dl-spirit/20 text-dl-spirit font-semibold shrink-0"
                              title={tx('試合一覧を絞り込み中', 'Filtering match list')}
                            >
                              {tx('絞込', 'Filter')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-1.5 sm:px-2 text-center text-slate-200 font-semibold whitespace-nowrap">{row.games}</td>
                      <td
                        className={`py-2 px-1.5 sm:px-2 text-center font-semibold whitespace-nowrap ${
                          row.winRate >= 50 ? 'text-dl-vitality' : 'text-dl-danger'
                        }`}
                      >
                        {row.winRate}%
                      </td>
                      <td className="py-2 px-1.5 sm:px-2 text-right text-dl-spirit font-medium whitespace-nowrap">{row.avgKda}</td>
                      <td className="py-2 px-1.5 sm:px-2 text-right text-dl-amber font-semibold whitespace-nowrap">
                        {row.avgSpm.toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!hasCareerRows && loadedHeroRows.length > 0 && !isLoadingCareerStats && (
          <p className="mt-2.5 text-[12px] text-slate-400">
            {tx(
              '※ プレイヤー名またはSteam IDで取得すると、全試合通算のヒーロー別戦績が自動表示されます。',
              '* Fetch via Steam player name or ID to load your full all-time career hero stats automatically.'
            )}
          </p>
        )}
      </div>

      {/* Bottom Full-Width: Selected Hero Career Tendency & Personalized Advice */}
      {selectedRow && heroInsight && (
        <div
          id="hero-career-insight-panel"
          className="lg:col-span-12 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-5"
        >
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-dl-border/80">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <HeroIcon
                heroId={selectedRow.heroId}
                heroName={selectedRow.hero}
                heroImageMap={heroImageMap}
                size="md"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="selected-hero-insight-name" className="text-lg font-bold text-white truncate">
                    {formatHeroName(selectedRow.hero)}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md text-[12px] font-semibold bg-dl-spirit/15 text-dl-spirit border border-dl-spirit/30">
                    {heroInsight.roleLabel}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[12px] font-semibold border ${
                      heroInsight.confidenceTier === 'high'
                        ? 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/30'
                        : heroInsight.confidenceTier === 'medium'
                          ? 'bg-dl-amber/15 text-dl-amberLight border-dl-amber/30'
                          : 'bg-dl-card text-slate-300 border-dl-border'
                    }`}
                  >
                    {heroInsight.confidenceLabel}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {heroMedals.length > 0 && (
                    <>
                      <span className="text-[11px] font-bold text-slate-400 shrink-0">
                        {tx('ヒーロー勲章:', 'Hero Medals:')}
                      </span>
                      <AwardBadgeList badges={heroMedals} size="md" />
                    </>
                  )}
                  <button
                    id="btn-open-award-catalog-hero"
                    type="button"
                    onClick={() => setCatalogModalScope('hero')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-dl-amber/40 bg-dl-amber/10 text-dl-amberLight hover:bg-dl-amber hover:text-black text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
                  >
                    <Award className="w-3 h-3 shrink-0" />
                    <span>{tx('ヒーロー勲章一覧', 'Hero Medals List')}</span>
                  </button>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-read font-mono tabular-nums text-slate-300">
                  <span>
                    <strong className="text-white">{selectedRow.games}</strong>
                    {tx('戦', 'G')} ({selectedRow.wins}
                    {tx('勝', 'W')}-{selectedRow.losses}
                    {tx('敗', 'L')} ·{' '}
                    <strong className={selectedRow.winRate >= 50 ? 'text-dl-vitality' : 'text-dl-danger'}>
                      {selectedRow.winRate}%
                    </strong>
                    <span className="text-slate-400 ml-1">
                      ({tx('平均', 'avg')} {heroInsight.winRateBenchmarkPct}%)
                    </span>
                    )
                  </span>
                  <span>
                    {tx('平均K/D/A', 'Avg K/D/A')}{' '}
                    <strong className="text-white">
                      {selectedRow.avgKills} / {selectedRow.avgDeaths} / {selectedRow.avgAssists}
                    </strong>{' '}
                    <span className="text-dl-spirit">({selectedRow.avgKda})</span>
                  </span>
                  <span className="text-slate-400">
                    {tx('平均時間', 'Avg')} {selectedRow.avgDurationMin}
                    {tx('分', 'm')} · {tx('累計', 'Total')}{' '}
                    {formatTotalHours(selectedRow.timePlayedSec, isEn)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {loadedMatchesCountForSelected > 0 && (
                <button
                  id="btn-filter-selected-hero"
                  type="button"
                  onClick={() => onToggleHeroFilter(selectedRow.hero)}
                  className={`px-3 py-1.5 rounded-lg text-read font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
                    activeHeroFilter === selectedRow.hero
                      ? 'bg-dl-amber text-black border-dl-amber'
                      : 'bg-dl-card text-slate-200 border-dl-border hover:border-dl-amber/60'
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>
                    {activeHeroFilter === selectedRow.hero
                      ? tx('試合絞り込みを解除', 'Clear Match Filter')
                      : tx(
                          `試合一覧を絞り込み (${loadedMatchesCountForSelected}戦)`,
                          `Filter Match List (${loadedMatchesCountForSelected})`
                        )}
                  </span>
                </button>
              )}

              {onCopyPrompt && (
                <button
                  id="btn-copy-hero-career-prompt"
                  type="button"
                  onClick={() => onCopyPrompt(heroInsight.aiCoachingPrompt)}
                  className="px-3 py-1.5 rounded-lg text-read font-semibold bg-dl-card border border-dl-amber/40 text-dl-amberLight hover:bg-dl-amber hover:text-black transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{tx('AI相談プロンプト', 'Copy AI Prompt')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Main 2-column Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: 6-Axis Community Benchmark Bars + Extra Career Stats + Recent Form */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-dl-card/70 border border-dl-border rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-read font-bold text-white uppercase tracking-wide">
                    {tx('同ヒーロー平均との6軸比較', '6-Axis vs Hero Average')}
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {tx('中央線 = 同ヒーロー平均', 'Center line = hero avg')}
                  </span>
                </div>

                <div className="space-y-3">
                  {heroInsight.metrics.map((m) => {
                    const barColor =
                      m.tone === 'good'
                        ? 'bg-dl-vitality'
                        : m.tone === 'bad'
                          ? 'bg-dl-danger'
                          : m.tone === 'warn'
                            ? 'bg-dl-amber'
                            : 'bg-dl-spirit';
                    const badgeColor =
                      m.tone === 'good'
                        ? 'text-dl-vitality'
                        : m.tone === 'bad'
                          ? 'text-dl-danger'
                          : m.tone === 'warn'
                            ? 'text-dl-amberLight'
                            : 'text-slate-300';
                    return (
                      <div key={m.key}>
                        <div className="flex items-center justify-between text-[12px] mb-1">
                          <span className="text-slate-200 font-medium">{m.label}</span>
                          <div className="font-mono tabular-nums flex items-center gap-2">
                            <span className="text-white font-semibold">{m.playerValueText}</span>
                            <span className="text-slate-500">/ {m.benchmarkValueText}</span>
                            <span className={`font-bold min-w-[42px] text-right ${badgeColor}`}>
                              {m.diffPct >= 0 ? `+${m.diffPct}%` : `${m.diffPct}%`}
                            </span>
                          </div>
                        </div>
                        <div className="relative h-2 rounded-full bg-dl-bg overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${m.scorePct}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-400/70"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Extra Career Metrics Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-read">
                <div className="bg-dl-card/60 border border-dl-border/80 rounded-lg p-2.5">
                  <div className="text-[11px] text-slate-400">{tx('平均Deny / 試合', 'Denies / Game')}</div>
                  <div className="font-mono font-bold text-white mt-0.5 tabular-nums">
                    {selectedRow.deniesPerMatch.toFixed(1)}
                  </div>
                </div>
                <div className="bg-dl-card/60 border border-dl-border/80 rounded-lg p-2.5">
                  <div className="text-[11px] text-slate-400">{tx('平均オブジェクトDmg', 'Avg Obj Dmg')}</div>
                  <div className="font-mono font-bold text-dl-amber mt-0.5 tabular-nums">
                    {selectedRow.avgObj.toLocaleString()}
                  </div>
                </div>
                {selectedRow.damagePerSoul !== null && (
                  <div className="bg-dl-card/60 border border-dl-border/80 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-400">{tx('ソウル効率火力', 'Dmg / Soul')}</div>
                    <div className="font-mono font-bold text-dl-spirit mt-0.5 tabular-nums">
                      {selectedRow.damagePerSoul.toFixed(2)}
                    </div>
                  </div>
                )}
                {selectedRow.accuracyPct !== null && (
                  <div className="bg-dl-card/60 border border-dl-border/80 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-400">{tx('射撃精度 / クリ率', 'Accuracy / Crit')}</div>
                    <div className="font-mono font-bold text-white mt-0.5 tabular-nums">
                      {selectedRow.accuracyPct.toFixed(1)}%
                      {selectedRow.critShotRatePct !== null && (
                        <span className="text-slate-400 text-[12px] font-normal">
                          {' '}
                          / {selectedRow.critShotRatePct.toFixed(1)}%
                        </span>
                      )}
                    </div>
                  </div>
                )}
                {selectedRow.damageTakenPerMin !== null && (
                  <div className="bg-dl-card/60 border border-dl-border/80 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-400">{tx('被ダメ / 軽減 (/分)', 'Taken / Mit (/m)')}</div>
                    <div className="font-mono font-bold text-slate-200 mt-0.5 tabular-nums">
                      {selectedRow.damageTakenPerMin.toLocaleString()}
                      {selectedRow.damageMitigatedPerMin !== null && (
                        <span className="text-dl-vitality text-[12px]">
                          {' '}
                          / {selectedRow.damageMitigatedPerMin.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                )}
                {selectedRow.mvpRatedMatches > 0 && (
                  <div className="bg-dl-card/60 border border-dl-border/80 rounded-lg p-2.5">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Award className="w-3 h-3 text-dl-amber" />
                      {tx('MVP Top3率', 'MVP Top 3')}
                    </div>
                    <div className="font-mono font-bold text-dl-amberLight mt-0.5 tabular-nums">
                      {Math.round((selectedRow.mvpTop3 / selectedRow.mvpRatedMatches) * 100)}%
                      <span className="text-[11px] text-slate-400 font-normal ml-1">
                        (#1: {selectedRow.mvpRank1})
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Career vs Recent Form */}
              {heroInsight.recentForm && (
                <div className="bg-dl-card/70 border border-dl-border rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-read font-bold text-white flex items-center gap-1.5">
                      {heroInsight.recentForm.trend === 'rising' ? (
                        <TrendingUp className="w-4 h-4 text-dl-vitality" />
                      ) : heroInsight.recentForm.trend === 'cooling' ? (
                        <TrendingDown className="w-4 h-4 text-dl-danger" />
                      ) : (
                        <Compass className="w-4 h-4 text-dl-spirit" />
                      )}
                      {tx('通算 vs 直近フォーム', 'Career vs Recent Form')}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        heroInsight.recentForm.trend === 'rising'
                          ? 'bg-dl-vitality/15 text-dl-vitality'
                          : heroInsight.recentForm.trend === 'cooling'
                            ? 'bg-dl-danger/15 text-dl-danger'
                            : 'bg-dl-spirit/15 text-dl-spirit'
                      }`}
                    >
                      {heroInsight.recentForm.trend === 'rising'
                        ? tx('上向き', 'Trending Up')
                        : heroInsight.recentForm.trend === 'cooling'
                          ? tx('やや下降', 'Cooling Off')
                          : tx('安定', 'Steady')}
                    </span>
                  </div>
                  <p className="text-read text-slate-300 leading-relaxed">
                    {heroInsight.recentForm.summary}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Playstyle Diagnosis, Strengths, Bottlenecks & Actionable Advice */}
            <div className="lg:col-span-7 space-y-4">
              {/* Playstyle Banner */}
              <div className="bg-gradient-to-r from-dl-amber/12 via-dl-card to-dl-card border border-dl-amber/35 rounded-xl p-4">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <Sparkles className="w-4 h-4 text-dl-amberLight shrink-0" />
                  <span className="text-[12px] font-semibold text-dl-amberLight uppercase tracking-wider">
                    {tx('通算プレイスタイル傾向', 'Career Playstyle Tendency')}
                  </span>
                  <span className="text-[12px] text-slate-400">
                    · {heroInsight.combatStyleLabel} / {heroInsight.siegeCapabilityLabel}
                  </span>
                </div>
                <h4 id="hero-playstyle-title" className="text-base font-bold text-white">
                  {heroInsight.playstyleTitle}
                </h4>
                <p className="text-read text-slate-300 mt-1.5 leading-relaxed">
                  {heroInsight.playstyleSummary}
                </p>
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="bg-dl-card/70 border border-dl-vitality/25 rounded-xl p-3.5">
                  <h4 className="text-read font-bold text-dl-vitality flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {tx('通算の強み', 'Proven Strengths')}
                  </h4>
                  <ul className="space-y-2 text-read text-slate-200 leading-relaxed">
                    {heroInsight.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-dl-vitality mt-0.5 shrink-0">+</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-dl-card/70 border border-dl-danger/25 rounded-xl p-3.5">
                  <h4 className="text-read font-bold text-dl-danger flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {tx('改善ポイント・課題', 'Key Bottlenecks')}
                  </h4>
                  <ul className="space-y-2 text-read text-slate-200 leading-relaxed">
                    {heroInsight.weaknesses.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-dl-danger mt-0.5 shrink-0">!</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Concrete Advice */}
              <div className="bg-dl-card/70 border border-dl-border rounded-xl p-4">
                <h4 className="text-read font-bold text-white mb-3 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-dl-amberLight" />
                  {tx('勝率を伸ばすための具体的アドバイス', 'Tailored Coaching Advice')}
                </h4>
                <div className="space-y-2.5">
                  {heroInsight.adviceList.map((adv, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-2.5 rounded-lg bg-dl-bg/70 border border-dl-border/70"
                    >
                      <span className="w-5 h-5 rounded-full bg-dl-amber/20 text-dl-amberLight border border-dl-amber/40 text-[12px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-read font-bold text-white">{adv.title}</div>
                        <p className="text-read text-slate-300 mt-0.5 leading-relaxed">{adv.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {catalogModalScope && (
        <AwardCatalogModal
          initialScope={catalogModalScope}
          earnedIds={earnedMedalIds}
          onClose={() => setCatalogModalScope(null)}
        />
      )}
    </section>
  );
};
