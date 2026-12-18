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

$atlasDir='public/assets/atlases'
$directions=[ordered]@{N=2;E=1;S=0;W=1}
$colossusSource='assets/source/enemies/forest/forest_mushroom_colossus_poses_v01.png'
$profiles=[ordered]@{
    slime_king=@{
        title='Король слизней';donor='forest_enemy_slime_v01';walkFps=8
        pending=@('windup','jump_aoe','recovery','hit','death')
    }
    alpha_wolf=@{
        title='Альфа-волк';donor='forest_enemy_wolf_locomotion_v01';walkFps=11
        pending=@('windup','dash','recovery','hit','death')
    }
    mushroom_colossus=@{
        title='Грибной колосс';source=$colossusSource;walkFps=7
        pending=@('windup','spores','recovery','hit','death')
    }
}

function Add-DonorFrames($frames,$clips,$kind,$spec) {
    $donor=Get-Content -LiteralPath (Resolve-Project "$atlasDir/$($spec.donor).json") -Raw | ConvertFrom-Json -AsHashtable
    $bitmap=Open-Image "$atlasDir/$($donor.image)"
    try {
        foreach($direction in $directions.Keys) {
            # The ruff is authored in the east-facing image and reflected with its donor.
            $inputDirection=if($kind -eq 'alpha_wolf' -and $direction -eq 'W'){'e'}else{$direction.ToLowerInvariant()}
            foreach($name in 'idle','walk') {
                $previous=$donor.clips["${name}_$inputDirection"]
                $start=$frames.Count
                foreach($index in $previous.frames) {
                    $frame=$donor.frames[$index]
                    $crop=[Drawing.Rectangle]::new($frame.x,$frame.y,$frame.width,$frame.height)
                    $art=$bitmap.Clone($crop,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
                    try { $frames.Add([ForestMinibossRaster]::FromDonor($art,$kind,$direction)) }
                    finally { $art.Dispose() }
                }
                $fps=if($name -eq 'walk'){$spec.walkFps}else{$previous.fps}
                $events=@(foreach($event in $previous.events) {
                    @{offset=$event.offset;frame=$start+$event.offset;event=$event.event}
                })
                $clips["${name}_$($direction.ToLowerInvariant())"]=Clip $name $direction $fps $true ($start..($frames.Count-1)) $events
            }
        }
    } finally { $bitmap.Dispose() }
}

function Add-ColossusFrames($frames,$clips,$spec) {
    $bitmap=Open-Image $spec.source
    $gaits=[ordered]@{
        idle=@{fps=6;steps=@(
            @(0,1.00,1.00,0), @(0,1.00,1.012,0), @(0,1.01,1.021,0), @(0,1.00,1.009,0))}
        walk=@{fps=$spec.walkFps;steps=@(
            @(1,1.00,1.00,0), @(1,1.00,1.014,-2), @(0,1.00,1.018,-3),
            @(2,1.00,1.00,0), @(2,1.00,1.014,-2), @(0,1.00,1.009,-1))}
    }
    try {
        foreach($direction in $directions.Keys) {
            $poses=[Collections.Generic.List[ForestRaster+Pose]]::new()
            $first=$directions[$direction]*3
            try {
                foreach($index in $first..($first+2)) {
                    $poses.Add([ForestRaster]::GetPose($bitmap,$index,3,3,$true))
                }
                $scale=152.0/$poses[0].Image.Height
                foreach($pose in $poses) {
                    $scale=[Math]::Min($scale,[Math]::Min(192.0/$pose.Image.Width,174.0/$pose.Image.Height))
                }
                foreach($name in $gaits.Keys) {
                    $gait=$gaits[$name]
                    $start=$frames.Count
                    foreach($step in $gait.steps) {
                        $mirror=($direction -eq 'W') -or ($direction -in 'N','S' -and $step[0] -eq 2)
                        $frames.Add([ForestMinibossRaster]::GroundedPoseFrame(
                            $poses[$step[0]],$scale,$step[1],$step[2],$step[3],$mirror))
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
            } finally { foreach($pose in $poses) { $pose.Dispose() } }
        }
    } finally { $bitmap.Dispose() }
}

function Build-Miniboss($kind,$spec) {
    $assetId="forest_boss_$kind"
    $id="${assetId}_locomotion_v01"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    try {
        if($spec.donor) { Add-DonorFrames $frames $clips $kind $spec }
        else { Add-ColossusFrames $frames $clips $spec }
        $columns=10
        [ForestCombatRaster]::PackEffect($frames.ToArray(),$columns,
            (Resolve-Project "assets/processed/enemies/forest/$id.png"),
            (Resolve-Project "$atlasDir/$id.png"))
        $meta=Atlas-Meta $id $assetId $columns 256 $frames.Count @{x=128;y=216} $clips
        $meta.directions=@($directions.Keys)
        $meta.directionSource=@{N='original';E='original';S='original';W='mirror_e'}
        $meta.productionScope=@{stage='locomotion';included=@('idle','walk');pending=$spec.pending}
        if($spec.donor) { $meta.donorAtlas="$($spec.donor).json" }
        else { $meta.sourcePoseSheet=$spec.source }
        Write-Json "$atlasDir/$id.json" $meta
        $meta
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$library=[ordered]@{}
foreach($kind in $profiles.Keys) {
    $library[$kind]=Build-Miniboss $kind $profiles[$kind]
}

$art=[ForestRaster]::Canvas(1100,578)
$graphics=[ForestRaster]::Painter($art)
$font=[Drawing.Font]::new('Segoe UI',11)
try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    foreach($column in 0..3) {
        $graphics.DrawString(@('Север','Восток','Юг','Запад')[$column],$font,[Drawing.Brushes]::White,(174+234*$column),15)
    }
    $row=0
    foreach($kind in $library.Keys) {
        $meta=$library[$kind]
        $atlas=Open-Image "$atlasDir/$($meta.image)"
        try {
            $graphics.DrawString($profiles[$kind].title,$font,[Drawing.Brushes]::White,12,(102+174*$row))
            foreach($column in 0..3) {
                $direction=@('n','e','s','w')[$column]
                $idle=$meta.clips["idle_$direction"].frames[0]
                $walk=$meta.clips["walk_$direction"].frames[2]
                $x=186+234*$column
                $y=174+174*$row
                Draw-PreviewFrame $graphics $atlas $meta $idle $x $y .57
                Draw-PreviewFrame $graphics $atlas $meta $walk ($x+113) $y .57
            }
        } finally { $atlas.Dispose() }
        $row++
    }
    [ForestRaster]::Save($art,(Resolve-Project 'assets/previews/forest_miniboss_locomotion_contact_v01.png'))
} finally { $font.Dispose(); $graphics.Dispose(); $art.Dispose() }
