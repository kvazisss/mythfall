# Rebuild and validate the production forest sprites and terrain on Windows PowerShell 7.
param([ValidateSet("All","Terrain","Sprites")][string]$Target = "All")
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$script:Project = (Get-Location).Path
Add-Type -AssemblyName System.Drawing
$drawingRefs = @('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach ($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if (Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) {
        $drawingRefs += $assembly
    }
}
Add-Type -Path (Join-Path $PSScriptRoot 'ForestRaster.cs') -ReferencedAssemblies $drawingRefs

function Path-FromRoot($path) { Join-Path $script:Project $path }
function Open-Image($path) { [Drawing.Bitmap]::new((Path-FromRoot $path)) }
function Write-Json($filename, $value) {
    $value | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath (Path-FromRoot $filename) -Encoding utf8
}
function Frame-Rect($index, $columns) {
    [ordered]@{
        index = $index; x = ($index % $columns) * 132 + 2
        y = [int][Math]::Floor($index / $columns) * 132 + 2; width = 128; height = 128
    }
}
function Sprite-Frame($pose, $scale, $sx, $sy, $dx, $dy, $opacity, $flash, $mirror) {
    [ForestRaster]::SpriteFrame($pose,$scale,$sx,$sy,$dx,$dy,$opacity,$flash,$mirror)
}

# Rows keep pose index, x/y scale, x/y displacement, opacity and flash.
$knight = [ordered]@{
    idle   = @{ fps=6;  loop=$true;  events=@{}; poses=@(
        ,@(0,1.00,1.00,0,0,1.00,0.00)
        ,@(0,1.00,1.014,0,0,1.00,0.00)
        ,@(0,1.00,1.02,0,0,1.00,0.00)
        ,@(0,1.00,1.009,0,0,1.00,0.00)
    ) }
    walk   = @{ fps=10; loop=$true;  events=@{0='footstep';3='footstep'}; poses=@(
        ,@(1,1.00,1.00,0,0,1.00,0.00)
        ,@(1,.99,1.01,0,-1,1.00,0.00)
        ,@(0,1.00,1.02,0,-2,1.00,0.00)
        ,@(2,1.00,1.00,0,0,1.00,0.00)
        ,@(2,.99,1.01,0,-1,1.00,0.00)
        ,@(0,1.00,1.02,0,-1,1.00,0.00)
    ) }
    attack = @{ fps=14; loop=$false; events=@{2='release'}; poses=@(
        ,@(3,.98,1.00,0,0,1.00,0.00)
        ,@(3,1.00,1.01,0,0,1.00,0.00)
        ,@(4,1.03,1.00,0,-1,1.00,0.00)
        ,@(5,1.00,1.00,0,0,1.00,0.00)
        ,@(5,.985,1.01,0,0,1.00,0.00)
        ,@(0,1.00,1.00,0,0,1.00,0.00)
    ) }
    hit    = @{ fps=12; loop=$false; events=@{0='impact'}; poses=@(
        ,@(6,1.00,.97,0,-1,1.00,.24)
        ,@(6,.98,.98,0,0,1.00,.12)
        ,@(6,1.00,1.00,0,0,1.00,.03)
        ,@(0,1.00,1.00,0,0,1.00,0.00)
    ) }
    death  = @{ fps=9;  loop=$false; events=@{5='end'}; poses=@(
        ,@(6,1.00,1.00,0,0,1.00,0.00)
        ,@(7,1.00,1.00,0,0,1.00,0.00)
        ,@(7,1.00,.96,0,0,.92,0.00)
        ,@(7,1.02,.92,0,0,.75,.03)
        ,@(7,1.02,.87,0,0,.48,.06)
        ,@(7,1.03,.82,0,0,.22,.11)
    ) }
    active = @{ fps=10; loop=$false; events=@{1='active'}; poses=@(
        ,@(3,.99,.99,0,0,1.00,0.00)
        ,@(8,1.00,1.00,0,0,1.00,.05)
        ,@(8,1.015,1.02,0,0,1.00,0.00)
        ,@(0,1.00,1.00,0,0,1.00,0.00)
    ) }
}
$slime = [ordered]@{
    idle   = @{ fps=6; loop=$true; events=@{}; poses=@(
        ,@(0,1.00,1.00,0,0,1.00,0.00)
        ,@(0,1.025,.95,0,0,1.00,0.00)
        ,@(0,.98,1.045,0,0,1.00,0.00)
        ,@(0,1.00,1.015,0,0,1.00,0.00)
    ) }
    walk   = @{ fps=9; loop=$true; events=@{0='contact';5='contact'}; poses=@(
        ,@(0,1.00,.98,0,0,1.00,0.00)
        ,@(1,1.00,1.00,0,0,1.00,0.00)
        ,@(2,1.00,1.00,0,-5,1.00,0.00)
        ,@(2,.98,1.03,0,-8,1.00,0.00)
        ,@(0,1.00,1.02,0,-3,1.00,0.00)
        ,@(1,.97,1.03,0,0,1.00,0.00)
    ) }
    attack = @{ fps=13; loop=$false; events=@{3='contact_attack'}; poses=@(
        ,@(0,1.00,1.00,0,0,1.00,0.00)
        ,@(1,1.04,.93,0,0,1.00,0.00)
        ,@(2,.99,1.05,0,-9,1.00,0.00)
        ,@(2,1.06,1.00,3,-4,1.00,0.00)
        ,@(1,1.05,1.00,0,0,1.00,0.00)
        ,@(0,1.00,1.00,0,0,1.00,0.00)
    ) }
    hit    = @{ fps=12; loop=$false; events=@{0='impact'}; poses=@(
        ,@(1,1.03,.91,0,0,1.00,.24)
        ,@(1,1.00,.96,0,0,1.00,.10)
        ,@(0,.985,1.04,0,0,1.00,0.00)
        ,@(0,1.00,1.00,0,0,1.00,0.00)
    ) }
    death  = @{ fps=9; loop=$false; events=@{5='end'}; poses=@(
        ,@(2,.99,.98,0,0,1.00,.16)
        ,@(1,1.02,1.00,0,0,1.00,.08)
        ,@(1,1.08,.72,0,0,.93,0.00)
        ,@(1,1.12,.53,0,0,.73,0.00)
        ,@(1,1.14,.36,0,0,.50,.02)
        ,@(1,1.15,.22,0,0,.23,.05)
    ) }
}
$dirs = @('N','E','S','W')
# Source positions for the southward strike extend left of the nominal center cell.
$layoutOverrides = @{
    s = @(
        ,@(0,0,405,431)
        ,@(405,0,811,431)
        ,@(811,0,1217,431)
        ,@(0,431,376,862)
        ,@(376,431,805,862)
        ,@(805,431,1217,862)
        ,@(0,862,405,1293)
        ,@(405,862,811,1293)
        ,@(811,862,1217,1293)
    )
    w = @(
        ,@(0,0,420,415)
        ,@(420,0,840,415)
        ,@(840,0,1261,415)
        ,@(0,415,395,831)
        ,@(395,415,840,831)
        ,@(840,415,1261,831)
        ,@(0,831,420,1247)
        ,@(420,831,840,1247)
        ,@(840,831,1261,1247)
    )
}

