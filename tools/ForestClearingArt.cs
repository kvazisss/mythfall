using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class ForestClearingArt
{
    static readonly Color Ink = Color.FromArgb(43, 42, 43);
    static readonly Color Leaf = Color.FromArgb(118, 130, 56);

    static PointF[] Points(params float[] values)
    {
        var points = new PointF[values.Length / 2];
        for (int i = 0; i < points.Length; i++)
            points[i] = new PointF(values[2 * i], values[2 * i + 1]);
        return points;
    }

    static void Patch(Graphics g, Color color, params float[] values)
    {
        using var brush = new SolidBrush(color);
        g.FillPolygon(brush, Points(values));
    }

    static void Outline(Graphics g, Color color, float width, PointF[] points)
    {
        using var pen = new Pen(color, width) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round };
        g.DrawPolygon(pen, points);
    }

    static void Line(Graphics g, Color color, float width, params float[] values)
    {
        using var pen = new Pen(color, width) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round };
        g.DrawLines(pen, Points(values));
    }

    static void Tree(Graphics g, Bitmap oak, float x, float y, float scale, float brightness, bool mirror = false)
    {
        using var tint = new ImageAttributes();
        tint.SetColorMatrix(new ColorMatrix { Matrix00=brightness, Matrix11=brightness, Matrix22=brightness });
        float size = oak.Width * scale, left = x - size / 2, top = y - 220 * scale;
        var target = mirror ? Points(left + size,top, left,top, left + size,top + size)
            : Points(left,top, left + size,top, left,top + size);
        g.DrawImage(oak, target, new Rectangle(0,0,oak.Width,oak.Height), GraphicsUnit.Pixel, tint);
    }

    public static Bitmap Canopy(Bitmap oak, int variant)
    {
        var result=ForestRaster.Canvas(256,256);
        using var g=ForestRaster.Painter(result);
        float sway=variant==1 ? -10 : variant==2 ? 11 : 0;
        Tree(g,oak,128+sway,175,.72f,.81f);
        Tree(g,oak,70+sway/2,209,.61f,.75f,true);
        Tree(g,oak,184+sway/2,213,.62f,.83f);
        Tree(g,oak,128,220,variant==1?.66f:.73f,.92f,variant==2);
        return result;
    }

    public static Bitmap RuneTree(Bitmap oak)
    {
        var result=ForestRaster.Canvas(256,256);
        using var g=ForestRaster.Painter(result);
        g.SmoothingMode=SmoothingMode.AntiAlias;
        Tree(g,oak,128,220,1,.95f);
        var glow=Color.FromArgb(83,83,244,197);
        var core=Color.FromArgb(231,148,242,196);
        Line(g,glow,7,128,170, 142,183, 128,196, 115,183,128,170);
        Line(g,core,2.1f,128,170, 142,183, 128,196, 115,183,128,170);
        Line(g,core,1.8f,128,190,122,183,128,177,134,183,129,187);
        return result;
    }

    static void Boulder(Graphics g, Bitmap rock, RectangleF target, int sample, bool moss)
    {
        var state=g.Save();
        g.TranslateTransform(target.X,target.Y);
        g.ScaleTransform(target.Width/154,target.Height/105);
        var contour=Points(3,72, 10,43, 31,18, 68,6, 116,10, 141,31, 151,64, 144,82,
            127,97, 89,103, 50,98, 17,88);
        using(var path=new GraphicsPath())
        {
            path.AddPolygon(contour);
            var beforeClip=g.Save();
            g.SetClip(path);
            float sourceX = (sample switch { 0=>.248f,1=>.365f,_=>.647f })*rock.Width;
            float sourceY = (sample switch { 0=>.302f,1=>.496f,_=>.105f })*rock.Height;
            g.DrawImage(rock,new RectangleF(0,0,154,105),
                new RectangleF(sourceX,sourceY,rock.Width*.14f,rock.Height*.12f),GraphicsUnit.Pixel);
            Patch(g,Color.FromArgb(139,53,53,48),3,72,24,76,45,79,63,89,108,87,135,72,152,64,
                152,105,1,105);
            Patch(g,Color.FromArgb(62,219,208,158),14,45,32,20,69,7,115,10,135,26,118,25,
                87,19,58,27,42,45);
            Line(g,Color.FromArgb(108,43,48,42),1.6f,117,43,102,56,95,71,81,75);
            if(moss) {
                Patch(g,Leaf,33,23,42,19,54,23,69,17,85,23,95,19,106,28,101,39,86,39,80,45,68,37,48,39,42,31);
                Patch(g,Color.FromArgb(158,161,75),42,23,52,24,69,19,81,22,93,22,88,28,71,26,62,31,47,29);
            }
            g.Restore(beforeClip);
        }
        Outline(g,Color.FromArgb(55,56,46),2.6f,contour);
        g.Restore(state);
    }

    public static Bitmap Rocks(Bitmap rock, int variant)
    {
        var result=ForestRaster.Canvas(256,256);
        using var g=ForestRaster.Painter(result);
        g.SmoothingMode=SmoothingMode.AntiAlias;
        if(variant==1) {
            Boulder(g,rock,new RectangleF(115,100,103,89),2,true);
            Boulder(g,rock,new RectangleF(36,120,125,99),1,true);
        } else {
            Boulder(g,rock,new RectangleF(39,variant==2?112:91,167,variant==2?101:126),variant,true);
            Boulder(g,rock,new RectangleF(158,170,66,50),1,false);
        }
        return result;
    }

    static void Gem(Graphics g, string shape, Color light, Color mid, Color shade, int frame)
    {
        float sway = (float)Math.Sin(frame*Math.PI/3)*2.1f;
        g.TranslateTransform(0,sway);
        float top = shape=="seed"?34:shape=="spire"?15:22;
        float left=shape=="seed"?42:shape=="crown"?34:38;
        float right=128-left;
        var contour=Points(64,top, right,53, right-5,83, 64,105, left+5,83, left,53);
        if(shape=="crown" || shape=="halo") {
            var satellite=shape=="halo"?Points(83,52,101,40,108,69,95,93,80,83):Points(32,51,43,43,52,76,41,98,29,77);
            using var side=new SolidBrush(shade);
            g.FillPolygon(side,satellite);
            Outline(g,Ink,5,satellite);
        }
        Patch(g,mid,64,top, right,53, right-5,83, 64,105, left+5,83, left,53);
        Patch(g,light,64,top, right,53,64,72,left,53);
        Patch(g,shade,64,72,right,53,right-5,83,64,105);
        Outline(g,Ink,5,contour);
        Line(g,Color.FromArgb(182,light),2.4f,64,top+7,64,68,left+7,53);
        Line(g,Color.FromArgb(139,light),1.5f,64,72,64,98);
    }

    static void Coin(Graphics g, Color light, Color mid, Color shade, int frame)
    {
        float[] widths={64,52,31,12,31,52};
        float w=widths[frame];
        float x=64-w/2;
        using var border=new Pen(Ink,5);
        using var rim=new SolidBrush(shade);
        using var face=new SolidBrush(mid);
        using var glint=new Pen(light,4);
        g.FillEllipse(rim,x-2,36,w+4,65);
        g.DrawEllipse(border,x-2,36,w+4,65);
        g.FillEllipse(face,x,36,w,60);
        if(w>16) {
            g.DrawEllipse(glint,x+4,41,w-8,48);
            Patch(g,shade,64,50,62+w*.22f,66,64,81,65-w*.19f,66);
            Line(g,light,1.7f,64,54,64,71);
        }
    }

    static void Chest(Graphics g, Color light, Color mid, Color shade, bool final, int frame)
    {
        float[] lifts={0,6,17,28,36,39};
        float lift=lifts[frame], front=72-lift, back=53-lift*.27f;
        var body=Points(17,70, 91,69, 111,83, 105,109, 88,119, 23,115);
        Patch(g,mid,17,70,91,69,111,83,105,109,88,119,23,115);
        Patch(g,shade,91,73,111,83,105,109,88,119,89,94);
        Patch(g,Color.FromArgb(30,26,32),17,72,86,71,107,82,86,96,23,91);
        if(frame>0) {
            Patch(g,Color.FromArgb(255,195,74),39,80,74,78,88,85,62,89);
            Patch(g,Color.FromArgb(255,226,137),50,78,66,80,64,86,46,87);
        }
        var lid=Points(17,front+12,21,front-2,32,back-6,77,back-10,99,back,109,front+5,88,front+17);
        using(var lidFill=new LinearGradientBrush(new RectangleF(17,back-12,94,Math.Max(9,front-back+32)),mid,shade,LinearGradientMode.Vertical))
            g.FillPolygon(lidFill,lid);
        Outline(g,Ink,4.2f,body);
        Outline(g,Ink,4.2f,lid);
        Line(g,light,5,22,front+7,30,front-4,38,back-5);
        Line(g,light,5,79,back-7,91,front-1,93,front+11);
        Line(g,light,4,22,front+11,87,front+16,107,front+5);
        Line(g,light,4,23,108,87,113,104,104);
        Line(g,light,3,28,96,29,109);
        Line(g,light,3,80,99,82,111);
        if(frame==0) {
            if(final) {
                var lockShape=Points(58,74,70,87,59,100,47,87);
                Patch(g,Color.FromArgb(148,226,230),58,74,70,87,59,100,47,87);
                Outline(g,light,3.8f,lockShape);
            } else {
                Patch(g,light,50,78,66,78,67,92,59,97,50,93);
                Patch(g,Ink,57,84,62,84,61,92,58,92);
            }
        }
    }

    public static Bitmap Pickup(string shape, string lightHex, string midHex, string shadeHex, bool final, int frame)
    {
        var result=ForestRaster.Canvas(128,128);
        using var g=ForestRaster.Painter(result);
        g.SmoothingMode=SmoothingMode.AntiAlias;
        var light=ColorTranslator.FromHtml(lightHex);
        var mid=ColorTranslator.FromHtml(midHex);
        var shade=ColorTranslator.FromHtml(shadeHex);
        if(shape=="coin") Coin(g,light,mid,shade,frame);
        else if(shape=="chest") Chest(g,light,mid,shade,final,frame);
        else Gem(g,shape,light,mid,shade,frame);
        return result;
    }
}
