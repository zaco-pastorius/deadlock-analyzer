import { BUILTIN_HEROES } from './heroes';

export type EffectCategory = 'cc' | 'debuff' | 'defense' | 'mitigation';

export type HeroEffectType =
  | 'stun'
  | 'sleep'
  | 'silence'
  | 'disarm'
  | 'immobilize'
  | 'knockup'
  | 'petrify'
  | 'freeze'
  | 'curse'
  | 'fear'
  | 'slow'
  | 'fire_rate_slow'
  | 'anti_heal'
  | 'bullet_resist_shred'
  | 'spirit_resist_shred'
  | 'burn'
  | 'bleed'
  | 'damage_reduction'
  | 'unstoppable'
  | 'invisible'
  | 'bullet_evasion'
  | 'barrier'
  | 'invulnerable'
  | 'reflect'
  | 'debuff_cleanse'
  | 'debuff_resist'
  | 'slow_resist';

export type EffectDelivery =
  | 'targeted'
  | 'targeted_delayed'
  | 'skillshot'
  | 'aoe_instant'
  | 'aoe_delayed'
  | 'channel_cone'
  | 'self_or_ally';

export type UpgradeTier = '1AP' | '2AP' | '5AP';

export interface HeroAbilitySummary {
  slot: 1 | 2 | 3 | 4;
  nameEn: string;
  nameJa: string;
  summaryJa: string;
  summaryEn: string;
}

export interface HeroSkillEffect {
  slot: 1 | 2 | 3 | 4;
  skillEn: string;
  skillJa: string;
  category: EffectCategory;
  effect: HeroEffectType;
  delivery: EffectDelivery;
  upgradeOnly?: UpgradeTier;
  interruptsChannel?: boolean;
  conditional?: boolean;
}

export interface HeroAbilityProfile {
  heroId: number;
  range: 'melee' | 'short' | 'mid' | 'long';
  mobility: 'low' | 'mid' | 'high';
  durability: 'squishy' | 'mid' | 'tanky';
  primaryDamage: 'weapon' | 'spirit' | 'hybrid';
  flight?: boolean;
  meleeHeavy?: boolean;
  sustainedGun?: boolean;
  burstSpirit?: boolean;
  sustain?: boolean;
  channeledUlt?: boolean;
  execute?: boolean;
  wallOrTerrain?: boolean;
  summons?: boolean;
  revive?: boolean;
  buffDrain?: boolean;
  abilities: [HeroAbilitySummary, HeroAbilitySummary, HeroAbilitySummary, HeroAbilitySummary];
  effects: HeroSkillEffect[];
}

export const EFFECT_CATEGORY_ORDER: EffectCategory[] = ['cc', 'debuff', 'defense', 'mitigation'];

export const EFFECT_CATEGORY_LABELS: Record<EffectCategory, { ja: string; en: string }> = {
  cc: { ja: '行動を止める効果', en: 'Hard CC & Lockdown' },
  debuff: { ja: '弱める効果', en: 'Debuffs & DoTs' },
  defense: { ja: '自分を守る・強める効果', en: 'Defensive & Buffs' },
  mitigation: { ja: '解除・軽減の手段', en: 'Cleanse & Resist' },
};

export const EFFECT_LIST_BY_CATEGORY: Record<EffectCategory, HeroEffectType[]> = {
  cc: [
    'stun',
    'sleep',
    'silence',
    'disarm',
    'immobilize',
    'knockup',
    'petrify',
    'freeze',
    'curse',
    'fear',
  ],
  debuff: [
    'slow',
    'fire_rate_slow',
    'anti_heal',
    'bullet_resist_shred',
    'spirit_resist_shred',
    'burn',
    'bleed',
    'damage_reduction',
  ],
  defense: [
    'unstoppable',
    'invisible',
    'bullet_evasion',
    'barrier',
    'invulnerable',
    'reflect',
  ],
  mitigation: ['debuff_cleanse', 'debuff_resist', 'slow_resist'],
};

export const HERO_EFFECT_LABELS: Record<
  HeroEffectType,
  { ja: string; en: string; category: EffectCategory }
> = {
  stun: { ja: 'スタン', en: 'Stun', category: 'cc' },
  sleep: { ja: '睡眠', en: 'Sleep', category: 'cc' },
  silence: { ja: 'サイレンス', en: 'Silence', category: 'cc' },
  disarm: { ja: 'ディスアーム', en: 'Disarm', category: 'cc' },
  immobilize: { ja: '移動不能', en: 'Immobilize', category: 'cc' },
  knockup: { ja: 'ノックアップ', en: 'Knockup', category: 'cc' },
  petrify: { ja: '石化', en: 'Petrify', category: 'cc' },
  freeze: { ja: '凍結', en: 'Freeze', category: 'cc' },
  curse: { ja: '呪い', en: 'Curse', category: 'cc' },
  fear: { ja: '恐怖', en: 'Fear', category: 'cc' },
  slow: { ja: 'スロウ', en: 'Slow', category: 'debuff' },
  fire_rate_slow: { ja: '発射速度低下', en: 'Fire Rate Slow', category: 'debuff' },
  anti_heal: { ja: '回復阻害', en: 'Anti-Heal', category: 'debuff' },
  bullet_resist_shred: { ja: '弾薬耐性低下', en: 'Bullet Resist Shred', category: 'debuff' },
  spirit_resist_shred: { ja: 'スピリット耐性低下', en: 'Spirit Resist Shred', category: 'debuff' },
  burn: { ja: '燃焼', en: 'Burn', category: 'debuff' },
  bleed: { ja: '出血', en: 'Bleed', category: 'debuff' },
  damage_reduction: { ja: '与ダメージ低下', en: 'Damage Reduction', category: 'debuff' },
  unstoppable: { ja: 'アンストッパブル', en: 'Unstoppable', category: 'defense' },
  invisible: { ja: 'インビジブル', en: 'Invisible', category: 'defense' },
  bullet_evasion: { ja: '弾薬回避', en: 'Bullet Evasion', category: 'defense' },
  barrier: { ja: 'バリア', en: 'Barrier', category: 'defense' },
  invulnerable: { ja: '無敵・対象不可', en: 'Invulnerable / Untargetable', category: 'defense' },
  reflect: { ja: '反射・カウンター', en: 'Reflect / Deflect', category: 'defense' },
  debuff_cleanse: { ja: 'デバフ解除', en: 'Debuff Cleanse', category: 'mitigation' },
  debuff_resist: { ja: 'デバフ耐性', en: 'Debuff Resist', category: 'mitigation' },
  slow_resist: { ja: 'スロウ耐性', en: 'Slow Resist', category: 'mitigation' },
};

export const EFFECT_DELIVERY_LABELS: Record<
  EffectDelivery,
  { ja: string; en: string; shortJa: string; shortEn: string }
> = {
  targeted: {
    ja: '対象指定・確定',
    en: 'Targeted (Guaranteed)',
    shortJa: '対象指定',
    shortEn: 'Targeted',
  },
  targeted_delayed: {
    ja: '対象指定・遅延',
    en: 'Targeted (Delayed)',
    shortJa: '指定遅延',
    shortEn: 'Delayed Target',
  },
  skillshot: {
    ja: 'スキルショット',
    en: 'Skillshot',
    shortJa: '弾道',
    shortEn: 'Skillshot',
  },
  aoe_instant: {
    ja: '即時範囲',
    en: 'Instant AoE',
    shortJa: '範囲',
    shortEn: 'AoE',
  },
  aoe_delayed: {
    ja: '遅延範囲・設置',
    en: 'Delayed AoE / Trap',
    shortJa: '遅延範囲',
    shortEn: 'Delayed AoE',
  },
  channel_cone: {
    ja: '詠唱・継続',
    en: 'Channeled / Cone',
    shortJa: '詠唱',
    shortEn: 'Channel',
  },
  self_or_ally: {
    ja: '自己・味方',
    en: 'Self / Ally',
    shortJa: '自己/味方',
    shortEn: 'Self/Ally',
  },
};

function eff(
  slot: 1 | 2 | 3 | 4,
  skillEn: string,
  skillJa: string,
  effect: HeroEffectType,
  delivery: EffectDelivery,
  opts?: { upgradeOnly?: UpgradeTier; interruptsChannel?: boolean; conditional?: boolean }
): HeroSkillEffect {
  return {
    slot,
    skillEn,
    skillJa,
    category: HERO_EFFECT_LABELS[effect].category,
    effect,
    delivery,
    ...(opts?.upgradeOnly ? { upgradeOnly: opts.upgradeOnly } : {}),
    ...(opts?.interruptsChannel !== undefined ? { interruptsChannel: opts.interruptsChannel } : {}),
    ...(opts?.conditional ? { conditional: true } : {}),
  };
}

/**
 * Verified December 2026 skill kits and status effects for all 44 playable Deadlock heroes.
 */
