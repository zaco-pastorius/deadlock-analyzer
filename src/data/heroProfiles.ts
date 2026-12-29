import type {
  HeroCombatStyle,
  HeroCommunityBenchmark,
  HeroRoleKey,
  HeroRoleProfile,
  HeroSiegeCapability,
} from '../types/deadlock';
import { BUILTIN_HEROES } from './heroes';

export const STANDARD_MATCH_MINUTES = 40;

export const HERO_ROLE_DEFINITIONS: Record<
  HeroRoleKey,
  Omit<HeroRoleProfile, 'role' | 'siegeCapability' | 'siegeCapabilityLabel' | 'combatStyle' | 'combatStyleLabel'>
> = {
  gun_carry: {
    roleLabel: 'M1キャリー (M1 Carry)',
    roleShortLabel: 'M1キャリー',
    roleDescription: '中盤以降の持続銃撃DPSと対物圧力で試合を畳む主砲ロール',
    focusMetrics: ['ソウル分速 (装備差)', '対人DPS・キル変換', '対オブジェクト削り'],
  },
  objective_pusher: {
    roleLabel: 'スプリットプッシャー (Split Pusher)',
    roleShortLabel: 'スプリットプッシャー',
    roleDescription: 'ウェーブ処理とGuardian/Walker破壊でマップ主導権を広げるロール',
    focusMetrics: ['対オブジェクトDmg', 'ソウル分速・レーン処理', 'デス抑制 (逃げ判断)'],
  },
  spirit_burst: {
    roleLabel: 'スピリットニューカー・キャリー (Spirit Nuker / Carry)',
    roleShortLabel: 'スピリットニューカー・キャリー',
    roleDescription: 'スキル倍率と範囲ダメージ・ウルト回転で集団戦を制圧するロール',
    focusMetrics: ['対ヒーローDmg/分', '集団戦K+A関与', 'スキル命中・クールダウン管理'],
  },
  frontline_bruiser: {
    roleLabel: 'フロントライナー・タンク (Frontliner)',
    roleShortLabel: 'フロントライナー',
    roleDescription: '前線でヘイトとダメージを受け止め、近接圧とCCで味方の火力時間を作るロール',
    focusMetrics: ['被ダメ軽減・生存粘り', '集団戦K+A関与', '前線維持・対物参加'],
  },
  assassin_pick: {
    roleLabel: 'アサシン・ピック (Assassin / Pick)',
    roleShortLabel: 'アサシン・ピック',
    roleDescription: '孤立ターゲットの素早いキルや遠距離狙撃で人数有利を作るロール',
    focusMetrics: ['キル変換・KDA', 'デス抑制 (深追い回避)', 'ローム・ソウル維持'],
  },
  support_initiator: {
    roleLabel: 'サポート・イニシエーター (Support / Initiator)',
    roleShortLabel: 'サポート・イニシ',
    roleDescription: '回復・シールド・決定的なCCや範囲ウルトで味方キャリーを勝たせるロール',
    focusMetrics: ['アシスト/K+A関与', '回復・味方保護', '低デス維持・オーブ牽制'],
  },
};

export const BUILTIN_HERO_ROLE_BY_ID: Record<number, HeroRoleKey> = {
  1: 'gun_carry', // Infernus
  2: 'objective_pusher', // Seven
  3: 'assassin_pick', // Vindicta
  4: 'spirit_burst', // Lady Geist
  6: 'frontline_bruiser', // Abrams
  7: 'objective_pusher', // Wraith
  8: 'objective_pusher', // McGinnis
  10: 'assassin_pick', // Paradox
  11: 'support_initiator', // Dynamo
  12: 'support_initiator', // Kelvin
  13: 'assassin_pick', // Haze
  14: 'assassin_pick', // Holliday
  15: 'assassin_pick', // Bebop
  16: 'assassin_pick', // Calico
  17: 'assassin_pick', // Grey Talon
  18: 'frontline_bruiser', // Mo & Krill
  19: 'frontline_bruiser', // Shiv
  20: 'support_initiator', // Ivy
  25: 'frontline_bruiser', // Warden
  27: 'frontline_bruiser', // Yamato
  31: 'spirit_burst', // Lash
  35: 'support_initiator', // Viscous
  50: 'spirit_burst', // Pocket
  52: 'gun_carry', // Mirage
  58: 'objective_pusher', // Vyper
  60: 'spirit_burst', // Sinclair
  63: 'assassin_pick', // Mina
  64: 'assassin_pick', // Drifter
  65: 'gun_carry', // Venator
  66: 'frontline_bruiser', // Victor
  67: 'support_initiator', // Paige
  69: 'support_initiator', // The Doorman
  72: 'frontline_bruiser', // Billy
  76: 'objective_pusher', // Graves
  77: 'assassin_pick', // Apollo
  78: 'spirit_burst', // Deadman Danny
  79: 'support_initiator', // Rem
  80: 'assassin_pick', // Silver
  81: 'spirit_burst', // Celeste
  84: 'objective_pusher', // Rat King
  85: 'spirit_burst', // Solomon
  86: 'spirit_burst', // Violet
  87: 'support_initiator', // Nurse Harrow
  88: 'spirit_burst', // Baba
};

