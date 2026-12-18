(() => {
  "use strict";
  globalThis.createFireArena = ({ frame, noise }) => {
    const { TILE, COLS, ROWS, WORLD } = Mythfall;

    function terrainMask(mask, grid) {
      const { cols, cell } = mask, stride = cols + 1;
      const shape = new Path2D(), lines = [];
      const links = new Map();
      function connect(a, b) {
        const list = links.get(a) ?? [];
        list.push(b);
        links.set(a, list);
      }
      for (let i = 0; i < grid.length; i++) {
        if (!grid[i]) continue;
        const p = i + Math.floor(i / cols);
        if (!grid[i - cols]) connect(p, p + 1);
        if (!grid[i + 1]) connect(p + 1, p + stride + 1);
        if (!grid[i + cols]) connect(p + stride + 1, p + stride);
        if (!grid[i - 1]) connect(p + stride, p);
      }
      while (links.size) {
        const start = links.keys().next().value, loop = [];
        let p = start;
        do {
          const list = links.get(p), b = list.pop();
          if (!list.length) links.delete(p);
          loop.push({ x: (p % stride) * cell, y: Math.floor(p / stride) * cell });
          p = b;
        } while (p !== start);
        const points = loop.map(({ x, y }, i) => {
          let dx = 0, dy = 0;
          for (let offset = -4; offset <= 4; offset++) {
            const pt = loop[(i + offset + loop.length) % loop.length];
            dx += (pt.x - x) * (5 - Math.abs(offset));
            dy += (pt.y - y) * (5 - Math.abs(offset));
          }
          const weight = Math.max(25, Math.hypot(dx, dy) / (cell * .48));
          return { x: x + dx / weight, y: y + dy / weight };
        });
        lines.push(points);
        shape.moveTo(points[0].x, points[0].y);
        for (let i = 0; i < points.length; i++) {
          const b = points[(i + 1) % points.length];
          shape.lineTo(b.x, b.y);
        }
        shape.closePath();
      }
      return { shape, lines };
    }

    function wrapMaterial(ctx, material, key, size) {
      const tile = material.sheet.frames[key], half = size / 2;
      const swatch = document.createElement("canvas");
      swatch.width = swatch.height = size;
      const paint = swatch.getContext("2d");
      for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
        paint.setTransform(col ? -1 : 1, 0, 0, row ? -1 : 1, col * size, row * size);
        paint.drawImage(material.image, tile.x + 2, tile.y + 2, tile.width - 4, tile.height - 4, 0, 0, half, half);
      }
      return ctx.createPattern(swatch, "repeat");
    }

    function build(location, material) {
      const canvas = document.createElement("canvas");
      canvas.width = WORLD.width;
      canvas.height = WORLD.height;
      const ctx = canvas.getContext("2d");

      const groundPat = wrapMaterial(ctx, material, "ground", 320);
      const pathPat = wrapMaterial(ctx, material, "path", 320);
      const basaltPat = wrapMaterial(ctx, material, "basalt", 224);
      const lavaPat = wrapMaterial(ctx, material, "lava", 384);

      // 1. Leave outer lava abyss transparent on the static layer so live flowing lava renders underneath!
      const { shape: floorShape, lines } = terrainMask(location.surface, location.surface.tiles);

      // 2. Basalt volcanic cliff rim framing the playable caldera
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      // Lava underglow hugging the basalt shoreline
      ctx.strokeStyle = "#ffae3d52";
      ctx.lineWidth = 54;
      ctx.stroke(floorShape);
      ctx.strokeStyle = "#261a24b8";
      ctx.lineWidth = 38;
      ctx.stroke(floorShape);
      ctx.strokeStyle = basaltPat;
      ctx.lineWidth = 30;
      ctx.stroke(floorShape);
      ctx.restore();

      // 3. Playable ochre caldera ground clipped to organic silhouette
      ctx.save();
      ctx.clip(floorShape);
      ctx.fillStyle = groundPat;
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);

      // Subtle low-frequency warm/cool ground shading across clearings
      for (const [i, [col, row, rx]] of location.clearings.entries()) {
        const x = (col + .5) * TILE, y = (row + .5) * TILE, r = rx * TILE * 1.35;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, i < 2 ? "#f6c17830" : "#5a322826");
        grad.addColorStop(1, "#00000000");
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // 4. Figure-eight & looping dusty volcanic pathways with soft organic feathered borders
      const roadPath = new Path2D();
      for (const [i, route] of location.routes.entries()) {
        const last = route.points.length - 1;
        const left = [], right = [];
        for (let j = 0; j <= last; j++) {
          const [x, y] = route.points[j];
          const [ax, ay] = route.points[Math.max(j - 1, 0)];
          const [bx, by] = route.points[Math.min(j + 1, last)];
          const len = Math.hypot(bx - ax, by - ay) || 1;
          const nx = (ay - by) / len, ny = (bx - ax) / len;
          const half = route.tread * (.44 + .05 * Math.sin(j * .35 + i));
          const px = (x + .5) * TILE, py = (y + .5) * TILE;
          left.push([px + nx * half, py + ny * half]);
          right.push([px - nx * half, py - ny * half]);
        }
        roadPath.moveTo(left[0][0], left[0][1]);
        for (let j = 1; j < left.length; j++) roadPath.lineTo(left[j][0], left[j][1]);
        for (let j = right.length - 1; j >= 0; j--) roadPath.lineTo(right[j][0], right[j][1]);
        roadPath.closePath();
      }
      // Soft outer dust rim + seamless circular hubs at major clearing junctions
      const hubPath = new Path2D();
      for (const [col, row, rx] of location.clearings.slice(0, 4)) {
        const jx = (col + .5) * TILE, jy = (row + .5) * TILE, jr = Math.min(rx, 5.2) * TILE * .46;
        hubPath.moveTo(jx + jr, jy);
        hubPath.arc(jx, jy, jr, 0, Math.PI * 2);
      }
      ctx.save();
      ctx.strokeStyle = "#8a533044";
      ctx.lineWidth = 22;
      ctx.lineJoin = "round";
      ctx.stroke(roadPath);
      ctx.stroke(hubPath);
      ctx.strokeStyle = "#d99e5b66";
      ctx.lineWidth = 10;
      ctx.stroke(roadPath);
      ctx.stroke(hubPath);
      ctx.fillStyle = pathPat;
      ctx.fill(roadPath);
      ctx.fill(hubPath);
      ctx.restore();

      // Inner rocky rim shadow along the caldera wall
      ctx.strokeStyle = "#2b19225c";
      ctx.lineWidth = 18;
      ctx.stroke(floorShape);

      // Scatter small ground pebbles, scorched tufts & cracks
      for (let row = 2; row < ROWS - 2; row++) {
        for (let col = 2; col < COLS - 2; col++) {
          if (!location.tiles[row * COLS + col]) continue;
          const n = noise(col, row, 19);
          if (n < .58) continue;
          const x = (col + .25 + noise(col, row, 21) * .5) * TILE;
          const y = (row + .25 + noise(col, row, 22) * .5) * TILE;
          if (n > .84) {
            ctx.fillStyle = "#52414a88";
            ctx.beginPath();
            ctx.ellipse(x, y, 4.5, 2.4, n * 3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "#f2c98a55";
            ctx.beginPath();
            ctx.ellipse(x, y, 2.4, 1.4, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // 5. Central non-playable volcanic rock island base (matching concept map center)
      const cx = 30.5 * TILE, cy = 21.5 * TILE;
      ctx.save();
      const centerGlow = ctx.createRadialGradient(cx, cy, 18, cx, cy, 195);
      centerGlow.addColorStop(0, "#ff992978");
      centerGlow.addColorStop(.55, "#ff5c1a30");
      centerGlow.addColorStop(1, "#ff5c1a00");
      ctx.fillStyle = centerGlow;
      ctx.fillRect(cx - 200, cy - 200, 400, 400);
      ctx.restore();

      // 6. Ground-baked small decorative basalt/lava rim stones along perimeter
      const vents = [];
      for (const pts of lines) {
        for (let i = 0; i < pts.length; i += 14) {
          const p = pts[i];
          if (noise(Math.round(p.x), Math.round(p.y), 7) > .66) {
            vents.push({ x: p.x, y: p.y, phase: noise(i, 3, 9) * Math.PI * 2 });
          }
        }
      }
      return { image: canvas, vents, lavaPat };
    }

    function drawLava(ctx, lavaPat, view, time, quality) {
      const vx = Math.max(0, view.x - 4), vy = Math.max(0, view.y - 4);
      const vw = Math.min(WORLD.width - vx, view.width + 8), vh = Math.min(WORLD.height - vy, view.height + 8);
      if (vw <= 0 || vh <= 0) return;

      ctx.save();
      // Live flowing lava drift
      const dx = quality === "low" ? 0 : (time * 16) % 384;
      const dy = quality === "low" ? 0 : (time * 9 + Math.sin(time * .55) * 12) % 384;
      ctx.translate(dx, dy);
      ctx.fillStyle = lavaPat;
      ctx.fillRect(vx - dx, vy - dy, vw, vh);
      ctx.restore();

      if (quality !== "low") {
        ctx.save();
        // Breathing molten heat pulse
        const pulse = .5 + .5 * Math.sin(time * 1.9);
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = "rgba(255, 130, 32, " + (.06 + pulse * .09).toFixed(3) + ")";
        ctx.fillRect(vx, vy, vw, vh);

        // Animated rising & bursting magma bubbles across visible lava
        const bubbleCount = quality === "medium" ? 8 : 16;
        for (let i = 0; i < bubbleCount; i++) {
          const seed = i * 131 + 29;
          const bx = (seed * 257) % WORLD.width;
          const by = (seed * 199) % WORLD.height;
          if (bx < vx - 30 || bx > vx + vw + 30 || by < vy - 30 || by > vy + vh + 30) continue;
          const phase = (time * (.42 + (i % 4) * .11) + i * .37) % 1;
          const r = 4 + phase * 18;
          ctx.globalAlpha = Math.sin(phase * Math.PI) * .62;
          ctx.strokeStyle = phase < .6 ? "#ffe278" : "#ff8828";
          ctx.lineWidth = 2.4 * (1 - phase * .65);
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.stroke();
          if (phase < .55) {
            ctx.fillStyle = "rgba(255, 224, 118, " + (.32 * (1 - phase)).toFixed(3) + ")";
            ctx.beginPath();
            ctx.arc(bx, by, r * .48, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    function animate(ctx, vents, view, time, quality) {
      if (quality === "low") return;
      const maxEmbers = quality === "medium" ? 18 : 34;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < maxEmbers; i++) {
        const seed = i * 97 + 13;
        const px = ((seed * 193) % WORLD.width) + Math.sin(time * .8 + i) * 28;
        const baseY = (seed * 311) % WORLD.height;
        const rise = (time * (22 + (i % 5) * 6) + i * 37) % 140;
        const py = baseY - rise;
        if (px < view.x - 20 || px > view.x + view.width + 20 || py < view.y - 20 || py > view.y + view.height + 20) continue;
        const fade = Math.sin((rise / 140) * Math.PI);
        ctx.globalAlpha = fade * .65;
        ctx.fillStyle = i % 3 === 0 ? "#ffe58a" : "#ff8833";
        ctx.beginPath();
        ctx.arc(px, py, 1.8 + (i % 3) * .8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (vents?.length && quality === "high") {
        for (let i = 0; i < vents.length; i += 3) {
          const v = vents[i];
          if (v.x < view.x - 90 || v.x > view.x + view.width + 90 || v.y < view.y - 90 || v.y > view.y + view.height + 90) continue;
          const pulse = .5 + .5 * Math.sin(time * 2.4 + v.phase);
          const r = 34 + pulse * 14;
          const glow = ctx.createRadialGradient(v.x, v.y, 0, v.x, v.y, r);
          glow.addColorStop(0, "rgba(255, 146, 54, " + (.22 + pulse * .14).toFixed(3) + ")");
          glow.addColorStop(1, "rgba(255, 90, 20, 0)");
          ctx.fillStyle = glow;
          ctx.fillRect(v.x - r, v.y - r, r * 2, r * 2);
        }
      }
      ctx.restore();
    }

    return { build, drawLava, animate };
  };
})();
