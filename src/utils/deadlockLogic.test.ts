import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeEnemyTeamCounters,
  buildCoachingPrompt,
  computeBuildTimeline,
  computeHeroStats,
  computeKpiSummary,
  computeLaneMatchupComparison,
  computeMatchContributionAssessment,
  computeMatchTimelineComparison,
  computeRosterAccountabilityBreakdown,
  computeRosterMatchContext,
  computeTeamCompositionAnalysis,
  determineMatchWin,
  evaluateItemBuild,
  evaluateMatch,
  extractPlayerCombatStats,
  extractPurchasedItems,
  formatBilingualHeroName,
  isItemUsableByHero,
  isLikelySteamIdInput,
  isRawClassName,
  LATE_GAME_CATEGORY_PRINCIPLES,
  normalizeMatchId,
  normalizeSteamAccountId,
  parseDurationInput,
  parseStartTimeMs,
  rankSteamSearchCandidates,
  resolveHeroName,
  sortMatchesNewestFirst,
} from './deadlockLogic';
import type { HeroItemStatsSnapshot, ItemDictionaryEntry, MatchRecord } from '../types/deadlock';
import { BUILTIN_HEROES } from '../data/heroes';
import { getHeroAllRoles, getHeroRoleProfile } from '../data/heroProfiles';
import {
  deriveItemGuideMeta,
  formatItemPropertyValue,
  sanitizeDeadlockRichText,
  SPIKE_4800_CATEGORY_BONUSES,
  SPIKE_4800_PRESETS,
} from './itemGuide';

test('parseDurationInput validates minutes:seconds and rejects invalid seconds >= 60', () => {
  assert.deepEqual(parseDurationInput('51:03'), { valid: true, durationSec: 3063 });
  assert.deepEqual(parseDurationInput('32'), { valid: true, durationSec: 1920 });
  assert.equal(parseDurationInput('51:99').valid, false);
  assert.equal(parseDurationInput('0:45').valid, false);
  assert.equal(parseDurationInput('-10').valid, false);
  assert.equal(parseDurationInput('abc').valid, false);
});

test('determineMatchWin handles player_match_outcome, winning_team, and legacy fields', () => {
  assert.equal(determineMatchWin({ player_match_outcome: 1, team: 0 }, 1), true);
  assert.equal(determineMatchWin({ player_match_outcome: 2, team: 0 }, 0), false);
  assert.equal(determineMatchWin({ team: 0 }, 0), true);
  assert.equal(determineMatchWin({ team: 0 }, 1), false);
  assert.equal(determineMatchWin({ player_team: 1, match_result: 1 }), true);
  assert.equal(determineMatchWin({ player_team: 0, match_result: 1 }), false);
  assert.equal(determineMatchWin({ match_outcome: 'Win' }), true);
  assert.equal(determineMatchWin({ match_outcome: 0, team: 0 }, 1), false);
});

test('extractPlayerCombatStats reads final snapshot from metaPlayer.stats', () => {
  const metaPlayer = {
    stats: [
      { time_stamp_s: 600, player_damage: 4000, boss_damage: 100, player_healing: 500 },
      { time_stamp_s: 3064, player_damage: 47291, boss_damage: 1100, player_healing: 22560, damage_mitigated: 28905 },
    ],
  };
  const extracted = extractPlayerCombatStats(metaPlayer);
  assert.equal(extracted.playerDamage, 47291);
  assert.equal(extracted.objectiveDamage, 1100);
  assert.equal(extracted.healing, 22560);
  assert.equal(extracted.damageMitigated, 28905);
});

test('extractPurchasedItems filters out ability upgrades and separates sold vs upgraded items', () => {
  const dict: Record<string, ItemDictionaryEntry> = {
    '2064029594': { name: 'オープニングラウンド', type: 'upgrade', slot: 'weapon', cost: 1600, isUpgrade: true },
    '1009965641': { name: 'モンスターラウンド', type: 'upgrade', slot: 'weapon', cost: 800, isUpgrade: true },
    '1548066885': { name: '基礎拡張マガジン', type: 'upgrade', slot: 'weapon', cost: 800, isUpgrade: true },
    '1656913918': { name: 'アルティマ', type: 'ability', slot: 'ability', cost: 0, isUpgrade: false },
  };

  const rawItems = [
    { item_id: 1656913918, upgrade_id: 0, game_time_s: 27, sold_time_s: 0, flags: 0 },
    { item_id: 1656913918, upgrade_id: 175881695, game_time_s: 48, sold_time_s: 0, flags: 0 },
    { item_id: 2656490109, upgrade_id: 0, game_time_s: 87, sold_time_s: 0, flags: 0 }, // uncached ability
    { item_id: 2656490109, upgrade_id: 47109322, game_time_s: 141, sold_time_s: 0, flags: 0 }, // uncached ability tier
    { item_id: 2064029594, upgrade_id: 1, game_time_s: 3055, sold_time_s: 0, flags: 0 }, // active shop item
    { item_id: 1009965641, upgrade_id: 1, game_time_s: 482, sold_time_s: 1704, flags: 0 }, // sold shop item
    { item_id: 1548066885, upgrade_id: 1, game_time_s: 561, sold_time_s: 699, flags: 1 }, // upgraded shop item
  ];

  const items = extractPurchasedItems(rawItems, dict);
  assert.equal(items.length, 3);
  assert.equal(items[0].name, 'オープニングラウンド');
  assert.equal(items[0].sold, false);
  assert.equal(items[1].name, '基礎拡張マガジン');
  assert.equal(items[1].sold, true);
  assert.equal(items[1].upgraded, true);
  assert.equal(items[2].name, 'モンスターラウンド');
  assert.equal(items[2].sold, true);
  assert.equal(items[2].upgraded, false);
});

test('resolveHeroName normalizes English, Japanese, mixed dropdown values, and IDs 84 & 87', () => {
  assert.equal(resolveHeroName({ heroId: 84 }), 'ラットキング (Rat King)');
  assert.equal(resolveHeroName({ heroId: 87 }), 'ナース・ハロウ (Nurse Harrow)');
  assert.equal(resolveHeroName({ fallbackSelectValue: 'Haze (ヘイズ)' }), 'ヘイズ (Haze)');
  assert.equal(resolveHeroName({ heroName: 'Warden' }), 'ウォーデン (Warden)');
  assert.equal(formatBilingualHeroName('ウォーデン', 'Warden'), 'ウォーデン (Warden)');
});

test('isRawClassName identifies untranslated internal names', () => {
  assert.equal(isRawClassName('upgrade_clip_size_fixed'), true);
  assert.equal(isRawClassName('基礎拡張マガジン'), false);
  assert.equal(isRawClassName('Opening Rounds'), false);
});

test('sortMatchesNewestFirst orders by timestamp descending then matchId then orderIndex', () => {
  const base: Omit<MatchRecord, 'id' | 'timestamp' | 'matchId' | 'orderIndex'> = {
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Win',
    durationSec: 1800,
    duration: 30,
    kills: 5,
    deaths: 2,
    assists: 10,
    souls: 30000,
    lastHits: 100,
    denies: 5,
    playerDamage: 20000,
    objectiveDamage: 5000,
    healing: 1000,
    items: [],
    memo: '',
    date: '',
  };
  const sorted = sortMatchesNewestFirst([
    { ...base, id: 'old', timestamp: 1000, matchId: '100', orderIndex: 1 },
    { ...base, id: 'new', timestamp: 3000, matchId: '102', orderIndex: 2 },
    { ...base, id: 'mid', timestamp: 2000, matchId: '101', orderIndex: 3 },
  ]);
  assert.deepEqual(
    sorted.map((m) => m.id),
    ['new', 'mid', 'old']
  );
  assert.equal(parseStartTimeMs(1797083002), 1797083002000);
});

test('evaluateMatch gives fair support grade to high-assist/healing Nurse Harrow and generates prompt', () => {
  const harrowMatch: MatchRecord = {
    id: 'm1',
    matchId: '152965957',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 87,
    hero: 'ナース・ハロウ (Nurse Harrow)',
    result: 'Win',
    durationSec: 1949,
    duration: 32.48,
    kills: 2,
    deaths: 1,
    assists: 16,
    souls: 28527,
    lastHits: 52,
    denies: 9,
    playerDamage: 15490,
    objectiveDamage: 4200,
    healing: 18500,
    items: [
      { name: 'レスキュービーム', slot: 'vitality', cost: 3200, sold: false },
      { name: '基礎拡張マガジン', slot: 'weapon', cost: 800, buyTimeS: 200, soldTimeS: 500, sold: true, upgraded: true },
    ],
    memo: 'Good support match',
    date: '2026/12/12',
  };

  const diag = evaluateMatch(harrowMatch);
  assert.equal(diag.isSupportProfile, true);
  assert.equal(diag.cards.length, 6);
  assert.equal(diag.cards[0].level, 'A'); // 878 spm is A for support
  assert.equal(diag.cards[1].level, 'S'); // 1 death -> S survivability
  assert.equal(diag.cards[3].level, 'A'); // 18,500 healing recognized on support card 4
  assert.equal(diag.cards[5].level, 'S'); // KDA 18 + high K+A/10min -> S teamfight card
  for (const c of diag.cards) {
    assert.ok(c.metricSummary.length > 0);
    assert.ok(c.coachingTip.length > 10);
  }
  assert.equal(diag.coachingSummary.nextMatchActions.length, 3);
  assert.ok(diag.coachingSummary.strengths.length >= 1);

  const wardenLossWithLowObj: MatchRecord = {
    ...harrowMatch,
    id: 'm2-carry-bottleneck',
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Loss',
    durationSec: 2220, // 37 min
    duration: 37,
    kills: 14,
    deaths: 5,
    assists: 7,
    souls: 41000,
    lastHits: 170,
    denies: 10,
    playerDamage: 47000,
    objectiveDamage: 1100,
    healing: 4000,
  };
  const carryDiag = evaluateMatch(wardenLossWithLowObj);
  assert.equal(carryDiag.isSupportProfile, false);
  assert.equal(carryDiag.cards.length, 6);
  assert.ok(carryDiag.cards[3].level === 'C' || carryDiag.cards[3].level === 'D'); // 14 kills + 47k dmg vs 1,100 obj dmg
  assert.ok(carryDiag.coachingSummary.primaryBottleneck.includes('オブジェクト変換不足'));
  assert.ok(carryDiag.coachingSummary.nextMatchActions[2].action.includes('オブジェクト変換'));

  const prompt = buildCoachingPrompt(harrowMatch, diag);
  assert.ok(prompt.includes('ナース・ハロウ (Nurse Harrow)'));
  assert.ok(prompt.includes('自動診断の最重要課題:'));
  assert.ok(prompt.includes('回復量: 18,500'));
  assert.ok(prompt.includes('アップグレード元(経由): 基礎拡張マガジン'));

  const kpi = computeKpiSummary([harrowMatch]);
  assert.equal(kpi.winRate, 100);
  assert.equal(kpi.avgKda, '18.00');

  const heroRows = computeHeroStats([harrowMatch]);
  assert.equal(heroRows[0].hero, 'ナース・ハロウ (Nurse Harrow)');
  assert.equal(heroRows[0].winRate, 100);
});

test('normalizeSteamAccountId converts 64-bit, Steam3, URL, and full-width digits to 32-bit Account ID', () => {
  assert.deepEqual(normalizeSteamAccountId('1227875613'), {
    valid: true,
    accountId: '1227875613',
    wasConverted: false,
  });
  assert.deepEqual(normalizeSteamAccountId('76561199188141341'), {
    valid: true,
    accountId: '1227875613',
    wasConverted: true,
  });
  assert.deepEqual(normalizeSteamAccountId('[U:1:1227875613]'), {
    valid: true,
    accountId: '1227875613',
    wasConverted: true,
  });
  assert.deepEqual(normalizeSteamAccountId('https://steamcommunity.com/profiles/76561199188141341/'), {
    valid: true,
    accountId: '1227875613',
    wasConverted: true,
  });
  assert.deepEqual(normalizeSteamAccountId('１２２７８７５６１３'), {
    valid: true,
    accountId: '1227875613',
    wasConverted: false,
  });
  assert.equal(normalizeSteamAccountId('https://steamcommunity.com/id/customname').valid, false);
  assert.equal(normalizeSteamAccountId('').valid, false);
});

test('normalizeMatchId accepts raw digits, #prefix, full-width digits, and URLs', () => {
  assert.deepEqual(normalizeMatchId('152981296'), { valid: true, matchId: '152981296' });
  assert.deepEqual(normalizeMatchId('#152981296'), { valid: true, matchId: '152981296' });
  assert.deepEqual(normalizeMatchId('https://statlocker.gg/match/152981296'), { valid: true, matchId: '152981296' });
  assert.deepEqual(normalizeMatchId('１５２９８１２９６'), { valid: true, matchId: '152981296' });
  assert.equal(normalizeMatchId('abc').valid, false);
});

test('evaluateItemBuild scores balanced API build, detects sell loss & low vitality on high deaths, and handles manual strings', () => {
  const strongMatch: MatchRecord = {
    id: 'b1',
    matchId: '152981296',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Win',
    durationSec: 2400, // 40 min
    duration: 40,
    kills: 10,
    deaths: 3,
    assists: 9,
    souls: 45000,
    lastHits: 190,
    denies: 10,
    playerDamage: 38000,
    objectiveDamage: 9000,
    healing: 12000,
    items: [
      { name: 'リコシェ (Ricochet)', enName: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400, isActive: false, buyTimeS: 1450, sold: false },
      { name: 'アンストッパブル (Unstoppable)', enName: 'Unstoppable', slot: 'vitality', tier: 4, cost: 6400, isActive: true, buyTimeS: 1700, sold: false },
      { name: 'バウンドレススピリット (Boundless Spirit)', enName: 'Boundless Spirit', slot: 'spirit', tier: 4, cost: 6400, isActive: false, buyTimeS: 1900, sold: false },
      { name: 'ベールウォーカー (Veil Walker)', enName: 'Veil Walker', slot: 'vitality', tier: 3, cost: 3200, isActive: false, buyTimeS: 840, sold: false },
      { name: 'ノックダウン (Knockdown)', enName: 'Knockdown', slot: 'spirit', tier: 3, cost: 3200, isActive: true, buyTimeS: 1100, sold: false },
      { name: 'ワープストーン (Warp Stone)', enName: 'Warp Stone', slot: 'vitality', tier: 3, cost: 3200, isActive: true, buyTimeS: 1250, sold: false },
      { name: 'ヒールベイン (Healbane)', enName: 'Healbane', slot: 'vitality', tier: 2, cost: 1600, isActive: false, buyTimeS: 600, sold: false },
      { name: 'キネティックダッシュ (Kinetic Dash)', enName: 'Kinetic Dash', slot: 'weapon', tier: 2, cost: 1600, isActive: false, buyTimeS: 500, sold: false },
      { name: '基礎拡張マガジン', enName: 'Extended Magazine', slot: 'weapon', tier: 1, cost: 800, buyTimeS: 300, soldTimeS: 700, sold: true, upgraded: true },
    ],
    memo: '',
    date: '2026/12/12',
  };

  const strongEval = evaluateItemBuild(strongMatch);
  assert.equal(strongEval.available, true);
  assert.equal(strongEval.grade, 'S');
  assert.equal(strongEval.tierCounts.t4, 3);
  assert.equal(strongEval.firstT3BuyS, 840);
  assert.equal(strongEval.hasDefenseOrCounter, true);
  assert.equal(strongEval.hasAntiHealOrControl, true);
  assert.equal(strongEval.hasMobility, true);

  const glassyHighDeathMatch: MatchRecord = {
    ...strongMatch,
    id: 'b2',
    deaths: 10,
    durationSec: 2200,
    souls: 39000,
    items: [
      'Glass Cannon',
      'Ricochet',
      'Boundless Spirit',
      'Opening Rounds',
      { name: 'Item A', slot: 'weapon', cost: 1600, sold: true, upgraded: false },
      { name: 'Item B', slot: 'weapon', cost: 1600, sold: true, upgraded: false },
      { name: 'Item C', slot: 'spirit', cost: 1600, sold: true, upgraded: false },
    ],
  };

  const glassyEval = evaluateItemBuild(glassyHighDeathMatch);
  assert.equal(glassyEval.available, true);
  assert.equal(glassyEval.soldCount, 3);
  assert.equal(glassyEval.estimatedSellLoss, 2400);
  assert.ok(glassyEval.insights.some((i) => i.title.includes('バイタリティ')));
  assert.ok(glassyEval.insights.some((i) => i.title.includes('途中売却')));

  const emptyEval = evaluateItemBuild({ ...strongMatch, items: ['未記録'] });
  assert.equal(emptyEval.available, false);
});

