import type { LocalizedText } from './objectiveDetailData';

/**
 * ミクロガイド（操作・対面の技術）のデータ。
 *
 * 数値は 2026-12-28 に確認。近接ダメージ、パリィ、スタミナ、ジップラインは
 * ゲームデータ（クライアント 6965, 2026-12-25）と照合済み。
 */
export type MicroTopicKey = 'lasthit' | 'melee' | 'movement' | 'fight';

export interface MicroFact {
  label: LocalizedText;
  value: LocalizedText;
}

export interface MicroLesson {
  title: LocalizedText;
  body: LocalizedText;
  mistake?: LocalizedText;
}

export interface MicroTopic {
  key: MicroTopicKey;
  label: LocalizedText;
  sub: LocalizedText;
  intro: LocalizedText;
  facts: MicroFact[];
  factsNote?: LocalizedText;
  lessons: MicroLesson[];
  drill: LocalizedText;
}

export const MICRO_TOPICS: MicroTopic[] = [
  {
    key: 'lasthit',
    label: { ja: 'ラストヒット', en: 'Last Hits' },
    sub: { ja: 'ソウルを取りこぼさない', en: 'Stop leaking souls' },
    intro: {
      ja: 'トルーパー1体のソウルは、半分が地上に、半分が空中の玉になります。両方取って初めて全額です。',
      en: 'Each trooper’s souls split in two: half drops on the ground, half floats up as an orb. You need both for full value.',
    },
    facts: [
      {
        label: { ja: '地上のソウル', en: 'Ground souls' },
        value: { ja: '味方だけが拾える。18秒で消える（10分以降は40秒）', en: 'Only your team can collect. Gone in 18s (40s from 10:00 on)' },
      },
      {
        label: { ja: '緑の玉', en: 'Green orb' },
        value: { ja: '味方の分。撃つと確定する', en: 'Yours. Shoot it to secure' },
      },
      {
        label: { ja: 'オレンジの玉', en: 'Orange orb' },
        value: { ja: '敵の分。撃つと奪える（ディナイ）', en: 'Theirs. Shoot it to deny' },
      },
      {
        label: { ja: '近接でとどめ', en: 'Melee last hit' },
        value: { ja: '玉の分が自動で確定する', en: 'Secures the orb half automatically' },
      },
    ],
    lessons: [
      {
        title: { ja: '倒したら、すぐ照準を少し上へ', en: 'Kill, then aim slightly up' },
        body: {
          ja: '玉は倒した場所から上に浮かび、約1秒で消える。とどめを刺した瞬間に照準を上げる動きを癖にする。',
          en: 'The orb rises from where the trooper died and lasts about a second. Make the upward flick part of every last hit.',
        },
        mistake: {
          ja: '次のトルーパーを撃ち始めて、浮いた玉を敵に取られる。',
          en: 'Starting on the next trooper while the enemy denies your orb.',
        },
      },
      {
        title: { ja: '敵の玉が浮く瞬間を待つ', en: 'Wait for their orb' },
        body: {
          ja: '味方のトルーパーのHPが減ったら、撃つのを止めて弾を残し、玉が浮いたら奪う。相手が玉を撃とうとする瞬間は動きが単調になるので、本人を撃つ機会にもなる。',
          en: 'When your own trooper is about to die, save a few bullets and take the orb. The enemy moves predictably while aiming at it, so it is also a good moment to shoot them.',
        },
      },
      {
        title: { ja: 'ディナイされるなら近接で取る', en: 'Melee when you keep getting denied' },
        body: {
          ja: '近接でとどめを刺せば、玉を撃ち合う必要がない。ただし敵に近づくので、相手がパリィや近接を狙っていないときに使う。',
          en: 'A melee last hit skips the orb contest entirely. It puts you close to the enemy, so use it when they are not looking to parry or trade.',
        },
        mistake: {
          ja: '毎回ヘビーメレーで取り、パリィを合わせられる。',
          en: 'Using heavy melee every time and getting parried.',
        },
      },
      {
        title: { ja: 'リロードはウェーブの切れ目で', en: 'Reload between waves' },
        body: {
          ja: 'トルーパーのHPが減ってきたときに弾がないと、玉も本人も撃てない。早めのリロードを心がける。',
          en: 'An empty gun when troopers get low costs you both the orbs and the trade. Reload early.',
        },
      },
    ],
    drill: {
      ja: '次の試合は、最初の5分間だけ「緑の玉を1つも奪われない」ことに集中する。',
      en: 'Next match, spend the first 5 minutes focused on one thing: never lose a green orb.',
    },
  },
  {
    key: 'melee',
    label: { ja: '近接とパリィ', en: 'Melee & Parry' },
    sub: { ja: '読み合いで勝つ', en: 'Win the mind game' },
    intro: {
      ja: 'パリィが決まると、相手は2.75秒動けず、受けるダメージも25%増えます。1回で勝負が決まることも多い操作です。',
      en: 'A successful parry stuns the attacker for 2.75 seconds and makes them take 25% more damage. One parry often decides the fight.',
    },
    facts: [
      {
        label: { ja: 'ライトメレー', en: 'Light melee' },
        value: { ja: '基本50ダメージ。すぐ出る', en: '50 base damage, instant' },
      },
      {
        label: { ja: 'ヘビーメレー', en: 'Heavy melee' },
        value: { ja: '基本116ダメージ。ためてから踏み込む', en: '116 base damage, wind-up then lunge' },
      },
      {
        label: { ja: 'パリィが効く時間', en: 'Parry window' },
        value: { ja: '押してから約0.75秒', en: 'About 0.75s after pressing' },
      },
      {
        label: { ja: '外したとき', en: 'If you miss' },
        value: { ja: '4.5秒使えない', en: '4.5s cooldown' },
      },
    ],
    factsNote: {
      ja: '近接ダメージはレベルで伸び、一部のヒーローは基本値が違います。',
      en: 'Melee damage grows with level, and a few heroes have different base values.',
    },
    lessons: [
      {
        title: { ja: 'パリィは「来そう」ではなく「踏み込み」に', en: 'Parry the wind-up, not the fear' },
        body: {
          ja: 'ヘビーメレーには構えがある。構えの音と動きを見てから押しても間に合う。',
          en: 'Heavy melee has a visible and audible wind-up. You have time to react to it.',
        },
        mistake: {
          ja: '近づかれただけで押してしまい、4.5秒の隙に殴られる。',
          en: 'Pressing it the moment someone gets close, then eating a melee during the 4.5s cooldown.',
        },
      },
      {
        title: { ja: '構えを見せてパリィを誘う', en: 'Bait the parry' },
        body: {
          ja: 'ヘビーメレーの構えは、一部のスキルや使用型アイテムで中断できる。相手が空振りしたら、4.5秒の間は安全に殴れる。',
          en: 'Some abilities and active items interrupt your wind-up. If they whiff the parry, you have 4.5 seconds to melee safely.',
        },
      },
      {
        title: { ja: 'パリィを決めたら全部当てる', en: 'Unload after a parry' },
        body: {
          ja: '2.75秒の間は相手が避けられない。ヘビーメレー、当てにくいスキル、頭への射撃を続けて入れる。',
          en: 'They cannot dodge for 2.75 seconds. Chain a heavy melee, your hardest-to-land ability, and headshots.',
        },
      },
      {
        title: { ja: 'パリィできるもの、できないもの', en: 'What you can and cannot parry' },
        body: {
          ja: '敵ヒーロー、トルーパー、Guardianの近接はパリィできる。Walkerの踏みつけと、ほとんどのスキルはできない。壺を運んでいる間はパリィ自体が使えない。',
          en: 'You can parry melee from heroes, troopers, and Guardians. You cannot parry the Walker stomp or most abilities, and you cannot parry at all while carrying the Urn.',
        },
      },
    ],
    drill: {
      ja: '次の試合は、相手のヘビーメレーを見てからパリィを押す。先読みでは1回も押さないと決めておく。',
      en: 'Next match, only parry after you see the wind-up. Allow yourself zero guesses.',
    },
  },
  {
    key: 'movement',
    label: { ja: '移動とスタミナ', en: 'Movement & Stamina' },
    sub: { ja: '逃げる分を残す', en: 'Always keep an escape' },
    intro: {
      ja: 'スタミナは攻めにも逃げにも使う共通の財布です。1本の回復に約4.5秒かかるので、使い切った直後が一番危険です。',
      en: 'Stamina pays for both attacking and escaping. One bar takes about 4.5 seconds to return, so you are most vulnerable right after spending it all.',
    },
    facts: [
      {
        label: { ja: 'ダッシュ・空中ダッシュ', en: 'Dash / air dash' },
        value: { ja: '1本', en: '1 bar' },
      },
      {
        label: { ja: '2段ジャンプ', en: 'Double jump' },
        value: { ja: '1本', en: '1 bar' },
      },
      {
        label: { ja: 'ダッシュジャンプ', en: 'Dash-jump' },
        value: { ja: '合計2本', en: '2 bars total' },
      },
      {
        label: { ja: '下ダッシュ', en: 'Down dash' },
        value: { ja: '0.5本（空中でしゃがみ2回）', en: '0.5 bar (double-tap crouch in the air)' },
      },
      {
        label: { ja: '壁ジャンプ', en: 'Wall jump' },
        value: { ja: '1回目は無料、次から0.5本', en: 'First is free, then 0.5 bar each' },
      },
      {
        label: { ja: 'スライディング・よじ登り', en: 'Slide / mantle' },
        value: { ja: '無料', en: 'Free' },
      },
    ],
    lessons: [
      {
        title: { ja: '最後の1本は逃げるために残す', en: 'Save the last bar for escaping' },
        body: {
          ja: '前に出るために2本使ったら、残りは避ける・下がる用にする。相手がスタミナを使い切ったのが見えたら、そこが攻めどき。',
          en: 'If you spend two bars going in, keep the rest for dodging or leaving. When you see the enemy run dry, that is your moment to go.',
        },
        mistake: {
          ja: '移動中にダッシュを連打し、戦いが始まったときに0本になっている。',
          en: 'Dash-spamming while rotating and arriving at the fight with zero bars.',
        },
      },
      {
        title: { ja: 'ダッシュジャンプは少し待って押す', en: 'Delay the dash-jump' },
        body: {
          ja: 'ダッシュ開始から0.3秒後、約0.25秒の間にジャンプを押すと大きく跳べる。その間はスタミナの表示の色が変わるので、それを合図にする。',
          en: 'Press jump in the 0.25s window that opens 0.3s into a dash. The stamina bars change color while it is open, so use that as your cue.',
        },
      },
      {
        title: { ja: 'スライディング中は弾が減らない', en: 'Slides give infinite ammo' },
        body: {
          ja: '坂や階段、ダッシュの着地からしゃがむと滑れる。滑っている間は弾を消費しないので、弾切れが近いときの撃ち合いに使える。',
          en: 'Crouch on a slope, on stairs, or out of a dash to slide. Shooting costs no ammo while sliding, which can save a duel when your clip is low.',
        },
      },
      {
        title: { ja: '撃たれながらジップラインに乗らない', en: 'Do not board ziplines under fire' },
        body: {
          ja: '敵ヒーローやタワーのダメージを受けると、3秒間は乗れない。乗っている途中で落とされると2.5秒スタンする。先に物陰へ入ってから乗る。',
          en: 'Damage from a hero or tower blocks boarding for 3 seconds, and being knocked off stuns you for 2.5 seconds. Break line of sight first.',
        },
      },
    ],
    drill: {
      ja: '練習モード（Sandbox）で「ダッシュジャンプ → 着地スライディング」を10回続けて成功させてから試合に入る。',
      en: 'Before queueing, land 10 dash-jumps into a slide in a row in the sandbox.',
    },
  },
  {
    key: 'fight',
    label: { ja: '撃ち合い・集団戦', en: 'Duels & Teamfights' },
    sub: { ja: '有利なときだけ戦う', en: 'Fight on your terms' },
    intro: {
      ja: '撃ち合いは、エイムより「始める前の条件」で決まることが多いです。始める前に4つを確認します。',
      en: 'Most fights are decided by the conditions before they start, not by aim. Check four things first.',
    },
    facts: [
      {
        label: { ja: '人数', en: 'Numbers' },
        value: { ja: '見えていない敵は何人か', en: 'How many enemies are missing?' },
      },
      {
        label: { ja: 'スキル', en: 'Cooldowns' },
        value: { ja: '自分の主力スキルは使えるか', en: 'Is your key ability ready?' },
      },
      {
        label: { ja: 'スタミナ', en: 'Stamina' },
        value: { ja: '逃げる分が残っているか', en: 'Can you still get out?' },
      },
      {
        label: { ja: '遮蔽物', en: 'Cover' },
        value: { ja: '1歩で隠れられるか', en: 'Can you hide in one step?' },
      },
    ],
    lessons: [
      {
        title: { ja: '角を使って短く撃つ', en: 'Peek short from corners' },
        body: {
          ja: '遮蔽物のすぐ横に立ち、撃つときだけ出て、リロードとスキル待ちは隠れて過ごす。開けた場所で撃ち続けない。',
          en: 'Stand right beside cover, step out only to shoot, and spend reloads and cooldowns behind it. Do not stand in the open.',
        },
        mistake: {
          ja: '敵を追いかけて、隠れる場所のないところまで出てしまう。',
          en: 'Chasing a kill into open ground with nowhere to hide.',
        },
      },
      {
        title: { ja: '相手の大技が切れた直後に攻める', en: 'Go when their key ability is down' },
        body: {
          ja: '相手の主力スキルを1つだけ覚え、使われたら前に出る。逆に自分の主力を外したら、戻ってくるまで下がる。',
          en: 'Track just one important enemy ability and step up once it is used. If you miss yours, back off until it returns.',
        },
      },
      {
        title: { ja: '集団戦では、当てられる敵を撃つ', en: 'In teamfights, hit who you can reach' },
        body: {
          ja: '奥のキャリーを無理に狙うより、味方と同じ相手を撃つほうが早く人数差ができる。奥へ行くのは、飛び込み役と逃げ道があるときだけ。',
          en: 'Shooting the same target as your allies wins numbers faster than diving for the back line. Go deep only if your hero is built for it and has a way out.',
        },
      },
      {
        title: { ja: '行動を止めるスキルは順番に使う', en: 'Chain crowd control, do not stack it' },
        body: {
          ja: '味方のスタンと同時に使うと時間が重なって無駄になる。切れる直前に次を入れると、長く動きを止められる。',
          en: 'Two stuns at once waste most of the second. Land yours just as the first one ends to keep the target locked down longer.',
        },
      },
    ],
    drill: {
      ja: '次の試合は、デスするたびに「人数・スキル・スタミナ・遮蔽物」のどれが足りなかったかを1つだけ言葉にする。',
      en: 'Next match, after each death name the one thing you were missing: numbers, cooldowns, stamina, or cover.',
    },
  },
];

/** 初期スタミナが標準（3本）と違うヒーロー。英語名は heroes.ts と一致させる */
export const STAMINA_TWO_HEROES = ['Vindicta', 'McGinnis', 'Holliday', 'Mina', 'Graves', 'Silver', 'Solomon', 'Baba'];
export const STAMINA_FOUR_HEROES = ['Grey Talon', 'Ivy', 'Vyper', 'Celeste'];
