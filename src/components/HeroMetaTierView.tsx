import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, Flame, Loader2, Search, SlidersHorizontal, Sparkles, Swords } from 'lucide-react';
import {
  getHeroAllRoles,
  getHeroRoleProfile,
  HERO_ROLE_DEFINITIONS,
} from '../data/heroProfiles';
import type {
  HeroCommunityBenchmark,
  HeroMetaPopularItem,
  HeroRoleKey,
  HeroTierRow,
  ItemDictionaryEntry,
  RankTierFilterKey,
} from '../types/deadlock';
import { fetchHeroPopularItemsFromApi, syncHeroStatsFromApi } from '../utils/deadlockApi';
import { formatSecondsMMSS, resolveHeroName } from '../utils/deadlockLogic';
import { BUILTIN_HEROES, type HeroDefinition } from '../data/heroes';
import { useI18n } from '../i18n';
import { HeroIcon, ItemIcon } from './DeadlockIcons';
import { HeroMatchupEncyclopediaView } from './HeroMatchupEncyclopediaView';

interface HeroMetaTierViewProps {
  heroMap: Record<number, string>;
  heroImageMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  initialAllRankStats: Record<number, HeroCommunityBenchmark>;
  onOpenHeroGuide: (hero: HeroDefinition) => void;
}

const RANK_FILTER_OPTIONS: {
  key: RankTierFilterKey;
  label: string;
  enLabel: string;
  sub: string;
  enSub: string;
}[] = [
  { key: 'all', label: '全ランク帯', enLabel: 'All Ranks', sub: '全体平均', enSub: 'Overall' },
  { key: 'low_mid', label: 'Initiate〜Ritualist', enLabel: 'Initiate–Ritualist', sub: '入門〜中堅', enSub: 'Low–Mid' },
  { key: 'oracle_plus', label: 'Oracle+', enLabel: 'Oracle+', sub: '上位20%', enSub: 'Top 20%' },
  { key: 'phantom_plus', label: 'Phantom+', enLabel: 'Phantom+', sub: '上位帯', enSub: 'High' },
  { key: 'eternus_asc', label: 'Ascendant / Eternus', enLabel: 'Ascendant / Eternus', sub: '最上位帯', enSub: 'Top Tier' },
];

const ROLE_OPTIONS: { key: HeroRoleKey | 'ALL'; label: string; enLabel: string }[] = [
  { key: 'ALL', label: '全ロール', enLabel: 'All Roles' },
  { key: 'gun_carry', label: '銃キャリー', enLabel: 'Gun Carry' },
  { key: 'objective_pusher', label: '対物プッシュ', enLabel: 'Obj Pusher' },
  { key: 'spirit_burst', label: 'スキルバースト', enLabel: 'Spirit Burst' },
  { key: 'frontline_bruiser', label: '前衛タンク', enLabel: 'Frontline' },
  { key: 'assassin_pick', label: 'アサシン/キャッチ', enLabel: 'Assassin / Pick' },
  { key: 'support_initiator', label: 'サポート/起点', enLabel: 'Support / Init' },
];

type SortKey = 'tier' | 'winRate' | 'pickRate' | 'spm' | 'heroDmg';

function computeTierRank(winRatePct: number, pickRatePct: number): 'S' | 'A' | 'B' | 'C' {
  const score = (winRatePct - 50) * 2.2 + Math.min(45, pickRatePct) * 0.14;
  if (score >= 4.2 && winRatePct >= 50.8) return 'S';
  if (score >= 0.8 && winRatePct >= 49.0) return 'A';
  if (score >= -3.8 && winRatePct >= 46.8) return 'B';
  return 'C';
}

function getTierBadgeStyle(tier: 'S' | 'A' | 'B' | 'C'): string {
  switch (tier) {
    case 'S':
      return 'bg-dl-amber/20 text-dl-amber border-dl-amber/50';
    case 'A':
      return 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/40';
    case 'B':
      return 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/40';
    case 'C':
      return 'bg-dl-panel text-slate-400 border-dl-border';
  }
}

