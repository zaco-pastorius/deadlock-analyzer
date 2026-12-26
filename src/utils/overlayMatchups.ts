import { BUILTIN_HEROES } from '../data/heroes';
import { getHeroRoleProfile } from '../data/heroProfiles';
import type { HeroRoleKey } from '../types/deadlock';
import type { TabBuildLean, TabEnemyBuildSignal } from './hudScanner';
import { computeOverlayCounterRecommendations } from './overlayCounter';

export type MatchupVerdict = 'favored' | 'even' | 'hard';

export interface HeroMatchupEntry {
  enemyId: number;
  enemyName: string;
  enemyRoleLabel: string;
  verdict: MatchupVerdict;
  score: number;
  reason: string;
  keyCounterName: string | null;
  keyCounterCost: number | null;
  tabBuildLean?: TabBuildLean;
  isFed?: boolean;
}

export interface OverlayMatchupSummary {
  selfHeroId: number;
  selfHeroName: string;
  selfRoleLabel: string;
  favoredCount: number;
  evenCount: number;
  hardCount: number;
  entries: HeroMatchupEntry[];
}

interface HeroKitTraits {
  range: 'melee' | 'short' | 'mid' | 'long';
  flight?: boolean;
  meleeHeavy?: boolean;
  tanky?: boolean;
  hardCC?: boolean;
  burstSpirit?: boolean;
  sustainedGun?: boolean;
  highMobility?: boolean;
  antiDive?: boolean;
  sustain?: boolean;
}

const ROLE_SHORT_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'Gun Carry',
  objective_pusher: 'Pusher',
  spirit_burst: 'Spirit Burst',
  frontline_bruiser: 'Frontline',
  assassin_pick: 'Assassin',
  support_initiator: 'Support',
};

/**
 * Curated kit traits for all 44 builtin Deadlock heroes.
 */