export const BUILTIN_HERO_SECONDARY_ROLES_BY_ID: Partial<Record<number, HeroRoleKey[]>> = {
  1: ['spirit_burst'], // Infernus (Gun / Spirit DOT hybrid)
  2: ['spirit_burst', 'gun_carry'], // Seven (Pusher / Spirit & Gun late carry)
  3: ['gun_carry'], // Vindicta (Marksman sniper M1 carry)
  4: ['frontline_bruiser'], // Lady Geist (Spirit / Drain frontline)
  7: ['gun_carry', 'assassin_pick'], // Wraith (Pusher / Marksman M1 carry)
  8: ['spirit_burst', 'gun_carry'], // McGinnis (Turret pusher / Gun or Spirit)
  10: ['gun_carry', 'support_initiator'], // Paradox (Swap pick / Marksman gun)
  11: ['spirit_burst'], // Dynamo
  12: ['spirit_burst'], // Kelvin
  13: ['gun_carry'], // Haze (Assassin / Core M1 carry)
  14: ['gun_carry'], // Holliday (Crackshot marksman M1 carry)
  15: ['spirit_burst', 'frontline_bruiser'], // Bebop
  16: ['frontline_bruiser', 'spirit_burst'], // Calico
  17: ['spirit_burst', 'gun_carry'], // Grey Talon
  18: ['support_initiator'], // Mo & Krill
  19: ['assassin_pick'], // Shiv
  20: ['gun_carry', 'objective_pusher'], // Ivy (Support / Gun & Push)
  25: ['gun_carry', 'objective_pusher'], // Warden (Frontline / Gun carry & Push)
  27: ['assassin_pick', 'spirit_burst'], // Yamato
  31: ['support_initiator', 'assassin_pick'], // Lash
  35: ['spirit_burst'], // Viscous
  50: ['assassin_pick'], // Pocket
  52: ['objective_pusher'], // Mirage (Gun carry / Split pressure)
  58: ['gun_carry', 'assassin_pick'], // Vyper (Pusher / High-ROF M1 carry)
  60: ['support_initiator'], // Sinclair
  63: ['spirit_burst', 'gun_carry'], // Mina
  64: ['gun_carry'], // Drifter (Stalker / Weapon carry)
  65: ['frontline_bruiser', 'objective_pusher'], // Venator (Marksman gun / Bruiser)
  66: ['spirit_burst'], // Victor
  69: ['spirit_burst'], // The Doorman
  72: ['gun_carry'], // Billy (Melee / Weapon brawler)
  76: ['spirit_burst', 'gun_carry'], // Graves
  77: ['spirit_burst'], // Apollo
  78: ['gun_carry'], // Deadman Danny
  80: ['gun_carry', 'frontline_bruiser'], // Silver (Weapon / Transformation carry)
  81: ['support_initiator'], // Celeste
  84: ['gun_carry', 'frontline_bruiser'], // Rat King (Pusher / Weapon carry)
  85: ['support_initiator'], // Solomon
  86: ['assassin_pick'], // Violet
  88: ['support_initiator'], // Baba
};

export interface RawHeroStatApiRow {
  hero_id: number;
  wins?: number;
  losses?: number;
  matches?: number;
  total_kills?: number;
  total_deaths?: number;
  total_assists?: number;
  total_net_worth?: number;
  total_last_hits?: number;
  total_denies?: number;
  total_player_damage?: number;
  total_boss_damage?: number;
}

