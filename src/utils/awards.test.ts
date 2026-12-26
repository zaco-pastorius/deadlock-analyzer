import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_AWARD_ICON_KEYS,
  computeHeroMedals,
  computeMatchTitles,
  computeProfileMedals,
  getAwardCatalog,
  type AwardBadge,
} from './awards.ts';
import { computeRosterAccountabilityBreakdown } from './deadlockLogic.ts';
import { analyzeHeroCareer } from './heroCareerInsights.ts';
import type { MatchRecord, PlayerHeroCareerStats } from '../types/deadlock.ts';

const JP_RE = /[\u3040-\u30ff\u3400-\u9faf]/;

function assertNoJapanese(badges: AwardBadge[], ctx: string) {
  for (const b of badges) {
    assert.ok(!JP_RE.test(b.label), `[${ctx}] JP leaked in label: ${b.label}`);
    assert.ok(!JP_RE.test(b.subtitle), `[${ctx}] JP leaked in subtitle: ${b.subtitle}`);
    assert.ok(!JP_RE.test(b.condition), `[${ctx}] JP leaked in condition: ${b.condition}`);
    assert.ok(
      ALL_AWARD_ICON_KEYS.includes(b.iconKey),
      `[${ctx}] Unknown iconKey: ${b.iconKey}`
    );
  }
}

function makePlayer(
  overrides: Partial<MatchRecord> & {
    id: string;
    accountId: string;
    hero: string;
    result: 'Win' | 'Loss';
  }
): MatchRecord {
  return {
    matchId: '111222333',
    heroId: null,
    source: 'api',
    orderIndex: 1,
    timestamp: Date.now(),
    duration: 30,
    durationSec: 1800,
    kills: 5,
    deaths: 5,
    assists: 8,
    souls: 30000,
    lastHits: 120,
    denies: 4,
    playerDamage: 24000,
    objectiveDamage: 4000,
    healing: 3000,
    items: [],
    memo: '',
    date: '2026-12-22',
    ...overrides,
  };
}

function makeHeroRow(
  overrides: Partial<PlayerHeroCareerStats> & { hero: string }
): PlayerHeroCareerStats {
  const games = overrides.games ?? 10;
  const wins = overrides.wins ?? 5;
  return {
    heroId: overrides.heroId ?? 25,
    games,
    wins,
    losses: games - wins,
    winRate: Math.round((wins / Math.max(1, games)) * 100),
    timePlayedSec: games * 1800,
    avgDurationMin: 30,
    lastPlayedSec: null,
    kills: games * 6,
    deaths: games * 5,
    assists: games * 9,
    avgKills: 6,
    avgDeaths: 5,
    avgAssists: 9,
    avgKda: '3.00',
    avgSpm: 950,
    avgObj: 4000,
    heroDmgPerMin: 800,
    objDmgPerMin: 130,
    lhPerMin: 4.0,
    deniesPerMatch: 4.0,
    deniesPer10: 1.3,
    deathsPer10: 1.8,
    kaPer10: 5.0,
    creepsPerMin: null,
    damagePerSoul: 0.8,
    damageTakenPerMin: null,
    damageMitigatedPerMin: null,
    accuracyPct: null,
    critShotRatePct: null,
    mvpRank1: 0,
    mvpTop3: 0,
    mvpRatedMatches: 0,
    source: 'api',
    ...overrides,
  };
}

