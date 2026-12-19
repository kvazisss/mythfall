(function () {
  const game = globalThis.Mythfall;
  const dt = 1 / 60;
  // Allow the boss fight on all five difficulties.
  const options = [{ x: 0, y: 0 }, ...Array.from({ length: 16 }, (_, index) => {
    const angle = index * Math.PI / 8;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  })];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const gaps = { knight: 77, archer: 235, mage: 175, druid: 184, berserker: 76, assassin: 80, necromancer: 195 };
  const priority = { damage: 76, speed: 67, maxHp: 62, haste: 67, armor: 53, execute: 57, magnet: 43 };
  const viewOf = (p) => {
    const canvas = document.getElementById("field");
    const scale = Math.max(.62, Math.min(1.18, canvas.clientHeight / 820 * 1.12));
    const width = canvas.clientWidth / scale;
    const height = canvas.clientHeight / scale;
    return {
      width, height,
      x: Math.max(0, Math.min(game.WORLD.width - width, p.x - width / 2)),
      y: Math.max(0, Math.min(game.WORLD.height - height, p.y - height / 2)),
    };
  };
  function chooseUpgrade(run) {
    const score = (card) => {
      if (card.type === "weapon") return 82 - run.weapon;
      if (card.type === "auto") return run.auto[card.id] ? 65 - run.auto[card.id].level : 87;
      return (priority[card.id] ?? 51) + (card.color === "#e77e83" ? 9 : 0);
    };
    const best = run.cards.reduce((index, card, i) => score(card) > score(run.cards[index]) ? i : index, 0);
    game.takeCard(run, best);
  }
  function decision(run, last) {
    const p = run.player;
    const threats = run.foes.map(foe => [foe, distance(foe, p)]).sort((a, b) => a[1] - b[1]).slice(0, 12);
    const nearby = threats.filter(([, d]) => d < 380);
    const boss = threats.find(([foe]) => ["mini", "final"].includes(foe.kind));
    const chest = run.chests.reduce((best, item) => !best || distance(p, item) < distance(p, best) ? item : best, null);
    const loot = run.pickups
      .filter(item => item.kind === "xp" || item.kind === "heart" && p.hp < p.maxHp * .86)
      .map(item => [item, distance(p, item)])
      .filter(([, d]) => d < 350)
      .sort((a, b) => a[1] - b[1]).slice(0, 8);
    const goal = chest ?? boss?.[0] ?? threats[0]?.[0];
    if (run.activeCd <= 0) {
      const closest = threats[0]?.[1] ?? Infinity;
      const press = run.hero === "knight" ? closest < 75 && (nearby.length >= 2 || p.hp < p.maxHp * .55) :
        boss && distance(boss[0], p) < 335 || nearby.length >= (run.hero === "druid" ? 3 : 4) && closest < 305;
      if (press) game.activate(run);
    }

    let best = options[0], bestScore = -Infinity;
    for (const dir of options) {
      const mid = { x: p.x + dir.x * 32, y: p.y + dir.y * 32 };
      const end = { x: p.x + dir.x * 68, y: p.y + dir.y * 68 };
      if (!game.canStand(mid.x, mid.y, p.radius + 3, run.location.tiles) || !game.canStand(end.x, end.y, p.radius + 3, run.location.tiles)) continue;
      let score = (dir.x * last.x + dir.y * last.y) * 4;
      if (goal) {
        const preferred = chest ? 0 : gaps[run.hero];
        score -= Math.abs(distance(end, goal) - preferred) * (chest ? 1.55 : .47);
      }
      for (const [foe, d] of nearby) {
        const gap = Math.min(distance(mid, foe), distance(end, foe)) - foe.radius - p.radius;
        const safe = (run.activeLeft ? 16 : 43) + foe.speed * .28 + (foe.kind === "final" ? 28 : 0);
        if (gap < safe) score -= (safe - gap) * (d < 85 ? 2.4 : 1.5);
      }
      for (const zone of run.warnings) {
        if (zone.ttl > .8 || run.activeLeft > zone.ttl) continue;
        const gap = distance(end, zone) - zone.radius - p.radius;
        if (gap < 16) score -= (16 - gap) * 5 + 65;
      }
      for (const shot of run.shots) {
        const future = { x: shot.x + shot.vx * .26, y: shot.y + shot.vy * .26 };
        const d = distance(future, mid);
        if (d < 35) score -= (35 - d) * 2.5;
      }
      for (const [item, d] of loot) {
        const gain = d - distance(end, item);
        if (gain > 0) score += gain * (item.kind === "heart" ? .75 : .13);
      }
      if (goal && !dir.x && !dir.y) score -= 2;
      if (score > bestScore) { bestScore = score; best = dir; }
    }
    return best;
  }

  globalThis.runBalancePlaytest = (run) => {
    const limit = run.stage.time + 90;
    const hero = game.HEROES[run.hero];
    const totals = { activeUses: 0, incoming: 0, revives: 0, summonSeconds: 0, meleeSeconds: 0 };
    let controls = options[0], view = viewOf(run.player);
    let ticks = 0, outcome;
    while (run.phase !== "result" && run.elapsed < limit) {
      if (run.phase === "level") { chooseUpgrade(run); continue; }
      if (run.phase === "chest") { game.closeChest(run); continue; }
      if (run.phase === "death") {
        if (!game.revive(run, !run.freeRevives)) throw new Error("Missing revival");
        totals.revives++;
        continue;
      }
      if (run.phase !== "playing") throw new Error("Unexpected phase " + run.phase);
      if (ticks++ % 8 === 0) {
        const cd = run.activeCd;
        controls = decision(run, controls);
        view = viewOf(run.player);
        if (cd <= 0 && run.activeCd > 0) totals.activeUses++;
      }
      const hp = run.player.hp;
      game.advance(run, dt, controls, view);
      if (run.summon) totals.summonSeconds += dt;
      if (run.foes.some(foe => distance(foe, run.player) < 120)) totals.meleeSeconds += dt;
      totals.incoming += Math.max(0, hp - run.player.hp);
    }
    if (run.elapsed >= limit && run.phase !== "result") {
      outcome = "time-limit";
      game.finish(run, false);
    } else outcome = run.won ? "win" : "defeat";
    return {
      hero: run.hero, outcome, seconds: +run.elapsed.toFixed(1), kills: run.kills,
      level: run.level, reachedBoss: run.finalSpawned,
      bossHp: Math.round(run.foes.find(foe => foe.kind === "final")?.hp ?? 0),
      weaponDamage: run.totals[hero.weapon] ?? 0, activeDamage: run.totals[hero.active] ?? 0,
      ...totals, summonSeconds: +totals.summonSeconds.toFixed(1), meleeSeconds: +totals.meleeSeconds.toFixed(1),
    };
  };
})();
