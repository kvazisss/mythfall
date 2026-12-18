using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public static class ForestRaster
{
    const int Cell = 128;
    const int PivotX = 64;
    const int PivotY = 108;
    const int Pad = 2;

    public sealed class Pose : IDisposable
    {
        public Bitmap Image { get; }
        public Rectangle Bounds { get; }
        public double Foot { get; }
        public Pose(Bitmap image, Rectangle bounds, double foot)
        {
            Image = image;
            Bounds = bounds;
            Foot = foot;
        }
        public void Dispose() => Image.Dispose();
    }

    public static Bitmap Canvas(int width, int height) => new Bitmap(width, height, PixelFormat.Format32bppArgb);

    public static Graphics Painter(Bitmap image)
    {
        var g = Graphics.FromImage(image);
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.CompositingQuality = CompositingQuality.HighQuality;
        return g;
    }

    public static void Save(Bitmap image, string filename) => image.Save(filename, ImageFormat.Png);

    static Rectangle Bounds(Bitmap image, int minAlpha)
    {
        int left = image.Width, top = image.Height, right = -1, bottom = -1;
        for (int y = 0; y < image.Height; y++)
        for (int x = 0; x < image.Width; x++)
        {
            if (image.GetPixel(x, y).A < minAlpha) continue;
            left = Math.Min(x, left);
            right = Math.Max(x, right);
            top = Math.Min(y, top);
            bottom = y;
        }
        if (right < 0) return Rectangle.Empty;
        return Rectangle.FromLTRB(left, top, right + 1, bottom + 1);
    }

    public static Pose GetPose(Bitmap sheet, int index, int columns, int rows, bool feet)
    {
        int col = index % columns, row = index / columns;
        var cell = Rectangle.FromLTRB(sheet.Width * col / columns, sheet.Height * row / rows,
            sheet.Width * (col + 1) / columns, sheet.Height * (row + 1) / rows);
        return GetPoseRegion(sheet,cell.X,cell.Y,cell.Right,cell.Bottom,feet);
    }

    public static Pose GetPoseRegion(Bitmap sheet, int left, int top, int right, int bottom, bool feet)
    {
        var cell = Rectangle.FromLTRB(left, top, right, bottom);
        using var sample = sheet.Clone(cell, PixelFormat.Format32bppArgb);
        var bounds = Bounds(sample, 32);
        if (bounds.IsEmpty) throw new InvalidDataException("Пустая ячейка " + cell);
        if (bounds.Left <= 1 || bounds.Right >= cell.Width - 1 ||
            bounds.Top <= 1 || bounds.Bottom >= cell.Height - 1)
            throw new InvalidDataException("Рисунок касается края ячейки " + cell + " " + bounds);
        var art = sample.Clone(bounds, PixelFormat.Format32bppArgb);

        // A lower-band centroid keeps weapons and capes from pulling the origin sideways.
        double foot = 0.5;
        if (feet)
        {
            long sum = 0, count = 0;
            for (int y = art.Height * 88 / 100; y < art.Height; y++)
            for (int x = art.Width / 7; x < art.Width - art.Width / 7; x++)
            {
                if (art.GetPixel(x,y).A < 128) continue;
                sum += x;
                count++;
            }
            if (count > 0) foot = Math.Clamp((double)sum / count / art.Width, 0.28, 0.72);
        }
        return new Pose(art, bounds, foot);
    }

    public static double KnightScale(Pose[] poses)
    {
        double scale = 72.0 / poses[0].Image.Height;
        foreach (var p in poses)
        {

            scale = Math.Min(scale, 95.0 / p.Image.Height);
        }
        return scale;
    }

    public static Bitmap SpriteFrame(Pose pose, double scale, double sx, double sy,
        int dx, int dy, double opacity, double flash, bool mirror = false, float lean = 0)
    {
        var output = Canvas(Cell, Cell);
        using var g = Painter(output);
        float width = Math.Min(118 - Math.Abs(lean), (float)(pose.Image.Width * scale * sx));
        float height = (float)(pose.Image.Height * scale * sy);
        double foot = mirror ? 1 - pose.Foot : pose.Foot;
        // The widest attack poses can advance in the cell with their blade kept whole.
        float x = Math.Clamp(PivotX + dx - (float)(width * foot),
            5 - Math.Min(0, lean), 123 - width - Math.Max(0, lean));
        float y = PivotY + dy - height;
        var pts = mirror
            ? new PointF[]{new PointF(x+width+lean,y),new PointF(x+lean,y),new PointF(x+width,y+height)}
            : new PointF[]{new PointF(x+lean,y),new PointF(x+width+lean,y),new PointF(x,y+height)};
        float f = (float)flash;
        var matrix = new ColorMatrix(new[]{
            new[]{1-f,0f,0f,0f,0f},new[]{0f,1-f,0f,0f,0f},new[]{0f,0f,1-f,0f,0f},
            new[]{0f,0f,0f,(float)opacity,0f},new[]{f,f*.92f,f*.85f,0f,1f}
        });
        using var attributes = new ImageAttributes();
        attributes.SetColorMatrix(matrix);
        attributes.SetWrapMode(WrapMode.TileFlipXY);
        g.DrawImage(pose.Image, pts, new Rectangle(0,0,pose.Image.Width,pose.Image.Height), GraphicsUnit.Pixel, attributes);
        return output;
    }

    static double Mix(double a, double b, double t) => a + (b - a) * t;
    static Color Mix(Color a, Color b, double t) => Color.FromArgb(
        (int)Math.Round(Mix(a.R, b.R, t)), (int)Math.Round(Mix(a.G, b.G, t)), (int)Math.Round(Mix(a.B, b.B, t)));
    static double Smooth(double a, double b, double x)
    {
        double t = Math.Clamp((x-a)/(b-a), 0, 1);
        return t*t*(3-2*t);
    }

    static Color[] Texture(string path)
    {
        using var source = new Bitmap(path);
        using var target = Canvas(Cell,Cell);
        using (var g = Painter(target)) g.DrawImage(source,0,0,Cell,Cell);
        var pixels = new Color[Cell * Cell];
        for (int y=0;y<Cell;y++) for (int x=0;x<Cell;x++) pixels[y*Cell+x]=target.GetPixel(x,y);

        // Blend opposing edges inside a small band and make the border texels exact equals.
        for(int p=0;p<13;p++)
        {
            double k = (1 - Smooth(0,13,p)) * .5;
            for(int i=0;i<Cell;i++)
            {
                int a=i*Cell+p, b=i*Cell+Cell-1-p;
                Color hit=pixels[a], far=pixels[b];
                pixels[a]=Mix(hit,far,k);
                pixels[b]=Mix(far,hit,k);
            }
        }
        for(int p=0;p<13;p++)
        {
            double k = (1 - Smooth(0,13,p)) * .5;
            for(int i=0;i<Cell;i++)
            {
                int a=p*Cell+i, b=(Cell-1-p)*Cell+i;
                Color hit=pixels[a], far=pixels[b];
                pixels[a]=Mix(hit,far,k);
                pixels[b]=Mix(far,hit,k);
            }
        }
        return pixels;
    }

    static double Segment(double x,double y,double ax,double ay,double bx,double by)
    {
        double dx=bx-ax,dy=by-ay;
        double t=Math.Clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
        return Math.Sqrt(Math.Pow(x-ax-t*dx,2)+Math.Pow(y-ay-t*dy,2));
    }

    static double Road(int mask,double x,double y)
    {
        double fade=x==0||x==1||y==0||y==1?0:Math.Sin(Math.PI*x)*Math.Sin(Math.PI*y);
        double softness=.19*fade;
        double d=double.PositiveInfinity;
        if((mask&1)!=0) d=JoinedDistance(d,Segment(x,y,.5,.5,.5,0),softness);
        if((mask&2)!=0) d=JoinedDistance(d,Segment(x,y,.5,.5,1,.5),softness);
        if((mask&4)!=0) d=JoinedDistance(d,Segment(x,y,.5,.5,.5,1),softness);
        if((mask&8)!=0) d=JoinedDistance(d,Segment(x,y,.5,.5,0,.5),softness);
        d+=fade*(.033*Math.Sin(27*x+17*y)+.014*Math.Sin(47*y-21*x));
        return Smooth(.35,.29,d);
    }

    static double JoinedDistance(double a,double b,double softness)
    {
        if(softness<=0||double.IsPositiveInfinity(a)) return Math.Min(a,b);
        double overlap=Math.Max(0,softness-Math.Abs(a-b));
        return Math.Min(a,b)-overlap*overlap/(4*softness);
    }

    static double Corner(int mask,double u,double v)
    {
        double nw=(mask&1)!=0?1:0, ne=(mask&2)!=0?1:0;
        double se=(mask&4)!=0?1:0, sw=(mask&8)!=0?1:0;
        double f=Mix(Mix(nw,ne,u),Mix(sw,se,u),v);
        if(mask==0||mask==15||u==0||v==0||u==1||v==1) return f;
        return f + Math.Sin(Math.PI*u)*Math.Sin(Math.PI*v)*
            (.064*Math.Sin(17*u+13*v)+.023*Math.Sin(49*u-24*v));
    }

    static Bitmap[] Materialize(Color[][] materials)
    {
        var bitmaps=new Bitmap[72];
        var mutedStone=Color.FromArgb(119,111,85);
        var navy=Color.FromArgb(24,56,62);
        var edgeTeal=Color.FromArgb(105,163,150);
        for(int i=0;i<bitmaps.Length;i++)
        {
            var tile=Canvas(Cell,Cell);
            bitmaps[i]=tile;
            for(int y=0;y<Cell;y++) for(int x=0;x<Cell;x++)
            {
                int idx=y*Cell+x;
                double u=x/127.0,v=y/127.0;
                Color turf=materials[0][idx], dirt=materials[3][idx], rock=materials[7][idx];
                Color pixel;
                if(i<8) pixel=materials[i][idx];
                else if(i<24) pixel=Mix(turf,dirt,Smooth(.45,.55,Corner(i-8,u,v)));
                else if(i<40)
                {
                    double ripple=Math.Sin(22*u+17*v)*Math.Sin(Math.PI*u)*Math.Sin(Math.PI*v);
                    double k=Road(i-24,u,v);
                    if(k>0 && k<1) k=Math.Clamp(k+ripple*.11,0,1);
                    pixel=Mix(turf,dirt,k);
                }
                else if(i<56)
                {
                    int mask=i-40;
                    double k=Corner(mask,u,v);
                    double verge=Smooth(.37,.45,k)*(1-Smooth(.47,.67,k));
                    pixel=Mix(Mix(turf,navy,verge*.55),materials[5][idx],Smooth(.44,.55,k));
                }
                else
                {
                    int mask=i-56;
                    double k=Corner(mask,u,v);
                    double bank=Smooth(.36,.43,k)*(1-Smooth(.53,.60,k));
                    Color shore=Mix(turf,Mix(rock,mutedStone,.40),bank);
                    Color water=Mix(materials[6][idx],edgeTeal,Smooth(.55,.60,k)*(1-Smooth(.63,.68,k))*.38);
                    pixel=Mix(shore,water,Smooth(.53,.57,k));
                }
                tile.SetPixel(x,y,pixel);
            }
        }
        return bitmaps;
    }

    public static void Pack(Bitmap[] cells, int columns, string densePath, string paddedPath, bool extrude, bool exact = false)
    {
        if(cells.Length % columns!=0) throw new InvalidDataException("Неполная сетка");
        int rows=cells.Length/columns, stride=Cell+Pad*2;
        using var dense=Canvas(columns*Cell,rows*Cell);
        using var padded=Canvas(columns*stride,rows*stride);
        if(exact)
        {
            for(int i=0;i<cells.Length;i++)
            {
                int col=i%columns,row=i/columns;
                for(int y=0;y<Cell;y++) for(int x=0;x<Cell;x++)
                {
                    Color pixel=cells[i].GetPixel(x,y);
                    dense.SetPixel(col*Cell+x,row*Cell+y,pixel);
                    padded.SetPixel(col*stride+Pad+x,row*stride+Pad+y,pixel);
                }
            }
        }
        else
        using(var gd=Graphics.FromImage(dense))
        using(var gp=Graphics.FromImage(padded))
        {
            gd.CompositingMode=CompositingMode.SourceCopy;
            gp.CompositingMode=CompositingMode.SourceCopy;
            for(int i=0;i<cells.Length;i++)
            {
                int col=i%columns,row=i/columns;
                var cell=cells[i];
                gd.DrawImageUnscaled(cell,col*Cell,row*Cell);
                gp.DrawImageUnscaled(cell,col*stride+Pad,row*stride+Pad);
            }
        }
        if(extrude)
        {
            for(int i=0;i<cells.Length;i++)
            {
                int ox=i%columns*stride,oy=i/columns*stride;
                for(int y=0;y<stride;y++) for(int x=0;x<stride;x++)
                {
                    if(x>=Pad&&x<Pad+Cell&&y>=Pad&&y<Pad+Cell) continue;
                    padded.SetPixel(ox+x,oy+y,cells[i].GetPixel(Math.Clamp(x-Pad,0,Cell-1),Math.Clamp(y-Pad,0,Cell-1)));
                }
            }
        }
        Save(dense,densePath);
        Save(padded,paddedPath);
    }

    public static void BuildTiles(string grass,string dirt,string canopy,string water,string rock,string dense,string padded)
    {
        Color[] ground=Texture(grass),path=Texture(dirt);
        var materials=new[]{
            ground,
            Array.ConvertAll(ground,p=>Mix(p,Color.FromArgb(204,201,125),.17)),
            Array.ConvertAll(ground,p=>Mix(p,Color.FromArgb(48,77,52),.19)),
            path,
            Array.ConvertAll(path,p=>Mix(p,Color.FromArgb(154,108,58),.16)),
            Texture(canopy),Texture(water),Texture(rock)
        };
        var tiles=Materialize(materials);
        try { Pack(tiles,8,dense,padded,true); }
        finally { foreach(var tile in tiles) tile.Dispose(); }
    }

    public static void VerifySprites(Bitmap dense,Bitmap padded,int count,int columns)
    {
        int stride=Cell+2*Pad;
        for(int i=0;i<count;i++)
        {
            int dx=i%columns*Cell,dy=i/columns*Cell,px=i%columns*stride+Pad,py=i/columns*stride+Pad;
            using var frame=dense.Clone(new Rectangle(dx,dy,Cell,Cell),PixelFormat.Format32bppArgb);
            var bounds=Bounds(frame,12);
            if(bounds.IsEmpty||bounds.X<4||bounds.Right>124||bounds.Top<3||bounds.Bottom>115)
                throw new InvalidDataException("Пустой или обрезанный кадр "+i+" "+bounds);
            for(int y=-Pad;y<Cell+Pad;y++) for(int x=-Pad;x<Cell+Pad;x++)
            {
                Color actual=padded.GetPixel(px+x,py+y);
                if(x<0||x>=Cell||y<0||y>=Cell)
                {
                    if(actual.A!=0) throw new InvalidDataException("Непрозрачный зазор кадра "+i);
                }
                else if(actual.ToArgb()!=frame.GetPixel(x,y).ToArgb())
                    throw new InvalidDataException("Экспорт кадра не совпадает "+i);
            }
        }
    }

    public static void VerifyCarriedSprites(Bitmap original, int originalColumns, Bitmap current,
        int currentColumns, int[] from, int[] to, int cell = Cell)
    {
        if (from.Length != to.Length) throw new InvalidDataException("Carried frame map length mismatch.");
        for (int i = 0; i < from.Length; i++)
        {
            int ox = from[i] % originalColumns * cell, oy = from[i] / originalColumns * cell;
            int nx = to[i] % currentColumns * cell, ny = to[i] / currentColumns * cell;
            for (int y = 0; y < cell; y++)
            for (int x = 0; x < cell; x++)
            {
                if (original.GetPixel(ox + x, oy + y).ToArgb() !=
                    current.GetPixel(nx + x, ny + y).ToArgb())
                    throw new InvalidDataException("Carried animation changed at frame " + from[i]);
            }
        }
    }

    public static void VerifyTiles(Bitmap dense, Bitmap padded)
    {
        int N(int mask,int bit)=>(mask&bit)!=0?1:0;
        int stride=Cell+Pad*2;
        var states=new Dictionary<string,int[]>();
        for(int tile=0;tile<72;tile++)
        {
            int ox=tile%8*Cell,oy=tile/8*Cell,px=tile%8*stride,py=tile/8*stride;
            for(int y=0;y<stride;y++) for(int x=0;x<stride;x++)
            {
                int sx=ox+Math.Clamp(x-Pad,0,Cell-1),sy=oy+Math.Clamp(y-Pad,0,Cell-1);
                if(dense.GetPixel(sx,sy).ToArgb()!=padded.GetPixel(px+x,py+y).ToArgb())
                    throw new InvalidDataException("Не совпадает экспорт текстуры или защитной кромки "+tile);
            }
            int group=tile<8?tile:8+(tile-8)/16;
            int mask=(tile-8)%16;
            string[] keys;
            if(tile<8) keys=new[]{"H","V","H","V"};
            else if(group==9) keys=new[]{"H"+N(mask,1),"V"+N(mask,2),"H"+N(mask,4),"V"+N(mask,8)};
            else keys=new[]{"H"+N(mask,1)+N(mask,2),"V"+N(mask,2)+N(mask,4),"H"+N(mask,8)+N(mask,4),"V"+N(mask,1)+N(mask,8)};
            for(int side=0;side<4;side++)
            {
                string key=group+":"+keys[side];
                if(!states.TryGetValue(key,out var expected))
                {
                    expected=new int[Cell];states.Add(key,expected);
                    for(int i=0;i<Cell;i++) expected[i]=Edge(dense,ox,oy,side,i);
                }
                else for(int i=0;i<Cell;i++) if(expected[i]!=Edge(dense,ox,oy,side,i))
                    throw new InvalidDataException("Стык не совпадает: "+key+", тайл "+tile+", край "+side+", пиксель "+i);
            }
        }
    }

    static int Edge(Bitmap bmp,int x,int y,int side,int n)=>
        bmp.GetPixel(x+(side==1?127:side==3?0:n),y+(side==2?127:side==0?0:n)).ToArgb();
}



