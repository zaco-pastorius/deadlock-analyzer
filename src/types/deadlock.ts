import type { HeroRoleTag } from '../data/heroRoleTags';
export type MatchResult = 'Win' | 'Loss';

export type ItemSlotType = 'weapon' | 'vitality' | 'spirit' | '';

export interface BuildItem {
  id?: number;
  name: string;
  enName?: string;
  className?: string;
  slot?: string;
  tier?: number;
  cost?: number;
  isActive?: boolean;
  buyTimeS?: number | null;
  soldTimeS?: number | null;
  sold?: boolean;
  upgraded?: boolean;
  isBroker?: boolean;
}

export type MatchItemEntry = string | BuildItem;

export interface RawItemEntry {
  item_id?: number;
  id?: number;
  upgrade_id?: number;
  game_time_s?: number;
  sold_time_s?: number;
  flags?: number;
  imbued_ability_id?: number;
  item_name?: string;
  name?: string;
  class_name?: string;
}

export interface ItemDictionaryEntry {
  name: string;
  enName?: string;
  className?: string;
  type: string;
  slot: string;
  tier?: number;
  cost: number;
  isUpgrade: boolean;
  isActive?: boolean;
  imageUrl?: string;
  disabled?: boolean;
  shopable?: boolean;
  isBroker?: boolean;
}

export interface MatchTimeSnapshot {
  timeStampS: number;
  netWorth: number;
  kills: number;
  deaths: number;
  assists: number;
  creepKills: number;
  denies: number;
  playerDamage: number;
  bossDamage: number;
  neutralKills?: number;
  goldLaneCreep?: number;
  goldLaneCreepOrbs?: number;
  goldNeutralCreep?: number;
  goldNeutralCreepOrbs?: number;
  goldPlayer?: number;
  goldDenied?: number;
  /** Souls from the Urn and Rifts */
  goldTreasure?: number;
  /** Souls dropped by dying */
  goldDeathLoss?: number;
  /** Souls from crates and statues */
  goldBreakable?: number;
}

export interface MatchDeathEvent {
  timeS: number;
  respawnS: number;
  /** null when a tower, troopers or the map got the kill */
  killerHeroId: number | null;
  /** Distance past the middle of the map toward the enemy base (negative = own side) */
  enemySideDepth: number | null;
  /** Missing in modes played on another map, and on records saved before this was collected */
  spot?: MapSpot;
  killerSpot?: MapSpot;
  /** Living teammates and enemies within `NEAR_M` meters. Missing when their positions are unknown. */
  alliesNear?: number;
  enemiesNear?: number;
}

/** A place on the map in game units from the middle, turned so that the player's own base is at the bottom */
export interface MapSpot {
  x: number;
  y: number;
}

/** An ability slot, or where else the damage came from */
export type DamagePartKey = 1 | 2 | 3 | 4 | 'gun' | 'melee' | 'item' | 'other';

/** Damage one enemy dealt to this player over the whole match */
export interface MatchDamageFrom {
  heroId: number;
  total: number;
  /** The same damage counted in this player's full health bars */
  healthBars: number;
  /** What stops it: bullet, spirit or melee protection. Item effects are partly left out. */
  kinds: { bullet: number; ability: number; melee: number };
  parts: Partial<Record<DamagePartKey, number>>;
  /** Internal name of the item behind most of `parts.item` */
  topItem?: string;
}

/** A structure or Mid Boss that fell. `team` owned the structure, or claimed the Mid Boss. */
export interface MatchObjectiveEvent {
  timeS: number;
  kind: 'guardian' | 'walker' | 'midboss';
  team: 0 | 1;
  /** Same numbering as `assignedLane` */
  lane: number | null;
}

