import React, { useEffect, useRef, useState } from 'react';
import { Target } from 'lucide-react';
import {
  COMEBACK_DEATHS,
  COMEBACK_MID_BOSS,
  COMEBACK_MINUTES,
  COMEBACK_ODDS,
  COMEBACK_PLAY_ID,
  COMEBACK_SAMPLE_MATCHES,
  PLAYBOOK_PLAYS,
  PLAYBOOK_SITUATIONS,
  type PlaybookPlay,
  type PlaybookSituationKey,
} from '../data/macroPlaybookData';
import type { LocalizedText } from '../data/objectiveDetailData';
import { useI18n } from '../i18n';

const HASH_PREFIX = '#playbook-';

/** `/macro#playbook-behind` のように、場面を直接開けるリンクにする */
function readSituationFromHash(): PlaybookSituationKey | null {
  if (typeof window === 'undefined' || !window.location.hash.startsWith(HASH_PREFIX)) return null;
  const key = window.location.hash.slice(HASH_PREFIX.length);
  return PLAYBOOK_SITUATIONS.find((s) => s.key === key)?.key ?? null;
}

const PlayCard: React.FC<{ play: PlaybookPlay; children?: React.ReactNode }> = ({ play, children }) => {
  const { isEn, tx } = useI18n();
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  return (
    <article
      id={`play-${play.id}`}
      className={`bg-dl-card border border-dl-border rounded-lg p-4 space-y-3 ${children ? 'lg:col-span-2' : ''}`}
    >
      <div className="space-y-1">
        <h4 className={`font-bold text-white leading-snug ${children ? 'text-base' : 'text-sm'}`}>{t(play.title)}</h4>
        <p className="text-xs text-slate-400 leading-relaxed">{t(play.trigger)}</p>
      </div>
      <div className={children ? 'grid grid-cols-1 lg:grid-cols-2 gap-x-6 gap-y-4' : ''}>
        <div className="space-y-3 text-xs leading-relaxed">
          <ol className="space-y-1.5 list-decimal pl-5 text-slate-200 marker:text-dl-vitality marker:font-bold">
            {play.steps.map((step) => (
              <li key={step.en}>{t(step)}</li>
            ))}
          </ol>
          <p className="text-slate-300">
            <span className="font-bold text-dl-danger">{tx('やりがちな失敗: ', 'Common mistake: ')}</span>
            {t(play.avoid)}
          </p>
          <p className="text-slate-300">
            <span className="font-bold text-dl-amber">{tx('なぜ: ', 'Why: ')}</span>
            {t(play.why)}
          </p>
        </div>
        {children}
      </div>
    </article>
  );
};

