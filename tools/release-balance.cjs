// Deterministic gameplay probes, no real save or ad connections.
const game = globalThis.Mythfall = require('../prototype/simulation.js');
globalThis.document = {getElementById: () => ({clientWidth:1280,clientHeight:720})};
require('./playtest-prototype-balance.js');
const assert = require('node:assert/strict');
const modes = ['natural','area','summons','control'];
const choices = { area:[0,1,2,10,17,25],summons:[4,12,20,28,3,11],control:[8,9,16,18,24,26] };
const maps = ['forest','fire','sky'];
const heroes = Object.keys(game.HEROES);
const advance=game.advance;
function play(hero,difficulty,seed,mode,map) {
  let n=seed;
  const meta=game.profile();
  if (['max','final'].includes(process.argv[2])) {
    for(const k in meta.upgrades) meta.upgrades[k]=k==='reroll'?5:10;
    meta.active=10;
    meta.heroActive[hero]=10;
  }
  const run=game.createRun(meta,difficulty,()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296),hero,map);
  for(const i of choices[mode]||[]) run.auto[game.AUTO[i].id]={level:1,cd:0};
  let first=0;
  game.advance=(...args)=>{
    advance(...args);
    if(!first && run.phase==='level') first=Math.round(run.elapsed);
    assert.ok(Number.isFinite(run.player.hp+run.player.x+run.player.y+run.xp));
    assert.ok(Object.keys(run.auto).length<=6);
  };
  const v=runBalancePlaytest(run);
  assert.notEqual(v.outcome,'time-limit');
  console.log([hero,difficulty+1,seed,map,mode,first,v.level,v.seconds,v.revives,v.outcome].join(' '));
}
for(const hero of heroes) {
  if(process.argv[2]==='final') {
    if(['berserker','knight','mage'].includes(hero)) play(hero,4,882,'natural','forest');
    continue;
  }
  if(['archer','archer-matrix'].includes(process.argv[2]) && hero!=='archer') continue;
  if(process.argv[2]==='max') {
    if(hero==='knight') for(let i=0;i<5;i++) play(hero,i,139,'natural','forest');
  } else if(['baseline','archer'].includes(process.argv[2])) {
    for(const seed of [139,882,2026]) play(hero,0,seed,modes[0],'forest');
  } else {
    for(let i=0;i<5;i++) play(hero,i,139,modes[(i+heroes.indexOf(hero))%4],maps[(i+heroes.indexOf(hero))%3]);
  }
}
