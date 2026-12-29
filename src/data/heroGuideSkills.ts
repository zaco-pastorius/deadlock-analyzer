/**
 * What each ability does, in words a new player can follow. Hand-written from the official
 * ability descriptions, in the in-game order (slots 1 to 4). Re-read it when a kit changes.
 * Names are not repeated here: they come from heroAbilityProfiles.ts.
 */
export interface HeroGuideSkill {
  /** Path under ABILITY_IMAGE_BASE */
  icon: string;
  text: readonly [ja: string, en: string];
}

export const ABILITY_IMAGE_BASE = 'https://assets-bucket.deadlock-api.com/assets-api-res/images/';

const skill = (icon: string, ja: string, en: string): HeroGuideSkill => ({ icon, text: [ja, en] });

export const HERO_GUIDE_SKILLS: Record<number, readonly HeroGuideSkill[]> = {
  1: [ // インファーナス
    skill('abilities/inferno_molotov.webp', '前方に油をまき、敵の足を遅くします。油がついた敵は、インファーナスから受けるダメージが増えます。最初に当てるスキルです。', 'Sprays fuel in front of you, slowing enemies and making them take more of your damage. Use it first.'),
    skill('abilities/inferno_dash.webp', '足を遅くされにくい状態で前へ走り、通った道に炎を残します。追うときにも逃げるときにも使えます。', 'Run forward, hard to slow, and leave a trail of fire. Good for chasing and escaping.'),
    skill('abilities/inferno_deflect.webp', '銃を当て続けると敵が燃え、しばらくダメージが続きます。撃ち続けるほど燃える時間も延びます。', 'Keep hitting an enemy with your gun to set them on fire. More hits keep the fire going.'),
    skill('abilities/inferno_bomb.webp', '体が爆弾になり、数秒後に周りの敵へ大ダメージを与えて動きを止めます。発動してから敵の中へ走り込みます。', 'You become a bomb that goes off a few seconds later, damaging and stunning everyone nearby. Start it, then run in.'),
  ],
  2: [ // セブン
    skill('abilities/giga_ball.webp', 'まっすぐ進む雷の球を出し、近くの敵にダメージを与え続けます。敵に当たると遅くなるので、狭い道ほど長く当たります。', 'Sends out a lightning ball that keeps hurting enemies near it. It slows down when it hits someone, so it is best in tight paths.'),
    skill('abilities/giga_static.webp', '敵1人に電気をつけます。数秒後に、その敵と周りの敵の動きを止めてダメージを与えます。', 'Puts a charge on one enemy. A few seconds later it stuns and damages them and everyone close by.'),
    skill('abilities/giga_chain.webp', '銃に電気をまとわせます。撃った敵だけでなく、近くの敵にも電気が伝わってダメージが入ります。', 'Electrifies your gun. Hits also jump to other enemies near the target.'),
    skill('abilities/giga_storm.webp', '空中に浮き、周りに広がる嵐で敵全員にダメージを与え続けます。壁の裏にいる敵には当たりません。', 'Float in the air while a growing storm damages every enemy around you. Enemies behind walls are safe.'),
  ],
  3: [ // ヴィンディクタ
    skill('abilities/hornet/vindicta_stake.webp', '杭を投げ、近くの敵をその場につなぎます。つながれた敵は遠くへ逃げられず、狙いやすくなります。', 'Throws a stake that ties nearby enemies to that spot. They cannot get far, so they are easy to aim at.'),
    skill('abilities/hornet/vindicta_flight.webp', '空を飛びます。飛んでいる間は銃に追加ダメージがつき、アイテムも遠くまで届きます。', 'Fly through the air. Your shots deal extra damage and your items reach further while flying.'),
    skill('abilities/hornet/hornet_crow.webp', 'カラスを飛ばします。当たった敵は今のHPに応じたダメージを受け続け、銃にも弱くなります。HPが多い敵ほど効きます。', 'Sends a crow that makes the enemy bleed based on their current HP and weakens them to bullets. Best on healthy targets.'),
    skill('abilities/hornet/hornet_assassinate.webp', 'スコープで遠くから強力な1発を撃ちます。HPが半分より少ない敵には追加ダメージが入り、倒すと銃のダメージがずっと増えます。', 'A powerful long-range shot. It hits harder below half HP, and each kill raises your weapon damage for good.'),
  ],
  4: [ // レディガイスト
    skill('abilities/spectre/blood_bomb.webp', '自分のHPを使って爆弾を投げ、少し後に爆発して範囲の敵にダメージを与えます。', 'Spend some of your HP to throw a bomb that explodes after a moment and damages an area.'),
    skill('abilities/spectre/life_drain.webp', '敵とつながってHPを吸い続け、自分を回復します。その間も銃は撃てますが、足は遅くなります。味方に使うとHPを分けられます。', 'Link to an enemy to drain their HP and heal yourself. You can still shoot but move slowly. On an ally, it gives them HP.'),
    skill('abilities/spectre/geist_dagger.webp', '自分のHPを使って血のかけらを飛ばします。当たった敵は足が遅くなり、自分から受けるダメージが増えます。', 'Spend HP to fire blood shards. Enemies hit are slowed and take more damage from you.'),
    skill('abilities/spectre/blood_exchange.webp', '近くの敵とHPの割合を入れ替えます。つまり、自分が瀕死で敵が元気なときほど強い逆転技です。', 'Swap your HP percentage with a nearby enemy. It is strongest when you are nearly dead and they are healthy.'),
  ],
  6: [ // エイブラムス
    skill('abilities/bull_drain.webp', '近くの敵からHPを吸い続け、与えたダメージに応じて回復します。敵に張りついて使うスキルです。', 'Drains HP from nearby enemies and heals you for part of the damage. Stay close to use it.'),
    skill('abilities/bull_charge.webp', '前へ突進し、当たった敵を押していきます。壁まで押し込むと敵の動きを止められるので、壁の方向へ使います。', 'Charge forward and push enemies along. Push them into a wall to stun them, so aim toward walls.'),
    skill('abilities/bull_beef.webp', '受けたダメージの一部が、あとから少しずつ回復します。いつでも働く効果なので、長く前に立てます。', 'Part of the damage you take heals back over time. It always works, so you can stay in front longer.'),
    skill('abilities/bull_jump.webp', '高く跳んで勢いよく着地し、周りの敵にダメージを与えて動きを止めます。集団戦を始める合図になります。', 'Leap high and slam down, damaging and stunning enemies around you. A great way to start a team fight.'),
  ],
  7: [ // レイス
    skill('abilities/wraith_card_trick.webp', '銃でダメージを与えるとカードがたまり、投げて攻撃できます。カードの柄によって、敵を遅くするなど効果が変わります。', 'Dealing gun damage earns cards you can throw. The suit decides the bonus effect, such as a slow.'),
    skill('abilities/wraith_teleport.webp', '指定した場所へ瞬間移動します。逃げ道として残しておくと、倒されにくくなります。', 'Teleport to a chosen spot. Save it as your way out to die less.'),
    skill('abilities/wraith_aura.webp', '少しの間、銃の連射が速くなり、1発ごとに追加ダメージがつきます。撃ち合いの始めに使います。', 'For a short time you shoot faster and each bullet deals extra damage. Use it as the fight starts.'),
    skill('abilities/wraith_lift.webp', '敵1人を持ち上げて、指定した場所へ叩きつけます。味方のいる方へ落とすと、そのまま倒せます。', 'Lift one enemy and slam them where you choose. Drop them next to your team for a kill.'),
  ],
  8: [ // マクギニス
    skill('abilities/engineer_turret.webp', '自動で敵を撃つタレットを置きます。しばらくすると消えます。トルーパーや建物へのダメージは少なめです。', 'Places a turret that shoots enemies by itself for a while. It is weaker against troopers and buildings.'),
    skill('abilities/engineer_resupply.webp', '近くの味方を回復する装置を置きます。その場で戦い続けるときに強いスキルです。', 'Places a device that heals nearby allies. Best when your team holds one spot.'),
    skill('abilities/engineer_fissure_2.webp', '前方に長い壁を作って道をふさぎます。触れた敵は足が遅くなるので、敵の逃げ道や敵チームを分けるときに使います。', 'Creates a long wall that blocks the way and slows enemies who touch it. Use it to cut off escapes or split a team.'),
    skill('abilities/engineer_rockets.webp', '指定した範囲へロケットを撃ち続けます。発動中は自分の足が遅くなるので、安全な場所から使います。', 'Fires a stream of rockets at an area. You move slowly meanwhile, so use it from safety.'),
  ],
  10: [ // パラドックス
    skill('abilities/chrono/chrono_time_bomb.webp', '少しずつ広がる波を何度も出す爆弾です。中の敵は動きが遅くなり、当たるほど自分からのダメージが増えます。', 'A grenade that sends out growing pulses. Enemies inside are slowed in time and take more of your damage with each pulse.'),
    skill('abilities/chrono/chrono_time_wall.webp', '敵の弾を止める壁を出します。味方の弾は壁を通すと速く強くなり、触れた敵は足が遅くなります。', 'Creates a wall that stops enemy bullets. Allied bullets through it are faster and stronger, and enemies who touch it are slowed.'),
    skill('abilities/duo/duo_attack.webp', '力をためた1発で、当たった敵の時間を短く止めます。銃を強くするほどダメージも上がります。', 'A charged shot that briefly freezes the enemy in time. More weapon damage makes it hit harder.'),
    skill('abilities/chrono/chrono_swap.webp', '弾を当てた敵と、自分の位置を入れ替えます。つまり、味方の中へ敵を1人だけ引っぱり出せます。', 'Hit an enemy to swap places with them. That lets you pull one enemy into your team.'),
  ],
  11: [ // ダイナモ
    skill('abilities/sumo/sumo_stomp.webp', '地面を走る衝撃波で、当たった敵を打ち上げてダメージを与えます。', 'A shockwave along the ground that damages enemies and knocks them into the air.'),
    skill('abilities/sumo/sumo_quantum.webp', '一瞬消えて、指定した場所へ移動します。近くの味方も一緒に連れていけます。', 'Vanish for a moment and teleport to a chosen spot. You can bring nearby allies along.'),
    skill('abilities/sumo/sumo_pork_bun.webp', '使っている間、自分と近くの味方を回復し続けます。回復しながらダッシュや近接攻撃もできます。', 'Keeps healing you and nearby allies while active. You can still dash and melee.'),
    skill('abilities/sumo/sumo_vacuum.webp', '周りの敵を自分へ吸い寄せ、動きを止め続けます。敵が固まったところで使うと、集団戦が決まります。', 'Pulls in enemies around you and keeps them stunned. Catch several at once and it wins the team fight.'),
  ],
  12: [ // ケルビン
    skill('abilities/kelvin/freezing_grenade.webp', '氷の爆弾を投げます。敵にはダメージと移動の遅れを与え、味方に当てると回復します。', 'Throws an ice grenade that damages and slows enemies and heals allies.'),
    skill('abilities/kelvin/ice_path.webp', '空中にも伸びる氷の道を作り、自分と味方が速く移動できます。敵も乗れるので、逃げるときは注意しましょう。', 'Creates an ice path, even through the air, that speeds up you and your allies. Enemies can ride it too.'),
    skill('abilities/kelvin/ice_beam.webp', '冷たいビームを当て続けて、敵の足と銃の連射をどんどん遅くします。長く当てるほどダメージも増えます。', 'A cold beam that slows the enemy\'s movement and fire rate more and more. Damage also rises the longer it hits.'),
    skill('abilities/kelvin/frozen_shelter.webp', '外から入れない氷のドームを作ります。中の味方は急速に回復し、敵は足が遅くなります。倒されそうな味方を守れます。', 'Creates an ice dome nobody can enter. Allies inside heal quickly and enemies are slowed. Use it to save a dying ally.'),
  ],
  13: [ // ヘイズ
    skill('abilities/haze/haze_sleep_dagger.webp', '短剣を当てた敵を眠らせます。ダメージを与えると目を覚ますので、位置を整えてから撃ち始めます。敵が使っている途中のスキルは止められません。', 'Puts an enemy to sleep. Damage wakes them, so get into position first. It does not interrupt a skill being cast.'),
    skill('abilities/haze/haze_smoke_bomb.webp', '姿を消して足が速くなります。攻撃すると見え、すぐ近くの敵には見つかります。横や後ろに回るスキルです。', 'Turn invisible and move faster. Attacking reveals you, and very close enemies can see you. Use it to flank.'),
    skill('abilities/haze/haze_fixation.webp', '同じ敵を撃ち続けるほど、銃のダメージが上がります。頭に当てると3倍早くたまるので、狙いを変えずに撃ちましょう。', 'Your bullets hurt more the longer you shoot the same enemy. Headshots stack 3 times as fast, so stay on one target.'),
    skill('abilities/haze/haze_bullet_flurry.webp', '周りの敵へ自動で正確に撃ち続け、自分は弾に当たりにくくなります。敵が固まった場所で使います。', 'Automatically shoot everyone around you while dodging some bullets. Use it where enemies are grouped.'),
  ],
  14: [ // ホリデイ
    skill('abilities/astro/holliday_powder_keg.webp', '少し後に爆発する樽を投げ、敵を打ち上げて燃やします。撃ったり殴ったりすると、すぐ爆発させられます。', 'Throws a barrel that explodes after a moment, knocking enemies up and burning them. Shoot or punch it to blow it up early.'),
    skill('abilities/astro/holliday_bounce_pad.webp', '踏むと大きく飛べるジャンプ台を置きます。着地したときに周りの敵へダメージを与えます。', 'Places a jump pad that launches heroes. Landing damages nearby enemies.'),
    skill('abilities/astro/holliday_crackshot.webp', '頭に当てた弾に大きな追加ダメージがつき、敵の足も遅くします。遠くても威力が下がりません。', 'Your headshot deals big extra damage and slows the enemy. It does not get weaker with distance.'),
    skill('abilities/astro/holliday_spirit_lasso.webp', '投げ縄で敵1人を捕まえ、動きを止めたまま引きずります。ジャンプ台と組み合わせると、遠くまで運べます。', 'Lasso one enemy and drag them along while stunned. Combine it with the jump pad to carry them further.'),
  ],
  15: [ // ビバップ
    skill('abilities/bebop/bebop_uppercut.webp', '近くの敵を殴って飛ばします。落ちた場所の近くにいる敵にもダメージを与え、銃の連射を遅くします。味方も飛ばせます。', 'Punches an enemy away. Where they land, other enemies take damage and shoot slower. It can launch allies too.'),
    skill('abilities/bebop/bebop_sticky_bomb.webp', '少し後に爆発する爆弾を敵につけます。当てるほどダメージがずっと増えるので、序盤から当て続けることが大切です。', 'Sticks a bomb that explodes after a moment. Every hero hit raises its damage for good, so land it from early on.'),
    skill('abilities/bebop/bebop_hook.webp', '腕を遠くまで飛ばし、最初に当たった相手を引き寄せます。孤立した敵を捕まえるのにも、味方を助けるのにも使えます。', 'Fires a long hook that pulls in the first hero it hits. Catch lone enemies or rescue an ally.'),
    skill('abilities/bebop/bebop_hyper_beam.webp', '太いビームを撃ち続け、当たった敵の足を遅くします。狭い道に敵が並んだときに強いスキルです。', 'Fires a huge beam that damages and slows everyone it hits. Best when enemies line up in a narrow path.'),
  ],
  16: [ // キャリコ
    skill('abilities/nano/nano_clustergrenade.webp', '少し後に爆発する爆弾をまとめて投げます。同じ敵に重ねて当たると、2つ目からは威力が下がります。', 'Throws several bombs that explode after a moment. Extra bombs on the same enemy deal less damage.'),
    skill('abilities/nano/nano_dash.webp', '前へ飛び込み、周りを斬ります。敵ヒーローに当たると、自分のHPが少し回復します。', 'Leap forward and slash around you. Hitting an enemy hero heals you a little.'),
    skill('abilities/nano/nano_catform.webp', '猫になって速く移動し、敵のミニマップにも映りません。攻撃を受けると速さがなくなるので、戦う前の移動に使います。', 'Become a cat that moves fast and is hidden from the minimap. Damage removes the speed, so use it before fights.'),
    skill('abilities/nano/nano_shadow_pulse.webp', '影になって少しの間攻撃を受けなくなり、入るときと出るときに周りへダメージを与えます。攻めにも避けるのにも使えます。', 'Turn into a shadow that cannot be targeted, dealing damage as you enter and leave. Works for attack and defence.'),
  ],
  17: [ // グレイタロン
    skill('abilities/archer/archer_charged_shot.webp', '力をためて、敵を貫通する強い矢を撃ちます。遠くから敵のHPを大きく減らせます。', 'Charge a strong arrow that goes through enemies. It takes big chunks of HP from far away.'),
    skill('abilities/archer/archer_power_jump.webp', '高く跳んでゆっくり降りながら、一度に何本もの矢を撃ちます。その間は銃のダメージも上がります。', 'Leap high and glide down while shooting several arrows at once, with extra weapon damage.'),
    skill('abilities/archer/imobolize_trap.webp', '踏んだ敵の足を遅くし、銃・スキル・アイテムをすべて使えなくする罠を置きます。自分の足元に置くと身を守れます。', 'Places a trap that slows whoever steps on it and blocks their gun, skills and items. Put it by your feet for safety.'),
    skill('abilities/archer/archer_guided_arrow.webp', '自分で操作するフクロウを飛ばし、爆発で敵にダメージを与えて動きを止めます。倒すたびにスピリットがずっと増えます。', 'Steer an owl that explodes, damaging and stunning enemies. Each kill raises your spirit for good.'),
  ],
  18: [ // モー＆クリル
    skill('abilities/grappler/grappler_regen.webp', '周りの敵にダメージを与え、その分だけ自分が回復します。敵ヒーローに当てると、もっと多く回復します。', 'Damages enemies around you and heals you for it. Hitting enemy heroes heals much more.'),
    skill('abilities/grappler/grappler_spin.webp', '地中に潜って速く進み、受けるダメージも減ります。出るときに周りの敵を打ち上げるので、近づく手段になります。', 'Dig underground to move fast and take less damage. Coming out knocks enemies up, so it is how you get close.'),
    skill('abilities/grappler/grappler_throw_sand.webp', '前方に砂をまき、当たった敵の銃を撃てなくします。銃で戦う敵ほどよく効きます。', 'Sprays sand in front of you so enemies cannot shoot. Best against heroes who rely on guns.'),
    skill('abilities/grappler/grappler_combo.webp', '敵1人をつかみ、長い間動けなくしながらダメージを与えます。これで敵が倒れると、自分の最大HPがずっと増えます。', 'Grab one enemy, holding and damaging them for a long time. If they die, your max HP goes up for good.'),
  ],
  19: [ // シヴ
    skill('abilities/shiv/shiv_toss.webp', 'ナイフを投げて、敵に出血のダメージを与え続けます。続けて当てるほど、出血が強くなります。', 'Throws a knife that makes the enemy bleed. Each extra hit makes the bleed stronger.'),
    skill('abilities/shiv/shiv_flash.webp', '前へ駆け抜けて斬り、当たった敵をスピリットダメージに弱くします。移動にも使えます。', 'Dash forward and slash. Enemies hit take more spirit damage. It also works as movement.'),
    skill('abilities/shiv/shiv_bloodletting.webp', '受けたダメージの一部を後回しにします。発動すると、後回しにした分の一部を消せます。すぐには倒れにくくなります。', 'Delays part of the damage you take. Activate it to erase some of what is waiting, so you are harder to burst down.'),
    skill('abilities/shiv/shiv_killing_blow.webp', '敵ヒーローに飛びかかります。HPが一定より少ない敵は、その場で倒せます。倒せば、もう一度使えます。', 'Leap at an enemy hero and kill them outright if their HP is low enough. A kill lets you use it again.'),
  ],
  20: [ // アイビー
    skill('abilities/tengu/tengu_storm_flask.webp', '指定した場所にイバラを出し、中の敵にダメージを与えて足を遅くします。', 'Grows thorns on an area that damage and slow enemies inside.'),
    skill('abilities/tengu/tengu_tether.webp', '近くの味方とつながって強化され、回復を分け合います。味方のそばにいるほど強いヒーローになる理由です。', 'Links you with nearby allies for a buff and shares healing. This is why Ivy wants to stay near teammates.'),
    skill('abilities/tengu/tengu_stone_form.webp', '攻撃を受けない石像になって落ち、周りの敵の動きを止めます。自分のHPも回復します。', 'Turn into stone that cannot be hurt and drop down, stunning enemies around you. It also heals you.'),
    skill('abilities/tengu/tengu_lightning_crash.webp', '味方を抱えて空を飛び、落とした場所で爆発を起こします。飛び終わると、2人の与えるダメージが上がります。', 'Carry an ally through the air. Dropping them causes an explosion, and both of you deal more damage afterwards.'),
  ],
  25: [ // ウォーデン
    skill('abilities/warden/warden_crowd_control.webp', 'フラスコを投げ、当たった敵の足を遅くして、銃のダメージも下げます。撃ち合う前に当てると有利です。', 'Throws a flask that slows enemies and lowers their weapon damage. Land it before you trade shots.'),
    skill('abilities/warden/warden_high_alert.webp', 'ダメージを肩代わりするバリアを張り、足も速くなります。追うときにも逃げるときにも使えます。', 'Gives you a barrier and move speed. Good for chasing and for getting away.'),
    skill('abilities/warden/warden_lock_down.webp', '敵1人に呪いをかけます。数秒以内にその場から離れなかった敵は、ダメージを受けて動けなくなります。', 'Curses one enemy. If they do not leave the spot within a few seconds, they take damage and cannot move.'),
    skill('abilities/warden/warden_riot_protocol.webp', '2秒ためたあと、周りの敵を攻撃しながら自分のHPを回復し続けます。ためている間はとても硬くなります。', 'After a 2-second charge, you keep damaging nearby enemies and healing yourself. You are very tough while charging.'),
  ],
  27: [ // ヤマト
    skill('abilities/yamato/yamato_power_slash.webp', '刀に力をためて斬ります。長くためるほどダメージが上がりますが、早めに出すこともできます。', 'Charge up a sword strike. A longer charge hits harder, but you can release it early.'),
    skill('abilities/yamato/yamato_flying_strike.webp', '鉤縄を当てた敵へ一気に飛びつき、斬って足を遅くします。逃げる敵を追うスキルです。', 'Hook an enemy and fly to them, slashing and slowing them. Use it to catch someone running.'),
    skill('abilities/yamato/yamato_crimson_slash.webp', '目の前の敵を斬り、銃の連射を遅くします。敵ヒーローに当たると自分のHPが回復します。', 'Slash enemies in front of you and slow their fire rate. Hitting a hero heals you.'),
    skill('abilities/yamato/yamato_blinding_steel.webp', '影の姿になり、スキルがすべて使えるようになります。受けるダメージが減り、動きも止められません。敵を倒すと長く続きます。', 'Take shadow form: all skills refresh, you take less damage and cannot be stunned. Kills make it last longer.'),
  ],
  31: [ // ラッシュ
    skill('abilities/lash/lash_death_slam.webp', '地面を踏みつけて前方の敵を攻撃します。空中で使うと急降下し、高いほどダメージが増えます。', 'Stomp the ground and hit enemies in front. Used in the air you dive down, and more height means more damage.'),
    skill('abilities/lash/lash_lash.webp', '狙った場所へ空中を飛んで移動します。空中のジャンプとダッシュも、もう一度使えるようになります。', 'Fly through the air to where you aim. Your air jump and air dash become usable again.'),
    skill('abilities/lash/lash_flog.webp', 'ムチで目の前の敵を攻撃し、与えたダメージに応じてHPが回復します。', 'Whip enemies in front of you and heal for part of the damage.'),
    skill('abilities/lash/lash_counter_lash.webp', '見えている敵たちを捕まえ、まとめて持ち上げて地面へ叩きつけます。多くの敵を視界に入れて使います。', 'Lock on to enemies you can see, lift them all and slam them down. Get as many in view as you can.'),
  ],
  35: [ // ヴィスカス
    skill('abilities/viscous/viscous_goo_ball.webp', '粘液の玉を投げてダメージを与えます。落ちた場所にぬかるみが残り、踏んだ敵の足を遅くします。', 'Throws a ball of goo that deals damage and leaves a puddle that slows enemies.'),
    skill('abilities/viscous/viscous_restorative_goo.webp', '自分か味方をキューブで包み、ダメージを防ぎながら回復します。包まれている間は何もできません。', 'Wraps you or an ally in a cube that blocks damage and heals. Nothing else can be done inside.'),
    skill('abilities/viscous/viscous_goo_punch.webp', '指定した場所に大きな拳を出し、敵を打ち上げて足を遅くします。敵はパリィ（近接攻撃を受け流す動作）で防げます。', 'Summons a big fist where you aim that knocks enemies up and slows them. Enemies can parry it.'),
    skill('abilities/viscous/viscous_goo_sphere.webp', '大きな玉に変身して転がり、ぶつかった敵の動きを止めます。とても硬くなり、壁に当たると跳ね返ります。', 'Become a giant ball that stuns enemies it hits. You are very tough and bounce off walls.'),
  ],
  50: [ // ポケット
    skill('abilities/synth/synth_barrage.webp', '弾を続けて撃ち、敵の足を遅くします。当てるほど、自分の与えるダメージが増えます。最初に当てたいスキルです。', 'Fires a series of shots that slow enemies. Each hit makes you deal more damage, so start with it.'),
    skill('abilities/synth/synth_plasma_flux.webp', '前へ飛ぶマントを出し、好きなときにその場所へ瞬間移動できます。攻め込むのにも逃げるのにも使えます。', 'Sends a cloak forward that you can teleport to at any time. Use it to go in or to escape.'),
    skill('abilities/synth/synth_pulse.webp', 'かばんの中に隠れて攻撃を避け、出るときに周りの敵へダメージを与えます。', 'Hide in a suitcase to avoid attacks, then damage enemies around you as you come out.'),
    skill('abilities/synth/synth_affliction.webp', '周りの敵に、長く続くダメージを与えます。これだけでは敵を倒しきれないので、最後は別の攻撃でとどめを刺します。', 'Deals damage over time to all nearby enemies. It cannot kill by itself, so finish them with something else.'),
  ],
  52: [ // ミラージュ
    skill('abilities/mirage/mirage_fire_beetles.webp', '虫を敵にとりつかせてHPを吸い、その敵が与えるダメージも下げます。', 'Sends scarabs that drain an enemy\'s HP and lower the damage they deal.'),
    skill('abilities/mirage/mirage_tornado.webp', '竜巻になって前へ進み、当たった敵を打ち上げて足を遅くします。終わった後は弾に当たりにくくなります。', 'Become a tornado and move forward, knocking enemies up and slowing them. Afterwards you dodge some bullets.'),
    skill('abilities/mirage/mirage_sand_phantom.webp', '銃を当てると敵に印がつきます。印が増えるたびにダメージが倍になり、時間が切れるか発動するとまとめて入ります。', 'Your shots mark the enemy. Each mark doubles the damage, which lands when the marks run out or you activate the skill.'),
    skill('abilities/mirage/mirage_teleport.webp', 'ミニマップで選んだ場所へ瞬間移動します。遠くの味方をすぐ助けに行けます。準備中にダメージを受けると失敗します。', 'Teleport to a spot you pick on the minimap to help faraway allies. Taking damage while preparing cancels it.'),
  ],
  58: [ // ヴァイパー
    skill('abilities/viper/viper_debuffdagger.webp', '短剣を投げて、敵にダメージを与えて足を遅くします。同じ敵に続けて当てるほど強くなります。', 'Throws a dagger that damages and slows. Repeated hits on the same enemy get stronger.'),
    skill('abilities/viper/viper_venom.webp', '敵1人に毒を入れ、数秒後にダメージを与えます。敵のHPが減っているほど強いので、削ってから使います。', 'Poisons one enemy and deals damage a few seconds later. It hurts more the less HP they have, so weaken them first.'),
    skill('abilities/viper/viper_snakedash.webp', 'スライディングが長くなり、坂も登れて、曲がりやすくなります。すべりながら撃つのがヴァイパーの戦い方です。', 'You slide further, even uphill, and turn more easily. Shooting while sliding is how Vyper fights.'),
    skill('abilities/viper/viper_petrifybola.webp', '爆発する玉を投げ、周りの敵の足を遅くします。直接当たった敵は石になって動けませんが、その間はダメージも入りません。', 'Throws a bola that explodes and slows enemies. A direct hit turns them to stone: they cannot act or be hurt.'),
  ],
  60: [ // シンクレア
    skill('abilities/magician/magician_magicbolt.webp', '魔法の弾を撃ちます。長く飛ぶほどダメージが増え、途中で曲げて狙い直せます。', 'Fires a magic bolt that grows stronger as it flies. You can redirect it in mid-air.'),
    skill('abilities/magician/magician_cloneturret.webp', '自分が撃つと一緒に攻撃する分身を置きます。もう一度押すと、分身と場所を入れ替えて逃げられます。', 'Places an assistant that attacks whenever you shoot. Press again to swap places with it and escape.'),
    skill('abilities/magician/magician_animalcurse.webp', '範囲の敵をウサギに変えます。ウサギはほとんど何もできず、受けるダメージも増えます。ただし足は速くなります。', 'Turns enemies in an area into rabbits. They can do almost nothing and take more damage, but they run faster.'),
    skill('abilities/magician/magician_copyult.webp', '敵のウルトをコピーして、自分で使えます。つまり、敵チームに強いウルトがあるほど役立ちます。', 'Copy an enemy\'s ultimate and use it yourself. The better the enemy ultimates, the better this is.'),
  ],
  63: [ // ミナ
    skill('abilities/vampirebat/vampirebat_rake.webp', '前方を爪で切り裂きます。HPが減っている敵ほどダメージが増え、倒すと自分が回復します。', 'Claw enemies in front of you. It hurts more the more HP they are missing, and a kill heals you.'),
    skill('abilities/vampirebat/vampirebat_sanguine_retreat.webp', '狙われない状態になって、指定した場所へ飛びます。すぐならもう一度使えるので、攻めた後に戻れます。', 'Become untargetable and fly to a chosen spot. You can use it again shortly after, so you can go in and back out.'),
    skill('abilities/vampirebat/vampirebat_love_bites.webp', '銃に追加ダメージがつきます。攻撃を当て続けると力がたまり、いっぱいになると大きなダメージが入ります。', 'Your bullets deal extra damage. Keep hitting to build up, and a big burst lands when it is full.'),
    skill('abilities/vampirebat/vampirebat_nox_nostra.webp', '敵を追いかけるコウモリの群れを放ち、ダメージを与えてスキルを使えなくします。3番のスキルを当てるほど数が増えます。', 'Releases bats that chase enemies, damage them and stop them using skills. Triggering skill 3 adds more bats for good.'),
  ],
  64: [ // ドリフター
    skill('abilities/drifter/drifter_claw.webp', '前方の敵を爪で攻撃します。すぐ近くの敵には追加ダメージが入ります。', 'Swipe at enemies in front of you, with bonus damage at close range.'),
    skill('abilities/drifter/drifter_stalkersmark.webp', '当てた敵にダメージを与え続けます。もう一度使うと、その敵の後ろへ瞬間移動できます。', 'Marks an enemy with damage over time. Use it again to teleport behind them.'),
    skill('abilities/drifter/drifter_thehunger.webp', '味方から離れて1人でいる敵に、与えるダメージが増えます。その敵が近くで倒れると、銃のダメージがずっと増えます。', 'You deal more damage to enemies who are away from their team. When one dies near you, your weapon damage rises for good.'),
    skill('abilities/drifter/darkness.webp', '近くの敵をほとんど何も見えない状態にします。その間は1人でいる敵と同じ扱いになり、3番のスキルが効きます。', 'Nearby enemies can barely see. They also count as alone, so skill 3 works on them.'),
  ],
  65: [ // ヴェナトル
    skill('abilities/priest/priest_grenade.webp', '跳ねてから爆発する手榴弾を投げ、敵を燃やします。燃えている敵は回復しにくくなります。', 'Throws a bouncing grenade that sets enemies on fire. Burning enemies heal less.'),
    skill('abilities/priest/priest_shotgun.webp', '近くの敵をショットガンで吹き飛ばします。壁にぶつけると動きを止められて、ダメージも増えます。', 'Blasts close enemies back. If they hit a wall, they are stunned and take extra damage.'),
    skill('abilities/priest/priest_trap.webp', '罠を蹴り出します。最初に触れた敵は動けなくなり、しばらく居場所も見えます。', 'Kicks out a trap. The first enemy to touch it cannot move and stays visible for a while.'),
    skill('abilities/priest/priest_crossbow.webp', '強力な杭を3本撃てます。最後の1本は、HPの少ない敵をその場で倒します。3本目の相手を選ぶことが大切です。', 'Fire 3 powerful stakes. The last one kills low-HP enemies outright, so choose its target carefully.'),
  ],
  66: [ // ビクター
    skill('abilities/frank/frank_pain_battery.webp', '攻撃を受けるほど電気がたまり、いっぱいになると周りの敵へ放てます。前で攻撃を受けるほど使えます。', 'Taking damage charges it up. When full, release it to shock enemies around you. The more you tank, the more you use it.'),
    skill('abilities/frank/frank_jump_start.webp', '自分のHPを少し使い、その後は回復が続いて足も速くなります。効果は少しずつ弱まります。', 'Pay some HP, then heal over time and move faster. The effect fades gradually.'),
    skill('abilities/frank/frank_aura_of_suffering.webp', '周りの敵と自分の両方にダメージを与え続けます。長く使うほど強くなるので、回復手段と一緒に使います。', 'Keeps damaging both nearby enemies and yourself. It grows stronger over time, so pair it with healing.'),
    skill('abilities/frank/frank_shocking_reanimation.webp', '倒されるダメージを受けても生き返り、周りの敵にダメージを与えて動きを止めます。敵は2回倒さないといけません。', 'When you would die, you come back to life and damage and stun nearby enemies. They have to kill you twice.'),
  ],
  67: [ // ペイジ
    skill('abilities/bookworm/bookworm_dragon.webp', 'まっすぐ進むドラゴンを呼びます。当たった敵にダメージを与え、通った道に炎を残します。', 'Summons a dragon that flies straight, damaging enemies and leaving a trail of fire.'),
    skill('abilities/bookworm/bookworm_defendandfight.webp', '味方にバリアを張ります。バリアが残っている間は、その味方の銃のダメージも上がります。', 'Gives an ally a barrier. While it holds, their weapon damage is higher too.'),
    skill('abilities/bookworm/bookworm_blindinglight.webp', '指定した範囲の敵の足を遅くし、少し後に爆発して動けなくします。敵が逃げる先に置きます。', 'Slows enemies in an area, then explodes to hold them in place. Put it where they will run.'),
    skill('abilities/bookworm/bookworm_charge.webp', 'マップを横切る騎士の群れを走らせ、味方を回復して敵にダメージを与えます。遠くから味方の戦いを助けられます。', 'Sends knights charging across the map, healing allies and damaging enemies. Help fights from far away.'),
  ],
  69: [ // ドアマン
    skill('abilities/doorman/doorman_bell.webp', '少し後に爆発するベルを投げます。当たった敵は足が遅くなり、銃も当てにくくなります。撃つと早く爆発します。', 'Throws a bell that explodes after a moment, slowing enemies and making them less accurate. Shoot it to set it off early.'),
    skill('abilities/doorman/doorman_doorway.webp', '2つのドアを置き、片方に入るともう片方から出られます。攻め込む道にも逃げ道にもなります。', 'Places two linked doors. Walk into one and come out of the other, to attack or escape.'),
    skill('abilities/doorman/doorman_luggagetrolley.webp', '荷物カートを走らせ、当たった敵を運んでいきます。敵を味方の方へ運んだり、遠ざけたりできます。', 'Sends a luggage cart that carries enemies away. Push them toward your team or out of the fight.'),
    skill('abilities/doorman/doorman_elevator.webp', '敵1人をホテルへ送り、しばらく戦いから外します。時間内に出口へ着けなかった敵は、追加のダメージを受けます。', 'Sends one enemy to a hotel, out of the fight. If they do not reach the exit in time, they take extra damage.'),
  ],
  72: [ // ビリー
    skill('abilities/punkgoat/goat_sigilslam.webp', 'バットを叩きつけ、近くの敵を引き寄せてから打ち上げます。', 'Slams a bat down, pulling enemies in and knocking them up.'),
    skill('abilities/punkgoat/goat_risingram.webp', '頭から突進し、当たった敵と一緒に空へ飛び上がります。当てると、次に使えるまでの時間が半分になります。', 'Charge headfirst and launch yourself and the enemy into the air. A hit halves the wait before you can use it again.'),
    skill('abilities/punkgoat/goat_blasted.webp', '殴ると弾が補充されます。発動中は、殴った敵に銃のダメージが増えます。殴って撃つ、を繰り返すのが基本です。', 'Punching refills ammo. While active, enemies you punched take more bullet damage. Punch, shoot and repeat.'),
    skill('abilities/punkgoat/goat_chaingang.webp', '近くの敵を鎖でつなぎ、移動スキルを使えなくします。少し後に全員を引き寄せてダメージを与えます。', 'Chains nearby enemies and blocks their movement skills. After a moment it pulls them all in and damages them.'),
  ],
  76: [ // グレイブス
    skill('abilities/necro/necro_skull.webp', '近くで何かが倒れるたびに力がたまり、投げると敵を攻撃し続ける頭を呼び出せます。', 'Collects a charge when something dies nearby. Throw it to summon a head that keeps attacking enemies.'),
    skill('abilities/necro/necro_hands.webp', '地面から手の壁を出します。通った敵はダメージを受けて動けなくなるので、狭い道をふさげます。', 'Raises a wall of hands. Enemies who cross it take damage and cannot move, so it blocks tight paths.'),
    skill('abilities/necro/necro_siphon.webp', '銃を当て続けると、敵の銃のダメージとスピリットへの強さを奪います。長く撃ち合うほど有利になります。', 'Keep shooting to steal the enemy\'s weapon damage and spirit resist. Long fights favour you.'),
    skill('abilities/necro/necro_gravestone.webp', '次々とグールを呼び出す墓石を置きます。グールは敵に近づいて爆発し、足を遅くします。', 'Places a gravestone that keeps spawning ghouls. They run at enemies, explode and slow them.'),
  ],
  77: [ // アポロ
    skill('abilities/fencer/fencer_sigil.webp', '目の前に爆発する印を残して、後ろへ跳びます。当たった敵は足が遅くなるので、近づかれたときに使います。', 'Leap back and leave an exploding mark that slows enemies. Use it when someone gets close.'),
    skill('abilities/fencer/fencer_riposte.webp', '構えている間にスキルか近接攻撃を受けると、防いで反撃の突進ができます。弾は跳ね返しますが、反撃にはつながりません。', 'Take a stance. If a skill or melee hits you, you block it and can strike back. Bullets bounce off but do not allow the counter.'),
    skill('abilities/fencer/fencer_lungingstab.webp', '好きな方向へ続けて突進し、前を突きます。ちょうどよいタイミングで離すと、ダメージが最大になります。', 'Lunge several times in any direction. Release at the right moment for full damage.'),
    skill('abilities/fencer/fencer_ult.webp', '遠くまで届く斬撃で、当たった敵の動きと回復を止め、最後に大ダメージを与えます。HPが半分より少ない敵ほど効きます。', 'A long slash that freezes enemies and stops healing, then deals huge damage. It is stronger on those below half HP.'),
  ],
  78: [ // デッドマン・ダニー
    skill('abilities/deadpack/deadpack_salvo.webp', 'ミサイルを1列に並べ、少し後か敵が近づくと爆発させます。当たった敵にためた銃を撃つと、追加ダメージが入ります。', 'Plants a line of missiles that explode after a moment or when enemies come near. A charged shot on those hit deals extra damage.'),
    skill('abilities/deadpack/deadpack_chimera.webp', 'ジェットパックで空を飛びます。急降下を当てると敵を打ち上げますが、外すと自分の動きが止まります。', 'Fly with a jetpack. Diving onto enemies knocks them up, but if you miss, you stun yourself.'),
    skill('abilities/deadpack/deadpack_thermalmass.webp', '燃料を吹きつけてダメージを与え続け、敵を銃に弱くします。最後は大きく爆発して、自分が後ろへ飛びます。', 'Sprays fuel that keeps damaging and weakens enemies to bullets. It ends in a blast that pushes you back.'),
    skill('abilities/deadpack/deadpack_flight.webp', '敵1人をつかんで空へ飛び、地面へ叩きつけます。HPが半分より少ない敵にはダメージが増えます。自分もダメージを受けます。', 'Grab one enemy, fly up and slam them down. It hurts more below half HP. You take damage too.'),
  ],
  79: [ // レム
    skill('abilities/familiar/familiar_pillow.webp', '枕を投げて、敵を大きく押し返します。当たると、他のスキルが早く使えるようになります。味方から敵を離せます。', 'Throws a pillow that knocks enemies far back. A hit makes your other skills ready sooner. Push enemies off your allies.'),
    skill('abilities/familiar/familiar_tag_along.webp', '味方に飛び乗って一緒に回復します。HPが減っているほど多く回復します。途中で別の味方にも飛び移れます。', 'Jump onto an ally and heal you both, more when HP is low. You can hop to other allies during it.'),
    skill('abilities/familiar/familiar_helpers.webp', '小さな助手を送り出します。味方につけると守りと足の速さを上げ、トルーパーにつけると強くし、木箱集めもしてくれます。', 'Sends little helpers. They protect and speed up allies, strengthen troopers, or collect boxes for you.'),
    skill('abilities/familiar/familiar_sleep.webp', '壁も通り抜ける視線で敵の足を遅くし、移動スキルを封じます。最後まで視線の中にいた敵は眠り、起きるときに大ダメージを受けます。', 'A gaze through walls that slows enemies and blocks movement skills. Those still in it at the end sleep, then take big damage.'),
  ],
  80: [ // シルバー
    skill('abilities/werewolf/werewolf_slamfire.webp', 'すぐに弾を補充し、速く連射します。最初の数発は敵のHPに応じた追加ダメージが入ります。', 'Instantly reload and shoot fast. The first few shots deal extra damage based on the enemy\'s HP.'),
    skill('abilities/werewolf/werewolf_jumpback.webp', '敵に突進して蹴り、離れます。近づかれたときや、位置を変えたいときに使います。', 'Dash in, kick and spring away. Use it when someone gets close or to change position.'),
    skill('abilities/werewolf/werewolf_bola.webp', '縄を投げて敵の足を遅くし、移動スキルとスタミナを使えなくします。当てた敵は逃げにくくなります。', 'Throws a bola that slows and blocks movement skills and stamina, so the enemy struggles to get away.'),
    skill('abilities/werewolf/werewolf_lycancurse.webp', 'ダメージを与えて力がたまると、人狼に変身します。HPと連射が上がり、スキルも変わります。変身したら一気に攻めます。', 'Dealing damage builds up to a werewolf form with more HP, faster attacks and new skills. Go all in when you transform.'),
  ],
  81: [ // セレステ
    skill('abilities/unicorn/unicorn_flare.webp', '前方に光を放ち、当たった敵に印をつけます。その敵を撃つと追加ダメージが入り、自分も回復します。', 'Flashes light in front of you to mark enemies. Shooting them deals extra damage and heals you.'),
    skill('abilities/unicorn/unicorn_shield.webp', '自分にバリアを張ります。バリアが壊れると周りの敵にダメージを与え、スキルを使えなくします。', 'Gives you a barrier. When it breaks, it damages nearby enemies and stops them using skills.'),
    skill('abilities/unicorn/unicorn_luminousflux.webp', '空から光の柱を落とし、少し後に爆発させます。敵ヒーローに当てるほど、自分のスピリットダメージが上がります。', 'Calls down a beam that explodes after a moment. Each hero hit raises your spirit damage.'),
    skill('abilities/unicorn/unicorn_orb.webp', '敵から敵へ跳ね返る光の玉を撃ち、当たった敵の足を遅くします。敵が固まっているほど何度も当たります。', 'Fires an orb that bounces between enemies and slows them. The closer together they are, the more it hits.'),
  ],
  84: [ // ラットキング
    skill('abilities/ratking/ratking_grenade.webp', '何度か続けて爆発する爆弾を投げ、敵の足を遅くします。殴ると飛ばすこともできます。', 'Throws a grenade that explodes several times and slows enemies. You can punch it to send it flying.'),
    skill('abilities/ratking/ratking_swarm.webp', 'ネズミの群れを放ちます。噛まれた敵はダメージを受け続け、銃に弱くなります。敵はダッシュで振り払えます。', 'Releases rats that keep biting and weaken enemies to bullets. Enemies can shake them off by dashing.'),
    skill('abilities/ratking/ratking_shield.webp', '最大HPに応じたバリアを張ります。バリアがある間は、受けた弾をときどき撃った敵へ跳ね返します。', 'Gives you a barrier based on your max HP. While it holds, some bullets bounce back at the shooter.'),
    skill('abilities/ratking/ratking_flag.webp', '旗を立てて突進します。旗の近くの味方は足が速くなり、遅くされず、受けるダメージも減ります。', 'Plants a banner and charges. Allies near it move faster, cannot be slowed and take less damage.'),
  ],
  85: [ // ソロモン
    skill('abilities/chess/chessmaster_bishop.webp', 'その場に残る駒を置きます。動かすと、通り道の敵に当たって足を遅くし、少し後に斜めのマスでも攻撃します。', 'Places a piece that stays on the field. Move it to hit and slow enemies in its path, then strike diagonal squares.'),
    skill('abilities/chess/chessmaster_knight.webp', '味方か自分にバリアを張ります。攻撃を受けない状態で移動させることもできるので、危ない味方を逃がせます。', 'Gives an ally or yourself a barrier. The piece can also move without being hurt, so you can save someone in danger.'),
    skill('abilities/chess/chessmaster_rook.webp', 'まっすぐ進む駒を2つ放ち、当たった敵を動けなくします。壁で跳ね返り、途中で横へ分けることもできます。', 'Sends two pieces straight ahead that hold enemies in place. They bounce off walls and can split sideways.'),
    skill('abilities/chess/chessmaster_queen.webp', 'クイーンを落とし、少し後に直線のマスを攻撃します。当たった敵は動きが止まり、HPが少ないとその場で倒れます。', 'Drops a queen that strikes straight lines after a moment. Enemies hit are stunned, and low-HP ones die outright.'),
  ],
  86: [ // バイオレット
    skill('abilities/artist/artist_livingink.webp', '飛ぶ向きを操れる強い弾を3発撃つか、弾と敵の移動をさえぎるインクの壁を作るかを選べます。', 'Choose between 3 strong bullets you can steer and an ink wall that blocks bullets and movement.'),
    skill('abilities/artist/artist_brush.webp', '前へ筆の跡を残します。味方は長くすべれるようになり、通った敵はダメージを受けて足が遅くなります。', 'Paints a trail. Allies slide further on it, while enemies who cross it take damage and are slowed.'),
    skill('abilities/artist/artist_portrait.webp', '敵1人を見続けて絵を描き、ダメージを与えます。描き終わると動きを止め、落ちた絵を拾うと自分がずっと強くなります。', 'Keep one enemy in view to paint and damage them. Finishing stuns them and drops a sketch that makes you stronger for good.'),
    skill('abilities/artist/artist_landscape.webp', '中が見えない円形の壁を作り、中の味方を強化します。円から出た敵はダメージを受け、スキルも使えなくなります。', 'Paints a round wall that blocks sight and strengthens allies inside. Enemies who leave take damage and cannot use skills.'),
  ],
  87: [ // ナース・ハロウ
    skill('abilities/nurse/leech.webp', 'ヒル入りの瓶を投げてダメージを与え続け、敵の強化効果が続く時間も短くします。集めたヒルは他のスキルを強くします。', 'Throws leeches that deal damage over time and shorten the enemy\'s buffs. Collected leeches power up your other skills.'),
    skill('abilities/nurse/nurse_vapors.webp', '自分か味方1人の動きを一時的に速くします。ただし効果が切れると動きが遅くなり、その間に受けた分のダメージが後から来ます。', 'Speeds up you or one ally for a short time. When it ends, they slow down and the damage taken arrives late.'),
    skill('abilities/nurse/needle.webp', '銃に注射器を込め、味方を撃って回復します。敵にダメージを与えるほど、注射器を多く使えます。', 'Loads your gun with syringes that heal allies you shoot. Dealing damage earns more syringes.'),
    skill('abilities/nurse/medicine_bag.webp', '前方の敵にダメージを与え続けます。こちらを見ている敵は移動スキルを使えなくなり、最後には怖がって逃げ出します。', 'Damages enemies in front of you. Those looking at you lose their movement skills and finally run away in fear.'),
  ],
  88: [ // バーバ
    skill('abilities/baba/threadsap.webp', '糸を爆発させてダメージを与え、敵のスピリットを奪います。奪っている間は、自分の弾にも追加ダメージがつきます。', 'Threads explode to deal damage and steal the enemy\'s spirit. While you hold it, your bullets deal extra damage.'),
    skill('abilities/baba/strafing_run.webp', 'ベンチの脚が伸びて、速く高く動けます。普通に殴ると敵を押し返し、強く殴ると打ち上げて足を遅くします。', 'Your bench grows long legs, so you move faster and jump higher. Light melee pushes enemies back and heavy melee knocks them up and slows them.'),
    skill('abilities/baba/teapot_brew.webp', '紅茶の効果が3つ順番に変わります。味方を守るバリア、敵のスキルを封じる効果、敵を燃やす効果です。好きなところで止められます。', 'The tea cycles through 3 effects: a barrier for allies, blocking enemy skills, and burning enemies. You can pause it on the one you want.'),
    skill('abilities/baba/pigeon_launcher.webp', '前方の敵にパンを投げ続けて足を遅くし、最後にハトの群れが襲います。当たった敵はハトに変わります。パンを多く当てるほど強力です。', 'Throw bread at enemies in front to slow them, then pigeons attack and turn them into pigeons. More bread makes it stronger.'),
  ],
};