function Build-Sprites($id, $clips, $columns, $isKnight, $outputDirectory) {
    $frames = [Collections.Generic.List[Drawing.Bitmap]]::new()
    $metaClips = [ordered]@{}
    try {
        foreach ($direction in $dirs) {
            $lower = $direction.ToLowerInvariant()
            $mirror = (!$isKnight -and $direction -eq 'W')
            $poses = [Collections.Generic.List[ForestRaster+Pose]]::new()
            try {
                if ($isKnight) {
                    $source = Open-Image "assets/source/heroes/knight/hero_knight_${lower}_poses_v01.png"
                    try {
                        foreach ($i in 0..8) {
                            if ($layoutOverrides.ContainsKey($lower)) {
                                $box = $layoutOverrides[$lower][$i]
                                $poses.Add([ForestRaster]::GetPoseRegion($source,$box[0],$box[1],$box[2],$box[3],$true))
                            } else {
                                $poses.Add([ForestRaster]::GetPose($source,$i,3,3,$true))
                            }
                        }
                    } finally { $source.Dispose() }
                    $scale = [ForestRaster]::KnightScale($poses.ToArray())
                } else {
                    $source = Open-Image 'assets/source/enemies/forest/forest_slime_directions_v01.png'
                    $column = switch ($direction) { N { 2 } S { 0 } default { 1 } }
                    try {
                        foreach ($i in 0..2) { $poses.Add([ForestRaster]::GetPose($source,($i*3+$column),3,3,$false)) }
                    } finally { $source.Dispose() }
                    $base = $poses[0].Image
                    $scale = [math]::Min(74.0/$base.Width,50.0/$base.Height)
                    foreach ($pose in $poses) {
                        $scale = [math]::Min($scale,[math]::Min(92.0/$pose.Image.Width,85.0/$pose.Image.Height))
                    }
                }
                foreach ($name in $clips.Keys) {
                    $clip = $clips[$name]
                    $indices = @()
                    foreach ($spec in $clip.poses) {
                        $dx = [int]$spec[3]
                        $dy = [int]$spec[4]
                        if (!$isKnight -and $name -eq 'attack' -and $dx -ne 0) {
                            switch ($direction) {
                                N { $dy -= $dx; $dx = 0 }
                                W { $dx = -$dx }
                                S { $dy += $dx; $dx = 0 }
                            }
                        }
                        $indices += $frames.Count
                        $frames.Add((Sprite-Frame $poses[$spec[0]] $scale $spec[1] $spec[2] $dx $dy $spec[5] $spec[6] $mirror))
                    }
                    $events = @()
                    foreach ($eventIndex in $clip.events.Keys | Sort-Object) {
                        $events += [ordered]@{ offset = [int]$eventIndex; frame = $indices[$eventIndex]; event = $clip.events[$eventIndex] }
                    }
                    $metaClips["${name}_${lower}"] = [ordered]@{ name=$name; direction=$direction; fps=$clip.fps; loop=$clip.loop; frames=$indices; events=$events }
                }
            } finally { foreach ($pose in $poses) { $pose.Dispose() } }
        }
        $processed = Path-FromRoot "$outputDirectory/$id.png"
        $export = Path-FromRoot "public/assets/atlases/$id.png"
        [ForestRaster]::Pack($frames.ToArray(),$columns,$processed,$export,$false)
        $denseImage = [Drawing.Bitmap]::new($processed)
        $atlasImage = [Drawing.Bitmap]::new($export)
        try { [ForestRaster]::VerifySprites($denseImage,$atlasImage,$frames.Count,$columns) }
        finally { $atlasImage.Dispose(); $denseImage.Dispose() }
        $meta = [ordered]@{
            schemaVersion=1; id=$id; assetId=($id -replace '_v\d+$',''); image="$id.png"; frameWidth=128; frameHeight=128
            columns=$columns; rows=[int]($frames.Count/$columns); padding=2; stride=132
            imageWidth=$columns*132; imageHeight=[int]($frames.Count/$columns)*132
            frameCount=$frames.Count; pivot=@{x=64;y=108}; directions=$dirs
            directionSource=@{N='original';E='original';S='original';W=$(if($isKnight){'original'}else{'mirror_e'})}
            clips=$metaClips; frames=@(0..($frames.Count-1) | ForEach-Object { Frame-Rect $_ $columns })
            renderNotes='Кадры не содержат тени, следа оружия и визуала активной неуязвимости. Эти слои подключаются отдельно.'
        }
        Write-Json "public/assets/atlases/$id.json" $meta
        "$id : $($frames.Count) frames / $($metaClips.Count) clips"
    } finally { foreach ($frame in $frames) { $frame.Dispose() } }
}

