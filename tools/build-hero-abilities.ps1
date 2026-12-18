$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName WindowsBase, PresentationCore
$root = Split-Path -Parent $PSScriptRoot
$public = Join-Path $root 'public/assets/atlases'
$preview = [ordered]@{}
$directions = @('N', 'E', 'S', 'W')

function Read-Bitmap($path) {
    [Windows.Media.Imaging.BitmapFrame]::Create([uri]$path)
}
function Read-Atlas($name) {
    $sheet = Get-Content (Join-Path $public "$name.json") -Raw | ConvertFrom-Json -AsHashtable
    @{ meta = $sheet; bitmap = (Read-Bitmap (Join-Path $public $sheet.image)) }
}
function Sprite($atlas, $index) {
    $f = $atlas.meta.frames[$index]
    [Windows.Media.Imaging.CroppedBitmap]::new($atlas.bitmap, [Windows.Int32Rect]::new($f.x, $f.y, $f.width, $f.height))
}
function Brush($color) {
    [Windows.Media.SolidColorBrush]::new([Windows.Media.ColorConverter]::ConvertFromString($color))
}
function Ink($ctx, $path, $color) {
    $ctx.DrawGeometry((Brush $color), $null, [Windows.Media.Geometry]::Parse($path))
}
function Stamp($ctx, $image, $x, $y, $width, $height, $alpha = 1) {
    $ctx.PushOpacity($alpha)
    $ctx.DrawImage($image, [Windows.Rect]::new($x, $y, $width, $height))
    $ctx.Pop()
}
function Tint($ctx, $image, $rect, $color, $alpha) {
    $ctx.PushOpacity($alpha)
    $ctx.PushOpacityMask([Windows.Media.ImageBrush]::new($image))
    $ctx.DrawRectangle((Brush $color), $null, $rect)
    $ctx.Pop()
    $ctx.Pop()
}
function Start-Sheet($id, $name, $size, $columns, $pivot) {
    $visual = [Windows.Media.DrawingVisual]::new()
    [Windows.Media.RenderOptions]::SetBitmapScalingMode($visual, 'HighQuality')
    @{ id = $id; name = $name; size = $size; columns = $columns; pivot = $pivot
       drawing = $visual; ctx = $visual.RenderOpen()
       frames = [Collections.Generic.List[object]]::new(); clips = [ordered]@{} }
}
function Frame($sheet, [scriptblock]$draw) {
    $n = $sheet.frames.Count
    $s = $sheet.size
    $x = ($n % $sheet.columns) * ($s + 4)
    $y = [int][Math]::Floor($n / $sheet.columns) * ($s + 4)
    $ctx = $sheet.ctx
    $ctx.PushTransform([Windows.Media.TranslateTransform]::new($x + 2, $y + 2))
    $ctx.PushClip([Windows.Media.RectangleGeometry]::new([Windows.Rect]::new(0, 0, $s, $s)))
    & $draw $ctx
    $ctx.Pop()
    $ctx.Pop()
    $sheet.frames.Add([ordered]@{ index = $n; x = $x + 2; y = $y + 2; width = $s; height = $s })
}
function Add-Clip($sheet, $key, $action, $direction, $fps, $count, $loop, $events = @{}) {
    $first = $sheet.frames.Count - $count
    $marks = @(foreach ($at in ($events.Keys | Sort-Object)) {
        @{ offset = [int]$at; frame = $first + [int]$at; event = $events[$at] }
    })
    $sheet.clips[$key] = [ordered]@{
        name = $action; direction = $direction; fps = $fps; loop = $loop
        frames = @($first..($first + $count - 1)); events = $marks
    }
}
function Save-Bitmap($drawing, $width, $height, $path) {
    $bitmap = [Windows.Media.Imaging.RenderTargetBitmap]::new($width, $height, 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
    $bitmap.Render($drawing)
    $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
    $file = [IO.File]::Create($path)
    try { $encoder.Save($file) } finally { $file.Dispose() }
    $bitmap
}
function Export-Sheet($sheet, $processedFolder, $dirs = @()) {
    $sheet.ctx.Close()
    if ($sheet.frames.Count % $sheet.columns) { throw "Nonrectangular sheet $($sheet.name)" }
    $rows = [int]($sheet.frames.Count / $sheet.columns)
    $s = $sheet.size
    $stride = $s + 4
    $w = $sheet.columns * $stride
    $h = $rows * $stride
    $image = $sheet.name + '.png'
    $bitmap = Save-Bitmap $sheet.drawing $w $h (Join-Path $public $image)
    $flat = [Windows.Media.DrawingVisual]::new()
    $paint = $flat.RenderOpen()
    foreach ($f in $sheet.frames) {
        $slice = [Windows.Media.Imaging.CroppedBitmap]::new($bitmap, [Windows.Int32Rect]::new($f.x, $f.y, $s, $s))
        Stamp $paint $slice (($f.index % $sheet.columns) * $s) ([Math]::Floor($f.index / $sheet.columns) * $s) $s $s
    }
    $paint.Close()
    $folder = Join-Path $root $processedFolder
    [void][IO.Directory]::CreateDirectory($folder)
    $null = Save-Bitmap $flat ($sheet.columns * $s) ($rows * $s) (Join-Path $folder $image)
    $meta = [ordered]@{
        schemaVersion = 1; id = $sheet.name; assetId = $sheet.id; image = $image; frameWidth = $s; frameHeight = $s
        columns = $sheet.columns; rows = $rows; stride = $stride; padding = 2; imageWidth = $w; imageHeight = $h
        frameCount = $sheet.frames.Count; pivot = $sheet.pivot; directions = $dirs; clips = $sheet.clips; frames = $sheet.frames.ToArray()
    }
    $preview[$sheet.id] = $meta
    [IO.File]::WriteAllText((Join-Path $public ($sheet.name + '.json')), ($meta | ConvertTo-Json -Depth 10) + [Environment]::NewLine)
    Write-Output "$($sheet.name) · $($sheet.frames.Count) frames"
}

$colors = @{ archer = '#B9F39C'; mage = '#E5B6FF'; druid = '#C4FF91' }
$abilityEvent = @{ archer = 'arrow_rain'; mage = 'meteor_cast'; druid = 'summon_ent' }
$canvas128 = [Windows.Rect]::new(0, 0, 128, 128)
foreach ($hero in @('archer', 'mage', 'druid')) {
    $id = "hero_$hero"
    $base = Read-Atlas "${id}_v01"
    $sheet = Start-Sheet $id "${id}_v02" 128 12 $base.meta.pivot
    foreach ($f in $base.meta.frames) {
        $sprite = Sprite $base $f.index
        Frame $sheet { param($ctx) Stamp $ctx $sprite 0 0 128 128 }
    }
    foreach ($key in $base.meta.clips.Keys) { $sheet.clips[$key] = $base.meta.clips[$key] }
    foreach ($dir in $directions) {
        $suffix = $dir.ToLowerInvariant()
        $idle = Sprite $base $base.meta.clips["idle_$suffix"].frames[0]
        $attack = $base.meta.clips["attack_$suffix"].frames
        $lean = if ($dir -in @('W', 'N')) { 1 } else { -1 }
        for ($i = 0; $i -lt 3; $i++) {
            Frame $sheet {
                param($ctx)
                $ctx.PushTransform([Windows.Media.RotateTransform]::new($lean * @(12, 6, 2)[$i], 64, 108))
                Stamp $ctx $idle 0 0 128 128
                Tint $ctx $idle $canvas128 '#FFD0CA' (@(.7, .3, .1)[$i])
                $ctx.Pop()
            }
        }
        Add-Clip $sheet "hit_$suffix" 'hit' $dir 14 3 $false @{ 0 = 'hit' }
        for ($i = 0; $i -lt 5; $i++) {
            Frame $sheet {
                param($ctx)
                $ctx.PushTransform([Windows.Media.ScaleTransform]::new(@(1, .95, .88, .75, .68)[$i], @(1, .83, .67, .46, .35)[$i], 64, 108))
                $ctx.PushTransform([Windows.Media.RotateTransform]::new($lean * @(12, 38, 64, 83, 87)[$i], 64, 108))
                Stamp $ctx $idle 0 0 128 128 (@(1, 1, .92, .48, 0)[$i])
                if ($i -eq 0) { Tint $ctx $idle $canvas128 '#FFD0CA' .27 }
                $ctx.Pop()
                $ctx.Pop()
            }
        }
        Add-Clip $sheet "death_$suffix" 'death' $dir 10 5 $false @{ 2 = 'ground_contact'; 4 = 'fade_complete' }
        for ($i = 0; $i -lt 5; $i++) {
            $sprite = Sprite $base $attack[$i]
            Frame $sheet {
                param($ctx)
                $lift = @(0, -2, -4, -1, 0)[$i]
                $ctx.PushTransform([Windows.Media.TranslateTransform]::new(0, $lift))
                Stamp $ctx $sprite 0 0 128 128
                if ($i -in @(1, 2, 3)) {
                    Tint $ctx $sprite $canvas128 $colors[$hero] (@(0, .13, .32, .14, 0)[$i])
                }
                $ctx.Pop()
            }
        }
        $release = if ($hero -eq 'archer') { 3 } else { 2 }
        $marks = @{ 1 = 'charge' }
        $marks[$release] = $abilityEvent[$hero]
        Add-Clip $sheet "active_$suffix" 'active' $dir 10 5 $false $marks
    }
    Export-Sheet $sheet "assets/processed/heroes/$hero" $directions
}

$rocks = Read-Atlas 'forest_prop_rock_v01'
$rock = Sprite $rocks 1
$golem = Read-Atlas 'forest_golem_impact_v01'
$witch = Read-Atlas 'forest_enemy_witch_vfx_v01'
$flare = Read-Bitmap (Join-Path $root 'assets/source/vfx/forest/kenney/explosion01.png')
$spark = Read-Bitmap (Join-Path $root 'assets/source/vfx/forest/kenney/magic_05.png')
$phaseNames = @{
    archer = @('friendly_area', 'arrow_fall', 'impact', 'fade')
    mage = @('friendly_area', 'meteor_path', 'impact', 'decay')
    druid = @('summon_mark', 'summon_appear', 'ent_hit', 'expire')
}
$arrowSites = @(@(78,154), @(123,133), @(156,162), @(174,121), @(108,180), @(195,151), @(59,125))
function Zone($ctx, $color, $alpha, $r) {
    $ctx.PushOpacity($alpha)
    $pen = [Windows.Media.Pen]::new((Brush $color), 2)
    $ctx.DrawEllipse((Brush '#233529'), $pen, [Windows.Point]::new(128, 152), $r, $r * .48)
    $ctx.Pop()
}
function Arrow($ctx, $x, $y, $alpha) {
    $ctx.PushOpacity($alpha)
    $ctx.PushTransform([Windows.Media.TranslateTransform]::new($x, $y))
    Ink $ctx 'M0,0 L-8,-20 -6,-21 -11,-37 -17,-42 -16,-35 -8,-20 -11,-19Z' '#39291B'
    Ink $ctx 'M0,0 L-9,-10 -6,-9 -13,-31 -11,-32 -3,-10 -2,-14Z' '#F6E2A3'
    Ink $ctx 'M-12,-28 L-17,-34 -19,-43 -13,-38 -10,-30Z' '#A8D98A'
    $ctx.Pop()
    $ctx.Pop()
}
foreach ($hero in @('archer', 'mage', 'druid')) {
    $id = "hero_${hero}_active_vfx"
    $sheet = Start-Sheet $id "${id}_v01" 256 6 @{ x = 128; y = 152 }
    for ($phase = 0; $phase -lt 4; $phase++) {
        for ($i = 0; $i -lt 6; $i++) {
            Frame $sheet {
                param($ctx)
                $t = $i / 5
                if ($hero -eq 'archer') {
                    if ($phase -eq 0) { Zone $ctx $colors.archer (.2 + .48 * $t) (65 + 19 * $t) }
                    if ($phase -in @(1, 2, 3)) {
                        foreach ($j in 0..($arrowSites.Count - 1)) {
                            $x, $y = $arrowSites[$j]
                            $fall = if ($phase -eq 1) { [Math]::Max(0, 145 - $i * 34 + ($j % 3) * 15) } else { 0 }
                            $opacity = if ($phase -eq 3) { 1 - $t } else { 1 }
                            Arrow $ctx ($x - .32 * $fall) ($y - $fall) $opacity
                            if ($phase -eq 2) {
                                Stamp $ctx $spark ($x - 12) ($y - 11) 24 22 ((1 - $t) * .8)
                            }
                        }
                    }
                } elseif ($hero -eq 'mage') {
                    if ($phase -eq 0) { Zone $ctx $colors.mage (.22 + .48 * $t) (56 + 23 * $t) }
                    if ($phase -eq 1) {
                        $x = 208 - 80 * $t
                        $y = -49 + 186 * $t
                        Stamp $ctx $flare ($x - 36) ($y - 72) 105 109 .85
                        Stamp $ctx $rock ($x - 64) ($y - 65) 128 128
                    }
                    if ($phase -eq 2) {
                        $span = 92 + $i * 22
                        Stamp $ctx $flare (128 - $span / 2) (145 - $span * .58) $span ($span * .88) (1 - .13 * $i)
                        Stamp $ctx (Sprite $golem (6 + $i)) 0 24 256 256
                    }
                    if ($phase -eq 3) { Stamp $ctx (Sprite $golem $i) 0 24 256 256 (1 - $t) }
                } else {
                    if ($phase -eq 0) { Zone $ctx $colors.druid (.23 + .55 * $t) (38 + 28 * $t) }
                    if ($phase -in @(0, 1, 3)) {
                        $index = if ($phase -eq 0) { 6 + $i } else { 12 + $i }
                        $opacity = if ($phase -eq 3) { (1 - $t) * .4 } elseif ($phase -eq 1) { .46 } else { .34 }
                        $particle = Sprite $witch $index
                        $runeHeight = if ($phase -eq 0) { 106 } elseif ($phase -eq 1) { 170 } else { 124 }
                        $ctx.PushTransform([Windows.Media.TranslateTransform]::new(14, 152 - $runeHeight / 2))
                        Tint $ctx $particle ([Windows.Rect]::new(0, 0, 228, $runeHeight)) $colors.druid $opacity
                        $ctx.Pop()
                    }
                    if ($phase -eq 2) { Stamp $ctx (Sprite $golem $i) 29 47 198 198 (1 - .14 * $i) }
                }
            }
        }
        $key = $phaseNames[$hero][$phase]
        $marks = switch ($phase) {
            1 { if ($hero -eq 'druid') { @{ 2 = 'spawn' } } else { @{ 5 = 'arrival' } } }
            2 { @{ 0 = 'impact' } }
            default { @{} }
        }
        Add-Clip $sheet $key $key 'omni' 14 6 $false $marks
    }
    Export-Sheet $sheet "assets/processed/vfx/$hero"
}

# Make a smaller green summon from the existing Ent's locomotion and arm slam.
$ent = Read-Atlas 'forest_boss_ancient_ent_locomotion_v01'
$slam = Read-Atlas 'forest_boss_ancient_ent_arm_slam_v01'
$sheet = Start-Sheet 'summon_druid_ent' 'summon_druid_ent_v01' 128 8 @{ x = 64; y = 108 }
foreach ($dir in $directions) {
    $suffix = $dir.ToLowerInvariant()
    foreach ($action in @('idle', 'walk', 'attack')) {
        $sourceAtlas = if ($action -eq 'attack') { $slam } else { $ent }
        $key = if ($action -eq 'attack') { "arm_slam_$suffix" } else { "${action}_$suffix" }
        $samples = if ($action -eq 'idle') { @(0, 3) } else { @(0, 2, 4) }
        foreach ($i in $samples) {
            $sprite = Sprite $sourceAtlas $sourceAtlas.meta.clips[$key].frames[$i]
            Frame $sheet {
                param($ctx)
                Stamp $ctx $sprite 7 11 114 114
                $ctx.PushTransform([Windows.Media.TranslateTransform]::new(7, 11))
                Tint $ctx $sprite ([Windows.Rect]::new(0, 0, 114, 114)) '#99C76D' .16
                $ctx.Pop()
            }
        }
        $marks = if ($action -eq 'attack') { @{ 1 = 'impact' } } else { @{} }
        Add-Clip $sheet "${action}_$suffix" $action $dir 7 $samples.Count ($action -ne 'attack') $marks
    }
}
Export-Sheet $sheet 'assets/processed/enemies/forest' $directions

[IO.File]::WriteAllText((Join-Path $root 'assets/previews/hero_abilities_data_v01.js'),
    'globalThis.heroAbilityAtlases = ' + ($preview | ConvertTo-Json -Depth 12 -Compress) + ';')
