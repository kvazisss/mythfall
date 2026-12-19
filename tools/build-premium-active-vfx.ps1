$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$root = (Get-Location).Path
$atlasDir = Join-Path $root 'public/assets/atlases'

Add-Type -AssemblyName System.Drawing

function Clamp-Byte([double]$v) {
    if ($v -lt 0) { return [byte]0 }
    if ($v -gt 255) { return [byte]255 }
    return [byte][Math]::Round($v)
}

function Remap-Bitmap([Drawing.Bitmap]$src, [scriptblock]$mapFn) {
    $w = $src.Width; $h = $src.Height
    $dst = [Drawing.Bitmap]::new($w, $h, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $rect = [Drawing.Rectangle]::new(0, 0, $w, $h)
    $sData = $src.LockBits($rect, [Drawing.Imaging.ImageLockMode]::ReadOnly, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $dData = $dst.LockBits($rect, [Drawing.Imaging.ImageLockMode]::WriteOnly, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
        $len = [Math]::Abs($sData.Stride) * $h
        $sBuf = [byte[]]::new($len)
        $dBuf = [byte[]]::new($len)
        [Runtime.InteropServices.Marshal]::Copy($sData.Scan0, $sBuf, 0, $len)
        for ($i = 0; $i -lt $len; $i += 4) {
            $a = $sBuf[$i + 3]
            if ($a -eq 0) { continue }
            $b = $sBuf[$i]; $g = $sBuf[$i + 1]; $r = $sBuf[$i + 2]
            $res = & $mapFn $r $g $b $a
            $dBuf[$i]     = Clamp-Byte $res[2]
            $dBuf[$i + 1] = Clamp-Byte $res[1]
            $dBuf[$i + 2] = Clamp-Byte $res[0]
            $dBuf[$i + 3] = Clamp-Byte $res[3]
        }
        [Runtime.InteropServices.Marshal]::Copy($dBuf, 0, $dData.Scan0, $len)
    } finally {
        $src.UnlockBits($sData)
        $dst.UnlockBits($dData)
    }
    return $dst
}

function New-Canvas([int]$w, [int]$h) {
    $bmp = [Drawing.Bitmap]::new($w, $h, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.CompositingQuality = [Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.Clear([Drawing.Color]::Transparent)
    return @{ Bmp = $bmp; G = $g }
}

function Draw-RadialGlow([Drawing.Graphics]$g, [float]$cx, [float]$cy, [float]$rx, [float]$ry, [Drawing.Color]$center, [Drawing.Color]$edge) {
    if ($rx -lt 1 -or $ry -lt 1) { return }
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $path.AddEllipse($cx - $rx, $cy - $ry, $rx * 2, $ry * 2)
    $brush = [Drawing.Drawing2D.PathGradientBrush]::new($path)
    $brush.CenterColor = $center
    $brush.SurroundColors = @($edge)
    $g.FillPath($brush, $path)
    $brush.Dispose()
    $path.Dispose()
}

function Draw-Spark([Drawing.Graphics]$g, [float]$cx, [float]$cy, [float]$rad, [Drawing.Color]$outer, [Drawing.Color]$core) {
    if ($rad -lt 0.8) { return }
    Draw-RadialGlow $g $cx $cy ($rad * 2.1) ($rad * 2.1) ([Drawing.Color]::FromArgb([int]($outer.A * 0.7), $outer.R, $outer.G, $outer.B)) ([Drawing.Color]::FromArgb(0, $outer.R, $outer.G, $outer.B))
    $pts = [Drawing.PointF[]]@(
        [Drawing.PointF]::new($cx, $cy - $rad),
        [Drawing.PointF]::new($cx + $rad * 0.16, $cy - $rad * 0.16),
        [Drawing.PointF]::new($cx + $rad, $cy),
        [Drawing.PointF]::new($cx + $rad * 0.16, $cy + $rad * 0.16),
        [Drawing.PointF]::new($cx, $cy + $rad),
        [Drawing.PointF]::new($cx - $rad * 0.16, $cy + $rad * 0.16),
        [Drawing.PointF]::new($cx - $rad, $cy),
        [Drawing.PointF]::new($cx - $rad * 0.16, $cy - $rad * 0.16)
    )
    $coreBrush = [Drawing.SolidBrush]::new($core)
    $g.FillPolygon($coreBrush, $pts)
    $coreBrush.Dispose()
}

function Draw-FlameTongue([Drawing.Graphics]$g, [float]$x, [float]$baseY, [float]$w, [float]$h, [int]$alpha, [Drawing.Color]$outerCol, [Drawing.Color]$innerCol) {
    if ($h -lt 2 -or $alpha -le 2) { return }
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $path.AddBezier($x, $baseY, $x - $w, $baseY - $h * 0.35, $x - $w * 0.4, $baseY - $h * 0.8, $x, $baseY - $h)
    $path.AddBezier($x, $baseY - $h, $x + $w * 0.4, $baseY - $h * 0.8, $x + $w, $baseY - $h * 0.35, $x, $baseY)
    $path.CloseFigure()
    $ob = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb($alpha, $outerCol.R, $outerCol.G, $outerCol.B))
    $g.FillPath($ob, $path)
    $ob.Dispose()
    $path.Dispose()

    $p2 = [Drawing.Drawing2D.GraphicsPath]::new()
    $iw = $w * 0.52; $ih = $h * 0.65
    $p2.AddBezier($x, $baseY - 2, $x - $iw, $baseY - $ih * 0.35, $x - $iw * 0.35, $baseY - $ih * 0.8, $x, $baseY - $ih)
    $p2.AddBezier($x, $baseY - $ih, $x + $iw * 0.35, $baseY - $ih * 0.8, $x + $iw, $baseY - $ih * 0.35, $x, $baseY - 2)
    $p2.CloseFigure()
    $ib = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb([int]($alpha * 0.92), $innerCol.R, $innerCol.G, $innerCol.B))
    $g.FillPath($ib, $p2)
    $ib.Dispose()
    $p2.Dispose()
}

function Save-AtlasGrid([string]$heroId, [string]$atlasId, [string]$assetId, [Collections.Generic.List[Drawing.Bitmap]]$frames, [int]$cols, [int]$pad, [hashtable]$clips, [string]$derivedFrom) {
    $size = 256
    $stride = $size + $pad * 2
    $rows = [int][Math]::Ceiling($frames.Count / $cols)
    $w = $cols * $stride
    $h = $rows * $stride
    $out = New-Canvas $w $h
    $frameList = @()
    for ($i = 0; $i -lt $frames.Count; $i++) {
        $col = $i % $cols
        $row = [int][Math]::Floor($i / $cols)
        $ox = $col * $stride + $pad
        $oy = $row * $stride + $pad
        $out.G.DrawImage($frames[$i], $ox, $oy, $size, $size)
        $frameList += [ordered]@{ index = $i; x = $ox; y = $oy; width = $size; height = $size }
    }
    $out.G.Dispose()
    $pngPath = Join-Path $atlasDir "$atlasId.png"
    $out.Bmp.Save($pngPath, [Drawing.Imaging.ImageFormat]::Png)
    $out.Bmp.Dispose()

    $procDir = Join-Path $root "assets/processed/vfx/$heroId"
    [void][IO.Directory]::CreateDirectory($procDir)
    [IO.File]::Copy($pngPath, (Join-Path $procDir "$atlasId.png"), $true)

    $meta = [ordered]@{
        schemaVersion = 1; id = $atlasId; assetId = $assetId; image = "$atlasId.png"
        frameWidth = $size; frameHeight = $size; columns = $cols; rows = $rows
        padding = $pad; stride = $stride; frameCount = $frames.Count
        imageWidth = $w; imageHeight = $h
        pivot = [ordered]@{ x = 128; y = 128 }
        clips = $clips; frames = $frameList; derivedFrom = $derivedFrom
    }
    [IO.File]::WriteAllText((Join-Path $atlasDir "$atlasId.json"), ($meta | ConvertTo-Json -Depth 10) + [Environment]::NewLine)
    Write-Output "Built $atlasId ($($frames.Count) frames, ${w}x${h})"
}

# ==============================================================================
# 1. BERSERKER ACTIVE ("Ярость"): Row 0 aura_loop (6f), Row 1 roar_burst (6f)
# ==============================================================================
$bastionJson = Get-Content (Join-Path $atlasDir 'hero_knight_active_vfx_v01.json') -Raw | ConvertFrom-Json
$bastionImg = [Drawing.Bitmap]::new((Join-Path $atlasDir $bastionJson.image))
$bFrames = [Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    $holdIds = $bastionJson.clips.hold_back.frames
    $rageRingMap = {
        param($r, $g, $b, $a)
        $lum = ($r * 0.4 + $g * 0.4 + $b * 0.2) / 255.0
        $hot = [Math]::Pow([Math]::Min(1.0, $lum * 1.15), 0.85)
        @((220 + 35 * $hot), (32 + 195 * [Math]::Pow($hot, 1.5)), (8 + 135 * [Math]::Pow($hot, 3.2)), [Math]::Min(255, $a * 1.2))
    }

    # Row 0: 6-frame looping blazing rage aura
    for ($i = 0; $i -lt 6; $i++) {
        $srcIdx = $holdIds[$i % $holdIds.Count]
        $sf = $bastionJson.frames[$srcIdx]
        $cell = [Drawing.Bitmap]::new($sf.width, $sf.height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g0 = [Drawing.Graphics]::FromImage($cell)
        $g0.DrawImage($bastionImg, [Drawing.Rectangle]::new(0, 0, $sf.width, $sf.height),
            [Drawing.Rectangle]::new($sf.x, $sf.y, $sf.width, $sf.height), [Drawing.GraphicsUnit]::Pixel)
        $g0.Dispose()
        $recol = Remap-Bitmap $cell $rageRingMap
        $cell.Dispose()

        $c = New-Canvas 256 256
        try {
            $phase = $i / 6.0 * [Math]::PI * 2
            # Warm fiery ground glow
            Draw-RadialGlow $c.G 128 136 86 44 ([Drawing.Color]::FromArgb(120, 255, 78, 18)) ([Drawing.Color]::FromArgb(0, 180, 20, 4))
            # Pulsing organic crimson-gold aura ring from Bastion base
            $sx = 1.10 + 0.04 * [Math]::Sin($phase)
            $sy = 1.08 + 0.04 * [Math]::Cos($phase)
            $c.G.TranslateTransform(128, 132)
            $c.G.ScaleTransform($sx, $sy)
            $c.G.TranslateTransform(-128, -128)
            $c.G.DrawImage($recol, 0, 0, 256, 256)
            $c.G.ResetTransform()

            # 6 rising flame tongues orbiting the aura perimeter
            for ($k = 0; $k -lt 6; $k++) {
                $ang = $phase + $k * [Math]::PI / 3
                $fx = 128 + [Math]::Cos($ang) * 56
                $fy = 136 + [Math]::Sin($ang) * 24
                $fh = 24 + 14 * (0.5 + 0.5 * [Math]::Sin($phase * 2 + $k * 1.4))
                $fa = [int](155 + 65 * (0.5 + 0.5 * [Math]::Sin($ang)))
                Draw-FlameTongue $c.G $fx $fy 10 $fh $fa ([Drawing.Color]::FromArgb(255, 255, 76, 18)) ([Drawing.Color]::FromArgb(255, 255, 232, 138))
            }

            # Rising ember sparks
            for ($k = 0; $k -lt 5; $k++) {
                $t = (($i / 6.0) + $k * 0.2) % 1.0
                $ex = 128 + [Math]::Cos($k * 1.3 + $phase * 0.5) * (44 + $t * 14)
                $ey = 140 - $t * 78
                $ea = Clamp-Byte (235 * [Math]::Sin($t * [Math]::PI))
                Draw-Spark $c.G $ex $ey (4.8 * (1 - $t * 0.5)) ([Drawing.Color]::FromArgb($ea, 255, 92, 20)) ([Drawing.Color]::FromArgb($ea, 255, 245, 190))
            }
        } finally {
            $recol.Dispose()
            $c.G.Dispose()
        }
        $bFrames.Add($c.Bmp)
    }

    # Row 1: 6-frame explosive roar shockwave burst on cast
    for ($i = 0; $i -lt 6; $i++) {
        $t = ($i + 0.5) / 6.0
        $fade = [Math]::Sin([Math]::Pow(1 - $t, 0.7) * [Math]::PI * 0.5)
        $c = New-Canvas 256 256
        try {
            $rx = 28 + $t * 88
            $ry = 14 + $t * 46
            Draw-RadialGlow $c.G 128 134 ($rx * 1.15) ($ry * 1.25) ([Drawing.Color]::FromArgb((Clamp-Byte (150 * $fade)), 255, 96, 22)) ([Drawing.Color]::FromArgb(0, 190, 22, 6))
            $pen1 = [Drawing.Pen]::new([Drawing.Color]::FromArgb((Clamp-Byte (220 * $fade)), 255, 86, 18), [float](10 * (1 - $t) + 2))
            $c.G.DrawEllipse($pen1, 128 - $rx, 134 - $ry, $rx * 2, $ry * 2)
            $pen1.Dispose()
            $pen2 = [Drawing.Pen]::new([Drawing.Color]::FromArgb((Clamp-Byte (240 * $fade)), 255, 236, 155), [float](3.5 * (1 - $t) + 0.8))
            $c.G.DrawEllipse($pen2, 128 - $rx * 0.94, 134 - $ry * 0.94, $rx * 1.88, $ry * 1.88)
            $pen2.Dispose()
            for ($k = 0; $k -lt 8; $k++) {
                $ang = $k * [Math]::PI / 4 + $t * 0.4
                $sx = 128 + [Math]::Cos($ang) * ($rx * 1.04)
                $sy = 134 + [Math]::Sin($ang) * ($ry * 1.04) - $t * 18
                Draw-Spark $c.G $sx $sy (8.5 * $fade) ([Drawing.Color]::FromArgb((Clamp-Byte (235 * $fade)), 255, 84, 18)) ([Drawing.Color]::FromArgb((Clamp-Byte (255 * $fade)), 255, 246, 200))
            }
        } finally {
            $c.G.Dispose()
        }
        $bFrames.Add($c.Bmp)
    }

    $bClips = [ordered]@{
        aura_loop  = [ordered]@{ name = 'aura_loop';  direction = 'omni'; fps = 12; loop = $true;  frames = @(0,1,2,3,4,5);     events = @() }
        roar_burst = [ordered]@{ name = 'roar_burst'; direction = 'omni'; fps = 14; loop = $false; frames = @(6,7,8,9,10,11);   events = @() }
    }
    Save-AtlasGrid 'berserker' 'hero_berserker_active_vfx_v01' 'hero_berserker_active_vfx' $bFrames 6 2 $bClips 'public/assets/atlases/hero_knight_active_vfx_v01.png'
} finally {
    foreach ($f in $bFrames) { $f.Dispose() }
    $bastionImg.Dispose()
}

# ==============================================================================
# 2. ASSASSIN ACTIVE ("Теневой рывок"): Row 0 vanish_burst (6f), Row 1 arrival_slash (6f)
# ==============================================================================
$aSlashJson = Get-Content (Join-Path $atlasDir 'hero_assassin_weapon_vfx_v01.json') -Raw | ConvertFrom-Json
$aSlashImg = [Drawing.Bitmap]::new((Join-Path $atlasDir $aSlashJson.image))
$aFrames = [Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    # Row 0: 6-frame shadow-smoke vanish burst
    for ($i = 0; $i -lt 6; $i++) {
        $t = ($i + 0.4) / 6.0
        $fade = [Math]::Sin([Math]::Pow(1 - $t, 0.72) * [Math]::PI * 0.5)
        $c = New-Canvas 256 256
        try {
            Draw-RadialGlow $c.G 128 128 (34 + $t * 68) (26 + $t * 52) ([Drawing.Color]::FromArgb((Clamp-Byte (165 * $fade)), 18, 42, 68)) ([Drawing.Color]::FromArgb(0, 8, 22, 36))
            # Swirling shadow-smoke puffs
            for ($k = 0; $k -lt 6; $k++) {
                $ang = $k * [Math]::PI / 3 + $t * 1.4
                $dist = 14 + $t * 52
                $px = 128 + [Math]::Cos($ang) * $dist
                $py = 128 + [Math]::Sin($ang) * $dist * 0.72
                $pr = 26 + $t * 18
                Draw-RadialGlow $c.G $px $py $pr ($pr * 0.85) ([Drawing.Color]::FromArgb((Clamp-Byte (145 * $fade)), 14, 92, 98)) ([Drawing.Color]::FromArgb(0, 8, 28, 46))
            }
            # Venom-emerald vanish sparks
            for ($k = 0; $k -lt 6; $k++) {
                $ang = $k * [Math]::PI / 3 + 0.5 + $t * 0.9
                $dist = 20 + $t * 64
                $sx = 128 + [Math]::Cos($ang) * $dist
                $sy = 128 + [Math]::Sin($ang) * $dist * 0.75
                Draw-Spark $c.G $sx $sy (7.0 * $fade) ([Drawing.Color]::FromArgb((Clamp-Byte (230 * $fade)), 18, 240, 192)) ([Drawing.Color]::FromArgb((Clamp-Byte (255 * $fade)), 235, 255, 250))
            }
        } finally {
            $c.G.Dispose()
        }
        $aFrames.Add($c.Bmp)
    }

    # Row 1: 6-frame arrival lethal shadow-cross shockwave (composites assassin weapon slash + ring)
    for ($i = 0; $i -lt 6; $i++) {
        $t = ($i + 0.4) / 6.0
        $fade = [Math]::Sin([Math]::Pow(1 - $t, 0.65) * [Math]::PI * 0.5)
        $sf = $aSlashJson.frames[$i]
        $c = New-Canvas 256 256
        try {
            $rx = 26 + $t * 82
            $ry = 16 + $t * 50
            Draw-RadialGlow $c.G 128 128 ($rx * 1.1) ($ry * 1.1) ([Drawing.Color]::FromArgb((Clamp-Byte (125 * $fade)), 16, 224, 182)) ([Drawing.Color]::FromArgb(0, 8, 42, 56))
            $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb((Clamp-Byte (210 * $fade)), 24, 242, 196), [float](5.5 * (1 - $t) + 1.2))
            $c.G.DrawEllipse($pen, 128 - $rx, 128 - $ry, $rx * 2, $ry * 2)
            $pen.Dispose()
            # Composite twin cross slash rotated both ways for omnidirectional arrival burst
            $c.G.DrawImage($aSlashImg, [Drawing.Rectangle]::new(0, 0, 256, 256),
                [Drawing.Rectangle]::new($sf.x, $sf.y, $sf.width, $sf.height), [Drawing.GraphicsUnit]::Pixel)
            $c.G.TranslateTransform(128, 128)
            $c.G.ScaleTransform(-1, 1)
            $c.G.TranslateTransform(-128, -128)
            $c.G.DrawImage($aSlashImg, [Drawing.Rectangle]::new(0, 0, 256, 256),
                [Drawing.Rectangle]::new($sf.x, $sf.y, $sf.width, $sf.height), [Drawing.GraphicsUnit]::Pixel)
            $c.G.ResetTransform()
            if ($i -le 3) {
                Draw-Spark $c.G 128 128 (22 * $fade) ([Drawing.Color]::FromArgb((Clamp-Byte (240 * $fade)), 20, 245, 196)) ([Drawing.Color]::FromArgb((Clamp-Byte (255 * $fade)), 242, 255, 252))
            }
        } finally {
            $c.G.Dispose()
        }
        $aFrames.Add($c.Bmp)
    }

    $aClips = [ordered]@{
        vanish_burst  = [ordered]@{ name = 'vanish_burst';  direction = 'omni'; fps = 16; loop = $false; frames = @(0,1,2,3,4,5);   events = @() }
        arrival_slash = [ordered]@{ name = 'arrival_slash'; direction = 'omni'; fps = 16; loop = $false; frames = @(6,7,8,9,10,11); events = @() }
    }
    Save-AtlasGrid 'assassin' 'hero_assassin_active_vfx_v01' 'hero_assassin_active_vfx' $aFrames 6 2 $aClips 'public/assets/atlases/hero_assassin_weapon_vfx_v01.png'
} finally {
    foreach ($f in $aFrames) { $f.Dispose() }
    $aSlashImg.Dispose()
}

# ==============================================================================
# 3. NECROMANCER ACTIVE ("Армия скелетов"): Row 0 summon_circle (6f), Row 1 soul_pillar (6f)
# ==============================================================================
$nFrames = [Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    # Row 0: 6-frame ornate spectral necromantic ritual summoning seal
    for ($i = 0; $i -lt 6; $i++) {
        $t = ($i + 0.5) / 6.0
        $grow = [Math]::Sin([Math]::Min(1.0, $t * 1.45) * [Math]::PI * 0.5)
        $fade = if ($i -lt 4) { 1.0 } else { 1.0 - ($i - 3) * 0.36 }
        $c = New-Canvas 256 256
        try {
            $rx = 42 + 64 * $grow
            $ry = $rx * 0.62
            Draw-RadialGlow $c.G 128 132 ($rx * 1.15) ($ry * 1.18) ([Drawing.Color]::FromArgb((Clamp-Byte (115 * $fade)), 26, 235, 165)) ([Drawing.Color]::FromArgb(0, 8, 52, 54))

            # Double runic outer ring
            $pOuter = [Drawing.Pen]::new([Drawing.Color]::FromArgb((Clamp-Byte (225 * $fade)), 62, 255, 190), 3.6)
            $c.G.DrawEllipse($pOuter, 128 - $rx, 132 - $ry, $rx * 2, $ry * 2)
            $pOuter.Dispose()

            $pInner = [Drawing.Pen]::new([Drawing.Color]::FromArgb((Clamp-Byte (185 * $fade)), 195, 255, 235), 1.8)
            $c.G.DrawEllipse($pInner, 128 - $rx * 0.84, 132 - $ry * 0.84, $rx * 1.68, $ry * 1.68)
            $pInner.Dispose()

            # Rotating hexagram (two intersecting triangles in perspective)
            $rot = $t * 0.85
            $pHex = [Drawing.Pen]::new([Drawing.Color]::FromArgb((Clamp-Byte (175 * $fade)), 78, 255, 198), 2.0)
            for ($tri = 0; $tri -lt 2; $tri++) {
                $pts = [Drawing.PointF[]]@(0..2 | ForEach-Object {
                    $a = $rot + ($tri * [Math]::PI / 3) + ($_ * 2 * [Math]::PI / 3)
                    [Drawing.PointF]::new([float](128 + [Math]::Cos($a) * $rx * 0.84), [float](132 + [Math]::Sin($a) * $ry * 0.84))
                })
                $c.G.DrawPolygon($pHex, $pts)
            }
            $pHex.Dispose()

            # 6 glowing rune vertices + rising spectral wisps
            for ($k = 0; $k -lt 6; $k++) {
                $a = $rot + $k * [Math]::PI / 3
                $vx = 128 + [Math]::Cos($a) * $rx * 0.92
                $vy = 132 + [Math]::Sin($a) * $ry * 0.92
                Draw-Spark $c.G $vx $vy (7.5 * $fade) ([Drawing.Color]::FromArgb((Clamp-Byte (235 * $fade)), 42, 255, 185)) ([Drawing.Color]::FromArgb((Clamp-Byte (255 * $fade)), 235, 255, 248))
            }
        } finally {
            $c.G.Dispose()
        }
        $nFrames.Add($c.Bmp)
    }

    # Row 1: 6-frame rising ghostly soul-fire pillar burst
    for ($i = 0; $i -lt 6; $i++) {
        $t = ($i + 0.4) / 6.0
        $fade = [Math]::Sin([Math]::Pow(1 - $t, 0.65) * [Math]::PI * 0.5)
        $c = New-Canvas 256 256
        try {
            # Vertical spectral mist column
            Draw-RadialGlow $c.G 128 (132 - $t * 28) (42 + $t * 24) (64 + $t * 36) ([Drawing.Color]::FromArgb((Clamp-Byte (140 * $fade)), 38, 245, 178)) ([Drawing.Color]::FromArgb(0, 10, 60, 62))
            for ($k = 0; $k -lt 7; $k++) {
                $ang = $k * 0.92 + $t * 2.6
                $rad = 18 + ($k % 3) * 16 + $t * 14
                $fx = 128 + [Math]::Cos($ang) * $rad
                $fy = 166 - $t * 72 - ($k % 3) * 14
                $fh = (34 + ($k % 2) * 18) * $fade
                Draw-FlameTongue $c.G $fx $fy 9 $fh (Clamp-Byte (200 * $fade)) ([Drawing.Color]::FromArgb(255, 32, 238, 172)) ([Drawing.Color]::FromArgb(255, 226, 255, 244))
            }
            for ($k = 0; $k -lt 6; $k++) {
                $ang = $k * [Math]::PI / 3 + $t * 1.8
                $sx = 128 + [Math]::Cos($ang) * (28 + $t * 38)
                $sy = 152 - $t * 92 - ($k % 2) * 16
                Draw-Spark $c.G $sx $sy (6.5 * $fade) ([Drawing.Color]::FromArgb((Clamp-Byte (235 * $fade)), 52, 255, 192)) ([Drawing.Color]::FromArgb((Clamp-Byte (255 * $fade)), 240, 255, 250))
            }
        } finally {
            $c.G.Dispose()
        }
        $nFrames.Add($c.Bmp)
    }

    $nClips = [ordered]@{
        summon_circle = [ordered]@{ name = 'summon_circle'; direction = 'omni'; fps = 10; loop = $false; frames = @(0,1,2,3,4,5);   events = @() }
        soul_pillar   = [ordered]@{ name = 'soul_pillar';   direction = 'omni'; fps = 12; loop = $false; frames = @(6,7,8,9,10,11); events = @() }
    }
    Save-AtlasGrid 'necromancer' 'hero_necromancer_active_vfx_v01' 'hero_necromancer_active_vfx' $nFrames 6 2 $nClips 'procedural_spectral_seal_v01'
} finally {
    foreach ($f in $nFrames) { $f.Dispose() }
}
