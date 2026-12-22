import { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n';

interface Stats {
  days: number;
  since: string;
  daily: { day: string; views: number; visitors: number }[];
  events: { event: string; n: number; visitors: number }[];
  langs: { k: string; n: number }[];
  devices: { k: string; n: number }[];
  refs: { k: string; n: number }[];
  countries: { k: string; n: number }[];
}

const TOKEN_KEY = 'dl-admin-token';
const EVENT_LABELS: Record<string, [string, string]> = {
  pageview: ['ページ表示', 'Page views'],
  load_sample: ['サンプル読込', 'Sample loaded'],
  api_fetch: ['API取得', 'API fetch'],
  manual_submit: ['手入力登録', 'Manual entry'],
  share_card: ['診断カード', 'Share card'],
  backup_export: ['バックアップ出力', 'Backup export'],
  backup_import: ['バックアップ復元', 'Backup import'],
  copy_prompt: ['AIプロンプトコピー', 'Prompt copied'],
  view_meta: ['メタ画面', 'Meta view'],
  view_items: ['アイテム図鑑', 'Items view'],
  view_macro: ['マクロ解説', 'Macro guide'],
  view_guide: ['使い方ガイド', 'Usage guide'],
  lang_switch: ['言語切替', 'Language switch'],
};

function Bars({ rows, empty }: { rows: { k: string; n: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-xs text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.k || '-'} className="text-xs">
          <div className="flex justify-between text-slate-300"><span>{r.k || '(direct / unknown)'}</span><span className="tabular-nums">{r.n}</span></div>
          <div className="h-1.5 rounded bg-dl-border"><div className="h-full rounded bg-dl-amber" style={{ width: `${(r.n / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export default function AdminDashboard() {
  const { tx, isEn, setLang } = useI18n();
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) ?? '');
  const [input, setInput] = useState('');
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Admin';
    let m = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m); }
    m.content = 'noindex,nofollow';
  }, []);

  const load = useCallback(async (t: string, d: number) => {
    setLoading(true); setError('');
    try {
      const res = await fetch(`/api/admin/stats?days=${d}`, { headers: { authorization: `Bearer ${t}` } });
      if (res.status === 401) throw new Error(tx('トークンが正しくありません', 'Invalid token'));
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      setStats(await res.json());
      sessionStorage.setItem(TOKEN_KEY, t);
    } catch (e) {
      setStats(null);
      setError(e instanceof Error ? e.message : String(e));
      if (e instanceof Error && e.message === tx('トークンが正しくありません', 'Invalid token')) { sessionStorage.removeItem(TOKEN_KEY); setToken(''); }
    } finally { setLoading(false); }
  }, [tx]);

  useEffect(() => { if (token) void load(token, days); }, [token, days, load]);

  const totals = useMemo(() => {
    if (!stats) return { views: 0, visitors: 0, avg: 0 };
    const views = stats.daily.reduce((a, d) => a + d.views, 0);
    const visitors = stats.daily.reduce((a, d) => a + d.visitors, 0);
    return { views, visitors, avg: stats.daily.length ? Math.round(views / stats.daily.length) : 0 };
  }, [stats]);
  const maxDaily = Math.max(1, ...(stats?.daily.map((d) => d.views) ?? [1]));
  const empty = tx('データなし', 'No data');

  return (
    <div className="min-h-screen bg-dl-bg text-slate-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="admin-title" className="text-xl font-bold text-dl-amber">{tx('管理ダッシュボード', 'Admin Dashboard')}</h1>
          <div className="flex items-center gap-2 text-xs">
            <button type="button" onClick={() => setLang(isEn ? 'ja' : 'en')} className="px-2 py-1 rounded border border-dl-border cursor-pointer">{isEn ? '日本語' : 'English'}</button>
            <a href="/" className="px-2 py-1 rounded border border-dl-border">{tx('サイトへ戻る', 'Back to site')}</a>
          </div>
        </header>

        {!token ? (
          <form
            id="admin-login"
            className="bg-dl-panel border border-dl-border rounded-xl p-5 space-y-3 max-w-md"
            onSubmit={(e) => { e.preventDefault(); if (input.trim()) setToken(input.trim()); }}
          >
            <label htmlFor="admin-token-input" className="text-sm text-slate-300">{tx('管理者トークン', 'Admin token')}</label>
            <input id="admin-token-input" type="password" autoComplete="off" value={input} onChange={(e) => setInput(e.target.value)} className="w-full bg-dl-card border border-dl-border rounded px-3 py-2 text-sm" />
            <button id="admin-login-btn" type="submit" className="px-4 py-2 rounded bg-dl-amber text-black text-sm font-semibold cursor-pointer">{tx('ログイン', 'Sign in')}</button>
            {error && <p id="admin-error" className="text-xs text-dl-danger">{error}</p>}
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {[7, 14, 30, 90].map((d) => (
                <button key={d} type="button" onClick={() => setDays(d)} className={`px-3 py-1 rounded border cursor-pointer ${days === d ? 'bg-dl-amber text-black border-dl-amber' : 'border-dl-border'}`}>{tx(`${d}日`, `${d}d`)}</button>
              ))}
              <button type="button" onClick={() => void load(token, days)} className="px-3 py-1 rounded border border-dl-border cursor-pointer">{loading ? '…' : tx('更新', 'Refresh')}</button>
              <button type="button" onClick={() => { sessionStorage.removeItem(TOKEN_KEY); setToken(''); setStats(null); }} className="px-3 py-1 rounded border border-dl-border cursor-pointer ml-auto">{tx('ログアウト', 'Sign out')}</button>
            </div>
            {error && <p id="admin-error" className="text-sm text-dl-danger">{error}</p>}
            {stats && (
              <div id="admin-stats" className="space-y-5">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    [tx('総PV', 'Total views'), totals.views],
                    [tx('延べ訪問者(日次匿名)', 'Visitor-days (anon.)'), totals.visitors],
                    [tx('1日平均PV', 'Avg views / day'), totals.avg],
                  ].map(([l, v]) => (
                    <div key={String(l)} className="bg-dl-panel border border-dl-border rounded-xl p-4">
                      <div className="text-[11px] text-slate-400">{l}</div>
                      <div className="text-2xl font-bold text-dl-amber tabular-nums">{v}</div>
                    </div>
                  ))}
                </div>
                <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                  <h2 className="text-sm font-semibold mb-3">{tx('日別PV / 訪問者', 'Daily views / visitors')}</h2>
                  {stats.daily.length === 0 ? <p className="text-xs text-slate-500">{empty}</p> : (
                    <div className="flex items-stretch gap-2 h-36 pt-2">
                      {stats.daily.map((d) => (
                        <div key={d.day} className="flex-1 h-full flex flex-col items-center gap-1 min-w-0" title={`${d.day}: ${d.views} PV / ${d.visitors} visitors`}>
                          <div className="flex-1 w-full flex flex-col justify-end items-center min-h-0">
                            <span className="text-[10px] font-mono tabular-nums text-dl-amberLight mb-0.5">{d.views}</span>
                            <div
                              className="w-full max-w-14 rounded-t bg-dl-amber/85 transition-all"
                              style={{ height: `${Math.max(4, Math.round((d.views / maxDaily) * 100))}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">{d.day.slice(5)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <div className="grid md:grid-cols-2 gap-4">
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4">
                    <h2 className="text-sm font-semibold mb-3">{tx('機能の利用状況', 'Feature usage')}</h2>
                    <table className="w-full text-xs">
                      <thead><tr className="text-slate-400 text-left"><th className="pb-1">{tx('イベント', 'Event')}</th><th className="text-right">{tx('回数', 'Count')}</th><th className="text-right">{tx('人数', 'Visitors')}</th></tr></thead>
                      <tbody>
                        {stats.events.map((e) => (
                          <tr key={e.event} className="border-t border-dl-border"><td className="py-1">{EVENT_LABELS[e.event] ? tx(...EVENT_LABELS[e.event]) : e.event}</td><td className="text-right tabular-nums">{e.n}</td><td className="text-right tabular-nums">{e.visitors}</td></tr>
                        ))}
                      </tbody>
                    </table>
                    {stats.events.length === 0 && <p className="text-xs text-slate-500">{empty}</p>}
                  </section>
                  <div className="space-y-4">
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('言語', 'Language')}</h2><Bars rows={stats.langs} empty={empty} /></section>
                    <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('端末', 'Devices')}</h2><Bars rows={stats.devices} empty={empty} /></section>
                  </div>
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('流入元', 'Referrers')}</h2><Bars rows={stats.refs} empty={empty} /></section>
                  <section className="bg-dl-panel border border-dl-border rounded-xl p-4"><h2 className="text-sm font-semibold mb-3">{tx('国', 'Countries')}</h2><Bars rows={stats.countries} empty={empty} /></section>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
