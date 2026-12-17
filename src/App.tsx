import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, BookOpen, Compass, Download, Flame, Globe, Trash2, X } from 'lucide-react';
import { BUILTIN_HERO_ID_MAP } from './data/heroes';
import { resolveBuiltinHeroId } from './data/heroProfiles';
import { createSampleMatches } from './data/sampleMatches';
import { SUPPORTED_LANGUAGES, useI18n } from './i18n';
import type {
  HeroCommunityBenchmark,
  HeroItemStatsSnapshot,
  ItemDictionaryEntry,
  MatchRecord,
  SteamPlayerSearchCandidate,
} from './types/deadlock';
import {
  computeHeroStats,
  computeKpiSummary,
  isLikelySteamIdInput,
  normalizeMatchId,
  normalizeSteamAccountId,
  sortMatchesNewestFirst,
} from './utils/deadlockLogic';
import {
  fetchAccountMatchesFromApi,
  fetchHeroItemStatsFromApi,
  fetchSingleMatchFromApi,
  fetchSteamProfilesByIds,
  searchSteamPlayersByName,
  syncHeroDictionaryFromApi,
  syncHeroStatsFromApi,
  syncItemDictionaryFromApi,
} from './utils/deadlockApi';
import {
  clearSavedAccountId,
  clearSavedMatchesStorage,
  loadHeroCache,
  loadHeroImageCache,
  loadHeroItemStatsCache,
  loadHeroStatsCache,
  loadItemCache,
  reResolveMatches,
  saveHeroCache,
  saveHeroImageCache,
  saveHeroItemStatsCache,
  saveHeroStatsCache,
  saveItemCache,
} from './utils/storage';
import { MatchInputSection } from './components/MatchInputSection';
import { MatchScoreboardSection } from './components/MatchScoreboardSection';
import { KpiCards } from './components/KpiCards';
import { MatchListPanel } from './components/MatchListPanel';
import { DiagnosisPanel } from './components/DiagnosisPanel';
import { TrendChartAndHeroTable } from './components/TrendChartAndHeroTable';
import { HeroMetaTierView } from './components/HeroMetaTierView';
import { ItemEncyclopediaView } from './components/ItemEncyclopediaView';
import { MacroTimelineGuideView } from './components/MacroTimelineGuideView';
import { GuideArticleSection } from './components/GuideArticleSection';
import { SiteFooter } from './components/SiteFooter';

interface ToastState {
  visible: boolean;
  title: string;
  message: string;
  isError: boolean;
}

