import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleMatches } from '../data/sampleMatches';
import type { MatchRecord } from '../types/deadlock';
import {
  analyzeEnemyTeamCounters,
  computeBuildTimeline,
  computeLaneMatchupComparison,
  computeMatchContributionAssessment,
  computeMatchTimelineComparison,
  computeRosterAccountabilityBreakdown,
  computeTeamCompositionAnalysis,
  evaluateItemBuild,
  evaluateMatch,
} from '../utils/deadlockLogic';
import {
  localizeAccountability,
  localizeBuildEvaluation,
  localizeBuildTimeline,
  localizeContribution,
  localizeEnemyCounters,
  localizeLaneMatchup,
  localizeMatchEvaluation,
  localizeMatchTimeline,
  localizeTeamComposition,
} from './localizeAnalysis';

const JP_CHAR_REGEX = /[\u3040-\u30ff\u4e00-\u9faf]/;

function assertNoJapanese(value: unknown, label: string): void {
  const serialized = JSON.stringify(value);
  const match = serialized.match(JP_CHAR_REGEX);
  assert.equal(
    match,
    null,
    `${label} leaked Japanese text in EN mode near: ${match ? serialized.slice(Math.max(0, (match.index || 0) - 30), (match.index || 0) + 40) : ''}`
  );
}

