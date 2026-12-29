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
    [18, 80] // Mo & Krill, Silver (Tail Whack)
  );
  const cleanseIds = getHeroesByEffect('debuff_cleanse').map((r) => r.heroId);
  assert.equal(cleanseIds.includes(11), false, 'Dynamo 5AP reduces duration by 50%, not full cleanse');
  for (const id of [12, 13, 35, 85, 87]) {
    assert.ok(cleanseIds.includes(id), `Expected hero ${id} to have debuff_cleanse`);
  }
  const resistIds = getHeroesByEffect('debuff_resist').map((r) => r.heroId);
  assert.ok(resistIds.includes(11), 'Expected Dynamo (11) to have debuff_resist');
});

test('global invariant: pure knockup, pure silence, and sleep never interrupt channeled ultimates', () => {
  for (const h of BUILTIN_HEROES) {
    const profile = HERO_ABILITY_PROFILES[h.id];
    for (const e of profile.effects) {
      if (e.effect === 'knockup' || e.effect === 'silence' || e.effect === 'sleep') {
        assert.notEqual(
          e.interruptsChannel,
          true,
          `${h.en} (${h.id}) ${e.skillEn} [${e.effect}] must not have interruptsChannel: true`
        );
      }
    }
  }
});

test('verifies Deadman Danny, Bebop, Paradox, Kelvin, Apollo, Drifter, Rem, Baba, and conditional CC fixes', () => {
  // Deadman Danny (78): Chimera Mk1 does NOT interrupt; Close The Deal base stun DOES
  const danny = HERO_ABILITY_PROFILES[78];
  const chimera = danny.effects.find((e) => e.slot === 2 && e.effect === 'knockup');
  assert.equal(chimera?.interruptsChannel, false);
  const closeDealStun = danny.effects.find((e) => e.slot === 4 && e.effect === 'stun');
  assert.equal(closeDealStun?.upgradeOnly, undefined);
  assert.equal(closeDealStun?.interruptsChannel, true);
  const closeDealKnockup = danny.effects.find((e) => e.slot === 4 && e.effect === 'knockup');
  assert.equal(closeDealKnockup?.interruptsChannel, false);

  const dannyVsBebopJa = computeHeroMatchups({
    selfHeroId: 78,
    enemyHeroIds: [15],
    lang: 'ja',
  }).entries[0];
  assert.equal(
    dannyVsBebopJa.reason.includes('キメラ・マークI'),
    false,
    `Chimera Mk1 must not be cited as interrupting Bebop ult: ${dannyVsBebopJa.reason}`
  );
  const dannyVsBebopEn = computeHeroMatchups({
    selfHeroId: 78,
    enemyHeroIds: [15],
    lang: 'en',
  }).entries[0];
  assert.equal(
    dannyVsBebopEn.reason.includes('Chimera Mk1'),
    false,
    `Chimera Mk1 must not be cited as interrupting Bebop ult: ${dannyVsBebopEn.reason}`
  );

  // Specific verified non-interrupts
  const assertNoInterrupt = (heroId: number, slot: 1 | 2 | 3 | 4, effect: string) => {
    const e = HERO_ABILITY_PROFILES[heroId].effects.find(
      (x) => x.slot === slot && x.effect === effect
    );
    assert.ok(e, `Missing effect ${effect} on hero ${heroId} slot ${slot}`);
    assert.equal(e.interruptsChannel, false, `Expected interruptsChannel: false on hero ${heroId} slot ${slot} ${effect}`);
  };
  assertNoInterrupt(15, 1, 'knockup'); // Bebop Exploding Uppercut
  assertNoInterrupt(15, 3, 'knockup'); // Bebop Grapple Arm
  assertNoInterrupt(10, 3, 'freeze'); // Paradox Kinetic Carbine
  assertNoInterrupt(11, 1, 'knockup'); // Dynamo Kinetic Pulse
  assertNoInterrupt(52, 2, 'knockup'); // Mirage Dust Devil
  assertNoInterrupt(79, 1, 'knockup'); // Rem Pillow Toss
  assertNoInterrupt(79, 4, 'sleep'); // Rem Naptime
  assertNoInterrupt(72, 1, 'knockup'); // Billy Bashdown
  assertNoInterrupt(72, 2, 'knockup'); // Billy Rising Ram
  assertNoInterrupt(69, 3, 'knockup'); // Doorman base Luggage Cart
  assertNoInterrupt(84, 4, 'knockup'); // Rat King Rule, Ratannia!
  assertNoInterrupt(88, 1, 'knockup'); // Baba Threadsap
  assertNoInterrupt(88, 2, 'knockup'); // Baba Granny Long Legs
  assertNoInterrupt(88, 3, 'silence'); // Baba's Brew
  assertNoInterrupt(88, 4, 'curse'); // Baba Feed The Birds

  // Bebop Grapple Arm also has slow; Paradox Swap is freeze interrupting
  assert.ok(HERO_ABILITY_PROFILES[15].effects.some((e) => e.slot === 3 && e.effect === 'slow'));
  const swap = HERO_ABILITY_PROFILES[10].effects.find((e) => e.slot === 4 && e.effect === 'freeze');
  assert.equal(swap?.interruptsChannel, true);

  // Wraith Telekinesis has base targeted stun interrupting channels
  const teleStun = HERO_ABILITY_PROFILES[7].effects.find((e) => e.slot === 4 && e.effect === 'stun');
  assert.equal(teleStun?.delivery, 'targeted');
  assert.equal(teleStun?.interruptsChannel, true);

  // Kelvin Frozen Shelter only freezes objectives, NOT heroes
  assert.equal(
    getHeroesByEffect('freeze').some((r) => r.heroId === 12),
    false,
    'Kelvin (12) must not be listed in freeze reverse lookup'
  );

  // Mirage Dust Devil grants invulnerable; Nurse Harrow 5AP ult grants invulnerable; Silver is meleeHeavy
  assert.ok(HERO_ABILITY_PROFILES[52].effects.some((e) => e.slot === 2 && e.effect === 'invulnerable'));
  assert.ok(HERO_ABILITY_PROFILES[87].effects.some((e) => e.slot === 4 && e.effect === 'invulnerable' && e.upgradeOnly === '5AP'));
  assert.equal(HERO_ABILITY_PROFILES[80].meleeHeavy, true);

  // Apollo Riposte has NO immobilize and does NOT trigger Rule 1 targeted CC
  const apollo = HERO_ABILITY_PROFILES[77];
  assert.equal(
    apollo.effects.some((e) => e.slot === 2 && e.effect === 'immobilize'),
    false
  );
  assert.ok(apollo.effects.some((e) => e.slot === 4 && e.effect === 'curse' && e.interruptsChannel === true));
  const apolloVsHaze = computeHeroMatchups({
    selfHeroId: 77,
    enemyHeroIds: [13],
    lang: 'en',
  }).entries[0];
  assert.equal(
    apolloVsHaze.interactionTags.includes('targeted_cc'),
    false,
    `Apollo Riposte must not trigger targeted_cc: ${apolloVsHaze.reason}`
  );

  // Drifter Eternal Night has NO damage_reduction
  assert.equal(
    HERO_ABILITY_PROFILES[64].effects.some((e) => e.slot === 4 && e.effect === 'damage_reduction'),
    false
  );

  // Paige Bookwyrm has NO slow; Rallying Charge is skillshot
  assert.equal(
    HERO_ABILITY_PROFILES[67].effects.some((e) => e.slot === 1 && e.effect === 'slow'),
    false
  );
  assert.equal(
    HERO_ABILITY_PROFILES[67].effects.find((e) => e.slot === 4 && e.effect === 'stun')?.delivery,
    'skillshot'
  );

  // Conditional CCs flagged properly and do NOT trigger proactive channel interrupt vs Bebop
  const assertConditional = (heroId: number, slot: 1 | 2 | 3 | 4, effect: string) => {
    const e = HERO_ABILITY_PROFILES[heroId].effects.find(
      (x) => x.slot === slot && x.effect === effect
    );
    assert.ok(e, `Missing effect ${effect} on hero ${heroId} slot ${slot}`);
    assert.equal(e.conditional, true, `Expected conditional: true on hero ${heroId} slot ${slot} ${effect}`);
  };
  assertConditional(65, 2, 'stun'); // Venator Gutshot wall slam
  assertConditional(66, 4, 'stun'); // Victor Shocking Reanimation passive
  assertConditional(69, 3, 'stun'); // Doorman Luggage Cart 5AP wall hit
  assertConditional(81, 2, 'silence'); // Celeste Dazzling Trick barrier break
  assertConditional(86, 4, 'silence'); // Violet Abstract Landscape dome exit
  assertConditional(86, 4, 'slow'); // Violet Abstract Landscape dome exit

  for (const condHeroId of [65, 66, 81]) {
    const res = computeHeroMatchups({
      selfHeroId: condHeroId,
      enemyHeroIds: [15], // Bebop
      lang: 'en',
    }).entries[0];
    assert.equal(
      res.interactionTags.includes('interrupt'),
      false,
      `Hero ${condHeroId} must not claim proactive interrupt against Bebop: ${res.reason}`
    );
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
