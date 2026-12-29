export type BrokerSlotType = 'weapon' | 'vitality' | 'spirit';
export type BrokerTier = 1 | 2 | 3 | 4;
export type BrokerPowerTier = 'S+' | 'S' | 'A' | 'B' | 'C';

export const BROKER_POWER_TIER_ORDER: Record<BrokerPowerTier, number> = {
  'S+': 0,
  S: 1,
  A: 2,
  B: 3,
  C: 4,
};

export interface BrokerPowerRating {
  powerTier: BrokerPowerTier;
  pickReasonJa: string;
  pickReasonEn: string;
}

interface BrokerHolidayItemBase {
  id: number;
  className: string;
  tier: BrokerTier;
  slot: BrokerSlotType;
  isActive: boolean;
  imageFile: string;
  enName: string;
  jaName: string;
  enSummary: string;
  jaSummary: string;
  statsEn: string;
  statsJa: string;
  catchEn?: string;
  catchJa?: string;
  unavailableInBrawl?: boolean;
  onePerTeam?: boolean;
  isCompanion?: boolean;
}

export interface BrokerHolidayItem extends BrokerHolidayItemBase {
  powerTier: BrokerPowerTier;
  pickReasonJa: string;
  pickReasonEn: string;
}

export const BROKER_IMAGE_BASE =
  'https://assets-bucket.deadlock-api.com/assets-api-res/images/items/seasonal/christmas/';

export const BROKER_TIER_UNLOCK_MIN: Record<BrokerTier, string> = {
  1: '07:00',
  2: '14:00',
  3: '21:00',
  4: '28:00',
};

export function getBrokerImageUrl(item: Pick<BrokerHolidayItem, 'imageFile'>): string {
  return `${BROKER_IMAGE_BASE}${item.imageFile}`;
}

export const BROKER_INTERNAL_COMPANION_ITEMS: readonly BrokerHolidayItem[] = [
  {
    id: 4022609210,
    className: 'upgrade_white_elephant_gift',
    tier: 1,
    slot: 'spirit',
    isActive: true,
    imageFile: 'white_elephant.webp',
    enName: 'White Elephant Gift',
    jaName: 'ホワイトエレファントの贈り物',
    enSummary:
      'Temporary gift left behind when an enemy steals your active item with White Elephant. Activate for a small burst of Spirit Power until the swap ends.',
    jaSummary:
      '敵の「ホワイトエレファント」でアクティブ装備を盗まれた際に渡される一時アイテム。発動すると少量のスピリットパワーを得られる。',
    statsEn: 'Temporary replacement · Restores original item after 35s or thief death',
    statsJa: '一時置換アイテム · 35秒経過または窃盗者のデスで返却',
    isCompanion: true,
    powerTier: 'B',
    pickReasonJa: 'ホワイトエレファントで盗まれた際に自動で渡される一時枠。',
    pickReasonEn: 'Temporary token granted automatically when robbed by White Elephant.',
  },
  {
    id: 3644184391,
    className: 'upgrade_six_geese_a_laying_hatched',
    tier: 2,
    slot: 'spirit',
    isActive: false,
    imageFile: 'six_geese_a_laying.webp',
    enName: 'Six Geese A-Laying (Hatched)',
    jaName: 'ガチョウたちの黄金の卵（孵化済）',
    enSummary:
      'Internal hatched state after cracking the golden eggs from Six Geese A-Laying to distribute souls and permanent buffs to your team.',
    jaSummary:
      '「ガチョウたちの黄金の卵」を割って味方全員へソウルと恒久バフを配り終えた後の内部状態アイテム。',
    statsEn: 'Post-activation state of Six Geese A-Laying',
    statsJa: '「ガチョウたちの黄金の卵」発動後の状態',
    isCompanion: true,
    powerTier: 'S+',
    pickReasonJa: 'ガチョウたちの黄金の卵を開封した後の内部状態（配布完了済）。',
    pickReasonEn: 'Internal post-activation state after Six Geese A-Laying pays out.',
  },
] as const;

