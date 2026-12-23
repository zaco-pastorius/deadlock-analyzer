import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMatchRadar,
  computeObjectiveSpeed,
  computeRecentAverageRadar,
  computeSlotLoadout,
  extractObjectiveFieldsFromMetadata,
  moveSlotItem,
} from './objectives';
import {
  exportMatchesBackupJson,
  mergeImportedMatches,
  parseMatchesBackupJson,
} from './storage';
import { buildCoachingPrompt, evaluateMatch } from './deadlockLogic';
import { createSampleMatches } from '../data/sampleMatches';

test('extractObjectiveFieldsFromMetadata parses enemy Walkers, Guardians, Mid Boss, and Patron Phase 2', () => {
  const objectives = [
    { team_objective_id: 1, team: 0, destroyed_time_s: 300 },
    { team_objective_id: 3, team: 0, destroyed_time_s: 420 },
    { team_objective_id: 5, team: 0, destroyed_time_s: 900 },
    { team_objective_id: 7, team: 0, destroyed_time_s: 1200 },
    { team_objective_id: 9, team: 0, destroyed_time_s: 1680 },
    { team_objective_id: 5, team: 1, destroyed_time_s: 1100 },
  ];
  const midBoss = [
    { team_killed: 1, team_claimed: 1, destroyed_time_s: 1150 },
    { team_killed: 1, team_claimed: 0, destroyed_time_s: 1600 },
  ];

  const res = extractObjectiveFieldsFromMetadata(objectives, midBoss, 1);
  assert.ok(res);
  assert.equal(res.guardianKills, 2);
  assert.equal(res.walkerKills, 2);
  assert.deepEqual(res.walkerDestroyTimesS, [900, 1200]);
  assert.equal(res.midBossTokens, 1);
  assert.equal(res.patronFinalFormTimeS, 1680);
  assert.equal(res.ownWalkersLost, 1);
});

test('computeSlotLoadout maps 9 Base + 3 Flex slots and moveSlotItem swaps unlocked slots only', () => {
  const sample = createSampleMatches()[0]; // 11 active items, walkerKills = 2
  const lo = computeSlotLoadout(sample);
  assert.equal(lo.flexSlots, 2);
  assert.equal(lo.activeCount, 11);
  assert.equal(lo.emptyBase, 0);
  assert.equal(lo.filledFlex, 2);
  assert.equal(lo.cells[9].locked, false);
  assert.equal(lo.cells[10].locked, false);
  assert.equal(lo.cells[11].locked, true);

  // Moving into locked Flex 3 must return null
  assert.equal(moveSlotItem(sample, 0, 11), null);
  // Swapping Base #1 (0) and Flex 1 (9) must swap cleanly
  const swapped = moveSlotItem(sample, 0, 9);
  assert.ok(swapped);
  const lo2 = computeSlotLoadout({ ...sample, slotLayout: swapped });
  assert.equal(lo2.cells[0].item?.name, lo.cells[9].item?.name);
  assert.equal(lo2.cells[9].item?.name, lo.cells[0].item?.name);
});

test('computeObjectiveSpeed, computeMatchRadar, and buildCoachingPrompt include Walker/Flex/MidBoss metrics', () => {
  const sample = createSampleMatches()[1]; // 3 Walkers, 2 Mid Boss, Patron 1740s
  const speed = computeObjectiveSpeed(sample);
  assert.equal(speed.available, true);
  assert.equal(speed.walkerKills, 3);
  assert.ok(speed.score >= 70);

  const diag = evaluateMatch(sample);
  const radar = computeMatchRadar(sample, diag);
  assert.equal(radar.length, 5);
  assert.equal(radar[4].key, 'speed');
  assert.equal(radar[4].available, true);

  const prompt = buildCoachingPrompt(sample, diag);
  assert.match(prompt, /敵Walker破壊数: 3本 \(Flexスロット解放数: 3枠\)/);
  assert.match(prompt, /Midボス\(Rejuvenator\)獲得数: 2回/);
  assert.match(prompt, /敵Guardian破壊数: 3本/);
});

