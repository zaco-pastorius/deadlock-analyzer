import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANNOUNCEMENT_API_ORIGIN,
  DEFAULT_SEED_ANNOUNCEMENTS,
  getAnnouncementDismissKey,
  getAnnouncementsApiEndpoint,
  isAnnouncementActive,
  isAnnouncementDismissed,
  isAnnouncementNew,
  parseInternalAnnouncementRoute,
  sanitizeAnnouncementLinkUrl,
  sortAnnouncements,
  type AnnouncementItem,
} from './announcements';

const JA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;

test('default seed announcements include Instagram launch and Playmaker medal with clean EN text', () => {
  assert.equal(DEFAULT_SEED_ANNOUNCEMENTS.length, 4);
  const ig = DEFAULT_SEED_ANNOUNCEMENTS.find((a) => a.slug === 'instagram-launch-2026');
  const medal = DEFAULT_SEED_ANNOUNCEMENTS.find((a) => a.slug === 'award-gamemaker-2026');
  assert.ok(ig, 'Instagram announcement seed missing');
  assert.ok(medal, 'Playmaker medal announcement seed missing');
  assert.equal(DEFAULT_SEED_ANNOUNCEMENTS.find((a) => a.slug === 'x-launch-2026')?.linkUrl, 'https://x.com/DLAZ_zaco');
  const store = DEFAULT_SEED_ANNOUNCEMENTS.find((a) => a.slug === 'ms-store-launch-2027');
  assert.ok(store, 'Microsoft Store announcement seed missing');
  assert.deepEqual(sanitizeAnnouncementLinkUrl(store.linkUrl), { ok: true, value: store.linkUrl });
  assert.equal(isAnnouncementActive(store, 'web', store.createdAt), true);
  assert.equal(isAnnouncementActive(store, 'desktop', store.createdAt), false);
  assert.equal(ig.category, 'sns');
  assert.equal(ig.linkUrl, 'https://www.instagram.com/dlaz_zacopastorius/');
  assert.equal(ig.pinned, true);
  assert.equal(medal.linkUrl, '/guide#guide-awards-catalog');

  for (const seed of DEFAULT_SEED_ANNOUNCEMENTS) {
    assert.equal(JA_REGEX.test(seed.titleEn), false, `JP found in titleEn: ${seed.titleEn}`);
    assert.equal(JA_REGEX.test(seed.bodyEn), false, `JP found in bodyEn: ${seed.bodyEn}`);
    assert.equal(JA_REGEX.test(seed.linkLabelEn), false, `JP found in linkLabelEn: ${seed.linkLabelEn}`);
  }
});

test('sanitizeAnnouncementLinkUrl accepts safe https and internal paths, blocks javascript/http/protocol-relative', () => {
  assert.deepEqual(sanitizeAnnouncementLinkUrl(''), { ok: true, value: '' });
  assert.deepEqual(sanitizeAnnouncementLinkUrl(null), { ok: true, value: '' });
  assert.deepEqual(sanitizeAnnouncementLinkUrl('/guide#guide-awards-catalog'), {
    ok: true,
    value: '/guide#guide-awards-catalog',
  });
  assert.deepEqual(sanitizeAnnouncementLinkUrl('/items?sub=broker'), {
    ok: true,
    value: '/items?sub=broker',
  });
  assert.deepEqual(sanitizeAnnouncementLinkUrl('https://www.instagram.com/dlaz_zacopastorius/'), {
    ok: true,
    value: 'https://www.instagram.com/dlaz_zacopastorius/',
  });

  assert.deepEqual(sanitizeAnnouncementLinkUrl('javascript:alert(1)'), { ok: false });
  assert.deepEqual(sanitizeAnnouncementLinkUrl('data:text/html,<script>alert(1)</script>'), { ok: false });
  assert.deepEqual(sanitizeAnnouncementLinkUrl('http://insecure.example.com'), { ok: false });
  assert.deepEqual(sanitizeAnnouncementLinkUrl('//evil.example.com/phish'), { ok: false });
});

test('parseInternalAnnouncementRoute extracts page, sub, and hash cleanly', () => {
  assert.deepEqual(parseInternalAnnouncementRoute('/guide#guide-awards-catalog'), {
    page: 'guide',
    hash: 'guide-awards-catalog',
    sub: undefined,
  });
  assert.deepEqual(parseInternalAnnouncementRoute('/items?sub=broker'), {
    page: 'items',
    hash: '',
    sub: 'broker',
  });
  assert.equal(parseInternalAnnouncementRoute('https://www.instagram.com/dlaz_zacopastorius/'), null);
  assert.equal(parseInternalAnnouncementRoute('/unknown-path'), null);
});

test('platform targeting, expiry, sorting, NEW badge, dismiss versioning, and Web/Desktop endpoints', () => {
  const now = Date.UTC(2026, 11, 27, 12, 0, 0);
  const make = (over: Partial<AnnouncementItem>): AnnouncementItem => ({
    id: 1,
    slug: 'a1',
    category: 'info',
    titleJa: 'テスト',
    titleEn: 'Test',
    bodyJa: '',
    bodyEn: '',
    linkUrl: '',
    linkLabelJa: '',
    linkLabelEn: '',
    pinned: false,
    published: true,
    target: 'all',
    expiresAt: null,
    createdAt: now - 1000,
    updatedAt: now - 1000,
    ...over,
  });

  const webOnly = make({ id: 1, target: 'web' });
  const desktopOnly = make({ id: 2, target: 'desktop' });
  const expired = make({ id: 3, expiresAt: now - 10 });
  const draft = make({ id: 4, published: false });
  const pinnedOld = make({ id: 5, pinned: true, createdAt: now - 999999, updatedAt: now - 10 * 86400000 });
  const newest = make({ id: 6, pinned: false, createdAt: now });

  assert.equal(isAnnouncementActive(webOnly, 'web', now), true);
  assert.equal(isAnnouncementActive(webOnly, 'desktop', now), false);
  assert.equal(isAnnouncementActive(desktopOnly, 'desktop', now), true);
  assert.equal(isAnnouncementActive(desktopOnly, 'web', now), false);
  assert.equal(isAnnouncementActive(expired, 'web', now), false);
  assert.equal(isAnnouncementActive(draft, 'web', now), false);

  const sorted = sortAnnouncements([newest, pinnedOld, webOnly]);
  assert.deepEqual(
    sorted.map((x) => x.id),
    [5, 6, 1]
  );

  assert.equal(isAnnouncementNew(newest, now), true);
  assert.equal(isAnnouncementNew(pinnedOld, now), false);

  // Dismissed notice re-appears when updatedAt advances
  const key = getAnnouncementDismissKey(newest);
  assert.equal(isAnnouncementDismissed(newest, { [key]: newest.updatedAt }), true);
  const edited = { ...newest, updatedAt: newest.updatedAt + 5000 };
  assert.equal(isAnnouncementDismissed(edited, { [key]: newest.updatedAt }), false);

  // Web uses relative path; Desktop fetches directly from dlaz.win
  assert.equal(getAnnouncementsApiEndpoint(false), '/api/announcements?platform=web');
  assert.equal(
    getAnnouncementsApiEndpoint(true),
    `${ANNOUNCEMENT_API_ORIGIN}/api/announcements?platform=desktop`
  );
});
