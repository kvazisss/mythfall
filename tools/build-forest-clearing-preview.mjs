import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const sources = {
  terrain: "tiles/forest_terrain_tiles_v01",
  props: "atlases/forest_pilot",
  knight: "atlases/hero_knight_v01",
  slime: "atlases/forest_enemy_slime_v01",
  wolf: "atlases/forest_enemy_wolf_v02",
  beetle: "atlases/forest_enemy_beetle_v02",
  shroom: "atlases/forest_enemy_mushroom_v02",
  king: "atlases/forest_boss_slime_king_v02",
  kingWarning: "atlases/forest_boss_slime_king_telegraph_v01",
  kingFx: "atlases/forest_boss_slime_king_attack_set_v01",
  ent: "atlases/forest_boss_ancient_ent_locomotion_v01",
};
for (const [index, attack] of ["roots", "arm_slam", "wood_spikes", "falling_branches"].entries()) {
  sources[attack] = "atlases/forest_boss_ancient_ent_" + attack + "_v01";
  sources[attack + "Fx"] = "atlases/forest_boss_ancient_ent_attack_" + (index + 1) + "_v01";
  sources[attack + "Warning"] = "atlases/forest_boss_ancient_ent_attack_" + (index + 1) + "_telegraph_v01";
}
const optional = Object.fromEntries([
  "forest_prop_canopy", "forest_prop_rock", "forest_prop_rune_tree",
  "pickup_xp_green", "pickup_xp_blue", "pickup_xp_purple", "pickup_xp_red", "pickup_xp_gold",
  "pickup_coin", "pickup_chest_mini", "pickup_chest_final",
].map(id => [id, "atlases/" + id + "_v01"]));

async function load(id, path, required) {
  let content;
  try {
    content = await readFile(new URL("public/assets/" + path + ".json", root), "utf8");
  } catch (error) {
    if (!required && error.code === "ENOENT") return null;
    throw error;
  }
  const { image, frames, clips, pivot, families, render } = JSON.parse(content.replace(/^\uFEFF/, ""));
  return [id, { url: "../../public/assets/" + path.slice(0, path.lastIndexOf("/") + 1) + image, frames, clips, pivot, families, render }];
}

const sheets = await Promise.all([
  ...Object.entries(sources).map(([id, path]) => load(id, path, true)),
  ...Object.entries(optional).map(([id, path]) => load(id, path, false)),
]);
const data = Object.fromEntries(sheets.filter(Boolean));
await writeFile(new URL("assets/previews/forest_clearing_data_v01.js", root),
  "globalThis.forestClearingAssets = " + JSON.stringify(data) + ";\n");