test('computeRecentAverageRadar returns null below 2 matches and computes exact averages', () => {
  const samples = createSampleMatches();
  assert.equal(computeRecentAverageRadar([], evaluateMatch), null);
  assert.equal(computeRecentAverageRadar([samples[0]], evaluateMatch), null);

  const avg2 = computeRecentAverageRadar(samples, evaluateMatch, 2);
  assert.ok(avg2);
  assert.equal(avg2.sampleSize, 2);
  const r0 = computeMatchRadar(samples[0], evaluateMatch(samples[0]));
  const r1 = computeMatchRadar(samples[1], evaluateMatch(samples[1]));
  for (let i = 0; i < 5; i += 1) {
    assert.equal(avg2.axes[i].key, r0[i].key);
    assert.equal(avg2.axes[i].score, Math.round((r0[i].score + r1[i].score) / 2));
  }
});

test('exportMatchesBackupJson, parseMatchesBackupJson, and mergeImportedMatches round-trip and deduplicate cleanly', () => {
  const samples = createSampleMatches();
  const json = exportMatchesBackupJson(samples.slice(0, 3), '12345678');
  const parsed = parseMatchesBackupJson(json, {}, {});
  assert.equal(parsed.accountId, '12345678');
  assert.equal(parsed.matches.length, 3);

  // Merge existing 2 + incoming 3 -> 2 updated, 1 added (total 3)
  const { merged, addedCount, updatedCount } = mergeImportedMatches(
    samples.slice(0, 2),
    parsed.matches
  );
  assert.equal(merged.length, 3);
  assert.equal(addedCount, 1);
  assert.equal(updatedCount, 2);

  // Supports raw match arrays as well
  const parsedArray = parseMatchesBackupJson(JSON.stringify(samples.slice(3, 5)), {}, {});
  assert.equal(parsedArray.matches.length, 2);
  assert.equal(parsedArray.accountId, undefined);

  assert.throws(() => parseMatchesBackupJson('{bad json', {}, {}), /Invalid JSON/);
  assert.throws(() => parseMatchesBackupJson('{"matches":[]}', {}, {}), /No match records/);
});

test('computeSlotLoadout separates 4 Holiday Broker items without overflowing the 12 regular slots', () => {
  const sample = createSampleMatches()[0];
  const regular12 = Array.from({ length: 12 }, (_, idx) => ({
    id: 9000 + idx,
    name: `テスト装備${idx + 1} (Test Item ${idx + 1})`,
    slot: idx % 3 === 0 ? 'weapon' : idx % 3 === 1 ? 'vitality' : 'spirit',
    tier: 3,
    cost: 3200,
    buyTimeS: 600 + idx * 60,
  }));
  const broker4 = [
    { id: 1761002877, name: '石炭のかたまり (Lump of Coal)', className: 'upgrade_lump_of_coal', slot: 'weapon', tier: 1, cost: 0, isActive: true, isBroker: true, buyTimeS: 420 },
    { id: 2970038317, name: 'プレゼント交換 (Gift Exchange)', className: 'upgrade_gift_exchange', slot: 'vitality', tier: 2, cost: 0, isActive: true, isBroker: true, buyTimeS: 840 },
    { id: 471745408, name: 'シークレットサンタ (Secret Santa)', className: 'upgrade_secret_santa', slot: 'weapon', tier: 3, cost: 0, isActive: false, isBroker: true, buyTimeS: 1260 },
    { id: 2090559952, name: 'スノードームを振れ (Shake The Globe)', className: 'upgrade_shake_the_globe', slot: 'spirit', tier: 4, cost: 0, isActive: true, isBroker: true, buyTimeS: 1680 },
  ];
  const match = { ...sample, walkerKills: 3, items: [...regular12, ...broker4] };
  const lo = computeSlotLoadout(match);
  assert.equal(lo.activeCount, 12);
  assert.equal(lo.overflow.length, 0);
  assert.equal(lo.brokerItems.length, 4);
  assert.equal(lo.filledFlex, 3);
});

