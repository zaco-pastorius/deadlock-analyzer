/**
 * 橋バフ・ミッドボス・裂け目・壺の詳細データ。
 *
 * 数値は 2026-12-28 に確認。橋バフ、永続バフ、ミッドボスの耐性、キャンプの報酬は
 * ゲームデータ（クライアント 6965, 2026-12-25）と照合済み。
 * ミッドボスの体力・咆哮・クリスタルの落下時間は 2026-11-26 / 29 / 30 の更新内容による。
 * 大型パッチの後は、ここの数値を見直す。
 */
export interface LocalizedText {
  ja: string;
  en: string;
}

/** 「やること → もらえるもの → つまり」の3段で、取る意味を説明する */
export interface ObjectiveValueChain {
  action: LocalizedText;
  rewards: LocalizedText[];
  meaning: LocalizedText;
}

/** レーンを離れて行くとき・やめるときの目安 */
export interface GoOrSkip {
  goWhen: LocalizedText;
  skipWhen: LocalizedText;
}

export type BridgeBuffKey = 'gun' | 'casting' | 'movement' | 'survival';

export interface BridgeBuffEffect {
  label: LocalizedText;
  /** 5:00 時点の値 */
  min: number;
  /** 40:00 時点の値 */
  max: number;
  unit: '' | '%' | 'm/s' | '/s';
  decimals?: number;
}

export interface BridgeBuffSpec {
  key: BridgeBuffKey;
  name: LocalizedText;
  iconUrl: string;
  effects: BridgeBuffEffect[];
  bonus?: LocalizedText;
  bestFor: LocalizedText;
  /** 5:00 時点の強さを、800ソウルのアイテムと比べた説明 */
  comparison: LocalizedText;
  useIt: LocalizedText;
}

const HUD_ICON_BASE = 'https://assets-bucket.deadlock-api.com/assets-api-res/icons/hud/icons';

export const BUFF_SCALE_START_MIN = 5;
export const BUFF_SCALE_END_MIN = 40;
export const BUFF_TIME_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40] as const;

export const BRIDGE_BUFFS: BridgeBuffSpec[] = [
  {
    key: 'gun',
    name: { ja: '銃（Gun）', en: 'Gun' },
    iconUrl: `${HUD_ICON_BASE}/powerup_gun.svg`,
    effects: [
      { label: { ja: '連射速度', en: 'Fire Rate' }, min: 12, max: 35, unit: '%' },
      { label: { ja: '弾数', en: 'Ammo' }, min: 35, max: 70, unit: '%' },
    ],
    bonus: { ja: '取った瞬間に弾が満タンになる', en: 'Reloads your gun on pickup' },
    bestFor: { ja: '銃で戦うキャリー', en: 'Gun carries' },
    comparison: {
      ja: '5:00の時点で、連射速度が Rapid Rounds（800ソウル、+9%）より高い。',
      en: 'At 5:00 it already beats Rapid Rounds (800 souls, +9% Fire Rate).',
    },
    useIt: {
      ja: 'タワーやミッドボスを削る前に取ると、時間を短くできる。',
      en: 'Grab it right before hitting a tower or the Mid Boss to finish faster.',
    },
  },
  {
    key: 'casting',
    name: { ja: 'スキル（Casting）', en: 'Casting' },
    iconUrl: `${HUD_ICON_BASE}/powerup_spirit.svg`,
    effects: [
      { label: { ja: 'スピリットパワー', en: 'Spirit Power' }, min: 15, max: 65, unit: '' },
      { label: { ja: 'クールダウン短縮', en: 'Cooldown Reduction' }, min: 12, max: 20, unit: '%' },
    ],
    bestFor: { ja: 'スキルで戦うヒーロー', en: 'Spirit damage heroes' },
    comparison: {
      ja: '5:00の時点で、Extra Spirit（800ソウル、+10）の1.5個分。',
      en: 'At 5:00 it is worth 1.5 Extra Spirits (800 souls, +10 each).',
    },
    useIt: {
      ja: '効果中にスキルを多く回せるよう、集団戦が始まる直前に取る。',
      en: 'Take it just before a teamfight so you can cycle more abilities while it lasts.',
    },
  },
  {
    key: 'movement',
    name: { ja: '移動（Movement）', en: 'Movement' },
    iconUrl: `${HUD_ICON_BASE}/powerup_movement.svg`,
    effects: [
      { label: { ja: 'スタミナ', en: 'Stamina' }, min: 2, max: 4, unit: '', decimals: 1 },
      { label: { ja: 'スプリント速度', en: 'Sprint Speed' }, min: 1.5, max: 4, unit: 'm/s', decimals: 1 },
      { label: { ja: 'スタミナ回復', en: 'Stamina Regen' }, min: 20, max: 50, unit: '%' },
      { label: { ja: 'ジップライン速度', en: 'Zipline Speed' }, min: 40, max: 80, unit: '%' },
    ],
    bestFor: { ja: 'ガンク役・壺の運び役', en: 'Gankers and Urn runners' },
    comparison: {
      ja: '5:00の時点で、スタミナが Extra Stamina（800ソウル、+1）の2個分。',
      en: 'At 5:00 its Stamina matches two Extra Staminas (800 souls, +1 each).',
    },
    useIt: {
      ja: '別レーンへの奇襲、サイドのウェーブ回収、壺運びに使う。',
      en: 'Use it to gank another lane, catch a side wave, or run the Urn.',
    },
  },
  {
    key: 'survival',
    name: { ja: '耐久（Survival）', en: 'Survival' },
    iconUrl: `${HUD_ICON_BASE}/powerup_survival.svg`,
    effects: [
      { label: { ja: '最大HP', en: 'Max Health' }, min: 200, max: 750, unit: '' },
      { label: { ja: 'HP回復', en: 'Health Regen' }, min: 4, max: 40, unit: '/s' },
    ],
    bestFor: { ja: '前に出る役', en: 'Frontliners' },
    comparison: {
      ja: '5:00の時点で、Extra Health（800ソウル、HP +210）とほぼ同じ。',
      en: 'At 5:00 it roughly equals an Extra Health (800 souls, +210 Health).',
    },
    useIt: {
      ja: '削り合いに強い。帰らずにレーンへ残りたいときにも役立つ。',
      en: 'Strong in drawn-out trades, and lets you stay on the map instead of recalling.',
    },
  },
];