export interface MatchRecord {
  id: string;
  matchId: string | null;
  accountId?: string | null;
  personaName?: string | null;
  team?: 0 | 1 | null;
  assignedLane?: number | null;
  firstGuardianFallSec?: number | null;
  timelineSnapshots?: MatchTimeSnapshot[];
  /** Oldest first. Missing on records saved before this was collected. */
  deathEvents?: MatchDeathEvent[];
  /** The player's base is at the top of the game's own map, so `spot` is turned by 180 degrees */
  mapTurned?: boolean;
  objectiveEvents?: MatchObjectiveEvent[];
  /** Most damage first. Only on records built from the 12-player metadata. */
  damageFrom?: MatchDamageFrom[];
  /** Where this record came from (used for slot-layout defaults / badges). */
  source?: 'api' | 'manual' | 'sample';
  /** Enemy Walkers (Tier-2 structures) destroyed by the player's team (0-3). Each unlocks one Flex slot. */
  walkerKills?: number | null;
  /** Seconds at which the 1st / 2nd / 3rd enemy Walker fell (ascending). */
  walkerDestroyTimesS?: number[];
  /** Enemy Guardians (Tier-1 structures) destroyed by the player's team (0-3). */
  guardianKills?: number | null;
  /** Number of Mid Boss Rejuvenator buffs claimed by the player's team. */
  midBossTokens?: number | null;
  /** Time (s) when the enemy Patron entered its final form (Phase 1 destroyed). */
  patronFinalFormTimeS?: number | null;
  /** How the objective fields were obtained. */
  objectiveSource?: 'api' | 'manual' | 'estimated';
  /** Own-side structures lost (for context in coaching prompt). */
  ownWalkersLost?: number | null;
  ownGuardiansLost?: number | null;
  /** User-defined loadout layout: 12 positions (0-8 base, 9-11 Flex), values are item keys. */
  slotLayout?: (string | null)[];
  orderIndex: number;
  timestamp: number;
  heroId: number | null;
  hero: string;
  result: MatchResult;
  durationSec: number;
  duration: number;
  kills: number;
  deaths: number;
  assists: number;
  souls: number;
  lastHits: number;
  denies: number;
  playerDamage: number;
  objectiveDamage: number;
  healing: number;
  damageMitigated?: number;
  damageTaken?: number;
  items: MatchItemEntry[];
  rawItemEntries?: RawItemEntry[];
  memo: string;
  enMemo?: string;
  date: string;
  rawSource?: Record<string, unknown>;
}

export interface MatchParticipantSummary {
  accountId: string;
  personaName?: string;
  team: 0 | 1;
  won: boolean;
  heroId: number | null;
  hero: string;
  kills: number;
  deaths: number;
  assists: number;
  souls: number;
  playerDamage: number;
  objectiveDamage: number;
  healing: number;
}

export type DiagnosticGradeLevel = 'S' | 'A' | 'B' | 'C' | 'D';

export type HeroRoleKey =
  | 'gun_carry'
  | 'objective_pusher'
  | 'spirit_burst'
  | 'frontline_bruiser'
  | 'assassin_pick'
  | 'support_initiator';

export type HeroSiegeCapability = 'high' | 'medium' | 'low';

export type HeroCombatStyle =
  | 'sustained_dps'
  | 'burst_setup'
  | 'frontline_brawl'
  | 'pick_skirmish'
  | 'utility_sustain';

export interface HeroRoleProfile {
  role: HeroRoleKey;
  secondaryRoles?: HeroRoleKey[];
  roleLabel: string;
  roleShortLabel: string;
  roleDescription: string;
  focusMetrics: string[];
  siegeCapability: HeroSiegeCapability;
  siegeCapabilityLabel: string;
  combatStyle: HeroCombatStyle;
  combatStyleLabel: string;
}

export interface HeroCommunityBenchmark {
  heroId: number;
  matches: number;
  winRatePct: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  spmBenchmark: number;
  dpm10Benchmark: number;
  heroDmgPerMinBenchmark: number;
  objDmgPerMinBenchmark: number;
  lhPerMinBenchmark: number;
  deniesPer10Benchmark: number;
  kaPer10Benchmark: number;
  isLiveApi: boolean;
}

export interface DiagnosticSubMetric {
  label: string;
  value: string;
  tone?: 'good' | 'warn' | 'bad' | 'neutral';
}

