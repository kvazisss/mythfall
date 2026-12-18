(() => {
  const game = Mythfall, create = game.createRun, advance = game.advance;
  let run;
  game.createRun = (...args) => run = create(...args);
  const choice = document.querySelector("#location");
  choice.value = "sky";
  choice.dispatchEvent(new Event("change",{bubbles:true}));
  document.querySelector("[data-action=start]").click();
  game.advance = () => {};
  run.nextSpawn = Infinity;
  function populate(count) {
    run.foes.length = 0;
    for (let i=0; run.foes.length<count && i<count*5; i++) {
      const t = i*2.39996, r = 65 + i*31%255;
      const x = run.player.x + Math.cos(t)*r, y = run.player.y + Math.sin(t)*r*.58;
      if (game.canStand(x,y,15,run.location.tiles)) game.spawnEnemy(run, i%4 ? "slime":"wolf",{x,y},i===3);
    }
  }
  window.qaPosition = (x,y) => {
    Object.assign(run.player,{x,y});
    run.elapsed++;
    populate(10);
  };
  window.qaRun=run;
  window.qaSettings=()=>{
    const escape=()=>dispatchEvent(new KeyboardEvent("keydown",{code:"Escape"}));
    escape();
    const settings=document.querySelector(".graphics");
    settings.open=true;
    const start=run.elapsed;
    const select=settings.querySelector("select");
    for(const preset of ["low","medium","high"]) {
      select.value=preset;
      select.dispatchEvent(new Event("change",{bubbles:true}));
      if(MythfallVisuals.options.quality!==preset) return false;
    }
    for(const check of settings.querySelectorAll("input")) {
      check.click();
      if(MythfallVisuals.options[check.dataset.graphic]!==check.checked) return false;
      check.click();
    }
    if(run.phase!=="pause"||start!==run.elapsed) return false;
    escape();
    return run.phase==="playing";
  };
  window.qaBench = async () => {
    const gl=document.createElement("canvas").getContext("webgl");
    const ext=gl?.getExtension("WEBGL_debug_renderer_info");
    const results=[navigator.userAgent,ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)];
    for (const count of [40,300]) {
      qaPosition(2328,1032);
      populate(count);
      run.player.guard=100;
      if(run.foes.length!==count) throw Error("Incomplete stress group");
      for (const foe of run.foes) foe.hp=100000;
      game.advance=advance;
      const frames=[];
      for(let i=0;i<101;i++) frames.push(await new Promise(requestAnimationFrame));
      game.advance=()=>{};
      const delta=frames.slice(11).map((t,i)=>t-frames[i+10]).sort((a,b)=>a-b);
      const mean=(frames[100]-frames[10])/90;
      results.push({count,alive:run.foes.length,phase:run.phase,fps:1000/mean,mean,p95:delta[85]});
    }
    return results;
  };
})();