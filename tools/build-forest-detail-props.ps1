$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName WindowsBase, PresentationCore
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$source = Join-Path $root 'assets/source/biomes/forest/forest_detail_props_source_v01.png'
$bitmap = [Windows.Media.Imaging.BitmapFrame]::Create([uri]$source)
$pixels = [Windows.Media.Imaging.FormatConvertedBitmap]::new($bitmap, [Windows.Media.PixelFormats]::Bgra32, $null, 0)
$names = @(
    'deepCanopy','sunlitCanopy','purpleTree','pines',
    'flowerBush','fern','mushrooms','wildflowers',
    'mossRocks','pillars','fallenLog','crystal',
    'waterfall','lilyPads','lantern','fence'
)
$cell = 256
$pivot = [ordered]@{ x = 128; y = 234 }
$frames = [ordered]@{}
$visual = [Windows.Media.DrawingVisual]::new()
$draw = $visual.RenderOpen()
for ($i = 0; $i -lt $names.Count; $i++) {
    $col = $i % 4
    $row = [int][Math]::Floor($i / 4)
    $sx = [int][Math]::Floor($col * $pixels.PixelWidth / 4)
    $sy = [int][Math]::Floor($row * $pixels.PixelHeight / 4)
    $width = [int][Math]::Floor(($col + 1) * $pixels.PixelWidth / 4) - $sx
    $height = [int][Math]::Floor(($row + 1) * $pixels.PixelHeight / 4) - $sy
    $rect = [Windows.Int32Rect]::new($sx, $sy, $width, $height)
    $bytes = [byte[]]::new($width * $height * 4)
    $pixels.CopyPixels($rect, $bytes, $width * 4, 0)
    $columns = [int[]]::new($width)
    $rows = [int[]]::new($height)
    for ($y = 0; $y -lt $height; $y++) {
        for ($x = 0; $x -lt $width; $x++) {
            if ($bytes[($y * $width + $x) * 4 + 3] -ge 35) { $columns[$x]++; $rows[$y]++ }
        }
    }
    $left = [Array]::FindIndex($columns, [Predicate[int]]{ param($n) $n -ge 6 })
    $right = [Array]::FindLastIndex($columns, [Predicate[int]]{ param($n) $n -ge 6 })
    $top = [Array]::FindIndex($rows, [Predicate[int]]{ param($n) $n -ge 6 })
    $bottom = [Array]::FindLastIndex($rows, [Predicate[int]]{ param($n) $n -ge 6 })
    if ($left -lt 0 -or $top -lt 0) { throw "Empty cell $($names[$i])" }
    $left = [Math]::Max(0, $left - 3)
    $top = [Math]::Max(0, $top - 3)
    $right = [Math]::Min($width - 1, $right + 3)
    $bottom = [Math]::Min($height - 1, $bottom + 3)
    $w = $right - $left + 1
    $h = $bottom - $top + 1
    $sprite = [Windows.Media.Imaging.CroppedBitmap]::new($bitmap, [Windows.Int32Rect]::new($sx + $left, $sy + $top, $w, $h))
    $fit = [Math]::Min(232 / $w, 218 / $h)
    $targetX = $col * $cell + $pivot.x - $w * $fit / 2
    $targetY = $row * $cell + $pivot.y - $h * $fit
    $draw.DrawImage($sprite, [Windows.Rect]::new($targetX, $targetY, $w * $fit, $h * $fit))
    $frames[$names[$i]] = [ordered]@{ x = $col * $cell; y = $row * $cell; width = $cell; height = $cell }
}
$draw.Close()
$atlas = [Windows.Media.Imaging.RenderTargetBitmap]::new(1024, 1024, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
$atlas.Render($visual)
$png = [Windows.Media.Imaging.PngBitmapEncoder]::new()
$png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($atlas))
$name = 'forest_detail_props_v01'
$processed = Join-Path $root "assets/processed/biomes/forest/$name.png"
$stream = [IO.File]::Create($processed)
try { $png.Save($stream) } finally { $stream.Dispose() }
Copy-Item -LiteralPath $processed -Destination (Join-Path $root "public/assets/atlases/$name.png")
$sprites = Join-Path $root "assets/processed/biomes/forest/$name"
[void][IO.Directory]::CreateDirectory($sprites)
foreach ($key in $frames.Keys) {
    $frame = $frames[$key]
    $rect = [Windows.Int32Rect]::new($frame.x, $frame.y, $cell, $cell)
    $sprite = [Windows.Media.Imaging.CroppedBitmap]::new($atlas, $rect)
    $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($sprite))
    $stream = [IO.File]::Create((Join-Path $sprites "$key.png"))
    try { $encoder.Save($stream) } finally { $stream.Dispose() }
}
$metadata = [ordered]@{ image = "$name.png"; width = 1024; height = 1024; pivot = $pivot; frames = $frames }
[IO.File]::WriteAllText((Join-Path $root "public/assets/atlases/$name.json"), ($metadata | ConvertTo-Json -Depth 5) + [Environment]::NewLine)
Write-Output "$($names.Count) forest props"
