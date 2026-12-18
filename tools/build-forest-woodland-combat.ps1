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
. (Join-Path $PSScriptRoot 'ForestVfxHelpers.ps1')

# Pose, width, height, forward shift, vertical shift, lean, opacity and flash.
$actors=[ordered]@{
    witch=@{
        action='summon'; castFps=12; actionFps=14
        cast=@(
            @(0,1,1,0,0,0,1,0), @(0,1.04,.97,-1,0,-3,1,.05),
            @(0,1.06,.92,-2,0,-5,1,.09), @(1,1.03,1,-1,0,-3,1,.11),
            @(1,.99,1.05,0,0,0,1,.16), @(0,1,1.07,0,0,3,1,.20))
        attack=@(
            @(0,1,1.07,0,0,3,1,.20), @(1,1.02,1.08,1,-2,7,1,.27),
            @(0,1.08,.94,3,1,10,1,.17), @(0,1.06,.93,2,1,6,1,.08),
            @(0,1.03,.96,1,0,2,1,0), @(0,1,1,0,0,0,1,0))
        death=@(
            @(0,1.07,.91,-2,0,-6,1,.18), @(1,1,.97,-3,0,-12,1,.09),
            @(0,1.13,.70,-3,0,-15,1,0), @(0,1.25,.44,-3,0,-13,.86,0),
            @(0,1.26,.25,-3,-1,-7,.50,0), @(0,1.13,.15,-3,-3,-3,.18,0))
    }
    spirit=@{
        action='empower'; castFps=12; actionFps=14
        cast=@(
            @(0,1,1,0,0,0,1,0), @(0,.95,1.03,0,-2,-1,1,.05),
            @(1,.90,1.07,0,-4,-1,1,.10), @(1,.91,1.13,0,-5,0,1,.15),
            @(1,.96,1.16,0,-5,1,1,.20), @(0,1,1.14,0,-4,1,1,.26))
        attack=@(
            @(0,1,1.14,0,-4,1,1,.26), @(1,1.09,1.15,0,-7,2,1,.37),
            @(0,1.19,1.03,0,-6,1,1,.44), @(0,1.13,.99,0,-5,0,1,.20),
            @(1,1.05,.99,0,-1,0,1,.08), @(0,1,1,0,0,0,1,0))
        death=@(
            @(0,1.09,.94,0,0,0,1,.28), @(1,.94,1.04,-1,-2,-4,.93,.21),
            @(0,.81,.89,-1,-5,-5,.81,.16), @(1,.62,.74,0,-10,-4,.62,.12),
            @(0,.47,.59,0,-15,0,.39,.09), @(0,.30,.42,0,-19,0,.18,.06))
    }
    fairy=@{
        action='heal_release'; castFps=14; actionFps=16
        cast=@(
            @(0,1,1,0,0,0,1,0), @(1,.93,1.02,-1,-2,-2,1,.05),
            @(1,.81,1.06,-2,-4,-3,1,.11), @(0,.88,1.10,-1,-6,-2,1,.17),
            @(1,.95,1.12,0,-7,0,1,.23), @(0,1.05,1.06,1,-7,3,1,.28))
        attack=@(
            @(0,1.05,1.06,1,-7,3,1,.28), @(0,1.14,1.08,2,-9,5,1,.37),
            @(0,1.19,1.02,3,-7,7,1,.45), @(1,.84,1.08,2,-6,5,1,.22),
            @(0,1.05,.98,1,-3,1,1,.08), @(0,1,1,0,0,0,1,0))
        death=@(
            @(0,1.09,.92,-1,-2,-3,1,.23), @(1,.91,1,-2,-1,-7,1,.13),
            @(1,.73,.92,-2,2,-9,.92,.07), @(0,.59,.65,-2,5,-8,.77,0),
            @(1,.51,.38,-2,6,-4,.46,0), @(0,.45,.22,-2,4,0,.18,0))
    }
}
$hit=@(
    @(0,1.10,.88,-4,0,-7,1,.72), @(1,.96,1.02,-4,-2,-6,1,.29),
    @(0,1.04,.96,-2,0,-3,1,.08), @(0,1,1,0,0,0,1,0))
$atlasDir='public/assets/atlases'

. (Join-Path $PSScriptRoot 'ForestCombatAtlasHelpers.ps1')

function Build-WoodlandCombat($kind,$spec) {
    $definitions=[ordered]@{
        cast=@{steps=$spec.cast;fps=$spec.castFps;markers=@{0='cast_start'}}
        attack=@{steps=$spec.attack;fps=$spec.actionFps;markers=@{2=$spec.action}}
        hit=@{steps=$hit;fps=15;markers=@{0='hit'}}
        death=@{steps=$spec.death;fps=12;markers=@{5='despawn_ready'}}
    }
    $sync=@{vfx="forest_enemy_${kind}_vfx_v01";cast='cast_start';action=$spec.action;deathEnd='despawn_ready'}
    $aliases=@{}
    if($kind -eq 'witch') {
        $aliases.summon='attack'
        $sync.alternateAttackClip='summon'
        $sync.castAnchorOffsets=@{
            N=@{x=19;y=-50};E=@{x=22;y=-49};S=@{x=22;y=-49};W=@{x=-22;y=-49}
        }
    }
    Build-ForestCombatAtlas $kind $definitions $sync $aliases
}