function Build-Terrain {
    $source = 'assets/source/biomes/forest'
    $id = 'forest_terrain_tiles_v01'
    $processed = Path-FromRoot "assets/processed/biomes/forest/$id.png"
    $export = Path-FromRoot "public/assets/tiles/$id.png"
    [ForestRaster]::BuildTiles(
        (Path-FromRoot "$source/forest_ground_v01.png"),(Path-FromRoot "$source/forest_path_v01.png"),
        (Path-FromRoot "$source/forest_canopy_surface_v01.png"),(Path-FromRoot "$source/forest_water_surface_v01.png"),
        (Path-FromRoot "$source/forest_rock_bank_v01.png"),$processed,$export)
    $denseImage = [Drawing.Bitmap]::new($processed)
    $atlasImage = [Drawing.Bitmap]::new($export)
    try { [ForestRaster]::VerifyTiles($denseImage,$atlasImage) }
    finally { $atlasImage.Dispose(); $denseImage.Dispose() }
    $slots = [ordered]@{
        forest_tile_forest_floor=0; forest_tile_floor_light=1; forest_tile_floor_dark=2
        forest_tile_path=3; forest_tile_path_variant=4
        forest_tile_path_edge=11; forest_tile_path_outer=9; forest_tile_path_inner=15
        forest_tile_path_join_t=31; forest_tile_path_join_x=39
        forest_tile_barrier_edge=43; forest_tile_barrier_inner=47; forest_tile_barrier_outer=41
        forest_tile_liquid=71; forest_tile_liquid_edge=59; forest_tile_liquid_outer=57; forest_tile_liquid_inner=63
    }
    $tileFolder = "assets/processed/biomes/forest/tiles_v01"
    $null = New-Item -ItemType Directory -Force (Path-FromRoot $tileFolder)
    $sourceAtlas = [Drawing.Bitmap]::new($processed)
    try {
        foreach ($asset in $slots.Keys) {
            if ($asset -in @('forest_tile_forest_floor','forest_tile_path')) { continue }
            $index = $slots[$asset]
            $rect = [Drawing.Rectangle]::new(($index % 8 * 128),([int][Math]::Floor($index / 8) * 128),128,128)
            $tile = $sourceAtlas.Clone($rect,$sourceAtlas.PixelFormat)
            try { [ForestRaster]::Save($tile,(Path-FromRoot "$tileFolder/$asset.png")) }
            finally { $tile.Dispose() }
        }
    } finally { $sourceAtlas.Dispose() }
    $families = @(
        [ordered]@{ id='materials'; offset=0; count=8; keys=@('floor','floor_light','floor_dark','path','path_variant','canopy','water','bank_stone') }
        [ordered]@{ id='path_corners'; offset=8; count=16; rule='corner_mask'; materials=@('floor','path') }
        [ordered]@{ id='path_connections'; offset=24; count=16; rule='edge_mask'; materials=@('floor','path') }
        [ordered]@{ id='canopy_corners'; offset=40; count=16; rule='corner_mask'; materials=@('floor','canopy') }
        [ordered]@{ id='water_banks'; offset=56; count=16; rule='corner_mask'; materials=@('floor','bank_stone','water') }
    )
    $meta = [ordered]@{
        schemaVersion=1; id=$id; image="$id.png"; tileWidth=128; tileHeight=128
        columns=8; rows=9; frameCount=72; padding=2; stride=132
        imageWidth=1056; imageHeight=1188; pivot=@{x=0;y=0}
        cornerBits=@{nw=1;ne=2;se=4;sw=8}; edgeBits=@{n=1;e=2;s=4;w=8}
        families=$families; manifestSlots=$slots
        examples=@{ straight_n_s=29; bend_n_e=27; tee_n_e_s=31; cross=39; canopy_full=55; water_full=71 }
        frames=@(0..71 | ForEach-Object { Frame-Rect $_ 8 })
        geometry='Отдельная навигационная и коллизионная геометрия карты. Маска перехода описывает внешний вид.'
    }
    Write-Json "public/assets/tiles/$id.json" $meta
    "$id : 72 tiles / 5 families; exact neighbor edges and 2 px extrusion verified"
}

