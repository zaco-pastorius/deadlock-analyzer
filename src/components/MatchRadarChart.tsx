import React from 'react';
import { Clock, Compass, Crown, Shield, Sparkles, Target } from 'lucide-react';
import type { MatchEvaluation, MatchRecord } from '../types/deadlock';
import {
  computeMatchRadar,
  computeObjectiveSpeed,
  type RadarAxis,
  type RecentAverageRadar,
} from '../utils/objectives';
import { formatSecondsMMSS } from '../utils/deadlockLogic';
import { useI18n } from '../i18n';

interface MatchRadarChartProps {
  match: MatchRecord;
  diag: MatchEvaluation;
  recentAvgRadar?: RecentAverageRadar | null;
}

const CX = 150;
const CY = 118;
const RADIUS = 70;

function polarPoint(angleRad: number, r: number): { x: number; y: number } {
  return {
    x: CX + r * Math.cos(angleRad),
    y: CY + r * Math.sin(angleRad),
  };
}

function buildPolygonPoints(values: number[]): string {
  return values
    .map((val, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / values.length;
      const r = (Math.max(6, Math.min(100, val)) / 100) * RADIUS;
      const p = polarPoint(angle, r);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

function getScoreTone(score: number, available: boolean): string {
  if (!available) return 'text-slate-500';
  if (score >= 75) return 'text-dl-vitality';
  if (score >= 50) return 'text-dl-amber';
  return 'text-dl-danger';
}

export const MatchRadarChart: React.FC<MatchRadarChartProps> = ({
  match,
  diag,
  recentAvgRadar,
}) => {
  const { tx } = useI18n();
  const axes = computeMatchRadar(match, diag);
  const speed = computeObjectiveSpeed(match);
  const walkerTimes = Array.isArray(match.walkerDestroyTimesS) ? match.walkerDestroyTimesS : [];

  const axisMeta: Record<RadarAxis['key'], { short: string; full: string }> = {
    souls: {
      short: tx('ソウル', 'Souls'),
      full: tx('1. ソウル効率', '1. Soul Economy'),
    },
    survival: {
      short: tx('生存', 'Survival'),
      full: tx('2. 生存規律', '2. Survival'),
    },
    objective: {
      short: tx('Obj関与', 'Obj Dmg'),
      full: tx('3. オブジェクト関与', '3. Objective Involvement'),
    },
    cs: {
      short: tx('CS精度', 'CS'),
      full: tx('4. CS (LH/Deny)', '4. CS (LH/Deny)'),
    },
    speed: {
      short: tx('Obj速度', 'Obj Speed'),
      full: tx('5. Obj奪取スピード (Walker)', '5. Objective Capture Speed'),
    },
  };

  const rings = [25, 50, 75, 100];
  const dataPolygon = buildPolygonPoints(axes.map((a) => (a.available ? a.score : 15)));
  const avgPolygon = recentAvgRadar
    ? buildPolygonPoints(recentAvgRadar.axes.map((a) => (a.available ? a.score : 15)))
    : null;

  const speedBadge = !speed.available
    ? {
        label: tx('未入力', 'Not Set'),
        cls: 'border-dl-border bg-dl-panel text-slate-400',
      }
    : speed.level === 'fast'
      ? {
          label: tx('高速制圧', 'Fast Pace'),
          cls: 'border-dl-vitality/45 bg-dl-vitality/15 text-dl-vitality',
        }
      : speed.level === 'average'
        ? {
            label: tx('標準ペース', 'Steady Pace'),
            cls: 'border-dl-amber/45 bg-dl-amber/15 text-dl-amber',
          }
        : {
            label: tx('遅延/課題', 'Slow Pace'),
            cls: 'border-dl-danger/45 bg-dl-danger/15 text-dl-danger',
          };

  return (
    <div
      id="match-radar-card"
      className="rounded-xl bg-dl-card border border-dl-border p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dl-border/70">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-dl-spirit shrink-0" />
          <h4 className="text-read sm:text-sm font-bold text-white">
            {tx(
              '5大指標レーダーチャート ＆ オブジェクト奪取スピード',
              '5-Axis Performance Radar & Objective Speed'
            )}
          </h4>
        </div>
        <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${speedBadge.cls}`}>
          {tx('Walker速度: ', 'Walker Pace: ')}
          {speedBadge.label}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        {/* Left: SVG Pentagon Radar + Legend */}
        <div className="md:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 300 232"
            className="w-full max-w-[276px] h-auto select-none"
            role="img"
            aria-label={tx('5大指標レーダーチャート', '5-axis performance radar chart')}
          >
            {/* Concentric pentagon rings */}
            {rings.map((pct) => (
              <polygon
                key={`ring-${pct}`}
                points={buildPolygonPoints([pct, pct, pct, pct, pct])}
                fill="none"
                stroke={pct === 100 ? 'rgba(148,163,184,0.35)' : 'rgba(148,163,184,0.16)'}
                strokeWidth={pct === 100 ? 1.1 : 0.8}
              />
            ))}

            {/* Axis spokes & labels */}
            {axes.map((axis, idx) => {
              const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
              const edge = polarPoint(angle, RADIUS);
              const labelPt = polarPoint(angle, RADIUS + 20);
              const anchor =
                Math.abs(labelPt.x - CX) < 10
                  ? 'middle'
                  : labelPt.x > CX
                    ? 'start'
                    : 'end';
              return (
                <g key={axis.key}>
                  <line
                    x1={CX}
                    y1={CY}
                    x2={edge.x}
                    y2={edge.y}
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth={0.9}
                  />
                  <text
                    x={labelPt.x}
                    y={labelPt.y}
                    textAnchor={anchor}
                    dominantBaseline="middle"
                    fill="#cbd5e1"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {axisMeta[axis.key].short}
                  </text>
                </g>
              );
            })}

            {/* Recent Average Overlay Polygon */}
            {avgPolygon && (
              <polygon
                data-radar-series="average"
                points={avgPolygon}
                fill="rgba(56, 189, 248, 0.16)"
                stroke="#38bdf8"
                strokeWidth={1.6}
                strokeDasharray="4 2"
                strokeLinejoin="round"
              />
            )}

            {/* Current Match Data Polygon */}
            <polygon
              data-radar-series="current"
              points={dataPolygon}
              fill="rgba(245, 158, 11, 0.24)"
              stroke="#f59e0b"
              strokeWidth={2}
              strokeLinejoin="round"
            />

            {/* Data vertices */}
            {axes.map((axis, idx) => {
              const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
              const val = axis.available ? axis.score : 15;
              const pt = polarPoint(angle, (Math.max(6, Math.min(100, val)) / 100) * RADIUS);
              return (
                <circle
                  key={`dot-${axis.key}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={3.3}
                  fill={axis.available ? '#fbbf24' : '#64748b'}
                  stroke="#0f172a"
                  strokeWidth={1.2}
                />
              );
            })}
          </svg>

          {recentAvgRadar && (
            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-medium -mt-1">
              <span className="inline-flex items-center gap-1.5 text-dl-amberLight">
                <span className="w-2.5 h-2.5 rounded-sm bg-dl-amber/70 border border-dl-amber inline-block" />
                {tx('今回の試合', 'This Match')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-dl-spirit">
                <span className="w-2.5 h-2.5 rounded-sm bg-dl-spirit/25 border border-dashed border-dl-spirit inline-block" />
                {tx(`直近${recentAvgRadar.sampleSize}戦平均`, `Last ${recentAvgRadar.sampleSize} Avg`)}
              </span>
            </div>
          )}
        </div>

        {/* Right: 5-Axis Score Bars & Objective Timeline Summary */}
        <div className="md:col-span-7 space-y-2.5">
          <div className="space-y-1.5">
            {axes.map((axis) => {
              const avgAxis = recentAvgRadar?.axes.find((a) => a.key === axis.key);
              const showDelta = Boolean(axis.available && avgAxis && avgAxis.available);
              const delta = showDelta ? axis.score - (avgAxis?.score ?? 0) : 0;
              return (
                <div key={`bar-${axis.key}`} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="text-slate-300 font-medium truncate">{axisMeta[axis.key].full}</span>
                    <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                      {showDelta && (
                        <span
                          className={`text-[11px] px-1 rounded ${
                            delta > 0
                              ? 'text-dl-vitality bg-dl-vitality/10'
                              : delta < 0
                                ? 'text-dl-danger bg-dl-danger/10'
                                : 'text-slate-400 bg-dl-panel'
                          }`}
                          title={tx(
                            `直近平均 ${avgAxis?.score ?? 0} との差`,
                            `Delta vs recent avg (${avgAxis?.score ?? 0})`
                          )}
                        >
                          {delta > 0 ? `+${delta}` : delta === 0 ? '±0' : `${delta}`}
                        </span>
                      )}
                      <span className={`font-bold ${getScoreTone(axis.score, axis.available)}`}>
                        {axis.available ? `${axis.score} / 100` : tx('未計測', 'N/A')}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-dl-panel overflow-hidden border border-dl-border/60 relative">
                    <div
                      className={`h-full rounded-full transition-all ${
                        !axis.available
                          ? 'bg-slate-600/50'
                          : axis.score >= 75
                            ? 'bg-dl-vitality'
                            : axis.score >= 50
                              ? 'bg-dl-amber'
                              : 'bg-dl-danger'
                      }`}
                      style={{ width: `${axis.available ? Math.max(4, axis.score) : 8}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Objective Timeline & Key Structure Stats */}
          <div className="rounded-lg bg-dl-panel/80 border border-dl-border/80 p-2.5 space-y-1.5 text-[12px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-slate-200">
              <span className="inline-flex items-center gap-1">
                <Target className="w-3 h-3 text-dl-amber" />
                Walker:{' '}
                <strong className="text-dl-amber">
                  {typeof match.walkerKills === 'number' ? `${match.walkerKills}/3` : '—'}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-dl-spirit" />
                Guardian:{' '}
                <strong className="text-white">
                  {typeof match.guardianKills === 'number' ? `${match.guardianKills}/3` : '—'}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-dl-vitality" />
                Mid Boss:{' '}
                <strong className="text-dl-vitality">
                  {typeof match.midBossTokens === 'number' ? `${match.midBossTokens}` : '—'}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-300" />
                Patron P2:{' '}
                <strong className="text-amber-300">
                  {typeof match.patronFinalFormTimeS === 'number' && match.patronFinalFormTimeS > 0
                    ? formatSecondsMMSS(match.patronFinalFormTimeS)
                    : '—'}
                </strong>
              </span>
            </div>

            {walkerTimes.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-dl-border/50 text-[11px] text-slate-300">
                <Clock className="w-3 h-3 text-dl-amber shrink-0" />
                <span className="text-slate-400">{tx('Walker破壊タイムライン:', 'Walker Timeline:')}</span>
                {walkerTimes.map((t, i) => (
                  <span
                    key={`wt-pill-${i}`}
                    className="px-1.5 py-0.5 rounded bg-dl-card border border-dl-amber/35 font-mono text-dl-amberLight"
                  >
                    #{i + 1} {formatSecondsMMSS(t)}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 pt-0.5">
                {tx(
                  'スロット枠の「詳細編集」からWalker破壊時間・Midボス・Patron最終形態時間を記録すると奪取スピード精度が上がります。',
                  'Use "Edit Obj" in the slot panel to record Walker destruction times, Mid Boss claims, and Patron phase-2 time.'
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
