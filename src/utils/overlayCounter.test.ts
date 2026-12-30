import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTER_ITEM_COLUMNS,
  COUNTER_ITEM_LIFT_BY_ENEMY,
  COUNTER_ITEM_PICK_BY_HERO,
} from '../data/counterItemStats';
import { BUILTIN_HEROES } from '../data/heroes';
import {
  HERO_THREAT_TAGS_BY_ID,
  OVERLAY_COUNTER_ITEM_NAMES,
  computeEnemyDangerMeter,
  boostStreakingEnemies,
  computeOverlayCounterRecommendations,
  resolveOverlayHeroList,
} from './overlayCounter';

const JA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;

function assertNoJapanese(value: unknown, path = 'root') {
  if (typeof value === 'string') {
    assert.equal(JA_REGEX.test(value), false, `Found Japanese text at ${path}: ${value}`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoJapanese(v, `${path}[${i}]`));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertNoJapanese(v, `${path}.${k}`);
    }
  }
}

test('all 44 builtin heroes have curated threat tags', () => {
  for (const h of BUILTIN_HEROES) {
    const tags = HERO_THREAT_TAGS_BY_ID[h.id];
    assert.ok(Array.isArray(tags) && tags.length > 0, `Missing threat tags for ${h.en} (${h.id})`);
  }
  const list = resolveOverlayHeroList();
  assert.equal(list.length, BUILTIN_HEROES.length);
});

test('resolveOverlayHeroList excludes unreleased/test heroes and keeps clean builtin names', () => {
  const pollutedHeroMap: Record<number, string> = {
    1: 'へんないんふぁーなす (Weird Infernus)',
    55: 'スカイランナー (Skyrunner)',
    999: 'テスト (Test)',
    888: 'スワン (Swan)',
    777: '新プレイアブル (NewPlayable)',
  };
  const images: Record<number, string> = {
    1: 'https://assets.deadlock-api.com/infernus.webp',
    777: 'https://assets.deadlock-api.com/new.webp',
  };

  // Without playableHeroIds, only the 44 curated builtin heroes appear with clean names
  const builtinOnly = resolveOverlayHeroList(pollutedHeroMap, images);
  assert.equal(builtinOnly.length, BUILTIN_HEROES.length);
  const infernus = builtinOnly.find((h) => h.id === 1);
  assert.equal(infernus?.ja, 'インファーナス');
  assert.equal(infernus?.en, 'Infernus');
  assert.equal(infernus?.imageUrl, images[1]);
  assert.equal(builtinOnly.some((h) => h.id === 55 || h.id === 999 || h.id === 888), false);

  // With playableHeroIds containing only 777, only 777 is added (not Skyrunner/Test/Swan)
  const withLivePlayable = resolveOverlayHeroList(pollutedHeroMap, images, [1, 777]);
  assert.equal(withLivePlayable.length, BUILTIN_HEROES.length + 1);
  assert.equal(withLivePlayable.some((h) => h.id === 777), true);
  assert.equal(withLivePlayable.some((h) => h.id === 55 || h.id === 999 || h.id === 888), false);
});

test('Paige (no headshot) excludes Crippling Headshot from recommendations', () => {
  const res = computeOverlayCounterRecommendations({
    selfHeroId: 67, // Paige
    enemyHeroIds: [6, 87, 4], // Abrams, Nurse Harrow, Lady Geist (heavy heal)
    lang: 'en',
    limit: 20,
  });

  const names = res.recommendations.map((r) => r.enName);
  assert.equal(names.includes('Crippling Headshot'), false);
  assert.ok(res.excludedCount > 0);
});

test('spirit support vs M1 carry receive role-tailored counters and exclude poor fits', () => {
  const healEnemies = [6, 87, 4, 1]; // Abrams, Nurse Harrow, Lady Geist, Infernus

  const hazeRes = computeOverlayCounterRecommendations({
    selfHeroId: 13, // Haze (gun/assassin)
    enemyHeroIds: healEnemies,
    lang: 'en',
    limit: 6,
  });
  const dynamoRes = computeOverlayCounterRecommendations({
    selfHeroId: 11, // Dynamo (support_initiator)
    enemyHeroIds: healEnemies,
    lang: 'en',
    limit: 9,
  });

  assert.ok(hazeRes.excludedCount > 0);
  assert.ok(dynamoRes.excludedCount > 0);

  const hazeTop = hazeRes.recommendations[0];
  const dynamoTop = dynamoRes.recommendations[0];
  assert.ok(hazeTop && dynamoTop);
  assert.equal(hazeRes.recommendations.some((r) => r.enName === 'Toxic Bullets'), true);
  assert.equal(dynamoRes.recommendations.some((r) => r.enName === 'Toxic Bullets'), false);
  assert.equal(dynamoRes.recommendations.some((r) => r.enName === 'Healbane' || r.enName === 'Decay'), true);
});

