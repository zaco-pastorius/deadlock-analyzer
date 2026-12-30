/**
 * 状況別マクロ判断プレイブック（「この場面どう動く？」）の場面と、逆転の実戦データ。
 *
 * ゲーム仕様の数値は 2026-12-30 に確認。タワーのソウル、キルとウェーブの分配率、
 * リジュベネーターの3分はゲームデータ（generic-data）と照合済み。
 * キル報酬の基本額と上乗せ、逆転補正（最大28.5%）、復活の延長は deadlock.wiki の Souls（2026-11-29 の更新まで反映）による。
 * 大型パッチの後は、ここの数値を見直す。
 */
import type { LocalizedText } from './objectiveDetailData';

export type PlaybookSituationKey = 'lane' | 'even' | 'ahead' | 'behind' | 'fight' | 'respawn';

export interface PlaybookSituation {
  key: PlaybookSituationKey;
  label: LocalizedText;
  sub: LocalizedText;
}

export interface PlaybookPlay {
  id: string;
  situation: PlaybookSituationKey;
  title: LocalizedText;
  /** この場面だと分かる目印 */
  trigger: LocalizedText;
  /** 上から順にやること */
  steps: LocalizedText[];
  avoid: LocalizedText;
  why: LocalizedText;
}

export const PLAYBOOK_SITUATIONS: PlaybookSituation[] = [
  { key: 'lane', label: { ja: 'レーン戦', en: 'Laning' }, sub: { ja: '10分ごろまで', en: 'Until about 10:00' } },
  { key: 'even', label: { ja: '互角・膠着', en: 'Even' }, sub: { ja: '先に動くきっかけ作り', en: 'Making the first move' } },
  { key: 'ahead', label: { ja: '勝っている', en: 'Ahead' }, sub: { ja: '差を勝ちに変える', en: 'Turning a lead into a win' } },
  { key: 'behind', label: { ja: '負けている', en: 'Behind' }, sub: { ja: '耐えて逆転を狙う', en: 'Holding on and coming back' } },
  { key: 'fight', label: { ja: '集団戦の前後', en: 'Around teamfights' }, sub: { ja: '始める前と終わった後', en: 'Before and after' } },
  { key: 'respawn', label: { ja: 'デス後・復帰', en: 'After dying' }, sub: { ja: '次の1分の使い方', en: 'Your next minute' } },
];

/** 大差の場面。逆転の実戦データと一緒に大きく表示する */
export const COMEBACK_PLAY_ID = 'behind-big-gap';

