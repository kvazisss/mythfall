# Assemble forest enemy effects and the first mushroom locomotion sheets.
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$script:Project=(Get-Location).Path
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path @((Join-Path $PSScriptRoot 'ForestRaster.cs'),(Join-Path $PSScriptRoot 'ForestCombatRaster.cs')) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

$sourceLayouts=@{
    wolfTrail=@{}
    # The outer edge of the peak dust ring starts left of the nominal cell.
    dust=@{ 1=@(512,0,981,512); 2=@(981,0,1536,512) }
    shards=@{}
    shooter=@{}
    bomber=@{}
}

function Read-Atlas($name) {
    Get-Content -LiteralPath (Resolve-Project "public/assets/atlases/$name.json") -Raw | ConvertFrom-Json -AsHashtable
}

function Save-ForestVfx($name,$cells,$columns) {
    [ForestCombatRaster]::PackEffect($cells.ToArray(),$columns,
        (Resolve-Project "assets/processed/vfx/forest/$name.png"),
        (Resolve-Project "public/assets/atlases/$name.png"))
}

function Build-WolfTrail {
    $id='forest_wolf_acceleration_trail_v01'
    $source=Open-Image 'assets/source/vfx/forest/forest_wolf_acceleration_trail_poses_v01.png'
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $poses=@()
    try {
        $poses=@(Get-Poses $source 3 2 $false $sourceLayouts.wolfTrail)
        $maxWidth=($poses | ForEach-Object {$_.Image.Width} | Measure-Object -Maximum).Maximum
        $maxHeight=($poses | ForEach-Object {$_.Image.Height} | Measure-Object -Maximum).Maximum
        $scale=[math]::Min(112.0/$maxWidth,52.0/$maxHeight)
        $angles=[ordered]@{N=-90;E=0;S=90;W=180}
        $opacity=@(.46,.79,1.00,.80,.52,.30)
        $windDrift=@(0,3,7,10,14,17)
        $clips=[ordered]@{}
        foreach($direction in $angles.Keys) {
            $start=$frames.Count
            foreach($i in 0..5) {
                # Source streak points toward E. Keep its near edge at the origin and let the dust drift behind.
                $shift=-$poses[$i].Image.Width*$scale/2-$windDrift[$i]
                $frames.Add([ForestCombatRaster]::Effect($poses[$i],$scale,4,$angles[$direction],$opacity[$i],$shift))
            }
            $clips["trail_$($direction.ToLowerInvariant())"]=Clip 'trail' $direction 15 $false ($start..($start+5))
        }
        Save-ForestVfx $id $frames 6
        $meta=Atlas-Meta $id 'forest_enemy_wolf_vfx' 6 256 $frames.Count @{x=128;y=128} $clips
        $meta.directions=@('N','E','S','W')
        $meta.render=[ordered]@{ layer='behind_actor'; anchor='actor_ground_pivot_at_emit'; space='world'; blend='normal'; reducedEffectsOpacity=.58 }
        $meta.sync=[ordered]@{sourceAtlas='forest_enemy_wolf_v02'; animation='accelerate'; marker='accelerate'; effectFrame=0; pauseWithSimulation=$true}
        Write-Json "public/assets/atlases/$id.json" $meta
        $meta
    } finally {
        foreach($cell in $frames) { $cell.Dispose() }
        foreach($pose in $poses) { $pose.Dispose() }
        $source.Dispose()
    }
}

function Build-GolemImpact {
    $id='forest_golem_impact_v01'
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $layers=@(
        @{name='dust';  source='forest_golem_impact_dust_poses_v01.png'; width=142; height=84; offset=1;  order=0; reduced=.58; opacity=@(.59,.87,1.00,.79,.51,.28)}
        @{name='shards';source='forest_golem_impact_shards_poses_v01.png'; width=115; height=92; offset=-5; order=1; reduced=.45; opacity=@(.64,.94,1.00,.86,.61,.36)}
    )
    $clips=[ordered]@{}
    $layerInfo=@()
    try {
        foreach($layer in $layers) {
            $source=Open-Image "assets/source/vfx/forest/$($layer.source)"
            $poses=@()
            try {
                $poses=@(Get-Poses $source 3 2 $false $sourceLayouts[$layer.name])
                $maxWidth=($poses | ForEach-Object {$_.Image.Width} | Measure-Object -Maximum).Maximum
                $maxHeight=($poses | ForEach-Object {$_.Image.Height} | Measure-Object -Maximum).Maximum
                $scale=[math]::Min($layer.width/$maxWidth,$layer.height/$maxHeight)
                $start=$frames.Count
                foreach($i in 0..5) {
                    $frames.Add([ForestCombatRaster]::Effect($poses[$i],$scale,$layer.offset,0,$layer.opacity[$i]))
                }
                $clips[$layer.name]=Clip $layer.name 'omni' 14 $false ($start..($start+5))
                $layerInfo+= [ordered]@{ id=$layer.name; order=$layer.order; reducedEffectsOpacity=$layer.reduced }
            } finally {
                foreach($pose in $poses) { $pose.Dispose() }
                $source.Dispose()
            }
        }
        Save-ForestVfx $id $frames 6
        $meta=Atlas-Meta $id 'forest_enemy_golem_vfx' 6 256 $frames.Count @{x=128;y=128} $clips
        $meta.layers=$layerInfo
        $meta.render=[ordered]@{ anchor='impact_point'; space='world'; blend='normal' }
        $meta.sync=[ordered]@{ sourceAtlas='forest_enemy_golem_v02';animation='attack';marker='impact';start=@('dust','shards');effectFrame=0;pauseWithSimulation=$true }
        Write-Json "public/assets/atlases/$id.json" $meta
        $meta
    } finally {
        foreach($cell in $frames) { $cell.Dispose() }
    }
}

