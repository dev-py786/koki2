export type PuzzleId =
  | "gears3"
  | "gears4"
  | "lightsOff"
  | "lightsOn"
  | "pipes"
  | "crests"
  | "lightpath"
  | "echo"
  | "order"
  | "pulse"
  | "mirror";

export interface Platform {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: "brass" | "stone" | "ice" | "bridge";
  oneway?: boolean;
  /** Hidden until unlocked by a dryGear or puzzle */
  lockedBy?: string;
}

export interface MovingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  speed: number;
  phase?: number;
  /** Remains stationary at its base position until unlocked by its matching dryGear */
  lockedBy?: string;
}

export interface Ladder {
  x: number;
  y: number;
  h: number;
}

export interface SpringPad {
  x: number;
  y: number;
  w: number;
}

export type Hazard =
  | {
      kind: "spikes";
      x: number;
      y: number;
      w: number;
      h: number;
    }
  | {
      kind: "steamVent";
      x: number;
      y: number;
      dir: "up" | "right" | "left";
      length: number;
      period: number;
      offset: number;
    }
  | {
      kind: "drone";
      x0: number;
      x1: number;
      y: number;
      speed: number;
      fireInterval: number;
    }
  | {
      kind: "pendulum";
      cx: number;
      cy: number;
      length: number;
      maxAngle: number;
      speed: number;
      phase: number;
    }
  | {
      kind: "icicle";
      x: number;
      y: number;
      dropDist: number;
    };

export type ObjKind =
  | "save"
  | "barrel"
  | "oil"
  | "dryGear"
  | "puzzle"
  | "memory"
  | "seal"
  | "citizen"
  | "exit"
  | "sunKey";

export interface Obj {
  id: string;
  kind: ObjKind;
  x: number;
  y: number;
  w: number;
  h: number;
  puzzle?: PuzzleId;
  memoryId?: number;
  unlockId?: string;
  requiresPuzzle?: string;
  requiresMemory?: number;
  label?: string;
  solved?: boolean;
  collected?: boolean;
  activated?: boolean;
}

export interface ChapterTheme {
  skyTop: string;
  skyBottom: string;
  accent: string;
  glow: string;
  particle: "snow" | "steam" | "stars" | "sparks";
  architecture: "workshop" | "alley" | "foundry" | "observatory" | "pulse" | "sun";
}

export interface LevelDef {
  name: string;
  goal: string;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  theme: ChapterTheme;
  platforms: Platform[];
  movingPlatforms: MovingPlatform[];
  ladders: Ladder[];
  springs: SpringPad[];
  hazards: Hazard[];
  objects: Obj[];
  mainPuzzleId: PuzzleId | string;
}

export const MEMORIES: Record<number, { title: string; text: string }> = {
  1: {
    title: "تپشِ کوکی",
    text: "بیدارت کرده‌اند، اما نیروی درونت ماندگار نیست؛ هر قدم از فنرِ سینه‌ات می‌کاهد و اگر کنار کوره یا جای امن دوباره کوک نشوی، حرکتت برای همیشه متوقف می‌شود.",
  },
  2: {
    title: "کلیدِ فراز",
    text: "در یادداشت‌های کهنهٔ برج، نشانِ یک کلیدِ عظیم بر فرازِ بلندترین ریلِ آسمان دیده می‌شود؛ کلیدی بزرگ که آن بالا انتظار می‌کشد.",
  },
  3: {
    title: "تنها رباتِ کوکی",
    text: "همهٔ ربات‌های این شهر با نورِ روز کار می‌کردند و در خاموشیِ سرمای سنگین از کار افتاده‌اند؛ در این سرزمین تنها تو با کوک و چرخ‌دنده نفس می‌کشی.",
  },
  4: {
    title: "فنرِ محدود",
    text: "در طراحیِ بدنت نقصی هست: کوکِ سینه‌ات کوتاه و محدود ساخته شده است و نه توانِ بازگشت دارد و نه برای عمری طولانی کوک شده است.",
  },
  5: {
    title: "معنایِ کلید",
    text: "دنده‌های کلیدِ بالای برج هم‌اندازهٔ سینهٔ تو نیست؛ این کوک و این سفر برای نجاتِ خودت نبوده، بلکه برای چرخاندنِ پیچِ عظیمِ خورشید بوده است.",
  },
};

