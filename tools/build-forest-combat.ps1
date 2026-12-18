# Rebuild the independent knight VFX and work-in-progress forest enemy packages.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$script:Project=(Get-Location).Path
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path @((Join-Path $PSScriptRoot 'ForestRaster.cs'),(Join-Path $PSScriptRoot 'ForestCombatRaster.cs')) -ReferencedAssemblies $references

. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

function Pack-Vfx($id,$frames,$columns) {
    [ForestCombatRaster]::PackEffect($frames.ToArray(),$columns,
        (Resolve-Project "assets/processed/vfx/knight/$id.png"),
        (Resolve-Project "public/assets/atlases/$id.png"))
}

$sourceLayouts=@{
    sword=@{}
    bastion=@{}
    wolf=@{
        3=@(0,341,512,642); 4=@(512,341,1024,642); 5=@(1024,341,1536,642)
        6=@(0,642,512,1024); 7=@(512,642,1024,1024); 8=@(1024,642,1536,1024)
    }
    golem=@{}
}

function Build-Sword {
    $id='hero_knight_weapon_vfx_v01'
    $source=Open-Image 'assets/source/vfx/knight/knight_sword_sweep_poses_v01.png'
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $poses=@()
    try {
        $poses=@(Get-Poses $source 3 2 $false $sourceLayouts.sword)
        $maxWidth=($poses | ForEach-Object {$_.Image.Width} | Measure-Object -Maximum).Maximum
        $scale=150.0 / $maxWidth
        $angles=[ordered]@{ N=180; E=-90; S=0; W=90 }
        $opacities=@(.48,.79,1.00,.78,.49,.25)
        $offsets=@(18,21,24,27,30,32)
        $sweep=@(-43,-14,0,4,8,11)
        $clips=[ordered]@{}
        foreach($direction in $angles.Keys) {
            $begin=$frames.Count
            foreach($i in 0..5) {
                $frames.Add([ForestCombatRaster]::Effect($poses[$i],$scale,$offsets[$i],$angles[$direction],$opacities[$i],$sweep[$i]))
            }
            $clips["swing_$($direction.ToLowerInvariant())"]=Clip 'swing' $direction 14 $false ($begin..($begin+5)) @(
                [ordered]@{ offset=2; frame=$begin+2; event='release' }
            )
        }
        Pack-Vfx $id $frames 6
        $meta=Atlas-Meta $id 'hero_knight_weapon_vfx' 6 256 $frames.Count @{x=128;y=128} $clips
        $meta.directions=@('N','E','S','W')
        $meta.render=[ordered]@{ layer='weapon_fx'; anchor='actor_ground_pivot'; blend='normal'; directionSource='rotated_from_south'; reducedEffectsOpacity=.7 }
        $meta.sync=[ordered]@{ animation='hero_knight_v01.attack'; marker='release'; effectFrame=2; fps=14; startWithActorClip=$true }
        Write-Json "public/assets/atlases/$id.json" $meta
        $meta
    } finally {
        foreach($image in $frames) { $image.Dispose() }
        foreach($pose in $poses) { $pose.Dispose() }
        $source.Dispose()
    }
}

function Build-Bastion {
    $id='hero_knight_active_vfx_v01'
    $source=Open-Image 'assets/source/vfx/knight/knight_bastion_poses_v01.png'
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $poses=@()
    try {
        $poses=@(Get-Poses $source 3 2 $false $sourceLayouts.bastion)
        $maxWidth=($poses | ForEach-Object {$_.Image.Width} | Measure-Object -Maximum).Maximum
        $maxHeight=($poses | ForEach-Object {$_.Image.Height} | Measure-Object -Maximum).Maximum
        $scale=[math]::Min(137.0/$maxWidth,104.0/$maxHeight)
        # pose index, scale multiplier, opacity; phases share the same ground anchor.
        $layout=[ordered]@{
            start=@{fps=12;loop=$false;steps=@(
                ,@(0,.82,.53)
                ,@(1,.90,.76)
                ,@(2,.97,.94)
                ,@(2,1.00,.97)
            )}
            hold=@{fps=8;loop=$true;steps=@(
                ,@(2,1.00,.97)
                ,@(3,1.00,.92)
                ,@(4,1.00,.86)
                ,@(3,1.00,.93)
            )}
            end=@{fps=12;loop=$false;steps=@(
                ,@(4,1.00,.86)
                ,@(5,1.01,.70)
                ,@(5,1.04,.47)
                ,@(5,1.06,.24)
            )}
        }
        $clips=[ordered]@{}
        $layers=@()
        foreach($front in @($false,$true)) {
            $name=if($front){'front'}else{'back'}
            $layers+= [ordered]@{id=$name; order=$(if($front){1}else{-1}); relation=$(if($front){'above_actor'}else{'below_actor'})}
            foreach($phase in $layout.Keys) {
                $definition=$layout[$phase]
                $begin=$frames.Count
                foreach($step in $definition.steps) {
                    $art=[ForestCombatRaster]::Effect($poses[$step[0]],($scale*$step[1]),-22,0,$step[2])
                    try { $frames.Add([ForestCombatRaster]::WardLayer($art,$front)) }
                    finally { $art.Dispose() }
                }
                $clips["${phase}_$name"]=Clip $phase 'omni' $definition.fps $definition.loop ($begin..($frames.Count-1))
            }
        }
        Pack-Vfx $id $frames 4
        $meta=Atlas-Meta $id 'hero_knight_active_vfx' 4 256 $frames.Count @{x=128;y=128} $clips
        $meta.layers=$layers
        $meta.render=[ordered]@{ anchor='actor_ground_pivot'; blend='normal'; reducedEffectsOpacity=.68 }
        $meta.sync=[ordered]@{
            animation='hero_knight_v01.active'; marker='active'; start=@('start_back','start_front')
            hold=@('hold_back','hold_front'); end=@('end_back','end_front')
            persistence='until_protection_ends'; pauseWithSimulation=$true
        }
        Write-Json "public/assets/atlases/$id.json" $meta
        $meta
    } finally {
        foreach($image in $frames) { $image.Dispose() }
        foreach($pose in $poses) { $pose.Dispose() }
        $source.Dispose()
    }
}

