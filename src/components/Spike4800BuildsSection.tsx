import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Flame,
  Info,
  RotateCcw,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { ItemDictionaryEntry, ItemGuideEntry } from '../types/deadlock';
import {
  getSpike4800Data,
  type Spike4800Preset,
} from '../utils/itemGuide';
import { useI18n } from '../i18n';
import { ItemIcon } from './DeadlockIcons';

interface Spike4800BuildsSectionProps {
  items: ItemGuideEntry[];
  itemMap: Record<string, ItemDictionaryEntry>;
  onSelectItem: (item: ItemGuideEntry) => void;
}

type SimulatorSlot = 'weapon' | 'vitality' | 'spirit';
type PresetFilter = 'ALL' | 'weapon' | 'vitality' | 'spirit' | 'hybrid';

const SLOT_STYLE: Record<
  SimulatorSlot,
  {
    label: string;
    jaLabel: string;
    badge: string;
    activeBtn: string;
    borderTop: string;
    barBg: string;
    text: string;
  }
> = {
  weapon: {
    label: 'Weapon',
    jaLabel: '武器',
    badge: 'bg-dl-weapon/15 text-dl-weapon border-dl-weapon/45',
    activeBtn: 'bg-dl-weapon/25 text-dl-weapon border-dl-weapon font-bold',
    borderTop: 'border-t-dl-weapon',
    barBg: 'bg-dl-weapon',
    text: 'text-dl-weapon',
  },
  vitality: {
    label: 'Vitality',
    jaLabel: 'バイタリティ',
    badge: 'bg-dl-vitality/15 text-dl-vitality border-dl-vitality/45',
    activeBtn: 'bg-dl-vitality/25 text-dl-vitality border-dl-vitality font-bold',
    borderTop: 'border-t-dl-vitality',
    barBg: 'bg-dl-vitality',
    text: 'text-dl-vitality',
  },
  spirit: {
    label: 'Spirit',
    jaLabel: 'スピリット',
    badge: 'bg-dl-spirit/15 text-dl-spirit border-dl-spirit/45',
    activeBtn: 'bg-dl-spirit/25 text-dl-spirit border-dl-spirit font-bold',
    borderTop: 'border-t-dl-spirit',
    barBg: 'bg-dl-spirit',
    text: 'text-dl-spirit',
  },
};

const PRESET_FILTERS: { key: PresetFilter; label: string; enLabel: string }[] = [
  { key: 'ALL', label: 'すべて', enLabel: 'All' },
  { key: 'weapon', label: '武器 4.8k', enLabel: 'Weapon 4.8k' },
  { key: 'vitality', label: 'バイタリティ 4.8k', enLabel: 'Vitality 4.8k' },
  { key: 'spirit', label: 'スピリット 4.8k', enLabel: 'Spirit 4.8k' },
  { key: 'hybrid', label: '9.6k ハイブリッド', enLabel: '9.6k Hybrid' },
];

