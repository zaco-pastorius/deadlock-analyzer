import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Compass,
  Download,
  Flame,
  Globe,
  HelpCircle,
  Menu,
  Monitor,
  RefreshCw,
  Trash2,
  Upload,
  X,
  Users,
} from 'lucide-react';
import { BUILTIN_HERO_ID_MAP, type HeroDefinition } from './data/heroes';
import { resolveBuiltinHeroId } from './data/heroProfiles';
import { createSampleCareerHeroStats, createSampleMatches } from './data/sampleMatches';
import { SUPPORTED_LANGUAGES, useI18n } from './i18n';
import type {
  HeroCommunityBenchmark,
  HeroItemStatsSnapshot,
  ItemDictionaryEntry,
  MatchRecord,
  PlayerHeroCareerStats,
  SteamPlayerSearchCandidate,
} from './types/deadlock';
import {
  computeKpiSummary,
  evaluateMatch,
  isLikelySteamIdInput,
  normalizeMatchId,
  normalizeSteamAccountId,
  sortMatchesNewestFirst,
} from './utils/deadlockLogic';
import { buildCareerRowsFromMatches } from './utils/heroCareerInsights';
import { computeRecentAverageRadar } from './utils/objectives';
import {
  DeadlockApiError,
  fetchAccountMatchesFromApi,
  fetchHeroItemStatsFromApi,
  fetchLatestMatchIdForAccount,
  fetchPlayerCareerHeroStatsFromApi,
  fetchSingleMatchFromApi,
  fetchSteamProfilesByIds,
  formatDeadlockApiError,
  isDeadlockApiConnectivityError,
  searchSteamPlayersByName,
  syncHeroDictionaryFromApi,
  syncHeroStatsFromApi,
  syncItemDictionaryFromApi,
} from './utils/deadlockApi';
import { computeMatchTitles } from './utils/awards';
import {
  DEFAULT_OVERLAY_STATE,
  DESKTOP_APP_VERSION,
  DESKTOP_AUTO_UPDATE_KEY,
  DESKTOP_UPDATE_SNOOZE_KEY,
  DESKTOP_AUTO_WATCH_KEY,
  DESKTOP_DISCORD_ACTIVITY_KEY,
  DESKTOP_MINIMIZE_TO_TRAY_KEY,
  DESKTOP_OVERLAY_LOCK_KEY,
  DESKTOP_OVERLAY_SCAN_KEY,
  DESKTOP_OVERLAY_TOGGLE_KEY,
  detectLocalSteamAccounts,
  getDesktopAppVersion,
  getOverlayState,
  installDesktopUpdate,
  isDeadlockRunning,
  isStoreInstall,
  isTauriDesktop,
  listenNotificationOpenMatch,
  listenOverlayStateChanged,
  listenTrayCheckUpdate,
  listenTrayRefresh,
  listenUpdateAnswer,
  listenUpdateDownloadProgress,
  resetOverlayPosition,
  sendDesktopNotification,
  sendUpdateNotification,
  type UpdateAnswer,
  setDesktopMinimizeToTray,
  setDiscordActivity,
  setOverlayClickThrough,
  setOverlayShortcuts,
  syncOverlaySnapshot,
  toggleOverlayVisible,
  type DetectedSteamAccount,
  type OverlayState,
  type UpdateDownloadProgress,
} from './utils/desktopBridge';
import {
  buildOverlaySnapshot,
  saveOverlaySnapshotToStorage,
} from './utils/overlaySnapshot';
import {
  checkForDesktopUpdate,
  isUpdateSnoozed,
  snoozeUpdate,
  type DesktopUpdateInfo,
} from './utils/desktopUpdate';
import {
  fetchLiveAnnouncements,
  getAnnouncementDismissKey,
  isAnnouncementDismissed,
  loadCachedAnnouncements,
  loadDismissedAnnouncementMap,
  saveDismissedAnnouncementMap,
  type AnnouncementItem,
} from './utils/announcements';
import {
  clearSavedAccountId,
  clearSavedMatchesStorage,
  exportMatchesBackupJson,
  loadHeroCache,
  loadHeroImageCache,
  loadHeroItemStatsCache,
  loadHeroStatsCache,
  loadItemCache,
  mergeImportedMatches,
  parseMatchesBackupJson,
  reResolveMatches,
  saveHeroCache,
  saveHeroImageCache,
  saveHeroItemStatsCache,
  saveHeroStatsCache,
  saveItemCache,
} from './utils/storage';
import {
  clearPlayerCache,
  loadSavedPlayer,
  loadSavedRosters,
  savePlayer,
  saveRosters,
} from './utils/playerCache';
import { unansweredConsents, type DesktopConsentId } from './utils/desktopConsent';
import {
  createMatchWait,
  keepsWaitingFor,
  nextWaitStep,
  shouldKeepView,
  waitAfterMiss,
  type MatchWait,
} from './utils/matchWait';
import { decideLatestMatchAction } from './utils/autoWatch';
import { publicSiteOrigin } from './utils/siteOrigin';
import { loadMatchSaltsChoice, registerLocalMatches, saveMatchSaltsChoice } from './utils/matchSalts';
import { OverlayPromo } from './components/OverlayPromo';
import { useCanOfferInstaller } from './utils/useStoreInstall';
import { ConfirmClearModal } from './components/ConfirmClearModal';
import { DesktopConsentModal } from './components/DesktopConsentModal';
import { UpdatePromptModal } from './components/UpdatePromptModal';
import { DesktopControlBar, type DesktopUpdateStatus } from './components/DesktopControlBar';
import {
  AnnouncementsModal,
  HomeAnnouncementsBar,
  type InternalAnnouncementNavTarget,
} from './components/HomeAnnouncementsBar';
import { MatchInputSection } from './components/MatchInputSection';
import { MatchWaitNotice } from './components/MatchWaitNotice';
import { MatchScoreboardSection } from './components/MatchScoreboardSection';
import { KpiCards } from './components/KpiCards';
import { MatchGoalsCard } from './components/MatchGoalsCard';
import { MatchListPanel } from './components/MatchListPanel';
import { DiagnosisPanel } from './components/DiagnosisPanel';
import { TrendChartAndHeroTable } from './components/TrendChartAndHeroTable';
import { GuideArticleSection } from './components/GuideArticleSection';
import { InstagramFollowButton } from './components/InstagramFollowButton';
import { SiteFooter } from './components/SiteFooter';
import { trackEvent, trackSearch } from './utils/analytics';
import {
  clearMatchGoals,
  judgeMatch,
  loadMatchGoals,
  recordGoalResults,
  saveMatchGoals,
  setAccountGoals,
  type MatchGoal,
  type MatchGoalsStore,
} from './utils/matchGoals';
import {
  buildPageUrl,
  getRouteSeo,
  resolveHeroFromPath,
  buildRelativePageUrl,
  dropLoadParams,
  pickLoadParams,
  resolvePageFromLocation,
  type AppPage,
} from './seo/routes';

const HeroGuideView = lazy(() =>
  import('./components/HeroGuideView').then((m) => ({ default: m.HeroGuideView }))
);
const HeroMetaTierView = lazy(() =>
  import('./components/HeroMetaTierView').then((m) => ({ default: m.HeroMetaTierView }))
);
const ItemEncyclopediaView = lazy(() =>
  import('./components/ItemEncyclopediaView').then((m) => ({ default: m.ItemEncyclopediaView }))
);
const MacroTimelineGuideView = lazy(() =>
  import('./components/MacroTimelineGuideView').then((m) => ({ default: m.MacroTimelineGuideView }))
);

interface ToastState {
  visible: boolean;
  title: string;
  message: string;
  isError: boolean;
}

/** 保存済みの記録か API から試合を読む。API に未収録なら、この PC に残る鍵を登録して 1 回だけ取り直す */
async function fetchMatchWithLocalKey(
  params: Parameters<typeof fetchSingleMatchFromApi>[0],
  /** False once the user has cleared their data: nothing may be written back after that */
  canSave: () => boolean
) {
  const request = { ...params, loadSavedRosters };
  const load = async () => {
    const result = await fetchSingleMatchFromApi(request);
    if (canSave()) void saveRosters({ [params.matchId]: result.allPlayerRecords });
    return result;
  };
  try {
    return await load();
  } catch (err) {
    const isMissing =
      err instanceof DeadlockApiError && (err.code === 'match_not_found' || err.code === 'rate_limited');
    if (!isMissing || !(await registerLocalMatches()).includes(params.matchId)) throw err;
    try {
      return await load();
    } catch {
      // 登録した直後でまだ読めないだけかもしれないので、待てるように最初の理由を返す
      throw err;
    }
  }
}

/** 自動の再取得で、いま表示している試合数を減らさない */
function refreshLimitFor(shown: MatchRecord[], accountId: string): number {
  return Math.max(10, shown.filter((m) => m.matchId && m.accountId === accountId).length);
}

/** Whether `/?match=…&player=…` or `/?account=…` still describes what was just loaded */
function loadParamsDescribe(params: string, loaded: { matchId?: string; accountId: string }): boolean {
  const query = new URLSearchParams(params);
  if ((query.get('match') ?? '').trim() !== (loaded.matchId ?? '')) return false;
  const person = normalizeSteamAccountId(query.get(loaded.matchId ? 'player' : 'account') ?? '');
  return (person.valid ? person.accountId : '') === loaded.accountId;
}

function readUpdateSnooze(): string | null {
  try {
    return window.localStorage.getItem(DESKTOP_UPDATE_SNOOZE_KEY);
  } catch {
    return null;
  }
}

const UPDATE_CHECK_MS = 60 * 60 * 1000;
const UPDATE_RETRY_WHILE_PLAYING_MS = 5 * 60 * 1000;

