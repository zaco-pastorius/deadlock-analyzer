import type { ObjectiveIconId } from '../components/DeadlockIcons';
import type { Language } from '../i18n';

export type MacroPhaseKey = 'early' | 'mid_transition' | 'mid_objective' | 'late';

export type ObjectiveCategoryFilter = 'all' | 'early' | 'mid' | 'major';

export type DecisionSituationKey = 'ahead' | 'even' | 'behind' | 'respawn';

export interface MacroPhaseSpec {
  key: MacroPhaseKey;
  label: string;
  timeRange: string;
  startMin: number;
  endMin: number;
  coreGoal: string;
  keyFocus: string[];
}

export interface MacroTimelineMilestone {
  id: string;
  objectiveId: ObjectiveIconId;
  minute: number;
  timeLabel: string;
  phase: MacroPhaseKey;
  title: string;
  categoryLabel: string;
  summary: string;
  actionTip: string;
  cautionTip: string;
}

export interface MapObjectiveSpec {
  id: ObjectiveIconId;
  name: string;
  enName: string;
  category: Exclude<ObjectiveCategoryFilter, 'all'>;
  firstSpawnMin: number;
  firstSpawnLabel: string;
  respawnLabel: string;
  soulType: string;
  /** 初心者向けに「つまり何がうれしいか」を1〜2文で */
  meaning: string;
  rewardSummary: string;
  howToTake: string;
  proTip: string;
}

export interface SoulSharingTier {
  players: number;
  label: string;
  perPlayerPct: number;
  teamTotalPct: number;
  verdict: string;
  explanation: string;
}

export interface StructureProgressionItem {
  id: ObjectiveIconId;
  name: string;
  enName: string;
  laneRule: string;
  flexUnlock: string;
  /** 初心者向けに「つまり何がうれしいか」を1〜2文で */
  meaning: string;
  resistanceMechanic: string;
  priorityTip: string;
}

export interface MacroDecisionPlay {
  id: string;
  situation: DecisionSituationKey;
  title: string;
  trigger: string;
  doAction: string;
  avoidAction: string;
  reason: string;
}

export const MACRO_PHASES: MacroPhaseSpec[] = [
  {
    key: 'early',
    label: '序盤レーニング',
    timeRange: '0:00 – 8:00',
    startMin: 0,
    endMin: 8,
    coreGoal: 'ウェーブを落とさずオーブを確定/ディナイし、1,600〜3,200の初動スパイクと4.8k投資基盤を作る',
    keyFocus: [
      '2:00のT1小型キャンプと3:00の木箱・黄金像をウェーブの合間に回収する',
      '5:00の橋バフに合わせてウェーブを先に押し込んでおく',
      '8:00まではレーン外への無謀な長距離ロームでウェーブを丸ごとロストしない',
    ],
  },
  {
    key: 'mid_transition',
    label: '中盤移行・資源争奪',
    timeRange: '8:00 – 15:00',
    startMin: 8,
    endMin: 15,
    coreGoal: '8:00のSinner’s・大型キャンプ、10:00の壺、11:00前後の裂け目を起点に、最初のWalker破壊（Flex 1枠目解放）を狙う',
    keyFocus: [
      '8:00になった瞬間にSinner’s SacrificeとT2/T3ジャングルへ動けるようHPと位置を整える',
      '10:00のSoul Urn前に相手レーンを押し、人数有利または囮の二択を押し付ける',
      '2人1組でウェーブを回る。ソウルは1人54%ずつ・合計108%になり、ガンクにも対応しやすい',
    ],
  },
  {
    key: 'mid_objective',
    label: 'オブジェクト主導権',
    timeRange: '15:00 – 25:00',
    startMin: 15,
    endMin: 25,
    coreGoal: '残りWalkerを折り切ってFlexスロットを2〜3枠解放し、Mid Bossの主導権を握る',
    keyFocus: [
      '3人以上で1レーンに居座らず、サイドウェーブを押してから中央へ合流する',
      '1キル以上の人数有利を取ったら自陣ジャングルへ戻らずWalker削りへ変換する',
      '非確定ソウル（袋アイコン）を抱えたまま孤立プッシュして落とさない',
    ],
  },
  {
    key: 'late',
    label: '終盤Mid Boss・決着',
    timeRange: '25:00+',
    startMin: 25,
    endMin: 40,
    coreGoal: 'Mid Boss（Rejuvenator）を確保し、Shrine破壊からPatron撃破までをワンチャンスで畳み切る',
    keyFocus: [
      '敵のスティール役・範囲ウルト持ちを落とすか遠ざけてからMid Bossを触る',
      'Rejuvenator取得後は3分間の復活権を活かしてShrineを同時に圧迫する',
      '低ティア装備（800〜1,600）を売却し、アンチヒール・無敵・耐性など終盤6,400枠へ切り替える',
    ],
  },
];

export const MACRO_PHASES_EN: MacroPhaseSpec[] = [
  {
    key: 'early',
    label: 'Early Laning',
    timeRange: '0:00 – 8:00',
    startMin: 0,
    endMin: 8,
    coreGoal: 'Catch every trooper wave, secure/deny orbs, and build your 1,600–3,200 early spike and 4.8k investment base',
    keyFocus: [
      'Clear 2:00 T1 small camps and break 3:00 crates & golden statues between lane waves',
      'Shove your wave before 5:00 to claim Bridge Buff priority first',
      'Avoid reckless long-distance roams before 8:00 that forfeit entire trooper waves',
    ],
  },
  {
    key: 'mid_transition',
    label: 'Mid-Game Transition',
    timeRange: '8:00 – 15:00',
    startMin: 8,
    endMin: 15,
    coreGoal: 'Use the 8:00 Sinner’s Sacrifice and Large Camps, the 10:00 Urn, and the ~11:00 Rift to take your first enemy Walker (Flex Slot #1)',
    keyFocus: [
      'Prep HP and lane priority right before 8:00 to rotate into Sinner’s Sacrifice and T2/T3 camps',
      'Push lanes ahead of the 10:00 Soul Urn to force either a numbers advantage or a cross-map trade',
      'Farm waves in pairs: each player gets 54% (108% total) and you are much harder to gank',
    ],
  },
  {
    key: 'mid_objective',
    label: 'Objective Control',
    timeRange: '15:00 – 25:00',
    startMin: 15,
    endMin: 25,
    coreGoal: 'Destroy remaining Walkers to unlock Flex Slots 2–3 and establish Mid Boss control',
    keyFocus: [
      'Avoid stalling with 3+ allies in one lane; shove side waves before grouping mid',
      'Convert every pick or numbers advantage into Walker damage instead of retreating to allied camps',
      'Spend large Unsecured Souls (bag icon) before overextending alone on side lanes',
    ],
  },
  {
    key: 'late',
    label: 'Late Mid Boss & End',
    timeRange: '25:00+',
    startMin: 25,
    endMin: 40,
    coreGoal: 'Secure Mid Boss (Rejuvenator) and chain Shrine destruction directly into Patron execution',
    keyFocus: [
      'Eliminate or zone out enemy crystal stealers and AoE ultimates before committing to Mid Boss',
      'Use the 3-minute Rejuvenator respawn window to pressure both Shrines simultaneously',
      'Sell early 800–1,600 items to upgrade into late-game 6,400 counters (anti-heal, invulnerability, resistances)',
    ],
  },
];