const RAW_BROKER_HOLIDAY_ITEMS: readonly BrokerHolidayItemBase[] = [
  // =========================================================================
  // Tier 1 — 07:00 (14 items: 5 Weapon, 4 Vitality, 5 Spirit)
  // =========================================================================
  // Weapon (5)
  {
    id: 1761002877,
    className: 'upgrade_lump_of_coal',
    tier: 1,
    slot: 'weapon',
    isActive: true,
    imageFile: 'lump_of_coal.webp',
    enName: 'Lump of Coal',
    jaName: '石炭',
    enSummary:
      'Throw coal at an enemy. The first hero hit takes weapon damage, gets marked as Naughty, loses Bullet Resist, and puts one random ability and one random item on cooldown.',
    jaSummary:
      '敵に石炭を投げつける。最初に命中したヒーローに武器ダメージを与え、「悪い子」マークと銃弾耐性低下を付与し、ランダムなアビリティ1個とアイテム1個をクールダウンにする。',
    statsEn: '18s CD · 50 + 60% Weapon DPS',
    statsJa: 'CD 18秒 · 50＋武器DPSの60%ダメージ',
  },
  {
    id: 547493558,
    className: 'upgrade_icicle_rounds',
    tier: 1,
    slot: 'weapon',
    isActive: false,
    imageFile: 'icicle_rounds.webp',
    enName: 'Icicle Rounds',
    jaName: 'アイシクルラウンド',
    enSummary:
      'Your next bullet turns into an icicle that pierces every enemy in its path. Each target takes bonus Spirit damage and gets slowed.',
    jaSummary:
      '次の1発が直線上の全敵を貫通するつらら弾になる。命中した全対象に追加スピリットダメージとスローを与える。',
    statsEn: '5s CD · +75 Spirit dmg · 25% slow',
    statsJa: 'CD 5秒 · 追加スピリット75ダメージ · スロー25%',
  },
  {
    id: 382309054,
    className: 'upgrade_christmas_cracker',
    tier: 1,
    slot: 'weapon',
    isActive: false,
    imageFile: 'christmas_cracker.webp',
    enName: 'Christmas Cracker',
    jaName: 'クリスマスクラッカー',
    enSummary:
      'Shoot the same enemy hero as a teammate in quick succession to set off the cracker. It deals Spirit damage to the target and briefly gives both shooters infinite ammo and faster fire rate.',
    jaSummary:
      '味方と同じ敵ヒーローを短時間に連続で撃つとクラッカーが炸裂。対象にスピリットダメージを与え、撃った2人に短時間の無限弾薬＋連射速度アップを付与する。',
    statsEn: '12s CD · 125 Spirit dmg · +25% fire rate',
    statsJa: 'CD 12秒 · 125ダメージ · 連射速度+25%＆無限弾薬',
  },
  {
    id: 1941450526,
    className: 'upgrade_stocking_stuffer',
    tier: 1,
    slot: 'weapon',
    isActive: false,
    imageFile: 'stocking_stuffer.webp',
    enName: 'Stocking Stuffer',
    jaName: 'ストッキングスタッファー',
    enSummary:
      'Kills add bonus rounds to your next reload. Hero kills and assists add more. Bonus rounds fire first with elevated weapon damage.',
    jaSummary:
      'キルで次のリロード時にボーナス弾が追加される（ヒーローキル／アシストは増量）。ボーナス弾は先に発射され、武器ダメージが大幅に上がる。',
    statsEn: '+50% weapon dmg on bonus rounds',
    statsJa: 'ボーナス弾の武器ダメージ+50%',
    catchEn: 'Reloading early discards any unused bonus rounds.',
    catchJa: '残弾がある状態で早めリロードすると未使用のボーナス弾が消滅する。',
  },
  {
    id: 3600916897,
    className: 'upgrade_hand_warmers',
    tier: 1,
    slot: 'weapon',
    isActive: false,
    imageFile: 'hand_warmers.webp',
    enName: 'Hand Warmers',
    jaName: 'ハンドウォーマー',
    enSummary:
      'Enemies can no longer slow your fire rate. Keep firing continuously to ramp your fire rate up.',
    jaSummary:
      '敵から連射速度スローを一切受けなくなる。撃ち続けることで徐々に連射速度が加速する。',
    statsEn: '100% fire rate slow resist · +25% fire rate over 2s',
    statsJa: '連射スロー無効 · 2秒間で連射速度+25%',
  },
  // Vitality (4)
  {
    id: 2278225876,
    className: 'upgrade_snow_boots',
    tier: 1,
    slot: 'vitality',
    isActive: false,
    imageFile: 'snow_boots.webp',
    enName: 'Snow Boots',
    jaName: 'スノーブーツ',
    enSummary:
      'Slows have much less effect on you, and enemies have a far harder time pulling you in, launching you, or knocking you back.',
    jaSummary:
      'スロー効果を大幅軽減し、敵からの引き寄せ・打ち上げ・ノックバックなどの強制移動にも強くなる。',
    statsEn: '60% slow resist · 70% displacement resist',
    statsJa: 'スロー耐性60% · 強制移動耐性70%',
  },
  {
    id: 1868703531,
    className: 'upgrade_charity_kettle',
    tier: 1,
    slot: 'vitality',
    isActive: false,
    imageFile: 'charity_kettle.webp',
    enName: 'Charity Kettle',
    jaName: 'チャリティケトル',
    enSummary:
      'Collects bonus souls from troopers and neutrals. Once full, it pays out to the ally with the fewest souls (or your pick from the bottom three) and permanently raises your max health.',
    jaSummary:
      'トルーパー・中立から得たソウルを倍の割合で蓄積。満タンになるとソウル最少の味方（または下位3人から選択）に配布し、自分の最大HPが恒久的に増加する。',
    statsEn: '15% share · 500-soul threshold · +50 max HP/payout',
    statsJa: '15%蓄積 · 500ソウル毎に配布 · 最大HP+50/回',
    unavailableInBrawl: true,
  },
  {
    id: 2102154635,
    className: 'upgrade_no_peeking',
    tier: 1,
    slot: 'vitality',
    isActive: false,
    imageFile: 'no_peeking.webp',
    enName: 'No Peeking',
    jaName: 'シークレットプレゼント',
    enSummary:
      'Crouch at the random minimap marker to hide a gift holding two of every permanent buff. If enemies leave it unopened for 120 seconds, all rewards are yours. Hover the item to re-check the marker.',
    jaSummary:
      'ミニマップのランダムな地点でしゃがむと、全種の恒久バフが2個ずつ入ったプレゼントを隠せる。120秒間敵に開けられなければすべて獲得。アイテムにホバーすると場所を再確認可能。',
    statsEn: '100s CD · 120s wait · Cannot hide in tunnels',
    statsJa: 'CD 100秒 · 待機120秒 · トンネル内は設置不可',
    catchEn: 'Enemies can find and steal the gift before the timer expires.',
    catchJa: '120秒以内に敵に見つけられて開封されると奪われてしまう。',
    unavailableInBrawl: true,
  },
  {
    id: 2238059955,
    className: 'upgrade_gingerbread_man',
    tier: 1,
    slot: 'vitality',
    isActive: false,
    imageFile: 'gingerbread_man.webp',
    enName: 'Gingerbread Man',
    jaName: 'ジンジャーブレッドマン',
    enSummary:
      'Taking damage from an enemy hero briefly boosts your movement speed and speeds up stamina recovery.',
    jaSummary:
      '敵ヒーローからダメージを受けると、短時間移動速度が上昇しスタミナ回復も大幅に速くなる。',
    statsEn: '+3 m/s for 3s · -50% stamina recovery time',
    statsJa: '3秒間 移動速度+3 m/s · スタミナ回復時間-50%',
  },
  // Spirit (5)
  {
    id: 2581589262,
    className: 'upgrade_wind_up_toy',
    tier: 1,
    slot: 'spirit',
    isActive: false,
    imageFile: 'wind_up_toy.webp',
    enName: 'Wind-Up Toy',
    jaName: 'ワインドアップ',
    enSummary:
      'The toy winds up while you hold your abilities. Once fully wound, it empowers the Spirit Power and duration of your next cast.',
    jaSummary:
      'アビリティを使わずに溜めている間、ぜんまいが巻かれていく。巻ききった状態で次のアビリティを使うとスピリットパワーと効果時間が強化される。',
    statsEn: '10s CD · +20 Spirit Power · +10% ability duration',
    statsJa: 'CD 10秒 · スピリットパワー+20 · 効果時間+10%',
  },
  {
    id: 3165371247,
    className: 'upgrade_peppermint',
    tier: 1,
    slot: 'spirit',
    isActive: false,
    imageFile: 'peppermint.webp',
    enName: 'Peppermint',
    jaName: 'ペパーミント',
    enSummary:
      'Deal ability damage to an enemy hero to steal a stamina bar and replenish your own.',
    jaSummary:
      '敵ヒーローにアビリティダメージを与えるとスタミナを1本奪い取り、自分のスタミナを回復する。',
    statsEn: '8s CD · 1 stamina stolen',
    statsJa: 'CD 8秒 · スタミナ1本強奪',
  },
  {
    id: 1883017096,
    className: 'upgrade_sugar_cookie',
    tier: 1,
    slot: 'spirit',
    isActive: true,
    imageFile: 'sugar_cookie.webp',
    enName: 'Sugar Cookie',
    jaName: 'シュガークッキー',
    enSummary:
      'Eat the cookie for a strong burst of health regen, stamina recovery, and Spirit Power.',
    jaSummary:
      'クッキーを食べるとHPリジェネ・スタミナ回復・スピリットパワーが一気に強化される。',
    statsEn: '22s CD · 8s buff · +30 Spirit Power · +30 HP regen',
    statsJa: 'CD 22秒 · 効果8秒 · スピリット+30 · HPリジェネ+30',
    catchEn: 'When the sugar rush ends, your Spirit Power briefly drops below normal.',
    catchJa: '効果終了後、反動でスピリットパワーが一時的に通常より低下する。',
  },
  {
    id: 2506409938,
    className: 'upgrade_snow_day',
    tier: 1,
    slot: 'spirit',
    isActive: true,
    imageFile: 'snow_day.webp',
    enName: 'Snow Day',
    jaName: 'スノーデー',
    enSummary:
      'Freeze structures across the entire map, disabling their attacks and altering their resistances. Patrons are unaffected.',
    jaSummary:
      'マップ全体の施設（タレット／ウォーカー等）を凍結させ、攻撃停止＋耐性を変化させる。パトロンには無効。',
    statsEn: '120s CD · 7s duration',
    statsJa: 'CD 120秒 · 効果7秒 · パトロン対象外',
    onePerTeam: true,
  },
  {
    id: 3071536463,
    className: 'upgrade_jack_in_the_box',
    tier: 1,
    slot: 'spirit',
    isActive: true,
    imageFile: 'jack_in_the_box.webp',
    enName: 'Jack-in-the-Box',
    jaName: 'びっくり箱',
    enSummary:
      'Throw a present trap that arms shortly after landing. Enemies who step near take Spirit damage, get knocked up, are revealed to your team, and lose Spirit Resist.',
    jaSummary:
      '着弾後に作動する罠プレゼントを設置。近づいた敵にスピリットダメージと打ち上げを与え、位置を透視＋スピリット耐性低下を付与する。',
    statsEn: '15s CD · 80s trap · 15m throw · 120 dmg · 1s knock-up · 10s reveal',
    statsJa: 'CD 15秒 · 設置80秒 · 射程15m · 120ダメージ · 1秒打ち上げ · 10秒透視',
  },

  // =========================================================================
  // Tier 2 — 14:00 (16 items: 6 Weapon, 5 Vitality, 5 Spirit)
  // =========================================================================
  // Weapon (6)
  {
    id: 3091091464,
    className: 'upgrade_gift_of_the_magi',
    tier: 2,
    slot: 'weapon',
    isActive: false,
    imageFile: 'gift_of_the_magi.webp',
    enName: 'Gift of the Magi',
    jaName: 'ギフトオブマギ',
    enSummary:
      'Light melee an ally to lend them a portion of your gun stats. When the gift expires, you gain permanent stats for every takedown or recent damage assist they scored.',
    jaSummary:
      '味方に弱近接を当てると自分の銃ステータスの一部を貸与できる。効果終了時、その味方が獲得したキル／直前ダメージ関与数に応じて自分に恒久ボーナスが付与される。',
    statsEn: 'Lends 40% fire rate, weapon dmg & max ammo',
    statsJa: '連射速度・武器ダメージ・最大弾薬の40%を貸与',
    catchEn: 'A hero can only hold one Gift of the Magi buff at a time.',
    catchJa: '1人のヒーローに同時に付与できるギフトオブマギは1つまで。',
  },
  {
    id: 3218191344,
    className: 'upgrade_boxing_day',
    tier: 2,
    slot: 'weapon',
    isActive: false,
    imageFile: 'boxing_day.webp',
    enName: 'Boxing Day',
    jaName: 'ボクシングデー',
    enSummary:
      'Heavy melee an enemy hero to knock them back and punch a present out of them. Break it open to steal souls and permanently boost your melee damage.',
    jaSummary:
      '敵ヒーローに強近接を当てると吹き飛ばしてプレゼントを落とさせる。割って回収するとソウルを強奪し、近接ダメージが恒久的に増加する。',
    statsEn: '100 souls stolen · +5% permanent melee dmg',
    statsJa: '100ソウル強奪 · 近接ダメージ恒久+5%',
    catchEn: 'If the enemy parries your heavy melee, the present drops from you instead.',
    catchJa: '敵にパリィされると逆に自分からプレゼントが落ちてしまう。',
  },
  {
    id: 3083953864,
    className: 'upgrade_yule_log',
    tier: 2,
    slot: 'weapon',
    isActive: true,
    imageFile: 'yule_log.webp',
    enName: 'Yule Log',
    jaName: 'ユールログ',
    enSummary:
      'Toss a burning log in front of you. Allies standing nearby gain fire rate, Bullet Lifesteal, and slow resist.',
    jaSummary:
      '目の前に燃える薪を投げ入れる。周囲に立っている味方全員の連射速度・銃弾ライフスティール・スロー耐性を強化する。',
    statsEn: '30s CD · 18s duration · 20m radius · +25% FR · 40% lifesteal · 40% slow resist',
    statsJa: 'CD 30秒 · 18秒持続 · 半径20m · 連射+25%・吸血40%・スロー耐性40%',
  },
  {
    id: 2868007498,
    className: 'upgrade_snow_shovel',
    tier: 2,
    slot: 'weapon',
    isActive: false,
    imageFile: 'snow_shovel.webp',
    enName: 'Snow Shovel',
    jaName: 'スノーシャベル',
    enSummary:
      'Heavy melee launches a fan of snow forward. Enemies hit directly by the punch are slowed, while others in the cone take snow damage. Parrying the snow will not stun you.',
    jaSummary:
      '強近接で前方に扇状の雪を飛ばす。拳が直撃した相手にはスローのみ、周囲の敵には強近接70%分の雪ダメージを与える。雪をパリィされても自分はスタンしない。',
    statsEn: 'Snow deals 70% heavy melee dmg · 30% slow',
    statsJa: '雪ダメージは強近接の70% · スロー30%',
  },
  {
    id: 1621939436,
    className: 'upgrade_snowblind',
    tier: 2,
    slot: 'weapon',
    isActive: false,
    imageFile: 'snowblind.webp',
    enName: 'Snowblind',
    jaName: 'スノーブラインド',
    enSummary:
      'Headshots deal bonus Spirit damage, cover the enemy screen with snow, and slow their movement and dashes. Melee attacks clear some of the snow.',
    jaSummary:
      'ヘッドショットで追加スピリットダメージを与え、敵の画面を雪で覆いつつ移動・ダッシュをスローにする。近接攻撃で雪を少し払える。',
    statsEn: '100 Spirit dmg · 2s vision blur · 30% slow',
    statsJa: '100ダメージ · 2秒視界妨害 · スロー30%',
    onePerTeam: true,
  },
  {
    id: 2579383466,
    className: 'upgrade_sleigh_bell',
    tier: 2,
    slot: 'weapon',
    isActive: false,
    imageFile: 'sleigh_bell.webp',
    enName: 'Sleigh Bell',
    jaName: 'スレイベル',
    enSummary:
      'Consecutive headshots ring a bell above your target. Once it stops, your team sees them through walls and every meter they move deals Spirit damage.',
    jaSummary:
      '連続ヘッドショットで敵の頭上に鈴を鳴らす。鳴り止んだ後、壁越しに味方へ位置を可視化し、敵が1m動くたびにスピリットダメージを与える。',
    statsEn: '8s CD · 5 dmg/meter · 8s mark',
    statsJa: 'CD 8秒 · 1m移動毎に5ダメージ · 8秒間マーク',
  },
  // Vitality (5)
  {
    id: 2414127321,
    className: 'upgrade_dash_away_all',
    tier: 2,
    slot: 'vitality',
    isActive: true,
    imageFile: 'dash_away_all.webp',
    enName: 'Dash Away All',
    jaName: 'ダッシュアウェイ',
    enSummary:
      'You and nearby allies dash faster and can jump and dash without spending stamina.',
    jaSummary:
      '自分と周囲の味方のダッシュ速度が上がり、効果中はジャンプとダッシュでスタミナを消費しない。',
    statsEn: '35s CD · 5s duration · 15m radius · +25% dash speed',
    statsJa: 'CD 35秒 · 5秒持続 · 半径15m · ダッシュ速度+25%',
  },
  {
    id: 3850116880,
    className: 'upgrade_return_to_sender',
    tier: 2,
    slot: 'vitality',
    isActive: false,
    imageFile: 'return_to_sender.webp',
    enName: 'Return To Sender',
    jaName: 'リターントゥセンダー',
    enSummary:
      'Reflect enemy bullets back at the shooter while attacking in melee or parrying. Hold parry to extend the reflection window up to its limit.',
    jaSummary:
      '近接攻撃中またはパリィ中、敵の銃弾を撃ってきた相手へ反射する。パリィ長押しで反射受付時間を上限まで延長できる。',
    statsEn: 'Reflects 80% of incoming bullet dmg',
    statsJa: '銃弾ダメージの80%を反射',
  },
  {
    id: 2970038317,
    className: 'upgrade_gift_exchange',
    tier: 2,
    slot: 'vitality',
    isActive: true,
    imageFile: 'gift_exchange.webp',
    enName: 'Gift Exchange',
    jaName: 'ギフトエクスチェンジ',
    enSummary:
      'Swap places with an allied hero. Both of you gain a Combat Barrier and a burst of movement speed.',
    jaSummary:
      '味方ヒーローと位置を入れ替える。入れ替わった双方にコンバットバリアと移動速度アップが付与される。',
    statsEn: '30s CD · 25m range · 400 barrier · +3 m/s',
    statsJa: 'CD 30秒 · 射程25m · バリア400 · 移動速度+3 m/s',
  },
  {
    id: 2350313356,
    className: 'upgrade_christmas_morning',
    tier: 2,
    slot: 'vitality',
    isActive: false,
    imageFile: 'christmas_morning.webp',
    enName: 'Christmas Morning',
    jaName: 'クリスマスモーニング',
    enSummary:
      'Crates and statues you break are much more likely to drop loot. Each drop heals you and briefly boosts movement speed.',
    jaSummary:
      '壊した木箱や像からドロップが出やすくなり、拾うたびにHP回復と短時間の移動速度アップを得る。',
    statsEn: '40 HP heal per drop · +3 m/s move speed',
    statsJa: 'ドロップ毎にHP40回復 · 移動速度+3 m/s',
    unavailableInBrawl: true,
  },
  {
    id: 4278293532,
    className: 'upgrade_spiked_eggnog',
    tier: 2,
    slot: 'vitality',
    isActive: true,
    imageFile: 'spiked_eggnog.webp',
    enName: 'Spiked Eggnog',
    jaName: 'カクテルエッグノッグ',
    enSummary:
      'Drink for huge Bullet Resist, Spirit Resist, health regen, and movement speed.',
    jaSummary:
      '飲むと銃弾／スピリット耐性・HPリジェネ・移動速度が大幅に上昇する。',
    statsEn: '20s CD · 10s · +35% Bullet & Spirit Resist · +35 HP regen',
    statsJa: 'CD 20秒 · 10秒 · 銃/スピ耐性+35% · HPリジェネ+35',
    catchEn: 'Lowers gun accuracy and randomly disorients you before the buff ends.',
    catchJa: '射撃精度が低下し、効果終了前のランダムなタイミングで酔ってフラつく。',
  },
  // Spirit (5)
  {
    id: 4236831017,
    className: 'upgrade_santas_workshop',
    tier: 2,
    slot: 'spirit',
    isActive: false,
    imageFile: 'santas_workshop.webp',
    enName: "Santa's Workshop",
    jaName: 'サンタの作業場',
    enSummary:
      'Activating any item grants temporary Spirit Power. Higher-tier items provide a larger boost.',
    jaSummary:
      'いずれかのアクティブアイテムを使うと一時的にスピリットパワーが増加する。高ティアのアイテムほど増加量が大きい。',
    statsEn: '10s duration · +20 to +50 Spirit Power',
    statsJa: '効果10秒 · スピリットパワー+20〜+50',
  },
  {
    id: 401807582,
    className: 'upgrade_wish_you_were_here',
    tier: 2,
    slot: 'spirit',
    isActive: false,
    imageFile: 'wish_you_were_here.webp',
    enName: 'Wish You Were Here',
    jaName: 'ファーフロムユー',
    enSummary:
      'Long-range Spirit damage hits harder and briefly reduces the target’s movement speed and fire rate.',
    jaSummary:
      '遠距離からのスピリットダメージが増加し、命中した相手の移動速度と連射速度を短時間低下させる。',
    statsEn: '4s CD · +15% dmg · 35% slow · -35% enemy fire rate',
    statsJa: 'CD 4秒 · ダメージ+15% · スロー35% · 敵連射-35%',
  },
  {
    id: 3339604099,
    className: 'upgrade_advent_calendar',
    tier: 2,
    slot: 'spirit',
    isActive: false,
    imageFile: 'advent_calendar.webp',
    enName: 'Advent Calendar',
    jaName: 'アドベントカレンダー',
    enSummary:
      'Imbue an ability. Damaging an enemy hero with it opens one window per trigger, permanently adding Spirit Power. Opening all 24 windows permanently reduces its cooldown.',
    jaSummary:
      'アビリティを1つ付与。敵ヒーローにダメージを与えるたびに窓が1つ開き、恒久的にスピリットパワー+3。24個すべて開けると対象アビリティのCDが恒久的に35%短縮される。',
    statsEn: '4s CD · +3 Spirit/window (max +72) · 35% CDR at 24',
    statsJa: 'CD 4秒 · 1窓+3スピリット（最大+72） · 24窓でCD-35%',
  },
  {
    id: 528063619,
    className: 'upgrade_icicle_drop',
    tier: 2,
    slot: 'spirit',
    isActive: true,
    imageFile: 'icicle_drop.webp',
    enName: 'Icicle Drop',
    jaName: 'アイシクルドロップ',
    enSummary:
      'Drop an icicle on a target area after a brief delay. Deals Spirit damage, slows enemies, roots anyone in the center, and leaves slippery ice behind.',
    jaSummary:
      '少しの遅延後に指定地点へ巨大つららを落下させる。スピリットダメージ＋スローを与え、中心の敵をルート拘束し、地面に滑る氷を残す。',
    statsEn: '13s CD · 40m range · 6m radius · 175 dmg · 40% slow',
    statsJa: 'CD 13秒 · 射程40m · 半径6m · 175ダメージ · スロー40%',
  },
  {
    id: 1708849286,
    className: 'upgrade_six_geese_a_laying',
    tier: 2,
    slot: 'spirit',
    isActive: true,
    imageFile: 'six_geese_a_laying.webp',
    enName: 'Six Geese A-Laying',
    jaName: 'ガチョウたちの黄金の卵',
    enSummary:
      'Carry golden eggs that collect souls over time for each hero on your team. Crack them all at once to grant teammates those souls plus permanent buffs.',
    jaSummary:
      '味方人数分の黄金の卵を抱え、時間経過でソウルを貯める。発動してすべて割ると、味方全員へ溜まったソウルと80ソウルごとの恒久バフを配布する。',
    statsEn: '100 souls/min per egg · +1 perm buff per 80 souls',
    statsJa: '卵1個あたり毎分100ソウル · 80ソウル毎に恒久バフ+1',
    catchEn: 'Loud honking constantly gives away your position to enemies.',
    catchJa: 'ガチョウの大きな鳴き声で敵に自分の位置が筒抜けになる。',
    unavailableInBrawl: true,
  },

  // =========================================================================
  // Tier 3 — 21:00 (19 items: 6 Weapon, 7 Vitality, 6 Spirit)
  // =========================================================================
  // Weapon (6)
  {
    id: 1248317188,
    className: 'upgrade_new_years_countdown',
    tier: 3,
    slot: 'weapon',
    isActive: false,
    imageFile: 'new_years_countdown.webp',
    enName: "New Year's Countdown",
    jaName: 'ニューイヤーカウントダウン',
    enSummary:
      'Headshot an enemy to start a countdown from 10. Each bullet hit advances it with % max HP Spirit damage and slow. At zero, fireworks stun and blast the area.',
    jaSummary:
      'ヘッドショットで10からのカウントダウンを開始。味方含む銃弾が当たるたびに進み割合ダメージ＋スロー。0になると花火が爆発し周囲をスタン＆最大HP割合ダメージ。',
    statsEn: '10 ticks · 2% max HP/tick · 10% detonation · 1.5s stun',
    statsJa: '10カウント · 毎2%最大HP · 爆発10% · 1.5秒スタン',
    catchEn: 'Stopping hits for too long resets the countdown.',
    catchJa: '一定時間銃弾が当たらないとカウントがリセットされる。',
  },
  {
    id: 1395618134,
    className: 'upgrade_two_turtle_doves',
    tier: 3,
    slot: 'weapon',
    isActive: false,
    imageFile: 'two_turtle_doves.webp',
    enName: 'Two Turtle Doves',
    jaName: 'ツインピジョン',
    enSummary:
      'Replaces zoom/alt-fire with a slower, harder-hitting mode that launches two homing doves near your crosshair, prioritizing enemies you missed.',
    jaSummary:
      'ズーム／サブ射撃を、高火力・低レートの特殊射撃へ置換。照準付近の敵（特に外れた相手を優先）を追尾する2羽のハトを放ちスローを与える。',
    statsEn: 'Each dove deals 40% weapon dmg · 25% slow',
    statsJa: 'ハト1羽ごとに武器ダメージ40% · スロー25%',
    catchEn: 'Replaces zoom/alt-fire and consumes extra ammo per shot.',
    catchJa: '通常のズーム／サブ射撃が使えなくなり、弾薬消費も増加する。',
  },
  {
    id: 323884032,
    className: 'upgrade_naughty_list',
    tier: 3,
    slot: 'weapon',
    isActive: false,
    imageFile: 'naughty_list.webp',
    enName: 'Naughty List',
    jaName: '悪い子リスト',
    enSummary:
      'Enemies who kill you or a nearby ally go on your list. See nearby listed enemies through walls, deal massive bonus weapon damage, lifesteal, and collect bonus souls on their death.',
    jaSummary:
      '自分か近くの味方を倒した敵をリストに登録。壁越しに見え、対象への武器ダメージと銃弾吸血が大幅強化され、討伐時に追加ソウルを獲得。デス中はタイマー停止。',
    statsEn: '40m radius · +80% weapon dmg · 30% lifesteal · +600 souls',
    statsJa: '半径40m · 武器ダメ+80%・吸血30% · 討伐+600ソウル',
    unavailableInBrawl: true,
  },
  {
    id: 471745408,
    className: 'upgrade_secret_santa',
    tier: 3,
    slot: 'weapon',
    isActive: false,
    imageFile: 'secret_santa.webp',
    enName: 'Secret Santa',
    jaName: 'シークレットサンタ',
    enSummary:
      'The enemy soul leader becomes your Secret Santa. Pick a Tier 3 item they must buy before purchasing anything else. Once they pay, it replaces Secret Santa in your slot for free while they get a random Tier 3 item.',
    jaSummary:
      '敵チームのソウル1位を「サンタ」に指名し、指定したT3アイテムを買うまで相手のショップをロック。購入されると自分はそのアイテムを無料獲得し、相手はランダムなT3を受け取る。',
    statsEn: '+30% weapon dmg vs Santa until delivered',
    statsJa: '配達完了までサンタ対象への武器ダメージ+30%',
    catchEn: 'Trailing team only. Choice is final, and you cannot buy that item or its upgrades while waiting.',
    catchJa: '不利チーム限定。選択は変更不可で、配達されるまで自分もそのアイテムや派生先を買えない。',
    unavailableInBrawl: true,
  },
  {
    id: 4279740251,
    className: 'upgrade_scrooges_ledger',
    tier: 3,
    slot: 'weapon',
    isActive: false,
    imageFile: 'scrooges_ledger.webp',
    enName: "Scrooge's Ledger",
    jaName: 'スクルージの帳簿',
    enSummary:
      'Bullet hits build up debt on enemies. At full debt, they enter your ledger, lose Bullet Resist, and siphon part of all souls they earn directly to you. Persists through death.',
    jaSummary:
      '銃弾を当てると敵に借金ゲージを蓄積。満タンで帳簿入りし、銃弾耐性が低下したうえで敵の獲得ソウルの一部が自分へ流れ込む。どちらがデスしても持続。',
    statsEn: '15% of the debtor’s soul income siphoned',
    statsJa: '対象の獲得ソウルの15%を徴収',
    unavailableInBrawl: true,
  },
  {
    id: 4163013390,
    className: 'upgrade_nutcracker',
    tier: 3,
    slot: 'weapon',
    isActive: false,
    imageFile: 'nutcracker.webp',
    enName: 'Nutcracker',
    jaName: 'ナッツクラッカー',
    enSummary:
      'Imbue an ability so it scales with weapon damage instead of Spirit Power. Each cast fires an extra bullet at every enemy hit, triggering bullet effects and filling buildups instantly.',
    jaSummary:
      '付与したアビリティがスピリットではなく武器ダメージでスケールするようになる。さらに命中した敵全員に追加弾丸を1発放ち、弾丸効果や蓄積ゲージを即時発動させる。',
    statsEn: '1% weapon dmg counts as 1 Spirit Power',
    statsJa: '武器ダメージ1% ＝ スピリットパワー1換算',
  },
  // Vitality (7)
  {
    id: 743563447,
    className: 'upgrade_jolly_old_elf',
    tier: 3,
    slot: 'vitality',
    isActive: false,
    imageFile: 'jolly_old_elf.webp',
    enName: 'Jolly Old Elf',
    jaName: 'サンタの祝福',
    enSummary:
      'Automatically heals the lowest-health nearby ally on a short cooldown, scaling with your own max health.',
    jaSummary:
      '周囲で最もHPが低い味方を自動で回復する。回復量は自分の最大HPに比例して増加する。',
    statsEn: '6s CD · 25m radius · Heals 6% of your max HP',
    statsJa: 'CD 6秒 · 半径25m · 自分の最大HPの6%を回復',
  },
  {
    id: 463867210,
    className: 'upgrade_home_for_christmas',
    tier: 3,
    slot: 'vitality',
    isActive: true,
    imageFile: 'home_for_christmas.webp',
    enName: 'Home for Christmas',
    jaName: 'クリスマスホーム',
    enSummary:
      'Channel while standing still to teleport back to base. Canceling resets the cooldown. Passively boosts zipline speed.',
    jaSummary:
      '立ち止まって詠唱すると拠点へテレポート帰還。キャンセルすればCDはリセットされる。さらにジップライン速度も上昇。',
    statsEn: '50s CD · 4s channel · +30% zipline speed',
    statsJa: 'CD 50秒 · 詠唱4秒 · ジップライン速度+30%',
    catchEn: 'Taking damage from enemy heroes restarts the teleport channel.',
    catchJa: '敵ヒーローからダメージを受けると詠唱が最初からやり直しになる。',
    unavailableInBrawl: true,
  },
  {
    id: 350509971,
    className: 'upgrade_static_sweater',
    tier: 3,
    slot: 'vitality',
    isActive: false,
    imageFile: 'static_sweater.webp',
    enName: 'Static Sweater',
    jaName: 'バチバチセーター',
    enSummary:
      'When an enemy hero deals enough bullet damage to you quickly, the sweater shocks them back for Spirit damage and disarms them.',
    jaSummary:
      '敵ヒーローから短時間に一定以上の銃弾ダメージを受けると、相手に静電気のスピリットダメージを与えて武装解除（ディスアーム）する。',
    statsEn: '12s CD · 200 Spirit dmg · 2.5s disarm',
    statsJa: 'CD 12秒 · 200ダメージ · 2.5秒ディスアーム',
  },
  {
    id: 3254119279,
    className: 'upgrade_christmas_miracle',
    tier: 3,
    slot: 'vitality',
    isActive: false,
    imageFile: 'christmas_miracle.webp',
    enName: 'Christmas Miracle',
    jaName: 'クリスマスミラクル',
    enSummary:
      'Instead of dying, heal a portion of max health, gain brief death protection, and immediately refresh one random ability.',
    jaSummary:
      '致死ダメージを受けたとき死なずにHPを回復し、短時間の死亡無効＋ランダムなアビリティ1個を即時リフレッシュする。',
    statsEn: '90s CD · Restores 15% max HP · 2s death immunity',
    statsJa: 'CD 90秒 · 最大HP15%回復 · 2秒間不死保護',
  },
  {
    id: 732324797,
    className: 'upgrade_santas_sleigh',
    tier: 3,
    slot: 'vitality',
    isActive: true,
    imageFile: 'santas_sleigh.webp',
    enName: "Santa's Sleigh",
    jaName: 'サンタのソリ',
    enSummary:
      'Summon a reindeer sleigh that sweeps forward from behind you, scooping up you and allies along the path and granting each rider a Combat Barrier. Dash to hop off early.',
    jaSummary:
      '背後からトナカイのソリを呼び出し、照準方向へ高速移動。途中の味方も一緒に乗せてコンバットバリアを付与する。ダッシュで途中下車可能。',
    statsEn: '75s CD · 140m range · 500 barrier',
    statsJa: 'CD 75秒 · 距離140m · バリア500',
  },
  {
    id: 2397995982,
    className: 'upgrade_snow_angel',
    tier: 3,
    slot: 'vitality',
    isActive: false,
    imageFile: 'snow_angel.webp',
    enName: 'Snow Angel',
    jaName: 'スノーエンジェル',
    enSummary:
      'Leaves a snow angel where you die. Nearby allied heroes gain massive health regen while it lasts.',
    jaSummary:
      '自分が倒れた場所に「スノーエンジェル」を残す。持続中、周囲の味方ヒーローに破格のHPリジェネを与える。',
    statsEn: '16s duration · 30m radius · +100 HP regen',
    statsJa: '持続16秒 · 半径30m · HPリジェネ+100',
  },
  {
    id: 1162400897,
    className: 'upgrade_warm_mittens',
    tier: 3,
    slot: 'vitality',
    isActive: false,
    imageFile: 'warm_mittens.webp',
    enName: 'Warm Mittens',
    jaName: 'あったか手袋',
    enSummary:
      'Melee an ally to cleanse roots and slows, grant a Combat Barrier, and boost fire rate. Heavy melee also pushes them forward and amplifies both bonuses.',
    jaSummary:
      '味方に近接を当てるとルート・スローを解除しバリア＆連射速度アップを付与。強近接なら味方を前方へ押し出しつつ両方の効果が1.5倍になる。',
    statsEn: '400 barrier · +20% FR · Heavy melee: +50% stronger',
    statsJa: 'バリア400 · 連射+20% · 強近接で効果1.5倍',
  },
  // Spirit (6)
  {
    id: 143512191,
    className: 'upgrade_stroke_of_midnight',
    tier: 3,
    slot: 'spirit',
    isActive: false,
    imageFile: 'stroke_of_midnight.webp',
    enName: 'Stroke of Midnight',
    jaName: '真夜中の鐘',
    enSummary:
      'On every 5-minute chime (listen for the ticking), all of your abilities and items instantly come off cooldown and you heal.',
    jaSummary:
      '5分おきの鐘が鳴る瞬間（直前に時計の音が聞こえる）、自分の全アビリティと全アイテムのCDが一斉に解消されHPが回復する。',
    statsEn: '5-min interval · Restores 25% max HP',
    statsJa: '5分間隔で発動 · 最大HP25%回復＆全CD解消',
  },
  {
    id: 155791679,
    className: 'upgrade_white_elephant',
    tier: 3,
    slot: 'spirit',
    isActive: true,
    imageFile: 'white_elephant.webp',
    enName: 'White Elephant',
    jaName: 'ホワイトエレファント',
    enSummary:
      'Steal an enemy’s most expensive non-holiday active item, replacing this slot ready to use immediately. They get a temporary present for a small Spirit boost until the swap ends.',
    jaSummary:
      '敵の最も高価なアクティブ装備（ホリデー品以外）を奪い、即座に使用可能。相手には少量のスピリットが上がる一時プレゼントを渡す。35秒後か自分がデスで返却。',
    statsEn: '80s CD · 20m range · 35s swap',
    statsJa: 'CD 80秒 · 射程20m · 35秒間強奪',
    unavailableInBrawl: true,
    onePerTeam: true,
  },
  {
    id: 71008798,
    className: 'upgrade_not_a_snowman',
    tier: 3,
    slot: 'spirit',
    isActive: true,
    imageFile: 'not_a_snowman.webp',
    enName: 'Not A Snowman',
    jaName: 'ニセスノーマン',
    enSummary:
      'Build three snowmen and hide inside one to stack Spirit Power and Spirit Resist per second. Only melee attacks can destroy them.',
    jaSummary:
      '雪だるまを3体作り、その1つに隠れて毎秒スピリットパワーとスピリット耐性を蓄積する。雪だるまは近接攻撃でしか壊せない。',
    statsEn: '50s CD · 15s · +8 Spirit & +3% Spirit Resist/sec',
    statsJa: 'CD 50秒 · 15秒 · 毎秒スピリット+8＆耐性+3%',
    catchEn: 'Taking any action reveals you (bonuses linger briefly).',
    catchJa: '何らかのアクションを取ると正体が露見する（バフは短時間持続）。',
  },
  {
    id: 1897522810,
    className: 'upgrade_christmas_snare',
    tier: 3,
    slot: 'spirit',
    isActive: true,
    imageFile: 'christmas_snare.webp',
    enName: 'Christmas Snare',
    jaName: 'クリスマススネア',
    enSummary:
      'Tether the first enemy hit to the impact point (or tether two nearby enemies together), dealing Spirit damage, increasing gravity, and blocking movement abilities/items.',
    jaSummary:
      '命中した敵を地面（または近くのもう1人の敵）と紐で縛りつけ、スピリットダメージ＋重力増加＋移動スキル／アイテム禁止を付与する。',
    statsEn: '30s CD · 3.5s · 150 dmg · 7m tether radius',
    statsJa: 'CD 30秒 · 3.5秒 · 150ダメージ · 拘束半径7m',
  },
  {
    id: 984486224,
    className: 'upgrade_north_wind',
    tier: 3,
    slot: 'spirit',
    isActive: true,
    imageFile: 'north_wind.webp',
    enName: 'North Wind',
    jaName: 'ノースウィンド',
    enSummary:
      'Create a strong gust that slows anyone moving against it, speeds up anyone moving with it, and deflects enemy bullets.',
    jaSummary:
      '強風を発生させ、逆走する者をスロー・追い風の者を加速させる。さらに敵の銃弾を弾き返す効果も持つ。',
    statsEn: '25s CD · 12s · 60% slow · +40% speed boost',
    statsJa: 'CD 25秒 · 12秒 · 逆風スロー60% · 順風加速+40%',
    catchEn: 'Movement speed changes affect both allies and enemies.',
    catchJa: '移動速度の変化（スロー／加速）は味方にも敵にも等しく作用する。',
    onePerTeam: true,
  },
  {
    id: 2731697713,
    className: 'upgrade_rolling_snowball',
    tier: 3,
    slot: 'spirit',
    isActive: true,
    imageFile: 'rolling_snowball.webp',
    enName: 'Rolling Snowball',
    jaName: 'ローリングスノーボール',
    enSummary:
      'Roll a giant snowball that grows as it travels and expands further on hit, dealing Spirit damage, slowing, and knocking enemies back.',
    jaSummary:
      '転がるほど巨大化する雪玉を放ち、衝突時にさらに膨張。スピリットダメージ・スロー・打ち上げ＆吹き飛ばしを与える。',
    statsEn: '13s CD · 100m range · 300 max dmg · 1.75s knock-up · 40% slow',
    statsJa: 'CD 13秒 · 射程100m · 最大300ダメージ · 1.75秒打ち上げ · スロー40%',
  },

  // =========================================================================
  // Tier 4 — 28:00 (18 items: 5 Weapon, 7 Vitality, 6 Spirit)
  // =========================================================================
  // Weapon (5)
  {
    id: 3842681306,
    className: 'upgrade_ghost_of_christmas_yet_to_come',
    tier: 4,
    slot: 'weapon',
    isActive: true,
    imageFile: 'ghost_of_christmas_yet_to_come.webp',
    enName: 'Ghost of Christmas Yet To Come',
    jaName: '未来のクリスマスゴースト',
    enSummary:
      'Target an enemy and mark three quarters of the map. Inside red zones they lose Bullet Resist and cannot heal. If they are still in a marked zone when the 120s timer ends, they die instantly.',
    jaSummary:
      '敵1人を指定し、マップの3/4を危険区域にする。赤いエリア内では銃弾耐性低下＆回復不可。120秒後の判定時に赤エリア内にいると即死する（安全な1/4区画へ逃げれば生存）。',
    statsEn: '120s CD · 35m range · 120s timer · -20% Bullet Resist',
    statsJa: 'CD 120秒 · 射程35m · 120秒後判定 · 銃弾耐性-20%',
    unavailableInBrawl: true,
  },
  {
    id: 2096857420,
    className: 'upgrade_candy_cane_hook',
    tier: 4,
    slot: 'weapon',
    isActive: true,
    imageFile: 'candy_cane_hook.webp',
    enName: 'Candy Cane Hook',
    jaName: 'キャンディフック',
    enSummary:
      'Grapple to terrain or an enemy hero, reeling yourself in and landing a heavy melee on every enemy in your path. Hooked heroes are locked in place. Jump to detach and keep momentum.',
    jaSummary:
      '地形や敵ヒーローにフックを刺し、自分を引き寄せながら進路上の全敵へ強近接を叩き込む。刺された敵は移動不可。ジャンプで途中解除＋慣性維持が可能。',
    statsEn: '20s CD · 45m grapple range',
    statsJa: 'CD 20秒 · 射程45m',
  },
  {
    id: 3387869212,
    className: 'upgrade_deep_freeze_rounds',
    tier: 4,
    slot: 'weapon',
    isActive: false,
    imageFile: 'deep_freeze_rounds.webp',
    enName: 'Deep Freeze Rounds',
    jaName: 'ディープフリーズラウンド',
    enSummary:
      'Bullets stack frost on enemy heroes. Filling the meter freezes the target solid and leaves them slowed after thawing.',
    jaSummary:
      '銃弾を当てるたびに敵へ凍結ゲージを蓄積。満タンで完全凍結させ、解凍後もスロー状態を残す。',
    statsEn: '1s freeze · 30% slow after thaw',
    statsJa: '1秒間凍結 · 解凍後もスロー30%',
  },
  {
    id: 40510815,
    className: 'upgrade_to_all_a_good_night',
    tier: 4,
    slot: 'weapon',
    isActive: true,
    imageFile: 'to_all_a_good_night.webp',
    enName: 'To All A Good Night',
    jaName: 'ホリデーナイト',
    enSummary:
      'Grants nearby heroes massive fire rate, move speed, and instant ability cooldown reduction before putting everyone to sleep with bonus resistances.',
    jaSummary:
      '周囲の全ヒーローに爆速の連射速度・移動速度・CD即時短縮を付与。7秒後に全員が耐性上昇付きで強制睡眠に落ちる。',
    statsEn: '75s CD · 7s buff · 30m radius · +60% FR · +5 m/s',
    statsJa: 'CD 75秒 · 7秒バフ · 半径30m · 連射+60%・速度+5 m/s',
    catchEn: 'Buffs enemies too and forces uninterruptible sleep on everyone affected after 7s.',
    catchJa: '敵にもバフがかかり、7秒後は自分含む全員が解除不可の睡眠状態になる。',
  },
  {
    id: 1941842657,
    className: 'upgrade_popgun',
    tier: 4,
    slot: 'weapon',
    isActive: true,
    imageFile: 'popgun.webp',
    enName: 'Popgun',
    jaName: 'ポップガン',
    enSummary:
      'Fire a cone of corks for weapon damage and knockback. Shoot your feet to launch upward or recoil backward midair, refreshing air jumps and dashes.',
    jaSummary:
      '扇状にコルク弾を撃ち武器ダメージ＆ノックバック。足元撃ちで上空へ、空中撃ちで後方へ跳ね飛び、空中ジャンプとダッシュをリフレッシュする。',
    statsEn: '4s CD · 12 corks · 13m range',
    statsJa: 'CD 4秒 · 12発 · 射程13m',
  },
  // Vitality (7)
  {
    id: 1084122747,
    className: 'upgrade_eight_maids_a_milking',
    tier: 4,
    slot: 'vitality',
    isActive: false,
    imageFile: 'eight_maids_a_milking.webp',
    enName: 'Eight Maids a-Milking',
    jaName: 'ミルキングメイド',
    enSummary:
      'Converts overhealing into a Combat Barrier. Each new overheal refreshes the barrier duration. Passive regen does not count.',
    jaSummary:
      '最大HPを超えた過剰回復（オーバーヒール）をコンバットバリアに変換し、新しい過剰回復で持続時間を更新する。自然リジェネは対象外。',
    statsEn: 'Barrier capped at 60% of max HP',
    statsJa: 'バリア上限：最大HPの60%',
  },
  {
    id: 4100490041,
    className: 'upgrade_ghost_of_christmas_past',
    tier: 4,
    slot: 'vitality',
    isActive: true,
    imageFile: 'ghost_of_christmas_past.webp',
    enName: 'Ghost of Christmas Past',
    jaName: '過去のクリスマスゴースト',
    enSummary:
      'Rewind your position, health, and stamina back to 4 seconds ago, cleansing all debuffs gained during that window.',
    jaSummary:
      '自分の位置・HP・スタミナを4秒前の状態へ巻き戻し、その間に受けた全デバフを解除する。',
    statsEn: '60s CD · 4s rewind',
    statsJa: 'CD 60秒 · 4秒前へ巻き戻し＆全デバフ解除',
  },
  {
    id: 380694629,
    className: 'upgrade_long_winters_nap',
    tier: 4,
    slot: 'vitality',
    isActive: true,
    imageFile: 'long_winters_nap.webp',
    enName: "Long Winter's Nap",
    jaName: 'ウィンタースリープ',
    enSummary:
      'Sleep to take heavily reduced damage and wake with restored health and full stamina. Waking near an enemy lowers all other cooldowns. Re-activate while asleep to extend once.',
    jaSummary:
      '眠って被ダメージを大幅カットし、起床時にHP回復＆スタミナ全快。近くに敵がいると他全CDを短縮。睡眠中にもう一度押すと1回だけ延長＆追加回復が可能。',
    statsEn: '60s CD · 3s sleep (+2s ext) · 65% DR · 40% max HP heal',
    statsJa: 'CD 60秒 · 睡眠3秒（延長+2秒） · 被ダメ-65% · 最大HP40%回復',
  },
  {
    id: 2606535388,
    className: 'upgrade_santas_suit',
    tier: 4,
    slot: 'vitality',
    isActive: true,
    imageFile: 'santas_suit.webp',
    enName: "Santa's Suit",
    jaName: 'サンタコート',
    enSummary:
      'Become completely immune to Spirit damage and resist knockbacks, launches, and pulls.',
    jaSummary:
      'スピリットダメージ完全無効になり、ノックバック・打ち上げ・引き寄せに強い耐性を得る。',
    statsEn: '25s CD · 4s Spirit immunity',
    statsJa: 'CD 25秒 · 4秒間スピリット無効',
    catchEn: 'The suit’s weight increases gravity on you while active.',
    catchJa: 'スーツの重さで効果中は自分の重力が重くなる。',
  },
  {
    id: 1234648014,
    className: 'upgrade_mistletoe',
    tier: 4,
    slot: 'vitality',
    isActive: true,
    imageFile: 'mistletoe.webp',
    enName: 'Mistletoe',
    jaName: 'ヤドリギ',
    enSummary:
      'Link to an ally. Within range, healing is shared 100% and you move faster toward each other. If either takes lethal damage, both survive with brief invulnerability.',
    jaSummary:
      '味方1人とリンクを結ぶ。範囲内なら回復量を100%共有し互いに接近速度アップ。どちらかが致死ダメージを受けると、双方が低HP＆短時間無敵で耐え抜く。',
    statsEn: '85s CD · 13s · 20m range · 100% shared heal · 1.5s invuln',
    statsJa: 'CD 85秒 · 13秒 · 射程20m · 回復100%共有 · 致死時1.5秒無敵',
  },
  {
    id: 4134140617,
    className: 'upgrade_christmas_truce',
    tier: 4,
    slot: 'vitality',
    isActive: true,
    imageFile: 'christmas_truce.webp',
    enName: 'Christmas Truce',
    jaName: 'クリスマス休戦',
    enSummary:
      'Every hero on the map becomes Unstoppable and fires harmless snowballs until the truce ends.',
    jaSummary:
      'マップ上の全ヒーローがアンストッパブル状態になり、全員の銃から無害な雪玉が飛び交う休戦タイムを発動する。',
    statsEn: '150s CD · 5s duration',
    statsJa: 'CD 150秒 · 5秒持続',
    catchEn: 'Nobody on either team can deal or take damage during the truce.',
    catchJa: '効果中は敵味方問わず一切のダメージを与えたり受けたりできない。',
  },
  {
    id: 4064595550,
    className: 'upgrade_ugly_sweater',
    tier: 4,
    slot: 'vitality',
    isActive: true,
    imageFile: 'ugly_sweater.webp',
    enName: 'Ugly Sweater',
    jaName: 'ダサいセーター',
    enSummary:
      'Taunt nearby enemies into facing you and continuously firing while you gain massive Bullet and Spirit Resist.',
    jaSummary:
      '周囲の敵を挑発して自分の方を向いて撃ち続けさせる。自分は高い銃弾・スピリット耐性を獲得する。',
    statsEn: '70s CD · 2.4s taunt · 15m radius · 65% Bullet & Spirit Resist',
    statsJa: 'CD 70秒 · 2.4秒挑発 · 半径15m · 銃/スピ耐性65%',
    catchEn: 'You can only walk slowly while showing off the sweater.',
    catchJa: 'セーターを見せつけている間はゆっくり歩くことしかできない。',
  },
  // Spirit (6)
  {
    id: 829663967,
    className: 'upgrade_second_helpings',
    tier: 4,
    slot: 'spirit',
    isActive: false,
    imageFile: 'second_helpings.webp',
    enName: 'Second Helpings',
    jaName: 'おかわり',
    enSummary:
      'Score a takedown to start a 20s window. Scoring a second takedown inside the window reduces your ultimate cooldown, heals you, and permanently grants Spirit Power.',
    jaSummary:
      'キル／アシストで20秒間の受付時間が開始。時間内にもう1回キル／アシストを取ると、ウルトCD短縮＋HP大幅回復＋恒久スピリットパワー獲得。',
    statsEn: '45s CD · 20s window · +15 perm Spirit · 40% max HP heal',
    statsJa: 'CD 45秒 · 受付20秒 · 恒久スピリット+15 · 最大HP40%回復',
  },
  {
    id: 2547577593,
    className: 'upgrade_ghost_of_christmas_present',
    tier: 4,
    slot: 'spirit',
    isActive: false,
    imageFile: 'ghost_of_christmas_present.webp',
    enName: 'Ghost of Christmas Present',
    jaName: '現在のクリスマスゴースト',
    enSummary:
      'Imbue a non-ultimate ability. After casting it, a ghost repeats it with expanded range and radius at no charge or cooldown cost.',
    jaSummary:
      'ウルト以外のアビリティを1つ付与。発動1.5秒後に亡霊が現れ、射程・効果範囲が40%拡大された同じアビリティをノーコスト・CD消費なしで再発動する。',
    statsEn: '22s CD · 1.5s delay · +40% range & radius on copy',
    statsJa: 'CD 22秒 · 1.5秒遅延 · コピーは射程＆範囲+40%',
  },
  {
    id: 3923763717,
    className: 'upgrade_star_of_wonder',
    tier: 4,
    slot: 'spirit',
    isActive: true,
    imageFile: 'star_of_wonder.webp',
    enName: 'Star of Wonder',
    jaName: 'スターオブワンダー',
    enSummary:
      'A beam of starlight follows an enemy hero, revealing and burning every enemy inside. Jumps to the nearest enemy if the target dies.',
    jaSummary:
      '指定した敵を光の柱が追尾し、範囲内の全敵を透視しつつ継続スピリットダメージを与える。対象が倒れると最寄りの敵へ自動で乗り移る。',
    statsEn: '22s CD · 10s · 30m range · 6m radius · 100 DPS',
    statsJa: 'CD 22秒 · 10秒 · 射程30m · 半径6m · 毎秒100ダメージ',
  },
  {
    id: 4054195768,
    className: 'upgrade_krampusnacht',
    tier: 4,
    slot: 'spirit',
    isActive: true,
    imageFile: 'krampusnacht.webp',
    enName: 'Krampusnacht',
    jaName: 'クランプスナハト',
    enSummary:
      'Rattle chains to fear nearby enemies away from you, lowering their Bullet and Spirit Resist and stealing part of any healing they receive.',
    jaSummary:
      '鎖を鳴らして周囲の敵を恐怖（フィアー）で逃走させ、銃弾・スピリット耐性を下げつつ敵が受けた回復量の一部を奪う。',
    statsEn: '45s CD · 11m · 1.4s fear · 50% heal steal · -20% resists',
    statsJa: 'CD 45秒 · 半径11m · 恐怖1.4秒 · 回復50%強奪 · 耐性-20%',
  },
  {
    id: 2873104323,
    className: 'upgrade_letter_to_santa',
    tier: 4,
    slot: 'spirit',
    isActive: false,
    imageFile: 'letter_to_santa.webp',
    enName: 'Letter to Santa',
    jaName: 'ウィッシュリスト',
    enSummary:
      'Choose a Legendary item and mail your letter. When the delivery arrives, the Legendary item replaces this slot for free.',
    jaSummary:
      'レジェンダリーアイテムを1つ選んで手紙を出すと、配達完了後にこのスロットがそのアイテムへ無料で変化する。',
    statsEn: '6-minute delivery timer from sending',
    statsJa: '投函から6分後に配達完了',
    catchEn: 'Choice is final and takes 6 full minutes after ordering to arrive.',
    catchJa: '選択は変更不可で、投函から到着まで6分間待つ必要がある。',
    unavailableInBrawl: true,
  },
  {
    id: 2090559952,
    className: 'upgrade_shake_the_globe',
    tier: 4,
    slot: 'spirit',
    isActive: true,
    imageFile: 'shake_the_globe.webp',
    enName: 'Shake The Globe',
    jaName: 'スノードーム',
    enSummary:
      'Launch every hero on the map into the air before landing back near where they started. Enemies take Spirit damage and are slowed; allies heal and gain speed.',
    jaSummary:
      'マップ上の全ヒーローを一斉に宙へ放り上げ、元の場所付近へ着地させる。敵にはスピリットダメージ＋スロー、味方には大幅回復＋加速を与える。',
    statsEn: '95s CD · 3s · 200 dmg · 40% slow · Allies +30% max HP heal',
    statsJa: 'CD 95秒 · 3秒 · 敵200ダメ＆スロー40% · 味方HP30%回復',
    catchEn: 'Launches every hero on the map, including yourself and allies.',
    catchJa: '自分や味方を含めたマップ全員が宙へ投げ出される。',
    onePerTeam: true,
  },
] as const;

