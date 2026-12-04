import test from "node:test";
import assert from "node:assert/strict";
import {
  PHYSICS,
  aabbOverlap,
  applyGearsMove,
  applyLightsMove,
  canClaimSunKey,
  canDroneDetectAndFire,
  checkDroneStomp,
  computeChapterBonus,
  computeSteamPhase,
  getChapterMobility,
  shouldLandOneway,
  stepEnergy,
} from "./rules";
import { LEVELS, MEMORIES, TRUTH } from "./levels";
import { DEFAULT_SETTINGS, clampButtonScale } from "./storage";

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
  assert.equal(checkDroneStomp({ x: 104, y: 185, w: 20, h: 36 }, 204, 240, drone), "stomp");
  assert.equal(checkDroneStomp({ x: 90, y: 204, w: 20, h: 36 }, 240, -100, drone), "hit");
  assert.equal(checkDroneStomp({ x: 20, y: 200, w: 20, h: 36 }, 236, 100, drone), "none");
});

test("canDroneDetectAndFire restricts drone targeting strictly to lower 180-deg hemisphere", () => {
  // Strictly below or horizon within range -> fires
  assert.equal(canDroneDetectAndFire(0, 120, 360), true);
  assert.equal(canDroneDetectAndFire(180, 0, 360), true);
  assert.equal(canDroneDetectAndFire(-200, 150, 360), true);
  // Above drone (dy < 0) -> never shoots overhead
  assert.equal(canDroneDetectAndFire(0, -1, 360), false);
  assert.equal(canDroneDetectAndFire(60, -120, 360), false);
  // Out of range below -> false
  assert.equal(canDroneDetectAndFire(0, 420, 360), false);
});

