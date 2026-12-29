import { BUILTIN_HEROES } from '../data/heroes';
import {
  HERO_ABILITY_PROFILES,
  HERO_EFFECT_LABELS,
  getHeroKeyMechanicBadges,
  type EffectCategory,
  type EffectDelivery,
  type HeroAbilityProfile,
  type HeroEffectType,
  type HeroSkillEffect,
} from '../data/heroAbilityProfiles';
import { getHeroRoleProfile } from '../data/heroProfiles';
import type { HeroRoleKey } from '../types/deadlock';
import type { TabBuildLean, TabEnemyBuildSignal } from './hudScanner';
import { computeOverlayCounterRecommendations } from './overlayCounter';

export type MatchupVerdict = 'favored' | 'even' | 'hard';

export interface MatchupKeyEffectBadge {
  label: string;
  category: EffectCategory;
  delivery: EffectDelivery;
}

export interface HeroMatchupEntry {
  enemyId: number;
  enemyName: string;
  enemyRoleLabel: string;
  verdict: MatchupVerdict;
  score: number;
  reason: string;
  keyCounterName: string | null;
  keyCounterCost: number | null;
  keyEffects: MatchupKeyEffectBadge[];
  interactionTags: string[];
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

const ROLE_SHORT_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'M1 Carry',
  objective_pusher: 'Split Pusher',
  spirit_burst: 'Spirit Nuker / Carry',
  frontline_bruiser: 'Frontliner',
  assassin_pick: 'Assassin',
  support_initiator: 'Support',
};

/**
 * Backward-compatible alias pointing at the verified 44-hero skill database.
 */
export const HERO_KIT_TRAITS_BY_ID: Record<number, HeroAbilityProfile> = HERO_ABILITY_PROFILES;

function getProfile(heroId: number): HeroAbilityProfile {
  if (HERO_ABILITY_PROFILES[heroId]) return HERO_ABILITY_PROFILES[heroId];
  const role = getHeroRoleProfile(heroId).role;
  const fallbackAbility = (slot: 1 | 2 | 3 | 4) => ({
    slot,
    nameEn: `Ability ${slot}`,
    nameJa: `アビリティ${slot}`,
    summaryJa: '',
    summaryEn: '',
  });
  return {
    heroId,
    range: role === 'frontline_bruiser' ? 'short' : 'mid',
    mobility: role === 'assassin_pick' ? 'high' : 'mid',
    durability: role === 'frontline_bruiser' ? 'tanky' : role === 'assassin_pick' ? 'squishy' : 'mid',
    primaryDamage: role === 'gun_carry' ? 'weapon' : role === 'spirit_burst' ? 'spirit' : 'hybrid',
    sustainedGun: role === 'gun_carry' || role === 'objective_pusher',
    burstSpirit: role === 'spirit_burst' || role === 'assassin_pick',
    sustain: role === 'frontline_bruiser' || role === 'support_initiator',
    abilities: [fallbackAbility(1), fallbackAbility(2), fallbackAbility(3), fallbackAbility(4)],
    effects: [],
  };
}

function findEffect(
  p: HeroAbilityProfile,
  predicate: (e: HeroSkillEffect) => boolean
): HeroSkillEffect | undefined {
  // Prefer base (non-upgradeOnly) effects first
  return p.effects.find((e) => !e.upgradeOnly && predicate(e)) || p.effects.find(predicate);
}

function skillLabel(e: HeroSkillEffect, lang: 'ja' | 'en'): string {
  return lang === 'en' ? e.skillEn : e.skillJa;
}

function hasEffect(
  p: HeroAbilityProfile,
  effect: HeroEffectType | HeroEffectType[],
  opts?: {
    baseOnly?: boolean;
    deliveries?: EffectDelivery[];
    interruptsOnly?: boolean;
    excludeConditional?: boolean;
  }
): HeroSkillEffect | undefined {
  const list = Array.isArray(effect) ? effect : [effect];
  return findEffect(p, (e) => {
    if (!list.includes(e.effect)) return false;
    if (opts?.baseOnly && e.upgradeOnly) return false;
    if (opts?.deliveries && !opts.deliveries.includes(e.delivery)) return false;
    if (opts?.interruptsOnly && !e.interruptsChannel) return false;
    if (opts?.excludeConditional && e.conditional) return false;
    return true;
  });
}

