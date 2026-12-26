import type {
  HeroCareerInsightReport,
  MatchEvaluation,
  MatchRecord,
  PlayerHeroCareerStats,
  RosterPlayerAccountability,
} from '../types/deadlock';
import {
  computeRosterAccountabilityBreakdown,
  getDurationMinutesFloat,
} from './deadlockLogic';

export type AwardLang = 'ja' | 'en';
export type AwardTone = 'gold' | 'vitality' | 'spirit' | 'weapon' | 'danger' | 'neutral';
export type AwardScope = 'match' | 'profile' | 'hero';

export const ALL_AWARD_ICON_KEYS = [
  // Match titles (15)
  'tombstone_win',
  'bus_passenger',
  'solo_carry_limit',
  'seventh_enemy',
  'soul_donor',
  'siege_foreman',
  'pacifist_tycoon',
  'glass_cannon',
  'house_on_fire',
  'deny_thief',
  'shadow_mastermind',
  'immortal_wall',
  'patron_guardian',
  'lane_tyrant',
  'kamikaze_demolition',
  // Profile medals (14)
  'one_trick',
  'flex_master',
  'bus_regular',
  'hardship_veteran',
  'immortal_cautious',
  'brawl_maniac',
  'career_veteran',
  'walking_atm',
  'building_allergy',
  'solo_farming_sim',
  'lost_wanderer',
  'grey_screen_regular',
  'reverse_karma',
  'game_maker',
  // Hero medals (13)
  'hero_signature',
  'love_no_wins',
  'secret_weapon',
  'siege_specialist',
  'farm_demon',
  'unsinkable',
  'seal_recommended',
  'walking_bonus_stage',
  'skill_practice_dummy',
  'window_shopper',
  'tourist',
  'cursed_lucky_charm',
  'cursed_ace',
] as const;

export type AwardIconKey = (typeof ALL_AWARD_ICON_KEYS)[number];

export interface AwardBadge {
  id: string;
  scope: AwardScope;
  iconKey: AwardIconKey;
  tone: AwardTone;
  label: string;
  subtitle: string;
  condition: string;
  priority: number;
}

function formatShortHeroName(hero: string, lang: AwardLang): string {
  const trimmed = (hero || '').trim();
  if (!trimmed) return lang === 'en' ? 'Hero' : 'ヒーロー';
  if (lang === 'en') {
    const paren = trimmed.match(/\(([^)]+)\)\s*$/);
    if (paren?.[1]) return paren[1].trim();
    const ascii = trimmed.replace(/[\u3040-\u30ff\u4e00-\u9faf・]+/g, '').trim();
    return ascii || 'Hero';
  }
  const jp = trimmed.replace(/\s*\([^)]*\)\s*$/, '').trim();
  return jp || trimmed;
}

function calcKda(kills: number, deaths: number, assists: number): number {
  return (kills + assists) / Math.max(1, deaths);
}

function getDurationMin(match: MatchRecord): number {
  return Math.max(1, getDurationMinutesFloat(match));
}

function getTeamKey(p: MatchRecord): string {
  return p.result === 'Win' ? 'Win' : 'Loss';
}