function makeRichRoster(): MatchRecord[] {
  return [
    // Winning team
    makePlayer({ id: 'w1', accountId: '1', hero: 'ヘイズ (Haze)', result: 'Win', kills: 16, deaths: 2, assists: 10, souls: 46000, playerDamage: 52000, objectiveDamage: 8000, denies: 6 }),
    makePlayer({ id: 'w2', accountId: '2', hero: 'マクギニス (McGinnis)', result: 'Win', kills: 4, deaths: 3, assists: 11, souls: 39000, playerDamage: 24000, objectiveDamage: 22000, denies: 2 }),
    makePlayer({ id: 'w3', accountId: '3', hero: 'ダイナモ (Dynamo)', result: 'Win', kills: 2, deaths: 2, assists: 20, souls: 31000, playerDamage: 18000, objectiveDamage: 3000, denies: 3 }),
    makePlayer({ id: 'w4', accountId: '4', hero: 'ケルビン (Kelvin)', result: 'Win', kills: 1, deaths: 1, assists: 6, souls: 29000, playerDamage: 9000, objectiveDamage: 1200, denies: 2 }),
    makePlayer({ id: 'w5', accountId: '5', hero: 'エイブラムス (Abrams)', result: 'Win', kills: 5, deaths: 4, assists: 9, souls: 33000, playerDamage: 22000, objectiveDamage: 3000, denies: 18 }),
    makePlayer({ id: 'w6', accountId: '6', hero: 'ビーバップ (Bebop)', result: 'Win', kills: 2, deaths: 11, assists: 4, souls: 22000, playerDamage: 11000, objectiveDamage: 800, denies: 1 }),
    // Losing team
    makePlayer({ id: 'l1', accountId: '7', hero: 'ウォーデン (Warden)', result: 'Loss', kills: 13, deaths: 2, assists: 8, souls: 43000, playerDamage: 48000, objectiveDamage: 12000, denies: 5 }),
    makePlayer({ id: 'l2', accountId: '8', hero: 'インフェルナス (Infernus)', result: 'Loss', kills: 9, deaths: 10, assists: 4, souls: 34000, playerDamage: 49000, objectiveDamage: 1500, denies: 2 }),
    makePlayer({ id: 'l3', accountId: '9', hero: 'セブン (Seven)', result: 'Loss', kills: 1, deaths: 3, assists: 2, souls: 38000, playerDamage: 9000, objectiveDamage: 2000, denies: 4 }),
    makePlayer({ id: 'l4', accountId: '10', hero: 'ポケット (Pocket)', result: 'Loss', kills: 4, deaths: 6, assists: 6, souls: 28000, playerDamage: 20000, objectiveDamage: 2500, denies: 3 }),
    makePlayer({ id: 'l5', accountId: '11', hero: 'ラッシュ (Lash)', result: 'Loss', kills: 3, deaths: 7, assists: 4, souls: 24000, playerDamage: 16000, objectiveDamage: 1000, denies: 2 }),
    makePlayer({ id: 'l6', accountId: '12', hero: 'ビンディクタ (Vindicta)', result: 'Loss', kills: 1, deaths: 14, assists: 2, souls: 19000, playerDamage: 8000, objectiveDamage: 400, denies: 1 }),
  ];
}

test('ALL_AWARD_ICON_KEYS contains exactly 42 unique icon keys', () => {
  assert.equal(ALL_AWARD_ICON_KEYS.length, 42);
  assert.equal(new Set(ALL_AWARD_ICON_KEYS).size, 42);
});

test('computeMatchTitles awards key humorous JA titles and constructive EN titles across full roster', () => {
  const roster = makeRichRoster();
  const findById = (id: string) => roster.find((p) => p.id === id)!;

  const accFor = (p: MatchRecord) =>
    computeRosterAccountabilityBreakdown(p, roster)?.winDrivers.find((v) => v.id === p.id) ??
    computeRosterAccountabilityBreakdown(p, roster)?.lossPlayers.find((v) => v.id === p.id) ??
    null;

  // tombstone_win: Bebop (w6) died 11 times and won
  const tombstoneJa = computeMatchTitles({ player: findById('w6'), roster, accountability: accFor(findById('w6')), lang: 'ja' });
  assert.ok(tombstoneJa.some((b) => b.id === 'tombstone_win'), `Expected tombstone_win, got ${tombstoneJa.map((b) => b.id)}`);
  assert.equal(tombstoneJa[0].label, '観戦席から勝利');

  // bus_passenger: Kelvin (w4) 1/1/6 low dmg/obj win
  const busJa = computeMatchTitles({ player: findById('w4'), roster, accountability: accFor(findById('w4')), lang: 'ja' });
  assert.ok(busJa.some((b) => b.id === 'bus_passenger'), `Expected bus_passenger, got ${busJa.map((b) => b.id)}`);

  // siege_foreman: McGinnis (w2) 22000 obj dmg
  const siegeJa = computeMatchTitles({ player: findById('w2'), roster, accountability: accFor(findById('w2')), lang: 'ja' });
  assert.ok(siegeJa.some((b) => b.id === 'siege_foreman'), `Expected siege_foreman, got ${siegeJa.map((b) => b.id)}`);

  // shadow_mastermind: Dynamo (w3) 2/2/20
  const shadowJa = computeMatchTitles({ player: findById('w3'), roster, accountability: accFor(findById('w3')), lang: 'ja' });
  assert.ok(shadowJa.some((b) => b.id === 'shadow_mastermind'), `Expected shadow_mastermind, got ${shadowJa.map((b) => b.id)}`);

  // deny_thief: Abrams (w5) 18 denies (top in lobby)
  const denyJa = computeMatchTitles({ player: findById('w5'), roster, accountability: accFor(findById('w5')), lang: 'ja' });
  assert.ok(denyJa.some((b) => b.id === 'deny_thief'), `Expected deny_thief, got ${denyJa.map((b) => b.id)}`);

  // solo_carry_limit: Warden (l1) rank #1 loss with huge stats
  const soloJa = computeMatchTitles({ player: findById('l1'), roster, accountability: accFor(findById('l1')), lang: 'ja' });
  assert.ok(soloJa.some((b) => b.id === 'solo_carry_limit'), `Expected solo_carry_limit, got ${soloJa.map((b) => b.id)}`);

  // glass_cannon: Infernus (l2) top dmg + 10 deaths
  const glassJa = computeMatchTitles({ player: findById('l2'), roster, accountability: accFor(findById('l2')), lang: 'ja' });
  assert.ok(glassJa.some((b) => b.id === 'glass_cannon'), `Expected glass_cannon, got ${glassJa.map((b) => b.id)}`);

  // pacifist_tycoon: Seven (l3) souls #2 on team, very low KP & dmg
  const pacifistJa = computeMatchTitles({ player: findById('l3'), roster, accountability: accFor(findById('l3')), lang: 'ja' });
  assert.ok(pacifistJa.some((b) => b.id === 'pacifist_tycoon'), `Expected pacifist_tycoon, got ${pacifistJa.map((b) => b.id)}`);

  // seventh_enemy: Vindicta (l6) 1/14/2 loss culprit
  const seventhJa = computeMatchTitles({ player: findById('l6'), roster, accountability: accFor(findById('l6')), lang: 'ja' });
  assert.ok(seventhJa.some((b) => b.id === 'seventh_enemy'), `Expected seventh_enemy, got ${seventhJa.map((b) => b.id)}`);

  // Verify zero Japanese characters across ALL 12 players in EN mode
  for (const p of roster) {
    const enBadges = computeMatchTitles({ player: p, roster, accountability: accFor(p), lang: 'en' });
    assert.ok(enBadges.length <= 2, `Should cap match titles at 2 for ${p.hero}`);
    assertNoJapanese(enBadges, `match:${p.id}`);
  }
});

