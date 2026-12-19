// Source coordinates in hero_turnarounds_v03.png. Torso, boots and sleeves
// overlap at the joints so a raised arm cannot leave a transparent hole.
const rigs = {
  berserker: [
    [230,400,8, [178,185,131,288], [285,184,329,288], 310, 63],
    [623,400,8, [604,184,613,291], null, 319, 0],
    [1021,400,8, [966,186,923,291], [1078,186,1119,291], 309, 61]
  ],
  assassin: [
    [230,812,426, [180,594,143,696], [284,594,316,696], 722, 50],
    [626,812,426, [609,599,623,694], null, 735, 0],
    [1021,812,426, [966,594,933,696], [1074,594,1108,696], 723, 48]
  ],
  necromancer: [
    [230,1235,832, [167,1015,142,1112], [295,1015,320,1112], 1178, 52],
    [619,1235,832, [596,1018,616,1113], null, 1185, 0],
    [1016,1235,832, [954,1015,929,1112], [1071,1015,1109,1112], 1178, 52]
  ]
};
const cell=160, stride=164, pivot={x:80,y:128};
const tau=Math.PI*2;
const clips={
  idle:[12,10,true],walk:[12,20,true],attack:[16,42,false],
  hit:[6,30,false],death:[12,21,false],active:[14,28,false]
};
function canvas(w,h) {
  const page=document.createElement("canvas");
  page.width=w;
  page.height=h;
  return page;
}

function cutRig(source,role,view) {
  const [x,y,top,left,right,legs,offset]=rigs[role][view];
  const side=view===1, mage=role==="necromancer";
  const height=role==="berserker"?86:84;
  const scale=height/(y-top-6);
  const local=(u,v)=>[(u-x)*scale,(v-y)*scale];
  const torso=canvas(400,410);
  const body=torso.getContext("2d");
  body.drawImage(source,x-200,top,400,y-top+6,0,410-(y-top)-6,400,y-top+6);
  function piece(path,erase) {
    const part=canvas(400,410), c=part.getContext("2d");
    c.clip(path);
    c.drawImage(torso,0,0);
    if(erase) {
      body.save();
      body.clip(path);
      body.clearRect(0,0,400,410);
      body.restore();
    }
    return part;
  }
  const arms=[left,right].map((arm,i)=>{
    if(!arm) return null;
    const [sx,sy,hx,hy]=arm, sign=i?1:-1;
    const path=new Path2D();
    const start=sy+(mage?11:7);
    const inner=hx-sign*(mage?31:26);
    const polygon=side ? [
      [sx-55,start+18],[sx-30,start-10],[sx+26,start-6],
      [hx+30,hy-12],[hx+24,hy+20],[hx-22,hy+21],[hx-47,hy-27]
    ] : [
      [sx+sign*7,start],[sx+sign*11,start+30],[inner,hy-25],
      [inner,hy+28],[hx+sign*65,hy+28],[hx+sign*72,start-7]
    ];
    for(const [u,v] of polygon) path.lineTo(u-x+200,v-y+410);
    path.closePath();
    const part=piece(path,true);
    if(side) {
      body.save();
      body.globalCompositeOperation="destination-over";
      body.fillStyle=role==="berserker"?"#57382d":"#30273e";
      body.beginPath();
      body.ellipse(194,sy-y+465,46,68,0,0,tau);
      // Restore the belt under the sleeve from the matching front view.
      body.clip();
      const [cx,feet]=rigs[role][0];
      body.drawImage(source,cx-49,feet-190,94,140,148,sy-y+398,92,136);
      body.fillRect(148,sy-y+398,92,136);
      body.restore();
    }
    return {image:part,shoulder:local(sx,sy),hand:local(hx,hy)};
  });
  const boots=[];
  for(const sign of [-1,1]) {
    const mask=new Path2D();
    const mid=200+sign*offset;
    const w=side?62:mage?43:43;
    mask.rect(mid-w,legs-y+410,w*2,y-legs+1);
    boots.push({image:piece(mask,!side || sign===1),hip:local(x+sign*offset,legs+6)});
  }
  return {arms,boots,torso,scale,side,mage};
}

function shape(ctx,color,vertices,line="#241b2e") {
  ctx.beginPath();
  for(const [x,y] of vertices) ctx.lineTo(x,y);
  ctx.closePath();
  ctx.fillStyle=color;
  ctx.fill();
  if(line) {
    ctx.strokeStyle=line;
    ctx.lineWidth=1.5;
    ctx.stroke();
  }
}

