import { useState } from 'react';
import { useI18n } from '../i18n';
import { ROUTE_SEO_MAP, buildPageUrl, type AppPage, type SeoLang } from '../seo/routes';
import { buildTaggedUrl, percentChange, toTag, type SourceCounts, type TrafficInsights } from '../utils/trafficSource';

const CARD = 'bg-dl-panel border border-dl-border rounded-xl p-4';
const FIELD = 'w-full mt-1 bg-dl-bg border border-dl-border rounded px-2 py-1.5 text-slate-200';

const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);

export function ChangeBadge({ current, previous }: { current: number; previous: number | null | undefined }) {
  const { tx } = useI18n();
  if (previous === null || previous === undefined) {
    return <div className="text-[11px] text-slate-500 mt-1">{tx('前の期間のデータなし', 'No earlier data')}</div>;
  }
  const change = percentChange(current, previous);
  const tone = !change ? 'text-slate-400' : change > 0 ? 'text-dl-vitality' : 'text-rose-300';
  return (
    <div className="text-[11px] text-slate-400 mt-1">
      {change !== null && <span className={`font-semibold tabular-nums ${tone}`}>{change > 0 ? '+' : ''}{change}% </span>}
      {tx(`前の期間 ${previous.toLocaleString()}`, `Previous ${previous.toLocaleString()}`)}
    </div>
  );
}

