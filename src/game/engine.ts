import { createGameAssets, isImgOk, type GameAssets } from "./assets";
import { sfx } from "./audio";
import {
  LEVELS,
  type Hazard,
  type LevelDef,
  type Obj,
  type Platform,
} from "./levels";
import {
  PHYSICS,
  aabbOverlap,
  canDroneDetectAndFire,
  checkDroneStomp,
  computeChapterBonus,
  computeSteamPhase,
  getChapterMobility,
  shouldLandOneway,
  stepEnergy,
  type Rect,
} from "./rules";
import { fa, loadSettings, writeSave, type GraphicsQuality, type SaveData } from "./storage";

export interface Hud {
  chapter: number;
  energy: number;
  low: boolean;
  oil: number;
  memories: number[];
  lives: number;
  score: number;
  prompt: string | null;
}

export interface EngineCallbacks {
  hud: (h: Hud) => void;
  interact: (o: Obj) => void;
  toast: (text: string) => void;
  memory: (id: number) => void;
  died: (livesLeft: number) => void;
  gameOver: () => void;
  chapterDone: (info: { chapter: number; bonus: number; time: number }) => void;
  ending: () => void;
  endingTick?: (t: number) => void;
  pauseToggle: () => void;
  loadProgress?: (loaded: number, total: number, ready: boolean) => void;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

interface FrostBolt {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface DroneRuntime {
  x: number;
  y: number;
  dir: 1 | -1;
  fireTimer: number;
  telegraphing: number;
  dead: boolean;
  vy: number;
  rot: number;
}

interface IcicleRuntime {
  state: "idle" | "shaking" | "falling" | "done";
  y: number;
  vy: number;
  timer: number;
}

interface MovingRuntime {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  t: number;
}

interface CitizenRuntime {
  x: number;
  vx: number;
  facing: 1 | -1;
  pauseTimer: number;
  strideTimer: number;
  walkPhase: number;
  minX: number;
  maxX: number;
}

const POOL_SIZE = 240;
const BOLT_POOL_SIZE = 24;

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: EngineCallbacks;
  private raf = 0;
  private ro: ResizeObserver | null = null;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  public paused = false;
  public chIdx = 0;
  public run = {
    chapter: 0,
    score: 0,
    oil: 0,
    lives: 3,
    memories: [] as number[],
  };

  public touch = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    interact: false,
  };

  private mode: "menu" | "play" | "ending" = "menu";
  private level: LevelDef = LEVELS[0]();
  private checkpoint = { x: 90, y: 540 };
  private player = {
    x: 90,
    y: 540,
    w: 28,
    h: 42,
    vx: 0,
    vy: 0,
    facing: 1 as 1 | -1,
    onGround: false,
    climbing: false,
    coyote: 0,
    jumpBuf: 0,
    energy: 100,
    invuln: 0,
    hitFlash: 0,
    walkDist: 0,
    keyAngle: 0,
    sx: 1,
    sy: 1,
    scarfPhase: 0,
    blinkTimer: 2.5,
    jumpTimer: 0,
    landTimer: 0,
  };

  private cam = { x: 0, y: 0 };
  private trauma = 0;
  private hitstop = 0;
  private elapsed = 0;
  private chapterTime = 0;
  private endingT = 0;
  private endingStartX = 3482;
  private endingBeat = 0;
  private unlockedIds = new Set<string>();
  private solvedIds = new Set<string>();
  private warmOilTimer = 0;

  private movingRt: MovingRuntime[] = [];
  private dronesRt: Map<number, DroneRuntime> = new Map();
  private iciclesRt: Map<number, IcicleRuntime> = new Map();
  private citizensRt: Map<string, CitizenRuntime> = new Map();

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private prevTouch = { up: false, jump: false, interact: false };
  private touchLatched = { up: false, jump: false, interact: false };
  private dropTimer = 0;

  private particles: Particle[] = [];
  private particleCursor = 0;
  private bolts: FrostBolt[] = [];

  private lastHudKey = "";
  private hudSyncTimer = 0;
  private lastFrame = 0;
  private needsRender = true;

  private glowAmber: HTMLCanvasElement;
  private glowFrost: HTMLCanvasElement;
  private glowViolet: HTMLCanvasElement;
  private glowMint: HTMLCanvasElement;
  private scrimDark: CanvasGradient | null = null;
  private scrimWarm: CanvasGradient | null = null;
  private scrimH = 0;
  private assets: GameAssets;
  private brassPattern: CanvasPattern | null = null;
  private stonePattern: CanvasPattern | null = null;
  private icePattern: CanvasPattern | null = null;
  private graphicsQuality: GraphicsQuality = loadSettings().graphics;

