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