test('evaluateItemBuild identifies late-game replaceable items, excludes owned items, and suppresses in early games', () => {
  const lateMatchWithLowTier: MatchRecord = {
    id: 'late-replace-1',
    matchId: '150131495',
    orderIndex: 1,
    timestamp: 2000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Loss',
    durationSec: 44 * 60,
    duration: 44,
    kills: 8,
    deaths: 7,
    assists: 5,
    souls: 48000,
    lastHits: 200,
    denies: 8,
    playerDamage: 35000,
    objectiveDamage: 4000,
    healing: 9000,
    items: [
      { name: 'モンスターラウンド (Monster Rounds)', enName: 'Monster Rounds', slot: 'weapon', tier: 1, cost: 800, sold: false },
      { name: 'スプリントブーツ (Sprint Boots)', enName: 'Sprint Boots', slot: 'vitality', tier: 1, cost: 800, sold: false },
      { name: 'オープニングラウンド (Opening Rounds)', enName: 'Opening Rounds', slot: 'weapon', tier: 2, cost: 1600, sold: false },
      { name: 'グラスキャノン (Glass Cannon)', enName: 'Glass Cannon', slot: 'weapon', tier: 4, cost: 6400, sold: false },
      { name: 'アンストッパブル (Unstoppable)', enName: 'Unstoppable', slot: 'vitality', tier: 4, cost: 6400, isActive: true, sold: false },
      { name: 'リコシェ (Ricochet)', enName: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400, sold: false },
      { name: 'ベールウォーカー (Veil Walker)', enName: 'Veil Walker', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'フォルティチュード (Fortitude)', enName: 'Fortitude', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'ワープストーン (Warp Stone)', enName: 'Warp Stone', slot: 'weapon', tier: 3, cost: 3200, isActive: true, sold: false },
      { name: 'ノックダウン (Knockdown)', enName: 'Knockdown', slot: 'spirit', tier: 3, cost: 3200, isActive: true, sold: false },
    ],
    memo: '',
    date: '2026/12/12',
  };

  const lateEval = evaluateItemBuild(lateMatchWithLowTier);
  assert.ok(lateEval.lateGameReplacements.length >= 3);
  assert.equal(lateEval.lateGameReplacements[0].currentCost, 800);
  assert.equal(lateEval.lateGameReplacements[0].priority, 'high');

  const monsterSug = lateEval.lateGameReplacements.find((r) => r.currentItemName.includes('Monster Rounds'));
  assert.ok(monsterSug);
  // Already-owned items (Glass Cannon, Ricochet, Unstoppable) must not appear in replacements
  for (const r of lateEval.lateGameReplacements) {
    assert.ok(!r.replacements.some((rep) => rep.includes('Glass Cannon')));
    assert.ok(!r.replacements.some((rep) => rep.includes('Ricochet')));
    assert.ok(!r.replacements.some((rep) => rep.includes('Unstoppable')));
  }

  const prompt = buildCoachingPrompt(lateMatchWithLowTier, evaluateMatch(lateMatchWithLowTier), lateEval);
  assert.ok(prompt.includes('・終盤の入れ替え候補:'));
  assert.ok(prompt.includes('モンスターラウンド (Monster Rounds)'));

  const earlyMatch: MatchRecord = {
    ...lateMatchWithLowTier,
    id: 'early-1',
    durationSec: 14 * 60,
    duration: 14,
    souls: 12000,
    items: lateMatchWithLowTier.items.slice(0, 3),
  };
  const earlyEval = evaluateItemBuild(earlyMatch);
  assert.equal(earlyEval.lateGameReplacements.length, 0);

  // Verify every suggestion exposes sell-off tradeoff + per-option rationale, and Hollow Point (3200 T3) is NOT flagged as low-tier
  for (const r of lateEval.lateGameReplacements) {
    assert.ok(r.tradeoff.length > 10);
    assert.ok(r.replacementDetails.length >= 1);
    for (const opt of r.replacementDetails) {
      assert.ok(opt.rationale.length > 10);
      assert.ok([1600, 3200, 6400].includes(opt.cost));
      assert.ok(['weapon', 'vitality', 'spirit'].includes(opt.category));
    }
  }

  const spiritAndAmmoMatch: MatchRecord = {
    ...lateMatchWithLowTier,
    id: 'late-replace-2',
    items: [
      { name: '基礎拡張マガジン (Extended Magazine)', enName: 'Extended Magazine', slot: 'weapon', tier: 1, cost: 800, sold: false },
      { name: 'エクストラチャージ (Extra Charge)', enName: 'Extra Charge', slot: 'spirit', tier: 1, cost: 800, sold: false },
      { name: 'オープニングラウンド (Opening Rounds)', enName: 'Opening Rounds', slot: 'weapon', tier: 2, cost: 1600, sold: false },
      { name: 'ホロウポイント (Hollow Point)', enName: 'Hollow Point', slot: 'weapon', tier: 3, cost: 3200, sold: false },
    ],
  };
  const spiritAmmoEval = evaluateItemBuild(spiritAndAmmoMatch);
  const magSug = spiritAmmoEval.lateGameReplacements.find((r) => r.currentItemName.includes('Extended Magazine'));
  const chargeSug = spiritAmmoEval.lateGameReplacements.find((r) => r.currentItemName.includes('Extra Charge'));
  const openingSug = spiritAmmoEval.lateGameReplacements.find((r) => r.currentItemName.includes('Opening Rounds'));
  assert.ok(magSug?.tradeoff.includes('装弾数'));
  assert.ok(chargeSug?.tradeoff.includes('チャージ'));
  assert.ok(openingSug?.tradeoff.includes('弾速'));
  assert.equal(
    spiritAmmoEval.lateGameReplacements.some((r) => r.currentItemName.includes('Hollow Point')),
    false
  );
  assert.deepEqual(
    LATE_GAME_CATEGORY_PRINCIPLES.map((g) => g.category),
    ['weapon', 'vitality', 'spirit']
  );
});

test('computeRosterMatchContext computes team totals, lobby ranks, share pct, top enemy threat, and enriches coaching prompt', () => {
  const base: MatchRecord = {
    id: 'r1',
    matchId: '150131495',
    accountId: '101',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Win',
    durationSec: 1800,
    duration: 30,
    kills: 10,
    deaths: 3,
    assists: 8,
    souls: 35000,
    lastHits: 120,
    denies: 5,
    playerDamage: 30000,
    objectiveDamage: 9000,
    healing: 4000,
    items: [],
    memo: '',
    date: '2026/12/12',
  };

  const roster: MatchRecord[] = [
    base,
    { ...base, id: 'r2', accountId: '102', hero: 'ヘイズ (Haze)', result: 'Win', souls: 40000, playerDamage: 25000, objectiveDamage: 12000, kills: 12 },
    { ...base, id: 'r3', accountId: '103', hero: 'セブンス (Seven)', result: 'Loss', souls: 38000, playerDamage: 34000, objectiveDamage: 5000, kills: 9 },
    { ...base, id: 'r4', accountId: '104', hero: 'ダイナモ (Dynamo)', result: 'Loss', souls: 22000, playerDamage: 10000, objectiveDamage: 1500, kills: 2 },
  ];

  const ctx = computeRosterMatchContext(base, roster);
  assert.ok(ctx);
  assert.equal(ctx.totalPlayers, 4);
  assert.equal(ctx.winTeam.souls, 75000);
  assert.equal(ctx.lossTeam.souls, 60000);
  assert.equal(ctx.soulDiffFromWin, 15000);
  assert.equal(ctx.playerTeamSoulDiff, 15000);
  assert.equal(ctx.soulsRankAll, 3); // 40k, 38k, 35k
  assert.equal(ctx.soulsRankTeam, 2); // 40k, 35k
  assert.equal(ctx.playerDmgRankTeam, 1); // 30k vs 25k
  assert.equal(ctx.objDmgRankTeam, 2); // 12k vs 9k
  assert.equal(ctx.soulsSharePct, 47); // 35000 / 75000
  assert.equal(ctx.topEnemyThreat?.hero, 'セブンス (Seven)');

  const diag = evaluateMatch(base);
  const prompt = buildCoachingPrompt(base, diag, evaluateItemBuild(base, diag), ctx);
  assert.ok(prompt.includes('ロビー内順位/チーム比較: 全体4人中 ソウル3位'));
  assert.ok(prompt.includes('チーム間ソウル差 +15,000'));
  assert.ok(prompt.includes('敵筆頭: セブンス (Seven)'));
});

test('computeBuildTimeline sorts purchases chronologically, separates phases, and tracks milestones', () => {
  const match: MatchRecord = {
    id: 'tl1',
    matchId: '150131495',
    accountId: '101',
    orderIndex: 1,
    timestamp: 2000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Win',
    durationSec: 2200,
    duration: 36.6,
    kills: 8,
    deaths: 3,
    assists: 9,
    souls: 42000,
    lastHits: 160,
    denies: 8,
    playerDamage: 32000,
    objectiveDamage: 7500,
    healing: 9000,
    items: [
      { name: 'リコシェ (Ricochet)', slot: 'weapon', tier: 4, cost: 6400, buyTimeS: 1450, sold: false },
      { name: 'ベールウォーカー (Veil Walker)', slot: 'vitality', tier: 3, cost: 3200, buyTimeS: 840, sold: false },
      { name: 'モンスターラウンド (Monster Rounds)', slot: 'weapon', tier: 1, cost: 800, buyTimeS: 120, soldTimeS: 1380, sold: true, upgraded: false },
      { name: 'ヒールベイン (Healbane)', slot: 'vitality', tier: 2, cost: 1600, buyTimeS: 510, sold: false },
      { name: '基礎拡張マガジン (Extended Magazine)', slot: 'weapon', tier: 1, cost: 800, buyTimeS: 240, soldTimeS: 680, sold: true, upgraded: true },
    ],
    memo: '',
    date: '2026/12/12',
  };

  const tl = computeBuildTimeline(match);
  assert.equal(tl.hasTimestamps, true);
  assert.equal(tl.totalEvents, 5);
  assert.equal(tl.milestones.length, 3);
  assert.equal(tl.milestones[0].label, '初Tier2 (1,600)');
  assert.equal(tl.milestones[0].timeS, 510);
  assert.equal(tl.milestones[1].label, '初Tier3 (3,200)');
  assert.equal(tl.milestones[1].timeS, 840);
  assert.equal(tl.milestones[2].label, '初Tier4 (6,400)');
  assert.equal(tl.milestones[2].timeS, 1450);

  assert.equal(tl.phases.length, 3);
  assert.equal(tl.phases[0].phase, 'early');
  assert.deepEqual(
    tl.phases[0].items.map((i) => i.name),
    [
      'モンスターラウンド (Monster Rounds)',
      '基礎拡張マガジン (Extended Magazine)',
      'ヒールベイン (Healbane)',
    ]
  );
  assert.equal(tl.phases[0].items[0].status, 'sold');
  assert.equal(tl.phases[0].items[1].status, 'upgraded');
  assert.equal(tl.phases[0].items[2].status, 'active');
  assert.equal(tl.phases[1].phase, 'mid');
  assert.equal(tl.phases[2].phase, 'late');
});

test('analyzeEnemyTeamCounters detects enemy threats, marks alreadyOwned counters, and updates prompt', () => {
  const me: MatchRecord = {
    id: 'me',
    matchId: '150131495',
    accountId: '101',
    orderIndex: 1,
    timestamp: 2000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Win',
    durationSec: 2200,
    duration: 36.6,
    kills: 8,
    deaths: 4,
    assists: 9,
    souls: 38000,
    lastHits: 150,
    denies: 6,
    playerDamage: 29000,
    objectiveDamage: 6500,
    healing: 7000,
    items: [
      { name: 'ヒールベイン (Healbane)', enName: 'Healbane', slot: 'vitality', tier: 2, cost: 1600, sold: false },
      { name: 'リコシェ (Ricochet)', enName: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400, sold: false },
    ],
    memo: '',
    date: '2026/12/12',
  };

  const enemy1: MatchRecord = {
    ...me,
    id: 'en1',
    accountId: '201',
    hero: 'エイブラムス (Abrams)',
    result: 'Loss',
    souls: 42000,
    healing: 19500,
    items: [
      { name: 'ライフドレイン (Leech)', enName: 'Leech', slot: 'vitality', tier: 4, cost: 6400, sold: false },
      { name: 'ノックダウン (Knockdown)', enName: 'Knockdown', slot: 'spirit', tier: 3, cost: 3200, sold: false },
    ],
  };

  const enemy2: MatchRecord = {
    ...me,
    id: 'en2',
    accountId: '202',
    hero: 'ヘイズ (Haze)',
    result: 'Loss',
    souls: 44000,
    healing: 3000,
    items: [
      { name: 'グラスキャノン (Glass Cannon)', enName: 'Glass Cannon', slot: 'weapon', tier: 4, cost: 6400, sold: false },
      { name: 'フレンジー (Frenzy)', enName: 'Frenzy', slot: 'weapon', tier: 4, cost: 6400, sold: false },
    ],
  };

  const recs = analyzeEnemyTeamCounters(me, [me, enemy1, enemy2]);
  assert.ok(recs.length >= 2);

  const sustainRec = recs.find((r) => r.id === 'sustain');
  assert.ok(sustainRec);
  assert.equal(sustainRec.counters.find((c) => c.name.includes('Healbane'))?.alreadyOwned, true);
  assert.equal(sustainRec.counters.find((c) => c.name.includes('Decay'))?.alreadyOwned, false);

  const bulletRec = recs.find((r) => r.id === 'bullet_carry');
  assert.ok(bulletRec);
  assert.equal(bulletRec.severity, 'high');
  assert.equal(bulletRec.counters.some((c) => c.name.includes('Metal Skin') && !c.alreadyOwned), true);

  const diag = evaluateMatch(me);
  const prompt = buildCoachingPrompt(me, diag, evaluateItemBuild(me, diag), null, recs);
  assert.ok(prompt.includes('・敵ビルドに基づく推奨カウンター候補:'));
  assert.ok(prompt.includes('メタルスキン (Metal Skin)'));
});

