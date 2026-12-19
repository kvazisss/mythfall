$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = "c:\Users\kvazirog\Desktop\Iproject\proj43"
$artDir = "C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db"

$code = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class PremiumPackBuilder {
    public static Bitmap LoadBitmap(string path) {
        using (var tmp = new Bitmap(path)) {
            var bmp = new Bitmap(tmp.Width, tmp.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) {
                g.DrawImage(tmp, 0, 0, tmp.Width, tmp.Height);
            }
            return bmp;
        }
    }

    public static Bitmap Crop(Bitmap src, int x, int y, int w, int h) {
        x = Math.Max(0, Math.Min(src.Width - 1, x));
        y = Math.Max(0, Math.Min(src.Height - 1, y));
        w = Math.Max(1, Math.Min(src.Width - x, w));
        h = Math.Max(1, Math.Min(src.Height - y, h));
        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst)) {
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
        }
        return dst;
    }

    public static Bitmap ResizeFit(Bitmap src, int targetW, int targetH, int pad, bool bottomAlign) {
        var dst = new Bitmap(targetW, targetH, PixelFormat.Format32bppArgb);
        int minX = src.Width, minY = src.Height, maxX = -1, maxY = -1;
        for (int y = 0; y < src.Height; y++) {
            for (int x = 0; x < src.Width; x++) {
                if (src.GetPixel(x, y).A > 18) {
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX || maxY < minY) return dst;
        int cw = maxX - minX + 1, ch = maxY - minY + 1;
        float availW = targetW - pad * 2;
        float availH = targetH - pad * 2;
        float scale = Math.Min(availW / cw, availH / ch);
        int dw = Math.Max(1, (int)Math.Round(cw * scale));
        int dh = Math.Max(1, (int)Math.Round(ch * scale));
        int dx = (targetW - dw) / 2;
        int dy = bottomAlign ? (targetH - pad - dh) : (targetH - dh) / 2;
        using (var g = Graphics.FromImage(dst)) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(src, new Rectangle(dx, dy, dw, dh), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
        }
        return dst;
    }

    public static Bitmap ResizeExact(Bitmap src, int w, int h) {
        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst)) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(0, 0, src.Width, src.Height), GraphicsUnit.Pixel);
        }
        return dst;
    }

    // Flood-fill background removal from all 4 border edges using reference corner color
    public static Bitmap RemoveBgFlood(Bitmap src, int tol) {
        int w = src.Width, h = src.Height;
        var dst = (Bitmap)src.Clone();
        // Sample average border color from 4 corners
        Color[] corners = { dst.GetPixel(2, 2), dst.GetPixel(w - 3, 2), dst.GetPixel(2, h - 3), dst.GetPixel(w - 3, h - 3) };
        int bgR = 0, bgG = 0, bgB = 0;
        foreach (var c in corners) { bgR += c.R; bgG += c.G; bgB += c.B; }
        bgR /= 4; bgG /= 4; bgB /= 4;

        bool[,] visited = new bool[w, h];
        var q = new Queue<int>();
        Action<int, int> tryPush = (x, y) => {
            if (x < 0 || y < 0 || x >= w || y >= h || visited[x, y]) return;
            var c = dst.GetPixel(x, y);
            int d = Math.Max(Math.Abs(c.R - bgR), Math.Max(Math.Abs(c.G - bgG), Math.Abs(c.B - bgB)));
            if (d <= tol) {
                visited[x, y] = true;
                q.Enqueue(y * w + x);
            }
        };
        for (int x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
        for (int y = 0; y < h; y++) { tryPush(0, y); tryPush(w - 1, y); }

        while (q.Count > 0) {
            int idx = q.Dequeue();
            int cx = idx % w, cy = idx / w;
            dst.SetPixel(cx, cy, Color.FromArgb(0, 0, 0, 0));
            tryPush(cx + 1, cy); tryPush(cx - 1, cy);
            tryPush(cx, cy + 1); tryPush(cx, cy - 1);
        }
        // Soft edge defringe for pixels adjacent to transparent
        for (int y = 1; y < h - 1; y++) {
            for (int x = 1; x < w - 1; x++) {
                var c = dst.GetPixel(x, y);
                if (c.A == 0) continue;
                bool nearBg = visited[x - 1, y] || visited[x + 1, y] || visited[x, y - 1] || visited[x, y + 1];
                if (nearBg) {
                    int d = Math.Max(Math.Abs(c.R - bgR), Math.Max(Math.Abs(c.G - bgG), Math.Abs(c.B - bgB)));
                    if (d < tol + 28) {
                        int a = Math.Max(0, Math.Min(255, (d - tol / 2) * 5));
                        dst.SetPixel(x, y, Color.FromArgb(a, c.R, c.G, c.B));
                    }
                }
            }
        }
        return dst;
    }

    // Luma-based alpha extraction for pure-black VFX & God Phantoms
    public static Bitmap BlackToAlpha(Bitmap src, int floor, float boost) {
        int w = src.Width, h = src.Height;
        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                var c = src.GetPixel(x, y);
                int maxC = Math.Max(c.R, Math.Max(c.G, c.B));
                if (maxC <= floor) {
                    dst.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                } else {
                    float a = Math.Min(1f, (maxC - floor) / 245f * boost);
                    int r = Math.Min(255, (int)Math.Round(c.R / Math.Max(0.18f, a)));
                    int g = Math.Min(255, (int)Math.Round(c.G / Math.Max(0.18f, a)));
                    int b = Math.Min(255, (int)Math.Round(c.B / Math.Max(0.18f, a)));
                    dst.SetPixel(x, y, Color.FromArgb((int)Math.Round(a * 255f), r, g, b));
                }
            }
        }
        return dst;
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

