const assert = require("node:assert/strict");
const test = require("node:test");
const game = require("../prototype/simulation.js");

const view = { x: 900, y: 680, width: 1110, height: 720 };
const idle = { x: 0, y: 0 };
const nextFrame = run => game.advance(run, 1 / 60, idle, view);
const seed = () => {
  let state = 139;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
};

test("арена связана; для Энта есть проходы между полянами", () => {
  const start = 21 * game.COLS + 30;
  const flow = game.flowFrom(start, 0);
  assert(game.tiles.every((open, cell) => !open || flow[cell] >= 0));
  const large = game.flowFrom(start, 46);
  for (const [x, y] of [[10, 9], [48, 10], [11, 33], [48, 32]]) {
    assert(large[y * game.COLS + x] > 0);
  }
  assert(!game.canStand(2, 2, 13));
});

test("автоатака даёт XP, карточки и реролл замораживают бой", () => {
  const run = game.createRun(game.profile(), 0, seed());
  run.nextSpawn = Infinity;
  game.spawnEnemy(run, "golem", { x: run.player.x + 60, y: run.player.y });
  run.foes[0].hp = 10;
  run.xp = run.goal - 5;
  nextFrame(run);
  for (let frame = 0; frame < 60 && run.phase === "playing"; frame++) nextFrame(run);
  assert.equal(run.kills, 1);
  assert.equal(run.phase, "level");
  assert.equal(run.cards.length, 3);
  assert.equal(new Set(run.cards.map(card => card.id)).size, 3);
  const elapsed = run.elapsed;
  nextFrame(run);
  assert.equal(run.elapsed, elapsed);
  assert(game.reroll(run));
  assert.equal(run.rerolls, 0);
  assert(!game.reroll(run));
  assert(game.takeCard(run, 1));
  assert.equal(run.phase, "playing");
});

test("пулы исключают максимум и новые автоатаки при заполненных слотах", () => {
  const run = game.createRun(game.profile(), 0, seed());
  run.weapon = 10;
  for (const spell of game.AUTO.slice(0, 6)) run.auto[spell.id] = { level: 10, cd: 0 };
  for (let attempt = 0; attempt < 30; attempt++) {
    assert(game.rewardOptions(run, "level", 3).every(option => option.type === "passive"));
  }
});

test("Бастион и воскрешения соблюдают остановку симуляции и лимиты", () => {
  const run = game.createRun(game.profile(), 0, seed());
  run.nextSpawn = Infinity;
  const spot = { x: run.player.x + 10, y: run.player.y };
  game.spawnEnemy(run, "ent", spot);
  run.player.hp = 1;
  assert(game.activate(run));
  assert(!game.activate(run));
  nextFrame(run);
  assert.equal(run.player.hp, 1);
  run.activeLeft = 0;
  nextFrame(run);
  assert.equal(run.phase, "death");
  assert(game.revive(run));
  assert.equal(run.player.hp, run.player.maxHp);
  assert.equal(run.player.shield, 3);
  for (let i = 0; i < 2; i++) {
    run.phase = "death";
    assert(game.revive(run, true));
  }
  run.phase = "death";
  assert(!game.revive(run, true));
  assert(!game.revive(run));
});