export interface DiagnosticCard {
  title: string;
  grade: string;
  level: DiagnosticGradeLevel;
  metricSummary: string;
  benchmarkNote?: string;
  desc: string;
  coachingTip: string;
  subMetrics?: DiagnosticSubMetric[];
  diagnosisFactors?: string[];
  actionChecklist?: string[];
}

export interface MatchCoachingSummary {
  headline: string;
  primaryBottleneck: string;
  strengths: string[];
  winningConditionFocus?: string;
  keyTakeaways?: string[];
  nextMatchActions: { phase: string; action: string }[];
}

export interface BuildEvaluationInsight {
  kind: 'good' | 'warn' | 'tip';
  title: string;
  detail: string;
}

export interface BuildReplacementOption {
  name: string;
  cost: number;
  category: 'weapon' | 'vitality' | 'spirit';
  rationale: string;
}

export interface BuildReplacementSuggestion {
  currentItemName: string;
  currentCost: number;
  currentCategory: 'weapon' | 'vitality' | 'spirit' | 'other';
  reason: string;
  tradeoff: string;
  replacements: string[];
  replacementDetails: BuildReplacementOption[];
  priority: 'high' | 'medium';
}

export interface HeroItemStatEntry {
  itemId: number;
  matches: number;
  wins: number;
  losses: number;
  winRatePct: number;
  pickRatePct: number | null;
  avgBuyTimeS: number;
  soldRatePct: number;
}

export interface HeroItemStatsSnapshot {
  heroId: number;
  totalHeroMatches: number;
  byItemId: Record<number, HeroItemStatEntry>;
  tierAvgWinRatePct: Record<number, number>;
  fetchedAt: number;
}

export interface BuildCorrectnessPillar {
  key: 'stats' | 'economy' | 'role' | 'counters';
  label: string;
  scorePct: number;
  weightPct: number;
  detail: string;
}

export interface EvaluatedEquippedItemStat {
  name: string;
  slot: 'weapon' | 'vitality' | 'spirit' | 'other';
  tier: number;
  cost: number;
  buyTimeS: number | null;
  verdict: 'optimal' | 'standard' | 'questionable';
  verdictLabel: string;
  heroWinRatePct: number | null;
  wrDeltaVsTierPct: number | null;
  pickRatePct: number | null;
  avgBuyTimeS: number | null;
  note: string;
}

export interface BuildEvaluation {
  available: boolean;
  grade: DiagnosticGradeLevel;
  gradeLabel: string;
  buildCorrectnessPct: number;
  buildVerdictLabel: string;
  buildVerdictSummary: string;
  buildVerdictTone: 'vitality' | 'spirit' | 'amber' | 'danger';
  usedHeroItemApiStats: boolean;
  objectivePillars: BuildCorrectnessPillar[];
  equippedItemStats: EvaluatedEquippedItemStat[];
  archetype: string;
  equippedCount: number;
  upgradedCount: number;
  soldCount: number;
  estimatedSellLoss: number;
  totalEquippedCost: number;
  soulEfficiencyPct: number;
  activeItemCount: number;
  slotCounts: { weapon: number; vitality: number; spirit: number; other: number };
  slotSpend: { weapon: number; vitality: number; spirit: number; other: number };
  tierCounts: { t1: number; t2: number; t3: number; t4: number; other: number };
  firstT3BuyS: number | null;
  firstT4BuyS: number | null;
  hasDefenseOrCounter: boolean;
  hasAntiHealOrControl: boolean;
  hasMobility: boolean;
  insights: BuildEvaluationInsight[];
  lateGameReplacements: BuildReplacementSuggestion[];
}

export type MatchEnvironmentKey =
  | 'heavy_disadvantage'
  | 'moderate_disadvantage'
  | 'even'
  | 'advantage'
  | 'solo_unknown';

export type CombatPostureKey =
  | 'balanced_dominant'
  | 'disadvantage_disciplined'
  | 'excessive_passive'
  | 'reckless_trade'
  | 'collapsing_under_pressure'
  | 'steady_standard';

