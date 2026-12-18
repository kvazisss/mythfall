# Rebuild the forest asset pilot from the checked-in source sheets.
# Requires Windows PowerShell or PowerShell on Windows with System.Drawing.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Set-Location (Split-Path -Parent $PSScriptRoot)
$root = (Get-Location).Path
$working = 'assets/processed/biomes/forest'
$exports = 'public/assets/tiles'

function Open-Image($file) {
    return [Drawing.Bitmap]::new((Join-Path $root $file))
}

function New-Canvas($width, $height) {
    return [Drawing.Bitmap]::new($width, $height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
}

function New-Painter($image) {
    $painter = [Drawing.Graphics]::FromImage($image)
    $painter.InterpolationMode = 'HighQualityBicubic'
    $painter.PixelOffsetMode = 'HighQuality'
    return $painter
}

function Save-Image($image, $file) {
    $image.Save((Join-Path $root $file), [Drawing.Imaging.ImageFormat]::Png)
}

function Get-Quadrant($image, $index) {
    $halfWidth = [int][math]::Floor($image.Width / 2)
    $halfHeight = [int][math]::Floor($image.Height / 2)
    $x = ($index % 2) * $halfWidth
    $y = [int][math]::Floor($index / 2) * $halfHeight
    return [Drawing.Rectangle]::new($x, $y, $halfWidth, $halfHeight)
}

function Get-AlphaBounds($image, $region) {
    $left = $region.Right
    $top = $region.Bottom
    $right = $region.X - 1
    $bottom = $region.Y - 1
    for ($y = $region.Y; $y -lt $region.Bottom; $y++) {
        for ($x = $region.X; $x -lt $region.Right; $x++) {
            if ($image.GetPixel($x, $y).A -ge 12) {
                $left = [math]::Min($left, $x)
                $top = [math]::Min($top, $y)
                $right = [math]::Max($right, $x)
                $bottom = $y
            }
        }
    }
    if ($right -lt $left) { throw 'Empty source cell' }
    return [Drawing.Rectangle]::FromLTRB($left, $top, ($right + 1), ($bottom + 1))
}

function Draw-Sprite($painter, $source, $bounds, $originX, $originY, $scale, $footX = 0.5) {
    $width = [int][math]::Round($bounds.Width * $scale)
    $height = [int][math]::Round($bounds.Height * $scale)
    $rect = [Drawing.Rectangle]::new([int]($originX - $footX * $width), ($originY - $height), $width, $height)
    $painter.DrawImage($source, $rect, $bounds, [Drawing.GraphicsUnit]::Pixel)
}

function Get-Mix($first, $second, $weight) {
    return [Drawing.Color]::FromArgb(
        [int]($first.R + ($second.R - $first.R) * $weight),
        [int]($first.G + ($second.G - $first.G) * $weight),
        [int]($first.B + ($second.B - $first.B) * $weight)
    )
}

function Get-Texture($sourceFile, $targetFile) {
    $inputImage = Open-Image $sourceFile
    $texture = New-Canvas 128 128
    $paint = New-Painter $texture
    $paint.DrawImage($inputImage, 0, 0, 128, 128)
    $paint.Dispose()
    $inputImage.Dispose()
    # Crossfade opposing margins. The two outer pixels share the same color.
    for ($offset = 0; $offset -lt 9; $offset++) {
        $opposite = 127 - $offset
        $weight = 0.5 * (1 - $offset / 9)
        for ($i = 0; $i -lt 128; $i++) {
            $left = $texture.GetPixel($offset, $i)
            $right = $texture.GetPixel($opposite, $i)
            $texture.SetPixel($offset, $i, (Get-Mix $left $right $weight))
            $texture.SetPixel($opposite, $i, (Get-Mix $right $left $weight))
        }
        for ($i = 0; $i -lt 128; $i++) {
            $top = $texture.GetPixel($i, $offset)
            $bottom = $texture.GetPixel($i, $opposite)
            $texture.SetPixel($i, $offset, (Get-Mix $top $bottom $weight))
            $texture.SetPixel($i, $opposite, (Get-Mix $bottom $top $weight))
        }
    }
    Save-Image $texture "$working/$targetFile.png"
    Save-Image $texture "$exports/$targetFile.png"
    return $texture
}

$sourceProps = Open-Image 'assets/source/biomes/forest/forest_props_v01.png'
$propNames = @('oak', 'arch', 'cottage', 'crystal_cyan')
foreach ($i in 0..3) {
    $size = if ($i -eq 3) { 128 } else { 256 }
    $sprite = New-Canvas $size $size
    $painter = New-Painter $sprite
    $bounds = Get-AlphaBounds $sourceProps (Get-Quadrant $sourceProps $i)
    $scale = [math]::Min(0.82 * $size / $bounds.Width, 0.78 * $size / $bounds.Height)
    Draw-Sprite $painter $sourceProps $bounds ($size / 2) ([int]($size * 0.86)) $scale
    $painter.Dispose()
    Save-Image $sprite "$working/forest_prop_$($propNames[$i]).png"
    $sprite.Dispose()
}
$sourceProps.Dispose()

$knightSource = Open-Image 'assets/source/heroes/knight/hero_knight_calibration_v01.png'
$knight = New-Canvas 128 128
$painter = New-Painter $knight
$bounds = Get-AlphaBounds $knightSource ([Drawing.Rectangle]::new(0, 0, $knightSource.Width, $knightSource.Height))
Draw-Sprite $painter $knightSource $bounds 64 108 ([math]::Min(94 / $bounds.Width, 94 / $bounds.Height)) 0.49
$painter.Dispose()
Save-Image $knight 'assets/processed/heroes/knight/hero_knight_calibration.png'
$atlas = New-Canvas 768 384
$atlasPainter = [Drawing.Graphics]::FromImage($atlas)
for ($i = 0; $i -lt $propNames.Length; $i++) {
    $id = $propNames[$i]
    $prop = Open-Image "$working/forest_prop_$id.png"
    if ($i -lt 3) {
        $atlasPainter.DrawImageUnscaled($prop, ($i * 256), 0)
    } else {
        $atlasPainter.DrawImageUnscaled($prop, 0, 256)
    }
    $prop.Dispose()
}
$atlasPainter.DrawImageUnscaled($knight, 128, 256)
$atlasPainter.Dispose()
Save-Image $atlas 'public/assets/atlases/forest_pilot.png'
$atlas.Dispose()
$knightSource.Dispose()

$slimeSource = Open-Image 'assets/source/enemies/forest/forest_slime_idle_v01.png'
$slime = New-Canvas 512 128
$painter = New-Painter $slime
$boxes = @((0..3) | ForEach-Object { Get-AlphaBounds $slimeSource (Get-Quadrant $slimeSource $_) })
$maxWidth = ($boxes | Measure-Object Width -Maximum).Maximum
$maxHeight = ($boxes | Measure-Object Height -Maximum).Maximum
$slimeScale = [math]::Min(95 / $maxWidth, 88 / $maxHeight)
foreach ($i in 0..3) {
    Draw-Sprite $painter $slimeSource $boxes[$i] (64 + $i * 128) 108 $slimeScale
}
$painter.Dispose()
Save-Image $slime 'assets/processed/enemies/forest/forest_slime_idle.png'
Save-Image $slime 'public/assets/atlases/forest_slime_idle.png'
$slimeSource.Dispose()

$grass = Get-Texture 'assets/source/biomes/forest/forest_ground_v01.png' 'forest_tile_forest_floor'
$earth = Get-Texture 'assets/source/biomes/forest/forest_path_v01.png' 'forest_tile_path'
$tiles = New-Canvas 512 512
# Corner bits clockwise from NW: 1, 2, 4, 8. Set bits select earth.
for ($mask = 0; $mask -lt 16; $mask++) {
    $left = ($mask % 4) * 128
    $top = [int][math]::Floor($mask / 4) * 128
    $nw = [int](0 -ne ($mask -band 1))
    $ne = [int](0 -ne ($mask -band 2))
    $se = [int](0 -ne ($mask -band 4))
    $sw = [int](0 -ne ($mask -band 8))
    for ($y = 0; $y -lt 128; $y++) {
        $v = $y / 127
        $west = $nw + ($sw - $nw) * $v
        $east = $ne + ($se - $ne) * $v
        for ($x = 0; $x -lt 128; $x++) {
            $u = $x / 127
            $field = $west + ($east - $west) * $u
            $noise = 0.045 * [math]::Sin([math]::PI * $u) * [math]::Sin([math]::PI * $v) * [math]::Sin(11 * $u + 9 * $v)
            $t = [math]::Max(0, [math]::Min(1, ($field + $noise - 0.46) / 0.08))
            $color = Get-Mix ($grass.GetPixel($x, $y)) ($earth.GetPixel($x, $y)) ($t * $t * (3 - 2 * $t))
            $tiles.SetPixel(($left + $x), ($top + $y), $color)
        }
    }
}
Save-Image $tiles "$working/forest_ground_transitions.png"
Save-Image $tiles "$exports/forest_ground_transitions.png"

$preview = New-Canvas 1024 640
$painter = New-Painter $preview
$vertices = @('000000000','001101100','111111111','000110010','010000011','010000010')
for ($y = 0; $y -lt 5; $y++) {
    for ($x = 0; $x -lt 8; $x++) {
        $mask = [int]($vertices[$y][$x] -eq '1') + 2 * [int]($vertices[$y][$x + 1] -eq '1') +
            4 * [int]($vertices[$y + 1][$x + 1] -eq '1') + 8 * [int]($vertices[$y + 1][$x] -eq '1')
        $screen = [Drawing.Rectangle]::new(($x * 128), ($y * 128), 128, 128)
        $cell = [Drawing.Rectangle]::new((($mask % 4) * 128), ([int][math]::Floor($mask / 4) * 128), 128, 128)
        $tile = $tiles.Clone($cell, $tiles.PixelFormat)
        $painter.DrawImageUnscaled($tile, $screen.X, $screen.Y)
        $tile.Dispose()
    }
}
$placements = @(
    @('oak',14,-65,208), @('oak',123,-77,230), @('oak',276,-86,208), @('oak',515,-95,220),
    @('arch',638,-12,132), @('oak',823,-100,236), @('oak',949,-42,178),
    @('crystal_cyan',190,109,66), @('cottage',486,43,142), @('crystal_cyan',670,133,66),
    @('oak',-98,366,218), @('oak',58,434,213), @('oak',384,423,200),
    @('oak',520,446,215), @('oak',644,467,220), @('crystal_cyan',332,480,88)
)
foreach ($placement in $placements) {
    $prop = Open-Image "$working/forest_prop_$($placement[0]).png"
    $painter.DrawImage($prop, [int]$placement[1], [int]$placement[2], [int]$placement[3], [int]$placement[3])
    $prop.Dispose()
}
foreach ($pose in @(@(305,249,37), @(470,270,49), @(706,276,66))) {
    $painter.DrawImage($knight, [int]$pose[0], [int]$pose[1], [int]$pose[2], [int]$pose[2])
}
foreach ($pose in @(@(252,268,34), @(413,243,38), @(543,277,42), @(628,269,41), @(783,300,49), @(838,258,37))) {
    $painter.DrawImage($slime, [Drawing.Rectangle]::new($pose[0], $pose[1], $pose[2], $pose[2]),
        [Drawing.Rectangle]::new(0, 0, 128, 128), [Drawing.GraphicsUnit]::Pixel)
}
$painter.Dispose()
Save-Image $preview 'assets/previews/forest_scale_study.png'
foreach ($bitmap in @($preview, $tiles, $earth, $grass, $knight, $slime)) { $bitmap.Dispose() }


