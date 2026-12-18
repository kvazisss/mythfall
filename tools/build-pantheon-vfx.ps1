$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$srcDir = Join-Path $root 'assets/source/vfx'
$pubDir = Join-Path $root 'public/assets/atlases'
[void][IO.Directory]::CreateDirectory($srcDir)
[void][IO.Directory]::CreateDirectory($pubDir)

$artDir = 'C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db'

$copies = @(
    @('ignis_spectral_phantom_vfx_1797544435552.jpg', 'god_phantom_ignis_v01.jpg'),
    @('terra_goddess_phantom_vfx_1797544438169.jpg', 'god_phantom_terra_v01.jpg'),
    @('zephyr_wind_god_sprite_1797544441322.jpg', 'god_phantom_zephyr_v01.jpg'),
    @('fire_magic_vfx_sheet_1797544441578.jpg', 'ignis_vfx_sheet_1_v01.jpg'),
    @('fire_vfx_2x2_spritesheet_v2_1797544487737.jpg', 'ignis_vfx_sheet_2_v01.jpg'),
    @('earth_magic_vfx_sheet_1797544471229.jpg', 'terra_vfx_sheet_1_v01.jpg'),
    @('earth_magic_vfx_2x2_1797544484537.jpg', 'terra_vfx_sheet_2_v01.jpg'),
    @('wind_magic_vfx_sheet_1797544475940.jpg', 'zephyr_vfx_sheet_1_v01.jpg'),
    @('wind_vfx_2x2_spritesheet_1797544474605.jpg', 'zephyr_vfx_sheet_2_v01.jpg')
)
foreach ($c in $copies) {
    Copy-Item (Join-Path $artDir $c[0]) (Join-Path $srcDir $c[1]) -Force
}

$code = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class PantheonVfxAtlasBuilder {
    public static Bitmap ExtractBlackMatte(Bitmap src, Rectangle crop, int outSize, int pad, float blackCut, float fullAt) {
        using (var cell = new Bitmap(crop.Width, crop.Height, PixelFormat.Format32bppArgb)) {
            using (var cg = Graphics.FromImage(cell)) {
                cg.DrawImage(src, new Rectangle(0, 0, crop.Width, crop.Height), crop, GraphicsUnit.Pixel);
            }
            int w = cell.Width, h = cell.Height;
            int minX = w, minY = h, maxX = -1, maxY = -1;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    var p = cell.GetPixel(x, y);
                    int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
                    if (maxC <= blackCut) {
                        cell.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                        continue;
                    }
                    float norm = Math.Max(0f, Math.Min(1f, (maxC - blackCut) / (fullAt - blackCut)));
                    float aF = (float)Math.Pow(norm, 0.78);
                    int a = Math.Max(0, Math.Min(255, (int)Math.Round(aF * 255f)));
                    if (a < 6) {
                        cell.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                        continue;
                    }
                    float inv = 1f / Math.Max(0.22f, aF);
                    int nr = Math.Min(255, (int)Math.Round(p.R * inv));
                    int ng = Math.Min(255, (int)Math.Round(p.G * inv));
                    int nb = Math.Min(255, (int)Math.Round(p.B * inv));
                    cell.SetPixel(x, y, Color.FromArgb(a, nr, ng, nb));
                    if (a > 24) {
                        if (x < minX) minX = x;
                        if (y < minY) minY = y;
                        if (x > maxX) maxX = x;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            var dst = new Bitmap(outSize, outSize, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(dst)) {
                g.Clear(Color.Transparent);
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.SmoothingMode = SmoothingMode.HighQuality;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                if (maxX >= minX) {
                    int bw = maxX - minX + 1, bh = maxY - minY + 1;
                    float avail = outSize - pad * 2;
                    float scale = Math.Min(avail / bw, avail / bh);
                    int dw = Math.Max(1, (int)Math.Round(bw * scale));
                    int dh = Math.Max(1, (int)Math.Round(bh * scale));
                    int dx = (outSize - dw) / 2;
                    int dy = (outSize - dh) / 2;
                    g.DrawImage(cell, new Rectangle(dx, dy, dw, dh), new Rectangle(minX, minY, bw, bh), GraphicsUnit.Pixel);
                }
            }
            return dst;
        }
    }

    public static void BuildGod(string phantomSrc, string sheet1Src, string sheet2Src, string phantomOut, string atlasOut) {
        using (var pb = new Bitmap(phantomSrc))
        using (var cleanPhantom = ExtractBlackMatte(pb, new Rectangle(0, 0, pb.Width, pb.Height), 384, 8, 12f, 124f)) {
            cleanPhantom.Save(phantomOut, ImageFormat.Png);
        }

        using (var s1 = new Bitmap(sheet1Src))
        using (var s2 = new Bitmap(sheet2Src))
        using (var atlas = new Bitmap(1024, 512, PixelFormat.Format32bppArgb))
        using (var g = Graphics.FromImage(atlas)) {
            g.Clear(Color.Transparent);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            int w1 = s1.Width / 2, h1 = s1.Height / 2;
            int w2 = s2.Width / 2, h2 = s2.Height / 2;
            Rectangle[] r1 = {
                new Rectangle(0, 0, w1, h1),
                new Rectangle(w1, 0, w1, h1),
                new Rectangle(0, h1, w1, h1),
                new Rectangle(w1, h1, w1, h1),
            };
            Rectangle[] r2 = {
                new Rectangle(0, 0, w2, h2),
                new Rectangle(w2, 0, w2, h2),
                new Rectangle(0, h2, w2, h2),
                new Rectangle(w2, h2, w2, h2),
            };
            for (int i = 0; i < 4; i++) {
                using (var tile = ExtractBlackMatte(s1, r1[i], 256, 6, 12f, 118f)) {
                    g.DrawImage(tile, new Rectangle(i * 256, 0, 256, 256));
                }
                using (var tile = ExtractBlackMatte(s2, r2[i], 256, 6, 12f, 118f)) {
                    g.DrawImage(tile, new Rectangle(i * 256, 256, 256, 256));
                }
            }
            atlas.Save(atlasOut, ImageFormat.Png);
        }
    }
}
'@

if (-not ('PantheonVfxAtlasBuilder' -as [type])) {
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

foreach ($god in @('ignis', 'terra', 'zephyr')) {
    [PantheonVfxAtlasBuilder]::BuildGod(
        (Join-Path $srcDir "god_phantom_${god}_v01.jpg"),
        (Join-Path $srcDir "${god}_vfx_sheet_1_v01.jpg"),
        (Join-Path $srcDir "${god}_vfx_sheet_2_v01.jpg"),
        (Join-Path $pubDir "god_phantom_${god}_v01.png"),
        (Join-Path $pubDir "${god}_vfx_v01.png")
    )
    Write-Host "Built god_phantom_${god}_v01.png and ${god}_vfx_v01.png"
}
