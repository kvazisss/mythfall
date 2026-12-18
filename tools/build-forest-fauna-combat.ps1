$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
$rasterFiles='ForestRaster.cs','ForestWoodlandRaster.cs','ForestCombatRaster.cs'
Add-Type -Path @($rasterFiles | ForEach-Object {Join-Path $PSScriptRoot $_}) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')
. (Join-Path $PSScriptRoot 'ForestCombatAtlasHelpers.ps1')
. (Join-Path $PSScriptRoot 'ForestVfxHelpers.ps1')

# Pose, width, height, forward shift, vertical shift, lean, opacity and flash.
$boar=[ordered]@{
    windup=@{fps=12;markers=@{0='windup_start'};steps=@(
        @(0,1.00,1.00,0,0,0,1,0), @(0,1.02,.97,-1,0,-1,1,0),
        @(1,1.03,.92,-2,0,-2,1,0), @(0,1.07,.87,-3,0,-4,1,.04),
        @(1,1.09,.84,-3,0,-5,1,.06), @(0,1.12,.80,-4,0,-5,1,.10))}
    dash=@{fps=18;markers=@{0='dash_start';5='dash_pose_ready'};steps=@(
        @(1,1.10,.86,-1,0,1,1,.10), @(1,1.13,.91,2,-2,4,1,.05),
        @(0,1.12,.89,3,-2,5,1,0), @(1,1.10,.86,2,-1,5,1,0),
        @(0,1.12,.89,3,-2,4,1,0), @(1,1.10,.88,2,-1,4,1,0))}
    brake=@{fps=14;markers=@{0='brake_start'};steps=@(
        @(1,1.10,.88,2,-1,4,1,0), @(0,1.12,.83,3,0,-4,1,0),
        @(0,1.08,.88,2,0,-6,1,0), @(1,1.04,.92,1,0,-3,1,0),
        @(0,1.02,.97,0,0,-1,1,0), @(0,1.00,1.00,0,0,0,1,0))}
    hit=@{fps=15;markers=@{0='hit'};steps=@(
        @(0,1.05,.90,-4,-1,-5,1,.65), @(1,.97,1.02,-4,-2,-4,1,.29),
        @(0,1.03,.96,-2,0,-2,1,.08), @(0,1,1,0,0,0,1,0))}
    death=@{fps=12;markers=@{5='despawn_ready'};steps=@(
        @(0,1.08,.93,-2,-1,-3,1,.23), @(1,.98,1.03,-3,-1,-7,1,.10),
        @(0,1.12,.74,-3,0,-10,1,0), @(0,1.20,.50,-3,0,-9,.92,0),
        @(0,1.22,.33,-2,-1,-7,.59,0), @(0,1.20,.21,-2,-3,-4,.20,0))}
}
$beetle=[ordered]@{
    attack=@{fps=16;markers=@{2='contact'};steps=@(
        @(0,1.00,1.00,0,0,0,1,0), @(1,.94,.87,-2,0,-3,1,.04),
        @(1,1.09,1.07,4,-2,6,1,.19), @(0,1.10,.93,2,0,3,1,.06),
        @(1,1.03,.96,1,0,1,1,0), @(0,1.00,1.00,0,0,0,1,0))}
    hit=@{fps=17;markers=@{0='hit'};steps=@(
        @(0,1.11,.88,-4,-1,-6,1,.72), @(1,.95,1.03,-4,-2,-4,1,.25),
        @(0,1.03,.96,-2,0,-2,1,.07), @(0,1,1,0,0,0,1,0))}
    death=@{fps=16;markers=@{2='death_fx';5='despawn_ready'};steps=@(
        @(1,1.11,.90,-2,-1,-3,1,.25), @(0,1.02,.95,-2,0,-5,1,.16),
        @(0,1.14,.59,-2,0,-8,.89,.06), @(1,1.05,.36,-1,-1,-6,.62,0),
        @(0,.89,.24,0,-1,-4,.39,0), @(0,.73,.16,0,-2,-2,.17,0))}
}
$boarSync=@{
    vfx='forest_enemy_boar_vfx_v01';windup='windup_start';dash='dash_start'
    brake='brake_start';deathEnd='despawn_ready';alternateAttackClip='attack'
    dashPoseUntil='brake_start'
}
$beetleSync=@{
    vfx='forest_enemy_beetle_vfx_v01';action='contact';deathFx='death_fx';deathEnd='despawn_ready'
}