if ($Target -ne "Sprites") { Build-Terrain }
if ($Target -ne "Terrain") {
    Build-Sprites 'hero_knight_v01' $knight 10 $true 'assets/processed/heroes/knight'
    Build-Sprites 'forest_enemy_slime_v01' $slime 13 $false 'assets/processed/enemies/forest'
}
if ($Target -ne "All") { return }


$viewer = [ordered]@{}
foreach($pair in @(
    @('knight','public/assets/atlases/hero_knight_v01.json'),
    @('slime','public/assets/atlases/forest_enemy_slime_v01.json'),
    @('terrain','public/assets/tiles/forest_terrain_tiles_v01.json')
)){
    $viewer[$pair[0]] = Get-Content -LiteralPath (Path-FromRoot $pair[1]) -Raw | ConvertFrom-Json -AsHashtable
}
$js = $viewer | ConvertTo-Json -Depth 15 -Compress
("globalThis.forestProduction = " + $js + ";") | Set-Content -LiteralPath (Path-FromRoot 'assets/previews/forest_production_data_v01.js') -Encoding utf8





# Compact contact sheet for checking the four directions and the terrain families side by side.
$board = [ForestRaster]::Canvas(1040,712)
$brush = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(228,235,222))
$font = [Drawing.Font]::new('Segoe UI', 13)
$painter = [ForestRaster]::Painter($board)
try {
    $painter.Clear([Drawing.Color]::FromArgb(28,38,34))
    $painter.DrawString('Рыцарь и слизень · стойка и атака · север, восток, юг, запад',$font,$brush,18,8)
    foreach($which in @('knight','slime')) {
        $meta = $viewer[$which]; $image = Open-Image "public/assets/atlases/$($meta.image)"
        try {
            $p = 0
            foreach($motion in @('idle','attack')) {
                foreach($direction in @('n','e','s','w')) {
                    $clipData = $meta.clips["${motion}_${direction}"]
                    $index = $clipData.frames[$(if ($motion -eq 'attack') { 2 } else { 0 })]
                    $f = $meta.frames[$index]
                    $box = [Drawing.Rectangle]::new($f.x,$f.y,$f.width,$f.height)
                    $left = 12 + ($p % 4) * 125 + $(if($which -eq 'slime'){520}else{0})
                    $top = 30 + [int][Math]::Floor($p / 4) * 120
                    $destination = [Drawing.Rectangle]::new($left,$top,116,116)
                    $painter.DrawImage($image,$destination,$box,[Drawing.GraphicsUnit]::Pixel)
                    $p++
                }
            }
        } finally { $image.Dispose() }
    }
    $painter.DrawString('Тайлсет · материалы, края троп, стыки, границы крон и берега',$font,$brush,18,282)
    $terrain = Open-Image 'public/assets/tiles/forest_terrain_tiles_v01.png'
    try {
        foreach ($i in 0..71) {
            $f = $viewer.terrain.frames[$i]
            $box = [Drawing.Rectangle]::new($f.x,$f.y,$f.width,$f.height)
            $destination = [Drawing.Rectangle]::new((18 + ($i % 12) * 84),(316 + [int][Math]::Floor($i / 12) * 64),62,62)
            $painter.DrawImage($terrain,$destination,$box,[Drawing.GraphicsUnit]::Pixel)
        }
    } finally { $terrain.Dispose() }
    [ForestRaster]::Save($board,(Path-FromRoot 'assets/previews/forest_production_contact_v01.png'))
} finally {
    $painter.Dispose()
    $font.Dispose()
    $brush.Dispose()
    $board.Dispose()
}