function makeSyntheticRoster(): MatchRecord[] {
  const specs: Array<{
    accountId: string;
    hero: string;
    heroId: number;
    result: 'Win' | 'Loss';
    assignedLane: number;
    kills: number;
    deaths: number;
    assists: number;
    souls: number;
    dmg: number;
    obj: number;
    items: string[];
  }> = [
    { accountId: '101', hero: 'ウォーデン (Warden)', heroId: 25, result: 'Win', assignedLane: 1, kills: 12, deaths: 3, assists: 10, souls: 42000, dmg: 38000, obj: 14500, items: ['Boundless Spirit', 'Vampiric Burst', 'Unstoppable'] },
    { accountId: '102', hero: 'ヘイズ (Haze)', heroId: 13, result: 'Win', assignedLane: 1, kills: 11, deaths: 4, assists: 8, souls: 41000, dmg: 41000, obj: 11200, items: ['Ricochet', 'Lucky Shot', 'Leech'] },
    { accountId: '103', hero: 'セブンス (Seven)', heroId: 2, result: 'Win', assignedLane: 4, kills: 8, deaths: 5, assists: 14, souls: 36500, dmg: 32000, obj: 9500, items: ['Escalating Exposure', 'Refresher'] },
    { accountId: '104', hero: 'エイブラムス (Abrams)', heroId: 6, result: 'Win', assignedLane: 4, kills: 6, deaths: 6, assists: 16, souls: 33000, dmg: 25000, obj: 8200, items: ['Healbane', 'Colossus', 'Warp Stone'] },
    { accountId: '105', hero: 'マクギニス (McGinnis)', heroId: 11, result: 'Win', assignedLane: 6, kills: 5, deaths: 4, assists: 12, souls: 35000, dmg: 24000, obj: 18500, items: ['Heroic Aura', 'Titanic Magazine'] },
    { accountId: '106', hero: 'ダイナモ (Dynamo)', heroId: 11, result: 'Win', assignedLane: 6, kills: 4, deaths: 5, assists: 20, souls: 31000, dmg: 19000, obj: 5200, items: ['Healing Nova', 'Rescue Beam', 'Refresher'] },
    { accountId: '201', hero: 'インフェルナス (Infernus)', heroId: 1, result: 'Loss', assignedLane: 1, kills: 9, deaths: 5, assists: 7, souls: 37000, dmg: 35000, obj: 7400, items: ['Leech', 'Toxic Bullets', 'Ricochet'] },
    { accountId: '202', hero: 'ヴィンディクタ (Vindicta)', heroId: 3, result: 'Loss', assignedLane: 1, kills: 8, deaths: 7, assists: 6, souls: 32000, dmg: 29000, obj: 3100, items: ['Sharpshooter', 'Glass Cannon'] },
    { accountId: '203', hero: 'ラッシュ (Lash)', heroId: 31, result: 'Loss', assignedLane: 4, kills: 5, deaths: 9, assists: 8, souls: 28500, dmg: 22000, obj: 2800, items: ['Superior Stamina', 'Boundless Spirit'] },
    { accountId: '204', hero: 'ポケット (Pocket)', heroId: 50, result: 'Loss', assignedLane: 4, kills: 4, deaths: 10, assists: 9, souls: 27000, dmg: 21000, obj: 1900, items: ['Majestic Leap', 'Diviner\'s Kevlar'] },
    { accountId: '205', hero: 'レイス (Wraith)', heroId: 7, result: 'Loss', assignedLane: 6, kills: 6, deaths: 8, assists: 7, souls: 31500, dmg: 27000, obj: 6800, items: ['Shadow Weave', 'Active Reload'] },
    { accountId: '206', hero: 'シヴ (Shiv)', heroId: 19, result: 'Loss', assignedLane: 6, kills: 3, deaths: 11, assists: 6, souls: 25500, dmg: 18500, obj: 2100, items: ['Leech', 'Siphon Bullets'] },
  ];

  return specs.map((s, idx) => ({
    id: `syn-${s.accountId}`,
    orderIndex: 100 - idx,
    timestamp: Date.now() - idx * 60000,
    matchId: '999000111',
    accountId: s.accountId,
    personaName: `Player${s.accountId}`,
    date: '2026-12-17',
    hero: s.hero,
    heroId: s.heroId,
    playerTeam: s.result === 'Win' ? 0 : 1,
    assignedLane: s.assignedLane,
    result: s.result,
    durationSec: 2100,
    duration: 35,
    kills: s.kills,
    deaths: s.deaths,
    assists: s.assists,
    souls: s.souls,
    lastHits: 140 - idx * 3,
    denies: 12,
    playerDamage: s.dmg,
    objectiveDamage: s.obj,
    healing: 4500,
    guardianKills: s.result === 'Win' ? 3 : 1,
    walkerKills: s.result === 'Win' ? 3 : 1,
    flexSlots: s.result === 'Win' ? 3 : 1,
    midBossTokens: s.result === 'Win' ? 2 : 0,
    walkerDestroyTimesS: s.result === 'Win' ? [780, 1080, 1380] : [1320],
    firstGuardianFallSec: 460,
    statsTimeline: [
      { timeStampS: 300, netWorth: Math.round(s.souls * 0.14), creepKills: 30, denies: 4, kills: 1, deaths: 0, bossDamage: 400 },
      { timeStampS: 600, netWorth: Math.round(s.souls * 0.28), creepKills: 65, denies: 7, kills: 2, deaths: 1, bossDamage: 1400 },
      { timeStampS: 1200, netWorth: Math.round(s.souls * 0.58), creepKills: 110, denies: 10, kills: Math.max(1, Math.round(s.kills * 0.5)), deaths: Math.max(1, Math.round(s.deaths * 0.5)), bossDamage: Math.round(s.obj * 0.5) },
      { timeStampS: 2100, netWorth: s.souls, creepKills: 140, denies: 12, kills: s.kills, deaths: s.deaths, bossDamage: s.obj },
    ],
    items: s.items.map((name, i) => ({
      name,
      enName: name,
      slot: i % 2 === 0 ? 'Weapon' : 'Vitality',
      tier: i === 2 ? 4 : 3,
      cost: i === 2 ? 6400 : 3200,
      gameTimeS: 420 + i * 360,
    })),
    memo: '',
  }));
}

