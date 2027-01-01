import React, { useMemo, useState } from 'react';
import { Filter, Search, ShieldAlert, Sparkles, Swords } from 'lucide-react';
import { BUILTIN_HEROES } from '../data/heroes';
import {
  EFFECT_CATEGORY_LABELS,
  EFFECT_CATEGORY_ORDER,
  EFFECT_DELIVERY_LABELS,
  EFFECT_LIST_BY_CATEGORY,
  HERO_EFFECT_LABELS,
  getHeroAbilityProfile,
  getHeroesByEffect,
  type EffectCategory,
  type EffectDelivery,
  type HeroEffectType,
} from '../data/heroAbilityProfiles';
import { getHeroRoleProfile } from '../data/heroProfiles';
import { useI18n } from '../i18n';
import type { HeroRoleKey, ItemDictionaryEntry } from '../types/deadlock';
import { computeOverlayCounterRecommendations } from '../utils/overlayCounter';
import { computeHeroMatchups, type MatchupVerdict } from '../utils/overlayMatchups';
import { HeroIcon, ItemIcon } from './DeadlockIcons';

interface HeroMatchupEncyclopediaViewProps {
  heroMap: Record<number, string>;
  heroImageMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
}

const ROLE_SHORT_EN: Record<HeroRoleKey, string> = {
  gun_carry: 'M1 Carry',
  objective_pusher: 'Split Pusher',
  spirit_burst: 'Spirit Nuker / Carry',
  frontline_bruiser: 'Frontliner',
  assassin_pick: 'Assassin',
  support_initiator: 'Support',
};

const DELIVERY_OPTIONS: (EffectDelivery | 'all')[] = [
  'all',
  'targeted',
  'targeted_delayed',
  'skillshot',
  'aoe_instant',
  'aoe_delayed',
  'channel_cone',
  'self_or_ally',
];

function categoryChipCls(category: EffectCategory, active = false): string {
  if (category === 'cc') {
    return active
      ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
      : 'bg-rose-500/10 border-rose-400/35 text-rose-200 hover:bg-rose-500/20';
  }
  if (category === 'debuff') {
    return active
      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
      : 'bg-amber-500/10 border-amber-400/35 text-amber-200 hover:bg-amber-500/20';
  }
  if (category === 'defense') {
    return active
      ? 'bg-sky-500/25 border-sky-400/70 text-sky-100'
      : 'bg-sky-500/10 border-sky-400/35 text-sky-200 hover:bg-sky-500/20';
  }
  return active
    ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-100'
    : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/20';
}

