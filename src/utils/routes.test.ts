import assert from 'node:assert/strict';
import test from 'node:test';
import { buildRelativePageUrl, dropLoadParams, pickLoadParams } from '../seo/routes';

test('a shared match stays on the analyzer and does not follow to other pages', () => {
  const search = '?match=123&player=456&lang=en';
  assert.equal(buildRelativePageUrl('analyzer', 'en', search), '/?match=123&player=456&lang=en');
  assert.equal(buildRelativePageUrl('meta', 'en', search), '/meta?lang=en');
  assert.equal(buildRelativePageUrl('items', 'ja', '?account=9&sub=broker'), '/items?sub=broker');
  assert.equal(buildRelativePageUrl('meta', 'ja', '?sub=broker'), '/meta');
});

test('load parameters can be split from the rest of the address', () => {
  assert.equal(pickLoadParams('?lang=en&match=123&player=456'), 'match=123&player=456');
  assert.equal(dropLoadParams('?lang=en&match=123&player=456'), 'lang=en');
  assert.equal(pickLoadParams(''), '');
});
