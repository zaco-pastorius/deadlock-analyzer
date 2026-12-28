import React, { useState } from 'react';
import { Route } from 'lucide-react';
import {
  LEAVE_LANE_ALTERNATIVE,
  LEAVE_LANE_BY_TIME,
  LEAVE_LANE_CHECKS,
  LEAVE_LANE_RISKS,
  LEAVE_LANE_SUMMARY,
  MISSED_WAVE_OPTIONS,
  OTHER_EMPTY_LANE_OPTIONS,
  TOWER_LOSS_OPTIONS,
  getDefaultLaneCoverage,
  getLeaveLaneResult,
  getLeaveLaneVerdict,
  type LeaveLaneSide,
  type TowerLossKey,
} from '../data/leaveLaneData';
import { OBJECTIVE_WORTH, type LocalizedText, type ObjectiveWorthSpec } from '../data/objectiveDetailData';
import { useI18n } from '../i18n';

interface ChoiceProps<T extends string | number> {
  id: string;
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function ChoiceRow<T extends string | number>({ id, label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div id={id} role="group" aria-label={label} className="space-y-1.5">
      <p className="text-xs text-slate-300">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`px-3 py-1.5 rounded-md border text-xs transition cursor-pointer ${
                active
                  ? 'bg-dl-amber text-black border-dl-amber font-bold'
                  : 'bg-dl-panel border-dl-border text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** レーンを離れてオブジェクトへ行くかどうかの判断。時間は親の選択に合わせる */
export const LeaveLaneGuide: React.FC<{ minute: number; timePicker: React.ReactNode }> = ({ minute, timePicker }) => {
  const { isEn, tx } = useI18n();
  const [objectiveId, setObjectiveId] = useState<ObjectiveWorthSpec['id']>('soul-urn');
  const [missedWaves, setMissedWaves] = useState<number>(2);
  const [partnerStays, setPartnerStays] = useState<boolean>(true);
  const [otherEmptyLanes, setOtherEmptyLanes] = useState<number>(0);
  const [towerLost, setTowerLost] = useState<TowerLossKey>('none');
  const t = (text: LocalizedText) => (isEn ? text.en : text.ja);
  const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('en-US')}`;
  const tone = (value: number) => (value > 0 ? 'text-dl-vitality' : value < 0 ? 'text-dl-danger' : 'text-white');

  const objective = OBJECTIVE_WORTH.find((item) => item.id === objectiveId)!;
  const result = getLeaveLaneResult({ objective, minute, missedWaves, partnerStays, otherEmptyLanes, towerLost });

  const selectObjective = (id: ObjectiveWorthSpec['id']) => {
    const coverage = getDefaultLaneCoverage(id);
    setObjectiveId(id);
    setPartnerStays(coverage.partnerStays);
    setOtherEmptyLanes(coverage.otherEmptyLanes);
  };

  const sides: { id: string; label: string; side: LeaveLaneSide }[] = result
    ? [
        { id: 'you', label: tx('自分のソウル', 'Your souls'), side: result.you },
        { id: 'team', label: tx('チームのソウル', 'Team souls'), side: result.team },
      ]
    : [];

  return (
    <div id="leave-lane" className="bg-dl-panel border border-dl-border rounded-xl p-4 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5 pb-3 border-b border-dl-border/80">
        <Route className="w-5 h-5 text-dl-amber shrink-0" aria-hidden="true" />
        <h3 className="text-sm sm:text-base font-bold text-white">
          {tx('レーンを離れて行くべき？', 'Should You Leave Your Lane?')}
        </h3>
      </div>

      <div className="space-y-2.5">
        <h4 className="text-sm font-bold text-white">{tx('行く前に確認すること', 'Check before you go')}</h4>
        <ol className="divide-y divide-dl-border/60 border-y border-dl-border/60">
          {LEAVE_LANE_CHECKS.map((check, idx) => (
            <li key={check.situation.en} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-1 text-xs leading-relaxed">
              <p className="md:col-span-5 text-sm font-bold text-white">
                <span className="font-mono text-dl-amber mr-1.5">{idx + 1}.</span>
                {t(check.situation)}
              </p>
              <p className={`md:col-span-2 text-sm font-bold ${check.blocking ? 'text-dl-danger' : 'text-dl-amber'}`}>
                <span aria-hidden="true">→ </span>
                {t(check.decision)}
              </p>
              <p className="md:col-span-5 text-slate-300">{t(check.reason)}</p>
            </li>
          ))}
        </ol>
        <p className="rounded-lg border border-dl-amber/40 bg-dl-amber/10 px-3 py-2.5 text-sm leading-relaxed text-white">
          <strong className="text-dl-amber">{tx('つまり: ', 'In short: ')}</strong>
          {t(LEAVE_LANE_SUMMARY)}
        </p>
      </div>

      <div className="space-y-2.5">
        <h4 className="text-sm font-bold text-white">{tx('離れると失うもの', 'What leaving can cost you')}</h4>
        <dl className="grid grid-cols-1 md:grid-cols-3 gap-x-5 gap-y-3 text-xs leading-relaxed">
          {LEAVE_LANE_RISKS.map((risk) => (
            <div key={risk.title.en}>
              <dt className="font-bold text-dl-danger">{t(risk.title)}</dt>
              <dd className="mt-0.5 text-slate-300">{t(risk.body)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div id="leave-lane-calculator" className="bg-dl-card border border-dl-border rounded-lg p-4 space-y-4">
        <h4 className="text-sm font-bold text-white">{tx('損得を計算してみる', 'Work out the trade')}</h4>
        {timePicker}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <ChoiceRow
              id="leave-objective"
              label={tx('取りに行くもの', 'Going for')}
              options={OBJECTIVE_WORTH.map((item) => ({ value: item.id, label: t(item.name) }))}
              value={objectiveId}
              onChange={selectObjective}
            />
            <ChoiceRow
              id="leave-waves"
              label={tx('その間に逃すウェーブ（30秒で1回）', 'Waves you miss (one per 30 seconds)')}
              options={MISSED_WAVE_OPTIONS.map((count) => ({ value: count, label: tx(`${count}回`, `${count}`) }))}
              value={missedWaves}
              onChange={setMissedWaves}
            />
            <ChoiceRow
              id="leave-partner"
              label={tx('自分のレーンに味方が残る？', 'Does a teammate stay in your lane?')}
              options={[
                { value: 'yes', label: tx('残る', 'Yes') },
                { value: 'no', label: tx('誰もいない', 'Nobody') },
              ]}
              value={partnerStays ? 'yes' : 'no'}
              onChange={(value) => setPartnerStays(value === 'yes')}
            />
            <ChoiceRow
              id="leave-other-lanes"
              label={tx('ほかに、味方が全員いなくなるレーン', 'Other lanes left empty by your team')}
              options={OTHER_EMPTY_LANE_OPTIONS.map((count) => ({ value: count, label: tx(`${count}本`, `${count}`) }))}
              value={otherEmptyLanes}
              onChange={setOtherEmptyLanes}
            />
            <ChoiceRow
              id="leave-tower"
              label={tx('留守中に折られるタワー', 'Tower lost while you are away')}
              options={TOWER_LOSS_OPTIONS.map((option) => ({ value: option.key as TowerLossKey, label: t(option.label) }))}
              value={towerLost}
              onChange={setTowerLost}
            />
          </div>

          <div aria-live="polite" className="lg:border-l lg:border-dl-border lg:pl-5 flex flex-col justify-center gap-3">
            {result === null ? (
              <p className="text-sm text-slate-300">
                {tx(`${minute}分にはまだ出ていません`, `Not on the map yet at ${minute}m`)}
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  {sides.map(({ id, label, side }) => (
                    <div key={id}>
                      <p className="text-xs text-slate-400">{label}</p>
                      <p id={`leave-result-${id}`} className={`text-2xl font-bold font-mono tabular-nums ${tone(side.total)}`}>
                        {signed(side.total)}
                      </p>
                      <dl className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                        {[
                          { label: tx('報酬', 'Reward'), value: side.reward },
                          { label: tx('逃すウェーブ', 'Missed waves'), value: -side.waves },
                          { label: tx('タワー', 'Tower'), value: -side.tower },
                        ].map((row) => (
                          <div key={row.label} className="flex items-baseline justify-between gap-2">
                            <dt>{row.label}</dt>
                            <dd className="font-mono tabular-nums">{signed(row.value)}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                </div>
                <p className="text-sm font-bold text-white leading-relaxed">{t(getLeaveLaneVerdict(result))}</p>
              </>
            )}
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tx(
                '行かなければ取れなかった場合の計算。逃すウェーブの回数は、空いたレーンすべてに同じだけ当てはめる。残った味方はウェーブを取りきり、壺の玉は敵に撃たれず、ミッドボスのクリスタルは3つとも取れた前提。タワーは敵に入るソウルを引いている。永続バフ、強化トルーパー、復活の価値は入れていない。',
                'Assumes nobody would have taken it without you. Missed waves apply equally to every empty lane. A teammate who stays clears the waves, no Urn orbs are denied, and all three Mid Boss crystals are yours. A lost tower counts the souls the enemy gains. Permanent buffs, empowered troopers and revives are not included.'
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <h4 className="text-sm font-bold text-white">{tx('時間帯ごとの目安', 'Rule of thumb by time')}</h4>
        <dl className="grid grid-cols-1 md:grid-cols-3 gap-x-5 gap-y-3 text-xs leading-relaxed">
          {LEAVE_LANE_BY_TIME.map((row) => (
            <div key={row.time.en}>
              <dt className="font-bold text-dl-amber">{t(row.time)}</dt>
              <dd className="mt-0.5 text-slate-300">{t(row.body)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-slate-300 leading-relaxed">{t(LEAVE_LANE_ALTERNATIVE)}</p>
      </div>
    </div>
  );
};
