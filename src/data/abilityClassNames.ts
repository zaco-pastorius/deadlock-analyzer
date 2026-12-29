/**
 * Internal names of each hero's four abilities, in the in-game order (slots 1 to 4). Damage in
 * the match metadata is stored under these. Source: signature1 to 4 of
 * https://api.deadlock-api.com/v1/assets/heroes
 */
export const ABILITY_CLASS_NAMES: Record<number, readonly [string, string, string, string]> = {
  1: ['ability_incendiary_projectile', 'ability_flame_dash', 'ability_afterburn', 'ability_fire_bomb'],
  2: ['citadel_ability_lightning_ball', 'citadel_ability_static_charge', 'ability_power_surge', 'citadel_ability_storm_cloud'],
  3: ['citadel_ability_hornet_chain', 'citadel_ability_hornet_leap', 'citadel_ability_hornet_sting', 'citadel_ability_hornet_snipe'],
  4: ['ability_blood_bomb', 'ability_life_drain', 'ability_blood_shards', 'ability_health_swap'],
  6: ['citadel_ability_bull_heal', 'citadel_ability_bull_charge', 'citadel_ability_passive_beefy', 'citadel_ability_bull_leap'],
  7: ['citadel_ability_card_toss', 'citadel_ability_projectmind', 'citadel_ability_wraith_rapidfire', 'citadel_ability_psychic_lift'],
  8: ['citadel_ability_shieldedsentry', 'citadel_ability_mobile_resupply', 'citadel_ability_fissure_wall', 'citadel_ability_rocket_barrage'],
  10: ['citadel_ability_chrono_pulse_grenade', 'citadel_ability_chrono_time_wall', 'citadel_ability_chrono_kinetic_carbine', 'citadel_ability_chrono_swap'],
  11: ['citadel_ability_stomp', 'citadel_ability_void_sphere', 'citadel_ability_nikuman', 'citadel_ability_self_vacuum'],
  12: ['ability_ice_grenade', 'ability_icepath', 'ability_icebeam', 'ability_ice_dome'],
  13: ['ability_sleep_dagger', 'ability_smoke_bomb', 'ability_stacking_damage', 'ability_bullet_flurry'],
  14: ['ability_explosive_barrel', 'ability_bounce_pad', 'ability_crackshot', 'ability_gravity_lasso'],
  15: ['citadel_ability_uppercut', 'citadel_ability_sticky_bomb', 'citadel_ability_hook', 'citadel_ability_bebop_laser_beam'],
  16: ['ability_nano_clustergrenade', 'ability_nano_dash', 'ability_nano_catform', 'ability_nano_shadow_pulse'],
  17: ['ability_charged_shot', 'ability_power_jump', 'ability_immobilize_trap', 'ability_guided_arrow'],
  18: ['ability_intimidate', 'ability_burrow', 'ability_throw_sand', 'ability_ult_combo'],
  19: ['citadel_ability_shiv_dagger', 'citadel_ability_shiv_dash', 'citadel_ability_shiv_defer_damage', 'citadel_ability_shiv_killing_blow'],
  20: ['citadel_ability_tengu_urn', 'citadel_ability_tangotether', 'citadel_ability_tengu_stone_form', 'citadel_ability_tengu_airlift'],
  25: ['ability_warden_crowd_control', 'ability_warden_high_alert', 'ability_warden_lock_down', 'ability_warden_riot_protocol'],
  27: ['citadel_ability_power_slash', 'citadel_ability_flying_strike', 'citadel_ability_healing_slash', 'citadel_ability_infinity_slash'],
  31: ['citadel_ability_lash_down_strike', 'citadel_ability_lash', 'ability_lash_flog', 'citadel_ability_lash_ultimate'],
  35: ['viscous_goo_grenade', 'viscous_restorative_goo', 'viscous_telepunch', 'viscous_goo_bowling_ball'],
  50: ['synth_barrage', 'synth_plasma_flux', 'synth_pulse', 'synth_affliction'],
  52: ['mirage_fire_beetles', 'mirage_tornado', 'mirage_sand_phantom', 'mirage_teleport'],
  58: ['ability_viper_debuffdagger', 'ability_viper_venom', 'ability_viper_snakedash', 'ability_viper_petrifybola'],
  60: ['ability_magician_magicbolt', 'ability_magician_cloneturret', 'ability_magician_animalhexarea', 'ability_magician_copyult'],
  63: ['ability_vampirebat_steallife', 'ability_vampirebat_batblink', 'ability_vampirebat_lovebites', 'ability_vampirebat_batswarm'],
  64: ['drifter_blood_blast', 'drifter_shadow_mark', 'ability_drifter_hunger', 'drifter_darkness'],
  65: ['ability_priest_flashbang', 'ability_priest_knockback', 'ability_priest_beartrap', 'ability_priest_weaponswap'],
  66: ['ability_frank_shocktarget2', 'ability_frank_selfzap', 'ability_frank_painaura', 'ability_frank_revive'],
  67: ['ability_bookworm_dragonfire', 'ability_bookworm_knightbarrier', 'ability_bookworm_aoemagic', 'ability_bookworm_knightcharge'],
  69: ['ability_doorman_bomb', 'ability_doorman_doorway', 'ability_doorman_luggage_cart', 'ability_doorman_hotel'],
  72: ['ability_punkgoat_ult', 'ability_punkgoat_goatflip', 'ability_punkgoat_blasted', 'ability_punkgoat_tether'],
  76: ['ability_necro_hauntingskull', 'ability_necro_zombiewall', 'ability_necro_fear', 'ability_necro_gravestone'],
  77: ['ability_fencer_throwblade', 'ability_fencer_riposte', 'ability_fencer_lunge', 'ability_fencer_ultimate'],
  78: ['ability_deadpack_chargeblast', 'ability_deadpack_rocketeer', 'ability_deadpack_flamethrower', 'ability_deadpack_ultimate'],
  79: ['ability_familiar_ability02', 'ability_familiar_attach', 'ability_familiar_helpinghands', 'ability_familiar_ability01'],
  80: ['ability_werewolf_unloadgun', 'ability_werewolf_kickflip', 'ability_werewolf_netshot', 'ability_werewolf_transformation'],
  81: ['ability_unicorn_radiantblast', 'ability_unicorn_prismaticguard', 'ability_unicorn_luminousstrike', 'ability_unicorn_dazzlingorb'],
  84: ['ability_ratking_scrap_grenade', 'ability_ratking_ratnibble', 'ability_ratking_ratarmor', 'ability_ratking_standard_bearer'],
  85: ['ability_chessmaster_throwbishop', 'ability_chessmaster_knightbuff', 'ability_chessmaster_forkpiece', 'ability_chessmaster_queen'],
  86: ['ability_artist_homingbrush', 'ability_artist_rollingprojectile', 'ability_artist_tether', 'ability_artist_bamboogrove'],
  87: ['ability_nurse_leech_therapy', 'ability_nurse_adrenaline_rush', 'ability_nurse_healing_needles', 'ability_nurse_fear'],
  88: ['ability_baba_bubbling_brew', 'ability_baba_bench_run', 'ability_baba_hexing_brew', 'ability_baba_ultimate_2'],
};

/** Abilities that replace the normal ones for a while, filed under the ability that brings them. */
export const EXTRA_ABILITY_CLASSES: Record<string, readonly [heroId: number, slot: 1 | 2 | 3 | 4]> = {
  ability_werewolf_frenzy: [80, 4],
  ability_werewolf_maulingleap: [80, 4],
  ability_werewolf_cripplingslash: [80, 4],
};