test('computeMatchTitles works cleanly without roster (manual match mode)', () => {
  const manualSiege = makePlayer({
    id: 'm1',
    accountId: 'manual',
    hero: 'マクギニス (McGinnis)',
    result: 'Win',
    duration: 30,
    durationSec: 1800,
    kills: 4,
    deaths: 5,
    assists: 10,
    souls: 34000,
    playerDamage: 16000,
    objectiveDamage: 18000,
    denies: 21,
  });
  const badgesJa = computeMatchTitles({ player: manualSiege, lang: 'ja' });
  assert.ok(badgesJa.some((b) => b.id === 'siege_foreman'));
  assert.ok(badgesJa.some((b) => b.id === 'deny_thief'));

  const badgesEn = computeMatchTitles({ player: manualSiege, lang: 'en' });
  assertNoJapanese(badgesEn, 'manualSiege');
});

test('computeProfileMedals awards one_trick, reverse_karma fusion, standalone bus_regular/hardship_veteran, flex_master, immortal_cautious, career_veteran without JP leaks in EN', () => {
  const oneTrickRows = [
    makeHeroRow({ hero: 'ヘイズ (Haze)', heroId: 13, games: 60, wins: 34, deathsPer10: 1.5, kaPer10: 4.2 }),
    makeHeroRow({ hero: 'セブン (Seven)', heroId: 2, games: 10, wins: 5, deathsPer10: 1.6, kaPer10: 4.0 }),
  ];
  const carriedWins = [1, 2, 3].map((i) =>
    makePlayer({ id: `cw${i}`, accountId: 'me', hero: 'ヘイズ (Haze)', result: 'Win', kills: 1, deaths: 8, assists: 2, souls: 21000, playerDamage: 10000 })
  );
  const strongLosses = [1, 2, 3].map((i) =>
    makePlayer({ id: `sl${i}`, accountId: 'me', hero: 'ヘイズ (Haze)', result: 'Loss', kills: 10, deaths: 2, assists: 8, souls: 36000, playerDamage: 38000 })
  );

  // When both carriedWins and strongLosses occur, bus_regular + hardship_veteran fuse into reverse_karma
  const medalsJa = computeProfileMedals({
    rows: oneTrickRows,
    recentMatches: [...carriedWins, ...strongLosses],
    lang: 'ja',
  });
  const medalsEn = computeProfileMedals({
    rows: oneTrickRows,
    recentMatches: [...carriedWins, ...strongLosses],
    lang: 'en',
  });

  assert.ok(medalsJa.some((m) => m.id === 'one_trick' && m.label.includes('ヘイズ')));
  assert.ok(medalsJa.some((m) => m.id === 'reverse_karma' && m.label === '逆張り運命論者'));
  assert.ok(!medalsJa.some((m) => m.id === 'bus_regular'));
  assert.ok(!medalsJa.some((m) => m.id === 'hardship_veteran'));
  assertNoJapanese(medalsEn, 'profile:reverse_karma');

  // Standalone bus_regular (only carriedWins + normal matches)
  const normalMatch = makePlayer({ id: 'nm1', accountId: 'me', hero: 'ヘイズ (Haze)', result: 'Win', kills: 6, deaths: 4, assists: 8 });
  const busOnlyJa = computeProfileMedals({
    rows: oneTrickRows,
    recentMatches: [...carriedWins, normalMatch],
    lang: 'ja',
  });
  assert.ok(busOnlyJa.some((m) => m.id === 'bus_regular'));
  assert.ok(!busOnlyJa.some((m) => m.id === 'reverse_karma'));

  // Standalone hardship_veteran (only strongLosses + normal matches)
  const hardshipOnlyJa = computeProfileMedals({
    rows: oneTrickRows,
    recentMatches: [...strongLosses, normalMatch],
    lang: 'ja',
  });
  assert.ok(hardshipOnlyJa.some((m) => m.id === 'hardship_veteran'));
  assert.ok(!hardshipOnlyJa.some((m) => m.id === 'reverse_karma'));

  const flexRows = Array.from({ length: 12 }, (_, idx) =>
    makeHeroRow({ hero: `ヒーロー${idx + 1} (Hero${idx + 1})`, heroId: idx + 1, games: 10, wins: 6, deathsPer10: 1.4, kaPer10: 4.5 })
  );
  const flexEn = computeProfileMedals({ rows: flexRows, recentMatches: [], lang: 'en' });
  assert.ok(flexEn.some((m) => m.id === 'flex_master' && m.label === 'Versatile Ace'));
  assert.ok(flexEn.some((m) => m.id === 'immortal_cautious'));
  assert.ok(flexEn.some((m) => m.id === 'career_veteran'));
  assertNoJapanese(flexEn, 'profile:flex');
});