export const BRIDGE_BUFF_VALUE: ObjectiveValueChain = {
  action: {
    ja: '出た瞬間に橋へ行き、ヘビーメレーを1発当てる。',
    en: 'Be at the bridge when it spawns and land one heavy melee.',
  },
  rewards: [
    { ja: '取った人だけが2分40秒強くなる。ソウルは入らない', en: 'Only the player who takes it gets stronger, for 2:40. It pays no souls' },
  ],
  meaning: {
    ja: '800ソウルのアイテム1〜2個分を、タダで2分40秒借りられる。その間に戦う、タワーを削る、ガンクするのどれかをしないと、取った意味がない。',
    en: 'You borrow one or two 800-soul items for free for 2:40. It only pays off if you fight, hit a tower or gank during that window.',
  },
};

export const BRIDGE_BUFF_DECISION: GoOrSkip = {
  goWhen: {
    ja: '出る前にウェーブを押し終えていて、直後に戦うかタワーを攻める予定があるとき。サイドレーンからは近いので、離れる時間が短く、リスクは小さい。',
    en: 'Your wave is already pushed and you plan to fight or hit a tower right after. It is close to the side lanes, so the trip is short and low risk.',
  },
  skipWhen: {
    ja: 'ウェーブが自分のタワー側に来ているとき、または橋で敵2人を1人で相手にすることになるとき。',
    en: 'The wave is on your side of the lane, or you would face two enemies alone at the bridge.',
  },
};

/** 橋バフの効果は 5:00 から 40:00 まで時間に比例して伸びる */
export function getBridgeBuffValue(effect: BridgeBuffEffect, minute: number): number {
  const clamped = Math.min(BUFF_SCALE_END_MIN, Math.max(BUFF_SCALE_START_MIN, minute));
  const ratio = (clamped - BUFF_SCALE_START_MIN) / (BUFF_SCALE_END_MIN - BUFF_SCALE_START_MIN);
  return effect.min + (effect.max - effect.min) * ratio;
}

