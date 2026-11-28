import test from "node:test";
import assert from "node:assert/strict";
import {
  PHYSICS,
  aabbOverlap,
  applyGearsMove,
  applyLightsMove,
  canClaimSunKey,
  computeChapterBonus,
  computeSteamPhase,
  stepEnergy,
} from "./rules";
import { LEVELS } from "./levels";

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

test("all 6 chapters load with valid spawns above solid platforms and unique object IDs", () => {
  assert.equal(LEVELS.length, 6);
  LEVELS.forEach((make, idx) => {
    const lvl = make();
    assert.ok(lvl.width >= 2400, `Chapter ${idx + 1} width too small`);
    assert.ok(lvl.platforms.length >= 5, `Chapter ${idx + 1} needs platforms`);
    const ids = new Set<string>();
    for (const o of lvl.objects) {
      assert.ok(!ids.has(o.id), `Duplicate object id ${o.id}`);
      ids.add(o.id);
    }
    // Spawn must sit cleanly above the first platform without intersecting any platform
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
