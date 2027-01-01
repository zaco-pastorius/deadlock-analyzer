import React, { useMemo, useState } from 'react';
import { MapPin, UserX } from 'lucide-react';
import { useI18n } from '../i18n';
import type { MapSpot, MatchRecord } from '../types/deadlock';
import {
  areaLabel,
  countAreas,
  describeDeaths,
  LANE_LINES,
  MAP_IMAGE_URL,
  MAP_RADIUS,
  mapDeaths,
  matchesForMap,
  NEAR_M,
  type AreaKey,
  type MappedDeath,
} from '../utils/deathMap';
import { formatSecondsMMSS } from '../utils/deadlockLogic';
import { heroNameById, type Phase } from '../utils/matchCoaching';
import { HeroIcon } from './DeadlockIcons';

interface Props {
  match: MatchRecord;
  /** Matches already on the page. Only this player's are used. */
  loadedMatches: MatchRecord[];
  heroImageMap?: Record<number, string> | null;
}

/** The colors were checked for color blindness on the gray of the map. */
const PHASES: Record<Phase, { ja: string; en: string; color: string }> = {
  early: { ja: '0〜10分', en: '0–10 min', color: '#3987e5' },
  mid: { ja: '10〜25分', en: '10–25 min', color: '#c98500' },
  late: { ja: '25分〜', en: '25+ min', color: '#d55181' },
};
const PHASE_ORDER = Object.keys(PHASES) as Phase[];
const SIZE = 1000;
const SURFACE = '#0c0e12';
const px = (n: number) => Math.round(((n + MAP_RADIUS) / (2 * MAP_RADIUS)) * SIZE);
const at = (p: MapSpot) => ({ x: px(p.x), y: px(-p.y) });
const SHOWN_AREAS = 6;