export const HERO_KIT_TRAITS_BY_ID: Record<number, HeroKitTraits> = {
  1: { range: 'mid', sustainedGun: true, sustain: true, burstSpirit: true }, // Infernus
  2: { range: 'mid', burstSpirit: true, hardCC: true, tanky: false }, // Seven
  3: { range: 'long', flight: true, sustainedGun: true, highMobility: true }, // Vindicta
  4: { range: 'mid', burstSpirit: true, sustain: true, antiDive: true }, // Lady Geist
  6: { range: 'melee', meleeHeavy: true, tanky: true, hardCC: true, sustain: true }, // Abrams
  7: { range: 'mid', sustainedGun: true, hardCC: true, highMobility: true }, // Wraith
  8: { range: 'mid', sustainedGun: true, tanky: true, sustain: true, antiDive: true }, // McGinnis
  10: { range: 'long', hardCC: true, burstSpirit: true, sustainedGun: true }, // Paradox
  11: { range: 'short', hardCC: true, sustain: true, tanky: true, antiDive: true }, // Dynamo
  12: { range: 'mid', hardCC: true, sustain: true, tanky: true, antiDive: true }, // Kelvin
  13: { range: 'mid', sustainedGun: true, highMobility: true, hardCC: true }, // Haze
  14: { range: 'mid', hardCC: true, sustainedGun: true, highMobility: true }, // Holliday
  15: { range: 'mid', hardCC: true, burstSpirit: true, antiDive: true }, // Bebop
  16: { range: 'melee', meleeHeavy: true, burstSpirit: true, highMobility: true, sustain: true }, // Calico
  17: { range: 'long', flight: true, burstSpirit: true, sustainedGun: true }, // Grey Talon
  18: { range: 'melee', meleeHeavy: true, tanky: true, hardCC: true, sustain: true, antiDive: true }, // Mo & Krill
  19: { range: 'melee', meleeHeavy: true, tanky: true, sustain: true, highMobility: true }, // Shiv
  20: { range: 'mid', flight: true, hardCC: true, sustain: true, highMobility: true }, // Ivy
  25: { range: 'short', sustainedGun: true, hardCC: true, tanky: true, antiDive: true }, // Warden
  27: { range: 'melee', meleeHeavy: true, burstSpirit: true, sustain: true, highMobility: true }, // Yamato
  31: { range: 'short', flight: true, hardCC: true, burstSpirit: true, highMobility: true }, // Lash
  35: { range: 'short', meleeHeavy: true, tanky: true, hardCC: true, sustain: true }, // Viscous
  50: { range: 'short', burstSpirit: true, highMobility: true }, // Pocket
  52: { range: 'long', sustainedGun: true, hardCC: true }, // Mirage
  58: { range: 'short', sustainedGun: true, highMobility: true }, // Vyper
  60: { range: 'mid', burstSpirit: true, hardCC: true }, // Sinclair
  63: { range: 'short', burstSpirit: true, highMobility: true }, // Mina
  64: { range: 'short', sustainedGun: true, sustain: true, highMobility: true }, // Drifter
  65: { range: 'long', sustainedGun: true, highMobility: true }, // Venator
  66: { range: 'short', tanky: true, sustain: true, burstSpirit: true }, // Victor
  67: { range: 'mid', sustain: true, hardCC: true, burstSpirit: true }, // Paige
  69: { range: 'mid', hardCC: true, burstSpirit: true, antiDive: true }, // The Doorman
  72: { range: 'melee', meleeHeavy: true, tanky: true, highMobility: true }, // Billy
  76: { range: 'mid', burstSpirit: true, sustainedGun: true }, // Graves
  77: { range: 'mid', sustainedGun: true, highMobility: true }, // Apollo
  78: { range: 'mid', burstSpirit: true, sustainedGun: true }, // Deadman Danny
  79: { range: 'mid', sustain: true, hardCC: true, burstSpirit: true }, // Rem
  80: { range: 'mid', sustainedGun: true, sustain: true, highMobility: true }, // Silver
  81: { range: 'mid', burstSpirit: true, sustain: true }, // Celeste
  84: { range: 'mid', sustainedGun: true, burstSpirit: true }, // Rat King
  85: { range: 'mid', burstSpirit: true, hardCC: true }, // Solomon
  86: { range: 'short', burstSpirit: true, highMobility: true }, // Violet
  87: { range: 'mid', sustain: true, burstSpirit: true }, // Nurse Harrow
  88: { range: 'mid', burstSpirit: true, sustain: true }, // Baba
};

function getKitTraits(heroId: number): HeroKitTraits {
  if (HERO_KIT_TRAITS_BY_ID[heroId]) return HERO_KIT_TRAITS_BY_ID[heroId];
  const role = getHeroRoleProfile(heroId).role;
  switch (role) {
    case 'gun_carry':
      return { range: 'mid', sustainedGun: true };
    case 'objective_pusher':
      return { range: 'mid', sustainedGun: true, burstSpirit: true };
    case 'spirit_burst':
      return { range: 'mid', burstSpirit: true };
    case 'frontline_bruiser':
      return { range: 'short', tanky: true, sustain: true, hardCC: true };
    case 'assassin_pick':
      return { range: 'short', highMobility: true, burstSpirit: true };
    case 'support_initiator':
      return { range: 'mid', sustain: true, hardCC: true };
  }
}

interface PairEval {
  delta: number;
  reasonJa?: string;
  reasonEn?: string;
}

