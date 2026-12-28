import React, { useState } from 'react';
import { ChevronDown, Scale, Sparkles, X } from 'lucide-react';
import {
  BRIDGE_BUFFS,
  BRIDGE_BUFF_DECISION,
  BRIDGE_BUFF_RULES,
  BRIDGE_BUFF_TIPS,
  BRIDGE_BUFF_VALUE,
  BUFF_TIME_OPTIONS,
  MID_BOSS_DECISION,
  MID_BOSS_DONTS,
  MID_BOSS_FACTS,
  MID_BOSS_STEPS,
  MID_BOSS_VALUE,
  OBJECTIVE_WORTH,
  PERMANENT_BUFFS,
  PERMANENT_BUFF_EXPLAINER,
  PERMANENT_BUFF_SOURCES,
  SIDE_OBJECTIVES,
  URN_ABILITY_POINT_NOTE,
  WIN_RATE_SAMPLE_MATCHES,
  formatBridgeBuffValue,
  getMidBossHp,
  getPermanentBuffTier,
  getWaveSouls,
  type BridgeBuffKey,
  type GoOrSkip,
  type LocalizedText,
  type ObjectiveValueChain,
} from '../data/objectiveDetailData';
import { ObjectiveIcon } from './DeadlockIcons';
import { LeaveLaneGuide } from './LeaveLaneGuide';
import { useI18n } from '../i18n';

const BUFF_TONE: Record<BridgeBuffKey, { text: string; icon: string }> = {
  gun: { text: 'text-dl-weapon', icon: 'border-dl-weapon/50 bg-dl-weapon/12' },
  casting: { text: 'text-purple-300', icon: 'border-purple-400/50 bg-purple-400/12' },
  movement: { text: 'text-dl-spirit', icon: 'border-dl-spirit/50 bg-dl-spirit/12' },
  survival: { text: 'text-dl-vitality', icon: 'border-dl-vitality/50 bg-dl-vitality/12' },
};

const PANEL = 'bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-4';

/** 「やること → もらえるもの → つまり」の3段 */
const ValueChain: React.FC<{ value: ObjectiveValueChain }> = ({ value }) => {
  const { isEn, tx } = useI18n();
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  return (
    <dl className="text-xs leading-relaxed space-y-3">
      <div>
        <dt className="font-bold text-slate-400">{tx('やること', 'What you do')}</dt>
        <dd className="mt-0.5 text-slate-200">{t(value.action)}</dd>
      </div>
      <div>
        <dt className="font-bold text-dl-vitality">{tx('もらえるもの', 'What you get')}</dt>
        <dd className="mt-0.5">
          <ul className="space-y-1 text-slate-200 list-disc pl-4 marker:text-dl-vitality">
            {value.rewards.map((reward) => (
              <li key={reward.en}>{t(reward)}</li>
            ))}
          </ul>
        </dd>
      </div>
      <div className="rounded-lg border border-dl-amber/40 bg-dl-amber/10 px-3 py-2.5">
        <dt className="font-bold text-dl-amber">{tx('つまり', 'What it means')}</dt>
        <dd className="mt-0.5 text-sm leading-relaxed text-white">{t(value.meaning)}</dd>
      </div>
    </dl>
  );
};

const DecisionNote: React.FC<{ value: GoOrSkip }> = ({ value }) => {
  const { isEn, tx } = useI18n();
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  return (
    <dl className="text-xs leading-relaxed space-y-2">
      <div>
        <dt className="font-bold text-dl-vitality">{tx('行くとき', 'Go when')}</dt>
        <dd className="text-slate-300">{t(value.goWhen)}</dd>
      </div>
      <div>
        <dt className="font-bold text-dl-danger">{tx('やめるとき', 'Skip it when')}</dt>
        <dd className="text-slate-300">{t(value.skipWhen)}</dd>
      </div>
    </dl>
  );
};