function hasEvadeOrCleanse(p: HeroAbilityProfile): HeroSkillEffect | undefined {
  return hasEffect(p, ['unstoppable', 'invulnerable', 'debuff_cleanse']);
}

function hasAerialPullOrGrasp(p: HeroAbilityProfile): boolean {
  return Boolean(
    hasEffect(p, ['stun', 'knockup', 'immobilize'], {
      deliveries: ['targeted', 'skillshot'],
    }) && p.range !== 'melee'
  );
}

function hasHeavyDelayedCC(p: HeroAbilityProfile): HeroSkillEffect | undefined {
  return hasEffect(p, ['stun', 'immobilize', 'curse', 'silence', 'sleep', 'freeze'], {
    deliveries: ['aoe_delayed', 'targeted_delayed'],
  });
}

function hasDirectSlowOrZoneCC(p: HeroAbilityProfile): HeroSkillEffect | undefined {
  return hasEffect(p, ['slow'], { deliveries: ['aoe_delayed', 'aoe_instant', 'channel_cone'] });
}

function hasBarrierOrBuffKit(p: HeroAbilityProfile): HeroSkillEffect | undefined {
  return hasEffect(p, ['barrier', 'unstoppable', 'slow_resist', 'bullet_evasion'], {
    baseOnly: true,
  });
}

interface PairEval {
  delta: number;
  reasonJa: string;
  reasonEn: string;
  interactionTags: string[];
}

