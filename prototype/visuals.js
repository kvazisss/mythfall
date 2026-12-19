(() => {
  "use strict";
  const library = globalThis.mythfallVisualAssets;
  const game = globalThis.Mythfall;
  if (!library || !game) return;

  const options={quality:"high",numbers:true,shake:false,reduced:false,zoom:1.12};
  const sizes = {
    knight: .56, archer: .56, mage: .56, druid: .56, berserker: .60, assassin: .56, necromancer: .58, summon: .79,
    slime: .42, wolf: .47, golem: .58, shooter: .44, bomb: .48,
    witch: .46, spirit: .48, fairy: .43, boar: .55, beetle: .41,
    king: .53, alpha: .58, colossus: .56, ent: .46,
  };
  const xp = { 1:"green", 5:"blue", 25:"purple", 100:"red", 500:"gold" };
  const zoneEffects = {
    "Корни": ["roots","roots_rise",true], "Удар руками": ["slam","ground_impact"],
    "Шипы": ["spikes","spikes_rise"], "Ветки": ["branches","branch_impact"],
    "Прыжок": ["kingFx","landing_burst"], "Рывок": ["alphaFx","swipe",true],
    "Споры": ["colossusFx","emit"], "Взрыв": ["explosion","burst"],
  };
  const instantEffects = {
    summon: ["witchFx","spawn_burst"],
    heal: ["fairyFx","recipient_pulse"],
    empower: ["spiritFx","recipient_marker"],
  };
  const entPages = {
    roots:"rootsActor", arm_slam:"slamActor", wood_spikes:"spikesActor", falling_branches:"branchesActor",
  };
  const images = new Map(), requested = new Set(), actors = new WeakMap();
  let background;
  let poseLayer;

  function load(id) {
    if (!library[id] || requested.has(id)) return;
    requested.add(id);
    const image = new Image();
    image.onload = () => { images.set(id, image); };
    image.src = library[id].url;
  }
  function frame(ctx,id,index,x,y,scale,angle=0) {
    load(id);
    const image=images.get(id), sheet=library[id], f=sheet?.frames[index];
    if(!image||!f) return false;
    const pivot=f.pivot??sheet.pivot;
    if(angle) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      x=0; y=0;
    }
    ctx.drawImage(image,f.x,f.y,f.width,f.height,x-pivot.x*scale,y-pivot.y*scale,f.width*scale,f.height*scale);
    if(angle) ctx.restore();
    return true;
  }
  function clip(ctx,id,key,time,x,y,scale,angle=0) {
    const c=library[id]?.clips?.[key];
    if(!c) return false;
    const step=Math.max(0,Math.floor(time*c.fps));
    const offset=c.loop?step%c.frames.length:Math.min(step,c.frames.length-1);
    return frame(ctx,id,c.frames[offset],x,y,scale,angle);
  }
  function samplePose(id, key, time) {
    load(id);
    const sheet = library[id], animation = sheet?.clips?.[key];
    if (!animation?.frames.length || !images.has(id)) return null;
    const phase = Math.max(0, time * animation.fps);
    const step = Math.floor(phase);
    const index = n => animation.frames[animation.loop ? n % animation.frames.length : Math.min(n, animation.frames.length - 1)];
    return { id, key, first: index(step), next: index(step + 1), mix: phase - step };
  }

  // Common mobs share blended frames. Recycle the oldest small canvas at the cap.
  const mobPoses=new Map();
  function drawPose(ctx, pose, previous, fade, x, y, scale, shared, flash) {
    if(shared && !previous && !flash) {
      const blend=Math.round(pose.mix*16);
      const key=pose.id+":"+pose.first+":"+pose.next+":"+blend;
      const cached=mobPoses.get(key);
      const sheet=library[pose.id], rect=sheet.frames[pose.first], pivot=rect.pivot??sheet.pivot;
      if(cached) {
        ctx.drawImage(cached,x-pivot.x*scale,y-pivot.y*scale,rect.width*scale,rect.height*scale);
        return true;
      }
      let tile;
      if(mobPoses.size>=128) {
        const oldest=mobPoses.keys().next().value;
        tile=mobPoses.get(oldest);
        mobPoses.delete(oldest);
      } else tile=document.createElement("canvas");
      tile.width=rect.width;
      tile.height=rect.height;
      const paint=tile.getContext("2d");
      paint.globalCompositeOperation="lighter";
      paint.globalAlpha=1-blend/16;
      frame(paint,pose.id,pose.first,pivot.x,pivot.y,1);
      paint.globalAlpha=blend/16;
      frame(paint,pose.id,pose.next,pivot.x,pivot.y,1);
      mobPoses.set(key,tile);
      ctx.drawImage(tile,x-pivot.x*scale,y-pivot.y*scale,rect.width*scale,rect.height*scale);
      return true;
    }
    if (!flash && !previous && (pose.first === pose.next || pose.mix === 0)) {
      return frame(ctx, pose.id, pose.first, x, y, scale);
    }
    // Blend in a transparent layer so overlapping poses retain a solid silhouette.
    const parts = [[pose.id, pose.first, (1 - pose.mix) * fade], [pose.id, pose.next, pose.mix * fade]];
    if (previous) {
      parts.push([previous.id,previous.first,(1-previous.mix)*(1-fade)]);
      if(previous.mix) parts.push([previous.id,previous.next,previous.mix*(1-fade)]);
    }
    let left = 0, top = 0, right = 0, bottom = 0;
    for (const [id, index] of parts) {
      const sheet = library[id], f = sheet.frames[index], pivot = f.pivot ?? sheet.pivot;
      left = Math.max(left, Math.ceil(pivot.x));
      top = Math.max(top, Math.ceil(pivot.y));
      right = Math.max(right, Math.ceil(f.width - pivot.x));
      bottom = Math.max(bottom, Math.ceil(f.height - pivot.y));
    }
    poseLayer ??= document.createElement("canvas");
    const width = left + right, height = top + bottom;
    if (poseLayer.width < width) poseLayer.width = width;
    if (poseLayer.height < height) poseLayer.height = height;
    const layer = poseLayer.getContext("2d");
    layer.clearRect(0, 0, width, height);
    layer.globalCompositeOperation = "lighter";
    for (const [id, index, weight] of parts) {
      if (weight <= 0) continue;
      layer.globalAlpha = weight;
      frame(layer, id, index, left, top, 1);
    }
    if(flash) {
      layer.globalCompositeOperation="source-atop";
      layer.globalAlpha=options.reduced?.22:.58;
      layer.fillStyle="#fff6ec";
      layer.fillRect(0,0,width,height);
    }
    ctx.drawImage(poseLayer, 0, 0, width, height, x - left * scale, y - top * scale, width * scale, height * scale);
    return true;
  }
  const duration=(id,key)=>{
    const c=library[id]?.clips?.[key];
    return c?c.frames.length/c.fps:0;
  };
  const facing=angle=>["e","s","w","n"][(Math.round(angle/(Math.PI/2))+4)%4];

  function forestNoise(col,row,salt=0) {
    let value=Math.imul(col+11,374761393)+Math.imul(row+31,668265263)+Math.imul(salt+1,144269);
    value=Math.imul(value^(value>>>13),1274126177);
    return ((value^(value>>>16))>>>0)/4294967296;
  }

  function forestLight(ctx,x,y,r,color) {
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color);
    glow.addColorStop(1,"#00000000");
    ctx.fillStyle=glow;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function terrainPattern(ctx,image,sheet,index,size) {
    const swatch=document.createElement("canvas");
    const tile=sheet.frames[index];
    swatch.width=swatch.height=size;
    swatch.getContext("2d").drawImage(image,tile.x,tile.y,tile.width,tile.height,0,0,size,size);
    return ctx.createPattern(swatch,"repeat");
  }

  function shoreline(rows,tile,padding) {
    const shape=new Path2D();
    if(!rows.length) return shape;
    const top=rows[0], bottom=rows.at(-1);
    const middle=row=>(row.left+row.right+1)*tile/2;
    const points=[[middle(top),top.row*tile-padding],
      ...rows.map(({row,right})=>[(right+1)*tile+padding,(row+.5)*tile]),
      [middle(bottom),(bottom.row+1)*tile+padding],
      ...rows.slice().reverse().map(({row,left})=>[left*tile-padding,(row+.5)*tile])];
    const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    shape.moveTo(...midpoint(points.at(-1),points[0]));
    for(let i=0;i<points.length;i++) {
      shape.quadraticCurveTo(...points[i],...midpoint(points[i],points[(i+1)%points.length]));
    }
    shape.closePath();
    return shape;
  }

  function dressForest(layer,open,wet,landmarks,treadMask) {
    const {TILE,ROWS,COLS}=game;
    const props=[];
    const trees=["deepCanopy","sunlitCanopy","pines","deepCanopy"];
    const understory=["flowerBush","fern","wildflowers","mushrooms","fern"];
    const add=(index,x,y,scale,opacity=1)=>props.push({id:"forestDetails",index,x,y,scale,opacity});
    const pond=[];

    for(let row=1;row<ROWS-1;row++) for(let col=1;col<COLS-1;col++) {
      const tone=forestNoise(col,row);
      const x=(col+.28+forestNoise(col,row,1)*.52)*TILE;
      const y=(row+.34+forestNoise(col,row,2)*.52)*TILE;
      if(wet(col,row)) {
        pond.push({col,row,x,y});
        if(tone>.67) {
          layer.strokeStyle=tone>.84?"#c0f6f57f":"#75c6cf68";
          layer.lineWidth=1.5;
          layer.beginPath();
          layer.moveTo(x-9,y);
          layer.quadraticCurveTo(x,y+3,x+12,y);
          layer.stroke();
        }
        continue;
      }
      if(open(col,row)) {
        const road=layer.isPointInPath(treadMask,x,y);
        const edge=!open(col-1,row)||!open(col+1,row)||!open(col,row-1)||!open(col,row+1);
        const nearLandmark=landmarks.some(prop=>Math.hypot(prop.x-x,prop.y-y)<72);
        if(road) {
          if(tone<.32) continue;
          layer.fillStyle=tone>.60?"#f5d79482":"#97735186";
          ellipse(layer,x,y,1.3+tone*2.7,.8+tone*1.35);
          layer.fill();
          if(tone>.79) {
            ellipse(layer,x+7,y-3,1.8,1.1);
            layer.fill();
            ellipse(layer,x-5,y+5,5.4,1.7);
            layer.fill();
          } else if(tone<.47) {
            layer.strokeStyle="#73573c28";
            layer.lineWidth=2.2;
            layer.beginPath();
            layer.moveTo(x-7,y+6);
            layer.quadraticCurveTo(x,y+3,x+10,y+5);
            layer.stroke();
          }
        } else {
          layer.strokeStyle=tone>.51?"#d4d9836b":"#294d3269";
          layer.lineWidth=1.65;
          layer.beginPath();
          for(let i=0;i<3;i++) {
            const dx=(i-1)*3.1, dy=3.5+forestNoise(col,row,i+5)*5;
            layer.moveTo(x+dx,y);
            layer.quadraticCurveTo(x+dx,y-dy*.48,x+dx*1.55,y-dy);
          }
          layer.stroke();
          if(tone>(edge ? .55 : nearLandmark ? .66 : .84)) {
            const kind=understory[Math.floor(forestNoise(col,row,4)*understory.length)];
            add(kind,x,y+3,(kind==="flowerBush" ? .125 : .11)+forestNoise(col,row,5)*.045,.90);
          }
        }
        continue;
      }
      if(landmarks.some(prop=>Math.hypot(prop.col-col,prop.row-row)<1.70)) continue;
      const shore=wet(col,row+1)||wet(col-1,row)||wet(col+1,row)||wet(col,row-1);
      const edge=open(col,row+1)||open(col-1,row)||open(col+1,row)||open(col,row-1);
      const inner=open(col,row+2)||open(col-2,row)||open(col+2,row)||open(col,row-2);
      if(shore) {
        if(tone>.26) add("mossRocks",x,y,.18+tone*.17);
      } else if((edge&&tone>.21) || (inner&&tone>.42) || tone>.77) {
        const shade=forestNoise(col,row,7);
        const kind=trees[Math.floor(shade*trees.length)];
        const scale=edge ? .41+shade*.23 : .44+shade*.21;
        add(kind,x,y,scale,edge||inner ? 1 : .66);
      }
    }

    for(const prop of landmarks) {
      const {x,y,index}=prop;
      if(index==="forest_prop_cottage") {
        forestLight(layer,x+31,y+4,65,"#f8b05e46");
        add("lantern",x+44,y+6,.28);
        add("fence",x-66,y+10,.25);
        props.push(prop);
      } else if(index==="forest_prop_arch") {
        forestLight(layer,x+15,y+2,59,"#f8bc6f35");
        add("pillars",x+66,y+5,.39);
        add("mossRocks",x-54,y+4,.22);
        add("lantern",x-43,y+8,.22);
        props.push(prop);
      } else if(prop.id==="runeTree") {
        forestLight(layer,x,y,91,"#b974fa43");
        add("purpleTree",x,y,.86);
        add("mushrooms",x-70,y+8,.28);
        add("flowerBush",x+74,y+7,.29);
      } else {
        forestLight(layer,x,y+3,72,"#77edf746");
        add("crystal",x,y,prop.scale*.63);
        add("mossRocks",x-44,y+8,.22);
        add("wildflowers",x+27,y+13,.155);
        add("fallenLog",x+(prop.col%2?54:-54),y+9,.34);
      }
    }

    let waterfall=null;
    if(pond.length) {
      const middle=pond.reduce((sum,point)=>sum+point.col,0)/pond.length;
      const north=pond[0].row;
      const fall=pond.filter(point=>point.row<=north+1).sort((a,b)=>Math.abs(a.col-middle)-Math.abs(b.col-middle))[0];
      waterfall={x:(fall.col+.50)*TILE,y:(fall.row+1.65)*TILE};
      forestLight(layer,waterfall.x,waterfall.y,93,"#7fefed4e");
      add("waterfall",waterfall.x,waterfall.y,.76);
      for (const point of pond.filter(point=>point.row>fall.row+1 && forestNoise(point.col,point.row,11)>.78).slice(0,12)) {
        add("lilyPads",point.x,point.y+5,.21+forestNoise(point.col,point.row,12)*.15);
      }
    }
    props.sort((a,b)=>a.y-b.y);
    const scenery=[];
    for(const prop of props) {
      if(prop.scale>=.39 && prop.index!=="waterfall") {
        const tree=/Canopy|Tree|pines/.test(prop.index);
        scenery.push({...prop,depth:prop.y-12*prop.scale,split:tree?62:46,wind:tree?1:0,
          light:prop.index==="crystal"?"#65f7ff":null, footprint:[]});
        continue;
      }
      layer.globalAlpha=prop.opacity??1;
      frame(layer,prop.id,prop.index,prop.x,prop.y,prop.scale);
    }
    layer.globalAlpha=1;
    return {waterfall,scenery};
  }

  function buildArena() {
    const { TILE, ROWS, COLS, WORLD, tiles, waterTiles, forestRoutes, forestLandmarks }=game;
    const sheet=library.terrain;
    const bg=document.createElement("canvas");
    bg.width=WORLD.width;
    bg.height=WORLD.height;
    const layer=bg.getContext("2d",{alpha:false});
    layer.fillStyle="#15322b";
    layer.fillRect(0,0,bg.width,bg.height);
    const terra=images.get("terrain");
    const family=id=>sheet.families.find(entry=>entry.id===id).offset;
    const sample=(grid,x,y)=>x>=0&&x<COLS&&y>=0&&y<ROWS?grid[y*COLS+x]:0;
    const open=(x,y)=>sample(tiles,x,y);
    const wet=(x,y)=>sample(waterTiles,x,y);
    const around=(test,x,y)=>test(x-1,y-1)+test(x,y-1)+test(x-1,y)+test(x,y);
    const canopyCorner=(x,y)=>around(open,x,y)+around(wet,x,y)<2;
    const mask=(test,x,y)=>Number(test(x,y))+2*Number(test(x+1,y))+4*Number(test(x+1,y+1))+8*Number(test(x,y+1));
    const treeOffset=family("canopy_corners");
    const waterRows=[];
    for(let row=0;row<ROWS;row++) for(let col=0;col<COLS;col++) {
      const tree=mask(canopyCorner,col,row);
      const index=tree?treeOffset+tree:0;
      const f=sheet.frames[index];
      layer.drawImage(terra,f.x,f.y,f.width,f.height,col*TILE,row*TILE,TILE,TILE);
      if(wet(col,row)) {
        const span=waterRows.at(-1);
        if(span?.row===row) span.right=col;
        else waterRows.push({row,left:col,right:col});
      }
    }
    layer.fillStyle=terrainPattern(layer,terra,sheet,7,TILE);
    layer.fill(shoreline(waterRows,TILE,10));
    layer.fillStyle=terrainPattern(layer,terra,sheet,6,TILE);
    layer.fill(shoreline(waterRows,TILE,4));
    const path=document.createElement("canvas");
    path.width=bg.width;
    path.height=bg.height;
    const paint=path.getContext("2d");
    paint.lineJoin="round";
    paint.lineCap="round";
    const floorMask=new Path2D(), treadMask=new Path2D();
    for(let row=0;row<ROWS;row++) for(let col=0;col<COLS;col++) {
      if(open(col,row)) floorMask.rect(col*TILE,row*TILE,TILE,TILE);
    }
    paint.clip(floorMask);
    layer.save();
    layer.clip(floorMask);
    for (const [i,[col,row,rx]] of game.forestClearings.entries()) {
      const x=(col+.5)*TILE, y=(row+.5)*TILE, r=rx*TILE*1.45;
      const grass=layer.createRadialGradient(x,y,0,x,y,r);
      grass.addColorStop(0,i%3===0?"#bbce702c":"#31583131");
      grass.addColorStop(1,"#51794100");
      layer.fillStyle=grass;
      layer.fillRect(x-r,y-r,2*r,2*r);
    }
    layer.fillStyle=layer.strokeStyle="#6a853c48";
    layer.lineCap=layer.lineJoin="round";
    layer.lineWidth=34;
    for(const [i,route] of forestRoutes.entries()) {
      const trail=new Path2D();
      const edges=[];
      const last=route.points.length-1;
      for (let j=0;j<=last;j++) {
        const [x,y]=route.points[j], [ax,ay]=route.points[Math.max(j-1,0)];
        const [bx,by]=route.points[Math.min(j+1,last)];
        const length=Math.hypot(bx-ax,by-ay);
        const nx=(ay-by)/length, ny=(bx-ax)/length;
        const half=route.tread*(.42+.056*Math.sin(j*.33+i)+.031*Math.sin(j*1.03+i))*Math.min(1,.70+Math.min(j,last-j)*.12);
        const px=(x+.5)*TILE, py=(y+.5)*TILE+Math.sin(j*.52+i)*3.1;
        const side=[px+nx*half,py+ny*half];
        if(j) trail.lineTo(...side);
        else trail.moveTo(...side);
        edges.push([px-nx*half,py-ny*half]);
      }
      for (const side of edges.reverse()) trail.lineTo(...side);
      trail.closePath();
      const cap=route.tread*.288;
      for (const [col,row] of [route.points[0],route.points[last]]) {
        const x=(col+.5)*TILE, y=(row+.5)*TILE;
        // The cap follows the same winding as the trail so crossing paths fill consistently.
        trail.moveTo(x+cap,y);
        trail.arc(x,y,cap,0,-Math.PI*2,true);
        trail.closePath();
      }
      layer.stroke(trail);
      layer.save();
      layer.strokeStyle="#ba904e64";
      layer.lineWidth=16;
      layer.stroke(trail);
      layer.restore();
      layer.fillStyle="#ba904e42";
      layer.fill(trail);
      paint.fill(trail);
      treadMask.addPath(trail);
    }
    layer.restore();
    paint.globalCompositeOperation="source-in";
    paint.fillStyle=terrainPattern(paint,terra,sheet,3,TILE);
    paint.fillRect(0,0,path.width,path.height);
    if(images.has("forestDetails")) {
      paint.globalCompositeOperation="source-atop";
      paint.fillStyle="#92714a43";
      paint.fillRect(0,0,path.width,path.height);
    }
    layer.drawImage(path,0,0);
    const props=[];
    const landmarks=[];
    // Stage recognizable silhouettes against a forest edge and leave the trail itself clear.
    for(const entry of forestLandmarks) {
      let nearest=null;
      for(let y=entry.row-4;y<=entry.row+4;y++) for(let x=entry.col-4;x<=entry.col+4;x++){
        if(open(x,y)||wet(x,y)||!open(x,y+1)||landmarks.some(prop=>Math.hypot(prop.col-x,prop.row-y)<2.5)) continue;
        const distance=Math.hypot(entry.col-x,entry.row-y);
        if(!nearest||distance<nearest.distance) nearest={col:x,row:y,distance};
      }
      if(nearest) landmarks.push({...entry,...nearest,x:(nearest.col+.5)*TILE,y:(nearest.row+.94)*TILE});
    }
    if(images.has("forestDetails")) return {image:bg,...dressForest(layer,open,wet,landmarks,treadMask)};
    for(let row=1;row<ROWS-1;row++) for(let col=1;col<COLS-1;col++) {
      if(open(col,row)||wet(col,row)||landmarks.some(prop=>Math.hypot(prop.col-col,prop.row-row)<1.9)) continue;
      const edge=open(col,row+1)||open(col-1,row)||open(col+1,row);
      const shore=wet(col,row+1)||wet(col-1,row)||wet(col+1,row);
      const inner=open(col,row+2)||open(col-2,row)||open(col+2,row)||open(col,row-2);
      if(!edge&&!shore&&!inner) continue;
      const seed=(row*59+col*97+row*col*11)%53;
      const point={x:(col+.5)*TILE,y:(row+.5)*TILE};
      if(shore&&seed<23) props.push({...point,id:"rock",index:seed%3,scale:.45});
      else if((edge&&seed<14)||(inner&&seed<11)) props.push({...point,id:"canopy",index:seed%3,scale:.62+seed*.012});
      else if(edge&&seed<24) props.push({...point,id:"pilot",index:"forest_prop_oak",scale:.37+seed*.009});
      else if(edge&&(seed===28||seed===35)) props.push({...point,id:"rock",index:seed%3,scale:.40});
    }
    props.push(...landmarks);
    props.sort((a,b)=>a.y-b.y);
    for(const prop of props) frame(layer,prop.id,prop.index,prop.x,prop.y,prop.scale);
    return {image:bg,waterfall:null};
  }
  const skyArena=globalThis.createSkyArena?.({frame,noise:forestNoise});
  const fireArena=globalThis.createFireArena?.({frame,noise:forestNoise});
  const skyMaterials=["south","west","north","east"];
  let skyBackground;
  let fireBackground;
  let shadowStamp;
  function shadow(ctx,point,radius,role) {
    if(!shadowStamp) {
      shadowStamp=document.createElement("canvas");
      shadowStamp.width=shadowStamp.height=96;
      const paint=shadowStamp.getContext("2d");
      const falloff=paint.createRadialGradient(48,48,0,48,48,48);
      falloff.addColorStop(0,"#11203999");
      falloff.addColorStop(.54,"#1d224570");
      falloff.addColorStop(1,"#17244200");
      paint.fillStyle=falloff;
      paint.fillRect(0,0,96,96);
    }
    const w=radius*(role==="wolf"?1.65:1.54);
    const h=radius*(role==="slime"?.71:.56);
    ctx.drawImage(shadowStamp,point.x-w*.82,point.y-h*.78,w*2,h*2);
  }
  function visibleProps(location,view) {
    const props=location.props ?? background?.scenery ?? [];
    return props.filter(({x,y,scale})=>x+128*scale>=view.x && x-128*scale<=view.x+view.width &&
      y+36*scale>=view.y && y-234*scale<=view.y+view.height);
  }
  let occlusionLayer;
  function fadingSprite(image,rect,cut,fade) {
    if(!occlusionLayer) {
      occlusionLayer=document.createElement("canvas");
      occlusionLayer.width=occlusionLayer.height=256;
    }
    const layer=occlusionLayer.getContext("2d");
    layer.clearRect(0,0,256,256);
    layer.drawImage(image,rect.x,rect.y,rect.width,rect.height,0,0,rect.width,rect.height);
    const mask=layer.createLinearGradient(0,cut-15,0,cut+37);
    mask.addColorStop(0,"rgba(0,0,0,"+fade+")");
    mask.addColorStop(1,"black");
    layer.globalCompositeOperation="destination-in";
    layer.fillStyle=mask;
    layer.fillRect(0,0,256,256);
    layer.globalCompositeOperation="source-over";
    return occlusionLayer;
  }
  function drawProp(ctx,prop,time,debug=false) {
    const {x,y,id,index,scale,split}=prop, sheet=library[id], image=images.get(id);
    if(!image) return;
    const rect=sheet.frames[index], pivot=rect.pivot??sheet.pivot;
    const top=y-pivot.y*scale, left=x-pivot.x*scale, width=rect.width*scale;
    const cut=pivot.y-split, height=cut*scale;
    ctx.save();
    ctx.globalAlpha=prop.opacity??1;
    const faded=prop.fade<.99;
    const source=faded?fadingSprite(image,rect,cut,prop.fade):image;
    const sx=faded?0:rect.x, sy=faded?0:rect.y;
    if(prop.wind && options.quality!=="low") {
      const sway=prop.wind*(Math.sin(time*1.65+x*.016)+.35*Math.sin(time*3.4+y))*.013;
      const overlap=3;
      const botCut=Math.max(0,cut-overlap);
      const topCut=Math.min(rect.height,cut+overlap);
      ctx.drawImage(source,sx,sy+botCut,rect.width,rect.height-botCut,left,top+botCut*scale,width,(rect.height-botCut)*scale);
      ctx.transform(1,0,sway,1,-sway*(top+height),0);
      ctx.drawImage(source,sx,sy,rect.width,topCut,left,top,width,topCut*scale);
    } else {
      ctx.drawImage(source,sx,sy,rect.width,rect.height,left,top,width,rect.height*scale);
    }
    ctx.globalAlpha*=prop.fade??1;
    if(options.quality!=="low") {
      if(id==="fireDetails") {
        // Animated volcanic props: smoke, flickering flames, furnace glow, embers & portal energy
        if(index==="forge") {
          // Billowing animated smoke from both chimneys (left & right chimney rims)
          const chimneys=[
            { cx: left + width * .295, cy: top + rect.height * scale * .315, r0: 6.5 * scale },
            { cx: left + width * .745, cy: top + rect.height * scale * .155, r0: 7.5 * scale },
          ];
          for(const [ci, ch] of chimneys.entries()) {
            for(let i=0;i<5;i++) {
              const phase=(time*.46 + i*.20 + ci*.11 + x*.003)%1;
              const px=ch.cx - phase*28*scale + Math.sin(time*1.9 + i*1.7 + ci)*5*scale;
              const py=ch.cy - phase*54*scale;
              const rad=ch.r0*(.7 + phase*1.9);
              const alpha=Math.sin(phase*Math.PI)*.42*(prop.fade??1);
              ctx.save();
              ctx.globalAlpha=alpha;
              const sg=ctx.createRadialGradient(px,py,rad*.1,px,py,rad);
              sg.addColorStop(0,"rgba(225,214,204,0.85)");
              sg.addColorStop(.55,"rgba(155,142,138,0.52)");
              sg.addColorStop(1,"rgba(90,80,82,0)");
              ctx.fillStyle=sg;
              ctx.beginPath();
              ctx.arc(px,py,rad,0,Math.PI*2);
              ctx.fill();
              ctx.restore();
            }
          }
          // Flickering furnace hearth glow & rising sparks
          const flick=.5+.5*Math.sin(time*7.5+x)+.22*Math.sin(time*13.2+y);
          const fx=left+width*.67, fy=top+rect.height*scale*.56;
          ctx.save();
          ctx.globalCompositeOperation="screen";
          forestLight(ctx,fx,fy,scale*(46+flick*12),"#ff9c3870");
          for(let i=0;i<3;i++) {
            const p=(time*.9+i*.33+x*.01)%1;
            ctx.globalAlpha=Math.sin(p*Math.PI)*.85;
            ctx.fillStyle=i%2?"#ffe88a":"#ff9234";
            ctx.beginPath();
            ctx.arc(fx+Math.sin(time*4+i*2.1)*12*scale,fy-p*32*scale,1.6*scale,0,Math.PI*2);
            ctx.fill();
          }
          ctx.restore();
        } else if(index==="brazier") {
          const fx=left+width*.50, fy=top+rect.height*scale*.26;
          const flick=.5+.5*Math.sin(time*9.2+x*1.3)+.25*Math.sin(time*15.7+y);
          ctx.save();
          ctx.globalCompositeOperation="screen";
          forestLight(ctx,fx,fy,scale*(44+flick*11),"#ff9a2e6a");
          // Animated dancing flame tip + rising sparks
          ctx.fillStyle="rgba(255,228,118,"+(.42+flick*.26).toFixed(2)+")";
          ctx.beginPath();
          ctx.ellipse(fx+Math.sin(time*11+x)*2.2*scale,fy-2*scale,7*scale,11*scale*(.88+flick*.22),0,0,Math.PI*2);
          ctx.fill();
          for(let i=0;i<3;i++) {
            const p=(time*1.15+i*.33+x*.02)%1;
            ctx.globalAlpha=Math.sin(p*Math.PI)*.9;
            ctx.fillStyle=i===0?"#fff0a8":"#ff8a2a";
            ctx.beginPath();
            ctx.arc(fx+Math.sin(time*5.5+i*2.3)*8*scale,fy-p*34*scale,1.5*scale,0,Math.PI*2);
            ctx.fill();
          }
          ctx.restore();
        } else if(index==="crystalCluster") {
          const cx=left+width*.50, cy=top+rect.height*scale*.56;
          const pulse=.5+.5*Math.sin(time*2.6+x);
          ctx.save();
          ctx.globalCompositeOperation="screen";
          forestLight(ctx,cx,cy,scale*(64+pulse*16),"#ffae3358");
          ctx.fillStyle="#fff0a6";
          ctx.globalAlpha*=pulse*.85;
          ctx.beginPath();
          spark(ctx,cx+10*scale,cy-18*scale,scale*8);
          ctx.fill();
          ctx.restore();
        } else if(index==="arch") {
          const cx=left+width*.50, cy=top+rect.height*scale*.60;
          const pulse=.5+.5*Math.sin(time*2.9+x);
          ctx.save();
          ctx.globalCompositeOperation="screen";
          forestLight(ctx,cx,cy,scale*(72+pulse*16),"#ffbe4d55");
          ctx.restore();
        } else if(index==="charredTree") {
          const rx=left+width*.50, ry=top+rect.height*scale*.82;
          ctx.save();
          ctx.globalCompositeOperation="screen";
          for(let i=0;i<2;i++) {
            const p=(time*.55+i*.5+x*.013)%1;
            ctx.globalAlpha=Math.sin(p*Math.PI)*.75;
            ctx.fillStyle="#ff9938";
            ctx.beginPath();
            ctx.arc(rx+(i?14:-14)*scale+Math.sin(time*2.5+i)*6*scale,ry-p*42*scale,1.5*scale,0,Math.PI*2);
            ctx.fill();
          }
          ctx.restore();
        }
      } else if(prop.light) {
        const pulse=.5+.5*Math.sin(time*2.35+x);
        const cy=y-scale*(index==="lantern"?136:index==="purpleTree"?92:89);
        const cx=x-(index==="lantern"?42*scale:0);
        ctx.globalCompositeOperation="screen";
        forestLight(ctx,cx,cy,scale*(84+pulse*12),prop.light+"62");
        if(index==="crystal" || index==="purpleTree") {
          ctx.fillStyle="#efffff";
          ctx.globalAlpha*=pulse;
          ctx.beginPath();
          spark(ctx,cx+32*scale,cy-53*scale,scale*9);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    if(debug) {
      ctx.strokeStyle="#ffe273";
      ctx.strokeRect(x-width*.41,top+scale*20,width*.82,height-scale*20);
      ctx.strokeStyle="#ff465a";
      for(const base of prop.footprint) {
        ctx.beginPath();
        ctx.arc(base.x,base.y,base.r,0,Math.PI*2);
        ctx.stroke();
      }
      ctx.fillStyle="#132746";
      ctx.fillRect(x-16,prop.depth-1,32,3);
      ctx.fillText(Math.round(prop.depth),x,prop.depth-4);
    }
  }
  function fadeProp(prop,player,dt,warnings,threats) {
    const {x,y,scale,depth,split}=prop;
    const overlaps=(body,r)=>Math.abs(body.x-x)<105*scale+r && body.y+r>y-(prop.type==='arch'?166:204)*scale &&
      body.y-48-r<y-split*scale;
    const hidden=(player.y<depth && overlaps(player,9)) || warnings.some(w=>overlaps(w,w.radius));
    const danger=threats.some(foe=>foe.y<depth && overlaps(foe,foe.radius));
    const target=hidden ? .32 : danger ? .56 : 1;
    const opacity=prop.fade??1;
    prop.fade=opacity+(target-opacity)*(1-Math.exp(-dt*15));
  }
  function arena(ctx,view,time=0,location=game.MAPS.forest,dynamic=false) {
    const ready=terrain(ctx,view,time,location);
    if(ready&&!dynamic) {
      for(const prop of visibleProps(location,view).sort((a,b)=>a.depth-b.depth)) {
        prop.fade=1;
        drawProp(ctx,prop,time);
      }
    }
    return ready;
  }
  function terrain(ctx,view,time,location) {
    if(location.id==="fire") {
      load("fireMaterials"); load("fireDetails");
      if(!fireArena || !images.has("fireMaterials") || !images.has("fireDetails")) return false;
      fireBackground??=fireArena.build(location,{image:images.get("fireMaterials"),sheet:library.fireMaterials});
      const { WORLD }=game;
      const x=Math.max(0,view.x), y=Math.max(0,view.y);
      const w=Math.min(WORLD.width-x,view.x+view.width-x), h=Math.min(WORLD.height-y,view.y+view.height-y);
      fireArena.drawLava(ctx,fireBackground.lavaPat,view,time,options.quality);
      if(w>0&&h>0) ctx.drawImage(fireBackground.image,x,y,w,h,x,y,w,h);
      fireArena.animate(ctx,fireBackground.vents,view,time,options.quality);
      return true;
    }
    if(location.id==="sky") {
      for (const id of skyMaterials) load(id);
      if(!skyArena || !["pilot","forestDetails",...skyMaterials].every(id=>images.has(id))) return false;
      skyBackground??=skyArena.build(location,skyMaterials.map(id=>({image:images.get(id),sheet:library[id]})));
      const { WORLD }=game;
      const x=Math.max(0,view.x), y=Math.max(0,view.y);
      const w=Math.min(WORLD.width-x,view.x+view.width-x), h=Math.min(WORLD.height-y,view.y+view.height-y);
      skyArena.sky(ctx,view,time,options.quality);
      if(w>0&&h>0) ctx.drawImage(skyBackground.image,x,y,w,h,x,y,w,h);
      skyArena.animate(ctx,skyBackground.drops,view,time,options.quality);
      return true;
    }
    const deps=["terrain","pilot","canopy","rock","runeTree","forestDetails"];
    if(!images.has("terrain")) return false;
    const ready=deps.every(id=>images.has(id));
    if(!background||(!background.complete&&ready)) {
      background={...buildArena(),complete:ready};
    }
    const { WORLD }=game;
    const x=Math.max(0,view.x), y=Math.max(0,view.y);
    const w=Math.min(WORLD.width-x,view.width);
    const h=Math.min(WORLD.height-y,view.height);
    if(w>0&&h>0) ctx.drawImage(background.image,x,y,w,h,x,y,w,h);
    const falls=background.waterfall;
    if(falls && falls.x>x-75 && falls.x<x+w+75 && falls.y>y-75 && falls.y<y+h+75) {
      ctx.save();
      ctx.strokeStyle="#c7faf6";
      ctx.lineWidth=1.7;
      for(let i=0;i<3;i++) {
        const phase=(time*.9+i/3)%1;
        ctx.globalAlpha=.48*(1-phase);
        ellipse(ctx,falls.x,falls.y+phase*29,10+phase*32,3+phase*8);
        ctx.stroke();
      }
      ctx.restore();
    }
    if(options.quality!=="low") {
      // Gentle drifting forest fireflies / sunlit pollen motes
      const count=options.quality==="medium"?10:20;
      ctx.save();
      ctx.globalCompositeOperation="screen";
      for(let i=0;i<count;i++) {
        const fx=((i*317+71)%WORLD.width)+Math.sin(time*.65+i*1.3)*26;
        const fy=((i*239+43)%WORLD.height)+Math.cos(time*.55+i*1.7)*18;
        if(fx<x-20||fx>x+w+20||fy<y-20||fy>y+h+20) continue;
        const glow=.35+.65*Math.pow(.5+.5*Math.sin(time*2.2+i*2.1),2);
        ctx.globalAlpha=glow*.68;
        ctx.fillStyle=i%3===0?"#9ef7ff":"#ffe98c";
        ctx.beginPath();
        ctx.arc(fx,fy,2.0+(i%2)*.9,0,Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
    return true;
  }

  function renderPosition(unit, simulationTime, dt) {
    let state=actors.get(unit);
    if(!state) {
      state = {
        sampleX: unit.x, sampleY: unit.y, x: unit.x, y: unit.y,
        dir: "s", time: simulationTime, movingUntil: -1, clock: 0,
      };
      actors.set(unit,state);
    }
    if (dt === 0) return state;
    if (simulationTime !== state.time) {
      const dx = unit.x - state.sampleX, dy = unit.y - state.sampleY;
      if (Math.hypot(dx, dy) > .12) {
        const angle = Math.atan2(dy, dx);
        state.angle = angle;
        const direction = ["e", "s", "w", "n"].indexOf(state.dir) * Math.PI / 2;
        const difference = Math.abs(Math.atan2(Math.sin(angle - direction), Math.cos(angle - direction)));
        if (!state.moving || difference > Math.PI / 4 + .13) state.dir = facing(angle);
        state.movingUntil = simulationTime + .075;
      }
      state.sampleX = unit.x;
      state.sampleY = unit.y;
      state.time = simulationTime;
    }
    state.moving = simulationTime < state.movingUntil;
    const blend = 1 - Math.exp(-dt * 24);
    state.x += (unit.x - state.x) * blend;
    state.y += (unit.y - state.y) * blend;
    state.clock += dt;
    return state;
  }
  const skeletonImg = (() => { const i = new Image(); i.onload = () => {}; i.src = "../public/assets/atlases/summon_skeleton_v01.webp"; return i; })();

  function skeleton(ctx, sk, now) {
    if (!skeletonImg.complete || !skeletonImg.naturalWidth) return false;
    const prevTime = actors.get(sk)?.time ?? now;
    const dt = Math.min(.05, Math.max(0, now - prevTime));
    const state = renderPosition(sk, now, dt);
    const face = sk.facing < 0 ? -1 : 1;
    const phase = state.clock * 11 + (sk.phase ?? 0);

    // Smooth spawn rise (first 0.28s) & expiry fade-out (last 0.35s)
    const spawnAge = sk.spawnAt !== undefined ? Math.max(0, now - sk.spawnAt) : 1;
    const spawnT = Math.min(1, spawnAge / .28);
    const spawnEase = spawnT < 1 ? (1 - Math.pow(1 - spawnT, 3)) : 1;
    const fadeOut = Math.max(0, Math.min(1, (sk.expires - now) / .35));
    const alpha = Math.max(0, Math.min(1, spawnEase * fadeOut));
    if (alpha <= .01) return true;

    // Walk hop + waddle tilt + squash-stretch, or gentle idle breathing
    const stepWave = Math.sin(phase);
    const hop = state.moving ? Math.abs(stepWave) * 5.2 : 0;
    const tilt = state.moving ? stepWave * .13 : Math.sin(state.clock * 3.5 + (sk.phase ?? 0)) * .03;
    let sx = state.moving ? (1 + (Math.abs(stepWave) - .5) * .12) : (1 - Math.sin(state.clock * 4 + (sk.phase ?? 0)) * .025);
    let sy = state.moving ? (1 - (Math.abs(stepWave) - .5) * .12) : (1 + Math.sin(state.clock * 4 + (sk.phase ?? 0)) * .035);
    sy *= .18 + .82 * spawnEase;
    sx *= 1.18 - .18 * spawnEase;

    // Melee strike windup -> lunge -> follow-through (0.26s)
    const strikeAge = sk.strikeAt !== undefined ? (now - sk.strikeAt) : 9;
    const strikeP = (strikeAge >= 0 && strikeAge < .26) ? (strikeAge / .26) : 0;
    let lunge = 0, strikeRot = 0;
    if (strikeP > 0) {
      if (strikeP < .25) {
        const w = strikeP / .25;
        lunge = -3.5 * w;
        strikeRot = -.18 * w;
      } else {
        const s = Math.sin(((strikeP - .25) / .75) * Math.PI);
        lunge = 8.5 * s;
        strikeRot = .30 * s;
      }
    }

    ctx.save();
    // Subtle spectral spawn ring during rise
    if (spawnT < 1 && !options.reduced) {
      ctx.save();
      ctx.globalAlpha = (1 - spawnT) * .75;
      ctx.strokeStyle = "#5cffc4";
      ctx.lineWidth = 2;
      ellipse(ctx, state.x, state.y, 8 + spawnT * 14, 4 + spawnT * 6);
      ctx.stroke();
      ctx.restore();
    }

    const sinkY = (1 - fadeOut) * 6;
    ctx.translate(state.x + face * lunge, state.y - hop + sinkY);
    ctx.rotate(face * (tilt + strikeRot));
    ctx.scale(face * sx, sy);
    ctx.globalAlpha = alpha;
    ctx.drawImage(skeletonImg, 0, 0, 128, 128, -24, -44, 48, 48);

    // Clean mini spectral sword-arc right on strike peak
    if (strikeP >= .22 && strikeP <= .85 && !options.reduced) {
      const arcP = (strikeP - .22) / .63;
      ctx.globalAlpha = Math.sin(arcP * Math.PI) * .85 * alpha;
      ctx.strokeStyle = "#7bffcf";
      ctx.lineWidth = 3.2 * (1 - arcP) + 1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(6, -18, 22, -.95 + arcP * .45, .85 + arcP * .35);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  function unit(ctx,unit,state,now,role,swing,active,playerHit=false,deathAge=null) {
    const { x: drawX, y: drawY } = state;
    const isFrozen = unit.frozenUntil > now;
    if (isFrozen) {
      if (state.frozenClock === undefined) state.frozenClock = state.clock;
    } else if (state.frozenClock !== undefined) {
      state.frozenClock = undefined;
    }
    let id=role, dir=state.dir, anim=state.moving && !isFrozen ? "walk" : "idle", t=isFrozen ? state.frozenClock : state.clock;
    // A melee swing can arrive on the same tick as a dash or a rage cast.
    const cast=unit.castPose;
    const axe=unit.heroCue?.hand && unit.heroCue.started>=cast?.started;
    const cue=cast && !axe && now-cast.started<.32 ? cast : unit.heroCue;
    const action=cue?.hand==="right"?"attack_right":cue?.action;
    const rate=cue?.window ? Math.max(1,duration(role,action+"_"+dir)/cue.window) : 1;
    if(deathAge !== null) {
      anim="death"; t=deathAge;
      dir=state.pose?.key.split("_").at(-1) ?? dir;
    } else if(unit.hitAt !== undefined && now - unit.hitAt < duration(role,"hit_"+dir)) {
      anim="hit"; t=now-unit.hitAt;
    } else if(cue && (now-cue.started)*rate < duration(role,action+"_"+dir)) {
      anim=action; t=(now-cue.started)*rate;
      if(cue.angle !== undefined) dir=facing(cue.angle);
    } else if(role==="knight" && swing) {
      dir=facing(swing.arc); anim="attack"; t=swing.max-swing.ttl;
    } else if(role==="knight" && active && !state.moving) {
      anim="active"; t=.23;
    } else if(unit.hit>0 || (playerHit && unit.hitAt === undefined)) {
      if(id==="ent") id="entDeath";
      anim="hit"; t=unit.hit>0 ? .12-unit.hit : .10;
    } else if(unit.artCue) {
      const cue=unit.artCue;
      dir=facing(cue.angle);
      if(role==="ent") id=entPages[cue.action]??role;
      const windup=id.endsWith("Actor")?cue.action+"_windup":role==="bomb"?"arm":"windup";
      const clipName=cue.released===undefined?(duration(id,windup+"_"+dir)>0?windup:cue.action):cue.action;
      const since=now-(cue.released??cue.started);
      const wait=cue.released===undefined&&["king","alpha","colossus","ent","bomb"].includes(role)?1.35:0;
      if(since<Math.max(duration(id,clipName+"_"+dir),wait) && library[id]?.clips?.[clipName+"_"+dir]) {
        anim=clipName; t=since;
      } else {
        id=role; dir=state.dir;
      }
    }
    const scale=sizes[role]*(unit.kind==="elite"?1.32:1);
    if(deathAge===null || deathAge<.38) {
      if(unit.kind==="elite") {
        const pulse=.5+.5*Math.sin(now*4.6+drawX*.02);
        ctx.save();
        ctx.strokeStyle="#c79cf2";
        ctx.fillStyle="#8e52d928";
        ctx.lineWidth=2.2;
        ctx.beginPath();
        ctx.ellipse(drawX,drawY+1,unit.radius*(1.12+pulse*.09),unit.radius*(.46+pulse*.04),0,0,2*Math.PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle="#f1dcff";
        ctx.globalAlpha=.55+pulse*.35;
        ctx.beginPath();
        spark(ctx,drawX-unit.radius*.95,drawY-4-pulse*4,3.4);
        spark(ctx,drawX+unit.radius*.95,drawY-2-(1-pulse)*4,3.0);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle="#15153135";
      ctx.beginPath();
      ctx.ellipse(drawX,drawY-1,unit.radius*.76,unit.radius*.22,0,0,2*Math.PI);
      ctx.fill();
    }
    const pose = samplePose(id, anim + "_" + dir, t)
      ?? samplePose(role, (state.moving ? "walk_" : "idle_") + state.dir, state.clock);
    if (!pose) return false;
    if (state.pose && (state.pose.id !== pose.id || state.pose.key !== pose.key)) {
      state.outgoing = state.pose;
      state.transitionStart = state.clock;
    }
    state.pose = pose;
    const transition = anim==="hit" ? .035 : action==="attack" && cue?.window ? Math.min(.065,cue.window*.25) : .065;
    const u = state.outgoing ? Math.min(1, (state.clock - state.transitionStart) / transition) : 1;
    const fade = u*u*(3-2*u);
    if (fade === 1) state.outgoing = null;
    const flash=unit.hit>.052 || now-unit.hitAt<.075;
    return drawPose(ctx,pose,state.outgoing,fade,drawX,drawY,scale,unit.kind==="mob",flash);
  }

  function drawWorldPickup(ctx, kind, x, y, time) {
    const bob = Math.sin(time * 4.4 + x * .03) * 2.4;
    ctx.save();
    ctx.translate(x, y - 7 + bob);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1d1a2b";
    ctx.lineWidth = 2.4;
    if (kind === "heart") {
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-13, 1, -13, -10, -5.5, -10);
      ctx.bezierCurveTo(-1.5, -10, 0, -6.5, 0, -5);
      ctx.bezierCurveTo(0, -6.5, 1.5, -10, 5.5, -10);
      ctx.bezierCurveTo(13, -10, 13, 1, 0, 9);
      ctx.closePath();
      ctx.fillStyle = "#f25c73";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffc7cf";
      ellipse(ctx, -4.2, -5.2, 2.5, 1.5);
      ctx.fill();
    } else if (kind === "magnet") {
      ctx.beginPath();
      ctx.arc(0, 1, 8.5, Math.PI, 0, false);
      ctx.lineTo(8.5, 8);
      ctx.lineTo(4, 8);
      ctx.lineTo(4, 1);
      ctx.arc(0, 1, 4, 0, Math.PI, true);
      ctx.lineTo(-4, 8);
      ctx.lineTo(-8.5, 8);
      ctx.closePath();
      ctx.fillStyle = "#69ccf5";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f26b6b";
      ctx.fillRect(-8.3, 4.2, 4.1, 3.6);
      ctx.fillRect(4.2, 4.2, 4.1, 3.6);
      ctx.strokeRect(-8.3, 4.2, 4.1, 3.6);
      ctx.strokeRect(4.2, 4.2, 4.1, 3.6);
    } else if (kind === "hourglass") {
      ctx.fillStyle = "#8ae5ff";
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.lineTo(7, -9);
      ctx.lineTo(1.8, 0);
      ctx.lineTo(7, 9);
      ctx.lineTo(-7, 9);
      ctx.lineTo(-1.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe39c";
      ctx.beginPath();
      ctx.moveTo(-4, 8);
      ctx.lineTo(4, 8);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8b45c";
      ctx.fillRect(-8.5, -10.5, 17, 3);
      ctx.fillRect(-8.5, 7.5, 17, 3);
      ctx.strokeRect(-8.5, -10.5, 17, 3);
      ctx.strokeRect(-8.5, 7.5, 17, 3);
    } else if (kind === "bomb") {
      ctx.beginPath();
      ctx.arc(0, 2, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = "#484569";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#8f8bb8";
      ellipse(ctx, -3, -1, 2.8, 1.8);
      ctx.fill();
      ctx.fillStyle = "#e8b45c";
      ctx.fillRect(-2.8, -8.5, 5.6, 3.4);
      ctx.strokeRect(-2.8, -8.5, 5.6, 3.4);
      ctx.beginPath();
      ctx.moveTo(1, -8.5);
      ctx.quadraticCurveTo(5, -13, 8.5, -10.5);
      ctx.stroke();
      ctx.fillStyle = "#ffe37a";
      ctx.beginPath();
      spark(ctx, 9, -10.5, 4.2);
      ctx.fill();
    } else if (kind === "boots") {
      ctx.fillStyle = "#d99d62";
      ctx.beginPath();
      ctx.moveTo(-6, -9);
      ctx.lineTo(1, -9);
      ctx.lineTo(1, 2);
      ctx.lineTo(9, 4);
      ctx.lineTo(9, 9);
      ctx.lineTo(-7, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#8cf0df";
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-13, -8);
      ctx.lineTo(-10, -2);
      ctx.lineTo(-13, 1);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (kind === "rage") {
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.quadraticCurveTo(8, -5, 9, 3);
      ctx.quadraticCurveTo(7, 10, 0, 10);
      ctx.quadraticCurveTo(-7, 10, -9, 3);
      ctx.quadraticCurveTo(-8, -5, 0, -11);
      ctx.closePath();
      ctx.fillStyle = "#f25e38";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffe37a";
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(4.5, 1, 3.5, 6);
      ctx.quadraticCurveTo(0, 8.5, -3.5, 6);
      ctx.quadraticCurveTo(-4.5, 1, 0, -4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.restore();
      return false;
    }
    ctx.restore();
    return true;
  }

  function object(ctx,item,time) {
    let id, key="idle", scale=.27;
    if(item.kind==="xp") id="pickup_xp_"+xp[item.value];
    else if(item.kind==="gold") id="pickup_coin";
    else if(item.kind==="mini"||item.kind==="final") {
      id="pickup_chest_"+item.kind; key="closed"; scale=.38;
    } else {
      const bob = Math.sin(time * 4.4 + item.x * .03) * 2.4;
      if (frame(ctx, "worldPickups", item.kind, item.x, item.y + 4 + bob, .25)) return true;
      return drawWorldPickup(ctx, item.kind, item.x, item.y, time);
    }
    return id?clip(ctx,id,key,time+item.x*.024,item.x,item.y+2,scale):false;
  }
  const otherPantheon = globalThis.createPantheonEffects?.(clip);
  const fire = { coal: "#773020", red: "#cf5128", orange: "#ff9348", amber: "#ffc46e", light: "#ffefb0" };

  function fireBlade(ctx, x, y, angle, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = fire.red;
    ctx.beginPath();
    ctx.moveTo(-26, 13);
    ctx.quadraticCurveTo(-3, -18, 30, -10);
    ctx.quadraticCurveTo(10, -2, 1, 12);
    ctx.quadraticCurveTo(-14, 8, -26, 13);
    ctx.fill();
    ctx.strokeStyle = fire.light;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-16, 5);
    ctx.quadraticCurveTo(6, -14, 30, -10);
    ctx.stroke();
    ctx.restore();
  }

  function phoenixSilhouette(ctx, x, y, scale, wingbeat) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const lift = Math.sin(wingbeat) * 9;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = fire.red;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(15, -16, 39, -25 + lift);
      ctx.quadraticCurveTo(31, -6, 24, 4 + lift * .3);
      ctx.lineTo(32, -1 + lift * .5);
      ctx.quadraticCurveTo(20, 15, 6, 13);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = fire.amber;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, 6);
      ctx.quadraticCurveTo(16, -12, 36, -22 + lift);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = fire.light;
    ctx.beginPath();
    ctx.moveTo(-4, 17);
    ctx.quadraticCurveTo(-10, -2, -2, -9);
    ctx.quadraticCurveTo(5, -12, 10, -4);
    ctx.lineTo(5, -3);
    ctx.quadraticCurveTo(8, 11, -4, 17);
    ctx.fill();
    ctx.fillStyle = fire.orange;
    ctx.beginPath();
    ctx.moveTo(-4, 11);
    ctx.quadraticCurveTo(-6, 20, -14, 28);
    ctx.quadraticCurveTo(3, 25, 7, 9);
    ctx.fill();
    ctx.restore();
  }

  function pantheonPresence(ctx, field, player, now) {
    const { attack } = field;
    const time = now - field.started;
    if (attack.shape === "orbit" && field.done < field.pulses) {
      const angle = field.facing + time * 5;
      for (const [i, point] of game.pantheonOrbit(player, attack.area, angle).entries()) {
        if (otherPantheon?.orbit[attack.id]) {
          otherPantheon.orbit[attack.id](ctx, point, angle + i * Math.PI * 2 / 3, time);
        } else if (attack.id === "ignis_fire_blades_icon") {
          fireBlade(ctx, point.x, point.y, angle + i * Math.PI * 2 / 3 + Math.PI / 2, .78);
        }
      }
    }
    if (attack.target !== "summon") return;
    ctx.save();
    ctx.globalAlpha *= Math.max(0, Math.min(1, (field.expires - now) * 5));
    if (otherPantheon?.summon) {
      otherPantheon.summon(ctx, field, time);
    } else if (attack.id === "ignis_phoenix_icon") {
      ctx.fillStyle = "#ffb56332";
      ellipse(ctx, field.x, field.y, 22, 8);
      ctx.fill();
      phoenixSilhouette(ctx, field.x, field.y - 28 + Math.sin(time * 6) * 4, .76, time * 13);
    }
    ctx.restore();
  }

  function ignisCracks(ctx, radius, rotation) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + rotation;
      ctx.moveTo(Math.cos(a) * radius * .14, Math.sin(a) * radius * .14);
      ctx.lineTo(Math.cos(a + .24) * radius * .55, Math.sin(a + .24) * radius * .55);
      ctx.lineTo(Math.cos(a + i % 2 * .12) * radius, Math.sin(a + i % 2 * .12) * radius);
    }
    ctx.stroke();
  }

  function embers(ctx, count, distance, height, time, seed = 0) {
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996 + seed) % (Math.PI * 2);
      const d = distance * (.35 + (i % 5) * .13) * (.2 + time * .8);
      spark(ctx, Math.cos(a) * d, Math.sin(a) * d * .62 - height * time, (2 + i % 3) * Math.max(.18, 1 - time));
    }
    ctx.fill();
  }

  function fireball(ctx, e, time, t) {
    const r = e.radius;
    clip(ctx, "explosion", "burst", time, 0, 0, r / 96);
    ctx.save();
    ctx.globalAlpha *= 1 - t * .75;
    const blast = ctx.createRadialGradient(0, 0, 2, 0, 0, r * (.45 + .55 * t));
    blast.addColorStop(0, "#fff6c2dd");
    blast.addColorStop(.42, "#ff8b3099");
    blast.addColorStop(.82, "#c2371844");
    blast.addColorStop(1, "#c2371800");
    ctx.fillStyle = blast;
    ellipse(ctx, 0, 0, r * (.45 + .55 * t), r * (.36 + .44 * t));
    ctx.fill();
    ctx.strokeStyle = fire.amber;
    ctx.lineWidth = 3 * (1 - t) + .8;
    ellipse(ctx, 0, 0, r * (.35 + .65 * t), r * (.26 + .48 * t));
    ctx.stroke();
    ctx.rotate(e.facing);
    ctx.strokeStyle = fire.orange;
    ctx.lineWidth = 8 * (1 - t) + 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-r * (1.1 + t * .18), 0);
    ctx.quadraticCurveTo(-r * .52, -r * .14, -r * .08, 0);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = fire.light;
    embers(ctx, 11, r, 16, t);
  }

  function fireRing(ctx, e, time) {
    const r = e.radius, beat = 1 - (time % .5) / .5;
    const grad = ctx.createRadialGradient(0, 0, r * .45, 0, 0, r * 1.05);
    grad.addColorStop(0, "#f36a2908");
    grad.addColorStop(.78, "#f36a2930");
    grad.addColorStop(1, "#f36a2900");
    ctx.fillStyle = grad;
    ellipse(ctx, 0, 0, r * 1.05, r * 1.05);
    ctx.fill();
    ctx.lineWidth = 8 + beat * 3;
    ctx.strokeStyle = "#b8351ca8";
    ellipse(ctx, 0, 0, r, r);
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = fire.amber;
    ellipse(ctx, 0, 0, r - 1, r - 1);
    ctx.stroke();
    ctx.strokeStyle = fire.orange;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      const length = 9 + (.5 + Math.sin(time * 15 + i * 2) * .5) * 14 + beat * 6;
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.quadraticCurveTo(Math.cos(a + .05) * (r - 4), Math.sin(a + .05) * (r - 4) - length,
        Math.cos(a + .10) * r, Math.sin(a + .10) * r);
    }
    ctx.stroke();
  }

  function fireMeteors(ctx, e, time, t) {
    const r = e.radius;
    const px = e.prepare ? 0 : (e.pulse - 1) * r * .27;
    if (e.prepare) {
      ctx.fillStyle = "#ff8c3820";
      ellipse(ctx, 0, 0, r, r * .76);
      ctx.fill();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = fire.amber;
      ctx.lineWidth = 2.2;
      ellipse(ctx, 0, 0, r, r * .76);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = fire.light;
      ctx.lineWidth = 1.6;
      ellipse(ctx, 0, 0, r * (1 - t * .65), r * .76 * (1 - t * .65));
      ctx.stroke();
    } else {
      clip(ctx, "mageActive", "impact", time, px, 0, r / 112);
    }
    const fall = e.prepare ? t * .85 : .85 + t * .15;
    const sx = px - r * .58 * (1 - fall), sy = -r * 1.25 * (1 - fall);
    clip(ctx, "mageActive", "meteor_path", time, sx, sy, .45);
    ctx.lineCap = "round";
    ctx.strokeStyle = fire.orange;
    ctx.lineWidth = 10 * (1 - t) + 2;
    ctx.beginPath();
    ctx.moveTo(sx - r * .40, sy - r * .80);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.fillStyle = fire.light;
    sparkCore(ctx, sx, sy, 9 - t * 4);
  }

  function sparkCore(ctx, x, y, size) {
    ctx.beginPath();
    spark(ctx, x, y, size);
    ctx.fill();
  }

  function fireBladeHits(ctx, e, _time, t) {
    for (const point of e.points ?? []) {
      ctx.save();
      ctx.translate(point.x - e.x, point.y - e.y);
      ctx.fillStyle = fire.amber;
      embers(ctx, 6, 30, 14, t, e.pulse);
      ctx.restore();
    }
  }

  function firePhoenixHit(ctx, e, _time, t) {
    ctx.strokeStyle = fire.amber;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(side * e.radius * .48, 9, side * e.radius * (.53 + t * .45), -14 - t * 20);
    }
    ctx.stroke();
    ctx.fillStyle = fire.light;
    embers(ctx, 8, e.radius * .92, 26, t, 3.2);
  }

  function fireTrail(ctx, e, time, t) {
    const r = e.radius;
    const cos = Math.cos(e.facing), sin = Math.sin(e.facing);
    ctx.fillStyle = "#fa69252e";
    ellipse(ctx, 0, 0, r, r * .76);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const lx = r * (i / 4 - .5) * 1.18, ly = Math.sin(i * 2 + e.pulse) * r * .16;
      const x = lx * cos - ly * sin, y = lx * sin + ly * cos;
      const spread = 12 + (i % 3) * 3;
      ctx.fillStyle = "#4d1d12b0";
      ellipse(ctx, x, y, spread * 1.6, spread * .68);
      ctx.fill();
      ctx.fillStyle = fire.red;
      ellipse(ctx, x, y, spread, spread * .42);
      ctx.fill();
      ctx.fillStyle = fire.amber;
      sparkCore(ctx, x, y - 6 - (Math.sin(time * 22 + i) + 1) * 6, 4.8 - t * 2);
    }
    ctx.fillStyle = fire.orange;
    embers(ctx, 8, r * .78, 22, t, e.pulse);
  }

  function fireVolcano(ctx, e, time, t) {
    const r = e.radius;
    ctx.fillStyle = e.prepare ? "#fa692522" : "#6b2416a8";
    ellipse(ctx, 0, 0, r, r * .73);
    ctx.fill();
    ctx.strokeStyle = fire.orange;
    ignisCracks(ctx, r * .82, .31);
    if (e.prepare) return;
    clip(ctx, "slam", "dust", time, 0, 4, r / 172);
    // Faceted dark basalt cone with bold outline and glowing lava crater
    ctx.fillStyle = "#3c292b";
    ctx.strokeStyle = "#1f1215";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-r * .44, 10);
    ctx.lineTo(-r * .22, -16);
    ctx.quadraticCurveTo(0, -22, r * .22, -16);
    ctx.lineTo(r * .42, 10);
    ctx.quadraticCurveTo(0, 26, -r * .44, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fire.amber;
    ellipse(ctx, 0, -14, r * .20, r * .07);
    ctx.fill();
    const rise = r * (.34 + Math.sin(t * Math.PI) * .92);
    ctx.lineCap = "round";
    for (const a of [-.42, -.2, 0, .2, .42]) {
      ctx.strokeStyle = a === 0 ? fire.light : fire.orange;
      ctx.lineWidth = (a === 0 ? 7 : 5) * (1 - t * .7) + 1.5;
      ctx.beginPath();
      ctx.moveTo(a * r * .18, -12);
      ctx.quadraticCurveTo(a * r * 1.5, -rise * .88, a * r * 1.05, -rise);
      ctx.stroke();
    }
    ctx.fillStyle = fire.light;
    embers(ctx, 12, r * .72, r * 1.35, t, e.pulse);
  }

  function fireBreath(ctx, e, time, t) {
    const r = e.radius;
    ctx.rotate(e.facing);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -e.width, e.width);
    ctx.closePath();
    ctx.fillStyle = "#f879303c";
    ctx.fill();
    ctx.clip();
    const reach = r * Math.min(1, .34 + t * 2.7);
    for (let i = -3; i <= 3; i++) {
      const angle = i * e.width * .28;
      const end = reach * (1 - Math.abs(i) * .043 + .035 * Math.sin(time * 24 + i));
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = i % 2 ? fire.red : fire.orange;
      ctx.beginPath();
      ctx.moveTo(r * .07, -2);
      ctx.bezierCurveTo(end * .48, -12, end * .80, -12, end, -4 + i);
      ctx.quadraticCurveTo(end * .73, 4, end * .61, 8);
      ctx.quadraticCurveTo(end * .36, 11, r * .07, -2);
      ctx.fill();
      ctx.strokeStyle = fire.light;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(r * .14, 0);
      ctx.quadraticCurveTo(end * .38, -5, end * .76, -2);
      ctx.stroke();
      ctx.restore();
    }
  }

  const ignisEffects = {
    fireball, ring: fireRing, ignis_meteor_shower_icon: fireMeteors, ignis_fire_blades_icon: fireBladeHits,
    ignis_phoenix_icon: firePhoenixHit, ignis_fire_trail_icon: fireTrail, ignis_volcano_icon: fireVolcano, ignis_fire_breath_icon: fireBreath,
  };

  function pantheonEffect(ctx, e, time) {
    const draw = otherPantheon?.effects[e.pantheon] ?? ignisEffects[e.pantheon];
    if (!draw && e.pantheon !== "killBlast") return false;
    const progress = time / e.max;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = ctx.fillStyle = e.color;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    if (draw) draw(ctx, e, time, progress);
    else {
      clip(ctx, "explosion", "burst", time, 0, 0, e.radius / 125);
      const radius = e.radius * (.40 + progress * .60);
      ellipse(ctx, 0, 0, radius, radius);
      ctx.stroke();
      ctx.globalAlpha *= .14;
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  const pickupColors = {
    heart: "#ff7d91", hourglass: "#9ce3ff", magnet: "#9ce9d5", bomb: "#ffbf73", boots: "#a3f0e2", rage: "#ffd06e",
  };
  const xpColors = { 1: "#a0df93", 5: "#8ac4fa", 25: "#c5a6f0", 100: "#ff9d9b", 500: "#ffe490" };

  function ellipse(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function spark(ctx, x, y, size) {
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * .5, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size * .5, y);
    ctx.closePath();
  }

  function pickupGlow(ctx, item, now) {
    const color = pickupColors[item.kind];
    if (!color) return false;
    const wave = .5 + .5 * Math.sin(now * 5 + item.x * .015);
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.globalAlpha *= .15 + wave * .13;
    ellipse(ctx, item.x, item.y + 2, 15 + wave * 2, 5 + wave * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = .45 + wave * .42;
    ctx.beginPath();
    spark(ctx, item.x + 12, item.y - 12 - wave * 5, 2.5);
    ctx.fill();
    ctx.restore();
    return true;
  }

  function pickupAuras(ctx, run, anchor) {
    const { bootsUntil, rageUntil, elapsed } = run;
    const boots = bootsUntil > elapsed;
    const rage = rageUntil > elapsed;
    if (!boots && !rage) return false;
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    if (boots) {
      ctx.save();
      ctx.globalAlpha *= Math.min(1, (bootsUntil - elapsed) * 3);
      ctx.strokeStyle = pickupColors.boots;
      ctx.lineWidth = 1.8;
      if (anchor.moving) {
        ctx.rotate(anchor.angle ?? 0);
        ctx.lineCap = "round";
        const slide = (elapsed * 49) % 12;
        ctx.beginPath();
        for (const lane of [-1, 1]) {
          ctx.moveTo(-11 - slide, 8 * lane);
          ctx.quadraticCurveTo(-24 - slide, 10 * lane, -38 - slide, 14 * lane);
          ctx.moveTo(-41 - slide, 14 * lane);
          ctx.lineTo(-49 - slide, 16 * lane);
        }
        ctx.stroke();
      } else {
        ctx.globalAlpha *= .67;
        ellipse(ctx, 0, 1, 18, 5);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (rage) {
      ctx.globalAlpha *= Math.min(1, (rageUntil - elapsed) * 3);
      ctx.fillStyle = ctx.strokeStyle = pickupColors.rage;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -elapsed * 22;
      ellipse(ctx, 0, 1, 22, 8);
      ctx.stroke();
      ctx.beginPath();
      for (const side of [-1, 1]) {
        spark(ctx, side * 19, -10 - 4 * Math.sin(elapsed * 8 + side), 3.5);
      }
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  function pickupEffect(ctx, e, time, anchor) {
    const progress = time / e.max;
    const color = pickupColors[e.pickupFx];
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ctx.fillStyle = color;
    if (e.pickupFx === "magnet" && anchor) {
      const pull = progress ** 1.6;
      for (const [i, shard] of e.targets.entries()) {
        const dx = shard.x - e.x, dy = shard.y - e.y;
        const limit = Math.min(1, 225 / (Math.hypot(dx, dy) || 1));
        const x = anchor.x + dx * limit * (1 - pull) - dy * limit * Math.sin(progress * Math.PI) * .22;
        const y = anchor.y + dy * limit * (1 - pull) + dx * limit * Math.sin(progress * Math.PI) * .22;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + dx * limit * .12, y + dy * limit * .12);
        ctx.lineTo(x, y);
        ctx.stroke();
        if (!clip(ctx, "pickup_xp_" + xp[shard.value], "idle", time + i * .04, x, y - 5, .15)) {
          ctx.fillStyle = xpColors[shard.value] ?? color;
          ctx.beginPath();
          spark(ctx, x, y - 5, 5);
          ctx.fill();
        }
      }
      ellipse(ctx, anchor.x, anchor.y, 12 + 23 * (1 - progress), 5 + 9 * (1 - progress));
      ctx.stroke();
    } else if (e.pickupFx === "bomb") {
      clip(ctx, "explosion", "burst", time, e.x, e.y, .63);
      if (progress > .23) clip(ctx, "slam", "dust", time - .12, e.x, e.y, .69);
      ellipse(ctx, e.x, e.y, 21 + 100 * progress, 10 + 64 * progress);
      ctx.stroke();
      ctx.beginPath();
      for (const target of e.targets) {
        spark(ctx, target.x - 7 - progress * 8, target.y - 7, 5 * (1 - progress));
        spark(ctx, target.x + 7 + progress * 8, target.y - 14, 6 * (1 - progress));
      }
      ctx.fill();
    } else if (e.pickupFx === "hourglass") {
      const px = anchor?.x ?? e.x, py = anchor?.y ?? e.y;
      const r = 24 + (e.radius || 420) * (1 - (1 - progress) ** 2);
      ctx.globalAlpha = (1 - progress) * .72;
      ctx.strokeStyle = "#b8eeff";
      ctx.lineWidth = 6 * (1 - progress) + 2;
      ellipse(ctx, px, py, r, r * .64);
      ctx.stroke();
      ctx.fillStyle = "#8ae0ff1c";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + progress * .7;
        spark(ctx, px + Math.cos(a) * r, py + Math.sin(a) * r * .64, 6 * (1 - progress));
      }
      ctx.fill();
    } else if (e.pickupFx === "heart") {
      const px = anchor?.x ?? e.x, py = anchor?.y ?? e.y;
      const r = 14 + 26 * progress;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = "#7cf2a8";
      ctx.lineWidth = 3;
      ellipse(ctx, px, py - progress * 14, r, r * .44);
      ctx.stroke();
      ctx.fillStyle = "#ff8fa3";
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + progress * 1.4;
        spark(ctx, px + Math.cos(a) * r * .9, py - 8 - progress * 24 + Math.sin(a) * 6, 4.5 * (1 - progress));
      }
      ctx.fill();
    } else {
      const px = anchor?.x ?? e.x, py = anchor?.y ?? e.y;
      const radius = 12 + 21 * progress;
      ellipse(ctx, px, py, radius, radius * .4);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const angle = i * 2 * Math.PI / 5 + progress;
        spark(ctx, px + Math.cos(angle) * radius, py + Math.sin(angle) * radius * .4 - progress * 20,
          (e.pickupFx === "rage" ? 5 : 3.5) * (1 - progress));
      }
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  function impactEffect(ctx, e, time) {
    const t = Math.min(1, time / e.max);
    ctx.save();
    if (e.impactFx === "mage") {
      const r = e.radius * (.38 + .62 * t);
      ctx.globalAlpha = (1 - t) * (options.reduced ? .55 : .92);
      const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
      grad.addColorStop(0, "#ffffffcc");
      grad.addColorStop(.35, "#e08aff99");
      grad.addColorStop(.75, "#8738d944");
      grad.addColorStop(1, "#8738d900");
      ctx.fillStyle = grad;
      ellipse(ctx, e.x, e.y, r, r);
      ctx.fill();
      ctx.strokeStyle = "#f2ccff";
      ctx.lineWidth = 3 * (1 - t) + 1;
      ellipse(ctx, e.x, e.y, r * .92, r * .92);
      ctx.stroke();
      if (!options.reduced) {
        ctx.fillStyle = "#fff4ff";
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + t * .9;
          spark(ctx, e.x + Math.cos(a) * r * .85, e.y + Math.sin(a) * r * .85, 5.5 * (1 - t));
        }
        ctx.fill();
      }
    } else if (e.impactFx === "archer") {
      ctx.translate(e.x, e.y - 12);
      ctx.rotate(e.angle ?? 0);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#ffe68a";
      ctx.lineWidth = 2.4 * (1 - t) + .8;
      ellipse(ctx, 0, 0, 4 + t * 8, 9 + t * 14);
      ctx.stroke();
      ctx.fillStyle = "#c8ff9e";
      ctx.beginPath();
      spark(ctx, 4 + t * 10, 0, 5 * (1 - t));
      ctx.fill();
    } else if (e.impactFx === "druid") {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#8bf299";
      ctx.lineWidth = 2.2;
      ellipse(ctx, e.x, e.y - 12, 6 + t * 18, 4 + t * 11);
      ctx.stroke();
      ctx.fillStyle = "#d9ff9e";
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + t * 1.6;
        const d = 6 + t * 18;
        ellipse(ctx, e.x + Math.cos(a) * d, e.y - 12 + Math.sin(a) * d * .6, 3.2 * (1 - t), 1.6 * (1 - t));
        ctx.fill();
      }
    } else if (e.impactFx === "berserker") {
      ctx.translate(e.x, e.y - 12);
      ctx.rotate(e.angle ?? 0);
      ctx.globalAlpha = (1 - t) * (options.reduced ? .6 : .95);
      forestLight(ctx, 0, 0, 18 + t * 14, "#ff5c1a66");
      ctx.strokeStyle = "#ff7828";
      ctx.lineWidth = 4.2 * (1 - t) + 1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10 - t * 6, -9 - t * 4);
      ctx.lineTo(12 + t * 8, 9 + t * 4);
      ctx.stroke();
      ctx.strokeStyle = "#fff1b5";
      ctx.lineWidth = 1.8 * (1 - t) + .5;
      ctx.stroke();
      if (!options.reduced) {
        ctx.fillStyle = "#ffd670";
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI / 2) + .45 + t * .8;
          const d = 5 + t * 18;
          spark(ctx, Math.cos(a) * d, Math.sin(a) * d, 4.2 * (1 - t));
        }
        ctx.fill();
      }
    } else if (e.impactFx === "assassin") {
      ctx.translate(e.x, e.y - 12);
      ctx.rotate(e.angle ?? 0);
      ctx.globalAlpha = 1 - t;
      const s = 9 + t * 9;
      ctx.lineCap = "round";
      for (const dir of [1, -1]) {
        ctx.strokeStyle = "#14e8b4";
        ctx.lineWidth = 3.2 * (1 - t) + .8;
        ctx.beginPath();
        ctx.moveTo(-s, -s * .72 * dir);
        ctx.lineTo(s, s * .72 * dir);
        ctx.stroke();
        ctx.strokeStyle = "#e8fff9";
        ctx.lineWidth = 1.4 * (1 - t) + .4;
        ctx.stroke();
      }
      ctx.fillStyle = "#b8fff0";
      ctx.beginPath();
      spark(ctx, 0, 0, 6.5 * (1 - t));
      ctx.fill();
    } else if (e.impactFx === "necromancer") {
      ctx.globalAlpha = (1 - t) * (options.reduced ? .6 : .95);
      const r = 8 + t * 20;
      forestLight(ctx, e.x, e.y - 12, r * 1.15, "#2bf5a855");
      ctx.strokeStyle = "#48ffbe";
      ctx.lineWidth = 2.4 * (1 - t) + .6;
      ellipse(ctx, e.x, e.y - 12, r, r * .64);
      ctx.stroke();
      if (!options.reduced) {
        ctx.fillStyle = "#d8fff0";
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + t * 1.4;
          const d = 6 + t * 16;
          spark(ctx, e.x + Math.cos(a) * d, e.y - 12 + Math.sin(a) * d * .6 - t * 10, 4.2 * (1 - t));
        }
        ctx.fill();
      }
    } else if (e.impactFx === "ricochet") {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#ffe885";
      ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - 12);
      ctx.lineTo(e.toX, e.toY - 12);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      spark(ctx, e.x, e.y - 12, 8 * (1 - t));
      ctx.fill();
    }
    ctx.restore();
    return true;
  }

  function statusOverlay(ctx, enemy, pose, now) {
    const x = pose?.x ?? enemy.x, y = pose?.y ?? enemy.y, r = enemy.radius;
    const frozen = enemy.frozenUntil > now;
    const stunned = enemy.stunUntil > now;
    const moveSlow = enemy.moveSlowUntil > now;
    const attackSlow = enemy.attackSlowUntil > now;
    const burn = !!enemy.burn;
    if (!frozen && !stunned && !moveSlow && !attackSlow && !burn) return;
    ctx.save();
    if (frozen) {
      if (enemy._freezeStart === undefined || now - enemy._freezeStart > 12 || enemy._freezeEnd !== enemy.frozenUntil) {
        if (enemy._freezeStart === undefined || now > (enemy._freezeEnd ?? 0) + 0.05) enemy._freezeStart = now;
        enemy._freezeEnd = enemy.frozenUntil;
      }
      const age = Math.max(0, now - enemy._freezeStart);
      const rem = Math.max(0, enemy.frozenUntil - now);
      // Elastic freeze-in pop (0 -> 0.16s) + subtle thaw tremor (last 0.36s)
      const pop = age < 0.16 ? Math.sin((age / 0.16) * Math.PI * 0.68) / Math.sin(Math.PI * 0.68) : 1;
      const thaw = rem < 0.36 ? 1 - rem / 0.36 : 0;
      const shakeX = thaw > 0 ? Math.sin(now * 62 + enemy.x) * (1.1 + thaw * 1.3) : 0;
      const shimmer = 0.5 + 0.5 * Math.sin(now * 2.8 + enemy.x * 0.05);

      const ink = "#172840";
      const w = Math.max(15, r * 1.18);
      const h = Math.max(24, r * 1.95);

      ctx.save();
      ctx.translate(x + shakeX, y + 2);
      ctx.scale(0.86 + 0.14 * pop, Math.max(0.18, pop));

      // 1. Hand-painted faceted ice base slab (3D rim + dark cartoon ink outline)
      ctx.beginPath();
      ctx.moveTo(-w * 1.05, 2);
      ctx.lineTo(-w * 0.72, 7.5);
      ctx.lineTo(w * 0.68, 8);
      ctx.lineTo(w * 1.08, 1.5);
      ctx.lineTo(w * 0.76, -5.2);
      ctx.lineTo(-w * 0.78, -5.6);
      ctx.closePath();
      ctx.fillStyle = "#2b6399";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.strokeStyle = ink;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-w * 1.02, -0.5);
      ctx.lineTo(-w * 0.68, 4.4);
      ctx.lineTo(w * 0.66, 4.8);
      ctx.lineTo(w * 1.03, -0.8);
      ctx.lineTo(w * 0.72, -5.0);
      ctx.lineTo(-w * 0.74, -5.3);
      ctx.closePath();
      const baseGrad = ctx.createLinearGradient(0, -5, 0, 5);
      baseGrad.addColorStop(0, "rgba(196, 245, 255, 0.88)");
      baseGrad.addColorStop(1, "rgba(86, 178, 232, 0.86)");
      ctx.fillStyle = baseGrad;
      ctx.fill();

      // 2. Main translucent cel-shaded ice block encasing the enemy
      const topL = -w * 0.64, topR = w * 0.56, midL = -w * 0.92, midR = w * 0.90;
      ctx.beginPath();
      ctx.moveTo(-w * 0.78, 2);
      ctx.lineTo(midL, -h * 0.48);
      ctx.lineTo(topL, -h * 0.96);
      ctx.lineTo(w * 0.04, -h * 1.08);
      ctx.lineTo(topR, -h * 0.92);
      ctx.lineTo(midR, -h * 0.44);
      ctx.lineTo(w * 0.78, 2);
      ctx.closePath();
      const bodyGrad = ctx.createLinearGradient(-w, -h, w, 2);
      bodyGrad.addColorStop(0, "rgba(218, 250, 255, 0.54)");
      bodyGrad.addColorStop(0.52, "rgba(116, 212, 248, 0.34)");
      bodyGrad.addColorStop(1, "rgba(42, 118, 184, 0.44)");
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Left bright facet (cel-shaded highlight plane)
      ctx.beginPath();
      ctx.moveTo(-w * 0.78, 2);
      ctx.lineTo(midL, -h * 0.48);
      ctx.lineTo(topL, -h * 0.96);
      ctx.lineTo(-w * 0.22, -h * 0.74);
      ctx.lineTo(-w * 0.32, 2);
      ctx.closePath();
      ctx.fillStyle = "rgba(232, 252, 255, 0.36)";
      ctx.fill();

      // Right shadow facet
      ctx.beginPath();
      ctx.moveTo(w * 0.34, 2);
      ctx.lineTo(w * 0.38, -h * 0.68);
      ctx.lineTo(topR, -h * 0.92);
      ctx.lineTo(midR, -h * 0.44);
      ctx.lineTo(w * 0.78, 2);
      ctx.closePath();
      ctx.fillStyle = "rgba(28, 86, 148, 0.34)";
      ctx.fill();

      // Top crown bevel highlight
      ctx.beginPath();
      ctx.moveTo(topL, -h * 0.96);
      ctx.lineTo(w * 0.04, -h * 1.08);
      ctx.lineTo(topR, -h * 0.92);
      ctx.lineTo(w * 0.08, -h * 0.78);
      ctx.lineTo(-w * 0.22, -h * 0.74);
      ctx.closePath();
      ctx.fillStyle = "rgba(246, 254, 255, 0.58)";
      ctx.fill();

      // Animated diagonal glossy sheen inside the ice block
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-w * 0.78, 2);
      ctx.lineTo(midL, -h * 0.48);
      ctx.lineTo(topL, -h * 0.96);
      ctx.lineTo(w * 0.04, -h * 1.08);
      ctx.lineTo(topR, -h * 0.92);
      ctx.lineTo(midR, -h * 0.44);
      ctx.lineTo(w * 0.78, 2);
      ctx.closePath();
      ctx.clip();
      const sweep = -w * 0.9 + shimmer * w * 1.1;
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.20 + shimmer * 0.14).toFixed(3) + ")";
      ctx.beginPath();
      ctx.moveTo(sweep, -h * 1.15);
      ctx.lineTo(sweep + w * 0.28, -h * 1.15);
      ctx.lineTo(sweep - w * 0.26, 4);
      ctx.lineTo(sweep - w * 0.54, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Cartoon ink outline around the ice block
      ctx.beginPath();
      ctx.moveTo(-w * 0.78, 2);
      ctx.lineTo(midL, -h * 0.48);
      ctx.lineTo(topL, -h * 0.96);
      ctx.lineTo(w * 0.04, -h * 1.08);
      ctx.lineTo(topR, -h * 0.92);
      ctx.lineTo(midR, -h * 0.44);
      ctx.lineTo(w * 0.78, 2);
      ctx.closePath();
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = ink;
      ctx.stroke();

      // Inner facet ridge lines (hand-painted crystal look)
      ctx.beginPath();
      ctx.moveTo(topL, -h * 0.96);
      ctx.lineTo(-w * 0.22, -h * 0.74);
      ctx.lineTo(w * 0.38, -h * 0.68);
      ctx.lineTo(topR, -h * 0.92);
      ctx.moveTo(-w * 0.22, -h * 0.74);
      ctx.lineTo(-w * 0.32, 1);
      ctx.strokeStyle = "rgba(235, 253, 255, 0.72)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // 3. Asymmetric foreground faceted crystal shards at base (2-tone cel-shaded + ink outline)
      const drawShard = (sx, sy, sw, sh, tilt) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tilt);
        // Light left half
        ctx.beginPath();
        ctx.moveTo(-sw, 0);
        ctx.lineTo(0, -sh);
        ctx.lineTo(0, 1.5);
        ctx.closePath();
        ctx.fillStyle = "#c9f6ff";
        ctx.fill();
        // Shadow right half
        ctx.beginPath();
        ctx.moveTo(0, -sh);
        ctx.lineTo(sw, 0);
        ctx.lineTo(0, 1.5);
        ctx.closePath();
        ctx.fillStyle = "#5cb4e6";
        ctx.fill();
        // Ink border
        ctx.beginPath();
        ctx.moveTo(-sw, 0);
        ctx.lineTo(0, -sh);
        ctx.lineTo(sw, 0);
        ctx.lineTo(0, 1.8);
        ctx.closePath();
        ctx.lineWidth = 1.9;
        ctx.lineJoin = "round";
        ctx.strokeStyle = ink;
        ctx.stroke();
        ctx.restore();
      };
      drawShard(-w * 0.72, 3.2, Math.max(4.5, w * 0.24), Math.max(10, h * 0.34), -0.34);
      drawShard(w * 0.74, 2.8, Math.max(4.2, w * 0.22), Math.max(9.5, h * 0.31), 0.38);
      drawShard(w * 0.14, 4.4, Math.max(3.6, w * 0.18), Math.max(7.5, h * 0.23), 0.12);

      // 4. Cracking lines during thaw (last 0.36s)
      if (thaw > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, thaw * 1.4);
        ctx.beginPath();
        ctx.moveTo(-w * 0.12, -h * 0.82);
        ctx.lineTo(w * 0.06, -h * 0.56);
        ctx.lineTo(-w * 0.16, -h * 0.34);
        ctx.lineTo(w * 0.08, -h * 0.12);
        ctx.moveTo(w * 0.06, -h * 0.56);
        ctx.lineTo(w * 0.34, -h * 0.44);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.strokeStyle = "#f2feff";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Floating animated frost sparkles
      if (!options.reduced) {
        for (let i = 0; i < 3; i++) {
          const ph = (now * 1.55 + i * 0.33 + enemy.x * 0.01) % 1;
          const a = i * 2.1 + now * 0.9;
          const fx = Math.cos(a) * (w * 0.78);
          const fy = -h * 0.18 - ph * (h * 0.78);
          ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          spark(ctx, fx, fy, 3.2 * (0.65 + 0.35 * Math.sin(ph * Math.PI)));
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    } else if (moveSlow || attackSlow) {
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "#172840aa";
      ellipse(ctx, x, y + 1, r + 3.5, r * .46 + 2);
      ctx.stroke();
      ctx.strokeStyle = moveSlow ? "#8eeeff" : "#80ccff";
      ctx.lineWidth = 1.6;
      ellipse(ctx, x, y + 1, r + 3.5, r * .46 + 2);
      ctx.stroke();
      if (!options.reduced) {
        for (let i = 0; i < 2; i++) {
          const a = now * 1.8 + i * Math.PI + enemy.x * 0.03;
          ctx.fillStyle = "#dcf9ff";
          ctx.beginPath();
          spark(ctx, x + Math.cos(a) * (r + 3.5), y + 1 + Math.sin(a) * (r * .46 + 2), 2.5);
          ctx.fill();
        }
      }
    }
    if (burn) {
      ctx.strokeStyle = "#ff8c38";
      ctx.lineWidth = 1.8;
      ellipse(ctx, x, y + 1, r + 2, r * .42 + 1.5);
      ctx.stroke();
      if (!options.reduced) {
        for (let i = 0; i < 2; i++) {
          const phase = (now * 3.4 + i * .5 + enemy.x * .02) % 1;
          const fx = x + (i ? 1 : -1) * r * .55;
          const fy = y - 4 - phase * 14;
          ctx.globalAlpha = 1 - phase;
          ctx.fillStyle = i ? "#ffd466" : "#ff6b2b";
          ctx.beginPath();
          spark(ctx, fx, fy, 3.6 * (1 - phase * .4));
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (stunned) {
      const sy = y - r * 1.45 - 12;
      ctx.fillStyle = "#ffe47a";
      ctx.strokeStyle = "#6e4612";
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const a = now * 5.2 + i * Math.PI * 2 / 3;
        const sx = x + Math.cos(a) * (r * .7 + 4);
        const cy = sy + Math.sin(a) * 4.2;
        ctx.beginPath();
        spark(ctx, sx, cy, 4);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function shieldDome(ctx, anchor, radius, now) {
    const pulse = .5 + .5 * Math.sin(now * 3.8);
    const r = radius + 11;
    ctx.save();
    const grad = ctx.createRadialGradient(anchor.x - 4, anchor.y - 16, 2, anchor.x, anchor.y - 10, r);
    grad.addColorStop(0, "rgba(210, 246, 255, " + (.14 + pulse * .06).toFixed(3) + ")");
    grad.addColorStop(.72, "rgba(116, 214, 255, .18)");
    grad.addColorStop(1, "rgba(182, 238, 255, .42)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y - 10, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b8ecff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "#ffffffaa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y - 10, r - 3, -2.35, -1.25);
    ctx.stroke();
    ctx.restore();
  }

  function chestBeacon(ctx, chest, now) {
    if (options.quality === "low") return;
    const pulse = .5 + .5 * Math.sin(now * 3.2 + chest.x);
    const h = 68 + pulse * 14;
    const w = chest.kind === "final" ? 24 : 16;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const grad = ctx.createLinearGradient(chest.x, chest.y, chest.x, chest.y - h);
    grad.addColorStop(0, chest.kind === "final" ? "#ffdc7366" : "#f5c85c48");
    grad.addColorStop(1, "#ffdc7300");
    ctx.fillStyle = grad;
    ctx.fillRect(chest.x - w / 2, chest.y - h, w, h);
    ctx.restore();
  }

  function rageAura(ctx,p,time) {
    if (clip(ctx,"berserkerActive","aura_loop",time,p.x,p.y-6,.60)) return;
    ctx.save();
    ctx.translate(p.x,p.y-2);
    ctx.strokeStyle="#ff873b";
    ctx.lineWidth=2;
    ellipse(ctx,0,0,22,8);
    ctx.stroke();
    if(!options.reduced) {
      forestLight(ctx,0,-12,39,"#ff633d85");
      ctx.fillStyle="#ffcb64";
      for(let i=0;i<3;i++) embers(ctx,4,22,32,(time*1.6+i/3)%1,i*2);
    }
    ctx.restore();
  }

  function pairedSlash(ctx,e,progress) {
    const axes=e.weaponHero==="berserker";
    const time=e.max-e.ttl;
    const scale=(e.radius/82)*(axes?(e.rage?1.14:1.05):1.02);
    ctx.save();
    ctx.translate(e.x,e.y-6);
    ctx.rotate(e.arc);
    if(axes && e.hand==="right") ctx.scale(1,-1);
    const drawn=axes
      ? clip(ctx,"berserkerWeapon","swing_e",time*1.35+.05,0,0,scale,0)
      : clip(ctx,"assassinWeapon","slash_e",time*1.35+.04,0,0,scale,0);
    if(!options.reduced) {
      const fade=Math.max(0,1-progress);
      ctx.globalAlpha=fade*(axes?(e.rage?.85:.62):.70);
      ctx.lineCap="round";
      if(axes) {
        ctx.strokeStyle=e.rage?"#fff6cc":"#ffdf96";
        ctx.lineWidth=(e.rage?3.8:2.4)*fade+.8;
        ctx.beginPath();
        ctx.arc(0,0,e.radius*.78,-.86,.86);
        ctx.stroke();
      } else {
        ctx.fillStyle="#e8fff9";
        ctx.beginPath();
        spark(ctx,e.radius*.62,0,8*fade+2);
        ctx.fill();
      }
    }
    ctx.restore();
    return drawn;
  }

  function dashTrail(ctx,e,progress) {
    const {x,y,startX,startY,angle}=e.dash;
    const time=e.max-e.ttl;
    clip(ctx,"assassinActive","vanish_burst",time,startX,startY-10,.55);
    ctx.save();
    ctx.globalAlpha*=1-progress;
    if(!options.reduced) {
      for(let i=1;i<=3;i++) {
        const t=i*.22+progress*.27;
        ctx.save();
        ctx.globalAlpha*=.18*i;
        frame(ctx,"assassin",library.assassin.clips["active_"+facing(angle)].frames[3],
          startX+(x-startX)*t,startY+(y-startY)*t,sizes.assassin);
        ctx.restore();
      }
    }
    const streak=ctx.createLinearGradient(startX,startY-14,x,y-14);
    streak.addColorStop(0,"#14e8b400");
    streak.addColorStop(.55,"#14e8b499");
    streak.addColorStop(1,"#e6fff8ee");
    ctx.strokeStyle=streak;
    ctx.lineWidth=4.5*(1-progress)+1;
    ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(startX,startY-14);
    ctx.lineTo(x,y-14);
    ctx.stroke();
    ctx.restore();
    clip(ctx,"assassinActive","arrival_slash",time,x,y-10,.62);
    return true;
  }

  function summonSeal(ctx,e,t) {
    const time=e.max-e.ttl;
    const drawn=clip(ctx,"necromancerActive","summon_circle",time,e.x,e.y,e.radius/92);
    clip(ctx,"necromancerActive","soul_pillar",time,e.x,e.y-8,e.radius/105);
    if (drawn) return true;
    ctx.save();
    ctx.translate(e.x,e.y);
    ctx.scale(1,.68);
    ctx.rotate(t*.7);
    ctx.lineWidth=2;
    ctx.strokeStyle="#86ffce";
    const radius=40+48*Math.sin(t*Math.PI/2);
    for(const r of [radius,radius-7]) {
      ctx.beginPath();
      ctx.arc(0,0,r,0,2*Math.PI);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  function effect(ctx,e,anchor) {
    const time=e.max-e.ttl;
    if(e.rageBurst) return clip(ctx,"berserkerActive","roar_burst",time,e.x,e.y,e.radius/88);
    if(e.dash) return dashTrail(ctx,e,time/e.max);
    if(e.summonSeal) return summonSeal(ctx,e,time/e.max);
    if(e.weaponHero==="assassin" || e.weaponHero==="berserker") return pairedSlash(ctx,e,time/e.max);
    if (e.impactFx) return impactEffect(ctx, e, time);
    if (e.pickupFx) return pickupEffect(ctx, e, time, anchor);
    if (e.pantheon) return pantheonEffect(ctx, e, time);
    if(e.arc!==undefined) {
      const drawn = clip(ctx,"sword","swing_e",time*1.5+.09,e.x,e.y,e.radius/82,e.arc);
      if (!options.reduced) {
        const t = Math.min(1, time / e.max);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.arc);
        ctx.globalAlpha = (1 - t) * .78;
        ctx.strokeStyle = "#eaf7ff";
        ctx.lineWidth = 3.2 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * .88, -.92, .92);
        ctx.stroke();
        ctx.restore();
      }
      return drawn;
    }
    if(e.artDeath) {
      const u=e.artDeath, id=u.type==="ent"?"entDeath":u.type;
      const dir=actors.get(u)?.dir??"s";
      if(u.selfDestruct) return true;
      return clip(ctx,id,"death_"+dir,time,u.x,u.y,sizes[u.type]*(u.kind==="elite"?1.32:1));
    }
    if(e.artZone) {
      const z=e.artZone, fx=zoneEffects[z.label];
      return fx?clip(ctx,fx[0],fx[1],time*1.35,e.x,e.y,e.radius/90,fx[2]?z.artAngle??0:0):false;
    }
    const fx=instantEffects[e.artSprite];
    return fx?clip(ctx,fx[0],fx[1],time,e.x,e.y,.47):false;
  }
  function bastion(ctx,p,side,time) {
    return clip(ctx,"bastion","hold_"+side,time,p.x,p.y,.58);
  }
  function shot(ctx,projectile,time) {
    ctx.save();
    ctx.fillStyle = "#ff3b5250";
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (clip(ctx,"shot","projectile",time,projectile.x,projectile.y,.24)) return true;
    ctx.save();
    ctx.fillStyle = "#ff4a5e";
    ctx.strokeStyle = "#330a18";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return true;
  }
  function friendlyShot(ctx, projectile, time) {
    const x = projectile.x, y = projectile.y - 16, angle = projectile.angle ?? 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if(projectile.type==="necromancer") {
      const wave=Math.sin(time*22)*4.2;
      const outerTrail=ctx.createLinearGradient(-34,0,2,0);
      outerTrail.addColorStop(0,"#0f6b6400");
      outerTrail.addColorStop(.55,"#25d99d88");
      outerTrail.addColorStop(1,"#a8ffe0cc");
      ctx.strokeStyle=outerTrail;
      ctx.lineWidth=7.5;
      ctx.lineCap="round";
      ctx.beginPath();
      ctx.moveTo(-34,-wave);
      ctx.quadraticCurveTo(-16,wave,0,0);
      ctx.stroke();
      const coreTrail=ctx.createLinearGradient(-22,0,2,0);
      coreTrail.addColorStop(0,"#52ffbe00");
      coreTrail.addColorStop(1,"#e8fff6ee");
      ctx.strokeStyle=coreTrail;
      ctx.lineWidth=2.8;
      ctx.beginPath();
      ctx.moveTo(-22,-wave*.55);
      ctx.quadraticCurveTo(-10,wave*.55,2,0);
      ctx.stroke();
      ctx.restore();
      if (clip(ctx, "necromancerWeapon", "projectile", time, x, y, .26)) return true;
      ctx.save();
      forestLight(ctx,x,y,16,"#48ffbaaa");
      ctx.fillStyle="#c8ffeb";
      ctx.beginPath();
      ctx.arc(x,y,6,0,Math.PI*2);
      ctx.fill();
      ctx.restore();
      return true;
    }
    if (projectile.type === "archer") {
      // Luminous emerald-gold fading wind trail + feathered arrow
      const trail = ctx.createLinearGradient(-34, 0, 4, 0);
      trail.addColorStop(0, "#7cf29f00");
      trail.addColorStop(.6, "#9ef7a888");
      trail.addColorStop(1, "#fff0a6dd");
      ctx.strokeStyle = trail;
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.lineTo(2, 0);
      ctx.stroke();
      ctx.strokeStyle = "#4d3121";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(3, 0);
      ctx.stroke();
      ctx.fillStyle = "#ffe588";
      ctx.strokeStyle = "#291c12";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-1, -3.8);
      ctx.lineTo(1, 0);
      ctx.lineTo(-1, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }
    if (projectile.type === "mage") {
      const pulse = 1 + .15 * Math.sin(time * 24);
      const trail = ctx.createLinearGradient(-28, 0, 0, 0);
      trail.addColorStop(0, "#b86bff00");
      trail.addColorStop(1, "#e08aff99");
      ctx.strokeStyle = trail;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 9.5 * pulse);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(.45, "#f0a6ff");
      grad.addColorStop(.85, "#9c42e8");
      grad.addColorStop(1, "#7b26cc00");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }
    if (projectile.type === "druid") {
      const wave = Math.sin(time * 18) * 3.5;
      const trail = ctx.createLinearGradient(-28, 0, 0, 0);
      trail.addColorStop(0, "#7cf29f00");
      trail.addColorStop(1, "#8bf299aa");
      ctx.strokeStyle = trail;
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-28, -wave);
      ctx.quadraticCurveTo(-14, wave, 0, 0);
      ctx.stroke();
      ctx.restore();
      if (clip(ctx, "natureShot", "projectile", time, x, y, .25)) return true;
      ctx.save();
      ctx.fillStyle = "#c8ff9e";
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }
    ctx.restore();
    return clip(ctx, "shot", "projectile", time, x, y, .23);
  }
  const heroPhases = {
    archer: ["friendly_area", "arrow_fall", "impact", "fade"],
    mage: ["friendly_area", "meteor_path", "impact", "decay"],
    druid: ["summon_mark", "summon_appear", null, null],
    entHit: [null, null, "ent_hit"],
    entExpire: [null, null, null, "expire"],
  };
  function heroEffect(ctx, effect, now) {
    const age = now - effect.started;
    const span = 6 / 14;
    const stage = Math.floor(age / span);
    const key = heroPhases[effect.type][stage];
    if (!key) return false;
    const id = effect.type.startsWith("ent") ? "druidActive" : effect.type + "Active";
    return clip(ctx, id, key, age - stage * span, effect.x, effect.y, effect.radius / 84);
  }
  function chestPanel(canvas,end,time) {
    const c=canvas.getContext("2d");
    c.clearRect(0,0,canvas.width,canvas.height);
    clip(c,end?"pickup_chest_final":"pickup_chest_mini",time<.5?"opening":"open",time,canvas.width/2,canvas.height-10,1.05);
  }
  for(const id of ["terrain","pilot","canopy","rock","runeTree","forestDetails","worldPickups","knight","slime","sword","bastion",
    "berserkerWeapon","assassinWeapon","necromancerWeapon","berserkerActive","assassinActive","necromancerActive","natureShot",
    "pickup_xp_green","pickup_xp_blue","pickup_coin","pickup_chest_mini","pickup_chest_final"]) load(id);
  const godPhantoms = (ctx, run, anchor, time) => otherPantheon?.drawHeroPhantoms?.(ctx, run, anchor, time);
  globalThis.MythfallVisuals={options,arena,shadow,rageAura,visibleProps,drawProp,fadeProp,unit,skeleton,object,effect,bastion,shot,chestPanel,renderPosition,friendlyShot,heroEffect,pantheonPresence,
    godPhantoms,pickupGlow,pickupAuras,statusOverlay,shieldDome,chestBeacon,preload:load};
})();
