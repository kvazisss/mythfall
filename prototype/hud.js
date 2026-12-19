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

  function render({ ctx, display, run, game, tutorial, heroes, uiAtlases, circle, text, clock, hudIcon, touchJoy, isTouch }) {
    const { width, height } = display;
    const p = run.player;
    const small = width < 560;
    const left = small ? 10 : 17;
    const top = small ? 10 : 17;

    // 0. Top-left Pause Button (always visible on mobile/touch)
    let pauseBtn = null;
    if (small || isTouch) {
      const ps = 42;
      plaque(ctx, left, top, ps, ps, 12);
      ctx.fillStyle = "#ffe6a6";
      ctx.fillRect(left + 14, top + 12, 4.5, 18);
      ctx.fillRect(left + 23.5, top + 12, 4.5, 18);
      pauseBtn = { x: left + ps / 2, y: top + ps / 2, r: ps / 2 + 6 };
    }

    // 1. Top-center Wave, Timer, Weather & Run Progress Bar
    const radarR = small ? 34 : 70;
    const progX = small ? (left + 50) : ((width - Math.min(420, width * 0.48)) / 2);
    const progW = small ? Math.max(156, width - (left + 50) - (radarR * 2 + left + 8)) : Math.min(420, width * 0.48);
    const progH = small ? 52 : 64;
    plaque(ctx, progX, top, progW, progH, small ? 14 : 18);
    const wTag = run.weather && run.weather.id !== "clear" ? " · " + run.weather.icon : "";
    const clockStr = clock(run.elapsed);
    const clockW = measure(ctx, clockStr, small ? 13 : 18);
    fitText(ctx, "Волна " + run.wave + "/5 · " + run.waveName + wTag, progX + 12, top + (small ? 20 : 27), progW - 30 - clockW, "#f6d892", small ? 11.5 : 15, "left");
    fitText(ctx, clockStr, progX + progW - 12, top + (small ? 20 : 27), clockW + 6, "#fff6e0", small ? 13 : 18, "right");
    const barX = progX + 12, barY = top + (small ? 31 : 39), barW = progW - 24, barH = small ? 9 : 12;
    const progVal = game.runProgress ? game.runProgress(run) : Math.min(1, run.elapsed / run.stage.time);
    gauge(ctx, barX, barY, barW, barH, progVal, run.finalSpawned ? "#ff6854" : "#ffd666", run.finalSpawned ? "#b02028" : "#d98224");
    for (let i = 0; i < run.stage.minis; i++) {
      const mx = barX + barW * ((i + 1) / (run.stage.minis + 1));
      const cleared = i < run.miniCount;
      circle(mx, barY + barH / 2, small ? 3.5 : 4.6, cleared ? "#7be66e" : "#ffe078", "#140d09", 1.5);
    }
    circle(barX + barW - 2, barY + barH / 2, small ? 4.2 : 5.5, "#ff4d4d", "#140d09", 1.6);

    // 2. Boss & Mini-Boss HP Bar
    const boss = run.foes.find(enemy => enemy.kind === "final") || run.foes.find(enemy => enemy.kind === "mini");
    const topClearY = top + Math.max(progH, small ? radarR * 2 : progH);
    if (boss) {
      const isFinal = boss.kind === "final";
      const length = small ? Math.min(width - 24, 320) : Math.min(isFinal ? 360 : 300, width * 0.54);
      const y = topClearY + 10;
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
      const bodySize = small ? 11.5 : 13.5;
      const goalSize = small ? 10.5 : 12;
      const padX = small ? 16 : 28;
      const maxBoxW = Math.min(660, width - 24);
      const innerMaxW = maxBoxW - padX * 2;
      const bodyLines = wrapLines(ctx, line1, innerMaxW, bodySize);
      const goalLines = wrapLines(ctx, line2, innerMaxW, goalSize);
      const widest = Math.max(
        measure(ctx, titleTxt, titleSize),
        ...bodyLines.map(l => measure(ctx, l, bodySize)),
        ...goalLines.map(l => measure(ctx, l, goalSize)),
      );
      const tw = Math.min(maxBoxW, Math.max(small ? 240 : 380, Math.ceil(widest + padX * 2)));
      const lineH1 = small ? 16 : 19;
      const lineH2 = small ? 14 : 17;
      const th = (small ? 30 : 36) + bodyLines.length * lineH1 + goalLines.length * lineH2 + (small ? 12 : 16);
      const tx = (width - tw) / 2, ty = topClearY + 12;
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
        const padX = 20;
        const maxBW = Math.min(560, width - 24);
        const subLines = run.banner.sub ? wrapLines(ctx, run.banner.sub, maxBW - padX * 2, 11.5) : [];
        const widest = Math.max(
          measure(ctx, run.banner.text, 14),
          ...subLines.map(l => measure(ctx, l, 11.5)),
        );
        const bw = Math.min(maxBW, Math.max(220, Math.ceil(widest + padX * 2)));
        const bh = 28 + (subLines.length ? subLines.length * 15 + 8 : 4);
        const bx = (width - bw) / 2, by = topClearY + (boss ? 60 : 12);
        plaque(ctx, bx, by, bw, bh, 12);
        fitText(ctx, run.banner.text, width / 2, by + 20, bw - padX * 2, run.banner.color || "#ffe28a", 14, "center");
        subLines.forEach((l, i) => {
          fitText(ctx, l, width / 2, by + 36 + i * 15, bw - padX * 2, "#e6d2b8", 11.5, "center");
        });
        ctx.restore();
      }
    }

    // 4. Top-right Radar
    const radius = radarR;
    const cx = width - radius - left, cy = radius + top;
    plaque(ctx, cx - radius, cy - radius, radius * 2, radius * 2);
    circle(cx, cy, radius - 5, null, "#c4b8aa63");
    circle(cx, cy, radius * 0.48, null, "#e2cb9938");
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      circle(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, small ? 2.2 : 2.8, "#ffe6a0", "#574154");
    }
    for (let i = 0; i < run.foes.length; i++) {
      const marker = run.foes[i];
      const dx = marker.x - p.x;
      const dy = marker.y - p.y;
      const dist = Math.hypot(dx, dy);
      const tracked = marker.kind !== "mob";
      if (dist > 520 && !tracked) continue;
      const scale = (radius - 6) / Math.max(dist, 520);
      circle(cx + dx * scale, cy + dy * scale, tracked ? 3.5 : 2.0, RADAR_COLORS[marker.kind]);
    }
    for (let i = 0; i < run.chests.length; i++) {
      const chest = run.chests[i];
      const dx = chest.x - p.x;
      const dy = chest.y - p.y;
      const dist = Math.hypot(dx, dy);
      const scale = (radius - 6) / Math.max(dist, 520);
      circle(cx + dx * scale, cy + dy * scale, 3.5, RADAR_COLORS.chest);
    }
    circle(cx, cy, 3.6, "#fff");

    // 5. Bottom-center Wide XP Bar + Simple Red HP Bar directly above it
    const xpW = small ? (width - 24) : Math.min(540, width * 0.48);
    const xpH = small ? 24 : 28;
    const xpX = (width - xpW) / 2;
    const xpY = height - xpH - (small ? 12 : 14);
    const hpBarH = small ? 11 : 14;
    const hpBarY = xpY - hpBarH - 5;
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
    const lvW = Math.max(small ? 46 : 58, Math.ceil(measure(ctx, lvLabel, lvFont)) + 20);
    fitText(ctx, lvLabel, xpX + 12, xpY + (small ? 16 : 19), lvW - 12, "#fce2aa", lvFont, "left");
    gauge(ctx, xpX + lvW, xpY + (small ? 8 : 9), Math.max(24, xpW - lvW - 12), small ? 8 : 10, run.xp / run.goal, "#87edff", "#5c78eb");

    // 6. Bottom-left Kills & Gold Counter (elevated above HP/XP bar on mobile portrait!)
    const killsStr = String(run.kills);
    const coins = String(Math.floor(run.gold));
    const killsW = Math.ceil(measure(ctx, killsStr, small ? 14 : 15));
    const coinsW = Math.ceil(measure(ctx, coins, small ? 14 : 15));
    const iconSz = small ? 24 : 32;
    const counterH = small ? 34 : 40;
    const counterY = small ? (hpBarY - counterH - 12) : (height - 54);
    const goldX = left + (small ? 36 : 46) + killsW + (small ? 8 : 12);
    const counterW = (goldX - left) + (small ? 30 : 38) + coinsW + 12;
    plaque(ctx, left, counterY, counterW, counterH);
    hudIcon("kills", left + 6, counterY + Math.round((counterH - iconSz) / 2), iconSz);
    fitText(ctx, killsStr, left + (small ? 33 : 41), counterY + Math.round(counterH * 0.64), killsW + 6, "#fff4df", small ? 14 : 15, "left");
    hudIcon("gold", goldX, counterY + Math.round((counterH - iconSz) / 2), iconSz);
    fitText(ctx, coins, goldX + (small ? 27 : 35), counterY + Math.round(counterH * 0.64), coinsW + 6, "#ffdc81", small ? 14 : 15, "left");

    // 7. Bottom-right Active Ability Button (thumb-friendly above HP/XP bar on mobile!)
    const hero = heroes[run.hero];
    const btnR = 36;
    const ax = width - left - btnR;
    const ay = small ? (hpBarY - btnR - 14) : (height - 53);
    plaque(ctx, ax - btnR, ay - btnR, btnR * 2, btnR * 2);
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

    // 8. Floating Virtual Touch Joystick (shown while thumb is dragging)
    if (touchJoy?.active) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(touchJoy.ox, touchJoy.oy, touchJoy.maxR, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(22, 16, 14, 0.34)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(242, 195, 92, 0.52)";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(touchJoy.kx, touchJoy.ky, 22, 0, Math.PI * 2);
      const knobGrad = ctx.createRadialGradient(touchJoy.kx - 5, touchJoy.ky - 5, 3, touchJoy.kx, touchJoy.ky, 22);
      knobGrad.addColorStop(0, "rgba(255, 232, 164, 0.88)");
      knobGrad.addColorStop(1, "rgba(196, 136, 42, 0.78)");
      ctx.fillStyle = knobGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#180f0a";
      ctx.stroke();
      ctx.restore();
    }

    return {
      activeBtn: { x: ax, y: ay, r: btnR + 6 },
      pauseBtn,
    };
  }

  globalThis.MythfallHud = { drawHeroDamageBar, render, plaque, gauge };
})();
