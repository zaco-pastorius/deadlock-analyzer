import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, CircleHelp, Crosshair, HandFist, Package, Skull, type LucideIcon } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MatchRecord } from '../types/deadlock';
import { computeThreatReport, type ThreatEnemy, type ThreatPart, type ThreatVerdict } from '../utils/matchCoachingThreat';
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

type PartKind = 'skill' | 'gun' | 'melee' | 'item' | 'other';
/** Bars list the kinds in this order. The colors were checked for color blindness on the dark panel. */
const KINDS: Record<PartKind, { ja: string; en: string; color: string; Icon: LucideIcon | null }> = {
  skill: { ja: 'スキル', en: 'Skill', color: '#3b82f6', Icon: null },
  gun: { ja: '銃', en: 'Gun', color: '#d97706', Icon: Crosshair },
  melee: { ja: '近接', en: 'Melee', color: '#d946a0', Icon: HandFist },
  item: { ja: 'アイテム', en: 'Items', color: '#2f9e63', Icon: Package },
  other: { ja: 'その他', en: 'Other', color: '#64748b', Icon: CircleHelp },
};
const KIND_ORDER = Object.keys(KINDS) as PartKind[];
const kindOf = (p: ThreatPart): PartKind => (typeof p.key === 'number' ? 'skill' : p.key);
/** The same damage counted in the player's full health bars */
const barsOf = (e: ThreatEnemy, p: ThreatPart) => (e.healthBars * p.damage) / e.total;

function PartIcon({ part, className }: { part: ThreatPart; className: string }) {
  const { Icon } = KINDS[kindOf(part)];
  if (part.icon) return <img src={part.icon} alt="" loading="lazy" className={`${className} object-contain`} />;
  return Icon ? <Icon className={`${className} text-white`} /> : null;
}

interface Tip {
  enemy: ThreatEnemy;
  part: ThreatPart;
  /** Center of the icon, and its edges, in the window */
  x: number;
  top: number;
  bottom: number;
}
const TIP_WIDTH = 240;

/** Name and details of one attack, above its icon or below it when there is no room. */
function AttackTip({ tip, damageText }: { tip: Tip; damageText: string }) {
  const { tx } = useI18n();
  const { enemy, part } = tip;
  const left = Math.max(8, Math.min(tip.x - TIP_WIDTH / 2, document.documentElement.clientWidth - TIP_WIDTH - 8));
  const above = tip.top > 180;
  return createPortal(
    <div
      id="attack-tip"
      role="tooltip"
      className="fixed z-[100] pointer-events-none rounded-md bg-dl-bg border border-slate-500 shadow-xl px-2.5 py-2 space-y-1 text-[11px] leading-relaxed"
      style={{
        width: TIP_WIDTH,
        left,
        ...(above ? { bottom: window.innerHeight - tip.top + 6 } : { top: tip.bottom + 6 }),
      }}
    >
      <p className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 shrink-0 rounded-sm" style={{ backgroundColor: KINDS[kindOf(part)].color }} />
        <span className="font-bold text-white">{part.label}</span>
      </p>
      <p className="text-slate-300">
        {tx(`${enemy.name}から ${damageText}（${enemy.name}の${part.pct}%）`, `${damageText} from ${enemy.name} (${part.pct}% of their damage)`)}
      </p>
      {part.text && <p className="text-[10px] text-slate-400">{part.text}</p>}
    </div>,
    document.body
  );
}

