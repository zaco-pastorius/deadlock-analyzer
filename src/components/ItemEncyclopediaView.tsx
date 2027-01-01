import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  Clock,
  Flame,
  Gift,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import type {
  ItemAdoptionTier,
  ItemDictionaryEntry,
  ItemGuideEntry,
  ItemGuideLinkRef,
  ItemPurposeTag,
} from '../types/deadlock';
import { fetchAllItemGuidesFromApi } from '../utils/deadlockApi';
import { formatSecondsMMSS } from '../utils/deadlockLogic';
import { ItemIcon } from './DeadlockIcons';
import { Spike4800BuildsSection } from './Spike4800BuildsSection';
import { BrokerHolidayItemsSection } from './BrokerHolidayItemsSection';
import { useI18n, type Language } from '../i18n';

interface ItemEncyclopediaViewProps {
  itemMap: Record<string, ItemDictionaryEntry>;
}

type SlotFilter = 'ALL' | 'weapon' | 'vitality' | 'spirit';
type TierFilter = 'STD' | '1' | '2' | '3' | '4' | '5' | 'ALL';
type AdoptionFilter = 'ALL' | 'high' | 'mid' | 'low';
type SortKey = 'tier_cost' | 'pick_rate_desc' | 'pick_rate_asc' | 'win_rate' | 'matches' | 'buy_time';

const SLOT_OPTIONS: { key: SlotFilter; label: string; enLabel: string; activeClass: string }[] = [
  {
    key: 'ALL',
    label: '全カテゴリ',
    enLabel: 'All Categories',
    activeClass: 'bg-dl-amber text-black border-dl-amber',
  },
  {
    key: 'weapon',
    label: '武器 (Weapon)',
    enLabel: 'Weapon',
    activeClass: 'bg-dl-weapon/25 text-dl-weapon border-dl-weapon',
  },
  {
    key: 'vitality',
    label: 'バイタリティ (Vitality)',
    enLabel: 'Vitality',
    activeClass: 'bg-dl-vitality/25 text-dl-vitality border-dl-vitality',
  },
  {
    key: 'spirit',
    label: 'スピリット (Spirit)',
    enLabel: 'Spirit',
    activeClass: 'bg-dl-spirit/25 text-dl-spirit border-dl-spirit',
  },
];

const TIER_OPTIONS: { key: TierFilter; label: string; enLabel: string }[] = [
  { key: 'STD', label: '通常ショップ (T1〜T4)', enLabel: 'Standard Shop (T1–T4)' },
  { key: '1', label: 'T1 (800)', enLabel: 'T1 (800)' },
  { key: '2', label: 'T2 (1,600)', enLabel: 'T2 (1,600)' },
  { key: '3', label: 'T3 (3,200)', enLabel: 'T3 (3,200)' },
  { key: '4', label: 'T4 (6,400)', enLabel: 'T4 (6,400)' },
  { key: '5', label: 'T5 (Street Brawl)', enLabel: 'T5 (Street Brawl)' },
  { key: 'ALL', label: 'すべて', enLabel: 'All' },
];

const PURPOSE_OPTIONS: { key: ItemPurposeTag | 'ALL'; label: string; enLabel: string }[] = [
  { key: 'ALL', label: '全用途', enLabel: 'All Tags' },
  { key: 'アクティブ', label: 'アクティブ装備', enLabel: 'Active' },
  { key: '回復阻害', label: '回復阻害', enLabel: 'Anti-Heal' },
  { key: '回復・吸血', label: '回復・吸血', enLabel: 'Heal / Lifesteal' },
  { key: 'CC・妨害', label: 'CC・妨害', enLabel: 'CC / Disrupt' },
  { key: '対銃・物理防御', label: '対銃・物理防御', enLabel: 'Bullet Resist' },
  { key: '対スキル・状態異常', label: '対スキル・状態異常', enLabel: 'Spirit / Debuff' },
  { key: '機動力・離脱', label: '機動力・離脱', enLabel: 'Mobility / Escape' },
  { key: 'ファーム・序盤', label: 'ファーム・序盤', enLabel: 'Farm / Early' },
  { key: '持続DPS', label: '持続DPS', enLabel: 'Sustained DPS' },
  { key: 'バースト火力', label: 'バースト火力', enLabel: 'Burst Damage' },
  { key: '味方支援', label: '味方支援', enLabel: 'Team Utility' },
];

function getSlotMeta(slot: 'weapon' | 'vitality' | 'spirit') {
  switch (slot) {
    case 'weapon':
      return {
        label: 'Weapon',
        jaLabel: '武器',
        badge: 'bg-dl-weapon/15 text-dl-weapon border-dl-weapon/45',
        borderAccent: 'border-l-dl-weapon',
        textAccent: 'text-dl-weapon',
      };
    case 'vitality':
      return {
        label: 'Vitality',
        jaLabel: 'バイタリティ',
        badge: 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/45',
        borderAccent: 'border-l-dl-vitality',
        textAccent: 'text-dl-vitality',
      };
    case 'spirit':
      return {
        label: 'Spirit',
        jaLabel: 'スピリット',
        badge: 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/45',
        borderAccent: 'border-l-dl-spirit',
        textAccent: 'text-dl-spirit',
      };
  }
}

const ADOPTION_FILTER_OPTIONS: { key: AdoptionFilter; label: string; enLabel: string }[] = [
  { key: 'ALL', label: 'すべての採用率', enLabel: 'All Pick Rates' },
  { key: 'high', label: '高採用 (14%〜)', enLabel: 'High (14%+)' },
  { key: 'mid', label: '標準採用 (5〜14%)', enLabel: 'Standard (5–14%)' },
  { key: 'low', label: '低採用・穴場 (〜5%)', enLabel: 'Low / Sleeper (<5%)' },
];

