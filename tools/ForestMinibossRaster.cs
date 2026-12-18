using System;
using System.Drawing;
using System.Drawing.Drawing2D;

public static class ForestMinibossRaster
{
    const int Cell = 256;
    const int PivotX = 128;
    const int PivotY = 216;

    static int Channel(double value) => (int)Math.Clamp(Math.Round(value), 0, 255);

    static Rectangle Recolor(Bitmap art, bool slime)
    {
        int left = art.Width, right = -1, top = art.Height, bottom = -1;
        for (int y = 0; y < art.Height; y++)
        for (int x = 0; x < art.Width; x++)
        {
            Color c = art.GetPixel(x, y);
            if (c.A >= 32)
            {
                left = Math.Min(x, left); right = Math.Max(x, right);
                top = Math.Min(y, top); bottom = Math.Max(y, bottom);
            }
            if (c.A == 0) continue;

            if (slime)
                art.SetPixel(x, y, Color.FromArgb(c.A, Channel(c.R * .64), Channel(c.G * .91 + c.B * .08),
                    Channel(c.B * .86 + c.G * .36)));
            else if (c.B > c.R && c.B >= c.G)
                art.SetPixel(x, y, Color.FromArgb(c.A, Channel(c.R * .73 + 10), Channel(c.G * .78 + 5),
                    Channel(c.B * .85 + 2)));
        }
        if (right < 0) throw new InvalidOperationException("Empty forest miniboss donor frame.");
        return Rectangle.FromLTRB(left, top, right + 1, bottom + 1);
    }

    static PointF[] Points(params float[] coordinates)
    {
        var points = new PointF[coordinates.Length / 2];
        for (int i = 0; i < points.Length; i++)
            points[i] = new PointF(coordinates[2 * i], coordinates[2 * i + 1]);
        return points;
    }

    static void Fill(Graphics g, Color color, params float[] coordinates)
    {
        using var brush = new SolidBrush(color);
        g.FillPolygon(brush, Points(coordinates));
    }

    static void Crown(Graphics g, float x, float y, string direction)
    {
        var state = g.Save();
        g.TranslateTransform(x, y);
        if (direction == "W") g.ScaleTransform(-1, 1);
        if (direction == "E" || direction == "W")
        {
            using var perspective = new Matrix(.90f, -.06f, .20f, 1f, 0f, 0f);
            g.MultiplyTransform(perspective);
        }

        PointF[] rim = Points(-32,-22, -19,-16, -12,-25, -5,-21, 0,-33, 7,-21,
            15,-25, 21,-16, 32,-22, 27,3, 18,9, -18,9, -27,3);
        using var gold = new LinearGradientBrush(new RectangleF(-33, -34, 66, 45),
            Color.FromArgb(255, 229, 140), Color.FromArgb(166, 80, 35), LinearGradientMode.Vertical);
        using var outline = new Pen(Color.FromArgb(59, 33, 31), 3f) { LineJoin = LineJoin.Round };
        g.FillPolygon(gold, rim);
        g.DrawPolygon(outline, rim);
        Fill(g, Color.FromArgb(137, 67, 34), -26,-3, -12,0, 12,0, 26,-3, 24,3, 16,7, -16,7, -24,3);
        Fill(g, Color.FromArgb(255, 226, 126), -28,-18, -19,-13, -11,-21, -6,-17, 0,-29,
            2,-25, -4,-12, -12,-15, -20,-9, -25,-12);

        if (direction != "N")
        {
            PointF[] stone = Points(0,-18, 8,-11, 6,-2, 0,2, -6,-2, -8,-11);
            using var emerald = new SolidBrush(Color.FromArgb(30, 116, 95));
            g.FillPolygon(emerald, stone);
            g.DrawPolygon(outline, stone);
            Fill(g, Color.FromArgb(131, 242, 188), 0,-15, 5,-10, 0,-5, -4,-9);
        }
        using var stud = new SolidBrush(Color.FromArgb(255, 226, 145));
        g.FillEllipse(stud, -21, -7, 5, 5);
        g.FillEllipse(stud, 16, -7, 5, 5);
        g.Restore(state);
    }

