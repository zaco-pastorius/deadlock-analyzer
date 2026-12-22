import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMatchContributionAssessment,
  computeRosterAccountabilityBreakdown,
  evaluateMatch,
} from './deadlockLogic.ts';
import {
  localizeAccountability,
  localizeContribution,
  localizeMatchEvaluation,
} from '../i18n/localizeAnalysis.ts';
import {
  buildSpotlightXShareIntentUrl,
  generateMatchShareCard,
  generateSpotlightShareCard,
} from './shareCardGenerator.ts';
import type { MatchRecord } from '../types/deadlock.ts';

function makePlayer(overrides: Partial<MatchRecord> & { id: string; accountId: string; hero: string; result: 'Win' | 'Loss' }): MatchRecord {
  return {
    matchId: '999888777',
    heroId: null,
    source: 'api',
    orderIndex: 1,
    timestamp: Date.now(),
    duration: 32,
    durationSec: 1920,
    kills: 5,
    deaths: 5,
    assists: 8,
    souls: 32000,
    lastHits: 120,
    denies: 5,
    playerDamage: 24000,
    objectiveDamage: 4500,
    healing: 4000,
    items: [],
    memo: '',
    date: '2026-12-22',
    ...overrides,
  };
}

function makeSampleRoster(): MatchRecord[] {
  return [
    // Winning team
    makePlayer({ id: 'w1', accountId: '101', personaName: 'CarryAlice', hero: 'ヘイズ (Haze)', result: 'Win', kills: 15, deaths: 2, assists: 11, souls: 46000, playerDamage: 52000, objectiveDamage: 14000 }),
    makePlayer({ id: 'w2', accountId: '102', personaName: 'PushBob', hero: 'マクギニス (McGinnis)', result: 'Win', kills: 6, deaths: 3, assists: 14, souls: 41000, playerDamage: 30000, objectiveDamage: 22000 }),
    makePlayer({ id: 'w3', accountId: '103', personaName: 'MidCarol', hero: 'セブン (Seven)', result: 'Win', kills: 8, deaths: 4, assists: 10, souls: 38000, playerDamage: 34000, objectiveDamage: 7000 }),
    makePlayer({ id: 'w4', accountId: '104', personaName: 'TankDan', hero: 'エイブラムス (Abrams)', result: 'Win', kills: 5, deaths: 5, assists: 15, souls: 34000, playerDamage: 25000, objectiveDamage: 5000 }),
    makePlayer({ id: 'w5', accountId: '105', personaName: 'SupEve', hero: 'ダイナモ (Dynamo)', result: 'Win', kills: 3, deaths: 4, assists: 18, souls: 31000, playerDamage: 19000, objectiveDamage: 4000 }),
    makePlayer({ id: 'w6', accountId: '106', personaName: 'QuietFrank', hero: 'ビーバップ (Bebop)', result: 'Win', kills: 1, deaths: 11, assists: 3, souls: 23000, playerDamage: 9000, objectiveDamage: 600 }),
    // Losing team
    makePlayer({ id: 'l1', accountId: '201', personaName: 'HeroGrace', hero: 'ウォーデン (Warden)', result: 'Loss', kills: 12, deaths: 3, assists: 8, souls: 43000, playerDamage: 47000, objectiveDamage: 12000 }),
    makePlayer({ id: 'l2', accountId: '202', personaName: 'SolidHeidi', hero: 'インフェルナス (Infernus)', result: 'Loss', kills: 8, deaths: 4, assists: 9, souls: 37000, playerDamage: 36000, objectiveDamage: 7500 }),
    makePlayer({ id: 'l3', accountId: '203', personaName: 'OkIvan', hero: 'ポケット (Pocket)', result: 'Loss', kills: 5, deaths: 6, assists: 7, souls: 31000, playerDamage: 24000, objectiveDamage: 3500 }),
    makePlayer({ id: 'l4', accountId: '204', personaName: 'AvgJudy', hero: 'レディ・ガイスト (Lady Geist)', result: 'Loss', kills: 4, deaths: 7, assists: 6, souls: 29000, playerDamage: 22000, objectiveDamage: 2800 }),
    makePlayer({ id: 'l5', accountId: '205', personaName: 'StrugKen', hero: 'ラッシュ (Lash)', result: 'Loss', kills: 2, deaths: 10, assists: 4, souls: 24000, playerDamage: 13000, objectiveDamage: 900 }),
    makePlayer({ id: 'l6', accountId: '206', personaName: 'FeedLeo', hero: 'ビンディクタ (Vindicta)', result: 'Loss', kills: 1, deaths: 14, assists: 2, souls: 20000, playerDamage: 8500, objectiveDamage: 400 }),
  ];
}