export const MapObjectivesGuide: React.FC = () => {
  const { isEn, tx } = useI18n();
  const [minute, setMinute] = useState<number>(10);
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  const num = (value: number) => value.toLocaleString('en-US');

  const timePicker = (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={tx('数値を見る時間', 'Match time for values')}>
      <span className="text-[11px] text-slate-400 mr-1">{tx('この時間の数値', 'Values at')}</span>
      {BUFF_TIME_OPTIONS.map((option) => {
        const active = option === minute;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => setMinute(option)}
            className={`px-2.5 py-1 rounded-md border text-[11px] font-mono tabular-nums transition cursor-pointer ${
              active
                ? 'bg-dl-amber text-black border-dl-amber font-bold'
                : 'bg-dl-card border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            {tx(`${option}分`, `${option}m`)}
          </button>
        );
      })}
    </div>
  );

  const waveSouls = getWaveSouls(minute);
  const buffTier = getPermanentBuffTier(minute);

  return (
    <>
      <div id="objective-worth" className={PANEL}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-dl-border/80">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-dl-amber shrink-0" aria-hidden="true" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {tx('ウェーブを捨てて行く価値はある？', 'Is It Worth Giving Up a Wave?')}
            </h3>
          </div>
          {timePicker}
        </div>

        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
          {tx(`${minute}分のウェーブ1回分は、1人で全部取ると`, `At ${minute}m, one full wave taken solo is worth`)}{' '}
          <strong id="wave-souls" className="font-mono tabular-nums text-dl-amber">{num(waveSouls)}</strong>{' '}
          {tx('ソウル。これと比べて考える。', 'souls. Compare everything to that.')}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {OBJECTIVE_WORTH.map((item) => {
            const souls = item.soulsPerReceiver(minute);
            const team = item.teamSouls(minute);
            return (
              <article
                key={item.id}
                id={`worth-${item.id}`}
                className="bg-dl-card border border-dl-border rounded-lg p-4 flex flex-col gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <ObjectiveIcon objectiveId={item.id} name={t(item.name)} size="sm" />
                  <h4 className="text-sm font-bold text-white">{t(item.name)}</h4>
                </div>
                {souls === null || team === null ? (
                  <p className="text-xs text-slate-400">
                    {tx(`${minute}分にはまだ出ていません`, `Not on the map yet at ${minute}m`)}
                  </p>
                ) : (
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {t(item.receiver)}{tx('がもらうソウル', ' gets')}
                    </p>
                    <p className="text-white">
                      <span className="text-xs">{tx('ウェーブ', '')}</span>{' '}
                      <strong className="text-xl font-mono tabular-nums">{(souls / waveSouls).toFixed(1)}</strong>{' '}
                      <span className="text-xs">{tx('回分', 'waves of souls')}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {tx(
                        `${num(souls)}ソウル${team === souls ? '' : `（チーム合計 ${num(team)}）`}`,
                        `${num(souls)} souls${team === souls ? '' : ` (${num(team)} team total)`}`
                      )}
                    </p>
                  </div>
                )}
                <div>
                  <p className="flex items-baseline justify-between gap-2 text-[11px] text-slate-400">
                    <span>{tx('互角の試合で、取った側の勝率', 'Win rate after taking it in even games')}</span>
                    <strong className="text-sm font-mono tabular-nums text-white">{item.evenMatchWinRate.percent}%</strong>
                  </p>
                  <div className="relative mt-1.5 h-2 rounded-full bg-dl-panel" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-dl-vitality"
                      style={{ width: `${item.evenMatchWinRate.percent}%` }}
                    />
                    <span className="absolute left-1/2 -top-0.5 h-3 w-px bg-white" />
                  </div>
                </div>
                <p className="text-xs font-bold text-dl-amber leading-relaxed">{t(item.verdict)}</p>
              </article>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          {tx(
            `勝率は、2026年12月20日の${num(WIN_RATE_SAMPLE_MATCHES)}試合のうち、取る前のソウル差が3%未満だった試合を当サイトで集計（白い線が50%）。集団戦に勝ったから取れた試合も含むので、取るだけでこの勝率になるわけではない。ミッドボスのソウルは、クリスタルを3つとも取った場合。`,
            `Win rates are our own count from ${num(WIN_RATE_SAMPLE_MATCHES)} matches on December 20, 2026, using only those within 3% in souls beforehand (white line = 50%). Teams often take these after winning a fight, so the objective is not the only cause. Mid Boss souls assume all three crystals.`
          )}
        </p>
      </div>

      <LeaveLaneGuide minute={minute} timePicker={timePicker} />

      <div id="bridge-buffs" className={PANEL}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-dl-border/80">
          <div className="flex items-center gap-2.5">
            <ObjectiveIcon objectiveId="bridge-buff" name={tx('橋バフ', 'Bridge Buffs')} size="md" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {tx('橋バフは4種類', 'The Four Bridge Buffs')}
            </h3>
          </div>
          {timePicker}
        </div>

        <ValueChain value={BRIDGE_BUFF_VALUE} />
        <DecisionNote value={BRIDGE_BUFF_DECISION} />

        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-3">
          {BRIDGE_BUFF_RULES.map((rule) => (
            <div key={rule.label.en}>
              <dt className="text-[11px] text-slate-400">{t(rule.label)}</dt>
              <dd className="text-xs font-bold text-white mt-0.5">{t(rule.value)}</dd>
            </div>
          ))}
        </dl>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {BRIDGE_BUFFS.map((buff) => {
            const tone = BUFF_TONE[buff.key];
            return (
              <article
                key={buff.key}
                id={`bridge-buff-${buff.key}`}
                className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`w-9 h-9 p-1.5 rounded-lg border shrink-0 ${tone.icon}`}>
                    <img
                      src={buff.iconUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </span>
                  <div className="min-w-0">
                    <h4 className={`text-sm font-bold ${tone.text}`}>{t(buff.name)}</h4>
                    <p className="text-[11px] text-slate-400">{t(buff.bestFor)}</p>
                  </div>
                </div>
                <dl className="space-y-1.5">
                  {buff.effects.map((effect) => (
                    <div key={effect.label.en} className="flex items-baseline justify-between gap-2">
                      <dt className="text-xs text-slate-300">{t(effect.label)}</dt>
                      <dd className="text-sm font-bold font-mono tabular-nums text-white whitespace-nowrap">
                        {formatBridgeBuffValue(effect, minute)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="text-xs text-slate-300 leading-relaxed space-y-1">
                  {buff.bonus && <p className={tone.text}>{t(buff.bonus)}</p>}
                  <p>{t(buff.useIt)}</p>
                  <p className="text-slate-400">{t(buff.comparison)}</p>
                </div>
              </article>
            );
          })}
        </div>

        <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4 marker:text-dl-amber">
          {BRIDGE_BUFF_TIPS.map((tip) => (
            <li key={tip.en}>{t(tip)}</li>
          ))}
        </ul>
      </div>

      <div id="mid-boss" className={PANEL}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dl-border/80">
          <div className="flex items-center gap-2.5">
            <ObjectiveIcon objectiveId="mid-boss" name={tx('ミッドボス', 'Mid Boss')} size="md" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {tx('ミッドボスの倒し方と使い方', 'Taking and Using the Mid Boss')}
            </h3>
          </div>
          <div className="text-xs text-slate-400">
            {tx(`${minute}分時点のHP`, `HP at ${minute}m`)}{' '}
            <strong id="mid-boss-hp" className="text-base font-mono tabular-nums text-white">
              {num(getMidBossHp(minute))}
            </strong>
          </div>
        </div>

        <ValueChain value={MID_BOSS_VALUE} />
        <DecisionNote value={MID_BOSS_DECISION} />

        <dl className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3">
          {MID_BOSS_FACTS.map((fact) => (
            <div key={fact.label.en}>
              <dt className="text-[11px] text-slate-400">{t(fact.label)}</dt>
              <dd className="text-xs font-bold text-white mt-0.5">{t(fact.value)}</dd>
            </div>
          ))}
        </dl>

        <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MID_BOSS_STEPS.map((step, idx) => (
            <li key={step.title.en} className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-1.5">
              <h4 className="text-sm font-bold text-white">
                <span className="font-mono text-dl-amber mr-1.5">{idx + 1}.</span>
                {t(step.title)}
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">{t(step.body)}</p>
            </li>
          ))}
        </ol>

        <div className="space-y-1.5 text-xs leading-relaxed">
          <h4 className="font-bold text-dl-danger">{tx('よくある失敗', 'Common mistakes')}</h4>
          <ul className="space-y-1 text-slate-300">
            {MID_BOSS_DONTS.map((item) => (
              <li key={item.en} className="flex items-start gap-1.5">
                <X className="w-3.5 h-3.5 text-dl-danger shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t(item)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {SIDE_OBJECTIVES.map((objective) => (
          <div key={objective.id} id={`objective-${objective.id}`} className={PANEL}>
            <div className="flex items-center gap-2.5 pb-3 border-b border-dl-border/80">
              <ObjectiveIcon objectiveId={objective.id} name={t(objective.name)} size="md" />
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white">{t(objective.name)}</h3>
                <p className="text-[11px] text-dl-amber">{t(objective.timing)}</p>
              </div>
            </div>

            <ValueChain value={objective.value} />

            {objective.id === 'soul-urn' && (
              <div id="urn-permanent-buffs" className="space-y-2 text-xs leading-relaxed">
                <h4 className="font-bold text-white">{tx('4つの永続バフって何？', 'What are the 4 permanent buffs?')}</h4>
                <p className="text-slate-300">{t(PERMANENT_BUFF_EXPLAINER)}</p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1">
                  {PERMANENT_BUFFS.map((row) => (
                    <div key={row.label.en} className="flex items-baseline justify-between gap-2">
                      <dt className="text-slate-300">{t(row.label)}</dt>
                      <dd className="font-mono tabular-nums font-bold text-white whitespace-nowrap">{row.values[buffTier]}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-[11px] text-slate-400">
                  {tx(`${minute}分時点の、1つあたりの値`, `Value of one buff at ${minute}m`)}
                </p>
                <p className="text-slate-300">{t(URN_ABILITY_POINT_NOTE)}</p>
              </div>
            )}

            <DecisionNote value={objective} />

            <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4 marker:text-dl-amber">
              {objective.points.map((point) => (
                <li key={point.en}>{t(point)}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <details id="permanent-buffs" className="group bg-dl-panel border border-dl-border rounded-xl">
        <summary className="flex items-center justify-between gap-3 p-4 sm:px-6 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="w-4 h-4 text-dl-amber shrink-0" />
            {tx('永続バフの種類と数値', 'Permanent Buff Values')}
          </span>
          <ChevronDown className="w-4 h-4 text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="px-4 pb-4 sm:px-6 sm:pb-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-[11px] text-slate-400 border-b border-dl-border">
                  <th className="py-2 pr-3 font-semibold">{tx('種類', 'Buff')}</th>
                  <th className="py-2 px-2 font-semibold text-right">0:00</th>
                  <th className="py-2 px-2 font-semibold text-right">10:00</th>
                  <th className="py-2 pl-2 font-semibold text-right">30:00</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dl-border/60">
                {PERMANENT_BUFFS.map((row) => (
                  <tr key={row.label.en}>
                    <th scope="row" className="py-1.5 pr-3 font-medium text-slate-200">{t(row.label)}</th>
                    {row.values.map((value, idx) => (
                      <td key={idx} className="py-1.5 pl-2 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="lg:col-span-5 space-y-2">
            <h4 className="text-xs font-bold text-white">{tx('手に入れる方法', 'Where they come from')}</h4>
            <dl className="space-y-1.5 text-xs">
              {PERMANENT_BUFF_SOURCES.map((item) => (
                <div key={item.source.en} className="flex items-baseline justify-between gap-3">
                  <dt className="text-slate-300">{t(item.source)}</dt>
                  <dd className="text-white text-right">{t(item.amount)}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tx(
                '永続バフは倒されても消えません。種類はランダムです。',
                'Permanent buffs stay after death. The type you get is random.'
              )}
            </p>
          </div>
        </div>
      </details>
    </>
  );
};
