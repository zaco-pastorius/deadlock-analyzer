import {
  COUNTER_ITEM_COLUMNS,
  COUNTER_ITEM_LIFT_BY_ENEMY,
  COUNTER_ITEM_PICK_BY_HERO,
} from '../data/counterItemStats';
import { BUILTIN_HEROES } from '../data/heroes';
import { getHeroRoleProfile } from '../data/heroProfiles';
import type {
  HeroItemStatsSnapshot,
  HeroRoleKey,
  ItemDictionaryEntry,
} from '../types/deadlock';
import { isItemUsableByHero } from './deadlockLogic';
import type { TabEnemyBuildSignal } from './hudScanner';

export type HeroThreatTag =
  | 'heal'
  | 'cc'
  | 'spirit'
  | 'weapon'
  | 'melee'
  | 'tank'
  | 'air_channel'
  | 'dive';

export interface OverlayHeroOption {
  id: number;
  ja: string;
  en: string;
  imageUrl?: string;
  tags: HeroThreatTag[];
}

export interface DangerMeterAxis {
  key: 'heal' | 'cc' | 'spirit' | 'weapon';
  label: string;
  count: number;
  pct: number;
  level: 'low' | 'mid' | 'high';
}

export interface EnemyDangerMeter {
  axes: DangerMeterAxis[];
  summaryLabel: string;
}

export type OverlayItemStage = 'early' | 'mid' | 'late';
export type OverlayGameStage = 'all' | OverlayItemStage;

export interface OverlayCounterItem {
  itemId?: number;
  name: string;
  enName: string;
  cost: number;
  tier: 1 | 2 | 3 | 4;
  stage: OverlayItemStage;
  category: 'weapon' | 'vitality' | 'spirit';
  typeLabel: string;
  /** What the item is for against this lineup, in a word or two (e.g. "Anti-heal"). */
  purposeLabel: string;
  reason: string;
  score: number;
  matchedEnemyNames: string[];
  threatHits: number;
  imageUrl?: string;
  isFirstBuy?: boolean;
  boostedByTab?: boolean;
  /** Answers an enemy who is on a kill streak. */
  boostedByStreak?: boolean;
}

export interface OverlayStageGroup {
  stage: OverlayItemStage;
  label: string;
  costHint: string;
  items: OverlayCounterItem[];
}

export interface OverlayCounterResult {
  recommendations: OverlayCounterItem[];
  stages: OverlayStageGroup[];
  excludedCount: number;
  selfRoleLabel: string | null;
  dangerMeter: EnemyDangerMeter;
}

interface OverlayCounterCatalogEntry {
  itemId?: number;
  jaName: string;
  enName: string;
  fallbackEnNames?: string[];
  cost: number;
  category: 'weapon' | 'vitality' | 'spirit';
  tags: HeroThreatTag[];
  roleWeights: Partial<Record<HeroRoleKey, number>>;
  typeJa: string;
  typeEn: string;
  reasonJa: string;
  reasonEn: string;
  isFirstBuy?: boolean;
}

const THREAT_PURPOSE_LABELS: Record<HeroThreatTag, { ja: string; en: string }> = {
  heal: { ja: '回復対策', en: 'Anti-heal' },
  cc: { ja: 'CC対策', en: 'Anti-CC' },
  spirit: { ja: 'スピリット対策', en: 'Anti-spirit' },
  weapon: { ja: '銃対策', en: 'Anti-gun' },
  melee: { ja: '近接対策', en: 'Anti-melee' },
  tank: { ja: 'タンク対策', en: 'Anti-tank' },
  air_channel: { ja: '空中・詠唱対策', en: 'Anti-air/channel' },
  dive: { ja: '飛び込み対策', en: 'Anti-dive' },
};

const ROLE_SHORT_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'M1 Carry',
  objective_pusher: 'Split Pusher',
  spirit_burst: 'Spirit Nuker / Carry',
  frontline_bruiser: 'Frontliner',
  assassin_pick: 'Assassin',
  support_initiator: 'Support',
};

/**
 * Curated threat tags covering all 44 builtin heroes, aligned with Deadlock kits
 * and ENEMY_THREAT_RULES in deadlockLogic.ts.
 */
export const HERO_THREAT_TAGS_BY_ID: Record<number, HeroThreatTag[]> = {
  1: ['weapon', 'spirit', 'heal'], // Infernus (burn/sustain/M1 carry)
  2: ['spirit', 'cc', 'air_channel'], // Seven (stun/ult channel)
  3: ['weapon', 'air_channel'], // Vindicta (flight sniper)
  4: ['heal', 'spirit'], // Lady Geist (life drain/spirit burst)
  6: ['heal', 'cc', 'weapon', 'melee', 'tank'], // Abrams (sustain bruiser/charge CC/melee)
  7: ['weapon', 'cc', 'dive'], // Wraith (M1 carry/teleport/telekinesis ult)
  8: ['heal', 'weapon', 'spirit', 'tank'], // McGinnis (heal aura/turrets/gun/tanky)
  10: ['cc', 'spirit', 'weapon'], // Paradox (swap CC/burst)
  11: ['cc', 'heal', 'spirit', 'tank', 'air_channel'], // Dynamo (Black Hole/heal/tank)
  12: ['heal', 'cc', 'spirit', 'tank'], // Kelvin (dome heal/slow/beam/tank)
  13: ['weapon', 'cc', 'dive'], // Haze (sleep/bullet dance/stealth dive)
  14: ['cc', 'weapon', 'dive'], // Holliday (lasso/jump pad/crackshot)
  15: ['cc', 'spirit', 'air_channel'], // Bebop (hook/bomb/hyper beam)
  16: ['heal', 'spirit', 'melee', 'dive'], // Calico (melee dive assassin/sustain)
  17: ['spirit', 'air_channel'], // Grey Talon (flight/owl/spirit burst)
  18: ['heal', 'cc', 'tank', 'dive'], // Mo & Krill (scorn heal/combo lockdown/tank)
  19: ['heal', 'weapon', 'spirit', 'tank', 'dive'], // Shiv (knife bleed/bloodletting/rage dive)
  20: ['heal', 'cc', 'weapon', 'air_channel'], // Ivy (gun/stone form/air drop/tether heal)
  25: ['weapon', 'cc', 'tank', 'dive'], // Warden (binding word/gun frontline)
  27: ['heal', 'spirit', 'melee', 'dive'], // Yamato (slash burst/immortal ult)
  31: ['cc', 'spirit', 'dive', 'air_channel'], // Lash (aerial slam/ult throw)
  35: ['heal', 'cc', 'spirit', 'melee', 'tank'], // Viscous (cube heal/ball CC/punch)
  50: ['spirit', 'dive'], // Pocket (affliction burst/cloak dive)
  52: ['weapon', 'spirit', 'cc'], // Mirage (tornado/djinn mark burst)
  58: ['weapon', 'dive', 'cc'], // Vyper (high-ROF slide dive / petrifying bola)
  60: ['spirit', 'cc'], // Sinclair (rabbit hex / bolt spirit)
  63: ['spirit', 'dive', 'cc'], // Mina (burst dive / Nox Nostra silence)
  64: ['weapon', 'heal', 'melee', 'dive', 'cc'], // Drifter (stalker lifesteal / rend silence)
  65: ['weapon', 'cc', 'spirit'], // Venator (anti-heal grenade / gutshot stun / snap trap)
  66: ['heal', 'spirit', 'tank', 'cc'], // Victor (high sustain tank / revive stun)
  67: ['heal', 'cc', 'spirit'], // Paige (support barrier / immobilize / rallying charge stun)
  69: ['cc', 'spirit'], // The Doorman (luggage cart / hotel guest)
  72: ['weapon', 'melee', 'tank', 'dive', 'cc'], // Billy (melee brawler / knockups / chain gang)
  76: ['spirit', 'weapon', 'cc'], // Graves (pusher / grasping hands immobilize)
  77: ['spirit', 'dive', 'cc'], // Apollo (riposte / Itani Lo Sahn freeze & anti-heal)
  78: ['spirit', 'cc', 'air_channel'], // Deadman Danny (jetpack / grab slam)
  79: ['heal', 'cc', 'spirit'], // Rem (support heal / naptime sleep)
  80: ['weapon', 'heal', 'dive', 'cc'], // Silver (werewolf carry / tail whack disarm / entangling bola)
  81: ['spirit', 'heal', 'cc'], // Celeste (dazzling trick silence / sky beam)
  84: ['weapon', 'spirit', 'tank', 'cc'], // Rat King (banner slow immunity / knockup / swarm)
  85: ['spirit', 'cc'], // Solomon (zone spirit / delayed queen stun / rook immobilize)
  86: ['spirit', 'cc'], // Violet (still life stun / abstract landscape silence)
  87: ['heal', 'spirit', 'cc', 'air_channel'], // Nurse Harrow (dedicated healer / channeled fear ult)
  88: ['spirit', 'cc', 'melee'], // Baba (brew silence / feed the birds curse / knockup melee)
};

