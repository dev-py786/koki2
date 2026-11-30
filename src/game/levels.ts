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
    text: "پیرمرد آخرین چرخ‌دنده را در سینه‌ات گذاشت و زمزمه کرد: «با ایستادنِ خورشید همهٔ شهر یخ بست؛ تنها تپشی که نباید خاموش شود تویی.»",
  },
  2: {
    title: "چراغ‌های بازار",
    text: "پیش از سرمای بزرگ، ربات‌های خورشیدیِ بازار با نورِ طلوع جان می‌گرفتند و هر غروب کنار فواره‌های بخار آواز می‌خواندند.",
  },
  3: {
    title: "سرودِ چرخ‌دنده‌ها",
    text: "همهٔ لوله‌ها و پیستون‌های کارخانه زمانی هم‌صدا می‌زدند؛ تا روزی که چرخِ خورشید شکست و برف بر تمامِ بام‌ها نشست.",
  },
  4: {
    title: "آخرین طلوع",
    text: "برف از همان سحرِ سنگین آغاز شد که خورشیدِ بزرگ ناگهان از حرکت ایستاد و سایه تمامِ آینه‌های رصدخانه را پوشاند.",
  },
  5: {
    title: "پارهٔ پنهان",
    text: "ساعت‌ساز با آخرین توان کلیدِ خورشید را از روی تپشِ قلبِ تو تراشید؛ تا خودت به بامِ برج برسی و خورشید را از نو کوک کنی.",
  },
};

export const TRUTH =
  "مُهر حقیقت شکسته شد: با ایستادنِ ناگهانیِ خورشید، شهر در یخ و خاموشی فرو رفت؛ ساعت‌ساز تا واپسین لحظه کوشید خورشید را نگه دارد و آخرین جرقه‌اش را در قلبِ تو نهاد تا گرما را به شهر بازگردانی.";

