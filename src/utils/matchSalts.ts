import { invoke } from '@tauri-apps/api/core';
import { isTauriDesktop } from './desktopBridge';

/**
 * ゲーム内で開いた試合の「取得用の鍵」（salt）を Deadlock API に登録する。
 * 登録された試合は、API が Steam に問い合わせる枠（全利用者で1時間300回）を使わずに取れる。
 * 送るのは試合番号・サーバー番号・鍵だけで、Steam アカウントの情報は送らない。
 */
export const DESKTOP_MATCH_SALTS_KEY = 'deadlock_desktop_match_salts_v1';
const SENT_IDS_KEY = 'deadlock_desktop_sent_match_salts_v1';
const SALTS_URL = 'https://api.deadlock-api.com/v1/matches/salts';
const MAX_SENT_IDS = 1000;
/** 初回に見る範囲。これより古い試合は、たいてい API に収録済み */
const FIRST_SCAN_DAYS = 14;

export interface LocalMatchSalt {
  matchId: number;
  clusterId: number;
  metadataSalt: number;
}

/** 初回の確認に答えるまでは null。その間はファイルを読まず、何も送らない */
export function loadMatchSaltsChoice(): boolean | null {
  try {
    const raw = window.localStorage.getItem(DESKTOP_MATCH_SALTS_KEY);
    return raw === null ? null : raw === '1';
  } catch {
    return null;
  }
}

export function saveMatchSaltsChoice(enabled: boolean): void {
  try {
    window.localStorage.setItem(DESKTOP_MATCH_SALTS_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function loadSentIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SENT_IDS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function saveSentIds(ids: string[]): void {
  try {
    window.localStorage.setItem(SENT_IDS_KEY, JSON.stringify(ids.slice(-MAX_SENT_IDS)));
  } catch {
    // ignore storage errors
  }
}

async function postSalts(salts: LocalMatchSalt[]): Promise<number> {
  const res = await fetch(SALTS_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(
      salts.map((s) => ({
        match_id: s.matchId,
        cluster_id: s.clusterId,
        metadata_salt: s.metadataSalt,
        username: 'DLAZ',
      }))
    ),
  });
  return res.status;
}

/**
 * まだ送っていない鍵を送る。`accepted` は API が受け取った試合、`handled` は二度と送らなくてよい試合。
 * 1 件でも正しくない鍵があると全体が 400 になるため、そのときは 1 件ずつ送り直す。
 * 制限（429）や障害のとき、または `mayContinue` が false になったときは、残りを送らずに止める。
 */
export async function submitSalts(
  salts: LocalMatchSalt[],
  mayContinue: () => boolean = () => true
): Promise<{ accepted: string[]; handled: string[] }> {
  const accepted: string[] = [];
  const handled: string[] = [];
  /** 続けて送ってよければ true */
  const send = async (batch: LocalMatchSalt[]): Promise<boolean> => {
    if (!mayContinue()) return false;
    const status = await postSalts(batch);
    const ids = batch.map((s) => String(s.matchId));
    if (status >= 200 && status < 300) {
      accepted.push(...ids);
      handled.push(...ids);
      return true;
    }
    if (status !== 400) return false;
    if (batch.length === 1) {
      handled.push(...ids);
      return true;
    }
    for (const salt of batch) {
      if (!(await send([salt]))) return false;
    }
    return true;
  };
  try {
    if (salts.length > 0) await send(salts);
  } catch {
    // 通信できなかった分は次の回に送る
  }
  return { accepted, handled };
}

const hasConsent = (): boolean => loadMatchSaltsChoice() === true;

let running: Promise<string[]> | null = null;

/** 新しく登録できた試合番号を返す。デスクトップ版以外や、利用者が同意していないときは何もしない */
export function registerLocalMatches(): Promise<string[]> {
  if (!isTauriDesktop() || !hasConsent()) return Promise.resolve([]);
  running ??= (async () => {
    try {
      const found = await invoke<LocalMatchSalt[]>('find_opened_match_salts', {
        maxAgeDays: FIRST_SCAN_DAYS,
      });
      const sent = loadSentIds();
      const known = new Set(sent);
      const { accepted, handled } = await submitSalts(
        found.filter((s) => !known.has(String(s.matchId))),
        hasConsent
      );
      if (handled.length > 0) saveSentIds([...sent, ...handled]);
      return accepted;
    } catch {
      return [];
    } finally {
      running = null;
    }
  })();
  return running;
}
