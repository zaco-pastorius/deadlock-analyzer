import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Gift,
  GripVertical,
  Lock,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import type { BuildItem, ItemDictionaryEntry, MatchRecord } from '../types/deadlock';
import {
  BROKER_TIER_UNLOCK_MIN,
  getBrokerImageUrl,
  lookupBrokerHolidayItem,
  type BrokerTier,
} from '../data/brokerHolidayItems';
import {
  computeSlotLoadout,
  MAX_FLEX_SLOTS,
  moveSlotItem,
  type SlotCell,
} from '../utils/objectives';
import { formatSecondsMMSS } from '../utils/deadlockLogic';
import { getItemQuickTooltipInfo } from '../utils/itemGuide';
import { ItemIcon, ObjectiveIcon } from './DeadlockIcons';
import { useI18n } from '../i18n';

interface SlotLoadoutPanelProps {
  match: MatchRecord;
  itemMap?: Record<string, ItemDictionaryEntry> | null;
  onUpdateMatch?: (matchId: string, patch: Partial<MatchRecord>) => void;
  compact?: boolean;
}

function getSlotCategoryStyle(slot?: string): {
  border: string;
  bg: string;
  dot: string;
  text: string;
} {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') {
    return {
      border: 'border-dl-weapon/45',
      bg: 'bg-dl-weapon/10',
      dot: 'bg-dl-weapon',
      text: 'text-dl-weapon',
    };
  }
  if (s === 'vitality' || s === 'mods_armor') {
    return {
      border: 'border-dl-vitality/45',
      bg: 'bg-dl-vitality/10',
      dot: 'bg-dl-vitality',
      text: 'text-dl-vitality',
    };
  }
  if (s === 'spirit' || s === 'mods_tech') {
    return {
      border: 'border-dl-spirit/45',
      bg: 'bg-dl-spirit/10',
      dot: 'bg-dl-spirit',
      text: 'text-dl-spirit',
    };
  }
  return {
    border: 'border-dl-amber/35',
    bg: 'bg-dl-panel',
    dot: 'bg-dl-amber',
    text: 'text-dl-amberLight',
  };
}

function parseMinutesToSec(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (trimmed.includes(':')) {
    const [mStr, sStr] = trimmed.split(':');
    const m = Number(mStr);
    const s = Number(sStr);
    if (Number.isFinite(m) && Number.isFinite(s) && m >= 0 && s >= 0 && s < 60) {
      return Math.round(m * 60 + s);
    }
    return null;
  }
  const mins = Number(trimmed);
  if (!Number.isFinite(mins) || mins <= 0) return null;
  return Math.round(mins * 60);
}

function formatMinDisplay(sec?: number | null): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '';
  return formatSecondsMMSS(sec);
}

