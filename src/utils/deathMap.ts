import type { MapSpot, MatchDeathEvent, MatchRecord } from '../types/deadlock';
import { DEEP, phaseOf, type Phase } from './matchCoaching';
import { NEAR_M, UNITS_PER_M } from './objectives';

type Lang = 'ja' | 'en';

/** Half the width of the map image, in game units. This, the image and the lanes come from `/v1/assets/map`: check them when the map changes. */
export const MAP_RADIUS = 10752;
/** The game's own minimap, from the same host as the hero and item icons */
export const MAP_IMAGE_URL = 'https://assets-bucket.deadlock-api.com/assets-api-res/images/maps/minimap_midtown_mid.png';

type Point = [number, number];
/** Ziplines seen from the player's own base at the bottom. Each side of the map is the other one turned by 180 degrees. */
const LEFT_LANE: Point[] = [
  [-1472, -10790], [-1760, -9088], [-1776, -7488], [-3840, -6398], [-4992, -5376], [-6528, -4352], [-6912, -3200],
  [-8156, -2448], [-7942, -1280], [-7616, 0], [-7278, 1152], [-6994, 2560], [-5779, 3968], [-5120, 5234],
  [-3196, 6432], [784, 7488], [960, 9616], [1218, 10784],
];
const MID_LANE: Point[] = [
  [-1280, -10774], [-1280, -4352], [-976, -3152], [0, -2560], [128, -1216], [0, 0], [-128, 1216], [0, 2560],
  [976, 3152], [1280, 4352], [1280, 10784],
];
export const LANE_LINES: Record<'left' | 'mid' | 'right', Point[]> = {
  left: LEFT_LANE,
  mid: MID_LANE,
  right: LEFT_LANE.map(([x, y]): Point => [-x, -y]).reverse(),
};

/** The walls of both bases start here */
const BASE_Y = 6900;
/** About the width of a lane with its sidewalks */
const LANE_REACH = 1500;

function distanceToLine(p: MapSpot, line: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const dx = line[i][0] - ax;
    const dy = line[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy));
  }
  return best;
}

/** Where the left lane runs at this height, seen from the own base. The right lane is the same line turned. */
function leftLaneX(y: number): number {
  const i = LEFT_LANE.findIndex(([, ly]) => ly >= y);
  if (i <= 0) return LEFT_LANE[0][0];
  const [ax, ay] = LEFT_LANE[i - 1];
  const [bx, by] = LEFT_LANE[i];
  return ax + ((bx - ax) * (y - ay)) / (by - ay);
}

const ZONES = {
  left: { ja: '左レーン', en: 'Left lane' },
  mid: { ja: '中央レーン', en: 'Mid lane' },
  right: { ja: '右レーン', en: 'Right lane' },
  jungleLeft: { ja: '左のジャングル', en: 'Left jungle' },
  jungleRight: { ja: '右のジャングル', en: 'Right jungle' },
};
const DEPTHS = {
  own: { ja: '自陣側', en: 'your side' },
  middle: { ja: '真ん中', en: 'middle' },
  enemy: { ja: '敵陣側', en: 'enemy side' },
};
export type AreaKey = 'ownBase' | 'enemyBase' | `${keyof typeof ZONES}:${keyof typeof DEPTHS}`;

export function areaOf(p: MapSpot): AreaKey {
  if (p.y <= -BASE_Y) return 'ownBase';
  if (p.y >= BASE_Y) return 'enemyBase';
  const depth = p.y <= -DEEP ? 'own' : p.y >= DEEP ? 'enemy' : 'middle';
  const [lane, distance] = (['left', 'mid', 'right'] as const)
    .map((k) => [k, distanceToLine(p, LANE_LINES[k])] as const)
    .reduce((a, b) => (b[1] < a[1] ? b : a));
  // Beyond an outer lane there are only its own buildings
  if (p.x < leftLaneX(p.y)) return `left:${depth}`;
  if (p.x > -leftLaneX(-p.y)) return `right:${depth}`;
  return `${distance <= LANE_REACH ? lane : p.x < 0 ? 'jungleLeft' : 'jungleRight'}:${depth}`;
}

export function areaLabel(key: AreaKey, lang: Lang): string {
  if (key === 'ownBase') return lang === 'ja' ? '自分の拠点' : 'Your base';
  if (key === 'enemyBase') return lang === 'ja' ? '敵の拠点' : 'Enemy base';
  const [zone, depth] = key.split(':') as [keyof typeof ZONES, keyof typeof DEPTHS];
  return lang === 'ja' ? `${ZONES[zone].ja}の${DEPTHS[depth].ja}` : `${ZONES[zone].en}, ${DEPTHS[depth].en}`;
}

export interface MappedDeath extends MatchDeathEvent {
  id: string;
  /** Order within its match, from 1. Deaths without a place still count. */
  no: number;
  match: MatchRecord;
  spot: MapSpot;
  area: AreaKey;
  phase: Phase;
  /** No living teammate near. false also when that is unknown. */
  alone: boolean;
  killerDistanceM: number | null;
}