function weapon(ctx,role,sign,angle,power) {
  ctx.save();
  ctx.rotate(angle);
  ctx.scale(sign,1);
  if(role==="berserker") {
    shape(ctx,"#955731",[[-1.7,-23],[1.7,-23],[1.7,7],[-1.7,7]]);
    shape(ctx,"#b7b9c9",[[-5,-22],[2,-22],[10,-28],[14,-19],[12,-10],[3,-15],[-5,-16]]);
    shape(ctx,"#55546a",[[1,-21],[9,-25],[11,-19],[10,-14],[1,-17]],null);
    shape(ctx,"#ffad42",[[-2,-20],[1,-22],[4,-19],[1,-16]],null);
    shape(ctx,power>.45?"#ffdd8e":"#fff7dd",[[10,-27],[14,-19],[12,-11],[12,-19]],null);
  } else {
    // Steel spine, turquoise bevel and a short guard perpendicular to the grip.
    shape(ctx,"#694153",[[-2,7],[-2,-6],[2,-6],[2,7]]);
    shape(ctx,"#8cb8c9",[[-3.4,-5],[-3.4,-15],[0,-26],[3.4,-15],[3.4,-5]]);
    shape(ctx,"#ecffff",[[0,-6],[0,-24],[2.8,-14],[2.8,-6]],null);
    shape(ctx,"#35d7cd",[[-2.8,-6],[-2.8,-14],[0,-24],[0,-6]],null);
    shape(ctx,"#d7a665",[[-6,-7],[0,-5],[6,-7],[5,-3],[-5,-3]]);
    ctx.fillStyle="#90fff5";
    ctx.fillRect(-1.5,-6,3,3);
  }
  ctx.restore();
}

