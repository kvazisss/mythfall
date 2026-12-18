# Extend the original four-direction mushroom sprites with combat clips.
$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path (Join-Path $PSScriptRoot 'ForestRaster.cs') -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

# Each pose specifies source column, width/height multipliers, forward movement,
# ground-relative vertical offset, opacity, flash, and lean in the facing direction.
$shooter=[ordered]@{
    charge=@{fps=12;marker='charge_start';at=0;steps=@(
        @(0,1.00,1.00,0,0,1,0,0),
        @(0,1.04,.96,-1,0,1,0,-1),
        @(0,1.08,.90,-2,0,1,0,-3),
        @(0,1.10,.86,-4,0,1,.08,-6),
        @(0,1.08,.90,-3,0,1,.12,-5),
        @(0,1.04,.96,-2,0,1,.16,-4)
    )}
    attack=@{fps=16;marker='release';at=2;steps=@(
        @(0,1.04,.96,-2,0,1,.10,-4),
        @(1,.99,1.02,1,-1,1,.10,4),
        @(2,.95,1.10,4,-3,1,.12,9),
        @(0,1.13,.91,-4,0,1,0,-6),
        @(0,1.04,.96,-2,0,1,0,-2),
        @(0,1,1,0,0,1,0,0)
    )}
}
$bomber=[ordered]@{
    arm=@{fps=12;marker='warning_start';at=0;steps=@(
        @(0,1,1,0,0,1,0,0),
        @(0,1.04,.96,0,0,1,.08,0),
        @(0,1.10,.88,0,0,1,.20,0),
        @(0,1.02,1.06,0,-2,1,.10,0),
        @(0,1.13,.87,0,0,1,.32,0),
        @(0,1.16,.83,0,0,1,.46,0)
    )}
    attack=@{fps=18;marker='detonate';at=2;steps=@(
        @(0,1.16,.83,0,0,1,.46,0),
        @(0,1.19,.80,0,0,1,.63,0),
        @(0,1.04,1.14,0,-4,1,.87,0),
        @(0,1.20,.70,0,-6,.62,.56,0),
        @(0,1.26,.39,0,-3,.34,.30,0),
        @(0,1.16,.19,0,0,.13,.18,0)
    )}
}
$reactions=[ordered]@{
    hit=@{fps=15;marker='hit';at=0;steps=@(
        @(0,1.11,.88,-4,0,1,.68,-8),
        @(2,.94,1.06,-5,-2,1,.27,-6),
        @(0,1.06,.94,-2,0,1,.07,-3),
        @(0,1,1,0,0,1,0,0)
    )}
    death=@{fps=12;marker='despawn_ready';at=5;steps=@(
        @(0,1.10,.89,-3,0,1,.24,-5),
        @(2,1.02,1.02,-4,-1,1,.10,-10),
        @(0,1.16,.68,-5,0,1,0,-15),
        @(0,1.24,.39,-5,0,.92,0,-13),
        @(0,1.27,.20,-5,0,.55,0,-8),
        @(0,1.20,.11,-5,0,.19,0,-4)
    )}
}