test('localize* presenters return exact JA originals and 0 Japanese characters in EN mode', () => {
  const samples = createSampleMatches();
  const roster = makeSyntheticRoster();
  const focus = roster[0];

  // Sample matches check
  for (const m of samples) {
    const diagJa = evaluateMatch(m);
    assert.equal(localizeMatchEvaluation(diagJa, m, 'ja'), diagJa);
    const diagEn = localizeMatchEvaluation(diagJa, m, 'en');
    assertNoJapanese(diagEn, `localizeMatchEvaluation(${m.id})`);

    const buildJa = evaluateItemBuild(m);
    assert.equal(localizeBuildEvaluation(buildJa, 'ja'), buildJa);
    const buildEn = localizeBuildEvaluation(buildJa, 'en');
    assertNoJapanese(buildEn, `localizeBuildEvaluation(${m.id})`);

    const tlJa = computeBuildTimeline(m);
    assert.equal(localizeBuildTimeline(tlJa, 'ja'), tlJa);
    const tlEn = localizeBuildTimeline(tlJa, 'en');
    assertNoJapanese(tlEn, `localizeBuildTimeline(${m.id})`);

    const contribJa = computeMatchContributionAssessment(m, null, diagJa);
    assert.equal(localizeContribution(contribJa, diagJa, m, 'ja'), contribJa);
    const contribEn = localizeContribution(contribJa, diagEn, m, 'en');
    assertNoJapanese(contribEn, `localizeContribution(${m.id})`);
  }

  // Full 12-player roster presenters check
  const diagFocusJa = evaluateMatch(focus, null, roster);
  const diagFocusEn = localizeMatchEvaluation(diagFocusJa, focus, 'en');
  assertNoJapanese(diagFocusEn, 'roster localizeMatchEvaluation');

  const accJa = computeRosterAccountabilityBreakdown(focus, roster);
  assert.equal(localizeAccountability(accJa, 'ja'), accJa);
  const accEn = localizeAccountability(accJa, 'en');
  assertNoJapanese(accEn, 'localizeAccountability');

  const contribRosterEn = localizeContribution(
    computeMatchContributionAssessment(focus, roster, diagFocusJa),
    diagFocusEn,
    focus,
    'en'
  );
  assertNoJapanese(contribRosterEn, 'roster localizeContribution');

  const countersJa = analyzeEnemyTeamCounters(focus, roster);
  assert.equal(localizeEnemyCounters(countersJa, 'ja'), countersJa);
  const countersEn = localizeEnemyCounters(countersJa, 'en');
  assert.ok(countersEn.length > 0);
  assertNoJapanese(countersEn, 'localizeEnemyCounters');

  const compJa = computeTeamCompositionAnalysis(focus, roster);
  assert.equal(localizeTeamComposition(compJa, 'ja'), compJa);
  const compEn = localizeTeamComposition(compJa, 'en');
  assertNoJapanese(compEn, 'localizeTeamComposition');

  const laneJa = computeLaneMatchupComparison(focus, roster);
  assert.equal(localizeLaneMatchup(laneJa, 'ja'), laneJa);
  const laneEn = localizeLaneMatchup(laneJa, 'en');
  assertNoJapanese(laneEn, 'localizeLaneMatchup');

  const matchTlJa = computeMatchTimelineComparison(focus, roster);
  assert.equal(localizeMatchTimeline(matchTlJa, 'ja'), matchTlJa);
  const matchTlEn = localizeMatchTimeline(matchTlJa, 'en');
  assertNoJapanese(matchTlEn, 'localizeMatchTimeline');
});

