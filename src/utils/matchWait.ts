import type { MatchRecord } from '../types/deadlock';
import { DeadlockApiError, STEAM_QUOTA_PERIOD_SEC } from './deadlockApi';

/** API に保存されるのを待っている試合。Match ID で探したときに、まだ保存されていなかったもの */
export interface MatchWait {
  matchId: string;
  accountId: string;
  /** 待ち始めた時に見ていた試合（`MatchRecord.id`） */
  selectedAtStart: string | null;
  /** これを過ぎたら自動の確認をやめる */
  giveUpAt: number;
  /** Steam から取り寄せる枠が空く時刻。それまでは保存済みかどうかだけを聞く */
  steamRetryAt: number;
}

/** 終わった試合の多くは 2 時間半以内に保存される（2026-12-30 の約2万試合で、9割が150分以内） */
const GIVE_UP_AFTER_MS = 3 * 60 * 60 * 1000;
/** 枠は 1 時間に 2 回。取り寄せに失敗しても、続けて使い切らない間隔 */
const STEAM_RETRY_AFTER_FAILURE_MS = 30 * 60 * 1000;

/** 未保存で Steam の枠も切れているときだけ待つ。短い制限や、ID の間違いでは待たない */
export function createMatchWait(
  err: unknown,
  start: Pick<MatchWait, 'accountId' | 'selectedAtStart'> & { giveUpAt?: number },
  now: number
): MatchWait | null {
  if (!(err instanceof DeadlockApiError) || err.code !== 'rate_limited' || !err.matchId) return null;
  if ((err.quotaPeriodSec ?? 0) < STEAM_QUOTA_PERIOD_SEC) return null;
  return {
    matchId: err.matchId,
    accountId: start.accountId,
    selectedAtStart: start.selectedAtStart,
    giveUpAt: start.giveUpAt ?? now + GIVE_UP_AFTER_MS,
    steamRetryAt: now + (err.retryAfterSec ?? STEAM_QUOTA_PERIOD_SEC) * 1000,
  };
}

/** 次の確認のしかた。`saved` は Steam の枠を使わない */
export function nextWaitStep(wait: MatchWait, now: number): 'saved' | 'steam' | 'stop' {
  if (now >= wait.giveUpAt) return 'stop';
  return now >= wait.steamRetryAt ? 'steam' : 'saved';
}

/** 自動の確認で見つからなかった後の待ち方。Steam の枠を使った確認の後は、理由によらず次の時刻まで枠を使わない */
export function waitAfterMiss(wait: MatchWait, step: 'saved' | 'steam', err: unknown, now: number): MatchWait {
  if (step === 'saved') return wait;
  return createMatchWait(err, wait, now) ?? { ...wait, steamRetryAt: now + STEAM_RETRY_AFTER_FAILURE_MS };
}

/** 待っている間に別の試合を見始めていたら、届いても表示を切り替えない */
export function shouldKeepView(wait: MatchWait, matches: MatchRecord[], selectedId: string | null): boolean {
  if (selectedId === wait.selectedAtStart) return false;
  const selected = matches.find((m) => m.id === selectedId);
  return Boolean(selected) && String(selected?.matchId || '') !== wait.matchId;
}

/** 別のプレイヤーの戦績を開くと、待っていた試合がその一覧に混ざるので待つのをやめる。同じ人の更新なら続ける */
export function keepsWaitingFor(wait: MatchWait, matches: MatchRecord[], nextAccountId: string): boolean {
  return wait.accountId === nextAccountId || matches.some((m) => m.accountId === nextAccountId);
}
