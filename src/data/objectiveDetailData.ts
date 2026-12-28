/**
 * 橋バフ・ミッドボス・リフト・壺の詳細データ。
 *
 * 数値は 2026-12-28 に確認。橋バフ、恒久バフ、ミッドボスの耐性、キャンプの報酬は
 * ゲームデータ（クライアント 6965, 2026-12-25）と照合済み。
 * ミッドボスの体力・咆哮・クリスタルの落下時間は 2026-11-26 / 29 / 30 の更新内容による。
 * 大型パッチの後は、ここの数値を見直す。
 */
export interface LocalizedText {
  ja: string;
  en: string;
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
    useIt: {
      ja: '削り合いに強い。帰らずにレーンへ残りたいときにも役立つ。',
      en: 'Strong in drawn-out trades, and lets you stay on the map instead of recalling.',
    },
  },
];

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

export const MID_BOSS_REWARDS: LocalizedText[] = [
  {
    ja: '討伐: チームで 1,500 ＋ 毎分25ソウル。全員に恒久バフ2つ',
    en: 'Kill: 1,500 + 25/min souls split across the team, plus 2 permanent buffs each',
  },
  {
    ja: 'クリスタル1つ: 復活1回分 ＋ チームで 500 ＋ 毎分9ソウル',
    en: 'Each crystal: 1 revive + 500 + 9/min souls split across the team',
  },
  {
    ja: '殴った本人はHPが全回復し、ウルト以外のデバフも消える',
    en: 'Whoever punches it is fully healed and cleansed of non-ultimate debuffs',
  },
  {
    ja: '復活はその場で3秒後、HP満タンで起き上がる',
    en: 'A revived player gets up on the spot after 3 seconds at full health',
  },
];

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

export interface SideObjectiveSpec {
  id: 'unstable-rift' | 'soul-urn';
  name: LocalizedText;
  timing: LocalizedText;
  /** 指定した分のソウル報酬。まだ出ていない時間は null */
  soulsAt: (minute: number) => number | null;
  soulsNote: LocalizedText;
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
    id: 'unstable-rift',
    name: { ja: '不安定なリフト（Unstable Rift）', en: 'Unstable Rift' },
    timing: { ja: '最初は10〜12分、以降は約7分ごと', en: 'First at 10–12 min, then about every 7 min' },
    soulsAt: getRiftSouls,
    soulsNote: { ja: 'チームで均等に分ける', en: 'split across the team' },
    points: [
      {
        ja: '左右どちらかのサイドレーンに出る。半径20mの円に入って約12秒で確保できる。人数を増やしても速くはならない。',
        en: 'Opens on one of the side lanes. Stand in the 20 m circle for about 12 seconds. More players do not speed it up.',
      },
      {
        ja: '敵が円の中に1人でもいると確保できない。先に敵を追い出す。60秒決着がつかないと引き分けで、ソウルが玉になって散らばる。',
        en: 'You cannot finish while any enemy is inside, so clear them out first. After 60 seconds of contest it ends in a draw and the souls burst out as orbs.',
      },
      {
        ja: '取ると、そのレーンに強化トルーパーが5体以上出る。負けているチームは数が増え、確保も速くなるので、逆転のきっかけになる。',
        en: 'The winner gets at least 5 empowered troopers in that lane. A trailing team gets more of them and captures faster, which makes it a real comeback tool.',
      },
    ],
  },
  {
    id: 'soul-urn',
    name: { ja: 'ソウルアーン（壺）', en: 'Soul Urn' },
    timing: { ja: '10:00から5分ごと、左右交互', en: '10:00, then every 5:00, alternating sides' },
    soulsAt: getUrnSouls,
    soulsNote: { ja: '玉で出るので近くの味方も拾える', en: 'released as orbs nearby allies can share' },
    points: [
      {
        ja: '反対側の端まで運ぶと、運んだ人に恒久バフ4つも入る。拾ってから45秒を過ぎると報酬が減り始め、さらに45秒でなくなる。',
        en: 'Carry it to the opposite end; the runner also gets 4 permanent buffs. The reward starts draining 45 seconds after pickup and is gone 45 seconds later.',
      },
      {
        ja: '運んでいる間は銃もスキルも使えるが、パリィとジップラインは使えない。メレーかスタンを受けると落とす。',
        en: 'You can shoot and cast while carrying, but cannot parry or ride ziplines. Any melee hit or stun makes you drop it.',
      },
      {
        ja: '敵が運んでいたら、メレーを1発当てれば止まる。',
        en: 'If an enemy is running it, one melee hit stops them.',
      },
    ],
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
