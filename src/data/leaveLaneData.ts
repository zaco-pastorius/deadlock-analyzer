/**
 * 「レーンを離れて行くべきか」の判断手順と、損得の計算。
 *
 * タワーのソウル（Guardian 1,375 / Walker 3,675）はゲームデータ（2026-12-25）と実戦データで照合済み。
 * ソウルの分配率は macroGuideData.ts の SOUL_SHARING_TIERS と同じ値を使う。
 */
import { SOUL_SHARING_TIERS } from './macroGuideData';
import { getWaveSouls, type LocalizedText, type ObjectiveWorthSpec } from './objectiveDetailData';

export const LEAVE_LANE_RISKS: { title: LocalizedText; body: LocalizedText }[] = [
  {
    title: { ja: 'ウェーブのソウル', en: 'Wave souls' },
    body: {
      ja: 'ウェーブは30秒ごとに来る。ただし、2人レーンで味方が残って取りきれば、チームの損は1割もない。自分の取り分が減るだけで済む。',
      en: 'A wave arrives every 30 seconds. But in a duo lane, if your partner stays and clears it, the team loses under 10%. Only your own share drops.',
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

export const LEAVE_LANE_CHECKS: { question: LocalizedText; ifNo: LocalizedText; required: boolean }[] = [
  {
    question: { ja: 'ウェーブを敵のタワーまで押したか', en: 'Is your wave pushed to the enemy tower?' },
    ifNo: {
      ja: '行かない。先に押す。押さずに離れると、敵の兵隊がこちらのタワーに着いて削り始める。',
      en: 'Do not go. Push first, or enemy troopers will reach your tower and start hitting it.',
    },
    required: true,
  },
  {
    question: { ja: '敵が何人、どこにいるか分かるか', en: 'Do you know how many enemies are where?' },
    ifNo: {
      ja: '行かない。マップに2人以上映っていないなら、目的地で待たれているつもりで動く。',
      en: 'Do not go. If two or more are missing from the map, assume they are waiting at the objective.',
    },
    required: true,
  },
  {
    question: { ja: 'レーンに味方が残るか', en: 'Is a teammate staying in your lane?' },
    ifNo: {
      ja: '次のウェーブまでに戻れる距離だけ行く。橋バフなら近いので行けるが、壺や遠い裂け目はやめておく。',
      en: 'Only go as far as you can return from before the next wave. A nearby bridge buff is fine; skip the Urn or a distant Rift.',
    },
    required: false,
  },
  {
    question: { ja: '取ったあと、何をするか決まっているか', en: 'Do you know what you will do after taking it?' },
    ifNo: {
      ja: '壺だけは、届けた時点で得が決まるので行ってよい。橋バフ・裂け目・ミッドボスは、その後に攻めないと元が取れない。',
      en: 'Only the Urn pays in full on delivery. Bridge buffs, the Rift and the Mid Boss need a push afterwards to be worth it.',
    },
    required: false,
  },
];

export const LEAVE_LANE_SUMMARY: LocalizedText = {
  ja: '最初の2つが「はい」なら行ってよい。どちらかが「いいえ」なら、報酬が何でも行かない。3と4は、どこまで行くかを決める。',
  en: 'If the first two are "yes", you can go. If either is "no", stay, whatever the reward. Checks 3 and 4 decide how far to go.',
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

export interface LeaveLaneInput {
  objective: ObjectiveWorthSpec;
  minute: number;
  missedWaves: number;
  /** レーンに残った味方がウェーブを取りきる */
  partnerStays: boolean;
  towerLost: TowerLossKey;
}

export interface LeaveLaneResult {
  you: number;
  team: number;
}

/** 行った場合と残った場合の差。まだ出ていない時間は null */
export function getLeaveLaneResult(input: LeaveLaneInput): LeaveLaneResult | null {
  const gain = input.objective.soulsPerReceiver(input.minute);
  const teamGain = input.objective.teamSouls(input.minute);
  if (gain === null || teamGain === null) return null;

  const [solo, duo] = SOUL_SHARING_TIERS;
  const missed = getWaveSouls(input.minute) * input.missedWaves;
  const yourShare = input.partnerStays ? duo.perPlayerPct : solo.perPlayerPct;
  const teamShare = input.partnerStays ? duo.teamTotalPct - solo.teamTotalPct : solo.teamTotalPct;
  const tower = TOWER_LOSS_OPTIONS.find((option) => option.key === input.towerLost)!.souls;

  return {
    you: Math.round(gain - (missed * yourShare) / 100),
    team: Math.round(teamGain - (missed * teamShare) / 100 - tower),
  };
}

export function getLeaveLaneVerdict(result: LeaveLaneResult): LocalizedText {
  if (result.team <= 0) {
    return {
      ja: 'チームは赤字。行かずに、レーンとタワーを守るほうがよい。',
      en: 'Your team loses souls. Stay and protect the lane and tower.',
    };
  }
  if (result.you < 0) {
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