export function computeMatchTitles(params: {
  player: MatchRecord;
  roster?: MatchRecord[] | null;
  accountability?: RosterPlayerAccountability | null;
  diag?: MatchEvaluation | null;
  lang: AwardLang;
}): AwardBadge[] {
  const { player, roster, accountability, diag, lang } = params;
  const isEn = lang === 'en';
  const isWin = player.result === 'Win';
  const durMin = getDurationMin(player);

  const hasRoster = Boolean(roster && roster.length >= 2);
  const team = hasRoster
    ? (roster as MatchRecord[]).filter((r) => getTeamKey(r) === getTeamKey(player))
    : [];
  const validTeam = team.length >= 2;

  const kdaRatio = accountability?.kdaRatio ?? diag?.kdaRatio ?? calcKda(player.kills, player.deaths, player.assists);
  const dpm10 = accountability?.dpm10 ?? diag?.dpm10 ?? (player.deaths / durMin) * 10;
  const spm = diag?.spm ?? Math.round(player.souls / durMin);
  const heroDmgPerMin = diag?.heroDmgPerMin ?? Math.round(player.playerDamage / durMin);
  const objDmgPerMin = Math.round(player.objectiveDamage / durMin);
  const totalDmg = Math.max(1, player.playerDamage + player.objectiveDamage);
  const objRatio = diag?.objRatio ?? Math.round((player.objectiveDamage / totalDmg) * 100);

  let dmgSharePct = accountability?.dmgSharePct ?? 0;
  let objSharePct = accountability?.objSharePct ?? 0;
  let deathSharePct = accountability?.deathSharePct ?? 0;
  let kpPct = accountability?.kpPct ?? 0;

  let isMostDeathsOnTeam = false;
  let isTopDmgOnTeam = false;
  let isTopSoulsOnTeam = false;
  let isTopAssistsOnTeam = false;
  let isTopDeniesAll = false;
  let soulsRankOnTeam = 3;
  let teamAvgDeaths = player.deaths;

  if (validTeam) {
    const teamDmgSum = Math.max(1, team.reduce((s, r) => s + r.playerDamage, 0));
    const teamObjSum = Math.max(1, team.reduce((s, r) => s + r.objectiveDamage, 0));
    const teamDeathSum = Math.max(1, team.reduce((s, r) => s + r.deaths, 0));
    const teamKillSum = Math.max(1, team.reduce((s, r) => s + r.kills, 0));

    if (!accountability) {
      dmgSharePct = Math.round((player.playerDamage / teamDmgSum) * 100);
      objSharePct = Math.round((player.objectiveDamage / teamObjSum) * 100);
      deathSharePct = Math.round((player.deaths / teamDeathSum) * 100);
      kpPct = Math.round(((player.kills + player.assists) / teamKillSum) * 100);
    }

    const maxDeaths = Math.max(...team.map((r) => r.deaths));
    const maxDmg = Math.max(...team.map((r) => r.playerDamage));
    const maxSouls = Math.max(...team.map((r) => r.souls));
    const maxAssists = Math.max(...team.map((r) => r.assists));
    const maxDeniesAll = Math.max(...(roster as MatchRecord[]).map((r) => r.denies));

    isMostDeathsOnTeam = player.deaths === maxDeaths && maxDeaths > 0;
    isTopDmgOnTeam = player.playerDamage === maxDmg && maxDmg > 0;
    isTopSoulsOnTeam = player.souls === maxSouls && maxSouls > 0;
    isTopAssistsOnTeam = player.assists === maxAssists && maxAssists > 0;
    isTopDeniesAll = player.denies === maxDeniesAll && maxDeniesAll > 0;

    const sortedSouls = [...team].sort((a, b) => b.souls - a.souls);
    const sIdx = sortedSouls.findIndex(
      (r) => r.id === player.id || (player.accountId && r.accountId === player.accountId)
    );
    soulsRankOnTeam = sIdx >= 0 ? sIdx + 1 : 3;
    teamAvgDeaths = team.reduce((s, r) => s + r.deaths, 0) / team.length;
  }

  const candidates: AwardBadge[] = [];

  // 1. tombstone_win
  if (
    isWin &&
    player.deaths >= 7 &&
    (isMostDeathsOnTeam || deathSharePct >= 26 || dpm10 >= 2.8) &&
    (accountability ? accountability.teamRank >= 4 : kdaRatio < 2.2)
  ) {
    candidates.push({
      id: 'tombstone_win',
      scope: 'match',
      iconKey: 'tombstone_win',
      tone: 'weapon',
      label: isEn ? 'Benchwarmer Win' : '観戦席から勝利',
      subtitle: isEn
        ? 'Watched the squad seal the Patron from the respawn bench. A win is a win!'
        : 'デス画面のベンチから味方のキャリーを特等席で観戦している間に勝利！結果オーライ！',
      condition: isEn
        ? `Win with ${player.deaths} deaths (${validTeam ? `${deathSharePct}% team share` : `${dpm10.toFixed(1)}/10m`})`
        : `勝利かつ${player.deaths}デス（${validTeam ? `チーム占有${deathSharePct}%` : `${dpm10.toFixed(1)}死/10分`}）`,
      priority: 95,
    });
  }

  // 2. bus_passenger
  const isQuietWin = validTeam
    ? dmgSharePct <= 12 && objSharePct <= 12 && kpPct <= 45 && soulsRankOnTeam >= 3
    : heroDmgPerMin < 550 && objDmgPerMin < 140 && player.kills + player.assists <= 8;
  if (
    isWin &&
    player.deaths <= 2 &&
    durMin >= 15 &&
    (player.healing || 0) < 12000 &&
    player.assists < 12 &&
    isQuietWin
  ) {
    candidates.push({
      id: 'bus_passenger',
      scope: 'match',
      iconKey: 'bus_passenger',
      tone: 'spirit',
      label: isEn ? 'Clean Passenger' : '無傷のバス乗り',
      subtitle: isEn
        ? 'Barely took a scratch while cruising smoothly to victory with the squad.'
        : 'ほとんど傷ひとつ負わず、味方の高速バスで快適に勝利へ到着。',
      condition: isEn
        ? validTeam
          ? `Win · ${player.deaths}D · Dmg ${dmgSharePct}% · Obj ${objSharePct}% · KP ${kpPct}%`
          : `Win · ${player.deaths}D · Low combat & objective output`
        : validTeam
          ? `勝利・${player.deaths}デス・与ダメ${dmgSharePct}%・対物${objSharePct}%・KP ${kpPct}%`
          : `勝利・${player.deaths}デス・低火力/低対物で快適到着`,
      priority: 92,
    });
  }

  // 3. solo_carry_limit
  const isSoloLimit = validTeam
    ? Boolean(
        accountability?.teamRank === 1 &&
          accountability.resistanceScore >= 68 &&
          (dmgSharePct >= 24 || objSharePct >= 28) &&
          deathSharePct <= 18 &&
          teamAvgDeaths >= 5.5
      )
    : dpm10 <= 1.5 && spm >= 1050 && player.playerDamage >= 30000;
  if (!isWin && isSoloLimit) {
    candidates.push({
      id: 'solo_carry_limit',
      scope: 'match',
      iconKey: 'solo_carry_limit',
      tone: 'spirit',
      label: isEn ? 'Unstoppable Effort' : '孤軍奮闘・介護限界',
      subtitle: isEn
        ? 'Left everything on the map — top impact on the losing side under heavy pressure.'
        : 'やれることは全部やった。これ以上は物理的に背負いきれない！',
      condition: isEn
        ? validTeam
          ? `Loss #1 · Effort ${accountability?.resistanceScore ?? 0} · Dmg ${dmgSharePct}% / Obj ${objSharePct}%`
          : `Loss · ${dpm10.toFixed(1)}D/10m · ${spm.toLocaleString()} Souls/m`
        : validTeam
          ? `敗北1位・抗戦${accountability?.resistanceScore ?? 0}点・与ダメ${dmgSharePct}%/対物${objSharePct}%`
          : `敗北・${dpm10.toFixed(1)}死/10分・分速${spm.toLocaleString()}`,
      priority: 96,
    });
  }

  // 4. seventh_enemy
  const isSeventhEnemy =
    !isWin &&
    player.deaths >= 9 &&
    (validTeam ? (isMostDeathsOnTeam || deathSharePct >= 25) && !isTopDmgOnTeam && dmgSharePct < 22 : dpm10 >= 3.0 && heroDmgPerMin < 900) &&
    (kdaRatio <= 1.2 || accountability?.roleKey === 'loss_culprit');
  if (isSeventhEnemy) {
    candidates.push({
      id: 'seventh_enemy',
      scope: 'match',
      iconKey: 'seventh_enemy',
      tone: 'danger',
      label: isEn ? 'Rough Outing' : '敵チーム第7の選手',
      subtitle: isEn
        ? 'Caught in relentless focus fire all match — a rough game to bounce back from.'
        : '敵チームに惜しみなくソウルを献上。向こうのMVPに感謝されているはず。',
      condition: isEn
        ? `Loss · ${player.deaths} deaths (${kdaRatio.toFixed(2)} KDA${validTeam ? `, ${deathSharePct}% share` : ''})`
        : `敗北・${player.deaths}デス（KDA ${kdaRatio.toFixed(2)}${validTeam ? `・デス占有${deathSharePct}%` : ''}）`,
      priority: 94,
    });
  }

  // 5. soul_donor
  if (
    !isWin &&
    !isSeventhEnemy &&
    player.deaths >= 7 &&
    (deathSharePct >= 22 || dpm10 >= 2.7) &&
    (validTeam ? soulsRankOnTeam >= 5 && !isTopDmgOnTeam && dmgSharePct < 20 : spm < 800 && heroDmgPerMin < 850)
  ) {
    candidates.push({
      id: 'soul_donor',
      scope: 'match',
      iconKey: 'soul_donor',
      tone: 'danger',
      label: isEn ? 'Heavy Focus Target' : 'ソウル配給係',
      subtitle: isEn
        ? 'Repeated pickoffs made it tough to keep pace with enemy soul scaling.'
        : '序盤から何度もキャッチされ、気づけば敵キャリーのスポンサーに。',
      condition: isEn
        ? `Loss · ${player.deaths}D (${dpm10.toFixed(1)}/10m) · ${spm.toLocaleString()} Souls/m`
        : `敗北・${player.deaths}デス（${dpm10.toFixed(1)}死/10分）・分速${spm.toLocaleString()}`,
      priority: 84,
    });
  }

  // 6. siege_foreman
  if (
    (validTeam && objSharePct >= 34 && player.objectiveDamage >= 9000) ||
    (!validTeam && player.objectiveDamage >= 14000 && objRatio >= 32)
  ) {
    candidates.push({
      id: 'siege_foreman',
      scope: 'match',
      iconKey: 'siege_foreman',
      tone: 'weapon',
      label: isEn ? 'Siege Specialist' : '工事現場の親方',
      subtitle: isEn
        ? 'Prioritized structures over skirmishes, shredding Guardians and Walkers for map control.'
        : 'キルより建築解体。戦場ではなく現場で黙々とWalkerを更地にした職人。',
      condition: isEn
        ? validTeam
          ? `${player.objectiveDamage.toLocaleString()} Obj Dmg (${objSharePct}% team share)`
          : `${player.objectiveDamage.toLocaleString()} Obj Dmg (${objRatio}% of total dmg)`
        : validTeam
          ? `対物${player.objectiveDamage.toLocaleString()}（チーム占有${objSharePct}%）`
          : `対物${player.objectiveDamage.toLocaleString()}（総火力比${objRatio}%）`,
      priority: 90,
    });
  }

  // 7. lane_tyrant
  if (
    isWin &&
    (accountability?.roleKey === 'win_mvp' || (!validTeam && kdaRatio >= 5.0 && spm >= 1050)) &&
    (isTopDmgOnTeam || isTopSoulsOnTeam || !validTeam) &&
    player.deaths <= 4
  ) {
    candidates.push({
      id: 'lane_tyrant',
      scope: 'match',
      iconKey: 'lane_tyrant',
      tone: 'gold',
      label: isEn ? 'Match Dominator' : '試合の支配者',
      subtitle: isEn
        ? 'Commanded economy and combat from start to finish with clinical execution.'
        : 'ソウルも火力も盤面もすべて掌握。相手からすれば災害レベルの存在感。',
      condition: isEn
        ? `Win MVP · ${player.kills}/${player.deaths}/${player.assists} · ${spm.toLocaleString()} Souls/m`
        : `勝利MVP・${player.kills}/${player.deaths}/${player.assists}・分速${spm.toLocaleString()}`,
      priority: 89,
    });
  }

  // 8. glass_cannon
  const isHighDmg = isTopDmgOnTeam || dmgSharePct >= 24 || (!validTeam && heroDmgPerMin >= 1150);
  const isHighDeath =
    isMostDeathsOnTeam || (player.deaths >= 8 && (deathSharePct >= 20 || dpm10 >= 2.7));
  if (isHighDmg && isHighDeath) {
    candidates.push({
      id: 'glass_cannon',
      scope: 'match',
      iconKey: 'glass_cannon',
      tone: 'danger',
      label: isEn ? 'Glass Cannon' : 'ガラスの大砲',
      subtitle: isEn
        ? 'Top-tier damage output paired with fearless, high-risk positioning.'
        : '火力は最強、装甲は紙。撃ち抜くか撃ち抜かれるかの全力ロマン砲。',
      condition: isEn
        ? `Top damage (${player.playerDamage.toLocaleString()}) & high deaths (${player.deaths}D)`
        : `高火力（${player.playerDamage.toLocaleString()}）× 多デス（${player.deaths}デス）`,
      priority: 88,
    });
  }

  // 9. pacifist_tycoon
  if (
    durMin >= 18 &&
    ((validTeam && soulsRankOnTeam <= 2) || spm >= 1080) &&
    (validTeam ? kpPct <= 32 : player.kills + player.assists <= 7) &&
    (validTeam ? dmgSharePct <= 14 : heroDmgPerMin < 650)
  ) {
    candidates.push({
      id: 'pacifist_tycoon',
      scope: 'match',
      iconKey: 'pacifist_tycoon',
      tone: 'gold',
      label: isEn ? 'Macro Farmer' : '平和主義の富豪',
      subtitle: isEn
        ? 'Prioritized side-lane waves and jungle camps over skirmishes, stacking huge souls.'
        : '争いを避けてずっと一人旅。静かにソウルだけを貯め続けた資産家。',
      condition: isEn
        ? validTeam
          ? `Souls #${soulsRankOnTeam} · KP ${kpPct}% · Dmg ${dmgSharePct}%`
          : `${spm.toLocaleString()} Souls/m · ${player.kills + player.assists} K+A`
        : validTeam
          ? `ソウルチーム${soulsRankOnTeam}位・KP ${kpPct}%・与ダメ${dmgSharePct}%`
          : `分速${spm.toLocaleString()}・関与${player.kills + player.assists}`,
      priority: 86,
    });
  }

  // 10. house_on_fire
  if (
    !isWin &&
    (isTopDmgOnTeam || dmgSharePct >= 24 || (!validTeam && heroDmgPerMin >= 1100)) &&
    ((validTeam && objSharePct <= 11) || player.objectiveDamage < 2500) &&
    durMin >= 18
  ) {
    candidates.push({
      id: 'house_on_fire',
      scope: 'match',
      iconKey: 'house_on_fire',
      tone: 'weapon',
      label: isEn ? 'Relentless Brawler' : '家が燃えても殴り合うマン',
      subtitle: isEn
        ? 'Dominated hero-vs-hero skirmishes, though enemy structure pressure closed out the map.'
        : '対人火力は文句なしの主役級。ただ殴り合っている間に拠点が燃え尽きた。',
      condition: isEn
        ? `Loss · Hero Dmg ${player.playerDamage.toLocaleString()} vs Obj ${player.objectiveDamage.toLocaleString()}`
        : `敗北・対人${player.playerDamage.toLocaleString()} vs 対物${player.objectiveDamage.toLocaleString()}`,
      priority: 85,
    });
  }

  // 11. shadow_mastermind
  if (
    player.assists >= 12 &&
    player.assists >= Math.max(4, player.kills * 2) &&
    player.deaths <= 5 &&
    (isTopAssistsOnTeam || player.assists >= 16)
  ) {
    candidates.push({
      id: 'shadow_mastermind',
      scope: 'match',
      iconKey: 'shadow_mastermind',
      tone: 'spirit',
      label: isEn ? 'Shadow Playmaker' : '影の黒幕',
      subtitle: isEn
        ? 'Controlled teamfights from the shadows with huge assist volume and minimal deaths.'
        : 'キルは味方に譲り、死なずに裏から全集団戦を操った完璧なフィクサー。',
      condition: isEn
        ? `${player.kills}/${player.deaths}/${player.assists} (${player.assists} assists)`
        : `${player.kills}/${player.deaths}/${player.assists}（${player.assists}アシスト・低デス）`,
      priority: 83,
    });
  }

  // 12. deny_thief
  if (player.denies >= 14 && (isTopDeniesAll || player.denies >= 20)) {
    candidates.push({
      id: 'deny_thief',
      scope: 'match',
      iconKey: 'deny_thief',
      tone: 'gold',
      label: isEn ? 'Orb Thief' : 'オレンジ泥棒',
      subtitle: isEn
        ? 'Relentlessly stole soul orbs in lane, starving opponents of early economy.'
        : '対面の目の前からオレンジオーブを片っ端から強奪。レーン戦のメンタル破壊者。',
      condition: isEn
        ? `${player.denies} denies${isTopDeniesAll && hasRoster ? ' (#1 in lobby)' : ''}`
        : `${player.denies} Deny${isTopDeniesAll && hasRoster ? '（試合全体1位）' : ''}`,
      priority: 82,
    });
  }

  // 13. immortal_wall
  if (
    player.deaths <= 3 &&
    durMin >= 18 &&
    ((player.healing || 0) >= 12000 ||
      ((player.damageTaken || 0) >= 28000 && player.deaths <= 2) ||
      (isWin && player.kills + player.assists >= 14 && player.deaths === 0))
  ) {
    candidates.push({
      id: 'immortal_wall',
      scope: 'match',
      iconKey: 'immortal_wall',
      tone: 'vitality',
      label: isEn ? 'Unbreakable Wall' : '不死身の肉壁',
      subtitle: isEn
        ? 'Absorbed immense pressure without folding, anchoring every prolonged fight.'
        : 'どれだけ撃たれても絶対に倒れない鉄壁。敵のスキルを吸い続けた要塞。',
      condition: isEn
        ? `${player.deaths}D · Heal ${(player.healing || 0).toLocaleString()}${player.damageTaken ? ` · Taken ${player.damageTaken.toLocaleString()}` : ''}`
        : `${player.deaths}デス・回復${(player.healing || 0).toLocaleString()}${player.damageTaken ? `・被ダメ${player.damageTaken.toLocaleString()}` : ''}`,
      priority: 81,
    });
  }

  // 14. patron_guardian
  if (
    isWin &&
    durMin >= 36 &&
    (accountability ? accountability.teamRank <= 2 : kdaRatio >= 3.0 && player.deaths <= 6)
  ) {
    candidates.push({
      id: 'patron_guardian',
      scope: 'match',
      iconKey: 'patron_guardian',
      tone: 'vitality',
      label: isEn ? 'Clutch Defender' : 'パトロンの守護神',
      subtitle: isEn
        ? 'Kept composure through a grueling late-game marathon to clinch the Patron.'
        : '泥沼の長期戦を耐え抜き、最後の集団戦で勝ち切った頼れる守護神。',
      condition: isEn
        ? `Win in ${Math.round(durMin)}m marathon · ${kdaRatio.toFixed(2)} KDA`
        : `${Math.round(durMin)}分の長期戦を勝利（KDA ${kdaRatio.toFixed(2)}）`,
      priority: 80,
    });
  }

  // Paradox fusion & contradiction resolution
  const rawIds = new Set(candidates.map((c) => c.id));
  const hasHighDeathTag =
    rawIds.has('tombstone_win') || rawIds.has('seventh_enemy') || rawIds.has('soul_donor');
  let resolved = [...candidates];

  // Paradox fusion: massive objective demolition despite massive deaths -> kamikaze_demolition
  if (rawIds.has('siege_foreman') && hasHighDeathTag) {
    resolved = resolved.filter(
      (c) =>
        c.id !== 'siege_foreman' &&
        c.id !== 'tombstone_win' &&
        c.id !== 'seventh_enemy' &&
        c.id !== 'soul_donor'
    );
    resolved.push({
      id: 'kamikaze_demolition',
      scope: 'match',
      iconKey: 'kamikaze_demolition',
      tone: 'weapon',
      label: isEn ? 'Relentless Split-Pusher' : '特攻解体屋',
      subtitle: isEn
        ? 'Traded lives for structures all match — nothing could stop the objective siege.'
        : '命を削ってでもWalkerを折り切る狂気の現場魂。死んでも拠点だけは許さない。',
      condition: isEn
        ? `${player.objectiveDamage.toLocaleString()} Obj Dmg${validTeam ? ` (${objSharePct}% share)` : ''} · ${player.deaths} deaths`
        : `対物${player.objectiveDamage.toLocaleString()}${validTeam ? `（占有${objSharePct}%）` : ''} × ${player.deaths}デス`,
      priority: 97,
    });
  }

  resolved.sort((a, b) => b.priority - a.priority);
  const ids = new Set(resolved.map((c) => c.id));
  const filtered = resolved.filter((c) => {
    if (
      ids.has('tombstone_win') &&
      (c.id === 'lane_tyrant' ||
        c.id === 'immortal_wall' ||
        c.id === 'patron_guardian' ||
        c.id === 'shadow_mastermind')
    ) {
      return false;
    }
    if (
      ids.has('bus_passenger') &&
      (c.id === 'lane_tyrant' ||
        c.id === 'immortal_wall' ||
        c.id === 'patron_guardian' ||
        c.id === 'shadow_mastermind')
    ) {
      return false;
    }
    if (
      (ids.has('seventh_enemy') || ids.has('soul_donor')) &&
      (c.id === 'solo_carry_limit' || c.id === 'immortal_wall' || c.id === 'patron_guardian')
    ) {
      return false;
    }
    if (
      ids.has('solo_carry_limit') &&
      (c.id === 'seventh_enemy' ||
        c.id === 'soul_donor' ||
        c.id === 'house_on_fire' ||
        c.id === 'pacifist_tycoon')
    ) {
      return false;
    }
    if (
      ids.has('pacifist_tycoon') &&
      (c.id === 'lane_tyrant' || c.id === 'solo_carry_limit' || c.id === 'patron_guardian')
    ) {
      return false;
    }
    return true;
  });

  return filtered.slice(0, 2);
}

