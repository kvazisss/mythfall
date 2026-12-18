using System;
using System.Drawing;
using System.Drawing.Drawing2D;

public static class ForestEntEffects
{
    static Color Tint(int r, int g, int b, double opacity) =>
        Color.FromArgb((int)Math.Round(255 * opacity), r, g, b);

    static PointF[] Points(params float[] values)
    {
        var points = new PointF[values.Length / 2];
        for (int i = 0; i < points.Length; i++)
            points[i] = new PointF(values[2 * i], values[2 * i + 1]);
        return points;
    }

    static void Bark(Graphics g, PointF[] contour, double opacity)
    {
        using var shape = new GraphicsPath();
        shape.AddPolygon(contour);
        var bounds = shape.GetBounds();
        using var fill = new LinearGradientBrush(bounds, Tint(180, 118, 62, opacity),
            Tint(73, 42, 33, opacity), LinearGradientMode.Vertical);
        using var edge = new Pen(Tint(46, 34, 30, opacity), 3) { LineJoin = LineJoin.Round };
        g.FillPath(fill, shape);
        g.DrawPath(edge, shape);
    }

    static void Vein(Graphics g, double opacity, params float[] values)
    {
        using var ink = new Pen(Tint(228, 163, 86, opacity), 2)
            { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round };
        g.DrawLines(ink, Points(values));
    }

    public static void Roots(Graphics g, double growth, double opacity)
    {
        var state = g.Save();
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TranslateTransform(128, 128);
        g.ScaleTransform((float)growth, (float)growth);
        Bark(g, Points(-25,11, -11,-3, 5,-11, 17,-19, 39,-31, 57,-30, 45,-24,
            35,-21, 31,-15, 20,-9, 15,0, 3,8, -9,13), opacity*.86);
        Bark(g, Points(-33,13, -17,-2, 2,-2, 26,6, 42,10, 64,8, 77,15, 58,15,
            47,19, 32,18, 19,15, 2,12, -9,21), opacity);
        Bark(g, Points(-14,17, 0,11, 14,17, 23,26, 41,32, 54,40, 35,37, 17,34,
            8,25, 0,25, -10,29), opacity*.84);
        Vein(g,opacity*.82,-22,11,-11,4,0,5,21,11,35,13,49,14,61,13);
        Vein(g,opacity*.70,2,1,16,-9,18,-15,32,-21,44,-26);
        Vein(g,opacity*.65,0,19,11,21,22,30,34,32);
        g.Restore(state);
    }

    static void Spike(Graphics g, float x, float y, float width, float height, float lean, double opacity)
    {
        var state = g.Save();
        g.TranslateTransform(x,y);
        Bark(g, Points(-width/2,0, -width*.38f,-height*.30f, -width*.22f+lean,-height*.65f,
            lean,-height, width*.22f+lean,-height*.58f, width*.44f,-height*.23f, width/2,0,
            width*.17f,5, -width*.23f,5), opacity);
        Vein(g,opacity*.85,lean,-height*.88f, lean*.72f,-height*.56f, -width*.12f,-height*.34f, -width*.19f,-4);
        Vein(g,opacity*.50,width*.05f,-height*.48f,width*.23f,-height*.23f,width*.30f,-3);
        g.Restore(state);
    }

    public static void Spikes(Graphics g, double growth, double opacity)
    {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        float rise=(float)growth;
        Spike(g,93,145,35,68*rise,-10,opacity*.88);
        Spike(g,151,143,41,98*rise,14,opacity);
        Spike(g,126,162,36,61*rise,-4,opacity);
    }

    public static void Branch(Graphics g, float height, float angle, double opacity)
    {
        var state = g.Save();
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TranslateTransform(129, 128+height);
        g.RotateTransform(angle);
        Bark(g, Points(-67,5, -55,-7, -32,-8, -20,-11, -18,-21, -22,-34, -9,-29,
            -7,-19, -10,-13, 13,-16, 29,-19, 39,-24, 53,-29, 68,-25, 54,-19, 41,-13,
            56,-8, 68,-4, 54,2, 31,-1, 13,4, -10,6, -32,13, -52,17, -63,14), opacity);
        using var cut = new SolidBrush(Tint(181, 123, 66, opacity));
        using var ring = new Pen(Tint(111, 66, 42, opacity),1.6f);
        g.FillEllipse(cut,-68,4,16,14);
        g.DrawEllipse(ring,-65,7,9,7);
        Vein(g,opacity*.89,-46,6,-34,0,-13,-3,6,-8,23,-9,39,-13,49,-18);
        Vein(g,opacity*.70,-29,8,-11,3,7,1,23,-4,35,-7,49,-5);
        using var moss = new SolidBrush(Tint(103,125,57,opacity*.91));
        g.FillEllipse(moss,1,-17,14,7);
        g.FillEllipse(moss,12,-18,12,7);
        g.FillEllipse(moss,22,-18,10,5);
        g.Restore(state);
    }

    public static void ArmArc(Graphics g, float progress, double opacity)
    {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        using var outer = new Pen(Tint(163, 98, 48, opacity*.72), 10)
            { StartCap = LineCap.Round, EndCap = LineCap.Round };
        using var inner = new Pen(Tint(255, 213, 125, opacity*.92), 3.2f)
            { StartCap = LineCap.Round, EndCap = LineCap.Round };
        float sweep = 43+39*progress;
        foreach (Pen pen in new[]{outer,inner})
        {
            g.DrawArc(pen,46,74,112,97,279,sweep);
            g.DrawArc(pen,46,91,112,97,283,sweep);
        }
    }
}
