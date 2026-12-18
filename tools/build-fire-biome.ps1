$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$srcDir = Join-Path $root 'assets/source/biomes/fire'
$procDir = Join-Path $root 'assets/processed/biomes/fire'
$pubTiles = Join-Path $root 'public/assets/tiles'
$pubAtlases = Join-Path $root 'public/assets/atlases'
[void][IO.Directory]::CreateDirectory($srcDir)
[void][IO.Directory]::CreateDirectory($procDir)
[void][IO.Directory]::CreateDirectory($pubTiles)
[void][IO.Directory]::CreateDirectory($pubAtlases)

$matSrc = Join-Path $srcDir 'fire_materials_source_v01.png'
$propSrc = Join-Path $srcDir 'fire_detail_props_source_v01.png'

# 1. Build 512x512 fire_materials_v01 (2x2 of 256x256: ground, path, basalt, lava)
$matNames = @('ground', 'path', 'basalt', 'lava')
$matBmp = [System.Drawing.Bitmap]::new($matSrc)
$matOut = [System.Drawing.Bitmap]::new(512, 512, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($matOut)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$matFrames = [ordered]@{}
$hw = [int]($matBmp.Width / 2)
$hh = [int]($matBmp.Height / 2)
for ($i = 0; $i -lt 4; $i++) {
    $c = $i % 2
    $r = [int][Math]::Floor($i / 2)
    $srcRect = [System.Drawing.Rectangle]::new($c * $hw + 8, $r * $hh + 8, $hw - 16, $hh - 16)
    $dstRect = [System.Drawing.Rectangle]::new($c * 256, $r * 256, 256, 256)
    $g.DrawImage($matBmp, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
    $matFrames[$matNames[$i]] = [ordered]@{ x = $c * 256; y = $r * 256; width = 256; height = 256 }
}
$g.Dispose()
$matBmp.Dispose()
$matProcPng = Join-Path $procDir 'fire_materials_v01.png'
$matOut.Save($matProcPng, [System.Drawing.Imaging.ImageFormat]::Png)
$matOut.Dispose()
Copy-Item -LiteralPath $matProcPng -Destination (Join-Path $pubTiles 'fire_materials_v01.png') -Force
$matMeta = [ordered]@{ image = 'fire_materials_v01.png'; width = 512; height = 512; frames = $matFrames }
[IO.File]::WriteAllText((Join-Path $pubTiles 'fire_materials_v01.json'), ($matMeta | ConvertTo-Json -Depth 5) + [Environment]::NewLine)

# 2. Build 1024x512 fire_detail_props_v01 (4x2 of 256x256) with clean alpha-matte white removal & decontamination
$code = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;

public static class FirePropExtractorV2 {
    public static void ExtractGrid(string srcPath, string outPng, int cols, int rows, int cellSize, int pad) {
        using (var src = new Bitmap(srcPath)) {
            int cw = src.Width / cols;
            int ch = src.Height / rows;
            using (var atlas = new Bitmap(cols * cellSize, rows * cellSize, PixelFormat.Format32bppArgb)) {
                using (var g = Graphics.FromImage(atlas)) {
                    g.Clear(Color.Transparent);
                    g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                    g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
                    g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;

                    for (int r = 0; r < rows; r++) {
                        for (int c = 0; c < cols; c++) {
                            int x0 = c * cw;
                            int y0 = r * ch;
                            using (var cell = new Bitmap(cw, ch, PixelFormat.Format32bppArgb)) {
                                using (var cg = Graphics.FromImage(cell)) {
                                    cg.DrawImage(src, new Rectangle(0, 0, cw, ch), new Rectangle(x0, y0, cw, ch), GraphicsUnit.Pixel);
                                }
                                bool isForge = (r == 0 && c == 0);
                                bool isArch = (r == 0 && c == 1);
                                bool isBrazier = (r == 1 && c == 0);
                                CleanWhiteBackground(cell, isForge, isArch, isBrazier);
                                int minX = cw, minY = ch, maxX = -1, maxY = -1;
                                for (int y = 0; y < ch; y++) {
                                    for (int x = 0; x < cw; x++) {
                                        if (cell.GetPixel(x, y).A > 24) {
                                            if (x < minX) minX = x;
                                            if (y < minY) minY = y;
                                            if (x > maxX) maxX = x;
                                            if (y > maxY) maxY = y;
                                        }
                                    }
                                }
                                if (maxX < minX) continue;
                                int bw = maxX - minX + 1;
                                int bh = maxY - minY + 1;
                                float avail = cellSize - pad * 2;
                                float scale = Math.Min(avail / bw, avail / bh);
                                int dw = Math.Max(1, (int)Math.Round(bw * scale));
                                int dh = Math.Max(1, (int)Math.Round(bh * scale));
                                int dx = c * cellSize + (cellSize - dw) / 2;
                                int dy = r * cellSize + cellSize - pad - dh;
                                g.DrawImage(cell, new Rectangle(dx, dy, dw, dh), new Rectangle(minX, minY, bw, bh), GraphicsUnit.Pixel);
                            }
                        }
                    }
                }
                atlas.Save(outPng, ImageFormat.Png);
            }
        }
    }

    private static void CleanWhiteBackground(Bitmap bmp, bool isForge, bool isArch, bool isBrazier) {
        int w = bmp.Width, h = bmp.Height;
        bool[,] bg = new bool[w, h];
        var q = new Queue<int>();

        Func<Color, int, int, bool> isOuterBg = (p, x, y) => {
            int minC = Math.Min(p.R, Math.Min(p.G, p.B));
            int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
            int chroma = maxC - minC;
            int lum = (p.R * 30 + p.G * 59 + p.B * 11) / 100;
            // Standard near-white background + pale cream halo around flames
            if (minC >= 216 && chroma <= 36) return true;
            if (lum >= 228 && minC >= 198 && chroma <= 48) return true;
            // On the forge, strip all static painted smoke plumes right at both chimney rims
            if (isForge && ((y < (int)(h * 0.335)) || (y < (int)(h * 0.455) && x < (int)(w * 0.44)))) return true;
            // On the brazier, remove the cream-white glow around the flame while preserving saturated orange/gold fire
            if (isBrazier && y < (int)(h * 0.48) && minC >= 188 && chroma <= 68) return true;
            return false;
        };

        Action<int, int> tryEnqueue = (x, y) => {
            if (x < 0 || y < 0 || x >= w || y >= h || bg[x, y]) return;
            var p = bmp.GetPixel(x, y);
            if (isOuterBg(p, x, y)) {
                bg[x, y] = true;
                q.Enqueue(y * w + x);
            }
        };

        for (int x = 0; x < w; x++) { tryEnqueue(x, 0); tryEnqueue(x, h - 1); }
        for (int y = 0; y < h; y++) { tryEnqueue(0, y); tryEnqueue(w - 1, y); }

        while (q.Count > 0) {
            int pos = q.Dequeue();
            int x = pos % w, y = pos / w;
            bmp.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
            tryEnqueue(x - 1, y); tryEnqueue(x + 1, y);
            tryEnqueue(x, y - 1); tryEnqueue(x, y + 1);
        }

        // Stage 2: Remove enclosed trapped white pockets (skip solid stone arch so bright stone highlights stay intact)
        if (!isArch) {
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    if (bg[x, y]) continue;
                    var p = bmp.GetPixel(x, y);
                    int minC = Math.Min(p.R, Math.Min(p.G, p.B));
                    int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
                    if (minC >= 226 && (maxC - minC) <= 22) {
                        bg[x, y] = true;
                        bmp.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                    }
                }
            }
        }

        // Stage 3: 3-pass edge fringe decontamination (unmultiply against white so ZERO white halo remains)
        for (int pass = 0; pass < 3; pass++) {
            var toModify = new List<Tuple<int, int, Color>>();
            var newlyBg = new List<Tuple<int, int>>();
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    if (bg[x, y]) continue;
                    bool touchesBg = bg[x - 1, y] || bg[x + 1, y] || bg[x, y - 1] || bg[x, y + 1]
                        || bg[x - 1, y - 1] || bg[x + 1, y - 1] || bg[x - 1, y + 1] || bg[x + 1, y + 1];
                    if (!touchesBg) continue;
                    var p = bmp.GetPixel(x, y);
                    int minC = Math.Min(p.R, Math.Min(p.G, p.B));
                    int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
                    int chroma = maxC - minC;
                    int lum = (p.R * 30 + p.G * 59 + p.B * 11) / 100;

                    // Soft warm flame fringe on brazier -> turn into clean translucent orange glow
                    if (isBrazier && y < (int)(h * 0.48) && minC >= 145 && p.R > p.B + 18) {
                        float alphaF = Math.Max(0f, Math.Min(1f, (230f - minC) / 95f));
                        int a = (int)Math.Round(alphaF * 255f);
                        if (a < 18) { newlyBg.Add(Tuple.Create(x, y)); }
                        else {
                            int nr = Math.Min(255, (int)Math.Round(255 - (255 - p.R) / Math.Max(0.25f, alphaF)));
                            int ng = Math.Max(0, Math.Min(255, (int)Math.Round(255 - (255 - p.G) / Math.Max(0.25f, alphaF))));
                            int nb = Math.Max(0, Math.Min(255, (int)Math.Round(255 - (255 - p.B) / Math.Max(0.25f, alphaF))));
                            toModify.Add(Tuple.Create(x, y, Color.FromArgb(a, nr, ng, nb)));
                        }
                        continue;
                    }

                    // Neutral / low-chroma white anti-aliasing fringe
                    if (lum >= 165 && chroma <= 34) {
                        float alphaF = Math.Max(0f, Math.Min(1f, (222f - lum) / 72f));
                        int a = (int)Math.Round(alphaF * 255f);
                        if (a < 22) {
                            newlyBg.Add(Tuple.Create(x, y));
                        } else {
                            // Decontaminate RGB from white matte
                            int nr = Math.Max(0, Math.Min(255, (int)Math.Round((p.R - 255f * (1f - alphaF)) / alphaF)));
                            int ng = Math.Max(0, Math.Min(255, (int)Math.Round((p.G - 255f * (1f - alphaF)) / alphaF)));
                            int nb = Math.Max(0, Math.Min(255, (int)Math.Round((p.B - 255f * (1f - alphaF)) / alphaF)));
                            toModify.Add(Tuple.Create(x, y, Color.FromArgb(a, nr, ng, nb)));
                        }
                    }
                }
            }
            foreach (var t in newlyBg) { bg[t.Item1, t.Item2] = true; bmp.SetPixel(t.Item1, t.Item2, Color.FromArgb(0, 0, 0, 0)); }
            foreach (var m in toModify) { bmp.SetPixel(m.Item1, m.Item2, m.Item3); }
        }

        // Stage 4: Remove tiny stray disconnected specks (< 28 pixels)
        bool[,] seen = new bool[w, h];
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if (seen[x, y] || bmp.GetPixel(x, y).A < 20) continue;
                var comp = new List<int>();
                var cq = new Queue<int>();
                seen[x, y] = true;
                cq.Enqueue(y * w + x);
                while (cq.Count > 0) {
                    int pos = cq.Dequeue();
                    comp.Add(pos);
                    int cx = pos % w, cy = pos / w;
                    for (int dy = -1; dy <= 1; dy++) {
                        for (int dx = -1; dx <= 1; dx++) {
                            int nx = cx + dx, ny = cy + dy;
                            if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[nx, ny]) continue;
                            if (bmp.GetPixel(nx, ny).A >= 20) {
                                seen[nx, ny] = true;
                                cq.Enqueue(ny * w + nx);
                            }
                        }
                    }
                }
                if (comp.Count < 28) {
                    foreach (int pos in comp) bmp.SetPixel(pos % w, pos / w, Color.FromArgb(0, 0, 0, 0));
                }
            }
        }
    }
}
'@