export interface MatchSituationalAxis {
  hasRosterContext: boolean;
  environmentKey: MatchEnvironmentKey;
  environmentLabel: string;
  environmentSummary: string;
  teamKills: number | null;
  teamDeaths: number | null;
  enemyKills: number | null;
  enemyDeaths: number | null;
  teamSoulDiff: number | null;
  teamSoulDiffPct: number | null;
  allyAvgDpm10: number | null;
  strugglingAlliesCount: number | null;
  myDeathSharePct: number | null;
  myDmgSharePct: number | null;
  myKillParticipationPct: number | null;
  dmgPerDeathRatio: number;
  heroExpectedDmgPerDeath: number;
  postureKey: CombatPostureKey;
  postureGrade: DiagnosticGradeLevel;
  postureLabel: string;
  postureBadge: string;
  survivalScore: number;
  aggressionRiskScore: number;
  heroCapabilityNote: string;
  tradeoffSummary: string;
  tacticalAdvice: string;
}

export interface MatchEvaluation {
  spm: number;
  dpm10: number;
  objRatio: number;
  csPerMin: string;
  lhPerMin: number;
  deniesPer10: number;
  heroDmgPerMin: number;
  dmgPerDeath: number;
  kaPer10: number;
  kdaRatio: number;
  healPerMin: number;
  mitigationPct: number | null;
  isSupportProfile: boolean;
  heroRole: HeroRoleProfile;
  heroBenchmark: HeroCommunityBenchmark;
  situationalAxis: MatchSituationalAxis;
  cards: DiagnosticCard[];
  coachingSummary: MatchCoachingSummary;
}

export interface KpiSummary {
  total: number;
  wins: number;
  losses: number;
  winRate: number;
  avgKda: string;
  avgKills: string;
  avgDeaths: string;
  avgAssists: string;
  avgSpm: number;
  avgObj: number;
  avgHealing: number;
}

export interface HeroStatsRow {
  heroId?: number | null;
  hero: string;
  games: number;
  wins: number;
  winRate: number;
  avgKda: string;
  avgSpm: number;
  avgObj: number;
}

export interface TeamTotalsSummary {
  souls: number;
  kills: number;
  deaths: number;
  playerDamage: number;
  objectiveDamage: number;
  healing: number;
}

export interface RosterMatchContext {
  totalPlayers: number;
  winTeam: TeamTotalsSummary;
  lossTeam: TeamTotalsSummary;
  soulDiffFromWin: number;
  playerTeamSoulDiff: number;
  soulsRankAll: number;
  soulsRankTeam: number;
  playerDmgRankAll: number;
  playerDmgRankTeam: number;
  objDmgRankTeam: number;
  healingRankTeam: number;
  soulsSharePct: number;
  playerDmgSharePct: number;
  topEnemyThreat: {
    hero: string;
    personaName?: string | null;
    souls: number;
    kills: number;
    deaths: number;
    assists: number;
  } | null;
}

export interface BuildTimelineItem {
  itemId?: number;
  name: string;
  slot: 'weapon' | 'vitality' | 'spirit' | 'other';
  tier: number;
  cost: number;
  buyTimeS: number | null;
  soldTimeS: number | null;
  status: 'active' | 'upgraded' | 'sold';
  isActive: boolean;
  isBroker?: boolean;
}

export interface BuildTimelinePhase {
  phase: 'early' | 'mid' | 'late' | 'unknown';
  label: string;
  items: BuildTimelineItem[];
}

export interface BuildTimelineSummary {
  hasTimestamps: boolean;
  totalEvents: number;
  milestones: { label: string; timeS: number; itemName: string }[];
  phases: BuildTimelinePhase[];
}

export interface EnemyCounterItem {
  itemId?: number;
  name: string;
  cost: number;
  category: 'weapon' | 'vitality' | 'spirit';
  reason: string;
  alreadyOwned: boolean;
  fitTag?: string;
  heroWinRatePct?: number | null;
  wrDeltaVsTierPct?: number | null;
  pickRatePct?: number | null;
}