test('computeMatchContributionAssessment separates teammate-gap losses, self-caused losses, carry wins, and carried wins', () => {
  const mkPlayer = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'p',
    matchId: '150131495',
    accountId: '1',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Loss',
    durationSec: 1800, // 30 min
    duration: 30,
    kills: 5,
    deaths: 5,
    assists: 5,
    souls: 30000,
    lastHits: 120,
    denies: 5,
    playerDamage: 20000,
    objectiveDamage: 4000,
    healing: 4000,
    items: [],
    memo: '',
    date: '2026/12/12',
    ...overrides,
  });

  // Scenario 1: Loss where player played great and allies fed heavily -> teammate_gap_loss
  const strongLoser = mkPlayer({
    id: 'l1',
    accountId: 'l1',
    kills: 8,
    deaths: 2,
    assists: 10,
    souls: 38000,
    lastHits: 165,
    denies: 12,
    playerDamage: 35000,
    objectiveDamage: 8500,
  });
  const weakAllyBase = {
    result: 'Loss' as const,
    kills: 2,
    deaths: 12,
    assists: 4,
    souls: 19000,
    playerDamage: 12000,
    objectiveDamage: 1000,
  };
  const strongEnemyBase = {
    result: 'Win' as const,
    kills: 10,
    deaths: 3,
    assists: 12,
    souls: 35000,
    playerDamage: 28000,
    objectiveDamage: 7000,
  };
  const rosterTeammateGap: MatchRecord[] = [
    strongLoser,
    mkPlayer({ ...weakAllyBase, id: 'l2', accountId: 'l2' }),
    mkPlayer({ ...weakAllyBase, id: 'l3', accountId: 'l3' }),
    mkPlayer({ ...weakAllyBase, id: 'l4', accountId: 'l4' }),
    mkPlayer({ ...weakAllyBase, id: 'l5', accountId: 'l5' }),
    mkPlayer({ ...weakAllyBase, id: 'l6', accountId: 'l6' }),
    mkPlayer({ ...strongEnemyBase, id: 'w1', accountId: 'w1' }),
    mkPlayer({ ...strongEnemyBase, id: 'w2', accountId: 'w2' }),
    mkPlayer({ ...strongEnemyBase, id: 'w3', accountId: 'w3' }),
    mkPlayer({ ...strongEnemyBase, id: 'w4', accountId: 'w4' }),
    mkPlayer({ ...strongEnemyBase, id: 'w5', accountId: 'w5' }),
    mkPlayer({ ...strongEnemyBase, id: 'w6', accountId: 'w6' }),
  ];

  const gapAssess = computeMatchContributionAssessment(strongLoser, rosterTeammateGap);
  assert.equal(gapAssess.hasRosterData, true);
  assert.equal(gapAssess.verdictCode, 'teammate_gap_loss');
  assert.ok(gapAssess.teammateFactorPct > gapAssess.selfImpactPct);
  assert.equal(gapAssess.strugglingAlliesCount, 5);

  // Scenario 2: Loss where player died 14 times on an otherwise decent losing team -> self_caused_loss
  const feederLoser = mkPlayer({
    id: 'fl1',
    accountId: 'fl1',
    kills: 1,
    deaths: 14,
    assists: 3,
    souls: 17000,
    lastHits: 60,
    denies: 1,
    playerDamage: 9000,
    objectiveDamage: 400,
  });
  const decentAlly = {
    result: 'Loss' as const,
    kills: 7,
    deaths: 4,
    assists: 9,
    souls: 33000,
    playerDamage: 26000,
    objectiveDamage: 5500,
  };
  const rosterSelfLoss = [
    feederLoser,
    mkPlayer({ ...decentAlly, id: 'fl2', accountId: 'fl2' }),
    mkPlayer({ ...decentAlly, id: 'fl3', accountId: 'fl3' }),
    mkPlayer({ ...decentAlly, id: 'fl4', accountId: 'fl4' }),
    mkPlayer({ ...decentAlly, id: 'fl5', accountId: 'fl5' }),
    mkPlayer({ ...decentAlly, id: 'fl6', accountId: 'fl6' }),
    ...rosterTeammateGap.slice(6),
  ];
  const selfAssess = computeMatchContributionAssessment(feederLoser, rosterSelfLoss);
  assert.equal(selfAssess.verdictCode, 'self_caused_loss');
  assert.ok(selfAssess.selfImpactPct > selfAssess.teammateFactorPct);

  // Scenario 3: MVP carry win vs carried win
  const mvpWinner = mkPlayer({
    id: 'mw1',
    accountId: 'mw1',
    result: 'Win',
    kills: 15,
    deaths: 1,
    assists: 14,
    souls: 43000,
    lastHits: 185,
    denies: 15,
    playerDamage: 42000,
    objectiveDamage: 14000,
  });
  const avgWinner = {
    result: 'Win' as const,
    kills: 5,
    deaths: 5,
    assists: 9,
    souls: 27000,
    playerDamage: 18000,
    objectiveDamage: 3000,
  };
  const rosterMvpWin = [
    mvpWinner,
    mkPlayer({ ...avgWinner, id: 'mw2', accountId: 'mw2' }),
    mkPlayer({ ...avgWinner, id: 'mw3', accountId: 'mw3' }),
    mkPlayer({ ...avgWinner, id: 'mw4', accountId: 'mw4' }),
    mkPlayer({ ...avgWinner, id: 'mw5', accountId: 'mw5' }),
    mkPlayer({ ...avgWinner, id: 'mw6', accountId: 'mw6' }),
    ...rosterTeammateGap.slice(1, 7).map((p, idx) => ({ ...p, result: 'Loss' as const, id: `el${idx}`, accountId: `el${idx}` })),
  ];
  const mvpAssess = computeMatchContributionAssessment(mvpWinner, rosterMvpWin);
  assert.equal(mvpAssess.verdictCode, 'mvp_carry_win');
  assert.ok(mvpAssess.selfImpactPct >= 58);

  const carriedWinner = mkPlayer({
    id: 'cw1',
    accountId: 'cw1',
    result: 'Win',
    kills: 1,
    deaths: 10,
    assists: 4,
    souls: 18000,
    lastHits: 60,
    denies: 1,
    playerDamage: 9000,
    objectiveDamage: 500,
  });
  const rosterCarriedWin = [
    carriedWinner,
    ...rosterMvpWin.slice(1, 6).map((p) => ({ ...p, kills: 12, deaths: 2, assists: 15, souls: 36000, playerDamage: 32000, objectiveDamage: 9000 })),
    ...rosterMvpWin.slice(6),
  ];
  const carriedAssess = computeMatchContributionAssessment(carriedWinner, rosterCarriedWin);
  assert.equal(carriedAssess.verdictCode, 'carried_win');
  assert.ok(carriedAssess.teammateFactorPct >= 55);

  // Scenario 4: Fallback mode without rosterRecords works cleanly
  const soloAssess = computeMatchContributionAssessment(strongLoser, null);
  assert.equal(soloAssess.hasRosterData, false);
  assert.equal(soloAssess.verdictCode, 'teammate_gap_loss');
  const prompt = buildCoachingPrompt(strongLoser, evaluateMatch(strongLoser), undefined, null, null, gapAssess);
  assert.ok(prompt.includes('・勝敗寄与度/味方運判定: 味方運厳しめ'));
});

test('evaluateMatch adapts role profile, benchmarks, and coaching tips per hero and live stats', () => {
  const base40Min: MatchRecord = {
    id: 'role-test',
    matchId: '150131495',
    accountId: '999',
    orderIndex: 1,
    timestamp: 2000,
    heroId: 7,
    hero: 'レイス (Wraith)',
    result: 'Loss',
    durationSec: 2400, // 40 min
    duration: 40,
    kills: 6,
    deaths: 6,
    assists: 9,
    souls: 41000,
    lastHits: 170,
    denies: 4,
    playerDamage: 29000,
    objectiveDamage: 4200, // Low for Wraith (avg ~11,009)
    healing: 1500,
    items: [],
    memo: '',
    date: '2026/12/12',
  };

  // Wraith is an objective_pusher with ~11,009 avg obj dmg -> 4,200 is flagged as C (プッシャー対物不足)
  const wraithDiag = evaluateMatch(base40Min);
  assert.equal(wraithDiag.heroRole.role, 'objective_pusher');
  assert.equal(wraithDiag.cards[3].level, 'C');
  assert.ok(wraithDiag.cards[3].grade.includes('プッシャー対物不足'));
  assert.ok(wraithDiag.cards.every((c) => typeof c.benchmarkNote === 'string' && c.benchmarkNote.length > 0));

  // Same 4,200 obj dmg & 29,000 dmg on Abrams (frontline_bruiser, avg ~5,727 obj, avg 7.8 deaths) -> A obj dmg, S/A survival
  const abramsDiag = evaluateMatch({
    ...base40Min,
    heroId: 6,
    hero: 'エイブラムス (Abrams)',
    deaths: 6,
  });
  assert.equal(abramsDiag.heroRole.role, 'frontline_bruiser');
  assert.equal(abramsDiag.cards[3].level, 'A');
  assert.equal(abramsDiag.cards[1].level, 'S'); // 1.50 dpm10 vs Abrams avg 1.95 -> S

  // Lady Geist (spirit_burst, avg 47,310 dmg = 1,183/m) with 29,000 dmg (725/m) -> flagged low combat dmg
  const geistDiag = evaluateMatch({
    ...base40Min,
    heroId: 4,
    hero: 'レディ・ガイスト (Lady Geist)',
    playerDamage: 29000,
    objectiveDamage: 6500,
  });
  assert.equal(geistDiag.heroRole.role, 'spirit_burst');
  assert.equal(geistDiag.cards[2].level, 'B'); // 725/m vs Lady Geist avg 1,183/m -> B

  // Custom live stats map overrides built-in benchmark and sets isLiveApi flag
  const customLiveStats = {
    7: {
      heroId: 7,
      matches: 50000,
      winRatePct: 52.4,
      avgKills: 7.1,
      avgDeaths: 6.4,
      avgAssists: 10.2,
      spmBenchmark: 1200,
      dpm10Benchmark: 1.6,
      heroDmgPerMinBenchmark: 900,
      objDmgPerMinBenchmark: 300,
      lhPerMinBenchmark: 5.0,
      deniesPer10Benchmark: 1.2,
      kaPer10Benchmark: 4.3,
      isLiveApi: true,
    },
  };
  const liveWraithDiag = evaluateMatch(base40Min, customLiveStats);
  assert.equal(liveWraithDiag.heroBenchmark.isLiveApi, true);
  assert.equal(liveWraithDiag.heroBenchmark.spmBenchmark, 1200);
  const prompt = buildCoachingPrompt(base40Min, liveWraithDiag);
  assert.ok(prompt.includes('想定ロール: スプリットプッシャー (Split Pusher)'));
  assert.ok(prompt.includes('Deadlock API統計'));
});

test('evaluateItemBuild computes objective buildCorrectnessPct and integrates hero API item stats without raw tier survivorship bias', () => {
  const heroItemSnapshot: HeroItemStatsSnapshot = {
    heroId: 1, // Infernus (gun_carry)
    totalHeroMatches: 10000,
    tierAvgWinRatePct: { 1: 47.0, 2: 48.0, 3: 49.5, 4: 56.5 },
    fetchedAt: Date.now(),
    byItemId: {
      101: { itemId: 101, matches: 4200, wins: 2562, losses: 1638, winRatePct: 61.0, pickRatePct: 42.0, avgBuyTimeS: 1450, soldRatePct: 2 },
      102: { itemId: 102, matches: 2600, wins: 1365, losses: 1235, winRatePct: 52.5, pickRatePct: 26.0, avgBuyTimeS: 860, soldRatePct: 5 },
      103: { itemId: 103, matches: 2100, wins: 1029, losses: 1071, winRatePct: 49.0, pickRatePct: 21.0, avgBuyTimeS: 920, soldRatePct: 8 },
      104: { itemId: 104, matches: 120, wins: 45, losses: 75, winRatePct: 37.5, pickRatePct: 1.2, avgBuyTimeS: 1650, soldRatePct: 15 },
    },
  };

  const goodCarryMatch: MatchRecord = {
    id: 'good-infernus',
    matchId: '150131495',
    accountId: '1',
    orderIndex: 1,
    timestamp: 3000,
    heroId: 1,
    hero: 'インフェルナス (Infernus)',
    result: 'Win',
    durationSec: 2160, // 36 min
    duration: 36,
    kills: 11,
    deaths: 3,
    assists: 9,
    souls: 36000,
    lastHits: 165,
    denies: 8,
    playerDamage: 36000,
    objectiveDamage: 8500,
    healing: 9500,
    items: [
      { id: 101, name: 'リコシェ (Ricochet)', enName: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400, buyTimeS: 1400, sold: false },
      { id: 102, name: 'トキシックバレット (Toxic Bullets)', enName: 'Toxic Bullets', slot: 'weapon', tier: 3, cost: 3200, buyTimeS: 850, sold: false },
      { id: 103, name: 'デバフリムーバー (Debuff Remover)', enName: 'Debuff Remover', slot: 'vitality', tier: 3, cost: 3200, buyTimeS: 940, isActive: true, sold: false },
      { name: 'ワープストーン (Warp Stone)', enName: 'Warp Stone', slot: 'vitality', tier: 3, cost: 3200, buyTimeS: 1150, isActive: true, sold: false },
      { name: 'ライフドレイン (Leech)', enName: 'Leech', slot: 'vitality', tier: 4, cost: 6400, buyTimeS: 1850, sold: false },
      { name: 'スピリットオーバーフロー (Spiritual Overflow)', enName: 'Spiritual Overflow', slot: 'weapon', tier: 4, cost: 6400, buyTimeS: 1980, sold: false },
      { name: 'ヒールベイン (Healbane)', enName: 'Healbane', slot: 'vitality', tier: 2, cost: 1600, buyTimeS: 540, sold: false },
    ],
    memo: '',
    date: '2026/12/12',
  };

  const goodEval = evaluateItemBuild(goodCarryMatch, evaluateMatch(goodCarryMatch), null, heroItemSnapshot);
  assert.equal(goodEval.usedHeroItemApiStats, true);
  assert.ok(goodEval.buildCorrectnessPct >= 82, `expected >= 82, got ${goodEval.buildCorrectnessPct}`);
  assert.equal(goodEval.buildVerdictTone, 'vitality');
  assert.equal(goodEval.objectivePillars.length, 4);
  const ricochetStat = goodEval.equippedItemStats.find((s) => s.name.includes('Ricochet'));
  assert.equal(ricochetStat?.verdict, 'optimal');
  assert.equal(ricochetStat?.wrDeltaVsTierPct, 4.5);

  // Off-role, low-stat, high-death, high-sell build scores clearly poorly
  const flawedCarryMatch: MatchRecord = {
    ...goodCarryMatch,
    id: 'bad-infernus',
    result: 'Loss',
    deaths: 11,
    souls: 38000,
    items: [
      { id: 104, name: '謎のオフメタ枠 (Off Meta Item)', slot: 'spirit', tier: 4, cost: 6400, buyTimeS: 1800, sold: false },
      { id: 104, name: '低勝率スピリット (Echo Shard)', slot: 'spirit', tier: 3, cost: 3200, buyTimeS: 1600, sold: false },
      { name: 'モンスターラウンド (Monster Rounds)', slot: 'weapon', tier: 1, cost: 800, buyTimeS: 150, sold: false },
      { name: 'Sell 1', slot: 'weapon', tier: 2, cost: 1600, sold: true, upgraded: false },
      { name: 'Sell 2', slot: 'spirit', tier: 2, cost: 1600, sold: true, upgraded: false },
      { name: 'Sell 3', slot: 'vitality', tier: 2, cost: 1600, sold: true, upgraded: false },
    ],
  };

  const badEval = evaluateItemBuild(flawedCarryMatch, evaluateMatch(flawedCarryMatch), null, heroItemSnapshot);
  assert.ok(badEval.buildCorrectnessPct < 54, `expected < 54, got ${badEval.buildCorrectnessPct}`);
  assert.equal(badEval.buildVerdictTone, 'danger');
  assert.ok(badEval.equippedItemStats.some((s) => s.verdict === 'questionable'));

  const prompt = buildCoachingPrompt(goodCarryMatch, evaluateMatch(goodCarryMatch), goodEval);
  assert.ok(prompt.includes(`ビルド適正度 ${goodEval.buildCorrectnessPct}%`));
});

