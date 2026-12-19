(async () => {
  const game=Mythfall, art=MythfallVisuals;
  const roles=["assassin","necromancer","berserker"];
  const create=game.createRun;
  let run;
  game.createRun=(...args)=>run=create(...args);
  const click=selector=>{
    const button=document.querySelector(selector);
    if(!button) throw Error(selector+" missing");
    button.click();
  };
  click("[data-action=sandbox-start]");
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  for(const role of roles) {
    click('[data-action=sb-hero][data-value='+role+']');
    if(run.hero!==role) throw Error("Selection "+role);
    art.preload(role);
  }
  click("[data-action=sb-godmode]");
  click("[data-action=sb-resume]");
  await wait(600);
  const canvas=document.createElement("canvas");
  canvas.width=1280;
  canvas.height=720;
  canvas.style.cssText="position:fixed;inset:0;z-index:2000;width:1280px;height:720px";
  document.body.append(canvas);
  const ctx=canvas.getContext("2d");
  const actions=["idle","walk","attack","active","hit","death"];
  const labels=["Покой","Шаг","Атака","Способность","Урон","Гибель"];
  ctx.fillStyle="#15192b";
  ctx.fillRect(0,0,1280,720);
  ctx.font="bold 17px system-ui";
  ctx.textAlign="center";
  for(const [i,name] of labels.entries()) {
    ctx.fillStyle="#ffdfaa";
    ctx.fillText(name,178+182*i+91,34);
  }
  let checked=0;
  for(const [index,role] of roles.entries()) {
    const sheet=mythfallVisualAssets[role];
    const y=52+index*220;
    ctx.fillStyle="#fff6d8";
    ctx.fillText(game.HEROES[role].name,86,y+110);
    for(const [i,action] of actions.entries()) {
      const x=178+i*182;
      ctx.fillStyle=i%2?"#657948":"#536a43";
      ctx.fillRect(x,y,180,216);
      for(const [j,dir] of ["n","e","s","w"].entries()) {
        const key=action+"_"+dir, clip=sheet.clips[key];
        const unit={radius:13}, state={x:x+46+88*(j%2),y:y+82+104*Math.floor(j/2),dir,moving:action==="walk"};
        if(action==="hit") unit.hitAt=0;
        if(["attack","active"].includes(action)) unit.heroCue={action,started:0};
        const t=(action==="walk"?0:Math.floor(clip.frames.length*.43))/clip.fps;
        state.clock=t;
        if(!art.unit(ctx,unit,state,t,role,null,false,false,action==="death"?t:null)||state.pose?.key!==key) throw Error(role+" "+key);
        if(role==="berserker" && action==="attack") {
          unit.heroCue.hand="right";
          const other={...state,pose:null};
          other.x=-300;
          if(!art.unit(ctx,unit,other,t,role,null,true) || other.pose.key!=="attack_right_"+dir || other.pose.first===state.pose.first)
            throw Error("Right axe "+dir);
        }
        checked++;
      }
    }
  }
  const heroPoses=new Set();
  let lastPlayerPose;
  const original=art.unit;
  art.unit=function(ctx,actor,pose,time,role,...rest) {
    const ok=original(ctx,actor,pose,time,role,...rest);
    if(actor===run.player && ok) {
      lastPlayerPose=pose.pose.key;
      heroPoses.add(lastPlayerPose.split("_")[0]);
    }
    return ok;
  };
  const key=(code,type="keydown")=>dispatchEvent(new KeyboardEvent(type,{code}));
  const until=async condition=>{
    for(let i=0;i<100;i++) {
      if(condition()) return;
      await wait(20);
    }
    throw Error(run.hero+" "+run.phase+" "+condition+" "+[...heroPoses]);
  };
  window.qaHero=async (role,map)=>{
    canvas.remove();
    key("F2");
    click('[data-action=sb-hero][data-value='+role+']');
    click('[data-action=sb-map][data-value='+map+']');
    if(run.location.id!==map || run.hero!==role) throw Error("Location or hero mismatch");
    art.options.quality=map==="fire"?"low":"high";
    run.nextSpawn=Infinity;
    heroPoses.clear();
    click("[data-action=sb-resume]");
    await until(()=>heroPoses.has("idle"));
    for(const [code,dir,sign] of [["KeyD","e",1],["KeyA","w",-1]]) {
      const start=run.player.x;
      key(code);
      await until(()=>lastPlayerPose==="walk_"+dir && (run.player.x-start)*sign>10);
      key(code,"keyup");
    }
    const p=run.player;
    game.spawnEnemy(run,"golem",{x:p.x+74,y:p.y});
    run.foes[0].hp=10000;
    await until(()=>heroPoses.has("attack") && run.totals[game.HEROES[role].weapon]>0);
    run.foes.length=0;
    key("Space");
    await until(()=>heroPoses.has("active"));
    if(role==="necromancer" && run.skeletons.length!==15) throw Error("summon");
    if(role==="berserker" && !run.activeLeft) throw Error("rage");
    key("Escape");
    const time=run.elapsed;
    await wait(65);
    if(run.phase!=="pause" || run.elapsed!==time) throw Error("pause");
    key("Escape");
    await wait(100);
    return run.activeCd>0;
  };
  window.qaDamage=async ()=>{
    const p=run.player;
    run.activeLeft=0;
    run.attackCd=10;
    p.shield=0;
    const contact=()=>{
      game.spawnEnemy(run,"golem",{x:p.x+8,y:p.y});
      run.foes.at(-1).damage=10;
    };
    contact();
    await until(()=>heroPoses.has("hit"));
    run.foes.length=0;
    p.hp=1;
    p.shield=0;
    contact();
    await until(()=>heroPoses.has("death"));
    await until(()=>document.querySelector("[data-action=revive]"));
    click("[data-action=revive]");
    await until(()=>run.phase==="playing");
    return [...heroPoses];
  };
  window.qaPerformance=async ()=>{
    key("F2");
    click("[data-action=sb-hero][data-value=necromancer]");
    click("[data-action=sb-map][data-value=forest]");
    run.nextSpawn=Infinity;
    run.player.shield=60;
    const pos=run.player;
    for(let i=0;run.foes.length<120 && i<1000;i++) {
      const r=96+i*23%206;
      const x=pos.x+Math.cos(i*2.4)*r,y=pos.y+Math.sin(i*2.4)*r;
      if(!game.canStand(x,y,16,run.location.tiles)) continue;
      game.spawnEnemy(run,"slime",{x,y});
      run.foes.at(-1).hp=100000;
    }
    click("[data-action=sb-resume]");
    key("Space");
    const times=[];
    for(let i=0;i<101;i++) times.push(await new Promise(requestAnimationFrame));
    const elapsed=times[100]-times[10];
    return {foes:run.foes.length,skeletons:run.skeletons.length,quality:art.options.quality,
      fps:Math.round(90000/elapsed),frameMs:+(elapsed/90).toFixed(2)};
  };
  return {checked};
})()
