$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
$rasterFiles='ForestRaster.cs','ForestCombatRaster.cs','ForestMinibossRaster.cs'
Add-Type -Path @($rasterFiles | ForEach-Object {Join-Path $PSScriptRoot $_}) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

$assetId='forest_boss_ancient_ent'
$id="${assetId}_locomotion_v01"
$sourcePath='assets/source/enemies/forest/forest_ancient_ent_poses_v01.png'
$atlasDir='public/assets/atlases'
$directions=[ordered]@{N=2;E=1;S=0;W=3}
$cell=512
$columns=6
# The art already has a transparent interior margin. A tight grid fits a 4096 px texture.
$padding=0

# Source row, width multiplier, height multiplier and ground-relative vertical offset.
$gaits=[ordered]@{
    idle=@{fps=6;steps=@(
        @(0,1.000,1.000,0), @(0,1.004,1.008,0), @(0,1.008,1.016,0),
        @(0,1.010,1.022,0), @(0,1.007,1.017,0), @(0,1.003,1.008,0))}
    walk=@{fps=7;steps=@(
        @(1,1.004,.993,0), @(1,1.007,1.013,-3), @(0,1.000,1.017,-5),
        @(2,1.004,.993,0), @(2,1.007,1.014,-3), @(0,1.000,1.010,-4))}
}

$source=Open-Image $sourcePath
$poses=[Collections.Generic.List[ForestRaster+Pose]]::new()
$frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
$clips=[ordered]@{}
try {
    foreach($i in 0..11) {
        $poses.Add([ForestRaster]::GetPose($source,$i,4,3,$true))
    }
    $scale=330.0/$poses[0].Image.Height
    foreach($pose in $poses) {
        $scale=[Math]::Min($scale,[Math]::Min(400.0/$pose.Image.Width,354.0/$pose.Image.Height))
    }
    foreach($direction in $directions.Keys) {
        $column=$directions[$direction]
        foreach($name in $gaits.Keys) {
            $gait=$gaits[$name]
            $start=$frames.Count
            foreach($step in $gait.steps) {
                # The two original west stride poses lead with the same leg.
                $mirror=$direction -eq 'W' -and $step[0] -eq 2
                $poseColumn=if($mirror){$directions.E}else{$column}
                $pose=$poses[$step[0]*4+$poseColumn]
                $frames.Add([ForestMinibossRaster]::GroundedPoseFrame(
                    $pose,$scale,$step[1],$step[2],$step[3],$mirror,$cell))
            }
            $events=@()
            if($name -eq 'walk') {
                $events=@(
                    @{offset=0;frame=$start;event='footstep'}
                    @{offset=3;frame=$start+3;event='footstep'}
                )
            }
            $clips["${name}_$($direction.ToLowerInvariant())"]=Clip $name $direction $gait.fps $true ($start..($frames.Count-1)) $events
        }
    }
    [ForestCombatRaster]::PackEffect($frames.ToArray(),$columns,
        (Resolve-Project "assets/processed/enemies/forest/$id.png"),
        (Resolve-Project "$atlasDir/$id.png"),$true,$padding)
    $meta=Atlas-Meta $id $assetId $columns $cell $frames.Count @{x=256;y=432} $clips $padding
    $meta.directions=@($directions.Keys)
    $meta.directionSource=@{N='original';E='original';S='original';W='original_with_mirrored_east_step'}
    $meta.sourcePoseSheet=$sourcePath
    $meta.productionScope=@{
        stage='locomotion';included=@('idle','walk')
        pending=@('roots','arm_slam','wood_spikes','falling_branches','hit','death')
    }
    Write-Json "$atlasDir/$id.json" $meta
} finally {
    foreach($frame in $frames) { $frame.Dispose() }
    foreach($pose in $poses) { $pose.Dispose() }
    $source.Dispose()
}

$preview=[ForestRaster]::Canvas(1100,438)
$graphics=[ForestRaster]::Painter($preview)
$font=[Drawing.Font]::new('Segoe UI',11)
$atlas=Open-Image "$atlasDir/$($meta.image)"
try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    $graphics.DrawString('Древний энт',$font,[Drawing.Brushes]::White,15,16)
    $graphics.DrawString('Покой',$font,[Drawing.Brushes]::White,15,112)
    $graphics.DrawString('Шаг',$font,[Drawing.Brushes]::White,15,298)
    $column=0
    foreach($direction in $directions.Keys) {
        $x=188+248*$column
        $label=@{N='Север';E='Восток';S='Юг';W='Запад'}[$direction]
        $graphics.DrawString($label,$font,[Drawing.Brushes]::White,($x-19),16)
        $lower=$direction.ToLowerInvariant()
        $idle=$meta.clips["idle_$lower"].frames[0]
        $walk=$meta.clips["walk_$lower"].frames
        Draw-PreviewFrame $graphics $atlas $meta $idle $x 213 .44
        Draw-PreviewFrame $graphics $atlas $meta $walk[0] ($x-49) 386 .33
        Draw-PreviewFrame $graphics $atlas $meta $walk[3] ($x+67) 386 .33
        $column++
    }
    [ForestRaster]::Save($preview,(Resolve-Project 'assets/previews/forest_ent_locomotion_contact_v01.png'))
} finally { $atlas.Dispose(); $font.Dispose(); $graphics.Dispose(); $preview.Dispose() }