const BROKER_POWER_RATINGS: Record<string, BrokerPowerRating> = {
  // ===== Tier 1 (14: 1 S+, 3 S, 5 A, 4 B, 1 C) =====
  upgrade_snow_day: {
    powerTier: 'S+',
    pickReasonJa: '出たら即ピック。全施設を7秒停止して序盤ダイブやガーディアン破壊を強制できる。',
    pickReasonEn: 'Auto-pick: disables all turrets and Walkers for 7s, enabling free dives and pushes.',
  },
  upgrade_hand_warmers: {
    powerTier: 'S',
    pickReasonJa: 'デメリット皆無の連射+25%＆連射スロー無効。銃キャラなら7分時点で破格。',
    pickReasonEn: 'Zero-downside +25% fire rate ramp plus fire-rate slow immunity — top gun pick at 7m.',
  },
  upgrade_snow_boots: {
    powerTier: 'S',
    pickReasonJa: 'スロー耐性60%＋強制移動耐性70%。キャッチ系を軒並み無効化でき全キャラ腐らない。',
    pickReasonEn: '60% slow resist and 70% displacement resist counter hooks and knockups on any hero.',
  },
  upgrade_gingerbread_man: {
    powerTier: 'S',
    pickReasonJa: '被弾で移動+3m/s＆スタミナ回復-50%。レーンの逃げ性能と生存力が段違い。',
    pickReasonEn: 'Taking hero damage triggers +3 m/s speed and fast stamina recovery for easy escapes.',
  },
  upgrade_icicle_rounds: {
    powerTier: 'A',
    pickReasonJa: 'CD5秒の貫通+75ダメ＋スロー。レーン戦のハラスとウェーブ処理が両方快適。',
    pickReasonEn: '5s CD piercing +75 dmg and 25% slow boosts both lane poke and wave clear.',
  },
  upgrade_lump_of_coal: {
    powerTier: 'A',
    pickReasonJa: '銃耐性低下＋敵スキル＆アイテムを1個ずつ強制CD。1v1で相手の切り札を潰せる。',
    pickReasonEn: 'Shreds Bullet Resist and forces a random enemy ability and item onto cooldown.',
  },
  upgrade_charity_kettle: {
    powerTier: 'A',
    pickReasonJa: '味方にソウルを配りつつ自分の最大HPが恒久+50ずつ伸びる。長期戦やサポで強い。',
    pickReasonEn: 'Funnel bonus souls to trailing teammates while stacking +50 permanent max HP.',
  },
  upgrade_peppermint: {
    powerTier: 'A',
    pickReasonJa: 'スキル命中で敵のスタミナを強奪（CD8秒）。スキル連打キャラだと回避を枯らせる。',
    pickReasonEn: 'Steals an enemy stamina bar every 8s on ability hit — great for spam casters.',
  },
  upgrade_jack_in_the_box: {
    powerTier: 'A',
    pickReasonJa: '打ち上げ＋10秒透視＋スピリット耐性低下の優秀な罠。角待ちやオブジェクト防衛に。',
    pickReasonEn: 'Knock-up, 10s reveal, and Spirit Resist shred make choke points and objectives lethal.',
  },
  upgrade_christmas_cracker: {
    powerTier: 'B',
    pickReasonJa: '発動すれば強いが、味方と同時射撃する前提のためソロだと不発しやすい。',
    pickReasonEn: 'Strong burst when synced with a teammate, but inconsistent in solo lanes.',
  },
  upgrade_stocking_stuffer: {
    powerTier: 'B',
    pickReasonJa: 'ボーナス弾+50%は強力だが、癖で早めリロードすると消えるため管理がシビア。',
    pickReasonEn: '+50% damage bonus rounds hit hard, but accidental early reloads erase them.',
  },
  upgrade_wind_up_toy: {
    powerTier: 'B',
    pickReasonJa: 'バースト初撃は伸びるが、スキル温存前提なので回転率重視のキャラとは噛み合いづらい。',
    pickReasonEn: 'Nice opener burst, though holding abilities limits value on low-CD spammers.',
  },
  upgrade_sugar_cookie: {
    powerTier: 'B',
    pickReasonJa: '8秒間は強いが、効果後のスピリット低下の反動が長引く殴り合いで響く。',
    pickReasonEn: 'Great 8s spike, but the Spirit Power crash afterward hurts in extended fights.',
  },
  upgrade_no_peeking: {
    powerTier: 'C',
    pickReasonJa: '隠す手間＋120秒待ちが重く、敵に見つかると逆に全バフをタダで奪われるリスク大。',
    pickReasonEn: 'High setup time and 120s wait — enemies can find and steal the entire buff bundle.',
  },

  // ===== Tier 2 (16: 3 S+, 3 S, 4 A, 4 B, 2 C) =====
  upgrade_snowblind: {
    powerTier: 'S+',
    pickReasonJa: 'ヘッショで2秒間画面真っ白＋スロー30%。対面を視界ハメで機能停止させる壊れ枠。',
    pickReasonEn: 'Headshots blind the target’s screen with snow for 2s plus 30% slow — oppressive disruption.',
  },
  upgrade_advent_calendar: {
    powerTier: 'S+',
    pickReasonJa: '24回当てるだけで恒久スピリット+72＆対象スキルCD-35%。スピリット軸の最強スケーラー。',
    pickReasonEn: 'Stacks up to +72 permanent Spirit Power and 35% permanent CDR on your core ability.',
  },
  upgrade_six_geese_a_laying: {
    powerTier: 'S+',
    pickReasonJa: 'チーム全員へ大量ソウル＋恒久バフ配布（API統計でも高勝率）。鳴き声バレだけ注意。',
    pickReasonEn: 'Generates massive teamwide souls and permanent buffs; just respect the honk giveaway.',
  },
  upgrade_return_to_sender: {
    powerTier: 'S',
    pickReasonJa: 'パリィ／近接中に銃弾80%反射。敵のM1キャリーを1人で詰ませられる最強メタ枠。',
    pickReasonEn: 'Reflects 80% of bullet damage during parry/melee, shutting down fed gun carries.',
  },
  upgrade_gift_exchange: {
    powerTier: 'S',
    pickReasonJa: '25mから味方と位置入替＋双方バリア400＆加速。レスキュービーム級の超汎用救出枠。',
    pickReasonEn: '25m ally swap with 400 barrier and speed boost for both — Rescue Beam-tier saves.',
  },
  upgrade_yule_log: {
    powerTier: 'S',
    pickReasonJa: '半径20mの味方全員に連射+25%＆銃弾吸血40%。14分ウォーカー戦・集団戦が別ゲー化。',
    pickReasonEn: 'Teamwide +25% fire rate and 40% Bullet Lifesteal aura dominates 14m Walker fights.',
  },
  upgrade_wish_you_were_here: {
    powerTier: 'A',
    pickReasonJa: '遠距離スピリット+15%＋スロー35%＋敵連射-35%。ポーク系スピリットなら即戦力。',
    pickReasonEn: 'Reliable long-range +15% Spirit damage with 35% move and fire-rate slow.',
  },
  upgrade_dash_away_all: {
    powerTier: 'A',
    pickReasonJa: '5秒間味方全員がスタミナ消費なしで高速ダッシュ可能。集団戦の突撃・撤退に強い。',
    pickReasonEn: 'Free teamwide stamina-less dashes for 5s enable rapid engages or clean disengages.',
  },
  upgrade_sleigh_bell: {
    powerTier: 'A',
    pickReasonJa: '連続ヘッショで壁透視＋移動ダメージ。機動力が高い相手への追撃に刺さる。',
    pickReasonEn: 'Punishes mobile targets with wallhacks and damage per meter moved after headshots.',
  },
  upgrade_gift_of_the_magi: {
    powerTier: 'A',
    pickReasonJa: '味方キャリーに銃ステを貸して恒久成長できる。デュオやサポート寄りなら高リターン。',
    pickReasonEn: 'Lending gun stats to a fed ally converts their takedowns into permanent stats for you.',
  },
  upgrade_snow_shovel: {
    powerTier: 'B',
    pickReasonJa: '雪はパリィされてもスタンしない点が優秀だが、近接軸以外のキャラだと活かしにくい。',
    pickReasonEn: 'Safe ranged melee cleave without parry stun, though niche outside melee builds.',
  },
  upgrade_christmas_morning: {
    powerTier: 'B',
    pickReasonJa: '箱割り回復＋加速はファーム中快適だが、直接的な集団戦パワーが控えめ。',
    pickReasonEn: 'Smooth map sustain while breaking crates, but offers low direct teamfight power.',
  },
  upgrade_santas_workshop: {
    powerTier: 'B',
    pickReasonJa: 'アクティブ装備を複数積むビルドなら強いが、パッシブ主体だと発動機会が少ない。',
    pickReasonEn: 'Solid Spirit boost on heavy-active builds, underwhelming if you hold few actives.',
  },
  upgrade_icicle_drop: {
    powerTier: 'B',
    pickReasonJa: '中心ルート＆氷床は面白いが、着弾遅延があるため単体では避けられやすい。',
    pickReasonEn: 'Good follow-up root on CC’d targets, but the cast delay makes raw hits easy to dodge.',
  },
  upgrade_boxing_day: {
    powerTier: 'C',
    pickReasonJa: '強近接をパリィされると逆に自分からプレゼントが落ちるハイリスク枠。',
    pickReasonEn: 'High risk: getting parried drops the loot present out of you instead.',
  },
  upgrade_spiked_eggnog: {
    powerTier: 'C',
    pickReasonJa: '耐性は高いが射撃精度低下＋ランダム酔いフラつきで撃ち合いを落としやすい。',
    pickReasonEn: 'Accuracy penalty and random disorientation often cost you crucial fights.',
  },

  // ===== Tier 3 (19: 4 S+, 4 S, 5 A, 4 B, 2 C) =====
  upgrade_christmas_miracle: {
    powerTier: 'S+',
    pickReasonJa: '全キャラ最強の保険。致死無効＋2秒不死＋スキル即時回復で集団戦をひっくり返す。',
    pickReasonEn: 'Universal auto-pick: lethal damage immunity, heal, and ability refresh win fights.',
  },
  upgrade_secret_santa: {
    powerTier: 'S+',
    pickReasonJa: '不利側限定の逆転兵器。敵1位のショップをロックしつつ無料T3＋対象へ与ダメ+30%。',
    pickReasonEn: 'Insane comeback swing: locks the enemy carry’s shop and hands you a free Tier 3.',
  },
  upgrade_static_sweater: {
    powerTier: 'S+',
    pickReasonJa: '銃で撃たれるだけで自動200ダメ＋2.5秒ディスアーム（CD12秒）。M1キャリー絶対殺す枠。',
    pickReasonEn: 'Automatic 200 dmg and 2.5s disarm against gun fire shuts down weapon carries cold.',
  },
  upgrade_white_elephant: {
    powerTier: 'S+',
    pickReasonJa: '敵の最高額アクティブ（アンストッパブル等）を35秒強奪して即使用できる破格の1品。',
    pickReasonEn: 'Steals the enemy’s priciest active (Unstoppable, Refresher, etc.) ready to cast immediately.',
  },
  upgrade_nutcracker: {
    powerTier: 'S',
    pickReasonJa: 'スキルを武器ダメスケール化＋弾丸効果即発動。ガンビルドの火力天井を破壊する。',
    pickReasonEn: 'Converts an ability to Weapon scaling with bonus on-hit bullets — massive gun spike.',
  },
  upgrade_stroke_of_midnight: {
    powerTier: 'S',
    pickReasonJa: '5分ごとに全スキル＆全アイテムCD解消＋HP25%回復。ウルト・長CD依存キャラで壊れる。',
    pickReasonEn: 'Full ability/item cooldown reset and 25% heal every 5 minutes — huge on ult heroes.',
  },
  upgrade_new_years_countdown: {
    powerTier: 'S',
    pickReasonJa: '最大HP割合ダメ＋爆発10%＋1.5秒スタン。連射キャラならタンク溶かし最強格。',
    pickReasonEn: '% max HP ticks plus 10% blast and 1.5s stun shred frontline tanks fast.',
  },
  upgrade_warm_mittens: {
    powerTier: 'S',
    pickReasonJa: '味方を強近接するだけでCC解除＋バリア600＋連射+30%。サポート／前衛で超強力。',
    pickReasonEn: 'Heavy meleeing an ally cleanses roots/slows and grants a 600 barrier + 30% fire rate.',
  },
  upgrade_naughty_list: {
    powerTier: 'A',
    pickReasonJa: '復讐対象へ武器ダメ+80%・吸血30%・討伐+600ソウル。キャリーへのリベンジ性能◎。',
    pickReasonEn: '+80% weapon damage, 30% lifesteal, and +600 bounty punish fed enemy killers.',
  },
  upgrade_scrooges_ledger: {
    powerTier: 'A',
    pickReasonJa: '銃弾耐性低下＋敵の獲得ソウル15%を継続徴収。デスしても残るため経済差がつく。',
    pickReasonEn: 'Siphons 15% of the enemy’s soul income through death while shredding Bullet Resist.',
  },
  upgrade_jolly_old_elf: {
    powerTier: 'A',
    pickReasonJa: 'CD6秒で周囲の低HP味方を自動回復。最大HPが高いタンクが持つと破格のヒール量。',
    pickReasonEn: 'Hands-free 6% max HP ally heal every 6s shines on high-HP frontline tanks.',
  },
  upgrade_santas_sleigh: {
    powerTier: 'A',
    pickReasonJa: '140m高速移動＋味方全員乗せてバリア500。集団戦イニシエートやミッドボス急行に強い。',
    pickReasonEn: '140m team transport with 500 barrier enables surprise engages and Mid-Boss rushes.',
  },
  upgrade_north_wind: {
    powerTier: 'A',
    pickReasonJa: '敵銃弾を弾き返し60%スローの強力ゾーン生成。味方も風の影響を受ける向きだけ注意。',
    pickReasonEn: 'Deflects enemy bullets and zones chokes hard; just aim the wind direction carefully.',
  },
  upgrade_home_for_christmas: {
    powerTier: 'B',
    pickReasonJa: '安全帰還＋ジップ+30%は便利だが、21分以降の戦闘力に直結しにくいユーティリティ枠。',
    pickReasonEn: 'Convenient base recall and +30% zipline speed, but adds zero direct teamfight stats.',
  },
  upgrade_snow_angel: {
    powerTier: 'B',
    pickReasonJa: '死亡時+100リジェネは強力だが、自分がデスする前提なので普段は腐りやすい。',
    pickReasonEn: 'Huge +100 HP regen zone, yet only triggers after you die — weak if you stay alive.',
  },
  upgrade_christmas_snare: {
    powerTier: 'B',
    pickReasonJa: '移動スキル封じの拘束は悪くないが、同T3の壊れ枠と並ぶと優先度は控えめ。',
    pickReasonEn: 'Decent anti-mobility tether, though overshadowed by stronger Tier 3 powerhouses.',
  },
  upgrade_rolling_snowball: {
    powerTier: 'B',
    pickReasonJa: 'CD13秒の打ち上げ＆スローは楽しいが、遠距離当てが安定しにくく中堅止まり。',
    pickReasonEn: 'Fun 13s CD knock-up projectile, but inconsistent compared to instant Tier 3 picks.',
  },
  upgrade_two_turtle_doves: {
    powerTier: 'C',
    pickReasonJa: 'ズーム／サブ射撃を潰し弾薬消費も増えるため、大半のヒーローで取り回しが悪化。',
    pickReasonEn: 'Replacing zoom/alt-fire and burning extra ammo hurts gun feel on most heroes.',
  },
  upgrade_not_a_snowman: {
    powerTier: 'C',
    pickReasonJa: '雪だるまに隠れて溜めている間は味方が5v6になりがちで実戦での使い所が狭い。',
    pickReasonEn: 'Hiding stationary to charge stats leaves teammates fighting 5v6 in real skirmishes.',
  },

  // ===== Tier 4 (18: 4 S+, 5 S, 5 A, 2 B, 2 C) =====
  upgrade_ghost_of_christmas_yet_to_come: {
    powerTier: 'S+',
    pickReasonJa: '解除不可の即死エリア指定＆回復禁止。CD120秒でループ可能＆安全地帯で待ち伏せ確定。',
    pickReasonEn: 'Uncleansable 2-min death timer + anti-heal forces enemies into a known safe quarter.',
  },
  upgrade_ghost_of_christmas_past: {
    powerTier: 'S+',
    pickReasonJa: '4秒前へ位置・HP・スタミナ巻き戻し＋全デバフ解除。全キャラ万能の最強「やり直しボタン」。',
    pickReasonEn: '4s rewind of position, HP, and stamina plus full debuff cleanse — best universal panic button.',
  },
  upgrade_ghost_of_christmas_present: {
    powerTier: 'S+',
    pickReasonJa: 'ウルト以外を射程＆範囲+40%でノーコスト再発動（CD22秒）。スキル主力キャラが別ゲー化。',
    pickReasonEn: 'Free +40% enlarged ability repeat every 22s breaks combo and zone-control heroes.',
  },
  upgrade_shake_the_globe: {
    powerTier: 'S+',
    pickReasonJa: 'マップ全員打ち上げ＋味方30%回復＋敵200ダメ＆スロー。敵イニシエートを無条件で崩壊。',
    pickReasonEn: 'Global knock-up + 30% ally heal instantly cancels enemy engages like Lash ults.',
  },
  upgrade_santas_suit: {
    powerTier: 'S',
    pickReasonJa: 'CD25秒で4秒スピリット完全無効＆CC耐性。フロントライナーが持つと本当に落ちなくなる。',
    pickReasonEn: '4s Spirit immunity on a short 25s CD makes frontline tanks nearly unkillable.',
  },
  upgrade_deep_freeze_rounds: {
    powerTier: 'S',
    pickReasonJa: '銃撃だけで1秒完全凍結＋スロー30%。連射武器キャラならタイマン無双できる。',
    pickReasonEn: 'Passive bullet buildup into 1s full freeze + 30% slow dominates 1v1 duels.',
  },
  upgrade_mistletoe: {
    powerTier: 'S',
    pickReasonJa: '回復100%共有＋致死時1.5秒無敵。キャリー介護・デュオ運用で圧倒的な理不尽さ。',
    pickReasonEn: '100% shared healing plus dual 1.5s lethal invulnerability makes carries immortal.',
  },
  upgrade_letter_to_santa: {
    powerTier: 'S',
    pickReasonJa: '好きなレジェンダリー無料入手は破格。ただし投函から6分待ちなので試合時間を見て判断。',
    pickReasonEn: 'Free Legendary of choice is insane if the match lasts 6+ more minutes.',
  },
  upgrade_krampusnacht: {
    powerTier: 'S',
    pickReasonJa: '周囲1.4秒恐怖＋両耐性-20%＋回復50%強奪。突っ込む前衛・イニシエーターで強烈。',
    pickReasonEn: 'AoE 1.4s fear, -20% resists, and 50% heal steal swing late-game teamfights.',
  },
  upgrade_candy_cane_hook: {
    powerTier: 'A',
    pickReasonJa: '45mフック突撃＋進路上全員に強近接＆対象拘束。近接・ダイブ系ヒーローで超楽しい強枠。',
    pickReasonEn: '45m grapple hook with AoE heavy melee lock-in is deadly on dive and melee heroes.',
  },
  upgrade_eight_maids_a_milking: {
    powerTier: 'A',
    pickReasonJa: '過剰回復を最大HP60%分のバリアに変換。高サステイン・吸血ビルドなら鉄壁になる。',
    pickReasonEn: 'Turns lifesteal and active heals into a massive 60% max HP barrier on sustain builds.',
  },
  upgrade_long_winters_nap: {
    powerTier: 'A',
    pickReasonJa: '被ダメ-65%＋最大HP40%回復＋敵近くで起床すると他全CD短縮。時間稼ぎ＆反転に強い。',
    pickReasonEn: '65% DR + 40% heal + nearby-enemy CDR makes great stall and turnaround plays.',
  },
  upgrade_second_helpings: {
    powerTier: 'A',
    pickReasonJa: '連続キル関与でウルトCD短縮＋40%回復＋恒久スピリット+15。集団戦スノーボール向き。',
    pickReasonEn: 'Double takedowns refund ult CD, heal 40%, and grant +15 permanent Spirit Power.',
  },
  upgrade_star_of_wonder: {
    powerTier: 'A',
    pickReasonJa: '毎秒100ダメ＆透視の追尾レーザー（倒すと乗換）。安定火力だが他T4の即効性には一歩譲る。',
    pickReasonEn: 'Steady 100 DPS reveal beam that chains on kill — reliable but slower than S+ T4s.',
  },
  upgrade_popgun: {
    powerTier: 'B',
    pickReasonJa: 'CD4秒の空中跳躍＆ノックバックは機動力抜群だが、T4決戦枠としては火力・制圧力が控えめ。',
    pickReasonEn: 'Super fun 4s CD rocket-jump mobility, though modest impact for a 28m Tier 4 slot.',
  },
  upgrade_ugly_sweater: {
    powerTier: 'B',
    pickReasonJa: '範囲2.4秒挑発は強いが、低速歩行縛りでタンク以外が使うと集中砲火で即溶けしやすい。',
    pickReasonEn: 'Strong 2.4s AoE taunt on mega-tanks, but the slow walk melts squishy heroes.',
  },
  upgrade_to_all_a_good_night: {
    powerTier: 'C',
    pickReasonJa: '敵にも爆速バフが入り7秒後に自分も解除不可で眠るため、野良では大事故になりやすい。',
    pickReasonEn: 'Buffs enemies too and puts everyone to uninterruptible sleep — prone to backfiring.',
  },
  upgrade_christmas_truce: {
    powerTier: 'C',
    pickReasonJa: 'マップ全員5秒間無敵＆無ダメージ。味方のキルやパトロン破壊を逆に止めてしまいやすい。',
    pickReasonEn: '5s global invulnerability often rescues enemy carries or stalls your own push.',
  },
};

