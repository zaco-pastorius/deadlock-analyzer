import React, { useMemo } from 'react';
import { ChevronDown, Crosshair } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MatchRecord } from '../types/deadlock';
import { computeThreatReport, type ThreatEnemy, type ThreatVerdict } from '../utils/matchCoachingThreat';
import { HeroIcon } from './DeadlockIcons';

interface Props {
  match: MatchRecord;
  rosterRecords: MatchRecord[] | null;
  heroImageMap?: Record<number, string> | null;
}

const VERDICTS: Record<ThreatVerdict, { ja: string; en: string; style: string }> = {
  handled: { ja: '対処できている', en: 'Handled', style: 'text-dl-vitality border-dl-vitality/40 bg-dl-vitality/10' },
  build: { ja: '主な原因: ビルド', en: 'Main cause: items', style: 'text-dl-amber border-dl-amber/40 bg-dl-amber/10' },
  position: { ja: '主な原因: 立ち回り', en: 'Main cause: positioning', style: 'text-dl-amber border-dl-amber/40 bg-dl-amber/10' },
  both: { ja: '原因: ビルドと立ち回り', en: 'Cause: items and positioning', style: 'text-dl-amber border-dl-amber/40 bg-dl-amber/10' },
  unclear: { ja: '原因はデータだけでは不明', en: 'Cause unclear from data', style: 'text-slate-300 border-dl-border bg-dl-panel' },
};

/** Which enemy hurt the player most, with what, and what would have helped. */
export function ThreatCard({ match, rosterRecords, heroImageMap }: Props) {
  const { lang, tx } = useI18n();
  const report = useMemo(() => computeThreatReport(match, rosterRecords, lang), [match, rosterRecords, lang]);
  if (!report) return null;
  const { main } = report;
  const verdict = VERDICTS[report.verdict];

  const enemyRow = (e: ThreatEnemy) => (
    <details key={`${match.id}-${e.heroId}`} open={e === main} className="group/enemy rounded-md bg-dl-panel/70 border border-dl-border">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-2.5 py-2 flex items-center gap-2">
        <HeroIcon heroId={e.heroId} heroName={e.name} heroImageMap={heroImageMap} size="xs" />
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-[11px]">
            <span className="font-bold text-white">{e.name}</span>
            <span className="text-slate-300">
              {tx(
                `体力${e.healthBars.toFixed(1)}本分・倒された${e.kills}回`,
                `${e.healthBars.toFixed(1)} health bars · killed you ${e.kills}×`
              )}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <span className="h-1.5 flex-1 rounded-full bg-dl-border/60 overflow-hidden">
              <span className="block h-full rounded-full bg-dl-amber" style={{ width: `${e.pct}%` }} />
            </span>
            <span className="w-8 text-right text-[10px] text-slate-300">{e.pct}%</span>
          </span>
        </span>
        <ChevronDown className="w-4 h-4 shrink-0 text-slate-400 transition group-open/enemy:rotate-180" />
      </summary>
      <ul className="px-2.5 pb-2.5 space-y-1.5">
        {e.parts
          .filter((p) => p.pct >= 1)
          .map((p) => (
            <li key={p.key} className="flex items-start gap-2 text-[11px] leading-relaxed">
              <span className="w-5 h-5 shrink-0 flex items-center justify-center">
                {p.icon ? (
                  <img src={p.icon} alt="" loading="lazy" className="w-5 h-5 object-contain" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2">
                  <span className="font-bold text-slate-100">{p.label}</span>
                  <span className="shrink-0 text-slate-300">
                    {Math.round(p.damage).toLocaleString('en-US')} ({p.pct}%)
                  </span>
                </span>
                {p.text && e === main && <span className="block text-[10px] text-slate-400">{p.text}</span>}
              </span>
            </li>
          ))}
      </ul>
    </details>
  );

  return (
    <section id="match-threat" className="rounded-lg bg-dl-card border border-dl-border p-3.5 space-y-2.5">
      <h4 className="flex items-center gap-1.5 text-xs font-bold text-white">
        <Crosshair className="w-3.5 h-3.5 shrink-0 text-dl-amber" />
        {tx('誰に、何で削られたか', 'Who hurt you, and with what')}
      </h4>
      <div className="flex items-start gap-2.5">
        <HeroIcon heroId={main.heroId} heroName={main.name} heroImageMap={heroImageMap} size="md" />
        <div className="min-w-0 flex-1 space-y-1">
          <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${verdict.style}`}>
            {tx(verdict.ja, verdict.en)}
          </span>
          <p className="text-xs font-bold text-white">{report.title}</p>
        </div>
      </div>
      <div className="space-y-1.5 text-[11px] leading-relaxed text-slate-300">
        <p>{report.what}</p>
        <p>
          <span className="font-bold text-slate-100">{tx('対処できていたか: ', 'Did you handle it: ')}</span>
          {report.why}
        </p>
        <p>
          <span className="font-bold text-dl-amber">{tx('次の試合: ', 'Next match: ')}</span>
          {report.next}
        </p>
      </div>
      <details key={match.id} className="group border-t border-dl-border/70 pt-2">
        <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center justify-between gap-2 text-[11px] font-bold text-dl-spirit">
          {tx(`敵${report.enemies.length}人の内訳をスキル別に見る`, `See all ${report.enemies.length} enemies by skill`)}
          <ChevronDown className="w-4 h-4 shrink-0 transition group-open:rotate-180" />
        </summary>
        <div className="pt-2 space-y-1.5">
          {report.enemies.map(enemyRow)}
          <p className="text-[10px] text-slate-400 leading-relaxed">
            {tx(
              'ダメージは試合データの実際の値です。原因の判定は、対策アイテムを買った時刻と、倒された時の人数・場所からの推定です。スキルを避けたかどうかはデータに残りません。',
              'Damage is taken directly from the match data. The cause is an estimate from when you bought protection and from the numbers and place at each death. The data does not record dodged skills.'
            )}
          </p>
        </div>
      </details>
    </section>
  );
}
