import type {
  ItemAdoptionTier,
  ItemGuideEffectSection,
  ItemGuideStat,
  ItemPurposeTag,
} from '../types/deadlock';
import {
  BROKER_TIER_UNLOCK_MIN,
  lookupBrokerHolidayItem,
} from '../data/brokerHolidayItems';

export interface RawItemPropertyLike {
  value?: string | number;
  label?: string;
  prefix?: string;
  postfix?: string;
  postvalue_label?: string;
  icon?: string;
}

export function sanitizeDeadlockRichText(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:span|strong|b|i|em|p|div)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .replace(/\s+([、。，．])/g, '$1')
    .trim();
}

export function formatItemPropertyValue(
  key: string,
  prop?: RawItemPropertyLike | null
): ItemGuideStat | null {
  if (!prop) return null;
  const label = (prop.label || prop.postvalue_label || '').trim();
  if (!label) return null;

  const rawStr = prop.value !== undefined && prop.value !== null ? String(prop.value).trim() : '';
  if (!rawStr || rawStr === '0' || rawStr === '0.0' || rawStr === '0m' || rawStr === '0s') {
    return null;
  }

  if ((key === 'AbilityCooldownBetweenCharge' || key === 'ChannelMoveSpeed') && rawStr.startsWith('-')) {
    return null;
  }

  const num = Number(rawStr.replace(/[^\d.-]/g, ''));
  let prefix = (prop.prefix || '').trim();
  if (prefix === '{s:sign}') {
    prefix = !Number.isNaN(num) && num > 0 ? '+' : '';
  }

  const postfix = (prop.postfix || '').trim();
  const hasPostfix = postfix && rawStr.toLowerCase().endsWith(postfix.toLowerCase());
  const valueText = `${prefix}${rawStr}${hasPostfix ? '' : postfix}`;

  return {
    key,
    label,
    valueText,
    iconUrl: prop.icon,
  };
}

interface CuratedGuideMeta {
  tags?: ItemPurposeTag[];
  buyTiming?: string;
  targetRoles?: string;
  commentary: string;
  adoptionReason?: string;
}

