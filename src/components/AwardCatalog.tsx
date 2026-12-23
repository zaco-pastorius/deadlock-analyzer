import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, CheckCircle2, Flame, Search, X } from 'lucide-react';
import {
  getAwardCatalog,
  type AwardCatalogEntry,
  type AwardScope,
  type AwardTone,
} from '../utils/awards';
import { useI18n } from '../i18n';
import { AwardIcon } from './AwardIcon';
import { AwardRequestForm } from './AwardRequestForm';

interface ToneCardStyle {
  card: string;
  cardEarned: string;
  iconBox: string;
  title: string;
  scopeChip: string;
}

const TONE_CARD_STYLES: Record<AwardTone, ToneCardStyle> = {
  gold: {
    card: 'border-dl-amber/30 bg-dl-card/85 hover:border-dl-amber/60',
    cardEarned: 'border-dl-amber bg-dl-amber/12 ring-1 ring-dl-amber/40',
    iconBox: 'bg-dl-amber/15 border-dl-amber/45 text-dl-amberLight',
    title: 'text-dl-amberLight',
    scopeChip: 'bg-dl-amber/12 text-dl-amberLight border-dl-amber/30',
  },
  vitality: {
    card: 'border-dl-vitality/25 bg-dl-card/85 hover:border-dl-vitality/55',
    cardEarned: 'border-dl-vitality bg-dl-vitality/10 ring-1 ring-dl-vitality/40',
    iconBox: 'bg-dl-vitality/15 border-dl-vitality/40 text-dl-vitality',
    title: 'text-dl-vitality',
    scopeChip: 'bg-dl-vitality/12 text-dl-vitality border-dl-vitality/30',
  },
  spirit: {
    card: 'border-dl-spirit/25 bg-dl-card/85 hover:border-dl-spirit/55',
    cardEarned: 'border-dl-spirit bg-dl-spirit/10 ring-1 ring-dl-spirit/40',
    iconBox: 'bg-dl-spirit/15 border-dl-spirit/40 text-dl-spirit',
    title: 'text-dl-spirit',
    scopeChip: 'bg-dl-spirit/12 text-dl-spirit border-dl-spirit/30',
  },
  weapon: {
    card: 'border-dl-weapon/25 bg-dl-card/85 hover:border-dl-weapon/55',
    cardEarned: 'border-dl-weapon bg-dl-weapon/10 ring-1 ring-dl-weapon/40',
    iconBox: 'bg-dl-weapon/15 border-dl-weapon/40 text-dl-weapon',
    title: 'text-dl-weapon',
    scopeChip: 'bg-dl-weapon/12 text-dl-weapon border-dl-weapon/30',
  },
  danger: {
    card: 'border-dl-danger/30 bg-dl-card/85 hover:border-dl-danger/60',
    cardEarned: 'border-dl-danger bg-dl-danger/12 ring-1 ring-dl-danger/40',
    iconBox: 'bg-dl-danger/15 border-dl-danger/45 text-dl-danger',
    title: 'text-rose-200',
    scopeChip: 'bg-dl-danger/12 text-rose-200 border-dl-danger/30',
  },
  neutral: {
    card: 'border-dl-border bg-dl-card/85 hover:border-slate-500',
    cardEarned: 'border-slate-400 bg-dl-card ring-1 ring-slate-400/40',
    iconBox: 'bg-dl-panel border-dl-border text-slate-300',
    title: 'text-slate-100',
    scopeChip: 'bg-dl-panel text-slate-300 border-dl-border',
  },
};

function getScopeLabel(scope: AwardScope, isEn: boolean): string {
  switch (scope) {
    case 'match':
      return isEn ? 'Match Title' : '試合称号';
    case 'profile':
      return isEn ? 'Profile Medal' : 'プロフィール勲章';
    case 'hero':
      return isEn ? 'Hero Medal' : 'ヒーロー勲章';
  }
}

export interface AwardCatalogGridProps {
  initialScope?: 'all' | AwardScope;
  earnedIds?: ReadonlySet<string>;
  compact?: boolean;
}

