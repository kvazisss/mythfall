(() => {
  "use strict";

  const RADAR_COLORS = {
    mob: "#65bc75",
    elite: "#b88be3",
    mini: "#efa561",
    final: "#e86f72",
    chest: "#e9c268",
  };

  const TUTORIAL_STEPS = [
    [
      "ШАГ 1/5 · УПРАВЛЕНИЕ",
      "Двигайся клавишами [WASD] или стрелками — осмотрись на поляне.",
      "#ffe28a",
    ],
    [
      "ШАГ 2/5 · АВТОАТАКА ОРУЖИЕМ",
      "Прицеливаться не нужно — герой сам бьёт ближайших врагов. Разберись со слизнями!",
      "#ffe28a",
    ],
    [
      "ШАГ 3/5 · ОПЫТ И БЛАГОСЛОВЕНИЕ",
      "Собери зелёные кристаллы вокруг поляны — откроется выбор силы Пантеона.",
      "#76f0ff",
    ],
    [
      "ШАГ 4/5 · СИЛЫ ПАНТЕОНА В БОЮ",
      "Над героем появляется фантом бога, а его сила бьёт сама. Одолей две группы врагов!",
      "#c8ff9e",
    ],
    [
      "ШАГ 5/5 · АКТИВНАЯ СПОСОБНОСТЬ",
      "Нажми [Пробел] — «Бастион» даёт 3 сек. неуязвимости. После этого откроется полная арена!",
      "#ffba66",
    ],
  ];

  function plaque(ctx, x, y, w, h, r = h / 2) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, h, r);
    ctx.fillStyle = "#140d09";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, "#503624f2");
    shade.addColorStop(1, "#2a1b11f5");
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = "#140d09";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, h - 4, Math.max(2, r - 2));
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#f2c35c66";
    ctx.stroke();
    ctx.restore();
  }

  function gauge(ctx, x, y, w, h, fraction, light, dark) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = "#1b110b";
    ctx.fill();
    ctx.clip();
    const shade = ctx.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, light);
    shade.addColorStop(1, dark);
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(fraction, 1)), h);
    ctx.fillStyle = "#ffffff36";
    ctx.fillRect(x, y + 1, w, 1.5);
    ctx.restore();
  }

  function drawHeroDamageBar(ctx, run, anchor) {
    const p = run.player;
    if (!(p.hp > 0 && typeof p.hitAt === "number" && run.elapsed - p.hitAt < 1.85)) return;
    const age = run.elapsed - p.hitAt;
    const alpha = Math.min(1, (1.85 - age) / 0.45);
    const hpW = 54, hpH = 6;
    const hpX = anchor.x - hpW / 2, hpY = anchor.y - 46;
    const hpFrac = Math.max(0, Math.min(1, p.hp / p.maxHp));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#140d09";
    ctx.fillRect(hpX - 1.5, hpY - 1.5, hpW + 3, hpH + 3);
    ctx.fillStyle = "#261214";
    ctx.fillRect(hpX, hpY, hpW, hpH);
    const hpGrad = ctx.createLinearGradient(0, hpY, 0, hpY + hpH);
    hpGrad.addColorStop(0, "#ff5c5c");
    hpGrad.addColorStop(1, "#b81d2a");
    ctx.fillStyle = hpGrad;
    ctx.fillRect(hpX, hpY, hpW * hpFrac, hpH);
    if (p.guard > 0) {
      ctx.fillStyle = "#87f2ff";
      ctx.fillRect(hpX, hpY, hpW * Math.min(1, p.guard / Math.max(1, p.maxHp * 0.3)), 2);
    }
    ctx.restore();
  }

  function measure(ctx, value, size) {
    ctx.font = "600 " + size + "px system-ui, sans-serif";
    return ctx.measureText(String(value)).width;
  }

  function fitText(ctx, value, x, y, maxW, color = "#f0f3ea", size = 14, align = "left") {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = "600 " + size + "px system-ui, sans-serif";
    ctx.fillText(String(value), x, y, Math.max(20, maxW));
  }

  function wrapLines(ctx, value, maxW, size) {
    ctx.font = "600 " + size + "px system-ui, sans-serif";
    const words = String(value).split(/\s+/);
    const lines = [];
    let current = "";
    for (const word of words) {
      const test = current ? current + " " + word : word;
      if (ctx.measureText(test).width <= maxW || !current) {
        current = test;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : [""];
  }

  function render({ ctx, display, run, game, tutorial, heroes, uiAtlases, circle, text, clock, hudIcon }) {
    const { width, height } = display;
    const p = run.player;
    const small = width < 550;
    const left = small ? 7 : 17;
    const top = small ? 9 : 17;

    // 1. Top-center Wave, Timer, Weather & Run Progress Bar
    const progW = small ? Math.min(260, width * 0.58) : Math.min(420, width * 0.48);
    const progX = (width - progW) / 2;
    const progH = small ? 52 : 64;
    plaque(ctx, progX, top, progW, progH, 18);
    const wTag = run.weather && run.weather.id !== "clear" ? " · " + run.weather.icon : "";
    const clockStr = clock(run.elapsed);
    const clockW = measure(ctx, clockStr, small ? 14 : 18);
    fitText(ctx, "Волна " + run.wave + "/5 · " + run.waveName + wTag, progX + 16, top + (small ? 21 : 27), progW - 42 - clockW, "#f6d892", small ? 12 : 15, "left");
    fitText(ctx, clockStr, progX + progW - 16, top + (small ? 21 : 27), clockW + 6, "#fff6e0", small ? 14 : 18, "right");
    const barX = progX + 16, barY = top + (small ? 32 : 39), barW = progW - 32, barH = small ? 10 : 12;
    const progVal = game.runProgress ? game.runProgress(run) : Math.min(1, run.elapsed / run.stage.time);
    gauge(ctx, barX, barY, barW, barH, progVal, run.finalSpawned ? "#ff6854" : "#ffd666", run.finalSpawned ? "#b02028" : "#d98224");
    for (let i = 0; i < run.stage.minis; i++) {
      const mx = barX + barW * ((i + 1) / (run.stage.minis + 1));
      const cleared = i < run.miniCount;
      circle(mx, barY + barH / 2, small ? 4 : 4.6, cleared ? "#7be66e" : "#ffe078", "#140d09", 1.5);
    }
    circle(barX + barW - 2, barY + barH / 2, small ? 4.8 : 5.5, "#ff4d4d", "#140d09", 1.6);

    // 2. Boss & Mini-Boss HP Bar
    const boss = run.foes.find(enemy => enemy.kind === "final") || run.foes.find(enemy => enemy.kind === "mini");
    if (boss) {
      const isFinal = boss.kind === "final";
      const length = Math.min(isFinal ? 360 : 300, width * 0.54);
      const y = top + progH + 10;
      plaque(ctx, (width - length) / 2, y, length, 42, 14);
      const tag = isFinal ? "★ БОСС · " : "МИНИ-БОСС · ";
      const hpStr = Math.ceil(boss.hp) + " / " + Math.ceil(boss.maxHp);
      const hpW = measure(ctx, hpStr, 11);
      fitText(ctx, tag + boss.name, (width - length) / 2 + 14, y + 17, length - 38 - hpW, isFinal ? "#ffd6cf" : "#ffe4ad", 12, "left");
      fitText(ctx, hpStr, (width + length) / 2 - 14, y + 17, hpW + 6, "#fff3de", 11, "right");
      gauge(ctx, (width - length) / 2 + 12, y + 25, length - 24, 9, boss.hp / boss.maxHp,
        isFinal ? "#ff5c66" : "#ffae42", isFinal ? "#9c1934" : "#b85a14");
    }

    // 3. Interactive Tutorial Guide or Mid-Run Event Banner (auto-fitted & wrapped, never overflows)
    if (tutorial) {
      const [titleTxt, line1, accent] = TUTORIAL_STEPS[tutorial.step] ?? TUTORIAL_STEPS[0];
      const line2 = tutorial.goalLabel || "[Tab] пропустить обучение";
      const titleSize = small ? 12 : 14;
      const bodySize = small ? 11 : 13.5;
      const goalSize = small ? 10 : 12;
      const padX = small ? 18 : 28;
      const maxBoxW = Math.min(660, width - 32);
      const innerMaxW = maxBoxW - padX * 2;
      const bodyLines = wrapLines(ctx, line1, innerMaxW, bodySize);
      const goalLines = wrapLines(ctx, line2, innerMaxW, goalSize);
      const widest = Math.max(
        measure(ctx, titleTxt, titleSize),
        ...bodyLines.map(l => measure(ctx, l, bodySize)),
        ...goalLines.map(l => measure(ctx, l, goalSize)),
      );
      const tw = Math.min(maxBoxW, Math.max(small ? 260 : 380, Math.ceil(widest + padX * 2)));
      const lineH1 = small ? 16 : 19;
      const lineH2 = small ? 14 : 17;
      const th = (small ? 30 : 36) + bodyLines.length * lineH1 + goalLines.length * lineH2 + (small ? 12 : 16);
      const tx = (width - tw) / 2, ty = top + progH + 14;
      plaque(ctx, tx, ty, tw, th, 16);
      let cy = ty + (small ? 20 : 24);
      fitText(ctx, titleTxt, width / 2, cy, tw - padX * 2, accent, titleSize, "center");
      cy += small ? 19 : 23;
      for (const l of bodyLines) {
        fitText(ctx, l, width / 2, cy, tw - padX * 2, "#fff4de", bodySize, "center");
        cy += lineH1;
      }
      cy += 3;
      for (const l of goalLines) {
        fitText(ctx, l, width / 2, cy, tw - padX * 2, "#d9c4a3", goalSize, "center");
        cy += lineH2;
      }
    } else if (run.banner && run.elapsed < run.banner.until) {
      const age = run.elapsed - run.banner.started;
      const rem = run.banner.until - run.elapsed;
      const bAlpha = Math.min(1, age * 4) * Math.min(1, rem * 2.5);
      if (bAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = bAlpha;
        const padX = 24;
        const maxBW = Math.min(560, width - 32);
        const subLines = run.banner.sub ? wrapLines(ctx, run.banner.sub, maxBW - padX * 2, 11.5) : [];
        const widest = Math.max(
          measure(ctx, run.banner.text, 14),
          ...subLines.map(l => measure(ctx, l, 11.5)),
        );
        const bw = Math.min(maxBW, Math.max(240, Math.ceil(widest + padX * 2)));
        const bh = 28 + (subLines.length ? subLines.length * 15 + 8 : 4);
        const bx = (width - bw) / 2, by = top + progH + (boss ? 60 : 14);
        plaque(ctx, bx, by, bw, bh, 12);
        fitText(ctx, run.banner.text, width / 2, by + 20, bw - padX * 2, run.banner.color || "#ffe28a", 14, "center");
        subLines.forEach((l, i) => {
          fitText(ctx, l, width / 2, by + 36 + i * 15, bw - padX * 2, "#e6d2b8", 11.5, "center");
        });
        ctx.restore();
      }
    }

    // 4. Top-right Radar
    const radius = small ? 45 : 70;
    const cx = width - radius - left, cy = radius + top;
    plaque(ctx, cx - radius, cy - radius, radius * 2, radius * 2);
    circle(cx, cy, radius - 5, null, "#c4b8aa63");
    circle(cx, cy, radius * 0.48, null, "#e2cb9938");
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      circle(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 2.8, "#ffe6a0", "#574154");
    }
    for (const marker of [...run.foes, ...run.chests.map(chest => ({ ...chest, kind: "chest" }))]) {
      const dx = marker.x - p.x;
      const dy = marker.y - p.y;
      const dist = Math.hypot(dx, dy);
      const tracked = marker.kind !== "mob";
      if (dist > 520 && !tracked) continue;
      const scale = (radius - 7) / Math.max(dist, 520);
      circle(cx + dx * scale, cy + dy * scale, tracked ? 3.8 : 2.2, RADAR_COLORS[marker.kind]);
    }
    circle(cx, cy, 4, "#fff");

    // 5. Bottom-center Wide XP Bar + Simple Red HP Bar directly above it
    const xpW = small ? Math.min(250, width * 0.54) : Math.min(540, width * 0.48);
    const xpH = small ? 24 : 28;
    const xpX = (width - xpW) / 2;
    const xpY = height - xpH - (small ? 8 : 14);
    const hpBarH = small ? 12 : 14;
    const hpBarY = xpY - hpBarH - 6;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(xpX, hpBarY + 2, xpW, hpBarH, hpBarH / 2);
    ctx.fillStyle = "#140d09";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(xpX, hpBarY, xpW, hpBarH, hpBarH / 2);
    ctx.fillStyle = "#261214";
    ctx.fill();
    ctx.strokeStyle = "#140d09";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    gauge(ctx, xpX + 2, hpBarY + 2, xpW - 4, hpBarH - 4, p.hp / p.maxHp, "#ff5c5c", "#b81d2a");
    if (p.guard > 0) {
      gauge(ctx, xpX + 2, hpBarY + 2, (xpW - 4) * Math.min(1, p.guard / Math.max(1, p.maxHp * 0.3)), 3, 1, "#9ef6ff", "#49c8e8");
    }
    plaque(ctx, xpX, xpY, xpW, xpH, xpH / 2);
    const lvLabel = "Ур. " + run.level;
    const lvFont = small ? 11 : 13;
    const lvW = Math.max(small ? 46 : 58, Math.ceil(measure(ctx, lvLabel, lvFont)) + 22);
    fitText(ctx, lvLabel, xpX + 14, xpY + (small ? 16 : 19), lvW - 14, "#fce2aa", lvFont, "left");
    gauge(ctx, xpX + lvW, xpY + (small ? 8 : 9), Math.max(24, xpW - lvW - 14), small ? 8 : 10, run.xp / run.goal, "#87edff", "#5c78eb");

    // 6. Bottom-left Kills & Gold Counter
    const killsStr = String(run.kills);
    const coins = String(Math.floor(run.gold));
    const killsW = Math.ceil(measure(ctx, killsStr, 15));
    const coinsW = Math.ceil(measure(ctx, coins, 15));
    const goldX = left + 46 + killsW + 12;
    const counterW = (goldX - left) + 38 + coinsW + 14;
    plaque(ctx, left, height - 54, counterW, 40);
    hudIcon("kills", left + 6, height - 50, 32);
    fitText(ctx, killsStr, left + 41, height - 29, killsW + 6, "#fff4df", 15, "left");
    hudIcon("gold", goldX, height - 50, 32);
    fitText(ctx, coins, goldX + 35, height - 29, coinsW + 6, "#ffdc81", 15, "left");

    // 7. Bottom-right Active Ability Button
    const hero = heroes[run.hero];
    const ax = width - left - 36, ay = height - 53;
    plaque(ctx, ax - 36, ay - 36, 72, 72);
    if (hero.activeIcon === "bastion") {
      hudIcon("bastion", ax - 26, ay - 26, 52);
    } else {
      const sheet = uiAtlases.get(hero.activeIcon);
      if (sheet && !sheet.hudImage) {
        sheet.hudImage = new Image();
        sheet.hudImage.src = "../public/assets/" + sheet.folder + "/" + sheet.image;
      }
      if (sheet?.hudImage.naturalWidth) {
        const f = sheet.frames[hero.activeIcon];
        ctx.drawImage(sheet.hudImage, f.x, f.y, f.width, f.height, ax - 26, ay - 26, 52, 52);
      }
    }
    const active = run.activeLeft > 0;
    const seconds = active ? run.activeLeft : run.activeCd;
    circle(ax, ay, 29, seconds > 0 ? "#151528b3" : null, active ? "#82ffdf" : seconds > 0 ? "#756885" : "#ffe195", 2.5);
    if (seconds > 0) text(active ? seconds.toFixed(1) : Math.ceil(seconds), ax, ay + 7, "#fff4db", 20, "center");
    if (!small) {
      const actW = Math.ceil(measure(ctx, hero.active, 13));
      const length = Math.max(76, actW + 30);
      plaque(ctx, ax - 27 - length, ay - 13, length, 26, 10);
      fitText(ctx, hero.active, ax - 37, ay + 5, length - 20, "#f8e6bf", 13, "right");
    }
  }

  globalThis.MythfallHud = { drawHeroDamageBar, render, plaque, gauge };
})();
