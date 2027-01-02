import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTzOffset, summarizeUsageHours, wholeDayRange } from './usageHours';

test('parseTzOffset accepts real offsets and falls back to Japan time', () => {
  assert.equal(parseTzOffset('0'), 0);
  assert.equal(parseTzOffset('-300'), -300);
  for (const bad of [null, '', 'x', '1.5', '9999']) assert.equal(parseTzOffset(bad), 540);
});

test('wholeDayRange ends at local midnight today', () => {
  const r = wholeDayRange(Date.parse('2027-01-02T20:30:00+09:00'), 7, 540);
  assert.equal(new Date(r.to).toISOString(), '2027-01-01T15:00:00.000Z');
  assert.equal(new Date(r.from).toISOString(), '2026-12-25T15:00:00.000Z');
});

test('weekday averages divide only by the days on which data was recorded', () => {
  const range = wholeDayRange(Date.parse('2027-01-02T12:00:00+09:00'), 14, 540); // Sat; covers Dec 19 to Jan 1
  const day = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86400000;
  const u = summarizeUsageHours(range, day('2026-12-25'), [{ hour: 21, visitors: 5 }], [
    { d: day('2026-12-25'), visitors: 4 },
    { d: day('2027-01-01'), visitors: 7 },
  ]);
  assert.equal(u.days, 8);
  assert.equal(u.hours[21], 5);
  assert.equal(u.weekdays[5], 5.5, 'two Fridays');
  assert.equal(u.weekdays[6], 0, 'one Saturday without visits');
  const empty = summarizeUsageHours(range, null, [], []);
  assert.deepEqual([empty.days, empty.weekdays[0]], [0, null]);
});
