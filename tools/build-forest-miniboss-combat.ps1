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

# Source pose, width, height, forward offset, vertical offset, lean, opacity and flash.
# Offsets follow the graphic ground pivot and are specified at the 128 px reference scale.
$actors=[ordered]@{
    slime_king=[ordered]@{
        windup=@{fps=12;markers=@{0='windup_start'};steps=@(
            @(0,1.00,1.00,0,0,0,1,0), @(0,1.04,.94,0,0,-1,1,0),
            @(0,1.09,.86,-1,0,-2,1,.04), @(0,1.12,.78,-1,0,-3,1,.08),
            @(0,1.16,.71,-2,0,-3,1,.12), @(0,1.18,.66,-2,0,-3,1,.15))}
        jump_aoe=@{fps=16;markers=@{0='takeoff';6='landing'};steps=@(
            @(0,1.09,.89,0,-2,0,1,.17), @(1,.90,1.00,1,-5,2,1,.10),
            @(0,.88,1.08,2,-19,2,1,.07), @(0,.94,1.02,3,-23,1,1,.04),
            @(0,.99,.96,2,-18,0,1,.02), @(0,.99,1.08,1,-7,0,1,.07),
            @(0,1.23,.69,0,0,0,1,.27), @(0,1.18,.74,0,0,0,1,.14))}
        recovery=@{fps=12;markers=@{5='recovery_end'};steps=@(
            @(0,1.18,.74,0,0,0,1,.14), @(0,1.08,.86,0,0,0,1,.06),
            @(0,.98,1.01,0,-1,0,1,0), @(0,.96,1.07,0,0,0,1,0),
            @(0,1.03,.96,0,0,0,1,0), @(0,1,1,0,0,0,1,0))}
        hit=@{fps=15;markers=@{0='hit'};steps=@(
            @(0,1.12,.87,-3,0,-4,1,.70), @(0,.94,1.05,-3,-1,-2,1,.25),
            @(0,1.06,.96,-1,0,-1,1,.07), @(0,1,1,0,0,0,1,0))}
        death=@{fps=12;markers=@{7='despawn_ready'};steps=@(
            @(0,1.06,.91,-1,0,-2,1,.24), @(0,.98,1.00,-2,0,-3,1,.13),
            @(0,1.06,.80,-1,0,-3,1,.05), @(0,1.15,.62,0,0,-2,.94,0),
            @(0,1.23,.45,0,0,-1,.80,0), @(0,1.28,.30,0,0,0,.62,0),
            @(0,1.27,.20,0,0,0,.43,0), @(0,1.24,.14,0,-1,0,.18,0))}
    }
    alpha_wolf=[ordered]@{
        windup=@{fps=12;markers=@{0='windup_start'};steps=@(
            @(0,1,1,0,0,0,1,0), @(0,1.03,.96,-1,0,-2,1,0),
            @(1,1.04,.92,-2,0,-3,1,.03), @(0,1.08,.87,-2,0,-4,1,.04),
            @(1,1.09,.84,-3,0,-5,1,.07), @(0,1.10,.82,-3,0,-4,1,.08))}
        dash=@{fps=20;markers=@{0='dash_start';7='dash_pose_ready'};steps=@(
            @(1,1.08,.86,0,-2,2,1,.11), @(1,1.13,.91,2,-4,5,1,.05),
            @(0,1.09,.94,3,-3,6,1,0), @(1,1.10,.87,3,-2,6,1,0),
            @(1,1.12,.90,3,-3,5,1,0), @(0,1.07,.94,2,-2,5,1,0),
            @(1,1.10,.88,3,-1,5,1,0), @(1,1.11,.90,3,-2,5,1,0))}
        recovery=@{fps=15;markers=@{0='brake_start';5='recovery_end'};steps=@(
            @(1,1.11,.90,3,-2,5,1,0), @(0,1.10,.84,3,0,-4,1,0),
            @(0,1.07,.88,2,0,-5,1,0), @(1,1.03,.94,1,0,-3,1,0),
            @(0,1.01,.98,0,0,-1,1,0), @(0,1,1,0,0,0,1,0))}
        hit=@{fps=16;markers=@{0='hit'};steps=@(
            @(0,1.04,.88,-4,0,-6,1,.65), @(1,.94,1.04,-4,-1,-5,1,.30),
            @(0,1.04,.97,-2,0,-2,1,.08), @(0,1,1,0,0,0,1,0))}
        death=@{fps=14;markers=@{7='despawn_ready'};steps=@(
            @(0,1.03,.93,-2,-1,-3,1,.22), @(1,.99,1.04,-3,-1,-6,1,.12),
            @(0,1.07,.79,-3,0,-8,1,.04), @(0,1.13,.63,-2,0,-9,1,0),
            @(0,1.17,.49,-2,0,-7,.93,0), @(0,1.18,.38,-2,-1,-6,.76,0),
            @(0,1.16,.29,-2,-1,-5,.49,0), @(0,1.13,.24,-2,-2,-3,.19,0))}
    }
    mushroom_colossus=[ordered]@{
        windup=@{fps=11;markers=@{0='windup_start'};steps=@(
            @(0,1,1,0,0,0,1,0), @(0,1.03,.95,-1,0,-1,1,.03),
            @(1,1.04,.91,-1,0,-2,1,.05), @(0,1.07,.87,-2,0,-3,1,.10),
            @(1,1.09,.84,-2,0,-3,1,.16), @(0,1.10,.83,-2,0,-2,1,.22))}
        spores=@{fps=14;markers=@{2='spore_release'};steps=@(
            @(0,1.09,.86,-1,0,-1,1,.21), @(1,1.02,1.03,0,-2,2,1,.29),
            @(0,.97,1.10,1,-3,3,1,.40), @(0,1.05,1.04,1,-1,2,1,.27),
            @(1,1.07,.94,0,0,-2,1,.20), @(0,1.04,.97,0,0,-1,1,.15),
            @(1,1.03,.97,0,0,0,1,.10), @(0,1.02,.97,0,0,0,1,.07))}
        recovery=@{fps=11;markers=@{5='recovery_end'};steps=@(
            @(0,1.02,.97,0,0,0,1,.07), @(0,1.04,.93,0,0,-1,1,.03),
            @(1,1.03,.95,0,0,-1,1,0), @(0,1.02,.97,0,0,0,1,0),
            @(0,1.01,.99,0,0,0,1,0), @(0,1,1,0,0,0,1,0))}
        hit=@{fps=14;markers=@{0='hit'};steps=@(
            @(0,1.06,.93,-3,0,-5,1,.62), @(1,.98,1.01,-3,0,-3,1,.27),
            @(0,1.03,.96,-1,0,-1,1,.08), @(0,1,1,0,0,0,1,0))}
        death=@{fps=12;markers=@{7='despawn_ready'};steps=@(
            @(0,1.04,.95,-1,0,-2,1,.20), @(1,.99,1.02,-2,0,-5,1,.12),
            @(0,1.05,.85,-2,0,-7,1,.04), @(0,1.09,.70,-2,0,-8,1,0),
            @(1,1.13,.54,-1,0,-7,.93,0), @(0,1.15,.42,0,-1,-5,.74,0),
            @(0,1.13,.32,0,-1,-3,.47,0), @(0,1.11,.26,0,-1,-2,.19,0))}
    }
}

