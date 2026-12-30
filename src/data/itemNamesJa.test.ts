import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { OFFICIAL_ITEM_NAMES_JA } from './itemNamesJa';

const SRC = join(import.meta.dirname, '..');
const JAPANESE = /[ぁ-んァ-ヶ一-龠]/;
const STRING_LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\\n]|\\.)*`/g;

// Names the game no longer uses, or readings that were never official.
const RETIRED_NAMES = [
  'スーペリアスタミナ',
  'スーペリアクールダウン',
  'ディヴァイン・ケブラー',
  'ヒーリングライト',
  'プレイテッドアーマー',
  'ヴァンピリックバースト',
  'スローヘックス',
  'スローイングバレット',
  'エスカレーティングエクスポージャー',
  'ラスティッドバレル',
  'エンチャンターズエンブレム',
  'レストラティブロケット',
  'スピリットサップ',
  'エンデュアリングスピード',
];

const sources = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith('itemNamesJa.ts'))
  .map((file) => ({ file, lines: readFileSync(join(SRC, file), 'utf8').split('\n') }));

const englishName = new RegExp(
  `(?<![A-Za-z])(?:${Object.keys(OFFICIAL_ITEM_NAMES_JA)
    .sort((a, b) => b.length - a.length)
    .join('|')})(?![A-Za-z])`,
  'g'
);

test('Japanese text names items by their official Japanese name', () => {
  const problems: string[] = [];
  for (const { file, lines } of sources) {
    lines.forEach((line, index) => {
      for (const [literal] of line.matchAll(STRING_LITERAL)) {
        if (!JAPANESE.test(literal)) continue;
        const text = literal.replaceAll("\\'", "'");
        for (const match of text.matchAll(englishName)) {
          // "日本語名 (English Name)" is the site's bilingual form; both halves must agree.
          const pairedWith = `${OFFICIAL_ITEM_NAMES_JA[match[0]]} (`;
          const isPair =
            text.slice(0, match.index).endsWith(pairedWith) && text[match.index + match[0].length] === ')';
          if (!isPair) problems.push(`${file}:${index + 1} ${match[0]}`);
        }
        for (const name of RETIRED_NAMES) {
          if (text.includes(name)) problems.push(`${file}:${index + 1} ${name}`);
        }
      }
    });
  }
  assert.deepEqual(problems, []);
});

test('jaName / enName pairs use the official Japanese name', () => {
  const problems: string[] = [];
  let checked = 0;
  for (const { file, lines } of sources) {
    const pairs = lines.join('\n').matchAll(/jaName: '([^']+)',\s*enName: (?:'([^']+)'|"([^"]+)")/g);
    for (const [, ja, single, double] of pairs) {
      const official = OFFICIAL_ITEM_NAMES_JA[single ?? double];
      if (!official) continue;
      checked += 1;
      if (ja !== official) problems.push(`${file} ${single ?? double}: ${ja} -> ${official}`);
    }
  }
  assert.ok(checked > 30, `only ${checked} pairs found`);
  assert.deepEqual(problems, []);
});
