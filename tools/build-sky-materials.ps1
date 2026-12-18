$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName WindowsBase, PresentationCore
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$source = Join-Path $root 'assets/source/biomes/sky/sky_materials_source_v01.png'
$bitmap = [Windows.Media.Imaging.BitmapFrame]::Create([uri]$source)
$public = Join-Path $root 'public/assets/tiles'
$processed = Join-Path $root 'assets/processed/biomes/sky'
[void][IO.Directory]::CreateDirectory($processed)
$material = @('meadow', 'worn', 'paving', 'cliff')
$palettes = [ordered]@{
    south = @('#22677F36', '#2C8B7249', '#1B7E6443', '#206C718B')
    west  = @('#20538368', '#33408E76', '#215C8C89', '#2A587E9A')
    north = @('#1C789985', '#245E8891', '#28A3B4B5', '#366B83B6')
    east  = @('#15BCAD58', '#15D3AE65', '#16C59466', '#209B8191')
}
$cell = 256
foreach ($island in $palettes.Keys) {
    $visual = [Windows.Media.DrawingVisual]::new()
    $draw = $visual.RenderOpen()
    $frames = [ordered]@{}
    for ($i = 0; $i -lt $material.Count; $i++) {
        $col = $i % 2
        $row = [int][Math]::Floor($i / 2)
        $halfWidth = [int]($bitmap.PixelWidth / 2)
        $halfHeight = [int]($bitmap.PixelHeight / 2)
        $crop = [Windows.Int32Rect]::new($col * $halfWidth + 8, $row * $halfHeight + 8, $halfWidth - 16, $halfHeight - 16)
        $swatch = [Windows.Media.Imaging.CroppedBitmap]::new($bitmap, $crop)
        $target = [Windows.Rect]::new($col * $cell, $row * $cell, $cell, $cell)
        $draw.DrawImage($swatch, $target)
        $color = [Windows.Media.ColorConverter]::ConvertFromString($palettes[$island][$i])
        $draw.DrawRectangle([Windows.Media.SolidColorBrush]::new($color), $null, $target)
        $frames[$material[$i]] = [ordered]@{ x = $col * $cell; y = $row * $cell; width = $cell; height = $cell }
    }
    $draw.Close()
    $atlas = [Windows.Media.Imaging.RenderTargetBitmap]::new(512, 512, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
    $atlas.Render($visual)
    $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($atlas))
    $name = "sky_${island}_materials_v01"
    $output = Join-Path $processed "$name.png"
    $stream = [IO.File]::Create($output)
    try { $encoder.Save($stream) } finally { $stream.Dispose() }
    Copy-Item -LiteralPath $output -Destination (Join-Path $public "$name.png")
    $metadata = [ordered]@{ image = "$name.png"; width = 512; height = 512; frames = $frames }
    [IO.File]::WriteAllText((Join-Path $public "$name.json"), ($metadata | ConvertTo-Json -Depth 5) + [Environment]::NewLine)
}
Write-Output 'Four sky texture sheets'