export function parseRawHeroStatToBenchmark(
  raw: RawHeroStatApiRow,
  isLiveApi = true
): HeroCommunityBenchmark | null {
  const heroId = Number(raw?.hero_id);
  const matches = Number(raw?.matches || 0);
  if (!heroId || matches <= 0) return null;

  const wins = Number(raw.wins || 0);
  const avgKills = Number(((raw.total_kills || 0) / matches).toFixed(1));
  const avgDeaths = Number(((raw.total_deaths || 0) / matches).toFixed(1));
  const avgAssists = Number(((raw.total_assists || 0) / matches).toFixed(1));
  const avgNetWorth = (raw.total_net_worth || 0) / matches;
  const avgDmg = (raw.total_player_damage || 0) / matches;
  const avgObj = (raw.total_boss_damage || 0) / matches;
  const avgLh = (raw.total_last_hits || 0) / matches;
  const avgDenies = (raw.total_denies || 0) / matches;

  return {
    heroId,
    matches,
    winRatePct: Number(((wins / matches) * 100).toFixed(1)),
    avgKills,
    avgDeaths,
    avgAssists,
    spmBenchmark: Math.max(750, Math.round(avgNetWorth / STANDARD_MATCH_MINUTES)),
    dpm10Benchmark: Number(Math.max(1.1, avgDeaths / (STANDARD_MATCH_MINUTES / 10)).toFixed(2)),
    heroDmgPerMinBenchmark: Math.max(400, Math.round(avgDmg / STANDARD_MATCH_MINUTES)),
    objDmgPerMinBenchmark: Math.max(45, Math.round(avgObj / STANDARD_MATCH_MINUTES)),
    lhPerMinBenchmark: Number(Math.max(2.2, avgLh / STANDARD_MATCH_MINUTES).toFixed(1)),
    deniesPer10Benchmark: Number(Math.max(0.8, avgDenies / (STANDARD_MATCH_MINUTES / 10)).toFixed(1)),
    kaPer10Benchmark: Number(Math.max(3.5, (avgKills + avgAssists) / (STANDARD_MATCH_MINUTES / 10)).toFixed(1)),
    isLiveApi,
  };
}