test('analyzeEnemyTeamCounters avoids hero-only false positives and adapts Weapon/Spirit/Vitality counters to player role', () => {
  const mkPlayer = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'p',
    matchId: '150131495',
    accountId: '1',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 1,
    hero: 'インフェルナス (Infernus)',
    result: 'Win',
    durationSec: 2100, // 35 min
    duration: 35,
    kills: 8,
    deaths: 4,
    assists: 9,
    souls: 35000,
    lastHits: 150,
    denies: 5,
    playerDamage: 30000,
    objectiveDamage: 7000,
    healing: 5000,
    items: [],
    memo: '',
    date: '2026/12/12',
    ...overrides,
  });

  // Weak feeding Haze (0 bullet carry items, low damage, 20k souls) should NOT falsely trigger bullet_carry
  const weakFeedingHaze = mkPlayer({
    id: 'weak-haze',
    accountId: '99',
    heroId: 13,
    hero: 'ヘイズ (Haze)',
    result: 'Loss',
    kills: 1,
    deaths: 10,
    assists: 2,
    souls: 20000,
    playerDamage: 11000,
    healing: 1500,
    items: [{ name: 'Sprint Boots', slot: 'vitality', tier: 1, cost: 800, sold: false }],
  });

  const fedLadyGeist = mkPlayer({
    id: 'fed-geist',
    accountId: '98',
    heroId: 4,
    hero: 'レディ・ガイスト (Lady Geist)',
    result: 'Loss',
    kills: 11,
    deaths: 4,
    assists: 10,
    souls: 42000,
    playerDamage: 43000,
    healing: 19000,
    items: [
      { name: 'Boundless Spirit', slot: 'spirit', tier: 4, cost: 6400, sold: false },
      { name: 'Escalating Exposure', slot: 'spirit', tier: 4, cost: 6400, sold: false },
      { name: 'Leech', slot: 'vitality', tier: 4, cost: 6400, sold: false },
    ],
  });

  const fedHaze = mkPlayer({
    id: 'fed-haze',
    accountId: '97',
    heroId: 13,
    hero: 'ヘイズ (Haze)',
    result: 'Loss',
    kills: 12,
    deaths: 3,
    assists: 7,
    souls: 43000,
    playerDamage: 39000,
    healing: 3000,
    items: [
      { name: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400, sold: false },
      { name: 'Glass Cannon', slot: 'weapon', tier: 4, cost: 6400, sold: false },
    ],
  });

  // Infernus (gun_carry) vs weak Haze only -> bullet_carry is NOT falsely triggered
  const gunMe = mkPlayer({
    id: 'gun-me',
    heroId: 1,
    hero: 'インフェルナス (Infernus)',
    items: [{ name: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400, sold: false }],
  });
  const noFalsePositive = analyzeEnemyTeamCounters(gunMe, [gunMe, weakFeedingHaze]);
  assert.equal(noFalsePositive.some((r) => r.id === 'bullet_carry'), false);

  // Infernus (gun_carry) vs fed Geist + fed Haze gets Weapon-slot counters (Toxic Bullets, Silencer, Capacitor)
  const gunCounters = analyzeEnemyTeamCounters(gunMe, [gunMe, fedLadyGeist, fedHaze]);
  const gunSustain = gunCounters.find((r) => r.id === 'sustain');
  const gunSpirit = gunCounters.find((r) => r.id === 'spirit_burst');
  const gunBullet = gunCounters.find((r) => r.id === 'bullet_carry');
  assert.ok(gunSustain?.counters.some((c) => c.category === 'weapon' && c.name.includes('Toxic Bullets')));
  assert.ok(gunSpirit?.counters.some((c) => c.category === 'weapon' && c.name.includes('Silencer')));
  assert.ok(gunBullet?.counters.some((c) => c.category === 'weapon' && c.name.includes('Capacitor')));

  // Lady Geist (spirit_burst) against the exact same threats gets Spirit-tailored counters (Decay, Disarming Hex, Silence Wave)
  const spiritMe = mkPlayer({
    id: 'spirit-me',
    heroId: 4,
    hero: 'レディ・ガイスト (Lady Geist)',
    items: [{ name: 'Boundless Spirit', slot: 'spirit', tier: 4, cost: 6400, sold: false }],
  });
  const spiritCounters = analyzeEnemyTeamCounters(spiritMe, [spiritMe, fedLadyGeist, fedHaze]);
  const spiritSustain = spiritCounters.find((r) => r.id === 'sustain');
  const spiritBullet = spiritCounters.find((r) => r.id === 'bullet_carry');
  assert.ok(spiritSustain?.counters.some((c) => c.category === 'spirit' && c.name.includes('Decay')));
  assert.ok(spiritBullet?.counters.some((c) => c.category === 'spirit' && c.name.includes('Disarming Hex')));
});

test('evaluateMatch and computeMatchContributionAssessment strictly grade feeding players even on a winning team', () => {
  const mkPlayer = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'fp',
    matchId: '150131495',
    accountId: '1',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 27,
    hero: 'ヤマト (Yamato)',
    result: 'Win',
    durationSec: 26 * 60, // 26 min
    duration: 26,
    kills: 5,
    deaths: 2,
    assists: 14,
    souls: 27000,
    lastHits: 120,
    denies: 4,
    playerDamage: 24000,
    objectiveDamage: 6500,
    healing: 4000,
    items: [],
    memo: '',
    date: '2026/12/15',
    ...overrides,
  });

  // Yamato-like feeder on a winning team: 9/10/24 in 26 min (3.85 deaths/10m, 48% of team deaths!)
  const assistInflatedFeederWin = mkPlayer({
    id: 'yamato-feeder',
    accountId: '1779153910',
    heroId: 27,
    hero: 'ヤマト (Yamato)',
    kills: 9,
    deaths: 10,
    assists: 24,
    souls: 23798,
    lastHits: 110,
    denies: 2,
    playerDamage: 22502,
    objectiveDamage: 5858,
  });

  const diag = evaluateMatch(assistInflatedFeederWin);
  assert.equal(diag.cards[1].level, 'D'); // 3.85 dpm10 -> D (深刻なフィード傾向)
  assert.equal(diag.cards[5].level, 'D'); // KDA inflated by winning team assists must NOT get S/A when dying 3.85/10m
  assert.equal(diag.coachingSummary.headline.includes('ナイスゲーム'), false);
  assert.ok(diag.coachingSummary.headline.includes('赤信号'));

  const carryAlly = {
    result: 'Win' as const,
    kills: 12,
    deaths: 2,
    assists: 18,
    souls: 28000,
    playerDamage: 26000,
    objectiveDamage: 8000,
  };
  const enemy = {
    result: 'Loss' as const,
    kills: 4,
    deaths: 10,
    assists: 6,
    souls: 21000,
    playerDamage: 18000,
    objectiveDamage: 2000,
  };
  const roster = [
    assistInflatedFeederWin,
    mkPlayer({ ...carryAlly, id: 'a1', accountId: 'a1', heroId: 16, hero: 'キャリコ (Calico)', deaths: 3 }),
    mkPlayer({ ...carryAlly, id: 'a2', accountId: 'a2', heroId: 76, hero: 'グレイブス (Graves)', deaths: 3 }),
    mkPlayer({ ...carryAlly, id: 'a3', accountId: 'a3', heroId: 67, hero: 'ペイジ (Paige)', deaths: 1 }),
    mkPlayer({ ...carryAlly, id: 'a4', accountId: 'a4', heroId: 6, hero: 'エイブラムス (Abrams)', deaths: 4 }),
    mkPlayer({ ...carryAlly, id: 'a5', accountId: 'a5', heroId: 2, hero: 'セブン (Seven)', deaths: 0 }),
    ...Array.from({ length: 6 }, (_, i) => mkPlayer({ ...enemy, id: `e${i}`, accountId: `e${i}` })),
  ];

  const contrib = computeMatchContributionAssessment(assistInflatedFeederWin, roster, diag);
  assert.equal(contrib.verdictCode, 'carried_win');
  assert.equal(contrib.verdictBadgeTone, 'danger');
  assert.ok(contrib.personalScore <= 52, `expected personalScore <= 52, got ${contrib.personalScore}`);
  assert.ok(contrib.selfImpactPct <= 32, `expected selfImpactPct <= 32, got ${contrib.selfImpactPct}`);
  assert.ok(contrib.verdictLabel.includes('デス過多'));

  // Solo mode without roster should also catch heavy feed on Win
  const soloFeedContrib = computeMatchContributionAssessment(assistInflatedFeederWin, null, diag);
  assert.equal(soloFeedContrib.verdictCode, 'carried_win');
  assert.equal(soloFeedContrib.verdictBadgeTone, 'danger');
});

test('computeTeamCompositionAnalysis computes early/mid/late percentage shifts and structural role strengths/weaknesses', () => {
  const mkHero = (
    id: string,
    heroId: number,
    hero: string,
    result: 'Win' | 'Loss'
  ): MatchRecord => ({
    id,
    matchId: '9990001',
    accountId: id,
    orderIndex: 1,
    timestamp: 1000,
    heroId,
    hero,
    result,
    durationSec: 2000,
    duration: 33,
    kills: 5,
    deaths: 5,
    assists: 8,
    souls: 30000,
    lastHits: 120,
    denies: 5,
    playerDamage: 20000,
    objectiveDamage: 5000,
    healing: 3000,
    items: [],
    memo: '',
    date: '2026/12/15',
  });

  // Late-scaling balanced Win team (frontline + 3 gun carries + 2 objective pushers/frontline) vs Early pick/support Loss team (no frontline, 0 carries)
  const scalingWinRoster: MatchRecord[] = [
    mkHero('w1', 1, 'インフェルナス (Infernus)', 'Win'), // gun_carry
    mkHero('w2', 52, 'ミラージュ (Mirage)', 'Win'), // gun_carry
    mkHero('w3', 65, 'ヴェナトール (Venator)', 'Win'), // gun_carry
    mkHero('w4', 6, 'エイブラムス (Abrams)', 'Win'), // frontline_bruiser
    mkHero('w5', 2, 'セブン (Seven)', 'Win'), // objective_pusher
    mkHero('w6', 7, 'レイス (Wraith)', 'Win'), // objective_pusher
    mkHero('l1', 16, 'キャリコ (Calico)', 'Loss'), // assassin_pick
    mkHero('l2', 13, 'ヘイズ (Haze)', 'Loss'), // assassin_pick
    mkHero('l3', 14, 'ホリデイ (Holliday)', 'Loss'), // assassin_pick
    mkHero('l4', 15, 'ビーバップ (Bebop)', 'Loss'), // assassin_pick
    mkHero('l5', 11, 'ダイナモ (Dynamo)', 'Loss'), // support_initiator
    mkHero('l6', 12, 'ケルビン (Kelvin)', 'Loss'), // support_initiator
  ];

  const analysis = computeTeamCompositionAnalysis(scalingWinRoster[0], scalingWinRoster);
  assert.ok(analysis);
  assert.equal(analysis.phases.length, 3);
  for (const p of analysis.phases) {
    assert.equal(p.winTeamPct + p.lossTeamPct, 100);
    assert.ok(p.winTeamPct >= 26 && p.winTeamPct <= 74);
  }

  const early = analysis.phases[0];
  const late = analysis.phases[2];
  assert.equal(early.phaseKey, 'early');
  assert.equal(late.phaseKey, 'late');
  // Early pick/support roster holds early edge, while late scaling+frontline roster flips strongly late
  assert.ok(early.lossTeamPct > early.winTeamPct, `expected early lossTeamPct > winTeamPct, got ${early.lossTeamPct} vs ${early.winTeamPct}`);
  assert.ok(late.winTeamPct > late.lossTeamPct, `expected late winTeamPct > lossTeamPct, got ${late.winTeamPct} vs ${late.lossTeamPct}`);
  assert.ok(analysis.overallHeadline.includes('時間帯で優劣が反転'));
  assert.ok(analysis.lossTeamProfile.weaknesses.some((w) => w.includes('フロントライナー不在')));
  assert.ok(analysis.winTeamProfile.balanceScore > analysis.lossTeamProfile.balanceScore);
});

test('isLikelySteamIdInput and rankSteamSearchCandidates separate player names from IDs and prioritize exact matches', () => {
  assert.equal(isLikelySteamIdInput('159710195'), true);
  assert.equal(isLikelySteamIdInput('76561198120000000'), true);
  assert.equal(isLikelySteamIdInput('https://steamcommunity.com/profiles/76561198120000000'), true);
  assert.equal(isLikelySteamIdInput('https://steamcommunity.com/id/myname'), true);
  assert.equal(isLikelySteamIdInput('[U:1:1227875613]'), true);
  assert.equal(isLikelySteamIdInput('Yohjii'), false);
  assert.equal(isLikelySteamIdInput('佐藤ジェネシス'), false);
  assert.equal(isLikelySteamIdInput('1234player'), false);

  const ranked = rankSteamSearchCandidates(
    [
      {
        accountId: '1525019009',
        personaName: 'harcho',
        avatarUrl: '',
        profileUrl: '',
        countryCode: 'CA',
        matchesPlayedLast30d: 122,
      },
      {
        accountId: '327197602',
        personaName: 'HaraCho',
        avatarUrl: '',
        profileUrl: '',
        countryCode: null,
        matchesPlayedLast30d: 10,
      },
      {
        accountId: '327197602',
        personaName: 'HaraCho',
        avatarUrl: '',
        profileUrl: '',
        countryCode: null,
        matchesPlayedLast30d: 5,
      },
      {
        accountId: '999999999',
        personaName: 'HaraChoPro',
        avatarUrl: '',
        profileUrl: '',
        countryCode: 'JP',
        matchesPlayedLast30d: 40,
      },
    ],
    'HaraCho'
  );

  assert.equal(ranked.length, 3);
  assert.equal(ranked[0].accountId, '327197602'); // exact match comes first even with fewer matches
  assert.equal(ranked[0].matchesPlayedLast30d, 10); // keeps higher match count on dedupe
  assert.equal(ranked[1].accountId, '999999999'); // prefix match next
  assert.equal(ranked[2].accountId, '1525019009'); // fuzzy/non-exact match last
});

