import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Instagram,
  Megaphone,
  Pin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { AppPage } from '../seo/routes';
import { XLogo } from './XLogo';
import {
  ANNOUNCEMENT_CATEGORY_META,
  isAnnouncementDismissed,
  isAnnouncementNew,
  parseInternalAnnouncementRoute,
  type AnnouncementCategory,
  type AnnouncementItem,
} from '../utils/announcements';

interface CategoryVisual {
  bannerCls: string;
  badgeCls: string;
  ctaCls: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const CATEGORY_VISUALS: Record<AnnouncementCategory, CategoryVisual> = {
  sns: {
    bannerCls:
      'border-pink-400/45 bg-gradient-to-r from-fuchsia-500/15 via-dl-panel to-amber-500/10',
    badgeCls: 'bg-pink-500/20 border-pink-400/50 text-pink-200',
    ctaCls:
      'bg-gradient-to-r from-fuchsia-500/25 via-pink-500/25 to-amber-500/25 border-pink-400/55 text-pink-100 hover:from-fuchsia-500/45 hover:via-pink-500/45 hover:to-amber-500/45 hover:text-white',
    Icon: Instagram,
  },
  award: {
    bannerCls:
      'border-dl-amber/40 bg-gradient-to-r from-dl-amber/12 via-dl-panel to-dl-card/80',
    badgeCls: 'bg-dl-amber/20 border-dl-amber/45 text-dl-amberLight',
    ctaCls:
      'bg-dl-amber/20 border-dl-amber/50 text-dl-amberLight hover:bg-dl-amber hover:text-black',
    Icon: Award,
  },
  update: {
    bannerCls:
      'border-sky-400/40 bg-gradient-to-r from-sky-500/12 via-dl-panel to-dl-card/80',
    badgeCls: 'bg-sky-500/20 border-sky-400/45 text-sky-200',
    ctaCls:
      'bg-sky-500/20 border-sky-400/50 text-sky-100 hover:bg-sky-400 hover:text-black',
    Icon: Sparkles,
  },
  maintenance: {
    bannerCls:
      'border-rose-400/45 bg-gradient-to-r from-rose-500/15 via-dl-panel to-dl-card/80',
    badgeCls: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
    ctaCls:
      'bg-rose-500/20 border-rose-400/50 text-rose-100 hover:bg-rose-400 hover:text-black',
    Icon: AlertTriangle,
  },
  info: {
    bannerCls:
      'border-dl-spirit/40 bg-gradient-to-r from-dl-spirit/12 via-dl-panel to-dl-card/80',
    badgeCls: 'bg-dl-spirit/20 border-dl-spirit/45 text-dl-spirit',
    ctaCls:
      'bg-dl-spirit/20 border-dl-spirit/50 text-dl-spirit hover:bg-dl-spirit hover:text-black',
    Icon: Megaphone,
  },
};

/** An SNS notice about X shows the X logo instead of the Instagram one. */
function noticeIcon(item: AnnouncementItem, visual: CategoryVisual): CategoryVisual['Icon'] {
  return item.category === 'sns' && item.linkUrl.startsWith('https://x.com/') ? XLogo : visual.Icon;
}

function formatNoticeDate(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}

export interface InternalAnnouncementNavTarget {
  page: AppPage;
  hash: string;
  sub?: string;
}

interface HomeAnnouncementsBarProps {
  announcements: AnnouncementItem[];
  dismissedMap: Record<string, number>;
  onDismiss: (item: AnnouncementItem) => void;
  onNavigateInternal: (target: InternalAnnouncementNavTarget) => void;
  onOpenAllModal?: () => void;
}

export const HomeAnnouncementsBar: React.FC<HomeAnnouncementsBarProps> = ({
  announcements,
  dismissedMap,
  onDismiss,
  onNavigateInternal,
  onOpenAllModal,
}) => {
  const { isEn, tx } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const visible = announcements.filter((item) => !isAnnouncementDismissed(item, dismissedMap));
  if (visible.length === 0) return null;

  const shown = expanded ? visible : visible.slice(0, 2);
  const hiddenCount = visible.length - shown.length;

  return (
    <section
      id="home-announcements-bar"
      aria-label={tx('お知らせ', 'Announcements')}
      className="space-y-2"
    >
      {shown.map((item) => {
        const visual = CATEGORY_VISUALS[item.category] ?? CATEGORY_VISUALS.info;
        const Icon = noticeIcon(item, visual);
        const title = isEn ? item.titleEn || item.titleJa : item.titleJa;
        const body = isEn ? item.bodyEn || item.bodyJa : item.bodyJa;
        const linkLabel = isEn
          ? item.linkLabelEn || item.linkLabelJa || tx('詳細を見る →', 'Details →')
          : item.linkLabelJa || item.linkLabelEn || '詳細を見る →';
        const internalRoute = item.linkUrl ? parseInternalAnnouncementRoute(item.linkUrl) : null;
        const isNew = isAnnouncementNew(item);

        return (
          <div
            key={item.slug || item.id}
            role="status"
            className={`rounded-xl border px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${visual.bannerCls}`}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold whitespace-nowrap shrink-0 ${visual.badgeCls}`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{isEn ? ANNOUNCEMENT_CATEGORY_META[item.category].en : ANNOUNCEMENT_CATEGORY_META[item.category].ja}</span>
              </span>
              {item.pinned && (
                <span
                  title={tx('ピン留め', 'Pinned')}
                  className="inline-flex items-center text-dl-amberLight shrink-0"
                >
                  <Pin className="w-3 h-3" />
                </span>
              )}
              {isNew && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-[9.5px] font-mono font-bold text-emerald-200 leading-none shrink-0">
                  NEW
                </span>
              )}
              <div className="min-w-0 leading-snug">
                <span className="font-semibold text-slate-100">{title}</span>
                {body && (
                  <span className="text-slate-300/90 ml-1.5 text-[11.5px]">{body}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              {item.linkUrl &&
                (internalRoute ? (
                  <button
                    type="button"
                    onClick={() => onNavigateInternal(internalRoute)}
                    className={`px-2.5 py-1 rounded-md border font-semibold transition cursor-pointer whitespace-nowrap text-[11px] ${visual.ctaCls}`}
                  >
                    {linkLabel}
                  </button>
                ) : (
                  <a
                    href={item.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-2.5 py-1 rounded-md border font-semibold transition cursor-pointer whitespace-nowrap text-[11px] inline-flex items-center gap-1 ${visual.ctaCls}`}
                  >
                    <span>{linkLabel}</span>
                    <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                  </a>
                ))}
              <button
                type="button"
                aria-label={tx('お知らせを閉じる', 'Dismiss announcement')}
                onClick={() => onDismiss(item)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-dl-card transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}

      {(hiddenCount > 0 || (expanded && visible.length > 2)) && (
        <div className="flex items-center justify-end gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-dl-border bg-dl-panel/80 text-slate-300 hover:text-white hover:border-dl-amber/50 transition cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-3 h-3" />
                <span>{tx('折りたたむ', 'Show less')}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" />
                <span>
                  {tx(
                    `他 ${hiddenCount} 件のお知らせを表示`,
                    `Show ${hiddenCount} more announcement${hiddenCount > 1 ? 's' : ''}`
                  )}
                </span>
              </>
            )}
          </button>
          {onOpenAllModal && (
            <button
              type="button"
              onClick={onOpenAllModal}
              className="px-2 py-1 text-slate-400 hover:text-dl-amberLight transition cursor-pointer"
            >
              {tx('一覧を見る', 'View all')}
            </button>
          )}
        </div>
      )}
    </section>
  );
};