function getAdoptionBadgeMeta(item: ItemGuideEntry, lang: Language): {
  label: string;
  badgeClass: string;
  boxClass: string;
  titleColor: string;
} {
  const isEn = lang === 'en';
  if (item.adoptionTier === 'brawl' || item.tier >= 5) {
    return {
      label: isEn ? 'Street Brawl' : 'Street Brawl専用',
      badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600',
      boxClass: 'bg-dl-panel/70 border-dl-border/70',
      titleColor: 'text-slate-300',
    };
  }
  if (item.adoptionTier === 'high') {
    return {
      label: isEn ? 'High Meta Pick' : '高採用メタ',
      badgeClass: 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/45',
      boxClass: 'bg-dl-vitality/8 border-dl-vitality/30',
      titleColor: 'text-dl-vitality',
    };
  }
  if (item.adoptionTier === 'low') {
    const isSleeper = item.globalWinRatePct !== null && item.globalWinRatePct >= 54;
    return isSleeper
      ? {
          label: isEn ? 'Sleeper High WR' : '低採用・高勝率穴場',
          badgeClass: 'bg-dl-amber/15 text-dl-amber border-dl-amber/45',
          boxClass: 'bg-dl-amber/8 border-dl-amber/30',
          titleColor: 'text-dl-amber',
        }
      : {
          label: isEn ? 'Situational' : '低採用・状況限定',
          badgeClass: 'bg-dl-danger/15 text-dl-danger border-dl-danger/40',
          boxClass: 'bg-dl-danger/8 border-dl-danger/25',
          titleColor: 'text-dl-danger',
        };
  }
  return {
    label: isEn ? 'Standard Pick' : '標準採用',
    badgeClass: 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/40',
    boxClass: 'bg-dl-spirit/8 border-dl-spirit/25',
    titleColor: 'text-dl-spirit',
  };
}

function getTierHeadingLabel(tier: number, lang: Language): string {
  const isEn = lang === 'en';
  switch (tier) {
    case 1:
      return isEn
        ? 'Tier 1 — 800 Souls (Early Laning & Core Foundations)'
        : 'Tier 1 — 800 ソウル（序盤レーン・基礎強化）';
    case 2:
      return isEn
        ? 'Tier 2 — 1,600 Souls (Early-Mid Bridge & Counter Tech)'
        : 'Tier 2 — 1,600 ソウル（序中盤の繋ぎ・早期対策）';
    case 3:
      return isEn
        ? 'Tier 3 — 3,200 Souls (Mid-Game Power Spikes & Core)'
        : 'Tier 3 — 3,200 ソウル（中盤パワースパイク・主力コア）';
    case 4:
      return isEn
        ? 'Tier 4 — 6,400 Souls (Late-Game Finishers & High-Impact)'
        : 'Tier 4 — 6,400 ソウル（終盤フィニッシュ・最終対策枠）';
    default:
      return isEn
        ? `Tier ${tier} — Street Brawl / Special Items`
        : `Tier ${tier} — Street Brawl / 特別アイテム`;
  }
}

let cachedItemGuidesMemory: ItemGuideEntry[] | null = null;

