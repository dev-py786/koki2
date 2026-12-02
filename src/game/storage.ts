export interface SaveData {
  run: {
    chapter: number;
    score: number;
    oil: number;
    lives: number;
    memories: number[];
    highestChapter?: number;
  };
  checkpoint: {
    x: number;
    y: number;
  };
}

const BEST_SCORE_KEY = "last-wind-best-score-v1";
const SAVE_KEY = "last-wind-save-v1";
const MUTE_KEY = "last-wind-muted-v1";

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function fa(val: number | string): string {
  return String(val).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

export function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): number {
  const clean = Math.max(0, Math.round(score));
  const best = Math.max(loadBestScore(), clean);
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(best));
  } catch {
    // ignore storage quota errors
  }
  return best;
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.run || !parsed?.checkpoint) return null;
    return parsed as SaveData;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function loadMutedPref(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMutedPref(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // ignore
  }
}

export type GraphicsQuality = "low" | "medium" | "high";
export type ControlKey = "left" | "right" | "up" | "interact";

export interface ControlOffset {
  dx: number;
  dy: number;
}

export interface GameSettings {
  musicEnabled: boolean;
  graphics: GraphicsQuality;
  buttonScale: number;
  buttonOffsets: Record<ControlKey, ControlOffset>;
}

const SETTINGS_KEY = "last-wind-settings-v1";

export const DEFAULT_SETTINGS: GameSettings = {
  musicEnabled: true,
  graphics: "high",
  buttonScale: 1,
  buttonOffsets: {
    left: { dx: 0, dy: 0 },
    right: { dx: 0, dy: 0 },
    up: { dx: 0, dy: 0 },
    interact: { dx: 0, dy: 0 },
  },
};

export function clampButtonScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.max(0.75, Math.min(1.45, Math.round(scale * 20) / 20));
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SETTINGS,
        buttonOffsets: {
          left: { ...DEFAULT_SETTINGS.buttonOffsets.left },
          right: { ...DEFAULT_SETTINGS.buttonOffsets.right },
          up: { ...DEFAULT_SETTINGS.buttonOffsets.up },
          interact: { ...DEFAULT_SETTINGS.buttonOffsets.interact },
        },
      };
    }
    const p = JSON.parse(raw) as Partial<GameSettings>;
    const gfx: GraphicsQuality =
      p.graphics === "low" || p.graphics === "medium" || p.graphics === "high"
        ? p.graphics
        : "high";
    const off = p.buttonOffsets ?? ({} as Partial<Record<ControlKey, ControlOffset>>);
    const cleanOff = (k: ControlKey): ControlOffset => ({
      dx: typeof off[k]?.dx === "number" && Number.isFinite(off[k]!.dx) ? Math.max(-400, Math.min(400, off[k]!.dx)) : 0,
      dy: typeof off[k]?.dy === "number" && Number.isFinite(off[k]!.dy) ? Math.max(-400, Math.min(400, off[k]!.dy)) : 0,
    });
    return {
      musicEnabled: p.musicEnabled !== false,
      graphics: gfx,
      buttonScale: clampButtonScale(typeof p.buttonScale === "number" ? p.buttonScale : 1),
      buttonOffsets: {
        left: cleanOff("left"),
        right: cleanOff("right"),
        up: cleanOff("up"),
        interact: cleanOff("interact"),
      },
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      buttonOffsets: {
        left: { ...DEFAULT_SETTINGS.buttonOffsets.left },
        right: { ...DEFAULT_SETTINGS.buttonOffsets.right },
        up: { ...DEFAULT_SETTINGS.buttonOffsets.up },
        interact: { ...DEFAULT_SETTINGS.buttonOffsets.interact },
      },
    };
  }
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

