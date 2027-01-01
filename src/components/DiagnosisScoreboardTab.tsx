import React, { useMemo } from 'react';
import {
  Activity,
  Loader2,
  RefreshCw,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { MatchRecord } from '../types/deadlock';
import {
  computeLaneMatchupComparison,
  formatSecondsMMSS,
} from '../utils/deadlockLogic';
import { HeroIcon } from './DeadlockIcons';
import { useI18n } from '../i18n';
import { localizeLaneMatchup } from '../i18n/localizeAnalysis';

interface DiagnosisScoreboardTabProps {
  match: MatchRecord;
  rosterRecords: MatchRecord[] | null;
  heroImageMap?: Record<number, string> | null;
  isLoadingRoster: boolean;
  onLoadMatchRoster: (matchId: string, preferredAccountId?: string | null) => void;
  onSelectParticipant?: (matchId: string, accountId: string) => void;
  /** Without 12-player data, both parts show the load prompt */
  part: 'lane' | 'scores';
}

interface LaneTimelinePoint {
  timeS: number;
  label: string;
  mySouls: number;
  oppSouls: number;
  soulDiff: number;
  myLh: number;
  oppLh: number;
  lhDiff: number;
  myDenies: number;
  oppDenies: number;
  denyDiff: number;
}

function nearestSnapshot(rec: MatchRecord, targetS: number) {
  const snaps = rec.timelineSnapshots || [];
  if (snaps.length === 0) return null;
  let best = snaps[0];
  let bestDist = Math.abs(best.timeStampS - targetS);
  for (const s of snaps) {
    const d = Math.abs(s.timeStampS - targetS);
    if (d < bestDist) {
      best = s;
      bestDist = d;
    }
  }
  return best;
}

export const DiagnosisScoreboardTab: React.FC<DiagnosisScoreboardTabProps> = ({
  match,
  rosterRecords,
  heroImageMap,
  isLoadingRoster,
  onLoadMatchRoster,
  onSelectParticipant,
  part,
}) => {
  const { lang, tx, isEn, formatHeroName } = useI18n();

  const laneMatchup = useMemo(() => {
    if (!rosterRecords) return null;
    return localizeLaneMatchup(computeLaneMatchupComparison(match, rosterRecords), lang);
  }, [match, rosterRecords, lang]);

  const teams = useMemo(() => {
    if (!rosterRecords || rosterRecords.length === 0) return null;
    const hasTeamNumbers = rosterRecords.some((r) => r.team === 0 || r.team === 1);
    const teamA = (hasTeamNumbers
      ? rosterRecords.filter((r) => r.team === 0)
      : rosterRecords.filter((r) => r.result === 'Win')
    ).sort((a, b) => b.souls - a.souls);
    const teamB = (hasTeamNumbers
      ? rosterRecords.filter((r) => r.team === 1)
      : rosterRecords.filter((r) => r.result !== 'Win')
    ).sort((a, b) => b.souls - a.souls);
    return { teamA, teamB };
  }, [rosterRecords]);

  // Identify primary lane opponent record & build soul/LH/Deny timeline vs them
  const primaryOpponent = useMemo(() => {
    if (!rosterRecords || !laneMatchup || laneMatchup.enemies.length === 0) return null;
    const oppRow = laneMatchup.enemies[0];
    return (
      rosterRecords.find(
        (r) =>
          (oppRow.accountId && r.accountId === oppRow.accountId) ||
          (oppRow.heroId && r.heroId === oppRow.heroId && r.result !== match.result)
      ) || null
    );
  }, [laneMatchup, match.result, rosterRecords]);

  const laneTimeline = useMemo<LaneTimelinePoint[]>(() => {
    if (!primaryOpponent) return [];
    const mySnaps = match.timelineSnapshots || [];
    const oppSnaps = primaryOpponent.timelineSnapshots || [];
    if (mySnaps.length === 0 || oppSnaps.length === 0) return [];

    const maxTimeS = Math.min(
      Math.max(...mySnaps.map((s) => s.timeStampS)),
      Math.max(...oppSnaps.map((s) => s.timeStampS)),
      1200
    );
    const checkpoints: number[] = [];
    for (let t = 180; t <= Math.max(600, maxTimeS); t += 180) {
      if (t <= maxTimeS + 90) checkpoints.push(t);
    }
    if (checkpoints.length === 0) checkpoints.push(maxTimeS);

    return checkpoints
      .map((t) => {
        const ms = nearestSnapshot(match, t);
        const os = nearestSnapshot(primaryOpponent, t);
        if (!ms || !os) return null;
        return {
          timeS: t,
          label: `${Math.round(t / 60)}m`,
          mySouls: ms.netWorth,
          oppSouls: os.netWorth,
          soulDiff: ms.netWorth - os.netWorth,
          myLh: ms.creepKills,
          oppLh: os.creepKills,
          lhDiff: ms.creepKills - os.creepKills,
          myDenies: ms.denies,
          oppDenies: os.denies,
          denyDiff: ms.denies - os.denies,
        };
      })
      .filter((p): p is LaneTimelinePoint => p !== null);
  }, [match, primaryOpponent]);

  if (!match.matchId) {
    return (
      <div
        id="diag-scoreboard-empty"
        className="rounded-xl bg-dl-card border border-dl-border p-5 text-center space-y-2"
      >
        <Users className="w-6 h-6 text-dl-spirit mx-auto" />
        <p className="text-read font-bold text-white">
          {tx('全12人スコアボード ＆ 対面レーン戦診断', '12-Player Scoreboard & Lane Matchup')}
        </p>
        <p className="text-[12px] text-slate-400 leading-relaxed max-w-md mx-auto">
          {tx(
            'この試合は手入力またはサンプルデータのため12人メタデータがありません。上部の「Deadlock API 連携取得」からプレイヤー名・Steam ID・Match IDで試合を読み込むと、全12人スコアボードと対面ヒーローとのLH/Deny・ソウル差タイムラインが表示されます。',
            'This match is a manual or sample record without 12-player API metadata. Load any match via Player Name, Steam ID, or Match ID above to view the full 12-player scoreboard and lane opponent timeline.'
          )}
        </p>
      </div>
    );
  }

  if (!rosterRecords || !teams) {
    return (
      <div
        id="diag-scoreboard-load"
        className="rounded-xl bg-dl-card border border-dl-border p-5 text-center space-y-3"
      >
        <Users className="w-6 h-6 text-dl-spirit mx-auto" />
        <div className="space-y-1">
          <p className="text-read font-bold text-white">
            {tx(
              `Match ID ${match.matchId} の全12人データを取得しますか？`,
              `Load full 12-player roster for Match ID ${match.matchId}?`
            )}
          </p>
          <p className="text-[12px] text-slate-400">
            {tx(
              'Team A vs Team B 全12人のKDA・ソウル・ヒーロー一覧と、自動特定した対面敵ヒーローとのレーン戦タイムラインを表示できます。',
              'Displays Team A vs Team B KDA, souls, and heroes plus auto-detected lane opponent LH/Deny and soul-diff timeline.'
            )}
          </p>
        </div>
        <button
          id="btn-load-roster-diag"
          type="button"
          disabled={isLoadingRoster}
          onClick={() => onLoadMatchRoster(match.matchId!, match.accountId)}
          className="px-4 py-2 rounded-lg bg-dl-spirit text-black font-bold text-read hover:bg-sky-300 transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {isLoadingRoster ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>
            {isLoadingRoster
              ? tx('12人データ取得中...', 'Loading 12 players...')
              : tx('全12人スコアボードを取得', 'Fetch 12-Player Scoreboard')}
          </span>
        </button>
      </div>
    );
  }

  const renderTeamTable = (label: string, list: MatchRecord[], won: boolean) => {
    const teamSouls = list.reduce((s, r) => s + r.souls, 0);
    return (
      <div className="rounded-lg bg-dl-card border border-dl-border overflow-hidden">
        <div
          className={`px-3 py-2 border-b border-dl-border/70 flex items-center justify-between text-[12px] font-bold ${
            won ? 'bg-dl-vitality/10 text-dl-vitality' : 'bg-dl-danger/10 text-dl-danger'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>
              {label} · {won ? tx('勝利チーム', 'VICTORY') : tx('敗北チーム', 'DEFEAT')}
            </span>
          </span>
          <span className="font-mono tabular-nums text-slate-200">
            {teamSouls.toLocaleString()} {tx('ソウル', 'Souls')}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-dl-panel/70 text-[11px] text-slate-400 border-b border-dl-border/60">
              <tr>
                <th className="py-1.5 px-2.5">{tx('ヒーロー / プレイヤー', 'Hero / Player')}</th>
                <th className="py-1.5 px-1.5 text-center">K/D/A</th>
                <th className="py-1.5 px-1.5 text-right">{tx('ソウル', 'Souls')}</th>
                <th className="py-1.5 px-1.5 text-right hidden sm:table-cell">LH/D</th>
                <th className="py-1.5 px-2 text-right hidden sm:table-cell">{tx('対人/Obj', 'Hero/Obj')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dl-border/50">
              {list.map((p) => {
                const isSelf =
                  (match.accountId && p.accountId === match.accountId) ||
                  p.id === match.id;
                const isOpp =
                  primaryOpponent &&
                  ((primaryOpponent.accountId && p.accountId === primaryOpponent.accountId) ||
                    p.id === primaryOpponent.id);
                const clickable = Boolean(onSelectParticipant && match.matchId && p.accountId);
                return (
                  <tr
                    key={p.id}
                    onClick={() => {
                      if (clickable) onSelectParticipant!(match.matchId!, p.accountId!);
                    }}
                    className={`transition ${
                      isSelf
                        ? 'bg-dl-amber/15'
                        : isOpp
                          ? 'bg-dl-danger/10'
                          : 'hover:bg-dl-panel/70'
                    } ${clickable ? 'cursor-pointer' : ''}`}
                  >
                    <td className="py-1.5 px-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <HeroIcon
                          heroImageMap={heroImageMap}
                          heroId={p.heroId}
                          heroName={p.hero}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate flex items-center gap-1">
                            <span className="truncate">{formatHeroName(p.hero)}</span>
                            {isSelf && (
                              <span className="px-1 py-0.2 rounded bg-dl-amber text-black text-[11px] font-bold shrink-0">
                                {tx('自分', 'YOU')}
                              </span>
                            )}
                            {isOpp && (
                              <span className="px-1 py-0.2 rounded bg-dl-danger/80 text-white text-[11px] font-bold shrink-0">
                                {tx('対面', 'LANE')}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.personaName || (p.accountId ? `ID ${p.accountId}` : '—')}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-1.5 px-1.5 text-center font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {p.kills}/{p.deaths}/{p.assists}
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-mono tabular-nums font-bold text-dl-amber whitespace-nowrap">
                      {p.souls.toLocaleString()}
                    </td>
                    <td className="py-1.5 px-1.5 text-right font-mono tabular-nums text-slate-300 hidden sm:table-cell whitespace-nowrap">
                      {p.lastHits}/{p.denies}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-300 hidden sm:table-cell whitespace-nowrap">
                      <span className="text-dl-spirit">{Math.round(p.playerDamage / 1000)}k</span>
                      <span className="text-slate-500"> / </span>
                      <span className="text-dl-weapon">{Math.round(p.objectiveDamage / 1000)}k</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div id="diag-scoreboard-tab" className="space-y-4">
      {/* 1. Auto-Identified Lane Matchup Diagnosis */}
      {part === 'lane' && laneMatchup && (
        <div
          id="diag-lane-matchup-card"
          className="rounded-xl bg-dl-card border border-dl-spirit/35 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dl-border/70">
            <div className="flex items-center gap-2">
              <Swords className="w-4 h-4 text-dl-amber shrink-0" />
              <div>
                <h4 className="text-read sm:text-sm font-bold text-white">
                  {tx('対面レーン戦診断（自動特定）', 'Auto-Detected Lane Matchup Diagnosis')}
                </h4>
                <p className="text-[11px] text-slate-400">
                  {laneMatchup.laneLabel} · {tx('判定時点:', 'Snapshot:')} {laneMatchup.snapshotMinuteLabel}
                  {laneMatchup.firstGuardianFallSec
                    ? ` · ${tx('初Guardian破壊', '1st Guardian')} ${formatSecondsMMSS(laneMatchup.firstGuardianFallSec)}`
                    : ''}
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[12px] font-bold font-mono tabular-nums ${
                laneMatchup.verdict === 'win'
                  ? 'border-dl-vitality/45 bg-dl-vitality/15 text-dl-vitality'
                  : laneMatchup.verdict === 'loss'
                    ? 'border-dl-danger/45 bg-dl-danger/15 text-dl-danger'
                    : 'border-dl-amber/45 bg-dl-amber/15 text-dl-amber'
              }`}
            >
              {laneMatchup.soulDiff10m >= 0 ? '+' : ''}
              {laneMatchup.soulDiff10m.toLocaleString()} {tx('ソウル差', 'Souls')}
            </span>
          </div>

          {/* Ally vs Enemy Lane Players */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-dl-panel/75 border border-dl-vitality/30 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-dl-vitality">
                <span>{tx('味方レーン', 'Your Lane')}</span>
                <span className="font-mono">{laneMatchup.allySouls10m.toLocaleString()}</span>
              </div>
              {laneMatchup.allies.map((row) => (
                <div key={row.accountId} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-white font-semibold truncate">
                    {formatHeroName(row.hero)}
                    {row.isCurrent ? ` (${tx('自分', 'You')})` : ''}
                  </span>
                  <span className="font-mono tabular-nums text-slate-300 shrink-0 text-[11px]">
                    {row.souls10m.toLocaleString()} · LH {row.lh10m}/{row.denies10m}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-dl-panel/75 border border-dl-danger/30 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-dl-danger">
                <span>{tx('対面の敵ヒーロー', 'Lane Opponents')}</span>
                <span className="font-mono">{laneMatchup.enemySouls10m.toLocaleString()}</span>
              </div>
              {laneMatchup.enemies.map((row) => (
                <div key={row.accountId} className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-white font-semibold truncate">{formatHeroName(row.hero)}</span>
                  <span className="font-mono tabular-nums text-slate-300 shrink-0 text-[11px]">
                    {row.souls10m.toLocaleString()} · LH {row.lh10m}/{row.denies10m}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Soul & LH/Deny Diff Timeline vs Primary Lane Opponent */}
          {primaryOpponent && laneTimeline.length > 0 && (
            <div className="rounded-lg bg-dl-panel/80 border border-dl-border/70 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-dl-spirit flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  {tx(
                    `対面 ${formatHeroName(primaryOpponent.hero)} とのソウル差・LH/Deny差タイムライン`,
                    `Soul & LH/Deny Gap Timeline vs ${formatHeroName(primaryOpponent.hero)}`
                  )}
                </span>
                <span className="text-[11px] text-slate-400">
                  {tx('緑=有利 / 赤=不利', 'Green = Ahead · Red = Behind')}
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {laneTimeline.map((pt) => (
                  <div
                    key={pt.timeS}
                    className={`rounded-md border px-2 py-1.5 text-center font-mono tabular-nums ${
                      pt.soulDiff >= 0
                        ? 'border-dl-vitality/35 bg-dl-vitality/10'
                        : 'border-dl-danger/35 bg-dl-danger/10'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400">{pt.label}</div>
                    <div
                      className={`text-[12px] font-bold ${
                        pt.soulDiff >= 0 ? 'text-dl-vitality' : 'text-dl-danger'
                      }`}
                    >
                      {pt.soulDiff >= 0 ? '+' : ''}
                      {pt.soulDiff.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      LH {pt.lhDiff >= 0 ? `+${pt.lhDiff}` : pt.lhDiff} · D{' '}
                      {pt.denyDiff >= 0 ? `+${pt.denyDiff}` : pt.denyDiff}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isEn && laneMatchup.summaryText && (
            <p className="text-[12px] text-slate-300 leading-relaxed">{laneMatchup.summaryText}</p>
          )}
        </div>
      )}

      {/* 2. Team A vs Team B 12-Player Scoreboard */}
      {part === 'scores' && <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-read">
          <div className="flex items-center gap-1.5 font-bold text-white">
            <Users className="w-4 h-4 text-dl-spirit" />
            <span>
              {tx(
                `全${rosterRecords.length}人スコアボード（Team A vs Team B）`,
                `Full ${rosterRecords.length}-Player Scoreboard (Team A vs Team B)`
              )}
            </span>
          </div>
          <span className="text-[12px] text-slate-400">
            {tx('プレイヤー行をクリックで診断対象を切替', 'Click any player to inspect their diagnosis')}
          </span>
        </div>

        {renderTeamTable(
          tx('Team A (Amber)', 'Team A (Amber)'),
          teams.teamA,
          teams.teamA[0]?.result === 'Win'
        )}
        {renderTeamTable(
          tx('Team B (Sapphire)', 'Team B (Sapphire)'),
          teams.teamB,
          teams.teamB[0]?.result === 'Win'
        )}
      </div>}
    </div>
  );
};
