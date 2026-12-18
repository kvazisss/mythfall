$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
$rasterFiles='ForestRaster.cs','ForestCombatRaster.cs','ForestEntEffects.cs'
Add-Type -Path @($rasterFiles | ForEach-Object {Join-Path $PSScriptRoot $_}) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')
. (Join-Path $PSScriptRoot 'ForestVfxHelpers.ps1')

$effects=[ordered]@{
    roots=@{
        number=1;shape='path';warn='roots_warn';release='roots_release';target='each_resolved_path_segment'
        tint=@(1,.66,.28);phases=[ordered]@{
            roots_rise=@{fps=15;facing='E';anchor='each_root_spawn_point';start='roots_release'}
            roots_hold=@{fps=10;facing='E';anchor='same_root_spawn_point';start='roots_visual_hold';stop='roots_visual_end';loop=$true}
            roots_decay=@{fps=14;facing='E';anchor='same_root_spawn_point';start='roots_visual_end'}
        }
    }
    arm_slam=@{
        number=2;shape='circle';warn='arm_slam_warn';release='arm_slam_impact';target='resolved_impact_ground'
        tint=@(1,.55,.24);phases=[ordered]@{
            arm_arc=@{fps=17;facing='E';anchor='swing_emitter';start='arm_arc_start'}
            ground_impact=@{fps=18;facing='omni';anchor='resolved_impact_ground';start='arm_slam_impact'}
            dust=@{fps=15;facing='omni';anchor='resolved_impact_ground';start='arm_slam_impact'}
        }
    }
    wood_spikes=@{
        number=3;shape='spikes';warn='wood_spikes_warn';release='wood_spikes_release';target='each_resolved_spike_point'
        tint=@(1,.77,.32);phases=[ordered]@{
            spikes_rise=@{fps=16;facing='omni';anchor='each_resolved_spike_point';start='wood_spikes_release'}
            spikes_hold=@{fps=10;facing='omni';anchor='same_spike_point';start='spikes_visual_hold';stop='spikes_visual_end';loop=$true}
            fragments=@{fps=15;facing='omni';anchor='same_spike_point';start='spikes_visual_end'}
        }
    }
    falling_branches=@{
        number=4;shape='branches';warn='falling_branches_warn';release='falling_branches_release';target='each_resolved_landing_point'
        tint=@(1,.48,.30);phases=[ordered]@{
            fall_shadow=@{fps=15;facing='omni';anchor='each_resolved_landing_point';start='falling_branches_release';stop='branch_visual_impact'}
            branch_fall=@{fps=15;facing='omni';anchor='each_resolved_landing_point';start='falling_branches_release';stop='branch_visual_impact'}
            branch_impact=@{fps=16;facing='omni';anchor='same_landing_point';start='branch_visual_impact'}
        }
    }
}

function Draw-EntAttack($g,$phase,$i,$art) {
    $dust=@(.80,.65,.41)
    $gold=@(1,.83,.50)
    $wood=@(.92,.56,.27)
    $fade=@(1,.89,.73,.52,.33,.16)[$i]
    $pulse=(1-[Math]::Cos(2*[Math]::PI*$i/6))/2
    switch($phase) {
        'roots_rise' {
            $size=45+18*$i
            Draw-Particle $g $art.dirt_02 136 136 $size ($size*.68) $fade $dust
            [ForestEntEffects]::Roots($g,@(.24,.42,.64,.83,.95,1)[$i],@( .68,.83,.93,1,1,1)[$i])
        }
        'roots_hold' {
            [ForestEntEffects]::Roots($g,1,1)
            Draw-Particle $g $art.dirt_02 133 136 78 52 (.15+.27*$pulse) $dust
        }
        'roots_decay' {
            [ForestEntEffects]::Roots($g,(1-.10*$i),$fade)
            Draw-Particle $g $art.dirt_02 135 137 (82+11*$i) (58+8*$i) $fade $wood
        }
        'arm_arc' {
            [ForestEntEffects]::ArmArc($g,($i/5.0),$fade)
            Draw-Particle $g $art.trace_01 (143+$i*2) 139 (53+8*$i) 68 ($fade*.68) $gold
        }
        'ground_impact' {
            $size=76+27*$i
            Draw-Particle $g $art.light_03 128 128 $size ($size*.75) ($fade*.85) $dust
            Draw-Particle $g $art.magic_05 128 128 (84-6*$i) (82-8*$i) $fade $gold
            Draw-Particle $g $art.circle_02 128 128 (106+26*$i) (106+26*$i) ($fade*.84) $gold
        }
        'dust' {
            $size=83+24*$i
            Draw-Particle $g $art.smoke_03 128 128 $size ($size*.72) ($fade*.89) $dust
            Draw-Particle $g $art.dirt_02 128 125 (69+21*$i) (67+16*$i) $fade $gold
        }
        'spikes_rise' {
            Draw-Particle $g $art.dirt_02 128 151 (60+15*$i) 89 $fade $dust
            [ForestEntEffects]::Spikes($g,@(.19,.35,.57,.79,.92,1)[$i],@( .62,.82,.91,1,1,1)[$i])
        }
        'spikes_hold' {
            [ForestEntEffects]::Spikes($g,1,1)
            Draw-Particle $g $art.light_03 128 153 (54+11*$pulse) 31 (.23+.12*$pulse) $gold
        }
        'fragments' {
            [ForestEntEffects]::Spikes($g,@(.82,.66,.45,.32,.20,.12)[$i],$fade)
            Draw-Particle $g $art.dirt_02 128 145 (78+16*$i) (68+13*$i) $fade $wood
        }
        'fall_shadow' {
            $size=89+11*$i
            Draw-Particle $g $art.light_03 128 128 $size ($size*.63) (.37+.10*$i) @(.06,.08,.05)
            Draw-Particle $g $art.circle_02 128 128 $size ($size*.74) (.28+.08*$i) $wood
        }
        'branch_fall' {
            [ForestEntEffects]::Branch($g,@(-55,-51,-44,-33,-18,-2)[$i],
                @(-36,-30,-24,-17,-10,-3)[$i],@( .63,.77,.88,.95,1,1)[$i])
        }
        'branch_impact' {
            [ForestEntEffects]::Branch($g,(-2+$i),(-3+$i),$fade)
            Draw-Particle $g $art.smoke_03 128 129 (93+19*$i) (66+16*$i) ($fade*.90) $dust
            Draw-Particle $g $art.dirt_02 128 125 (74+22*$i) (60+15*$i) $fade $wood
        }
    }
}

