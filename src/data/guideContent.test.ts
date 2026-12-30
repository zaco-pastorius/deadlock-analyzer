import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILTIN_HEROES } from './heroes';
import * as leave from './leaveLaneData';
import { getMacroGuideData } from './macroGuideData';
import * as playbook from './macroPlaybookData';
import * as micro from './microGuideData';
import * as detail from './objectiveDetailData';

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff]/;

function collectEnglish(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((item) => collectEnglish(item, out));
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.en === 'string' && typeof record.ja === 'string') out.push(record.en);
    else Object.values(record).forEach((item) => collectEnglish(item, out));
  }
  return out;
}

test('guide English text contains no Japanese characters', () => {
  const english = [...collectEnglish({ ...detail }), ...collectEnglish({ ...micro }), ...collectEnglish({ ...leave }), ...collectEnglish({ ...playbook })];
  assert.ok(english.length > 100);
  for (const text of english) assert.doesNotMatch(text, JAPANESE, text);
  assert.doesNotMatch(JSON.stringify(getMacroGuideData('en')), JAPANESE);
});

test('Japanese and English macro data cover the same entries', () => {
  const ja = getMacroGuideData('ja');
  const en = getMacroGuideData('en');
  assert.deepEqual(ja.milestones.map((m) => [m.id, m.minute]), en.milestones.map((m) => [m.id, m.minute]));
  assert.deepEqual(ja.objectives.map((o) => [o.id, o.firstSpawnMin]), en.objectives.map((o) => [o.id, o.firstSpawnMin]));
  assert.deepEqual(
    ja.soulSharingTiers.map((s) => [s.players, s.perPlayerPct, s.teamTotalPct]),
    en.soulSharingTiers.map((s) => [s.players, s.perPlayerPct, s.teamTotalPct])
  );
});

test('soul sharing totals equal per-player share times headcount', () => {
  for (const tier of getMacroGuideData('ja').soulSharingTiers) {
    assert.equal(tier.teamTotalPct, tier.perPlayerPct * tier.players);
  }
});

test('bridge buff values scale from 5:00 to 40:00 and clamp outside', () => {
  const health = detail.BRIDGE_BUFFS.find((b) => b.key === 'survival')!.effects[0];
  assert.equal(detail.formatBridgeBuffValue(health, 0), '+200');
  assert.equal(detail.formatBridgeBuffValue(health, 5), '+200');
  assert.equal(detail.formatBridgeBuffValue(health, 22.5), '+475');
  assert.equal(detail.formatBridgeBuffValue(health, 60), '+750');
});

test('timed objective rewards follow the game formulas', () => {
  assert.equal(detail.getMidBossHp(20), 17500);
  assert.equal(detail.getUrnSouls(5), null);
  assert.equal(detail.getUrnSouls(15), 1300);
  assert.equal(detail.getRiftSouls(10), 1482);
  assert.equal(detail.getRiftSouls(20), 3036);
});

test('stamina hero lists use registered hero names', () => {
  const names = new Set(BUILTIN_HEROES.map((h) => h.en));
  for (const name of [...micro.STAMINA_TWO_HEROES, ...micro.STAMINA_FOUR_HEROES]) assert.ok(names.has(name), name);
});

test('objective worth compares per-player souls with a solo wave', () => {
  assert.equal(detail.getWaveSouls(10), 480);
  const worth = Object.fromEntries(detail.OBJECTIVE_WORTH.map((o) => [o.id, o]));
  assert.equal(worth['soul-urn'].soulsPerReceiver(10), 950);
  assert.equal(worth['soul-urn'].soulsPerReceiver(5), null);
  // 実戦データの gold_treasure でも、最初の裂け目は 1人 247 だった
  assert.equal(worth['unstable-rift'].soulsPerReceiver(11), 247);
  assert.equal(worth['mid-boss'].teamSouls(20), 4040);
});

