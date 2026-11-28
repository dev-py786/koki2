export type PuzzleId =
  | "gears3"
  | "gears4"
  | "lightsOff"
  | "lightsOn"
  | "pipes"
  | "scale"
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
    title: "دست‌های ساعت‌ساز",
    text: "پیرمرد آخرین چرخ‌دنده را در سینه‌ات گذاشت و زمزمه کرد: «وقتی شهر یخ بست، تنها تپشی که نباید بایستد تویی.»",
  },
  2: {
    title: "چراغ‌های بازار",
    text: "پیش از سرمای بزرگ، ربات‌های بازار هر غروب کنار فواره‌های بخار می‌رقصیدند و برای طلوع بعدی آواز می‌خواندند.",
  },
  3: {
    title: "سرودِ چرخ‌دنده‌ها",
    text: "همهٔ لوله‌ها و پیستون‌های کارخانه زمانی هم‌صدا می‌زدند؛ مثل یک قلبِ بزرگ از برنج و بخار.",
  },
  4: {
    title: "آخرین طلوع",
    text: "برف از آن شب آغاز شد که خورشیدِ برج ترک برداشت و سایه‌ها تمامِ آینه‌های رصدخانه را پوشاندند.",
  },
  5: {
    title: "پارهٔ پنهان",
    text: "ساعت‌ساز کلیدِ خورشید را از روی الگوی تپشِ قلبِ تو تراشیده بود؛ تو فقط یک عروسک نیستی، خودِ نبضِ شهری.",
  },
};

export const TRUTH =
  "مُهر حقیقت شکسته شد: شهر به خاطر خرابیِ چرخ‌ها نخوابید؛ ساعت‌ساز خود خورشید را متوقف کرد تا تو در آرامشِ یخ‌زده بیدار شوی و راهِ بازگشتِ گرما را با دست‌های خودت پیدا کنی.";