/** Which enemy hurt the player most, with what, and what would have helped. */
export function ThreatCard({ match, rosterRecords, heroImageMap }: Props) {
  const { lang, tx } = useI18n();
  const report = useMemo(() => computeThreatReport(match, rosterRecords, lang), [match, rosterRecords, lang]);
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    if (!tip) return;
    // The tip is placed in the window, so it would come loose from its icon
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [tip]);
  if (!report) return null;
  const showTip = (target: Element, enemy: ThreatEnemy, part: ThreatPart) => {
    const box = target.getBoundingClientRect();
    setTip({ enemy, part, x: box.left + box.width / 2, top: box.top, bottom: box.bottom });
  };
  const hoverTip = (enemy: ThreatEnemy, part: ThreatPart) => ({
    onPointerEnter: (ev: React.PointerEvent) => {
      if (ev.pointerType === 'mouse') showTip(ev.currentTarget, enemy, part);
    },
    onPointerLeave: (ev: React.PointerEvent) => {
      if (ev.pointerType === 'mouse') setTip(null);
    },
  });
  const { main } = report;
  const verdict = VERDICTS[report.verdict];

  // Every bar shares one scale, so lengths can be compared between enemies and between skills
  const maxBars = Math.max(0.1, ...report.enemies.map((e) => e.healthBars));
  const hits = report.enemies
    .flatMap((e) => e.parts.filter((p) => p.key !== 'other').map((p) => ({ e, p, bars: barsOf(e, p) })))
    .sort((a, b) => b.bars - a.bars);
  const maxHit = Math.max(0.1, hits[0]?.bars ?? 0);
  const barsText = (n: number) => tx(`体力${n.toFixed(1)}本分`, `${n.toFixed(1)} health bars`);

  const enemyRow = (e: ThreatEnemy) => {
    const segments = [...e.parts].sort(
      (a, b) => KIND_ORDER.indexOf(kindOf(a)) - KIND_ORDER.indexOf(kindOf(b)) || b.damage - a.damage
    );
    return (
      <details key={`${match.id}-${e.heroId}`} className="group/enemy rounded-md bg-dl-panel/70 border border-dl-border">
        <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-2 py-2 flex items-center gap-2">
          <HeroIcon heroId={e.heroId} heroName={e.name} heroImageMap={heroImageMap} size="md" />
          <span className="min-w-0 flex-1 space-y-1">
            <span className="flex items-center justify-between gap-x-2 text-[11px]">
              <span className="font-bold text-white truncate">{e.name}</span>
              <span
                className="flex shrink-0 items-center gap-0.5 text-dl-danger"
                role="img"
                aria-label={tx(`${e.kills}回倒された`, `Killed you ${e.kills} times`)}
                title={tx(`${e.kills}回倒された`, `Killed you ${e.kills} times`)}
              >
                {e.kills > 6 ? (
                  <>
                    <Skull className="w-3.5 h-3.5" />
                    <span className="font-bold text-slate-200">×{e.kills}</span>
                  </>
                ) : (
                  Array.from({ length: e.kills }, (_, i) => <Skull key={i} className="w-3.5 h-3.5" />)
                )}
              </span>
            </span>
            <span className="relative block h-6" role="img" aria-label={`${e.name}: ${barsText(e.healthBars)}`}>
              {/* One line per full health bar of the player */}
              <span className="absolute inset-0 rounded bg-dl-bg/70" />
              {Array.from({ length: Math.ceil(maxBars) - 1 }, (_, i) => (
                <span key={i} className="absolute inset-y-0 w-px bg-dl-border" style={{ left: `${(100 * (i + 1)) / maxBars}%` }} />
              ))}
              <span className="absolute inset-y-0.5 left-0 flex gap-0.5" style={{ width: `${(100 * e.healthBars) / maxBars}%` }}>
                {segments.map((p) => (
                  <span
                    key={p.key}
                    {...hoverTip(e, p)}
                    className="@container min-w-0 hover:brightness-125 basis-0 rounded-sm flex items-center justify-center overflow-hidden"
                    style={{ flexGrow: p.damage, backgroundColor: KINDS[kindOf(p)].color }}
                  >
                    {/* The icon shows only where it fits */}
                    <span className="hidden @min-[18px]:block">
                      <PartIcon part={p} className="w-4 h-4" />
                    </span>
                  </span>
                ))}
              </span>
            </span>
          </span>
          <ChevronDown className="w-4 h-4 shrink-0 text-slate-400 transition group-open/enemy:rotate-180" />
        </summary>
        <ul className="px-2 pb-2.5 space-y-2">
          {e.parts
            .filter((p) => p.pct >= 1)
            .map((p) => (
              <li key={p.key} className="flex items-start gap-2 text-[11px] leading-relaxed">
                <span
                  className="w-9 h-9 shrink-0 flex items-center justify-center rounded-md"
                  style={{ backgroundColor: KINDS[kindOf(p)].color }}
                >
                  <PartIcon part={p} className="w-6 h-6" />
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex justify-between gap-2">
                    <span className="font-bold text-slate-100">{p.label}</span>
                    <span className="shrink-0 text-slate-300">{barsText(barsOf(e, p))}</span>
                  </span>
                  <span className="block h-2 rounded-sm bg-dl-bg/70">
                    <span
                      className="block h-full rounded-r-sm"
                      style={{ width: `${(100 * barsOf(e, p)) / maxHit}%`, backgroundColor: KINDS[kindOf(p)].color }}
                    />
                  </span>
                  {p.text && <span className="block text-[10px] text-slate-400">{p.text}</span>}
                </span>
              </li>
            ))}
        </ul>
      </details>
    );
  };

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
        <div className="pt-2.5 space-y-3">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-white">{tx('いちばん痛かった攻撃', 'What hurt the most')}</p>
            <ol className="grid grid-cols-3 gap-1.5">
              {hits.slice(0, 3).map(({ e, p }) => (
                <li key={`${e.heroId}-${p.key}`} className="min-w-0 flex">
                  {/* A tap or the keyboard shows the same details as hovering */}
                  <button
                    type="button"
                    {...hoverTip(e, p)}
                    onClick={(ev) => showTip(ev.currentTarget, e, p)}
                    onBlur={() => setTip(null)}
                    className="min-w-0 w-full cursor-pointer rounded-md bg-dl-panel/70 border border-dl-border hover:border-slate-500 px-1.5 py-2 flex flex-col items-center gap-1.5 text-center"
                  >
                    <span className="relative">
                      <span
                        className="w-11 h-11 flex items-center justify-center rounded-lg"
                        style={{ backgroundColor: KINDS[kindOf(p)].color }}
                      >
                        <PartIcon part={p} className="w-8 h-8" />
                      </span>
                      <HeroIcon
                        heroId={e.heroId}
                        heroName={e.name}
                        heroImageMap={heroImageMap}
                        size="sm"
                        className="absolute -bottom-1 -right-3 pointer-events-none"
                      />
                    </span>
                    <span className="w-full text-[10px] leading-tight">
                      <span className="block text-slate-400">{e.name}</span>
                      <span className="block font-bold text-slate-100">{p.label}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-white">{tx('敵ごとの合計', 'Total from each enemy')}</p>
            <ul className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-300">
              {KIND_ORDER.filter((k) => report.enemies.some((e) => e.parts.some((p) => kindOf(p) === k))).map((k) => (
                <li key={k} className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: KINDS[k].color }} />
                  {tx(KINDS[k].ja, KINDS[k].en)}
                </li>
              ))}
              <li className="flex items-center gap-1">
                <Skull className="w-3 h-3 text-dl-danger" />
                {tx('倒された回数', 'Times they killed you')}
              </li>
            </ul>
            <p className="text-[10px] text-slate-400">
              {tx(
                'バーが長いほど痛かった相手です。縦線1つ分が、あなたの体力満タン1本分。敵を押すと、攻撃の名前と説明が開きます。',
                'Longer bar, more damage. Each vertical line is one of your full health bars. Tap an enemy for the name and details of each attack.'
              )}
            </p>
            {report.enemies.map(enemyRow)}
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            {tx(
              'ダメージは試合データの実際の値です。原因の判定は、対策アイテムを買った時刻と、倒された時の人数・場所からの推定です。スキルを避けたかどうかはデータに残りません。',
              'Damage is taken directly from the match data. The cause is an estimate from when you bought protection and from the numbers and place at each death. The data does not record dodged skills.'
            )}
          </p>
        </div>
      </details>
      {tip && <AttackTip tip={tip} damageText={barsText(barsOf(tip.enemy, tip.part))} />}
    </section>
  );
}