function pose(ctx,role,rig,dir,action,n,count) {
  const progress=n/(count-1), phase=tau*n/count;
  const walk=action==="walk", idle=action==="idle", dying=action==="death";
  const swing=action.startsWith("attack"), cast=action==="active";
  const mage=rig.mage, rogue=role==="assassin";
  const back=dir==="n", side=rig.side;
  const pace=walk?Math.cos(phase):0;
  const breath=idle?Math.sin(phase):0;
  const recoil=action==="hit"?[.52,.94,1,.64,.21,0][n]:0;
  const fall=dying?progress:0;
  const ease=(a,b,t)=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,(t-a)/(b-a))));
  function stroke(delay) {
    const t=(progress-delay)/(1-delay);
    return -.18*ease(0,.19,t)+1.18*ease(.19,.51,t)-ease(.56,1,t);
  }
  const step=swing?ease(0,.4,progress)-ease(.65,1,progress):0;
  const force=swing?stroke(0):0;
  const power=cast?Math.sin(Math.PI*progress)**2:0;
  const thrust=rogue?force*9+power*13:force*5;
  const rise=walk?Math.sin(phase)**2*2.6:0;
  const bend=step*(mage?1:3.2)+fall*fall*16+recoil*4+(rogue?power*6:0);
  const lean=(side?1:.4)*(thrust*.015-recoil*.15+fall*.49);
  const bodyY=bend-rise-breath*1.35-power*(mage?8:2);
  const scale=rig.scale;
  function draw(part) {
    ctx.drawImage(part,-200*scale,-410*scale,400*scale,410*scale);
  }
  function joint([x,y],angle,fn) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.translate(-x,-y);
    fn();
    ctx.restore();
  }
  ctx.save();
  ctx.lineJoin="round";
  if(dir==="w") ctx.scale(-1,1);
  if(dying) ctx.globalAlpha=1-Math.pow(progress,3)*.95;
  // Profiles face east before mirroring. When cos(phase) decreases,
  // the planted foot travels backwards. Only the returning foot lifts.
  function foot(i) {
    const sign=i?1:-1;
    const stride=sign*pace;
    const forward=walk?-sign*Math.sin(phase):0;
    const lift=6*Math.max(0,side?forward:-forward);
    const x=side?stride*7+sign*step*4:sign*step*2.7;
    const y=(side?0:stride*(back?-3:3))-power*(mage?7:0);
    return {x,y,lift,stride};
  }
  // Thighs bridge the boots to the moving belt, even at full extension.
  for(const [i,boot] of rig.boots.entries()) {
    const {x,y}=foot(i);
    const [hx,hy]=boot.hip;
    ctx.beginPath();
    ctx.strokeStyle=role==="berserker"?"#462b24":"#262032";
    ctx.lineWidth=side?14:10;
    ctx.lineCap="round";
    ctx.moveTo(hx*.85,hy-8+Math.min(0,bodyY));
    ctx.lineTo(hx+(side?x:0),hy+2+y);
    ctx.stroke();
  }
  for(const [i,boot] of rig.boots.entries()) {
    const sign=i?1:-1;
    const {x,y,lift,stride}=foot(i);
    ctx.save();
    ctx.translate(x,y-lift);
    if(side&&!i) ctx.globalAlpha*=.85;
    joint(boot.hip,side?-stride*.42+fall*.47:sign*fall*.36,()=>draw(boot.image));
    ctx.restore();
  }
  ctx.translate(side?thrust*.56:step*(rogue?2:mage?0:3)*(action==="attack_right"?-1:1)*(back?-1:1),bodyY);
  ctx.translate(0,-21);
  ctx.rotate(lean);
  ctx.translate(0,21);
  function grip(x,y,sign) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(sign,1);
    shape(ctx,mage?"#513552":rogue?"#45324d":"#874536",[[-5,-2],[-2,-5],[4,-4],[5,1],[2,4],[-4,3]]);
    ctx.fillStyle=mage?"#dbbe80":rogue?"#93829a":"#e7a05f";
    for(let i=0;i<3;i++) ctx.fillRect(-2+i*2,-3,1.3,2.6);
    ctx.restore();
  }
  if(mage) {
    // The original robe sleeves hang from the shoulders. No grip on the book.
    function sleeve(index) {
      const part=rig.arms[index]??rig.arms[0];
      const sign=index?1:-1;
      const gesture=.28*force+.77*power+.14*recoil;
      const angle=sign*(pace*(side?-.29:.12)-.05*breath)
        -(side?1:sign)*(gesture+fall*.17);
      ctx.save();
      if(side&&index) ctx.translate(8,-2);
      joint(part.shoulder,angle,()=>draw(part.image));
      ctx.restore();
    }
    if(side) sleeve(1);
    draw(rig.torso);
    if(!side) sleeve(1);
    sleeve(0);
  } else {
    const left=dir==="s"||dir==="e"?1:0;
    const striker=action==="attack_right"?1-left:left;
    function arm(index) {
      const part=rig.arms[index]??rig.arms[0];
      const sign=index?1:-1, far=side&&index===1;
      const delay=rogue&&index!==left?.12:0;
      const moving=swing&&(rogue||index===striker);
      const t=(progress-delay)/(1-delay);
      const cut=moving?stroke(delay):0;
      const wind=moving?ease(0,.28,t)-ease(.28,.56,t):0;
      const stride=pace*sign*(side?-.35:.14);
      const lift=.06*breath+recoil*.35-fall*.19;
      const elbow=side?stride-lift-(far?.54:0)-(far?.91:1.35)*cut+.18*wind-power*(rogue?.93:1.54)
        :stride+sign*((back?-.64:rogue?.62:.63)*cut-.64*wind-lift-power*(rogue?.66:1.60));
      const wrist=side?(rogue?(far?1.32:2.13)+(far?.14:-.41)*cut-.50*wind
        :(far?.34:1.03)+(far?1.55:.91)*cut-.6*wind)
        :sign*(rogue?2.45+(back?-2.96:1.81)*cut-.97*wind:.47+(back?-.94:2.55)*cut+.67*wind);
      ctx.save();
      if(far) ctx.translate(10-(!rogue && striker===0?6*force:0),-6-(rogue?3*cut:0));
      joint(part.shoulder,elbow,()=>{
        draw(part.image);
        ctx.translate(...part.hand);
        ctx.rotate(-elbow);
        weapon(ctx,role,side?1:sign,wrist-(side?1:sign)*power*.39,power);
        grip(0,0,sign);
      });
      ctx.restore();
    }
    if(side || back) arm(1);
    if(back) arm(0);
    draw(rig.torso);
    if(!side&&!back) arm(1);
    if(!back) arm(0);
  }
  ctx.restore();
  if(mage) {
    // Screen-space side stays constant even when the profile is mirrored.
    ctx.save();
    const charge=Math.max(0,force,power);
    const bob=(idle||walk)?Math.sin(phase):0;
    ctx.globalAlpha=1-fall**2;
    ctx.translate(47+2*charge,-47-3*bob-9*charge+fall*fall*36);
    ctx.rotate(.10+.045*bob-.18*charge+fall*.7);
    ctx.shadowColor="#30ffa9";
    ctx.shadowBlur=6+14*charge;
    shape(ctx,"#582854",[[-16,-9],[0,-5],[16,-9],[16,8],[0,12],[-16,8]]);
    ctx.shadowBlur=0;
    for(const sign of [-1,1]) {
      ctx.save();
      ctx.scale(sign,1);
      shape(ctx,"#eab76c",[[0,8],[14,5],[14,-10],[0,-6]],"#663648");
      shape(ctx,"#fff1c6",[[1,6],[13,3],[13,-10],[1,-6]],null);
      ctx.fillStyle="#865043";
      for(let j=0;j<3;j++) ctx.fillRect(3,-5+j*3,8-j,1.35);
      ctx.restore();
    }
    shape(ctx,"#56ffd1",[[0,6],[3,9],[0,13],[-3,9]],"#794632");
    ctx.fillStyle="#99ffdf";
    for(const sign of [-1,1]) ctx.fillRect(sign*9,13+sign*3*bob,2,2);
    if(charge>0) {
      ctx.globalAlpha*=charge;
      ctx.shadowBlur=12;
      shape(ctx,"#d4ffdd",[[0,-5],[-5,-12],[0,-21],[5,-12]],"#1fb788");
    }
    ctx.restore();
  }
  if(dying && n>1) {
    ctx.save();
    ctx.globalAlpha=Math.sin(progress*Math.PI)*.9;
    ctx.fillStyle=rogue?"#71f9f3":mage?"#7affb5":"#ffba61";
    for(let i=0;i<11;i++) {
      const px=Math.sin(i*9.2)*(12+progress*21);
      const py=-18-((progress*64+i*19)%72);
      shape(ctx,ctx.fillStyle,[[px-1.6,py],[px,py-4],[px+1.6,py],[px,py+3]],null);
    }
    ctx.restore();
  }
}

