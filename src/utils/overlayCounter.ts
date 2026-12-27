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
  reason: string;
  score: number;
  matchedEnemyNames: string[];
  threatHits: number;
  imageUrl?: string;
  isFirstBuy?: boolean;
  boostedByTab?: boolean;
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

const ROLE_SHORT_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'Gun Carry',
  objective_pusher: 'Pusher',
  spirit_burst: 'Spirit Burst',
  frontline_bruiser: 'Frontline',
  assassin_pick: 'Assassin',
  support_initiator: 'Support',
};

/**
 * Curated threat tags covering all 44 builtin heroes, aligned with Deadlock kits
 * and ENEMY_THREAT_RULES in deadlockLogic.ts.
 */
export const HERO_THREAT_TAGS_BY_ID: Record<number, HeroThreatTag[]> = {
  1: ['weapon', 'spirit', 'heal'], // Infernus (burn/sustain/gun carry)
  2: ['spirit', 'cc', 'air_channel'], // Seven (stun/ult channel)
  3: ['weapon', 'air_channel'], // Vindicta (flight sniper)
  4: ['heal', 'spirit'], // Lady Geist (life drain/spirit burst)
  6: ['heal', 'cc', 'weapon', 'melee', 'tank'], // Abrams (sustain bruiser/charge CC/melee)
  7: ['weapon', 'cc'], // Wraith (gun carry/telekinesis ult)
  8: ['heal', 'weapon', 'spirit', 'tank'], // McGinnis (heal aura/turrets/gun/tanky)
  10: ['cc', 'spirit', 'weapon'], // Paradox (swap CC/burst)
  11: ['cc', 'heal', 'spirit', 'tank', 'air_channel'], // Dynamo (Black Hole/heal/tank)
  12: ['heal', 'cc', 'spirit', 'tank'], // Kelvin (dome heal/slow/beam/tank)
  13: ['weapon', 'cc', 'dive', 'air_channel'], // Haze (sleep/bullet dance/stealth dive)
  14: ['cc', 'weapon', 'dive'], // Holliday (lasso/jump pad/crackshot)
  15: ['cc', 'spirit', 'air_channel'], // Bebop (hook/bomb/hyper beam)
  16: ['heal', 'spirit', 'melee', 'dive'], // Calico (melee dive assassin/sustain)
  17: ['spirit', 'weapon', 'air_channel'], // Grey Talon (flight/owl/spirit burst)
  18: ['heal', 'cc', 'melee', 'tank', 'dive'], // Mo & Krill (scorn heal/combo lockdown/tank)
  19: ['heal', 'weapon', 'melee', 'tank', 'dive'], // Shiv (bloodletting/rage melee dive)
  20: ['heal', 'cc', 'air_channel'], // Ivy (stone form/air drop/tether heal)
  25: ['weapon', 'cc', 'tank', 'dive'], // Warden (binding word/gun frontline)
  27: ['heal', 'spirit', 'melee', 'dive'], // Yamato (slash burst/immortal ult)
  31: ['cc', 'spirit', 'dive', 'air_channel'], // Lash (aerial slam/ult throw)
  35: ['heal', 'cc', 'spirit', 'melee', 'tank'], // Viscous (cube heal/ball CC/punch)
  50: ['spirit', 'dive'], // Pocket (affliction burst/cloak dive)
  52: ['weapon', 'cc'], // Mirage (tornado/djinn mark)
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
  77: ['weapon', 'melee', 'dive', 'cc'], // Apollo (riposte / Itani Lo Sahn freeze & anti-heal)
  78: ['spirit', 'weapon', 'cc', 'air_channel'], // Deadman Danny (jetpack / grab slam)
  79: ['heal', 'cc', 'spirit'], // Rem (support heal / naptime sleep)
  80: ['weapon', 'heal', 'melee', 'dive', 'cc'], // Silver (werewolf carry / tail whack disarm / entangling bola)
  81: ['spirit', 'heal', 'cc'], // Celeste (dazzling trick silence / sky beam)
  84: ['weapon', 'spirit', 'tank', 'cc'], // Rat King (banner slow immunity / knockup / swarm)
  85: ['spirit', 'cc'], // Solomon (zone spirit / delayed queen stun / rook immobilize)
  86: ['spirit', 'cc'], // Violet (still life stun / abstract landscape silence)
  87: ['heal', 'spirit', 'cc'], // Nurse Harrow (dedicated healer / fear ult)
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
    reasonJa: '1,600ソウルからスキル命中で回復-40%＋キル時回復',
    reasonEn: 'Affordable 1,600 anti-heal (-40%) on spirit damage + heal on kill',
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
    reasonJa: '通常射撃で割合HP出血と回復阻害-55%を継続付与',
    reasonEn: 'Applies % HP bleed and -55% healing reduction on gun hits',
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
    reasonJa: '対象に回復阻害-55%と最大HP割合ダメを付与',
    reasonEn: 'Inflicts -55% anti-heal plus % max HP damage over time',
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
    tags: ['heal', 'spirit'],
    roleWeights: { spirit_burst: 26, support_initiator: 18, frontline_bruiser: 14, assassin_pick: 14, objective_pusher: 10, gun_carry: 4 },
    typeJa: '範囲回復阻害',
    typeEn: 'AoE Anti-Heal',
    reasonJa: 'スキル火力と同時に範囲回復阻害-70%を発動',
    reasonEn: 'Triggers AoE -70% anti-heal alongside burst spirit damage',
  },

  // ===== Weapon defense =====
  {
    jaName: 'ラスティッドバレル',
    enName: 'Rusted Barrel',
    cost: 800,
    category: 'spirit',
    tags: ['weapon'],
    roleWeights: { support_initiator: 26, spirit_burst: 24, frontline_bruiser: 18, assassin_pick: 16, objective_pusher: 14, gun_carry: 12 },
    typeJa: '連射低下(序盤)',
    typeEn: 'Early Fire Rate Slow',
    reasonJa: '800枠アクティブで敵の連射速度と弾耐性を大幅低下',
    reasonEn: '800-soul active slashes enemy fire rate and bullet resist in lane',
  },
  {
    jaName: 'バトルベスト',
    enName: 'Battle Vest',
    cost: 1600,
    category: 'vitality',
    tags: ['weapon'],
    roleWeights: { gun_carry: 28, objective_pusher: 26, frontline_bruiser: 28, assassin_pick: 22, support_initiator: 14, spirit_burst: 12 },
    typeJa: '弾耐性＋連射',
    typeEn: 'Bullet Resist + ROF',
    reasonJa: '1,600枠で弾耐性・発射速度・HPを同時に補強する序中盤定番',
    reasonEn: '1,600 staple granting bullet resist, fire rate, and health for trades',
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
    reasonJa: 'スキル命中で敵の連射速度-30%を付与',
    reasonEn: 'Spirit hits slow enemy fire rate by 30%',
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
    jaName: 'プレイテッドアーマー',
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
    tags: ['weapon'],
    roleWeights: { frontline_bruiser: 24, objective_pusher: 14, support_initiator: 14, gun_carry: 10, spirit_burst: 8, assassin_pick: 8 },
    typeJa: '連射低下オーラ',
    typeEn: 'Anti-ROF Aura',
    reasonJa: '周囲の敵の連射速度-40%で前線を維持',
    reasonEn: 'Slows nearby enemies fire rate by 40% while brawling',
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
    jaName: 'エンチャンターズエンブレム',
    enName: "Enchanter's Emblem",
    fallbackEnNames: ["Enchanter's Barrier", 'Spirit Armor'],
    cost: 1600,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { spirit_burst: 28, support_initiator: 26, frontline_bruiser: 24, assassin_pick: 22, objective_pusher: 20, gun_carry: 18 },
    typeJa: 'スピリット耐性＋CD',
    typeEn: 'Spirit Resist + CDR',
    reasonJa: '1,600枠でスピリット耐性・HP・CD短縮を同時に確保する定番防具',
    reasonEn: '1,600 staple adding spirit resist, spirit power, and cooldown reduction',
  },
  {
    jaName: 'レストラティブロケット',
    enName: 'Restorative Locket',
    cost: 1600,
    category: 'vitality',
    tags: ['spirit'],
    roleWeights: { support_initiator: 26, frontline_bruiser: 18, spirit_burst: 16, objective_pusher: 6, gun_carry: 6, assassin_pick: 6 },
    typeJa: 'スキル反応回復',
    typeEn: 'Ability-Stack Heal',
    reasonJa: '敵のスキル連打でスタックを溜め、瞬間回復とスピリット耐性を確保',
    reasonEn: 'Charges off nearby enemy ability casts for burst heal + spirit resist',
  },
  {
    jaName: 'スピリットサップ',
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
    jaName: 'エンデュアリングスピード',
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
    jaName: 'スローヘックス',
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
    jaName: 'スローイングバレット',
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
    tags: ['dive', 'weapon'],
    roleWeights: { spirit_burst: 24, support_initiator: 24, frontline_bruiser: 16, objective_pusher: 14, assassin_pick: 14, gun_carry: 8 },
    typeJa: 'スキルスロウ',
    typeEn: 'Spirit Slow',
    reasonJa: 'スキル命中で移動速度と連射速度を同時に低下',
    reasonEn: 'Spirit damage slows enemy movement and fire rate in early/mid fights',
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
    reasonJa: '拘束・スロウ・沈黙・DoTを即時解除して移動速度とHPを回復',
    reasonEn: 'Cleanses slows, silences, and DoT debuffs instantly with speed boost',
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
    reasonJa: 'スタン・ノックアップ・沈黙を完全無効化',
    reasonEn: 'Grants immunity to stuns, silences, and knockups',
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
    tags: ['dive', 'weapon'],
    roleWeights: { gun_carry: 32, objective_pusher: 28, assassin_pick: 22, frontline_bruiser: 12, spirit_burst: 6, support_initiator: 6 },
    typeJa: 'バフ剥離(武器)',
    typeEn: 'Purge (Weapon)',
    reasonJa: '敵の強化バフ・シールド・機動力を即時剥離',
    reasonEn: 'Strips enemy buffs, shields, and movement speed boosts',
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
    reasonJa: '高機動や空中の敵へ瞬時に飛び込み武装解除',
    reasonEn: 'Teleports to mobile or flying targets and disarms them',
  },
  {
    itemId: 2617435668,
    jaName: '呪いの遺物',
    enName: 'Cursed Relic',
    cost: 6400,
    category: 'spirit',
    tags: ['cc', 'dive', 'air_channel'],
    roleWeights: { spirit_burst: 24, assassin_pick: 24, support_initiator: 22, frontline_bruiser: 16, objective_pusher: 14, gun_carry: 10 },
    typeJa: '全行動封じ',
    typeEn: 'Full Lockout',
    reasonJa: 'スキル・アイテム・移動すべてを強制封印',
    reasonEn: 'Silences, disarms, and blocks enemy items completely',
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
    reasonJa: '強近接をパリィするとCD短縮＋回復＋反射で殴り合いを逆転',
    reasonEn: '800-soul parry counter cutting CD, healing, and reflecting melee bursts',
    isFirstBuy: true,
  },
  {
    jaName: 'レジストシュレッダー',
    enName: 'Bullet Resist Shredder',
    cost: 1600,
    category: 'vitality',
    tags: ['tank'],
    roleWeights: { gun_carry: 26, objective_pusher: 24, frontline_bruiser: 24, assassin_pick: 22, spirit_burst: 14, support_initiator: 14 },
    typeJa: '弾耐性削り',
    typeEn: 'Bullet Shred',
    reasonJa: 'スキル命中で敵タンクの弾丸耐性を下げ、味方全体の銃火力を底上げ',
    reasonEn: 'Ability hits shred enemy bullet resistance to melt frontline tanks',
  },
  {
    jaName: 'スピリットシュレッダー',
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
    tags: ['tank', 'heal'],
    roleWeights: { gun_carry: 30, objective_pusher: 28, assassin_pick: 22, frontline_bruiser: 20, spirit_burst: 8, support_initiator: 8 },
    typeJa: '最大HP吸収',
    typeEn: 'Max HP Steal',
    reasonJa: '射撃で敵タンクの最大HPを継続的に削り奪い、長期戦を支配',
    reasonEn: 'Steals max HP on gun hits to shred high-health frontline tanks',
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
    jaName: 'エスカレーティングエクスポージャー',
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

export function computeOverlayCounterRecommendations(params: {
  selfHeroId: number | null;
  enemyHeroIds: number[];
  threatFilter?: OverlayThreatFilter;
  gameStage?: OverlayGameStage;
  enemyBuildSignals?: Record<number, TabEnemyBuildSignal> | null;
  itemMap?: Record<string, ItemDictionaryEntry> | null;
  heroItemStats?: HeroItemStatsSnapshot | null;
  heroMap?: Record<number, string> | null;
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
  const tagCounts: Record<HeroThreatTag, number> = {
    heal: 0,
    cc: 0,
    spirit: 0,
    weapon: 0,
    melee: 0,
    tank: 0,
    air_channel: 0,
    dive: 0,
  };
  const tagWeights: Record<HeroThreatTag, number> = {
    heal: 0,
    cc: 0,
    spirit: 0,
    weapon: 0,
    melee: 0,
    tank: 0,
    air_channel: 0,
    dive: 0,
  };
  const tabBoostedTags = new Set<HeroThreatTag>();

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

  for (const enemyId of uniqueEnemies) {
    const sig = enemyBuildSignals?.[enemyId];
    const mult = sig ? sig.threatMultiplier : 1.0;
    for (const t of getHeroThreatTags(enemyId)) {
      tagCounts[t] += 1;
      tagWeights[t] += mult;
      if (sig && sig.threatMultiplier > 1.0) {
        tabBoostedTags.add(t);
      }
    }
    if (sig?.buildLean === 'weapon') {
      tagWeights.weapon += 0.85 * mult;
      tabBoostedTags.add('weapon');
    } else if (sig?.buildLean === 'spirit') {
      tagWeights.spirit += 0.85 * mult;
      tabBoostedTags.add('spirit');
    } else if (sig?.buildLean === 'vitality') {
      tagWeights.tank += 0.75 * mult;
      tagWeights.heal += 0.75 * mult;
      tabBoostedTags.add('tank');
      tabBoostedTags.add('heal');
    }
  }

  const maxThreatWeight = Math.max(0, ...Object.values(tagWeights));

  let excludedCount = 0;
  const seenNames = new Set<string>();
  const scored: OverlayCounterItem[] = [];

  for (const entry of OVERLAY_COUNTER_CATALOG) {
    const activeTags = allowedTags
      ? entry.tags.filter((tag) => allowedTags.includes(tag))
      : entry.tags;
    if (activeTags.length === 0) continue;

    const threatHits = activeTags.reduce((sum, tag) => sum + tagCounts[tag], 0);
    const threatWeightSum = activeTags.reduce((sum, tag) => sum + tagWeights[tag], 0);
    if (threatHits <= 0 && threatWeightSum <= 0) continue;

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

    // 2. Role/build synergy filter when self hero is chosen
    const roleWeight = selfRole ? (entry.roleWeights[selfRole] ?? 14) : 16;
    if (selfRole && roleWeight <= 8) {
      excludedCount += 1;
      continue;
    }

    const dedupeKey = entry.enName.toLowerCase();
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    const matchedEnemyNames = uniqueEnemies
      .filter((eid) => {
        const eTags = getHeroThreatTags(eid);
        const sig = enemyBuildSignals?.[eid];
        return activeTags.some(
          (t) =>
            eTags.includes(t) ||
            (sig?.buildLean === 'weapon' && t === 'weapon') ||
            (sig?.buildLean === 'spirit' && t === 'spirit') ||
            (sig?.buildLean === 'vitality' && (t === 'tank' || t === 'heal'))
        );
      })
      .map((eid) => heroNameMap.get(eid) || `#${eid}`);

    // Score by peak TAB-weighted threat density + dominant alignment + First Buy anchor bonus
    const peakTagWeight = Math.max(...activeTags.map((t) => tagWeights[t]));
    const peakTagCount = Math.max(...activeTags.map((t) => tagCounts[t]));
    const secondaryExtra = Math.min(2, Math.max(0, matchedEnemyNames.length - peakTagCount)) * 3.5;
    const dominantBonus = maxThreatWeight > 0 && peakTagWeight >= maxThreatWeight - 0.15 ? 8 : 0;
    const firstBuyBonus = entry.isFirstBuy ? 10 : 0;
    const boostedByTab = activeTags.some((t) => tabBoostedTags.has(t));
    const score = Math.round(
      peakTagWeight * 22 + dominantBonus + secondaryExtra + roleWeight + firstBuyBonus
    );

    scored.push({
      itemId: entry.itemId,
      name: lang === 'en' ? entry.enName : entry.jaName,
      enName: entry.enName,
      cost: entry.cost,
      tier: resolveItemTier(entry.cost),
      stage,
      category: entry.category,
      typeLabel: lang === 'en' ? entry.typeEn : entry.typeJa,
      reason: lang === 'en' ? entry.reasonEn : entry.reasonJa,
      score,
      matchedEnemyNames,
      threatHits,
      imageUrl: resolveItemImageUrl(entry, itemMap),
      isFirstBuy: Boolean(entry.isFirstBuy),
      boostedByTab,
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
