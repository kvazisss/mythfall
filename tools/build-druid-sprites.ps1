$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'build-hero-keypose-sprites.ps1') -Hero druid

# Adapt the four projectile frames from MYTHFALL's existing Kenney-derived atlas.
Add-Type -AssemblyName WindowsBase, PresentationCore
$root = Split-Path -Parent $PSScriptRoot
$folder = Join-Path $root 'public/assets/atlases'
$baseName = 'forest_mushroom_shot_kenney_v02'
$base = Get-Content (Join-Path $folder "$baseName.json") -Raw | ConvertFrom-Json
$source = [Windows.Media.Imaging.BitmapFrame]::Create([uri](Join-Path $folder $base.image))
$size = $base.frameWidth
$ids = $base.clips.projectile.frames
$width = $size * $ids.Count
$out = [Windows.Media.Imaging.WriteableBitmap]::new($width, $size, 96, 96, [Windows.Media.PixelFormats]::Bgra32, $null)
$rgba = [Windows.Media.Imaging.FormatConvertedBitmap]::new($source, [Windows.Media.PixelFormats]::Bgra32, $null, 0)
$frames = @()
for ($i = 0; $i -lt $ids.Count; $i++) {
    $frame = $base.frames[$ids[$i]]
    $pixels = [byte[]]::new($size * $size * 4)
    $rgba.CopyPixels([Windows.Int32Rect]::new($frame.x, $frame.y, $size, $size), $pixels, $size * 4, 0)
    for ($p = 0; $p -lt $pixels.Length; $p += 4) {
        if ($pixels[$p + 3] -eq 0) { continue }
        $blue = $pixels[$p]
        $green = $pixels[$p + 1]
        $pixels[$p] = [byte]($green * .86)
        $pixels[$p + 1] = $blue
        $pixels[$p + 2] = [byte](.82 * $green + .18 * $blue)
    }
    $rect = [Windows.Int32Rect]::new($i * $size, 0, $size, $size)
    $out.WritePixels($rect, $pixels, $size * 4, 0)
    $frames += [ordered]@{ index = $i; x = $rect.X; y = 0; width = $size; height = $size }
}
$encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
$encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($out))
$name = 'hero_druid_weapon_vfx_v01'
$file = Join-Path $folder "$name.png"
$stream = [IO.File]::Create($file)
try { $encoder.Save($stream) } finally { $stream.Dispose() }
$processed = Join-Path $root 'assets/processed/vfx/druid'
[void][IO.Directory]::CreateDirectory($processed)
[IO.File]::Copy($file, (Join-Path $processed "$name.png"), $true)
$clip = [ordered]@{ name = 'projectile'; direction = 'omni'; fps = $base.clips.projectile.fps; loop = $true; frames = @(0, 1, 2, 3); events = @() }
$atlas = [ordered]@{
    schemaVersion = 1; id = $name; assetId = 'hero_druid_weapon_vfx'; image = "$name.png"
    frameWidth = $size; frameHeight = $size; columns = $frames.Count; rows = 1
    padding = 0; stride = $size; imageWidth = $width; imageHeight = $size
    frameCount = $frames.Count; pivot = $base.pivot; clips = @{ projectile = $clip }; frames = $frames
    derivedFrom = "public/assets/atlases/$baseName.png"
}
[IO.File]::WriteAllText((Join-Path $folder "$name.json"), ($atlas | ConvertTo-Json -Depth 10) + [Environment]::NewLine)
[IO.File]::WriteAllText((Join-Path $root 'assets/previews/druid_projectile_data_v01.js'),
    'globalThis.druidProjectileAtlas = ' + ($atlas | ConvertTo-Json -Depth 10 -Compress) + ';')
Write-Output "$($frames.Count) projectile frames"