export const TIMELINE_MILESTONES: MacroTimelineMilestone[] = [
  {
    id: 'm-00',
    objectiveId: 'trooper',
    minute: 0,
    timeLabel: '0:00',
    phase: 'early',
    title: '試合開始・レーントルーパー出撃',
    categoryLabel: 'レーン開始',
    summary: '3レーン（左 York / 中央 Broadway / 右 Greenwich）で最初のウェーブが衝突。',
    actionTip: 'ウェーブを押しつつ、地上オーブの回収と空中オーブの確定/ディナイに集中する。',
    cautionTip: '序盤のGuardianは高いダメージ耐性を持つため、無理なタワーダイブは避ける。',
  },
  {
    id: 'm-02',
    objectiveId: 'small-camp',
    minute: 2,
    timeLabel: '2:00',
    phase: 'early',
    title: 'T1 小型ジャングル（Small Camp）初回湧き',
    categoryLabel: 'ジャングル',
    summary: 'レーン横のT1小型キャンプが出現。以降は全滅から1分25秒後に再湧きする。',
    actionTip: '敵ウェーブをGuardian前まで押し切った隙に素早く狩り、次のウェーブ前に戻る。',
    cautionTip: 'ウェーブをタワーに焼かれながらキャンプを狩ると差し引き赤字になりやすい。',
  },
  {
    id: 'm-03',
    objectiveId: 'crates-statues',
    minute: 3,
    timeLabel: '3:00',
    phase: 'early',
    title: '木箱・黄金像（Crates & Golden Statues）出現',
    categoryLabel: 'バフ＆小銭',
    summary: 'マップ各地の木箱・壺・黄金像が出現（破壊後2分45秒で再湧き、地下トンネルは5分）。黄金像は約50%で永続ステータスバフを付与。',
    actionTip: 'レーン移動やリコール帰りの通り道で割り、永続バフを少しずつ積み上げる。',
    cautionTip: '固い箱（Tough Crate）だけはヘビーメレーでないと割れない。普通の箱と黄金像は射撃やダッシュでも割れる。',
  },
  {
    id: 'm-05',
    objectiveId: 'bridge-buff',
    minute: 5,
    timeLabel: '5:00',
    phase: 'early',
    title: '橋バフ（Bridge Buffs）＆ T2中型キャンプ解禁',
    categoryLabel: '中立バフ',
    summary: '左右の橋に一時強化バフ（銃・スキル・移動・耐久）が5分ごとに出る。効果は2分40秒。中型キャンプも出始める。',
    actionTip: '4:40頃からウェーブを先押しし、5:00ジャストで橋バフを確保して対面とのトレードを有利にする。',
    cautionTip: '移動やスキルバフを敵のキャッチ役に渡すと、そのまま他レーンへガンクされやすい。',
  },
  {
    id: 'm-08',
    objectiveId: 'sinners-sacrifice',
    minute: 8,
    timeLabel: '8:00',
    phase: 'mid_transition',
    title: 'Sinner’s Sacrifice ＆ T3大型キャンプ解禁',
    categoryLabel: '重大節目',
    summary: 'ジャングル内のスロットマシン（Sinner’s）とT3大型キャンプが出現。レーン拘束が緩み本格ローム帯に入る。',
    actionTip: 'Sinner’sは最後にランプが全部点いた瞬間、ヘビーメレーを当てると永続バフが4つ出る（ライトメレーだと1つ）。',
    cautionTip: '1回叩くごとに80＋最大HP1%の自傷が入るため、敵アサシンの奇襲に注意する。',
  },
  {
    id: 'm-10',
    objectiveId: 'soul-urn',
    minute: 10,
    timeLabel: '10:00',
    phase: 'mid_transition',
    title: 'Soul Urn（魂の壺）初回出現',
    categoryLabel: 'チーム経済',
    summary: '片側の端にSoul Urnが出現（以降5分ごとに左右交互）。反対側の端へ届けると、ソウル（10分時点で950）と運んだ人への永続バフ4つが手に入る。',
    actionTip: '運搬役を1人決め、残りは護衛・視界確保に回る。運ぶ気がないなら逆サイドのWalkerへ圧を掛ける。',
    cautionTip: '運搬中はパリィができず、メレー1発やスタンで落とす。拾って45秒を過ぎると報酬が減り始める。',
  },
  {
    id: 'm-11',
    objectiveId: 'unstable-rift',
    minute: 11,
    timeLabel: '11:00',
    phase: 'mid_transition',
    title: '最初の不安定な裂け目（Unstable Rift）',
    categoryLabel: '裂け目',
    summary: '10〜12分のどこかで、左右どちらかのサイドレーンに出現（以降は約7分ごと）。円の中に約12秒いると確保でき、チームのソウルと強化トルーパーが手に入る。',
    actionTip: '予告が出たらウェーブを押してから集まる。確保後は強化トルーパーと一緒にそのレーンのタワーを攻める。',
    cautionTip: '敵が円に1人でもいると確保できない。人数が負けているなら、反対側のタワーやキャンプと交換する。',
  },
  {
    id: 'm-12',
    objectiveId: 'guardian',
    minute: 12,
    timeLabel: '12:00',
    phase: 'mid_transition',
    title: 'Guardianが最も柔らかくなる・本格シージ帯',
    categoryLabel: 'タワー展開',
    summary: 'Guardianの耐性は6分でなくなり、12分には受けるダメージが50%増える。Walkerの耐性も9分でなくなり、18分まで柔らかくなり続ける。',
    actionTip: '最初の敵Walkerを優先的に折り、チーム全員の「Flexスロット1枠目」を解放する。',
    cautionTip: '4.8kカテゴリ投資スパイクや3,200コア装備が遅れていると集団戦で火力負けしやすい。',
  },
  {
    id: 'm-15',
    objectiveId: 'soul-urn',
    minute: 15,
    timeLabel: '15:00',
    phase: 'mid_objective',
    title: 'Soul Urn（2回目）＆ 橋バフ更新・2本目Walker争奪',
    categoryLabel: '中盤主導権',
    summary: '2回目のUrn・3回目の橋バフが重なり、中盤の最大規模ファイトが起きやすい時間帯。',
    actionTip: '2人組でサイドウェーブとT2/T3キャンプを回しながら、相手がバラけた瞬間にWalkerを折る。',
    cautionTip: '3人以上が同じレーンに居続けると1人36%以下しか入らず、空いた他のレーンのウェーブも失う。',
  },
  {
    id: 'm-20',
    objectiveId: 'mid-boss',
    minute: 20,
    timeLabel: '20:00',
    phase: 'mid_objective',
    title: 'Mid Boss 現実的討伐帯 ＆ Flex 2〜3枠解放',
    categoryLabel: 'Mid Boss帯',
    summary: 'キャリーの対物DPSが揃い、2〜3人ピックオフから一気にMid Bossを落とし切れる時間帯に入る。',
    actionTip: '敵を2人倒したらジャングルではなく「敵Walker」または「Mid Boss」へピンを鳴らして即時変換する。',
    cautionTip: 'クリスタルは3つ別々の場所に落ち、着地後にヘビーメレーで取る。敵も取れるので飛び込みに警戒する。',
  },
  {
    id: 'm-30',
    objectiveId: 'patron',
    minute: 30,
    timeLabel: '30:00+',
    phase: 'late',
    title: '終盤フルビルド戦（Shrine・Patron決着）',
    categoryLabel: '終盤決戦',
    summary: '復活時間が長くなり、1度のMid BossやキャッチがそのままShrine・Patron破壊に直結する。',
    actionTip: '800〜1,600の繋ぎ装備を順次売却して6,400枠へ置換し、必ず味方と足並みを揃えて動く。',
    cautionTip: '1人で視界の外に出て倒されると、長い復活待ちの間に試合を決められてしまう。',
  },
];