export interface EnemyThreatRecommendation {
  id: string;
  threatTitle: string;
  severity: 'high' | 'medium';
  triggerSummary: string;
  matchedEnemies: {
    hero: string;
    personaName?: string | null;
    triggers: string[];
  }[];
  counters: EnemyCounterItem[];
}

export type ContributionVerdictCode =
  | 'mvp_carry_win'
  | 'solid_team_win'
  | 'carried_win'
  | 'teammate_gap_loss'
  | 'close_even_loss'
  | 'self_caused_loss'
  | 'team_collapse_loss';

export type RosterAccountabilityRole =
  | 'win_mvp'
  | 'win_key'
  | 'win_solid'
  | 'win_carried'
  | 'loss_resisted'
  | 'loss_fought'
  | 'loss_culprit_sub'
  | 'loss_culprit';

export interface RosterPlayerAccountability {
  id: string;
  accountId: string;
  personaName?: string | null;
  heroId?: number;
  hero: string;
  result: MatchResult;
  isCurrentPlayer: boolean;
  teamRank: number; // 1 = highest contributor / strongest resister, N = lowest / biggest culprit
  impactScore: number; // 0-100 overall performance + match contribution
  resistanceScore: number; // 0-100 resistance / carry effort score
  burdenScore: number; // 0-100 liability / burden score (deaths, low combat+obj, AFK)
  roleKey: RosterAccountabilityRole;
  roleLabel: string;
  primaryReason: string;
  factorTags: string[];
  kills: number;
  deaths: number;
  assists: number;
  souls: number;
  playerDamage: number;
  objectiveDamage: number;
  healing: number;
  dmgSharePct: number;
  objSharePct: number;
  deathSharePct: number;
  kpPct: number;
  dpm10: number;
  kdaRatio: number;
}

export interface MatchAccountabilityBreakdown {
  hasRosterData: boolean;
  winDrivers: RosterPlayerAccountability[]; // Win team sorted rank 1 -> 6
  lossPlayers: RosterPlayerAccountability[]; // Loss team sorted rank 1 (most resisted) -> 6 (biggest culprit)
  winMvps: RosterPlayerAccountability[]; // Top 1-2 Win Drivers
  winWeakLinks: RosterPlayerAccountability[]; // Any Win player clearly carried / high burden
  lossCulprits: RosterPlayerAccountability[]; // Top 1-2 Loss Culprits (highest burden / lowest rank)
  lossResisters: RosterPlayerAccountability[]; // Top 1-2 Loss Resisters (rank 1-2)
  currentPlayerVerdict: RosterPlayerAccountability | null;
  currentPlayerIsCulprit: boolean;
  currentPlayerResistanceSummary: string;
}

export interface MatchContributionAssessment {
  hasRosterData: boolean;
  isWin: boolean;
  verdictCode: ContributionVerdictCode;
  verdictLabel: string;
  verdictBadgeTone: 'vitality' | 'amber' | 'spirit' | 'danger';
  contributionScore: number;
  selfImpactPct: number;
  teammateFactorPct: number;
  allyQualityScore: number | null;
  allyLuckLabel: string;
  personalScore: number;
  teamRankScore: number | null;
  myDeathSharePct: number | null;
  strugglingAlliesCount: number | null;
  alliesCount: number | null;
  summaryHeadline: string;
  evidencePoints: string[];
  nextMatchAdvice: string;
  accountability?: MatchAccountabilityBreakdown | null;
}

export interface TeamCompositionPhaseAdvantage {
  phaseKey: 'early' | 'mid' | 'late';
  phaseLabel: string;
  timeRangeLabel: string;
  winTeamPct: number;
  lossTeamPct: number;
  advantageSide: 'win' | 'loss' | 'even';
  summaryReason: string;
}