// Built-in snapshot derived from Deadlock API /v1/analytics/hero-stats across all 44 heroes
const BUILTIN_RAW_HERO_STATS: [number, number, number, number, number, number, number, number, number, number][] = [
  // [heroId, wrPct, k, d, a, avgNw, avgDmg, avgObj, avgLh, avgDenies]
  [1, 48.9, 7.5, 7.0, 11.1, 43544, 33967, 7073, 177, 3.4],
  [2, 56.0, 6.1, 6.9, 12.3, 45505, 37647, 8915, 220, 2.8],
  [3, 49.3, 8.6, 6.5, 11.6, 40878, 38774, 6408, 146, 3.4],
  [4, 54.5, 6.5, 6.9, 12.6, 45027, 47310, 8157, 199, 2.4],
  [6, 51.6, 7.4, 7.8, 12.5, 41385, 31355, 5727, 146, 3.3],
  [7, 48.0, 6.9, 6.5, 9.8, 44384, 30962, 11009, 194, 4.4],
  [8, 50.7, 5.1, 6.4, 12.8, 41550, 38575, 5935, 180, 7.6],
  [10, 46.8, 5.9, 6.7, 12.3, 41755, 37059, 5520, 168, 3.6],
  [11, 51.9, 4.8, 6.2, 15.6, 42321, 27309, 5025, 160, 3.2],
  [12, 53.4, 5.2, 6.1, 14.8, 42932, 29699, 5185, 155, 3.0],
  [13, 54.4, 9.8, 6.5, 10.2, 45905, 36599, 7834, 182, 3.7],
  [14, 47.9, 6.5, 5.9, 12.5, 42085, 31955, 5325, 159, 2.7],
  [15, 48.3, 7.5, 8.1, 13.3, 41460, 35765, 3375, 138, 3.6],
  [16, 48.9, 8.4, 6.9, 12.5, 43756, 32969, 5454, 132, 3.3],
  [17, 48.0, 7.2, 5.3, 11.8, 42004, 37679, 4812, 156, 2.9],
  [18, 48.5, 5.7, 6.9, 14.3, 42802, 27919, 4529, 150, 3.1],
  [19, 46.3, 8.5, 7.6, 11.0, 41761, 34849, 4505, 140, 3.1],
  [20, 51.4, 4.6, 6.0, 14.4, 41870, 26226, 7861, 175, 4.3],
  [25, 51.8, 7.8, 6.8, 11.4, 43321, 35729, 9074, 173, 3.3],
  [27, 47.4, 8.0, 8.1, 11.5, 40981, 33355, 5070, 140, 2.3],
  [31, 51.8, 7.2, 6.6, 14.1, 42792, 35163, 4527, 152, 3.1],
  [35, 46.1, 4.6, 6.3, 13.7, 40978, 29574, 4087, 153, 3.2],
  [50, 44.4, 6.1, 7.0, 12.0, 43824, 37245, 5359, 183, 3.1],
  [52, 44.0, 6.6, 6.0, 11.8, 43326, 29821, 5063, 161, 3.4],
  [58, 47.0, 7.7, 7.7, 9.8, 41924, 30113, 10165, 161, 3.5],
  [60, 45.7, 5.6, 6.7, 11.9, 41439, 32547, 6308, 151, 2.5],
  [63, 44.7, 7.6, 6.8, 10.8, 42209, 30667, 5139, 167, 2.8],
  [64, 51.1, 9.8, 8.1, 11.4, 43526, 39208, 4720, 136, 2.4],
  [65, 45.6, 7.6, 7.2, 10.7, 42410, 33986, 7403, 174, 3.5],
  [66, 53.1, 8.1, 7.0, 11.4, 45033, 39006, 7583, 180, 3.1],
  [67, 56.4, 4.0, 5.9, 15.6, 42943, 30634, 5379, 190, 2.1],
  [69, 45.9, 5.0, 5.9, 12.9, 43160, 30382, 3731, 160, 2.6],
  [72, 48.9, 7.5, 8.1, 12.1, 42097, 32684, 5438, 149, 3.1],
  [76, 57.1, 6.6, 7.1, 11.5, 43632, 37630, 7824, 182, 4.8],
  [77, 49.4, 7.7, 8.0, 11.9, 41141, 34390, 5022, 141, 2.1],
  [78, 52.3, 8.9, 7.3, 11.9, 41449, 41783, 3333, 137, 1.9],
  [79, 46.2, 3.8, 5.7, 14.5, 42321, 21312, 4289, 146, 2.6],
  [80, 46.9, 8.0, 7.6, 11.4, 40969, 32189, 4521, 140, 2.8],
  [81, 48.2, 6.1, 7.2, 12.0, 41957, 36404, 5218, 172, 2.9],
  [84, 55.3, 4.8, 6.5, 13.6, 42645, 36519, 7462, 195, 2.7],
  [85, 48.2, 4.9, 5.8, 13.0, 41031, 35299, 3502, 177, 1.8],
  [86, 48.4, 6.6, 7.0, 12.9, 40685, 33141, 5457, 151, 1.6],
  [87, 51.3, 3.2, 5.3, 15.1, 39007, 20711, 2167, 137, 3.4],
  [88, 54.5, 7.9, 7.6, 13.3, 41028, 34164, 5199, 142, 2.1],
];

export const BUILTIN_HERO_BENCHMARKS_BY_ID: Record<number, HeroCommunityBenchmark> = Object.fromEntries(
  BUILTIN_RAW_HERO_STATS.map(([heroId, wrPct, avgKills, avgDeaths, avgAssists, avgNw, avgDmg, avgObj, avgLh, avgDenies]) => {
    const benchmark: HeroCommunityBenchmark = {
      heroId,
      matches: 1000000,
      winRatePct: wrPct,
      avgKills,
      avgDeaths,
      avgAssists,
      spmBenchmark: Math.max(750, Math.round(avgNw / STANDARD_MATCH_MINUTES)),
      dpm10Benchmark: Number(Math.max(1.1, avgDeaths / (STANDARD_MATCH_MINUTES / 10)).toFixed(2)),
      heroDmgPerMinBenchmark: Math.max(400, Math.round(avgDmg / STANDARD_MATCH_MINUTES)),
      objDmgPerMinBenchmark: Math.max(45, Math.round(avgObj / STANDARD_MATCH_MINUTES)),
      lhPerMinBenchmark: Number(Math.max(2.2, avgLh / STANDARD_MATCH_MINUTES).toFixed(1)),
      deniesPer10Benchmark: Number(Math.max(0.8, avgDenies / (STANDARD_MATCH_MINUTES / 10)).toFixed(1)),
      kaPer10Benchmark: Number(Math.max(3.5, (avgKills + avgAssists) / (STANDARD_MATCH_MINUTES / 10)).toFixed(1)),
      isLiveApi: false,
    };
    return [heroId, benchmark];
  })
);

