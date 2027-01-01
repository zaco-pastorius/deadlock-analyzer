import type {
  BuildEvaluation,
  BuildReplacementSuggestion,
  BuildTimelineSummary,
  CombatPostureKey,
  ContributionVerdictCode,
  DiagnosticCard,
  DiagnosticGradeLevel,
  DiagnosticSubMetric,
  EnemyThreatRecommendation,
  HeroCombatStyle,
  HeroRoleKey,
  HeroSiegeCapability,
  LaneMatchupSummary,
  MatchAccountabilityBreakdown,
  MatchContributionAssessment,
  MatchEnvironmentKey,
  MatchEvaluation,
  MatchRecord,
  MatchTimelineSummary,
  RosterAccountabilityRole,
  RosterPlayerAccountability,
  TeamCompositionAnalysis,
  TeamCompositionTeamProfile,
} from '../types/deadlock';
import { getMainRole } from '../data/heroRoleTags';
import { formatSecondsMMSS, type CategoryScalingPrinciple } from '../utils/deadlockLogic';
import {
  formatHeroNameForLang,
  formatItemNameForLang,
  formatRoleFullForLang,
  formatRoleShortForLang,
  type Language,
} from './index';

export const LATE_GAME_CATEGORY_PRINCIPLES_EN: CategoryScalingPrinciple[] = [
  {
    category: 'weapon',
    title: 'Weapon Scaling & Slot Replacement Rationale',
    whyScale:
      'Deadlock caps you at 12 slots (including Flex), and Weapon investment scales base gun damage in thresholds. While 800–1,600 items are cost-efficient early, compressing slots into multiplicative Tier 4 powerhouses like Ricochet, Crippling Headshot, or Glass Cannon dramatically lifts late-game DPS.',
    sellCaution:
      'Selling magazine/velocity staples (Extended Magazine, High-Velocity Rounds, Rapid Rounds) without a replacement leaves noticeable downtime in reloads or tracking.',
    keepOrUpgradeTip:
      'Upgrade directly into higher-tier equivalents (Titanic Magazine, Vampiric Burst, Sharpshooter) or swap only once late-game fights close to shorter range.',
  },
  {
    category: 'vitality',
    title: 'Vitality Scaling & Defensive Utility Tradeoffs',
    whyScale:
      'Low-tier sustain (Healing Rite / Extra Health) falls off once enemy burst exceeds 1,500+ damage per combo. Transitioning to Leech, Colossus, Spellbreaker, or Unstoppable keeps you alive through teamfight focus.',
    sellCaution:
      'Selling Sprint Boots, Extra Stamina, or Healbane blindly often causes you to arrive late to fights, run out of dashes, or lose anti-heal pressure against enemy drains.',
    keepOrUpgradeTip:
      'Hand off key jobs before clearing a slot: Enduring Speed / Warp Stone / Stamina Mastery for mobility, Dispel Magic / Unstoppable for CC, and Inhibitor / Decay for anti-heal.',
  },
  {
    category: 'spirit',
    title: 'Spirit Scaling & Ability Breakpoint Continuity',
    whyScale:
      'Flat early Spirit items (+10 Spirit or +40 Mystic Burst) lose relative impact against late-game HP pools and Spirit Resist. Swapping up to Boundless Spirit, Tankbuster, Escalating Exposure, or Echo Shard / Refresher transforms teamfight impact.',
    sellCaution:
      'Items like Extra Charge or Mystic Expansion sustain combo flow and ability range more than raw DPS numbers show; replacing them thoughtlessly can break your engage pattern.',
    keepOrUpgradeTip:
      'Evolve core utility lines into Greater Expansion or Rapid Recharge, or pair swaps with positioning tools like Warp Stone or Knockdown.',
  },
];

const ROLE_DESC_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'Scales sustained weapon DPS and converts mid/late soul leads into kills and objectives.',
  objective_pusher: 'Creates map pressure via fast wave clear, split-pushing, and Guardian/Walker sieges.',
  spirit_burst: 'Controls teamfights with high ability scaling, AoE burst combos, and ultimate timing.',
  frontline_bruiser: 'Absorbs frontline pressure, creates space with melee/CC threats, and anchors brawls.',
  assassin_pick: 'Generates numbers advantages through isolated picks, ganks, and long-range burst.',
  support_initiator: 'Wins teamfights through healing, shields, rescue saves, and decisive CC initiation.',
};

const ROLE_FOCUS_EN: Record<HeroRoleKey, string[]> = {
  gun_carry: ['Souls/min & item lead', 'Sustained DPS & kill conversion', 'Objective siege DPS'],
  objective_pusher: ['Objective damage', 'Wave clear & split pace', 'Death discipline on side lanes'],
  spirit_burst: ['Hero damage/min', 'Teamfight K+A participation', 'Cooldown & combo uptime'],
  frontline_bruiser: ['Survivability & mitigation', 'Frontline K+A presence', 'Objective tanking'],
  assassin_pick: ['Pick conversion & KDA', 'Avoid over-chasing deaths', 'Roam soul efficiency'],
  support_initiator: ['Assists / K+A participation', 'Healing & ally saves', 'Low deaths & lane orbs'],
};

const TOWER_NOTE_EN: Record<HeroSiegeCapability, string> = {
  high: 'This hero takes towers fast. Attack one right away when you outnumber the enemy or they are far away.',
  medium: 'This hero is average at taking towers. Attack them with teammates or together with your wave.',
  low: 'This hero is slow at taking towers alone. Start fights or protect teammates to create the chance.',
};

const SIEGE_CAP_EN: Record<HeroSiegeCapability, string> = {
  high: 'High Siege Potential (Tower / Walker Specialist)',
  medium: 'Standard Siege Potential (Follow-up Objective Helper)',
  low: 'Utility / Setup Focus (Create Picks Before Objectives)',
};

