import React, { useMemo } from 'react';
import { ChevronDown, ThumbsUp, TrendingUp } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MatchRecord } from '../types/deadlock';
import { ThreatCard } from './MatchThreatCard';
import { computeMatchCoaching, type CoachingInsight } from '../utils/matchCoaching';

interface Props {
  match: MatchRecord;
  rosterRecords: MatchRecord[] | null;
  view: 'summary' | 'play' | 'team';
  /** Shown when the match has no 12-player data to coach from */
  children?: React.ReactNode;
  heroImageMap?: Record<number, string> | null;
}

const PHASE_LABELS = {
  early: ['序盤 (0〜10分)', 'Early (0–10m)'],
  mid: ['中盤 (10〜25分)', 'Mid (10–25m)'],
  late: ['終盤 (25分〜)', 'Late (25m+)'],
} as const;

const TONES = {
  good: { Icon: ThumbsUp, text: 'text-dl-vitality', border: 'border-dl-vitality/35' },
  improve: { Icon: TrendingUp, text: 'text-dl-amber', border: 'border-dl-amber/35' },
} as const;

/** Match-specific coaching for the Summary, My Play and Team tabs. */
export function MatchCoachingCards({ match, rosterRecords, view, heroImageMap, children }: Props) {
  const { lang, tx } = useI18n();
  const coaching = useMemo(() => computeMatchCoaching(match, rosterRecords, lang), [match, rosterRecords, lang]);
  if (!coaching) return <>{children}</>;

  const details = (x: CoachingInsight) => (
    <div className="space-y-1.5 text-[11px] leading-relaxed">
      <p className="text-slate-300">
        <span className="font-bold text-slate-100">{tx('なぜ大事か: ', 'Why it matters: ')}</span>
        {x.why}
      </p>
      <p className="text-slate-300">
        <span className={`font-bold ${TONES[x.tone].text}`}>{tx('次の試合: ', 'Next match: ')}</span>
        {x.next}
      </p>
    </div>
  );

  if (view === 'summary') {
    const picks = [coaching.focus, coaching.best].filter((x): x is CoachingInsight => x !== null);
    return (
      <div id="match-coaching-summary" className="space-y-2.5">
        <div className="rounded-md bg-dl-spirit/10 border border-dl-spirit/35 px-3 py-2 space-y-1">
          <span className="block text-[10px] font-bold text-dl-spirit">{tx('試合の流れ', 'How the match went')}</span>
          <p className="text-xs font-bold text-white">{coaching.story.title}</p>
          <p className="text-[11px] text-slate-200 leading-relaxed">{coaching.story.body}</p>
        </div>
        <div className={`grid grid-cols-1 gap-2 ${picks.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {picks.map((x) => {
            const { Icon, text, border } = TONES[x.tone];
            return (
              <div key={x.id} className={`rounded-md bg-dl-panel/70 border ${border} px-3 py-2 space-y-1.5`}>
                <span className={`flex items-center gap-1.5 text-[10px] font-bold ${text}`}>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {x.tone === 'improve'
                    ? tx('次に直すならここ', 'Fix this first')
                    : tx('良かったところ', 'What went well')}
                </span>
                <p className="text-xs font-bold text-white">{x.title}</p>
                <p className="text-[11px] text-slate-200 leading-relaxed">{x.what}</p>
                {details(x)}
              </div>
            );
          })}
        </div>
        {coaching.plan.length > 0 && (
          <div className="pt-2 border-t border-dl-border/70 space-y-1.5">
            <span className="block text-[10px] font-bold text-dl-amber">{tx('次の試合のプラン', 'Plan for your next match')}</span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {coaching.plan.map((step) => (
                <div key={step.phase} className="rounded-md bg-dl-panel/80 border border-dl-border/80 p-2.5 space-y-1">
                  <span className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                    <span className="font-bold text-dl-spirit">{tx(PHASE_LABELS[step.phase][0], PHASE_LABELS[step.phase][1])}</span>
                    <span className="text-slate-400">
                      {step.fromHeroPlan ? tx('ヒーローの動き方', 'Hero plan') : tx('この試合の反省', 'From this match')}
                    </span>
                  </span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const list = coaching[view];
  if (list.length === 0) return <>{children}</>;
  const cards = (
    <section
      id={`match-coaching-${view}`}
      className="rounded-lg bg-dl-card border border-dl-border p-3.5 space-y-2.5"
    >
      <div className="space-y-0.5">
        <h4 className="text-xs font-bold text-white">
          {view === 'play'
            ? tx('この試合の自分の動き', 'What you did in this match')
            : tx('この試合のチームの動き', 'What your team did in this match')}
        </h4>
        <p className="text-[10px] text-slate-400">
          {tx('押すと、理由と次の試合でやることが開きます。', 'Tap one to see why it matters and what to do next.')}
        </p>
      </div>
      <div className="space-y-2">
        {list.map((x, i) => {
          const { Icon, text, border } = TONES[x.tone];
          return (
            <details key={`${match.id}-${x.id}`} open={i === 0} className={`group rounded-md bg-dl-panel/70 border ${border}`}>
              <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-3 py-2 flex items-start gap-2">
                <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${text}`} />
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-xs font-bold text-white">{x.title}</span>
                  <span className="block text-[11px] text-slate-300 leading-relaxed">{x.what}</span>
                </span>
                <ChevronDown className="w-4 h-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
              </summary>
              <div className="px-3 pb-2.5 pl-[34px]">{details(x)}</div>
            </details>
          );
        })}
      </div>
    </section>
  );
  if (view !== 'play') return cards;
  return (
    <div className="space-y-3">
      <ThreatCard match={match} rosterRecords={rosterRecords} heroImageMap={heroImageMap} />
      {cards}
    </div>
  );
}
