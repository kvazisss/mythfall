$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$srcDir = Join-Path $root 'assets/source/ui/icons_v02'
$procDir = Join-Path $root 'assets/processed/ui/icons_v02'
$pubIcons = Join-Path $root 'public/assets/icons'
[void][IO.Directory]::CreateDirectory($procDir)

$code = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class IconSheetSlicerV3 {
    // Detects the TRUE dark gutter valleys globally across the entire sheet (no neighbor bleed!),
    // tightly crops inside each icon's bezel so art fills 100% edge-to-edge, and applies crisp sharpening.
    public static Dictionary<string, Bitmap> LoadAndSlice(string path, int cols, int rows, string[] names, int outSize) {
        var result = new Dictionary<string, Bitmap>();
        using (var src = new Bitmap(path)) {
            int W = src.Width, H = src.Height;
            Color bg = src.GetPixel(4, 4);

            // Project non-background pixel counts across entire sheet to find exact column & row bounds
            int[] colCount = new int[W];
            int[] rowCount = new int[H];
            for (int y = 0; y < H; y++) {
                for (int x = 0; x < W; x++) {
                    Color p = src.GetPixel(x, y);
                    int diff = Math.Abs(p.R - bg.R) + Math.Abs(p.G - bg.G) + Math.Abs(p.B - bg.B);
                    if (diff > 42) { colCount[x]++; rowCount[y]++; }
                }
            }

            var xBands = FindBands(colCount, cols, H / 12);
            var yBands = FindBands(rowCount, rows, W / 12);

            for (int r = 0; r < rows; r++) {
                for (int c = 0; c < cols; c++) {
                    int idx = r * cols + c;
                    if (idx >= names.Length || string.IsNullOrEmpty(names[idx])) continue;
                    int x0 = xBands[c].Item1, x1 = xBands[c].Item2;
                    int y0 = yBands[r].Item1, y1 = yBands[r].Item2;

                    // Refine tight box strictly within this icon's isolated band
                    int w = x1 - x0 + 1, h = y1 - y0 + 1;
                    int[] rHits = new int[h], cHits = new int[w];
                    for (int y = 0; y < h; y++) {
                        for (int x = 0; x < w; x++) {
                            Color p = src.GetPixel(x0 + x, y0 + y);
                            int diff = Math.Abs(p.R - bg.R) + Math.Abs(p.G - bg.G) + Math.Abs(p.B - bg.B);
                            if (diff > 45) { rHits[y]++; cHits[x]++; }
                        }
                    }
                    int lx = 0, rx = w - 1, ty = 0, by = h - 1;
                    int xt = Math.Max(6, h / 7), yt = Math.Max(6, w / 7);
                    while (lx < w - 1 && cHits[lx] < xt) lx++;
                    while (rx > lx && cHits[rx] < xt) rx--;
                    while (ty < h - 1 && rHits[ty] < yt) ty++;
                    while (by > ty && rHits[by] < yt) by--;

                    // Inset slightly (3.5%) to remove outer dark fringe so the crisp icon fills 100% of its frame
                    int bw = Math.Max(16, rx - lx + 1);
                    int bh = Math.Max(16, by - ty + 1);
                    int side = Math.Min(bw, bh);
                    int trim = (int)Math.Round(side * 0.035);
                    int cropSide = Math.Max(16, side - trim * 2);
                    int cx = x0 + lx + bw / 2;
                    int cy = y0 + ty + bh / 2;
                    int sx = Math.Max(0, Math.Min(W - cropSide, cx - cropSide / 2));
                    int sy = Math.Max(0, Math.Min(H - cropSide, cy - cropSide / 2));

                    var tile = new Bitmap(outSize, outSize, PixelFormat.Format32bppArgb);
                    using (var g = Graphics.FromImage(tile)) {
                        g.Clear(Color.Transparent);
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.SmoothingMode = SmoothingMode.HighQuality;
                        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        g.CompositingQuality = CompositingQuality.HighQuality;
                        g.DrawImage(src, new Rectangle(0, 0, outSize, outSize), new Rectangle(sx, sy, cropSide, cropSide), GraphicsUnit.Pixel);
                    }
                    SharpenInPlace(tile, 0.32f);
                    result[names[idx]] = tile;
                }
            }
        }
        return result;
    }

    private static List<Tuple<int, int>> FindBands(int[] hist, int expected, int minHits) {
        int n = hist.Length;
        var bands = new List<Tuple<int, int>>();
        int i = 0;
        while (i < n) {
            while (i < n && hist[i] < minHits) i++;
            if (i >= n) break;
            int s = i;
            while (i < n && hist[i] >= minHits) i++;
            int e = i - 1;
            if (e - s + 1 >= n / (expected * 3)) bands.Add(Tuple.Create(s, e));
        }
        if (bands.Count == expected) return bands;
        // Fallback: split evenly using minimum-hit valley search around expected boundaries
        bands.Clear();
        int step = n / expected;
        int prev = 0;
        for (int b = 0; b < expected; b++) {
            int next = (b == expected - 1) ? n - 1 : (b + 1) * step;
            if (b < expected - 1) {
                int lo = Math.Max(prev + 10, next - step / 4);
                int hi = Math.Min(n - 10, next + step / 4);
                int bestX = next, bestV = int.MaxValue;
                for (int x = lo; x <= hi; x++) {
                    if (hist[x] < bestV) { bestV = hist[x]; bestX = x; }
                }
                next = bestX;
            }
            bands.Add(Tuple.Create(prev, next));
            prev = next + 1;
        }
        return bands;
    }

    private static void SharpenInPlace(Bitmap bmp, float amount) {
        int w = bmp.Width, h = bmp.Height;
        using (var copy = (Bitmap)bmp.Clone()) {
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    Color c = copy.GetPixel(x, y);
                    if (c.A < 16) continue;
                    Color l = copy.GetPixel(x - 1, y), r = copy.GetPixel(x + 1, y);
                    Color u = copy.GetPixel(x, y - 1), d = copy.GetPixel(x, y + 1);
                    int nr = Clamp((int)Math.Round(c.R + amount * (4 * c.R - l.R - r.R - u.R - d.R)));
                    int ng = Clamp((int)Math.Round(c.G + amount * (4 * c.G - l.G - r.G - u.G - d.G)));
                    int nb = Clamp((int)Math.Round(c.B + amount * (4 * c.B - l.B - r.B - u.B - d.B)));
                    bmp.SetPixel(x, y, Color.FromArgb(c.A, nr, ng, nb));
                }
            }
        }
    }

    private static int Clamp(int v) { return v < 0 ? 0 : (v > 255 ? 255 : v); }

    public static void BuildAtlasFromJson(string jsonWidth, string jsonHeight, Dictionary<string, int[]> frames, Dictionary<string, Bitmap> pool, string outPng) {
        int w = int.Parse(jsonWidth);
        int h = int.Parse(jsonHeight);
        using (var atlas = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
            using (var g = Graphics.FromImage(atlas)) {
                g.Clear(Color.Transparent);
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.SmoothingMode = SmoothingMode.HighQuality;
                foreach (var kv in frames) {
                    if (!pool.ContainsKey(kv.Key)) {
                        throw new Exception("Missing sliced icon for key: " + kv.Key);
                    }
                    var rect = kv.Value;
                    g.DrawImage(pool[kv.Key], new Rectangle(rect[0], rect[1], rect[2], rect[3]));
                }
            }
            atlas.Save(outPng, ImageFormat.Png);
        }
    }
}
'@