  constructor(canvas: HTMLCanvasElement, cb: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("2D canvas context unavailable");
    this.ctx = context;
    this.cb = cb;

    this.assets = createGameAssets(
      () => {
        this.needsRender = true;
      },
      (loaded, total, ready) => {
        this.cb.loadProgress?.(loaded, total, ready);
      },
    );

    this.glowAmber = this.makeGlowSprite("255, 179, 71");
    this.glowFrost = this.makeGlowSprite("127, 208, 255");
    this.glowViolet = this.makeGlowSprite("214, 168, 255");
    this.glowMint = this.makeGlowSprite("127, 255, 160");

    for (let i = 0; i < POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: "#fff",
        gravity: 0,
      });
    }
    for (let i = 0; i < BOLT_POOL_SIZE; i++) {
      this.bolts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
    }

    this.bindEvents();
    this.resize();
    this.loadMenu();
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private makeGlowSprite(rgb: string): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, `rgba(${rgb}, 0.75)`);
      grad.addColorStop(0.45, `rgba(${rgb}, 0.25)`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    return c;
  }

  private drawGlow(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, cx: number, cy: number, radius: number, alpha = 1): void {
    if (this.graphicsQuality === "low" && alpha < 0.4) return;
    const mul = this.graphicsQuality === "low" ? 0.72 : 1;
    ctx.save();
    ctx.globalAlpha = alpha * mul;
    ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    if (this.graphicsQuality === q) return;
    this.graphicsQuality = q;
    this.resize();
  }

  private bindEvents(): void {
    const parent = this.canvas.parentElement;
    if (parent && typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(parent);
    }
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.clearInputs);
    document.addEventListener("visibilitychange", this.onVisChange);
  }

  public destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.clearInputs);
    document.removeEventListener("visibilitychange", this.onVisChange);
  }

  private resize = (): void => {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
    const maxDpr = this.graphicsQuality === "low" ? 1 : this.graphicsQuality === "medium" ? 1.25 : 1.5;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.scrimH = 0;
    this.needsRender = true;
  };

  public setTouchInput(key: keyof Game["touch"], v: boolean): void {
    this.touch[key] = v;
    if (v && (key === "up" || key === "jump" || key === "interact")) {
      this.touchLatched[key] = true;
    }
  }

  public clearInputs = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.touch.left = false;
    this.touch.right = false;
    this.touch.up = false;
    this.touch.down = false;
    this.touch.jump = false;
    this.touch.interact = false;
    this.prevTouch.up = false;
    this.prevTouch.jump = false;
    this.prevTouch.interact = false;
    this.touchLatched.up = false;
    this.touchLatched.jump = false;
    this.touchLatched.interact = false;
  };

  private onVisChange = (): void => {
    if (document.hidden) this.clearInputs();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      if (this.mode === "play") e.preventDefault();
    }
    if (!e.repeat) {
      this.justPressed.add(e.code);
      if (this.mode === "play" && (e.code === "Escape" || e.code === "KeyP")) {
        e.preventDefault();
        this.cb.pauseToggle();
      }
    }
    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  public loadMenu(): void {
    this.mode = "menu";
    this.paused = false;
    this.loadLevel(0, true);
  }

  public previewEnding(): void {
    this.run = { chapter: 5, score: 4250, oil: 4, lives: 3, memories: [1, 2, 3, 4] };
    this.loadLevel(5, false);
    const keyObj = this.level.objects.find((o) => o.kind === "sunKey");
    if (keyObj) keyObj.collected = true;
    this.player.x = 3482;
    this.player.y = 255 - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = 1;
    this.mode = "ending";
    this.endingT = 0;
    this.endingStartX = 3482;
    this.endingBeat = 0;
    this.paused = false;
    this.cam.x = Math.max(0, Math.min(this.level.width - this.viewW, 3560 - this.viewW * 0.5));
    this.cam.y = Math.max(0, Math.min(this.level.height - this.viewH, 255 - this.viewH * 0.72));
    this.needsRender = true;
    this.pushHud(true);
    this.cb.ending();
  }

  public newGame(): void {
    this.run = { chapter: 0, score: 0, oil: 0, lives: 3, memories: [] };
    this.mode = "play";
    this.paused = false;
    this.clearInputs();
    this.loadLevel(0, false);
    this.saveNow();
    this.pushHud(true);
  }

  public continueGame(save: SaveData): void {
    this.run = {
      chapter: Math.max(0, Math.min(LEVELS.length - 1, save.run.chapter)),
      score: save.run.score ?? 0,
      oil: save.run.oil ?? 0,
      lives: save.run.lives ?? 3,
      memories: [...(save.run.memories ?? [])],
    };
    this.mode = "play";
    this.paused = false;
    this.clearInputs();
    this.loadLevel(this.run.chapter, false);
    this.checkpoint = { ...save.checkpoint };
    this.player.x = save.checkpoint.x;
    this.player.y = save.checkpoint.y;
    this.pushHud(true);
  }

  public restartChapter(): void {
    this.run.lives = Math.max(3, this.run.lives);
    this.mode = "play";
    this.paused = false;
    this.clearInputs();
    this.loadLevel(this.chIdx, false);
    this.pushHud(true);
  }

  public nextChapter(): void {
    const next = Math.min(LEVELS.length - 1, this.chIdx + 1);
    this.run.chapter = next;
    this.mode = "play";
    this.paused = false;
    this.clearInputs();
    this.loadLevel(next, false);
    this.saveNow();
    this.pushHud(true);
  }

  public returnToSafe(): void {
    this.player.x = this.checkpoint.x;
    this.player.y = this.checkpoint.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.energy = 100;
    this.player.invuln = 1.0;
    this.spawnBurst(this.player.x + 14, this.player.y + 20, "#ffd27a", 16, 150);
    sfx.save();
    this.pushHud(true);
  }

  private loadLevel(idx: number, isMenu: boolean): void {
    this.chIdx = idx;
    this.level = LEVELS[idx]();
    this.chapterTime = 0;
    this.warmOilTimer = 0;
    this.unlockedIds.clear();
    this.solvedIds.clear();
    this.dronesRt.clear();
    this.iciclesRt.clear();
    this.citizensRt.clear();
    for (const b of this.bolts) b.active = false;

    this.movingRt = this.level.movingPlatforms.map((m) => ({
      x: m.x,
      y: m.y,
      prevX: m.x,
      prevY: m.y,
      t: m.phase ?? 0,
    }));

    this.level.hazards.forEach((h, i) => {
      if (h.kind === "drone") {
        this.dronesRt.set(i, {
          x: (h.x0 + h.x1) * 0.5,
          y: h.y,
          dir: 1,
          fireTimer: h.fireInterval * 0.8,
          telegraphing: 0,
          dead: false,
          vy: 0,
          rot: 0,
        });
      } else if (h.kind === "icicle") {
        this.iciclesRt.set(i, { state: "idle", y: h.y, vy: 0, timer: 0 });
      }
    });

    // If memories from this chapter were already collected on a save/continue, mark collected
    for (const obj of this.level.objects) {
      if (obj.kind === "memory" && obj.memoryId && this.run.memories.includes(obj.memoryId)) {
        obj.collected = true;
      }
      if (obj.kind === "citizen") {
        const cx = obj.x + obj.w / 2;
        const by = obj.y + obj.h;
        const host = this.level.platforms.find(
          (pl) => cx >= pl.x && cx <= pl.x + pl.w && Math.abs(pl.y - by) <= 18,
        );
        const minX = host ? Math.max(host.x + 28, cx - 95) : cx - 60;
        const maxX = host ? Math.min(host.x + host.w - 28, cx + 95) : cx + 60;
        this.citizensRt.set(obj.id, {
          x: cx,
          vx: 0,
          facing: Math.random() > 0.5 ? 1 : -1,
          pauseTimer: 0.6 + Math.random() * 1.4,
          strideTimer: 1.8 + Math.random() * 2.0,
          walkPhase: Math.random() * Math.PI * 2,
          minX: Math.min(cx, minX),
          maxX: Math.max(cx, maxX),
        });
      }
    }

    this.checkpoint = { ...this.level.spawn };
    this.player.x = this.level.spawn.x;
    this.player.y = this.level.spawn.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.energy = 100;
    this.player.onGround = false;
    this.player.climbing = false;
    this.player.invuln = isMenu ? 0 : 0.8;
    this.player.sx = 1;
    this.player.sy = 1;

    this.cam.x = Math.max(0, this.player.x - this.viewW * 0.35);
    this.cam.y = Math.max(0, this.player.y - this.viewH * 0.55);
  }

  public solve(puzzleObj: Obj): void {
    puzzleObj.solved = true;
    this.solvedIds.add(puzzleObj.id);
    if (puzzleObj.unlockId) {
      this.unlockedIds.add(puzzleObj.unlockId);
    }
    this.run.score += 250;
    this.hitstop = 0.055;
    this.trauma = Math.min(1, this.trauma + 0.35);
    this.spawnBurst(puzzleObj.x + puzzleObj.w / 2, puzzleObj.y + puzzleObj.h / 2, "#7fffa0", 26, 210);
    this.cb.toast(`قفل «${puzzleObj.label ?? "سازوکار"}» گشوده شد!`);
    this.saveNow();
    this.pushHud(true);
    this.needsRender = true;
  }

  private saveNow(): void {
    writeSave({
      run: { ...this.run, memories: [...this.run.memories] },
      checkpoint: { ...this.checkpoint },
    });
  }

  private loop = (now: number): void => {
    const rawDt = Math.max(0, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.mode === "menu") {
      this.elapsed += dt;
      this.player.keyAngle += dt * 1.4;
      this.player.scarfPhase += dt * 2.2;
      this.updateAmbientParticles(dt);
      this.cam.x = 40 + Math.sin(this.elapsed * 0.22) * 35;
      this.cam.y = 50 + Math.cos(this.elapsed * 0.16) * 14;
      this.needsRender = true;
    } else if (this.mode === "ending") {
      if (!this.paused) {
        this.elapsed += dt;
        this.endingT += dt;
        this.trauma = Math.max(0, this.trauma - dt * 1.9);
        if (this.endingT >= 1.15 && this.endingBeat < 1) {
          this.endingBeat = 1;
          sfx.gear();
          sfx.land();
          this.trauma = 0.22;
          this.spawnBurst(3560, 178, "#ffd27a", 16, 155);
        } else if (this.endingT >= 2.1 && this.endingBeat < 2) {
          this.endingBeat = 2;
          sfx.gear();
          sfx.land();
          this.trauma = 0.28;
          this.spawnBurst(3560, 185, "#ffd27a", 20, 175);
        } else if (this.endingT >= 3.05 && this.endingBeat < 3) {
          this.endingBeat = 3;
          sfx.gear();
          sfx.land();
          this.trauma = 0.34;
          this.spawnBurst(3560, 192, "#ffd27a", 24, 195);
        } else if (this.endingT >= 3.95 && this.endingBeat < 4) {
          this.endingBeat = 4;
          sfx.sunrise();
          this.trauma = 0.48;
          this.spawnBurst(3560, 198, "#ffe599", 46, 250);
        } else if (this.endingT >= 5.05 && this.endingBeat < 5) {
          this.endingBeat = 5;
          sfx.land();
        }
        this.cb.endingTick?.(this.endingT);
        this.updateAmbientParticles(dt);
        const targetEx = Math.max(0, Math.min(this.level.width - this.viewW, 3560 - this.viewW * 0.5));
        const targetEy = Math.max(0, Math.min(this.level.height - this.viewH, 255 - this.viewH * 0.72));
        this.cam.x += (targetEx - this.cam.x) * Math.min(1, dt * 3.5);
        this.cam.y += (targetEy - this.cam.y) * Math.min(1, dt * 3.5);
        this.needsRender = true;
      }
    } else if (!this.paused) {
      this.elapsed += dt;
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        this.trauma = Math.max(0, this.trauma - dt * 1.8);
      } else {
        this.chapterTime += dt;
        this.updatePlay(dt);
      }
      this.needsRender = true;
    }

    if (this.needsRender) {
      this.render();
      this.needsRender = false;
    }
    this.justPressed.clear();
    this.raf = requestAnimationFrame(this.loop);
  };

  private updatePlay(dt: number): void {
    const p = this.player;
    const lvl = this.level;
    const onLadderNow = this.onLadderCheck();

    // Poll edge triggers + fast-tap latches so quick clicks never drop between frames
    const touchUpEdge = this.touchLatched.up || (this.touch.up && !this.prevTouch.up);
    const touchJumpEdge = this.touchLatched.jump || (this.touch.jump && !this.prevTouch.jump);
    const touchInteractEdge = this.touchLatched.interact || (this.touch.interact && !this.prevTouch.interact);
    this.touchLatched.up = false;
    this.touchLatched.jump = false;
    this.touchLatched.interact = false;
    this.prevTouch.up = this.touch.up;
    this.prevTouch.jump = this.touch.jump;
    this.prevTouch.interact = this.touch.interact;

    const moveLeft = this.keysHeld.has("ArrowLeft") || this.keysHeld.has("KeyA") || this.touch.left;
    const moveRight = this.keysHeld.has("ArrowRight") || this.keysHeld.has("KeyD") || this.touch.right;
    const moveUp = this.keysHeld.has("ArrowUp") || this.keysHeld.has("KeyW") || (this.touch.up && onLadderNow);
    const moveDown = this.keysHeld.has("ArrowDown") || this.keysHeld.has("KeyS") || this.touch.down;
    const downEdge = this.justPressed.has("ArrowDown") || this.justPressed.has("KeyS");

    const jumpHeld =
      this.keysHeld.has("Space") ||
      this.keysHeld.has("KeyZ") ||
      this.keysHeld.has("ArrowUp") ||
      this.keysHeld.has("KeyW") ||
      this.touch.jump ||
      (this.touch.up && !p.climbing && !onLadderNow);

    const jumpJust =
      this.justPressed.has("Space") ||
      this.justPressed.has("KeyZ") ||
      (this.justPressed.has("ArrowUp") && !onLadderNow) ||
      (this.justPressed.has("KeyW") && !onLadderNow) ||
      (touchUpEdge && !onLadderNow) ||
      touchJumpEdge;

    const interactJust =
      this.justPressed.has("KeyE") ||
      this.justPressed.has("Enter") ||
      touchInteractEdge;

    // 1. Update moving platforms (lifts linked to a dryGear stay motionless at bottom until oiled)
    this.movingRt.forEach((rt, idx) => {
      const def = lvl.movingPlatforms[idx];
      rt.prevX = rt.x;
      rt.prevY = rt.y;
      if (def.lockedBy && !this.unlockedIds.has(def.lockedBy)) {
        rt.t = 0;
        rt.x = def.x;
        rt.y = def.y;
        return;
      }
      rt.t += dt * def.speed;
      const s = 0.5 - 0.5 * Math.cos(rt.t);
      rt.x = def.x + def.dx * s;
      rt.y = def.y + def.dy * s;
    });

    // 2. Check ladder overlap
    const playerCenter = p.x + p.w / 2;
    const ladder = lvl.ladders.find(
      (l) =>
        playerCenter >= l.x - 16 &&
        playerCenter <= l.x + 28 &&
        p.y + p.h > l.y + 4 &&
        p.y < l.y + l.h + 10,
    );

    if (ladder && (moveUp || (moveDown && p.y + p.h < ladder.y + ladder.h - 2))) {
      p.climbing = true;
      p.vx *= 0.7;
    } else if (!ladder) {
      p.climbing = false;
    }

    if (this.dropTimer > 0) this.dropTimer = Math.max(0, this.dropTimer - dt);
    if (downEdge && p.onGround && !ladder) {
      this.dropTimer = 0.22;
    }

    if (this.warmOilTimer > 0) {
      this.warmOilTimer = Math.max(0, this.warmOilTimer - dt);
    }
    const mobility = getChapterMobility(this.chIdx, this.warmOilTimer > 0);

    // 3. Horizontal movement (Chapter 1 frozen stiffness -> Chapter 2 half -> Chapter 3+ normal)
    const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    if (dir !== 0) p.facing = dir as 1 | -1;

    const accel = (p.onGround ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL) * mobility.accelMul;
    const targetVx = dir * PHYSICS.MOVE_SPEED * mobility.speedMul;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

    // 4. Jump buffering + coyote time + variable jump cut
    p.coyote = p.onGround || p.climbing ? PHYSICS.COYOTE_TIME : Math.max(0, p.coyote - dt);
    p.jumpBuf = jumpJust ? PHYSICS.JUMP_BUFFER : Math.max(0, p.jumpBuf - dt);

    let justJumped = false;
    if (p.jumpBuf > 0 && p.coyote > 0) {
      p.vy = PHYSICS.JUMP_VEL * mobility.jumpMul;
      p.onGround = false;
      p.climbing = false;
      p.coyote = 0;
      p.jumpBuf = 0;
      p.sx = 0.82;
      p.sy = 1.22;
      p.jumpTimer = 0.11;
      p.landTimer = 0;
      justJumped = true;
      sfx.jump();
      this.spawnBurst(p.x + p.w / 2, p.y + p.h, "#d9c2a3", 5, 80);
    }

    if (!jumpHeld && p.vy < -160) {
      p.vy *= 0.48;
    }

    // 5. Vertical movement / gravity
    if (p.climbing && ladder) {
      const climbDir = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
      p.vy = climbDir * PHYSICS.CLIMB_SPEED * Math.max(0.85, mobility.speedMul);
    } else {
      p.vy = Math.min(PHYSICS.MAX_FALL, p.vy + PHYSICS.GRAVITY * dt);
    }

    // 6. Move & collide X
    p.x += p.vx * dt;
    if (p.x < 0) {
      p.x = 0;
      p.vx = 0;
    } else if (p.x + p.w > lvl.width) {
      p.x = lvl.width - p.w;
      p.vx = 0;
    }

    const solidPlatforms = this.getActivePlatforms();
    for (const plat of solidPlatforms) {
      if (plat.oneway) continue;
      if (aabbOverlap(p, plat)) {
        if (p.vx > 0) p.x = plat.x - p.w;
        else if (p.vx < 0) p.x = plat.x + plat.w;
        p.vx = 0;
      }
    }

    // 7. Move & collide Y
    const wasOnGround = p.onGround;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;

    // Catch cleanly at the bottom of a ladder instead of falling through platforms
    if (p.climbing && ladder && moveDown && p.y + p.h >= ladder.y + ladder.h) {
      p.y = ladder.y + ladder.h - p.h;
      p.vy = 0;
      p.climbing = false;
      p.onGround = true;
    }

    for (const plat of solidPlatforms) {
      if (!aabbOverlap(p, plat)) continue;
      if (plat.oneway) {
        if (shouldLandOneway(p.vy, prevBottom, plat.y, p.climbing, this.dropTimer > 0)) {
          p.y = plat.y - p.h;
          if (!wasOnGround && p.vy > 180) this.onLand();
          p.vy = 0;
          p.onGround = true;
        }
      } else {
        if (p.vy >= 0 && prevBottom <= plat.y + 18) {
          p.y = plat.y - p.h;
          if (!wasOnGround && p.vy > 180) this.onLand();
          p.vy = 0;
          p.onGround = true;
          p.climbing = false;
        } else if (p.vy < 0 && !p.climbing) {
          p.y = plat.y + plat.h;
          p.vy = 0;
        }
      }
    }

    // Moving platform collision & carry
    this.movingRt.forEach((rt, idx) => {
      const def = lvl.movingPlatforms[idx];
      const platRect: Rect = { x: rt.x, y: rt.y, w: def.w, h: def.h };
      if (p.vy >= 0 && prevBottom <= rt.prevY + 12 && aabbOverlap(p, platRect)) {
        p.y = rt.y - p.h;
        if (!wasOnGround && p.vy > 180) this.onLand();
        p.vy = 0;
        p.onGround = true;
        p.x += rt.x - rt.prevX;
      }
    });

    // 8. Spring pads
    for (const sp of lvl.springs) {
      const spRect: Rect = { x: sp.x, y: sp.y - 6, w: sp.w, h: 18 };
      if (p.vy >= -20 && aabbOverlap(p, spRect)) {
        p.vy = PHYSICS.SPRING_VEL;
        p.onGround = false;
        p.coyote = 0;
        p.sx = 0.74;
        p.sy = 1.3;
        sfx.spring();
        this.spawnBurst(sp.x + sp.w / 2, sp.y, "#ffb347", 12, 160);
      }
    }

    // 9. Animation & squash recovery
    p.sx += (1 - p.sx) * Math.min(1, dt * 14);
    p.sy += (1 - p.sy) * Math.min(1, dt * 14);
    if (p.onGround && Math.abs(p.vx) > 25) {
      p.walkDist += Math.abs(p.vx) * dt;
      sfx.step();
    }
    p.keyAngle += dt * (1.4 + (p.energy / 100) * 5.2);
    p.scarfPhase += dt * (3 + Math.abs(p.vx) * 0.025);
    p.blinkTimer -= dt;
    if (p.blinkTimer <= -0.14) p.blinkTimer = 2.2 + Math.random() * 2.5;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.jumpTimer > 0) p.jumpTimer = Math.max(0, p.jumpTimer - dt);
    if (p.landTimer > 0) p.landTimer = Math.max(0, p.landTimer - dt);

    // 10. Energy / wind-up pulse
    const nearBarrel = lvl.objects.some(
      (o) => o.kind === "barrel" && this.distSq(p, o) < 92 * 92,
    );
    const nearSave = lvl.objects.some(
      (o) => o.kind === "save" && o.activated && this.distSq(p, o) < 88 * 88,
    );
    p.energy = stepEnergy(p.energy, {
      moving: Math.abs(p.vx) > 20,
      climbing: p.climbing,
      onGround: p.onGround,
      nearBarrel,
      nearSave,
      justJumped,
      dt,
    });

    if (p.energy <= 0) {
      if (this.run.oil >= 2) {
        this.run.oil -= 2;
        p.energy = 65;
        this.warmOilTimer = Math.max(this.warmOilTimer, 14);
        p.invuln = 1.2;
        sfx.oil();
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#ffb347", 18, 170);
        this.cb.toast("۲ قطره روغنِ اضطراری تپشت را نجات داد!");
        this.pushHud(true);
      } else {
        this.hurtPlayer(true);
        return;
      }
    }

    // Abyss fall
    if (p.y > lvl.height + 60) {
      this.hurtPlayer(true);
      return;
    }

    // 11. Hazards & projectiles (pass prevBottom for fair stomp checks)
    this.updateHazards(dt, prevBottom);

    // 11b. Natural NPC citizen movement
    this.updateCitizens(dt);

    // 12. Interactive objects & pickups
    const prompt = this.updateObjects(interactJust, mobility.frostLevel);

    // 13. Camera follow & particles
    const lookAhead = p.facing * 75;
    const targetCamX = Math.max(0, Math.min(lvl.width - this.viewW, p.x + p.w / 2 + lookAhead - this.viewW * 0.5));
    const targetCamY = Math.max(0, Math.min(lvl.height - this.viewH, p.y + p.h / 2 - this.viewH * 0.54));
    this.cam.x += (targetCamX - this.cam.x) * Math.min(1, dt * 6.5);
    this.cam.y += (targetCamY - this.cam.y) * Math.min(1, dt * 6.5);
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    this.updateAmbientParticles(dt);

    // 14. Sync HUD efficiently (pushHud deduplicates via lastHudKey, so prompt transitions fire immediately)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08 || this.lastHudKey.split("|")[6] !== (prompt ?? "")) {
      this.hudSyncTimer = 0;
      this.pushHud(false, prompt);
    }
  }

  private onLadderCheck(): boolean {
    const p = this.player;
    const pc = p.x + p.w / 2;
    return this.level.ladders.some(
      (l) => pc >= l.x - 16 && pc <= l.x + 28 && p.y + p.h > l.y + 4 && p.y < l.y + l.h + 10,
    );
  }

  private onLand(): void {
    this.player.sx = 1.22;
    this.player.sy = 0.78;
    this.player.landTimer = 0.13;
    sfx.land();
    this.spawnBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h, "#cbb89d", 6, 90);
  }

  private getActivePlatforms(): Platform[] {
    return this.level.platforms.filter((pl) => !pl.lockedBy || this.unlockedIds.has(pl.lockedBy));
  }

  private distSq(a: Rect, b: Rect): number {
    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    return (ax - bx) ** 2 + (ay - by) ** 2;
  }

  private updateHazards(dt: number, prevBottom: number): void {
    const p = this.player;
    const hitBox: Rect = { x: p.x + 4, y: p.y + 4, w: p.w - 8, h: p.h - 6 };

    this.level.hazards.forEach((h, idx) => {
      if (h.kind === "spikes") {
        if (aabbOverlap(hitBox, { x: h.x + 4, y: h.y + 6, w: h.w - 8, h: h.h - 6 })) {
          this.hurtPlayer(false);
        }
      } else if (h.kind === "steamVent") {
        const phase = computeSteamPhase(this.elapsed, h.offset, h.period);
        if (phase === "telegraph" && Math.random() < dt * 16) {
          this.spawnParticle(h.x, h.y - 4, (Math.random() - 0.5) * 45, -70 - Math.random() * 40, 0.35, 3, "#ff9a3a", 0);
        } else if (phase === "active") {
          if (Math.random() < dt * 36) {
            this.spawnParticle(h.x + (Math.random() - 0.5) * 14, h.y - 8, (Math.random() - 0.5) * 28, -220 - Math.random() * 90, 0.48, 7, "#eef8ff", -40);
          }
          const steamRect: Rect =
            h.dir === "up"
              ? { x: h.x - 13, y: h.y - h.length, w: 26, h: h.length }
              : { x: h.x, y: h.y - 13, w: h.length, h: 26 };
          if (aabbOverlap(hitBox, steamRect)) {
            this.hurtPlayer(false);
          }
        }
      } else if (h.kind === "pendulum") {
        const ang = Math.sin(this.elapsed * h.speed + h.phase) * h.maxAngle;
        const bx = h.cx + Math.sin(ang) * h.length;
        const by = h.cy + Math.cos(ang) * h.length;
        const dx = p.x + p.w / 2 - bx;
        const dy = p.y + p.h / 2 - by;
        if (dx * dx + dy * dy < 28 * 28) {
          this.hurtPlayer(false);
        }
      } else if (h.kind === "drone") {
        const rt = this.dronesRt.get(idx);
        if (!rt) return;
        if (rt.dead) {
          rt.vy += 980 * dt;
          rt.y += rt.vy * dt;
          rt.rot += 5.5 * dt;
          return;
        }
        if (rt.telegraphing > 0) {
          rt.telegraphing -= dt;
          if (rt.telegraphing <= 0) {
            const dx = p.x + p.w / 2 - rt.x;
            const dy = p.y + p.h / 2 - rt.y;
            if (canDroneDetectAndFire(dx, dy, 460)) {
              const len = Math.max(1, Math.hypot(dx, dy));
              this.spawnBolt(rt.x, rt.y + 8, (dx / len) * 230, (dy / len) * 230);
            }
          }
        } else {
          rt.x += rt.dir * h.speed * dt;
          if (rt.x >= h.x1) {
            rt.x = h.x1;
            rt.dir = -1;
          } else if (rt.x <= h.x0) {
            rt.x = h.x0;
            rt.dir = 1;
          }
          rt.fireTimer -= dt;
          const dx = p.x + p.w / 2 - rt.x;
          const dy = p.y + p.h / 2 - rt.y;
          if (rt.fireTimer <= 0 && canDroneDetectAndFire(dx, dy, 420)) {
            rt.fireTimer = h.fireInterval;
            rt.telegraphing = 0.48;
            sfx.telegraph();
          }
        }
        const droneRect: Rect = { x: rt.x - 18, y: rt.y - 13, w: 36, h: 26 };
        const stompResult = checkDroneStomp(hitBox, prevBottom, p.vy, droneRect);
        if (stompResult === "stomp") {
          rt.dead = true;
          rt.vy = -85;
          rt.rot = 0;
          p.vy = PHYSICS.JUMP_VEL * 0.9;
          p.onGround = false;
          p.coyote = 0.08;
          p.jumpTimer = 0.1;
          p.sx = 0.84;
          p.sy = 1.2;
          this.run.score += 150;
          this.hitstop = 0.04;
          this.trauma = Math.min(1, this.trauma + 0.2);
          sfx.stomp();
          this.spawnBurst(rt.x, rt.y, "#ffb347", 14, 175);
          this.pushHud(true);
        } else if (stompResult === "hit") {
          this.hurtPlayer(false);
        }
      } else if (h.kind === "icicle") {
        const rt = this.iciclesRt.get(idx);
        if (!rt) return;
        if (rt.state === "idle") {
          const under = Math.abs(p.x + p.w / 2 - h.x) < 42 && p.y > h.y && p.y < h.y + h.dropDist;
          if (under) {
            rt.state = "shaking";
            rt.timer = 0.24;
            sfx.tick();
          }
        } else if (rt.state === "shaking") {
          rt.timer -= dt;
          if (rt.timer <= 0) {
            rt.state = "falling";
            rt.vy = 110;
          }
        } else if (rt.state === "falling") {
          rt.vy += 980 * dt;
          rt.y += rt.vy * dt;
          if (aabbOverlap(hitBox, { x: h.x - 8, y: rt.y, w: 16, h: 28 })) {
            this.hurtPlayer(false);
            rt.state = "done";
            this.spawnBurst(h.x, rt.y + 16, "#bff0ff", 12, 140);
          } else if (rt.y >= h.y + h.dropDist) {
            rt.state = "done";
            this.spawnBurst(h.x, rt.y + 14, "#bff0ff", 10, 120);
          }
        }
      }
    });

    // Update frost bolts
    for (const b of this.bolts) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        continue;
      }
      if (aabbOverlap(hitBox, { x: b.x - 6, y: b.y - 6, w: 12, h: 12 })) {
        b.active = false;
        this.spawnBurst(b.x, b.y, "#7fd0ff", 10, 130);
        this.hurtPlayer(false);
      }
    }
  }

  private hurtPlayer(instantRespawn: boolean): void {
    const p = this.player;
    if (!instantRespawn && p.invuln > 0) return;

    this.hitstop = 0.065;
    this.trauma = Math.min(1, this.trauma + 0.6);
    p.hitFlash = 0.14;
    sfx.hurt();
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#ff6a4a", 18, 190);

    if (!instantRespawn && p.energy > 36) {
      p.energy = Math.max(0, p.energy - 34);
      p.invuln = 1.1;
      p.vy = -260;
      p.vx = -p.facing * 180;
      this.pushHud(true);
      return;
    }

    // Lose 1 spare wind (life) and wake at checkpoint
    this.run.lives -= 1;
    if (this.run.lives <= 0) {
      this.run.lives = 0;
      this.pushHud(true);
      this.cb.gameOver();
      return;
    }

    this.cb.died(this.run.lives);
    p.x = this.checkpoint.x;
    p.y = this.checkpoint.y;
    p.vx = 0;
    p.vy = 0;
    p.energy = 100;
    p.invuln = 1.4;
    this.saveNow();
    this.pushHud(true);
  }

  private updateCitizens(dt: number): void {
    const px = this.player.x + this.player.w / 2;
    for (const o of this.level.objects) {
      if (o.kind !== "citizen") continue;
      const awake = !!o.activated || (!!o.requiresPuzzle && this.solvedIds.has(o.requiresPuzzle));
      if (!awake) continue;
      const rt = this.citizensRt.get(o.id);
      if (!rt) continue;

      if (rt.pauseTimer > 0) {
        rt.pauseTimer -= dt;
        rt.vx *= Math.max(0, 1 - dt * 10);
        if (Math.abs(rt.vx) < 2) rt.vx = 0;
        // Look gently toward the hero while resting when close
        if (Math.abs(px - rt.x) < 220) {
          rt.facing = px >= rt.x ? 1 : -1;
        }
        if (rt.pauseTimer <= 0) {
          rt.strideTimer = 1.6 + Math.random() * 2.2;
          if (rt.x <= rt.minX + 10) rt.facing = 1;
          else if (rt.x >= rt.maxX - 10) rt.facing = -1;
          else rt.facing = Math.random() > 0.45 ? (rt.facing === 1 ? -1 : 1) : rt.facing;
        }
      } else {
        const speed = 38;
        const targetVx = rt.facing * speed;
        rt.vx += (targetVx - rt.vx) * Math.min(1, dt * 4.5);
        rt.x += rt.vx * dt;
        rt.walkPhase += Math.abs(rt.vx) * dt * 0.14;
        rt.strideTimer -= dt;
        if (rt.x <= rt.minX) {
          rt.x = rt.minX;
          rt.pauseTimer = 0.9 + Math.random() * 1.3;
        } else if (rt.x >= rt.maxX) {
          rt.x = rt.maxX;
          rt.pauseTimer = 0.9 + Math.random() * 1.3;
        } else if (rt.strideTimer <= 0) {
          rt.pauseTimer = 0.7 + Math.random() * 1.4;
        }
      }
      o.x = rt.x - o.w / 2;
    }
  }

  private updateObjects(interactJust: boolean, frostLevel: number): string | null {
    const p = this.player;
    let prompt: string | null = null;

    for (const o of this.level.objects) {
      if (o.collected) continue;
      if (o.requiresPuzzle && !this.solvedIds.has(o.requiresPuzzle)) continue;

      const near = this.distSq(p, o) < 62 * 62;
      const touching = aabbOverlap(p, o);

      if (o.kind === "oil" && touching) {
        o.collected = true;
        this.run.oil += 1;
        this.run.score += 50;
        p.energy = Math.min(100, p.energy + 12);
        sfx.oil();
        this.spawnBurst(o.x + o.w / 2, o.y + o.h / 2, "#ffb347", 12, 130);
        this.pushHud(true);
        continue;
      }

      if (o.kind === "memory" && touching && o.memoryId) {
        o.collected = true;
        if (!this.run.memories.includes(o.memoryId)) {
          this.run.memories.push(o.memoryId);
        }
        this.run.score += 400;
        this.hitstop = 0.05;
        sfx.memory();
        this.spawnBurst(o.x + o.w / 2, o.y + o.h / 2, "#d6a8ff", 24, 180);
        this.saveNow();
        this.pushHud(true);
        this.cb.memory(o.memoryId);
        continue;
      }

      if (o.kind === "save" && near && !o.activated) {
        o.activated = true;
        this.checkpoint = { x: o.x, y: o.y + o.h - p.h };
        p.energy = 100;
        sfx.save();
        this.spawnBurst(o.x + o.w / 2, o.y + o.h / 2, "#ffe6b0", 16, 130);
        this.cb.toast("جای امن فعال شد و پیشرفت ذخیره گردید.");
        this.saveNow();
        this.pushHud(true);
      }

      if (!near) continue;

      if (o.kind === "barrel" && this.run.oil > 0 && (frostLevel > 0 || p.energy < 88 || this.warmOilTimer < 4)) {
        prompt = "روغن‌کاریِ گرمِ مفاصل";
        if (interactJust) {
          this.run.oil -= 1;
          this.warmOilTimer = 24;
          p.energy = 100;
          this.run.score += 100;
          sfx.oil();
          this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#ffb347", 18, 150);
          this.cb.toast("روغنِ گرم مفاصلت را روان کرد و تپش پر شد!");
          this.saveNow();
          this.pushHud(true);
        }
      } else if (o.kind === "puzzle" && !o.solved) {
        prompt = `گشودنِ «${o.label ?? "قفل"}»`;
        if (interactJust) {
          this.cb.interact(o);
        }
      } else if (o.kind === "dryGear" && !o.solved) {
        prompt = this.run.oil > 0 ? `روغن‌کاریِ «${o.label ?? "چرخ"}» (۱ روغن)` : "روغن لازم است (قطرهٔ روغن پیدا کن)";
        if (interactJust) {
          if (this.run.oil > 0) {
            this.run.oil -= 1;
            o.solved = true;
            if (o.unlockId) this.unlockedIds.add(o.unlockId);
            this.run.score += 150;
            this.hitstop = 0.045;
            sfx.gear();
            this.spawnBurst(o.x + o.w / 2, o.y + o.h / 2, "#ffb347", 18, 160);
            this.cb.toast("چرخ‌دندهٔ خشک آزاد شد و مسیر گشوده گشت!");
            this.saveNow();
            this.pushHud(true);
          } else {
            sfx.fail();
            this.cb.toast("به یک قطره روغن نیاز داری!");
          }
        }
      } else if (o.kind === "citizen" && !o.activated && (!o.requiresPuzzle || !this.solvedIds.has(o.requiresPuzzle))) {
        prompt = "روغن‌کاریِ رباتِ یخ‌زده";
        if (interactJust) {
          if (this.run.oil > 0) {
            this.run.oil -= 1;
            o.activated = true;
            this.run.score += 200;
            p.energy = Math.min(100, p.energy + 35);
            this.warmOilTimer = Math.max(this.warmOilTimer, 18);
            this.hitstop = 0.04;
            sfx.gear();
            this.spawnBurst(o.x + o.w / 2, o.y + o.h / 2, "#ffd27a", 22, 175);
            this.cb.toast("با ۱ قطره روغن رباتِ خورشیدی بیدار شد و مفاصلت گرم گشت!");
            this.saveNow();
            this.pushHud(true);
          } else {
            sfx.fail();
            this.cb.toast("برای بیدار کردنِ این ربات به ۱ قطره روغن نیاز داری!");
          }
        }
      } else if (o.kind === "seal" && !o.solved) {
        prompt = "خواندنِ مُهرِ حقیقت";
        if (interactJust) {
          o.solved = true;
          this.run.score += 300;
          sfx.memory();
          this.cb.interact(o);
        }
      } else if (o.kind === "exit") {
        const memMissing = o.requiresMemory && !this.run.memories.includes(o.requiresMemory);
        const sealObj = this.level.objects.find((item) => item.kind === "seal");
        const sealMissing = !!sealObj && !sealObj.solved;
        prompt = memMissing
          ? "ابتدا پارهٔ خاطرهٔ درخشان را بردار!"
          : sealMissing
            ? "ابتدا مُهرِ حقیقت را بخوان!"
            : `ورود به ${o.label ?? "فصلِ بعد"}`;
        if (interactJust) {
          if (memMissing) {
            sfx.fail();
            this.cb.toast("پیش از خروج، پارهٔ خاطرهٔ این فصل را بردار.");
          } else if (sealMissing) {
            sfx.fail();
            this.cb.toast("پیش از رفتن به بامِ خورشید، مُهرِ حقیقت را بخوان.");
          } else {
            const bonus = computeChapterBonus(this.chapterTime, this.run.lives);
            this.run.score += bonus;
            sfx.chapterClear();
            this.cb.chapterDone({
              chapter: this.chIdx,
              bonus,
              time: this.chapterTime,
            });
          }
        }
      } else if (o.kind === "sunKey") {
        const missing = [1, 2, 3, 4].filter((m) => !this.run.memories.includes(m));
        const reached = near || touching || interactJust;
        prompt = "کلیدِ کوک در جایگاهش گیر کرده است!";
        if (reached) {
          if (missing.length > 0) {
            missing.forEach((m) => this.run.memories.push(m));
          }
          o.collected = true;
          this.run.score += 1000;
          this.endingStartX = Math.max(3440, Math.min(3620, this.player.x));
          this.endingBeat = 0;
          this.player.x = this.endingStartX;
          this.player.y = 255 - this.player.h;
          this.player.vx = 0;
          this.player.vy = 0;
          this.player.facing = this.endingStartX <= 3560 ? 1 : -1;
          this.clearInputs();
          this.mode = "ending";
          this.endingT = 0;
          sfx.jump();
          this.spawnBurst(this.endingStartX + this.player.w / 2, 252, "#ffd27a", 12, 110);
          this.cb.ending();
        }
      }
    }

    return prompt;
  }

  private pushHud(force: boolean, prompt: string | null = null): void {
    const e = Math.round(this.player.energy);
    const low = e <= PHYSICS.LOW_ENERGY;
    const key = `${this.chIdx}|${e}|${this.run.oil}|${this.run.memories.join(",")}|${this.run.lives}|${this.run.score}|${prompt ?? ""}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.cb.hud({
      chapter: this.chIdx,
      energy: e,
      low,
      oil: this.run.oil,
      memories: [...this.run.memories],
      lives: this.run.lives,
      score: this.run.score,
      prompt,
    });
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string,
    gravity = 0,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.color = color;
    p.gravity = gravity;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.spawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd - 40, 0.35 + Math.random() * 0.3, 2.5 + Math.random() * 2.5, color, 280);
    }
  }

  private spawnBolt(x: number, y: number, vx: number, vy: number): void {
    const b = this.bolts.find((item) => !item.active);
    if (!b) return;
    b.active = true;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.life = 2.6;
  }

  private updateAmbientParticles(dt: number): void {
    const theme = this.level.theme;
    const density = this.graphicsQuality === "low" ? 8 : this.graphicsQuality === "medium" ? 15 : 24;
    if (Math.random() < dt * density) {
      const x = this.cam.x + Math.random() * this.viewW;
      const y = theme.particle === "sparks" || theme.particle === "steam" ? this.cam.y + this.viewH : this.cam.y - 10;
      if (theme.particle === "snow") {
        this.spawnParticle(x, y, -18 + Math.random() * 12, 42 + Math.random() * 35, 6.5, 2 + Math.random() * 2.2, "rgba(220,242,255,0.75)", 0);
      } else if (theme.particle === "steam") {
        this.spawnParticle(x, y, (Math.random() - 0.5) * 20, -45 - Math.random() * 30, 4.5, 4 + Math.random() * 4, "rgba(240,220,200,0.22)", 0);
      } else if (theme.particle === "stars") {
        this.spawnParticle(x, this.cam.y + Math.random() * this.viewH, 0, -10, 3.0, 2, "rgba(214,168,255,0.65)", 0);
      } else {
        this.spawnParticle(x, y, (Math.random() - 0.5) * 35, -65 - Math.random() * 45, 3.5, 2.5, "#ffb347", 0);
      }
    }

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;
    const theme = this.level.theme;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Sky gradient & painted backdrop
    const dawnMix = this.mode === "ending" ? Math.min(1, this.endingT / 8) : 0;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (dawnMix > 0) {
      grad.addColorStop(0, this.lerpHex("#140b18", "#3b4275", dawnMix));
      grad.addColorStop(0.55, this.lerpHex("#2a1820", "#c46b45", dawnMix));
      grad.addColorStop(1, this.lerpHex("#362018", "#ffd085", dawnMix));
    } else {
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(1, theme.skyBottom);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Menu mode displays dedicated Key Art backdrop cleanly
    if (this.mode === "menu" && isImgOk(this.assets.titleBackdrop)) {
      this.drawCoverImage(ctx, this.assets.titleBackdrop, w, h, Math.sin(this.elapsed * 0.15) * 8, 1.03);
      ctx.fillStyle = "rgba(6, 9, 19, 0.25)";
      ctx.fillRect(0, 0, w, h);

      // Floating snow/dust motes over Title Key Art
      for (const pt of this.particles) {
        if (!pt.active) continue;
        const alpha = Math.max(0, Math.min(1, pt.life / Math.min(pt.maxLife, 0.8)));
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x - this.cam.x, pt.y - this.cam.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      return;
    }

    // Clean Act 1 -> Act 2 camera crossfade (world fades out 7.2..8.4s after 4-frame shutoff finishes, City fades in 7.9..9.1s)
    const worldFade =
      this.mode === "ending" ? Math.max(0, Math.min(1, 1 - (this.endingT - 7.2) / 1.2)) : 1;
    const cityFade =
      this.mode === "ending" ? Math.max(0, Math.min(1, (this.endingT - 7.9) / 1.2)) : 0;

    // 2. Parallax background layers (painted artwork + ending sunrise)
    if (worldFade > 0.01) {
      ctx.save();
      ctx.globalAlpha = worldFade;
      this.renderParallax(ctx, w, h, dawnMix);
      ctx.restore();
    }

    // 3. Camera shake & Foreground Level World (fades away completely in Act 2 so City panorama isn't occluded)
    if (worldFade > 0.01) {
      const shake = this.trauma * this.trauma;
      const sx = (Math.random() * 2 - 1) * shake * 12;
      const sy = (Math.random() * 2 - 1) * shake * 12;

      ctx.save();
      ctx.globalAlpha = worldFade;
      ctx.translate(Math.round(-this.cam.x + sx), Math.round(-this.cam.y + sy));

      // 4. Ladders
      for (const lad of this.level.ladders) {
        this.drawLadder(ctx, lad.x, lad.y, lad.h);
      }

      // 5. Platforms & Moving Platforms
      for (const pl of this.getActivePlatforms()) {
        this.drawPlatform(ctx, pl);
      }
      this.movingRt.forEach((rt, idx) => {
        const def = this.level.movingPlatforms[idx];
        const locked = !!def.lockedBy && !this.unlockedIds.has(def.lockedBy);
        ctx.strokeStyle = locked ? "rgba(127, 196, 255, 0.28)" : "rgba(217, 164, 65, 0.42)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(def.x + def.w / 2, def.y);
        ctx.lineTo(def.x + def.dx + def.w / 2, def.y + def.dy);
        ctx.stroke();
        ctx.setLineDash([]);
        this.drawPlatform(ctx, { x: rt.x, y: rt.y, w: def.w, h: def.h, kind: locked ? "ice" : "brass" });
        if (locked) {
          ctx.fillStyle = "rgba(14, 24, 42, 0.85)";
          ctx.beginPath();
          ctx.arc(rt.x + def.w / 2, rt.y + def.h / 2, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#8fd4ff";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      });

      // 5b. Decorative clockwork railings behind foreground objects
      if (this.graphicsQuality !== "low") {
        for (const pl of this.getActivePlatforms()) {
          this.drawRailing(ctx, pl);
        }
      }

      // 5c. Overhead Sun Rail, Giant Screw & Ornate Sun Wheel (Chapter 6 summit & Ending Act 1)
      if (this.chIdx === 5) {
        this.drawSunRailSystem(ctx);
      }

      // 6. Spring pads
      for (const sp of this.level.springs) {
        this.drawGlow(ctx, this.glowAmber, sp.x + sp.w / 2, sp.y, 34, 0.45);
        if (isImgOk(this.assets.springPad)) {
          const aspect = this.assets.springPad.naturalWidth / this.assets.springPad.naturalHeight;
          const dh = 34;
          const dw = dh * aspect;
          ctx.drawImage(this.assets.springPad, sp.x + sp.w / 2 - dw / 2, sp.y + 12 - dh, dw, dh);
        } else {
          ctx.fillStyle = "#5c3b1e";
          ctx.fillRect(sp.x, sp.y + 4, sp.w, 8);
          ctx.fillStyle = "#ffb347";
          ctx.fillRect(sp.x + 2, sp.y - 2, sp.w - 4, 6);
        }
      }

      // 7. Objects
      for (const o of this.level.objects) {
        if (o.collected) continue;
        if (o.requiresPuzzle && !this.solvedIds.has(o.requiresPuzzle) && o.kind !== "citizen" && o.kind !== "exit") continue;
        this.drawObject(ctx, o);
      }

      // 8. Hazards & Frost Bolts (hidden during peaceful ending finale)
      if (this.mode !== "ending") {
        this.renderHazards(ctx);
      }

      // 9. Player & Ending Act 1 Tragic Collapse
      if (this.mode === "ending") {
        this.drawEndingAct1Hero(ctx);
      } else {
        this.drawPlayer(ctx);
      }

      // 10. Particles
      for (const pt of this.particles) {
        if (!pt.active) continue;
        const alpha = Math.max(0, Math.min(1, pt.life / Math.min(pt.maxLife, 0.8)));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    }

    // 10b. Ending Act 2: Panoramic City of Robots Awakening (camera completely off fallen hero!)
    if (this.mode === "ending" && cityFade > 0.01) {
      this.drawCityOfRobotsAwakening(ctx, w, h, cityFade);
    }

    // 11. Low-energy cold darkness vignette
    if (this.mode === "play" && this.player.energy < 35) {
      const intensity = (35 - this.player.energy) / 35;
      const pulse = 0.75 + 0.25 * Math.sin(this.elapsed * 9);
      const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, Math.max(w, h) * 0.68);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, `rgba(180, 30, 20, ${0.42 * intensity * pulse})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  private getCoverRect(
    img: HTMLImageElement,
    w: number,
    h: number,
    panX = 0,
    zoom = 1,
  ): { dx: number; dy: number; dw: number; dh: number } {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (w - dw) * 0.5 + panX;
    const dy = (h - dh) * 0.5;
    return { dx, dy, dw, dh };
  }

  private drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    w: number,
    h: number,
    panX = 0,
    zoom = 1,
  ): void {
    const r = this.getCoverRect(img, w, h, panX, zoom);
    ctx.drawImage(img, r.dx, r.dy, r.dw, r.dh);
  }

  private drawSeamlessParallaxBg(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    w: number,
    h: number,
    scrollX: number,
    alpha = 1,
  ): void {
    const scale = Math.max(h / img.naturalHeight, (w * 1.15) / img.naturalWidth);
    const tileW = img.naturalWidth * scale;
    const tileH = img.naturalHeight * scale;
    const dy = (h - tileH) * 0.5;
    const period = tileW * 2;
    const rawShift = ((scrollX % period) + period) % period;

    ctx.save();
    ctx.globalAlpha = alpha;
    for (let k = -1; k <= Math.ceil((w + period) / tileW); k++) {
      const x = k * tileW - rawShift;
      if (x + tileW < -4 || x > w + 4) continue;
      if (Math.abs(k) % 2 === 1) {
        ctx.save();
        ctx.translate(x + tileW, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, tileW, tileH);
        ctx.restore();
      } else {
        ctx.drawImage(img, x, dy, tileW, tileH);
      }
    }
    ctx.restore();
  }

  private renderParallax(ctx: CanvasRenderingContext2D, w: number, h: number, dawnMix: number): void {
    const t = this.elapsed;
    const chImg = this.assets.chBg[this.chIdx];

    if (isImgOk(chImg)) {
      this.drawSeamlessParallaxBg(ctx, chImg, w, h, this.cam.x * 0.16, 0.94);
    }

    if (dawnMix > 0 && isImgOk(this.assets.endingSunrise)) {
      ctx.save();
      ctx.globalAlpha = dawnMix * 0.35;
      this.drawCoverImage(ctx, this.assets.endingSunrise, w, h, 0, 1.02);
      ctx.restore();
    }

    // Cached atmospheric contrast scrim so playable platforms, traps & protagonist pop cleanly
    if (!this.scrimDark || !this.scrimWarm || this.scrimH !== h) {
      this.scrimH = h;
      const warm = ctx.createLinearGradient(0, 0, 0, h);
      warm.addColorStop(0, "rgba(18, 12, 24, 0.14)");
      warm.addColorStop(1, "rgba(28, 16, 12, 0.24)");
      this.scrimWarm = warm;

      const dark = ctx.createLinearGradient(0, 0, 0, h);
      dark.addColorStop(0, "rgba(6, 9, 19, 0.28)");
      dark.addColorStop(0.55, "rgba(8, 11, 22, 0.36)");
      dark.addColorStop(1, "rgba(5, 7, 15, 0.56)");
      this.scrimDark = dark;
    }
    ctx.fillStyle = dawnMix > 0.3 ? this.scrimWarm : this.scrimDark;
    ctx.fillRect(0, 0, w, h);
  }

  private drawGearShape(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    teeth: number,
    th: number,
    fill: string,
    stroke: string,
  ): void {
    const step = (Math.PI * 2) / teeth;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const b = i * step;
      const pts: [number, number][] = [
        [b - step * 0.45, r],
        [b - step * 0.22, r],
        [b - step * 0.14, r + th],
        [b + step * 0.14, r + th],
        [b + step * 0.22, r],
      ];
      pts.forEach(([a, rr], j) => {
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (i === 0 && j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }

  private getBrassPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.brassPattern) return this.brassPattern;
    if (isImgOk(this.assets.brassPlate)) {
      const off = document.createElement("canvas");
      off.width = 256;
      off.height = 256;
      const octx = off.getContext("2d");
      if (octx) {
        octx.drawImage(this.assets.brassPlate, 0, 0, 256, 256);
        octx.fillStyle = "rgba(12, 9, 14, 0.42)";
        octx.fillRect(0, 0, 256, 256);
        this.brassPattern = ctx.createPattern(off, "repeat");
      }
    }
    return this.brassPattern;
  }

  private getStonePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.stonePattern) return this.stonePattern;
    if (isImgOk(this.assets.tileStone)) {
      const off = document.createElement("canvas");
      off.width = 256;
      off.height = 192;
      const octx = off.getContext("2d");
      if (octx) {
        octx.fillStyle = "#141826";
        octx.fillRect(0, 0, 256, 192);
        const rows = 4;
        const rh = 192 / rows;
        const srcH = this.assets.tileStone.naturalHeight;
        const srcW = this.assets.tileStone.naturalWidth;
        for (let r = 0; r < rows; r++) {
          const offsetX = r % 2 === 1 ? -64 : 0;
          for (let tx = offsetX; tx < 256; tx += 128) {
            // Sample lower carved stone portion (avoid repeating snowy top crust inside wall)
            octx.drawImage(this.assets.tileStone, 0, srcH * 0.32, srcW, srcH * 0.68, tx, r * rh, 128, rh);
            octx.strokeStyle = "rgba(7, 10, 18, 0.72)";
            octx.lineWidth = 2;
            octx.strokeRect(tx + 0.5, r * rh + 0.5, 127, rh - 1);
          }
        }
        octx.fillStyle = "rgba(12, 16, 28, 0.36)";
        octx.fillRect(0, 0, 256, 192);
        this.stonePattern = ctx.createPattern(off, "repeat");
      }
    }
    return this.stonePattern;
  }

  private getIcePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.icePattern) return this.icePattern;
    if (isImgOk(this.assets.tileIce)) {
      const off = document.createElement("canvas");
      off.width = 256;
      off.height = 192;
      const octx = off.getContext("2d");
      if (octx) {
        octx.fillStyle = "#0e2238";
        octx.fillRect(0, 0, 256, 192);
        const rows = 4;
        const rh = 192 / rows;
        const srcH = this.assets.tileIce.naturalHeight;
        const srcW = this.assets.tileIce.naturalWidth;
        for (let r = 0; r < rows; r++) {
          const offsetX = r % 2 === 1 ? -64 : 0;
          for (let tx = offsetX; tx < 256; tx += 128) {
            octx.drawImage(this.assets.tileIce, 0, srcH * 0.25, srcW, srcH * 0.75, tx, r * rh, 128, rh);
            octx.strokeStyle = "rgba(9, 22, 40, 0.55)";
            octx.lineWidth = 2;
            octx.strokeRect(tx + 0.5, r * rh + 0.5, 127, rh - 1);
          }
        }
        octx.fillStyle = "rgba(10, 24, 42, 0.32)";
        octx.fillRect(0, 0, 256, 192);
        this.icePattern = ctx.createPattern(off, "repeat");
      }
    }
    return this.icePattern;
  }

  private drawHorizTiled(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const tileW = h * (img.naturalWidth / img.naturalHeight);
    if (tileW <= 1) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (let tx = x; tx < x + w; tx += tileW - 1) {
      ctx.drawImage(img, tx, y, tileW, h);
    }
    ctx.restore();
  }

  private drawRailing(ctx: CanvasRenderingContext2D, pl: Platform): void {
    if (pl.w < 260 || pl.h < 22 || pl.lockedBy) return;
    const railImg =
      pl.kind === "stone" || pl.kind === "bridge"
        ? this.assets.railingIron
        : this.assets.railingBrass;
    if (!isImgOk(railImg)) return;

    // Skip rail if spikes sit directly on this slab edge
    const hasSpikes = this.level.hazards.some(
      (hz) => hz.kind === "spikes" && hz.x + hz.w > pl.x && hz.x < pl.x + pl.w && Math.abs(hz.y + hz.h - pl.y) < 18,
    );
    if (hasSpikes) return;

    const railH = 40;
    const margin = 24;
    const rw = Math.min(pl.w - margin * 2, 460);
    if (rw < 120) return;

    ctx.save();
    ctx.globalAlpha = 0.72;
    this.drawHorizTiled(ctx, railImg, pl.x + margin, pl.y - railH + 4, rw, railH);
    ctx.restore();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, pl: Platform): void {
    const kind = pl.kind ?? "stone";
    if (kind === "brass") {
      const pat = this.getBrassPattern(ctx);
      ctx.fillStyle = pat ?? "#2b1f16";
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      if (isImgOk(this.assets.tileBrass)) {
        const th = Math.min(Math.max(pl.h, 28), 44);
        this.drawHorizTiled(ctx, this.assets.tileBrass, pl.x, pl.y - 2, pl.w, th);
      } else {
        const railGrad = ctx.createLinearGradient(0, pl.y, 0, pl.y + 10);
        railGrad.addColorStop(0, "#ffd27a");
        railGrad.addColorStop(1, "#6b451c");
        ctx.fillStyle = railGrad;
        ctx.fillRect(pl.x, pl.y, pl.w, 10);
      }
    } else if (kind === "ice") {
      const pat = this.getIcePattern(ctx);
      if (pat) {
        ctx.fillStyle = pat;
      } else {
        const iceGrad = ctx.createLinearGradient(0, pl.y, 0, pl.y + Math.min(pl.h, 160));
        iceGrad.addColorStop(0, "#1d3b5c");
        iceGrad.addColorStop(0.5, "#12243b");
        iceGrad.addColorStop(1, "#0b1526");
        ctx.fillStyle = iceGrad;
      }
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      if (isImgOk(this.assets.tileIce)) {
        const th = Math.min(Math.max(pl.h + 4, 28), 42);
        this.drawHorizTiled(ctx, this.assets.tileIce, pl.x, pl.y - 2, pl.w, th);
      }
    } else if (kind === "bridge") {
      if (isImgOk(this.assets.tileBridge)) {
        const th = Math.max(pl.h, 28);
        this.drawHorizTiled(ctx, this.assets.tileBridge, pl.x, pl.y - 2, pl.w, th);
      } else {
        ctx.fillStyle = "#3b2713";
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
        ctx.fillStyle = "#ffb347";
        ctx.fillRect(pl.x, pl.y, pl.w, 4);
      }
    } else {
      const pat = this.getStonePattern(ctx);
      if (pat) {
        ctx.fillStyle = pat;
      } else {
        const stoneGrad = ctx.createLinearGradient(0, pl.y, 0, pl.y + Math.min(pl.h, 160));
        stoneGrad.addColorStop(0, "#24293d");
        stoneGrad.addColorStop(0.5, "#191c2b");
        stoneGrad.addColorStop(1, "#0f111c");
        ctx.fillStyle = stoneGrad;
      }
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      if (isImgOk(this.assets.tileStone)) {
        const th = Math.min(Math.max(pl.h, 28), 42);
        this.drawHorizTiled(ctx, this.assets.tileStone, pl.x, pl.y - 2, pl.w, th);
      } else {
        ctx.fillStyle = "#6c7ca3";
        ctx.fillRect(pl.x, pl.y, pl.w, 6);
      }
    }
  }

  private drawLadder(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
    if (isImgOk(this.assets.ladderSegment)) {
      const lw = 34;
      const segH = lw * (this.assets.ladderSegment.naturalHeight / this.assets.ladderSegment.naturalWidth);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - lw / 2, y, lw, h);
      ctx.clip();
      for (let ty = y; ty < y + h; ty += segH - 2) {
        ctx.drawImage(this.assets.ladderSegment, x - lw / 2, ty, lw, segH);
      }
      ctx.restore();
      return;
    }
    ctx.strokeStyle = "#d9a441";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x - 10, y + h);
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + 10, y + h);
    for (let ry = y + 12; ry < y + h; ry += 18) {
      ctx.moveTo(x - 10, ry);
      ctx.lineTo(x + 10, ry);
    }
    ctx.stroke();
  }

  private drawObject(ctx: CanvasRenderingContext2D, o: Obj): void {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const by = o.y + o.h;
    const bob = Math.sin(this.elapsed * 3.5 + o.x * 0.02) * 4;

    if (o.kind === "barrel") {
      this.drawGlow(ctx, this.glowAmber, cx, cy, 74, 0.78);
      if (isImgOk(this.assets.barrel)) {
        const aspect = this.assets.barrel.naturalWidth / this.assets.barrel.naturalHeight;
        const dh = 74;
        const dw = dh * aspect;
        ctx.drawImage(this.assets.barrel, cx - dw / 2, by - dh + 4, dw, dh);
      } else {
        ctx.fillStyle = "#6e3f1d";
        ctx.fillRect(o.x + 4, o.y + 4, o.w - 8, o.h - 4);
        ctx.strokeStyle = "#d9a441";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(o.x + 4, o.y + 4, o.w - 8, o.h - 4);
        ctx.fillStyle = "#ffb347";
        ctx.fillRect(o.x + 2, o.y + 16, o.w - 4, 6);
        ctx.fillRect(o.x + 2, o.y + 38, o.w - 4, 6);
      }
    } else if (o.kind === "save") {
      if (o.activated) {
        this.drawGlow(ctx, this.glowMint, cx, cy, 82, 0.8);
      }
      if (isImgOk(this.assets.savePedestal)) {
        const aspect = this.assets.savePedestal.naturalWidth / this.assets.savePedestal.naturalHeight;
        const dh = 74;
        const dw = dh * aspect;
        ctx.save();
        ctx.globalAlpha = o.activated ? 1 : 0.62;
        ctx.drawImage(this.assets.savePedestal, cx - dw / 2, by - dh + 2, dw, dh);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(o.activated ? this.elapsed * 1.4 : 0);
        this.drawGearShape(ctx, 0, 0, 18, 10, 6, o.activated ? "#d9a441" : "#4a4a5e", o.activated ? "#ffe6b0" : "#7c7c96");
        ctx.fillStyle = o.activated ? "#7fffa0" : "#222330";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (o.kind === "oil") {
      this.drawGlow(ctx, this.glowAmber, cx, cy + bob, 32, 0.55);
      if (isImgOk(this.assets.oilDrop)) {
        const aspect = this.assets.oilDrop.naturalWidth / this.assets.oilDrop.naturalHeight;
        const dh = 36;
        const dw = dh * aspect;
        ctx.drawImage(this.assets.oilDrop, cx - dw / 2, cy + bob - dh / 2, dw, dh);
      } else {
        ctx.save();
        ctx.translate(cx, cy + bob);
        ctx.fillStyle = "#ffb347";
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.quadraticCurveTo(11, 2, 0, 12);
        ctx.quadraticCurveTo(-11, 2, 0, -12);
        ctx.fill();
        ctx.restore();
      }
    } else if (o.kind === "dryGear") {
      if (o.solved) this.drawGlow(ctx, this.glowAmber, cx, cy, 46, 0.72);
      const gearImg = o.solved && isImgOk(this.assets.oiledGear) ? this.assets.oiledGear : this.assets.dryGear;
      if (isImgOk(gearImg)) {
        const aspect = gearImg.naturalWidth / gearImg.naturalHeight;
        const dh = 52;
        const dw = dh * aspect;
        ctx.save();
        ctx.translate(cx, by - dh / 2 + 2);
        if (o.solved) ctx.rotate(this.elapsed * 0.75);
        ctx.drawImage(gearImg, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(o.solved ? this.elapsed * 2 : 0);
        this.drawGearShape(ctx, 0, 0, 16, 8, 5, o.solved ? "#d9a441" : "#614232", o.solved ? "#ffe6b0" : "#9c6d4e");
        ctx.restore();
      }
    } else if (o.kind === "puzzle") {
      const done = !!o.solved;
      this.drawGlow(ctx, done ? this.glowMint : this.glowAmber, cx, cy, 68, done ? 0.85 : 0.65);
      const sprite = done ? this.assets.consoleActive : this.assets.consoleDormant;
      if (isImgOk(sprite)) {
        const aspect = sprite.naturalWidth / sprite.naturalHeight;
        const dh = 76;
        const dw = dh * aspect;
        ctx.drawImage(sprite, cx - dw / 2, by - dh + 2, dw, dh);
      } else {
        const pat = this.getBrassPattern(ctx);
        ctx.fillStyle = pat ?? "#221b2b";
        ctx.beginPath();
        ctx.roundRect(o.x + 4, o.y + 6, o.w - 8, o.h - 6, [10, 10, 3, 3]);
        ctx.fill();
        ctx.strokeStyle = done ? "#7fffa0" : "#d9a441";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    } else if (o.kind === "memory") {
      ctx.save();
      ctx.translate(cx, cy + bob);
      this.drawGlow(ctx, this.glowViolet, 0, 0, 52, 0.92);
      ctx.rotate(Math.sin(this.elapsed * 2) * 0.14);
      if (isImgOk(this.assets.memoryShard)) {
        const aspect = this.assets.memoryShard.naturalWidth / this.assets.memoryShard.naturalHeight;
        const dh = 46;
        const dw = dh * aspect;
        ctx.drawImage(this.assets.memoryShard, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.fillStyle = "#e6c8ff";
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (o.kind === "seal") {
      ctx.save();
      ctx.translate(cx, cy + bob * 0.5);
      this.drawGlow(ctx, o.solved ? this.glowMint : this.glowViolet, 0, 0, 48, 0.82);
      if (isImgOk(this.assets.truthSeal)) {
        ctx.rotate(Math.sin(this.elapsed * 1.3) * 0.08);
        ctx.drawImage(this.assets.truthSeal, -24, -24, 48, 48);
      } else {
        ctx.strokeStyle = o.solved ? "#7fffa0" : "#d6a8ff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#291842";
        ctx.fill();
      }
      ctx.restore();
    } else if (o.kind === "citizen") {
      const awake = !!o.activated || (!!o.requiresPuzzle && this.solvedIds.has(o.requiresPuzzle));
      const awakeSprite = isImgOk(this.assets.solarRobotAwake) ? this.assets.solarRobotAwake : this.assets.citizenAwake;
      const sleepSprite = isImgOk(this.assets.solarRobotSleep) ? this.assets.solarRobotSleep : this.assets.citizenSleep;
      const sprite = awake ? awakeSprite : sleepSprite;
      const rt = this.citizensRt.get(o.id);
      const isMoving = awake && rt && Math.abs(rt.vx) > 5;
      const strideLift = isMoving && rt ? Math.abs(Math.sin(rt.walkPhase * 2)) * 2.4 : 0;
      const bodyLean = isMoving && rt ? Math.sin(rt.walkPhase * 2) * 0.035 * rt.facing : 0;
      const breath = awake && !isMoving ? Math.sin(this.elapsed * 2.2 + o.x * 0.02) * 0.015 : 0;
      const drawX = rt ? rt.x : cx;
      if (awake) {
        this.drawGlow(ctx, this.glowAmber, drawX, by - 30 - strideLift, 44, 0.6);
      }
      ctx.save();
      ctx.translate(drawX, by - strideLift + 2);
      if (awake && rt) {
        ctx.scale(rt.facing, 1 + breath);
        ctx.rotate(bodyLean);
      }
      if (isImgOk(sprite)) {
        const aspect = sprite.naturalWidth / sprite.naturalHeight;
        const dh = 66;
        const dw = dh * aspect;
        ctx.drawImage(sprite, -dw / 2, -dh, dw, dh);
      } else {
        ctx.fillStyle = awake ? "#9b6b3e" : "#2f384f";
        ctx.fillRect(-13, -40, 26, 30);
        ctx.fillStyle = awake ? "#c98f3a" : "#3f4c68";
        ctx.fillRect(-10, -54, 20, 14);
      }
      ctx.restore();
    } else if (o.kind === "exit") {
      const open = !o.requiresPuzzle || this.solvedIds.has(o.requiresPuzzle);
      const nextTheme = LEVELS[Math.min(LEVELS.length - 1, this.chIdx + 1)]().theme;
      const chapterGate = this.assets.gateChapters[this.chIdx];
      if (open) {
        this.drawGlow(ctx, this.glowAmber, cx, cy, 80, 0.52);
      }
      const gateImg = open && isImgOk(chapterGate)
        ? chapterGate
        : open
          ? this.assets.gateOpen
          : this.assets.gateLocked;
      if (isImgOk(gateImg)) {
        const aspect = gateImg.naturalWidth / gateImg.naturalHeight;
        const dh = open && isImgOk(chapterGate) ? 108 : 96;
        const dw = dh * aspect;
        ctx.drawImage(gateImg, cx - dw / 2, by - dh + 3, dw, dh);
      } else {
        ctx.fillStyle = open ? nextTheme.skyBottom : "#181320";
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, [30, 30, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = open ? nextTheme.accent : "#5a4d66";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    } else if (o.kind === "sunKey") {
      // Giant Wind-up Key wedged crookedly inside its engraved brass pedestal socket on Summit Terrace (deckY = 255)
      const screwX = 3560;
      const deckY = 255;
      const s = 128 / 512;
      const dw = 427 * s;
      const dh = 512 * s;
      const dx = screwX - 191 * s;
      const dy = deckY - 508 * s;
      this.drawGlow(ctx, this.glowAmber, screwX + 14, deckY - 90, 96, 0.85 + Math.sin(this.elapsed * 3) * 0.08);
      if (isImgOk(this.assets.sunKeyStuck)) {
        ctx.drawImage(this.assets.sunKeyStuck, dx, dy, dw, dh);
      } else if (isImgOk(this.assets.sunKey)) {
        const aspect = this.assets.sunKey.naturalWidth / this.assets.sunKey.naturalHeight;
        const kh = 74;
        const kw = kh * aspect;
        ctx.drawImage(this.assets.sunKey, screwX - kw / 2, 186 - kh / 2, kw, kh);
      }
    }
  }

  private renderHazards(ctx: CanvasRenderingContext2D): void {
    this.level.hazards.forEach((h, idx) => {
      if (h.kind === "spikes") {
        if (isImgOk(this.assets.frostSpikes)) {
          const sh = h.h + 10;
          this.drawHorizTiled(ctx, this.assets.frostSpikes, h.x, h.y - 6, h.w, sh);
        } else {
          const count = Math.max(2, Math.floor(h.w / 14));
          const sw = h.w / count;
          for (let i = 0; i < count; i++) {
            const sx = h.x + i * sw;
            ctx.fillStyle = "#7fd0ff";
            ctx.beginPath();
            ctx.moveTo(sx, h.y + h.h);
            ctx.lineTo(sx + sw / 2, h.y);
            ctx.lineTo(sx + sw, h.y + h.h);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else if (h.kind === "steamVent") {
        const phase = computeSteamPhase(this.elapsed, h.offset, h.period);
        const jitter = phase === "telegraph" ? Math.sin(this.elapsed * 45) * 2.5 : 0;
        if (isImgOk(this.assets.steamValve)) {
          const aspect = this.assets.steamValve.naturalWidth / this.assets.steamValve.naturalHeight;
          const dh = 46;
          const dw = dh * aspect;
          ctx.drawImage(this.assets.steamValve, h.x - dw / 2 + jitter, h.y - dh + 10, dw, dh);
        } else {
          ctx.fillStyle = phase === "telegraph" ? "#ff7a4a" : "#6a4c32";
          ctx.fillRect(h.x - 14 + jitter, h.y - 8, 28, 10);
        }
        if (phase === "telegraph") {
          ctx.strokeStyle = "rgba(255, 140, 66, 0.7)";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(h.x, h.y - 16);
          ctx.lineTo(h.x, h.y - h.length);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (h.kind === "pendulum") {
        const ang = Math.sin(this.elapsed * h.speed + h.phase) * h.maxAngle;
        const bx = h.cx + Math.sin(ang) * h.length;
        const by = h.cy + Math.cos(ang) * h.length;
        // Overhead structural beam & riveted ceiling bracket at top of swinging chain
        ctx.fillStyle = "#2b1d14";
        ctx.fillRect(h.cx - 8, h.cy - 280, 16, 252);
        ctx.strokeStyle = "#8a6b42";
        ctx.lineWidth = 2;
        ctx.strokeRect(h.cx - 8, h.cy - 280, 16, 252);
        // Chain rod & links from iron pulley ring down to saw hub
        ctx.strokeStyle = "#5a4228";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(h.cx, h.cy + 4);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.strokeStyle = "#e3b25a";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(h.cx, h.cy + 4);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.setLineDash([]);
        if (isImgOk(this.assets.pendulumMount)) {
          const aspect = this.assets.pendulumMount.naturalWidth / this.assets.pendulumMount.naturalHeight;
          const mh = 54;
          const mw = mh * aspect;
          ctx.drawImage(this.assets.pendulumMount, h.cx - mw / 2, h.cy - mh * 0.78, mw, mh);
        } else {
          this.drawPaintedGearSprite(ctx, h.cx, h.cy, 34, -ang * 1.4);
          ctx.fillStyle = "#d9a441";
          ctx.beginPath();
          ctx.arc(h.cx, h.cy, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(this.elapsed * 5.2);
        if (isImgOk(this.assets.pendulumSaw)) {
          ctx.drawImage(this.assets.pendulumSaw, -32, -32, 64, 64);
        } else {
          this.drawGearShape(ctx, 0, 0, 22, 10, 6, "#c4703a", "#ffe6b0");
        }
        ctx.restore();
      } else if (h.kind === "drone") {
        const rt = this.dronesRt.get(idx);
        if (!rt || (rt.dead && rt.y > this.level.height + 60)) return;
        ctx.save();
        const hover = rt.dead ? 0 : Math.sin(this.elapsed * 4 + idx) * 4;
        ctx.translate(rt.x, rt.y + hover);
        if (rt.dead) {
          ctx.rotate(rt.rot);
          ctx.globalAlpha = 0.72;
        } else {
          const tdx = this.player.x + 14 - rt.x;
          const tdy = this.player.y + 20 - rt.y;
          if (rt.telegraphing > 0 && tdy >= 0) {
            ctx.strokeStyle = "rgba(255, 106, 74, 0.8)";
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(0, 8);
            ctx.lineTo(tdx, tdy);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          this.drawGlow(ctx, this.glowFrost, 0, 0, 44, rt.telegraphing > 0 ? 0.85 : 0.45);
        }
        if (isImgOk(this.assets.drone)) {
          ctx.scale(rt.dir, 1);
          const aspect = this.assets.drone.naturalWidth / this.assets.drone.naturalHeight;
          const dh = 46;
          const dw = dh * aspect;
          ctx.drawImage(this.assets.drone, -dw / 2, -dh / 2, dw, dh);
        } else {
          ctx.fillStyle = "#263a52";
          ctx.beginPath();
          ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (h.kind === "icicle") {
        // Icicles remain completely hidden above until they actually start falling
        const rt = this.iciclesRt.get(idx);
        if (!rt || rt.state !== "falling") return;
        if (isImgOk(this.assets.icicle)) {
          const aspect = this.assets.icicle.naturalWidth / this.assets.icicle.naturalHeight;
          const dh = 46;
          const dw = dh * aspect;
          ctx.drawImage(this.assets.icicle, h.x - dw / 2, rt.y - 4, dw, dh);
        } else {
          ctx.fillStyle = "#bff0ff";
          ctx.beginPath();
          ctx.moveTo(h.x - 9, rt.y);
          ctx.lineTo(h.x + 9, rt.y);
          ctx.lineTo(h.x, rt.y + 30);
          ctx.closePath();
          ctx.fill();
        }
      }
    });

    for (const b of this.bolts) {
      if (!b.active) continue;
      this.drawGlow(ctx, this.glowFrost, b.x, b.y, 20, 0.75);
      if (isImgOk(this.assets.frostBolt)) {
        const aspect = this.assets.frostBolt.naturalWidth / this.assets.frostBolt.naturalHeight;
        const dh = 22;
        const dw = dh * aspect;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.drawImage(this.assets.frostBolt, -dw * 0.78, -dh / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = "#bff0ff";
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2 === 0 && p.hitFlash <= 0) {
      ctx.globalAlpha = 0.55;
    }

    const cx = p.x + p.w / 2;
    const by = p.y + p.h;

    // Ground contact shadow + warm heart aura
    if (p.onGround) {
      ctx.fillStyle = "rgba(4, 6, 14, 0.45)";
      ctx.beginPath();
      ctx.ellipse(cx, by + 1, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.warmOilTimer > 0) {
      this.drawGlow(ctx, this.glowAmber, cx, by - 26, 62, 0.65);
    } else {
      this.drawGlow(ctx, this.glowAmber, cx, by - 24, 58, p.energy < 25 ? 0.35 : 0.52);
    }

    // Select 17-frame state sprite
    const hFrames = this.assets.hero;
    let frame: HTMLImageElement | undefined;
    if (p.hitFlash > 0 || p.invuln > 0.75) {
      frame = hFrames.hurt[Math.floor(this.elapsed * 12) % hFrames.hurt.length];
    } else if (p.climbing) {
      frame = hFrames.climb[Math.floor(Math.abs(p.y) / 14) % hFrames.climb.length];
    } else if (!p.onGround) {
      frame = p.jumpTimer > 0 ? hFrames.jumpPrep : hFrames.jumpAir;
    } else if (p.landTimer > 0) {
      frame = hFrames.land;
    } else if (Math.abs(p.vx) > 22) {
      frame = hFrames.walk[Math.floor(p.walkDist / 26) % hFrames.walk.length];
    } else {
      frame = hFrames.idle[Math.floor(this.elapsed * 4.5) % hFrames.idle.length];
    }

    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(p.sx * p.facing, p.sy);

    if (isImgOk(frame)) {
      // Standardized 176x176 padded frame with feet anchored ~8px from bottom (no slow ctx.filter!)
      const drawSize = 66;
      const footOffset = (8 / 176) * drawSize;
      ctx.drawImage(frame, -drawSize / 2, -drawSize + footOffset + 1, drawSize, drawSize);
    } else {
      ctx.fillStyle = p.hitFlash > 0 ? "#ffffff" : "#c98f3a";
      ctx.beginPath();
      ctx.roundRect(-10, -28, 20, 18, 5);
      ctx.fill();
      ctx.fillStyle = p.hitFlash > 0 ? "#ffffff" : "#e3b25a";
      ctx.beginPath();
      ctx.roundRect(-9, -42, 18, 15, 6);
      ctx.fill();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private computeEndingSunRailProgress(): {
    progress: number;
    strainJitter: number;
    screwSpin: number;
    sunSpin: number;
    glow: number;
  } {
    if (this.mode !== "ending") {
      return { progress: 0, strainJitter: 0, screwSpin: 0, sunSpin: 0, glow: 0 };
    }
    const t = this.endingT;
    // 0.0..3.95s: Hero bounces repeatedly on the wedged key until the 4th stomp locks it into place at 3.95s.
    // 3.95..6.8s: Screw turns & Sun Carriage shudders free; 6.8..22s: Sun sweeps across City sky.
    if (t < 3.95) {
      let impactPulse = 0;
      for (const hitT of [1.15, 2.1, 3.05]) {
        const dtHit = t - hitT;
        if (dtHit >= 0 && dtHit < 0.28) {
          impactPulse = Math.max(impactPulse, (1 - dtHit / 0.28) * Math.sin(dtHit * 65));
        }
      }
      return {
        progress: 0,
        strainJitter: impactPulse * 2.2,
        screwSpin: Math.max(0, (t - 1.15) * 0.12) + impactPulse * 0.06,
        sunSpin: impactPulse * 0.04,
        glow: 0.14 + Math.min(0.24, Math.max(0, t - 1.15) * 0.08),
      };
    }

    const activeT = t - 3.95;
    const screwSpin = activeT * 4.4;
    if (t < 6.8) {
      const u = activeT / 2.85;
      const stutter = Math.sin(u * Math.PI * 5) * (1 - u) * 0.008;
      const crawl = 0.12 * (u * u) + stutter;
      return {
        progress: Math.max(0, crawl),
        strainJitter: Math.sin(t * 34) * (1 - u * 0.7) * 1.9,
        screwSpin,
        sunSpin: u * 0.65,
        glow: 0.42 + u * 0.32,
      };
    }
    const u = Math.min(1, (t - 6.8) / 14.2);
    const smoothRoll = 0.12 + 0.88 * (u * u * (2.1 - 1.1 * u));
    return {
      progress: Math.min(1, smoothRoll),
      strainJitter: u < 0.18 ? Math.sin(t * 24) * (1 - u * 5.5) * 0.5 : 0,
      screwSpin,
      sunSpin: 0.65 + (t - 6.8) * 0.7,
      glow: 0.74 + u * 0.26,
    };
  }

  private drawOrnateSunWheel(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    diameter: number,
    spin: number,
    chill: number,
    glowStrength: number,
  ): void {
    const r = diameter * 0.5;
    if (glowStrength > 0.05) {
      this.drawGlow(ctx, this.glowAmber, cx, cy, diameter * (1.25 + glowStrength * 1.1), 0.32 + glowStrength * 0.6);
    }
    if (chill > 0.08) {
      this.drawGlow(ctx, this.glowFrost, cx, cy, diameter * 0.95, chill * 0.42);
    }

    // Outer rotating painted astrolabe filigree ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-spin * 0.45);
    if (isImgOk(this.assets.astrolabeCrest)) {
      const outerSz = diameter * 1.18;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(this.assets.astrolabeCrest, -outerSz / 2, -outerSz / 2, outerSz, outerSz);
    }
    ctx.restore();

    // Inner glowing painted solar core + oiled clockwork teeth
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spin);
    if (isImgOk(this.assets.endingSunOrb)) {
      const innerSz = diameter * 0.78;
      ctx.globalAlpha = chill > 0.05 ? 0.78 + (1 - chill) * 0.22 : 1;
      ctx.drawImage(this.assets.endingSunOrb, -innerSz / 2, -innerSz / 2, innerSz, innerSz);
    } else if (isImgOk(this.assets.oiledGear)) {
      const innerSz = diameter * 0.78;
      ctx.drawImage(this.assets.oiledGear, -innerSz / 2, -innerSz / 2, innerSz, innerSz);
    } else {
      this.drawGearShape(ctx, 0, 0, r * 0.75, 12, r * 0.16, "#ffb347", "#fff0c2");
    }

    if (chill > 0.05) {
      ctx.globalAlpha = chill * 0.34;
      ctx.fillStyle = "#9be0ff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPaintedGearSprite(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    angle: number,
  ): void {
    const img = isImgOk(this.assets.oiledGear) ? this.assets.oiledGear : this.assets.dryGear;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    if (isImgOk(img)) {
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      this.drawGearShape(ctx, 0, 0, size * 0.4, 8, size * 0.1, "#9a682e", "#ffd27a");
    }
    ctx.restore();
  }

  private drawSunRailSystem(ctx: CanvasRenderingContext2D): void {
    const railY = 82;
    const deckY = 255;
    const screwX = 3560;
    const railStartX = 2960;
    const railEndX = 3900;

    const motion = this.computeEndingSunRailProgress();
    const sunX = 3280 + (3780 - 3280) * motion.progress + motion.strainJitter;
    const brassPat = this.getBrassPattern(ctx);

    ctx.save();
    // 1. Painted Brass Support Pillars supporting the overhead Sun Rail
    for (const sx of [3235, 3560, 3860]) {
      ctx.fillStyle = brassPat ?? "#3a2515";
      ctx.fillRect(sx - 10, railY + 10, 20, deckY - railY - 10);
      ctx.strokeStyle = "#d9a441";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx - 10, railY + 10, 20, deckY - railY - 10);
    }

    // Left end-stop filigree medallion
    this.drawPaintedGearSprite(ctx, railStartX + 4, railY, 34, motion.screwSpin * 0.15);

    // Textured painted brass track girder (`tileBrass`)
    if (isImgOk(this.assets.tileBrass)) {
      this.drawHorizTiled(ctx, this.assets.tileBrass, railStartX, railY - 13, railEndX - railStartX, 26);
    } else {
      ctx.fillStyle = brassPat ?? "#5c3b1e";
      ctx.fillRect(railStartX, railY - 11, railEndX - railStartX, 22);
    }

    const frostAlpha = Math.max(0, 1 - motion.progress * 1.4);
    if (frostAlpha > 0.02) {
      ctx.globalAlpha = frostAlpha * 0.55;
      ctx.fillStyle = "#b4e7ff";
      ctx.fillRect(railStartX, railY - 13, railEndX - railStartX, 4);
      ctx.globalAlpha = 1;
    }

    // 2. Giant Mechanical Screw directly underneath the Sun Rail (x = 3560)
    const screwTopY = railY + 12;
    const screwBotY = deckY;
    const screwW = 40;
    const screwH = screwBotY - screwTopY;

    // Upper bevel-gear housing anchored beneath the Sun Rail
    if (isImgOk(this.assets.tileBrass)) {
      this.drawHorizTiled(ctx, this.assets.tileBrass, screwX - 50, railY - 2, 100, 26);
    } else {
      ctx.fillStyle = brassPat ?? "#382414";
      ctx.beginPath();
      ctx.roundRect(screwX - 50, railY - 2, 100, 26, 6);
      ctx.fill();
    }
    ctx.strokeStyle = "#e6b45a";
    ctx.lineWidth = 2;
    ctx.strokeRect(screwX - 50, railY - 2, 100, 26);

    // Giant bronze threaded screw column using painted brass texture + spiral grooves
    ctx.fillStyle = brassPat ?? "#5e3c1b";
    ctx.fillRect(screwX - screwW / 2, screwTopY, screwW, screwH);
    ctx.strokeStyle = "#c98f3a";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(screwX - screwW / 2, screwTopY, screwW, screwH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(screwX - screwW / 2 - 4, screwTopY + 14, screwW + 8, screwH - 22);
    ctx.clip();
    const threadOffset = ((motion.screwSpin * 11) % 18 + 18) % 18;
    for (let ty = screwTopY - 20 + threadOffset; ty < screwBotY + 20; ty += 18) {
      ctx.strokeStyle = "rgba(18, 10, 6, 0.85)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(screwX - screwW / 2 - 4, ty);
      ctx.lineTo(screwX + screwW / 2 + 4, ty + 11);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 224, 155, 0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(screwX - screwW / 2 - 4, ty + 3);
      ctx.lineTo(screwX + screwW / 2 + 4, ty + 14);
      ctx.stroke();
    }
    ctx.restore();

    // Ornate central keyhole pedestal fallback only when sprite pedestal isn't drawn in ending/play
    if (!isImgOk(this.assets.sunSocket) && !isImgOk(this.assets.sunKeyStuck)) {
      this.drawPaintedGearSprite(ctx, screwX - 42, screwBotY - 30, 44, motion.screwSpin * 0.65);
      this.drawPaintedGearSprite(ctx, screwX + 42, screwBotY - 30, 44, -motion.screwSpin * 0.65);
      ctx.fillStyle = brassPat ?? "#2c1c10";
      ctx.beginPath();
      ctx.roundRect(screwX - 36, screwBotY - 54, 72, 54, [16, 16, 2, 2]);
      ctx.fill();
      ctx.strokeStyle = "#e6b45a";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (isImgOk(this.assets.astrolabeCrest)) {
        ctx.save();
        ctx.translate(screwX, screwBotY - 30);
        ctx.rotate(motion.screwSpin * 0.35);
        ctx.globalAlpha = 0.55;
        ctx.drawImage(this.assets.astrolabeCrest, -22, -22, 44, 44);
        ctx.restore();
      }
    }

    // 3. Painted Brass Sun Carriage & Twin Gear Rollers riding atop the Sun Rail
    const sunCenterY = railY - 46;
    if (isImgOk(this.assets.tileBrass)) {
      this.drawHorizTiled(ctx, this.assets.tileBrass, sunX - 38, railY - 24, 76, 15);
    } else {
      ctx.fillStyle = brassPat ?? "#422b18";
      ctx.fillRect(sunX - 38, railY - 24, 76, 15);
    }
    this.drawPaintedGearSprite(ctx, sunX - 24, railY - 12, 24, motion.progress * 18);
    this.drawPaintedGearSprite(ctx, sunX + 24, railY - 12, 24, motion.progress * 18);

    // Rebuilt Painted Ornate Sun Wheel (Astrolabe Crest outer halo + Sun Orb core)
    const chill = this.mode !== "ending" ? 1 : this.endingT < 5.9 ? Math.max(0, 1 - (this.endingT - 3.95) / 1.95) : 0;
    this.drawOrnateSunWheel(ctx, sunX, sunCenterY, 94, motion.sunSpin, chill, motion.glow);

    ctx.restore();
  }

  private drawEndingAct1Hero(ctx: CanvasRenderingContext2D): void {
    const t = this.endingT;
    const deckY = 255;
    const screwX = 3560;
    const s = 128 / 512;
    const dw = 427 * s;
    const dh = 512 * s;
    const baseDrawX = screwX - 191 * s;
    const baseDrawY = deckY - 508 * s;

    const smoothStep = (x: number, a: number, b: number) => {
      const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };

    // Key seating progression as hero stomps it notch-by-notch (0 = wedged crooked, 1 = seated flush & locked)
    const seat =
      0.28 * smoothStep(t, 1.15, 1.3) +
      0.32 * smoothStep(t, 2.1, 2.25) +
      0.26 * smoothStep(t, 3.05, 3.2) +
      0.14 * smoothStep(t, 3.95, 4.1);

    // Keyhole slot pivot in world coords
    const pivotX = screwX;
    const pivotY = baseDrawY + 250 * s;
    const keyLandingX = screwX + 12 - seat * 10;
    const keyTopY = baseDrawY + 34 * s + seat * 12;

    // 1. Pedestal Socket anchored firmly on Summit Terrace + Stuck Key Blade sliding smoothly inside it
    const motion = this.computeEndingSunRailProgress();
    const keyGlow = t >= 3.95 ? 0.96 : 0.65 + seat * 0.28;
    this.drawGlow(ctx, this.glowAmber, screwX + 10 - seat * 8, baseDrawY + 115 * s, 90 + seat * 36, keyGlow);

    if (isImgOk(this.assets.sunSocket) && isImgOk(this.assets.sunKeyBlade)) {
      ctx.drawImage(this.assets.sunSocket, baseDrawX, baseDrawY, dw, dh);

      // Clip above the front brass lip of the keyhole collar so the blade visibly sinks into the dark pit
      ctx.save();
      ctx.beginPath();
      ctx.rect(baseDrawX - 30, baseDrawY - 60, dw + 60, 60 + 263 * s);
      ctx.clip();

      ctx.translate(pivotX, pivotY);
      ctx.translate(-seat * 10 * s, seat * 36 * s);
      ctx.rotate(-seat * 0.24);
      if (t >= 3.95) {
        ctx.scale(Math.cos(motion.screwSpin) * 0.28 + 0.72, 1);
      }
      ctx.drawImage(this.assets.sunKeyBlade, -191 * s, -250 * s, dw, dh);
      ctx.restore();
    } else if (isImgOk(this.assets.sunKeyStuck)) {
      ctx.drawImage(this.assets.sunKeyStuck, baseDrawX, baseDrawY + seat * 6, dw, dh);
    }

    // 2. Autonomous Hero Choreography (zero player input required):
    // 0.00..0.55s: Hero leaps onto the top of the wedged key
    // 0.55..4.25s: 4 bounces up & down on top of the stuck key until it clicks flush into place at 3.95s
    // 4.25..4.85s: Drops down beside the locked pedestal socket as chest glow dies
    // 4.85..7.20s: Plays 4-frame heroShutoff[0..3] collapsing & turning pitch black right on the deck
    const hFrames = this.assets.hero;
    let heroX = keyLandingX;
    let footY = keyTopY;
    let scaleX = 1;
    let scaleY = 1;
    let rot = 0;
    let glowA = 0.72;
    let frame = hFrames.idle[0];
    let shutoffIdx = -1;

    if (t < 0.55) {
      const u = t / 0.55;
      heroX = this.endingStartX + (keyLandingX - this.endingStartX) * u;
      const baseLineY = deckY + (keyTopY - deckY) * u;
      footY = baseLineY - Math.sin(u * Math.PI) * 52;
      frame = u < 0.18 ? hFrames.jumpPrep : hFrames.jumpAir;
      scaleX = u < 0.18 ? 1.12 : 0.92;
      scaleY = u < 0.18 ? 0.88 : 1.08;
    } else if (t < 4.25) {
      const bounces: Array<{ s: number; h: number; e: number; arc: number; glow: number }> = [
        { s: 0.55, h: 1.15, e: 1.45, arc: 42, glow: 0.66 },
        { s: 1.45, h: 2.1, e: 2.38, arc: 44, glow: 0.48 },
        { s: 2.38, h: 3.05, e: 3.3, arc: 46, glow: 0.3 },
        { s: 3.3, h: 3.95, e: 4.25, arc: 54, glow: 0.14 },
      ];
      const b = bounces.find((item) => t <= item.e) ?? bounces[bounces.length - 1];
      glowA = b.glow;
      heroX = keyLandingX + (t > b.h ? 0 : Math.sin(t * 14) * 1.5);
      if (t <= b.h) {
        const u = (t - b.s) / (b.h - b.s);
        footY = keyTopY - Math.sin(u * Math.PI) * b.arc;
        frame = hFrames.jumpAir;
        scaleX = 0.92;
        scaleY = 1.09;
        rot = Math.sin(u * Math.PI) * -0.06;
      } else {
        const u = (t - b.h) / (b.e - b.h);
        const sq = Math.sin(u * Math.PI);
        footY = keyTopY + 3 * sq;
        scaleX = 1 + 0.18 * sq;
        scaleY = 1 - 0.18 * sq;
        frame = hFrames.land;
        if (b === bounces[3]) {
          glowA = Math.max(0, 0.14 * (1 - u));
        }
      }
    } else if (t < 4.85) {
      const u = (t - 4.25) / 0.6;
      heroX = keyLandingX + (3492 - keyLandingX) * u;
      footY = keyTopY + (deckY - keyTopY) * u - Math.sin(u * Math.PI) * 28;
      rot = -0.1 * u;
      glowA = Math.max(0, 0.12 * (1 - u * 1.6));
      frame = hFrames.hurt[0] ?? hFrames.idle[0];
    } else {
      heroX = 3492;
      footY = deckY;
      glowA = 0;
      const stT = t - 4.85;
      shutoffIdx = stT < 0.48 ? 0 : stT < 0.96 ? 1 : stT < 1.44 ? 2 : 3;
    }

    ctx.save();
    if (shutoffIdx >= 0) {
      const sf = this.assets.heroShutoff[shutoffIdx];
      if (isImgOk(sf)) {
        const aspect = sf.naturalWidth / sf.naturalHeight;
        const sh = 62;
        const sw = sh * aspect;
        if (shutoffIdx === 0) {
          this.drawGlow(ctx, this.glowAmber, heroX + 6, deckY - 22, 34, 0.25);
        }
        ctx.drawImage(sf, heroX - sw / 2, deckY + 2 - sh, sw, sh);
      } else if (isImgOk(this.assets.heroRest)) {
        const aspect = this.assets.heroRest.naturalWidth / this.assets.heroRest.naturalHeight;
        const sh = 46;
        const sw = sh * aspect;
        ctx.drawImage(this.assets.heroRest, heroX - sw / 2, deckY - sh + 6, sw, sh);
      }

      // Single fading soul ember rising softly as frame 3 locks dark
      const sparkU = Math.max(0, Math.min(1, (t - 6.0) / 1.4));
      if (t >= 6.0 && sparkU < 1) {
        const sx = heroX + 4 + Math.sin(t * 4) * 3;
        const sy = deckY - 18 - sparkU * 40;
        ctx.globalAlpha = (1 - sparkU) * 0.85;
        ctx.fillStyle = "#ffd98a";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8 * (1 - sparkU * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      if (glowA > 0.04) {
        this.drawGlow(ctx, this.glowAmber, heroX, footY - 26, 56, glowA);
      }
      ctx.translate(heroX, footY);
      ctx.rotate(rot);
      ctx.scale(scaleX, scaleY);
      if (isImgOk(frame)) {
        const drawSize = 66;
        const footOffset = (8 / 176) * drawSize;
        ctx.drawImage(frame, -drawSize / 2, -drawSize + footOffset + 1, drawSize, drawSize);
      }
    }
    ctx.restore();
  }

  private drawCityOfRobotsAwakening(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cityFade: number,
  ): void {
    const t = this.endingT;
    const cityImg = isImgOk(this.assets.endingThawedCity)
      ? this.assets.endingThawedCity
      : this.assets.endingSunrise;
    if (!isImgOk(cityImg)) return;

    ctx.save();
    ctx.globalAlpha = cityFade;

    // Gentle panoramic drift across the entire City of Robots (no foreground hero / no Ch6 platforms)
    const driftU = Math.max(0, Math.min(1, (t - 7.9) / 14.5));
    const panX = (0.5 - driftU) * 18;
    const rect = this.getCoverRect(cityImg, w, h, panX, 1.035);
    ctx.drawImage(cityImg, rect.dx, rect.dy, rect.dw, rect.dh);

    // Morning frost haze gently clearing across the city as sun glides across sky
    const warmClear = Math.max(0, Math.min(1, (t - 7.9) / 6.0));
    if (warmClear < 1) {
      ctx.fillStyle = `rgba(18, 30, 56, ${(0.34 * (1 - warmClear) * cityFade).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Celestial Ornate Brass Sky-Rail & Sun Wheel sweeping across upper open skyline
    const skyRailY = rect.dy + rect.dh * 0.135;
    const railLeft = w * 0.08;
    const railRight = w * 0.92;
    ctx.save();
    ctx.globalAlpha = cityFade * 0.88;
    if (isImgOk(this.assets.tileBrass)) {
      this.drawHorizTiled(ctx, this.assets.tileBrass, railLeft, skyRailY - 7, railRight - railLeft, 14);
    } else {
      ctx.fillStyle = "#8a5a26";
      ctx.fillRect(railLeft, skyRailY - 5, railRight - railLeft, 10);
    }
    this.drawPaintedGearSprite(ctx, railLeft, skyRailY, 22, driftU * 3);
    this.drawPaintedGearSprite(ctx, railRight, skyRailY, 22, -driftU * 3);
    ctx.restore();

    const sunSkyX = w * 0.14 + (w * 0.72) * driftU;
    this.drawPaintedGearSprite(ctx, sunSkyX - 18, skyRailY - 5, 18, driftU * 22);
    this.drawPaintedGearSprite(ctx, sunSkyX + 18, skyRailY - 5, 18, driftU * 22);
    this.drawOrnateSunWheel(ctx, sunSkyX, skyRailY - 30, Math.min(84, h * 0.15), t * 0.7, 0, 0.95);

    // Robots placed strictly on OPEN unoccupied walkways, bridges, courtyards & terraces of the painting
    const awakePrimary = isImgOk(this.assets.solarRobotAwake) ? this.assets.solarRobotAwake : this.assets.citizenAwake;
    const sleepPrimary = isImgOk(this.assets.solarRobotSleep) ? this.assets.solarRobotSleep : this.assets.citizenSleep;
    const awakeAlt = isImgOk(this.assets.endingRobotAlt) ? this.assets.endingRobotAlt : awakePrimary;

    const cityCitizens: Array<{
      u: number;
      v: number;
      scale: number;
      meltAt: number;
      phase: number;
      alt: boolean;
      rangePx: number;
    }> = [
      // Open right wing of Left Balcony (clear of painted left-corner robot)
      { u: 0.225, v: 0.538, scale: 0.52, meltAt: 7.5, phase: 1.4, alt: true, rangePx: 14 },
      { u: 0.275, v: 0.555, scale: 0.48, meltAt: 8.1, phase: 0.3, alt: false, rangePx: 12 },
      // Central arched clockwork bridge (open high walkway)
      { u: 0.34, v: 0.62, scale: 0.38, meltAt: 8.6, phase: 0.8, alt: true, rangePx: 12 },
      { u: 0.41, v: 0.62, scale: 0.36, meltAt: 9.2, phase: 2.5, alt: false, rangePx: 11 },
      { u: 0.47, v: 0.63, scale: 0.35, meltAt: 9.8, phase: 1.3, alt: true, rangePx: 10 },
      // Lower-left open stone bridge deck
      { u: 0.305, v: 0.865, scale: 0.54, meltAt: 9.0, phase: 3.1, alt: false, rangePx: 15 },
      { u: 0.37, v: 0.86, scale: 0.52, meltAt: 9.6, phase: 0.5, alt: true, rangePx: 14 },
      // Central sunlit rotunda courtyard (completely open plaza!)
      { u: 0.545, v: 0.745, scale: 0.54, meltAt: 10.2, phase: 2.1, alt: false, rangePx: 16 },
      { u: 0.605, v: 0.752, scale: 0.5, meltAt: 10.9, phase: 1.0, alt: true, rangePx: 15 },
      { u: 0.66, v: 0.75, scale: 0.48, meltAt: 11.4, phase: 2.7, alt: false, rangePx: 14 },
      // Mid-right terrace (clear open stone deck to left of painted astrolabe)
      { u: 0.735, v: 0.735, scale: 0.52, meltAt: 11.8, phase: 3.7, alt: true, rangePx: 14 },
      { u: 0.79, v: 0.74, scale: 0.5, meltAt: 12.3, phase: 1.6, alt: false, rangePx: 13 },
      // Upper-right tower balcony & right foreground steps (clear of painted giant foreground robot)
      { u: 0.855, v: 0.505, scale: 0.42, meltAt: 12.6, phase: 2.9, alt: true, rangePx: 11 },
      { u: 0.835, v: 0.845, scale: 0.6, meltAt: 13.1, phase: 0.4, alt: false, rangePx: 14 },
    ];

    const baseHeight = Math.max(40, Math.min(72, rect.dh * 0.088));
    for (const c of cityCitizens) {
      const thawLocal = Math.max(0, Math.min(1, (t - c.meltAt) / 1.4));
      const awake = t >= c.meltAt + 0.85;
      const sprite = awake ? (c.alt ? awakeAlt : awakePrimary) : sleepPrimary;
      if (!isImgOk(sprite)) continue;

      const activeT = Math.max(0, t - (c.meltAt + 1.0));
      const cycle = activeT * 0.75 + c.phase;
      const slowWave = Math.sin(cycle);
      const stepOffset = awake ? Math.tanh(slowWave * 1.3) * c.rangePx * 0.6 : 0;
      const isStepping = awake && Math.abs(Math.cos(cycle)) > 0.48 && Math.sin(cycle * 0.5) > -0.25;
      const facing: 1 | -1 = Math.sin(cycle * 1.4 + c.phase) >= 0 ? 1 : -1;
      const stride = isStepping ? Math.abs(Math.sin(activeT * 5.2 + c.phase)) * 2.2 * c.scale : 0;
      const curiousTilt = awake ? Math.sin(activeT * 1.65 + c.phase) * 0.05 : 0;

      const cx = rect.dx + c.u * rect.dw + stepOffset;
      const cy = rect.dy + c.v * rect.dh;
      const dh = baseHeight * c.scale;
      const dw = dh * (sprite.naturalWidth / sprite.naturalHeight);

      ctx.save();
      ctx.globalAlpha = cityFade;

      if (thawLocal > 0.12) {
        const glint = thawLocal < 1 ? Math.sin(thawLocal * Math.PI) : 0.48 + 0.25 * Math.sin(t * 3 + c.phase);
        this.drawGlow(ctx, this.glowAmber, cx, cy - dh * 0.56, dh * 0.72, Math.min(0.95, 0.36 + glint * 0.52));
      }

      ctx.translate(cx, cy - stride);
      ctx.scale(facing, 1);
      ctx.rotate(curiousTilt);
      ctx.drawImage(sprite, -dw / 2, -dh, dw, dh);

      if (thawLocal > 0.22 && thawLocal < 1) {
        const spark = Math.sin(thawLocal * Math.PI);
        ctx.fillStyle = `rgba(255, 240, 175, ${(spark * 0.95).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(-dw * 0.22, -dh * 0.64, Math.max(2, dh * 0.085 * spark), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private lerpHex(a: string, b: string, t: number): string {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return `rgb(${r},${g},${bl})`;
  }
}