export const TIMELINE_MILESTONES_EN: MacroTimelineMilestone[] = [
  {
    id: 'm-00',
    objectiveId: 'trooper',
    minute: 0,
    timeLabel: '0:00',
    phase: 'early',
    title: 'Match Start & Lane Troopers Deploy',
    categoryLabel: 'Laning Start',
    summary: 'First trooper waves collide across all 3 lanes (Left York / Mid Broadway / Right Greenwich).',
    actionTip: 'Keep lane pressure while picking up ground souls and shooting/denying floating orbs.',
    cautionTip: 'Early Guardians have heavy damage resistance—avoid greedy dives early.',
  },
  {
    id: 'm-02',
    objectiveId: 'small-camp',
    minute: 2,
    timeLabel: '2:00',
    phase: 'early',
    title: 'T1 Small Jungle Camps Spawn',
    categoryLabel: 'Jungle',
    summary: 'Side-lane T1 small camps spawn and respawn 1:25 after the entire camp is cleared.',
    actionTip: 'Shove your wave under the enemy Guardian, quickly clear the small camp, and return before the next wave.',
    cautionTip: 'Clearing camps while your own troopers die to tower usually results in a net soul loss.',
  },
  {
    id: 'm-03',
    objectiveId: 'crates-statues',
    minute: 3,
    timeLabel: '3:00',
    phase: 'early',
    title: 'Crates & Golden Statues Appear',
    categoryLabel: 'Buffs & Boxes',
    summary: 'Breakable crates, pots, and golden statues spawn map-wide (2:45 respawn, 5:00 in the tunnels). Statues have ~50% chance to grant permanent stats.',
    actionTip: 'Break crates and statues along your rotation and recall paths to stack permanent stats.',
    cautionTip: 'Only Tough Crates need a heavy melee. Normal crates and Golden Statues also break to bullets or a dash.',
  },
  {
    id: 'm-05',
    objectiveId: 'bridge-buff',
    minute: 5,
    timeLabel: '5:00',
    phase: 'early',
    title: 'Bridge Buffs & T2 Medium Camps Unlock',
    categoryLabel: 'Powerups',
    summary: 'Temporary Bridge Buffs (Gun, Casting, Movement, Survival) spawn every 5 minutes and last 2:40. T2 medium camps also appear.',
    actionTip: 'Pre-push your lane around 4:40 so you reach the bridge right at 5:00 to win the next trade.',
    cautionTip: 'Giving Movement or Casting buffs to enemy pickmakers often leads to immediate side-lane ganks.',
  },
  {
    id: 'm-08',
    objectiveId: 'sinners-sacrifice',
    minute: 8,
    timeLabel: '8:00',
    phase: 'mid_transition',
    title: 'Sinner’s Sacrifice & T3 Large Camps Unlock',
    categoryLabel: 'Key Timing',
    summary: 'Jungle slot machines (Sinner’s Sacrifice) and T3 large camps spawn as laning opens into full roaming.',
    actionTip: 'Land a heavy melee when every light is lit on Sinner’s Sacrifice for 4 permanent buffs (a light melee gives only 1).',
    cautionTip: 'Each punch deals 80 + 1% max HP self-damage—watch out for enemy assassins invading low-HP farmers.',
  },
  {
    id: 'm-10',
    objectiveId: 'soul-urn',
    minute: 10,
    timeLabel: '10:00',
    phase: 'mid_transition',
    title: 'First Soul Urn Spawns',
    categoryLabel: 'Team Econ',
    summary: 'The Soul Urn spawns at one end of the map (every 5:00, alternating sides). Delivering it to the other end pays souls (950 at 10:00) and gives the runner 4 permanent buffs.',
    actionTip: 'Assign one carrier while teammates escort and zone. If you cannot contest, trade for the opposite-side Walker.',
    cautionTip: 'The carrier cannot parry and drops it to any melee hit or stun. The reward starts draining 45 seconds after pickup.',
  },
  {
    id: 'm-11',
    objectiveId: 'unstable-rift',
    minute: 11,
    timeLabel: '11:00',
    phase: 'mid_transition',
    title: 'First Unstable Rift',
    categoryLabel: 'Rift',
    summary: 'Opens on one of the side lanes somewhere between 10:00 and 12:00, then about every 7 minutes. Hold the circle for about 12 seconds to win team souls and empowered troopers.',
    actionTip: 'Shove your wave when it is announced, then group. After winning it, hit that lane’s tower together with the empowered troopers.',
    cautionTip: 'You cannot capture while any enemy is in the circle. If you are outnumbered, trade for a tower or camps on the far side.',
  },
  {
    id: 'm-12',
    objectiveId: 'guardian',
    minute: 12,
    timeLabel: '12:00',
    phase: 'mid_transition',
    title: 'Guardians at Their Weakest · Siege Phase',
    categoryLabel: 'Siege',
    summary: 'Guardian resistance is gone by 6:00, and by 12:00 they take 50% extra damage. Walker resistance is gone by 9:00 and keeps dropping until 18:00.',
    actionTip: 'Prioritize destroying the first enemy Walker to unlock Flex Slot #1 for your entire team.',
    cautionTip: 'Missing your 4.8k category spike or 3,200 core item by this point makes mid-game skirmishes tough.',
  },
  {
    id: 'm-15',
    objectiveId: 'soul-urn',
    minute: 15,
    timeLabel: '15:00',
    phase: 'mid_objective',
    title: '2nd Soul Urn & Bridge Buff · 2nd Walker Contest',
    categoryLabel: 'Mid Control',
    summary: 'The 2nd Urn overlaps with the 3rd Bridge Buff spawn, frequently triggering the biggest mid-game teamfight.',
    actionTip: 'Run 2-player pairs across side waves and T2/T3 camps, then collapse onto a Walker when enemies split.',
    cautionTip: 'With 3+ players in one lane each gets 36% or less, and the waves in the empty lanes are lost.',
  },
  {
    id: 'm-20',
    objectiveId: 'mid-boss',
    minute: 20,
    timeLabel: '20:00',
    phase: 'mid_objective',
    title: 'Mid Boss Window & Flex Slots 2–3',
    categoryLabel: 'Mid Boss',
    summary: 'Carries now have enough DPS to burn Mid Boss cleanly right after securing 2–3 picks.',
    actionTip: 'After killing 2 enemies, ping enemy Walkers or Mid Boss immediately instead of scattering into allied camps.',
    cautionTip: 'Three crystals land at different spots and each takes a heavy melee. Enemies can take them too, so guard the pit.',
  },
  {
    id: 'm-30',
    objectiveId: 'patron',
    minute: 30,
    timeLabel: '30:00+',
    phase: 'late',
    title: 'Late-Game Full Build (Shrines & Patron)',
    categoryLabel: 'Endgame',
    summary: 'Long respawn timers mean a single late pick or Mid Boss converts straight into Shrines and Patron.',
    actionTip: 'Sell 800–1,600 bridge items for 6,400 finishers/counters and move together as a unit.',
    cautionTip: 'Getting caught alone off-vision means a long death timer, which is enough time to lose the game.',
  },
];