test('computeMatchTimelineComparison and computeLaneMatchupComparison track comebacks and 9-12m lane matchups', () => {
  const mkSnapPlayer = (
    id: string,
    result: 'Win' | 'Loss',
    assignedLane: number,
    snaps: { ts: number; nw: number; lh: number; dn: number; k: number; d: number }[],
    finalSouls: number
  ): MatchRecord => ({
    id,
    matchId: '150131495',
    accountId: id,
    assignedLane,
    timelineSnapshots: snaps.map((s) => ({
      timeStampS: s.ts,
      netWorth: s.nw,
      kills: s.k,
      deaths: s.d,
      assists: 2,
      creepKills: s.lh,
      denies: s.dn,
      playerDamage: s.nw * 0.6,
      bossDamage: 1200,
    })),
    orderIndex: 1,
    timestamp: 1000,
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result,
    durationSec: 1800,
    duration: 30,
    kills: snaps[snaps.length - 1].k,
    deaths: snaps[snaps.length - 1].d,
    assists: 5,
    souls: finalSouls,
    lastHits: snaps[snaps.length - 1].lh,
    denies: snaps[snaps.length - 1].dn,
    playerDamage: 22000,
    objectiveDamage: 5000,
    healing: 3000,
    items: [],
    memo: '',
    date: '2026/12/16',
  });

  // Win team was behind at 360s/540s/720s, then came back to win
  const winPlayer = mkSnapPlayer(
    'w1',
    'Win',
    4,
    [
      { ts: 360, nw: 4200, lh: 22, dn: 2, k: 0, d: 1 },
      { ts: 720, nw: 11200, lh: 55, dn: 6, k: 2, d: 1 },
      { ts: 1440, nw: 27000, lh: 120, dn: 10, k: 7, d: 2 },
    ],
    34000
  );
  const winPartner = mkSnapPlayer(
    'w2',
    'Win',
    4,
    [
      { ts: 360, nw: 4000, lh: 18, dn: 1, k: 1, d: 1 },
      { ts: 720, nw: 10600, lh: 45, dn: 4, k: 2, d: 2 },
      { ts: 1440, nw: 25000, lh: 95, dn: 6, k: 6, d: 2 },
    ],
    32000
  );
  const lossLaneOpp1 = mkSnapPlayer(
    'l1',
    'Loss',
    4,
    [
      { ts: 360, nw: 6200, lh: 34, dn: 5, k: 2, d: 0 },
      { ts: 720, nw: 9200, lh: 40, dn: 2, k: 1, d: 3 },
      { ts: 1440, nw: 19000, lh: 80, dn: 3, k: 3, d: 6 },
    ],
    22000
  );
  const lossLaneOpp2 = mkSnapPlayer(
    'l2',
    'Loss',
    4,
    [
      { ts: 360, nw: 6000, lh: 30, dn: 4, k: 1, d: 0 },
      { ts: 720, nw: 9000, lh: 38, dn: 2, k: 1, d: 2 },
      { ts: 1440, nw: 18000, lh: 72, dn: 2, k: 2, d: 6 },
    ],
    21000
  );

  const roster = [winPlayer, winPartner, lossLaneOpp1, lossLaneOpp2];
  const tl = computeMatchTimelineComparison(winPlayer, roster);
  assert.ok(tl);
  assert.equal(tl.points.length, 4); // 360, 720, 1440, final 1800
  assert.ok(tl.maxLossLeadSouls >= 3500);
  assert.ok(tl.maxWinLeadSouls >= 20000);
  assert.ok(tl.comebackSummary.includes('逆転'));

  const lane = computeLaneMatchupComparison(winPlayer, roster);
  assert.ok(lane);
  assert.equal(lane.laneId, 4);
  assert.equal(lane.snapshotMinuteLabel, '12分時点');
  assert.equal(lane.verdict, 'win');
  assert.equal(lane.allySouls10m, 21800);
  assert.equal(lane.enemySouls10m, 18200);
  assert.equal(lane.soulDiff10m, 3600);
});

test('getHeroAllRoles covers gun carries and multi-role heroes across all playable heroes', () => {
  const gunCarries = BUILTIN_HEROES.filter((h) => getHeroAllRoles(h.id).includes('gun_carry')).map((h) => h.en);
  for (const expectedCarry of ['Infernus', 'Haze', 'Wraith', 'Vindicta', 'Vyper', 'Mirage', 'Venator', 'Silver', 'Drifter', 'Warden', 'Rat King']) {
    assert.ok(gunCarries.includes(expectedCarry), `expected ${expectedCarry} in gun_carry filter`);
  }
  assert.ok(gunCarries.length >= 15, `expected broad gun_carry roster, got ${gunCarries.length}`);
  assert.equal(getHeroRoleProfile(88, 'バーバ (Baba)').role, 'spirit_burst');
  assert.equal(getHeroRoleProfile(7, 'レイス (Wraith)').role, 'objective_pusher');
  assert.ok(getHeroRoleProfile(7, 'レイス (Wraith)').secondaryRoles?.includes('gun_carry'));
});

test('itemGuide helpers sanitize inline SVGs, format stats, and synthesize practical commentary', () => {
  const cleaned = sanitizeDeadlockRichText(
    '次のパリィが<span class="highlight">ダメージを防ぎ</span><svg width="128" height="128"><path d="M0 0"/></svg><span class="inline-attribute-label Heal">回復</span>する'
  );
  assert.equal(cleaned, '次のパリィが ダメージを防ぎ 回復 する');

  const stat1 = formatItemPropertyValue('BaseAttackDamagePercent', {
    value: '8',
    prefix: '{s:sign}',
    label: '武器ダメージ',
    postfix: '%',
  });
  assert.deepEqual(stat1, { key: 'BaseAttackDamagePercent', label: '武器ダメージ', valueText: '+8%', iconUrl: undefined });

  const stat2 = formatItemPropertyValue('ChainRadius', {
    value: '10m',
    label: '連鎖範囲',
    postfix: 'm',
  });
  assert.equal(stat2?.valueText, '10m');
  assert.equal(formatItemPropertyValue('AbilityCooldownBetweenCharge', { value: '-1.0', label: 'チャージディレイ' }), null);

  const curated = deriveItemGuideMeta({
    enName: 'Healbane',
    className: 'upgrade_healbane',
    slot: 'vitality',
    tier: 2,
    cost: 1600,
    isActive: false,
    innateStats: [{ key: 'BonusHealth', label: 'ボーナスHP', valueText: '+75' }],
    effectSections: [{ kind: 'passive', text: '回復効果-40%', stats: [] }],
  });
  assert.ok(curated.purposeTags.includes('回復阻害'));
  assert.ok(curated.commentary.includes('1,600ソウル'));

  const extraSpirit = deriveItemGuideMeta({
    enName: 'Extra Spirit',
    className: 'upgrade_improved_spirit',
    slot: 'spirit',
    tier: 1,
    cost: 800,
    isActive: false,
    innateStats: [{ key: 'TechPower', label: 'スピリットパワー', valueText: '+10' }],
    effectSections: [],
  });
  assert.ok(extraSpirit.buyTiming.includes('8分'));
  assert.ok(extraSpirit.commentary.includes('800ソウル'));

  const decayGuide = deriveItemGuideMeta({
    enName: 'Decay',
    className: 'upgrade_rupture',
    slot: 'spirit',
    tier: 3,
    cost: 3200,
    isActive: true,
    innateStats: [],
    effectSections: [],
  });
  assert.ok(decayGuide.purposeTags.includes('回復阻害'));

  const synth = deriveItemGuideMeta({
    className: 'upgrade_custom_new_test',
    slot: 'spirit',
    tier: 3,
    cost: 3200,
    isActive: true,
    innateStats: [{ key: 'TechPower', label: 'スピリットパワー', valueText: '+18' }],
    effectSections: [{ kind: 'active', text: '敵を1.5秒スタンさせて追加スピリットダメージを与える', stats: [] }],
  });
  assert.ok(synth.purposeTags.includes('アクティブ'));
  assert.ok(synth.purposeTags.includes('CC・妨害'));
  assert.ok(synth.commentary.length > 20);
});

test('SPIKE_4800_PRESETS maintain exact 4800 / 9600 soul totals per category with no duplicate items', () => {
  assert.deepEqual(
    SPIKE_4800_CATEGORY_BONUSES.map((b) => b.slot),
    ['weapon', 'vitality', 'spirit']
  );
  assert.ok(SPIKE_4800_PRESETS.length >= 14);

  for (const preset of SPIKE_4800_PRESETS) {
    assert.ok(
      preset.totalSouls === 4800 || preset.totalSouls === 9600,
      `${preset.id}: unexpected totalSouls ${preset.totalSouls}`
    );

    const sumAll = preset.items.reduce((acc, it) => acc + it.cost, 0);
    assert.equal(sumAll, preset.totalSouls, `${preset.id}: item cost sum ${sumAll} !== ${preset.totalSouls}`);

    const seenNames = new Set<string>();
    const bySlot: Record<string, number> = {};
    for (const item of preset.items) {
      const key = item.enName.trim().toLowerCase();
      assert.equal(seenNames.has(key), false, `${preset.id}: duplicate item ${item.enName}`);
      seenNames.add(key);
      bySlot[item.slot] = (bySlot[item.slot] || 0) + item.cost;
    }

    if (preset.category === 'hybrid') {
      assert.equal(preset.totalSouls, 9600);
      const slots = Object.keys(bySlot);
      assert.equal(slots.length, 2, `${preset.id}: hybrid must span 2 categories`);
      for (const s of slots) {
        assert.equal(bySlot[s], 4800, `${preset.id}: hybrid slot ${s} sums to ${bySlot[s]} instead of 4800`);
      }
    } else {
      assert.equal(preset.totalSouls, 4800);
      assert.deepEqual(Object.keys(bySlot), [preset.category]);
      assert.equal(bySlot[preset.category], 4800);
    }
  }
});

test('deriveItemGuideMeta classifies adoptionTier and provides current-patch high/low adoption reasons', () => {
  const highCurated = deriveItemGuideMeta({
    enName: 'Extra Spirit',
    className: 'upgrade_improved_spirit',
    slot: 'spirit',
    tier: 1,
    cost: 800,
    isActive: false,
    innateStats: [],
    effectSections: [],
    pickRatePct: 48.3,
    globalWinRatePct: 50.1,
    soldRatePct: 42,
    upgradesIntoCount: 1,
  });
  assert.equal(highCurated.adoptionTier, 'high');
  assert.ok(highCurated.adoptionReason.includes('高採用'));
  assert.ok(highCurated.adoptionReason.includes('48%'));

  const lowCurated = deriveItemGuideMeta({
    enName: 'Silence Wave',
    className: 'upgrade_silence_wave',
    slot: 'spirit',
    tier: 3,
    cost: 3200,
    isActive: true,
    innateStats: [],
    effectSections: [],
    pickRatePct: 0.6,
    globalWinRatePct: 45.0,
    soldRatePct: 3,
  });
  assert.equal(lowCurated.adoptionTier, 'low');
  assert.ok(lowCurated.adoptionReason.includes('低採用'));
  assert.ok(lowCurated.adoptionReason.includes('0.6%'));

  const sleeperFallback = deriveItemGuideMeta({
    enName: 'Experimental Sleeper Item',
    className: 'upgrade_experimental_sleeper',
    slot: 'vitality',
    tier: 4,
    cost: 6400,
    isActive: true,
    innateStats: [],
    effectSections: [],
    pickRatePct: 2.0,
    globalWinRatePct: 56.5,
    soldRatePct: 2,
  });
  assert.equal(sleeperFallback.adoptionTier, 'low');
  assert.ok(sleeperFallback.adoptionReason.includes('低採用・高勝率穴場'));
  assert.ok(sleeperFallback.adoptionReason.includes('2%'));
  assert.ok(sleeperFallback.adoptionReason.includes('56.5%'));

  const brawlItem = deriveItemGuideMeta({
    enName: 'Brawl Mod',
    className: 'upgrade_brawl_mod',
    slot: 'weapon',
    tier: 5,
    cost: 9999,
    isActive: false,
    innateStats: [],
    effectSections: [],
    pickRatePct: null,
  });
  assert.equal(brawlItem.adoptionTier, 'brawl');
  assert.ok(brawlItem.adoptionReason.includes('Street Brawl専用'));
});

test('evaluateMatch and computeLaneMatchupComparison isolate early laning up to first Guardian fall from neutrals and partner deaths', () => {
  const lash: MatchRecord = {
    id: 'lash-lane-test',
    matchId: '155768205',
    accountId: '159710195',
    assignedLane: 1,
    firstGuardianFallSec: 743,
    timelineSnapshots: [
      {
        timeStampS: 720,
        netWorth: 6244,
        kills: 0,
        deaths: 0,
        assists: 0,
        creepKills: 15,
        denies: 7,
        playerDamage: 2461,
        bossDamage: 0,
        neutralKills: 0,
        goldLaneCreep: 2445,
        goldLaneCreepOrbs: 2056,
        goldNeutralCreep: 0,
        goldNeutralCreepOrbs: 0,
        goldPlayer: 7,
        goldDenied: 248,
      },
    ],
    orderIndex: 1,
    timestamp: 1000,
    heroId: 31,
    hero: 'ラッシュ (Lash)',
    result: 'Loss',
    durationSec: 2205,
    duration: 36.75,
    kills: 1,
    deaths: 2,
    assists: 9,
    souls: 33960,
    lastHits: 87,
    denies: 7,
    playerDamage: 15969,
    objectiveDamage: 211,
    healing: 4000,
    items: [],
    memo: '',
    date: '2026/12/17',
  };

  const partnerBilly: MatchRecord = {
    ...lash,
    id: 'billy-lane-test',
    accountId: '1794443732',
    heroId: 72,
    hero: 'ビリー (Billy)',
    kills: 1,
    deaths: 8,
    assists: 7,
    souls: 39145,
    lastHits: 206,
    denies: 2,
    timelineSnapshots: [
      {
        timeStampS: 720,
        netWorth: 6922,
        kills: 0,
        deaths: 3,
        assists: 0,
        creepKills: 29,
        denies: 2,
        playerDamage: 2326,
        bossDamage: 82,
        neutralKills: 9,
        goldLaneCreep: 2790,
        goldLaneCreepOrbs: 2401,
        goldNeutralCreep: 402,
        goldNeutralCreepOrbs: 0,
        goldPlayer: 7,
        goldDenied: 247,
      },
    ],
  };

  const enemyApollo: MatchRecord = {
    ...lash,
    id: 'apollo-lane-test',
    accountId: '244206891',
    heroId: 77,
    hero: 'アポロ (Apollo)',
    result: 'Win',
    timelineSnapshots: [
      {
        timeStampS: 720,
        netWorth: 8012,
        kills: 2,
        deaths: 0,
        assists: 1,
        creepKills: 23,
        denies: 1,
        playerDamage: 6451,
        bossDamage: 0,
        neutralKills: 5,
        goldLaneCreep: 2857,
        goldLaneCreepOrbs: 2047,
        goldNeutralCreep: 279,
        goldNeutralCreepOrbs: 0,
        goldPlayer: 1620,
        goldDenied: 104,
      },
    ],
  };

  const enemyViolet: MatchRecord = {
    ...lash,
    id: 'violet-lane-test',
    accountId: '1085377911',
    heroId: 86,
    hero: 'バイオレット (Violet)',
    result: 'Win',
    timelineSnapshots: [
      {
        timeStampS: 720,
        netWorth: 7551,
        kills: 1,
        deaths: 0,
        assists: 2,
        creepKills: 30,
        denies: 3,
        playerDamage: 5327,
        bossDamage: 0,
        neutralKills: 6,
        goldLaneCreep: 3007,
        goldLaneCreepOrbs: 2045,
        goldNeutralCreep: 282,
        goldNeutralCreepOrbs: 0,
        goldPlayer: 1207,
        goldDenied: 108,
      },
    ],
  };

  const lashDiag = evaluateMatch(lash);
  assert.equal(lashDiag.cards[4].level, 'A');
  assert.ok(lashDiag.cards[4].metricSummary.includes('Deny 7回'));
  assert.ok(lashDiag.cards[4].metricSummary.includes('純レーン+オーブ 4,501'));
  assert.ok(!lashDiag.cards[5].desc.includes('貢献よりデスが目立ちます'));

  const billyDiag = evaluateMatch(partnerBilly);
  assert.equal(billyDiag.cards[4].level, 'B');
  assert.ok(billyDiag.cards[4].grade.includes('序盤デス過多'));

  const lane = computeLaneMatchupComparison(lash, [lash, partnerBilly, enemyApollo, enemyViolet]);
  assert.ok(lane);
  assert.equal(lane.firstGuardianFallSec, 743);
  assert.equal(lane.allySouls10m, 13166);
  assert.equal(lane.enemySouls10m, 15563);
  assert.equal(lane.allyLaneOrbSouls, 9692);
  assert.equal(lane.enemyLaneOrbSouls, 9956);
  assert.equal(lane.laneOrbDiff, -264);
  assert.ok(lane.summaryText.includes('純レーン+オーブ差は -264'));
});

