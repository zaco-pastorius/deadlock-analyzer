import { DeadlockApiError, STEAM_QUOTA_PERIOD_SEC } from './deadlockApi';

/** API に保存されるのを待っている試合。Match ID で探したときに、まだ保存されていなかったもの */
export interface MatchWait {
  matchId: string;
  accountId: string;
  /** これを過ぎたら自動の確認をやめる */
  giveUpAt: number;
  /** Steam から取り寄せる枠が空く時刻。それまでは保存済みかどうかだけを聞く */
  steamRetryAt: number;
}

/** 終わった試合の多くは 2 時間半以内に保存される（2026-12-30 の約2万試合で、9割が150分以内） */
const GIVE_UP_AFTER_MS = 3 * 60 * 60 * 1000;

/** 未保存で Steam の枠も切れているときだけ待つ。短い制限や、ID の間違いでは待たない */
export function createMatchWait(
  err: unknown,
  accountId: string,
  now: number,
  previous?: MatchWait
): MatchWait | null {
  if (!(err instanceof DeadlockApiError) || err.code !== 'rate_limited' || !err.matchId) return null;
  if ((err.quotaPeriodSec ?? 0) < STEAM_QUOTA_PERIOD_SEC) return null;
  return {
    matchId: err.matchId,
    accountId,
    giveUpAt: previous?.giveUpAt ?? now + GIVE_UP_AFTER_MS,
    steamRetryAt: now + (err.retryAfterSec ?? STEAM_QUOTA_PERIOD_SEC) * 1000,
  };
}

/** 次の確認のしかた。`saved` は Steam の枠を使わない */
export function nextWaitStep(wait: MatchWait, now: number): 'saved' | 'steam' | 'stop' {
  if (now >= wait.giveUpAt) return 'stop';
  return now >= wait.steamRetryAt ? 'steam' : 'saved';
}