export const SlotLoadoutPanel: React.FC<SlotLoadoutPanelProps> = ({
  match,
  itemMap,
  onUpdateMatch,
  compact = false,
}) => {
  const { lang, tx, isEn, formatItemName, formatPurposeTag, formatSlotLabel } = useI18n();
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(null);
  const [inspectedSlotIdx, setInspectedSlotIdx] = useState<number | null>(null);
  const [inspectedBrokerItem, setInspectedBrokerItem] = useState<BuildItem | null>(null);
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [showObjectives, setShowObjectives] = useState(false);
  // On the overview tab the objective controls stay folded until asked for
  const detailsVisible = !compact || showObjectives;
  const [showObjEditor, setShowObjEditor] = useState(false);

  useEffect(() => {
    setInspectedSlotIdx(null);
    setInspectedBrokerItem(null);
    setSelectedSlotIdx(null);
  }, [match.id]);

  useEffect(() => {
    if (inspectedSlotIdx === null && !inspectedBrokerItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedSlotIdx(null);
        setInspectedBrokerItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedSlotIdx, inspectedBrokerItem]);

  const loadout = computeSlotLoadout(match);
  const baseCells = loadout.cells.slice(0, 9);
  const flexCells = loadout.cells.slice(9, 12);
  const totalCapacity = 9 + loadout.flexSlots;
  const walkerTimes = Array.isArray(match.walkerDestroyTimesS) ? match.walkerDestroyTimesS : [];
  const inspectedCell =
    inspectedSlotIdx !== null ? loadout.cells.find((c) => c.index === inspectedSlotIdx) || null : null;

  const canEdit = Boolean(onUpdateMatch);

  const handleSelectWalkerCount = (count: number) => {
    if (!onUpdateMatch) return;
    const clamped = Math.max(0, Math.min(MAX_FLEX_SLOTS, count));
    const trimmedTimes = walkerTimes.slice(0, clamped);
    onUpdateMatch(match.id, {
      walkerKills: clamped,
      walkerDestroyTimesS: trimmedTimes,
      objectiveSource: 'manual',
    });
    setSelectedSlotIdx(null);
    setInspectedSlotIdx(null);
  };

  const handleUpdateWalkerTime = (idx: number, raw: string) => {
    if (!onUpdateMatch) return;
    const sec = parseMinutesToSec(raw);
    const next = [...walkerTimes];
    while (next.length <= idx) next.push(0);
    next[idx] = sec ?? 0;
    const cleaned = next.filter((t) => t > 0).sort((a, b) => a - b);
    onUpdateMatch(match.id, {
      walkerDestroyTimesS: cleaned,
      objectiveSource: 'manual',
    });
  };

  const handleSlotAction = (cell: SlotCell) => {
    if (cell.locked) return;
    if (selectedSlotIdx !== null && canEdit) {
      if (selectedSlotIdx === cell.index) {
        setSelectedSlotIdx(null);
        return;
      }
      const nextLayout = moveSlotItem(match, selectedSlotIdx, cell.index);
      if (nextLayout && onUpdateMatch) {
        onUpdateMatch(match.id, { slotLayout: nextLayout });
      }
      setSelectedSlotIdx(null);
      setInspectedSlotIdx(null);
      return;
    }
    if (!cell.item) return;
    setInspectedSlotIdx((prev) => (prev === cell.index ? null : cell.index));
  };

  const handleDropOnCell = (targetIdx: number) => {
    setDragOverIdx(null);
    if (dragFromIdx === null || dragFromIdx === targetIdx || !onUpdateMatch) {
      setDragFromIdx(null);
      return;
    }
    const nextLayout = moveSlotItem(match, dragFromIdx, targetIdx);
    if (nextLayout) {
      onUpdateMatch(match.id, { slotLayout: nextLayout });
    }
    setDragFromIdx(null);
    setSelectedSlotIdx(null);
    setInspectedSlotIdx(null);
  };

  const handleResetLayout = () => {
    if (!onUpdateMatch) return;
    onUpdateMatch(match.id, { slotLayout: undefined });
    setSelectedSlotIdx(null);
    setInspectedSlotIdx(null);
  };

  const renderSlotCard = (cell: SlotCell) => {
    const isFlex = cell.zone === 'flex';
    const isSelected = selectedSlotIdx === cell.index;
    const isDragTarget = dragOverIdx === cell.index && !cell.locked;
    const item: BuildItem | null = cell.item;
    const cat = getSlotCategoryStyle(item?.slot);

    if (cell.locked) {
      return (
        <div
          key={`slot-${cell.index}`}
          data-slot-index={cell.index}
          data-slot-state="locked"
          className="rounded-lg border border-dashed border-dl-border/80 bg-dl-bg/70 px-2 py-2 flex flex-col items-center justify-center text-center min-h-[66px] sm:min-h-[74px] select-none"
        >
          <Lock className="w-3.5 h-3.5 text-slate-500 mb-1" />
          <span className="text-[11px] font-mono font-bold text-slate-400">
            Flex {cell.flexNo}
          </span>
          <span className="text-[11px] text-slate-500 leading-tight mt-0.5">
            {tx(`敵Walker ${cell.flexNo}本目で解放`, `Unlock at Walker #${cell.flexNo}`)}
          </span>
        </div>
      );
    }

    const baseClasses = item
      ? `${cat.border} ${cat.bg} hover:brightness-110`
      : isFlex
        ? 'border-dl-vitality/45 bg-dl-vitality/5 border-dashed'
        : 'border-dl-border/70 bg-dl-panel/60 border-dashed';

    const highlightClasses = isSelected
      ? 'ring-2 ring-dl-amber border-dl-amber shadow-md'
      : isDragTarget
        ? 'ring-2 ring-dl-spirit border-dl-spirit bg-dl-spirit/15'
        : '';

    return (
      <div
        key={`slot-${cell.index}`}
        data-slot-index={cell.index}
        data-slot-zone={cell.zone}
        data-slot-state={item ? 'filled' : 'empty'}
        draggable={canEdit && Boolean(item)}
        onDragStart={() => {
          if (canEdit && item) setDragFromIdx(cell.index);
        }}
        onDragOver={(e) => {
          if (canEdit && !cell.locked) {
            e.preventDefault();
            setDragOverIdx(cell.index);
          }
        }}
        onDragLeave={() => {
          if (dragOverIdx === cell.index) setDragOverIdx(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          handleDropOnCell(cell.index);
        }}
        onDragEnd={() => {
          setDragFromIdx(null);
          setDragOverIdx(null);
        }}
        onClick={() => handleSlotAction(cell)}
        role={canEdit || item ? 'button' : undefined}
        tabIndex={canEdit || item ? 0 : undefined}
        onKeyDown={(e) => {
          if ((canEdit || item) && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleSlotAction(cell);
          }
        }}
        title={
          item
            ? `${formatItemName(item)}${item.cost ? ` (${item.cost.toLocaleString()})` : ''}${
                typeof item.buyTimeS === 'number' ? ` · ${formatSecondsMMSS(item.buyTimeS)}` : ''
              }`
            : tx('空きスロット（移動先としてクリック可能）', 'Empty slot (click or drop to move item here)')
        }
        className={`relative rounded-lg border px-2 py-1.5 min-h-[66px] sm:min-h-[74px] flex flex-col justify-between transition ${baseClasses} ${highlightClasses} ${
          canEdit || item ? 'cursor-pointer' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
          <span
            className={`font-bold ${
              isFlex ? 'text-dl-vitality' : 'text-slate-400'
            }`}
          >
            {isFlex ? `FLEX ${cell.flexNo}` : `#${cell.index + 1}`}
          </span>
          <div className="flex items-center gap-1 min-w-0">
            {isFlex && cell.unlockTimeS !== null && (
              <span className="text-[11px] text-dl-vitality/90 truncate">
                {formatSecondsMMSS(cell.unlockTimeS)}
              </span>
            )}
            {item && typeof item.buyTimeS === 'number' && !isFlex && (
              <span className="text-slate-400">{formatSecondsMMSS(item.buyTimeS)}</span>
            )}
            {canEdit && item && (
              <GripVertical className="w-3 h-3 text-slate-500 shrink-0 hidden sm:inline" />
            )}
          </div>
        </div>

        {item ? (
          <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
            <ItemIcon
              itemMap={itemMap}
              itemId={item.id}
              name={item.name}
              slot={item.slot}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] sm:text-[12px] font-semibold text-white leading-tight truncate">
                {formatItemName(item)}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                {item.cost ? <span>{item.cost.toLocaleString()}</span> : null}
                {isFlex && typeof item.buyTimeS === 'number' && (
                  <span>· {formatSecondsMMSS(item.buyTimeS)}</span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[11px] text-slate-500 font-mono">
            {isFlex
              ? tx('解放済・未装備', 'Open (Empty)')
              : tx('空き枠', 'Empty')}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      id="slot-loadout-panel"
      className={`rounded-xl bg-dl-card border border-dl-border ${
        compact ? 'p-3 space-y-2.5' : 'p-3.5 sm:p-4 space-y-3'
      }`}
    >
      {/* Header + Capacity Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dl-border/70">
        <div className="flex items-center gap-2 min-w-0">
          <ObjectiveIcon objectiveId="walker" name="Walker" size="sm" />
          <div className="min-w-0">
            <h4 className="text-read sm:text-sm font-bold text-white leading-tight flex items-center gap-1.5 flex-wrap">
              <span>{tx('装備スロット状況（基本9枠 ＋ Flex3枠）', 'Item Slot Loadout (9 Base + 3 Flex)')}</span>
              {loadout.inferred && (
                <span className="px-1.5 py-0.5 rounded bg-dl-panel border border-dl-border text-[11px] font-normal text-slate-400">
                  {tx('装備数から推定', 'Inferred from items')}
                </span>
              )}
            </h4>
            {detailsVisible && (
              <p className="text-[11px] text-slate-400">
                {tx(
                  '敵Walker破壊でFlex枠が解放。アイテムをタップで正式名・簡易効果を表示（ドラッグまたは詳細から移動可能）。',
                  'Enemy Walker kills unlock Flex slots. Tap an item for full name & quick summary (drag or use Move to swap slots).'
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {compact && (
            <button
              id="btn-toggle-loadout-objectives"
              type="button"
              aria-expanded={showObjectives}
              onClick={() => setShowObjectives((v) => !v)}
              className="px-2 py-0.5 rounded border border-dl-border text-[12px] text-slate-300 hover:text-white hover:border-slate-500 transition inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
            >
              <span>{tx('オブジェクト・編集', 'Objectives & Edit')}</span>
              {showObjectives ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
          <span className="px-2 py-0.5 rounded bg-dl-panel border border-dl-amber/40 text-[12px] font-mono font-bold text-dl-amber tabular-nums">
            {loadout.activeCount} / {totalCapacity} {tx('枠', 'slots')}
          </span>
          {canEdit && match.slotLayout && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="px-2 py-0.5 rounded bg-dl-panel border border-dl-border text-[11px] text-slate-300 hover:text-white hover:border-slate-500 transition inline-flex items-center gap-1 cursor-pointer"
              title={tx('スロット配置を初期順に戻す', 'Reset slot order')}
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">{tx('配置リセット', 'Reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Enemy Walker Count Selector (0-3) + Objective Stats Strip */}
      <div className={`${detailsVisible ? 'flex' : 'hidden'} flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-dl-panel/75 border border-dl-border/70 rounded-lg p-2.5`}>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <Unlock className="w-3 h-3 text-dl-amber" />
            <span>{tx('破壊した敵Walker数（Flex解放数）', 'Enemy Walkers Destroyed (Flex Unlocked)')}</span>
          </div>
          <div className="grid grid-cols-4 gap-1" role="group" aria-label={tx('敵Walker破壊数', 'Enemy Walkers destroyed')}>
            {[0, 1, 2, 3].map((cnt) => {
              const active = loadout.flexSlots === cnt;
              return (
                <button
                  key={cnt}
                  id={`diag-walker-btn-${cnt}`}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => handleSelectWalkerCount(cnt)}
                  className={`px-2 py-1 rounded-md border text-[12px] font-mono font-bold transition cursor-pointer whitespace-nowrap disabled:cursor-default ${
                    active
                      ? 'bg-dl-amber text-black border-dl-amber'
                      : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {tx(`${cnt}本`, `${cnt}W`)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Objective KPI Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
          <span className="px-2 py-1 rounded bg-dl-card border border-dl-border text-slate-200 inline-flex items-center gap-1">
            <Shield className="w-3 h-3 text-dl-spirit" />
            {tx('Guardian', 'Guardian')}:{' '}
            <strong className="text-white">
              {typeof match.guardianKills === 'number' ? `${match.guardianKills}/3` : '—'}
            </strong>
          </span>
          <span className="px-2 py-1 rounded bg-dl-card border border-dl-border text-slate-200 inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-dl-vitality" />
            {tx('Midボス', 'Mid Boss')}:{' '}
            <strong className="text-dl-vitality">
              {typeof match.midBossTokens === 'number' ? `${match.midBossTokens}${tx('回', 'x')}` : '—'}
            </strong>
          </span>
          <span className="px-2 py-1 rounded bg-dl-card border border-dl-border text-slate-200 inline-flex items-center gap-1">
            <Crown className="w-3 h-3 text-dl-amber" />
            {tx('Patron最終', 'Patron P2')}:{' '}
            <strong className="text-dl-amber">
              {typeof match.patronFinalFormTimeS === 'number' && match.patronFinalFormTimeS > 0
                ? formatSecondsMMSS(match.patronFinalFormTimeS)
                : '—'}
            </strong>
          </span>
          {canEdit && (
            <button
              id="btn-toggle-obj-editor"
              type="button"
              onClick={() => setShowObjEditor((v) => !v)}
              className={`px-2 py-1 rounded border text-[11px] font-sans font-semibold transition inline-flex items-center gap-1 cursor-pointer ${
                showObjEditor
                  ? 'bg-dl-spirit/20 border-dl-spirit text-dl-spirit'
                  : 'bg-dl-card border-dl-border text-slate-300 hover:border-dl-spirit hover:text-dl-spirit'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{tx('詳細編集', 'Edit Obj')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Objective Detail Editor (Walker timestamps + Guardian/MidBoss/Patron) */}
      {detailsVisible && showObjEditor && canEdit && (
        <div
          id="obj-detail-editor"
          className="rounded-lg bg-dl-panel border border-dl-spirit/35 p-3 space-y-2.5 text-[12px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-dl-spirit flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {tx('オブジェクト詳細タイムライン・スタッツ編集', 'Edit Objective Timeline & Stats')}
            </span>
            <span className="text-[11px] text-slate-400">
              {tx('分 または mm:ss で入力', 'Enter minutes or mm:ss')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[0, 1, 2].map((wIdx) => {
              const enabled = wIdx < loadout.flexSlots;
              return (
                <label key={`wtime-${wIdx}`} className="block space-y-1">
                  <span className={`text-[11px] ${enabled ? 'text-slate-300' : 'text-slate-500'}`}>
                    {tx(`Walker ${wIdx + 1}本目 破壊時間`, `Walker #${wIdx + 1} Destroy Time`)}
                  </span>
                  <input
                    type="text"
                    disabled={!enabled}
                    defaultValue={formatMinDisplay(walkerTimes[wIdx])}
                    key={`${match.id}-w-${wIdx}-${walkerTimes[wIdx] ?? ''}`}
                    placeholder={enabled ? '14:30' : '—'}
                    onBlur={(e) => handleUpdateWalkerTime(wIdx, e.target.value)}
                    className="w-full rounded bg-dl-card border border-dl-border px-2 py-1 text-read font-mono text-white placeholder-slate-500 disabled:opacity-40 focus:outline-none focus:border-dl-amber"
                  />
                </label>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-300">{tx('敵Guardian破壊', 'Enemy Guardians')}</span>
              <select
                value={typeof match.guardianKills === 'number' ? match.guardianKills : 0}
                onChange={(e) =>
                  onUpdateMatch?.(match.id, {
                    guardianKills: Number(e.target.value),
                    objectiveSource: 'manual',
                  })
                }
                className="w-full rounded bg-dl-card border border-dl-border px-2 py-1 text-read font-mono text-white focus:outline-none focus:border-dl-amber"
              >
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {tx(`${n}本`, `${n}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-slate-300">{tx('Midボス獲得数', 'Mid Boss Claims')}</span>
              <input
                type="number"
                min={0}
                max={10}
                value={typeof match.midBossTokens === 'number' ? match.midBossTokens : 0}
                onChange={(e) =>
                  onUpdateMatch?.(match.id, {
                    midBossTokens: Math.max(0, Math.min(10, Number(e.target.value) || 0)),
                    objectiveSource: 'manual',
                  })
                }
                className="w-full rounded bg-dl-card border border-dl-border px-2 py-1 text-read font-mono text-white focus:outline-none focus:border-dl-amber"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-slate-300">{tx('Patron最終形態', 'Patron Final Time')}</span>
              <input
                type="text"
                defaultValue={formatMinDisplay(match.patronFinalFormTimeS)}
                key={`${match.id}-patron-${match.patronFinalFormTimeS ?? ''}`}
                placeholder="28:00"
                onBlur={(e) =>
                  onUpdateMatch?.(match.id, {
                    patronFinalFormTimeS: parseMinutesToSec(e.target.value),
                    objectiveSource: 'manual',
                  })
                }
                className="w-full rounded bg-dl-card border border-dl-border px-2 py-1 text-read font-mono text-white placeholder-slate-500 focus:outline-none focus:border-dl-amber"
              />
            </label>
          </div>
        </div>
      )}

      {/* Move Hint Banner when a slot is selected */}
      {selectedSlotIdx !== null && (
        <div className="rounded-md bg-dl-amber/15 border border-dl-amber/40 px-2.5 py-1.5 text-[12px] text-dl-amberLight flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
            {tx(
              `スロット ${selectedSlotIdx < 9 ? `#${selectedSlotIdx + 1}` : `FLEX ${selectedSlotIdx - 8}`} を選択中 — 移動先のスロットをクリックして入れ替え`,
              `Selected slot ${selectedSlotIdx < 9 ? `#${selectedSlotIdx + 1}` : `FLEX ${selectedSlotIdx - 8}`} — click another unlocked slot to swap`
            )}
          </span>
          <button
            type="button"
            onClick={() => setSelectedSlotIdx(null)}
            className="text-[11px] underline cursor-pointer shrink-0"
          >
            {tx('キャンセル', 'Cancel')}
          </button>
        </div>
      )}

      {/* 9 Base Slots (3x3 Grid) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>{tx('基本スロット (9枠 · 初期解放)', 'BASE SLOTS (9 · Always Open)')}</span>
          <span>
            {9 - loadout.emptyBase} / 9 {tx('装備中', 'filled')}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {baseCells.map((cell) => renderSlotCard(cell))}
        </div>
      </div>

      {/* 3 Flex Slots (1x3 Grid) */}
      <div className="space-y-1.5 pt-2 border-t border-dl-border/70">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-dl-vitality font-bold flex items-center gap-1">
            <Unlock className="w-3 h-3" />
            {tx('FLEXスロット (敵Walker破壊で最大3枠)', 'FLEX SLOTS (Up to 3 via Enemy Walkers)')}
          </span>
          <span className="text-dl-amber font-bold tabular-nums">
            {tx(
              `${loadout.filledFlex}装備 / ${loadout.flexSlots}解放`,
              `${loadout.filledFlex} filled / ${loadout.flexSlots} open`
            )}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {flexCells.map((cell) => renderSlotCard(cell))}
        </div>
      </div>

      {/* Holiday Broker Slots (0 Souls / Up to 4, shown only when match has Broker items) */}
      {loadout.brokerItems.length > 0 && (
        <div
          id="broker-slots-section"
          className="space-y-1.5 pt-2 border-t border-emerald-500/30"
        >
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono">
            <span className="text-emerald-300 font-bold flex items-center gap-1">
              <Gift className="w-3 h-3 text-rose-300" />
              {tx(
                'ブローカー専用枠 (ホリデー / 0ソウル)',
                'BROKER SLOTS (Holiday / 0 Souls)'
              )}
            </span>
            <span className="text-emerald-300/90 font-bold tabular-nums">
              {loadout.brokerItems.length} / 4 {tx('装備中', 'filled')}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            {loadout.brokerItems.map((it, idx) => {
              const meta = lookupBrokerHolidayItem({
                id: it.id,
                className: it.className,
                name: it.name,
                enName: it.enName,
              });
              const cat = getSlotCategoryStyle(it.slot || meta?.slot);
              const label = isEn
                ? meta?.enName || it.enName || it.name
                : meta?.jaName || formatItemName(it.name);
              const tierNum = (meta?.tier || it.tier || 1) as BrokerTier;
              const unlockMin =
                tierNum >= 1 && tierNum <= 4 ? BROKER_TIER_UNLOCK_MIN[tierNum] : '';
              return (
                <button
                  key={`broker-${it.id ?? it.name}-${idx}`}
                  type="button"
                  onClick={() => {
                    setInspectedSlotIdx(null);
                    setInspectedBrokerItem(it);
                  }}
                  className={`rounded-lg border border-emerald-500/35 bg-gradient-to-br from-emerald-500/10 via-dl-panel to-rose-500/10 hover:brightness-110 px-2 py-2 flex items-center gap-2 text-left transition cursor-pointer min-w-0`}
                >
                  <ItemIcon
                    itemMap={itemMap}
                    itemId={it.id}
                    name={label}
                    imageUrl={meta ? getBrokerImageUrl(meta) : undefined}
                    slot={it.slot || meta?.slot}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-bold text-white leading-tight truncate">
                      {label}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5 text-[11px] font-mono">
                      <span className={cat.text}>T{tierNum}</span>
                      {unlockMin && <span className="text-slate-400">{unlockMin}</span>}
                      <span className="text-emerald-300 font-semibold">0</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Actionable Flex Feedback */}
      {loadout.emptyFlexUnlocked > 0 && loadout.activeCount > 0 && (
        <div className="rounded-md bg-dl-amber/10 border border-dl-amber/30 px-2.5 py-1.5 text-[12px] text-amber-200 leading-snug">
          {isEn
            ? `Flex Slot Alert: ${loadout.emptyFlexUnlocked} unlocked Flex slot(s) remain unused (${loadout.filledFlex}/${loadout.flexSlots} filled). Spend surplus souls on counter or power-spike items.`
            : `Flex枠の余剰検知：解放済みFlexスロットが ${loadout.emptyFlexUnlocked}枠 空いたままです（${loadout.filledFlex}/${loadout.flexSlots}使用）。余剰ソウルでカウンター装備や中盤スパイク枠を埋めましょう。`}
        </div>
      )}
      {loadout.overflow.length > 0 && (
        <div className="rounded-md bg-dl-danger/10 border border-dl-danger/35 px-2.5 py-1.5 text-[12px] text-rose-200 leading-snug">
          {isEn
            ? `${loadout.overflow.length} equipped item(s) exceed the current ${totalCapacity}-slot cap (${loadout.flexSlots} Walkers). Increase the Walker count above if more Flex slots were unlocked.`
            : `装備アイテムのうち ${loadout.overflow.length}個 が現在の解放上限（${totalCapacity}枠・Walker ${loadout.flexSlots}本）を超過しています。実際に破壊した敵Walker本数を選択してください。`}
        </div>
      )}

      {/* Item Detail Modal / Popover on Tap */}
      {((inspectedCell && inspectedCell.item) || inspectedBrokerItem) && (() => {
        const isBrokerModal = Boolean(inspectedBrokerItem);
        const it = (inspectedBrokerItem || inspectedCell!.item!) as BuildItem;
        const brokerMeta = isBrokerModal
          ? lookupBrokerHolidayItem({
              id: it.id,
              className: it.className,
              name: it.name,
              enName: it.enName,
            })
          : null;
        const cat = getSlotCategoryStyle(it.slot || brokerMeta?.slot);
        const info = getItemQuickTooltipInfo({
          name: it.name,
          enName: it.enName || brokerMeta?.enName,
          slot: it.slot || brokerMeta?.slot,
          tier: it.tier || brokerMeta?.tier,
          cost: isBrokerModal ? 0 : it.cost,
          isActive: it.isActive ?? brokerMeta?.isActive,
          lang,
        });
        const resolvedTier =
          brokerMeta?.tier ??
          (typeof it.tier === 'number' && it.tier >= 1
            ? it.tier
            : it.cost
              ? it.cost <= 800
                ? 1
                : it.cost <= 1600
                  ? 2
                  : it.cost <= 3200
                    ? 3
                    : 4
              : null);
        const slotPositionLabel = isBrokerModal
          ? tx('🎁 ホリデー・ブローカー専用枠', '🎁 Holiday Broker Slot')
          : inspectedCell!.zone === 'flex'
            ? tx(`Flexスロット #${inspectedCell!.flexNo}`, `Flex Slot #${inspectedCell!.flexNo}`)
            : tx(`基本スロット #${inspectedCell!.index + 1}`, `Base Slot #${inspectedCell!.index + 1}`);
        const primaryTitle = isEn ? info.enName : info.jaName;
        const secondaryTitle = isEn ? (info.jaName !== info.enName ? info.jaName : '') : info.enName !== info.jaName ? info.enName : '';
        const closeModal = () => {
          setInspectedSlotIdx(null);
          setInspectedBrokerItem(null);
        };

        return (
          <div
            id="slot-item-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={primaryTitle}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-[2px]"
            onClick={closeModal}
          >
            <div
              className="w-full max-w-md rounded-xl bg-dl-panel border border-dl-border shadow-2xl p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ItemIcon
                    itemMap={itemMap}
                    itemId={it.id}
                    name={it.name}
                    imageUrl={brokerMeta ? getBrokerImageUrl(brokerMeta) : undefined}
                    slot={it.slot || brokerMeta?.slot}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h5 className="text-sm sm:text-base font-bold text-white leading-snug break-words">
                      {primaryTitle}
                    </h5>
                    {secondaryTitle && (
                      <p className="text-[12px] text-slate-400 break-words">
                        {secondaryTitle}
                      </p>
                    )}
                    <p
                      className={`text-[11px] font-mono mt-0.5 ${
                        isBrokerModal ? 'text-emerald-300' : 'text-dl-amberLight'
                      }`}
                    >
                      {slotPositionLabel}
                    </p>
                  </div>
                </div>
                <button
                  id="btn-close-slot-detail"
                  type="button"
                  aria-label={tx('閉じる', 'Close')}
                  onClick={closeModal}
                  className="p-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
                {(it.slot || brokerMeta?.slot) && (
                  <span className={`px-2 py-0.5 rounded border font-semibold ${cat.border} ${cat.bg} ${cat.text}`}>
                    {formatSlotLabel(it.slot || brokerMeta?.slot || '')}
                  </span>
                )}
                {resolvedTier !== null && (
                  <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-200 font-semibold">
                    Tier {resolvedTier}
                  </span>
                )}
                {isBrokerModal ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-bold">
                    {tx('🎁 0ソウル (ブローカー枠)', '🎁 0 Souls (Broker)')}
                  </span>
                ) : (
                  typeof it.cost === 'number' &&
                  it.cost > 0 && (
                    <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-amber/35 text-dl-amber font-bold">
                      {it.cost.toLocaleString()} {tx('ソウル', 'Souls')}
                    </span>
                  )
                )}
                {(it.isActive || info.tags.includes('アクティブ')) && (
                  <span className="px-2 py-0.5 rounded bg-dl-spirit/15 border border-dl-spirit/35 text-dl-spirit font-semibold">
                    Active
                  </span>
                )}
                {typeof it.buyTimeS === 'number' && (
                  <span className="px-2 py-0.5 rounded bg-dl-card border border-dl-border text-slate-300 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {formatSecondsMMSS(it.buyTimeS)}
                  </span>
                )}
              </div>

              {info.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {info.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-full bg-dl-card/90 border border-dl-border text-[11px] text-slate-200"
                    >
                      {formatPurposeTag(tag)}
                    </span>
                  ))}
                </div>
              )}

              <div className="rounded-lg bg-dl-card/75 border border-dl-border/80 p-3 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">
                  {tx('簡易効果・用途', 'Quick Summary')}
                </div>
                <p className="text-read text-slate-200 leading-relaxed">{info.summary}</p>
                <p className="text-[11px] text-slate-400 font-mono">
                  {tx('取得目安:', 'Typical timing:')} {info.buyTiming}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {canEdit && !isBrokerModal && inspectedCell && (
                  <button
                    id="btn-slot-start-move"
                    type="button"
                    onClick={() => {
                      setSelectedSlotIdx(inspectedCell.index);
                      closeModal();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-dl-amber text-black text-read font-bold hover:bg-dl-amberLight transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{tx('別スロットへ移動', 'Move to another slot')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-3 py-1.5 rounded-lg bg-dl-card border border-dl-border text-read font-semibold text-slate-200 hover:text-white transition cursor-pointer"
                >
                  {tx('閉じる', 'Close')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