export function computeProfileMedals(params: {
  rows: PlayerHeroCareerStats[];
  recentMatches: MatchRecord[];
  matchRosters?: Record<string, MatchRecord[]> | null;
  lang: AwardLang;
}): AwardBadge[] {
  const { rows, recentMatches, matchRosters, lang } = params;
  const isEn = lang === 'en';
  if (rows.length === 0) return [];

  const totalGames = rows.reduce((s, r) => s + r.games, 0);
  const totalWins = rows.reduce((s, r) => s + r.wins, 0);
  if (totalGames <= 0) return [];

  const overallWr = Math.round((totalWins / totalGames) * 100);
  const sortedByGames = [...rows].sort((a, b) => b.games - a.games || b.winRate - a.winRate);
  const topRow = sortedByGames[0];
  const topShare = topRow.games / totalGames;

  const weightedDeathsPer10 =
    rows.reduce((s, r) => s + r.deathsPer10 * r.games, 0) / totalGames;
  const weightedKaPer10 = rows.reduce((s, r) => s + r.kaPer10 * r.games, 0) / totalGames;
  const weightedSpm = rows.reduce((s, r) => s + r.avgSpm * r.games, 0) / totalGames;
  const weightedHeroDmgPerMin =
    rows.reduce((s, r) => s + r.heroDmgPerMin * r.games, 0) / totalGames;
  const weightedObjPerMin =
    rows.reduce((s, r) => s + r.objDmgPerMin * r.games, 0) / totalGames;
  const weightedAvgObj = rows.reduce((s, r) => s + r.avgObj * r.games, 0) / totalGames;

  const medals: AwardBadge[] = [];

  // 1. one_trick
  if (totalGames >= 10 && topShare >= 0.45) {
    const heroShort = formatShortHeroName(topRow.hero, lang);
    const sharePct = Math.round(topShare * 100);
    medals.push({
      id: 'one_trick',
      scope: 'profile',
      iconKey: 'one_trick',
      tone: 'gold',
      label: isEn ? `${heroShort} One-Trick` : `一途な${heroShort}専`,
      subtitle: isEn
        ? `Locked in ${heroShort} for ${sharePct}% of all matches — true dedication to a signature pick.`
        : `全試合の${sharePct}%を${heroShort}に捧げる筋金入りの職人。`,
      condition: isEn
        ? `${topRow.games}/${totalGames} games (${sharePct}%) on ${heroShort}`
        : `通算${totalGames}戦中 ${topRow.games}戦（${sharePct}%）を${heroShort}でプレイ`,
      priority: 95,
    });
  }

  // 2. bus_regular (from recentMatches wins)
  const recentWins = recentMatches.filter((m) => m.result === 'Win');
  if (recentWins.length >= 3) {
    const carriedWins = recentWins.filter((m) => {
      const dm = getDurationMin(m);
      const dpm10 = (m.deaths / dm) * 10;
      const kda = calcKda(m.kills, m.deaths, m.assists);
      const spm = m.souls / dm;
      return (
        (dpm10 >= 2.4 && kda < 2.5) ||
        (m.deaths >= 7 && m.kills <= 3) ||
        (spm < 820 && m.playerDamage < 14000)
      );
    }).length;
    if (carriedWins / recentWins.length >= 0.5) {
      medals.push({
        id: 'bus_regular',
        scope: 'profile',
        iconKey: 'bus_regular',
        tone: 'weapon',
        label: isEn ? 'Lucky Charm' : '乗り勝利常連',
        subtitle: isEn
          ? 'Consistently ends up on the winning side even in quieter or tougher personal games.'
          : '控えめなスタッツでも不思議と勝ててしまう強運の持ち主。愛されている証拠！',
        condition: isEn
          ? `${carriedWins}/${recentWins.length} recent wins were quiet or high-death wins`
          : `直近勝利${recentWins.length}戦中 ${carriedWins}戦が乗り勝利傾向`,
        priority: 93,
      });
    }
  }

  // 3. hardship_veteran (from recentMatches losses)
  const recentLosses = recentMatches.filter((m) => m.result === 'Loss');
  if (recentLosses.length >= 3) {
    const strongLosses = recentLosses.filter((m) => {
      const dm = getDurationMin(m);
      const dpm10 = (m.deaths / dm) * 10;
      const kda = calcKda(m.kills, m.deaths, m.assists);
      const spm = m.souls / dm;
      return (kda >= 2.5 && dpm10 <= 2.1) || (spm >= 980 && dpm10 <= 2.2);
    }).length;
    if (strongLosses / recentLosses.length >= 0.5) {
      medals.push({
        id: 'hardship_veteran',
        scope: 'profile',
        iconKey: 'hardship_veteran',
        tone: 'spirit',
        label: isEn ? 'Unbreakable Grinder' : '苦労人（抗戦の鬼）',
        subtitle: isEn
          ? 'Delivers consistent individual performances even in losses that slip away.'
          : '敗北試合でも高スコアを叩き出し続ける不屈の努力家。報われる日は近い。',
        condition: isEn
          ? `${strongLosses}/${recentLosses.length} recent losses had strong personal stats`
          : `直近敗北${recentLosses.length}戦中 ${strongLosses}戦が高パフォーマンス抗戦`,
        priority: 91,
      });
    }
  }

  // 4. flex_master
  if (rows.length >= 10 && topShare < 0.3 && overallWr >= 46) {
    const isAce = overallWr >= 52;
    medals.push({
      id: 'flex_master',
      scope: 'profile',
      iconKey: 'flex_master',
      tone: isAce ? 'vitality' : 'spirit',
      label: isEn
        ? isAce
          ? 'Versatile Ace'
          : 'Wide Hero Pool'
        : isAce
          ? '万能の才'
          : 'なんでも屋',
      subtitle: isEn
        ? isAce
          ? `Plays ${rows.length} heroes smoothly while holding a ${overallWr}% win rate.`
          : `Comfortable experimenting across ${rows.length} heroes without leaning on a single main.`
        : isAce
          ? `${rows.length}体を使い分けながら勝率${overallWr}%を維持する恐るべき柔軟性。`
          : `1キャラに頼らず${rows.length}体ものヒーローを渡り歩くオールラウンダー。`,
      condition: isEn
        ? `${rows.length} heroes played · top pick ${Math.round(topShare * 100)}% · ${overallWr}% WR`
        : `${rows.length}ヒーロー使用・最多ピック${Math.round(topShare * 100)}%・勝率${overallWr}%`,
      priority: 88,
    });
  }

  // 5. immortal_cautious
  if (totalGames >= 5 && weightedDeathsPer10 <= 1.65) {
    medals.push({
      id: 'immortal_cautious',
      scope: 'profile',
      iconKey: 'immortal_cautious',
      tone: 'vitality',
      label: isEn ? 'Survivalist' : '不死身の慎重派',
      subtitle: isEn
        ? 'Exceptional positioning and disengage discipline keep deaths remarkably low.'
        : '徹底した位置取りで簡単には落ちない。敵からすれば最も掴みづらい存在。',
      condition: isEn
        ? `Weighted avg ${weightedDeathsPer10.toFixed(2)} deaths/10m across ${totalGames} games`
        : `通算${totalGames}戦で平均 ${weightedDeathsPer10.toFixed(2)}デス/10分`,
      priority: 86,
    });
  }

  // 6. brawl_maniac
  if (totalGames >= 5 && weightedKaPer10 >= 5.2 && weightedDeathsPer10 >= 2.25) {
    medals.push({
      id: 'brawl_maniac',
      scope: 'profile',
      iconKey: 'brawl_maniac',
      tone: 'danger',
      label: isEn ? 'Fearless Brawler' : '乱戦の申し子',
      subtitle: isEn
        ? 'Thrives in nonstop teamfights — high kill participation paired with bold risks.'
        : '平和なファームより殴り合い。K+Aもデスも全力で叩き出す戦闘狂。',
      condition: isEn
        ? `${weightedKaPer10.toFixed(1)} K+A/10m & ${weightedDeathsPer10.toFixed(2)} deaths/10m`
        : `平均 ${weightedKaPer10.toFixed(1)} K+A/10分・${weightedDeathsPer10.toFixed(2)}デス/10分`,
      priority: 84,
    });
  }

  // 7. career_veteran
  if (totalGames >= 50) {
    const isOldGuard = totalGames >= 100;
    medals.push({
      id: 'career_veteran',
      scope: 'profile',
      iconKey: 'career_veteran',
      tone: 'gold',
      label: isEn
        ? isOldGuard
          ? 'Seasoned Veteran'
          : 'Experienced Player'
        : isOldGuard
          ? '歴戦の古参'
          : '熟練プレイヤー',
      subtitle: isEn
        ? `Logged ${totalGames.toLocaleString()} matches in the Cursed Apple and still climbing.`
        : `通算${totalGames.toLocaleString()}戦を戦い抜いた百戦錬磨のプレイヤー。`,
      condition: isEn
        ? `${totalGames.toLocaleString()} total matches recorded (${overallWr}% WR)`
        : `通算${totalGames.toLocaleString()}戦記録（勝率${overallWr}%）`,
      priority: 75,
    });
  }

  // 8. walking_atm
  if (totalGames >= 5 && weightedDeathsPer10 >= 2.4 && overallWr <= 47) {
    medals.push({
      id: 'walking_atm',
      scope: 'profile',
      iconKey: 'walking_atm',
      tone: 'danger',
      label: isEn ? 'High-Risk Stylist' : '歩くATM',
      subtitle: isEn
        ? 'Constantly takes bold fights across every hero, keeping enemy wallets busy.'
        : 'どのキャラを握っても敵の財布を潤す博愛主義者。敵チームからの支持率No.1。',
      condition: isEn
        ? `${totalGames}G · ${weightedDeathsPer10.toFixed(2)} deaths/10m · ${overallWr}% WR`
        : `通算${totalGames}戦・平均${weightedDeathsPer10.toFixed(2)}デス/10分・勝率${overallWr}%`,
      priority: 94,
    });
  }

  // 9. grey_screen_regular
  if (recentMatches.length >= 3) {
    const heavyDeathCount = recentMatches.filter((m) => {
      const dm = getDurationMin(m);
      return m.deaths >= 8 || (m.deaths / dm) * 10 >= 2.8;
    }).length;
    if (heavyDeathCount >= Math.max(3, Math.ceil(recentMatches.length * 0.6))) {
      medals.push({
        id: 'grey_screen_regular',
        scope: 'profile',
        iconKey: 'grey_screen_regular',
        tone: 'danger',
        label: isEn ? 'Trial by Fire' : '白黒画面の常連',
        subtitle: isEn
          ? 'Spent plenty of time on the respawn timer lately — prime room to tighten positioning.'
          : '試合時間の半分はリスポーン待ち。観戦モードのプロフェッショナル。',
        condition: isEn
          ? `${heavyDeathCount}/${recentMatches.length} recent matches had 8+ deaths`
          : `直近${recentMatches.length}戦中 ${heavyDeathCount}戦で多デス（8死以上/高ペース）`,
        priority: 92,
      });
    }
  }

  // 10. lost_wanderer
  if (rows.length >= 10 && topShare < 0.3 && overallWr < 46) {
    medals.push({
      id: 'lost_wanderer',
      scope: 'profile',
      iconKey: 'lost_wanderer',
      tone: 'danger',
      label: isEn ? 'Meta Explorer' : '浮気性の迷子',
      subtitle: isEn
        ? `Testing ${rows.length} different heroes — narrowing down to 2-3 mains can jumpstart your win rate.`
        : '負けるたびに別キャラへ逃亡。そろそろ1人に腰を据えてみては？',
      condition: isEn
        ? `${rows.length} heroes played · top pick ${Math.round(topShare * 100)}% · ${overallWr}% WR`
        : `${rows.length}ヒーロー使用・最多ピック${Math.round(topShare * 100)}%・勝率${overallWr}%`,
      priority: 90,
    });
  }

  // 11. solo_farming_sim
  if (
    totalGames >= 5 &&
    weightedSpm >= 980 &&
    weightedKaPer10 <= 3.6 &&
    weightedHeroDmgPerMin <= 650
  ) {
    medals.push({
      id: 'solo_farming_sim',
      scope: 'profile',
      iconKey: 'solo_farming_sim',
      tone: 'gold',
      label: isEn ? 'Economy First' : '一人用農業ゲーム勢',
      subtitle: isEn
        ? 'Exceptional soul income paired with quiet fight involvement — ready to bring that gold to teamfights.'
        : 'Deadlockを穏やかな農場シミュレーションだと思っている節がある。',
      condition: isEn
        ? `${Math.round(weightedSpm).toLocaleString()} Souls/m · ${weightedKaPer10.toFixed(1)} K+A/10m · ${Math.round(weightedHeroDmgPerMin)} Hero Dmg/m`
        : `平均${Math.round(weightedSpm).toLocaleString()} Souls/分・K+A ${weightedKaPer10.toFixed(1)}/10分・対人${Math.round(weightedHeroDmgPerMin)}/分`,
      priority: 89,
    });
  }

  // 12. building_allergy
  if (
    totalGames >= 5 &&
    weightedObjPerMin < 75 &&
    weightedAvgObj < 2200 &&
    weightedHeroDmgPerMin >= 450
  ) {
    medals.push({
      id: 'building_allergy',
      scope: 'profile',
      iconKey: 'building_allergy',
      tone: 'weapon',
      label: isEn ? 'Teamfight Focused' : '建築アレルギー',
      subtitle: isEn
        ? 'Prefers hero skirmishes over hitting Guardians and Walkers — adding siege pressure unlocks more Flex slots.'
        : 'Walkerに近づくと発疹が出る体質。タワー折るのは基本ぜんぶ味方任せ。',
      condition: isEn
        ? `Avg ${Math.round(weightedAvgObj).toLocaleString()} Obj Dmg (${Math.round(weightedObjPerMin)}/m)`
        : `平均対物${Math.round(weightedAvgObj).toLocaleString()}（${Math.round(weightedObjPerMin)}/分）`,
      priority: 87,
    });
  }

  // game_maker (Community Pick: 20+ career games and Top-2 team score >= 60% of analyzed matches)
  if (totalGames >= 20 && matchRosters) {
    let rankedGames = 0;
    let top2Count = 0;
    for (const m of recentMatches) {
      const rosterKey = m.matchId ? String(m.matchId) : '';
      const roster = rosterKey ? matchRosters[rosterKey] : undefined;
      if (!roster || roster.length < 2) continue;
      const breakdown = computeRosterAccountabilityBreakdown(m, roster);
      const verdict = breakdown?.currentPlayerVerdict;
      if (verdict && verdict.teamRank > 0) {
        rankedGames += 1;
        if (verdict.teamRank <= 2) {
          top2Count += 1;
        }
      }
    }
    if (rankedGames >= 3 && top2Count / rankedGames >= 0.6) {
      const top2Pct = Math.round((top2Count / rankedGames) * 100);
      medals.push({
        id: 'game_maker',
        scope: 'profile',
        iconKey: 'game_maker',
        tone: 'gold',
        label: isEn ? 'Playmaker' : 'ゲームメーカー',
        subtitle: isEn
          ? 'Consistently finishes top 2 on the team score chart, driving tempo and dictating matches.'
          : '常にチーム上位1〜2位のスコアを叩き出し、試合展開を牽引する頼れる司令塔。',
        condition: isEn
          ? `${totalGames} career games · Top-2 team score in ${top2Count}/${rankedGames} analyzed games (${top2Pct}%)`
          : `通算${totalGames}戦 · 取得済${rankedGames}戦中 1〜2位 ${top2Count}回（${top2Pct}%）`,
        priority: 94,
      });
    }
  }

  // Paradox fusion: carried in wins AND carrying in losses -> reverse_karma
  let resolvedProfile = [...medals];
  const rawProfileIds = new Set(resolvedProfile.map((m) => m.id));
  if (rawProfileIds.has('bus_regular') && rawProfileIds.has('hardship_veteran')) {
    resolvedProfile = resolvedProfile.filter(
      (m) => m.id !== 'bus_regular' && m.id !== 'hardship_veteran'
    );
    resolvedProfile.push({
      id: 'reverse_karma',
      scope: 'profile',
      iconKey: 'reverse_karma',
      tone: 'spirit',
      label: isEn ? 'Reverse Karma' : '逆張り運命論者',
      subtitle: isEn
        ? 'Carries hard in losses and cruises in wins — somehow defying all statistical logic.'
        : '自分が頑張ると負けて、サボると味方が勝たせてくれる。世界の法則に逆らう存在。',
      condition: isEn
        ? 'Quiet/carried wins paired with high-impact losses'
        : '乗り勝利傾向 × 敗北時高パフォーマンスの両立',
      priority: 96,
    });
  }

  resolvedProfile.sort((a, b) => b.priority - a.priority);
  const profileIds = new Set(resolvedProfile.map((m) => m.id));
  const filteredMedals = resolvedProfile.filter((m) => {
    if (profileIds.has('walking_atm') && (m.id === 'immortal_cautious' || m.id === 'hardship_veteran')) {
      return false;
    }
    if (profileIds.has('grey_screen_regular') && m.id === 'immortal_cautious') {
      return false;
    }
    if (profileIds.has('game_maker') && m.id === 'bus_regular') {
      return false;
    }
    return true;
  });
  return filteredMedals.slice(0, 3);
}

