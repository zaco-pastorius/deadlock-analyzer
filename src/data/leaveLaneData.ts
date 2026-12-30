/**
 * 「レーンを離れて行くべきか」の判断手順と、損得の計算。
 *
 * タワーのソウル（Guardian 1,375 / Walker 3,675）はゲームデータ（2026-12-25）と実戦データで照合済み。
 * 壺・裂け目・ミッドボスのソウルも、2026-12-20 の実戦データの受取額と照合済み。
 * ソウルの分配率は macroGuideData.ts の SOUL_SHARING_TIERS と同じ値を使う。
 */
import { SOUL_SHARING_TIERS } from './macroGuideData';
import { getWaveSouls, type LocalizedText, type ObjectiveWorthSpec } from './objectiveDetailData';

export const LEAVE_LANE_RISKS: { title: LocalizedText; body: LocalizedText }[] = [
  {
    title: { ja: 'ウェーブのソウル', en: 'Wave souls' },
    body: {
      ja: 'ウェーブは30秒ごとに来る（20分からは25秒、35分からは20秒）。ただし、2人レーンで味方が残って取りきれば、チームの損は1割もない。自分の取り分が減るだけで済む。',
      en: 'A wave arrives every 30 seconds (25 from 20:00, 20 from 35:00). But in a duo lane, if your partner stays and clears it, the team loses under 10%. Only your own share drops.',
    },
  },
  {
    title: { ja: 'タワー', en: 'Your tower' },
    body: {
      ja: 'いちばん痛い損。Guardianを折られると敵チームに1,375ソウル、Walkerなら3,675ソウルと装備1枠が入る。Guardian1本だけで、10分の壺（950）より大きい。',
      en: 'The most painful loss. A Guardian gives the enemy team 1,375 souls; a Walker gives 3,675 and an item slot. One Guardian alone outweighs the 10:00 Urn (950).',
    },
  },
  {
    title: { ja: '道中でのデス', en: 'Dying on the way' },
    body: {
      ja: '復活するまで何も取れず、持っている非確定ソウルも落とす。しかも、その間は味方が少ない人数で戦うことになる。',
      en: 'You earn nothing until you respawn, you drop your unsecured souls, and your team has to fight short-handed.',
    },
  },
];

export const LEAVE_LANE_CHECKS: {
  situation: LocalizedText;
  decision: LocalizedText;
  reason: LocalizedText;
  /** 当てはまったら、報酬に関係なく行かない */
  blocking: boolean;
}[] = [
  {
    situation: { ja: 'まだウェーブを押し終えていない', en: 'Your wave is not pushed yet' },
    decision: { ja: '行かない', en: 'Stay' },
    reason: {
      ja: '敵のタワーまで押すのが先。押さずに離れると、敵の兵隊がこちらのタワーに着いて削り始める。',
      en: 'Push it to the enemy tower first. Otherwise enemy troopers reach your tower and start hitting it.',
    },
    blocking: true,
  },
  {
    situation: { ja: '敵が2人以上、マップに映っていない', en: 'Two or more enemies are missing from the map' },
    decision: { ja: '行かない', en: 'Stay' },
    reason: {
      ja: '目的地や道中で待たれているかもしれない。見えるまでレーンを続ける。',
      en: 'They may be waiting at the objective or on the way. Keep laning until they show up.',
    },
    blocking: true,
  },
  {
    situation: { ja: '自分が離れると、レーンに誰もいなくなる', en: 'Nobody would be left in your lane' },
    decision: { ja: '近くだけ行く', en: 'Stay close' },
    reason: {
      ja: '次のウェーブまでに戻れる橋バフなら行ってよい。壺や遠い裂け目はやめておく。',
      en: 'A bridge buff is fine if you can return before the next wave. Skip the Urn or a distant Rift.',
    },
    blocking: false,
  },
  {
    situation: { ja: '取ったあとに攻める予定がない', en: 'You have no push planned afterwards' },
    decision: { ja: '壺だけ行く', en: 'Urn only' },
    reason: {
      ja: '壺は届けた時点で得になる。橋バフ・裂け目・ミッドボスは、そのあと攻めないと元が取れない。',
      en: 'The Urn pays on delivery. Bridge buffs, the Rift and the Mid Boss need a push afterwards to be worth it.',
    },
    blocking: false,
  },
];

export const LEAVE_LANE_SUMMARY: LocalizedText = {
  ja: '1か2に当てはまるなら、報酬が何でも行かない。どちらにも当てはまらなければ行ってよい。3と4は、何を取りに行くかを決めるために見る。',
  en: 'If 1 or 2 applies, stay, whatever the reward. If neither does, you can go. Use 3 and 4 to choose what to go for.',
};

export const LEAVE_LANE_ALTERNATIVE: LocalizedText = {
  ja: '行かないと決めるのも正解の1つ。敵が何人もオブジェクトに集まっているなら、自分のレーンは手薄になっている。ウェーブを押してタワーを削れば、取られた分を取り返せる。いちばん損なのは、迷って途中まで行き、何も取らずに戻ること。',
  en: 'Staying is a valid answer too. If several enemies are at the objective, your lane is thinly defended, so push the wave and hit the tower to win back what you gave up. The worst choice is walking halfway and coming back with nothing.',
};

