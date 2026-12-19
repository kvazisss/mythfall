import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const actors = {
  knight: "hero_knight_v01", archer: "hero_archer_v02", mage: "hero_mage_v02", druid: "hero_druid_v02",
  berserker: "hero_berserker_v06", assassin: "hero_assassin_v06", necromancer: "hero_necromancer_v06",
  summon: "summon_druid_ent_v01", slime: "forest_enemy_slime_v01", wolf: "forest_enemy_wolf_v02",
  golem: "forest_enemy_golem_v02", shooter: "forest_enemy_mushroom_v02", bomb: "forest_enemy_blast_mushroom_v02",
  witch: "forest_enemy_witch_v02", spirit: "forest_enemy_spirit_v02", fairy: "forest_enemy_fairy_v02",
  boar: "forest_enemy_boar_v02", beetle: "forest_enemy_beetle_v02", king: "forest_boss_slime_king_v02",
  alpha: "forest_boss_alpha_wolf_v02", colossus: "forest_boss_mushroom_colossus_v02",
  ent: "forest_boss_ancient_ent_locomotion_v01", entDeath: "forest_boss_ancient_ent_reactions_v01",
  rootsActor: "forest_boss_ancient_ent_roots_v01", slamActor: "forest_boss_ancient_ent_arm_slam_v01",
  spikesActor: "forest_boss_ancient_ent_wood_spikes_v01", branchesActor: "forest_boss_ancient_ent_falling_branches_v01",
};
const effects = {
  sword: "hero_knight_weapon_vfx_v01", bastion: "hero_knight_active_vfx_v01",
  archerActive: "hero_archer_active_vfx_v01", mageActive: "hero_mage_active_vfx_v01",
  druidActive: "hero_druid_active_vfx_v01", natureShot: "hero_druid_weapon_vfx_v01",
  berserkerWeapon: "hero_berserker_weapon_vfx_v01", assassinWeapon: "hero_assassin_weapon_vfx_v01",
  necromancerWeapon: "hero_necromancer_weapon_vfx_v01",
  berserkerActive: "hero_berserker_active_vfx_v01", assassinActive: "hero_assassin_active_vfx_v01",
  necromancerActive: "hero_necromancer_active_vfx_v01",
  shot: "forest_mushroom_shot_kenney_v02", explosion: "forest_mushroom_burst_kenney_v02",
  roots: "forest_boss_ancient_ent_attack_1_v01", slam: "forest_boss_ancient_ent_attack_2_v01",
  spikes: "forest_boss_ancient_ent_attack_3_v01", branches: "forest_boss_ancient_ent_attack_4_v01",
  kingFx: "forest_boss_slime_king_attack_set_v01", alphaFx: "forest_boss_alpha_wolf_attack_set_v01",
  colossusFx: "forest_boss_mushroom_colossus_attack_set_v01",
  witchFx: "forest_enemy_witch_vfx_v01", spiritFx: "forest_enemy_spirit_vfx_v01", fairyFx: "forest_enemy_fairy_vfx_v01",
  beetleFx: "forest_enemy_beetle_vfx_v01",
};
const pickups = [
  "pickup_xp_green", "pickup_xp_blue", "pickup_xp_purple", "pickup_xp_red", "pickup_xp_gold",
  "pickup_coin", "pickup_chest_mini", "pickup_chest_final",
];
const props = {
  pilot: "forest_pilot", canopy: "forest_prop_canopy_v01", rock: "forest_prop_rock_v01", runeTree: "forest_prop_rune_tree_v01",
  forestDetails: "forest_detail_props_v01", fireDetails: "fire_detail_props_v01", worldPickups: "shared_pickups_world_v01",
};
const atlas = { ...actors, ...effects, ...props, ...Object.fromEntries(pickups.map(id => [id, id + "_v01"])) };
const skyMaterials = Object.fromEntries(["south", "west", "north", "east"].map(id => [id, "tiles/sky_" + id + "_materials_v01"]));
const sources = { terrain: "tiles/forest_terrain_tiles_v01", fireMaterials: "tiles/fire_materials_v01", ...skyMaterials, ...Object.fromEntries(Object.entries(atlas)
  .map(([id, name]) => [id, "atlases/" + name])) };

const library = Object.fromEntries(await Promise.all(Object.entries(sources).map(async ([id, path]) => {
  const json = await readFile(new URL("public/assets/" + path + ".json", root), "utf8");
  const { image, frames, clips, pivot, families } = JSON.parse(json.replace(/^\uFEFF/, ""));
  return [id, { url: "../public/assets/" + path.split("/")[0] + "/" + image, frames, clips, pivot, families }];
})));
await writeFile(new URL("prototype/visuals-data.js", root),
  "globalThis.mythfallVisualAssets = " + JSON.stringify(library) + ";\n");