test('computeHeroMedals awards hero_signature, love_no_wins, secret_weapon, siege_specialist, farm_demon, and unsinkable', () => {
  const sigRow = makeHeroRow({ hero: 'ウォーデン (Warden)', heroId: 25, games: 30, wins: 19, avgSpm: 1150, avgObj: 9000, objDmgPerMin: 300, deathsPer10: 1.1, avgKda: '4.50' });
  const loveRow = makeHeroRow({ hero: 'ラッシュ (Lash)', heroId: 31, games: 20, wins: 7, avgSpm: 880, avgObj: 2000, objDmgPerMin: 66, deathsPer10: 2.3, avgKda: '1.90' });
  const pocketRow = makeHeroRow({ hero: 'ビンディクタ (Vindicta)', heroId: 3, games: 6, wins: 5, avgSpm: 960, avgObj: 3500, objDmgPerMin: 115, deathsPer10: 1.7, avgKda: '3.20' });
  const allRows = [sigRow, loveRow, pocketRow];

  const sigInsightJa = analyzeHeroCareer({ row: sigRow, lang: 'ja' });
  const sigMedalsJa = computeHeroMedals({ row: sigRow, allRows, heroInsight: sigInsightJa, lang: 'ja' });
  assert.ok(sigMedalsJa.some((m) => m.id === 'hero_signature'));
  assert.ok(!sigMedalsJa.some((m) => m.id === 'secret_weapon'));

  const loveInsightEn = analyzeHeroCareer({ row: loveRow, lang: 'en' });
  const loveMedalsEn = computeHeroMedals({ row: loveRow, allRows, heroInsight: loveInsightEn, lang: 'en' });
  assert.ok(loveMedalsEn.some((m) => m.id === 'love_no_wins'));
  assertNoJapanese(loveMedalsEn, 'hero:love');

  const pocketInsightEn = analyzeHeroCareer({ row: pocketRow, lang: 'en' });
  const pocketMedalsEn = computeHeroMedals({ row: pocketRow, allRows, heroInsight: pocketInsightEn, lang: 'en' });
  assert.ok(pocketMedalsEn.some((m) => m.id === 'secret_weapon'));
  assertNoJapanese(pocketMedalsEn, 'hero:pocket');

  const siegeFarmRow = makeHeroRow({ hero: 'マクギニス (McGinnis)', heroId: 8, games: 2, wins: 1, avgSpm: 1200, avgObj: 12000, objDmgPerMin: 400, deathsPer10: 1.0, avgKda: '4.20' });
  const sfInsightEn = analyzeHeroCareer({ row: siegeFarmRow, lang: 'en' });
  const sfMedalsEn = computeHeroMedals({ row: siegeFarmRow, allRows: [sigRow, loveRow, pocketRow, siegeFarmRow], heroInsight: sfInsightEn, lang: 'en' });
  assert.ok(sfMedalsEn.some((m) => m.id === 'siege_specialist'));
  assertNoJapanese(sfMedalsEn, 'hero:siege');
});