test("лук пробивает вторую цель, посох поражает соседнюю цель, энт держится заданное время", () => {
  function runAs(hero) {
    const run = game.createRun(game.profile(), 0, () => .5, hero);
    run.nextSpawn = Infinity;
    return run;
  }
  function target(run, dx, dy) {
    game.spawnEnemy(run, "golem", { x: run.player.x + dx, y: run.player.y + dy });
    const foe = run.foes.at(-1);
    foe.speed = 0;
    return foe;
  }
  const archer = runAs("archer");
  const line = [target(archer, 100, 0), target(archer, 145, 0), target(archer, 198, 0)];
  for (let i = 0; i < 50; i++) nextFrame(archer);
  assert.deepEqual(line.map(foe => foe.hp < foe.maxHp), [true, true, false]);

  const mage = runAs("mage");
  const cluster = [target(mage, 100, 0), target(mage, 100, 59)];
  for (let i = 0; i < 50; i++) nextFrame(mage);
  assert(cluster.every(foe => foe.hp < foe.maxHp));

  const druid = runAs("druid");
  assert(game.activate(druid));
  assert.equal(druid.activeCd, game.HEROES.druid.cd);
  while (!druid.summon && druid.elapsed < 2) nextFrame(druid);
  assert.ok(druid.summon);
  assert.equal(Math.round((druid.summon.expires - druid.elapsed) * 100) / 100, game.HEROES.druid.summonDuration);
  const expires = druid.summon.expires;
  while (druid.elapsed < expires) nextFrame(druid);
  assert.equal(druid.summon, null);
});

test("забег проходит через два мини-босса, финальный сундук, итог и сохранение", () => {
  const meta = game.profile();
  const run = game.createRun(meta, 0, seed());
  run.nextSpawn = Infinity;
  function collectBoss(type) {
    const foe = run.foes.find(enemy => enemy.type === type);
    assert(foe);
    const pos = { x: run.player.x + 42, y: run.player.y };
    Object.assign(foe, pos, { hp: 1 });
    run.attackCd = 0;
    nextFrame(run);
    assert(!run.foes.includes(foe));
    assert(run.chests.some(chest => chest.kind === foe.kind));
    Object.assign(run.player, pos);
    nextFrame(run);
    assert.equal(run.phase, "chest");
    assert(game.closeChest(run));
    while (run.phase === "level") assert(game.takeCard(run, 0));
  }

  run.elapsed = 100;
  nextFrame(run);
  collectBoss("king");
  assert.equal(run.phase, "playing");
  run.elapsed = 200;
  nextFrame(run);
  collectBoss("alpha");
  run.elapsed = 300;
  game.spawnEnemy(run, "witch", { x: run.player.x + 170, y: run.player.y });
  run.nextSpawn = 0;
  nextFrame(run);
  assert(run.finalSpawned);
  assert(run.foes.some(enemy => enemy.type === "witch"));
  for (let i = 0; i < 30; i++) nextFrame(run);
  assert.equal(run.foes.length, 2);
  collectBoss("ent");
  assert.equal(run.phase, "result");
  assert(run.won);
  const expected = run.endGold * 2;
  assert.equal(game.claim(run, meta, true), expected);
  assert.equal(game.claim(run, meta, true), 0);
  assert.equal(meta.gold, expected);
  assert.equal(meta.wins, 1);
  assert.equal(meta.difficulty, 1);
  assert.deepEqual(game.restore(JSON.parse(JSON.stringify(meta))), meta);
});


test("Берсерк чередует топоры при попаданиях, оба кинжала дают один расчёт урона", () => {
  for (const role of ["berserker", "assassin"]) {
    const run = game.createRun(game.profile(), 0, () => .5, role);
    run.nextSpawn = Infinity;
    const p = run.player;
    nextFrame(run);
    assert.equal(p.nextAxeHand, undefined);
    game.spawnEnemy(run, "golem", { x: p.x + 70, y: p.y });
    const target = run.foes[0];
    target.hp = 10000;
    target.speed = 0;
    for (const hand of ["left", "right", "left", "right"]) {
      const hp = target.hp;
      run.attackCd = 0;
      nextFrame(run);
      const flash = run.flashes.findLast(e => e.weaponHero === role);
      assert.equal(p.heroCue.hand, role === "berserker" ? hand : undefined);
      assert.equal(flash.hand, p.heroCue.hand);
      const hero = game.HEROES[role];
      assert.equal(hp - target.hp, Math.round(hero.power * hero.damage));
    }
  }
});