export function formatBridgeBuffValue(effect: BridgeBuffEffect, minute: number): string {
  const value = getBridgeBuffValue(effect, minute);
  const text = effect.decimals
    ? value.toFixed(effect.decimals).replace(/\.0$/, '')
    : String(Math.round(value));
  const unit = effect.unit === 'm/s' ? ' m/s' : effect.unit;
  return `+${text}${unit}`;
}

export const BRIDGE_BUFF_RULES: { label: LocalizedText; value: LocalizedText }[] = [
  {
    label: { ja: '出る時間', en: 'Spawn' },
    value: { ja: '5:00から5分ごと', en: '5:00, then every 5:00' },
  },
  {
    label: { ja: '場所', en: 'Where' },
    value: { ja: '左右の橋に1つずつ', en: 'One bridge on each side' },
  },
  {
    label: { ja: '取り方', en: 'How to claim' },
    value: { ja: 'ヘビーメレー1発', en: 'One heavy melee' },
  },
  {
    label: { ja: '効果時間', en: 'Duration' },
    value: { ja: '2分40秒（デスで消える）', en: '2:40 (lost on death)' },
  },
];

export const BRIDGE_BUFF_TIPS: LocalizedText[] = [
  {
    ja: '10:00は、5:00に出なかった残り2種類が必ず出る。5:00に何が出たか覚えておくと、次に欲しい側へ先に寄れる。',
    en: 'At 10:00 the two kinds that did not appear at 5:00 are guaranteed. Remember the first pair and rotate early to the one you want.',
  },
  {
    ja: '種類はミニマップのアイコンで分かる。自分に合わないときは、合う味方に譲る。',
    en: 'The minimap icon shows which buff is up. If it does not suit you, leave it for the ally it does suit.',
  },
  {
    ja: '出る20〜30秒前にウェーブを押しておく。押さずに取りに行くと、バフの代わりにウェーブを失う。',
    en: 'Shove your wave 20–30 seconds beforehand. Leaving an unpushed lane trades a full wave for the buff.',
  },
];

export const MID_BOSS_BASE_HP = 12500;
export const MID_BOSS_HP_PER_MIN = 250;

export function getMidBossHp(minute: number): number {
  return MID_BOSS_BASE_HP + MID_BOSS_HP_PER_MIN * minute;
}

export const MID_BOSS_FACTS: { label: LocalizedText; value: LocalizedText }[] = [
  {
    label: { ja: '場所', en: 'Location' },
    value: { ja: 'マップ中央の地下', en: 'Underground, map center' },
  },
  {
    label: { ja: '出る時間', en: 'Spawn' },
    value: { ja: '試合開始から', en: 'From 0:00' },
  },
  {
    label: { ja: '復活', en: 'Respawn' },
    value: { ja: '7分 → 6分 → 以降5分', en: '7:00 → 6:00 → then 5:00' },
  },
  {
    label: { ja: '耐性', en: 'Resists' },
    value: { ja: '銃弾15%・スピリット0%', en: 'Bullet 15% · Spirit 0%' },
  },
  {
    label: { ja: '攻撃', en: 'Damage' },
    value: { ja: '一番近い人へビーム（毎秒130）', en: 'Beam on closest player (130 DPS)' },
  },
  {
    label: { ja: '回復', en: 'Regen' },
    value: { ja: '毎秒15HP＋小さなシールド', en: '15 HP/s plus a small shield' },
  },
];

