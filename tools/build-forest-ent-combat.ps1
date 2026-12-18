$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
$rasterFiles='ForestRaster.cs','ForestCombatRaster.cs','ForestEntCombatRaster.cs'
Add-Type -Path @($rasterFiles | ForEach-Object {Join-Path $PSScriptRoot $_}) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

# Pose (idle, left step, right step), width, height, forward, vertical, lean,
# opacity, hit flash and arm lift. Positional offsets are in 512 px atlas units.
$roots=[ordered]@{
    roots_windup=@{fps=11;markers=@{0='roots_warn'};steps=@(
        @(0,1.00,1.00,0,0,0,1,0,0), @(0,1.01,.98,-2,0,-2,1,.02,-4),
        @(0,1.03,.96,-3,0,-4,1,.04,-6), @(1,1.03,.93,-4,0,-5,1,.08,-9),
        @(1,1.05,.90,-4,1,-6,1,.10,-12), @(0,1.07,.88,-4,1,-7,1,.12,-13))}
    roots=@{fps=13;markers=@{2='roots_release'};steps=@(
        @(0,1.07,.88,-4,1,-7,1,.12,-13), @(1,1.07,.92,1,0,1,1,.17,-17),
        @(1,1.12,.87,8,2,11,1,.25,-22), @(1,1.09,.90,6,1,8,1,.16,-14),
        @(0,1.06,.94,3,0,4,1,.09,-8), @(0,1.04,.96,2,0,2,1,.04,-5))}
    roots_recovery=@{fps=11;markers=@{3='roots_pose_ready'};steps=@(
        @(0,1.04,.96,2,0,2,1,.04,-5), @(1,1.02,.98,1,0,0,1,.02,-3),
        @(0,1.01,.99,0,0,0,1,0,-1), @(0,1,1,0,0,0,1,0,0))}
}
$slam=[ordered]@{
    arm_slam_windup=@{fps=11;markers=@{0='arm_slam_warn'};steps=@(
        @(0,1.00,1.00,0,0,0,1,0,0), @(1,.99,1.02,-1,-1,-1,1,.01,8),
        @(1,.98,1.03,-2,-2,-4,1,.03,19), @(2,.99,1.055,-4,-3,-5,1,.06,31),
        @(2,1.00,1.065,-5,-4,-7,1,.09,42), @(1,1.01,1.07,-5,-4,-8,1,.12,48))}
    arm_slam=@{fps=15;markers=@{0='arm_arc_start';2='arm_slam_impact'};steps=@(
        @(1,1.01,1.07,-5,-4,-8,1,.12,48), @(2,1.02,1.02,1,-2,1,1,.15,18),
        @(1,1.12,.84,10,3,13,1,.29,-24), @(1,1.13,.81,8,4,11,1,.22,-23),
        @(0,1.09,.88,6,2,7,1,.11,-16), @(0,1.06,.91,4,1,5,1,.07,-10))}
    arm_slam_recovery=@{fps=11;markers=@{3='arm_slam_pose_ready'};steps=@(
        @(0,1.06,.91,4,1,5,1,.07,-10), @(1,1.04,.95,2,0,2,1,.03,-5),
        @(0,1.01,.98,0,0,-1,1,0,-1), @(0,1,1,0,0,0,1,0,0))}
}
$spikes=[ordered]@{
    wood_spikes_windup=@{fps=11;markers=@{0='wood_spikes_warn'};steps=@(
        @(0,1,1,0,0,0,1,0,0), @(2,1.01,.97,0,0,-1,1,.02,3),
        @(2,1.04,.94,-2,1,-3,1,.05,8), @(0,1.06,.91,-3,0,-4,1,.10,13),
        @(2,1.08,.89,-3,0,-6,1,.14,18), @(2,1.09,.88,-3,0,-6,1,.16,23))}
    wood_spikes=@{fps=14;markers=@{2='wood_spikes_release'};steps=@(
        @(2,1.09,.88,-3,0,-6,1,.16,23), @(1,1.01,.98,1,-1,2,1,.20,25),
        @(0,.97,1.10,3,-3,7,1,.30,36), @(0,1.00,1.08,3,-2,5,1,.19,32),
        @(2,1.02,1.035,2,-1,2,1,.11,19), @(0,1.02,1.01,1,0,1,1,.08,12))}
    wood_spikes_recovery=@{fps=11;markers=@{3='wood_spikes_pose_ready'};steps=@(
        @(0,1.02,1.01,1,0,1,1,.08,12), @(2,1.02,1.00,0,0,-1,1,.03,7),
        @(0,1.01,.99,0,0,0,1,0,3), @(0,1,1,0,0,0,1,0,0))}
}
$branches=[ordered]@{
    falling_branches_windup=@{fps=10;markers=@{0='falling_branches_warn'};steps=@(
        @(0,1,1,0,0,0,1,0,0), @(0,.99,1.02,0,-1,-4,1,.01,4),
        @(2,1.01,1.03,-1,-2,7,1,.03,9), @(1,1.02,1.04,0,-2,-10,1,.05,14),
        @(2,1.01,1.055,0,-3,10,1,.08,19), @(0,1.02,1.06,0,-3,-9,1,.10,24))}
    falling_branches=@{fps=13;markers=@{2='falling_branches_release'};steps=@(
        @(0,1.02,1.06,0,-3,-9,1,.10,24), @(1,1.02,1.055,1,-2,10,1,.15,29),
        @(2,1.06,1.02,0,-1,-11,1,.24,16), @(1,1.08,.96,0,0,9,1,.14,8),
        @(2,1.04,.95,0,0,-7,1,.07,-2), @(0,1.03,.98,0,0,4,1,.04,0))}
    falling_branches_recovery=@{fps=10;markers=@{3='falling_branches_pose_ready'};steps=@(
        @(0,1.03,.98,0,0,4,1,.04,0), @(0,1.01,1.01,0,0,-3,1,.02,1),
        @(0,1.01,.99,0,0,1,1,0,0), @(0,1,1,0,0,0,1,0,0))}
}
$reactions=[ordered]@{
    hit=@{fps=14;markers=@{0='hit'};steps=@(
        @(0,1.04,.92,-7,0,-11,1,.68,-6), @(2,.98,1.025,-6,-2,-8,1,.28,4),
        @(1,1.02,.97,-3,0,-4,1,.08,-2), @(0,1,1,0,0,0,1,0,0))}
    death=@{fps=11;markers=@{7='despawn_ready'};steps=@(
        @(0,1.04,.96,-2,0,-6,1,.22,0), @(2,1.02,.98,-4,0,-14,1,.12,5),
        @(1,1.05,.87,-5,0,-23,1,.05,-2), @(2,1.11,.75,-4,0,-27,1,0,-11),
        @(1,1.15,.59,-3,0,-24,.96,0,-17), @(0,1.18,.45,-2,0,-19,.82,0,-15),
        @(0,1.20,.32,-1,0,-13,.55,0,-11), @(0,1.20,.23,0,0,-7,.22,0,-6))}
}

