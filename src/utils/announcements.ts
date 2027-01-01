import type { AppPage } from '../seo/routes.ts';

export type AnnouncementCategory = 'sns' | 'award' | 'update' | 'info' | 'maintenance';
export type AnnouncementTarget = 'all' | 'web' | 'desktop';

export interface AnnouncementItem {
  id: number;
  slug: string;
  category: AnnouncementCategory;
  titleJa: string;
  titleEn: string;
  bodyJa: string;
  bodyEn: string;
  linkUrl: string;
  linkLabelJa: string;
  linkLabelEn: string;
  pinned: boolean;
  published: boolean;
  target: AnnouncementTarget;
  expiresAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export const ALLOWED_ANNOUNCEMENT_CATEGORIES = new Set<AnnouncementCategory>([
  'sns',
  'award',
  'update',
  'info',
  'maintenance',
]);

export const ALLOWED_ANNOUNCEMENT_TARGETS = new Set<AnnouncementTarget>([
  'all',
  'web',
  'desktop',
]);

export const ANNOUNCEMENT_API_ORIGIN = 'https://dlaz.win';
export const ANNOUNCEMENTS_CACHE_KEY = 'deadlock_announcements_cache_v1';
export const ANNOUNCEMENTS_DISMISSED_KEY = 'deadlock_announcements_dismissed_v1';
const LEGACY_GAMEMAKER_DISMISS_KEY = 'deadlock_notice_gamemaker_v1';

export const ANNOUNCEMENT_CATEGORY_META: Record<
  AnnouncementCategory,
  { ja: string; en: string }
> = {
  sns: { ja: '公式SNS', en: 'Official SNS' },
  award: { ja: '採用のお知らせ', en: 'Community Pick' },
  update: { ja: 'アップデート', en: 'Update' },
  info: { ja: 'お知らせ', en: 'Notice' },
  maintenance: { ja: '重要・メンテ', en: 'Important' },
};

export const ANNOUNCEMENT_TARGET_META: Record<
  AnnouncementTarget,
  { ja: string; en: string }
> = {
  all: { ja: 'Web + デスクトップ', en: 'Web + Desktop' },
  web: { ja: 'Web版のみ', en: 'Web Only' },
  desktop: { ja: 'デスクトップ版のみ', en: 'Desktop Only' },
};

export const X_LAUNCH_ANNOUNCEMENT_SLUG = 'x-launch-2026';

export const MS_STORE_LAUNCH_ANNOUNCEMENT_SLUG = 'ms-store-launch-2027';

export const DEFAULT_SEED_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: -4,
    slug: MS_STORE_LAUNCH_ANNOUNCEMENT_SLUG,
    category: 'update',
    titleJa: 'Microsoft の審査を無事通過し、Windowsアプリ版を Microsoft Store で公開しました！',
    titleEn: 'Our Windows app passed certification and is now on Microsoft Store!',
    bodyJa: '無料で、警告画面なしでインストールできます。応援ありがとうございます！',
    bodyEn: 'It is free and installs without the Windows warning screen. Thank you for your support!',
    linkUrl: '/api/download/desktop?channel=ms_store',
    linkLabelJa: 'Microsoft Storeから入手 →',
    linkLabelEn: 'Get it from Microsoft Store →',
    pinned: true,
    published: true,
    // People reading this in the desktop app already have it
    target: 'web',
    expiresAt: null,
    createdAt: Date.UTC(2027, 0, 1, 5, 0, 0),
    updatedAt: Date.UTC(2027, 0, 1, 5, 0, 0),
  },
  {
    id: -3,
    slug: X_LAUNCH_ANNOUNCEMENT_SLUG,
    category: 'sns',
    titleJa: '公式X（@DLAZ_zaco）を開設しました！',
    titleEn: 'We are now on X (@DLAZ_zaco)!',
    bodyJa: 'サイトの使い方やヒーロー解説、試合データの話題を投稿します。感想や不具合の報告もお待ちしています。',
    bodyEn: 'Follow for site tips, hero guides, and match data. Feedback and bug reports are welcome too.',
    linkUrl: 'https://x.com/DLAZ_zaco',
    linkLabelJa: 'Xをフォロー →',
    linkLabelEn: 'Follow on X →',
    pinned: true,
    published: true,
    target: 'all',
    expiresAt: null,
    createdAt: Date.UTC(2026, 11, 30, 16, 45, 0),
    updatedAt: Date.UTC(2026, 11, 30, 16, 45, 0),
  },
  {
    id: -1,
    slug: 'instagram-launch-2026',
    category: 'sns',
    titleJa: '公式Instagramアカウント（@dlaz_zacopastorius）を開設しました！',
    titleEn: 'Official Instagram (@dlaz_zacopastorius) is now live!',
    bodyJa:
      '開発中のオーバーレイ機能や最新アップデート情報・新勲章のお知らせを発信しています。ぜひフォローしてください！',
    bodyEn:
      'Follow for upcoming overlay previews, new medal drops, and Deadlock Analyzer updates!',
    linkUrl: 'https://www.instagram.com/dlaz_zacopastorius/',
    linkLabelJa: 'Instagramをフォロー →',
    linkLabelEn: 'Follow on Instagram →',
    pinned: true,
    published: true,
    target: 'all',
    expiresAt: null,
    createdAt: Date.UTC(2026, 11, 27, 8, 0, 0),
    updatedAt: Date.UTC(2026, 11, 27, 8, 0, 0),
  },
  {
    id: -2,
    slug: 'award-gamemaker-2026',
    category: 'award',
    titleJa: 'ユーザー応募から新勲章「ゲームメーカー」を採用しました！',
    titleEn: 'New community-requested medal "Playmaker" is now live!',
    bodyJa: '通算20戦以上・チーム内スコア1〜2位率60%以上で獲得できます。',
    bodyEn: 'Earned with 20+ career games and Top-2 team score rate >= 60%.',
    linkUrl: '/guide#guide-awards-catalog',
    linkLabelJa: '勲章一覧を見る →',
    linkLabelEn: 'View Medals →',
    pinned: false,
    published: true,
    target: 'all',
    expiresAt: null,
    createdAt: Date.UTC(2026, 11, 25, 12, 0, 0),
    updatedAt: Date.UTC(2026, 11, 25, 12, 0, 0),
  },
];