export const MID_BOSS_STEPS: { title: LocalizedText; body: LocalizedText }[] = [
  {
    title: { ja: '始める条件をそろえる', en: 'Set it up' },
    body: {
      ja: '敵を2人以上倒した直後か、敵が反対側に見えているときに始める。先に周りのウェーブを押しておくと、敵は防衛と妨害のどちらかを選ぶしかなくなる。',
      en: 'Start right after two or more kills, or while enemies are showing on the far side. Push nearby waves first so they must choose between defending and contesting.',
    },
  },
  {
    title: { ja: '咆哮で敵にばれる', en: 'The roar gives you away' },
    body: {
      ja: '残りHP30%で咆哮し、両チームに聞こえる。ソウルで大きく勝っているチームは60%、大きく負けているチームは10%まで変わる。HPバーの印が目安。',
      en: 'At 30% HP it roars, and both teams hear it. That shifts to 60% if your team is far ahead in souls, or 10% if far behind. The mark on its health bar shows the point.',
    },
  },
  {
    title: { ja: 'クリスタル3つを殴る', en: 'Punch the three crystals' },
    body: {
      ja: '倒すとピット内のばらばらな位置に3つ落ち、約6.5秒で着地する。着地後にヘビーメレー1発で取れる。敵も取れるので、落ちる位置に人を分ける。',
      en: 'Three crystals drop at random spots in the pit and land after about 6.5 seconds. Each takes one heavy melee. Enemies can take them too, so split up to cover the landing spots.',
    },
  },
  {
    title: { ja: '3分以内に攻めきる', en: 'Use the three minutes' },
    body: {
      ja: 'クリスタル1つにつき、チームに復活1回分が入る（最大3回、1人1回まで）。効果は3分で切れるので、帰って買い物を済ませたら、すぐWalkerや本陣へ向かう。',
      en: 'Each crystal gives your team one revive (up to three, one per player). They expire after 3 minutes, so shop quickly and head straight for a Walker or the base.',
    },
  },
];

/** 討伐とクリスタル3つをすべて取ったときの、チーム合計のソウル */
export function getMidBossSouls(minute: number): number {
  return 1500 + 25 * minute + 3 * (500 + 9 * minute);
}

export const MID_BOSS_VALUE: ObjectiveValueChain = {
  action: {
    ja: '地下のボスを倒し、落ちてくるクリスタル3つをヘビーメレーで取る。',
    en: 'Kill the boss underground, then heavy melee the three crystals it drops.',
  },
  rewards: [
    {
      ja: '復活3回分: 3分間、倒された味方がその場で3秒後にHP満タンで起き上がる（1人1回まで）',
      en: 'Three revives: for 3 minutes, fallen allies get back up on the spot after 3 seconds at full health (one per player)',
    },
    { ja: '全員に永続バフ2つずつ', en: '2 permanent buffs for every player' },
    {
      ja: 'チームにソウル: 討伐で 1,500＋毎分25、クリスタル1つごとに 500＋毎分9',
      en: 'Team souls: 1,500 + 25/min for the kill, and 500 + 9/min for each crystal',
    },
    { ja: 'クリスタルを殴った人はHPが全回復する', en: 'Whoever punches a crystal is fully healed' },
  ],
  meaning: {
    ja: '次の集団戦を、敵6人に対して、こちらは最大9人分の命で戦えるのと同じ。1回倒されても終わらないので、普段は危ないWalkerや本陣へ思い切って攻め込める。ソウルより、この3分間が本当の報酬。',
    en: 'Your next teamfight is effectively up to nine lives against six. You can afford a death, so you can push a Walker or the base when it would normally be too risky. Those 3 minutes are the real prize, not the souls.',
  },
};

export const MID_BOSS_DECISION: GoOrSkip = {
  goWhen: {
    ja: '敵を2人以上倒した直後。敵は人数が足りず、レーンを攻めるのもボスを止めるのも難しいので、全員がレーンを離れても失うものが少ない。',
    en: 'Right after killing two or more enemies. They are too short-handed to push lanes or stop you, so the whole team can leave with little to lose.',
  },
  skipWhen: {
    ja: '敵が全員生きているとき、またはWalkerや本陣の近くまで敵のウェーブが来ているとき。ボスを殴っている間に折られるか、クリスタルを横取りされる。',
    en: 'All enemies are alive, or their waves are near your Walker or base. You would lose structures while hitting the boss, or have the crystals stolen.',
  },
};

export const MID_BOSS_DONTS: LocalizedText[] = [
  {
    ja: '敵が5〜6人生きていて、位置も分からないまま始める',
    en: 'Starting it with 5–6 enemies alive and unaccounted for',
  },
  {
    ja: '全員がボスだけを見て、ピットに入ってくる敵に気づかない',
    en: 'Everyone staring at the boss while enemies walk into the pit',
  },
  {
    ja: '倒したあと解散して狩りに戻り、3分を使いきれない',
    en: 'Splitting up to farm afterwards and wasting the 3 minutes',
  },
];

export interface SideObjectiveSpec extends GoOrSkip {
  id: 'unstable-rift' | 'soul-urn';
  name: LocalizedText;
  timing: LocalizedText;
  value: ObjectiveValueChain;
  points: LocalizedText[];
}

