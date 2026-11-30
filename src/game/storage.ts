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