export const PLAYBOOK_PLAYS: PlaybookPlay[] = [
  // --- レーン戦 ---
  {
    id: 'lane-losing',
    situation: 'lane',
    title: { ja: '対面が強くて、前に出られない', en: 'Your lane opponent is too strong to walk up to' },
    trigger: { ja: 'HPを削られ続け、近づくだけで危ないとき', en: 'You keep losing health and even stepping up is risky' },
    steps: [
      { ja: '自分のGuardianの近くまで下がり、ウェーブが来るのを待つ。', en: 'Back up near your Guardian and let the wave come to you.' },
      { ja: '安全に取れるトルーパーとオーブだけ取る。全部は狙わない。', en: 'Take only the troopers and orbs you can reach safely, not all of them.' },
      { ja: '敵が前に出すぎたら味方に知らせ、2対1で倒す。', en: 'When they push too far up, ping an ally and make it a 2v1.' },
    ],
    avoid: { ja: '取り返そうとして1対1を挑み、続けて倒されること。', en: 'Forcing 1v1s to get even and dying again and again.' },
    why: {
      ja: '5分のキル報酬は450ソウルで、ウェーブ1回分とほぼ同じ。少し取り逃がすより、1回倒されるほうがずっと痛い。',
      en: 'A kill at 5:00 pays 450 souls, about one full wave. Dying once costs far more than missing a few troopers.',
    },
  },
  {
    id: 'lane-won-trade',
    situation: 'lane',
    title: { ja: '対面を倒した、または帰らせた', en: 'You killed your opponent or forced them back' },
    trigger: { ja: 'レーンから敵がいなくなった直後', en: 'The enemy has just left the lane' },
    steps: [
      { ja: 'まずウェーブを敵のタワーまで押し込む。', en: 'First, push the wave into their tower.' },
      { ja: '残りの時間で、Guardianを削る・木箱を割る・橋バフを取る、のどれか1つをやる。', en: 'Then do one thing: hit the Guardian, break crates, or take a bridge buff.' },
      { ja: 'HPが少なければ、押し終えてから買い物に戻る。', en: 'If you are low, shop after the wave is pushed.' },
    ],
    avoid: { ja: 'ウェーブを放ったまま追いかけたり、すぐ帰ったりすること。', en: 'Chasing, or going home, with the wave still unpushed.' },
    why: {
      ja: '5分ごろの復活は約10秒と短い。押し込んでおけば、敵が戻るまでのウェーブはタワーに倒され、敵の収入が減る。',
      en: 'Respawns take only about 10 seconds around 5:00. If the wave is pushed, their tower kills your troopers and they miss the souls.',
    },
  },
  {
    id: 'lane-missing',
    situation: 'lane',
    title: { ja: '対面が急にいなくなった', en: 'Your opponent has vanished' },
    trigger: { ja: '倒していないのに、ミニマップにも映らないとき', en: 'You did not kill them, and they are not on the minimap' },
    steps: [
      { ja: 'すぐ味方に知らせる。ほかのレーンか、横からの奇襲かもしれない。', en: 'Warn your team at once. They may be ganking another lane, or flanking you.' },
      { ja: '自分のタワー寄りでウェーブを片づけながら、数秒様子を見る。', en: 'Clear the wave from your side of the lane and watch for a few seconds.' },
      { ja: '別のレーンに現れたら、ウェーブを押してタワーを削る。', en: 'If they show up in another lane, push and hit the tower.' },
    ],
    avoid: { ja: '1人で暗い道へ探しに行くこと。', en: 'Walking into the dark alone to look for them.' },
    why: {
      ja: 'レーンを空けた敵は、その間のソウルを失っている。追いかけなくても、押すだけで得になる。',
      en: 'They are giving up souls by leaving. You profit just by pushing, with no need to chase.',
    },
  },
  {
    id: 'lane-guardian-falling',
    situation: 'lane',
    title: { ja: '自分のGuardianが折られそう', en: 'Your Guardian is about to fall' },
    trigger: { ja: '敵2人以上がウェーブと一緒にタワーを殴っているとき', en: 'Two or more enemies are hitting it alongside their wave' },
    steps: [
      { ja: '離れた場所から、まずトルーパーを倒す。盾がなくなると敵は下がりやすい。', en: 'Kill the troopers from range first. Without that shield, enemies tend to back off.' },
      { ja: '味方が来るなら合流して守る。来ないなら、折られる前に下がる。', en: 'If allies are coming, defend together. If not, leave before it falls.' },
      { ja: 'その分、手薄になった別のレーンのウェーブやタワーを取りに行く。', en: 'Take a wave or tower in the lane they left thin instead.' },
    ],
    avoid: { ja: '1人で守ろうとして、タワーも命も失うこと。', en: 'Defending alone and losing both the tower and your life.' },
    why: {
      ja: 'Guardianは敵チームに1,375ソウルを渡すが、装備枠は増えない。装備枠が増えるWalkerのほうが、守る価値は高い。',
      en: 'A Guardian gives the enemy team 1,375 souls but no item slot. The Walker behind it does, so that one matters more.',
    },
  },

  // --- 互角 ---
  {
    id: 'even-urn-bait',
    situation: 'even',
    title: { ja: '壺が出るが、正面からは取れなさそう', en: 'The Urn is up, but you cannot take it head-on' },
    trigger: { ja: '10:00から5分ごと、壺の周りに敵が集まっているとき', en: 'Every 5 minutes from 10:00, with enemies gathering around it' },
    steps: [
      { ja: '出る前に、自分のレーンのウェーブを押しておく。', en: 'Push your wave before it spawns.' },
      { ja: '1〜2人が壺の近くに姿を見せ、敵を引きつける。', en: 'One or two allies show themselves near the Urn to hold attention.' },
      { ja: '残りは反対側のWalkerやキャンプを取る。敵が戻ったら、空いた壺を運ぶ。', en: 'Everyone else takes a Walker or camps on the far side. If enemies turn back, run the Urn.' },
    ],
    avoid: { ja: '敵が待つ納品場所へ、そのまま運び込むこと。', en: 'Carrying the Urn straight into enemies waiting at the drop-off.' },
    why: {
      ja: '敵は壺とタワーの両方を同時には守れない。人が集まった場所の反対側は、必ず手薄になる。',
      en: 'They cannot hold the Urn and a tower at once. Wherever they gather, the opposite side is thin.',
    },
  },
  {
    id: 'even-disappear',
    situation: 'even',
    title: { ja: '自分のレーンは押し終えた。次は？', en: 'Your lane is pushed. What next?' },
    trigger: { ja: 'ウェーブが敵のタワーに着き、やることがなくなったとき', en: 'Your wave has reached their tower and there is nothing left to do' },
    steps: [
      { ja: '敵から見えない道へすぐ抜ける。', en: 'Leave at once through a path they cannot see.' },
      { ja: '木箱かキャンプを1つ取りながら、隣のレーンへ寄る。', en: 'Take one crate or camp on the way to the next lane.' },
      { ja: '隣で2対1を作れるなら戦う。作れなければ、次のウェーブに戻る。', en: 'Fight if you can make a 2v1 there. If not, return for your next wave.' },
    ],
    avoid: { ja: '敵のタワーの前に立ったまま、次のウェーブを待つこと。', en: 'Standing in front of their tower until the next wave.' },
    why: {
      ja: '姿が見えないだけで、敵は奇襲を警戒して前に出にくくなる。見えたまま立っていると、逆に囲まれる。',
      en: 'Just being unseen makes enemies hesitate to step up. Standing in view invites them to surround you.',
    },
  },
  {
    id: 'even-mid-standoff',
    situation: 'even',
    title: { ja: '全員が1つのレーンでにらみ合っている', en: 'Everyone is staring at each other in one lane' },
    trigger: { ja: '味方4人以上が集まり、30秒以上何も起きないとき', en: 'Four or more allies are grouped and nothing happens for 30 seconds' },
    steps: [
      { ja: '逃げ足のあるヒーロー1人が、空いたサイドのウェーブを押しに行く。', en: 'Send one mobile hero to push an empty side lane.' },
      { ja: '残りは戦わず、タワーの近くで時間を稼ぐ。', en: 'Everyone else stalls near a tower without fighting.' },
      { ja: '敵が何人か止めに行ったら、人数が多くなった側で仕掛ける。', en: 'When enemies leave to stop the push, start the fight where you outnumber them.' },
    ],
    avoid: { ja: '人数も有利もないまま、しびれを切らして突っ込むこと。', en: 'Losing patience and diving in with no advantage.' },
    why: {
      ja: '4人で同じウェーブを取ると、1人の取り分は25%。その間、ほかのレーンのソウルは誰も取っていない。',
      en: 'Four players on one wave get 25% each, while nobody collects the souls in the other lanes.',
    },
  },
  {
    id: 'even-rift-prep',
    situation: 'even',
    title: { ja: 'もうすぐ裂け目（リフト）が開く', en: 'An Unstable Rift is about to open' },
    trigger: { ja: '最初は10〜12分、そのあとは約7分ごと', en: 'First at 10–12 min, then about every 7 min' },
    steps: [
      { ja: '開く前に、近くのウェーブを押しておく。', en: 'Push the nearby waves before it opens.' },
      { ja: '範囲スキルで円の中から敵を追い出し、誰か1人が入り続ける。', en: 'Clear the circle with area abilities while one ally stays inside.' },
      { ja: '取れたら解散せず、強化トルーパーと一緒にタワーを殴る。', en: 'Once you win it, stay together and hit the tower with the empowered troopers.' },
    ],
    avoid: { ja: '遠いレーンから遅れて1人ずつ向かうこと。', en: 'Trickling in late, one by one, from distant lanes.' },
    why: {
      ja: '裂け目のソウルは1人あたりウェーブ半分ほど。本当の報酬は、強化トルーパーと一緒に折れるタワーのほう。',
      en: 'The souls are only about half a wave each. The real prize is the tower you break with those troopers.',
    },
  },

  // --- 勝っている ---
  {
    id: 'ahead-after-pick',
    situation: 'ahead',
    title: { ja: '敵を1〜2人倒した。次は？', en: 'You just killed one or two enemies. What next?' },
    trigger: { ja: '人数で上回った直後', en: 'You have just gained a numbers advantage' },
    steps: [
      { ja: '一番近い敵のWalkerを見る。味方のウェーブが届いているなら、すぐ殴る。', en: 'Look at the nearest enemy Walker. If your wave is there, hit it now.' },
      { ja: 'ウェーブが遠いなら、敵側のキャンプやSinner’s Sacrificeを取る。', en: 'If the wave is far away, take their camps or a Sinner’s Sacrifice.' },
      { ja: '敵が復活する前に、全員で下がる。', en: 'Leave together before they respawn.' },
    ],
    avoid: { ja: '自陣に戻ってキャンプを狩り、敵に立て直す時間を渡すこと。', en: 'Going back to farm your own camps and giving them time to recover.' },
    why: {
      ja: 'キルのソウルだけでは差は小さい。敵がいない数十秒で何を壊すかが、勝ちに近づく差になる。',
      en: 'The kill itself is a small gain. What you break while they are gone is what wins the game.',
    },
  },
  {
    id: 'ahead-first-walker',
    situation: 'ahead',
    title: { ja: '装備枠が埋まりそう。どこを攻める？', en: 'Your item slots are filling up. Where do you push?' },
    trigger: { ja: '12〜18分ごろ、まだWalkerを1本も折っていないとき', en: 'Around 12–18 min with no enemy Walker down yet' },
    steps: [
      { ja: '3本のうち、一番HPが減っているWalkerを選ぶ。', en: 'Pick the Walker with the least health left.' },
      { ja: '2〜3人で、ウェーブと一緒に攻める。', en: 'Push it with two or three players and a wave.' },
      { ja: '踏みつけはパリィできないので、足元から離れて撃つ。', en: 'Its stomp cannot be parried, so shoot from outside its feet.' },
    ],
    avoid: { ja: '3本を少しずつ削り、どれも折れないまま終わること。', en: 'Chipping all three and finishing none.' },
    why: {
      ja: '1本折ると、6人全員の装備枠が1つ増える。チームで装備6個分の余裕になる。',
      en: 'One Walker gives all six of you another item slot. That is room for six more items.',
    },
  },
  {
    id: 'ahead-cannot-close',
    situation: 'ahead',
    title: { ja: '大きく勝っているのに、本陣を攻めきれない', en: 'You are far ahead but cannot break their base' },
    trigger: { ja: '本陣の前で何度も押し返されるとき', en: 'They keep pushing you out at the base' },
    steps: [
      { ja: 'いったん下がり、2レーン以上のウェーブを同時に押し込む。', en: 'Step back and push at least two lanes at the same time.' },
      { ja: '敵を2人以上倒せたら、先にミッドボスを取る。', en: 'After killing two or more, take the Mid Boss first.' },
      { ja: '復活が残っている3分のうちに、トルーパーと一緒にShrineを殴る。', en: 'Hit the Shrines with your troopers during the 3 minutes of revives.' },
    ],
    avoid: { ja: 'ウェーブなしで突っ込み、1人ずつ倒されること。', en: 'Diving without a wave and dying one at a time.' },
    why: {
      ja: 'Shrineは、近くに味方のトルーパーがいないととても硬い。人だけで攻めても壊せず、負けて一気に差を縮められる。',
      en: 'Shrines are very tough without your troopers nearby. Heroes alone cannot break them, and a lost fight hands the lead back.',
    },
  },
  {
    id: 'ahead-fed-player',
    situation: 'ahead',
    title: { ja: '自分だけ大きく育っている', en: 'You are the richest player in the game' },
    trigger: { ja: '自分のソウルが敵の平均を大きく上回っているとき', en: 'Your souls are well above the enemy average' },
    steps: [
      { ja: '1人で敵陣の奥へ行かず、味方1人と一緒に動く。', en: 'Do not go deep alone. Move with at least one ally.' },
      { ja: '敵が何人見えているか数える。3人以上見えないなら下がる。', en: 'Count the enemies you can see. If three or more are missing, back off.' },
      { ja: '安全なうちに装備を買い、味方がいるときに戦いを始める。', en: 'Spend your souls while it is safe, and start fights only with your team there.' },
    ],
    avoid: { ja: '「自分なら勝てる」と1人で追いかけ、囲まれること。', en: 'Chasing alone because you feel strong, and getting surrounded.' },
    why: {
      ja: '敵の平均より育った人が倒されると、渡すソウルは最大92%増える。10分以降は復活も長くなり、最大で22秒延びる。',
      en: 'If you are richer than their average, your death pays them up to 92% more. After 10:00 you also wait longer to respawn, by up to 22 seconds.',
    },
  },

  // --- 負けている ---
  {
    id: COMEBACK_PLAY_ID,
    situation: 'behind',
    title: { ja: '3万ソウル差。集団戦もリフトもボスも勝てない', en: 'You are 30k souls down and losing every fight, Rift and boss' },
    trigger: { ja: '正面から戦うと必ず負けるほど、差が開いているとき', en: 'The gap is so big that any head-on fight is lost' },
    steps: [
      {
        ja: '自陣まで下がり、押し込まれたウェーブを倒す。ファームするなら、敵陣のキャンプよりこちらが先。',
        en: 'Fall back and clear the waves pushing into you. If you want to farm, this comes before any far-off camp.',
      },
      {
        ja: '1人で敵側へ出ない。敵の位置が分からない間は、タワーの近くから動かない。',
        en: 'Never cross the map alone. While enemies are missing, stay close to your towers.',
      },
      {
        ja: '敵が1人でレーンを押しに来たら、2〜3人で囲んで倒す。育っている敵ほど、もらえるソウルが多い。',
        en: 'When one enemy comes to push a lane alone, surround them with two or three. The richer they are, the more you get.',
      },
      {
        ja: '敵がミッドボスやリフトに集まったら、取り合わずに反対側のレーンを押す。',
        en: 'When they group for the Mid Boss or a Rift, do not contest it. Push the opposite lane.',
      },
      {
        ja: '敵を2人以上倒せたら、追いかけずにWalkerかミッドボスを取る。ここが逆転の入口。',
        en: 'Once you kill two or more, do not chase. Take a Walker or the Mid Boss. This is where comebacks begin.',
      },
    ],
    avoid: {
      ja: '一発逆転を狙って6人で正面からぶつかること。逆に、自陣にこもってウェーブも取らないこと。',
      en: 'Betting everything on one 6v6. Or the opposite: hiding in base without even taking waves.',
    },
    why: {
      ja: '負けているチームは、トルーパーやキャンプのソウルが最大28.5%増える。育った敵を倒したときの報酬も増える。倒されずに取り続けることが、差を縮める一番の近道になる。',
      en: 'The losing team earns up to 28.5% more from troopers and camps, plus extra for killing richer enemies. Staying alive and collecting is the surest way to close the gap.',
    },
  },
  {
    id: 'behind-boss-started',
    situation: 'behind',
    title: { ja: '敵がミッドボスを殴り始めた', en: 'The enemy has started the Mid Boss' },
    trigger: { ja: '咆哮が聞こえた、または敵がまとめて姿を消したとき', en: 'You hear the roar, or most of them vanish together' },
    steps: [
      { ja: '範囲スキルを持つ味方が生きているか確認する。', en: 'Check whether allies with area abilities are alive.' },
      { ja: 'いるなら全員で近くまで行き、落ちてくるクリスタルだけを狙う。', en: 'If so, go together and aim only for the falling crystals.' },
      { ja: 'いないなら行かない。反対側のウェーブを押し、タワーを削る。', en: 'If not, stay away. Push a wave on the far side and hit a tower.' },
    ],
    avoid: { ja: '1人ずつピットに飛び込み、全滅してから攻め込まれること。', en: 'Jumping into the pit one by one, then having no one left to defend.' },
    why: {
      ja: 'クリスタルは3つがばらばらに落ち、敵味方の誰でもヘビーメレー1発で取れる。1つ取るだけでも、敵の復活が1回減る。',
      en: 'Three crystals land apart, and anyone can take one with a single heavy melee. Even one steal removes one of their revives.',
    },
  },
  {
    id: 'behind-enemy-rejuv',
    situation: 'behind',
    title: { ja: '敵にリジュベネーター（復活）を取られた', en: 'The enemy has Rejuvenator' },
    trigger: { ja: 'ミッドボスを取られてから3分間', en: 'For 3 minutes after they take the Mid Boss' },
    steps: [
      { ja: '取られた時刻を覚える。3分で切れる。', en: 'Note the time. It runs out after 3 minutes.' },
      { ja: '全員で自陣に戻り、ウェーブを倒しながら守る。', en: 'Bring everyone home and defend while clearing waves.' },
      { ja: '敵を倒したら、3秒後に同じ場所で起き上がる。強いスキルを1つ残しておく。', en: 'A fallen enemy gets up on the same spot after 3 seconds. Keep one strong ability for that.' },
    ],
    avoid: { ja: '切れる前に、外へ戦いに行くこと。', en: 'Going out to fight before it expires.' },
    why: {
      ja: '敵は最大で9人分の命を持っているのと同じ。3分耐えれば元の6人に戻るので、待つほど得をする。',
      en: 'They effectively have up to nine lives. Hold for 3 minutes and it is six again, so waiting favors you.',
    },
  },
  {
    id: 'behind-base-defense',
    situation: 'behind',
    title: { ja: '敵が本陣まで攻めてきた', en: 'The enemy is inside your base' },
    trigger: { ja: 'Shrineの近くまで敵とトルーパーが来たとき', en: 'Enemies and troopers have reached your Shrines' },
    steps: [
      { ja: '敵のヒーローより先に、トルーパーを倒す。', en: 'Kill the troopers before the heroes.' },
      { ja: '味方の復活を待ち、そろってから戦う。', en: 'Wait for respawns and fight only once you are together.' },
      { ja: '守りきったら、敵が帰る間にウェーブを外まで押し返す。', en: 'After holding, push the waves back out while they reset.' },
    ],
    avoid: { ja: '復活した順に1人ずつ向かっていくこと。', en: 'Running in one at a time as each of you respawns.' },
    why: {
      ja: 'トルーパーが近くにいないと、Shrineはとても硬い。ウェーブを消すだけで、敵の攻めは止まりやすい。',
      en: 'Shrines are very tough without enemy troopers nearby. Removing the wave alone can stall the attack.',
    },
  },
  {
    id: 'behind-urn-souls',
    situation: 'behind',
    title: { ja: '少し負けている。どこから取り返す？', en: 'You are slightly behind. Where do you start?' },
    trigger: { ja: 'チームの差が5,000〜1万ソウルほどのとき', en: 'Your team trails by about 5,000–10,000 souls' },
    steps: [
      { ja: '誰もいないサイドのウェーブを取り、こまめに買い物をする。', en: 'Collect empty side waves and shop often.' },
      { ja: '敵が壺を運んでいたら止めに行く。メレー1発で落とせる。', en: 'If they run the Urn, go and stop it. One melee makes them drop it.' },
      { ja: '裂け目は狙ってよい。負けているほど、確保が速くトルーパーも増える。', en: 'Contest the Rift. The trailing team captures faster and gets more troopers.' },
    ],
    avoid: { ja: '非確定ソウル（袋のアイコン）をためたまま、敵側の暗い道へ入ること。', en: 'Entering enemy territory while holding a lot of unsecured souls (the bag icon).' },
    why: {
      ja: 'この程度の差なら、20〜30分の時点で約3試合に1試合は逆転している。あわてて大きな賭けに出る必要はない。',
      en: 'At 20–30 minutes, teams this far behind still win about one game in three. There is no need to gamble.',
    },
  },
  {
    id: 'behind-poorest',
    situation: 'behind',
    title: { ja: '自分だけソウルが少ない', en: 'You are the poorest player on the team' },
    trigger: { ja: '味方の平均より、装備1〜2個分遅れているとき', en: 'You are one or two items behind your own team' },
    steps: [
      { ja: '味方がいないレーンへ行き、ウェーブを1人で取る。', en: 'Go to a lane without allies and take the wave alone.' },
      { ja: '次のウェーブが来るまで、近くの木箱かキャンプを取る。', en: 'Between waves, take nearby crates or a camp.' },
      { ja: '集団戦では無理に倒しに行かず、足止めや回復で味方を助ける。', en: 'In fights, help with crowd control or healing instead of going for kills.' },
    ],
    avoid: { ja: '取り返そうと1人で敵を狩りに行くこと。', en: 'Hunting for kills alone to catch up.' },
    why: {
      ja: '3人で同じウェーブを取ると、取り分は1人36%。空いたレーンなら100%入る。スキルの足止めは、装備が弱くても効く。',
      en: 'Three players on one wave get 36% each, but an empty lane pays 100%. And crowd control works even with weak items.',
    },
  },

  // --- 集団戦の前後 ---
  {
    id: 'fight-not-grouped',
    situation: 'fight',
    title: { ja: '戦いが始まりそうなのに、味方がそろっていない', en: 'A fight is brewing but your team is not there' },
    trigger: { ja: '見えている敵のほうが、近くの味方より多いとき', en: 'You can see more enemies than nearby allies' },
    steps: [
      { ja: 'スキルが届かない距離まで下がる。', en: 'Back up out of ability range.' },
      { ja: '近くのウェーブを倒しながら、味方を待つ。', en: 'Clear a nearby wave while you wait.' },
      { ja: '同じ人数以上になってから始める。', en: 'Start only once your numbers match theirs.' },
    ],
    avoid: { ja: '1人が先に始めて、残りが後から順番に倒されること。', en: 'One player starting it and the rest dying in turn.' },
    why: {
      ja: '2人いないだけで4対6になる。装備が同じなら、始まる前から負けている。',
      en: 'Missing two players makes it 4v6. With equal items, that is lost before it starts.',
    },
  },
  {
    id: 'fight-won',
    situation: 'fight',
    title: { ja: '集団戦に勝った。何を取る？', en: 'You won the teamfight. What do you take?' },
    trigger: { ja: '敵を3人以上倒し、味方が残っているとき', en: 'Three or more enemies are dead and your team is standing' },
    steps: [
      { ja: 'まず、残っている味方のHPと、敵が復活するまでの秒数を見る。', en: 'Check your health and how long until they respawn.' },
      { ja: '本陣に入れる状態で味方のウェーブも近いなら、Shrineへ。', en: 'If their base is open and your wave is close, go for the Shrines.' },
      { ja: 'まだ入れないなら、Walkerかミッドボスを取る。', en: 'If not, take a Walker or the Mid Boss.' },
      { ja: 'HPが少ないなら、近くのウェーブだけ押して買い物に戻る。', en: 'If you are low, push the nearest wave and go shopping.' },
    ],
    avoid: { ja: '残った1人を全員で追いかけ、時間を使いきること。', en: 'All chasing the last survivor until the time is gone.' },
    why: {
      ja: '復活までの時間は20分で約40秒、30分で約70秒。取れるのは、だいたい大きなもの1つだけ。',
      en: 'Respawns take about 40 seconds at 20:00 and 70 seconds at 30:00. That is usually enough for one big objective.',
    },
  },
  {
    id: 'fight-lost',
    situation: 'fight',
    title: { ja: '集団戦に負けて、自分だけ残った', en: 'You lost the fight and only you survived' },
    trigger: { ja: '味方が3人以上倒れているとき', en: 'Three or more allies are dead' },
    steps: [
      { ja: 'すぐ逃げる。1人でも生きて帰れば、守る人が残る。', en: 'Leave right away. One survivor means someone can defend.' },
      { ja: '敵が向かっているタワーの後ろから、トルーパーだけを倒す。', en: 'From behind the tower they are heading for, kill only the troopers.' },
      { ja: '味方が復活するまで、姿を見せて時間を稼ぐ。', en: 'Show yourself from a distance to buy time until allies respawn.' },
    ],
    avoid: { ja: '「せめて1人」と戦い続けて、全滅すること。', en: 'Fighting on for one last kill and getting wiped.' },
    why: {
      ja: '全滅すると、数十秒の間、誰もタワーを守れない。負けた戦いで本当に痛いのは、そのあとに壊されるもの。',
      en: 'A full wipe leaves every tower undefended. What hurts most in a lost fight is what they break afterwards.',
    },
  },
  {
    id: 'fight-first-to-die',
    situation: 'fight',
    title: { ja: '集団戦で、いつも最初に倒される', en: 'You are always the first to die in fights' },
    trigger: { ja: '戦いが始まって数秒で倒されることが続くとき', en: 'You keep dying within seconds of a fight starting' },
    steps: [
      { ja: '前に出る役の味方より後ろに立ち、壁や柱のそばにいる。', en: 'Stand behind your frontliner, next to a wall or pillar.' },
      { ja: '敵の一番怖いスキルを1つ決め、それが使われるまで前に出ない。', en: 'Pick the one enemy ability you fear most and wait until it is used.' },
      { ja: '逃げるためのスタミナを、必ず1回分残す。', en: 'Always keep one stamina bar to escape.' },
    ],
    avoid: { ja: '一番に飛び込むこと。または、離れすぎて何もできないこと。', en: 'Going in first, or standing so far back that you do nothing.' },
    why: {
      ja: '5秒で倒されると、残りはずっと5対6になる。長く生きて撃ち続けるほうが、結果として多くのダメージを出せる。',
      en: 'Dying in 5 seconds makes the rest a 5v6. Staying alive and shooting longer deals more damage overall.',
    },
  },

  // --- デス後・復帰 ---
  {
    id: 'respawn-route',
    situation: 'respawn',
    title: { ja: '復活した。どこへ行く？', en: 'You just respawned. Where do you go?' },
    trigger: { ja: '復活直後、または買い物を終えたとき', en: 'Right after respawning or shopping' },
    steps: [
      { ja: '先に買い物をして、ミニマップで味方がいないレーンを探す。', en: 'Shop first, then find a lane without allies on the minimap.' },
      { ja: 'その中で、敵のウェーブが一番近くまで来ているレーンへ行く。', en: 'Among those, go where the enemy wave has come closest.' },
      { ja: '途中の木箱と黄金像を割りながら向かう。', en: 'Break crates and golden statues on the way.' },
    ],
    avoid: { ja: '味方が2人いるレーンへ行き、ソウルを3人で分けること。', en: 'Joining a lane with two allies and splitting the wave three ways.' },
    why: {
      ja: '3人で分けると1人36%だが、空いたレーンなら100%入る。しかもタワーも守れる。',
      en: 'A three-way split pays 36% each. An empty lane pays 100%, and you protect the tower too.',
    },
  },
  {
    id: 'respawn-repeat-deaths',
    situation: 'respawn',
    title: { ja: '短い間に2回続けて倒された', en: 'You have died twice in a row' },
    trigger: { ja: '復活して1〜2分で、また倒されたとき', en: 'You died again a minute or two after respawning' },
    steps: [
      { ja: '何で倒されたかを1つだけ確認する（囲まれた、同じスキル、同じ敵）。', en: 'Name one cause: surrounded, the same ability, or the same enemy.' },
      { ja: 'たまったソウルで、それを防ぐ装備を買う。', en: 'Spend your souls on an item that answers it.' },
      { ja: '次のウェーブ2回は、自分のタワーの近くだけで取る。', en: 'Take your next two waves close to your own tower.' },
    ],
    avoid: { ja: '同じ道を通って、同じ相手にやり返しに行くこと。', en: 'Taking the same path back to the same enemy for revenge.' },
    why: {
      ja: '復活までの時間は10分で約20秒、20分で約40秒、30分で約70秒。後半ほど、1回のデスが重い。',
      en: 'Respawns take about 20 seconds at 10:00, 40 at 20:00 and 70 at 30:00. Each death costs more as the game goes on.',
    },
  },
  {
    id: 'respawn-fight-ongoing',
    situation: 'respawn',
    title: { ja: '復活したら、味方がまだ戦っている', en: 'You respawn while your team is still fighting' },
    trigger: { ja: '戦いの場所まで、急いでも10秒以上かかるとき', en: 'The fight is more than 10 seconds away' },
    steps: [
      { ja: '残っている味方と敵の人数を数える。', en: 'Count who is still alive on both sides.' },
      { ja: '味方のほうが多いか同じなら、急いで合流する。', en: 'If your side is even or ahead, hurry to join.' },
      { ja: '負けているなら行かず、次に攻められるタワーで待つ。', en: 'If it is lost, wait at the tower they will hit next.' },
    ],
    avoid: { ja: '終わりかけの戦いに1人で着いて、また倒されること。', en: 'Arriving alone as it ends and dying again.' },
    why: {
      ja: '着くころには、戦いは終わっていることが多い。先に守る場所へ行くほうが、次の戦いで人数がそろう。',
      en: 'It is often over by the time you arrive. Going ahead to defend means your team is together for the next one.',
    },
  },
  {
    id: 'respawn-unspent',
    situation: 'respawn',
    title: { ja: '装備を買えるのに、戦いが始まりそう', en: 'You can afford an item but a fight is coming' },
    trigger: { ja: '次の装備を買えるソウルが、もうたまっているとき', en: 'You already have the souls for your next item' },
    steps: [
      { ja: 'ウェーブを押してから、一番近いショップへ寄る。', en: 'Push your wave, then stop at the nearest shop.' },
      { ja: '味方に「買い物中」と伝え、戦いを待ってもらう。', en: 'Tell your team you are shopping so they hold the fight.' },
      { ja: '買い終えたら、味方と一緒に戻る。', en: 'Buy, then return together.' },
    ],
    avoid: { ja: '大きな装備1つ分のソウルを持ったまま、集団戦に入ること。', en: 'Entering a teamfight with a big item’s worth of unspent souls.' },
    why: {
      ja: '持っているだけのソウルは、戦いでは何の役にも立たない。買えば、同じ戦いを装備1つ多く持って始められる。',
      en: 'Unspent souls do nothing in a fight. Buy first and you start the same fight one item stronger.',
    },
  },
];