$null=New-Item -ItemType Directory -Force (Resolve-Project 'assets/processed/vfx/forest')
$exports=[ordered]@{
    trail=(Build-WolfTrail)
    impact=(Build-GolemImpact)
    shooter=(Build-ForestLocomotion 'mushroom' 73 79 9 'forest_mushroom_shooter_poses_v01' $sourceLayouts.shooter @('charge','release','attack','hit','death'))
    bomber=(Build-ForestLocomotion 'blast_mushroom' 57 78 8 'forest_blast_mushroom_poses_v01' $sourceLayouts.bomber @('arm','detonate','attack','hit','death'))
    wolf=(Read-Atlas 'forest_enemy_wolf_v02')
    golem=(Read-Atlas 'forest_enemy_golem_v02')
}
$js=$exports | ConvertTo-Json -Depth 15 -Compress
("globalThis.forestFxMushrooms = " + $js + ";") | Set-Content -LiteralPath (Resolve-Project 'assets/previews/forest_fx_mushrooms_data_v01.js') -Encoding utf8
foreach($role in @('trail','impact','shooter','bomber')) {
    $m=$exports[$role]
    "$($m.id): $($m.frameCount) frames / $($m.clips.Count) clips"
}


$board=[ForestRaster]::Canvas(960,594)
$g=[ForestRaster]::Painter($board)
$font=[Drawing.Font]::new('Segoe UI',13)
$fontSmall=[Drawing.Font]::new('Segoe UI',10)
$ink=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(225,234,217))
$panel=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(43,60,46))
$bitmaps=@{}
try {
    $g.Clear([Drawing.Color]::FromArgb(23,35,31))
    foreach($name in $exports.Keys) { $bitmaps[$name]=Open-Image "public/assets/atlases/$($exports[$name].image)" }
    $g.DrawString('Волк · след ускорения',$font,$ink,24,12)
    $g.DrawString('Каменный голем · пыль и осколки при ударе',$font,$ink,489,12)
    $g.FillRectangle($panel,20,41,444,223)
    $g.FillRectangle($panel,485,41,454,223)
    Draw-PreviewFrame $g $bitmaps.trail $exports.trail $exports.trail.clips.trail_e.frames[2] 206 170 1.50
    Draw-PreviewFrame $g $bitmaps.wolf $exports.wolf $exports.wolf.clips.accelerate_e.frames[3] 263 170 1.50
    $phase=2
    Draw-PreviewFrame $g $bitmaps.golem $exports.golem $exports.golem.clips.attack_e.frames[2] 623 162 1.45
    Draw-PreviewFrame $g $bitmaps.impact $exports.impact $exports.impact.clips.dust.frames[$phase] 741 169 1.45
    Draw-PreviewFrame $g $bitmaps.impact $exports.impact $exports.impact.clips.shards.frames[$phase] 741 169 1.45

    $directionNames=[ordered]@{n='Север';e='Восток';s='Юг';w='Запад'}
    foreach($role in @('shooter','bomber')) {
        $top=if($role -eq 'shooter'){306}else{458}
        $title=if($role -eq 'shooter'){'Гриб-стрелок · движение'}else{'Взрывной гриб · движение'}
        $g.DrawString($title,$font,$ink,24,($top-27))
        $position=0
        foreach($direction in $directionNames.Keys) {
            $left=20+$position*234
            $g.FillRectangle($panel,$left,$top,213,122)
            $g.DrawString($directionNames[$direction],$fontSmall,$ink,($left+9),($top+7))
            Draw-PreviewFrame $g $bitmaps[$role] $exports[$role] $exports[$role].clips["walk_$direction"].frames[3] ($left+109) ($top+101) 1.12
            $position++
        }
    }
    [ForestRaster]::Save($board,(Resolve-Project 'assets/previews/forest_fx_mushrooms_contact_v01.png'))
} finally {
    foreach($image in $bitmaps.Values) { $image.Dispose() }
    $panel.Dispose();$ink.Dispose();$fontSmall.Dispose();$font.Dispose();$g.Dispose();$board.Dispose()
}