export const HERO_ABILITY_PROFILES: Record<number, HeroAbilityProfile> = {
  1: {
    heroId: 1,
    range: 'mid',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    sustainedGun: true,
    burstSpirit: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Napalm', nameJa: 'ナパーム', summaryJa: '扇状に油を撒きスロウ＋被ダメ増加（5APで回復阻害）', summaryEn: 'Cone slows enemies and amplifies damage taken (5AP adds anti-heal).' },
      { slot: 2, nameEn: 'Flame Dash', nameJa: 'フレイムダッシュ', summaryJa: 'スロウ耐性付き高速ダッシュ＋燃焼トレイル', summaryEn: 'Dash with slow resist leaving a burning trail.' },
      { slot: 3, nameEn: 'Afterburn', nameJa: 'アフターバーン', summaryJa: '銃撃蓄積で燃焼継続ダメージ（2APでスピリット与ダメ低下）', summaryEn: 'Bullets build up burn DoT (2AP reduces enemy spirit damage).' },
      { slot: 4, nameEn: 'Concussive Combustion', nameJa: 'スタンバースト', summaryJa: '3.25秒後に周囲へ大ダメージ＆範囲スタン（中断不可）', summaryEn: 'Uninterruptible delayed self-bomb that stuns nearby enemies.' },
    ],
    effects: [
      eff(1, 'Napalm', 'ナパーム', 'slow', 'aoe_instant'),
      eff(1, 'Napalm', 'ナパーム', 'anti_heal', 'aoe_instant', { upgradeOnly: '5AP' }),
      eff(2, 'Flame Dash', 'フレイムダッシュ', 'slow_resist', 'self_or_ally'),
      eff(2, 'Flame Dash', 'フレイムダッシュ', 'burn', 'aoe_instant'),
      eff(3, 'Afterburn', 'アフターバーン', 'burn', 'skillshot'),
      eff(3, 'Afterburn', 'アフターバーン', 'damage_reduction', 'skillshot', { upgradeOnly: '2AP' }),
      eff(4, 'Concussive Combustion', 'スタンバースト', 'stun', 'aoe_delayed', { interruptsChannel: true }),
    ],
  },
  2: {
    heroId: 2,
    range: 'mid',
    mobility: 'mid',
    durability: 'mid',
    primaryDamage: 'spirit',
    burstSpirit: true,
    channeledUlt: true,
    flight: true,
    abilities: [
      { slot: 1, nameEn: 'Lightning Ball', nameJa: 'ライトニングボール', summaryJa: '直進して持続ダメージを与える雷球（2APでスロウ）', summaryEn: 'Traveling electric orb dealing AoE DPS (2AP adds slow).' },
      { slot: 2, nameEn: 'Static Charge', nameJa: 'スタティックチャージ', summaryJa: '対象に付与し3.5秒後に周囲ごとスタン（対象指定・遅延）', summaryEn: 'Targeted delayed charge that stuns enemies in an area after 3.5s.' },
      { slot: 3, nameEn: 'Power Surge', nameJa: 'パワーサージ', summaryJa: '銃撃に連鎖雷を付与（5APでスピリット耐性低下）', summaryEn: 'Weapon shots arc lightning (5AP shreds spirit resist).' },
      { slot: 4, nameEn: 'Storm Cloud', nameJa: 'ストームクラウド', summaryJa: '空中に浮かび広範囲へ雷雨を降らせる詠唱ウルト', summaryEn: 'Aerial channeled AoE storm cloud blocked by line of sight.' },
    ],
    effects: [
      eff(1, 'Lightning Ball', 'ライトニングボール', 'slow', 'aoe_delayed', { upgradeOnly: '2AP' }),
      eff(2, 'Static Charge', 'スタティックチャージ', 'stun', 'targeted_delayed', { interruptsChannel: true }),
      eff(3, 'Power Surge', 'パワーサージ', 'spirit_resist_shred', 'skillshot', { upgradeOnly: '5AP' }),
    ],
  },
  3: {
    heroId: 3,
    range: 'long',
    mobility: 'high',
    durability: 'squishy',
    primaryDamage: 'weapon',
    flight: true,
    sustainedGun: true,
    execute: true,
    abilities: [
      { slot: 1, nameEn: 'Stake', nameJa: 'テザーステイク', summaryJa: '着弾範囲の敵を杭に繋ぎ移動範囲制限＋スロウ', summaryEn: 'Tethers hit enemies to an area with slow (does not interrupt channels).' },
      { slot: 2, nameEn: 'Flight', nameJa: 'フライト', summaryJa: '上空飛行＋弾丸にスピリット追加ダメ＆アイテム射程増', summaryEn: 'Takes flight with bonus spirit bullet damage and item range.' },
      { slot: 3, nameEn: 'Crow Familiar', nameJa: 'クロウ・ファミリア', summaryJa: '現在HP割合の出血＋弾薬/スピリット耐性低下（1APで回復阻害）', summaryEn: 'Applies bleed and shreds both resists (1AP adds anti-heal).' },
      { slot: 4, nameEn: 'Assassinate', nameJa: 'アサシネイト', summaryJa: 'HP50%以下に追加ダメ＆キルで武器ダメ永続増加の狙撃', summaryEn: 'Long-range scoped execute that permanently grants weapon damage on kill.' },
    ],
    effects: [
      eff(1, 'Stake', 'テザーステイク', 'immobilize', 'skillshot', { interruptsChannel: false }),
      eff(1, 'Stake', 'テザーステイク', 'slow', 'skillshot'),
      eff(3, 'Crow Familiar', 'クロウ・ファミリア', 'bleed', 'skillshot'),
      eff(3, 'Crow Familiar', 'クロウ・ファミリア', 'bullet_resist_shred', 'skillshot'),
      eff(3, 'Crow Familiar', 'クロウ・ファミリア', 'spirit_resist_shred', 'skillshot'),
      eff(3, 'Crow Familiar', 'クロウ・ファミリア', 'anti_heal', 'skillshot', { upgradeOnly: '1AP' }),
    ],
  },
  4: {
    heroId: 4,
    range: 'mid',
    mobility: 'low',
    durability: 'tanky',
    primaryDamage: 'spirit',
    burstSpirit: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Essence Bomb', nameJa: 'エッセンスボム', summaryJa: '自傷と引き換えに高火力AoE爆弾を投擲', summaryEn: 'Sacrifices health to throw a high-damage AoE bomb.' },
      { slot: 2, nameEn: 'Life Drain', nameJa: 'ライフドレイン', summaryJa: '射線内の敵からHPを吸収し続けるテザー', summaryEn: 'Line-of-sight tether that drains enemy health.' },
      { slot: 3, nameEn: 'Malice', nameJa: 'マリス', summaryJa: 'スロウ＆自身からの被ダメ増加スタックを付与する弾', summaryEn: 'Blood shards apply slow and stacking damage amp.' },
      { slot: 4, nameEn: 'Soul Exchange', nameJa: 'ソウルエクスチェンジ', summaryJa: '近距離でHP割合を入れ替え＋瞬間スロウ（2APで周囲サイレンス）', summaryEn: 'Swaps health ratio with target (2AP silences nearby enemies for 3s).' },
    ],
    effects: [
      eff(3, 'Malice', 'マリス', 'slow', 'skillshot'),
      eff(4, 'Soul Exchange', 'ソウルエクスチェンジ', 'slow', 'targeted'),
      eff(4, 'Soul Exchange', 'ソウルエクスチェンジ', 'silence', 'aoe_instant', { upgradeOnly: '2AP', interruptsChannel: false }),
    ],
  },
  6: {
    heroId: 6,
    range: 'melee',
    mobility: 'mid',
    durability: 'tanky',
    primaryDamage: 'hybrid',
    meleeHeavy: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Siphon Life', nameJa: 'サイフォンライフ', summaryJa: '周囲から継続HP吸収ダメージを与えるオーラ', summaryEn: 'Drains health over time from nearby enemies.' },
      { slot: 2, nameEn: 'Shoulder Charge', nameJa: 'ショルダーチャージ', summaryJa: '敵を押し込み壁当てでスタン（1APでスロウ）', summaryEn: 'Charges forward pushing enemies; wall impact stuns (1AP adds slow).' },
      { slot: 3, nameEn: 'Infernal Resilience', nameJa: 'ヘル・レジリエンス', summaryJa: '被ダメの一部を時間再生（5APでデバフ耐性）', summaryEn: 'Passively regenerates part of damage taken (5AP adds debuff resist).' },
      { slot: 4, nameEn: 'Seismic Impact', nameJa: 'サイズミック・インパクト', summaryJa: '跳躍して着地範囲をスタン（5APで詠唱中アンストッパブル）', summaryEn: 'Leaps and slams to stun an area (5AP grants unstoppable).' },
    ],
    effects: [
      eff(2, 'Shoulder Charge', 'ショルダーチャージ', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(2, 'Shoulder Charge', 'ショルダーチャージ', 'stun', 'aoe_instant', { interruptsChannel: true }),
      eff(2, 'Shoulder Charge', 'ショルダーチャージ', 'slow', 'aoe_instant', { upgradeOnly: '1AP' }),
      eff(3, 'Infernal Resilience', 'ヘル・レジリエンス', 'debuff_resist', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(4, 'Seismic Impact', 'サイズミック・インパクト', 'stun', 'aoe_instant', { interruptsChannel: true }),
      eff(4, 'Seismic Impact', 'サイズミック・インパクト', 'unstoppable', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  7: {
    heroId: 7,
    range: 'mid',
    mobility: 'high',
    durability: 'squishy',
    primaryDamage: 'weapon',
    sustainedGun: true,
    abilities: [
      { slot: 1, nameEn: 'Card Trick', nameJa: 'カードトリック', summaryJa: 'スートに応じ耐性低下・スロウ等を付与する誘導カード', summaryEn: 'Summoned cards shred resists, slow, burst, or heal by suit.' },
      { slot: 2, nameEn: 'Project Mind', nameJa: 'プロジェクトマインド', summaryJa: '指定地点へテレポート（2APでバリア付与）', summaryEn: 'Teleports to target location (2AP grants barrier).' },
      { slot: 3, nameEn: 'Full Auto', nameJa: 'フルオート', summaryJa: '発射速度UP＆弾丸にスピリット追加ダメ', summaryEn: 'Boosts fire rate and adds spirit damage per bullet.' },
      { slot: 4, nameEn: 'Telekinesis', nameJa: 'テレキネシス', summaryJa: '対象を持ち上げ叩きつけ移動スキル・スタミナ封じ＋スロウ', summaryEn: 'Targeted lift and slam applying slow and locking movement/stamina.' },
    ],
    effects: [
      eff(1, 'Card Trick', 'カードトリック', 'bullet_resist_shred', 'skillshot'),
      eff(1, 'Card Trick', 'カードトリック', 'spirit_resist_shred', 'skillshot'),
      eff(1, 'Card Trick', 'カードトリック', 'slow', 'skillshot'),
      eff(2, 'Project Mind', 'プロジェクトマインド', 'barrier', 'self_or_ally', { upgradeOnly: '2AP' }),
      eff(4, 'Telekinesis', 'テレキネシス', 'stun', 'targeted', { interruptsChannel: true }),
      eff(4, 'Telekinesis', 'テレキネシス', 'knockup', 'targeted', { interruptsChannel: false }),
      eff(4, 'Telekinesis', 'テレキネシス', 'immobilize', 'targeted'),
      eff(4, 'Telekinesis', 'テレキネシス', 'slow', 'targeted'),
    ],
  },
  8: {
    heroId: 8,
    range: 'mid',
    mobility: 'low',
    durability: 'tanky',
    primaryDamage: 'weapon',
    sustainedGun: true,
    sustain: true,
    wallOrTerrain: true,
    summons: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Mini Turret', nameJa: 'ミニタレット', summaryJa: '自動攻撃するタレットを設置', summaryEn: 'Deploys autonomous spirit-damage turrets.' },
      { slot: 2, nameEn: 'Medicinal Specter', nameJa: 'スペクターメディック', summaryJa: '周囲の味方を回復する設置型ヒールオーラ', summaryEn: 'Deploys an AoE healing aura for allies.' },
      { slot: 3, nameEn: 'Spectral Wall', nameJa: 'スペクトラル・ウォール', summaryJa: '地形を分断し接触した敵をスロウする壁', summaryEn: 'Raises a terrain wall that slows enemies it hits.' },
      { slot: 4, nameEn: 'Heavy Barrage', nameJa: 'ヘビーバラージ', summaryJa: '指定範囲へ誘導ミサイル連射（1APでスロウ）', summaryEn: 'Channeled volley of rockets (1AP adds move/dash slow).' },
    ],
    effects: [
      eff(3, 'Spectral Wall', 'スペクトラル・ウォール', 'slow', 'aoe_instant'),
      eff(4, 'Heavy Barrage', 'ヘビーバラージ', 'slow', 'channel_cone', { upgradeOnly: '1AP' }),
    ],
  },
  10: {
    heroId: 10,
    range: 'long',
    mobility: 'mid',
    durability: 'mid',
    primaryDamage: 'hybrid',
    sustainedGun: true,
    burstSpirit: true,
    wallOrTerrain: true,
    abilities: [
      { slot: 1, nameEn: 'Pulse Grenade', nameJa: 'パルスグレネード', summaryJa: '拡大しながらタイムスロウ＋被ダメ増加を付与する設置弾', summaryEn: 'Expanding pulsing grenade applying time slow and damage amp.' },
      { slot: 2, nameEn: 'Time Wall', nameJa: 'タイムウォール', summaryJa: '敵弾を止め通過敵をスロウ（2APでサイレンス2.3秒）', summaryEn: 'Stops enemy bullets and slows foes (2AP adds 2.3s silence).' },
      { slot: 3, nameEn: 'Kinetic Carbine', nameJa: 'キネティックカービン', summaryJa: 'チャージ弾で短時間タイムストップ（※詠唱中断なし）', summaryEn: 'Charged shot dealing heavy damage with a brief time-stop (does not interrupt channels).' },
      { slot: 4, nameEn: 'Paradoxical Swap', nameJa: 'パラドックススワップ', summaryJa: '弾道ヒットした敵と位置交換（1APでバリア付与）', summaryEn: 'Skillshot projectile swapping positions (1AP grants barrier).' },
    ],
    effects: [
      eff(1, 'Pulse Grenade', 'パルスグレネード', 'slow', 'aoe_delayed'),
      eff(2, 'Time Wall', 'タイムウォール', 'slow', 'aoe_instant'),
      eff(2, 'Time Wall', 'タイムウォール', 'silence', 'aoe_instant', { upgradeOnly: '2AP', interruptsChannel: false }),
      eff(3, 'Kinetic Carbine', 'キネティックカービン', 'freeze', 'skillshot', { interruptsChannel: false }),
      eff(4, 'Paradoxical Swap', 'パラドックススワップ', 'freeze', 'skillshot', { interruptsChannel: true }),
      eff(4, 'Paradoxical Swap', 'パラドックススワップ', 'barrier', 'self_or_ally', { upgradeOnly: '1AP' }),
    ],
  },
  11: {
    heroId: 11,
    range: 'short',
    mobility: 'mid',
    durability: 'tanky',
    primaryDamage: 'spirit',
    sustain: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Kinetic Pulse', nameJa: 'ストンプパルス', summaryJa: '地面衝撃波でノックアップ（2APで弾薬耐性低下＆スロウ）', summaryEn: 'Ground shockwave knocking enemies up (2AP adds shred & slow).' },
      { slot: 2, nameEn: 'Quantum Entanglement', nameJa: 'クアンタムブリンク', summaryJa: '味方も連れて無敵テレポート（5APで非ウルトデバフ時間50%軽減）', summaryEn: 'Untargetable teleport bringing nearby allies (5AP reduces non-ult debuff duration by 50%).' },
      { slot: 3, nameEn: 'Rejuvenating Aurora', nameJa: 'リジュビネ・オーロラ', summaryJa: '周囲の味方を継続回復するオーラ', summaryEn: 'Channeled AoE heal for self and nearby allies.' },
      { slot: 4, nameEn: 'Singularity', nameJa: 'シンギュラリティ', summaryJa: '周囲の敵を引き寄せ続ける強力な範囲スタン詠唱ウルト', summaryEn: 'Channeled AoE vortex that pulls and stuns nearby enemies.' },
    ],
    effects: [
      eff(1, 'Kinetic Pulse', 'ストンプパルス', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(1, 'Kinetic Pulse', 'ストンプパルス', 'bullet_resist_shred', 'aoe_instant', { upgradeOnly: '2AP' }),
      eff(1, 'Kinetic Pulse', 'ストンプパルス', 'slow', 'aoe_instant', { upgradeOnly: '2AP' }),
      eff(2, 'Quantum Entanglement', 'クアンタムブリンク', 'invulnerable', 'self_or_ally'),
      eff(2, 'Quantum Entanglement', 'クアンタムブリンク', 'debuff_resist', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(4, 'Singularity', 'シンギュラリティ', 'stun', 'aoe_instant', { interruptsChannel: true }),
    ],
  },
  12: {
    heroId: 12,
    range: 'mid',
    mobility: 'high',
    durability: 'tanky',
    primaryDamage: 'spirit',
    sustain: true,
    wallOrTerrain: true,
    abilities: [
      { slot: 1, nameEn: 'Frost Grenade', nameJa: 'フロストグレネード', summaryJa: '範囲スロウ＆ダメージ＋味方回復グレネード', summaryEn: 'Heals allies while damaging and slowing enemies in an area.' },
      { slot: 2, nameEn: 'Ice Path', nameJa: 'アイスパス', summaryJa: '空中にも生成できる氷の道＋スロウ耐性60%', summaryEn: 'Creates an aerial ice trail with 60% slow resist.' },
      { slot: 3, nameEn: 'Arctic Beam', nameJa: 'アークティックビーム', summaryJa: '照射した敵の移動＆発射速度を大きく低下させるビーム', summaryEn: 'Beam that progressively slows move speed and fire rate.' },
      { slot: 4, nameEn: 'Frozen Shelter', nameJa: 'フローズンシェルター', summaryJa: 'ドーム内で味方急速回復・敵スロウ＆建造物凍結（5APでデバフ解除）', summaryEn: 'Impenetrable dome healing allies, slowing foes, freezing objectives (5AP purges).' },
    ],
    effects: [
      eff(1, 'Frost Grenade', 'フロストグレネード', 'slow', 'aoe_instant'),
      eff(2, 'Ice Path', 'アイスパス', 'slow_resist', 'self_or_ally'),
      eff(3, 'Arctic Beam', 'アークティックビーム', 'slow', 'channel_cone'),
      eff(3, 'Arctic Beam', 'アークティックビーム', 'fire_rate_slow', 'channel_cone'),
      eff(4, 'Frozen Shelter', 'フローズンシェルター', 'slow', 'aoe_instant'),
      eff(4, 'Frozen Shelter', 'フローズンシェルター', 'fire_rate_slow', 'aoe_instant', { upgradeOnly: '2AP' }),
      eff(4, 'Frozen Shelter', 'フローズンシェルター', 'debuff_cleanse', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  13: {
    heroId: 13,
    range: 'mid',
    mobility: 'high',
    durability: 'squishy',
    primaryDamage: 'weapon',
    sustainedGun: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Sleep Dagger', nameJa: 'スリープダガー', summaryJa: '対象を睡眠させる短剣（※詠唱スキルは中断しない）', summaryEn: 'Skillshot dagger that sleeps target (does not interrupt channels).' },
      { slot: 2, nameEn: 'Smoke Bomb', nameJa: 'スモークボム', summaryJa: '透明化して移動速度UP（5APで非ウルトデバフ解除）', summaryEn: 'Turns invisible with sprint speed (5AP dispels non-ult debuffs).' },
      { slot: 3, nameEn: 'Fixation', nameJa: 'フィクセーション', summaryJa: '同一対象への銃撃が累積で激増（1APでスロウ）', summaryEn: 'Stacks ramping bullet damage on repeated hits (1AP adds slow).' },
      { slot: 4, nameEn: 'Bullet Dance', nameJa: 'バレットダンス', summaryJa: '弾薬回避を得ながら周囲へ高精度連射するウルト', summaryEn: 'Channeled flurry with bullet evasion firing around Haze.' },
    ],
    effects: [
      eff(1, 'Sleep Dagger', 'スリープダガー', 'sleep', 'skillshot', { interruptsChannel: false }),
      eff(1, 'Sleep Dagger', 'スリープダガー', 'bullet_resist_shred', 'skillshot', { upgradeOnly: '1AP' }),
      eff(1, 'Sleep Dagger', 'スリープダガー', 'slow', 'skillshot', { upgradeOnly: '5AP' }),
      eff(2, 'Smoke Bomb', 'スモークボム', 'invisible', 'self_or_ally'),
      eff(2, 'Smoke Bomb', 'スモークボム', 'debuff_cleanse', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Fixation', 'フィクセーション', 'slow', 'skillshot', { upgradeOnly: '1AP' }),
      eff(4, 'Bullet Dance', 'バレットダンス', 'bullet_evasion', 'self_or_ally'),
    ],
  },
  14: {
    heroId: 14,
    range: 'mid',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    sustainedGun: true,
    burstSpirit: true,
    abilities: [
      { slot: 1, nameEn: 'Powder Keg', nameJa: 'パウダーケグ', summaryJa: '爆破でノックアップ＆燃焼を与える樽', summaryEn: 'Explosive barrel that burns and knocks enemies up.' },
      { slot: 2, nameEn: 'Bounce Pad', nameJa: 'バウンスパッド', summaryJa: '空中移動＆着地爆発（5APで着地スタン）', summaryEn: 'Launch pad with landing slam (5AP adds stomp stun).' },
      { slot: 3, nameEn: 'Crackshot', nameJa: 'クラックショット', summaryJa: '距離減衰なしHS追加ダメ＋スロウ（2APで弾薬耐性低下）', summaryEn: 'Falloff-free headshot proc with slow (2AP shreds bullet resist).' },
      { slot: 4, nameEn: 'Spirit Lasso', nameJa: 'スピリットラッソ', summaryJa: '対象を縄で拘束・スタンして引きずる対象指定ウルト', summaryEn: 'Targeted lasso pulling and stunning the enemy hero.' },
    ],
    effects: [
      eff(1, 'Powder Keg', 'パウダーケグ', 'knockup', 'aoe_delayed', { interruptsChannel: false }),
      eff(1, 'Powder Keg', 'パウダーケグ', 'burn', 'aoe_delayed'),
      eff(2, 'Bounce Pad', 'バウンスパッド', 'stun', 'aoe_instant', { upgradeOnly: '5AP', interruptsChannel: true }),
      eff(3, 'Crackshot', 'クラックショット', 'slow', 'skillshot'),
      eff(3, 'Crackshot', 'クラックショット', 'bullet_resist_shred', 'skillshot', { upgradeOnly: '2AP' }),
      eff(4, 'Spirit Lasso', 'スピリットラッソ', 'stun', 'targeted', { interruptsChannel: true }),
      eff(4, 'Spirit Lasso', 'スピリットラッソ', 'knockup', 'targeted'),
    ],
  },
  15: {
    heroId: 15,
    range: 'mid',
    mobility: 'low',
    durability: 'mid',
    primaryDamage: 'spirit',
    burstSpirit: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Exploding Uppercut', nameJa: 'ブラストアッパーカット', summaryJa: '敵を吹き飛ばし着地範囲の発射速度を低下', summaryEn: 'Knocks enemies back; landing AoE reduces fire rate.' },
      { slot: 2, nameEn: 'Sticky Bomb', nameJa: 'スティッキーボム', summaryJa: '起爆で永続スタック増加の付着爆弾（5APでデバフ耐性）', summaryEn: 'Delayed sticky bomb stacking damage (5AP grants debuff resist).' },
      { slot: 3, nameEn: 'Grapple Arm', nameJa: 'グラップルアーム', summaryJa: '最初に当たった相手を引き寄せ減速する長射程フック（※詠唱中断なし）', summaryEn: 'Long-range skillshot hook that reels in and slows the first hero hit (does not interrupt channels).' },
      { slot: 4, nameEn: 'Hyper Beam', nameJa: 'ハイパービーム', summaryJa: 'スロウ付き貫通ビームを放つ詠唱ウルト', summaryEn: 'Channeled long-range laser beam applying slow.' },
    ],
    effects: [
      eff(1, 'Exploding Uppercut', 'ブラストアッパーカット', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(1, 'Exploding Uppercut', 'ブラストアッパーカット', 'fire_rate_slow', 'aoe_instant'),
      eff(2, 'Sticky Bomb', 'スティッキーボム', 'debuff_resist', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Grapple Arm', 'グラップルアーム', 'knockup', 'skillshot', { interruptsChannel: false }),
      eff(3, 'Grapple Arm', 'グラップルアーム', 'slow', 'skillshot'),
      eff(4, 'Hyper Beam', 'ハイパービーム', 'slow', 'channel_cone'),
    ],
  },
  16: {
    heroId: 16,
    range: 'melee',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    meleeHeavy: true,
    burstSpirit: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Gloom Bombs', nameJa: 'グルームボム', summaryJa: '時間差起爆の爆弾群（2APで近接耐性低下）', summaryEn: 'Cluster bombs (2AP shreds melee resist).' },
      { slot: 2, nameEn: 'Leaping Slash', nameJa: 'リーピングスラッシュ', summaryJa: '突進回転斬り（ヒットで回復）', summaryEn: 'Dash slash dealing melee damage and healing on hero hit.' },
      { slot: 3, nameEn: 'Ava', nameJa: 'アヴァ', summaryJa: '猫姿で高速移動＆ミニマップ非表示（被弾で解除）', summaryEn: 'Stealth cat form hidden from minimap with ramping move speed.' },
      { slot: 4, nameEn: 'Return to Shadows', nameJa: 'シャドウバースト', summaryJa: '3秒間対象不可の影化→出現時に周囲ダメージ（5APでCDリセット＋回復）', summaryEn: 'Untargetable shadow form erupting after delay (5AP heals and resets CDs).' },
    ],
    effects: [
      eff(3, 'Ava', 'アヴァ', 'invisible', 'self_or_ally'),
      eff(4, 'Return to Shadows', 'シャドウバースト', 'invulnerable', 'self_or_ally'),
    ],
  },
  17: {
    heroId: 17,
    range: 'long',
    mobility: 'mid',
    durability: 'squishy',
    primaryDamage: 'hybrid',
    flight: true,
    burstSpirit: true,
    sustainedGun: true,
    execute: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Charged Shot', nameJa: 'チャージショット', summaryJa: '壁反射(5AP)も可能な高火力貫通矢', summaryEn: 'Piercing charged spirit arrow.' },
      { slot: 2, nameEn: 'Rain of Arrows', nameJa: 'レインアロー', summaryJa: '空中滑空＋マルチショット（1APスロウ、5AP弾薬回避）', summaryEn: 'Aerial glide with multishot (1AP slow, 5AP bullet evasion).' },
      { slot: 3, nameEn: 'Spirit Snare', nameJa: 'スピリットスネア', summaryJa: '踏んだ敵へ呪い（沈黙＋ディスアーム＋アイテム封じ）を付与する罠', summaryEn: 'Delayed trap applying Curse (interrupt, silence, disarm, item lock).' },
      { slot: 4, nameEn: 'Guided Owl', nameJa: 'ガイドアウル', summaryJa: '操作可能な爆発スタンフクロウ（5APでHP22%以下処刑）', summaryEn: 'Steered owl explosion that stuns (5AP executes below 22% HP).' },
    ],
    effects: [
      eff(2, 'Rain of Arrows', 'レインアロー', 'slow', 'skillshot', { upgradeOnly: '1AP' }),
      eff(2, 'Rain of Arrows', 'レインアロー', 'bullet_evasion', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Spirit Snare', 'スピリットスネア', 'curse', 'aoe_delayed', { interruptsChannel: true }),
      eff(3, 'Spirit Snare', 'スピリットスネア', 'slow', 'aoe_delayed'),
      eff(3, 'Spirit Snare', 'スピリットスネア', 'bullet_resist_shred', 'aoe_delayed', { upgradeOnly: '2AP' }),
      eff(4, 'Guided Owl', 'ガイドアウル', 'stun', 'channel_cone', { interruptsChannel: true }),
    ],
  },
  18: {
    heroId: 18,
    range: 'melee',
    mobility: 'mid',
    durability: 'tanky',
    primaryDamage: 'spirit',
    meleeHeavy: true,
    sustain: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Scorn', nameJa: 'スコーン', summaryJa: '周囲へダメージ＆大幅回復（5APで被ダメ増加スタック）', summaryEn: 'AoE damage healing heavily on heroes.' },
      { slot: 2, nameEn: 'Burrow', nameJa: '穴掘り', summaryJa: '高耐性で地中移動→飛び出しで範囲ノックアップ＆スロウ', summaryEn: 'High-resist burrow emerging with knockup, slow, and spin DPS.' },
      { slot: 3, nameEn: 'Sand Blast', nameJa: 'サンドブラスト', summaryJa: '前方の敵をディスアームする砂嵐（2APでスロウ）', summaryEn: 'Cone spray disarming enemies (2AP adds slow and dash slow).' },
      { slot: 4, nameEn: 'Combo', nameJa: '袋叩き', summaryJa: '対象指定の確定長時間スタン＋キルで最大HP永続増加', summaryEn: 'Targeted lockdown stun dealing DPS and granting permanent max HP on kill.' },
    ],
    effects: [
      eff(2, 'Burrow', '穴掘り', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(2, 'Burrow', '穴掘り', 'slow', 'aoe_instant'),
      eff(3, 'Sand Blast', 'サンドブラスト', 'disarm', 'aoe_instant'),
      eff(3, 'Sand Blast', 'サンドブラスト', 'slow', 'aoe_instant', { upgradeOnly: '2AP' }),
      eff(4, 'Combo', '袋叩き', 'stun', 'targeted', { interruptsChannel: true }),
    ],
  },
  19: {
    heroId: 19,
    range: 'melee',
    mobility: 'high',
    durability: 'tanky',
    primaryDamage: 'hybrid',
    meleeHeavy: true,
    sustain: true,
    execute: true,
    abilities: [
      { slot: 1, nameEn: 'Serrated Knives', nameJa: 'セレイテッド・ナイフ', summaryJa: 'スタック型出血ナイフ（激昂MAX時はスロウ＆現在HP割合）', summaryEn: 'Stacking bleed knives (full rage adds slow and current HP damage).' },
      { slot: 2, nameEn: 'Slice and Dice', nameJa: 'スライス＆ダイス', summaryJa: '前方ダッシュ斬りでスピリット耐性低下を付与', summaryEn: 'Dash slash stacking spirit resist shred.' },
      { slot: 3, nameEn: 'Bloodletting', nameJa: 'ブラッドレッティング', summaryJa: '被ダメの一部を遅延化し発動で消去', summaryEn: 'Defers incoming damage over time; activate to clear a portion.' },
      { slot: 4, nameEn: 'Killing Blow', nameJa: 'キリングブロー', summaryJa: 'HP閾値以下の敵へ跳躍して即死処刑（成功で再発動可）', summaryEn: 'Targeted leap executing low-HP heroes (resets on execute).' },
    ],
    effects: [
      eff(1, 'Serrated Knives', 'セレイテッド・ナイフ', 'bleed', 'skillshot'),
      eff(1, 'Serrated Knives', 'セレイテッド・ナイフ', 'slow', 'skillshot'),
      eff(2, 'Slice and Dice', 'スライス＆ダイス', 'spirit_resist_shred', 'aoe_instant'),
    ],
  },
  20: {
    heroId: 20,
    range: 'mid',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    flight: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Entangling Thorns', nameJa: '絡みつくイバラ', summaryJa: '範囲スロウ＆継続ダメ（5APで2秒滞在敵を移動不能）', summaryEn: 'Ground thorns slowing and damaging (5AP immobilizes after 2s).' },
      { slot: 2, nameEn: 'Kudzu Connection', nameJa: 'イバラの絆', summaryJa: '味方とリンクし回復共有＆発射速度UP', summaryEn: 'Tethers an ally to share healing, fire rate, and bullet lifesteal.' },
      { slot: 3, nameEn: 'Stone Form', nameJa: 'ストーンフォーム', summaryJa: '無敵石化で落下し周囲スタン＆HP回復', summaryEn: 'Impervious stone slam stunning nearby enemies and healing self.' },
      { slot: 4, nameEn: 'Air Drop', nameJa: 'エアドロップ', summaryJa: '味方を抱えて飛行＆爆撃（1APスロウ、2APバリア、5APサイレンス）', summaryEn: 'Carries an ally airborne before exploding (1AP slow, 2AP barrier, 5AP silence).' },
    ],
    effects: [
      eff(1, 'Entangling Thorns', '絡みつくイバラ', 'slow', 'aoe_delayed'),
      eff(1, 'Entangling Thorns', '絡みつくイバラ', 'immobilize', 'aoe_delayed', { upgradeOnly: '5AP' }),
      eff(3, 'Stone Form', 'ストーンフォーム', 'invulnerable', 'self_or_ally'),
      eff(3, 'Stone Form', 'ストーンフォーム', 'stun', 'aoe_instant', { interruptsChannel: true }),
      eff(4, 'Air Drop', 'エアドロップ', 'slow', 'aoe_instant', { upgradeOnly: '1AP' }),
      eff(4, 'Air Drop', 'エアドロップ', 'barrier', 'self_or_ally', { upgradeOnly: '2AP' }),
      eff(4, 'Air Drop', 'エアドロップ', 'silence', 'aoe_instant', { upgradeOnly: '5AP', interruptsChannel: false }),
    ],
  },
  25: {
    heroId: 25,
    range: 'short',
    mobility: 'mid',
    durability: 'tanky',
    primaryDamage: 'weapon',
    sustainedGun: true,
    sustain: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Alchemical Flask', nameJa: 'アルケミカルフラスコ', summaryJa: 'スロウ＆武器ダメ低下（5APで発射速度低下）', summaryEn: 'Reduces enemy move speed and weapon damage (5AP slows fire rate).' },
      { slot: 2, nameEn: 'Willpower', nameJa: 'ウィルパワー', summaryJa: 'バリア＆移動速度UP（5APでデバフ耐性）', summaryEn: 'Grants barrier and move speed (5AP adds debuff resist).' },
      { slot: 3, nameEn: 'Binding Word', nameJa: 'バインディングワード', summaryJa: '対象指定・2.8秒後に移動不能（5APで待機中サイレンス）', summaryEn: 'Delayed curse immobilizing foes who stay in range (5AP silences during delay).' },
      { slot: 4, nameEn: 'Last Stand', nameJa: 'ラストスタンド', summaryJa: '2秒詠唱後に高耐性＆吸収パルス（恐怖無効・5APアンストッパブル）', summaryEn: 'High-resist lifesteal pulses (fear immune; 5AP unstoppable).' },
    ],
    effects: [
      eff(1, 'Alchemical Flask', 'アルケミカルフラスコ', 'damage_reduction', 'aoe_instant'),
      eff(1, 'Alchemical Flask', 'アルケミカルフラスコ', 'slow', 'aoe_instant'),
      eff(1, 'Alchemical Flask', 'アルケミカルフラスコ', 'fire_rate_slow', 'aoe_instant', { upgradeOnly: '5AP' }),
      eff(2, 'Willpower', 'ウィルパワー', 'barrier', 'self_or_ally'),
      eff(2, 'Willpower', 'ウィルパワー', 'debuff_resist', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Binding Word', 'バインディングワード', 'immobilize', 'targeted_delayed'),
      eff(3, 'Binding Word', 'バインディングワード', 'silence', 'targeted_delayed', { upgradeOnly: '5AP', interruptsChannel: false }),
      eff(4, 'Last Stand', 'ラストスタンド', 'unstoppable', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  27: {
    heroId: 27,
    range: 'melee',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    meleeHeavy: true,
    burstSpirit: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Power Slash', nameJa: 'パワースラッシュ', summaryJa: 'チャージ剣撃（1APでスロウ付与）', summaryEn: 'Charged long slash (1AP adds slow).' },
      { slot: 2, nameEn: 'Flying Slash', nameJa: 'フライングスラッシュ', summaryJa: '対象へワイヤー接近＆着地スロウ', summaryEn: 'Grapples to target hero applying slow.' },
      { slot: 3, nameEn: 'Crimson Slash', nameJa: 'クリムゾンスラッシュ', summaryJa: '前方範囲斬りで発射速度低下＆自身回復', summaryEn: 'Cone slash reducing fire rate and healing on hit.' },
      { slot: 4, nameEn: 'Shadow Transformation', nameJa: 'トランスシャドウ', summaryJa: '変身無敵＆全スキル回復＋CC無効＆高耐性', summaryEn: 'Invulnerable transform resetting CDs with debuff immunity and high resists.' },
    ],
    effects: [
      eff(1, 'Power Slash', 'パワースラッシュ', 'slow', 'skillshot', { upgradeOnly: '1AP' }),
      eff(2, 'Flying Slash', 'フライングスラッシュ', 'slow', 'targeted'),
      eff(3, 'Crimson Slash', 'クリムゾンスラッシュ', 'fire_rate_slow', 'aoe_instant'),
      eff(4, 'Shadow Transformation', 'トランスシャドウ', 'invulnerable', 'self_or_ally'),
      eff(4, 'Shadow Transformation', 'トランスシャドウ', 'unstoppable', 'self_or_ally'),
    ],
  },
  31: {
    heroId: 31,
    range: 'short',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'spirit',
    flight: true,
    burstSpirit: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Ground Strike', nameJa: 'グラウンドストライク', summaryJa: '空中急降下範囲攻撃（2APでノックアップ＆スロウ）', summaryEn: 'Airborne dive stomp (2AP adds knockup and slow).' },
      { slot: 2, nameEn: 'Grapple', nameJa: 'グラップル', summaryJa: '対象へ空中飛翔しジャンプ/ダッシュ回数リセット', summaryEn: 'Aerial grapple resetting air jumps and dashes.' },
      { slot: 3, nameEn: 'Flog', nameJa: 'ウィップ', summaryJa: '鞭で回復攻撃（1APスロウ、2AP発射速度低下）', summaryEn: 'Healing whip cone (1AP slow, 2AP fire rate slow).' },
      { slot: 4, nameEn: 'Death Slam', nameJa: 'デススラム', summaryJa: '視線内の複数敵をロックして叩きつけスタン＆スロウ', summaryEn: 'Channeled AoE whip slam lifting, stunning, and slowing enemies.' },
    ],
    effects: [
      eff(1, 'Ground Strike', 'グラウンドストライク', 'knockup', 'aoe_instant', { upgradeOnly: '2AP', interruptsChannel: false }),
      eff(1, 'Ground Strike', 'グラウンドストライク', 'slow', 'aoe_instant', { upgradeOnly: '2AP' }),
      eff(3, 'Flog', 'ウィップ', 'slow', 'aoe_instant', { upgradeOnly: '1AP' }),
      eff(3, 'Flog', 'ウィップ', 'fire_rate_slow', 'aoe_instant', { upgradeOnly: '2AP' }),
      eff(4, 'Death Slam', 'デススラム', 'stun', 'aoe_delayed', { interruptsChannel: true }),
      eff(4, 'Death Slam', 'デススラム', 'knockup', 'aoe_delayed'),
      eff(4, 'Death Slam', 'デススラム', 'slow', 'aoe_delayed'),
    ],
  },
  35: {
    heroId: 35,
    range: 'short',
    mobility: 'high',
    durability: 'tanky',
    primaryDamage: 'spirit',
    meleeHeavy: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Splatter', nameJa: 'スプラッター', summaryJa: '着弾後にスロウ沼を残すスライム弾', summaryEn: 'Bouncing goo bomb leaving slowing puddles.' },
      { slot: 2, nameEn: 'The Cube', nameJa: 'ザ・キューブ', summaryJa: '自身/味方を無敵回復キューブで保護（5APで非ウルトデバフ解除）', summaryEn: 'Encases self or ally in protective healing cube (5AP cleanses non-ult debuffs).' },
      { slot: 3, nameEn: 'Puddle Punch', nameJa: 'パドルパンチ', summaryJa: '指定位置からノックアップ＆スロウの巨拳（パリィ可）', summaryEn: 'Parryable giant fist knocking up and slowing enemies in an area.' },
      { slot: 4, nameEn: 'Goo Ball', nameJa: 'スライムボール', summaryJa: '高耐性の巨大球に変身し接触敵をスタン', summaryEn: 'High-resist rolling ball stunning enemies on contact.' },
    ],
    effects: [
      eff(1, 'Splatter', 'スプラッター', 'slow', 'aoe_instant'),
      eff(2, 'The Cube', 'ザ・キューブ', 'invulnerable', 'self_or_ally'),
      eff(2, 'The Cube', 'ザ・キューブ', 'debuff_cleanse', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Puddle Punch', 'パドルパンチ', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(3, 'Puddle Punch', 'パドルパンチ', 'slow', 'aoe_instant'),
      eff(4, 'Goo Ball', 'スライムボール', 'stun', 'aoe_instant', { interruptsChannel: true }),
    ],
  },
  50: {
    heroId: 50,
    range: 'short',
    mobility: 'high',
    durability: 'squishy',
    primaryDamage: 'spirit',
    burstSpirit: true,
    abilities: [
      { slot: 1, nameEn: 'Barrage', nameJa: 'バラージ', summaryJa: 'スロウ＆与ダメ増加スタックを稼ぐ連射弾', summaryEn: 'Slowing spirit projectiles stacking damage amp.' },
      { slot: 2, nameEn: 'Flying Cloak', nameJa: 'フライングクローク', summaryJa: '前方にマントを飛ばし任意でテレポート', summaryEn: 'Sends a cloak forward to teleport to.' },
      { slot: 3, nameEn: "Enchanter's Satchel", nameJa: 'マジシャンズバッグ', summaryJa: '無敵潜伏→出現範囲ダメ（5APでスロウ＆発射速度低下）', summaryEn: 'Untargetable suitcase escape (5AP slows move and fire rate).' },
      { slot: 4, nameEn: 'Affliction', nameJa: 'アフリクション', summaryJa: '周囲へ強力な非致死DoT（5APで回復完全阻害）', summaryEn: 'AoE non-lethal heavy DoT (5AP prevents all healing).' },
    ],
    effects: [
      eff(1, 'Barrage', 'バラージ', 'slow', 'aoe_instant'),
      eff(3, "Enchanter's Satchel", 'マジシャンズバッグ', 'invulnerable', 'self_or_ally'),
      eff(3, "Enchanter's Satchel", 'マジシャンズバッグ', 'slow', 'aoe_instant', { upgradeOnly: '5AP' }),
      eff(3, "Enchanter's Satchel", 'マジシャンズバッグ', 'fire_rate_slow', 'aoe_instant', { upgradeOnly: '5AP' }),
      eff(4, 'Affliction', 'アフリクション', 'anti_heal', 'aoe_instant', { upgradeOnly: '5AP' }),
    ],
  },
  52: {
    heroId: 52,
    range: 'long',
    mobility: 'mid',
    durability: 'mid',
    primaryDamage: 'weapon',
    sustainedGun: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Fire Scarabs', nameJa: 'ファイアスカラベ', summaryJa: 'HP吸収＆与ダメージ低下を与える虫', summaryEn: 'Steals health and reduces enemy outgoing damage.' },
      { slot: 2, nameEn: 'Dust Devil', nameJa: 'ダストデビル', summaryJa: '無敵の竜巻突進で打ち上げ＆スロウ＋弾薬回避', summaryEn: 'Invulnerable tornado dash lifting and slowing foes; grants bullet evasion.' },
      { slot: 3, nameEn: "Djinn's Mark", nameJa: 'ジンの刻印', summaryJa: '銃撃で指数増加マーク（1APスロウ、5AP最大スタック時スタン）', summaryEn: 'Stacking bullet marks (1AP slow, 5AP stuns at max marks).' },
      { slot: 4, nameEn: 'Traveler', nameJa: 'トラベラー', summaryJa: 'ミニマップ上の味方・敵へワープ＋バリア獲得', summaryEn: 'Global minimap teleport granting a barrier.' },
    ],
    effects: [
      eff(1, 'Fire Scarabs', 'ファイアスカラベ', 'damage_reduction', 'skillshot'),
      eff(2, 'Dust Devil', 'ダストデビル', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(2, 'Dust Devil', 'ダストデビル', 'invulnerable', 'self_or_ally'),
      eff(2, 'Dust Devil', 'ダストデビル', 'slow', 'aoe_instant'),
      eff(2, 'Dust Devil', 'ダストデビル', 'bullet_evasion', 'self_or_ally'),
      eff(3, "Djinn's Mark", 'ジンの刻印', 'slow', 'targeted_delayed', { upgradeOnly: '1AP' }),
      eff(3, "Djinn's Mark", 'ジンの刻印', 'stun', 'targeted_delayed', { upgradeOnly: '5AP', interruptsChannel: true }),
      eff(4, 'Traveler', 'トラベラー', 'barrier', 'self_or_ally'),
    ],
  },
  58: {
    heroId: 58,
    range: 'short',
    mobility: 'high',
    durability: 'squishy',
    primaryDamage: 'weapon',
    sustainedGun: true,
    abilities: [
      { slot: 1, nameEn: 'Screwjab Dagger', nameJa: 'スクリュージャブダガー', summaryJa: '累積スロウの短剣（2APで弾薬耐性低下）', summaryEn: 'Stacking slowing dagger (2AP shreds bullet resist).' },
      { slot: 2, nameEn: 'Lethal Venom', nameJa: 'リーサルポイズン', summaryJa: '3秒後に減少HP割合バースト（2APで回復阻害）', summaryEn: 'Delayed missing-HP venom burst (2AP adds anti-heal).' },
      { slot: 3, nameEn: 'Slither', nameJa: 'スリザー', summaryJa: '高速スライド機動（5APでスライド時バリア）', summaryEn: 'Enhanced slide mobility (5AP grants barrier on slide).' },
      { slot: 4, nameEn: 'Petrifying Bola', nameJa: 'ペトリファイボーラ', summaryJa: '直撃で石化（5APで範囲石化）・爆発でスロウ', summaryEn: 'Direct hit petrifies target (5AP AoE petrify); splash slows.' },
    ],
    effects: [
      eff(1, 'Screwjab Dagger', 'スクリュージャブダガー', 'slow', 'skillshot'),
      eff(1, 'Screwjab Dagger', 'スクリュージャブダガー', 'bullet_resist_shred', 'skillshot', { upgradeOnly: '2AP' }),
      eff(2, 'Lethal Venom', 'リーサルポイズン', 'anti_heal', 'targeted_delayed', { upgradeOnly: '2AP' }),
      eff(3, 'Slither', 'スリザー', 'barrier', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(4, 'Petrifying Bola', 'ペトリファイボーラ', 'petrify', 'skillshot', { interruptsChannel: true }),
      eff(4, 'Petrifying Bola', 'ペトリファイボーラ', 'slow', 'aoe_instant'),
    ],
  },
  60: {
    heroId: 60,
    range: 'mid',
    mobility: 'mid',
    durability: 'squishy',
    primaryDamage: 'spirit',
    burstSpirit: true,
    summons: true,
    abilities: [
      { slot: 1, nameEn: 'Vexing Bolt', nameJa: 'ヴェックスボルト', summaryJa: '軌道誘導の魔法弾（1APで発射速度低下）', summaryEn: 'Redirectable magic bolt (1AP slows fire rate).' },
      { slot: 2, nameEn: 'Spectral Assistant', nameJa: 'スペクターアシスタント', summaryJa: '分身召喚＆位置交換＋リロード', summaryEn: 'Summons firing clone with position swap.' },
      { slot: 3, nameEn: 'Rabbit Hex', nameJa: 'ラビットヘックス', summaryJa: '範囲内をウサギ化する呪い（※詠唱中断なし）', summaryEn: 'Delayed AoE rabbit hex (does not interrupt channels).' },
      { slot: 4, nameEn: 'Audience Participation', nameJa: 'イミテーションマジック', summaryJa: '敵ヒーローのウルトをコピーして発動', summaryEn: 'Copies an enemy hero ultimate.' },
    ],
    effects: [
      eff(1, 'Vexing Bolt', 'ヴェックスボルト', 'fire_rate_slow', 'skillshot', { upgradeOnly: '1AP' }),
      eff(3, 'Rabbit Hex', 'ラビットヘックス', 'curse', 'aoe_delayed', { interruptsChannel: false }),
    ],
  },
  63: {
    heroId: 63,
    range: 'short',
    mobility: 'high',
    durability: 'squishy',
    primaryDamage: 'spirit',
    burstSpirit: true,
    execute: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Rake', nameJa: 'レーキ', summaryJa: '減少HP割合ダメージ＆キル回復の近接扇攻撃', summaryEn: 'Cone strike scaling with missing HP and healing on kill.' },
      { slot: 2, nameEn: 'Sanguine Retreat', nameJa: 'サングインブリンク', summaryJa: '対象不可になって飛翔回避（再発動可）', summaryEn: 'Untargetable blink flight with recast window.' },
      { slot: 3, nameEn: 'Love Bites', nameJa: 'ラヴファング', summaryJa: '累積で追加スピリット爆発（1APでスロウ）', summaryEn: 'Bonus spirit bullets bursting on build-up (1AP adds slow).' },
      { slot: 4, nameEn: 'Nox Nostra', nameJa: 'ノックス・ノストラ', summaryJa: '追尾コウモリ群で持続ダメ＆サイレンスを付与', summaryEn: 'Cloud of seeking bats dealing damage and applying silence.' },
    ],
    effects: [
      eff(2, 'Sanguine Retreat', 'サングインブリンク', 'invulnerable', 'self_or_ally'),
      eff(3, 'Love Bites', 'ラヴファング', 'slow', 'skillshot', { upgradeOnly: '1AP' }),
      eff(4, 'Nox Nostra', 'ノックス・ノストラ', 'silence', 'channel_cone', { interruptsChannel: false }),
    ],
  },
  64: {
    heroId: 64,
    range: 'short',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'weapon',
    meleeHeavy: true,
    sustainedGun: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Rend', nameJa: 'クロー', summaryJa: '近距離で近接扱いになる扇撃（5APで2秒サイレンス）', summaryEn: 'Cone swipe hitting as melee up close (5AP adds 2s silence).' },
      { slot: 2, nameEn: "Stalker's Mark", nameJa: '追跡者の刻印', summaryJa: '出血弾＋背後ワープ（1AP弾薬耐性低下、5AP回復阻害）', summaryEn: 'Bleed mark with teleport behind (1AP shred, 5AP anti-heal).' },
      { slot: 3, nameEn: 'Bloodscent', nameJa: '血への嗅覚', summaryJa: '孤立した敵へのダメ増＆キルで永続武器ダメUP', summaryEn: 'Amplifies damage vs isolated foes and scales permanently on kill.' },
      { slot: 4, nameEn: 'Eternal Night', nameJa: 'エターナルナイト', summaryJa: '最大2体の視界を極端に奪い孤立判定＆自身の速度・スピリット追撃UP', summaryEn: "Severely restricts target heroes' vision, treating them as isolated while boosting speed and spirit procs." },
    ],
    effects: [
      eff(1, 'Rend', 'クロー', 'silence', 'aoe_instant', { upgradeOnly: '5AP', interruptsChannel: false }),
      eff(2, "Stalker's Mark", '追跡者の刻印', 'bleed', 'skillshot'),
      eff(2, "Stalker's Mark", '追跡者の刻印', 'bullet_resist_shred', 'skillshot', { upgradeOnly: '1AP' }),
      eff(2, "Stalker's Mark", '追跡者の刻印', 'anti_heal', 'skillshot', { upgradeOnly: '5AP' }),
    ],
  },
  65: {
    heroId: 65,
    range: 'long',
    mobility: 'mid',
    durability: 'mid',
    primaryDamage: 'weapon',
    sustainedGun: true,
    execute: true,
    abilities: [
      { slot: 1, nameEn: 'Consecrating Grenade', nameJa: '聖別手榴弾', summaryJa: '燃焼＋初期から回復阻害-30%（5APでさらに-20%）を与える聖火弾', summaryEn: 'Bouncing grenade applying burn and innate anti-heal.' },
      { slot: 2, nameEn: 'Gutshot', nameJa: 'ガットショット', summaryJa: '近距離ノックバック＋壁当てスタン', summaryEn: 'Shotgun knockback that stuns targets slammed near walls.' },
      { slot: 3, nameEn: 'Hex-Lined Snap Trap', nameJa: '魔呪の狩猟罠', summaryJa: '設置罠で移動不能＆6秒間視認公開', summaryEn: 'Deployable trap applying immobilize and reveal.' },
      { slot: 4, nameEn: 'Ira Domini', nameJa: 'イーラ・ドミニ', summaryJa: '純ダメージ＆処刑閾値付き3連クロスボウ', summaryEn: 'High-damage crossbow stakes with pure damage and execute.' },
    ],
    effects: [
      eff(1, 'Consecrating Grenade', '聖別手榴弾', 'burn', 'aoe_delayed'),
      eff(1, 'Consecrating Grenade', '聖別手榴弾', 'anti_heal', 'aoe_delayed'),
      eff(2, 'Gutshot', 'ガットショット', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(2, 'Gutshot', 'ガットショット', 'stun', 'aoe_instant', { interruptsChannel: true, conditional: true }),
      eff(3, 'Hex-Lined Snap Trap', '魔呪の狩猟罠', 'immobilize', 'aoe_delayed'),
    ],
  },
  66: {
    heroId: 66,
    range: 'short',
    mobility: 'low',
    durability: 'tanky',
    primaryDamage: 'spirit',
    burstSpirit: true,
    sustain: true,
    revive: true,
    abilities: [
      { slot: 1, nameEn: 'Pain Battery', nameJa: 'ペインバッテリー', summaryJa: '被ダメ蓄積で雷撃放射（1APスロウ、5AP回復）', summaryEn: 'Charges from damage taken to zap foes (1AP slow).' },
      { slot: 2, nameEn: 'Jumpstart', nameJa: 'ジャンプスタート', summaryJa: '自傷で高速再生＆移動UP（5APでデバフ耐性50%）', summaryEn: 'Self-damage for regen & speed (5AP grants 50% debuff resist).' },
      { slot: 3, nameEn: 'Aura of Suffering', nameJa: '苦悶のオーラ', summaryJa: '敵味方(自身)を焼く持続高DPSオーラ（1APスロウ）', summaryEn: 'Ramping AoE DPS aura (1AP adds move/dash slow).' },
      { slot: 4, nameEn: 'Shocking Reanimation', nameJa: 'ショックリバイブ', summaryJa: '致死ダメで減速波→蘇生時に周囲スタン＆大ダメ', summaryEn: 'Revives on lethal damage after a slow wave, stunning nearby foes.' },
    ],
    effects: [
      eff(1, 'Pain Battery', 'ペインバッテリー', 'slow', 'aoe_instant', { upgradeOnly: '1AP' }),
      eff(2, 'Jumpstart', 'ジャンプスタート', 'debuff_resist', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Aura of Suffering', '苦悶のオーラ', 'slow', 'aoe_instant', { upgradeOnly: '1AP' }),
      eff(4, 'Shocking Reanimation', 'ショックリバイブ', 'slow', 'aoe_delayed'),
      eff(4, 'Shocking Reanimation', 'ショックリバイブ', 'stun', 'aoe_delayed', { interruptsChannel: true, conditional: true }),
    ],
  },
  67: {
    heroId: 67,
    range: 'mid',
    mobility: 'low',
    durability: 'squishy',
    primaryDamage: 'spirit',
    burstSpirit: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Bookwyrm', nameJa: 'ブックドラゴン', summaryJa: '直進するドラゴンが燃焼軌跡を残す', summaryEn: 'Conjured dragon leaving a burning trail.' },
      { slot: 2, nameEn: 'Plot Armor', nameJa: 'プロットアーマー', summaryJa: '味方にバリア＋武器ダメUP（5APで最大3体）', summaryEn: 'Grants ally barrier and weapon damage (5AP hits 3 allies).' },
      { slot: 3, nameEn: 'Captivating Read', nameJa: 'チャーミングリード', summaryJa: '範囲スロウ後に遅延移動不能（5APでスピリット耐性低下）', summaryEn: 'Delayed AoE slow into immobilize (5AP shreds spirit resist).' },
      { slot: 4, nameEn: 'Rallying Charge', nameJa: 'ファントムチャージ', summaryJa: 'マップ横断で味方回復・敵をスタンする騎兵隊', summaryEn: 'Global spectral cavalry wave healing allies and stunning foes.' },
    ],
    effects: [
      eff(1, 'Bookwyrm', 'ブックドラゴン', 'burn', 'aoe_delayed'),
      eff(2, 'Plot Armor', 'プロットアーマー', 'barrier', 'self_or_ally'),
      eff(3, 'Captivating Read', 'チャーミングリード', 'slow', 'aoe_delayed'),
      eff(3, 'Captivating Read', 'チャーミングリード', 'immobilize', 'aoe_delayed'),
      eff(3, 'Captivating Read', 'チャーミングリード', 'spirit_resist_shred', 'aoe_delayed', { upgradeOnly: '5AP' }),
      eff(4, 'Rallying Charge', 'ファントムチャージ', 'stun', 'skillshot', { interruptsChannel: true }),
    ],
  },
  69: {
    heroId: 69,
    range: 'mid',
    mobility: 'mid',
    durability: 'mid',
    primaryDamage: 'spirit',
    burstSpirit: true,
    abilities: [
      { slot: 1, nameEn: 'Call Bell', nameJa: 'コールベル', summaryJa: '爆破で命中率低下＆スロウを与えるベル', summaryEn: 'Exploding bell reducing weapon accuracy and move speed.' },
      { slot: 2, nameEn: 'Doorway', nameJa: 'ドアウェイ', summaryJa: '2地点を繋ぐポータル生成（2APで通過時バリア）', summaryEn: 'Creates linked portals (2AP grants barrier on travel).' },
      { slot: 3, nameEn: 'Luggage Cart', nameJa: 'キャリーカート', summaryJa: '敵を引きずるカート（5AP壁当てで1.25秒スタン）', summaryEn: 'Cart pulling foes along its path (5AP stuns on wall hit).' },
      { slot: 4, nameEn: 'Hotel Guest', nameJa: 'ホテルゲスト', summaryJa: '対象をホテル空間へ隔離（脱出失敗で大ダメ＆2APスタン）', summaryEn: 'Banishes target into Baroness Hotel (2AP stuns on timeout, 5AP unstoppable).' },
    ],
    effects: [
      eff(1, 'Call Bell', 'コールベル', 'slow', 'aoe_delayed'),
      eff(1, 'Call Bell', 'コールベル', 'damage_reduction', 'aoe_delayed'),
      eff(2, 'Doorway', 'ドアウェイ', 'barrier', 'self_or_ally', { upgradeOnly: '2AP' }),
      eff(3, 'Luggage Cart', 'キャリーカート', 'knockup', 'skillshot', { interruptsChannel: false }),
      eff(3, 'Luggage Cart', 'キャリーカート', 'stun', 'skillshot', { upgradeOnly: '5AP', interruptsChannel: true, conditional: true }),
      eff(4, 'Hotel Guest', 'ホテルゲスト', 'freeze', 'targeted', { interruptsChannel: true }),
      eff(4, 'Hotel Guest', 'ホテルゲスト', 'stun', 'targeted_delayed', { upgradeOnly: '2AP' }),
      eff(4, 'Hotel Guest', 'ホテルゲスト', 'unstoppable', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  72: {
    heroId: 72,
    range: 'melee',
    mobility: 'high',
    durability: 'tanky',
    primaryDamage: 'hybrid',
    meleeHeavy: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Bashdown', nameJa: 'バッシュダウン', summaryJa: '地面叩きつけ引きずり落とし＋ノックアップ', summaryEn: 'Slam pulling enemies down with a knockup shockwave.' },
      { slot: 2, nameEn: 'Rising Ram', nameJa: 'ライジング・ラム', summaryJa: '突進で敵ごと空中へ打ち上げ', summaryEn: 'Charge lifting Billy and enemy into the air.' },
      { slot: 3, nameEn: 'Blasted', nameJa: 'ブラスト', summaryJa: '近接で弾補充＆最大HP増・銃ダメ増のバフ', summaryEn: 'Melee hits restore ammo, amp bullets, and grant bonus HP.' },
      { slot: 4, nameEn: 'Chain Gang', nameJa: 'チェーンギャング', summaryJa: '周囲を鎖で繋ぎ移動スキル封じ＋強スロウ後に引き寄せ', summaryEn: 'Chains nearby foes blocking movement abilities before yanking them in.' },
    ],
    effects: [
      eff(1, 'Bashdown', 'バッシュダウン', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(2, 'Rising Ram', 'ライジング・ラム', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(4, 'Chain Gang', 'チェーンギャング', 'immobilize', 'aoe_delayed'),
      eff(4, 'Chain Gang', 'チェーンギャング', 'slow', 'aoe_delayed'),
      eff(4, 'Chain Gang', 'チェーンギャング', 'unstoppable', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  76: {
    heroId: 76,
    range: 'mid',
    mobility: 'low',
    durability: 'mid',
    primaryDamage: 'hybrid',
    sustainedGun: true,
    burstSpirit: true,
    summons: true,
    abilities: [
      { slot: 1, nameEn: 'Jar of Dead', nameJa: '死者の魔瓶', summaryJa: '追尾して攻撃するデッドヘッドを召喚（2APでスロウ）', summaryEn: 'Summons Deadheads to attack targets (2AP adds slow).' },
      { slot: 2, nameEn: 'Grasping Hands', nameJa: 'グラスプハンド', summaryJa: '通過敵を移動不能にする死者の手の壁', summaryEn: 'Rift wall that immobilizes enemies passing through.' },
      { slot: 3, nameEn: 'Essence Theft', nameJa: '生気吸収', summaryJa: '銃撃で敵の武器ダメ＆スピリット耐性を奪取', summaryEn: 'Weapon steals enemy weapon damage and spirit resist.' },
      { slot: 4, nameEn: 'Borrowed Decree', nameJa: '屍鬼累々', summaryJa: 'グールを継続召喚する墓石（接近時スロウ爆発）', summaryEn: 'Gravestone spawning exploding slowing ghouls.' },
    ],
    effects: [
      eff(1, 'Jar of Dead', '死者の魔瓶', 'slow', 'aoe_delayed', { upgradeOnly: '2AP' }),
      eff(2, 'Grasping Hands', 'グラスプハンド', 'immobilize', 'aoe_delayed'),
      eff(3, 'Essence Theft', '生気吸収', 'damage_reduction', 'skillshot'),
      eff(3, 'Essence Theft', '生気吸収', 'spirit_resist_shred', 'skillshot'),
      eff(4, 'Borrowed Decree', '屍鬼累々', 'slow', 'aoe_delayed'),
    ],
  },
  77: {
    heroId: 77,
    range: 'melee',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    meleeHeavy: true,
    burstSpirit: true,
    execute: true,
    abilities: [
      { slot: 1, nameEn: 'Disengaging Sigil', nameJa: '退避の五芒星', summaryJa: '後方跳躍しつつ前方を爆破スロウ', summaryEn: 'Leaps backward exploding a slowing sigil.' },
      { slot: 2, nameEn: 'Riposte', nameJa: 'リポスト', summaryJa: 'スキル/アイテム防御＆弾丸反射→反撃突進で小ノックバック＋50%スロウ＋スタミナ封じ', summaryEn: 'Reflects bullets and deflects abilities/items; reactive counter knocks back, slows 50%, and locks stamina.' },
      { slot: 3, nameEn: 'Flawless Advance', nameJa: 'フローレスアドバンス', summaryJa: 'タイミング解放で大ダメの3連突き（2APで弾薬耐性60%）', summaryEn: 'Timed 3-lunge piercing strikes (2AP grants 60% bullet resist).' },
      { slot: 4, nameEn: 'Itani Lo Sahn', nameJa: 'イタニ・ロー・サーン', summaryJa: '長距離斬撃で時間停止＋回復完全阻害→遅延処刑ダメ', summaryEn: 'Long dash slash applying time-stop freeze, anti-heal, and delayed execute burst.' },
    ],
    effects: [
      eff(1, 'Disengaging Sigil', '退避の五芒星', 'slow', 'aoe_instant'),
      eff(2, 'Riposte', 'リポスト', 'reflect', 'self_or_ally'),
      eff(2, 'Riposte', 'リポスト', 'invulnerable', 'self_or_ally'),
      eff(2, 'Riposte', 'リポスト', 'knockup', 'targeted', { interruptsChannel: false, conditional: true }),
      eff(2, 'Riposte', 'リポスト', 'slow', 'targeted', { conditional: true }),
      eff(4, 'Itani Lo Sahn', 'イタニ・ロー・サーン', 'freeze', 'skillshot', { interruptsChannel: true }),
      eff(4, 'Itani Lo Sahn', 'イタニ・ロー・サーン', 'curse', 'skillshot', { interruptsChannel: true }),
      eff(4, 'Itani Lo Sahn', 'イタニ・ロー・サーン', 'anti_heal', 'skillshot'),
      eff(4, 'Itani Lo Sahn', 'イタニ・ロー・サーン', 'invulnerable', 'self_or_ally'),
    ],
  },
  78: {
    heroId: 78,
    range: 'mid',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'hybrid',
    flight: true,
    burstSpirit: true,
    abilities: [
      { slot: 1, nameEn: 'Strix Salvo', nameJa: 'ストリクス・サルヴォ', summaryJa: '時間差爆破ミサイル＆起爆スロウ', summaryEn: 'Line of delayed missiles marking targets; charged shot slows.' },
      { slot: 2, nameEn: 'Chimera Mk1', nameJa: 'キメラ・マークI', summaryJa: 'ジェットパック飛行→急降下で敵打ち上げ（※詠唱中断なし・空振りで自スタン）', summaryEn: 'Jetpack flight and dive slam launching nearby enemies (does not interrupt channels; self-stuns on miss).' },
      { slot: 3, nameEn: 'Jettison Fuel', nameJa: '燃料噴射', summaryJa: '燃料噴射で弾薬耐性低下＆後方爆発', summaryEn: 'Sprays fuel shredding bullet resist before backblast.' },
      { slot: 4, nameEn: 'Close The Deal', nameJa: '商談成立', summaryJa: '敵1体を掴んで上空から叩きつけスタン（5APでスタン延長＆落下ダメ増）', summaryEn: 'Targeted grab flying high and crashing down with a stun (5AP extends stun and falling damage).' },
    ],
    effects: [
      eff(1, 'Strix Salvo', 'ストリクス・サルヴォ', 'slow', 'skillshot'),
      eff(2, 'Chimera Mk1', 'キメラ・マークI', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(3, 'Jettison Fuel', '燃料噴射', 'bullet_resist_shred', 'aoe_instant'),
      eff(4, 'Close The Deal', '商談成立', 'knockup', 'targeted', { interruptsChannel: false }),
      eff(4, 'Close The Deal', '商談成立', 'stun', 'targeted', { interruptsChannel: true }),
    ],
  },
  79: {
    heroId: 79,
    range: 'mid',
    mobility: 'mid',
    durability: 'squishy',
    primaryDamage: 'spirit',
    sustain: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Pillow Toss', nameJa: 'まくらなげ', summaryJa: '大ノックバック＆減衰スロウ（2APで発射速度低下）', summaryEn: 'Pillow projectile with knockback & slow (2AP slows fire rate).' },
      { slot: 2, nameEn: 'Tag Along', nameJa: 'おひるね', summaryJa: '味方に飛び付きバースト回復＆再生', summaryEn: 'Attaches to allies for missing-HP burst heal and regen.' },
      { slot: 3, nameEn: 'Lil Helpers', nameJa: 'おてつだい', summaryJa: '味方へスピリット耐性＆速度バフを配るヘルパー', summaryEn: 'Sends helpers granting allies spirit resist and move speed.' },
      { slot: 4, nameEn: 'Naptime', nameJa: 'おやすみのじかん', summaryJa: '壁貫通の広範囲視線で移動スキル封じ→睡眠（※詠唱中断なし・5APアンストッパブル）', summaryEn: 'Wall-piercing channeled gaze blocking movement and putting foes to sleep (does not interrupt channels; 5AP unstoppable).' },
    ],
    effects: [
      eff(1, 'Pillow Toss', 'まくらなげ', 'knockup', 'skillshot', { interruptsChannel: false }),
      eff(1, 'Pillow Toss', 'まくらなげ', 'slow', 'skillshot'),
      eff(1, 'Pillow Toss', 'まくらなげ', 'fire_rate_slow', 'skillshot', { upgradeOnly: '2AP' }),
      eff(4, 'Naptime', 'おやすみのじかん', 'immobilize', 'channel_cone'),
      eff(4, 'Naptime', 'おやすみのじかん', 'sleep', 'channel_cone', { interruptsChannel: false }),
      eff(4, 'Naptime', 'おやすみのじかん', 'unstoppable', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  80: {
    heroId: 80,
    range: 'mid',
    mobility: 'high',
    durability: 'mid',
    primaryDamage: 'weapon',
    meleeHeavy: true,
    sustainedGun: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Slam Fire', nameJa: 'スラムファイア', summaryJa: '即リロード＋超連射＆現在HP割合ダメージの3発', summaryEn: 'Instant reload granting 3 super-fast shots with % current HP damage.' },
      { slot: 2, nameEn: 'Boot Kick', nameJa: 'ブーツキック', summaryJa: '突進蹴り離脱（5APで被弾敵の与ダメ-35%）', summaryEn: 'Dash kick marking foes (5AP reduces enemy damage by 35%).' },
      { slot: 3, nameEn: 'Entangling Bola', nameJa: 'バインドボーラ', summaryJa: 'スロウ＆移動スキル・スタミナを封じる投擲ボラ', summaryEn: 'Skillshot bola applying slow and locking movement abilities/stamina.' },
      { slot: 4, nameEn: 'Lycan Curse', nameJa: '人狼の呪い', summaryJa: '人狼変身で回復・耐性・超連射を獲得＋範囲ディスアーム＆弾薬耐性低下', summaryEn: 'Werewolf transform granting heal, resists, fire rate, plus AoE disarm (Tail Whack) and bullet resist shred (Mauling Leap).' },
    ],
    effects: [
      eff(2, 'Boot Kick', 'ブーツキック', 'damage_reduction', 'aoe_instant', { upgradeOnly: '5AP' }),
      eff(3, 'Entangling Bola', 'バインドボーラ', 'immobilize', 'skillshot'),
      eff(3, 'Entangling Bola', 'バインドボーラ', 'slow', 'skillshot'),
      eff(4, 'Lycan Curse (Tail Whack)', '人狼の呪い（テールワック）', 'disarm', 'aoe_instant'),
      eff(4, 'Lycan Curse (Tail Whack)', '人狼の呪い（テールワック）', 'slow', 'aoe_instant'),
      eff(4, 'Lycan Curse (Mauling Leap)', '人狼の呪い（モーリングリープ）', 'bullet_resist_shred', 'aoe_instant'),
    ],
  },
  81: {
    heroId: 81,
    range: 'mid',
    mobility: 'mid',
    durability: 'squishy',
    primaryDamage: 'spirit',
    burstSpirit: true,
    sustain: true,
    abilities: [
      { slot: 1, nameEn: 'Light Eater', nameJa: 'ライトイーター', summaryJa: '光扇撃でマーク＆銃撃時追加スピリットダメ＋吸収', summaryEn: 'Cone flare marking foes for bonus spirit damage and lifesteal.' },
      { slot: 2, nameEn: 'Dazzling Trick', nameJa: 'ダズリングトリック', summaryJa: '自己バリア（破壊時に周囲14mへ爆発＋サイレンス）', summaryEn: 'Protective barrier that explodes to silence nearby foes if broken.' },
      { slot: 3, nameEn: 'Radiant Daggers', nameJa: 'レディアントダガー', summaryJa: '空から光柱を降らせスピリット増幅スタック獲得', summaryEn: 'Delayed sky beam granting stacking spirit amp on hit.' },
      { slot: 4, nameEn: 'Shining Wonder', nameJa: 'シャイニングワンダー', summaryJa: '敵間を跳ね返るスロウ＆ダッシュ短縮の光球（対象指定）', summaryEn: 'Targeted bouncing light orb slowing move speed and dash distance.' },
    ],
    effects: [
      eff(2, 'Dazzling Trick', 'ダズリングトリック', 'barrier', 'self_or_ally'),
      eff(2, 'Dazzling Trick', 'ダズリングトリック', 'silence', 'aoe_instant', { interruptsChannel: false, conditional: true }),
      eff(4, 'Shining Wonder', 'シャイニングワンダー', 'slow', 'targeted'),
    ],
  },
  84: {
    heroId: 84,
    range: 'short',
    mobility: 'mid',
    durability: 'tanky',
    primaryDamage: 'hybrid',
    sustainedGun: true,
    summons: true,
    abilities: [
      { slot: 1, nameEn: 'Scrap Grenade', nameJa: 'スクラップグレネード', summaryJa: '3回連続起爆しスロウを与える投擲弾', summaryEn: 'Multi-detonating scrap grenade applying slow.' },
      { slot: 2, nameEn: 'Rat Swarm', nameJa: 'ラットスウォーム', summaryJa: '噛みつくたびに弾薬耐性を下げるネズミ群', summaryEn: 'Rats latch on dealing DoT and shredding bullet resist.' },
      { slot: 3, nameEn: 'Royal Pestments', nameJa: 'ジャンクアーマー', summaryJa: '最大HP割合のバリア＋弾丸反射確率を獲得', summaryEn: 'Max-HP barrier with chance to deflect bullets back.' },
      { slot: 4, nameEn: 'Rule, Ratannia!', nameJa: 'ラッタニアの王命', summaryJa: '味方へスロウ無効＆被ダメ軽減オーラ＋周囲ノックアップ', summaryEn: 'Banner granting allies slow immunity and DR while knocking up nearby foes.' },
    ],
    effects: [
      eff(1, 'Scrap Grenade', 'スクラップグレネード', 'slow', 'aoe_delayed'),
      eff(2, 'Rat Swarm', 'ラットスウォーム', 'bullet_resist_shred', 'aoe_instant'),
      eff(3, 'Royal Pestments', 'ジャンクアーマー', 'barrier', 'self_or_ally'),
      eff(3, 'Royal Pestments', 'ジャンクアーマー', 'reflect', 'self_or_ally'),
      eff(4, 'Rule, Ratannia!', 'ラッタニアの王命', 'slow_resist', 'self_or_ally'),
      eff(4, 'Rule, Ratannia!', 'ラッタニアの王命', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(4, 'Rule, Ratannia!', 'ラッタニアの王命', 'slow', 'aoe_instant'),
    ],
  },
  85: {
    heroId: 85,
    range: 'mid',
    mobility: 'low',
    durability: 'squishy',
    primaryDamage: 'spirit',
    burstSpirit: true,
    execute: true,
    summons: true,
    abilities: [
      { slot: 1, nameEn: 'Setup Bishop', nameJa: 'セットアップ・ビショップ', summaryJa: '移動時に減衰スロウ＋遅延斜線マス攻撃（5APでスピリット耐性低下）', summaryEn: 'Movable bishop dealing fading slow and delayed diagonal squares (5AP shreds spirit resist).' },
      { slot: 2, nameEn: 'Kingside Knight', nameJa: 'キングサイド・ナイト', summaryJa: '味方/自身にバリア＆無敵移動（5AP自己使用で全デバフ解除）', summaryEn: 'Barrier with invulnerable reposition (5AP self-cast cleanses all debuffs).' },
      { slot: 3, nameEn: 'Rook Battery', nameJa: 'ルーク・バッテリー', summaryJa: '壁反射・直角分裂で1秒移動不能（1APで発射速度低下、詠唱中断不可）', summaryEn: 'Skillshot rooks bouncing off walls to immobilize for 1s (1AP slows fire rate).' },
      { slot: 4, nameEn: 'Develop Queen', nameJa: 'デベロップ・クイーン', summaryJa: '着地後に直線マス遅延スタン＆低HP処刑（範囲・回避可能）', summaryEn: 'Delayed linear AoE stun and low-HP checkmate execute (dodgeable).' },
    ],
    effects: [
      eff(1, 'Setup Bishop', 'セットアップ・ビショップ', 'slow', 'aoe_delayed'),
      eff(1, 'Setup Bishop', 'セットアップ・ビショップ', 'spirit_resist_shred', 'aoe_delayed', { upgradeOnly: '5AP' }),
      eff(2, 'Kingside Knight', 'キングサイド・ナイト', 'barrier', 'self_or_ally'),
      eff(2, 'Kingside Knight', 'キングサイド・ナイト', 'invulnerable', 'self_or_ally'),
      eff(2, 'Kingside Knight', 'キングサイド・ナイト', 'debuff_cleanse', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(3, 'Rook Battery', 'ルーク・バッテリー', 'immobilize', 'skillshot', { interruptsChannel: false }),
      eff(3, 'Rook Battery', 'ルーク・バッテリー', 'fire_rate_slow', 'skillshot', { upgradeOnly: '1AP' }),
      eff(4, 'Develop Queen', 'デベロップ・クイーン', 'stun', 'aoe_delayed', { interruptsChannel: true }),
      eff(4, 'Develop Queen', 'デベロップ・クイーン', 'slow', 'aoe_delayed'),
    ],
  },
  86: {
    heroId: 86,
    range: 'mid',
    mobility: 'mid',
    durability: 'squishy',
    primaryDamage: 'hybrid',
    burstSpirit: true,
    wallOrTerrain: true,
    abilities: [
      { slot: 1, nameEn: 'Living Ink', nameJa: 'リビングインク', summaryJa: '操縦できる弾3発 or 弾丸と移動を遮るインクの壁', summaryEn: 'Steerable empowered bullets or projectile-blocking ink wall.' },
      { slot: 2, nameEn: 'Flow State', nameJa: '一意専心', summaryJa: '味方スライド加速＋敵に減衰スロウ60%の軌跡', summaryEn: 'Brush trail boosting ally slides and fading-slowing foes.' },
      { slot: 3, nameEn: 'Still Life', nameJa: 'スティルライフ', summaryJa: '視認し続けると遅延スタン（2APで与ダメ-35%）', summaryEn: 'Targeted line-of-sight channel finishing with stun (2AP reduces damage).' },
      { slot: 4, nameEn: 'Abstract Landscape', nameJa: 'アブストラクト・ランドスケープ', summaryJa: '視界遮断ドーム（敵が外へ出るとサイレンス＆スロウ）', summaryEn: 'Vision-blocking ink dome silencing and slowing enemies who exit.' },
    ],
    effects: [
      eff(2, 'Flow State', '一意専心', 'slow', 'aoe_instant'),
      eff(3, 'Still Life', 'スティルライフ', 'stun', 'targeted_delayed', { interruptsChannel: true }),
      eff(3, 'Still Life', 'スティルライフ', 'damage_reduction', 'targeted_delayed', { upgradeOnly: '2AP' }),
      eff(4, 'Abstract Landscape', 'アブストラクト・ランドスケープ', 'silence', 'aoe_delayed', { interruptsChannel: false, conditional: true }),
      eff(4, 'Abstract Landscape', 'アブストラクト・ランドスケープ', 'slow', 'aoe_delayed', { conditional: true }),
    ],
  },
  87: {
    heroId: 87,
    range: 'mid',
    mobility: 'low',
    durability: 'squishy',
    primaryDamage: 'spirit',
    sustain: true,
    channeledUlt: true,
    buffDrain: true,
    abilities: [
      { slot: 1, nameEn: 'Leech Therapy', nameJa: 'ヒル治療', summaryJa: '敵のバフ時間を削り続けるヒル投擲＆自己強化スタック', summaryEn: 'Attaches leeches that drain enemy buff durations and stack regen/ROF.' },
      { slot: 2, nameEn: 'Wretched Vapors', nameJa: 'カースドヴェイパー', summaryJa: '高速化後に反動遅延ダメ（5APで非ウルトデバフ解除）', summaryEn: 'Action speed surge then delayed crash (5AP cleanses non-ult debuffs).' },
      { slot: 3, nameEn: 'Healing Needles', nameJa: 'ヒーリングニードル', summaryJa: '味方を射撃回復する注射器マガジン', summaryEn: 'Loads healing syringe shots for allies.' },
      { slot: 4, nameEn: 'Lurking Terrors', nameJa: 'クリーピングテラー', summaryJa: '直視した敵の移動スキル封じ＋スロウ/発射速度低下→恐怖（5APで詠唱中ダメ無効）', summaryEn: 'Channeled cone locking movement, slowing, and fearing enemies looking at her (5AP damage immune while channeling).' },
    ],
    effects: [
      eff(2, 'Wretched Vapors', 'カースドヴェイパー', 'debuff_cleanse', 'self_or_ally', { upgradeOnly: '5AP' }),
      eff(4, 'Lurking Terrors', 'クリーピングテラー', 'immobilize', 'channel_cone'),
      eff(4, 'Lurking Terrors', 'クリーピングテラー', 'fear', 'channel_cone', { interruptsChannel: true }),
      eff(4, 'Lurking Terrors', 'クリーピングテラー', 'slow', 'channel_cone'),
      eff(4, 'Lurking Terrors', 'クリーピングテラー', 'fire_rate_slow', 'channel_cone'),
      eff(4, 'Lurking Terrors', 'クリーピングテラー', 'invulnerable', 'self_or_ally', { upgradeOnly: '5AP' }),
    ],
  },
  88: {
    heroId: 88,
    range: 'mid',
    mobility: 'mid',
    durability: 'mid',
    primaryDamage: 'spirit',
    meleeHeavy: true,
    burstSpirit: true,
    channeledUlt: true,
    abilities: [
      { slot: 1, nameEn: 'Threadsap', nameJa: 'スレッドサップ', summaryJa: '敵のスピリットを強奪（5APで7m引き寄せ）', summaryEn: 'Crosshair-guided thread stealing enemy spirit (5AP pulls 7m).' },
      { slot: 2, nameEn: 'Granny Long Legs', nameJa: 'あしながおばあちゃん', summaryJa: 'デバフ耐性30%＋強近接ノックアップ＆スロウ', summaryEn: 'Grants debuff & melee resist plus knockback/knockup melee strikes.' },
      { slot: 3, nameEn: "Baba's Brew", nameJa: 'バーバの特製紅茶', summaryJa: 'バリア・サイレンス・燃焼＋スピリット耐性低下が循環する茶壺', summaryEn: 'Area brew cycling between barrier, silence, and burn with spirit shred.' },
      { slot: 4, nameEn: 'Feed The Birds', nameJa: '鳥の餌付け', summaryJa: 'パンで累積スロウ→終了時に鳩化（呪い）＆大ダメの詠唱ウルト', summaryEn: 'Channeled cone stacking slow before bombarding and cursing foes into pigeons.' },
    ],
    effects: [
      eff(1, 'Threadsap', 'スレッドサップ', 'knockup', 'skillshot', { upgradeOnly: '5AP', interruptsChannel: false }),
      eff(2, 'Granny Long Legs', 'あしながおばあちゃん', 'debuff_resist', 'self_or_ally'),
      eff(2, 'Granny Long Legs', 'あしながおばあちゃん', 'knockup', 'aoe_instant', { interruptsChannel: false }),
      eff(2, 'Granny Long Legs', 'あしながおばあちゃん', 'slow', 'aoe_instant'),
      eff(3, "Baba's Brew", 'バーバの特製紅茶', 'barrier', 'self_or_ally'),
      eff(3, "Baba's Brew", 'バーバの特製紅茶', 'silence', 'aoe_instant', { interruptsChannel: false }),
      eff(3, "Baba's Brew", 'バーバの特製紅茶', 'burn', 'aoe_instant'),
      eff(3, "Baba's Brew", 'バーバの特製紅茶', 'spirit_resist_shred', 'aoe_instant'),
      eff(4, 'Feed The Birds', '鳥の餌付け', 'slow', 'channel_cone'),
      eff(4, 'Feed The Birds', '鳥の餌付け', 'curse', 'channel_cone', { interruptsChannel: false }),
    ],
  },
};

export function getHeroAbilityProfile(heroId: number): HeroAbilityProfile | null {
  return HERO_ABILITY_PROFILES[heroId] || null;
}

export function getHeroesByEffect(
  effect: HeroEffectType,
  deliveryFilter: EffectDelivery | 'all' = 'all',
  options?: { interruptsOnly?: boolean; baseOnly?: boolean }
): { heroId: number; matchingEffects: HeroSkillEffect[] }[] {
  const results: { heroId: number; matchingEffects: HeroSkillEffect[] }[] = [];
  for (const h of BUILTIN_HEROES) {
    const profile = HERO_ABILITY_PROFILES[h.id];
    if (!profile) continue;
    const matching = profile.effects.filter((e) => {
      if (e.effect !== effect) return false;
      if (deliveryFilter !== 'all' && e.delivery !== deliveryFilter) return false;
      if (options?.interruptsOnly && !e.interruptsChannel) return false;
      if (options?.baseOnly && e.upgradeOnly) return false;
      return true;
    });
    if (matching.length > 0) {
      results.push({ heroId: h.id, matchingEffects: matching });
    }
  }
  return results;
}

const KEY_EFFECT_PRIORITY: Record<HeroEffectType, number> = {
  stun: 100,
  curse: 98,
  petrify: 96,
  freeze: 95,
  sleep: 93,
  fear: 92,
  silence: 90,
  disarm: 88,
  immobilize: 84,
  knockup: 80,
  anti_heal: 78,
  unstoppable: 76,
  debuff_cleanse: 74,
  invulnerable: 72,
  reflect: 70,
  invisible: 68,
  bullet_evasion: 64,
  fire_rate_slow: 56,
  debuff_resist: 54,
  slow_resist: 50,
  burn: 44,
  bleed: 44,
  bullet_resist_shred: 40,
  spirit_resist_shred: 40,
  damage_reduction: 38,
  barrier: 34,
  slow: 20,
};

export function getHeroKeyMechanicBadges(
  heroId: number,
  lang: 'ja' | 'en',
  max = 3
): { label: string; category: EffectCategory; delivery: EffectDelivery }[] {
  const profile = HERO_ABILITY_PROFILES[heroId];
  if (!profile) return [];

  const ranked = [...profile.effects].sort((a, b) => {
    const baseBonusA = a.upgradeOnly ? -12 : 10;
    const baseBonusB = b.upgradeOnly ? -12 : 10;
    const targetedBonusA = a.delivery === 'targeted' ? 14 : 0;
    const targetedBonusB = b.delivery === 'targeted' ? 14 : 0;
    return (
      KEY_EFFECT_PRIORITY[b.effect] +
      baseBonusB +
      targetedBonusB -
      (KEY_EFFECT_PRIORITY[a.effect] + baseBonusA + targetedBonusA)
    );
  });

  const seen = new Set<HeroEffectType>();
  const out: { label: string; category: EffectCategory; delivery: EffectDelivery }[] = [];

  for (const e of ranked) {
    if (seen.has(e.effect)) continue;
    seen.add(e.effect);
    const effLabel = HERO_EFFECT_LABELS[e.effect][lang];
    const delShort =
      e.category === 'defense' || e.category === 'mitigation'
        ? ''
        : lang === 'en'
          ? `${EFFECT_DELIVERY_LABELS[e.delivery].shortEn} `
          : `${EFFECT_DELIVERY_LABELS[e.delivery].shortJa}・`;
    out.push({
      label: `${delShort}${effLabel}`,
      category: e.category,
      delivery: e.delivery,
    });
    if (out.length >= max) break;
  }

  return out;
}