export interface TeamCompositionTeamProfile {
  roleCounts: Record<HeroRoleKey, number>;
  avgHeroWinRatePct: number;
  earlyScore: number;
  midScore: number;
  lateScore: number;
  balanceScore: number;
  strengths: string[];
  weaknesses: string[];
  roleSummaryText: string;
}

export interface TeamCompositionAnalysis {
  overallWinTeamPct: number;
  overallLossTeamPct: number;
  overallAdvantageSide: 'win' | 'loss' | 'even';
  overallHeadline: string;
  playerTeamResult: MatchResult;
  phases: TeamCompositionPhaseAdvantage[];
  winTeamProfile: TeamCompositionTeamProfile;
  lossTeamProfile: TeamCompositionTeamProfile;
}

export interface SteamPlayerSearchCandidate {
  accountId: string;
  personaName: string;
  avatarUrl: string;
  profileUrl: string;
  countryCode: string | null;
  matchesPlayedLast30d: number;
}

export interface MatchTimelinePoint {
  timeStampS: number;
  minuteLabel: string;
  winTeamSouls: number;
  lossTeamSouls: number;
  winLeadSouls: number;
  playerSouls: number | null;
  laneOppAvgSouls: number | null;
}

export interface MatchTimelineSummary {
  points: MatchTimelinePoint[];
  maxWinLeadSouls: number;
  maxWinLeadMinute: string;
  maxLossLeadSouls: number;
  maxLossLeadMinute: string;
  comebackSummary: string;
}

export interface LaneMatchupPlayerRow {
  accountId: string;
  heroId: number | null;
  hero: string;
  personaName?: string | null;
  result: MatchResult;
  isCurrent: boolean;
  souls10m: number;
  lh10m: number;
  denies10m: number;
  kills10m: number;
  deaths10m: number;
  finalSouls: number;
  laneCreepOrbSouls10m?: number | null;
  neutralSouls10m?: number | null;
  neutralKills10m?: number | null;
  playerKillSouls10m?: number | null;
  deniedSouls10m?: number | null;
}

export interface LaneMatchupSummary {
  laneId: number;
  laneLabel: string;
  snapshotMinuteLabel: string;
  firstGuardianFallSec?: number | null;
  verdict: 'win' | 'even' | 'loss';
  verdictLabel: string;
  allySouls10m: number;
  enemySouls10m: number;
  soulDiff10m: number;
  allyLaneOrbSouls?: number | null;
  enemyLaneOrbSouls?: number | null;
  laneOrbDiff?: number | null;
  allyNeutralKills?: number | null;
  enemyNeutralKills?: number | null;
  allyKillSouls?: number | null;
  enemyKillSouls?: number | null;
  allies: LaneMatchupPlayerRow[];
  enemies: LaneMatchupPlayerRow[];
  summaryText: string;
}

export type RankTierFilterKey = 'all' | 'low_mid' | 'oracle_plus' | 'phantom_plus' | 'eternus_asc';

export interface HeroTierRow {
  heroId: number;
  heroName: string;
  roles: HeroRoleTag[];
  roleLabels: string[];
  tierRank: 'S' | 'A' | 'B' | 'C';
  winRatePct: number;
  pickRatePct: number;
  matches: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kda: number;
  spmBenchmark: number;
  heroDmgPerMinBenchmark: number;
  objDmgPerMinBenchmark: number;
  imageUrl?: string;
}

export interface HeroMetaPopularItem {
  itemId: number;
  name: string;
  slot: 'weapon' | 'vitality' | 'spirit' | 'other';
  tier: number;
  cost: number;
  winRatePct: number;
  pickRatePct: number | null;
  avgBuyTimeS: number;
  matches: number;
  imageUrl?: string;
}

export type ItemPurposeTag =
  | 'アクティブ'
  | '回復・吸血'
  | '回復阻害'
  | 'CC・妨害'
  | '対銃・物理防御'
  | '対スキル・状態異常'
  | '機動力・離脱'
  | 'ファーム・序盤'
  | '持続DPS'
  | 'バースト火力'
  | '味方支援';