export const BROKER_HOLIDAY_ITEMS: readonly BrokerHolidayItem[] = RAW_BROKER_HOLIDAY_ITEMS.map(
  (item) => {
    const rating = BROKER_POWER_RATINGS[item.className];
    return {
      ...item,
      powerTier: rating?.powerTier ?? 'B',
      pickReasonJa: rating?.pickReasonJa ?? '',
      pickReasonEn: rating?.pickReasonEn ?? '',
    };
  }
);

export const BROKER_ALL_KNOWN_ITEMS: readonly BrokerHolidayItem[] = [
  ...BROKER_HOLIDAY_ITEMS,
  ...BROKER_INTERNAL_COMPANION_ITEMS,
];

export const BROKER_HOLIDAY_BY_ID: ReadonlyMap<number, BrokerHolidayItem> = new Map(
  BROKER_ALL_KNOWN_ITEMS.map((item) => [item.id, item])
);

export const BROKER_HOLIDAY_BY_CLASS: ReadonlyMap<string, BrokerHolidayItem> = new Map(
  BROKER_ALL_KNOWN_ITEMS.map((item) => [item.className.toLowerCase(), item])
);

export interface BrokerItemProbe {
  id?: number | string | null;
  className?: string | null;
  name?: string | null;
  enName?: string | null;
  imageUrl?: string | null;
  isBroker?: boolean | null;
}

