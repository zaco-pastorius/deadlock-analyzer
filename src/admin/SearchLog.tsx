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
      <p className="text-[11px] text-slate-400 mt-3">
        {days > searches.keepDays && tx(`検索の記録は直近${searches.keepDays}日分だけです。`, `Searches are kept for ${searches.keepDays} days only. `)}
        {tx(
          'それぞれ多い順に30件までです。誰が検索したかは記録していません。共有リンクから開いた分と、同じ人が続けて行った同じ検索は数えません。',
          'Up to 30 of each, most searched first. Who searched is not recorded. Opened share links and immediate repeats of the same search are not counted.'
        )}
      </p>
    </section>
  );
}
