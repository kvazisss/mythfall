function Draw-Particle($graphics,$texture,$x,$y,$width,$height,$opacity,$tint) {
    $attributes=[Drawing.Imaging.ImageAttributes]::new()
    try {
        if($null -eq $tint) {
            # The explosion PNGs already carry straight alpha.
            $matrix=[Drawing.Imaging.ColorMatrix]::new()
            $matrix.Matrix33=$opacity
        } else {
            # Kenney's grayscale particle textures store the mask on black.
            $matrix=[Drawing.Imaging.ColorMatrix]::new([single[][]]@(
                @(0,0,0,$opacity,0), @(0,0,0,0,0), @(0,0,0,0,0),
                @(0,0,0,0,0), @($tint[0],$tint[1],$tint[2],0,1)
            ))
        }
        $attributes.SetColorMatrix($matrix)
        $box=[Drawing.Rectangle]::new(
            [int]($x-$width/2),[int]($y-$height/2),[int]$width,[int]$height)
        $graphics.DrawImage($texture,$box,0,0,$texture.Width,$texture.Height,[Drawing.GraphicsUnit]::Pixel,$attributes)
    } finally { $attributes.Dispose() }
}

function Paint-Frames($frames,$count,$paint) {
    foreach($index in 0..($count-1)) {
        $cell=[ForestRaster]::Canvas(256,256)
        $frames.Add($cell)
        $graphics=[Drawing.Graphics]::FromImage($cell)
        try {
            $graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            & $paint $graphics $index
        } finally { $graphics.Dispose() }
    }
}

function Export-Effect($name,$assetId,$frames,$clips,$anchors,$sources,$renderDetails) {
    $relative="public/assets/atlases/$name"
    [ForestCombatRaster]::PackEffect($frames.ToArray(),6,
        (Resolve-Project "assets/processed/vfx/forest/$name.png"),
        (Resolve-Project "$relative.png"))
    $meta=Atlas-Meta $name $assetId 6 256 $frames.Count @{x=128;y=128} $clips
    $meta.render=[ordered]@{blend='normal';space='world';clipAnchors=$anchors}
    foreach($key in $renderDetails.Keys) { $meta.render[$key]=$renderDetails[$key] }
    $meta.source=[ordered]@{author='Kenney';license='CC0-1.0';packs=$sources}
    Write-Json "$relative.json" $meta
}