test('danger meter highlights heal/spirit vs weapon comps accurately', () => {
  const healSpirit = computeEnemyDangerMeter([87, 4, 66], 'ja');
  assert.equal(healSpirit.summaryLabel, '回復・スピリット警戒');
  const healAxis = healSpirit.axes.find((a) => a.key === 'heal');
  assert.equal(healAxis?.count, 3);
  assert.equal(healAxis?.level, 'high');

  const weaponHeavy = computeEnemyDangerMeter([3, 13, 58, 65], 'en');
  assert.equal(weaponHeavy.summaryLabel, 'Watch Weapon');
  const wAxis = weaponHeavy.axes.find((a) => a.key === 'weapon');
  assert.equal(wAxis?.count, 4);
  assert.equal(wAxis?.level, 'high');

  const empty = computeEnemyDangerMeter([], 'en');
  assert.equal(empty.summaryLabel, 'No enemies selected');
});

test('EN mode outputs zero Japanese characters', () => {
  const res = computeOverlayCounterRecommendations({
    selfHeroId: 13,
    enemyHeroIds: [1, 2, 3, 6, 11, 87],
    lang: 'en',
    limit: 10,
  });
  assertNoJapanese(res);
});

test('threatFilter narrows recommendations and matched enemies cleanly across categories', () => {
  const enemies = [1, 2, 3, 6, 11, 87]; // Infernus, Seven, Vindicta, Abrams, Dynamo, Nurse Harrow

  const healRes = computeOverlayCounterRecommendations({
    selfHeroId: 13, // Haze
    enemyHeroIds: enemies,
    threatFilter: 'heal',
    lang: 'en',
    limit: 10,
  });
  assert.ok(healRes.recommendations.length > 0);
  assert.equal(healRes.recommendations.some((r) => r.enName === 'Toxic Bullets'), true);
  assert.equal(healRes.recommendations.some((r) => r.enName === 'Knockdown'), false);
  // All matched names should be clean builtin names even if heroMap had noisy entries
  const polluted = { 1: '変な名前 (WeirdInfernus)', 87: '変なハロウ (WeirdHarrow)' };
  const cleanRes = computeOverlayCounterRecommendations({
    selfHeroId: 13,
    enemyHeroIds: [1, 87],
    threatFilter: 'heal',
    heroMap: polluted,
    lang: 'ja',
    limit: 5,
  });
  assert.equal(cleanRes.recommendations[0]?.matchedEnemyNames.includes('インファーナス'), true);
  assert.equal(cleanRes.recommendations[0]?.matchedEnemyNames.includes('変な名前'), false);

  const mobRes = computeOverlayCounterRecommendations({
    selfHeroId: 11, // Dynamo
    enemyHeroIds: [3, 13, 31], // Vindicta, Haze, Lash (air/dive)
    threatFilter: 'mobility',
    lang: 'en',
    limit: 10,
  });
  assert.ok(mobRes.recommendations.length > 0);
  assert.equal(mobRes.recommendations.some((r) => r.enName === 'Knockdown'), true);
  assert.equal(mobRes.recommendations.some((r) => r.enName === 'Healbane'), false);

  const weaponRes = computeOverlayCounterRecommendations({
    selfHeroId: 11,
    enemyHeroIds: enemies,
    threatFilter: 'weapon',
    lang: 'en',
    limit: 10,
  });
  assert.equal(weaponRes.recommendations.some((r) => r.enName === 'Disarming Hex'), true);
  assert.equal(weaponRes.recommendations.some((r) => r.enName === 'Healbane'), false);

  const ccRes = computeOverlayCounterRecommendations({
    selfHeroId: 13,
    enemyHeroIds: enemies,
    threatFilter: 'cc',
    lang: 'en',
    limit: 10,
  });
  assert.equal(
    ccRes.recommendations.some(
      (r) =>
        r.enName === 'Dispel Magic' ||
        r.enName === 'Debuff Remover' ||
        r.enName === 'Reactive Barrier' ||
        r.enName === 'Unstoppable'
    ),
    true
  );
  assertNoJapanese({ healRes, mobRes, weaponRes, ccRes });
});