test('evaluateMatch adapts Cards 3 & 4 to team KDA disadvantage, hero siege capability, and survival-vs-aggression tradeoff axis', () => {
  const mkPlayer = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'ctx-p',
    matchId: '155768205',
    accountId: '1',
    orderIndex: 1,
    timestamp: 1000,
    heroId: 31,
    hero: 'ラッシュ (Lash)',
    result: 'Loss',
    durationSec: 2205, // 36m45s
    duration: 36.75,
    kills: 1,
    deaths: 2,
    assists: 9,
    souls: 33960,
    lastHits: 120,
    denies: 7,
    playerDamage: 15969,
    objectiveDamage: 211,
    healing: 4650,
    items: [],
    memo: '',
    date: '2026/12/17',
    ...overrides,
  });

  const lash = mkPlayer({ id: 'lash', accountId: '159710195' });
  const billy = mkPlayer({
    id: 'billy',
    accountId: '1794443732',
    heroId: 72,
    hero: 'ビリー (Billy)',
    kills: 1,
    deaths: 8,
    assists: 7,
    souls: 39145,
    playerDamage: 10531,
    objectiveDamage: 9279,
  });
  const allies = [
    lash,
    billy,
    mkPlayer({ id: 'shiv', accountId: 'a3', heroId: 19, hero: 'シヴ (Shiv)', kills: 2, deaths: 10, assists: 7, souls: 31706, playerDamage: 29626, objectiveDamage: 154 }),
    mkPlayer({ id: 'venator', accountId: 'a4', heroId: 65, hero: 'ヴェネター (Venator)', kills: 12, deaths: 9, assists: 4, souls: 39879, playerDamage: 47445, objectiveDamage: 6794 }),
    mkPlayer({ id: 'mina', accountId: 'a5', heroId: 63, hero: 'ミナ (Mina)', kills: 4, deaths: 5, assists: 13, souls: 34054, playerDamage: 29282, objectiveDamage: 1171 }),
    mkPlayer({ id: 'rem', accountId: 'a6', heroId: 79, hero: 'レム (Rem)', kills: 3, deaths: 5, assists: 10, souls: 33877, playerDamage: 26307, objectiveDamage: 1876 }),
  ];
  const enemies = [
    mkPlayer({ id: 'e1', accountId: 'e1', heroId: 66, hero: 'ヴィクター (Victor)', result: 'Win', kills: 11, deaths: 3, assists: 12, souls: 45825, playerDamage: 45000, objectiveDamage: 9000 }),
    mkPlayer({ id: 'e2', accountId: 'e2', heroId: 77, hero: 'アポロ (Apollo)', result: 'Win', kills: 9, deaths: 4, assists: 12, souls: 36093, playerDamage: 32000, objectiveDamage: 6000 }),
    mkPlayer({ id: 'e3', accountId: 'e3', heroId: 80, hero: 'シルバー (Silver)', result: 'Win', kills: 7, deaths: 6, assists: 8, souls: 42488, playerDamage: 30000, objectiveDamage: 5000 }),
    mkPlayer({ id: 'e4', accountId: 'e4', heroId: 10, hero: 'パラドックス (Paradox)', result: 'Win', kills: 4, deaths: 3, assists: 7, souls: 43198, playerDamage: 28000, objectiveDamage: 5000 }),
    mkPlayer({ id: 'e5', accountId: 'e5', heroId: 86, hero: 'バイオレット (Violet)', result: 'Win', kills: 4, deaths: 5, assists: 15, souls: 37107, playerDamage: 29000, objectiveDamage: 5000 }),
    mkPlayer({ id: 'e6', accountId: 'e6', heroId: 20, hero: 'アイヴィー (Ivy)', result: 'Win', kills: 4, deaths: 2, assists: 14, souls: 39491, playerDamage: 25000, objectiveDamage: 8000 }),
  ];
  const roster = [...allies, ...enemies];

  // 1) Disciplined low-death Lash (low siege) in heavy 23K/39D disadvantage
  const lashDiag = evaluateMatch(lash, null, roster);
  assert.equal(lashDiag.heroRole.siegeCapability, 'low');
  assert.equal(lashDiag.situationalAxis.environmentKey, 'heavy_disadvantage');
  assert.equal(lashDiag.situationalAxis.postureKey, 'disadvantage_disciplined');
  assert.equal(lashDiag.situationalAxis.postureGrade, 'A');
  assert.ok(lashDiag.situationalAxis.dmgPerDeathRatio >= 1.4);
  assert.equal(lashDiag.cards[2].level, 'B'); // NOT C/D with false "dies at fight start"
  assert.ok(!lashDiag.cards[2].coachingTip.includes('交戦開始直後に真っ先に落ちています'));
  assert.equal(lashDiag.cards[3].level, 'B'); // NOT D with generic "hit Walker for 15s"
  assert.ok(lashDiag.cards[3].grade.includes('劣勢・キャラ特性上'));
  assert.equal(lashDiag.cards[5].level, 'B');

  const prompt = buildCoachingPrompt(lash, lashDiag);
  assert.ok(prompt.includes('状況＆リスク管理軸:'));
  assert.ok(prompt.includes('不利な試合でも、倒されずに耐えた'));

  // 2) High-risk Billy (9,279 obj but 8 deaths & 1,316 Dmg/death) on same team -> reckless_trade
  const billyDiag = evaluateMatch(billy, null, roster);
  assert.equal(billyDiag.situationalAxis.postureKey, 'reckless_trade');
  assert.equal(billyDiag.situationalAxis.postureGrade, 'C');
  assert.equal(billyDiag.cards[3].level, 'S');
  assert.ok(billyDiag.situationalAxis.survivalScore < lashDiag.situationalAxis.survivalScore);

  // 3) Passive high-siege Wraith on a winning/ahead team (1/1/4, 10k dmg, 500 obj) -> flagged excessive_passive & C/D
  const passiveWinWraith = mkPlayer({
    id: 'passive-wraith',
    accountId: 'pw',
    heroId: 7,
    hero: 'レイス (Wraith)',
    result: 'Win',
    kills: 1,
    deaths: 1,
    assists: 4,
    souls: 33000,
    playerDamage: 10000,
    objectiveDamage: 500,
  });
  const aheadRoster = [
    passiveWinWraith,
    ...allies.slice(1).map((p, idx) => ({ ...p, result: 'Win' as const, kills: 8, deaths: 2, assists: 10, souls: 43000, id: `aw${idx}` })),
    ...enemies.map((p, idx) => ({ ...p, result: 'Loss' as const, kills: 3, deaths: 8, assists: 4, souls: 31000, id: `al${idx}` })),
  ];
  const passiveDiag = evaluateMatch(passiveWinWraith, null, aheadRoster);
  assert.equal(passiveDiag.situationalAxis.environmentKey, 'advantage');
  assert.equal(passiveDiag.situationalAxis.postureKey, 'excessive_passive');
  assert.equal(passiveDiag.situationalAxis.postureGrade, 'C');
  assert.equal(passiveDiag.cards[2].level, 'C');
  assert.equal(passiveDiag.cards[3].level, 'D');
});

test('evaluateMatch strictly penalizes excessive deaths and separates AFK over-farming from true split-pushers', () => {
  const mkPlayer = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'multi-p',
    matchId: '155999001',
    accountId: '1',
    orderIndex: 1,
    timestamp: 2000,
    heroId: 2,
    hero: 'ヘイズ (Haze)',
    result: 'Loss',
    durationSec: 2100, // 35.0m
    duration: 35.0,
    kills: 2,
    deaths: 1,
    assists: 2,
    souls: 45500, // 1,300/m
    lastHits: 280,
    denies: 8,
    playerDamage: 15000, // ~429/m
    objectiveDamage: 1100,
    healing: 1500,
    items: [],
    memo: '',
    date: '2026/12/17',
    timelineSnapshots: [
      {
        timeStampS: 720,
        netWorth: 12000,
        kills: 0,
        deaths: 0,
        assists: 0,
        creepKills: 45,
        denies: 4,
        playerDamage: 2200,
        bossDamage: 100,
        neutralKills: 12,
        goldLaneCreep: 5200,
        goldLaneCreepOrbs: 2800,
        goldNeutralCreep: 3200,
        goldNeutralCreepOrbs: 0,
        goldPlayer: 0,
        goldDenied: 150,
      },
      {
        timeStampS: 2100,
        netWorth: 45500,
        kills: 2,
        deaths: 1,
        assists: 2,
        creepKills: 280,
        denies: 8,
        playerDamage: 15000,
        bossDamage: 1100,
        neutralKills: 48,
        goldLaneCreep: 21000,
        goldLaneCreepOrbs: 7500,
        goldNeutralCreep: 13500, // ~30% neutral soul share
        goldNeutralCreepOrbs: 0,
        goldPlayer: 1200,
        goldDenied: 320,
      },
    ],
    ...overrides,
  });

  // 1) AFK Over-Farmer (1,300/m SPM, 30% neutral souls, 18% KP on 22-kill team, low hero dmg & obj)
  const afkFarmer = mkPlayer({ id: 'afk-haze', accountId: 'afk1' });
  const allies = [
    afkFarmer,
    mkPlayer({ id: 'a2', accountId: 'a2', heroId: 31, hero: 'ラッシュ (Lash)', kills: 6, deaths: 5, assists: 8, souls: 36000, playerDamage: 32000, objectiveDamage: 2000 }),
    mkPlayer({ id: 'a3', accountId: 'a3', heroId: 19, hero: 'シヴ (Shiv)', kills: 5, deaths: 6, assists: 7, souls: 35000, playerDamage: 31000, objectiveDamage: 2500 }),
    mkPlayer({ id: 'a4', accountId: 'a4', heroId: 65, hero: 'ヴェネター (Venator)', kills: 4, deaths: 5, assists: 9, souls: 34000, playerDamage: 28000, objectiveDamage: 4000 }),
    mkPlayer({ id: 'a5', accountId: 'a5', heroId: 63, hero: 'ミナ (Mina)', kills: 3, deaths: 4, assists: 10, souls: 33000, playerDamage: 24000, objectiveDamage: 1500 }),
    mkPlayer({ id: 'a6', accountId: 'a6', heroId: 79, hero: 'レム (Rem)', kills: 2, deaths: 5, assists: 11, souls: 31000, playerDamage: 20000, objectiveDamage: 1800 }),
  ];
  const enemies = [
    mkPlayer({ id: 'e1', accountId: 'e1', result: 'Win', kills: 7, deaths: 3, assists: 10, souls: 42000, playerDamage: 35000, objectiveDamage: 8000 }),
    mkPlayer({ id: 'e2', accountId: 'e2', result: 'Win', kills: 6, deaths: 4, assists: 9, souls: 39000, playerDamage: 30000, objectiveDamage: 6000 }),
    mkPlayer({ id: 'e3', accountId: 'e3', result: 'Win', kills: 5, deaths: 4, assists: 11, souls: 38000, playerDamage: 28000, objectiveDamage: 5000 }),
    mkPlayer({ id: 'e4', accountId: 'e4', result: 'Win', kills: 3, deaths: 4, assists: 12, souls: 36000, playerDamage: 24000, objectiveDamage: 4000 }),
    mkPlayer({ id: 'e5', accountId: 'e5', result: 'Win', kills: 3, deaths: 3, assists: 10, souls: 35000, playerDamage: 22000, objectiveDamage: 4000 }),
    mkPlayer({ id: 'e6', accountId: 'e6', result: 'Win', kills: 2, deaths: 4, assists: 12, souls: 34000, playerDamage: 21000, objectiveDamage: 5000 }),
  ];
  const roster = [...allies, ...enemies];

  const afkDiag = evaluateMatch(afkFarmer, null, roster);
  assert.equal(afkDiag.cards[0].level, 'C');
  assert.ok(
    afkDiag.cards[0].grade.includes('中立籠もり') || afkDiag.cards[0].grade.includes('実戦未還元'),
    `expected AFK/neutral farming label, got ${afkDiag.cards[0].grade}`
  );
  assert.equal(afkDiag.cards[5].level, 'C');
  assert.ok(afkDiag.cards[5].grade.includes('KP極低'));
  assert.ok(afkDiag.coachingSummary.winningConditionFocus && afkDiag.coachingSummary.winningConditionFocus.length > 10);
  assert.ok(afkDiag.coachingSummary.keyTakeaways && afkDiag.coachingSummary.keyTakeaways.length >= 2);

  // Check multi-faceted subMetrics / diagnosisFactors / actionChecklist across all 6 cards
  for (const card of afkDiag.cards) {
    assert.ok(card.subMetrics && card.subMetrics.length >= 2, `${card.title} missing subMetrics`);
    assert.ok(card.diagnosisFactors && card.diagnosisFactors.length >= 1, `${card.title} missing diagnosisFactors`);
    assert.ok(card.actionChecklist && card.actionChecklist.length >= 1, `${card.title} missing actionChecklist`);
  }

  const prompt = buildCoachingPrompt(afkFarmer, afkDiag);
  assert.ok(prompt.includes('勝ち筋の核心:'));
  assert.ok(prompt.includes('6指標詳細評価:'));
  assert.ok(prompt.includes('KP '));

  // 2) True Split-Pusher with high SPM + 14,500 objective damage MUST keep Card 1 'S'
  const trueSplitPusher = mkPlayer({
    id: 'split-wraith',
    accountId: 'sp1',
    heroId: 7,
    hero: 'レイス (Wraith)',
    souls: 46500, // 1,329/m (>1.14x Wraith avg)
    playerDamage: 24000,
    objectiveDamage: 14500,
    kills: 4,
    deaths: 2,
    assists: 5,
    timelineSnapshots: [
      {
        timeStampS: 2100,
        netWorth: 46500,
        kills: 4,
        deaths: 2,
        assists: 5,
        creepKills: 260,
        denies: 8,
        playerDamage: 24000,
        bossDamage: 14500,
        neutralKills: 18,
        goldLaneCreep: 27000,
        goldLaneCreepOrbs: 7000,
        goldNeutralCreep: 4200,
        goldNeutralCreepOrbs: 0,
        goldPlayer: 3200,
        goldDenied: 320,
      },
    ],
  });
  const splitDiag = evaluateMatch(trueSplitPusher, null, [trueSplitPusher, ...allies.slice(1), ...enemies]);
  assert.equal(splitDiag.cards[0].level, 'S');
  assert.ok(splitDiag.cards[0].grade.includes('対物還元◎'));

  // 3) Strict Death Grading: 7 deaths in 34m on non-frontline carry (mediocre dmg) -> never B or A
  const fragileFeeder = mkPlayer({
    id: 'fragile-haze',
    accountId: 'ff1',
    durationSec: 2040, // 34.0m
    duration: 34.0,
    kills: 4,
    deaths: 7, // 2.06 dpm10
    assists: 4, // KDA 1.14
    souls: 32000,
    playerDamage: 21000, // 3,000 dmg/death
    objectiveDamage: 2500,
    timelineSnapshots: undefined,
  });
  const fragileDiag = evaluateMatch(fragileFeeder, null, [fragileFeeder, ...allies.slice(1), ...enemies]);
  assert.ok(fragileDiag.cards[1].level === 'C' || fragileDiag.cards[1].level === 'D', `expected C or D for 7 deaths / 1.14 KDA, got ${fragileDiag.cards[1].level}`);

  // Billy 1/8/7 (2.18/10m, KDA 1.00, 1,316 dmg/death) -> strictly D
  const billyFeeder = mkPlayer({
    id: 'billy-strict',
    accountId: 'bs1',
    heroId: 72,
    hero: 'ビリー (Billy)',
    durationSec: 2205, // 36.75m
    duration: 36.75,
    kills: 1,
    deaths: 8,
    assists: 7,
    souls: 39145,
    playerDamage: 10531,
    objectiveDamage: 9279,
    timelineSnapshots: undefined,
  });
  const billyStrictDiag = evaluateMatch(billyFeeder);
  assert.equal(billyStrictDiag.cards[1].level, 'D');
});