test('text claims about giving up waves hold at every selectable time', () => {
  for (const minute of detail.BUFF_TIME_OPTIONS) {
    const urn = detail.getUrnSouls(minute);
    if (urn === null) continue;
    const wave = detail.getWaveSouls(minute);
    assert.ok(urn > wave * 1.9, `solo runner profits at ${minute}`);
    if (minute <= 20) assert.ok(urn < wave * 3, `three escorts lose at ${minute}`);
  }
});

test('permanent buff tier follows the 10:00 and 30:00 steps', () => {
  assert.deepEqual([0, 9, 10, 29, 30].map(detail.getPermanentBuffTier), [0, 0, 1, 1, 2]);
});

test('leaving lane compares the reward with missed waves and lost towers', () => {
  const spec = (id: string) => detail.OBJECTIVE_WORTH.find((o) => o.id === id)!;
  const base = {
    objective: spec('soul-urn'),
    minute: 10,
    missedWaves: 2,
    partnerStays: true,
    otherEmptyLanes: 0,
    towerLost: 'none',
  } as const;
  const totals = (input: leave.LeaveLaneInput) => {
    const result = leave.getLeaveLaneResult(input)!;
    return [result.you.total, result.team.total];
  };

  // 2人レーン: 自分は54%ずつ、チームは8%ずつ失う
  assert.deepEqual(totals(base), [432, 873]);
  assert.deepEqual(totals({ ...base, partnerStays: false }), [-10, -10]);
  assert.equal(leave.getLeaveLaneResult({ ...base, minute: 5 }), null);

  const lostTower = leave.getLeaveLaneResult({ ...base, missedWaves: 0, towerLost: 'guardian' })!;
  assert.equal(lostTower.team.total, -425);
  assert.match(leave.getLeaveLaneVerdict(lostTower).en, /loses souls/);

  const riftResult = leave.getLeaveLaneResult({ ...base, objective: spec('unstable-rift') })!;
  assert.ok(riftResult.you.total < 0 && riftResult.team.total > 0);
  assert.match(leave.getLeaveLaneVerdict(riftResult).en, /bad for you/);

  // ミッドボスは3レーンとも空く: 4,300 − 600 × 2回 × 3レーン
  const boss = { ...base, minute: 25, objective: spec('mid-boss'), ...leave.getDefaultLaneCoverage('mid-boss') };
  assert.equal(totals(boss)[1], 700);
});

test('timed rewards match what players received in real matches', () => {
  const each = (total: number) => total / detail.TEAM_SIZE;
  // 157623672: 42:17 に討伐とクリスタル3つで1人863、157623682: 25:34 に同じく1人714
  assert.ok(Math.abs(each(detail.getMidBossSouls(2537 / 60)) - 863) < 5);
  assert.ok(Math.abs(each(detail.getMidBossSouls(1534 / 60)) - 714) < 10);
});

test('every playbook situation has several plays with ordered steps', () => {
  const ids = playbook.PLAYBOOK_PLAYS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const { key } of playbook.PLAYBOOK_SITUATIONS) {
    assert.ok(playbook.PLAYBOOK_PLAYS.filter((p) => p.situation === key).length >= 4, key);
  }
  for (const play of playbook.PLAYBOOK_PLAYS) assert.ok(play.steps.length >= 3 && play.steps.length <= 5, play.id);
  // 大差の場面は「負けている」の先頭に出す
  assert.equal(playbook.PLAYBOOK_PLAYS.find((p) => p.situation === 'behind')!.id, playbook.COMEBACK_PLAY_ID);
});

test('comeback odds fall as the gap grows and rise later in the match', () => {
  const rows = playbook.COMEBACK_ODDS;
  rows.forEach((row, i) => {
    assert.ok(row.winRates[0] <= row.winRates[1] && row.winRates[1] <= row.winRates[2], `${row.fromK}k`);
    if (i === 0) return;
    assert.equal(row.fromK, rows[i - 1].toK);
    row.winRates.forEach((rate, m) => assert.ok(rate < rows[i - 1].winRates[m], `${row.fromK}k`));
  });
});