test('EN accountability & contribution copy uses constructive non-toxic phrasing', () => {
  const roster = makeSyntheticRoster();
  const worstLoser = roster[roster.length - 1]; // Shiv 3/11/6 on losing team
  const diagJa = evaluateMatch(worstLoser, null, roster);
  const diagEn = localizeMatchEvaluation(diagJa, worstLoser, 'en');
  const accEn = localizeAccountability(computeRosterAccountabilityBreakdown(worstLoser, roster), 'en')!;
  const contribEn = localizeContribution(
    computeMatchContributionAssessment(worstLoser, roster, diagJa),
    diagEn,
    worstLoser,
    'en'
  );

  // Confirm JA original strings are untouched
  const accJa = computeRosterAccountabilityBreakdown(worstLoser, roster)!;
  assert.equal(accJa.lossCulprits[0].roleLabel, '敗戦最大戦犯');

  // Confirm EN uses constructive labels and omits harsh blame terms
  assert.equal(accEn.lossCulprits[0].roleLabel, 'Biggest Struggle');
  const serializedEn = JSON.stringify({ accEn, contribEn, diagEn });
  for (const banned of [/\bCulprit\b/i, /\bLiability\b/i, /\bLiabilities\b/i, /\bBlame\b/i, /\bWeak Link\b/i, /\bCarried\b/i, /\bDifficult Teammates\b/i]) {
    assert.equal(banned.test(serializedEn), false, `EN copy should not contain harsh wording matching ${banned}`);
  }
});

test('formatHeroShortNameForLang and getItemQuickTooltipInfo work cleanly in JA and EN', async () => {
  const { formatHeroShortNameForLang } = await import('./index');
  const { getItemQuickTooltipInfo } = await import('../utils/itemGuide');

  assert.equal(formatHeroShortNameForLang('ウォーデン (Warden)', 'ja'), 'ウォーデン');
  assert.equal(formatHeroShortNameForLang('ウォーデン (Warden)', 'en'), 'Warden');
  assert.equal(formatHeroShortNameForLang('ナース・ハロウ (Nurse Harrow)', 'ja'), 'ナース・ハロウ');

  const tipJa = getItemQuickTooltipInfo({
    name: 'オープニングラウンド (Opening Rounds)',
    slot: 'weapon',
    cost: 1600,
    lang: 'ja',
  });
  assert.equal(tipJa.jaName, 'オープニングラウンド');
  assert.equal(tipJa.enName, 'Opening Rounds');
  assert.ok(tipJa.summary.length > 10);

  const tipEn = getItemQuickTooltipInfo({
    name: 'オープニングラウンド (Opening Rounds)',
    slot: 'weapon',
    cost: 1600,
    lang: 'en',
  });
  assert.equal(tipEn.enName, 'Opening Rounds');
  assertNoJapanese({ summary: tipEn.summary, buyTiming: tipEn.buyTiming }, 'getItemQuickTooltipInfo(en)');

  const fallbackEn = getItemQuickTooltipInfo({
    name: '謎のテスト装備 (Mystery Item)',
    slot: 'vitality',
    tier: 3,
    cost: 3200,
    isActive: true,
    lang: 'en',
  });
  assertNoJapanese({ summary: fallbackEn.summary, buyTiming: fallbackEn.buyTiming }, 'getItemQuickTooltipInfo(en fallback)');
});

test('localizeEnemyCounters translates item, healing, and high-output triggers cleanly in EN', () => {
  const sampleThreats = [
    {
      id: 'sustain',
      threatTitle: '高回復・サステイン',
      severity: 'high' as const,
      triggerSummary: 'ワーデン などの回復が脅威',
      matchedEnemies: [
        {
          hero: 'ウォーデン (Warden)',
          personaName: 'EnemyWarden',
          triggers: [
            'サイフォンブレット (Siphon Bullets)',
            '回復 22,560',
            '高火力/影響 (926Dmg/分 · 56,953)',
          ],
        },
      ],
      counters: [],
    },
  ] as Parameters<typeof localizeEnemyCounters>[0];

  assert.equal(localizeEnemyCounters(sampleThreats, 'ja'), sampleThreats);
  const en = localizeEnemyCounters(sampleThreats, 'en');
  assert.deepEqual(en[0].matchedEnemies[0].triggers, [
    'Siphon Bullets',
    'Healing 22,560',
    'High Output (926 Dmg/m · 56,953)',
  ]);
  assertNoJapanese(en, 'localizeEnemyCounters(triggers)');
});