test('computeRosterAccountabilityBreakdown identifies Win MVPs, Loss Culprits (even self), and Loss Resisters clearly', () => {
  const mkPlayer = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'acc-p',
    matchId: '156100100',
    accountId: '1',
    orderIndex: 1,
    timestamp: 3000,
    heroId: 3,
    hero: 'インフェルナス (Infernus)',
    result: 'Loss',
    durationSec: 2100, // 35.0m
    duration: 35.0,
    kills: 5,
    deaths: 5,
    assists: 8,
    souls: 36000,
    lastHits: 180,
    denies: 6,
    playerDamage: 28000,
    objectiveDamage: 4000,
    healing: 4000,
    items: [],
    memo: '',
    date: '2026/12/17',
    ...overrides,
  });

  // Loss team: #1 Hard Resister (Infernus 11/2/10, 48k dmg, 8.5k obj), #2 Solid (Dynamo), vs #5/#6 Culprits (Billy 1/11/4, Shiv 2/10/5)
  const hardResister = mkPlayer({
    id: 'resister-infernus',
    accountId: 'res1',
    kills: 11,
    deaths: 2,
    assists: 10,
    souls: 43000,
    playerDamage: 48000,
    objectiveDamage: 8500,
    healing: 6000,
  });
  const solidAlly = mkPlayer({
    id: 'solid-dynamo',
    accountId: 'sol2',
    heroId: 11,
    hero: 'ダイナモ (Dynamo)',
    kills: 3,
    deaths: 4,
    assists: 16,
    souls: 33000,
    playerDamage: 18000,
    objectiveDamage: 2500,
    healing: 22000,
  });
  const midAlly1 = mkPlayer({ id: 'mid3', accountId: 'm3', heroId: 63, hero: 'ミナ (Mina)', kills: 5, deaths: 5, assists: 8, souls: 35000, playerDamage: 25000, objectiveDamage: 2800 });
  const midAlly2 = mkPlayer({ id: 'mid4', accountId: 'm4', heroId: 10, hero: 'パラドックス (Paradox)', kills: 4, deaths: 6, assists: 7, souls: 34000, playerDamage: 22000, objectiveDamage: 2000 });
  const subCulpritShiv = mkPlayer({
    id: 'culprit-shiv',
    accountId: 'sh5',
    heroId: 19,
    hero: 'シヴ (Shiv)',
    kills: 2,
    deaths: 10,
    assists: 5,
    souls: 28000,
    playerDamage: 15000,
    objectiveDamage: 400,
  });
  const worstCulpritBilly = mkPlayer({
    id: 'culprit-billy',
    accountId: 'bl6',
    heroId: 72,
    hero: 'ビリー (Billy)',
    kills: 1,
    deaths: 11,
    assists: 4,
    souls: 26000,
    playerDamage: 11000,
    objectiveDamage: 300,
  });

  // Win team: #1 Win MVP (Wraith 13/2/11, 46k dmg, 15k obj), #2 Key (Victor), and a carried feeder (Bebop 1/10/4)
  const winMvpWraith = mkPlayer({
    id: 'win-wraith',
    accountId: 'ww1',
    heroId: 7,
    hero: 'レイス (Wraith)',
    result: 'Win',
    kills: 13,
    deaths: 2,
    assists: 11,
    souls: 47000,
    playerDamage: 46000,
    objectiveDamage: 15000,
  });
  const winKeyVictor = mkPlayer({
    id: 'win-victor',
    accountId: 'wv2',
    heroId: 66,
    hero: 'ヴィクター (Victor)',
    result: 'Win',
    kills: 10,
    deaths: 3,
    assists: 12,
    souls: 42000,
    playerDamage: 38000,
    objectiveDamage: 7000,
  });
  const winSolid1 = mkPlayer({ id: 'ws3', accountId: 'ws3', result: 'Win', heroId: 77, hero: 'アポロ (Apollo)', kills: 6, deaths: 4, assists: 11, souls: 38000, playerDamage: 29000, objectiveDamage: 5000 });
  const winSolid2 = mkPlayer({ id: 'ws4', accountId: 'ws4', result: 'Win', heroId: 86, hero: 'バイオレット (Violet)', kills: 5, deaths: 4, assists: 12, souls: 37000, playerDamage: 27000, objectiveDamage: 4500 });
  const winSolid3 = mkPlayer({ id: 'ws5', accountId: 'ws5', result: 'Win', heroId: 20, hero: 'アイヴィー (Ivy)', kills: 3, deaths: 3, assists: 16, souls: 36000, playerDamage: 20000, objectiveDamage: 7500, healing: 18000 });
  const winCarriedBebop = mkPlayer({
    id: 'win-carried-bebop',
    accountId: 'wb6',
    heroId: 15,
    hero: 'ビバップ (Bebop)',
    result: 'Win',
    kills: 1,
    deaths: 10,
    assists: 4,
    souls: 27000,
    playerDamage: 10000,
    objectiveDamage: 400,
  });

  const roster = [
    hardResister,
    solidAlly,
    midAlly1,
    midAlly2,
    subCulpritShiv,
    worstCulpritBilly,
    winMvpWraith,
    winKeyVictor,
    winSolid1,
    winSolid2,
    winSolid3,
    winCarriedBebop,
  ];

  // Perspective 1: Hard Resister (Infernus) on losing team
  const resisterAssess = computeMatchContributionAssessment(hardResister, roster);
  assert.ok(resisterAssess.accountability);
  const acc1 = resisterAssess.accountability!;
  assert.equal(acc1.winMvps[0].accountId, 'ww1');
  assert.equal(acc1.winMvps[0].roleKey, 'win_mvp');
  assert.ok(acc1.winWeakLinks.some((w) => w.accountId === 'wb6'));
  assert.equal(acc1.lossCulprits[0].accountId, 'bl6');
  assert.equal(acc1.lossResisters[0].accountId, 'res1');
  assert.equal(acc1.currentPlayerVerdict?.teamRank, 1);
  assert.equal(acc1.currentPlayerVerdict?.roleKey, 'loss_resisted');
  assert.equal(acc1.currentPlayerIsCulprit, false);
  assert.ok(acc1.currentPlayerResistanceSummary.includes('報われる抗戦判定'));

  // Perspective 2: Honest self-accountability when inspecting worst culprit Billy
  const culpritAcc = computeRosterAccountabilityBreakdown(worstCulpritBilly, roster);
  assert.ok(culpritAcc);
  assert.equal(culpritAcc!.currentPlayerVerdict?.teamRank, 6);
  assert.equal(culpritAcc!.currentPlayerIsCulprit, true);
  assert.ok(culpritAcc!.currentPlayerResistanceSummary.includes('あなた'));
  assert.ok(culpritAcc!.currentPlayerResistanceSummary.includes('も敗戦の主因側'));

  // Perspective 3: Carried Bebop on Winning Team
  const carriedAcc = computeRosterAccountabilityBreakdown(winCarriedBebop, roster);
  assert.ok(carriedAcc);
  assert.equal(carriedAcc!.currentPlayerVerdict?.roleKey, 'win_carried');
  assert.equal(carriedAcc!.currentPlayerIsCulprit, true);
  assert.ok(carriedAcc!.currentPlayerResistanceSummary.includes('足を引っ張ったポジション'));
});

