import React from 'react';
import type { KpiSummary } from '../types/deadlock';
import { useI18n } from '../i18n';

interface KpiCardsProps {
  kpi: KpiSummary;
}

export const KpiCards: React.FC<KpiCardsProps> = ({ kpi }) => {
  const { tx } = useI18n();
  const hasData = kpi.total > 0;
  if (!hasData) return null;

  return (
    <section aria-label={tx('戦績サマリー', 'Match KPI Summary')} className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
      <div className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-5">
        <p className="text-[12px] sm:text-read font-medium text-slate-400 leading-snug">{tx('勝率 (Win Rate)', 'Win Rate')}</p>
        <div className="mt-1.5 sm:mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
          <span id="kpi-winrate" className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-white">
            {hasData ? `${kpi.winRate}%` : '--%'}
          </span>
          <span id="kpi-record" className="text-[12px] sm:text-read font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {tx(`(${kpi.wins}勝 ${kpi.losses}敗)`, `(${kpi.wins}W ${kpi.losses}L)`)}
          </span>
        </div>
        <div className="mt-2.5 sm:mt-3 h-1.5 w-full rounded-full bg-dl-card overflow-hidden">
          <div
            id="kpi-winrate-bar"
            className="h-full bg-dl-vitality transition-all duration-300"
            style={{ width: `${hasData ? kpi.winRate : 0}%` }}
          />
        </div>
      </div>

      <div className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-5">
        <p className="text-[12px] sm:text-read font-medium text-slate-400 leading-snug">{tx('平均 KDA レシオ', 'Avg KDA Ratio')}</p>
        <div className="mt-1.5 sm:mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
          <span id="kpi-kda" className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-dl-spirit">
            {kpi.avgKda}
          </span>
          <span id="kpi-kda-detail" className="text-[12px] sm:text-read font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {kpi.avgKills} / {kpi.avgDeaths} / {kpi.avgAssists}
          </span>
        </div>
        <p className="mt-2 sm:mt-3 text-[11px] sm:text-[12px] text-slate-400 leading-snug">
          {tx('目安: 2.5以上で安定した集団戦貢献', 'Target: 2.5+ for consistent teamfight impact')}
        </p>
      </div>

      <div className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-5">
        <p className="text-[12px] sm:text-read font-medium text-slate-400 leading-snug">
          {tx('平均 ソウル効率 (Souls/分)', 'Avg Souls / min (SPM)')}
        </p>
        <div className="mt-1.5 sm:mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
          <span id="kpi-spm" className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-dl-amber">
            {hasData ? kpi.avgSpm.toLocaleString() : '--'}
          </span>
          <span className="text-[12px] sm:text-read text-slate-400 whitespace-nowrap">souls/m</span>
        </div>
        <p className="mt-2 sm:mt-3 text-[11px] sm:text-[12px] text-slate-400 leading-snug">
          {tx('基準: 1,000/分 超えで装備差優位', 'Benchmark: 1,000+/min builds an item lead')}
        </p>
      </div>

      <div className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-5">
        <p className="text-[12px] sm:text-read font-medium text-slate-400 leading-snug">{tx('平均 オブジェクトDmg', 'Avg Objective Damage')}</p>
        <div className="mt-1.5 sm:mt-2 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2">
          <span id="kpi-obj" className="text-xl sm:text-3xl font-bold font-mono tabular-nums text-dl-weapon">
            {hasData ? kpi.avgObj.toLocaleString() : '--'}
          </span>
          <span className="text-[12px] sm:text-read text-slate-400 whitespace-nowrap">dmg</span>
        </div>
        <p className="mt-2 sm:mt-3 text-[11px] sm:text-[12px] text-slate-400 leading-snug">
          {hasData
            ? tx(
                `平均回復量: ${kpi.avgHealing.toLocaleString()}`,
                `Avg Healing: ${kpi.avgHealing.toLocaleString()}`
              )
            : tx('Guardian / Walker への貢献指標', 'Structure impact on Guardians & Walkers')}
        </p>
      </div>
    </section>
  );
};
