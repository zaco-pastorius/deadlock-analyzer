import { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import {
  ANNOUNCEMENT_CATEGORY_META,
  ANNOUNCEMENT_TARGET_META,
  sortAnnouncements,
  type AnnouncementCategory,
  type AnnouncementItem,
  type AnnouncementTarget,
} from '../utils/announcements';
import { HomeAnnouncementsBar } from '../components/HomeAnnouncementsBar';
import type { TrafficInsights } from '../utils/trafficSource';
import { BetaPanel, type BetaStats } from './BetaDownloads';
import type { UsageHours } from '../utils/usageHours';
import { UsageHoursPanel } from './UsageHoursPanel';
import { SearchLogPanel, type SearchStats } from './SearchLog';
import { StoreStatsPanel } from './StoreStatsPanel';
import { ChangeBadge, TaggedLinkBuilder, TrafficInsightsPanel } from './TrafficInsights';

interface PeriodTotals {
  views: number;
  visitors: number;
  analyzed: number;
}

interface Stats {
  days: number;
  since: string;
  daily: { day: string; views: number; visitors: number }[];
  events: { event: string; n: number; visitors: number }[];
  langs: { k: string; n: number }[];
  devices: { k: string; n: number }[];
  refs: { k: string; n: number }[];
  countries: { k: string; n: number }[];
  traffic: TrafficInsights;
  totals: PeriodTotals;
  previous: PeriodTotals | null;
  searches: SearchStats;
  usage: UsageHours;
}

interface GitHubReleaseAssetSummary {
  name: string;
  format: 'exe' | 'msi' | 'msix' | 'other';
  size: number;
  downloadCount: number;
  browserDownloadUrl: string;
}

interface GitHubReleaseItemSummary {
  tagName: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  prerelease: boolean;
  installerDownloads: number;
  assets: GitHubReleaseAssetSummary[];
}

interface DesktopDownloadStats {
  days: number | 'all';
  since: string | null;
  github: {
    totalInstallerDownloads: number;
    auxiliaryDownloads: number;
    byFormat: { exe: number; msi: number; msix: number; other: number };
    latestTag: string;
    releases: GitHubReleaseItemSummary[];
    fetchedAt: string;
    cached: boolean;
    error: string | null;
  };
  tracked: {
    allTimeTotal: number;
    allTimeVisitors: number;
    periodTotal: number;
    periodVisitors: number;
    today: number;
    last7d: number;
    daily: { day: string; downloads: number; visitors: number }[];
    countries: { k: string; n: number; visitors: number }[];
    regions: { country: string; region: string; n: number }[];
    channels: { k: string; n: number }[];
    versions: { k: string; n: number }[];
    langs: { k: string; n: number }[];
    devices: { k: string; n: number }[];
    refs: { k: string; n: number }[];
    recent: {
      ts: number;
      day: string;
      channel: string;
      version: string;
      asset: string;
      country: string;
      region: string;
      lang: string;
      device: string;
      ref: string;
    }[];
  };
}

type DesktopDaysOption = 7 | 14 | 30 | 90 | 'all';
type RequestCategory = 'title' | 'medal' | 'spicy';
type RequestStatus = 'new' | 'adopted' | 'archived';

interface AwardRequestItem {
  id: number;
  ts: number;
  category: RequestCategory;
  title: string;
  description: string;
  condition_idea: string;
  submitter: string;
  lang: 'ja' | 'en';
  status: RequestStatus;
}

interface AwardRequestCounts {
  total: number;
  new: number;
  adopted: number;
  archived: number;
}

interface AnnouncementCounts {
  total: number;
  active: number;
  draft: number;
  expired: number;
}

interface AnnouncementFormState {
  category: AnnouncementCategory;
  target: AnnouncementTarget;
  titleJa: string;
  titleEn: string;
  bodyJa: string;
  bodyEn: string;
  linkUrl: string;
  linkLabelJa: string;
  linkLabelEn: string;
  pinned: boolean;
  published: boolean;
  expiresLocal: string;
}

const EMPTY_ANNOUNCEMENT_FORM: AnnouncementFormState = {
  category: 'info',
  target: 'all',
  titleJa: '',
  titleEn: '',
  bodyJa: '',
  bodyEn: '',
  linkUrl: '',
  linkLabelJa: '',
  linkLabelEn: '',
  pinned: false,
  published: true,
  expiresLocal: '',
};

function toDatetimeLocalValue(ts: number | null): string {
  if (!ts || !Number.isFinite(ts)) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

const ANNOUNCEMENT_CAT_BADGE_CLS: Record<AnnouncementCategory, string> = {
  sns: 'bg-pink-500/20 border-pink-400/50 text-pink-200',
  award: 'bg-dl-amber/15 border-dl-amber/45 text-dl-amberLight',
  update: 'bg-sky-500/15 border-sky-400/45 text-sky-200',
  info: 'bg-dl-spirit/15 border-dl-spirit/45 text-dl-spirit',
  maintenance: 'bg-rose-500/15 border-rose-400/45 text-rose-200',
};

const TOKEN_KEY = 'dl-admin-token';
const EVENT_LABELS: Record<string, [string, string]> = {
  pageview: ['ページ表示', 'Page views'],
  load_sample: ['サンプル読込', 'Sample loaded'],
  api_fetch: ['API取得', 'API fetch'],
  manual_submit: ['手入力登録', 'Manual entry'],
  share_card: ['診断カード', 'Share card'],
  backup_export: ['バックアップ出力', 'Backup export'],
  backup_import: ['バックアップ復元', 'Backup import'],
  copy_prompt: ['AIプロンプトコピー', 'Prompt copied'],
  view_meta: ['メタ画面', 'Meta view'],
  view_items: ['アイテム図鑑', 'Items view'],
  view_heroes: ['ヒーロー解説', 'Hero guides'],
  view_macro: ['マクロ解説', 'Macro guide'],
  view_guide: ['使い方ガイド', 'Usage guide'],
  award_request: ['称号・勲章応募', 'Badge request'],
  lang_switch: ['言語切替', 'Language switch'],
  desktop_download: ['デスクトップDL', 'Desktop download'],
  beta_view: ['β版の案内を見た', 'Beta section seen'],
};

const CHANNEL_LABELS: Record<string, [string, string]> = {
  exe: ['Windows インストーラー (.exe)', 'Windows Installer (.exe)'],
  msi: ['Windows MSI (.msi)', 'Windows MSI (.msi)'],
  releases: ['GitHub リリース一覧', 'GitHub Releases Page'],
  ms_store: ['Microsoft Store', 'Microsoft Store'],
};

const CATEGORY_META: Record<RequestCategory, { ja: string; en: string; cls: string }> = {
  title: {
    ja: '称号',
    en: 'Title',
    cls: 'bg-dl-amber/15 border-dl-amber/45 text-dl-amberLight',
  },
  medal: {
    ja: '勲章',
    en: 'Medal',
    cls: 'bg-dl-spirit/15 border-dl-spirit/45 text-dl-spirit',
  },
  spicy: {
    ja: 'ネタ枠',
    en: 'Playful',
    cls: 'bg-dl-danger/15 border-dl-danger/45 text-rose-200',
  },
};

const STATUS_META: Record<RequestStatus, { ja: string; en: string; cls: string }> = {
  new: {
    ja: '未確認',
    en: 'New',
    cls: 'bg-dl-amber/20 border-dl-amber/60 text-dl-amberLight',
  },
  adopted: {
    ja: '採用済み',
    en: 'Adopted',
    cls: 'bg-dl-vitality/15 border-dl-vitality/50 text-dl-vitality',
  },
  archived: {
    ja: '見送り',
    en: 'Archived',
    cls: 'bg-dl-card border-dl-border text-slate-400',
  },
};

export function formatRequestTime(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateYmd(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}

function formatSizeMb(bytes: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '-';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function countryCodeToFlag(code: string): string {
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper) || upper === 'XX' || upper === 'T1') return '🌐';
  return String.fromCodePoint(0x1f1e6 + (upper.charCodeAt(0) - 65), 0x1f1e6 + (upper.charCodeAt(1) - 65));
}

export function formatCountryLabel(code: string, isEn: boolean): string {
  const upper = (code || '').trim().toUpperCase();
  if (!upper) return isEn ? '(Unknown)' : '(不明)';
  if (upper === 'T1') return isEn ? '🌐 Tor Network (T1)' : '🌐 Tor ネットワーク (T1)';
  if (upper === 'XX') return isEn ? '🌐 Unknown (XX)' : '🌐 不明 (XX)';
  const flag = countryCodeToFlag(upper);
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const dn = new Intl.DisplayNames([isEn ? 'en' : 'ja'], { type: 'region' });
      const name = dn.of(upper);
      if (name && name !== upper) return `${flag} ${name} (${upper})`;
    }
  } catch {
    /* ignore unsupported locale */
  }
  return `${flag} ${upper}`;
}

