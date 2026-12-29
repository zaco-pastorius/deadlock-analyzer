import React, { useMemo } from 'react';
import { Flag, Scale, Swords, Users } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MatchRecord } from '../types/deadlock';
import { computeLaneMatchupComparison } from '../utils/deadlockLogic';
import { computeMatchCoaching } from '../utils/matchCoaching';
import { DiagnosisScoreboardTab } from './DiagnosisScoreboardTab';
import { MatchCoachingCards } from './MatchCoachingCards';
import { pickSection, SectionSwitch, type SwitchSection } from './SectionSwitch';

interface Props {
  match: MatchRecord;
  rosterRecords: MatchRecord[] | null;
  heroImageMap?: Record<number, string> | null;
  isLoadingRoster: boolean;
  onLoadMatchRoster: (matchId: string, preferredAccountId?: string | null) => void;
  onSelectParticipant?: (matchId: string, accountId: string) => void;
  /** null opens the first section */
  section: string | null;
  onSectionChange: (section: string) => void;
  /** Why the match was won or lost */
  result: React.ReactNode;
}

/** The Team tab: one section at a time, so the page stays short. */
export function MatchTeamSections({ section, onSectionChange, result, ...board }: Props) {
  const { match, rosterRecords } = board;
  const { lang, tx } = useI18n();
  const hasMoves = useMemo(
    () => Boolean(computeMatchCoaching(match, rosterRecords, lang)?.team.length),
    [match, rosterRecords, lang]
  );
  const hasLane = useMemo(
    () => Boolean(rosterRecords && computeLaneMatchupComparison(match, rosterRecords)),
    [match, rosterRecords]
  );
  const sections: SwitchSection<'result' | 'moves' | 'lane' | 'scores'>[] = [
    { key: 'result', Icon: Scale, label: match.result === 'Win' ? tx('勝てた理由', 'Why you won') : tx('負けた理由', 'Why you lost') },
    ...(hasMoves ? [{ key: 'moves' as const, Icon: Flag, label: tx('味方の動き', 'Team play') }] : []),
    ...(hasLane ? [{ key: 'lane' as const, Icon: Swords, label: tx('レーン戦', 'Lane') }] : []),
    { key: 'scores', Icon: Users, label: tx('12人の成績', 'Scores') },
  ];
  const current = pickSection(sections, section);

  return (
    <div className="space-y-3">
      <SectionSwitch
        idPrefix="tab-team"
        ariaLabel={tx('チームの切り替え', 'Switch section')}
        sections={sections}
        current={current}
        onChange={onSectionChange}
      />
      {current === 'result' && result}
      {current === 'moves' && <MatchCoachingCards match={match} rosterRecords={rosterRecords} view="team" />}
      {(current === 'lane' || current === 'scores') && <DiagnosisScoreboardTab {...board} part={current} />}
    </div>
  );
}
