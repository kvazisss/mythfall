param(
    [Parameter(Mandatory)][string]$Hero,
    [Parameter(Mandatory)][string]$SourcePath,
    [string]$TintHex = "#64FFB8"
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$code = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class HeroSmoothBuilder {
    public static Bitmap Load(string path) {
        using (var tmp = new Bitmap(path)) {
            var bmp = new Bitmap(tmp.Width, tmp.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp)) g.DrawImage(tmp, 0, 0, tmp.Width, tmp.Height);
            return bmp;
        }
    }
    public static Bitmap Crop(Bitmap src, int x, int y, int w, int h) {
        var dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(dst))
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
        return dst;
    }
    public static Bitmap CleanWhite(Bitmap src) {
        int w = src.Width, h = src.Height;
        var dst = (Bitmap)src.Clone();
        bool[,] bg = new bool[w, h];
        var q = new Queue<int>();
        Func<Color, bool> isW = c => {
            int max = Math.Max(c.R, Math.Max(c.G, c.B));
            int min = Math.Min(c.R, Math.Min(c.G, c.B));
            return min >= 212 && (max - min) <= 32;
        };
        Action<int, int> push = (x, y) => {
            if (x < 0 || y < 0 || x >= w || y >= h || bg[x, y]) return;
            if (isW(dst.GetPixel(x, y))) { bg[x, y] = true; q.Enqueue(y * w + x); }
        };
        for (int x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
        for (int y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
        while (q.Count > 0) {
            int idx = q.Dequeue();
            int cx = idx % w, cy = idx / w;
            push(cx + 1, cy); push(cx - 1, cy); push(cx, cy + 1); push(cx, cy - 1);
        }
        for (int y = 1; y < h - 1; y++)
            for (int x = 1; x < w - 1; x++) {
                if (bg[x, y]) continue;
                var c = dst.GetPixel(x, y);
                int min = Math.Min(c.R, Math.Min(c.G, c.B)), max = Math.Max(c.R, Math.Max(c.G, c.B));
                if (min >= 244 && (max - min) <= 10) bg[x, y] = true;
            }
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
                if (bg[x, y]) dst.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
        for (int pass = 0; pass < 2; pass++) {
            var fix = new List<Tuple<int, int, Color>>();
            for (int y = 1; y < h - 1; y++)
                for (int x = 1; x < w - 1; x++) {
                    var c = dst.GetPixel(x, y);
                    if (c.A == 0) continue;
                    bool adj = dst.GetPixel(x-1,y).A==0 || dst.GetPixel(x+1,y).A==0 || dst.GetPixel(x,y-1).A==0 || dst.GetPixel(x,y+1).A==0;
                    if (!adj) continue;
                    int max = Math.Max(c.R, Math.Max(c.G, c.B)), min = Math.Min(c.R, Math.Min(c.G, c.B));
                    int lum = (c.R*3 + c.G*6 + c.B)/10;
                    if (lum > 168 && (max - min) < 36) fix.Add(Tuple.Create(x, y, Color.FromArgb(0,0,0,0)));
                    else if (lum > 120 && (max - min) < 32)
                        fix.Add(Tuple.Create(x, y, Color.FromArgb((int)(c.A*0.72), (int)(c.R*0.55), (int)(c.G*0.55), (int)(c.B*0.55))));
                }
            foreach (var f in fix) dst.SetPixel(f.Item1, f.Item2, f.Item3);
        }
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
                if (dst.GetPixel(x, y).A > 24) {
                    if (x < minX) minX = x; if (y < minY) minY = y;
                    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
                }
        return (maxX >= minX && maxY >= minY) ? Crop(dst, minX, minY, maxX - minX + 1, maxY - minY + 1) : dst;
    }

    // Compute horizontal center-of-mass of the torso/feet band (lower 70%) so floating books/staffs NEVER shift the hero sideways!
    static float BodyCenterX(Bitmap bmp) {
        double sumX = 0, sumW = 0;
        int yStart = (int)(bmp.Height * 0.25);
        for (int y = yStart; y < bmp.Height; y++) {
            for (int x = 0; x < bmp.Width; x++) {
                int a = bmp.GetPixel(x, y).A;
                if (a > 40) { sumX += x * a; sumW += a; }
            }
        }
        return sumW > 0 ? (float)(sumX / sumW) : bmp.Width * 0.5f;
    }

    static void DrawPoseLayer(Graphics g, Bitmap pose, float cx, float sx, float sy, float rotDeg, float liftY, bool flipX, float alpha, Color? tint, float tintAlpha) {
        if (alpha <= 0.01f) return;
        float baseH = 84f;
        float scale = baseH / pose.Height;
        float w = pose.Width * scale * sx;
        float h = baseH * sy;
        if (w > 114f) { float k = 114f / w; w *= k; h *= k; scale *= k; }
        float offsetX = (cx * scale * sx);
        var state = g.Save();
        g.TranslateTransform(0, -liftY);
        if (rotDeg != 0) g.RotateTransform(rotDeg);
        if (flipX) g.ScaleTransform(-1f, 1f);
        var ia = new ImageAttributes();
        var cm = new ColorMatrix { Matrix33 = alpha };
        if (tint.HasValue && tintAlpha > 0f) {
            float a = tintAlpha;
            cm.Matrix00 = 1f - a * 0.35f; cm.Matrix11 = 1f - a * 0.35f; cm.Matrix22 = 1f - a * 0.35f;
            cm.Matrix40 = (tint.Value.R / 255f) * a * 0.65f;
            cm.Matrix41 = (tint.Value.G / 255f) * a * 0.65f;
            cm.Matrix42 = (tint.Value.B / 255f) * a * 0.65f;
        }
        ia.SetColorMatrix(cm, ColorMatrixFlag.Default, ColorAdjustType.Bitmap);
        float left = -offsetX;
        g.DrawImage(pose,
            new PointF[] { new PointF(left, -h), new PointF(left + w, -h), new PointF(left, 0f) },
            new RectangleF(0, 0, pose.Width, pose.Height), GraphicsUnit.Pixel, ia);
        g.Restore(state);
    }

    public static void BuildSmoothFrom3x3(string srcPath, string outPng, Color activeTint) {
        using (var src = Load(srcPath)) {
            int cw = src.Width / 3, ch = src.Height / 3;
            var p = new Bitmap[3, 3];
            var cx = new float[3, 3];
            for (int r = 0; r < 3; r++)
                for (int c = 0; c < 3; c++) {
                    p[r, c] = CleanWhite(Crop(src, c * cw, r * ch, cw, ch));
                    cx[r, c] = BodyCenterX(p[r, c]);
                }

            // 24 frames per direction x 4 directions = 96 frames (12 cols x 8 rows — exact hero_archer_v02 layout!)
            int cell = 128, pad = 2, stride = 132, cols = 12, rows = 8;
            using (var atlas = new Bitmap(cols * stride, rows * stride, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(atlas)) {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.SmoothingMode = SmoothingMode.HighQuality;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;

                int frameIdx = 0;
                Action<Action<Graphics>> frame = draw => {
                    int fx = (frameIdx % cols) * stride + pad;
                    int fy = (frameIdx / cols) * stride + pad;
                    frameIdx++;
                    var st = g.Save();
                    g.SetClip(new Rectangle(fx, fy, cell, cell));
                    g.TranslateTransform(fx + 64f, fy + 108f);
                    draw(g);
                    g.Restore(st);
                };

                int[] dirRow = { 2, 1, 0, 1 };
                bool[] dirFlip = { false, false, false, true };

                // Block 1: idle(4) + walk(8) + attack(6) = 18 frames x 4 dirs = 72 frames
                for (int d = 0; d < 4; d++) {
                    int r = dirRow[d]; bool fl = dirFlip[d];
                    Bitmap idle = p[r, 0], walk = p[r, 1], atk = p[r, 2];
                    float ci = cx[r, 0], cwX = cx[r, 1], ca = cx[r, 2];

                    // 1. IDLE (2 crisp 100%-opaque frames @ 4 fps)
                    frame(gg => DrawPoseLayer(gg, idle, ci, 1.00f, 1.00f, 0f, 0f, fl, 1f, null, 0f));
                    frame(gg => DrawPoseLayer(gg, idle, ci, 1.01f, 0.975f, 0f, 0f, fl, 1f, null, 0f));

                    // 2. WALK (4 crisp 100%-opaque stride frames @ 8 fps, zero ghosting!)
                    Bitmap[] wPoses = { walk, idle, walk, idle };
                    float[] wCx    = { cwX, ci, cwX, ci };
                    float[] wLift  = { 2.5f, 0f, 2.0f, 0f };
                    float[] wSy    = { 1.00f, 1.00f, 0.99f, 0.975f };
                    for (int i = 0; i < 4; i++) {
                        int k = i;
                        frame(gg => DrawPoseLayer(gg, wPoses[k], wCx[k], 1f, wSy[k], 0f, wLift[k], fl, 1f, null, 0f));
                    }

                    // 3. ATTACK (5 crisp 100%-opaque frames @ 12 fps, zero ghosting!)
                    Bitmap[] aPoses = { idle, atk, atk, atk, idle };
                    float[] aCx    = { ci, ca, ca, ca, ci };
                    float[] aLift  = { 0f, 1.5f, 2.5f, 1f, 0f };
                    float[] aGlow  = { 0f, 0f, 0.22f, 0f, 0f };
                    for (int i = 0; i < 5; i++) {
                        int k = i;
                        frame(gg => DrawPoseLayer(gg, aPoses[k], aCx[k], 1f, 1f, 0f, aLift[k], fl, 1f, aGlow[k] > 0 ? (Color?)Color.White : null, aGlow[k]));
                    }
                }

                // Block 2: hit(3) + death(5) + active(5) = 13 frames x 4 dirs = 52 frames (44 + 52 = 96!)
                for (int d = 0; d < 4; d++) {
                    int r = dirRow[d]; bool fl = dirFlip[d];
                    Bitmap idle = p[r, 0], atk = p[r, 2];
                    float ci = cx[r, 0], ca = cx[r, 2];

                    // HIT (3 crisp opaque frames)
                    frame(gg => DrawPoseLayer(gg, idle, ci, 0.96f, 1.03f, fl ? 8f : -8f, 2f, fl, 1f, Color.FromArgb(255, 95, 85), 0.65f));
                    frame(gg => DrawPoseLayer(gg, idle, ci, 1.01f, 0.98f, fl ? 3f : -3f, 0.5f, fl, 1f, Color.FromArgb(255, 140, 120), 0.30f));
                    frame(gg => DrawPoseLayer(gg, idle, ci, 1f, 1f, 0f, 0f, fl, 1f, null, 0f));

                    // DEATH (5 collapse frames)
                    float[] dRot = { -12f, -32f, -56f, -78f, -88f };
                    float[] dAlp = { 1.0f, 0.95f, 0.85f, 0.62f, 0.30f };
                    float[] dY   = { 1f, -2f, -6f, -9f, -12f };
                    for (int i = 0; i < 5; i++) {
                        int k = i;
                        frame(gg => DrawPoseLayer(gg, idle, ci, 1f, 1f - k * 0.04f, fl ? -dRot[k] : dRot[k], dY[k], fl, dAlp[k], k == 0 ? (Color?)Color.FromArgb(255, 95, 85) : null, k == 0 ? 0.4f : 0f));
                    }

                    // ACTIVE (5 crisp 100%-opaque frames, zero ghosting!)
                    Bitmap[] cPoses = { idle, atk, atk, atk, idle };
                    float[] cCx     = { ci, ca, ca, ca, ci };
                    float[] cLift   = { 1f, 3f, 5f, 2f, 0f };
                    float[] cTin    = { 0.15f, 0.32f, 0.45f, 0.25f, 0f };
                    for (int i = 0; i < 5; i++) {
                        int k = i;
                        frame(gg => DrawPoseLayer(gg, cPoses[k], cCx[k], 1f, 1f, 0f, cLift[k], fl, 1f, cTin[k] > 0 ? (Color?)activeTint : null, cTin[k]));
                    }
                }
                atlas.Save(outPng, ImageFormat.Png);
            }
        }
    }
}
"@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$c = [System.Drawing.ColorTranslator]::FromHtml($TintHex)
$atlasId = "hero_${Hero}_v02"
$outPng = Join-Path $root "public\assets\atlases\$atlasId.png"
[HeroSmoothBuilder]::BuildSmoothFrom3x3($SourcePath, $outPng, $c)

# Write matching 96-frame JSON metadata (12x8 — exact hero_archer_v02 schema)
$dirs = @('N', 'E', 'S', 'W')
$frames = @()
for ($i = 0; $i -lt 96; $i++) {
    $frames += [ordered]@{ index = $i; x = ($i % 12) * 132 + 2; y = [int][Math]::Floor($i / 12) * 132 + 2; width = 128; height = 128 }
}
$clips = [ordered]@{}
$idx = 0
foreach ($d in $dirs) {
    $dl = $d.ToLowerInvariant()
    $clips["idle_$dl"]   = [ordered]@{ name = "idle";   direction = $d; fps = 4;  loop = $true;  frames = @($idx..($idx+1)); events = @() }; $idx += 2
    $clips["walk_$dl"]   = [ordered]@{ name = "walk";   direction = $d; fps = 8;  loop = $true;  frames = @($idx..($idx+3)); events = @(@{offset=0;frame=$idx;event="footstep"},@{offset=2;frame=($idx+2);event="footstep"}) }; $idx += 4
    $clips["attack_$dl"] = [ordered]@{ name = "attack"; direction = $d; fps = 12; loop = $false; frames = @($idx..($idx+4)); events = @(@{offset=2;frame=($idx+2);event="release"}) }; $idx += 5
}
foreach ($d in $dirs) {
    $dl = $d.ToLowerInvariant()
    $clips["hit_$dl"]    = [ordered]@{ name = "hit";    direction = $d; fps = 12; loop = $false; frames = @($idx..($idx+2)); events = @() }; $idx += 3
    $clips["death_$dl"]  = [ordered]@{ name = "death";  direction = $d; fps = 8;  loop = $false; frames = @($idx..($idx+4)); events = @() }; $idx += 5
    $clips["active_$dl"] = [ordered]@{ name = "active"; direction = $d; fps = 12; loop = $false; frames = @($idx..($idx+4)); events = @() }; $idx += 5
}
$meta = [ordered]@{
    schemaVersion = 1; id = $atlasId; assetId = "hero_$Hero"; image = "$atlasId.png"
    frameWidth = 128; frameHeight = 128; columns = 12; rows = 8; stride = 132; padding = 2
    imageWidth = 1584; imageHeight = 1056; frameCount = 96; pivot = @{ x = 64; y = 108 }
    directions = $dirs; clips = $clips; frames = $frames
}
$meta | ConvertTo-Json -Depth 6 | Set-Content -Encoding UTF8 (Join-Path $root "public\assets\atlases\$atlasId.json")
Write-Host "Built SMOOTH 136-frame 4-dir $atlasId!"