export const MAP_OBJECTIVES: MapObjectiveSpec[] = [
  {
    id: 'trooper',
    name: 'レーントルーパー',
    enName: 'Lane Troopers',
    category: 'early',
    firstSpawnMin: 0,
    firstSpawnLabel: '0:00',
    respawnLabel: '30秒ごと（後半は短縮）',
    soulType: '確定ソウル（地上回収＋空中オーブ）',
    meaning: 'いちばん安定した収入源。10分に1回分を1人で取ると480ソウル。ほかの行動は、これを捨てる価値があるかで考える。',
    rewardSummary: '1体100ソウル＋毎分2。半分は地上に落ち（18秒で消える。10分以降は40秒）、半分は空中オーブになる。',
    howToTake: 'ラストヒットで確実に出現させ、自軍緑オーブを撃って確定、敵オレンジオーブを撃ってディナイする。',
    proTip: '近接攻撃でとどめを刺すと空中オーブの分が自動で確定するため、ディナイされない。',
  },
  {
    id: 'small-camp',
    name: 'T1 小型ジャングル',
    enName: 'Small Denizen Camp',
    category: 'early',
    firstSpawnMin: 2,
    firstSpawnLabel: '2:00',
    respawnLabel: '全滅後 1:25',
    soulType: '非確定ソウル（Unsecured）',
    meaning: 'ウェーブを待つ間の小遣い稼ぎ。ウェーブを捨ててまで行く場所ではない。',
    rewardSummary: '1体43ソウル＋毎分1.5%。金額は小さいが、序盤のレーンの合間に差をつけられる。',
    howToTake: '敵ウェーブを押し返した後、または次のウェーブが到着するまでの15秒間で素早く処理する。',
    proTip: 'リポップタイマーは「キャンプ内の全滅」から開始。1体でも残すと次が湧かないため必ず狩り切る。',
  },
  {
    id: 'crates-statues',
    name: '木箱・黄金像',
    enName: 'Crates & Golden Statues',
    category: 'early',
    firstSpawnMin: 3,
    firstSpawnLabel: '3:00',
    respawnLabel: '破壊後 2:45（地下トンネルは5:00）',
    soulType: '非確定ソウル ＋ 永続バフ',
    meaning: '像8個で、壺1回分とだいたい同じ数の永続バフになる。わざわざ回るより、移動のついでに割るのが得。',
    rewardSummary: '木箱は少額ソウル。黄金像は50%の確率で永続バフを1つ付与（種類と数値は上の「永続バフ」）。',
    howToTake: '普通の箱と黄金像は射撃やダッシュで割れる。固い箱だけはヘビーメレーが必要。',
    proTip: '永続バフは10分と30分で1つあたりの効果が上がる。移動のついでに割り続けると、試合後半ほど差が出る。',
  },
  {
    id: 'bridge-buff',
    name: '橋バフ（パワーアップ）',
    enName: 'Bridge Buffs',
    category: 'mid',
    firstSpawnMin: 5,
    firstSpawnLabel: '5:00',
    respawnLabel: '5:00周期（5/10/15分…）',
    soulType: '一時戦闘バフ',
    meaning: '800ソウルのアイテム1〜2個分を2分40秒借りられる。直後に戦うかタワーを攻める予定があるなら取りに行く。',
    rewardSummary: '銃・スキル・移動・耐久の4種類。効果は2分40秒続き、試合時間とともに強くなる（詳しくは上の一覧）。',
    howToTake: '4:40までにレーンを押し、5:00・10:00・15:00に出た直後、ヘビーメレーで叩いて取る。',
    proTip: '自分に合わない種類でも、敵の主力に渡さないために取る価値がある。',
  },
  {
    id: 'medium-large-camp',
    name: 'T2 中型 / T3 大型ジャングル',
    enName: 'Medium & Large Camps',
    category: 'mid',
    firstSpawnMin: 5,
    firstSpawnLabel: 'T2: 5:00 / T3: 8:00',
    respawnLabel: 'T2: 4:40 / T3: 5:20',
    soulType: '非確定ソウル（高額）',
    meaning: 'レーンが押し終わって手が空いたときの、いちばん手軽な稼ぎ場所。倒されると落とすので、狩ったら早めに使う。',
    rewardSummary: 'T2は1体85、T3は1体189ソウル（どちらも毎分1.5%ずつ増える）。非確定ソウルが一気に増えるので、使う前に倒されないよう注意する。',
    howToTake: '範囲スキルや貫通火力があるヒーローが担当し、敵陣側のキャンプを奪えれば実質2倍差になる。',
    proTip: 'ショップに寄る直前に狩ると、非確定ソウルが確定化する前にデスで落とす事故を防げる。',
  },
  {
    id: 'sinners-sacrifice',
    name: 'シナーズ・サクリファイス',
    enName: "Sinner's Sacrifice (Punch Machine)",
    category: 'major',
    firstSpawnMin: 8,
    firstSpawnLabel: '8:00',
    respawnLabel: '全破壊後 5:00',
    soulType: '非確定ソウル ＋ 永続バフ複数',
    meaning: '成功すれば、1人で壺1回分と同じ4つの永続バフが手に入る。運ばなくてよい代わりに、HPが減って狙われやすくなる。',
    rewardSummary: '1発ごとに「80 ＋ 最大HP1%」のダメージを受ける代わりに、ソウルを獲得。最後のタイミングを合わせると永続バフも出る（ヘビーで4つ、ライトで1つ）。',
    howToTake: 'HPを削り切った最後、上部のターゲットランプが全点灯するタイミングに合わせてヘビーメレーを入れる。',
    proTip: '自傷でHPが減るため、敵が近くに見えない時だけ叩き、叩き終えたら回復手段や帰還を確保する。',
  },
  {
    id: 'soul-urn',
    name: 'ソウルアーン（魂の壺）',
    enName: 'Soul Urn',
    category: 'major',
    firstSpawnMin: 10,
    firstSpawnLabel: '10:00',
    respawnLabel: '5:00ごと（左右交互）',
    soulType: 'ソウル ＋ 運んだ人に永続バフ4つ',
    meaning: '10分なら、ウェーブ約2回分のソウルと、試合の最後まで残る4つの小さな強化が、運んだ1人に入る。',
    rewardSummary: '届けると 250 ＋ 出現した分×70 ソウル（15分なら1,300）。玉で出るので、敵に撃たれると減る。負けているチームの運び手には耐性が付く。',
    howToTake: '反対側の端まで運ぶ。拾って45秒以内が満額。運搬中はパリィとジップラインが使えない。',
    proTip: '運搬役は1人にして味方は「敵と納品地点の間」で迎撃陣形を敷く。劣勢時は敵の壺回収を止めれば逆転の起点になる。',
  },
  {
    id: 'unstable-rift',
    name: '不安定な裂け目',
    enName: 'Unstable Rift',
    category: 'major',
    firstSpawnMin: 10,
    firstSpawnLabel: '10:00〜12:00',
    respawnLabel: '約7:00ごと（±1分）',
    soulType: 'チーム全体ソウル ＋ 強化トルーパー',
    meaning: 'ソウルより、強化トルーパーを盾にしてタワーを折るチャンスが本命。取ったら必ずそのレーンを攻める。',
    rewardSummary: '1,482ソウル（13分以降は毎分222ずつ増加）をチームで均等に分ける。さらに、そのレーンに強化トルーパーが5体以上出る。',
    howToTake: 'サイドレーンに開く半径20mの円に入り、敵を追い出して約12秒で確保する。',
    proTip: '負けているチームは強化トルーパーの数が増え、確保も速くなる。逆転を狙うなら最優先で集まる。',
  },
  {
    id: 'mid-boss',
    name: 'ミッドボス ＆ リジュビネーター',
    enName: 'Mid Boss & Rejuvenator',
    category: 'major',
    firstSpawnMin: 0,
    firstSpawnLabel: '0:00常駐（中〜終盤推奨）',
    respawnLabel: '討伐後 7:00 → 6:00 → 以降5:00',
    soulType: 'チーム全体ソウル ＋ 復活バフ',
    meaning: '3分間、倒されても起き上がれるチームになる。試合を終わらせに行くための切り札。',
    rewardSummary: '倒すとクリスタルが3つ落ち、ヘビーメレーで取るたびにチームの復活1回分になる（3分間・1人1回まで）。チームのソウルと永続バフも入る。',
    howToTake: '敵を2人以上倒すか視界で逆サイドにいるのを確認してからピット内で削り、CC・ノックバックで敵の奪取を弾く。',
    proTip: '敵がクリスタルを横取りしに来るため、1〜2人はボスを殴らず、敵の侵入を止める役に回る。',
  },
];

