# Shared import metadata and sprite-sheet assembly for forest production tools.
function Resolve-Project($relative) { Join-Path $script:Project $relative }
function Open-Image($relative) { [Drawing.Bitmap]::new((Resolve-Project $relative)) }
function Write-Json($relative,$value) {
    $value | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath (Resolve-Project $relative) -Encoding utf8
}
function Clip($name,$direction,$fps,$loop,$frames,$events=@()) {
    [ordered]@{ name=$name;direction=$direction;fps=$fps;loop=$loop;frames=@($frames);events=@($events) }
}
function Atlas-Meta($id,$assetId,$columns,$cell,$frameCount,$pivot,$clips,$padding=2) {
    $stride=$cell+2*$padding
    $rows=[int]($frameCount/$columns)
    [ordered]@{
        schemaVersion=1; id=$id; assetId=$assetId; image="$id.png"; frameWidth=$cell; frameHeight=$cell
        columns=$columns; rows=$rows; padding=$padding; stride=$stride; frameCount=$frameCount
        imageWidth=$columns*$stride; imageHeight=$rows*$stride; pivot=$pivot; clips=$clips
        frames=@(0..($frameCount-1) | ForEach-Object {
            [ordered]@{ index=$_;x=($_ % $columns)*$stride+$padding;y=[int][Math]::Floor($_/$columns)*$stride+$padding;width=$cell;height=$cell }
        })
    }
}
function Get-Poses($image,$columns,$rows,$feet,$overrides=@{}) {
    for($i=0;$i -lt $columns*$rows;$i++) {
        if($overrides.ContainsKey($i)) {
            $r=$overrides[$i]
            [ForestRaster]::GetPoseRegion($image,$r[0],$r[1],$r[2],$r[3],$feet)
        } else { [ForestRaster]::GetPose($image,$i,$columns,$rows,$feet) }
    }
}
function Draw-PreviewFrame($g,$bitmap,$meta,$index,$x,$y,$scale) {
    $frame=$meta.frames[$index]
    $crop=[Drawing.Rectangle]::new($frame.x,$frame.y,$frame.width,$frame.height)
    $box=[Drawing.Rectangle]::new(
        [int]($x-$meta.pivot.x*$scale),[int]($y-$meta.pivot.y*$scale),
        [int]($frame.width*$scale),[int]($frame.height*$scale))
    $g.DrawImage($bitmap,$box,$crop,[Drawing.GraphicsUnit]::Pixel)
}

function Build-ForestLocomotion($kind,$idleHeight,$maxWidth,$walkFps,$sourceStem,$layout,$pending) {
    $id="forest_enemy_${kind}_locomotion_v01"
    $source=Open-Image "assets/source/enemies/forest/$sourceStem.png"
    $frames=[Collections.Generic.List[Drawing.Bitmap]]::new()
    $poses=@()
    try {
        $poses=@(Get-Poses $source 3 3 $true $layout)
        $rows=[ordered]@{N=2;E=1;S=0;W=1}
        $clips=[ordered]@{}
        # Contact height and alternating limbs use separate, individually drawn key poses.
        $idleSpecs=@(
            ,@(0,1.00,1.000,0)
            ,@(0,1.00,1.014,0)
            ,@(0,1.00,1.023,0)
            ,@(0,1.00,1.009,0)
        )
        $walkSpecs=@(
            ,@(1,1.00,1.000,0)
            ,@(1,1.00,1.019,-1)
            ,@(0,.99,1.018,-2)
            ,@(2,1.00,1.000,0)
            ,@(2,1.00,1.019,-1)
            ,@(0,.99,1.011,-1)
        )
        $gait=@(
            @{name='idle'; fps=6; specs=$idleSpecs},
            @{name='walk'; fps=$walkFps; specs=$walkSpecs}
        )
        foreach($direction in $rows.Keys) {
            $row=$rows[$direction]*3
            $mirror=$direction -eq 'W'
            $scale=$idleHeight / $poses[$row].Image.Height
            foreach($poseIndex in 0..2) {
                $art=$poses[$row+$poseIndex].Image
                $scale=[math]::Min($scale,[math]::Min($maxWidth/$art.Width,96.0/$art.Height))
            }
            foreach($g in $gait) {
                $begin=$frames.Count
                foreach($spec in $g.specs) {
                    $pose=$poses[$row+$spec[0]]
                    $frames.Add([ForestRaster]::SpriteFrame($pose,$scale,$spec[1],$spec[2],0,$spec[3],1,0,$mirror))
                }
                $events=@()
                if($g.name -eq 'walk') {
                    $events=@(
                        @{offset=0;frame=$begin;event='footstep'}
                        @{offset=3;frame=$begin+3;event='footstep'}
                    )
                }
                $clips["$($g.name)_$($direction.ToLowerInvariant())"]=Clip $g.name $direction $g.fps $true ($begin..($frames.Count-1)) $events
            }
        }
        $dense=Resolve-Project "assets/processed/enemies/forest/$id.png"
        $export=Resolve-Project "public/assets/atlases/$id.png"
        [ForestRaster]::Pack($frames.ToArray(),10,$dense,$export,$false)
        $original=[Drawing.Bitmap]::new($dense)
        $atlas=[Drawing.Bitmap]::new($export)
        try { [ForestRaster]::VerifySprites($original,$atlas,$frames.Count,10) }
        finally { $atlas.Dispose(); $original.Dispose() }
        $meta=Atlas-Meta $id "forest_enemy_$kind" 10 128 $frames.Count @{x=64;y=108} $clips
        $meta.directions=@('N','E','S','W')
        $meta.directionSource=@{N='original'; E='original'; S='original'; W='mirror_e'}
        $meta.productionScope=[ordered]@{
            stage='locomotion'; included=@('idle','walk')
            pending=$pending
        }
        Write-Json "public/assets/atlases/$id.json" $meta
        $meta
    } finally {
        foreach($image in $frames) { $image.Dispose() }
        foreach($pose in $poses) { $pose.Dispose() }
        $source.Dispose()
    }
}