export const AwardCatalogGrid: React.FC<AwardCatalogGridProps> = ({
  initialScope = 'all',
  earnedIds,
  compact = false,
}) => {
  const { lang, tx, isEn } = useI18n();
  const [scope, setScope] = useState<'all' | AwardScope>(initialScope);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  const catalog = useMemo(() => getAwardCatalog(lang), [lang]);

  const counts = useMemo(() => {
    const matchCount = catalog.filter((e) => e.scope === 'match').length;
    const profileCount = catalog.filter((e) => e.scope === 'profile').length;
    const heroCount = catalog.filter((e) => e.scope === 'hero').length;
    return {
      all: catalog.length,
      match: matchCount,
      profile: profileCount,
      hero: heroCount,
    };
  }, [catalog]);

  const spicyCountInScope = useMemo(
    () =>
      catalog.filter((entry) => (scope === 'all' || entry.scope === scope) && entry.spicy).length,
    [catalog, scope]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((entry) => {
      if (scope !== 'all' && entry.scope !== scope) return false;
      if (spicyOnly && !entry.spicy) return false;
      if (q) {
        const hay = `${entry.label} ${entry.subtitle} ${entry.unlockRule}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, scope, spicyOnly, query]);

  const scopeTabs: { key: 'all' | AwardScope; label: string; count: number }[] = [
    { key: 'all', label: tx('すべて', 'All'), count: counts.all },
    { key: 'match', label: tx('試合称号', 'Match Titles'), count: counts.match },
    { key: 'profile', label: tx('プロフィール勲章', 'Profile Medals'), count: counts.profile },
    { key: 'hero', label: tx('ヒーロー勲章', 'Hero Medals'), count: counts.hero },
  ];

  const defaultReqCategory =
    scope === 'match' ? 'title' : scope === 'profile' || scope === 'hero' ? 'medal' : 'spicy';

  return (
    <div className="space-y-4">
      <AwardRequestForm defaultCategory={defaultReqCategory} />

      {/* Filters Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label={tx('称号・勲章カテゴリ', 'Title and medal categories')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {scopeTabs.map((tab) => {
            const active = scope === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                data-award-filter={tab.key}
                onClick={() => setScope(tab.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  active
                    ? 'bg-dl-amber text-black border-dl-amber'
                    : 'bg-dl-bg/70 text-slate-300 border-dl-border hover:border-dl-amber/50 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[10px] px-1 rounded ${
                    active ? 'bg-black/20 text-black' : 'bg-dl-card text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={spicyOnly}
            onClick={() => setSpicyOnly((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              spicyOnly
                ? 'bg-dl-danger/20 text-rose-200 border-dl-danger/60'
                : 'bg-dl-bg/70 text-slate-300 border-dl-border hover:border-dl-danger/50 hover:text-rose-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>{tx('辛口・ネタ枠', 'Playful Picks')}</span>
            <span
              className={`font-mono text-[10px] px-1 rounded ${
                spicyOnly ? 'bg-dl-danger/30 text-rose-100' : 'bg-dl-card text-slate-400'
              }`}
            >
              {spicyCountInScope}
            </span>
          </button>

          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tx('名前・条件で検索...', 'Search name or rule...')}
              aria-label={tx('称号・勲章を検索', 'Search titles and medals')}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-dl-bg border border-dl-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-dl-amber"
            />
          </div>
        </div>
      </div>

      {/* Count summary */}
      <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          {tx(
            `${filtered.length} 件表示（全 ${catalog.length} 種）`,
            `Showing ${filtered.length} of ${catalog.length} badges`
          )}
        </span>
        {earnedIds && earnedIds.size > 0 && (
          <span className="inline-flex items-center gap-1 text-dl-vitality font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tx(`現在 ${earnedIds.size} 種 獲得中`, `${earnedIds.size} currently earned`)}
          </span>
        )}
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="py-10 rounded-xl border border-dl-border bg-dl-bg/50 text-center text-xs text-slate-400">
          {tx('条件に一致する称号・勲章が見つかりませんでした。', 'No titles or medals matched your filter.')}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            compact ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
          } gap-3`}
        >
          {filtered.map((entry: AwardCatalogEntry) => {
            const st = TONE_CARD_STYLES[entry.tone];
            const isEarned = Boolean(earnedIds?.has(entry.id));
            return (
              <div
                key={entry.id}
                data-award-catalog-card={entry.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition ${
                  isEarned ? st.cardEarned : st.card
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${st.iconBox}`}
                    >
                      <AwardIcon iconKey={entry.iconKey} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-xs sm:text-[13px] font-extrabold leading-snug ${st.title}`}>
                          {entry.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9.5px] font-semibold leading-none ${st.scopeChip}`}
                        >
                          {getScopeLabel(entry.scope, isEn)}
                        </span>
                        {!isEn && entry.spicy && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-dl-danger/40 bg-dl-danger/15 text-rose-200 text-[9.5px] font-semibold leading-none">
                            <Flame className="w-2.5 h-2.5" />
                            辛口
                          </span>
                        )}
                        {isEarned && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-dl-vitality/50 bg-dl-vitality/20 text-dl-vitality text-[9.5px] font-bold leading-none">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            {tx('獲得中', 'Earned')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11.5px] sm:text-xs text-slate-200 leading-relaxed">
                    {entry.subtitle}
                  </p>
                </div>

                <div className="pt-2 border-t border-dl-border/70 text-[10px] font-mono text-slate-400 leading-snug">
                  <span className="text-slate-300 font-semibold mr-1">
                    {tx('条件:', 'Unlock:')}
                  </span>
                  {entry.unlockRule}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export interface AwardCatalogModalProps {
  initialScope?: 'all' | AwardScope;
  earnedIds?: ReadonlySet<string>;
  onClose: () => void;
}

export const AwardCatalogModal: React.FC<AwardCatalogModalProps> = ({
  initialScope = 'all',
  earnedIds,
  onClose,
}) => {
  const { tx } = useI18n();

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const modalCatalog = useMemo(() => getAwardCatalog('ja'), []);
  const totalCount = modalCatalog.length;
  const matchCount = modalCatalog.filter((e) => e.scope === 'match').length;
  const profileCount = modalCatalog.filter((e) => e.scope === 'profile').length;
  const heroCount = modalCatalog.filter((e) => e.scope === 'hero').length;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="award-catalog-modal-title"
      data-award-catalog-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-[9990] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[88vh] bg-dl-panel border border-dl-amber/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-3.5 border-b border-dl-border bg-dl-card/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-dl-amber/15 border border-dl-amber/40 flex items-center justify-center text-dl-amberLight shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="award-catalog-modal-title"
                className="text-sm sm:text-base font-bold text-white truncate"
              >
                {tx(`称号・勲章一覧（全${totalCount}種）`, `All Titles & Medals (${totalCount})`)}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {tx(
                  `試合称号${matchCount}種・プロフィール勲章${profileCount}種・ヒーロー別勲章${heroCount}種の獲得条件と解説`,
                  `Unlock rules and details for all ${matchCount} Match Titles, ${profileCount} Profile Medals & ${heroCount} Hero Medals`
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label={tx('閉じる', 'Close')}
            onClick={onClose}
            className="p-2 rounded-lg bg-dl-bg border border-dl-border text-slate-300 hover:border-dl-amber hover:text-white transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <AwardCatalogGrid initialScope={initialScope} earnedIds={earnedIds} />
        </div>
      </div>
    </div>,
    document.body
  );
};