export const MAP_OBJECTIVES_EN: MapObjectiveSpec[] = [
  {
    id: 'trooper',
    name: 'Lane Troopers',
    enName: 'Core Wave Income',
    category: 'early',
    firstSpawnMin: 0,
    firstSpawnLabel: '0:00',
    respawnLabel: 'Every 30s (faster late)',
    soulType: 'Secured Souls (Ground + Floating Orb)',
    meaning: 'Your steadiest income: 480 souls for a full solo wave at 10:00. Judge everything else by whether it is worth giving one up.',
    rewardSummary: '100 souls each, +2 per minute. Half drops on the ground (gone after 18s, or 40s from 10:00 on); the other half becomes a floating orb.',
    howToTake: 'Last-hit reliably, shoot green friendly orbs to secure, and shoot orange enemy orbs to deny.',
    proTip: 'Finishing a trooper with melee secures the floating-orb half automatically, so it cannot be denied.',
  },
  {
    id: 'small-camp',
    name: 'Small Denizen Camp (T1)',
    enName: 'Small Jungle',
    category: 'early',
    firstSpawnMin: 2,
    firstSpawnLabel: '2:00',
    respawnLabel: '1:25 after full clear',
    soulType: 'Unsecured Souls',
    meaning: 'Pocket money while you wait for the next wave. Never give up a wave for it.',
    rewardSummary: '43 souls per creep, +1.5% per minute. Small, but steady extra income between early waves.',
    howToTake: 'Clear quickly in the 15-second window after shoving your lane wave into the enemy Guardian.',
    proTip: 'The respawn timer only starts once the entire camp is cleared—never leave one creep behind.',
  },
  {
    id: 'crates-statues',
    name: 'Crates & Golden Statues',
    enName: 'Breakables & Stat Buffs',
    category: 'early',
    firstSpawnMin: 3,
    firstSpawnLabel: '3:00',
    respawnLabel: '2:45 after break (tunnels 5:00)',
    soulType: 'Unsecured Souls + Permanent Buffs',
    meaning: 'Eight statues average as many permanent buffs as one Urn run. Break them on your way rather than making a trip.',
    rewardSummary: 'Crates grant bonus souls. Golden Statues have a 50% chance to give one permanent buff (see the table above for values).',
    howToTake: 'Shoot or dash through normal crates and Golden Statues. Only Tough Crates need a heavy melee.',
    proTip: 'Each permanent buff gets stronger at 10:00 and again at 30:00, so statues broken along your path keep paying off later.',
  },
  {
    id: 'bridge-buff',
    name: 'Bridge Buffs',
    enName: 'Temporary Powerups',
    category: 'mid',
    firstSpawnMin: 5,
    firstSpawnLabel: '5:00',
    respawnLabel: 'Every 5:00 (5/10/15m...)',
    soulType: 'Temporary Combat Buff',
    meaning: 'You borrow one or two 800-soul items for 2:40. Go for it when a fight or a tower push comes right after.',
    rewardSummary: 'One of four kinds: Gun, Casting, Movement, or Survival. Lasts 2:40 and gets stronger as the match goes on (details above).',
    howToTake: 'Shove your wave by 4:40, then claim it with a heavy melee right as it spawns at 5:00 / 10:00 / 15:00.',
    proTip: 'Even if a buff is not ideal for your hero, taking it away from an enemy carry is worth it.',
  },
  {
    id: 'medium-large-camp',
    name: 'Medium (T2) & Large (T3) Camps',
    enName: 'Mid-Game Jungle',
    category: 'mid',
    firstSpawnMin: 5,
    firstSpawnLabel: 'T2: 5:00 / T3: 8:00',
    respawnLabel: 'T2: 4:40 / T3: 5:20',
    soulType: 'High-Value Unsecured Souls',
    meaning: 'The easiest income once your lane is pushed. You drop it on death, so spend it soon after.',
    rewardSummary: 'T2 pays 85 and T3 pays 189 souls per creep (both +1.5% per minute). Unsecured Souls pile up fast and drop on death.',
    howToTake: 'Clear with AoE or piercing DPS heroes; stealing enemy-side camps creates a double swing in economy.',
    proTip: 'Clear large camps right before visiting a shop so you spend Unsecured Souls before risking a fight.',
  },
  {
    id: 'sinners-sacrifice',
    name: "Sinner's Sacrifice",
    enName: 'Jungle Punch Machine',
    category: 'major',
    firstSpawnMin: 8,
    firstSpawnLabel: '8:00',
    respawnLabel: '5:00 after clear',
    soulType: 'Unsecured Souls + Multiple Permanent Buffs',
    meaning: 'Hit the jackpot and you get the same 4 permanent buffs as an Urn run without carrying anything. The price is low HP, which makes you a target.',
    rewardSummary: 'Each hit costs you 80 + 1% max HP and pays souls. Time the last hit for permanent buffs: 4 with a heavy melee, 1 with a light one.',
    howToTake: 'Bring the machine to its final hit, then land a heavy melee right as the jackpot lights illuminate on top.',
    proTip: 'Because self-damage lowers your HP, only punch when enemies are accounted for and have regen or a safe exit ready.',
  },
  {
    id: 'soul-urn',
    name: 'Soul Urn',
    enName: 'Team Economy Objective',
    category: 'major',
    firstSpawnMin: 10,
    firstSpawnLabel: '10:00',
    respawnLabel: 'Every 5:00 (alternating sides)',
    soulType: 'Souls + 4 Permanent Buffs for the Runner',
    meaning: 'At 10:00 one runner gets about two waves of souls plus four small upgrades that last all match.',
    rewardSummary: 'Pays 250 + 70 per minute of spawn time (1,300 at 15:00), released as orbs that enemies can deny. A trailing team’s runner gains resistances.',
    howToTake: 'Carry it to the opposite end of the map. Full value within 45 seconds of pickup. The carrier cannot parry or use ziplines.',
    proTip: 'Have one player carry while teammates screen between the drop-off and enemies. One melee hit makes an enemy runner drop it.',
  },
  {
    id: 'unstable-rift',
    name: 'Unstable Rift',
    enName: 'Side-Lane Capture Point',
    category: 'major',
    firstSpawnMin: 10,
    firstSpawnLabel: '10:00–12:00',
    respawnLabel: 'About every 7:00 (±1m)',
    soulType: 'Team Souls + Empowered Troopers',
    meaning: 'The real prize is a tower push behind the empowered troopers, not the souls. Always hit that lane after winning it.',
    rewardSummary: '1,482 souls (+222 per minute from 13:00) split evenly across the team, plus at least 5 empowered troopers in that lane.',
    howToTake: 'Enter the 20 m circle on the side lane, clear enemies out, and hold it for about 12 seconds.',
    proTip: 'A trailing team gets more empowered troopers and captures faster, so treat it as the top comeback objective.',
  },
  {
    id: 'mid-boss',
    name: 'Mid Boss & Rejuvenator',
    enName: 'Game-Ending Objective',
    category: 'major',
    firstSpawnMin: 0,
    firstSpawnLabel: 'Present 0:00 (Mid–Late Target)',
    respawnLabel: '7:00 after kill, then 6:00, then 5:00',
    soulType: 'Team Souls + Rejuvenator Revive Buff',
    meaning: 'For 3 minutes your team gets back up after dying. It is your ticket to end the game.',
    rewardSummary: 'Three crystals drop on death. Each heavy-meleed crystal gives the team one revive for 3 minutes (one per player), plus team souls and permanent buffs.',
    howToTake: 'Start after killing 2+ enemies or spotting them across the map; zone the pit with CC and knockbacks.',
    proTip: 'Enemies will come to steal the crystals, so have 1–2 players hold the entrances instead of hitting the boss.',
  },
];

