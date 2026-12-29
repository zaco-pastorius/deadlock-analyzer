/**
 * Shows how often each coaching rule of src/utils/matchCoaching.ts fires on real matches.
 * Use it after changing a threshold or after a big patch, to see that no rule dominates.
 *
 *   npx tsx scripts/check-match-coaching.ts <folder with match metadata as <matchId>.json> [samples]
 *
 * The files are the answers of https://api.deadlock-api.com/v1/matches/<matchId>/metadata
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUILTIN_HERO_ID_MAP } from '../src/data/heroes';
import type { ItemDictionaryEntry, MatchRecord } from '../src/types/deadlock';
import { fetchSingleMatchFromApi, syncItemDictionaryFromApi } from '../src/utils/deadlockApi';
import { COACHING_RULE_IDS, computeMatchCoaching } from '../src/utils/matchCoaching';

const [dir, samples = '0'] = process.argv.slice(2);
if (!dir) throw new Error('Pass the folder that holds the match metadata');

const cache = join(dir, 'items.cache');
const items: Record<string, ItemDictionaryEntry> = existsSync(cache)
  ? JSON.parse(readFileSync(cache, 'utf8'))
  : (await syncItemDictionaryFromApi({})).map;
writeFileSync(cache, JSON.stringify(items));

// Metadata comes from the folder; player names are not needed
globalThis.fetch = (async (url: string | URL | Request) => {
  const id = /\/matches\/(\d+)\/metadata/.exec(String(url))?.[1];
  const file = id && join(dir, `${id}.json`);
  return file && existsSync(file) ? new Response(readFileSync(file)) : new Response('[]');
}) as typeof fetch;

const count = new Map<string, number>();
const add = (key: string) => count.set(key, (count.get(key) ?? 0) + 1);
const plans = new Set<string>();
let players = 0;
let none = 0;
let noFocus = 0;
let shown = 0;
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
for (const file of files) {
  let roster: MatchRecord[];
  try {
    roster = (await fetchSingleMatchFromApi({ matchId: file.slice(0, -5), heroMap: BUILTIN_HERO_ID_MAP, itemMap: items, orderIndex: 1 })).allPlayerRecords;
  } catch (err) {
    console.warn(file, (err as Error).message);
    continue;
  }
  for (const [i, me] of roster.entries()) {
    const res = computeMatchCoaching(me, roster, 'ja');
    const en = computeMatchCoaching(me, roster, 'en');
    if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(JSON.stringify(en))) throw new Error(`Japanese in English text: ${file}`);
    if (/undefined|NaN|Infinity/.test(JSON.stringify([res, en]))) throw new Error(`Broken text: ${file} ${me.hero}`);
    if (!res) {
      none++;
      continue;
    }
    players++;
    shown += res.play.length + res.team.length;
    if (!res.focus) noFocus++;
    add(`story ${res.story.id}`);
    if (res.focus) add(`focus ${res.focus.id}`);
    for (const x of res.play) add(`play ${x.id}`);
    for (const x of res.team) add(`team ${x.id}`);
    for (const p of res.plan) plans.add(p.text);
    if (files.indexOf(file) < Number(samples) && i === files.indexOf(file) % 12) {
      console.log(JSON.stringify({ match: file, hero: me.hero, result: me.result, kda: [me.kills, me.deaths, me.assists], ja: res, en }, null, 1));
    }
  }
}
for (const area of ['play', 'team'] as const) {
  for (const id of COACHING_RULE_IDS[area]) if (!count.has(`${area} ${id}`)) count.set(`${area} ${id}`, 0);
}
console.log(`${players} players, ${none} without coaching, ${noFocus} without a focus, ${(shown / players).toFixed(1)} insights each, ${plans.size} different plan steps`);
for (const [key, n] of [...count].sort((a, b) => a[0].split(' ')[0].localeCompare(b[0].split(' ')[0]) || b[1] - a[1])) {
  console.log(`${((100 * n) / players).toFixed(1).padStart(5)}%  ${key}`);
}
