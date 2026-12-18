# Pack the three Enchanted Forest character columns into separate game sheets.
$ErrorActionPreference='Stop'
$script:Project=Split-Path -Parent $PSScriptRoot
Add-Type -AssemblyName System.Drawing
$references=@('System.Drawing.Common','System.Drawing.Primitives','System.Collections')
foreach($assembly in @('System.Private.Windows.GdiPlus','System.Private.Windows.Core')) {
    if(Test-Path (Join-Path ([Drawing.Bitmap].Assembly.Location | Split-Path) "$assembly.dll")) { $references += $assembly }
}
Add-Type -Path @((Join-Path $PSScriptRoot 'ForestRaster.cs'),(Join-Path $PSScriptRoot 'ForestWoodlandRaster.cs')) -ReferencedAssemblies $references
. (Join-Path $PSScriptRoot 'ForestAtlasHelpers.ps1')

$sourcePath='assets/source/enemies/forest/forest_woodland_trio_poses_v01.png'
$atlasDir='public/assets/atlases'
$directions=[ordered]@{N=2;E=1;S=0;W=1}
$actors=[ordered]@{
    witch=@{column=0;title='Лесная ведьма';height=78;width=77;float=0;walkFps=9;pending=@('cast','summon','attack','hit','death')}
    spirit=@{column=1;title='Дух леса';height=55;width=73;float=8;walkFps=8;pending=@('cast','attack','hit','death')}
    fairy=@{column=2;title='Заражённая фея';height=55;width=83;float=11;walkFps=12;pending=@('cast','attack','hit','death')}
}

function Build-WoodlandActor($kind,$spec,$source) {
    $assetId="forest_enemy_$kind"
    $id="${assetId}_locomotion_v01"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $clips=[ordered]@{}
    try {
        foreach($direction in $directions.Keys) {
            $row=$directions[$direction]
            $column=$spec.column
            # Cut along the transparent gaps between the source's freehand rows.
            $rowEdges=@(0,.325,.634,1)
            $left=[int]($source.Width*$column/3)
            $right=[int]($source.Width*($column+1)/3)
            $top=[int]($source.Height*$rowEdges[$row])
            $bottom=[int]($source.Height*$rowEdges[$row+1])
            $pose=[ForestRaster]::GetPoseRegion($source,$left,$top,$right,$bottom,($kind -ne 'spirit'))
            try {
                $scale=[Math]::Min($spec.height/$pose.Image.Height,$spec.width/$pose.Image.Width)
                $neutral=[ForestRaster]::SpriteFrame($pose,$scale,1,1,0,(-$spec.float),1,0,($direction -eq 'W'))
                try {
                    foreach($clip in 'idle','walk') {
                        $moving=$clip -eq 'walk'
                        $count=if($moving){6}else{4}
                        $fps=if($moving){$spec.walkFps}else{6}
                        $start=$frames.Count
                        foreach($i in 0..($count-1)) {
                            $frames.Add([ForestWoodlandRaster]::Animate($neutral,$kind,$moving,$direction,$i,$count))
                        }
                        $events=@()
                        if($moving -and $kind -eq 'witch') {
                            $events=@(
                                @{offset=0;frame=$start;event='footstep'}
                                @{offset=3;frame=$start+3;event='footstep'}
                            )
                        }
                        $key="${clip}_$($direction.ToLowerInvariant())"
                        $clips[$key]=Clip $clip $direction $fps $true ($start..($frames.Count-1)) $events
                    }
                } finally { $neutral.Dispose() }
            } finally { $pose.Dispose() }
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
        $meta.locomotion=[ordered]@{
            mode=if($kind -eq 'witch'){'grounded'}else{'hover'}
            spriteClearancePx=$spec.float
        }
        $meta.productionScope=[ordered]@{stage='locomotion';included=@('idle','walk');pending=$spec.pending}
        Write-Json "$atlasDir/$id.json" $meta
        $meta
    } finally { foreach($frame in $frames) { $frame.Dispose() } }
}

$source=Open-Image $sourcePath
$library=[ordered]@{}
try {
    foreach($kind in $actors.Keys) {
        $library[$kind]=Build-WoodlandActor $kind $actors[$kind] $source
    }
} finally { $source.Dispose() }

$art=[ForestRaster]::Canvas(960,393)
$g=[ForestRaster]::Painter($art)
$font=[Drawing.Font]::new('Segoe UI',11)
try {
    $g.Clear([Drawing.Color]::FromArgb(34,54,45))
    foreach($column in 0..3) {
        $direction=@('n','e','s','w')[$column]
        $g.DrawString(@('Север','Восток','Юг','Запад')[$column],$font,[Drawing.Brushes]::White,(175+$column*196),12)
    }
    $row=0
    foreach($kind in $actors.Keys) {
        $meta=$library[$kind]
        $atlas=Open-Image "$atlasDir/$($meta.image)"
        try {
            $g.DrawString($actors[$kind].title,$font,[Drawing.Brushes]::White,14,(84+$row*113))
            foreach($column in 0..3) {
                $direction=@('n','e','s','w')[$column]
                $idle=$meta.clips["idle_$direction"].frames[0]
                $walk=$meta.clips["walk_$direction"].frames
                $x=178+$column*196
                $y=124+$row*113
                Draw-PreviewFrame $g $atlas $meta $idle $x $y 1.02
                Draw-PreviewFrame $g $atlas $meta $walk[1] ($x+65) $y .71
                Draw-PreviewFrame $g $atlas $meta $walk[4] ($x+121) $y .71
            }
        } finally { $atlas.Dispose() }
        $row++
    }
    [ForestRaster]::Save($art,(Resolve-Project 'assets/previews/forest_woodland_locomotion_contact_v01.png'))
} finally { $font.Dispose(); $g.Dispose(); $art.Dispose() }
