/**
 * Role names shown on the hero guide and the tier list, in the words Deadlock players use.
 * Assigned by hand from each kit; a test checks the M1 and spirit tags against real purchases.
 * The match analysis scores with its own `HeroRoleKey`, so changing a tag here does not change scores,
 * only the role name in its text (`getMainRole`).
 */
export type HeroRoleTag =
  | 'm1_carry'
  | 'sniper'
  | 'spirit_nuker'
  | 'spirit_carry'
  | 'tank'
  | 'brawler'
  | 'assassin'
  | 'initiator'
  | 'pick'
  | 'support'
  | 'disruptor'
  | 'split_pusher';

export const HERO_ROLE_TAGS: { key: HeroRoleTag; ja: string; en: string; descJa: string; descEn: string }[] = [
  {
    key: 'm1_carry',
    ja: 'M1キャリー',
    en: 'M1 Carry',
    descJa: '銃で稼いだソウルを火力に変え、撃ち続けて勝つ',
    descEn: 'Turns souls into gun damage and wins by shooting',
  },
  {
    key: 'sniper',
    ja: 'スナイパー',
    en: 'Sniper',
    descJa: '敵の届かない距離から削り、弱った敵を仕留める',
    descEn: 'Wears enemies down from out of reach, then finishes them',
  },
  {
    key: 'spirit_nuker',
    ja: 'スピリットニューカー',
    en: 'Spirit Nuker',
    descJa: 'スキルをまとめて当て、一気に倒す',
    descEn: 'Kills with one burst of abilities',
  },
  {
    key: 'spirit_carry',
    ja: 'スピリットキャリー',
    en: 'Spirit Carry',
    descJa: '燃焼や吸収、範囲スキルで削り続ける',
    descEn: 'Keeps burning, draining or hitting an area with abilities',
  },
  {
    key: 'tank',
    ja: 'タンク',
    en: 'Tank',
    descJa: '前に立って攻撃を受け、味方が撃つ時間を作る',
    descEn: 'Stands in front and buys time for the team to shoot',
  },
  {
    key: 'brawler',
    ja: 'ブローラー',
    en: 'Brawler',
    descJa: '近い距離で殴り合い、耐えながら倒す',
    descEn: 'Fights up close, surviving while dealing damage',
  },
  {
    key: 'assassin',
    ja: 'アサシン',
    en: 'Assassin',
    descJa: '1人でいる敵や弱った敵を不意打ちで倒す',
    descEn: 'Ambushes enemies who are alone or weakened',
  },
  {
    key: 'initiator',
    ja: 'イニシエーター',
    en: 'Initiator',
    descJa: '最初に仕掛けて、集団戦を始める',
    descEn: 'Goes in first and starts the team fight',
  },
  {
    key: 'pick',
    ja: 'ピック',
    en: 'Pick',
    descJa: '1人を捕まえて、人数の有利を作る',
    descEn: 'Catches one enemy to create a numbers advantage',
  },
  {
    key: 'support',
    ja: 'サポート',
    en: 'Support',
    descJa: '回復やバリア、強化で味方を勝たせる',
    descEn: 'Heals, shields and buffs teammates',
  },
  {
    key: 'disruptor',
    ja: 'ディスラプター',
    en: 'Disruptor',
    descJa: '行動を封じたり場所をふさいだりして、敵の動きを崩す',
    descEn: 'Breaks up the enemy with control and area denial',
  },
  {
    key: 'split_pusher',
    ja: 'スプリットプッシャー',
    en: 'Split Pusher',
    descJa: '味方と別のレーンを押し、タワーを壊す',
    descEn: 'Pushes a different lane from the team and takes objectives',
  },
];

const TAGS_BY_HERO_ID: Record<number, HeroRoleTag[]> = {
  1: ['m1_carry', 'spirit_carry'], // Infernus
  2: ['spirit_carry', 'split_pusher'], // Seven
  3: ['sniper', 'spirit_nuker'], // Vindicta
  4: ['spirit_carry', 'brawler'], // Lady Geist
  6: ['tank', 'initiator'], // Abrams
  7: ['m1_carry', 'pick', 'split_pusher'], // Wraith
  8: ['spirit_carry', 'support', 'split_pusher'], // McGinnis
  10: ['pick', 'm1_carry', 'disruptor'], // Paradox
  11: ['support', 'initiator'], // Dynamo
  12: ['support', 'tank'], // Kelvin
  13: ['m1_carry', 'assassin'], // Haze
  14: ['spirit_nuker', 'pick'], // Holliday
  15: ['pick', 'spirit_nuker'], // Bebop
  16: ['assassin', 'spirit_nuker'], // Calico
  17: ['sniper', 'spirit_nuker'], // Grey Talon
  18: ['tank', 'initiator', 'pick'], // Mo & Krill
  19: ['brawler', 'assassin'], // Shiv
  20: ['support', 'm1_carry'], // Ivy
  25: ['tank', 'm1_carry'], // Warden
  27: ['brawler', 'assassin', 'spirit_nuker'], // Yamato
  31: ['initiator', 'spirit_nuker'], // Lash
  35: ['support', 'brawler'], // Viscous
  50: ['spirit_nuker', 'assassin'], // Pocket
  52: ['m1_carry', 'spirit_carry'], // Mirage
  58: ['m1_carry', 'assassin'], // Vyper
  60: ['disruptor', 'spirit_nuker'], // Sinclair
  63: ['assassin', 'spirit_nuker'], // Mina
  64: ['assassin', 'm1_carry'], // Drifter
  65: ['m1_carry', 'brawler'], // Venator
  66: ['tank', 'spirit_carry'], // Victor
  67: ['support'], // Paige
  69: ['disruptor', 'pick'], // The Doorman
  72: ['brawler', 'initiator'], // Billy
  76: ['m1_carry', 'split_pusher'], // Graves
  77: ['assassin', 'spirit_nuker'], // Apollo
  78: ['spirit_nuker', 'initiator'], // Deadman Danny
  79: ['support'], // Rem
  80: ['m1_carry', 'brawler'], // Silver
  81: ['spirit_carry'], // Celeste
  84: ['tank', 'm1_carry'], // Rat King
  85: ['disruptor', 'spirit_carry'], // Solomon
  86: ['spirit_carry'], // Violet
  87: ['support'], // Nurse Harrow
  88: ['spirit_carry', 'disruptor'], // Baba
};

export function getHeroRoleTags(heroId: number): HeroRoleTag[] {
  return TAGS_BY_HERO_ID[heroId] ?? [];
}

export function formatHeroRoleTag(tag: HeroRoleTag, isEn: boolean): string {
  const def = HERO_ROLE_TAGS.find((d) => d.key === tag)!;
  return isEn ? def.en : def.ja;
}

/** The first role of a hero, as a name and what it does. Undefined for a hero without tags yet. */
export function getMainRole(heroId: number | null, isEn: boolean): { name: string; desc: string } | undefined {
  const def = HERO_ROLE_TAGS.find((d) => heroId !== null && d.key === getHeroRoleTags(heroId)[0]);
  return def && { name: isEn ? def.en : def.ja, desc: isEn ? def.descEn : def.descJa };
}