test("Ярость ускоряет атаки без защиты, Бастион защищает", () => {
  for (const id of ["berserker","knight"]) {
    const run=game.createRun(game.profile(),0,()=>.5,id);
    run.nextSpawn=Infinity;
    const p=run.player;
    game.spawnEnemy(run,"golem",{x:p.x+8,y:p.y});
    run.attackCd=10;
    assert.ok(game.activate(run));
    nextFrame(run);
    assert.equal(p.hp < p.maxHp,id==="berserker");
    assert.ok(Math.abs(10-run.attackCd-(id==="berserker"?2:1)/60)<1e-8);
  }
});

test("Награда, достижения и рекорды переживают перезагрузку и выдаются один раз", () => {
  const meta=game.restore({version:1,wins:1,runs:2,gold:123,heroActive:{archer:4},premiumHeroes:{assassin:true}});
  assert.equal(meta.achievements.winner,true);
  const run=game.createRun(meta);
  run.gold=250; run.kills=1001; run.totals.example=344;
  game.finish(run,true);
  assert.equal(game.bank(run,meta),true);
  assert.equal(game.bank(run,meta),false);
  const saved=game.restore(JSON.parse(JSON.stringify(meta)));
  assert.deepEqual(saved,meta);
  assert.equal(saved.gold,373);
  assert.equal(saved.records.damage,344);
  assert.equal(saved.heroActive.archer,4);
  assert.equal(saved.premiumHeroes.assassin,true);
  assert.equal(game.milestones.length,60);
  for (const b of ["Охотник","Гроза орды","Без второго шанса","Щит и меч","Неприкасаемый"]) assert.ok(run.badges.includes(b));
  assert.equal(game.claim(run,meta,true),500);
  assert.equal(game.claim(run,meta,true),0);
  assert.equal(meta.gold,623);
  assert.equal(meta.runs,3);
  assert.equal(meta.wins,2);
  const loss=game.createRun(meta);
  loss.gold=12;
  game.finish(loss,false);
  assert.equal(game.bank(loss,meta),true);
  assert.equal(game.claim(loss,meta),12);
  assert.equal(meta.gold,635);
  assert.deepEqual(loss.badges,[]);
  assert.equal(meta.records.gold,250);
  assert.equal(meta.runs,4);
  assert.equal(game.restore({version:1,records:{level:-7},achievements:{master:"yes"}}).records.level,0);
  assert.equal(game.restore({version:1,achievements:{master:"yes"}}).achievements.master,undefined);
});

test("У каждого попадания своя цифра, в том числе у критов",()=>{
  for (const rng of [()=>.001,()=>.7]) {
    const run=game.createRun(game.profile(),0,rng);
    run.nextSpawn=Infinity;
    for(let i=0;i<9;i++) game.spawnEnemy(run,"golem",{x:run.player.x+65,y:run.player.y+i});
    nextFrame(run);
    const hits=run.flashes.filter(f=>f.impactY!==undefined);
    assert.equal(hits.length,9);
    assert.equal(hits.length,run.hits);
    assert.equal(run.crits,rng()<.05?9:0);
    assert.ok(hits.every(f=>Number(f.text)>0));
    assert.equal(new Set(hits.map(f=>f.lane)).size,7);
  }
});

test("Все пять сложностей вызывают нужное количество мини-боссов и финал",()=>{
  for (const [i,stage] of game.STAGES.entries()) {
    const run=game.createRun(game.profile(),i,seed());
    run.nextSpawn=Infinity;
    for(let n=1;n<=stage.minis;n++) {
      run.elapsed=stage.time*n/(stage.minis+1);
      nextFrame(run);
      assert.equal(run.miniCount,n);
    }
    run.elapsed=stage.time;
    nextFrame(run);
    assert.equal(run.foes.filter(f=>f.kind==="final").length,1);
    assert.equal(run.foes.filter(f=>f.kind==="mini").length,stage.minis);
  }
});
