export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PHYSICS = {
  GRAVITY: 1520,
  MAX_FALL: 820,
  MOVE_SPEED: 255,
  GROUND_ACCEL: 1900,
  AIR_ACCEL: 1250,
  JUMP_VEL: -605,
  SPRING_VEL: -840,
  CLIMB_SPEED: 175,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.12,
  ENERGY_MAX: 100,
  LOW_ENERGY: 25,
} as const;

export function aabbOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function checkDroneStomp(
  playerHitBox: Rect,
  prevBottom: number,
  vy: number,
  droneRect: Rect,
): "none" | "stomp" | "hit" {
  if (!aabbOverlap(playerHitBox, droneRect)) return "none";
  if (vy > 0 && prevBottom <= droneRect.y + droneRect.h * 0.65) {
    return "stomp";
  }
  return "hit";
}

export function shouldLandOneway(
  vy: number,
  prevBottom: number,
  platY: number,
  climbing: boolean,
  droppingThrough: boolean,
): boolean {
  if (climbing || droppingThrough) return false;
  return vy >= 0 && prevBottom <= platY + 12;
}

/**
 * Flying frost drones can ONLY detect and fire within the lower 180-degree
 * hemisphere below them (dy >= 0) within range; never upward overhead.
 */
export function canDroneDetectAndFire(dx: number, dy: number, range = 360): boolean {
  if (dy < 0) return false;
  return Math.hypot(dx, dy) < range;
}

export interface ChapterMobility {
  frostLevel: number; // 1 = Chapter 1 frozen, 0.5 = Chapter 2 half-thawed, 0 = Chapter 3+ normal
  speedMul: number;
  jumpMul: number;
  accelMul: number;
}

/**
 * Progressive thawing from Chapter 1 -> Chapter 2 (half) -> Chapter 3+ (normal).
 * Warm oil lubrication temporarily relieves half of remaining frost stiffness.
 */
export function getChapterMobility(chapterIndex: number, warmOilActive = false): ChapterMobility {
  const baseFrost = chapterIndex === 0 ? 1 : chapterIndex === 1 ? 0.5 : 0;
  const effectiveFrost = warmOilActive ? baseFrost * 0.4 : baseFrost;
  return {
    frostLevel: effectiveFrost,
    speedMul: Number((1 - effectiveFrost * 0.28 + (warmOilActive && baseFrost === 0 ? 0.04 : 0)).toFixed(3)),
    jumpMul: Number((1 - effectiveFrost * 0.12).toFixed(3)),
    accelMul: Number((1 - effectiveFrost * 0.24).toFixed(3)),
  };
}

export interface EnergyStepInput {
  moving: boolean;
  climbing: boolean;
  onGround: boolean;
  nearBarrel: boolean;
  nearSave: boolean;
  justJumped: boolean;
  dt: number;
}

export function stepEnergy(current: number, input: EnergyStepInput): number {
  let next = current;
  if (input.justJumped) {
    next -= 2.4;
  }
  if (input.nearBarrel) {
    next += 34 * input.dt;
  } else if (input.nearSave) {
    next += 24 * input.dt;
  } else if (input.moving || input.climbing) {
    next -= 2.7 * input.dt;
  } else if (input.onGround) {
    next += 4.2 * input.dt;
  }
  return Math.max(0, Math.min(PHYSICS.ENERGY_MAX, next));
}

export function computeChapterBonus(elapsedSec: number, lives: number): number {
  const timeBonus = Math.max(100, Math.round(650 - elapsedSec * 2.5));
  const lifeBonus = Math.max(0, lives) * 75;
  return timeBonus + lifeBonus;
}

export function canClaimSunKey(memories: number[]): boolean {
  return [1, 2, 3, 4].every((id) => memories.includes(id));
}

export function applyGearsMove(state: number[], index: number, dir = 1, mod = 6): number[] {
  const next = [...state];
  for (const j of [index - 1, index, index + 1]) {
    if (j >= 0 && j < next.length) {
      next[j] = (((next[j] + dir) % mod) + mod) % mod;
    }
  }
  return next;
}

export function applyLightsMove(grid: boolean[], index: number, cols = 3): boolean[] {
  const next = [...grid];
  const rows = Math.ceil(grid.length / cols);
  const r = Math.floor(index / cols);
  const c = index % cols;
  const offsets: [number, number][] = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dr, dc] of offsets) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
      const idx = rr * cols + cc;
      if (idx < next.length) next[idx] = !next[idx];
    }
  }
  return next;
}

export type SteamPhase = "idle" | "telegraph" | "active";

export function computeSteamPhase(
  elapsed: number,
  offset: number,
  period: number,
  telegraphDur = 0.6,
  activeDur = 1.15,
): SteamPhase {
  const t = (((elapsed + offset) % period) + period) % period;
  if (t < activeDur) return "active";
  if (t >= period - telegraphDur) return "telegraph";
  return "idle";
}