function evaluatePair(self: HeroAbilityProfile, enemy: HeroAbilityProfile): PairEval {
  let score = 0;
  let bestPos = { w: 0, ja: '', en: '' };
  let bestNeg = { w: 0, ja: '', en: '' };
  const tagSet = new Set<string>();

  const addPos = (w: number, ja: string, en: string, tag?: string) => {
    score += w;
    if (tag) tagSet.add(tag);
    if (w > bestPos.w) bestPos = { w, ja, en };
  };
  const addNeg = (w: number, ja: string, en: string, tag?: string) => {
    score -= w;
    if (tag) tagSet.add(tag);
    if (w > bestNeg.w) bestNeg = { w, ja, en };
  };

  // Rule 1: Guaranteed targeted hard CC vs fragile / high-mobility non-tank
  const selfTargetedCC = hasEffect(
    self,
    ['stun', 'freeze', 'sleep', 'petrify', 'curse'],
    { deliveries: ['targeted'], excludeConditional: true }
  );
  const enemyTargetedCC = hasEffect(
    enemy,
    ['stun', 'freeze', 'sleep', 'petrify', 'curse'],
    { deliveries: ['targeted'], excludeConditional: true }
  );
  if (selfTargetedCC && enemy.durability !== 'tanky' && (enemy.mobility === 'high' || enemy.range === 'short' || enemy.range === 'melee')) {
    const enemyEscape = hasEvadeOrCleanse(enemy);
    const w = enemyEscape ? 1.5 : 2.5;
    addPos(
      w,
      `対象指定CC「${skillLabel(selfTargetedCC, 'ja')}」で機動力を確実に封じられる`,
      `Targeted CC (${skillLabel(selfTargetedCC, 'en')}) reliably locks down mobility`,
      'targeted_cc'
    );
  }
  if (enemyTargetedCC && self.durability !== 'tanky' && (self.mobility === 'high' || self.range === 'short' || self.range === 'melee')) {
    const selfEscape = hasEvadeOrCleanse(self);
    const w = selfEscape ? 1.5 : 2.5;
    addNeg(
      w,
      `対象指定CC「${skillLabel(enemyTargetedCC, 'ja')}」で動きを止められると落とし切られやすい`,
      `Targeted CC (${skillLabel(enemyTargetedCC, 'en')}) reliably locks down your escape`,
      'targeted_cc'
    );
  }

  // Rule 2: Reliable channel interrupt (excludes delayed traps, conditional CCs, pure knockups/silences/sleep) vs channeled ult
  // Fast non-ult, non-petrify, non-delayed interrupts (+2) are more reliable than ult/petrify/targeted_delayed (+1).
  const pickInterrupt = (p: HeroAbilityProfile) =>
    p.effects.find(
      (e) =>
        e.category === 'cc' &&
        Boolean(e.interruptsChannel) &&
        !e.upgradeOnly &&
        !e.conditional &&
        e.delivery !== 'aoe_delayed' &&
        e.slot !== 4 &&
        e.effect !== 'petrify' &&
        e.delivery !== 'targeted_delayed'
    ) ||
    p.effects.find(
      (e) =>
        e.category === 'cc' &&
        Boolean(e.interruptsChannel) &&
        !e.upgradeOnly &&
        !e.conditional &&
        e.delivery !== 'aoe_delayed'
    );
  const selfInterrupt = pickInterrupt(self);
  const enemyInterrupt = pickInterrupt(enemy);
  if (selfInterrupt && enemy.channeledUlt) {
    const isDelayed = selfInterrupt.delivery === 'targeted_delayed';
    const effNameJa = isDelayed
      ? '遅延スタン'
      : HERO_EFFECT_LABELS[selfInterrupt.effect].ja;
    const effNameEn = isDelayed
      ? 'Delayed stun'
      : HERO_EFFECT_LABELS[selfInterrupt.effect].en;
    const w =
      selfInterrupt.slot !== 4 &&
      selfInterrupt.effect !== 'petrify' &&
      !isDelayed
        ? 2
        : 1;
    addPos(
      w,
      `「${skillLabel(selfInterrupt, 'ja')}」（${effNameJa}）で相手の詠唱ウルトを中断できる`,
      `${skillLabel(selfInterrupt, 'en')} (${effNameEn}) interrupts their channeled ult`,
      'interrupt'
    );
  }
  if (enemyInterrupt && self.channeledUlt) {
    const isDelayed = enemyInterrupt.delivery === 'targeted_delayed';
    const effNameJa = isDelayed
      ? '遅延スタン'
      : HERO_EFFECT_LABELS[enemyInterrupt.effect].ja;
    const effNameEn = isDelayed
      ? 'Delayed stun'
      : HERO_EFFECT_LABELS[enemyInterrupt.effect].en;
    const w =
      enemyInterrupt.slot !== 4 &&
      enemyInterrupt.effect !== 'petrify' &&
      !isDelayed
        ? 2
        : 1;
    addNeg(
      w,
      `詠唱ウルトを「${skillLabel(enemyInterrupt, 'ja')}」（${effNameJa}）で止められやすい`,
      `Your channeled ult can be interrupted by ${skillLabel(enemyInterrupt, 'en')} (${effNameEn})`,
      'interrupt'
    );
  }

  // Rule 3: Disarm / Reflect / Bullet Evasion / Fire-rate slow vs sustainedGun
  const selfAntiGun = hasEffect(self, ['disarm', 'reflect', 'bullet_evasion'], { baseOnly: true });
  const enemyAntiGun = hasEffect(enemy, ['disarm', 'reflect', 'bullet_evasion'], { baseOnly: true });
  if (selfAntiGun && enemy.sustainedGun) {
    addPos(
      2,
      `「${skillLabel(selfAntiGun, 'ja')}」（${HERO_EFFECT_LABELS[selfAntiGun.effect].ja}）で連射火力を大きく抑えられる`,
      `${skillLabel(selfAntiGun, 'en')} (${HERO_EFFECT_LABELS[selfAntiGun.effect].en}) shuts down sustained gun DPS`,
      'anti_gun'
    );
  } else {
    const selfRoFSlow = hasEffect(self, 'fire_rate_slow', { baseOnly: true });
    if (selfRoFSlow && enemy.sustainedGun) {
      addPos(
        1.5,
        `「${skillLabel(selfRoFSlow, 'ja')}」の発射速度低下で撃ち合いを有利に運べる`,
        `${skillLabel(selfRoFSlow, 'en')} fire-rate slow curbs their weapon DPS`,
        'anti_gun'
      );
    }
  }
  if (enemyAntiGun && self.sustainedGun) {
    addNeg(
      2,
      `「${skillLabel(enemyAntiGun, 'ja')}」（${HERO_EFFECT_LABELS[enemyAntiGun.effect].ja}）で銃火力を無効化されやすい`,
      `${skillLabel(enemyAntiGun, 'en')} (${HERO_EFFECT_LABELS[enemyAntiGun.effect].en}) blunts your sustained gun DPS`,
      'anti_gun'
    );
  } else {
    const enemyRoFSlow = hasEffect(enemy, 'fire_rate_slow', { baseOnly: true });
    if (enemyRoFSlow && self.sustainedGun) {
      addNeg(
        1.5,
        `「${skillLabel(enemyRoFSlow, 'ja')}」の発射速度低下でDPSが出しにくい`,
        `${skillLabel(enemyRoFSlow, 'en')} fire-rate slow reduces your sustained DPS`,
        'anti_gun'
      );
    }
  }

  // Rule 4: Silence / Curse vs ability-escape / invulnerable / mobile spirit heroes
  const selfSilence =
    hasEffect(self, ['silence', 'curse'], { excludeConditional: true }) ||
    hasEffect(self, ['silence', 'curse']);
  const enemySilence =
    hasEffect(enemy, ['silence', 'curse'], { excludeConditional: true }) ||
    hasEffect(enemy, ['silence', 'curse']);
  const isAbilityReliant = (p: HeroAbilityProfile) =>
    Boolean(
      hasEffect(p, ['invulnerable', 'invisible']) ||
        (p.mobility === 'high' && p.primaryDamage === 'spirit') ||
        (p.primaryDamage === 'spirit' && p.burstSpirit && p.durability === 'squishy')
    );
  if (selfSilence && isAbilityReliant(enemy)) {
    const w = selfSilence.conditional ? 1 : selfSilence.upgradeOnly === '5AP' ? 1.5 : 2;
    addPos(
      w,
      `「${skillLabel(selfSilence, 'ja')}」（${HERO_EFFECT_LABELS[selfSilence.effect].ja}）で回避スキルや連携を封じられる`,
      `${skillLabel(selfSilence, 'en')} (${HERO_EFFECT_LABELS[selfSilence.effect].en}) stops their escape and combo`,
      'silence'
    );
  }
  if (enemySilence && isAbilityReliant(self)) {
    const w = enemySilence.conditional ? 1 : enemySilence.upgradeOnly === '5AP' ? 1.5 : 2;
    addNeg(
      w,
      `「${skillLabel(enemySilence, 'ja')}」（${HERO_EFFECT_LABELS[enemySilence.effect].ja}）で回避・主力スキルを封じられやすい`,
      `${skillLabel(enemySilence, 'en')} (${HERO_EFFECT_LABELS[enemySilence.effect].en}) locks out your defensive abilities`,
      'silence'
    );
  }

  // Rule 5: Innate Anti-Heal vs sustain healers/drainers
  const selfAntiHeal = hasEffect(self, 'anti_heal');
  const enemyAntiHeal = hasEffect(enemy, 'anti_heal');
  if (selfAntiHeal && enemy.sustain) {
    const w = !selfAntiHeal.upgradeOnly ? 2 : selfAntiHeal.upgradeOnly === '5AP' ? 1 : 1.5;
    addPos(
      w,
      `「${skillLabel(selfAntiHeal, 'ja')}」の回復阻害で相手の耐久・吸収を大きく削れる`,
      `Innate anti-heal from ${skillLabel(selfAntiHeal, 'en')} cuts through their sustain`,
      'anti_heal'
    );
  }
  if (enemyAntiHeal && self.sustain) {
    const w = !enemyAntiHeal.upgradeOnly ? 2 : enemyAntiHeal.upgradeOnly === '5AP' ? 1 : 1.5;
    addNeg(
      w,
      `「${skillLabel(enemyAntiHeal, 'ja')}」の回復阻害で回復・吸収が抑え込まれやすい`,
      `Innate anti-heal from ${skillLabel(enemyAntiHeal, 'en')} heavily weakens your sustain`,
      'anti_heal'
    );
  }

  // Rule 6: Invulnerable / Unstoppable / Debuff Cleanse vs delayed/dodgeable CC or DoTs
  const selfDelayedCC = hasHeavyDelayedCC(self);
  const enemyDelayedCC = hasHeavyDelayedCC(enemy);
  const selfEvadeCleanse = hasEvadeOrCleanse(self);
  const enemyEvadeCleanse = hasEvadeOrCleanse(enemy);
  if (selfDelayedCC && enemyEvadeCleanse) {
    addNeg(
      1.5,
      `遅延・回避可能な「${skillLabel(selfDelayedCC, 'ja')}」は「${skillLabel(enemyEvadeCleanse, 'ja')}」で対処されやすい`,
      `Delayed ${skillLabel(selfDelayedCC, 'en')} is easily dodged or cleansed by ${skillLabel(enemyEvadeCleanse, 'en')}`,
      'cleanse_dodge'
    );
  }
  if (enemyDelayedCC && selfEvadeCleanse) {
    addPos(
      1.5,
      `「${skillLabel(selfEvadeCleanse, 'ja')}」で遅延系「${skillLabel(enemyDelayedCC, 'ja')}」を回避・解除しやすい`,
      `${skillLabel(selfEvadeCleanse, 'en')} dodges or cleanses delayed ${skillLabel(enemyDelayedCC, 'en')}`,
      'cleanse_dodge'
    );
  }

  const selfDot = hasEffect(self, ['burn', 'bleed'], { baseOnly: true });
  const enemyDot = hasEffect(enemy, ['burn', 'bleed'], { baseOnly: true });
  const selfDotMit = hasEffect(self, ['debuff_cleanse', 'debuff_resist']);
  const enemyDotMit = hasEffect(enemy, ['debuff_cleanse', 'debuff_resist']);
  if (enemyDot && selfDotMit) {
    addPos(
      1,
      `「${skillLabel(selfDotMit, 'ja')}」で「${skillLabel(enemyDot, 'ja')}」の継続ダメージを軽減できる`,
      `${skillLabel(selfDotMit, 'en')} mitigates ${skillLabel(enemyDot, 'en')} DoT pressure`,
      'dot_resist'
    );
  }
  if (selfDot && enemyDotMit) {
    addNeg(
      1,
      `「${skillLabel(enemyDotMit, 'ja')}」で「${skillLabel(selfDot, 'ja')}」の継続ダメージを軽減されやすい`,
      `${skillLabel(enemyDotMit, 'en')} reduces your ${skillLabel(selfDot, 'en')} DoT pressure`,
      'dot_resist'
    );
  }

  // Rule 7: Non-targeted Immobilize vs high mobility / flight, and Slow Resist vs slow zoners
  const selfImmob = hasEffect(self, 'immobilize', {
    deliveries: ['skillshot', 'aoe_delayed', 'channel_cone'],
  });
  const enemyImmob = hasEffect(enemy, 'immobilize', {
    deliveries: ['skillshot', 'aoe_delayed', 'channel_cone'],
  });
  if (selfImmob && (enemy.mobility === 'high' || enemy.flight)) {
    const w = hasEvadeOrCleanse(enemy) ? 1.0 : 1.5;
    addPos(
      w,
      `「${skillLabel(selfImmob, 'ja')}」（移動不能）を当てれば機動力を制限できる`,
      `Landing ${skillLabel(selfImmob, 'en')} (Immobilize) restricts their mobility`,
      'immobilize'
    );
  }
  if (enemyImmob && (self.mobility === 'high' || self.flight)) {
    const w = hasEvadeOrCleanse(self) ? 1.0 : 1.5;
    addNeg(
      w,
      `「${skillLabel(enemyImmob, 'ja')}」（移動不能）に捕まると移動スキルを封じられる`,
      `Getting hit by ${skillLabel(enemyImmob, 'en')} (Immobilize) locks your movement`,
      'immobilize'
    );
  }

  const selfSlowResist = hasEffect(self, 'slow_resist', { baseOnly: true });
  const enemySlowResist = hasEffect(enemy, 'slow_resist', { baseOnly: true });
  if (selfSlowResist && hasDirectSlowOrZoneCC(enemy)) {
    addPos(
      1,
      `「${skillLabel(selfSlowResist, 'ja')}」のスロウ耐性で減速ゾーンを抜けやすい`,
      `${skillLabel(selfSlowResist, 'en')} slow resist helps ignore their slowing zones`,
      'slow_resist'
    );
  }
  if (enemySlowResist && hasDirectSlowOrZoneCC(self)) {
    addNeg(
      1,
      `「${skillLabel(enemySlowResist, 'ja')}」のスロウ耐性で減速ゾーニングが効きにくい`,
      `${skillLabel(enemySlowResist, 'en')} slow resist shrugs off your slows`,
      'slow_resist'
    );
  }

  // Rule 8: Flight / Verticality vs grounded melee / short range
  if (enemy.flight && (self.range === 'melee' || self.range === 'short')) {
    const w = self.mobility === 'high' || hasAerialPullOrGrasp(self) ? 1.5 : 3;
    addNeg(
      w,
      '空中戦に届きにくく一方的に削られやすい',
      'Hard to reach airborne threats; vulnerable to kiting',
      'flight'
    );
  }
  if (self.flight && (enemy.range === 'melee' || enemy.range === 'short')) {
    const w = enemy.mobility === 'high' || hasAerialPullOrGrasp(enemy) ? 1.5 : 3;
    addPos(
      w,
      '高度差で相手の近接・短射程圧力を無効化しやすい',
      'Verticality safely kites short-range and melee pressure',
      'flight'
    );
  }

  // Rule 9: Range gap (long vs melee)
  if (self.range === 'melee' && enemy.range === 'long') {
    const w = hasEffect(self, ['reflect', 'invulnerable'], { baseOnly: true }) || self.mobility === 'high' ? 1 : 2;
    addNeg(
      w,
      '射程差で接近前にハラスを受けやすい',
      'Long-range poke punishes approach before melee range',
      'range'
    );
  } else if (self.range === 'long' && enemy.range === 'melee') {
    const w = hasEffect(enemy, ['reflect', 'invulnerable'], { baseOnly: true }) || enemy.mobility === 'high' ? 1 : 2;
    addPos(
      w,
      '射程外から一方的に削って有利を取れる',
      'Range advantage pokes down melee approach cleanly',
      'range'
    );
  }

  // Rule 10: Heavy melee diver vs squishy low-mobility backliner
  if (enemy.meleeHeavy && enemy.mobility !== 'low' && self.durability === 'squishy' && self.mobility === 'low') {
    addNeg(
      1.5,
      '機動力のある強近接バーストが危険（パリィ意識＆プロテスト推奨）',
      'High-mobility melee burst is dangerous; watch parry timing or buy Rebuttal',
      'melee_dive'
    );
  }
  if (self.meleeHeavy && self.mobility !== 'low' && enemy.durability === 'squishy' && enemy.mobility === 'low') {
    addPos(
      1.5,
      '機動力の低い後衛へ近接バーストで詰め寄りやすい',
      'Easy to close in and burst low-mobility backliners with melee',
      'melee_dive'
    );
  }

  // Rule 11: Stealth / high-mobility dive assassin vs squishy low-mobility caster
  const selfDivePressure = Boolean(
    (hasEffect(self, 'invisible', { baseOnly: true }) || self.mobility === 'high') &&
      (self.sustainedGun || self.burstSpirit)
  );
  const enemyDivePressure = Boolean(
    (hasEffect(enemy, 'invisible', { baseOnly: true }) || enemy.mobility === 'high') &&
      (enemy.sustainedGun || enemy.burstSpirit)
  );
  if (enemyDivePressure && self.durability === 'squishy' && self.mobility === 'low') {
    const invSkill = hasEffect(enemy, 'invisible', { baseOnly: true });
    addNeg(
      1.5,
      invSkill
        ? `「${skillLabel(invSkill, 'ja')}」からの奇襲・高機動ダイブで狙われやすい`
        : '高機動ダイブで逃げ場が少なく、先に詰められやすい',
      invSkill
        ? `Stealth ambushes from ${skillLabel(invSkill, 'en')} strongly threaten your low mobility`
        : 'High-mobility divers punish your low escape options',
      'dive_pressure'
    );
  }
  if (selfDivePressure && enemy.durability === 'squishy' && enemy.mobility === 'low') {
    const invSkill = hasEffect(self, 'invisible', { baseOnly: true });
    addPos(
      1.5,
      invSkill
        ? `「${skillLabel(invSkill, 'ja')}」からの奇襲で低機動な後衛を落としやすい`
        : '機動力差を活かして低機動な相手へ仕掛けやすい',
      invSkill
        ? `Stealth ambushes with ${skillLabel(invSkill, 'en')} punish low-mobility targets`
        : 'Mobility advantage lets you pressure low-escape targets',
      'dive_pressure'
    );
  }

  // Rule 12: Buff drain (Nurse Harrow) vs barrier/buff-heavy heroes
  if (self.buffDrain && hasBarrierOrBuffKit(enemy)) {
    addPos(
      1.5,
      'ヒルによるバフ時間削減でバリア・強化スキルを崩せる',
      'Buff-duration drain strips value from their barriers and buffs',
      'buff_drain'
    );
  }
  if (enemy.buffDrain && hasBarrierOrBuffKit(self)) {
    addNeg(
      1.5,
      'バフ時間削減でバリア・強化スキルの維持が崩されやすい',
      'Buff-duration drain cuts down your barrier and buff uptime',
      'buff_drain'
    );
  }

  return {
    delta: Math.round(score * 10) / 10,
    reasonJa:
      score >= 2
        ? bestPos.ja || 'スキル構成と射程の噛み合いで主導権を握りやすい'
        : score <= -2
          ? bestNeg.ja || '強みを消されやすい不利対面（対策優先）'
          : bestNeg.w > bestPos.w
            ? bestNeg.ja || '序盤の被弾に注意すれば互角に戦える'
            : bestPos.ja || '立ち回りとアイテム次第で十分五分に戦える',
    reasonEn:
      score >= 2
        ? bestPos.en || 'Skill kit and range favor your lane and skirmishes'
        : score <= -2
          ? bestNeg.en || 'Tough kit matchup; prioritize counter items early'
          : bestNeg.w > bestPos.w
            ? bestNeg.en || 'Even overall; watch their key punish abilities'
            : bestPos.en || 'Skill-dependent matchup with solid counterplay',
    interactionTags: Array.from(tagSet),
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
  const selfProfile = getProfile(selfHeroId);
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
    const enemyProfile = getProfile(enemyId);
    const enemyRole = getHeroRoleProfile(enemyId);
    const evalRes = evaluatePair(selfProfile, enemyProfile);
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

    const baseReason = lang === 'en' ? evalRes.reasonEn : evalRes.reasonJa;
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
      score: Math.round(effectiveScore * 10) / 10,
      reason: `${baseReason}${fedSuffix}`,
      keyCounterName: keyCounter ? keyCounter.name : null,
      keyCounterCost: keyCounter ? keyCounter.cost : null,
      keyEffects: getHeroKeyMechanicBadges(enemyId, lang, 3),
      interactionTags: evalRes.interactionTags,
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
