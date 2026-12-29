/**
 * Hand-written part of the hero guide: what each hero is good at and how to play it.
 * Based on the ability descriptions in the game data. Numbers live in heroGuideStats.ts, so
 * that only the generated file changes after a balance patch; re-read this one when a kit changes.
 */
export type Bilingual = readonly [ja: string, en: string];

export interface HeroGuideText {
  tagline: Bilingual;
  strengths: readonly [Bilingual, Bilingual, Bilingual];
  weaknesses: readonly [Bilingual, Bilingual];
  plan: { lane: Bilingual; mid: Bilingual; late: Bilingual };
}

export const HERO_GUIDE_TEXT: Record<number, HeroGuideText> = {
  1: { // Infernus
    tagline: ['燃やして追いかけ、逃がさない銃キャリー', 'A gun carry who sets targets on fire and runs them down'],
    strengths: [
      ['銃を当て続けるだけで「アフターバーン」が燃え、撃つのをやめた後もダメージが続く', 'Keep hitting shots and Afterburn keeps ticking even after you stop firing'],
      ['「フレイムダッシュ」が速く、追うのも逃げるのも得意', 'Flame Dash is fast enough to both chase and escape'],
      ['「ナパーム」は5APで敵の回復を減らすので、回復の多い相手にも強い', 'Napalm cuts enemy healing at 5AP, so sustain-heavy foes suffer'],
    ],
    weaknesses: [
      ['燃え切るまで時間がかかり、一瞬で倒される撃ち合いは苦手', 'The burn needs time, so instant burst beats you'],
      ['ウルトは爆発まで間があり、見てから離れられやすい', 'The ultimate has a delay that alert enemies walk out of'],
    ],
    plan: {
      lane: ['少しずつ撃って燃やし、火が消える前にまた1発当てて燃焼を延ばす', 'Tag enemies to light them, then land another shot before the burn ends to extend it'],
      mid: ['「フレイムダッシュ」でウェーブを燃やしながら移動し、孤立した敵を追う', 'Burn waves with Flame Dash as you rotate, then chase anyone alone'],
      late: ['先に「コンカッシブ・コンバスチョン」を使ってからダッシュで飛び込むと、爆発を当てやすい', 'Cast Concussive Combustion first, then dash in so the blast lands'],
    },
  },
  2: { // Seven
    tagline: ['集団戦もウェーブも雷でまとめて焼く範囲アタッカー', 'An area attacker who fries whole teams and waves with lightning'],
    strengths: [
      ['「パワーサージ」の電撃が近くの敵へ跳ね、ウェーブと中立を速く片付けられる', 'Power Surge shocks jump between targets, so waves and camps die fast'],
      ['「スタティックチャージ」は対象を選ぶだけで、少し後に周りごとスタンさせる', 'Static Charge is point-and-click and stuns everyone near the target'],
      ['「ストームクラウド」は広い範囲に攻撃し続け、敵をその場から追い出せる', 'Storm Cloud covers a huge area and forces enemies to leave'],
    ],
    weaknesses: [
      ['ウルト中は空中で動きが遅く、スタンで止められやすい', 'You float slowly during the ultimate and stuns end it'],
      ['壁の裏に隠れた敵にはウルトが当たらない', 'The ultimate does nothing to enemies behind cover'],
    ],
    plan: {
      lane: ['ウェーブと敵が重なる向きに「ライトニングボール」を流し、同時に削る', 'Send Lightning Ball through the wave and the enemy at once'],
      mid: ['ウェーブと中立を速く回ってソウルを稼ぎ、装備が揃ったら集団戦へ', 'Farm waves and camps quickly, then join fights once your items are done'],
      late: ['敵がスタンを使った後に「ストームクラウド」。先に使うと止められる', 'Use Storm Cloud after enemy stuns are spent, not before'],
    },
  },
  3: { // Vindicta
    tagline: ['空から撃ち、弱った敵を遠距離で仕留めるスナイパー', 'A sniper who shoots from the sky and finishes wounded targets from afar'],
    strengths: [
      ['「フライト」で高所から撃てるので、近接の相手に触られにくい', 'Flight lets you shoot from above, out of reach of melee heroes'],
      ['「アサシネイト」はHP半分以下の敵に追加ダメージ。逃げる敵を倒せる', 'Assassinate hits harder below half health and catches runners'],
      ['「クロウ・ファミリア」は残りHPに応じて削るので、硬い敵にも効く', 'Crow Familiar scales with current health, so it hurts tanks'],
    ],
    weaknesses: [
      ['体力が低く、飛んでいる間は隠れる場所がない', 'You are fragile and have no cover while flying'],
      ['近づかれて捕まると逃げる手段が少ない', 'Once someone reaches you, there are few ways out'],
    ],
    plan: {
      lane: ['「クロウ・ファミリア」と銃で削り、敵がHPを保てない状態にする', 'Poke with Crow Familiar and your gun so they can never stay healthy'],
      mid: ['味方の戦いを遠くから見て、HPが半分を切った敵を「アサシネイト」', 'Watch fights from a distance and Assassinate anyone under half health'],
      late: ['先頭に立たず、味方の後ろか横から撃つ。飛ぶのは敵の足止め技を見てから', 'Shoot from behind or beside your team and fly only after their lockdown is used'],
    },
  },
  4: { // Lady Geist
    tagline: ['自分のHPを払って攻め、敵から吸って取り返す', 'Spends her own health to attack, then drains it back'],
    strengths: [
      ['「エッセンスボム」で広い範囲を何度も削れる', 'Essence Bomb hits a wide area again and again'],
      ['「ライフドレイン」で回復しながら、撃つことも他のスキルも使える', 'Life Drain heals you while you keep shooting and casting'],
      ['「ソウルエクスチェンジ」で負けている1対1をHPごとひっくり返せる', 'Soul Exchange flips a losing duel by swapping health'],
    ],
    weaknesses: [
      ['足が遅く、逃げるためのスキルがない', 'You are slow and have no escape ability'],
      ['回復を減らすアイテムを積まれると、払ったHPを取り返せない', 'Anti-heal items stop you from winning back the health you spend'],
    ],
    plan: {
      lane: ['「エッセンスボム」で削り、減った分は「ライフドレイン」で戻す', 'Trade with Essence Bomb and refill with Life Drain'],
      mid: ['固まった敵に「マリス」で与ダメージを上げてからボムを重ねる', 'Raise your damage with Malice, then drop bombs on grouped enemies'],
      late: ['HPが少ないときこそ、HPの多い敵に「ソウルエクスチェンジ」。早く使いすぎない', 'Save Soul Exchange for when you are low and the target is healthy'],
    },
  },
  6: { // Abrams
    tagline: ['前に出て殴り合い、壁に押し付けて止めるタンク', 'A tank who brawls up front and pins enemies to walls'],
    strengths: [
      ['「インファーナル・レジリエンス」で受けたダメージの一部を回復し、粘れる', 'Infernal Resilience heals back part of the damage you take'],
      ['「ショルダーチャージ」で壁に当てるとスタン。戦いのきっかけを作れる', 'Shoulder Charge stuns on a wall hit and starts fights'],
      ['「サイフォンライフ」で囲まれているときほど回復できる', 'Siphon Life heals more the more enemies surround you'],
    ],
    weaknesses: [
      ['射程が短く、距離を取って撃つ相手には近づくまで何もできない', 'Short range means kiting heroes hurt you before you arrive'],
      ['回復を減らされると急に脆くなる', 'You become much softer once your healing is reduced'],
    ],
    plan: {
      lane: ['壁の近くにいる敵を狙って突進。近接攻撃とのセットで一気に減らす', 'Charge enemies standing near walls and follow with melee'],
      mid: ['「サイズミックインパクト」で上から入り、味方が撃つ時間を作る', 'Drop in with Seismic Impact and buy your team time to shoot'],
      late: ['敵のキャリーに張り付いて撃たせない。味方がついて来ているかを先に確認', 'Sit on the enemy carry, but check your team is following first'],
    },
  },
  7: { // Wraith
    tagline: ['1対1で相手を持ち上げて溶かす銃キャリー', 'A duelist gun carry who lifts one target and melts it'],
    strengths: [
      ['「テレキネシス」で1人を持ち上げ、逃げる前に撃ち切れる', 'Telekinesis lifts one enemy so you can unload before they run'],
      ['「フルオート」で連射が上がり、敵にもタワーにも火力が出る', 'Full Auto boosts fire rate against heroes and objectives alike'],
      ['「プロジェクトマインド」のワープで、攻めた後に安全な場所へ戻れる', 'Project Mind teleports you out after you attack'],
    ],
    weaknesses: [
      ['体力が低く、2人以上に狙われると持たない', 'Fragile, and loses quickly when two or more focus you'],
      ['火力をアイテムに頼るので、ソウルで遅れると仕事が減る', 'Your damage depends on items, so falling behind in souls hurts'],
    ],
    plan: {
      lane: ['撃ってカードを溜め、「カードトリック」で削りながらラストヒットを取る', 'Build cards by shooting, poke with Card Trick and take last hits'],
      mid: ['サイドのウェーブを押してタワーを削る。敵が複数来たらワープで離脱', 'Push side waves and hit objectives, then teleport when several enemies come'],
      late: ['孤立したキャリーに「テレキネシス」→「フルオート」。乱戦の真ん中には入らない', 'Use Telekinesis into Full Auto on an isolated carry and stay out of the middle'],
    },
  },
  8: { // McGinnis
    tagline: ['タレットと壁で陣地を作り、そこで勝つ', 'Builds a fortress of turrets and walls and wins inside it'],
    strengths: [
      ['「ミニタレット」が代わりに撃ってくれるので、有利な場所を守りやすい', 'Mini Turrets shoot for you and hold good ground'],
      ['「メディシナル・スペクター」で味方をまとめて回復できる', 'Medicinal Specter heals the whole group'],
      ['「スペクトラルウォール」で敵チームを2つに分けられる', 'Spectral Wall splits the enemy team in two'],
    ],
    weaknesses: [
      ['足が遅く、置いた陣地から離れると弱い', 'You are slow and weak away from your setup'],
      ['「ヘビーバラージ」は場所を狙うので、動ける敵には避けられる', 'Heavy Barrage targets a spot, so mobile enemies leave it'],
    ],
    plan: {
      lane: ['タレットは敵が近づきにくい場所に置き、撃ち合いを2対1の形にする', 'Place turrets where enemies cannot reach easily so every trade is two on one'],
      mid: ['オブジェクトの周りに先にタレットを置き、敵を待つ形を作る', 'Set turrets around an objective first and make them come to you'],
      late: ['壁で後ろの敵を切り離し、前に残った敵を「ヘビーバラージ」で倒す', 'Wall off the backline and Heavy Barrage whoever is left in front'],
    },
  },
  10: { // Paradox
    tagline: ['敵と位置を入れ替え、味方の真ん中へ連れてくる', 'Swaps places with an enemy and drops them into your team'],
    strengths: [
      ['「パラドキシカル・スワップ」で遠くの1人を味方の中へ引きずり出せる', 'Paradoxical Swap pulls one distant enemy into your team'],
      ['「タイムウォール」が敵の弾を止め、味方の弾を強くする', 'Time Wall stops enemy bullets and strengthens yours'],
      ['「キネティック・カービン」は止めて撃つ一撃で、遠くから先手を取れる', 'Kinetic Carbine freezes the target and lets you strike first from range'],
    ],
    weaknesses: [
      ['スワップで自分も敵の中へ行くので、使う場所を間違えると自分が死ぬ', 'The swap puts you among enemies, so a bad one kills you'],
      ['スキルを当てる腕前が必要で、外すと火力が出ない', 'You need to land skillshots; misses leave you with little damage'],
    ],
    plan: {
      lane: ['「キネティック・カービン」を溜めて当て、止まったところを撃つ', 'Charge Kinetic Carbine, land it and shoot while they are frozen'],
      mid: ['味方が近くにいるときにスワップ。1人減らしてからオブジェクトへ', 'Swap when teammates are close, then take an objective with the numbers'],
      late: ['「タイムウォール」で味方を守りながら、敵のキャリーをスワップで引き出す', 'Protect your team with Time Wall and swap out the enemy carry'],
    },
  },
  11: { // Dynamo
    tagline: ['ウルト1回で集団戦を決めるサポート', 'A support whose one ultimate can decide a team fight'],
    strengths: [
      ['「シンギュラリティ」で周りの敵をまとめて吸い寄せて止める', 'Singularity pulls in and stuns everyone around you'],
      ['「リジュベネイティング・オーロラ」で味方ごと回復できる', 'Rejuvenating Aurora heals you and nearby allies'],
      ['「クァンタム・エンタングルメント」で一瞬消えて、危険な技を避けられる', 'Quantum Entanglement makes you untargetable for a moment'],
    ],
    weaknesses: [
      ['ウルトは詠唱中に止められると終わる', 'The ultimate ends if you are interrupted while channeling'],
      ['1人で敵を倒す力は低く、味方がついて来ないと活きない', 'You kill little alone and need teammates to follow up'],
    ],
    plan: {
      lane: ['「キネティックパルス」で打ち上げ、相方と一緒に撃つ', 'Knock them up with Kinetic Pulse and shoot together with your partner'],
      mid: ['味方と固まって動き、回復で戦える時間を延ばす', 'Stay with teammates and let your healing stretch every fight'],
      late: ['横や上から入って2人以上に「シンギュラリティ」。正面から歩かない', 'Enter from the side or above and catch two or more with Singularity'],
    },
  },
  12: { // Kelvin
    tagline: ['凍らせて足を止め、氷のドームで戦場を切り分ける', 'Slows enemies with ice and splits fights with a dome'],
    strengths: [
      ['「フロストグレネード」が敵へのダメージと味方の回復を同時にこなす', 'Frost Grenade damages enemies and heals allies at once'],
      ['「アイスパス」で高い所にも速く移動でき、合流も撤退も早い', 'Ice Path gives fast travel, even upward, for joining or leaving'],
      ['「フローズンシェルター」で味方を守り、敵を分断できる', 'Frozen Shelter protects allies and divides the enemy team'],
    ],
    weaknesses: [
      ['ドームは敵を助けてしまうこともあり、置く場所が難しい', 'A badly placed dome can save the enemy instead'],
      ['「アークティックビーム」中は足が遅く、狙われやすい', 'You move slowly while using Arctic Beam and are easy to hit'],
    ],
    plan: {
      lane: ['グレネードを敵と相方の両方に当て、削りと回復を同時に取る', 'Hit both the enemy and your partner with grenades'],
      mid: ['「アイスパス」で素早く別レーンへ行き、人数の多い戦いを作る', 'Use Ice Path to reach other lanes and create number advantages'],
      late: ['敵の1〜2人だけを味方と一緒にドームへ閉じ込めて倒す', 'Trap one or two enemies inside the dome with your team'],
    },
  },
  13: { // Haze
    tagline: ['姿を消して近づき、1人を撃ち抜く銃アサシン', 'A gun assassin who sneaks up and shreds one target'],
    strengths: [
      ['同じ敵に当て続けるほど「フィクセーション」で弾が痛くなる', 'Fixation makes every hit on the same target hurt more'],
      ['「スモークボム」で見えなくなり、奇襲も逃走もできる', 'Smoke Bomb hides you for ambushes and escapes'],
      ['「バレットダンス」は周りの敵を自動で撃つので、固まった敵に強い', 'Bullet Dance auto-hits everyone nearby, punishing groups'],
    ],
    weaknesses: [
      ['体力が低く、先に見つかると弱い', 'Fragile and weak when spotted first'],
      ['火力のほとんどが銃なので、銃の防御を積まれると止まる', 'Nearly all your damage is bullets, so bullet resistance shuts you down'],
    ],
    plan: {
      lane: ['「スリープダガー」で眠らせ、近づいてから撃ち始める', 'Land Sleep Dagger, walk up, then start shooting'],
      mid: ['中立とウェーブを回りつつ、1人で歩いている敵を後ろから狙う', 'Farm camps and waves, and jump anyone walking alone from behind'],
      late: ['最初に入らない。敵が主要スキルを使ってから「バレットダンス」で飛び込む', 'Never go first; use Bullet Dance after key enemy abilities are gone'],
    },
  },
  14: { // Holliday
    tagline: ['打ち上げた敵をヘッドショットで撃ち抜く技巧派', 'A trick shooter who pops enemies up and lands headshots'],
    strengths: [
      ['「クラックショット」のヘッドショットが痛く、距離で弱くならない', 'Crackshot headshots hit hard at any range'],
      ['「バウンスパッド」で素早く飛び込み、味方も運べる', 'Bounce Pad launches you and your allies into position'],
      ['「スピリットラッソ」で1人を捕まえて味方の方へ引っ張れる', 'Spirit Lasso grabs one enemy and drags them to your team'],
    ],
    weaknesses: [
      ['頭に当て続ける腕前が必要', 'You must land headshots consistently'],
      ['ラッソの射程まで近づくので、捕まえた後に囲まれやすい', 'Lasso needs close range, so you can get surrounded'],
    ],
    plan: {
      lane: ['クリープの頭でも「クラックショット」の待ち時間は縮む。溜まったら敵の頭へ', 'Headshot troopers to refresh Crackshot, then use it on the enemy'],
      mid: ['樽を置いて撃ち、浮いた敵を狙う。レーン間はパッドで移動', 'Shoot your kegs to pop enemies up, and travel with Bounce Pad'],
      late: ['パッドで飛び込んで「スピリットラッソ」。引っ張る先は必ず味方の方へ', 'Bounce in, Lasso a carry and always pull toward your team'],
    },
  },
  15: { // Bebop
    tagline: ['フックで1人を引っ張り、そのまま倒す', 'Hooks one enemy in and kills them on arrival'],
    strengths: [
      ['「グラップルアーム」で遠くの敵を引き寄せ、不利な位置に立たせる', 'Grapple Arm drags a distant enemy out of position'],
      ['「スティッキーボム」は敵に当てるほどダメージが永続で伸びる', 'Sticky Bomb gains permanent damage as it hits heroes'],
      ['フック→アッパー→ボムで、1人に大ダメージを出せる', 'Hook, uppercut and bomb chain into heavy single-target damage'],
    ],
    weaknesses: [
      ['フックを外すと、しばらくきっかけを作れない', 'Miss the hook and you have no way in for a while'],
      ['足が遅く、近づかれたときに逃げにくい', 'Slow, with few ways to escape'],
    ],
    plan: {
      lane: ['敵がクリープから離れた瞬間にフック。間にクリープがいると当たらない', 'Hook when no trooper stands between you; it grabs the first thing hit'],
      mid: ['曲がり角や高所の陰からフックを狙い、人数有利を作る', 'Hook from corners and high ground to win the numbers'],
      late: ['敵のキャリーを引っ張るか、危ない味方をフックで助ける', 'Pull their carry in, or hook an ally to safety'],
    },
  },
  16: { // Calico
    tagline: ['横から入って一気に削り、影に消える', 'Strikes from the flank and vanishes into shadow'],
    strengths: [
      ['「グルームボム」と「リーピングスラッシュ」で短時間に大きく削れる', 'Gloom Bombs and Leaping Slash deal heavy damage quickly'],
      ['「アヴァ」で速く動け、ミニマップにも映らない', 'Ava form is fast and hidden from the minimap'],
      ['「リターン・トゥ・シャドウズ」で狙われなくなり、逃げ切れる', 'Return to Shadows makes you untargetable'],
    ],
    weaknesses: [
      ['射程が短く、近づけないと何もできない', 'Short range; you do nothing if you cannot get close'],
      ['敵を止める技がないので、狙った相手に逃げられやすい', 'You have no hard stop, so targets can run'],
    ],
    plan: {
      lane: ['ボムを当ててからスラッシュ。当たれば少し回復して戻れる', 'Land bombs, then slash; hitting a hero heals you a little'],
      mid: ['「アヴァ」で横へ回り、HPの減った敵を狙う', 'Circle around in Ava form and pick off wounded enemies'],
      late: ['正面の撃ち合いは避け、後ろの柔らかい敵へ。ウルトは帰り道に残す', 'Skip the front line, hit soft targets and save the ultimate to leave'],
    },
  },
  17: { // Grey Talon
    tagline: ['届かない距離から矢を通し、フクロウで仕留める', 'Lands arrows from out of reach and finishes with an owl'],
    strengths: [
      ['「チャージショット」は敵を貫き、遠くから大きく削れる', 'Charged Shot pierces and deals big damage at long range'],
      ['「スピリットスネア」は踏んだ敵のスキルも銃もアイテムも封じる', 'Spirit Snare blocks abilities, guns and items of whoever steps in'],
      ['「ガイデッドオウル」で倒すたびにスピリットが永続で伸びる', 'Guided Owl kills grant permanent Spirit Power'],
    ],
    weaknesses: [
      ['体力が低く、近づかれると弱い', 'Fragile once enemies close in'],
      ['当てるのが難しい技が多く、外すと火力が出ない', 'Most damage is skillshots, and misses cost you'],
    ],
    plan: {
      lane: ['クリープごと貫く向きに「チャージショット」。罠は自分の足元の守りに', 'Fire Charged Shot through the wave and keep the trap near yourself'],
      mid: ['細い道やオブジェクト前に罠を置き、かかった敵へ矢を集める', 'Trap narrow paths and objectives, then punish whoever is caught'],
      late: ['弱った敵を「ガイデッドオウル」で確実に倒して、火力を積み上げる', 'Finish wounded enemies with the owl to keep stacking Spirit'],
    },
  },
  18: { // Mo & Krill
    tagline: ['地面から現れ、1人をつかんで離さないタンク', 'A tank who bursts from the ground and holds one enemy down'],
    strengths: [
      ['「バロウ」で硬いまま速く近づける', 'Burrow brings you in fast and well protected'],
      ['「コンボ」で1人を長く止め、味方が撃つ時間を作る', 'Combo holds one enemy still while your team shoots'],
      ['「サンドブラスト」で敵の銃を使えなくする', 'Sand Blast disarms enemies'],
    ],
    weaknesses: [
      ['遠くの敵への攻撃手段が弱い', 'You offer little at range'],
      ['「コンボ」中は自分も動けず、スタンで止められる', 'You are stuck during Combo and stuns break it'],
    ],
    plan: {
      lane: ['「スコーン」でHPを保ち、敵が前に出たら「バロウ」で近づく', 'Stay healthy with Scorn and burrow in when they overstep'],
      mid: ['別レーンへ「バロウ」で奇襲。「コンボ」で倒すと最大HPが永続で増える', 'Gank with Burrow; Combo kills permanently raise your max health'],
      late: ['敵のキャリーを「コンボ」で止める。銃の強い相手には「サンドブラスト」', 'Combo their carry and Sand Blast gun heroes'],
    },
  },
  19: { // Shiv
    tagline: ['出血で弱らせ、低HPの敵を次々と処刑する', 'Bleeds enemies low, then executes them one after another'],
    strengths: [
      ['「セレイテッドナイフ」の出血を重ね、近づく前に削れる', 'Stack Serrated Knives to wear enemies down before you commit'],
      ['「ブラッドレティング」が被ダメージを後回しにし、一部を消せる', 'Bloodletting delays incoming damage and clears part of it'],
      ['「キリングブロー」はHPが減った敵を一撃で倒す', 'Killing Blow executes low-health enemies'],
    ],
    weaknesses: [
      ['後回しにしたダメージは残るので、引き際を間違えると倒れる', 'Deferred damage still comes, so late retreats kill you'],
      ['HPが満タンの敵にいきなり飛び込んでも倒し切れない', 'Diving a full-health target rarely works'],
    ],
    plan: {
      lane: ['ナイフを重ねて削り、「スライス＆ダイス」で出入りする', 'Stack knives, then dash in and out with Slice and Dice'],
      mid: ['HPの減った敵を探して動く。倒したら次の獲物へ', 'Look for wounded enemies and move to the next one after each kill'],
      late: ['味方が削るのを待って横から入る。処刑圏内の敵から順に狙う', 'Let your team soften them, then flank and execute whoever is low'],
    },
  },
  20: { // Ivy
    tagline: ['味方1人と組んで2人分以上に強くする相棒役', 'Teams up with one ally and makes both stronger'],
    strengths: [
      ['「クズ・コネクション」で味方と自分を同時に強化し、回復も分け合う', 'Kudzu Connection buffs you and an ally and shares healing'],
      ['「ストーンフォーム」で固まって身を守り、着地でスタン', 'Stone Form protects you and stuns on landing'],
      ['「エアドロップ」で味方を運び、奇襲も救助もできる', 'Air Drop carries an ally in or out of danger'],
    ],
    weaknesses: [
      ['1人だと強化が半分になり、力を出しにくい', 'Alone, your buffs are halved'],
      ['「エアドロップ」中は味方が攻撃できず、運ぶ先を間違えると共倒れ', 'A carried ally cannot attack, so a bad drop loses both of you'],
    ],
    plan: {
      lane: ['相方とつながる距離を保ち、2人同時に撃って押し切る', 'Stay linked with your partner and shoot together'],
      mid: ['銃の強い味方と一緒に動き、オブジェクトを速く壊す', 'Pair with a gun carry and take objectives fast'],
      late: ['「ストーンフォーム」でキャリーを狙う敵を止める。攻めは味方を運んで上から', 'Stop divers with Stone Form, or drop your carry in from above'],
    },
  },
  25: { // Warden
    tagline: ['捕まえて弱らせ、正面から押しつぶす', 'Traps and weakens enemies, then crushes them head-on'],
    strengths: [
      ['「バインディングワード」は対象を選ぶだけ。逃げなければ動けなくなる', 'Binding Word is point-and-click and roots anyone who stays'],
      ['「アルケミカルフラスコ」で敵の銃の威力と足を落とせる', 'Alchemical Flask cuts enemy gun damage and speed'],
      ['「ラストスタンド」は硬くなりながら周りを削って回復する', 'Last Stand makes you tough while draining everyone nearby'],
    ],
    weaknesses: [
      ['「ラストスタンド」は溜めが長く、始まる前に離れられる', 'Last Stand charges slowly, so enemies can back off'],
      ['離れて戦う敵には仕事がしにくい', 'Enemies who keep their distance are hard to reach'],
    ],
    plan: {
      lane: ['「アルケミカルフラスコ」を当ててから撃ち合う。相手の弾が弱くなり有利に交換できる', 'Trade after landing a flask, while their gun is weakened'],
      mid: ['「バインディングワード」で1人を捕まえ、味方と倒して次のオブジェクトへ', 'Catch one enemy with Binding Word, kill them and take an objective'],
      late: ['「ウィルパワー」で近づき、敵の真ん中で「ラストスタンド」', 'Walk in with Willpower and Last Stand in the middle of them'],
    },
  },
  27: { // Yamato
    tagline: ['一太刀を溜めて切り込み、変身して暴れる剣士', 'A swordswoman who charges one big cut, then transforms'],
    strengths: [
      ['「パワースラッシュ」を溜め切ると、1発で大きく削れる', 'A full Power Slash takes a big chunk in one hit'],
      ['「フライングスラッシュ」で敵のところへ一気に飛べる', 'Flying Slash reels you straight to an enemy'],
      ['「シャドウ・トランスフォーメーション」中は状態異常が効かず、スキルも速く回る', 'Shadow Transformation ignores debuffs and speeds up your abilities'],
    ],
    weaknesses: [
      ['ウルトがないときに飛び込むと、止められて倒される', 'Diving without the ultimate gets you locked down'],
      ['射程が短く、入った後の逃げ道が少ない', 'Short range, with few ways out after you commit'],
    ],
    plan: {
      lane: ['物陰で「パワースラッシュ」を溜めて当て、「クリムゾンスラッシュ」で回復', 'Charge Power Slash behind cover, then heal with Crimson Slash'],
      mid: ['HPの減った1人に飛びつく。人数差がある戦いだけを選ぶ', 'Jump a wounded target and pick only fights you outnumber'],
      late: ['先にスキルを使い切ってから変身。変身で全部もう一度使える', 'Spend your abilities first, then transform to refresh them all'],
    },
  },
  31: { // Lash
    tagline: ['上空から落ちて、敵チームごと叩きつける', 'Drops from the sky and slams the whole enemy team'],
    strengths: [
      ['高い所から使うほど「グラウンドストライク」が痛い', 'Ground Strike hits harder the higher you start'],
      ['「グラップル」で移動が速く、高所にもすぐ上がれる', 'Grapple gives fast movement and easy height'],
      ['「デススラム」は複数の敵を同時に持ち上げて叩きつける', 'Death Slam lifts and slams several enemies at once'],
    ],
    weaknesses: [
      ['高さがない場所だと火力が落ちる', 'You lose damage without height'],
      ['「デススラム」は狙う間に物陰へ隠れられると外れる', 'Enemies can break Death Slam by hiding behind cover'],
    ],
    plan: {
      lane: ['「グラップル」で上がり、「グラウンドストライク」で落ちて「フロッグ」で回復', 'Grapple up, Ground Strike down, then heal with Flog'],
      mid: ['高さと速さを使って別レーンへ奇襲する', 'Use your speed and height to gank other lanes'],
      late: ['屋根の上など見えにくい場所から入り、2人以上に「デススラム」', 'Start from a rooftop and catch two or more with Death Slam'],
    },
  },
  35: { // Viscous
    tagline: ['味方をキューブで守り、自分は転がって暴れる', 'Saves allies with a cube and rolls through enemies'],
    strengths: [
      ['「ザ・キューブ」で自分も味方も一時的にダメージを防げる', 'The Cube shields you or an ally from damage'],
      ['「グーボール」は硬いまま転がり、当たった敵をスタンさせる', 'Goo Ball is tough and stuns whoever it hits'],
      ['「パドルパンチ」は離れた場所に出せて、逃げる敵も止められる', 'Puddle Punch appears at range and stops runners'],
    ],
    weaknesses: [
      ['「パドルパンチ」はパリィされる', 'Puddle Punch can be parried'],
      ['キューブの中では何もできないので、使う時を間違えると味方の邪魔になる', 'A cubed ally cannot act, so bad timing hurts them'],
    ],
    plan: {
      lane: ['「スプラッター」で削りながら足を遅くし、銃で追撃', 'Slow and poke with Splatter, then follow with your gun'],
      mid: ['壁や狭い道のある場所で「グーボール」。跳ね返って何度も当たる', 'Roll in tight spaces where Goo Ball bounces back into enemies'],
      late: ['狙われている味方に「ザ・キューブ」。1人救うだけで集団戦が変わる', 'Cube the ally being focused; one save can turn the fight'],
    },
  },
  50: { // Pocket
    tagline: ['後衛に忍び込み、周りをまとめて削って消える', 'Slips into the backline, damages everyone and disappears'],
    strengths: [
      ['「アフリクション」で周りの敵全員のHPを大きく減らせる', 'Affliction drains everyone around you'],
      ['「バラージ」は当てるほど自分の与ダメージが上がる', 'Barrage raises your damage with every hit'],
      ['「フライングクローク」と「エンチャンターズ・サッチェル」で危険な技を避けられる', 'Flying Cloak and the satchel let you dodge dangerous abilities'],
    ],
    weaknesses: [
      ['体力が低く、逃げる技を使った後は脆い', 'Fragile once your escapes are used'],
      ['「アフリクション」だけでは倒せず、とどめが必要', 'Affliction cannot kill by itself'],
    ],
    plan: {
      lane: ['「バラージ」を当てて足を遅くし、近づいてショットガン', 'Slow them with Barrage, then close in with the shotgun'],
      mid: ['マントで横から入り、1周分のスキルを使ったら離れる', 'Cloak in from the side, use everything once and leave'],
      late: ['敵が固まったら「アフリクション」。味方が攻めるのと同時に使う', 'Use Affliction on a group just as your team goes in'],
    },
  },
  52: { // Mirage
    tagline: ['印を重ねて撃ち、地図のどこへでも飛んでいく', 'Stacks marks with his gun and travels anywhere on the map'],
    strengths: [
      ['「ジンズマーク」は撃つほど重なり、まとめて大きなダメージになる', "Djinn's Mark stacks as you shoot and pays out in one burst"],
      ['「トラベラー」で別レーンの戦いにすぐ参加できる', 'Traveler joins fights in any lane'],
      ['「ダストデビル」で敵を浮かせ、その間は攻撃を受けない', 'Dust Devil lifts enemies and protects you while it lasts'],
    ],
    weaknesses: [
      ['火力が出るまでに、当て続ける時間がいる', 'Your damage needs time and steady aim'],
      ['「トラベラー」は待ち時間中に攻撃されると止まる', 'Traveler is interrupted if you take damage while waiting'],
    ],
    plan: {
      lane: ['「ファイアスカラベ」で相手の火力を下げ、撃って印を重ねる', 'Weaken them with Fire Scarabs and build marks'],
      mid: ['サイドを押しながら地図を見て、戦いが始まったら「トラベラー」で参加', 'Push a side lane, watch the map and Travel into fights'],
      late: ['味方の後ろから撃ち、寄ってきた敵は「ダストデビル」でかわす', 'Shoot from behind your team and Dust Devil away from divers'],
    },
  },
  58: { // Vyper
    tagline: ['滑りながら撃ち続ける、近距離の銃キャリー', 'A close-range gun carry who shoots while sliding'],
    strengths: [
      ['「スリザー」で長く滑れ、撃ちながら避けられる', 'Slither gives long slides so you dodge while shooting'],
      ['「リーサルヴェノム」はHPの減った敵ほど痛い', 'Lethal Venom hurts more the lower the target is'],
      ['連射が速く、敵にもタワーにも火力が出る', 'Your fire rate shreds heroes and objectives'],
    ],
    weaknesses: [
      ['近い距離でないと力が出ず、体力も低い', 'You need to be close and you are fragile'],
      ['銃の防御や連射を下げる効果に弱い', 'Bullet resistance and fire-rate slows hurt you a lot'],
    ],
    plan: {
      lane: ['「スクリュージャブ・ダガー」を重ねて足を遅くし、滑りながら近づく', 'Stack daggers to slow them and slide in'],
      mid: ['坂や階段を使って横から入り、1人を素早く倒す', 'Use slopes to flank and delete one target'],
      late: ['「ペトリファイング・ボラ」で敵を固め、残りの敵から倒す。固めた敵は無敵', 'Petrify one enemy and kill the others; petrified targets cannot be damaged'],
    },
  },
  60: { // Sinclair
    tagline: ['敵のウルトを盗み、ウサギに変えて惑わす', 'Steals enemy ultimates and turns people into rabbits'],
    strengths: [
      ['「ヴェクシングボルト」は曲げられ、飛ぶほど痛くなる', 'Vexing Bolt can be redirected and grows stronger as it flies'],
      ['「ラビットヘックス」は範囲内の敵の行動をほぼ封じ、受けるダメージも増やす', 'Rabbit Hex stops most actions and increases damage taken'],
      ['「オーディエンス・パーティシペーション」で、敵の一番強いウルトを使える', "Audience Participation lets you use the enemy's best ultimate"],
    ],
    weaknesses: [
      ['体力が低く、敵のウルト次第で強さが変わる', 'Fragile, and your ultimate depends on theirs'],
      ['覚えることが多く、とっさの判断が難しい', 'There is a lot to learn and little time to decide'],
    ],
    plan: {
      lane: ['ボルトを敵の横へ撃ち、途中で曲げて当てる', 'Fire bolts past the enemy and bend them in'],
      mid: ['試合前にどのウルトを盗むかを決めておく。範囲を止める技が扱いやすい', 'Decide early which ultimate to steal; area stuns are easiest'],
      late: ['ウサギにした敵へ味方の攻撃を集める。アシスタントとの入れ替わりは逃げ道に', 'Focus rabbits with your team and keep the assistant swap as an escape'],
    },
  },
  63: { // Mina
    tagline: ['素早く噛みつき、霧になって逃げる', 'Bites fast and escapes as mist'],
    strengths: [
      ['「ラブバイツ」で、撃つたびに追加のスピリットダメージが入る', 'Love Bites adds Spirit damage to every bullet'],
      ['「サングイン・リトリート」で狙われない状態になって飛べる', 'Sanguine Retreat makes you untargetable while you fly'],
      ['「ノックス・ノストラ」のコウモリが敵を追い、サイレンスにする', 'Nox Nostra bats seek enemies and silence them'],
    ],
    weaknesses: [
      ['体力が低く、逃げる技がないと脆い', 'Fragile when Sanguine Retreat is on cooldown'],
      ['敵を強く止める技がなく、火力で倒し切る必要がある', 'You have no stun and must win on damage'],
    ],
    plan: {
      lane: ['撃って「ラブバイツ」を発動させ、反撃が来る前に離れる', 'Trigger Love Bites and back off before they answer'],
      mid: ['何度も「ラブバイツ」を敵に当てるほど、ウルトのコウモリが永続で増える', 'Every Love Bites proc on heroes permanently adds bats to your ultimate'],
      late: ['横から「ノックス・ノストラ」で黙らせ、弱った敵を「レイク」で倒す', 'Silence them from the side with Nox Nostra and finish with Rake'],
    },
  },
  64: { // Drifter
    tagline: ['1人でいる敵を狩る、忍び寄るハンター', 'A stalker who hunts anyone caught alone'],
    strengths: [
      ['「ブラッドセント」で、孤立した敵へのダメージが上がる', 'Bloodscent boosts your damage against isolated enemies'],
      ['「ストーカーズマーク」を当てると、敵の背後へ一瞬で移動できる', "Stalker's Mark teleports you behind the target"],
      ['「エターナルナイト」で敵の視界を奪い、集団戦でも孤立扱いにできる', 'Eternal Night blinds enemies and treats them as isolated'],
    ],
    weaknesses: [
      ['敵が固まって動くと強みが出にくい', 'Enemies who stick together deny your bonus'],
      ['飛び込んだ後の逃げ道が少ない', 'You have few ways out after teleporting in'],
    ],
    plan: {
      lane: ['「ストーカーズマーク」を当て、相方と離れた瞬間に背後へ', "Land Stalker's Mark and go in when their partner steps away"],
      mid: ['森やサイドにいる1人を狩る。孤立した敵を倒すと武器ダメージが永続で伸びる', 'Hunt lone farmers; isolated kills permanently raise your weapon damage'],
      late: ['「エターナルナイト」をキャリーに使い、視界がない間に倒す', 'Blind their carry with Eternal Night and kill them in the dark'],
    },
  },
  65: { // Venator
    tagline: ['罠と近距離の一撃で敵を止める狩人', 'A hunter who stops enemies with traps and point-blank shots'],
    strengths: [
      ['「ガットショット」で壁に叩きつけるとスタンする', 'Gutshot stuns enemies knocked into walls'],
      ['「スナップトラップ」で動きを止め、居場所も見える', 'Snap Trap roots and reveals whoever steps on it'],
      ['「イラ・ドミニ」の最後の一発は、弱った敵を処刑する', 'The last stake of Ira Domini executes weak targets'],
    ],
    weaknesses: [
      ['止める技が壁や罠の位置に左右される', 'Your control depends on walls and trap placement'],
      ['「イラ・ドミニ」は3発だけなので、外すと痛い', 'Ira Domini has only three shots, so misses hurt'],
    ],
    plan: {
      lane: ['敵が壁を背にしたら「ガットショット」。「コンセクレイティング・グレネード」で削りも入れる', 'Gutshot enemies with a wall behind them and poke with grenades'],
      mid: ['細い道やオブジェクトの入口に罠を置き、かかった敵を撃つ', 'Trap narrow paths and objective entrances'],
      late: ['罠で横からの侵入を防ぎ、HPの減った敵に「イラ・ドミニ」', 'Guard flanks with traps and use Ira Domini on wounded enemies'],
    },
  },
  66: { // Victor
    tagline: ['倒されても起き上がり、周りを焼き続ける', 'Burns everyone around him and gets back up when killed'],
    strengths: [
      ['「ショッキング・リアニメーション」で一度倒されても復活し、周りをスタン', 'Shocking Reanimation revives you and stuns nearby enemies'],
      ['「オーラ・オブ・サファリング」は続けるほど痛くなる範囲攻撃', 'Aura of Suffering ramps up the longer it runs'],
      ['「ペインバッテリー」は殴られるほど溜まり、反撃に使える', 'Pain Battery charges from damage you take'],
    ],
    weaknesses: [
      ['スキルで自分のHPも減るので、回復を止められると苦しい', 'Your abilities cost health, so anti-heal hurts'],
      ['近づかないと攻撃が当たらず、離れて撃つ敵が苦手', 'You must be close, so ranged kiting is a problem'],
    ],
    plan: {
      lane: ['「ジャンプスタート」で回復しながら前に出て、オーラで押し込む', 'Regenerate with Jumpstart and pressure with your aura'],
      mid: ['ウルトがある間は強気に前へ。使った後は戻るまで無理をしない', 'Play boldly while the revive is up and safely while it is not'],
      late: ['敵の真ん中でオーラを続ける。倒されても復活のスタンで味方が追撃できる', 'Keep your aura on the group; even your death sets up a stun'],
    },
  },
  67: { // Paige
    tagline: ['バリアと回復で、遠くの味方まで支える', 'Supports allies near and far with barriers and heals'],
    strengths: [
      ['「プロットアーマー」で味方にバリアと武器ダメージを渡せる', 'Plot Armor gives an ally a barrier and more weapon damage'],
      ['「キャプティベイティング・リード」で広い範囲の敵を動けなくする', 'Captivating Read roots enemies in an area'],
      ['「ラリイングチャージ」は街の端まで届き、味方を回復し敵を攻撃する', 'Rallying Charge crosses the whole map, healing allies and hurting enemies'],
    ],
    weaknesses: [
      ['体力が低く、足も遅いので狙われると逃げにくい', 'Fragile and slow when targeted'],
      ['1人でいると、味方を強くする力を活かせない', 'Alone, most of your value is gone'],
    ],
    plan: {
      lane: ['撃ち合いの直前に相方へ「プロットアーマー」。先に使うと無駄になる', 'Shield your partner right before a trade, not earlier'],
      mid: ['銃の強い味方の後ろにつき、「ブックワーム」でウェーブも処理する', 'Follow your gun carry and clear waves with Bookwyrm'],
      late: ['地図を見て、遠くの戦いにも「ラリイングチャージ」を撃つ。遠いほど強い', 'Watch the map and fire Rallying Charge at far fights; distance makes it stronger'],
    },
  },
  69: { // The Doorman
    tagline: ['ドアで戦場をつなぎ、敵をホテル送りにする', 'Links the battlefield with doors and sends enemies to a hotel'],
    strengths: [
      ['「ドアウェイ」で味方全員が一瞬で移動できる', 'Doorway moves your whole team instantly'],
      ['「ホテルゲスト」で1人を戦場から消し、その間は人数で勝てる', 'Hotel Guest removes one enemy, giving you the numbers'],
      ['「ラゲッジカート」で敵を運び、5APなら壁に当ててスタン', 'Luggage Cart drags enemies and stuns on walls at 5AP'],
    ],
    weaknesses: [
      ['自分で倒す力は控えめで、味方の動きに頼る', 'You rely on teammates for kills'],
      ['ドアは敵も通れるので、置く場所を間違えると攻め込まれる', 'Enemies can use your doors too'],
    ],
    plan: {
      lane: ['「コールベル」を置いて撃ち、爆発で足を遅くする', 'Place Call Bell and shoot it to slow enemies'],
      mid: ['ドアで素早くオブジェクトへ寄る。危なくなったら同じドアで帰る', 'Use doors to reach objectives and to get back out'],
      late: ['戦いが始まったら敵の主力を「ホテルゲスト」へ。残りを6対5で倒す', 'Send their best player to the hotel and fight the rest six on five'],
    },
  },
  72: { // Billy
    tagline: ['バットで殴り、鎖でつないで逃がさない', 'Swings a bat and chains enemies so they cannot leave'],
    strengths: [
      ['「ブラステッド」で近接を当てると弾が戻り、敵が受ける銃ダメージも増える', 'Blasted refunds ammo on melee and amplifies bullet damage'],
      ['「チェーンギャング」で周りの敵の移動スキルを封じて引き寄せる', 'Chain Gang locks movement abilities and yanks everyone in'],
      ['「バッシュダウン」と「ライジングラム」で空中の敵にも手が届く', 'Bashdown and Rising Ram reach airborne enemies'],
    ],
    weaknesses: [
      ['近接が中心なので、パリィされると隙ができる', 'Melee-heavy, so parries punish you'],
      ['鎖は視線が切れると外れる', 'The chain breaks when line of sight is lost'],
    ],
    plan: {
      lane: ['「ライジングラム」で入り、近接→銃の順でつなぐ', 'Open with Rising Ram, then melee into gunfire'],
      mid: ['1人を捕まえて味方と倒す。近接ばかりに頼ってパリィされないように', 'Catch one enemy with your team and vary your melee timing'],
      late: ['敵が固まった場所へ入り「チェーンギャング」。引き寄せた所に味方の範囲攻撃', 'Chain a cluster and let your team hit the pile'],
    },
  },
  76: { // Graves
    tagline: ['死者を呼び出し、じわじわ押しつぶす召喚士', 'A summoner who overwhelms enemies with the dead'],
    strengths: [
      ['「ジャー・オブ・デッド」の召喚がウェーブも敵も自動で攻撃する', 'Jar of Dead summons attack waves and heroes for you'],
      ['「エッセンス・セフト」で敵の武器ダメージとスピリット耐性を奪う', 'Essence Theft steals weapon damage and Spirit resist'],
      ['「グラスピングハンズ」で通り道をふさぎ、通った敵を止める', 'Grasping Hands blocks a path and roots who crosses'],
    ],
    weaknesses: [
      ['足が遅く、逃げるスキルがない', 'Slow, with no escape ability'],
      ['召喚を片付けられたり離れられたりすると、火力が落ちる', 'You lose damage when summons are cleared or outrun'],
    ],
    plan: {
      lane: ['ウェーブの近くで死を集め、召喚と銃で同時に押す', 'Collect death near the wave and push with summons and gun together'],
      mid: ['召喚と一緒にタワーを押す。敵が来たら「グラスピングハンズ」で道をふさぐ', 'Push objectives with summons and wall off defenders'],
      late: ['先に「ボロウド・ディクリー」を置いて場所を取り、その後ろから撃つ', 'Place Borrowed Decree first, claim the area and shoot from behind it'],
    },
  },
  77: { // Apollo
    tagline: ['攻撃を弾き返し、突きで切り込む剣士', 'A fencer who deflects attacks and lunges in'],
    strengths: [
      ['「リポスト」で敵のスキルや近接を弾き、反撃できる', 'Riposte deflects abilities and melee, then counters'],
      ['「フローレス・アドバンス」で好きな方向へ何度も突進できる', 'Flawless Advance lunges several times in any direction'],
      ['「イタニ・ロー・サン」は当てた敵の動きと回復を止め、後で大ダメージ', 'Itani Lo Sahn freezes and denies healing, then deals heavy damage'],
    ],
    weaknesses: [
      ['「リポスト」はタイミングを外すと隙になる', 'A mistimed Riposte leaves you open'],
      ['ちょうどよい溜めで放つ練習が必要', 'Perfect lunge timing takes practice'],
    ],
    plan: {
      lane: ['突きを完璧な溜めで当てて削る。危ないときは「ディスエンゲージング・シギル」で後ろへ', 'Land perfectly timed lunges and leap back with the Sigil'],
      mid: ['敵の大技を覚えておき、見てから「リポスト」', 'Learn the big enemy abilities and Riposte them on reaction'],
      late: ['HPが半分以下の敵を含むように「イタニ・ロー・サン」。追加ダメージで倒し切れる', 'Aim Itani Lo Sahn at half-health enemies for the bonus damage'],
    },
  },
  78: { // Deadman Danny
    tagline: ['ジェットで飛び回り、爆発しながら突っ込む', 'Flies on a jetpack and dives in with explosions'],
    strengths: [
      ['「キメラ Mk1」で空を飛び、好きな角度から攻められる', 'Chimera Mk1 lets you fly and attack from any angle'],
      ['「ストリクスサルヴォ」で印を付け、チャージショットで追加ダメージ', 'Strix Salvo marks targets for bonus charged shots'],
      ['「クローズ・ザ・ディール」で1人をつかんで空から叩きつける', 'Close The Deal grabs one enemy and crashes down with them'],
    ],
    weaknesses: [
      ['急降下が誰にも当たらないと、自分がスタンする', 'Miss the dive and you stun yourself'],
      ['オーバーヒート後は冷えるまで飛べない', 'You cannot fly until the jetpack cools down'],
    ],
    plan: {
      lane: ['ミサイルを敵の退路に並べ、印が付いたらチャージショット', 'Line missiles across their retreat and shoot marked enemies'],
      mid: ['空から孤立した敵を探し、急降下で入る', 'Scout from the air and dive isolated enemies'],
      late: ['HPが半分以下のキャリーを「クローズ・ザ・ディール」。ダメージが増える', 'Grab a carry below half health, where the damage is higher'],
    },
  },
  79: { // Rem
    tagline: ['味方にくっついて癒し、敵を眠らせる', 'Naps on allies to heal them and puts enemies to sleep'],
    strengths: [
      ['「タッグアロング」で味方に乗り移りながら回復できる', 'Tag Along hops between allies and heals each one'],
      ['「リル・ヘルパーズ」がウェーブを助け、箱の回収もしてくれる', 'Lil Helpers support waves and collect boxes for you'],
      ['「ナップタイム」は壁を抜けて届き、敵をまとめて眠らせる', 'Naptime goes through walls and puts groups to sleep'],
    ],
    weaknesses: [
      ['自分で倒す力は低い', 'You kill very little by yourself'],
      ['体力が低く、乗る味方がいないと守りが薄い', 'Fragile without an ally to ride'],
    ],
    plan: {
      lane: ['「ピロートス」で押し返しながら、ヘルパーをクリープに付ける', 'Push them back with Pillow Toss and put helpers on troopers'],
      mid: ['ヘルパーをサイドに送りつつ、元気な味方に乗って戦いに参加', 'Send helpers to side waves while you ride a strong ally'],
      late: ['壁の裏から「ナップタイム」。眠った敵を起こす前に味方の準備を待つ', 'Cast Naptime from behind a wall and let your team line up'],
    },
  },
  80: { // Silver
    tagline: ['撃って血を滾らせ、人狼になって襲いかかる', 'Shoots to build bloodlust, then attacks as a werewolf'],
    strengths: [
      ['「ライカンカース」で変身すると、HPも連射も上がり別のスキルが使える', 'Lycan Curse grants health, fire rate and a new set of abilities'],
      ['「スラムファイア」は即リロードして、残りHPに応じて削る', 'Slam Fire reloads instantly and scales with target health'],
      ['「エンタングリング・ボラ」で敵の移動スキルとスタミナを封じる', 'Entangling Bola blocks movement abilities and stamina'],
    ],
    weaknesses: [
      ['血の渇きが最大になると自動で変身し、望まない時に出ることがある', 'Max bloodlust transforms you automatically, sometimes at a bad time'],
      ['変身していない間は火力が落ちる', 'You are weaker outside the transformation'],
    ],
    plan: {
      lane: ['「スラムファイア」で大きく削り、「ブートキック」で離れる', 'Burst with Slam Fire and leave with Boot Kick'],
      mid: ['ダメージを与えて血の渇きを溜めてから、戦いを始める', 'Build bloodlust before you start a fight'],
      late: ['人間のまま遠くから削り、変身したら弱った敵へ飛び込む', 'Poke in human form, then dive the wounded once transformed'],
    },
  },
  81: { // Celeste
    tagline: ['光を跳ね返らせ、固まった敵を焼く', 'Bounces light between enemies who stand together'],
    strengths: [
      ['「シャイニングワンダー」は近くの敵へ跳ね続け、集団に強い', 'Shining Wonder keeps bouncing between nearby enemies'],
      ['「ラディアントダガー」は当てるほど自分のスピリットダメージが上がる', 'Radiant Daggers stacks Spirit damage as it hits'],
      ['「ダズリングトリック」のバリアは、壊されると周りをサイレンスにする', 'Dazzling Trick shields you and silences nearby foes if broken'],
    ],
    weaknesses: [
      ['体力が低く、バリアがないと脆い', 'Fragile without your barrier'],
      ['散らばって戦う敵には、ウルトの跳ね返りが活きない', 'Spread-out enemies waste your bounces'],
    ],
    plan: {
      lane: ['「ライトイーター」を当ててから撃つ。追加ダメージと回復が得られる', 'Hit Light Eater first, then shoot for bonus damage and healing'],
      mid: ['オブジェクト前など敵が集まる場所で「ラディアントダガー」を重ねる', 'Stack Radiant Daggers where enemies gather'],
      late: ['敵が2人以上固まった瞬間に「シャイニングワンダー」。1人だけに使わない', 'Save Shining Wonder for two or more enemies standing close'],
    },
  },
  84: { // Rat King
    tagline: ['ネズミの群れと鎧で、前線を押し上げる王', 'A king who pushes the line with rats and scrap armor'],
    strengths: [
      ['「ラットスウォーム」が敵にまとわりつき、銃への防御も下げる', 'Rat Swarm clings to enemies and lowers bullet resist'],
      ['「ロイヤルペストメント」のバリアは、弾を跳ね返すことがある', 'Royal Pestments shields you and can deflect bullets'],
      ['「ルール・ラタニア！」の旗で、味方全員が速く硬くなる', 'Rule, Ratannia! makes your whole team faster and tougher'],
    ],
    weaknesses: [
      ['ネズミはダッシュで振り払われる', 'Dashes shake off your rats'],
      ['旗から離れると効果がなく、追いかける戦いには向かない', 'The banner is fixed, so running fights waste it'],
    ],
    plan: {
      lane: ['相手がスタミナを使った後に「ラットスウォーム」。振り払われにくい', 'Release rats after they spend stamina'],
      mid: ['オブジェクト前に旗を立て、味方と一緒に押し込む', 'Plant the banner at an objective and push together'],
      late: ['鎧を着て先頭に立ち、敵の攻撃を引き受ける', 'Lead with your armor on and soak their damage'],
    },
  },
  85: { // Solomon
    tagline: ['チェスの駒で場所を支配する頭脳派', 'A strategist who controls space with chess pieces'],
    strengths: [
      ['「セットアップ・ビショップ」は離れた場所を何度も攻撃できる', 'Setup Bishop hits distant ground again and again'],
      ['「ルークバッテリー」は壁で跳ね返り、当たった敵を動けなくする', 'Rook Battery bounces off walls and roots enemies'],
      ['「キングサイド・ナイト」で味方か自分を守りながら動かせる', 'Kingside Knight shields and repositions you or an ally'],
    ],
    weaknesses: [
      ['攻撃が遅れて来るので、動き続ける敵には当てにくい', 'Your damage is delayed, so moving enemies dodge it'],
      ['足が遅く体力も低い。近づかれる前に止める必要がある', 'Slow and fragile; stop enemies before they reach you'],
    ],
    plan: {
      lane: ['敵が立ちたい場所にビショップを置き、動きを制限する', 'Put the Bishop where they want to stand'],
      mid: ['細い道で「ルークバッテリー」。跳ね返りでも当てる', 'Use Rook Battery in corridors and hit with the rebound'],
      late: ['ルークで止めてから「ディベロップ・クイーン」。HPの低い敵は処刑できる', 'Root with rooks, then Develop Queen; low targets are executed'],
    },
  },
  86: { // Violet
    tagline: ['見つめて描くだけで敵を止める画家', 'A painter who stuns enemies by sketching them'],
    strengths: [
      ['「スティルライフ」は見続けるだけでダメージを与え、最後にスタン', 'Still Life damages whoever you watch and ends in a stun'],
      ['描いたスケッチを拾うと、能力が永続で上がる', 'Collected sketches permanently raise your stats'],
      ['「アブストラクト・ランドスケープ」で視界をふさぎ、出た敵を黙らせる', 'Abstract Landscape blocks vision and silences enemies who leave'],
    ],
    weaknesses: [
      ['「スティルライフ」は視線を切られると完成しない', 'Breaking line of sight stops Still Life'],
      ['体力が低く、描いている間に狙われやすい', 'Fragile and exposed while sketching'],
    ],
    plan: {
      lane: ['隠れる場所のない敵に「スティルライフ」。スケッチも忘れず拾う', 'Sketch enemies with no cover nearby and pick up the drawing'],
      mid: ['「フローステート」で味方と速く移動し、描ける相手を増やす', 'Rotate with Flow State and look for more subjects'],
      late: ['「アブストラクト・ランドスケープ」で敵を囲んでから描く。逃げればサイレンス', 'Trap them in your landscape, then sketch; leaving silences them'],
    },
  },
  87: { // Nurse Harrow
    tagline: ['注射で癒し、恐怖で敵を追い払う', 'Heals with needles and scares enemies away'],
    strengths: [
      ['「ヒーリングニードル」で、離れた味方も撃って回復できる', 'Healing Needles heal allies by shooting them'],
      ['「レッチド・ヴェイパーズ」で味方を速くし、受けるダメージを後回しにする', 'Wretched Vapors speeds up an ally and delays the damage they take'],
      ['「ラーキング・テラーズ」で見ている敵の動きを封じ、恐怖で逃げさせる', 'Lurking Terrors locks movement and makes onlookers flee in fear'],
    ],
    weaknesses: [
      ['体力が低く足も遅いので、最初に狙われやすい', 'Fragile, slow and often targeted first'],
      ['「レッチド・ヴェイパーズ」が切れると、残ったダメージが一気に来る', 'When Vapors ends, the remaining damage lands'],
    ],
    plan: {
      lane: ['敵を撃つと回復の針が戻る。攻撃と回復を交互に', 'Dealing damage recharges your needles, so alternate shooting and healing'],
      mid: ['ヒルを集めると回復も恐怖も強くなる。こまめに拾う', 'Collect leeches to improve both your healing and your fear'],
      late: ['「レッチド・ヴェイパーズ」を主力に使い、切れる前に針で回復して反動を消す', 'Put Vapors on your carry and heal off the specters before the crash'],
    },
  },
  88: { // Baba
    tagline: ['スピリットを奪い、ハトに変える魔女', 'A witch who steals Spirit and turns enemies into pigeons'],
    strengths: [
      ['「スレッドサップ」で敵のスピリットを奪い、自分の弾を強くする', 'Threadsap steals Spirit and empowers your bullets'],
      ['「バーバズブリュー」はバリア・サイレンス・燃焼の3種類を使い分けられる', "Baba's Brew can be a barrier, a silence or a burn"],
      ['「フィード・ザ・バーズ」で複数の敵をハトに変えて行動を封じる', 'Feed The Birds turns several enemies into pigeons'],
    ],
    weaknesses: [
      ['ブリューの順番は毎回変わるので、狙いの効果を待つ必要がある', 'The brew order is random, so you must wait for the one you want'],
      ['ウルトは溜めの間に範囲外へ逃げられると弱い', 'Enemies can leave the ultimate before it finishes'],
    ],
    plan: {
      lane: ['「スレッドサップ」を当ててから撃ち合う。奪っている間は弾が痛い', 'Trade right after Threadsap lands, while your bullets are stronger'],
      mid: ['「グラニー・ロングレッグス」で速く移動し、近接で敵を飛ばして味方を守る', 'Travel with Granny Long Legs and kick enemies off your allies'],
      late: ['ブリューを良い種類で止めておき、固まった敵に「フィード・ザ・バーズ」', 'Hold the brew you need and catch a group with Feed The Birds'],
    },
  },
};