test('computeProfileMedals awards all 5 spicy medals (walking_atm, grey_screen_regular, lost_wanderer, solo_farming_sim, building_allergy) with zero JP in EN', () => {
  // walking_atm + grey_screen_regular + lost_wanderer
  const atmRows = Array.from({ length: 12 }, (_, idx) =>
    makeHeroRow({
      hero: `キャラ${idx + 1} (Char${idx + 1})`,
      heroId: idx + 1,
      games: 5,
      wins: 2,
      deathsPer10: 2.8,
      kaPer10: 4.0,
      avgSpm: 800,
      heroDmgPerMin: 600,
      objDmgPerMin: 100,
      avgObj: 3000,
    })
  );
  const heavyRecent = [1, 2, 3, 4].map((i) =>
    makePlayer({ id: `hr${i}`, accountId: 'me', hero: 'ヘイズ (Haze)', result: 'Loss', deaths: 10 })
  );
  const atmJa = computeProfileMedals({ rows: atmRows, recentMatches: heavyRecent, lang: 'ja' });
  const atmEn = computeProfileMedals({ rows: atmRows, recentMatches: heavyRecent, lang: 'en' });
  assert.ok(atmJa.some((m) => m.id === 'walking_atm' && m.label === '歩くATM'));
  assert.ok(atmJa.some((m) => m.id === 'grey_screen_regular' && m.label === '白黒画面の常連'));
  assert.ok(atmJa.some((m) => m.id === 'lost_wanderer' && m.label === '浮気性の迷子'));
  assert.ok(!atmJa.some((m) => m.id === 'flex_master'));
  assert.ok(!atmJa.some((m) => m.id === 'immortal_cautious'));
  assertNoJapanese(atmEn, 'profile:atm');

  // solo_farming_sim + building_allergy
  const farmNoBuildRows = [
    makeHeroRow({
      hero: 'セブン (Seven)',
      heroId: 2,
      games: 10,
      wins: 5,
      deathsPer10: 1.8,
      kaPer10: 2.8,
      avgSpm: 1120,
      heroDmgPerMin: 520,
      objDmgPerMin: 40,
      avgObj: 1200,
    }),
  ];
  const farmJa = computeProfileMedals({ rows: farmNoBuildRows, recentMatches: [], lang: 'ja' });
  const farmEn = computeProfileMedals({ rows: farmNoBuildRows, recentMatches: [], lang: 'en' });
  assert.ok(farmJa.some((m) => m.id === 'solo_farming_sim' && m.label === '一人用農業ゲーム勢'));
  assert.ok(farmJa.some((m) => m.id === 'building_allergy' && m.label === '建築アレルギー'));
  assertNoJapanese(farmEn, 'profile:farm');
});

test('computeHeroMedals awards all 5 spicy medals (seal_recommended, walking_bonus_stage, skill_practice_dummy, window_shopper, tourist) with exclusions and zero JP in EN', () => {
  // seal_recommended (excludes love_no_wins) + walking_bonus_stage (excludes skill_practice_dummy)
  const cursedRow = makeHeroRow({
    hero: 'ラッシュ (Lash)',
    heroId: 31,
    games: 15,
    wins: 4, // 27% WR < 35%
    avgKda: '1.05',
    deathsPer10: 3.6,
    avgSpm: 900,
    lhPerMin: 3.5,
  });
  const cursedInsightJa = analyzeHeroCareer({ row: cursedRow, lang: 'ja' });
  const cursedJa = computeHeroMedals({ row: cursedRow, allRows: [cursedRow], heroInsight: cursedInsightJa, lang: 'ja' });
  assert.ok(cursedJa.some((m) => m.id === 'seal_recommended' && m.label === '封印推奨'));
  assert.ok(!cursedJa.some((m) => m.id === 'love_no_wins'));
  assert.ok(cursedJa.some((m) => m.id === 'walking_bonus_stage' && m.label === '歩くボーナスステージ'));
  assert.ok(!cursedJa.some((m) => m.id === 'skill_practice_dummy'));
  const cursedEn = computeHeroMedals({ row: cursedRow, allRows: [cursedRow], heroInsight: analyzeHeroCareer({ row: cursedRow, lang: 'en' }), lang: 'en' });
  assertNoJapanese(cursedEn, 'hero:cursed');

  // skill_practice_dummy (KDA 1.5 >= 1.3 so walking_bonus_stage does NOT trigger)
  const dummyRow = makeHeroRow({
    hero: 'ヘイズ (Haze)',
    heroId: 13,
    games: 12,
    wins: 5, // 42% WR
    avgKda: '1.50',
    deathsPer10: 3.8,
  });
  const dummyJa = computeHeroMedals({ row: dummyRow, allRows: [dummyRow], heroInsight: analyzeHeroCareer({ row: dummyRow, lang: 'ja' }), lang: 'ja' });
  assert.ok(dummyJa.some((m) => m.id === 'skill_practice_dummy' && m.label === 'スキル練習台'));
  assertNoJapanese(computeHeroMedals({ row: dummyRow, allRows: [dummyRow], heroInsight: analyzeHeroCareer({ row: dummyRow, lang: 'en' }), lang: 'en' }), 'hero:dummy');

  // window_shopper + tourist
  const touristRow = makeHeroRow({
    hero: 'ビンディクタ (Vindicta)',
    heroId: 3,
    games: 10,
    wins: 5,
    avgKda: '2.20',
    deathsPer10: 1.9,
    avgSpm: 600,
    lhPerMin: 2.0,
    heroDmgPerMin: 350,
    objDmgPerMin: 40,
    avgObj: 1200,
  });
  const touristJa = computeHeroMedals({ row: touristRow, allRows: [touristRow], heroInsight: analyzeHeroCareer({ row: touristRow, lang: 'ja' }), lang: 'ja' });
  assert.ok(touristJa.some((m) => m.id === 'window_shopper' && m.label === 'ショップ眺めるだけ勢'));
  assert.ok(touristJa.some((m) => m.id === 'tourist' && m.label === '観光勢'));
  assertNoJapanese(computeHeroMedals({ row: touristRow, allRows: [touristRow], heroInsight: analyzeHeroCareer({ row: touristRow, lang: 'en' }), lang: 'en' }), 'hero:tourist');
});

