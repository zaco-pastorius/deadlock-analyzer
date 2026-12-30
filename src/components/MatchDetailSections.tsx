import React, { useMemo } from 'react';
import { BarChart2, Crosshair, MapPin, ThumbsUp } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MatchRecord } from '../types/deadlock';
import { computeThreatReport } from '../utils/matchCoachingThreat';
import { MatchCoachingCards } from './MatchCoachingCards';
import { DeathMapCard } from './DeathMapCard';
import { ThreatCard } from './MatchThreatCard';
import { pickSection, SectionSwitch, type SwitchSection } from './SectionSwitch';

interface Props {
  match: MatchRecord;
  rosterRecords: MatchRecord[] | null;
  loadedMatches: MatchRecord[];
  heroImageMap?: Record<number, string> | null;
  /** null opens the first section */
  section: string | null;
  onSectionChange: (section: string) => void;
  /** Survival against attack, shown under the moves */
  risk: React.ReactNode;
  metrics: React.ReactNode;
}

/** The Details tab: one section at a time, so the page stays short. */
export function MatchDetailSections({ match, rosterRecords, loadedMatches, heroImageMap, section, onSectionChange, risk, metrics }: Props) {
  const { lang, tx } = useI18n();
  const report = useMemo(() => computeThreatReport(match, rosterRecords, lang), [match, rosterRecords, lang]);
  const sections: SwitchSection<'damage' | 'map' | 'moves' | 'metrics'>[] = [
    { key: 'moves', Icon: ThumbsUp, label: tx('良い点・改善点', 'Good & to fix') },
    { key: 'metrics', Icon: BarChart2, label: tx('6指標の評価', '6 metrics') },
  ];
  // Matches without 12-player data have no damage chart
  if (report) sections.unshift({ key: 'damage', Icon: Crosshair, label: tx('受けたダメージ', 'Damage taken') });
  // When only the scoreboard was loaded later, the places are on the player's scoreboard record
  const mapMatch = useMemo(() => {
    const own = rosterRecords?.find((r) => r.accountId && r.accountId === match.accountId);
    if (!own || match.deathEvents?.some((d) => d.spot)) return match;
    return { ...match, deathEvents: own.deathEvents, mapTurned: own.mapTurned };
  }, [match, rosterRecords]);
  // Older saved matches and Street Brawl have no places
  if (mapMatch.deathEvents?.some((d) => d.spot)) {
    sections.splice(report ? 1 : 0, 0, { key: 'map', Icon: MapPin, label: tx('倒された場所', 'Death map') });
  }
  const current = pickSection(sections, section);

  return (
    <div className="space-y-3">
      <SectionSwitch
        idPrefix="tab-play"
        ariaLabel={tx('詳細分析の切り替え', 'Switch section')}
        sections={sections}
        current={current}
        onChange={onSectionChange}
        twoRowsOnPhone
      />
      {current === 'damage' && report && <ThreatCard key={match.id} match={match} report={report} heroImageMap={heroImageMap} />}
      {current === 'map' && (
        <DeathMapCard key={`map-${match.id}`} match={mapMatch} loadedMatches={loadedMatches} heroImageMap={heroImageMap} />
      )}
      {current === 'moves' && (
        <>
          <MatchCoachingCards match={match} rosterRecords={rosterRecords} view="play" />
          {risk}
        </>
      )}
      {current === 'metrics' && metrics}
    </div>
  );
}