export const LEVELS: Array<() => LevelDef> = [
  // ================= CHAPTER 1: Silent Workshop =================
  () => ({
    name: "کارگاهِ خاموش",
    goal: "کورهٔ کارگاه را روشن کن و پارهٔ خاطرهٔ اول را بردار",
    width: 3000,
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
      { x: 0, y: 640, w: 620, h: 180, kind: "brass" },
      // Aerial stepping balconies early on
      { x: 270, y: 545, w: 180, h: 22, kind: "stone", oneway: true },
      { x: 470, y: 455, w: 170, h: 22, kind: "brass", oneway: true },
      { x: 710, y: 590, w: 410, h: 230, kind: "stone" },
      { x: 800, y: 465, w: 220, h: 22, kind: "brass", oneway: true },
      // Sky bridge route
      { x: 950, y: 345, w: 180, h: 22, kind: "brass", oneway: true },
      { x: 1210, y: 545, w: 320, h: 275, kind: "brass" },
      { id: "ch1-bridge", x: 1530, y: 545, w: 220, h: 22, kind: "bridge", lockedBy: "ch1-dry" },
      { x: 1750, y: 545, w: 460, h: 275, kind: "stone" },
      // Elevated loft & high aerial path
      { x: 1830, y: 415, w: 260, h: 24, kind: "brass", oneway: true },
      { x: 2050, y: 310, w: 190, h: 22, kind: "stone", oneway: true },
      { x: 2300, y: 495, w: 700, h: 325, kind: "brass" },
      { x: 2380, y: 375, w: 250, h: 24, kind: "stone", oneway: true },
      { x: 2610, y: 275, w: 180, h: 22, kind: "brass", oneway: true },
    ],
    movingPlatforms: [
      { x: 1565, y: 655, w: 140, h: 20, dx: 0, dy: -110, speed: 1.25 },
    ],
    ladders: [
      { x: 840, y: 465, h: 125 },
      { x: 1875, y: 415, h: 130 },
      { x: 2415, y: 375, h: 120 },
    ],
    springs: [
      { x: 1030, y: 578, w: 48 },
      { x: 1465, y: 533, w: 48 },
    ],
    hazards: [
      { kind: "spikes", x: 625, y: 740, w: 80, h: 30 },
      { kind: "steamVent", x: 2040, y: 545, dir: "up", length: 115, period: 3.4, offset: 0.5 },
    ],
    objects: [
      { id: "ch1-barrel-1", kind: "barrel", x: 190, y: 584, w: 42, h: 56, label: "بشکهٔ گرم" },
      { id: "ch1-oil-1", kind: "oil", x: 345, y: 505, w: 24, h: 30 },
      { id: "ch1-oil-4", kind: "oil", x: 540, y: 412, w: 24, h: 30 },
      { id: "ch1-save-1", kind: "save", x: 755, y: 530, w: 44, h: 60, label: "جای امن" },
      { id: "ch1-oil-2", kind: "oil", x: 1025, y: 302, w: 24, h: 30 },
      { id: "ch1-p1", kind: "puzzle", x: 1295, y: 480, w: 54, h: 65, puzzle: "gears3", unlockId: "ch1-p2", label: "قفلِ سه چرخ" },
      { id: "ch1-dry", kind: "dryGear", x: 1405, y: 495, w: 42, h: 50, unlockId: "ch1-bridge", label: "چرخِ خشک (۱ روغن)" },
      { id: "ch1-barrel-2", kind: "barrel", x: 1790, y: 489, w: 42, h: 56 },
      { id: "ch1-oil-3", kind: "oil", x: 2130, y: 268, w: 24, h: 30 },
      { id: "ch1-save-2", kind: "save", x: 2335, y: 435, w: 44, h: 60 },
      { id: "ch1-p2", kind: "puzzle", x: 2495, y: 310, w: 56, h: 65, puzzle: "pipes", unlockId: "ch1-exit", label: "دیگِ بخارِ کارگاه" },
      { id: "ch1-cit-1", kind: "citizen", x: 2560, y: 439, w: 44, h: 56, requiresPuzzle: "ch1-p2" },
      { id: "ch1-mem-1", kind: "memory", x: 2685, y: 222, w: 34, h: 42, memoryId: 1, requiresPuzzle: "ch1-p2" },
      { id: "ch1-exit", kind: "exit", x: 2860, y: 407, w: 64, h: 88, requiresPuzzle: "ch1-p2", requiresMemory: 1, label: "دروازهٔ کوچهٔ یخ‌زده" },
    ],
    mainPuzzleId: "ch1-p2",
  }),

  // ================= CHAPTER 2: Frozen Alley =================
  () => ({
    name: "کوچهٔ یخ‌زده",
    goal: "شیرهای یخی و ترازو را متعادل کن تا ربات‌های بازار بیدار شوند",
    width: 3250,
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
      { x: 0, y: 640, w: 510, h: 200, kind: "ice" },
      { x: 300, y: 545, w: 160, h: 22, kind: "brass", oneway: true },
      { x: 600, y: 585, w: 430, h: 255, kind: "stone" },
      { x: 700, y: 455, w: 210, h: 22, kind: "ice", oneway: true },
      // Sky rooftops
      { x: 880, y: 340, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 1120, y: 530, w: 440, h: 310, kind: "ice" },
      { x: 1220, y: 380, w: 210, h: 22, kind: "stone", oneway: true },
      { x: 1650, y: 575, w: 440, h: 265, kind: "stone" },
      { x: 1740, y: 440, w: 230, h: 22, kind: "brass", oneway: true },
      { id: "ch2-bridge", x: 2090, y: 550, w: 220, h: 22, kind: "bridge", lockedBy: "ch2-dry" },
      { x: 2310, y: 550, w: 450, h: 290, kind: "ice" },
      { x: 2410, y: 410, w: 230, h: 22, kind: "brass", oneway: true },
      { x: 2560, y: 290, w: 180, h: 22, kind: "stone", oneway: true },
      { x: 2850, y: 495, w: 400, h: 345, kind: "stone" },
    ],
    movingPlatforms: [
      { x: 2125, y: 645, w: 145, h: 20, dx: 0, dy: -95, speed: 1.4 },
    ],
    ladders: [
      { x: 730, y: 455, h: 130 },
      { x: 1785, y: 440, h: 135 },
      { x: 2450, y: 410, h: 140 },
    ],
    springs: [
      { x: 960, y: 573, w: 48 },
      { x: 2005, y: 563, w: 48 },
      { x: 2710, y: 538, w: 48 },
    ],
    hazards: [
      { kind: "icicle", x: 790, y: 180, dropDist: 390 },
      { kind: "drone", x0: 1140, x1: 1520, y: 430, speed: 95, fireInterval: 2.6 },
      { kind: "spikes", x: 1565, y: 730, w: 80, h: 30 },
      { kind: "icicle", x: 1850, y: 170, dropDist: 380 },
      { kind: "steamVent", x: 2380, y: 550, dir: "up", length: 120, period: 3.1, offset: 1.0 },
      { kind: "drone", x0: 2360, x1: 2740, y: 315, speed: 105, fireInterval: 2.5 },
    ],
    objects: [
      { id: "ch2-barrel-1", kind: "barrel", x: 175, y: 584, w: 42, h: 56 },
      { id: "ch2-oil-1", kind: "oil", x: 370, y: 502, w: 24, h: 30 },
      { id: "ch2-save-1", kind: "save", x: 645, y: 525, w: 44, h: 60 },
      { id: "ch2-oil-2", kind: "oil", x: 965, y: 298, w: 24, h: 30 },
      { id: "ch2-p1", kind: "puzzle", x: 1345, y: 465, w: 54, h: 65, puzzle: "lightsOff", unlockId: "ch2-p2", label: "شیرهای یخی" },
      { id: "ch2-barrel-2", kind: "barrel", x: 1690, y: 519, w: 42, h: 56 },
      { id: "ch2-oil-3", kind: "oil", x: 1860, y: 396, w: 24, h: 30 },
      { id: "ch2-dry", kind: "dryGear", x: 2045, y: 520, w: 42, h: 50, unlockId: "ch2-bridge", label: "چرخِ پلِ بازار" },
      { id: "ch2-save-2", kind: "save", x: 2340, y: 490, w: 44, h: 60 },
      { id: "ch2-p2", kind: "puzzle", x: 2520, y: 345, w: 56, h: 65, puzzle: "scale", unlockId: "ch2-exit", label: "ترازوی یخی" },
      { id: "ch2-cit-1", kind: "citizen", x: 2630, y: 494, w: 44, h: 56, requiresPuzzle: "ch2-p2" },
      { id: "ch2-mem-2", kind: "memory", x: 2645, y: 238, w: 34, h: 42, memoryId: 2, requiresPuzzle: "ch2-p2" },
      { id: "ch2-exit", kind: "exit", x: 3100, y: 407, w: 64, h: 88, requiresPuzzle: "ch2-p2", requiresMemory: 2, label: "دروازهٔ کارخانهٔ بخار" },
    ],
    mainPuzzleId: "ch2-p2",
  }),

  // ================= CHAPTER 3: Steam Foundry =================
  () => ({
    name: "کارخانهٔ بخار",
    goal: "چرخ‌های کوپل‌شده و دیگ‌های فشار را هم‌آهنگ کن",
    width: 3400,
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
      { x: 0, y: 660, w: 500, h: 200, kind: "brass" },
      { x: 290, y: 560, w: 165, h: 22, kind: "stone", oneway: true },
      { x: 590, y: 605, w: 360, h: 255, kind: "stone" },
      { x: 660, y: 475, w: 190, h: 22, kind: "brass", oneway: true },
      // Sky beam bridge over gap
      { x: 860, y: 350, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 1110, y: 555, w: 430, h: 305, kind: "brass" },
      { x: 1210, y: 415, w: 230, h: 22, kind: "brass", oneway: true },
      { x: 1640, y: 510, w: 390, h: 350, kind: "stone" },
      { x: 1710, y: 375, w: 200, h: 22, kind: "brass", oneway: true },
      { id: "ch3-bridge", x: 2030, y: 510, w: 230, h: 22, kind: "bridge", lockedBy: "ch3-dry" },
      { x: 2260, y: 510, w: 510, h: 350, kind: "brass" },
      { x: 2380, y: 380, w: 240, h: 22, kind: "stone", oneway: true },
      { x: 2560, y: 265, w: 190, h: 22, kind: "brass", oneway: true },
      { x: 2880, y: 470, w: 520, h: 390, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 970, y: 575, w: 120, h: 20, dx: 0, dy: -90, speed: 1.6 },
      { x: 2070, y: 635, w: 150, h: 20, dx: 0, dy: -125, speed: 1.55 },
    ],
    ladders: [
      { x: 1255, y: 415, h: 140 },
      { x: 2415, y: 380, h: 130 },
    ],
    springs: [
      { x: 880, y: 593, w: 48 },
      { x: 1965, y: 498, w: 48 },
      { x: 2700, y: 498, w: 48 },
    ],
    hazards: [
      { kind: "steamVent", x: 745, y: 605, dir: "up", length: 120, period: 2.9, offset: 0 },
      { kind: "drone", x0: 1150, x1: 1490, y: 335, speed: 110, fireInterval: 2.3 },
      { kind: "steamVent", x: 1790, y: 510, dir: "up", length: 130, period: 2.7, offset: 1.2 },
      { kind: "pendulum", cx: 2145, cy: 230, length: 185, maxAngle: 0.72, speed: 2.15, phase: 0 },
      { kind: "drone", x0: 2310, x1: 2710, y: 295, speed: 120, fireInterval: 2.1 },
    ],
    objects: [
      { id: "ch3-barrel-1", kind: "barrel", x: 175, y: 604, w: 42, h: 56 },
      { id: "ch3-oil-1", kind: "oil", x: 365, y: 518, w: 24, h: 30 },
      { id: "ch3-save-1", kind: "save", x: 630, y: 545, w: 44, h: 60 },
      { id: "ch3-oil-2", kind: "oil", x: 945, y: 305, w: 24, h: 30 },
      { id: "ch3-p1", kind: "puzzle", x: 1350, y: 490, w: 54, h: 65, puzzle: "gears4", unlockId: "ch3-p2", label: "چرخ‌های کوپل‌شده" },
      { id: "ch3-barrel-2", kind: "barrel", x: 1680, y: 454, w: 42, h: 56 },
      { id: "ch3-dry", kind: "dryGear", x: 1920, y: 460, w: 42, h: 50, unlockId: "ch3-bridge", label: "درِ پیستونِ بخار" },
      { id: "ch3-save-2", kind: "save", x: 2300, y: 450, w: 44, h: 60 },
      { id: "ch3-oil-3", kind: "oil", x: 2645, y: 222, w: 24, h: 30 },
      { id: "ch3-p2", kind: "puzzle", x: 2515, y: 315, w: 56, h: 65, puzzle: "lightsOn", unlockId: "ch3-exit", label: "ترک‌های یخ" },
      { id: "ch3-cit-1", kind: "citizen", x: 2980, y: 414, w: 44, h: 56, requiresPuzzle: "ch3-p2" },
      { id: "ch3-mem-3", kind: "memory", x: 3090, y: 418, w: 34, h: 42, memoryId: 3, requiresPuzzle: "ch3-p2" },
      { id: "ch3-exit", kind: "exit", x: 3255, y: 382, w: 64, h: 88, requiresPuzzle: "ch3-p2", requiresMemory: 3, label: "دروازهٔ رصدخانه" },
    ],
    mainPuzzleId: "ch3-p2",
  }),

  // ================= CHAPTER 4: Observatory of Mirrors =================
  () => ({
    name: "رصدخانهٔ آینه‌ها",
    goal: "پرتوِ نور و پژواکِ زنگ‌ها را به برجِ تپش برسان",
    width: 3500,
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
      { x: 0, y: 680, w: 480, h: 200, kind: "stone" },
      { x: 290, y: 575, w: 165, h: 22, kind: "brass", oneway: true },
      { x: 580, y: 620, w: 390, h: 260, kind: "ice" },
      { x: 700, y: 485, w: 200, h: 22, kind: "brass", oneway: true },
      { x: 1080, y: 555, w: 450, h: 325, kind: "stone" },
      { x: 1180, y: 415, w: 230, h: 22, kind: "brass", oneway: true },
      // Sky observatory gallery
      { x: 1360, y: 295, w: 210, h: 22, kind: "stone", oneway: true },
      { x: 1640, y: 500, w: 360, h: 380, kind: "ice" },
      { id: "ch4-bridge", x: 2000, y: 500, w: 240, h: 22, kind: "bridge", lockedBy: "ch4-dry" },
      { x: 2240, y: 500, w: 510, h: 380, kind: "stone" },
      { x: 2360, y: 365, w: 260, h: 22, kind: "brass", oneway: true },
      { x: 2560, y: 245, w: 190, h: 22, kind: "stone", oneway: true },
      { x: 2870, y: 450, w: 630, h: 430, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 975, y: 590, w: 95, h: 20, dx: 0, dy: -75, speed: 1.7 },
      { x: 2045, y: 625, w: 155, h: 20, dx: 0, dy: -125, speed: 1.65 },
    ],
    ladders: [
      { x: 1215, y: 415, h: 140 },
      { x: 2405, y: 365, h: 135 },
    ],
    springs: [
      { x: 505, y: 668, w: 48 },
      { x: 1560, y: 543, w: 48 },
      { x: 2770, y: 488, w: 48 },
    ],
    hazards: [
      { kind: "drone", x0: 620, x1: 930, y: 470, speed: 110, fireInterval: 2.15 },
      { kind: "icicle", x: 1300, y: 140, dropDist: 400 },
      { kind: "pendulum", cx: 1820, cy: 200, length: 195, maxAngle: 0.76, speed: 2.25, phase: 1.1 },
      { kind: "drone", x0: 2290, x1: 2700, y: 265, speed: 125, fireInterval: 1.95 },
      { kind: "steamVent", x: 2980, y: 450, dir: "up", length: 120, period: 2.8, offset: 0.4 },
    ],
    objects: [
      { id: "ch4-barrel-1", kind: "barrel", x: 175, y: 624, w: 42, h: 56 },
      { id: "ch4-oil-1", kind: "oil", x: 360, y: 532, w: 24, h: 30 },
      { id: "ch4-save-1", kind: "save", x: 615, y: 560, w: 44, h: 60 },
      { id: "ch4-oil-2", kind: "oil", x: 1445, y: 250, w: 24, h: 30 },
      { id: "ch4-p1", kind: "puzzle", x: 1355, y: 490, w: 54, h: 65, puzzle: "lightpath", unlockId: "ch4-p2", label: "منشورِ راهِ نور" },
      { id: "ch4-barrel-2", kind: "barrel", x: 1680, y: 444, w: 42, h: 56 },
      { id: "ch4-dry", kind: "dryGear", x: 1935, y: 450, w: 42, h: 50, unlockId: "ch4-bridge", label: "پلِ رصدخانه" },
      { id: "ch4-save-2", kind: "save", x: 2280, y: 440, w: 44, h: 60 },
      { id: "ch4-oil-3", kind: "oil", x: 2645, y: 202, w: 24, h: 30 },
      { id: "ch4-p2", kind: "puzzle", x: 2530, y: 300, w: 56, h: 65, puzzle: "echo", unlockId: "ch4-exit", label: "پژواکِ چهار پرده" },
      { id: "ch4-cit-1", kind: "citizen", x: 3110, y: 394, w: 44, h: 56, requiresPuzzle: "ch4-p2" },
      { id: "ch4-mem-4", kind: "memory", x: 3205, y: 398, w: 34, h: 42, memoryId: 4, requiresPuzzle: "ch4-p2" },
      { id: "ch4-exit", kind: "exit", x: 3350, y: 362, w: 64, h: 88, requiresPuzzle: "ch4-p2", requiresMemory: 4, label: "ورودیِ تالارِ تپش" },
    ],
    mainPuzzleId: "ch4-p2",
  }),

  // ================= CHAPTER 5: Chamber of Pulse =================
  () => ({
    name: "تالارِ تپش",
    goal: "نفس و ضربانِ گمشده را بازیاب و رازِ ساعت‌ساز را کشف کن",
    width: 3550,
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
      { x: 0, y: 680, w: 490, h: 200, kind: "brass" },
      { x: 290, y: 575, w: 160, h: 22, kind: "stone", oneway: true },
      { x: 580, y: 615, w: 370, h: 265, kind: "stone" },
      { x: 1050, y: 555, w: 430, h: 325, kind: "brass" },
      { x: 1090, y: 405, w: 260, h: 22, kind: "stone", oneway: true },
      // High Secret Alcove for Truth Seal + Memory 5
      { x: 1110, y: 265, w: 280, h: 22, kind: "brass", oneway: true },
      { x: 1590, y: 505, w: 400, h: 375, kind: "stone" },
      { id: "ch5-bridge", x: 1990, y: 505, w: 240, h: 22, kind: "bridge", lockedBy: "ch5-dry" },
      { x: 2230, y: 505, w: 500, h: 375, kind: "brass" },
      { x: 2360, y: 375, w: 250, h: 22, kind: "stone", oneway: true },
      { x: 2560, y: 255, w: 190, h: 22, kind: "brass", oneway: true },
      { x: 2850, y: 440, w: 700, h: 440, kind: "brass" },
    ],
    movingPlatforms: [
      { x: 955, y: 590, w: 90, h: 20, dx: 0, dy: -75, speed: 1.8 },
      { x: 2035, y: 630, w: 155, h: 20, dx: 0, dy: -125, speed: 1.85 },
    ],
    ladders: [
      { x: 1125, y: 405, h: 150 },
      { x: 1235, y: 265, h: 140 },
      { x: 2400, y: 375, h: 130 },
    ],
    springs: [
      { x: 880, y: 603, w: 48 },
      { x: 1915, y: 493, w: 48 },
      { x: 2765, y: 493, w: 48 },
    ],
    hazards: [
      { kind: "pendulum", cx: 760, cy: 315, length: 215, maxAngle: 0.78, speed: 2.25, phase: 0.3 },
      { kind: "drone", x0: 1100, x1: 1440, y: 465, speed: 120, fireInterval: 2.0 },
      { kind: "steamVent", x: 1735, y: 505, dir: "up", length: 130, period: 2.6, offset: 0.8 },
      { kind: "pendulum", cx: 2110, cy: 215, length: 205, maxAngle: 0.8, speed: 2.4, phase: 1.5 },
      { kind: "drone", x0: 2290, x1: 2680, y: 275, speed: 130, fireInterval: 1.9 },
      { kind: "icicle", x: 2990, y: 140, dropDist: 310 },
    ],
    objects: [
      { id: "ch5-barrel-1", kind: "barrel", x: 175, y: 624, w: 42, h: 56 },
      { id: "ch5-oil-1", kind: "oil", x: 355, y: 532, w: 24, h: 30 },
      { id: "ch5-save-1", kind: "save", x: 615, y: 555, w: 44, h: 60 },
      { id: "ch5-seal", kind: "seal", x: 1155, y: 208, w: 46, h: 56, label: "مُهرِ حقیقت" },
      { id: "ch5-mem-5", kind: "memory", x: 1315, y: 214, w: 34, h: 42, memoryId: 5 },
      { id: "ch5-p1", kind: "puzzle", x: 1350, y: 490, w: 54, h: 65, puzzle: "order", unlockId: "ch5-p2", label: "ترتیبِ نفس" },
      { id: "ch5-barrel-2", kind: "barrel", x: 1630, y: 449, w: 42, h: 56 },
      { id: "ch5-oil-2", kind: "oil", x: 1805, y: 455, w: 24, h: 30 },
      { id: "ch5-dry", kind: "dryGear", x: 1945, y: 455, w: 42, h: 50, unlockId: "ch5-bridge", label: "چرخِ تپش" },
      { id: "ch5-save-2", kind: "save", x: 2270, y: 445, w: 44, h: 60 },
      { id: "ch5-oil-3", kind: "oil", x: 2645, y: 212, w: 24, h: 30 },
      { id: "ch5-p2", kind: "puzzle", x: 3090, y: 375, w: 58, h: 65, puzzle: "pulse", unlockId: "ch5-exit", label: "ضربانِ گمشده" },
      { id: "ch5-cit-1", kind: "citizen", x: 3220, y: 384, w: 44, h: 56, requiresPuzzle: "ch5-p2" },
      { id: "ch5-exit", kind: "exit", x: 3395, y: 352, w: 64, h: 88, requiresPuzzle: "ch5-p2", label: "بامِ دلِ خورشید" },
    ],
    mainPuzzleId: "ch5-p2",
  }),

  // ================= CHAPTER 6: Heart of the Sun =================
  () => ({
    name: "دلِ خورشید",
    goal: "نیمهٔ تاریکِ خورشید را روشن کن و کلیدِ کوک را بچرخان",
    width: 3150,
    height: 860,
    spawn: { x: 85, y: 620 },
    theme: {
      skyTop: "#140b18",
      skyBottom: "#362018",
      accent: "#ffd27a",
      glow: "rgba(255, 210, 122, 0.3)",
      particle: "sparks",
      architecture: "sun",
    },
    platforms: [
      { x: 0, y: 680, w: 510, h: 180, kind: "brass" },
      { x: 290, y: 575, w: 170, h: 22, kind: "stone", oneway: true },
      { x: 610, y: 605, w: 370, h: 255, kind: "brass" },
      { x: 700, y: 465, w: 200, h: 22, kind: "stone", oneway: true },
      { x: 1090, y: 530, w: 410, h: 330, kind: "stone" },
      { x: 1210, y: 390, w: 220, h: 22, kind: "brass", oneway: true },
      { x: 1610, y: 460, w: 400, h: 400, kind: "brass" },
      { x: 1730, y: 325, w: 200, h: 22, kind: "stone", oneway: true },
      { x: 2120, y: 390, w: 1030, h: 470, kind: "brass" },
      { x: 2290, y: 265, w: 280, h: 22, kind: "stone", oneway: true },
      { x: 2560, y: 175, w: 180, h: 22, kind: "brass", oneway: true },
    ],
    movingPlatforms: [
      { x: 520, y: 635, w: 85, h: 18, dx: 0, dy: -45, speed: 1.5 },
      { x: 1510, y: 515, w: 90, h: 18, dx: 0, dy: -65, speed: 1.75 },
    ],
    ladders: [
      { x: 2330, y: 265, h: 125 },
    ],
    springs: [
      { x: 1015, y: 593, w: 48 },
      { x: 2035, y: 448, w: 48 },
    ],
    hazards: [
      { kind: "pendulum", cx: 790, cy: 310, length: 210, maxAngle: 0.72, speed: 2.25, phase: 0 },
      { kind: "drone", x0: 1125, x1: 1465, y: 420, speed: 125, fireInterval: 2.0 },
      { kind: "steamVent", x: 1790, y: 460, dir: "up", length: 130, period: 2.7, offset: 0.6 },
      { kind: "pendulum", cx: 1940, cy: 175, length: 190, maxAngle: 0.74, speed: 2.35, phase: 1.2 },
    ],
    objects: [
      { id: "ch6-barrel-1", kind: "barrel", x: 185, y: 624, w: 42, h: 56 },
      { id: "ch6-oil-1", kind: "oil", x: 365, y: 532, w: 24, h: 30 },
      { id: "ch6-save-1", kind: "save", x: 645, y: 545, w: 44, h: 60 },
      { id: "ch6-oil-2", kind: "oil", x: 1295, y: 345, w: 24, h: 30 },
      { id: "ch6-barrel-2", kind: "barrel", x: 1650, y: 404, w: 42, h: 56 },
      { id: "ch6-oil-3", kind: "oil", x: 2640, y: 132, w: 24, h: 30 },
      { id: "ch6-save-2", kind: "save", x: 2170, y: 330, w: 44, h: 60 },
      { id: "ch6-p1", kind: "puzzle", x: 2440, y: 200, w: 60, h: 65, puzzle: "mirror", unlockId: "ch6-key", label: "آینهٔ خورشید" },
      { id: "ch6-cit-1", kind: "citizen", x: 2560, y: 334, w: 44, h: 56, requiresPuzzle: "ch6-p1" },
      { id: "ch6-cit-2", kind: "citizen", x: 2660, y: 334, w: 44, h: 56, requiresPuzzle: "ch6-p1" },
      { id: "ch6-key", kind: "sunKey", x: 2880, y: 305, w: 68, h: 85, requiresPuzzle: "ch6-p1", label: "کلیدِ کوکِ خورشید" },
    ],
    mainPuzzleId: "ch6-p1",
  }),
];
