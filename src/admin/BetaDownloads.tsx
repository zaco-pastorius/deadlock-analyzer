import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { Bars, formatCountryLabel, formatRequestTime } from './AdminDashboard';

export interface BetaFeedback {
  id: number;
  ts: number;
  kind: string;
  version: string;
  message: string;
  contact: string;
  lang: string;
  status: 'new' | 'done';
}

export interface BetaStats {
  published: { version: string; released: string } | null;
  viewers: number;
  via: { k: string; n: number; visitors: number }[];
  feedback: BetaFeedback[];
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
  recent: { ts: number; country: string; device: string; lang: string; ref: string; via: string }[];
}

const DEVICE_LABELS: Record<string, [string, string]> = {
  desktop: ['パソコン', 'Desktop'],
  mobile: ['スマホ', 'Phone'],
  tablet: ['タブレット', 'Tablet'],
};

const KIND_LABELS: Record<string, [string, string]> = {
  bug: ['不具合', 'Bug'],
  idea: ['要望', 'Request'],
  impression: ['感想', 'Impression'],
};

const VIA_LABELS: Record<string, [string, string]> = {
  site: ['サイトのボタン', 'Site button'],
  link: ['限定リンク', 'Testers’ link'],
};

interface BetaPanelProps {
  token: string;
  days: number | 'all';
  stats: BetaStats;
  onReload: () => Promise<void>;
}

/** Everything about the beta: what is public, how many people saw and downloaded it, and what they wrote. */
export function BetaPanel({ token, days, stats, onReload }: BetaPanelProps) {
  const { tx } = useI18n();
  const range = days === 'all' ? tx('全期間', 'All time') : tx(`直近${days}日`, `Last ${days} days`);
  const via = (key: string) => stats.via.find((v) => v.k === key) ?? { n: 0, visitors: 0 };
  const site = via('site');
  const seenToDownload = Math.min(100, Math.round((site.visitors / Math.max(1, stats.viewers)) * 100));
  const open = stats.feedback.filter((f) => f.status === 'new').length;
  const cards: [string, number, string][] = [
    [tx('案内を見た人', 'Saw the section'), stats.viewers, tx('ガイドのページで、β版の案内まで来た人', 'Visitors who reached the beta section of the guide')],
    [
      tx('サイトからダウンロードした人', 'Downloaded from the site'),
      site.visitors,
      stats.viewers > 0
        ? tx(`${site.n}回・見た人の${seenToDownload}%`, `${site.n} clicks, ${seenToDownload}% of those who saw it`)
        : tx(`${site.n}回`, `${site.n} clicks`),
    ],
    [tx('限定リンクを開いた人', 'Opened the testers’ link'), via('link').visitors, tx(`${via('link').n}回`, `${via('link').n} opens`)],
    [tx('未対応の感想・不具合', 'Open feedback'), open, tx(`全部で${stats.feedback.length}件（期間に関係なし）`, `${stats.feedback.length} in total, any date`)],
  ];

  return (
    <div id="admin-beta" className="space-y-5">
      <p className="text-sm text-slate-300">
        {stats.published
          ? tx(`サイトで公開中：v${stats.published.version}（${stats.published.released || '日付なし'}）`, `Public on the site: v${stats.published.version} (${stats.published.released || 'no date'})`)
          : tx('β版の配布は、デスクトップ版 (.exe) にまとめました。今のダウンロード数は「デスクトップDL」タブにあります', 'The beta is now the desktop .exe. Its downloads are in the Desktop DL tab')}
        <span className="text-slate-400"> · {range}</span>
      </p>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(([label, n, note]) => (
          <div key={label} className="bg-dl-panel border border-dl-border rounded-xl p-4">
            <dt className="text-xs text-slate-300">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums text-dl-spirit">{n.toLocaleString()}</dd>
            <dd className="text-[11px] text-slate-400">{note}</dd>
          </div>
        ))}
      </dl>
      <FeedbackList token={token} feedback={stats.feedback} onReload={onReload} />
      <BetaDownloadsPanel token={token} days={days} stats={stats} onReload={onReload} />
    </div>
  );
}

