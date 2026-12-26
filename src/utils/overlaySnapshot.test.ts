import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchRecord } from '../types/deadlock';
import { buildOverlaySnapshot } from './overlaySnapshot';

const JA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;

function makeMatch(overrides: Partial<MatchRecord>): MatchRecord {
  return {
    id: overrides.id || 'm1',
    matchId: overrides.matchId || '1001',
    orderIndex: overrides.orderIndex ?? 100,
    timestamp: overrides.timestamp ?? Date.now(),
    date: '2026-12-26',
    heroId: overrides.heroId ?? 13,
    hero: overrides.hero || 'ヘイズ (Haze)',
    result: overrides.result || 'Win',
    durationSec: overrides.durationSec ?? 1800,
    duration: overrides.duration ?? 30,
    kills: overrides.kills ?? 8,
    deaths: overrides.deaths ?? 4,
    assists: overrides.assists ?? 10,
    souls: overrides.souls ?? 34000,
    lastHits: overrides.lastHits ?? 120,
    denies: overrides.denies ?? 5,
    playerDamage: overrides.playerDamage ?? 28000,
    objectiveDamage: overrides.objectiveDamage ?? 6000,
    healing: overrides.healing ?? 3500,
    items: overrides.items || [],
    memo: '',
  };
}

test('buildOverlaySnapshot handles empty match list gracefully', () => {
  const snap = buildOverlaySnapshot({ matches: [], now: 1700000000000 });
  assert.equal(snap.todayWins, 0);
  assert.equal(snap.todayLosses, 0);
  assert.equal(snap.todayWinRatePct, null);
  assert.equal(snap.streakType, 'none');
  assert.equal(snap.streakCount, 0);
  assert.equal(snap.latestMatch, null);
  assert.equal(snap.reflectionJa, null);
  assert.equal(snap.reflectionEn, null);
});

test('buildOverlaySnapshot computes today W/L, win/loss streak, and latest reflection cleanly', () => {
  const now = new Date(2026, 11, 26, 15, 0, 0).getTime();
  const earlierToday = new Date(2026, 11, 26, 10, 0, 0).getTime();
  const yesterday = new Date(2026, 11, 25, 22, 0, 0).getTime();

  const matches: MatchRecord[] = [
    makeMatch({ id: 'm1', matchId: '101', timestamp: now - 1000, result: 'Win', heroId: 13, hero: 'ヘイズ (Haze)', kills: 11, deaths: 3, assists: 9 }),
    makeMatch({ id: 'm2', matchId: '102', timestamp: earlierToday, result: 'Win', heroId: 1, hero: 'インファーナス (Infernus)' }),
    makeMatch({ id: 'm3', matchId: '103', timestamp: yesterday, result: 'Loss', heroId: 6, hero: 'エイブラムス (Abrams)' }),
  ];

  const snap = buildOverlaySnapshot({
    matches,
    heroImageMap: { 13: 'https://assets.deadlock-api.com/haze.webp' },
    now,
  });

  assert.equal(snap.todayWins, 2);
  assert.equal(snap.todayLosses, 0);
  assert.equal(snap.todayWinRatePct, 100);
  assert.equal(snap.streakType, 'win');
  assert.equal(snap.streakCount, 2);
  assert.equal(snap.latestMatch?.heroNameEn, 'Haze');
  assert.equal(snap.latestMatch?.heroNameJa, 'ヘイズ');
  assert.equal(snap.latestMatch?.heroImageUrl, 'https://assets.deadlock-api.com/haze.webp');
  assert.ok(snap.reflectionJa && snap.reflectionJa.length > 0);
  assert.ok(snap.reflectionEn && snap.reflectionEn.length > 0);
  assert.equal(JA_REGEX.test(snap.reflectionEn || ''), false, `EN reflection leaked JA: ${snap.reflectionEn}`);
  assert.equal(JA_REGEX.test(snap.reflectionSourceEn || ''), false, `EN source leaked JA: ${snap.reflectionSourceEn}`);
  for (const title of snap.latestMatch?.titlesEn || []) {
    assert.equal(JA_REGEX.test(title), false, `EN title leaked JA: ${title}`);
  }
});

test('buildOverlaySnapshot tracks loss streaks accurately', () => {
  const now = new Date(2026, 11, 26, 15, 0, 0).getTime();
  const matches: MatchRecord[] = [
    makeMatch({ id: 'l1', matchId: '201', timestamp: now - 1000, result: 'Loss', deaths: 12 }),
    makeMatch({ id: 'l2', matchId: '202', timestamp: now - 5000, result: 'Loss', deaths: 10 }),
    makeMatch({ id: 'l3', matchId: '203', timestamp: now - 9000, result: 'Win' }),
  ];

  const snap = buildOverlaySnapshot({ matches, now });
  assert.equal(snap.todayWins, 1);
  assert.equal(snap.todayLosses, 2);
  assert.equal(snap.todayWinRatePct, 33.3);
  assert.equal(snap.streakType, 'loss');
  assert.equal(snap.streakCount, 2);
});
