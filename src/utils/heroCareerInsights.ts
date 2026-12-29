import { getHeroCommunityBenchmark, getHeroRoleProfile } from '../data/heroProfiles';
import type {
  HeroCareerInsightReport,
  HeroCareerMetricComparison,
  HeroCareerRecentForm,
  HeroCommunityBenchmark,
  HeroCombatStyle,
  HeroRoleKey,
  HeroSiegeCapability,
  MatchRecord,
  PlayerHeroCareerStats,
} from '../types/deadlock';
import { getDurationMinutesFloat, resolveHeroName } from './deadlockLogic';

export type InsightLang = 'ja' | 'en';

const ROLE_LABELS_EN: Record<HeroRoleKey, { label: string; short: string }> = {
  gun_carry: { label: 'M1 Carry / Sustained DPS', short: 'M1 Carry' },
  objective_pusher: { label: 'Split Pusher / Siege', short: 'Split Pusher' },
  spirit_burst: { label: 'Spirit Nuker / Carry / Control', short: 'Spirit Nuker / Carry' },
  frontline_bruiser: { label: 'Frontline / Bruiser', short: 'Frontliner' },
  assassin_pick: { label: 'Assassin / Pickmaker', short: 'Assassin' },
  support_initiator: { label: 'Support / Initiator', short: 'Support / Init' },
};

const COMBAT_STYLE_EN: Record<HeroCombatStyle, string> = {
  sustained_dps: 'Sustained DPS',
  burst_setup: 'Burst & Setup',
  frontline_brawl: 'Frontline Brawl',
  pick_skirmish: 'Pick & Skirmish',
  utility_sustain: 'Utility & Sustain',
};

const SIEGE_CAPABILITY_EN: Record<HeroSiegeCapability, string> = {
  high: 'High Siege',
  medium: 'Medium Siege',
  low: 'Low Siege',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function formatHeroNameForLang(hero: string, lang: InsightLang): string {
  if (lang === 'ja') return hero;
  const m = hero.match(/\(([^)]+)\)\s*$/);
  if (m && m[1]) return m[1].trim();
  // Strip any remaining Japanese characters if fallback string had no parentheses
  const ascii = hero.replace(/[\u3040-\u30ff\u4e00-\u9faf]+/g, '').trim();
  return ascii || 'Hero';
}

function formatSignedPct(diffPct: number): string {
  return `${diffPct >= 0 ? '+' : ''}${diffPct}%`;
}

function toneFromDiff(diffPct: number): HeroCareerMetricComparison['tone'] {
  if (diffPct >= 8) return 'good';
  if (diffPct <= -14) return 'bad';
  if (diffPct <= -6) return 'warn';
  return 'neutral';
}

/**
 * Fallback builder that converts loaded/manual matches into PlayerHeroCareerStats rows
 * when no all-time API career dataset is loaded (or when user toggles to "Loaded Matches").
 */
export function buildCareerRowsFromMatches(matches: MatchRecord[]): PlayerHeroCareerStats[] {
  const map = new Map<
    string,
    {
      heroId: number | null;
      games: number;
      wins: number;
      timeSec: number;
      lastPlayedSec: number | null;
      kills: number;
      deaths: number;
      assists: number;
      souls: number;
      playerDmg: number;
      objDmg: number;
      lastHits: number;
      denies: number;
      dmgTaken: number;
      dmgTakenCount: number;
      dmgMitigated: number;
      dmgMitigatedCount: number;
    }
  >();

  for (const m of matches) {
    const hero = resolveHeroName({ heroId: m.heroId, heroName: m.hero });
    const entry = map.get(hero) || {
      heroId: m.heroId ?? null,
      games: 0,
      wins: 0,
      timeSec: 0,
      lastPlayedSec: null,
      kills: 0,
      deaths: 0,
      assists: 0,
      souls: 0,
      playerDmg: 0,
      objDmg: 0,
      lastHits: 0,
      denies: 0,
      dmgTaken: 0,
      dmgTakenCount: 0,
      dmgMitigated: 0,
      dmgMitigatedCount: 0,
    };
    if (!entry.heroId && m.heroId) entry.heroId = m.heroId;
    const durSec = Math.max(60, Math.round(getDurationMinutesFloat(m) * 60));
    entry.games += 1;
    if (m.result === 'Win') entry.wins += 1;
    entry.timeSec += durSec;
    const tsSec = m.timestamp > 0 ? Math.floor(m.timestamp / 1000) : null;
    if (tsSec && (!entry.lastPlayedSec || tsSec > entry.lastPlayedSec)) {
      entry.lastPlayedSec = tsSec;
    }
    entry.kills += m.kills;
    entry.deaths += m.deaths;
    entry.assists += m.assists;
    entry.souls += m.souls;
    entry.playerDmg += m.playerDamage;
    entry.objDmg += m.objectiveDamage;
    entry.lastHits += m.lastHits;
    entry.denies += m.denies;
    if (typeof m.damageTaken === 'number' && m.damageTaken > 0) {
      entry.dmgTaken += m.damageTaken;
      entry.dmgTakenCount += 1;
    }
    if (typeof m.damageMitigated === 'number' && m.damageMitigated > 0) {
      entry.dmgMitigated += m.damageMitigated;
      entry.dmgMitigatedCount += 1;
    }
    map.set(hero, entry);
  }

  return Array.from(map.entries())
    .map(([hero, s]) => {
      const totalMins = Math.max(1, s.timeSec / 60);
      const games = s.games;
      const losses = games - s.wins;
      return {
        heroId: s.heroId,
        hero,
        games,
        wins: s.wins,
        losses,
        winRate: Math.round((s.wins / games) * 100),
        timePlayedSec: s.timeSec,
        avgDurationMin: round1(totalMins / games),
        lastPlayedSec: s.lastPlayedSec,
        kills: s.kills,
        deaths: s.deaths,
        assists: s.assists,
        avgKills: round1(s.kills / games),
        avgDeaths: round1(s.deaths / games),
        avgAssists: round1(s.assists / games),
        avgKda: ((s.kills + s.assists) / Math.max(1, s.deaths)).toFixed(2),
        avgSpm: Math.round(s.souls / totalMins),
        avgObj: Math.round(s.objDmg / games),
        heroDmgPerMin: Math.round(s.playerDmg / totalMins),
        objDmgPerMin: Math.round(s.objDmg / totalMins),
        lhPerMin: round2(s.lastHits / totalMins),
        deniesPerMatch: round1(s.denies / games),
        deniesPer10: round1((s.denies / totalMins) * 10),
        deathsPer10: round1((s.deaths / totalMins) * 10),
        kaPer10: round1(((s.kills + s.assists) / totalMins) * 10),
        creepsPerMin: null,
        damagePerSoul: s.souls > 0 ? round2(s.playerDmg / s.souls) : null,
        damageTakenPerMin: s.dmgTakenCount > 0 ? Math.round(s.dmgTaken / totalMins) : null,
        damageMitigatedPerMin: s.dmgMitigatedCount > 0 ? Math.round(s.dmgMitigated / totalMins) : null,
        accuracyPct: null,
        critShotRatePct: null,
        mvpRank1: 0,
        mvpTop3: 0,
        mvpRatedMatches: 0,
        source: 'loaded' as const,
      };
    })
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate || b.avgSpm - a.avgSpm);
}

