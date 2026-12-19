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

function Draw-Spark([Drawing.Graphics]$g, [float]$cx, [float]$cy, [float]$rad, [Drawing.Color]$outer, [Drawing.Color]$core) {
    $glowR = $rad * 2.1
    $path = [Drawing.Drawing2D.GraphicsPath]::new()
    $path.AddEllipse($cx - $glowR, $cy - $glowR, $glowR * 2, $glowR * 2)
    $glowBrush = [Drawing.Drawing2D.PathGradientBrush]::new($path)
    $glowBrush.CenterColor = [Drawing.Color]::FromArgb([int]($outer.A * 0.72), $outer.R, $outer.G, $outer.B)
    $glowBrush.SurroundColors = @([Drawing.Color]::FromArgb(0, $outer.R, $outer.G, $outer.B))
    $g.FillPath($glowBrush, $path)
    $glowBrush.Dispose()
    $path.Dispose()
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

function Extract-KnightSwingE {
    $knightJson = Get-Content (Join-Path $atlasDir 'hero_knight_weapon_vfx_v01.json') -Raw | ConvertFrom-Json
    $knightImg = [Drawing.Bitmap]::new((Join-Path $atlasDir $knightJson.image))
    $list = [Collections.Generic.List[Drawing.Bitmap]]::new()
    try {
        foreach ($idx in $knightJson.clips.swing_e.frames) {
            $f = $knightJson.frames[$idx]
            $cell = [Drawing.Bitmap]::new($f.width, $f.height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
            $g = [Drawing.Graphics]::FromImage($cell)
            $g.DrawImage($knightImg, [Drawing.Rectangle]::new(0, 0, $f.width, $f.height),
                [Drawing.Rectangle]::new($f.x, $f.y, $f.width, $f.height), [Drawing.GraphicsUnit]::Pixel)
            $g.Dispose()
            $list.Add($cell)
        }
    } finally {
        $knightImg.Dispose()
    }
    return $list
}

function Save-Atlas([string]$heroId, [string]$atlasId, [string]$assetId, [Collections.Generic.List[Drawing.Bitmap]]$frames, [int]$pad, [hashtable]$clips, [string]$derivedFrom) {
    $size = 256
    $stride = $size + $pad * 2
    $cols = $frames.Count
    $w = $cols * $stride
    $h = $stride
    $out = New-Canvas $w $h
    $frameList = @()
    for ($i = 0; $i -lt $frames.Count; $i++) {
        $ox = $i * $stride + $pad
        $oy = $pad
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
        schemaVersion = 1
        id = $atlasId
        assetId = $assetId
        image = "$atlasId.png"
        frameWidth = $size
        frameHeight = $size
        columns = $cols
        rows = 1
        padding = $pad
        stride = $stride
        frameCount = $frames.Count
        imageWidth = $w
        imageHeight = $h
        pivot = [ordered]@{ x = 128; y = 128 }
        clips = $clips
        frames = $frameList
        derivedFrom = $derivedFrom
    }
    [IO.File]::WriteAllText((Join-Path $atlasDir "$atlasId.json"), ($meta | ConvertTo-Json -Depth 10) + [Environment]::NewLine)
    Write-Output "Built $atlasId ($($frames.Count) frames, ${w}x${h})"
}

# ==============================================================================
# 1. BERSERKER: Heavy Fiery Molten Axe Cleave (6 frames, swing_e)
# ==============================================================================
$knightFrames = Extract-KnightSwingE
$berserkerFrames = [Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    $moltenMap = {
        param($r, $g, $b, $a)
        $lum = ($r * 0.25 + $g * 0.45 + $b * 0.30) / 255.0
        $hot = [Math]::Pow([Math]::Min(1.0, $lum * 1.15), 0.85)
        $nr = 215 + 40 * $hot
        $ng = 22 + 215 * [Math]::Pow($hot, 1.75)
        $nb = 4 + 175 * [Math]::Pow($hot, 3.8)
        $na = [Math]::Min(255, $a * 1.18)
        @($nr, $ng, $nb, $na)
    }
    $crimsonEchoMap = {
        param($r, $g, $b, $a)
        $lum = ($r * 0.3 + $g * 0.4 + $b * 0.3) / 255.0
        @((185 + 70 * $lum), (18 + 65 * $lum), 6, ($a * 0.78))
    }

    for ($i = 0; $i -lt 6; $i++) {
        $c = New-Canvas 256 256
        $hotArc = Remap-Bitmap $knightFrames[$i] $moltenMap
        $echoArc = Remap-Bitmap $knightFrames[$i] $crimsonEchoMap
        try {
            # Wide crimson molten trailing echo behind the axe blade
            $c.G.TranslateTransform(124, 128)
            $c.G.ScaleTransform(1.24, 1.18)
            $c.G.TranslateTransform(-128, -128)
            $c.G.DrawImage($echoArc, 0, 0, 256, 256)
            $c.G.ResetTransform()

            # Main incandescent molten-orange axe cleave arc
            $c.G.TranslateTransform(134, 128)
            $c.G.ScaleTransform(1.16, 1.12)
            $c.G.TranslateTransform(-128, -128)
            $c.G.DrawImage($hotArc, 0, 0, 256, 256)
            $c.G.ResetTransform()

            # Secondary inner heat-streak for heavy twin-axe thickness on peak frames
            if ($i -ge 1 -and $i -le 4) {
                $c.G.TranslateTransform(139, 128)
                $c.G.ScaleTransform(1.06, 1.04)
                $c.G.TranslateTransform(-128, -128)
                $c.G.DrawImage($hotArc, 0, 0, 256, 256)
                $c.G.ResetTransform()
            }

            # Flying fiery embers along the outer cleave arc
            $emberAngles = @(-0.95, -0.45, 0.05, 0.52, 0.96)
            $emberFade = @(0.35, 0.85, 1.0, 0.90, 0.55, 0.25)[$i]
            for ($k = 0; $k -lt $emberAngles.Count; $k++) {
                $ang = $emberAngles[$k] + ($i - 2) * 0.14
                $dist = 66 + $k * 5 + $i * 5.5
                $ex = 122 + [Math]::Cos($ang) * $dist
                $ey = 128 + [Math]::Sin($ang) * $dist
                $er = (3.2 + ($k % 2) * 2.2) * $emberFade
                if ($er -gt 0.8) {
                    $alpha = Clamp-Byte (235 * $emberFade)
                    Draw-Spark $c.G $ex $ey $er ([Drawing.Color]::FromArgb($alpha, 255, 92, 20)) ([Drawing.Color]::FromArgb($alpha, 255, 242, 180))
                }
            }
        } finally {
            $hotArc.Dispose()
            $echoArc.Dispose()
            $c.G.Dispose()
        }
        $berserkerFrames.Add($c.Bmp)
    }

    $bClips = [ordered]@{
        swing_e = [ordered]@{
            name = 'swing'; direction = 'E'; fps = 16; loop = $false
            frames = @(0, 1, 2, 3, 4, 5)
            events = @([ordered]@{ offset = 2; frame = 2; event = 'release' })
        }
    }
    Save-Atlas 'berserker' 'hero_berserker_weapon_vfx_v01' 'hero_berserker_weapon_vfx' $berserkerFrames 2 $bClips 'public/assets/atlases/hero_knight_weapon_vfx_v01.png'
} finally {
    foreach ($f in $berserkerFrames) { $f.Dispose() }
}

# ==============================================================================
# 2. ASSASSIN: Rapid Twin Venom-Emerald Dagger Cross-Slash (6 frames, slash_e)
# ==============================================================================
$assassinFrames = [Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    $venomMap = {
        param($r, $g, $b, $a)
        $lum = ($r * 0.25 + $g * 0.45 + $b * 0.30) / 255.0
        $hot = [Math]::Pow([Math]::Min(1.0, $lum * 1.15), 0.78)
        $nr = 14 + 215 * [Math]::Pow($hot, 2.7)
        $ng = 155 + 100 * $hot
        $nb = 125 + 125 * [Math]::Pow($hot, 1.3)
        $na = [Math]::Min(255, $a * 1.08)
        @($nr, $ng, $nb, $na)
    }
    $shadowMap = {
        param($r, $g, $b, $a)
        $lum = ($r * 0.3 + $g * 0.4 + $b * 0.3) / 255.0
        @((18 + 30 * $lum), (65 + 95 * $lum), (88 + 90 * $lum), ($a * 0.58))
    }

    $venomArcs = [Collections.Generic.List[Drawing.Bitmap]]::new()
    $shadowArcs = [Collections.Generic.List[Drawing.Bitmap]]::new()
    for ($i = 0; $i -lt 6; $i++) {
        $venomArcs.Add((Remap-Bitmap $knightFrames[$i] $venomMap))
        $shadowArcs.Add((Remap-Bitmap $knightFrames[$i] $shadowMap))
    }

    try {
        for ($i = 0; $i -lt 6; $i++) {
            $c = New-Canvas 256 256
            try {
                # Blade 1: Upper-to-lower razor venom slash (leads)
                $c.G.TranslateTransform(134, 120)
                $c.G.RotateTransform(-34)
                $c.G.ScaleTransform(1.06, 0.90)
                $c.G.TranslateTransform(-128, -128)
                $c.G.DrawImage($shadowArcs[$i], -6, 0, 256, 256)
                $c.G.DrawImage($venomArcs[$i], 0, 0, 256, 256)
                $c.G.ResetTransform()

                # Blade 2: Lower-to-upper counter-slash (1 frame staggered for crisp twin X-cut!)
                $i2 = $i - 1
                if ($i2 -ge 0 -and $i2 -lt 6) {
                    $c.G.TranslateTransform(136, 136)
                    $c.G.RotateTransform(34)
                    $c.G.ScaleTransform(1.06, -0.90)
                    $c.G.TranslateTransform(-128, -128)
                    $c.G.DrawImage($shadowArcs[$i2], -6, 0, 256, 256)
                    $c.G.DrawImage($venomArcs[$i2], 0, 0, 256, 256)
                    $c.G.ResetTransform()
                }

                # Razor intersection star-glint on peak frames (2 & 3)
                if ($i -eq 2 -or $i -eq 3) {
                    $glint = if ($i -eq 2) { 18.0 } else { 12.0 }
                    $alpha = if ($i -eq 2) { 245 } else { 185 }
                    Draw-Spark $c.G 184 128 $glint ([Drawing.Color]::FromArgb($alpha, 18, 240, 192)) ([Drawing.Color]::FromArgb($alpha, 242, 255, 252))
                }

                # Venom droplets & razor sparks
                $sFade = @(0.25, 0.75, 1.0, 0.85, 0.50, 0.20)[$i]
                $pts = @(@(176, 86), @(194, 114), @(192, 144), @(172, 170))
                for ($k = 0; $k -lt $pts.Count; $k++) {
                    $px = $pts[$k][0] + $i * 4.5
                    $py = $pts[$k][1] + ($k - 1.5) * $i * 2.4
                    $sr = (2.6 + ($k % 2) * 1.8) * $sFade
                    if ($sr -gt 0.7) {
                        $alpha = Clamp-Byte (220 * $sFade)
                        Draw-Spark $c.G $px $py $sr ([Drawing.Color]::FromArgb($alpha, 16, 224, 178)) ([Drawing.Color]::FromArgb($alpha, 220, 255, 246))
                    }
                }
            } finally {
                $c.G.Dispose()
            }
            $assassinFrames.Add($c.Bmp)
        }
    } finally {
        foreach ($b in $venomArcs) { $b.Dispose() }
        foreach ($b in $shadowArcs) { $b.Dispose() }
    }

    $aClips = [ordered]@{
        slash_e = [ordered]@{
            name = 'slash'; direction = 'E'; fps = 18; loop = $false
            frames = @(0, 1, 2, 3, 4, 5)
            events = @([ordered]@{ offset = 2; frame = 2; event = 'release' })
        }
    }
    Save-Atlas 'assassin' 'hero_assassin_weapon_vfx_v01' 'hero_assassin_weapon_vfx' $assassinFrames 2 $aClips 'public/assets/atlases/hero_knight_weapon_vfx_v01.png'
} finally {
    foreach ($f in $assassinFrames) { $f.Dispose() }
    foreach ($f in $knightFrames) { $f.Dispose() }
}

# ==============================================================================
# 3. NECROMANCER: Spectral Grimoire Soul-Bolt (4 looping frames, projectile)
# ==============================================================================
$mushJson = Get-Content (Join-Path $atlasDir 'forest_mushroom_shot_kenney_v02.json') -Raw | ConvertFrom-Json
$mushImg = [Drawing.Bitmap]::new((Join-Path $atlasDir $mushJson.image))
$necroFrames = [Collections.Generic.List[Drawing.Bitmap]]::new()
try {
    $soulMap = {
        param($r, $g, $b, $a)
        $lum = ($r * 0.30 + $g * 0.45 + $b * 0.25) / 255.0
        $hot = [Math]::Pow([Math]::Min(1.0, $lum * 1.15), 0.75)
        $nr = 16 + 210 * [Math]::Pow($hot, 2.8)
        $ng = 175 + 80 * $hot
        $nb = 135 + 115 * [Math]::Pow($hot, 1.45)
        @($nr, $ng, $nb, [Math]::Min(255, $a * 1.05))
    }

    $ids = $mushJson.clips.projectile.frames
    for ($i = 0; $i -lt $ids.Count; $i++) {
        $f = $mushJson.frames[$ids[$i]]
        $cell = [Drawing.Bitmap]::new(256, 256, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g0 = [Drawing.Graphics]::FromImage($cell)
        $g0.DrawImage($mushImg, [Drawing.Rectangle]::new(0, 0, 256, 256),
            [Drawing.Rectangle]::new($f.x, $f.y, $f.width, $f.height), [Drawing.GraphicsUnit]::Pixel)
        $g0.Dispose()

        $recolored = Remap-Bitmap $cell $soulMap
        $cell.Dispose()

        $c = New-Canvas 256 256
        try {
            # Soft ghostly cyan-teal outer soul aura
            $auraPath = [Drawing.Drawing2D.GraphicsPath]::new()
            $auraPath.AddEllipse(48, 48, 160, 160)
            $auraBrush = [Drawing.Drawing2D.PathGradientBrush]::new($auraPath)
            $auraBrush.CenterColor = [Drawing.Color]::FromArgb(115, 42, 245, 175)
            $auraBrush.SurroundColors = @([Drawing.Color]::FromArgb(0, 12, 70, 82))
            $c.G.FillEllipse($auraBrush, 48, 48, 160, 160)
            $auraBrush.Dispose()
            $auraPath.Dispose()

            # Main animated organic soul orb
            $pulse = 1.0 + 0.05 * [Math]::Sin($i * [Math]::PI / 2)
            $c.G.TranslateTransform(128, 128)
            $c.G.ScaleTransform($pulse, $pulse)
            $c.G.TranslateTransform(-128, -128)
            $c.G.DrawImage($recolored, 0, 0, 256, 256)
            $c.G.ResetTransform()

            # Orbiting spectral soul wisps (4-frame smooth loop)
            for ($w = 0; $w -lt 3; $w++) {
                $ang = ($i * [Math]::PI / 2) + ($w * 2 * [Math]::PI / 3)
                $wx = 128 + [Math]::Cos($ang) * 44
                $wy = 128 + [Math]::Sin($ang) * 44
                Draw-Spark $c.G $wx $wy 7.5 ([Drawing.Color]::FromArgb(190, 48, 255, 188)) ([Drawing.Color]::FromArgb(235, 228, 255, 245))
            }

            # Bright spectral core glint
            Draw-Spark $c.G 128 128 (16 + 3 * [Math]::Sin($i * [Math]::PI / 2)) ([Drawing.Color]::FromArgb(180, 64, 255, 196)) ([Drawing.Color]::FromArgb(245, 242, 255, 250))
        } finally {
            $recolored.Dispose()
            $c.G.Dispose()
        }
        $necroFrames.Add($c.Bmp)
    }

    $nClips = [ordered]@{
        projectile = [ordered]@{
            name = 'projectile'; direction = 'omni'; fps = 12; loop = $true
            frames = @(0, 1, 2, 3); events = @()
        }
    }
    Save-Atlas 'necromancer' 'hero_necromancer_weapon_vfx_v01' 'hero_necromancer_weapon_vfx' $necroFrames 0 $nClips 'public/assets/atlases/forest_mushroom_shot_kenney_v02.png'
} finally {
    foreach ($f in $necroFrames) { $f.Dispose() }
    $mushImg.Dispose()
}
