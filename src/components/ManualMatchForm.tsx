import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Crown,
  GripVertical,
  Lock,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { BUILTIN_HEROES } from '../data/heroes';
import type { BuildItem, ItemDictionaryEntry, MatchRecord, MatchResult } from '../types/deadlock';
import { formatSecondsMMSS, parseDurationInput } from '../utils/deadlockLogic';
import {
  computeSlotLoadout,
  MAX_FLEX_SLOTS,
  moveSlotItem,
  type SlotCell,
} from '../utils/objectives';
import { ItemIcon, ObjectiveIcon } from './DeadlockIcons';
import { useI18n } from '../i18n';

interface ManualMatchFormProps {
  heroMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  onAddManualMatch: (match: MatchRecord) => void;
}

interface CatalogItemOption {
  key: string;
  id?: number;
  name: string;
  enName?: string;
  slot: string;
  tier?: number;
  cost: number;
  isActive?: boolean;
}

const FALLBACK_CATALOG_ITEMS: CatalogItemOption[] = [
  { key: 'fb-monster-rounds', name: 'モンスターラウンド (Monster Rounds)', enName: 'Monster Rounds', slot: 'weapon', tier: 1, cost: 800 },
  { key: 'fb-extended-mag', name: '基礎拡張マガジン (Extended Magazine)', enName: 'Extended Magazine', slot: 'weapon', tier: 1, cost: 800 },
  { key: 'fb-healing-rite', name: 'ヒーリングライト (Healing Rite)', enName: 'Healing Rite', slot: 'vitality', tier: 1, cost: 800, isActive: true },
  { key: 'fb-extra-stamina', name: 'エクストラスタミナ (Extra Stamina)', enName: 'Extra Stamina', slot: 'vitality', tier: 1, cost: 800 },
  { key: 'fb-mystic-burst', name: 'ミスティックバースト (Mystic Burst)', enName: 'Mystic Burst', slot: 'spirit', tier: 1, cost: 800 },
  { key: 'fb-kinetic-dash', name: 'キネティックダッシュ (Kinetic Dash)', enName: 'Kinetic Dash', slot: 'weapon', tier: 2, cost: 1600 },
  { key: 'fb-healbane', name: 'ヒールベイン (Healbane)', enName: 'Healbane', slot: 'vitality', tier: 2, cost: 1600 },
  { key: 'fb-slowing-hex', name: 'スロウヘックス (Slowing Hex)', enName: 'Slowing Hex', slot: 'spirit', tier: 2, cost: 1600, isActive: true },
  { key: 'fb-warp-stone', name: 'ワープストーン (Warp Stone)', enName: 'Warp Stone', slot: 'weapon', tier: 3, cost: 3200, isActive: true },
  { key: 'fb-fortitude', name: 'フォルティチュード (Fortitude)', enName: 'Fortitude', slot: 'vitality', tier: 3, cost: 3200 },
  { key: 'fb-rescue-beam', name: 'レスキュービーム (Rescue Beam)', enName: 'Rescue Beam', slot: 'vitality', tier: 3, cost: 3200, isActive: true },
  { key: 'fb-veil-walker', name: 'ベールウォーカー (Veil Walker)', enName: 'Veil Walker', slot: 'vitality', tier: 3, cost: 3200 },
  { key: 'fb-ricochet', name: 'リコシェ (Ricochet)', enName: 'Ricochet', slot: 'weapon', tier: 4, cost: 6400 },
  { key: 'fb-unstoppable', name: 'アンストッパブル (Unstoppable)', enName: 'Unstoppable', slot: 'vitality', tier: 4, cost: 6400, isActive: true },
  { key: 'fb-boundless-spirit', name: 'バウンドレススピリット (Boundless Spirit)', enName: 'Boundless Spirit', slot: 'spirit', tier: 4, cost: 6400 },
  { key: 'fb-refresher', name: 'リフレッシャー (Refresher)', enName: 'Refresher', slot: 'spirit', tier: 4, cost: 6400, isActive: true },
];

interface DraftItemRow {
  uid: string;
  id?: number;
  name: string;
  enName?: string;
  slot: string;
  tier?: number;
  cost: number;
  isActive?: boolean;
  buyMinText: string;
  sold: boolean;
  sellMinText: string;
}

function parseMinuteInputToSec(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.includes(':')) {
    const [mStr, secStr] = s.split(':');
    const m = Number(mStr);
    const sec = Number(secStr);
    if (Number.isFinite(m) && Number.isFinite(sec) && m >= 0 && sec >= 0 && sec < 60) {
      return Math.round(m * 60 + sec);
    }
    return null;
  }
  const mins = Number(s);
  if (!Number.isFinite(mins) || mins < 0) return null;
  return Math.round(mins * 60);
}