export const TRUTH =
  "مُهر حقیقت در پایانِ تالار شکسته شد: خورشید بر ریلِ آسمان از حرکت ایستاده است. تو آخرین رباتِ کوکی هستی و تمامِ تپشِ محدودت تنها برای کوک کردنِ دوبارهٔ خورشید ساخته شده است تا اگر کوکِ خودت هم ته کشید، شهرِ ربات‌ها دوباره بیدار شود.";

export const LEVELS: Array<() => LevelDef> = [
  // ================= CHAPTER 1: Silent Workshop =================
  () => ({
    name: "کارگاهِ خاموش",
    goal: "کورهٔ کارگاه را روشن کن و پارهٔ خاطرهٔ اول را بردار",
    width: 3450,
    height: 820,
    spawn: { x: 95, y: 580 },
    theme: {
      skyTop: "#0a0e1f",
      skyBottom: "#1d1a2f",
      accent: "#ffb347",
      glow: "rgba(255, 179, 71, 0.25)",
      particle: "snow",
      architecture: "workshop",
    },
    platforms: [
      { x: 0, y: 640, w: 700, h: 180, kind: "brass" },
      // Comfortable aerial steps for frosted Chapter 1 mobility
      { x: 340, y: 565, w: 190, h: 22, kind: "stone", oneway: true },
      { x: 550, y: 490, w: 185, h: 22, kind: "brass", oneway: true },
      { x: 800, y: 590, w: 520, h: 230, kind: "stone" },
      { x: 920, y: 465, w: 260, h: 22, kind: "brass", oneway: true },
      { x: 1090, y: 385, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 1420, y: 545, w: 440, h: 275, kind: "brass" },
      { id: "ch1-bridge", x: 1860, y: 545, w: 240, h: 22, kind: "bridge", lockedBy: "ch1-dry" },
      { x: 2100, y: 545, w: 540, h: 275, kind: "stone" },
      { x: 2240, y: 415, w: 290, h: 24, kind: "brass", oneway: true },
      { x: 2450, y: 335, w: 200, h: 22, kind: "stone", oneway: true },
      { x: 2740, y: 495, w: 710, h: 325, kind: "brass" },
      { x: 2900, y: 375, w: 280, h: 24, kind: "stone", oneway: true },
      { x: 3120, y: 290, w: 200, h: 22, kind: "brass", oneway: true },
    ],
    movingPlatforms: [
      { x: 1905, y: 655, w: 145, h: 20, dx: 0, dy: -110, speed: 1.2, lockedBy: "ch1-bridge" },
    ],
    ladders: [
      { x: 965, y: 465, h: 125 },
      { x: 2285, y: 415, h: 130 },
      { x: 2945, y: 375, h: 120 },
    ],
    springs: [
      { x: 1230, y: 578, w: 48 },
      { x: 2560, y: 533, w: 48 },
    ],
    hazards: [
      { kind: "spikes", x: 710, y: 740, w: 80, h: 30 },
      { kind: "steamVent", x: 2430, y: 545, dir: "up", length: 115, period: 3.4, offset: 0.5 },
    ],
    objects: [
      { id: "ch1-barrel-1", kind: "barrel", x: 210, y: 584, w: 42, h: 56, label: "بشکهٔ گرم" },
      { id: "ch1-oil-1", kind: "oil", x: 425, y: 525, w: 24, h: 30 },
      { id: "ch1-oil-4", kind: "oil", x: 630, y: 448, w: 24, h: 30 },
      { id: "ch1-save-1", kind: "save", x: 845, y: 530, w: 44, h: 60, label: "جای امن" },
      { id: "ch1-oil-2", kind: "oil", x: 1180, y: 342, w: 24, h: 30 },
      { id: "ch1-p1", kind: "puzzle", x: 1495, y: 480, w: 54, h: 65, puzzle: "gears3", unlockId: "ch1-p2", label: "قفلِ سه چرخ" },
      { id: "ch1-dry", kind: "dryGear", x: 1715, y: 495, w: 42, h: 50, unlockId: "ch1-bridge", label: "چرخِ خشک" },
      { id: "ch1-barrel-2", kind: "barrel", x: 2150, y: 489, w: 42, h: 56 },
      { id: "ch1-oil-3", kind: "oil", x: 2535, y: 292, w: 24, h: 30 },
      { id: "ch1-save-2", kind: "save", x: 2795, y: 435, w: 44, h: 60 },
      { id: "ch1-p2", kind: "puzzle", x: 3045, y: 310, w: 56, h: 65, puzzle: "pipes", unlockId: "ch1-exit", label: "دیگِ بخارِ کارگاه" },
      { id: "ch1-mem-1", kind: "memory", x: 3205, y: 244, w: 34, h: 42, memoryId: 1, requiresPuzzle: "ch1-p2" },
      { id: "ch1-exit", kind: "exit", x: 3340, y: 407, w: 64, h: 88, requiresPuzzle: "ch1-p2", requiresMemory: 1, label: "دروازهٔ کوچهٔ یخ‌زده" },
    ],
    mainPuzzleId: "ch1-p2",
  }),

  // ================= CHAPTER 2: Frozen Alley =================
  () => ({
    name: "کوچهٔ یخ‌زده",
    goal: "جام‌های معجون و نشانه‌های یخ‌زده را مرتب کن و دروازهٔ کارخانه را بگشا",
    width: 3550,
    height: 840,
    spawn: { x: 85, y: 580 },
    theme: {
      skyTop: "#071327",
      skyBottom: "#173353",
      accent: "#7fd0ff",
      glow: "rgba(127, 208, 255, 0.24)",
      particle: "snow",
      architecture: "alley",
    },
    platforms: [
      { x: 0, y: 640, w: 560, h: 200, kind: "ice" },
      { x: 300, y: 545, w: 185, h: 22, kind: "brass", oneway: true },
      { x: 660, y: 585, w: 520, h: 255, kind: "stone" },
      { x: 780, y: 455, w: 230, h: 22, kind: "ice", oneway: true },
      { x: 950, y: 350, w: 210, h: 22, kind: "brass", oneway: true },
      { x: 1280, y: 530, w: 500, h: 310, kind: "ice" },
      { x: 1410, y: 390, w: 230, h: 22, kind: "stone", oneway: true },
      { x: 1880, y: 560, w: 480, h: 280, kind: "stone" },
      { x: 1980, y: 430, w: 230, h: 22, kind: "brass", oneway: true },
      { id: "ch2-bridge", x: 2360, y: 545, w: 240, h: 22, kind: "bridge", lockedBy: "ch2-dry" },
      { x: 2600, y: 545, w: 500, h: 295, kind: "ice" },
      { x: 2710, y: 410, w: 260, h: 22, kind: "brass", oneway: true },
      { x: 2890, y: 295, w: 190, h: 22, kind: "stone", oneway: true },
      { x: 3200, y: 495, w: 350, h: 345, kind: "stone" },
    ],
    movingPlatforms: [
      { x: 2405, y: 645, w: 145, h: 20, dx: 0, dy: -100, speed: 1.4, lockedBy: "ch2-bridge" },
    ],
    ladders: [
      { x: 825, y: 455, h: 130 },
      { x: 2025, y: 430, h: 130 },
      { x: 2745, y: 410, h: 135 },
    ],
    springs: [
      { x: 1090, y: 573, w: 48 },
      { x: 3020, y: 533, w: 48 },
    ],
    hazards: [
      { kind: "icicle", x: 920, y: 180, dropDist: 390 },
      { kind: "drone", x0: 1320, x1: 1730, y: 310, speed: 95, fireInterval: 2.6 },
      { kind: "spikes", x: 1790, y: 730, w: 80, h: 30 },
      { kind: "icicle", x: 2110, y: 170, dropDist: 380 },
      { kind: "steamVent", x: 2885, y: 545, dir: "up", length: 120, period: 3.1, offset: 1.0 },
      { kind: "drone", x0: 2650, x1: 3050, y: 245, speed: 105, fireInterval: 2.5 },
    ],
    objects: [
      { id: "ch2-barrel-1", kind: "barrel", x: 185, y: 584, w: 42, h: 56 },
      { id: "ch2-oil-1", kind: "oil", x: 380, y: 502, w: 24, h: 30 },
      { id: "ch2-save-1", kind: "save", x: 705, y: 525, w: 44, h: 60 },
      { id: "ch2-oil-2", kind: "oil", x: 1045, y: 308, w: 24, h: 30 },
      { id: "ch2-p1", kind: "puzzle", x: 1510, y: 465, w: 54, h: 65, puzzle: "order", unlockId: "ch2-p2", label: "جام‌های معجون" },
      { id: "ch2-barrel-2", kind: "barrel", x: 1930, y: 504, w: 42, h: 56 },
      { id: "ch2-oil-3", kind: "oil", x: 2105, y: 386, w: 24, h: 30 },
      { id: "ch2-dry", kind: "dryGear", x: 2245, y: 510, w: 42, h: 50, unlockId: "ch2-bridge", label: "چرخِ پلِ بازار" },
      { id: "ch2-save-2", kind: "save", x: 2625, y: 485, w: 44, h: 60 },
      { id: "ch2-p2", kind: "puzzle", x: 2855, y: 345, w: 56, h: 65, puzzle: "crests", unlockId: "ch2-exit", label: "نشانه‌های یخ‌زده" },
      { id: "ch2-mem-2", kind: "memory", x: 2970, y: 248, w: 34, h: 42, memoryId: 2, requiresPuzzle: "ch2-p2" },
      { id: "ch2-exit", kind: "exit", x: 3410, y: 407, w: 64, h: 88, requiresPuzzle: "ch2-p2", requiresMemory: 2, label: "دروازهٔ کارخانهٔ بخار" },
    ],
    mainPuzzleId: "ch2-p2",
  }),

  // ================= CHAPTER 3: Steam Foundry =================
  () => ({
    name: "کارخانهٔ بخار",
    goal: "شیرهای یخی و چرخ‌های کوپل‌شده را هم‌آهنگ کن",
    width: 3650,
    height: 860,
    spawn: { x: 85, y: 600 },
    theme: {
      skyTop: "#140b0a",
      skyBottom: "#2f1912",
      accent: "#ff8c42",
      glow: "rgba(255, 140, 66, 0.25)",
      particle: "steam",
      architecture: "foundry",
    },
    platforms: [
      { x: 0, y: 660, w: 520, h: 200, kind: "brass" },
      { x: 300, y: 575, w: 175, h: 22, kind: "stone", oneway: true },
      { x: 620, y: 605, w: 430, h: 255, kind: "stone" },
      { x: 695, y: 515, w: 190, h: 22, kind: "brass", oneway: true },
      { x: 915, y: 425, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 1210, y: 555, w: 480, h: 305, kind: "brass" },
      { x: 1320, y: 460, w: 240, h: 22, kind: "brass", oneway: true },
      { x: 1790, y: 510, w: 450, h: 350, kind: "stone" },
      { x: 1870, y: 420, w: 210, h: 22, kind: "brass", oneway: true },
      { id: "ch3-bridge", x: 2240, y: 510, w: 240, h: 22, kind: "bridge", lockedBy: "ch3-dry" },
      { x: 2480, y: 510, w: 540, h: 350, kind: "brass" },
      { x: 2600, y: 420, w: 250, h: 22, kind: "stone", oneway: true },
      { x: 2790, y: 330, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 3130, y: 470, w: 520, h: 390, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 1065, y: 575, w: 125, h: 20, dx: 0, dy: -90, speed: 1.55 },
      { x: 2285, y: 635, w: 150, h: 20, dx: 0, dy: -125, speed: 1.55, lockedBy: "ch3-bridge" },
    ],
    ladders: [
      { x: 1365, y: 460, h: 95 },
      { x: 2635, y: 420, h: 90 },
    ],
    springs: [
      { x: 965, y: 593, w: 48 },
      { x: 2945, y: 498, w: 48 },
    ],
    hazards: [
      { kind: "steamVent", x: 905, y: 605, dir: "up", length: 100, period: 2.9, offset: 0 },
      { kind: "drone", x0: 1250, x1: 1640, y: 345, speed: 110, fireInterval: 2.3 },
      { kind: "steamVent", x: 1965, y: 510, dir: "up", length: 115, period: 2.7, offset: 1.2 },
      { kind: "pendulum", cx: 2360, cy: 230, length: 185, maxAngle: 0.72, speed: 2.15, phase: 0 },
      { kind: "drone", x0: 2530, x1: 2960, y: 265, speed: 120, fireInterval: 2.1 },
    ],
    objects: [
      { id: "ch3-barrel-1", kind: "barrel", x: 185, y: 604, w: 42, h: 56 },
      { id: "ch3-oil-1", kind: "oil", x: 375, y: 533, w: 24, h: 30 },
      { id: "ch3-save-1", kind: "save", x: 660, y: 545, w: 44, h: 60 },
      { id: "ch3-oil-2", kind: "oil", x: 1005, y: 382, w: 24, h: 30 },
      { id: "ch3-p1", kind: "puzzle", x: 1480, y: 490, w: 54, h: 65, puzzle: "lightsOff", unlockId: "ch3-p2", label: "شیرهای یخی" },
      { id: "ch3-barrel-2", kind: "barrel", x: 1840, y: 454, w: 42, h: 56 },
      { id: "ch3-dry", kind: "dryGear", x: 2135, y: 460, w: 42, h: 50, unlockId: "ch3-bridge", label: "درِ پیستونِ بخار" },
      { id: "ch3-save-2", kind: "save", x: 2520, y: 450, w: 44, h: 60 },
      { id: "ch3-oil-3", kind: "oil", x: 2880, y: 287, w: 24, h: 30 },
      { id: "ch3-p2", kind: "puzzle", x: 2745, y: 355, w: 56, h: 65, puzzle: "gears4", unlockId: "ch3-exit", label: "چرخ‌های کوپل‌شده" },
      { id: "ch3-mem-3", kind: "memory", x: 3370, y: 418, w: 34, h: 42, memoryId: 3, requiresPuzzle: "ch3-p2" },
      { id: "ch3-exit", kind: "exit", x: 3510, y: 382, w: 64, h: 88, requiresPuzzle: "ch3-p2", requiresMemory: 3, label: "دروازهٔ رصدخانه" },
    ],
    mainPuzzleId: "ch3-p2",
  }),

  // ================= CHAPTER 4: Observatory of Mirrors =================
  () => ({
    name: "رصدخانهٔ آینه‌ها",
    goal: "پرتوِ نور و پژواکِ زنگ‌ها را به برجِ تپش برسان",
    width: 3700,
    height: 880,
    spawn: { x: 85, y: 620 },
    theme: {
      skyTop: "#0b0720",
      skyBottom: "#23194a",
      accent: "#d6a8ff",
      glow: "rgba(214, 168, 255, 0.26)",
      particle: "stars",
      architecture: "observatory",
    },
    platforms: [
      { x: 0, y: 680, w: 540, h: 200, kind: "stone" },
      { x: 300, y: 575, w: 175, h: 22, kind: "brass", oneway: true },
      { x: 640, y: 620, w: 440, h: 260, kind: "ice" },
      { x: 750, y: 485, w: 220, h: 22, kind: "brass", oneway: true },
      { x: 1180, y: 555, w: 500, h: 325, kind: "stone" },
      { x: 1290, y: 415, w: 240, h: 22, kind: "brass", oneway: true },
      { x: 1470, y: 295, w: 210, h: 22, kind: "stone", oneway: true },
      { x: 1780, y: 500, w: 430, h: 380, kind: "ice" },
      { id: "ch4-bridge", x: 2210, y: 500, w: 240, h: 22, kind: "bridge", lockedBy: "ch4-dry" },
      { x: 2450, y: 500, w: 540, h: 380, kind: "stone" },
      { x: 2580, y: 365, w: 260, h: 22, kind: "brass", oneway: true },
      { x: 2780, y: 245, w: 200, h: 22, kind: "stone", oneway: true },
      { x: 3100, y: 450, w: 600, h: 430, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 1085, y: 590, w: 90, h: 20, dx: 0, dy: -75, speed: 1.7 },
      { x: 2255, y: 625, w: 155, h: 20, dx: 0, dy: -125, speed: 1.65, lockedBy: "ch4-bridge" },
    ],
    ladders: [
      { x: 1325, y: 415, h: 140 },
      { x: 2620, y: 365, h: 135 },
    ],
    springs: [
      { x: 465, y: 668, w: 48 },
      { x: 1605, y: 543, w: 48 },
      { x: 2915, y: 488, w: 48 },
    ],
    hazards: [
      { kind: "drone", x0: 680, x1: 1030, y: 455, speed: 110, fireInterval: 2.15 },
      { kind: "icicle", x: 1410, y: 140, dropDist: 400 },
      { kind: "pendulum", cx: 1965, cy: 200, length: 195, maxAngle: 0.76, speed: 2.25, phase: 1.1 },
      { kind: "drone", x0: 2500, x1: 2930, y: 245, speed: 125, fireInterval: 1.95 },
      { kind: "steamVent", x: 3190, y: 450, dir: "up", length: 120, period: 2.8, offset: 0.4 },
    ],
    objects: [
      { id: "ch4-barrel-1", kind: "barrel", x: 185, y: 624, w: 42, h: 56 },
      { id: "ch4-oil-1", kind: "oil", x: 375, y: 532, w: 24, h: 30 },
      { id: "ch4-save-1", kind: "save", x: 685, y: 560, w: 44, h: 60 },
      { id: "ch4-oil-2", kind: "oil", x: 1560, y: 250, w: 24, h: 30 },
      { id: "ch4-p1", kind: "puzzle", x: 1465, y: 490, w: 54, h: 65, puzzle: "lightpath", unlockId: "ch4-p2", label: "منشورِ راهِ نور" },
      { id: "ch4-barrel-2", kind: "barrel", x: 1825, y: 444, w: 42, h: 56 },
      { id: "ch4-dry", kind: "dryGear", x: 2115, y: 450, w: 42, h: 50, unlockId: "ch4-bridge", label: "پلِ رصدخانه" },
      { id: "ch4-save-2", kind: "save", x: 2495, y: 440, w: 44, h: 60 },
      { id: "ch4-oil-3", kind: "oil", x: 2875, y: 202, w: 24, h: 30 },
      { id: "ch4-p2", kind: "puzzle", x: 2745, y: 300, w: 56, h: 65, puzzle: "echo", unlockId: "ch4-exit", label: "پژواکِ چهار پرده" },
      { id: "ch4-mem-4", kind: "memory", x: 3420, y: 398, w: 34, h: 42, memoryId: 4, requiresPuzzle: "ch4-p2" },
      { id: "ch4-exit", kind: "exit", x: 3560, y: 362, w: 64, h: 88, requiresPuzzle: "ch4-p2", requiresMemory: 4, label: "ورودیِ تالارِ تپش" },
    ],
    mainPuzzleId: "ch4-p2",
  }),

  // ================= CHAPTER 5: Chamber of Pulse =================
  () => ({
    name: "تالارِ تپش",
    goal: "نور و ضربانِ گمشده را بازیاب و درِ پایانیِ تالار را بگشا",
    width: 3800,
    height: 880,
    spawn: { x: 85, y: 620 },
    theme: {
      skyTop: "#13071c",
      skyBottom: "#2b1236",
      accent: "#ff7a6a",
      glow: "rgba(255, 122, 106, 0.28)",
      particle: "sparks",
      architecture: "pulse",
    },
    platforms: [
      { x: 0, y: 680, w: 520, h: 200, kind: "brass" },
      { x: 300, y: 575, w: 175, h: 22, kind: "stone", oneway: true },
      { x: 620, y: 615, w: 430, h: 265, kind: "stone" },
      { x: 1140, y: 555, w: 500, h: 325, kind: "brass" },
      { x: 1180, y: 405, w: 280, h: 22, kind: "stone", oneway: true },
      // High rafters oil stash
      { x: 1200, y: 265, w: 300, h: 22, kind: "brass", oneway: true },
      { x: 1740, y: 505, w: 480, h: 375, kind: "stone" },
      { id: "ch5-bridge", x: 2220, y: 505, w: 240, h: 22, kind: "bridge", lockedBy: "ch5-dry" },
      { x: 2460, y: 505, w: 540, h: 375, kind: "brass" },
      { x: 2590, y: 375, w: 250, h: 22, kind: "stone", oneway: true },
      { x: 2790, y: 255, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 3110, y: 440, w: 690, h: 440, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 1052, y: 590, w: 85, h: 20, dx: 0, dy: -75, speed: 1.8 },
      { x: 2265, y: 630, w: 155, h: 20, dx: 0, dy: -125, speed: 1.85, lockedBy: "ch5-bridge" },
    ],
    ladders: [
      { x: 1215, y: 405, h: 150 },
      { x: 1325, y: 265, h: 140 },
      { x: 2630, y: 375, h: 130 },
    ],
    springs: [
      { x: 965, y: 603, w: 48 },
      { x: 2920, y: 493, w: 48 },
    ],
    hazards: [
      { kind: "pendulum", cx: 810, cy: 315, length: 215, maxAngle: 0.78, speed: 2.25, phase: 0.3 },
      { kind: "drone", x0: 1185, x1: 1590, y: 455, speed: 120, fireInterval: 2.0 },
      { kind: "steamVent", x: 1915, y: 505, dir: "up", length: 130, period: 2.6, offset: 0.8 },
      { kind: "pendulum", cx: 2340, cy: 215, length: 205, maxAngle: 0.8, speed: 2.4, phase: 1.5 },
      { kind: "drone", x0: 2510, x1: 2940, y: 265, speed: 130, fireInterval: 1.9 },
      { kind: "icicle", x: 3200, y: 140, dropDist: 300 },
    ],
    objects: [
      { id: "ch5-barrel-1", kind: "barrel", x: 185, y: 624, w: 42, h: 56 },
      { id: "ch5-oil-1", kind: "oil", x: 375, y: 532, w: 24, h: 30 },
      { id: "ch5-save-1", kind: "save", x: 660, y: 555, w: 44, h: 60 },
      { id: "ch5-oil-2", kind: "oil", x: 1340, y: 222, w: 24, h: 30 },
      { id: "ch5-p1", kind: "puzzle", x: 1495, y: 490, w: 54, h: 65, puzzle: "lightsOn", unlockId: "ch5-p2", label: "ترک‌های یخ" },
      { id: "ch5-barrel-2", kind: "barrel", x: 1790, y: 449, w: 42, h: 56 },
      { id: "ch5-dry", kind: "dryGear", x: 2140, y: 455, w: 42, h: 50, unlockId: "ch5-bridge", label: "چرخِ تپش" },
      { id: "ch5-save-2", kind: "save", x: 2500, y: 445, w: 44, h: 60 },
      { id: "ch5-oil-3", kind: "oil", x: 2880, y: 212, w: 24, h: 30 },
      { id: "ch5-p2", kind: "puzzle", x: 3255, y: 375, w: 58, h: 65, puzzle: "pulse", unlockId: "ch5-exit", label: "ضربانِ گمشده" },
      { id: "ch5-seal", kind: "seal", x: 3430, y: 384, w: 46, h: 56, requiresPuzzle: "ch5-p2", label: "مُهرِ حقیقت" },
      { id: "ch5-mem-5", kind: "memory", x: 3545, y: 394, w: 34, h: 42, memoryId: 5, requiresPuzzle: "ch5-p2" },
      { id: "ch5-exit", kind: "exit", x: 3670, y: 352, w: 64, h: 88, requiresPuzzle: "ch5-p2", label: "بامِ دلِ خورشید" },
    ],
    mainPuzzleId: "ch5-p2",
  }),

  // ================= CHAPTER 6: Heart of the Sun (Tower Gauntlet -> Sun Rail Screw) =================
  () => ({
    name: "دلِ خورشید",
    goal: "از برجِ خورشید بالا برو، آینه را بیفروز و پیچِ عظیمِ ریل را بچرخان",
    width: 3900,
    height: 1260,
    spawn: { x: 85, y: 1020 },
    theme: {
      skyTop: "#140b18",
      skyBottom: "#362018",
      accent: "#ffd27a",
      glow: "rgba(255, 210, 122, 0.3)",
      particle: "sparks",
      architecture: "sun",
    },
    platforms: [
      { x: 0, y: 1080, w: 540, h: 180, kind: "brass" },
      { x: 300, y: 975, w: 180, h: 22, kind: "stone", oneway: true },
      { x: 640, y: 1005, w: 460, h: 255, kind: "brass" },
      { x: 760, y: 885, w: 220, h: 22, kind: "stone", oneway: true },
      { x: 1200, y: 895, w: 480, h: 365, kind: "stone" },
      { x: 1320, y: 765, w: 240, h: 22, kind: "brass", oneway: true },
      { x: 1780, y: 810, w: 480, h: 450, kind: "brass" },
      { id: "ch6-tower-bridge", x: 2260, y: 790, w: 180, h: 22, kind: "bridge", lockedBy: "ch6-tower-bridge" },
      // Great Clockwork Tower Gauntlet (vertical climb y=790 -> y=255)
      { x: 2440, y: 790, w: 480, h: 470, kind: "brass" },
      { x: 2630, y: 695, w: 190, h: 22, kind: "stone", oneway: true },
      { x: 2940, y: 615, w: 230, h: 22, kind: "brass", oneway: true },
      { x: 2430, y: 465, w: 210, h: 24, kind: "stone", oneway: true },
      { x: 2690, y: 380, w: 220, h: 24, kind: "brass", oneway: true },
      { x: 2960, y: 315, w: 200, h: 24, kind: "stone", oneway: true },
      // Summit Terrace directly below the Great Sun Rail (open viaduct deck so City of Robots is visible behind & below)
      { x: 3200, y: 255, w: 700, h: 48, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 545, y: 1035, w: 90, h: 18, dx: 0, dy: -45, speed: 1.55 },
      { x: 1685, y: 895, w: 90, h: 18, dx: 0, dy: -85, speed: 1.75 },
      { x: 2800, y: 540, w: 145, h: 20, dx: -175, dy: -55, speed: 1.55 },
    ],
    ladders: [],
    springs: [
      { x: 1015, y: 993, w: 48 },
      { x: 2185, y: 798, w: 48 },
      { x: 2845, y: 778, w: 48 },
    ],
    hazards: [
      { kind: "pendulum", cx: 880, cy: 710, length: 190, maxAngle: 0.72, speed: 2.25, phase: 0 },
      { kind: "drone", x0: 1230, x1: 1640, y: 690, speed: 125, fireInterval: 2.0 },
      { kind: "steamVent", x: 1985, y: 810, dir: "up", length: 125, period: 2.6, offset: 0.5 },
      { kind: "pendulum", cx: 3055, cy: 400, length: 180, maxAngle: 0.72, speed: 2.35, phase: 0.9 },
      { kind: "icicle", x: 2800, y: 120, dropDist: 260 },
      { kind: "drone", x0: 2740, x1: 3150, y: 215, speed: 130, fireInterval: 1.9 },
    ],
    objects: [
      { id: "ch6-barrel-1", kind: "barrel", x: 185, y: 1024, w: 42, h: 56 },
      { id: "ch6-oil-1", kind: "oil", x: 375, y: 932, w: 24, h: 30 },
      { id: "ch6-save-1", kind: "save", x: 685, y: 945, w: 44, h: 60 },
      { id: "ch6-oil-2", kind: "oil", x: 1410, y: 722, w: 24, h: 30 },
      { id: "ch6-barrel-2", kind: "barrel", x: 1825, y: 754, w: 42, h: 56 },
      { id: "ch6-p1", kind: "puzzle", x: 2095, y: 745, w: 60, h: 65, puzzle: "mirror", unlockId: "ch6-tower-bridge", label: "آینهٔ خورشید" },
      { id: "ch6-save-2", kind: "save", x: 2485, y: 730, w: 44, h: 60 },
      { id: "ch6-barrel-3", kind: "barrel", x: 2465, y: 409, w: 42, h: 56 },
      { id: "ch6-oil-3", kind: "oil", x: 2765, y: 336, w: 24, h: 30 },
      { id: "ch6-save-3", kind: "save", x: 3250, y: 195, w: 44, h: 60 },
      { id: "ch6-key", kind: "sunKey", x: 3525, y: 165, w: 72, h: 90, requiresPuzzle: "ch6-p1", label: "کلیدِ پیچِ کوکِ خورشید" },
    ],
    mainPuzzleId: "ch6-p1",
  }),
];