if (-not ('FirePropExtractorV2' -as [type])) {
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

$propProcPng = Join-Path $procDir 'fire_detail_props_v01.png'
[FirePropExtractorV2]::ExtractGrid($propSrc, $propProcPng, 4, 2, 256, 12)
Copy-Item -LiteralPath $propProcPng -Destination (Join-Path $pubAtlases 'fire_detail_props_v01.png') -Force

$propNames = @('forge', 'arch', 'crystalCluster', 'basaltSpire', 'brazier', 'charredTree', 'bannerPillar', 'fireBush')
$propFrames = [ordered]@{}
for ($i = 0; $i -lt $propNames.Count; $i++) {
    $c = $i % 4
    $r = [int][Math]::Floor($i / 4)
    $propFrames[$propNames[$i]] = [ordered]@{
        x = $c * 256
        y = $r * 256
        width = 256
        height = 256
        pivot = [ordered]@{ x = 128; y = 236 }
    }
}
$propMeta = [ordered]@{
    image = 'fire_detail_props_v01.png'
    width = 1024
    height = 512
    pivot = [ordered]@{ x = 128; y = 236 }
    frames = $propFrames
}
[IO.File]::WriteAllText((Join-Path $pubAtlases 'fire_detail_props_v01.json'), ($propMeta | ConvertTo-Json -Depth 6) + [Environment]::NewLine)
Write-Output 'Built fire_materials_v01 and fire_detail_props_v01'