function getSlotBadgeColor(slot: string): string {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') return 'border-dl-weapon/45 bg-dl-weapon/10 text-dl-weapon';
  if (s === 'vitality' || s === 'mods_armor') return 'border-dl-vitality/45 bg-dl-vitality/10 text-dl-vitality';
  if (s === 'spirit' || s === 'mods_tech') return 'border-dl-spirit/45 bg-dl-spirit/10 text-dl-spirit';
  return 'border-dl-border bg-dl-panel text-dl-amberLight';
}

export const ManualMatchForm: React.FC<ManualMatchFormProps> = ({
  heroMap,
  itemMap,
  onAddManualMatch,
}) => {
  const { tx, isEn, formatHeroName, formatItemName, formatSlotLabel } = useI18n();

  // Build hero options combining heroMap and BUILTIN_HEROES
  const heroOptions = useMemo(() => {
    const byId = new Map<number, string>();
    for (const h of BUILTIN_HEROES) {
      byId.set(h.id, `${h.ja} (${h.en})`);
    }
    for (const [idStr, name] of Object.entries(heroMap || {})) {
      const id = Number(idStr);
      if (Number.isFinite(id) && id > 0 && name) {
        byId.set(id, name);
      }
    }
    return Array.from(byId.entries())
      .map(([id, name]) => ({ id, name, label: formatHeroName(name) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [heroMap, formatHeroName]);

  // Build item catalog from itemMap (upgrade shop items) + fallback
  const itemCatalog = useMemo<CatalogItemOption[]>(() => {
    const entries = Object.entries(itemMap || {});
    if (entries.length === 0) return FALLBACK_CATALOG_ITEMS;
    const seen = new Set<string>();
    const list: CatalogItemOption[] = [];
    for (const [idKey, entry] of entries) {
      if (!entry || !entry.isUpgrade || !entry.name) continue;
      const dedupe = `${entry.name}|${entry.cost}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const idNum = Number(idKey);
      list.push({
        key: idKey,
        id: Number.isFinite(idNum) && idNum > 0 ? idNum : undefined,
        name: entry.name,
        enName: entry.enName,
        slot: entry.slot || '',
        tier: entry.tier,
        cost: entry.cost || 0,
        isActive: entry.isActive,
      });
    }
    return list.length > 0
      ? list.sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))
      : FALLBACK_CATALOG_ITEMS;
  }, [itemMap]);

  // Form core fields
  const [heroId, setHeroId] = useState<number>(25);
  const [result, setResult] = useState<MatchResult>('Win');
  const [durationText, setDurationText] = useState<string>('32:00');
  const [kills, setKills] = useState<string>('8');
  const [deaths, setDeaths] = useState<string>('4');
  const [assists, setAssists] = useState<string>('9');
  const [souls, setSouls] = useState<string>('36000');
  const [lastHits, setLastHits] = useState<string>('150');
  const [denies, setDenies] = useState<string>('10');
  const [playerDamage, setPlayerDamage] = useState<string>('28000');
  const [objectiveDamage, setObjectiveDamage] = useState<string>('6500');
  const [healing, setHealing] = useState<string>('8000');
  const [memo, setMemo] = useState<string>('');

  // Objectives & Walker Timeline
  const [walkerKills, setWalkerKills] = useState<number>(2);
  const [walkerMinInputs, setWalkerMinInputs] = useState<[string, string, string]>(['14', '21', '']);
  const [guardianKills, setGuardianKills] = useState<number>(3);
  const [midBossTokens, setMidBossTokens] = useState<string>('1');
  const [patronFinalMin, setPatronFinalMin] = useState<string>('');

  // Item Timeline & Slot Placement
  const [itemQuery, setItemQuery] = useState<string>('');
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<CatalogItemOption | null>(null);
  const [draftSlot, setDraftSlot] = useState<string>('weapon');
  const [draftCost, setDraftCost] = useState<string>('1600');
  const [draftBuyMin, setDraftBuyMin] = useState<string>('8');
  const [draftSold, setDraftSold] = useState<boolean>(false);
  const [draftSellMin, setDraftSellMin] = useState<string>('');
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [draftItems, setDraftItems] = useState<DraftItemRow[]>([]);
  const [slotLayout, setSlotLayout] = useState<(string | null)[] | undefined>(undefined);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(null);
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const suggestions = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    if (!q) return itemCatalog.slice(0, 8);
    return itemCatalog
      .filter((it) => {
        const ja = it.name.toLowerCase();
        const en = (it.enName || '').toLowerCase();
        return ja.includes(q) || en.includes(q);
      })
      .slice(0, 10);
  }, [itemQuery, itemCatalog]);

  const convertedBuildItems = useMemo<BuildItem[]>(() => {
    return draftItems.map((row) => ({
      id: row.id,
      name: row.name,
      enName: row.enName,
      slot: row.slot,
      tier: row.tier,
      cost: row.cost,
      isActive: row.isActive,
      buyTimeS: parseMinuteInputToSec(row.buyMinText),
      soldTimeS: row.sold ? parseMinuteInputToSec(row.sellMinText) : null,
      sold: row.sold,
      upgraded: false,
    }));
  }, [draftItems]);

  const previewMatchForSlots = useMemo<MatchRecord>(() => {
    const walkerTimes = walkerMinInputs
      .slice(0, walkerKills)
      .map(parseMinuteInputToSec)
      .filter((t): t is number => typeof t === 'number' && t > 0)
      .sort((a, b) => a - b);
    return {
      id: 'manual-preview',
      matchId: null,
      orderIndex: 0,
      timestamp: 0,
      heroId,
      hero: '',
      result,
      durationSec: 1800,
      duration: 30,
      kills: 0,
      deaths: 0,
      assists: 0,
      souls: 0,
      lastHits: 0,
      denies: 0,
      playerDamage: 0,
      objectiveDamage: 0,
      healing: 0,
      items: convertedBuildItems,
      walkerKills,
      walkerDestroyTimesS: walkerTimes,
      slotLayout,
      memo: '',
      date: '',
    };
  }, [convertedBuildItems, heroId, result, slotLayout, walkerKills, walkerMinInputs]);

  const previewLoadout = useMemo(
    () => computeSlotLoadout(previewMatchForSlots),
    [previewMatchForSlots]
  );

  const handlePickSuggestion = (opt: CatalogItemOption, addImmediately = false) => {
    if (addImmediately) {
      const uid = `it-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setDraftItems((prev) => [
        ...prev,
        {
          uid,
          id: opt.id,
          name: opt.name,
          enName: opt.enName,
          slot: opt.slot,
          tier: opt.tier,
          cost: opt.cost,
          isActive: opt.isActive,
          buyMinText: draftBuyMin || '10',
          sold: false,
          sellMinText: '',
        },
      ]);
      setItemQuery('');
      setSelectedCatalogItem(null);
      setShowSuggestions(false);
      return;
    }
    setSelectedCatalogItem(opt);
    setItemQuery(isEn && opt.enName ? opt.enName : opt.name);
    setDraftSlot(opt.slot || 'weapon');
    setDraftCost(String(opt.cost || 1600));
    setShowSuggestions(false);
  };

  const handleAddDraftItem = () => {
    const rawName = itemQuery.trim();
    if (!rawName && !selectedCatalogItem) return;
    const chosen = selectedCatalogItem;
    const uid = `it-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDraftItems((prev) => [
      ...prev,
      {
        uid,
        id: chosen?.id,
        name: chosen ? chosen.name : rawName,
        enName: chosen?.enName,
        slot: chosen?.slot || draftSlot,
        tier: chosen?.tier,
        cost: chosen ? chosen.cost : Math.max(0, Number(draftCost) || 0),
        isActive: chosen?.isActive,
        buyMinText: draftBuyMin.trim(),
        sold: draftSold,
        sellMinText: draftSold ? draftSellMin.trim() : '',
      },
    ]);
    setItemQuery('');
    setSelectedCatalogItem(null);
    setDraftSold(false);
    setDraftSellMin('');
    setShowSuggestions(false);
  };

  const handleUpdateDraftItem = (uid: string, patch: Partial<DraftItemRow>) => {
    setDraftItems((prev) => prev.map((it) => (it.uid === uid ? { ...it, ...patch } : it)));
  };

  const handleRemoveDraftItem = (uid: string) => {
    setDraftItems((prev) => prev.filter((it) => it.uid !== uid));
    setSlotLayout(undefined);
    setSelectedSlotIdx(null);
  };

  const handleSlotTap = (cell: SlotCell) => {
    if (cell.locked) return;
    if (selectedSlotIdx === null) {
      if (!cell.item) return;
      setSelectedSlotIdx(cell.index);
      return;
    }
    if (selectedSlotIdx === cell.index) {
      setSelectedSlotIdx(null);
      return;
    }
    const next = moveSlotItem(previewMatchForSlots, selectedSlotIdx, cell.index);
    if (next) setSlotLayout(next);
    setSelectedSlotIdx(null);
  };

  const handleSlotDrop = (targetIdx: number) => {
    setDragOverIdx(null);
    if (dragFromIdx === null || dragFromIdx === targetIdx) {
      setDragFromIdx(null);
      return;
    }
    const next = moveSlotItem(previewMatchForSlots, dragFromIdx, targetIdx);
    if (next) setSlotLayout(next);
    setDragFromIdx(null);
    setSelectedSlotIdx(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedDur = parseDurationInput(durationText);
    const durationSec = parsedDur.valid && parsedDur.durationSec >= 60 ? parsedDur.durationSec : 1800;
    const heroOpt = heroOptions.find((h) => h.id === heroId);
    const heroName = heroOpt?.name || 'ウォーデン (Warden)';

    const walkerTimes = walkerMinInputs
      .slice(0, walkerKills)
      .map(parseMinuteInputToSec)
      .filter((t): t is number => typeof t === 'number' && t > 0)
      .sort((a, b) => a - b);

    const patronSec = parseMinuteInputToSec(patronFinalMin);
    const now = Date.now();

    const record: MatchRecord = {
      id: `manual-${now}`,
      matchId: null,
      source: 'manual',
      objectiveSource: 'manual',
      orderIndex: Math.floor(now / 1000),
      timestamp: now,
      heroId,
      hero: heroName,
      result,
      durationSec,
      duration: Number((durationSec / 60).toFixed(2)),
      kills: Math.max(0, Number(kills) || 0),
      deaths: Math.max(0, Number(deaths) || 0),
      assists: Math.max(0, Number(assists) || 0),
      souls: Math.max(0, Number(souls) || 0),
      lastHits: Math.max(0, Number(lastHits) || 0),
      denies: Math.max(0, Number(denies) || 0),
      playerDamage: Math.max(0, Number(playerDamage) || 0),
      objectiveDamage: Math.max(0, Number(objectiveDamage) || 0),
      healing: Math.max(0, Number(healing) || 0),
      walkerKills,
      walkerDestroyTimesS: walkerTimes,
      guardianKills,
      midBossTokens: Math.max(0, Math.min(10, Number(midBossTokens) || 0)),
      patronFinalFormTimeS: patronSec,
      items: convertedBuildItems,
      slotLayout,
      memo:
        memo.trim() ||
        (isEn
          ? `Manual entry · Walkers ${walkerKills}/3 · Mid Boss ${Math.max(0, Number(midBossTokens) || 0)}`
          : `手入力記録 · 敵Walker破壊 ${walkerKills}本 / Midボス ${Math.max(0, Number(midBossTokens) || 0)}回`),
      date: new Date(now).toLocaleString(isEn ? 'en-US' : 'ja-JP', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    onAddManualMatch(record);
    setMemo('');
    setDraftItems([]);
    setSlotLayout(undefined);
    setSelectedSlotIdx(null);
  };

  return (
    <form id="tab-panel-manual" onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
      {/* Intro notice */}
      <div className="rounded-lg bg-dl-card/70 border border-dl-border px-4 py-2.5 text-xs text-slate-300 leading-relaxed">
        {tx(
          'API未連携のカスタム戦やリプレイ振り返り用フォームです。敵Walker破壊タイムライン、オブジェクトスタッツ、アイテム購入/売却時間と基本・Flexスロット配置まで正確に記録できます。',
          'Log custom games or replay reviews manually — including enemy Walker destruction timeline, objective stats, item buy/sell timestamps, and Base/Flex slot placement.'
        )}
      </div>

      {/* 1. Core Match Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-lg bg-dl-card border border-dl-border p-4 space-y-3">
          <h3 className="text-xs font-bold text-white border-b border-dl-border/70 pb-2">
            {tx('1. 基本戦績', '1. Core Match Stats')}
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label className="block space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[11px] text-slate-400">{tx('使用ヒーロー', 'Hero')}</span>
              <select
                id="manual-hero"
                value={heroId}
                onChange={(e) => setHeroId(Number(e.target.value))}
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2.5 py-1.5 text-xs text-white focus:border-dl-amber focus:outline-none"
              >
                {heroOptions.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="block text-[11px] text-slate-400">{tx('勝敗', 'Result')}</span>
              <div className="grid grid-cols-2 gap-1">
                {(['Win', 'Loss'] as MatchResult[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setResult(r)}
                    className={`py-1.5 rounded-md border text-xs font-bold transition cursor-pointer ${
                      result === r
                        ? r === 'Win'
                          ? 'bg-dl-vitality text-black border-dl-vitality'
                          : 'bg-dl-danger text-white border-dl-danger'
                        : 'bg-dl-panel border-dl-border text-slate-300'
                    }`}
                  >
                    {r === 'Win' ? tx('勝利', 'WIN') : tx('敗北', 'LOSS')}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">{tx('試合時間 (mm:ss)', 'Duration (mm:ss)')}</span>
              <input
                id="manual-duration"
                type="text"
                value={durationText}
                onChange={(e) => setDurationText(e.target.value)}
                placeholder="32:00"
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2.5 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {[
              { id: 'manual-kills', label: 'Kills', value: kills, set: setKills },
              { id: 'manual-deaths', label: 'Deaths', value: deaths, set: setDeaths },
              { id: 'manual-assists', label: 'Assists', value: assists, set: setAssists },
              { id: 'manual-souls', label: tx('総ソウル', 'Souls'), value: souls, set: setSouls },
              { id: 'manual-lh', label: 'LH', value: lastHits, set: setLastHits },
              { id: 'manual-denies', label: 'Deny', value: denies, set: setDenies },
            ].map((f) => (
              <label key={f.id} className="block space-y-1">
                <span className="text-[10.5px] text-slate-400">{f.label}</span>
                <input
                  id={f.id}
                  type="number"
                  min={0}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[10.5px] text-slate-400">{tx('対ヒーローDmg', 'Hero Damage')}</span>
              <input
                id="manual-pdmg"
                type="number"
                min={0}
                value={playerDamage}
                onChange={(e) => setPlayerDamage(e.target.value)}
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10.5px] text-slate-400">{tx('対オブジェクトDmg', 'Objective Damage')}</span>
              <input
                id="manual-odmg"
                type="number"
                min={0}
                value={objectiveDamage}
                onChange={(e) => setObjectiveDamage(e.target.value)}
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10.5px] text-slate-400">{tx('回復量', 'Healing')}</span>
              <input
                id="manual-healing"
                type="number"
                min={0}
                value={healing}
                onChange={(e) => setHealing(e.target.value)}
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* 2. Objective Stats & Walker Timeline */}
        <div className="lg:col-span-5 rounded-lg bg-dl-card border border-dl-border p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-dl-border/70 pb-2">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <ObjectiveIcon objectiveId="walker" name="Walker" size="sm" />
              <span>{tx('2. Walker破壊・重要オブジェクト', '2. Walker Kills & Objectives')}</span>
            </h3>
            <span className="text-[11px] font-mono font-bold text-dl-amber">
              {tx(`上限 ${9 + walkerKills}/12枠`, `Cap ${9 + walkerKills}/12`)}
            </span>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] text-slate-300 font-semibold">
              {tx('破壊した敵Walker数（0〜3本 · Flex枠解放）', 'Enemy Walkers Destroyed (0-3 · Flex Unlocks)')}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 3].map((cnt) => (
                <button
                  key={cnt}
                  id={`manual-walker-btn-${cnt}`}
                  type="button"
                  onClick={() => {
                    setWalkerKills(cnt);
                    setSelectedSlotIdx(null);
                  }}
                  className={`py-1.5 px-1.5 rounded-md border text-[11px] font-mono font-bold transition cursor-pointer whitespace-nowrap ${
                    walkerKills === cnt
                      ? 'bg-dl-amber text-black border-dl-amber'
                      : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {tx(`${cnt}本 (${9 + cnt}枠)`, `${cnt}W (${9 + cnt})`)}
                </button>
              ))}
            </div>
          </div>

          {/* Per-Walker Destruction Minute Timeline */}
          <div className="space-y-1.5">
            <span className="flex items-center gap-1 text-[10.5px] text-slate-400">
              <Clock className="w-3 h-3 text-dl-amber" />
              {tx(
                'Walker破壊タイムライン（何分に何本目を破壊したか · 分 or mm:ss）',
                'Walker Destruction Timeline (minute or mm:ss per Walker)'
              )}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => {
                const enabled = idx < walkerKills;
                return (
                  <label key={`mw-time-${idx}`} className="block space-y-1">
                    <span className={`text-[10px] ${enabled ? 'text-slate-300' : 'text-slate-500'}`}>
                      {tx(`${idx + 1}本目`, `Walker #${idx + 1}`)}
                    </span>
                    <input
                      id={`manual-walker-time-${idx + 1}`}
                      type="text"
                      disabled={!enabled}
                      value={walkerMinInputs[idx]}
                      onChange={(e) => {
                        const next: [string, string, string] = [...walkerMinInputs] as [string, string, string];
                        next[idx] = e.target.value;
                        setWalkerMinInputs(next);
                      }}
                      placeholder={enabled ? `${12 + idx * 6}:00` : '—'}
                      className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1 text-xs font-mono text-white placeholder:text-slate-500 disabled:opacity-40 focus:border-dl-amber focus:outline-none"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Guardian / Mid Boss / Patron */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <label className="block space-y-1">
              <span className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Shield className="w-3 h-3 text-dl-spirit" />
                {tx('敵Guardian', 'Guardians')}
              </span>
              <select
                id="manual-guardians"
                value={guardianKills}
                onChange={(e) => setGuardianKills(Number(e.target.value))}
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              >
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {tx(`${n}本`, `${n}/3`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Sparkles className="w-3 h-3 text-dl-vitality" />
                {tx('Midボス獲得', 'Mid Boss')}
              </span>
              <input
                id="manual-midboss"
                type="number"
                min={0}
                max={10}
                value={midBossTokens}
                onChange={(e) => setMidBossTokens(e.target.value)}
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="flex items-center gap-1 text-[10.5px] text-slate-400">
                <Crown className="w-3 h-3 text-dl-amber" />
                {tx('Patron最終(分)', 'Patron P2')}
              </span>
              <input
                id="manual-patron"
                type="text"
                value={patronFinalMin}
                onChange={(e) => setPatronFinalMin(e.target.value)}
                placeholder="27:30"
                className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white placeholder:text-slate-500 focus:border-dl-amber focus:outline-none"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 3. Item Timeline Input (Dictionary Autocomplete) + Live Base/Flex Slot Mapper */}
      <div className="rounded-lg bg-dl-card border border-dl-border p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dl-border/70 pb-2">
          <div>
            <h3 className="text-xs font-bold text-white">
              {tx(
                '3. アイテム購入/売却タイムライン ＆ スロット配置（基本9枠＋Flex3枠）',
                '3. Item Buy/Sell Timeline & Base/Flex Slot Placement'
              )}
            </h3>
            <p className="text-[10.5px] text-slate-400">
              {tx(
                'アイテム名を入力すると辞書からサジェストされます。購入分・売却有無を記録し、右側のスロット枠で基本/Flex配置をドラッグまたはクリックで並び替えできます。',
                'Type an item name for dictionary autocomplete. Set buy/sell minutes and drag-and-drop (or click two slots) to arrange Base vs Flex slots.'
              )}
            </p>
          </div>
          <span className="text-[11px] font-mono text-dl-amber font-bold">
            {tx(`登録済 ${draftItems.length}件`, `${draftItems.length} items`)}
          </span>
        </div>

        {/* Item Picker Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
          <div className="md:col-span-5 relative space-y-1">
            <label htmlFor="manual-item-search" className="block text-[10.5px] text-slate-400">
              {tx('アイテム名（辞書サジェスト対応）', 'Item Name (Autocomplete)')}
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="manual-item-search"
                type="text"
                autoComplete="off"
                value={itemQuery}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setItemQuery(e.target.value);
                  setSelectedCatalogItem(null);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftItem();
                  }
                }}
                placeholder={tx('例: Healbane / ヒールベイン / Ricochet...', 'e.g., Healbane / Ricochet / Warp Stone...')}
                className="w-full rounded-md bg-dl-panel border border-dl-border pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-dl-amber focus:outline-none"
              />
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div
                id="manual-item-suggestions"
                className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-lg bg-dl-bg border border-dl-border shadow-xl divide-y divide-dl-border/50"
              >
                {suggestions.map((opt) => (
                  <div
                    key={opt.key}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-dl-card transition"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handlePickSuggestion(opt, false);
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <ItemIcon itemMap={itemMap} itemId={opt.id} name={opt.name} slot={opt.slot} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {formatItemName(opt)}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {formatSlotLabel(opt.slot)} · {opt.cost.toLocaleString()}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handlePickSuggestion(opt, true);
                      }}
                      className="px-2 py-0.5 rounded bg-dl-amber/20 border border-dl-amber/40 text-[10px] font-bold text-dl-amber hover:bg-dl-amber hover:text-black transition cursor-pointer shrink-0"
                    >
                      +{tx('即追加', 'Add')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="md:col-span-2 block space-y-1">
            <span className="text-[10.5px] text-slate-400">{tx('カテゴリ', 'Category')}</span>
            <select
              value={draftSlot}
              onChange={(e) => setDraftSlot(e.target.value)}
              className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs text-white focus:border-dl-amber focus:outline-none"
            >
              <option value="weapon">Weapon</option>
              <option value="vitality">Vitality</option>
              <option value="spirit">Spirit</option>
            </select>
          </label>

          <label className="md:col-span-1 block space-y-1">
            <span className="text-[10.5px] text-slate-400">{tx('購入(分)', 'Buy (m)')}</span>
            <input
              id="manual-item-buy-min"
              type="text"
              value={draftBuyMin}
              onChange={(e) => setDraftBuyMin(e.target.value)}
              placeholder="8"
              className="w-full rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
            />
          </label>

          <div className="md:col-span-2 flex items-center gap-2 pb-1">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={draftSold}
                onChange={(e) => setDraftSold(e.target.checked)}
                className="rounded border-dl-border bg-dl-panel accent-dl-amber"
              />
              <span>{tx('売却済', 'Sold')}</span>
            </label>
            {draftSold && (
              <input
                type="text"
                value={draftSellMin}
                onChange={(e) => setDraftSellMin(e.target.value)}
                placeholder={tx('売却分', 'Sell m')}
                className="w-full min-w-0 rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs font-mono text-white focus:border-dl-amber focus:outline-none"
              />
            )}
          </div>

          <div className="md:col-span-2">
            <button
              id="btn-add-manual-item"
              type="button"
              onClick={handleAddDraftItem}
              className="w-full px-3 py-1.5 rounded-md bg-dl-spirit text-black font-bold text-xs hover:bg-sky-300 transition inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tx('タイムラインに追加', 'Add Item')}</span>
            </button>
          </div>
        </div>

        {/* Two-column: Item Timeline List (left) + Base 9 / Flex 3 Visual Slot Grid (right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          {/* Timeline List */}
          <div className="lg:col-span-5 space-y-2">
            <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
              <span>{tx('購入・売却タイムライン', 'Buy / Sell Timeline')}</span>
              <span className="text-[10px] text-slate-400 font-mono">
                {tx('時系列順', 'Chronological')}
              </span>
            </div>
            {draftItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-dl-border bg-dl-panel/50 p-4 text-center text-[11px] text-slate-400">
                {tx(
                  '上の検索欄からアイテムを追加すると、ここに購入/売却タイムラインと右側のスロット配置が表示されます。',
                  'Add items using the search bar above to populate the timeline and slot preview.'
                )}
              </div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {draftItems.map((row) => (
                  <div
                    key={row.uid}
                    className={`rounded-md border px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${
                      row.sold
                        ? 'border-dashed border-dl-border/70 bg-dl-panel/40 opacity-75'
                        : getSlotBadgeColor(row.slot)
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <ItemIcon itemMap={itemMap} itemId={row.id} name={row.name} slot={row.slot} size="sm" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-white truncate">
                          {formatItemName(row)}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300 mt-0.5">
                          <label className="inline-flex items-center gap-1">
                            <span>{tx('買:', 'Buy:')}</span>
                            <input
                              type="text"
                              value={row.buyMinText}
                              onChange={(e) => handleUpdateDraftItem(row.uid, { buyMinText: e.target.value })}
                              className="w-11 rounded bg-dl-bg/80 border border-dl-border px-1 py-0.5 text-[10px] text-white"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={row.sold}
                              onChange={(e) => handleUpdateDraftItem(row.uid, { sold: e.target.checked })}
                              className="accent-dl-amber"
                            />
                            <span>{tx('売却', 'Sold')}</span>
                          </label>
                          {row.sold && (
                            <input
                              type="text"
                              value={row.sellMinText}
                              onChange={(e) => handleUpdateDraftItem(row.uid, { sellMinText: e.target.value })}
                              placeholder="24"
                              className="w-11 rounded bg-dl-bg/80 border border-dl-border px-1 py-0.5 text-[10px] text-white"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraftItem(row.uid)}
                      className="text-slate-400 hover:text-dl-danger transition p-1 cursor-pointer shrink-0"
                      title={tx('削除', 'Remove')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive 9 Base + 3 Flex Slot Arrangement */}
          <div className="lg:col-span-7 rounded-lg bg-dl-panel/80 border border-dl-border p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <ArrowLeftRight className="w-3.5 h-3.5 text-dl-amber" />
                {tx('スロット配置プレビュー（並び替え可）', 'Slot Arrangement Preview (Reorderable)')}
              </span>
              <span className="text-[10px] font-mono text-dl-amber">
                {previewLoadout.activeCount} / {9 + walkerKills} {tx('枠使用中', 'filled')}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {previewLoadout.cells.slice(0, 9).map((cell) => {
                const isSelected = selectedSlotIdx === cell.index;
                const isOver = dragOverIdx === cell.index;
                return (
                  <div
                    key={`m-slot-${cell.index}`}
                    draggable={Boolean(cell.item)}
                    onDragStart={() => cell.item && setDragFromIdx(cell.index)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIdx(cell.index);
                    }}
                    onDragLeave={() => dragOverIdx === cell.index && setDragOverIdx(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleSlotDrop(cell.index);
                    }}
                    onDragEnd={() => {
                      setDragFromIdx(null);
                      setDragOverIdx(null);
                    }}
                    onClick={() => handleSlotTap(cell)}
                    className={`rounded-md border px-2 py-1.5 min-h-[52px] flex flex-col justify-between transition cursor-pointer ${
                      cell.item
                        ? getSlotBadgeColor(cell.item.slot || '')
                        : 'border-dashed border-dl-border/70 bg-dl-card/40 text-slate-500'
                    } ${isSelected ? 'ring-2 ring-dl-amber' : isOver ? 'ring-2 ring-dl-spirit' : ''}`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
                      <span>#{cell.index + 1}</span>
                      {cell.item && <GripVertical className="w-2.5 h-2.5 opacity-60" />}
                    </div>
                    {cell.item ? (
                      <div className="text-[10px] font-semibold text-white truncate">
                        {formatItemName(cell.item)}
                      </div>
                    ) : (
                      <div className="text-[9px] text-center opacity-70">{tx('基本枠', 'Base')}</div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-dl-border/60">
              {previewLoadout.cells.slice(9, 12).map((cell) => {
                const isSelected = selectedSlotIdx === cell.index;
                const isOver = dragOverIdx === cell.index && !cell.locked;
                if (cell.locked) {
                  return (
                    <div
                      key={`m-slot-${cell.index}`}
                      className="rounded-md border border-dashed border-dl-border/70 bg-dl-bg/70 px-2 py-1.5 min-h-[52px] flex flex-col items-center justify-center text-slate-500 text-[9px] font-mono"
                    >
                      <Lock className="w-3 h-3 mb-0.5" />
                      <span>Flex {cell.flexNo}</span>
                    </div>
                  );
                }
                return (
                  <div
                    key={`m-slot-${cell.index}`}
                    draggable={Boolean(cell.item)}
                    onDragStart={() => cell.item && setDragFromIdx(cell.index)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIdx(cell.index);
                    }}
                    onDragLeave={() => dragOverIdx === cell.index && setDragOverIdx(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleSlotDrop(cell.index);
                    }}
                    onDragEnd={() => {
                      setDragFromIdx(null);
                      setDragOverIdx(null);
                    }}
                    onClick={() => handleSlotTap(cell)}
                    className={`rounded-md border px-2 py-1.5 min-h-[52px] flex flex-col justify-between transition cursor-pointer ${
                      cell.item
                        ? getSlotBadgeColor(cell.item.slot || '')
                        : 'border-dashed border-dl-vitality/45 bg-dl-vitality/5 text-dl-vitality'
                    } ${isSelected ? 'ring-2 ring-dl-amber' : isOver ? 'ring-2 ring-dl-spirit' : ''}`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono text-dl-vitality font-bold">
                      <span className="inline-flex items-center gap-0.5">
                        <Unlock className="w-2.5 h-2.5" />
                        FLEX {cell.flexNo}
                      </span>
                      {cell.unlockTimeS && <span>{formatSecondsMMSS(cell.unlockTimeS)}</span>}
                    </div>
                    {cell.item ? (
                      <div className="text-[10px] font-semibold text-white truncate">
                        {formatItemName(cell.item)}
                      </div>
                    ) : (
                      <div className="text-[9px] text-center opacity-80">{tx('解放済', 'Open')}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Memo & Submit */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
        <label className="flex-1 block space-y-1">
          <span className="text-[11px] text-slate-400">{tx('振り返りメモ（任意）', 'Review Note (Optional)')}</span>
          <input
            id="manual-memo"
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder={tx(
              '例: 14分で1本目のWalkerを破壊してFlex解放。Midボス後の押し切りが課題。',
              'e.g., Took 1st Walker at 14m to unlock Flex; struggled to close after Mid Boss.'
            )}
            className="w-full rounded-lg bg-dl-card border border-dl-border px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-dl-amber focus:outline-none"
          />
        </label>
        <button
          id="btn-submit-manual-match"
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-dl-amber text-black font-bold text-xs hover:bg-dl-amberLight transition shrink-0 cursor-pointer whitespace-nowrap"
        >
          {tx('この試合を保存して診断する', 'Save & Analyze Match')}
        </button>
      </div>

      {formError && (
        <div className="rounded-lg border border-dl-danger/40 bg-dl-danger/10 p-3 text-xs text-dl-danger">
          {formError}
        </div>
      )}
    </form>
  );
};