$profiles=[ordered]@{
    slime_king=@{
        title='Король слизней';action='jump_aoe';mode='circle';cueStop='landing';cueAnchor='landing_target_ground'
        tint=@(.26,.86,.54);light=@(.79,1,.64);warn=@(1,.73,.26)
        actorMarkers=@{action='takeoff';impact='landing'}
        phases=[ordered]@{
            jump_trail=@{direction='omni';fps=16;start='takeoff';anchor='airborne_sample_at_emit'}
            landing_burst=@{direction='omni';fps=18;start='landing';anchor='landing_ground'}
            ripple=@{direction='omni';fps=16;start='landing';anchor='landing_ground'}
        }
    }
    alpha_wolf=@{
        title='Альфа-волк';action='dash';mode='line';cueStop='dash_start';cueAnchor='dash_ground_segment'
        tint=@(.50,.67,.91);light=@(.84,.92,1);warn=@(1,.53,.27)
        actorMarkers=@{action='dash_start';recovery='brake_start';holdUntil='brake_start'}
        phases=[ordered]@{
            dash_trail=@{direction='E';fps=18;start='dash_start';stop='brake_start';anchor='dash_ground_sample_at_emit'}
            swipe=@{direction='E';fps=18;start='dash_contact_visual';anchor='resolved_contact_point'}
            impact=@{direction='E';fps=16;start='brake_start';anchor='dash_stop_ground'}
        }
    }
    mushroom_colossus=@{
        title='Грибной колосс';action='spores';mode='circle';cueStop='spore_release';cueAnchor='each_selected_spore_area_ground'
        tint=@(.80,.41,.76);light=@(1,.79,.43);warn=@(1,.61,.28)
        actorMarkers=@{action='spore_release'}
        phases=[ordered]@{
            emit=@{direction='omni';fps=16;start='spore_release';anchor='caster_cap'}
            spore_cloud_loop=@{direction='omni';fps=14;start='cloud_visual_start';stop='cloud_visual_end';loop=$true;anchor='each_spore_area_center'}
            fade=@{direction='omni';fps=14;start='cloud_visual_end';anchor='last_spore_area_center'}
        }
    }
}