export function Bars({
  rows,
  empty,
  formatKey,
  showShare = false,
  tone = 'bg-dl-amber',
}: {
  rows: { k: string; n: number; sub?: string }[];
  empty: string;
  formatKey?: (k: string) => string;
  showShare?: boolean;
  tone?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((a, r) => a + r.n, 0);
  if (!rows.length) return <p className="text-xs text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => {
        const pct = total > 0 ? Math.round((r.n / total) * 100) : 0;
        const label = formatKey ? formatKey(r.k) : r.k || '(direct / unknown)';
        return (
          <li key={r.k || '-'} className="text-xs">
            <div className="flex justify-between gap-2 text-slate-300">
              <span className="truncate">{label}</span>
              <span className="tabular-nums shrink-0 text-slate-200">
                {r.n.toLocaleString()}
                {showShare && total > 0 ? <span className="text-slate-400 ml-1">({pct}%)</span> : null}
                {r.sub ? <span className="text-slate-500 ml-1.5 text-[10.5px]">{r.sub}</span> : null}
              </span>
            </div>
            <div className="h-1.5 rounded bg-dl-border mt-0.5">
              <div className={`h-full rounded ${tone}`} style={{ width: `${(r.n / max) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function AdminDashboard() {
  const { tx, isEn, setLang } = useI18n();
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) ?? '');
  const [input, setInput] = useState('');
  const [days, setDays] = useState(14);
  const [desktopDays, setDesktopDays] = useState<DesktopDaysOption>(30);
  const [adminTab, setAdminTab] = useState<'analytics' | 'desktop' | 'beta' | 'announcements' | 'requests'>('analytics');
  const [stats, setStats] = useState<Stats | null>(null);
  const [desktopStats, setDesktopStats] = useState<DesktopDownloadStats | null>(null);
  const [betaStats, setBetaStats] = useState<BetaStats | null>(null);
  const [requests, setRequests] = useState<AwardRequestItem[]>([]);
  const [requestCounts, setRequestCounts] = useState<AwardRequestCounts>({
    total: 0,
    new: 0,
    adopted: 0,
    archived: 0,
  });
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [announcementCounts, setAnnouncementCounts] = useState<AnnouncementCounts>({
    total: 0,
    active: 0,
    draft: 0,
    expired: 0,
  });
  const [annForm, setAnnForm] = useState<AnnouncementFormState>(EMPTY_ANNOUNCEMENT_FORM);
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<number | null>(null);
  const [annSaving, setAnnSaving] = useState(false);
  const [busyAnnId, setBusyAnnId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RequestCategory>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Admin';
    let m = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m); }
    m.content = 'noindex,nofollow';
  }, []);

  const recomputeCounts = (list: AwardRequestItem[]): AwardRequestCounts => {
    const c = { total: list.length, new: 0, adopted: 0, archived: 0 };
    for (const item of list) {
      if (item.status === 'new') c.new += 1;
      else if (item.status === 'adopted') c.adopted += 1;
      else if (item.status === 'archived') c.archived += 1;
    }
    return c;
  };

  const recomputeAnnouncementCounts = (list: AnnouncementItem[]): AnnouncementCounts => {
    const now = Date.now();
    const c = { total: list.length, active: 0, draft: 0, expired: 0 };
    for (const item of list) {
      if (!item.published) c.draft += 1;
      else if (item.expiresAt !== null && item.expiresAt <= now) c.expired += 1;
      else c.active += 1;
    }
    return c;
  };

  const load = useCallback(async (t: string, d: number, dd: DesktopDaysOption, refreshGithub = false) => {
    setLoading(true); setError('');
    try {
      const headers = { authorization: `Bearer ${t}` };
      const desktopUrl = `/api/admin/desktop-downloads?days=${dd}${refreshGithub ? '&refresh=1' : ''}`;
      const [statsRes, reqRes, desktopRes, annRes, betaRes] = await Promise.all([
        fetch(`/api/admin/stats?days=${d}&tz=${-new Date().getTimezoneOffset()}`, { headers }),
        fetch('/api/admin/award-requests?status=all', { headers }),
        fetch(desktopUrl, { headers }),
        fetch('/api/admin/announcements', { headers }),
        fetch(`/api/admin/beta-downloads?days=${dd}`, { headers }),
      ]);
      if (
        statsRes.status === 401 ||
        reqRes.status === 401 ||
        desktopRes.status === 401 ||
        annRes.status === 401
      ) {
        throw new Error(tx('トークンが正しくありません', 'Invalid token'));
      }
      if (!statsRes.ok) {
        const j = await statsRes.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${statsRes.status}`);
      }
      const nextStats = await statsRes.json();
      setStats(nextStats);
      if (reqRes.ok) {
        const rq = await reqRes.json();
        const items: AwardRequestItem[] = Array.isArray(rq.requests) ? rq.requests : [];
        setRequests(items);
        setRequestCounts(rq.counts ?? recomputeCounts(items));
      }
      if (desktopRes.ok) {
        const ds = await desktopRes.json();
        setDesktopStats(ds);
      }
      setBetaStats(betaRes.ok ? await betaRes.json() : null);
      if (annRes.ok) {
        const an = await annRes.json();
        const list: AnnouncementItem[] = Array.isArray(an.announcements)
          ? sortAnnouncements(an.announcements)
          : [];
        setAnnouncements(list);
        setAnnouncementCounts(an.counts ?? recomputeAnnouncementCounts(list));
      }
      sessionStorage.setItem(TOKEN_KEY, t);
    } catch (e) {
      setStats(null);
      setDesktopStats(null); setBetaStats(null);
      setRequests([]);
      setAnnouncements([]);
      setAnnouncementCounts({ total: 0, active: 0, draft: 0, expired: 0 });
      setError(e instanceof Error ? e.message : String(e));
      if (e instanceof Error && e.message === tx('トークンが正しくありません', 'Invalid token')) { sessionStorage.removeItem(TOKEN_KEY); setToken(''); }
    } finally { setLoading(false); }
  }, [tx]);

  useEffect(() => { if (token) void load(token, days, desktopDays); }, [token, days, desktopDays, load]);

  const handleSaveAnnouncement = async () => {
    if (!token || !annForm.titleJa.trim()) return;
    setAnnSaving(true);
    setError('');
    try {
      const payload = {
        category: annForm.category,
        target: annForm.target,
        titleJa: annForm.titleJa.trim(),
        titleEn: annForm.titleEn.trim(),
        bodyJa: annForm.bodyJa.trim(),
        bodyEn: annForm.bodyEn.trim(),
        linkUrl: annForm.linkUrl.trim(),
        linkLabelJa: annForm.linkLabelJa.trim(),
        linkLabelEn: annForm.linkLabelEn.trim(),
        pinned: annForm.pinned,
        published: annForm.published,
        expiresAt: fromDatetimeLocalValue(annForm.expiresLocal),
      };
      const isEdit = editingAnnouncementId !== null;
      const res = await fetch(
        isEdit ? `/api/admin/announcements/${editingAnnouncementId}` : '/api/admin/announcements',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: {
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const saved: AnnouncementItem | null = data?.announcement ?? null;
      if (saved) {
        setAnnouncements((prev) => {
          const next = sortAnnouncements(
            isEdit
              ? prev.map((it) => (it.id === saved.id ? saved : it))
              : [saved, ...prev.filter((it) => it.id !== saved.id)]
          );
          setAnnouncementCounts(recomputeAnnouncementCounts(next));
          return next;
        });
      } else {
        await load(token, days, desktopDays);
      }
      setEditingAnnouncementId(null);
      setAnnForm(EMPTY_ANNOUNCEMENT_FORM);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAnnSaving(false);
    }
  };

  const handleEditAnnouncement = (item: AnnouncementItem) => {
    setEditingAnnouncementId(item.id);
    setAnnForm({
      category: item.category,
      target: item.target,
      titleJa: item.titleJa,
      titleEn: item.titleEn,
      bodyJa: item.bodyJa,
      bodyEn: item.bodyEn,
      linkUrl: item.linkUrl,
      linkLabelJa: item.linkLabelJa,
      linkLabelEn: item.linkLabelEn,
      pinned: item.pinned,
      published: item.published,
      expiresLocal: toDatetimeLocalValue(item.expiresAt),
    });
    const el = document.getElementById('admin-announcement-form');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleAnnouncementField = async (
    id: number,
    patch: { pinned?: boolean; published?: boolean }
  ) => {
    if (!token) return;
    setBusyAnnId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const updated: AnnouncementItem | null = data?.announcement ?? null;
      if (updated) {
        setAnnouncements((prev) => {
          const next = sortAnnouncements(prev.map((it) => (it.id === id ? updated : it)));
          setAnnouncementCounts(recomputeAnnouncementCounts(next));
          return next;
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyAnnId(null);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    if (!token) return;
    const ok = window.confirm(tx('このお知らせを削除しますか？', 'Delete this announcement?'));
    if (!ok) return;
    setBusyAnnId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      setAnnouncements((prev) => {
        const next = prev.filter((it) => it.id !== id);
        setAnnouncementCounts(recomputeAnnouncementCounts(next));
        return next;
      });
      if (editingAnnouncementId === id) {
        setEditingAnnouncementId(null);
        setAnnForm(EMPTY_ANNOUNCEMENT_FORM);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyAnnId(null);
    }
  };

  const handleApplyAnnouncementTemplate = (kind: 'sns' | 'award' | 'update' | 'maintenance') => {
    setEditingAnnouncementId(null);
    if (kind === 'sns') {
      setAnnForm({
        ...EMPTY_ANNOUNCEMENT_FORM,
        category: 'sns',
        titleJa: '公式Instagram（@dlaz_zacopastorius）で最新情報を発信中！',
        titleEn: 'Follow @dlaz_zacopastorius on Instagram for updates!',
        bodyJa: '新機能プレビューやアップデート情報を随時投稿しています。',
        bodyEn: 'Catch upcoming feature previews and release highlights.',
        linkUrl: 'https://www.instagram.com/dlaz_zacopastorius/',
        linkLabelJa: 'Instagramをフォロー →',
        linkLabelEn: 'Follow on Instagram →',
        pinned: true,
        published: true,
      });
    } else if (kind === 'award') {
      setAnnForm({
        ...EMPTY_ANNOUNCEMENT_FORM,
        category: 'award',
        titleJa: 'ユーザー応募から新勲章「〇〇」を採用しました！',
        titleEn: 'New community-requested medal "..." is now live!',
        bodyJa: '条件: ',
        bodyEn: 'Condition: ',
        linkUrl: '/guide#guide-awards-catalog',
        linkLabelJa: '勲章一覧を見る →',
        linkLabelEn: 'View Medals →',
      });
    } else if (kind === 'update') {
      setAnnForm({
        ...EMPTY_ANNOUNCEMENT_FORM,
        category: 'update',
        titleJa: 'アップデートのお知らせ',
        titleEn: 'New Update Available',
        bodyJa: '機能改善と不具合修正を行いました。',
        bodyEn: 'Includes new improvements and bug fixes.',
      });
    } else {
      setAnnForm({
        ...EMPTY_ANNOUNCEMENT_FORM,
        category: 'maintenance',
        titleJa: '【重要】APIメンテナンス・障害のお知らせ',
        titleEn: '[Notice] API Maintenance / Outage',
        bodyJa: '現在一部機能が不安定になっています。復旧までしばらくお待ちください。',
        bodyEn: 'Some features may be temporarily unstable. Thank you for your patience.',
        pinned: true,
      });
    }
  };

  const handleDraftAnnouncementFromRequest = (item: AwardRequestItem) => {
    const catJa = item.category === 'medal' ? '新勲章' : '新称号';
    const catEn = item.category === 'medal' ? 'medal' : 'title';
    setEditingAnnouncementId(null);
    setAnnForm({
      ...EMPTY_ANNOUNCEMENT_FORM,
      category: 'award',
      titleJa: `ユーザー応募から${catJa}「${item.title}」を採用しました！`,
      titleEn: `New community-requested ${catEn} "${item.title}" is now live!`,
      bodyJa: `${item.condition_idea}${item.submitter ? `（応募: ${item.submitter}）` : ''}`,
      bodyEn: item.condition_idea,
      linkUrl: '/guide#guide-awards-catalog',
      linkLabelJa: '称号・勲章一覧を見る →',
      linkLabelEn: 'View Badges →',
      pinned: false,
      published: true,
    });
    setAdminTab('announcements');
    window.setTimeout(() => {
      const el = document.getElementById('admin-announcement-form');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const previewAnnouncement = useMemo<AnnouncementItem | null>(() => {
    if (!annForm.titleJa.trim()) return null;
    const now = Date.now();
    return {
      id: editingAnnouncementId ?? 0,
      slug: 'preview',
      category: annForm.category,
      titleJa: annForm.titleJa.trim(),
      titleEn: annForm.titleEn.trim(),
      bodyJa: annForm.bodyJa.trim(),
      bodyEn: annForm.bodyEn.trim(),
      linkUrl: annForm.linkUrl.trim(),
      linkLabelJa: annForm.linkLabelJa.trim(),
      linkLabelEn: annForm.linkLabelEn.trim(),
      pinned: annForm.pinned,
      published: true,
      target: annForm.target,
      expiresAt: fromDatetimeLocalValue(annForm.expiresLocal),
      createdAt: now,
      updatedAt: now,
    };
  }, [annForm, editingAnnouncementId]);

  const handleUpdateStatus = async (id: number, status: RequestStatus) => {
    if (!token) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/award-requests/${id}`, {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      setRequests((prev) => {
        const next = prev.map((it) => (it.id === id ? { ...it, status } : it));
        setRequestCounts(recomputeCounts(next));
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRequest = async (id: number) => {
    if (!token) return;
    const ok = window.confirm(tx('このリクエストを削除しますか？', 'Delete this request?'));
    if (!ok) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/award-requests/${id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      setRequests((prev) => {
        const next = prev.filter((it) => it.id !== id);
        setRequestCounts(recomputeCounts(next));
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyRequest = async (item: AwardRequestItem) => {
    const catLabel = CATEGORY_META[item.category]?.ja ?? item.category;
    const lines = [
      `[${catLabel}] ${item.title}`,
      `条件: ${item.condition_idea}`,
      item.description ? `説明文: ${item.description}` : '',
      item.submitter ? `応募者: ${item.submitter}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1600);
    } catch {
      /* ignore clipboard failures */
    }
  };

  const filteredRequests = useMemo(
    () =>
      requests.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        return true;
      }),
    [requests, statusFilter, categoryFilter]
  );

  const newBetaFeedback = betaStats?.feedback.filter((f) => f.status === 'new').length ?? 0;
  const avgDailyViews = stats?.daily.length ? Math.round(stats.totals.views / stats.daily.length) : 0;
  const maxDaily = Math.max(1, ...(stats?.daily.map((d) => d.views) ?? [1]));
  const maxDesktopDaily = Math.max(1, ...(desktopStats?.tracked.daily.map((d) => d.downloads) ?? [1]));
  const maxReleaseDownloads = Math.max(1, ...(desktopStats?.github.releases.map((r) => r.installerDownloads) ?? [1]));
  const topDesktopCountry = useMemo(() => {
    const rows = desktopStats?.tracked.countries ?? [];
    if (!rows.length) return null;
    const total = rows.reduce((a, r) => a + r.n, 0);
    const top = rows[0];
    return {
      code: top.k,
      n: top.n,
      pct: total > 0 ? Math.round((top.n / total) * 100) : 0,
      countryCount: rows.filter((r) => Boolean(r.k)).length,
    };
  }, [desktopStats]);
  const empty = tx('データなし', 'No data');

  return (
    <div className="min-h-screen bg-dl-bg text-slate-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="admin-title" className="text-xl font-bold text-dl-amber">{tx('管理ダッシュボード', 'Admin Dashboard')}</h1>
          <div className="flex items-center gap-2 text-xs">
            <button type="button" onClick={() => setLang(isEn ? 'ja' : 'en')} className="px-2 py-1 rounded border border-dl-border cursor-pointer">{isEn ? '日本語' : 'English'}</button>
            <a href="/" className="px-2 py-1 rounded border border-dl-border">{tx('サイトへ戻る', 'Back to site')}</a>
          </div>
        </header>

        {!token ? (
          <form
            id="admin-login"
            className="bg-dl-panel border border-dl-border rounded-xl p-5 space-y-3 max-w-md"
            onSubmit={(e) => { e.preventDefault(); if (input.trim()) setToken(input.trim()); }}
          >
            <label htmlFor="admin-token-input" className="text-sm text-slate-300">{tx('管理者トークン', 'Admin token')}</label>
            <input id="admin-token-input" type="password" autoComplete="off" value={input} onChange={(e) => setInput(e.target.value)} className="w-full bg-dl-card border border-dl-border rounded px-3 py-2 text-sm" />
            <button id="admin-login-btn" type="submit" className="px-4 py-2 rounded bg-dl-amber text-black text-sm font-semibold cursor-pointer">{tx('ログイン', 'Sign in')}</button>
            {error && <p id="admin-error" className="text-xs text-dl-danger">{error}</p>}
          </form>
        ) : (
          <>
            {/* Top-level Admin Tabs & Controls */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-dl-panel border border-dl-border">
                <button
                  id="admin-tab-analytics"
                  type="button"
                  onClick={() => setAdminTab('analytics')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition ${
                    adminTab === 'analytics'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tx('利用状況', 'Analytics')}
                </button>
                <button
                  id="admin-tab-desktop"
                  type="button"
                  onClick={() => setAdminTab('desktop')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
                    adminTab === 'desktop'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{tx('デスクトップDL', 'Desktop DL')}</span>
                  {desktopStats && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                        adminTab === 'desktop'
                          ? 'bg-black/20 text-black'
                          : 'bg-dl-spirit/25 text-dl-spirit'
                      }`}
                    >
                      {desktopStats.github.totalInstallerDownloads.toLocaleString()}
                    </span>
                  )}
                </button>
                <button
                  id="admin-tab-beta"
                  type="button"
                  onClick={() => setAdminTab('beta')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
                    adminTab === 'beta' ? 'bg-dl-amber text-black' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{tx('β版', 'Beta')}</span>
                  {newBetaFeedback > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                        adminTab === 'beta' ? 'bg-black/20 text-black' : 'bg-dl-danger text-white'
                      }`}
                    >
                      {newBetaFeedback}
                    </span>
                  )}
                </button>
                <button
                  id="admin-tab-announcements"
                  type="button"
                  onClick={() => setAdminTab('announcements')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
                    adminTab === 'announcements'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{tx('お知らせ管理', 'Announcements')}</span>
                  {announcementCounts.active > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                        adminTab === 'announcements'
                          ? 'bg-black/20 text-black'
                          : 'bg-dl-vitality/25 text-dl-vitality'
                      }`}
                    >
                      {announcementCounts.active}
                    </span>
                  )}
                </button>
                <button
                  id="admin-tab-requests"
                  type="button"
                  onClick={() => setAdminTab('requests')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
                    adminTab === 'requests'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{tx('称号・勲章リクエスト', 'Badge Requests')}</span>
                  {requestCounts.new > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                        adminTab === 'requests'
                          ? 'bg-black/20 text-black'
                          : 'bg-dl-danger text-white'
                      }`}
                    >
                      {requestCounts.new}
                    </span>
                  )}
                </button>
              </div>

              {adminTab === 'analytics' &&
                [7, 14, 30, 90].map((d) => (
                  <button key={d} type="button" onClick={() => setDays(d)} className={`px-3 py-1.5 rounded border cursor-pointer ${days === d ? 'bg-dl-amber text-black border-dl-amber font-semibold' : 'border-dl-border'}`}>{tx(`${d}日`, `${d}d`)}</button>
                ))}
              {(adminTab === 'desktop' || adminTab === 'beta') && (
                <>
                  {([7, 14, 30, 90, 'all'] as const).map((d) => (
                    <button
                      key={String(d)}
                      type="button"
                      onClick={() => setDesktopDays(d)}
                      className={`px-3 py-1.5 rounded border cursor-pointer ${desktopDays === d ? 'bg-dl-amber text-black border-dl-amber font-semibold' : 'border-dl-border'}`}
                    >
                      {d === 'all' ? tx('全期間', 'All') : tx(`${d}日`, `${d}d`)}
                    </button>
                  ))}
                  {adminTab === 'desktop' && <button
                    type="button"
                    onClick={() => void load(token, days, desktopDays, true)}
                    className="px-3 py-1.5 rounded border border-dl-spirit/50 text-dl-spirit hover:bg-dl-spirit/15 cursor-pointer"
                  >
                    {loading ? '…' : tx('GitHub再同期', 'Sync GitHub')}
                  </button>}
                </>
              )}
              <button type="button" onClick={() => void load(token, days, desktopDays)} className="px-3 py-1.5 rounded border border-dl-border cursor-pointer">{loading ? '…' : tx('更新', 'Refresh')}</button>
              <button type="button" onClick={() => { sessionStorage.removeItem(TOKEN_KEY); setToken(''); setStats(null); setDesktopStats(null); setBetaStats(null); setRequests([]); setAnnouncements([]); setAnnouncementCounts({ total: 0, active: 0, draft: 0, expired: 0 }); }} className="px-3 py-1.5 rounded border border-dl-border cursor-pointer ml-auto">{tx('ログアウト', 'Sign out')}</button>
            </div>

            {error && <p id="admin-error" className="text-sm text-dl-danger">{error}</p>}

            {adminTab === 'analytics' ? (
              stats && (
                <div id="admin-stats" className="space-y-5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {([
                      [tx('総PV', 'Total views'), stats.totals.views, stats.previous?.views ?? null],
                      [tx('延べ訪問者(日次匿名)', 'Visitor-days (anon.)'), stats.totals.visitors, stats.previous?.visitors ?? null],
                      [tx('分析した人(日次匿名)', 'Analyzed (visitor-days)'), stats.totals.analyzed, stats.previous?.analyzed ?? null],
                      [tx('1日平均PV', 'Avg views / day'), avgDailyViews],
                    ] as [string, number, (number | null)?][]).map(([l, v, prev]) => (
                      <div key={l} className="bg-dl-panel border border-dl-border rounded-xl p-4">
                        <div className="text-[11px] text-slate-400">{l}</div>
                        <div className="text-2xl font-bold text-dl-amber tabular-nums">{v}</div>
                        {prev !== undefined && <ChangeBadge current={v} previous={prev} />}
                      </div>
                    ))}
                  </div>
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                    <h2 className="text-sm font-semibold mb-3">{tx('日別PV / 訪問者', 'Daily views / visitors')}</h2>
                    {stats.daily.length === 0 ? <p className="text-xs text-slate-500">{empty}</p> : (
                      <div className="flex items-stretch gap-2 h-36 pt-2">
                        {stats.daily.map((d) => (
                          <div key={d.day} className="flex-1 h-full flex flex-col items-center gap-1 min-w-0" title={`${d.day}: ${d.views} PV / ${d.visitors} visitors`}>
                            <div className="flex-1 w-full flex flex-col justify-end items-center min-h-0">
                              <span className="text-[10px] font-mono tabular-nums text-dl-amberLight mb-0.5">{d.views}</span>
                              <div
                                className="w-full max-w-14 rounded-t bg-dl-amber/85 transition-all"
                                style={{ height: `${Math.max(4, Math.round((d.views / maxDaily) * 100))}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">{d.day.slice(5)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                  <UsageHoursPanel usage={stats.usage} empty={empty} />
                  <TrafficInsightsPanel traffic={stats.traffic} empty={empty} />
                  <TaggedLinkBuilder />
                  <SearchLogPanel searches={stats.searches} days={stats.days} token={token} empty={empty} />
                  <div className="grid md:grid-cols-2 gap-4">
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">{tx('機能の利用状況', 'Feature usage')}</h2>
                      <table className="w-full text-xs">
                        <thead><tr className="text-slate-400 text-left"><th className="pb-1">{tx('イベント', 'Event')}</th><th className="text-right">{tx('回数', 'Count')}</th><th className="text-right">{tx('人数', 'Visitors')}</th></tr></thead>
                        <tbody>
                          {stats.events.map((e) => (
                            <tr key={e.event} className="border-t border-dl-border"><td className="py-1">{EVENT_LABELS[e.event] ? tx(...EVENT_LABELS[e.event]) : e.event}</td><td className="text-right tabular-nums">{e.n}</td><td className="text-right tabular-nums">{e.visitors}</td></tr>
                          ))}
                        </tbody>
                      </table>
                      {stats.events.length === 0 && <p className="text-xs text-slate-500">{empty}</p>}
                    </section>
                    <div className="space-y-4">
                      <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('言語', 'Language')}</h2><Bars rows={stats.langs} empty={empty} showShare /></section>
                      <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('端末', 'Devices')}</h2><Bars rows={stats.devices} empty={empty} showShare /></section>
                    </div>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('参照元サイト（PV）', 'Referring sites (views)')}</h2><Bars rows={stats.refs} empty={empty} showShare /></section>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">{tx('国', 'Countries')}</h2>
                      <Bars rows={stats.countries} empty={empty} showShare formatKey={(k) => formatCountryLabel(k, isEn)} />
                    </section>
                  </div>
                </div>
              )
            ) : adminTab === 'beta' ? (
              betaStats
                ? <BetaPanel token={token} days={desktopDays} stats={betaStats} onReload={() => load(token, days, desktopDays)} />
                : !loading && <p className="text-xs text-slate-400">{tx('β版のデータを取得できませんでした', 'Could not load the beta data')}</p>
            ) : adminTab === 'desktop' ? (
              desktopStats && (
                <div id="admin-desktop-downloads" className="space-y-5">
                  {/* Top KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-dl-panel border border-dl-amber/40 rounded-xl p-4 space-y-1">
                      <div className="text-[11px] text-slate-400">
                        {tx('累計DL数 (GitHub公式・初版〜現在)', 'All-Time GitHub Releases DL')}
                      </div>
                      <div className="text-2xl font-bold text-dl-amber tabular-nums">
                        {desktopStats.github.totalInstallerDownloads.toLocaleString()}
                      </div>
                      <div className="text-[10.5px] text-slate-400 font-mono">
                        .exe: {desktopStats.github.byFormat.exe.toLocaleString()} · .msi: {desktopStats.github.byFormat.msi.toLocaleString()}
                        {desktopStats.github.byFormat.msix > 0 ? ` · .msix: ${desktopStats.github.byFormat.msix.toLocaleString()}` : ''}
                      </div>
                    </div>

                    <div className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-1">
                      <div className="text-[11px] text-slate-400">
                        {desktopDays === 'all'
                          ? tx('サイト経由DL (累計)', 'Site-Tracked DL (All-Time)')
                          : tx(`サイト経由DL (${desktopDays}日間)`, `Site-Tracked DL (${desktopDays}d)`)}
                      </div>
                      <div className="text-2xl font-bold text-dl-spirit tabular-nums">
                        {desktopStats.tracked.periodTotal.toLocaleString()}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {tx(
                          `累計 ${desktopStats.tracked.allTimeTotal.toLocaleString()} · 日次匿名 ${desktopStats.tracked.periodVisitors.toLocaleString()}人`,
                          `All-time ${desktopStats.tracked.allTimeTotal.toLocaleString()} · ${desktopStats.tracked.periodVisitors.toLocaleString()} anon. visitors`
                        )}
                      </div>
                    </div>

                    <div className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-1">
                      <div className="text-[11px] text-slate-400">
                        {tx('本日 / 直近7日 (サイト経由)', 'Today / Last 7d (Site-Tracked)')}
                      </div>
                      <div className="text-2xl font-bold text-dl-vitality tabular-nums">
                        {desktopStats.tracked.today.toLocaleString()}
                        <span className="text-sm font-normal text-slate-400 mx-1">/</span>
                        <span className="text-lg text-slate-200">{desktopStats.tracked.last7d.toLocaleString()}</span>
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {desktopStats.github.latestTag
                          ? tx(`最新リリース: ${desktopStats.github.latestTag}`, `Latest release: ${desktopStats.github.latestTag}`)
                          : tx('最新リリース取得待ち', 'Pending release sync')}
                      </div>
                    </div>

                    <div className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-1">
                      <div className="text-[11px] text-slate-400">
                        {tx('最多DL国 / 対象国数', 'Top Country / Countries')}
                      </div>
                      <div className="text-base font-bold text-white truncate">
                        {topDesktopCountry
                          ? formatCountryLabel(topDesktopCountry.code, isEn)
                          : tx('計測待ち', 'Awaiting data')}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {topDesktopCountry
                          ? tx(
                              `${topDesktopCountry.n.toLocaleString()}件 (${topDesktopCountry.pct}%) · 計${topDesktopCountry.countryCount}か国`,
                              `${topDesktopCountry.n.toLocaleString()} (${topDesktopCountry.pct}%) · ${topDesktopCountry.countryCount} countries`
                            )
                          : tx('サイト経由DL発生後に集計', 'Populates on site downloads')}
                      </div>
                    </div>
                  </div>

                  <StoreStatsPanel
                    token={token}
                    days={desktopDays}
                    clicks={desktopStats.tracked.channels.find((c) => c.k === 'ms_store')?.n ?? 0}
                  />

                  {/* Data Source & Accuracy Notice */}
                  <div className="rounded-xl bg-dl-panel/80 border border-dl-border p-3.5 text-[11.5px] text-slate-300 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {tx('集計ソースについて', 'About Download Data Sources')}
                      </span>
                      <span className="text-[10.5px] font-mono text-slate-400">
                        GitHub Sync: {formatRequestTime(Date.parse(desktopStats.github.fetchedAt))}
                        {desktopStats.github.cached ? ' (cache)' : ' (live)'}
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-400 leading-relaxed">
                      <li>
                        {tx(
                          'GitHub公式リリース累計：初版（v1.0.0）から現在までの全 .exe / .msi ダウンロード実数（GitHub API 取得・アプリ内自動更新のDLも含む）。GitHubの仕様上、過去分の国別内訳は提供されません。',
                          'GitHub Releases Cumulative: Exact historical .exe / .msi downloads since v1.0.0 (including in-app auto-updates) fetched via GitHub API. GitHub does not expose per-country metadata.'
                        )}
                      </li>
                      <li>
                        {tx(
                          '国別・地域別・日別・流入元：本サイト（dlaz.win）のダウンロードリンク（/api/download/desktop）経由分を Cloudflare Workers の国/地域情報でリアルタイム集計しています（匿名・Cookie不使用）。',
                          'Country / Region / Daily / Referrer: Tracked in real time via Cloudflare Workers (/api/download/desktop) for downloads initiated through dlaz.win (anonymous, cookieless).'
                        )}
                      </li>
                      <li>
                        {tx(
                          'Microsoft Store：ストア経由の入手数・インストール数は、Microsoft の集計を上の「Microsoft Store 版」に表示します。',
                          'Microsoft Store: Acquisitions and installs counted by Microsoft are shown in the Microsoft Store section above.'
                        )}
                      </li>
                    </ul>
                    {desktopStats.github.error && (
                      <p className="text-dl-amberLight font-mono text-[11px] pt-1">
                        ⚠ {tx('GitHub API 取得エラー: ', 'GitHub API warning: ')}
                        {desktopStats.github.error}
                        {desktopStats.github.cached &&
                          tx('（前回取得できた数字を表示しています）', ' (showing the last numbers received)')}
                      </p>
                    )}
                  </div>

                  {/* GitHub Release-by-Release Historical Table */}
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold">
                        {tx('バージョン別・ファイル別 累計ダウンロード数（GitHub公式・初版〜現在）', 'Historical Downloads by Release & File (GitHub Releases)')}
                      </h2>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {tx(
                          `公開リリース ${desktopStats.github.releases.length}件`,
                          `${desktopStats.github.releases.length} releases`
                        )}
                      </span>
                    </div>
                    {desktopStats.github.releases.length === 0 ? (
                      <p className="text-xs text-slate-500">{empty}</p>
                    ) : (
                      <div className="space-y-3">
                        {desktopStats.github.releases.map((rel) => {
                          const sharePct =
                            desktopStats.github.totalInstallerDownloads > 0
                              ? Math.round((rel.installerDownloads / desktopStats.github.totalInstallerDownloads) * 100)
                              : 0;
                          return (
                            <div
                              key={rel.tagName || rel.name}
                              className="rounded-lg bg-dl-card/70 border border-dl-border p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <a
                                    href={rel.htmlUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-bold text-dl-amberLight hover:underline font-mono"
                                  >
                                    {rel.tagName || rel.name}
                                  </a>
                                  {rel.prerelease && (
                                    <span className="px-1.5 py-0.5 rounded bg-dl-spirit/20 border border-dl-spirit/40 text-[10px] text-dl-spirit">
                                      Pre-release
                                    </span>
                                  )}
                                  <span className="text-[11px] text-slate-400 font-mono">
                                    {formatDateYmd(rel.publishedAt)}
                                  </span>
                                </div>
                                <div className="text-xs font-mono tabular-nums text-white font-semibold">
                                  {rel.installerDownloads.toLocaleString()} DL
                                  <span className="text-slate-400 font-normal ml-1.5">({sharePct}%)</span>
                                </div>
                              </div>
                              <div className="h-1.5 rounded bg-dl-border overflow-hidden">
                                <div
                                  className="h-full rounded bg-dl-amber"
                                  style={{ width: `${Math.max(rel.installerDownloads > 0 ? 3 : 0, Math.round((rel.installerDownloads / maxReleaseDownloads) * 100))}%` }}
                                />
                              </div>
                              {rel.assets.length > 0 && (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[11px]">
                                    <thead>
                                      <tr className="text-slate-500 text-left">
                                        <th className="py-1 font-medium">{tx('ファイル名', 'Asset')}</th>
                                        <th className="py-1 font-medium text-right">{tx('形式', 'Type')}</th>
                                        <th className="py-1 font-medium text-right">{tx('サイズ', 'Size')}</th>
                                        <th className="py-1 font-medium text-right">{tx('DL数', 'Downloads')}</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {rel.assets.map((asset) => (
                                        <tr key={asset.name} className="border-t border-dl-border/60">
                                          <td className="py-1 font-mono text-slate-300 break-all pr-2">{asset.name}</td>
                                          <td className="py-1 text-right uppercase font-mono text-slate-400">{asset.format}</td>
                                          <td className="py-1 text-right font-mono text-slate-400 whitespace-nowrap">{formatSizeMb(asset.size)}</td>
                                          <td className="py-1 text-right font-mono tabular-nums font-semibold text-dl-amberLight">
                                            {asset.downloadCount.toLocaleString()}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Daily Site-Tracked Downloads Chart */}
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                    <h2 className="text-sm font-semibold mb-3">
                      {tx('日別ダウンロード数（サイト経由・計測分）', 'Daily Downloads (Site-Tracked)')}
                    </h2>
                    {desktopStats.tracked.daily.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {tx('まだサイト経由のダウンロード記録がありません。', 'No site-tracked downloads recorded in this period yet.')}
                      </p>
                    ) : (
                      <div className="flex items-stretch gap-2 h-36 pt-2">
                        {desktopStats.tracked.daily.map((d) => (
                          <div
                            key={d.day}
                            className="flex-1 h-full flex flex-col items-center gap-1 min-w-0"
                            title={`${d.day}: ${d.downloads} DL / ${d.visitors} visitors`}
                          >
                            <div className="flex-1 w-full flex flex-col justify-end items-center min-h-0">
                              <span className="text-[10px] font-mono tabular-nums text-dl-spirit mb-0.5">{d.downloads}</span>
                              <div
                                className="w-full max-w-14 rounded-t bg-dl-spirit/85 transition-all"
                                style={{ height: `${Math.max(4, Math.round((d.downloads / maxDesktopDaily) * 100))}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">{d.day.slice(5)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Country & Region Breakdown */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">
                        {tx('国別ダウンロード（Country）', 'Downloads by Country')}
                      </h2>
                      <Bars
                        rows={desktopStats.tracked.countries.map((c) => ({
                          k: c.k,
                          n: c.n,
                          sub: tx(`${c.visitors}人`, `${c.visitors} uniq`),
                        }))}
                        empty={empty}
                        showShare
                        tone="bg-dl-spirit"
                        formatKey={(k) => formatCountryLabel(k, isEn)}
                      />
                    </section>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">
                        {tx('地域・都道府県 / 州別（Region）', 'Downloads by Region')}
                      </h2>
                      <Bars
                        rows={desktopStats.tracked.regions.map((r) => ({
                          k: `${r.country}|${r.region}`,
                          n: r.n,
                        }))}
                        empty={empty}
                        showShare
                        tone="bg-dl-vitality"
                        formatKey={(k) => {
                          const [country, region] = k.split('|');
                          return `${countryCodeToFlag(country)} ${country || '??'} · ${region}`;
                        }}
                      />
                    </section>
                  </div>

                  {/* Channel / Version / Lang / Referrer */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">
                        {tx('形式・経路別（Channel）', 'By Format / Channel')}
                      </h2>
                      <Bars
                        rows={desktopStats.tracked.channels}
                        empty={empty}
                        showShare
                        formatKey={(k) => (CHANNEL_LABELS[k] ? tx(...CHANNEL_LABELS[k]) : k || '(unknown)')}
                      />
                    </section>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">
                        {tx('バージョン別（サイト経由）', 'By Version (Site-Tracked)')}
                      </h2>
                      <Bars rows={desktopStats.tracked.versions} empty={empty} showShare />
                    </section>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">
                        {tx('言語別（サイト経由）', 'By Language')}
                      </h2>
                      <Bars
                        rows={desktopStats.tracked.langs}
                        empty={empty}
                        showShare
                        formatKey={(k) => (k === 'ja' ? '日本語 (ja)' : k === 'en' ? 'English (en)' : k || '(unknown)')}
                      />
                    </section>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <h2 className="text-sm font-semibold mb-3">
                        {tx('流入元別（Referrers）', 'By Referrer')}
                      </h2>
                      <Bars rows={desktopStats.tracked.refs} empty={empty} showShare />
                    </section>
                  </div>

                  {/* Recent Download Events Log */}
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-3">
                    <h2 className="text-sm font-semibold">
                      {tx('直近のダウンロード履歴（最新25件・匿名）', 'Recent Site Downloads (Latest 25 · Anonymous)')}
                    </h2>
                    {desktopStats.tracked.recent.length === 0 ? (
                      <p className="text-xs text-slate-500">{empty}</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-slate-400 text-left border-b border-dl-border">
                              <th className="py-1.5 pr-3">{tx('日時', 'Time')}</th>
                              <th className="py-1.5 pr-3">{tx('国 / 地域', 'Country / Region')}</th>
                              <th className="py-1.5 pr-3">{tx('形式', 'Channel')}</th>
                              <th className="py-1.5 pr-3">{tx('Ver', 'Ver')}</th>
                              <th className="py-1.5 pr-3">{tx('言語', 'Lang')}</th>
                              <th className="py-1.5">{tx('流入元', 'Referrer')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {desktopStats.tracked.recent.map((row, idx) => (
                              <tr key={`${row.ts}-${idx}`} className="border-t border-dl-border/60 text-slate-300">
                                <td className="py-1.5 pr-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                                  {formatRequestTime(row.ts)}
                                </td>
                                <td className="py-1.5 pr-3 whitespace-nowrap">
                                  {formatCountryLabel(row.country, isEn)}
                                  {row.region ? <span className="text-slate-400 ml-1">· {row.region}</span> : null}
                                </td>
                                <td className="py-1.5 pr-3 font-mono text-[11px] whitespace-nowrap">
                                  {row.channel}
                                </td>
                                <td className="py-1.5 pr-3 font-mono text-[11px] text-dl-amberLight whitespace-nowrap">
                                  {row.version || '-'}
                                </td>
                                <td className="py-1.5 pr-3 font-mono text-[11px] uppercase">
                                  {row.lang || '-'}
                                </td>
                                <td className="py-1.5 text-[11px] text-slate-400 truncate max-w-[160px]">
                                  {row.ref || '(direct)'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )
            ) : adminTab === 'announcements' ? (
              <div id="admin-announcements" className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: tx('全件', 'Total'), value: announcementCounts.total, color: 'text-white' },
                    { label: tx('公開中', 'Active'), value: announcementCounts.active, color: 'text-dl-vitality' },
                    { label: tx('非公開 / 下書き', 'Draft / Hidden'), value: announcementCounts.draft, color: 'text-slate-400' },
                    { label: tx('期限切れ', 'Expired'), value: announcementCounts.expired, color: 'text-dl-amberLight' },
                  ].map((s) => (
                    <div key={s.label} className="bg-dl-panel border border-dl-border rounded-xl p-3.5">
                      <div className="text-[11px] text-slate-400">{s.label}</div>
                      <div className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</div>
                    </div>
                  ))}
                </div>

                {/* Live sync info banner */}
                <div className="rounded-xl bg-dl-panel/80 border border-dl-border p-3 text-[11.5px] text-slate-300 leading-relaxed">
                  {tx(
                    'ここで追加・編集・削除したお知らせは Web版（dlaz.win）とデスクトップアプリ版の両方へ自動反映されます（デスクトップ版のアップデート不要）。',
                    'Announcements created, edited, or deleted here automatically sync to both the Web app and Desktop app (no desktop app update required).'
                  )}
                </div>

                {/* Create / Edit Form */}
                <form
                  id="admin-announcement-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSaveAnnouncement();
                  }}
                  className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-white">
                      {editingAnnouncementId !== null
                        ? tx(`お知らせを編集 (#${editingAnnouncementId})`, `Edit Announcement (#${editingAnnouncementId})`)
                        : tx('新しいお知らせを追加', 'Create New Announcement')}
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-slate-400 mr-0.5">{tx('テンプレート:', 'Templates:')}</span>
                      <button
                        type="button"
                        onClick={() => handleApplyAnnouncementTemplate('sns')}
                        className="px-2 py-1 rounded border border-pink-400/40 bg-pink-500/10 text-pink-200 hover:bg-pink-500/20 cursor-pointer"
                      >
                        {tx('Instagram / SNS', 'Instagram / SNS')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyAnnouncementTemplate('award')}
                        className="px-2 py-1 rounded border border-dl-amber/40 bg-dl-amber/10 text-dl-amberLight hover:bg-dl-amber/20 cursor-pointer"
                      >
                        {tx('新勲章・称号', 'New Medal/Title')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyAnnouncementTemplate('update')}
                        className="px-2 py-1 rounded border border-sky-400/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20 cursor-pointer"
                      >
                        {tx('アップデート', 'Update')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyAnnouncementTemplate('maintenance')}
                        className="px-2 py-1 rounded border border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                      >
                        {tx('重要・メンテ', 'Maintenance')}
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">{tx('カテゴリ', 'Category')}</span>
                      <select
                        value={annForm.category}
                        onChange={(e) =>
                          setAnnForm((prev) => ({ ...prev, category: e.target.value as AnnouncementCategory }))
                        }
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-2.5 py-2 text-slate-100"
                      >
                        {(['sns', 'award', 'update', 'info', 'maintenance'] as const).map((cat) => (
                          <option key={cat} value={cat}>
                            {isEn ? ANNOUNCEMENT_CATEGORY_META[cat].en : ANNOUNCEMENT_CATEGORY_META[cat].ja}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">{tx('配信対象', 'Target Platform')}</span>
                      <select
                        value={annForm.target}
                        onChange={(e) =>
                          setAnnForm((prev) => ({ ...prev, target: e.target.value as AnnouncementTarget }))
                        }
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-2.5 py-2 text-slate-100"
                      >
                        {(['all', 'web', 'desktop'] as const).map((tgt) => (
                          <option key={tgt} value={tgt}>
                            {isEn ? ANNOUNCEMENT_TARGET_META[tgt].en : ANNOUNCEMENT_TARGET_META[tgt].ja}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('公開終了日時（任意・空欄で無期限）', 'Expires At (Optional)')}
                      </span>
                      <input
                        type="datetime-local"
                        value={annForm.expiresLocal}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, expiresLocal: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-2.5 py-2 text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('タイトル（日本語・必須）', 'Title (Japanese, required)')}
                      </span>
                      <input
                        id="ann-title-ja"
                        type="text"
                        required
                        maxLength={120}
                        placeholder={tx('例: 公式Instagramアカウントを開設しました！', 'e.g. Official Instagram is live!')}
                        value={annForm.titleJa}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, titleJa: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('タイトル（英語・任意）', 'Title (English, optional)')}
                      </span>
                      <input
                        id="ann-title-en"
                        type="text"
                        maxLength={140}
                        placeholder="Optional English headline (falls back to JP if blank)"
                        value={annForm.titleEn}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, titleEn: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('補足本文（日本語・任意）', 'Details (Japanese, optional)')}
                      </span>
                      <textarea
                        rows={2}
                        maxLength={400}
                        placeholder={tx('例: 新機能やオーバーレイ開発情報を発信中です。', 'Optional details...')}
                        value={annForm.bodyJa}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, bodyJa: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('補足本文（英語・任意）', 'Details (English, optional)')}
                      </span>
                      <textarea
                        rows={2}
                        maxLength={400}
                        placeholder="Optional English details..."
                        value={annForm.bodyEn}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, bodyEn: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('リンクURL（任意・https:// または /guide 等）', 'Link URL (https:// or /path)')}
                      </span>
                      <input
                        type="text"
                        maxLength={300}
                        placeholder="https://... or /guide#guide-awards-catalog"
                        value={annForm.linkUrl}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, linkUrl: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100 font-mono text-[11.5px]"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('ボタン名（日本語・任意）', 'Button Label (JP, optional)')}
                      </span>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder={tx('例: Instagramをフォロー →', 'e.g. Follow →')}
                        value={annForm.linkLabelJa}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, linkLabelJa: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-slate-300 font-medium">
                        {tx('ボタン名（英語・任意）', 'Button Label (EN, optional)')}
                      </span>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="e.g. Follow on Instagram →"
                        value={annForm.linkLabelEn}
                        onChange={(e) => setAnnForm((prev) => ({ ...prev, linkLabelEn: e.target.value }))}
                        className="w-full bg-dl-card border border-dl-border rounded-lg px-3 py-2 text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={annForm.pinned}
                          onChange={(e) => setAnnForm((prev) => ({ ...prev, pinned: e.target.checked }))}
                          className="accent-amber-500"
                        />
                        <span className="text-slate-200">{tx('最上部にピン留め', 'Pin to top')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={annForm.published}
                          onChange={(e) => setAnnForm((prev) => ({ ...prev, published: e.target.checked }))}
                          className="accent-amber-500"
                        />
                        <span className="text-slate-200">{tx('今すぐ公開する', 'Published')}</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      {editingAnnouncementId !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAnnouncementId(null);
                            setAnnForm(EMPTY_ANNOUNCEMENT_FORM);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-dl-border bg-dl-card text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          {tx('編集キャンセル', 'Cancel edit')}
                        </button>
                      )}
                      <button
                        id="btn-save-announcement"
                        type="submit"
                        disabled={annSaving || !annForm.titleJa.trim()}
                        className="px-4 py-1.5 rounded-lg bg-dl-amber text-black text-xs font-bold hover:bg-dl-amberLight transition cursor-pointer disabled:opacity-50"
                      >
                        {annSaving
                          ? tx('保存中...', 'Saving...')
                          : editingAnnouncementId !== null
                            ? tx('変更を保存', 'Save Changes')
                            : tx('お知らせを追加', 'Publish Announcement')}
                      </button>
                    </div>
                  </div>

                  {/* Live Preview */}
                  {previewAnnouncement && (
                    <div className="pt-2 border-t border-dl-border/70 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-400">
                        {tx('バナープレビュー', 'Live Banner Preview')}
                      </div>
                      <HomeAnnouncementsBar
                        announcements={[previewAnnouncement]}
                        dismissedMap={{}}
                        onDismiss={() => {}}
                        onNavigateInternal={() => {}}
                      />
                    </div>
                  )}
                </form>

                {/* Registered Announcements List */}
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-white">
                    {tx(`登録済みのお知らせ（${announcements.length}件）`, `Announcements (${announcements.length})`)}
                  </h2>
                  {announcements.length === 0 ? (
                    <div className="bg-dl-panel border border-dl-border rounded-xl p-8 text-center text-xs text-slate-400">
                      {tx('登録されているお知らせはまだありません。上のフォームから追加してください。', 'No announcements yet. Create one using the form above.')}
                    </div>
                  ) : (
                    announcements.map((item) => {
                      const isExpired = item.expiresAt !== null && item.expiresAt <= Date.now();
                      const isBusy = busyAnnId === item.id;
                      const catCls = ANNOUNCEMENT_CAT_BADGE_CLS[item.category] ?? ANNOUNCEMENT_CAT_BADGE_CLS.info;
                      return (
                        <article
                          key={item.id}
                          data-admin-announcement-id={item.id}
                          className={`bg-dl-panel border rounded-xl p-4 space-y-2.5 ${
                            !item.published || isExpired ? 'border-dl-border/70 opacity-75' : 'border-dl-border'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                                <span className={`px-2 py-0.5 rounded border font-bold ${catCls}`}>
                                  {isEn
                                    ? ANNOUNCEMENT_CATEGORY_META[item.category].en
                                    : ANNOUNCEMENT_CATEGORY_META[item.category].ja}
                                </span>
                                {item.published && !isExpired ? (
                                  <span className="px-2 py-0.5 rounded border border-dl-vitality/50 bg-dl-vitality/15 text-dl-vitality font-bold">
                                    {tx('公開中', 'Live')}
                                  </span>
                                ) : isExpired ? (
                                  <span className="px-2 py-0.5 rounded border border-dl-amber/40 bg-dl-amber/10 text-dl-amberLight font-bold">
                                    {tx('期限切れ', 'Expired')}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded border border-dl-border bg-dl-card text-slate-400 font-bold">
                                    {tx('非公開', 'Hidden')}
                                  </span>
                                )}
                                {item.pinned && (
                                  <span className="px-1.5 py-0.5 rounded border border-dl-amber/50 bg-dl-amber/15 text-dl-amberLight font-bold">
                                    {tx('固定', 'Pinned')}
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded bg-dl-card border border-dl-border text-slate-300">
                                  {isEn
                                    ? ANNOUNCEMENT_TARGET_META[item.target].en
                                    : ANNOUNCEMENT_TARGET_META[item.target].ja}
                                </span>
                                <span className="font-mono text-slate-500">
                                  #{item.id} · {formatRequestTime(item.createdAt)}
                                </span>
                                {item.expiresAt && (
                                  <span className="font-mono text-slate-400">
                                    → {tx('期限:', 'Expires:')} {formatRequestTime(item.expiresAt)}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-sm font-bold text-white">{item.titleJa}</h3>
                              {item.titleEn && (
                                <p className="text-xs text-slate-400">{item.titleEn}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleToggleAnnouncementField(item.id, { pinned: !item.pinned })
                                }
                                className="px-2.5 py-1 rounded border border-dl-border bg-dl-card text-slate-200 hover:border-dl-amber cursor-pointer disabled:opacity-50"
                              >
                                {item.pinned ? tx('固定解除', 'Unpin') : tx('ピン留め', 'Pin')}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleToggleAnnouncementField(item.id, { published: !item.published })
                                }
                                className="px-2.5 py-1 rounded border border-dl-border bg-dl-card text-slate-200 hover:border-dl-vitality cursor-pointer disabled:opacity-50"
                              >
                                {item.published ? tx('非公開', 'Hide') : tx('公開する', 'Publish')}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleEditAnnouncement(item)}
                                className="px-2.5 py-1 rounded border border-dl-spirit/50 bg-dl-spirit/15 text-dl-spirit hover:bg-dl-spirit hover:text-black font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {tx('編集', 'Edit')}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteAnnouncement(item.id)}
                                className="px-2.5 py-1 rounded border border-dl-danger/40 bg-dl-danger/10 text-rose-200 hover:bg-dl-danger hover:text-white cursor-pointer disabled:opacity-50"
                              >
                                {tx('削除', 'Delete')}
                              </button>
                            </div>
                          </div>

                          {(item.bodyJa || item.bodyEn) && (
                            <div className="rounded-lg bg-dl-bg/70 border border-dl-border/70 px-3 py-2 text-xs text-slate-300 space-y-1">
                              {item.bodyJa && <p className="whitespace-pre-line">{item.bodyJa}</p>}
                              {item.bodyEn && (
                                <p className="text-slate-400 text-[11px] whitespace-pre-line">{item.bodyEn}</p>
                              )}
                            </div>
                          )}

                          {item.linkUrl && (
                            <div className="text-[11px] text-slate-400 font-mono truncate">
                              URL: <span className="text-dl-amberLight">{item.linkUrl}</span>
                              {item.linkLabelJa ? ` (${item.linkLabelJa})` : ''}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div id="admin-requests" className="space-y-4">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: tx('総応募数', 'Total'), value: requestCounts.total, color: 'text-white' },
                    { label: tx('未確認', 'New'), value: requestCounts.new, color: 'text-dl-amberLight' },
                    { label: tx('採用済み', 'Adopted'), value: requestCounts.adopted, color: 'text-dl-vitality' },
                    { label: tx('見送り', 'Archived'), value: requestCounts.archived, color: 'text-slate-400' },
                  ].map((s) => (
                    <div key={s.label} className="bg-dl-panel border border-dl-border rounded-xl p-3.5">
                      <div className="text-[11px] text-slate-400">{s.label}</div>
                      <div className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</div>
                    </div>
                  ))}
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', tx('すべて', 'All'), requestCounts.total],
                        ['new', tx('未確認', 'New'), requestCounts.new],
                        ['adopted', tx('採用済み', 'Adopted'), requestCounts.adopted],
                        ['archived', tx('見送り', 'Archived'), requestCounts.archived],
                      ] as const
                    ).map(([key, label, n]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`px-2.5 py-1 rounded-lg border cursor-pointer transition ${
                          statusFilter === key
                            ? 'bg-dl-amber text-black border-dl-amber font-bold'
                            : 'bg-dl-panel border-dl-border text-slate-300 hover:border-dl-amber/50'
                        }`}
                      >
                        {label} <span className="font-mono text-[10px] opacity-80">({n})</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', tx('全カテゴリ', 'All types')],
                        ['title', tx('称号', 'Title')],
                        ['medal', tx('勲章', 'Medal')],
                        ['spicy', tx('ネタ枠', 'Playful')],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCategoryFilter(key)}
                        className={`px-2.5 py-1 rounded-lg border cursor-pointer transition ${
                          categoryFilter === key
                            ? 'bg-dl-spirit/20 text-dl-spirit border-dl-spirit font-bold'
                            : 'bg-dl-panel border-dl-border text-slate-300 hover:border-dl-spirit/50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Request Cards */}
                {filteredRequests.length === 0 ? (
                  <div className="bg-dl-panel border border-dl-border rounded-xl p-8 text-center text-xs text-slate-400">
                    {tx('該当するリクエストはまだありません。', 'No badge requests found yet.')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredRequests.map((item) => {
                      const catMeta = CATEGORY_META[item.category] ?? CATEGORY_META.spicy;
                      const stMeta = STATUS_META[item.status] ?? STATUS_META.new;
                      const isBusy = busyId === item.id;
                      return (
                        <article
                          key={item.id}
                          data-admin-request-id={item.id}
                          className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${catMeta.cls}`}>
                                  {isEn ? catMeta.en : catMeta.ja}
                                </span>
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${stMeta.cls}`}>
                                  {isEn ? stMeta.en : stMeta.ja}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-dl-card border border-dl-border text-[9.5px] font-mono text-slate-400 uppercase">
                                  {item.lang}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500">
                                  {formatRequestTime(item.ts)}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  · {item.submitter || tx('匿名', 'Anonymous')}
                                </span>
                              </div>
                              <h3 className="text-sm sm:text-base font-bold text-white">
                                {item.title}
                              </h3>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDraftAnnouncementFromRequest(item)}
                                className="px-2.5 py-1 rounded border border-dl-amber/50 bg-dl-amber/10 text-dl-amberLight hover:bg-dl-amber hover:text-black font-semibold cursor-pointer"
                              >
                                {tx('お知らせ作成', 'Announce')}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCopyRequest(item)}
                                className="px-2.5 py-1 rounded border border-dl-border bg-dl-card text-slate-200 hover:border-dl-amber cursor-pointer"
                              >
                                {copiedId === item.id ? tx('コピー済', 'Copied') : tx('コピー', 'Copy')}
                              </button>
                              {item.status !== 'adopted' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item.id, 'adopted')}
                                  className="px-2.5 py-1 rounded border border-dl-vitality/50 bg-dl-vitality/15 text-dl-vitality hover:bg-dl-vitality hover:text-black font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {tx('採用済み', 'Adopt')}
                                </button>
                              )}
                              {item.status !== 'archived' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item.id, 'archived')}
                                  className="px-2.5 py-1 rounded border border-dl-border bg-dl-card text-slate-300 hover:border-slate-400 cursor-pointer disabled:opacity-50"
                                >
                                  {tx('見送り', 'Archive')}
                                </button>
                              )}
                              {item.status !== 'new' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item.id, 'new')}
                                  className="px-2.5 py-1 rounded border border-dl-amber/40 bg-dl-amber/10 text-dl-amberLight hover:bg-dl-amber/20 cursor-pointer disabled:opacity-50"
                                >
                                  {tx('未確認に戻す', 'Reopen')}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteRequest(item.id)}
                                className="px-2.5 py-1 rounded border border-dl-danger/40 bg-dl-danger/10 text-rose-200 hover:bg-dl-danger hover:text-white cursor-pointer disabled:opacity-50"
                              >
                                {tx('削除', 'Delete')}
                              </button>
                            </div>
                          </div>

                          <div className="rounded-lg bg-dl-bg/70 border border-dl-border/70 px-3 py-2 text-xs text-slate-200 leading-relaxed">
                            <span className="text-slate-400 font-semibold mr-1.5">
                              {tx('条件案:', 'Condition:')}
                            </span>
                            {item.condition_idea}
                          </div>

                          {item.description && (
                            <p className="text-xs text-slate-300 leading-relaxed">
                              <span className="text-slate-400 font-semibold mr-1.5">
                                {tx('説明文:', 'Flavor text:')}
                              </span>
                              {item.description}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