function matchesHeroRecord(m: MatchRecord, row: PlayerHeroCareerStats): boolean {
  if (row.heroId && m.heroId && row.heroId === m.heroId) return true;
  return resolveHeroName({ heroId: m.heroId, heroName: m.hero }) === row.hero;
}

function buildRecentForm(
  row: PlayerHeroCareerStats,
  recentMatches: MatchRecord[],
  lang: InsightLang
): HeroCareerRecentForm | null {
  const heroMatches = recentMatches.filter((m) => matchesHeroRecord(m, row));
  // Only show career vs recent comparison when career has strictly more games than loaded subset
  if (heroMatches.length === 0 || row.games <= heroMatches.length) return null;

  const recentGames = heroMatches.length;
  const recentWins = heroMatches.filter((m) => m.result === 'Win').length;
  const recentWinRate = Math.round((recentWins / recentGames) * 100);
  const winRateDeltaPct = recentWinRate - row.winRate;

  let totalMins = 0;
  let totalSouls = 0;
  let k = 0;
  let d = 0;
  let a = 0;
  for (const m of heroMatches) {
    totalMins += getDurationMinutesFloat(m);
    totalSouls += m.souls;
    k += m.kills;
    d += m.deaths;
    a += m.assists;
  }
  const recentAvgSpm = Math.round(totalSouls / Math.max(1, totalMins));
  const spmDelta = recentAvgSpm - row.avgSpm;
  const recentAvgKda = ((k + a) / Math.max(1, d)).toFixed(2);

  let trend: HeroCareerRecentForm['trend'] = 'steady';
  if (winRateDeltaPct >= 8 || spmDelta >= 60) {
    trend = 'rising';
  } else if (winRateDeltaPct <= -10 || spmDelta <= -70) {
    trend = 'cooling';
  }

  const spmDeltaText = `${spmDelta >= 0 ? '+' : ''}${spmDelta}`;
  const wrDeltaText = `${winRateDeltaPct >= 0 ? '+' : ''}${winRateDeltaPct}pt`;

  const summary =
    lang === 'ja'
      ? trend === 'rising'
        ? `直近${recentGames}戦は勝率${recentWinRate}% (${wrDeltaText})・Souls/分 ${recentAvgSpm.toLocaleString()} (${spmDeltaText}) と通算平均を上回る好調ペースです。`
        : trend === 'cooling'
          ? `直近${recentGames}戦は勝率${recentWinRate}% (${wrDeltaText})・Souls/分 ${recentAvgSpm.toLocaleString()} (${spmDeltaText}) と通算よりやや落ち込み気味です。`
          : `直近${recentGames}戦は勝率${recentWinRate}%・Souls/分 ${recentAvgSpm.toLocaleString()} と通算ペース通り安定しています。`
      : trend === 'rising'
        ? `Last ${recentGames} loaded game(s): ${recentWinRate}% WR (${wrDeltaText}) and ${recentAvgSpm.toLocaleString()} Souls/m (${spmDeltaText}) — trending above your career baseline.`
        : trend === 'cooling'
          ? `Last ${recentGames} loaded game(s): ${recentWinRate}% WR (${wrDeltaText}) and ${recentAvgSpm.toLocaleString()} Souls/m (${spmDeltaText}) — slightly below your career average.`
          : `Last ${recentGames} loaded game(s): ${recentWinRate}% WR and ${recentAvgSpm.toLocaleString()} Souls/m — tracking steadily with your career baseline.`;

  return {
    recentGames,
    recentWins,
    recentWinRate,
    winRateDeltaPct,
    recentAvgSpm,
    spmDelta,
    recentAvgKda,
    trend,
    summary,
  };
}

