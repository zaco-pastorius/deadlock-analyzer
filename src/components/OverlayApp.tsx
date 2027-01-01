import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Keyboard,
  Lock,
  Pencil,
  PictureInPicture2,
  Pin,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  SlidersHorizontal,
  Unlock,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { HoverTip } from './HoverTip';
import { ItemAvatar } from './ItemAvatar';
import { StreakLine, SwapStatus } from './SwapSuggestion';
import { InstagramFollowButton } from './InstagramFollowButton';
import type { HeroItemStatsSnapshot, ItemDictionaryEntry } from '../types/deadlock';
import {
  syncHeroDictionaryFromApi,
  syncItemDictionaryFromApi,
} from '../utils/deadlockApi';
import {
  DEFAULT_OVERLAY_LOCK_SHORTCUT,
  DEFAULT_OVERLAY_SIZE,
  DEFAULT_OVERLAY_SCAN_SHORTCUT,
  DEFAULT_OVERLAY_STATE,
  DEFAULT_OVERLAY_TOGGLE_SHORTCUT,
  DESKTOP_APP_VERSION,
  DESKTOP_OVERLAY_CUSTOM_NOTE_KEY,
  DESKTOP_OVERLAY_LOCK_KEY,
  DESKTOP_OVERLAY_OPACITY_KEY,
  DESKTOP_OVERLAY_PINNED_KEY,
  DESKTOP_OVERLAY_POSITION_KEY,
  DESKTOP_OVERLAY_SCAN_KEY,
  DESKTOP_OVERLAY_AUTO_SHOW_KEY,
  DESKTOP_OVERLAY_AUTO_ITEMS_KEY,
  DESKTOP_OVERLAY_AUTO_TAB_KEY,
  DESKTOP_OVERLAY_TOGGLE_KEY,
  OVERLAY_SIZE_PRESETS,
  captureHudIfInGame,
  captureHudTopStrip,
  captureItemSlotsIfInGame,
  clampOverlaySize,
  fetchDeadlockAssetDataUrl,
  formatKeyboardEventToShortcut,
  getDesktopAppVersion,
  getOverlaySnapshot,
  getOverlayState,
  isTauriDesktop,
  keepWindowPosition,
  listenOverlayAutoTick,
  listenOverlayScanHud,
  listenOverlaySnapshotUpdated,
  listenOverlayStateChanged,
  loadOverlayLineupFold,
  loadOverlaySizePreference,
  resetOverlayPosition,
  saveOverlayLineupFold,
  saveOverlayLineupOpened,
  loadOverlayLineupOpened,
  getFoldedOverlayHeight,
  saveOverlaySizePreference,
  toggleOverlayVisible,
  setOverlayClickThrough,
  setOverlayShortcuts,
  loadOverlayAutoSetting,
  saveOverlayAutoSetting,
  publishSharedValue,
  setCounterVisible,
  setOverlayVisible,
  showOverlayWithoutFocus,
  setOverlayWindowSize,
  showMainWindow,
  startOverlayResizeDragging,
  type OverlaySizePreset,
  type OverlayState,
  type ResizeDirection,
} from '../utils/desktopBridge';
import {
  HUD_CANON_H,
  HUD_CANON_W,
  buildHeroTemplateFromRgba,
  canApplyTabScan,
  combineHudScans,
  createLockedMatchRoster,
  cropCanonicalStripFromFullRgba,
  decodeBase64ToBytes,
  findAllySlotIndexInRoster,
  getAllEnemiesFromRoster,
  getLaneColorForPair,
  getLaneEnemiesFromRoster,
  getLaneEnemySlotIndices,
  getLanePairIndex,
  isConfidentMatchScan,
  isSameMatchAsRoster,
  isTabScoreboardOpen,
  getHeroPortraitVariantUrls,
  isClearHudScan,
  matchHudPortraits,
  mergeScanIntoLockedRoster,
  remapTabSignalsToRoster,
  type HeroPortraitTemplate,
  type LaneColorKey,
  type HudAlignment,
  type HudScanResult,
  type LockedMatchRoster,
  type TabEnemyBuildSignal,
} from '../utils/hudScanner';
import {
  boostStreakingEnemies,
  computeOverlayCounterRecommendations,
  describeCounterItems,
  pickNextCounterItems,
  resolveOverlayHeroList,
  type OverlayGameStage,
  type OverlayHeroOption,
  type OverlayItemStage,
  type OverlayThreatFilter,
} from '../utils/overlayCounter';
import {
  COUNTER_MINI_ITEM_LIMIT,
  COUNTER_MINI_KEY,
  useCounterMiniStage,
  usePurchasedItems,
  type CounterMiniPayload,
  resolveAutoStage,
} from '../utils/overlayMini';
import {
  addOwnItemsRead,
  cropItemSlots,
  loadIconTemplates,
  NO_OWN_ITEMS,
  readOwnItems,
  SLOT_AREA,
  type OwnItemsState,
} from '../utils/itemScanner';
import { ITEM_SLOT_COUNT, suggestItemSwap } from '../utils/itemSwap';
import { computeHeroMatchups } from '../utils/overlayMatchups';
import {
  OVERLAY_SNAPSHOT_STORAGE_KEY,
  loadOverlaySnapshotFromStorage,
  type OverlayMatchSnapshot,
} from '../utils/overlaySnapshot';
import {
  loadHeroCache,
  loadHeroCardImageCache,
  loadHeroImageCache,
  loadHeroItemStatsCache,
  loadItemCache,
  loadPlayableHeroIdsCache,
  saveHeroCache,
  saveHeroCardImageCache,
  saveHeroImageCache,
  saveItemCache,
  savePlayableHeroIdsCache,
} from '../utils/storage';

const OVERLAY_LOCKED_ROSTER_KEY = 'dl_overlay_locked_roster_v1';
const OVERLAY_LOCKED_ROSTER_TTL_MS = 90 * 60 * 1000;
// Ticks arrive every 0.75 seconds. Each one can check for TAB, while the heavier hero matching runs
// every 3 seconds, 6 seconds in menus, and 15 seconds once the match is known.
const OVERLAY_MATCH_CHECK_TICKS = 4;
const OVERLAY_MATCH_CHECK_TICKS_IN_MENU = 8;
const OVERLAY_MATCH_CHECK_TICKS_IN_KNOWN_MATCH = 20;
/** The first frame can still be fading in, so TAB is read a few times each time it opens. */
const OVERLAY_TAB_READS_PER_OPEN = 3;
/** The shop and menus hide the top bar for a while, which must not delay the next TAB reading. */
const OVERLAY_MISSED_CHECKS_BEFORE_MENU = 10;
const OVERLAY_OWN_ITEMS_TICKS = 2;
const READ_NOTE_MS = 4000;
const NO_SLOT_ITEMS = { names: [] as string[], isFull: false, slotCount: ITEM_SLOT_COUNT };
/** A stage picked in the small window goes back to automatic, in case it was a slip of the mouse. */
const PICKED_STAGE_MS = 3 * 60 * 1000;