$null=New-Item -ItemType Directory -Force (Resolve-Project 'assets/processed/vfx/knight')
$exports=[ordered]@{ sword=(Build-Sword); bastion=(Build-Bastion); wolf=(Build-ForestLocomotion 'wolf' 58 86 12 'forest_wolf_poses_v01' $sourceLayouts.wolf @('attack','hit','death','accelerate')); golem=(Build-ForestLocomotion 'golem' 87 107 7 'forest_golem_poses_v01' $sourceLayouts.golem @('attack','hit','death','windup')) }
$exports.knight=Get-Content -LiteralPath (Resolve-Project 'public/assets/atlases/hero_knight_v01.json') -Raw | ConvertFrom-Json -AsHashtable
$payload=$exports | ConvertTo-Json -Depth 15 -Compress
("globalThis.forestCombatPack = "+$payload+";") | Set-Content -LiteralPath (Resolve-Project 'assets/previews/forest_combat_data_v01.js') -Encoding utf8
foreach($role in @('sword','bastion','wolf','golem')) {
    $entry=$exports[$role]
    "$($entry.id) : $($entry.frameCount) frames / $($entry.clips.Count) clips"
}



$board=[ForestRaster]::Canvas(920,595)
$g=[ForestRaster]::Painter($board)
$font=[Drawing.Font]::new('Segoe UI',13)
$brush=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(225,234,217))
$panel=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(43,60,46))
$bitmaps=@{}
try {
    $g.Clear([Drawing.Color]::FromArgb(23,35,31))
    foreach($name in $exports.Keys) { $bitmaps[$name]=Open-Image "public/assets/atlases/$($exports[$name].image)" }
    $g.DrawString('Взмах меча, юг',$font,$brush,22,12)
    $g.DrawString('Бастион, удержание',$font,$brush,483,12)
    $g.FillRectangle($panel,20,42,420,214)
    $g.FillRectangle($panel,481,42,420,214)
    Draw-PreviewFrame $g $bitmaps.knight $exports.knight $exports.knight.clips.attack_s.frames[2] 230 165 1.65
    Draw-PreviewFrame $g $bitmaps.sword $exports.sword $exports.sword.clips.swing_s.frames[2] 230 165 1.65
    Draw-PreviewFrame $g $bitmaps.bastion $exports.bastion $exports.bastion.clips.hold_back.frames[1] 691 169 1.65
    Draw-PreviewFrame $g $bitmaps.knight $exports.knight $exports.knight.clips.active_s.frames[1] 691 169 1.65
    Draw-PreviewFrame $g $bitmaps.bastion $exports.bastion $exports.bastion.clips.hold_front.frames[1] 691 169 1.65
    $g.DrawString('Волк · кадры движения',$font,$brush,22,273)
    $g.DrawString('Каменный голем · кадры движения',$font,$brush,22,430)
    $directionNames=[ordered]@{n='Север';e='Восток';s='Юг';w='Запад'}
    foreach($kind in @('wolf','golem')) {
        $top=if($kind -eq 'wolf'){306}else{462}
        $position=0
        foreach($direction in $directionNames.Keys) {
            $left=20+$position*226
            $g.FillRectangle($panel,$left,$top,204,120)
            $g.DrawString($directionNames[$direction],$font,$brush,$left+9,$top+6)
            $index=$exports[$kind].clips["walk_$direction"].frames[3]
            Draw-PreviewFrame $g $bitmaps[$kind] $exports[$kind] $index ($left+103) ($top+104) .96
            $position++
        }
    }
    [ForestRaster]::Save($board,(Resolve-Project 'assets/previews/forest_combat_contact_v01.png'))
} finally {
    foreach($image in $bitmaps.Values) { $image.Dispose() }
    $panel.Dispose()
    $brush.Dispose()
    $font.Dispose()
    $g.Dispose()
    $board.Dispose()
}


