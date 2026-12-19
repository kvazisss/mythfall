import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const chrome = process.argv.slice(2).find(arg => !arg.startsWith("--")) ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profile = await mkdtemp(join(tmpdir(), "mythfall-chrome-"));
const browser = spawn(chrome, [
  "--headless", "--no-first-run", "--remote-debugging-port=0",
  "--window-size=1920,1080", `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });
let socket;
try {
  let port;
  for (let attempt = 0; attempt < 50 && !port; attempt++) {
    port = await readFile(join(profile, "DevToolsActivePort"), "utf8").then(s => s.split(/\r?\n/)[0], () => null);
    if (!port) await delay(100);
  }
  assert.ok(port, "Chrome did not start");
  const [page] = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map(), exceptions = [];
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    pending.get(message.id)?.(message);
  });
  async function send(method, params = {}) {
    const requestId = ++id;
    const result = await new Promise(resolve => {
      pending.set(requestId, resolve);
      socket.send(JSON.stringify({ id: requestId, method, params }));
    });
    pending.delete(requestId);
    assert.ok(!result.error, JSON.stringify(result.error));
    return result.result;
  }
  async function evaluate(expression) {
    const response = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
    return response.result.value;
  }
  async function screenshot(name) {
    if (!process.argv.includes("--screenshots")) return;
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(new URL("../assets/previews/" + name + ".png", import.meta.url), Buffer.from(data, "base64"));
  }
  await send("Runtime.enable");
  await send("Page.navigate", { url: new URL(process.argv.includes("--release")?"../prototype/index.html":"../prototype/index.html?sandbox=1", import.meta.url).href });
  for (let i = 0; i < 50; i++) {
    if (await evaluate("!!window.MythfallVisuals && !!document.querySelector('[data-action=flow-hero],[data-action=sandbox-start]')")) break;
    await delay(100);
  }
  if (process.argv.includes("--release")) {
    const click=async action=>evaluate("document.querySelector('[data-action="+action+"]').click()");
    const ready=async action=>{
      for(let i=0;i<60;i++){
        if(await evaluate("!!document.querySelector('[data-action="+action+"]')")) return;
        await delay(50);
      }
      throw Error("Missing "+action);
    };
    const storage="JSON.parse(localStorage.getItem('mythfall.prototype.v1'))";
    const fit=async label=>{
      await delay(200);
      const issues=await evaluate(`Array.from(document.querySelectorAll('#panel button:not([disabled])')).filter(b=>{
        const r=b.getBoundingClientRect();
        return r.width && (r.left< -2 || r.right>innerWidth+2 || r.top< -2 ||
          (r.bottom>innerHeight+2 && !b.closest('#panel').matches(':has(.run-report),:has(.milestones)')));
      }).map(b=>b.innerText)`);
      assert.deepEqual(issues,[],label);
    };
    for(const [width,height] of [[1280,720],[1366,768],[1920,1080],[1024,768]]) {
      await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
      await ready("records");
      await fit("menu");
      await click("records"); await fit("records"); await click("menu");
      await click("flow-hero"); await fit("hero"); await click("flow-location"); await fit("location");
      await evaluate(`if (!window.originalAdvance) {
        window.originalAdvance=Mythfall.advance;
        Mythfall.advance=(r,...a)=>{window.probe=r;originalAdvance(r,...a)};
      } window.probe=null;`);
      await click("start");
      await delay(350);
      await evaluate(`dispatchEvent(new KeyboardEvent('keydown',{code:'F2'}))`);
      assert.equal(await evaluate("probe.phase"),"playing");
      await evaluate("dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))");
      await ready("resume"); await fit("pause");
      assert.equal(await evaluate("!!document.querySelector('[data-action=sandbox-open]')"),false);
      await click("resume");
      await evaluate("probe.xp=probe.goal");
      await ready("card"); await fit("cards"); await click("card");
      const before=await evaluate(storage+"?.gold ?? 0");
      await evaluate(`probe.gold=100;probe.kills=1001;
        for(const a of Mythfall.AUTO.slice(0,6))probe.totals[a.name]=1234;
        Mythfall.finish(probe,true)`);
      await ready("claim"); await fit("result");
      const base=await evaluate("probe.endGold");
      assert.equal(await evaluate(storage+".gold"),before+base);
      for(const outcome of ["ad-error","ad-cancel"]){
        await click("ad-gold"); await click(outcome);
        assert.equal(await evaluate(storage+".gold"),before+base);
      }
      await click("ad-gold"); await click("ad-success");
      assert.equal(await evaluate(storage+".gold"),before+2*base);
      await click("menu");
      console.log(width,height,"menu, hero, location, pause, cards, result, ad outcomes OK");
    }
    const original=await evaluate(storage);
    await send("Page.navigate",{url:new URL("../prototype/index.html?sandbox=1",import.meta.url).href});
    await ready("sandbox-start");
    await click("sandbox-start"); await click("sb-gold"); await click("sb-unlock-all"); await click("menu");
    await click("flow-hero"); await click("flow-location"); await click("start"); await delay(250);
    await evaluate("dispatchEvent(new KeyboardEvent('keydown',{code:'F2'}))");
    await ready("sb-godmode");
    assert.match(await evaluate("document.querySelector('[data-action=sb-godmode]').innerText"),/ВЫКЛ/);
    assert.deepEqual(await evaluate(storage),original);
    await send("Page.navigate",{url:new URL("../prototype/index.html",import.meta.url).href});
    await ready("records");
    assert.deepEqual(await evaluate(storage),original);
    await click("records");
    assert.ok(await evaluate("document.querySelectorAll('.earned').length>=4"));
    assert.deepEqual(exceptions,[]);
    console.log("Sandbox isolation, profile reload OK");
  } else if (process.argv.includes("--pack-heroes")) {
    const source=await readFile(new URL("../assets/source/heroes/hero_turnarounds_v03.png",import.meta.url));
    await evaluate(await readFile(new URL("./pack-hero-poses.js",import.meta.url),"utf8"));
    for(const role of ["assassin","necromancer","berserker"]) {
      const result=await evaluate("packHero('"+role+"','data:image/png;base64,"+source.toString("base64")+"')");
      const base="../public/assets/atlases/"+result.sheet.id;
      await writeFile(new URL(base+".png",import.meta.url),Buffer.from(result.data,"base64"));
      await writeFile(new URL(base+".json",import.meta.url),JSON.stringify(result.sheet,null,2)+"\n");
      console.log(role,result.sheet.frameCount,result.bounds);
    }
  } else if (process.argv.includes("--hero-poses")) {
    await send("Emulation.setDeviceMetricsOverride",{width:1280,height:720,deviceScaleFactor:1,mobile:false});
    const version="v06";
    const source=await readFile(new URL("./check-hero-poses.js",import.meta.url),"utf8");
    console.log(await evaluate(source));
    await screenshot("hero_poses_"+version);
    for(const map of ["forest","fire","sky"]) {
      for(const role of ["assassin","necromancer","berserker"]) {
        assert.ok(await evaluate("qaHero('"+role+"','"+map+"')"));
        if(map==="forest") await screenshot("hero_"+role+"_battle_v06");
        const poses=await evaluate("qaDamage()");
        assert.equal(poses.length,6);
      }
      console.log(map,"3 heroes, 6 poses, pause and revive");
    }
    console.log(await evaluate("qaPerformance()"));
    await send("Page.navigate",{url:new URL("./hero-poses.html",import.meta.url).href});
    for(let i=0;i<60 && !(await evaluate("document.querySelectorAll('td canvas').length===24"));i++) await delay(50);
    assert.ok(await evaluate(`(async()=>{
      for(const button of document.querySelectorAll("[data-role]")) {
        button.click();
        await image.decode();
        if(!image.naturalWidth) return false;
      }
      play.click();
      slider.value=500;
      slider.dispatchEvent(new Event("input"));
      return cells.length===24 && !playing && cells.every(c=>c.hold>0);
    })()`));
    await delay(150);
    await screenshot("hero_poses_viewer_v06");
    assert.deepEqual(exceptions,[]);
  } else if (process.argv.includes("--visual")) {
    const label = process.argv.find(arg => arg.startsWith("--stage="))?.slice(8) ?? "after";
    assert.match(label,/^[a-z-]+$/);
    const resize = (width,height) => send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
    await resize(1280,720);
    await evaluate(await readFile(new URL("./visual-scene.js",import.meta.url),"utf8"));
    for (const [scene,x,y] of [["south",1464,1608],["east",2328,1032],["bridge",1860,565]]) {
      await evaluate("qaPosition(" + x + "," + y + ")");
      await delay(550);
      const {data}=await send("Page.captureScreenshot",{format:"png"});
      await writeFile(new URL("../docs/visual/"+label+"-"+scene+".png",import.meta.url),Buffer.from(data,"base64"));
    }
    if (process.argv.includes("--depth")) {
      for(const [scene,x,y] of [["behind",2088,960],["front",2088,1101],["roof",2510,1130],["mobile",2328,1032]]) {
        if(scene==="mobile") await resize(390,844);
        await evaluate("qaPosition("+x+","+y+")");
        if(scene!=="mobile") await evaluate("qaRun.foes.length=0");
        await delay(550);
        if(scene==="behind" || scene==="front") {
          const opacity=await evaluate("qaRun.location.props.find(prop=>prop.x===2088 && prop.type==='oak').fade");
          assert.ok(scene==="behind"?opacity<.45:opacity>.95,scene+" "+opacity);
        }
        const {data}=await send("Page.captureScreenshot",{format:"png"});
        await writeFile(new URL("../docs/visual/"+label+"-"+scene+".png",import.meta.url),Buffer.from(data,"base64"));
      }
      await resize(1280,720);
      assert.equal(await evaluate("qaSettings()"),true);
      await evaluate(`(() => {
        qaPosition(2328,1032);
        qaRun.warnings.push({x:2218,y:1052,radius:73,ttl:.4,max:1,label:"Корни"});
        qaRun.flashes.push({text:"128",x:2390,y:1020,crit:true,max:.5,ttl:.4,color:"#fff"});
        qaRun.activeCd=18;
        qaRun.xp=qaRun.goal*.46;
        Mythfall.spawnEnemy(qaRun,"ent",{x:2180,y:1100});
      })()`);
      await delay(500);
      const combat=await send("Page.captureScreenshot",{format:"png"});
      await writeFile(new URL("../docs/visual/"+label+"-combat.png",import.meta.url),Buffer.from(combat.data,"base64"));
      await evaluate("qaRun.warnings.length=qaRun.flashes.length=qaRun.activeCd=qaRun.xp=0");

    }
    if (process.argv.includes("--bench")) {
      console.log(await evaluate("qaBench()"));
    }
    assert.deepEqual(exceptions,[]);
    console.log("Visual QA",label);
  } else if (process.argv.includes("--sky-map")) {
    const report = await evaluate(`(() => {
      const game = Mythfall, art = MythfallVisuals;
      const create = game.createRun, advance = game.advance;
      window.skyAdvance = advance;
      game.createRun = (...args) => window.skyRun = create(...args);
      const choice = document.querySelector("#location");
      choice.value = "sky";
      choice.dispatchEvent(new Event("change", { bubbles:true }));
      const selected = document.querySelector("#location").value;
      document.querySelector("[data-action=start]").click();
      game.advance = () => {};
      const r = skyRun, p = r.player, m = r.location, { TILE, COLS } = game;
      const { floor, deck, islands } = createSkyArena({}).masks(m);
      const checkMask = document.createElement("canvas").getContext("2d");
      const inside = (shape, x, y) => checkMask.isPointInPath(shape,x,y);
      const { cell, cols, tiles }=m.surface;
      const exactMasks = tiles.every((open, i) => {
        const x=(i%cols+.5)*cell, y=(Math.floor(i/cols)+.5)*cell;
        const visible=islands.filter(({shape})=>inside(shape,x,y)).length + Number(inside(deck.shape,x,y));
        return Number(inside(floor,x,y))===open && visible===open && Number(game.canStand(x,y,0,m.tiles))===open;
      });
      r.nextSpawn = Infinity;
      const start = Math.floor(p.y / TILE) * COLS + Math.floor(p.x / TILE);
      const flow = game.flowFrom(start, p.radius, m.tiles), boss = game.flowFrom(start, 46, m.tiles);
      const bossClearings = m.terraces.every(([[x,y]]) => boss[y*COLS+x] >= 0);
      const view = { x:p.x-420, y:p.y-300, width:840, height:600 };
      for (const route of m.bridges) {
        for (const [col,row] of route.points) {
          const x=(col+.5)*TILE, y=(row+.5)*TILE;
          if(!game.canStand((Math.round(col)+.5)*TILE,(Math.round(row)+.5)*TILE,46,m.tiles))
            throw Error("Boss clearance lost on bridge "+route.from);
          let n=0;
          while (Math.hypot(p.x-x,p.y-y)>4 && n++<40) advance(r,1/60,{x:x-p.x,y:y-p.y},view);
          if (Math.hypot(p.x-x,p.y-y)>4) throw Error("Blocked bridge " + route.from+"–"+route.to);
        }
      }
      for (let i=0;i<190;i++) advance(r,1/60,{x:0,y:1},view);
      const edge=p.y;
      for (let i=0;i<60;i++) advance(r,1/60,{x:0,y:1},view);
      const blocked=p.y===edge && p.y>m.spawn.y+100 && game.canStand(p.x,p.y,p.radius,m.tiles);
      r.elapsed=r.stage.time;
      advance(r,1/60,{x:0,y:0},view);
      const ent=r.foes.find(foe=>foe.kind==="final");
      window.skyPreview = { art, map:m };
      return {
        selected, map:m.id, bridges:m.bridges.length, blocked, bossClearings, exactMasks,
        connected:m.tiles.every((open,i)=>!open||flow[i]>=0),
        bossOutside: !!ent && (ent.x<view.x||ent.x>view.x+view.width||ent.y<view.y||ent.y>view.y+view.height),
        centralVoid:!game.canStand(30.5*TILE,21.5*TILE,13,m.tiles),
        forestDefault:create(game.profile()).location.id,
      };
    })()`);
    assert.deepEqual(report, { selected:"sky", map:"sky", bridges:4, blocked:true, bossClearings:true, exactMasks:true,
      connected:true, bossOutside:true, centralVoid:true, forestDefault:"forest" });
    await evaluate(`(async () => {
      await Promise.all(["south","west","north","east","pilot","forestDetails"].map(async id => {
        const image=new Image(); image.src=mythfallVisualAssets[id].url;
        await image.decode();
      }));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const canvas=document.createElement("canvas");
      canvas.id="sky-preview";
      canvas.width=1200; canvas.height=840;
      const ctx=canvas.getContext("2d"), {WORLD}=Mythfall;
      ctx.scale(canvas.width/WORLD.width,canvas.height/WORLD.height);
      if (!skyPreview.art.arena(ctx,{x:0,y:0,...WORLD},.54,skyPreview.map)) throw Error("Sky art unavailable");
      canvas.style.cssText="position:fixed;inset:0 auto auto 0;width:1200px;height:840px;z-index:10";
      document.body.append(canvas);
    })()`);
    if (process.argv.includes("--screenshots")) {
      const { data } = await send("Page.captureScreenshot", { format:"png", clip:{x:0,y:0,width:1200,height:840,scale:1} });
      await writeFile(new URL("../assets/previews/sky_islands_prototype_v03.png",import.meta.url),Buffer.from(data,"base64"));
      await evaluate(`(() => {
        const canvas=document.querySelector("#sky-preview");
        canvas.width=1060; canvas.height=720;
        canvas.style.width="1060px"; canvas.style.height="720px";
        const view={x:780,y:700,width:1060,height:720};
        const ctx=canvas.getContext("2d"); ctx.translate(-view.x,-view.y);
        skyPreview.art.arena(ctx,view,.70,skyPreview.map);
      })()`);
      const detail=await send("Page.captureScreenshot",{format:"png",clip:{x:0,y:0,width:1060,height:720,scale:1}});
      await writeFile(new URL("../assets/previews/sky_islands_detail_v03.png",import.meta.url),Buffer.from(detail.data,"base64"));
    }
    await evaluate(`(() => {
      document.querySelector("#sky-preview").remove();
      skyRun.auto.fireball={level:2,cd:.5};
      skyRun.passives.damage={name:"Урон",amount:.2,percent:true,label:"к урону"};
    })()`);
    await send("Input.dispatchKeyEvent", { type:"keyDown", code:"Escape", key:"Escape" });
    await send("Input.dispatchKeyEvent", { type:"keyUp", code:"Escape", key:"Escape" });
    const codex = await evaluate(`(() => {
      document.querySelector('[data-action="encyclopedia"]').click();
      const at = skyRun.elapsed;
      const before = [...document.querySelectorAll(".codex-entry h3")].map(node=>node.textContent);
      skyAdvance(skyRun,1/60,{x:1,y:0},{});
      const frozen = skyRun.phase === "pause" && skyRun.elapsed === at;
      document.querySelector('[data-codex-filter="pickups"]').click();
      const catalog = document.querySelector(".codex-results").textContent.includes("Магнит");
      document.querySelector('[data-action="codex-back"]').click();
      const back = skyRun.phase==="pause" && document.querySelector("h1").textContent==="Пауза";
      document.querySelector('[data-action="resume"]').click();
      skyAdvance(skyRun,1/60,{x:0,y:0},{});
      return { before, frozen, catalog, back, resumed: skyRun.elapsed > at };
    })()`);
    assert.deepEqual(codex.before, ["Рыцарь", "Меч", "Бастион", "Огненный шар", "Урон"]);
    assert.ok(codex.frozen && codex.catalog && codex.back && codex.resumed);
    assert.deepEqual(exceptions, []);
    console.log("Sky Islands: exact traversal masks, four material sheets, and in-run encyclopedia verified");
  } else if (process.argv.includes("--forest-concepts")) {
    await evaluate(await readFile(new URL("./forest-map-concepts.js", import.meta.url), "utf8"));
    const renderer = await readFile(new URL("../prototype/visuals.js", import.meta.url), "utf8");
    const ids = await evaluate("forestConcepts.map(concept => concept.id)");
    for (const [index,id] of ids.entries()) {
      await evaluate(`Object.assign(Mythfall, buildForestConcept(Mythfall, forestConcepts[${index}]))`);
      // Reload the renderer in the preview tab to discard the cached terrain for the previous option.
      await evaluate(renderer);
      await evaluate(`(async () => {
        await Promise.all(["terrain","pilot","canopy","rock","runeTree","forestDetails"].map(async id => {
          const image = new Image();
          image.src = mythfallVisualAssets[id].url;
          await image.decode();
        }));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const { WORLD, spawn } = Mythfall;
        const { title, subtitle } = forestConcepts[${index}];
        const canvas = document.createElement("canvas");
        canvas.id = "forest-concept-preview"; canvas.width = 1200; canvas.height = 916;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#141d19"; ctx.fillRect(0,0,1200,916);
        ctx.fillStyle = "#ffe4a3"; ctx.font = "700 29px system-ui"; ctx.fillText(title, 23, 39);
        ctx.fillStyle = "#bed0c4"; ctx.font = "16px system-ui"; ctx.fillText(subtitle, 24, 66);
        const scale = 1160 / WORLD.width;
        ctx.save(); ctx.translate(20,82); ctx.scale(scale,scale);
        if (!MythfallVisuals.arena(ctx,{x:0,y:0,...WORLD})) throw Error("Forest art unavailable");
        ctx.restore();
        const x = 20 + spawn.x * scale, y = 82 + spawn.y * scale;
        ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.fillStyle = "#fff4d2"; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = "#264438"; ctx.stroke();
        ctx.font = "600 13px system-ui"; ctx.lineWidth = 3; ctx.strokeText("Старт",x+10,y-7); ctx.fillText("Старт",x+10,y-7);
        canvas.style.cssText = "position:fixed;inset:0 auto auto 0;width:1200px;height:916px;z-index:10";
        document.body.append(canvas);
      })()`);
      const { data } = await send("Page.captureScreenshot", { format:"png", clip:{x:0,y:0,width:1200,height:916,scale:1} });
      await writeFile(new URL("../assets/previews/forest_concept_" + id + ".png", import.meta.url), Buffer.from(data,"base64"));
      await evaluate('document.querySelector("#forest-concept-preview").remove()');
    }
    assert.deepEqual(exceptions, []);
    console.log("Forest concepts exported: " + ids.join(", "));
  } else if (process.argv.includes("--forest-map")) {
    const report = await evaluate(`(() => {
      const game = Mythfall, art = MythfallVisuals;
      const create = game.createRun, advance = game.advance;
      game.createRun = (...args) => window.mapRun = create(...args);
      document.querySelector("[data-action=start]").click();
      game.advance = () => {};
      const r = mapRun, p = r.player, {TILE, COLS, WORLD} = game;
      r.nextSpawn = Infinity;
      const start = Math.floor(p.y / TILE) * COLS + Math.floor(p.x / TILE);
      const walkable = game.flowFrom(start, p.radius), boss = game.flowFrom(start, 46);
      const centers = game.forestClearings.map(([x, y]) => y * COLS + x);
      const degrees = centers.map((_, i) => game.forestRoutes.filter(route => route.from === i || route.to === i).length);
      const blockedWater = game.waterTiles.every((wet, index) => {
        const point = game.tileCenter(index);
        return !wet || (!game.tiles[index] && !game.canStand(point.x, point.y, p.radius));
      });
      const view = { x: p.x-520, y:p.y-350, width:1040, height:700 };
      const tour = [4,1,0,3,6,7,8,5,2,1,3,4,5,8,7,4,6,3,4];
      const walked = new Set();
      for (let i=1; i<tour.length; i++) {
        const from=tour[i-1], to=tour[i];
        const route = game.forestRoutes.find(edge => edge.from === from && edge.to === to || edge.to === from && edge.from === to);
        const points = route.from === from ? route.points : route.points.slice().reverse();
        for (const [col, row] of points) {
          const x=(col+.5)*TILE, y=(row+.5)*TILE;
          let n=0;
          while (Math.hypot(p.x-x,p.y-y)>4 && n++<35) {
            advance(r, 1/60, { x:x-p.x,y:y-p.y }, view);
          }
          if (Math.hypot(p.x-x,p.y-y)>4) throw Error("Blocked route " + from + "–" + to + " at " + col + "," + row);
        }
        walked.add(route);
      }
      r.elapsed = r.stage.time;
      advance(r,1/60,{x:0,y:0},view);
      const ent = r.foes.find(foe => foe.kind === "final");
      window.forestPreview = { art, WORLD };
      return {
        walked:walked.size, routes:game.forestRoutes.length, blockedWater, pond:game.waterTiles.reduce((sum, wet) => sum + wet,0),
        reachable:game.tiles.every((open, cell) => !open || walkable[cell] >= 0),
        bossClearings:centers.every(index => boss[index] >= 0), degrees,
        bossOutside: !!ent && (ent.x < view.x || ent.x > view.x+view.width || ent.y < view.y || ent.y > view.y+view.height),
      };
    })()`);
    assert.equal(report.walked, report.routes);
    assert.ok(report.blockedWater && report.pond > 15 && report.reachable && report.bossClearings && report.bossOutside);
    assert.ok(report.degrees.every(degree => degree >= 2));
    if (process.argv.includes("--screenshots")) {
      await evaluate(`(async () => {
        await Promise.all(["terrain","pilot","canopy","rock","runeTree","forestDetails"].map(async id => {
          const image = new Image();
          image.src = mythfallVisualAssets[id].url;
          await image.decode();
        }));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const {art,WORLD} = forestPreview, canvas = document.createElement("canvas");
        canvas.id = "forest-map-preview";
        canvas.width=1200; canvas.height=840;
        const ctx = canvas.getContext("2d");
        ctx.scale(canvas.width/WORLD.width,canvas.height/WORLD.height);
        if (!art.arena(ctx,{x:0,y:0,...WORLD})) throw Error("Forest art unavailable");
        canvas.style.cssText="position:fixed;inset:0 auto auto 0;width:1200px;height:840px;z-index:10";
        document.body.append(canvas);
      })()`);
      const { data } = await send("Page.captureScreenshot", { format:"png", clip:{x:0,y:0,width:1200,height:840,scale:1} });
      await writeFile(new URL("../assets/previews/forest_map_prototype_v03.png", import.meta.url), Buffer.from(data,"base64"));
      await evaluate(`(() => {
        const canvas = document.querySelector("#forest-map-preview");
        canvas.width = 1060; canvas.height = 650;
        canvas.style.width = "1060px"; canvas.style.height = "650px";
        const ctx = canvas.getContext("2d");
        const view = { x:24, y:1140, width:canvas.width, height:canvas.height };
        ctx.translate(-view.x,-view.y);
        forestPreview.art.arena(ctx,view,.52);
      })()`);
      const detail = await send("Page.captureScreenshot", { format:"png", clip:{x:0,y:0,width:1060,height:650,scale:1} });
      await writeFile(new URL("../assets/previews/forest_map_detail_v03.png", import.meta.url), Buffer.from(detail.data,"base64"));
    }
    assert.deepEqual(exceptions, []);
    console.log("Forest map: " + report.walked + " traversed links, connected clearings, blocked pond and offscreen boss spawn verified");
  } else if (process.argv.includes("--encyclopedia")) {
    const snapshot = () => evaluate(`(() => {
      const entries = [...document.querySelectorAll(".codex-entry")];
      return {
        titles: entries.map(e => e.querySelector("h3").textContent),
        planned: entries.filter(e => e.querySelector(".codex-planned")).map(e => e.querySelector("h3").textContent),
      };
    })()`);
    const filter = id => evaluate(`document.querySelector('.codex-filters [data-codex-filter="${id}"]').click()`);
    const search = value => evaluate(`(() => {
      const input = document.querySelector("#codex-search");
      input.value = ${JSON.stringify(value)};
      input.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await evaluate('document.querySelector("[data-action=encyclopedia]").click()');
    assert.equal(await evaluate("document.activeElement.id"), "codex-search");
    const expected = { gods: 8, attacks: 32, passives: 31, pickups: 14, synergies: 9, heroes: 4, bestiary: 14, progression: 17, locations: 5 };
    for (const [id, size] of Object.entries(expected)) {
      await filter(id);
      assert.equal((await snapshot()).titles.length, size, id);
    }
    await filter("gods");
    assert.deepEqual((await snapshot()).planned, ["Фрост", "Вольт", "Соларис", "Нокс"]);
    const emblems = await evaluate(`(async () => {
      const nodes = [...document.querySelectorAll(".codex-entry .ui-icon")];
      const url = getComputedStyle(nodes[0]).backgroundImage.slice(5, -2);
      const image = new Image();
      image.src = url;
      await image.decode();
      return {
        ids: nodes.map(node => node.dataset.icon), atlas: image.src, size: [image.naturalWidth, image.naturalHeight],
        frames: new Set(nodes.map(node => getComputedStyle(node).backgroundPosition)).size,
        available: [...document.querySelectorAll(".codex-entry .codex-link")].length,
      };
    })()`);
    assert.deepEqual(emblems.ids, ["ignis", "nerea", "terra", "zephyr", "frost", "volt", "solaris", "nox"].map(id => "god_" + id + "_emblem"));
    assert.ok(emblems.atlas.endsWith("ui_god_emblems_v02.png"));
    assert.deepEqual([emblems.size, emblems.frames, emblems.available], [[512, 256], 8, 4]);
    await evaluate('document.querySelector(".codex-link").click()');
    assert.equal((await snapshot()).titles.length, 8);
    assert.equal(await evaluate('document.querySelector("[aria-pressed=true]").dataset.codexFilter'), "attacks");
    await search("огненный шар");
    assert.deepEqual((await snapshot()).titles, ["Огненный шар"]);
    await filter("pickups");
    await search("  ЗЕЛЕНЫЙ  XP ");
    assert.deepEqual((await snapshot()).titles, ["Зелёный кристалл"]);
    await search("zzzzz");
    assert.equal((await snapshot()).titles.length, 0);
    assert.ok(await evaluate('!!document.querySelector(".codex-empty")'));
    await search("");
    assert.deepEqual((await snapshot()).planned, ["Красный кристалл", "Золотой кристалл"]);
    await filter("synergies");
    const synergyLinks = await evaluate(`[...document.querySelectorAll(".codex-link")].map(link => link.textContent)`);
    assert.ok(synergyLinks.includes("Кольцо огня") && synergyLinks.includes("Водоворот"));
    await evaluate('document.querySelector(".codex-link").click()');
    assert.deepEqual((await snapshot()).titles, ["Водоворот"]);
    await filter("synergies");
    await search("заморозка");
    assert.deepEqual((await snapshot()).titles, ["Урон по заморозке"]);
    await evaluate('document.querySelector(".codex-link").click()');
    assert.deepEqual((await snapshot()).titles, ["Песочные часы"]);
    await search("");
    await filter("progression");
    assert.equal(await evaluate('document.querySelectorAll(".codex-table tbody tr").length'), 7);
    await filter("all");
    const assets = await evaluate(`(async () => {
      const urls = new Set([...document.querySelectorAll(".codex-results .ui-icon, .codex-results .ui-portrait")]
        .map(node => getComputedStyle(node).backgroundImage).map(css => css.slice(5, -2)));
      await Promise.all([...urls].map(url => { const i = new Image(); i.src = url; return i.decode(); }));
      return urls.size;
    })()`);
    assert.ok(assets >= 8);
    await screenshot("prototype_encyclopedia_v01");
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 740, deviceScaleFactor: 1, mobile: true });
    const mobile = await evaluate(`(() => {
      const panel = document.querySelector(".codex-panel"), results = document.querySelector(".codex-results");
      return { width: panel.scrollWidth - panel.clientWidth, height: results.clientHeight, scroll: results.scrollHeight };
    })()`);
    assert.ok(mobile.width <= 1 && mobile.height > 260 && mobile.scroll > mobile.height, JSON.stringify(mobile));
    await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Escape", key: "Escape" });
    await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Escape", key: "Escape" });
    assert.equal(await evaluate("document.activeElement.dataset.action"), "encyclopedia");
    assert.ok(await evaluate('!!document.querySelector("[data-action=start]")'));
    assert.deepEqual(exceptions, []);
    console.log("Encyclopedia: categories, search, planned entries, icons, cross-links, rarity table and mobile layout verified");
  } else if (process.argv.includes("--pickups")) {
    await evaluate(`(() => {
      const game = Mythfall, create = game.createRun, advance = game.advance;
      game.createRun = (...args) => window.testRun = create(...args);
      document.querySelector("[data-action=start]").click();
      game.advance = () => {}; // Keep the battlefield visible while the fixture controls simulation time.
      window.resetPickups = () => {
        Object.assign(testRun, create(game.profile(), 0, () => .5));
        testRun.nextSpawn = Infinity;
        testRun.goal = 1000;
        return testRun;
      };
      window.pickupStep = (x = 0, y = 0) => advance(testRun, 1 / 60, { x, y }, {});
      const frames = MythfallUiArt.atlases.find(sheet => sheet.image === "ui_pickups_v01.png").frames;
      const drawImage = CanvasRenderingContext2D.prototype.drawImage;
      window.pickupIcons = new Set();
      window.pickupGlows = new Set();
      window.pickupFx = new Map();
      window.pickupBuff = false;
      const visuals = MythfallVisuals;
      const drawGlow = visuals.pickupGlow, drawEffect = visuals.effect, drawAuras = visuals.pickupAuras;
      visuals.pickupGlow = (ctx, item, time) => {
        const drawn = drawGlow(ctx, item, time);
        if (drawn) pickupGlows.add(item.kind);
        return drawn;
      };
      visuals.effect = (ctx, effect, anchor) => {
        const drawn = drawEffect(ctx, effect, anchor);
        if (drawn && effect.pickupFx) pickupFx.set(effect.pickupFx, { age: effect.max - effect.ttl, targets: effect.targets.length });
        return drawn;
      };
      visuals.pickupAuras = (ctx, run, anchor) => (window.pickupBuff = drawAuras(ctx, run, anchor));
      CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
        if (image.src?.endsWith("ui_pickups_v01.png")) {
          for (const [id, frame] of Object.entries(frames)) {
            if (args[0] === frame.x && args[1] === frame.y && args[2] === frame.width && args[3] === frame.height) pickupIcons.add(id);
          }
        }
        return drawImage.call(this, image, ...args);
      };
    })()`);
    for (const kind of ["magnet", "bomb", "boots", "rage"]) {
      const drop = await evaluate(`(() => {
        const game = Mythfall, r = resetPickups(), p = r.player;
        const kind = ${JSON.stringify(kind)};
        const [dx, dy] = [[1,0],[-1,0],[0,1],[0,-1]].find(([x,y]) =>
          [20, 45, 70, 96].every(d => game.canStand(p.x + x*d, p.y + y*d, 18)));
        const [targetX, targetY] = [p.x + dx*96,p.y + dy*96];
        let boundary = 0;
        for (const item of game.PICKUP_DROPS) {
          if (item.kind === kind) { boundary += item.chance / 2; break; }
          boundary += item.chance;
        }
        game.spawnEnemy(r, "slime", {x:targetX,y:targetY});
        const rolls = [.5, .5, boundary];
        r.rng = () => rolls.shift() ?? .5;
        pickupStep();
        r.attackCd = Infinity;
        window.pickupDirection = [dx, dy];
        return r.kills === 1 && r.pickups.some(item => item.kind === kind);
      })()`);
      assert.equal(drop, true, kind + " drops on kill");
      const icon = JSON.stringify("pickup_" + kind);
      for (let i = 0; i < 40 && !await evaluate(`pickupIcons.has(${icon})`); i++) await delay(50);
      assert.equal(await evaluate(`pickupIcons.has(${icon})`), true, kind + " atlas frame");
      assert.equal(await evaluate(`pickupGlows.has(${JSON.stringify(kind)})`), true, kind + " floor glow");
      const report = await evaluate(`(() => {
        const kind = ${JSON.stringify(kind)}, r = testRun, p = r.player, game = Mythfall;
        const site = r.pickups.find(item => item.kind === kind);
        const [dx, dy] = pickupDirection;
        if (kind === "magnet") {
          r.xpBoost = .2;
          r.pickups.push({x:p.x-420,y:p.y,kind:"xp",value:25}, {x:p.x+600,y:p.y,kind:"xp",value:5},
            {x:p.x-540,y:p.y,kind:"gold",value:1});
        }
        const bombTargets = [];
        if (kind === "bomb") {
          for (const [type, elite, hp] of [["slime",false,30],["golem",false,200],["golem",true,200],["king",false,500],["ent",false,1000]]) {
            const spot = bombTargets.length === 1 ? { x:p.x+185, y:p.y-155 } :
              { x:p.x-dx*420 + bombTargets.length*75, y:p.y-dy*420-350 };
            game.spawnEnemy(r, type, spot, elite);
            bombTargets.push(r.foes.at(-1));
            Object.assign(bombTargets.at(-1), { hp, maxHp:hp, speed:0, timer:1e6 });
          }
        }
        for (let i = 0; i < 90 && r.pickups.includes(site); i++) pickupStep(site.x-p.x, site.y-p.y);
        const result = {
          picked: !r.pickups.includes(site), shown: r.flashes.some(f => f.text === game.PICKUP_DROPS.find(drop => drop.kind === kind).name),
          totalXp: r.xp, remainingXp: r.pickups.filter(item => item.kind === "xp").map(item => item.value),
          otherDrops: r.pickups.some(item => item.kind === "gold"), bombHp: bombTargets.map(foe => foe.hp),
          bombKilled: bombTargets.length === 5 && !r.foes.includes(bombTargets[0]) && r.kills === 2,
        };
        return result;
      })()`);
      assert.ok(report.picked && report.shown, kind + " pickup feedback");
      await evaluate(`(() => {
        const [dx, dy] = pickupDirection;
        for (let i = 0; i < 9; i++) pickupStep(-dx, -dy);
      })()`);
      const renderedFx = `pickupFx.get(${JSON.stringify(kind)})`;
      for (let i = 0; i < 30 && !await evaluate(`(${renderedFx}?.age ?? 0) > .1`); i++) await delay(50);
      const art = await evaluate(renderedFx);
      assert.ok(art?.age > .1, kind + " active animation");
      if (kind === "magnet" || kind === "bomb") assert.ok(art.targets > 0 && art.targets <= 10, kind + " bounded particles");
      await screenshot("prototype_pickup_fx_" + kind);
      if (kind === "boots" || kind === "rage") {
        assert.equal(await evaluate("pickupBuff"), true, kind + " active buff visual");
        Object.assign(report, await evaluate(`(() => {
          const r = testRun, p = r.player, kind = ${JSON.stringify(kind)}, [dx, dy] = pickupDirection;
          const result = {};
          const field = kind + "Until";
          result.duration = r[field] - r.elapsed + 9 / 60;
          r.elapsed += 2;
          r.phase = "pause";
          const paused = r.elapsed;
          pickupStep();
          result.paused = r.elapsed === paused;
          r.phase = "playing";
          r.pickups.push({x:p.x,y:p.y,kind});
          pickupStep();
          result.refreshed = r[field] - r.elapsed;
          r.attackCd = 3;
          r.activeCd = 5;
          r.auto.fireball = {level:1,cd:3};
          const beforeX = p.x, beforeY = p.y;
          pickupStep(-dx, -dy);
          result.fast = Math.hypot(p.x-beforeX,p.y-beforeY);
          result.weaponTick = 3-r.attackCd;
          result.autoTick = 3-r.auto.fireball.cd;
          result.activeTick = 5-r.activeCd;
          r.elapsed = r[field] + .02;
          const afterX = p.x, afterY = p.y, cd = r.attackCd;
          pickupStep(-dx, -dy);
          result.normal = Math.hypot(p.x-afterX,p.y-afterY);
          result.normalTick = cd-r.attackCd;
          return result;
        })()`));
        for (let i = 0; i < 30 && await evaluate("pickupBuff"); i++) await delay(50);
        assert.equal(await evaluate("pickupBuff"), false, kind + " expired buff visual");
      }
      if (kind === "magnet") {
        assert.ok(Math.abs(report.totalXp - 37.2) < 1e-8);
        assert.deepEqual(report.remainingXp, []);
        assert.ok(report.otherDrops);
      }
      if (kind === "bomb") {
        assert.deepEqual(report.bombHp, [-50, 120, 200, 500, 1000]);
        assert.ok(report.bombKilled && report.remainingXp.includes(1));
      }
      if (kind === "boots" || kind === "rage") {
        const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, kind + " " + actual);
        assert.equal(report.paused, true);
        close(report.duration, 10);
        close(report.refreshed, 10);
        close(report.fast / report.normal, kind === "boots" ? 1.5 : 1);
        close(report.weaponTick, kind === "rage" ? 2 / 60 : 1 / 60);
        close(report.autoTick, report.weaponTick);
        close(report.normalTick, 1 / 60);
        close(report.activeTick, 1 / 60);
      }
      console.log(kind + ": drop, atlas frame, animation and pickup effect verified");
    }
    assert.deepEqual(exceptions, []);
  } else if (process.argv.includes("--balance")) {
    await evaluate(await readFile(new URL("./playtest-prototype-balance.js", import.meta.url), "utf8"));
    const results = [];
    for (const seed of [139, 821]) {
      for (const hero of ["knight", "archer", "mage", "druid"]) {
        const report = await evaluate(`(() => {
          let seed = ${seed};
          const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
          const game = window.Mythfall;
          const createRun = game.createRun;
          game.createRun = (meta, difficulty, _, hero) =>
            window.balanceRun = createRun(game.profile(), difficulty, rng, hero);
          try {
            document.querySelector('[data-action=hero][data-value="${hero}"]').click();
            document.querySelector('[data-action=start]').click();
          } finally {
            game.createRun = createRun;
          }
          return runBalancePlaytest(balanceRun);
        })()`);
        assert.equal(report.hero, hero);
        results.push({ seed, ...report });
        await delay(700);
        await evaluate(`document.querySelector('[data-action=claim]').click();
          document.querySelector('[data-action=menu]').click();`);
      }
    }
    assert.deepEqual(exceptions, []);
    console.log(JSON.stringify(results, null, 2));
    process.exitCode = results.every(row => row.seconds > 0 && row.weaponDamage > 0) ? 0 : 1;
  } else if (process.argv.includes("--passives")) {
    await evaluate(`(() => {
      const createRun = Mythfall.createRun, advance = Mythfall.advance;
      Mythfall.createRun = (...args) => window.testRun = createRun(...args);
      document.querySelector('[data-action=hero][data-value=archer]').click();
      document.querySelector('[data-action=start]').click();
      Mythfall.advance = () => {}; // Canvas and overlays stay live while the fixture controls simulation time.
      window.passiveStep = (r = testRun, frames = 1) => {
        for (let i = 0; i < frames; i++) advance(r, 1 / 60, { x: 0, y: 0 }, {});
      };
      window.passiveFresh = (hero = "archer") => {
        const run = createRun(Mythfall.profile(), 0, () => .5, hero);
        run.nextSpawn = Infinity;
        run.attackCd = Infinity;
        return run;
      };
      window.passiveRoll = (r, id, tier) => {
        const stats = Mythfall.PASSIVES.some(item => item.id === id);
        const pool = stats ? Mythfall.PASSIVES : Mythfall.MECHANICAL;
        const roll = [stats ? .6 : .97, (pool.findIndex(item => item.id === id) + .5) / pool.length, tier];
        r.rng = () => roll.shift() ?? .4;
      };
    })()`);
    async function waitForUi(selector) {
      for (let attempt = 0; attempt < 50; attempt++) {
        if (await evaluate(`(() => {
          const element = document.querySelector(${JSON.stringify(selector)});
          return !!element && !element.closest("[hidden]");
        })()`)) return;
        await delay(50);
      }
      assert.fail(selector);
    }
    const catalog = await evaluate("Mythfall.PASSIVE_CATALOG");
    assert.equal(catalog.length, 31);
    assert.equal(new Set(catalog.map(p => p.icon ?? p.id)).size, 31);
    for (const item of catalog) {
      const id = JSON.stringify(item.id);
      const setup = await evaluate(`(() => {
        const r = testRun, item = Mythfall.PASSIVE_CATALOG.find(p => p.id === ${id});
        for (const key of Object.keys(r)) delete r[key];
        Object.assign(r, passiveFresh());
        r.xp = r.goal;
        passiveRoll(r, item.id, .1);
        passiveStep();
        return { first: r.cards[0], base: (item.runStat ? r : r.player)[item.id] };
      })()`);
      assert.equal(setup.first.id, item.id);
      assert.equal(setup.first.tier, "Обычная");
      await waitForUi('[data-action=card]');
      const card = await evaluate(`(async () => {
        const card = document.querySelector("[data-action=card]");
        const icon = card.querySelector(".ui-icon");
        const img = new Image();
        img.src = getComputedStyle(icon).backgroundImage.slice(5, -2);
        await img.decode();
        return { id: icon.dataset.icon, detail: card.querySelector(".reward-detail").textContent, atlas: img.src };
      })()`);
      assert.equal(card.id, item.id);
      assert.equal(card.detail, setup.first.detail);
      if (item.icon) assert.ok(card.atlas.endsWith("ui_passives_v01.png"));
      const chest = await evaluate(`(() => {
        const r = testRun, key = ${id};
        document.querySelector("[data-action=card]").click();
        passiveRoll(r, key, .5);
        r.chests.push({ x: r.player.x, y: r.player.y, kind: "mini" });
        passiveStep();
        return r.reward;
      })()`);
      assert.equal(chest.id, item.id);
      assert.equal(chest.tier, "Редкая");
      assert.ok(Math.abs(chest.amount - setup.first.amount * 2) < 1e-8, item.id);
      await waitForUi('[data-action=chest]');
      const report = await evaluate(`(() => {
        const r = testRun;
        const button = document.querySelector("[data-action=chest]");
        const text = button.closest("#panel").textContent;
        const icon = button.closest("#panel").querySelector("p .ui-icon")?.dataset.icon;
        button.click();
        Mythfall.closeChest(r);
        const stat = ${item.runStat === true} ? r : r.player;
        return { text, icon, amount: r.passives[${id}].amount, stat: stat[${id}] };
      })()`);
      assert.ok(report.text.includes(chest.detail), item.id);
      assert.equal(report.icon, item.icon ?? item.id);
      assert.ok(Math.abs(report.amount - setup.first.amount - chest.amount) < 1e-8, item.id + " total");
      assert.ok(Math.abs(report.stat - setup.base - report.amount) < 1e-8, item.id + " applied");
      console.log(item.name + ": stacked card and chest verified");
    }
    const rules = await evaluate(`(() => {
      const r = passiveFresh(), game = Mythfall;
      const rolls = [.1, .32];
      r.rng = () => rolls.shift() ?? .1;
      const auto = game.rewardOptions(r, "level", 1)[0];
      r.rng = () => .4;
      const weapon = game.rewardOptions(r, "level", 1)[0];
      const finales = [.1, .7, .99].map(value => {
        passiveRoll(r, "damage", value);
        return game.rewardOptions(r, "final", 1)[0].tier;
      });
      r.player.dodge = .64;
      passiveRoll(r, "dodge", .1);
      const capped = game.rewardOptions(r, "mini", 1)[0];
      r.cards = [capped]; r.phase = "level";
      game.takeCard(r, 0);
      const knight = passiveFresh("knight");
      const ranged = [];
      for (let i = 0; i < 80; i++) {
        const values = [.6, (i + .5) / 80, .1];
        knight.rng = () => values.shift() ?? .4;
        if (game.rewardOptions(knight, "level", 1)[0].ranged) ranged.push(i);
      }
      return { gear: [auto, weapon], finales, dodge: r.player.dodge, ranged };
    })()`);
    assert.deepEqual(rules.gear.map(item => item.type), ["auto", "weapon"]);
    assert.ok(rules.gear.every(item => !item.tier && !item.color));
    assert.deepEqual(rules.finales, ["Легендарная", "Мифическая", "Божественная"]);
    assert.equal(rules.dodge, .65);
    assert.deepEqual(rules.ranged, []);
    const combat = await evaluate(`(() => {
      const game = Mythfall;
      function attack(patch, roll = .5, elite = false) {
        const r = passiveFresh("knight"), p = r.player;
        const dx = [1, -1].find(i => game.canStand(p.x + i*60, p.y, 18));
        Object.assign(p, { hp: 40, ...patch });
        game.spawnEnemy(r, "golem", { x: p.x + dx*60, y: p.y }, elite);
        const enemy = r.foes[0];
        enemy.speed = 0;
        r.rng = () => roll;
        r.attackCd = 0;
        passiveStep(r);
        return { hit: enemy.maxHp - enemy.hp, hp: p.hp, push: !!enemy.push };
      }
      const critical = attack({ critChance: .05, critDamage: .35, critHeal: 2, lifesteal: .1 }, .06);
      const flat = attack({});
      const modified = attack({ lowHpDamage: .2, eliteDamage: .3, knockback: 20 }, .5, true);
      const frozen = passiveFresh("knight"), p = frozen.player;
      game.spawnEnemy(frozen, "slime", {x:p.x + 55,y:p.y});
      const iceTarget = frozen.foes[0];
      iceTarget.speed = 0;
      iceTarget.hp = 300;
      frozen.pickups.push({x:p.x,y:p.y,kind:"hourglass",value:5});
      passiveStep(frozen);
      p.frozenDamage = .5;
      frozen.attackCd = 0;
      passiveStep(frozen);
      const guardRun = passiveFresh(), guard = guardRun.player;
      Object.assign(guard, { periodicShield: 10, guard: 10, regen: 3, hp: 50 });
      guardRun.nextGuard = guardRun.elapsed + 14;
      guardRun.shots.push({x:guard.x,y:guard.y,vx:0,vy:0,ttl:1,damage:6});
      passiveStep(guardRun);
      const absorbed = guard.guard;
      passiveStep(guardRun, 840);
      const bow = passiveFresh(), bowPlayer = bow.player;
      Object.assign(bowPlayer, { projectiles: 2, pierce: 2, projectileSpeed: .25, ricochet: 1 });
      bow.pendingShot = { at: 0, angle: 0, target: null };
      passiveStep(bow);
      const shots = bow.friendlyShots.map(s => [s.speed,s.remaining,s.angle]);
      const [arrow] = bow.friendlyShots;
      bow.friendlyShots = [arrow];
      const x = arrow.x, y = arrow.y;
      game.spawnEnemy(bow,"slime",{x:x+8,y});
      game.spawnEnemy(bow,"slime",{x:x+62,y:y+30});
      for (const foe of bow.foes) { foe.speed = 0; foe.hp = 100; }
      passiveStep(bow);
      return {critical,flat,modified,frozen:iceTarget.frozenUntil > frozen.elapsed, iceHit:300-iceTarget.hp,
        absorbed, refreshed:guard.guard, regenHp:guard.hp, shots, bounced:arrow.bounced };
    })()`);
    assert.equal(combat.critical.hit, combat.flat.hit * 2);
    assert.ok(Math.abs(combat.critical.hp - (42 + combat.critical.hit * .1)) < 1e-8);
    assert.equal(combat.modified.hit, Math.round(combat.flat.hit * 1.5));
    assert.equal(combat.modified.push, true);
    assert.equal(combat.frozen, true);
    assert.equal(combat.iceHit, Math.round(combat.flat.hit * 1.5));
    assert.deepEqual([combat.absorbed, combat.refreshed, combat.regenHp], [4, 10, 80]);
    assert.deepEqual(combat.shots, [[650,4,0],[650,4,.14],[650,4,-.14]]);
    assert.equal(combat.bounced, true);
    await evaluate(`(() => {
      const r = testRun, p = r.player;
      const chest = { x: p.x, y: p.y, kind: "final" };
      passiveRoll(r, "periodicShield", .7);
      r.chests.push(chest);
      passiveStep();
    })()`);
    await waitForUi('[data-action=chest]');
    const final = await evaluate(`(() => {
      const r = testRun, button = document.querySelector("[data-action=chest]");
      const detail = button.closest("#panel").textContent;
      button.click();
      return { detail, tier:r.reward.tier, shield:r.player.periodicShield, won:r.won, phase:r.phase };
    })()`);
    assert.ok(final.detail.includes("Сундук Древнего энта") && final.detail.includes("Мифическая"), JSON.stringify(final));
    assert.deepEqual([final.tier, final.shield, final.won, final.phase], ["Мифическая", 45, true, "result"]);
    assert.deepEqual(exceptions, []);
  } else if (process.argv.includes("--pantheon")) {
    await evaluate(`(() => {
      const createRun = Mythfall.createRun;
      Mythfall.createRun = (...args) => window.testRun = createRun(...args);
      document.querySelector("[data-action=start]").click();
      const advance = Mythfall.advance;
      Mythfall.advance = () => {}; // The browser still renders the real run while the fixture controls elapsed time.
      const draw = MythfallVisuals.effect;
      window.drawnAttacks = new Set();
      window.drawnWarnings = new Set();
      window.pantheonPreviews = new Map();
      MythfallVisuals.effect = (ctx, effect) => {
        const drawn = draw(ctx, effect);
        if (drawn && effect.pantheon) (effect.prepare ? drawnWarnings : drawnAttacks).add(effect.pantheon);
        return drawn;
      };
      window.stepPantheon = (run, frames = 1, x = 0, y = 0) => {
        for (let i = 0; i < frames; i++) advance(run, 1 / 60, { x, y }, {});
      };
    })()`);
    const attacks = await evaluate("Mythfall.AUTO");
    assert.equal(attacks.length, 32);
    assert.equal(new Set(attacks.map(a => a.id)).size, 32);
    for (const god of ["Игнис", "Нерея", "Терра", "Зефир"]) assert.equal(attacks.filter(a => a.god === god).length, 8);
    for (const [index, attack] of attacks.entries()) {
      await evaluate(`(() => {
        const run = testRun, p = run.player;
        if (window.pantheonStart) Object.assign(p, pantheonStart);
        else window.pantheonStart = { x: p.x, y: p.y };
        const [dx, dy] = [[1,0],[-1,0],[0,1],[0,-1]].find(([x,y]) =>
          [-10, 60, 102, 150, 195].every(d => Mythfall.canStand(p.x + x*d, p.y + y*d, 20)));
        const rolls = [0, (${index} + .5) / Mythfall.AUTO.length];
        run.rng = () => rolls.shift() ?? .5;
        run.auto = {};
        run.cards = Mythfall.rewardOptions(run, "level", 3);
        run.rng = () => .5;
        run.attackCd = Infinity;
        run.nextSpawn = Infinity;
        p.hp = 100;
        run.pantheonFields.length = run.flashes.length = run.foes.length = 0;
        for (const d of [60, 102]) Mythfall.spawnEnemy(run, "golem", { x: p.x+dx*d, y: p.y+dy*d });
        const [near, far] = run.foes;
        Object.assign(near, { hp: 1000, speed: 0, timer: 9 });
        Object.assign(far, { hp: 2000, speed: 0, timer: 9 });
        window.pantheonFixture = { near, far, dx, dy, x: near.x, y: near.y };
        run.phase = "level";
      })()`);
      let detail;
      for (let attempt = 0; attempt < 50 && !detail; attempt++) {
        await delay(50);
        detail = await evaluate(`document.querySelector('[data-action=card] .reward-detail')?.textContent`);
      }
      assert.equal(detail, attack.detail, attack.id);
      const ui = await evaluate(`(async () => {
        const card = document.querySelector("[data-action=card]");
        const icon = card.querySelector(".ui-icon");
        const img = new Image();
        img.src = getComputedStyle(icon).backgroundImage.slice(5, -2);
        await img.decode();
        return { id: icon.dataset.icon, god: card.querySelector(".god-badge").textContent, atlas: img.src };
      })()`);
      assert.equal(ui.id, attack.id);
      assert.equal(ui.god, attack.god);
      if (attack.fx) assert.ok(ui.atlas.endsWith("ui_autoattacks_v01.png"));
      if (index % 2 === 0) await screenshot("prototype_pantheon_card_" + attack.id);
      const cast = await evaluate(`(async () => {
        document.querySelector('[data-action=card]').click();
        const r = testRun, { near, far, x, y, dx, dy } = pantheonFixture;
        const attack = Mythfall.AUTO[${index}];
        const before = r.player.hp;
        stepPantheon(r);
        const inactiveWhileStanding = !r.flashes.some(e => e.pantheon === attack.id);
        if (attack.target === "trail") stepPantheon(r, 1, -dx, -dy);
        const warned = near.hp === 1000 && r.flashes.some(e => e.pantheon === attack.id && e.prepare);
        if (attack.delay) {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          stepPantheon(r, Math.ceil(attack.delay * 60) + 1);
        }
        const effect = r.flashes.findLast(e => e.pantheon === attack.id && !e.prepare);
        const field = r.pantheonFields.find(f => f.attack.id === attack.id);
        pantheonPreviews.set(attack.id, { effect, field, player: { x:r.player.x, y:r.player.y } });
        r.auto[attack.id].cd = Infinity;
        return {
          level: r.auto[attack.id].level, hp: near.hp, farHp: far.hp, heal: r.player.hp - before,
          burn: near.burn?.ticks, pulse: r.pantheonFields[0]?.pulses - r.pantheonFields[0]?.done,
          timer: near.timer, attackSlow: near.attackSlowUntil - r.elapsed,
          moveSlow: near.moveSlowUntil - r.elapsed, stun: near.stunUntil - r.elapsed,
          push: near.push && Math.hypot(near.x-x, near.y-y),
          aimedAtStrongest: r.flashes.some(e => e.pantheon === attack.id && e.x === far.x && e.y === far.y),
          warned, inactiveWhileStanding,
        };
      })()`);
      assert.equal(cast.level, 1, attack.id);
      assert.ok(cast.hp < 1000, attack.id);
      if (attack.id === "fireball") assert.equal(cast.burn, 3);
      if (attack.id === "ring") assert.equal(cast.pulse, 2);
      if (attack.id === "sphere") assert.ok(cast.attackSlow > 1.4 && cast.timer > 8.989);
      if (attack.id === "whirlpool") assert.ok(cast.moveSlow > 1.5);
      if (attack.stun) assert.ok(cast.stun > attack.stun - .04, attack.id + " stun");
      if (attack.burnDamage) assert.equal(cast.burn, 3, attack.id + " burn");
      if (attack.attackSlow) assert.ok(cast.attackSlow > attack.attackSlow - .04, attack.id + " attack slow");
      if (attack.moveSlow) assert.ok(cast.moveSlow > attack.moveSlow - .04, attack.id + " move slow");
      if (attack.target === "strong" && !attack.shape) assert.ok(cast.aimedAtStrongest);
      if (attack.push) assert.ok(cast.push > 0 && cast.push < 12, attack.id + " push");
      if (attack.delay) {
        assert.ok(cast.warned, attack.id + " telegraph");
        assert.ok(await evaluate(`drawnWarnings.has(${JSON.stringify(attack.id)})`), attack.id + " Canvas telegraph");
      }
      if (attack.target === "trail") assert.ok(cast.inactiveWhileStanding, attack.id + " movement trigger");
      if (attack.heal) assert.equal(cast.heal, attack.heal);
      for (let attempt = 0; attempt < 30 && !await evaluate(`drawnAttacks.has(${JSON.stringify(attack.id)})`); attempt++) await delay(40);
      assert.ok(await evaluate(`drawnAttacks.has(${JSON.stringify(attack.id)})`), attack.id + " Canvas FX");
      if (attack.id === "ring" || attack.id === "fireball") {
        const health = await evaluate("stepPantheon(testRun, 74); pantheonFixture.near.hp");
        assert.equal(health, cast.hp - (attack.id === "ring" ? 20 : 12), attack.id + " damage over time");
      }
      if (attack.id === "whirlpool") {
        const speed = await evaluate(`(() => {
          const { near, x, y } = pantheonFixture;
          near.speed = 60;
          stepPantheon(testRun, 6);
          return Math.hypot(near.x-x, near.y-y);
        })()`);
        assert.ok(speed > 3 && speed < 3.6, "whirlpool movement slow");
      }
      if (attack.shape === "wave") {
        assert.equal(cast.farHp, 2000, "shockwave has not reached the far enemy");
        const final = await evaluate("stepPantheon(testRun, 25); [pantheonFixture.near.hp, pantheonFixture.far.hp]");
        assert.equal(final[0], cast.hp, "shockwave cannot hit twice");
        assert.ok(final[1] < cast.farHp, "shockwave expands");
      }
      if (attack.target === "summon" || attack.heal || attack.id === "ignis_meteor_shower_icon") {
        const report = await evaluate(`(() => {
          stepPantheon(testRun, 165);
          return { hp: pantheonFixture.near.hp, heroHp: testRun.player.hp, fields: testRun.pantheonFields.length };
        })()`);
        assert.ok(report.hp < cast.hp, attack.id + " repeat hit");
        assert.equal(report.fields, 0, attack.id + " expires");
        if (attack.heal) assert.equal(report.heroHp, 100 + 3 * attack.heal, attack.id + " heal capped per cast");
      }
      console.log(attack.god + " · " + attack.name + ": card, combat and Canvas verified");
    }
    const sheets = process.argv.includes("--pantheon-previews") ? [["nerea", "Нерея"], ["terra", "Терра"], ["zephyr", "Зефир"]]
      : process.argv.includes("--ignis-preview") ? [["ignis", "Игнис"]] : [];
    for (const [id, god] of sheets) {
      await evaluate(`(() => {
        const art = MythfallVisuals, attacks = Mythfall.AUTO.filter(a => a.god === ${JSON.stringify(god)});
        const canvas = document.createElement("canvas");
        canvas.id = "pantheon-effect-preview";
        canvas.width = 1080; canvas.height = 584;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#141a16";
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.font = "700 26px system-ui";
        ctx.fillStyle = "#ffe4a3";
        ctx.fillText(${JSON.stringify(god + " · автоатаки")}, 19, 38);
        for (const [i, attack] of attacks.entries()) {
          const { effect, field, player } = pantheonPreviews.get(attack.id);
          const x = 16 + (i % 4) * 264, y = 55 + Math.floor(i / 4) * 261;
          ctx.fillStyle = "#26362a";
          ctx.fillRect(x,y,256,248);
          ctx.save();
          ctx.beginPath(); ctx.rect(x,y,256,203); ctx.clip();
          const scale = .68;
          ctx.translate(x + 128,y + 111);
          ctx.scale(scale,scale);
          const offset = ["cone","line","volley"].includes(attack.shape) ? effect.radius * .40 : 0;
          const focus = { x:effect.x + Math.cos(effect.facing) * offset, y:effect.y + Math.sin(effect.facing) * offset };
          ctx.translate(-focus.x,-focus.y);
          const view = { x:focus.x - 190, y:focus.y - 175, width:385, height:320 };
          art.arena(ctx,view);
          ctx.fillStyle = "#11190f2e";
          ctx.fillRect(view.x,view.y,view.width,view.height);
          if (field && (attack.shape === "orbit" || attack.target === "summon")) {
            art.pantheonPresence(ctx,field,player,field.started + .16);
          }
          const age = effect.max * (attack.id === "ring" ? .19 : .38);
          art.effect(ctx,{ ...effect, ttl:effect.max-age },player);
          if (attack.target === "self" || attack.shape) {
            art.unit(ctx,player,art.renderPosition(player,0,1/60),0,"knight");
          }
          ctx.restore();
          ctx.font = "600 17px system-ui";
          ctx.fillStyle = "#f4e3bf";
          ctx.fillText(attack.name,x+13,y+231,230);
        }
        canvas.style.cssText = "position:fixed;inset:0 auto auto 0;width:1080px;height:584px;z-index:10";
        document.body.append(canvas);
      })()`);
      const { data } = await send("Page.captureScreenshot", { format:"png", clip:{ x:0, y:0, width:1080, height:584, scale:1 } });
      await writeFile(new URL("../assets/previews/" + id + "_autoattacks_v01.png", import.meta.url), Buffer.from(data, "base64"));
      await evaluate('document.querySelector("#pantheon-effect-preview").remove()');
    }
    assert.deepEqual(exceptions, []);
  } else {
  const menu = await evaluate(`(async () => {
    const panels = [...document.querySelectorAll(".portrait-grid")].map(grid => grid.querySelectorAll(".ui-portrait").length);
    const icons = [...document.querySelectorAll(".menu-art .ui-icon, .menu-art .ui-portrait")];
    document.querySelector("[data-action=encyclopedia]").click();
    const tiles = ["attacks", "passives", "pickups"].map(group => {
      document.querySelector('[data-codex-filter="' + group + '"]').click();
      return document.querySelectorAll(".codex-entry").length;
    });
    document.querySelector("[data-codex-filter=all]").click();
    icons.push(...document.querySelectorAll(".codex-results .ui-icon, .codex-results .ui-portrait"));
    const urls = new Set(icons
      .map(node => getComputedStyle(node).backgroundImage)
      .filter(value => value.startsWith('url("')).map(value => value.slice(5, -2)));
    await Promise.all([...urls].map(url => {
      const image = new Image();
      image.src = url;
      return image.decode();
    }));
    const hasNaN = document.querySelector(".codex").innerHTML.includes("NaN");
    document.querySelector("[data-action=menu]").click();
    return { panels, tiles, atlases: urls.size, hasNaN };
  })()`);
  assert.deepEqual(menu.panels, [4]);
  assert.deepEqual(menu.tiles, [32, 31, 14]);
  assert.ok(menu.atlases >= 7 && !menu.hasNaN);
  await screenshot("prototype_portrait_menu_v01");
  await evaluate(`(() => {
    const visuals = window.MythfallVisuals;
    const createRun = window.Mythfall.createRun;
    window.Mythfall.createRun = (...args) => window.testRun = createRun(...args);
    document.querySelector("[data-action=meta]").click();
    window.metaIcons = [...document.querySelectorAll('[data-action=upgrade] .ui-icon')].map(e => e.dataset.icon);
    document.querySelector("[data-action=menu]").click();
    const draw = visuals.unit;
    window.samples = [];
    visuals.unit = function(ctx, actor, pose, time, role, ...args) {
      const drawn = draw.call(this, ctx, actor, pose, time, role, ...args);
      if (role === "knight") {
        const m = ctx.getTransform();
        samples.push({
          stage: window.testStage, ms: performance.now(), clock: pose.clock,
          x: pose.x, y: pose.y, cameraX: -m.e / m.a, cameraY: -m.f / m.d,
          error: Math.hypot(m.a * pose.x + m.e - ctx.canvas.width / 2,
            m.d * pose.y + m.f - ctx.canvas.height / 2),
          key: pose.pose?.key, atlasFrame: pose.pose?.first, drawn,
        });
      }
      return drawn;
    };
    document.querySelector("[data-action=start]").click();
  })()`);
  const key = (type, letter) => send("Input.dispatchKeyEvent", { type, code: "Key" + letter, key: letter.toLowerCase() });
  async function stage(name, releases, presses, ms) {
    await evaluate(`window.testStage = "${name}"`);
    for (const letter of releases) await key("keyUp", letter);
    for (const letter of presses) await key("keyDown", letter);
    await delay(ms);
  }
  // Wait for terrain compilation and the first rendered poses, not a wall-clock guess.
  for(let i=0;i<60 && !(await evaluate("samples.length>=35"));i++) await delay(50);
  assert.ok(await evaluate("samples.length>=35"),"Scene did not warm up");
  await stage("right", "", "D", 570);
  await stage("diagonal", "", "W", 490);
  await stage("up", "D", "", 440);
  await stage("reverse", "W", "S", 420);
  await stage("stop", "S", "", 310);
  const samples = await evaluate("samples.filter(s => s.stage)");
  assert.deepEqual(exceptions, []);
  const report = {};
  for (const name of ["right", "diagonal", "up", "reverse", "stop"]) {
    const frames = samples.filter(s => s.stage === name);
    assert.ok(frames.length > 10, name+" frames: "+frames.length);
    assert.ok(frames.every(s => s.drawn && s.error < 1), name);
    const stable = frames.slice(9);
    const travel = axis => stable.at(-1)[axis] - stable[0][axis];
    if (name !== "stop") assert.ok(stable.every(s => s.key.startsWith("walk_")), name);
    if (name === "right" || name === "diagonal") {
      assert.ok(new Set(stable.map(s => s.atlasFrame)).size > 1, name + " walk cycle stalled");
    }
    if (name === "right") assert.ok(travel("x") > 25);
    if (name === "diagonal") assert.ok(travel("x") > 20 && travel("y") < -20);
    if (name === "up") assert.ok(travel("y") < -20);
    if (name === "reverse") assert.ok(travel("y") > 20);
    if (name === "stop") assert.equal(frames.at(-1).key, "idle_s");
    const intervals = frames.slice(1).map((s, i) => s.ms - frames[i].ms);
    const steps = frames.slice(1).map((s, i) => Math.hypot(s.cameraX - frames[i].cameraX, s.cameraY - frames[i].cameraY));
    for (let i = 0; i < steps.length; i++) {
      // Allow the fixed-tick movement budget plus one simulation step at a frame boundary.
      assert.ok(steps[i] <= 211 * (intervals[i] / 1000 + 1 / 60) + 1, name + " camera jump");
    }
    report[name] = {
      frames: frames.length, poses: [...new Set(frames.map(s => s.key))],
      distinctAtlasFrames: new Set(frames.map(s => s.atlasFrame)).size,
      meanFrameMs: +(intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(2),
      maxFrameMs: +Math.max(...intervals).toFixed(2), maxCameraStep: +Math.max(...steps).toFixed(2),
      maxAnchorErrorPx: +Math.max(...frames.map(s => s.error)).toFixed(4),
    };
  }
  console.log(JSON.stringify(report, null, 2));
  // Stage a representative card set through the real level overlay for visual review.
  await evaluate(`testRun.cards = [
    ...Mythfall.AUTO.filter(a => ["fireball", "sphere"].includes(a.id)).map(a => ({...a, type: "auto"})),
    { id: "execute", type: "passive", name: "Охотник на боссов", detail: "Эпическая · +27% урона по боссам", color: "#b48ada" },
  ]; testRun.level++; testRun.phase = "level"`);
  await delay(120);
  await screenshot("prototype_portrait_cards_v01");
  const icons = await evaluate(`(() => {
    const readCards = () => [...document.querySelectorAll('[data-action=card] > .ui-icon')].map(e => e.dataset.icon);
    const before = readCards();
    const initialIds = testRun.cards.map(item => item.id);
    const badges = [...document.querySelectorAll(".god-badge .ui-portrait")].map(e => e.dataset.icon);
    const emblems = [...document.querySelectorAll(".god-badge .ui-icon")].map(e => [e.dataset.icon, getComputedStyle(e).width]);
    const details = [...document.querySelectorAll(".reward-detail")].map(e => e.textContent);
    const passiveArt = getComputedStyle(document.querySelector('[data-icon=execute]')).backgroundImage;
    const free = document.querySelector('[data-action=reroll] .ui-icon');
    const rewarded = document.querySelector('[data-action=ad-reroll] .ui-icon');
    document.querySelector('[data-action=reroll]').click();
    return {
      before, initialIds, after: readCards(), rerolledIds: testRun.cards.map(item => item.id),
      free: free.dataset.icon, rewarded: rewarded.dataset.icon,
      meta: metaIcons, badges, emblems, details, passiveArt,
    };
  })()`);
  assert.equal(icons.before.length, 3);
  assert.equal(icons.after.length, 3);
  assert.deepEqual(icons.before, icons.initialIds);
  assert.deepEqual(icons.after, icons.rerolledIds);
  assert.deepEqual([icons.free, icons.rewarded], ["reroll_free", "reroll_rewarded"]);
  assert.equal(icons.meta.length, 12);
  assert.ok(icons.meta.includes("reroll_meta"));
  assert.deepEqual(icons.badges, ["god_ignis_portrait", "god_nerea_portrait"]);
  assert.deepEqual(icons.emblems, [["god_ignis_emblem", "21px"], ["god_nerea_emblem", "21px"]]);
  assert.deepEqual(icons.details.slice(0, 2), await evaluate('Mythfall.AUTO.filter(a => ["fireball", "sphere"].includes(a.id)).map(a => a.detail)'));
  assert.ok(icons.passiveArt.includes("ui_passives_v01.png"));
  assert.deepEqual(exceptions, []);
  console.log("UI icons: card IDs, reroll, metaprogression and atlas verified");
  await evaluate(`(() => {
    const visuals = window.MythfallVisuals;
    const draw = visuals.unit;
    const drawEffect = visuals.heroEffect;
    const drawShot = visuals.friendlyShot;
    window.heroCheck = { poses: [], effects: [], shots: [] };
    visuals.unit = function(ctx, actor, pose, time, role, ...args) {
      const drawn = draw.call(this, ctx, actor, pose, time, role, ...args);
      if (drawn && (actor === testRun.player || actor === testRun.summon)) {
        heroCheck.poses.push([role, pose.pose?.key, pose.pose?.first, ctx.canvas.width]);
      }
      return drawn;
    };
    visuals.heroEffect = function(ctx, effect, now) {
      const drawn = drawEffect(ctx, effect, now);
      if (drawn) heroCheck.effects.push(effect.type);
      return drawn;
    };
    visuals.friendlyShot = function(ctx, shot, now) {
      const drawn = drawShot(ctx, shot, now);
      if (drawn) heroCheck.shots.push(shot.type);
      return drawn;
    };
    document.querySelector('[data-action=card]').click();
  })()`);
  const click = action => evaluate(`document.querySelector('[data-action="${action}"]').click()`);
  const press = async (code, key) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", code, key });
    await send("Input.dispatchKeyEvent", { type: "keyUp", code, key });
  };
  async function until(expression, label) {
    for (let attempt = 0; attempt < 50; attempt++) {
      if (await evaluate(expression)) return;
      await delay(50);
    }
    assert.fail(label);
  }
  async function returnToMenu() {
    if (await evaluate('testRun.phase === "playing"')) await press("Escape", "Escape");
    await until(`!!document.querySelector('[data-action="quit"]')`, "quit buttons");
    await click("quit");
    await click("claim");
    await click("menu");
  }
  function setTarget(distance, damage = 16) {
    return evaluate(`(() => {
      const r = testRun, p = r.player;
      r.foes.length = 0;
      r.nextSpawn = Infinity;
      r.shots.length = 0;
      r.warnings.length = 0;
      const offsets = [[${distance},0],[-${distance},0],[0,${distance}],[0,-${distance}]];
      const [dx,dy] = offsets.find(([x,y]) => Mythfall.canStand(p.x+x,p.y+y,16)) ?? offsets[0];
      Mythfall.spawnEnemy(r, "golem", {x:p.x+dx,y:p.y+dy});
      Object.assign(r.foes[0], {speed:0, hp:5000, maxHp:5000, damage:${damage}});
    })()`);
  }
  await returnToMenu();
  await screenshot("prototype_hero_selection_v01");
  for (const [hero, weapon, active, hp] of [
    ["archer", "Лук", "Дождь стрел", 80],
    ["mage", "Посох", "Метеорит", 75],
    ["druid", "Тотем", "Призыв энта", 100],
  ]) {
    await evaluate(`document.querySelector('[data-action=hero][data-value="${hero}"]').click()`);
    assert.equal(await evaluate('document.querySelector(\'[data-action=hero][aria-pressed=true]\').dataset.value'), hero);
    await evaluate("heroCheck = { poses: [], effects: [], shots: [] }");
    await click("start");
    assert.equal(await evaluate("testRun.player.maxHp"), hp);
    await evaluate("testRun.nextSpawn = Infinity");
    await key("keyDown", "D");
    await until(`new Set(heroCheck.poses.filter(([h,k]) => h === "${hero}" && k === "walk_e").map(([, , f]) => f)).size > 1`, hero + " walk");
    await key("keyUp", "D");
    await setTarget(115);
    await until(`testRun.totals["${weapon}"] > 0 && heroCheck.shots.includes("${hero}") &&
      heroCheck.poses.some(([h,k]) => h === "${hero}" && k?.startsWith("attack_"))`, hero + " autoattack");
    await press("Space", " ");
    await until(`heroCheck.effects.includes("${hero}") && heroCheck.poses.some(([h,k]) => h === "${hero}" && k?.startsWith("active_"))`, hero + " activation");
    if (hero === "druid") {
      await until(`testRun.summon && heroCheck.poses.some(([h,k]) => h === "summon" && k?.startsWith("attack_"))`, "summon attacks");
    }
    await until(`testRun.totals["${active}"] > 0`, hero + " active damage");
    assert.ok(await evaluate("testRun.activeCd > 0"));
    await screenshot("prototype_" + hero + "_ability_v01");
    await setTarget(18);
    await until(`testRun.player.hp < ${hp} && heroCheck.poses.some(([h,k]) => h === "${hero}" && k?.startsWith("hit_"))`, hero + " incoming hit");
    await setTarget(18);
    await evaluate("testRun.player.hp = 1; testRun.player.shield = 0");
    await until(`testRun.phase === "death" && heroCheck.poses.some(([h,k]) => h === "${hero}" && k?.startsWith("death_"))`, hero + " death clip");
    await until(`!!document.querySelector('[data-action="revive"]')`, hero + " death screen");
    await returnToMenu();
    console.log(hero + ": selection, walk, weapon damage, active damage, hit and death verified");
  }
  assert.deepEqual(exceptions, []);
  }
} finally {
  socket?.close();
  browser.kill();
}