function FeedbackList({ token, feedback, onReload }: { token: string; feedback: BetaFeedback[]; onReload: () => Promise<void> }) {
  const { tx } = useI18n();
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = feedback.filter((f) => showDone || f.status === 'new');

  const change = async (id: number, status: 'new' | 'done' | null) => {
    if (status === null && !window.confirm(tx('この投稿を削除しますか？元に戻せません。', 'Delete this message? This cannot be undone.'))) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/admin/beta-feedback/${id}`, {
        method: status ? 'PATCH' : 'DELETE',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: status ? JSON.stringify({ status }) : undefined,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await onReload();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="admin-beta-feedback" className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{tx('届いた感想・不具合', 'Feedback received')}</h2>
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
          {tx('対応済みも表示', 'Show handled ones')}
        </label>
      </div>
      {failed && <p role="alert" className="text-xs text-dl-danger">{tx('変更できませんでした', 'Could not save the change')}</p>}
      {shown.length === 0 ? (
        <p className="text-xs text-slate-400">{tx('未対応のものはありません', 'Nothing to show')}</p>
      ) : (
        <ul>
          {shown.map((f) => (
            <li key={f.id} className={`py-3 border-t border-dl-border/60 space-y-1.5 ${f.status === 'done' ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span className={`font-semibold ${f.kind === 'bug' ? 'text-dl-danger' : 'text-dl-amberLight'}`}>
                  {KIND_LABELS[f.kind] ? tx(...KIND_LABELS[f.kind]) : f.kind}
                </span>
                {f.version && <span>v{f.version.replace(/^v/i, '')}</span>}
                <span className="tabular-nums">{formatRequestTime(f.ts)}</span>
                <span>{f.lang === 'en' ? tx('英語', 'English') : tx('日本語', 'Japanese')}</span>
              </div>
              <p className="text-sm text-slate-100 whitespace-pre-wrap break-words">{f.message}</p>
              {f.contact && <p className="text-xs text-slate-300 break-words">{tx('連絡先：', 'Contact: ')}{f.contact}</p>}
              <div className="flex gap-2 text-xs">
                <button type="button" disabled={busy} onClick={() => void change(f.id, f.status === 'new' ? 'done' : 'new')} className="px-2.5 py-1 rounded border border-dl-border cursor-pointer disabled:opacity-50">
                  {f.status === 'new' ? tx('対応済みにする', 'Mark as handled') : tx('未対応に戻す', 'Reopen')}
                </button>
                <button type="button" disabled={busy} onClick={() => void change(f.id, null)} className="px-2.5 py-1 rounded border border-dl-border text-dl-danger cursor-pointer disabled:opacity-50">
                  {tx('削除', 'Delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The link handed to testers, and downloads in detail. */
function BetaDownloadsPanel({ token, days, stats, onReload }: BetaPanelProps) {
  const { tx, isEn } = useI18n();
  const [url, setUrl] = useState(stats.url);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const headers = { authorization: `Bearer ${token}` };

  useEffect(() => { setUrl(stats.url); }, [stats.url]);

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
      await onReload();
    } catch {
      setMessage(tx('保存できませんでした', 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const link = stats.code && stats.url ? `https://dlaz.win/beta/${stats.code}` : '';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage(tx('コピーしました', 'Copied'));
    } catch {
      setMessage(tx('コピーできませんでした。リンクを長押しして選んでください', 'Could not copy. Select the link by hand'));
    }
  };

  const empty = tx('まだ記録がありません', 'Nothing recorded yet');
  const maxDaily = Math.max(1, ...stats.daily.map((d) => d.n));
  const kpis: [string, number][] = [
        [days === 'all' ? tx('全期間', 'All time') : tx(`直近${days}日`, `Last ${days}d`), stats.period],
        [tx('本日', 'Today'), stats.today],
        [tx('直近7日', 'Last 7d'), stats.last7d],
        [tx('累計', 'Total'), stats.allTime],
      ];

  return (
    <section id="admin-beta-downloads" className="bg-dl-panel border border-dl-spirit/40 rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{tx('β版のダウンロード', 'Beta downloads')}</h2>
        <span role="status" className="text-xs text-dl-amberLight">{message}</span>
      </div>

      <form className="space-y-1.5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label htmlFor="beta-url" className="block text-xs text-slate-300">
          {tx('限定リンクの行き先（β版の置き場所）', 'Where the testers’ link leads')}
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
          <button type="submit" disabled={saving} className="px-3 py-2 rounded bg-dl-amber text-black text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap">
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
      ) : (
        <p className="text-xs text-slate-400">
          {tx('置き場所を保存すると、回数を数えられるリンクができます。', 'Save where the beta is to get a link that counts downloads.')}
        </p>
      )}

      <dl className="grid grid-cols-4 gap-2">
        {kpis.map(([label, n]) => (
          <div key={label}>
            <dt className="text-[11px] text-slate-400">{label}</dt>
            <dd className="text-xl font-bold tabular-nums text-dl-spirit">{n.toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      {stats.period > 0 && (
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
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <h3 className="text-xs font-semibold mb-2">{tx('入口', 'Entry')}</h3>
              <Bars rows={stats.via} empty={empty} tone="bg-dl-spirit" formatKey={(k) => (VIA_LABELS[k] ? tx(...VIA_LABELS[k]) : k)} />
            </div>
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
                  <span>{VIA_LABELS[r.via] ? tx(...VIA_LABELS[r.via]) : r.via}</span>
                  {r.ref && <span className="text-slate-400">{r.ref}</span>}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}

      <p className="text-[11px] text-slate-400">
        {tx(
          'サイトのボタンと限定リンクが押された回数です。最後まで保存したか、アプリを使ったかまでは分かりません。人数は日ごとの匿名の数で、同じ人が別の日に来ると別に数えます。',
          'Counts clicks on the site button and opens of the testers’ link. Whether the file was saved or the app was used is unknown. Visitors are anonymous daily counts, so the same person on another day counts again.'
        )}
      </p>
    </section>
  );
}
