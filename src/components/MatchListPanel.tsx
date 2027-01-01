import React, { useRef } from 'react';
import { Download, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import type { MatchRecord } from '../types/deadlock';
import { formatDurationMMSS, getDurationMinutesFloat } from '../utils/deadlockLogic';
import { useI18n } from '../i18n';

import { HeroIcon } from './DeadlockIcons';

interface MatchListPanelProps {
  matches: MatchRecord[];
  totalCount: number;
  selectedMatchId: string | null;
  resultFilter: 'ALL' | 'Win' | 'Loss';
  heroFilter: string | null;
  heroImageMap?: Record<number, string> | null;
  accountId?: string;
  isFetchingApi?: boolean;
  onRefreshLatest?: () => void;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => void;
  onResultFilterChange: (f: 'ALL' | 'Win' | 'Loss') => void;
  onClearHeroFilter: () => void;
  onSelectMatch: (id: string) => void;
  onDeleteMatch: (id: string) => void;
}

export const MatchListPanel: React.FC<MatchListPanelProps> = ({
  matches,
  totalCount,
  selectedMatchId,
  resultFilter,
  heroFilter,
  heroImageMap,
  accountId = '',
  isFetchingApi = false,
  onRefreshLatest,
  onExportBackup,
  onImportBackup,
  onResultFilterChange,
  onClearHeroFilter,
  onSelectMatch,
  onDeleteMatch,
}) => {
  const { tx, formatHeroName, formatHeroShortName } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uniqueAccountIds = Array.from(
    new Set(matches.map((m) => m.accountId).filter((id): id is string => Boolean(id)))
  );
  const activeAccountLabel =
    uniqueAccountIds.length === 1 ? `ID: ${uniqueAccountIds[0]}` : null;

  return (
    <div className="lg:col-span-5 bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-white">{tx('記録済み試合一覧', 'Recorded Matches')}</h2>
            {activeAccountLabel && (
              <span
                id="active-account-badge"
                className="px-2 py-0.5 rounded bg-dl-spirit/15 border border-dl-spirit/30 text-[11px] font-mono tabular-nums text-dl-spirit"
              >
                {activeAccountLabel}
              </span>
            )}
          </div>
          <p className="text-read text-slate-400">
            {tx('直近の試合（#1 最新）から過去へ並んでいます', 'Sorted newest (#1 Latest) to oldest')}
          </p>
        </div>
        <span id="match-count-badge" className="text-read font-mono tabular-nums text-slate-300 shrink-0 pt-0.5">
          {matches.length === totalCount
            ? tx(`${totalCount} 試合`, `${totalCount} matches`)
            : tx(`${matches.length} / ${totalCount} 試合`, `${matches.length} / ${totalCount}`)}
        </span>
      </div>

      {/* Sync & JSON Backup Utility Strip */}
      {(onRefreshLatest || onExportBackup || onImportBackup) && (
        <div className="flex flex-wrap items-center gap-1.5 pb-2.5 mb-2.5 border-b border-dl-border/60">
          {onRefreshLatest && accountId.trim().length > 0 && (
            <button
              id="btn-refresh-latest"
              type="button"
              disabled={isFetchingApi}
              onClick={onRefreshLatest}
              className="px-2.5 py-1 rounded-md bg-dl-spirit/15 border border-dl-spirit/40 text-[12px] font-semibold text-dl-spirit hover:bg-dl-spirit hover:text-black transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3 h-3 ${isFetchingApi ? 'animate-spin' : ''}`} />
              <span>{tx('最新戦績を更新', 'Refresh Latest')}</span>
            </button>
          )}
          {onExportBackup && (
            <button
              id="btn-export-backup"
              type="button"
              disabled={totalCount === 0}
              onClick={onExportBackup}
              className="px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-[12px] font-medium text-slate-300 hover:text-white hover:border-slate-500 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 whitespace-nowrap"
              title={tx('記録データをJSONファイルに書き出し（PC・スマホ間の引き継ぎ用）', 'Export recorded matches to JSON backup')}
            >
              <Download className="w-3 h-3 text-dl-amber" />
              <span>{tx('バックアップ保存', 'Export JSON')}</span>
            </button>
          )}
          {onImportBackup && (
            <>
              <input
                ref={fileInputRef}
                id="input-import-backup"
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportBackup(file);
                  }
                  e.target.value = '';
                }}
              />
              <button
                id="btn-import-backup"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 rounded-md bg-dl-card border border-dl-border text-[12px] font-medium text-slate-300 hover:text-white hover:border-slate-500 transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title={tx('JSONバックアップファイルから復元・統合', 'Restore or merge matches from JSON backup')}
              >
                <Upload className="w-3 h-3 text-dl-vitality" />
                <span>{tx('復元', 'Import JSON')}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-dl-border/70">
        <div className="inline-flex items-center gap-1 p-1 bg-dl-bg rounded-lg border border-dl-border">
          {(['ALL', 'Win', 'Loss'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onResultFilterChange(f)}
              className={`px-2.5 py-1 text-[12px] font-semibold rounded-md transition cursor-pointer whitespace-nowrap ${
                resultFilter === f
                  ? 'bg-dl-card text-white border border-dl-border'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f === 'ALL'
                ? tx('すべて', 'All')
                : f === 'Win'
                  ? tx('勝利のみ', 'Wins')
                  : tx('敗北のみ', 'Losses')}
            </button>
          ))}
        </div>

        {heroFilter && (
          <button
            type="button"
            onClick={onClearHeroFilter}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-dl-amber/15 text-dl-amber border border-dl-amber/30 text-[12px] font-medium hover:bg-dl-amber/25 transition cursor-pointer"
          >
            <span>{formatHeroName(heroFilter)}</span>
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      <div id="match-list-container" className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
        {matches.length === 0 ? (
          <div className="rounded-lg border border-dashed border-dl-border p-8 text-center text-read text-slate-400 leading-relaxed">
            {totalCount === 0 ? (
              <>
                {tx('まだ試合データがありません。', 'No matches loaded yet.')}
                <br />
                {tx(
                  '上のフォームから試合を取得するか、サンプルデータを読み込んでください。',
                  'Fetch matches using the form above or load the sample data.'
                )}
              </>
            ) : (
              tx(
                '条件に一致する試合がありません。フィルターを解除してください。',
                'No matches match your filter. Try clearing the filters.'
              )
            )}
          </div>
        ) : (
          matches.map((m, index) => {
            const isSelected = m.id === selectedMatchId;
            const isWin = m.result === 'Win';
            const spm = Math.round(m.souls / getDurationMinutesFloat(m));
            const kda = ((m.kills + m.assists) / Math.max(1, m.deaths)).toFixed(1);
            const rankLabel = index === 0 ? tx('#1 最新', '#1 Latest') : `#${index + 1}`;
            const heroDisp = formatHeroName(m.hero);

            return (
              <div
                key={m.id}
                className={`group relative rounded-lg border transition ${
                  isSelected
                    ? 'bg-dl-card border-dl-amber'
                    : 'bg-dl-card/40 border-dl-border hover:bg-dl-card/80 hover:border-slate-600'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectMatch(m.id)}
                  className="w-full text-left p-3.5 pr-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dl-amber rounded-lg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <span
                        className={`text-[12px] font-mono tabular-nums font-bold shrink-0 ${
                          index === 0 ? 'text-dl-amberLight' : 'text-slate-400'
                        }`}
                      >
                        <span className="sm:hidden">{`#${index + 1}`}</span>
                        <span className="hidden sm:inline">{rankLabel}</span>
                      </span>
                      <span aria-hidden="true" className="text-slate-600 hidden sm:inline">
                        ·
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[11px] sm:text-[12px] font-bold shrink-0 ${
                          isWin
                            ? 'bg-dl-vitality/15 text-dl-vitality border border-dl-vitality/30'
                            : 'bg-dl-danger/15 text-dl-danger border border-dl-danger/30'
                        }`}
                      >
                        {isWin ? tx('勝利', 'Win') : tx('敗北', 'Loss')}
                      </span>
                      <HeroIcon
                        heroId={m.heroId}
                        heroName={m.hero}
                        heroImageMap={heroImageMap}
                        size="xs"
                      />
                      <span className="font-bold text-sm text-white truncate">
                        <span className="sm:hidden">{formatHeroShortName(m.hero)}</span>
                        <span className="hidden sm:inline">{heroDisp}</span>
                      </span>
                    </div>
                    <span className="text-[12px] font-mono tabular-nums text-slate-400 shrink-0">
                      {formatDurationMMSS(m)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 text-read font-mono tabular-nums">
                    <div className="flex items-center gap-2 sm:gap-2.5 text-slate-300">
                      <span className="font-semibold text-white whitespace-nowrap">
                        {m.kills}/{<span className="text-dl-danger">{m.deaths}</span>}/{m.assists}
                      </span>
                      <span className="text-dl-spirit whitespace-nowrap">{kda} KDA</span>
                      <span className="text-slate-400 hidden sm:inline">
                        {m.playerDamage.toLocaleString()} Dmg
                      </span>
                    </div>
                    <div className="text-dl-amber font-semibold whitespace-nowrap">
                      {m.souls.toLocaleString()}{' '}
                      <span className="text-[11px] text-slate-400 font-normal">({spm}/m)</span>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] sm:text-[12px] text-slate-400 font-mono tabular-nums">
                    <span className="whitespace-nowrap">{m.date}</span>
                    {m.matchId ? <span className="whitespace-nowrap">Match {m.matchId}</span> : null}
                    {m.accountId ? <span className="whitespace-nowrap">ID {m.accountId}</span> : null}
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={tx(`試合 ${rankLabel} ${heroDisp} を削除`, `Delete match ${rankLabel} ${heroDisp}`)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteMatch(m.id);
                  }}
                  className="absolute top-3 right-2.5 p-1.5 rounded-md text-slate-500 hover:text-dl-danger hover:bg-dl-panel transition cursor-pointer"
                  title={tx('この試合を削除', 'Delete this match')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
