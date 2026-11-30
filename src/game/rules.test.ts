import test from "node:test";
import assert from "node:assert/strict";
import {
  PHYSICS,
  aabbOverlap,
  applyGearsMove,
  applyLightsMove,
  canClaimSunKey,
  checkDroneStomp,
  computeChapterBonus,
  computeSteamPhase,
  shouldLandOneway,
  stepEnergy,
} from "./rules";
import { LEVELS, TRUTH } from "./levels";

test("aabbOverlap detects intersection and non-overlap cleanly", () => {
  assert.equal(
    aabbOverlap({ x: 0, y: 0, w: 20, h: 20 }, { x: 10, y: 10, w: 20, h: 20 }),
    true,
  );
  assert.equal(
    aabbOverlap({ x: 0, y: 0, w: 20, h: 20 }, { x: 20, y: 0, w: 20, h: 20 }),
    false,
  );
});

test("checkDroneStomp disables drone from above without hurting player, hurts from side", () => {
  const drone = { x: 100, y: 200, w: 34, h: 26 };
  // Descending from above
  assert.equal(checkDroneStomp({ x: 104, y: 185, w: 20, h: 36 }, 204, 240, drone), "stomp");
  // Side collision while grounded/rising
  assert.equal(checkDroneStomp({ x: 90, y: 204, w: 20, h: 36 }, 240, -100, drone), "hit");
  // Separated
  assert.equal(checkDroneStomp({ x: 20, y: 200, w: 20, h: 36 }, 236, 100, drone), "none");
});

test("shouldLandOneway catches descending hero unless climbing or intentionally dropping", () => {
  assert.equal(shouldLandOneway(180, 382, 380, false, false), true);
  assert.equal(shouldLandOneway(180, 382, 380, true, false), false);
  assert.equal(shouldLandOneway(180, 382, 380, false, true), false);
  assert.equal(shouldLandOneway(-200, 382, 380, false, false), false);
});

test("stepEnergy drains when moving, jumps cost burst, barrels recharge rapidly", () => {
  const afterMove = stepEnergy(50, {
    moving: true,
    climbing: false,
    onGround: true,
    nearBarrel: false,
    nearSave: false,
    justJumped: false,
    dt: 1,
  });
  assert.ok(afterMove < 50);

  const afterBarrel = stepEnergy(50, {
    moving: false,
    climbing: false,
    onGround: true,
    nearBarrel: true,
    nearSave: false,
    justJumped: false,
    dt: 1,
  });
  assert.ok(afterBarrel > 75);

  const clamped = stepEnergy(95, {
    moving: false,
    climbing: false,
    onGround: true,
    nearBarrel: true,
    nearSave: false,
    justJumped: false,
    dt: 1,
  });
  assert.equal(clamped, PHYSICS.ENERGY_MAX);
});

test("applyGearsMove rotates gear and adjacent neighbors modulo 6", () => {
  const res = applyGearsMove([0, 0, 0], 1, 1, 6);
  assert.deepEqual(res, [1, 1, 1]);
  const edge = applyGearsMove([5, 5, 0], 0, 1, 6);
  assert.deepEqual(edge, [0, 0, 0]);
});

test("applyLightsMove toggles center and 4 orthogonal neighbors", () => {
  const grid = Array(9).fill(false);
  const res = applyLightsMove(grid, 4, 3);
  assert.deepEqual(res, [false, true, false, true, true, true, false, true, false]);
});

test("computeSteamPhase cycles active -> idle -> telegraph", () => {
  assert.equal(computeSteamPhase(0.2, 0, 3.0, 0.6, 1.0), "active");
  assert.equal(computeSteamPhase(1.5, 0, 3.0, 0.6, 1.0), "idle");
  assert.equal(computeSteamPhase(2.6, 0, 3.0, 0.6, 1.0), "telegraph");
});

test("canClaimSunKey requires memories 1..4 and chapter bonus rewards speed & lives", () => {
  assert.equal(canClaimSunKey([1, 2, 3]), false);
  assert.equal(canClaimSunKey([1, 2, 3, 4]), true);
  assert.ok(computeChapterBonus(60, 3) > computeChapterBonus(180, 1));
});

test("all 6 chapters load with valid spawns above solid platforms, unique object IDs, and updated story", () => {
  assert.equal(LEVELS.length, 6);
  assert.ok(!TRUTH.includes("ساعت‌ساز خود خورشید را متوقف کرد"));
  LEVELS.forEach((make, idx) => {
    const lvl = make();
    assert.ok(lvl.width >= 2900, `Chapter ${idx + 1} width too small`);
    assert.ok(lvl.platforms.length >= 5, `Chapter ${idx + 1} needs platforms`);
    const ids = new Set<string>();
    for (const o of lvl.objects) {
      assert.ok(!ids.has(o.id), `Duplicate object id ${o.id}`);
      ids.add(o.id);
    }
    const playerBox = { x: lvl.spawn.x, y: lvl.spawn.y, w: 28, h: 42 };
    for (const pl of lvl.platforms) {
      assert.equal(
        aabbOverlap(playerBox, pl),
        false,
        `Chapter ${idx + 1} spawn overlaps platform at ${pl.x},${pl.y}`,
      );
    }
  });
});