function Draw-MiniAttack($g,$name,$i,$profile,$art) {
    $tint=$profile.tint
    $light=$profile.light
    $fade=@(1,.92,.75,.56,.34,.15)[$i]
    $pulse=(1-[Math]::Cos(2*[Math]::PI*$i/6))/2
    switch($name) {
        'jump_trail' {
            $size=56+13*$i
            Draw-Particle $g $art.light_03 128 (115+4*$i) $size ($size*1.12) ($fade*.9) $tint
            Draw-Particle $g $art.dirt_02 128 (123+5*$i) $size $size $fade $light
        }
        'landing_burst' {
            $size=76+22*$i
            Draw-Particle $g $art.smoke_03 128 128 $size ($size*.68) $fade $tint
            Draw-Particle $g $art.dirt_02 128 128 (59+25*$i) (55+19*$i) $fade $light
            Draw-Particle $g $art.magic_05 128 128 (85-7*$i) (63-5*$i) $fade $light
        }
        'ripple' {
            $size=108+32*$i
            Draw-Particle $g $art.circle_02 128 128 $size $size $fade $tint
        }
        'dash_trail' {
            $x=108-4*$i
            Draw-Particle $g $art.trace_01 $x 121 (131+8*$i) (76-6*$i) $fade $light
            Draw-Particle $g $art.smoke_03 ($x-7) 128 (114+7*$i) (36+5*$i) ($fade*.78) $tint
            Draw-Particle $g $art.dirt_02 $x 134 107 (37+5*$i) ($fade*.70) $light
        }
        'swipe' {
            foreach($offset in -18,0,18) {
                Draw-Particle $g $art.trace_01 (130+4*$i) (128+$offset) (73+8*$i) 52 $fade $light
            }
            Draw-Particle $g $art.dirt_02 139 128 (52+12*$i) (77+6*$i) ($fade*.68) $tint
        }
        'impact' {
            $size=76+18*$i
            Draw-Particle $g $art.smoke_03 (128+2*$i) 128 $size ($size*.72) ($fade*.85) @(.76,.67,.53)
            Draw-Particle $g $art.dirt_02 134 126 $size ($size*.74) $fade @(.95,.83,.62)
        }
        'emit' {
            $size=68+21*$i
            Draw-Particle $g $art.smoke_03 128 (128-2*$i) $size ($size*.71) $fade $tint
            Draw-Particle $g $art.dirt_02 128 (128-3*$i) ($size+15) $size $fade $light
            Draw-Particle $g $art.magic_05 128 128 (67-6*$i) (67-6*$i) ($fade*.84) $light
        }
        'spore_cloud_loop' {
            $size=164+9*$pulse
            Draw-Particle $g $art.smoke_03 128 (128-$pulse*4) $size ($size*.76) (.68+.21*$pulse) $tint
            Draw-Particle $g $art.dirt_02 (128+2*$pulse) 128 (136+15*$pulse) (117+10*$pulse) (.52+.22*$pulse) $light
        }
        'fade' {
            $size=169+10*$i
            Draw-Particle $g $art.smoke_03 128 126 $size ($size*.75) ($fade*.80) $tint
            Draw-Particle $g $art.dirt_02 130 128 (144+7*$i) (122+6*$i) ($fade*.67) $light
        }
    }
}

