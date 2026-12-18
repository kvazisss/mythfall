param([Parameter(Mandatory)][ValidateSet('archer', 'mage', 'druid')][string]$Hero)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName WindowsBase, PresentationCore

$root = Split-Path -Parent $PSScriptRoot
$assetId = "hero_$Hero"
$atlasId = "${assetId}_v01"
$sourceFile = Join-Path $root "assets/source/heroes/$Hero/${assetId}_keyposes_v01.png"
$source = [Windows.Media.Imaging.BitmapFrame]::Create([uri]$sourceFile)
$source = [Windows.Media.Imaging.FormatConvertedBitmap]::new($source, [Windows.Media.PixelFormats]::Bgra32, $null, 0)
$cell = 128
$padding = 2
$stride = $cell + 2 * $padding
$pivot = @{ x = 64; y = 108 }
$directions = @('N', 'E', 'S', 'W')
$poseRows = @{ S = 0; E = 1; N = 2; W = 1 }
$columns = 11
$frames = [Collections.Generic.List[object]]::new()
$clips = [ordered]@{}
$drawing = [Windows.Media.DrawingVisual]::new()
[Windows.Media.RenderOptions]::SetBitmapScalingMode($drawing, 'HighQuality')
$ctx = $drawing.RenderOpen()

function Pose-Crop($row, $column) {
    $x1 = [int][Math]::Floor($column * $source.PixelWidth / 7)
    $x2 = [int][Math]::Floor(($column + 1) * $source.PixelWidth / 7)
    $y1 = [int][Math]::Floor($row * $source.PixelHeight / 3)
    $y2 = [int][Math]::Floor(($row + 1) * $source.PixelHeight / 3)
    $w = $x2 - $x1
    $h = $y2 - $y1
    $pixels = [byte[]]::new($w * $h * 4)
    $source.CopyPixels([Windows.Int32Rect]::new($x1, $y1, $w, $h), $pixels, $w * 4, 0)
    $left = $w; $top = $h; $right = -1; $bottom = -1; $count = 0
    $rowInk = [int[]]::new($h)
    $columnInk = [int[]]::new($w)
    for ($y = 0; $y -lt $h; $y++) {
        for ($x = 0; $x -lt $w; $x++) {
            if ($pixels[($y * $w + $x) * 4 + 3] -lt 48) { continue }
            $left = [Math]::Min($left, $x); $right = [Math]::Max($right, $x)
            $top = [Math]::Min($top, $y); $bottom = [Math]::Max($bottom, $y)
            $rowInk[$y]++
            $columnInk[$x]++
            $count++
        }
    }
    if ($count -lt 120 -or $count -gt $w * $h * .85) { throw "Unusable transparency in pose row $row column $column." }
    if ($Hero -ne 'archer') {
        # Ignore isolated alpha specks around the artwork when finding the foot baseline.
        while ($left -lt $right -and $columnInk[$left] -lt 4) { $left++ }
        while ($right -gt $left -and $columnInk[$right] -lt 4) { $right-- }
        while ($top -lt $bottom -and $rowInk[$top] -lt 4) { $top++ }
        while ($bottom -gt $top -and $rowInk[$bottom] -lt 4) { $bottom-- }
    }
    $bounds = [Windows.Int32Rect]::new($x1 + $left, $y1 + $top, $right - $left + 1, $bottom - $top + 1)
    [Windows.Media.Imaging.CroppedBitmap]::new($source, $bounds)
}

$poses = @{}
for ($row = 0; $row -lt 3; $row++) {
    $poses[$row] = @(for ($column = 0; $column -lt 7; $column++) { Pose-Crop $row $column })
}
$releaseStep = if ($Hero -eq 'archer') { 3 } else { 2 }
$attackEvents = @{}
$attackEvents[$releaseStep] = 'release'
$plan = @(
    @{ name = 'idle'; fps = 4; loop = $true; poses = @(0, 0); height = @(1, .975); events = @{} },
    @{ name = 'walk'; fps = 8; loop = $true; poses = @(1, 2, 3, 2); height = @(1, 1, 1, .975); events = @{ 0 = 'footstep'; 2 = 'footstep' } },
    @{ name = 'attack'; fps = 12; loop = $false; poses = @(0, 4, 5, 6, 0); height = @(1, 1, 1, 1, 1); events = $attackEvents }
)