export function computeHeroMedals(params: {
  row: PlayerHeroCareerStats;
  allRows: PlayerHeroCareerStats[];
  heroInsight: HeroCareerInsightReport;
  lang: AwardLang;
}): AwardBadge[] {
  const { row, allRows, heroInsight, lang } = params;
  const isEn = lang === 'en';
  const heroShort = formatShortHeroName(row.hero, lang);

  const sortedByGames = [...allRows].sort((a, b) => b.games - a.games || b.winRate - a.winRate);
  const rankIdx = sortedByGames.findIndex((r) => r.hero === row.hero);
  const rankByGames = rankIdx >= 0 ? rankIdx + 1 : 99;

  const spmMetric = heroInsight.metrics.find((m) => m.key === 'spm');
  const survivalMetric = heroInsight.metrics.find((m) => m.key === 'survival');
  const objMetric = heroInsight.metrics.find((m) => m.key === 'objDmg');
  const heroDmgMetric = heroInsight.metrics.find((m) => m.key === 'heroDmg');
  const lhMetric = heroInsight.metrics.find((m) => m.key === 'farmLh');

  const medals: AwardBadge[] = [];

  // 1. hero_signature
  const sigMinGames = row.source !== 'loaded' ? 15 : 4;
  if (row.games >= sigMinGames && row.winRate >= 55 && rankByGames <= 3) {
    medals.push({
      id: 'hero_signature',
      scope: 'hero',
      iconKey: 'hero_signature',
      tone: 'gold',
      label: isEn ? 'Signature Hero' : '看板ヒーロー',
      subtitle: isEn
        ? `A proven main pick — reliable win rate across ${row.games} games on ${heroShort}.`
        : `自信を持って出せるエース枠。${heroShort}でしっかり勝ち切れる信頼の主力。`,
      condition: isEn
        ? `Top #${rankByGames} picked · ${row.games}G · ${row.winRate}% WR`
        : `使用数${rankByGames}位・${row.games}戦・勝率${row.winRate}%`,
      priority: 95,
    });
  }

  // 2. love_no_wins
  const loveMinGames = row.source !== 'loaded' ? 8 : 3;
  if (row.games >= loveMinGames && row.winRate <= 44 && rankByGames <= 3) {
    medals.push({
      id: 'love_no_wins',
      scope: 'hero',
      iconKey: 'love_no_wins',
      tone: 'danger',
      label: isEn ? 'Heart Over Meta' : '愛はある（勝率はお察し）',
      subtitle: isEn
        ? `Win rate has room to grow, yet you keep picking ${heroShort} — respect the passion.`
        : `数字は少し切ないが、それでも${heroShort}を選び続ける一途な愛を感じる。`,
      condition: isEn
        ? `Top #${rankByGames} picked · ${row.games}G · ${row.winRate}% WR`
        : `使用数${rankByGames}位・${row.games}戦・勝率${row.winRate}%`,
      priority: 94,
    });
  }

  // 3. secret_weapon
  if (
    row.games >= 3 &&
    row.games <= 20 &&
    row.winRate >= 65 &&
    (rankByGames > 1 || row.winRate >= 70)
  ) {
    medals.push({
      id: 'secret_weapon',
      scope: 'hero',
      iconKey: 'secret_weapon',
      tone: 'vitality',
      label: isEn ? 'Pocket Pick' : '秘密兵器',
      subtitle: isEn
        ? `Rarely brought out, yet devastatingly effective whenever ${heroShort} hits the lobby.`
        : `出番は多くないのに出すと高確率で勝ってしまう、ここ一番の切り札枠。`,
      condition: isEn
        ? `${row.games}G played · ${row.winRate}% WR`
        : `${row.games}戦・勝率${row.winRate}%`,
      priority: 90,
    });
  }

  // 4. siege_specialist
  if (objMetric && objMetric.diffPct >= 20 && row.avgObj >= 4500) {
    medals.push({
      id: 'siege_specialist',
      scope: 'hero',
      iconKey: 'siege_specialist',
      tone: 'weapon',
      label: isEn ? 'Structure Wrecker' : '現場の親方',
      subtitle: isEn
        ? `Consistently puts out far more Guardian/Walker damage than the ${heroShort} average.`
        : `${heroShort}平均を大きく上回る対物火力。気づけばいつも敵タワーを解体している。`,
      condition: isEn
        ? `Obj Dmg/m +${objMetric.diffPct}% vs avg · ${row.avgObj.toLocaleString()} avg/G`
        : `対物効率 平均比+${objMetric.diffPct}%・平均${row.avgObj.toLocaleString()}`,
      priority: 88,
    });
  }

  // 5. farm_demon
  if (
    (spmMetric && spmMetric.diffPct >= 10) ||
    (row.avgSpm >= 1080 && (!spmMetric || spmMetric.diffPct >= 0))
  ) {
    medals.push({
      id: 'farm_demon',
      scope: 'hero',
      iconKey: 'farm_demon',
      tone: 'gold',
      label: isEn ? 'Economy Engine' : 'ファームの鬼',
      subtitle: isEn
        ? `Out-farms the average ${heroShort} player to hit key item power spikes early.`
        : `圧倒的なソウル収集速度。誰よりも早くコアアイテムに到達する稼ぎ頭。`,
      condition: isEn
        ? `${row.avgSpm.toLocaleString()} Souls/m${spmMetric ? ` (${spmMetric.diffPct >= 0 ? '+' : ''}${spmMetric.diffPct}% vs avg)` : ''}`
        : `平均 ${row.avgSpm.toLocaleString()} Souls/分${spmMetric ? `（平均比${spmMetric.diffPct >= 0 ? '+' : ''}${spmMetric.diffPct}%）` : ''}`,
      priority: 86,
    });
  }

  // 6. unsinkable
  if (survivalMetric && survivalMetric.diffPct >= 18 && Number(row.avgKda) >= 3.0) {
    medals.push({
      id: 'unsinkable',
      scope: 'hero',
      iconKey: 'unsinkable',
      tone: 'spirit',
      label: isEn ? 'Unsinkable' : '不沈艦',
      subtitle: isEn
        ? `Stays alive far longer than average on ${heroShort} while maintaining strong impact.`
        : `驚異的な生存力と安定KDA。相手からすると落とすのが面倒すぎる難攻不落の1体。`,
      condition: isEn
        ? `Deaths/10m ${row.deathsPer10.toFixed(2)} (+${survivalMetric.diffPct}% survival) · ${row.avgKda} KDA`
        : `${row.deathsPer10.toFixed(2)}デス/10分（生存+${survivalMetric.diffPct}%）・KDA ${row.avgKda}`,
      priority: 85,
    });
  }

  // 7. seal_recommended
  const sealMinGames = row.source !== 'loaded' ? 10 : 4;
  if (row.games >= sealMinGames && row.winRate < 35) {
    medals.push({
      id: 'seal_recommended',
      scope: 'hero',
      iconKey: 'seal_recommended',
      tone: 'danger',
      label: isEn ? 'Under Construction' : '封印推奨',
      subtitle: isEn
        ? `${heroShort} is currently a tough climb at ${row.winRate}% WR — worth a build or playstyle reset.`
        : 'もはや敵チームの勝利条件。ピックした瞬間、味方が静かに祈り始める。',
      condition: isEn
        ? `${row.games}G · ${row.winRate}% WR (${row.wins}W-${row.losses}L)`
        : `${row.games}戦・勝率${row.winRate}%（${row.wins}勝${row.losses}敗）`,
      priority: 96,
    });
  }

  // 8. walking_bonus_stage
  if (
    row.games >= (row.source !== 'loaded' ? 5 : 2) &&
    Number(row.avgKda) < 1.3 &&
    survivalMetric &&
    survivalMetric.diffPct <= -18
  ) {
    medals.push({
      id: 'walking_bonus_stage',
      scope: 'hero',
      iconKey: 'walking_bonus_stage',
      tone: 'danger',
      label: isEn ? 'Steep Learning Curve' : '歩くボーナスステージ',
      subtitle: isEn
        ? `Tough KDA (${row.avgKda}) and frequent deaths on ${heroShort} — defensive items can stabilize your lane.`
        : 'このキャラを出すと敵キャリーが爆速で育つ。優しさでできたプレゼント箱。',
      condition: isEn
        ? `Avg KDA ${row.avgKda} · Survival ${survivalMetric.diffPct}% (${row.deathsPer10.toFixed(2)}D/10m)`
        : `平均KDA ${row.avgKda}・生存${survivalMetric.diffPct}%（${row.deathsPer10.toFixed(2)}デス/10分）`,
      priority: 92,
    });
  }

  // 9. skill_practice_dummy
  if (survivalMetric && survivalMetric.diffPct <= -25 && Number(row.avgKda) < 1.8) {
    medals.push({
      id: 'skill_practice_dummy',
      scope: 'hero',
      iconKey: 'skill_practice_dummy',
      tone: 'danger',
      label: isEn ? 'Limit Tester' : 'スキル練習台',
      subtitle: isEn
        ? `Deaths on ${heroShort} are well above the hero average — dialing back aggression will pay off fast.`
        : '同キャラ平均より圧倒的に多く倒されている。敵ウルトの最高の的。',
      condition: isEn
        ? `Survival ${survivalMetric.diffPct}% vs avg (${row.deathsPer10.toFixed(2)}D/10m) · ${row.avgKda} KDA`
        : `生存平均比 ${survivalMetric.diffPct}%（${row.deathsPer10.toFixed(2)}デス/10分）・KDA ${row.avgKda}`,
      priority: 89,
    });
  }

  // 10. window_shopper
  if (spmMetric && spmMetric.diffPct <= -15 && lhMetric && lhMetric.diffPct <= -10) {
    medals.push({
      id: 'window_shopper',
      scope: 'hero',
      iconKey: 'window_shopper',
      tone: 'weapon',
      label: isEn ? 'Low-Econ Roamer' : 'ショップ眺めるだけ勢',
      subtitle: isEn
        ? `Souls/min and last-hits lag behind the ${heroShort} average — clearing side waves will speed up item spikes.`
        : '中盤になっても装備がスカスカ。ソウル不足でいつも店先をうろついている。',
      condition: isEn
        ? `Souls/m ${spmMetric.diffPct}% · LH/m ${lhMetric.diffPct}% vs avg`
        : `Souls/分 ${spmMetric.diffPct}%・LH/分 ${lhMetric.diffPct}%`,
      priority: 87,
    });
  }

  // 11. tourist
  if (heroDmgMetric && heroDmgMetric.diffPct <= -20 && objMetric && objMetric.diffPct <= -20) {
    medals.push({
      id: 'tourist',
      scope: 'hero',
      iconKey: 'tourist',
      tone: 'neutral',
      label: isEn ? 'Supportive Presence' : '観光勢',
      subtitle: isEn
        ? `Both hero and objective damage sit well below the ${heroShort} average — look for earlier fight and siege windows.`
        : 'マップの景色を楽しむ優雅なプレイスタイル。試合にいたか記憶が曖昧。',
      condition: isEn
        ? `Hero Dmg ${heroDmgMetric.diffPct}% · Obj Dmg ${objMetric.diffPct}% vs avg`
        : `対人火力 ${heroDmgMetric.diffPct}%・対物圧力 ${objMetric.diffPct}%`,
      priority: 86,
    });
  }

  // Paradox fusions & contradiction resolution
  let resolvedHero = [...medals];
  const rawHeroIds = new Set(resolvedHero.map((m) => m.id));

  const hasHighWrPraise = rawHeroIds.has('hero_signature') || rawHeroIds.has('secret_weapon');
  const hasRoughStatRoast =
    rawHeroIds.has('walking_bonus_stage') ||
    rawHeroIds.has('skill_practice_dummy') ||
    rawHeroIds.has('tourist') ||
    rawHeroIds.has('window_shopper');

  // Paradox #1: high win rate despite rough personal stats -> cursed_lucky_charm (keeps orthogonal siege_specialist if earned)
  if (hasHighWrPraise && hasRoughStatRoast) {
    resolvedHero = resolvedHero.filter(
      (m) =>
        m.id !== 'hero_signature' &&
        m.id !== 'secret_weapon' &&
        m.id !== 'walking_bonus_stage' &&
        m.id !== 'skill_practice_dummy' &&
        m.id !== 'tourist' &&
        m.id !== 'window_shopper'
    );
    resolvedHero.push({
      id: 'cursed_lucky_charm',
      scope: 'hero',
      iconKey: 'cursed_lucky_charm',
      tone: 'gold',
      label: isEn ? 'Mysterious Lucky Pick' : '謎の勝ち運（なぜ勝てる）',
      subtitle: isEn
        ? `Stats look rough on paper, yet ${heroShort} keeps finding ways to win. Pure magic!`
        : 'スタッツは正直キツいのに何故か勝率だけ異常に高い。理屈を超えた幸運の持ち主。',
      condition: isEn
        ? `${row.games}G · ${row.winRate}% WR despite ${row.avgKda} KDA`
        : `${row.games}戦・勝率${row.winRate}% × 平均KDA ${row.avgKda}${survivalMetric ? `（生存${survivalMetric.diffPct}%）` : ''}`,
      priority: 97,
    });
  }

  const hasLowWrRoast = rawHeroIds.has('seal_recommended') || rawHeroIds.has('love_no_wins');
  const hasStrongStatPraise =
    rawHeroIds.has('unsinkable') ||
    rawHeroIds.has('farm_demon') ||
    rawHeroIds.has('siege_specialist');

  // Paradox #2: strong personal stats despite low win rate -> cursed_ace (keeps earned strength medal)
  if (hasLowWrRoast && hasStrongStatPraise && !hasRoughStatRoast) {
    resolvedHero = resolvedHero.filter(
      (m) => m.id !== 'seal_recommended' && m.id !== 'love_no_wins'
    );
    resolvedHero.push({
      id: 'cursed_ace',
      scope: 'hero',
      iconKey: 'cursed_ace',
      tone: 'spirit',
      label: isEn ? 'Cursed Statline' : '呪われたエース',
      subtitle: isEn
        ? `Strong personal numbers on ${heroShort}, yet victory keeps slipping away. Unlucky streak!`
        : '個人スタッツは優秀なのに、なぜかこのキャラだけ勝率が呪われている。お祓い推奨。',
      condition: isEn
        ? `${row.games}G · ${row.winRate}% WR despite above-average personal metrics`
        : `${row.games}戦・勝率${row.winRate}% × 個人指標は平均を大きく上回る`,
      priority: 97,
    });
  }

  resolvedHero.sort((a, b) => b.priority - a.priority);
  const ids = new Set(resolvedHero.map((m) => m.id));
  const filtered = resolvedHero.filter((m) => {
    if (ids.has('hero_signature') && m.id === 'secret_weapon') return false;
    if (ids.has('seal_recommended') && m.id === 'love_no_wins') return false;
    if (ids.has('walking_bonus_stage') && m.id === 'skill_practice_dummy') return false;
    return true;
  });

  return filtered.slice(0, 2);
}