export function sanitizeAnnouncementLinkUrl(
  raw: unknown
): { ok: true; value: string } | { ok: false } {
  if (raw === null || raw === undefined) return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.length > 200) return { ok: false };
    if (!/^\/[A-Za-z0-9/_?#&=.\-]*$/.test(trimmed)) return { ok: false };
    return { ok: true, value: trimmed };
  }

  if (trimmed.length > 300) return { ok: false };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return { ok: false };
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false };
  }
}

export function parseInternalAnnouncementRoute(linkUrl: string): {
  page: AppPage;
  hash: string;
  sub?: string;
} | null {
  const trimmed = linkUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  try {
    const parsed = new URL(trimmed, ANNOUNCEMENT_API_ORIGIN);
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    let page: AppPage = 'analyzer';
    if (path === '/meta') page = 'meta';
    else if (path === '/heroes') page = 'heroes';
    else if (path === '/items') page = 'items';
    else if (path === '/macro') page = 'macro';
    else if (path === '/guide') page = 'guide';
    else if (path === '/') page = 'analyzer';
    else return null;
    const hash = parsed.hash ? parsed.hash.replace(/^#/, '') : '';
    const sub = parsed.searchParams.get('sub') ?? undefined;
    return { page, hash, sub };
  } catch {
    return null;
  }
}

export function normalizeAnnouncementRow(raw: Record<string, unknown>): AnnouncementItem | null {
  const id = Number(raw.id);
  const titleJa = typeof raw.titleJa === 'string'
    ? raw.titleJa
    : typeof raw.title_ja === 'string'
      ? raw.title_ja
      : '';
  if (!Number.isFinite(id) || !titleJa.trim()) return null;

  const rawCat = String(raw.category ?? 'info') as AnnouncementCategory;
  const category: AnnouncementCategory = ALLOWED_ANNOUNCEMENT_CATEGORIES.has(rawCat)
    ? rawCat
    : 'info';

  const rawTarget = String(raw.target ?? 'all') as AnnouncementTarget;
  const target: AnnouncementTarget = ALLOWED_ANNOUNCEMENT_TARGETS.has(rawTarget)
    ? rawTarget
    : 'all';

  const linkCheck = sanitizeAnnouncementLinkUrl(
    raw.linkUrl !== undefined ? raw.linkUrl : raw.link_url
  );
  const expiresRaw = raw.expiresAt !== undefined ? raw.expiresAt : raw.expires_at;
  const expiresNum =
    expiresRaw === null || expiresRaw === undefined || expiresRaw === ''
      ? null
      : Number(expiresRaw);

  const createdRaw = raw.createdAt !== undefined ? raw.createdAt : raw.created_at;
  const updatedRaw = raw.updatedAt !== undefined ? raw.updatedAt : raw.updated_at;
  const createdAt = Number.isFinite(Number(createdRaw)) && Number(createdRaw) > 0
    ? Number(createdRaw)
    : Date.now();
  const updatedAt = Number.isFinite(Number(updatedRaw)) && Number(updatedRaw) > 0
    ? Number(updatedRaw)
    : createdAt;

  return {
    id,
    slug: typeof raw.slug === 'string' ? raw.slug : '',
    category,
    titleJa: titleJa.trim(),
    titleEn: String(
      raw.titleEn !== undefined ? raw.titleEn : raw.title_en ?? ''
    ).trim(),
    bodyJa: String(
      raw.bodyJa !== undefined ? raw.bodyJa : raw.body_ja ?? ''
    ).trim(),
    bodyEn: String(
      raw.bodyEn !== undefined ? raw.bodyEn : raw.body_en ?? ''
    ).trim(),
    linkUrl: linkCheck.ok ? linkCheck.value : '',
    linkLabelJa: String(
      raw.linkLabelJa !== undefined ? raw.linkLabelJa : raw.link_label_ja ?? ''
    ).trim(),
    linkLabelEn: String(
      raw.linkLabelEn !== undefined ? raw.linkLabelEn : raw.link_label_en ?? ''
    ).trim(),
    pinned: Boolean(Number(raw.pinned)),
    published: raw.published === undefined ? true : Boolean(Number(raw.published)),
    target,
    expiresAt:
      expiresNum !== null && Number.isFinite(expiresNum) && expiresNum > 0
        ? expiresNum
        : null,
    createdAt,
    updatedAt,
  };
}

export function isAnnouncementActive(
  item: AnnouncementItem,
  platform: 'web' | 'desktop',
  nowMs = Date.now()
): boolean {
  if (!item.published) return false;
  if (item.expiresAt !== null && item.expiresAt <= nowMs) return false;
  if (item.target !== 'all' && item.target !== platform) return false;
  return true;
}

export function sortAnnouncements(items: AnnouncementItem[]): AnnouncementItem[] {
  return items
    .slice()
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.createdAt - a.createdAt ||
        b.id - a.id
    );
}