function getSlotClasses(slot: HeroMetaPopularItem['slot']): string {
  switch (slot) {
    case 'weapon':
      return 'bg-dl-weapon/12 border-dl-weapon/40 text-dl-weapon';
    case 'vitality':
      return 'bg-dl-vitality/12 border-dl-vitality/40 text-dl-vitality';
    case 'spirit':
      return 'bg-dl-spirit/12 border-dl-spirit/40 text-dl-spirit';
    default:
      return 'bg-dl-panel border-dl-border text-slate-200';
  }
}

export const HeroMetaTierView: React.FC<HeroMetaTierViewProps> = ({
  heroMap,
  heroImageMap,
  itemMap,
  initialAllRankStats,
  onOpenHeroGuide,
}) => {
  const { tx, isEn, formatHeroName, formatItemName, formatRoleShort } = useI18n();
  const [metaSubView, setMetaSubView] = useState<'tier' | 'matchup'>('tier');
  const [rankFilter, setRankFilter] = useState<RankTierFilterKey>('all');
  const [roleFilter, setRoleFilter] = useState<HeroRoleKey | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('tier');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [statsByRank, setStatsByRank] = useState<
    Partial<Record<RankTierFilterKey, Record<number, HeroCommunityBenchmark>>>
  >(() => ({
    all: initialAllRankStats,
  }));
  const [isLoadingRank, setIsLoadingRank] = useState(false);
  const [rankError, setRankError] = useState<string | null>(null);

  const [expandedHeroId, setExpandedHeroId] = useState<number | null>(null);
  const [popularItemsCache, setPopularItemsCache] = useState<Record<string, HeroMetaPopularItem[]>>({});
  const [loadingHeroItemsKey, setLoadingHeroItemsKey] = useState<string | null>(null);

  useEffect(() => {
    setStatsByRank((prev) => ({
      ...prev,
      all: Object.keys(initialAllRankStats).length > 0 ? initialAllRankStats : prev.all,
    }));
  }, [initialAllRankStats]);

  useEffect(() => {
    const existing = statsByRank[rankFilter];
    const hasLive = existing && Object.values(existing).some((v) => v.isLiveApi);
    if (existing && (hasLive || rankFilter !== 'all')) return;

    let cancelled = false;
    setIsLoadingRank(true);
    setRankError(null);

    void syncHeroStatsFromApi(rankFilter === 'all' ? initialAllRankStats : {}, rankFilter)
      .then((res) => {
        if (cancelled) return;
        if (Object.keys(res.map).length === 0) {
          setRankError(
            tx(
              '指定ランク帯のヒーロー統計を取得できませんでした。',
              'Failed to load hero stats for the selected rank bracket.'
            )
          );
        } else {
          setStatsByRank((prev) => ({ ...prev, [rankFilter]: res.map }));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRank(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rankFilter, initialAllRankStats, statsByRank, tx]);

  const activeStatsMap = statsByRank[rankFilter] || initialAllRankStats;

  const allBaseRows: HeroTierRow[] = useMemo(() => {
    const entries = Object.values(activeStatsMap).filter((b) => b && b.heroId > 0 && b.matches > 0);
    const totalAppearances = entries.reduce((acc, b) => acc + b.matches, 0);
    const estimatedTotalMatches = totalAppearances > 0 ? totalAppearances / 12 : 1;

    return entries.map((b) => {
      const heroName = resolveHeroName({ heroId: b.heroId }, heroMap);
      const roleProfile = getHeroRoleProfile(b.heroId, heroName);
      const roles = getHeroAllRoles(b.heroId, heroName);
      const secondaryRoleShortLabels = roles
        .slice(1)
        .map((rk) => formatRoleShort(rk, HERO_ROLE_DEFINITIONS[rk]?.roleShortLabel))
        .filter((v): v is string => Boolean(v));
      const pickRatePct = Number(
        Math.min(99.9, Math.max(0.1, (b.matches / estimatedTotalMatches) * 100)).toFixed(1)
      );
      const kda = Number(((b.avgKills + b.avgAssists) / Math.max(1, b.avgDeaths)).toFixed(2));
      const tierRank = computeTierRank(b.winRatePct, pickRatePct);

      return {
        heroId: b.heroId,
        heroName,
        role: roleProfile.role,
        roles,
        roleShortLabel: formatRoleShort(roleProfile.role, roleProfile.roleShortLabel),
        secondaryRoleShortLabels,
        tierRank,
        winRatePct: Number(b.winRatePct.toFixed(1)),
        pickRatePct,
        matches: b.matches,
        avgKills: b.avgKills,
        avgDeaths: b.avgDeaths,
        avgAssists: b.avgAssists,
        kda,
        spmBenchmark: b.spmBenchmark,
        heroDmgPerMinBenchmark: b.heroDmgPerMinBenchmark,
        objDmgPerMinBenchmark: b.objDmgPerMinBenchmark,
        imageUrl: heroImageMap[b.heroId],
      };
    });
  }, [activeStatsMap, heroMap, heroImageMap, formatRoleShort]);

  const roleCounts = useMemo(() => {
    const counts: Record<HeroRoleKey | 'ALL', number> = {
      ALL: allBaseRows.length,
      gun_carry: 0,
      objective_pusher: 0,
      spirit_burst: 0,
      frontline_bruiser: 0,
      assassin_pick: 0,
      support_initiator: 0,
    };
    for (const row of allBaseRows) {
      for (const r of row.roles) {
        counts[r] += 1;
      }
    }
    return counts;
  }, [allBaseRows]);

  const rows: HeroTierRow[] = useMemo(() => {
    const tierWeight: Record<'S' | 'A' | 'B' | 'C', number> = { S: 4, A: 3, B: 2, C: 1 };
    const q = searchQuery.trim().toLowerCase();

    return allBaseRows
      .filter((r) => {
        if (roleFilter !== 'ALL' && !r.roles.includes(roleFilter)) return false;
        if (q && !r.heroName.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'winRate':
            return b.winRatePct - a.winRatePct || b.pickRatePct - a.pickRatePct;
          case 'pickRate':
            return b.pickRatePct - a.pickRatePct || b.winRatePct - a.winRatePct;
          case 'spm':
            return b.spmBenchmark - a.spmBenchmark;
          case 'heroDmg':
            return b.heroDmgPerMinBenchmark - a.heroDmgPerMinBenchmark;
          default: {
            const tw = tierWeight[b.tierRank] - tierWeight[a.tierRank];
            if (tw !== 0) return tw;
            return b.winRatePct + b.pickRatePct * 0.12 - (a.winRatePct + a.pickRatePct * 0.12);
          }
        }
      });
  }, [allBaseRows, roleFilter, searchQuery, sortBy]);

  const handleToggleHeroExpand = (row: HeroTierRow) => {
    if (expandedHeroId === row.heroId) {
      setExpandedHeroId(null);
      return;
    }
    setExpandedHeroId(row.heroId);

    const cacheKey = `${rankFilter}:${row.heroId}`;
    if (popularItemsCache[cacheKey]) return;

    setLoadingHeroItemsKey(cacheKey);
    void fetchHeroPopularItemsFromApi({
      heroId: row.heroId,
      rankFilter,
      itemMap,
      heroTotalMatches: row.matches,
    })
      .then((items) => {
        setPopularItemsCache((prev) => ({ ...prev, [cacheKey]: items }));
      })
      .finally(() => {
        setLoadingHeroItemsKey((prev) => (prev === cacheKey ? null : prev));
      });
  };

  const activeRankMeta = RANK_FILTER_OPTIONS.find((r) => r.key === rankFilter) || RANK_FILTER_OPTIONS[0];
  const activeRankLabel = isEn ? activeRankMeta.enLabel : activeRankMeta.label;
  const sTierHeroes = rows.filter((r) => r.tierRank === 'S').slice(0, 5);

  return (
    <section id="hero-meta-tier-view" className="space-y-6">
      {/* Top Sub-View Switcher: Tier Stats vs Matchup / Counter / Skill Matrix */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-dl-panel border border-dl-border w-fit">
        <button
          type="button"
          id="meta-subview-tier"
          onClick={() => setMetaSubView('tier')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
            metaSubView === 'tier'
              ? 'bg-dl-amber text-black'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Flame className="w-3.5 h-3.5 shrink-0" />
          <span>{tx('Tier表・勝率統計', 'Tier List & Stats')}</span>
        </button>
        <button
          type="button"
          id="meta-subview-matchup"
          onClick={() => setMetaSubView('matchup')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
            metaSubView === 'matchup'
              ? 'bg-dl-amber text-black'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5 shrink-0" />
          <span>{tx('相性・カウンター・スキル効果表', 'Matchups, Counters & Skills')}</span>
        </button>
      </div>

      {metaSubView === 'matchup' ? (
        <HeroMatchupEncyclopediaView
          heroMap={heroMap}
          heroImageMap={heroImageMap}
          itemMap={itemMap}
        />
      ) : (
        <>
      {/* Meta Overview & Rank Selector */}
      <div className="bg-dl-panel border border-dl-border rounded-xl p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2.5 sm:pb-3 border-b border-dl-border/80">
          <div className="space-y-0.5 sm:space-y-1">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-dl-amber shrink-0" />
              <h2 className="text-sm sm:text-lg font-bold text-white leading-snug">
                {tx(
                  'ランク帯別 ヒーローTier表 ＆ メタ人気ビルド統計',
                  'Hero Meta Tier List & Popular Core Items by Rank'
                )}
              </h2>
            </div>
            <p className="hidden sm:block text-xs text-slate-400">
              {tx(
                `Deadlock API の最新集計（${activeRankLabel}）から勝率・ピック率・平均スタッツと各ヒーローの人気コア装備（Tier 2〜4）を確認できます。`,
                `Live Deadlock API stats (${activeRankLabel}) showing win rates, pick rates, per-minute benchmarks, and popular Tier 2–4 items for every hero.`
              )}
            </p>
          </div>

          {isLoadingRank && (
            <div className="inline-flex items-center gap-1.5 text-xs text-dl-spirit font-mono shrink-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{tx('ランク別統計を取得中...', 'Loading rank stats...')}</span>
            </div>
          )}
        </div>

        {/* Rank Bracket Tabs (Horizontal Scroll with Edge Fade on Mobile) */}
        <div className="space-y-2.5 sm:space-y-3">
          <div className="relative">
            <div
              id="meta-rank-tabs"
              className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 pr-6 sm:pr-0"
              role="tablist"
              aria-label={tx('ランク帯フィルター', 'Rank bracket filter')}
            >
              {RANK_FILTER_OPTIONS.map((opt) => {
                const isActive = rankFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    id={`rank-tab-${opt.key}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setRankFilter(opt.key)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg border text-[11px] sm:text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-dl-amber text-black border-dl-amber'
                        : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    <span>{isEn ? opt.enLabel : opt.label}</span>
                    <span
                      className={`hidden sm:inline text-[10px] font-mono ${
                        isActive ? 'text-black/75' : 'text-slate-400'
                      }`}
                    >
                      {isEn ? opt.enSub : opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-dl-panel to-transparent sm:hidden"
            />
          </div>

          {/* Mobile Compact Filter Toggle Bar */}
          {(() => {
            const activeFilterCount =
              (roleFilter !== 'ALL' ? 1 : 0) + (searchQuery.trim() ? 1 : 0);
            const activeRoleMeta = ROLE_OPTIONS.find((r) => r.key === roleFilter);
            return (
              <div className="flex items-center justify-between gap-2 md:hidden">
                <button
                  id="btn-meta-filter-toggle"
                  type="button"
                  aria-expanded={showMobileFilters}
                  onClick={() => setShowMobileFilters((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    showMobileFilters || activeFilterCount > 0
                      ? 'bg-dl-spirit/15 border-dl-spirit/50 text-dl-spirit'
                      : 'bg-dl-card border-dl-border text-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>{tx('絞り込み・検索', 'Filters & Search')}</span>
                  {activeFilterCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-dl-amber text-black text-[10px] font-mono font-bold">
                      {activeFilterCount}
                    </span>
                  )}
                  {showMobileFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>

                <span className="text-[11px] text-slate-400 truncate">
                  {activeRoleMeta && roleFilter !== 'ALL'
                    ? isEn
                      ? activeRoleMeta.enLabel
                      : activeRoleMeta.label
                    : tx(`${rows.length}ヒーロー`, `${rows.length} heroes`)}
                </span>
              </div>
            );
          })()}

          {/* Role + Search + Sort Toolbar (Collapsible on Mobile, Always Open on md+) */}
          <div className={`${showMobileFilters ? 'flex' : 'hidden md:flex'} flex-col md:flex-row md:items-center justify-between gap-2.5`}>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  id={`meta-role-${opt.key}`}
                  type="button"
                  onClick={() => setRoleFilter(opt.key)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition cursor-pointer inline-flex items-center gap-1 ${
                    roleFilter === opt.key
                      ? 'bg-dl-spirit/20 text-dl-spirit border-dl-spirit/50 font-semibold'
                      : 'bg-dl-card/60 border-dl-border text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{isEn ? opt.enLabel : opt.label}</span>
                  <span className="text-[10px] font-mono opacity-75">({roleCounts[opt.key]})</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="meta-hero-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tx('ヒーロー名検索...', 'Search hero...')}
                  aria-label={tx('ヒーロー名検索', 'Search hero')}
                  className="pl-8 pr-3 py-1.5 rounded-md bg-dl-bg border border-dl-border text-xs text-white placeholder-slate-500 focus:border-dl-amber focus:outline-none w-full sm:w-44"
                />
              </div>

              <select
                id="meta-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label={tx('並び替え', 'Sort by')}
                className="px-2.5 py-1.5 rounded-md bg-dl-bg border border-dl-border text-xs text-slate-200 focus:border-dl-amber focus:outline-none cursor-pointer"
              >
                <option value="tier">{tx('Tier順 (勝率×採用率)', 'By Tier (WR × PR)')}</option>
                <option value="winRate">{tx('勝率順', 'By Win Rate')}</option>
                <option value="pickRate">{tx('ピック率順', 'By Pick Rate')}</option>
                <option value="spm">{tx('Souls/分順', 'By Souls/min')}</option>
                <option value="heroDmg">{tx('対人Dmg/分順', 'By Hero Dmg/min')}</option>
              </select>
            </div>
          </div>
        </div>

        {/* S-Tier Highlight Strip (Single Scroll Row on Mobile) */}
        {sTierHeroes.length > 0 && (
          <div className="rounded-lg bg-dl-card/75 border border-dl-amber/30 px-2.5 sm:px-3.5 py-2 flex items-center gap-2 sm:gap-3 text-xs relative">
            <span className="inline-flex items-center gap-1 font-bold text-dl-amber shrink-0 text-[11px] sm:text-xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="sm:hidden">{tx('注目S', 'Top S')}</span>
              <span className="hidden sm:inline">
                {tx(`${activeRankLabel} 注目Sティア:`, `${activeRankLabel} Top S-Tier:`)}
              </span>
            </span>
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 pr-4 sm:pr-0">
              {sTierHeroes.map((h) => (
                <button
                  key={h.heroId}
                  type="button"
                  onClick={() => handleToggleHeroExpand(h)}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-dl-panel border border-dl-border hover:border-dl-amber transition cursor-pointer text-[11px] whitespace-nowrap shrink-0"
                >
                  <HeroIcon
                    heroId={h.heroId}
                    heroName={h.heroName}
                    heroImageMap={heroImageMap}
                    size="xs"
                  />
                  <span className="font-semibold text-white">
                    {isEn ? formatHeroName(h.heroName) : h.heroName.split(' (')[0]}
                  </span>
                  <span className="font-mono tabular-nums text-dl-vitality font-bold">
                    {h.winRatePct}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {rankError && (
          <div className="rounded-lg bg-dl-danger/10 border border-dl-danger/35 px-3.5 py-2 text-xs text-dl-danger">
            {rankError}
          </div>
        )}

        {/* Tier Table */}
        <div className="overflow-x-auto border border-dl-border rounded-lg">
          <table id="hero-meta-table" className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-dl-card/90 border-b border-dl-border text-[11px] text-slate-400">
                <th className="py-2.5 px-3 font-semibold w-14 text-center">Tier</th>
                <th className="py-2.5 px-3 font-semibold">{tx('ヒーロー / ロール', 'Hero / Role')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{tx('勝率', 'Win Rate')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{tx('ピック率', 'Pick Rate')}</th>
                <th className="py-2.5 px-3 font-semibold text-right hidden sm:table-cell">
                  {tx('平均K/D/A', 'Avg K/D/A')}
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">{tx('Souls/分', 'Souls/m')}</th>
                <th className="py-2.5 px-3 font-semibold text-right hidden md:table-cell">
                  {tx('対人Dmg/分', 'Hero Dmg/m')}
                </th>
                <th className="py-2.5 px-3 font-semibold text-right hidden lg:table-cell">
                  {tx('対物Dmg/分', 'Obj Dmg/m')}
                </th>
                <th className="py-2.5 px-3 font-semibold text-center w-24">
                  {tx('人気ビルド', 'Top Items')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dl-border/60 text-xs font-mono tabular-nums">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center font-sans text-slate-400">
                    {isLoadingRank
                      ? tx('ヒーロー統計データを読み込み中です...', 'Loading hero meta statistics...')
                      : tx('条件に一致するヒーローが見つかりません。', 'No heroes match your filters.')}
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isOpen = expandedHeroId === row.heroId;
                  const guideHero = BUILTIN_HEROES.find((h) => h.id === row.heroId);
                  const cacheKey = `${rankFilter}:${row.heroId}`;
                  const popularItems = popularItemsCache[cacheKey];
                  const isLoadingItems = loadingHeroItemsKey === cacheKey;
                  const heroDisp = formatHeroName(row.heroName);

                  return (
                    <React.Fragment key={row.heroId}>
                      <tr
                        onClick={() => handleToggleHeroExpand(row)}
                        className={`cursor-pointer transition ${
                          isOpen ? 'bg-dl-card/95' : 'hover:bg-dl-card/55'
                        }`}
                      >
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-6 rounded border font-bold text-xs ${getTierBadgeStyle(
                              row.tierRank
                            )}`}
                          >
                            {row.tierRank}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <HeroIcon
                              heroId={row.heroId}
                              heroName={row.heroName}
                              heroImageMap={heroImageMap}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{heroDisp}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                <span className="text-slate-300">{row.roleShortLabel}</span>
                                {row.secondaryRoleShortLabels.length > 0 && (
                                  <span className="text-slate-500">
                                    {' · '}
                                    {row.secondaryRoleShortLabels.join(' / ')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold ${
                            row.winRatePct >= 51
                              ? 'text-dl-vitality'
                              : row.winRatePct >= 49
                                ? 'text-white'
                                : 'text-dl-danger'
                          }`}
                        >
                          {row.winRatePct.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-200">
                          {row.pickRatePct.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300 hidden sm:table-cell">
                          {row.avgKills}/{row.avgDeaths}/{row.avgAssists}
                          <span className="text-[10px] text-dl-spirit ml-1">({row.kda})</span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-dl-amber font-semibold">
                          {row.spmBenchmark.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right text-dl-spirit hidden md:table-cell">
                          {row.heroDmgPerMinBenchmark.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right text-dl-weapon hidden lg:table-cell">
                          {row.objDmgPerMinBenchmark.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-center font-sans">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-dl-spirit">
                            {isOpen ? (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" />
                                <span>{tx('閉じる', 'Hide')}</span>
                              </>
                            ) : (
                              <>
                                <ChevronRight className="w-3.5 h-3.5" />
                                <span>{tx('詳細', 'Items')}</span>
                              </>
                            )}
                          </span>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-dl-bg/90">
                          <td colSpan={9} className="p-3 sm:p-4 font-sans">
                            <div
                              id={`hero-popular-items-${row.heroId}`}
                              className="rounded-lg bg-dl-card/85 border border-dl-border p-3.5 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-white">
                                  {tx(
                                    `${heroDisp} のメタ人気コア装備（${activeRankLabel} · Tier 2〜4）`,
                                    `${heroDisp} Popular Core Items (${activeRankLabel} · Tier 2–4)`
                                  )}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  {tx(
                                    `サンプル数: ${row.matches.toLocaleString()}試合`,
                                    `Sample: ${row.matches.toLocaleString()} matches`
                                  )}
                                </span>
                              </div>
                              {guideHero && (
                                <button
                                  id={`btn-hero-guide-${row.heroId}`}
                                  type="button"
                                  onClick={() => onOpenHeroGuide(guideHero)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-dl-amber hover:text-dl-amberLight cursor-pointer"
                                >
                                  {tx(`${heroDisp} の強み・立ち回り・ビルド別勝率を見る`, `Open the ${heroDisp} guide`)}
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {isLoadingItems ? (
                                <div className="py-4 flex items-center justify-center gap-2 text-xs text-dl-spirit">
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span>{tx('アイテム採用統計を取得中...', 'Loading item pick stats...')}</span>
                                </div>
                              ) : !popularItems || popularItems.length === 0 ? (
                                <p className="text-xs text-slate-400 py-2">
                                  {tx(
                                    'このランク帯のアイテム採用データが取得できませんでした。',
                                    'Could not load popular item stats for this rank bracket.'
                                  )}
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {popularItems.map((it) => (
                                    <div
                                      key={it.itemId}
                                      className="rounded-md bg-dl-panel/90 border border-dl-border/80 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <ItemIcon
                                          itemMap={itemMap}
                                          itemId={it.itemId}
                                          name={it.name}
                                          imageUrl={it.imageUrl}
                                          slot={it.slot}
                                          size="md"
                                        />
                                        <div className="min-w-0">
                                          <div
                                            className={`inline-block px-1.5 py-0.2 rounded border text-[11px] font-medium truncate max-w-[170px] ${getSlotClasses(
                                              it.slot
                                            )}`}
                                          >
                                            {formatItemName(it.name)}
                                          </div>
                                          <div className="text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                                            T{it.tier} · {it.cost.toLocaleString()} ·{' '}
                                            {tx('平均', 'Avg')}@{formatSecondsMMSS(it.avgBuyTimeS)}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="text-right font-mono tabular-nums shrink-0">
                                        <div
                                          className={`font-bold ${
                                            it.winRatePct >= row.winRatePct + 2
                                              ? 'text-dl-vitality'
                                              : it.winRatePct < row.winRatePct - 2
                                                ? 'text-dl-danger'
                                                : 'text-white'
                                          }`}
                                        >
                                          {tx('勝率', 'WR')} {it.winRatePct}%
                                        </div>
                                        {it.pickRatePct !== null && (
                                          <div className="text-[10px] text-dl-amber">
                                            {tx('採用', 'PR')} {it.pickRatePct}%
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </section>
  );
};
