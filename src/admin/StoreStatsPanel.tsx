import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import type { MsStoreStats } from '../../worker/msStore';
import { Bars, formatCountryLabel, formatRequestTime } from './AdminDashboard';

const PARTNER_CENTER_URL = 'https://partner.microsoft.com/dashboard/insights/overview';

/** Counts from Microsoft itself. `clicks` is how often the site's own Store button was pressed in the same period. */
export function StoreStatsPanel({ token, days, clicks }: { token: string; days: number | 'all'; clicks: number }) {
  const { tx, isEn } = useI18n();
  const [stats, setStats] = useState<MsStoreStats | null>(null);
  const [failed, setFailed] = useState('');
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (refresh: boolean) => {
    const request = ++latest.current;
    setLoading(true); setFailed('');
    try {
      const res = await fetch(`/api/admin/store-stats?days=${days}${refresh ? '&refresh=1' : ''}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next: MsStoreStats = await res.json();
      if (request === latest.current) setStats(next);
    } catch (err) {
      if (request === latest.current) { setStats(null); setFailed(err instanceof Error ? err.message : String(err)); }
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [token, days]);

  useEffect(() => { void load(false); }, [load]);

  const empty = tx('この期間のデータはまだありません', 'No data in this period yet');
  const error = failed || stats?.error;
  const { acquisitions, installs } = stats ?? {};
  const daily = installs && !installs.error ? installs.daily : acquisitions?.daily ?? [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.n));
  const cards = [
    { id: 'installs', label: tx('インストール数', 'Installs'), metric: installs },
    { id: 'acquisitions', label: tx('入手数', 'Acquisitions'), metric: acquisitions },
  ];

  return (
    <section id="admin-store-stats" className="bg-dl-panel border border-dl-border rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{tx('Microsoft Store 版（Microsoft公式の集計）', 'Microsoft Store version (reported by Microsoft)')}</h2>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          {stats?.fetchedAt && <span className="tabular-nums">{tx('取得', 'Fetched')} {formatRequestTime(Date.parse(stats.fetchedAt))}</span>}
          {stats?.configured && (
            <button type="button" disabled={loading} onClick={() => void load(true)} className="px-2 py-1 rounded border border-dl-border text-slate-200 cursor-pointer disabled:opacity-50">
              {loading ? tx('取得中…', 'Loading…') : tx('最新にする', 'Refresh')}
            </button>
          )}
          <a href={PARTNER_CENTER_URL} target="_blank" rel="noopener noreferrer" className="text-dl-amberLight hover:underline">Partner Center</a>
        </div>
      </div>

      {error && (
        <p className="text-xs text-dl-amberLight">⚠ {tx('Microsoftから取得できませんでした: ', 'Could not read from Microsoft: ')}{error}</p>
      )}
      {!stats && !error && <p className="text-xs text-slate-500">{tx('取得中…', 'Loading…')}</p>}
      {stats && !stats.configured && (
        <p className="text-xs text-slate-300 leading-relaxed">
          {tx(
            `まだ Microsoft とつながっていません。接続用の鍵を登録すると、ここに実際の数が出ます。この期間にサイトの「Microsoft Storeから入手」が押された回数は ${clicks.toLocaleString()} 回です。`,
            `Not connected to Microsoft yet. The real numbers appear here once the access key is registered. The site's Store button was pressed ${clicks.toLocaleString()} times in this period.`
          )}
        </p>
      )}

      {stats?.configured && (acquisitions || installs) && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {cards.map(({ id, label, metric }) => metric && (
              <div key={id} className="rounded-lg bg-dl-card/70 border border-dl-border p-3 space-y-1">
                <div className="text-[11px] text-slate-400">{label}{days === 'all' ? tx('（累計）', ' (all time)') : tx(`（${days}日間）`, ` (${days}d)`)}</div>
                {metric.error
                  ? <div className="text-xs text-dl-amberLight">⚠ {metric.error}</div>
                  : <>
                      <div className="text-2xl font-bold text-dl-amber tabular-nums">{metric.period.toLocaleString()}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">{tx(`公開からの累計 ${metric.allTime.toLocaleString()}`, `${metric.allTime.toLocaleString()} since launch`)}</div>
                    </>}
              </div>
            ))}
            <div className="rounded-lg bg-dl-card/70 border border-dl-border p-3 space-y-1">
              <div className="text-[11px] text-slate-400">{tx('サイトのStoreボタンが押された回数', "Presses of the site's Store button")}</div>
              <div className="text-2xl font-bold text-slate-200 tabular-nums">{clicks.toLocaleString()}</div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-300 mb-2">
              {installs && !installs.error ? tx('日別のインストール数', 'Installs per day') : tx('日別の入手数', 'Acquisitions per day')}
            </h3>
            {daily.length === 0 ? <p className="text-xs text-slate-500">{empty}</p> : (
              <div className="flex items-stretch gap-1 h-28 overflow-x-auto">
                {daily.map((d) => (
                  <div key={d.day} title={`${d.day}: ${d.n}`} className="flex-1 min-w-8 h-full flex flex-col items-center gap-1">
                    <div className="flex-1 w-full flex flex-col justify-end items-center min-h-0">
                      <span className="text-[10px] tabular-nums text-dl-amberLight">{d.n}</span>
                      <div className="w-full max-w-14 rounded-t bg-dl-amber" style={{ height: `${Math.max(4, Math.round((d.n / maxDaily) * 100))}%` }} />
                    </div>
                    <span className="text-[10px] tabular-nums text-slate-400 shrink-0">{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-300 mb-2">{tx('国別', 'By country')}</h3>
              <Bars rows={(installs && !installs.error ? installs : acquisitions)?.countries ?? []} empty={empty} showShare formatKey={(k) => formatCountryLabel(k, isEn)} />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-300 mb-2">{tx('バージョン別のインストール数', 'Installs by version')}</h3>
              <Bars rows={installs?.versions ?? []} empty={empty} showShare />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {tx(
              '「入手」はStoreで入手した回数、「インストール」はPCに入った回数です。Microsoft側の集計を待つため、直近の分は遅れて増えることがあります。上の「累計DL数」には含まれません。',
              'An acquisition is getting the app in the Store; an install is the app landing on a PC. Recent days can rise later, once Microsoft has counted them. Not included in the GitHub total above.'
            )}
          </p>
        </>
      )}
    </section>
  );
}