export function isAnnouncementNew(item: AnnouncementItem, nowMs = Date.now()): boolean {
  return nowMs - item.updatedAt <= 7 * 86400 * 1000;
}

export function getAnnouncementDismissKey(item: AnnouncementItem): string {
  return item.slug ? `slug:${item.slug}` : `id:${item.id}`;
}

export function isAnnouncementDismissed(
  item: AnnouncementItem,
  dismissedMap: Record<string, number>
): boolean {
  const key = getAnnouncementDismissKey(item);
  const ts = dismissedMap[key];
  return typeof ts === 'number' && ts >= item.updatedAt;
}

export function loadDismissedAnnouncementMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  const map: Record<string, number> = {};
  try {
    const raw = window.localStorage.getItem(ANNOUNCEMENTS_DISMISSED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            map[k] = v;
          }
        }
      }
    }
    // Migrate legacy single-notice dismiss flag for the Playmaker medal
    if (
      window.localStorage.getItem(LEGACY_GAMEMAKER_DISMISS_KEY) === 'dismissed' &&
      !map['slug:award-gamemaker-2026']
    ) {
      map['slug:award-gamemaker-2026'] = Date.UTC(2026, 11, 25, 12, 0, 0);
    }
  } catch {
    /* ignore storage errors */
  }
  return map;
}

export function saveDismissedAnnouncementMap(map: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANNOUNCEMENTS_DISMISSED_KEY, JSON.stringify(map));
  } catch {
    /* ignore storage errors */
  }
}

export function loadCachedAnnouncements(platform: 'web' | 'desktop'): AnnouncementItem[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(ANNOUNCEMENTS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const normalized = parsed
            .map((r) => (r && typeof r === 'object' ? normalizeAnnouncementRow(r as Record<string, unknown>) : null))
            .filter((x): x is AnnouncementItem => x !== null)
            .filter((x) => isAnnouncementActive(x, platform));
          return sortAnnouncements(normalized);
        }
      }
    } catch {
      /* ignore cache parse errors */
    }
  }
  return sortAnnouncements(
    DEFAULT_SEED_ANNOUNCEMENTS.filter((x) => isAnnouncementActive(x, platform))
  );
}

export function getAnnouncementsApiEndpoint(isDesktop: boolean): string {
  const platform = isDesktop ? 'desktop' : 'web';
  return isDesktop
    ? `${ANNOUNCEMENT_API_ORIGIN}/api/announcements?platform=${platform}`
    : `/api/announcements?platform=${platform}`;
}

export async function fetchLiveAnnouncements(options: {
  isDesktop: boolean;
  signal?: AbortSignal;
}): Promise<{ announcements: AnnouncementItem[]; source: 'api' | 'fallback' }> {
  const platform = options.isDesktop ? 'desktop' : 'web';
  const url = getAnnouncementsApiEndpoint(options.isDesktop);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: options.signal,
      headers: { accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as { announcements?: unknown };
    if (!Array.isArray(data?.announcements)) {
      throw new Error('Invalid announcements payload');
    }
    const normalized = sortAnnouncements(
      data.announcements
        .map((r) =>
          r && typeof r === 'object'
            ? normalizeAnnouncementRow(r as Record<string, unknown>)
            : null
        )
        .filter((x): x is AnnouncementItem => x !== null)
        .filter((x) => isAnnouncementActive(x, platform))
    );
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ANNOUNCEMENTS_CACHE_KEY, JSON.stringify(normalized));
      } catch {
        /* ignore storage quota errors */
      }
    }
    return { announcements: normalized, source: 'api' };
  } catch {
    return {
      announcements: loadCachedAnnouncements(platform),
      source: 'fallback',
    };
  }
}