function loadPersistedLockedRoster(): LockedMatchRoster | null {
  try {
    const raw = window.localStorage.getItem(OVERLAY_LOCKED_ROSTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LockedMatchRoster | null;
    if (
      !parsed ||
      !Array.isArray(parsed.enemySlots) ||
      parsed.enemySlots.length !== 6 ||
      typeof parsed.lockedAt !== 'number'
    ) {
      return null;
    }
    if (Date.now() - parsed.lockedAt > OVERLAY_LOCKED_ROSTER_TTL_MS) {
      window.localStorage.removeItem(OVERLAY_LOCKED_ROSTER_KEY);
      return null;
    }
    if (!parsed.enemySlots.some((id) => typeof id === 'number' && id > 0)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function savePersistedLockedRoster(roster: LockedMatchRoster | null): void {
  try {
    if (!roster) {
      window.localStorage.removeItem(OVERLAY_LOCKED_ROSTER_KEY);
    } else {
      window.localStorage.setItem(OVERLAY_LOCKED_ROSTER_KEY, JSON.stringify(roster));
    }
  } catch {
    /* ignore storage quota errors */
  }
}

const FALLBACK_COLORS = [
  'bg-amber-600/80',
  'bg-sky-600/80',
  'bg-emerald-600/80',
  'bg-rose-600/80',
  'bg-indigo-600/80',
  'bg-orange-600/80',
];

function heroInitials(en: string): string {
  const cleaned = en.replace(/^The\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

function HeroAvatar({
  heroId,
  nameEn,
  imageUrl,
  sizeClass = 'w-7 h-7',
  textClass = 'text-[11px]',
}: {
  heroId: number;
  nameEn: string;
  imageUrl?: string;
  sizeClass?: string;
  textClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={nameEn}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-md object-cover shrink-0 bg-dl-panel border border-dl-border/70`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} ${FALLBACK_COLORS[Math.abs(heroId) % FALLBACK_COLORS.length]} ${textClass} rounded-md flex items-center justify-center font-bold text-white shrink-0 border border-white/10`}
    >
      {heroInitials(nameEn)}
    </span>
  );
}

function parseSnapshotJson(raw: string | null): OverlayMatchSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as OverlayMatchSnapshot;
    return parsed && typeof parsed.updatedAt === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function loadInitialOverlayState(): OverlayState {
  const base: OverlayState = { ...DEFAULT_OVERLAY_STATE };
  try {
    const savedToggle = window.localStorage.getItem(DESKTOP_OVERLAY_TOGGLE_KEY);
    const savedLock = window.localStorage.getItem(DESKTOP_OVERLAY_LOCK_KEY);
    const savedScan = window.localStorage.getItem(DESKTOP_OVERLAY_SCAN_KEY);
    if (savedToggle !== null) base.toggleShortcut = savedToggle;
    if (savedLock !== null) base.lockShortcut = savedLock;
    if (savedScan !== null) base.scanShortcut = savedScan;
  } catch {
    // ignore storage errors
  }
  return base;
}

export default function OverlayApp() {
  const { tx, lang, isEn } = useI18n();
  const isDesktop = isTauriDesktop();

  const [overlayState, setOverlayState] = useState<OverlayState>(() => loadInitialOverlayState());
  const [appVersion, setAppVersion] = useState<string>(DESKTOP_APP_VERSION);
  const [activeTab, setActiveTab] = useState<'counter' | 'matchup' | 'stats'>('counter');

  useEffect(() => {
    if (!isDesktop) return;
    let cancelled = false;
    void getDesktopAppVersion().then((ver) => {
      if (!cancelled && ver) setAppVersion(ver);
    });
    return () => {
      cancelled = true;
    };
  }, [isDesktop]);

  const [opacity, setOpacity] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(DESKTOP_OVERLAY_OPACITY_KEY));
      if (Number.isFinite(saved) && saved >= 0.4 && saved <= 1) return saved;
    } catch {
      // ignore
    }
    return 0.94;
  });
  const [showOpacitySlider, setShowOpacitySlider] = useState(false);
  const [showHotkeySettings, setShowHotkeySettings] = useState(false);
  const [toggleDraft, setToggleDraft] = useState<string>(overlayState.toggleShortcut);
  const [lockDraft, setLockDraft] = useState<string>(overlayState.lockShortcut);
  const [scanDraft, setScanDraft] = useState<string>(overlayState.scanShortcut);
  const [recordingField, setRecordingField] = useState<'toggle' | 'lock' | 'scan' | null>(null);
  const [isSavingHotkeys, setIsSavingHotkeys] = useState(false);
  const [hotkeyMessage, setHotkeyMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setToggleDraft(overlayState.toggleShortcut);
    setLockDraft(overlayState.lockShortcut);
    setScanDraft(overlayState.scanShortcut);
  }, [overlayState.toggleShortcut, overlayState.lockShortcut, overlayState.scanShortcut]);

  const [heroMap, setHeroMap] = useState<Record<number, string>>(() => loadHeroCache());
  const [heroImageMap, setHeroImageMap] = useState<Record<number, string>>(() => loadHeroImageCache());
  const [heroCardImageMap, setHeroCardImageMap] = useState<Record<number, string>>(() =>
    loadHeroCardImageCache()
  );
  const [playableHeroIds, setPlayableHeroIds] = useState<number[]>(() => loadPlayableHeroIdsCache());
  const [itemMap, setItemMap] = useState<Record<string, ItemDictionaryEntry>>(() => loadItemCache());
  const [heroItemStatsMap] = useState<Record<number, HeroItemStatsSnapshot>>(() =>
    loadHeroItemStatsCache()
  );

  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<{
    kind: 'info' | 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);
  /** Tells the player for a moment that the screen was read, whoever started it. */
  const [readNote, setReadNote] = useState<{ isChanged: boolean } | null>(null);
  useEffect(() => {
    if (!readNote) return;
    const timer = window.setTimeout(() => setReadNote(null), READ_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [readNote]);
  const readNoteText = readNote
    ? readNote.isChanged
      ? tx('更新しました', 'Updated')
      : tx('変更なし', 'No change')
    : null;
  const templatesCacheRef = useRef<{ key: string; templates: HeroPortraitTemplate[] }>({
    key: '',
    templates: [],
  });
  const isScanningRef = useRef(false);
  /** The match the overlay was last shown or scanned for, kept even after the user unlocks it. */
  const knownMatchRef = useRef<LockedMatchRoster | null>(null);
  const isAutoCheckingRef = useRef(false);
  const ticksToMatchCheckRef = useRef(0);
  /** Where the top bar sits on screen; null while no match is visible. */
  const hudAlignmentRef = useRef<HudAlignment | null>(null);
  const missedChecksRef = useRef(0);
  const tabReadsRef = useRef(0);
  const [autoShow, setAutoShow] = useState<boolean>(() =>
    loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_SHOW_KEY)
  );
  const [autoTab, setAutoTab] = useState<boolean>(() =>
    loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_TAB_KEY)
  );
  const [autoItems, setAutoItems] = useState<boolean>(() =>
    loadOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_ITEMS_KEY)
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [snapshot, setSnapshot] = useState<OverlayMatchSnapshot | null>(() =>
    loadOverlaySnapshotFromStorage()
  );

  const initialLockedRoster = useMemo(() => loadPersistedLockedRoster(), []);

  const [selfHeroId, setSelfHeroId] = useState<number | null>(
    () => initialLockedRoster?.selfHeroId ?? null
  );
  const [selfHeroTouched, setSelfHeroTouched] = useState(
    () => initialLockedRoster?.selfHeroId !== null && initialLockedRoster?.selfHeroId !== undefined
  );
  const [enemyMode, setEnemyMode] = useState<'team' | 'lane'>('team');
  const [selectedEnemyIds, setSelectedEnemyIds] = useState<number[]>(() =>
    initialLockedRoster ? getAllEnemiesFromRoster(initialLockedRoster) : []
  );
  const [focusedEnemyIds, setFocusedEnemyIds] = useState<number[]>([]);
  const [threatFilter, setThreatFilter] = useState<OverlayThreatFilter>('all');
  const [gameStage, setGameStage] = useState<OverlayGameStage>('all');
  const [tabBuildSignals, setTabBuildSignals] = useState<Record<number, TabEnemyBuildSignal>>(
    {}
  );
  /** Enemies on a kill streak when the top bar was last seen. */
  const [streakingIds, setStreakingIds] = useState<number[]>([]);
  const updateStreaks = useCallback((roster: LockedMatchRoster, slots: number[] = []) => {
    const ids = slots.flatMap((slot) => roster.enemySlots[slot] ?? []);
    setStreakingIds((current) => (current.join() === ids.join() ? current : ids));
  }, []);
  const enemyBuildSignals = useMemo(
    () => boostStreakingEnemies(tabBuildSignals, streakingIds),
    [tabBuildSignals, streakingIds]
  );
  const [tabScanMeta, setTabScanMeta] = useState<{
    tabOpen: boolean;
    inferredStage: 'early' | 'mid' | 'late';
    isPreMatch: boolean;
  } | null>(null);
  const [lockedRoster, setLockedRoster] = useState<LockedMatchRoster | null>(
    () => initialLockedRoster
  );
  const [lanePairOverride, setLanePairOverride] = useState<0 | 1 | 2 | null>(null);
  const [previewSize, setPreviewSize] = useState<{ width: number; height: number }>(() => {
    return loadOverlaySizePreference() || { ...DEFAULT_OVERLAY_SIZE };
  });
  const [heroViewMode, setHeroViewMode] = useState<'icon' | 'name'>('icon');
  const [searchQuery, setSearchQuery] = useState('');
  const [gridCollapsed, setGridCollapsed] = useState(() => Boolean(initialLockedRoster));

  // Lineup section (your hero, enemies, scan, threat meter) folded into one row of icons
  const [lineupFolded, setLineupFolded] = useState(() => loadOverlayLineupFold() !== null);
  // Written down once, so a first resize does not turn the folded default into an open lineup
  useEffect(() => saveOverlayLineupFold(loadOverlayLineupFold()), []);
  const lineupRef = useRef<HTMLDivElement>(null);
  const openLineupHeightRef = useRef<number | null>(null);

  const {
    purchased,
    givenUp,
    togglePurchased,
    updatePurchasedFromScreen,
    restoreAllPurchased,
    resetPurchased,
  } = usePurchasedItems();
  const notSuggested = useMemo(() => [...purchased, ...givenUp], [purchased, givenUp]);
  const ownItemsRef = useRef<OwnItemsState>(NO_OWN_ITEMS);
  const ticksToOwnItemsRef = useRef(0);
  /** The items read from the slots, whether every unlocked slot is taken, and how many there are. */
  const [slotItems, setSlotItems] = useState(NO_SLOT_ITEMS);
  const updateSlotItems = useCallback((state: OwnItemsState) => {
    const next = {
      names: [...state.known].sort(),
      isFull: state.isFull,
      slotCount: ITEM_SLOT_COUNT - state.lockedSlots,
    };
    setSlotItems((current) =>
      JSON.stringify(current) === JSON.stringify(next) ? current : next
    );
  }, []);
  const [miniStage, setMiniStage] = useCounterMiniStage();
  const isPickedStageOldRef = useRef(miniStage !== 'auto');
  useEffect(() => {
    if (miniStage === 'auto') return;
    // One left over from the last time the app ran ends at once
    const delay = isPickedStageOldRef.current ? 0 : PICKED_STAGE_MS;
    isPickedStageOldRef.current = false;
    const timer = window.setTimeout(() => setMiniStage('auto'), delay);
    return () => window.clearTimeout(timer);
  }, [miniStage, setMiniStage]);

  useEffect(() => {
    savePersistedLockedRoster(lockedRoster);
  }, [lockedRoster]);

  const [lessonPinned, setLessonPinned] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DESKTOP_OVERLAY_PINNED_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [customNote, setCustomNote] = useState<string>(() => {
    try {
      return window.localStorage.getItem(DESKTOP_OVERLAY_CUSTOM_NOTE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  // Auto-sync official hero & item icons once if caches are empty/sparse
  useEffect(() => {
    let cancelled = false;
    const needsHeroes =
      Object.keys(heroImageMap).length < 10 ||
      Object.keys(heroCardImageMap).length < 10 ||
      playableHeroIds.length === 0;
    const needsItems = Object.keys(itemMap).length < 50;
    if (!needsHeroes && !needsItems) return;

    void (async () => {
      try {
        const [heroRes, itemRes] = await Promise.all([
          needsHeroes
            ? syncHeroDictionaryFromApi(heroMap, heroImageMap, heroCardImageMap)
            : Promise.resolve(null),
          needsItems ? syncItemDictionaryFromApi(itemMap) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (heroRes?.synced) {
          setHeroMap(heroRes.map);
          setHeroImageMap(heroRes.imageMap);
          setHeroCardImageMap(heroRes.cardImageMap);
          saveHeroCache(heroRes.map);
          saveHeroImageCache(heroRes.imageMap);
          saveHeroCardImageCache(heroRes.cardImageMap);
          if (heroRes.playableIds.length > 0) {
            setPlayableHeroIds(heroRes.playableIds);
            savePlayableHeroIdsCache(heroRes.playableIds);
          }
        }
        if (itemRes?.synced) {
          setItemMap(itemRes.map);
          saveItemCache(itemRes.map);
        }
      } catch {
        // Keep fallback icons cleanly if offline
      }
    })();

    return () => {
      cancelled = true;
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load & subscribe to Tauri overlay state and snapshot updates
  useEffect(() => {
    let disposed = false;
    let unlistenState: (() => void) | null = null;
    let unlistenSnap: (() => void) | null = null;

    if (isDesktop) {
      void getOverlayState().then((st) => {
        if (!disposed) setOverlayState(st);
      });
      void getOverlaySnapshot().then((raw) => {
        if (disposed) return;
        const parsed = parseSnapshotJson(raw);
        if (parsed) setSnapshot(parsed);
      });
      void listenOverlayStateChanged((st) => {
        if (disposed) return;
        setOverlayState(st);
      }).then((fn) => {
        if (disposed) fn();
        else unlistenState = fn;
      });
      void listenOverlaySnapshotUpdated((raw) => {
        if (disposed) return;
        const parsed = parseSnapshotJson(raw);
        if (parsed) setSnapshot(parsed);
      }).then((fn) => {
        if (disposed) fn();
        else unlistenSnap = fn;
      });
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === OVERLAY_SNAPSHOT_STORAGE_KEY && e.newValue) {
        const parsed = parseSnapshotJson(e.newValue);
        if (parsed) setSnapshot(parsed);
      } else if (e.key === DESKTOP_OVERLAY_OPACITY_KEY && e.newValue) {
        const num = Number(e.newValue);
        if (Number.isFinite(num) && num >= 0.4 && num <= 1) setOpacity(num);
      } else if (e.key === DESKTOP_OVERLAY_AUTO_SHOW_KEY) {
        setAutoShow(e.newValue !== '0');
      } else if (e.key === DESKTOP_OVERLAY_AUTO_TAB_KEY) {
        setAutoTab(e.newValue !== '0');
      } else if (e.key === DESKTOP_OVERLAY_TOGGLE_KEY && e.newValue !== null) {
        setOverlayState((prev) => ({ ...prev, toggleShortcut: e.newValue ?? '' }));
      } else if (e.key === DESKTOP_OVERLAY_LOCK_KEY && e.newValue !== null) {
        setOverlayState((prev) => ({ ...prev, lockShortcut: e.newValue ?? '' }));
      } else if (e.key === DESKTOP_OVERLAY_SCAN_KEY && e.newValue !== null) {
        setOverlayState((prev) => ({ ...prev, scanShortcut: e.newValue ?? '' }));
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      disposed = true;
      window.removeEventListener('storage', onStorage);
      if (unlistenState) unlistenState();
      if (unlistenSnap) unlistenSnap();
    };
  }, [isDesktop]);

  // Default self hero from latest match unless user explicitly changed it
  useEffect(() => {
    if (selfHeroTouched) return;
    const latestHeroId = snapshot?.latestMatch?.heroId;
    if (typeof latestHeroId === 'number' && latestHeroId > 0) {
      setSelfHeroId(latestHeroId);
    }
  }, [snapshot?.latestMatch?.heroId, selfHeroTouched]);

  const allHeroes = useMemo(() => {
    const list = resolveOverlayHeroList(heroMap, heroImageMap, playableHeroIds);
    return [...list].sort((a, b) =>
      isEn ? a.en.localeCompare(b.en, 'en') : a.ja.localeCompare(b.ja, 'ja')
    );
  }, [heroMap, heroImageMap, playableHeroIds, isEn]);

  const heroById = useMemo(() => {
    const map = new Map<number, OverlayHeroOption>();
    for (const h of allHeroes) map.set(h.id, h);
    return map;
  }, [allHeroes]);

  const maxSelect = enemyMode === 'team' ? 6 : 2;

  const filteredHeroes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allHeroes;
    return allHeroes.filter(
      (h) => h.ja.toLowerCase().includes(q) || h.en.toLowerCase().includes(q)
    );
  }, [allHeroes, searchQuery]);

  const selfHeroStats = selfHeroId ? heroItemStatsMap[selfHeroId] || null : null;

  // Keep focus list pruned to currently selected enemies
  useEffect(() => {
    setFocusedEnemyIds((prev) => {
      const next = prev.filter((id) => selectedEnemyIds.includes(id));
      return next.length === prev.length ? prev : next;
    });
  }, [selectedEnemyIds]);

  // Restore saved desktop window size on mount & persist user drag resizes
  useEffect(() => {
    if (!isDesktop) return;
    const size = loadOverlaySizePreference();
    let stopKeepingPosition: (() => void) | null = null;
    let disposed = false;
    // The default position depends on the window's width
    void (size ? setOverlayWindowSize(size.width, size.height) : Promise.resolve()).then(() => {
      if (!disposed) stopKeepingPosition = keepWindowPosition(DESKTOP_OVERLAY_POSITION_KEY);
    });
    let timer: number | null = null;
    let lastSize = `${window.innerWidth}x${window.innerHeight}`;
    const onResize = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        // Showing the window can fire this without any change; the default size is not a choice
        const nextSize = `${window.innerWidth}x${window.innerHeight}`;
        if (nextSize === lastSize) return;
        lastSize = nextSize;
        saveOverlaySizePreference(window.innerWidth, window.innerHeight);
      }, 200);
    };
    window.addEventListener('resize', onResize);
    return () => {
      disposed = true;
      stopKeepingPosition?.();
      window.removeEventListener('resize', onResize);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [isDesktop]);

  const activeTargetIds = useMemo(
    () => (focusedEnemyIds.length > 0 ? focusedEnemyIds : selectedEnemyIds),
    [focusedEnemyIds, selectedEnemyIds]
  );

  const activeLanePair: 0 | 1 | 2 | null = useMemo(() => {
    if (lanePairOverride !== null) return lanePairOverride;
    if (lockedRoster?.selfSlotIndex !== null && lockedRoster?.selfSlotIndex !== undefined) {
      return getLanePairIndex(lockedRoster.selfSlotIndex);
    }
    const inferredSlot = findAllySlotIndexInRoster(lockedRoster, selfHeroId);
    if (inferredSlot !== null) {
      return getLanePairIndex(inferredSlot);
    }
    return null;
  }, [lanePairOverride, lockedRoster, selfHeroId]);

  const laneEnemyIdSet = useMemo(() => {
    if (!lockedRoster || activeLanePair === null) return new Set<number>();
    return new Set(getLaneEnemiesFromRoster(lockedRoster, activeLanePair));
  }, [lockedRoster, activeLanePair]);

  // Locked slots the scan could not identify, shown as "?" chips the user can fill in
  const unknownEnemyCount = useMemo(() => {
    if (!lockedRoster) return 0;
    const slots =
      enemyMode === 'team'
        ? lockedRoster.enemySlots
        : activeLanePair !== null
          ? getLaneEnemySlotIndices(activeLanePair * 2).map((i) => lockedRoster.enemySlots[i])
          : [];
    const emptySlots = slots.filter((id) => id === null).length;
    return Math.max(0, Math.min(emptySlots, maxSelect - selectedEnemyIds.length));
  }, [activeLanePair, enemyMode, lockedRoster, maxSelect, selectedEnemyIds]);

  const counterResult = useMemo(
    () =>
      computeOverlayCounterRecommendations({
        selfHeroId,
        enemyHeroIds: activeTargetIds,
        threatFilter,
        gameStage,
        enemyBuildSignals,
        itemMap,
        heroItemStats: selfHeroStats,
        heroMap,
        ownedItemNames: notSuggested,
        lang,
        limit: gameStage === 'all' ? 9 : 6,
      }),
    [
      notSuggested,
      selfHeroId,
      activeTargetIds,
      threatFilter,
      gameStage,
      enemyBuildSignals,
      itemMap,
      selfHeroStats,
      heroMap,
      lang,
    ]
  );

  const purchasedItems = useMemo(
    () => describeCounterItems(purchased, lang, itemMap),
    [purchased, lang, itemMap]
  );

  const itemSwap = useMemo(
    () =>
      suggestItemSwap({
        selfHeroId,
        enemyHeroIds: activeTargetIds,
        enemyBuildSignals,
        itemMap,
        heroItemStats: selfHeroStats,
        heroMap,
        slotItems: slotItems.names,
        slotCount: slotItems.slotCount,
        purchased: notSuggested,
        lang,
      }),
    [
      selfHeroId,
      activeTargetIds,
      enemyBuildSignals,
      itemMap,
      selfHeroStats,
      heroMap,
      slotItems,
      notSuggested,
      lang,
    ]
  );

  const canSuggestSwap = selfHeroId !== null && activeTargetIds.length > 0;
  const { slotCount } = slotItems;
  const fullSlotsRead = canSuggestSwap && slotItems.isFull ? slotItems.names.length : null;
  const streakNames = useMemo(
    () =>
      activeTargetIds.flatMap((id) => {
        const hero = streakingIds.includes(id) ? heroById.get(id) : undefined;
        return hero ? [isEn ? hero.en : hero.ja] : [];
      }),
    [activeTargetIds, streakingIds, heroById, isEn]
  );

  // This window does the scanning, so it also works out what the small counter window shows
  const miniPayloadJson = useMemo(() => {
    const autoStage = resolveAutoStage(tabScanMeta?.inferredStage, slotItems);
    const stage = miniStage === 'auto' ? autoStage : miniStage;
    const payload: CounterMiniPayload = {
      stage,
      hasEnemies: activeTargetIds.length > 0,
      focusNames: focusedEnemyIds.flatMap((id) => {
        const hero = heroById.get(id);
        return hero ? [isEn ? hero.en : hero.ja] : [];
      }),
      notice:
        scanStatus?.kind === 'warn' || scanStatus?.kind === 'err'
          ? scanStatus.text
          : activeTargetIds.length > 0 && selfHeroId === null
            ? tx('自キャラが未設定です', 'Your hero is not set')
            : null,
      readNote: readNoteText,
      items: pickNextCounterItems({
        selfHeroId,
        enemyHeroIds: activeTargetIds,
        enemyBuildSignals,
        itemMap,
        heroItemStats: selfHeroStats,
        heroMap,
        ownedItemNames: itemSwap ? [...notSuggested, itemSwap.in.enName] : notSuggested,
        lang,
        stage,
        // The swap takes the place of one item, so the window stays small
        limit: COUNTER_MINI_ITEM_LIMIT - (itemSwap ? 1 : 0),
      }).map(({ enName, name, category, imageUrl, cost, purposeLabel }) => ({
        enName,
        name,
        category,
        imageUrl,
        cost,
        purposeLabel,
      })),
      purchased: purchasedItems,
      swap: itemSwap,
      fullSlotsRead,
      slotCount,
      streakNames,
    };
    return JSON.stringify(payload);
  }, [
    miniStage,
    tabScanMeta?.inferredStage,
    activeTargetIds,
    focusedEnemyIds,
    heroById,
    isEn,
    scanStatus,
    readNoteText,
    selfHeroId,
    tx,
    enemyBuildSignals,
    itemMap,
    selfHeroStats,
    heroMap,
    notSuggested,
    purchasedItems,
    itemSwap,
    slotItems,
    fullSlotsRead,
    slotCount,
    streakNames,
    lang,
  ]);

  useEffect(() => {
    publishSharedValue(COUNTER_MINI_KEY, miniPayloadJson);
  }, [miniPayloadJson]);

  const matchupSummary = useMemo(
    () =>
      selfHeroId
        ? computeHeroMatchups({
            selfHeroId,
            enemyHeroIds: selectedEnemyIds,
            enemyBuildSignals,
            heroMap,
            lang,
          })
        : null,
    [selfHeroId, selectedEnemyIds, enemyBuildSignals, heroMap, lang]
  );

  const loadImageRgba = useCallback(async (url: string): Promise<{ rgba: Uint8Array; w: number; h: number } | null> => {
    const drawToRgba = (srcUrl: string) =>
      new Promise<{ rgba: Uint8Array; w: number; h: number } | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (w <= 0 || h <= 0) {
              resolve(null);
              return;
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0);
            const data = ctx.getImageData(0, 0, w, h);
            resolve({ rgba: new Uint8Array(data.data), w, h });
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = srcUrl;
      });

    const direct = await drawToRgba(url);
    if (direct) return direct;

    if (isDesktop && url.startsWith('https://assets.deadlock-api.com/')) {
      try {
        const dataUrl = await fetchDeadlockAssetDataUrl(url);
        return await drawToRgba(dataUrl);
      } catch {
        return null;
      }
    }
    return null;
  }, [isDesktop]);

  const ensureTemplatesLoaded = useCallback(async (): Promise<HeroPortraitTemplate[]> => {
    let activeCardMap = heroCardImageMap;
    let activeImageMap = heroImageMap;

    if (Object.keys(activeCardMap).length < 10) {
      try {
        const heroRes = await syncHeroDictionaryFromApi(heroMap, heroImageMap, heroCardImageMap);
        if (heroRes.synced) {
          activeImageMap = heroRes.imageMap;
          activeCardMap = heroRes.cardImageMap;
          setHeroMap(heroRes.map);
          setHeroImageMap(heroRes.imageMap);
          setHeroCardImageMap(heroRes.cardImageMap);
          saveHeroCache(heroRes.map);
          saveHeroImageCache(heroRes.imageMap);
          saveHeroCardImageCache(heroRes.cardImageMap);
          if (heroRes.playableIds.length > 0) {
            setPlayableHeroIds(heroRes.playableIds);
            savePlayableHeroIdsCache(heroRes.playableIds);
          }
        }
      } catch {
        // continue with whatever cached icons exist
      }
    }

    const playableList = resolveOverlayHeroList(heroMap, activeImageMap, playableHeroIds);
    const cacheKey = playableList
      .map((h) => `${h.id}:${activeCardMap[h.id] || activeImageMap[h.id] || ''}`)
      .join('|');
    if (templatesCacheRef.current.key === cacheKey && templatesCacheRef.current.templates.length >= 10) {
      return templatesCacheRef.current.templates;
    }

    const built: HeroPortraitTemplate[] = [];
    const batchSize = 8;
    for (let i = 0; i < playableList.length; i += batchSize) {
      const slice = playableList.slice(i, i + batchSize);
      const results = await Promise.all(
        slice.map(async (h) => {
          const url = activeCardMap[h.id] || activeImageMap[h.id];
          if (!url) return [];
          const images = await Promise.all(getHeroPortraitVariantUrls(url).map(loadImageRgba));
          return images.flatMap((img) =>
            img ? [buildHeroTemplateFromRgba(h.id, img.rgba, img.w, img.h)] : []
          );
        })
      );
      for (const heroTemplates of results) built.push(...heroTemplates);
    }

    if (built.length > 0) {
      templatesCacheRef.current = { key: cacheKey, templates: built };
    }
    return built;
  }, [heroCardImageMap, heroImageMap, heroMap, playableHeroIds, loadImageRgba]);

  const tabScanHint = isDesktop && autoTab ? 'TAB' : `TAB+${overlayState.scanShortcut || 'F8'}`;
  const tabScanKeyJa = isDesktop && autoTab ? 'TAB' : 'TAB+F8';
  const tabScanKeyEn = isDesktop && autoTab ? 'open TAB' : 'use TAB+F8';

  const applyHudScanResult = useCallback(
    (result: HudScanResult) => {
      if (!result.hudDetected) {
        setScanStatus({
          kind: 'warn',
          text: tx(
            '試合中の上部バーが検出できませんでした（ボーダーレス設定を確認）',
            'Top HUD bar not found (ensure Borderless Window mode)'
          ),
        });
        return;
      }

      const shouldKeepLocked = Boolean(lockedRoster && isSameMatchAsRoster(lockedRoster, result));
      const stageLabelJa = (st: 'early' | 'mid' | 'late') =>
        st === 'early' ? '序盤' : st === 'mid' ? '中盤' : '終盤';
      const stageLabelEn = (st: 'early' | 'mid' | 'late') =>
        st === 'early' ? 'Early' : st === 'mid' ? 'Mid' : 'Late';

      if (shouldKeepLocked && lockedRoster) {
        const merged = mergeScanIntoLockedRoster(lockedRoster, result);
        const activeRoster = merged.roster;
        knownMatchRef.current = activeRoster;
        updateStreaks(activeRoster, result.enemyStreakSlots);
        setReadNote({
          isChanged:
            Boolean(result.tabAnalysis?.tabOpen) || merged.healedCount > 0 || merged.selfUpdated,
        });
        if (merged.healedCount > 0 || merged.selfUpdated) {
          setLockedRoster(activeRoster);
          if (merged.selfUpdated && activeRoster.selfHeroId !== null) {
            setSelfHeroTouched(true);
            setSelfHeroId(activeRoster.selfHeroId);
          }
          const selfMoved = activeRoster.selfSlotIndex !== lockedRoster.selfSlotIndex;
          if (merged.healedCount > 0 || (selfMoved && enemyMode === 'lane')) {
            const refreshedEnemies =
              enemyMode === 'lane' && activeRoster.selfSlotIndex !== null
                ? getLaneEnemiesFromRoster(activeRoster, lanePairOverride)
                : getAllEnemiesFromRoster(activeRoster);
            setSelectedEnemyIds(refreshedEnemies);
          }
        }

        const healNoteJa =
          merged.healedCount > 0
            ? `・不足/ダウン枠${merged.healedCount}人を自動補完`
            : '';
        const healNoteEn =
          merged.healedCount > 0 ? ` · healed ${merged.healedCount} slot(s)` : '';

        if (result.tabAnalysis?.tabOpen) {
          const remapped = remapTabSignalsToRoster(activeRoster, result.tabAnalysis);
          // Columns hidden behind the overlay were not read, so keep what was known about them
          setTabBuildSignals((prev) => ({ ...prev, ...remapped }));
          setTabScanMeta({
            tabOpen: true,
            inferredStage: result.tabAnalysis.inferredStage,
            isPreMatch: result.isPreMatch,
          });
          const fedCount = Object.values(remapped).filter((s) => s.isFed).length;
          setScanStatus({
            kind: 'ok',
            text: tx(
              `固定構成でTABビルド更新完了（${stageLabelJa(result.tabAnalysis.inferredStage)}推定${fedCount > 0 ? `・優勢${fedCount}人` : ''}${healNoteJa}・誤認識防止中）`,
              `Updated TAB builds on locked roster (est. ${stageLabelEn(result.tabAnalysis.inferredStage)}${fedCount > 0 ? `, ${fedCount} fed` : ''}${healNoteEn})`
            ),
          });
        } else if (merged.healedCount > 0) {
          const totalCount = getAllEnemiesFromRoster(activeRoster).length;
          setScanStatus({
            kind: 'ok',
            text: tx(
              `固定構成を維持しつつ不足/ダウン枠${merged.healedCount}人を自動補完しました（敵${totalCount}/6人）`,
              `Kept locked roster & auto-healed ${merged.healedCount} slot(s) (${totalCount}/6 enemies)`
            ),
          });
        } else {
          setScanStatus({
            kind: 'info',
            text: tx(
              `試合構成を固定維持中（ビルド更新は${tabScanKeyJa}、再認識は「構成解除」→F8）`,
              `Roster locked (${tabScanKeyEn} for builds, or Unlock to rescan heroes)`
            ),
          });
        }
        return;
      }

      if (result.enemyHeroIds.length === 0) {
        setScanStatus({
          kind: 'warn',
          text: tx(
            '敵ヒーローをはっきり判別できませんでした（少し待ってもう一度スキャン）',
            'Could not clearly identify any enemy hero (wait a moment and scan again)'
          ),
        });
        return;
      }

      setReadNote({ isChanged: true });
      const isNewMatchSwitch = Boolean(lockedRoster);
      const nextRoster = createLockedMatchRoster(result);
      let resolvedSelfId = result.selfHeroId;

      if (resolvedSelfId !== null) {
        setSelfHeroTouched(true);
        setSelfHeroId(resolvedSelfId);
      } else {
        const inferredSlot = findAllySlotIndexInRoster(nextRoster, selfHeroId);
        const allyDetectedCount = (nextRoster.allySlots ?? []).filter(
          (id): id is number => id !== null && id > 0
        ).length;
        if (selfHeroId !== null && inferredSlot !== null) {
          resolvedSelfId = selfHeroId;
          nextRoster.selfHeroId = selfHeroId;
          nextRoster.selfSlotIndex = inferredSlot;
        } else if (
          isNewMatchSwitch ||
          allyDetectedCount >= 3 ||
          (selfHeroId !== null && result.enemyHeroIds.includes(selfHeroId))
        ) {
          // Clear stale previous-match self hero so we never carry over e.g. last game's Wraith
          setSelfHeroId(null);
        }
      }

      const previousMatch = knownMatchRef.current;
      if (!previousMatch || !isSameMatchAsRoster(previousMatch, result)) {
        resetPurchased();
        ownItemsRef.current = NO_OWN_ITEMS;
        updateSlotItems(NO_OWN_ITEMS);
        setMiniStage('auto');
      }
      knownMatchRef.current = nextRoster;
      updateStreaks(nextRoster, result.enemyStreakSlots);
      setLockedRoster(nextRoster);
      setLanePairOverride(null);

      const useLane = enemyMode === 'lane' && nextRoster.selfSlotIndex !== null;
      const nextEnemies = useLane
        ? getLaneEnemiesFromRoster(nextRoster)
        : getAllEnemiesFromRoster(nextRoster);
      setEnemyMode(useLane ? 'lane' : 'team');
      setSelectedEnemyIds(nextEnemies);
      setFocusedEnemyIds([]);

      if (result.tabAnalysis?.tabOpen) {
        const remapped = remapTabSignalsToRoster(nextRoster, result.tabAnalysis);
        setTabBuildSignals(remapped);
        setTabScanMeta({
          tabOpen: true,
          inferredStage: result.tabAnalysis.inferredStage,
          isPreMatch: result.isPreMatch,
        });
      } else {
        setTabBuildSignals({});
        setTabScanMeta({
          tabOpen: false,
          inferredStage: 'early',
          isPreMatch: result.isPreMatch,
        });
      }

      setGridCollapsed(true);
      setActiveTab('counter');

      const enemyCount = nextEnemies.length;
      const deadSlotCount = result.enemyMatches.filter((m) => m.isDead).length;
      const deadNoteJa =
        deadSlotCount > 0 ? `・ダウン中${deadSlotCount}人は形状判別（復活後F8で自動確定）` : '';
      const deadNoteEn =
        deadSlotCount > 0 ? ` · ${deadSlotCount} dead matched by shape (auto-refines on respawn)` : '';
      const prefixJa = isNewMatchSwitch ? '新試合を検出・' : '';
      const prefixEn = isNewMatchSwitch ? 'New match detected · ' : '';

      if (result.tabAnalysis?.tabOpen) {
        const fedCount = result.tabAnalysis.enemySignals.filter((s) => s.isFed).length;
        setScanStatus({
          kind: 'ok',
          text: tx(
            `${prefixJa}構成固定＆TABビルド解析完了（敵${enemyCount}人・${stageLabelJa(result.tabAnalysis.inferredStage)}推定${fedCount > 0 ? `・優勢${fedCount}人` : ''}${deadNoteJa}）`,
            `${prefixEn}Locked roster + TAB scan (${enemyCount} enemies, est. ${stageLabelEn(result.tabAnalysis.inferredStage)}${fedCount > 0 ? `, ${fedCount} fed` : ''}${deadNoteEn})`
          ),
        });
      } else if (result.isPreMatch) {
        setScanStatus({
          kind: 'ok',
          text:
            resolvedSelfId !== null
              ? tx(
                  `${prefixJa}開始前HUDから敵${enemyCount}人＋自キャラを構成固定！`,
                  `${prefixEn}Pre-match roster locked (${enemyCount} enemies + your hero)`
                )
              : tx(
                  `${prefixJa}開始前HUDから敵${enemyCount}人を構成固定（自キャラは上から選択）`,
                  `${prefixEn}Pre-match roster locked (${enemyCount} enemies)`
                ),
        });
      } else if (resolvedSelfId !== null) {
        setScanStatus({
          kind: 'ok',
          text: tx(
            `${prefixJa}敵${enemyCount}人＋自キャラを構成固定（以降は${tabScanKeyJa}でビルドのみ更新${deadNoteJa}）`,
            `${prefixEn}Locked ${enemyCount} enemies + your hero (${tabScanKeyEn} to refresh builds${deadNoteEn})`
          ),
        });
      } else {
        setScanStatus({
          kind: 'ok',
          text: tx(
            `${prefixJa}敵${enemyCount}人を構成固定（自キャラは上から選択できます${deadNoteJa}）`,
            `${prefixEn}Locked ${enemyCount} enemies (select your hero above${deadNoteEn})`
          ),
        });
      }
    },
    [
      enemyMode,
      lanePairOverride,
      lockedRoster,
      resetPurchased,
      selfHeroId,
      setMiniStage,
      tabScanKeyEn,
      tabScanKeyJa,
      tx,
      updateSlotItems,
      updateStreaks,
    ]
  );

  const applyHudScanFromStrip = useCallback(
    async (
      stripRgba: Uint8Array,
      width: number,
      height: number,
      captureNextFrame?: () => Promise<Uint8Array>
    ) => {
      const templates = await ensureTemplatesLoaded();
      if (templates.length === 0) {
        setScanStatus({
          kind: 'err',
          text: tx(
            '公式ヒーロー画像の読み込みに失敗しました（ネットワーク接続を確認）',
            'Failed to load hero portrait assets for matching'
          ),
        });
        return;
      }

      const firstScan = matchHudPortraits({ stripRgba, width, height, templates });
      const frames = [firstScan];
      if (captureNextFrame && firstScan.hudDetected && !isClearHudScan(firstScan)) {
        // Unclear first frame: look twice more and let the majority decide each slot
        try {
          while (frames.length < 3) {
            frames.push(
              matchHudPortraits({
                stripRgba: await captureNextFrame(),
                width,
                height,
                templates,
                alignment: firstScan.alignment,
              })
            );
          }
        } catch {
          // Use the frames captured so far
        }
      }
      const result = combineHudScans(frames);
      applyHudScanResult(result);
    },
    [applyHudScanResult, ensureTemplatesLoaded, tx]
  );

  const analyzeImageBlob = useCallback(
    async (blob: Blob) => {
      if (isScanningRef.current) return;
      isScanningRef.current = true;
      setIsScanning(true);
      setScanStatus({
        kind: 'info',
        text: tx('スクリーンショットを解析中...', 'Analyzing screenshot...'),
      });

      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Failed to read image file'));
          reader.readAsDataURL(blob);
        });
        const img = await loadImageRgba(dataUrl);
        if (!img) {
          throw new Error(tx('画像のデコードに失敗しました', 'Could not decode image'));
        }
        const strip = cropCanonicalStripFromFullRgba(img.rgba, img.w, img.h);
        await applyHudScanFromStrip(strip, HUD_CANON_W, HUD_CANON_H);
        const slots = cropItemSlots(img.rgba, img.w, img.h);
        if (slots && knownMatchRef.current) {
          const { width, height } = SLOT_AREA;
          const read = readOwnItems(slots, width, height, await loadIconTemplates());
          // One image is all there is, so it counts twice
          const first = addOwnItemsRead(NO_OWN_ITEMS, read).state;
          const { state, owned } = addOwnItemsRead(first, read);
          updatePurchasedFromScreen(owned);
          updateSlotItems(state);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setScanStatus({
          kind: 'err',
          text: tx(`解析失敗: ${msg}`, `Analysis failed: ${msg}`),
        });
      } finally {
        isScanningRef.current = false;
        setIsScanning(false);
      }
    },
    [updatePurchasedFromScreen, updateSlotItems, applyHudScanFromStrip, loadImageRgba, tx]
  );

  const handleScanHud = useCallback(async () => {
    if (isScanningRef.current) return;
    if (!isDesktop) {
      // Try one-click clipboard image read first (no Explorer dialog needed).
      if (typeof navigator !== 'undefined' && navigator.clipboard?.read) {
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const imgType = item.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await item.getType(imgType);
              await analyzeImageBlob(blob);
              return;
            }
          }
          setScanStatus({
            kind: 'warn',
            text: tx(
              'クリップボードに画像がありません（Win+Shift+S 後に Ctrl+V またはファイル選択）',
              'No image in clipboard (copy a screenshot & press Ctrl+V, or choose a file)'
            ),
          });
        } catch {
          // Permission denied or unsupported browser — fall back to file picker.
        }
      }
      fileInputRef.current?.click();
      return;
    }

    isScanningRef.current = true;
    setIsScanning(true);
    setScanStatus({
      kind: 'info',
      text: tx('上部バーをスキャン中...', 'Scanning top HUD bar...'),
    });

    try {
      const strip = await captureHudTopStrip();
      const rgba = decodeBase64ToBytes(strip.rgbaBase64);
      await applyHudScanFromStrip(rgba, strip.width, strip.height, async () =>
        decodeBase64ToBytes((await captureHudTopStrip()).rgbaBase64)
      );
      if (!overlayState.visible && !overlayState.counterVisible) {
        void toggleOverlayVisible();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setScanStatus({
        kind: 'err',
        text: tx(`スキャン失敗: ${msg}`, `Scan failed: ${msg}`),
      });
    } finally {
      isScanningRef.current = false;
      setIsScanning(false);
    }
  }, [analyzeImageBlob, applyHudScanFromStrip, isDesktop, overlayState.counterVisible, overlayState.visible, tx]);

  const handleScreenshotFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      await analyzeImageBlob(file);
    },
    [analyzeImageBlob]
  );

  // Instant Ctrl+V screenshot paste anywhere inside the overlay window
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void analyzeImageBlob(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [analyzeImageBlob]);

  const handleDropImage = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('image/')) {
        e.preventDefault();
        void analyzeImageBlob(file);
      }
    },
    [analyzeImageBlob]
  );

  const handleScanHudRef = useRef(handleScanHud);
  useEffect(() => {
    handleScanHudRef.current = handleScanHud;
  }, [handleScanHud]);

  useEffect(() => {
    if (!isDesktop) return;
    let disposed = false;
    let unlistenScan: (() => void) | null = null;
    void listenOverlayScanHud(() => {
      void handleScanHudRef.current();
    }).then((fn) => {
      if (disposed) fn();
      else unlistenScan = fn;
    });
    return () => {
      disposed = true;
      if (unlistenScan) unlistenScan();
    };
  }, [isDesktop]);

  // Marks the items in the player's own slots as bought. Anything unclear is left out.
  const readOwnItemSlots = useCallback(async () => {
    ticksToOwnItemsRef.current -= 1;
    if (!autoItems || !knownMatchRef.current || ticksToOwnItemsRef.current > 0) return;
    ticksToOwnItemsRef.current = OVERLAY_OWN_ITEMS_TICKS;
    const slots = await captureItemSlotsIfInGame();
    if (!slots) return;
    const match = knownMatchRef.current;
    const read = readOwnItems(
      decodeBase64ToBytes(slots.rgbaBase64),
      slots.width,
      slots.height,
      await loadIconTemplates()
    );
    // A new match may have been found while the icons were loading
    if (match !== knownMatchRef.current) return;
    // Items change hands quickly in the shop, so it is watched on every tick
    if (read.isShopOpen) ticksToOwnItemsRef.current = 0;
    const { state, owned, changed, givenUp } = addOwnItemsRead(ownItemsRef.current, read);
    ownItemsRef.current = state;
    updateSlotItems(state);
    if (owned.length > 0 || changed.length > 0) {
      updatePurchasedFromScreen(owned, changed, givenUp);
    }
  }, [updatePurchasedFromScreen, updateSlotItems, autoItems]);

  // Runs while Deadlock is in front. Locks the roster and shows the overlay once per new match
  // (hiding the overlay or unlocking the roster during that match is respected), and reads the
  // enemy builds whenever the TAB scoreboard is on screen.
  const handleAutoTick = useCallback(async () => {
    if ((!autoShow && !autoTab) || isScanningRef.current || isAutoCheckingRef.current) return;
    ticksToMatchCheckRef.current -= 1;
    const isMatchCheckDue = ticksToMatchCheckRef.current <= 0;
    const alignment = hudAlignmentRef.current;
    const canReadTab = autoTab && alignment !== null;
    if (!isMatchCheckDue && !canReadTab) return;

    isAutoCheckingRef.current = true;
    try {
      const strip = await captureHudIfInGame();
      if (!strip) return;
      const stripRgba = decodeBase64ToBytes(strip.rgbaBase64);
      const { width, height, coveredX } = strip;

      let wantsTabRead = false;
      if (canReadTab) {
        if (!isTabScoreboardOpen(stripRgba, width, height, alignment)) tabReadsRef.current = 0;
        else wantsTabRead = tabReadsRef.current < OVERLAY_TAB_READS_PER_OPEN;
      }
      if (!isMatchCheckDue && !wantsTabRead) return;
      if (wantsTabRead) tabReadsRef.current += 1;

      const templates = await ensureTemplatesLoaded();
      if (templates.length === 0) return;
      const scan = matchHudPortraits({ stripRgba, width, height, templates, coveredX });
      if (scan.hudDetected) {
        hudAlignmentRef.current = scan.alignment ?? null;
        missedChecksRef.current = 0;
      } else {
        missedChecksRef.current += 1;
        if (missedChecksRef.current >= OVERLAY_MISSED_CHECKS_BEFORE_MENU) {
          hudAlignmentRef.current = null;
        }
        ticksToMatchCheckRef.current = OVERLAY_MATCH_CHECK_TICKS_IN_MENU;
        return;
      }
      // A manual scan that started meanwhile takes priority
      if (isScanningRef.current) return;

      const known = knownMatchRef.current;
      if (wantsTabRead && canApplyTabScan(lockedRoster, scan)) {
        const frames = [scan];
        // Without a lineup yet, look twice more and let the majority decide, like the scan button
        while (!lockedRoster && !isClearHudScan(scan) && frames.length < 3) {
          const next = await captureHudIfInGame();
          if (!next) break;
          frames.push(
            matchHudPortraits({
              stripRgba: decodeBase64ToBytes(next.rgbaBase64),
              width: next.width,
              height: next.height,
              templates,
              alignment: scan.alignment,
              coveredX: next.coveredX,
            })
          );
        }
        if (isScanningRef.current) return;
        const voted = combineHudScans(frames);
        // The vote can leave no enemy at all; the next reading tries again
        if (!lockedRoster && voted.enemyHeroIds.length === 0) return;
        applyHudScanResultRef.current(voted);
        if (autoShow && !(known && isSameMatchAsRoster(known, voted))) {
          await showOverlayWithoutFocus();
        }
        return;
      }
      if (!isMatchCheckDue) return;

      if (!autoShow || (known && isSameMatchAsRoster(known, scan))) {
        ticksToMatchCheckRef.current = OVERLAY_MATCH_CHECK_TICKS_IN_KNOWN_MATCH;
        if (known && isSameMatchAsRoster(known, scan)) updateStreaks(known, scan.enemyStreakSlots);
        if (
          lockedRoster &&
          isConfidentMatchScan(scan) &&
          isSameMatchAsRoster(lockedRoster, scan)
        ) {
          const { healedCount, selfUpdated } = mergeScanIntoLockedRoster(lockedRoster, scan);
          if (healedCount > 0 || selfUpdated) applyHudScanResultRef.current(scan);
        }
        return;
      }
      ticksToMatchCheckRef.current = OVERLAY_MATCH_CHECK_TICKS;
      if (!isConfidentMatchScan(scan)) return;
      applyHudScanResultRef.current(scan);
      await showOverlayWithoutFocus();
    } catch {
      // The next tick tries again
    } finally {
      isAutoCheckingRef.current = false;
    }
  }, [autoShow, autoTab, ensureTemplatesLoaded, lockedRoster, updateStreaks]);

  const handleTick = useCallback(async () => {
    await handleAutoTick();
    await readOwnItemSlots().catch(() => {
      // The next tick tries again
    });
  }, [handleAutoTick, readOwnItemSlots]);

  const applyHudScanResultRef = useRef(applyHudScanResult);
  const handleTickRef = useRef(handleTick);
  useEffect(() => {
    applyHudScanResultRef.current = applyHudScanResult;
    handleTickRef.current = handleTick;
  }, [applyHudScanResult, handleTick]);

  useEffect(() => {
    if (!isDesktop) return;
    let disposed = false;
    let unlistenTick: (() => void) | null = null;
    void listenOverlayAutoTick(() => {
      void handleTickRef.current();
    }).then((fn) => {
      if (disposed) fn();
      else unlistenTick = fn;
    });
    return () => {
      disposed = true;
      if (unlistenTick) unlistenTick();
    };
  }, [isDesktop]);

  const handleAutoShowChange = useCallback((enabled: boolean) => {
    setAutoShow(enabled);
    saveOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_SHOW_KEY, enabled);
  }, []);

  const handleAutoTabChange = useCallback((enabled: boolean) => {
    setAutoTab(enabled);
    saveOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_TAB_KEY, enabled);
  }, []);

  const handleAutoItemsChange = useCallback((enabled: boolean) => {
    setAutoItems(enabled);
    saveOverlayAutoSetting(DESKTOP_OVERLAY_AUTO_ITEMS_KEY, enabled);
  }, []);

  const handleToggleEnemy = useCallback(
    (heroId: number) => {
      const exists = selectedEnemyIds.includes(heroId);
      const next = exists
        ? selectedEnemyIds.filter((id) => id !== heroId)
        : selectedEnemyIds.length >= maxSelect
          ? [...selectedEnemyIds.slice(1), heroId]
          : [...selectedEnemyIds, heroId];
      setSelectedEnemyIds(next);

      if (lockedRoster && enemyMode === 'team') {
        const nextSlots: (number | null)[] = [...lockedRoster.enemySlots];
        const nextConfs: number[] = lockedRoster.slotConfidences
          ? [...lockedRoster.slotConfidences]
          : Array(6).fill(0.8);
        const nextDead: boolean[] = lockedRoster.slotFromDead
          ? [...lockedRoster.slotFromDead]
          : Array(6).fill(false);
        const existingIdx = nextSlots.indexOf(heroId);
        if (exists && existingIdx >= 0) {
          nextSlots[existingIdx] = null;
          nextConfs[existingIdx] = 0;
          nextDead[existingIdx] = false;
        } else if (!exists && existingIdx < 0) {
          const emptyIdx = nextSlots.indexOf(null);
          const targetIdx = emptyIdx >= 0 ? emptyIdx : nextSlots.length - 1;
          nextSlots[targetIdx] = heroId;
          nextConfs[targetIdx] = 1;
          nextDead[targetIdx] = false;
        }
        setLockedRoster({
          ...lockedRoster,
          enemySlots: nextSlots,
          slotConfidences: nextConfs,
          slotFromDead: nextDead,
        });
      }
    },
    [enemyMode, lockedRoster, maxSelect, selectedEnemyIds]
  );

  const handleSwitchMode = useCallback(
    (mode: 'team' | 'lane') => {
      setEnemyMode(mode);
      setFocusedEnemyIds([]);
      if (lockedRoster) {
        if (mode === 'lane') {
          setSelectedEnemyIds(getLaneEnemiesFromRoster(lockedRoster, activeLanePair));
        } else {
          setSelectedEnemyIds(getAllEnemiesFromRoster(lockedRoster));
        }
      } else if (mode === 'lane') {
        setSelectedEnemyIds((prev) => prev.slice(0, 2));
      }
    },
    [activeLanePair, lockedRoster]
  );

  const handleSelectLanePair = useCallback(
    (pair: 0 | 1 | 2) => {
      setLanePairOverride(pair);
      setEnemyMode('lane');
      setFocusedEnemyIds([]);
      if (lockedRoster) {
        setSelectedEnemyIds(getLaneEnemiesFromRoster(lockedRoster, pair));
      }
    },
    [lockedRoster]
  );

  const handleUnlockRoster = useCallback(() => {
    setLockedRoster(null);
    setLanePairOverride(null);
    setScanStatus({
      kind: 'info',
      text: tx(
        '構成固定を解除しました（次のスキャンでキャラを再認識します）',
        'Roster unlocked (next scan will re-detect heroes)'
      ),
    });
  }, [tx]);

  const handleToggleFocusEnemy = useCallback((heroId: number) => {
    setFocusedEnemyIds((prev) =>
      prev.includes(heroId) ? prev.filter((id) => id !== heroId) : [...prev, heroId]
    );
  }, []);

  const handleApplySizePreset = useCallback(
    (preset: OverlaySizePreset) => {
      const target = OVERLAY_SIZE_PRESETS[preset];
      saveOverlaySizePreference(target.width, target.height);
      // The preset is now the folded size, so opening the lineup must not add height on top
      if (loadOverlayLineupFold() !== null) saveOverlayLineupFold(0);
      saveOverlayLineupOpened(null);
      if (isDesktop) {
        void setOverlayWindowSize(target.width, target.height);
      } else {
        setPreviewSize({ width: target.width, height: target.height });
      }
    },
    [isDesktop]
  );

  const handleResizeHandlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>, direction: ResizeDirection) => {
      if (overlayState.clickThrough) return;
      e.preventDefault();
      e.stopPropagation();

      if (isDesktop) {
        void startOverlayResizeDragging(direction);
        return;
      }

      // Smooth browser-preview resizing
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = previewSize.width;
      const startH = previewSize.height;
      const hasEast = direction.includes('East');
      const hasWest = direction.includes('West');
      const hasSouth = direction.includes('South');
      const hasNorth = direction.includes('North');

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const nextW = hasEast ? startW + dx : hasWest ? startW - dx : startW;
        const nextH = hasSouth ? startH + dy : hasNorth ? startH - dy : startH;
        setPreviewSize(clampOverlaySize(nextW, nextH));
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const nextW = hasEast ? startW + dx : hasWest ? startW - dx : startW;
        const nextH = hasSouth ? startH + dy : hasNorth ? startH - dy : startH;
        const clamped = clampOverlaySize(nextW, nextH);
        setPreviewSize(clamped);
        saveOverlaySizePreference(clamped.width, clamped.height);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [isDesktop, overlayState.clickThrough, previewSize.height, previewSize.width]
  );

  const resizeOverlayHeight = useCallback(
    (nextHeight: number) => {
      if (isDesktop) {
        void setOverlayWindowSize(window.innerWidth, nextHeight);
        return;
      }
      setPreviewSize((prev) => {
        const next = clampOverlaySize(prev.width, nextHeight);
        saveOverlaySizePreference(next.width, next.height);
        return next;
      });
    },
    [isDesktop]
  );

  const handleFoldLineup = useCallback(() => {
    openLineupHeightRef.current = lineupRef.current?.offsetHeight ?? null;
    setLineupFolded(true);
  }, []);

  const handleOpenLineup = useCallback(() => {
    const height = isDesktop ? window.innerHeight : previewSize.height;
    const removed = loadOverlayLineupFold() ?? 0;
    saveOverlayLineupFold(null);
    saveOverlayLineupOpened({
      folded: height,
      open: removed > 0 ? clampOverlaySize(0, height + removed).height : height,
    });
    setLineupFolded(false);
    if (removed > 0) resizeOverlayHeight(height + removed);
  }, [isDesktop, previewSize.height, resizeOverlayHeight]);

  // Give the space freed by folding back to the game instead of stretching the item list
  useLayoutEffect(() => {
    const openHeight = openLineupHeightRef.current;
    if (!lineupFolded || openHeight === null || !lineupRef.current) return;
    openLineupHeightRef.current = null;
    const height = isDesktop ? window.innerHeight : previewSize.height;
    const freed = Math.max(0, openHeight - lineupRef.current.offsetHeight);
    const nextHeight = getFoldedOverlayHeight(height, freed, loadOverlayLineupOpened());
    saveOverlayLineupOpened(null);
    saveOverlayLineupFold(Math.max(0, height - nextHeight));
    if (nextHeight < height) resizeOverlayHeight(nextHeight);
  }, [isDesktop, lineupFolded, previewSize.height, resizeOverlayHeight]);

  const handleOpacityChange = useCallback((nextVal: number) => {
    setOpacity(nextVal);
    publishSharedValue(DESKTOP_OVERLAY_OPACITY_KEY, String(nextVal));
  }, []);

  const handleToggleLock = useCallback(() => {
    void setOverlayClickThrough(!overlayState.clickThrough);
  }, [overlayState.clickThrough]);

  const handleHide = useCallback(() => {
    void setOverlayVisible(false);
  }, []);

  const handleShortcutKeyDown = useCallback(
    (
      e: React.KeyboardEvent<HTMLInputElement>,
      _field: 'toggle' | 'lock' | 'scan',
      setter: (val: string) => void
    ) => {
      if (e.key === 'Tab') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRecordingField(null);
        e.currentTarget.blur();
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        setter('');
        setHotkeyMessage(null);
        return;
      }
      const combo = formatKeyboardEventToShortcut({
        key: e.key,
        code: e.code,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey,
      });
      if (combo) {
        setter(combo);
        setHotkeyMessage(null);
        setRecordingField(null);
        e.currentTarget.blur();
      }
    },
    []
  );

  const handleSaveHotkeys = useCallback(
    async (override?: { toggle: string; lock: string; scan: string }) => {
      const t = (override?.toggle ?? toggleDraft).trim();
      const l = (override?.lock ?? lockDraft).trim();
      const s = (override?.scan ?? scanDraft).trim();

      const nonEmptyPairs: [string, string][] = [
        [t, 'toggle'],
        [l, 'lock'],
        [s, 'scan'],
      ].filter(([v]) => v.length > 0) as [string, string][];
      const seen = new Set<string>();
      for (const [val] of nonEmptyPairs) {
        const key = val.toLowerCase();
        if (seen.has(key)) {
          setHotkeyMessage({
            kind: 'err',
            text: tx(
              '同じホットキーを複数の操作に割り当てることはできません',
              'Each action must use a different shortcut'
            ),
          });
          return;
        }
        seen.add(key);
      }

      setIsSavingHotkeys(true);
      setHotkeyMessage(null);
      try {
        const nextState = await setOverlayShortcuts(t, l, s);
        setOverlayState(nextState);
        try {
          window.localStorage.setItem(DESKTOP_OVERLAY_TOGGLE_KEY, nextState.toggleShortcut);
          window.localStorage.setItem(DESKTOP_OVERLAY_LOCK_KEY, nextState.lockShortcut);
          window.localStorage.setItem(DESKTOP_OVERLAY_SCAN_KEY, nextState.scanShortcut);
        } catch {
          // ignore storage errors
        }
        if (nextState.shortcutsError) {
          setHotkeyMessage({ kind: 'err', text: nextState.shortcutsError });
        } else {
          setHotkeyMessage({
            kind: 'ok',
            text: tx('ホットキーを保存しました', 'Hotkeys saved'),
          });
        }
      } catch (err) {
        setHotkeyMessage({
          kind: 'err',
          text: err instanceof Error ? err.message : String(err),
        });
      } finally {
        setIsSavingHotkeys(false);
      }
    },
    [lockDraft, scanDraft, toggleDraft, tx]
  );

  const handleResetDefaultHotkeys = useCallback(() => {
    setToggleDraft(DEFAULT_OVERLAY_TOGGLE_SHORTCUT);
    setLockDraft(DEFAULT_OVERLAY_LOCK_SHORTCUT);
    setScanDraft(DEFAULT_OVERLAY_SCAN_SHORTCUT);
    void handleSaveHotkeys({
      toggle: DEFAULT_OVERLAY_TOGGLE_SHORTCUT,
      lock: DEFAULT_OVERLAY_LOCK_SHORTCUT,
      scan: DEFAULT_OVERLAY_SCAN_SHORTCUT,
    });
  }, [handleSaveHotkeys]);

  const handleResetPosition = useCallback(() => {
    void resetOverlayPosition().then((st) => {
      setOverlayState(st);
      setHotkeyMessage({
        kind: 'ok',
        text: tx('ウィンドウ位置をリセットしました', 'Overlay position reset'),
      });
    });
  }, [tx]);

  const handleTogglePinned = useCallback(() => {
    setLessonPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DESKTOP_OVERLAY_PINNED_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSaveCustomNote = useCallback(() => {
    const trimmed = noteDraft.trim();
    setCustomNote(trimmed);
    setEditingNote(false);
    try {
      window.localStorage.setItem(DESKTOP_OVERLAY_CUSTOM_NOTE_KEY, trimmed);
    } catch {
      // ignore
    }
  }, [noteDraft]);

  const activeSelfHero = selfHeroId ? heroById.get(selfHeroId) || null : null;
  const displayedReflection =
    customNote.trim() ||
    (isEn ? snapshot?.reflectionEn : snapshot?.reflectionJa) ||
    null;
  const displayedReflectionSource = customNote.trim()
    ? tx('カスタムメモ', 'Custom Note')
    : (isEn ? snapshot?.reflectionSourceEn : snapshot?.reflectionSourceJa) || null;

  const meterColor = (key: 'heal' | 'cc' | 'spirit' | 'weapon') => {
    if (key === 'heal') return 'bg-dl-vitality';
    if (key === 'cc') return 'bg-dl-amberLight';
    if (key === 'spirit') return 'bg-dl-spirit';
    return 'bg-dl-danger';
  };

  const activePreset: OverlaySizePreset | null = isDesktop
    ? null
    : (['sm', 'md', 'lg'] as const).find(
        (key) =>
          Math.abs(previewSize.width - OVERLAY_SIZE_PRESETS[key].width) <= 8 &&
          Math.abs(previewSize.height - OVERLAY_SIZE_PRESETS[key].height) <= 8
      ) || null;

  const filterPills: { key: OverlayThreatFilter; label: string }[] = [
    { key: 'all', label: tx('すべて', 'All') },
    { key: 'heal', label: tx('回復', 'Heal') },
    { key: 'weapon', label: tx('銃', 'Gun') },
    { key: 'spirit', label: tx('スピリット', 'Spirit') },
    { key: 'cc', label: 'CC' },
    { key: 'melee', label: tx('近接', 'Melee') },
    { key: 'tank', label: tx('タンク', 'Tank') },
    { key: 'mobility', label: tx('対空・機動', 'Air/Dive') },
  ];

  const buildLeanBadge = (lean?: string) => {
    if (lean === 'weapon') {
      return {
        label: tx('武器', 'Gun'),
        longLabel: tx('武器ビルド', 'Gun Build'),
        title: tx(
          'TABスキャン判定: 武器（銃）アイテム多めの構成',
          'TAB scan: Weapon-heavy build'
        ),
        cls: 'bg-dl-weapon/25 text-dl-weapon border-dl-weapon/50',
      };
    }
    if (lean === 'spirit') {
      return {
        label: tx('スピリット', 'Spirit'),
        longLabel: tx('スピリット', 'Spirit'),
        title: tx(
          'TABスキャン判定: スピリット（紫）アイテム多めの構成',
          'TAB scan: Spirit-heavy build'
        ),
        cls: 'bg-dl-spirit/25 text-dl-spirit border-dl-spirit/50',
      };
    }
    if (lean === 'vitality') {
      return {
        label: tx('耐久', 'Vital'),
        longLabel: tx('耐久ビルド', 'Vitality'),
        title: tx(
          'TABスキャン判定: 耐久・体力（緑）アイテム多めの構成',
          'TAB scan: Vitality-heavy build'
        ),
        cls: 'bg-dl-vitality/25 text-dl-vitality border-dl-vitality/50',
      };
    }
    if (lean === 'hybrid') {
      return {
        label: tx('バランス', 'Hybrid'),
        longLabel: tx('バランス型', 'Hybrid'),
        title: tx(
          'TABスキャン判定: 複数カテゴリを均等に積んだ構成',
          'TAB scan: Balanced / hybrid build'
        ),
        cls: 'bg-slate-600/40 text-slate-200 border-slate-500/50',
      };
    }
    return null;
  };

  const laneColorMeta = (color: LaneColorKey) => {
    if (color === 'yellow') {
      return {
        label: tx('黄', 'Y'),
        dot: 'bg-amber-400',
        activeCls: 'border-amber-400/80 bg-amber-400/20 text-amber-200',
      };
    }
    if (color === 'blue') {
      return {
        label: tx('青', 'B'),
        dot: 'bg-sky-400',
        activeCls: 'border-sky-400/80 bg-sky-400/20 text-sky-200',
      };
    }
    return {
      label: tx('緑', 'G'),
      dot: 'bg-emerald-400',
      activeCls: 'border-emerald-400/80 bg-emerald-400/20 text-emerald-200',
    };
  };

  const stageTabs: { key: OverlayGameStage; label: string; sub?: string }[] = [
    { key: 'all', label: tx('序→中→終', 'All') },
    { key: 'early', label: tx('序盤', 'Early'), sub: '〜1.6k' },
    { key: 'mid', label: tx('中盤', 'Mid'), sub: '3.2k' },
    { key: 'late', label: tx('終盤', 'Late'), sub: '6.4k' },
  ];

  const stageAccent = (stage: OverlayItemStage) => {
    if (stage === 'early') {
      return {
        dot: 'bg-dl-vitality',
        badge: 'border-dl-vitality/45 bg-dl-vitality/15 text-dl-vitality',
        text: 'text-dl-vitality',
      };
    }
    if (stage === 'mid') {
      return {
        dot: 'bg-dl-amber',
        badge: 'border-dl-amber/45 bg-dl-amber/15 text-dl-amberLight',
        text: 'text-dl-amberLight',
      };
    }
    return {
      dot: 'bg-dl-spirit',
      badge: 'border-dl-spirit/45 bg-dl-spirit/15 text-dl-spirit',
      text: 'text-dl-spirit',
    };
  };

  const focusedNames = focusedEnemyIds
    .map((id) => heroById.get(id))
    .filter((h): h is OverlayHeroOption => Boolean(h))
    .map((h) => (isEn ? h.en : h.ja));

  const scanKeyNote = overlayState.scanShortcut ? tx(`（${overlayState.scanShortcut}）`, ` (${overlayState.scanShortcut})`) : '';
  const scanTip = isDesktop
    ? tx(`スキャンする${scanKeyNote}`, `Scan${scanKeyNote}`)
    : tx(
        'スクショを貼り付けてスキャンする（Ctrl+V・ドラッグ・ファイル選択も可）',
        'Scan a pasted screenshot (Ctrl+V, drag & drop, or file select)'
      );
  const scanStatusBanner = scanStatus && (
    <div
      className={`rounded-md border px-2 py-1 text-[12px] flex items-center justify-between gap-2 shrink-0 ${
        scanStatus.kind === 'ok'
          ? 'border-dl-vitality/45 bg-dl-vitality/10 text-dl-vitality'
          : scanStatus.kind === 'warn'
            ? 'border-dl-amber/50 bg-dl-amber/10 text-dl-amberLight'
            : scanStatus.kind === 'err'
              ? 'border-dl-danger/50 bg-dl-danger/10 text-dl-danger'
              : 'border-dl-spirit/45 bg-dl-spirit/10 text-dl-spirit'
      }`}
    >
      <span className="truncate">{scanStatus.text}</span>
      <button
        type="button"
        onClick={() => setScanStatus(null)}
        className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );

  return (
    <div
      className={`h-screen w-screen p-1 select-none ${
        isDesktop ? '' : 'flex items-start justify-center bg-dl-bg/95 overflow-auto p-3'
      }`}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={handleDropImage}
    >
      <div
        style={{
          opacity,
          ...(isDesktop
            ? undefined
            : {
                width: `${previewSize.width}px`,
                height: `${previewSize.height}px`,
                maxWidth: '100%',
              }),
        }}
        className={`relative rounded-xl border bg-dl-bg/95 text-slate-100 shadow-2xl flex flex-col overflow-hidden transition-opacity duration-150 shrink-0 ${
          isDesktop ? 'h-full w-full' : ''
        } ${overlayState.clickThrough ? 'border-dl-spirit/65' : 'border-dl-border'}`}
      >
        {/* Drag Titlebar */}
        <header
          data-tauri-drag-region
          className="flex items-center justify-between gap-2 px-3 py-2 bg-dl-panel border-b border-dl-border cursor-move shrink-0"
        >
          <div data-tauri-drag-region className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                overlayState.clickThrough ? 'bg-dl-spirit' : 'bg-dl-amber'
              }`}
            />
            <span data-tauri-drag-region className="text-read font-bold tracking-wide truncate">
              DLAZ<span className="hidden min-[350px]:inline"> Overlay</span>
            </span>
            {isDesktop && (
              <span
                data-tauri-drag-region
                className="px-1.5 py-0.5 rounded bg-dl-card border border-dl-border text-[11px] font-mono text-slate-300 shrink-0"
              >
                v{appVersion}
              </span>
            )}
            {overlayState.clickThrough && (
              <span className="px-1.5 py-0.5 rounded bg-dl-spirit/20 border border-dl-spirit/45 text-[11px] font-semibold text-dl-spirit shrink-0">
                {tx('透過中', 'Locked')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-tip={tx('サイズ・透明度', 'Size & Opacity')}
              aria-label={tx('サイズ・透明度', 'Size & Opacity')}
              onClick={() => {
                setShowOpacitySlider((v) => !v);
                setShowHotkeySettings(false);
              }}
              className={`p-1 rounded hover:bg-dl-card transition cursor-pointer ${
                showOpacitySlider ? 'text-dl-amberLight' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              id="btn-overlay-hotkey-settings"
              type="button"
              aria-expanded={showHotkeySettings}
              aria-controls="overlay-hotkey-settings-panel"
              data-tip={tx('設定（ホットキー変更）', 'Settings (Hotkeys)')}
              aria-label={tx('設定（ホットキー変更）', 'Settings (Hotkeys)')}
              onClick={() => {
                setShowHotkeySettings((v) => !v);
                setShowOpacitySlider(false);
                setHotkeyMessage(null);
              }}
              className={`relative p-1 rounded hover:bg-dl-card transition cursor-pointer ${
                showHotkeySettings
                  ? 'text-dl-amberLight bg-dl-card'
                  : overlayState.shortcutsError
                    ? 'text-dl-danger'
                    : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              {overlayState.shortcutsError && (
                <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-dl-danger" />
              )}
            </button>
            <button
              type="button"
              data-tip={tx('クリック透過切替', 'Toggle Click-Through')}
              aria-label={tx('クリック透過切替', 'Toggle Click-Through')}
              onClick={handleToggleLock}
              className={`p-1 rounded hover:bg-dl-card transition cursor-pointer ${
                overlayState.clickThrough
                  ? 'text-dl-spirit'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {overlayState.clickThrough ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              data-tip={tx('カウンターの小さい窓を表示 / 非表示', 'Show / hide the small counter window')}
              aria-label={tx('カウンターの小さい窓を表示 / 非表示', 'Show / hide the small counter window')}
              aria-pressed={overlayState.counterVisible}
              onClick={() => void setCounterVisible(!overlayState.counterVisible)}
              className={`p-1 rounded hover:bg-dl-card transition cursor-pointer ${
                overlayState.counterVisible
                  ? 'text-dl-amberLight'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-tip={tx('隠す', 'Hide')}
              aria-label={tx('隠す', 'Hide')}
              onClick={handleHide}
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-dl-card transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Optional Size & Opacity Bar */}
        {showOpacitySlider && (
          <div className="px-3 py-2 bg-dl-card border-b border-dl-border text-[12px] space-y-1.5 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-slate-400 shrink-0">{tx('透明度', 'Opacity')}</span>
              <input
                type="range"
                min={40}
                max={100}
                value={Math.round(opacity * 100)}
                onChange={(e) => handleOpacityChange(Number(e.target.value) / 100)}
                className="flex-1 accent-dl-amber cursor-pointer"
              />
              <span className="font-mono tabular-nums text-slate-200 w-9 text-right">
                {Math.round(opacity * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">{tx('サイズ', 'Size')}</span>
              <div className="inline-flex items-center gap-1">
                {(['sm', 'md', 'lg'] as const).map((key) => {
                  const preset = OVERLAY_SIZE_PRESETS[key];
                  const active = activePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-tip={`${preset.width} × ${preset.height}`}
                      onClick={() => handleApplySizePreset(key)}
                      className={`px-2 py-0.5 rounded border font-mono text-[12px] font-bold uppercase cursor-pointer transition ${
                        active
                          ? 'border-dl-amber bg-dl-amber text-black'
                          : 'border-dl-border bg-dl-panel text-slate-200 hover:border-dl-amber/60'
                      }`}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-500 truncate">
                {tx('枠ドラッグでも調整可', 'or drag border')}
              </span>
            </div>
          </div>
        )}

        {/* Collapsible Hotkey Settings Panel */}
        {showHotkeySettings && (
          <div
            id="overlay-hotkey-settings-panel"
            className="px-3 py-2.5 bg-dl-card border-b border-dl-border text-[12px] space-y-2 shrink-0"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-100">
                <Keyboard className="w-3.5 h-3.5 text-dl-amberLight shrink-0" />
                <span>{tx('ホットキー設定', 'Hotkey Settings')}</span>
              </div>
              <button
                type="button"
                aria-label={tx('閉じる', 'Close')}
                onClick={() => {
                  setShowHotkeySettings(false);
                  setRecordingField(null);
                }}
                className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-dl-panel cursor-pointer transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              {(
                [
                  {
                    field: 'toggle' as const,
                    label: tx('表示 / 非表示', 'Show / Hide'),
                    value: toggleDraft,
                    setter: setToggleDraft,
                    focusCls: 'focus:border-dl-amber',
                    activeBorder: 'border-dl-amber text-dl-amberLight',
                  },
                  {
                    field: 'lock' as const,
                    label: tx('クリック透過', 'Click-Through'),
                    value: lockDraft,
                    setter: setLockDraft,
                    focusCls: 'focus:border-dl-spirit',
                    activeBorder: 'border-dl-spirit text-dl-spirit',
                  },
                  {
                    field: 'scan' as const,
                    label: tx('HUDスキャン', 'Scan HUD'),
                    value: scanDraft,
                    setter: setScanDraft,
                    focusCls: 'focus:border-dl-vitality',
                    activeBorder: 'border-dl-vitality text-dl-vitality',
                  },
                ]
              ).map((row) => {
                const isRec = recordingField === row.field;
                return (
                  <div key={row.field} className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`overlay-hotkey-input-${row.field}`}
                      className="text-[12px] text-slate-300 whitespace-nowrap shrink-0 w-24"
                    >
                      {row.label}
                    </label>
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <input
                        id={`overlay-hotkey-input-${row.field}`}
                        type="text"
                        readOnly
                        value={isRec ? '' : row.value}
                        placeholder={
                          isRec ? tx('キーを押す...', 'Press key...') : tx('無効', 'Disabled')
                        }
                        onFocus={() => setRecordingField(row.field)}
                        onBlur={() =>
                          setRecordingField((prev) => (prev === row.field ? null : prev))
                        }
                        onKeyDown={(e) => handleShortcutKeyDown(e, row.field, row.setter)}
                        className={`w-full min-w-0 px-2 py-1 rounded bg-dl-panel border font-mono text-[12px] placeholder-slate-500 focus:outline-none cursor-pointer transition ${
                          isRec
                            ? row.activeBorder
                            : `border-dl-border text-slate-100 ${row.focusCls}`
                        }`}
                      />
                      <button
                        type="button"
                        disabled={!row.value}
                        data-tip={tx('このホットキーを無効化', 'Disable this shortcut')}
                        aria-label={tx('このホットキーを無効化', 'Disable this shortcut')}
                        onClick={() => {
                          row.setter('');
                          setHotkeyMessage(null);
                        }}
                        className="p-1 rounded border border-dl-border bg-dl-panel text-slate-400 hover:text-white hover:border-slate-500 disabled:opacity-30 cursor-pointer shrink-0 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {isDesktop && (
              <label className="flex items-center gap-1.5 text-[12px] text-slate-300 cursor-pointer">
                <input
                  id="overlay-auto-show"
                  type="checkbox"
                  checked={autoShow}
                  onChange={(e) => handleAutoShowChange(e.target.checked)}
                  className="accent-dl-amber cursor-pointer"
                />
                <span>{tx('試合が始まったら自動で表示', 'Show automatically when a match starts')}</span>
              </label>
            )}
            {isDesktop && (
              <label className="flex items-center gap-1.5 text-[12px] text-slate-300 cursor-pointer">
                <input
                  id="overlay-auto-tab"
                  type="checkbox"
                  checked={autoTab}
                  onChange={(e) => handleAutoTabChange(e.target.checked)}
                  className="accent-dl-amber cursor-pointer"
                />
                <span>{tx('TABを開いたら自動でビルド解析', 'Scan builds automatically when TAB is open')}</span>
              </label>
            )}
            {isDesktop && (
              <label className="flex items-center gap-1.5 text-[12px] text-slate-300 cursor-pointer">
                <input
                  id="overlay-auto-items"
                  type="checkbox"
                  checked={autoItems}
                  onChange={(e) => handleAutoItemsChange(e.target.checked)}
                  className="accent-dl-amber cursor-pointer"
                />
                <span>{tx('買ったアイテムを自動で候補から消す', 'Hide items automatically once bought')}</span>
              </label>
            )}

            <div className="flex items-center justify-between gap-1.5 pt-0.5">
              <div className="flex items-center gap-1">
                <button
                  id="btn-overlay-hotkey-defaults"
                  type="button"
                  disabled={isSavingHotkeys}
                  onClick={handleResetDefaultHotkeys}
                  className="px-2 py-1 rounded border border-dl-border bg-dl-panel text-[12px] text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer disabled:opacity-50 whitespace-nowrap transition"
                >
                  {tx('初期値', 'Defaults')}
                </button>
                {isDesktop && (
                  <button
                    id="btn-overlay-reset-pos"
                    type="button"
                    onClick={handleResetPosition}
                    className="px-2 py-1 rounded border border-dl-border bg-dl-panel text-[12px] text-slate-300 hover:text-white hover:border-dl-amber/60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{tx('位置リセット', 'Reset Pos')}</span>
                  </button>
                )}
              </div>
              <button
                id="btn-overlay-hotkey-save"
                type="button"
                disabled={isSavingHotkeys}
                onClick={() => void handleSaveHotkeys()}
                className="px-3 py-1 rounded bg-dl-amber hover:bg-dl-amberLight text-black font-bold text-[12px] cursor-pointer disabled:opacity-50 whitespace-nowrap transition"
              >
                {isSavingHotkeys ? tx('保存中...', 'Saving...') : tx('保存', 'Save')}
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-snug">
              {tx(
                '枠をクリックしてキーを押すだけ（Escでキャンセル・×またはBSで無効）',
                'Click a box & press keys (Esc cancels · × or Backspace disables)'
              )}
            </p>

            {(hotkeyMessage || overlayState.shortcutsError) && (
              <p
                role="status"
                className={`text-[12px] font-semibold leading-snug ${
                  hotkeyMessage?.kind === 'ok' && !overlayState.shortcutsError
                    ? 'text-emerald-400'
                    : 'text-dl-danger'
                }`}
              >
                {hotkeyMessage?.text || overlayState.shortcutsError}
              </p>
            )}
          </div>
        )}

        {/* 3-Tab Navigation */}
        <div className="flex items-center border-b border-dl-border bg-dl-panel/60 text-read shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('counter')}
            className={`flex-1 py-2 font-semibold border-b-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'counter'
                ? 'border-dl-amber text-dl-amberLight'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tx('カウンター', 'Counters')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matchup')}
            className={`flex-1 py-2 font-semibold border-b-2 transition cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1 ${
              activeTab === 'matchup'
                ? 'border-dl-danger text-rose-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>{tx('相性', 'Matchups')}</span>
            {matchupSummary && matchupSummary.hardCount > 0 && (
              <span className="px-1 rounded-full bg-dl-danger/25 border border-dl-danger/50 text-[11px] font-mono text-rose-300">
                {matchupSummary.hardCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`flex-1 py-2 font-semibold border-b-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'stats'
                ? 'border-dl-spirit text-dl-spirit'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {tx('戦績ミニ', 'Mini Stats')}
          </button>
        </div>

        {/* Body */}
        {activeTab === 'counter' ? (
          <div className="flex-1 min-h-0 flex flex-col p-2.5 gap-2 overflow-hidden text-read">
            {/* Lineup: your hero, enemies, scan, and threat meter. Folds into one row of icons. */}
            <div ref={lineupRef} className="flex flex-col gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleScreenshotFileChange(e)}
              />
              {lineupFolded ? (
                <>
                  <div className="flex items-center gap-1 min-[350px]:gap-1.5 rounded-lg border border-dl-border bg-dl-panel px-1.5 min-[350px]:px-2 py-1">
                    {activeSelfHero && (
                      <>
                        <HeroAvatar
                          heroId={activeSelfHero.id}
                          nameEn={activeSelfHero.en}
                          imageUrl={activeSelfHero.imageUrl}
                          sizeClass="w-6 h-6"
                          textClass="text-[11px]"
                        />
                        <span className="hidden min-[350px]:inline text-[11px] text-slate-500 shrink-0">vs</span>
                        <span className="min-[350px]:hidden w-px h-4 bg-slate-500 shrink-0" />
                      </>
                    )}
                    <div className="flex items-center gap-0.5 min-[350px]:gap-1 flex-1 min-w-0">
                      {selectedEnemyIds.map((eid) => {
                        const h = heroById.get(eid);
                        if (!h) return null;
                        const isFocused = focusedEnemyIds.includes(eid);
                        const label = isEn ? h.en : h.ja;
                        const ringCls = isFocused
                          ? 'ring-2 ring-dl-amber'
                          : enemyBuildSignals[eid]?.isFed
                            ? 'ring-2 ring-dl-danger'
                            : laneEnemyIdSet.has(eid)
                              ? 'ring-1 ring-sky-400'
                              : '';
                        return (
                          <button
                            key={eid}
                            type="button"
                            onClick={() => handleToggleFocusEnemy(eid)}
                            data-tip={
                              isFocused
                                ? tx(`${label} の重点絞り込みを解除`, `Remove ${label} from focus`)
                                : tx(`${label} を重点対策に絞り込む`, `Focus counters on ${label}`)
                            }
                            aria-label={
                              isFocused
                                ? tx(`${label} の重点絞り込みを解除`, `Remove ${label} from focus`)
                                : tx(`${label} を重点対策に絞り込む`, `Focus counters on ${label}`)
                            }
                            className={`rounded-md cursor-pointer transition shrink-0 ${ringCls} ${
                              focusedEnemyIds.length > 0 && !isFocused
                                ? 'opacity-55 hover:opacity-90'
                                : ''
                            }`}
                          >
                            <HeroAvatar
                              heroId={h.id}
                              nameEn={h.en}
                              imageUrl={h.imageUrl}
                              sizeClass="w-6 h-6"
                              textClass="text-[11px]"
                            />
                          </button>
                        );
                      })}
                      {unknownEnemyCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setGridCollapsed(false);
                            handleOpenLineup();
                          }}
                          data-tip={tx(
                            '判別できなかった敵です。押すと一覧から選べます',
                            'Unidentified enemy. Click to pick from the list'
                          )}
                          aria-label={tx(
                            '判別できなかった敵です。押すと一覧から選べます',
                            'Unidentified enemy. Click to pick from the list'
                          )}
                          className="h-6 px-1 rounded-md border border-dashed border-dl-amber/60 bg-dl-amber/10 text-[11px] font-bold text-dl-amberLight cursor-pointer shrink-0"
                        >
                          ?{unknownEnemyCount > 1 ? `×${unknownEnemyCount}` : ''}
                        </button>
                      )}
                      {selectedEnemyIds.length === 0 && unknownEnemyCount === 0 && (
                        <span className="text-[12px] text-slate-400 truncate">
                          {tx('敵はまだ未設定です', 'No enemies set yet')}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={() => void handleScanHud()}
                      data-tip={scanTip}
                      aria-label={tx('スキャン', 'Scan')}
                      className="p-1 rounded-md border border-dl-spirit/60 bg-dl-spirit/15 hover:bg-dl-spirit/25 text-dl-spirit shrink-0 cursor-pointer disabled:opacity-50 transition"
                    >
                      <ScanLine className={`w-3.5 h-3.5 ${isScanning ? 'animate-pulse' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenLineup}
                      data-tip={tx('構成をひらく', 'Open lineup')}
                      aria-label={tx('構成をひらく', 'Open lineup')}
                      aria-expanded={false}
                      className="px-1 min-[350px]:px-1.5 py-1 rounded-md border border-dl-border bg-dl-card text-[12px] text-slate-200 hover:border-dl-amber/50 inline-flex items-center gap-0.5 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <ChevronDown className="w-3 h-3" />
                      <span className="hidden min-[350px]:inline">{tx('構成', 'Lineup')}</span>
                    </button>
                  </div>
                  {(scanStatus?.kind === 'warn' || scanStatus?.kind === 'err') && scanStatusBanner}
                </>
              ) : (
                <>
            {/* Self Hero Filter Row */}
            <div className="flex items-center gap-2 rounded-lg border border-dl-border bg-dl-panel px-2 py-1.5 shrink-0">
              {activeSelfHero ? (
                <HeroAvatar
                  heroId={activeSelfHero.id}
                  nameEn={activeSelfHero.en}
                  imageUrl={activeSelfHero.imageUrl}
                  sizeClass="w-6 h-6"
                  textClass="text-[11px]"
                />
              ) : (
                <span className="w-6 h-6 rounded-md bg-dl-card border border-dl-border flex items-center justify-center text-[11px] text-slate-400 shrink-0">
                  ?
                </span>
              )}
              <span className="text-[12px] text-slate-400 shrink-0">
                {tx('自キャラ', 'You')}
              </span>
              <select
                value={selfHeroId ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const nextId = val ? Number(val) : null;
                  setSelfHeroTouched(true);
                  setSelfHeroId(nextId);
                  if (lockedRoster) {
                    const inferredSlot = findAllySlotIndexInRoster(lockedRoster, nextId);
                    const updatedRoster: LockedMatchRoster = {
                      ...lockedRoster,
                      selfHeroId: nextId,
                      selfSlotIndex:
                        nextId === null
                          ? null
                          : inferredSlot !== null
                            ? inferredSlot
                            : lockedRoster.selfSlotIndex,
                    };
                    setLockedRoster(updatedRoster);
                    if (inferredSlot !== null) {
                      setLanePairOverride(null);
                      if (enemyMode === 'lane') {
                        setSelectedEnemyIds(getLaneEnemiesFromRoster(updatedRoster));
                      }
                    }
                  }
                }}
                className="flex-1 min-w-0 bg-dl-card border border-dl-border rounded px-1.5 py-1 text-[12px] text-slate-100 focus:outline-none focus:border-dl-amber"
              >
                <option value="">{tx('未指定（全候補）', 'Any (All items)')}</option>
                {allHeroes.map((h) => (
                  <option key={h.id} value={h.id}>
                    {isEn ? h.en : `${h.ja} (${h.en})`}
                  </option>
                ))}
              </select>
              {counterResult.selfRoleLabel && (
                <span className="hidden min-[350px]:inline px-1.5 py-0.5 rounded bg-dl-amber/15 border border-dl-amber/40 text-[11px] font-semibold text-dl-amberLight shrink-0">
                  {counterResult.selfRoleLabel}
                </span>
              )}
              <button
                type="button"
                onClick={handleFoldLineup}
                data-tip={tx('構成をしまって小さくする', 'Fold the lineup and shrink the overlay')}
                aria-expanded
                className="px-1.5 py-1 rounded-md border border-dl-border bg-dl-card text-[12px] text-slate-200 hover:border-dl-amber/50 inline-flex items-center gap-0.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <ChevronUp className="w-3 h-3" />
                <span>{tx('しまう', 'Fold')}</span>
              </button>
            </div>

            {/* Mode / Scan / View Switch / Clear */}
            <div className="flex items-center justify-between gap-1.5 flex-wrap shrink-0">
              <div className="inline-flex rounded-md border border-dl-border bg-dl-panel p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('team')}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition ${
                    enemyMode === 'team'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tx('敵6人', 'Team 6')}
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('lane')}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition ${
                    enemyMode === 'lane'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tx('対面2', 'Lane 2')}
                </button>
              </div>

              <button
                type="button"
                disabled={isScanning}
                onClick={() => void handleScanHud()}
                data-tip={scanTip}
                className="px-2 py-1 rounded-md border border-dl-spirit/60 bg-dl-spirit/15 hover:bg-dl-spirit/25 text-[12px] font-bold text-dl-spirit inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition whitespace-nowrap"
              >
                <ScanLine className={`w-3 h-3 shrink-0 ${isScanning ? 'animate-pulse' : ''}`} />
                <span>
                  {isScanning
                    ? tx('スキャン中...', 'Scanning...')
                    : isDesktop
                      ? tx(
                          `スキャン${overlayState.scanShortcut ? ` (${overlayState.scanShortcut})` : ''}`,
                          `Scan${overlayState.scanShortcut ? ` (${overlayState.scanShortcut})` : ''}`
                        )
                      : tx('貼り付け / Ctrl+V', 'Paste / Scan')}
                </span>
              </button>
              <div className="inline-flex rounded-md border border-dl-border bg-dl-panel p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => setHeroViewMode('icon')}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition ${
                    heroViewMode === 'icon'
                      ? 'bg-dl-card text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tx('アイコン', 'Icons')}
                </button>
                <button
                  type="button"
                  onClick={() => setHeroViewMode('name')}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition ${
                    heroViewMode === 'name'
                      ? 'bg-dl-card text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tx('名前', 'Names')}
                </button>
              </div>

              <div className="flex items-center gap-1.5 ml-auto text-[12px]">
                <span className="font-mono tabular-nums text-slate-400">
                  {selectedEnemyIds.length}/{maxSelect}
                </span>
                {selectedEnemyIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEnemyIds([]);
                      setFocusedEnemyIds([]);
                      setTabBuildSignals({});
                      setTabScanMeta(null);
                      setLockedRoster(null);
                      setLanePairOverride(null);
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    {tx('クリア', 'Clear')}
                  </button>
                )}
              </div>
            </div>

            {/* Compact Passive Scan Hint */}
            <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-slate-400 shrink-0">
              <span className="truncate">
                {isDesktop
                  ? tx(
                      `${overlayState.scanShortcut || 'F8'}: 開始前/中 · ${tabScanHint}: ビルド解析`,
                      `${overlayState.scanShortcut || 'F8'}: Pre/In-match · Hold ${tabScanHint}: Build scan`
                    )
                  : tx(
                      'Ctrl+V で開始前 / 試合中 / TAB スクショを自動解析',
                      'Paste pre-match, in-match, or TAB screenshot (Ctrl+V)'
                    )}
              </span>
              {tabScanMeta?.tabOpen && (
                <button
                  type="button"
                  onClick={() => setGameStage(tabScanMeta.inferredStage)}
                  className="px-1.5 py-0.2 rounded border border-dl-spirit/50 bg-dl-spirit/15 text-dl-spirit font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:bg-dl-spirit/25"
                >
                  {tx(
                    `TAB反映·${tabScanMeta.inferredStage === 'early' ? '序盤' : tabScanMeta.inferredStage === 'mid' ? '中盤' : '終盤'}`,
                    `TAB·${tabScanMeta.inferredStage}`
                  )}
                </button>
              )}
            </div>

            {/* Inline Scan Status Banner */}
            {scanStatusBanner}

            {/* Locked Roster & Lane-Color Swap Strip */}
            {lockedRoster && (
              <div className="flex items-center justify-between gap-1.5 rounded-md border border-dl-amber/35 bg-dl-panel/90 px-2 py-1 text-[11px] shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Lock className="w-3 h-3 text-dl-amberLight shrink-0" />
                  <span className="font-semibold text-slate-200 whitespace-nowrap">
                    {tx('構成固定中', 'Locked')}
                  </span>
                  <div className="inline-flex items-center gap-0.5 ml-0.5">
                    {([0, 1, 2] as const).map((pair) => {
                      const laneColor = getLaneColorForPair(pair, lockedRoster.leftTeam);
                      const meta = laneColorMeta(laneColor);
                      const isActive = activeLanePair === pair;
                      return (
                        <button
                          key={pair}
                          type="button"
                          onClick={() => handleSelectLanePair(pair)}
                          data-tip={tx(
                            `${meta.label}レーン対面2体を表示（スワップ対応）`,
                            `Show ${meta.label} lane 2 enemies`
                          )}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded border text-[11px] font-bold cursor-pointer transition ${
                            isActive
                              ? meta.activeCls
                              : 'border-dl-border/70 bg-dl-card/60 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          <span>{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleUnlockRoster}
                  className="text-[11px] text-slate-400 hover:text-dl-amberLight underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {tx('構成解除', 'Unlock')}
                </button>
              </div>
            )}

            {/* Selected Enemy Chips (Click to Focus Target / X to Remove) */}
            {(selectedEnemyIds.length > 0 || unknownEnemyCount > 0) && (
              <div className="space-y-1 shrink-0">
                <div className="flex flex-wrap gap-1">
                  {selectedEnemyIds.map((eid) => {
                    const h = heroById.get(eid);
                    if (!h) return null;
                    const isFocused = focusedEnemyIds.includes(eid);
                    const hasFocusMode = focusedEnemyIds.length > 0;
                    const label = isEn ? h.en : h.ja;
                    const sig = enemyBuildSignals[eid];
                    const leanBadge = buildLeanBadge(sig?.buildLean);
                    const isLaneOpponent =
                      enemyMode === 'team' && Boolean(lockedRoster) && laneEnemyIdSet.has(eid);
                    return (
                      <div
                        key={eid}
                        className={`inline-flex items-center rounded-full border text-[12px] transition ${
                          isFocused
                            ? 'bg-dl-amber/20 border-dl-amber text-dl-amberLight ring-1 ring-dl-amber/40'
                            : sig?.isFed
                              ? 'bg-dl-danger/15 border-dl-danger/60 text-rose-100'
                              : hasFocusMode
                                ? 'bg-dl-card/60 border-dl-border text-slate-300 opacity-55 hover:opacity-90'
                                : 'bg-dl-card border-dl-border hover:border-dl-amber/50 text-slate-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleFocusEnemy(eid)}
                          data-tip={
                            isFocused
                              ? tx(
                                  `${label} の重点絞り込みを解除`,
                                  `Remove ${label} from focus`
                                )
                              : tx(
                                  `${label} を重点対策に絞り込む`,
                                  `Focus counters on ${label}`
                                )
                          }
                          className="inline-flex items-center gap-1 pl-1 pr-1 py-0.5 cursor-pointer"
                        >
                          <HeroAvatar
                            heroId={h.id}
                            nameEn={h.en}
                            imageUrl={h.imageUrl}
                            sizeClass="w-4 h-4"
                            textClass="text-[8px]"
                          />
                          {isFocused && (
                            <Crosshair className="w-2.5 h-2.5 text-dl-amber shrink-0" />
                          )}
                          <span className="max-w-[68px] truncate">{label}</span>
                          {isLaneOpponent && (
                            <span className="px-1 rounded bg-sky-500/20 border border-sky-400/45 text-[8px] font-bold text-sky-300 leading-tight shrink-0">
                              {tx('対面', 'Lane')}
                            </span>
                          )}
                          {leanBadge && (
                            <span
                              data-tip={leanBadge.title}
                              className={`px-1 rounded border text-[8.5px] font-bold leading-tight shrink-0 ${leanBadge.cls}`}
                            >
                              {leanBadge.label}
                            </span>
                          )}
                          {sig?.isFed && (
                            <span
                              className="text-[11px] leading-none shrink-0"
                              data-tip={tx('TABで優勢検出', 'Fed in TAB scan')}
                            >
                              🔥
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleEnemy(eid);
                          }}
                          data-tip={tx(`${label} を外す`, `Remove ${label}`)}
                          aria-label={tx(`${label} を外す`, `Remove ${label}`)}
                          className="pr-1.5 pl-0.5 py-0.5 text-slate-400 hover:text-dl-danger cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    );
                  })}
                  {Array.from({ length: unknownEnemyCount }, (_, i) => (
                    <button
                      key={`unknown-${i}`}
                      type="button"
                      onClick={() => setGridCollapsed(false)}
                      data-tip={tx(
                        '判別できなかった敵です。押すと一覧から選べます',
                        'Unidentified enemy. Click to pick from the list'
                      )}
                      aria-label={tx('判別できなかった敵を選ぶ', 'Pick the unidentified enemy')}
                      className="inline-flex items-center justify-center min-w-6 px-1.5 py-0.5 rounded-full border border-dashed border-dl-amber/60 bg-dl-amber/10 text-[12px] font-bold text-dl-amberLight cursor-pointer hover:bg-dl-amber/20"
                    >
                      ?
                    </button>
                  ))}
                </div>
                {focusedNames.length > 0 ? (
                  <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-dl-amberLight truncate">
                      <Crosshair className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {tx('重点対象:', 'Focus:')} {focusedNames.join(', ')}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFocusedEnemyIds([])}
                      className="text-slate-300 hover:text-white underline underline-offset-2 shrink-0 cursor-pointer"
                    >
                      {tx('全員に戻す', 'All')}
                    </button>
                  </div>
                ) : (
                  selectedEnemyIds.length >= 2 && (
                    <div className="px-1 text-[11px] text-slate-500 truncate">
                      {tx(
                        'キャラをクリックで重点対策に絞り込み',
                        'Tap a chip to focus counters'
                      )}
                    </div>
                  )
                )}
              </div>
            )}

            {/* Search + Collapse Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tx('敵を検索（例: ヘイズ / haze）', 'Search enemy hero...')}
                  className="w-full pl-7 pr-6 py-1 rounded-md border border-dl-border bg-dl-panel text-[12px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-dl-amber"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setGridCollapsed((v) => !v)}
                className="px-2 py-1 rounded-md border border-dl-border bg-dl-panel hover:bg-dl-card text-[12px] text-slate-300 inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
              >
                {gridCollapsed ? (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>{tx('ひらく', 'Show')}</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>{tx('たたむ', 'Hide')}</span>
                  </>
                )}
              </button>
            </div>

            {/* Hero Grid */}
            {!gridCollapsed && (
              <div className="max-h-[126px] overflow-y-auto pr-0.5 shrink-0">
                {filteredHeroes.length === 0 ? (
                  <p className="text-center text-[12px] text-slate-500 py-3">
                    {tx('該当するヒーローがいません', 'No matching heroes')}
                  </p>
                ) : heroViewMode === 'icon' ? (
                  <div className="grid grid-cols-4 min-[350px]:grid-cols-5 gap-1">
                    {filteredHeroes.map((h) => {
                      const active = selectedEnemyIds.includes(h.id);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          data-tip={isEn ? h.en : `${h.ja} (${h.en})`}
                          onClick={() => handleToggleEnemy(h.id)}
                          className={`flex flex-col items-center rounded-lg border py-1 px-0.5 cursor-pointer transition min-w-0 ${
                            active
                              ? 'border-dl-amber bg-dl-amber/20 text-white'
                              : 'border-dl-border/70 bg-dl-panel/80 hover:bg-dl-card text-slate-300'
                          }`}
                        >
                          <HeroAvatar
                            heroId={h.id}
                            nameEn={h.en}
                            imageUrl={h.imageUrl}
                            sizeClass="w-7 h-7"
                            textClass="text-[11px]"
                          />
                          <span className="text-[11px] leading-tight mt-0.5 w-full truncate text-center px-0.5">
                            {isEn ? h.en : h.ja}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1">
                    {filteredHeroes.map((h) => {
                      const active = selectedEnemyIds.includes(h.id);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          data-tip={isEn ? h.en : `${h.ja} (${h.en})`}
                          aria-label={isEn ? h.en : `${h.ja} (${h.en})`}
                          onClick={() => handleToggleEnemy(h.id)}
                          className={`px-1.5 py-1.5 rounded-md border text-[12px] truncate cursor-pointer transition ${
                            active
                              ? 'border-dl-amber bg-dl-amber text-black font-bold'
                              : 'border-dl-border bg-dl-panel hover:bg-dl-card text-slate-200'
                          }`}
                        >
                          {isEn ? h.en : h.ja}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Danger Mini Meter (click an axis to filter counters) */}
            <div className="rounded-lg border border-dl-border bg-dl-panel px-2.5 py-1.5 space-y-1 shrink-0">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-slate-400">
                  {focusedNames.length > 0
                    ? tx('重点対象の危険度', 'Focused Threat')
                    : tx('敵構成の危険度', 'Threat Meter')}
                </span>
                <span className="font-semibold text-dl-amberLight truncate">
                  {counterResult.dangerMeter.summaryLabel}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {counterResult.dangerMeter.axes.map((axis) => {
                  const active = threatFilter === axis.key;
                  return (
                    <button
                      key={axis.key}
                      type="button"
                      onClick={() =>
                        setThreatFilter((prev) => (prev === axis.key ? 'all' : axis.key))
                      }
                      data-tip={
                        active
                          ? tx('クリックで絞り込み解除', 'Click to clear filter')
                          : tx(
                              `${axis.label}対策に絞り込む`,
                              `Filter counters for ${axis.label}`
                            )
                      }
                      className={`text-left rounded px-1 py-0.5 -mx-0.5 transition cursor-pointer ${
                        active
                          ? 'bg-dl-card ring-1 ring-dl-amber/75'
                          : 'hover:bg-dl-card/70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-0.5">
                        <span
                          className={`truncate ${
                            active ? 'text-dl-amberLight font-semibold' : 'text-slate-400'
                          }`}
                        >
                          {axis.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-200">{axis.count}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-dl-bg border border-dl-border/70 overflow-hidden">
                        <div
                          style={{ width: `${axis.pct}%` }}
                          className={`h-full rounded-full transition-all duration-200 ${meterColor(axis.key)}`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

                </>
              )}
            </div>

            {/* Counter Recommendations */}
            <div className="flex-1 min-h-0 flex flex-col border-t border-dl-border pt-1.5 overflow-hidden">
              <div className="flex items-center justify-between gap-2 mb-1 shrink-0">
                <span className="text-[12px] font-bold text-slate-100 truncate">
                  {tx('おすすめカウンター', 'Recommended Counters')}
                </span>
                {readNoteText ? (
                  <span className="text-[11px] font-bold text-dl-vitality truncate" role="status">
                    ✓ {readNoteText}
                  </span>
                ) : selectedEnemyIds.length > 0 && (
                  <span className="text-[11px] text-slate-400 truncate">
                    {counterResult.excludedCount > 0
                      ? tx(
                          `非適合 ${counterResult.excludedCount}件を除外`,
                          `${counterResult.excludedCount} incompatible hidden`
                        )
                      : tx('全件適合', 'All compatible')}
                  </span>
                )}
              </div>

              {/* Game Stage Switcher (All / Early / Mid / Late) */}
              <div className="grid grid-cols-4 gap-1 rounded-md border border-dl-border bg-dl-panel p-0.5 mb-1 shrink-0">
                {stageTabs.map((tab) => {
                  const active = gameStage === tab.key;
                  const activeCls =
                    tab.key === 'early'
                      ? 'bg-dl-vitality/25 text-dl-vitality border border-dl-vitality/50'
                      : tab.key === 'mid'
                        ? 'bg-dl-amber/25 text-dl-amberLight border border-dl-amber/50'
                        : tab.key === 'late'
                          ? 'bg-dl-spirit/25 text-dl-spirit border border-dl-spirit/50'
                          : 'bg-dl-card text-white border border-dl-border';
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setGameStage(tab.key)}
                      className={`py-0.5 px-1 rounded text-[11px] font-semibold cursor-pointer transition flex items-center justify-center gap-0.5 truncate ${
                        active ? activeCls : 'border border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.sub && (
                        <span className="text-[8.5px] font-mono opacity-80 hidden min-[350px]:inline">
                          {tab.sub}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 1-line Threat Filter Pill Bar */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 mb-0.5 shrink-0">
                {filterPills.map((pill) => {
                  const active = threatFilter === pill.key;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setThreatFilter(pill.key)}
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                        active
                          ? 'bg-dl-amber text-black border-dl-amber'
                          : 'bg-dl-panel border-dl-border text-slate-300 hover:border-dl-amber/50 hover:text-white'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>

              {purchasedItems.length > 0 && (
                <div className="flex items-center gap-1 mb-1 shrink-0">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                    {tx(`購入済み ${purchasedItems.length}件`, `Bought ${purchasedItems.length}`)}
                  </span>
                  <div className="flex-1 min-w-0 flex flex-wrap gap-1">
                    {purchasedItems.map((item) => (
                      <button
                        key={item.enName}
                        type="button"
                        onClick={() => togglePurchased(item.enName)}
                        data-tip={tx(`${item.name} を戻す`, `Put ${item.name} back`)}
                        aria-label={tx(`${item.name} を戻す`, `Put ${item.name} back`)}
                        className="rounded-md opacity-60 hover:opacity-100 cursor-pointer transition"
                      >
                        <ItemAvatar {...item} sizeClass="w-5 h-5" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={restoreAllPurchased}
                    className="text-[11px] text-slate-400 hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {tx('全部戻す', 'Put all back')}
                  </button>
                </div>
              )}

              {(fullSlotsRead !== null || streakNames.length > 0) && (
                <div className="mb-1 shrink-0 rounded-lg border border-dl-border overflow-hidden">
                  <StreakLine names={streakNames} />
                  <SwapStatus swap={itemSwap} fullSlotsRead={fullSlotsRead} slotCount={slotCount} />
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
                {selectedEnemyIds.length === 0 ? (
                  <div className="rounded-lg border border-dl-border/80 bg-dl-panel/70 p-3 text-[12px] text-slate-400 leading-relaxed">
                    {tx(
                      '敵ヒーローを選ぶと、序盤・中盤・終盤ごとの優先カウンターアイテムが表示されます。',
                      'Pick enemy heroes to see prioritized Early, Mid, and Late game counter items.'
                    )}
                  </div>
                ) : counterResult.stages.length === 0 ? (
                  <div className="rounded-lg border border-dl-border/80 bg-dl-panel/70 p-3 text-[12px] text-slate-400 space-y-2">
                    <p>
                      {tx(
                        '条件に一致する適合アイテムが見つかりませんでした。',
                        'No compatible counter items matched this filter.'
                      )}
                    </p>
                    {(gameStage !== 'all' || threatFilter !== 'all' || focusedEnemyIds.length > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {gameStage !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setGameStage('all')}
                            className="px-2 py-0.5 rounded border border-dl-vitality/50 bg-dl-vitality/15 text-dl-vitality text-[12px] font-semibold cursor-pointer hover:bg-dl-vitality/25"
                          >
                            {tx('全時間帯に戻す', 'All stages')}
                          </button>
                        )}
                        {threatFilter !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setThreatFilter('all')}
                            className="px-2 py-0.5 rounded border border-dl-amber/50 bg-dl-amber/15 text-dl-amberLight text-[12px] font-semibold cursor-pointer hover:bg-dl-amber/25"
                          >
                            {tx('絞り込みを解除', 'Reset filter')}
                          </button>
                        )}
                        {focusedEnemyIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setFocusedEnemyIds([])}
                            className="px-2 py-0.5 rounded border border-dl-border bg-dl-card text-slate-200 text-[12px] font-semibold cursor-pointer hover:border-dl-amber/50"
                          >
                            {tx('全員に戻す', 'Show all enemies')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  counterResult.stages.map((group) => {
                    const accent = stageAccent(group.stage);
                    return (
                      <div key={group.stage} className="space-y-1">
                        {gameStage === 'all' && (
                          <button
                            type="button"
                            onClick={() => setGameStage(group.stage)}
                            data-tip={tx(
                              `${group.label}だけ拡大表示`,
                              `Show only ${group.label}`
                            )}
                            className="w-full flex items-center justify-between gap-2 px-1 py-0.5 rounded hover:bg-dl-panel/80 cursor-pointer transition"
                          >
                            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold">
                              <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                              <span className={accent.text}>{group.label}</span>
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {group.costHint}
                            </span>
                          </button>
                        )}

                        {group.items.map((item, idx) => (
                          <div
                            key={`${group.stage}-${item.enName}`}
                            title={`${tx('対象:', 'vs')} ${item.matchedEnemyNames.join(', ')}`}
                            className={`rounded-lg border px-2 py-1.5 flex items-start gap-2 ${
                              item.isFirstBuy
                                ? 'border-dl-amber/70 bg-dl-amber/8'
                                : 'border-dl-border bg-dl-panel'
                            }`}
                          >
                            <ItemAvatar
                              name={item.name}
                              category={item.category}
                              imageUrl={item.imageUrl}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className={`font-mono text-[11px] font-bold shrink-0 ${accent.text}`}>
                                    #{idx + 1}
                                  </span>
                                  <span className="font-bold text-[12px] text-slate-100 truncate">
                                    {item.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span
                                    className={`px-1 rounded border text-[11px] font-mono font-bold ${accent.badge}`}
                                  >
                                    T{item.tier}
                                  </span>
                                  <span className="font-mono tabular-nums text-[11px] text-dl-amberLight">
                                    {item.cost.toLocaleString()}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => togglePurchased(item.enName)}
                                    data-tip={tx('購入済みにして消す', 'Mark as bought and hide')}
                                    aria-label={tx(
                                      `${item.name} を購入済みにする`,
                                      `Mark ${item.name} as bought`
                                    )}
                                    className="p-0.5 rounded border border-dl-border bg-dl-card text-slate-400 hover:text-dl-vitality hover:border-dl-vitality/60 cursor-pointer transition"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                {item.isFirstBuy && (
                                  <span className="px-1.5 py-0.2 rounded bg-dl-amber/25 border border-dl-amber/60 text-[11px] font-bold text-dl-amberLight shrink-0">
                                    {tx('最初に買う', 'First Buy')}
                                  </span>
                                )}
                                {item.boostedByStreak && (
                                  <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-bold text-emerald-200 shrink-0">
                                    {tx('連続キル対策', 'Streak')}
                                  </span>
                                )}
                                {item.boostedByTab && (
                                  <span className="px-1.5 py-0.2 rounded bg-dl-spirit/20 border border-dl-spirit/50 text-[11px] font-bold text-dl-spirit shrink-0">
                                    {tx('TAB反映', 'TAB Boost')}
                                  </span>
                                )}
                                <span className="px-1.5 py-0.2 rounded bg-dl-card border border-dl-border/70 text-[11px] text-slate-200">
                                  {item.typeLabel}
                                </span>
                              </div>
                              <p className="text-[12px] text-slate-300 mt-0.5 leading-snug">
                                {item.reason}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : activeTab === 'matchup' ? (
          /* Matchups Tab */
          <div className="flex-1 min-h-0 flex flex-col p-2.5 gap-2 overflow-hidden text-read">
            {!selfHeroId || selectedEnemyIds.length === 0 || !matchupSummary ? (
              <div className="rounded-lg border border-dl-border bg-dl-panel p-3.5 text-[12px] text-slate-300 space-y-2 leading-relaxed">
                <p className="font-bold text-slate-100">
                  {tx('対面相性をチェック', 'Check Hero Matchups')}
                </p>
                <p className="text-slate-400">
                  {tx(
                    `「カウンター」タブで自キャラと敵ヒーローを選択（または ${overlayState.scanShortcut || 'F8'} でスキャン）すると、有利・互角・不利の判定と最初に積むべき対策が一覧表示されます。`,
                    `Select your hero and enemies in Counters (or press ${overlayState.scanShortcut || 'F8'} to scan) to see favored, even, and hard matchups with key counters.`
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('counter')}
                  className="px-2.5 py-1 rounded-md border border-dl-amber/60 bg-dl-amber/15 text-dl-amberLight text-[12px] font-semibold cursor-pointer hover:bg-dl-amber/25"
                >
                  {tx('カウンタータブへ', 'Go to Counters')}
                </button>
              </div>
            ) : (
              <>
                {/* Self Hero Summary Header */}
                <div className="rounded-lg border border-dl-border bg-dl-panel px-2.5 py-2 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    {activeSelfHero && (
                      <HeroAvatar
                        heroId={activeSelfHero.id}
                        nameEn={activeSelfHero.en}
                        imageUrl={activeSelfHero.imageUrl}
                        sizeClass="w-7 h-7"
                        textClass="text-[11px]"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-slate-100 truncate">
                        {matchupSummary.selfHeroName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {matchupSummary.selfRoleLabel}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] tabular-nums shrink-0">
                    <span className="px-1 py-0.5 rounded bg-dl-danger/20 border border-dl-danger/50 text-rose-300 font-bold">
                      {tx('不利', 'Hard')} {matchupSummary.hardCount}
                    </span>
                    <span className="px-1 py-0.5 rounded bg-dl-amber/15 border border-dl-amber/45 text-dl-amberLight font-bold">
                      {tx('互角', 'Even')} {matchupSummary.evenCount}
                    </span>
                    <span className="px-1 py-0.5 rounded bg-dl-vitality/15 border border-dl-vitality/45 text-dl-vitality font-bold">
                      {tx('有利', 'Fav')} {matchupSummary.favoredCount}
                    </span>
                  </div>
                </div>

                {/* Enemy Matchup Cards (Hard -> Even -> Favored) */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-1.5">
                  {matchupSummary.entries.map((entry) => {
                    const heroOpt = heroById.get(entry.enemyId);
                    const leanBadge = buildLeanBadge(entry.tabBuildLean);
                    const verdictCls =
                      entry.verdict === 'hard'
                        ? 'bg-dl-danger/20 border-dl-danger/55 text-rose-300'
                        : entry.verdict === 'favored'
                          ? 'bg-dl-vitality/20 border-dl-vitality/55 text-dl-vitality'
                          : 'bg-dl-amber/20 border-dl-amber/55 text-dl-amberLight';
                    const verdictLabel =
                      entry.verdict === 'hard'
                        ? tx('不利', 'Hard')
                        : entry.verdict === 'favored'
                          ? tx('有利', 'Favored')
                          : tx('互角', 'Even');
                    return (
                      <div
                        key={entry.enemyId}
                        className={`rounded-lg border px-2 py-1.5 space-y-1 ${
                          entry.verdict === 'hard'
                            ? 'border-dl-danger/45 bg-dl-danger/6'
                            : 'border-dl-border bg-dl-panel'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <HeroAvatar
                              heroId={entry.enemyId}
                              nameEn={heroOpt?.en || entry.enemyName}
                              imageUrl={heroOpt?.imageUrl}
                              sizeClass="w-6 h-6"
                              textClass="text-[11px]"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="font-bold text-[12px] text-slate-100 truncate">
                                  {entry.enemyName}
                                </span>
                                {lockedRoster && laneEnemyIdSet.has(entry.enemyId) && (
                                  <span className="px-1 rounded bg-sky-500/20 border border-sky-400/45 text-[8px] font-bold text-sky-300 leading-tight shrink-0">
                                    {tx('対面', 'Lane')}
                                  </span>
                                )}
                                {leanBadge && (
                                  <span
                                    data-tip={leanBadge.title}
                                    className={`px-1.5 rounded border text-[8.5px] font-bold leading-tight shrink-0 ${leanBadge.cls}`}
                                  >
                                    {leanBadge.longLabel}
                                  </span>
                                )}
                                {entry.isFed && (
                                  <span
                                    className="text-[11px] shrink-0"
                                    data-tip={tx('TABで優勢検出', 'Fed in TAB scan')}
                                  >
                                    🔥
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {entry.enemyRoleLabel}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[11px] font-bold shrink-0 ${verdictCls}`}
                          >
                            {verdictLabel}
                          </span>
                        </div>

                        {entry.keyEffects.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {entry.keyEffects.map((eff, idx) => {
                              const effCls =
                                eff.category === 'cc'
                                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                                  : eff.category === 'debuff'
                                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                                    : eff.category === 'defense'
                                      ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                                      : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200';
                              return (
                                <span
                                  key={`${eff.label}-${idx}`}
                                  className={`px-1 py-0.2 rounded border text-[8.5px] font-semibold leading-tight ${effCls}`}
                                >
                                  {eff.label}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        <p className="text-[11px] text-slate-300 leading-snug">{entry.reason}</p>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-slate-400 truncate">
                            {entry.keyCounterName
                              ? `${tx('推奨:', 'Key:')} ${entry.keyCounterName}${
                                  entry.keyCounterCost
                                    ? ` (${entry.keyCounterCost.toLocaleString()})`
                                    : ''
                                }`
                              : tx('立ち回り重視', 'Play around positioning')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedEnemyIds([entry.enemyId]);
                              setActiveTab('counter');
                            }}
                            className="px-2 py-0.5 rounded border border-dl-amber/55 bg-dl-amber/15 hover:bg-dl-amber/25 text-[11px] font-bold text-dl-amberLight shrink-0 cursor-pointer transition"
                          >
                            {tx('対策', 'Counters')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          /* Mini Stats Tab */
          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5 text-read">
            {/* Pinned 1-line Reflection */}
            <div className="rounded-lg border border-dl-amber/40 bg-dl-panel p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-dl-amberLight">
                  <Pin className="w-3 h-3" />
                  <span>{tx('直近試合の反省メモ', '1-Line Focus Note')}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft(customNote || displayedReflection || '');
                      setEditingNote((v) => !v);
                    }}
                    className="p-1 rounded hover:bg-dl-card text-slate-400 hover:text-white cursor-pointer"
                    data-tip={tx('編集', 'Edit')}
                    aria-label={tx('編集', 'Edit')}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePinned}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer border ${
                      lessonPinned
                        ? 'bg-dl-amber/20 border-dl-amber/45 text-dl-amberLight'
                        : 'bg-dl-card border-dl-border text-slate-400'
                    }`}
                  >
                    {lessonPinned ? tx('ピン中', 'Pinned') : tx('ピン留め', 'Pin')}
                  </button>
                </div>
              </div>

              {editingNote ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={tx(
                      '次の試合で意識することを1行メモ（空で自動に戻す）',
                      'One-line reminder (leave empty for auto diagnosis)'
                    )}
                    className="w-full px-2 py-1 rounded bg-dl-card border border-dl-border text-[12px] text-slate-100 focus:outline-none focus:border-dl-amber"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingNote(false)}
                      className="px-2 py-0.5 rounded text-[12px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      {tx('キャンセル', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCustomNote}
                      className="px-2 py-0.5 rounded bg-dl-amber text-black text-[12px] font-bold cursor-pointer"
                    >
                      {tx('保存', 'Save')}
                    </button>
                  </div>
                </div>
              ) : lessonPinned ? (
                <>
                  <p className="text-[12px] text-slate-100 leading-snug">
                    {displayedReflection ||
                      tx(
                        '試合データを取得すると、次試合の意識ポイントがここに表示されます。',
                        'Load matches in the main app to show your next-match focus note here.'
                      )}
                  </p>
                  {displayedReflectionSource && (
                    <div className="text-[11px] text-slate-400">{displayedReflectionSource}</div>
                  )}
                </>
              ) : (
                <p className="text-[12px] text-slate-500">
                  {tx('メモは非表示中です（「ピン留め」で再表示）', 'Note hidden (click Pin to show)')}
                </p>
              )}
            </div>

            {/* Today Summary */}
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg border border-dl-border bg-dl-panel p-2">
                <div className="text-[11px] text-slate-400">{tx('今日', 'Today')}</div>
                <div className="font-mono font-bold tabular-nums text-sm text-slate-100 mt-0.5">
                  {snapshot ? `${snapshot.todayWins}W-${snapshot.todayLosses}L` : '0W-0L'}
                </div>
              </div>
              <div className="rounded-lg border border-dl-border bg-dl-panel p-2">
                <div className="text-[11px] text-slate-400">{tx('勝率', 'Win Rate')}</div>
                <div className="font-mono font-bold tabular-nums text-sm text-dl-vitality mt-0.5">
                  {snapshot?.todayWinRatePct !== null && snapshot?.todayWinRatePct !== undefined
                    ? `${snapshot.todayWinRatePct}%`
                    : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-dl-border bg-dl-panel p-2">
                <div className="text-[11px] text-slate-400">{tx('連勝/連敗', 'Streak')}</div>
                <div
                  className={`font-mono font-bold tabular-nums text-sm mt-0.5 ${
                    snapshot?.streakType === 'win'
                      ? 'text-dl-vitality'
                      : snapshot?.streakType === 'loss'
                        ? 'text-dl-danger'
                        : 'text-slate-300'
                  }`}
                >
                  {snapshot && snapshot.streakCount > 0
                    ? snapshot.streakType === 'win'
                      ? tx(`${snapshot.streakCount}連勝`, `${snapshot.streakCount}W`)
                      : tx(`${snapshot.streakCount}連敗`, `${snapshot.streakCount}L`)
                    : '—'}
                </div>
              </div>
            </div>

            {/* Latest Match Card */}
            {snapshot?.latestMatch ? (
              <div className="rounded-lg border border-dl-border bg-dl-panel p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-slate-200">
                    {tx('直近試合', 'Latest Match')}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                      snapshot.latestMatch.result === 'Win'
                        ? 'bg-dl-vitality/20 text-dl-vitality border border-dl-vitality/40'
                        : 'bg-dl-danger/20 text-dl-danger border border-dl-danger/40'
                    }`}
                  >
                    {snapshot.latestMatch.result === 'Win' ? 'WIN' : 'LOSS'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <HeroAvatar
                    heroId={snapshot.latestMatch.heroId || 0}
                    nameEn={snapshot.latestMatch.heroNameEn}
                    imageUrl={
                      snapshot.latestMatch.heroImageUrl ||
                      (snapshot.latestMatch.heroId
                        ? heroImageMap[snapshot.latestMatch.heroId]
                        : undefined)
                    }
                    sizeClass="w-8 h-8"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-bold text-slate-100 truncate">
                      {isEn ? snapshot.latestMatch.heroNameEn : snapshot.latestMatch.heroNameJa}
                    </div>
                    <div className="text-[12px] text-slate-400 font-mono">
                      {snapshot.latestMatch.durationMin}m • {snapshot.latestMatch.kills}/
                      {snapshot.latestMatch.deaths}/{snapshot.latestMatch.assists}
                    </div>
                  </div>
                </div>

                {(isEn ? snapshot.latestMatch.titlesEn : snapshot.latestMatch.titlesJa).length >
                  0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {(isEn ? snapshot.latestMatch.titlesEn : snapshot.latestMatch.titlesJa).map(
                      (label) => (
                        <span
                          key={label}
                          className="px-2 py-0.5 rounded-full bg-dl-card border border-dl-border text-[11px] text-slate-200"
                        >
                          {label}
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dl-border bg-dl-panel p-3 text-[12px] text-slate-400 leading-relaxed">
                {tx(
                  'まだ戦績データが同期されていません。メイン画面で試合を読み込むと自動で反映されます。',
                  'No matches synced yet. Load your match history in the main window to sync automatically.'
                )}
              </div>
            )}

            {isDesktop && (
              <button
                type="button"
                onClick={() => void showMainWindow()}
                className="w-full py-2 rounded-lg bg-dl-card border border-dl-border hover:border-dl-spirit text-[12px] font-semibold text-slate-200 hover:text-dl-spirit transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{tx('メイン画面を開く', 'Open Main Window')}</span>
              </button>
            )}

            <InstagramFollowButton id="btn-overlay-instagram" variant="full" />
          </div>
        )}

        {/* Footer Hotkey Hint */}
        <footer
          className={`pl-3 py-1 bg-dl-panel/80 border-t border-dl-border flex items-center justify-between text-[11px] text-slate-400 font-mono shrink-0 ${
            overlayState.clickThrough ? 'pr-3' : 'pr-6'
          }`}
        >
          <button
            type="button"
            disabled={overlayState.clickThrough}
            onClick={() => {
              setShowHotkeySettings((v) => !v);
              setShowOpacitySlider(false);
              setHotkeyMessage(null);
            }}
            data-tip={tx('クリックしてホットキーを変更', 'Click to customize hotkeys')}
            className={`truncate text-left transition ${
              overlayState.clickThrough
                ? 'cursor-default'
                : 'hover:text-dl-amberLight cursor-pointer'
            }`}
          >
            {overlayState.toggleShortcut || '—'} {tx('表示', 'Show')} ·{' '}
            {overlayState.lockShortcut || '—'} {tx('透過', 'Lock')} ·{' '}
            {overlayState.scanShortcut || '—'} {tx('認識', 'Scan')}
          </button>
          <span className="text-slate-400 shrink-0">{tx('非公式ツール', 'Unofficial')}</span>
        </footer>

        {/* Perimeter Resize Handles + Visible Bottom-Right Grip */}
        {!overlayState.clickThrough && (
          <>
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'North')}
              className="absolute top-0 left-3 right-3 h-1.5 cursor-ns-resize z-30"
              aria-hidden="true"
            />
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'South')}
              className="absolute bottom-0 left-3 right-4 h-1.5 cursor-ns-resize z-30"
              aria-hidden="true"
            />
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'West')}
              className="absolute top-3 bottom-3 left-0 w-1.5 cursor-ew-resize z-30"
              aria-hidden="true"
            />
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'East')}
              className="absolute top-3 bottom-4 right-0 w-1.5 cursor-ew-resize z-30"
              aria-hidden="true"
            />
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'NorthWest')}
              className="absolute top-0 left-0 w-3 h-3 cursor-nwse-resize z-40"
              aria-hidden="true"
            />
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'NorthEast')}
              className="absolute top-0 right-0 w-3 h-3 cursor-nesw-resize z-40"
              aria-hidden="true"
            />
            <div
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'SouthWest')}
              className="absolute bottom-0 left-0 w-3 h-3 cursor-nesw-resize z-40"
              aria-hidden="true"
            />
            <button
              type="button"
              onPointerDown={(e) => handleResizeHandlePointerDown(e, 'SouthEast')}
              data-tip={tx('ドラッグでサイズ変更', 'Drag to resize')}
              aria-label={tx('ドラッグでサイズ変更', 'Drag to resize')}
              className="absolute bottom-0.5 right-0.5 w-4 h-4 flex items-end justify-end p-0.5 text-slate-400/75 hover:text-dl-amberLight cursor-nwse-resize z-40 transition"
            >
              <svg
                viewBox="0 0 12 12"
                className="w-3 h-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              >
                <path d="M10.5 3.5L3.5 10.5" />
                <path d="M10.5 6.8L6.8 10.5" />
                <path d="M10.5 10L10 10.5" />
              </svg>
            </button>
          </>
        )}
      </div>
      <HoverTip key={String(overlayState.visible)} />
    </div>
  );
}
