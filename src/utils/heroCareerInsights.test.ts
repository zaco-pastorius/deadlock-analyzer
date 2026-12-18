import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleCareerHeroStats, createSampleMatches } from '../data/sampleMatches.ts';
import { analyzeHeroCareer, buildCareerRowsFromMatches } from './heroCareerInsights.ts';

const JP_CHAR_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;

test('buildCareerRowsFromMatches aggregates matches sorted by games desc', () => {
  const matches = createSampleMatches();
  const rows = buildCareerRowsFromMatches(matches);
  assert.ok(rows.length >= 4);
  // Warden has 2 games in sampleMatches, should be first
  assert.equal(rows[0].heroId, 25);
  assert.equal(rows[0].games, 2);
  assert.equal(rows[0].source, 'loaded');
  assert.ok(rows[0].avgSpm > 0);
  assert.ok(rows[0].deathsPer10 >= 0);
  assert.ok(rows[0].lhPerMin > 0);
});

test('analyzeHeroCareer classifies aggressive high-death career hero and gives survival advice', () => {
  const sampleCareer = createSampleCareerHeroStats();
  const infernus = sampleCareer.find((r) => r.heroId === 1)!;
  assert.ok(infernus);

  const reportJa = analyzeHeroCareer({
    row: infernus,
    recentMatches: createSampleMatches(),
    lang: 'ja',
  });

  assert.equal(reportJa.confidenceTier, 'high');
  assert.equal(reportJa.metrics.length, 6);
  assert.ok(reportJa.strengths.length >= 1);
  assert.ok(reportJa.weaknesses.length >= 1);
  assert.equal(reportJa.adviceList.length, 3);
  assert.match(reportJa.playstyleTitle, /ハイリスク|前出/);
  // Infernus is not in the 5 loaded sample matches -> recentForm should be null
  assert.equal(reportJa.recentForm, null);
  assert.ok(reportJa.aiCoachingPrompt.includes('インフェルナス'));
});

test('analyzeHeroCareer computes career vs recent form when hero appears in recent loaded matches', () => {
  const sampleCareer = createSampleCareerHeroStats();
  const warden = sampleCareer.find((r) => r.heroId === 25)!;
  const recentMatches = createSampleMatches();

  const report = analyzeHeroCareer({
    row: warden,
    recentMatches,
    lang: 'ja',
  });

  assert.ok(report.recentForm !== null);
  assert.equal(report.recentForm!.recentGames, 2);
  assert.ok(report.recentForm!.summary.includes('直近2戦'));
});

test('analyzeHeroCareer produces zero Japanese characters in EN mode across all sample heroes', () => {
  const sampleCareer = createSampleCareerHeroStats();
  const recentMatches = createSampleMatches();

  for (const row of sampleCareer) {
    const reportEn = analyzeHeroCareer({
      row,
      recentMatches,
      lang: 'en',
    });

    const textsToCheck: string[] = [
      reportEn.roleLabel,
      reportEn.roleShortLabel,
      reportEn.combatStyleLabel,
      reportEn.siegeCapabilityLabel,
      reportEn.confidenceLabel,
      reportEn.playstyleTitle,
      reportEn.playstyleSummary,
      ...reportEn.metrics.flatMap((m) => [m.label, m.playerValueText, m.benchmarkValueText]),
      ...reportEn.strengths,
      ...reportEn.weaknesses,
      ...reportEn.adviceList.flatMap((a) => [a.title, a.detail]),
      reportEn.aiCoachingPrompt,
    ];
    if (reportEn.recentForm) {
      textsToCheck.push(reportEn.recentForm.summary);
    }

    for (const t of textsToCheck) {
      assert.ok(!JP_CHAR_RE.test(t), `Japanese text leaked in EN mode for ${row.hero}: "${t}"`);
    }
  }
});
