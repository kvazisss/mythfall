using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ForestEntCombatRaster
{
    const int Cell = 512;
    const double PivotX = 256;
    const double Ground = 432;

    static int[] Pixels(Bitmap image)
    {
        var result = new int[Cell * Cell];
        TransferPixels(image, result, false);
        return result;
    }

    static void TransferPixels(Bitmap image, int[] pixels, bool write)
    {
        var data = image.LockBits(new Rectangle(0, 0, Cell, Cell),
            write ? ImageLockMode.WriteOnly : ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        try
        {
            for (int y = 0; y < Cell; y++)
            {
                var row = IntPtr.Add(data.Scan0, y * data.Stride);
                if (write) Marshal.Copy(pixels, y * Cell, row, Cell);
                else Marshal.Copy(row, pixels, y * Cell, Cell);
            }
        }
        finally { image.UnlockBits(data); }
    }

    static double Smooth(double start, double end, double value)
    {
        double t = Math.Clamp((value - start) / (end - start), 0, 1);
        return t * t * (3 - 2 * t);
    }

    static int Sample(int[] source, double x, double y, double opacity, double flash)
    {
        int left = (int)Math.Floor(x), top = (int)Math.Floor(y);
        if (left < 0 || left >= Cell - 1 || top < 0 || top >= Cell - 1) return 0;
        int address = top * Cell + left;
        uint a = (uint)source[address], b = (uint)source[address + 1];
        uint c = (uint)source[address + Cell], d = (uint)source[address + Cell + 1];
        if ((a | b | c | d) < 0x01000000u) return 0;

        double u = x - left, v = y - top;
        double wa = (a >> 24) * (1 - u) * (1 - v), wb = (b >> 24) * u * (1 - v);
        double wc = (c >> 24) * (1 - u) * v, wd = (d >> 24) * u * v;
        double total = wa + wb + wc + wd;
        int alpha = (int)Math.Round(total * opacity);
        if (alpha == 0) return 0;
        double baseColor = (1 - flash) / total;
        int red = Blend(16, 255), green = Blend(8, 236), blue = Blend(0, 204);
        return (alpha << 24) | (red << 16) | (green << 8) | blue;

        int Blend(int shift, int highlight) => (int)Math.Round(highlight * flash + baseColor *
            (((a >> shift) & 255) * wa + ((b >> shift) & 255) * wb +
             ((c >> shift) & 255) * wc + ((d >> shift) & 255) * wd));
    }

    public static Bitmap Pose(Bitmap seed, double width, double height, double dx, double dy,
        double lean, double opacity, double flash, double armLift, bool profile)
    {
        int[] source = Pixels(seed);
        var pixels = new int[Cell * Cell];
        for (int y = 0; y < Cell; y++)
        {
            double sy = Ground + (y - Ground - dy) / height;
            double tilt = Math.Clamp((Ground - sy) / 300, 0, 1) * lean;
            double armBand = Smooth(180, 285, sy) * (1 - Smooth(387, 429, sy));
            for (int x = 0; x < Cell; x++)
            {
                double sx = PivotX + (x - PivotX - dx - tilt) / width;
                double outboard = Smooth(profile ? 40 : 56, profile ? 76 : 107, Math.Abs(sx - PivotX));
                pixels[y * Cell + x] = Sample(source, sx, sy + armLift * armBand * outboard, opacity, flash);
            }
        }
        var output = ForestRaster.Canvas(Cell, Cell);
        TransferPixels(output, pixels, true);
        return output;
    }
}