export function analyzeHeroCareer(params: {
  row: PlayerHeroCareerStats;
  heroStatsMap?: Record<number, HeroCommunityBenchmark> | null;
  recentMatches?: MatchRecord[];
  lang?: InsightLang;
}): HeroCareerInsightReport {
  const { row, heroStatsMap, recentMatches = [], lang = 'ja' } = params;
  const isEn = lang === 'en';
  const heroName = formatHeroNameForLang(row.hero, lang);

  const roleProfile = getHeroRoleProfile(row.heroId, row.hero);
  const bm = getHeroCommunityBenchmark(row.heroId, row.hero, heroStatsMap, roleProfile.role);

  const roleLabel = isEn ? ROLE_LABELS_EN[roleProfile.role].label : roleProfile.roleLabel;
  const roleShortLabel = isEn ? ROLE_LABELS_EN[roleProfile.role].short : roleProfile.roleShortLabel;
  const combatStyleLabel = isEn ? COMBAT_STYLE_EN[roleProfile.combatStyle] : roleProfile.combatStyleLabel;
  const siegeCapabilityLabel = isEn ? SIEGE_CAPABILITY_EN[roleProfile.siegeCapability] : roleProfile.siegeCapabilityLabel;

  // Confidence / mastery tier based on total matches played on this hero
  const confidenceTier: HeroCareerInsightReport['confidenceTier'] =
    row.games >= 20 ? 'high' : row.games >= 7 ? 'medium' : 'low';
  const confidenceLabel = isEn
    ? confidenceTier === 'high'
      ? `Core Hero · High Confidence (${row.games} games)`
      : confidenceTier === 'medium'
        ? `Developing · Medium Sample (${row.games} games)`
        : `Small Sample · Early Reference (${row.games} games)`
    : confidenceTier === 'high'
      ? `主力ヒーロー・高信頼 (${row.games}戦)`
      : confidenceTier === 'medium'
        ? `定着期・中サンプル (${row.games}戦)`
        : `データ少なめ・参考傾向 (${row.games}戦)`;

  // 6-axis comparison vs community benchmark for this hero
  const spmDiff = Math.round(((row.avgSpm - bm.spmBenchmark) / Math.max(1, bm.spmBenchmark)) * 100);
  // Lower deaths per 10m is better -> invert sign
  const survivalDiff = Math.round(((bm.dpm10Benchmark - row.deathsPer10) / Math.max(0.25, bm.dpm10Benchmark)) * 100);
  const heroDmgDiff = Math.round(((row.heroDmgPerMin - bm.heroDmgPerMinBenchmark) / Math.max(1, bm.heroDmgPerMinBenchmark)) * 100);
  const objDmgDiff = Math.round(((row.objDmgPerMin - bm.objDmgPerMinBenchmark) / Math.max(1, bm.objDmgPerMinBenchmark)) * 100);
  const lhDiff = Math.round(((row.lhPerMin - bm.lhPerMinBenchmark) / Math.max(0.2, bm.lhPerMinBenchmark)) * 100);
  const kaDiff = Math.round(((row.kaPer10 - bm.kaPer10Benchmark) / Math.max(0.2, bm.kaPer10Benchmark)) * 100);

  const metrics: HeroCareerMetricComparison[] = [
    {
      key: 'spm',
      label: isEn ? 'Souls / min' : 'ソウル効率 (Souls/分)',
      playerValueText: row.avgSpm.toLocaleString(),
      benchmarkValueText: Math.round(bm.spmBenchmark).toLocaleString(),
      diffPct: spmDiff,
      scorePct: clamp(Math.round(50 + spmDiff * 1.3), 8, 98),
      tone: toneFromDiff(spmDiff),
    },
    {
      key: 'survival',
      label: isEn ? 'Survivability (Deaths / 10m)' : '生存力 (デス/10分)',
      playerValueText: `${row.deathsPer10.toFixed(2)}`,
      benchmarkValueText: `${bm.dpm10Benchmark.toFixed(2)}`,
      diffPct: survivalDiff,
      scorePct: clamp(Math.round(50 + survivalDiff * 1.0), 8, 98),
      tone: toneFromDiff(survivalDiff),
    },
    {
      key: 'heroDmg',
      label: isEn ? 'Hero Damage / min' : '対ヒーロー火力 (/分)',
      playerValueText: row.heroDmgPerMin.toLocaleString(),
      benchmarkValueText: Math.round(bm.heroDmgPerMinBenchmark).toLocaleString(),
      diffPct: heroDmgDiff,
      scorePct: clamp(Math.round(50 + heroDmgDiff * 1.0), 8, 98),
      tone: toneFromDiff(heroDmgDiff),
    },
    {
      key: 'objDmg',
      label: isEn ? 'Objective Damage / min' : 'オブジェクト圧力 (/分)',
      playerValueText: row.objDmgPerMin.toLocaleString(),
      benchmarkValueText: Math.round(bm.objDmgPerMinBenchmark).toLocaleString(),
      diffPct: objDmgDiff,
      scorePct: clamp(Math.round(50 + objDmgDiff * 0.85), 8, 98),
      tone: toneFromDiff(objDmgDiff),
    },
    {
      key: 'farmLh',
      label: isEn ? 'Last Hits / min' : 'CS精度 (LH/分)',
      playerValueText: `${row.lhPerMin.toFixed(2)}`,
      benchmarkValueText: `${bm.lhPerMinBenchmark.toFixed(2)}`,
      diffPct: lhDiff,
      scorePct: clamp(Math.round(50 + lhDiff * 1.0), 8, 98),
      tone: toneFromDiff(lhDiff),
    },
    {
      key: 'combatKa',
      label: isEn ? 'Fight Involvement (K+A / 10m)' : '戦闘関与 (K+A/10分)',
      playerValueText: `${row.kaPer10.toFixed(1)}`,
      benchmarkValueText: `${bm.kaPer10Benchmark.toFixed(1)}`,
      diffPct: kaDiff,
      scorePct: clamp(Math.round(50 + kaDiff * 1.0), 8, 98),
      tone: toneFromDiff(kaDiff),
    },
  ];

  const winRateBenchmarkPct = Math.round(bm.winRatePct);
  const winRateDiffPct = row.winRate - winRateBenchmarkPct;

  // Classify playstyle tendency
  let playstyleTitle: string;
  let playstyleSummary: string;
  if (survivalDiff <= -12 && (heroDmgDiff >= 6 || kaDiff >= 6)) {
    playstyleTitle = isEn ? 'High-Risk Aggressive Skirmisher' : 'ハイリスク・積極交戦型';
    playstyleSummary = isEn
      ? `You output strong combat pressure on ${heroName}, but elevated deaths (${row.deathsPer10.toFixed(2)}/10m vs ${bm.dpm10Benchmark.toFixed(2)} avg) frequently hand comeback souls back to opponents.`
      : `${heroName}で高い戦闘圧力を出せている一方、デス数（${row.deathsPer10.toFixed(2)}/10分・平均${bm.dpm10Benchmark.toFixed(2)}）が嵩み、稼いだリードを敵に渡しやすい傾向があります。`;
  } else if (objDmgDiff >= 14 && spmDiff >= -4) {
    playstyleTitle = isEn ? 'Objective-Driven Macro Pusher' : 'オブジェクト主導・マクロ圧力型';
    playstyleSummary = isEn
      ? `You excel at converting map openings into Guardian/Walker damage (${row.objDmgPerMin}/m, ${formatSignedPct(objDmgDiff)} vs avg), accelerating team Flex slot unlocks.`
      : `オブジェクト破壊圧力（${row.objDmgPerMin}/分・平均比${formatSignedPct(objDmgDiff)}）が高く、Flex枠解放とマップ主導権で勝利を引き寄せるスタイルです。`;
  } else if (spmDiff >= 7 && heroDmgDiff >= 6 && survivalDiff >= -4) {
    playstyleTitle = isEn ? 'High-Efficiency Carry' : '高効率ファーム＆キャリー型';
    playstyleSummary = isEn
      ? `Strong economy (${row.avgSpm.toLocaleString()} Souls/m, ${formatSignedPct(spmDiff)}) translates directly into hero damage (${row.heroDmgPerMin}/m) while keeping deaths under control.`
      : `高いソウル効率（${row.avgSpm.toLocaleString()}/分・平均比${formatSignedPct(spmDiff)}）をそのまま対人火力（${row.heroDmgPerMin}/分）へ還元できている理想的なキャリー傾向です。`;
  } else if (survivalDiff >= 10 && kaDiff >= 4) {
    playstyleTitle = isEn ? 'Disciplined Teamfight Anchor' : '堅実・高生存チーム貢献型';
    playstyleSummary = isEn
      ? `Low death rate (${row.deathsPer10.toFixed(2)}/10m) combined with reliable fight participation (${row.kaPer10.toFixed(1)} K+A/10m) makes you a steady anchor for teamfights.`
      : `デスを抑えつつ（${row.deathsPer10.toFixed(2)}/10分）戦闘関与（${row.kaPer10.toFixed(1)} K+A/10分）を維持できる、崩れにくい安定型の立ち回りです。`;
  } else if (lhDiff >= 8 && spmDiff >= 4) {
    playstyleTitle = isEn ? 'Farm-First Scaling Style' : 'ファーム重視・スケーリング型';
    playstyleSummary = isEn
      ? `Consistent creep farming (${row.lhPerMin.toFixed(2)} LH/m, ${formatSignedPct(lhDiff)}) builds reliable item leads; converting that soul edge into mid-game fights & structures is key.`
      : `丁寧なLH回収（${row.lhPerMin.toFixed(2)}/分・平均比${formatSignedPct(lhDiff)}）で堅実に装備を揃える傾向です。中盤以降に装備差をオブジェクトや集団戦へ変換するとさらに勝率が伸びます。`;
  } else if (survivalDiff <= -14) {
    playstyleTitle = isEn ? 'Overextended Frontline Risk' : '前出過多・デス先行傾向';
    playstyleSummary = isEn
      ? `Deaths per 10m (${row.deathsPer10.toFixed(2)}) are noticeably higher than the ${heroName} baseline (${bm.dpm10Benchmark.toFixed(2)}). Tightening positioning and disengage timing offers the fastest win-rate gain.`
      : `10分あたりデス数（${row.deathsPer10.toFixed(2)}）が${heroName}平均（${bm.dpm10Benchmark.toFixed(2)}）より高止まりしています。無理な前出と孤立を減らすだけで勝率が大きく改善しやすい状態です。`;
  } else if (heroDmgDiff <= -12 && objDmgDiff <= -12) {
    playstyleTitle = isEn ? 'Passive / Low-Tempo Tendency' : '慎重・テンポ不足傾向';
    playstyleSummary = isEn
      ? `Both hero damage (${formatSignedPct(heroDmgDiff)}) and objective damage (${formatSignedPct(objDmgDiff)}) trail the ${heroName} average. Look for clearer power-spike windows to press advantages.`
      : `対人火力（${formatSignedPct(heroDmgDiff)}）・オブジェクト圧力（${formatSignedPct(objDmgDiff)}）ともに平均を下回っており、パワースパイク時の仕掛けが控えめな傾向があります。`;
  } else {
    playstyleTitle = isEn ? `Balanced ${roleShortLabel}` : `バランス型（${roleShortLabel}）`;
    playstyleSummary = isEn
      ? `Your career numbers on ${heroName} track closely to the hero benchmark across economy, combat, and survival. Polishing one signature edge will push win rate further.`
      : `${heroName}の各指標が同ヒーロー平均に近いバランス型の傾向です。強みの1軸をさらに伸ばしつつ、最も低い1〜2項目を底上げすると勝率が一段上がります。`;
  }

  // Strengths (up to 3)
  const strengths: string[] = [];
  if (winRateDiffPct >= 3 && row.games >= 5) {
    strengths.push(
      isEn
        ? `Win rate ${row.winRate}% (${row.wins}W-${row.losses}L) outperforms the ${heroName} average (${winRateBenchmarkPct}%) by +${winRateDiffPct}pt.`
        : `通算勝率 ${row.winRate}%（${row.wins}勝${row.losses}敗）は同ヒーロー平均（${winRateBenchmarkPct}%）を +${winRateDiffPct}pt 上回っています。`
    );
  }

  const sortedBestMetrics = [...metrics].sort((a, b) => b.diffPct - a.diffPct);
  for (const m of sortedBestMetrics) {
    if (strengths.length >= 3) break;
    if (m.diffPct < 6) continue;
    if (m.key === 'spm') {
      strengths.push(
        isEn
          ? `Strong soul economy at ${row.avgSpm.toLocaleString()} Souls/m (${formatSignedPct(m.diffPct)} vs ${m.benchmarkValueText} avg), hitting item spikes earlier.`
          : `Souls/分 ${row.avgSpm.toLocaleString()}（平均比 ${formatSignedPct(m.diffPct)}）と資金効率が優秀で、装備のパワースパイクに先行できています。`
      );
    } else if (m.key === 'survival') {
      strengths.push(
        isEn
          ? `Disciplined positioning with ${row.deathsPer10.toFixed(2)} deaths/10m (${formatSignedPct(m.diffPct)} fewer deaths than ${m.benchmarkValueText} avg).`
          : `デス数 ${row.deathsPer10.toFixed(2)}/10分（平均 ${m.benchmarkValueText} より被撃破を抑えた ${formatSignedPct(m.diffPct)}）と生存管理が安定しています。`
      );
    } else if (m.key === 'heroDmg') {
      strengths.push(
        isEn
          ? `High hero damage pressure at ${row.heroDmgPerMin.toLocaleString()}/m (${formatSignedPct(m.diffPct)} vs avg${row.damagePerSoul ? `, ${row.damagePerSoul.toFixed(2)} dmg/soul` : ''}).`
          : `対ヒーロー火力 ${row.heroDmgPerMin.toLocaleString()}/分（平均比 ${formatSignedPct(m.diffPct)}${row.damagePerSoul ? `・${row.damagePerSoul.toFixed(2)} Dmg/Soul` : ''}）で集団戦の存在感が高いです。`
      );
    } else if (m.key === 'objDmg') {
      strengths.push(
        isEn
          ? `Reliable siege pressure at ${row.objDmgPerMin.toLocaleString()} obj dmg/m (${formatSignedPct(m.diffPct)} vs avg, ${row.avgObj.toLocaleString()}/game).`
          : `オブジェクト火力 ${row.objDmgPerMin.toLocaleString()}/分（平均比 ${formatSignedPct(m.diffPct)}・平均 ${row.avgObj.toLocaleString()}/試合）でWalker破壊に貢献できています。`
      );
    } else if (m.key === 'farmLh') {
      strengths.push(
        isEn
          ? `Clean wave farming at ${row.lhPerMin.toFixed(2)} LH/m (${formatSignedPct(m.diffPct)} vs avg${row.deniesPerMatch >= 5 ? `, ${row.deniesPerMatch.toFixed(1)} denies/game` : ''}).`
          : `LH/分 ${row.lhPerMin.toFixed(2)}（平均比 ${formatSignedPct(m.diffPct)}${row.deniesPerMatch >= 5 ? `・Deny ${row.deniesPerMatch.toFixed(1)}/試合` : ''}）とレーン・ウェーブ処理が丁寧です。`
      );
    } else if (m.key === 'combatKa') {
      strengths.push(
        isEn
          ? `Active fight participation at ${row.kaPer10.toFixed(1)} K+A/10m (${formatSignedPct(m.diffPct)} vs avg, ${row.avgKda} career KDA).`
          : `戦闘関与 ${row.kaPer10.toFixed(1)} K+A/10分（平均比 ${formatSignedPct(m.diffPct)}・通算KDA ${row.avgKda}）でキル・アシストに安定して絡めています。`
      );
    }
  }

  if (strengths.length < 3 && row.mvpRatedMatches >= 5) {
    const top3Rate = Math.round((row.mvpTop3 / row.mvpRatedMatches) * 100);
    if (top3Rate >= 35) {
      strengths.push(
        isEn
          ? `Awarded Top-3 MVP rank in ${top3Rate}% of rated games (${row.mvpTop3}/${row.mvpRatedMatches}, ${row.mvpRank1}× #1 MVP).`
          : `MVP評価対象試合の ${top3Rate}%（${row.mvpTop3}/${row.mvpRatedMatches}戦、MVP1位 ${row.mvpRank1}回）で上位評価を獲得しています。`
      );
    }
  }
  if (strengths.length < 3 && row.accuracyPct !== null && row.accuracyPct >= 56) {
    strengths.push(
      isEn
        ? `Strong weapon accuracy at ${row.accuracyPct.toFixed(1)}%${row.critShotRatePct ? ` (${row.critShotRatePct.toFixed(1)}% headshot/crit rate)` : ''}.`
        : `射撃精度 ${row.accuracyPct.toFixed(1)}%${row.critShotRatePct ? `（クリティカル率 ${row.critShotRatePct.toFixed(1)}%）` : ''}とエイム精度が武器になっています。`
    );
  }
  if (strengths.length === 0) {
    const topM = sortedBestMetrics[0];
    strengths.push(
      isEn
        ? `Most stable stat relative to benchmark is ${topM.label} (${topM.playerValueText} vs ${topM.benchmarkValueText} avg, ${formatSignedPct(topM.diffPct)}).`
        : `最も平均に近い強み候補は「${topM.label}」（${topM.playerValueText} / 平均 ${topM.benchmarkValueText}・${formatSignedPct(topM.diffPct)}）です。`
    );
  }

  // Weaknesses (role-weighted, up to 3)
  const roleWeight = (key: HeroCareerMetricComparison['key']): number => {
    if (roleProfile.role === 'support_initiator') {
      if (key === 'objDmg') return 0.45;
      if (key === 'heroDmg') return 0.7;
      if (key === 'survival' || key === 'combatKa') return 1.3;
    } else if (roleProfile.role === 'objective_pusher') {
      if (key === 'objDmg' || key === 'spm') return 1.3;
    } else if (roleProfile.role === 'gun_carry') {
      if (key === 'spm' || key === 'heroDmg' || key === 'farmLh') return 1.25;
    } else if (roleProfile.role === 'frontline_bruiser') {
      if (key === 'survival' || key === 'combatKa') return 1.2;
      if (key === 'farmLh') return 0.85;
    } else if (roleProfile.role === 'assassin_pick') {
      if (key === 'survival' || key === 'combatKa' || key === 'heroDmg') return 1.2;
      if (key === 'objDmg') return 0.65;
    } else if (roleProfile.role === 'spirit_burst') {
      if (key === 'heroDmg' || key === 'combatKa') return 1.2;
      if (key === 'objDmg') return 0.7;
    }
    return 1.0;
  };

  const weightedWeakMetrics = [...metrics]
    .filter((m) => m.diffPct <= -5)
    .sort((a, b) => a.diffPct * roleWeight(a.key) - b.diffPct * roleWeight(b.key));

  const weaknesses: string[] = [];
  const weakKeys: HeroCareerMetricComparison['key'][] = [];

  for (const m of weightedWeakMetrics) {
    if (weaknesses.length >= 3) break;
    weakKeys.push(m.key);
    if (m.key === 'survival') {
      weaknesses.push(
        isEn
          ? `Deaths/10m (${row.deathsPer10.toFixed(2)}) exceed the ${heroName} average (${m.benchmarkValueText}) — averaging ${row.avgDeaths.toFixed(1)} deaths/game.`
          : `デス/10分 ${row.deathsPer10.toFixed(2)}（平均 ${m.benchmarkValueText}・1試合平均 ${row.avgDeaths.toFixed(1)}デス）が勝ち筋を削る最大要因になっています。`
      );
    } else if (m.key === 'spm') {
      weaknesses.push(
        isEn
          ? `Souls/min (${row.avgSpm.toLocaleString()}) lags behind the ${heroName} average (${m.benchmarkValueText}, ${formatSignedPct(m.diffPct)}), delaying core item timings.`
          : `Souls/分 ${row.avgSpm.toLocaleString()}（平均 ${m.benchmarkValueText}・${formatSignedPct(m.diffPct)}）と資金ペースが遅れ、主要アイテム完成が後手になりがちです。`
      );
    } else if (m.key === 'objDmg') {
      weaknesses.push(
        isEn
          ? `Objective damage (${row.objDmgPerMin.toLocaleString()}/m) is ${formatSignedPct(m.diffPct)} vs average (${m.benchmarkValueText}/m), slowing Guardian/Walker snowball.`
          : `オブジェクト火力 ${row.objDmgPerMin.toLocaleString()}/分（平均比 ${formatSignedPct(m.diffPct)}）が控えめで、キル後のWalker削り・Flex枠解放に繋がりにくいです。`
      );
    } else if (m.key === 'heroDmg') {
      weaknesses.push(
        isEn
          ? `Hero damage (${row.heroDmgPerMin.toLocaleString()}/m) trails average (${m.benchmarkValueText}/m, ${formatSignedPct(m.diffPct)}), limiting teamfight pressure.`
          : `対ヒーロー火力 ${row.heroDmgPerMin.toLocaleString()}/分（平均 ${m.benchmarkValueText}/分・${formatSignedPct(m.diffPct)}）が伸び悩み、集団戦の決定力が不足しがちです。`
      );
    } else if (m.key === 'farmLh') {
      weaknesses.push(
        isEn
          ? `Last hits/min (${row.lhPerMin.toFixed(2)}) sits below average (${m.benchmarkValueText}, ${formatSignedPct(m.diffPct)}), leaking lane & side-wave souls.`
          : `LH/分 ${row.lhPerMin.toFixed(2)}（平均 ${m.benchmarkValueText}・${formatSignedPct(m.diffPct)}）が低めで、レーン戦や中盤ウェーブの取りこぼしがあります。`
      );
    } else if (m.key === 'combatKa') {
      weaknesses.push(
        isEn
          ? `Fight involvement (${row.kaPer10.toFixed(1)} K+A/10m) trails average (${m.benchmarkValueText}, ${formatSignedPct(m.diffPct)}), leaving teammates outnumbered in skirmishes.`
          : `戦闘関与 ${row.kaPer10.toFixed(1)} K+A/10分（平均 ${m.benchmarkValueText}・${formatSignedPct(m.diffPct)}）が低く、味方の小規模戦・集団戦への合流が遅れがちです。`
      );
    }
  }

  if (weaknesses.length < 3 && row.deniesPerMatch < 3.5 && row.games >= 3) {
    weaknesses.push(
      isEn
        ? `Low lane denies (${row.deniesPerMatch.toFixed(1)}/game) — enemies keep nearly full soul orbs during laning.`
        : `Deny数が平均 ${row.deniesPerMatch.toFixed(1)}/試合と少なく、序盤レーンで相手にソウルを全額渡しやすい傾向があります。`
    );
  }
  if (
    weaknesses.length < 3 &&
    row.accuracyPct !== null &&
    row.accuracyPct < 46 &&
    (roleProfile.role === 'gun_carry' || roleProfile.role === 'objective_pusher')
  ) {
    weaknesses.push(
      isEn
        ? `Weapon accuracy (${row.accuracyPct.toFixed(1)}%) has room to climb for a gun-reliant role.`
        : `射撃精度が ${row.accuracyPct.toFixed(1)}% と銃依存ロールとしては伸びしろが大きく、削り切りの安定感に影響しています。`
    );
  }
  if (weaknesses.length === 0) {
    const lowest = [...metrics].sort((a, b) => a.diffPct - b.diffPct)[0];
    weaknesses.push(
      isEn
        ? `No major statistical bottleneck — your smallest edge is ${lowest.label} (${formatSignedPct(lowest.diffPct)} vs avg), making it the cleanest next upgrade target.`
        : `大きな弱点は見当たりません。あえて挙げると「${lowest.label}」（平均比 ${formatSignedPct(lowest.diffPct)}）が最も伸びしろのある項目です。`
    );
  }

  // Actionable Advice (up to 3, prioritized by bottlenecks + role)
  const adviceList: { title: string; detail: string }[] = [];
  const pushAdvice = (title: string, detail: string) => {
    if (adviceList.length < 3 && !adviceList.some((x) => x.title === title)) {
      adviceList.push({ title, detail });
    }
  };

  for (const key of weakKeys) {
    if (key === 'survival') {
      pushAdvice(
        isEn ? 'Cut isolated mid-game deaths' : '中盤以降の孤立デスを最優先で減らす',
        isEn
          ? `Before pushing past river on ${heroName}, verify at least 3 enemies on the minimap. Buying 1 defensive Vitality item (barrier/resist or mobility) around 15–20m prevents giving away shutdown streaks.`
          : `${heroName}で川を越えて押す前にミニマップで敵3人以上の位置を確認し、15〜20分帯にVitality防御枠または離脱アイテムを1枠確保して連続デスを防ぎましょう。`
      );
    } else if (key === 'objDmg') {
      pushAdvice(
        isEn ? 'Convert kills into Walker damage' : 'キル後に即Walker削りへ変換する',
        isEn
          ? `After winning a skirmish or forcing enemies back, push the nearest wave straight into the enemy Walker instead of retreating to jungle camps. Unlocking Flex slots early compounds ${heroName}'s scaling.`
          : `小規模戦に勝った直後や敵がリコールした隙に、中立キャンプへ戻らず最寄りウェーブを押し込んでWalkerを削りましょう。Flex枠の早期解放がそのまま勝率に直結します。`
      );
    } else if (key === 'spm') {
      pushAdvice(
        isEn ? 'Tighten wave-to-camp farm rhythm' : 'ウェーブ処理→中立キャンプの循環を固定化',
        isEn
          ? `Prioritize lane waves first (highest soul density), then clear nearby Tier-1/2 camps and breakable crates during wave downtime rather than waiting idly for fights.`
          : `ソウル効率が最も高いレーンウェーブを優先回収し、次のウェーブまでの待ち時間だけ近場の中立キャンプ・木箱を回収する循環を作るとSouls/分が+100前後安定します。`
      );
    } else if (key === 'heroDmg') {
      pushAdvice(
        isEn ? 'Play around 4.8k & T3 item spikes' : '4.8k投資＆Tier3完成のタイミングで仕掛ける',
        isEn
          ? `Avoid half-committing before key upgrades. Once you hit a major ${roleShortLabel} spike on ${heroName}, force fights around Walkers or Mid Boss where your damage uptime shines.`
          : `装備が中途半端な状態での小競り合いを減らし、${roleShortLabel}の主要スパイク（4.8kボーナスやTier3完成）直後にWalker前やMidボス周辺で積極的に仕掛けて火力を出し切りましょう。`
      );
    } else if (key === 'farmLh') {
      pushAdvice(
        isEn ? 'Secure early soul orbs & melee LH' : '序盤8分のラストヒット＆メレー回収を徹底',
        isEn
          ? `Use melee finishes on low-HP troopers in lane to prevent enemy denies, and avoid letting side waves crash into your own Guardians uncollected.`
          : `レーン戦では瀕死トルーパーを近接攻撃（メレー）で確殺してDenyを防ぎ、中盤もサイドレーンの大ウェーブが自陣タワーに飲まれる前に回収しましょう。`
      );
    } else if (key === 'combatKa') {
      pushAdvice(
        isEn ? 'Rotate on zipline after shoving waves' : '押し切り後のジップライン寄りを増やす',
        isEn
          ? `Shove your lane past midpoint first so you have a 20–30 second window to rotate via zipline to adjacent skirmishes and objective contests.`
          : `自レーンを押し切った直後の20〜30秒を「寄りタイム」と決め、ジップラインで隣レーンの交戦やWalker防衛に合流すると戦闘関与が自然に伸びます。`
      );
    }
  }

  // Role-specific strategic advice to round out to 3 items
  if (adviceList.length < 3) {
    if (roleProfile.role === 'gun_carry') {
      pushAdvice(
        isEn ? 'Keep DPS uptime from safe angles' : '射線を確保して持続火力の稼働時間を伸ばす',
        isEn
          ? `On ${heroName}, staying alive for the second half of a teamfight matters more than diving for an opening pick. Track enemy CC cooldowns before committing forward.`
          : `${heroName}は集団戦の後半まで生存し続けるほど価値が上がります。開幕で敵のCC（スタン・拘束）が吐かれたのを見てから前に出る意識で与ダメと生存を両立しましょう。`
      );
    } else if (roleProfile.role === 'objective_pusher') {
      pushAdvice(
        isEn ? 'Split pressure on opposite Walker' : '集団戦の逆サイドでWalker圧力をかける',
        isEn
          ? `When enemies group on one side of the map, punish the opposite lane's Walker to force awkward rotations and keep enemy map control stretched.`
          : `敵が別レーンに集結した瞬間に逆サイドのWalkerへ圧力をかけると、敵のローテーションを崩しながら安全にFlex枠を解放できます。`
      );
    } else if (roleProfile.role === 'support_initiator') {
      pushAdvice(
        isEn ? 'Sync engage/save cooldowns with carries' : '味方キャリーの立ち位置に合わせてスキルを切る',
        isEn
          ? `Hold key initiation or peel abilities until your highest-soul ally is in range to follow up; winning one clean teamfight easily converts into Mid Boss or a Walker.`
          : `味方で最もソウルを持つキャリーが追撃できる距離にいるか確認してからイニシエート・救出スキルを使うと、集団戦の勝率とオブジェクト回収効率が跳ね上がります。`
      );
    } else if (roleProfile.role === 'frontline_bruiser') {
      pushAdvice(
        isEn ? 'Layer mitigation before engaging' : '敵の主力ダメージ軸に合わせた耐性を先積み',
        isEn
          ? `Check whether the fed enemy deals Bullet or Spirit damage before 20m and slot the matching armor/barrier early so you can absorb focus without getting caught out.`
          : `20分前に最も育っている敵が銃火力かスピリット火力かを確認し、対応する防具を先に積むことで前線を張りつつデス数を抑えられます。`
      );
    } else if (roleProfile.role === 'assassin_pick') {
      pushAdvice(
        isEn ? 'Hunt isolated farmers before objectives' : 'オブジェクト前の孤立キャリー狩りを狙う',
        isEn
          ? `Rather than front-to-back brawling, flank side lanes 30–45 seconds before Walker pushes or Mid Boss spawns to force a 6v5 advantage.`
          : `正面からの殴り合いより、Walker攻めやMidボス前のタイミングでサイドの孤立ファーマーを落として人数有利（6対5）を作る動きを徹底しましょう。`
      );
    } else {
      pushAdvice(
        isEn ? 'Maximize ability rotation & cooldown uptime' : 'スキル回転と位置取りで中盤の主導権を取る',
        isEn
          ? `Play from high ground or off-angles to land full Spirit combos safely, then immediately transition kills into objective damage.`
          : `高台や横角から安全にスピリットコンボを当て切る位置取りを意識し、敵を削り落とした直後にオブジェクト削りへ繋げましょう。`
      );
    }
  }

  if (adviceList.length < 3 && row.games < 10) {
    pushAdvice(
      isEn ? 'Build a 15+ game baseline' : 'まずは15戦前後の通算データを蓄積する',
      isEn
        ? `At ${row.games} game(s), matchup variance still swings averages heavily. Focus on keeping one core metric (like Deaths/10m or Souls/m) steady across your next 5 matches.`
        : `まだ通算${row.games}戦のため試合ごとのブレが大きい段階です。次の5戦は「デス/10分」か「Souls/分」のどちらか1指標を毎回安定させることを目標にしてみてください。`
    );
  } else if (adviceList.length < 3) {
    pushAdvice(
      isEn ? 'Double down on your signature edge' : '通算の強みを勝ちパターンとして再現する',
      isEn
        ? `Your ${sortedBestMetrics[0].label} (${sortedBestMetrics[0].playerValueText}) is already a proven strength on ${heroName}. Replicate the early-game routine that creates this edge in tough matchups too.`
        : `${heroName}では「${sortedBestMetrics[0].label}」（${sortedBestMetrics[0].playerValueText}）が明確な武器です。勝てている試合の序盤〜15分の動きを再現できるよう意識しましょう。`
    );
  }

  const recentForm = buildRecentForm(row, recentMatches, lang);

  // Build concise AI coaching prompt for this hero's career profile
  const metricSummaryLines = metrics
    .map((m) => `- ${m.label}: ${m.playerValueText} (${isEn ? 'Hero avg' : '同ヒーロー平均'} ${m.benchmarkValueText}, ${formatSignedPct(m.diffPct)})`)
    .join('\n');

  const aiCoachingPrompt = isEn
    ? [
        `You are a high-MMR Deadlock coach. Analyze my all-time career stats on ${heroName} and give concrete coaching.`,
        '',
        `[Hero Career Summary]`,
        `- Hero: ${heroName} (${roleLabel})`,
        `- Career Record: ${row.games} games (${row.wins}W-${row.losses}L, ${row.winRate}% WR vs ${winRateBenchmarkPct}% avg)`,
        `- Avg K/D/A: ${row.avgKills} / ${row.avgDeaths} / ${row.avgAssists} (KDA ${row.avgKda}), Avg Match Duration: ${row.avgDurationMin}m`,
        row.accuracyPct !== null ? `- Accuracy: ${row.accuracyPct}%${row.critShotRatePct !== null ? ` / Crit: ${row.critShotRatePct}%` : ''}` : null,
        `- Denies / Match: ${row.deniesPerMatch}`,
        '',
        `[6-Axis Benchmark Comparison]`,
        metricSummaryLines,
        '',
        `[Detected Playstyle]`,
        `${playstyleTitle}: ${playstyleSummary}`,
        recentForm ? `[Recent Form]\n${recentForm.summary}` : null,
        '',
        `Please provide:`,
        `1. Top 2 habits currently limiting my win rate on ${heroName}`,
        `2. Concrete laning (0-10m) and mid-game (10-25m) adjustments`,
        `3. Recommended core items / defensive counter choices that match my tendencies`,
      ]
        .filter((x): x is string => x !== null)
        .join('\n')
    : [
        `あなたはDeadlockの上級コーチです。以下の「${heroName}」の通算成績データをもとに、プレイスタイルの傾向と勝率を上げる具体的な改善策を教えてください。`,
        '',
        `【通算ヒーロー基本データ】`,
        `- ヒーロー: ${heroName}（${roleLabel}）`,
        `- 通算戦績: ${row.games}試合（${row.wins}勝${row.losses}敗 / 勝率 ${row.winRate}%・同ヒーロー平均 ${winRateBenchmarkPct}%）`,
        `- 平均K/D/A: ${row.avgKills} / ${row.avgDeaths} / ${row.avgAssists}（通算KDA ${row.avgKda}）、平均試合時間 ${row.avgDurationMin}分`,
        row.accuracyPct !== null ? `- 射撃精度: ${row.accuracyPct}%${row.critShotRatePct !== null ? ` / クリティカル率: ${row.critShotRatePct}%` : ''}` : null,
        `- 平均Deny: ${row.deniesPerMatch}/試合`,
        '',
        `【同ヒーロー平均との6軸比較】`,
        metricSummaryLines,
        '',
        `【自動判定された傾向】`,
        `${playstyleTitle}: ${playstyleSummary}`,
        recentForm ? `【直近フォーム比較】\n${recentForm.summary}` : null,
        '',
        `以下を具体的にアドバイスしてください:`,
        `1. ${heroName}で勝率をさらに上げるために最優先で直すべき癖トップ2`,
        `2. 序盤レーン（0〜10分）と中盤マクロ（10〜25分・Walker破壊）の立ち回り修正点`,
        `3. この傾向に合うおすすめコアアイテムや防御アイテムの選び方`,
      ]
        .filter((x): x is string => x !== null)
        .join('\n');

  return {
    heroId: row.heroId,
    hero: row.hero,
    roleKey: roleProfile.role,
    roleLabel,
    roleShortLabel,
    combatStyleLabel,
    siegeCapabilityLabel,
    confidenceTier,
    confidenceLabel,
    playstyleTitle,
    playstyleSummary,
    winRateBenchmarkPct,
    winRateDiffPct,
    metrics,
    strengths,
    weaknesses,
    adviceList,
    recentForm,
    aiCoachingPrompt,
  };
}