# This layout demonstrates modules touching. It has no gameplay map or collision export.
$scene = [ForestRaster]::Canvas(960,576)
$g = [ForestRaster]::Painter($scene)
$terrain = Open-Image 'public/assets/tiles/forest_terrain_tiles_v01.png'
$border = @('11111111111','11011110111','00000000000')
$stream = @('00000000000','00111011111','01111111111')
$roads = @(
    @(0,2,1,2),@(1,2,2,2),@(2,2,3,2),@(3,2,4,2),@(4,2,5,2),@(5,2,6,2),@(6,2,7,2),@(7,2,8,2),@(8,2,9,2),
    @(3,2,3,3),@(3,3,4,3),@(4,3,5,3),@(5,3,6,3),@(6,3,7,3),@(7,3,7,2)
)
$roadMasks = @{}
foreach($link in $roads) {
    $from = "$($link[0]),$($link[1])"; $to = "$($link[2]),$($link[3])"
    $a=2; $b=8
    if($link[1] -lt $link[3]) { $a=4; $b=1 }
    elseif($link[1] -gt $link[3]) { $a=1; $b=4 }
    $roadMasks[$from] = $roadMasks[$from] -bor $a
    $roadMasks[$to] = $roadMasks[$to] -bor $b
}
try {
    for($y=0;$y -lt 6;$y++) {
        for($x=0;$x -lt 10;$x++) {
            $mask=0
            if($y -lt 2 -or $y -ge 4) {
                if($y -lt 2) { $heights=$border; $row=$y; $offset=40 }
                else { $heights=$stream; $row=$y-4; $offset=56 }
                $mask = [int]($heights[$row][$x] -eq '1') + 2*[int]($heights[$row][$x+1] -eq '1') +
                    4*[int]($heights[$row+1][$x+1] -eq '1') + 8*[int]($heights[$row+1][$x] -eq '1')
                $tileIndex = $offset+$mask
            } else {
                $tileIndex = 24 + [int]$roadMasks["$x,$y"]
            }
            $f=$viewer.terrain.frames[$tileIndex]
            $crop=[Drawing.Rectangle]::new($f.x,$f.y,$f.width,$f.height)
            $destination=[Drawing.Rectangle]::new($x*96,$y*96,96,96)
            $g.DrawImage($terrain,$destination,$crop,[Drawing.GraphicsUnit]::Pixel)
        }
    }
    foreach($placement in @(
        @('oak',50,68,124),@('oak',117,56,132),@('oak',395,72,108),@('oak',807,61,126),@('oak',864,68,98),
        @('arch',531,142,88),@('cottage',119,318,114),@('crystal_cyan',383,404,58),@('crystal_cyan',787,393,66)
    )) {
        $prop = Open-Image "assets/processed/biomes/forest/forest_prop_$($placement[0]).png"
        try { $g.DrawImage($prop,[int]$placement[1],[int]$placement[2],[int]$placement[3],[int]$placement[3]) }
        finally { $prop.Dispose() }
    }
    [ForestRaster]::Save($scene,(Path-FromRoot 'assets/previews/forest_terrain_layout_v01.png'))
} finally {
    $terrain.Dispose()
    $g.Dispose()
    $scene.Dispose()
}

