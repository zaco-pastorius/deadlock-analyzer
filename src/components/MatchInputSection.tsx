import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ClipboardEdit, Globe, Loader2, Monitor, RefreshCw, Search, User, UserCheck } from 'lucide-react';
import type {
  ItemDictionaryEntry,
  MatchRecord,
  SteamPlayerSearchCandidate,
} from '../types/deadlock';
import { useI18n } from '../i18n';
import { MicrosoftStoreButton } from './MicrosoftStoreSection';

const ManualMatchForm = lazy(() =>
  import('./ManualMatchForm').then((m) => ({ default: m.ManualMatchForm }))
);

interface MatchInputSectionProps {
  accountId: string;
  onAccountIdChange: (id: string) => void;
  heroCount: number;
  itemCount: number;
  heroMap: Record<number, string>;
  itemMap: Record<string, ItemDictionaryEntry>;
  dictStatusNote: string;
  isSyncingDict: boolean;
  isFetchingApi: boolean;
  isSearchingPlayers: boolean;
  playerCandidates: SteamPlayerSearchCandidate[];
  playerSearchNote: string | null;
  onSelectPlayerCandidate: (candidate: SteamPlayerSearchCandidate, limit: number) => void;
  onDismissPlayerCandidates: () => void;
  onLoadMorePlayerCandidates?: () => void;
  apiStatus: { type: 'idle' | 'loading' | 'success' | 'error'; message: string };
  /** 保存待ちの試合があるときの案内 */
  waitNotice?: React.ReactNode;
  onSyncDictionaries: () => void;
  onFetchAccountHistory: (accountId: string, limit: number) => void;
  onFetchSingleMatch: (matchId: string, accountId: string) => void;
  onAddManualMatch: (match: MatchRecord) => void;
  isTauri?: boolean;
  onAutoDetectSteam?: () => void;
  onOpenDesktopApp?: () => void;
}