export function getRiftSouls(minute: number): number | null {
  if (minute < 10) return null;
  return 1482 + 222 * Math.max(0, minute - 13);
}

export function getUrnSouls(minute: number): number | null {
  if (minute < 10) return null;
  return 250 + 70 * minute;
}

export const SIDE_OBJECTIVES: SideObjectiveSpec[] = [
  {
    id: 'soul-urn',
    name: { ja: 'ソウルアーン（壺）', en: 'Soul Urn' },
    timing: { ja: '10:00から5分ごと、左右交互', en: '10:00, then every 5:00, alternating sides' },
    value: {
      action: {
        ja: '壺を拾い、マップの反対側の端まで45秒以内に運ぶ。',
        en: 'Pick up the Urn and carry it to the opposite end of the map within 45 seconds.',
      },
      rewards: [
        {
          ja: '運んだ人にソウル（10分なら950）。玉で飛び出し、敵に撃たれた分は減る。味方が玉を撃つと、その分は運んだ人と半分ずつ',
          en: 'Souls for the runner (950 at 10:00). They pop out as orbs: enemies can deny them, and any orb an ally secures is split 50/50 with the runner',
        },
        {
          ja: '運んだ人だけに永続バフ4つ（中身は下）',
          en: '4 permanent buffs for the runner only (listed below)',
        },
      ],
      meaning: {
        ja: '10分なら、1人でウェーブを2回取るのと同じ額が一度に入り、800ソウルのアイテムがすぐ買える。そのうえ永続バフの分だけ、運んだ人が試合の最後まで少し強くなる。',
        en: 'At 10:00 that is two solo waves of souls at once, enough for an 800-soul item right away. On top of that, the buffs keep the runner slightly stronger for the rest of the match.',
      },
    },
    goWhen: {
      ja: '自分のレーンを押し終えていて、1人で運べるとき。45秒の間に来るウェーブは1〜2回なので、まっすぐ届けばソウルだけでも損はしにくい。',
      en: 'Your lane is pushed and you can run it alone. Only one or two waves arrive in 45 seconds, so a direct run rarely loses souls.',
    },
    skipWhen: {
      ja: '護衛に何人も必要なとき。20分までは、3人がウェーブを1回ずつ捨てた時点で、壺のソウルより損が大きい。敵が待っているなら、反対側のタワーを攻めるほうが得。',
      en: 'You need several escorts. Up to 20:00, three players giving up one wave each already costs more souls than the Urn pays. If enemies are waiting, hit a tower on the other side instead.',
    },
    points: [
      {
        ja: '拾ってから45秒を過ぎると報酬が減り始め、さらに45秒でゼロになる。',
        en: 'The reward starts draining 45 seconds after pickup and is gone 45 seconds later.',
      },
      {
        ja: '運んでいる間は銃もスキルも使えるが、パリィとジップラインは使えない。',
        en: 'You can shoot and cast while carrying, but cannot parry or ride ziplines.',
      },
      {
        ja: 'メレーかスタンを受けると落とす。敵が運んでいたら、メレーを1発当てれば止まる。',
        en: 'Any melee hit or stun makes the carrier drop it, so one melee is enough to stop an enemy runner.',
      },
    ],
  },
  {
    id: 'unstable-rift',
    name: { ja: '不安定な裂け目（Unstable Rift）', en: 'Unstable Rift' },
    timing: { ja: '最初は10〜12分、以降は約7分ごと', en: 'First at 10–12 min, then about every 7 min' },
    value: {
      action: {
        ja: 'サイドレーンに開く円から敵を追い出し、約12秒入り続ける。',
        en: 'Clear enemies out of the circle on a side lane and stay in it for about 12 seconds.',
      },
      rewards: [
        {
          ja: '6人全員に同じ額のソウル（最初の裂け目は1人247）。離れた場所にいる味方にも入る',
          en: 'The same souls for all six players (247 each for the first one), even allies on the other side of the map',
        },
        {
          ja: 'そのレーンに強化トルーパーが5体以上。負けているチームほど数が増える',
          en: 'At least 5 empowered troopers in that lane, and more of them if your team is behind',
        },
      ],
      meaning: {
        ja: 'ソウルだけなら1人あたりウェーブ半分ほどで、大きくない。本命は強化トルーパー。強い兵隊が盾になってくれるので、普段は削りにくいタワーを攻められる。取ったあとタワーを殴らずに解散すると、価値の大半を捨てることになる。',
        en: 'The souls alone are only about half a wave each. The empowered troopers are the real prize: they tank for you, so you can hit a tower that is normally hard to approach. If you walk away without hitting it, you throw away most of the value.',
      },
    },
    goWhen: {
      ja: '近くのレーンにいるとき。人数を増やしても確保は速くならないので、敵を追い出せる人数だけ行けばよい。負けているチームは確保が速く、トルーパーも増えるので優先度が高い。',
      en: 'You are in a nearby lane. More players do not speed up the capture, so send only enough to clear enemies out. A trailing team captures faster and gets more troopers, so it matters more.',
    },
    skipWhen: {
      ja: '遠いレーンにいて、着く前に終わりそうなとき。ソウルは離れていても入るので、ウェーブやタワーを続けたほうが得。',
      en: 'You are far away and would arrive too late. You get the souls wherever you are, so keep taking waves or a tower.',
    },
    points: [
      {
        ja: '円は半径20m。敵が1人でも中にいると確保できない。',
        en: 'The circle has a 20 m radius. You cannot finish while any enemy is inside.',
      },
      {
        ja: '60秒決着がつかないと引き分けになり、ソウルが玉になって散らばる。',
        en: 'After 60 seconds of contest it ends in a draw and the souls burst out as orbs.',
      },
      {
        ja: 'ソウルは13分以降、毎分222ずつ増える（チーム合計）。',
        en: 'The team total grows by 222 per minute from 13:00.',
      },
    ],
  },
];