    static void AlphaMane(Graphics g, Rectangle art, string direction)
    {
        var state = g.Save();
        bool profile = direction == "E";
        g.TranslateTransform(profile ? art.Right - 34 : art.Left + art.Width / 2f, art.Top + (profile ? 13 : 24));
        PointF[] mane = profile
            ? Points(-20,-8, -15,-10, -20,-15, -8,-11, -10,-17, 1,-14, 5,-10, 11,-12,
                16,-7, 12,-3, 16,1, 11,4, 12,9, 5,8, 3,14, -2,10, -11,15, -8,8, -17,11, -14,4, -22,5, -17,0)
            : Points(-16,-9, -12,-10, -10,-14, -5,-12, 0,-16, 5,-12, 10,-14, 12,-10,
                16,-9, 13,-4, 18,1, 13,3, 15,8, 9,7, 8,14, 3,10, 0,14, -3,10, -8,14, -9,7, -15,8, -13,3, -18,1, -13,-4);
        using var coat = new LinearGradientBrush(new RectangleF(-24, -18, 48, 34),
            Color.FromArgb(135, 136, 154), Color.FromArgb(55, 60, 83), LinearGradientMode.Vertical);
        using var contour = new Pen(Color.FromArgb(39, 39, 56), 1.4f) { LineJoin = LineJoin.Round };
        g.FillPolygon(coat, mane);
        g.DrawPolygon(contour, mane);
        if (profile)
        {
            Fill(g, Color.FromArgb(155, 154, 168), -18,-13, -7,-10, -7,-13, 4,-6, 2,-2, -4,-5, -3,-1, -11,-5, -10,-7);
            Fill(g, Color.FromArgb(120, 122, 145), -15,1, -7,-3, 1,2, -2,5, -9,7, -6,3);
            Fill(g, Color.FromArgb(151, 153, 170), 1,-12, 10,-8, 10,-5, 5,-5);
        }
        else
        {
            Fill(g, Color.FromArgb(169, 169, 182), -13,-8, -7,-9, -8,-4, -3,-6, -8,2, -12,2, -9,-2);
            Fill(g, Color.FromArgb(169, 169, 182), 13,-8, 7,-9, 8,-4, 3,-6, 8,2, 12,2, 9,-2);
            Fill(g, Color.FromArgb(132, 134, 154), -4,-11, 0,-13, 4,-11, 0,-4);
        }
        g.Restore(state);
    }

    public static Bitmap FromDonor(Bitmap art, string kind, string direction)
    {
        bool slime = kind == "slime_king";
        Rectangle bounds = Recolor(art, slime);
        var output = ForestRaster.Canvas(Cell, Cell);
        using var g = ForestRaster.Painter(output);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        if (slime)
        {
            const float sx = 2.45f, sy = 2.15f;
            g.DrawImage(art, new RectangleF(PivotX - 64 * sx, PivotY - 108 * sy, art.Width * sx, art.Height * sy));
            float lean = direction == "E" ? 11 : direction == "W" ? -11 : 0;
            Crown(g, PivotX + lean, PivotY + (bounds.Top - 108) * sy + 13, direction);
            return output;
        }

        bool sideways = direction == "E" || direction == "W";
        float stretch = sideways ? 2.00f : 2.34f;
        const float height = 2.12f;
        var transform = g.Save();
        g.TranslateTransform(PivotX, PivotY);
        g.ScaleTransform(direction == "W" ? -stretch : stretch, height);
        g.TranslateTransform(-64, -108);
        if (!sideways) AlphaMane(g, bounds, direction);
        g.DrawImage(art, new Rectangle(0, 0, art.Width, art.Height));
        if (sideways) AlphaMane(g, bounds, "E");
        g.Restore(transform);
        return output;
    }

    public static Bitmap GroundedPoseFrame(ForestRaster.Pose pose, double scale, double sx, double sy, int dy, bool mirror, int cellSize = Cell)
    {
        var result = ForestRaster.Canvas(cellSize, cellSize);
        using var g = ForestRaster.Painter(result);
        float sizeRatio = cellSize / (float)Cell;
        float width = (float)(pose.Image.Width * scale * sx);
        float height = (float)(pose.Image.Height * scale * sy);
        float margin = 12 * sizeRatio;
        float x = Math.Clamp(PivotX * sizeRatio - width * (float)(mirror ? 1 - pose.Foot : pose.Foot),
            margin, cellSize - width - margin);
        float y = PivotY * sizeRatio + dy - height;
        PointF[] points = mirror ? Points(x + width,y, x,y, x + width,y + height)
            : Points(x,y, x + width,y, x,y + height);
        g.DrawImage(pose.Image, points, new Rectangle(0, 0, pose.Image.Width, pose.Image.Height), GraphicsUnit.Pixel);
        return result;
    }
}