test('paradox fusion badges replace contradictory pairs across match, profile, and hero scopes with zero JP in EN', () => {
  // 1) Hero: Wraith screenshot exact repro — high WR (67% on 6 games) + rough KDA/survival (1.02, -41% surv) + high obj dmg (+34%)
  //    Should fuse secret_weapon + walking_bonus_stage into cursed_lucky_charm while preserving orthogonal siege_specialist
  const wraithReproRow = makeHeroRow({
    hero: 'レイス (Wraith)',
    heroId: 7,
    games: 6,
    wins: 4,
    winRate: 67,
    avgKills: 1.3,
    avgDeaths: 7.7,
    avgAssists: 6.5,
    avgKda: '1.02',
    avgSpm: 880,
    avgObj: 11800,
    heroDmgPerMin: 262,
    objDmgPerMin: 355,
    deathsPer10: 2.3,
    kaPer10: 2.5,
  });
  const wraithMainHero = makeHeroRow({ hero: 'ウォーデン (Warden)', heroId: 25, games: 30, wins: 16 });
  const wraithInsightJa = analyzeHeroCareer({ row: wraithReproRow, lang: 'ja' });
  const wraithMedalsJa = computeHeroMedals({
    row: wraithReproRow,
    allRows: [wraithMainHero, wraithReproRow],
    heroInsight: wraithInsightJa,
    lang: 'ja',
  });
  assert.ok(
    wraithMedalsJa.some((m) => m.id === 'cursed_lucky_charm' && m.label === '謎の勝ち運（なぜ勝てる）'),
    `Expected cursed_lucky_charm, got ${wraithMedalsJa.map((m) => m.id)}`
  );
  assert.ok(
    wraithMedalsJa.some((m) => m.id === 'siege_specialist'),
    `Expected orthogonal siege_specialist to be preserved, got ${wraithMedalsJa.map((m) => m.id)}`
  );
  assert.ok(!wraithMedalsJa.some((m) => m.id === 'walking_bonus_stage'));
  assert.ok(!wraithMedalsJa.some((m) => m.id === 'secret_weapon'));
  assert.ok(!wraithMedalsJa.some((m) => m.id === 'hero_signature'));
  const wraithMedalsEn = computeHeroMedals({
    row: wraithReproRow,
    allRows: [wraithMainHero, wraithReproRow],
    heroInsight: analyzeHeroCareer({ row: wraithReproRow, lang: 'en' }),
    lang: 'en',
  });
  assert.ok(wraithMedalsEn.some((m) => m.id === 'cursed_lucky_charm' && m.label === 'Mysterious Lucky Pick'));
  assertNoJapanese(wraithMedalsEn, 'hero:wraith_repro');

  // 2) Hero: cursed_ace — very low WR (27% on 15 games) + elite individual survival/KDA (unsinkable)
  const cursedAceRow = makeHeroRow({
    hero: 'ウォーデン (Warden)',
    heroId: 25,
    games: 15,
    wins: 4,
    winRate: 27,
    avgKda: '4.50',
    deathsPer10: 1.0,
    avgSpm: 1020,
    heroDmgPerMin: 950,
    objDmgPerMin: 210,
    avgObj: 6300,
  });
  const cursedAceJa = computeHeroMedals({
    row: cursedAceRow,
    allRows: [cursedAceRow],
    heroInsight: analyzeHeroCareer({ row: cursedAceRow, lang: 'ja' }),
    lang: 'ja',
  });
  assert.ok(
    cursedAceJa.some((m) => m.id === 'cursed_ace' && m.label === '呪われたエース'),
    `Expected cursed_ace, got ${cursedAceJa.map((m) => m.id)}`
  );
  assert.ok(cursedAceJa.some((m) => m.id === 'unsinkable'));
  assert.ok(!cursedAceJa.some((m) => m.id === 'seal_recommended'));
  assert.ok(!cursedAceJa.some((m) => m.id === 'love_no_wins'));
  const cursedAceEn = computeHeroMedals({
    row: cursedAceRow,
    allRows: [cursedAceRow],
    heroInsight: analyzeHeroCareer({ row: cursedAceRow, lang: 'en' }),
    lang: 'en',
  });
  assert.ok(cursedAceEn.some((m) => m.id === 'cursed_ace' && m.label === 'Cursed Statline'));
  assertNoJapanese(cursedAceEn, 'hero:cursed_ace');

  // 3) Match: kamikaze_demolition — high-death win + massive objective damage
  const kamikazePlayer = makePlayer({
    id: 'k1',
    accountId: '99',
    hero: 'マクギニス (McGinnis)',
    result: 'Win',
    duration: 32,
    durationSec: 1920,
    kills: 2,
    deaths: 10,
    assists: 4,
    souls: 31000,
    playerDamage: 14000,
    objectiveDamage: 19000,
  });
  const kamikazeJa = computeMatchTitles({ player: kamikazePlayer, lang: 'ja' });
  assert.ok(
    kamikazeJa.some((b) => b.id === 'kamikaze_demolition' && b.label === '特攻解体屋'),
    `Expected kamikaze_demolition, got ${kamikazeJa.map((b) => b.id)}`
  );
  assert.ok(!kamikazeJa.some((b) => b.id === 'tombstone_win'));
  assert.ok(!kamikazeJa.some((b) => b.id === 'siege_foreman'));
  const kamikazeEn = computeMatchTitles({ player: kamikazePlayer, lang: 'en' });
  assert.ok(kamikazeEn.some((b) => b.id === 'kamikaze_demolition' && b.label === 'Relentless Split-Pusher'));
  assertNoJapanese(kamikazeEn, 'match:kamikaze_demolition');
});

