import React, { useMemo, useState } from 'react';
import { Check, Flame, Target, X } from 'lucide-react';
import type { MatchRecord } from '../types/deadlock';
import { useI18n } from '../i18n';
import {
  GOAL_METRICS,
  MAX_ACTIVE_GOALS,
  computeGoalStreak,
  computeRecentAverage,
  formatGoalValue,
  getActiveGoals,
  getGoalMetric,
  isFullyAchieved,
  suggestTarget,
  type AccountGoals,
  type GoalMetricKey,
  type MatchGoal,
} from '../utils/matchGoals';

const HISTORY_SHOWN = 10;

interface MatchGoalsCardProps {
  account: AccountGoals | undefined;
  /** The player's own loaded matches, newest first. */
  matches: MatchRecord[];
  playerLabel: string | null;
  onSave: (goals: MatchGoal[]) => void;
  onSelectMatch: (matchId: string) => void;
}

export const MatchGoalsCard: React.FC<MatchGoalsCardProps> = ({
  account,
  matches,
  playerLabel,
  onSave,
  onSelectMatch,
}) => {
  const { tx, formatHeroName } = useI18n();
  const [draft, setDraft] = useState<Partial<Record<GoalMetricKey, string>> | null>(null);

  const averages = useMemo(
    () => new Map(GOAL_METRICS.map((d) => [d.key, computeRecentAverage(d.key, matches)])),
    [matches]
  );

  const goals = getActiveGoals(account);
  const results = account?.results ?? [];
  const latest = results[0];
  const streak = computeGoalStreak(results);

  const metricLabel = (key: GoalMetricKey) => {
    const def = getGoalMetric(key);
    return tx(def.ja, def.en);
  };
  const targetLabel = (goal: MatchGoal) => {
    const value = formatGoalValue(goal.metric, goal.target);
    return getGoalMetric(goal.metric).direction === 'max'
      ? tx(`${value} 以下`, `≤ ${value}`)
      : tx(`${value} 以上`, `≥ ${value}`);
  };

  const openEditor = () =>
    setDraft(Object.fromEntries(goals.map((g) => [g.metric, String(g.target)])));

  const toggleMetric = (key: GoalMetricKey) =>
    setDraft((prev) => {
      const next = { ...prev };
      if (key in next) delete next[key];
      else next[key] = String(suggestTarget(key, averages.get(key) ?? null));
      return next;
    });

  const draftGoals: MatchGoal[] = GOAL_METRICS.filter((d) => draft && d.key in draft).map((d) => ({
    metric: d.key,
    target: draft?.[d.key]?.trim() ? Number(draft[d.key]) : NaN,
  }));
  const draftValid =
    draftGoals.length > 0 && draftGoals.every((g) => Number.isFinite(g.target) && g.target >= 0);

  const save = (next: MatchGoal[]) => {
    onSave(next);
    setDraft(null);
  };

  return (
    <section
      id="match-goals"
      aria-label={tx('次の試合の目標', 'Next Match Goals')}
      className="bg-dl-panel border border-dl-border rounded-xl p-3 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <Target className="w-4 h-4 text-dl-amber shrink-0" />
          <h2 className="text-sm font-bold text-white">{tx('次の試合の目標', 'Next Match Goals')}</h2>
          {playerLabel && (
            <span className="text-[12px] text-slate-400 truncate max-w-[12rem]">{playerLabel}</span>
          )}
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-dl-amber/15 px-2 py-0.5 text-[12px] font-semibold text-dl-amberLight">
              <Flame className="w-3 h-3" />
              {tx(`${streak}試合連続達成`, `${streak}-match streak`)}
            </span>
          )}
        </div>
        {!draft && (
          <button
            type="button"
            onClick={openEditor}
            className="px-3 py-1.5 rounded-lg border border-dl-border bg-dl-card text-read font-semibold text-slate-200 hover:border-dl-amber hover:text-dl-amber transition cursor-pointer"
          >
            {goals.length > 0 ? tx('目標を変更', 'Edit Goals') : tx('目標を決める', 'Set Goals')}
          </button>
        )}
      </div>

      {draft ? (
        <div className="space-y-3">
          <p className="text-read text-slate-400">
            {tx(
              `最大${MAX_ACTIVE_GOALS}つまで選べます。最初の数値は、直近の平均より約1割良い値です。`,
              `Pick up to ${MAX_ACTIVE_GOALS}. Targets start about 10% better than your recent average.`
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {GOAL_METRICS.map((def) => {
              const selected = def.key in draft;
              const average = averages.get(def.key) ?? null;
              return (
                <div
                  key={def.key}
                  className={`rounded-lg border p-2.5 space-y-2 ${
                    selected ? 'border-dl-amber bg-dl-amber/10' : 'border-dl-border bg-dl-card'
                  }`}
                >
                  <label className="flex items-start gap-2 text-read cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={!selected && draftGoals.length >= MAX_ACTIVE_GOALS}
                      onChange={() => toggleMetric(def.key)}
                      className="mt-0.5 accent-dl-amber"
                    />
                    <span>
                      <span className="block font-semibold text-white">{metricLabel(def.key)}</span>
                      <span className="block text-[12px] text-slate-400">
                        {tx('直近の平均', 'Recent avg')}{' '}
                        {average === null ? '--' : formatGoalValue(def.key, average)}
                      </span>
                    </span>
                  </label>
                  {selected && (
                    <div className="flex items-center gap-2 pl-6 text-read text-slate-300">
                      {def.direction === 'max' ? tx('', '≤') : tx('', '≥')}
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step={def.step}
                        value={draft[def.key]}
                        onChange={(e) => {
                          const { value } = e.target;
                          setDraft((prev) => ({ ...prev, [def.key]: value }));
                        }}
                        aria-label={tx(`${def.ja} の目標値`, `${def.en} target`)}
                        className="w-24 rounded-md border border-dl-border bg-dl-bg px-2 py-1 font-mono text-white focus:border-dl-amber focus:outline-none"
                      />
                      {def.direction === 'max' ? tx('以下', '') : tx('以上', '')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!draftValid}
              onClick={() => save(draftGoals)}
              className="px-3 py-1.5 rounded-lg bg-dl-amber text-read font-bold text-dl-bg hover:bg-dl-amberLight transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {tx('この目標にする', 'Save Goals')}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="px-3 py-1.5 rounded-lg border border-dl-border text-read font-semibold text-slate-300 hover:text-white transition cursor-pointer"
            >
              {tx('キャンセル', 'Cancel')}
            </button>
            {goals.length > 0 && (
              <button
                type="button"
                onClick={() => save([])}
                className="px-3 py-1.5 rounded-lg text-read font-semibold text-dl-danger hover:underline cursor-pointer"
              >
                {tx('目標をやめる', 'Turn Off Goals')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {goals.length > 0 ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1.5">
                {goals.map((g) => (
                  <span
                    key={g.metric}
                    className="rounded-lg border border-dl-border bg-dl-card px-2.5 py-1 text-read text-slate-300"
                  >
                    {metricLabel(g.metric)}{' '}
                    <strong className="font-mono text-white">{targetLabel(g)}</strong>
                  </span>
                ))}
              </div>
              <p className="text-[12px] text-slate-400">
                {tx(
                  'これから始まる試合を取得すると、自動で判定します。',
                  'Matches that start from now on are checked automatically once loaded.'
                )}
              </p>
            </div>
          ) : (
            <p className="text-read text-slate-400">
              {tx(
                '目標を決めておくと、次の試合で達成できたかを自動で判定します。',
                'Set a goal and your next match will be checked against it automatically.'
              )}
            </p>
          )}

          {latest && (
            <div className="rounded-lg border border-dl-border bg-dl-card p-2.5 space-y-2">
              <p className="text-read text-slate-300">
                {tx('最新の判定', 'Latest result')}: {formatHeroName(latest.hero)}{' '}
                <strong
                  className={isFullyAchieved(latest) ? 'text-dl-vitality' : 'text-dl-amberLight'}
                >
                  {tx(
                    `${latest.outcomes.length}個中${latest.outcomes.filter((o) => o.achieved).length}個達成`,
                    `${latest.outcomes.filter((o) => o.achieved).length} of ${latest.outcomes.length} met`
                  )}
                </strong>
              </p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {latest.outcomes.map((o) => (
                  <li key={o.metric} className="flex items-center gap-1.5 text-read text-slate-300">
                    {o.achieved ? (
                      <Check
                        className="w-3.5 h-3.5 text-dl-vitality"
                        aria-label={tx('達成', 'Met')}
                      />
                    ) : (
                      <X
                        className="w-3.5 h-3.5 text-dl-danger"
                        aria-label={tx('未達成', 'Missed')}
                      />
                    )}
                    {metricLabel(o.metric)}{' '}
                    <strong className="font-mono text-white">
                      {formatGoalValue(o.metric, o.value)}
                    </strong>
                    <span className="text-slate-400">
                      ({tx('目標', 'goal')} {targetLabel(o)})
                    </span>
                  </li>
                ))}
              </ul>
              {results.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[12px] text-slate-400">
                    {tx('履歴（新しい順）', 'History (newest first)')}
                  </span>
                  {results.slice(0, HISTORY_SHOWN).map((r) => {
                    const met = r.outcomes.filter((o) => o.achieved).length;
                    const loaded = matches.some((m) => m.matchId === r.matchId);
                    const label = `${formatHeroName(r.hero)} ${met}/${r.outcomes.length}`;
                    return (
                      <button
                        key={r.matchId}
                        type="button"
                        disabled={!loaded}
                        onClick={() => onSelectMatch(r.matchId)}
                        title={label}
                        aria-label={label}
                        className={`rounded px-1.5 py-0.5 text-[12px] font-mono font-semibold ${
                          isFullyAchieved(r)
                            ? 'bg-dl-vitality/20 text-dl-vitality'
                            : 'bg-dl-bg text-slate-300'
                        } ${loaded ? 'cursor-pointer hover:ring-1 hover:ring-dl-amber' : 'cursor-default'}`}
                      >
                        {met}/{r.outcomes.length}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};