export const TEAM_SIZE = 6;
export const TROOPERS_PER_WAVE = 4;

/** 1ウェーブ（4体）を1人で全部取ったときのソウル */
export function getWaveSouls(minute: number): number {
  return TROOPERS_PER_WAVE * (100 + 2 * minute);
}

export interface ObjectiveWorthSpec {
  id: 'soul-urn' | 'unstable-rift' | 'mid-boss';
  name: LocalizedText;
  receiver: LocalizedText;
  /** 受け取る1人あたりのソウル。まだ出ていない時間は null */
  soulsPerReceiver: (minute: number) => number | null;
  /** チーム合計のソウル */
  teamSouls: (minute: number) => number | null;
  evenMatchWinRate: { percent: number; matches: number };
  verdict: LocalizedText;
}

/**
 * 勝率は deadlock-api.com の実戦データを集計したもの。
 * 2026-12-20 の通常戦 48,135 試合のうち、取る直前に記録された両チームの総ソウル差が 3% 未満だった試合だけを使う。
 * 壺は最初の1回（10〜12分に届けた側）、裂け目は最初の1回（12〜15分に取った側）、
 * ミッドボスは最初の討伐でクリスタルを取った側。
 */
export const WIN_RATE_SAMPLE_MATCHES = 48135;

export const OBJECTIVE_WORTH: ObjectiveWorthSpec[] = [
  {
    id: 'soul-urn',
    name: { ja: '壺', en: 'Soul Urn' },
    receiver: { ja: '運んだ人', en: 'Runner' },
    soulsPerReceiver: getUrnSouls,
    teamSouls: getUrnSouls,
    evenMatchWinRate: { percent: 55, matches: 5261 },
    verdict: {
      ja: '1人で運べるなら得。何人も付くと赤字。',
      en: 'Worth it solo. A loss if it takes several players.',
    },
  },
  {
    id: 'unstable-rift',
    name: { ja: '不安定な裂け目', en: 'Unstable Rift' },
    receiver: { ja: '6人それぞれ', en: 'Each player' },
    soulsPerReceiver: (minute) => {
      const total = getRiftSouls(minute);
      return total === null ? null : Math.floor(total / TEAM_SIZE);
    },
    teamSouls: getRiftSouls,
    evenMatchWinRate: { percent: 57, matches: 8136 },
    verdict: {
      ja: '強化トルーパーとタワーを攻めて、初めて得になる。',
      en: 'Pays off once you hit a tower with the troopers.',
    },
  },
  {
    id: 'mid-boss',
    name: { ja: 'ミッドボス', en: 'Mid Boss' },
    receiver: { ja: '6人それぞれ', en: 'Each player' },
    soulsPerReceiver: (minute) => Math.floor(getMidBossSouls(minute) / TEAM_SIZE),
    teamSouls: getMidBossSouls,
    evenMatchWinRate: { percent: 72, matches: 7920 },
    verdict: {
      ja: '安全に倒せるなら、ウェーブを捨てても行く。',
      en: 'If you can take it safely, drop your wave and go.',
    },
  },
];

