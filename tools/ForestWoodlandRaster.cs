using System;
using System.Drawing;

public static class ForestWoodlandRaster
{
    const int Cell = 128;
    const double PivotX = 64;

    // Sample premultiplied color so transparent pixels do not darken moving contours.
    static Color Sample(Bitmap source, double x, double y)
    {
        int left = (int)Math.Floor(x), top = (int)Math.Floor(y);
        if (left < 0 || left >= source.Width - 1 || top < 0 || top >= source.Height - 1)
            return Color.Transparent;

        double u = x - left, v = y - top;
        var a = source.GetPixel(left, top);
        var b = source.GetPixel(left + 1, top);
        var c = source.GetPixel(left, top + 1);
        var d = source.GetPixel(left + 1, top + 1);
        double wa = a.A * (1 - u) * (1 - v), wb = b.A * u * (1 - v);
        double wc = c.A * (1 - u) * v, wd = d.A * u * v;
        double total = wa + wb + wc + wd;
        if (total < 0.5) return Color.Transparent;

        return Color.FromArgb((int)Math.Round(total),
            Blend(a.R, b.R, c.R, d.R, wa, wb, wc, wd, total),
            Blend(a.G, b.G, c.G, d.G, wa, wb, wc, wd, total),
            Blend(a.B, b.B, c.B, d.B, wa, wb, wc, wd, total));
    }

    static int Blend(int a, int b, int c, int d, double wa, double wb, double wc, double wd, double total)
        => (int)Math.Round((a * wa + b * wb + c * wc + d * wd) / total);

    public static Bitmap CombatFrame(Bitmap source, double width, double height, double dx, double dy,
        double lean, double opacity, double flash)
    {
        double unit = source.Width / (double)Cell;
        double ground = 108 * unit, center = PivotX * unit;
        var output = ForestRaster.Canvas(source.Width, source.Height);
        for (int y = 0; y < source.Height; y++)
        for (int x = 0; x < source.Width; x++)
        {
            double sy = ground + (y - ground - dy * unit) / height;
            double tilt = Math.Clamp((ground - sy) / (66 * unit), 0, 1) * lean;
            double sx = center + (x - center - dx * unit - tilt * unit) / width;
            var sample = Sample(source, sx, sy);
            int alpha = (int)Math.Round(sample.A * opacity);
            if (alpha == 0) continue;

            output.SetPixel(x, y, Color.FromArgb(alpha,
                (int)Math.Round(sample.R * (1 - flash) + 255 * flash),
                (int)Math.Round(sample.G * (1 - flash) + 240 * flash),
                (int)Math.Round(sample.B * (1 - flash) + 224 * flash)));
        }
        return output;
    }

    public static Bitmap GroundedFrame(Bitmap source, string kind, bool walking, string direction, int frame, int frameCount)
    {
        double phase = 2 * Math.PI * frame / frameCount;
        double swing = Math.Sin(phase), lift = Math.Abs(swing);
        double weight = (1 - Math.Cos(phase)) / 2;
        bool boar = kind == "boar";
        int facing = direction == "E" ? 1 : direction == "W" ? -1 : 0;
        double legTop = boar ? 80 : 89;
        double stride = boar ? 4.2 : 2.8;
        var output = ForestRaster.Canvas(Cell, Cell);
        for (int y = 0; y < Cell; y++)
        for (int x = 0; x < Cell; x++)
        {
            double legs = Math.Clamp((y - legTop) / (106 - legTop), 0, 1);
            double side = Math.Clamp((x - PivotX) / (boar ? 13 : 10), -1, 1);
            double upper = 1 - legs;
            double dx, dy;
            if (walking)
            {
                dx = legs * stride * (swing + .16 * weight) * (facing == 0 ? 0.21 : side)
                    + upper * facing * lift * (boar ? 1.6 : 0.8);
                dy = -upper * (lift * (boar ? 2.3 : 1.0) + .75 * weight)
                    - legs * Math.Max(0, swing * side * (facing < 0 ? -1 : 1)) * (boar ? 2.2 : 1.5);
            }
            else
            {
                dx = upper * swing * (boar ? .75 : 1.05) * side;
                dy = -upper * weight * (boar ? 1.7 : .98);
            }
            output.SetPixel(x, y, Sample(source, x - dx, y - dy));
        }
        return output;
    }

    public static Bitmap Animate(Bitmap source, string kind, bool walking, string direction, int frame, int frameCount)
    {
        double t = 2 * Math.PI * frame / frameCount;
        double swing = Math.Sin(t);
        double lift = (1 - Math.Cos(t)) / 2;
        int facing = direction == "E" ? 1 : direction == "W" ? -1 : 0;
        var output = ForestRaster.Canvas(Cell, Cell);
        for (int y = 4; y < Cell - 4; y++)
        for (int x = 4; x < Cell - 4; x++)
        {
            double dx = 0, dy = 0;
            double side = Math.Clamp((x - PivotX) / 7, -1, 1);
            switch (kind)
            {
                case "witch":
                    double boot = Math.Clamp((y - 91) / 12d, 0, 1);
                    double step = side * swing;
                    double cap = Math.Clamp((93 - y) / 54d, 0, 1);
                    dx = walking ? (0.75 * swing + facing * 3.2 * step) * boot + facing * cap : 0.9 * swing * cap;
                    dy = walking ? -3.4 * Math.Max(0, step) * boot - 1.15 * lift * (1 - boot) : -1.1 * lift * (1 - boot);
                    break;
                case "spirit":
                    double leaf = Math.Clamp((Math.Abs(x - PivotX) - 7) / 20, 0, 1);
                    dx = swing * leaf * 1.8 + (walking ? facing * 1.8 : 0);
                    dy = -lift * (walking ? 5 : 3) + leaf * side * swing * (walking ? 2.5 : 1.3);
                    break;
                case "fairy":
                    // Keep the body stable and sweep the outer wing silhouette.
                    double wing = Math.Clamp((Math.Abs(x - PivotX) - 7) / 24, 0, 1);
                    dx = -side * wing * lift * (walking ? 10 : 6) + (walking ? facing * 2 : 0);
                    dy = -wing * lift * (walking ? 7 : 4) + swing * (walking ? 2.5 : 1.5);
                    break;
                default:
                    throw new ArgumentOutOfRangeException(nameof(kind), kind, "Unknown woodland sprite.");
            }
            output.SetPixel(x, y, Sample(source, x - dx, y - dy));
        }
        return output;
    }
}