export const LEAVE_LANE_BY_TIME: { time: LocalizedText; body: LocalizedText }[] = [
  {
    time: { ja: '8分まで', en: 'Before 8:00' },
    body: {
      ja: '基本は残る。離れるのは、押し終えたあとの橋バフと近くのキャンプくらい。',
      en: 'Stay by default. Leave only for a bridge buff or a nearby camp after pushing.',
    },
  },
  {
    time: { ja: '8〜15分', en: '8:00–15:00' },
    body: {
      ja: '2人レーンなら1人が残り、1人が動く。2人とも離れるのは、タワーを取れるときだけ。',
      en: 'In a duo lane, one stays and one moves. Both leave only when it wins a tower.',
    },
  },
  {
    time: { ja: '15分から', en: 'From 15:00' },
    body: {
      ja: '動くのが基本。ただし、毎回ウェーブを押してから集まる。ミッドボスは全員で行く価値がある。',
      en: 'Moving is the default, but push a wave before every grouping. The Mid Boss is worth sending everyone.',
    },
  },
];

export const TOWER_LOSS_OPTIONS = [
  { key: 'none', label: { ja: '折られない', en: 'None' }, souls: 0 },
  { key: 'guardian', label: { ja: 'Guardian', en: 'Guardian' }, souls: 1375 },
  { key: 'walker', label: { ja: 'Walker', en: 'Walker' }, souls: 3675 },
] as const;

export type TowerLossKey = (typeof TOWER_LOSS_OPTIONS)[number]['key'];

export const MISSED_WAVE_OPTIONS = [0, 1, 2, 3, 4] as const;

/** 自分のレーンのほかに、味方が全員いなくなるレーンの数 */
export const OTHER_EMPTY_LANE_OPTIONS = [0, 1, 2] as const;

/** ミッドボスはチーム全員で行くことが多いので、全レーンが空く前提を初期値にする */
export function getDefaultLaneCoverage(id: ObjectiveWorthSpec['id']): { partnerStays: boolean; otherEmptyLanes: number } {
  return id === 'mid-boss'
    ? { partnerStays: false, otherEmptyLanes: 2 }
    : { partnerStays: true, otherEmptyLanes: 0 };
}

export interface LeaveLaneInput {
  objective: ObjectiveWorthSpec;
  minute: number;
  missedWaves: number;
  /** 自分のレーンに残った味方がウェーブを取りきる */
  partnerStays: boolean;
  otherEmptyLanes: number;
  towerLost: TowerLossKey;
}

export interface LeaveLaneSide {
  reward: number;
  waves: number;
  tower: number;
  total: number;
}

export interface LeaveLaneResult {
  you: LeaveLaneSide;
  team: LeaveLaneSide;
}

function toSide(reward: number, waves: number, tower: number): LeaveLaneSide {
  return { reward, waves, tower, total: reward - waves - tower };
}

/** 取れた場合と、レーンに残って何も取られなかった場合の差。まだ出ていない時間は null */
export function getLeaveLaneResult(input: LeaveLaneInput): LeaveLaneResult | null {
  const gain = input.objective.soulsPerReceiver(input.minute);
  const teamGain = input.objective.teamSouls(input.minute);
  if (gain === null || teamGain === null) return null;

  const [solo, duo] = SOUL_SHARING_TIERS;
  const missed = getWaveSouls(input.minute) * input.missedWaves;
  const yourShare = input.partnerStays ? duo.perPlayerPct : solo.perPlayerPct;
  const ownLaneShare = input.partnerStays ? duo.teamTotalPct - solo.teamTotalPct : solo.teamTotalPct;
  const teamShare = ownLaneShare + input.otherEmptyLanes * solo.teamTotalPct;
  const tower = TOWER_LOSS_OPTIONS.find((option) => option.key === input.towerLost)!.souls;

  return {
    you: toSide(gain, Math.round((missed * yourShare) / 100), 0),
    team: toSide(teamGain, Math.round((missed * teamShare) / 100), tower),
  };
}

export function getLeaveLaneVerdict(result: LeaveLaneResult): LocalizedText {
  if (result.team.total <= 0) {
    return {
      ja: 'ソウルはチーム全体で赤字。ソウル目当てなら、レーンとタワーを守るほうがよい。',
      en: 'Your team loses souls overall. If souls are the goal, stay and protect the lane and tower.',
    };
  }
  if (result.you.total < 0) {
    return {
      ja: 'チームは得だが、自分は損。味方だけで取れるなら残り、人数が足りないときだけ行く。',
      en: 'Good for the team, bad for you. Stay if teammates can take it without you; go only if they need you.',
    };
  }
  return {
    ja: '自分もチームも得。安全に行けるなら行く。',
    en: 'Good for you and the team. Go if the route is safe.',
  };
}