test('gameStage separates Early (<=1600), Mid (3200), and Late (6400) counters cleanly', () => {
  // Exact match comp from user feedback: Vyper (58) vs Solomon (85), Deadman Danny (78), Calico (16), Wraith (7), Mo & Krill (18), Grey Talon (17)
  const enemies = [85, 78, 16, 7, 18, 17];

  const allRes = computeOverlayCounterRecommendations({
    selfHeroId: 58,
    enemyHeroIds: enemies,
    gameStage: 'all',
    lang: 'en',
    limit: 9,
  });
  assert.deepEqual(
    allRes.stages.map((s) => s.stage),
    ['early', 'mid', 'late']
  );
  for (const item of allRes.stages[0].items) {
    assert.ok(item.cost <= 1600, `Early item exceeded 1600: ${item.enName} (${item.cost})`);
  }
  for (const item of allRes.stages[1].items) {
    assert.equal(item.cost, 3200, `Mid item was not 3200: ${item.enName} (${item.cost})`);
  }
  for (const item of allRes.stages[2].items) {
    assert.equal(item.cost, 6400, `Late item was not 6400: ${item.enName} (${item.cost})`);
  }

  const earlyOnly = computeOverlayCounterRecommendations({
    selfHeroId: 58,
    enemyHeroIds: enemies,
    gameStage: 'early',
    lang: 'en',
    limit: 6,
  });
  assert.ok(earlyOnly.recommendations.length >= 3);
  assert.equal(earlyOnly.recommendations.every((r) => r.cost <= 1600 && r.stage === 'early'), true);

  const midOnly = computeOverlayCounterRecommendations({
    selfHeroId: 58,
    enemyHeroIds: enemies,
    gameStage: 'mid',
    lang: 'en',
    limit: 6,
  });
  assert.ok(midOnly.recommendations.length >= 3);
  assert.equal(midOnly.recommendations.every((r) => r.cost === 3200 && r.stage === 'mid'), true);

  const lateOnly = computeOverlayCounterRecommendations({
    selfHeroId: 58,
    enemyHeroIds: enemies,
    gameStage: 'late',
    lang: 'en',
    limit: 6,
  });
  assert.ok(lateOnly.recommendations.length >= 3);
  assert.equal(lateOnly.recommendations.every((r) => r.cost === 6400 && r.stage === 'late'), true);

  assertNoJapanese({ allRes, earlyOnly, midOnly, lateOnly });
});

test('sharp melee, tank, and First Buy anchors plus TAB dynamic build shifts work accurately', () => {
  // Melee filter surfaces Rebuttal (800) as First Buy
  const meleeRes = computeOverlayCounterRecommendations({
    selfHeroId: 25, // Warden
    enemyHeroIds: [6, 18, 72], // Abrams, Mo & Krill, Billy
    threatFilter: 'melee',
    gameStage: 'early',
    lang: 'en',
    limit: 3,
  });
  assert.equal(meleeRes.recommendations[0]?.enName, 'Rebuttal');
  assert.equal(meleeRes.recommendations[0]?.isFirstBuy, true);

  // Tank filter surfaces Bullet Resist Shredder / Mystic Vulnerability (early) and Toxic Bullets (mid)
  const tankMid = computeOverlayCounterRecommendations({
    selfHeroId: 58, // Vyper
    enemyHeroIds: [6, 18, 66], // Abrams, Mo & Krill, Victor
    threatFilter: 'tank',
    gameStage: 'mid',
    lang: 'en',
    limit: 3,
  });
  assert.equal(tankMid.recommendations[0]?.enName, 'Toxic Bullets');
  assert.equal(tankMid.recommendations[0]?.isFirstBuy, true);

  const tankEarly = computeOverlayCounterRecommendations({
    selfHeroId: 58,
    enemyHeroIds: [6, 18, 66],
    threatFilter: 'tank',
    gameStage: 'early',
    lang: 'en',
    limit: 3,
  });
  assert.equal(
    tankEarly.recommendations.some((r) => r.enName === 'Bullet Resist Shredder'),
    true
  );

  // Pure Spirit threat ranks Spirit Shielding as #1 First Buy in early game
  const spiritEarly = computeOverlayCounterRecommendations({
    selfHeroId: 25,
    enemyHeroIds: [85, 78, 50], // Solomon, Deadman Danny, Pocket
    threatFilter: 'spirit',
    gameStage: 'early',
    lang: 'en',
    limit: 3,
  });
  assert.equal(spiritEarly.recommendations[0]?.enName, 'Spirit Shielding');
  assert.equal(spiritEarly.recommendations[0]?.isFirstBuy, true);

  // Healing Rite should no longer appear in counter recommendations
  assert.equal(
    spiritEarly.recommendations.some((r) => r.enName === 'Healing Rite'),
    false
  );

  // TAB build shift: fed weapon-building enemies boost the bullet defense Warden actually builds & mark boostedByTab
  const fedWeaponRes = computeOverlayCounterRecommendations({
    selfHeroId: 25,
    enemyHeroIds: [17, 79, 85], // Normally spirit-leaning
    gameStage: 'early',
    enemyBuildSignals: {
      17: {
        slotIndex: 3,
        heroId: 17,
        itemCount: 5,
        weaponScore: 110,
        vitalityScore: 0,
        spiritScore: 0,
        buildLean: 'weapon',
        isFed: true,
        threatMultiplier: 1.55,
      },
      79: {
        slotIndex: 1,
        heroId: 79,
        itemCount: 3,
        weaponScore: 60,
        vitalityScore: 0,
        spiritScore: 0,
        buildLean: 'weapon',
        isFed: false,
        threatMultiplier: 1.25,
      },
    },
    lang: 'en',
    limit: 3,
  });
  assert.equal(fedWeaponRes.recommendations[0]?.enName, 'Battle Vest');
  assert.equal(fedWeaponRes.recommendations[0]?.boostedByTab, true);
  assertNoJapanese({ meleeRes, tankMid, tankEarly, spiritEarly, fedWeaponRes });
});