function Draw-EntWarning($g,$profile,$opacity,$art) {
    $g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $tint=$profile.tint
    $color=[Drawing.Color]::FromArgb([int](250*$opacity),255,[int]($tint[1]*255),[int]($tint[2]*255))
    $pen=[Drawing.Pen]::new($color,2.5)
    try {
        if($profile.shape -eq 'path') {
            Draw-Particle $g $art.trace_01 128 128 221 103 ($opacity*.74) $tint
            $g.DrawLine($pen,27,112,229,112)
            $g.DrawLine($pen,27,144,229,144)
            foreach($x in 57,106,155,204) {
                $g.DrawLine($pen,($x-5),121,($x+4),128)
                $g.DrawLine($pen,($x+4),128,($x-5),135)
            }
        } else {
            Draw-Particle $g $art.circle_02 128 128 288 288 $opacity $tint
            Draw-Particle $g $art.light_03 128 128 194 194 ($opacity*.26) $tint
            switch($profile.shape) {
                'spikes' {
                    $g.DrawPolygon($pen,[Drawing.PointF[]]@(
                        [Drawing.PointF]::new(109,141),[Drawing.PointF]::new(127,110),
                        [Drawing.PointF]::new(147,141)))
                }
                'branches' {
                    $g.DrawLine($pen,114,114,142,142)
                    $g.DrawLine($pen,142,114,114,142)
                }
            }
        }
    } finally { $pen.Dispose() }
}

function Build-EntFx($profile,$art,$telegraph) {
    $assetId="forest_boss_ancient_ent_attack_$($profile.number)"
    if($telegraph) { $assetId+='_telegraph' }
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    $anchors=[ordered]@{}
    $sync=[ordered]@{}
    $render=[ordered]@{phaseSync=$sync}
    try {
        if($telegraph) {
            $facing=if($profile.shape -eq 'path'){'E'}else{'omni'}
            $opacities=[ordered]@{
                start=@(.38,.47,.56,.63,.72,.81)
                fill_or_pulse=@(.81,.88,.95,1,.95,.88)
                resolve=@(.81,.66,.52,.37,.24,.13)
            }
            foreach($name in $opacities.Keys) {
                $start=$frames.Count
                Paint-Frames $frames 6 {
                    param($g,$i)
                    Draw-EntWarning $g $profile $opacities[$name][$i] $art
                }
                $clips[$name]=Clip $name $facing 13 ($name -eq 'fill_or_pulse') ($start..($frames.Count-1))
                $anchors[$name]=$profile.target
            }
            $sync.start=@{start=$profile.warn;next='fill_or_pulse';stop=$profile.release}
            $sync.fill_or_pulse=@{stop=$profile.release}
            $sync.resolve=@{start='warning_visual_resolve'}
            $render.layer='ground'
            if($profile.shape -eq 'path') {
                $render.rotateFrom='E'
                $render.nominalPath=@{startX=27;endX=229;centerY=128;widthPx=32}
            } else { $render.ringRadiusPx=80 }
        } else {
            foreach($name in $profile.phases.Keys) {
                $phase=$profile.phases[$name]
                $start=$frames.Count
                Paint-Frames $frames 6 {
                    param($g,$i)
                    Draw-EntAttack $g $name $i $art
                }
                $clips[$name]=Clip $name $phase.facing $phase.fps ([bool]$phase.loop) ($start..($frames.Count-1))
                $anchors[$name]=$phase.anchor
                $sync[$name]=[ordered]@{start=$phase.start}
                if($phase.stop) { $sync[$name].stop=$phase.stop }
                if($phase.facing -eq 'E') { $sync[$name].rotateFrom='E' }
            }
        }
        Export-Effect "${assetId}_v01" $assetId $frames $clips $anchors @('https://kenney.nl/assets/particle-pack') $render
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$art=@{}
try {
    foreach($name in 'light_03','circle_02','magic_05','trace_01','dirt_02','smoke_03') {
        $art[$name]=Open-Image "assets/source/vfx/forest/kenney/$name.png"
    }
    $art.trace_01.RotateFlip([Drawing.RotateFlipType]::Rotate90FlipNone)
    foreach($profile in $effects.Values) {
        Build-EntFx $profile $art $false
        Build-EntFx $profile $art $true
    }
} finally { foreach($bitmap in $art.Values) { $bitmap.Dispose() } }