export default function App() {
  const { lang, setLang, tx, formatHeroName } = useI18n();
  const [activePage, setActivePage] = useState<'analyzer' | 'meta' | 'items' | 'macro'>('analyzer');
  const [heroMap, setHeroMap] = useState<Record<number, string>>(() => loadHeroCache());
  const [heroImageMap, setHeroImageMap] = useState<Record<number, string>>(() => loadHeroImageCache());
  const [heroStatsMap, setHeroStatsMap] = useState<Record<number, HeroCommunityBenchmark>>(() => loadHeroStatsCache());
  const [heroItemStatsByHeroId, setHeroItemStatsByHeroId] = useState<Record<number, HeroItemStatsSnapshot>>(() =>
    loadHeroItemStatsCache()
  );
  const [itemMap, setItemMap] = useState<Record<string, ItemDictionaryEntry>>(() => loadItemCache());
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string>('');
  const [resultFilter, setResultFilter] = useState<'ALL' | 'Win' | 'Loss'>('ALL');
  const [heroFilter, setHeroFilter] = useState<string | null>(null);

  const [dictStatusNote, setDictStatusNote] = useState<string>('ヒーロー・アイテム辞書を確認中...');
  const [isSyncingDict, setIsSyncingDict] = useState<boolean>(false);
  const [isFetchingApi, setIsFetchingApi] = useState<boolean>(false);
  const [isLoadingRoster, setIsLoadingRoster] = useState<boolean>(false);
  const [matchRosters, setMatchRosters] = useState<Record<string, MatchRecord[]>>({});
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
            '辞書・ヒーロー統計を最新化しました',
            `ヒーロー ${Object.keys(heroRes.map).length}件 / アイテム ${Object.keys(itemRes.map).length}件 / ロール統計 ${Object.keys(heroStatsRes.map).length}件 を同期しました。`
          );
        }
      } finally {
        setIsSyncingDict(false);
      }
    },
    [heroMap, heroImageMap, itemMap, heroStatsMap, showToast]
  );

  useEffect(() => {
    clearSavedAccountId();
    clearSavedMatchesStorage();
    void handleSyncDictionaries(false);

    const params = new URLSearchParams(window.location.search);
    const matchParam = params.get('match');
    const playerParam = params.get('player');
    const accountParam = params.get('account');
    const tabParam = params.get('tab');

    if (tabParam === 'meta') {
      setActivePage('meta');
    } else if (tabParam === 'items') {
      setActivePage('items');
    } else if (tabParam === 'macro') {
      setActivePage('macro');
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
            ? `「${trimmed}」に一致するプレイヤーが見つかりませんでした。`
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
  }, [accountId]);

  const handleAccountIdChange = (id: string) => {
    setAccountId(id);
  };

  const handleLoadSample = () => {
    const sample = sortMatchesNewestFirst(createSampleMatches());
    setMatches(sample);
    setSelectedMatchId(sample[0]?.id || null);
    setResultFilter('ALL');
    setHeroFilter(null);
    showToast(
      tx('サンプルデータを読み込みました', 'Sample Matches Loaded'),
      tx(
        '最新順（#1 ウォーデン 51:04 → #2 ナース・ハロウ 32:29 ...）で表示しています。',
        'Showing 5 sample matches newest first (#1 Warden 51:04 → #2 Nurse Harrow 32:29 ...).'
      )
    );
  };

  const handleClearData = () => {
    setMatches([]);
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
    clearSavedMatchesStorage();
    clearSavedAccountId();
    if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname || '/');
    }
    showToast(
      tx('データを消去しました', 'Data Cleared'),
      tx('すべての試合記録をリセットしました。', 'All loaded match records have been reset.')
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

  const handleUpdateMemo = (matchId: string, newMemo: string) => {
    const next = matches.map((m) => (m.id === matchId ? { ...m, memo: newMemo } : m));
    setMatches(next);
    showToast(
      tx('メモを保存しました', 'Note Saved'),
      tx('振り返りメモを更新しました。', 'Your match review note has been updated.')
    );
  };

  const handleAddManualMatch = (record: MatchRecord) => {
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
    setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, ...patch } : m)));
  };

  const handleFetchAccountHistory = async (
    rawAccId: string,
    limit: number,
    knownPersonaName?: string | null
  ) => {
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

    let resolvedAccId = '';
    let wasConverted = false;
    let resolvedPersonaName = knownPersonaName || null;

    const parsedAcc = normalizeSteamAccountId(trimmedInput);
    if (parsedAcc.valid) {
      resolvedAccId = parsedAcc.accountId;
      wasConverted = parsedAcc.wasConverted;
    } else if (/steamcommunity\.com\/id\//i.test(trimmedInput)) {
      const errMsg = parsedAcc.error || 'カスタムURLではなく、プレイヤー名または数値の Steam ID を入力してください。';
      setApiStatus({ type: 'error', message: errMsg });
      showToast('入力エラー', errMsg, true);
      return;
    } else {
      // Search by player name
      setIsSearchingPlayers(true);
      setPlayerSearchNote(null);
      setApiStatus({
        type: 'loading',
        message: `プレイヤー名「${trimmedInput}」を検索中...`,
      });
      try {
        const candidates = await searchSteamPlayersByName(trimmedInput, { limit: 12 });
        setIsSearchingPlayers(false);
        if (candidates.length === 0) {
          const msg = `「${trimmedInput}」に一致する Steam プレイヤーが見つかりませんでした。別の表記や Steam ID でお試しください。`;
          setPlayerCandidates([]);
          setPlayerSearchNote(`「${trimmedInput}」に一致するプレイヤーが見つかりませんでした。`);
          setApiStatus({ type: 'error', message: msg });
          showToast('プレイヤーが見つかりません', msg, true);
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
        setIsSearchingPlayers(false);
        const msg = err instanceof Error ? err.message : '検索エラー';
        setApiStatus({ type: 'error', message: `プレイヤー検索に失敗しました (${msg})。` });
        showToast('プレイヤー検索エラー', msg, true);
        return;
      }
    }

    const accId = resolvedAccId;
    if (accId !== accountId) {
      handleAccountIdChange(accId);
    }
    setPlayerCandidates([]);
    setPlayerSearchNote(null);

    setIsFetchingApi(true);
    setApiStatus({
      type: 'loading',
      message: resolvedPersonaName
        ? `${resolvedPersonaName} (ID: ${accId}) の対戦履歴を取得中...`
        : wasConverted
          ? `64-bit Steam ID等を 32-bit Account ID (${accId}) に変換し、対戦履歴を取得中...`
          : `辞書同期と Steam ID (${accId}) の対戦履歴を取得中...`,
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

      const [result, profileMap] = await Promise.all([
        fetchAccountMatchesFromApi({
          accountId: accId,
          limit,
          heroMap: currentHeroMap,
          itemMap: currentItemMap,
          existingMatches: matches,
          onProgress: (msg) => setApiStatus({ type: 'loading', message: msg }),
        }),
        resolvedPersonaName
          ? Promise.resolve({ [accId]: resolvedPersonaName } as Record<string, string>)
          : fetchSteamProfilesByIds([accId]),
      ]);

      const finalPersonaName = resolvedPersonaName || profileMap[result.accountId] || profileMap[accId] || null;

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
      setMatches(nextMatches);
      setSelectedMatchId(nextMatches[0]?.id || null);
      setResultFilter('ALL');
      setHeroFilter(null);

      const shortageNote =
        result.totalAvailableCount < limit
          ? `（API側に保存されている履歴自体が ${result.totalAvailableCount} 件のみのため全件を表示中。未収録試合は右側のMatch IDから直接取得できます）`
          : '';
      const playerDisp = finalPersonaName
        ? `${finalPersonaName} (ID: ${result.accountId})`
        : `Steam ID (${result.accountId})`;

      setApiStatus({
        type: 'success',
        message: `${playerDisp} から ${result.importedCount} 試合の戦績・戦闘ダメージ・購入/売却ビルドを最新順で読み込みました！${shortageNote}`,
      });
      showToast('API取得成功', `${playerDisp} の ${result.importedCount}試合を表示しました。`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '不明なエラー';
      setApiStatus({
        type: 'error',
        message: `APIからの取得に失敗しました (${msg})。時間をおいて再試行するか、サンプルデータをご利用ください。`,
      });
      showToast('API取得エラー', msg, true);
    } finally {
      setIsFetchingApi(false);
    }
  };

  const handleSelectPlayerCandidate = (cand: SteamPlayerSearchCandidate, limit: number) => {
    setPlayerCandidates([]);
    setPlayerSearchNote(null);
    setAccountId(cand.accountId);
    void handleFetchAccountHistory(cand.accountId, limit, cand.personaName);
  };

  const handleFetchSingleMatch = async (matchId: string, rawAccId: string) => {
    const parsedMatch = normalizeMatchId(matchId);
    if (!parsedMatch.valid) {
      const errMsg = parsedMatch.error || '数値形式の Match ID（例: 152981296）を入力してください。';
      setApiStatus({ type: 'error', message: errMsg });
      showToast('入力エラー', errMsg, true);
      return;
    }
    const cleanMatchId = parsedMatch.matchId;

    let accId = '';
    if (rawAccId.trim()) {
      const parsedAcc = normalizeSteamAccountId(rawAccId);
      if (parsedAcc.valid) {
        accId = parsedAcc.accountId;
      }
    }

    setIsFetchingApi(true);
    setApiStatus({ type: 'loading', message: `Match ID (${cleanMatchId}) の全参加プレイヤー・メタデータ・ビルドを取得中...` });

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
      const { match, allPlayerRecords, itemMap: updatedItemMap, matchedByAccountId } = await fetchSingleMatchFromApi({
        matchId: cleanMatchId,
        accountId: accId,
        heroMap: currentHeroMap,
        itemMap: currentItemMap,
        orderIndex: maxOrder + 10,
      });

      saveItemCache(updatedItemMap);
      setItemMap(updatedItemMap);

      setMatchRosters((prev) => ({
        ...prev,
        [cleanMatchId]: allPlayerRecords,
      }));

      const nextMatches = sortMatchesNewestFirst([
        match,
        ...matches.filter((m) => String(m.matchId) !== String(cleanMatchId)),
      ]);
      setMatches(nextMatches);
      setSelectedMatchId(match.id);
      setResultFilter('ALL');
      setHeroFilter(null);

      const playerLabel = match.personaName
        ? `${match.personaName} (${match.hero})`
        : `${match.hero} / ID: ${match.accountId || '-'}`;

      setApiStatus({
        type: 'success',
        message: matchedByAccountId
          ? `Match ID: ${cleanMatchId}（${playerLabel}・全${allPlayerRecords.length}人）を読み込みました！すぐ下の「試合スコアボード」から他の参加プレイヤーにも切り替えられます。`
          : `Match ID: ${cleanMatchId} の全${allPlayerRecords.length}人を取得しました（初期表示: ${playerLabel}）。すぐ下の「試合スコアボード」から任意プレイヤーへ切り替えられます。`,
      });
      showToast('試合データ取得完了', `Match ID: ${cleanMatchId}（全${allPlayerRecords.length}人）を表示しました。`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '不明なエラー';
      setApiStatus({
        type: 'error',
        message: `試合メタデータの取得に失敗しました (${msg})。`,
      });
      showToast('取得エラー', msg, true);
    } finally {
      setIsFetchingApi(false);
    }
  };

  const handleLoadMatchRoster = useCallback(
    async (
      matchId: string,
      preferredAccountId?: string | null,
      options?: { silent?: boolean }
    ) => {
      setIsLoadingRoster(true);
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
        const { allPlayerRecords, itemMap: updatedItemMap } = await fetchSingleMatchFromApi({
          matchId,
          accountId: preferredAccountId || '',
          heroMap: currentHeroMap,
          itemMap: currentItemMap,
          orderIndex: targetMatch?.orderIndex || 1000,
        });

        saveItemCache(updatedItemMap);
        setItemMap(updatedItemMap);
        setMatchRosters((prev) => ({
          ...prev,
          [matchId]: allPlayerRecords,
        }));
        if (!options?.silent) {
          showToast(
            'スコアボード取得完了',
            `Match ID: ${matchId} の全${allPlayerRecords.length}人を読み込みました。`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '不明なエラー';
        if (!options?.silent) {
          showToast('スコアボード取得エラー', msg, true);
        }
      } finally {
        setIsLoadingRoster(false);
      }
    },
    [heroMap, heroImageMap, itemMap, matches, showToast]
  );

  const handleSelectMatchParticipant = (matchId: string, participantAccountId: string) => {
    const roster = matchRosters[matchId];
    if (!roster) return;
    const candidate = roster.find((r) => r.accountId === participantAccountId);
    if (!candidate) return;

    const currentForMatch = matches.find((m) => String(m.matchId) === String(matchId));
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
  };

  const handleCopyPrompt = async (text: string) => {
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

    const el = document.getElementById('prompt-preview-text') as HTMLTextAreaElement | null;
    if (el) {
      el.select();
      el.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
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
    }

    showToast(
      tx('コピーに失敗しました', 'Copy Failed'),
      tx(
        'テキストボックス内の文章を手動でコピーしてください。',
        'Please copy the text manually from the prompt preview box.'
      ),
      true
    );
  };

  const handleShareMatch = async (matchId: string, participantAccountId?: string | null) => {
    const langParam = lang === 'en' ? '&lang=en' : '';
    const query = participantAccountId
      ? `/?match=${encodeURIComponent(matchId)}&player=${encodeURIComponent(participantAccountId)}${langParam}`
      : `/?match=${encodeURIComponent(matchId)}${langParam}`;
    const shareUrl = `${window.location.origin}${query}`;
    window.history.replaceState(null, '', query);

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
  const selectedMatch = selectedMatchIndex >= 0 ? matches[selectedMatchIndex] : null;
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
  const heroRows = useMemo(() => computeHeroStats(matches), [matches]);

  const heroDictCount = Object.keys(heroMap).length || Object.keys(BUILTIN_HERO_ID_MAP).length;
  const itemDictCount = Object.keys(itemMap).length;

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

      {/* Top Navigation Bar */}
      <header className="border-b border-dl-border bg-dl-panel/95 backdrop-blur sm:sticky sm:top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              {tx('Deadlock 戦績アナライザー', 'Deadlock Match Analyzer')}
            </h1>

            <nav
              aria-label={tx('メインビュー切替', 'Main navigation')}
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-dl-bg border border-dl-border max-w-full"
            >
              <button
                id="nav-analyzer-tab"
                type="button"
                onClick={() => setActivePage('analyzer')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activePage === 'analyzer'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{tx('戦績・試合診断', 'Match Analyzer')}</span>
              </button>
              <button
                id="nav-meta-tab"
                type="button"
                onClick={() => setActivePage('meta')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activePage === 'meta'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>{tx('ヒーローTier・統計メタ', 'Hero Meta & Tiers')}</span>
              </button>
              <button
                id="nav-items-tab"
                type="button"
                onClick={() => setActivePage('items')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activePage === 'items'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{tx('全アイテム解説', 'Item Encyclopedia')}</span>
              </button>
              <button
                id="nav-macro-tab"
                type="button"
                onClick={() => setActivePage('macro')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activePage === 'macro'
                    ? 'bg-dl-amber text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{tx('マクロ・時間軸ガイド', 'Macro & Timeline')}</span>
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Language Switcher */}
            <div
              id="lang-switcher"
              role="group"
              aria-label={tx('表示言語切替', 'Language selector')}
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-dl-bg border border-dl-border shrink-0"
            >
              <span className="pl-2 pr-1 text-slate-400 flex items-center" aria-hidden="true">
                <Globe className="w-3.5 h-3.5" />
              </span>
              {SUPPORTED_LANGUAGES.map((opt) => (
                <button
                  key={opt.code}
                  id={`btn-lang-${opt.code}`}
                  type="button"
                  aria-pressed={lang === opt.code}
                  onClick={() => setLang(opt.code)}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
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
              id="btn-load-sample"
              type="button"
              onClick={() => {
                setActivePage('analyzer');
                handleLoadSample();
              }}
              className="px-3 sm:px-3.5 py-2 rounded-lg text-xs font-semibold bg-dl-amber text-black hover:bg-dl-amberLight transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="sm:hidden">{tx('サンプル5試合読込', 'Load Sample (5)')}</span>
              <span className="hidden sm:inline">
                {tx('サンプル試合データ（5試合分）を読み込む', 'Load Sample Matches (5)')}
              </span>
            </button>
            <button
              id="btn-clear-data"
              type="button"
              onClick={handleClearData}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-dl-card text-slate-300 hover:text-dl-danger border border-dl-border transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{tx('全データ消去', 'Clear Data')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {activePage === 'meta' ? (
          <HeroMetaTierView
            heroMap={heroMap}
            heroImageMap={heroImageMap}
            itemMap={itemMap}
            initialAllRankStats={heroStatsMap}
          />
        ) : activePage === 'items' ? (
          <ItemEncyclopediaView itemMap={itemMap} />
        ) : activePage === 'macro' ? (
          <MacroTimelineGuideView
            selectedMatch={selectedMatch}
            onJumpToAnalyzer={() => setActivePage('analyzer')}
          />
        ) : (
          <>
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
              apiStatus={apiStatus}
              onSyncDictionaries={() => void handleSyncDictionaries(true)}
              onFetchAccountHistory={(id, lim) => void handleFetchAccountHistory(id, lim)}
              onFetchSingleMatch={(mid, aid) => void handleFetchSingleMatch(mid, aid)}
              onAddManualMatch={handleAddManualMatch}
            />

            <MatchScoreboardSection
              match={selectedMatch}
              rosterRecords={selectedMatch?.matchId ? matchRosters[selectedMatch.matchId] || null : null}
              heroStatsMap={heroStatsMap}
              heroImageMap={heroImageMap}
              isLoadingRoster={isLoadingRoster}
              onLoadMatchRoster={(mid, aid) => void handleLoadMatchRoster(mid, aid)}
              onSelectParticipant={handleSelectMatchParticipant}
              onShareMatch={(mid, aid) => void handleShareMatch(mid, aid)}
            />

            <KpiCards kpi={kpi} />

            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <MatchListPanel
                matches={filteredMatches}
                totalCount={matches.length}
                selectedMatchId={selectedMatchId}
                resultFilter={resultFilter}
                heroFilter={heroFilter}
                heroImageMap={heroImageMap}
                onResultFilterChange={setResultFilter}
                onClearHeroFilter={() => setHeroFilter(null)}
                onSelectMatch={(id) => setSelectedMatchId(id)}
                onDeleteMatch={handleDeleteMatch}
              />

              <DiagnosisPanel
                match={selectedMatch}
                matchIndex={selectedMatchIndex}
                dictStatusNote={dictStatusNote}
                isSyncingDict={isSyncingDict}
                rosterRecords={selectedMatch?.matchId ? matchRosters[selectedMatch.matchId] || null : null}
                heroStatsMap={heroStatsMap}
                heroItemStats={selectedHeroId ? heroItemStatsByHeroId[selectedHeroId] || null : null}
                itemMap={itemMap}
                heroImageMap={heroImageMap}
                isLoadingRoster={isLoadingRoster}
                onLoadMatchRoster={(mid, aid) => void handleLoadMatchRoster(mid, aid)}
                onSelectParticipant={handleSelectMatchParticipant}
                onSyncDictionaries={() => void handleSyncDictionaries(true)}
                onLoadSample={handleLoadSample}
                onCopyPrompt={(text) => void handleCopyPrompt(text)}
                onShareMatch={(mid, aid) => void handleShareMatch(mid, aid)}
                onUpdateMemo={handleUpdateMemo}
                onUpdateMatch={handleUpdateMatch}
              />
            </section>

            <TrendChartAndHeroTable
              matches={matches}
              selectedMatchId={selectedMatchId}
              heroRows={heroRows}
              activeHeroFilter={heroFilter}
              heroImageMap={heroImageMap}
              onSelectMatch={(id) => setSelectedMatchId(id)}
              onToggleHeroFilter={(hero) =>
                setHeroFilter((prev) => (prev === hero ? null : hero))
              }
            />

            <GuideArticleSection
              onLoadSample={handleLoadSample}
              onNavigateTab={(tab) => setActivePage(tab)}
            />
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