export const Spike4800BuildsSection: React.FC<Spike4800BuildsSectionProps> = ({
  items,
  itemMap,
  onSelectItem,
}) => {
  const { lang, isEn, tx } = useI18n();
  const [presetFilter, setPresetFilter] = useState<PresetFilter>('ALL');
  const [simSlot, setSimSlot] = useState<SimulatorSlot>('weapon');
  const [simTierFilter, setSimTierFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const simulatorRef = useRef<HTMLDivElement | null>(null);

  const { categoryBonuses, presets } = useMemo(() => getSpike4800Data(lang), [lang]);

  const itemsByEnName = useMemo(() => {
    const map = new Map<string, ItemGuideEntry>();
    for (const it of items) {
      if (it.tier >= 5) continue;
      if (it.enName) {
        map.set(it.enName.trim().toLowerCase(), it);
      }
    }
    return map;
  }, [items]);

  const itemsById = useMemo(() => {
    const map = new Map<number, ItemGuideEntry>();
    for (const it of items) {
      map.set(it.id, it);
    }
    return map;
  }, [items]);

  const simPool = useMemo(() => {
    return items
      .filter(
        (it) =>
          it.slot === simSlot &&
          it.tier >= 1 &&
          it.tier <= 3 &&
          (simTierFilter === 'ALL' || it.tier === simTierFilter)
      )
      .sort((a, b) => {
        if (a.tier !== b.tier) return a.tier - b.tier;
        if (a.cost !== b.cost) return a.cost - b.cost;
        return isEn
          ? (a.enName || a.jaName).localeCompare(b.enName || b.jaName, 'en')
          : a.jaName.localeCompare(b.jaName, 'ja');
      });
  }, [items, simSlot, simTierFilter, isEn]);

  const selectedItems = useMemo(() => {
    return selectedIds
      .map((id) => itemsById.get(id))
      .filter((x): x is ItemGuideEntry => Boolean(x));
  }, [selectedIds, itemsById]);

  const upgradeOverlaps = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    const pairs: { base: ItemGuideEntry; upgraded: ItemGuideEntry }[] = [];
    for (const upper of selectedItems) {
      for (const comp of upper.componentItems) {
        if (selectedSet.has(comp.id)) {
          const baseItem = itemsById.get(comp.id);
          if (baseItem) {
            pairs.push({ base: baseItem, upgraded: upper });
          }
        }
      }
    }
    return pairs;
  }, [selectedIds, selectedItems, itemsById]);

  const rawSelectedSouls = useMemo(
    () => selectedItems.reduce((sum, it) => sum + it.cost, 0),
    [selectedItems]
  );

  // Deduplicate upgraded base cost so users see the true investment if they upgraded one into another
  const effectiveSelectedSouls = useMemo(() => {
    if (upgradeOverlaps.length === 0) return rawSelectedSouls;
    const deductedIds = new Set<number>();
    let deducted = 0;
    for (const pair of upgradeOverlaps) {
      if (!deductedIds.has(pair.base.id)) {
        deductedIds.add(pair.base.id);
        deducted += pair.base.cost;
      }
    }
    return Math.max(0, rawSelectedSouls - deducted);
  }, [rawSelectedSouls, upgradeOverlaps]);

  const progressPct = Math.min(100, Math.round((effectiveSelectedSouls / 4800) * 100));
  const spikeReached = effectiveSelectedSouls >= 4800;
  const remainingSouls = Math.max(0, 4800 - effectiveSelectedSouls);

  const filteredPresets = useMemo(() => {
    if (presetFilter === 'ALL') return presets;
    return presets.filter((p) => p.category === presetFilter);
  }, [presetFilter, presets]);

  const handleChangeSimSlot = (slot: SimulatorSlot) => {
    setSimSlot(slot);
    setSelectedIds([]);
  };

  const handleToggleItem = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleLoadPresetIntoSimulator = (preset: Spike4800Preset) => {
    if (preset.category === 'hybrid') return;
    const resolvedIds: number[] = [];
    for (const ref of preset.items) {
      const found = itemsByEnName.get(ref.enName.trim().toLowerCase());
      if (found) resolvedIds.push(found.id);
    }
    setSimSlot(preset.category);
    setSimTierFilter('ALL');
    setSelectedIds(resolvedIds);
    simulatorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const simStyle = SLOT_STYLE[simSlot];
  const getItemLabel = (it: ItemGuideEntry) => (isEn ? it.enName || it.jaName : it.jaName);
  const getIconName = (it: ItemGuideEntry) => (isEn ? it.enName || it.displayName : it.displayName);

  return (
    <div id="spike-4800-section" className="space-y-6">
      {/* 1. Overview & Category 4.8k Spike Mechanics */}
      <div className="rounded-xl bg-dl-card/85 border border-dl-border p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-3 border-b border-dl-border/70">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Flame className="w-4 h-4 text-dl-amber shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                {tx(
                  '4.8k パワースパイク（投資閾値ボーナス）とは？',
                  'What Is the 4.8k Power Spike (Investment Bonus)?'
                )}
              </h3>
              <span className="px-2 py-0.5 rounded bg-dl-amber/15 border border-dl-amber/40 text-[10px] font-mono text-dl-amber font-bold">
                1,600+3,200 / 800×2+3,200 / 800×2+1,600×2
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isEn ? (
                <>
                  In Deadlock, reaching{' '}
                  <strong className="text-dl-amber font-mono">4,800 Souls</strong> in any item category (Weapon / Vitality / Spirit) unlocks a substantial category stat spike on top of the items themselves. Planning the fastest 4.8k combination before rushing Tier 4 (6,400) often decides early-to-mid-game skirmishes.
                </>
              ) : (
                <>
                  Deadlockは各カテゴリ（武器 / バイタリティ / スピリット）の累計購入ソウルが{' '}
                  <strong className="text-dl-amber font-mono">4,800 Souls</strong>{' '}
                  に到達すると、アイテム単体の性能とは別にカテゴリの基礎ステータスボーナスが一段階跳ね上がります。
                  T4（6,400）へ急ぐ前に「どの組み合わせで最短4.8kを踏むか」が序〜中盤の勝敗を分けます。
                </>
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {categoryBonuses.map((bonus) => {
            const st = SLOT_STYLE[bonus.slot];
            return (
              <div
                key={bonus.slot}
                className={`rounded-lg bg-dl-panel border border-dl-border border-t-2 ${st.borderTop} p-3.5 space-y-1.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${st.text}`}>{bonus.title}</span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${st.badge}`}>
                    {st.label}
                  </span>
                </div>
                <div className="text-xs font-bold text-white">{bonus.bonusHeadline}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{bonus.description}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-lg bg-dl-amber/10 border border-dl-amber/35 p-3 flex items-start gap-2.5 text-xs text-slate-200">
          <Info className="w-4 h-4 text-dl-amber shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <div>
              {isEn ? (
                <>
                  <strong className="text-dl-amber">Watch Out for Upgrade Overlaps:</strong>{' '}
                  Upgrading <span className="font-mono text-white">Mystic Burst (800)</span> into{' '}
                  <span className="font-mono text-white">Tankbuster (3,200)</span> leaves 1 item worth{' '}
                  <strong className="text-white">3,200 Souls</strong> total—NOT 4,000. Combine separate non-upgrading 800/1,600 items to hit an exact 4,800.
                </>
              ) : (
                <>
                  <strong className="text-dl-amber">落とし穴に注意（強化元の重複）：</strong>
                  たとえば <span className="font-mono text-white">Mystic Burst (800)</span> を{' '}
                  <span className="font-mono text-white">Tankbuster (3,200)</span> にアップグレードすると、
                  スロット上は1枠・合計投資額は <strong className="text-white">3,200 ソウル止まり</strong> になります（800+3,200=4,000にはなりません）。
                  4.8kを綺麗に踏むには「強化関係にない別枠の800/1,600装備」を組み合わせるのが鉄則です。
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Interactive 4.8k Simulator */}
      <div
        ref={simulatorRef}
        id="spike-4800-simulator"
        className="below-header rounded-xl bg-dl-card/90 border border-dl-border p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-dl-border/70">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-dl-amber shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                {tx('4.8k 組み合わせシミュレーター', '4.8k Build Combination Simulator')}
              </h3>
              <p className="text-[11px] text-slate-400">
                {tx(
                  '同じカテゴリからT1(800)・T2(1,600)・T3(3,200)を選んで、無駄なく4,800ソウルに届くかテストできます。',
                  'Pick T1 (800), T2 (1,600), and T3 (3,200) items from a category to verify you hit 4,800 Souls cleanly.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="sim-4800-clear"
            onClick={() => setSelectedIds([])}
            disabled={selectedIds.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-dl-panel border border-dl-border text-xs text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-40 transition cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{tx('選択をクリア', 'Clear Selection')}</span>
          </button>
        </div>

        {/* Category + Tier Filter Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label={tx('シミュレーターカテゴリ', 'Simulator category')}
          >
            {(['weapon', 'vitality', 'spirit'] as SimulatorSlot[]).map((slot) => {
              const st = SLOT_STYLE[slot];
              const active = simSlot === slot;
              return (
                <button
                  key={slot}
                  id={`sim-slot-${slot}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleChangeSimSlot(slot)}
                  className={`px-3 py-1.5 rounded-lg border text-xs transition cursor-pointer ${
                    active
                      ? st.activeBtn
                      : 'bg-dl-panel border-dl-border text-slate-300 hover:text-white'
                  }`}
                >
                  {isEn ? st.label : `${st.jaLabel} (${st.label})`}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: 'ALL', label: tx('全Tier (T1〜T3)', 'All Tiers (T1–T3)') },
                { key: 1, label: 'T1 (800)' },
                { key: 2, label: 'T2 (1,600)' },
                { key: 3, label: 'T3 (3,200)' },
              ] as const
            ).map((t) => (
              <button
                key={String(t.key)}
                type="button"
                onClick={() => setSimTierFilter(t.key)}
                className={`px-2.5 py-1 rounded-md border text-[11px] transition cursor-pointer ${
                  simTierFilter === t.key
                    ? 'bg-dl-amber/20 text-dl-amber border-dl-amber/60 font-semibold'
                    : 'bg-dl-panel border-dl-border text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Progress Bar & Selected Summary */}
        <div className="rounded-lg bg-dl-panel border border-dl-border p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold ${simStyle.text}`}>
                {isEn ? simStyle.label : simStyle.jaLabel} {tx('投資合計:', 'Invested:')}
              </span>
              <span
                id="sim-4800-total"
                className="text-base font-mono font-bold text-white tabular-nums"
              >
                {effectiveSelectedSouls.toLocaleString()} / 4,800 Souls
              </span>
            </div>

            {spikeReached ? (
              <span
                id="sim-4800-status"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-dl-vitality/20 border border-dl-vitality/50 text-xs font-bold text-dl-vitality"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {tx('★ 4.8kスパイク到達！', '★ 4.8k Spike Reached!')}
                  {effectiveSelectedSouls > 4800
                    ? tx(
                        ` (+${(effectiveSelectedSouls - 4800).toLocaleString()} 超過)`,
                        ` (+${(effectiveSelectedSouls - 4800).toLocaleString()} over)`
                      )
                    : tx(' (ぴったり 4,800)', ' (Exact 4,800)')}
                </span>
              </span>
            ) : (
              <span
                id="sim-4800-status"
                className="text-xs font-mono text-slate-300 tabular-nums"
              >
                {isEn ? (
                  <>
                    <strong className="text-dl-amber">{remainingSouls.toLocaleString()}</strong> Souls needed for 4.8k
                  </>
                ) : (
                  <>
                    4.8kまであと <strong className="text-dl-amber">{remainingSouls.toLocaleString()}</strong> Souls
                  </>
                )}
              </span>
            )}
          </div>

          <div className="h-2.5 w-full rounded-full bg-dl-bg border border-dl-border overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                spikeReached ? 'bg-dl-vitality' : simStyle.barBg
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Selected Chips */}
          {selectedItems.length === 0 ? (
            <div className="text-[11px] text-slate-400">
              {tx(
                '下のアイテムリストをクリックして追加するか、下の「おすすめ組み合わせ」から「シミュレーターに読込」を押してください。',
                'Click items below to add them, or click "Load in Simulator" on any recommended build card.'
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {selectedItems.map((it) => {
                const label = getItemLabel(it);
                return (
                  <div
                    key={`sel-${it.id}`}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-lg bg-dl-card border border-dl-border text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectItem(it)}
                      className="inline-flex items-center gap-1.5 hover:text-dl-amber transition cursor-pointer"
                      title={tx('クリックで詳細解説を開く', 'Click to view item details')}
                    >
                      <ItemIcon
                        itemMap={itemMap}
                        itemId={it.id}
                        name={getIconName(it)}
                        imageUrl={it.imageUrl}
                        slot={it.slot}
                        size="sm"
                      />
                      <span className="font-semibold text-white">{label}</span>
                      <span className="text-[10px] font-mono text-dl-amber">
                        ({it.cost.toLocaleString()})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleItem(it.id)}
                      aria-label={tx(`${label}を外す`, `Remove ${label}`)}
                      className="ml-0.5 p-0.5 rounded text-slate-400 hover:text-dl-danger cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Upgrade Overlap Warning */}
          {upgradeOverlaps.length > 0 && (
            <div
              id="sim-4800-overlap-warning"
              className="rounded-lg bg-dl-danger/10 border border-dl-danger/45 p-2.5 flex items-start gap-2 text-xs text-slate-200"
            >
              <AlertTriangle className="w-4 h-4 text-dl-danger shrink-0 mt-0.5" />
              <div className="space-y-1 leading-relaxed">
                <div className="font-bold text-dl-danger">
                  {tx(
                    '強化元の重複注意（実質投資額が減ります）',
                    'Upgrade Component Overlap Detected (Lower Net Investment)'
                  )}
                </div>
                {upgradeOverlaps.map((pair) => {
                  const baseLabel = getItemLabel(pair.base);
                  const upgLabel = getItemLabel(pair.upgraded);
                  return (
                    <div key={`${pair.base.id}-${pair.upgraded.id}`}>
                      {isEn ? (
                        <>
                          <strong className="text-white">{baseLabel}</strong> ({pair.base.cost.toLocaleString()}) upgrades into{' '}
                          <strong className="text-white">{upgLabel}</strong> ({pair.upgraded.cost.toLocaleString()}). Because the base cost is absorbed, net category investment is{' '}
                          <strong className="font-mono text-dl-amber">
                            {effectiveSelectedSouls.toLocaleString()} Souls
                          </strong>
                          .
                        </>
                      ) : (
                        <>
                          <strong className="text-white">{baseLabel}</strong> (
                          {pair.base.cost.toLocaleString()}) は{' '}
                          <strong className="text-white">{upgLabel}</strong> (
                          {pair.upgraded.cost.toLocaleString()}) の強化元素材です。
                          アップグレードした場合は重複分が差し引かれ、実質の投資額は{' '}
                          <strong className="font-mono text-dl-amber">
                            {effectiveSelectedSouls.toLocaleString()} Souls
                          </strong>{' '}
                          になります。
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Item Picker Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
          {simPool.map((it) => {
            const isSelected = selectedIds.includes(it.id);
            return (
              <button
                key={`pick-${it.id}`}
                id={`sim-pick-${it.id}`}
                type="button"
                onClick={() => handleToggleItem(it.id)}
                className={`flex items-center gap-2 p-2 rounded-lg border text-left transition cursor-pointer min-w-0 ${
                  isSelected
                    ? 'bg-dl-amber/15 border-dl-amber text-white'
                    : 'bg-dl-panel/80 border-dl-border hover:border-slate-500 text-slate-200'
                }`}
              >
                <ItemIcon
                  itemMap={itemMap}
                  itemId={it.id}
                  name={getIconName(it)}
                  imageUrl={it.imageUrl}
                  slot={it.slot}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold truncate">{getItemLabel(it)}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    T{it.tier} · {it.cost.toLocaleString()}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Curated 4.8k & 9.6k Preset Combinations */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-dl-amber shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {tx(
                `目的別 4.8k / 9.6k おすすめ組み合わせビルド (${filteredPresets.length}パターン)`,
                `Recommended 4.8k / 9.6k Spike Builds (${filteredPresets.length} Presets)`
              )}
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_FILTERS.map((f) => (
              <button
                key={f.key}
                id={`preset-4800-filter-${f.key}`}
                type="button"
                onClick={() => setPresetFilter(f.key)}
                className={`px-2.5 py-1 rounded-lg border text-xs transition cursor-pointer ${
                  presetFilter === f.key
                    ? 'bg-dl-amber text-black border-dl-amber font-bold'
                    : 'bg-dl-card border-dl-border text-slate-300 hover:text-white'
                }`}
              >
                {isEn ? f.enLabel : f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPresets.map((preset) => {
            const slotStyle = preset.category === 'hybrid' ? null : SLOT_STYLE[preset.category];
            const badgeClass = slotStyle
              ? slotStyle.badge
              : 'bg-dl-amber/15 text-dl-amber border-dl-amber/45';
            const badgeText = slotStyle
              ? `${isEn ? slotStyle.label : slotStyle.jaLabel} 4.8k`
              : tx('9.6k 2色スパイク', '9.6k Dual Spike');
            const borderTop = slotStyle
              ? slotStyle.borderTop
              : 'border-t-dl-amber';

            return (
              <article
                key={preset.id}
                id={`preset-4800-card-${preset.id}`}
                className={`min-w-0 rounded-xl bg-dl-card/90 border border-dl-border border-t-2 ${borderTop} p-4 space-y-3 flex flex-col justify-between`}
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeClass}`}>
                          {badgeText}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-[10px] font-mono text-slate-300">
                          {preset.patternLabel}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-white leading-snug">
                        {preset.title}
                      </h4>
                      <div className="text-[11px] text-slate-400">
                        {tx('適正ヒーロー:', 'Best For:')}{' '}
                        <span className="text-slate-200">{preset.targetHeroes}</span>
                      </div>
                    </div>

                    {slotStyle && (
                      <button
                        type="button"
                        onClick={() => handleLoadPresetIntoSimulator(preset)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-dl-panel hover:bg-dl-bg border border-dl-amber/40 hover:border-dl-amber text-[11px] font-semibold text-dl-amber transition cursor-pointer shrink-0"
                      >
                        <ArrowDownToLine className="w-3 h-3" />
                        <span>{tx('シミュレーターに読込', 'Load in Simulator')}</span>
                      </button>
                    )}
                  </div>

                  {/* Summary */}
                  <p className="text-xs text-slate-300 leading-relaxed">{preset.summary}</p>

                  {/* Items List */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {preset.items.map((ref, idx) => {
                      const resolved = itemsByEnName.get(ref.enName.trim().toLowerCase());
                      const st = SLOT_STYLE[ref.slot];
                      const itemTitle = isEn
                        ? resolved?.enName || ref.enName
                        : resolved
                          ? resolved.jaName
                          : ref.enName;
                      const subLine = isEn
                        ? ref.note || st.label
                        : `${ref.enName}${ref.note ? ` · ${ref.note}` : ''}`;

                      return (
                        <button
                          key={`${preset.id}-${ref.enName}-${idx}`}
                          type="button"
                          onClick={() => {
                            if (resolved) onSelectItem(resolved);
                          }}
                          disabled={!resolved}
                          className={`flex items-center gap-2.5 p-2 rounded-lg bg-dl-panel/90 border border-dl-border hover:border-dl-amber text-left transition min-w-0 ${
                            resolved ? 'cursor-pointer' : 'opacity-75 cursor-default'
                          }`}
                        >
                          <ItemIcon
                            itemMap={itemMap}
                            itemId={resolved?.id}
                            name={resolved ? getIconName(resolved) : ref.enName}
                            imageUrl={resolved?.imageUrl}
                            slot={ref.slot}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold text-white truncate">
                                {itemTitle}
                              </span>
                              <span className={`text-[10px] font-mono font-bold shrink-0 ${st.text}`}>
                                {ref.cost.toLocaleString()}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 truncate">
                              {subLine}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Caution note if applicable */}
                {preset.caution && (
                  <div className="rounded-lg bg-dl-amber/10 border border-dl-amber/30 px-3 py-2 text-[11px] text-slate-200 leading-relaxed flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-dl-amber shrink-0 mt-0.5" />
                    <span>{preset.caution}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