$boarFx=[ordered]@{
    line_warning=@{fps=12;direction='E';anchor='charger_ground_at_windup';start='windup_start';stop='dash_start'}
    dash_trail=@{fps=16;direction='E';anchor='ground_sample_at_emit';start='dash_start';stop='brake_start'}
    impact=@{fps=16;direction='E';anchor='stop_ground';start='brake_start'}
}
$beetleFx=[ordered]@{
    contact=@{fps=18;direction='omni';anchor='contact_point';start='contact'}
    quick_death=@{fps=18;direction='omni';anchor='actor_ground_pivot';start='death_fx'}
}

function Draw-FaunaEffect($g,$name,$i,$art) {
    $dust=@(.83,.61,.35)
    $sand=@(1,.84,.59)
    $plum=@(.65,.39,.57)
    $fade=@(1,.93,.72,.48,.29,.15)[$i]
    switch($name) {
        'line_warning' {
            # The two rails give a constant-width ground footprint while the arrows brighten.
            $amber=@(1,(.74-.06*$i),.18)
            Draw-Particle $g $art.trace_01 178 128 115 79 (.64+.06*$i) $amber
            $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb((110+24*$i),255,(173-11*$i),44),2)
            try {
                $g.DrawLine($pen,136,119,231,119)
                $g.DrawLine($pen,136,137,231,137)
                foreach($x in 156,187,218) {
                    $g.DrawLine($pen,($x-4),123,($x+2),128)
                    $g.DrawLine($pen,($x+2),128,($x-4),133)
                }
            } finally { $pen.Dispose() }
        }
        'dash_trail' {
            $x=108-5*$i
            Draw-Particle $g $art.smoke_03 $x 128 (115+8*$i) (32+6*$i) ($fade*.78) $dust
            Draw-Particle $g $art.trace_01 $x 121 (131+7*$i) (67-6*$i) ($fade*.90) $sand
            Draw-Particle $g $art.dirt_02 ($x-13) 133 (107+7*$i) (38+5*$i) $fade $dust
        }
        'impact' {
            $size=87+18*$i
            Draw-Particle $g $art.smoke_03 (128+2*$i) 128 $size ($size*.68) ($fade*.91) $dust
            Draw-Particle $g $art.dirt_02 (128+2*$i) 125 $size ($size*.64) $fade $sand
        }
        'contact' {
            $size=56+14*$i
            Draw-Particle $g $art.dirt_02 128 128 $size $size ($fade*.78) $sand
            Draw-Particle $g $art.magic_05 128 128 (69-5*$i) (69-5*$i) $fade @(1,.83,.50)
        }
        'quick_death' {
            $size=52+11*$i
            Draw-Particle $g $art.smoke_03 128 128 $size ($size*.72) ($fade*.82) $plum
            Draw-Particle $g $art.dirt_02 128 126 $size ($size*.83) $fade $plum
        }
    }
}

