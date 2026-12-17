import React, { useState } from 'react';
import type { HeroStatsRow, MatchRecord } from '../types/deadlock';
import { getDurationMinutesFloat } from '../utils/deadlockLogic';
import { useI18n } from '../i18n';

import { HeroIcon } from './DeadlockIcons';

interface TrendChartAndHeroTableProps {
  matches: MatchRecord[];
  selectedMatchId: string | null;
  heroRows: HeroStatsRow[];
  activeHeroFilter: string | null;
  heroImageMap?: Record<number, string> | null;
  onSelectMatch: (id: string) => void;
  onToggleHeroFilter: (hero: string) => void;
}

export const TrendChartAndHeroTable: React.FC<TrendChartAndHeroTableProps> = ({
  matches,
  selectedMatchId,
  heroRows,
  activeHeroFilter,
  heroImageMap,
  onSelectMatch,
  onToggleHeroFilter,
}) => {
  const { tx, formatHeroName } = useI18n();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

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

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Interactive Dual-Axis Trend Chart */}
      <div className="lg:col-span-7 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5 flex flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-white">
              {tx(
                'ソウル効率 (Souls/分) ＆ KDA 推移（左が最新）',
                'Souls/min & KDA Trend (Newest Left)'
              )}
            </h2>
            <p className="text-xs text-slate-400">
              {tx(
                'バーをクリックすると該当試合の詳細診断を表示します（最大直近12試合）',
                'Click any bar to inspect that match diagnosis (up to last 12 matches)'
              )}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-dl-amber inline-block" />
              {tx('Souls/分', 'Souls/m')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-dl-spirit inline-block" />
              KDA
            </span>
          </div>
        </div>

        {chartMatches.length === 0 ? (
          <div className="h-60 flex items-center justify-center rounded-lg border border-dashed border-dl-border text-xs text-slate-400">
            {tx(
              '試合データが記録されると推移グラフが表示されます',
              'Trend chart appears once match data is loaded'
            )}
          </div>
        ) : (
          <div className="relative flex-1 min-h-[240px]">
            {hoveredMatch && hoveredIdx !== null && (
              <div className="mb-2 px-3 py-1.5 rounded-md bg-dl-card border border-dl-border text-[11px] font-mono tabular-nums flex flex-wrap items-center justify-between gap-2">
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

      {/* Right: Hero Breakdown Table */}
      <div className="lg:col-span-5 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-white">
            {tx('ヒーロー別成績サマリー', 'Hero Performance Summary')}
          </h2>
          <p className="text-xs text-slate-400">
            {tx(
              '行をクリックすると左の試合一覧をそのヒーローで絞り込みます',
              'Click a row to filter the match list by that hero'
            )}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-dl-border text-[11px] text-slate-400">
                <th className="py-2.5 px-2 font-semibold">{tx('ヒーロー', 'Hero')}</th>
                <th className="py-2.5 px-2 text-center font-semibold">{tx('試合数', 'Games')}</th>
                <th className="py-2.5 px-2 text-center font-semibold">{tx('勝率', 'Win Rate')}</th>
                <th className="py-2.5 px-2 text-right font-semibold">{tx('平均KDA', 'Avg KDA')}</th>
                <th className="py-2.5 px-2 text-right font-semibold">{tx('Souls/分', 'Souls/m')}</th>
              </tr>
            </thead>
            <tbody id="hero-table-body" className="divide-y divide-dl-border/60 text-xs font-mono tabular-nums">
              {heroRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center font-sans text-slate-400">
                    {tx('データがありません', 'No data yet')}
                  </td>
                </tr>
              ) : (
                heroRows.map((row) => {
                  const isActive = activeHeroFilter === row.hero;
                  return (
                    <tr
                      key={row.hero}
                      onClick={() => onToggleHeroFilter(row.hero)}
                      className={`cursor-pointer transition ${
                        isActive ? 'bg-dl-amber/12' : 'hover:bg-dl-card/60'
                      }`}
                    >
                      <td className="py-2.5 px-2 font-sans font-bold text-white">
                        <div className="flex items-center gap-2 min-w-0">
                          <HeroIcon
                            heroId={row.heroId}
                            heroName={row.hero}
                            heroImageMap={heroImageMap}
                            size="xs"
                          />
                          <span className="truncate">{formatHeroName(row.hero)}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-300">{row.games}</td>
                      <td
                        className={`py-2.5 px-2 text-center font-semibold ${
                          row.winRate >= 50 ? 'text-dl-vitality' : 'text-dl-danger'
                        }`}
                      >
                        {row.winRate}%
                      </td>
                      <td className="py-2.5 px-2 text-right text-dl-spirit font-medium">{row.avgKda}</td>
                      <td className="py-2.5 px-2 text-right text-dl-amber font-semibold">
                        {row.avgSpm.toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
