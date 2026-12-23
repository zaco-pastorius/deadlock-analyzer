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

type RequestCategory = 'title' | 'medal' | 'spicy';
type RequestStatus = 'new' | 'adopted' | 'archived';

interface AwardRequestItem {
  id: number;
  ts: number;
  category: RequestCategory;
  title: string;
  description: string;
  condition_idea: string;
  submitter: string;
  lang: 'ja' | 'en';
  status: RequestStatus;
}

interface AwardRequestCounts {
  total: number;
  new: number;
  adopted: number;
  archived: number;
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
  award_request: ['称号・勲章応募', 'Badge request'],
  lang_switch: ['言語切替', 'Language switch'],
};

const CATEGORY_META: Record<RequestCategory, { ja: string; en: string; cls: string }> = {
  title: {
    ja: '称号',
    en: 'Title',
    cls: 'bg-dl-amber/15 border-dl-amber/45 text-dl-amberLight',
  },
  medal: {
    ja: '勲章',
    en: 'Medal',
    cls: 'bg-dl-spirit/15 border-dl-spirit/45 text-dl-spirit',
  },
  spicy: {
    ja: 'ネタ枠',
    en: 'Playful',
    cls: 'bg-dl-danger/15 border-dl-danger/45 text-rose-200',
  },
};

const STATUS_META: Record<RequestStatus, { ja: string; en: string; cls: string }> = {
  new: {
    ja: '未確認',
    en: 'New',
    cls: 'bg-dl-amber/20 border-dl-amber/60 text-dl-amberLight',
  },
  adopted: {
    ja: '採用済み',
    en: 'Adopted',
    cls: 'bg-dl-vitality/15 border-dl-vitality/50 text-dl-vitality',
  },
  archived: {
    ja: '見送り',
    en: 'Archived',
    cls: 'bg-dl-card border-dl-border text-slate-400',
  },
};

