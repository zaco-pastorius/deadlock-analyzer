import React, { useMemo } from 'react';
import { BarChart2, Crosshair, ThumbsUp, type LucideIcon } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MatchRecord } from '../types/deadlock';
import { computeThreatReport } from '../utils/matchCoachingThreat';
import { MatchCoachingCards } from './MatchCoachingCards';
import { ThreatCard } from './MatchThreatCard';

export type DetailSection = 'damage' | 'moves' | 'metrics';

const SECTIONS: { key: DetailSection; Icon: LucideIcon; ja: string; en: string }[] = [
  { key: 'damage', Icon: Crosshair, ja: '受けたダメージ', en: 'Damage taken' },
  { key: 'moves', Icon: ThumbsUp, ja: '良い点・改善点', en: 'Good & to fix' },
  { key: 'metrics', Icon: BarChart2, ja: '6指標の評価', en: '6 metrics' },
];

interface Props {
  match: MatchRecord;
  rosterRecords: MatchRecord[] | null;
  heroImageMap?: Record<number, string> | null;
  section: DetailSection;
  onSectionChange: (section: DetailSection) => void;
  /** Survival against risk, shown under the moves */
  risk: React.ReactNode;
  metrics: React.ReactNode;
}

/** The Details tab: one section at a time, so the page stays short. */
export function MatchDetailSections({ match, rosterRecords, heroImageMap, section, onSectionChange, risk, metrics }: Props) {
  const { lang, tx } = useI18n();
  const report = useMemo(() => computeThreatReport(match, rosterRecords, lang), [match, rosterRecords, lang]);
  // Matches without 12-player data have no damage chart
  const sections = SECTIONS.filter((s) => s.key !== 'damage' || report);
  const current = sections.some((s) => s.key === section) ? section : sections[0].key;

  return (
    <div className="space-y-3">
      <div
        id="detail-sections"
        role="tablist"
        aria-label={tx('詳細分析の切り替え', 'Switch section')}
        className={`grid gap-1.5 ${sections.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}
      >
        {sections.map(({ key, Icon, ja, en }) => {
          const isActive = key === current;
          return (
            <button
              key={key}
              id={`tab-play-${key}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="detail-section-panel"
              onClick={() => onSectionChange(key)}
              className={`min-w-0 rounded-lg border px-1 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-[13px] font-bold whitespace-nowrap transition cursor-pointer ${
                isActive
                  ? 'bg-dl-spirit border-dl-spirit text-black'
                  : 'bg-dl-card border-dl-border text-slate-200 hover:text-white hover:border-dl-spirit/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {tx(ja, en)}
            </button>
          );
        })}
      </div>
      <div id="detail-section-panel" role="tabpanel" aria-labelledby={`tab-play-${current}`} className="space-y-3">
        {current === 'damage' && report && <ThreatCard key={match.id} match={match} report={report} heroImageMap={heroImageMap} />}
        {current === 'moves' && (
          <>
            <MatchCoachingCards match={match} rosterRecords={rosterRecords} view="play" />
            {risk}
          </>
        )}
        {current === 'metrics' && metrics}
      </div>
    </div>
  );
}