function Draw-MiniTelegraph($g,$profile,$opacity,$i,$art) {
    $tint=$profile.warn
    if($profile.mode -eq 'circle') {
        Draw-Particle $g $art.circle_02 128 128 288 288 $opacity $tint
        Draw-Particle $g $art.light_03 128 128 196 196 ($opacity*.32) $tint
    } else {
        Draw-Particle $g $art.trace_01 178 128 117 100 ($opacity*.72) $tint
        $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb([int](250*$opacity),255,([int](166-7*$i)),51),2)
        try {
            $g.DrawLine($pen,136,115,233,115)
            $g.DrawLine($pen,136,141,233,141)
            foreach($x in 156,187,218) {
                $g.DrawLine($pen,($x-5),122,($x+2),128)
                $g.DrawLine($pen,($x+2),128,($x-5),134)
            }
        } finally { $pen.Dispose() }
    }
}

function Build-MiniFx($kind,$profile,$art,$telegraph) {
    $part=if($telegraph){'telegraph'}else{'attack_set'}
    $assetId="forest_boss_${kind}_$part"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    $anchors=[ordered]@{}
    $sync=[ordered]@{}
    $render=[ordered]@{phaseSync=$sync}
    try {
        if($telegraph) {
            $direction=if($profile.mode -eq 'line'){'E'}else{'omni'}
            $opacities=[ordered]@{
                start=@(.37,.45,.53,.62,.71,.80)
                fill_or_pulse=@(.80,.85,.96,1,.96,.85)
                resolve=@(.80,.66,.54,.39,.25,.13)
            }
            foreach($name in $opacities.Keys) {
                $start=$frames.Count
                Paint-Frames $frames 6 {
                    param($g,$i)
                    Draw-MiniTelegraph $g $profile $opacities[$name][$i] $i $art
                }
                $clips[$name]=Clip $name $direction 13 ($name -eq 'fill_or_pulse') ($start..($frames.Count-1))
                $anchors[$name]=$profile.cueAnchor
            }
            $sync.start=@{start='windup_start';next='fill_or_pulse';stop=$profile.cueStop}
            $sync.fill_or_pulse=@{stop=$profile.cueStop}
            $sync.resolve=@{start='warning_visual_resolve'}
            $render.layer='ground'
            if($profile.mode -eq 'line') {
                $render.rotateFrom='E'
                $render.nominalPath=@{startX=136;endX=233;centerY=128;widthPx=26}
            } else { $render.ringRadiusPx=80 }
        } else {
            foreach($name in $profile.phases.Keys) {
                $phase=$profile.phases[$name]
                $start=$frames.Count
                Paint-Frames $frames 6 {
                    param($g,$i)
                    Draw-MiniAttack $g $name $i $profile $art
                }
                $clips[$name]=Clip $name $phase.direction $phase.fps ([bool]$phase.loop) ($start..($frames.Count-1))
                $anchors[$name]=$phase.anchor
                $sync[$name]=[ordered]@{start=$phase.start}
                if($phase.stop) { $sync[$name].stop=$phase.stop }
                if($phase.direction -eq 'E') { $sync[$name].rotateFrom='E' }
            }
        }
        Export-Effect "${assetId}_v01" $assetId $frames $clips $anchors @('https://kenney.nl/assets/particle-pack') $render
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$actorMetas=[ordered]@{}
$art=@{}
try {
    foreach($name in 'light_03','circle_02','magic_05','trace_01','dirt_02','smoke_03') {
        $art[$name]=Open-Image "assets/source/vfx/forest/kenney/$name.png"
    }
    $art.trace_01.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone)
    foreach($kind in $actors.Keys) {
        $profile=$profiles[$kind]
        $id="forest_boss_$kind"
        $sync=@{
            attackEffects="${id}_attack_set_v01";telegraph="${id}_telegraph_v01"
            windup='windup_start';deathEnd='despawn_ready';actionMarkers=$profile.actorMarkers
        }
        if($kind -eq 'mushroom_colossus') {
            $sync.capAnchorOffsets=@{
                N=@{x=0;y=-135};E=@{x=18;y=-137};S=@{x=0;y=-144};W=@{x=-18;y=-137}
            }
        }
        $actorMetas[$kind]=Build-ForestCombatAtlas $kind $actors[$kind] $sync @{attack=$profile.action} 12 'boss'
        Build-MiniFx $kind $profile $art $false
        Build-MiniFx $kind $profile $art $true
    }
} finally { foreach($bitmap in $art.Values) { $bitmap.Dispose() } }

$atlasDir='public/assets/atlases'
$preview=[ForestRaster]::Canvas(1190,654)
$graphics=[ForestRaster]::Painter($preview)
$font=[Drawing.Font]::new('Segoe UI',11)
try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    $labels=@('Замах','Атака','Возврат','Урон','Гибель')
    $x=155
    foreach($kind in $actorMetas.Keys) {
        $actorMeta=$actorMetas[$kind]
        $profile=$profiles[$kind]
        $graphics.DrawString($profile.title,$font,[Drawing.Brushes]::White,$x,14)
        $atlas=Open-Image "$atlasDir/$($actorMeta.image)"
        try {
            $y=108
            $row=0
            foreach($name in @('windup',$profile.action,'recovery','hit','death')) {
                if($x -eq 155) { $graphics.DrawString($labels[$row],$font,[Drawing.Brushes]::White,8,($y-36)) }
                $clip=$actorMeta.clips["${name}_e"]
                $indices=if($clip.frames.Count -eq 8){@(0,2,4,6,7)}else{@(0..($clip.frames.Count-1))}
                foreach($i in 0..($indices.Count-1)) {
                    Draw-PreviewFrame $graphics $atlas $actorMeta $clip.frames[$indices[$i]] ($x+$i*54) $y .30
                }
                $y+=78
                $row++
            }
        } finally { $atlas.Dispose() }
        $attack=Get-Content -LiteralPath (Resolve-Project "$atlasDir/forest_boss_${kind}_attack_set_v01.json") -Raw | ConvertFrom-Json -AsHashtable
        $warning=Get-Content -LiteralPath (Resolve-Project "$atlasDir/forest_boss_${kind}_telegraph_v01.json") -Raw | ConvertFrom-Json -AsHashtable
        $attackBitmap=Open-Image "$atlasDir/$($attack.image)"
        $warningBitmap=Open-Image "$atlasDir/$($warning.image)"
        try {
            if($x -eq 155) {
                $graphics.DrawString('Эффекты',$font,[Drawing.Brushes]::White,8,485)
                $graphics.DrawString('Зона атаки',$font,[Drawing.Brushes]::White,8,560)
            }
            $i=0
            foreach($clip in $attack.clips.Values) {
                Draw-PreviewFrame $graphics $attackBitmap $attack $clip.frames[2] ($x+$i*90) 489 .48
                $i++
            }
            foreach($i in 0..2) {
                Draw-PreviewFrame $graphics $warningBitmap $warning $warning.clips.fill_or_pulse.frames[$i+1] ($x+$i*90) 566 .43
            }
        } finally { $attackBitmap.Dispose(); $warningBitmap.Dispose() }
        $x+=348
    }
    [ForestRaster]::Save($preview,(Resolve-Project 'assets/previews/forest_miniboss_combat_contact_v01.png'))
} finally { $font.Dispose(); $graphics.Dispose(); $preview.Dispose() }