function Build-Mushroom($kind,$sourceName,$height,$definitions,$attackName,$vfx) {
    $previous="forest_enemy_${kind}_locomotion_v01"
    $assetId="forest_enemy_$kind"
    $id="${assetId}_v02"
    $atlasDirectory='public/assets/atlases'
    $previousMeta=Get-Content -LiteralPath (Resolve-Project "$atlasDirectory/$previous.json") -Raw | ConvertFrom-Json -AsHashtable
    $original=Open-Image "assets/processed/enemies/forest/$previous.png"
    $source=Open-Image "assets/source/enemies/forest/$sourceName.png"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $carryFrom=[Collections.Generic.List[int]]::new()
    $carryTo=[Collections.Generic.List[int]]::new()
    $clips=[ordered]@{}
    $directions=[ordered]@{N=2;E=1;S=0;W=1}
    $poses=@()
    try {
        $poses=@(Get-Poses $source 3 3 $true)
        foreach($direction in $directions.Keys) {
            $lower=$direction.ToLowerInvariant()
            $flip=$direction -eq 'W'
            $lateral=@{N=0;E=1;S=0;W=-1}[$direction]
            $vertical=@{N=-1;E=0;S=1;W=0}[$direction]
            foreach($name in 'idle','walk') {
                $key="${name}_$lower"
                $old=$previousMeta.clips[$key]
                $start=$frames.Count
                foreach($index in $old.frames) {
                    $x=($index % $previousMeta.columns)*128
                    $y=[int][Math]::Floor($index/$previousMeta.columns)*128
                    $carryTo.Add($frames.Count)
                    $carryFrom.Add($index)
                    $frames.Add($original.Clone([Drawing.Rectangle]::new($x,$y,128,128),$original.PixelFormat))
                }
                $events=@(foreach($event in $old.events) {
                    @{offset=$event.offset;frame=$start+$event.offset;event=$event.event}
                })
                $clips[$key]=Clip $name $direction $old.fps $true ($start..($frames.Count-1)) $events
            }
            $row=$directions[$direction]*3
            $scale=$height/$poses[$row].Image.Height
            foreach($index in $row..($row+2)) {
                $image=$poses[$index].Image
                $scale=[Math]::Min($scale,[Math]::Min(79.0/$image.Width,96.0/$image.Height))
            }
            foreach($name in $definitions.Keys) {
                $def=$definitions[$name]
                $start=$frames.Count
                foreach($step in $def.steps) {
                    $pose=$poses[$row+$step[0]]
                    $frames.Add([ForestRaster]::SpriteFrame($pose,$scale,$step[1],$step[2],
                        ($step[3]*$lateral),($step[4]+$step[3]*$vertical),$step[5],$step[6],$flip,($step[7]*$lateral)))
                }
                $event=@{offset=$def.at;frame=$start+$def.at;event=$def.marker}
                $clips["${name}_$lower"]=Clip $name $direction $def.fps $false ($start..($frames.Count-1)) @($event)
            }
            $attack=$clips["attack_$lower"]
            $event=@{offset=1;frame=$attack.frames[2];event=$attackName}
            $clips["${attackName}_$lower"]=Clip $attackName $direction $attack.fps $false ($attack.frames[1..5]) @($event)
        }
        $columns=16
        $dense=Resolve-Project "assets/processed/enemies/forest/$id.png"
        $packed=Resolve-Project "$atlasDirectory/$id.png"
        [ForestRaster]::Pack($frames.ToArray(),$columns,$dense,$packed,$false,$true)
        $working=[Drawing.Bitmap]::new($dense)
        $atlas=[Drawing.Bitmap]::new($packed)
        try {
            [ForestRaster]::VerifySprites($working,$atlas,$frames.Count,$columns)
            [ForestRaster]::VerifyCarriedSprites($original,$previousMeta.columns,$working,$columns,$carryFrom.ToArray(),$carryTo.ToArray())
        } finally { $working.Dispose(); $atlas.Dispose() }
        $meta=Atlas-Meta $id $assetId $columns 128 $frames.Count @{x=64;y=108} $clips
        $meta.directions=@($directions.Keys)
        $meta.directionSource=$previousMeta.directionSource
        $meta.productionScope=@{stage='combat';included=@('idle','walk')+@($definitions.Keys)+@($attackName);pending=@()}
        $meta.sync=$vfx
        Write-Json "$atlasDirectory/$id.json" $meta
    } finally {
        foreach($pose in $poses) { $pose.Dispose() }
        foreach($frame in $frames) { $frame.Dispose() }
        $original.Dispose()
        $source.Dispose()
    }
}

Build-Mushroom 'mushroom' 'forest_mushroom_shooter_poses_v01' 73 ($shooter+$reactions) 'release' @{
    effects='forest_mushroom_shot_kenney_v02';charge='charge_start';launch='release'
    alternateAttackClip='release';deathEnd='despawn_ready'
    weaponAnchor=@{N=@{x=-8;y=-29};E=@{x=10;y=-31};S=@{x=7;y=-30};W=@{x=-10;y=-31}}
}
Build-Mushroom 'blast_mushroom' 'forest_blast_mushroom_poses_v01' 57 ($bomber+$reactions) 'detonate' @{
    effects='forest_mushroom_burst_kenney_v02';warning='warning_start';burst='detonate'
    alternateAttackClip='detonate';deathEnd='despawn_ready';anchor='actor_ground_pivot'
}