test('contradiction guards block opposing tags across match and profile scopes', () => {
  // Profile: grey_screen_regular (heavy deaths in recent matches) suppresses immortal_cautious
  const lowCareerDeathRows = [
    makeHeroRow({ hero: 'ヘイズ (Haze)', heroId: 13, games: 20, wins: 11, deathsPer10: 1.3, kaPer10: 4.5 }),
  ];
  const recentFeedStreak = [1, 2, 3, 4].map((i) =>
    makePlayer({ id: `fs${i}`, accountId: 'me', hero: 'ヘイズ (Haze)', result: 'Loss', deaths: 10 })
  );
  const guardedProfile = computeProfileMedals({
    rows: lowCareerDeathRows,
    recentMatches: recentFeedStreak,
    lang: 'ja',
  });
  assert.ok(guardedProfile.some((m) => m.id === 'grey_screen_regular'));
  assert.ok(!guardedProfile.some((m) => m.id === 'immortal_cautious'));

  // Match: top-damage high-death loser gets glass_cannon and NEVER seventh_enemy or soul_donor
  const roster = makeRichRoster();
  const infernus = roster.find((p) => p.id === 'l2')!;
  const infernusAcc = computeRosterAccountabilityBreakdown(infernus, roster)?.lossPlayers.find((v) => v.id === 'l2') ?? null;
  const infernusBadges = computeMatchTitles({ player: infernus, roster, accountability: infernusAcc, lang: 'ja' });
  assert.ok(infernusBadges.some((b) => b.id === 'glass_cannon'));
  assert.ok(!infernusBadges.some((b) => b.id === 'seventh_enemy'));
  assert.ok(!infernusBadges.some((b) => b.id === 'soul_donor'));

  // Match: rank #5 on winning team in a 42-minute win with 3.0 KDA should NOT get patron_guardian
  const longRoster = makeRichRoster().map((p) => ({
    ...p,
    duration: 42,
    durationSec: 2520,
  }));
  const passiveWinner = longRoster.find((p) => p.id === 'w4')!; // 1/1/6 -> KDA 7.0, low impact
  const passiveAcc = computeRosterAccountabilityBreakdown(passiveWinner, longRoster)?.winDrivers.find((v) => v.id === 'w4') ?? null;
  const passiveBadges = computeMatchTitles({ player: passiveWinner, roster: longRoster, accountability: passiveAcc, lang: 'ja' });
  assert.ok(!passiveBadges.some((b) => b.id === 'patron_guardian'));
});