const ComebackData: React.FC = () => {
  const { tx } = useI18n();
  const gap = (from: number, to: number) =>
    tx(`${from / 10}〜${to / 10}万`, `${from}–${to}k`);
  return (
    <div className="space-y-3 text-xs leading-relaxed">
      <table className="w-full text-left">
        <caption className="text-left font-bold text-white pb-2">
          {tx('その差から、実際に逆転した割合', 'How often teams really came back')}
        </caption>
        <thead>
          <tr className="text-slate-400 border-b border-dl-border">
            <th scope="col" className="py-1.5 pr-2 font-medium">{tx('ソウル差', 'Soul gap')}</th>
            {COMEBACK_MINUTES.map((minute) => (
              <th key={minute} scope="col" className="py-1.5 px-2 font-medium text-right">
                {tx(`${minute}分`, `${minute}:00`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMEBACK_ODDS.map((row) => (
            <tr key={row.fromK} className="border-b border-dl-border/50 last:border-b-0">
              <th scope="row" className="py-1.5 pr-2 font-medium text-slate-200 whitespace-nowrap">
                {gap(row.fromK, row.toK)}
              </th>
              {row.winRates.map((rate, i) => (
                <td
                  key={COMEBACK_MINUTES[i]}
                  className="py-1.5 px-2 text-right font-mono text-slate-100"
                  style={{ backgroundColor: `rgb(52 211 153 / ${(rate / 36) * 0.3})` }}
                >
                  {rate}%
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-slate-200">
        <span className="font-bold text-dl-amber">{tx('つまり: ', 'In short: ')}</span>
        {tx(
          '3万差をすぐひっくり返すのは難しい。まず1.5万差まで縮めるのを目標にすると、5試合に1試合ほどは勝てる位置に戻る。',
          'Erasing 30k at once is unrealistic. Aim to cut it to 15k first, and you are back to winning roughly one game in five.'
        )}
      </p>
      <ul className="space-y-1.5 list-disc pl-4 text-slate-200 marker:text-dl-vitality">
        <li>
          {tx(
            `25分に約3万差だった試合では、次の5分のチーム合計デスが${COMEBACK_DEATHS.few.maxDeaths}回以下なら勝率${COMEBACK_DEATHS.few.winRate}%、${COMEBACK_DEATHS.many.minDeaths}回以上なら${COMEBACK_DEATHS.many.winRate}%だった。`,
            `In games about 30k behind at 25:00, teams with ${COMEBACK_DEATHS.few.maxDeaths} or fewer total deaths over the next 5 minutes won ${COMEBACK_DEATHS.few.winRate}%. With ${COMEBACK_DEATHS.many.minDeaths} or more, it was ${COMEBACK_DEATHS.many.winRate}%.`
          )}
        </li>
        <li>
          {tx(
            `25分に2万〜3.5万差から逆転したチームの${COMEBACK_MID_BOSS.claimedPercent}%は、そのあとミッドボスを取っている。早く挑むのではなく、敵を倒してから取る。`,
            `Of teams that came back from 20–35k down at 25:00, ${COMEBACK_MID_BOSS.claimedPercent}% took a Mid Boss later on. Take it after winning a fight, not as a gamble.`
          )}
        </li>
      </ul>
      <p className="text-[11px] text-slate-400">
        {tx(
          `2026年12月20日の通常戦を集計（25分の時点で${COMEBACK_SAMPLE_MATCHES[25].toLocaleString('en-US')}試合）。デス数の比較は、30分より長く続いた${COMEBACK_DEATHS.matches.toLocaleString('en-US')}試合。デスやボスだけが勝敗の理由とは限らない。`,
          `Standard matches from December 20, 2026 (${COMEBACK_SAMPLE_MATCHES[25].toLocaleString('en-US')} at 25:00). The death comparison uses ${COMEBACK_DEATHS.matches.toLocaleString('en-US')} games that lasted past 30:00. Deaths and bosses are linked to the result, not proven to cause it.`
        )}
      </p>
    </div>
  );
};

export const MacroPlaybook: React.FC = () => {
  const { isEn, tx } = useI18n();
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  const [situation, setSituation] = useState<PlaybookSituationKey>(() => readSituationFromHash() ?? 'lane');
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const openFromHash = () => {
      const next = readSituationFromHash();
      if (!next) return;
      setSituation(next);
      sectionRef.current?.scrollIntoView({ block: 'start' });
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, []);

  const selectSituation = (next: PlaybookSituationKey) => {
    setSituation(next);
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, '', `${pathname}${search}${HASH_PREFIX}${next}`);
  };

  return (
    <div
      ref={sectionRef}
      id="macro-playbook"
      className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4 scroll-mt-24"
    >
      <div className="space-y-1 pb-3 border-b border-dl-border/80">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-dl-vitality shrink-0" />
          <h3 className="text-sm sm:text-base font-bold text-white">
            {tx('この場面どう動く？（状況別の判断ガイド）', 'What Should I Do Now? (Situation Playbook)')}
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          {tx(
            '今の状況を選ぶと、やることを順番に確認できます。',
            'Pick your situation to see what to do, step by step.'
          )}
        </p>
      </div>

      <div
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2"
        role="tablist"
        aria-label={tx('試合の状況', 'Match situation')}
      >
        {PLAYBOOK_SITUATIONS.map((option) => {
          const active = situation === option.key;
          return (
            <button
              key={option.key}
              id={`macro-situation-${option.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectSituation(option.key)}
              className={`px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                active
                  ? 'bg-dl-amber text-black border-dl-amber'
                  : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              <div className="text-xs font-bold">{t(option.label)}</div>
              <div className={`text-[11px] ${active ? 'text-black/80' : 'text-slate-400'}`}>{t(option.sub)}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {PLAYBOOK_PLAYS.filter((play) => play.situation === situation).map((play) => (
          <PlayCard key={play.id} play={play}>
            {play.id === COMEBACK_PLAY_ID ? <ComebackData /> : undefined}
          </PlayCard>
        ))}
      </div>
    </div>
  );
};