interface AnnouncementsModalProps {
  open: boolean;
  announcements: AnnouncementItem[];
  dismissedMap: Record<string, number>;
  isRefreshing: boolean;
  isDesktop: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  onRestoreAll: () => void;
  onNavigateInternal: (target: InternalAnnouncementNavTarget) => void;
}

export const AnnouncementsModal: React.FC<AnnouncementsModalProps> = ({
  open,
  announcements,
  dismissedMap,
  isRefreshing,
  isDesktop,
  onClose,
  onRefresh,
  onMarkAllRead,
  onRestoreAll,
  onNavigateInternal,
}) => {
  const { isEn, tx } = useI18n();
  if (!open) return null;

  const hasUnread = announcements.some((item) => !isAnnouncementDismissed(item, dismissedMap));
  const hasDismissed = announcements.some((item) => isAnnouncementDismissed(item, dismissedMap));

  return (
    <div
      id="announcements-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        id="announcements-modal"
        role="dialog"
        aria-modal="true"
        aria-label={tx('お知らせ一覧', 'Announcements')}
        className="w-full max-w-2xl max-h-[82vh] bg-dl-panel border border-dl-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-dl-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-dl-amber shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              {tx('お知らせ・更新情報', 'Announcements & News')}
            </h2>
            {isDesktop && (
              <span className="px-1.5 py-0.5 rounded bg-dl-spirit/15 border border-dl-spirit/40 text-[10px] font-mono text-dl-spirit shrink-0">
                {tx('Web自動同期', 'Live Sync')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title={tx('最新のお知らせを取得', 'Refresh announcements')}
              className="px-2 py-1 rounded-md border border-dl-border bg-dl-card text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{tx('更新', 'Refresh')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={tx('閉じる', 'Close')}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-dl-card cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-2 border-b border-dl-border/70 bg-dl-bg/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400">
            {tx(`全 ${announcements.length} 件`, `${announcements.length} announcement${announcements.length === 1 ? '' : 's'}`)}
          </span>
          <div className="flex items-center gap-2">
            {hasUnread && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-dl-border text-slate-300 hover:text-white hover:border-dl-amber/50 cursor-pointer"
              >
                <CheckCheck className="w-3 h-3" />
                <span>{tx('すべて既読にする', 'Mark all read')}</span>
              </button>
            )}
            {hasDismissed && (
              <button
                type="button"
                onClick={onRestoreAll}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-dl-border text-slate-300 hover:text-dl-amberLight hover:border-dl-amber/50 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{tx('ホームに再表示', 'Restore banners')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          {announcements.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              {tx('現在表示中のお知らせはありません。', 'No active announcements right now.')}
            </p>
          ) : (
            announcements.map((item) => {
              const visual = CATEGORY_VISUALS[item.category] ?? CATEGORY_VISUALS.info;
              const Icon = noticeIcon(item, visual);
              const title = isEn ? item.titleEn || item.titleJa : item.titleJa;
              const body = isEn ? item.bodyEn || item.bodyJa : item.bodyJa;
              const linkLabel = isEn
                ? item.linkLabelEn || item.linkLabelJa || tx('詳細を見る →', 'Details →')
                : item.linkLabelJa || item.linkLabelEn || '詳細を見る →';
              const internalRoute = item.linkUrl
                ? parseInternalAnnouncementRoute(item.linkUrl)
                : null;
              const isNew = isAnnouncementNew(item);
              const dismissed = isAnnouncementDismissed(item, dismissedMap);

              return (
                <article
                  key={item.slug || item.id}
                  className={`rounded-xl border p-3.5 space-y-2 ${visual.bannerCls} ${
                    dismissed ? 'opacity-80' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${visual.badgeCls}`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span>
                          {isEn
                            ? ANNOUNCEMENT_CATEGORY_META[item.category].en
                            : ANNOUNCEMENT_CATEGORY_META[item.category].ja}
                        </span>
                      </span>
                      {item.pinned && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-dl-amberLight font-semibold">
                          <Pin className="w-3 h-3" />
                          <span>{tx('固定', 'Pinned')}</span>
                        </span>
                      )}
                      {isNew && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-[9.5px] font-mono font-bold text-emerald-200 leading-none">
                          NEW
                        </span>
                      )}
                      {dismissed && (
                        <span className="text-[10px] text-slate-400">
                          {tx('既読', 'Read')}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatNoticeDate(item.createdAt)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">
                      {title}
                    </h3>
                    {body && (
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {body}
                      </p>
                    )}
                  </div>

                  {item.linkUrl && (
                    <div className="pt-0.5">
                      {internalRoute ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onNavigateInternal(internalRoute);
                          }}
                          className={`px-2.5 py-1 rounded-md border font-semibold transition cursor-pointer text-[11px] ${visual.ctaCls}`}
                        >
                          {linkLabel}
                        </button>
                      ) : (
                        <a
                          href={item.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`px-2.5 py-1 rounded-md border font-semibold transition cursor-pointer text-[11px] inline-flex items-center gap-1 ${visual.ctaCls}`}
                        >
                          <span>{linkLabel}</span>
                          <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
