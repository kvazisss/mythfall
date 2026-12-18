# Adapt the vendored Kenney textures to the forest VFX atlas format.
$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path @((Join-Path $PSScriptRoot 'ForestRaster.cs'),(Join-Path $PSScriptRoot 'ForestCombatRaster.cs')) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

. (Join-Path $PSScriptRoot 'ForestVfxHelpers.ps1')

$art=@{}
$shot=[Collections.Generic.List[Drawing.Bitmap]]::new()
$burst=[Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    $explosions=0..5 | ForEach-Object {'explosion{0:00}' -f $_}
    foreach($name in (@('light_03','magic_05','trace_01','dirt_02','smoke_03','circle_02') + $explosions)) {
        $art[$name]=Open-Image "assets/source/vfx/forest/kenney/$name.png"
    }
    $art.trace_01.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone)
    $violet=@(.66,.38,.91)
    $lilac=@(1,.83,.97)
    Paint-Frames $shot 4 {
        param($g,$i)
        $size=@(92,100,106,100)[$i]
        Draw-Particle $g $art.light_03 128 128 $size $size .92 $violet
        Draw-Particle $g $art.magic_05 128 128 61 61 @( .85,.95,1,.95)[$i] $lilac
    }
    Paint-Frames $shot 4 {
        param($g,$i)
        Draw-Particle $g $art.trace_01 94 128 (115+12*$i) (74-10*$i) @(1,.78,.51,.28)[$i] $violet
    }
    Paint-Frames $shot 4 {
        param($g,$i)
        $size=56+27*$i
        Draw-Particle $g $art.dirt_02 128 128 $size $size @(1,.88,.57,.27)[$i] $violet
        Draw-Particle $g $art.magic_05 128 128 (76-10*$i) (76-10*$i) @(1,.65,.25,.10)[$i] $lilac
    }
    Paint-Frames $shot 6 {
        param($g,$i)
        $size=@(31,43,56,70,83,91)[$i]
        Draw-Particle $g $art.light_03 128 128 $size $size @(.43,.55,.68,.78,.88,.98)[$i] $violet
        Draw-Particle $g $art.magic_05 128 128 ($size*.60) ($size*.60) @(.50,.60,.71,.83,.94,1)[$i] $lilac
    }
    $particlePack='https://kenney.nl/assets/particle-pack'
    Export-Effect 'forest_mushroom_shot_kenney_v02' 'forest_enemy_mushroom_vfx' $shot ([ordered]@{
        projectile=(Clip 'projectile' 'omni' 12 $true (0..3))
        trail=(Clip 'trail' 'E' 16 $false (4..7))
        impact=(Clip 'impact' 'omni' 16 $false (8..11))
        charge=(Clip 'charge' 'omni' 12 $false (12..17))
    }) ([ordered]@{projectile='projectile_center';trail='world_position_at_emit';impact='projectile_impact';charge='actor_weapon_anchor'}) @($particlePack) @{
        charge=@{start='charge_start';holdLastFrameUntil='release';stop='release'}
    }

    $ochre=@(.91,.70,.38)
    Paint-Frames $burst 6 {
        param($g,$i)
        $size=@(65,118,155,185,173,150)[$i]
        $texture=$art[$explosions[$i]]
        Draw-Particle $g $art.dirt_02 128 128 (78+26*$i) (78+26*$i) @(.37,.70,.9,.83,.68,.49)[$i] $ochre
        Draw-Particle $g $texture 128 128 $size ($size*$texture.Height/$texture.Width) @(1,1,1,.92,.72,.44)[$i] $null
        Draw-Particle $g $art.smoke_03 128 128 (70+24*$i) (70+24*$i) @(0,.15,.28,.40,.52,.62)[$i] $ochre
    }
    Paint-Frames $burst 6 {
        param($g,$i)
        $size=202+7*$i
        Draw-Particle $g $art.smoke_03 128 128 $size $size @(.58,.47,.36,.25,.16,.08)[$i] $ochre
        Draw-Particle $g $art.dirt_02 128 128 (213+4*$i) (213+4*$i) @(.42,.33,.23,.14,.08,.04)[$i] $ochre
    }
    Paint-Frames $burst 6 {
        param($g,$i)
        $ring=@(1,@(.71,.64,.59,.49,.41,.35)[$i],.17)
        Draw-Particle $g $art.circle_02 128 128 288 288 @(.55,.65,.76,.83,.90,1)[$i] $ring
    }
    Export-Effect 'forest_mushroom_burst_kenney_v02' 'forest_enemy_blast_mushroom_vfx' $burst ([ordered]@{
        burst=(Clip 'burst' 'omni' 18 $false (0..5))
        decay=(Clip 'decay' 'omni' 18 $false (6..11))
        ground_warning=(Clip 'ground_warning' 'omni' 12 $false (12..17))
    }) ([ordered]@{burst='detonation_position';decay='same_origin_after_burst';ground_warning='actor_ground_pivot'}) @(
        'https://kenney.nl/assets/smoke-particles',$particlePack) @{
        ground_warning=@{
            layer='ground';start='warning_start';holdLastFrameUntil='detonate';stop='detonate';ringRadiusPx=80
        }
    }
} finally {
    foreach($bitmap in $art.Values) { $bitmap.Dispose() }
    foreach($bitmap in $shot) { $bitmap.Dispose() }
    foreach($bitmap in $burst) { $bitmap.Dispose() }
}
