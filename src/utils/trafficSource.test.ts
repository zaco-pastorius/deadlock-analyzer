import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTaggedUrl,
  percentChange,
  readCampaignTag,
  sourceLabel,
  stripCampaignTag,
  summarizeTraffic,
} from './trafficSource';

test('a tagged link round-trips, and the tag is removed without touching other params', () => {
  const url = new URL(buildTaggedUrl('https://dlaz.win/meta?lang=en', 'Instagram', ' Jan Reel 1 '));
  assert.equal(url.toString(), 'https://dlaz.win/meta?lang=en&utm_source=instagram&utm_campaign=jan-reel-1');
  assert.deepEqual(readCampaignTag(url.search), { source: 'instagram', campaign: 'jan-reel-1' });
  assert.equal(stripCampaignTag(url.search), '?lang=en');
  assert.equal(stripCampaignTag('?utm_source=x'), '');
  assert.equal(stripCampaignTag('?match=1&player=a%20b'), '?match=1&player=a%20b');
  assert.deepEqual(readCampaignTag('?utm_campaign=only'), { source: '', campaign: '' });
});

test('sourceLabel groups the hosts of one service and leaves lookalikes alone', () => {
  for (const h of ['google.com', 'google.co.jp', 'com.google.android.googlequicksearchbox']) assert.equal(sourceLabel(h), 'Google');
  for (const h of ['l.instagram.com', 'instagram.com', 'instagram']) assert.equal(sourceLabel(h), 'Instagram');
  for (const h of ['t.co', 'x.com', 'x']) assert.equal(sourceLabel(h), 'X');
  assert.equal(sourceLabel('mail.google.com'), 'Gmail');
  assert.equal(sourceLabel('notgoogle.com'), 'notgoogle.com');
  assert.equal(sourceLabel('netflix.com'), 'netflix.com');
  assert.equal(sourceLabel(''), '');
});

test('summarizeTraffic merges sources and lists campaigns separately', () => {
  const c = (visitors: number, analyzed: number) => ({ visitors, analyzed, shared: 1, analyzedShared: 0, downloaded: 0 });
  const r = summarizeTraffic([
    { source: 'l.instagram.com', campaign: '', ...c(3, 1) },
    { source: 'instagram', campaign: 'reel1', ...c(5, 4) },
    { source: '', campaign: '', ...c(2, 0) },
  ]);
  assert.deepEqual([r.funnel.visitors, r.funnel.analyzed, r.funnel.shared], [10, 5, 3]);
  assert.deepEqual(r.sources.map((s) => [s.k, s.visitors, s.analyzed]), [['Instagram', 8, 5], ['', 2, 0]]);
  assert.deepEqual(r.campaigns.map((s) => [s.source, s.campaign, s.visitors]), [['Instagram', 'reel1', 5]]);
});

test('percentChange', () => {
  assert.equal(percentChange(12, 10), 20);
  assert.equal(percentChange(5, 10), -50);
  assert.equal(percentChange(5, 0), null);
});
