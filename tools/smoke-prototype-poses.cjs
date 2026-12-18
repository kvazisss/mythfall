const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const { join } = require("node:path");

function renderer() {
  const layerDraws = [];
  const sprite = { width: 32, height: 32 };
  const sheet = {
    url: "knight.png",
    pivot: { x: 16, y: 28 },
    frames: [{ ...sprite, x: 0, y: 0 }, { ...sprite, x: 32, y: 0 }],
    clips: {
      idle_s: { frames: [0], fps: 8, loop: true },
      walk_e: { frames: [0, 1], fps: 8, loop: true },
    },
  };
  const layer = {
    clearRect() { layerDraws.length = 0; },
    drawImage(_image, sourceX) { layerDraws.push([sourceX, this.globalAlpha]); },
  };
  const globals = {
    Mythfall: {},
    mythfallVisualAssets: { knight: sheet },
    Image: class { set src(_) { this.onload(); } },
    document: { createElement: () => ({ width: 32, height: 32, getContext: () => layer }) },
  };
  runInNewContext(readFileSync(join(__dirname, "../prototype/visuals.js"), "utf8"), globals);
  return { visuals: globals.MythfallVisuals, layerDraws };
}

test("walking keeps its phase between simulation ticks and composites adjacent poses", () => {
  const { visuals, layerDraws } = renderer();
  const player = { x: 100, y: 200, radius: 10 };
  const draw = {
    beginPath() {}, fill() {}, drawImage() {},
    ellipse(x, y) { this.anchor = [x, y + 1]; },
  };
  visuals.renderPosition(player, 0, 0);
  let pose;
  for (let frame = 1; frame <= 11; frame++) {
    const ticks = Math.floor(frame / 2);
    player.x = 100 + ticks * 3;
    pose = visuals.renderPosition(player, ticks / 60, 1 / 120);
    assert.equal(visuals.unit(draw, player, pose, ticks / 60, "knight"), true);
    assert.deepEqual(draw.anchor, [pose.x, pose.y]);
    if (frame >= 2) assert.equal(pose.moving, true);
  }
  assert.equal(pose.dir, "e");
  assert.equal(layerDraws.length, 2);
  assert.ok(layerDraws.every(([, alpha]) => alpha > 0 && alpha < 1));
  assert.ok(Math.abs(layerDraws[0][1] + layerDraws[1][1] - 1) < 1e-10);
  const before = [pose.x, pose.clock];
  const paused = visuals.renderPosition(player, 5 / 60, 0);
  assert.deepEqual([paused.x, paused.clock], before);
});