export const LEVELS: Array<() => LevelDef> = [
  // ================= CHAPTER 1: Silent Workshop =================
  () => ({
    name: "کارگاهِ خاموش",
    goal: "کورهٔ کارگاه را روشن کن و پارهٔ خاطرهٔ اول را بردار",
    width: 2450,
    height: 760,
    spawn: { x: 90, y: 540 },
    theme: {
      skyTop: "#0a0e1f",
      skyBottom: "#1d1a2f",
      accent: "#ffb347",
      glow: "rgba(255, 179, 71, 0.25)",
      particle: "snow",
      architecture: "workshop",
    },
    platforms: [
      { x: 0, y: 600, w: 560, h: 160, kind: "brass" },
      { x: 250, y: 515, w: 150, h: 24, kind: "stone", oneway: true },
      { x: 640, y: 560, w: 320, h: 200, kind: "stone" },
      { x: 750, y: 455, w: 180, h: 22, kind: "brass", oneway: true },
      { x: 1030, y: 515, w: 220, h: 245, kind: "brass" },
      // Gap bridged by dryGear lubrication or careful jump
      { id: "ch1-bridge", x: 1250, y: 515, w: 190, h: 22, kind: "bridge", lockedBy: "ch1-dry" },
      { x: 1440, y: 515, w: 360, h: 245, kind: "stone" },
      { x: 1520, y: 395, w: 230, h: 24, kind: "brass", oneway: true },
      { x: 1870, y: 470, w: 580, h: 290, kind: "brass" },
      { x: 1960, y: 355, w: 210, h: 24, kind: "stone", oneway: true },
    ],
    movingPlatforms: [
      { x: 1270, y: 620, w: 120, h: 20, dx: 0, dy: -115, speed: 1.3 },
    ],
    ladders: [
      { x: 775, y: 455, h: 105 },
      { x: 1550, y: 395, h: 120 },
    ],
    springs: [
      { x: 1150, y: 503, w: 48 },
    ],
    hazards: [
      { kind: "spikes", x: 560, y: 710, w: 80, h: 30 },
      { kind: "steamVent", x: 1680, y: 515, dir: "up", length: 115, period: 3.4, offset: 0.5 },
    ],
    objects: [
      { id: "ch1-barrel-1", kind: "barrel", x: 180, y: 544, w: 42, h: 56, label: "بشکهٔ گرم" },
      { id: "ch1-oil-1", kind: "oil", x: 315, y: 475, w: 24, h: 30 },
      { id: "ch1-oil-2", kind: "oil", x: 830, y: 412, w: 24, h: 30 },
      { id: "ch1-save-1", kind: "save", x: 685, y: 500, w: 44, h: 60, label: "جای امن" },
      { id: "ch1-p1", kind: "puzzle", x: 1090, y: 450, w: 54, h: 65, puzzle: "gears3", unlockId: "ch1-p2", label: "قفلِ سه چرخ" },
      { id: "ch1-dry", kind: "dryGear", x: 1205, y: 465, w: 42, h: 50, unlockId: "ch1-bridge", label: "چرخِ خشک (۱ روغن)" },
      { id: "ch1-oil-3", kind: "oil", x: 1620, y: 350, w: 24, h: 30 },
      { id: "ch1-barrel-2", kind: "barrel", x: 1470, y: 459, w: 42, h: 56 },
      { id: "ch1-save-2", kind: "save", x: 1900, y: 410, w: 44, h: 60 },
      { id: "ch1-p2", kind: "puzzle", x: 2030, y: 290, w: 56, h: 65, puzzle: "pipes", unlockId: "ch1-exit", label: "دیگِ بخارِ کارگاه" },
      { id: "ch1-mem-1", kind: "memory", x: 2180, y: 420, w: 34, h: 42, memoryId: 1, requiresPuzzle: "ch1-p2" },
      { id: "ch1-cit-1", kind: "citizen", x: 2110, y: 414, w: 40, h: 56, requiresPuzzle: "ch1-p2" },
      { id: "ch1-exit", kind: "exit", x: 2320, y: 382, w: 64, h: 88, requiresPuzzle: "ch1-p2", requiresMemory: 1, label: "دروازهٔ کوچهٔ یخ‌زده" },
    ],
    mainPuzzleId: "ch1-p2",
  }),

  // ================= CHAPTER 2: Frozen Alley =================
  () => ({
    name: "کوچهٔ یخ‌زده",
    goal: "شیرهای یخی و ترازو را متعادل کن تا بازار بیدار شود",
    width: 2700,
    height: 780,
    spawn: { x: 85, y: 540 },
    theme: {
      skyTop: "#071327",
      skyBottom: "#173353",
      accent: "#7fd0ff",
      glow: "rgba(127, 208, 255, 0.24)",
      particle: "snow",
      architecture: "alley",
    },
    platforms: [
      { x: 0, y: 600, w: 460, h: 180, kind: "ice" },
      { x: 540, y: 550, w: 340, h: 230, kind: "stone" },
      { x: 640, y: 430, w: 180, h: 22, kind: "ice", oneway: true },
      { x: 960, y: 495, w: 340, h: 285, kind: "ice" },
      { x: 1390, y: 540, w: 350, h: 240, kind: "stone" },
      { x: 1470, y: 415, w: 200, h: 22, kind: "brass", oneway: true },
      { id: "ch2-bridge", x: 1740, y: 520, w: 170, h: 22, kind: "bridge", lockedBy: "ch2-dry" },
      { x: 1910, y: 520, w: 360, h: 260, kind: "ice" },
      { x: 2020, y: 390, w: 190, h: 22, kind: "brass", oneway: true },
      { x: 2340, y: 465, w: 360, h: 315, kind: "stone" },
    ],
    movingPlatforms: [
      { x: 1755, y: 610, w: 130, h: 20, dx: 0, dy: -90, speed: 1.45 },
    ],
    ladders: [
      { x: 660, y: 430, h: 120 },
      { x: 2050, y: 390, h: 130 },
    ],
    springs: [
      { x: 820, y: 538, w: 48 },
      { x: 1650, y: 528, w: 48 },
    ],
    hazards: [
      { kind: "icicle", x: 700, y: 180, dropDist: 360 },
      { kind: "drone", x0: 990, x1: 1270, y: 405, speed: 95, fireInterval: 2.6 },
      { kind: "spikes", x: 1310, y: 690, w: 70, h: 30 },
      { kind: "icicle", x: 1550, y: 170, dropDist: 350 },
      { kind: "steamVent", x: 1980, y: 520, dir: "up", length: 120, period: 3.1, offset: 1.0 },
    ],
    objects: [
      { id: "ch2-barrel-1", kind: "barrel", x: 175, y: 544, w: 42, h: 56 },
      { id: "ch2-oil-1", kind: "oil", x: 380, y: 552, w: 24, h: 30 },
      { id: "ch2-oil-2", kind: "oil", x: 735, y: 386, w: 24, h: 30 },
      { id: "ch2-save-1", kind: "save", x: 575, y: 490, w: 44, h: 60 },
      { id: "ch2-p1", kind: "puzzle", x: 1120, y: 430, w: 54, h: 65, puzzle: "lightsOff", unlockId: "ch2-p2", label: "شیرهای یخی" },
      { id: "ch2-barrel-2", kind: "barrel", x: 1425, y: 484, w: 42, h: 56 },
      { id: "ch2-oil-3", kind: "oil", x: 1565, y: 372, w: 24, h: 30 },
      { id: "ch2-dry", kind: "dryGear", x: 1700, y: 490, w: 42, h: 50, unlockId: "ch2-bridge", label: "چرخِ پلِ بازار" },
      { id: "ch2-save-2", kind: "save", x: 1940, y: 460, w: 44, h: 60 },
      { id: "ch2-p2", kind: "puzzle", x: 2095, y: 325, w: 56, h: 65, puzzle: "scale", unlockId: "ch2-exit", label: "ترازوی یخی" },
      { id: "ch2-cit-1", kind: "citizen", x: 2190, y: 464, w: 40, h: 56, requiresPuzzle: "ch2-p2" },
      { id: "ch2-mem-2", kind: "memory", x: 2420, y: 412, w: 34, h: 42, memoryId: 2, requiresPuzzle: "ch2-p2" },
      { id: "ch2-exit", kind: "exit", x: 2565, y: 377, w: 64, h: 88, requiresPuzzle: "ch2-p2", requiresMemory: 2, label: "دروازهٔ کارخانهٔ بخار" },
    ],
    mainPuzzleId: "ch2-p2",
  }),

  // ================= CHAPTER 3: Steam Foundry =================
  () => ({
    name: "کارخانهٔ بخار",
    goal: "چرخ‌های کوپل‌شده و دیگ‌های فشار را هم‌آهنگ کن",
    width: 2850,
    height: 800,
    spawn: { x: 85, y: 560 },
    theme: {
      skyTop: "#140b0a",
      skyBottom: "#2f1912",
      accent: "#ff8c42",
      glow: "rgba(255, 140, 66, 0.25)",
      particle: "steam",
      architecture: "foundry",
    },
    platforms: [
      { x: 0, y: 620, w: 440, h: 180, kind: "brass" },
      { x: 520, y: 565, w: 280, h: 235, kind: "stone" },
      { x: 960, y: 525, w: 350, h: 275, kind: "brass" },
      { x: 1050, y: 405, w: 190, h: 22, kind: "brass", oneway: true },
      { x: 1410, y: 485, w: 310, h: 315, kind: "stone" },
      { id: "ch3-bridge", x: 1720, y: 485, w: 190, h: 22, kind: "bridge", lockedBy: "ch3-dry" },
      { x: 1910, y: 485, w: 420, h: 315, kind: "brass" },
      { x: 2040, y: 365, w: 210, h: 22, kind: "stone", oneway: true },
      { x: 2420, y: 455, w: 430, h: 345, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 810, y: 550, w: 120, h: 20, dx: 0, dy: -90, speed: 1.7 },
      { x: 1745, y: 600, w: 130, h: 20, dx: 0, dy: -115, speed: 1.6 },
    ],
    ladders: [
      { x: 1075, y: 405, h: 120 },
      { x: 2065, y: 365, h: 120 },
    ],
    springs: [
      { x: 740, y: 553, w: 48 },
      { x: 2270, y: 473, w: 48 },
    ],
    hazards: [
      { kind: "steamVent", x: 630, y: 565, dir: "up", length: 120, period: 2.9, offset: 0 },
      { kind: "drone", x0: 1000, x1: 1280, y: 335, speed: 110, fireInterval: 2.3 },
      { kind: "steamVent", x: 1510, y: 485, dir: "up", length: 130, period: 2.7, offset: 1.2 },
      { kind: "pendulum", cx: 1815, cy: 230, length: 185, maxAngle: 0.72, speed: 2.2, phase: 0 },
      { kind: "drone", x0: 1950, x1: 2290, y: 295, speed: 120, fireInterval: 2.1 },
    ],
    objects: [
      { id: "ch3-barrel-1", kind: "barrel", x: 170, y: 564, w: 42, h: 56 },
      { id: "ch3-oil-1", kind: "oil", x: 360, y: 572, w: 24, h: 30 },
      { id: "ch3-save-1", kind: "save", x: 555, y: 505, w: 44, h: 60 },
      { id: "ch3-oil-2", kind: "oil", x: 1135, y: 360, w: 24, h: 30 },
      { id: "ch3-p1", kind: "puzzle", x: 1185, y: 460, w: 54, h: 65, puzzle: "gears4", unlockId: "ch3-p2", label: "چرخ‌های کوپل‌شده" },
      { id: "ch3-barrel-2", kind: "barrel", x: 1445, y: 429, w: 42, h: 56 },
      { id: "ch3-dry", kind: "dryGear", x: 1675, y: 435, w: 42, h: 50, unlockId: "ch3-bridge", label: "درِ پیستونِ بخار" },
      { id: "ch3-save-2", kind: "save", x: 1945, y: 425, w: 44, h: 60 },
      { id: "ch3-oil-3", kind: "oil", x: 2130, y: 320, w: 24, h: 30 },
      { id: "ch3-p2", kind: "puzzle", x: 2170, y: 300, w: 56, h: 65, puzzle: "lightsOn", unlockId: "ch3-exit", label: "ترک‌های یخ" },
      { id: "ch3-cit-1", kind: "citizen", x: 2500, y: 399, w: 40, h: 56, requiresPuzzle: "ch3-p2" },
      { id: "ch3-mem-3", kind: "memory", x: 2580, y: 405, w: 34, h: 42, memoryId: 3, requiresPuzzle: "ch3-p2" },
      { id: "ch3-exit", kind: "exit", x: 2720, y: 367, w: 64, h: 88, requiresPuzzle: "ch3-p2", requiresMemory: 3, label: "دروازهٔ رصدخانه" },
    ],
    mainPuzzleId: "ch3-p2",
  }),

  // ================= CHAPTER 4: Observatory of Mirrors =================
  () => ({
    name: "رصدخانهٔ آینه‌ها",
    goal: "پرتوِ نور و پژواکِ زنگ‌ها را به برجِ تپش برسان",
    width: 2950,
    height: 820,
    spawn: { x: 85, y: 580 },
    theme: {
      skyTop: "#0b0720",
      skyBottom: "#23194a",
      accent: "#d6a8ff",
      glow: "rgba(214, 168, 255, 0.26)",
      particle: "stars",
      architecture: "observatory",
    },
    platforms: [
      { x: 0, y: 640, w: 430, h: 180, kind: "stone" },
      { x: 520, y: 585, w: 310, h: 235, kind: "ice" },
      { x: 930, y: 525, w: 380, h: 295, kind: "stone" },
      { x: 1020, y: 400, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 1410, y: 470, w: 280, h: 350, kind: "ice" },
      { id: "ch4-bridge", x: 1690, y: 470, w: 210, h: 22, kind: "bridge", lockedBy: "ch4-dry" },
      { x: 1900, y: 470, w: 430, h: 350, kind: "stone" },
      { x: 2010, y: 345, w: 230, h: 22, kind: "brass", oneway: true },
      { x: 2430, y: 425, w: 520, h: 395, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 835, y: 560, w: 90, h: 20, dx: 0, dy: -70, speed: 1.8 },
      { x: 1715, y: 590, w: 150, h: 20, dx: 0, dy: -120, speed: 1.75 },
    ],
    ladders: [
      { x: 1045, y: 400, h: 125 },
      { x: 2035, y: 345, h: 125 },
    ],
    springs: [
      { x: 455, y: 628, w: 48 },
      { x: 1335, y: 513, w: 48 },
      { x: 2350, y: 458, w: 48 },
    ],
    hazards: [
      { kind: "drone", x0: 550, x1: 800, y: 485, speed: 115, fireInterval: 2.1 },
      { kind: "icicle", x: 1140, y: 150, dropDist: 370 },
      { kind: "pendulum", cx: 1550, cy: 200, length: 195, maxAngle: 0.78, speed: 2.35, phase: 1.1 },
      { kind: "drone", x0: 1940, x1: 2280, y: 270, speed: 125, fireInterval: 1.95 },
      { kind: "steamVent", x: 2510, y: 425, dir: "up", length: 120, period: 2.8, offset: 0.4 },
    ],
    objects: [
      { id: "ch4-barrel-1", kind: "barrel", x: 175, y: 584, w: 42, h: 56 },
      { id: "ch4-oil-1", kind: "oil", x: 350, y: 592, w: 24, h: 30 },
      { id: "ch4-save-1", kind: "save", x: 550, y: 525, w: 44, h: 60 },
      { id: "ch4-oil-2", kind: "oil", x: 1120, y: 356, w: 24, h: 30 },
      { id: "ch4-p1", kind: "puzzle", x: 1180, y: 460, w: 54, h: 65, puzzle: "lightpath", unlockId: "ch4-p2", label: "منشورِ راهِ نور" },
      { id: "ch4-barrel-2", kind: "barrel", x: 1440, y: 414, w: 42, h: 56 },
      { id: "ch4-dry", kind: "dryGear", x: 1640, y: 420, w: 42, h: 50, unlockId: "ch4-bridge", label: "پلِ رصدخانه" },
      { id: "ch4-save-2", kind: "save", x: 1935, y: 410, w: 44, h: 60 },
      { id: "ch4-oil-3", kind: "oil", x: 2145, y: 300, w: 24, h: 30 },
      { id: "ch4-p2", kind: "puzzle", x: 2160, y: 280, w: 56, h: 65, puzzle: "echo", unlockId: "ch4-exit", label: "پژواکِ چهار پرده" },
      { id: "ch4-cit-1", kind: "citizen", x: 2595, y: 369, w: 40, h: 56, requiresPuzzle: "ch4-p2" },
      { id: "ch4-mem-4", kind: "memory", x: 2675, y: 375, w: 34, h: 42, memoryId: 4, requiresPuzzle: "ch4-p2" },
      { id: "ch4-exit", kind: "exit", x: 2820, y: 337, w: 64, h: 88, requiresPuzzle: "ch4-p2", requiresMemory: 4, label: "ورودیِ تالارِ تپش" },
    ],
    mainPuzzleId: "ch4-p2",
  }),

  // ================= CHAPTER 5: Chamber of Pulse =================
  () => ({
    name: "تالارِ تپش",
    goal: "نفس و ضربانِ گمشده را بازیاب و رازِ ساعت‌ساز را کشف کن",
    width: 3000,
    height: 840,
    spawn: { x: 85, y: 600 },
    theme: {
      skyTop: "#13071c",
      skyBottom: "#2b1236",
      accent: "#ff7a6a",
      glow: "rgba(255, 122, 106, 0.28)",
      particle: "sparks",
      architecture: "pulse",
    },
    platforms: [
      { x: 0, y: 660, w: 440, h: 180, kind: "brass" },
      { x: 520, y: 600, w: 300, h: 240, kind: "stone" },
      { x: 920, y: 540, w: 360, h: 300, kind: "brass" },
      { x: 960, y: 380, w: 220, h: 22, kind: "stone", oneway: true },
      // Secret alcove up high for Seal + Memory 5
      { x: 980, y: 245, w: 240, h: 22, kind: "brass", oneway: true },
      { x: 1380, y: 495, w: 340, h: 345, kind: "stone" },
      { id: "ch5-bridge", x: 1720, y: 495, w: 200, h: 22, kind: "bridge", lockedBy: "ch5-dry" },
      { x: 1920, y: 495, w: 420, h: 345, kind: "brass" },
      { x: 2040, y: 365, w: 220, h: 22, kind: "stone", oneway: true },
      { x: 2430, y: 430, w: 570, h: 410, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 830, y: 580, w: 85, h: 20, dx: 0, dy: -75, speed: 1.85 },
      { x: 1740, y: 615, w: 150, h: 20, dx: 0, dy: -120, speed: 1.9 },
    ],
    ladders: [
      { x: 990, y: 380, h: 160 },
      { x: 1090, y: 245, h: 135 },
      { x: 2060, y: 365, h: 130 },
    ],
    springs: [
      { x: 755, y: 588, w: 48 },
      { x: 1645, y: 483, w: 48 },
      { x: 2365, y: 483, w: 48 },
    ],
    hazards: [
      { kind: "pendulum", cx: 680, cy: 310, length: 215, maxAngle: 0.78, speed: 2.3, phase: 0.3 },
      { kind: "drone", x0: 960, x1: 1240, y: 455, speed: 120, fireInterval: 2.0 },
      { kind: "steamVent", x: 1500, y: 495, dir: "up", length: 130, period: 2.6, offset: 0.8 },
      { kind: "pendulum", cx: 1810, cy: 215, length: 205, maxAngle: 0.8, speed: 2.45, phase: 1.5 },
      { kind: "drone", x0: 1960, x1: 2290, y: 285, speed: 135, fireInterval: 1.85 },
      { kind: "icicle", x: 2560, y: 140, dropDist: 300 },
    ],
    objects: [
      { id: "ch5-barrel-1", kind: "barrel", x: 170, y: 604, w: 42, h: 56 },
      { id: "ch5-oil-1", kind: "oil", x: 350, y: 612, w: 24, h: 30 },
      { id: "ch5-save-1", kind: "save", x: 550, y: 540, w: 44, h: 60 },
      { id: "ch5-seal", kind: "seal", x: 1020, y: 188, w: 46, h: 56, label: "مُهرِ حقیقت" },
      { id: "ch5-mem-5", kind: "memory", x: 1165, y: 195, w: 34, h: 42, memoryId: 5 },
      { id: "ch5-p1", kind: "puzzle", x: 1170, y: 475, w: 54, h: 65, puzzle: "order", unlockId: "ch5-p2", label: "ترتیبِ نفس" },
      { id: "ch5-barrel-2", kind: "barrel", x: 1415, y: 439, w: 42, h: 56 },
      { id: "ch5-oil-2", kind: "oil", x: 1560, y: 445, w: 24, h: 30 },
      { id: "ch5-dry", kind: "dryGear", x: 1680, y: 445, w: 42, h: 50, unlockId: "ch5-bridge", label: "چرخِ تپش" },
      { id: "ch5-save-2", kind: "save", x: 1950, y: 435, w: 44, h: 60 },
      { id: "ch5-oil-3", kind: "oil", x: 2180, y: 315, w: 24, h: 30 },
      { id: "ch5-p2", kind: "puzzle", x: 2595, y: 365, w: 58, h: 65, puzzle: "pulse", unlockId: "ch5-exit", label: "ضربانِ گمشده" },
      { id: "ch5-cit-1", kind: "citizen", x: 2700, y: 374, w: 40, h: 56, requiresPuzzle: "ch5-p2" },
      { id: "ch5-exit", kind: "exit", x: 2865, y: 342, w: 64, h: 88, requiresPuzzle: "ch5-p2", label: "بامِ دلِ خورشید" },
    ],
    mainPuzzleId: "ch5-p2",
  }),

  // ================= CHAPTER 6: Heart of the Sun =================
  () => ({
    name: "دلِ خورشید",
    goal: "نیمهٔ تاریکِ خورشید را روشن کن و کلیدِ کوک را بچرخان",
    width: 2650,
    height: 820,
    spawn: { x: 85, y: 600 },
    theme: {
      skyTop: "#140b18",
      skyBottom: "#362018",
      accent: "#ffd27a",
      glow: "rgba(255, 210, 122, 0.3)",
      particle: "sparks",
      architecture: "sun",
    },
    platforms: [
      { x: 0, y: 660, w: 460, h: 160, kind: "brass" },
      { x: 540, y: 585, w: 300, h: 235, kind: "brass" },
      { x: 940, y: 515, w: 330, h: 305, kind: "stone" },
      { x: 1360, y: 445, w: 340, h: 375, kind: "brass" },
      { x: 1790, y: 380, w: 860, h: 440, kind: "brass" },
      { x: 1940, y: 265, w: 260, h: 22, kind: "stone", oneway: true },
    ],
    movingPlatforms: [
      { x: 465, y: 615, w: 70, h: 18, dx: 0, dy: -40, speed: 1.5 },
      { x: 1275, y: 510, w: 80, h: 18, dx: 0, dy: -65, speed: 1.75 },
    ],
    ladders: [
      { x: 1970, y: 265, h: 115 },
    ],
    springs: [
      { x: 855, y: 573, w: 48 },
      { x: 1715, y: 433, w: 48 },
    ],
    hazards: [
      { kind: "pendulum", cx: 700, cy: 300, length: 210, maxAngle: 0.72, speed: 2.3, phase: 0 },
      { kind: "drone", x0: 970, x1: 1240, y: 410, speed: 125, fireInterval: 2.0 },
      { kind: "steamVent", x: 1520, y: 445, dir: "up", length: 130, period: 2.7, offset: 0.6 },
      { kind: "pendulum", cx: 1640, cy: 175, length: 190, maxAngle: 0.74, speed: 2.4, phase: 1.2 },
    ],
    objects: [
      { id: "ch6-barrel-1", kind: "barrel", x: 180, y: 604, w: 42, h: 56 },
      { id: "ch6-oil-1", kind: "oil", x: 350, y: 612, w: 24, h: 30 },
      { id: "ch6-save-1", kind: "save", x: 580, y: 525, w: 44, h: 60 },
      { id: "ch6-oil-2", kind: "oil", x: 1090, y: 465, w: 24, h: 30 },
      { id: "ch6-barrel-2", kind: "barrel", x: 1410, y: 389, w: 42, h: 56 },
      { id: "ch6-save-2", kind: "save", x: 1835, y: 320, w: 44, h: 60 },
      { id: "ch6-p1", kind: "puzzle", x: 2060, y: 200, w: 60, h: 65, puzzle: "mirror", unlockId: "ch6-key", label: "آینهٔ خورشید" },
      { id: "ch6-cit-1", kind: "citizen", x: 2150, y: 324, w: 40, h: 56, requiresPuzzle: "ch6-p1" },
      { id: "ch6-cit-2", kind: "citizen", x: 2225, y: 324, w: 40, h: 56, requiresPuzzle: "ch6-p1" },
      { id: "ch6-key", kind: "sunKey", x: 2390, y: 295, w: 68, h: 85, requiresPuzzle: "ch6-p1", label: "کلیدِ کوکِ خورشید" },
    ],
    mainPuzzleId: "ch6-p1",
  }),
];