export interface PermanentBuffRow {
  label: LocalizedText;
  values: [string, string, string];
}

/** 段階は 0:00〜 / 10:00〜 / 30:00〜 */
export const PERMANENT_BUFFS: PermanentBuffRow[] = [
  { label: { ja: '最大HP', en: 'Max Health' }, values: ['+15', '+20', '+30'] },
  { label: { ja: '武器ダメージ', en: 'Weapon Damage' }, values: ['+3%', '+4%', '+6%'] },
  { label: { ja: '連射速度', en: 'Fire Rate' }, values: ['+1.5%', '+2%', '+2.5%'] },
  { label: { ja: '弾数', en: 'Max Ammo' }, values: ['+3%', '+5%', '+7%'] },
  { label: { ja: 'スピリットパワー', en: 'Spirit Power' }, values: ['+2', '+3', '+4'] },
  { label: { ja: 'クールダウン短縮', en: 'Cooldown Reduction' }, values: ['+0.5%', '+0.75%', '+1%'] },
  { label: { ja: '銃弾耐性', en: 'Bullet Resist' }, values: ['+0.5%', '+1%', '+1.5%'] },
  { label: { ja: 'スピリット耐性', en: 'Spirit Resist' }, values: ['+0.5%', '+1%', '+1.5%'] },
  { label: { ja: 'スキル射程', en: 'Ability Range' }, values: ['+0.5%', '+0.75%', '+1%'] },
  { label: { ja: '移動速度', en: 'Move Speed' }, values: ['+0.1 m/s', '+0.2 m/s', '+0.4 m/s'] },
];

export const PERMANENT_BUFF_SOURCES: { source: LocalizedText; amount: LocalizedText }[] = [
  { source: { ja: '黄金像', en: 'Golden Statue' }, amount: { ja: '50%の確率で1つ', en: '50% chance of 1' } },
  {
    source: { ja: "Sinner's Sacrifice", en: "Sinner's Sacrifice" },
    amount: {
      ja: 'ランプ全点灯にヘビーで4つ、ライトで1つ',
      en: '4 for a heavy jackpot, 1 for a light one',
    },
  },
  { source: { ja: '壺を届ける', en: 'Urn delivery' }, amount: { ja: '運んだ人に4つ', en: '4 to the runner' } },
  { source: { ja: 'ミッドボス討伐', en: 'Mid Boss kill' }, amount: { ja: '全員に2つずつ', en: '2 to each player' } },
];

export const PERMANENT_BUFF_EXPLAINER: LocalizedText = {
  ja: '倒されても試合の最後まで消えない、小さな強化のこと。下の10種類からランダムに4つ入る（同じ種類が重なることもある）。800ソウルの Extra Spirit がスピリット+10なので、1つずつは小さいが、像や壺で何度も集めると差になる。',
  en: 'Small upgrades that last the whole match, even after you die. You get 4 at random from the 10 kinds below (repeats possible). An 800-soul Extra Spirit gives +10 Spirit Power, so each one is small, but they add up over repeated statues and Urns.',
};

export const URN_ABILITY_POINT_NOTE: LocalizedText = {
  ja: 'アビリティポイント（AP）は、今はもらえない。以前は運んだ人に1つ入ったが、2025年11月21日の更新でなくなり、代わりに永続バフ4つになった。',
  en: 'The Urn no longer gives an ability point (AP). The runner used to get one, but the November 21, 2025 update replaced it with the 4 permanent buffs.',
};

/** PERMANENT_BUFFS の何列目の値を使うか */
export function getPermanentBuffTier(minute: number): 0 | 1 | 2 {
  if (minute >= 30) return 2;
  return minute >= 10 ? 1 : 0;
}
