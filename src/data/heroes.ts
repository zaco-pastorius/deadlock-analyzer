export interface HeroDefinition {
  id: number;
  ja: string;
  en: string;
}

export const BUILTIN_HEROES: HeroDefinition[] = [
  { id: 25, ja: 'ウォーデン', en: 'Warden' },
  { id: 87, ja: 'ナース・ハロウ', en: 'Nurse Harrow' },
  { id: 1, ja: 'インファーナス', en: 'Infernus' },
  { id: 2, ja: 'セブン', en: 'Seven' },
  { id: 3, ja: 'ヴィンディクタ', en: 'Vindicta' },
  { id: 4, ja: 'レディガイスト', en: 'Lady Geist' },
  { id: 6, ja: 'エイブラムス', en: 'Abrams' },
  { id: 7, ja: 'レイス', en: 'Wraith' },
  { id: 8, ja: 'マクギニス', en: 'McGinnis' },
  { id: 10, ja: 'パラドックス', en: 'Paradox' },
  { id: 11, ja: 'ダイナモ', en: 'Dynamo' },
  { id: 12, ja: 'ケルビン', en: 'Kelvin' },
  { id: 13, ja: 'ヘイズ', en: 'Haze' },
  { id: 14, ja: 'ホリデイ', en: 'Holliday' },
  { id: 15, ja: 'ビバップ', en: 'Bebop' },
  { id: 16, ja: 'キャリコ', en: 'Calico' },
  { id: 17, ja: 'グレイタロン', en: 'Grey Talon' },
  { id: 18, ja: 'モー＆クリル', en: 'Mo & Krill' },
  { id: 19, ja: 'シヴ', en: 'Shiv' },
  { id: 20, ja: 'アイビー', en: 'Ivy' },
  { id: 27, ja: 'ヤマト', en: 'Yamato' },
  { id: 31, ja: 'ラッシュ', en: 'Lash' },
  { id: 35, ja: 'ヴィスカス', en: 'Viscous' },
  { id: 50, ja: 'ポケット', en: 'Pocket' },
  { id: 52, ja: 'ミラージュ', en: 'Mirage' },
  { id: 58, ja: 'ヴァイパー', en: 'Vyper' },
  { id: 60, ja: 'シンクレア', en: 'Sinclair' },
  { id: 63, ja: 'ミナ', en: 'Mina' },
  { id: 64, ja: 'ドリフター', en: 'Drifter' },
  { id: 65, ja: 'ヴェナトル', en: 'Venator' },
  { id: 66, ja: 'ビクター', en: 'Victor' },
  { id: 67, ja: 'ペイジ', en: 'Paige' },
  { id: 69, ja: 'ドアマン', en: 'The Doorman' },
  { id: 72, ja: 'ビリー', en: 'Billy' },
  { id: 76, ja: 'グレイブス', en: 'Graves' },
  { id: 77, ja: 'アポロ', en: 'Apollo' },
  { id: 78, ja: 'デッドマン・ダニー', en: 'Deadman Danny' },
  { id: 79, ja: 'レム', en: 'Rem' },
  { id: 80, ja: 'シルバー', en: 'Silver' },
  { id: 81, ja: 'セレステ', en: 'Celeste' },
  { id: 84, ja: 'ラットキング', en: 'Rat King' },
  { id: 85, ja: 'ソロモン', en: 'Solomon' },
  { id: 86, ja: 'バイオレット', en: 'Violet' },
  { id: 88, ja: 'バーバ', en: 'Baba' },
];

export const BUILTIN_HERO_ID_MAP: Record<number, string> = Object.fromEntries(
  BUILTIN_HEROES.map((h) => [h.id, `${h.ja} (${h.en})`])
);

const EXTRA_ALIASES: Record<string, string> = {
  harrow: 'ナース・ハロウ (Nurse Harrow)',
  doorman: 'ドアマン (The Doorman)',
  'インフェルナス': 'インファーナス (Infernus)',
  'ビーバップ': 'ビバップ (Bebop)',
  'レディ・ガイスト': 'レディガイスト (Lady Geist)',
  'グレイ・タロン': 'グレイタロン (Grey Talon)',
  'mo and krill': 'モー＆クリル (Mo & Krill)',
};

export const HERO_ALIAS_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = { ...EXTRA_ALIASES };
  for (const h of BUILTIN_HEROES) {
    const canonical = `${h.ja} (${h.en})`;
    map[h.en.toLowerCase()] = canonical;
    map[h.ja.toLowerCase()] = canonical;
    map[canonical.toLowerCase()] = canonical;
    map[`${h.en} (${h.ja})`.toLowerCase()] = canonical;
  }
  return map;
})();

export const HERO_SELECT_OPTIONS: string[] = BUILTIN_HEROES.map((h) => `${h.ja} (${h.en})`);