export default function App() {
  const { lang, setLang, tx, isEn, formatHeroName } = useI18n();
  const [activePage, setActivePageState] = useState<AppPage>(() =>
    typeof window !== 'undefined'
      ? resolvePageFromLocation(window.location.pathname, window.location.search)
      : 'analyzer'
  );
  const [guideHero, setGuideHero] = useState<HeroDefinition | null>(() =>
    typeof window !== 'undefined' ? resolveHeroFromPath(window.location.pathname) : null
  );
  // What the address asks the analyzer to load. Kept here while another page is open, and dropped
  // once other matches are on screen, so a reload does not bring back the earlier ones.
  const loadParamsRef = useRef<string>(typeof window === 'undefined' ? '' : pickLoadParams(window.location.search));
  const analyzerUrl = useCallback(
    () =>
      buildRelativePageUrl('analyzer', lang, `${dropLoadParams(window.location.search)}&${loadParamsRef.current}`),
    [lang]
  );
  const forgetLoadParams = () => {
    loadParamsRef.current = '';
    const rest = dropLoadParams(window.location.search);
    if (rest !== window.location.search.replace(/^\?/, '')) {
      window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
    }
  };
  const openHeroGuide = useCallback(
    (hero: HeroDefinition | null) => {
      setActivePageState('heroes');
      setGuideHero(hero);
      window.history.pushState(null, '', buildRelativePageUrl('heroes', lang, window.location.search, hero));
      window.scrollTo({ top: 0 });
    },
    [lang]
  );
  const scrollToTopRef = useRef<boolean>(false);
  // After the new page is in place: scrolling before that spoils the position kept for the back button
  useLayoutEffect(() => {
    if (!scrollToTopRef.current) return;
    scrollToTopRef.current = false;
    window.scrollTo({ top: 0 });
  }, [activePage, guideHero]);
  const setActivePage = useCallback(
    (nextPage: AppPage, options?: { replace?: boolean }) => {
      setActivePageState(nextPage);
      setGuideHero(null);
      if (typeof window === 'undefined') return;
      const targetUrl =
        nextPage === 'analyzer' ? analyzerUrl() : buildRelativePageUrl(nextPage, lang, window.location.search);
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      const isOtherPage = targetUrl.split('?')[0] !== window.location.pathname;
      if (targetUrl !== currentUrl) {
        if (options?.replace) {
          window.history.replaceState(null, '', targetUrl);
        } else {
          window.history.pushState(null, '', targetUrl);
        }
      }
      // Back and forward do not come through here: the browser restores their position itself
      if (isOtherPage && !options?.replace) scrollToTopRef.current = true;
    },
    [lang, analyzerUrl]
  );
  const headerRef = useRef<HTMLElement | null>(null);
  // The header wraps onto more rows at some widths, so its height is measured instead of assumed
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty('--dl-scroll-offset', `${Math.ceil(header.offsetHeight) + 12}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--dl-scroll-offset');
    };
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const mobileImportInputRef = useRef<HTMLInputElement | null>(null);
  const [heroMap, setHeroMap] = useState<Record<number, string>>(() => loadHeroCache());
  const [heroImageMap, setHeroImageMap] = useState<Record<number, string>>(() => loadHeroImageCache());
  const [heroStatsMap, setHeroStatsMap] = useState<Record<number, HeroCommunityBenchmark>>(() => loadHeroStatsCache());
  const [heroItemStatsByHeroId, setHeroItemStatsByHeroId] = useState<Record<number, HeroItemStatsSnapshot>>(() =>
    loadHeroItemStatsCache()
  );
  const [itemMap, setItemMap] = useState<Record<string, ItemDictionaryEntry>>(() => loadItemCache());
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  /** Another participant opened from the scoreboard. The list and its totals stay with the list's player. */
  const [viewedParticipant, setViewedParticipant] = useState<{ listMatchId: string; accountId: string } | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState<boolean>(false);
  const [accountId, setAccountId] = useState<string>('');
  const [resultFilter, setResultFilter] = useState<'ALL' | 'Win' | 'Loss'>('ALL');
  const [heroFilter, setHeroFilter] = useState<string | null>(null);

  const [dictStatusNote, setDictStatusNote] = useState<string>(() =>
    tx('ヒーロー・アイテム辞書を確認中...', 'Checking hero & item dictionaries...')
  );
  const [isSyncingDict, setIsSyncingDict] = useState<boolean>(false);
  const [isFetchingApi, setIsFetchingApi] = useState<boolean>(false);
  const [isLoadingRoster, setIsLoadingRoster] = useState<boolean>(false);
  const [careerHeroStats, setCareerHeroStats] = useState<PlayerHeroCareerStats[]>([]);
  const [isLoadingCareerStats, setIsLoadingCareerStats] = useState<boolean>(false);
  const [careerPlayerLabel, setCareerPlayerLabel] = useState<string | null>(null);
  const [matchRosters, setMatchRosters] = useState<Record<string, MatchRecord[]>>({});
  const [matchGoals, setMatchGoals] = useState<MatchGoalsStore>(() => loadMatchGoals());
  const [playerCandidates, setPlayerCandidates] = useState<SteamPlayerSearchCandidate[]>([]);
  const [isSearchingPlayers, setIsSearchingPlayers] = useState<boolean>(false);
  const [playerSearchNote, setPlayerSearchNote] = useState<string | null>(null);
  const [apiStatus, setApiStatus] = useState<{
    type: 'idle' | 'loading' | 'success' | 'error';
    message: string;
  }>({ type: 'idle', message: '' });

  const [toast, setToast] = useState<ToastState>({
    visible: false,
    title: '',
    message: '',
    isError: false,
  });
  const toastTimerRef = useRef<number | null>(null);
  const autoRosterAttemptedRef = useRef<Set<string>>(new Set());
  const autoProfileEnrichedRef = useRef<Set<string>>(new Set());
  const careerFetchSeqRef = useRef<number>(0);
  /** Goes up when a load starts or is called off, so that a late answer can tell it is no longer wanted */
  const loadSeqRef = useRef<number>(0);
  const clearSeqRef = useRef<number>(0);

  const isDesktop = useMemo(() => isTauriDesktop(), []);
  const [detectedSteamAccounts, setDetectedSteamAccounts] = useState<DetectedSteamAccount[]>([]);
  const [isDetectingSteam, setIsDetectingSteam] = useState<boolean>(false);
  const [autoWatchEnabled, setAutoWatchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const raw = window.localStorage.getItem(DESKTOP_AUTO_WATCH_KEY);
      return raw === null ? true : raw === '1';
    } catch {
      return true;
    }
  });
  const [minimizeToTray, setMinimizeToTray] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const raw = window.localStorage.getItem(DESKTOP_MINIMIZE_TO_TRAY_KEY);
      return raw === null ? true : raw === '1';
    } catch {
      return true;
    }
  });
  const [desktopAppVersion, setDesktopAppVersion] = useState<string>(DESKTOP_APP_VERSION);
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(DESKTOP_AUTO_UPDATE_KEY) === '1';
    } catch {
      return false;
    }
  });
  // null until the user has answered; nothing is sent to Discord before that
  const [discordActivityChoice, setDiscordActivityChoice] = useState<boolean | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(DESKTOP_DISCORD_ACTIVITY_KEY);
      return raw === null ? null : raw === '1';
    } catch {
      return null;
    }
  });
  const [matchSaltsChoice, setMatchSaltsChoice] = useState<boolean | null>(loadMatchSaltsChoice);
  // Decided once per launch, so closing the popup without an answer does not reopen it until next time
  const [consentsToAsk, setConsentsToAsk] = useState<DesktopConsentId[]>(() =>
    isDesktop
      ? unansweredConsents({ discord: discordActivityChoice, matchSalts: matchSaltsChoice })
      : []
  );
  const canOfferInstaller = useCanOfferInstaller();
  const [updateStatus, setUpdateStatus] = useState<DesktopUpdateStatus>('idle');
  const [availableUpdate, setAvailableUpdate] = useState<DesktopUpdateInfo | null>(null);
  const [updateProgress, setUpdateProgress] = useState<UpdateDownloadProgress | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [isAskingToUpdate, setIsAskingToUpdate] = useState(false);
  const [overlayState, setOverlayState] = useState<OverlayState>(DEFAULT_OVERLAY_STATE);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(() =>
    loadCachedAnnouncements(isDesktop ? 'desktop' : 'web')
  );
  const [dismissedAnnouncements, setDismissedAnnouncements] = useState<Record<string, number>>(() =>
    loadDismissedAnnouncementMap()
  );
  const [isAnnouncementsModalOpen, setIsAnnouncementsModalOpen] = useState<boolean>(false);
  const [isRefreshingAnnouncements, setIsRefreshingAnnouncements] = useState<boolean>(false);
  const lastAnnouncementsFetchRef = useRef<number>(0);

  const handleRefreshAnnouncements = useCallback(async () => {
    setIsRefreshingAnnouncements(true);
    try {
      const res = await fetchLiveAnnouncements({ isDesktop });
      setAnnouncements(res.announcements);
      lastAnnouncementsFetchRef.current = Date.now();
    } finally {
      setIsRefreshingAnnouncements(false);
    }
  }, [isDesktop]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const res = await fetchLiveAnnouncements({ isDesktop, signal: controller.signal });
      if (!controller.signal.aborted) {
        setAnnouncements(res.announcements);
        lastAnnouncementsFetchRef.current = Date.now();
      }
    })();

    const handleFocus = () => {
      if (Date.now() - lastAnnouncementsFetchRef.current > 10 * 60 * 1000) {
        void handleRefreshAnnouncements();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      controller.abort();
      window.removeEventListener('focus', handleFocus);
    };
  }, [isDesktop, handleRefreshAnnouncements]);

  const unreadAnnouncementCount = useMemo(
    () =>
      announcements.filter((item) => !isAnnouncementDismissed(item, dismissedAnnouncements)).length,
    [announcements, dismissedAnnouncements]
  );

  const handleDismissAnnouncement = useCallback((item: AnnouncementItem) => {
    const key = getAnnouncementDismissKey(item);
    setDismissedAnnouncements((prev) => {
      const next = { ...prev, [key]: Math.max(Date.now(), item.updatedAt) };
      saveDismissedAnnouncementMap(next);
      return next;
    });
  }, []);

  const handleMarkAllAnnouncementsRead = useCallback(() => {
    setDismissedAnnouncements((prev) => {
      const next = { ...prev };
      const now = Date.now();
      for (const item of announcements) {
        next[getAnnouncementDismissKey(item)] = Math.max(now, item.updatedAt);
      }
      saveDismissedAnnouncementMap(next);
      return next;
    });
  }, [announcements]);

  const handleRestoreAllAnnouncements = useCallback(() => {
    setDismissedAnnouncements({});
    saveDismissedAnnouncementMap({});
  }, []);

  const handleNavigateAnnouncementInternal = useCallback(
    (target: InternalAnnouncementNavTarget) => {
      setActivePage(target.page);
      if (typeof window !== 'undefined') {
        const base = buildRelativePageUrl(target.page, lang);
        const queryPart = target.sub
          ? `${base.includes('?') ? '&' : '?'}sub=${encodeURIComponent(target.sub)}`
          : '';
        const hashPart = target.hash ? `#${target.hash}` : '';
        window.history.replaceState(null, '', `${base}${queryPart}${hashPart}`);
        if (target.hash) {
          window.setTimeout(() => {
            const el = document.getElementById(target.hash);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    [lang]
  );
  const [isCheckingLatest, setIsCheckingLatest] = useState<boolean>(false);
  const [lastWatchCheckLabel, setLastWatchCheckLabel] = useState<string | null>(null);
  /** Newest match loaded or reported per account, whatever is on screen */
  const knownLatestMatchRef = useRef<Map<string, string>>(new Map());
  const announcedMatchIdRef = useRef<string | null>(null);
  const pendingNewMatchNotifyRef = useRef<string | null>(null);
  const desktopAppVersionRef = useRef<string>(DESKTOP_APP_VERSION);
  const autoUpdateEnabledRef = useRef<boolean>(autoUpdateEnabled);
  const notifiedUpdateVersionRef = useRef<string | null>(null);
  const autoInstallAttemptedVersionRef = useRef<string | null>(null);
  const isUpdatingRef = useRef<boolean>(false);
  const accountIdRef = useRef<string>('');
  const matchesRef = useRef<MatchRecord[]>([]);
  const isFetchingApiRef = useRef<boolean>(false);
  const selectedMatchIdRef = useRef<string | null>(null);
  const [matchWait, setMatchWait] = useState<MatchWait | null>(null);
  const matchWaitRef = useRef<MatchWait | null>(null);
  const matchRostersRef = useRef(matchRosters);
  const handleFetchAccountHistoryRef = useRef<
    | ((
        rawAccId: string,
        limit: number,
        knownPersonaName?: string | null,
        fromSearch?: boolean,
        keepSelection?: boolean
      ) => Promise<void>)
    | null
  >(null);
  const handleFetchSingleMatchRef = useRef<
    ((matchId: string, rawAccId: string, fromSearch?: boolean, waiting?: 'saved' | 'steam') => Promise<void>) | null
  >(null);

  useEffect(() => {
    desktopAppVersionRef.current = desktopAppVersion;
  }, [desktopAppVersion]);

  useEffect(() => {
    autoUpdateEnabledRef.current = autoUpdateEnabled;
  }, [autoUpdateEnabled]);

  useEffect(() => {
    accountIdRef.current = accountId;
  }, [accountId]);

  useEffect(() => {
    matchesRef.current = matches;
  }, [matches]);

  useEffect(() => {
    selectedMatchIdRef.current = selectedMatchId;
  }, [selectedMatchId]);

  useEffect(() => {
    matchRostersRef.current = matchRosters;
  }, [matchRosters]);

  useEffect(() => {
    isFetchingApiRef.current = isFetchingApi;
  }, [isFetchingApi]);

  const loadCareerHeroStatsForAccount = useCallback(
    async (
      targetAccountId: string,
      opts?: { heroMapOverride?: Record<number, string>; playerLabel?: string | null }
    ) => {
      const parsed = normalizeSteamAccountId(targetAccountId);
      if (!parsed.valid) return;
      const seq = ++careerFetchSeqRef.current;
      setIsLoadingCareerStats(true);
      try {
        const rows = await fetchPlayerCareerHeroStatsFromApi({
          accountId: parsed.accountId,
          heroMap: opts?.heroMapOverride || heroMap,
        });
        if (careerFetchSeqRef.current !== seq) return;
        setCareerHeroStats(rows);
        setCareerPlayerLabel(opts?.playerLabel || `ID: ${parsed.accountId}`);
      } catch {
        if (careerFetchSeqRef.current !== seq) return;
        // Silently fall back to loaded-match hero stats when career API fails
        setCareerHeroStats([]);
      } finally {
        if (careerFetchSeqRef.current === seq) {
          setIsLoadingCareerStats(false);
        }
      }
    },
    [heroMap]
  );

  const showToast = useCallback((title: string, message: string, isError = false) => {
    setToast({ visible: true, title, message, isError });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 4500);
  }, []);

  const handleSyncDictionaries = useCallback(
    async (notify = false) => {
      setIsSyncingDict(true);
      try {
        const [heroRes, itemRes, heroStatsRes] = await Promise.all([
          syncHeroDictionaryFromApi(heroMap, heroImageMap),
          syncItemDictionaryFromApi(itemMap),
          syncHeroStatsFromApi(heroStatsMap),
        ]);
        saveHeroCache(heroRes.map);
        saveHeroImageCache(heroRes.imageMap);
        saveItemCache(itemRes.map);
        saveHeroStatsCache(heroStatsRes.map);
        setHeroMap(heroRes.map);
        setHeroImageMap(heroRes.imageMap);
        setItemMap(itemRes.map);
        setHeroStatsMap(heroStatsRes.map);
        setDictStatusNote(itemRes.note);

        setMatches((prev) => reResolveMatches(prev, heroRes.map, itemRes.map));

        if (notify) {
          showToast(
            tx('辞書・ヒーロー統計を最新化しました', 'Dictionaries & Hero Stats Synced'),
            tx(
              `ヒーロー ${Object.keys(heroRes.map).length}件 / アイテム ${Object.keys(itemRes.map).length}件 / ロール統計 ${Object.keys(heroStatsRes.map).length}件 を同期しました。`,
              `Synced ${Object.keys(heroRes.map).length} heroes, ${Object.keys(itemRes.map).length} items, and ${Object.keys(heroStatsRes.map).length} hero role benchmarks.`
            )
          );
        }
      } finally {
        setIsSyncingDict(false);
      }
    },
    [heroMap, heroImageMap, itemMap, heroStatsMap, showToast, tx]
  );

  useEffect(() => {
    trackEvent('pageview', lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activePage === 'meta') trackEvent('view_meta', lang);
    else if (activePage === 'heroes') trackEvent('view_heroes', lang);
    else if (activePage === 'items') trackEvent('view_items', lang);
    else if (activePage === 'macro') trackEvent('view_macro', lang);
    else if (activePage === 'guide') trackEvent('view_guide', lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage]);

  useEffect(() => {
    const onPopState = () => {
      const page = resolvePageFromLocation(window.location.pathname, window.location.search);
      // An older entry can still name a match that is no longer the one on screen
      if (page === 'analyzer' && pickLoadParams(window.location.search) !== loadParamsRef.current) {
        window.history.replaceState(null, '', `${analyzerUrl()}${window.location.hash}`);
      }
      setActivePageState(page);
      setGuideHero(resolveHeroFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [analyzerUrl]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const meta = getRouteSeo(activePage, lang, guideHero);
    const canonicalUrl = buildPageUrl(activePage, lang, guideHero);
    const jaUrl = buildPageUrl(activePage, 'ja', guideHero);
    const enUrl = buildPageUrl(activePage, 'en', guideHero);

    document.title = meta.title;
    const setMeta = (selector: string, attr: string, value: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', meta.description);
    setMeta('meta[property="og:title"]', 'content', meta.ogTitle);
    setMeta('meta[property="og:description"]', 'content', meta.ogDescription);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[property="og:locale"]', 'content', lang === 'en' ? 'en_US' : 'ja_JP');
    setMeta('meta[property="og:locale:alternate"]', 'content', lang === 'en' ? 'ja_JP' : 'en_US');
    setMeta('meta[name="twitter:title"]', 'content', meta.ogTitle);
    setMeta('meta[name="twitter:description"]', 'content', meta.ogDescription);
    setMeta('link[rel="canonical"]', 'href', canonicalUrl);
    setMeta('link[rel="alternate"][hreflang="ja"]', 'href', jaUrl);
    setMeta('link[rel="alternate"][hreflang="en"]', 'href', enUrl);
    setMeta('link[rel="alternate"][hreflang="x-default"]', 'href', jaUrl);

    const targetUrl = buildRelativePageUrl(activePage, lang, window.location.search, guideHero);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (targetUrl !== currentUrl) {
      // `/macro#micro` のような直リンクの行き先を、?lang=en を足すときに落とさない
      window.history.replaceState(null, '', `${targetUrl}${window.location.hash}`);
    }
  }, [activePage, lang, guideHero]);

  useEffect(() => {
    clearSavedAccountId();
    clearSavedMatchesStorage();
    void handleSyncDictionaries(false);

    const params = new URLSearchParams(window.location.search);
    const loadParams = new URLSearchParams(loadParamsRef.current);
    const matchParam = loadParams.get('match');
    const playerParam = loadParams.get('player');
    const accountParam = loadParams.get('account');
    const tabParam = params.get('tab');

    if (tabParam === 'meta' || tabParam === 'heroes' || tabParam === 'items' || tabParam === 'macro') {
      setActivePage(tabParam, { replace: true });
    }

    if (matchParam) {
      const parsedMatch = normalizeMatchId(matchParam);
      if (parsedMatch.valid) {
        const parsedPlayer = playerParam ? normalizeSteamAccountId(playerParam) : null;
        void handleFetchSingleMatch(
          parsedMatch.matchId,
          parsedPlayer && parsedPlayer.valid ? parsedPlayer.accountId : ''
        );
      }
    } else if (accountParam) {
      void handleFetchAccountHistory(accountParam, 10);
    }
    // Run initial dictionary sync and ensure fresh opens without URL params start cleared
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const trimmed = accountId.trim();
    if (!trimmed || trimmed.length < 2 || isLikelySteamIdInput(trimmed)) {
      setPlayerCandidates([]);
      setPlayerSearchNote(null);
      setIsSearchingPlayers(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingPlayers(true);
      setPlayerSearchNote(null);
      try {
        const list = await searchSteamPlayersByName(trimmed, {
          limit: 12,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setPlayerCandidates(list);
        setPlayerSearchNote(
          list.length === 0
            ? tx(
                `「${trimmed}」に一致するプレイヤーが見つかりませんでした。`,
                `No players matching "${trimmed}" were found.`
              )
            : null
        );
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setPlayerCandidates([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingPlayers(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accountId, tx]);

  const handleAccountIdChange = (id: string) => {
    setAccountId(id);
  };

  /** Calls off whatever is still being fetched. Its answer is ignored when it arrives. */
  const cancelPendingLoads = () => {
    loadSeqRef.current += 1;
    setIsFetchingApi(false);
    setIsSearchingPlayers(false);
    setApiStatus((prev) => (prev.type === 'loading' ? { type: 'idle', message: '' } : prev));
  };

  const selectListMatch = (id: string | null) => {
    setSelectedMatchId(id);
    setViewedParticipant(null);
  };

  const handleLoadSample = () => {
    trackEvent('load_sample', lang);
    cancelPendingLoads();
    forgetLoadParams();
    careerFetchSeqRef.current += 1;
    updateMatchWait(null);
    const sample = sortMatchesNewestFirst(createSampleMatches());
    setMatches(sample);
    setCareerHeroStats(createSampleCareerHeroStats());
    setCareerPlayerLabel(null);
    setIsLoadingCareerStats(false);
    selectListMatch(sample[0]?.id || null);
    setResultFilter('ALL');
    setHeroFilter(null);
    showToast(
      tx('サンプルデータを読み込みました', 'Sample Matches Loaded'),
      tx(
        '最新順（#1 ウォーデン 51:04 → #2 ナース・ハロウ 32:29 ...）と通算ヒーロー戦績を表示しています。',
        'Showing 5 sample matches newest first (#1 Warden 51:04 → #2 Nurse Harrow 32:29 ...) with career hero stats.'
      )
    );
  };

  const handleClearData = () => {
    setIsConfirmingClear(false);
    cancelPendingLoads();
    clearSeqRef.current += 1;
    forgetLoadParams();
    knownLatestMatchRef.current.clear();
    setViewedParticipant(null);
    careerFetchSeqRef.current += 1;
    setMatches([]);
    setCareerHeroStats([]);
    setCareerPlayerLabel(null);
    setIsLoadingCareerStats(false);
    setSelectedMatchId(null);
    setMatchRosters({});
    autoRosterAttemptedRef.current.clear();
    autoProfileEnrichedRef.current.clear();
    setAccountId('');
    setPlayerCandidates([]);
    setPlayerSearchNote(null);
    setIsSearchingPlayers(false);
    setResultFilter('ALL');
    setHeroFilter(null);
    setApiStatus({ type: 'idle', message: '' });
    updateMatchWait(null);
    clearSavedMatchesStorage();
    void clearPlayerCache();
    clearSavedAccountId();
    clearMatchGoals();
    setMatchGoals({});
    showToast(
      tx('データを消去しました', 'Data Cleared'),
      tx('戦績と、目標・達成履歴を消去しました。', 'Match records, goals, and goal results have been removed.')
    );
  };

  const handleDeleteMatch = (id: string) => {
    const next = matches.filter((m) => m.id !== id);
    setMatches(next);
    if (selectedMatchId === id) {
      setSelectedMatchId(next[0]?.id || null);
    }
    showToast(
      tx('試合を削除しました', 'Match Deleted'),
      tx('選択された試合記録を削除しました。', 'The selected match record has been removed.')
    );
  };

  const handleAddManualMatch = (record: MatchRecord) => {
    trackEvent('manual_submit', lang);
    setMatches((prev) => sortMatchesNewestFirst([record, ...prev]));
    setSelectedMatchId(record.id);
    setResultFilter('ALL');
    setHeroFilter(null);
    showToast(
      tx('手入力の試合を保存しました', 'Manual Match Saved'),
      tx(
        `${formatHeroName(record.hero)} の試合記録を追加し、診断パネルに反映しました。`,
        `Added ${formatHeroName(record.hero)} match and opened it in the diagnosis panel.`
      )
    );
  };

  const handleUpdateMatch = (matchId: string, patch: Partial<MatchRecord>) => {
    if (matches.some((m) => m.id === matchId)) {
      setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, ...patch } : m)));
      return;
    }
    // A participant opened from the scoreboard is not in the list
    setMatchRosters((prev) => {
      const entry = Object.entries(prev).find(([, roster]) => roster.some((p) => p.id === matchId));
      if (!entry) return prev;
      return { ...prev, [entry[0]]: entry[1].map((p) => (p.id === matchId ? { ...p, ...patch } : p)) };
    });
  };

  const translateApiProgress = useCallback(
    (msg: string) => {
      if (!isEn) return msg;
      const historyMatch = msg.match(/^Steam ID \(([^)]+)\) の対戦履歴を取得中/);
      if (historyMatch) return `Fetching match history for Steam ID (${historyMatch[1]})...`;
      const detailMatch = msg.match(/^試合詳細・購入ビルドを取得中 \((\d+) \/ (\d+) 試合\)/);
      if (detailMatch) return `Fetching match details & build timelines (${detailMatch[1]} / ${detailMatch[2]})...`;
      const itemMatch = msg.match(/^未登録アイテム \((\d+)件\) を照会中/);
      if (itemMatch) return `Resolving uncached shop items (${itemMatch[1]})...`;
      return msg;
    },
    [isEn]
  );

  const handleFetchAccountHistory = async (
    rawAccId: string,
    limit: number,
    knownPersonaName?: string | null,
    fromSearch = false,
    keepSelection = false
  ) => {
    trackEvent('api_fetch', lang);
    const trimmedInput = rawAccId.trim();
    if (!trimmedInput) {
      const errMsg = tx(
        'プレイヤー名 または Steam Account ID（32-bit / 64-bit）を入力してください。',
        'Please enter a player name or Steam Account ID (32-bit / 64-bit).'
      );
      setApiStatus({ type: 'error', message: errMsg });
      showToast(tx('入力エラー', 'Input Error'), errMsg, true);
      return;
    }

    cancelPendingLoads();
    const loadSeq = loadSeqRef.current;
    const isStale = () => loadSeqRef.current !== loadSeq;
    let careerSeq = -1;

    let resolvedAccId = '';
    let wasConverted = false;
    let resolvedPersonaName = knownPersonaName || null;

    const parsedAcc = normalizeSteamAccountId(trimmedInput);
    if (parsedAcc.valid) {
      resolvedAccId = parsedAcc.accountId;
      wasConverted = parsedAcc.wasConverted;
    } else if (/steamcommunity\.com\/id\//i.test(trimmedInput)) {
      const errMsg = tx(
        parsedAcc.error || 'カスタムURLではなく、プレイヤー名または数値の Steam ID を入力してください。',
        'Please enter a player name or numeric Steam ID rather than a custom vanity URL.'
      );
      setApiStatus({ type: 'error', message: errMsg });
      showToast(tx('入力エラー', 'Input Error'), errMsg, true);
      return;
    } else {
      // Search by player name
      setIsSearchingPlayers(true);
      setPlayerSearchNote(null);
      setApiStatus({
        type: 'loading',
        message: tx(`プレイヤー名「${trimmedInput}」を検索中...`, `Searching Steam players for "${trimmedInput}"...`),
      });
      try {
        const candidates = await searchSteamPlayersByName(trimmedInput, { limit: 50 });
        if (isStale()) return;
        setIsSearchingPlayers(false);
        if (candidates.length === 0) {
          if (fromSearch) trackSearch('name', trimmedInput, false);
          const msg = tx(
            `「${trimmedInput}」に一致する Steam プレイヤーが見つかりませんでした。別の表記や Steam ID でお試しください。`,
            `No Steam players matched "${trimmedInput}". Try a different name or numeric Steam ID.`
          );
          setPlayerCandidates([]);
          setPlayerSearchNote(
            tx(
              `「${trimmedInput}」に一致するプレイヤーが見つかりませんでした。`,
              `No players matching "${trimmedInput}" were found.`
            )
          );
          setApiStatus({ type: 'error', message: msg });
          showToast(tx('プレイヤーが見つかりません', 'Player Not Found'), msg, true);
          return;
        }
        if (candidates.length === 1) {
          resolvedAccId = candidates[0].accountId;
          resolvedPersonaName = candidates[0].personaName;
          setPlayerCandidates([]);
          setPlayerSearchNote(null);
          handleAccountIdChange(resolvedAccId);
        } else {
          setPlayerCandidates(candidates);
          setPlayerSearchNote(null);
          setApiStatus({
            type: 'idle',
            message: '',
          });
          return;
        }
      } catch (err) {
        if (isStale()) return;
        setIsSearchingPlayers(false);
        const msg = formatDeadlockApiError(err, lang);
        setApiStatus({
          type: 'error',
          message: tx(`プレイヤー検索に失敗しました。${msg}`, `Player search failed. ${msg}`),
        });
        showToast(tx('プレイヤー検索エラー', 'Player Search Error'), msg, true);
        return;
      }
    }

    const accId = resolvedAccId;
    if (accId !== accountId) {
      handleAccountIdChange(accId);
    }
    setPlayerCandidates([]);
    setPlayerSearchNote(null);
    if (matchWaitRef.current && !keepsWaitingFor(matchWaitRef.current, matchesRef.current, accId)) {
      updateMatchWait(null);
    }

    setIsFetchingApi(true);

    // 前に読み込んだプレイヤーは、保存済みの戦績を先に出してから最新を確認する
    const saved = matches.some((m) => m.accountId === accId) ? null : await loadSavedPlayer(accId);
    if (isStale()) return;
    const savedAtLabel = saved
      ? new Date(saved.savedAt).toLocaleString(isEn ? 'en-US' : 'ja-JP', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
    const savedMatches = saved ? reResolveMatches(saved.matches, heroMap, itemMap).slice(0, limit) : [];
    if (saved) {
      const savedIds = savedMatches.flatMap((m) => (m.matchId ? [String(m.matchId)] : []));
      const savedRosters = await loadSavedRosters(savedIds);
      if (isStale()) return;
      if (!loadParamsDescribe(loadParamsRef.current, { accountId: accId })) forgetLoadParams();
      if (savedIds[0]) knownLatestMatchRef.current.set(accId, savedIds[0]);
      setMatchRosters((prev) => ({ ...savedRosters, ...prev }));
      setMatches(savedMatches);
      selectListMatch(savedMatches[0]?.id || null);
      setCareerHeroStats(saved.careerStats);
      setCareerPlayerLabel(resolvedPersonaName || saved.personaName || `ID: ${accId}`);
      setResultFilter('ALL');
      setHeroFilter(null);
    }

    setApiStatus({
      type: 'loading',
      message: saved
        ? tx(
            `保存済みの戦績（${savedAtLabel} 時点）を表示中です。新しい試合を確認しています...`,
            `Showing saved matches from ${savedAtLabel}. Checking for new ones...`
          )
        : resolvedPersonaName
        ? tx(
            `${resolvedPersonaName} (ID: ${accId}) の対戦履歴を取得中...`,
            `Fetching match history for ${resolvedPersonaName} (ID: ${accId})...`
          )
        : wasConverted
          ? tx(
              `64-bit Steam ID等を 32-bit Account ID (${accId}) に変換し、対戦履歴を取得中...`,
              `Converted Steam ID to 32-bit Account ID (${accId}) and fetching match history...`
            )
          : tx(
              `辞書同期と Steam ID (${accId}) の対戦履歴を取得中...`,
              `Syncing dictionaries & fetching match history for Steam ID (${accId})...`
            ),
    });

    try {
      let currentHeroMap = heroMap;
      let currentItemMap = itemMap;
      if (Object.keys(currentItemMap).length < 50 || Object.keys(heroImageMap).length < 10) {
        const [heroRes, itemRes] = await Promise.all([
          syncHeroDictionaryFromApi(currentHeroMap, heroImageMap),
          syncItemDictionaryFromApi(currentItemMap),
        ]);
        currentHeroMap = heroRes.map;
        currentItemMap = itemRes.map;
        saveHeroCache(currentHeroMap);
        saveHeroImageCache(heroRes.imageMap);
        saveItemCache(currentItemMap);
        setHeroMap(currentHeroMap);
        setHeroImageMap(heroRes.imageMap);
        setItemMap(currentItemMap);
        setDictStatusNote(itemRes.note);
      }

      if (isStale()) return;
      careerSeq = ++careerFetchSeqRef.current;
      setIsLoadingCareerStats(true);
      const [result, profileMap, fetchedCareerRows] = await Promise.all([
        fetchAccountMatchesFromApi({
          accountId: accId,
          limit,
          heroMap: currentHeroMap,
          itemMap: currentItemMap,
          existingMatches: matches,
          loadSavedRosters,
          onProgress: (msg) => {
            if (!saved && !isStale()) setApiStatus({ type: 'loading', message: translateApiProgress(msg) });
          },
        }),
        resolvedPersonaName
          ? Promise.resolve({ [accId]: resolvedPersonaName } as Record<string, string>)
          : fetchSteamProfilesByIds([accId]),
        fetchPlayerCareerHeroStatsFromApi({
          accountId: accId,
          heroMap: currentHeroMap,
        }).catch(() => saved?.careerStats ?? ([] as PlayerHeroCareerStats[])),
      ]);

      if (isStale()) return;

      const finalPersonaName = resolvedPersonaName || profileMap[result.accountId] || profileMap[accId] || null;
      if (fromSearch) trackSearch('player', accId, true, finalPersonaName ?? '');
      if (careerFetchSeqRef.current === careerSeq) {
        setCareerHeroStats(fetchedCareerRows);
        setCareerPlayerLabel(finalPersonaName || `ID: ${result.accountId}`);
        setIsLoadingCareerStats(false);
      }

      if (result.accountId !== accountId) {
        handleAccountIdChange(result.accountId);
      }

      saveItemCache(result.itemMap);
      setItemMap(result.itemMap);

      // Replace displayed list cleanly with the requested player's matches and populate all 12-player rosters automatically
      autoRosterAttemptedRef.current.clear();
      autoProfileEnrichedRef.current.clear();
      setMatchRosters((prev) => ({
        ...prev,
        ...result.rostersByMatchId,
      }));
      const enrichedMatches = finalPersonaName
        ? result.matches.map((m) => ({ ...m, personaName: m.personaName || finalPersonaName }))
        : result.matches;
      const nextMatches = sortMatchesNewestFirst(enrichedMatches);
      if (!loadParamsDescribe(loadParamsRef.current, { accountId: accId })) forgetLoadParams();
      const newestLoadedId = nextMatches.find((m) => m.matchId)?.matchId;
      if (newestLoadedId) knownLatestMatchRef.current.set(result.accountId, String(newestLoadedId));
      setMatches(nextMatches);
      if (!saved && !keepSelection) setViewedParticipant(null);
      // 保存済みの戦績を見ている間に別の試合を選んでいたら、選んだ試合のままにする
      const newestSavedId = savedMatches[0]?.id;
      setSelectedMatchId((prev) =>
        (saved || keepSelection) && prev !== newestSavedId && nextMatches.some((m) => m.id === prev)
          ? prev
          : nextMatches[0]?.id || null
      );
      if (!saved && !keepSelection) {
        setResultFilter('ALL');
        setHeroFilter(null);
      }
      void saveRosters(result.rostersByMatchId);
      void savePlayer({
        accountId: result.accountId,
        personaName: finalPersonaName,
        matches: nextMatches,
        careerStats: fetchedCareerRows,
      });

      const shortageNote =
        result.totalAvailableCount < limit
          ? tx(
              `（API側に保存されている履歴自体が ${result.totalAvailableCount} 件のみのため全件を表示中。未収録試合は検索欄の下のMatch IDから直接取得できます）`,
              ` (Only ${result.totalAvailableCount} match(es) available in API history; missing matches can be fetched directly via Match ID.)`
            )
          : '';
      const playerDisp = finalPersonaName
        ? `${finalPersonaName} (ID: ${result.accountId})`
        : `Steam ID (${result.accountId})`;

      setApiStatus({
        type: 'success',
        message: tx(
          `${playerDisp} から ${result.importedCount} 試合の戦績・戦闘ダメージ・購入/売却ビルドを最新順で読み込みました！${shortageNote}`,
          `Loaded ${result.importedCount} matches (stats, combat damage & build timelines) from ${playerDisp} newest first!${shortageNote}`
        ),
      });
      showToast(
        tx('API取得成功', 'Matches Loaded'),
        tx(
          `${playerDisp} の ${result.importedCount}試合を表示しました。`,
          `Displayed ${result.importedCount} matches for ${playerDisp}.`
        )
      );
    } catch (err) {
      if (isStale()) return;
      if (fromSearch && !isDeadlockApiConnectivityError(err)) {
        trackSearch('player', accId, false, resolvedPersonaName ?? '');
      }
      const msg = formatDeadlockApiError(err, lang);
      setApiStatus({
        type: 'error',
        message: saved
          ? tx(
              `最新の戦績を確認できなかったため、保存済みの戦績（${savedAtLabel} 時点）を表示しています。${msg}`,
              `Could not check for new matches, so saved ones from ${savedAtLabel} are shown. ${msg}`
            )
          : msg,
      });
      showToast(tx('API取得エラー', 'API Fetch Error'), msg, true);
    } finally {
      if (!isStale()) setIsFetchingApi(false);
      if (careerFetchSeqRef.current === careerSeq) setIsLoadingCareerStats(false);
    }
  };

  const handleSelectPlayerCandidate = (cand: SteamPlayerSearchCandidate, limit: number) => {
    setPlayerCandidates([]);
    setPlayerSearchNote(null);
    setAccountId(cand.accountId);
    void handleFetchAccountHistory(cand.accountId, limit, cand.personaName, true);
  };

  const handleFetchPlayerProfile = (targetAccountId: string, personaName?: string | null) => {
    const cleanId = targetAccountId.trim();
    if (!cleanId || isFetchingApi) return;
    setActivePage('analyzer');
    void handleFetchAccountHistory(cleanId, 10, personaName);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const updateMatchWait = (next: MatchWait | null) => {
    matchWaitRef.current = next;
    setMatchWait(next);
  };

  /** `waiting` は保存待ちの自動確認。見つかるまで画面には何も出さない */
  const handleFetchSingleMatch = async (
    matchId: string,
    rawAccId: string,
    fromSearch = false,
    waiting?: 'saved' | 'steam'
  ) => {
    const wait = waiting ? matchWaitRef.current : null;
    if (!waiting) {
      updateMatchWait(null);
      trackEvent('api_fetch', lang);
    }
    const parsedMatch = normalizeMatchId(matchId);
    if (!parsedMatch.valid) {
      const errMsg = tx(
        parsedMatch.error || '数値形式の Match ID（例: 152981296）を入力してください。',
        'Please enter a numeric Match ID (e.g. 152981296).'
      );
      setApiStatus({ type: 'error', message: errMsg });
      showToast(tx('入力エラー', 'Input Error'), errMsg, true);
      return;
    }
    const cleanMatchId = parsedMatch.matchId;

    // The automatic re-check calls nothing off, and only clearing the data calls it off
    if (!waiting) cancelPendingLoads();
    const loadSeq = loadSeqRef.current;
    const clearSeq = clearSeqRef.current;
    const isCleared = () => clearSeqRef.current !== clearSeq;
    const isStale = () => isCleared() || (!waiting && loadSeqRef.current !== loadSeq);

    let accId = '';
    if (rawAccId.trim()) {
      const parsedAcc = normalizeSteamAccountId(rawAccId);
      if (parsedAcc.valid) {
        accId = parsedAcc.accountId;
      }
    }

    if (!waiting) {
      setIsFetchingApi(true);
      setApiStatus({
        type: 'loading',
        message: tx(
          `Match ID (${cleanMatchId}) の全参加プレイヤー・メタデータ・ビルドを取得中...`,
          `Fetching Match ID (${cleanMatchId}) full 12-player metadata & build timelines...`
        ),
      });
    }

    try {
      let currentHeroMap = heroMap;
      let currentItemMap = itemMap;
      if (Object.keys(currentItemMap).length < 50 || Object.keys(heroImageMap).length < 10) {
        const [heroRes, itemRes] = await Promise.all([
          syncHeroDictionaryFromApi(currentHeroMap, heroImageMap),
          syncItemDictionaryFromApi(currentItemMap),
        ]);
        currentHeroMap = heroRes.map;
        currentItemMap = itemRes.map;
        saveHeroCache(currentHeroMap);
        saveHeroImageCache(heroRes.imageMap);
        saveItemCache(currentItemMap);
        setHeroMap(currentHeroMap);
        setHeroImageMap(heroRes.imageMap);
        setItemMap(currentItemMap);
        setDictStatusNote(itemRes.note);
      }

      const maxOrder = matches.reduce((max, m) => Math.max(max, m.orderIndex || 0), 1000);
      const { match, allPlayerRecords, itemMap: updatedItemMap, matchedByAccountId } = await fetchMatchWithLocalKey(
        {
          matchId: cleanMatchId,
          accountId: accId,
          heroMap: currentHeroMap,
          itemMap: currentItemMap,
          orderIndex: maxOrder + 10,
          savedDataOnly: waiting === 'saved',
        },
        () => !isCleared()
      );
      if (isStale()) return;
      if (waiting) {
        // 待つのをやめた、または別の取得が動いている。後者は次の確認で、端末に保存した分から出す
        if (matchWaitRef.current !== wait || isFetchingApiRef.current) return;
        updateMatchWait(null);
      }

      if (fromSearch) trackSearch('match', cleanMatchId, true);
      saveItemCache(updatedItemMap);
      setItemMap(updatedItemMap);

      setMatchRosters((prev) => ({
        ...prev,
        [cleanMatchId]: allPlayerRecords,
      }));

      const nextMatches = sortMatchesNewestFirst([
        match,
        ...matchesRef.current.filter((m) => String(m.matchId) !== String(cleanMatchId)),
      ]);
      setMatches(nextMatches);
      // 待っている間に別の試合を見始めていたら、表示は切り替えない
      const keepView = wait !== null && shouldKeepView(wait, matchesRef.current, selectedMatchIdRef.current);
      if (!keepView) {
        if (!loadParamsDescribe(loadParamsRef.current, { matchId: cleanMatchId, accountId: accId })) forgetLoadParams();
        selectListMatch(match.id);
        setResultFilter('ALL');
        setHeroFilter(null);
      }
      if (match.accountId && !keepView) {
        void loadCareerHeroStatsForAccount(match.accountId, {
          heroMapOverride: currentHeroMap,
          playerLabel: match.personaName || `ID: ${match.accountId}`,
        });
      }

      const heroDisp = formatHeroName(match.hero);
      const playerLabel = match.personaName
        ? `${match.personaName} (${heroDisp})`
        : `${heroDisp} / ID: ${match.accountId || '-'}`;

      setApiStatus({
        type: 'success',
        message: matchedByAccountId
          ? tx(
              `Match ID: ${cleanMatchId}（${playerLabel}・全${allPlayerRecords.length}人）を読み込みました！すぐ下の「試合スコアボード」から他の参加プレイヤーにも切り替えられます。`,
              `Loaded Match ID: ${cleanMatchId} (${playerLabel} · ${allPlayerRecords.length} players)! Click any participant in the Match Scoreboard below to switch perspective.`
            )
          : tx(
              `Match ID: ${cleanMatchId} の全${allPlayerRecords.length}人を取得しました（初期表示: ${playerLabel}）。すぐ下の「試合スコアボード」から任意プレイヤーへ切り替えられます。`,
              `Loaded ${allPlayerRecords.length} players for Match ID: ${cleanMatchId} (showing ${playerLabel}). Switch to any participant from the Match Scoreboard below.`
            ),
      });
      showToast(
        tx('試合データ取得完了', 'Match Loaded'),
        tx(
          keepView
            ? `待っていた Match ID: ${cleanMatchId} を一覧に追加しました。`
            : `Match ID: ${cleanMatchId}（全${allPlayerRecords.length}人）を表示しました。`,
          `Loaded Match ID: ${cleanMatchId} (${allPlayerRecords.length} players).`
        )
      );
    } catch (err) {
      if (isStale()) return;
      if (waiting) {
        if (wait && matchWaitRef.current === wait) updateMatchWait(waitAfterMiss(wait, waiting, err, Date.now()));
        return;
      }
      if (fromSearch && !isDeadlockApiConnectivityError(err)) {
        trackSearch('match', cleanMatchId, false);
      }
      const nextWait = createMatchWait(
        err,
        { accountId: accId, selectedAtStart: selectedMatchIdRef.current },
        Date.now()
      );
      if (nextWait) {
        updateMatchWait(nextWait);
        setApiStatus({ type: 'idle', message: '' });
        return;
      }
      const msg = formatDeadlockApiError(err, lang);
      setApiStatus({
        type: 'error',
        message: msg,
      });
      showToast(tx('取得エラー', 'Fetch Error'), msg, true);
    } finally {
      if (!waiting && !isStale()) setIsFetchingApi(false);
    }
  };

  const handleLoadMatchRoster = useCallback(
    async (
      matchId: string,
      preferredAccountId?: string | null,
      options?: { silent?: boolean }
    ) => {
      setIsLoadingRoster(true);
      const clearSeq = clearSeqRef.current;
      const isCleared = () => clearSeqRef.current !== clearSeq;
      try {
        let currentHeroMap = heroMap;
        let currentItemMap = itemMap;
        if (Object.keys(currentItemMap).length < 50 || Object.keys(heroImageMap).length < 10) {
          const [heroRes, itemRes] = await Promise.all([
            syncHeroDictionaryFromApi(currentHeroMap, heroImageMap),
            syncItemDictionaryFromApi(currentItemMap),
          ]);
          currentHeroMap = heroRes.map;
          currentItemMap = itemRes.map;
          saveHeroCache(currentHeroMap);
          saveHeroImageCache(heroRes.imageMap);
          saveItemCache(currentItemMap);
          setHeroMap(currentHeroMap);
          setHeroImageMap(heroRes.imageMap);
          setItemMap(currentItemMap);
        }

        const targetMatch = matches.find((m) => m.matchId === matchId);
        const { allPlayerRecords, itemMap: updatedItemMap } = await fetchMatchWithLocalKey(
          {
            matchId,
            accountId: preferredAccountId || '',
            heroMap: currentHeroMap,
            itemMap: currentItemMap,
            orderIndex: targetMatch?.orderIndex || 1000,
            // 自動の読み込みで Steam の枠を使い切らない。画面のボタンからは取り寄せる
            savedDataOnly: options?.silent,
          },
          () => !isCleared()
        );
        if (isCleared()) return;

        saveItemCache(updatedItemMap);
        setItemMap(updatedItemMap);
        setMatchRosters((prev) => ({
          ...prev,
          [matchId]: allPlayerRecords,
        }));
        if (!options?.silent) {
          showToast(
            tx('スコアボード取得完了', 'Scoreboard Loaded'),
            tx(
              `Match ID: ${matchId} の全${allPlayerRecords.length}人を読み込みました。`,
              `Loaded ${allPlayerRecords.length} players for Match ID: ${matchId}.`
            )
          );
        }
      } catch (err) {
        const msg = formatDeadlockApiError(err, lang);
        if (!options?.silent && !isCleared()) {
          showToast(tx('スコアボード取得エラー', 'Scoreboard Load Error'), msg, true);
        }
      } finally {
        setIsLoadingRoster(false);
      }
    },
    [heroMap, heroImageMap, itemMap, lang, matches, showToast, tx]
  );

  const handleSelectMatchParticipant = (matchId: string, participantAccountId: string) => {
    const roster = matchRosters[matchId];
    if (!roster) return;
    const candidate = roster.find((r) => r.accountId === participantAccountId);
    if (!candidate) return;

    const currentForMatch = matches.find((m) => String(m.matchId) === String(matchId));
    const listPlayerId = currentForMatch?.accountId;
    const entered = normalizeSteamAccountId(accountId);
    // The list shows one player's history: open the participant without putting them into it
    if (
      currentForMatch &&
      listPlayerId &&
      ((entered.valid && entered.accountId === listPlayerId) ||
        matches.some((m) => m.id !== currentForMatch.id && m.accountId === listPlayerId))
    ) {
      setSelectedMatchId(currentForMatch.id);
      setViewedParticipant(
        participantAccountId === listPlayerId
          ? null
          : { listMatchId: currentForMatch.id, accountId: participantAccountId }
      );
      return;
    }

    // A single match opened by its ID belongs to nobody yet, so the chosen participant becomes its player
    const replacement: MatchRecord = {
      ...candidate,
      orderIndex: currentForMatch?.orderIndex ?? candidate.orderIndex,
    };

    const nextMatches = sortMatchesNewestFirst(
      matches.map((m) => (m.id === currentForMatch?.id || String(m.matchId) === String(matchId) ? replacement : m))
    );
    setMatches(nextMatches);
    setSelectedMatchId(replacement.id);
    setHeroFilter(null);
    if (replacement.accountId) {
      void loadCareerHeroStatsForAccount(replacement.accountId, {
        playerLabel: replacement.personaName || `ID: ${replacement.accountId}`,
      });
    }
  };

  const handleCopyPrompt = async (text: string) => {
    trackEvent('copy_prompt', lang);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(
          tx('コーチング用プロンプトをコピーしました', 'Coaching Prompt Copied'),
          tx(
            'チャット欄にそのまま貼り付けて送信すると、詳しい改善アドバイスを受けられます。',
            'Paste directly into ChatGPT, Gemini, or Claude for detailed match coaching.'
          )
        );
        return;
      }
    } catch {
      // fall through to textarea copy fallback
    }

    try {
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(tmp);
      if (ok) {
        showToast(
          tx('コーチング用プロンプトをコピーしました', 'Coaching Prompt Copied'),
          tx(
            'チャット欄にそのまま貼り付けて送信すると、詳しい改善アドバイスを受けられます。',
            'Paste directly into ChatGPT, Gemini, or Claude for detailed match coaching.'
          )
        );
        return;
      }
    } catch {
      // report the failure below
    }

    showToast(
      tx('コピーに失敗しました', 'Copy Failed'),
      tx(
        'ブラウザのクリップボードの許可を確認して、もう一度お試しください。',
        'Check your browser clipboard permission and try again.'
      ),
      true
    );
  };

  const handleShareMatch = async (matchId: string, participantAccountId?: string | null) => {
    const langParam = lang === 'en' ? '&lang=en' : '';
    const query = participantAccountId
      ? `/?match=${encodeURIComponent(matchId)}&player=${encodeURIComponent(participantAccountId)}${langParam}`
      : `/?match=${encodeURIComponent(matchId)}${langParam}`;
    const shareUrl = `${publicSiteOrigin()}${query}`;
    window.history.replaceState(null, '', query);
    loadParamsRef.current = pickLoadParams(query.slice(1));

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        showToast(tx('共有URLをコピーしました', 'Share URL Copied'), `${shareUrl}`);
        return;
      }
    } catch {
      // fallback below
    }

    try {
      const tmp = document.createElement('textarea');
      tmp.value = shareUrl;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(tmp);
      if (ok) {
        showToast(tx('共有URLをコピーしました', 'Share URL Copied'), `${shareUrl}`);
        return;
      }
    } catch {
      // ignore
    }

    showToast(tx('URLを更新しました', 'URL Updated'), shareUrl);
  };

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (resultFilter !== 'ALL' && m.result !== resultFilter) return false;
      if (heroFilter && m.hero !== heroFilter) return false;
      return true;
    });
  }, [matches, resultFilter, heroFilter]);

  const selectedMatchIndex = useMemo(
    () => matches.findIndex((m) => m.id === selectedMatchId),
    [matches, selectedMatchId]
  );
  const selectedListMatch = selectedMatchIndex >= 0 ? matches[selectedMatchIndex] : null;
  const participantMatch = useMemo(() => {
    if (!viewedParticipant || !selectedListMatch?.matchId || viewedParticipant.listMatchId !== selectedListMatch.id) {
      return null;
    }
    return (
      matchRosters[selectedListMatch.matchId]?.find((p) => p.accountId === viewedParticipant.accountId) ?? null
    );
  }, [viewedParticipant, selectedListMatch, matchRosters]);
  const selectedMatch = participantMatch ?? selectedListMatch;
  // Averages and maps over several matches are only meaningful for the player on screen
  const matchesOfShownPlayer = useMemo(
    () => (participantMatch ? [participantMatch] : matches),
    [participantMatch, matches]
  );
  const selectedHeroId = useMemo(
    () => (selectedMatch ? resolveBuiltinHeroId(selectedMatch.heroId, selectedMatch.hero) : null),
    [selectedMatch]
  );

  useEffect(() => {
    if (!selectedHeroId) return;
    const cached = heroItemStatsByHeroId[selectedHeroId];
    const isFresh = cached && Date.now() - cached.fetchedAt < 1000 * 60 * 60 * 12;
    if (isFresh) return;

    let cancelled = false;
    void fetchHeroItemStatsFromApi({
      heroId: selectedHeroId,
      itemMap,
      heroTotalMatches: heroStatsMap[selectedHeroId]?.matches,
    }).then((snapshot) => {
      if (cancelled || !snapshot) return;
      setHeroItemStatsByHeroId((prev) => {
        const next = { ...prev, [selectedHeroId]: snapshot };
        saveHeroItemStatsCache(next);
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [selectedHeroId, itemMap, heroStatsMap, heroItemStatsByHeroId]);

  // Automatically fetch 12-player roster for any selected API match if not cached yet
  useEffect(() => {
    const matchId = selectedMatch?.matchId;
    if (!matchId || isFetchingApi || isLoadingRoster) return;
    const existing = matchRosters[matchId];
    if (existing && existing.length > 0) return;
    if (autoRosterAttemptedRef.current.has(matchId)) return;

    autoRosterAttemptedRef.current.add(matchId);
    void handleLoadMatchRoster(matchId, selectedMatch.accountId, { silent: true });
  }, [selectedMatch?.matchId, selectedMatch?.accountId, matchRosters, isFetchingApi, isLoadingRoster, handleLoadMatchRoster]);

  // Lazily enrich Steam persona names for the selected match's 12 players if missing
  useEffect(() => {
    const matchId = selectedMatch?.matchId;
    if (!matchId) return;
    const roster = matchRosters[matchId];
    if (!roster || roster.length === 0) return;
    if (autoProfileEnrichedRef.current.has(matchId)) return;

    const missingIds = roster
      .filter((r) => r.accountId && /^\d+$/.test(r.accountId) && !r.personaName)
      .map((r) => r.accountId!);
    autoProfileEnrichedRef.current.add(matchId);
    if (missingIds.length === 0) return;

    let cancelled = false;
    void fetchSteamProfilesByIds(missingIds).then((profileMap) => {
      if (cancelled || Object.keys(profileMap).length === 0) return;
      setMatchRosters((prev) => {
        const cur = prev[matchId];
        if (!cur) return prev;
        return {
          ...prev,
          [matchId]: cur.map((r) => {
            const name = r.accountId ? profileMap[r.accountId] : undefined;
            return name && !r.personaName ? { ...r, personaName: name } : r;
          }),
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, [selectedMatch?.matchId, matchRosters]);

  const kpi = useMemo(() => computeKpiSummary(matches), [matches]);

  // Goals belong to one player, so they are only offered while that player's own matches are loaded
  const goalAccountId = useMemo(() => {
    const parsed = normalizeSteamAccountId(accountId);
    return parsed.valid &&
      matches.some((m) => m.accountId === parsed.accountId && m.source !== 'sample')
      ? parsed.accountId
      : null;
  }, [accountId, matches]);
  const goalMatches = useMemo(
    () => (goalAccountId ? matches.filter((m) => m.accountId === goalAccountId) : []),
    [matches, goalAccountId]
  );

  // Re-read storage before every write so another open tab's goals are not overwritten
  useEffect(() => {
    if (matches.length === 0) return;
    const stored = loadMatchGoals();
    const next = recordGoalResults(stored, matches);
    if (next === stored) return;
    saveMatchGoals(next);
    setMatchGoals(next);
  }, [matches]);

  const handleSaveGoals = (accId: string, goals: MatchGoal[]) => {
    const next = setAccountGoals(loadMatchGoals(), accId, goals, Date.now());
    saveMatchGoals(next);
    setMatchGoals(next);
  };
  const loadedHeroRows = useMemo(() => buildCareerRowsFromMatches(matches), [matches]);
  const recentAvgRadar = useMemo(
    () => computeRecentAverageRadar(matches, (m) => evaluateMatch(m, heroStatsMap), 10),
    [matches, heroStatsMap]
  );

  const handleExportBackup = useCallback(() => {
    trackEvent('backup_export', lang);
    if (matches.length === 0) {
      showToast(
        tx('書き出すデータがありません', 'No Matches to Export'),
        tx('先に試合データを読み込むか手入力してください。', 'Load sample data or fetch matches first.'),
        true
      );
      return;
    }
    const json = exportMatchesBackupJson(matches, accountId);
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `deadlock-analyzer-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast(
      tx('バックアップJSONを書き出しました', 'Backup JSON Exported'),
      tx(
        `${matches.length}試合分の記録をダウンロードしました（PC⇔スマホ移行用）。`,
        `Downloaded ${matches.length} match record(s) for device backup or migration.`
      )
    );
  }, [matches, accountId, showToast, tx]);

  const handleImportBackup = useCallback(
    async (file: File) => {
    trackEvent('backup_import', lang);
      try {
        const rawText = await file.text();
        const parsed = parseMatchesBackupJson(rawText, heroMap, itemMap);
        const { merged, addedCount, updatedCount } = mergeImportedMatches(matches, parsed.matches);
        cancelPendingLoads();

        matchWaitRef.current = null;
        setMatchWait(null);
        setMatches(merged);
        if (!selectedMatchId || !merged.some((m) => m.id === selectedMatchId)) {
          setSelectedMatchId(merged[0]?.id || null);
        } else if (addedCount > 0 && matches.length === 0) {
          setSelectedMatchId(merged[0]?.id || null);
        }
        const effectiveAccId = parsed.accountId || accountId.trim();
        if (!accountId.trim() && parsed.accountId) {
          setAccountId(parsed.accountId);
        }
        if (effectiveAccId) {
          void loadCareerHeroStatsForAccount(effectiveAccId);
        }
        setResultFilter('ALL');
        setHeroFilter(null);
        setActivePage('analyzer');

        showToast(
          tx('バックアップJSONを復元しました', 'Backup JSON Restored'),
          tx(
            `新規追加 ${addedCount}件 / 更新 ${updatedCount}件（合計 ${merged.length}試合）を読み込みました。`,
            `Added ${addedCount} and updated ${updatedCount} match(es) (${merged.length} total).`
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : tx('JSON形式が不正です', 'Invalid JSON format');
        showToast(tx('バックアップ読込エラー', 'Backup Import Error'), msg, true);
      }
    },
    [accountId, heroMap, itemMap, loadCareerHeroStatsForAccount, matches, selectedMatchId, showToast, tx, lang]
  );

  const handleRefreshLatest = useCallback(() => {
    const trimmed = accountId.trim();
    if (!trimmed || isFetchingApi) return;
    setActivePage('analyzer');
    void handleFetchAccountHistory(trimmed, 10);
  }, [accountId, isFetchingApi, handleFetchAccountHistory]);

  handleFetchAccountHistoryRef.current = handleFetchAccountHistory;
  handleFetchSingleMatchRef.current = handleFetchSingleMatch;

  const handleOpenDesktopAppGuide = useCallback(() => {
    setMobileMenuOpen(false);
    setActivePage('guide');
    // In the browser the Microsoft Store section comes first, with the .exe right below it
    const sectionId = isDesktop ? 'guide-desktop-app' : 'microsoft-store';
    if (typeof window !== 'undefined') {
      const targetUrl = `${buildRelativePageUrl('guide', lang)}#${sectionId}`;
      window.history.replaceState(null, '', targetUrl);
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    }
  }, [isDesktop, lang, setActivePage]);

  const handleOpenExeGuide = useCallback(() => {
    setActivePage('guide');
    window.history.replaceState(null, '', `${buildRelativePageUrl('guide', lang)}#guide-desktop-app`);
    window.setTimeout(() => document.getElementById('guide-desktop-app')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }, [lang, setActivePage]);

  const handleDetectSteamAccounts = useCallback(
    async (opts?: { autoFetchIfEmpty?: boolean; notify?: boolean }) => {
      if (!isDesktop) return;
      setIsDetectingSteam(true);
      try {
        const list = await detectLocalSteamAccounts();
        setDetectedSteamAccounts(list);
        if (list.length === 0) {
          if (opts?.notify) {
            showToast(
              tx('Steamアカウント未検出', 'No Steam Account Found'),
              tx(
                'Steam の loginusers.vdf が見つかりませんでした。下の入力欄から手動で入力してください。',
                'Could not find Steam loginusers.vdf. Please enter your Steam ID manually below.'
              ),
              true
            );
          }
          return;
        }
        const preferred = list.find((a) => a.mostRecent) || list[0];
        if (opts?.autoFetchIfEmpty && !accountIdRef.current.trim()) {
          setAccountId(preferred.accountId);
          void handleFetchAccountHistoryRef.current?.(
            preferred.accountId,
            10,
            preferred.personaName || preferred.accountName || null
          );
        } else if (opts?.notify) {
          showToast(
            tx('Steamアカウントを検出しました', 'Steam Account Detected'),
            tx(
              `${preferred.personaName || preferred.accountName} (ID: ${preferred.accountId}) を検出しました。`,
              `Detected ${preferred.personaName || preferred.accountName} (ID: ${preferred.accountId}).`
            )
          );
        }
      } finally {
        setIsDetectingSteam(false);
      }
    },
    [isDesktop, showToast, tx]
  );

  const handleSelectSteamAccount = useCallback((acct: DetectedSteamAccount) => {
    setAccountId(acct.accountId);
    setActivePage('analyzer');
    void handleFetchAccountHistoryRef.current?.(
      acct.accountId,
      10,
      acct.personaName || acct.accountName || null
    );
  }, [setActivePage]);

  const handleToggleAutoWatch = useCallback((enabled: boolean) => {
    setAutoWatchEnabled(enabled);
    try {
      window.localStorage.setItem(DESKTOP_AUTO_WATCH_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleToggleMatchSalts = useCallback((enabled: boolean) => {
    saveMatchSaltsChoice(enabled);
    setMatchSaltsChoice(enabled);
  }, []);

  const handleToggleMinimizeToTray = useCallback((enabled: boolean) => {
    setMinimizeToTray(enabled);
    try {
      window.localStorage.setItem(DESKTOP_MINIMIZE_TO_TRAY_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    void setDesktopMinimizeToTray(enabled);
  }, []);

  const handleToggleDiscordActivity = useCallback((enabled: boolean) => {
    setDiscordActivityChoice(enabled);
    try {
      window.localStorage.setItem(DESKTOP_DISCORD_ACTIVITY_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    void setDiscordActivity(enabled);
  }, []);

  const isShowingPlayer = (playerId: string) => {
    const list = matchesRef.current;
    return (list.find((m) => m.id === selectedMatchIdRef.current) ?? list[0])?.accountId === playerId;
  };
  /** Never the label above the career table, which can belong to another player */
  const personaNameOf = (playerId: string) =>
    matchesRef.current.find((m) => m.accountId === playerId && m.personaName)?.personaName ?? null;

  const handleCheckLatestMatch = useCallback(
    async (opts?: { manual?: boolean }) => {
      const trimmed = accountIdRef.current.trim();
      const parsed = normalizeSteamAccountId(trimmed);
      if (!parsed.valid || isFetchingApiRef.current) return;
      setIsCheckingLatest(true);
      try {
        const latestMatchId = await fetchLatestMatchIdForAccount(parsed.accountId);
        // Something else may have been typed or started in the meantime
        const entered = normalizeSteamAccountId(accountIdRef.current);
        if (!entered.valid || entered.accountId !== parsed.accountId || isFetchingApiRef.current) return;
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        setLastWatchCheckLabel(`${hh}:${mm}`);

        if (!latestMatchId) {
          if (opts?.manual) {
            showToast(
              tx('新着試合の確認完了', 'Checked Latest Match'),
              tx('API上で新着試合はまだ見つかりませんでした。', 'No recent matches returned by the API yet.')
            );
          }
          return;
        }

        const action = decideLatestMatchAction({
          latestMatchId,
          knownMatchId: knownLatestMatchRef.current.get(parsed.accountId),
          isListEmpty: matchesRef.current.length === 0,
          isShowingPlayer: isShowingPlayer(parsed.accountId),
          manual: Boolean(opts?.manual),
        });
        if (action === 'load' || action === 'load-new') {
          if (action === 'load-new' && announcedMatchIdRef.current !== latestMatchId) {
            pendingNewMatchNotifyRef.current = latestMatchId;
          }
          await handleFetchAccountHistoryRef.current?.(
            parsed.accountId,
            refreshLimitFor(matchesRef.current, parsed.accountId),
            personaNameOf(parsed.accountId)
          );
        } else if (action === 'remember') {
          knownLatestMatchRef.current.set(parsed.accountId, latestMatchId);
        } else if (action === 'notify-only') {
          if (announcedMatchIdRef.current === latestMatchId) return;
          announcedMatchIdRef.current = latestMatchId;
          void sendDesktopNotification(
            tx('新しい試合があります', 'New match available'),
            tx('クリックすると診断を開きます。', 'Click to open its diagnosis.'),
            {
              matchId: latestMatchId,
              actionLabel: tx('診断を開く', 'Open Match'),
              onClick: () => handleOpenMatchFromNotification(latestMatchId),
            }
          );
        } else if (opts?.manual) {
          showToast(
            tx('最新の状態です', 'Up to Date'),
            tx(
              `最新試合 (ID: ${latestMatchId}) を表示中です。`,
              `Already showing your latest match (ID: ${latestMatchId}).`
            )
          );
        }
      } catch {
        if (opts?.manual) {
          showToast(
            tx('新着確認に失敗しました', 'Check Failed'),
            tx('APIへの接続に失敗しました。しばらくしてからお試しください。', 'Could not reach the API. Please try again shortly.'),
            true
          );
        }
      } finally {
        setIsCheckingLatest(false);
      }
    },
    [showToast, tx]
  );

  const handleOpenMatchFromNotification = useCallback(
    (rawMatchId: string) => {
      const cleanId = rawMatchId.trim();
      if (!cleanId) return;
      setActivePage('analyzer');
      setMobileMenuOpen(false);
      const entered = normalizeSteamAccountId(accountIdRef.current.trim());
      const ownId = entered.valid ? entered.accountId : null;
      const isThisMatch = (m: MatchRecord) => String(m.matchId || '') === cleanId || m.id === cleanId;
      const ownRecord = matchesRef.current.find((m) => isThisMatch(m) && m.accountId === ownId);
      // Someone else's list can hold the announced match too, seen from their side
      const existing =
        ownRecord ?? (announcedMatchIdRef.current === cleanId ? undefined : matchesRef.current.find(isThisMatch));
      if (existing) {
        setResultFilter('ALL');
        setHeroFilter(null);
        selectListMatch(existing.id);
        window.setTimeout(() => {
          document
            .getElementById('diagnosis-panel-anchor')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } else if (!isFetchingApiRef.current) {
        if (ownId && matchesRef.current.length > 0 && !isShowingPlayer(ownId)) {
          // The sample or another player is on screen: open the player's own list instead of adding to that one
          void handleFetchAccountHistoryRef.current?.(
            ownId,
            refreshLimitFor(matchesRef.current, ownId),
            personaNameOf(ownId)
          )?.then(() => {
            window.setTimeout(() => {
              const loaded = matchesRef.current.find((m) => isThisMatch(m) && m.accountId === ownId);
              if (loaded) selectListMatch(loaded.id);
            }, 80);
          });
        } else {
          void handleFetchSingleMatchRef.current?.(cleanId, accountIdRef.current.trim());
        }
        window.setTimeout(() => {
          document
            .getElementById('diagnosis-panel-anchor')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    },
    [setActivePage]
  );

  const handleTestDesktopNotification = useCallback(() => {
    const sampleMatchId = matchesRef.current[0]?.matchId
      ? String(matchesRef.current[0].matchId)
      : undefined;
    void sendDesktopNotification(
      tx('Deadlock Analyzer 通知テスト', 'Deadlock Analyzer Alert Test'),
      sampleMatchId
        ? tx(
            'クリックすると最新の試合診断が開きます！',
            'Click this alert to jump straight to your latest match diagnosis!'
          )
        : tx(
            '試合終了を自動検知すると、ヒーロー名・勝敗・K/D/A・獲得した称号を通知します！',
            'When a new match finishes, you will see your hero, result, K/D/A, and earned match title here.'
          ),
      {
        matchId: sampleMatchId,
        actionLabel: sampleMatchId ? tx('診断を開く', 'Open Match') : undefined,
        onClick: sampleMatchId
          ? () => handleOpenMatchFromNotification(sampleMatchId)
          : undefined,
      }
    );
    showToast(
      tx('通知テストを送信しました', 'Test Notification Sent'),
      tx(
        'デスクトップ右下に通知が表示されたかご確認ください。',
        'Check your desktop notification area for the test alert.'
      )
    );
  }, [handleOpenMatchFromNotification, showToast, tx]);

  // Fire a desktop notification when an auto-detected match finishes loading
  useEffect(() => {
    const newest = matches[0];
    if (!newest?.matchId) return;
    const newestId = String(newest.matchId);

    if (pendingNewMatchNotifyRef.current && pendingNewMatchNotifyRef.current === newestId) {
      pendingNewMatchNotifyRef.current = null;
      const diag = evaluateMatch(newest, heroStatsMap);
      const roster = matchRosters[newestId] || null;
      const titles = computeMatchTitles({ player: newest, roster, diag, lang });
      const topTitle = titles[0]?.label;
      const resultLabel = newest.result === 'Win' ? 'WIN' : 'LOSS';
      const heroLabel = formatHeroName(newest.hero);
      const notifTitle = tx(
        `新着試合を自動取得 [${resultLabel}] ${heroLabel}`,
        `New Match Loaded [${resultLabel}] ${heroLabel}`
      );
      const notifBody = topTitle
        ? tx(
            `K/D/A ${newest.kills}/${newest.deaths}/${newest.assists} · 獲得称号: 「${topTitle}」`,
            `K/D/A ${newest.kills}/${newest.deaths}/${newest.assists} · Title: "${topTitle}"`
          )
        : `K/D/A ${newest.kills}/${newest.deaths}/${newest.assists} · Match ID ${newestId}`;
      const goalResult = judgeMatch(loadMatchGoals()[newest.accountId || ''], newest);
      const goalsMet = goalResult?.outcomes.filter((o) => o.achieved).length ?? 0;
      const goalNote = goalResult
        ? tx(
            ` · 目標 ${goalsMet}/${goalResult.outcomes.length} 達成`,
            ` · Goals ${goalsMet}/${goalResult.outcomes.length} met`
          )
        : '';
      void sendDesktopNotification(notifTitle, notifBody + goalNote, {
        matchId: newestId,
        actionLabel: tx('診断を開く', 'Open Match'),
        onClick: () => handleOpenMatchFromNotification(newestId),
      });
    }
  }, [matches, matchRosters, heroStatsMap, lang, formatHeroName, handleOpenMatchFromNotification, tx]);

  const handleInstallDesktopUpdate = useCallback(
    async (targetUpdate?: DesktopUpdateInfo | null, opts?: { silent?: boolean }) => {
      const target = targetUpdate || availableUpdate;
      if (!isDesktop || !target || isUpdatingRef.current) return;
      isUpdatingRef.current = true;
      setUpdateError(null);
      setUpdateProgress({ downloaded: 0, total: target.assetSize || 0, percent: 0 });
      setUpdateStatus('downloading');

      try {
        await installDesktopUpdate({
          downloadUrl: target.downloadUrl,
          version: target.latestVersion,
          expectedSha256: target.sha256,
          silent: Boolean(opts?.silent),
        });
        setUpdateProgress({
          downloaded: target.assetSize || 1,
          total: target.assetSize || 1,
          percent: 100,
        });
        setUpdateStatus('installing');
      } catch (err) {
        const msg = err instanceof Error ? err.message : tx('アップデートに失敗しました', 'Update failed');
        setUpdateError(msg);
        setUpdateStatus('error');
        showToast(
          tx('アップデート失敗', 'Update Failed'),
          tx(
            `自動更新に失敗しました (${msg})。手動ダウンロードもお試しください。`,
            `Automatic update failed (${msg}). You can also download manually from GitHub Releases.`
          ),
          true
        );
      } finally {
        isUpdatingRef.current = false;
      }
    },
    [availableUpdate, isDesktop, showToast, tx]
  );

  const handleCheckForDesktopUpdateRef = useRef<(opts?: { manual?: boolean }) => Promise<void>>(async () => {});
  const updateRetryTimerRef = useRef<number | undefined>(undefined);
  const handleCheckForDesktopUpdate = useCallback(
    async (opts?: { manual?: boolean }) => {
      if (!isDesktop || isUpdatingRef.current || (await isStoreInstall())) return;
      window.clearTimeout(updateRetryTimerRef.current);
      // An update closes the app, and the overlay with it, so it waits until the game is closed
      if (!opts?.manual && (await isDeadlockRunning())) {
        updateRetryTimerRef.current = window.setTimeout(() => {
          void handleCheckForDesktopUpdateRef.current({ manual: false });
        }, UPDATE_RETRY_WHILE_PLAYING_MS);
        return;
      }
      if (opts?.manual) {
        setUpdateError(null);
      }
      setUpdateStatus((prev) => (prev === 'downloading' || prev === 'installing' ? prev : 'checking'));

      try {
        const currentVer = desktopAppVersionRef.current;
        const result = await checkForDesktopUpdate(currentVer);
        if (result.hasUpdate && result.update) {
          const upd = result.update;
          setAvailableUpdate(upd);
          setUpdateError(null);
          setUpdateStatus('available');

          const shouldAutoInstall =
            autoUpdateEnabledRef.current &&
            autoInstallAttemptedVersionRef.current !== upd.latestVersion;

          if (shouldAutoInstall) {
            void sendDesktopNotification(
              tx(
                `アップデート v${upd.latestVersion} が来ています`,
                `Update v${upd.latestVersion} is available`
              ),
              tx(
                '自動アップデートを開始しました。完了後に再起動します。',
                'Starting automatic update. The app will restart shortly.'
              )
            );
            autoInstallAttemptedVersionRef.current = upd.latestVersion;
            showToast(
              tx(`自動アップデート開始 (v${upd.latestVersion})`, `Starting Auto-Update (v${upd.latestVersion})`),
              tx(
                'インストーラーを検証しながらダウンロードしています...',
                'Downloading and verifying the update installer...'
              )
            );
            void handleInstallDesktopUpdate(upd, { silent: true });
          } else if (opts?.manual || !isUpdateSnoozed(readUpdateSnooze(), upd.latestVersion, Date.now())) {
            setIsAskingToUpdate(true);
            // In the tray or behind another window the question would go unseen
            if (!document.hasFocus() && notifiedUpdateVersionRef.current !== upd.latestVersion) {
              notifiedUpdateVersionRef.current = upd.latestVersion;
              void sendUpdateNotification(
                tx('新しい版があります。更新しますか？', 'A new version is ready. Update now?'),
                `v${currentVer} → v${upd.latestVersion}`,
                tx('更新する', 'Update'),
                tx('あとで', 'Later')
              );
            }
          }
        } else {
          setAvailableUpdate(null);
          setUpdateError(null);
          setUpdateStatus('up_to_date');
          if (opts?.manual) {
            showToast(
              tx('最新バージョンです', 'Up to Date'),
              tx(
                `現在お使いの v${currentVer} は最新版です。`,
                `You are running the latest version (v${currentVer}).`
              )
            );
          }
        }
      } catch (err) {
        if (opts?.manual) {
          const msg = err instanceof Error ? err.message : tx('接続エラー', 'Network error');
          setUpdateError(msg);
          setUpdateStatus('error');
          showToast(
            tx('更新確認に失敗しました', 'Update Check Failed'),
            tx(`最新バージョンの確認に失敗しました (${msg})。`, `Could not check for updates (${msg}).`),
            true
          );
        } else {
          setUpdateStatus('idle');
        }
      }
    },
    [handleInstallDesktopUpdate, isDesktop, showToast, tx]
  );

  const handlePostponeUpdate = () => {
    setIsAskingToUpdate(false);
    notifiedUpdateVersionRef.current = null;
    if (!availableUpdate) return;
    try {
      window.localStorage.setItem(
        DESKTOP_UPDATE_SNOOZE_KEY,
        snoozeUpdate(availableUpdate.latestVersion, Date.now())
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleUpdateAnswerRef = useRef<(answer: UpdateAnswer) => void>(() => {});
  handleUpdateAnswerRef.current = (answer) => {
    if (isUpdatingRef.current) return;
    if (answer === 'later') {
      handlePostponeUpdate();
      return;
    }
    setIsAskingToUpdate(true);
    if (answer !== 'update') return;
    // The notification may be answered long after it came, in the middle of a match
    void isDeadlockRunning().then((isPlaying) => {
      if (!isPlaying) void handleInstallDesktopUpdate(availableUpdate, { silent: false });
    });
  };

  const handleToggleAutoUpdate = useCallback(
    (enabled: boolean) => {
      setAutoUpdateEnabled(enabled);
      autoUpdateEnabledRef.current = enabled;
      try {
        window.localStorage.setItem(DESKTOP_AUTO_UPDATE_KEY, enabled ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (enabled) {
        void handleCheckForDesktopUpdate({ manual: false });
      }
    },
    [handleCheckForDesktopUpdate]
  );

  useEffect(() => {
    handleCheckForDesktopUpdateRef.current = handleCheckForDesktopUpdate;
  }, [handleCheckForDesktopUpdate]);

  const handleToggleOverlay = useCallback(() => {
    void toggleOverlayVisible().then((st) => setOverlayState(st));
  }, []);

  const handleToggleOverlayLock = useCallback(() => {
    void setOverlayClickThrough(!overlayState.clickThrough).then((st) => setOverlayState(st));
  }, [overlayState.clickThrough]);

  const handleSaveOverlayHotkeys = useCallback(
    async (toggleShortcut: string, lockShortcut: string, scanShortcut: string) => {
      const nextState = await setOverlayShortcuts(toggleShortcut, lockShortcut, scanShortcut);
      setOverlayState(nextState);
      try {
        window.localStorage.setItem(DESKTOP_OVERLAY_TOGGLE_KEY, nextState.toggleShortcut);
        window.localStorage.setItem(DESKTOP_OVERLAY_LOCK_KEY, nextState.lockShortcut);
        window.localStorage.setItem(DESKTOP_OVERLAY_SCAN_KEY, nextState.scanShortcut);
      } catch {
        // ignore storage errors
      }
      if (nextState.shortcutsError) {
        showToast(
          tx('一部のホットキーが競合しています', 'Shortcut Conflict Detected'),
          nextState.shortcutsError,
          true
        );
      } else {
        showToast(
          tx('ホットキーを保存しました', 'Hotkeys Saved'),
          tx(
            `表示: ${nextState.toggleShortcut || '無効'} / 透過: ${nextState.lockShortcut || '無効'} / 認識: ${nextState.scanShortcut || '無効'}`,
            `Show: ${nextState.toggleShortcut || 'Disabled'} / Lock: ${nextState.lockShortcut || 'Disabled'} / Scan: ${nextState.scanShortcut || 'Disabled'}`
          )
        );
      }
    },
    [showToast, tx]
  );

  const handleResetOverlayPosition = useCallback(() => {
    void resetOverlayPosition().then((st) => setOverlayState(st));
  }, []);

  // Keep overlay snapshot synced with latest matches, today W/L, streak, and 1-line reflection
  useEffect(() => {
    const snapshot = buildOverlaySnapshot({
      matches,
      matchRosters,
      heroStatsMap,
      heroImageMap,
    });
    saveOverlaySnapshotToStorage(snapshot);
    if (isDesktop) {
      void syncOverlaySnapshot(JSON.stringify(snapshot));
    }
  }, [matches, matchRosters, heroStatsMap, heroImageMap, isDesktop]);

  // Desktop startup: sync tray preference, fetch app version, auto-detect Steam, listen for tray/notif/update/overlay events
  useEffect(() => {
    if (!isDesktop) return;
    void setDesktopMinimizeToTray(minimizeToTray);
    void setDiscordActivity(discordActivityChoice === true);
    void getDesktopAppVersion().then((ver) => {
      desktopAppVersionRef.current = ver;
      setDesktopAppVersion(ver);
    });

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const hasUrlTarget = Boolean(params?.get('match') || params?.get('account'));
    void handleDetectSteamAccounts({ autoFetchIfEmpty: !hasUrlTarget, notify: false });

    let unlistenTray: (() => void) | null = null;
    let unlistenTrayUpdate: (() => void) | null = null;
    let unlistenNotif: (() => void) | null = null;
    let unlistenProgress: (() => void) | null = null;
    let unlistenUpdateAnswer: (() => void) | null = null;
    let unlistenOverlay: (() => void) | null = null;
    let disposed = false;

    try {
      const savedToggle = window.localStorage.getItem(DESKTOP_OVERLAY_TOGGLE_KEY);
      const savedLock = window.localStorage.getItem(DESKTOP_OVERLAY_LOCK_KEY);
      const savedScan = window.localStorage.getItem(DESKTOP_OVERLAY_SCAN_KEY);
      if (savedToggle !== null || savedLock !== null || savedScan !== null) {
        void setOverlayShortcuts(
          savedToggle ?? DEFAULT_OVERLAY_STATE.toggleShortcut,
          savedLock ?? DEFAULT_OVERLAY_STATE.lockShortcut,
          savedScan ?? DEFAULT_OVERLAY_STATE.scanShortcut
        )
          .then((st) => {
            if (!disposed) setOverlayState(st);
          })
          .catch(() => {
            void getOverlayState().then((st) => {
              if (!disposed) setOverlayState(st);
            });
          });
      } else {
        void getOverlayState().then((st) => {
          if (!disposed) setOverlayState(st);
        });
      }
    } catch {
      void getOverlayState().then((st) => {
        if (!disposed) setOverlayState(st);
      });
    }

    void listenOverlayStateChanged((st) => {
      if (!disposed) setOverlayState(st);
    }).then((fn) => {
      if (disposed) fn();
      else unlistenOverlay = fn;
    });

    void listenTrayRefresh(() => {
      if (accountIdRef.current.trim()) {
        void handleCheckLatestMatch({ manual: true });
      }
    }).then((fn) => {
      if (disposed) fn();
      else unlistenTray = fn;
    });

    void listenTrayCheckUpdate(() => {
      void handleCheckForDesktopUpdateRef.current({ manual: true });
    }).then((fn) => {
      if (disposed) fn();
      else unlistenTrayUpdate = fn;
    });

    void listenNotificationOpenMatch((matchId) => {
      handleOpenMatchFromNotification(matchId);
    }).then((fn) => {
      if (disposed) fn();
      else unlistenNotif = fn;
    });

    void listenUpdateAnswer((answer) => handleUpdateAnswerRef.current(answer)).then((fn) => {
      if (disposed) fn();
      else unlistenUpdateAnswer = fn;
    });

    void listenUpdateDownloadProgress((progress) => {
      setUpdateProgress(progress);
    }).then((fn) => {
      if (disposed) fn();
      else unlistenProgress = fn;
    });

    const initialUpdateTimer = window.setTimeout(() => {
      void handleCheckForDesktopUpdateRef.current({ manual: false });
    }, 3_000);
    const periodicUpdateTimer = window.setInterval(() => {
      void handleCheckForDesktopUpdateRef.current({ manual: false });
    }, UPDATE_CHECK_MS);

    return () => {
      disposed = true;
      window.clearTimeout(initialUpdateTimer);
      window.clearInterval(periodicUpdateTimer);
      window.clearTimeout(updateRetryTimerRef.current);
      if (unlistenTray) unlistenTray();
      if (unlistenTrayUpdate) unlistenTrayUpdate();
      if (unlistenNotif) unlistenNotif();
      if (unlistenProgress) unlistenProgress();
      if (unlistenUpdateAnswer) unlistenUpdateAnswer();
      if (unlistenOverlay) unlistenOverlay();
    };
    // Run once on desktop startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDesktop]);

  // Desktop: register matches opened in the game, then fill in the ones that were missing here
  useEffect(() => {
    if (!isDesktop || matchSaltsChoice !== true) return;
    const run = async () => {
      const registered = await registerLocalMatches();
      const missingHere = registered.filter(
        (id) =>
          !matchRostersRef.current[id] && matchesRef.current.some((m) => String(m.matchId || '') === id)
      );
      if (missingHere.length === 0 || isFetchingApiRef.current) return;
      const player = normalizeSteamAccountId(accountIdRef.current.trim());
      if (!player.valid || !isShowingPlayer(player.accountId)) return;
      void handleFetchAccountHistoryRef.current?.(
        player.accountId,
        refreshLimitFor(matchesRef.current, player.accountId),
        personaNameOf(player.accountId),
        false,
        true
      );
    };
    const first = window.setTimeout(() => void run(), 8_000);
    const timer = window.setInterval(() => void run(), 90_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [isDesktop, matchSaltsChoice]);

  // Desktop 90-second auto-watch polling for newly finished matches
  useEffect(() => {
    if (!isDesktop || !autoWatchEnabled) return;
    if (!/^\d{4,}$/.test(accountId.trim())) return;

    const timer = window.setInterval(() => {
      void handleCheckLatestMatch({ manual: false });
    }, 90_000);

    return () => window.clearInterval(timer);
  }, [isDesktop, autoWatchEnabled, accountId, handleCheckLatestMatch]);

  // 保存待ちの試合を確認する。デスクトップ版は、ゲームで開かれた試合の登録も兼ねるので間隔を短くする
  const waitingMatchId = matchWait?.matchId;
  useEffect(() => {
    if (!waitingMatchId) return;
    let checking = false;
    const timer = window.setInterval(() => {
      const wait = matchWaitRef.current;
      if (!wait || checking || isFetchingApiRef.current) return;
      const step = nextWaitStep(wait, Date.now());
      if (step === 'stop') {
        matchWaitRef.current = null;
        setMatchWait(null);
        setApiStatus({
          type: 'error',
          message: tx(
            `試合 ${wait.matchId} は3時間たっても保存されませんでした。Match ID が正しいかご確認ください。`,
            `Match ${wait.matchId} was still not saved after 3 hours. Please check that the Match ID is correct.`
          ),
        });
        return;
      }
      checking = true;
      void handleFetchSingleMatchRef.current?.(wait.matchId, wait.accountId, false, step).finally(() => {
        checking = false;
      });
    }, isDesktop ? 30_000 : 60_000);
    return () => window.clearInterval(timer);
  }, [waitingMatchId, isDesktop, tx]);

  // 待っていた試合が、戦績の更新などで先に全員分そろったら、待つのを終える
  useEffect(() => {
    if (!waitingMatchId || !matchRosters[waitingMatchId]) return;
    if (!matches.some((m) => String(m.matchId || '') === waitingMatchId)) return;
    matchWaitRef.current = null;
    setMatchWait(null);
  }, [waitingMatchId, matches, matchRosters]);

  const heroDictCount = Object.keys(heroMap).length || Object.keys(BUILTIN_HERO_ID_MAP).length;
  const itemDictCount = Object.keys(itemMap).length;
  const hasAccountId = Boolean(accountId.trim());

  return (
    <div className="min-h-screen bg-dl-bg text-slate-200">
      {/* Toast Notification */}
      {toast.visible && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border bg-dl-card px-4 py-3 shadow-2xl ${
            toast.isError ? 'border-dl-danger/60' : 'border-dl-amber/50'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 text-sm">
              <p className={`font-bold ${toast.isError ? 'text-dl-danger' : 'text-white'}`}>
                {toast.title}
              </p>
              <p className="mt-0.5 text-slate-300 text-xs leading-relaxed">{toast.message}</p>
            </div>
            <button
              type="button"
              aria-label={tx('通知を閉じる', 'Dismiss notification')}
              onClick={() => setToast((prev) => ({ ...prev, visible: false }))}
              className="text-slate-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar (Compact on Mobile + Collapsible Utility Drawer) */}
      <header ref={headerRef} className="border-b border-dl-border bg-dl-panel/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-col xl:flex-row xl:flex-wrap xl:items-center gap-2">
          {/* Row 1 on mobile / Left group on xl (never shrinks: the utility group wraps to the next row instead of overlapping) */}
          <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between xl:justify-start gap-2 md:gap-x-3 min-w-0 xl:shrink-0 xl:max-w-full">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                <img
                  src="/icons/icon-192.png?v=3"
                  alt=""
                  width={30}
                  height={30}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-dl-amber/40 shadow-sm shrink-0 select-none"
                />
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                  <span className="text-dl-amberLight">DLAZ</span>
                  <span className="text-slate-500 font-medium"> - </span>
                  Deadlock Analyzer
                </h1>
              </div>

              {/* Mobile-only right controls: Language toggle + Hamburger drawer */}
              <div className="flex items-center gap-1.5 md:hidden shrink-0">
                <div
                  role="group"
                  aria-label={tx('表示言語切替', 'Language selector')}
                  className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-dl-bg border border-dl-border"
                >
                  {SUPPORTED_LANGUAGES.map((opt) => (
                    <button
                      key={`m-${opt.code}`}
                      type="button"
                      aria-pressed={lang === opt.code}
                      onClick={() => setLang(opt.code)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer whitespace-nowrap ${
                        lang === opt.code
                          ? 'bg-dl-amber text-black'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
                <button
                  id="btn-mobile-menu"
                  type="button"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-action-drawer"
                  aria-label={tx('メニューを開閉', 'Toggle menu')}
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  className="p-1.5 rounded-lg bg-dl-card border border-dl-border text-slate-200 hover:border-dl-amber transition cursor-pointer"
                >
                  {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <nav
              aria-label={tx('メインビュー切替', 'Main navigation')}
              className="grid grid-cols-6 sm:flex sm:flex-nowrap items-center gap-1 p-1 rounded-lg bg-dl-bg border border-dl-border max-w-full min-w-0 shrink-0"
            >
              {(
                [
                  {
                    page: 'analyzer' as const,
                    id: 'nav-analyzer-tab',
                    icon: BarChart3,
                    mobileJa: '戦績診断',
                    mobileEn: 'Analyze',
                    desktopJa: '戦績診断',
                    desktopEn: 'Analyzer',
                  },
                  {
                    page: 'meta' as const,
                    id: 'nav-meta-tab',
                    icon: Flame,
                    mobileJa: 'Tier表',
                    mobileEn: 'Meta',
                    desktopJa: 'Tier・メタ',
                    desktopEn: 'Hero Meta',
                  },
                  {
                    page: 'heroes' as const,
                    id: 'nav-heroes-tab',
                    icon: Users,
                    mobileJa: 'ヒーロー',
                    mobileEn: 'Heroes',
                    desktopJa: 'ヒーロー',
                    desktopEn: 'Heroes',
                  },
                  {
                    page: 'items' as const,
                    id: 'nav-items-tab',
                    icon: BookOpen,
                    mobileJa: 'アイテム',
                    mobileEn: 'Items',
                    desktopJa: 'アイテム',
                    desktopEn: 'Items',
                  },
                  {
                    page: 'macro' as const,
                    id: 'nav-macro-tab',
                    icon: Compass,
                    mobileJa: 'マクロ',
                    mobileEn: 'Macro',
                    desktopJa: 'マクロ',
                    desktopEn: 'Macro',
                  },
                  {
                    page: 'guide' as const,
                    id: 'nav-guide-tab',
                    icon: HelpCircle,
                    mobileJa: '使い方',
                    mobileEn: 'Guide',
                    desktopJa: '使い方',
                    desktopEn: 'Guide',
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const href = buildRelativePageUrl(tab.page, lang);
                const isActive = activePage === tab.page;
                return (
                  <a
                    key={tab.page}
                    id={tab.id}
                    href={href}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      setActivePage(tab.page);
                      setMobileMenuOpen(false);
                    }}
                    className={`px-1 sm:px-2 py-1.5 rounded-md text-[10px] sm:text-xs font-semibold transition flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-0.5 sm:gap-1 cursor-pointer whitespace-nowrap min-w-0 shrink-0 ${
                      isActive ? 'bg-dl-amber text-black' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden truncate">{tx(tab.mobileJa, tab.mobileEn)}</span>
                    <span className="hidden sm:inline">{tx(tab.desktopJa, tab.desktopEn)}</span>
                  </a>
                );
              })}
            </nav>
          </div>

          {/* Desktop/Tablet Utility Controls */}
          <div className="hidden md:flex flex-wrap items-center md:justify-end gap-1.5 shrink-0 max-w-full xl:ml-auto">
            {/* Language Switcher */}
            <div
              id="lang-switcher"
              role="group"
              aria-label={tx('表示言語切替', 'Language selector')}
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-dl-bg border border-dl-border shrink-0"
            >
              <span className="pl-1.5 pr-0.5 text-slate-400 flex items-center" aria-hidden="true">
                <Globe className="w-3.5 h-3.5" />
              </span>
              {SUPPORTED_LANGUAGES.map((opt) => (
                <button
                  key={opt.code}
                  id={`btn-lang-${opt.code}`}
                  type="button"
                  aria-pressed={lang === opt.code}
                  onClick={() => setLang(opt.code)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    lang === opt.code
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            <button
              id="btn-header-announcements"
              type="button"
              onClick={() => setIsAnnouncementsModalOpen(true)}
              title={tx('お知らせ一覧を開く', 'View announcements')}
              aria-label={tx('お知らせ一覧を開く', 'View announcements')}
              className="relative p-1.5 rounded-lg bg-dl-card text-slate-300 hover:text-dl-amberLight border border-dl-border hover:border-dl-amber/50 transition flex items-center justify-center cursor-pointer shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadAnnouncementCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-dl-amber text-black text-[9.5px] font-mono font-bold flex items-center justify-center leading-none">
                  {unreadAnnouncementCount}
                </span>
              )}
            </button>

            <InstagramFollowButton
              id="btn-header-instagram"
              variant="compact"
              className="py-1.5 text-xs"
              labelClassName="xl:hidden"
            />

            {hasAccountId && (
              <button
                id="btn-header-refresh"
                type="button"
                disabled={isFetchingApi}
                onClick={handleRefreshLatest}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-dl-card text-dl-spirit border border-dl-spirit/40 hover:bg-dl-spirit/10 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetchingApi ? 'animate-spin' : ''}`} />
                <span>{tx('最新再取得', 'Refresh Latest')}</span>
              </button>
            )}

            <button
              id="btn-load-sample"
              type="button"
              title={tx('サンプル5試合読込', 'Load Sample (5)')}
              aria-label={tx('サンプル5試合読込', 'Load Sample (5)')}
              onClick={() => {
                setActivePage('analyzer');
                handleLoadSample();
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-dl-amber text-black hover:bg-dl-amberLight transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {/* With an account loaded, the xl single row has no room for this label */}
              <span className={hasAccountId ? 'xl:hidden' : ''}>
                {tx('サンプル5試合読込', 'Load Sample (5)')}
              </span>
            </button>
            <button
              id="btn-clear-data"
              type="button"
              onClick={() => setIsConfirmingClear(true)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-dl-card text-slate-300 hover:text-dl-danger border border-dl-border transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{tx('全データ消去', 'Clear Data')}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Utility Drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-action-drawer"
            className="md:hidden border-t border-dl-border bg-dl-card/95 px-3 py-3 space-y-2"
          >
            <input
              ref={mobileImportInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  setMobileMenuOpen(false);
                  void handleImportBackup(file);
                }
              }}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActivePage('analyzer');
                  setMobileMenuOpen(false);
                  handleLoadSample();
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-dl-amber text-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tx('サンプル5試合読込', 'Load Sample (5)')}</span>
              </button>

              {hasAccountId ? (
                <button
                  type="button"
                  disabled={isFetchingApi}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleRefreshLatest();
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-dl-panel text-dl-spirit border border-dl-spirit/40 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isFetchingApi ? 'animate-spin' : ''}`} />
                  <span>{tx('最新戦績を再取得', 'Refresh Latest')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsConfirmingClear(true);
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-dl-panel text-slate-300 hover:text-dl-danger border border-dl-border flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{tx('全データ消去', 'Clear Data')}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={matches.length === 0}
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleExportBackup();
                }}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-dl-panel text-slate-200 border border-dl-border flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5 text-dl-amber" />
                <span>{tx('JSON書出', 'Export JSON')}</span>
              </button>
              <button
                type="button"
                onClick={() => mobileImportInputRef.current?.click()}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-dl-panel text-slate-200 border border-dl-border flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-dl-spirit" />
                <span>{tx('JSON復元', 'Import JSON')}</span>
              </button>
            </div>

            {hasAccountId && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsConfirmingClear(true);
                }}
                className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-dl-panel text-slate-300 hover:text-dl-danger border border-dl-border flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{tx('全データ消去', 'Clear Data')}</span>
              </button>
            )}

            {!isDesktop && (
              <button
                type="button"
                onClick={handleOpenDesktopAppGuide}
                className="w-full px-3 py-2 rounded-lg text-xs font-semibold bg-dl-spirit/15 text-dl-spirit border border-dl-spirit/45 hover:bg-dl-spirit hover:text-black transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{tx('Windowsアプリ (.exe) 無料DL', 'Windows App (.exe)')}</span>
              </button>
            )}

            <button
              id="btn-mobile-announcements"
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsAnnouncementsModalOpen(true);
              }}
              className="w-full px-3 py-2 rounded-lg text-xs font-semibold bg-dl-card text-slate-200 border border-dl-border hover:border-dl-amber/50 hover:text-white transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-dl-amber" />
              <span>{tx('お知らせ一覧', 'Announcements')}</span>
              {unreadAnnouncementCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-dl-amber text-black text-[10px] font-mono font-bold leading-none">
                  {unreadAnnouncementCount}
                </span>
              )}
            </button>

            <InstagramFollowButton
              id="btn-mobile-instagram"
              variant="full"
              className="text-xs"
            />
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {activePage === 'meta' ? (
          <Suspense
            fallback={
              <div className="bg-dl-panel border border-dl-border rounded-xl p-10 text-center text-xs text-slate-400">
                {tx('ヒーローTier・統計ビューを読み込み中...', 'Loading Hero Meta & Tiers view...')}
              </div>
            }
          >
            <HeroMetaTierView
              heroMap={heroMap}
              heroImageMap={heroImageMap}
              itemMap={itemMap}
              initialAllRankStats={heroStatsMap}
              onOpenHeroGuide={openHeroGuide}
            />
          </Suspense>
        ) : activePage === 'heroes' ? (
          <Suspense
            fallback={
              <div className="bg-dl-panel border border-dl-border rounded-xl p-10 text-center text-xs text-slate-400">
                {tx('ヒーロー解説を読み込み中...', 'Loading hero guides...')}
              </div>
            }
          >
            <HeroGuideView
              hero={guideHero}
              heroImageMap={heroImageMap}
              itemMap={itemMap}
              onSelectHero={openHeroGuide}
            />
          </Suspense>
        ) : activePage === 'items' ? (
          <Suspense
            fallback={
              <div className="bg-dl-panel border border-dl-border rounded-xl p-10 text-center text-xs text-slate-400">
                {tx('アイテム図鑑を読み込み中...', 'Loading Item Encyclopedia...')}
              </div>
            }
          >
            <ItemEncyclopediaView itemMap={itemMap} />
          </Suspense>
        ) : activePage === 'macro' ? (
          <Suspense
            fallback={
              <div className="bg-dl-panel border border-dl-border rounded-xl p-10 text-center text-xs text-slate-400">
                {tx('マクロ・時間軸ガイドを読み込み中...', 'Loading Macro & Timeline Guide...')}
              </div>
            }
          >
            <MacroTimelineGuideView
              selectedMatch={selectedMatch}
              onJumpToAnalyzer={() => setActivePage('analyzer')}
            />
          </Suspense>
        ) : activePage === 'guide' ? (
          <GuideArticleSection
            onLoadSample={() => {
              handleLoadSample();
              setActivePage('analyzer');
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            onNavigateTab={(tab) => setActivePage(tab)}
          />
        ) : (
          <>
            <OverlayPromo href={`${buildRelativePageUrl('guide', lang)}#guide-desktop-app`} onOpen={handleOpenExeGuide} />
            <HomeAnnouncementsBar
              announcements={announcements}
              dismissedMap={dismissedAnnouncements}
              onDismiss={handleDismissAnnouncement}
              onNavigateInternal={handleNavigateAnnouncementInternal}
              onOpenAllModal={() => setIsAnnouncementsModalOpen(true)}
            />

            {isDesktop && (
              <DesktopControlBar
                appVersion={desktopAppVersion}
                detectedAccounts={detectedSteamAccounts}
                currentAccountId={accountId}
                isDetectingSteam={isDetectingSteam}
                autoWatchEnabled={autoWatchEnabled}
                minimizeToTray={minimizeToTray}
                autoUpdateEnabled={autoUpdateEnabled}
                canOfferInstaller={canOfferInstaller}
                discordActivityChoice={discordActivityChoice}
                matchSaltsChoice={matchSaltsChoice}
                updateStatus={updateStatus}
                availableUpdate={availableUpdate}
                updateProgress={updateProgress}
                updateError={updateError}
                isCheckingLatest={isCheckingLatest}
                lastWatchCheckLabel={lastWatchCheckLabel}
                overlayState={overlayState}
                onToggleOverlay={handleToggleOverlay}
                onToggleOverlayLock={handleToggleOverlayLock}
                onSaveOverlayHotkeys={handleSaveOverlayHotkeys}
                onResetOverlayPosition={handleResetOverlayPosition}
                onRedetectSteam={() =>
                  void handleDetectSteamAccounts({ autoFetchIfEmpty: false, notify: true })
                }
                onSelectSteamAccount={handleSelectSteamAccount}
                onToggleAutoWatch={handleToggleAutoWatch}
                onToggleMinimizeToTray={handleToggleMinimizeToTray}
                onToggleAutoUpdate={handleToggleAutoUpdate}
                onToggleDiscordActivity={handleToggleDiscordActivity}
                onToggleMatchSalts={handleToggleMatchSalts}
                onCheckForUpdate={() => void handleCheckForDesktopUpdate({ manual: true })}
                onInstallUpdate={() => void handleInstallDesktopUpdate(availableUpdate, { silent: false })}
                onCheckLatestNow={() => void handleCheckLatestMatch({ manual: true })}
                onTestNotification={handleTestDesktopNotification}
              />
            )}

            <MatchInputSection
              accountId={accountId}
              onAccountIdChange={handleAccountIdChange}
              heroCount={heroDictCount}
              itemCount={itemDictCount}
              heroMap={heroMap}
              itemMap={itemMap}
              dictStatusNote={dictStatusNote}
              isSyncingDict={isSyncingDict}
              isFetchingApi={isFetchingApi}
              isSearchingPlayers={isSearchingPlayers}
              playerCandidates={playerCandidates}
              playerSearchNote={playerSearchNote}
              onSelectPlayerCandidate={handleSelectPlayerCandidate}
              onDismissPlayerCandidates={() => {
                setPlayerCandidates([]);
                setPlayerSearchNote(null);
              }}
              onLoadMorePlayerCandidates={() => {
                const trimmed = accountId.trim();
                if (!trimmed || isSearchingPlayers) return;
                setIsSearchingPlayers(true);
                void searchSteamPlayersByName(trimmed, { limit: 100 })
                  .then((list) => {
                    setPlayerCandidates(list);
                  })
                  .catch(() => {
                    // keep existing candidates on error
                  })
                  .finally(() => {
                    setIsSearchingPlayers(false);
                  });
              }}
              apiStatus={apiStatus}
              waitNotice={
                matchWait && (
                  <MatchWaitNotice
                    matchId={matchWait.matchId}
                    isDesktop={isDesktop}
                    registersOpenedMatches={matchSaltsChoice === true}
                    onStop={() => updateMatchWait(null)}
                  />
                )
              }
              onSyncDictionaries={() => void handleSyncDictionaries(true)}
              onFetchAccountHistory={(id, lim) => void handleFetchAccountHistory(id, lim, null, true)}
              onFetchSingleMatch={(mid, aid) => void handleFetchSingleMatch(mid, aid, true)}
              onAddManualMatch={handleAddManualMatch}
              isTauri={isDesktop}
              onAutoDetectSteam={() =>
                void handleDetectSteamAccounts({ autoFetchIfEmpty: true, notify: true })
              }
              onOpenDesktopApp={handleOpenDesktopAppGuide}
            />

            {matches.length > 0 && (
              <div
                id="mobile-section-jump"
                aria-label={tx('セクション移動', 'Quick jump')}
                className="lg:hidden flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 pb-0.5"
              >
                {[
                  { id: 'diagnosis-panel-anchor', label: tx('診断', 'Diagnosis') },
                  ...(selectedMatch?.matchId
                    ? [{ id: 'scoreboard-panel-anchor', label: tx('スコアボード', 'Scoreboard') }]
                    : []),
                  { id: 'match-list-anchor', label: tx('試合一覧', 'Matches') },
                  { id: 'hero-summary-anchor', label: tx('ヒーロー通算', 'Hero Stats') },
                ].map((jump) => (
                  <button
                    key={jump.id}
                    type="button"
                    onClick={() => {
                      document
                        .getElementById(jump.id)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="px-2.5 py-1 rounded-full bg-dl-panel border border-dl-border text-[11px] font-semibold text-slate-200 hover:border-dl-amber hover:text-dl-amber transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {jump.label}
                  </button>
                ))}
              </div>
            )}

            {goalAccountId && (
              <MatchGoalsCard
                key={goalAccountId}
                account={matchGoals[goalAccountId]}
                matches={goalMatches}
                playerLabel={goalMatches[0]?.personaName || careerPlayerLabel}
                onSave={(goals) => handleSaveGoals(goalAccountId, goals)}
                onSelectMatch={(mid) => {
                  const target = goalMatches.find((m) => m.matchId === mid);
                  if (target) selectListMatch(target.id);
                }}
              />
            )}

            <div id="scoreboard-panel-anchor" className="below-header">
              <MatchScoreboardSection
                match={selectedMatch}
                rosterRecords={selectedMatch?.matchId ? matchRosters[selectedMatch.matchId] || null : null}
                heroStatsMap={heroStatsMap}
                heroImageMap={heroImageMap}
                isLoadingRoster={isLoadingRoster}
                isFetchingApi={isFetchingApi}
                onLoadMatchRoster={(mid, aid) => void handleLoadMatchRoster(mid, aid)}
                onSelectParticipant={handleSelectMatchParticipant}
                onFetchPlayerProfile={handleFetchPlayerProfile}
                onShareMatch={(mid, aid) => void handleShareMatch(mid, aid)}
                onToast={showToast}
              />
            </div>

            <KpiCards kpi={kpi} />

            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div id="match-list-anchor" className="below-header lg:col-span-5 min-w-0">
                <MatchListPanel
                  matches={filteredMatches}
                  totalCount={matches.length}
                  selectedMatchId={selectedMatchId}
                  resultFilter={resultFilter}
                  heroFilter={heroFilter}
                  heroImageMap={heroImageMap}
                  accountId={accountId}
                  isFetchingApi={isFetchingApi}
                  onRefreshLatest={handleRefreshLatest}
                  onExportBackup={handleExportBackup}
                  onImportBackup={(f) => void handleImportBackup(f)}
                  onResultFilterChange={setResultFilter}
                  onClearHeroFilter={() => setHeroFilter(null)}
                  onSelectMatch={selectListMatch}
                  onDeleteMatch={handleDeleteMatch}
                />
              </div>

              <div id="diagnosis-panel-anchor" className="below-header lg:col-span-7 min-w-0">
                <DiagnosisPanel
                  match={selectedMatch}
                  matchIndex={selectedMatchIndex}
                  dictStatusNote={dictStatusNote}
                  isSyncingDict={isSyncingDict}
                  rosterRecords={selectedMatch?.matchId ? matchRosters[selectedMatch.matchId] || null : null}
                  loadedMatches={matchesOfShownPlayer}
                  heroStatsMap={heroStatsMap}
                  heroItemStats={selectedHeroId ? heroItemStatsByHeroId[selectedHeroId] || null : null}
                  itemMap={itemMap}
                  heroImageMap={heroImageMap}
                  recentAvgRadar={participantMatch ? null : recentAvgRadar}
                  isLoadingRoster={isLoadingRoster}
                  isFetchingApi={isFetchingApi}
                  onLoadMatchRoster={(mid, aid) => void handleLoadMatchRoster(mid, aid)}
                  onSelectParticipant={handleSelectMatchParticipant}
                  onFetchPlayerProfile={handleFetchPlayerProfile}
                  onSyncDictionaries={() => void handleSyncDictionaries(true)}
                  onLoadSample={handleLoadSample}
                  onCopyPrompt={(text) => void handleCopyPrompt(text)}
                  onShareMatch={(mid, aid) => void handleShareMatch(mid, aid)}
                  onUpdateMatch={handleUpdateMatch}
                  onToast={showToast}
                />
              </div>
            </section>

            <div id="hero-summary-anchor" className="below-header">
              <TrendChartAndHeroTable
                matches={matches}
                selectedMatchId={selectedMatchId}
                careerHeroRows={careerHeroStats}
                loadedHeroRows={loadedHeroRows}
                isLoadingCareerStats={isLoadingCareerStats}
                careerPlayerLabel={careerPlayerLabel}
                heroStatsMap={heroStatsMap}
                matchRosters={matchRosters}
                activeHeroFilter={heroFilter}
                heroImageMap={heroImageMap}
                onSelectMatch={selectListMatch}
                onToggleHeroFilter={(hero) =>
                  setHeroFilter((prev) => (prev === hero ? null : hero))
                }
                onCopyPrompt={(text) => void handleCopyPrompt(text)}
              />
            </div>
          </>
        )}
      </main>

      {isConfirmingClear && (
        <ConfirmClearModal onConfirm={handleClearData} onClose={() => setIsConfirmingClear(false)} />
      )}

      {isAskingToUpdate && availableUpdate && consentsToAsk.length === 0 && (
        <UpdatePromptModal
          appVersion={desktopAppVersion}
          update={availableUpdate}
          status={updateStatus}
          progress={updateProgress}
          error={updateError}
          onInstall={() => void handleInstallDesktopUpdate(availableUpdate, { silent: false })}
          onLater={handlePostponeUpdate}
        />
      )}

      {consentsToAsk.length > 0 && (
        <DesktopConsentModal
          asked={consentsToAsk}
          onAnswer={(id, agreed) =>
            id === 'discord' ? handleToggleDiscordActivity(agreed) : handleToggleMatchSalts(agreed)
          }
          onClose={() => setConsentsToAsk([])}
        />
      )}

      <SiteFooter onOpenDesktopApp={handleOpenDesktopAppGuide} canOfferInstaller={canOfferInstaller} />

      <AnnouncementsModal
        open={isAnnouncementsModalOpen}
        announcements={announcements}
        dismissedMap={dismissedAnnouncements}
        isRefreshing={isRefreshingAnnouncements}
        isDesktop={isDesktop}
        onClose={() => setIsAnnouncementsModalOpen(false)}
        onRefresh={() => void handleRefreshAnnouncements()}
        onMarkAllRead={handleMarkAllAnnouncementsRead}
        onRestoreAll={handleRestoreAllAnnouncements}
        onNavigateInternal={handleNavigateAnnouncementInternal}
      />
    </div>
  );
}