# Each six-frame clip has its own anchor and uses the existing CC0 source masks.
$spellProfiles=[ordered]@{
    witch=@{
        tint=@(.71,.34,1);bright=@(1,.76,.32)
        phases=[ordered]@{
            cast=@{shape='gather';anchor='caster_staff_tip';start='cast_start';stop='summon';fps=12}
            summon_ground=@{shape='sigil';anchor='spawn_ground';start='summon';fps=16}
            spawn_burst=@{shape='burst';anchor='spawn_ground';start='entity_spawn_visual';fps=16}
        }
    }
    spirit=@{
        tint=@(.23,.82,.59);bright=@(.72,1,.61)
        phases=[ordered]@{
            cast=@{shape='gather';anchor='caster_center';start='cast_start';stop='empower';fps=12}
            aura_loop=@{shape='aura';anchor='aura_center';start='empower';loop=$true;fps=12}
            recipient_marker=@{shape='marker';anchor='recipient_ground';start='buff_applied';loop=$true;fps=12}
            decay=@{shape='dissolve';anchor='last_aura_or_recipient_anchor';start='buff_visual_end';fps=14}
        }
    }
    fairy=@{
        tint=@(.88,.33,.68);bright=@(1,.86,.54)
        phases=[ordered]@{
            cast=@{shape='gather';anchor='caster_center';start='cast_start';stop='heal_release';fps=14}
            healing_transfer=@{shape='transfer';anchor='presentation_path_caster_to_recipient';start='heal_release';loop=$true;fps=14}
            recipient_pulse=@{shape='heal';anchor='recipient_center';start='heal_applied';fps=16}
        }
    }
}

function Draw-SpellPhase($g,$shape,$i,$profile,$art) {
    $tint=$profile.tint
    $bright=$profile.bright
    $pulse=(1-[Math]::Cos(2*[Math]::PI*$i/6))/2
    $fade=@(1,.91,.73,.52,.32,.16)[$i]
    switch($shape) {
        'gather' {
            $size=43+12*$i
            Draw-Particle $g $art.light_03 128 128 $size $size (.56+.08*$i) $tint
            Draw-Particle $g $art.magic_05 128 128 ($size*.72) ($size*.72) (.56+.08*$i) $bright
        }
        'sigil' {
            $size=180+14*$i
            Draw-Particle $g $art.circle_02 128 128 $size $size @(.45,.65,.90,1,.90,.70)[$i] $tint
            Draw-Particle $g $art.light_03 128 128 ($size*.74) ($size*.74) .45 $tint
            foreach($edge in -1,1) {
                Draw-Particle $g $art.magic_05 (128+$edge*$size*.276) 128 (28+$i*2) (28+$i*2) (.5+.08*$i) $bright
                Draw-Particle $g $art.magic_05 128 (128+$edge*$size*.276) (25+$i*2) (25+$i*2) (.5+.08*$i) $bright
            }
        }
        'burst' {
            $size=85+20*$i
            Draw-Particle $g $art.dirt_02 128 128 $size $size $fade $bright
            Draw-Particle $g $art.light_03 128 128 $size $size ($fade*.8) $tint
            $flash=96-8*$i
            Draw-Particle $g $art.magic_05 128 128 $flash $flash $fade $bright
        }
        'aura' {
            Draw-Particle $g $art.circle_02 128 128 (240+18*$pulse) (240+18*$pulse) (.72+.20*$pulse) $tint
            Draw-Particle $g $art.light_03 128 128 160 160 (.22+.19*$pulse) $bright
            foreach($edge in -1,1) {
                Draw-Particle $g $art.magic_05 (128+$edge*(50+12*$pulse)) (128+$edge*(36+8*$pulse)) 34 34 (.55+.36*$pulse) $bright
            }
        }
        'marker' {
            Draw-Particle $g $art.circle_02 128 128 120 120 (.62+.29*$pulse) $tint
            Draw-Particle $g $art.magic_05 128 128 (41+10*$pulse) (41+10*$pulse) (.61+.32*$pulse) $bright
        }
        'dissolve' {
            $size=240+6*$i
            Draw-Particle $g $art.circle_02 128 128 $size $size ($fade*.8) $tint
            Draw-Particle $g $art.dirt_02 128 128 (122+13*$i) (122+13*$i) $fade $bright
        }
        'transfer' {
            Draw-Particle $g $art.light_03 111 128 (96+10*$pulse) (62+4*$pulse) (.66+.20*$pulse) $tint
            Draw-Particle $g $art.magic_05 137 128 (53+9*$pulse) (53+9*$pulse) (.78+.18*$pulse) $bright
            Draw-Particle $g $art.magic_05 92 128 24 24 (.36+.34*$pulse) $bright
        }
        'heal' {
            $size=94+18*$i
            Draw-Particle $g $art.circle_02 128 128 $size $size $fade $tint
            Draw-Particle $g $art.light_03 128 128 $size $size $fade $tint
            Draw-Particle $g $art.magic_05 128 (128-4*$i) 68 68 $fade $bright
            # A health sign makes the recipient pulse readable beside the green support aura.
            $brush=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb([int](238*$fade),255,229,169))
            try {
                $y=128-4*$i
                $g.FillRectangle($brush,115,($y-4),26,8)
                $g.FillRectangle($brush,124,($y-13),8,26)
            } finally { $brush.Dispose() }
        }
    }
}

