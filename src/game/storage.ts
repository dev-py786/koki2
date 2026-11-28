export interface HighScore {
  name: string;
  score: number;
  chapter: number;
  won: boolean;
  date: number;
}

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

const SCORES_KEY = "last-wind-scores-v1";
const SAVE_KEY = "last-wind-save-v1";
const MUTE_KEY = "last-wind-muted-v1";

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function fa(val: number | string): string {
  return String(val).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

export function loadScores(): HighScore[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function qualifies(score: number): boolean {
  if (score <= 0) return false;
  const list = loadScores();
  if (list.length < 10) return true;
  return score > list[list.length - 1].score;
}

export function addScore(entry: HighScore): HighScore[] {
  const list = [...loadScores(), entry]
    .sort((a, b) => b.score - a.score || b.date - a.date)
    .slice(0, 10);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
  return list;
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