const COMBAT_STYLE_EN: Record<HeroCombatStyle, string> = {
  sustained_dps: 'Sustained DPS',
  burst_setup: 'Burst / Setup',
  frontline_brawl: 'Frontline Brawl',
  pick_skirmish: 'Pick & Skirmish',
  utility_sustain: 'Utility & Sustain',
};

const ENV_LABEL_EN: Record<MatchEnvironmentKey, { label: string; summary: string }> = {
  heavy_disadvantage: {
    label: 'Heavy Team Deficit',
    summary: 'Your team fell significantly behind in kills and souls, leaving little safe space for solo farming or aggressive trades.',
  },
  moderate_disadvantage: {
    label: 'Slight Team Deficit',
    summary: 'Enemies held a modest map and soul edge; coordinated picks and avoiding isolated picks are required to swing momentum.',
  },
  even: {
    label: 'Even Match Tempo',
    summary: 'Teams stayed closely matched in economy and kills; Mid Boss setups and Walker trades decided the outcome.',
  },
  advantage: {
    label: 'Team Advantage',
    summary: 'Your team held an economy and skirmish lead; converting picks cleanly into Walkers and Flex slots seals the game.',
  },
  solo_unknown: {
    label: 'Solo Record (No 12P Roster)',
    summary: 'Evaluated against community benchmarks for your hero without 12-player team context.',
  },
};

const POSTURE_LABEL_EN: Record<CombatPostureKey, { label: string; badge: string; advice: string }> = {
  balanced_dominant: {
    label: 'High-Impact Disciplined Play',
    badge: 'Balanced Carry',
    advice: 'Maintain this high output-per-death discipline while pushing Walker/Mid Boss windows even earlier.',
  },
  disadvantage_disciplined: {
    label: 'Disciplined Under Pressure',
    badge: 'Solid Defense',
    advice: 'Look for high-value counter items and coordinate around your strongest teammate to break enemy momentum.',
  },
  excessive_passive: {
    label: 'Overly Passive / Low Risk-Taking',
    badge: 'Too Passive',
    advice: 'Join mid/late skirmishes as soon as power-spike items complete instead of lingering on safe side camps.',
  },
  reckless_trade: {
    label: 'High-Risk Overextension',
    badge: 'High Risk',
    advice: 'Track missing enemies before pushing past river or diving; trading 1-for-1 when ahead delays your spike.',
  },
  collapsing_under_pressure: {
    label: 'Caught Repeatedly Under Pressure',
    badge: 'High Vulnerability',
    advice: 'Prioritize defensive Vitality/Mobility items earlier and farm only near safe Guardian/Walker waves with vision.',
  },
  steady_standard: {
    label: 'Balanced Standard Posture',
    badge: 'Balanced',
    advice: 'Tighten death avoidance before 6,400 item completions and convert every clean pick into structure damage.',
  },
};

const ACC_ROLE_EN: Record<RosterAccountabilityRole, string> = {
  win_mvp: 'Win MVP',
  win_key: 'Core Driver',
  win_solid: 'Solid Contributor',
  win_carried: 'Low-Impact Win',
  loss_resisted: 'Top Resister',
  loss_fought: 'Fought Hard',
  loss_culprit_sub: 'Tough Match',
  loss_culprit: 'Biggest Struggle',
};

const CONTRIB_VERDICT_EN: Record<ContributionVerdictCode, { label: string; luck: string }> = {
  mvp_carry_win: { label: 'Carry Victory', luck: 'Decisive Personal Impact' },
  solid_team_win: { label: 'Team Effort Win', luck: 'Balanced Team Execution' },
  carried_win: { label: 'Team-Driven Win', luck: 'Strong Team Momentum' },
  teammate_gap_loss: { label: 'Strong Individual Effort', luck: 'Tough Lobby Matchup' },
  close_even_loss: { label: 'Close Even Loss', luck: 'Evenly Matched Lobby' },
  self_caused_loss: { label: 'High-Upside Review Loss', luck: 'Clear Personal Takeaways' },
  team_collapse_loss: { label: 'Early Snowball Loss', luck: 'Tough Team Tempo' },
};

const THREAT_EN: Record<string, { title: string }> = {
  sustain: { title: 'Heavy Enemy Healing / Lifesteal Sustain' },
  bullet_carry: { title: 'High-DPS Enemy Gun / Bullet Threats' },
  spirit_burst: { title: 'Enemy Spirit Burst / Ability Nuke Threats' },
  hard_cc: { title: 'Enemy Hard CC / Debuff & AoE Ult Threats' },
  mobility_dive: { title: 'High-Mobility Dive & Escape Threats' },
};