test('buildLateGameReplacements respects hero suitability, build axis, and death rate (no Ricochet on Deadman Danny / Support / Spirit, no Glass Cannon on high deaths)', () => {
  const baseLateMatch = (overrides: Partial<MatchRecord>): MatchRecord => ({
    id: 'test-late-suitability',
    matchId: null,
    heroId: 78,
    hero: 'デッドマン・ダニー (Deadman Danny)',
    result: 'Loss',
    orderIndex: 1,
    timestamp: Date.now(),
    durationSec: 38 * 60,
    duration: 38,
    kills: 8,
    deaths: 4,
    assists: 9,
    souls: 42000,
    lastHits: 170,
    denies: 5,
    playerDamage: 38000,
    objectiveDamage: 4000,
    healing: 6000,
    items: [],
    memo: '',
    date: '2026/12/22',
    ...overrides,
  });

  // 1. Deadman Danny (Spirit build: sPct >= 45%) holding Opening Rounds + Monster Rounds
  const dannySpirit = baseLateMatch({
    heroId: 78,
    hero: 'デッドマン・ダニー (Deadman Danny)',
    items: [
      { name: 'オープニングラウンド (Opening Rounds)', enName: 'Opening Rounds', slot: 'weapon', tier: 2, cost: 1600, sold: false },
      { name: 'モンスターラウンド (Monster Rounds)', enName: 'Monster Rounds', slot: 'weapon', tier: 1, cost: 800, sold: false },
      { name: 'インプルーブドスピリット (Improved Spirit)', enName: 'Improved Spirit', slot: 'spirit', tier: 2, cost: 1600, sold: false },
      { name: 'グレーターエクスパンダー (Greater Expansion)', enName: 'Greater Expansion', slot: 'spirit', tier: 3, cost: 3200, sold: false },
      { name: 'コールドフロント (Cold Front)', enName: 'Cold Front', slot: 'spirit', tier: 2, cost: 1600, sold: false },
      { name: 'スピリットバーン (Spirit Burn)', enName: 'Spirit Burn', slot: 'spirit', tier: 4, cost: 6400, sold: false },
      { name: 'フォルティチュード (Fortitude)', enName: 'Fortitude', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'ベールウォーカー (Veil Walker)', enName: 'Veil Walker', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'マジックカーペット (Magic Carpet)', enName: 'Magic Carpet', slot: 'spirit', tier: 4, cost: 6400, isActive: true, sold: false },
    ],
  });
  const dannySpiritEval = evaluateItemBuild(dannySpirit);
  assert.ok(dannySpiritEval.lateGameReplacements.length >= 2);
  for (const r of dannySpiritEval.lateGameReplacements) {
    assert.ok(!r.replacements.some((rep) => rep.includes('Ricochet')), `Spirit Danny must not get Ricochet for ${r.currentItemName}`);
    assert.ok(!r.replacements.some((rep) => rep.includes('Glass Cannon')), `Spirit Danny must not get Glass Cannon for ${r.currentItemName}`);
  }
  const dannySpiritAllReps = dannySpiritEval.lateGameReplacements.flatMap((r) => r.replacements);
  assert.ok(
    dannySpiritAllReps.some((rep) =>
      /Boundless Spirit|Tankbuster|Superior Cooldown|Dispel Magic|Unstoppable/.test(rep)
    ),
    `Expected Spirit/Survival upgrades for Spirit Danny, got: ${dannySpiritAllReps.join(', ')}`
  );

  // 2. Deadman Danny (Hybrid build: wPct ~35%, sPct ~38%) holding Opening Rounds
  const dannyHybrid = baseLateMatch({
    heroId: 78,
    hero: 'デッドマン・ダニー (Deadman Danny)',
    items: [
      { name: 'オープニングラウンド (Opening Rounds)', enName: 'Opening Rounds', slot: 'weapon', tier: 2, cost: 1600, sold: false },
      { name: 'ホロウポイント (Hollow Point)', enName: 'Hollow Point', slot: 'weapon', tier: 3, cost: 3200, sold: false },
      { name: 'ウェポンバースト (Burst Fire)', enName: 'Burst Fire', slot: 'weapon', tier: 3, cost: 3200, sold: false },
      { name: 'タンクバスター (Tankbuster)', enName: 'Tankbuster', slot: 'spirit', tier: 3, cost: 3200, sold: false },
      { name: 'グレーターエクスパンダー (Greater Expansion)', enName: 'Greater Expansion', slot: 'spirit', tier: 3, cost: 3200, sold: false },
      { name: 'スピリットスナッチ (Spirit Snatch)', enName: 'Spirit Snatch', slot: 'spirit', tier: 3, cost: 3200, sold: false },
      { name: 'フォルティチュード (Fortitude)', enName: 'Fortitude', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'ベールウォーカー (Veil Walker)', enName: 'Veil Walker', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'ワープストーン (Warp Stone)', enName: 'Warp Stone', slot: 'vitality', tier: 3, cost: 3200, isActive: true, sold: false },
    ],
  });
  const dannyHybridEval = evaluateItemBuild(dannyHybrid);
  const dannyHybridOpening = dannyHybridEval.lateGameReplacements.find((r) =>
    r.currentItemName.includes('Opening Rounds')
  );
  assert.ok(dannyHybridOpening);
  assert.ok(!dannyHybridOpening!.replacements.some((rep) => rep.includes('Ricochet')));
  assert.ok(
    dannyHybridOpening!.replacements.some((rep) => /Sharpshooter|Express Shot/.test(rep)),
    `Expected Sharpshooter or Express Shot for Hybrid Danny, got: ${dannyHybridOpening!.replacements.join(', ')}`
  );

  // 3. Dynamo (Support) and Pocket (Spirit) holding Opening Rounds / Monster Rounds
  for (const [hId, hName] of [
    [11, 'ダイナモ (Dynamo)'],
    [50, 'ポケット (Pocket)'],
  ] as const) {
    const m = baseLateMatch({
      heroId: hId,
      hero: hName,
      items: [
        { name: 'オープニングラウンド (Opening Rounds)', enName: 'Opening Rounds', slot: 'weapon', tier: 2, cost: 1600, sold: false },
        { name: 'モンスターラウンド (Monster Rounds)', enName: 'Monster Rounds', slot: 'weapon', tier: 1, cost: 800, sold: false },
        { name: 'マジェスティックリープ (Majestic Leap)', enName: 'Majestic Leap', slot: 'vitality', tier: 3, cost: 3200, isActive: true, sold: false },
        { name: 'スピリットバーン (Spirit Burn)', enName: 'Spirit Burn', slot: 'spirit', tier: 4, cost: 6400, sold: false },
        { name: 'エクスポージャー (Escalating Exposure)', enName: 'Escalating Exposure', slot: 'spirit', tier: 4, cost: 6400, sold: false },
        { name: 'コールドフロント (Cold Front)', enName: 'Cold Front', slot: 'spirit', tier: 2, cost: 1600, sold: false },
        { name: 'アーケインサージ (Arcane Surge)', enName: 'Arcane Surge', slot: 'spirit', tier: 2, cost: 1600, sold: false },
        { name: 'エンチャンターズエンブレム (Enchanter\'s Emblem)', enName: 'Enchanter\'s Emblem', slot: 'vitality', tier: 2, cost: 1600, sold: false },
        { name: 'フォルティチュード (Fortitude)', enName: 'Fortitude', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      ],
    });
    const ev = evaluateItemBuild(m);
    assert.ok(ev.lateGameReplacements.length >= 2);
    for (const r of ev.lateGameReplacements) {
      assert.ok(!r.replacements.some((rep) => rep.includes('Ricochet')), `${hName} must not get Ricochet`);
      assert.ok(!r.replacements.some((rep) => rep.includes('Glass Cannon')), `${hName} must not get Glass Cannon`);
      assert.ok(!r.replacements.some((rep) => rep.includes('Sharpshooter')), `${hName} must not get Sharpshooter`);
    }
  }

  // 4. Gun Haze (heroId: 13, wPct >= 50%, low deaths: 2) -> Ricochet IS allowed and recommended
  const hazeGun = baseLateMatch({
    heroId: 13,
    hero: 'ヘイズ (Haze)',
    result: 'Win',
    deaths: 2,
    items: [
      { name: 'オープニングラウンド (Opening Rounds)', enName: 'Opening Rounds', slot: 'weapon', tier: 2, cost: 1600, sold: false },
      { name: 'モンスターラウンド (Monster Rounds)', enName: 'Monster Rounds', slot: 'weapon', tier: 1, cost: 800, sold: false },
      { name: 'ラッキーショット (Lucky Shot)', enName: 'Lucky Shot', slot: 'weapon', tier: 4, cost: 6400, sold: false },
      { name: 'サイレンサー (Silencer)', enName: 'Silencer', slot: 'weapon', tier: 4, cost: 6400, sold: false },
      { name: 'バーストファイア (Burst Fire)', enName: 'Burst Fire', slot: 'weapon', tier: 3, cost: 3200, sold: false },
      { name: 'トキシックバレット (Toxic Bullets)', enName: 'Toxic Bullets', slot: 'weapon', tier: 3, cost: 3200, sold: false },
      { name: 'ワープストーン (Warp Stone)', enName: 'Warp Stone', slot: 'vitality', tier: 3, cost: 3200, isActive: true, sold: false },
      { name: 'フォルティチュード (Fortitude)', enName: 'Fortitude', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      { name: 'インプルーブドスピリット (Improved Spirit)', enName: 'Improved Spirit', slot: 'spirit', tier: 2, cost: 1600, sold: false },
    ],
  });
  const hazeGunEval = evaluateItemBuild(hazeGun);
  assert.ok(
    hazeGunEval.lateGameReplacements.some((r) => r.replacements.some((rep) => rep.includes('Ricochet'))),
    'Gun Haze with low deaths should receive Ricochet recommendation'
  );

  // 5. High-death Gun Haze (12 deaths in 35m -> dpm10 > 2.4) -> Glass Cannon MUST NOT be recommended
  const hazeHighDeath = baseLateMatch({
    heroId: 13,
    hero: 'ヘイズ (Haze)',
    durationSec: 35 * 60,
    duration: 35,
    deaths: 12,
    items: hazeGun.items,
  });
  const hazeHighDeathEval = evaluateItemBuild(hazeHighDeath);
  for (const r of hazeHighDeathEval.lateGameReplacements) {
    assert.ok(
      !r.replacements.some((rep) => rep.includes('Glass Cannon')),
      'High-death Gun Haze must not be recommended Glass Cannon (-13% Max HP)'
    );
  }
  const hazeHighDeathAllReps = hazeHighDeathEval.lateGameReplacements.flatMap((r) => r.replacements);
  assert.ok(
    hazeHighDeathAllReps.some((rep) => /Dispel Magic|Unstoppable|Spellbreaker|Plated Armor/.test(rep)),
    'High-death Gun Haze should receive survival recommendations'
  );

  // 6. Items already bought must not come back as recommendations under a retired name
  const hazeWithDispel = evaluateItemBuild(
    baseLateMatch({
      ...hazeHighDeath,
      items: [
        ...hazeGun.items.slice(0, 8),
        { name: 'ディスペルマジック (Dispel Magic)', enName: 'Dispel Magic', slot: 'vitality', tier: 3, cost: 3200, sold: false },
      ],
    })
  );
  assert.ok(
    !hazeWithDispel.lateGameReplacements
      .flatMap((r) => r.replacements)
      .some((rep) => /Dispel Magic|Debuff Remover/.test(rep)),
    'Owned Dispel Magic must not be recommended again'
  );
});

test('isItemUsableByHero blocks unpurchasable/incompatible items across static rules, disabled flags, live zero-purchase stats, and enemy counters', () => {
  // 1. Static shop restrictions
  for (const noHsHeroId of [67, 76, 78]) {
    assert.equal(isItemUsableByHero({ heroId: noHsHeroId, itemName: 'クリップリングショット (Crippling Headshot)' }), false);
    assert.equal(isItemUsableByHero({ heroId: noHsHeroId, itemName: 'ヘッドハンター (Headhunter)' }), false);
    assert.equal(isItemUsableByHero({ heroId: noHsHeroId, itemName: 'リコシェ (Ricochet)' }), false);
  }
  for (const noChargeHeroId of [4, 6, 25, 80]) {
    assert.equal(isItemUsableByHero({ heroId: noChargeHeroId, itemName: 'エクストラチャージ (Extra Charge)' }), false);
    assert.equal(isItemUsableByHero({ heroId: noChargeHeroId, itemName: 'ラピッドリチャージ (Rapid Recharge)' }), false);
  }
  assert.equal(isItemUsableByHero({ heroId: 12, itemName: 'ライトニングスクロール (Lightning Scroll)' }), false);

  // Positive checks for heroes that CAN use these items
  assert.equal(isItemUsableByHero({ heroId: 13, itemName: 'リコシェ (Ricochet)' }), true);
  assert.equal(isItemUsableByHero({ heroId: 13, itemName: 'クリップリングショット (Crippling Headshot)' }), true);
  assert.equal(isItemUsableByHero({ heroId: 11, itemName: 'ラピッドリチャージ (Rapid Recharge)' }), true);

  // 2. Live API zero-purchase guard & dictionary disabled/shopable flags
  const mockItemMap: Record<string, ItemDictionaryEntry> = {
    '3884003354': { name: 'クリップリングショット (Crippling Headshot)', enName: 'Crippling Headshot', type: 'upgrade', slot: 'weapon', tier: 4, cost: 6400, isUpgrade: true, shopable: true },
    '3144988365': { name: 'ディケイ (Decay)', enName: 'Decay', type: 'upgrade', slot: 'spirit', tier: 3, cost: 3200, isUpgrade: true, shopable: true },
    '1111111111': { name: '無効テスト (Disabled Item)', enName: 'Disabled Item', type: 'upgrade', slot: 'weapon', tier: 3, cost: 3200, isUpgrade: true, disabled: true, shopable: true },
    '2222222222': { name: '非販売テスト (Unshopable Item)', enName: 'Unshopable Item', type: 'upgrade', slot: 'spirit', tier: 3, cost: 3200, isUpgrade: true, shopable: false },
  };
  const byItemId: HeroItemStatsSnapshot['byItemId'] = {
    3144988365: { itemId: 3144988365, matches: 600, wins: 310, losses: 290, winRatePct: 51.7, pickRatePct: 12, avgBuyTimeS: 1200, soldRatePct: 5 },
  };
  for (let i = 1; i <= 29; i++) {
    const id = 9000 + i;
    byItemId[id] = { itemId: id, matches: 200, wins: 100, losses: 100, winRatePct: 50, pickRatePct: 4, avgBuyTimeS: 1000, soldRatePct: 10 };
  }
  const mockHeroItemStats: HeroItemStatsSnapshot = {
    heroId: 999,
    totalHeroMatches: 5000,
    byItemId,
    tierAvgWinRatePct: { 1: 47, 2: 48, 3: 50, 4: 55 },
    fetchedAt: Date.now(),
  };

  // Absent from byItemId (0 purchases on hero 999) -> blocked automatically
  assert.equal(
    isItemUsableByHero({
      heroId: 999,
      itemName: 'クリップリングショット (Crippling Headshot)',
      itemId: 3884003354,
      heroItemStats: mockHeroItemStats,
      itemMap: mockItemMap,
    }),
    false
  );
  // Present with real matches -> allowed
  assert.equal(
    isItemUsableByHero({
      heroId: 999,
      itemName: 'ディケイ (Decay)',
      itemId: 3144988365,
      heroItemStats: mockHeroItemStats,
      itemMap: mockItemMap,
    }),
    true
  );
  // Disabled / unshopable dictionary entries -> blocked
  assert.equal(
    isItemUsableByHero({ heroId: 13, itemName: '無効テスト (Disabled Item)', itemId: 1111111111, itemMap: mockItemMap }),
    false
  );
  assert.equal(
    isItemUsableByHero({ heroId: 13, itemName: '非販売テスト (Unshopable Item)', itemId: 2222222222, itemMap: mockItemMap }),
    false
  );

  // 3. End-to-end analyzeEnemyTeamCounters check for Graves (76) and Deadman Danny (78) vs heavy sustain
  const sustainEnemies: MatchRecord[] = [
    {
      id: 'e-abrams',
      matchId: '777',
      accountId: 'e1',
      heroId: 6,
      hero: 'エイブラムス (Abrams)',
      result: 'Win',
      orderIndex: 1,
      timestamp: Date.now(),
      durationSec: 32 * 60,
      duration: 32,
      kills: 9,
      deaths: 3,
      assists: 10,
      souls: 36000,
      lastHits: 140,
      denies: 4,
      playerDamage: 30000,
      objectiveDamage: 6000,
      healing: 18500,
      items: [
        { name: 'ライフドレイン (Leech)', enName: 'Leech', slot: 'vitality', tier: 4, cost: 6400, sold: false },
        { name: 'バレットライフスティール (Bullet Lifesteal)', enName: 'Bullet Lifesteal', slot: 'vitality', tier: 2, cost: 1600, sold: false },
      ],
      memo: '',
      date: '2026/12/22',
    },
    {
      id: 'e-geist',
      matchId: '777',
      accountId: 'e2',
      heroId: 4,
      hero: 'レディガイスト (Lady Geist)',
      result: 'Win',
      orderIndex: 2,
      timestamp: Date.now(),
      durationSec: 32 * 60,
      duration: 32,
      kills: 8,
      deaths: 4,
      assists: 8,
      souls: 34000,
      lastHits: 130,
      denies: 3,
      playerDamage: 35000,
      objectiveDamage: 4000,
      healing: 16000,
      items: [
        { name: 'ライフドレイン (Leech)', enName: 'Leech', slot: 'vitality', tier: 4, cost: 6400, sold: false },
      ],
      memo: '',
      date: '2026/12/22',
    },
  ];

  for (const [heroId, heroName] of [
    [76, 'グレイブス (Graves)'],
    [78, 'デッドマン・ダニー (Deadman Danny)'],
  ] as const) {
    const me: MatchRecord = {
      id: `me-${heroId}`,
      matchId: '777',
      accountId: 'me',
      heroId,
      hero: heroName,
      result: 'Loss',
      orderIndex: 3,
      timestamp: Date.now(),
      durationSec: 32 * 60,
      duration: 32,
      kills: 6,
      deaths: 5,
      assists: 7,
      souls: 31000,
      lastHits: 120,
      denies: 4,
      playerDamage: 28000,
      objectiveDamage: 5000,
      healing: 3000,
      items: [],
      memo: '',
      date: '2026/12/22',
    };
    const threats = analyzeEnemyTeamCounters(me, [me, ...sustainEnemies]);
    const sustainThreat = threats.find((t) => t.id === 'sustain');
    assert.ok(sustainThreat, `Expected sustain threat detected for ${heroName}`);
    assert.ok(
      !sustainThreat!.counters.some((c) => c.name.includes('Crippling Headshot')),
      `${heroName} must never be recommended Crippling Headshot as an anti-heal counter`
    );
    assert.ok(
      sustainThreat!.counters.some((c) => /Toxic Bullets|Healbane|Decay|Inhibitor|Spirit Burn/.test(c.name)),
      `Expected usable anti-heal counters for ${heroName}`
    );
  }
});

test('evaluateItemBuild, computeBuildTimeline, and buildCoachingPrompt isolate 0-soul Holiday Broker items', () => {
  const match: MatchRecord = {
    id: 'broker-iso-1',
    matchId: '888',
    accountId: 'me',
    heroId: 25,
    hero: 'ウォーデン (Warden)',
    result: 'Win',
    orderIndex: 1,
    timestamp: Date.now(),
    durationSec: 36 * 60,
    duration: 36,
    kills: 8,
    deaths: 3,
    assists: 10,
    souls: 36000,
    lastHits: 150,
    denies: 5,
    playerDamage: 32000,
    objectiveDamage: 9000,
    healing: 4000,
    walkerKills: 3,
    items: [
      { id: 101, name: 'モンスターラウンド (Monster Rounds)', slot: 'weapon', tier: 1, cost: 800, buyTimeS: 120 },
      { id: 102, name: 'アクティブ・リロード (Active Reload)', slot: 'weapon', tier: 2, cost: 1600, buyTimeS: 700 },
      { id: 103, name: 'アルケミカルファイア (Alchemical Fire)', slot: 'weapon', tier: 3, cost: 3200, buyTimeS: 1320, isActive: true },
      { id: 104, name: 'リーチ (Leech)', slot: 'vitality', tier: 4, cost: 6400, buyTimeS: 1860 },
      // Broker gifts acquired earlier with placeholder costs passed in to verify cost=0 enforcement
      { id: 1761002877, name: '石炭 (Lump of Coal)', className: 'upgrade_lump_of_coal', slot: 'weapon', tier: 1, cost: 800, isActive: true, buyTimeS: 420 },
      { id: 471745408, name: 'シークレットサンタ (Secret Santa)', className: 'upgrade_secret_santa', slot: 'weapon', tier: 3, cost: 3200, buyTimeS: 1020 },
      { id: 2090559952, name: 'スノードーム (Shake The Globe)', className: 'upgrade_shake_the_globe', slot: 'spirit', tier: 4, cost: 6400, isActive: true, buyTimeS: 1500 },
    ],
    memo: '',
    date: '2026/12/23',
  };

  const buildEval = evaluateItemBuild(match);
  assert.equal(buildEval.totalEquippedCost, 800 + 1600 + 3200 + 6400);
  assert.equal(buildEval.equippedCount, 4);
  assert.equal(buildEval.slotSpend.spirit, 0);
  assert.ok(
    !buildEval.lateGameReplacements.some((r) => r.currentItemName.includes('石炭')),
    'Broker items must never appear in lateGameReplacements'
  );

  const timeline = computeBuildTimeline(match);
  const coalItem = timeline.phases.flatMap((p) => p.items).find((it) => it.itemId === 1761002877);
  assert.ok(coalItem?.isBroker);
  assert.equal(coalItem?.cost, 0);
  const t3Milestone = timeline.milestones.find((ms) => ms.label.includes('Tier3'));
  assert.equal(t3Milestone?.timeS, 1320, 'T3 milestone must come from shop purchase, not free Broker gift');
  const t4Milestone = timeline.milestones.find((ms) => ms.label.includes('Tier4'));
  assert.equal(t4Milestone?.timeS, 1860, 'T4 milestone must come from shop purchase, not free Broker gift');

  const prompt = buildCoachingPrompt(match, evaluateMatch(match), buildEval);
  assert.match(prompt, /ホリデー・ブローカー枠\(0ソウル別枠\):.*石炭/);
  assert.ok(!/最終所持ビルド:.*石炭/.test(prompt));
});