export const ItemEncyclopediaView: React.FC<ItemEncyclopediaViewProps> = ({ itemMap }) => {
  const { lang, isEn, tx, formatPurposeTag } = useI18n();
  const [items, setItems] = useState<ItemGuideEntry[]>(() => cachedItemGuidesMemory || []);
  const [isLoading, setIsLoading] = useState<boolean>(() => cachedItemGuidesMemory === null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<'catalog' | 'broker' | 'builds4800'>(() => {
    if (typeof window !== 'undefined') {
      const sub = new URLSearchParams(window.location.search).get('sub')?.toLowerCase();
      if (sub === 'broker') return 'broker';
      if (sub === '4800') return 'builds4800';
    }
    return 'catalog';
  });

  const handleSelectSubTab = (next: 'catalog' | 'broker' | 'builds4800') => {
    setSubTab(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next === 'broker') url.searchParams.set('sub', 'broker');
      else if (next === 'builds4800') url.searchParams.set('sub', '4800');
      else url.searchParams.delete('sub');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  };

  const [slotFilter, setSlotFilter] = useState<SlotFilter>('ALL');
  const [tierFilter, setTierFilter] = useState<TierFilter>('STD');
  const [adoptionFilter, setAdoptionFilter] = useState<AdoptionFilter>('ALL');
  const [purposeFilter, setPurposeFilter] = useState<ItemPurposeTag | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortKey>('tier_cost');
  const [selectedItem, setSelectedItem] = useState<ItemGuideEntry | null>(null);

  const loadGuides = async (force = false) => {
    if (!force && cachedItemGuidesMemory && cachedItemGuidesMemory.length > 0) {
      setItems(cachedItemGuidesMemory);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await fetchAllItemGuidesFromApi();
      if (list.length === 0) {
        setLoadError(
          tx(
            'アイテム図鑑データを取得できませんでした。再読み込みをお試しください。',
            'Could not load item encyclopedia data. Please try refreshing.'
          )
        );
      } else {
        cachedItemGuidesMemory = list;
        setItems(list);
      }
    } catch {
      setLoadError(
        tx(
          'アイテム図鑑の通信中にエラーが発生しました。',
          'Network error while fetching item encyclopedia data.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadGuides(false);
  }, []);

  useEffect(() => {
    if (!selectedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem]);

  const slotCounts = useMemo(() => {
    const counts = { ALL: 0, weapon: 0, vitality: 0, spirit: 0 };
    for (const it of items) {
      if (tierFilter === 'STD' && it.tier >= 5) continue;
      if (tierFilter !== 'STD' && tierFilter !== 'ALL' && String(it.tier) !== tierFilter) continue;
      counts.ALL += 1;
      counts[it.slot] += 1;
    }
    return counts;
  }, [items, tierFilter]);

  const adoptionHighlights = useMemo(() => {
    const std = items.filter((it) => it.tier <= 4 && it.pickRatePct !== null);
    const byPickDesc = [...std].sort((a, b) => (b.pickRatePct ?? 0) - (a.pickRatePct ?? 0));
    const byPickAsc = [...std].sort((a, b) => (a.pickRatePct ?? 999) - (b.pickRatePct ?? 999));
    return {
      topItems: byPickDesc.slice(0, 4),
      lowItems: byPickAsc.slice(0, 4),
      highCount: std.filter((x) => x.adoptionTier === 'high').length,
      lowCount: std.filter((x) => x.adoptionTier === 'low').length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((it) => {
        if (tierFilter === 'STD' && it.tier >= 5) return false;
        if (tierFilter !== 'STD' && tierFilter !== 'ALL' && String(it.tier) !== tierFilter) return false;
        if (slotFilter !== 'ALL' && it.slot !== slotFilter) return false;
        if (adoptionFilter !== 'ALL' && it.adoptionTier !== (adoptionFilter as ItemAdoptionTier)) return false;
        if (purposeFilter !== 'ALL' && !it.purposeTags.includes(purposeFilter)) return false;
        if (q) {
          const hay = [
            it.displayName,
            it.commentary,
            it.adoptionReason,
            it.targetRoles,
            it.buyTiming,
            ...it.purposeTags,
            ...it.innateStats.map((s) => `${s.label} ${s.valueText}`),
            ...it.effectSections.map((e) => e.text),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'pick_rate_desc':
            return (b.pickRatePct ?? -1) - (a.pickRatePct ?? -1) || (b.globalWinRatePct ?? -1) - (a.globalWinRatePct ?? -1);
          case 'pick_rate_asc':
            return (a.pickRatePct ?? 999) - (b.pickRatePct ?? 999) || (a.globalWinRatePct ?? 999) - (b.globalWinRatePct ?? 999);
          case 'win_rate':
            return (b.globalWinRatePct ?? -1) - (a.globalWinRatePct ?? -1) || b.globalMatches - a.globalMatches;
          case 'matches':
            return b.globalMatches - a.globalMatches || a.tier - b.tier;
          case 'buy_time':
            return (a.avgBuyTimeS ?? 99999) - (b.avgBuyTimeS ?? 99999) || a.cost - b.cost;
          default:
            return a.tier - b.tier || a.cost - b.cost || a.displayName.localeCompare(b.displayName);
        }
      });
  }, [items, tierFilter, slotFilter, adoptionFilter, purposeFilter, searchQuery, sortBy]);

  const groupedByTier = useMemo(() => {
    const shouldGroup = (tierFilter === 'STD' || tierFilter === 'ALL') && sortBy === 'tier_cost';
    if (!shouldGroup) return null;
    const groups = new Map<number, ItemGuideEntry[]>();
    for (const it of filteredItems) {
      const list = groups.get(it.tier) || [];
      list.push(it);
      groups.set(it.tier, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredItems, tierFilter, sortBy]);

  const handleJumpToLinkedItem = (ref: ItemGuideLinkRef) => {
    const found = items.find((x) => x.id === ref.id || x.className === ref.className);
    if (found) {
      setSelectedItem(found);
    }
  };

  const renderItemCard = (item: ItemGuideEntry) => {
    const slotMeta = getSlotMeta(item.slot);
    const adoptMeta = getAdoptionBadgeMeta(item, lang);
    const innateList = isEn && item.enInnateStats?.length ? item.enInnateStats : item.innateStats;
    const effectList = isEn && item.enEffectSections?.length ? item.enEffectSections : item.effectSections;
    const primaryTitle = isEn ? item.enName || item.jaName : item.jaName;
    const secondaryTitle = isEn
      ? null
      : item.enName && item.enName.toLowerCase() !== item.jaName.toLowerCase()
        ? item.enName
        : null;
    const winRateColorClass =
      item.globalWinRatePct === null
        ? 'text-white'
        : item.globalWinRatePct >= 52
          ? 'text-dl-vitality'
          : item.globalWinRatePct < 47
            ? 'text-dl-danger'
            : 'text-white';
    const rowAriaLabel =
      item.globalWinRatePct !== null
        ? tx(
            `${primaryTitle}（${item.cost.toLocaleString()}ソウル・勝率${item.globalWinRatePct}%）の詳細を開く`,
            `Open details for ${primaryTitle} (${item.cost.toLocaleString()} souls, ${item.globalWinRatePct}% win rate)`
          )
        : tx(
            `${primaryTitle}（${item.cost.toLocaleString()}ソウル）の詳細を開く`,
            `Open details for ${primaryTitle} (${item.cost.toLocaleString()} souls)`
          );

    return (
      <React.Fragment key={item.id}>
        {/* Mobile / Tablet Compact Row (< 1024px) */}
        <button
          type="button"
          onClick={() => setSelectedItem(item)}
          aria-label={rowAriaLabel}
          className={`flex lg:hidden items-center gap-2.5 w-full min-w-0 min-h-[48px] px-2.5 py-2 bg-dl-card/90 hover:bg-dl-card border border-dl-border hover:border-slate-500 focus-visible:border-dl-amber focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-dl-amber border-l-4 ${slotMeta.borderAccent} rounded-lg transition cursor-pointer text-left`}
        >
          <ItemIcon
            itemMap={itemMap}
            itemId={item.id}
            name={item.displayName}
            imageUrl={item.imageUrl}
            slot={item.slot}
            size="md"
          />
          <span className="min-w-0 flex-1 truncate text-xs font-bold text-white">
            {primaryTitle}
          </span>
          <span className="shrink-0 whitespace-nowrap font-mono tabular-nums text-[11px] text-slate-300">
            {item.cost.toLocaleString()}
          </span>
          {item.globalWinRatePct !== null && (
            <span
              className={`shrink-0 whitespace-nowrap font-mono tabular-nums text-xs font-bold min-w-[3rem] text-right ${winRateColorClass}`}
            >
              {item.globalWinRatePct}%
            </span>
          )}
        </button>

        {/* Desktop Full Card (>= 1024px) */}
        <article
          id={`item-card-${item.id}`}
          onClick={() => setSelectedItem(item)}
          className={`hidden lg:flex min-w-0 bg-dl-card/90 hover:bg-dl-card border border-dl-border hover:border-slate-500 border-l-4 ${slotMeta.borderAccent} rounded-xl p-4 space-y-3 transition cursor-pointer flex-col justify-between`}
        >
        <div className="space-y-3">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <ItemIcon
                itemMap={itemMap}
                itemId={item.id}
                name={item.displayName}
                imageUrl={item.imageUrl}
                slot={item.slot}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm font-bold text-white leading-snug">{primaryTitle}</h3>
                  {secondaryTitle && (
                    <span className="text-[11px] font-mono text-slate-400">({secondaryTitle})</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono">
                  <span className={`px-1.5 py-0.5 rounded border font-semibold ${slotMeta.badge}`}>
                    {isEn ? slotMeta.label : slotMeta.jaLabel} · T{item.tier} ({item.cost.toLocaleString()})
                  </span>
                  {item.isActive ? (
                    <span className="px-1.5 py-0.5 rounded border border-dl-amber/45 bg-dl-amber/15 text-dl-amber font-semibold inline-flex items-center gap-0.5">
                      <Zap className="w-2.5 h-2.5" />
                      <span>
                        {tx('アクティブ', 'Active')}
                        {item.cooldownS ? ` · CD ${item.cooldownS}${tx('秒', 's')}` : ''}
                      </span>
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded border border-dl-border bg-dl-panel text-slate-400">
                      {tx('パッシブ', 'Passive')}
                    </span>
                  )}
                  <span className={`px-1.5 py-0.5 rounded border font-semibold ${adoptMeta.badgeClass}`}>
                    {adoptMeta.label}
                  </span>
                </div>
              </div>
            </div>

            {item.globalWinRatePct !== null && (
              <div className="text-right font-mono tabular-nums shrink-0">
                {item.pickRatePct !== null && (
                  <div className="text-[11px] font-bold text-dl-amber">
                    {tx('採用', 'PR')} {item.pickRatePct}%
                  </div>
                )}
                <div className={`text-xs font-bold ${winRateColorClass}`}>
                  {tx('勝率', 'WR')} {item.globalWinRatePct}%
                </div>
                {item.avgBuyTimeS !== null && (
                  <div className="text-[10px] text-slate-400">
                    {tx('平均', 'Avg')}@{formatSecondsMMSS(item.avgBuyTimeS)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Innate Stats */}
          {innateList.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {innateList.slice(0, 5).map((st) => (
                <span
                  key={st.key}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-dl-panel border border-dl-border/80 text-[11px]"
                >
                  {st.iconUrl && (
                    <img
                      src={st.iconUrl}
                      alt=""
                      className="w-3 h-3 object-contain opacity-85"
                    />
                  )}
                  <span className="font-mono font-bold text-white">{st.valueText}</span>
                  <span className="text-slate-400">{st.label}</span>
                </span>
              ))}
            </div>
          )}

          {/* Official Effect Sections */}
          {effectList.length > 0 && (
            <div className="rounded-lg bg-dl-panel/85 border border-dl-border/70 p-2.5 space-y-1.5">
              {effectList.slice(0, 2).map((eff, idx) => (
                <div key={idx} className="text-xs leading-relaxed">
                  <span
                    className={`inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded mr-1.5 ${
                      eff.kind === 'active'
                        ? 'bg-dl-amber/20 text-dl-amber'
                        : 'bg-slate-700/70 text-slate-200'
                    }`}
                  >
                    {eff.kind === 'active' ? tx('発動効果', 'Active') : tx('パッシブ', 'Passive')}
                  </span>
                  <span className="text-slate-200">{eff.text}</span>
                  {eff.stats.length > 0 && (
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1 text-[10px] font-mono text-slate-400">
                      {eff.stats.slice(0, 4).map((s) => (
                        <span key={s.key}>
                          {s.label}: <strong className="text-slate-200">{s.valueText}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Practical Guide Commentary (Japanese) / Purpose Tags (English) */}
          {isEn ? (
            item.purposeTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {item.purposeTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded bg-dl-bg/75 border border-dl-border text-[10px] text-dl-spirit"
                  >
                    #{formatPurposeTag(tag)}
                  </span>
                ))}
              </div>
            )
          ) : (
            <>
              <div className="rounded-lg bg-dl-bg/75 border border-dl-border/60 p-2.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="inline-flex items-center gap-1 font-bold text-dl-amber">
                    <Sparkles className="w-3 h-3" />
                    <span>実戦解説 · {item.buyTiming}</span>
                  </span>
                  <span className="text-slate-400 truncate max-w-[230px]" title={item.targetRoles}>
                    適正: {item.targetRoles}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{item.commentary}</p>
              </div>

              <div className={`rounded-lg border p-2.5 space-y-1 ${adoptMeta.boxClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className={`inline-flex items-center gap-1 font-bold ${adoptMeta.titleColor}`}>
                    <BarChart2 className="w-3 h-3" />
                    <span>現パッチ使用率の理由</span>
                  </span>
                  {item.pickRatePct !== null && (
                    <span className="font-mono text-slate-300">
                      採用率 {item.pickRatePct}%{item.soldRatePct !== null ? ` · 売却/強化 ${item.soldRatePct}%` : ''}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-200 leading-relaxed">{item.adoptionReason}</p>
              </div>
            </>
          )}
        </div>

        {/* Upgrade Tree Links */}
        {(item.componentItems.length > 0 || item.upgradesInto.length > 0) && (
          <div
            className="pt-2 border-t border-dl-border/60 flex flex-wrap items-center gap-2 text-[11px]"
            onClick={(e) => e.stopPropagation()}
          >
            {item.componentItems.map((comp) => (
              <button
                key={`comp-${comp.id}`}
                type="button"
                onClick={() => handleJumpToLinkedItem(comp)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-dl-panel border border-dl-border hover:border-dl-amber text-slate-300 hover:text-white transition cursor-pointer"
              >
                <span className="text-[10px] text-slate-400">{tx('強化元:', 'From:')}</span>
                <ItemIcon
                  itemMap={itemMap}
                  itemId={comp.id}
                  name={comp.name}
                  imageUrl={comp.imageUrl}
                  slot={comp.slot}
                  size="xs"
                />
                <span className="truncate max-w-[130px]">
                  {isEn ? comp.enName || comp.name : comp.name.split(' (')[0]}
                </span>
              </button>
            ))}

            {item.upgradesInto.map((nextRef) => (
              <button
                key={`next-${nextRef.id}`}
                type="button"
                onClick={() => handleJumpToLinkedItem(nextRef)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-dl-panel border border-dl-amber/40 hover:border-dl-amber text-dl-amber transition cursor-pointer"
              >
                <span className="text-[10px]">{tx('強化先', 'Into')}</span>
                <ArrowRight className="w-2.5 h-2.5" />
                <ItemIcon
                  itemMap={itemMap}
                  itemId={nextRef.id}
                  name={nextRef.name}
                  imageUrl={nextRef.imageUrl}
                  slot={nextRef.slot}
                  size="xs"
                />
                <span className="truncate max-w-[130px]">
                  {isEn ? nextRef.enName || nextRef.name : nextRef.name.split(' (')[0]}
                </span>
              </button>
            ))}
          </div>
        )}
        </article>
      </React.Fragment>
    );
  };

  const selectedInnateStats =
    selectedItem && isEn && selectedItem.enInnateStats?.length
      ? selectedItem.enInnateStats
      : selectedItem?.innateStats || [];
  const selectedEffectSections =
    selectedItem && isEn && selectedItem.enEffectSections?.length
      ? selectedItem.enEffectSections
      : selectedItem?.effectSections || [];

  return (
    <section id="item-encyclopedia-view" className="space-y-6">
      <div className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-dl-border/80">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-dl-amber shrink-0" />
              <h2 className="text-base sm:text-lg font-bold text-white">
                {tx('Deadlock 全アイテム図鑑 ＆ 実戦解説', 'Deadlock Item Encyclopedia & Meta Stats')}
              </h2>
              {items.length > 0 && (
                <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-[11px] font-mono text-dl-amber">
                  {tx(
                    `表示中 ${filteredItems.length} / 全${items.length}種`,
                    `Showing ${filteredItems.length} / ${items.length}`
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {tx(
                'ショップで購入できる全アイテムのアイコン・基礎ステータス・発動/パッシブ効果・買うタイミング・強化派生・全体勝率を一覧で解説しています。カードをクリックすると詳細が見られます。',
                'Browse every Deadlock shop item with base stats, passive/active effects, upgrade paths, global pick rates, and win rates. Click any card for full details.'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadGuides(true)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-dl-card hover:bg-dl-card/80 border border-dl-border text-xs font-medium text-slate-200 transition cursor-pointer disabled:opacity-50 shrink-0 self-start lg:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{tx('最新アイテム情報を再取得', 'Refresh Item Data')}</span>
          </button>
        </div>

        {/* Sub-tab Switcher */}
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label={tx('アイテム図鑑モード切替', 'Item Encyclopedia mode')}
        >
          <button
            id="items-subtab-catalog"
            type="button"
            role="tab"
            aria-selected={subTab === 'catalog'}
            onClick={() => handleSelectSubTab('catalog')}
            className={`px-3.5 py-2 rounded-lg border text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'catalog'
                ? 'bg-dl-amber text-black border-dl-amber'
                : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {tx('全アイテム図鑑', 'All Items Catalog')}
              {items.length > 0 ? tx(` (${items.length}種)`, ` (${items.length})`) : ''}
            </span>
          </button>

          <button
            id="items-subtab-broker"
            type="button"
            role="tab"
            aria-selected={subTab === 'broker'}
            onClick={() => handleSelectSubTab('broker')}
            className={`px-3.5 py-2 rounded-lg border text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'broker'
                ? 'bg-emerald-400 text-black border-emerald-400'
                : 'bg-emerald-500/10 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/20 hover:text-white'
            }`}
          >
            <Gift className={`w-3.5 h-3.5 ${subTab === 'broker' ? 'text-black' : 'text-rose-300'}`} />
            <span>{tx('ブローカー限定67種', 'Holiday Broker (67)')}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                subTab === 'broker'
                  ? 'bg-black/20 text-black'
                  : 'bg-rose-500/25 text-rose-200'
              }`}
            >
              {tx('期間限定', 'Limited')}
            </span>
          </button>

          <button
            id="items-subtab-builds4800"
            type="button"
            role="tab"
            aria-selected={subTab === 'builds4800'}
            onClick={() => handleSelectSubTab('builds4800')}
            className={`px-3.5 py-2 rounded-lg border text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'builds4800'
                ? 'bg-dl-amber text-black border-dl-amber'
                : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{tx('4.8kスパイク組み合わせビルド', '4.8k Investment Spike Builds')}</span>
          </button>
        </div>

        {/* Status / Error */}
        {loadError && subTab !== 'broker' && (
          <div className="rounded-lg bg-dl-danger/10 border border-dl-danger/40 px-3.5 py-2.5 text-xs text-dl-danger flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {subTab === 'broker' ? (
          <BrokerHolidayItemsSection />
        ) : isLoading && items.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-dl-amber" />
            <span>
              {tx(
                'Deadlock 全アイテムの日本語データ・アイコン・勝率統計を読み込み中...',
                'Loading Deadlock item data, icons, and win-rate statistics...'
              )}
            </span>
          </div>
        ) : subTab === 'builds4800' ? (
          <Spike4800BuildsSection
            items={items}
            itemMap={itemMap}
            onSelectItem={setSelectedItem}
          />
        ) : (
          <>
            {/* Current-Patch Adoption Meta Summary Banner */}
            {adoptionHighlights.topItems.length > 0 && (
              <div
                id="item-patch-adoption-summary"
                className="grid grid-cols-1 lg:grid-cols-2 gap-3"
              >
                <div className="rounded-xl bg-dl-card/90 border border-dl-vitality/35 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-dl-vitality">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>
                        {tx(
                          `現パッチ高採用（14%〜 / ${adoptionHighlights.highCount}種）の傾向`,
                          `High-Pick Meta Items (14%+ / ${adoptionHighlights.highCount} items)`
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAdoptionFilter('high');
                        setSortBy('pick_rate_desc');
                      }}
                      className="text-[11px] text-dl-vitality hover:underline cursor-pointer"
                    >
                      {tx('高採用のみ絞り込む →', 'Filter High Pick →')}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {tx(
                      '現環境は「4.8kスピリット投資の爆発力」と「操作負担のないパッシブ強化」が中心のため、進化元が優秀な紫T1〜T3（CD・範囲・バースト）と移動・回復基盤に採用が集中しています。',
                      'Current meta favors reliable passive scaling, mobility/sustain staples, and strong Tier 1–3 upgrade paths that unlock 4.8k investment power spikes.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {adoptionHighlights.topItems.map((it) => (
                      <button
                        key={`top-${it.id}`}
                        type="button"
                        onClick={() => setSelectedItem(it)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-dl-panel border border-dl-border hover:border-dl-vitality text-[11px] text-slate-200 cursor-pointer transition"
                      >
                        <ItemIcon itemMap={itemMap} itemId={it.id} name={it.displayName} imageUrl={it.imageUrl} slot={it.slot} size="xs" />
                        <span className="truncate max-w-[110px]">{isEn ? it.enName : it.jaName}</span>
                        <span className="font-mono text-dl-vitality font-bold">{it.pickRatePct}%</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-dl-card/90 border border-dl-amber/35 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-dl-amber">
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>
                        {tx(
                          `現パッチ低採用（〜5% / ${adoptionHighlights.lowCount}種）の傾向`,
                          `Low-Pick & Sleeper Items (<5% / ${adoptionHighlights.lowCount} items)`
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAdoptionFilter('low');
                        setSortBy('pick_rate_asc');
                      }}
                      className="text-[11px] text-dl-amber hover:underline cursor-pointer"
                    >
                      {tx('低採用のみ絞り込む →', 'Filter Low Pick →')}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {tx(
                      '最大4枠のアクティブスロット争い・操作難度・劣勢時の後追い対策（メタルスキン等）による勝率低下・6,400枠の競合が主因です。フレンジーやスカージのように低採用でも勝率56〜58%超の穴場も多数あります。',
                      'Active slot competition, reactive defensive buys when behind, and crowded 6,400-soul slots keep pick rates low—yet sleeper picks like Frenzy and Scourge post high win rates in the right matchups.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {adoptionHighlights.lowItems.map((it) => (
                      <button
                        key={`low-${it.id}`}
                        type="button"
                        onClick={() => setSelectedItem(it)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-dl-panel border border-dl-border hover:border-dl-amber text-[11px] text-slate-200 cursor-pointer transition"
                      >
                        <ItemIcon itemMap={itemMap} itemId={it.id} name={it.displayName} imageUrl={it.imageUrl} slot={it.slot} size="xs" />
                        <span className="truncate max-w-[110px]">{isEn ? it.enName : it.jaName}</span>
                        <span className="font-mono text-dl-amber font-bold">{it.pickRatePct}%</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Slot Tabs */}
            <div className="space-y-3">
              <div
                className="flex flex-wrap gap-1.5"
                role="tablist"
                aria-label={tx('アイテムカテゴリ切替', 'Item category filter')}
              >
                {SLOT_OPTIONS.map((opt) => {
                  const isActive = slotFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      id={`item-slot-${opt.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSlotFilter(opt.key)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                        isActive
                          ? opt.activeClass
                          : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      <span>{isEn ? opt.enLabel : opt.label}</span>
                      <span className="text-[10px] font-mono opacity-80">({slotCounts[opt.key]})</span>
                    </button>
                  );
                })}
              </div>

              {/* Tier + Search + Sort Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {TIER_OPTIONS.map((t) => (
                    <button
                      key={t.key}
                      id={`item-tier-${t.key}`}
                      type="button"
                      onClick={() => setTierFilter(t.key)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition cursor-pointer ${
                        tierFilter === t.key
                          ? 'bg-dl-amber/20 text-dl-amber border-dl-amber/60 font-semibold'
                          : 'bg-dl-card/60 border-dl-border text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isEn ? t.enLabel : t.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="item-guide-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={tx('アイテム名・効果・理由検索...', 'Search item name or effect...')}
                      aria-label={tx('アイテム名・効果・理由検索', 'Search item')}
                      className="pl-8 pr-3 py-1.5 rounded-md bg-dl-bg border border-dl-border text-xs text-white placeholder-slate-500 focus:border-dl-amber focus:outline-none w-full sm:w-56"
                    />
                  </div>

                  <select
                    id="item-guide-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    aria-label={tx('並び替え', 'Sort by')}
                    className="px-2.5 py-1.5 rounded-md bg-dl-bg border border-dl-border text-xs text-slate-200 focus:border-dl-amber focus:outline-none cursor-pointer"
                  >
                    <option value="tier_cost">{tx('Tier・コスト順', 'Tier & Cost')}</option>
                    <option value="pick_rate_desc">{tx('採用率が高い順', 'Highest Pick Rate')}</option>
                    <option value="pick_rate_asc">{tx('採用率が低い順（穴場）', 'Lowest Pick Rate (Sleepers)')}</option>
                    <option value="win_rate">{tx('全体勝率順', 'Highest Win Rate')}</option>
                    <option value="matches">{tx('採用数順', 'Most Matches')}</option>
                    <option value="buy_time">{tx('購入が早い順', 'Earliest Avg Buy')}</option>
                  </select>
                </div>
              </div>

              {/* Adoption Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1">{tx('採用率:', 'Pick Rate:')}</span>
                {ADOPTION_FILTER_OPTIONS.map((af) => (
                  <button
                    key={af.key}
                    id={`item-adoption-${af.key}`}
                    type="button"
                    onClick={() => setAdoptionFilter(af.key)}
                    className={`px-2.5 py-0.5 rounded border text-[11px] transition cursor-pointer ${
                      adoptionFilter === af.key
                        ? 'bg-dl-amber/20 text-dl-amber border-dl-amber/50 font-semibold'
                        : 'bg-dl-bg/70 border-dl-border text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isEn ? af.enLabel : af.label}
                  </button>
                ))}
              </div>

              {/* Purpose Tag Filters */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-slate-400 mr-1">{tx('用途別:', 'Tags:')}</span>
                {PURPOSE_OPTIONS.map((p) => (
                  <button
                    key={p.key}
                    id={`item-purpose-${p.key}`}
                    type="button"
                    onClick={() => setPurposeFilter(p.key)}
                    className={`px-2 py-0.5 rounded border text-[11px] transition cursor-pointer ${
                      purposeFilter === p.key
                        ? 'bg-dl-spirit/20 text-dl-spirit border-dl-spirit/50 font-semibold'
                        : 'bg-dl-bg/70 border-dl-border text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isEn ? p.enLabel : p.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-dl-border rounded-xl">
                {tx(
                  '条件に一致するアイテムが見つかりませんでした。検索ワードやフィルターを変更してみてください。',
                  'No items match your current search or filters.'
                )}
              </div>
            ) : groupedByTier ? (
              <div className="space-y-4 lg:space-y-6">
                {groupedByTier.map(([tierNum, tierItems]) => (
                  <div key={tierNum} className="space-y-2 lg:space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dl-border/70">
                      <h3 className="text-sm font-bold text-white">{getTierHeadingLabel(tierNum, lang)}</h3>
                      <span className="text-[11px] font-mono text-slate-400">
                        {tx(`${tierItems.length}件`, `${tierItems.length} items`)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 lg:gap-3.5">
                      {tierItems.map(renderItemCard)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 lg:gap-3.5">
                {filteredItems.map(renderItemCard)}
              </div>
            )}
          </>
        )}
      </div>

      {/* Item Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedItem(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-detail-modal-title"
        >
          <div
            className="bg-dl-panel border border-dl-border rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-dl-border">
              <div className="flex items-start gap-3.5 min-w-0">
                <ItemIcon
                  itemMap={itemMap}
                  itemId={selectedItem.id}
                  name={selectedItem.displayName}
                  imageUrl={selectedItem.imageUrl}
                  slot={selectedItem.slot}
                  size="lg"
                />
                <div className="min-w-0">
                  <h3 id="item-detail-modal-title" className="text-lg font-bold text-white">
                    {isEn ? selectedItem.enName || selectedItem.displayName : selectedItem.displayName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs font-mono">
                    <span className={`px-2 py-0.5 rounded border ${getSlotMeta(selectedItem.slot).badge}`}>
                      {isEn ? getSlotMeta(selectedItem.slot).label : getSlotMeta(selectedItem.slot).jaLabel} · Tier {selectedItem.tier} ({selectedItem.cost.toLocaleString()} Souls)
                    </span>
                    {selectedItem.isActive ? (
                      <span className="px-2 py-0.5 rounded border border-dl-amber/50 bg-dl-amber/15 text-dl-amber">
                        {tx('アクティブ', 'Active')}
                        {selectedItem.cooldownS ? ` · CD ${selectedItem.cooldownS}${tx('秒', 's')}` : ''}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded border border-dl-border bg-dl-card text-slate-300">
                        {tx('パッシブ装備', 'Passive')}
                      </span>
                    )}
                    {isEn && (
                      <span
                        className={`px-2 py-0.5 rounded border font-semibold ${getAdoptionBadgeMeta(selectedItem, lang).badgeClass}`}
                      >
                        {getAdoptionBadgeMeta(selectedItem, lang).label}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label={tx('閉じる', 'Close')}
                className="p-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Global Stats Strip */}
            {selectedItem.globalMatches > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono tabular-nums">
                <div className="rounded-lg bg-dl-card border border-dl-border p-2.5">
                  <div className="text-[10px] text-slate-400 font-sans">{tx('現パッチ採用率', 'Pick Rate')}</div>
                  <div className="text-sm font-bold text-dl-amber mt-0.5">
                    {selectedItem.pickRatePct !== null ? `${selectedItem.pickRatePct}%` : '--'}
                  </div>
                </div>
                <div className="rounded-lg bg-dl-card border border-dl-border p-2.5">
                  <div className="text-[10px] text-slate-400 font-sans">{tx('全体勝率', 'Win Rate')}</div>
                  <div className="text-sm font-bold text-dl-vitality mt-0.5 inline-flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>{selectedItem.globalWinRatePct ?? '--'}%</span>
                  </div>
                </div>
                <div className="rounded-lg bg-dl-card border border-dl-border p-2.5">
                  <div className="text-[10px] text-slate-400 font-sans">{tx('平均購入時刻', 'Avg Buy Time')}</div>
                  <div className="text-sm font-bold text-white mt-0.5 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {selectedItem.avgBuyTimeS !== null
                        ? formatSecondsMMSS(selectedItem.avgBuyTimeS)
                        : '--'}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-dl-card border border-dl-border p-2.5">
                  <div className="text-[10px] text-slate-400 font-sans">{tx('集計試合数', 'Matches')}</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {selectedItem.globalMatches.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-dl-card border border-dl-border p-2.5">
                  <div className="text-[10px] text-slate-400 font-sans">{tx('売却・強化率', 'Sold / Upg %')}</div>
                  <div className="text-sm font-bold text-slate-200 mt-0.5">
                    {selectedItem.soldRatePct !== null ? `${selectedItem.soldRatePct}%` : '--'}
                  </div>
                </div>
              </div>
            )}

            {/* Innate Stats */}
            {selectedInnateStats.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-300">{tx('基礎ステータス上昇', 'Base Stats')}</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedInnateStats.map((st) => (
                    <div
                      key={st.key}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-xs"
                    >
                      {st.iconUrl && (
                        <img src={st.iconUrl} alt="" className="w-3.5 h-3.5 object-contain" />
                      )}
                      <span className="font-mono font-bold text-white">{st.valueText}</span>
                      <span className="text-slate-300">{st.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Effect Sections */}
            {selectedEffectSections.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-300">
                  {tx('スキル・パッシブ効果', 'Active & Passive Effects')}
                </h4>
                <div className="space-y-2">
                  {selectedEffectSections.map((eff, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-dl-card/90 border border-dl-border p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            eff.kind === 'active'
                              ? 'bg-dl-amber/20 text-dl-amber'
                              : 'bg-slate-700 text-slate-200'
                          }`}
                        >
                          {eff.kind === 'active'
                            ? tx('アクティブ発動効果', 'Active Effect')
                            : tx('パッシブ効果', 'Passive Effect')}
                        </span>
                      </div>
                      {eff.text && <p className="text-slate-100 leading-relaxed">{eff.text}</p>}
                      {eff.stats.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {eff.stats.map((s) => (
                            <span
                              key={s.key}
                              className="px-2 py-0.5 rounded bg-dl-panel border border-dl-border/80 font-mono text-[11px]"
                            >
                              <span className="text-slate-400">{s.label}: </span>
                              <strong className="text-dl-amber">{s.valueText}</strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Practical Commentary (JA) / Tags (EN) */}
            {!isEn && (
              <>
                <div className="rounded-xl bg-dl-card border border-dl-amber/35 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-dl-amber">
                      <Sparkles className="w-4 h-4" />
                      <span>実戦解説・採用の判断基準</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-300">
                      推奨タイミング: {selectedItem.buyTiming}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {selectedItem.commentary}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                    <span className="text-slate-400">向いているロール:</span>
                    <span className="font-semibold text-white">{selectedItem.targetRoles}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedItem.purposeTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-[10px] text-dl-spirit"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-4 space-y-1.5 ${getAdoptionBadgeMeta(selectedItem, lang).boxClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-bold ${getAdoptionBadgeMeta(selectedItem, lang).titleColor}`}
                    >
                      <BarChart2 className="w-4 h-4" />
                      <span>
                        現パッチ採用率が高い／低い理由（{getAdoptionBadgeMeta(selectedItem, lang).label}）
                      </span>
                    </span>
                    {selectedItem.pickRatePct !== null && (
                      <span className="text-[11px] font-mono text-slate-200">
                        使用率 {selectedItem.pickRatePct}%
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    {selectedItem.adoptionReason}
                  </p>
                </div>
              </>
            )}

            {isEn && selectedItem.purposeTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedItem.purposeTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded bg-dl-card border border-dl-border text-xs text-dl-spirit"
                  >
                    #{formatPurposeTag(tag)}
                  </span>
                ))}
              </div>
            )}

            {/* Upgrade Path */}
            {(selectedItem.componentItems.length > 0 || selectedItem.upgradesInto.length > 0) && (
              <div className="space-y-2 pt-1">
                <h4 className="text-xs font-bold text-slate-300">{tx('ビルド進化ルート', 'Upgrade Path')}</h4>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {selectedItem.componentItems.map((comp) => (
                    <button
                      key={`modal-comp-${comp.id}`}
                      type="button"
                      onClick={() => handleJumpToLinkedItem(comp)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border hover:border-dl-amber transition cursor-pointer"
                    >
                      <span className="text-[10px] text-slate-400">{tx('強化元', 'Builds From')}</span>
                      <ItemIcon
                        itemMap={itemMap}
                        itemId={comp.id}
                        name={comp.name}
                        imageUrl={comp.imageUrl}
                        slot={comp.slot}
                        size="sm"
                      />
                      <span className="font-medium text-white">
                        {isEn ? comp.enName || comp.name : comp.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        ({comp.cost.toLocaleString()})
                      </span>
                    </button>
                  ))}

                  {selectedItem.upgradesInto.map((nextRef) => (
                    <button
                      key={`modal-next-${nextRef.id}`}
                      type="button"
                      onClick={() => handleJumpToLinkedItem(nextRef)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-dl-card border border-dl-amber/45 hover:border-dl-amber transition cursor-pointer"
                    >
                      <span className="text-[10px] text-dl-amber font-bold">{tx('強化先 →', 'Upgrades Into →')}</span>
                      <ItemIcon
                        itemMap={itemMap}
                        itemId={nextRef.id}
                        name={nextRef.name}
                        imageUrl={nextRef.imageUrl}
                        slot={nextRef.slot}
                        size="sm"
                      />
                      <span className="font-medium text-white">
                        {isEn ? nextRef.enName || nextRef.name : nextRef.name}
                      </span>
                      <span className="text-[10px] font-mono text-dl-amber">
                        ({nextRef.cost.toLocaleString()})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