test("getChapterMobility applies full frost in Ch1, half frost in Ch2, normal in Ch3+, eased by warm oil", () => {
  const ch1Cold = getChapterMobility(0, false);
  const ch2Cold = getChapterMobility(1, false);
  const ch3Cold = getChapterMobility(2, false);
  assert.equal(ch1Cold.frostLevel, 1);
  assert.equal(ch2Cold.frostLevel, 0.5);
  assert.equal(ch3Cold.frostLevel, 0);
  assert.ok(ch1Cold.speedMul < ch2Cold.speedMul && ch2Cold.speedMul < ch3Cold.speedMul);
  assert.ok(ch1Cold.jumpMul < ch2Cold.jumpMul && ch2Cold.jumpMul < ch3Cold.jumpMul);

  const ch1Oiled = getChapterMobility(0, true);
  assert.ok(ch1Oiled.frostLevel < ch1Cold.frostLevel);
  assert.ok(ch1Oiled.speedMul > ch1Cold.speedMul);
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

test("all 6 chapters load with grounded geometry, non-overlapping items, potion chalices, and clean lore/text", () => {
  assert.equal(LEVELS.length, 6);
  const loreStrings = [TRUTH, ...Object.values(MEMORIES).flatMap((m) => [m.title, m.text])];
  for (const txt of loreStrings) {
    assert.ok(!txt.includes("پیرمرد"), `Unexpected old-man lore in: ${txt}`);
    assert.ok(!txt.includes("ساعت‌ساز"), `Unexpected clockmaker lore in: ${txt}`);
    assert.ok(!/[—–\-←→↑↓]/.test(txt), `Unexpected dash/arrow in lore: ${txt}`);
  }

  let hasOrderPuzzle = false;
  LEVELS.forEach((make, idx) => {
    const lvl = make();
    assert.ok(lvl.width >= 3400, `Chapter ${idx + 1} width too small`);
    assert.ok(lvl.platforms.length >= 5, `Chapter ${idx + 1} needs platforms`);

    for (const s of [lvl.name, lvl.goal, ...lvl.objects.map((o) => o.label ?? "")]) {
      assert.ok(!/[—–\-←→↑↓]/.test(s), `Disallowed dash/arrow in Ch${idx + 1}: ${s}`);
    }

    const ids = new Set<string>();
    for (const o of lvl.objects) {
      assert.ok(!ids.has(o.id), `Duplicate object id ${o.id}`);
      ids.add(o.id);
      assert.notEqual(o.kind, "citizen", `Chapter ${idx + 1} must not contain frozen citizen ${o.id}`);
      if (o.puzzle === "order") hasOrderPuzzle = true;
    }

    if (idx === 5) {
      assert.ok(lvl.height >= 1200, "Chapter 6 must feature tall vertical obstacle climb");
      const keyObj = lvl.objects.find((o) => o.kind === "sunKey");
      assert.ok(keyObj && keyObj.y < 300, "Chapter 6 sunKey must sit atop Summit Terrace under the Sun Rail");
      const bridge = lvl.platforms.find((pl) => pl.lockedBy === "ch6-tower-bridge");
      assert.ok(bridge, "Chapter 6 bridge must match ch6-p1 unlockId");
    }

    // All springs sit firmly on top of a platform (top edge y - 12..16 matches platform y)
    for (const sp of lvl.springs) {
      const supported = lvl.platforms.some(
        (pl) => sp.x + 8 >= pl.x && sp.x + sp.w - 8 <= pl.x + pl.w && Math.abs(sp.y + 12 - pl.y) <= 2,
      );
      assert.equal(supported, true, `Ch${idx + 1} spring at x=${sp.x},y=${sp.y} is floating`);

      // No dryGear overlaps a spring
      for (const dg of lvl.objects.filter((o) => o.kind === "dryGear")) {
        const dist = Math.hypot(sp.x + sp.w / 2 - (dg.x + dg.w / 2), sp.y - (dg.y + dg.h));
        assert.ok(dist >= 55, `Ch${idx + 1} dryGear ${dg.id} too close (${Math.round(dist)}px) to spring`);
      }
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

  assert.equal(hasOrderPuzzle, true, "Potion Chalices (order) puzzle must appear in campaign");
});

test("Chapters 1 to 5 link suspended lifts to matching dryGear unlockId", () => {
  for (let i = 0; i < 5; i++) {
    const lvl = LEVELS[i]();
    const dryGear = lvl.objects.find((o) => o.kind === "dryGear");
    assert.ok(dryGear?.unlockId, `Chapter ${i + 1} missing dryGear unlockId`);
    const lockedLift = lvl.movingPlatforms.find((m) => m.lockedBy === dryGear.unlockId);
    assert.ok(lockedLift, `Chapter ${i + 1} moving platform must stay locked until ${dryGear.unlockId} is oiled`);
  }
});

test("5-step memory mystery avoids early sun spoilers, crests replaces scale, Ch2 vent clears checkpoint, Ch3 steps stay reachable, and Ch5 seal sits at end", () => {
  assert.ok(!MEMORIES[1].text.includes("خورشید"), "Memory 1 must not spoil the sun");
  assert.ok(!MEMORIES[1].text.includes("کلید"), "Memory 1 must not spoil the key");
  assert.ok(MEMORIES[2].text.includes("کلید") && !MEMORIES[2].text.includes("خورشید"), "Memory 2 reveals the high key without spoiling sun");
  assert.ok(MEMORIES[3].text.includes("تنها"), "Memory 3 reveals hero is the only wind-up robot");
  assert.ok(MEMORIES[4].text.includes("محدود"), "Memory 4 reveals hero spring is limited");
  assert.equal(MEMORIES[5], undefined, "Memory 5 must be removed since TRUTH seal reveals all");
  assert.ok(TRUTH.includes("خورشید"), "TRUTH connects limited spring & key to winding the sun");

  for (const make of LEVELS) {
    const lvl = make();
    for (const o of lvl.objects) {
      assert.notEqual(o.puzzle as string, "scale", "Scale puzzle must be completely removed");
      assert.notEqual(o.memoryId, 5, "ch5-mem-5 must be removed");
    }
  }

  const ch2 = LEVELS[1]();
  const ch2p2 = ch2.objects.find((o) => o.id === "ch2-p2");
  assert.equal(ch2p2?.puzzle, "crests");
  const ch2Save2 = ch2.objects.find((o) => o.id === "ch2-save-2")!;
  const ch2Vents = ch2.hazards.filter((h) => h.kind === "steamVent");
  for (const v of ch2Vents) {
    if (v.x >= 2600 && v.x <= 3100) {
      assert.ok(v.x - (ch2Save2.x + ch2Save2.w) >= 180, `Ch2 steam vent at ${v.x} too close to ch2-save-2`);
    }
  }

  const ch3 = LEVELS[2]();
  const oneways = ch3.platforms.filter((p) => p.oneway);
  for (const ow of oneways) {
    const hasReachableStepBelow = ch3.platforms.some(
      (below) =>
        below !== ow &&
        below.y > ow.y &&
        below.y - ow.y <= 105 &&
        below.x + below.w + 90 >= ow.x &&
        below.x - 90 <= ow.x + ow.w,
    );
    assert.equal(hasReachableStepBelow, true, `Ch3 aerial platform at x=${ow.x},y=${ow.y} exceeds comfortable jump step`);
  }

  const ch5 = LEVELS[4]();
  const ch5Seal = ch5.objects.find((o) => o.id === "ch5-seal");
  assert.ok(ch5Seal && ch5Seal.x > 3300, "Ch5 Truth Seal must be near the end of Chapter 5");
  assert.equal(ch5Seal?.requiresPuzzle, "ch5-p2");
});

test("settings defaults & clampButtonScale keep valid bounds", () => {
  assert.equal(DEFAULT_SETTINGS.musicEnabled, true);
  assert.equal(DEFAULT_SETTINGS.graphics, "high");
  assert.equal(clampButtonScale(0.2), 0.75);
  assert.equal(clampButtonScale(2.5), 1.45);
  assert.equal(clampButtonScale(Number.NaN), 1);
  assert.equal(clampButtonScale(1.15), 1.15);
});