function Build-FaunaVfx($kind,$phases,$art) {
    $id="forest_enemy_${kind}_vfx"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    $anchors=[ordered]@{}
    $sync=[ordered]@{}
    try {
        foreach($name in $phases.Keys) {
            $phase=$phases[$name]
            $start=$frames.Count
            Paint-Frames $frames 6 {
                param($graphics,$i)
                Draw-FaunaEffect $graphics $name $i $art
            }
            $clips[$name]=Clip $name $phase.direction $phase.fps $false ($start..($frames.Count-1))
            $anchors[$name]=$phase.anchor
            $sync[$name]=[ordered]@{start=$phase.start}
            if($phase.stop) { $sync[$name].stop=$phase.stop }
            if($phase.direction -eq 'E') { $sync[$name].rotateFrom='E' }
        }
        if($kind -eq 'boar') {
            $sync.line_warning.holdLastFrameUntil='dash_start'
            $sync.line_warning.nominalPath=@{startX=136;endX=231;centerY=128;widthPx=18}
            $sync.dash_trail.stopMode='stop_emitting'
        }
        Export-Effect "${id}_v01" $id $frames $clips $anchors @('https://kenney.nl/assets/particle-pack') @{phaseSync=$sync}
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$actorMetas=[ordered]@{
    boar=(Build-ForestCombatAtlas 'boar' $boar $boarSync @{attack='dash'} 8)
    beetle=(Build-ForestCombatAtlas 'beetle' $beetle $beetleSync @{} 8)
}
$art=@{}
try {
    foreach($name in 'magic_05','trace_01','dirt_02','smoke_03') {
        $art[$name]=Open-Image "assets/source/vfx/forest/kenney/$name.png"
    }
    $art.trace_01.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone)
    Build-FaunaVfx 'boar' $boarFx $art
    Build-FaunaVfx 'beetle' $beetleFx $art
} finally { foreach($texture in $art.Values) { $texture.Dispose() } }

$atlasDir='public/assets/atlases'
$preview=[ForestRaster]::Canvas(1010,690)
$graphics=[ForestRaster]::Painter($preview)
$font=[Drawing.Font]::new('Segoe UI',11)
try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    $x=134
    $titles=@{boar='Кабан';beetle='Жук'}
    $labels=@{
        windup='Замах';dash='Рывок';brake='Торможение';attack='Атака';hit='Урон';death='Гибель'
        line_warning='Линия рывка';dash_trail='След';impact='Пыль';contact='Контакт';quick_death='Затухание'
    }
    foreach($kind in $actorMetas.Keys) {
        $actorMeta=$actorMetas[$kind]
        $fxMeta=Get-Content -LiteralPath (Resolve-Project "$atlasDir/forest_enemy_${kind}_vfx_v01.json") -Raw | ConvertFrom-Json -AsHashtable
        $actorAtlas=Open-Image "$atlasDir/$($actorMeta.image)"
        $fxAtlas=Open-Image "$atlasDir/$($fxMeta.image)"
        try {
            $graphics.DrawString($titles[$kind],$font,[Drawing.Brushes]::White,$x,16)
            $y=109
            $names=if($kind -eq 'boar'){@('windup','dash','brake','hit','death')}else{@('attack','hit','death')}
            foreach($name in $names) {
                $clip=$actorMeta.clips["${name}_e"]
                $graphics.DrawString($labels[$name],$font,[Drawing.Brushes]::White,($x-121),($y-23))
                for($i=0;$i -lt $clip.frames.Count;$i++) {
                    Draw-PreviewFrame $graphics $actorAtlas $actorMeta $clip.frames[$i] ($x+$i*65) $y .64
                }
                $y+=67
            }
            $y=481
            foreach($clip in $fxMeta.clips.Values) {
                $graphics.DrawString($labels[$clip.name],$font,[Drawing.Brushes]::White,($x-121),($y-10))
                for($i=0;$i -lt $clip.frames.Count;$i++) {
                    Draw-PreviewFrame $graphics $fxAtlas $fxMeta $clip.frames[$i] ($x+$i*65) $y .36
                }
                $y+=67
            }
        } finally { $actorAtlas.Dispose(); $fxAtlas.Dispose() }
        $x+=505
    }
    [ForestRaster]::Save($preview,(Resolve-Project 'assets/previews/forest_fauna_combat_contact_v01.png'))
} finally { $font.Dispose(); $graphics.Dispose(); $preview.Dispose() }
