import { useState } from 'react';
import { useI18n } from '../i18n';
import type { UsageHours } from '../utils/usageHours';

interface Column {
  key: string;
  /** Axis text; empty to leave the tick out. */
  tick: string;
  name: string;
  value: number | null;
}

/** One-series columns. The highest one is labelled; the line above shows the value of the column in focus. */
function Columns({ title, columns, valueText }: { title: string; columns: Column[]; valueText: (n: number) => string }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(0, ...columns.map((c) => c.value ?? 0));
  const shown = columns.find((c) => c.key === active) ?? columns.find((c) => max > 0 && c.value === max);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap justify-between gap-x-3 text-xs pb-2">
        <h3 className="font-semibold text-slate-300">{title}</h3>
        <span aria-live="polite" className="tabular-nums text-slate-200">
          {shown && `${shown.name} ${shown.value === null ? '-' : valueText(shown.value)}`}
        </span>
      </div>
      <div className="flex h-32 border-b border-dl-border" onPointerLeave={() => setActive(null)}>
        {columns.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-label={`${c.name} ${c.value === null ? '-' : valueText(c.value)}`}
            onPointerEnter={() => setActive(c.key)}
            onFocus={() => setActive(c.key)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(c.key)}
            className="flex-1 min-w-0 h-full px-px flex justify-center items-end cursor-default"
          >
            <span
              className={`block w-full max-w-6 rounded-t ${shown?.key === c.key ? 'bg-dl-amberLight' : 'bg-dl-amber/80'}`}
              style={{ height: c.value ? `${Math.max(2, (c.value / max) * 100)}%` : 0 }}
            />
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="flex text-[11px] text-slate-400 pt-1">
        {columns.map((c) => (
          <span key={c.key} className="flex-1 min-w-0 flex justify-center whitespace-nowrap">{c.tick}</span>
        ))}
      </div>
    </div>
  );
}

const WEEKDAYS: [string, string][] = [['日', 'Sun'], ['月', 'Mon'], ['火', 'Tue'], ['水', 'Wed'], ['木', 'Thu'], ['金', 'Fri'], ['土', 'Sat']];

export function UsageHoursPanel({ usage, empty }: { usage: UsageHours; empty: string }) {
  const { tx } = useI18n();
  const people = (n: number) => tx(`${n.toLocaleString()}人`, `${n.toLocaleString()} visitors`);
  const hasData = usage.hours.some((n) => n > 0);
  return (
    <section id="admin-usage-hours" className="bg-dl-panel border border-dl-border rounded-xl p-4">
      <h2 className="text-sm font-semibold mb-3">{tx('使われている時間帯', 'When the site is used')}</h2>
      {!hasData ? <p className="text-xs text-slate-500">{empty}</p> : (
        <div className="grid md:grid-cols-[2fr_1fr] gap-6">
          <Columns
            title={tx('時間帯（合計）', 'By hour (total)')}
            valueText={people}
            columns={usage.hours.map((value, h) => ({
              key: String(h),
              tick: h % 3 === 0 ? String(h) : '',
              name: tx(`${h}時台`, `${String(h).padStart(2, '0')}:00`),
              value,
            }))}
          />
          <Columns
            title={tx('曜日（1日平均）', 'By weekday (daily average)')}
            valueText={people}
            columns={[1, 2, 3, 4, 5, 6, 0].map((d) => ({
              key: String(d),
              tick: tx(...WEEKDAYS[d]),
              name: tx(`${WEEKDAYS[d][0]}曜`, WEEKDAYS[d][1]),
              value: usage.weekdays[d],
            }))}
          />
        </div>
      )}
      <p className="text-[11px] text-slate-400 mt-3">
        {tx(
          `今日を除く${usage.days}日分です。時刻は、いま見ている端末の時間です（日本なら日本時間）。海外からのアクセスも含みます。`,
          `Covers ${usage.days} days, without today. Times follow the clock of the device you are using now. Visitors from every country are included.`
        )}
      </p>
    </section>
  );
}