function fallbackTagsForHero(heroId: number): HeroThreatTag[] {
  const role = getHeroRoleProfile(heroId).role;
  switch (role) {
    case 'gun_carry':
      return ['weapon'];
    case 'objective_pusher':
      return ['weapon', 'spirit'];
    case 'spirit_burst':
      return ['spirit'];
    case 'frontline_bruiser':
      return ['heal', 'cc'];
    case 'assassin_pick':
      return ['dive', 'weapon'];
    case 'support_initiator':
      return ['heal', 'cc'];
  }
}

export function getHeroThreatTags(heroId: number): HeroThreatTag[] {
  return HERO_THREAT_TAGS_BY_ID[heroId] || fallbackTagsForHero(heroId);
}

function parseBilingualName(raw: string | undefined, fallbackJa: string, fallbackEn: string): { ja: string; en: string } {
  if (!raw || !raw.trim()) {
    return { ja: fallbackJa, en: fallbackEn };
  }
  const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(raw.trim());
  if (m) {
    return {
      ja: m[1].trim() || fallbackJa,
      en: m[2].trim() || fallbackEn,
    };
  }
  return { ja: raw.trim(), en: fallbackEn || raw.trim() };
}

export function resolveOverlayHeroList(
  heroMap?: Record<number, string> | null,
  heroImageMap?: Record<number, string> | null,
  playableHeroIds?: number[] | null
): OverlayHeroOption[] {
  const seen = new Set<number>();
  const list: OverlayHeroOption[] = [];

  for (const h of BUILTIN_HEROES) {
    seen.add(h.id);
    list.push({
      id: h.id,
      ja: h.ja,
      en: h.en,
      imageUrl: heroImageMap?.[h.id],
      tags: getHeroThreatTags(h.id),
    });
  }

  if (heroMap && Array.isArray(playableHeroIds) && playableHeroIds.length > 0) {
    const playableSet = new Set(
      playableHeroIds.filter((id) => Number.isFinite(id) && id > 0)
    );
    for (const [idStr, label] of Object.entries(heroMap)) {
      const id = Number(idStr);
      if (!Number.isFinite(id) || id <= 0 || seen.has(id) || !playableSet.has(id)) continue;
      const parsed = parseBilingualName(label, label, label);
      list.push({
        id,
        ja: parsed.ja,
        en: parsed.en,
        imageUrl: heroImageMap?.[id],
        tags: getHeroThreatTags(id),
      });
    }
  }

  return list;
}