const CURATED_GUIDE_BY_EN_NAME: Record<string, CuratedGuideMeta> = {
  // ===== WEAPON T1 (800) =====
  'extended magazine': {
    tags: ['ファーム・序盤', '持続DPS'],
    buyTiming: '序盤レーン (0〜8分)',
    targetRoles: '全ガンキャリー / プッシャー',
    commentary: '800ソウルで装弾数と武器ダメを底上げし、ウェーブ処理・オーブ競合・撃ち合いのリロード隙を減らせる定番の初手枠。上位のTitanic Magazineへ繋げやすい。',
    adoptionReason: '【高採用】800帯の定番銃枠かつ上位のTitanic Magazineへ直結するため採用率が高い（95%前後が強化・入替される序盤の橋渡し枠）。',
  },
  'high-velocity rounds': {
    tags: ['ファーム・序盤', '持続DPS'],
    buyTiming: '序盤レーン (0〜8分)',
    targetRoles: '遠距離マークスマン / 弾速が遅いヒーロー',
    commentary: '弾速を大きく引き上げて敵のオーブ(ソウル)を奪いやすくし、遠距離の偏差撃ちも当てやすくする序盤の超安定装備。',
    adoptionReason: '【高採用】現パッチのレーン戦におけるオーブ奪取性能が極めて高く、Opening Rounds等への強化ルートも強いため武器枠トップクラスの使用率を誇る。',
  },
  'monster rounds': {
    tags: ['ファーム・序盤', '持続DPS'],
    buyTiming: '初手〜序盤 (0〜6分)',
    targetRoles: 'プッシャー / ジャングルを回るキャリー',
    commentary: '対NPCダメージ・対NPC弾耐性を大幅に上げ、レーン押し・守護者削り・中立ジャングル周回を最速化する序盤コスパ最強枠。終盤12枠が埋まったら6,400枠やCultist Sacrificeへ入れ替えよう。',
    adoptionReason: '【高採用】対クリープ・中立・守護者ダメージ増の効率が抜群で、Weapon 4.8k踏みの安価パーツとしても汎用性が高く広く採用されている。',
  },
  'rapid rounds': {
    tags: ['ファーム・序盤', '持続DPS'],
    buyTiming: '序盤レーン (0〜8分)',
    targetRoles: '連射型ガンキャリー / 近距離ファイター',
    commentary: '発射速度を上げてDPSとオンヒット効果の発動頻度を底上げできる序盤の火力枠。',
    adoptionReason: '【高採用】800ソウルで全ガンキャリーに腐らない連射速度を得られ、上位（Burst Fire等）への派生率も非常に高いため序盤定番になっている。',
  },
  'headshot booster': {
    tags: ['ファーム・序盤', 'バースト火力'],
    buyTiming: '序盤レーン (0〜8分)',
    targetRoles: '精度重視マークスマン / ハラス役',
    commentary: '数秒ごとにヘッドショットで確定追加ダメージを与えられ、レーン戦のトレードで圧倒的有利を作れる。',
    adoptionReason: '【標準採用】HS精度が高い遠距離ヒーローや熟練者帯では強力だが、胴撃ち中心の連射キャラはHigh-VelocityやRapid Roundsを優先しがち。',
  },
  'restorative shot': {
    tags: ['ファーム・序盤', '回復・吸血'],
    buyTiming: '序盤レーン (0〜8分)',
    targetRoles: 'ハラスを受けやすいガン枠・ソロレーン寄り',
    commentary: '敵ヒーローやクリープを撃つだけで定期回復が入り、レーンでのHP維持力が劇的に上がる序盤サステイン装備。',
    adoptionReason: '【高採用】序盤のポーク合戦で帰還せず居座れる唯一の武器側回復枠であり、800帯の安定初手として約2割の試合で採用されている。',
  },
  'close quarters': {
    tags: ['ファーム・序盤', 'バースト火力'],
    buyTiming: '序盤〜中盤 (0〜12分)',
    targetRoles: '近距離インファイター / ショットガン系',
    commentary: '近距離で高い武器ダメージ倍率を得られ、小規模戦の殴り合いや密着バーストに強い。',
    adoptionReason: '【高採用】Point Blankへそのまま強化でき、近距離ファイターやショットガン系が序盤の火力と終盤スロットを両立しやすいため高採用。',
  },

  // ===== WEAPON T2 (1,600) =====
  'opening rounds': {
    tags: ['ファーム・序盤', 'バースト火力'],
    buyTiming: '序盤〜中盤 (5〜14分)',
    targetRoles: '遠距離ハラス / ピック・アサシン',
    commentary: '弾速+60%と「HP50%以上の敵への+25%武器ダメ」により、レーン〜中盤の初撃削りとオーブ取りで非常に優秀。終盤はHP低下後も効く3,200〜6,400枠へ更新候補。',
    adoptionReason: '【高採用】High-Velocity Roundsからの自然な進化先であり、弾速＋初撃高火力でオーブ戦と先制削りを両立できるため武器T2の主力になっている。',
  },
  'weakening headshot': {
    tags: ['回復阻害', 'バースト火力'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: 'HS精度の高いM1キャリー / Crippling Headshot予定枠',
    commentary: 'ヘッドショットでスピリット耐性を下げられる武器T2。終盤はCrippling Headshotへ進化する。',
    adoptionReason: '【低採用】HS前提の条件が厳しく、1,600帯では即効性の高いOpening RoundsやSwift Striker、Titanic Magazineが優先されやすいため。',
  },
  'slowing bullets': {
    tags: ['CC・妨害', '持続DPS'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: '追撃重視の銃ファイター',
    commentary: '弾命中で移動スロウを蓄積させ、Weighted Shotsへ強化できる繋ぎ装備。',
    adoptionReason: '【低採用】スピリットダメージでも発動するMystic Slowの方が使い勝手がよく、銃枠の1,600は火力や弾速・弾倉に回されやすいため採用率が伸びにくい。',
  },
  'intensifying magazine': {
    tags: ['持続DPS'],
    buyTiming: '中盤 (7〜16分)',
    targetRoles: '連続射撃できる持続M1キャリー (McGinnis / Vyper / Haze)',
    commentary: '撃ち続けるほど武器ダメージが段階的に伸びるマガジン枠。',
    adoptionReason: '【低採用】最大火力まで撃ち続ける時間が必要で、同じ1,600のTitanic MagazineやSwift Strikerのように即座にDPS・弾持ちを底上げできる枠に押され気味。',
  },
  'active reload': {
    tags: ['持続DPS', '回復・吸血'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: 'リロードが長いキャリー',
    commentary: 'タイミング良くリロードボタンを押すと即リロード完了＋一時連射＆弾吸血バフが付く技巧派枠。',
    adoptionReason: '【低採用】タイミング入力の操作負担があるうえ、現パッチではスキル使用で自動リロードできるQuicksilver ReloadやTitanic Magazineの方が手軽で安定するため。',
  },
  'mystic shot': {
    tags: ['バースト火力'],
    buyTiming: '序盤後半〜中盤 (6〜15分)',
    targetRoles: 'ポーク型 / スピリット併用ガン枠 (Wraith / Holliday / Mirage)',
    commentary: '一定クールダウンごとに通常射撃へ追加スピリットダメージを上乗せするハイブリッド定番。',
    adoptionReason: '【標準採用】スピリット主体のガン枠に人気だが、純ガンキャリーには乗算火力が優先されるため採用は中堅帯に留まる。',
  },
  stalker: {
    tags: ['持続DPS', '機動力・離脱'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: '遊撃キャリー / サイドプッシャー',
    commentary: '武器ダメージと機動・単体戦性能をバランスよく伸ばせる現パッチの武器T2主力。',
    adoptionReason: '【標準〜高採用】癖のない火力＆機動力補正で1,600帯のWeapon 4.8kパーツとして取り回しが良く、多くの武器ビルドで安定採用されている。',
  },
  'split shot': {
    tags: ['アクティブ', '持続DPS'],
    buyTiming: '中盤 (8〜18分)',
    targetRoles: 'ショットガン・近中距離で複数同時ヒットを狙えるヒーロー',
    commentary: '発動中はマルチショット化し、2人以上のヒーローに当てると武器ダメバフがスタックするアクティブ武器枠。',
    adoptionReason: '【低採用】アクティブ枠を消費するうえ「2人以上に当てる」条件が集団戦依存で安定せず、同価格帯のSwift StrikerやBurst Fireへの投資が好まれるため。',
  },
  fleetfoot: {
    tags: ['アクティブ', '機動力・離脱', '持続DPS'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: '射撃中の移動速度が遅いガンキャリー / ローマー',
    commentary: '射撃時の移動減速ペナルティを消し、発動で移動加速＋一時的な弾薬ボーナスまで得られる攻防一体枠。引き撃ちや追撃の安定感が段違いになる。',
    adoptionReason: '【標準採用】アクティブ枠を使うが引き撃ち性能が唯一無二で、足が遅いガンキャリーやカイト重視のビルドでは確固たる採用率を維持している。',
  },
  'kinetic dash': {
    tags: ['機動力・離脱', '持続DPS'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: '機動力と連射を両立したいキャリー・ファイター',
    commentary: 'ダッシュジャンプに一時的な連射速度＆弾薬ボーナスが乗り、攻めと逃げのテンポを同時に上げられる。',
    adoptionReason: '【低採用】ダッシュジャンプ管理を要求されるほか、現パッチでは移動系はVitality側のEnduring SpeedやStamina Masteryで確保する流れが主流なため。',
  },
  'swift striker': {
    tags: ['持続DPS'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: '連射型ガンキャリー (Haze / Wraith / Vyper 等)',
    commentary: '1,600枠で発射速度と弾薬系を効率よく伸ばせる中盤への橋渡し火力枠。',
    adoptionReason: '【高採用】パッシブだけで連射速度を大きく盛れ、Burst Fire等との相性も抜群でWeapon 4.8k(1,600+3,200)パーツとして武器T2トップの使用率を誇る。',
  },
  'long range': {
    tags: ['持続DPS', 'ファーム・序盤'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: '遠距離スナイパー・マークスマン (Vindicta / Grey Talon / Paradox 等)',
    commentary: '15m以遠での武器ダメージが大きく伸び、安全圏からタワー・敵後衛を削れる。終盤はSharpshooterへ上位強化可能。',
    adoptionReason: '【標準採用】射程を活かせるマークスマンには必須級だが、近中距離ファイターが多いため全体平均では中堅帯に落ち着いている。',
  },
  'melee charge': {
    tags: ['バースト火力', '機動力・離脱'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: '近接ファイター (Abrams / Billy / Yamato / Calico 等)',
    commentary: 'ヘビーメレーの突進距離を伸ばしつつ、命中時に弾薬即リロード＋火力バフが入り近接コンボの核になる。',
    adoptionReason: '【標準採用】AbramsやBillyなどの近接ビルドではほぼ必須だが、銃・スピリット主軸ヒーローは積まないため全体の採用率は約10%前後に収まる。',
  },
  'titanic magazine': {
    tags: ['持続DPS'],
    buyTiming: '序盤後半〜中盤 (7〜16分)',
    targetRoles: '弾持ちが命の継続火力・前衛ガン枠 (Warden / Ivy / Infernus)',
    commentary: '1,600ソウルで装弾数を大幅拡張しつつ武器ダメと耐性も補えるため、1マガジンで敵やオブジェクトを削り切りやすくなる。',
    adoptionReason: '【高採用】Extended Magazineからの強化先かつ耐性・装弾数の総合効率が非常に高く、売却率もわずか5%で終盤まで持ち切られやすい。',
  },

  // ===== WEAPON T3 (3,200) =====
  'tesla bullets': {
    tags: ['持続DPS', 'ファーム・序盤'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '高レート射撃・手数系キャリー (Wraith / Haze / Ivy / Infernus)',
    commentary: '射撃の連鎖電撃でウェーブ処理・ジャングル周回・集団戦の範囲削りを同時に加速させる。終盤はCapacitorへ強化可能。',
    adoptionReason: '【標準〜高採用】中盤のファーム加速＋Weapon 4.8k到達に優れ、終盤はCapacitorへそのまま進化できるため（進化含め売却率が高め）連射キャリーに定着。',
  },
  'toxic bullets': {
    tags: ['回復阻害', '持続DPS'],
    buyTiming: '中盤〜終盤の対回復メタ (12〜24分)',
    targetRoles: 'M1キャリー / スプリットプッシャー',
    commentary: '武器枠から射撃で出血(最大HP割合ダメ)と回復阻害-55%を継続付与でき、自分のDPSを落とさず敵の吸血ファイターやヒーラーを止められる。',
    adoptionReason: '【標準〜高採用】現パッチはHealbane・Leech・Spirit Lifesteal等の回復ビルドが多いため、銃職から手軽に回復阻害-55%を撒ける本枠の価値が高い。',
  },
  'burst fire': {
    tags: ['持続DPS', '機動力・離脱'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '連射キャリー (Haze / Vyper / Wraith / Warden)',
    commentary: '弾命中で発射速度と移動速度が跳ね上がり、中盤以降の継続DPS・追い性能・カイト性能を一気に引き上げる主力コア。',
    adoptionReason: '【標準〜高採用】発動条件が弾を当てるだけと緩く、Swift Strikerとの2枠でWeapon 4.8kを最速完成できるためM1キャリーの主力コアになっている。',
  },
  sharpshooter: {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '中盤〜終盤 (14〜26分)',
    targetRoles: '遠距離スナイパー / マークスマン',
    commentary: '弾速・射程を保ったまま15m以遠の武器ダメージを大きく伸ばせる遠距離キャリーの完成形。',
    adoptionReason: '【標準採用】15m以遠の距離維持が前提となるため近中距離ヒーローは採用せず、遠距離特化キャラ専用の安定枠となっている。',
  },
  'cultist sacrifice': {
    tags: ['アクティブ', 'ファーム・序盤'],
    buyTiming: '序盤後半〜中盤 (8〜18分)',
    targetRoles: 'スプリットプッシャー / ファーム重視キャリー',
    commentary: '中立クリープを即処刑して+170%ソウルを獲得し、長時間バフ(武器ダメ・HP・射程等)を得られるファーム＆スケール装備。',
    adoptionReason: '【標準採用】アクティブ枠を使うが中盤のソウル差作成に強く、ファーム速度を重視するプッシャーやジャングル兼任キャリーに選ばれる。',
  },
  berserker: {
    tags: ['持続DPS', '対銃・物理防御'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: '前線で殴り合うファイター / ガンブルイザー',
    commentary: '被弾に応じて武器ダメージがスタック上昇するため、フロントラインで撃ち合うほど火力が伸びる。',
    adoptionReason: '【標準採用】被弾しながら撃ち合う近〜中距離ファイター向けで、後衛スナイパーやメイジが積みにくいため全体の採用は中堅帯。',
  },
  'heroic aura': {
    tags: ['アクティブ', '味方支援', '対銃・物理防御'],
    buyTiming: '中盤〜終盤 (12〜22分)',
    targetRoles: '前線支援・プッシャー / チームファイト寄りの銃枠',
    commentary: '周囲の味方に弾耐性や移動・連射バフを配れるチーム向け武器アクティブ（勝率は約54%と高め）。',
    adoptionReason: '【低採用】3,200ソウル＋貴重なアクティブ枠を使うわりに個人の瞬間火力が伸びにくいため野良では敬遠されがちだが、集団戦の勝率は非常に高い穴場装備。',
  },
  'shadow weave': {
    tags: ['アクティブ', '機動力・離脱', 'バースト火力'],
    buyTiming: '中盤〜終盤 (14〜24分)',
    targetRoles: '奇襲アサシン (Haze / Wraith / Vindicta / Mirage)',
    commentary: '発動でステルス状態になり、奇襲解除時に連射・スピリットボーナスを得られる暗殺特化アクティブ。',
    adoptionReason: '【低採用】3,200ソウル＋アクティブ枠を消費し、被弾でステルスが解けるうえ高ランク帯では視界・予知で咎められやすいため。',
  },
  'alchemical fire': {
    tags: ['アクティブ', '持続DPS', '味方支援'],
    buyTiming: '中盤〜終盤 (12〜24分)',
    targetRoles: '範囲CC持ちとの連携・オブジェクト処理役',
    commentary: '着弾地点にエリアを生成し、毎秒増加するスピリットダメと弾耐性低下を付与する投擲アクティブ。',
    adoptionReason: '【低採用】敵がエリアからすぐ抜けられる単体戦では効果が薄く、CC合わせや味方連携前提＋アクティブ枠競合のため使用率が約1%と低い。',
  },
  'blood tribute': {
    tags: ['アクティブ', '持続DPS', '対スキル・状態異常'],
    buyTiming: '中盤〜終盤 (12〜24分)',
    targetRoles: '高吸血・不死身系ガンファイター (Vyper / Infernus / Billy)',
    commentary: 'トグル発動中に自身のHPを削り続ける代わりに、発射速度・デバフ耐性・移動速度を大幅に得るハイリスク装備。',
    adoptionReason: '【低採用】自傷デメリットとトグル管理の難しさから採用率0.7%と極端に低いが、吸血と噛み合う熟練者の勝率は53%超と高い超ピーキー枠。',
  },
  'hollow point': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '高HPを維持しやすい後衛ガンキャリー',
    commentary: 'HPが一定以上の間に高い武器ダメージボーナスを得られる武器T3パッシブ。',
    adoptionReason: '【低採用】HPが削れると効果が切れるリスクがあり、同3,200帯で常時安定するBurst FireやToxic Bullets・Tesla Bulletsに優先度で譲りやすい。',
  },
  'headhunter': {
    tags: ['バースト火力', '回復・吸血'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: 'エイム重視のスナイパー / マークスマン',
    commentary: 'ヘッドショット命中で追加ダメージ・移動速度・HP回復を同時に得られるT3武器枠。',
    adoptionReason: '【標準〜低採用】Headshot Boosterの上位だが3,200帯は対回復のToxicやファームのTesla、連射のBurst Fireとの競合が激しく、精度自慢専用。',
  },
  'weighted shots': {
    tags: ['バースト火力', 'CC・妨害'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: '単発火力を重視するスナイパー・ファイター',
    commentary: '弾の重み・威力とスロウ性能を底上げするSlowing Bullets系のT3強化。',
    adoptionReason: '【標準〜低採用】現パッチは高連射×スピリット併用メタが強く、純粋な弾速・重量強化よりも連射・範囲枠へ投資が流れやすいため。',
  },
  'express shot': {
    tags: ['バースト火力'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: '単発・スキル併用バースト射撃ヒーロー',
    commentary: '長めのインターバル後に強力かつ高速な追撃ショットを放つT3武器装備。',
    adoptionReason: '【標準〜低採用】バースト寄りだが持続DPSやオブジェクト破壊ではBurst Fire等に劣るため、特定ヒーロー向けの選択枠に留まっている。',
  },
  'escalating resilience': {
    tags: ['対銃・物理防御', '持続DPS'],
    buyTiming: '中盤 (12〜22分)',
    targetRoles: '撃ち合いが長い継続射撃ファイター',
    commentary: '銃弾を敵ヒーローに当てるたびに弾耐性がスタック増加する武器T3防御枠。',
    adoptionReason: '【低採用】弾耐性を積むなら防具側はVitality枠のBattle VestやMetal Skin/Plated Armorに任せ、武器枠は純粋な火力に割くプレイヤーが多いため。',
  },
  'ballistic enchantment': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '中盤 (12〜22分)',
    targetRoles: '高回転スキル持ちのガン枠',
    commentary: '射程や弾道の使い勝手を上げつつスキル・武器を橋渡しする武器T3。',
    adoptionReason: '【低採用】効果の対象が一部ヒーローに限られ、汎用のToxic BulletsやBurst Fireと比べると優先度が下がりやすい。',
  },
  'spirit rend': {
    tags: ['バースト火力', '持続DPS'],
    buyTiming: '中盤 (12〜22分)',
    targetRoles: '銃とスピリット両方を使うハイブリッドキャリー',
    commentary: 'Spirit Shredderの上位として射撃で敵のスピリット耐性を削り続ける武器T3。',
    adoptionReason: '【標準〜低採用】味方や自分のスピリット火力を伸ばせるが、下位のSpirit Shredder止まりで済ませるか紫側のMystic Vulnerabilityで代用されやすい。',
  },

  // ===== WEAPON T4 (6,400) =====
  'glass cannon': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '終盤フィニッシュ (20分〜)',
    targetRoles: '純M1キャリー全般',
    commentary: '最大HPは少し下がるが、破格の基礎武器ダメ倍率＋キル毎スタックにより終盤の単体・集団戦DPSを極限まで引き上げる最終火力枠。',
    adoptionReason: '【低採用】「最大HP低下＋デスでスタック減少」のリスクがスピリットバースト環境で重く、生存力の高いRicochet・Spiritual Overflow・Frenzyへ分散しているため（勝率は56%超）。',
  },
  ricochet: {
    tags: ['持続DPS', 'ファーム・序盤'],
    buyTiming: '中盤後半〜終盤 (18分〜)',
    targetRoles: '単体通常攻撃メインのキャリー (Haze / Infernus / Mirage / Wraith)',
    commentary: '銃弾が周囲の敵へ跳弾し、集団戦での総ダメージ・オンヒット拡散・ウェーブ処理能力を別次元へ引き上げる。',
    adoptionReason: '【標準〜高採用】6,400の武器T4としては最多級の使用率。オンヒット効果（Toxic/Silencer/Siphon等）を集団戦で複数体へ同時拡散できる点が圧倒的に強い。',
  },
  'lucky shot': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '高連射ガンキャリー',
    commentary: '確率で追加大ダメージ＆移動スロウが発生し、乗算スケーリングで終盤タンクすら削り切るM1キャリーの定番最終装備。',
    adoptionReason: '【低採用】性能自体は勝率58%と最強格だが、6,400ソウルかつ中盤のRicochetや防御T4を優先するうちに試合が終わるケースが多いため採用率は約4.5%。',
  },
  'crippling headshot': {
    tags: ['回復阻害', '持続DPS'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'エイム重視キャリー / スナイパー / 高連射キャリー',
    commentary: 'ヘッドショットで敵の弾耐性・スピリット耐性と回復を同時に大きく削り、味方全体のフォーカス火力を底上げする。',
    adoptionReason: '【低採用】Weakening Headshotから繋ぐ6,400枠で勝率は55%超と強力だが、HS依存のためエイム難度が高く他T4ほど汎用採用されない。',
  },
  silencer: {
    tags: ['CC・妨害', '対スキル・状態異常', '持続DPS'],
    buyTiming: '終盤の対スキル構成メタ (20分〜)',
    targetRoles: 'M1キャリー / スプリットプッシャー',
    commentary: '武器攻撃の蓄積で対象をサイレンス状態にし、スキルで逃げる・バーストを撃つ敵エースを銃撃だけで封殺できる。',
    adoptionReason: '【標準採用】現パッチのスピリット環境に対して「銃を撃つだけで敵を沈黙させる」価値が極めて高く、勝率58%超で武器T4の主力対策枠になっている。',
  },
  capacitor: {
    tags: ['アクティブ', 'CC・妨害', '対銃・物理防御'],
    buyTiming: '終盤メタ (20分〜)',
    targetRoles: 'M1キャリー / 対バフ枠',
    commentary: '敵の強化バフやシールドを剥がして高スロウを叩き込めるため、相手キャリーや高機動ダイバーとの1v1・キャッチで圧倒的に強い。',
    adoptionReason: '【標準採用】Tesla Bulletsからの直接進化ルートがあるため購入しやすく、バリアやバフを剥がす終盤の決戦兵器として安定して採用されている。',
  },
  frenzy: {
    tags: ['持続DPS', '回復・吸血'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '近〜中距離で撃ち合うファイター・キャリー',
    commentary: 'HP低下時に連射・移動・スピリット耐性が急上昇し、ギリギリの殴り合いで逆転勝利を生み出す。',
    adoptionReason: '【低採用（高勝率穴場）】HPが削れた殴り合い前提のため近接ファイター以外に選ばれにくく採用率は約2%だが、全武器枠トップクラスの勝率58%を誇る。',
  },
  'armor piercer': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '終盤の対タンク・防具メタ (22分〜)',
    targetRoles: '純M1キャリー',
    commentary: '強化弾が敵を貫通し弾耐性と回避を無視するため、Plated Armorや高弾耐性タンクを正面から撃ち抜ける。',
    adoptionReason: '【低採用（高勝率穴場）】敵が弾耐性やMetal Skinを固めて初めて刺さるメタ枠かつ6,400ソウルと高額なため採用率は1.8%と低いが、刺さった試合の勝率は56%超。',
  },
  'spiritual overflow': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '連射＋スキル連携ヒーロー (Infernus / Wraith / Ivy / Seven)',
    commentary: '射撃の蓄積で発射速度・CD短縮・スピリットパワーを一気に引き上げる現パッチ屈指のハイブリッド武器T4。',
    adoptionReason: '【標準〜高採用】現パッチのスピリット併用環境と最高に噛み合い、Weapon枠からスピリットとCD短縮まで伸ばせるため勝率56%超・採用10%超の人気枠。',
  },
  spellslinger: {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'スキルと銃を連続で回すキャリー',
    commentary: '戦闘中にスキルやアイテムを使うたび発射速度とリロード速度がスタック上昇するT4武器装備。',
    adoptionReason: '【低採用】スキル連打できるハイブリッド型でないと最大スタック維持が難しく、より分かりやすく強いRicochetやSpiritual Overflowに票が割れやすい。',
  },

  // ===== VITALITY T1 (800) =====
  'extra health': {
    tags: ['ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: '全ヒーロー (特にHPが低い後衛)',
    commentary: '800ソウルで最大HP+210を伸ばし、序盤レーンのオールイン即死を防ぐ最も無難な耐久枠。上位のFortitudeやColossusへ繋がる。',
    adoptionReason: '【高採用】どんな対面でも即死ラインを押し下げられ、Fortitude等の必須級T3へ進化・入替しやすい（8割以上が入替・強化）ため不動の定番。',
  },
  'healing rite': {
    tags: ['アクティブ', '回復・吸血', 'ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: 'ハラスがきついレーン・ローム頻度が高いロール',
    commentary: '被弾していない状態で使うと高速回復＋移動加速が得られ、拠点に戻らずレーンに居座ってソウル差を作れる。',
    adoptionReason: '【低〜標準採用】かつての定番だったが、現パッチではアクティブ枠を消費せず常時回復するExtra RegenやRestorative Shot・Gritの方が快適で人気を集めている。',
  },
  'extra regen': {
    tags: ['回復・吸血', 'ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: '全ヒーロー（レーン維持重視）',
    commentary: '常時HPリジェネを大きく伸ばし、アクティブ操作なしでレーンの削り合いを安定させる800帯の快適装備。',
    adoptionReason: '【高採用】Healing Riteと違い戦闘で中断されずアクティブ枠も使わないため、現パッチの序盤サステインはExtra Regen（採用20%超）が主流になっている。',
  },
  grit: {
    tags: ['アクティブ', '回復・吸血', 'ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: '前衛 / レーンで殴り合うヒーロー全般',
    commentary: '800ソウルで序盤の耐久と瞬間的な粘り強さを支える現パッチのT1バイタリティ主力。',
    adoptionReason: '【高採用】現パッチの800帯で極めて効率が良く、約17%の試合で序盤購入され（94%が中終盤で上位枠へ入替）レーン勝率に貢献している。',
  },
  'melee lifesteal': {
    tags: ['回復・吸血', 'ファーム・序盤'],
    buyTiming: '序盤 (0〜10分)',
    targetRoles: '近接ファイター (Abrams / Billy / Calico / Yamato)',
    commentary: '近接攻撃命中時にHPを大きく回復でき、Lifestrikeへの進化元にもなる序盤の殴り合いコア。',
    adoptionReason: '【高採用】近接やミニオンへのメレーで回復できLifestrikeへ直結するため、前衛・近接寄りのヒーローがこぞって積む人気枠。',
  },
  rebuttal: {
    tags: ['対銃・物理防御', '回復・吸血'],
    buyTiming: '序盤 (0〜10分)',
    targetRoles: '近接キャラ対面・パリィを狙えるプレイヤー',
    commentary: 'パリィ成功時にダメージ反射＋HP回復＋火力上昇を得る対メレーのカウンター装備。',
    adoptionReason: '【低採用】「敵の近接攻撃をパリィ成功した時のみ発動」という相手依存かつ高度な読み合い前提のため、Abrams等の対面に限定され採用率は約3%。',
  },
  'sprint boots': {
    tags: ['機動力・離脱', 'ファーム・序盤'],
    buyTiming: '序盤 (0〜10分)',
    targetRoles: 'ローム役 / 移動が遅いヒーロー',
    commentary: 'スプリント速度と非戦闘リジェネでマップ移動・合流・レーン復帰が速くなり、上位のEnduring Speedへ繋がる。',
    adoptionReason: '【高採用】全ロールが恩恵を受ける移動速度アップ＋Enduring Speed直結パーツであり、現パッチでもVitality T1トップクラス（約26%）の採用率。',
  },
  'extra stamina': {
    tags: ['機動力・離脱', 'ファーム・序盤'],
    buyTiming: '序盤 (0〜10分)',
    targetRoles: '全ヒーロー (特に機動回避が命の後衛・アサシン)',
    commentary: 'スタミナ+1と回復速度アップでスキル回避・追撃・逃げの選択肢が一気に増える。上位のStamina Masteryへ派生。',
    adoptionReason: '【高採用】現パッチで「Stamina Mastery (T3)」が非常に強力なため、その進化元＆序盤の生存・機動補強として約25%と極めて高い採用率を維持。',
  },

  // ===== VITALITY T2 (1,600) =====
  healbane: {
    tags: ['回復阻害', '回復・吸血'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: 'スキル当てやすい全ロール (特にスピリット・前衛・支援)',
    commentary: '1,600ソウルでスキル命中に回復阻害を付け、キル/アシスト時の自己回復まで得られる対サステイン最強コスパ装備。',
    adoptionReason: '【高採用】現パッチのVitality T2採用率No.1（約26%）。パッシブだけで回復阻害とキル回復を両立でき、売却率も12%と低く中終盤まで腐らない。',
  },
  'spirit lifesteal': {
    tags: ['回復・吸血'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: 'スピリット主体ヒーロー / 範囲スキル職',
    commentary: 'スキルダメージに応じてHPが回復し、中盤の継戦能力とソロ性能を大きく伸ばす（Leech/Infuser等の素材）。',
    adoptionReason: '【高採用】現パッチのスピリット偏重メタでスキル吸血の価値が極めて高く、勝率52%超・採用26%の超定番サステイン枠になっている。',
  },
  "enchanter's emblem": {
    tags: ['対スキル・状態異常', 'バースト火力'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: 'スピリット併用ヒーロー / スキルファイター',
    commentary: 'HP・スピリット耐性・条件付きスピリットパワー＆CD短縮を1,600ソウルで盛れる現パッチ屈指の優良防具。',
    adoptionReason: '【高採用】バイタリティ枠を買いながらスピリット火力とCD短縮・魔法耐性まで得られ、スピリット環境への回答と火力増を兼ねるため約18%と大人気。',
  },
  'trophy collector': {
    tags: ['ファーム・序盤', '機動力・離脱'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: 'ローム・アシストを稼ぎやすいサポート / イニシエーター',
    commentary: 'キル・アシスト参加でスタックが増え、移動速度・ソウル収入・HP・射程が伸びていくスノーボール型T2。',
    adoptionReason: '【高採用】現パッチの集団戦・小規模戦が起きやすいペースと噛み合い、支援系やローム役がソウルを伸ばす定番として約15%採用されている。',
  },
  'reactive barrier': {
    tags: ['対スキル・状態異常', '対銃・物理防御'],
    buyTiming: '序盤〜中盤 (5〜14分)',
    targetRoles: 'CCを受けやすい前衛・中盤の脆いキャリー',
    commentary: 'スタンや移動不能を受けると自動で大バリアが張られ、BebopフックやAbrams突進からのワンコンボ即死を防ぐ。',
    adoptionReason: '【標準採用】CC持ちが敵にいる試合では序中盤の即死防止として鉄板だが、CCが少ない相手には別の耐久枠が選ばれるため約10%の中堅採用。',
  },
  'enduring speed': {
    tags: ['機動力・離脱'],
    buyTiming: '序盤後半〜中盤 (7〜16分)',
    targetRoles: '全ヒーロー (特に移動スロウに弱い前衛・ベタ足後衛)',
    commentary: '移動速度とスロウ耐性により、追撃でも撤退でも位置取りを保ちやすく多くのビルドで中盤の軸になる。',
    adoptionReason: '【高採用】Sprint Bootsからの定番進化先。スロウ耐性が集団戦の生存に直結するため23%超の選手に採用されている。',
  },
  'return fire': {
    tags: ['アクティブ', '対銃・物理防御'],
    buyTiming: '中盤の対M1キャリーメタ (10〜18分)',
    targetRoles: 'フロントライナー / タンク',
    commentary: '1,600枠ながら発動中は受けた弾ダメージを反射するため、敵ガンキャリーのフォーカスを止められる。',
    adoptionReason: '【低採用】現パッチがスピリット火力寄りなうえ、貴重なアクティブ枠を使うわりに反射だけで耐久ステータスが薄いため採用率0.8%と低迷。',
  },
  'bullet lifesteal': {
    tags: ['回復・吸血'],
    buyTiming: '中盤 (8〜18分)',
    targetRoles: 'M1キャリー / 武器ファイター',
    commentary: '射撃のたびにHPを回復でき、中立ジャングル狩りや長引く撃ち合いでの継戦能力を安定させる。',
    adoptionReason: '【標準採用】M1キャリーのジャングル維持には定番だが、スピリット主体のヒーローはSpirit Lifestealを選ぶため約12%に収まる。',
  },
  'restorative locket': {
    tags: ['アクティブ', '回復・吸血'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: 'サポート / スキル回転が激しいレーン戦',
    commentary: '敵がスキルを使うたびスタックが溜まり、発動で自分または味方を瞬間回復できるアクティブ防具。',
    adoptionReason: '【低採用】パッチ調整でスピリット耐性が8%へ引き下げられたほか、アクティブ枠を使うためパッシブで使いやすいHealbaneやHealing Boosterへ流れている。',
  },
  'guardian ward': {
    tags: ['アクティブ', '味方支援'],
    buyTiming: '序盤後半〜中盤 (6〜15分)',
    targetRoles: 'サポート / 前衛を助ける後衛',
    commentary: '味方または自分に弾＆スピリットバリアと移動加速を付与できる支援アクティブ（Divine Barrierへ進化）。',
    adoptionReason: '【低〜標準採用】味方カバー能力は高いがアクティブ枠を消費するため、純サポート以外の野良プレイヤーは自己完結するHealbane等を優先しがち。',
  },
  'weapon shielding': {
    tags: ['対銃・物理防御'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: '対M1キャリーの後衛・中距離枠',
    commentary: '短時間に一定以上の武器ダメージを受けると自動バリアが発動する対銃T2パッシブ。',
    adoptionReason: '【低〜標準採用】同価格帯のBattle Vestが弾耐性＋発射速度＋HPで汎用的に強すぎるため、物理バリア限定のこちらは影に隠れがち。',
  },
  'debuff reducer': {
    tags: ['対スキル・状態異常'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: 'CCや継続ダメが痛い対面の全ヒーロー',
    commentary: '1,600ソウルで状態異常耐性を確保しつつHPも伸ばせる堅実な防御枠。敵のスタン・サイレンス・出血時間を大きく短縮できる。',
    adoptionReason: '【標準採用】Dispel Magic等の素材にもなりCC対策として堅実だが、1,600枠は即効性のあるHealbaneやBattle Vestが先に買われやすい。',
  },
  'battle vest': {
    tags: ['対銃・物理防御', '持続DPS'],
    buyTiming: '序盤〜中盤 (6〜15分)',
    targetRoles: '前衛ガンファイター / 撃ち合い重視キャリー (Warden / Billy / Mirage)',
    commentary: '1,600ソウルで弾耐性と発射速度・HPを同時に確保でき、対銃レーンや中盤の殴り合いで非常にコスパが高い。',
    adoptionReason: '【高採用】「防御枠なのに発射速度・武器性能が上がる」攻防一体のコスパが極めて高く、ガンキャリー〜ファイターまで約20%の試合で採用されている。',
  },

  // ===== VITALITY T3 (3,200) =====
  'spirit resilience': {
    tags: ['対スキル・状態異常'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '全ヒーロー（特に前衛・被弾しやすいキャリー）',
    commentary: '3,200ソウルで大幅なスピリット耐性を獲得し、メイジの範囲バーストや継続スキルダメージを耐え抜く防御定番。',
    adoptionReason: '【高採用】現パッチは上位アイテム・スキル共にスピリット火力が非常に高く、魔法耐性を安く大量確保できる本枠が約23%と突出して採用されている。',
  },
  'bullet resilience': {
    tags: ['対銃・物理防御'],
    buyTiming: '中盤の対銃メタ (12〜22分)',
    targetRoles: '前衛 / 敵に育ったガンキャリーがいる試合',
    commentary: '3,200ソウルで大幅な弾耐性を得る物理防具だが、現パッチでは条件次第の選択枠。',
    adoptionReason: '【低採用】Spirit Resilience(23%)と対照的に採用率は4.7%・勝率47%と低め。現パッチがスキル火力寄りで、対銃枠もBattle VestやJuggernautに分散しているため。',
  },
  'stamina mastery': {
    tags: ['機動力・離脱'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '全ヒーロー（特に前衛・遊撃・ベタ足後衛）',
    commentary: 'Extra Staminaからの進化で追加スタミナとエアジャンプ/ダッシュ機動を大幅に高め、逃げも追いも自在になる。',
    adoptionReason: '【高採用】Extra Staminaの自然な終着点として生存力・マップ移動・立体機動が激変するため、約17%の高採用を誇る。',
  },
  lifestrike: {
    tags: ['回復・吸血', 'CC・妨害'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '近接ファイター (Abrams / Billy / Calico / Yamato)',
    commentary: 'ヘビーメレー命中時に大回復＋スロウを発生させ、近接戦の主導権を握るT3防具。',
    adoptionReason: '【標準採用】Melee Lifestealからの直接強化でフロントライナーには鉄板だが、遠距離ヒーローは積まないため全体では約11%。',
  },
  'metal skin': {
    tags: ['アクティブ', '対銃・物理防御'],
    buyTiming: '中盤〜終盤の対銃メタ (14〜25分)',
    targetRoles: '前衛 / スピリット職 / 狙われやすい後衛',
    commentary: '発動中の弾丸ダメージを完全無効化する対ガンキャリー特化アクティブ。Hazeウルトや敵の集中砲火をやり過ごせる。',
    adoptionReason: '【低採用】使用率2.7%・勝率40%前後と極端に低いのは、「敵のM1キャリーが既に大暴れして負けている劣勢試合」で緊急購入される比率が高いため＋アクティブ枠競合。',
  },
  'dispel magic': {
    tags: ['アクティブ', '対スキル・状態異常', '機動力・離脱'],
    buyTiming: '中盤後半〜終盤 (14〜26分)',
    targetRoles: '全ヒーロー (最優先級の自衛枠)',
    commentary: '発動で阻害・スロウ・サイレンス等のデバフを即時解除しつつ移動速度と回復を得られる万能自衛枠。Vitality 4.8k達成の締めとして採用率が非常に高い。',
    adoptionReason: '【標準〜高採用】旧Debuff Remover相当の即時解除枠。アクティブだがCC・阻害だらけの現環境では代替が効かず、Vitality T3で高い採用率を保つ。',
  },
  'fury trance': {
    tags: ['アクティブ', '持続DPS', '回復・吸血'],
    buyTiming: '中盤コア (12〜22分)',
    targetRoles: '連射型ファイター・キャリー (Warden / Haze / Vyper)',
    commentary: '発動中は発射速度と吸血が急上昇し（スキルは一時封印）、1v1やオブジェクト削りの瞬間DPSを爆発させる。',
    adoptionReason: '【低採用】「発動中アビリティ使用不可・サイレンス相当の制約」がスキル依存の強い現環境と致命的に噛み合いにくく、使用率0.8%と最下位帯。',
  },
  'debuff remover': {
    tags: ['アクティブ', '対スキル・状態異常', '機動力・離脱'],
    buyTiming: '中盤後半〜終盤 (14〜26分)',
    targetRoles: '全ヒーロー (最優先級の自衛枠)',
    commentary: '常時状態異常耐性に加え、発動でデバフを即時解除＋回復＆加速でき、終盤の生存率を劇的に高める。',
    adoptionReason: '【標準〜高採用】現在のショップ環境ではDispel Magic等へ整理されているが、解除性能自体は環境必須級。',
  },
  fortitude: {
    tags: ['回復・吸血', '機動力・離脱'],
    buyTiming: '中盤コア (12〜22分)',
    targetRoles: 'マップを走り回るプッシャー・ファイター・キャリー',
    commentary: '非戦闘中の高速割合回復とHPボーナス・移動速度により、リコール不要で押し引きを無限に繰り返せる。',
    adoptionReason: '【高採用】Extra Healthから進化でき、パッシブだけでHP・回復・移動速度を補えるため中盤のローテーションと前線維持の定番（約17%）になっている。',
  },
  'warp stone': {
    tags: ['アクティブ', '機動力・離脱', '対銃・物理防御'],
    buyTiming: '中盤〜終盤 (14〜25分)',
    targetRoles: 'キャリー / 起点役 / ベタ足ヒーロー全般',
    commentary: '11m瞬間ブリンク＋弾耐性+30%を併せ持ち、危険なウルト圏内からの離脱にも仕掛けにも使える万能枠。',
    adoptionReason: '【標準採用】アクティブ枠の中で最も汎用的なブリンク離脱兼エンゲージ装備であり、Vitality 4.8kの締めとしても人気が高い。',
  },
  'rescue beam': {
    tags: ['アクティブ', '味方支援', '回復・吸血'],
    buyTiming: '中盤〜終盤 (12〜24分)',
    targetRoles: 'サポート / 支援型前衛 (Dynamo / Kelvin / Paige / Ivy 等)',
    commentary: '遠距離の味方を割合回復しつつ自分側へ引き寄せて救出でき、集団戦の逆転を演出する最強サポート装備。',
    adoptionReason: '【低採用】効果自体は一級品だがサポートロール専用のうえ味方位置を把握して引っ張る操作難度が高く、野良ソロ帯では全体採用率約2%に留まる。',
  },
  'healing nova': {
    tags: ['アクティブ', '味方支援', '回復・吸血'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: 'サポート / 集団戦に張り付く前衛',
    commentary: '自分と周囲の味方をまとめて回復する範囲ヒールアクティブ。',
    adoptionReason: '【低採用】同じ3,200・Healing Rite派生でも危機救出できるRescue Beamや自己完結するFortitudeに優先度を奪われ、採用率1.6%と伸び悩んでいる。',
  },
  counterspell: {
    tags: ['アクティブ', '対スキル・状態異常'],
    buyTiming: '中盤〜終盤 (14〜24分)',
    targetRoles: '読み合いに強い前衛・アサシン・中距離枠',
    commentary: 'パリィで敵の大技やアイテム効果を無効化してHPとバフを獲得でき、Lash・Dynamo・Bebop等の明確な対策になる。',
    adoptionReason: '【標準採用】大技をパリィで防ぐリターンが非常に大きく、特定の強ウルト対策として中堅帯の採用を保っている。',
  },
  'majestic leap': {
    tags: ['アクティブ', '機動力・離脱'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: '高所ダイブしたいイニシエーター (Lash / Dynamo / Mo & Krill 等)',
    commentary: '空高く跳躍して一気に集団戦へエンゲージしたり、マップ縦断ローテーションを高速化できる。',
    adoptionReason: '【低採用】被弾後5秒間は発動不可という制約により離脱用として使いにくく、主にLashやMo & Krillなど一部エンゲージ役の専用装備（約1.7%）となっている。',
  },
  'veil walker': {
    tags: ['機動力・離脱', '回復・吸血'],
    buyTiming: '中盤 (10〜20分)',
    targetRoles: 'ベール経由の奇襲ローム役 / スナイパー',
    commentary: 'コズミックベールを通過するとステルス・移動速度・HP回復が得られる奇襲向けパッシブ。',
    adoptionReason: '【低採用】マップ上のベール位置に効果が依存するうえ、安定した移動速度を得られるEnduring SpeedやWarp Stoneと比べると優先されにくい（約2%）。',
  },

  // ===== VITALITY T4 (6,400) =====
  unstoppable: {
    tags: ['アクティブ', '対スキル・状態異常'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'チャネリング系・前線ファイター・主力キャリー',
    commentary: '発動中はスタン・サイレンス・スロウ等すべてのCCを完全無効化し、DynamoやLashの妨害を無視してウルト・火力を完遂できる。',
    adoptionReason: '【標準採用】6,400ソウル＋アクティブ枠で終盤まで到達したキャリーやチャネリングウルト持ちが買う決戦防御枠（勝率約55%）。',
  },
  spellbreaker: {
    tags: ['対スキル・状態異常'],
    buyTiming: '終盤の対バーストメタ (20分〜)',
    targetRoles: '対スキル即死を防ぎたい全ヒーロー',
    commentary: '高いスピリット耐性・状態異常耐性に加え、大ダメージのスキル一撃を大幅カットするため、終盤スピリットバースト対策の切り札になる。',
    adoptionReason: '【標準採用】スピリット耐性とワンパン防止をパッシブで自動発動できるため、現パッチのバーストメイジ対策として安定した採用率と54%前後の勝率を持つ。',
  },
  'plated armor': {
    tags: ['対銃・物理防御'],
    buyTiming: '終盤の対M1キャリーメタ (20分〜)',
    targetRoles: 'フロントライナー / 対銃耐久が欲しいキャリー',
    commentary: '通常射撃ダメージと弾の追加効果(Proc)を確率で無効化・大幅軽減する対武器ビルド最終防具。',
    adoptionReason: '【標準採用】対Haze・Infernus等のオンヒットM1キャリー対策として唯一無二だが、敵に純銃エースが育った試合向けのメタ防具（約5%）。',
  },
  inhibitor: {
    tags: ['回復阻害', '対銃・物理防御', '持続DPS'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'フロントライナー / 継続射撃できるキャリー',
    commentary: '弾命中で敵の回復-40%と与ダメ-30%を同時に押し付け、相手のエースを耐久ごと無力化する攻防両立の最終枠。',
    adoptionReason: '【低採用（高勝率穴場）】性能は勝率55.5%と非常に強力だが、6,400の高額防御枠でToxic BulletsやHealbaneと回復阻害枠を食い合うため採用は約2.8%に抑えられている。',
  },
  colossus: {
    tags: ['アクティブ', '対銃・物理防御', '対スキル・状態異常'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '最前線タンク (Abrams / Mo & Krill / Victor / Warden)',
    commentary: '割合HP増に加え、発動7秒間は弾＆スピリット両耐性＋周囲スロウで集団戦の最前線を不動のものにする。',
    adoptionReason: '【低採用（高勝率穴場）】フロントライン専用かつ6,400ソウルでアクティブ操作が必要なため全体採用は2.4%だが、タンクが買い切れた試合の勝率は57%超と凄まじい。',
  },
  'phantom strike': {
    tags: ['アクティブ', '機動力・離脱', 'CC・妨害'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '前衛ダイバー / 近接アサシン',
    commentary: '敵の頭上へ瞬時にテレポートし、武装解除とスロウを付与して高機動ターゲットや飛行キャラを強制的に叩き落とす。',
    adoptionReason: '【低採用（高勝率穴場）】6,400の飛び込み専用アクティブのため近接・キャッチ役以外には買われず採用2.3%だが、飛行系や後衛キャリーを叩き落とした試合の勝率は56.6%。',
  },
  leech: {
    tags: ['回復・吸血', '持続DPS'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '銃・スキル両方で継続火力が出るハイブリッド・ファイター',
    commentary: '弾丸・スピリット両方に高い吸血効果と基礎火力アップが付き、終盤の殴り合いで驚異的な不死身さを発揮する。',
    adoptionReason: '【標準採用】高い吸血と火力バフを両立する終盤の完成枠で、Spirit Lifesteal等からの移行先としてファイター・キャリーに広く信頼されている。',
  },
  juggernaut: {
    tags: ['対銃・物理防御', '機動力・離脱'],
    buyTiming: '終盤メタ (20分〜)',
    targetRoles: '前線タンク / 張り付きファイター',
    commentary: '高い移動速度とスロウ耐性に加え、周囲の敵の連射速度を大きく落とすためM1キャリーに対して非常に強力。',
    adoptionReason: '【標準採用】Enduring Speed等から繋ぎやすく、アクティブ不要のパッシブで敵連射減速と機動力を持てるため勝率55%・約9%と安定人気。',
  },
  'siphon bullets': {
    tags: ['回復・吸血', '持続DPS'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '手数系ガンファイター / タンクキラー',
    commentary: '射撃で敵の最大HPを吸収し、自分の耐久を伸ばしながら相手を削るT4防具。',
    adoptionReason: '【標準採用】パッシブで完結する継戦能力と勝率57.7%の高さから、6,400帯を買えるキャリー・ファイター間で高く評価されている。',
  },
  witchmail: {
    tags: ['対スキル・状態異常', 'バースト火力'],
    buyTiming: '終盤メタ (20分〜)',
    targetRoles: 'フロントライナー / スキルを撃ち合う近接枠',
    commentary: 'スピリット被弾に応じたリターンと高い魔法耐久を持つT4バイタリティ防具。',
    adoptionReason: '【標準採用】スピリット火力が飛び交う現パッチで前衛が耐えつつ火力を返せる点が噛み合い、勝率56%超・約5.6%の採用を獲得している。',
  },
  'cheat death': {
    tags: ['対スキル・状態異常', '対銃・物理防御'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '狙われやすいキャリー / 強引に仕掛けるイニシエーター',
    commentary: '致命ダメージを受けた際に即死を耐えて一時的に踏みとどまるT4パッシブ。',
    adoptionReason: '【低採用（高勝率穴場）】発動CDが長いため純粋な数値勝負ではLeechやSpellbreakerに枠を譲りやすいが、勝率55.8%と保険としての信頼度は高い。',
  },
  "diviner's kevlar": {
    tags: ['対スキル・状態異常', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'チャネリング・突撃ウルト持ち (Seven / Dynamo / Haze / Lash)',
    commentary: 'アルティメット発動時に巨大な弾＆スピリットバリアと一時的なスピリットパワーを得る。',
    adoptionReason: '【低採用（高勝率穴場）】ウルト発動時限定かつ同価格帯にUnstoppableやBoundless Spiritがあるため採用3.2%に留まるが、噛み合うヒーローの勝率は57%超。',
  },
  'divine barrier': {
    tags: ['アクティブ', '味方支援', '対スキル・状態異常'],
    buyTiming: '終盤支援 (20分〜)',
    targetRoles: 'サポート / 味方を守るイニシエーター',
    commentary: 'スタン以外のデバフを全解除しつつ、バリアと移動速度を付与できるGuardian Wardの最上位。',
    adoptionReason: '【低採用】味方救出向けの6,400支援枠のためキャリーは買わず、そもそも試合が3.2kのDispel Magicで足りることも多いため採用率約2.6%。',
  },
  'healing tempo': {
    tags: ['回復・吸血', '持続DPS'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '持続回復・支援と火力を両立するファイター・サポート',
    commentary: '回復効果とテンポ（連射・機動力）を結びつけるHealing Booster系のT4パッシブ。',
    adoptionReason: '【低採用】Healing BoosterやSpirit Lifestealの強化先として勝率54.4%と優秀だが、6,400の優先順位でLeechやSpellbreakerに次ぐ立ち位置のため約4.7%。',
  },
  infuser: {
    tags: ['アクティブ', '回復・吸血', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'スキルファイター / サステインメイジ',
    commentary: '発動でスピリットパワーとスピリット吸血を一気に跳ね上げるT4アクティブ。',
    adoptionReason: '【低採用（高勝率穴場）】アクティブ操作と6,400コストからパッシブのLeechの方が選ばれやすいが、瞬間バースト回復に噛み合う場合の勝率は56%超。',
  },

  // ===== SPIRIT T1 (800) =====
  'extra spirit': {
    tags: ['ファーム・序盤', 'バースト火力'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: 'スピリットニューカー / スピリットキャリー / サポート全般',
    commentary: '800ソウルでスピリットパワー+10を手軽に確保し、序盤のスキルダメージ・回復量・ウェーブ処理力を底上げする基本枠。上位のImproved Spirit等へ進化する。',
    adoptionReason: '【高採用】全アイテム採用率1位（約48%）。現パッチではM1キャリーですら800〜4,800のスピリット投資が強く、Improved→Boundlessへ腐らず伸びるため圧倒的人気。',
  },
  'extra charge': {
    tags: ['ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: 'チャージ制スキルを持つヒーロー (Grey Talon / Kelvin / Holliday / McGinnis)',
    commentary: 'スキルのチャージ上限を増やし、序盤のハラス回転・バースト・回復頻度を一段階引き上げる。',
    adoptionReason: '【高採用】Rapid Rechargeの直接素材であり、チャージ系スキル持ちの初手枠として全アイテム上位（約33%）に定着している。',
  },
  'mystic burst': {
    tags: ['バースト火力', 'ファーム・序盤'],
    buyTiming: '序盤 (0〜10分)',
    targetRoles: '高単発スキル持ち (Lash / Pocket / Bebop / Grey Talon)',
    commentary: '一定以上のスキルダメージに確定追加ダメージが乗り、序盤のキルラインを一気に引き上げる（上位のTankbusterへ進化）。',
    adoptionReason: '【高採用】現パッチの主力T3「Tankbuster」の直系素材であり、序盤のハラス火力増にも最強コスパなため約35%とトップ級の使用率。',
  },
  'mystic expansion': {
    tags: ['ファーム・序盤', '味方支援'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: '範囲スキル・CC・支援スキル持ち全般',
    commentary: 'スキルの効果範囲・射程を広げる800帯の定番枠。Greater Expansionへの進化元。',
    adoptionReason: '【高採用】全アイテム4位級（約37%）。当てやすさと集団戦巻き込み範囲に直結し、Greater Expansionへそのまま伸びるため極めて採用率が高い。',
  },
  'spirit strike': {
    tags: ['バースト火力', 'ファーム・序盤'],
    buyTiming: '序盤 (0〜10分)',
    targetRoles: '近接とスキルを絡めるファイター (Abrams / Yamato / Billy / Calico)',
    commentary: '近接攻撃にスピリット耐性低下と追加ダメージを乗せ、Spirit Snatchへ進化するT1枠。',
    adoptionReason: '【高採用】前衛の近接トレードを一気に有利にし、上位のSpirit Snatchも強力（約14.7%）なため近〜中距離ファイターに広く採用されている。',
  },
  'mystic regeneration': {
    tags: ['回復・吸血', 'ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: '継続スピリットダメージでレーンを削るメイジ',
    commentary: 'スキルを当てるとHPリジェネスタックを得るT1スピリットサステイン。',
    adoptionReason: '【標準採用】悪くない維持性能だが800帯の紫はExtra Spirit・Mystic Burst・Mystic Expansion・Extra Chargeの優先度が圧倒的に高く約8.8%に収まる。',
  },
  'golden goose egg': {
    tags: ['アクティブ', 'ファーム・序盤'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: 'デスせずに安全ファームできるサポート・後衛',
    commentary: '生存している間、時間経過でソウルを生み出すユニークな経済系T1アクティブ。',
    adoptionReason: '【低採用】「死なずに持ち続ける」前提のため序盤の戦闘力が落ちやすく、800ソウルは即効性のあるExtra SpiritやMystic Burstに回すプレイヤーが多数（約2.3%）。',
  },
  'rusted barrel': {
    tags: ['アクティブ', '対銃・物理防御'],
    buyTiming: '初手〜序盤 (0〜8分)',
    targetRoles: '対銃レーンでハラス勝負したいサポート・メイジ',
    commentary: '指定した敵の発射速度と弾耐性を落とす妨害系T1アクティブ。',
    adoptionReason: '【低採用】800帯でアクティブ枠を使い、レーン終了後は75%以上が売られてしまい進化先もないため、より長く腐らない他T1に大きく水を開けられている（約2.0%、勝率45%）。',
  },

  // ===== SPIRIT T2 (1,600) =====
  'improved spirit': {
    tags: ['バースト火力'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: 'スピリット依存ヒーロー全般',
    commentary: 'スピリットパワーを大きく伸ばしつつHPや移動・リジェネも補える万能の繋ぎコア。終盤はBoundless Spiritへ強化可能。',
    adoptionReason: '【高採用】全アイテム2位（約48%）。Extra Spiritから進化しBoundless Spiritへ繋がる純粋強化ラインであり、Spirit 4.8kの核としてほぼ全メイジが通る。',
  },
  'compress cooldown': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '序盤後半〜中盤 (6〜15分)',
    targetRoles: 'スキル回転が重要な全ヒーロー',
    commentary: 'スキルのクールダウンを短縮し、Superior→Transcendent Cooldownへ繋がるT2基盤。',
    adoptionReason: '【高採用】使用率33%超。スキル回転＝火力・生存・ファームに直結するため、Superior Cooldownまでの必須通過点として圧倒的人気。',
  },
  'duration extender': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: '持続スキル・CC・バフ・DoT持ち',
    commentary: 'スキルの効果時間を延長し、Superior Durationへ進化するT2枠。',
    adoptionReason: '【高採用】DoTダメージ・スタン時間・無敵/バフ時間をそのまま伸ばせるため約16.5%と高く、88%がSuperior Durationへ更新されている。',
  },
  'quicksilver reload': {
    tags: ['持続DPS', 'バースト火力'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: 'スキルと銃を交互に回すヒーロー (Wraith / Vyper / Warden / Paradox)',
    commentary: '指定スキル使用で即リロード＆追加スピリットダメが発動し、リロード時間を消して実戦DPSを爆発的に伸ばす。',
    adoptionReason: '【高採用】1,600ソウルでリロードストレスを解消しつつバーストも足せるため、銃＆スキル両刀ヒーローに約17%の高い採用率を持つ。',
  },
  'mystic vulnerability': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '序盤〜中盤 (6〜16分)',
    targetRoles: 'スピリット主力 / 範囲攻撃役',
    commentary: 'スキル命中で敵のスピリット耐性を下げ、自分だけでなく味方メイジの火力も同時に引き上げる（Escalating Exposureの下位）。',
    adoptionReason: '【高採用】Escalating Exposure（勝率56%超）の素材かつ単体でもスピリット環境で強い耐性低下を持つため約24%の高採用。',
  },
  'slowing hex': {
    tags: ['アクティブ', 'CC・妨害'],
    buyTiming: '序盤後半〜中盤 (7〜18分)',
    targetRoles: 'キャッチ・ローム役 / 逃げられやすいメイジ',
    commentary: '1,600ソウルで対象の移動系スキルを封印＋スロウにでき、高機動ヒーローを逃さず仕留める必須級カウンター。',
    adoptionReason: '【標準採用】アクティブ枠ながら価格1,600でブリンク封じができ、高機動ヒーローが暴れている試合では確実な刺さり方をするメタ枠。',
  },
  suppressor: {
    tags: ['対銃・物理防御'],
    buyTiming: '序盤後半〜中盤 (7〜18分)',
    targetRoles: '範囲スキルを持つ支援・スピリット枠',
    commentary: 'スキルを当てるだけで敵の連射速度を大幅に削り、敵M1キャリーの火力を低コストで抑え込める。',
    adoptionReason: '【低〜標準採用】アクティブ不要で対銃デバフを撒ける良アイテムだが、1,600帯の紫はCompress Cooldown・Improved Spirit・Mystic Vulnerabilityが最優先され約4.5%。',
  },
  'mystic slow': {
    tags: ['CC・妨害', '対銃・物理防御'],
    buyTiming: '序盤後半〜中盤 (7〜18分)',
    targetRoles: '継続スピリットダメージ・範囲ハラス持ち',
    commentary: 'スキル命中で移動スロウを与えるT2枠（Lightning Scrollへ派生）。',
    adoptionReason: '【低〜標準採用】パッシブで当てやすいが、優先度の高いCD短縮・範囲・耐性低下に枠を譲りがちで約4%の中下位帯（勝率は52%と堅実）。',
  },
  'arcane surge': {
    tags: ['機動力・離脱', 'バースト火力'],
    buyTiming: '序盤後半〜中盤 (6〜16分)',
    targetRoles: 'ダッシュジャンプからスキルを仕掛けるメイジ・アサシン',
    commentary: 'ダッシュジャンプ後のスキルに射程・効果時間・スピリットパワーボーナスを乗せる技巧派T2。',
    adoptionReason: '【標準採用】使いこなせば1,600帯で絶大なスピリット伸びを見せるため、LashやPocket・Lady Geistなど一部の熟練メイジを中心に約9%採用されている。',
  },
  'spirit sap': {
    tags: ['アクティブ', '対スキル・状態異常', 'バースト火力'],
    buyTiming: '序盤後半〜中盤 (7〜16分)',
    targetRoles: 'タイマン・ピックアップで相手のスキルを削ぎたい枠',
    commentary: '対象のスピリット耐性とスピリットパワーを奪い下げるデバフ系アクティブ。',
    adoptionReason: '【低採用】単体対象＋アクティブ枠の消費に対し、範囲に常時デバフを撒けるMystic Vulnerabilityが同価格帯にあるため採用率1.1%と極端に低い。',
  },

  // ===== SPIRIT T3 (3,200) =====
  tankbuster: {
    tags: ['バースト火力'],
    buyTiming: '中盤コア (10〜22分)',
    targetRoles: 'スキルバースト役 (Lash / Pocket / Grey Talon / Bebop / Deadman Danny)',
    commentary: '高威力のスキル命中で敵の現在HPに応じた割合ダメージを追加するため、高HPのタンク相手でも終盤までスキルがしっかり通る。',
    adoptionReason: '【高採用】Mystic Burstから進化して終盤タンクまで削り切れるため約34%・売却率1%と、現パッチのスキル職ほぼ全員のコア枠になっている。',
  },
  'rapid recharge': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: 'チャージ系スキルが主軸のヒーロー (Kelvin / McGinnis / Sinclair / Paige)',
    commentary: 'チャージ数+2とチャージCD大幅短縮により、スキルの連発力とマップ支配力を劇的に引き上げる。',
    adoptionReason: '【高採用】Extra Chargeからの進化でチャージ制スキルの強さを別次元へ引き上げるため約28%と非常に高い使用率を誇る。',
  },
  'greater expansion': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '範囲CC・範囲火力・支援ヒーロー (Dynamo / Lash / Kelvin / Paige)',
    commentary: '射程と効果範囲を大幅拡張して複数人を巻き込みやすくしつつ、スピリット耐性も同時に補える安定枠。',
    adoptionReason: '【高採用】Mystic Expansionからの直接強化で売却率1%・勝率52%超。集団戦の範囲スキル優位を作る現環境の定番として約31%に採用されている。',
  },
  'superior cooldown': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '中盤コア (10〜22分)',
    targetRoles: 'ウルトや主力スキルの回転が命のヒーロー',
    commentary: '全スキルのクールダウンを大きく短縮し、集団戦でのスキル回転数と仕掛けの回数を増やす。',
    adoptionReason: '【高採用】採用率38%超（全体3位）。Compress Cooldown→Transcendent Cooldownの中継としても単体コアとしても腐らず、ほぼ全てのビルドに組み込まれる。',
  },
  'superior duration': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '中盤コア (10〜22分)',
    targetRoles: '持続スキル・CC・DoT・無敵持ち',
    commentary: 'Duration Extenderの上位で効果時間を大幅延長し、勝率52.9%を誇る安定T3パッシブ。',
    adoptionReason: '【高採用】採用率21%超・勝率52.9%・売却率1%。効果時間延長が火力とCC拘束時間の両方に直結するヒーローにとって外せないコア枠。',
  },
  'spirit snatch': {
    tags: ['バースト火力', '回復・吸血'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '近接とスピリットを絡めるファイター (Yamato / Calico / Abrams / Billy)',
    commentary: 'Spirit Strikeからの進化で近接命中にスピリットパワー吸収と強化を加えるT3ファイター枠。',
    adoptionReason: '【高採用】約14.7%の採用率。Spirit Strikeから繋いで殴り合いとスキル威力を同時に上げられる近接メタの主力になっている。',
  },
  knockdown: {
    tags: ['アクティブ', 'CC・妨害'],
    buyTiming: '中盤〜終盤メタ (12〜24分)',
    targetRoles: 'サポート / スピリット枠 / キャッチ役',
    commentary: '遠距離から2秒後に確定スタンを落とし、飛行キャラの撃墜やウルト詠唱(Seven / Haze / Bebop / Dynamo)の強制中断に絶大な効果を発揮する。',
    adoptionReason: '【低〜標準採用】ウルト中断の必須カウンターだが、発動から着弾まで2秒のラグがあり、劣勢の試合で後追い購入されやすいため勝率46%・採用約4.7%に留まる。',
  },
  decay: {
    tags: ['アクティブ', '回復阻害', 'バースト火力'],
    buyTiming: '中盤〜終盤の対回復メタ (12〜24分)',
    targetRoles: 'スピリットニューカー / スピリットキャリー / サポート / 前衛補助',
    commentary: '長時間の回復阻害-55%と毎秒最大HP割合ダメージを押し付け、回復特化ファイターやサステイン構成を完全に機能不全にする。',
    adoptionReason: '【低採用】回復阻害ならパッシブで手軽に効くHealbane(1,600 / 26%)やToxic Bullets(13%)が圧倒的に選ばれやすく、アクティブ枠を使うDecayは1.7%に抑えられている。',
  },
  'silence wave': {
    tags: ['アクティブ', 'CC・妨害', '対スキル・状態異常'],
    buyTiming: '中盤〜終盤メタ (12〜24分)',
    targetRoles: 'バーストメイジ / アサシン / サポート',
    commentary: '敵をサイレンスして反撃スキルや逃走スキルを封じたまま一方的にバーストを叩き込める。',
    adoptionReason: '【低採用（全体最下位帯）】使用率0.6%・勝率45%。「詠唱スキルを中断できない」「発射体に弾速ラグがあり避けられる」ため、即時対象のFocus LensやCursed Relic、銃のSilencerに大きく食われている。',
  },
  'disarming hex': {
    tags: ['アクティブ', 'CC・妨害', '対銃・物理防御'],
    buyTiming: '中盤〜終盤の対銃メタ (12〜24分)',
    targetRoles: 'サポート / スピリット職 / アサシン',
    commentary: '敵の通常射撃を完全に封印しつつ弾耐性も下げるため、育ったM1キャリーを無力化して味方を守れる。',
    adoptionReason: '【低採用】使用率1.8%・勝率41%。3,200ソウル＋アクティブ枠を割くわりに敵がDispel Magic/Unstoppableで即解除できることと、育ったM1キャリー相手の劣勢時に買われやすいため。',
  },
  'surge of power': {
    tags: ['バースト火力', '持続DPS'],
    buyTiming: '中盤コア (12〜22分)',
    targetRoles: '主力1スキルを軸に戦うハイブリッド・バースト役',
    commentary: '指定スキルのスピリット倍率を大幅に引き上げ、発動後の連射＆移動速度バフまで付く中盤のパワースパイク代表格。',
    adoptionReason: '【標準採用】アクティブ枠不要で火力と連射・移動バフを盛れるため、Wraith・Seven・Ivy等のハイブリッドキャリーを中心に約10%の安定した採用がある。',
  },
  'torment pulse': {
    tags: ['持続DPS', 'ファーム・序盤'],
    buyTiming: '中盤コア (10〜20分)',
    targetRoles: '近距離で張り付くファイター・タンク (Mo & Krill / Abrams / Shiv / Celeste)',
    commentary: '周囲の敵へ自動スピリットパルスを放ち続け、前線に居座るだけで継続火力とファーム速度を両立できる。',
    adoptionReason: '【標準〜高採用】勝率52.4%・採用13%。操作不要の自動パルスで張り付きファイターの火力・ジャングル効率を保証するため前衛職に定着している。',
  },

  // ===== SPIRIT T4 (6,400) =====
  'boundless spirit': {
    tags: ['バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: 'スピリットスケーリングが高いメイジ・支援全般',
    commentary: '高い固定値＋全体スピリットパワー割合乗算により、終盤のスキル威力・回復量・倍率を最大化する王道キャップストーン。',
    adoptionReason: '【高採用】T4アイテム全体1位（約35%・勝率53.4%）。Improved Spiritからの正統進化であり、スピリット職なら外す理由がない終盤の絶対王道枠。',
  },
  'transcendent cooldown': {
    tags: ['バースト火力', '味方支援'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '全スキル回転重視ヒーロー',
    commentary: 'Superior Cooldownから進化し、通常・ウルト・アイテム全体のCDを極限まで短縮する最上位CD枠。',
    adoptionReason: '【高採用】採用率23%・勝率52.9%。Superior Cooldownからの自然な完成先であり、ウルトやアクティブ装備の回転を上げる現パッチの紫T4三本柱の1つ。',
  },
  'escalating exposure': {
    tags: ['バースト火力', '持続DPS'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '継続スピリットダメージ持ち (Seven / Lady Geist / Infernus / Pocket)',
    commentary: 'スキルダメージを重ねるほど対象のスピリット被ダメがスタック上昇し、硬い前衛も溶かし切る。',
    adoptionReason: '【高採用】採用率約20%・勝率55.9%。Mystic Vulnerabilityから直結し、現パッチの高耐久ファイターも魔法ダメージで溶かせるため非常に人気が高い。',
  },
  'mystic reverb': {
    tags: ['バースト火力', 'CC・妨害'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '単発・主力スキルに遅延範囲爆発を乗せたいメイジ',
    commentary: '装着スキル命中の数秒後に与ダメ割合の遅延スピリット範囲爆発＆スロウを追加する紫T4。',
    adoptionReason: '【標準〜高採用】勝率56.3%・採用約11.5%。主力1発のダメージを擬似的に大幅増幅できるため、バーストメイジや一部ウルト職の終盤決定打として定着。',
  },
  'echo shard': {
    tags: ['アクティブ', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '主力通常スキル2連発が凶悪なヒーロー (Bebop / Lash / Lady Geist / Paradox)',
    commentary: '直近に使った通常スキルのCDを即リセットし、瞬間バーストやフック・拘束の2連撃で試合を決める。',
    adoptionReason: '【低採用】6,400ソウル＋アクティブ枠を使い、ウルトはリセット不可。特定スキルの2連発が強いBebopやViscous等の一強ヒーロー向けの尖った枠（約2.9%）。',
  },
  refresher: {
    tags: ['アクティブ', 'バースト火力', '味方支援'],
    buyTiming: '終盤フィニッシュ (22分〜)',
    targetRoles: 'ウルト決定力が高いヒーロー (Dynamo / Lash / Kelvin / Seven)',
    commentary: 'ウルトを含む全スキルのCDを即リセットし、1回の集団戦で2度の範囲ウルトを叩き込む究極の終盤装備。',
    adoptionReason: '【標準採用】アクティブ＋6,400で基礎ステータスは薄いが、DynamoやLashなどウルト2連発で試合を壊せるヒーローに買われた時の勝率は56%超と絶大。',
  },
  'cursed relic': {
    tags: ['アクティブ', 'CC・妨害', '対スキル・状態異常', '対銃・物理防御'],
    buyTiming: '終盤の対エースメタ (20分〜)',
    targetRoles: 'キャッチ役 / サポート / スピリット主力',
    commentary: '対象にサイレンス・武装解除・アイテム禁止・与ダメ減少を一斉に付与し、どんな育ち方をした敵エースも強制的に無力化する。',
    adoptionReason: '【低採用】全行動を封じる最強クラスの対策アクティブだが、6,400ソウルで火力ステータスが控えめ＆対象指定ミスのリスクから、育った敵エース対策の終盤ピンポイント枠（約2.5%）。',
  },
  'ethereal shift': {
    tags: ['アクティブ', '対スキル・状態異常', '対銃・物理防御'],
    buyTiming: '終盤自衛・カウンター (20分〜)',
    targetRoles: 'メイジ / ポケット / 狙われやすいスピリット職',
    commentary: '発動中に無敵＆ターゲット不可となって危険なウルトやフォーカスを完全にやり過ごし、解除後に反撃できる。',
    adoptionReason: '【低採用（高勝率穴場）】発動タイミングの見極めが難しく全体採用は1.9%と低いが、危険な大技を綺麗に回避できる上級者帯の勝率は57%超と極めて高い。',
  },
  'spirit burn': {
    tags: ['バースト火力', '回復阻害'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '高バースト範囲メイジ (Lash / Pocket / Lady Geist / Seven)',
    commentary: '大ダメージを与えた敵を中心に範囲爆発＋強力な回復阻害-70%を発生させ、集団戦の回復軸ごと焼き払う。',
    adoptionReason: '【高採用】採用率約19%・勝率56.2%。パッシブ発動で集団戦の範囲バーストと強力な回復阻害を同時に解決できるため、現パッチの紫T4必須級コア。',
  },
  'arctic blast': {
    tags: ['アクティブ', 'CC・妨害', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '近〜中距離メイジ / 範囲キャッチ役 (Pocket / Kelvin / Lady Geist)',
    commentary: '周囲へ冷気波動を放ち、広範囲にダメージ＋スロウ・凍結系妨害を与える紫T4アクティブ。',
    adoptionReason: '【低〜標準採用】前衛に飛び込むヒーローには強力だが、6,400帯では無条件に火力が伸びるBoundless・Exposure・Spirit Burnが優先されやすいため約4.8%。',
  },
  'lightning scroll': {
    tags: ['CC・妨害', 'バースト火力'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '範囲ウルト持ち (Seven / Haze / Dynamo / Lash)',
    commentary: 'アルティメットでダメージを与えると短い遅延後にスタン＋追加スピリットダメージを落とすT4パッシブ。',
    adoptionReason: '【低採用（高勝率穴場）】Mystic Slowから繋がり勝率55.5%と高いが、ウルト依存の条件付き効果のため汎用性の高いBoundless等に枠を譲りやすい（約2.5%）。',
  },
  scourge: {
    tags: ['アクティブ', '味方支援', '対スキル・状態異常'],
    buyTiming: '終盤コア (20分〜)',
    targetRoles: '前線タンク支援・近接ファイター',
    commentary: '味方（セルフ可）にスピリット・デバフ耐性と最大HP割合ダメージオーラを付与するT4アクティブ。',
    adoptionReason: '【低採用（高勝率穴場）】6,400の近接オーラ＋支援系アクティブのため使用率1.9%とマイナーだが、タンク・前線に掛かった際の勝率は57.7%と全アイテム最高峰。',
  },
  'vortex web': {
    tags: ['アクティブ', 'CC・妨害'],
    buyTiming: '終盤集団戦 (20分〜)',
    targetRoles: 'イニシエーター / 範囲コンボ持ち (Lash / Dynamo / Seven)',
    commentary: '指定地点に重力網を展開し、範囲内の敵を一箇所へ引き寄せて拘束するエンゲージ系T4アクティブ。',
    adoptionReason: '【低採用】範囲引き寄せは強力だが、設置からの発動読み合い＋6,400高額＋アクティブ枠競合により使いこなせる構成が限られ採用率は1.7%。',
  },
  'magic carpet': {
    tags: ['アクティブ', '機動力・離脱'],
    buyTiming: '終盤 (20分〜)',
    targetRoles: '奇襲・裏取り・スプリットプッシャー (Mo & Krill / Pocket / Ivy)',
    commentary: 'スロウ無効で自在に空を飛べる長距離移動アクティブ。召喚中はスキル使用不可だが奇襲と脱出性能が破格。',
    adoptionReason: '【低採用（高勝率穴場）】6,400ソウルで火力が伸びず飛行中はスキルを撃てないため採用1%と超希少だが、マップ掌握に活かせる試合の勝率は56.4%。',
  },
  'focus lens': {
    tags: ['アクティブ', 'CC・妨害', 'バースト火力'],
    buyTiming: '終盤の単体ピックアップ (20分〜)',
    targetRoles: '単体瞬間バースト系アサシン (Pocket / Yamato / Paradox / Calico)',
    commentary: '対象をサイレンスし、サイレンス終了時にその間に与えた全ダメージに応じた追加バーストを叩き込む。',
    adoptionReason: '【低採用】同じサイレンス＆妨害系で汎用性・デバフ解除も兼ねるCursed Relic（2.4%）やパッシブのSilencer（5.8%）が選ばれやすく、採用率0.8%の最少数枠（勝率は53%と悪くない）。',
  },
};

function deriveAdoptionTier(tier: number, pickRatePct: number | null): ItemAdoptionTier {
  if (tier >= 5) return 'brawl';
  if (pickRatePct === null) return 'mid';
  if (pickRatePct >= 14) return 'high';
  if (pickRatePct < 5) return 'low';
  return 'mid';
}

function deriveAdoptionReason(params: {
  slot: 'weapon' | 'vitality' | 'spirit';
  tier: number;
  isActive: boolean;
  pickRatePct: number | null;
  adoptionTier: ItemAdoptionTier;
  globalWinRatePct: number | null;
  soldRatePct: number | null;
  upgradesIntoCount: number;
  hasComponents: boolean;
  curatedReason?: string;
}): string {
  const {
    slot,
    tier,
    isActive,
    pickRatePct,
    adoptionTier,
    globalWinRatePct,
    soldRatePct,
    upgradesIntoCount,
    hasComponents,
    curatedReason,
  } = params;

  if (tier >= 5 || adoptionTier === 'brawl') {
    return '【Street Brawl専用】通常スタンダード戦のショップ対象外アイテムのため、通常マッチの採用率統計には含まれません。';
  }
  if (curatedReason) {
    return curatedReason;
  }

  const pickTxt = pickRatePct !== null ? `${pickRatePct}%` : '--';
  const wrTxt = globalWinRatePct !== null ? `${globalWinRatePct}%` : '--';

  if (adoptionTier === 'high') {
    if (tier === 1 && upgradesIntoCount > 0) {
      return `【高採用 (${pickTxt})】800帯の優秀な序盤枠であり、上位コアへそのまま強化・入替しやすいため（売却/更新率 ${soldRatePct ?? 0}%）幅広いヒーローで序盤定番になっています。`;
    }
    if (slot === 'spirit') {
      return `【高採用 (${pickTxt})】現パッチはスピリット投資（4.8kスパイクやCD/範囲拡張）の恩恵が極めて大きいため、メイジだけでなくハイブリッド枠にも広く採用されています。`;
    }
    return `【高採用 (${pickTxt})】${hasComponents ? '下位装備からの自然な強化ルートがあり、' : ''}クセのない性能で現パッチの環境メタと噛み合っているため安定して選ばれています。`;
  }

  if (adoptionTier === 'low') {
    if (globalWinRatePct !== null && globalWinRatePct >= 54) {
      return `【低採用・高勝率穴場 (${pickTxt} / 勝率${wrTxt})】${
        tier === 4 ? '6,400ソウルの高額枠かつ' : ''
      }${
        isActive ? 'アクティブ枠(最大4枠)を消費するため' : '運用できるヒーローや対面条件が限られるため'
      }使用率は低いものの、噛み合った試合では非常に高い勝率を出しています。`;
    }
    if (globalWinRatePct !== null && globalWinRatePct <= 47) {
      return `【低採用 (${pickTxt} / 勝率${wrTxt})】${
        isActive ? 'アクティブ枠の枠争いに加え、' : ''
      }劣勢時に慌てて積む受け身メタ枠になりやすいことや、同価格帯により汎用性の高い定番装備が存在することが採用率低下の要因です。`;
    }
    if (isActive) {
      return `【低採用 (${pickTxt})】最大4枠しかないアクティブスロットを消費するうえ、特定対面へのピンポイント対策寄りなため、パッシブ強化が優先されやすい現環境では少数派です。`;
    }
    return `【低採用 (${pickTxt})】特定のヒーローキットや限定状況向けの性能であり、汎用性の高い同価格帯コアに優先度で譲りやすいため使用率が抑えられています。`;
  }

  return `【標準採用 (${pickTxt} / 勝率${wrTxt})】${
    isActive
      ? 'アクティブ枠を使うものの明確な役割があり、'
      : '適正ロールがはっきりしており、'
  }特定のヒーローや敵構成への回答として必要な試合で堅実に採用されています。`;
}

export function deriveItemGuideMeta(params: {
  enName?: string;
  className: string;
  slot: 'weapon' | 'vitality' | 'spirit';
  tier: number;
  cost: number;
  isActive: boolean;
  innateStats: ItemGuideStat[];
  effectSections: ItemGuideEffectSection[];
  pickRatePct?: number | null;
  globalWinRatePct?: number | null;
  soldRatePct?: number | null;
  upgradesIntoCount?: number;
  hasComponents?: boolean;
}): {
  purposeTags: ItemPurposeTag[];
  buyTiming: string;
  targetRoles: string;
  commentary: string;
  adoptionTier: ItemAdoptionTier;
  adoptionReason: string;
} {
  const {
    enName,
    className,
    slot,
    tier,
    cost,
    isActive,
    innateStats,
    effectSections,
    pickRatePct = null,
    globalWinRatePct = null,
    soldRatePct = null,
    upgradesIntoCount = 0,
    hasComponents = false,
  } = params;
  const enKey = (enName || '').trim().toLowerCase();
  const classKey = (className || '').trim().toLowerCase();
  const curated =
    (enKey && CURATED_GUIDE_BY_EN_NAME[enKey]) ||
    CURATED_GUIDE_BY_EN_NAME[classKey.replace(/^upgrade_/, '').replace(/_/g, ' ')];

  const adoptionTier = deriveAdoptionTier(tier, pickRatePct);
  const adoptionReason = deriveAdoptionReason({
    slot,
    tier,
    isActive,
    pickRatePct,
    adoptionTier,
    globalWinRatePct,
    soldRatePct,
    upgradesIntoCount,
    hasComponents,
    curatedReason: curated?.adoptionReason,
  });

  const combinedText = [
    ...innateStats.map((s) => `${s.label} ${s.valueText}`),
    ...effectSections.map((e) => e.text),
    ...effectSections.flatMap((e) => e.stats.map((s) => `${s.label} ${s.valueText}`)),
  ]
    .join(' ')
    .toLowerCase();

  const tags = new Set<ItemPurposeTag>(curated?.tags || []);
  if (isActive) tags.add('アクティブ');
  if (tier === 1 || cost <= 800) tags.add('ファーム・序盤');

  if (/(回復阻害|被回復量|回復効果|治癒|治療.*減少)/.test(combinedText) && /(減少|低下|-)/.test(combinedText)) {
    tags.add('回復阻害');
  }
  if (/吸血|ライフスティール|リジェネ|回復|治癒/.test(combinedText) && !/阻害|被回復量/.test(combinedText)) {
    tags.add('回復・吸血');
  }
  if (/スタン|サイレンス|武装解除|スロウ|移動不能|ノック|引き寄せ|無力化/.test(combinedText)) {
    tags.add('CC・妨害');
  }
  if (/弾薬耐性|弾耐性|弾丸.*無効|物理|反射|近接耐性/.test(combinedText)) {
    tags.add('対銃・物理防御');
  }
  if (/スピリット耐性|状態異常耐性|デバフ|バリア|無敵|パリィ/.test(combinedText)) {
    tags.add('対スキル・状態異常');
  }
  if (/移動速度|スプリント|スタミナ|ダッシュ|テレポート|跳躍|ブリンク/.test(combinedText)) {
    tags.add('機動力・離脱');
  }
  if (/味方/.test(combinedText)) {
    tags.add('味方支援');
  }
  if (slot === 'weapon' && (/発射速度|装弾数|弾速|連射|継続/.test(combinedText) || tier >= 3)) {
    if (!tags.has('バースト火力')) tags.add('持続DPS');
  }
  if (/追加.*ダメージ|バースト|スピリットパワー|割合.*ダメージ/.test(combinedText)) {
    tags.add('バースト火力');
  }

  const defaultTiming =
    tier >= 5
      ? 'Street Brawl / 特別枠'
      : tier === 4
        ? '終盤コア・完成枠 (20分〜)'
        : tier === 3
          ? '中盤パワースパイク (10〜20分)'
          : tier === 2
            ? '序盤後半〜中盤 (6〜15分)'
            : '初手〜序盤レーン (0〜8分)';

  const defaultRoles =
    slot === 'weapon'
      ? 'M1キャリー / スプリットプッシャー / 武器ファイター'
      : slot === 'vitality'
        ? tags.has('味方支援')
          ? 'サポート / フロントライナー'
          : '耐久を補いたい全ロール・フロントライナー'
        : tags.has('味方支援')
          ? 'サポート・CC起点 / 範囲スピリット役'
          : 'スピリットニューカー / スピリットキャリー / スキル主軸ヒーロー';

  if (curated) {
    return {
      purposeTags: Array.from(tags),
      buyTiming: curated.buyTiming || defaultTiming,
      targetRoles: curated.targetRoles || defaultRoles,
      commentary: curated.commentary,
      adoptionTier,
      adoptionReason,
    };
  }

  const highlights = innateStats.slice(0, 3).map((s) => `${s.label}${s.valueText}`);
  const highlightStr = highlights.length > 0 ? `${highlights.join('・')}を伸ばしつつ、` : '';
  const effectSnippet = effectSections.find((e) => e.text)?.text || '';
  const cleanSnippet =
    effectSnippet.length > 72 ? `${effectSnippet.slice(0, 70)}…` : effectSnippet;

  let usageSentence = '';
  if (tags.has('回復阻害')) {
    usageSentence = '回復・吸血の強い対面への明確な対策として機能します。';
  } else if (tags.has('対スキル・状態異常')) {
    usageSentence = '敵のスキルバーストやCC拘束から生存ラインを守るのに有効です。';
  } else if (tags.has('対銃・物理防御')) {
    usageSentence = '敵のM1キャリーや高DPS射撃を受け止める耐久枠として刺さります。';
  } else if (tags.has('CC・妨害')) {
    usageSentence = '敵の逃げスキルやチャネリングを止めてキルチャンスを作り出せます。';
  } else if (tags.has('機動力・離脱')) {
    usageSentence = '立ち位置の調整やローテーション速度、危険地帯からの離脱力を引き上げます。';
  } else if (slot === 'weapon') {
    usageSentence =
      tier <= 2
        ? '序盤〜中盤のファーム・撃ち合いテンポを整え、終盤枠への繋ぎとして活躍します。'
        : '中終盤の銃撃DPS・対人/対物圧力を大きく引き上げる主力武器枠です。';
  } else if (slot === 'spirit') {
    usageSentence =
      tier <= 2
        ? 'スキル回転と序中盤のハラス圧力を高め、有利を広げるのに役立ちます。'
        : 'スキル火力やユーティリティ性能を大きく引き上げ、集団戦の影響力を高めます。';
  } else {
    usageSentence =
      tier <= 2
        ? 'レーン維持と序中盤の事故デス防止を支える堅実な耐久枠です。'
        : '中終盤の集団戦で落ちにくくなり、継続して前線・火力を維持できます。';
  }

  const commentary = cleanSnippet
    ? `${highlightStr}${cleanSnippet} ${usageSentence}`
    : `${highlightStr}${usageSentence}`;

  return {
    purposeTags: Array.from(tags),
    buyTiming: defaultTiming,
    targetRoles: defaultRoles,
    commentary: commentary.trim(),
    adoptionTier,
    adoptionReason,
  };
}

export interface Spike4800CategoryBonus {
  slot: 'weapon' | 'vitality' | 'spirit';
  title: string;
  bonusHeadline: string;
  description: string;
}

export const SPIKE_4800_CATEGORY_BONUSES: Spike4800CategoryBonus[] = [
  {
    slot: 'weapon',
    title: 'Weapon 4,800★ 到達',
    bonusHeadline: '武器ダメージボーナス大幅上昇 (+46%帯)',
    description:
      '累計4,800ソウル到達で基礎武器ダメージが跳ね上がり、中盤の1v1・レーン押し・オブジェクト破壊力が一変します。スキル主軸キャラでも安い銃枠で4.8kを踏む運用が強力です。',
  },
  {
    slot: 'vitality',
    title: 'Vitality 4,800★ 到達',
    bonusHeadline: '基礎HPボーナス大幅上昇 (+38%帯)',
    description:
      '累計4,800ソウル到達で最大HPが大きく底上げされ、敵のコンボやバーストでワンピックされなくなります。キャリーが中盤のデスを抑える最重要ラインです。',
  },
  {
    slot: 'spirit',
    title: 'Spirit 4,800★ 到達',
    bonusHeadline: 'ボーナススピリット大幅上昇 (+38帯)',
    description:
      '累計4,800ソウル到達で追加スピリット力が大きく伸び、追加の紫T4を買う前にスキル威力・回復量・バフ倍率が一段階跳ね上がります。',
  },
];

export interface Spike4800BuildItemRef {
  enName: string;
  slot: 'weapon' | 'vitality' | 'spirit';
  cost: number;
  note?: string;
}

export interface Spike4800Preset {
  id: string;
  category: 'weapon' | 'vitality' | 'spirit' | 'hybrid';
  title: string;
  patternLabel: string;
  totalSouls: number;
  targetHeroes: string;
  summary: string;
  caution?: string;
  items: Spike4800BuildItemRef[];
}

export const SPIKE_4800_PRESETS: Spike4800Preset[] = [
  // ===== WEAPON 4.8k =====
  {
    id: 'w-farm-tesla',
    category: 'weapon',
    title: '最速ファーム ＆ 連鎖電撃コア',
    patternLabel: '800 + 800 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'セブン / レイス / アイビー / インファーナス / グレイブス',
    summary:
      '序盤のMonster Rounds＋Extended Magazineでウェーブ＆中立周回を最速化し、そのままTesla Bulletsへ直行して3枠・12分前後でWeapon 4.8k(+46%武器ダメ)を踏む王道ルート。',
    items: [
      { enName: 'Monster Rounds', slot: 'weapon', cost: 800, note: '初手ウェーブ＆中立加速' },
      { enName: 'Extended Magazine', slot: 'weapon', cost: 800, note: '弾数確保（後でTitanic派生も可）' },
      { enName: 'Tesla Bullets', slot: 'weapon', cost: 3200, note: '連鎖電撃で一気に4.8k到達' },
    ],
  },
  {
    id: 'w-fast-2slot',
    category: 'weapon',
    title: '高連射キャリー最短2枠スパイク',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'ヘイズ / ヴァイパー / レイス / シルバー',
    summary:
      'わずか2スロットだけで4,800を達成し、残りの枠を空けたまま中盤の撃ち合い火力を最大化する構成。連射速度と移動バフにWeapon 4.8k乗算が重なります。',
    caution:
      'Rapid Rounds(800)をBurst Fireに強化すると合算3,200止まりになるため、Swift Striker(別枠1,600)と併せて4,800を踏むのがポイントです。',
    items: [
      { enName: 'Swift Striker', slot: 'weapon', cost: 1600, note: '1,600帯の高連射ベース' },
      { enName: 'Burst Fire', slot: 'weapon', cost: 3200, note: '命中加速＋2枠で4.8k到達' },
    ],
  },
  {
    id: 'w-marksman-4800',
    category: 'weapon',
    title: '遠距離スナイパー・オーブ支配型',
    patternLabel: '800 + 800 + 1,600 + 1,600 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'ヴィンディクタ / ホリデイ / パラドックス / グレイタロン',
    summary:
      '序盤のHigh-Velocity＋Headshot Boosterでレーンのオーブ取りとポークを圧勝し、Long Range＋Kinetic Dash(またはOpening Rounds)で3,200枠を待たずに4.8kスパイクを起動します。',
    caution:
      'High-Velocity RoundsをOpening Roundsへ強化すると合算1,600になるため、別枠のKinetic DashやLong Rangeと組むとぴったり4,800になります。',
    items: [
      { enName: 'High-Velocity Rounds', slot: 'weapon', cost: 800, note: '弾速アップでオーブ奪取' },
      { enName: 'Headshot Booster', slot: 'weapon', cost: 800, note: 'HS確定追加ダメージ' },
      { enName: 'Long Range', slot: 'weapon', cost: 1600, note: '遠距離+30%武器ダメ' },
      { enName: 'Kinetic Dash', slot: 'weapon', cost: 1600, note: '機動力＆連射で4.8k到達' },
    ],
  },
  {
    id: 'w-antiheal-duel',
    category: 'weapon',
    title: '弾持ち＋回復阻害(-55%) 2枠スパイク',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'ウォーデン / インファーナス / ミラージュ / ラットキング',
    summary:
      '敵にエイブラムス・レディガイスト・ハロー等の回復軸がいる試合で超強力。Titanic Magazineで弾切れを防ぎつつToxic Bulletsで出血＆回復阻害を押し付けながら4.8kに到達します。',
    items: [
      { enName: 'Titanic Magazine', slot: 'weapon', cost: 1600, note: '大容量マガジン＆耐性' },
      { enName: 'Toxic Bullets', slot: 'weapon', cost: 3200, note: '出血＋回復阻害-55%' },
    ],
  },

  // ===== VITALITY 4.8k =====
  {
    id: 'v-sustain-dispel',
    category: 'vitality',
    title: '序盤耐久＋デバフ即時解除セット',
    patternLabel: '800 + 800 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: '全キャリー / プッシャー / 後衛全般',
    summary:
      '初手Extra HealthとHealing Riteでレーン戦を安定させたまま、中盤の集団戦向けにDispel Magicへ繋いでVitality 4.8k(+38%基礎HP)＋デバフ解除を一気に完成させる鉄板セット。',
    items: [
      { enName: 'Extra Health', slot: 'vitality', cost: 800, note: '序盤HP底上げ' },
      { enName: 'Healing Rite', slot: 'vitality', cost: 800, note: 'レーン居座り回復' },
      { enName: 'Dispel Magic', slot: 'vitality', cost: 3200, note: 'デバフ解除＆4.8k到達' },
    ],
  },
  {
    id: 'v-antiheal-fortitude',
    category: 'vitality',
    title: '対サステイン＋無限前線維持 2枠スパイク',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'シヴ / ヤマト / ビリー / モー＆クリル / セレステ',
    summary:
      'Healbaneで敵の回復を-35%抑えつつキル時に自己回復し、Fortitudeで非戦闘中の全回復＋移動加速＋Vitality 4.8k(+38%HP)を得るファイター最強の中盤2枠構成。',
    caution:
      'Extra Health(800)をFortitudeへ強化すると合算3,200になるため、1,600枠は別系統のHealbaneやBattle Vestを組み合わせるのが定石です。',
    items: [
      { enName: 'Healbane', slot: 'vitality', cost: 1600, note: '対回復＆キル回復' },
      { enName: 'Fortitude', slot: 'vitality', cost: 3200, note: '高速リジェネ＆4.8k達成' },
    ],
  },
  {
    id: 'v-antigun-warp',
    category: 'vitality',
    title: '対ガンキャリー機動力＆ブリンク離脱セット',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'ベタ足キャリー / サポート / 前衛',
    summary:
      'Enduring Speedでスロウ耐性と足回りを確保し、敵ガンキャリーやダイバーの狙い撃ちにMetal SkinまたはWarp Stoneを合わせて+38%基礎HPスパイクを完成させます。',
    items: [
      { enName: 'Enduring Speed', slot: 'vitality', cost: 1600, note: 'スロウ耐性＆移動強化' },
      { enName: 'Metal Skin', slot: 'vitality', cost: 3200, note: '弾丸無効化（状況によりWarp Stoneも可）' },
    ],
  },

  // ===== SPIRIT 4.8k =====
  {
    id: 's-burst-tankbuster',
    category: 'spirit',
    title: 'バースト＆対タンク割合削りセット',
    patternLabel: '800 + 800 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'ラッシュ / ポケット / デッドマン・ダニー / グレイタロン',
    summary:
      'Extra Spirit＋Extra Chargeで序盤ハラスと回転を上げつつ、Tankbuster(3,200)を別枠として加えてSpirit 4.8k(+38スピリット力)と対タンク割合ダメージを最速起動するルート。',
    caution:
      'Mystic Burst(800)をTankbuster(3,200)へ進化させた場合、投資合計は3,200のままになります。別枠でExtra Spirit等2枚(1,600分)を持つとぴったり4,800を踏めます。',
    items: [
      { enName: 'Extra Spirit', slot: 'spirit', cost: 800, note: '序盤スキル倍率底上げ' },
      { enName: 'Extra Charge', slot: 'spirit', cost: 800, note: 'チャージ数＋回転向上' },
      { enName: 'Tankbuster', slot: 'spirit', cost: 3200, note: '割合HP追加ダメ＆4.8k到達' },
    ],
  },
  {
    id: 's-aoe-initiator',
    category: 'spirit',
    title: '範囲CC拡大 ＆ 集団戦支配 2枠スパイク',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'ダイナモ / ケルビン / ペイジ / ラッシュ / ドアマン',
    summary:
      'Improved Spiritで火力とリジェネを確保しつつGreater Expansionへ繋ぐことで、スキル射程・範囲+30%とSpirit 4.8k(+38)が同時に揃い、集団戦の仕掛け決定力が跳ね上がります。',
    items: [
      { enName: 'Improved Spirit', slot: 'spirit', cost: 1600, note: 'スピリット＋移動/回復補助' },
      { enName: 'Greater Expansion', slot: 'spirit', cost: 3200, note: '範囲拡大＆4.8k達成' },
    ],
  },
  {
    id: 's-hybrid-quicksilver',
    category: 'spirit',
    title: '即リロード×スキル連射ハイブリッド',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'レイス / セブン / パラドックス / ヴァイパー',
    summary:
      '銃撃メインのヒーローでも紫に4,800投資すると恩恵が絶大。Quicksilver Reloadでリロード時間を踏み倒し、Surge of Powerで主力スキル＋発射速度バフを得て4.8kスパイクを踏みます。',
    items: [
      { enName: 'Quicksilver Reload', slot: 'spirit', cost: 1600, note: 'スキルで即リロード' },
      { enName: 'Surge of Power', slot: 'spirit', cost: 3200, note: '主力強化＋連射＆4.8k達成' },
    ],
  },
  {
    id: 's-catch-decay',
    category: 'spirit',
    title: '機動力封じ＋回復阻害 キャッチ型',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'サポート / 遊撃キャッチ / バーストメイジ全般',
    summary:
      'Slowing Hexで移動スキルを封じながらDecayで回復阻害-55%＆割合HPダメージを叩き込む対策重視の2枠4.8k。育った敵エースを1人で止められます。',
    items: [
      { enName: 'Slowing Hex', slot: 'spirit', cost: 1600, note: 'ブリンク・移動スキル封印' },
      { enName: 'Decay', slot: 'spirit', cost: 3200, note: '回復阻害-55%＆4.8k到達' },
    ],
  },

  // ===== 9.6k DOUBLE 4.8k HYBRIDS =====
  {
    id: 'h-gun-vital-9600',
    category: 'hybrid',
    title: 'M1キャリー鉄板 9.6k（Weapon 4.8k ＋ Vitality 4.8k）',
    patternLabel: '計 9,600 ソウル（4枠で2色4.8k）',
    totalSouls: 9600,
    targetHeroes: 'ヘイズ / レイス / ヴァイパー / ウォーデン',
    summary:
      'わずか4枠・9,600ソウルで「Weapon +46%武器ダメ」と「Vitality +38%基礎HP」の両スパイクを発動させる中盤完成型。火力と耐久・CC解除の隙がなく、ここを起点に6,400枠へ進めます。',
    items: [
      { enName: 'Swift Striker', slot: 'weapon', cost: 1600, note: 'Weapon 1,600' },
      { enName: 'Burst Fire', slot: 'weapon', cost: 3200, note: 'Weapon 4,800★' },
      { enName: 'Enduring Speed', slot: 'vitality', cost: 1600, note: 'Vitality 1,600' },
      { enName: 'Dispel Magic', slot: 'vitality', cost: 3200, note: 'Vitality 4,800★' },
    ],
  },
  {
    id: 'h-spirit-vital-9600',
    category: 'hybrid',
    title: 'メイジ・前衛起点 9.6k（Spirit 4.8k ＋ Vitality 4.8k）',
    patternLabel: '計 9,600 ソウル（4枠で2色4.8k）',
    totalSouls: 9600,
    targetHeroes: 'ダイナモ / ラッシュ / レディガイスト / ポケット / ケルビン',
    summary:
      'Spirit 4.8k(+38)で集団戦火力を確保しつつ、Healbane＋Warp StoneでVitality 4.8k(+38%HP)と回復阻害・離脱ブリンクを揃える安定の9.6kビルド。',
    items: [
      { enName: 'Improved Spirit', slot: 'spirit', cost: 1600, note: 'Spirit 1,600' },
      { enName: 'Greater Expansion', slot: 'spirit', cost: 3200, note: 'Spirit 4,800★' },
      { enName: 'Healbane', slot: 'vitality', cost: 1600, note: 'Vitality 1,600' },
      { enName: 'Warp Stone', slot: 'vitality', cost: 3200, note: 'Vitality 4,800★' },
    ],
  },
  {
    id: 'h-gun-spirit-9600',
    category: 'hybrid',
    title: 'ハイブリッドDPS 9.6k（Weapon 4.8k ＋ Spirit 4.8k）',
    patternLabel: '計 9,600 ソウル（5枠で両火力4.8k）',
    totalSouls: 9600,
    targetHeroes: 'セブン / インファーナス / レイス / ミラージュ / グレイブス',
    summary:
      '銃とスキルの両方がスケールするヒーロー向け。序盤のファーム枠(Monster Rounds＋Extended Magazine)からTesla BulletsでWeapon 4.8kを踏み、続けてQuicksilver＋Surge of PowerでSpirit 4.8kも重ねる攻撃特化ルート。',
    items: [
      { enName: 'Monster Rounds', slot: 'weapon', cost: 800, note: 'Weapon 800' },
      { enName: 'Extended Magazine', slot: 'weapon', cost: 800, note: 'Weapon 1,600' },
      { enName: 'Tesla Bullets', slot: 'weapon', cost: 3200, note: 'Weapon 4,800★' },
      { enName: 'Quicksilver Reload', slot: 'spirit', cost: 1600, note: 'Spirit 1,600' },
      { enName: 'Surge of Power', slot: 'spirit', cost: 3200, note: 'Spirit 4,800★' },
    ],
  },
];

export const SPIKE_4800_CATEGORY_BONUSES_EN: Spike4800CategoryBonus[] = [
  {
    slot: 'weapon',
    title: 'Weapon 4,800★ Threshold',
    bonusHeadline: 'Massive Weapon Damage Spike (+46% Tier)',
    description:
      'Reaching 4,800 total Souls invested in Weapon items surges your base weapon damage, transforming mid-game 1v1s, lane pressure, and Walker siege speed. Even spirit heroes benefit from hitting cheap weapon spikes.',
  },
  {
    slot: 'vitality',
    title: 'Vitality 4,800★ Threshold',
    bonusHeadline: 'Massive Base HP Spike (+38% Tier)',
    description:
      'Reaching 4,800 total Souls invested in Vitality items dramatically boosts your base health pool so enemy combos cannot easily pick you off—critical for mid-game survival.',
  },
  {
    slot: 'spirit',
    title: 'Spirit 4,800★ Threshold',
    bonusHeadline: 'Major Bonus Spirit Spike (+38 Tier)',
    description:
      'Reaching 4,800 total Souls invested in Spirit items grants a large jump in Spirit Power, amplifying ability damage, healing, and buff scaling before buying expensive 6,400 Tier 4 items.',
  },
];

export const SPIKE_4800_PRESETS_EN: Spike4800Preset[] = [
  // ===== WEAPON 4.8k =====
  {
    id: 'w-farm-tesla',
    category: 'weapon',
    title: 'Fast Farm & Chain Lightning Core',
    patternLabel: '800 + 800 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Seven / Wraith / Ivy / Infernus / Graves',
    summary:
      'Accelerate early wave and jungle clears with Monster Rounds + Extended Magazine, then rush Tesla Bullets to hit Weapon 4.8k (+46% weapon damage) across 3 slots around 12:00.',
    items: [
      { enName: 'Monster Rounds', slot: 'weapon', cost: 800, note: 'Early wave & neutral clear' },
      { enName: 'Extended Magazine', slot: 'weapon', cost: 800, note: 'Ammo sustain (upgrades later)' },
      { enName: 'Tesla Bullets', slot: 'weapon', cost: 3200, note: 'Chain lightning + 4.8k spike' },
    ],
  },
  {
    id: 'w-fast-2slot',
    category: 'weapon',
    title: 'High Fire-Rate Carry 2-Slot Spike',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Haze / Vyper / Wraith / Silver',
    summary:
      'Hit 4,800 Souls in just 2 item slots, keeping remaining slots open while maximizing mid-game skirmish DPS through stacked fire rate and movement speed.',
    caution:
      'Upgrading Rapid Rounds (800) into Burst Fire keeps your total at 3,200 Souls. Pair Burst Fire with a separate 1,600 item like Swift Striker to reach 4,800.',
    items: [
      { enName: 'Swift Striker', slot: 'weapon', cost: 1600, note: '1,600 fire-rate foundation' },
      { enName: 'Burst Fire', slot: 'weapon', cost: 3200, note: 'On-hit speed + 2-slot 4.8k' },
    ],
  },
  {
    id: 'w-marksman-4800',
    category: 'weapon',
    title: 'Long-Range Marksman & Orb Control',
    patternLabel: '800 + 800 + 1,600 + 1,600 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Vindicta / Holliday / Paradox / Grey Talon',
    summary:
      'Dominate lane orbs and poke early with High-Velocity Rounds + Headshot Booster, then activate the 4.8k spike via Long Range + Kinetic Dash without waiting for a 3,200 purchase.',
    caution:
      'Upgrading High-Velocity Rounds into Opening Rounds sums to only 1,600 Souls. Keep separate items like Long Range and Kinetic Dash to hit an exact 4,800.',
    items: [
      { enName: 'High-Velocity Rounds', slot: 'weapon', cost: 800, note: 'Bullet velocity for orb control' },
      { enName: 'Headshot Booster', slot: 'weapon', cost: 800, note: 'Guaranteed headshot poke' },
      { enName: 'Long Range', slot: 'weapon', cost: 1600, note: '+30% long-range weapon dmg' },
      { enName: 'Kinetic Dash', slot: 'weapon', cost: 1600, note: 'Mobility & fire rate for 4.8k' },
    ],
  },
  {
    id: 'w-antiheal-duel',
    category: 'weapon',
    title: 'Ammo Sustain + Anti-Heal (-55%) 2-Slot Spike',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Warden / Infernus / Mirage / Rat King',
    summary:
      'Strong against heavy sustain comps (Abrams, Lady Geist, Nurse Harrow). Titanic Magazine prevents reloads mid-fight while Toxic Bullets applies bleed and -55% healing reduction to trigger 4.8k.',
    items: [
      { enName: 'Titanic Magazine', slot: 'weapon', cost: 1600, note: 'Huge mag & resistances' },
      { enName: 'Toxic Bullets', slot: 'weapon', cost: 3200, note: 'Bleed + -55% anti-heal' },
    ],
  },

  // ===== VITALITY 4.8k =====
  {
    id: 'v-sustain-dispel',
    category: 'vitality',
    title: 'Early Sustain + Debuff Cleanse Set',
    patternLabel: '800 + 800 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'All Carries / Pushers / Backline DPS',
    summary:
      'Stabilize laning with Extra Health and Healing Rite, then add Dispel Magic for mid-game teamfights to complete Vitality 4.8k (+38% base HP) alongside instant debuff cleansing.',
    items: [
      { enName: 'Extra Health', slot: 'vitality', cost: 800, note: 'Early lane HP buffer' },
      { enName: 'Healing Rite', slot: 'vitality', cost: 800, note: 'Sustain in lane' },
      { enName: 'Dispel Magic', slot: 'vitality', cost: 3200, note: 'Debuff dispel + 4.8k spike' },
    ],
  },
  {
    id: 'v-antiheal-fortitude',
    category: 'vitality',
    title: 'Anti-Sustain + Endless Frontline 2-Slot Spike',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Shiv / Yamato / Billy / Mo & Krill / Celeste',
    summary:
      'Cut enemy healing by 35% and heal on kills with Healbane, then spike with Fortitude for out-of-combat full regen, move speed, and Vitality 4.8k (+38% base HP).',
    caution:
      'Upgrading Extra Health (800) into Fortitude counts for 3,200 Souls total. Pair Fortitude with a separate 1,600 item like Healbane or Battle Vest.',
    items: [
      { enName: 'Healbane', slot: 'vitality', cost: 1600, note: 'Anti-heal & kill sustain' },
      { enName: 'Fortitude', slot: 'vitality', cost: 3200, note: 'Rapid out-of-combat regen + 4.8k' },
    ],
  },
  {
    id: 'v-antigun-warp',
    category: 'vitality',
    title: 'Anti-Gun Mobility & Disengage Set',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Immobile Carries / Supports / Frontline',
    summary:
      'Secure slow resistance and rotation speed with Enduring Speed, then answer gun carries and divers with Metal Skin (or Warp Stone) to unlock the +38% base HP spike.',
    items: [
      { enName: 'Enduring Speed', slot: 'vitality', cost: 1600, note: 'Slow resist & sprint speed' },
      { enName: 'Metal Skin', slot: 'vitality', cost: 3200, note: 'Bullet immunity (or Warp Stone)' },
    ],
  },

  // ===== SPIRIT 4.8k =====
  {
    id: 's-burst-tankbuster',
    category: 'spirit',
    title: 'Burst & Anti-Tank %HP Shred Set',
    patternLabel: '800 + 800 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Lash / Pocket / Deadman Danny / Grey Talon',
    summary:
      'Boost early lane poke and cooldown uptime with Extra Spirit + Extra Charge, then buy Tankbuster (3,200) in a separate slot to ignite Spirit 4.8k (+38 Spirit Power) + %HP burst.',
    caution:
      'Upgrading Mystic Burst (800) into Tankbuster (3,200) counts for 3,200 Souls total. Keep two separate 800 items (e.g., Extra Spirit + Extra Charge) to hit an exact 4,800.',
    items: [
      { enName: 'Extra Spirit', slot: 'spirit', cost: 800, note: 'Early spirit scaling' },
      { enName: 'Extra Charge', slot: 'spirit', cost: 800, note: 'Extra ability charges' },
      { enName: 'Tankbuster', slot: 'spirit', cost: 3200, note: '% max HP burst + 4.8k spike' },
    ],
  },
  {
    id: 's-aoe-initiator',
    category: 'spirit',
    title: 'Expanded AoE & Teamfight Control 2-Slot Spike',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Dynamo / Kelvin / Paige / Lash / The Doorman',
    summary:
      'Combine Improved Spirit with Greater Expansion to unlock +30% ability range/radius alongside Spirit 4.8k (+38 Spirit Power), making AoE ultimates and engages dramatically harder to dodge.',
    items: [
      { enName: 'Improved Spirit', slot: 'spirit', cost: 1600, note: 'Spirit power + regen/speed' },
      { enName: 'Greater Expansion', slot: 'spirit', cost: 3200, note: 'AoE expansion + 4.8k spike' },
    ],
  },
  {
    id: 's-hybrid-quicksilver',
    category: 'spirit',
    title: 'Instant Reload × Ability Fire-Rate Hybrid',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Wraith / Seven / Paradox / Vyper',
    summary:
      'Even gun-focused carries gain huge value from 4,800 Spirit: Quicksilver Reload skips downtime via instant reload while Surge of Power buffs your main skill + fire rate to trigger the 4.8k spike.',
    items: [
      { enName: 'Quicksilver Reload', slot: 'spirit', cost: 1600, note: 'Instant reload on ability cast' },
      { enName: 'Surge of Power', slot: 'spirit', cost: 3200, note: 'Ability + fire-rate buff & 4.8k' },
    ],
  },
  {
    id: 's-catch-decay',
    category: 'spirit',
    title: 'Anti-Mobility + Anti-Heal Catch Combo',
    patternLabel: '1,600 + 3,200 = 4,800',
    totalSouls: 4800,
    targetHeroes: 'Supports / Pickmakers / Burst Mages',
    summary:
      'Counter-oriented 2-slot 4.8k setup: lock down dashes and escapes with Slowing Hex while applying -55% healing reduction and %HP damage via Decay to shut down fed enemy carries solo.',
    items: [
      { enName: 'Slowing Hex', slot: 'spirit', cost: 1600, note: 'Silences movement/blink skills' },
      { enName: 'Decay', slot: 'spirit', cost: 3200, note: '-55% anti-heal + 4.8k spike' },
    ],
  },

  // ===== 9.6k DOUBLE 4.8k HYBRIDS =====
  {
    id: 'h-gun-vital-9600',
    category: 'hybrid',
    title: 'Core M1 Carry 9.6k (Weapon 4.8k + Vitality 4.8k)',
    patternLabel: '9,600 Souls Total (Dual 4.8k in 4 Slots)',
    totalSouls: 9600,
    targetHeroes: 'Haze / Wraith / Vyper / Warden',
    summary:
      'Activate both Weapon (+46% Weapon Dmg) and Vitality (+38% Base HP) spikes in just 4 slots (9,600 Souls), delivering balanced damage, sustain, and CC dispel before transitioning to 6,400 items.',
    items: [
      { enName: 'Swift Striker', slot: 'weapon', cost: 1600, note: 'Weapon 1,600' },
      { enName: 'Burst Fire', slot: 'weapon', cost: 3200, note: 'Weapon 4,800★' },
      { enName: 'Enduring Speed', slot: 'vitality', cost: 1600, note: 'Vitality 1,600' },
      { enName: 'Dispel Magic', slot: 'vitality', cost: 3200, note: 'Vitality 4,800★' },
    ],
  },
  {
    id: 'h-spirit-vital-9600',
    category: 'hybrid',
    title: 'Mage / Frontline Bruiser 9.6k (Spirit 4.8k + Vitality 4.8k)',
    patternLabel: '9,600 Souls Total (Dual 4.8k in 4 Slots)',
    totalSouls: 9600,
    targetHeroes: 'Dynamo / Lash / Lady Geist / Pocket / Kelvin',
    summary:
      'Pair Spirit 4.8k (+38 Spirit Power) teamfight impact with Vitality 4.8k (+38% Base HP) through Healbane + Warp Stone for anti-heal and reliable blink mobility.',
    items: [
      { enName: 'Improved Spirit', slot: 'spirit', cost: 1600, note: 'Spirit 1,600' },
      { enName: 'Greater Expansion', slot: 'spirit', cost: 3200, note: 'Spirit 4,800★' },
      { enName: 'Healbane', slot: 'vitality', cost: 1600, note: 'Vitality 1,600' },
      { enName: 'Warp Stone', slot: 'vitality', cost: 3200, note: 'Vitality 4,800★' },
    ],
  },
  {
    id: 'h-gun-spirit-9600',
    category: 'hybrid',
    title: 'Hybrid DPS 9.6k (Weapon 4.8k + Spirit 4.8k)',
    patternLabel: '9,600 Souls Total (Dual Offense 4.8k in 5 Slots)',
    totalSouls: 9600,
    targetHeroes: 'Seven / Infernus / Wraith / Mirage / Graves',
    summary:
      'Built for heroes scaling off both gun and spirit. Hit Weapon 4.8k via Monster Rounds + Extended Magazine + Tesla Bullets, then stack Spirit 4.8k with Quicksilver Reload + Surge of Power.',
    items: [
      { enName: 'Monster Rounds', slot: 'weapon', cost: 800, note: 'Weapon 800' },
      { enName: 'Extended Magazine', slot: 'weapon', cost: 800, note: 'Weapon 1,600' },
      { enName: 'Tesla Bullets', slot: 'weapon', cost: 3200, note: 'Weapon 4,800★' },
      { enName: 'Quicksilver Reload', slot: 'spirit', cost: 1600, note: 'Spirit 1,600' },
      { enName: 'Surge of Power', slot: 'spirit', cost: 3200, note: 'Spirit 4,800★' },
    ],
  },
];

export function getSpike4800Data(lang: 'ja' | 'en'): {
  categoryBonuses: Spike4800CategoryBonus[];
  presets: Spike4800Preset[];
} {
  if (lang === 'en') {
    return {
      categoryBonuses: SPIKE_4800_CATEGORY_BONUSES_EN,
      presets: SPIKE_4800_PRESETS_EN,
    };
  }
  return {
    categoryBonuses: SPIKE_4800_CATEGORY_BONUSES,
    presets: SPIKE_4800_PRESETS,
  };
}

export interface ItemQuickTooltipInfo {
  jaName: string;
  enName: string;
  tags: ItemPurposeTag[];
  buyTiming: string;
  summary: string;
}

const TOOLTIP_TAG_EN_MAP: Record<ItemPurposeTag, string> = {
  アクティブ: 'Active',
  回復阻害: 'Anti-Heal',
  '回復・吸血': 'Heal / Lifesteal',
  'CC・妨害': 'CC / Disrupt',
  '対銃・物理防御': 'Bullet Resist',
  '対スキル・状態異常': 'Spirit / Debuff',
  '機動力・離脱': 'Mobility / Escape',
  'ファーム・序盤': 'Farm / Early',
  持続DPS: 'Sustained DPS',
  バースト火力: 'Burst Damage',
  味方支援: 'Team Utility',
};

function inferTierFromCost(tier?: number, cost?: number): number {
  if (typeof tier === 'number' && tier >= 1 && tier <= 4) return tier;
  if (typeof cost === 'number' && cost > 0) {
    if (cost <= 800) return 1;
    if (cost <= 1600) return 2;
    if (cost <= 3200) return 3;
    return 4;
  }
  return 1;
}

function normalizeSlotEn(slot?: string): 'Weapon' | 'Vitality' | 'Spirit' | 'Item' {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') return 'Weapon';
  if (s === 'vitality' || s === 'mods_armor') return 'Vitality';
  if (s === 'spirit' || s === 'mods_tech') return 'Spirit';
  return 'Item';
}

function normalizeSlotJa(slot?: string): string {
  const s = (slot || '').toLowerCase();
  if (s === 'weapon' || s === 'mods_weapon') return '武器';
  if (s === 'vitality' || s === 'mods_armor') return 'バイタリティ';
  if (s === 'spirit' || s === 'mods_tech') return 'スピリット';
  return 'アイテム';
}

export function getItemQuickTooltipInfo(params: {
  name: string;
  enName?: string;
  slot?: string;
  tier?: number;
  cost?: number;
  isActive?: boolean;
  lang: 'ja' | 'en';
}): ItemQuickTooltipInfo {
  const rawName = (params.name || '').trim();
  const parenMatch = rawName.match(/\(([^()]+)\)\s*$/);
  const extractedEn = parenMatch && /[A-Za-z]/.test(parenMatch[1]) ? parenMatch[1].trim() : '';
  const extractedJa = parenMatch ? rawName.replace(/\s*\([^()]+\)\s*$/, '').trim() : rawName;

  const enName = (params.enName && params.enName.trim()) || extractedEn || rawName;
  const jaName = extractedJa || enName;
  const brokerHit = lookupBrokerHolidayItem({ name: rawName, enName });
  if (brokerHit) {
    const tags: ItemPurposeTag[] = brokerHit.isActive ? ['アクティブ'] : [];
    const unlockMin = BROKER_TIER_UNLOCK_MIN[brokerHit.tier];
    if (params.lang === 'en') {
      const catchPart = brokerHit.catchEn ? ` Catch: ${brokerHit.catchEn}` : '';
      return {
        jaName: brokerHit.jaName,
        enName: brokerHit.enName,
        summary: `${brokerHit.enSummary} (${brokerHit.statsEn})${catchPart}`,
        buyTiming: `${unlockMin} (Tier ${brokerHit.tier} · Holiday Broker, 0 Souls)`,
        tags,
      };
    }
    const catchPart = brokerHit.catchJa ? ` ※注意: ${brokerHit.catchJa}` : '';
    return {
      jaName: brokerHit.jaName,
      enName: brokerHit.enName,
      summary: `${brokerHit.jaSummary}（${brokerHit.statsJa}）${catchPart}`,
      buyTiming: `${unlockMin}（Tier ${brokerHit.tier} · ブローカー無料枠 / 0ソウル）`,
      tags,
    };
  }
  const key = enName.toLowerCase().trim();
  const curated = CURATED_GUIDE_BY_EN_NAME[key];

  const resolvedTier = inferTierFromCost(params.tier, params.cost);
  const tags: ItemPurposeTag[] = curated?.tags ? [...curated.tags] : [];
  if (params.isActive && !tags.includes('アクティブ')) {
    tags.unshift('アクティブ');
  }

  if (params.lang === 'en') {
    const slotEn = normalizeSlotEn(params.slot);
    const kindEn = params.isActive || tags.includes('アクティブ') ? 'active' : 'passive';
    const buyTiming =
      resolvedTier <= 1
        ? 'Early Lane (0–10m)'
        : resolvedTier === 2
          ? 'Early–Mid Game (8–16m)'
          : resolvedTier === 3
            ? 'Mid Game (14–24m)'
            : 'Late Game (20m+)';

    const tagLabelsEn = tags.map((t) => TOOLTIP_TAG_EN_MAP[t] || '').filter(Boolean);
    const roleHint =
      slotEn === 'Weapon'
        ? 'Scales weapon output, ammo flow, or objective DPS.'
        : slotEn === 'Vitality'
          ? 'Adds survivability, sustain, or defensive counter coverage.'
          : slotEn === 'Spirit'
            ? 'Enhances ability scaling, cooldown flow, or control utility.'
            : 'Provides specialized combat or utility value for this slot.';

    const summary =
      tagLabelsEn.length > 0
        ? `Tier ${resolvedTier} ${slotEn} ${kindEn} item focused on ${tagLabelsEn.join(' / ')}. ${roleHint}`
        : `Tier ${resolvedTier} ${slotEn} ${kindEn} item. ${roleHint}`;

    return {
      jaName,
      enName,
      tags,
      buyTiming,
      summary,
    };
  }

  const slotJa = normalizeSlotJa(params.slot);
  const kindJa = params.isActive || tags.includes('アクティブ') ? 'アクティブ' : 'パッシブ';
  const fallbackTiming =
    resolvedTier <= 1
      ? '序盤レーン (0〜10分)'
      : resolvedTier === 2
        ? '序盤〜中盤 (8〜16分)'
        : resolvedTier === 3
          ? '中盤スパイク (14〜24分)'
          : '終盤コア (20分以降)';
  const fallbackSummary =
    resolvedTier <= 1
      ? `${slotJa}のTier ${resolvedTier}（${kindJa}）枠。序盤のテンポ補強に適し、終盤は上位枠への強化・入れ替え候補です。`
      : resolvedTier === 2
        ? `${slotJa}のTier ${resolvedTier}（${kindJa}）枠。中盤までの攻防を支える繋ぎ装備です。`
        : `${slotJa}のTier ${resolvedTier}（${kindJa}）枠。終盤戦まで主軸として機能するコア装備です。`;

  return {
    jaName,
    enName,
    tags,
    buyTiming: curated?.buyTiming || fallbackTiming,
    summary: curated?.commentary || fallbackSummary,
  };
}