export const MatchInputSection: React.FC<MatchInputSectionProps> = ({
  accountId,
  onAccountIdChange,
  heroCount,
  itemCount,
  heroMap,
  itemMap,
  dictStatusNote,
  isSyncingDict,
  isFetchingApi,
  isSearchingPlayers,
  playerCandidates,
  playerSearchNote,
  onSelectPlayerCandidate,
  onDismissPlayerCandidates,
  onLoadMorePlayerCandidates,
  apiStatus,
  waitNotice,
  onSyncDictionaries,
  onFetchAccountHistory,
  onFetchSingleMatch,
  onAddManualMatch,
  isTauri = false,
  onAutoDetectSteam,
  onOpenDesktopApp,
}) => {
  const { tx, isEn } = useI18n();
  const [inputMode, setInputMode] = useState<'api' | 'manual'>('api');
  const [fetchLimit, setFetchLimit] = useState<number>(6);
  const [matchIdInput, setMatchIdInput] = useState<string>('');

  // Where to go once the lookup the visitor just asked for has loaded; background refreshes never move the page
  const resultAnchorRef = useRef<'match-list-anchor' | 'scoreboard-panel-anchor' | null>(null);
  const sawFetchRef = useRef(false);
  const goToResultsOf = (anchor: 'match-list-anchor' | 'scoreboard-panel-anchor') => {
    resultAnchorRef.current = anchor;
    sawFetchRef.current = false;
  };
  useEffect(() => {
    if (!resultAnchorRef.current) return;
    if (isSearchingPlayers || apiStatus.type === 'error') {
      // A name search only lists players; picking one starts its own lookup
      if (!isFetchingApi) resultAnchorRef.current = null;
      return;
    }
    if (isFetchingApi) {
      sawFetchRef.current = true;
      return;
    }
    if (!sawFetchRef.current || apiStatus.type !== 'success') return;
    const anchor = resultAnchorRef.current;
    resultAnchorRef.current = null;
    document.getElementById(anchor)?.scrollIntoView({ block: 'start' });
  }, [isFetchingApi, isSearchingPlayers, apiStatus.type]);

  const localizedDictNote = isEn
    ? itemCount > 0
      ? `Dictionary synced (${heroCount} heroes / ${itemCount} shop items · EN/JA ready)`
      : 'Checking hero & item dictionaries...'
    : dictStatusNote;

  return (
    <section className="bg-dl-panel border-2 border-dl-amber/60 rounded-xl overflow-hidden">
      <div className="px-4 sm:px-6 py-3 border-b border-dl-border bg-dl-card/40 flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={tx('試合データ入力方法', 'Match input mode')}
          className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-lg bg-dl-bg/70 border border-dl-border p-0.5 gap-1"
        >
          <button
            id="tab-btn-api"
            type="button"
            role="tab"
            aria-selected={inputMode === 'api'}
            onClick={() => setInputMode('api')}
            className={`px-2 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-w-0 ${
              inputMode === 'api'
                ? 'bg-dl-spirit text-black shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">{tx('API 連携取得', 'API Lookup')}</span>
            <span className="hidden sm:inline">{tx('Deadlock API 連携取得', 'Deadlock API Lookup')}</span>
          </button>
          <button
            id="tab-btn-manual"
            type="button"
            role="tab"
            aria-selected={inputMode === 'manual'}
            onClick={() => setInputMode('manual')}
            className={`px-2 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap min-w-0 ${
              inputMode === 'manual'
                ? 'bg-dl-amber text-black shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ClipboardEdit className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden truncate">{tx('手入力・Walker', 'Manual Entry')}</span>
            <span className="hidden sm:inline">{tx('手入力・Walker/アイテム記録', 'Manual Entry & Walker Timeline')}</span>
          </button>
        </div>
      </div>

      {inputMode === 'manual' ? (
        <Suspense
          fallback={
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-dl-amber" />
              <span>{tx('手入力フォームを読み込み中...', 'Loading manual entry form...')}</span>
            </div>
          }
        >
          <ManualMatchForm
            heroMap={heroMap}
            itemMap={itemMap}
            onAddManualMatch={onAddManualMatch}
          />
        </Suspense>
      ) : (
      <div id="tab-panel-api" className="p-4 sm:p-6 space-y-4">
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isFetchingApi) return;
              goToResultsOf('match-list-anchor');
              onFetchAccountHistory(accountId.trim(), fetchLimit);
            }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="api-account-id" className="block text-lg sm:text-2xl font-bold text-white leading-snug">
                {tx('プレイヤーを検索', 'Find a player')}
              </label>
              <select
                aria-label={tx('取得試合数', 'Matches to fetch')}
                value={fetchLimit}
                onChange={(e) => setFetchLimit(Number(e.target.value))}
                className="rounded-md bg-dl-panel border border-dl-border px-2 py-1.5 text-xs text-slate-300 focus:outline-none shrink-0"
              >
                <option value={6}>{tx('直近 6 試合', 'Last 6 matches')}</option>
                <option value={10}>{tx('直近 10 試合', 'Last 10 matches')}</option>
                <option value={20}>{tx('直近 20 試合', 'Last 20 matches')}</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-dl-amber pointer-events-none" />
                <input
                  id="api-account-id"
                  name="deadlock-steam-id"
                  type="text"
                  autoComplete="off"
                  value={accountId}
                  onChange={(e) => onAccountIdChange(e.target.value)}
                  placeholder={tx('プレイヤー名 または Steam ID', 'Player name or Steam ID')}
                  className="w-full h-14 rounded-xl bg-dl-bg border-2 border-dl-amber/50 pl-12 pr-4 text-base sm:text-lg text-white placeholder:text-slate-400 focus:border-dl-amber focus:ring-4 focus:ring-dl-amber/20 focus:outline-none transition"
                />
              </div>
              <button
                id="btn-fetch-account"
                type="submit"
                disabled={isFetchingApi}
                className="h-14 px-8 rounded-xl bg-dl-amber text-black font-bold text-base hover:bg-dl-amberLight transition shrink-0 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isFetchingApi ? tx('取得中...', 'Loading...') : tx('検索', 'Search')}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-300">
                {tx(
                  'プレイヤー名を入力すると候補一覧が表示されます。数値のSteam ID（32/64-bit）は直接取得します。',
                  'Typing a player name shows matching Steam profiles. Numeric Steam IDs (32/64-bit) fetch directly.'
                )}
              </p>
              {isTauri && onAutoDetectSteam && (
                <button
                  type="button"
                  onClick={onAutoDetectSteam}
                  className="px-2.5 py-1 rounded-md bg-dl-spirit/15 border border-dl-spirit/45 text-[11px] font-semibold text-dl-spirit hover:bg-dl-spirit hover:text-black transition inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <UserCheck className="w-3 h-3 shrink-0" />
                  <span>{tx('Steam自動検出', 'Auto-detect Steam')}</span>
                </button>
              )}
            </div>

            {(isSearchingPlayers || playerCandidates.length > 0 || playerSearchNote) && (
              <div
                id="player-search-results"
                className="pt-2.5 border-t border-dl-border/70 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                    <Search className={`w-3.5 h-3.5 text-dl-amber shrink-0 ${isSearchingPlayers ? 'animate-pulse' : ''}`} />
                    <span>
                      {isSearchingPlayers
                        ? tx('プレイヤー候補を検索中...', 'Searching players...')
                        : playerCandidates.length > 0
                          ? tx(
                              `プレイヤー候補 (${playerCandidates.length}件) · クリックで履歴を取得`,
                              `Matching Players (${playerCandidates.length}) · Click to load history`
                            )
                          : playerSearchNote}
                    </span>
                  </span>
                  {playerCandidates.length > 0 && !isSearchingPlayers && (
                    <button
                      type="button"
                      onClick={onDismissPlayerCandidates}
                      className="text-[10.5px] text-slate-400 hover:text-slate-200 cursor-pointer shrink-0"
                    >
                      {tx('閉じる', 'Close')}
                    </button>
                  )}
                </div>

                {playerCandidates.length > 0 && (
                  <>
                    <div className="divide-y divide-dl-border/50 max-h-80 overflow-y-auto">
                      {playerCandidates.map((cand) => (
                        <button
                          key={cand.accountId}
                          type="button"
                          disabled={isFetchingApi}
                          onClick={() => {
                            goToResultsOf('match-list-anchor');
                            onSelectPlayerCandidate(cand, fetchLimit);
                          }}
                          className="w-full text-left py-2 px-1.5 hover:bg-dl-panel/75 transition flex items-center justify-between gap-2.5 cursor-pointer disabled:opacity-50"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {cand.avatarUrl ? (
                              <img
                                src={cand.avatarUrl}
                                alt=""
                                className="w-7 h-7 rounded border border-dl-border object-cover shrink-0 bg-dl-panel"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded border border-dl-border bg-dl-panel flex items-center justify-center shrink-0 text-slate-400">
                                <User className="w-3.5 h-3.5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {cand.personaName}
                              </div>
                              <div className="text-[10.5px] font-mono tabular-nums text-slate-400 truncate">
                                ID {cand.accountId}
                                {cand.matchesPlayedLast30d > 0
                                  ? tx(
                                      ` · 直近30日 ${cand.matchesPlayedLast30d}試合`,
                                      ` · ${cand.matchesPlayedLast30d} matches (30d)`
                                    )
                                  : tx(' · 直近30日 履歴少/未集計', ' · Low/no recent 30d data')}
                                {cand.countryCode ? ` · ${cand.countryCode}` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-dl-amber shrink-0 whitespace-nowrap">
                            {tx('履歴を取得 →', 'Load History →')}
                          </span>
                        </button>
                      ))}
                    </div>

                    {onLoadMorePlayerCandidates && playerCandidates.length >= 50 && playerCandidates.length < 100 && (
                      <div className="pt-1.5 flex justify-center">
                        <button
                          type="button"
                          disabled={isSearchingPlayers}
                          onClick={onLoadMorePlayerCandidates}
                          className="px-3 py-1 rounded-md bg-dl-panel border border-dl-border text-[11px] font-semibold text-dl-spirit hover:border-dl-spirit transition cursor-pointer disabled:opacity-50"
                        >
                          {tx('もっと表示（最大100件）', 'Load more (up to 100)')}
                        </button>
                      </div>
                    )}

                    {playerCandidates.length >= 100 && (
                      <p className="pt-1 text-[10.5px] text-slate-400 text-center">
                        {tx(
                          '上位100件を表示中。見つからない場合は文字数を増やすか、数値の Steam ID を直接入力してください。',
                          'Showing top 100 matches. Add more characters or enter a numeric Steam ID to narrow results.'
                        )}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isFetchingApi) return;
              goToResultsOf('scoreboard-panel-anchor');
              onFetchSingleMatch(matchIdInput.trim(), accountId.trim());
            }}
            className="p-4 rounded-lg bg-dl-card border border-dl-border space-y-2.5"
          >
            <label htmlFor="api-match-id" className="block text-xs font-bold text-white">
              {tx(
                'Match ID から試合を見る（Steam ID不要・12人切替対応）',
                'Inspect Single Match by Match ID (No Steam ID Required)'
              )}
            </label>
            <div className="flex gap-2">
              <input
                id="api-match-id"
                name="deadlock-match-id"
                type="text"
                autoComplete="off"
                value={matchIdInput}
                onChange={(e) => setMatchIdInput(e.target.value)}
                placeholder={tx('例: 152981296', 'e.g., 152981296')}
                className="flex-1 min-w-0 rounded-lg bg-dl-panel border border-dl-border px-3 py-2 text-sm font-mono tabular-nums text-white focus:border-dl-amber focus:outline-none"
              />
              <button
                id="btn-fetch-match"
                type="submit"
                disabled={isFetchingApi}
                className="px-4 py-2 rounded-lg bg-dl-spirit text-black font-bold text-xs hover:bg-sky-300 transition shrink-0 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isFetchingApi ? tx('取得中...', 'Loading...') : tx('試合を見る', 'Inspect Match')}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              {tx(
                'Steam IDやプレイヤー名が空欄のままでも取得可能。取得後に試合内の全12人へ切り替えられます。',
                'Works even with Steam ID left blank. Switch between all 12 players after loading.'
              )}
            </p>
          </form>
        </div>

        {waitNotice}

        {apiStatus.type !== 'idle' && (
          <div
            role="status"
            className={`rounded-lg border p-3.5 text-xs ${
              apiStatus.type === 'error'
                ? 'border-dl-danger/40 bg-dl-danger/10 text-dl-danger'
                : apiStatus.type === 'success'
                  ? 'border-dl-vitality/40 bg-dl-vitality/10 text-dl-vitality'
                  : 'border-dl-border bg-dl-panel text-dl-spirit'
            }`}
          >
            {apiStatus.message}
          </div>
        )}

        <div className="rounded-lg bg-dl-card/70 border border-dl-border px-4 py-3 text-xs text-slate-300 space-y-1">
          <p className="leading-relaxed">
            {isEn ? (
              <>
                Fetch recent match history by <strong>Player Name</strong> or Steam ID (32-bit / 64-bit / profile URL), or enter a <strong>Match ID</strong> to inspect the full 12-player scoreboard and builds directly.
              </>
            ) : (
              <>
                <strong>プレイヤーネーム</strong>または Steam ID（32-bit / 64-bit / URL）での直近履歴取得に加えて、<strong>Match ID</strong> だけでも試合データ（全12人スコアボード・ビルド）を直接診断できます。
              </>
            )}
          </p>
          <p className="text-[11px] text-slate-400">{localizedDictNote}</p>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-1">
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {tx(
                `ヒーロー ${heroCount}件 / アイテム ${itemCount}件`,
                `Heroes ${heroCount} / Items ${itemCount}`
              )}
            </span>
            <button
              type="button"
              disabled={isSyncingDict}
              onClick={onSyncDictionaries}
              className="px-2.5 py-1 rounded-md bg-dl-panel border border-dl-border text-[11px] text-dl-spirit hover:border-dl-spirit transition flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncingDict ? 'animate-spin' : ''}`} />
              {tx('辞書を再同期', 'Resync Dictionary')}
            </button>
          </div>
        </div>

        {!isTauri && onOpenDesktopApp && (
          <div className="rounded-lg border border-dl-spirit/35 bg-gradient-to-r from-dl-spirit/10 via-dl-card/70 to-dl-amber/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-200 min-w-0">
              <Monitor className="w-4 h-4 text-dl-spirit shrink-0" />
              <span className="leading-snug">
                {tx(
                  'Windowsアプリ版なら Steam ID 自動検出・トレイ常駐・通知クリックで診断表示に対応！',
                  'Try the Windows app for auto Steam ID detection, tray mode & clickable match alerts!'
                )}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <MicrosoftStoreButton
                id="btn-promo-microsoft-store"
                className="px-3 py-1 rounded-md bg-sky-400 hover:bg-sky-300 text-black font-semibold transition inline-flex items-center gap-1.5 whitespace-nowrap"
              />
              <button
                id="btn-promo-desktop-app"
                type="button"
                onClick={onOpenDesktopApp}
                className="px-3 py-1 rounded-md bg-dl-spirit/20 border border-dl-spirit/50 text-dl-spirit hover:bg-dl-spirit hover:text-black font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                {tx('詳細・.exe版 →', 'Details & .exe →')}
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </section>
  );
};