function CountsTable({ head, rows, empty }: { head: string; rows: ({ key: string; name: string; note?: string } & SourceCounts)[]; empty: string }) {
  const { tx } = useI18n();
  if (rows.length === 0) return <p className="text-xs text-slate-500">{empty}</p>;
  const cell = (n: number, of: number) => (
    <td className="text-right tabular-nums py-1.5 pl-3 whitespace-nowrap">
      {n.toLocaleString()} <span className="text-slate-400">({pct(n, of)}%)</span>
    </td>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-slate-400 whitespace-nowrap">
            <th className="text-left pb-1 font-normal">{head}</th>
            <th className="text-right pb-1 pl-3 font-normal">{tx('訪問者', 'Visitors')}</th>
            <th className="text-right pb-1 pl-3 font-normal">{tx('分析', 'Analyzed')}</th>
            <th className="text-right pb-1 pl-3 font-normal">{tx('シェア', 'Shared')}</th>
            <th className="text-right pb-1 pl-3 font-normal">{tx('アプリDL', 'App DL')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-dl-border">
              <td className="py-1.5 break-words min-w-20">
                {r.name}
                {r.note && <span className="block text-slate-400">{r.note}</span>}
              </td>
              <td className="text-right tabular-nums py-1.5 pl-3">{r.visitors.toLocaleString()}</td>
              {cell(r.analyzed, r.visitors)}
              {cell(r.shared, r.visitors)}
              {cell(r.downloaded, r.visitors)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TrafficInsightsPanel({ traffic, empty }: { traffic: TrafficInsights; empty: string }) {
  const { tx } = useI18n();
  const { funnel, sources, campaigns } = traffic;
  const steps = [
    { label: tx('訪問', 'Visited'), n: funnel.visitors, note: '' },
    {
      label: tx('戦績を分析', 'Analyzed a match'),
      n: funnel.analyzed,
      note: tx(`訪問者の${pct(funnel.analyzed, funnel.visitors)}%`, `${pct(funnel.analyzed, funnel.visitors)}% of visitors`),
    },
    {
      label: tx('分析してシェア', 'Analyzed and shared'),
      n: funnel.analyzedShared,
      note: tx(`分析した人の${pct(funnel.analyzedShared, funnel.analyzed)}%`, `${pct(funnel.analyzedShared, funnel.analyzed)}% of those who analyzed`),
    },
  ];
  return (
    <>
      <section id="admin-funnel" className={CARD}>
        <h2 className="text-sm font-semibold mb-3">{tx('どこまで使われたか', 'How far visitors get')}</h2>
        {funnel.visitors === 0 ? <p className="text-xs text-slate-500">{empty}</p> : (
          <ul className="space-y-3">
            {steps.map((s) => (
              <li key={s.label} className="text-xs">
                <div className="flex justify-between gap-2">
                  <span>{s.label}</span>
                  <span className="tabular-nums">
                    {s.note && <span className="text-slate-400 mr-2">{s.note}</span>}
                    {s.n.toLocaleString()}
                  </span>
                </div>
                <div className="h-2.5 rounded bg-dl-border mt-1">
                  <div className="h-full rounded bg-dl-amber" style={{ width: `${pct(s.n, funnel.visitors)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="admin-sources" className={CARD}>
        <h2 className="text-sm font-semibold mb-3">{tx('流入元ごとの行動', 'What visitors do, by source')}</h2>
        <CountsTable
          head={tx('流入元', 'Source')}
          empty={empty}
          rows={sources.map((s) => ({ ...s, key: s.k || '-', name: s.k || tx('直接・不明', 'Direct / unknown') }))}
        />
        <p className="text-[11px] text-slate-400 mt-3">
          {tx(
            '人数は1日ごとの匿名カウントです。同じ人が別の日に来ると別に数えます。1日に複数の流入元がある人は、最初の流入元に入れます。「分析」には共有リンクを開いて自動で始まった分と、取得に失敗した分も含みます。',
            'People are counted anonymously per day, so a return on another day counts again. Someone with several sources in a day is counted under the first. "Analyzed" includes analyses started by opening a shared link, and failed fetches.'
          )}
        </p>
      </section>

      <section id="admin-campaigns" className={CARD}>
        <h2 className="text-sm font-semibold mb-3">{tx('目印付きリンクごとの行動', 'What visitors do, by tagged link')}</h2>
        <CountsTable
          head={tx('リンク', 'Link')}
          empty={tx('目印付きリンクからの訪問はまだありません。下でリンクを作れます。', 'No visits from tagged links yet. Create one below.')}
          rows={campaigns.map((c) => ({ ...c, key: `${c.source}/${c.campaign}`, name: c.source, note: c.campaign }))}
        />
      </section>
    </>
  );
}

const PLACES: [string, string, string][] = [
  ['instagram', 'Instagram', 'Instagram'],
  ['x', 'X', 'X'],
  ['youtube', 'YouTube', 'YouTube'],
  ['tiktok', 'TikTok', 'TikTok'],
  ['discord', 'Discord', 'Discord'],
  ['reddit', 'Reddit', 'Reddit'],
  ['', 'その他', 'Other'],
];

const PAGE_LABELS: Record<AppPage, [string, string]> = {
  analyzer: ['トップ（戦績分析）', 'Home (analyzer)'],
  meta: ['ヒーローTier表', 'Hero tier list'],
  heroes: ['ヒーロー解説', 'Hero guides'],
  items: ['アイテム図鑑', 'Items'],
  macro: ['マクロ解説', 'Macro guide'],
  guide: ['使い方ガイド', 'Usage guide'],
};

export function TaggedLinkBuilder() {
  const { tx } = useI18n();
  const [place, setPlace] = useState('instagram');
  const [otherPlace, setOtherPlace] = useState('');
  const [name, setName] = useState('');
  const [page, setPage] = useState<AppPage>('analyzer');
  const [linkLang, setLinkLang] = useState<SeoLang>('ja');
  const [copied, setCopied] = useState('');
  const [copyFailed, setCopyFailed] = useState(false);

  const source = toTag(place || otherPlace);
  const campaign = toTag(name);
  const url = source ? buildTaggedUrl(buildPageUrl(page, linkLang), source, campaign) : '';
  const unusable = (raw: string) => /[^\w.\-\s]/.test(raw);
  const badText = unusable(name) || (!place && unusable(otherPlace));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <section id="admin-link-builder" className={`${CARD} space-y-3`}>
      <h2 className="text-sm font-semibold">{tx('目印付きリンクを作る', 'Create a tagged link')}</h2>
      <p className="text-xs text-slate-400">
        {tx(
          'SNSにこのリンクを貼ると、どの投稿から来たかを上の表で見られます。アプリ内から開かれても数えられます。',
          'Post this link on social media to see which post visitors came from in the table above, even when it is opened inside an app.'
        )}
      </p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-300">
        <label>
          {tx('貼る場所', 'Where you post it')}
          <select value={place} onChange={(e) => setPlace(e.target.value)} className={FIELD}>
            {PLACES.map(([v, ja, en]) => <option key={en} value={v}>{tx(ja, en)}</option>)}
          </select>
        </label>
        {!place && (
          <label>
            {tx('場所の名前（英数字）', 'Place name (a-z, 0-9)')}
            <input value={otherPlace} onChange={(e) => setOtherPlace(e.target.value)} placeholder="blog" maxLength={32} className={FIELD} />
          </label>
        )}
        <label>
          {tx('投稿の名前（英数字）', 'Post name (a-z, 0-9)')}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="profile / reel-0105" maxLength={32} className={FIELD} />
        </label>
        <label>
          {tx('開くページ', 'Page to open')}
          <select value={page} onChange={(e) => setPage(e.target.value as AppPage)} className={FIELD}>
            {(Object.keys(ROUTE_SEO_MAP) as AppPage[]).map((p) => <option key={p} value={p}>{tx(...PAGE_LABELS[p])}</option>)}
          </select>
        </label>
        <label>
          {tx('ページの言語', 'Page language')}
          <select value={linkLang} onChange={(e) => setLinkLang(e.target.value as SeoLang)} className={FIELD}>
            <option value="ja">{tx('日本語', 'Japanese')}</option>
            <option value="en">{tx('英語', 'English')}</option>
          </select>
        </label>
      </div>
      {badText && <p className="text-xs text-dl-amberLight">{tx('日本語や記号は使えないため、リンクから除いています。', 'Only letters, digits, "-", "_" and "." are kept in the link.')}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <code id="admin-tagged-url" className="flex-1 min-w-0 basis-64 break-all text-xs bg-dl-bg border border-dl-border rounded px-2 py-2 select-all">
          {url || tx('場所の名前を入れてください', 'Enter a place name')}
        </code>
        <button type="button" disabled={!url} onClick={() => void copy()} className="px-3 py-2 text-xs rounded bg-dl-amber text-black font-semibold cursor-pointer disabled:opacity-40">
          {url && copied === url ? tx('コピーしました', 'Copied') : tx('コピー', 'Copy')}
        </button>
      </div>
      {copyFailed && <p className="text-xs text-rose-300">{tx('コピーできませんでした。リンクを選択してコピーしてください。', 'Could not copy. Select the link and copy it.')}</p>}
    </section>
  );
}
