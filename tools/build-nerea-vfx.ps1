$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$srcDir = Join-Path $root 'assets/source/vfx'
$pubDir = Join-Path $root 'public/assets/atlases'
[void][IO.Directory]::CreateDirectory($srcDir)
[void][IO.Directory]::CreateDirectory($pubDir)

$artDir = 'C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db'
Copy-Item (Join-Path $artDir 'god_phantom_nerea_v01_1797543834537.jpg') (Join-Path $srcDir 'god_phantom_nerea_v01.jpg') -Force
Copy-Item (Join-Path $artDir 'nerea_vfx_sheet_v01_1797543839285.jpg') (Join-Path $srcDir 'nerea_vfx_sheet_v01.jpg') -Force
Copy-Item (Join-Path $artDir 'nerea_vfx_sheet_2_v01_fixed_1797543940527.jpg') (Join-Path $srcDir 'nerea_vfx_sheet_2_v01.jpg') -Force

$code = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class BlackMatteVfxBuilder {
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
                    // Smooth power curve preserves rich glowing semi-transparent mist while keeping solid cores crisp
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

    public static void BuildAll(string phantomSrc, string sheet1Src, string sheet2Src, string phantomOut, string atlasOut) {
        using (var pb = new Bitmap(phantomSrc))
        using (var cleanPhantom = ExtractBlackMatte(pb, new Rectangle(0, 0, pb.Width, pb.Height), 384, 8, 12f, 128f)) {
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
            // Row 0: splash, whirlpool, wave, geyser
            Rectangle[] r1 = {
                new Rectangle(0, 0, w1, h1),
                new Rectangle(w1, 0, w1, h1),
                new Rectangle(0, h1, w1, h1),
                new Rectangle(w1, h1, w1, h1),
            };
            // Row 1: elemental, whip, blade, cloud
            Rectangle[] r2 = {
                new Rectangle(0, 0, w2, h2),
                new Rectangle(w2, 0, w2, h2),
                new Rectangle(0, h2, w2, h2),
                new Rectangle(w2, h2, w2, h2),
            };
            for (int i = 0; i < 4; i++) {
                using (var tile = ExtractBlackMatte(s1, r1[i], 256, 6, 12f, 120f)) {
                    g.DrawImage(tile, new Rectangle(i * 256, 0, 256, 256));
                }
                using (var tile = ExtractBlackMatte(s2, r2[i], 256, 6, 12f, 120f)) {
                    g.DrawImage(tile, new Rectangle(i * 256, 256, 256, 256));
                }
            }
            atlas.Save(atlasOut, ImageFormat.Png);
        }
    }
}
'@

if (-not ('BlackMatteVfxBuilder' -as [type])) {
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

[BlackMatteVfxBuilder]::BuildAll(
    (Join-Path $srcDir 'god_phantom_nerea_v01.jpg'),
    (Join-Path $srcDir 'nerea_vfx_sheet_v01.jpg'),
    (Join-Path $srcDir 'nerea_vfx_sheet_2_v01.jpg'),
    (Join-Path $pubDir 'god_phantom_nerea_v01.png'),
    (Join-Path $pubDir 'nerea_vfx_v01.png')
)
Write-Host 'Built god_phantom_nerea_v01.png and nerea_vfx_v01.png'