export interface ItemGuideStat {
  key: string;
  label: string;
  valueText: string;
  iconUrl?: string;
}

export interface ItemGuideEffectSection {
  kind: 'passive' | 'active';
  text: string;
  stats: ItemGuideStat[];
}

export interface ItemGuideLinkRef {
  id: number;
  className: string;
  name: string;
  enName?: string;
  cost: number;
  tier: number;
  slot: 'weapon' | 'vitality' | 'spirit';
  imageUrl?: string;
}

export type ItemAdoptionTier = 'high' | 'mid' | 'low' | 'brawl';

export interface ItemGuideEntry {
  id: number;
  className: string;
  jaName: string;
  enName: string;
  displayName: string;
  slot: 'weapon' | 'vitality' | 'spirit';
  tier: number;
  cost: number;
  isActive: boolean;
  cooldownS: number | null;
  imageUrl?: string;
  innateStats: ItemGuideStat[];
  effectSections: ItemGuideEffectSection[];
  enInnateStats?: ItemGuideStat[];
  enEffectSections?: ItemGuideEffectSection[];
  componentItems: ItemGuideLinkRef[];
  upgradesInto: ItemGuideLinkRef[];
  globalWinRatePct: number | null;
  globalMatches: number;
  pickRatePct: number | null;
  adoptionTier: ItemAdoptionTier;
  adoptionReason: string;
  avgBuyTimeS: number | null;
  soldRatePct: number | null;
  purposeTags: ItemPurposeTag[];
  buyTiming: string;
  targetRoles: string;
  commentary: string;
}

export interface PlayerHeroCareerStats {
  heroId: number | null;
  hero: string;
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  timePlayedSec: number;
  avgDurationMin: number;
  lastPlayedSec: number | null;
  kills: number;
  deaths: number;
  assists: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  avgKda: string;
  avgSpm: number;
  avgObj: number;
  heroDmgPerMin: number;
  objDmgPerMin: number;
  lhPerMin: number;
  deniesPerMatch: number;
  deniesPer10: number;
  deathsPer10: number;
  kaPer10: number;
  creepsPerMin: number | null;
  damagePerSoul: number | null;
  damageTakenPerMin: number | null;
  damageMitigatedPerMin: number | null;
  accuracyPct: number | null;
  critShotRatePct: number | null;
  mvpRank1: number;
  mvpTop3: number;
  mvpRatedMatches: number;
  source: 'api' | 'sample' | 'loaded';
}

export interface HeroCareerMetricComparison {
  key: 'spm' | 'survival' | 'heroDmg' | 'objDmg' | 'farmLh' | 'combatKa';
  label: string;
  playerValueText: string;
  benchmarkValueText: string;
  /** Positive is always better (for deaths/10m, lower deaths = positive diffPct). */
  diffPct: number;
  /** Visual bar fill 0-100 where 50 = benchmark parity. */
  scorePct: number;
  tone: 'good' | 'neutral' | 'warn' | 'bad';
}

export interface HeroCareerRecentForm {
  recentGames: number;
  recentWins: number;
  recentWinRate: number;
  winRateDeltaPct: number;
  recentAvgSpm: number;
  spmDelta: number;
  recentAvgKda: string;
  trend: 'rising' | 'steady' | 'cooling';
  summary: string;
}

export interface HeroCareerInsightReport {
  heroId: number | null;
  hero: string;
  roleKey: HeroRoleKey;
  roleLabel: string;
  roleShortLabel: string;
  combatStyleLabel: string;
  siegeCapabilityLabel: string;
  confidenceTier: 'high' | 'medium' | 'low';
  confidenceLabel: string;
  playstyleTitle: string;
  playstyleSummary: string;
  winRateBenchmarkPct: number;
  winRateDiffPct: number;
  metrics: HeroCareerMetricComparison[];
  strengths: string[];
  weaknesses: string[];
  adviceList: { title: string; detail: string }[];
  recentForm: HeroCareerRecentForm | null;
  aiCoachingPrompt: string;
}