$assetId='forest_boss_ancient_ent'
$atlasDir='public/assets/atlases'
$baseId="${assetId}_locomotion_v01"
$baseMeta=Get-Content -LiteralPath (Resolve-Project "$atlasDir/$baseId.json") -Raw | ConvertFrom-Json -AsHashtable
$pages=[ordered]@{reactions=$reactions;roots=$roots;arm_slam=$slam;wood_spikes=$spikes;falling_branches=$branches}

function Build-EntPage($name,$defs,$source) {
    $stem="${assetId}_${name}_v01"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    try {
        foreach($direction in $baseMeta.directions) {
            $lower=$direction.ToLowerInvariant()
            $frontX=@{N=0;E=1;S=0;W=-1}[$direction]
            $frontY=@{N=-1;E=0;S=1;W=0}[$direction]
            $side=$direction -in 'E','W'
            $seeds=[Collections.Generic.List[Drawing.Bitmap]]::new()
            try {
                $idle=$baseMeta.clips["idle_$lower"].frames[0]
                $walk=$baseMeta.clips["walk_$lower"].frames
                foreach($index in @($idle,$walk[0],$walk[3])) {
                    $frame=$baseMeta.frames[$index]
                    $rect=[Drawing.Rectangle]::new($frame.x,$frame.y,512,512)
                    $seeds.Add($source.Clone($rect,[Drawing.Imaging.PixelFormat]::Format32bppArgb))
                }
                foreach($clipName in $defs.Keys) {
                    $def=$defs[$clipName]
                    $start=$frames.Count
                    foreach($step in $def.steps) {
                        $frames.Add([ForestEntCombatRaster]::Pose($seeds[$step[0]],$step[1],$step[2],
                            ($step[3]*$frontX),($step[4]+$step[3]*$frontY),
                            ($step[5]*$(if($side){$frontX}else{1})),$step[6],$step[7],$step[8],$side))
                    }
                    $events=@(foreach($offset in $def.markers.Keys | Sort-Object) {
                        @{offset=$offset;frame=$start+$offset;event=$def.markers[$offset]}
                    })
                    $clips["${clipName}_$lower"]=Clip $clipName $direction $def.fps $false ($start..($frames.Count-1)) $events
                }
            } finally { foreach($bitmap in $seeds) { $bitmap.Dispose() } }
        }
        $columns=if($name -eq 'reactions'){6}else{8}
        [ForestCombatRaster]::PackEffect($frames.ToArray(),$columns,
            (Resolve-Project "assets/processed/enemies/forest/$stem.png"),
            (Resolve-Project "$atlasDir/$stem.png"),$true,0)
        $meta=Atlas-Meta $stem $assetId $columns 512 $frames.Count $baseMeta.pivot $clips 0
        $meta.directions=$baseMeta.directions
        $meta.donorAtlas=$baseMeta.id+'.json'
        $meta.page=$name
        Write-Json "$atlasDir/$stem.json" $meta
        $meta
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$source=Open-Image "$atlasDir/$($baseMeta.image)"
$library=[ordered]@{locomotion=$baseMeta}
try {
    foreach($name in $pages.Keys) { $library[$name]=Build-EntPage $name $pages[$name] $source }
} finally { $source.Dispose() }

$index=[ordered]@{
    schemaVersion=1;assetId=$assetId;frameWidth=512;frameHeight=512;pivot=$baseMeta.pivot
    directions=$baseMeta.directions
    pages=[ordered]@{}
    clipPages=[ordered]@{}
    attacks=[ordered]@{}
}
foreach($name in $library.Keys) {
    $sheet=$library[$name]
    $index.pages[$name]=[ordered]@{image=$sheet.image;metadata=$sheet.id+'.json';frameCount=$sheet.frameCount}
    foreach($key in $sheet.clips.Keys) { $index.clipPages[$key]=$name }
}
$number=0
foreach($attack in 'roots','arm_slam','wood_spikes','falling_branches') {
    $number++
    $index.attacks[$attack]=[ordered]@{
        actorPage=$attack;effects="${assetId}_attack_${number}_v01.json"
        telegraph="${assetId}_attack_${number}_telegraph_v01.json"
    }
}
$index.deathEnd='despawn_ready'
Write-Json "$atlasDir/${assetId}_combat_v01.json" $index
