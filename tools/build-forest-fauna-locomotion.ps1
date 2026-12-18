$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path @((Join-Path $PSScriptRoot 'ForestRaster.cs'),(Join-Path $PSScriptRoot 'ForestWoodlandRaster.cs')) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

$sourcePath='assets/source/enemies/forest/forest_fauna_duo_poses_v01.png'
$atlasDir='public/assets/atlases'
$directions=[ordered]@{N=2;E=1;S=0;W=1}
$actors=[ordered]@{
    boar=@{column=0;title='Кабан';height=58;width=88;walkFps=9;pending=@('windup','dash','brake','attack','hit','death')}
    beetle=@{column=2;title='Жук';height=39;width=55;walkFps=12;pending=@('attack','hit','death')}
}

function Build-Fauna($kind,$spec,$source) {
    $assetId="forest_enemy_$kind"
    $id="${assetId}_locomotion_v01"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    try {
        foreach($direction in $directions.Keys) {
            $index=$directions[$direction]*4+$spec.column
            $poses=[Collections.Generic.List[ForestRaster+Pose]]::new()
            $seeds=[Collections.Generic.List[Drawing.Bitmap]]::new()
            try {
                foreach($cell in $index..($index+1)) {
                    $poses.Add([ForestRaster]::GetPose($source,$cell,4,3,$true))
                }
                foreach($pose in $poses) {
                    $scale=[Math]::Min($spec.height/$pose.Image.Height,$spec.width/$pose.Image.Width)
                    $seeds.Add([ForestRaster]::SpriteFrame($pose,$scale,1,1,0,0,1,0,($direction -eq 'W')))
                }
                if($direction -in 'N','S') {
                    $pose=$poses[1]
                    $scale=[Math]::Min($spec.height/$pose.Image.Height,$spec.width/$pose.Image.Width)
                    $seeds.Add([ForestRaster]::SpriteFrame($pose,$scale,1,1,0,0,1,0,$true))
                }
                foreach($name in 'idle','walk') {
                    $walking=$name -eq 'walk'
                    $count=if($walking){6}else{4}
                    $fps=if($walking){$spec.walkFps}else{6}
                    $start=$frames.Count
                    foreach($i in 0..($count-1)) {
                        $seedIndex=0
                        if($walking -and $i -in (1,2,4,5)) {
                            $seedIndex=if($i -ge 4 -and $seeds.Count -eq 3){2}else{1}
                        }
                        $seed=$seeds[$seedIndex]
                        $frames.Add([ForestWoodlandRaster]::GroundedFrame($seed,$kind,$walking,$direction,$i,$count))
                    }
                    $events=@()
                    if($walking -and $kind -eq 'boar') {
                        $events=@(
                            @{offset=0;frame=$start;event='footstep'}
                            @{offset=3;frame=$start+3;event='footstep'}
                        )
                    }
                    $key="${name}_$($direction.ToLowerInvariant())"
                    $clips[$key]=Clip $name $direction $fps $true ($start..($frames.Count-1)) $events
                }
            } finally {
                foreach($seed in $seeds) { $seed.Dispose() }
                foreach($pose in $poses) { $pose.Dispose() }
            }
        }
        $columns=10
        $dense=Resolve-Project "assets/processed/enemies/forest/$id.png"
        $export=Resolve-Project "$atlasDir/$id.png"
        [ForestRaster]::Pack($frames.ToArray(),$columns,$dense,$export,$false,$true)
        $original=[Drawing.Bitmap]::new($dense)
        $atlas=[Drawing.Bitmap]::new($export)
        try { [ForestRaster]::VerifySprites($original,$atlas,$frames.Count,$columns) }
        finally { $atlas.Dispose(); $original.Dispose() }
        $meta=Atlas-Meta $id $assetId $columns 128 $frames.Count @{x=64;y=108} $clips
        $meta.directions=@($directions.Keys)
        $meta.directionSource=@{N='original';E='original';S='original';W='mirror_e'}
        $meta.locomotion=@{mode='grounded';spriteClearancePx=0}
        $meta.productionScope=@{stage='locomotion';included=@('idle','walk');pending=$spec.pending}
        Write-Json "$atlasDir/$id.json" $meta
        $meta
    } finally { foreach($image in $frames) { $image.Dispose() } }
}

$source=Open-Image $sourcePath
$library=[ordered]@{}
try {
    foreach($kind in $actors.Keys) {
        $library[$kind]=Build-Fauna $kind $actors[$kind] $source
    }
} finally { $source.Dispose() }

$art=[ForestRaster]::Canvas(1000,265)
$graphics=[ForestRaster]::Painter($art)
$font=[Drawing.Font]::new('Segoe UI',11)
try {
    $graphics.Clear([Drawing.Color]::FromArgb(34,54,45))
    foreach($column in 0..3) {
        $name=@('Север','Восток','Юг','Запад')[$column]
        $graphics.DrawString($name,$font,[Drawing.Brushes]::White,(145+214*$column),12)
    }
    $row=0
    foreach($kind in $actors.Keys) {
        $meta=$library[$kind]
        $atlas=Open-Image "$atlasDir/$($meta.image)"
        try {
            $graphics.DrawString($actors[$kind].title,$font,[Drawing.Brushes]::White,15,(83+105*$row))
            foreach($column in 0..3) {
                $direction=@('n','e','s','w')[$column]
                $idle=$meta.clips["idle_$direction"].frames[0]
                $walk=$meta.clips["walk_$direction"].frames
                $x=145+214*$column
                $y=113+105*$row
                Draw-PreviewFrame $graphics $atlas $meta $idle $x $y 1.05
                Draw-PreviewFrame $graphics $atlas $meta $walk[1] ($x+74) $y .78
                Draw-PreviewFrame $graphics $atlas $meta $walk[4] ($x+139) $y .78
            }
        } finally { $atlas.Dispose() }
        $row++
    }
    [ForestRaster]::Save($art,(Resolve-Project 'assets/previews/forest_fauna_locomotion_contact_v01.png'))
} finally { $font.Dispose(); $graphics.Dispose(); $art.Dispose() }