const SEASONAL_CHRISTMAS_URL_RE = /\/seasonal\/christmas\//i;

export function lookupBrokerHolidayItem(input: BrokerItemProbe): BrokerHolidayItem | null {
  if (input.id !== undefined && input.id !== null) {
    const num = Number(input.id);
    if (Number.isFinite(num) && num > 0) {
      const hit = BROKER_HOLIDAY_BY_ID.get(num) || BROKER_HOLIDAY_BY_ID.get(num >>> 0);
      if (hit) return hit;
    }
  }

  const cls = (input.className || '').trim().toLowerCase();
  if (cls) {
    const hit = BROKER_HOLIDAY_BY_CLASS.get(cls);
    if (hit) return hit;
  }

  const rawEn = (input.enName || '').trim().toLowerCase();
  const rawName = (input.name || '').trim().toLowerCase();
  if (rawEn || rawName) {
    const strippedName = rawName.split(' (')[0].trim();
    const parenMatch = /\(([^)]+)\)/.exec(rawName);
    const parenEn = parenMatch ? parenMatch[1].trim() : '';
    for (const item of BROKER_ALL_KNOWN_ITEMS) {
      const iCls = item.className.toLowerCase();
      const iEn = item.enName.toLowerCase();
      const iJa = item.jaName.toLowerCase();
      if (
        (rawEn && (rawEn === iEn || rawEn === iCls)) ||
        (parenEn && (parenEn === iEn || parenEn === iCls)) ||
        (strippedName && (strippedName === iJa || strippedName === iEn || strippedName === iCls))
      ) {
        return item;
      }
    }
  }

  return null;
}

export function isBrokerHolidayItem(input: BrokerItemProbe): boolean {
  if (input.isBroker === true) return true;
  if (input.imageUrl && SEASONAL_CHRISTMAS_URL_RE.test(input.imageUrl)) return true;
  return lookupBrokerHolidayItem(input) !== null;
}
