import { useI18n } from '../i18n';

type SearchKind = 'player' | 'match' | 'name';

interface SearchRow {
  query: string;
  label: string;
  n: number;
  failed: number;
}

export interface SearchStats {
  keepDays: number;
  totals: { kind: SearchKind; n: number; failed: number }[];
  players: SearchRow[];
  matches: SearchRow[];
  names: SearchRow[];
  /** Newest hour first. */
  log: (SearchRow & { hour: string; kind: SearchKind })[];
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

function HourlyLog({ log, empty }: { log: SearchStats['log']; empty: string }) {
  const { tx, isEn } = useI18n();
  const groups = new Map<string, SearchStats['log']>();
  for (const row of log) groups.set(row.hour, [...(groups.get(row.hour) ?? []), row]);
  const hourTitle = (hour: string) => {
    const d = new Date(`${hour}:00:00Z`);
    const date = d.toLocaleDateString(isEn ? 'en-US' : 'ja-JP', { month: 'numeric', day: 'numeric', weekday: 'short' });
    return tx(`${date} ${d.getHours()}時台`, `${date}, ${String(d.getHours()).padStart(2, '0')}:00`);
  };
  return (
    <div id="admin-search-log" className="mt-5">
      <h3 className="text-xs font-semibold text-slate-300 pb-2 border-b border-dl-border">{tx('検索された時間（新しい順）', 'When it was searched (newest first)')}</h3>
      {log.length === 0 ? <p className="text-xs text-slate-500 pt-2">{empty}</p> : (
        <div className="max-h-96 overflow-y-auto">
          {[...groups].map(([hour, rows]) => (
            <div key={hour} className="grid sm:grid-cols-[9rem_1fr] gap-x-4 gap-y-1 text-xs py-2 border-b border-dl-border/60">
              <span className="text-slate-300 tabular-nums">{hourTitle(hour)}</span>
              <ul className="space-y-1 min-w-0">
                {rows.map((r) => (
                  <li key={`${r.kind}:${r.query}`} className="flex justify-between gap-3">
                    <span className="min-w-0 break-words">
                      <span className="text-slate-400 mr-2">{tx(...KIND_LABELS[r.kind])}</span>
                      {r.kind === 'name'
                        ? r.query
                        : <a href={r.kind === 'player' ? `/?account=${r.query}` : `/?match=${r.query}`} target="_blank" rel="noopener noreferrer" className="text-dl-amberLight hover:underline">{r.label || r.query}</a>}
                    </span>
                    <span className="tabular-nums whitespace-nowrap">
                      {r.kind !== 'name' && r.failed > 0 && <span className="text-rose-300 mr-2">{tx(`失敗 ${r.failed}`, `${r.failed} failed`)}</span>}
                      {tx(`${r.n.toLocaleString()}回`, `${r.n.toLocaleString()}×`)}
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

export function SearchLogPanel({ searches, days, empty }: { searches: SearchStats; days: number; empty: string }) {
  const { tx } = useI18n();
  const total = (kind: SearchKind) => searches.totals.find((t) => t.kind === kind)?.n ?? 0;
  return (
    <section id="admin-searches" className="bg-dl-panel border border-dl-border rounded-xl p-4">
      <h2 className="text-sm font-semibold mb-3">{tx('検索された内容', 'What was searched')}</h2>
      <div className="grid md:grid-cols-3 gap-5">
        <SearchList title={tx('プレイヤー', 'Players')} total={total('player')} rows={searches.players} empty={empty} hrefFor={(q) => `/?account=${q}`} />
        <SearchList title={tx('マッチID', 'Match IDs')} total={total('match')} rows={searches.matches} empty={empty} hrefFor={(q) => `/?match=${q}`} />
        <SearchList title={tx('見つからなかった名前', 'Names not found')} total={total('name')} rows={searches.names} empty={empty} />
      </div>
      <HourlyLog log={searches.log} empty={tx('時間の記録はまだありません。', 'No hourly records yet.')} />
      <p className="text-[11px] text-slate-400 mt-3">
        {days > searches.keepDays && tx(`検索の記録は直近${searches.keepDays}日分だけです。`, `Searches are kept for ${searches.keepDays} days only. `)}
        {tx(
          'それぞれ多い順に30件、時間のログは新しい順に200件までです。時間は1時間ごとの記録です。誰が検索したかは記録していません。共有リンクから開いた分と、同じ人が続けて行った同じ検索は数えません。',
          'Up to 30 of each, most searched first, and the newest 200 log rows. Times are kept by the hour only. Who searched is not recorded. Opened share links and immediate repeats of the same search are not counted.'
        )}
      </p>
    </section>
  );
}