function formatRequestTime(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
  const [adminTab, setAdminTab] = useState<'analytics' | 'requests'>('analytics');
  const [stats, setStats] = useState<Stats | null>(null);
  const [requests, setRequests] = useState<AwardRequestItem[]>([]);
  const [requestCounts, setRequestCounts] = useState<AwardRequestCounts>({
    total: 0,
    new: 0,
    adopted: 0,
    archived: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'all' | RequestStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RequestCategory>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Admin';
    let m = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.appendChild(m); }
    m.content = 'noindex,nofollow';
  }, []);

  const recomputeCounts = (list: AwardRequestItem[]): AwardRequestCounts => {
    const c = { total: list.length, new: 0, adopted: 0, archived: 0 };
    for (const item of list) {
      if (item.status === 'new') c.new += 1;
      else if (item.status === 'adopted') c.adopted += 1;
      else if (item.status === 'archived') c.archived += 1;
    }
    return c;
  };

  const load = useCallback(async (t: string, d: number) => {
    setLoading(true); setError('');
    try {
      const headers = { authorization: `Bearer ${t}` };
      const [statsRes, reqRes] = await Promise.all([
        fetch(`/api/admin/stats?days=${d}`, { headers }),
        fetch('/api/admin/award-requests?status=all', { headers }),
      ]);
      if (statsRes.status === 401 || reqRes.status === 401) {
        throw new Error(tx('トークンが正しくありません', 'Invalid token'));
      }
      if (!statsRes.ok) {
        const j = await statsRes.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${statsRes.status}`);
      }
      const nextStats = await statsRes.json();
      setStats(nextStats);
      if (reqRes.ok) {
        const rq = await reqRes.json();
        const items: AwardRequestItem[] = Array.isArray(rq.requests) ? rq.requests : [];
        setRequests(items);
        setRequestCounts(rq.counts ?? recomputeCounts(items));
      }
      sessionStorage.setItem(TOKEN_KEY, t);
    } catch (e) {
      setStats(null);
      setRequests([]);
      setError(e instanceof Error ? e.message : String(e));
      if (e instanceof Error && e.message === tx('トークンが正しくありません', 'Invalid token')) { sessionStorage.removeItem(TOKEN_KEY); setToken(''); }
    } finally { setLoading(false); }
  }, [tx]);

  useEffect(() => { if (token) void load(token, days); }, [token, days, load]);

  const handleUpdateStatus = async (id: number, status: RequestStatus) => {
    if (!token) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/award-requests/${id}`, {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      setRequests((prev) => {
        const next = prev.map((it) => (it.id === id ? { ...it, status } : it));
        setRequestCounts(recomputeCounts(next));
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRequest = async (id: number) => {
    if (!token) return;
    const ok = window.confirm(tx('このリクエストを削除しますか？', 'Delete this request?'));
    if (!ok) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/award-requests/${id}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      setRequests((prev) => {
        const next = prev.filter((it) => it.id !== id);
        setRequestCounts(recomputeCounts(next));
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyRequest = async (item: AwardRequestItem) => {
    const catLabel = CATEGORY_META[item.category]?.ja ?? item.category;
    const lines = [
      `[${catLabel}] ${item.title}`,
      `条件: ${item.condition_idea}`,
      item.description ? `説明文: ${item.description}` : '',
      item.submitter ? `応募者: ${item.submitter}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1600);
    } catch {
      /* ignore clipboard failures */
    }
  };

  const filteredRequests = useMemo(
    () =>
      requests.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        return true;
      }),
    [requests, statusFilter, categoryFilter]
  );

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
            {/* Top-level Admin Tabs & Controls */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-dl-panel border border-dl-border">
                <button
                  id="admin-tab-analytics"
                  type="button"
                  onClick={() => setAdminTab('analytics')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition ${
                    adminTab === 'analytics'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tx('利用状況', 'Analytics')}
                </button>
                <button
                  id="admin-tab-requests"
                  type="button"
                  onClick={() => setAdminTab('requests')}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition inline-flex items-center gap-1.5 ${
                    adminTab === 'requests'
                      ? 'bg-dl-amber text-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{tx('称号・勲章リクエスト', 'Badge Requests')}</span>
                  {requestCounts.new > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                        adminTab === 'requests'
                          ? 'bg-black/20 text-black'
                          : 'bg-dl-danger text-white'
                      }`}
                    >
                      {requestCounts.new}
                    </span>
                  )}
                </button>
              </div>

              {adminTab === 'analytics' &&
                [7, 14, 30, 90].map((d) => (
                  <button key={d} type="button" onClick={() => setDays(d)} className={`px-3 py-1.5 rounded border cursor-pointer ${days === d ? 'bg-dl-amber text-black border-dl-amber font-semibold' : 'border-dl-border'}`}>{tx(`${d}日`, `${d}d`)}</button>
                ))}
              <button type="button" onClick={() => void load(token, days)} className="px-3 py-1.5 rounded border border-dl-border cursor-pointer">{loading ? '…' : tx('更新', 'Refresh')}</button>
              <button type="button" onClick={() => { sessionStorage.removeItem(TOKEN_KEY); setToken(''); setStats(null); setRequests([]); }} className="px-3 py-1.5 rounded border border-dl-border cursor-pointer ml-auto">{tx('ログアウト', 'Sign out')}</button>
            </div>

            {error && <p id="admin-error" className="text-sm text-dl-danger">{error}</p>}

            {adminTab === 'analytics' ? (
              stats && (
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
              )
            ) : (
              <div id="admin-requests" className="space-y-4">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: tx('総応募数', 'Total'), value: requestCounts.total, color: 'text-white' },
                    { label: tx('未確認', 'New'), value: requestCounts.new, color: 'text-dl-amberLight' },
                    { label: tx('採用済み', 'Adopted'), value: requestCounts.adopted, color: 'text-dl-vitality' },
                    { label: tx('見送り', 'Archived'), value: requestCounts.archived, color: 'text-slate-400' },
                  ].map((s) => (
                    <div key={s.label} className="bg-dl-panel border border-dl-border rounded-xl p-3.5">
                      <div className="text-[11px] text-slate-400">{s.label}</div>
                      <div className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</div>
                    </div>
                  ))}
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', tx('すべて', 'All'), requestCounts.total],
                        ['new', tx('未確認', 'New'), requestCounts.new],
                        ['adopted', tx('採用済み', 'Adopted'), requestCounts.adopted],
                        ['archived', tx('見送り', 'Archived'), requestCounts.archived],
                      ] as const
                    ).map(([key, label, n]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`px-2.5 py-1 rounded-lg border cursor-pointer transition ${
                          statusFilter === key
                            ? 'bg-dl-amber text-black border-dl-amber font-bold'
                            : 'bg-dl-panel border-dl-border text-slate-300 hover:border-dl-amber/50'
                        }`}
                      >
                        {label} <span className="font-mono text-[10px] opacity-80">({n})</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', tx('全カテゴリ', 'All types')],
                        ['title', tx('称号', 'Title')],
                        ['medal', tx('勲章', 'Medal')],
                        ['spicy', tx('ネタ枠', 'Playful')],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCategoryFilter(key)}
                        className={`px-2.5 py-1 rounded-lg border cursor-pointer transition ${
                          categoryFilter === key
                            ? 'bg-dl-spirit/20 text-dl-spirit border-dl-spirit font-bold'
                            : 'bg-dl-panel border-dl-border text-slate-300 hover:border-dl-spirit/50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Request Cards */}
                {filteredRequests.length === 0 ? (
                  <div className="bg-dl-panel border border-dl-border rounded-xl p-8 text-center text-xs text-slate-400">
                    {tx('該当するリクエストはまだありません。', 'No badge requests found yet.')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredRequests.map((item) => {
                      const catMeta = CATEGORY_META[item.category] ?? CATEGORY_META.spicy;
                      const stMeta = STATUS_META[item.status] ?? STATUS_META.new;
                      const isBusy = busyId === item.id;
                      return (
                        <article
                          key={item.id}
                          data-admin-request-id={item.id}
                          className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${catMeta.cls}`}>
                                  {isEn ? catMeta.en : catMeta.ja}
                                </span>
                                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${stMeta.cls}`}>
                                  {isEn ? stMeta.en : stMeta.ja}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-dl-card border border-dl-border text-[9.5px] font-mono text-slate-400 uppercase">
                                  {item.lang}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500">
                                  {formatRequestTime(item.ts)}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  · {item.submitter || tx('匿名', 'Anonymous')}
                                </span>
                              </div>
                              <h3 className="text-sm sm:text-base font-bold text-white">
                                {item.title}
                              </h3>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleCopyRequest(item)}
                                className="px-2.5 py-1 rounded border border-dl-border bg-dl-card text-slate-200 hover:border-dl-amber cursor-pointer"
                              >
                                {copiedId === item.id ? tx('コピー済', 'Copied') : tx('コピー', 'Copy')}
                              </button>
                              {item.status !== 'adopted' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item.id, 'adopted')}
                                  className="px-2.5 py-1 rounded border border-dl-vitality/50 bg-dl-vitality/15 text-dl-vitality hover:bg-dl-vitality hover:text-black font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {tx('採用済み', 'Adopt')}
                                </button>
                              )}
                              {item.status !== 'archived' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item.id, 'archived')}
                                  className="px-2.5 py-1 rounded border border-dl-border bg-dl-card text-slate-300 hover:border-slate-400 cursor-pointer disabled:opacity-50"
                                >
                                  {tx('見送り', 'Archive')}
                                </button>
                              )}
                              {item.status !== 'new' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleUpdateStatus(item.id, 'new')}
                                  className="px-2.5 py-1 rounded border border-dl-amber/40 bg-dl-amber/10 text-dl-amberLight hover:bg-dl-amber/20 cursor-pointer disabled:opacity-50"
                                >
                                  {tx('未確認に戻す', 'Reopen')}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteRequest(item.id)}
                                className="px-2.5 py-1 rounded border border-dl-danger/40 bg-dl-danger/10 text-rose-200 hover:bg-dl-danger hover:text-white cursor-pointer disabled:opacity-50"
                              >
                                {tx('削除', 'Delete')}
                              </button>
                            </div>
                          </div>

                          <div className="rounded-lg bg-dl-bg/70 border border-dl-border/70 px-3 py-2 text-xs text-slate-200 leading-relaxed">
                            <span className="text-slate-400 font-semibold mr-1.5">
                              {tx('条件案:', 'Condition:')}
                            </span>
                            {item.condition_idea}
                          </div>

                          {item.description && (
                            <p className="text-xs text-slate-300 leading-relaxed">
                              <span className="text-slate-400 font-semibold mr-1.5">
                                {tx('説明文:', 'Flavor text:')}
                              </span>
                              {item.description}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