export const SOUL_SHARING_TIERS: SoulSharingTier[] = [
  {
    players: 1,
    label: '1人（ソロ回収）',
    perPlayerPct: 100,
    teamTotalPct: 100,
    verdict: '個人の収入は最大',
    explanation: 'ウェーブを独り占めできる。キャリーを早く育てたいときや、空いたレーンを受け持つときの基本。',
  },
  {
    players: 2,
    label: '2人（ペア回収）',
    perPlayerPct: 54,
    teamTotalPct: 108,
    verdict: '合計が増えて安全（おすすめ）',
    explanation: '1人54%ずつで合計108%。少し得をするうえ、ガンクにも2人で対応できる。',
  },
  {
    players: 3,
    label: '3人同じレーン',
    perPlayerPct: 36,
    teamTotalPct: 108,
    verdict: '短時間なら問題なし',
    explanation: '合計は2人のときと同じ108%。ただし1人の取り分は36%に下がり、他のレーンが空く。タワーを攻める間だけにする。',
  },
  {
    players: 4,
    label: '4人同じレーン',
    perPlayerPct: 25,
    teamTotalPct: 100,
    verdict: '長居はしない',
    explanation: '合計は100%。1人の取り分は4分の1になり、残り2人で他の2レーンを見ることになる。',
  },
  {
    players: 5,
    label: '5人同じレーン',
    perPlayerPct: 20,
    teamTotalPct: 100,
    verdict: '壊しきるときだけ',
    explanation: '合計は100%でも、他のレーンのウェーブはほぼ失う。タワーやミッドボスに直結するときだけ集まる。',
  },
  {
    players: 6,
    label: '6人全員同じレーン',
    perPlayerPct: 16,
    teamTotalPct: 96,
    verdict: '決めきるときだけ',
    explanation: '1人16%で、合計も96%に下がる。空いた2レーンのウェーブを丸ごと失うので、試合を決める場面に限る。',
  },
];

export const SOUL_SHARING_TIERS_EN: SoulSharingTier[] = [
  {
    players: 1,
    label: '1 Player (Solo Farm)',
    perPlayerPct: 100,
    teamTotalPct: 100,
    verdict: 'Highest Personal Income',
    explanation: 'You keep the whole wave. The default for feeding a carry or covering an empty lane.',
  },
  {
    players: 2,
    label: '2 Players (Pair)',
    perPlayerPct: 54,
    teamTotalPct: 108,
    verdict: 'Slight Bonus and Safer (Recommended)',
    explanation: '54% each for 108% total. A small bonus, and two of you can answer a gank.',
  },
  {
    players: 3,
    label: '3 Players in One Lane',
    perPlayerPct: 36,
    teamTotalPct: 108,
    verdict: 'Fine for a Short Push',
    explanation: 'The total is still 108%, but each share falls to 36% and another lane is left open. Keep it to the length of a tower push.',
  },
  {
    players: 4,
    label: '4 Players in One Lane',
    perPlayerPct: 25,
    teamTotalPct: 100,
    verdict: 'Do Not Linger',
    explanation: '100% total, but you each get a quarter while two teammates cover the other two lanes.',
  },
  {
    players: 5,
    label: '5 Players in One Lane',
    perPlayerPct: 20,
    teamTotalPct: 100,
    verdict: 'Only to Finish an Objective',
    explanation: 'Still 100% total, but most waves elsewhere are lost. Group like this only when it leads straight to a tower or Mid Boss.',
  },
  {
    players: 6,
    label: 'All 6 Players Grouped',
    perPlayerPct: 16,
    teamTotalPct: 96,
    verdict: 'Only to End the Game',
    explanation: '16% each and 96% total, while both other lanes lose every wave. Save it for deciding moments.',
  },
];

