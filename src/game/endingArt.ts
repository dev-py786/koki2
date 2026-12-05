// Ending cinematic registry + timeline (single source of truth for engine & UI)
// The five story paintings live in public/assets/ending/ as frame1.webp ... frame5.webp
// (a frameN.png fallback is attempted automatically if the webp is missing).

export interface EndingFrame {
  src: string;
  caption: string;
}

export const ENDING_ART: EndingFrame[] = [
  {
    src: "/assets/ending/frame1.webp",
    caption:
      "شهری که یخ بسته بود، خوابِ ربات‌ها را هم با خودش گرفت؛ سال‌ها بود هیچ‌کس صدای طلوع را نشنیده بود.",
  },
  {
    src: "/assets/ending/frame2.webp",
    caption:
      "و آنگاه از پشتِ کوه‌ها، اولین نوکِ خورشید سر کشید؛ کلیدِ کوکِ خورشید سرِ جایش نشسته بود.",
  },
  {
    src: "/assets/ending/frame3.webp",
    caption:
      "نور، یخِ برج‌ها را آب کرد و قطره‌ها مثل اولین نت‌های یک آهنگِ تازه روی سنگ‌ها چکیدند.",
  },
  {
    src: "/assets/ending/frame4.webp",
    caption:
      "خورشید بالا آمد؛ چرخ‌دنده‌های شهر دوباره چرخیدند و صفحه‌های خورشیدی یکی‌یکی برق زدند.",
  },
  {
    src: "/assets/ending/frame5.webp",
    caption:
      "و رباتِ کوچکِ کوکی با یخِ آب‌شده روی سینه‌اش، اولین لبخندِ صبح را بر چهره داشت؛ آخرین کوک به خانه رسیده بود.",
  },
];

// ---- Cinematic timeline (seconds from ending start) ----
// Act 1 (in-world key seating, 0..6s) -> fade to black -> 5 baked images with
// crossfades + story captions. Entire flow is non-interruptible.
export const ENDING_FADE_START = 6.0;
export const ENDING_FADE_DUR = 0.85;
export const ENDING_CINE_START = 7.0;
export const ENDING_FRAME_FADE = 0.9;
export const ENDING_FRAME_HOLD = 3.4;
export const ENDING_FRAME_GAP = 0.45;
export const ENDING_FRAME_DUR = ENDING_FRAME_FADE + ENDING_FRAME_HOLD + ENDING_FRAME_FADE;
export const ENDING_TOTAL =
  ENDING_CINE_START + ENDING_ART.length * (ENDING_FRAME_DUR + ENDING_FRAME_GAP) - ENDING_FRAME_GAP + 0.55;

export function endingFrameStart(index: number): number {
  return ENDING_CINE_START + index * (ENDING_FRAME_DUR + ENDING_FRAME_GAP);
}

/** Alpha (0..1) of the cinematic image for frame `index` at time `t` (smoothstep eased). */
export function endingFrameAlpha(index: number, t: number): number {
  const start = endingFrameStart(index);
  const u = t - start;
  if (u <= 0 || u >= ENDING_FRAME_DUR) return 0;
  const fi = ENDING_FRAME_FADE;
  if (u < fi) {
    const k = u / fi;
    return k * k * (3 - 2 * k);
  }
  if (u < fi + ENDING_FRAME_HOLD) return 1;
  const k = Math.max(0, Math.min(1, 1 - (u - fi - ENDING_FRAME_HOLD) / fi));
  return k * k * (3 - 2 * k);
}

/** Index of the frame currently visible (or about to fade in) at time t, else -1. */
export function endingFrameIndexAt(t: number): number {
  for (let i = ENDING_ART.length - 1; i >= 0; i--) {
    if (t >= endingFrameStart(i)) return i;
  }
  return -1;
}

/** Gentle Ken-Burns progress (0..1) for a frame at time t. */
export function endingFrameZoomProgress(index: number, t: number): number {
  const u = Math.max(0, Math.min(1, (t - endingFrameStart(index)) / ENDING_FRAME_DUR));
  return u * u * (3 - 2 * u);
}