export function resolveBuiltinHeroId(heroId?: number | null, heroName?: string | null): number | null {
  if (heroId && BUILTIN_HERO_ROLE_BY_ID[heroId]) return heroId;
  const raw = String(heroName || '').trim().toLowerCase();
  if (!raw) return heroId || null;

  const matched = BUILTIN_HEROES.find(
    (h) =>
      raw === `${h.ja} (${h.en})`.toLowerCase() ||
      raw.includes(h.en.toLowerCase()) ||
      raw.includes(h.ja.toLowerCase())
  );
  return matched ? matched.id : heroId || null;
}

export function getHeroAllRoles(
  heroId?: number | null,
  heroName?: string | null,
  isSupportHeuristic = false
): HeroRoleKey[] {
  const resolvedId = resolveBuiltinHeroId(heroId, heroName);
  const primary: HeroRoleKey =
    (resolvedId && BUILTIN_HERO_ROLE_BY_ID[resolvedId]) ||
    (isSupportHeuristic ? 'support_initiator' : 'gun_carry');
  const secondary = (resolvedId && BUILTIN_HERO_SECONDARY_ROLES_BY_ID[resolvedId]) || [];
  return Array.from(new Set<HeroRoleKey>([primary, ...secondary]));
}

const HIGH_SIEGE_HERO_IDS = new Set<number>([1, 2, 7, 8, 13, 20, 25, 52, 58, 65, 76, 84]);
const MEDIUM_SIEGE_HERO_IDS = new Set<number>([3, 4, 6, 14, 16, 19, 27, 64, 66, 72, 78, 80]);

const SIEGE_CAPABILITY_LABELS: Record<HeroSiegeCapability, string> = {
  high: '対物適性: 高 (単体/少人数でタワー削り可能)',
  medium: '対物適性: 中 (人数有利やウェーブ帯同時に参加)',
  low: '対物適性: 低 (起点・スキル依存／味方随伴で対物)',
};

const COMBAT_STYLE_LABELS: Record<HeroCombatStyle, string> = {
  sustained_dps: '持続銃撃DPS・対物圧型',
  burst_setup: 'CD依存バースト・集団戦起点型',
  frontline_brawl: '前線ヘイト維持・近接格闘型',
  pick_skirmish: '孤立ピック・遊撃奇襲型',
  utility_sustain: '回復・CC支援・盤面補助型',
};

function resolveHeroSiegeCapability(
  resolvedId: number | null,
  primaryRole: HeroRoleKey,
  secondaryRoles: HeroRoleKey[]
): HeroSiegeCapability {
  if (resolvedId && HIGH_SIEGE_HERO_IDS.has(resolvedId)) return 'high';
  if (resolvedId && MEDIUM_SIEGE_HERO_IDS.has(resolvedId)) return 'medium';
  if (primaryRole === 'objective_pusher' || primaryRole === 'gun_carry') return 'high';
  if (secondaryRoles.includes('objective_pusher') || primaryRole === 'frontline_bruiser') return 'medium';
  return 'low';
}

function resolveHeroCombatStyle(primaryRole: HeroRoleKey): HeroCombatStyle {
  switch (primaryRole) {
    case 'gun_carry':
    case 'objective_pusher':
      return 'sustained_dps';
    case 'spirit_burst':
      return 'burst_setup';
    case 'frontline_bruiser':
      return 'frontline_brawl';
    case 'assassin_pick':
      return 'pick_skirmish';
    case 'support_initiator':
      return 'utility_sustain';
  }
}

export function getHeroRoleProfile(
  heroId?: number | null,
  heroName?: string | null,
  isSupportHeuristic = false
): HeroRoleProfile {
  const resolvedId = resolveBuiltinHeroId(heroId, heroName);
  const allRoles = getHeroAllRoles(resolvedId, heroName, isSupportHeuristic);
  const role = allRoles[0];
  const secondaryRoles = allRoles.slice(1);
  const siegeCapability = resolveHeroSiegeCapability(resolvedId, role, secondaryRoles);
  const combatStyle = resolveHeroCombatStyle(role);

  return {
    role,
    secondaryRoles,
    ...HERO_ROLE_DEFINITIONS[role],
    siegeCapability,
    siegeCapabilityLabel: SIEGE_CAPABILITY_LABELS[siegeCapability],
    combatStyle,
    combatStyleLabel: COMBAT_STYLE_LABELS[combatStyle],
  };
}

