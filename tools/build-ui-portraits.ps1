$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName WindowsBase, PresentationCore

$root = Split-Path -Parent $PSScriptRoot
$sourcePath = Join-Path $root 'assets/source/shared/ui/ui_portraits_contact_v01.png'
$source = [Windows.Media.Imaging.BitmapFrame]::Create([uri]$sourcePath)
$public = Join-Path $root 'public/assets/portraits'
$processed = Join-Path $root 'assets/processed/shared/ui/portraits_v01'
foreach ($directory in @($public, $processed)) { [void][IO.Directory]::CreateDirectory($directory) }

$groups = [ordered]@{
    ui_hero_portraits_v01 = @('hero_knight_portrait', 'hero_archer_portrait', 'hero_mage_portrait', 'hero_druid_portrait')
    ui_god_portraits_v01 = @('god_ignis_portrait', 'god_nerea_portrait', 'god_terra_portrait', 'god_zephyr_portrait')
}

function Save-Png($bitmap, $file) {
    $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
    $stream = [IO.File]::Create($file)
    try { $encoder.Save($stream) } finally { $stream.Dispose() }
}
function Render($visual, $width, $height) {
    $bitmap = [Windows.Media.Imaging.RenderTargetBitmap]::new($width, $height, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
    $bitmap.Render($visual)
    $bitmap
}

$cell = 256
# The generated contact sheet's actual row break is at pixel 436 of 887.
$rowEdges = @(0, [int][Math]::Round($source.PixelHeight * 436 / 887), $source.PixelHeight)
$row = 0
foreach ($name in $groups.Keys) {
    $ids = $groups[$name]
    $drawing = [Windows.Media.DrawingVisual]::new()
    [Windows.Media.RenderOptions]::SetBitmapScalingMode($drawing, [Windows.Media.BitmapScalingMode]::HighQuality)
    $ctx = $drawing.RenderOpen()
    $frames = [ordered]@{}
    for ($column = 0; $column -lt $ids.Count; $column++) {
        # Crop each tile inside its own grid cell, keeping slightly more room above the face.
        $left = [int][Math]::Floor($column * $source.PixelWidth / 4) + 2
        $right = [int][Math]::Floor(($column + 1) * $source.PixelWidth / 4) - 2
        $top = $rowEdges[$row] + 2
        $bottom = $rowEdges[$row + 1] - 2
        $width = $right - $left
        $height = $bottom - $top
        $size = [Math]::Min($width, $height)
        $cropX = $left + [int][Math]::Floor(($width - $size) / 2)
        $cropY = $top + [int][Math]::Floor(($height - $size) * .32)
        $portrait = [Windows.Media.Imaging.CroppedBitmap]::new($source, [Windows.Int32Rect]::new($cropX, $cropY, $size, $size))
        $x = $column * $cell
        $ctx.DrawImage($portrait, [Windows.Rect]::new($x, 0, $cell, $cell))
        $frames.Add($ids[$column], [ordered]@{ x = $x; y = 0; width = $cell; height = $cell })
    }
    $ctx.Close()
    $atlas = Render $drawing ($ids.Count * $cell) $cell
    Save-Png $atlas (Join-Path $public "$name.png")
    foreach ($id in $ids) {
        $slice = [Windows.Media.Imaging.CroppedBitmap]::new($atlas, [Windows.Int32Rect]::new($frames[$id].x, 0, $cell, $cell))
        Save-Png $slice (Join-Path $processed "$id.png")
    }
    $metadata = [ordered]@{ image = "$name.png"; width = $ids.Count * $cell; height = $cell; cell = $cell; frames = $frames }
    [IO.File]::WriteAllText((Join-Path $public "$name.json"), ($metadata | ConvertTo-Json -Depth 6) + [Environment]::NewLine)
    Write-Output "$($ids.Count) portraits in $name"
    $row++
}