foreach ($direction in $directions) {
    $row = $poseRows[$direction]
    foreach ($clip in $plan) {
        $indices = [Collections.Generic.List[int]]::new()
        $events = [Collections.Generic.List[object]]::new()
        for ($step = 0; $step -lt $clip.poses.Count; $step++) {
            $index = $frames.Count
            $x = ($index % $columns) * $stride + $padding
            $y = [int][Math]::Floor($index / $columns) * $stride + $padding
            $pose = $poses[$row][$clip.poses[$step]]
            $h = 82 * $clip.height[$step]
            $w = $h * $pose.PixelWidth / $pose.PixelHeight
            if ($w -gt 116) {
                $h *= 116 / $w
                $w = 116
            }
            $anchorX = $x + $pivot.x
            $footY = $y + $pivot.y
            $ctx.PushClip([Windows.Media.RectangleGeometry]::new([Windows.Rect]::new($x, $y, $cell, $cell)))
            if ($direction -eq 'W') {
                $ctx.PushTransform([Windows.Media.ScaleTransform]::new(-1, 1, $anchorX, $footY))
            }
            $ctx.DrawImage($pose, [Windows.Rect]::new($anchorX - $w / 2, $footY - $h, $w, $h))
            if ($direction -eq 'W') { $ctx.Pop() }
            $ctx.Pop()
            $frames.Add([ordered]@{ index = $index; x = $x; y = $y; width = $cell; height = $cell })
            $indices.Add($index)
            if ($clip.events.ContainsKey($step)) {
                $events.Add([ordered]@{ offset = $step; frame = $index; event = $clip.events[$step] })
            }
        }
        $key = $clip.name + '_' + $direction.ToLowerInvariant()
        $clips[$key] = [ordered]@{
            name = $clip.name; direction = $direction; fps = $clip.fps; loop = $clip.loop
            frames = $indices.ToArray(); events = $events.ToArray()
        }
    }
}
$ctx.Close()

$width = $columns * $stride
$height = $directions.Count * $stride
$bitmap = [Windows.Media.Imaging.RenderTargetBitmap]::new($width, $height, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
$bitmap.Render($drawing)
$encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
$encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
$export = Join-Path $root "public/assets/atlases/$atlasId.png"
$stream = [IO.File]::Create($export)
try { $encoder.Save($stream) } finally { $stream.Dispose() }

$processed = Join-Path $root "assets/processed/heroes/$Hero"
[void][IO.Directory]::CreateDirectory($processed)
# The processed grid omits export gutters so the standard asset validator can read it.
$flat = [Windows.Media.DrawingVisual]::new()
$flatCtx = $flat.RenderOpen()
foreach ($frame in $frames) {
    $sprite = [Windows.Media.Imaging.CroppedBitmap]::new($bitmap,
        [Windows.Int32Rect]::new($frame.x, $frame.y, $cell, $cell))
    $px = ($frame.index % $columns) * $cell
    $py = [Math]::Floor($frame.index / $columns) * $cell
    $flatCtx.DrawImage($sprite, [Windows.Rect]::new($px, $py, $cell, $cell))
}
$flatCtx.Close()
$flatBitmap = [Windows.Media.Imaging.RenderTargetBitmap]::new($columns * $cell, $directions.Count * $cell, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
$flatBitmap.Render($flat)
$flatEncoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
$flatEncoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($flatBitmap))
$stream = [IO.File]::Create((Join-Path $processed "$atlasId.png"))
try { $flatEncoder.Save($stream) } finally { $stream.Dispose() }

$atlas = [ordered]@{
    schemaVersion = 1; id = $atlasId; assetId = $assetId; image = "$atlasId.png"
    frameWidth = $cell; frameHeight = $cell; columns = $columns; rows = $directions.Count
    padding = $padding; stride = $stride; imageWidth = $width; imageHeight = $height
    frameCount = $frames.Count; pivot = $pivot; directions = $directions
    directionSource = @{ N = 'original'; E = 'original'; S = 'original'; W = 'mirror:E' }
    clips = $clips; frames = $frames.ToArray()
}
$json = $atlas | ConvertTo-Json -Depth 10
[IO.File]::WriteAllText([IO.Path]::ChangeExtension($export, '.json'), $json + [Environment]::NewLine)
$previewDir = Join-Path $root 'assets/previews'
[IO.File]::WriteAllText((Join-Path $previewDir "${Hero}_preview_data_v01.js"),
    "globalThis.${Hero}Atlas = " + ($atlas | ConvertTo-Json -Depth 10 -Compress) + ';')
if ($Hero -ne 'archer') {
    $template = [IO.File]::ReadAllText((Join-Path $previewDir 'archer_preview_v01.html'))
    $title = @{ mage = 'Маг'; druid = 'Друид' }[$Hero]
    $preview = $template.Replace('Лучник', $title).Replace('archer', $Hero)
    if ($Hero -eq 'druid') {
        $preview = $preview.Replace('<script src="druid_preview_data_v01.js"></script>',
            '<script src="druid_preview_data_v01.js"></script><script src="druid_projectile_data_v01.js"></script><script src="druid_projectile_preview_v01.js"></script>')
        $preview = $preview.Replace('      ctx.drawImage(image,', '      globalThis.drawDruidProjectile(ctx, clip, time, "back");' + [Environment]::NewLine + '      ctx.drawImage(image,')
        $preview = $preview.Replace('0, 0, frame.width, frame.height);',
            '0, 0, frame.width, frame.height);' + [Environment]::NewLine + '      globalThis.drawDruidProjectile(ctx, clip, time, "front");')
    }
    [IO.File]::WriteAllText((Join-Path $previewDir "${Hero}_preview_v01.html"), $preview)
}
Write-Output "$($frames.Count) frames, $($clips.Count) clips, ${width}x${height}"