function evaluatePair(self: HeroKitTraits, enemy: HeroKitTraits): PairEval {
  let score = 0;
  let bestPos = { w: 0, ja: '', en: '' };
  let bestNeg = { w: 0, ja: '', en: '' };

  const addPos = (w: number, ja: string, en: string) => {
    score += w;
    if (w > bestPos.w) bestPos = { w, ja, en };
  };
  const addNeg = (w: number, ja: string, en: string) => {
    score -= w;
    if (w > bestNeg.w) bestNeg = { w, ja, en };
  };

  // Aerial / flight vs short-range or melee
  if (enemy.flight && (self.range === 'melee' || self.range === 'short')) {
    addNeg(3, '空中戦に届きにくく一方的に削られやすい', 'Hard to reach airborne threats; vulnerable to kite');
  }
  if (self.flight && (enemy.range === 'melee' || enemy.range === 'short')) {
    addPos(3, '高度差で相手の近接圧力を無効化しやすい', 'Verticality safely kites short-range pressure');
  }

  // Range gap
  if (self.range === 'melee' && enemy.range === 'long') {
    addNeg(2, '射程差で接近前にハラスを受けやすい', 'Long-range poke punishes approach before melee range');
  } else if (self.range === 'long' && enemy.range === 'melee') {
    addPos(2, '射程外から一方的に削って有利を取れる', 'Range advantage pokes down melee approach cleanly');
  }

  // Lockdown CC vs fragile hyper-carries / mobile divers
  if (enemy.hardCC && !self.tanky && (self.highMobility || self.range === 'short')) {
    addNeg(2, 'ハードCCで動きを止められると一気に落ちやすい', 'Hard CC shuts down your mobility and bursts you fast');
  }
  if (self.hardCC && !enemy.tanky && (enemy.highMobility || enemy.range === 'short')) {
    addPos(2, '確定CCで機動力を封じて有利に倒し切れる', 'Lockdown CC reliably shuts down their mobility');
  }

  // Anti-dive vs diver
  if (enemy.antiDive && self.range === 'melee') {
    addNeg(1, '接近しても拒否・反撃スキルで返されやすい', 'Strong anti-dive tools punish all-in engagements');
  }
  if (self.antiDive && enemy.range === 'melee') {
    addPos(1, '相手の突進を拒否・迎撃しやすい構成', 'Anti-dive tools cleanly interrupt their engages');
  }

  // Sustained gun / anti-tank vs sustain bruiser
  if (self.sustainedGun && !self.meleeHeavy && enemy.tanky && enemy.sustain) {
    addPos(1, '継続銃火力で回復阻害を乗せて削りやすい', 'Sustained DPS applies anti-heal to melt sustain tanks');
  }
  if (enemy.sustainedGun && !enemy.meleeHeavy && self.tanky && self.sustain && !self.hardCC) {
    addNeg(1, '回復阻害＋連射で前線維持が崩れやすい', 'Sustained DPS with anti-heal threatens your frontline');
  }

  // Melee parry vulnerability vs non-tanky backliners
  if (enemy.meleeHeavy && !self.tanky && !self.flight) {
    addNeg(1, '強近接バーストが危険（パリィ意識＆プロテスト推奨）', 'Heavy melee threat; watch parry timing or buy Rebuttal');
  }

  // Burst spirit vs fragile short-range without sustain
  if (enemy.burstSpirit && !self.tanky && !self.sustain && self.range !== 'long') {
    addNeg(1, '瞬間スピリット火力で押し切られやすい', 'Heavy spirit burst threatens your low sustain pool');
  }
  if (self.burstSpirit && !enemy.tanky && !enemy.sustain) {
    addPos(1, '瞬間火力で相手を落とし切りやすい', 'Burst combo reliably chunks their squishy health pool');
  }

  return {
    delta: score,
    reasonJa:
      score >= 2
        ? bestPos.ja || '射程・スキルの噛み合いで主導権を握りやすい'
        : score <= -2
          ? bestNeg.ja || '強みを消されやすい不利対面（対策優先）'
          : bestNeg.w > bestPos.w
            ? bestNeg.ja || '序盤の被弾に注意すれば五分に戦える'
            : bestPos.ja || '立ち回りとアイテム次第で十分有利を取れる',
    reasonEn:
      score >= 2
        ? bestPos.en || 'Kit and range favor your lane and skirmishes'
        : score <= -2
          ? bestNeg.en || 'Tough kit matchup; prioritize counter items early'
          : bestNeg.w > bestPos.w
            ? bestNeg.en || 'Even overall; watch their key punish tools'
            : bestPos.en || 'Skill-dependent matchup with solid counterplay',
  };
}