globalThis.packHero=async (role,url)=>{
  const source=new Image();
  source.src=url;
  await source.decode();
  const id="hero_"+role+"_v06";
  const directions=["N","E","S","W"];
  const frames=[], animations={};
  const actions=role==="berserker"?{...clips,attack_right:clips.attack}:clips;
  const rows=Math.ceil(Object.values(actions).reduce((n,[count])=>n+count,0)*4/14);
  const page=canvas(14*stride,rows*stride);
  const target=page.getContext("2d",{willReadFrequently:true});
  const tile=canvas(cell*3,cell*3);
  const ink=tile.getContext("2d");
  const bounds=[cell,cell,0,0];
  for(const direction of directions) {
    const dir=direction.toLowerCase();
    const rig=cutRig(source,role,dir==="s"?0:dir==="n"?2:1);
    for(const [name,[count,fps,loop]] of Object.entries(actions)) {
      const keys=[],events=[];
      const rate=name==="attack"&&role==="necromancer"?36:fps;
      for(let n=0;n<count;n++) {
        const index=frames.length;
        const x=index%14*stride+2, y=Math.floor(index/14)*stride+2;
        ink.clearRect(0,0,tile.width,tile.height);
        ink.save();
        ink.scale(3,3);
        ink.translate(pivot.x,pivot.y);
        pose(ink,role,rig,dir,name,n,count);
        ink.restore();
        target.imageSmoothingQuality="high";
        target.drawImage(tile,x,y,cell,cell);
        const pixels=target.getImageData(x,y,cell,cell).data;
        let opaque=0;
        for(let i=3;i<pixels.length;i+=4) {
          if(pixels[i]<4) continue;
          const u=(i>>2)%cell,v=Math.floor((i>>2)/cell);
          if(!u||!v||u===cell-1||v===cell-1) throw Error([role,dir,name,n,u,v].join(" "));
          bounds[0]=Math.min(bounds[0],u);
          bounds[1]=Math.min(bounds[1],v);
          bounds[2]=Math.max(bounds[2],u);
          bounds[3]=Math.max(bounds[3],v);
          opaque++;
        }
        if(!opaque) throw Error("Empty frame "+index);
        frames.push({index,x,y,width:cell,height:cell});
        keys.push(index);
        if(name==="walk" && n%(count/2)===0) events.push({offset:n,frame:index,event:"footstep"});
        if(name.startsWith("attack") && n===(role==="necromancer"?6:7)) events.push({offset:n,frame:index,event:"release"});
      }
      animations[name+"_"+dir]={name,direction,fps:rate,loop,frames:keys,events};
    }
  }
  const sheet={schemaVersion:1,id,assetId:"hero_"+role,image:id+".png",frameWidth:cell,frameHeight:cell,
    columns:14,rows,stride,padding:2,imageWidth:page.width,imageHeight:page.height,
    frameCount:frames.length,pivot,directions,clips:animations,frames};
  return {sheet,bounds,data:page.toDataURL().split(",")[1]};
};
void 0;

