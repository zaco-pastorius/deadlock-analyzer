import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_HEROES } from '../data/heroes';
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

test('all 44 builtin heroes have curated matchup kit traits', () => {
  for (const h of BUILTIN_HEROES) {
    assert.ok(HERO_KIT_TRAITS_BY_ID[h.id], `Missing kit traits for ${h.en} (${h.id})`);
  }
});

test('computes iconic favored/hard matchups and sorts hard matchups first', () => {
  // Abrams (6, melee tank) vs Vindicta (3, long-range flyer) = hard
  const abramsRes = computeHeroMatchups({
    selfHeroId: 6,
    enemyHeroIds: [3, 87, 18], // Vindicta, Nurse Harrow, Mo & Krill
    lang: 'ja',
  });
  const vindictaEntry = abramsRes.entries.find((e) => e.enemyId === 3);
  assert.equal(vindictaEntry?.verdict, 'hard');
  assert.equal(abramsRes.entries[0]?.verdict, 'hard');
  assert.ok(abramsRes.hardCount >= 1);

  // Vindicta (3) vs Abrams (6) = favored
  const vindictaRes = computeHeroMatchups({
    selfHeroId: 3,
    enemyHeroIds: [6],
    lang: 'en',
  });
  assert.equal(vindictaRes.entries[0]?.verdict, 'favored');
  assertNoJapanese(vindictaRes);

  // Vyper (58, short-range mobile gun) vs Mo & Krill (18, melee hard CC anti-dive) = hard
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