export function computeHeroMatchups(params: {
  selfHeroId: number;
  enemyHeroIds: number[];
  enemyBuildSignals?: Record<number, TabEnemyBuildSignal> | null;
  heroMap?: Record<number, string> | null;
  lang: 'ja' | 'en';
}): OverlayMatchupSummary {
  const { selfHeroId, enemyHeroIds, enemyBuildSignals, heroMap, lang } = params;
  const selfTraits = getKitTraits(selfHeroId);
  const selfBuiltin = BUILTIN_HEROES.find((h) => h.id === selfHeroId);
  const selfRole = getHeroRoleProfile(selfHeroId);

  const heroName = (id: number): string => {
    const b = BUILTIN_HEROES.find((h) => h.id === id);
    if (b) return lang === 'en' ? b.en : b.ja;
    const raw = heroMap?.[id];
    if (raw) {
      const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(raw.trim());
      if (m) return lang === 'en' ? m[2].trim() : m[1].trim();
      return raw.trim();
    }
    return `#${id}`;
  };

  const uniqueEnemies = Array.from(
    new Set(enemyHeroIds.filter((id) => Number.isFinite(id) && id > 0 && id !== selfHeroId))
  );

  const entries: HeroMatchupEntry[] = uniqueEnemies.map((enemyId) => {
    const enemyTraits = getKitTraits(enemyId);
    const enemyRole = getHeroRoleProfile(enemyId);
    const evalRes = evaluatePair(selfTraits, enemyTraits);
    const sig = enemyBuildSignals?.[enemyId];

    // If enemy is visibly fed in TAB, downgrade close/even matchups by 1 step of caution
    const effectiveScore = sig?.isFed ? evalRes.delta - 2 : evalRes.delta;
    const verdict: MatchupVerdict =
      effectiveScore >= 2 ? 'favored' : effectiveScore <= -2 ? 'hard' : 'even';

    const bestEarly = computeOverlayCounterRecommendations({
      selfHeroId,
      enemyHeroIds: [enemyId],
      gameStage: 'early',
      enemyBuildSignals,
      lang,
      limit: 1,
    }).recommendations[0];
    const bestMid = bestEarly
      ? null
      : computeOverlayCounterRecommendations({
          selfHeroId,
          enemyHeroIds: [enemyId],
          gameStage: 'mid',
          enemyBuildSignals,
          lang,
          limit: 1,
        }).recommendations[0];
    const keyCounter = bestEarly || bestMid || null;

    const baseReason = lang === 'en' ? evalRes.reasonEn || '' : evalRes.reasonJa || '';
    const fedSuffix = sig?.isFed
      ? lang === 'en'
        ? ' (Fed in TAB)'
        : '（TABで優勢・要注意）'
      : '';

    return {
      enemyId,
      enemyName: heroName(enemyId),
      enemyRoleLabel:
        lang === 'en' ? ROLE_SHORT_EN[enemyRole.role] : enemyRole.roleShortLabel,
      verdict,
      score: effectiveScore,
      reason: `${baseReason}${fedSuffix}`,
      keyCounterName: keyCounter ? keyCounter.name : null,
      keyCounterCost: keyCounter ? keyCounter.cost : null,
      tabBuildLean: sig?.buildLean !== 'none' ? sig?.buildLean : undefined,
      isFed: Boolean(sig?.isFed),
    };
  });

  // Sort most dangerous first: hard -> even -> favored, fed first within same verdict
  const rankOrder: Record<MatchupVerdict, number> = { hard: 0, even: 1, favored: 2 };
  entries.sort(
    (a, b) =>
      rankOrder[a.verdict] - rankOrder[b.verdict] ||
      Number(Boolean(b.isFed)) - Number(Boolean(a.isFed)) ||
      a.score - b.score
  );

  return {
    selfHeroId,
    selfHeroName: selfBuiltin ? (lang === 'en' ? selfBuiltin.en : selfBuiltin.ja) : heroName(selfHeroId),
    selfRoleLabel: lang === 'en' ? ROLE_SHORT_EN[selfRole.role] : selfRole.roleShortLabel,
    favoredCount: entries.filter((e) => e.verdict === 'favored').length,
    evenCount: entries.filter((e) => e.verdict === 'even').length,
    hardCount: entries.filter((e) => e.verdict === 'hard').length,
    entries,
  };
}