export function mapDeaths(matches: MatchRecord[]): MappedDeath[] {
  return matches.flatMap((match) =>
    (match.deathEvents ?? []).flatMap((d, i) => {
      if (!d.spot) return [];
      return {
        ...d,
        id: `${match.id}-${i}`,
        no: i + 1,
        match,
        spot: d.spot,
        area: areaOf(d.spot),
        phase: phaseOf(d.timeS),
        alone: d.alliesNear === 0,
        killerDistanceM: d.killerSpot
          ? Math.round(Math.hypot(d.killerSpot.x - d.spot.x, d.killerSpot.y - d.spot.y) / UNITS_PER_M)
          : null,
      };
    })
  );
}

/** The player's loaded matches that can go on one map. */
export function matchesForMap(match: MatchRecord, loaded: MatchRecord[]): MatchRecord[] {
  if (!match.accountId) return [];
  return loaded.filter((m) => m.accountId === match.accountId && (m.deathEvents?.some((d) => d.spot) ?? false));
}

export interface AreaCount {
  key: AreaKey;
  total: number;
  alone: number;
  phases: Record<Phase, number>;
}

/** Most deaths first. */
export function countAreas(deaths: MappedDeath[]): AreaCount[] {
  const areas = new Map<AreaKey, AreaCount>();
  for (const d of deaths) {
    const a = areas.get(d.area) ?? { key: d.area, total: 0, alone: 0, phases: { early: 0, mid: 0, late: 0 } };
    a.total++;
    if (d.alone) a.alone++;
    a.phases[d.phase]++;
    areas.set(d.area, a);
  }
  return [...areas.values()].sort((a, b) => b.total - a.total);
}

export interface DeathMapNote {
  id: 'few' | 'deepAlone' | 'alone' | 'sameArea' | 'ownSide' | 'spread';
  title: string;
  next: string | null;
}

/** The one thing the places have in common. */
export function describeDeaths(deaths: MappedDeath[], lang: Lang): DeathMapNote {
  const ja = lang === 'ja';
  const n = deaths.length;
  if (n < 3) {
    return {
      id: 'few',
      title: ja ? `デスは${n}回だけなので、場所の傾向は出ません` : `Only ${n} death${n === 1 ? '' : 's'}, too few to show a pattern`,
      next: null,
    };
  }
  const known = deaths.filter((d) => d.alliesNear !== undefined).length;
  const alone = deaths.filter((d) => d.alone).length;
  const deepAlone = deaths.filter((d) => d.alone && d.spot.y >= DEEP).length;
  const ownSide = deaths.filter((d) => d.spot.y <= -DEEP).length;
  const top = countAreas(deaths)[0];

  // Deaths with unknown neighbors say nothing about being alone, so they are left out of that share
  const ofJa = known === n ? `${n}回中` : `周りの人数が分かる${known}回中`;
  const ofEn = known === n ? `${n}` : `the ${known} deaths with known surroundings`;

  if (deepAlone >= 2 && deepAlone >= known * 0.25) {
    return {
      id: 'deepAlone',
      title: ja
        ? `${ofJa}${deepAlone}回は、敵陣側で近くに味方がいない時`
        : `${deepAlone} of ${ofEn} came on the enemy side with no teammate near`,
      next: ja
        ? '敵陣側でウェーブを押したら、奥へ進む前に味方の位置を見る。近くにいなければ、真ん中まで戻る。'
        : 'After pushing a wave on the enemy side, check where your teammates are. If nobody is near, go back to the middle.',
    };
  }
  if (alone >= 3 && alone >= known * 0.5) {
    return {
      id: 'alone',
      title: ja ? `${ofJa}${alone}回は、近くに味方がいない時` : `${alone} of ${ofEn} came with no teammate near`,
      next: ja
        ? 'レーンを移る時は、味方が1人いる側を選ぶ。1人になる時は、敵の位置が見えている間だけにする。'
        : 'When you change lanes, pick the side with a teammate. Be on your own only while you can see where the enemies are.',
    };
  }
  if (top.total >= 3 && top.total >= n * 0.35) {
    const area = areaLabel(top.key, lang);
    return {
      id: 'sameArea',
      title: ja ? `${n}回中${top.total}回が同じ場所（${area}）` : `${top.total} of ${n} in the same place (${area})`,
      next: ja
        ? 'そこで1回倒されたら、次に近づくのは味方と一緒の時だけにする。'
        : 'Once you have died there, go back only together with a teammate.',
    };
  }
  if (ownSide >= 3 && ownSide >= n * 0.5) {
    return {
      id: 'ownSide',
      title: ja ? `${n}回中${ownSide}回が自陣側` : `${ownSide} of ${n} on your own side`,
      next: ja
        ? '攻め込まれてからの戦いが多い形です。守る時は1人で止めようとせず、味方が着くまでタワーの後ろで待つ。'
        : 'Most fights came to you. When defending, wait behind your tower until teammates arrive instead of holding alone.',
    };
  }
  return {
    id: 'spread',
    title: ja ? '決まった場所には偏っていません' : 'No single place stands out',
    next: ja
      ? '場所よりも、倒された時の状況を「良い点・改善点」で確認してください。'
      : 'The situation matters more than the place here. See “Good & to fix”.',
  };
}

export { NEAR_M };