function installMockCanvas() {
  const drawnTexts: string[] = [];
  const origDoc = globalThis.document;
  const mockCtx = {
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    fillRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arcTo: () => {},
    closePath: () => {},
    fill: () => {},
    stroke: () => {},
    save: () => {},
    restore: () => {},
    setLineDash: () => {},
    measureText: (text: string) => ({ width: text.length * 8 }),
    fillText: (text: string, x: number, y: number) => {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), `Expected finite coords for "${text}"`);
      drawnTexts.push(String(text));
    },
  };
  (globalThis as Record<string, unknown>).document = {
    createElement: (tag: string) => {
      assert.equal(tag, 'canvas');
      return {
        width: 0,
        height: 0,
        getContext: () => mockCtx,
        toBlob: (cb: (b: Blob) => void) => cb(new Blob(['png'], { type: 'image/png' })),
        toDataURL: () => 'data:image/png;base64,AAAA',
      };
    },
  };
  return {
    drawnTexts,
    restore: () => {
      (globalThis as Record<string, unknown>).document = origDoc;
    },
  };
}

test('generateSpotlightShareCard hides player names and Match ID by default (hero-only mode) and includes them when enabled', async () => {
  const roster = makeSampleRoster();
  const focus = roster[6]; // HeroGrace (Warden, top resister on Loss)
  const accJa = computeRosterAccountabilityBreakdown(focus, roster)!;
  assert.ok(accJa);

  const mock = installMockCanvas();
  try {
    const anonRes = await generateSpotlightShareCard({
      match: focus,
      accountability: accJa,
      lang: 'ja',
      includeIdentity: false,
      siteHost: 'dlaz.win',
    });
    assert.equal(anonRes.filename, 'deadlock-spotlight-999888777.png');
    const joinedAnon = mock.drawnTexts.join('\n');
    assert.match(joinedAnon, /勝因・敗因 ＆ 抗戦スポットライト/);
    assert.match(joinedAnon, /勝利側：勝利の立役者 TOP/);
    assert.match(joinedAnon, /敗北側：主な敗因・負荷ワースト/);
    assert.match(joinedAnon, /抗戦MVP/);
    assert.ok(!joinedAnon.includes('誰のおかげ') && !joinedAnon.includes('誰のせい'));
    assert.ok(!joinedAnon.includes('CarryAlice'), 'Anon mode must hide win MVP player name');
    assert.ok(!joinedAnon.includes('FeedLeo'), 'Anon mode must hide culprit player name');
    assert.ok(!joinedAnon.includes('999888777'), 'Anon mode must hide Match ID');

    mock.drawnTexts.length = 0;
    await generateSpotlightShareCard({
      match: focus,
      accountability: accJa,
      lang: 'ja',
      includeIdentity: true,
      siteHost: 'dlaz.win',
    });
    const joinedFull = mock.drawnTexts.join('\n');
    assert.match(joinedFull, /CarryAlice/);
    assert.match(joinedFull, /FeedLeo/);
    assert.match(joinedFull, /Match #999888777/);
  } finally {
    mock.restore();
  }
});

test('generateSpotlightShareCard and buildSpotlightXShareIntentUrl have zero Japanese characters and constructive tone in EN mode', async () => {
  const roster = makeSampleRoster();
  const focus = roster[6];
  const accEn = localizeAccountability(computeRosterAccountabilityBreakdown(focus, roster), 'en')!;
  assert.ok(accEn);

  const mock = installMockCanvas();
  try {
    await generateSpotlightShareCard({
      match: focus,
      accountability: accEn,
      lang: 'en',
      includeIdentity: false,
      siteHost: 'dlaz.win',
    });
    const joinedEn = mock.drawnTexts.join('\n');
    assert.match(joinedEn, /Match Impact Spotlight/);
    assert.match(joinedEn, /Top Win Drivers/);
    assert.match(joinedEn, /Loss Factors & Tough Matchups/);
    assert.match(joinedEn, /LOSING SIDE STANDOUTS/);
    assert.ok(!/[\u3040-\u30ff\u3400-\u9faf]/.test(joinedEn), `EN spotlight card leaked Japanese:\n${joinedEn}`);

    const xUrl = buildSpotlightXShareIntentUrl({
      match: focus,
      accountability: accEn,
      lang: 'en',
      shareUrl: 'https://dlaz.win',
    });
    const textParam = new URL(xUrl).searchParams.get('text') || '';
    assert.ok(!/[\u3040-\u30ff\u3400-\u9faf]/.test(textParam), `EN X intent leaked Japanese: ${textParam}`);
    assert.match(textParam, /Top Win Driver/);
    assert.match(textParam, /Top Losing Effort/);
  } finally {
    mock.restore();
  }
});

test('generateMatchShareCard renders earned match titles in JA and has zero Japanese in EN mode', async () => {
  const roster = makeSampleRoster();
  const focus = roster[5]; // QuietFrank (Bebop 1/11/3 Win -> tombstone_win)
  const rawDiag = evaluateMatch(focus, null, roster);
  const rawContrib = computeMatchContributionAssessment(focus, roster, rawDiag, null);

  const diagJa = localizeMatchEvaluation(rawDiag, focus, 'ja');
  const contribJa = localizeContribution(rawContrib, rawDiag, focus, 'ja');
  const diagEn = localizeMatchEvaluation(rawDiag, focus, 'en');
  const contribEn = localizeContribution(rawContrib, rawDiag, focus, 'en');

  const mock = installMockCanvas();
  try {
    await generateMatchShareCard({
      match: focus,
      diag: diagJa,
      contribution: contribJa,
      matchTitles: [
        {
          id: 'tombstone_win',
          scope: 'match',
          iconKey: 'tombstone_win',
          tone: 'weapon',
          label: '観戦席から勝利',
          subtitle: 'デス画面のベンチから味方のキャリーを特等席で観戦している間に勝利！結果オーライ！',
          condition: '勝利かつ11デス',
          priority: 95,
        },
      ],
      lang: 'ja',
      includeIdentity: false,
      siteHost: 'dlaz.win',
    });
    const joinedJa = mock.drawnTexts.join('\n');
    assert.match(joinedJa, /獲得称号/);
    assert.match(joinedJa, /観戦席から勝利/);

    mock.drawnTexts.length = 0;
    await generateMatchShareCard({
      match: focus,
      diag: diagEn,
      contribution: contribEn,
      matchTitles: [
        {
          id: 'tombstone_win',
          scope: 'match',
          iconKey: 'tombstone_win',
          tone: 'weapon',
          label: 'Benchwarmer Win',
          subtitle: 'Watched the squad seal the Patron from the respawn bench. A win is a win!',
          condition: 'Win with 11 deaths',
          priority: 95,
        },
      ],
      lang: 'en',
      includeIdentity: false,
      siteHost: 'dlaz.win',
    });
    const joinedEn = mock.drawnTexts.join('\n');
    assert.match(joinedEn, /EARNED TITLES/);
    assert.match(joinedEn, /Benchwarmer Win/);
    assert.ok(!/[\u3040-\u30ff\u3400-\u9faf]/.test(joinedEn), `EN diagnosis card leaked Japanese:\n${joinedEn}`);
  } finally {
    mock.restore();
  }
});