export const STRUCTURE_PROGRESSION: StructureProgressionItem[] = [
  {
    id: 'guardian',
    name: 'ガーディアン（第1防衛）',
    enName: 'Lane Guardian',
    laneRule: '各レーン1基（計3基）',
    flexUnlock: 'Flex枠は解放されない（チームソウル＋前線前進のみ）',
    meaning: '壊すと敵の安全な場所が減り、自分たちが動ける範囲が広がる。ただし装備枠は増えないので、本当の目標はその奥のWalker。',
    resistanceMechanic: 'HP5,500。ダメージ耐性は50%から始まり6分でなくなる。12分には受けるダメージが50%増える。近づくと殴ってくるが、これはパリィできる。',
    priorityTip: '序盤に無理に割り切るより、ウェーブを押し付けて敵が下がった隙に少し削り、橋バフ・キャンプへ繋ぐ。',
  },
  {
    id: 'walker',
    name: 'ウォーカー（第2防衛）',
    enName: 'Lane Walker',
    laneRule: '各レーン1基（計3基）',
    flexUnlock: '1本破壊ごとにチーム全員のFlexスロットが1枠解放（計3枠・最大12装備）',
    meaning: '6人全員がアイテムを1つ多く持てる。1本で、チームに装備6個分の余裕ができる。',
    resistanceMechanic: 'HPは1本目6,000、2本目9,000、3本目12,000。耐性は9分でなくなり、18分まで柔らかくなり続ける。踏みつけは350＋最大HP15%と2秒スタンで、パリィできない。',
    priorityTip: '中盤の最重要目標。1本目のWalkerを先に折るとチーム全員が装備を1つ多く積めるため、集団戦が劇的に有利になる。',
  },
  {
    id: 'shrine',
    name: 'シュライン（本陣防衛）',
    enName: 'Base Guardians & Shrines',
    laneRule: '本陣内に2基のShrine（手前にBase Guardian）',
    flexUnlock: '2基とも破壊するとPatronを攻撃できるようになる',
    meaning: 'ここまで来たら、あと一歩で勝ち。2基とも壊すまでPatronにはダメージが入らない。',
    resistanceMechanic: 'どこか1レーンのBase Guardianを2体とも倒すと攻撃できる。HPは1基目5,000、2基目10,000。味方トルーパーが近くにいないと硬く、1人で壊すのは難しい。',
    priorityTip: '3レーンのうち2レーン以上のウェーブを同時に押し上げてから本陣へ入ると、守備側を分断して安全に割れる。',
  },
  {
    id: 'patron',
    name: 'パトロン（最終コア）',
    enName: 'Weakened Patron (Pit)',
    laneRule: '第1形態 → 地下ピット内の第2形態',
    flexUnlock: '第2形態（Weakened Patron）のHPを0にすると勝利',
    meaning: 'これを倒した時点で勝ち。キル数やソウルで負けていても関係ない。',
    resistanceMechanic: 'HPは12,000で、時間とともに増える。第1形態を倒すと本陣のピットへ移る。倒した時点で敵の復活待ちが短くなるので、残り時間に注意する。',
    priorityTip: 'Rejuvenator所持中か敵の3人以上が長期デス中なら即決め切り、敵が全員復活しそうなら無理せず下がって次を待つ。',
  },
];

export const STRUCTURE_PROGRESSION_EN: StructureProgressionItem[] = [
  {
    id: 'guardian',
    name: 'Lane Guardian (Tier 1)',
    enName: 'First Defense',
    laneRule: '1 per lane (3 total)',
    flexUnlock: 'Does NOT unlock Flex Slots (grants team souls & map pressure)',
    meaning: 'Enemies lose a safe spot and your team gains room to move. It gives no item slot, though, so the Walker behind it is the real target.',
    resistanceMechanic: '5,500 HP. Starts with 50% damage resistance, gone by 6:00; by 12:00 it takes 50% extra damage. Its close-range slam can be parried.',
    priorityTip: 'Instead of forcing dives early, chip it after pushing enemies out, then rotate to Bridge Buffs or camps.',
  },
  {
    id: 'walker',
    name: 'Lane Walker (Tier 2)',
    enName: 'Flex Slot Gatekeeper',
    laneRule: '1 per lane (3 total)',
    flexUnlock: 'Each Walker destroyed unlocks +1 Flex Slot for the whole team (up to 3 Flex / 12 total items)',
    meaning: 'All six of you can carry one more item. That is room for six extra items from a single tower.',
    resistanceMechanic: 'HP is 6,000 for the first, 9,000 for the second, 12,000 for the last. Resistance is gone by 9:00 and keeps dropping until 18:00. Its stomp (350 + 15% max HP, 2s stun) cannot be parried.',
    priorityTip: 'Top mid-game priority. Taking the first Walker gives your entire team +1 extra item slot (6 slots of value across the team).',
  },
  {
    id: 'shrine',
    name: 'Base Guardians & Shrines',
    enName: 'Base Defense',
    laneRule: '2 Shrines inside Base (behind Base Guardians)',
    flexUnlock: 'Destroying both Shrines removes Patron invulnerability',
    meaning: 'You are one step from winning, but the Patron takes no damage until both are down.',
    resistanceMechanic: 'Vulnerable once both Base Guardians of any one lane are down. 5,000 HP for the first, 10,000 for the second. Without allied troopers nearby they are heavily protected, so solo backdoors rarely work.',
    priorityTip: 'Sync at least 2 pushed lane waves before breaching base so defenders are forced to split.',
  },
  {
    id: 'patron',
    name: 'Patron (Final Core)',
    enName: 'Phase 1 → Weakened Patron (Pit)',
    laneRule: 'Phase 1 → Pit Phase 2',
    flexUnlock: 'Reducing Weakened Patron to 0 HP wins the match',
    meaning: 'Kill this and you win, no matter who leads in kills or souls.',
    resistanceMechanic: '12,000 HP, growing over time. After Phase 1 it moves into the pit in their base. Breaking Phase 1 also shortens enemy respawns, so watch the timers.',
    priorityTip: 'Commit to ending when holding Rejuvenator or with 3+ enemies on long death timers; reset cleanly if enemies respawn together.',
  },
];

export const MACRO_DECISION_PLAYS: MacroDecisionPlay[] = [
  {
    id: 'play-ahead-1',
    situation: 'ahead',
    title: 'キルを取ったら「自陣ジャングル」に戻らない',
    trigger: '中盤で敵を1〜2人倒し、人数有利ができた直後',
    doAction: '一番近い敵のWalkerへウェーブを押し込んで削るか、敵陣ジャングル・Sinner’sを奪って帰る。',
    avoidAction: '自陣側の安全地帯に戻ってT1/T2キャンプをゆっくり狩り、敵に復活と防衛準備の時間を与えること。',
    reason: '敵がいない時間は「相手陣地の資源（タワー・敵キャンプ・Urn）」を奪える唯一のボーナスタイムだからです。',
  },
  {
    id: 'play-ahead-2',
    situation: 'ahead',
    title: 'Flexスロット解放のためのWalker優先ローテーション',
    trigger: '自軍が1本もWalkerを折れておらず、9枠が埋まり始めた12〜18分',
    doAction: '味方と2〜3人で一番HPが減っている敵Walker側へウェーブを集め、1本目を確実に折り切る。',
    avoidAction: '意味のない中央お見合いで3人以上同じウェーブを分け合い続けること。',
    reason: 'Walker 1本＝チーム全員に装備枠＋1。実質6スロット分のステータス差が一気に生まれます。',
  },
  {
    id: 'play-even-1',
    situation: 'even',
    title: 'Soul Urnを「囮」にして逆サイドを取る二択',
    trigger: '10:00 / 15:00 のSoul Urn出現時、正面の集団戦が互角の展開',
    doAction: '1〜2人がUrn付近の視界とプレッシャーを見せ、機動力の高い味方が逆サイドのWalkerやT3を押し切る。',
    avoidAction: '相手が5人待ち構えている納品地点へ無策で突っ込み、壺ごと全滅して大差をつけられること。',
    reason: 'Urnを運ぶ構えを見せるだけで相手は動くしかなくなるため、先にレーンを押しておけば両取りまたは安全交換ができます。',
  },
  {
    id: 'play-even-2',
    situation: 'even',
    title: 'ウェーブを押し切って「ミニマップから消える」',
    trigger: '全レーン膠着中、自分の担当レーンを敵Guardian/Walker前まで押し終えた時',
    doAction: 'そのまま敵タワー下で長居せず、すぐ視界外へ抜けて他レーン寄り・木箱・中立狩りに移る。',
    avoidAction: '視界に映ったまま敵タワー前で次のウェーブを待ち、3人ガンクを貰ってデスすること。',
    reason: 'ミニマップから消えるだけで敵は「ガンクが来るかも」と警戒せざるを得ず、味方全体が安全に動けます。',
  },
  {
    id: 'play-behind-1',
    situation: 'behind',
    title: '劣勢時のSoul Urnと非確定ソウル管理',
    trigger: 'チーム総ソウルで5,000以上負けている展開',
    doAction: 'サイドの空きウェーブを即処理して自軍から近いショップで使い切り、敵のUrn納品だけは全員で阻止を狙う。',
    avoidAction: '非確定ソウル（袋）を1,500以上抱えたまま暗い敵陣へ入って落とし、敵に賞金を献上すること。',
    reason: '敵の壺はメレー1発で落とせるため、負けていても止めやすい目標です。1人の孤立デスをなくすだけでも、敵のMid Boss着手を遅らせられます。',
  },
  {
    id: 'play-behind-2',
    situation: 'behind',
    title: 'Mid Bossスティール・時間稼ぎの判断',
    trigger: '劣勢時に敵がMid Boss（ピット）を触り始めた時',
    doAction: '単騎で飛び込まず「ウェーブを押し上げて基地を守れる状態」を作り、AOEウルトやノックバックを持つ味方とタイミングを合わせてクリスタル奪取のみ狙う。',
    avoidAction: '敵5人の中に1人ずつ順番に突っ込んで全滅し、そのままRejuvenator付きでエンドされること。',
    reason: 'Mid BossはHPを削るより「最後のクリスタルメレー」を邪魔する方が成功率が高く、仮に取られても3分耐えればバフは切れます。',
  },
  {
    id: 'play-respawn-1',
    situation: 'respawn',
    title: 'リスポーン直後の動線最適化（木箱・ジップライン）',
    trigger: 'デス復帰後、または買い物リターン直後',
    doAction: 'まず最も味方がおらずタワーに迫っているウェーブを確認し、道中の木箱・黄金像を割りながらジップラインブーストで回収に向かう。',
    avoidAction: '味方がすでに2人いるレーンへジップラインで合流し、ソウルを3人で分ける（1人36%）こと。',
    reason: '空いているレーン1ウェーブ＋道中の木箱だけで300〜500ソウル差を毎分積み上げられます。',
  },
];

