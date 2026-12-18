using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class ForestCombatRaster
{
    const int FxCell = 256;
    const int FxPivot = 128;
    const int Padding = 2;

    public static Bitmap Effect(ForestRaster.Pose pose, double scale, double offset, float angle, float opacity, float shift = 0)
    {
        var bitmap = ForestRaster.Canvas(FxCell, FxCell);
        using var g = ForestRaster.Painter(bitmap);
        using var color = new ImageAttributes();
        var matrix = new ColorMatrix { Matrix33=opacity };
        color.SetColorMatrix(matrix);
        color.SetWrapMode(WrapMode.TileFlipXY);
        g.TranslateTransform(FxPivot, FxPivot);
        g.RotateTransform(angle);
        float w = (float)(pose.Image.Width * scale);
        float h = (float)(pose.Image.Height * scale);
        float y = (float)offset - h/2;
        var points = new[] { new PointF(-w/2+shift,y), new PointF(w/2+shift,y), new PointF(-w/2+shift,y+h) };
        g.DrawImage(pose.Image, points, new Rectangle(0,0,pose.Image.Width,pose.Image.Height), GraphicsUnit.Pixel, color);
        return bitmap;
    }

    // The lower rim goes in front of the actor. Preserve composite opacity across the seam.
    public static Bitmap WardLayer(Bitmap ward, bool front)
    {
        var layer = ForestRaster.Canvas(ward.Width,ward.Height);
        int bottom=ward.Height-1;
        for(;bottom>0;bottom--)
        {
            bool visible=false;
            for(int x=0;x<ward.Width&&!visible;x++) visible=ward.GetPixel(x,bottom).A>=12;
            if(visible) break;
        }
        int split=Math.Min(FxPivot-2,bottom-16);
        for(int y=0;y<ward.Height;y++)
        {
            double t = Math.Clamp((y - split)/21.0,0,1);
            t=t*t*(3-2*t);
            for(int x=0;x<ward.Width;x++)
            {
                var pixel = ward.GetPixel(x,y);
                if(pixel.A==0) continue;
                double alpha = pixel.A / 255.0;
                double over = alpha*t;
                double part = front ? over : over>=1 ? 0 : (alpha-over)/(1-over);
                if(part>0)layer.SetPixel(x,y,Color.FromArgb(Math.Clamp((int)Math.Round(part*255),0,255),pixel.R,pixel.G,pixel.B));
            }
        }
        return layer;
    }

    static void CopyExact(Bitmap[] cells, int columns, Bitmap dense, Bitmap padded, int cellSize, int padding)
    {
        var format = PixelFormat.Format32bppArgb;
        var denseData = dense.LockBits(new Rectangle(0, 0, dense.Width, dense.Height), ImageLockMode.ReadWrite, format);
        try
        {
            var paddedData = padded.LockBits(new Rectangle(0, 0, padded.Width, padded.Height), ImageLockMode.ReadWrite, format);
            try
            {
                int stride = cellSize + 2 * padding;
                var scanline = new byte[cellSize * 4];
                for (int i = 0; i < cells.Length; i++)
                {
                    int column = i % columns, row = i / columns;
                    var source = cells[i].LockBits(new Rectangle(0, 0, cellSize, cellSize), ImageLockMode.ReadOnly, format);
                    try
                    {
                        for (int y = 0; y < cellSize; y++)
                        {
                            Marshal.Copy(IntPtr.Add(source.Scan0, y * source.Stride), scanline, 0, scanline.Length);
                            int denseOffset = (row * cellSize + y) * denseData.Stride + column * cellSize * 4;
                            int paddedOffset = (row * stride + padding + y) * paddedData.Stride + (column * stride + padding) * 4;
                            Marshal.Copy(scanline, 0, IntPtr.Add(denseData.Scan0, denseOffset), scanline.Length);
                            Marshal.Copy(scanline, 0, IntPtr.Add(paddedData.Scan0, paddedOffset), scanline.Length);
                        }
                    }
                    finally { cells[i].UnlockBits(source); }
                }
            }
            finally { padded.UnlockBits(paddedData); }
        }
        finally { dense.UnlockBits(denseData); }
    }

    public static void PackEffect(Bitmap[] cells,int columns,string densePath,string paddedPath,bool exact=false,int padding=Padding)
    {
        if(cells.Length==0 || columns<=0 || padding<0 || cells.Length % columns!=0)
            throw new InvalidDataException("Invalid atlas grid.");
        int cellSize=cells[0].Width;
        foreach(var cell in cells)
            if(cell.Width!=cellSize || cell.Height!=cellSize) throw new InvalidDataException("Atlas cells must be equally sized squares.");
        int stride=cellSize+2*padding;
        int rows=cells.Length/columns;
        using var dense=ForestRaster.Canvas(columns*cellSize,rows*cellSize);
        using var padded=ForestRaster.Canvas(columns*stride,rows*stride);
        if(exact) CopyExact(cells, columns, dense, padded, cellSize, padding);
        else
        using(var gd=Graphics.FromImage(dense))
        using(var gp=Graphics.FromImage(padded))
        {
            gd.CompositingMode=CompositingMode.SourceCopy;
            gp.CompositingMode=CompositingMode.SourceCopy;
            for(int i=0;i<cells.Length;i++)
            {
                int col=i%columns,row=i/columns;
                gd.DrawImageUnscaled(cells[i],col*cellSize,row*cellSize);
                gp.DrawImageUnscaled(cells[i],col*stride+padding,row*stride+padding);
            }
        }
        for(int i=0;i<cells.Length;i++)
        {
            int dx=i%columns*cellSize,dy=i/columns*cellSize;
            int px=i%columns*stride+padding,py=i/columns*stride+padding;
            int ink=0;
            for(int y=-padding;y<cellSize+padding;y++) for(int x=-padding;x<cellSize+padding;x++)
            {
                var pixel=padded.GetPixel(px+x,py+y);
                if(x<0||x>=cellSize||y<0||y>=cellSize)
                {
                    if(pixel.A!=0) throw new InvalidDataException("VFX gutter contains ink, frame "+i);
                    continue;
                }
                if(pixel.A>8) ink++;
                if((x<3||x>=cellSize-3||y<3||y>=cellSize-3)&&pixel.A>5)
                    throw new InvalidDataException("Clipped atlas frame "+i);
                if(pixel.ToArgb()!=dense.GetPixel(dx+x,dy+y).ToArgb())
                    throw new InvalidDataException("Dense and export VFX pixels differ, frame "+i);
            }
            if(ink<8) throw new InvalidDataException("Empty VFX frame "+i);
        }
        ForestRaster.Save(dense,densePath);
        ForestRaster.Save(padded,paddedPath);
    }
}