test('an enemy on a kill streak moves the counters against them up', () => {
  const base = {
    selfHeroId: 1,
    enemyHeroIds: [6, 13, 15, 50],
    gameStage: 'mid' as const,
    lang: 'en' as const,
    limit: 99,
  };
  const rankSum = (enemyId: number, streaking: number[]) => {
    const alone = computeOverlayCounterRecommendations({ ...base, enemyHeroIds: [enemyId] });
    const all = computeOverlayCounterRecommendations({
      ...base,
      enemyBuildSignals: boostStreakingEnemies({}, streaking),
    }).recommendations;
    return alone.recommendations
      .slice(0, 3)
      .reduce((sum, item) => sum + all.findIndex((i) => i.enName === item.enName), 0);
  };
  for (const id of base.enemyHeroIds) assert.ok(rankSum(id, [id]) <= rankSum(id, []), String(id));
  assert.ok(base.enemyHeroIds.some((id) => rankSum(id, [id]) < rankSum(id, [])));
  const boosted = computeOverlayCounterRecommendations({
    ...base,
    enemyBuildSignals: boostStreakingEnemies({}, [6]),
  }).recommendations;
  assert.ok(boosted.some((i) => i.boostedByStreak));
  assert.ok(boosted.every((i) => !i.boostedByTab));
});

test('counter item stats cover every builtin hero and every catalog item', () => {
  assert.deepEqual(COUNTER_ITEM_COLUMNS, OVERLAY_COUNTER_ITEM_NAMES);
  for (const h of BUILTIN_HEROES) {
    assert.equal(COUNTER_ITEM_LIFT_BY_ENEMY[h.id]?.length, COUNTER_ITEM_COLUMNS.length, h.en);
    assert.equal(COUNTER_ITEM_PICK_BY_HERO[h.id]?.length, COUNTER_ITEM_COLUMNS.length, h.en);
  }
});

test('all 44x43 pairs get early/mid/late counters that suit both the enemy and the own hero', () => {
  for (const self of BUILTIN_HEROES) {
    for (const enemy of BUILTIN_HEROES) {
      if (self.id === enemy.id) continue;
      const res = computeOverlayCounterRecommendations({
        selfHeroId: self.id,
        enemyHeroIds: [enemy.id],
        lang: 'en',
        limit: 9,
      });
      const pair = `${self.en} vs ${enemy.en}`;
      assert.equal(res.stages.length, 3, `${pair} is missing a stage`);
      for (const item of res.recommendations) {
        const column = COUNTER_ITEM_COLUMNS.indexOf(item.enName);
        assert.ok(
          COUNTER_ITEM_LIFT_BY_ENEMY[enemy.id][column] >= 92,
          `${pair}: ${item.enName} is avoided against this enemy`
        );
        assert.ok(
          COUNTER_ITEM_PICK_BY_HERO[self.id][column] >= 5,
          `${pair}: ${item.enName} is practically never bought by this hero`
        );
      }
    }
  }
});

test('enemy-specific counters lead over generic picks that share the same threat tag', () => {
  const against = (enemyId: number) =>
    computeOverlayCounterRecommendations({
      selfHeroId: null,
      enemyHeroIds: [enemyId],
      lang: 'en',
      limit: 9,
    }).recommendations.map((r) => r.enName);

  assert.ok(against(13).includes('Metal Skin')); // Haze
  assert.ok(against(58).includes('Disarming Hex')); // Vyper
  assert.ok(against(3).includes('Phantom Strike')); // Vindicta
  assert.ok(against(31).includes('Counterspell')); // Lash
  assert.ok(against(1).includes('Dispel Magic')); // Infernus
  assert.ok(against(6).includes('Rebuttal')); // Abrams
  for (const id of [18, 19, 77]) {
    assert.equal(against(id).includes('Rebuttal'), false, `Rebuttal suggested against #${id}`);
  }
  assert.equal(against(13).includes('Knockdown'), false);
});

test('heroes without stats still get role-based counters', () => {
  const res = computeOverlayCounterRecommendations({
    selfHeroId: 9999,
    enemyHeroIds: [9998],
    lang: 'en',
    limit: 9,
  });
  assert.ok(res.recommendations.length > 0);
});