export const HeroMatchupEncyclopediaView: React.FC<HeroMatchupEncyclopediaViewProps> = ({
  heroMap,
  heroImageMap,
  itemMap,
}) => {
  const { lang, tx } = useI18n();
  const isEn = lang === 'en';

  const [subTab, setSubTab] = useState<'hero' | 'effects'>('hero');
  const [selectedHeroId, setSelectedHeroId] = useState<number>(85); // Solomon default
  const [heroSearch, setHeroSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | MatchupVerdict>('all');
  const [matchupSearch, setMatchupSearch] = useState('');

  // Status effect reverse-lookup filters
  const [selectedEffect, setSelectedEffect] = useState<HeroEffectType>('stun');
  const [deliveryFilter, setDeliveryFilter] = useState<EffectDelivery | 'all'>('all');
  const [interruptsOnly, setInterruptsOnly] = useState(false);

  const sortedHeroes = useMemo(() => {
    return [...BUILTIN_HEROES].sort((a, b) =>
      isEn ? a.en.localeCompare(b.en, 'en') : a.ja.localeCompare(b.ja, 'ja')
    );
  }, [isEn]);

  const filteredSelectorHeroes = useMemo(() => {
    const q = heroSearch.trim().toLowerCase();
    if (!q) return sortedHeroes;
    return sortedHeroes.filter(
      (h) => h.ja.toLowerCase().includes(q) || h.en.toLowerCase().includes(q)
    );
  }, [heroSearch, sortedHeroes]);

  const selectedHero = useMemo(
    () => BUILTIN_HEROES.find((h) => h.id === selectedHeroId) || BUILTIN_HEROES[0],
    [selectedHeroId]
  );

  const selectedProfile = useMemo(
    () => getHeroAbilityProfile(selectedHero.id),
    [selectedHero.id]
  );

  const selectedRole = useMemo(
    () => getHeroRoleProfile(selectedHero.id),
    [selectedHero.id]
  );

  const counterRecs = useMemo(
    () =>
      computeOverlayCounterRecommendations({
        selfHeroId: null,
        enemyHeroIds: [selectedHero.id],
        gameStage: 'all',
        itemMap,
        heroMap,
        lang,
        limit: 9,
      }),
    [selectedHero.id, itemMap, heroMap, lang]
  );

  const groupedCounters = useMemo(() => {
    const early = counterRecs.recommendations.filter((r) => r.cost <= 1600);
    const mid = counterRecs.recommendations.filter((r) => r.cost > 1600 && r.cost <= 3200);
    const late = counterRecs.recommendations.filter((r) => r.cost > 3200);
    return [
      { key: 'early', label: tx('序盤 (800〜1,600)', 'Early (800–1,600)'), items: early },
      { key: 'mid', label: tx('中盤 (3,200)', 'Mid (3,200)'), items: mid },
      { key: 'late', label: tx('終盤 (6,400)', 'Late (6,400)'), items: late },
    ];
  }, [counterRecs.recommendations, tx]);

  const allOtherIds = useMemo(
    () => BUILTIN_HEROES.filter((h) => h.id !== selectedHero.id).map((h) => h.id),
    [selectedHero.id]
  );

  const matchupSummary = useMemo(
    () =>
      computeHeroMatchups({
        selfHeroId: selectedHero.id,
        enemyHeroIds: allOtherIds,
        heroMap,
        lang,
      }),
    [selectedHero.id, allOtherIds, heroMap, lang]
  );

  const filteredMatchups = useMemo(() => {
    const q = matchupSearch.trim().toLowerCase();
    return matchupSummary.entries.filter((entry) => {
      if (verdictFilter !== 'all' && entry.verdict !== verdictFilter) return false;
      if (!q) return true;
      const b = BUILTIN_HEROES.find((h) => h.id === entry.enemyId);
      return (
        entry.enemyName.toLowerCase().includes(q) ||
        entry.reason.toLowerCase().includes(q) ||
        (b ? b.en.toLowerCase().includes(q) || b.ja.toLowerCase().includes(q) : false)
      );
    });
  }, [matchupSummary.entries, matchupSearch, verdictFilter]);

  const effectRows = useMemo(
    () =>
      getHeroesByEffect(selectedEffect, deliveryFilter, {
        interruptsOnly,
      }),
    [selectedEffect, deliveryFilter, interruptsOnly]
  );

  const rangeLabel = (r: 'melee' | 'short' | 'mid' | 'long') => {
    if (r === 'melee') return tx('近接', 'Melee');
    if (r === 'short') return tx('短射程', 'Short');
    if (r === 'mid') return tx('中射程', 'Mid');
    return tx('長射程', 'Long');
  };

  const mobilityLabel = (m: 'low' | 'mid' | 'high') => {
    if (m === 'low') return tx('低機動', 'Low Mob');
    if (m === 'mid') return tx('中機動', 'Mid Mob');
    return tx('高機動', 'High Mob');
  };

  const durabilityLabel = (d: 'squishy' | 'mid' | 'tanky') => {
    if (d === 'squishy') return tx('柔らかめ', 'Squishy');
    if (d === 'mid') return tx('標準耐久', 'Medium');
    return tx('高耐久', 'Tanky');
  };

  const heroDisplayName = (heroId: number) => {
    const b = BUILTIN_HEROES.find((h) => h.id === heroId);
    if (!b) return heroMap[heroId] || `#${heroId}`;
    return isEn ? b.en : b.ja;
  };

  const handleJumpToHero = (heroId: number) => {
    setSelectedHeroId(heroId);
    setSubTab('hero');
  };

  return (
    <div id="hero-matchup-encyclopedia" className="space-y-4">
      {/* Sub-tab Switcher */}
      <div className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-dl-amber shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {tx(
                '全44ヒーロー スキル効果・カウンター・対面相性データベース',
                '44-Hero Skills, Counters & Matchup Database'
              )}
            </h3>
          </div>
          <p className="text-[11px] text-slate-400">
            {tx(
              '各ヒーローの全4スキルと発動タイプ（対象指定・スキルショット・範囲・遅延・詠唱中断可否）をもとに、相性と対策アイテムを算出しています。',
              'Powered by verified 4-ability kits and delivery types (targeted, skillshot, AoE, delayed, channel interrupt) for all 44 heroes.'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:inline-flex items-stretch sm:items-center gap-1 p-1 rounded-lg bg-dl-bg border border-dl-border w-full sm:w-auto sm:shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('hero')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer text-center sm:whitespace-nowrap ${
              subTab === 'hero'
                ? 'bg-dl-amber text-black'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {tx('ヒーロー別 カウンター＆相性', 'By Hero: Counters & Matchups')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('effects')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer text-center sm:whitespace-nowrap ${
              subTab === 'effects'
                ? 'bg-dl-amber text-black'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {tx('デバフ・効果別 逆引き表', 'Status Effect Lookup')}
          </button>
        </div>
      </div>

      {subTab === 'hero' ? (
        <>
          {/* Hero Selector Bar */}
          <div className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-200">
                {tx('ヒーローを選択（44体）', 'Select a Hero (44)')}
              </span>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder={tx('キャラ名で検索...', 'Search hero...')}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-dl-bg border border-dl-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-dl-amber"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
              {filteredSelectorHeroes.map((h) => {
                const active = h.id === selectedHero.id;
                const label = isEn ? h.en : h.ja;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHeroId(h.id)}
                    title={label}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'border-dl-amber bg-dl-amber/20 text-dl-amberLight'
                        : 'border-dl-border bg-dl-card/70 text-slate-300 hover:text-white hover:border-slate-500'
                    }`}
                  >
                    <HeroIcon
                      heroId={h.id}
                      heroName={label}
                      heroImageMap={heroImageMap}
                      size="xs"
                    />
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Hero Skill & Effect Card */}
          {selectedProfile && (
            <div className="bg-dl-panel border border-dl-border rounded-xl p-3.5 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dl-border/70">
                <div className="flex items-center gap-3">
                  <HeroIcon
                    heroId={selectedHero.id}
                    heroName={heroDisplayName(selectedHero.id)}
                    heroImageMap={heroImageMap}
                    size="lg"
                  />
                  <div>
                    <div className="text-base sm:text-lg font-bold text-white">
                      {heroDisplayName(selectedHero.id)}
                    </div>
                    <div className="text-xs text-slate-400">
                      {isEn ? ROLE_SHORT_EN[selectedRole.role] : selectedRole.roleShortLabel}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-200">
                    {rangeLabel(selectedProfile.range)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-200">
                    {mobilityLabel(selectedProfile.mobility)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-200">
                    {durabilityLabel(selectedProfile.durability)}
                  </span>
                  {selectedProfile.flight && (
                    <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200">
                      {tx('飛行', 'Flight')}
                    </span>
                  )}
                  {selectedProfile.channeledUlt && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-rose-200">
                      {tx('詠唱ウルト', 'Channeled Ult')}
                    </span>
                  )}
                  {selectedProfile.execute && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
                      {tx('処刑あり', 'Execute')}
                    </span>
                  )}
                </div>
              </div>

              {/* 4 Abilities */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {selectedProfile.abilities.map((ab) => (
                  <div
                    key={ab.slot}
                    className="rounded-lg border border-dl-border/80 bg-dl-bg/70 p-2.5 space-y-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded bg-dl-amber/20 border border-dl-amber/50 text-dl-amberLight text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                        {ab.slot}
                      </span>
                      <span className="text-xs font-bold text-slate-100 truncate">
                        {isEn ? ab.nameEn : ab.nameJa}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {isEn ? ab.summaryEn : ab.summaryJa}
                    </p>
                  </div>
                ))}
              </div>

              {/* Status Effects Grouped by 4 Official Categories */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {EFFECT_CATEGORY_ORDER.map((cat) => {
                  const list = selectedProfile.effects.filter((e) => e.category === cat);
                  return (
                    <div
                      key={cat}
                      className="rounded-lg border border-dl-border/70 bg-dl-card/40 p-2.5 space-y-1.5"
                    >
                      <div className="text-[11px] font-bold text-slate-200">
                        {EFFECT_CATEGORY_LABELS[cat][lang]}
                      </div>
                      {list.length === 0 ? (
                        <div className="text-[10.5px] text-slate-500">
                          {tx('該当なし', 'None')}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {list.map((e, i) => (
                            <span
                              key={`${e.slot}-${e.effect}-${i}`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${categoryChipCls(
                                cat
                              )}`}
                            >
                              <span>{HERO_EFFECT_LABELS[e.effect][lang]}</span>
                              <span className="opacity-75 font-mono text-[9px]">
                                ({EFFECT_DELIVERY_LABELS[e.delivery][isEn ? 'shortEn' : 'shortJa']}
                                {e.upgradeOnly ? `${tx('・', ' · ')}${e.upgradeOnly}` : ''}
                                {e.conditional ? tx('・条件付き', ' · Cond') : ''}
                                {e.interruptsChannel === true ? tx('・中断可', ' · Int') : ''}
                                {e.interruptsChannel === false ? tx('・中断不可', ' · NoInt') : ''})
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Counter Items Against This Hero */}
          <div className="bg-dl-panel border border-dl-border rounded-xl p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-dl-amber shrink-0" />
              <h4 className="text-sm font-bold text-white">
                {tx(
                  `${heroDisplayName(selectedHero.id)} への対策アイテム（序盤・中盤・終盤）`,
                  `Recommended Counter Items vs ${heroDisplayName(selectedHero.id)}`
                )}
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {groupedCounters.map((group) => (
                <div
                  key={group.key}
                  className="rounded-lg border border-dl-border/80 bg-dl-bg/60 p-2.5 space-y-2"
                >
                  <div className="text-[11px] font-bold text-dl-amberLight font-mono">
                    {group.label}
                  </div>
                  {group.items.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      {tx('該当価格帯の必須対策なし', 'No priority counter in this tier')}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {group.items.map((item) => (
                        <div
                          key={item.enName}
                          className="rounded-md border border-dl-border/70 bg-dl-panel p-2 flex items-start gap-2"
                        >
                          <ItemIcon
                            itemMap={itemMap}
                            itemId={item.itemId}
                            name={item.name}
                            imageUrl={item.imageUrl}
                            size="md"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-100 truncate">
                                {item.name}
                              </span>
                              <span className="text-[10px] font-mono text-dl-amberLight shrink-0">
                                {item.cost.toLocaleString()}
                              </span>
                            </div>
                            <p className="text-[10.5px] text-slate-400 leading-snug">
                              {item.reason}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Full 43-Hero Matchup Table */}
          <div className="bg-dl-panel border border-dl-border rounded-xl p-3.5 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="w-4 h-4 text-dl-amber shrink-0" />
                <h4 className="text-sm font-bold text-white">
                  {tx(
                    `${heroDisplayName(selectedHero.id)} の全43対面相性一覧`,
                    `All 43 Matchups for ${heroDisplayName(selectedHero.id)}`
                  )}
                </h4>
                <div className="flex items-center gap-1 text-[10px] font-mono">
                  <span className="px-1.5 py-0.5 rounded bg-dl-danger/20 border border-dl-danger/50 text-rose-300 font-bold">
                    {tx('不利', 'Hard')} {matchupSummary.hardCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-dl-amber/15 border border-dl-amber/45 text-dl-amberLight font-bold">
                    {tx('互角', 'Even')} {matchupSummary.evenCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-dl-vitality/15 border border-dl-vitality/45 text-dl-vitality font-bold">
                    {tx('有利', 'Fav')} {matchupSummary.favoredCount}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-dl-bg border border-dl-border text-[11px] font-semibold">
                  {(
                    [
                      { k: 'all', ja: 'すべて', en: 'All' },
                      { k: 'hard', ja: '不利', en: 'Hard' },
                      { k: 'even', ja: '互角', en: 'Even' },
                      { k: 'favored', ja: '有利', en: 'Fav' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.k}
                      type="button"
                      onClick={() => setVerdictFilter(opt.k)}
                      className={`px-2 py-1 rounded cursor-pointer transition ${
                        verdictFilter === opt.k
                          ? 'bg-dl-amber text-black'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tx(opt.ja, opt.en)}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={matchupSearch}
                    onChange={(e) => setMatchupSearch(e.target.value)}
                    placeholder={tx('相手・理由で検索...', 'Filter opponent...')}
                    className="w-full pl-8 pr-2.5 py-1 rounded-lg bg-dl-bg border border-dl-border text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-dl-amber"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-dl-border text-[11px] text-slate-400">
                    <th className="py-2 px-2 font-semibold">{tx('対面ヒーロー', 'Opponent')}</th>
                    <th className="py-2 px-2 font-semibold w-20">{tx('相性', 'Verdict')}</th>
                    <th className="py-2 px-2 font-semibold">{tx('相手の主なスキル効果', 'Key Effects')}</th>
                    <th className="py-2 px-2 font-semibold">{tx('根拠（スキル相性）', 'Reason')}</th>
                    <th className="py-2 px-2 font-semibold w-40">{tx('推奨対策', 'Key Counter')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dl-border/50 text-xs">
                  {filteredMatchups.map((entry) => {
                    const vCls =
                      entry.verdict === 'hard'
                        ? 'bg-dl-danger/20 border-dl-danger/55 text-rose-300'
                        : entry.verdict === 'favored'
                          ? 'bg-dl-vitality/20 border-dl-vitality/55 text-dl-vitality'
                          : 'bg-dl-amber/20 border-dl-amber/55 text-dl-amberLight';
                    const vLabel =
                      entry.verdict === 'hard'
                        ? tx('不利', 'Hard')
                        : entry.verdict === 'favored'
                          ? tx('有利', 'Fav')
                          : tx('互角', 'Even');
                    return (
                      <tr
                        key={entry.enemyId}
                        onClick={() => handleJumpToHero(entry.enemyId)}
                        className="hover:bg-dl-card/60 transition cursor-pointer"
                      >
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <HeroIcon
                              heroId={entry.enemyId}
                              heroName={entry.enemyName}
                              heroImageMap={heroImageMap}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-100 whitespace-nowrap">
                                {entry.enemyName}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {entry.enemyRoleLabel}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded border text-[10.5px] font-bold ${vCls}`}
                          >
                            {vLabel}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex flex-wrap gap-1">
                            {entry.keyEffects.map((eff, idx) => (
                              <span
                                key={`${entry.enemyId}-${eff.label}-${idx}`}
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${categoryChipCls(
                                  eff.category
                                )}`}
                              >
                                {eff.label}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-[11px] text-slate-300 leading-snug">
                          {entry.reason}
                        </td>
                        <td className="py-2 px-2 text-[11px] text-dl-amberLight font-semibold whitespace-nowrap">
                          {entry.keyCounterName
                            ? `${entry.keyCounterName}${
                                entry.keyCounterCost ? ` (${entry.keyCounterCost.toLocaleString()})` : ''
                              }`
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Status Effect Reverse-Lookup Matrix */
        <div className="space-y-4">
          <div className="bg-dl-panel border border-dl-border rounded-xl p-3.5 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-dl-amber shrink-0" />
              <h4 className="text-sm font-bold text-white">
                {tx(
                  'デバフ・バフ・解除効果から全44ヒーローを逆引き',
                  'Filter All 44 Heroes by Status Effect & Delivery'
                )}
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {EFFECT_CATEGORY_ORDER.map((cat) => (
                <div
                  key={cat}
                  className="rounded-lg border border-dl-border/70 bg-dl-bg/60 p-2.5 space-y-2"
                >
                  <div className="text-[11px] font-bold text-slate-200">
                    {EFFECT_CATEGORY_LABELS[cat][lang]}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EFFECT_LIST_BY_CATEGORY[cat].map((effectKey) => {
                      const active = selectedEffect === effectKey;
                      return (
                        <button
                          key={effectKey}
                          type="button"
                          onClick={() => setSelectedEffect(effectKey)}
                          className={`px-2 py-1 rounded border text-[10.5px] font-semibold cursor-pointer transition ${categoryChipCls(
                            cat,
                            active
                          )}`}
                        >
                          {HERO_EFFECT_LABELS[effectKey][lang]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-dl-border/60">
              <span className="text-[11px] font-semibold text-slate-400">
                {tx('発動タイプ：', 'Delivery:')}
              </span>
              <div className="flex flex-wrap gap-1">
                {DELIVERY_OPTIONS.map((del) => (
                  <button
                    key={del}
                    type="button"
                    onClick={() => setDeliveryFilter(del)}
                    className={`px-2 py-1 rounded border text-[10.5px] font-semibold cursor-pointer transition ${
                      deliveryFilter === del
                        ? 'bg-dl-amber text-black border-dl-amber'
                        : 'bg-dl-card/60 text-slate-300 border-dl-border hover:text-white'
                    }`}
                  >
                    {del === 'all'
                      ? tx('すべて', 'All')
                      : EFFECT_DELIVERY_LABELS[del][lang]}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-200 ml-auto cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={interruptsOnly}
                  onChange={(e) => setInterruptsOnly(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>{tx('詠唱中断可のみ', 'Interrupts channel only')}</span>
              </label>
            </div>
          </div>

          <div className="bg-dl-panel border border-dl-border rounded-xl p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-white">
                {tx(
                  `「${HERO_EFFECT_LABELS[selectedEffect].ja}」を持つヒーロー`,
                  `Heroes with ${HERO_EFFECT_LABELS[selectedEffect].en}`
                )}
              </div>
              <span className="text-xs font-mono text-dl-amberLight">
                {tx(`${effectRows.length}体該当`, `${effectRows.length} heroes`)}
              </span>
            </div>

            {effectRows.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                {tx(
                  'この条件に一致するスキルは見つかりませんでした。フィルターを緩めて試してください。',
                  'No abilities match the selected filters.'
                )}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[560px]">
                  <thead>
                    <tr className="border-b border-dl-border text-[11px] text-slate-400">
                      <th className="py-2 px-2 font-semibold">{tx('ヒーロー', 'Hero')}</th>
                      <th className="py-2 px-2 font-semibold">{tx('スキル', 'Ability')}</th>
                      <th className="py-2 px-2 font-semibold">{tx('発動タイプ', 'Delivery')}</th>
                      <th className="py-2 px-2 font-semibold">{tx('条件 / 詠唱中断', 'Upgrade / Interrupt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dl-border/50 text-xs">
                    {effectRows.map((row) =>
                      row.matchingEffects.map((e, i) => (
                        <tr
                          key={`${row.heroId}-${e.slot}-${e.effect}-${i}`}
                          onClick={() => handleJumpToHero(row.heroId)}
                          className="hover:bg-dl-card/60 transition cursor-pointer"
                        >
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2">
                              <HeroIcon
                                heroId={row.heroId}
                                heroName={heroDisplayName(row.heroId)}
                                heroImageMap={heroImageMap}
                                size="sm"
                              />
                              <span className="font-bold text-slate-100 whitespace-nowrap">
                                {heroDisplayName(row.heroId)}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="inline-flex items-center gap-1.5">
                              <span className="w-4.5 h-4.5 rounded bg-dl-amber/20 border border-dl-amber/50 text-dl-amberLight text-[10px] font-mono font-bold flex items-center justify-center">
                                {e.slot}
                              </span>
                              <span className="text-slate-200 font-semibold">
                                {isEn ? e.skillEn : e.skillJa}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-[10.5px] font-semibold text-slate-200 whitespace-nowrap">
                              {EFFECT_DELIVERY_LABELS[e.delivery][lang]}
                            </span>
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                              {e.upgradeOnly ? (
                                <span className="px-1.5 py-0.5 rounded bg-dl-amber/15 border border-dl-amber/40 text-dl-amberLight font-mono font-bold">
                                  {tx(`${e.upgradeOnly}強化後`, `${e.upgradeOnly} Upgrade`)}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-slate-500/15 border border-slate-500/40 text-slate-300 font-semibold">
                                  {tx('初期から保有', 'Base Kit')}
                                </span>
                              )}
                              {e.conditional && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/45 text-amber-200 font-semibold">
                                  {tx('条件付き', 'Conditional')}
                                </span>
                              )}
                              {e.interruptsChannel === true && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/40 text-rose-200 font-semibold">
                                  {tx('詠唱中断可', 'Interrupts')}
                                </span>
                              )}
                              {e.interruptsChannel === false && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-700/40 border border-slate-600/50 text-slate-400 font-semibold">
                                  {tx('中断不可', 'No Interrupt')}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