# 1. Build Frost & Volt God Phantoms (512x512 each)
$phSheet = [PremiumPackBuilder]::LoadBitmap("$artDir\god_phantoms_frost_volt_1797603510220.jpg")
$hw = [int]($phSheet.Width / 2)
$phFrostRaw = [PremiumPackBuilder]::Crop($phSheet, 0, 0, $hw, $phSheet.Height)
$phVoltRaw  = [PremiumPackBuilder]::Crop($phSheet, $hw, 0, $phSheet.Width - $hw, $phSheet.Height)
$phFrost = [PremiumPackBuilder]::ResizeFit([PremiumPackBuilder]::BlackToAlpha($phFrostRaw, 12, 1.35), 512, 512, 18, $false)
$phVolt  = [PremiumPackBuilder]::ResizeFit([PremiumPackBuilder]::BlackToAlpha($phVoltRaw, 12, 1.35), 512, 512, 18, $false)
$phFrost.Save("$root\public\assets\atlases\god_phantom_frost_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
$phVolt.Save("$root\public\assets\atlases\god_phantom_volt_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved god_phantom_frost_v01.png & god_phantom_volt_v01.png"

# 2. Build Frost & Volt 2x2 VFX Atlases (1024x1024 = four 512x512 cells)
function Build-VfxAtlas($srcPath, $outPath) {
    $src = [PremiumPackBuilder]::LoadBitmap($srcPath)
    $cw = [int]($src.Width / 2); $ch = [int]($src.Height / 2)
    $atlas = New-Object System.Drawing.Bitmap(1024, 1024, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($atlas)
    for ($r = 0; $r -lt 2; $r++) {
        for ($c = 0; $c -lt 2; $c++) {
            $cell = [PremiumPackBuilder]::Crop($src, $c * $cw, $r * $ch, $cw, $ch)
            $alpha = [PremiumPackBuilder]::BlackToAlpha($cell, 10, 1.38)
            $fit = [PremiumPackBuilder]::ResizeFit($alpha, 512, 512, 16, $false)
            $g.DrawImage($fit, $c * 512, $r * 512, 512, 512)
        }
    }
    $g.Dispose()
    $atlas.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
}
Build-VfxAtlas "$artDir\frost_vfx_spritesheet_padded_1797603572350.jpg" "$root\public\assets\atlases\frost_vfx_v01.png"
Build-VfxAtlas "$artDir\volt_vfx_spritesheet_1797603533016.jpg" "$root\public\assets\atlases\volt_vfx_v01.png"
Write-Host "Saved frost_vfx_v01.png & volt_vfx_v01.png"

# 3. Build Assassin Hero Atlas (512x128 = 4 poses: idle, walk, attack, active)
$asSrc = [PremiumPackBuilder]::LoadBitmap("$artDir\mythfall_assassin_spritesheet_1797603532782.jpg")
$acw = [int]($asSrc.Width / 2); $ach = [int]($asSrc.Height / 2)
$asAtlas = New-Object System.Drawing.Bitmap(512, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$ga = [System.Drawing.Graphics]::FromImage($asAtlas)
$asCoords = @(@(0,0), @(1,0), @(0,1), @(1,1))
for ($i = 0; $i -lt 4; $i++) {
    $cell = [PremiumPackBuilder]::Crop($asSrc, $asCoords[$i][0] * $acw, $asCoords[$i][1] * $ach, $acw, $ach)
    $clean = [PremiumPackBuilder]::RemoveBgFlood($cell, 32)
    $fit = [PremiumPackBuilder]::ResizeFit($clean, 128, 128, 10, $true)
    $ga.DrawImage($fit, $i * 128, 0, 128, 128)
}
$ga.Dispose()
$asAtlas.Save("$root\public\assets\atlases\hero_assassin_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved hero_assassin_v01.png"

# 4. Build Necromancer Hero Atlas (512x128: idle, walk, cast, cast) + Skeleton Summon (128x128)
$ncSrc = [PremiumPackBuilder]::LoadBitmap("$artDir\necromancer_sprite_sheet_1797603547973.jpg")
$ncw = [int]($ncSrc.Width / 2); $nch = [int]($ncSrc.Height / 2)
$ncAtlas = New-Object System.Drawing.Bitmap(512, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gn = [System.Drawing.Graphics]::FromImage($ncAtlas)
$ncCoords = @(@(0,0), @(1,0), @(0,1), @(0,1))
for ($i = 0; $i -lt 4; $i++) {
    $cell = [PremiumPackBuilder]::Crop($ncSrc, $ncCoords[$i][0] * $ncw, $ncCoords[$i][1] * $nch, $ncw, $nch)
    $clean = [PremiumPackBuilder]::RemoveBgFlood($cell, 32)
    $fit = [PremiumPackBuilder]::ResizeFit($clean, 128, 128, 10, $true)
    $gn.DrawImage($fit, $i * 128, 0, 128, 128)
}
$gn.Dispose()
$ncAtlas.Save("$root\public\assets\atlases\hero_necromancer_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
$skCell = [PremiumPackBuilder]::Crop($ncSrc, $ncw, $nch, $ncw, $nch)
$skFit = [PremiumPackBuilder]::ResizeFit([PremiumPackBuilder]::RemoveBgFlood($skCell, 32), 128, 128, 14, $true)
$skFit.Save("$root\public\assets\atlases\summon_skeleton_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved hero_necromancer_v01.png & summon_skeleton_v01.png"

# 5. Build Berserker Hero Atlas (512x128) cleanly extracted from berserker concept sheet parchment
$bkSrc = [PremiumPackBuilder]::LoadBitmap("$artDir\berserker_concept_sheet_1797603155539.jpg")
$bw = $bkSrc.Width; $bh = $bkSrc.Height
$bkAtlas = New-Object System.Drawing.Bitmap(512, 128, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gb = [System.Drawing.Graphics]::FromImage($bkAtlas)
# Regions (proportional to concept sheet): [idle center], [run top-right], [slash upper-right], [rage mid-right]
$bkRects = @(
    @([int]($bw*0.26), [int]($bh*0.16), [int]($bw*0.44), [int]($bh*0.76)),
    @([int]($bw*0.64), [int]($bh*0.07), [int]($bw*0.17), [int]($bh*0.28)),
    @([int]($bw*0.78), [int]($bh*0.14), [int]($bw*0.19), [int]($bh*0.26)),
    @([int]($bw*0.72), [int]($bh*0.42), [int]($bw*0.22), [int]($bh*0.30))
)
for ($i = 0; $i -lt 4; $i++) {
    $r = $bkRects[$i]
    $cell = [PremiumPackBuilder]::Crop($bkSrc, $r[0], $r[1], $r[2], $r[3])
    $clean = [PremiumPackBuilder]::RemoveBgFlood($cell, 34)
    $fit = [PremiumPackBuilder]::ResizeFit($clean, 128, 128, 10, $true)
    $gb.DrawImage($fit, $i * 128, 0, 128, 128)
}
$gb.Dispose()
$bkAtlas.Save("$root\public\assets\atlases\hero_berserker_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved hero_berserker_v01.png"

# 6. Build Premium Portraits Atlas (1280x256 = 5 portraits of 256x256: berserker, assassin, necromancer, frost, volt)
$portAtlas = New-Object System.Drawing.Bitmap(1280, 256, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gp = [System.Drawing.Graphics]::FromImage($portAtlas)
$asConcept = [PremiumPackBuilder]::LoadBitmap("$artDir\mythfall_assassin_concept_sheet_1797603165765.jpg")
$ncConcept = [PremiumPackBuilder]::LoadBitmap("$artDir\necromancer_concept_sheet_1797603162341.jpg")
$i42 = [PremiumPackBuilder]::LoadBitmap("$artDir\mythfall_icons_4x2_sheet_1797603525189.jpg")

# Inner portrait boxes from concept sheets (excluding ornate frame)
$pBers = [PremiumPackBuilder]::Crop($bkSrc, [int]($bkSrc.Width*0.068), [int]($bkSrc.Height*0.115), [int]($bkSrc.Width*0.205), [int]($bkSrc.Height*0.365))
$pAssa = [PremiumPackBuilder]::Crop($asConcept, [int]($asConcept.Width*0.068), [int]($asConcept.Height*0.305), [int]($asConcept.Width*0.206), [int]($asConcept.Height*0.365))
$pNecr = [PremiumPackBuilder]::Crop($ncConcept, [int]($ncConcept.Width*0.072), [int]($ncConcept.Height*0.305), [int]($ncConcept.Width*0.210), [int]($ncConcept.Height*0.370))
# Row 0 cols 0 & 1 of 4x2 sheet = Frost & Volt portraits
$pFros = [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.020), [int]($i42.Height*0.080), [int]($i42.Width*0.228), [int]($i42.Height*0.405))
$pVolt = [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.264), [int]($i42.Height*0.080), [int]($i42.Width*0.228), [int]($i42.Height*0.405))

$ports = @($pBers, $pAssa, $pNecr, $pFros, $pVolt)
for ($i = 0; $i -lt 5; $i++) {
    $gp.DrawImage([PremiumPackBuilder]::ResizeExact($ports[$i], 256, 256), $i * 256, 0, 256, 256)
}
$gp.Dispose()
$portAtlas.Save("$root\public\assets\portraits\ui_premium_portraits_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved ui_premium_portraits_v01.png"

# 7. Build Premium Icons Atlas (1024x384 = 8 cols x 3 rows of 128x128 = 24 icons)
# Row 0: 8 Frost attacks, Row 1: 8 Volt attacks, Row 2: 6 Hero kit + Frost emblem + Volt emblem
$fv = [PremiumPackBuilder]::LoadBitmap("$artDir\mythfall_frost_volt_icons_4x4_1797603533813.jpg")
$iconAtlas = New-Object System.Drawing.Bitmap(1024, 384, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gi = [System.Drawing.Graphics]::FromImage($iconAtlas)

# Slice 16 icons from 4x4 sheet (inset slightly to strip outer border)
$fw = $fv.Width / 4.0; $fh = $fv.Height / 4.0
for ($idx = 0; $idx -lt 16; $idx++) {
    $sr = [int][math]::Floor($idx / 4); $sc = $idx % 4
    $padX = [int]($fw * 0.045); $padY = [int]($fh * 0.045)
    $cell = [PremiumPackBuilder]::Crop($fv, [int]($sc * $fw) + $padX, [int]($sr * $fh) + $padY, [int]$fw - $padX*2, [int]$fh - $padY*2)
    $dr = [int][math]::Floor($idx / 8); $dc = $idx % 8
    $gi.DrawImage([PremiumPackBuilder]::ResizeExact($cell, 128, 128), $dc * 128, $dr * 128, 128, 128)
}

# Row 2: Berserker weapon/active, Assassin weapon/active, Necromancer weapon/active, Frost emblem, Volt emblem
$r2Icons = @(
    [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.020), [int]($i42.Height*0.515), [int]($i42.Width*0.228), [int]($i42.Height*0.405)), # Berserker axes
    [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.264), [int]($i42.Height*0.515), [int]($i42.Width*0.228), [int]($i42.Height*0.405)), # Berserker rage
    [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.508), [int]($i42.Height*0.515), [int]($i42.Width*0.228), [int]($i42.Height*0.405)), # Assassin daggers
    [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.752), [int]($i42.Height*0.515), [int]($i42.Width*0.228), [int]($i42.Height*0.405)), # Assassin dash
    [PremiumPackBuilder]::Crop($ncConcept, [int]($ncConcept.Width*0.748), [int]($ncConcept.Height*0.805), [int]($ncConcept.Width*0.075), [int]($ncConcept.Height*0.135)), # Necro grimoire
    [PremiumPackBuilder]::Crop($ncConcept, [int]($ncConcept.Width*0.841), [int]($ncConcept.Height*0.805), [int]($ncConcept.Width*0.075), [int]($ncConcept.Height*0.135)), # Necro army
    [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.508), [int]($i42.Height*0.080), [int]($i42.Width*0.228), [int]($i42.Height*0.405)), # Frost emblem
    [PremiumPackBuilder]::Crop($i42, [int]($i42.Width*0.752), [int]($i42.Height*0.080), [int]($i42.Width*0.228), [int]($i42.Height*0.405))  # Volt emblem
)
for ($c = 0; $c -lt 8; $c++) {
    $gi.DrawImage([PremiumPackBuilder]::ResizeExact($r2Icons[$c], 128, 128), $c * 128, 256, 128, 128)
}
$gi.Dispose()
$iconAtlas.Save("$root\public\assets\icons\ui_premium_pack_v01.png", [System.Drawing.Imaging.ImageFormat]::Png)
Write-Host "Saved ui_premium_pack_v01.png"
Write-Host "PREMIUM PACK BUILD COMPLETE!"
