$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$srcDir = Join-Path $root 'assets/source/ui/icons_v02'
$pubIcons = Join-Path $root 'public/assets/icons'
[void][IO.Directory]::CreateDirectory($srcDir)

$artSrc = 'C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db\rpg_ui_icons_4x4_spritesheet_v2_1797591822693.jpg'
$localSrc = Join-Path $srcDir 'sheet_07_cartoon_controls_v03.jpg'
Copy-Item $artSrc $localSrc -Force

$code = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class CartoonUiIconPatcher {
    public static Dictionary<string, Bitmap> ExtractTransparentGrid(string srcPath, int cols, int rows, string[] names, int outSize) {
        var result = new Dictionary<string, Bitmap>();
        using (var src = new Bitmap(srcPath)) {
            int cw = src.Width / cols, ch = src.Height / rows;
            for (int r = 0; r < rows; r++) {
                for (int c = 0; c < cols; c++) {
                    int idx = r * cols + c;
                    if (idx >= names.Length || string.IsNullOrEmpty(names[idx])) continue;
                    int x0 = c * cw, y0 = r * ch;
                    int w = (c == cols - 1) ? (src.Width - x0) : cw;
                    int h = (r == rows - 1) ? (src.Height - y0) : ch;
                    using (var cell = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                        using (var cg = Graphics.FromImage(cell)) {
                            cg.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x0, y0, w, h), GraphicsUnit.Pixel);
                        }
                        RemoveWhiteAndDecontaminate(cell);
                        int minX = w, minY = h, maxX = -1, maxY = -1;
                        for (int y = 0; y < h; y++) {
                            for (int x = 0; x < w; x++) {
                                if (cell.GetPixel(x, y).A > 28) {
                                    if (x < minX) minX = x;
                                    if (y < minY) minY = y;
                                    if (x > maxX) maxX = x;
                                    if (y > maxY) maxY = y;
                                }
                            }
                        }
                        var tile = new Bitmap(outSize, outSize, PixelFormat.Format32bppArgb);
                        using (var g = Graphics.FromImage(tile)) {
                            g.Clear(Color.Transparent);
                            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            g.SmoothingMode = SmoothingMode.HighQuality;
                            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                            if (maxX >= minX) {
                                int bw = maxX - minX + 1, bh = maxY - minY + 1;
                                float avail = outSize - 10;
                                float scale = Math.Min(avail / bw, avail / bh);
                                int dw = Math.Max(1, (int)Math.Round(bw * scale));
                                int dh = Math.Max(1, (int)Math.Round(bh * scale));
                                int dx = (outSize - dw) / 2;
                                int dy = (outSize - dh) / 2;
                                g.DrawImage(cell, new Rectangle(dx, dy, dw, dh), new Rectangle(minX, minY, bw, bh), GraphicsUnit.Pixel);
                            }
                        }
                        result[names[idx]] = tile;
                    }
                }
            }
        }
        return result;
    }

    private static void RemoveWhiteAndDecontaminate(Bitmap bmp) {
        int w = bmp.Width, h = bmp.Height;
        bool[,] bg = new bool[w, h];
        var q = new Queue<int>();
        Action<int, int> tryEnq = (x, y) => {
            if (x < 0 || y < 0 || x >= w || y >= h || bg[x, y]) return;
            var p = bmp.GetPixel(x, y);
            int minC = Math.Min(p.R, Math.Min(p.G, p.B));
            int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
            if (minC >= 224 && (maxC - minC) <= 28) {
                bg[x, y] = true;
                q.Enqueue(y * w + x);
            }
        };
        for (int x = 0; x < w; x++) { tryEnq(x, 0); tryEnq(x, h - 1); }
        for (int y = 0; y < h; y++) { tryEnq(0, y); tryEnq(w - 1, y); }
        while (q.Count > 0) {
            int pos = q.Dequeue();
            int x = pos % w, y = pos / w;
            bmp.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
            tryEnq(x - 1, y); tryEnq(x + 1, y); tryEnq(x, y - 1); tryEnq(x, y + 1);
        }
        // 2-pass white fringe decontamination
        for (int pass = 0; pass < 2; pass++) {
            var mods = new List<Tuple<int, int, Color>>();
            var nbg = new List<Tuple<int, int>>();
            for (int y = 1; y < h - 1; y++) {
                for (int x = 1; x < w - 1; x++) {
                    if (bg[x, y]) continue;
                    if (!(bg[x - 1, y] || bg[x + 1, y] || bg[x, y - 1] || bg[x, y + 1])) continue;
                    var p = bmp.GetPixel(x, y);
                    int minC = Math.Min(p.R, Math.Min(p.G, p.B));
                    int maxC = Math.Max(p.R, Math.Max(p.G, p.B));
                    int lum = (p.R * 30 + p.G * 59 + p.B * 11) / 100;
                    if (lum >= 165 && (maxC - minC) <= 36) {
                        float aF = Math.Max(0f, Math.Min(1f, (226f - lum) / 72f));
                        int a = (int)Math.Round(aF * 255f);
                        if (a < 22) nbg.Add(Tuple.Create(x, y));
                        else {
                            int nr = Math.Max(0, Math.Min(255, (int)Math.Round((p.R - 255f * (1f - aF)) / aF)));
                            int ng = Math.Max(0, Math.Min(255, (int)Math.Round((p.G - 255f * (1f - aF)) / aF)));
                            int nb = Math.Max(0, Math.Min(255, (int)Math.Round((p.B - 255f * (1f - aF)) / aF)));
                            mods.Add(Tuple.Create(x, y, Color.FromArgb(a, nr, ng, nb)));
                        }
                    }
                }
            }
            foreach (var t in nbg) { bg[t.Item1, t.Item2] = true; bmp.SetPixel(t.Item1, t.Item2, Color.FromArgb(0, 0, 0, 0)); }
            foreach (var m in mods) bmp.SetPixel(m.Item1, m.Item2, m.Item3);
        }
    }

    public static void PatchAtlas(string atlasPng, Dictionary<string, int[]> frames, Dictionary<string, Bitmap> patches) {
        Bitmap copy;
        using (var orig = new Bitmap(atlasPng)) {
            copy = new Bitmap(orig.Width, orig.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(copy)) {
                g.DrawImage(orig, 0, 0, orig.Width, orig.Height);
                g.CompositingMode = CompositingMode.SourceCopy;
                foreach (var kv in patches) {
                    if (!frames.ContainsKey(kv.Key)) continue;
                    var r = frames[kv.Key];
                    g.DrawImage(kv.Value, new Rectangle(r[0], r[1], r[2], r[3]));
                }
            }
        }
        copy.Save(atlasPng, ImageFormat.Png);
        copy.Dispose();
    }
}
'@

if (-not ('CartoonUiIconPatcher' -as [type])) {
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
}

$names = @(
    'play','pause','upgrades','back',
    'reroll_free','reroll_rewarded','reroll_meta','reward_double',
    'revive','revive_rewarded','chest','quit',
    'success','cancel','kills','gold'
)
$patches = [CartoonUiIconPatcher]::ExtractTransparentGrid($localSrc, 4, 4, $names, 128)

$jsonPath = Join-Path $pubIcons 'ui_icons_prototype_v01.json'
$meta = Get-Content $jsonPath -Raw | ConvertFrom-Json
$frames = New-Object 'System.Collections.Generic.Dictionary[string, int[]]'
foreach ($prop in $meta.frames.PSObject.Properties) {
    $f = $prop.Value
    $frames[$prop.Name] = [int[]]@($f.x, $f.y, $f.width, $f.height)
}
[CartoonUiIconPatcher]::PatchAtlas((Join-Path $pubIcons 'ui_icons_prototype_v01.png'), $frames, $patches)
Write-Host "Patched 16 cartoon transparent UI icons into ui_icons_prototype_v01.png"