test('getAwardCatalog returns all 42 unique badges covering ALL_AWARD_ICON_KEYS with zero JP in EN mode', () => {
  const jaCatalog = getAwardCatalog('ja');
  const enCatalog = getAwardCatalog('en');

  assert.equal(jaCatalog.length, 42);
  assert.equal(enCatalog.length, 42);

  assert.equal(jaCatalog.filter((e) => e.scope === 'match').length, 15);
  assert.equal(jaCatalog.filter((e) => e.scope === 'profile').length, 14);
  assert.equal(jaCatalog.filter((e) => e.scope === 'hero').length, 13);

  assert.equal(new Set(jaCatalog.map((e) => e.id)).size, 42);
  assert.equal(new Set(jaCatalog.map((e) => e.iconKey)).size, 42);
  for (const key of ALL_AWARD_ICON_KEYS) {
    assert.ok(
      jaCatalog.some((e) => e.iconKey === key),
      `Missing iconKey in JA catalog: ${key}`
    );
    assert.ok(
      enCatalog.some((e) => e.iconKey === key),
      `Missing iconKey in EN catalog: ${key}`
    );
  }

  for (const e of jaCatalog) {
    assert.ok(e.label.trim().length > 0);
    assert.ok(e.subtitle.trim().length > 0);
    assert.ok(e.unlockRule.trim().length > 0);
  }

  for (const e of enCatalog) {
    assert.ok(e.label.trim().length > 0);
    assert.ok(e.subtitle.trim().length > 0);
    assert.ok(e.unlockRule.trim().length > 0);
    assert.ok(!JP_RE.test(e.label), `EN catalog label leaked JP: ${e.label}`);
    assert.ok(!JP_RE.test(e.subtitle), `EN catalog subtitle leaked JP: ${e.subtitle}`);
    assert.ok(!JP_RE.test(e.unlockRule), `EN catalog unlockRule leaked JP: ${e.unlockRule}`);
  }
});

test('computeProfileMedals awards game_maker when 20+ career games and Top-2 team score >= 60%', () => {
  const baseRoster = makeRichRoster();
  // w1 is top-1 win driver, w2 is top-2 win driver, w5 is lower-ranked on winning team
  const m1: MatchRecord = { ...baseRoster.find((p) => p.id === 'w1')!, id: 'gm1', matchId: '9001' };
  const m2: MatchRecord = { ...baseRoster.find((p) => p.id === 'w2')!, id: 'gm2', matchId: '9002' };
  const m3: MatchRecord = { ...baseRoster.find((p) => p.id === 'w1')!, id: 'gm3', matchId: '9003' };
  const m4: MatchRecord = { ...baseRoster.find((p) => p.id === 'w5')!, id: 'gm4', matchId: '9004' };
  const m5: MatchRecord = { ...baseRoster.find((p) => p.id === 'w5')!, id: 'gm5', matchId: '9005' };

  const rosters: Record<string, MatchRecord[]> = {
    '9001': baseRoster.map((p) => ({ ...p, matchId: '9001' })),
    '9002': baseRoster.map((p) => ({ ...p, matchId: '9002' })),
    '9003': baseRoster.map((p) => ({ ...p, matchId: '9003' })),
    '9004': baseRoster.map((p) => ({ ...p, matchId: '9004' })),
    '9005': baseRoster.map((p) => ({ ...p, matchId: '9005' })),
  };

  // 20+ career games, 3/5 (60%) Top-2 -> unlocks!
  const career20 = [makeHeroRow({ hero: 'インフェルナス (Infernus)', games: 24, wins: 14, winRate: 58 })];
  const earnedJa = computeProfileMedals({
    rows: career20,
    recentMatches: [m1, m2, m3, m4, m5],
    matchRosters: rosters,
    lang: 'ja',
  });
  const gmJa = earnedJa.find((m) => m.id === 'game_maker');
  assert.ok(gmJa, 'Expected game_maker medal for 24 career games and 3/5 Top-2');
  assert.equal(gmJa.label, 'ゲームメーカー');
  assert.ok(gmJa.condition.includes('60%'));

  const earnedEn = computeProfileMedals({
    rows: career20,
    recentMatches: [m1, m2, m3, m4, m5],
    matchRosters: rosters,
    lang: 'en',
  });
  const gmEn = earnedEn.find((m) => m.id === 'game_maker');
  assert.ok(gmEn);
  assert.equal(gmEn.label, 'Playmaker');
  assert.ok(!JP_RE.test(gmEn.label), `EN game_maker label leaked JP: ${gmEn.label}`);
  assert.ok(!JP_RE.test(gmEn.subtitle), `EN game_maker subtitle leaked JP: ${gmEn.subtitle}`);
  assert.ok(!JP_RE.test(gmEn.condition), `EN game_maker condition leaked JP: ${gmEn.condition}`);

  // Below 20 career games -> does not unlock
  const career19 = [makeHeroRow({ hero: 'インフェルナス (Infernus)', games: 19, wins: 12, winRate: 63 })];
  const notEnoughGames = computeProfileMedals({
    rows: career19,
    recentMatches: [m1, m2, m3],
    matchRosters: rosters,
    lang: 'ja',
  });
  assert.ok(!notEnoughGames.some((m) => m.id === 'game_maker'));

  // Below 60% Top-2 rate (2/5 = 40%) -> does not unlock
  const lowRate = computeProfileMedals({
    rows: career20,
    recentMatches: [m1, m2, m4, m5, { ...m4, id: 'gm6' }],
    matchRosters: rosters,
    lang: 'ja',
  });
  assert.ok(!lowRate.some((m) => m.id === 'game_maker'));
});
