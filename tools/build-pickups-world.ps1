$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$srcDir = Join-Path $root 'assets/source/pickups'
$procDir = Join-Path $root 'assets/processed/pickups'
$pubDir = Join-Path $root 'public/assets/atlases'
[void][IO.Directory]::CreateDirectory($srcDir)
[void][IO.Directory]::CreateDirectory($procDir)
[void][IO.Directory]::CreateDirectory($pubDir)

$sourcePng = Join-Path $srcDir 'shared_pickups_world_v01.png'
if (-not (Test-Path $sourcePng)) {
    throw "Missing source file: $sourcePng"
}

$code = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;

public static class SpriteExtractor {
    public static void ExtractGrid(string srcPath, string outPng, int cols, int rows, int cellSize, int pad, out int[] boxes) {
        using (var src = new Bitmap(srcPath)) {
            int cw = src.Width / cols;
            int ch = src.Height / rows;
            boxes = new int[cols * rows * 4];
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
                                RemoveWhiteBgFloodFill(cell, 238, 28);
                                int minX = cw, minY = ch, maxX = -1, maxY = -1;
                                for (int y = 0; y < ch; y++) {
                                    for (int x = 0; x < cw; x++) {
                                        if (cell.GetPixel(x, y).A > 20) {
                                            if (x < minX) minX = x;
                                            if (y < minY) minY = y;
                                            if (x > maxX) maxX = x;
                                            if (y > maxY) maxY = y;
                                        }
                                    }
                                }
                                int idx = (r * cols + c) * 4;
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
                                boxes[idx] = c * cellSize;
                                boxes[idx + 1] = r * cellSize;
                                boxes[idx + 2] = cellSize;
                                boxes[idx + 3] = cellSize;
                            }
                        }
                    }
                }
                atlas.Save(outPng, ImageFormat.Png);
            }
        }
    }

    private static void RemoveWhiteBgFloodFill(Bitmap bmp, int whiteThresh, int softRange) {
        int w = bmp.Width, h = bmp.Height;
        bool[,] visited = new bool[w, h];
        var q = new Queue<int>();
        Action<int, int> tryEnqueue = (x, y) => {
            if (x < 0 || y < 0 || x >= w || y >= h || visited[x, y]) return;
            var p = bmp.GetPixel(x, y);
            int minC = Math.Min(p.R, Math.Min(p.G, p.B));
            int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
            int lum = (p.R * 30 + p.G * 59 + p.B * 11) / 100;
            if ((minC >= 220 && (maxC - minC) <= 34) || (lum >= 232 && minC >= 204 && (maxC - minC) <= 44)) {
                visited[x, y] = true;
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

        // 2-pass edge fringe decontamination against white
        for (int pass = 0; pass < 2; pass++) {
            var toMod = new List<Tuple<int, int, Color>>();
            var newBg = new List<Tuple<int, int>>();
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    if (visited[x, y]) continue;
                    if (!(visited[x - 1, y] || visited[x + 1, y] || visited[x, y - 1] || visited[x, y + 1])) continue;
                    var p = bmp.GetPixel(x, y);
                    int minC = Math.Min(p.R, Math.Min(p.G, p.B));
                    int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
                    int lum = (p.R * 30 + p.G * 59 + p.B * 11) / 100;
                    if (lum >= 170 && (maxC - minC) <= 34) {
                        float alphaF = Math.Max(0f, Math.Min(1f, (224f - lum) / 68f));
                        int a = (int)Math.Round(alphaF * 255f);
                        if (a < 22) newBg.Add(Tuple.Create(x, y));
                        else {
                            int nr = Math.Max(0, Math.Min(255, (int)Math.Round((p.R - 255f * (1f - alphaF)) / alphaF)));
                            int ng = Math.Max(0, Math.Min(255, (int)Math.Round((p.G - 255f * (1f - alphaF)) / alphaF)));
                            int nb = Math.Max(0, Math.Min(255, (int)Math.Round((p.B - 255f * (1f - alphaF)) / alphaF)));
                            toMod.Add(Tuple.Create(x, y, Color.FromArgb(a, nr, ng, nb)));
                        }
                    }
                }
            }
            foreach (var t in newBg) { visited[t.Item1, t.Item2] = true; bmp.SetPixel(t.Item1, t.Item2, Color.FromArgb(0, 0, 0, 0)); }
            foreach (var m in toMod) bmp.SetPixel(m.Item1, m.Item2, m.Item3);
        }
    }
}
'@

if (-not ('SpriteExtractor' -as [type])) {
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

$outPng = Join-Path $procDir 'shared_pickups_world_v01.png'
$boxes = $null
[SpriteExtractor]::ExtractGrid($sourcePng, $outPng, 3, 2, 128, 10, [ref]$boxes)
Copy-Item -LiteralPath $outPng -Destination (Join-Path $pubDir 'shared_pickups_world_v01.png') -Force

$names = @('heart', 'magnet', 'hourglass', 'bomb', 'boots', 'rage')
$frames = [ordered]@{}
for ($i = 0; $i -lt $names.Count; $i++) {
    $frames[$names[$i]] = [ordered]@{
        x = $boxes[$i * 4]
        y = $boxes[$i * 4 + 1]
        width = $boxes[$i * 4 + 2]
        height = $boxes[$i * 4 + 3]
        pivot = [ordered]@{ x = 64; y = 114 }
    }
}
$meta = [ordered]@{
    image = 'shared_pickups_world_v01.png'
    width = 384
    height = 256
    pivot = [ordered]@{ x = 64; y = 114 }
    frames = $frames
}
[IO.File]::WriteAllText((Join-Path $pubDir 'shared_pickups_world_v01.json'), ($meta | ConvertTo-Json -Depth 6) + [Environment]::NewLine)
Write-Output 'Built shared_pickups_world_v01 atlas'
