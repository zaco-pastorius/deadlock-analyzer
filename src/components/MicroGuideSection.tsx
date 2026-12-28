import React, { useState } from 'react';
import { Crosshair, Dumbbell } from 'lucide-react';
import { BUILTIN_HEROES } from '../data/heroes';
import {
  MICRO_TOPICS,
  STAMINA_FOUR_HEROES,
  STAMINA_TWO_HEROES,
  type MicroTopicKey,
} from '../data/microGuideData';
import type { LocalizedText } from '../data/objectiveDetailData';
import { useI18n } from '../i18n';

export const MicroGuideSection: React.FC = () => {
  const { isEn, tx } = useI18n();
  const [topicKey, setTopicKey] = useState<MicroTopicKey>('lasthit');
  const topic = MICRO_TOPICS.find((item) => item.key === topicKey) ?? MICRO_TOPICS[0];
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  const heroNames = (names: string[]) =>
    names
      .map((en) => (isEn ? en : BUILTIN_HEROES.find((hero) => hero.en === en)?.ja ?? en))
      .join(isEn ? ', ' : '、');

  return (
    <div id="micro-guide" className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-5">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-white">
          <Crosshair className="w-4 h-4 text-dl-amber shrink-0" />
          {tx('ミクロガイド', 'Micro Guide')}
        </h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          {tx(
            'どのヒーローでも使う、対面と操作の基本です。1試合に1つずつ試すと身につきやすくなります。',
            'The mechanics every hero relies on. Work on one per match and they will stick.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2" role="tablist" aria-label={tx('ミクロの項目', 'Micro topics')}>
        {MICRO_TOPICS.map((item) => {
          const active = item.key === topic.key;
          return (
            <button
              key={item.key}
              id={`micro-topic-${item.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTopicKey(item.key)}
              className={`px-3 py-2 rounded-lg border text-left transition cursor-pointer ${
                active
                  ? 'bg-dl-amber text-black border-dl-amber'
                  : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              <div className="text-xs font-bold">{t(item.label)}</div>
              <div className={`text-[11px] ${active ? 'text-black/80' : 'text-slate-400'}`}>{t(item.sub)}</div>
            </button>
          );
        })}
      </div>

      <p className="text-sm text-slate-200 leading-relaxed">{t(topic.intro)}</p>

      <div className="space-y-2">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
          {topic.facts.map((fact) => (
            <div key={fact.label.en} className="flex items-baseline justify-between gap-3 py-2 border-b border-dl-border/60 text-xs">
              <dt className="text-slate-400 shrink-0">{t(fact.label)}</dt>
              <dd className="font-bold text-white text-right">{t(fact.value)}</dd>
            </div>
          ))}
        </dl>
        {topic.factsNote && <p className="text-[11px] text-slate-400">{t(topic.factsNote)}</p>}
        {topic.key === 'movement' && (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {tx('最初のスタミナは3本。2本のヒーロー: ', 'Heroes start with 3 bars. With 2: ')}
            {heroNames(STAMINA_TWO_HEROES)}
            {tx('。4本のヒーロー: ', '. With 4: ')}
            {heroNames(STAMINA_FOUR_HEROES)}
            {tx('。', '.')}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {topic.lessons.map((lesson) => (
          <article key={lesson.title.en} className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-1.5">
            <h3 className="text-sm font-bold text-white leading-snug">{t(lesson.title)}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{t(lesson.body)}</p>
            {lesson.mistake && (
              <p className="text-xs text-slate-300 leading-relaxed">
                <span className="font-bold text-dl-danger">{tx('よくあるミス: ', 'Common mistake: ')}</span>
                {t(lesson.mistake)}
              </p>
            )}
          </article>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-dl-vitality/40 bg-dl-vitality/10 p-4">
        <Dumbbell className="w-4 h-4 text-dl-vitality shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-slate-200 leading-relaxed">
          <span className="font-bold text-dl-vitality">{tx('練習: ', 'Practice: ')}</span>
          {t(topic.drill)}
        </p>
      </div>
    </div>
  );
};
