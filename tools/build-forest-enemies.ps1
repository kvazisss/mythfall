# Assemble the four-direction combat sheets without replacing the locomotion exports.
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$script:Project=(Get-Location).Path
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path (Join-Path $PSScriptRoot 'ForestRaster.cs') -ReferencedAssemblies $references

function Open-Image($file) { [Drawing.Bitmap]::new((Join-Path $script:Project $file)) }
function Read-Json($file) { Get-Content -LiteralPath (Join-Path $script:Project $file) -Raw | ConvertFrom-Json -AsHashtable }
function Export-Json($file,$value) {
    $value | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath (Join-Path $script:Project $file) -Encoding utf8
}
function Copy-Cell($image,$index,$columns) {
    $cell=[Drawing.Rectangle]::new(($index % $columns * 128),([int][Math]::Floor($index/$columns)*128),128,128)
    $image.Clone($cell,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
}
function Find-Ink($image) {
    $left=128; $right=-1; $top=128; $bottom=-1
    for($y=0;$y -lt 128;$y++) {
        for($x=0;$x -lt 128;$x++) {
            if($image.GetPixel($x,$y).A -ge 28) {
                if($x -lt $left){$left=$x}; if($x -gt $right){$right=$x}
                if($y -lt $top){$top=$y}; $bottom=$y
            }
        }
    }
    if($right -lt $left) { throw 'Пустой исходный кадр покоя' }
    [Drawing.Rectangle]::FromLTRB($left,$top,($right+1),($bottom+1))
}

# Each pose row specifies source pose, x/y scale, forward and vertical offset, opacity, flash.
# Source index -1 keeps the original idle frame, and -2 uses the original stride.
$wolf=[ordered]@{
    accelerate=@{fps=15;events=@{2='accelerate'};steps=@(
        ,@(-1,1,1,0,0,1,0)
        ,@(-2,1,1,0,0,1,0)
        ,@(3,.94,1.00,1,-1,1,0)
        ,@(3,1.02,1.00,4,-3,1,0)
        ,@(3,1.06,1.02,6,-5,1,0)
        ,@(-2,1,1,0,0,1,0)
    )}
    attack=@{fps=14;events=@{2='contact_attack'};steps=@(
        ,@(-1,1,1,0,0,1,0)
        ,@(3,.95,.94,-1,-1,1,0)
        ,@(0,1.02,1.00,5,-2,1,0)
        ,@(0,1.01,.98,2,0,1,0)
        ,@(0,.96,1.01,0,0,1,0)
        ,@(-1,1,1,0,0,1,0)
    )}
    hit=@{fps=14;events=@{0='hit_react'};steps=@(
        ,@(1,1.00,.96,-3,-1,1,.20)
        ,@(1,.99,1.01,-2,0,1,.08)
        ,@(1,1.01,1.00,0,0,1,0)
        ,@(-1,1,1,0,0,1,0)
    )}
    death=@{fps=9;events=@{5='despawn_ready'};steps=@(
        ,@(1,1.00,1.00,0,0,1,0)
        ,@(1,1.03,.82,0,0,1,0)
        ,@(2,1.00,1.00,0,0,1,0)
        ,@(2,1.01,.96,0,0,.79,0)
        ,@(2,1.04,.92,0,0,.49,0)
        ,@(2,1.06,.87,0,0,.22,0)
    )}
}
$golem=[ordered]@{
    windup=@{fps=9;events=@{0='windup_start';5='windup_ready'};steps=@(
        ,@(-1,1,1,0,0,1,0)
        ,@(1,1.01,.97,0,0,1,0)
        ,@(3,.98,.89,0,0,1,0)
        ,@(3,1.00,.95,0,0,1,0)
        ,@(3,1.02,1.00,0,0,1,0)
        ,@(3,1.01,1.03,0,0,1,0)
    )}
    attack=@{fps=11;events=@{2='impact'};steps=@(
        ,@(3,1.01,1.03,0,0,1,0)
        ,@(3,1.01,.94,1,1,1,0)
        ,@(0,1.02,.96,4,0,1,0)
        ,@(0,1.01,1.00,2,0,1,0)
        ,@(0,.98,1.015,0,0,1,0)
        ,@(-1,1,1,0,0,1,0)
    )}
    hit=@{fps=11;events=@{0='hit_react'};steps=@(
        ,@(1,1.00,.97,-3,-1,1,.18)
        ,@(1,.99,1.01,-2,0,1,.08)
        ,@(1,1.00,1.00,0,0,1,0)
        ,@(-1,1,1,0,0,1,0)
    )}
    death=@{fps=8;events=@{5='despawn_ready'};steps=@(
        ,@(1,1.00,1.00,0,0,1,0)
        ,@(0,1.02,.70,0,0,1,0)
        ,@(2,1.00,1.00,0,0,1,0)
        ,@(2,1.03,.96,0,0,.81,0)
        ,@(2,1.05,.90,0,0,.52,0)
        ,@(2,1.06,.87,0,0,.22,0)
    )}
}

# In the side-facing wolf row, the fallen wolf's tail extends left of the nominal cell.
$sourceLayouts=@{
    wolf=@{
        4=@(0,362,375,724); 5=@(375,362,675,724)
        6=@(675,362,1070,724); 7=@(1070,362,1448,724)
    }
    golem=@{}
}

function Read-Pose($sheet,$id,$index) {
    $layout=$sourceLayouts[$id]
    if($layout.ContainsKey($index)){
        $box=$layout[$index]
        [ForestRaster]::GetPoseRegion($sheet,$box[0],$box[1],$box[2],$box[3],$true)
    }else{
        [ForestRaster]::GetPose($sheet,$index,4,3,$true)
    }
}

function Build-CompleteEnemy($kind,$newClips) {
    $previousId="forest_enemy_${kind}_locomotion_v01"
    $id="forest_enemy_${kind}_v02"
    $assetId="forest_enemy_$kind"
    $previous=Read-Json "public/assets/atlases/$previousId.json"
    $source=Open-Image "assets/source/enemies/forest/forest_${kind}_combat_poses_v01.png"
    $base=Open-Image "assets/processed/enemies/forest/$previousId.png"
    $dirs=[ordered]@{N=2;E=1;S=0;W=1}
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $metaClips=[ordered]@{}
    $carriedFrames=[ordered]@{}
    try {
        foreach($direction in $dirs.Keys) {
            $lower=$direction.ToLowerInvariant()
            $mirror=$direction -eq 'W'
            $carry=@{}
            foreach($clipName in @('idle','walk')){
                $key="${clipName}_$lower"
                $previousClip=$previous.clips[$key]
                $carry[$clipName]=$frames.Count
                $indices=@()
                $map=@{}
                foreach($oldIndex in $previousClip.frames){
                    $map[[int]$oldIndex]=$frames.Count
                    $carriedFrames[[string]$frames.Count]=$oldIndex
                    $indices+=$frames.Count
                    $frames.Add((Copy-Cell $base $oldIndex $previous.columns))
                }
                $events=@(foreach($old in $previousClip.events){
                    [ordered]@{ offset=$old.offset; frame=$map[[int]$old.frame]; event=$old.event }
                })
                $metaClips[$key]=[ordered]@{ name=$clipName; direction=$direction; fps=$previousClip.fps; loop=$true; frames=$indices; events=$events }
            }
            $neutral=$frames[$carry.idle]
            $stride=$frames[$carry.walk]
            $ink=Find-Ink $neutral
            $poses=[Collections.Generic.List[ForestRaster+Pose]]::new()
            try {
                for($p=0;$p -lt 4;$p++){ $poses.Add((Read-Pose $source $kind ($dirs[$direction]*4+$p))) }
                # The impact pose determines the shared artwork scale for the four new poses.
                $scale=if($kind -eq 'wolf'){
                    [math]::Min(($ink.Height*1.03)/$poses[0].Image.Height,($ink.Width*1.18)/$poses[0].Image.Width)
                }else{
                    [math]::Min(($ink.Height*.95)/$poses[0].Image.Height,($ink.Width*1.18)/$poses[0].Image.Width)
                }
                foreach($p in $poses) {
                    $scale=[math]::Min($scale,[math]::Min(109.0/$p.Image.Width,97.0/$p.Image.Height))
                }
                foreach($clip in $newClips.Keys) {
                    $def=$newClips[$clip]
                    $start=$frames.Count
                    foreach($spec in $def.steps) {
                        if($spec[0] -lt 0){
                            $keyFrame=if($spec[0] -eq -1){$neutral}else{$stride}
                            $frames.Add($keyFrame.Clone([Drawing.Rectangle]::new(0,0,128,128),$keyFrame.PixelFormat))
                            continue
                        }
                        $dx=0
                        $dy=[int]$spec[4]
                        $forward=[int]$spec[3]
                        switch($direction) {
                            N {$dy-=$forward}
                            E {$dx=$forward}
                            S {$dy+=$forward}
                            W {$dx=-$forward}
                        }
                        $frames.Add([ForestRaster]::SpriteFrame($poses[$spec[0]],$scale,$spec[1],$spec[2],
                            $dx,$dy,$spec[5],$spec[6],$mirror))
                    }
                    $events=@(foreach($i in $def.events.Keys | Sort-Object){
                        [ordered]@{offset=[int]$i;frame=$start+[int]$i;event=$def.events[$i]}
                    })
                    $metaClips["${clip}_$lower"]=[ordered]@{
                        name=$clip;direction=$direction;fps=$def.fps;loop=$false
                        frames=@($start..($frames.Count-1));events=$events
                    }
                }
            } finally { foreach($pose in $poses) { $pose.Dispose() } }
        }
        $columns=16
        $dense=Join-Path $script:Project "assets/processed/enemies/forest/$id.png"
        $packed=Join-Path $script:Project "public/assets/atlases/$id.png"
        [ForestRaster]::Pack($frames.ToArray(),$columns,$dense,$packed,$false,$true)
        $working=[Drawing.Bitmap]::new($dense)
        $atlas=[Drawing.Bitmap]::new($packed)
        try {
            [ForestRaster]::VerifySprites($working,$atlas,$frames.Count,$columns)
            [int[]]$from=$carriedFrames.Values
            [int[]]$to=$carriedFrames.Keys
            [ForestRaster]::VerifyCarriedSprites($base,$previous.columns,$working,$columns,$from,$to)
        }
        finally { $atlas.Dispose(); $working.Dispose() }
        $rows=[int]($frames.Count/$columns)
        $related=if($kind -eq 'wolf'){
            @{ locomotion=@('idle','walk'); special='accelerate'; nextAfterSpecial=@('walk','attack'); death='despawn_ready' }
        }else{
            @{ locomotion=@('idle','walk'); special='windup'; nextAfterSpecial=@('attack'); death='despawn_ready' }
        }
        $meta=[ordered]@{
            schemaVersion=1; id=$id; assetId=$assetId; image="$id.png"
            frameWidth=128;frameHeight=128;frameCount=$frames.Count;columns=$columns;rows=$rows;stride=132;padding=2
            imageWidth=$columns*132;imageHeight=$rows*132;pivot=@{x=64;y=108}
            directions=@('N','E','S','W');directionSource=@{N='original';E='original';S='original';W='mirror_e'}
            clips=$metaClips
            frames=@(0..($frames.Count-1) | ForEach-Object {
                [ordered]@{index=$_;x=($_ % $columns)*132+2;y=[int][Math]::Floor($_/$columns)*132+2;width=128;height=128}
            })
            transitions=$related
            carriedAtlas="$previousId.png"; carriedFrames=$carriedFrames
            eventScope='Графические метки клипов. Урон и коллизии задаёт отдельно симуляция.'
        }
        Export-Json "public/assets/atlases/$id.json" $meta
        $meta
    } finally {
        foreach($frame in $frames){$frame.Dispose()}
        $base.Dispose();$source.Dispose()
    }
}

$assets=[ordered]@{wolf=(Build-CompleteEnemy 'wolf' $wolf);golem=(Build-CompleteEnemy 'golem' $golem)}
$js=$assets | ConvertTo-Json -Depth 15 -Compress
("globalThis.forestEnemiesCombat = " + $js + ";") | Set-Content -LiteralPath (Join-Path $script:Project 'assets/previews/forest_enemies_data_v02.js') -Encoding utf8
foreach($role in $assets.Keys){$m=$assets[$role]; "$($m.id): $($m.frameCount) frames / $($m.clips.Count) clips"}




# Compact contact sheet for comparing the authored east-facing combat poses.
$board=[ForestRaster]::Canvas(980,443)
$painter=[ForestRaster]::Painter($board)
$panel=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(43,60,46))
$ink=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(226,234,217))
$font=[Drawing.Font]::new('Segoe UI',13)
try {
    $painter.Clear([Drawing.Color]::FromArgb(23,35,31))
    foreach($kind in $assets.Keys){
        $m=$assets[$kind]
        $atlas=Open-Image "public/assets/atlases/$($m.image)"
        try {
            $row=if($kind -eq 'wolf'){0}else{1}
            $title=if($kind -eq 'wolf'){'Волк'}else{'Каменный голем'}
            $special=if($kind -eq 'wolf'){'accelerate'}else{'windup'}
            $specialText=if($kind -eq 'wolf'){'Ускорение'}else{'Замах'}
            $plotted=@(
                @('attack','Атака',2),@('hit','Получение урона',1),@('death','Гибель',2),@($special,$specialText,4)
            )
            $top=45+$row*214
            $painter.DrawString($title,$font,$ink,16,12+$row*214)
            for($i=0;$i -lt $plotted.Count;$i++){
                $left=16+$i*241
                $painter.FillRectangle($panel,$left,$top,224,166)
                $painter.DrawString($plotted[$i][1],$font,$ink,$left+9,$top+7)
                $clip=$m.clips["$($plotted[$i][0])_e"]
                $frame=$m.frames[$clip.frames[$plotted[$i][2]]]
                $source=[Drawing.Rectangle]::new($frame.x,$frame.y,128,128)
                $dest=[Drawing.Rectangle]::new(($left+40),($top+11),144,144)
                $painter.DrawImage($atlas,$dest,$source,[Drawing.GraphicsUnit]::Pixel)
            }
        }finally{ $atlas.Dispose() }
    }
    [ForestRaster]::Save($board,(Join-Path $script:Project 'assets/previews/forest_enemies_contact_v02.png'))
}finally{
    $font.Dispose();$ink.Dispose();$panel.Dispose();$painter.Dispose();$board.Dispose()
}

