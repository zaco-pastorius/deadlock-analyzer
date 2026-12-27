import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_HEROES } from '../data/heroes';
import {
  EFFECT_CATEGORY_LABELS,
  EFFECT_DELIVERY_LABELS,
  HERO_ABILITY_PROFILES,
  HERO_EFFECT_LABELS,
  getHeroesByEffect,
  getHeroKeyMechanicBadges,
} from '../data/heroAbilityProfiles';
import { HERO_KIT_TRAITS_BY_ID, computeHeroMatchups } from './overlayMatchups';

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

test('all 44 builtin heroes have verified 4-ability skill profiles and English labels contain zero Japanese', () => {
  assert.equal(BUILTIN_HEROES.length, 44);
  for (const h of BUILTIN_HEROES) {
    const profile = HERO_ABILITY_PROFILES[h.id];
    assert.ok(profile, `Missing ability profile for ${h.en} (${h.id})`);
    assert.equal(HERO_KIT_TRAITS_BY_ID[h.id], profile);
    assert.equal(profile.abilities.length, 4, `${h.en} must have 4 abilities`);
    assert.deepEqual(
      profile.abilities.map((a) => a.slot),
      [1, 2, 3, 4],
      `${h.en} ability slots must be [1,2,3,4]`
    );
    for (const ab of profile.abilities) {
      assertNoJapanese(ab.nameEn, `${h.en}.ability[${ab.slot}].nameEn`);
      assertNoJapanese(ab.summaryEn, `${h.en}.ability[${ab.slot}].summaryEn`);
    }
    for (const eff of profile.effects) {
      assertNoJapanese(eff.skillEn, `${h.en}.effect[${eff.effect}].skillEn`);
      assert.equal(eff.category, HERO_EFFECT_LABELS[eff.effect].category);
    }
    assertNoJapanese(getHeroKeyMechanicBadges(h.id, 'en', 5), `${h.en}.badges`);
  }

  for (const [k, v] of Object.entries(EFFECT_CATEGORY_LABELS)) {
    assertNoJapanese(v.en, `EFFECT_CATEGORY_LABELS.${k}.en`);
  }
  for (const [k, v] of Object.entries(HERO_EFFECT_LABELS)) {
    assertNoJapanese(v.en, `HERO_EFFECT_LABELS.${k}.en`);
  }
  for (const [k, v] of Object.entries(EFFECT_DELIVERY_LABELS)) {
    assertNoJapanese(v.en, `EFFECT_DELIVERY_LABELS.${k}.en`);
    assertNoJapanese(v.shortEn, `EFFECT_DELIVERY_LABELS.${k}.shortEn`);
  }
});

test('verifies exact CC delivery and channel-interrupt flags for key heroes', () => {
  // Solomon (85) has NO targeted CC: Rook Battery is skillshot immobilize, Develop Queen is aoe_delayed stun
  const solomon = HERO_ABILITY_PROFILES[85];
  assert.equal(
    solomon.effects.some((e) => e.category === 'cc' && e.delivery === 'targeted'),
    false
  );
  const rook = solomon.effects.find((e) => e.slot === 3 && e.effect === 'immobilize');
  assert.equal(rook?.delivery, 'skillshot');
  assert.equal(rook?.interruptsChannel, false);
  const queen = solomon.effects.find((e) => e.slot === 4 && e.effect === 'stun');
  assert.equal(queen?.delivery, 'aoe_delayed');
  assert.equal(queen?.interruptsChannel, true);

  // Mo & Krill (18) Combo IS targeted stun interrupting channels
  const moCombo = HERO_ABILITY_PROFILES[18].effects.find((e) => e.slot === 4 && e.effect === 'stun');
  assert.equal(moCombo?.delivery, 'targeted');
  assert.equal(moCombo?.interruptsChannel, true);

  // Haze (13) Sleep Dagger and Sinclair (60) Rabbit Hex do NOT interrupt channels
  const sleepDagger = HERO_ABILITY_PROFILES[13].effects.find((e) => e.slot === 1 && e.effect === 'sleep');
  assert.equal(sleepDagger?.interruptsChannel, false);
  const rabbitHex = HERO_ABILITY_PROFILES[60].effects.find((e) => e.slot === 3 && e.effect === 'curse');
  assert.equal(rabbitHex?.interruptsChannel, false);

  // Reverse lookups
  assert.deepEqual(
    getHeroesByEffect('petrify').map((r) => r.heroId),
    [58] // Vyper
  );
  assert.deepEqual(
    getHeroesByEffect('disarm').map((r) => r.heroId),
    [18] // Mo & Krill
  );
  const cleanseIds = getHeroesByEffect('debuff_cleanse').map((r) => r.heroId);
  for (const id of [11, 12, 13, 35, 85, 87]) {
    assert.ok(cleanseIds.includes(id), `Expected hero ${id} to have debuff_cleanse`);
  }
});

