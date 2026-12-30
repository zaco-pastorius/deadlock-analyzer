import type { MatchRecord, PlayerHeroCareerStats } from '../types/deadlock';

/**
 * 一度読み込んだ戦績を端末内（IndexedDB）に残す。終わった試合の内容は変わらないので、
 * 試合詳細は保存済みのものを使い、API へは新しい試合だけを聞く。
 *
 * MatchRecord の中身や読み取り方を変えて、保存済みの試合を取り直させたいときは CACHE_VERSION を上げる。
 */
const CACHE_VERSION = 1;
const DB_NAME = 'dlaz_player_cache';
const PLAYERS = 'players';
const ROSTERS = 'rosters';
/** 1 試合およそ 160KB（12人分） */
const MAX_ROSTERS = 150;
const MAX_PLAYERS = 20;

export interface SavedPlayer {
  accountId: string;
  personaName: string | null;
  matches: MatchRecord[];
  careerStats: PlayerHeroCareerStats[];
  savedAt: number;
}

interface SavedRoster {
  matchId: string;
  roster: MatchRecord[];
  savedAt: number;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, CACHE_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of Array.from(db.objectStoreNames)) db.deleteObjectStore(name);
        db.createObjectStore(PLAYERS, { keyPath: 'accountId' }).createIndex('savedAt', 'savedAt');
        db.createObjectStore(ROSTERS, { keyPath: 'matchId' }).createIndex('savedAt', 'savedAt');
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
}

/** 保存は補助なので、容量不足やプライベートモードで失敗しても呼び出し側には伝えない */
async function withDb<T>(fallback: T, run: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openDb();
  if (!db) return fallback;
  try {
    return await run(db);
  } catch {
    return fallback;
  } finally {
    db.close();
  }
}

/** 古いものから、上限を超えた分だけ消す */
function trimStore(store: IDBObjectStore, max: number): void {
  const countReq = store.count();
  countReq.onsuccess = () => {
    let excess = countReq.result - max;
    if (excess <= 0) return;
    const cursorReq = store.index('savedAt').openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor || excess <= 0) return;
      cursor.delete();
      excess -= 1;
      cursor.continue();
    };
  };
}

export function loadSavedRosters(matchIds: string[]): Promise<Record<string, MatchRecord[]>> {
  return withDb({}, async (db) => {
    const tx = db.transaction(ROSTERS, 'readonly');
    const store = tx.objectStore(ROSTERS);
    const found: Record<string, MatchRecord[]> = {};
    for (const id of matchIds) {
      const req = store.get(id);
      req.onsuccess = () => {
        const row = req.result as SavedRoster | undefined;
        if (row && Array.isArray(row.roster) && row.roster.length > 0) found[id] = row.roster;
      };
    }
    await finished(tx);
    return found;
  });
}

export function saveRosters(rosters: Record<string, MatchRecord[]>): Promise<void> {
  const entries = Object.entries(rosters).filter(([, roster]) => roster.length > 0);
  if (entries.length === 0) return Promise.resolve();
  return withDb(undefined, async (db) => {
    const tx = db.transaction(ROSTERS, 'readwrite');
    const store = tx.objectStore(ROSTERS);
    const savedAt = Date.now();
    for (const [matchId, roster] of entries) {
      store.put({ matchId, roster, savedAt } satisfies SavedRoster);
    }
    trimStore(store, MAX_ROSTERS);
    await finished(tx);
  });
}

export function loadSavedPlayer(accountId: string): Promise<SavedPlayer | null> {
  return withDb<SavedPlayer | null>(null, async (db) => {
    const tx = db.transaction(PLAYERS, 'readonly');
    const req = tx.objectStore(PLAYERS).get(accountId);
    await finished(tx);
    const row = req.result as SavedPlayer | undefined;
    return row && Array.isArray(row.matches) && row.matches.length > 0 ? row : null;
  });
}

export function savePlayer(player: Omit<SavedPlayer, 'savedAt'>): Promise<void> {
  return withDb(undefined, async (db) => {
    const tx = db.transaction(PLAYERS, 'readwrite');
    const store = tx.objectStore(PLAYERS);
    store.put({ ...player, savedAt: Date.now() } satisfies SavedPlayer);
    trimStore(store, MAX_PLAYERS);
    await finished(tx);
  });
}

export function clearPlayerCache(): Promise<void> {
  return withDb(undefined, async (db) => {
    const tx = db.transaction([PLAYERS, ROSTERS], 'readwrite');
    tx.objectStore(PLAYERS).clear();
    tx.objectStore(ROSTERS).clear();
    await finished(tx);
  });
}
