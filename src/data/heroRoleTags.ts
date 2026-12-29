/**
 * Role names shown on the hero guide and the tier list, in the words Deadlock players use.
 * Assigned by hand from each kit; a test checks the M1 and spirit tags against real purchases.
 * The match analysis scores with its own `HeroRoleKey`, so changing a tag here does not change scores.
 */
export type HeroRoleTag =
  | 'm1_carry'
  | 'spirit_nuker'
  | 'spirit_carry'
  | 'frontliner'
  | 'assassin'
  | 'initiator'
  | 'support'
  | 'split_pusher';

export const HERO_ROLE_TAGS: { key: HeroRoleTag; ja: string; en: string }[] = [
  { key: 'm1_carry', ja: 'M1キャリー', en: 'M1 Carry' },
  // Nuker: kills with one burst of abilities. Carry: burns, drains or keeps hitting an area.
  { key: 'spirit_nuker', ja: 'スピリットニューカー', en: 'Spirit Nuker' },
  { key: 'spirit_carry', ja: 'スピリットキャリー', en: 'Spirit Carry' },
  { key: 'frontliner', ja: 'フロントライナー', en: 'Frontliner' },
  { key: 'assassin', ja: 'アサシン', en: 'Assassin' },
  { key: 'initiator', ja: 'イニシエーター', en: 'Initiator' },
  { key: 'support', ja: 'サポート', en: 'Support' },
  { key: 'split_pusher', ja: 'スプリットプッシャー', en: 'Split Pusher' },
];

const TAGS_BY_HERO_ID: Record<number, HeroRoleTag[]> = {
  1: ['m1_carry', 'spirit_carry'], // Infernus
  2: ['spirit_carry', 'split_pusher'], // Seven
  3: ['m1_carry', 'spirit_nuker'], // Vindicta
  4: ['spirit_carry', 'frontliner'], // Lady Geist
  6: ['frontliner', 'initiator'], // Abrams
  7: ['m1_carry', 'split_pusher'], // Wraith
  8: ['spirit_carry', 'split_pusher'], // McGinnis
  10: ['m1_carry', 'initiator'], // Paradox
  11: ['support', 'initiator'], // Dynamo
  12: ['support'], // Kelvin
  13: ['m1_carry', 'assassin'], // Haze
  14: ['spirit_nuker', 'initiator'], // Holliday
  15: ['initiator', 'spirit_nuker'], // Bebop
  16: ['assassin', 'spirit_nuker'], // Calico
  17: ['spirit_nuker'], // Grey Talon
  18: ['frontliner', 'initiator'], // Mo & Krill
  19: ['frontliner', 'assassin'], // Shiv
  20: ['support', 'm1_carry'], // Ivy
  25: ['frontliner', 'm1_carry'], // Warden
  27: ['assassin', 'spirit_nuker'], // Yamato
  31: ['initiator', 'spirit_nuker'], // Lash
  35: ['frontliner', 'support'], // Viscous
  50: ['spirit_nuker', 'assassin'], // Pocket
  52: ['m1_carry', 'spirit_carry'], // Mirage
  58: ['m1_carry', 'assassin'], // Vyper
  60: ['spirit_nuker', 'support'], // Sinclair
  63: ['assassin', 'spirit_nuker'], // Mina
  64: ['assassin', 'm1_carry'], // Drifter
  65: ['m1_carry', 'frontliner'], // Venator
  66: ['frontliner', 'spirit_carry'], // Victor
  67: ['support'], // Paige
  69: ['support', 'initiator'], // The Doorman
  72: ['frontliner', 'initiator'], // Billy
  76: ['m1_carry', 'split_pusher'], // Graves
  77: ['assassin', 'spirit_nuker'], // Apollo
  78: ['spirit_nuker', 'assassin'], // Deadman Danny
  79: ['support'], // Rem
  80: ['m1_carry', 'frontliner'], // Silver
  81: ['spirit_carry'], // Celeste
  84: ['frontliner', 'm1_carry'], // Rat King
  85: ['spirit_carry', 'initiator'], // Solomon
  86: ['spirit_carry'], // Violet
  87: ['support'], // Nurse Harrow
  88: ['spirit_carry'], // Baba
};

export function getHeroRoleTags(heroId: number): HeroRoleTag[] {
  return TAGS_BY_HERO_ID[heroId] ?? [];
}

export function formatHeroRoleTag(tag: HeroRoleTag, isEn: boolean): string {
  const def = HERO_ROLE_TAGS.find((d) => d.key === tag)!;
  return isEn ? def.en : def.ja;
}
