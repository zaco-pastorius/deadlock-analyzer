// Usage by hour of day and by weekday, in the time zone of whoever opens the dashboard.

const DAY_MS = 86400000;

export interface UsageHours {
  /** Whole local days that the counts cover (today is left out because it is not over). */
  days: number;
  /** Visitors active in each hour, 0 to 23, summed over the days. */
  hours: number[];
  /** Average visitors per day, Sunday first; null when no such weekday is covered. */
  weekdays: (number | null)[];
}

/** Minutes ahead of UTC, such as 540 for Japan. Falls back to Japan time. */
export function parseTzOffset(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && raw !== '' && Number.isInteger(n) && Math.abs(n) <= 840 ? n : 540;
}

/** The last `days` whole local days before today, as local day numbers and the matching timestamps. */
export function wholeDayRange(now: number, days: number, tzMinutes: number) {
  const shift = tzMinutes * 60000;
  const today = Math.floor((now + shift) / DAY_MS);
  return { firstDay: today - days, endDay: today, from: (today - days) * DAY_MS - shift, to: today * DAY_MS - shift };
}

/** `dayRows` and `hourRows` come from the database; `dataStartDay` is the local day on which recording began. */
export function summarizeUsageHours(
  range: { firstDay: number; endDay: number },
  dataStartDay: number | null,
  hourRows: { hour: number; visitors: number }[],
  dayRows: { d: number; visitors: number }[]
): UsageHours {
  const hours = new Array<number>(24).fill(0);
  for (const r of hourRows) hours[r.hour] += r.visitors;
  const first = dataStartDay === null ? range.endDay : Math.max(range.firstDay, dataStartDay);
  const visitorsByDay = new Map(dayRows.map((r) => [r.d, r.visitors]));
  const sum = new Array<number>(7).fill(0);
  const count = new Array<number>(7).fill(0);
  for (let d = first; d < range.endDay; d++) {
    const weekday = (d + 4) % 7; // 1970-01-01 was a Thursday
    sum[weekday] += visitorsByDay.get(d) ?? 0;
    count[weekday] += 1;
  }
  return {
    days: Math.max(0, range.endDay - first),
    hours,
    weekdays: sum.map((s, i) => (count[i] ? Math.round((s / count[i]) * 10) / 10 : null)),
  };
}
