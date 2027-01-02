import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

type SearchKind = 'player' | 'match' | 'name';

interface SearchRow {
  query: string;
  label: string;
  n: number;
  failed: number;
}

export interface SearchStats {
  totals: { kind: SearchKind; n: number; failed: number }[];
  players: SearchRow[];
  matches: SearchRow[];
  names: SearchRow[];
  /** Newest first; minute is UTC, such as 2027-01-02T12:34. */
  log: (SearchRow & { minute: string; kind: SearchKind })[];
  /** The log goes on beyond these rows. */
  more: boolean;
}

function SearchList({ title, total, rows, empty, hrefFor }: {
  title: string;
  total: number;
  rows: SearchRow[];
  empty: string;
  hrefFor?: (query: string) => string;
}) {
  const { tx } = useI18n();
  return (
    <div className="min-w-0">
      <h3 className="flex justify-between gap-2 text-xs font-semibold text-slate-300 pb-2 border-b border-dl-border">
        <span>{title}</span>
        <span className="tabular-nums whitespace-nowrap">{tx(`計${total.toLocaleString()}回`, `${total.toLocaleString()} total`)}</span>
      </h3>
      {rows.length === 0 ? <p className="text-xs text-slate-500 pt-2">{empty}</p> : (
        <ul className="max-h-80 overflow-y-auto">
          {rows.map((r) => {
            const text = r.label || r.query;
            return (
              <li key={r.query} className="flex justify-between gap-3 text-xs py-1.5 border-b border-dl-border/60">
                <span className="min-w-0 break-words">
                  {hrefFor
                    ? <a href={hrefFor(r.query)} target="_blank" rel="noopener noreferrer" className="text-dl-amberLight hover:underline">{text}</a>
                    : text}
                  {r.label && <span className="block text-slate-400">ID {r.query}</span>}
                </span>
                <span className="text-right tabular-nums whitespace-nowrap">
                  {tx(`${r.n.toLocaleString()}回`, `${r.n.toLocaleString()}×`)}
                  {hrefFor && r.failed > 0 && <span className="block text-rose-300">{tx(`失敗 ${r.failed}`, `${r.failed} failed`)}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const KIND_LABELS: Record<SearchKind, [string, string]> = {
  player: ['プレイヤー', 'Player'],
  match: ['マッチID', 'Match ID'],
  name: ['見つからず', 'Not found'],
};

function TimeLog({ log, empty }: { log: SearchStats['log']; empty: string }) {
  const { tx, isEn } = useI18n();
  const locale = isEn ? 'en-US' : 'ja-JP';
  const days = new Map<string, { time: string; row: SearchStats['log'][number] }[]>();
  for (const row of log) {
    const at = new Date(`${row.minute}:00Z`);
    const day = at.toLocaleDateString(locale, { month: 'numeric', day: 'numeric', weekday: 'short' });
    const time = at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    days.set(day, [...(days.get(day) ?? []), { time, row }]);
  }
  return (
    <div id="admin-search-log" className="mt-5">
      <h3 className="text-xs font-semibold text-slate-300 pb-2 border-b border-dl-border">{tx('検索された時間（新しい順）', 'When it was searched (newest first)')}</h3>
      {log.length === 0 ? <p className="text-xs text-slate-500 pt-2">{empty}</p> : (
        <div className="max-h-96 overflow-y-auto">
          {[...days].map(([day, entries]) => (
            <div key={day} className="grid sm:grid-cols-[5rem_1fr] gap-x-4 gap-y-1 text-xs py-2 border-b border-dl-border/60">
              <span className="text-slate-300 tabular-nums">{day}</span>
              <ul className="space-y-1 min-w-0">
                {entries.map(({ time, row: r }) => (
                  <li key={rowKey(r)} className="flex gap-3">
                    <span className="tabular-nums text-slate-300 shrink-0">{time}</span>
                    <span className="text-slate-400 shrink-0 w-16">{tx(...KIND_LABELS[r.kind])}</span>
                    <span className="min-w-0 flex-1 break-words">
                      {r.kind === 'name'
                        ? r.query
                        : <a href={r.kind === 'player' ? `/?account=${r.query}` : `/?match=${r.query}`} target="_blank" rel="noopener noreferrer" className="text-dl-amberLight hover:underline">{r.label || r.query}</a>}
                    </span>
                    <span className="tabular-nums whitespace-nowrap">
                      {r.kind !== 'name' && r.failed > 0 && <span className="text-rose-300">{tx('失敗', 'Failed')}{r.n > 1 && ` ${r.failed}`}</span>}
                      {r.n > 1 && <span className="ml-2">{tx(`${r.n.toLocaleString()}回`, `${r.n.toLocaleString()}×`)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const rowKey = (r: SearchStats['log'][number]) => `${r.minute}:${r.kind}:${r.query}`;

export function SearchLogPanel({ searches: initial, days, token, empty }: { searches: SearchStats; days: number; token: string; empty: string }) {
  const { tx } = useI18n();
  const [searches, setSearches] = useState(initial);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setSearches(initial); setAll(false); setFailed(false); }, [initial]);

  const request = async <T,>(nextAll: boolean, offset: number): Promise<T | null> => {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/admin/searches?days=${nextAll ? 'all' : days}&offset=${offset}`, { headers: { authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch {
      setFailed(true);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const switchRange = async (nextAll: boolean) => {
    const next = await request<SearchStats>(nextAll, 0);
    if (next) { setSearches(next); setAll(nextAll); }
  };
  const loadMore = async () => {
    const next = await request<Pick<SearchStats, 'log' | 'more'>>(all, searches.log.length);
    if (!next) return;
    // New searches push rows down, so a row can come back a second time
    const seen = new Set(searches.log.map(rowKey));
    setSearches({ ...searches, log: [...searches.log, ...next.log.filter((r) => !seen.has(rowKey(r)))], more: next.more });
  };
  const total = (kind: SearchKind) => searches.totals.find((t) => t.kind === kind)?.n ?? 0;
  return (
    <section id="admin-searches" className="bg-dl-panel border border-dl-border rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-semibold">{tx('検索された内容', 'What was searched')}</h2>
        <div className="flex gap-2 text-xs">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              disabled={busy}
              aria-pressed={all === v}
              onClick={() => { if (all !== v) void switchRange(v); }}
              className={`px-2.5 py-1 rounded border cursor-pointer disabled:opacity-60 ${all === v ? 'bg-dl-amber text-black border-dl-amber font-semibold' : 'border-dl-border'}`}
            >
              {v ? tx('全期間', 'All time') : tx(`${days}日`, `${days}d`)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        <SearchList title={tx('プレイヤー', 'Players')} total={total('player')} rows={searches.players} empty={empty} hrefFor={(q) => `/?account=${q}`} />
        <SearchList title={tx('マッチID', 'Match IDs')} total={total('match')} rows={searches.matches} empty={empty} hrefFor={(q) => `/?match=${q}`} />
        <SearchList title={tx('見つからなかった名前', 'Names not found')} total={total('name')} rows={searches.names} empty={empty} />
      </div>
      <TimeLog log={searches.log} empty={tx('時間の記録はまだありません。', 'No times recorded yet.')} />
      {searches.more && (
        <button type="button" disabled={busy} onClick={() => void loadMore()} className="mt-3 px-3 py-1.5 text-xs rounded border border-dl-border cursor-pointer disabled:opacity-60">
          {busy ? '…' : tx('もっと前を見る', 'Show older')}
        </button>
      )}
      {failed && <p role="alert" className="text-xs text-rose-300 mt-2">{tx('読み込めませんでした。もう一度お試しください。', 'Could not load. Please try again.')}</p>}
      <p className="text-[11px] text-slate-400 mt-3">
        {tx(
          '上の3つは多い順に30件までです。誰が検索したかは記録していません。共有リンクから開いた分と、同じ人が続けて行った同じ検索は数えません。',
          'The three lists show up to 30 each, most searched first. Who searched is not recorded. Opened share links and immediate repeats of the same search are not counted.'
        )}
      </p>
    </section>
  );
}
