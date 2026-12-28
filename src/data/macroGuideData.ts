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
      '5:00の橋バフ争奪に合わせてウェーブを先に押し込んでおく',
      '8:00まではレーン外への無謀な長距離ロームでウェーブを丸ごとロストしない',
    ],
  },
  {
    key: 'mid_transition',
    label: '中盤移行・資源争奪',
    timeRange: '8:00 – 15:00',
    startMin: 8,
    endMin: 15,
    coreGoal: '8:00解禁のSinner’s・大型キャンプ・10:00のSoul Urnを起点に最初のWalker破壊（Flex 1枠目解放）を狙う',
    keyFocus: [
      '8:00になった瞬間にSinner’s SacrificeとT2/T3ジャングルへ動けるようHPと位置を整える',
      '10:00のSoul Urn前に相手レーンを押し、人数有利または囮の二択を押し付ける',
      '味方2人でウェーブを処理する「バディ制（合計130%効率）」でソウルを最大化する',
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
    coreGoal: 'Leverage 8:00 Sinner’s Sacrifice, Large Camps, and 10:00 Soul Urn to take your first enemy Walker (Flex Slot #1)',
    keyFocus: [
      'Prep HP and lane priority right before 8:00 to rotate into Sinner’s Sacrifice and T2/T3 camps',
      'Push lanes ahead of the 10:00 Soul Urn to force either a numbers advantage or a cross-map trade',
      'Farm waves in 2-player pairs ("Buddy System" = 130% total team soul efficiency)',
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
    actionTip: 'ウェーブを押しつつ、地上オーブ回収（18m以内）と空中オーブの確定/ディナイに集中する。',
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
    summary: 'マップ各地の木箱・壺・黄金像が出現（破壊後2分45秒で再湧き、地下トンネルは5分）。黄金像は約50%で恒久ステータスバフを付与。',
    actionTip: 'レーン移動やリコール帰りの動線でダッシュ通過・ヘビーメレーで破壊し、微差の恒久バフを積み上げる。',
    cautionTip: '固い箱（Tough Crate）と黄金像はヘビーメレーでないと効率よく割れない。',
  },
  {
    id: 'm-05',
    objectiveId: 'bridge-buff',
    minute: 5,
    timeLabel: '5:00',
    phase: 'early',
    title: '橋バフ（Bridge Buffs）＆ T2中型キャンプ解禁',
    categoryLabel: '中立バフ',
    summary: '橋上に一時強化バフ（武器・移動・スキル・生存）が5分周期で出現開始。中型キャンプも順次稼働。',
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
    actionTip: 'Sinner’sは最後のターゲットランプ点灯時にヘビーメレーを合わせて恒久バフを複数獲得する。',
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
    summary: '左右どちらかのサイドにSoul Urnが出現（以降5分毎に左右交互）。チーム全員のソウル＋APを増やす。',
    actionTip: '運搬役を1人決め、残りは護衛・視界確保に回る。運ぶ気がないなら逆サイドのWalkerへ圧を掛ける。',
    cautionTip: '運搬中は攻撃と一部スキルが封じられ、敵のヘビーメレーで落とされるため単独強行は危険。',
  },
  {
    id: 'm-12',
    objectiveId: 'guardian',
    minute: 12,
    timeLabel: '12:00',
    phase: 'mid_transition',
    title: 'Guardian序盤耐性の減衰完了・本格シージ帯',
    categoryLabel: 'タワー展開',
    summary: '12分までに序盤のタワー耐性が抜け、残っていたGuardianや前線Walkerが一気に削れやすくなる。',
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
    cautionTip: '3人以上が同じレーンに集まり続けるとソウル効率が84%以下へ落ち、経済差をつけられる。',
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
    cautionTip: 'Rejuvenatorクリスタルは地面到達後にメレーで破壊する必要があるため、敵の飛び込みスキルに警戒する。',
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
    cautionTip: '1人が単独で視界外に出ると40〜60秒のデス待ちから即ゲーム終了に繋がる。',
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
    actionTip: 'Keep lane pressure while securing ground souls (18m radius) and shooting/denying floating orbs.',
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
    actionTip: 'Dash through crates and heavy-melee statues along your rotation and recall paths to stack permanent stats.',
    cautionTip: 'Tough Crates and Golden Statues require a heavy melee to break efficiently.',
  },
  {
    id: 'm-05',
    objectiveId: 'bridge-buff',
    minute: 5,
    timeLabel: '5:00',
    phase: 'early',
    title: 'Bridge Buffs & T2 Medium Camps Unlock',
    categoryLabel: 'Powerups',
    summary: 'Temporary Bridge Buffs (Gun, Movement, Casting, Survival) begin spawning every 5 minutes alongside T2 medium camps.',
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
    actionTip: 'Time a heavy melee when the top jackpot lights illuminate on Sinner’s Sacrifice to earn multiple permanent buffs.',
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
    summary: 'Soul Urn spawns on one side lane (alternating sides every 5:00 after delivery), rewarding team-wide souls and AP.',
    actionTip: 'Assign one carrier while teammates escort and zone. If you cannot contest, trade for the opposite-side Walker.',
    cautionTip: 'Carrying locks out attacks/most abilities and drops on enemy heavy melee—never solo-force into dark territory.',
  },
  {
    id: 'm-12',
    objectiveId: 'guardian',
    minute: 12,
    timeLabel: '12:00',
    phase: 'mid_transition',
    title: 'Early Guardian Resistance Ends · Siege Phase',
    categoryLabel: 'Siege',
    summary: 'Early tower resistance finishes decaying by 12:00, making remaining Guardians and frontline Walkers much faster to break.',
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
    cautionTip: 'Grouping 3+ players in a single lane drops wave efficiency to 84% or lower, bleeding team economy.',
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
    cautionTip: 'The falling Rejuvenator crystal must be melee-punched on landing—guard the pit against enemy stealers.',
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
    cautionTip: 'Getting caught alone off-vision means a 40–60s death timer that can end the game immediately.',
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
    respawnLabel: '30秒ごと出撃',
    soulType: '確定ソウル（地上回収＋空中オーブ）',
    rewardSummary: 'ウェーブ価値の半分が地上（約18秒残存・半径18m自動回収）、半分が空中オーブとして放出。',
    howToTake: 'ラストヒットで確実に出現させ、自軍緑オーブを撃って確定、敵オレンジオーブを撃ってディナイする。',
    proTip: '近接攻撃でトドメを刺すとオーブが飛ばず即座に全額確定するため、ディナイされずに回収できる。',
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
    rewardSummary: '1体約60ソウル前後（5分毎に+5増加）。序盤のレーン合間に差をつける定番収入源。',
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
    soulType: '非確定ソウル ＋ 恒久バフ',
    rewardSummary: '木箱は少額ソウル。黄金像は約50%の確率で恒久バフ（銃ダメ・弾数・連射・CD短縮・HP・Spirit）を付与。',
    howToTake: '通常箱は射撃やダッシュ体当たり、黄金像と固い箱はヘビーメレーで破壊して回る。',
    proTip: '1試合で黄金像を10〜15個割れると、6,400アイテム1個分近い隠しステータス差になる。',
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
    rewardSummary: '移動速度・武器火力/無限弾薬・スキルCD/Spirit・回復/耐久の4系統からランダム出現。',
    howToTake: '4:40までにレーンを押して主導権を取り、5:00・10:00・15:00の出現直後に確保する。',
    proTip: '自分が不要な種類でも、敵の主砲（特にCastingやMovement）に渡さないために踏み潰す価値が高い。',
  },
  {
    id: 'medium-large-camp',
    name: 'T2 中型 / T3 大型ジャングル',
    enName: 'Medium & Large Camps',
    category: 'mid',
    firstSpawnMin: 5,
    firstSpawnLabel: 'T2: 5:00頃 / T3: 8:00',
    respawnLabel: 'T2: 4:40 / T3: 5:20',
    soulType: '非確定ソウル（高額）',
    rewardSummary: 'T2は約95〜、T3は約160〜ソウル／体と高額。非確定ソウルが一気に増えるため購入前まで落とさない注意が必要。',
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
    soulType: '非確定ソウル ＋ 恒久バフ複数',
    rewardSummary: '1撃ごとに「80 ＋ 最大HP1%」の自傷ダメージと引き換えに、破壊時複数の恒久ステータスバフとソウルを獲得。',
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
    respawnLabel: '回収後 5:00（左右交互）',
    soulType: 'チーム全員確定ソウル ＋ AP',
    rewardSummary: '運搬完了でチーム全員に大量のソウルとアビリティポイント（AP）を配布。劣勢チームには近接耐性の逆転補正あり。',
    howToTake: '取得後、反対サイドの納品地点まで運ぶ。運搬者は攻撃不可だが移動速度が上がる。',
    proTip: '運搬役は1人にして味方は「敵と納品地点の間」で迎撃陣形を敷く。劣勢時は敵の壺回収を止めれば逆転の起点になる。',
  },
  {
    id: 'mid-boss',
    name: 'ミッドボス ＆ リジュビネーター',
    enName: 'Mid Boss & Rejuvenator',
    category: 'major',
    firstSpawnMin: 0,
    firstSpawnLabel: '0:00常駐（中〜終盤推奨）',
    respawnLabel: '討伐後 7:00（毎回1分短縮・最短5:00）',
    soulType: 'チーム全体ソウル ＋ 復活バフ',
    rewardSummary: '撃破後、頭上から落下するクリスタルをメレーで叩くと最大3回の自動復活権（3分間・非Ultデバフ解除）とチーム報奨を獲得。',
    howToTake: '敵を2人以上倒すか視界で逆サイドにいるのを確認してからピット内で削り、CC・ノックバックで敵の奪取を弾く。',
    proTip: '敵が上から降りてクリスタルを横取り（スティール）しに来るため、ピット内ではHP削りより敵の侵入阻止を1〜2人が担当する。',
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
    respawnLabel: 'Every 30s',
    soulType: 'Secured Souls (Ground + Floating Orb)',
    rewardSummary: 'Half of a wave’s value drops on the ground (auto-collected within 18m for ~18s); the other half spawns as a floating soul orb.',
    howToTake: 'Last-hit reliably, shoot green friendly orbs to secure, and shoot orange enemy orbs to deny.',
    proTip: 'Finishing a trooper with melee immediately secures 100% of its souls with no orb—immune to enemy denies.',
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
    rewardSummary: '~60 souls per creep (+5 every 5 mins). The staple early income boost between lane waves.',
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
    rewardSummary: 'Crates grant bonus souls; Golden Statues have ~50% chance to grant permanent stats (weapon dmg, ammo, fire rate, CDR, HP, spirit).',
    howToTake: 'Dash or shoot normal crates; use heavy melee on Golden Statues and Tough Crates along rotation routes.',
    proTip: 'Breaking 10–15 Golden Statues in a match adds up to nearly a 6,400-soul item worth of hidden stats.',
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
    rewardSummary: 'Spawns one of 4 buffs on the bridges: Movement Speed, Gun/Infinite Ammo, Casting (CDR/Spirit), or Survival/Regen.',
    howToTake: 'Shove your wave by 4:40 to grab lane priority and claim the buff right on the 5:00 / 10:00 / 15:00 mark.',
    proTip: 'Even if a buff is not ideal for your hero, denying Casting or Movement from an enemy playmaker is huge value.',
  },
  {
    id: 'medium-large-camp',
    name: 'Medium (T2) & Large (T3) Camps',
    enName: 'Mid-Game Jungle',
    category: 'mid',
    firstSpawnMin: 5,
    firstSpawnLabel: 'T2: ~5:00 / T3: 8:00',
    respawnLabel: 'T2: 4:40 / T3: 5:20',
    soulType: 'High-Value Unsecured Souls',
    rewardSummary: 'T2 yields ~95+ and T3 yields ~160+ souls per creep. Rapidly builds Unsecured Souls that drop on death.',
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
    rewardSummary: 'Each melee deals 80 + 1% max HP self-damage, rewarding multiple permanent stat buffs and bonus souls upon completion.',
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
    respawnLabel: '5:00 after delivery (alternating sides)',
    soulType: 'Team-Wide Secured Souls + AP',
    rewardSummary: 'Delivering grants heavy team-wide souls and Ability Points (AP). Trailing teams benefit from comeback delivery positioning.',
    howToTake: 'Pick up the Urn and carry it to the opposite side drop-off. Carrier gets bonus move speed but cannot shoot.',
    proTip: 'Have one player carry while teammates screen between the drop-off and enemies. Stopping an enemy Urn is a prime comeback play.',
  },
  {
    id: 'mid-boss',
    name: 'Mid Boss & Rejuvenator',
    enName: 'Game-Ending Objective',
    category: 'major',
    firstSpawnMin: 0,
    firstSpawnLabel: 'Present 0:00 (Mid–Late Target)',
    respawnLabel: '7:00 after kill (-1m each, min 5:00)',
    soulType: 'Team Souls + Rejuvenator Revive Buff',
    rewardSummary: 'Meleeing the falling Rejuvenator crystal grants up to 3 automatic revives over 3 minutes (plus non-ult debuff cleanse) and team rewards.',
    howToTake: 'Start after killing 2+ enemies or spotting them across the map; zone the pit with CC and knockbacks.',
    proTip: 'Assign 1–2 players to deny enemies dropping in from above to steal the crystal melee rather than everyone tunnel-visioning boss HP.',
  },
];

export const SOUL_SHARING_TIERS: SoulSharingTier[] = [
  {
    players: 1,
    label: '1人（ソロ回収）',
    perPlayerPct: 100,
    teamTotalPct: 100,
    verdict: '個人育成・序盤ソロ向け',
    explanation: '1ウェーブの100%を独占。キャリーを最速で育てる時は単独処理が最も伸びる。',
  },
  {
    players: 2,
    label: '2人（バディ回収）',
    perPlayerPct: 65,
    teamTotalPct: 130,
    verdict: 'チーム総効率 最大（推奨）',
    explanation: '1人あたり約65%ずつ＝2人合計130%を生み出すボーナス仕様。2人1組で押して回るのが最強。',
  },
  {
    players: 3,
    label: '3人同レーン',
    perPlayerPct: 28,
    teamTotalPct: 84,
    verdict: '非効率・早期解散推奨',
    explanation: '1人あたり約28%・チーム合計84%まで急落。シージ直後以外はすぐ散開すべき。',
  },
  {
    players: 4,
    label: '4人同レーン',
    perPlayerPct: 15,
    teamTotalPct: 60,
    verdict: '大幅ロス（危険）',
    explanation: '合計60%に半減。お見合いが続くと他2レーンとジャングルを丸ごと失う。',
  },
  {
    players: 5,
    label: '5人同レーン',
    perPlayerPct: 12,
    teamTotalPct: 60,
    verdict: 'グループ強行時のみ',
    explanation: 'オブジェクト即破壊や決戦時のみ許容。長居するほどチーム経済が痩せる。',
  },
  {
    players: 6,
    label: '6人全員同レーン',
    perPlayerPct: 8,
    teamTotalPct: 48,
    verdict: '最小効率（48%）',
    explanation: '1人あたり8%しか入らず合計48%。敵がサイドを押しているだけで勝手に大差がつく。',
  },
];

export const SOUL_SHARING_TIERS_EN: SoulSharingTier[] = [
  {
    players: 1,
    label: '1 Player (Solo Farm)',
    perPlayerPct: 100,
    teamTotalPct: 100,
    verdict: 'Best for Hyper-Carry Scaling',
    explanation: 'One player claims 100% of the wave. Ideal when accelerating a single carry toward a major item spike.',
  },
  {
    players: 2,
    label: '2 Players (Buddy Pair)',
    perPlayerPct: 65,
    teamTotalPct: 130,
    verdict: 'Peak Team Efficiency (Optimal)',
    explanation: 'Each player gets ~65% = 130% total team value per wave. Rotating in pairs maximizes overall team economy.',
  },
  {
    players: 3,
    label: '3 Players in One Lane',
    perPlayerPct: 28,
    teamTotalPct: 84,
    verdict: 'Inefficient — Split Quickly',
    explanation: 'Drops sharply to ~28% each (84% total). Disperse immediately after finishing a gank or tower push.',
  },
  {
    players: 4,
    label: '4 Players in One Lane',
    perPlayerPct: 15,
    teamTotalPct: 60,
    verdict: 'Heavy Economy Bleed',
    explanation: 'Team yield plunges to 60%. Extended mid standoffs surrender two full side lanes and jungle camps.',
  },
  {
    players: 5,
    label: '5 Players in One Lane',
    perPlayerPct: 12,
    teamTotalPct: 60,
    verdict: 'All-In Push Only',
    explanation: 'Only justified when immediately taking a major structure or forcing a decisive fight.',
  },
  {
    players: 6,
    label: 'All 6 Players Grouped',
    perPlayerPct: 8,
    teamTotalPct: 48,
    verdict: 'Lowest Efficiency (48%)',
    explanation: 'Only 8% per player (48% total). Opponents simply catching side waves will rapidly pull ahead in souls.',
  },
];

export const STRUCTURE_PROGRESSION: StructureProgressionItem[] = [
  {
    id: 'guardian',
    name: 'ガーディアン（第1防衛）',
    enName: 'Lane Guardian',
    laneRule: '各レーン1基（計3基）',
    flexUnlock: 'Flex枠は解放されない（チームソウル＋前線前進のみ）',
    resistanceMechanic: '開始〜12分頃まで時間減衰するダメージ耐性あり。近接するとレーザー・近接攻撃が痛い。',
    priorityTip: '序盤に無理に割り切るより、ウェーブを押し付けて敵が下がった隙に少し削り、橋バフ・キャンプへ繋ぐ。',
  },
  {
    id: 'walker',
    name: 'ウォーカー（第2防衛）',
    enName: 'Lane Walker',
    laneRule: '各レーン1基（計3基）',
    flexUnlock: '1本破壊ごとにチーム全員のFlexスロットが1枠解放（計3枠・最大12装備）',
    resistanceMechanic: '時間経過で銃耐性が減衰し、周囲の敵数に応じた耐性や範囲スタン踏みを放つ。バックドア保護あり。',
    priorityTip: '中盤の最重要目標。1本目のWalkerを先に折るとチーム全員が装備を1つ多く積めるため、集団戦が劇的に有利になる。',
  },
  {
    id: 'shrine',
    name: 'シュライン（本陣防衛）',
    enName: 'Base Guardians & Shrines',
    laneRule: '本陣内に2基のShrine（手前にBase Guardian）',
    flexUnlock: '2基とも破壊するとコアであるPatronの無敵が解除',
    resistanceMechanic: '味方トルーパーが近くにいない状態では強いバックドア保護が発動し、単独での強行破壊はほぼ不可。',
    priorityTip: '3レーンのうち2レーン以上のウェーブを同時に押し上げてから本陣へ入ると、守備側を分断して安全に割れる。',
  },
  {
    id: 'patron',
    name: 'パトロン（最終コア）',
    enName: 'Weakened Patron (Pit)',
    laneRule: '第1形態 → 地下ピット内の第2形態',
    flexUnlock: '第2形態（Weakened Patron）のHPを0にすると勝利',
    resistanceMechanic: '第1形態を削り切ると変身モーション後にピット内へ落下し、高所からの攻撃も入るが相手のリスポーンに注意。',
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
    resistanceMechanic: 'Has early damage resistance that decays until ~12:00. Deals heavy beam and close-range melee damage.',
    priorityTip: 'Instead of forcing dives early, chip it after pushing enemies out, then rotate to Bridge Buffs or camps.',
  },
  {
    id: 'walker',
    name: 'Lane Walker (Tier 2)',
    enName: 'Flex Slot Gatekeeper',
    laneRule: '1 per lane (3 total)',
    flexUnlock: 'Each Walker destroyed unlocks +1 Flex Slot for the whole team (up to 3 Flex / 12 total items)',
    resistanceMechanic: 'Bullet resist decays over time; gains resistance vs multiple attackers, casts AoE stomp stun, and has backdoor protection.',
    priorityTip: 'Top mid-game priority. Taking the first Walker gives your entire team +1 extra item slot (6 slots of value across the team).',
  },
  {
    id: 'shrine',
    name: 'Base Guardians & Shrines',
    enName: 'Base Defense',
    laneRule: '2 Shrines inside Base (behind Base Guardians)',
    flexUnlock: 'Destroying both Shrines removes Patron invulnerability',
    resistanceMechanic: 'Strong backdoor protection activates without nearby allied troopers—solo backdooring is rarely viable.',
    priorityTip: 'Sync at least 2 pushed lane waves before breaching base so defenders are forced to split.',
  },
  {
    id: 'patron',
    name: 'Patron (Final Core)',
    enName: 'Phase 1 → Weakened Patron (Pit)',
    laneRule: 'Phase 1 → Pit Phase 2',
    flexUnlock: 'Reducing Weakened Patron to 0 HP wins the match',
    resistanceMechanic: 'After Phase 1 breaks, it transforms and drops into the pit. High-ground poke works, but watch enemy respawn timers.',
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
    trigger: '10:00 / 15:00 のSoul Urn出現時、正面5v5が互角の展開',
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
    reason: '劣勢側のUrn交戦には軽減補正が働きやすく、また1人の孤立デスを無くすだけで敵のMid Boss着手を遅らせられます。',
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
    avoidAction: '味方がすでに2人いるレーンへジップラインで合流し、ソウルを3分割（28%）にしてしまうこと。',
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
    reason: 'Denying isolated deaths delays enemy Mid Boss setups, while contesting enemy Urn deliveries creates high-value comeback fights.',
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
    avoidAction: 'Ziplining into a lane that already has 2 allies and cutting wave efficiency down to 28% per player.',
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