export const MACRO_DECISION_PLAYS_EN: MacroDecisionPlay[] = [
  {
    id: 'play-ahead-1',
    situation: 'ahead',
    title: 'After a Pick, Do Not Retreat to Your Own Jungle',
    trigger: 'Right after getting 1–2 mid-game picks for a numbers advantage',
    doAction: 'Shove the nearest wave into an enemy Walker, or invade enemy jungle camps & Sinner’s Sacrifice on your way out.',
    avoidAction: 'Returning to safe allied T1/T2 camps and giving enemies free time to respawn and reset defenses.',
    reason: 'Enemy death timers are the only bonus window where you can take contested enemy territory (Walkers, enemy camps, Urn).',
  },
  {
    id: 'play-ahead-2',
    situation: 'ahead',
    title: 'Rotate Early to Break Your First Walker (Flex Slot #1)',
    trigger: '12–18 min mark when all 9 base slots are filling up with 0 enemy Walkers down',
    doAction: 'Group 2–3 players onto the lowest-HP enemy Walker with a stacked wave and finish it cleanly.',
    avoidAction: 'Sharing one mid wave across 3+ teammates in a pointless standoff.',
    reason: 'One Walker unlocks +1 item slot for every ally—creating an immediate 6-item advantage across your team.',
  },
  {
    id: 'play-even-1',
    situation: 'even',
    title: 'Use Soul Urn as Bait to Force Cross-Map Trades',
    trigger: '10:00 / 15:00 Soul Urn spawn during an even game state',
    doAction: 'Have 1–2 allies threaten Urn vision/pressure while mobile teammates shove the opposite Walker or steal enemy T3 camps.',
    avoidAction: 'Blindly walking the Urn into 5 waiting enemies at drop-off and getting wiped.',
    reason: 'Simply threatening Urn forces defenders to rotate—pre-pushed side lanes let you win either the Urn or a free Walker.',
  },
  {
    id: 'play-even-2',
    situation: 'even',
    title: 'Shove the Wave and Disappear Off the Minimap',
    trigger: 'Stalemate phase right after pushing your lane into an enemy Guardian/Walker',
    doAction: 'Immediately step out of vision to break boxes, farm neutral camps, or threaten a flank on an adjacent lane.',
    avoidAction: 'Sitting visibly in front of enemy towers waiting for the next wave and dying to a 3-man collapse.',
    reason: 'Being missing off the minimap creates constant gank threat, giving your teammates breathing room across the map.',
  },
  {
    id: 'play-behind-1',
    situation: 'behind',
    title: 'Manage Unsecured Souls & Contest Enemy Urn When Behind',
    trigger: 'Trailing by 5,000+ team souls',
    doAction: 'Catch open side waves safely, spend souls immediately at nearby shops, and collapse together to deny enemy Urn delivery.',
    avoidAction: 'Walking into dark enemy jungle holding 1,500+ Unsecured Souls (bag icon) and feeding a comeback-killing bounty.',
    reason: 'One melee hit drops the Urn, so it is a realistic objective to stop even when behind. Avoiding isolated deaths also delays the enemy Mid Boss.',
  },
  {
    id: 'play-behind-2',
    situation: 'behind',
    title: 'Mid Boss Steal vs. Stall Decision',
    trigger: 'Enemies start Mid Boss while your team is behind',
    doAction: 'Push lanes first so base is safe, then coordinate AoE ults/knockbacks strictly for the falling crystal melee steal—never trickle in.',
    avoidAction: 'Diving into 5 enemies one by one and getting wiped into an instant Rejuvenator push to end the game.',
    reason: 'Interrupting the final crystal punch has far higher odds than fighting in pit—and even if lost, Rejuvenator expires in 3 minutes.',
  },
  {
    id: 'play-respawn-1',
    situation: 'respawn',
    title: 'Optimize Post-Respawn Routing (Boxes & Ziplines)',
    trigger: 'Right after respawning or returning from a base shop',
    doAction: 'Check the minimap for an empty lane wave pushing toward your tower, breaking boxes/statues on the way with zipline boost.',
    avoidAction: 'Ziplining into a lane that already has 2 allies and cutting your share of the wave to 36%.',
    reason: 'Catching one solo side wave plus boxes along the route easily builds 300–500 souls/min of free recovery income.',
  },
];

export function getMacroGuideData(lang: Language) {
  if (lang === 'en') {
    return {
      phases: MACRO_PHASES_EN,
      milestones: TIMELINE_MILESTONES_EN,
      objectives: MAP_OBJECTIVES_EN,
      soulSharingTiers: SOUL_SHARING_TIERS_EN,
      structureProgression: STRUCTURE_PROGRESSION_EN,
      decisionPlays: MACRO_DECISION_PLAYS_EN,
    };
  }
  return {
    phases: MACRO_PHASES,
    milestones: TIMELINE_MILESTONES,
    objectives: MAP_OBJECTIVES,
    soulSharingTiers: SOUL_SHARING_TIERS,
    structureProgression: STRUCTURE_PROGRESSION,
    decisionPlays: MACRO_DECISION_PLAYS,
  };
}
