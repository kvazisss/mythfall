(() => {
  "use strict";
  globalThis.createSkyArena = ({ frame, noise }) => {
    const { TILE, COLS, ROWS, WORLD } = Mythfall;
    const worldPoint = ([col, row]) => ({ x: (col + .5) * TILE, y: (row + .5) * TILE });

    // Trace clockwise perimeter edges, then relax the grid corners within half a cell.
    // The limit preserves classification of cell centres, including the bridge mouths.
    function terrainMask(mask,grid,boundary=grid) {
      const {cols,rows,cell}=mask, stride=cols+1;
      const shape=new Path2D(), edge=new Path2D(), lines=[];
      const links=new Map();
      function connect(a,b,outside) {
        const list=links.get(a)??[];
        list.push({b,exposed:!boundary[outside]});
        links.set(a,list);
      }
      for(let i=0;i<grid.length;i++) {
        if(!grid[i]) continue;
        const p=i+Math.floor(i/cols);
        if(!grid[i-cols]) connect(p,p+1,i-cols);
        if(!grid[i+1]) connect(p+1,p+stride+1,i+1);
        if(!grid[i+cols]) connect(p+stride+1,p+stride,i+cols);
        if(!grid[i-1]) connect(p+stride,p,i-1);
      }
      while(links.size) {
        const start=links.keys().next().value, loop=[];
        let p=start;
        do {
          const list=links.get(p), {b,exposed}=list.pop();
          if(!list.length) links.delete(p);
          loop.push({x:p%stride*cell,y:Math.floor(p/stride)*cell,exposed});
          p=b;
        } while(p!==start);
        const points=loop.map(({x,y,exposed},i)=>{
          let dx=0,dy=0;
          for(let offset=-4;offset<=4;offset++) {
            const pt=loop[(i+offset+loop.length)%loop.length];
            dx+=(pt.x-x)*(5-Math.abs(offset));
            dy+=(pt.y-y)*(5-Math.abs(offset));
          }
          const weight=Math.max(25,Math.hypot(dx,dy)/(cell*.48));
          return {x:x+dx/weight,y:y+dy/weight,exposed};
        });
        lines.push(points);
        shape.moveTo(points[0].x,points[0].y);
        points.forEach((a,i)=>{
          const b=points[(i+1)%points.length];
          shape.lineTo(b.x,b.y);
          if(a.exposed) {
            if(!i||!points[i-1].exposed) edge.moveTo(a.x,a.y);
            edge.lineTo(b.x,b.y);
          }
        });
        shape.closePath();
      }
      return {shape,edge,lines};
    }

    function masks({surface}) {
      const {tiles,ground,islands}=surface;
      const bridges=tiles.map((open,i)=>Number(open&&!ground[i]));
      return {
        floor:terrainMask(surface,tiles).shape,
        deck:terrainMask(surface,bridges,tiles),
        islands:islands.map(grid=>terrainMask(surface,grid,tiles))
      };
    }

    function wrapMaterial(ctx, material, key, size) {
      const tile = material.sheet.frames[key], half = size / 2;
      const swatch = document.createElement("canvas");
      swatch.width = swatch.height = size;
      const paint = swatch.getContext("2d");
      for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
        paint.setTransform(col ? -1 : 1,0,0,row ? -1 : 1,col * size,row * size);
        paint.drawImage(material.image,tile.x+1,tile.y+1,tile.width-2,tile.height-2,0,0,half,half);
      }
      return ctx.createPattern(swatch,"repeat");
    }

    // Three small cloud textures are shared by all parallax tiles.
    const clouds=[];
    function cloudStamp(seed) {
      const canvas=document.createElement("canvas");
      canvas.width=480;
      canvas.height=192;
      const paint=canvas.getContext("2d");
      for(let i=0;i<10;i++) {
        const x=72+i*36, y=117-42*Math.sin(Math.PI*i/9)+noise(seed,i,2)*16;
        const radius=34+noise(i,seed,3)*35;
        const grad=paint.createLinearGradient(x,y-radius,x,y+radius);
        grad.addColorStop(0,"#ffffff");
        grad.addColorStop(.5,"#f4fcff");
        grad.addColorStop(1,"#b5d7f500");
        paint.fillStyle=grad;
        paint.beginPath();
        paint.ellipse(x,y,radius*1.19,radius*.93,0,0,Math.PI*2);
        paint.fill();
      }
      return canvas;
    }
    function sky(ctx,view,time,quality) {
      const {x,y,width,height}=view;
      const sky=ctx.createLinearGradient(0,0,0,WORLD.height);
      sky.addColorStop(0,"#508fd7");
      sky.addColorStop(.5,"#88c5ed");
      sky.addColorStop(1,"#d6ecfa");
      ctx.fillStyle=sky;
      ctx.fillRect(x,y,width,height);
      ctx.save();
      const count=quality==="low"?1:quality==="medium"?2:3;
      for(let i=0;i<count;i++) {
        clouds[i]??=cloudStamp(i);
        const speed=[.17,.41,.69][i], size=[300,460,680][i];
        const left=x*speed-time*(3+i*2), top=y*speed;
        const dx=size*1.18, dy=size*.6;
        ctx.globalAlpha=[.24,.39,.57][i];
        for(let row=Math.floor(top/dy)-1;row<=(top+height)/dy;row++) {
          for(let col=Math.floor(left/dx)-1;col<=(left+width)/dx;col++) {
            const px=col*dx+noise(col,row,i)*dx*.64;
            const py=row*dy+noise(row,col,i+3)*dy*.63;
            const span=size*(.72+noise(row,col,31)*.39);
            ctx.drawImage(clouds[i],x+px-left,y+py-top,span,span*.4);
          }
        }
      }
      ctx.restore();
    }

    function cliff(ctx, top, center, depth, grid, stone) {
      const projection = new Path2D();
      for (const t of [1,.9,.8,.7,.6,.5,.4,.3,.2,.1,0]) {
        const sx=1-t*.18, sy=1-t*.12;
        projection.addPath(top,new DOMMatrix([sx,0,0,sy,center.x*(1-sx),center.y*(1-sy)+t*depth]));
      }
      ctx.fillStyle=stone;
      ctx.fill(projection);
      ctx.save();
      ctx.clip(projection);
      const shadow=ctx.createLinearGradient(0,center.y,0,center.y+depth*1.72);
      shadow.addColorStop(0,"#58557610");
      shadow.addColorStop(1,"#303a684f");
      ctx.fillStyle=shadow;
      ctx.fillRect(0,0,WORLD.width,WORLD.height);
      ctx.restore();
      // Vary the lip with hanging moss and shaded stone ledges along the near bank.
      if (!grid) return;
      const facets = ["#6e7897", "#8c90a5", "#5f6884", "#9d9aab"];
      ctx.save();
      ctx.clip(projection);
      for (let col = 2; col < COLS - 2; col++) {
        let row = ROWS - 3;
        while (row > 1 && !grid[row * COLS + col]) row--;
        if (row === 1 || !grid[row * COLS + col - 1] && !grid[row * COLS + col + 1]) continue;
        const x = (col + .5) * TILE, y = (row + .72) * TILE;
        const shade = noise(col, row, 2), height = depth * (.38 + shade * .42);
        const inward = (center.x - x) * .12;
        ctx.fillStyle = facets[Math.floor(shade * facets.length)] + "44";
        ctx.beginPath();
        ctx.moveTo(x - 24, y);
        ctx.lineTo(x + 25, y + shade * 13);
        ctx.lineTo(x + inward + 13, y + height * .63);
        ctx.lineTo(x + inward - 3, y + height);
        ctx.lineTo(x + inward - 15, y + height * .48);
        ctx.closePath();
        ctx.fill();
        if (shade > .47) {
          ctx.strokeStyle = "#647e547f";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 9);
          ctx.quadraticCurveTo(x + inward * .4 + 16, y + 31, x + inward * .6 + 8, y + height * .58);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function road(ctx,location,stone,worn,deck) {
      // One continuous ribbon rounds off the four old elbows and flares onto each bridge.
      const path=new Path2D(), routes=location.bridges;
      const at=(i,j)=>worldPoint(routes[i].points[j]);
      const first=at(0,6);
      path.moveTo(first.x,first.y);
      for(let i=0;i<4;i++) {
        for(let j=7;j<=42;j++) {
          const p=at(i,j);
          path.lineTo(p.x,p.y);
        }
        const bend=at(i,48), next=at((i+1)%4,6);
        path.quadraticCurveTo(bend.x,bend.y,next.x,next.y);
      }
      path.closePath();
      ctx.save();
      ctx.lineJoin=ctx.lineCap="round";
      for(const [width,paint,opacity] of Array.from({length:30},(_,i)=>[160-i*4,i<13?worn:stone,.032+i*.008])) {
        ctx.lineWidth=width;
        ctx.strokeStyle=paint;
        ctx.globalAlpha=opacity;
        ctx.stroke(path);
      }
      ctx.globalAlpha=.38;
      for(const route of routes) {
        route.points.forEach((point,i)=>{
          const {x,y}=worldPoint(point);
          const next=worldPoint(route.points[Math.min(i+1,48)]);
          const angle=Math.atan2(next.y-y,next.x-x);
          for(const side of [-1,1]) {
            const offset=side*(39+noise(x,i,2)*30);
            ctx.fillStyle=i%3?worn:stone;
            ctx.beginPath();
            ctx.ellipse(x-Math.sin(angle)*offset,y+Math.cos(angle)*offset,6+i%7,3+i%6,angle,0,Math.PI*2);
            ctx.fill();
          }
        });
      }
      ctx.globalAlpha=1;
      // Worn stone shoulders merge into the meadow along the actual banks.
      for(const platform of location.terraces) {
        const apron=new Path2D();
        for(const [col,row,rx,ry] of platform) {
          const p=worldPoint([col,row]);
          apron.moveTo(p.x+rx*TILE,p.y);
          apron.ellipse(p.x,p.y,rx*TILE,ry*TILE,0,0,2*Math.PI);
        }
        ctx.save();
        ctx.clip(apron);
        for(const [width,opacity] of Array.from({length:28},(_,i)=>[144-5*i,.014+i*i*.00029])) {
          ctx.globalAlpha=opacity;
          ctx.strokeStyle=stone;
          ctx.lineWidth=width;
          ctx.stroke(deck.shape);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    function rails(ctx,deck) {
      ctx.save();
      ctx.lineJoin=ctx.lineCap="round";
      for(const [dy,width,color] of [[3,15,"#5d414954"],[0,12,"#70536a"],[-3,10,"#b4836d"],[-6,8,"#f8d7a1"],[-8,2,"#fff2c3"]]) {
        ctx.save();
        ctx.translate(0,dy);
        ctx.strokeStyle=color;
        ctx.lineWidth=width;
        ctx.stroke(deck.edge);
        ctx.restore();
      }
      for(const line of deck.lines) {
        let span=0;
        for(const p of line) {
          if(!p.exposed) {span=0;continue;}
          if(span++%15) continue;
          ctx.fillStyle="#674b55";
          ctx.fillRect(p.x-8,p.y-21,16,24);
          ctx.fillStyle="#d0a47c";
          ctx.fillRect(p.x-6,p.y-19,12,20);
          ctx.fillStyle="#ffdda5";
          ctx.fillRect(p.x-6,p.y-19,5,20);
          ctx.fillStyle="#916c62";
          ctx.fillRect(p.x-10,p.y-23,20,9);
          ctx.fillStyle="#ffebba";
          ctx.fillRect(p.x-9,p.y-24,18,6);
        }
      }
      ctx.restore();
    }

    function garden(ctx,location,platforms,floor,centerShape) {
      const {surface}=location;
      const valid=(x,y)=>surface.ground[Math.floor(y/surface.cell)*surface.cols+Math.floor(x/surface.cell)];
      const plants=["fern","mushrooms","wildflowers","flowerBush","mossRocks"];
      ctx.save();
      const land=new Path2D(floor);
      land.addPath(centerShape);
      ctx.clip(land);
      for(const [i,prop] of location.props.entries()) {
        const {x,y,scale}=prop;
        const radius=128*scale;
        const shade=ctx.createRadialGradient(x,y,0,x,y,radius*1.35);
        shade.addColorStop(0,"#163e496a");
        shade.addColorStop(.58,"#24534e57");
        shade.addColorStop(1,"#21584a00");
        ctx.fillStyle=shade;
        ctx.fillRect(x-2*radius,y-2*radius,4*radius,4*radius);
        // The tinted silhouette follows the sprite's outline and stays on the terrain.
        ctx.save();
        ctx.translate(x,y);
        ctx.transform(.75,0,-.4,-.31,0,0);
        ctx.globalAlpha=.22;
        ctx.filter="brightness(0.23) blur(4px)";
        frame(ctx,prop.id,prop.index,0,0,scale);
        ctx.restore();
        for(let j=0;j<8;j++) {
          const side=j%2?1:-1;
          const px=x+side*(.48+noise(i,j,47)*.76)*radius;
          const py=y+(noise(i,j,31)-.56)*radius*.63;
          if(!valid(px-25,py)||!valid(px+25,py)||!valid(px,py-36)) continue;
          const index=(i+j*3)%plants.length;
          const size=[.14,.108,.089,.235,.22][index]*(.76+noise(i,j,5)*.49);
          const half=128*size;
          if(valid(px-half,py-half)&&valid(px+half,py-half)&&valid(px-half,py)&&valid(px+half,py))
            frame(ctx,"forestDetails",plants[index],px,py,size);
        }
      }
      // Small tufts follow the rim and soften the material boundary.
      for(const platform of platforms) for(const points of platform.lines) {
        for(let j=0;j<points.length;j+=4) {
          const p=points[j];
          if(!p.exposed) continue;
          const t=noise(j,p.x,4);
          const x=p.x+(platform.center.x-p.x)*(.018+.09*t);
          const y=p.y+(platform.center.y-p.y)*(.018+.09*t);
          if(t>.52 && valid(x-16,y-22) && valid(x+16,y-22)) frame(ctx,"forestDetails",t>.76?"fern":"wildflowers",x,y,.06+t*.056);
        }
      }
      ctx.restore();
    }

    function waterfall(ctx, fall, time) {
      const gradient = ctx.createLinearGradient(fall.x - 26, 0, fall.x + 26, 0);
      gradient.addColorStop(0, "#74d8ed80");
      gradient.addColorStop(.40, "#b8fbffeb");
      gradient.addColorStop(.68, "#e5fcffe8");
      gradient.addColorStop(1, "#6fd1ed8c");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(fall.x - 25, fall.y);
      ctx.quadraticCurveTo(fall.x - 19, fall.y + 76, fall.x - 37, fall.y + 180);
      ctx.quadraticCurveTo(fall.x - 7, fall.y + 200, fall.x + 27, fall.y + 175);
      ctx.quadraticCurveTo(fall.x + 18, fall.y + 77, fall.x + 25, fall.y);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 7; i++) {
        const x = fall.x + (i - 3) * 6.5;
        const y = fall.y + (i * 27 + time * 121) % 158;
        ctx.strokeStyle = i % 2 ? "#e4fdffbd" : "#6acde698";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y + 10, x - 1, y + 22); ctx.stroke();
      }
      const mist = ctx.createRadialGradient(fall.x, fall.y + 179, 2, fall.x, fall.y + 179, 48);
      mist.addColorStop(0, "#f5fcffcb"); mist.addColorStop(1, "#f5fcff00");
      ctx.fillStyle = mist;
      ctx.fillRect(fall.x - 48, fall.y + 131, 96, 96);
    }

    function build(location, materials) {
      const canvas = document.createElement("canvas");
      canvas.width = WORLD.width; canvas.height = WORLD.height;
      const ctx = canvas.getContext("2d");
      const surfaces=materials.map(material=>({
        meadow:wrapMaterial(ctx,material,"meadow",832),
        worn:wrapMaterial(ctx,material,"worn",704),
        paving:wrapMaterial(ctx,material,"paving",328),
        cliff:wrapMaterial(ctx,material,"cliff",576),
      }));
      const bridgeStone=surfaces[2].paving;
      const {floor,deck,islands}=masks(location);
      const platforms = location.islands.map((grid, i) => ({
        grid, center: worldPoint(location.terraces[i][0]), ...islands[i], surface:surfaces[i],
      }));
      const shrine = worldPoint([29.5, 20.25]);
      const centerShape = new Path2D();
      centerShape.ellipse(shrine.x, shrine.y, 237, 165, -.07, 0, Math.PI * 2);
      const drops = [9, 50].map(col => {
        const {cols,cell,ground}=location.surface;
        const x=(col+.5)*TILE;
        const index=ground.findLastIndex((v,i)=>v && i%cols===Math.floor(x/cell));
        return {x,y:(Math.floor(index/cols)+1)*cell-5};
      });
      for (const [i, platform] of platforms.entries()) cliff(ctx, platform.shape, platform.center, 151 + i * 7, platform.grid, platform.surface.cliff);
      cliff(ctx, centerShape, shrine, 133, null, surfaces[2].cliff);
      for (const [height,color] of [[30,"#5b6288"],[22,"#8b8390"],[10,"#b6a287"]]) {
        ctx.save();
        ctx.translate(0,height);
        ctx.fillStyle=color;
        ctx.fill(deck.shape);
        ctx.restore();
      }
      for (const point of drops) waterfall(ctx, point, 0);
      ctx.lineJoin=ctx.lineCap="round";
      ctx.fillStyle=bridgeStone;
      ctx.fill(floor);

      for (const platform of [...platforms, { center: shrine, shape: centerShape, surface:surfaces[1] }]) {
        const {shape,edge,surface}=platform;
        ctx.save();
        for(const [offset,width,color] of [[12,14,"#29315088"],[7,12,"#4f673d"],[3,10,"#78953b"],[1,6,"#b1be50"]]) {
          ctx.save();
          ctx.translate(0,offset);
          ctx.strokeStyle=color;
          ctx.lineWidth=width;
          ctx.stroke(edge??shape);
          ctx.restore();
        }
        ctx.clip(shape);
        ctx.fillStyle=surface.meadow;
        ctx.fill(shape);
        ctx.fillStyle="#21696043";
        ctx.fill(shape);
        ctx.strokeStyle=surface.worn;
        ctx.globalAlpha=.46;
        ctx.lineWidth=43;
        ctx.stroke(edge ?? shape);
        ctx.globalAlpha=1;
        ctx.strokeStyle="#d1d66c99";
        ctx.lineWidth=7;
        ctx.stroke(edge ?? shape);
        const {x,y}=platform.center;
        const sun=ctx.createRadialGradient(x-70,y-65,30,x-70,y-65,340);
        sun.addColorStop(0,"#eeeab13c"); sun.addColorStop(1,"#e4f29900");
        ctx.fillStyle=sun;
        ctx.fillRect(x-410,y-405,680,680);
        ctx.restore();
      }

      ctx.save();
      ctx.clip(floor);
      road(ctx,location,bridgeStone,surfaces[1].worn,deck);
      ctx.fillStyle=bridgeStone;
      ctx.fill(deck.shape);
      ctx.restore();
      for(const platform of platforms) for(const points of platform.lines) {
        for(let i=0;i<points.length;i+=7) {
          const p=points[i], n=points[(i+2)%points.length];
          if(!p.exposed || n.x>=p.x || p.y<platform.center.y) continue;
          const seed=noise(p.x,p.y,51);
          if(seed<.34) continue;
          const len=8+seed*28;
          ctx.strokeStyle="#4a653f";
          ctx.lineWidth=2;
          ctx.beginPath();
          ctx.moveTo(p.x,p.y+5);
          ctx.quadraticCurveTo(p.x+5,p.y+len*.62,p.x-1,p.y+len);
          ctx.stroke();
          for(let j=0;j<4;j++) {
            ctx.fillStyle=j%2?"#627f37":"#96ab43";
            ctx.beginPath();
            ctx.ellipse(p.x+(j%2?4:-1),p.y+5+j*len*.21,3,5,j%2?.7:-.6,0,Math.PI*2);
            ctx.fill();
          }
        }
      }
      garden(ctx,location,platforms,floor,centerShape);
      rails(ctx,deck);

      for (const point of drops) frame(ctx,"forestDetails","waterfall",point.x,point.y+24,.54);
      return { image: canvas, drops };
    }

    function animate(ctx, drops, view, time, quality) {
      ctx.save();
      ctx.strokeStyle = "#e9fcffae";
      ctx.lineWidth = 1.7;
      for (const { x, y } of drops) {
        if (x + 55 < view.x || x - 55 > view.x + view.width || y + 200 < view.y || y > view.y + view.height) continue;
        if(quality!=="low") {
          for(let i=0;i<18;i++) {
            const phase=(time*.95+i*.618)%1;
            const dx=(i%2?1:-1)*phase*(10+i*1.54);
            const dy=-Math.sin(Math.PI*phase)*(9+i%9)+phase*13;
            ctx.globalAlpha=.83*(1-phase);
            ctx.fillStyle="#e9ffff";
            ctx.beginPath();
            ctx.arc(x+dx,y+9+dy,1+i%4,0,Math.PI*2);
            ctx.fill();
          }
          ctx.globalAlpha=.52;
          ctx.beginPath();
          ctx.ellipse(x,y-2,21+Math.sin(time*5)*3,6,0,0,Math.PI*2);
          ctx.stroke();
        }
        for (let i = 0; i < 4; i++) {
          const phase = (time * .72 + i / 4) % 1;
          ctx.globalAlpha = .68 * (1 - phase);
          ctx.beginPath();
          ctx.moveTo(x - 14 + i * 9, y + 36 + phase * 119);
          ctx.lineTo(x - 16 + i * 9, y + 51 + phase * 119);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    return { build, animate, masks, sky };
  };
})();