function stripNonEnglishHint(text: string): string {
  if (!text) return text;
  // Prefer parenthetical English name if formatted as "日本語 (English)"
  const paren = text.match(/^[\u3040-\u30ff\u4e00-\u9faf\s・＆／]+?\(([^()]+)\)$/);
  if (paren && /[A-Za-z]/.test(paren[1])) return paren[1].trim();
  const stripped = text.replace(/[\u3000-\u30ff\u4e00-\u9faf\uFF01-\uFF60]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return stripped || 'N/A';
}

function gradePrefixEn(level: DiagnosticGradeLevel): string {
  return `Grade ${level}`;
}

function translateSubMetric(sm: DiagnosticSubMetric): DiagnosticSubMetric {
  const labelMap: Record<string, string> = {
    分速ソウル: 'Souls / min',
    LH密度: 'LH / min',
    実戦還元率: 'Combat Conversion',
    中立比率: 'Neutral Share',
    序盤中立: 'Early Neutrals',
    'デス数 / 10分': 'Deaths / 10m',
    '1死あたり与ダメ': 'Dmg / Death',
    '空白・推定損失': 'Downtime / Loss',
    序盤デス: 'Early Deaths',
    デス占有率: 'Team Death Share',
    被ダメ軽減率: 'Mitigation Rate',
    分速与ダメ: 'Hero Dmg / min',
    '1死あたり': 'Dmg / Death',
    キル変換: 'Kill Efficiency',
    与ダメ占有率: 'Team Dmg Share',
    対物ダメージ: 'Objective Dmg',
    総ダメ対物比: 'Obj Dmg Share',
    キャラ対物適性: 'Hero Siege Tier',
    チーム対物占有: 'Team Obj Share',
    'Deny / 奪取額': 'Denies / Stolen',
    序盤中立離脱: 'Neutral Detour',
    対面レーン差: 'Lane Soul Diff',
    'LH / 分': 'LH / min',
    'Deny / 10分': 'Denies / 10m',
    '合計 LH / Deny': 'Total LH / Deny',
    'KDA / スコア': 'KDA / Impact',
    'K+A / 10分': 'K+A / 10m',
    'キル関与率 KP': 'Kill Participation',
    '回復 / 分': 'Healing / min',
  };
  let value = sm.value;
  value = value
    .replace(/分/g, 'm')
    .replace(/体/g, ' camps')
    .replace(/平均/g, 'avg')
    .replace(/計/g, 'total ')
    .replace(/推定/g, 'est. ')
    .replace(/損失なし/g, 'minimal')
    .replace(/損失/g, 'lost')
    .replace(/本/g, '')
    .replace(/高適性/g, 'High')
    .replace(/標準/g, 'Standard')
    .replace(/遊撃・補助/g, 'Utility')
    .replace(/回/g, 'x')
    .replace(/人/g, 'p');
  if (/[\u3040-\u30ff\u4e00-\u9faf]/.test(value)) {
    value = stripNonEnglishHint(value);
  }
  return {
    label: labelMap[sm.label] || stripNonEnglishHint(sm.label),
    value,
    tone: sm.tone,
  };
}

export function localizeMatchEvaluation(
  diag: MatchEvaluation,
  match: MatchRecord,
  lang: Language
): MatchEvaluation {
  if (lang === 'ja') return diag;

  const bench = diag.heroBenchmark;
  const heroShort = formatHeroNameForLang(match.hero, 'en');
  const soulPct = Math.round((diag.spm / Math.max(1, bench.spmBenchmark)) * 100);
  const dmgPct = Math.round((diag.heroDmgPerMin / Math.max(1, bench.heroDmgPerMinBenchmark)) * 100);
  const objPerMin = Math.round(match.objectiveDamage / Math.max(1, match.durationSec / 60));
  const objPct = Math.round((objPerMin / Math.max(1, bench.objDmgPerMinBenchmark)) * 100);
  const roleKey = diag.heroRole.role;

  const localizedCards: DiagnosticCard[] = diag.cards.map((card, idx) => {
    const subMetrics = card.subMetrics?.map(translateSubMetric);
    if (idx === 0) {
      return {
        title: '1. Soul Economy & Farm Pace',
        grade: gradePrefixEn(card.level),
        level: card.level,
        metricSummary: `${diag.spm.toLocaleString()} Souls/min (${soulPct}% of ${heroShort} benchmark)`,
        benchmarkNote: `${heroShort} Avg: ${bench.spmBenchmark.toLocaleString()} Souls/min · LH Avg: ${bench.lhPerMinBenchmark}/min`,
        desc:
          card.level === 'S' || card.level === 'A'
            ? `Strong soul generation (${diag.spm.toLocaleString()}/min), giving you consistent item timing advantages.`
            : card.level === 'B'
              ? `Steady economy (${diag.spm.toLocaleString()}/min), roughly aligned with ${heroShort} averages.`
              : `Soul pace (${diag.spm.toLocaleString()}/min) trailed benchmark expectations, delaying key 3,200 / 6,400 item spikes.`,
        coachingTip:
          card.level === 'S' || card.level === 'A'
            ? 'Convert surplus souls into active teamfights and early Walker pushes instead of over-farming safe camps.'
            : 'Secure wave last-hits cleanly and grab nearby small neutrals/crates between rotations.',
        subMetrics,
        diagnosisFactors: [
          `Farm pace at ${soulPct}% of hero benchmark (${diag.lhPerMin} LH/min)`,
          `Combat output at ${dmgPct}% and objective pace at ${objPct}% of role expectations`,
        ],
        actionChecklist: [
          'Catch unattended side-lane trooper waves instead of triple-splitting mid lane.',
          'Spend souls promptly at key 1,600 / 3,200 / 6,400 thresholds before risky fights.',
        ],
      };
    }
    if (idx === 1) {
      return {
        title: '2. Survival & Death Discipline',
        grade: gradePrefixEn(card.level),
        level: card.level,
        metricSummary: `${match.deaths} deaths (${diag.dpm10.toFixed(2)}/10m · Benchmark ${bench.dpm10Benchmark.toFixed(2)}/10m)`,
        benchmarkNote: `${heroShort} Avg: ${bench.avgDeaths.toFixed(1)} deaths · ${diag.dmgPerDeath.toLocaleString()} dmg/death`,
        desc:
          diag.dpm10 <= bench.dpm10Benchmark
            ? `Low death rate (${diag.dpm10.toFixed(2)}/10m) kept you on the map for waves, boxes, and objectives.`
            : `Elevated deaths (${diag.dpm10.toFixed(2)}/10m) created respawn downtime and fed enemy soul leads.`,
        coachingTip:
          diag.dpm10 <= bench.dpm10Benchmark
            ? 'Keep tracking enemy missing icons and save one stamina/escape cooldown for disengaging.'
            : 'Avoid pushing past the river without minimap info, and invest earlier in defensive Vitality/Counter slots.',
        subMetrics,
        diagnosisFactors: [
          `Average hero damage dealt per death: ${diag.dmgPerDeath.toLocaleString()}`,
          diag.mitigationPct !== null
            ? `Damage mitigation rate: ${diag.mitigationPct}%`
            : 'Keep stamina/mobility cooldowns ready before deep engages',
        ],
        actionChecklist: [
          'Reset or back up immediately once your primary teamfight cooldowns are spent.',
          'Hold onto 1–2 stamina bars when contesting enemy Walkers.',
        ],
      };
    }
    if (idx === 2) {
      return {
        title: '3. Hero Damage & Combat Impact',
        grade: gradePrefixEn(card.level),
        level: card.level,
        metricSummary: `${match.playerDamage.toLocaleString()} Dmg (${diag.heroDmgPerMin.toLocaleString()}/min · ${dmgPct}% vs avg)`,
        benchmarkNote: `${heroShort} Avg: ${bench.heroDmgPerMinBenchmark.toLocaleString()}/min`,
        desc:
          dmgPct >= 100
            ? `Delivered ${diag.heroDmgPerMin.toLocaleString()} hero dmg/min (${dmgPct}% of benchmark), creating strong pressure in fights.`
            : `Hero damage output (${diag.heroDmgPerMin.toLocaleString()}/min) fell below the ${heroShort} benchmark of ${bench.heroDmgPerMinBenchmark.toLocaleString()}/min.`,
        coachingTip:
          dmgPct >= 100
            ? 'Pair your strong combat output with fast follow-up calls on Guardians, Walkers, and Mid Boss.'
            : 'Commit to mid-game skirmishes around 3,200 power spikes so your economy converts into hero pressure.',
        subMetrics,
        diagnosisFactors: [
          `Damage per minute: ${diag.heroDmgPerMin.toLocaleString()}/min (${dmgPct}% of ${heroShort} benchmark)`,
          `K/D/A line: ${match.kills}/${match.deaths}/${match.assists} (Ratio ${diag.kdaRatio})`,
        ],
        actionChecklist: [
          'Rotate via zipline as soon as a 2v2/3v3 fight breaks out nearby.',
          'Prioritize multiplicative Weapon/Spirit Tier 3–4 upgrades once base sustain is online.',
        ],
      };
    }
    if (idx === 3) {
      const isSupport = diag.isSupportProfile;
      return {
        title: isSupport ? '4. Healing & Objective Support' : '4. Objective Conversion',
        grade: gradePrefixEn(card.level),
        level: card.level,
        metricSummary: isSupport
          ? `Healing ${(match.healing || 0).toLocaleString()} (${diag.healPerMin}/m) · Obj ${match.objectiveDamage.toLocaleString()}`
          : `Obj Dmg ${match.objectiveDamage.toLocaleString()} (${objPerMin}/min · ${diag.objRatio}% of total dmg)`,
        benchmarkNote: `${heroShort} Obj Avg: ${bench.objDmgPerMinBenchmark}/min · Role: ${SIEGE_CAP_EN[diag.heroRole.siegeCapability]}`,
        desc: isSupport
          ? `Contributed ${(match.healing || 0).toLocaleString()} healing and ${match.objectiveDamage.toLocaleString()} structure damage for the team.`
          : `Dealt ${match.objectiveDamage.toLocaleString()} objective damage (${objPct}% of ${heroShort} benchmark).`,
        coachingTip:
          objPct >= 90 || isSupport
            ? 'Continue pushing waves immediately after picks to unlock Flex slots via Walkers.'
            : 'After every teamfight win or 2+ enemy kills, immediately push the closest lane to take Guardian/Walker damage.',
        subMetrics,
        diagnosisFactors: [
          `Objective share of total damage: ${diag.objRatio}%`,
          typeof match.walkerKills === 'number'
            ? `Enemy Walkers destroyed: ${match.walkerKills}/3`
            : 'Converting picks into Walkers unlocks Flex slots for the entire team',
        ],
        actionChecklist: [
          'Hit the nearest Walker or Mid Boss within 10 seconds after winning a fight.',
          'Shove side waves past river before rotating to objective setups.',
        ],
      };
    }
    if (idx === 4) {
      return {
        title: '5. Laning & Orb Control',
        grade: gradePrefixEn(card.level),
        level: card.level,
        metricSummary: `LH ${match.lastHits} (${diag.lhPerMin}/m) · Denies ${match.denies} (${diag.deniesPer10}/10m)`,
        benchmarkNote: `${heroShort} Avg: ${bench.lhPerMinBenchmark} LH/min · ${bench.deniesPer10Benchmark} Denies/10m`,
        desc: `Recorded ${match.lastHits} last hits and ${match.denies} denies (${diag.csPerMin} CS/min combined).`,
        coachingTip:
          'Focus on securing soul orbs right after trooper deaths and contesting enemy melee creeps during early wave pauses.',
        subMetrics,
        diagnosisFactors: [
          `Last-hit pace: ${diag.lhPerMin}/min vs ${bench.lhPerMinBenchmark}/min benchmark`,
          `Deny rate: ${diag.deniesPer10}/10m vs ${bench.deniesPer10Benchmark}/10m benchmark`,
        ],
        actionChecklist: [
          'Confirm high-value trooper souls immediately with quick melee or hitscan bursts.',
          'Keep early trades healthy so you never miss waves under tower.',
        ],
      };
    }
    return {
      title: '6. Teamfight Presence & KDA',
      grade: gradePrefixEn(card.level),
      level: card.level,
      metricSummary: `KDA ${diag.kdaRatio} (${match.kills}/${match.deaths}/${match.assists}) · K+A ${diag.kaPer10}/10m`,
      benchmarkNote: `${heroShort} Avg: ${bench.kaPer10Benchmark} K+A/10m · Heal ${diag.healPerMin}/min`,
      desc: `Averaged ${diag.kaPer10} kills+assists per 10 minutes with ${diag.healPerMin.toLocaleString()} healing/min.`,
      coachingTip:
        'Coordinate ult timings with your frontliners/initiators to maximize teamfight turnaround value.',
      subMetrics,
      diagnosisFactors: [
        `Kill+Assist pace: ${diag.kaPer10}/10m vs benchmark ${bench.kaPer10Benchmark}/10m`,
        `Total healing output: ${(match.healing || 0).toLocaleString()}`,
      ],
      actionChecklist: [
        'Sync ultimates and active CC items on priority enemy carries.',
        'Group around Mid Boss and Urn timings rather than fighting outnumbered.',
      ],
    };
  });

  const envEn = ENV_LABEL_EN[diag.situationalAxis.environmentKey];
  const postureEn = POSTURE_LABEL_EN[diag.situationalAxis.postureKey];
  const weakestCard = [...localizedCards].sort((a, b) => {
    const rank: Record<DiagnosticGradeLevel, number> = { S: 5, A: 4, B: 3, C: 2, D: 1 };
    return rank[a.level] - rank[b.level];
  })[0];
  const mainRole = getMainRole(match.heroId, true);
  const roleShort = mainRole?.name ?? formatRoleShortForLang(roleKey, 'en');
  const strongCards = localizedCards.filter((c) => c.level === 'S' || c.level === 'A');

  return {
    ...diag,
    heroRole: {
      ...diag.heroRole,
      roleLabel: formatRoleFullForLang(roleKey, 'en'),
      roleShortLabel: roleShort,
      roleDescription: mainRole?.desc ?? ROLE_DESC_EN[roleKey],
      focusMetrics: ROLE_FOCUS_EN[roleKey],
      siegeCapabilityLabel: SIEGE_CAP_EN[diag.heroRole.siegeCapability],
      combatStyleLabel: COMBAT_STYLE_EN[diag.heroRole.combatStyle],
    },
    situationalAxis: {
      ...diag.situationalAxis,
      environmentLabel: envEn.label,
      environmentSummary: envEn.summary,
      postureLabel: postureEn.label,
      postureBadge: postureEn.badge,
      heroCapabilityNote: TOWER_NOTE_EN[diag.heroRole.siegeCapability],
      tradeoffSummary: `You died ${diag.dpm10.toFixed(1)} times per 10 minutes and dealt ${Math.round(diag.situationalAxis.dmgPerDeathRatio * 100)}% of the damage per death we expect from this hero.`,
      tacticalAdvice: postureEn.advice,
    },
    cards: localizedCards,
    coachingSummary: {
      headline: `${heroShort} (${roleShort}) — ${match.result === 'Win' ? 'Victory' : 'Defeat'} Review`,
      primaryBottleneck: `${weakestCard.title} (${weakestCard.grade}): ${weakestCard.metricSummary}`,
      strengths: strongCards.map((c) => `${c.title} (${c.grade})`),
      winningConditionFocus: postureEn.advice,
      keyTakeaways: [
        `Posture: ${postureEn.label} (Survival ${diag.situationalAxis.survivalScore} / Aggression ${diag.situationalAxis.aggressionRiskScore})`,
        `Economy ${diag.spm.toLocaleString()} Souls/min · Hero Dmg ${diag.heroDmgPerMin.toLocaleString()}/min · Obj Dmg ${match.objectiveDamage.toLocaleString()}`,
      ],
      nextMatchActions: [
        {
          phase: 'Early (0–10m)',
          action: 'Prioritize trooper last hits, orb secures, and staying under 1 early death.',
        },
        {
          phase: 'Mid (10–22m)',
          action: 'Convert picks into the 1st/2nd enemy Walker to unlock Flex slots for your team.',
        },
        {
          phase: 'Late (22m+)',
          action: 'Replace remaining T1/T2 fillers with T3/T4 spikes & enemy counters; play around Mid Boss.',
        },
      ],
    },
  };
}

function localizePlayerReasonEn(p: RosterPlayerAccountability): string {
  const dmgStr = `${Math.round(p.playerDamage / 1000)}k hero dmg (${p.dmgSharePct}%)`;
  const objStr = `${Math.round(p.objectiveDamage / 1000)}k obj (${p.objSharePct}%)`;
  if (p.roleKey === 'win_mvp' || p.roleKey === 'win_key') {
    return `${p.kills}/${p.deaths}/${p.assists} · ${dmgStr} · ${objStr} · ${p.kpPct}% KP`;
  }
  if (p.roleKey === 'loss_culprit' || p.roleKey === 'loss_culprit_sub' || p.roleKey === 'win_carried') {
    return `${p.deaths} deaths (${p.deathSharePct}% of team) · ${p.dpm10.toFixed(2)}/10m · ${dmgStr}`;
  }
  return `${p.kills}/${p.deaths}/${p.assists} · ${dmgStr} · ${p.kpPct}% KP`;
}

export function localizeAccountability(
  acc: MatchAccountabilityBreakdown | null | undefined,
  lang: Language
): MatchAccountabilityBreakdown | null | undefined {
  if (!acc || lang === 'ja') return acc;

  const mapPlayer = (p: RosterPlayerAccountability): RosterPlayerAccountability => ({
    ...p,
    hero: formatHeroNameForLang(p.hero, 'en'),
    roleLabel: ACC_ROLE_EN[p.roleKey] || p.roleKey,
    primaryReason: localizePlayerReasonEn(p),
    factorTags: p.factorTags.map(stripNonEnglishHint),
  });

  const cur = acc.currentPlayerVerdict ? mapPlayer(acc.currentPlayerVerdict) : null;
  let summary = '';
  if (cur) {
    if (cur.result === 'Win') {
      summary = `Your Impact Rank: #${cur.teamRank} on Winning Team (${cur.roleLabel} · Impact ${cur.impactScore}/100)`;
    } else if (cur.teamRank <= 2) {
      summary = `Standout Effort on Losing Team: Ranked #${cur.teamRank} (Effort ${cur.resistanceScore}/100 · ${cur.primaryReason})`;
    } else {
      summary = `Losing Team Standing #${cur.teamRank} (${cur.roleLabel} · Pressure ${cur.burdenScore}/100 · ${cur.primaryReason})`;
    }
  }

  return {
    ...acc,
    winDrivers: acc.winDrivers.map(mapPlayer),
    lossPlayers: acc.lossPlayers.map(mapPlayer),
    winMvps: acc.winMvps.map(mapPlayer),
    winWeakLinks: acc.winWeakLinks.map(mapPlayer),
    lossCulprits: acc.lossCulprits.map(mapPlayer),
    lossResisters: acc.lossResisters.map(mapPlayer),
    currentPlayerVerdict: cur,
    currentPlayerResistanceSummary: summary,
  };
}

export function localizeContribution(
  contrib: MatchContributionAssessment,
  diag: MatchEvaluation,
  match: MatchRecord,
  lang: Language
): MatchContributionAssessment {
  if (lang === 'ja') return contrib;

  const v = CONTRIB_VERDICT_EN[contrib.verdictCode];
  const heroShort = formatHeroNameForLang(match.hero, 'en');
  const headlineMap: Record<ContributionVerdictCode, string> = {
    mvp_carry_win: `${heroShort} drove the victory with strong combat, economy, and objective execution (${contrib.contributionScore}/100).`,
    solid_team_win: `Solid team win where ${heroShort} fulfilled role duties alongside well-coordinated teammates.`,
    carried_win: `Your team controlled key skirmishes and objectives while ${heroShort} has clear room to scale personal efficiency.`,
    teammate_gap_loss: `${heroShort} delivered strong individual output despite a difficult team deficit (${contrib.teammateFactorPct}% team context).`,
    close_even_loss: `A tightly contested match where late-game Walker/Mid Boss execution made the difference.`,
    self_caused_loss: `Several fixable personal bottlenecks (deaths, economy pace, or objective conversion) stood out in this match.`,
    team_collapse_loss: `The entire team fell behind across multiple lanes early, making individual recovery difficult.`,
  };

  return {
    ...contrib,
    verdictLabel: v.label,
    allyLuckLabel: v.luck,
    summaryHeadline: headlineMap[contrib.verdictCode] || v.label,
    evidencePoints: [
      `Personal 6-Axis Score: ${contrib.personalScore}/100 · Self Impact: ${contrib.selfImpactPct}% / Team Factor: ${contrib.teammateFactorPct}%`,
      contrib.teamRankScore !== null
        ? `Team Share Score: ${contrib.teamRankScore}/100${contrib.myDeathSharePct !== null ? ` · Death Share: ${contrib.myDeathSharePct}%` : ''}`
        : 'Load 12-player roster for exact teammate-vs-self impact breakdown.',
      `Key Numbers: ${match.kills}/${match.deaths}/${match.assists} · ${diag.spm.toLocaleString()} Souls/min · ${match.objectiveDamage.toLocaleString()} Obj Dmg`,
    ],
    nextMatchAdvice: POSTURE_LABEL_EN[diag.situationalAxis.postureKey].advice,
    accountability: localizeAccountability(contrib.accountability, lang),
  };
}

export function localizeBuildEvaluation(
  b: BuildEvaluation,
  lang: Language
): BuildEvaluation {
  if (lang === 'ja') return b;
  if (!b.available) {
    return {
      ...b,
      gradeLabel: 'Insufficient Data',
      buildVerdictLabel: 'No Build Data',
      buildVerdictSummary: 'No purchased items were recorded for this match.',
      archetype: 'Unrecorded Build',
      insights: [],
      lateGameReplacements: [],
      equippedItemStats: [],
      objectivePillars: [],
    };
  }

  const gradeLabels: Record<DiagnosticGradeLevel, string> = {
    S: 'S (Optimal Build)',
    A: 'A (Strong & Practical)',
    B: 'B (Room for Improvement)',
    C: 'C (Needs Rework)',
    D: 'D (Poor Fit)',
  };
  const verdictLabels: Record<DiagnosticGradeLevel, string> = {
    S: 'Well-Optimized Build',
    A: 'Solid Build Structure',
    B: 'Minor Adjustments Needed',
    C: 'Build Mismatch Detected',
    D: 'Major Rework Needed',
  };
  const pillarMap: Record<'stats' | 'economy' | 'role' | 'counters', { label: string; detail: string }> = {
    stats: { label: 'API Item Win Rate', detail: 'Compared equipped items against hero win-rate benchmarks' },
    economy: { label: 'Economy & Power Spikes', detail: `Total build value ${b.totalEquippedCost.toLocaleString()} (${b.soulEfficiencyPct}% efficiency)` },
    role: { label: 'Role Category Balance', detail: `W:${b.slotCounts.weapon} / V:${b.slotCounts.vitality} / S:${b.slotCounts.spirit}` },
    counters: { label: 'Defense & Counter Coverage', detail: 'Defense, anti-heal / CC, and mobility checks' },
  };

  let archetype = 'Balanced Hybrid';
  const totalSlots = b.slotCounts.weapon + b.slotCounts.vitality + b.slotCounts.spirit;
  if (totalSlots > 0) {
    const wPct = (b.slotCounts.weapon / totalSlots) * 100;
    const vPct = (b.slotCounts.vitality / totalSlots) * 100;
    const sPct = (b.slotCounts.spirit / totalSlots) * 100;
    if (wPct >= 45) archetype = vPct >= 28 ? 'Weapon Carry + Sustain' : 'Pure Weapon Carry';
    else if (sPct >= 45) archetype = vPct >= 28 ? 'Spirit + Bruiser' : 'Spirit Burst';
    else if (vPct >= 42) archetype = 'Frontline Tank / Bruiser';
    else if (wPct >= 28 && sPct >= 28) archetype = 'Weapon / Spirit Hybrid';
  }

  return {
    ...b,
    gradeLabel: gradeLabels[b.grade],
    buildVerdictLabel: verdictLabels[b.grade],
    buildVerdictSummary: `Overall build correctness score is ${b.buildCorrectnessPct}% with ${b.equippedCount} equipped items (${b.soulEfficiencyPct}% soul conversion efficiency).`,
    archetype,
    objectivePillars: b.objectivePillars.map((p) => ({
      ...p,
      label: pillarMap[p.key].label,
      detail: pillarMap[p.key].detail,
    })),
    equippedItemStats: b.equippedItemStats.map((st) => ({
      ...st,
      name: formatItemNameForLang({ name: st.name }, 'en'),
      verdictLabel:
        st.verdict === 'optimal'
          ? 'Optimal'
          : st.verdict === 'questionable'
            ? 'Replace / Review'
            : 'Standard',
      note:
        st.heroWinRatePct !== null
          ? `Hero WR ${st.heroWinRatePct}%${st.wrDeltaVsTierPct !== null ? ` (${st.wrDeltaVsTierPct >= 0 ? '+' : ''}${st.wrDeltaVsTierPct}% vs Tier avg)` : ''}`
          : st.tier <= 1
            ? 'Low-tier early item — consider upgrading in late game'
            : 'Standard slot item',
    })),
    insights: [
      {
        kind: b.soulEfficiencyPct >= 75 ? 'good' : 'warn',
        title: `Soul Efficiency (${b.soulEfficiencyPct}%)`,
        detail: `Equipped item value: ${b.totalEquippedCost.toLocaleString()} · Estimated sell loss: ~${b.estimatedSellLoss.toLocaleString()} souls.`,
      },
      {
        kind: b.hasDefenseOrCounter && b.hasAntiHealOrControl ? 'good' : 'tip',
        title: 'Counter & Utility Check',
        detail: `${b.hasDefenseOrCounter ? 'Defensive item equipped' : 'Missing defensive item'} · ${b.hasAntiHealOrControl ? 'Anti-heal/CC online' : 'Consider Anti-Heal or CC'} · ${b.hasMobility ? 'Mobility ready' : 'Consider mobility item'}.`,
      },
    ],
    lateGameReplacements: b.lateGameReplacements.map(
      (rep): BuildReplacementSuggestion => ({
        ...rep,
        currentItemName: formatItemNameForLang({ name: rep.currentItemName }, 'en'),
        reason: `Tier ${rep.currentCost <= 800 ? '1' : '2'} (${rep.currentCost.toLocaleString()}) early item occupying a late-game slot; upgrade to a scaling T3/T4 item.`,
        tradeoff: `Verify you don't lose critical ammo, stamina, or movement utility when selling ${formatItemNameForLang({ name: rep.currentItemName }, 'en')}.`,
        replacements: rep.replacements.map((r) => formatItemNameForLang(r, 'en')),
        replacementDetails: rep.replacementDetails.map((d) => ({
          ...d,
          name: formatItemNameForLang({ name: d.name }, 'en'),
          rationale: `High-impact ${d.category} upgrade (${d.cost.toLocaleString()} souls) offering superior late-game scaling.`,
        })),
      })
    ),
  };
}

export function localizeBuildTimeline(
  tl: BuildTimelineSummary,
  lang: Language
): BuildTimelineSummary {
  if (lang === 'ja') return tl;
  const phaseMap: Record<BuildTimelineSummary['phases'][number]['phase'], string> = {
    early: 'Early Laning Phase (0:00–9:59)',
    mid: 'Mid Power-Spike & Skirmish Phase (10:00–19:59)',
    late: 'Late Teamfight & Final Build Phase (20:00+)',
    unknown: 'No Purchase Timestamp Recorded',
  };
  return {
    ...tl,
    milestones: tl.milestones.map((m) => ({
      ...m,
      label: m.label
        .replace('初Tier2 (1,600)', '1st Tier 2 (1,600)')
        .replace('初Tier3 (3,200)', '1st Tier 3 (3,200)')
        .replace('初Tier4 (6,400)', '1st Tier 4 (6,400)'),
      itemName: formatItemNameForLang(m.itemName, 'en'),
    })),
    phases: tl.phases.map((p) => ({
      ...p,
      label: phaseMap[p.phase] || stripNonEnglishHint(p.label),
      items: p.items.map((it) => ({
        ...it,
        name: formatItemNameForLang({ name: it.name }, 'en'),
      })),
    })),
  };
}

function localizeCounterTrigger(trigger: string): string {
  const healMatch = trigger.match(/^回復\s+(.+)$/);
  if (healMatch) return `Healing ${healMatch[1]}`;
  const outputMatch = trigger.match(/^高火力\/影響\s*\((\d+)\s*Dmg\/分\s*·\s*(.+)\)$/);
  if (outputMatch) return `High Output (${outputMatch[1]} Dmg/m · ${outputMatch[2]})`;
  const formatted = formatItemNameForLang(trigger, 'en')
    .replace(/Dmg\/分/g, 'Dmg/m')
    .replace(/回復\s+/g, 'Healing ');
  return /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(formatted)
    ? stripNonEnglishHint(formatted)
    : formatted;
}

export function localizeEnemyCounters(
  threats: EnemyThreatRecommendation[],
  lang: Language
): EnemyThreatRecommendation[] {
  if (lang === 'ja') return threats;
  return threats.map((th) => {
    const meta = THREAT_EN[th.id];
    const enemyNames = th.matchedEnemies.map((e) => formatHeroNameForLang(e.hero, 'en')).join(', ');
    return {
      ...th,
      threatTitle: meta?.title || stripNonEnglishHint(th.threatTitle),
      triggerSummary: enemyNames
        ? `Detected threat from ${enemyNames}`
        : 'Enemy build composition triggers counter priority',
      matchedEnemies: th.matchedEnemies.map((e) => ({
        ...e,
        hero: formatHeroNameForLang(e.hero, 'en'),
        triggers: e.triggers.map(localizeCounterTrigger),
      })),
      counters: th.counters.map((c) => ({
        ...c,
        name: formatItemNameForLang({ name: c.name }, 'en'),
        fitTag: c.fitTag ? stripNonEnglishHint(c.fitTag) : undefined,
        reason: c.alreadyOwned
          ? `Already equipped — strong counter coverage against this enemy threat.`
          : `Recommended ${c.category} counter (${c.cost.toLocaleString()} souls) suited to your current build.`,
      })),
    };
  });
}

function localizeTeamProfile(
  prof: TeamCompositionTeamProfile,
  sideLabel: string
): TeamCompositionTeamProfile {
  return {
    ...prof,
    strengths: [
      `Early ${prof.earlyScore}/100 · Mid ${prof.midScore}/100 · Late ${prof.lateScore}/100`,
      `Avg Hero Win Rate: ${prof.avgHeroWinRatePct.toFixed(1)}% · Comp Balance: ${prof.balanceScore}/100`,
    ],
    weaknesses:
      prof.balanceScore < 60
        ? [`${sideLabel} comp lacks role diversity — vulnerable if forced into unfavorable fights.`]
        : [],
    roleSummaryText: Object.entries(prof.roleCounts)
      .filter(([, cnt]) => cnt > 0)
      .map(([rk, cnt]) => `${formatRoleShortForLang(rk as HeroRoleKey, 'en')} x${cnt}`)
      .join(' · '),
  };
}

export function localizeTeamComposition(
  comp: TeamCompositionAnalysis | null,
  lang: Language
): TeamCompositionAnalysis | null {
  if (!comp || lang === 'ja') return comp;
  const phaseLabel: Record<'early' | 'mid' | 'late', { label: string; range: string }> = {
    early: { label: 'Early Lane', range: '0–10m' },
    mid: { label: 'Mid Skirmish', range: '10–22m' },
    late: { label: 'Late Teamfight', range: '22m+' },
  };
  return {
    ...comp,
    overallHeadline:
      comp.overallAdvantageSide === 'win'
        ? `Winning team held structural draft advantage (${comp.overallWinTeamPct}% vs ${comp.overallLossTeamPct}%).`
        : comp.overallAdvantageSide === 'loss'
          ? `Losing team actually drafted higher theoretical scaling (${comp.overallLossTeamPct}% vs ${comp.overallWinTeamPct}%).`
          : `Both drafts were closely balanced (${comp.overallWinTeamPct}% vs ${comp.overallLossTeamPct}%).`,
    phases: comp.phases.map((ph) => {
      const m = phaseLabel[ph.phaseKey];
      return {
        ...ph,
        phaseLabel: m.label,
        timeRangeLabel: m.range,
        summaryReason:
          ph.advantageSide === 'win'
            ? `Winning draft favored in ${m.label} (${ph.winTeamPct}% vs ${ph.lossTeamPct}%)`
            : ph.advantageSide === 'loss'
              ? `Losing draft favored in ${m.label} (${ph.lossTeamPct}% vs ${ph.winTeamPct}%)`
              : `Even matchup during ${m.label}`,
      };
    }),
    winTeamProfile: localizeTeamProfile(comp.winTeamProfile, 'Winning'),
    lossTeamProfile: localizeTeamProfile(comp.lossTeamProfile, 'Losing'),
  };
}

export function localizeLaneMatchup(
  lane: LaneMatchupSummary | null,
  lang: Language
): LaneMatchupSummary | null {
  if (!lane || lang === 'ja') return lane;
  const laneLabels: Record<number, string> = {
    1: 'Left Lane (Yellow)',
    2: 'Mid-Left Lane',
    3: 'Mid-Left Lane',
    4: 'Mid Lane (Blue)',
    5: 'Mid-Right Lane',
    6: 'Right Lane (Green)',
  };
  const verdictLabels: Record<LaneMatchupSummary['verdict'], string> = {
    win: 'Lane Won',
    even: 'Lane Even',
    loss: 'Lane Behind',
  };
  const snapLabel = lane.snapshotMinuteLabel
    .replace(/(\d+)\s*分時点/g, '$1m')
    .replace(/分/g, 'm');
  return {
    ...lane,
    laneLabel: laneLabels[lane.laneId] || `Lane ${lane.laneId}`,
    snapshotMinuteLabel: snapLabel,
    verdictLabel: verdictLabels[lane.verdict],
    allies: lane.allies.map((r) => ({ ...r, hero: formatHeroNameForLang(r.hero, 'en') })),
    enemies: lane.enemies.map((r) => ({ ...r, hero: formatHeroNameForLang(r.hero, 'en') })),
    summaryText: `${laneLabels[lane.laneId] || `Lane ${lane.laneId}`} at ${snapLabel}: ${lane.soulDiff10m >= 0 ? '+' : ''}${lane.soulDiff10m.toLocaleString()} soul diff (${verdictLabels[lane.verdict]})${lane.firstGuardianFallSec ? ` · 1st Guardian fell at ${formatSecondsMMSS(lane.firstGuardianFallSec)}` : ''}.`,
  };
}

export function localizeMatchTimeline(
  tl: MatchTimelineSummary | null,
  lang: Language
): MatchTimelineSummary | null {
  if (!tl || lang === 'ja') return tl;
  return {
    ...tl,
    maxWinLeadMinute: tl.maxWinLeadMinute.replace('分', 'm'),
    maxLossLeadMinute: tl.maxLossLeadMinute.replace('分', 'm'),
    points: tl.points.map((pt) => ({
      ...pt,
      minuteLabel: pt.minuteLabel.replace('分', 'm'),
    })),
    comebackSummary: `Peak winning-team lead: +${tl.maxWinLeadSouls.toLocaleString()} at ${tl.maxWinLeadMinute.replace('分', 'm')} · Peak losing-team lead: +${tl.maxLossLeadSouls.toLocaleString()} at ${tl.maxLossLeadMinute.replace('分', 'm')}.`,
  };
}