function Build-WoodlandVfx($kind,$profile,$art) {
    $assetId="forest_enemy_${kind}_vfx"
    $id="${assetId}_v01"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    $anchors=[ordered]@{}
    $sync=[ordered]@{}
    try {
        foreach($name in $profile.phases.Keys) {
            $phase=$profile.phases[$name]
            $start=$frames.Count
            Paint-Frames $frames 6 {
                param($graphics,$i)
                Draw-SpellPhase $graphics $phase.shape $i $profile $art
            }
            $direction=if($phase.shape -eq 'transfer'){'E'}else{'omni'}
            $clips[$name]=Clip $name $direction $phase.fps ([bool]$phase.loop) ($start..($frames.Count-1))
            $anchors[$name]=$phase.anchor
            $sync[$name]=[ordered]@{start=$phase.start}
            if($phase.stop) {
                $sync[$name].stop=$phase.stop
                $sync[$name].holdLastFrameUntil=$phase.stop
            }
        }
        if($kind -eq 'spirit') {
            $sync.aura_loop.stop='buff_visual_end'
            $sync.recipient_marker.stop='buff_visual_end'
        }
        if($kind -eq 'fairy') {
            $sync.healing_transfer.stop='heal_applied'
            $sync.healing_transfer.rotateFrom='E'
        }
        Export-Effect $id $assetId $frames $clips $anchors @('https://kenney.nl/assets/particle-pack') @{phaseSync=$sync}
        Get-Content -LiteralPath (Resolve-Project "$atlasDir/$id.json") -Raw | ConvertFrom-Json -AsHashtable
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$art=@{}
$combat=[ordered]@{}
$effects=[ordered]@{}
try {
    foreach($name in 'light_03','magic_05','circle_02','dirt_02') {
        $art[$name]=Open-Image "assets/source/vfx/forest/kenney/$name.png"
    }
    foreach($kind in $actors.Keys) {
        $combat[$kind]=Build-WoodlandCombat $kind $actors[$kind]
        $effects[$kind]=Build-WoodlandVfx $kind $spellProfiles[$kind] $art
    }
} finally { foreach($bitmap in $art.Values) { $bitmap.Dispose() } }

$contact=[ForestRaster]::Canvas(1040,690)
$graphics=[ForestRaster]::Painter($contact)
$font=[Drawing.Font]::new('Segoe UI',11)
try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    $x=112
    $titles=@{witch='Лесная ведьма';spirit='Дух леса';fairy='Заражённая фея'}
    foreach($kind in $actors.Keys) {
        $graphics.DrawString($titles[$kind],$font,[Drawing.Brushes]::White,$x,14)
        $actorMeta=$combat[$kind]
        $fxMeta=$effects[$kind]
        $actorAtlas=Open-Image "$atlasDir/$($actorMeta.image)"
        $fxAtlas=Open-Image "$atlasDir/$($fxMeta.image)"
        try {
            $y=119
            foreach($name in 'cast','attack','hit','death') {
                $clip=$actorMeta.clips["${name}_e"]
                for($i=0;$i -lt $clip.frames.Count;$i++) {
                    Draw-PreviewFrame $graphics $actorAtlas $actorMeta $clip.frames[$i] ($x+$i*49) $y .61
                }
                $y+=78
            }
            $y=427
            foreach($clip in $fxMeta.clips.Values) {
                for($i=0;$i -lt $clip.frames.Count;$i++) {
                    Draw-PreviewFrame $graphics $fxAtlas $fxMeta $clip.frames[$i] ($x+$i*49) $y .26
                }
                $graphics.DrawString($clip.name,$font,[Drawing.Brushes]::White,($x-19),($y+27))
                $y+=69
            }
        } finally { $actorAtlas.Dispose(); $fxAtlas.Dispose() }
        $x+=310
    }
    $graphics.DrawString('Подготовка',$font,[Drawing.Brushes]::White,7,67)
    $graphics.DrawString('Атака',$font,[Drawing.Brushes]::White,7,145)
    $graphics.DrawString('Урон',$font,[Drawing.Brushes]::White,7,223)
    $graphics.DrawString('Гибель',$font,[Drawing.Brushes]::White,7,301)
    [ForestRaster]::Save($contact,(Resolve-Project 'assets/previews/forest_woodland_combat_contact_v01.png'))
} finally { $font.Dispose(); $graphics.Dispose(); $contact.Dispose() }