/** Where the player died, on the map: this match, or all of the player's loaded matches. */
export function DeathMapCard({ match, loadedMatches, heroImageMap }: Props) {
  const { lang, tx, formatHeroShortName } = useI18n();
  const [scope, setScope] = useState<'one' | 'recent'>('one');
  const [phase, setPhase] = useState<Phase | null>(null);
  const [aloneOnly, setAloneOnly] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [area, setArea] = useState<AreaKey | null>(null);

  const recent = useMemo(() => matchesForMap(match, loadedMatches), [match, loadedMatches]);
  const isRecent = scope === 'recent' && recent.length > 1;
  const all = useMemo(() => mapDeaths(isRecent ? recent : [match]), [isRecent, recent, match]);
  const note = useMemo(() => describeDeaths(all, lang), [all, lang]);
  const shown = all.filter((d) => (!phase || d.phase === phase) && (!aloneOnly || d.alone));
  const areas = countAreas(shown);
  const active = shown.find((d) => d.id === activeId) ?? null;
  // Buildings differ a little between the two sides, so one match shows them as they really stood
  const turned = !isRecent && match.mapTurned === true;

  const clear = () => {
    setPhase(null);
    setAloneOnly(false);
    setActiveId(null);
    setArea(null);
  };
  const near = (d: MappedDeath) =>
    d.alliesNear === undefined || d.enemiesNear === undefined
      ? tx('近くの人数は不明', 'Players near: unknown')
      : tx(`近くに味方${d.alliesNear}人・敵${d.enemiesNear}人`, `Near: allies ${d.alliesNear}, enemies ${d.enemiesNear}`);
  const killer = (d: MappedDeath) =>
    d.killerHeroId ? heroNameById(d.killerHeroId, lang) : tx('タワーや兵士など', 'Tower or troopers');
  const chip = (on: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[12px] font-bold cursor-pointer transition ${
      on ? 'border-dl-spirit bg-dl-spirit/15 text-white' : 'border-dl-border bg-dl-panel/70 text-slate-300 hover:border-slate-500'
    }`;

  const details = (d: MappedDeath) => (
    <span className="min-w-0 flex-1 text-[12px] leading-relaxed">
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-bold text-white">{formatSecondsMMSS(d.timeS)}</span>
        <span className="text-slate-200">{areaLabel(d.area, lang)}</span>
      </span>
      <span className="block text-slate-400">
        {killer(d)}
        {d.killerDistanceM !== null && tx(`（${d.killerDistanceM}m先）`, ` (${d.killerDistanceM} m away)`)}
      </span>
      <span className="block text-slate-400">{near(d)}</span>
    </span>
  );
  const killerIcon = (d: MappedDeath) =>
    d.killerHeroId ? (
      <HeroIcon heroId={d.killerHeroId} heroName={killer(d)} heroImageMap={heroImageMap} size="sm" />
    ) : (
      <span className="w-7 h-7 shrink-0" />
    );

  return (
    <section id="match-death-map" className="rounded-lg bg-dl-card border border-dl-border p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-read font-bold text-white">
          <MapPin className="w-3.5 h-3.5 shrink-0 text-dl-amber" />
          {tx('倒された場所', 'Where you died')}
        </h4>
        {recent.length > 1 && (
          <div className="flex gap-1" role="group" aria-label={tx('対象の試合', 'Matches shown')}>
            {(['one', 'recent'] as const).map((s) => (
              <button
                key={s}
                id={`death-map-${s}`}
                type="button"
                aria-pressed={(s === 'recent') === isRecent}
                onClick={() => {
                  setScope(s);
                  clear();
                }}
                className={chip((s === 'recent') === isRecent)}
              >
                {s === 'one' ? tx('この試合', 'This match') : tx(`直近${recent.length}試合`, `Last ${recent.length} matches`)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="text-[12px] leading-relaxed text-slate-300">
        <p className="text-read font-bold text-white">{note.title}</p>
        {note.next && (
          <p>
            <span className="font-bold text-dl-amber">{tx('次の試合: ', 'Next match: ')}</span>
            {note.next}
          </p>
        )}
      </div>

      {all.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx('絞り込み', 'Filter')}>
            {PHASE_ORDER.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={phase === k}
                onClick={() => {
                  setPhase(phase === k ? null : k);
                  // The chosen area may leave the list, and with it the button that clears it
                  setArea(null);
                }}
                className={chip(phase === k)}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PHASES[k].color }} />
                {tx(PHASES[k].ja, PHASES[k].en)}
                <span className="font-normal text-slate-400">{all.filter((d) => d.phase === k).length}</span>
              </button>
            ))}
            <button type="button" aria-pressed={aloneOnly} onClick={() => {
                setAloneOnly(!aloneOnly);
                setArea(null);
              }}
              className={chip(aloneOnly)}
            >
              <span className="w-2.5 h-2.5 rounded-full border-2 border-slate-200" />
              {tx('近くに味方なし', 'No teammate near')}
              <span className="font-normal text-slate-400">{all.filter((d) => d.alone).length}</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-3 items-start">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="w-full max-w-[520px] mx-auto rounded-md bg-dl-bg select-none"
              role="group"
              aria-label={tx('倒された場所のマップ。下が自分の拠点', 'Map of your deaths. Your base is at the bottom')}
            >
              {/* The game's image is black on clear: this turns its streets gray, so that they stand out from the buildings */}
              <filter id="death-map-streets" colorInterpolationFilters="sRGB">
                <feColorMatrix values="0 0 0 0 0.17  0 0 0 0 0.2  0 0 0 0 0.25  0 0 0 1.4 0" />
              </filter>
              <image
                href={MAP_IMAGE_URL}
                width={SIZE}
                height={SIZE}
                filter="url(#death-map-streets)"
                transform={turned ? `rotate(180 ${SIZE / 2} ${SIZE / 2})` : undefined}
              />
              {Object.entries(LANE_LINES).map(([k, line]) => (
                <polyline
                  key={k}
                  points={line.map(([x, y]) => `${px(x)},${px(-y)}`).join(' ')}
                  fill="none"
                  stroke="#94a3b8"
                  strokeOpacity={0.35}
                  strokeWidth={5}
                  strokeDasharray="4 12"
                  strokeLinecap="round"
                />
              ))}
              <text x={30} y={60} fill="#f87171" fontSize={34} fontWeight={700}>
                {tx('↑ 敵の拠点', '↑ Enemy base')}
              </text>
              <text x={30} y={965} fill="#4ade80" fontSize={34} fontWeight={700}>
                {tx('↓ 自分の拠点', '↓ Your base')}
              </text>
              {active?.killerSpot && (
                <g pointerEvents="none">
                  <line
                    x1={at(active.killerSpot).x}
                    y1={at(active.killerSpot).y}
                    x2={at(active.spot).x}
                    y2={at(active.spot).y}
                    stroke="#f87171"
                    strokeWidth={5}
                  />
                  <circle cx={at(active.killerSpot).x} cy={at(active.killerSpot).y} r={10} fill="#f87171" stroke={SURFACE} strokeWidth={4} />
                </g>
              )}
              {[...shown]
                // The chosen one is drawn last, on top
                .sort((a, b) => Number(a.id === activeId) - Number(b.id === activeId))
                .map((d) => {
                  const p = at(d.spot);
                  const isActive = d.id === activeId;
                  const r = (isRecent ? 14 : 25) + (isActive ? 6 : 0);
                  const color = PHASES[d.phase].color;
                  return (
                    <g
                      key={d.id}
                      data-death={d.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${formatSecondsMMSS(d.timeS)} ${areaLabel(d.area, lang)} · ${killer(d)} · ${near(d)}`}
                      className="cursor-pointer outline-none"
                      opacity={area && d.area !== area ? 0.2 : 1}
                      onClick={() => setActiveId(d.id)}
                      onFocus={() => setActiveId(d.id)}
                      onPointerEnter={(ev) => ev.pointerType === 'mouse' && setActiveId(d.id)}
                    >
                      <circle cx={p.x} cy={p.y} r={isRecent ? 24 : 40} fill="transparent" />
                      <circle cx={p.x} cy={p.y} r={r + 4} fill={isActive ? '#ffffff' : SURFACE} />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={d.alone ? r - 4 : r}
                        fill={d.alone ? SURFACE : color}
                        stroke={d.alone ? color : 'none'}
                        strokeWidth={d.alone ? 8 : 0}
                      />
                      {!isRecent && (
                        <text x={p.x} y={p.y + 10} textAnchor="middle" fill="#ffffff" fontSize={28} fontWeight={700}>
                          {d.no}
                        </text>
                      )}
                    </g>
                  );
                })}
            </svg>

            {isRecent ? (
              <div className="space-y-2">
                <div id="death-map-detail" className="min-h-[84px] rounded-md bg-dl-panel/70 border border-dl-border px-2 py-1.5 flex items-center gap-2">
                  {active ? (
                    <>
                      {killerIcon(active)}
                      <span className="min-w-0 flex-1">
                        {details(active)}
                        <span className="block text-[11px] text-slate-400">
                          {active.match.date} · {formatHeroShortName(active.match.hero)}
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="text-[12px] text-slate-400">{tx('点を押すと、その時の状況が出ます。', 'Tap a dot to see what happened.')}</span>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {areas.slice(0, SHOWN_AREAS).map((a) => (
                    <li key={a.key}>
                      <button
                        type="button"
                        aria-pressed={area === a.key}
                        onClick={() => setArea(area === a.key ? null : a.key)}
                        className={`w-full cursor-pointer rounded-md border px-2 py-1.5 text-left text-[12px] space-y-1 ${
                          area === a.key ? 'border-dl-spirit bg-dl-spirit/10' : 'border-dl-border bg-dl-panel/70 hover:border-slate-500'
                        }`}
                      >
                        <span className="flex justify-between gap-2">
                          <span className="font-bold text-slate-100">{areaLabel(a.key, lang)}</span>
                          <span className="shrink-0 text-slate-300">
                            {tx(`${a.total}回`, `${a.total}`)}
                            {a.alone > 0 && (
                              <span className="text-slate-400">{tx(`（味方なし${a.alone}）`, ` (${a.alone} alone)`)}</span>
                            )}
                          </span>
                        </span>
                        <span className="flex gap-0.5 h-1.5" style={{ width: `${(100 * a.total) / areas[0].total}%` }}>
                          {PHASE_ORDER.filter((k) => a.phases[k] > 0).map((k) => (
                            <span key={k} className="rounded-sm" style={{ flexGrow: a.phases[k], backgroundColor: PHASES[k].color }} />
                          ))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ol className="space-y-1.5">
                {shown.map((d) => (
                  <li key={d.id}>
                    <button
                      type="button"
                      aria-pressed={d.id === activeId}
                      onClick={() => setActiveId(d.id === activeId ? null : d.id)}
                      className={`w-full cursor-pointer rounded-md border px-2 py-1.5 flex items-center gap-2 text-left ${
                        d.id === activeId ? 'border-dl-spirit bg-dl-spirit/10' : 'border-dl-border bg-dl-panel/70 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center text-[11px] font-bold text-white"
                        style={{ borderColor: PHASES[d.phase].color, backgroundColor: d.alone ? SURFACE : PHASES[d.phase].color }}
                      >
                        {d.no}
                      </span>
                      {killerIcon(d)}
                      {details(d)}
                      {d.alone && <UserX className="w-3.5 h-3.5 shrink-0 text-dl-amber" aria-label={tx('近くに味方なし', 'No teammate near')} />}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
          {shown.length === 0 && <p className="text-[12px] text-slate-400">{tx('当てはまるデスはありません。', 'No deaths match.')}</p>}
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {tx(
              `輪だけの点は、約${NEAR_M}m以内に生きている味方がいなかったデスです。${
                isRecent
                  ? 'どの試合も自分の拠点が下になるよう向きをそろえているため、左右のレーン名は試合ごとに変わります。'
                  : '自分の拠点が下になる向きで表示しています。赤い線は、選んだデスで倒した敵がいた場所です。'
              }地下や建物の階の違いは表せません。`,
              `Hollow dots are deaths with no living teammate within about ${NEAR_M} m. ${
                isRecent
                  ? 'Every match is turned so that your base is at the bottom, so left and right are different named lanes from match to match.'
                  : 'Your base is at the bottom. The red line shows where the killer stood for the chosen death.'
              } Tunnels and floors inside buildings are not shown.`
            )}
          </p>
        </>
      )}
    </section>
  );
}