export interface AwardCatalogEntry {
  id: string;
  scope: AwardScope;
  iconKey: AwardIconKey;
  tone: AwardTone;
  spicy: boolean;
  label: string;
  subtitle: string;
  unlockRule: string;
}

export function getAwardCatalog(lang: AwardLang): AwardCatalogEntry[] {
  const isEn = lang === 'en';
  return [
    // === Match Titles (14) ===
    {
      id: 'solo_carry_limit',
      scope: 'match',
      iconKey: 'solo_carry_limit',
      tone: 'spirit',
      spicy: false,
      label: isEn ? 'Unstoppable Effort' : '孤軍奮闘・介護限界',
      subtitle: isEn
        ? 'Left everything on the map — top impact on the losing side under heavy pressure.'
        : 'やれることは全部やった。これ以上は物理的に背負いきれない！',
      unlockRule: isEn
        ? 'Loss · Team #1 effort (68+), Dmg 24%+ or Obj 28%+, Death share <=18%, team avg 5.5+ deaths (no roster: <=1.5 D/10m, 1,050+ Souls/m, 30k+ Dmg)'
        : '敗北かつチーム1位（抗戦68点以上）・与ダメ24%以上 or 対物28%以上・デス占有18%以下・味方平均5.5死以上',
    },
    {
      id: 'tombstone_win',
      scope: 'match',
      iconKey: 'tombstone_win',
      tone: 'weapon',
      spicy: true,
      label: isEn ? 'Benchwarmer Win' : '観戦席から勝利',
      subtitle: isEn
        ? 'Watched the squad seal the Patron from the respawn bench. A win is a win!'
        : 'デス画面のベンチから味方のキャリーを特等席で観戦している間に勝利！結果オーライ！',
      unlockRule: isEn
        ? 'Win with 7+ deaths (team-high deaths, 26%+ share, or 2.8+ D/10m) and team rank #4 or lower (no roster: KDA <2.2)'
        : '勝利かつ7デス以上（チーム最多 / 占有26%以上 / 2.8死/10分以上）でチーム内4位以下',
    },
    {
      id: 'seventh_enemy',
      scope: 'match',
      iconKey: 'seventh_enemy',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Rough Outing' : '敵チーム第7の選手',
      subtitle: isEn
        ? 'Caught in relentless focus fire all match — a rough game to bounce back from.'
        : '敵チームに惜しみなくソウルを献上。向こうのMVPに感謝されているはず。',
      unlockRule: isEn
        ? 'Loss with 9+ deaths (team-high or 25%+ death share) and KDA <=1.2 or highest pressure rating'
        : '敗北かつ9デス以上（チーム最多 / 占有25%以上）でKDA 1.2以下または負荷ワースト',
    },
    {
      id: 'bus_passenger',
      scope: 'match',
      iconKey: 'bus_passenger',
      tone: 'spirit',
      spicy: true,
      label: isEn ? 'Clean Passenger' : '無傷のバス乗り',
      subtitle: isEn
        ? 'Barely took a scratch while cruising smoothly to victory with the squad.'
        : 'ほとんど傷ひとつ負わず、味方の高速バスで快適に勝利へ到着。',
      unlockRule: isEn
        ? 'Win (15m+) with <=2 deaths, Dmg share <=12%, Obj share <=12%, and KP <=45%'
        : '勝利（15分以上）かつ2デス以下・与ダメ12%以下・対物12%以下・KP 45%以下',
    },
    {
      id: 'siege_foreman',
      scope: 'match',
      iconKey: 'siege_foreman',
      tone: 'weapon',
      spicy: false,
      label: isEn ? 'Siege Specialist' : '工事現場の親方',
      subtitle: isEn
        ? 'Prioritized structures over skirmishes, shredding Guardians and Walkers for map control.'
        : 'キルより建築解体。戦場ではなく現場で黙々とWalkerを更地にした職人。',
      unlockRule: isEn
        ? 'Obj share >=34% with 9,000+ Obj Dmg (no roster: 14,000+ Obj Dmg and 32%+ share of total Dmg)'
        : '対物ダメージ9,000以上かつチーム占有34%以上（単体時: 対物14,000以上かつ総火力比32%以上）',
    },
    {
      id: 'lane_tyrant',
      scope: 'match',
      iconKey: 'lane_tyrant',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Match Dominator' : '試合の支配者',
      subtitle: isEn
        ? 'Commanded economy and combat from start to finish with clinical execution.'
        : 'ソウルも火力も盤面もすべて掌握。相手からすれば災害レベルの存在感。',
      unlockRule: isEn
        ? 'Win MVP with <=4 deaths and #1 team Souls or Hero Dmg (no roster: KDA >=5.0 and 1,050+ Souls/m)'
        : '勝利MVP・4デス以下かつチーム内ソウル or 与ダメ1位（単体時: KDA 5.0以上・分速1,050以上）',
    },
    {
      id: 'glass_cannon',
      scope: 'match',
      iconKey: 'glass_cannon',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Glass Cannon' : 'ガラスの大砲',
      subtitle: isEn
        ? 'Top-tier damage output paired with fearless, high-risk positioning.'
        : '火力は最強、装甲は紙。撃ち抜くか撃ち抜かれるかの全力ロマン砲。',
      unlockRule: isEn
        ? 'Team-top Hero Dmg (or 24%+ share) AND team-most deaths (or 8+ deaths with 20%+ share / 2.7+ D/10m)'
        : '与ダメチーム1位（または占有24%以上）かつチーム最多デス（または8デス以上）',
    },
    {
      id: 'pacifist_tycoon',
      scope: 'match',
      iconKey: 'pacifist_tycoon',
      tone: 'gold',
      spicy: true,
      label: isEn ? 'Macro Farmer' : '平和主義の富豪',
      subtitle: isEn
        ? 'Prioritized side-lane waves and jungle camps over skirmishes, stacking huge souls.'
        : '争いを避けてずっと一人旅。静かにソウルだけを貯め続けた資産家。',
      unlockRule: isEn
        ? '18m+ match · Top 2 team Souls (or 1,080+ Souls/m) with KP <=32% and Dmg share <=14%'
        : '18分以上・ソウルチーム2位以内（または分速1,080以上）かつKP 32%以下・与ダメ14%以下',
    },
    {
      id: 'house_on_fire',
      scope: 'match',
      iconKey: 'house_on_fire',
      tone: 'weapon',
      spicy: true,
      label: isEn ? 'Relentless Brawler' : '家が燃えても殴り合うマン',
      subtitle: isEn
        ? 'Dominated hero-vs-hero skirmishes, though enemy structure pressure closed out the map.'
        : '対人火力は文句なしの主役級。ただ殴り合っている間に拠点が燃え尽きた。',
      unlockRule: isEn
        ? 'Loss (18m+) · Top Hero Dmg (or 24%+ share) with Obj share <=11% or <2,500 Obj Dmg'
        : '敗北（18分以上）・与ダメ1位（または24%以上）かつ対物占有11%以下 or 2,500未満',
    },
    {
      id: 'soul_donor',
      scope: 'match',
      iconKey: 'soul_donor',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Heavy Focus Target' : 'ソウル配給係',
      subtitle: isEn
        ? 'Repeated pickoffs made it tough to keep pace with enemy soul scaling.'
        : '序盤から何度もキャッチされ、気づけば敵キャリーのスポンサーに。',
      unlockRule: isEn
        ? 'Loss with 7+ deaths (22%+ share or 2.7+ D/10m) and bottom-2 team Souls (no roster: <800 Souls/m)'
        : '敗北かつ7デス以上（占有22%以上 / 2.7死/10分以上）でチーム内ソウル5〜6位',
    },
    {
      id: 'shadow_mastermind',
      scope: 'match',
      iconKey: 'shadow_mastermind',
      tone: 'spirit',
      spicy: false,
      label: isEn ? 'Shadow Playmaker' : '影の黒幕',
      subtitle: isEn
        ? 'Controlled teamfights from the shadows with huge assist volume and minimal deaths.'
        : 'キルは味方に譲り、死なずに裏から全集団戦を操った完璧なフィクサー。',
      unlockRule: isEn
        ? '12+ assists (at least 2x kills), <=5 deaths, and team-most assists (or 16+ assists)'
        : '12アシスト以上（キルの2倍以上）・5デス以下・チーム最多アシスト（または16以上）',
    },
    {
      id: 'deny_thief',
      scope: 'match',
      iconKey: 'deny_thief',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Orb Thief' : 'オレンジ泥棒',
      subtitle: isEn
        ? 'Relentlessly stole soul orbs in lane, starving opponents of early economy.'
        : '対面の目の前からオレンジオーブを片っ端から強奪。レーン戦のメンタル破壊者。',
      unlockRule: isEn
        ? '14+ denies and lobby-high #1 denies (or 20+ denies solo)'
        : '14 Deny以上かつ試合全体1位（または単体時20 Deny以上）',
    },
    {
      id: 'immortal_wall',
      scope: 'match',
      iconKey: 'immortal_wall',
      tone: 'vitality',
      spicy: false,
      label: isEn ? 'Unbreakable Wall' : '不死身の肉壁',
      subtitle: isEn
        ? 'Absorbed immense pressure without folding, anchoring every prolonged fight.'
        : 'どれだけ撃たれても絶対に倒れない鉄壁。敵のスキルを吸い続けた要塞。',
      unlockRule: isEn
        ? '18m+ · <=3 deaths with 12k+ healing, 28k+ taken (<=2D), or 0D win with 14+ K+A'
        : '18分以上・3デス以下で回復12,000以上 / 被ダメ28,000以上(2死以下) / 0デス勝利(K+A 14以上)',
    },
    {
      id: 'patron_guardian',
      scope: 'match',
      iconKey: 'patron_guardian',
      tone: 'vitality',
      spicy: false,
      label: isEn ? 'Clutch Defender' : 'パトロンの守護神',
      subtitle: isEn
        ? 'Kept composure through a grueling late-game marathon to clinch the Patron.'
        : '泥沼の長期戦を耐え抜き、最後の集団戦で勝ち切った頼れる守護神。',
      unlockRule: isEn
        ? 'Win in a 36m+ marathon with top-2 team impact (or KDA >=3.0 & <=6D solo)'
        : '36分以上の長期戦を勝利し、チーム内2位以内（単体時はKDA 3.0以上＆6デス以下）',
    },
    {
      id: 'kamikaze_demolition',
      scope: 'match',
      iconKey: 'kamikaze_demolition',
      tone: 'weapon',
      spicy: true,
      label: isEn ? 'Relentless Split-Pusher' : '特攻解体屋',
      subtitle: isEn
        ? 'Traded lives for structures all match — nothing could stop the objective siege.'
        : '命を削ってでもWalkerを折り切る狂気の現場魂。死んでも拠点だけは許さない。',
      unlockRule: isEn
        ? 'Paradox fusion: Siege Specialist (34%+ Obj Dmg) combined with heavy deaths (7+ deaths)'
        : '合体称号：「工事現場の親方（対物34%以上）」と多デス系称号が同時に成立したとき',
    },

    // === Profile Medals (13) ===
    {
      id: 'one_trick',
      scope: 'profile',
      iconKey: 'one_trick',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Hero One-Trick' : '一途な〇〇専',
      subtitle: isEn
        ? 'Dedicated a huge share of total matches to a single signature pick.'
        : '全試合の大半を1体の推しヒーローに捧げる筋金入りの職人。',
      unlockRule: isEn
        ? '10+ total games with 45%+ pick share on one hero'
        : '通算10戦以上で、1体の使用率が全体の45%以上',
    },
    {
      id: 'walking_atm',
      scope: 'profile',
      iconKey: 'walking_atm',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'High-Risk Stylist' : '歩くATM',
      subtitle: isEn
        ? 'Constantly takes bold fights across every hero, keeping enemy wallets busy.'
        : 'どのキャラを握っても敵の財布を潤す博愛主義者。敵チームからの支持率No.1。',
      unlockRule: isEn
        ? '5+ total games with weighted avg 2.4+ deaths/10m and <=47% win rate'
        : '通算5戦以上で平均2.4デス/10分以上かつ勝率47%以下',
    },
    {
      id: 'bus_regular',
      scope: 'profile',
      iconKey: 'bus_regular',
      tone: 'weapon',
      spicy: true,
      label: isEn ? 'Lucky Charm' : '乗り勝利常連',
      subtitle: isEn
        ? 'Consistently ends up on the winning side even in quieter or tougher personal games.'
        : '控えめなスタッツでも不思議と勝ててしまう強運の持ち主。愛されている証拠！',
      unlockRule: isEn
        ? '3+ recent wins where 50%+ were high-death or quiet-damage victories'
        : '直近勝利3戦以上のうち、50%以上が多デスまたは低火力・低効率の勝利',
    },
    {
      id: 'grey_screen_regular',
      scope: 'profile',
      iconKey: 'grey_screen_regular',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Trial by Fire' : '白黒画面の常連',
      subtitle: isEn
        ? 'Spent plenty of time on the respawn timer lately — prime room to tighten positioning.'
        : '試合時間の半分はリスポーン待ち。観戦モードのプロフェッショナル。',
      unlockRule: isEn
        ? '3+ recent matches where 60%+ had 8+ deaths (or 2.8+ deaths/10m)'
        : '直近3戦以上のうち、60%以上（最低3戦）が8デス以上または2.8死/10分以上',
    },
    {
      id: 'hardship_veteran',
      scope: 'profile',
      iconKey: 'hardship_veteran',
      tone: 'spirit',
      spicy: false,
      label: isEn ? 'Unbreakable Grinder' : '苦労人（抗戦の鬼）',
      subtitle: isEn
        ? 'Delivers consistent individual performances even in losses that slip away.'
        : '敗北試合でも高スコアを叩き出し続ける不屈の努力家。報われる日は近い。',
      unlockRule: isEn
        ? '3+ recent losses where 50%+ had strong KDA (2.5+) or Souls/m (980+) with low deaths'
        : '直近敗北3戦以上のうち、50%以上が低デス高KDA（2.5以上）または高効率ファーム（980/分以上）',
    },
    {
      id: 'lost_wanderer',
      scope: 'profile',
      iconKey: 'lost_wanderer',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Meta Explorer' : '浮気性の迷子',
      subtitle: isEn
        ? 'Testing a wide pool of heroes — narrowing down to 2-3 mains can jumpstart your win rate.'
        : '負けるたびに別キャラへ逃亡。そろそろ1人に腰を据えてみては？',
      unlockRule: isEn
        ? '10+ heroes played, top pick <30% share, and overall win rate <46%'
        : '10ヒーロー以上使用・最多ピック率30%未満・通算勝率46%未満',
    },
    {
      id: 'solo_farming_sim',
      scope: 'profile',
      iconKey: 'solo_farming_sim',
      tone: 'gold',
      spicy: true,
      label: isEn ? 'Economy First' : '一人用農業ゲーム勢',
      subtitle: isEn
        ? 'Exceptional soul income paired with quiet fight involvement — ready to bring that gold to teamfights.'
        : 'Deadlockを穏やかな農場シミュレーションだと思っている節がある。',
      unlockRule: isEn
        ? '5+ games · Avg 980+ Souls/m, <=3.6 K+A/10m, and <=650 Hero Dmg/m'
        : '通算5戦以上・平均Souls/分980以上・K+A 3.6/10分以下・対人火力650/分以下',
    },
    {
      id: 'flex_master',
      scope: 'profile',
      iconKey: 'flex_master',
      tone: 'vitality',
      spicy: false,
      label: isEn ? 'Versatile Ace / Wide Hero Pool' : '万能の才 / なんでも屋',
      subtitle: isEn
        ? 'Comfortable across 10+ heroes without relying on a single main (Ace tier at 52%+ WR).'
        : '1キャラに頼らず10体以上を使い分けるオールラウンダー（勝率52%以上で「万能の才」）。',
      unlockRule: isEn
        ? '10+ heroes played, top pick <30% share, and overall win rate >=46%'
        : '10ヒーロー以上使用・最多ピック率30%未満・通算勝率46%以上',
    },
    {
      id: 'building_allergy',
      scope: 'profile',
      iconKey: 'building_allergy',
      tone: 'weapon',
      spicy: true,
      label: isEn ? 'Teamfight Focused' : '建築アレルギー',
      subtitle: isEn
        ? 'Prefers hero skirmishes over hitting Guardians and Walkers — adding siege pressure unlocks more Flex slots.'
        : 'Walkerに近づくと発疹が出る体質。タワー折るのは基本ぜんぶ味方任せ。',
      unlockRule: isEn
        ? '5+ games · Avg Obj Dmg <2,200 (<75/m) while maintaining 450+ Hero Dmg/m'
        : '通算5戦以上・平均対物2,200未満（75/分未満）かつ対人火力450/分以上',
    },
    {
      id: 'immortal_cautious',
      scope: 'profile',
      iconKey: 'immortal_cautious',
      tone: 'vitality',
      spicy: false,
      label: isEn ? 'Survivalist' : '不死身の慎重派',
      subtitle: isEn
        ? 'Exceptional positioning and disengage discipline keep deaths remarkably low.'
        : '徹底した位置取りで簡単には落ちない。敵からすれば最も掴みづらい存在。',
      unlockRule: isEn
        ? '5+ total games with weighted avg <=1.65 deaths/10m'
        : '通算5戦以上で、加重平均1.65デス/10分以下',
    },
    {
      id: 'brawl_maniac',
      scope: 'profile',
      iconKey: 'brawl_maniac',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Fearless Brawler' : '乱戦の申し子',
      subtitle: isEn
        ? 'Thrives in nonstop teamfights — high kill participation paired with bold risks.'
        : '平和なファームより殴り合い。K+Aもデスも全力で叩き出す戦闘狂。',
      unlockRule: isEn
        ? '5+ games · Weighted avg 5.2+ K+A/10m and 2.25+ deaths/10m'
        : '通算5戦以上・平均K+A 5.2/10分以上かつ平均2.25デス/10分以上',
    },
    {
      id: 'career_veteran',
      scope: 'profile',
      iconKey: 'career_veteran',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Seasoned Veteran / Experienced' : '歴戦の古参 / 熟練プレイヤー',
      subtitle: isEn
        ? 'Logged dozens or hundreds of matches in the Cursed Apple and still climbing.'
        : '数多くの戦いを潜り抜けた百戦錬磨のプレイヤー（100戦以上で「歴戦の古参」）。',
      unlockRule: isEn
        ? '50+ total matches recorded (100+ for Seasoned Veteran)'
        : '通算50戦以上（100戦以上で「歴戦の古参」にランクアップ）',
    },
    {
      id: 'reverse_karma',
      scope: 'profile',
      iconKey: 'reverse_karma',
      tone: 'spirit',
      spicy: true,
      label: isEn ? 'Reverse Karma' : '逆張り運命論者',
      subtitle: isEn
        ? 'Carries hard in losses and cruises in wins — somehow defying all statistical logic.'
        : '自分が頑張ると負けて、サボると味方が勝たせてくれる。世界の法則に逆らう存在。',
      unlockRule: isEn
        ? 'Paradox fusion: Lucky Charm (carried wins) combined with Unbreakable Grinder (strong losses)'
        : '合体勲章：「乗り勝利常連」と「苦労人（抗戦の鬼）」が同時に成立したとき',
    },
    {
      id: 'game_maker',
      scope: 'profile',
      iconKey: 'game_maker',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Playmaker' : 'ゲームメーカー',
      subtitle: isEn
        ? 'Consistently finishes top 2 on the team score chart, driving tempo and dictating matches.'
        : '常にチーム上位1〜2位のスコアを叩き出し、試合展開を牽引する頼れる司令塔。（ユーザー応募採用）',
      unlockRule: isEn
        ? '20+ career games with Top-2 team score in >=60% of analyzed matches (3+ scored games)'
        : '通算20試合以上で、取得済みスコアボードのチーム内スコア1〜2位率が60%以上（3戦以上）',
    },

    // === Hero Medals (13) ===
    {
      id: 'seal_recommended',
      scope: 'hero',
      iconKey: 'seal_recommended',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Under Construction' : '封印推奨',
      subtitle: isEn
        ? 'Currently a tough climb on this hero — worth a build or playstyle reset.'
        : 'もはや敵チームの勝利条件。ピックした瞬間、味方が静かに祈り始める。',
      unlockRule: isEn
        ? '10+ career games (4+ loaded) on this hero with win rate <35%'
        : '通算10戦以上（直近集計時は4戦以上）で勝率35%未満',
    },
    {
      id: 'hero_signature',
      scope: 'hero',
      iconKey: 'hero_signature',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Signature Hero' : '看板ヒーロー',
      subtitle: isEn
        ? 'A proven main pick with a reliable win rate across plenty of matches.'
        : '自信を持って出せるエース枠。しっかり勝ち切れる信頼の主力。',
      unlockRule: isEn
        ? 'Top 3 most-played hero, 15+ career games (4+ loaded), and 55%+ win rate'
        : '使用数TOP3・通算15戦以上（直近集計時は4戦以上）・勝率55%以上',
    },
    {
      id: 'love_no_wins',
      scope: 'hero',
      iconKey: 'love_no_wins',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Heart Over Meta' : '愛はある（勝率はお察し）',
      subtitle: isEn
        ? 'Win rate has room to grow, yet you keep locking it in — respect the passion.'
        : '数字は少し切ないが、それでも選び続ける一途な愛を感じる。',
      unlockRule: isEn
        ? 'Top 3 most-played hero, 8+ career games (3+ loaded), and 35%-44% win rate'
        : '使用数TOP3・通算8戦以上（直近集計時は3戦以上）・勝率35〜44%',
    },
    {
      id: 'walking_bonus_stage',
      scope: 'hero',
      iconKey: 'walking_bonus_stage',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Steep Learning Curve' : '歩くボーナスステージ',
      subtitle: isEn
        ? 'Tough KDA and frequent deaths on this hero — defensive items can stabilize your lane.'
        : 'このキャラを出すと敵キャリーが爆速で育つ。優しさでできたプレゼント箱。',
      unlockRule: isEn
        ? '5+ career games (2+ loaded), avg KDA <1.3, and survival <=-18% vs hero avg'
        : '通算5戦以上（直近集計時は2戦以上）・平均KDA 1.3未満・生存力平均比-18%以下',
    },
    {
      id: 'secret_weapon',
      scope: 'hero',
      iconKey: 'secret_weapon',
      tone: 'vitality',
      spicy: false,
      label: isEn ? 'Pocket Pick' : '秘密兵器',
      subtitle: isEn
        ? 'Rarely brought out, yet devastatingly effective whenever it hits the lobby.'
        : '出番は多くないのに出すと高確率で勝ってしまう、ここ一番の切り札枠。',
      unlockRule: isEn
        ? '3-20 games played with 65%+ win rate (70%+ if #1 most-played)'
        : '3〜20戦・勝率65%以上（最多ピック時は70%以上）',
    },
    {
      id: 'skill_practice_dummy',
      scope: 'hero',
      iconKey: 'skill_practice_dummy',
      tone: 'danger',
      spicy: true,
      label: isEn ? 'Limit Tester' : 'スキル練習台',
      subtitle: isEn
        ? 'Deaths on this hero are well above average — dialing back aggression will pay off fast.'
        : '同キャラ平均より圧倒的に多く倒されている。敵ウルトの最高の的。',
      unlockRule: isEn
        ? 'Survival <=-25% vs hero avg and avg KDA <1.8'
        : '生存力が同ヒーロー平均比-25%以下かつ平均KDA 1.8未満',
    },
    {
      id: 'siege_specialist',
      scope: 'hero',
      iconKey: 'siege_specialist',
      tone: 'weapon',
      spicy: false,
      label: isEn ? 'Structure Wrecker' : '現場の親方',
      subtitle: isEn
        ? 'Consistently puts out far more Guardian/Walker damage than the hero average.'
        : '同ヒーロー平均を大きく上回る対物火力。気づけばいつも敵タワーを解体している。',
      unlockRule: isEn
        ? 'Obj Dmg/m +20% or higher vs hero avg and 4,500+ avg Obj Dmg/game'
        : '対物効率が同ヒーロー平均比+20%以上かつ平均対物4,500以上',
    },
    {
      id: 'window_shopper',
      scope: 'hero',
      iconKey: 'window_shopper',
      tone: 'weapon',
      spicy: true,
      label: isEn ? 'Low-Econ Roamer' : 'ショップ眺めるだけ勢',
      subtitle: isEn
        ? 'Souls/min and last-hits lag behind average — clearing side waves speeds up item spikes.'
        : '中盤になっても装備がスカスカ。ソウル不足でいつも店先をうろついている。',
      unlockRule: isEn
        ? 'Souls/m <=-15% and LH/m <=-10% vs hero average'
        : 'Souls/分が平均比-15%以下かつLH/分が平均比-10%以下',
    },
    {
      id: 'farm_demon',
      scope: 'hero',
      iconKey: 'farm_demon',
      tone: 'gold',
      spicy: false,
      label: isEn ? 'Economy Engine' : 'ファームの鬼',
      subtitle: isEn
        ? 'Out-farms the average player to hit key item power spikes early.'
        : '圧倒的なソウル収集速度。誰よりも早くコアアイテムに到達する稼ぎ頭。',
      unlockRule: isEn
        ? 'Souls/m +10% or higher vs hero avg (or 1,080+ Souls/m raw)'
        : 'Souls/分が同ヒーロー平均比+10%以上（または平均1,080/分以上）',
    },
    {
      id: 'tourist',
      scope: 'hero',
      iconKey: 'tourist',
      tone: 'neutral',
      spicy: true,
      label: isEn ? 'Supportive Presence' : '観光勢',
      subtitle: isEn
        ? 'Both hero and objective damage sit well below average — look for earlier fight windows.'
        : 'マップの景色を楽しむ優雅なプレイスタイル。試合にいたか記憶が曖昧。',
      unlockRule: isEn
        ? 'Hero Dmg/m <=-20% and Obj Dmg/m <=-20% vs hero average'
        : '対人火力が平均比-20%以下かつ対物圧力が平均比-20%以下',
    },
    {
      id: 'unsinkable',
      scope: 'hero',
      iconKey: 'unsinkable',
      tone: 'spirit',
      spicy: false,
      label: isEn ? 'Unsinkable' : '不沈艦',
      subtitle: isEn
        ? 'Stays alive far longer than average while maintaining strong impact.'
        : '驚異的な生存力と安定KDA。相手からすると落とすのが面倒すぎる難攻不落の1体。',
      unlockRule: isEn
        ? 'Survival +18% or higher vs hero avg and avg KDA >=3.0'
        : '生存力が同ヒーロー平均比+18%以上かつ平均KDA 3.0以上',
    },
    {
      id: 'cursed_lucky_charm',
      scope: 'hero',
      iconKey: 'cursed_lucky_charm',
      tone: 'gold',
      spicy: true,
      label: isEn ? 'Mysterious Lucky Pick' : '謎の勝ち運（なぜ勝てる）',
      subtitle: isEn
        ? 'Stats look rough on paper, yet this hero keeps finding ways to win. Pure magic!'
        : 'スタッツは正直キツいのに何故か勝率だけ異常に高い。理屈を超えた幸運の持ち主。',
      unlockRule: isEn
        ? 'Paradox fusion: High win rate (Signature / Pocket Pick) paired with rough KDA, deaths, or damage'
        : '合体勲章：「秘密兵器 / 看板ヒーロー（高勝率）」と「歩くボーナスステージ / 練習台 / 観光勢」が同時に成立したとき',
    },
    {
      id: 'cursed_ace',
      scope: 'hero',
      iconKey: 'cursed_ace',
      tone: 'spirit',
      spicy: true,
      label: isEn ? 'Cursed Statline' : '呪われたエース',
      subtitle: isEn
        ? 'Strong personal numbers on this hero, yet victory keeps slipping away. Unlucky streak!'
        : '個人スタッツは優秀なのに、なぜかこのキャラだけ勝率が呪われている。お祓い推奨。',
      unlockRule: isEn
        ? 'Paradox fusion: Strong personal metrics (Unsinkable / Economy / Siege) paired with low win rate (<=44%)'
        : '合体勲章：「不沈艦 / ファームの鬼 / 現場の親方」と「封印推奨 / 愛はある（低勝率）」が同時に成立したとき',
    },
  ];
}

