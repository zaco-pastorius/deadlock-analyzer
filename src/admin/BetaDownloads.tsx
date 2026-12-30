import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { Bars, formatCountryLabel, formatRequestTime } from './AdminDashboard';

interface BetaStats {
  url: string;
  code: string;
  allTime: number;
  period: number;
  last7d: number;
  today: number;
  daily: { day: string; n: number; visitors: number }[];
  countries: { k: string; n: number }[];
  devices: { k: string; n: number }[];
  refs: { k: string; n: number }[];
  recent: { ts: number; country: string; device: string; lang: string; ref: string }[];
}

const DEVICE_LABELS: Record<string, [string, string]> = {
  desktop: ['パソコン', 'Desktop'],
  mobile: ['スマホ', 'Phone'],
  tablet: ['タブレット', 'Tablet'],
};

/** The beta link for testers: where it leads, and how often it was opened. `reloadKey` changes when the dashboard reloads. */
export function BetaDownloadsPanel({ token, days, reloadKey }: { token: string; days: number | 'all'; reloadKey: unknown }) {
  const { tx, isEn } = useI18n();
  const [stats, setStats] = useState<BetaStats | null>(null);
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const headers = { authorization: `Bearer ${token}` };
  const failed = tx('β版のデータを取得できませんでした', 'Could not load the beta data');

  useEffect(() => {
    let current = true;
    fetch(`/api/admin/beta-downloads?days=${days}`, { headers })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const next = (await res.json()) as BetaStats;
        if (!current) return;
        setStats(next);
        setUrl(next.url);
      })
      .catch(() => { if (current) setMessage(failed); });
    return () => { current = false; };
  }, [token, days, reloadKey, revision]);

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch('/api/admin/beta-downloads', {
        method: 'PUT',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      if (res.status === 400) {
        setMessage(tx('https:// で始まるリンクを入れてください', 'Enter a link that starts with https://'));
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setMessage(url.trim() ? tx('保存しました', 'Saved') : tx('配布を止めました', 'The link is now off'));
      setRevision((n) => n + 1);
    } catch {
      setMessage(tx('保存できませんでした', 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const link = stats?.code && stats.url ? `https://dlaz.win/beta/${stats.code}` : '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage(tx('コピーしました', 'Copied'));
    } catch {
      setMessage(tx('コピーできませんでした。リンクを長押しして選んでください', 'Could not copy. Select the link by hand'));
    }
  };

  const empty = tx('まだ記録がありません', 'Nothing recorded yet');
  const maxDaily = Math.max(1, ...(stats?.daily.map((d) => d.n) ?? []));
  const kpis: [string, number][] = stats
    ? [
        [days === 'all' ? tx('全期間', 'All time') : tx(`直近${days}日`, `Last ${days}d`), stats.period],
        [tx('本日', 'Today'), stats.today],
        [tx('直近7日', 'Last 7d'), stats.last7d],
        [tx('累計', 'Total'), stats.allTime],
      ]
    : [];

  return (
    <section id="admin-beta-downloads" className="bg-dl-panel border border-dl-spirit/40 rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{tx('β版のダウンロード', 'Beta downloads')}</h2>
        <span role="status" className="text-xs text-dl-amberLight">{message}</span>
      </div>

      <form className="space-y-1.5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label htmlFor="beta-url" className="block text-xs text-slate-300">
          {tx('β版の置き場所（Google Drive のリンク）', 'Where the beta is (Google Drive link)')}
        </label>
        <div className="flex gap-2">
          <input
            id="beta-url"
            type="text"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://drive.google.com/…"
            className="flex-1 min-w-0 bg-dl-card border border-dl-border rounded px-3 py-2 text-xs"
          />
          <button type="submit" disabled={saving || !stats} className="px-3 py-2 rounded bg-dl-amber text-black text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap">
            {tx('保存', 'Save')}
          </button>
        </div>
      </form>

      {link ? (
        <div className="rounded-lg border border-dl-border bg-dl-card p-3 space-y-1.5">
          <div className="text-xs text-slate-300">{tx('試してほしい人に送るリンク', 'Link to send to testers')}</div>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 break-all text-xs text-dl-amberLight">{link}</code>
            <button type="button" onClick={() => void copy()} className="px-3 py-1.5 rounded border border-dl-border text-xs cursor-pointer whitespace-nowrap">
              {tx('コピー', 'Copy')}
            </button>
          </div>
        </div>
      ) : stats && (
        <p className="text-xs text-slate-400">
          {tx('置き場所を保存すると、回数を数えられるリンクができます。', 'Save where the beta is to get a link that counts downloads.')}
        </p>
      )}

      {stats && (
        <dl className="grid grid-cols-4 gap-2">
          {kpis.map(([label, n]) => (
            <div key={label}>
              <dt className="text-[11px] text-slate-400">{label}</dt>
              <dd className="text-xl font-bold tabular-nums text-dl-spirit">{n.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      )}

      {stats && stats.period > 0 && (
        <>
          <div className="flex items-stretch gap-2 h-28">
            {stats.daily.map((d) => (
              <div key={d.day} className="flex-1 min-w-0 flex flex-col items-center gap-1" title={tx(`${d.day}: ${d.n}回・${d.visitors}人`, `${d.day}: ${d.n} by ${d.visitors}`)}>
                <div className="flex-1 min-h-0 w-full flex flex-col justify-end items-center">
                  <span className="text-[10px] tabular-nums text-dl-spirit">{d.n}</span>
                  <div className="w-full max-w-14 rounded-t bg-dl-spirit/85" style={{ height: `calc((100% - 1rem) * ${d.n / maxDaily})` }} />
                </div>
                <span className="text-[10px] text-slate-400">{d.day.slice(5)}</span>
              </div>
            ))}
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            <div>
              <h3 className="text-xs font-semibold mb-2">{tx('国', 'Country')}</h3>
              <Bars rows={stats.countries} empty={empty} tone="bg-dl-spirit" formatKey={(k) => formatCountryLabel(k, isEn)} />
            </div>
            <div>
              <h3 className="text-xs font-semibold mb-2">{tx('端末', 'Device')}</h3>
              <Bars rows={stats.devices} empty={empty} tone="bg-dl-spirit" formatKey={(k) => (DEVICE_LABELS[k] ? tx(...DEVICE_LABELS[k]) : k)} />
            </div>
            <div>
              <h3 className="text-xs font-semibold mb-2">{tx('どこから開いたか', 'Opened from')}</h3>
              <Bars rows={stats.refs} empty={empty} tone="bg-dl-spirit" formatKey={(k) => k || tx('直接・不明', 'Direct or unknown')} />
            </div>
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-slate-300">{tx('最近の記録（25件まで）', 'Recent (up to 25)')}</summary>
            <ul className="mt-2">
              {stats.recent.map((r, i) => (
                <li key={`${r.ts}-${i}`} className="flex flex-wrap gap-x-3 py-1.5 border-t border-dl-border/60">
                  <span className="tabular-nums text-slate-400">{formatRequestTime(r.ts)}</span>
                  <span>{formatCountryLabel(r.country, isEn)}</span>
                  <span>{DEVICE_LABELS[r.device] ? tx(...DEVICE_LABELS[r.device]) : r.device}</span>
                  {r.ref && <span className="text-slate-400">{r.ref}</span>}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}

      <p className="text-[11px] text-slate-400">
        {tx(
          '上のリンクが開かれた回数です。Google Drive で実際に保存したかまでは分かりません。Drive のリンクを直接送った分は数えません。誰が開いたかは記録しません。',
          'Counts how often the link above was opened. Whether the file was then saved from Google Drive is unknown, and direct Drive links are not counted. Who opened it is not recorded.'
        )}
      </p>
    </section>
  );
}