const DEFAULT_FALLBACK_BENCHMARK_BY_ROLE: Record<HeroRoleKey, Omit<HeroCommunityBenchmark, 'heroId'>> = {
  gun_carry: {
    matches: 0,
    winRatePct: 50,
    avgKills: 7.5,
    avgDeaths: 6.7,
    avgAssists: 11.0,
    spmBenchmark: 1080,
    dpm10Benchmark: 1.68,
    heroDmgPerMinBenchmark: 850,
    objDmgPerMinBenchmark: 185,
    lhPerMinBenchmark: 4.3,
    deniesPer10Benchmark: 0.9,
    kaPer10Benchmark: 4.6,
    isLiveApi: false,
  },
  objective_pusher: {
    matches: 0,
    winRatePct: 51,
    avgKills: 6.2,
    avgDeaths: 6.8,
    avgAssists: 12.0,
    spmBenchmark: 1080,
    dpm10Benchmark: 1.7,
    heroDmgPerMinBenchmark: 860,
    objDmgPerMinBenchmark: 225,
    lhPerMinBenchmark: 4.6,
    deniesPer10Benchmark: 1.1,
    kaPer10Benchmark: 4.6,
    isLiveApi: false,
  },
  spirit_burst: {
    matches: 0,
    winRatePct: 50,
    avgKills: 6.8,
    avgDeaths: 6.8,
    avgAssists: 12.5,
    spmBenchmark: 1060,
    dpm10Benchmark: 1.7,
    heroDmgPerMinBenchmark: 920,
    objDmgPerMinBenchmark: 135,
    lhPerMinBenchmark: 4.1,
    deniesPer10Benchmark: 0.8,
    kaPer10Benchmark: 4.8,
    isLiveApi: false,
  },
  frontline_bruiser: {
    matches: 0,
    winRatePct: 50,
    avgKills: 7.5,
    avgDeaths: 7.5,
    avgAssists: 12.2,
    spmBenchmark: 1050,
    dpm10Benchmark: 1.88,
    heroDmgPerMinBenchmark: 830,
    objDmgPerMinBenchmark: 155,
    lhPerMinBenchmark: 3.9,
    deniesPer10Benchmark: 0.8,
    kaPer10Benchmark: 4.9,
    isLiveApi: false,
  },
  assassin_pick: {
    matches: 0,
    winRatePct: 49,
    avgKills: 8.1,
    avgDeaths: 6.9,
    avgAssists: 11.6,
    spmBenchmark: 1060,
    dpm10Benchmark: 1.73,
    heroDmgPerMinBenchmark: 870,
    objDmgPerMinBenchmark: 140,
    lhPerMinBenchmark: 3.9,
    deniesPer10Benchmark: 0.8,
    kaPer10Benchmark: 4.9,
    isLiveApi: false,
  },
  support_initiator: {
    matches: 0,
    winRatePct: 51,
    avgKills: 4.5,
    avgDeaths: 5.9,
    avgAssists: 14.6,
    spmBenchmark: 1040,
    dpm10Benchmark: 1.48,
    heroDmgPerMinBenchmark: 660,
    objDmgPerMinBenchmark: 115,
    lhPerMinBenchmark: 3.8,
    deniesPer10Benchmark: 0.8,
    kaPer10Benchmark: 4.8,
    isLiveApi: false,
  },
};

export function getHeroCommunityBenchmark(
  heroId?: number | null,
  heroName?: string | null,
  liveStatsMap?: Record<number, HeroCommunityBenchmark> | null,
  roleHint?: HeroRoleKey
): HeroCommunityBenchmark {
  const resolvedId = resolveBuiltinHeroId(heroId, heroName);
  if (resolvedId && liveStatsMap && liveStatsMap[resolvedId]) {
    return liveStatsMap[resolvedId];
  }
  if (resolvedId && BUILTIN_HERO_BENCHMARKS_BY_ID[resolvedId]) {
    return BUILTIN_HERO_BENCHMARKS_BY_ID[resolvedId];
  }
  const role = roleHint || getHeroRoleProfile(resolvedId, heroName).role;
  return {
    heroId: resolvedId || 0,
    ...DEFAULT_FALLBACK_BENCHMARK_BY_ROLE[role],
  };
}