if (-not ('IconSheetSlicerV3' -as [type])) {
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

$pool = New-Object 'System.Collections.Generic.Dictionary[string, System.Drawing.Bitmap]'

function Add-Sheet($file, $cols, $rows, [string[]]$names) {
    $path = Join-Path $srcDir $file
    $sliced = [IconSheetSlicerV3]::LoadAndSlice($path, $cols, $rows, $names, 128)
    foreach ($kv in $sliced.GetEnumerator()) {
        $pool[$kv.Key] = $kv.Value
    }
    Write-Output "Sliced $($sliced.Count) icons from $file"
}

Add-Sheet 'sheet_01_autoattacks_ignis_nerea_v02.png' 4 4 @(
    'fireball','ring','ignis_meteor_shower_icon','ignis_fire_blades_icon',
    'ignis_phoenix_icon','ignis_fire_trail_icon','ignis_volcano_icon','ignis_fire_breath_icon',
    'sphere','whirlpool','nerea_tidal_wave_icon','nerea_orbital_drops_icon',
    'nerea_water_elemental_icon','nerea_geyser_icon','nerea_water_whip_icon','nerea_healing_rain_icon'
)

Add-Sheet 'sheet_02_autoattacks_terra_zephyr_v02.png' 4 4 @(
    'boulder','quake','terra_stone_spikes_icon','terra_orbital_stones_icon',
    'terra_lesser_golem_icon','terra_stone_hail_icon','terra_shockwave_icon','terra_stone_hammer_icon',
    'blade','tornado','zephyr_wind_gust_icon','zephyr_orbital_feathers_icon',
    'zephyr_air_spirit_icon','zephyr_vortex_trail_icon','zephyr_air_volley_icon','zephyr_cutting_storm_icon'
)

Add-Sheet 'sheet_03_stat_passives_v02.png' 5 4 @(
    'stat_damage','stat_attack_speed','stat_crit_chance','stat_crit_damage','stat_projectiles',
    'stat_pierce','stat_cooldown','stat_area','stat_duration','stat_projectile_speed',
    'stat_hp','stat_regeneration','stat_armor','stat_dodge','stat_lifesteal',
    'stat_movement','stat_luck','stat_xp','stat_magnetism','stat_greed'
)

Add-Sheet 'sheet_04_mechanical_passives_synergies_v02.png' 4 3 @(
    'passive_ricochet','passive_kill_blast','passive_crit_heal','passive_frozen_damage',
    'passive_summon_damage','passive_knockback','passive_elite_damage','passive_boss_damage',
    'passive_low_hp_damage','passive_periodic_shield','first_hit','synergy_combo'
)

Add-Sheet 'sheet_05_pickups_chests_hud_v02.png' 4 4 @(
    'pickup_xp_green','pickup_xp_blue','pickup_xp_purple','pickup_xp_red',
    'pickup_xp_gold','pickup_coin','pickup_heart','pickup_magnet',
    'pickup_hourglass','pickup_bomb','pickup_boots','pickup_rage',
    'pickup_chest_mini','pickup_chest_final','kills','gold'
)

Add-Sheet 'sheet_06_heroes_kit_god_emblems_v02.png' 4 4 @(
    'sword','hero_archer_weapon_icon','hero_mage_weapon_icon','hero_druid_weapon_icon',
    'bastion','hero_archer_active_icon','hero_mage_active_icon','hero_druid_active_icon',
    'god_ignis_emblem','god_nerea_emblem','god_terra_emblem','god_zephyr_emblem',
    'god_frost_emblem','god_volt_emblem','god_solaris_emblem','god_nox_emblem'
)

Add-Sheet 'sheet_07_ui_controls_actions_v02.png' 4 4 @(
    'play','pause','upgrades','back',
    'reroll_free','reroll_rewarded','reroll_meta','reward_double',
    'revive','revive_rewarded','chest','quit',
    'success','cancel','error','encyclopedia'
)

# Aliases used by ui_icons_prototype_v01.json
$aliases = @{
    damage = 'stat_damage'
    haste = 'stat_attack_speed'
    speed = 'stat_movement'
    maxHp = 'stat_hp'
    armor = 'stat_armor'
    magnet = 'stat_magnetism'
    execute = 'passive_boss_damage'
    luck = 'stat_luck'
    xp = 'stat_xp'
    cooldown = 'stat_cooldown'
}
foreach ($k in $aliases.Keys) {
    $pool[$k] = $pool[$aliases[$k]]
}

$targets = @(
    'ui_autoattacks_v01',
    'ui_god_emblems_v01',
    'ui_god_emblems_v02',
    'ui_hero_kit_v01',
    'ui_passives_v01',
    'ui_pickups_v01',
    'ui_icons_prototype_v01'
)

foreach ($name in $targets) {
    $jsonPath = Join-Path $pubIcons "$name.json"
    $meta = Get-Content $jsonPath -Raw | ConvertFrom-Json
    $frames = New-Object 'System.Collections.Generic.Dictionary[string, int[]]'
    foreach ($prop in $meta.frames.PSObject.Properties) {
        $f = $prop.Value
        $frames[$prop.Name] = [int[]]@($f.x, $f.y, $f.width, $f.height)
    }
    $procPng = Join-Path $procDir "$name.png"
    [IconSheetSlicerV3]::BuildAtlasFromJson([string]$meta.width, [string]$meta.height, $frames, $pool, $procPng)
    Copy-Item -LiteralPath $procPng -Destination (Join-Path $pubIcons "$name.png") -Force
    Write-Output "Built & exported $name.png ($($frames.Count) icons)"
}
