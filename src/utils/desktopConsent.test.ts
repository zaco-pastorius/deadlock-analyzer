import test from 'node:test';
import assert from 'node:assert/strict';
import { isConsentComplete, unansweredConsents } from './desktopConsent';

test('only questions without an answer are asked, and a refusal counts as an answer', () => {
  assert.deepEqual(unansweredConsents({ discord: null, matchSalts: null }), ['discord', 'matchSalts']);
  assert.deepEqual(unansweredConsents({ discord: false, matchSalts: null }), ['matchSalts']);
  assert.deepEqual(unansweredConsents({ discord: null, matchSalts: true }), ['discord']);
  assert.deepEqual(unansweredConsents({ discord: true, matchSalts: false }), []);
});

test('the choice can be confirmed only once every question shown has an answer', () => {
  const both = unansweredConsents({ discord: null, matchSalts: null });
  assert.equal(isConsentComplete(both, { discord: null, matchSalts: null }), false);
  assert.equal(isConsentComplete(both, { discord: true, matchSalts: null }), false);
  assert.equal(isConsentComplete(both, { discord: false, matchSalts: true }), true);
  assert.equal(isConsentComplete(['matchSalts'], { discord: null, matchSalts: false }), true);
});