test('Solomon matchups no longer claim guaranteed CC and properly reflect Calico/Haze threat', () => {
  const res = computeHeroMatchups({
    selfHeroId: 85, // Solomon
    enemyHeroIds: [16, 80, 13], // Calico, Silver, Haze
    lang: 'ja',
  });
  for (const entry of res.entries) {
    assert.equal(
      entry.reason.includes('確定CC'),
      false,
      `Solomon vs ${entry.enemyName} should not say 確定CC: ${entry.reason}`
    );
  }
  const calico = res.entries.find((e) => e.enemyId === 16);
  const haze = res.entries.find((e) => e.enemyId === 13);
  assert.notEqual(calico?.verdict, 'favored');
  assert.notEqual(haze?.verdict, 'favored');
  assert.equal(haze?.verdict, 'hard');
});

test('computes iconic skill-based matchups and sorts hard matchups first', () => {
  // Abrams (6, melee tank) vs Vindicta (3, long-range flyer) = hard
  const abramsRes = computeHeroMatchups({
    selfHeroId: 6,
    enemyHeroIds: [3, 87, 18],
    lang: 'ja',
  });
  const vindictaEntry = abramsRes.entries.find((e) => e.enemyId === 3);
  assert.equal(vindictaEntry?.verdict, 'hard');
  assert.equal(abramsRes.entries[0]?.verdict, 'hard');

  // Vindicta (3) vs Abrams (6) = favored
  const vindictaRes = computeHeroMatchups({
    selfHeroId: 3,
    enemyHeroIds: [6],
    lang: 'en',
  });
  assert.equal(vindictaRes.entries[0]?.verdict, 'favored');
  assertNoJapanese(vindictaRes);

  // Vyper (58, short-range mobile gun) vs Mo & Krill (18, targeted stun + disarm) = hard
  const vyperRes = computeHeroMatchups({
    selfHeroId: 58,
    enemyHeroIds: [18, 87],
    lang: 'en',
  });
  assert.equal(vyperRes.entries.find((e) => e.enemyId === 18)?.verdict, 'hard');
  assertNoJapanese(vyperRes);
});

test('TAB fed signal escalates matchup danger and surfaces live build lean', () => {
  const res = computeHeroMatchups({
    selfHeroId: 25, // Warden
    enemyHeroIds: [17, 79], // Grey Talon, Rem
    enemyBuildSignals: {
      17: {
        slotIndex: 3,
        heroId: 17,
        itemCount: 4,
        weaponScore: 80,
        vitalityScore: 0,
        spiritScore: 10,
        buildLean: 'weapon',
        isFed: true,
        threatMultiplier: 1.55,
      },
    },
    lang: 'en',
  });
  const talon = res.entries.find((e) => e.enemyId === 17);
  assert.equal(talon?.isFed, true);
  assert.equal(talon?.tabBuildLean, 'weapon');
  assert.equal(talon?.verdict, 'hard');
  assert.ok(talon?.reason.includes('Fed'));
  assertNoJapanese(res);
});

test('all 44x43 EN matchup evaluations output zero Japanese characters', () => {
  const allIds = BUILTIN_HEROES.map((h) => h.id);
  for (const selfId of allIds) {
    const res = computeHeroMatchups({
      selfHeroId: selfId,
      enemyHeroIds: allIds.filter((id) => id !== selfId),
      lang: 'en',
    });
    assert.equal(res.entries.length, 43);
    assertNoJapanese(res, `matchups[${selfId}]`);
  }
});