/**
 * ソウル差ごとの逆転勝率。deadlock-api.com の実戦データを集計したもの。
 * 2026-12-20 の通常戦で、その時刻に12人分の記録がある試合。差は両チームの総ソウルの差。
 * 大型パッチの後は集計し直す。
 */
export const COMEBACK_MINUTES = [20, 25, 30] as const;
export const COMEBACK_SAMPLE_MATCHES: Record<(typeof COMEBACK_MINUTES)[number], number> = {
  20: 240026,
  25: 230935,
  30: 200861,
};

export interface ComebackOddsRow {
  fromK: number;
  toK: number;
  /** COMEBACK_MINUTES と同じ順の勝率（%） */
  winRates: [number, number, number];
}

export const COMEBACK_ODDS: ComebackOddsRow[] = [
  { fromK: 5, toK: 10, winRates: [32, 34, 36] },
  { fromK: 10, toK: 15, winRates: [22, 24, 27] },
  { fromK: 15, toK: 20, winRates: [14, 17, 20] },
  { fromK: 20, toK: 25, winRates: [8, 11, 14] },
  { fromK: 25, toK: 30, winRates: [5, 7, 9] },
  { fromK: 30, toK: 35, winRates: [2, 3, 6] },
];

/**
 * 25分に2.5万〜3.5万差で負けていて、30分より長く続いた試合の、25〜30分のチーム合計デス数と勝率。
 * 差がつく理由がデスだけとは限らないので、画面では「関係がある」までにとどめる。
 */
export const COMEBACK_DEATHS = {
  matches: 17445,
  few: { maxDeaths: 5, winRate: 17 },
  many: { minDeaths: 6, winRate: 4 },
} as const;

/** 25分に2万〜3.5万差で負けていて、逆転勝ちした試合のうち、そのあとミッドボスのクリスタルを取っていた割合 */
export const COMEBACK_MID_BOSS = { wins: 3716, claimedPercent: 81 } as const;