const OVERLAY_COUNTER_CATALOG: OverlayCounterCatalogEntry[] = [
  // ===== Anti-heal =====
  {
    itemId: 2603935618,
    jaName: 'ヒールベイン',
    enName: 'Healbane',
    cost: 1600,
    category: 'vitality',
    tags: ['heal'],
    roleWeights: { frontline_bruiser: 28, spirit_burst: 28, support_initiator: 28, assassin_pick: 22, gun_carry: 14, objective_pusher: 14 },
    typeJa: '回復阻害',
    typeEn: 'Anti-Heal',
    reasonJa: '1,600ソウルからスキル命中で回復-35%＋キル時回復',
    reasonEn: 'Affordable 1,600 anti-heal (-35%) on spirit damage + heal on kill',
    isFirstBuy: true,
  },
  {
    itemId: 3696726732,
    jaName: 'トキシックバレット',
    enName: 'Toxic Bullets',
    cost: 3200,
    category: 'weapon',
    tags: ['heal', 'tank'],
    roleWeights: { gun_carry: 34, objective_pusher: 30, assassin_pick: 28, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
    typeJa: '回復阻害・対タンク',
    typeEn: 'Anti-Heal / Tank',
    reasonJa: '通常射撃で割合HP出血と回復阻害-40%を継続付与',
    reasonEn: 'Applies % HP bleed and -40% healing reduction on gun hits',
    isFirstBuy: true,
  },
  {
    itemId: 3144988365,
    jaName: 'ディケイ',
    enName: 'Decay',
    cost: 3200,
    category: 'spirit',
    tags: ['heal', 'tank'],
    roleWeights: { spirit_burst: 30, support_initiator: 26, assassin_pick: 22, frontline_bruiser: 22, objective_pusher: 12, gun_carry: 8 },
    typeJa: '回復阻害・割合削り',
    typeEn: 'Anti-Heal / %HP',
    reasonJa: '対象に回復阻害-55%と現在HP割合の継続ダメージを付与',
    reasonEn: 'Inflicts -55% anti-heal plus % current HP damage over time',
  },
  {
    itemId: 2037039379,
    jaName: 'インヒビター',
    enName: 'Inhibitor',
    cost: 6400,
    category: 'vitality',
    tags: ['heal', 'weapon'],
    roleWeights: { frontline_bruiser: 24, gun_carry: 22, objective_pusher: 22, support_initiator: 14, assassin_pick: 14, spirit_burst: 10 },
    typeJa: '回復阻害＋火力減',
    typeEn: 'Anti-Heal & Shrink',
    reasonJa: '射撃で回復-40%と敵与ダメ-30%を同時付与',
    reasonEn: 'Bullets reduce enemy healing by 40% and damage by 30%',
  },
  {
    itemId: 3884003354,
    jaName: 'クリップリングショット',
    enName: 'Crippling Headshot',
    cost: 6400,
    category: 'weapon',
    tags: ['heal', 'tank'],
    roleWeights: { gun_carry: 24, assassin_pick: 22, objective_pusher: 18, frontline_bruiser: 10, spirit_burst: 6, support_initiator: 6 },
    typeJa: 'HS耐性減・阻害',
    typeEn: 'HS Shred & Anti-Heal',
    reasonJa: 'HSで耐性低下と回復阻害-40%を同時付与',
    reasonEn: 'Headshots shred resistances and apply -40% anti-heal',
  },
  {
    itemId: 343572757,
    jaName: 'スピリットバーン',
    enName: 'Spirit Burn',
    cost: 6400,
    category: 'spirit',
    tags: ['heal'],
    roleWeights: { spirit_burst: 26, support_initiator: 18, frontline_bruiser: 14, assassin_pick: 14, objective_pusher: 10, gun_carry: 4 },
    typeJa: '範囲回復阻害',
    typeEn: 'AoE Anti-Heal',
    reasonJa: '短時間に大きなスキルダメージを与えると回復阻害-70%の炎上を付与',
    reasonEn: 'Heavy spirit burst ignites the target with a -70% healing burn',
  },

  // ===== Weapon defense =====
  {
    jaName: 'コロッシブバレル',
    enName: 'Rusted Barrel',
    cost: 800,
    category: 'spirit',
    tags: ['weapon'],
    roleWeights: { support_initiator: 26, spirit_burst: 24, frontline_bruiser: 18, assassin_pick: 16, objective_pusher: 14, gun_carry: 12 },
    typeJa: '連射低下(序盤)',
    typeEn: 'Early Fire Rate Slow',
    reasonJa: '800枠アクティブで敵の連射速度を-32%し、弾耐性も下げる',
    reasonEn: '800-soul active cuts enemy fire rate by 32% and lowers bullet resist',
  },
  {
    jaName: 'バトルベスト',
    enName: 'Battle Vest',
    cost: 1600,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { gun_carry: 28, objective_pusher: 26, frontline_bruiser: 28, assassin_pick: 22, support_initiator: 14, spirit_burst: 12 },
    typeJa: '弾耐性＋武器火力',
    typeEn: 'Bullet Resist + Damage',
    reasonJa: '1,600枠で弾耐性を確保し、HP65%以上なら武器火力と連射も伸びる',
    reasonEn: '1,600 staple with bullet resist, plus weapon damage and fire rate above 65% HP',
  },
  {
    jaName: 'ウェポンシールド',
    enName: 'Weapon Shielding',
    fallbackEnNames: ['Bullet Armor'],
    cost: 1600,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { spirit_burst: 24, support_initiator: 24, gun_carry: 22, objective_pusher: 22, frontline_bruiser: 20, assassin_pick: 20 },
    typeJa: '自動弾丸バリア',
    typeEn: 'Auto Bullet Barrier',
    reasonJa: '大きな銃ダメージを受けるたびに自動で物理バリアを展開',
    reasonEn: 'Triggers an automatic bullet barrier when taking heavy gun burst',
    isFirstBuy: true,
  },
  {
    itemId: 1925087134,
    jaName: 'サプレッサー',
    enName: 'Suppressor',
    cost: 1600,
    category: 'spirit',
    tags: ['weapon'],
    roleWeights: { spirit_burst: 26, support_initiator: 26, frontline_bruiser: 18, objective_pusher: 14, assassin_pick: 14, gun_carry: 8 },
    typeJa: '連射低下',
    typeEn: 'Fire Rate Slow',
    reasonJa: 'スキル命中で敵の連射速度-28%を付与',
    reasonEn: 'Spirit hits slow enemy fire rate by 28%',
  },
  {
    itemId: 3361075077,
    jaName: 'リターンファイア',
    enName: 'Return Fire',
    cost: 1600,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { frontline_bruiser: 22, support_initiator: 14, objective_pusher: 12, spirit_burst: 10, gun_carry: 8, assassin_pick: 8 },
    typeJa: '弾丸反射',
    typeEn: 'Bullet Reflect',
    reasonJa: '被弾時に弾丸ダメージを反射して連射キャリーを牽制',
    reasonEn: 'Reflects bullet damage back at rapid-fire attackers',
  },
  {
    itemId: 1378931225,
    jaName: 'メタルスキン',
    enName: 'Metal Skin',
    cost: 3200,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { frontline_bruiser: 28, spirit_burst: 22, support_initiator: 22, assassin_pick: 18, objective_pusher: 16, gun_carry: 14 },
    typeJa: '弾丸無効',
    typeEn: 'Bullet Immune',
    reasonJa: '発動中は弾丸ダメージを完全無効化',
    reasonEn: 'Blocks all incoming bullet damage while active',
  },
  {
    jaName: 'バレットレジリエンス',
    enName: 'Bullet Resilience',
    fallbackEnNames: ['Improved Bullet Armor'],
    cost: 3200,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { frontline_bruiser: 26, gun_carry: 24, objective_pusher: 24, assassin_pick: 18, support_initiator: 16, spirit_burst: 14 },
    typeJa: '高弾丸耐性',
    typeEn: 'Bullet Resist',
    reasonJa: '常時高い弾丸耐性を確保し、アクティブ枠を使わず対銃耐久を強化',
    reasonEn: 'Passive high bullet resistance without using an active slot',
  },
  {
    itemId: 2061878743,
    jaName: 'ディスアームヘックス',
    enName: 'Disarming Hex',
    cost: 3200,
    category: 'spirit',
    tags: ['weapon'],
    roleWeights: { spirit_burst: 28, support_initiator: 30, assassin_pick: 24, objective_pusher: 18, frontline_bruiser: 16, gun_carry: 10 },
    typeJa: '武装解除',
    typeEn: 'Disarm',
    reasonJa: '敵ガンキャリーの通常射撃を封じて無力化',
    reasonEn: 'Disarms enemy weapon carries and lowers bullet resist',
  },
  {
    itemId: 3491236900,
    jaName: 'プレートアーマー',
    enName: 'Plated Armor',
    cost: 6400,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { frontline_bruiser: 26, gun_carry: 22, objective_pusher: 20, spirit_burst: 14, support_initiator: 14, assassin_pick: 12 },
    typeJa: '弾丸対策防具',
    typeEn: 'Bullet Armor',
    reasonJa: '弾丸ダメとオンヒット効果を確率で無効化',
    reasonEn: 'Chance to deflect incoming bullets and on-hit effects',
  },
  {
    itemId: 1250307611,
    jaName: 'ジャガーノート',
    enName: 'Juggernaut',
    cost: 6400,
    category: 'vitality',
    tags: ['weapon', 'melee'],
    roleWeights: { frontline_bruiser: 24, objective_pusher: 14, support_initiator: 14, gun_carry: 10, spirit_burst: 8, assassin_pick: 8 },
    typeJa: '被弾時の連射低下',
    typeEn: 'Fire Rate Slow on Hit',
    reasonJa: '撃ってきた敵の連射速度を-40%し、近接耐性とスロウ耐性も得る',
    reasonEn: 'Enemies that shoot you lose 40% fire rate; adds melee and slow resist',
  },

  // ===== Spirit defense =====
  {
    jaName: 'スピリットシールド',
    enName: 'Spirit Shielding',
    fallbackEnNames: ['Spirit Armor', "Enchanter's Emblem"],
    cost: 1600,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { gun_carry: 26, objective_pusher: 26, spirit_burst: 24, frontline_bruiser: 24, assassin_pick: 24, support_initiator: 24 },
    typeJa: '自動スピリットバリア',
    typeEn: 'Auto Spirit Barrier',
    reasonJa: '大きなスキルダメージを受けるたびに自動でバリアを展開',
    reasonEn: 'Triggers an automatic barrier when taking heavy spirit burst',
    isFirstBuy: true,
  },
  {
    jaName: '妖術師の紋章',
    enName: "Enchanter's Emblem",
    fallbackEnNames: ["Enchanter's Barrier", 'Spirit Armor'],
    cost: 1600,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { spirit_burst: 28, support_initiator: 26, frontline_bruiser: 24, assassin_pick: 22, objective_pusher: 20, gun_carry: 18 },
    typeJa: 'スピリット耐性＋CD',
    typeEn: 'Spirit Resist + CDR',
    reasonJa: '1,600枠でスピリット耐性を確保し、HP65%以上ならスピリット力とCD短縮も得る',
    reasonEn: '1,600 staple with spirit resist, plus spirit power and cooldown reduction above 65% HP',
  },
  {
    jaName: 'ヒーリングロケット',
    enName: 'Restorative Locket',
    cost: 1600,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { support_initiator: 26, frontline_bruiser: 18, spirit_burst: 16, objective_pusher: 6, gun_carry: 6, assassin_pick: 6 },
    typeJa: 'スキル反応回復',
    typeEn: 'Ability-Stack Heal',
    reasonJa: '敵のスキル使用でスタックを溜め、瞬間回復とスタミナ補充に変える',
    reasonEn: 'Charges off nearby enemy ability casts for burst heal and stamina',
  },
  {
    jaName: 'スピリットドレイン',
    enName: 'Spirit Sap',
    cost: 1600,
    category: 'spirit',
    tags: ['spirit'],
    roleWeights: { spirit_burst: 24, support_initiator: 24, assassin_pick: 20, frontline_bruiser: 14, objective_pusher: 12, gun_carry: 8 },
    typeJa: 'スピリット弱体',
    typeEn: 'Spirit Drain',
    reasonJa: '敵メイジのスピリット力と耐性を奪い、序中盤のスキル火力を削ぐ',
    reasonEn: 'Drains enemy spirit power and spirit resist during lane/mid skirmishes',
  },
  {
    jaName: 'スピリットレジリエンス',
    enName: 'Spirit Resilience',
    fallbackEnNames: ['Improved Spirit Armor'],
    cost: 3200,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { frontline_bruiser: 30, gun_carry: 28, objective_pusher: 28, assassin_pick: 24, spirit_burst: 24, support_initiator: 24 },
    typeJa: '高スピリット耐性',
    typeEn: 'Spirit Resist',
    reasonJa: '3,200枠で大幅なスピリット耐性を確保する中盤の対スキル最強定番',
    reasonEn: 'Mid-game staple granting heavy passive spirit resistance vs casters',
  },
  {
    itemId: 619484391,
    jaName: 'サイレンスウェーブ',
    enName: 'Silence Wave',
    cost: 3200,
    category: 'spirit',
    tags: ['spirit', 'cc'],
    roleWeights: { spirit_burst: 30, support_initiator: 28, assassin_pick: 24, frontline_bruiser: 16, objective_pusher: 14, gun_carry: 10 },
    typeJa: '範囲沈黙',
    typeEn: 'AoE Silence',
    reasonJa: '敵のスキル連打とバーストコンボを強制停止',
    reasonEn: 'Silences targets to shut down spirit burst combos',
  },
  {
    itemId: 1414025773,
    jaName: 'カウンタースペル',
    enName: 'Counterspell',
    cost: 3200,
    category: 'vitality',
    tags: ['spirit', 'cc'],
    roleWeights: { frontline_bruiser: 24, assassin_pick: 26, spirit_burst: 22, objective_pusher: 18, gun_carry: 16, support_initiator: 16 },
    typeJa: 'パリィ無効化',
    typeEn: 'Spell Parry',
    reasonJa: '核ウルトや高倍率スキル・CCをタイミングよくパリィして無効化',
    reasonEn: 'Parry key enemy ultimates, heavy spirit hits, and CC spells',
    isFirstBuy: true,
  },
  {
    itemId: 1955841979,
    jaName: 'スペルブレイカー',
    enName: 'Spellbreaker',
    cost: 6400,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { frontline_bruiser: 26, gun_carry: 22, objective_pusher: 22, assassin_pick: 16, support_initiator: 16, spirit_burst: 14 },
    typeJa: 'スピリット防具',
    typeEn: 'Spirit Guard',
    reasonJa: '高威力スキル被弾を大幅カットして即死回避',
    reasonEn: 'Reduces heavy spirit bursts and grants debuff resist',
  },
  {
    itemId: 1113837674,
    jaName: 'サイレンサー',
    enName: 'Silencer',
    cost: 6400,
    category: 'weapon',
    tags: ['spirit', 'cc'],
    roleWeights: { gun_carry: 32, objective_pusher: 28, assassin_pick: 24, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
    typeJa: '沈黙(武器)',
    typeEn: 'Silence (Weapon)',
    reasonJa: '武器火力を伸ばしつつ敵のスキル・CCを遮断',
    reasonEn: 'Gun hits silence enemies to stop bursts and CC chains',
  },
  {
    itemId: 3028234315,
    jaName: 'ウィッチメイル',
    enName: 'Witchmail',
    cost: 6400,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { frontline_bruiser: 24, support_initiator: 20, spirit_burst: 16, objective_pusher: 10, assassin_pick: 10, gun_carry: 6 },
    typeJa: '対スピリットCD短縮',
    typeEn: 'CD on Spirit Hit',
    reasonJa: 'スピリット被弾のたびにCD短縮で反撃回転UP',
    reasonEn: 'Taking spirit damage reduces your ability cooldowns',
  },

  // ===== CC / Aerial / Mobility =====
  {
    jaName: 'エクストラスタミナ',
    enName: 'Extra Stamina',
    cost: 800,
    category: 'vitality',
    tags: ['cc', 'dive'],
    roleWeights: { gun_carry: 24, objective_pusher: 24, spirit_burst: 22, assassin_pick: 22, frontline_bruiser: 20, support_initiator: 20 },
    typeJa: '回避機動(序盤)',
    typeEn: 'Early Dodge Mobility',
    reasonJa: '800枠でダッシュ回数を増やし、拘束スキルや突進を回避',
    reasonEn: '800-soul stamina boost to dash out of roots, hooks, and dives early',
  },
  {
    jaName: 'リアクティブバリア',
    enName: 'Reactive Barrier',
    cost: 1600,
    category: 'vitality',
    tags: ['cc'],
    roleWeights: { gun_carry: 28, objective_pusher: 26, spirit_burst: 26, frontline_bruiser: 26, assassin_pick: 24, support_initiator: 24 },
    typeJa: '被CC自動バリア',
    typeEn: 'Auto CC Barrier',
    reasonJa: 'スタンや移動不能を受けると自動で大バリアが張り、序中盤の即死を防止',
    reasonEn: 'Grants a large automatic barrier when stunned or rooted in early/mid game',
    isFirstBuy: true,
  },
  {
    jaName: 'デバフリデューサー',
    enName: 'Debuff Reducer',
    cost: 1600,
    category: 'vitality',
    tags: ['cc', 'spirit'],
    roleWeights: { gun_carry: 24, objective_pusher: 24, frontline_bruiser: 24, spirit_burst: 22, assassin_pick: 22, support_initiator: 22 },
    typeJa: '状態異常短縮',
    typeEn: 'Debuff Resist',
    reasonJa: '1,600枠でスタン・沈黙・継続ダメの効果時間を短縮（中盤解除枠へ進化）',
    reasonEn: 'Cuts stun, silence, and DoT durations for 1,600 and upgrades into cleanse',
  },
  {
    jaName: 'ガーディアンワード',
    enName: 'Guardian Ward',
    cost: 1600,
    category: 'vitality',
    tags: ['cc', 'spirit'],
    roleWeights: { support_initiator: 28, frontline_bruiser: 16, spirit_burst: 14, objective_pusher: 6, gun_carry: 6, assassin_pick: 6 },
    typeJa: '味方バリア＆加速',
    typeEn: 'Shield & Speed Save',
    reasonJa: '1,600枠で自分または味方に弾・スピリットバリア＋加速を付与',
    reasonEn: '1,600 active granting bullet/spirit barrier and speed boost to save targets',
  },
  {
    jaName: 'ウィングブーツ',
    enName: 'Enduring Speed',
    cost: 1600,
    category: 'vitality',
    tags: ['dive', 'cc'],
    roleWeights: { gun_carry: 24, objective_pusher: 24, frontline_bruiser: 24, spirit_burst: 20, support_initiator: 20, assassin_pick: 18 },
    typeJa: 'スロウ耐性＆機動力',
    typeEn: 'Slow Resist & Speed',
    reasonJa: 'スロウ耐性と移動速度でダイバーから距離を取りつつ位置取りを維持',
    reasonEn: 'Slow resist and movement speed to kite divers and escape slows',
  },
  {
    itemId: 1813726886,
    jaName: 'スロウヘックス',
    enName: 'Slowing Hex',
    cost: 1600,
    category: 'spirit',
    tags: ['dive', 'air_channel'],
    roleWeights: { spirit_burst: 28, support_initiator: 28, assassin_pick: 24, frontline_bruiser: 18, objective_pusher: 16, gun_carry: 10 },
    typeJa: '移動封じ',
    typeEn: 'Mobility Lock',
    reasonJa: '1,600枠で高機動ヒーローの移動スキルを封印',
    reasonEn: 'Locks down enemy movement skills for only 1,600 souls',
  },
  {
    jaName: 'スロウバレット',
    enName: 'Slowing Bullets',
    cost: 1600,
    category: 'weapon',
    tags: ['dive'],
    roleWeights: { gun_carry: 28, objective_pusher: 26, assassin_pick: 20, frontline_bruiser: 14, spirit_burst: 6, support_initiator: 6 },
    typeJa: '射撃スロウ(武器)',
    typeEn: 'Bullet Slow',
    reasonJa: '1,600武器枠で射撃命中に移動スロウを付与しダイバーを足止め',
    reasonEn: '1,600 weapon counter slowing mobile divers and dashers on bullet hits',
  },
  {
    jaName: 'ミスティックスロウ',
    enName: 'Mystic Slow',
    cost: 1600,
    category: 'spirit',
    tags: ['dive'],
    roleWeights: { spirit_burst: 24, support_initiator: 24, frontline_bruiser: 16, objective_pusher: 14, assassin_pick: 14, gun_carry: 8 },
    typeJa: 'スキルスロウ',
    typeEn: 'Spirit Slow',
    reasonJa: 'スキル命中で移動速度を-24%し、ダイバーの接近と離脱を妨げる',
    reasonEn: 'Spirit damage slows movement by 24% to hinder divers going in or out',
  },
  {
    jaName: 'ディスペルマジック',
    enName: 'Dispel Magic',
    fallbackEnNames: ['Debuff Remover'],
    cost: 3200,
    category: 'vitality',
    tags: ['cc', 'spirit'],
    roleWeights: { gun_carry: 28, objective_pusher: 28, support_initiator: 26, frontline_bruiser: 24, assassin_pick: 22, spirit_burst: 22 },
    typeJa: 'デバフ解除',
    typeEn: 'Cleanse',
    reasonJa: 'スロウ・沈黙・継続ダメージなどを解除して回復＋加速（スタン・睡眠中は使用不可）',
    reasonEn: 'Purges slows, silences, and DoTs with a heal and speed boost (not usable while stunned or slept)',
  },
  {
    itemId: 3270001687,
    jaName: 'ワープストーン',
    enName: 'Warp Stone',
    cost: 3200,
    category: 'vitality',
    tags: ['cc', 'dive'],
    roleWeights: { objective_pusher: 24, assassin_pick: 24, gun_carry: 22, frontline_bruiser: 18, spirit_burst: 18, support_initiator: 18 },
    typeJa: 'ブリンク離脱',
    typeEn: 'Blink Escape',
    reasonJa: '範囲ウルトや捕獲をブリンク＋弾耐性で回避',
    reasonEn: 'Instant blink escape with bonus bullet resistance',
  },
  {
    itemId: 1254091416,
    jaName: 'ノックダウン',
    enName: 'Knockdown',
    cost: 3200,
    category: 'spirit',
    tags: ['air_channel', 'dive'],
    roleWeights: { support_initiator: 30, spirit_burst: 26, frontline_bruiser: 24, objective_pusher: 18, assassin_pick: 16, gun_carry: 14 },
    typeJa: '空中/詠唱中断',
    typeEn: 'Anti-Air / Stun',
    reasonJa: '2秒後の確定スタンで飛翔やウルト詠唱を落下・中断',
    reasonEn: 'Delayed stun drops flying heroes and interrupts channels',
    isFirstBuy: true,
  },
  {
    jaName: 'レスキュービーム',
    enName: 'Rescue Beam',
    cost: 3200,
    category: 'vitality',
    tags: ['cc', 'dive'],
    roleWeights: { support_initiator: 30, frontline_bruiser: 16, spirit_burst: 14, objective_pusher: 10, gun_carry: 6, assassin_pick: 6 },
    typeJa: '味方救出プル',
    typeEn: 'Ally Rescue Pull',
    reasonJa: '捕獲やダイブされた味方を回復しながら安全圏へ引き寄せる',
    reasonEn: 'Heals and pulls caught teammates out of dives and lockdown combos',
  },
  {
    itemId: 3357231760,
    jaName: 'アンストッパブル',
    enName: 'Unstoppable',
    cost: 6400,
    category: 'vitality',
    tags: ['cc'],
    roleWeights: { frontline_bruiser: 28, spirit_burst: 26, gun_carry: 24, objective_pusher: 20, assassin_pick: 18, support_initiator: 18 },
    typeJa: 'CC完全無効',
    typeEn: 'CC Immune',
    reasonJa: '先に使えばスタン・沈黙・睡眠・移動不能・武装解除を5.5秒無効化',
    reasonEn: 'Use it early for 5.5s immunity to stun, silence, sleep, root, and disarm',
  },
  {
    jaName: 'ディバインバリア',
    enName: 'Divine Barrier',
    cost: 6400,
    category: 'vitality',
    tags: ['cc', 'spirit'],
    roleWeights: { support_initiator: 30, frontline_bruiser: 16, spirit_burst: 14, objective_pusher: 6, gun_carry: 6, assassin_pick: 6 },
    typeJa: '味方解除＋大バリア',
    typeEn: 'Ally Cleanse Barrier',
    reasonJa: 'スタン以外のデバフを全解除しつつ大バリアと加速を付与',
    reasonEn: 'Cleanses non-stun debuffs and grants a heavy barrier + speed boost',
  },
  {
    itemId: 2533252781,
    jaName: 'エーテリアルシフト',
    enName: 'Ethereal Shift',
    cost: 6400,
    category: 'spirit',
    tags: ['cc', 'spirit'],
    roleWeights: { spirit_burst: 28, support_initiator: 22, assassin_pick: 16, objective_pusher: 8, frontline_bruiser: 10, gun_carry: 6 },
    typeJa: '無敵回避',
    typeEn: 'Invulnerable',
    reasonJa: '敵の範囲ウルトやフォーカスを無敵で回避',
    reasonEn: 'Become untargetable to dodge heavy ultimates and focus',
  },
  {
    itemId: 710436191,
    jaName: 'コンデンサー',
    enName: 'Capacitor',
    cost: 6400,
    category: 'weapon',
    tags: ['dive'],
    roleWeights: { gun_carry: 32, objective_pusher: 28, assassin_pick: 22, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
    typeJa: '機動力封じ(武器)',
    typeEn: 'Mobility Lock (Weapon)',
    reasonJa: '強いスロウを与え、スタミナと移動スキルの使用を封じる',
    reasonEn: 'Heavy slow that blocks stamina use and movement abilities',
  },
  {
    itemId: 1371725689,
    jaName: 'ファントムストライク',
    enName: 'Phantom Strike',
    cost: 6400,
    category: 'vitality',
    tags: ['dive', 'air_channel'],
    roleWeights: { frontline_bruiser: 28, assassin_pick: 26, objective_pusher: 14, gun_carry: 10, spirit_burst: 8, support_initiator: 8 },
    typeJa: '追撃＆武装解除',
    typeEn: 'Gap Close Disarm',
    reasonJa: '高機動や空中の敵へ瞬時に飛び込み、地面に引き下ろして武装解除',
    reasonEn: 'Teleports to mobile or flying targets, pulls them to the ground, and disarms them',
  },
  {
    itemId: 2617435668,
    jaName: '呪いの遺物',
    enName: 'Cursed Relic',
    cost: 6400,
    category: 'spirit',
    tags: ['cc', 'dive', 'air_channel'],
    roleWeights: { spirit_burst: 24, assassin_pick: 24, support_initiator: 22, frontline_bruiser: 16, objective_pusher: 14, gun_carry: 10 },
    typeJa: 'スキル・射撃・アイテム封じ',
    typeEn: 'Full Lockout',
    reasonJa: '行動を中断させ、スキル・射撃・アイテムを3.25秒封じる',
    reasonEn: 'Interrupts, silences, disarms, and blocks enemy items for 3.25s',
  },

  // ===== Melee / Tank Shred / Sudden CC =====
  {
    jaName: 'プロテスト',
    enName: 'Rebuttal',
    cost: 800,
    category: 'vitality',
    tags: ['melee'],
    roleWeights: { gun_carry: 26, objective_pusher: 24, spirit_burst: 24, frontline_bruiser: 28, assassin_pick: 24, support_initiator: 24 },
    typeJa: '近接パリィ対策',
    typeEn: 'Anti-Melee Parry',
    reasonJa: '強近接をパリィすると回復＋反射＋与ダメージ増加で殴り合いを逆転',
    reasonEn: '800-soul parry counter that heals, reflects the hit, and boosts your damage',
    isFirstBuy: true,
  },
  {
    jaName: 'レジストシュレッダー',
    enName: 'Bullet Resist Shredder',
    cost: 1600,
    category: 'spirit',
    tags: ['tank'],
    roleWeights: { gun_carry: 26, objective_pusher: 24, frontline_bruiser: 24, assassin_pick: 22, spirit_burst: 14, support_initiator: 14 },
    typeJa: '弾耐性削り',
    typeEn: 'Bullet Shred',
    reasonJa: 'スキル命中で敵タンクの弾丸耐性を下げ、味方全体の銃火力を底上げ',
    reasonEn: 'Ability hits shred enemy bullet resistance to melt frontline tanks',
  },
  {
    jaName: 'ヴァルネラビリティ',
    enName: 'Mystic Vulnerability',
    cost: 1600,
    category: 'spirit',
    tags: ['tank'],
    roleWeights: { spirit_burst: 28, support_initiator: 26, assassin_pick: 20, frontline_bruiser: 18, objective_pusher: 12, gun_carry: 8 },
    typeJa: 'スピリット耐性削り',
    typeEn: 'Spirit Shred',
    reasonJa: 'スキル命中で敵のスピリット耐性を下げ、硬い前衛へのスキル通りを強化',
    reasonEn: 'Shreds enemy spirit resistance so abilities break through tanky heroes',
  },
  {
    jaName: 'サイフォンバレット',
    enName: 'Siphon Bullets',
    cost: 6400,
    category: 'vitality',
    tags: ['tank'],
    roleWeights: { gun_carry: 30, objective_pusher: 28, assassin_pick: 22, frontline_bruiser: 20, spirit_burst: 8, support_initiator: 8 },
    typeJa: '最大HP吸収',
    typeEn: 'Max HP Steal',
    reasonJa: '射撃で敵の最大HPを一時的に奪い、HPの高い前衛を崩しやすくする',
    reasonEn: 'Gun hits temporarily steal max HP from high-health frontliners',
  },
  {
    jaName: 'アーマーピアサー',
    enName: 'Armor Piercer',
    cost: 6400,
    category: 'weapon',
    tags: ['tank'],
    roleWeights: { gun_carry: 30, objective_pusher: 26, assassin_pick: 22, frontline_bruiser: 14, spirit_burst: 6, support_initiator: 6 },
    typeJa: '耐性貫通(武器)',
    typeEn: 'Armor Pierce',
    reasonJa: '弾丸耐性を貫通する確率攻撃で、終盤の硬いタンクを溶かし切る',
    reasonEn: 'Pierces enemy bullet resistance to melt armored late-game tanks',
  },
  {
    jaName: 'エクスポージャー',
    enName: 'Escalating Exposure',
    cost: 6400,
    category: 'spirit',
    tags: ['tank'],
    roleWeights: { spirit_burst: 30, support_initiator: 22, frontline_bruiser: 18, assassin_pick: 16, objective_pusher: 12, gun_carry: 6 },
    typeJa: '増幅耐性削り',
    typeEn: 'Amp Spirit Shred',
    reasonJa: '継続スキル命中で被スピリットダメを増幅し、高HP前衛を削り切る',
    reasonEn: 'Stacks amplifying spirit vulnerability to burn down tanky targets',
  },
  {
    jaName: 'インドミタブル',
    enName: 'Indomitable',
    cost: 6400,
    category: 'vitality',
    tags: ['cc'],
    roleWeights: { frontline_bruiser: 26, gun_carry: 24, objective_pusher: 24, assassin_pick: 22, spirit_burst: 20, support_initiator: 20 },
    typeJa: 'CC自動解除＋盾',
    typeEn: 'Auto CC Cleanse',
    reasonJa: '突然のハードCCを自動で1回解除しつつバリアを展開して反撃',
    reasonEn: 'Automatically cleanses one sudden hard-CC hit and grants a barrier',
  },
];

export const OVERLAY_COUNTER_ITEM_NAMES = OVERLAY_COUNTER_CATALOG.map((entry) => entry.enName);

const COUNTER_ITEM_COLUMN = new Map(COUNTER_ITEM_COLUMNS.map((name, index) => [name, index]));

/** Average pick share (0-1) of each counter item across all heroes with data. */
const AVERAGE_PICK_BY_COLUMN = COUNTER_ITEM_COLUMNS.map((_, index) => {
  const rows = Object.values(COUNTER_ITEM_PICK_BY_HERO);
  return rows.reduce((sum, row) => sum + row[index], 0) / Math.max(1, rows.length) / 1000;
});

/** Below this lift, buyers avoid the item against that enemy, so it is not a counter to them. */
const MIN_COUNTER_LIFT = 92;
/** Heroes who buy an item in fewer than 0.5% of matches do not get it recommended. */
const MIN_SELF_PICK = 0.005;

/**
 * How well an item answers one enemy whose tags it matches: 1 = ordinary, above 1 = players
 * reach for it against this hero, 0 = players avoid it. Heroes without data count as ordinary.
 */
export function getCounterItemStrength(enemyHeroId: number, itemEnName: string): number {
  const column = COUNTER_ITEM_COLUMN.get(itemEnName);
  const lift = column === undefined ? undefined : COUNTER_ITEM_LIFT_BY_ENEMY[enemyHeroId]?.[column];
  if (lift === undefined) return 1;
  if (lift < MIN_COUNTER_LIFT) return 0;
  // Stretched so one real counter outweighs a staple that merely fits several enemies
  return Math.min(4, ((lift / 100) ** 2 - 0.25) / 0.75);
}

/**
 * How well an item suits the player's own hero, as a score multiplier around 1.
 * Returns null when that hero practically never buys it.
 */
function resolveSelfFit(entry: OverlayCounterCatalogEntry, selfHeroId: number | null): number | null {
  const column = COUNTER_ITEM_COLUMN.get(entry.enName);
  const average = column === undefined ? undefined : AVERAGE_PICK_BY_COLUMN[column];
  // Popular items are the safer suggestion when two items answer the enemy equally well
  const popularity = (pick: number) => Math.min(1.1, Math.max(0.75, (pick / 0.05) ** 0.08));

  if (!selfHeroId) return average === undefined ? 1 : popularity(average);

  const row = COUNTER_ITEM_PICK_BY_HERO[selfHeroId];
  if (row && column !== undefined && average) {
    const pick = row[column] / 1000;
    if (pick < MIN_SELF_PICK) return null;
    const relative = Math.min(4, Math.max(0.1, pick / average));
    return relative ** 0.3 * popularity(pick);
  }

  // No data yet (newly released hero): fall back to the role table
  const roleWeight = entry.roleWeights[getHeroRoleProfile(selfHeroId).role] ?? 14;
  return roleWeight <= 8 ? null : 0.6 + roleWeight / 50;
}

export interface DefenseItem {
  enNames: string[];
  name: string;
  cost: number;
  typeLabel: string;
  reason: string;
}

/**
 * Catalog items that protect against one kind of damage, best for this pair of heroes first.
 * `owned` accepts any item that helps against it; `suggest` holds only those made for it.
 */
export function getDefenseItems(
  kind: 'weapon' | 'spirit' | 'melee',
  selfHeroId: number | null,
  enemyHeroId: number,
  lang: 'ja' | 'en'
): { owned: DefenseItem[]; suggest: DefenseItem[] } {
  const toItem = (entry: OverlayCounterCatalogEntry): DefenseItem => ({
    enNames: [entry.enName, ...(entry.fallbackEnNames ?? [])],
    name: lang === 'en' ? entry.enName : entry.jaName,
    cost: entry.cost,
    typeLabel: lang === 'en' ? entry.typeEn : entry.typeJa,
    reason: lang === 'en' ? entry.reasonEn : entry.reasonJa,
  });
  const helping = OVERLAY_COUNTER_CATALOG.filter((entry) => entry.tags.includes(kind));
  const suggest = helping
    .filter((entry) => entry.tags[0] === kind || kind === 'melee')
    .filter((entry) => isItemUsableByHero({ heroId: selfHeroId, itemName: `${entry.jaName} (${entry.enName})`, itemId: entry.itemId }))
    .map((entry) => ({ entry, score: getCounterItemStrength(enemyHeroId, entry.enName) * (resolveSelfFit(entry, selfHeroId) ?? 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.cost - b.entry.cost)
    .map((x) => toItem(x.entry));
  return { owned: helping.map(toItem), suggest };
}

function resolveItemStage(cost: number): OverlayItemStage {
  if (cost <= 1600) return 'early';
  if (cost <= 3200) return 'mid';
  return 'late';
}

function resolveItemTier(cost: number): 1 | 2 | 3 | 4 {
  if (cost <= 800) return 1;
  if (cost <= 1600) return 2;
  if (cost <= 3200) return 3;
  return 4;
}

function resolveItemImageUrl(
  entry: OverlayCounterCatalogEntry,
  itemMap?: Record<string, ItemDictionaryEntry> | null
): string | undefined {
  if (!itemMap) return undefined;
  if (typeof entry.itemId === 'number' && entry.itemId > 0) {
    const direct = itemMap[String(entry.itemId)] || itemMap[String(entry.itemId >>> 0)];
    if (direct?.imageUrl) return direct.imageUrl;
  }
  const targetNames = new Set(
    [entry.enName, ...(entry.fallbackEnNames || [])].map((n) => n.toLowerCase())
  );
  for (const dict of Object.values(itemMap)) {
    const en = (dict.enName || '').toLowerCase();
    if (targetNames.has(en) && dict.imageUrl) {
      return dict.imageUrl;
    }
  }
  return undefined;
}

export function computeEnemyDangerMeter(
  enemyHeroIds: number[],
  lang: 'ja' | 'en',
  enemyBuildSignals?: Record<number, TabEnemyBuildSignal> | null
): EnemyDangerMeter {
  const counts = { heal: 0, cc: 0, spirit: 0, weapon: 0 };
  const weighted = { heal: 0, cc: 0, spirit: 0, weapon: 0 };
  for (const id of enemyHeroIds) {
    const tags = getHeroThreatTags(id);
    const sig = enemyBuildSignals?.[id];
    const mult = sig ? sig.threatMultiplier : 1.0;
    if (tags.includes('heal')) {
      counts.heal += 1;
      weighted.heal += mult;
    }
    if (tags.includes('cc')) {
      counts.cc += 1;
      weighted.cc += mult;
    }
    if (tags.includes('spirit')) {
      counts.spirit += 1;
      weighted.spirit += mult;
    }
    if (tags.includes('weapon')) {
      counts.weapon += 1;
      weighted.weapon += mult;
    }
    if (sig?.buildLean === 'weapon') weighted.weapon += 0.85 * mult;
    if (sig?.buildLean === 'spirit') weighted.spirit += 0.85 * mult;
    if (sig?.buildLean === 'vitality') weighted.heal += 0.5 * mult;
  }

  const total = enemyHeroIds.length;
  const denom = Math.max(1, total);
  const toLevel = (count: number): 'low' | 'mid' | 'high' => {
    if (total === 0 || count === 0) return 'low';
    const ratio = count / denom;
    if (count >= 3 || ratio >= 0.6) return 'high';
    if (count >= 2 || ratio >= 0.34) return 'mid';
    return 'low';
  };

  const labels: Record<'heal' | 'cc' | 'spirit' | 'weapon', string> =
    lang === 'en'
      ? { heal: 'Heal', cc: 'CC', spirit: 'Spirit', weapon: 'Weapon' }
      : { heal: '回復', cc: 'CC', spirit: 'スピリット', weapon: '武器' };

  const axes: DangerMeterAxis[] = (['heal', 'cc', 'spirit', 'weapon'] as const).map((key) => ({
    key,
    label: labels[key],
    count: counts[key],
    pct: total === 0 ? 0 : Math.min(100, Math.round((counts[key] / denom) * 100)),
    level: toLevel(counts[key]),
  }));

  if (total === 0) {
    return {
      axes,
      summaryLabel: lang === 'en' ? 'No enemies selected' : '敵未選択',
    };
  }

  const ranked = [...axes].sort(
    (a, b) => weighted[b.key] - weighted[a.key] || b.count - a.count
  );
  const top = ranked[0];
  const second = ranked[1];

  if (top.count === 0 && weighted[top.key] === 0) {
    return {
      axes,
      summaryLabel: lang === 'en' ? 'Balanced Comp' : 'バランス構成',
    };
  }

  if (second && second.count === top.count && second.count >= 2 && Math.abs(weighted[top.key] - weighted[second.key]) < 0.4) {
    return {
      axes,
      summaryLabel:
        lang === 'en'
          ? `Watch ${top.label} & ${second.label}`
          : `${top.label}・${second.label}警戒`,
    };
  }

  return {
    axes,
    summaryLabel: lang === 'en' ? `Watch ${top.label}` : `${top.label}警戒`,
  };
}

export type OverlayThreatFilter =
  | 'all'
  | 'heal'
  | 'cc'
  | 'spirit'
  | 'weapon'
  | 'melee'
  | 'tank'
  | 'mobility';

function resolveFilterTags(filter: OverlayThreatFilter): HeroThreatTag[] | null {
  switch (filter) {
    case 'all':
      return null;
    case 'mobility':
      return ['dive', 'air_channel'];
    case 'heal':
    case 'cc':
    case 'spirit':
    case 'weapon':
    case 'melee':
    case 'tank':
      return [filter];
  }
}

/** Extra threat from what an enemy is actually building, read from the TAB scoreboard. */
function getBuildLeanThreat(
  signal: TabEnemyBuildSignal | undefined,
  itemTags: HeroThreatTag[]
): number {
  switch (signal?.buildLean) {
    case 'weapon':
      return itemTags.includes('weapon') ? 1 : 0;
    case 'spirit':
      return itemTags.includes('spirit') ? 1 : 0;
    case 'vitality':
      return itemTags.includes('tank') || itemTags.includes('heal') ? 0.75 : 0;
    default:
      return 0;
  }
}

/** How much more an enemy on a kill streak counts than the others. */
const STREAK_MULTIPLIER = 2.5;

/** Gives the counters against enemies on a kill streak more weight. */
export function boostStreakingEnemies(
  signals: Record<number, TabEnemyBuildSignal>,
  streakingIds: readonly number[]
): Record<number, TabEnemyBuildSignal> {
  if (streakingIds.length === 0) return signals;
  const boosted = { ...signals };
  for (const heroId of streakingIds) {
    const signal = signals[heroId] ?? {
      slotIndex: -1,
      heroId,
      itemCount: 0,
      weaponScore: 0,
      vitalityScore: 0,
      spiritScore: 0,
      buildLean: 'none',
      isFed: false,
      threatMultiplier: 1,
    };
    boosted[heroId] = { ...signal, isOnStreak: true, threatMultiplier: STREAK_MULTIPLIER };
  }
  return boosted;
}

export function computeOverlayCounterRecommendations(params: {
  selfHeroId: number | null;
  enemyHeroIds: number[];
  threatFilter?: OverlayThreatFilter;
  gameStage?: OverlayGameStage;
  enemyBuildSignals?: Record<number, TabEnemyBuildSignal> | null;
  itemMap?: Record<string, ItemDictionaryEntry> | null;
  heroItemStats?: HeroItemStatsSnapshot | null;
  heroMap?: Record<number, string> | null;
  /** English names of items the player already bought; they are left out and the next ones move up. */
  ownedItemNames?: readonly string[];
  lang: 'ja' | 'en';
  limit?: number;
}): OverlayCounterResult {
  const {
    selfHeroId,
    enemyHeroIds,
    threatFilter = 'all',
    gameStage = 'all',
    enemyBuildSignals,
    itemMap,
    heroItemStats,
    heroMap,
    ownedItemNames = [],
    lang,
    limit = 6,
  } = params;

  const uniqueEnemies = Array.from(new Set(enemyHeroIds.filter((id) => Number.isFinite(id) && id > 0)));
  const dangerMeter = computeEnemyDangerMeter(uniqueEnemies, lang, enemyBuildSignals);

  const selfRole = selfHeroId ? getHeroRoleProfile(selfHeroId).role : null;
  const selfRoleLabel = selfRole
    ? lang === 'en'
      ? ROLE_SHORT_EN[selfRole]
      : getHeroRoleProfile(selfHeroId!).roleShortLabel
    : null;

  if (uniqueEnemies.length === 0) {
    return {
      recommendations: [],
      stages: [],
      excludedCount: 0,
      selfRoleLabel,
      dangerMeter,
    };
  }

  const allowedTags = resolveFilterTags(threatFilter);
  const heroNameMap = new Map<number, string>();
  for (const h of BUILTIN_HEROES) {
    heroNameMap.set(h.id, lang === 'en' ? h.en : h.ja);
  }
  if (heroMap) {
    for (const [idStr, label] of Object.entries(heroMap)) {
      const id = Number(idStr);
      if (!Number.isFinite(id) || id <= 0 || heroNameMap.has(id)) continue;
      const parsed = parseBilingualName(label, label, label);
      heroNameMap.set(id, lang === 'en' ? parsed.en : parsed.ja);
    }
  }

  let excludedCount = 0;
  const seenNames = new Set<string>();
  const scored: OverlayCounterItem[] = [];

  for (const entry of OVERLAY_COUNTER_CATALOG) {
    if (ownedItemNames.includes(entry.enName)) continue;
    const activeTags = allowedTags
      ? entry.tags.filter((tag) => allowedTags.includes(tag))
      : entry.tags;
    if (activeTags.length === 0) continue;

    const stage = resolveItemStage(entry.cost);
    if (gameStage !== 'all' && stage !== gameStage) continue;

    // 1. Hard mechanical / shop compatibility filter
    const usable = isItemUsableByHero({
      heroId: selfHeroId,
      itemName: `${entry.jaName} (${entry.enName})`,
      itemId: entry.itemId,
      heroItemStats: heroItemStats && heroItemStats.heroId === selfHeroId ? heroItemStats : null,
      itemMap,
    });
    if (!usable) {
      excludedCount += 1;
      continue;
    }

    // 2. Skip items this hero practically never builds
    const selfFit = resolveSelfFit(entry, selfHeroId);
    if (selfFit === null) {
      excludedCount += 1;
      continue;
    }

    const dedupeKey = entry.enName.toLowerCase();
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    // 3. Add up how well the item answers each enemy
    let threat = 0;
    let boostedByTab = false;
    let boostedByStreak = false;
    const matchedEnemyNames: string[] = [];
    const threatByTag = new Map<HeroThreatTag, number>();
    for (const enemyId of uniqueEnemies) {
      const sig = enemyBuildSignals?.[enemyId];
      const mult = sig ? sig.threatMultiplier : 1.0;
      const enemyTags = getHeroThreatTags(enemyId);
      const tagged = enemyTags.some((tag) => activeTags.includes(tag));
      // The first tag is what the item is mainly for; the others are side benefits
      const mainTag = entry.tags[0];
      const answersMainly = activeTags.includes(mainTag) && enemyTags.includes(mainTag);
      const relevance = !tagged ? 0 : answersMainly ? 1 : 0.75;
      const fromKit = relevance * getCounterItemStrength(enemyId, entry.enName) * mult;
      const fromBuild = getBuildLeanThreat(sig, activeTags) * mult;
      if (fromKit + fromBuild <= 0) continue;
      threat += fromKit + fromBuild;
      if (sig?.isOnStreak) boostedByStreak = true;
      if (fromBuild > 0 || (mult > 1.0 && !sig?.isOnStreak)) boostedByTab = true;
      matchedEnemyNames.push(heroNameMap.get(enemyId) || `#${enemyId}`);
      const answered = activeTags.find((tag) => enemyTags.includes(tag)) ?? activeTags[0];
      threatByTag.set(answered, (threatByTag.get(answered) ?? 0) + fromKit + fromBuild);
    }
    if (threat <= 0) continue;

    const purposeTag = [...threatByTag].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const score = Math.round(threat * 100 * selfFit * (entry.isFirstBuy ? 1.1 : 1));

    scored.push({
      itemId: entry.itemId,
      name: lang === 'en' ? entry.enName : entry.jaName,
      enName: entry.enName,
      cost: entry.cost,
      tier: resolveItemTier(entry.cost),
      stage,
      category: entry.category,
      typeLabel: lang === 'en' ? entry.typeEn : entry.typeJa,
      purposeLabel: THREAT_PURPOSE_LABELS[purposeTag][lang],
      reason: lang === 'en' ? entry.reasonEn : entry.reasonJa,
      score,
      matchedEnemyNames,
      threatHits: matchedEnemyNames.length,
      imageUrl: resolveItemImageUrl(entry, itemMap),
      isFirstBuy: Boolean(entry.isFirstBuy),
      boostedByTab,
      boostedByStreak,
    });
  }

  const stageMeta: Record<OverlayItemStage, { label: string; costHint: string }> =
    lang === 'en'
      ? {
          early: { label: 'Early Game', costHint: '800–1,600' },
          mid: { label: 'Mid Game', costHint: '3,200' },
          late: { label: 'Late Game', costHint: '6,400' },
        }
      : {
          early: { label: '序盤 Early', costHint: '800–1,600' },
          mid: { label: '中盤 Mid', costHint: '3,200' },
          late: { label: '終盤 Late', costHint: '6,400' },
        };

  const sortBucket = (items: OverlayCounterItem[]) =>
    items.sort((a, b) => b.score - a.score || a.cost - b.cost);

  const buckets: Record<OverlayItemStage, OverlayCounterItem[]> = {
    early: sortBucket(scored.filter((i) => i.stage === 'early')),
    mid: sortBucket(scored.filter((i) => i.stage === 'mid')),
    late: sortBucket(scored.filter((i) => i.stage === 'late')),
  };

  if (gameStage !== 'all') {
    const picked = buckets[gameStage].slice(0, limit);
    const stages: OverlayStageGroup[] =
      picked.length > 0
        ? [
            {
              stage: gameStage,
              label: stageMeta[gameStage].label,
              costHint: stageMeta[gameStage].costHint,
              items: picked,
            },
          ]
        : [];
    return {
      recommendations: picked,
      stages,
      excludedCount,
      selfRoleLabel,
      dangerMeter,
    };
  }

  const perStageLimit = Math.max(2, Math.ceil(limit / 3));
  const stages: OverlayStageGroup[] = (['early', 'mid', 'late'] as const)
    .map((stageKey) => ({
      stage: stageKey,
      label: stageMeta[stageKey].label,
      costHint: stageMeta[stageKey].costHint,
      items: buckets[stageKey].slice(0, perStageLimit),
    }))
    .filter((group) => group.items.length > 0);

  const recommendations = stages.flatMap((g) => g.items).slice(0, limit);

  return {
    recommendations,
    stages,
    excludedCount,
    selfRoleLabel,
    dangerMeter,
  };
}

const STAGE_ORDER: OverlayItemStage[] = ['early', 'mid', 'late'];

/**
 * The few items to buy next, for the small counter window. Starts with the current stage, and once
 * those run out continues with later stages, then earlier ones.
 */
export function pickNextCounterItems(
  params: Omit<
    Parameters<typeof computeOverlayCounterRecommendations>[0],
    'gameStage' | 'threatFilter'
  > & { stage: OverlayItemStage; limit: number }
): OverlayCounterItem[] {
  const { stage, limit, ...rest } = params;
  const from = STAGE_ORDER.indexOf(stage);
  const stages = [...STAGE_ORDER.slice(from), ...STAGE_ORDER.slice(0, from).reverse()];
  const picked: OverlayCounterItem[] = [];
  for (const gameStage of stages) {
    if (picked.length >= limit) break;
    picked.push(
      ...computeOverlayCounterRecommendations({
        ...rest,
        gameStage,
        limit: limit - picked.length,
      }).recommendations
    );
  }
  return picked;
}

export type CounterItemSummary = Pick<
  OverlayCounterItem,
  'enName' | 'name' | 'category' | 'imageUrl'
>;

/** Name and icon of catalog items, in the order given. Unknown names are dropped. */
export function describeCounterItems(
  enNames: readonly string[],
  lang: 'ja' | 'en',
  itemMap?: Record<string, ItemDictionaryEntry> | null
): CounterItemSummary[] {
  return enNames.flatMap((enName) => {
    const entry = OVERLAY_COUNTER_CATALOG.find((e) => e.enName === enName);
    if (!entry) return [];
    return [
      {
        enName,
        name: lang === 'en' ? entry.enName : entry.jaName,
        category: entry.category,
        imageUrl: resolveItemImageUrl(entry, itemMap),
      },
    ];
  });
}
