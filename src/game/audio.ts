import { loadMutedPref, loadSettings, saveMutedPref } from "./storage";

let ctx: AudioContext | null = null;
let muted = typeof window !== "undefined" ? loadMutedPref() : false;
let musicEnabled = typeof window !== "undefined" ? loadSettings().musicEnabled : true;
let musicTimer: number | null = null;
let musicStep = 0;
let lastStepAt = 0;

function ensureCtx(): AudioContext | null {
  if (muted || typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

const AMBIENT_PATTERN = [
  220.0, 261.63, 329.63, 440.0,
  392.0, 329.63, 261.63, 246.94,
  174.61, 220.0, 293.66, 349.23,
  329.63, 293.66, 220.0, 196.0,
];

function startMusicScheduler(): void {
  if (typeof window === "undefined" || musicTimer !== null) return;
  musicTimer = window.setInterval(() => {
    if (muted || !musicEnabled || !ctx || ctx.state !== "running") return;
    const freq = AMBIENT_PATTERN[musicStep % AMBIENT_PATTERN.length];
    const barRoot = musicStep % 4 === 0;
    musicStep += 1;
    warmTone(freq, 1.35, "sine", 0.022, undefined, 0, 1100);
    if (barRoot) {
      warmTone(freq * 0.5, 2.2, "triangle", 0.018, undefined, 0.05, 520);
    }
  }, 680);
}

export function unlockAudio(): void {
  ensureCtx();
  if (musicEnabled && !muted) startMusicScheduler();
}

export function isMuted(): boolean {
  return muted;
}

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

export function setMusicEnabled(v: boolean): void {
  musicEnabled = v;
  if (v && !muted) {
    ensureCtx();
    startMusicScheduler();
  }
}

export function setMuted(v: boolean): void {
  muted = v;
  saveMutedPref(v);
  if (ctx) {
    if (v && ctx.state === "running") {
      ctx.suspend().catch(() => {});
    } else if (!v && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  }
  if (!v && musicEnabled) startMusicScheduler();
}

/** Warm lowpass-filtered tone (avoids harsh chiptune/8-bit edges) */
function warmTone(
  freq: number,
  dur: number,
  type: OscillatorType = "sine",
  vol = 0.08,
  slideTo?: number,
  delay = 0,
  cutoff = 1800,
): void {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, slideTo), now + dur);
  }
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff, now);
  filter.Q.value = 0.8;

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

/** Resonant metallic chime (brass/clockwork bell overtone) */
function brassBell(freq: number, dur: number, vol = 0.065, delay = 0): void {
  warmTone(freq, dur, "sine", vol, undefined, delay, 2400);
  warmTone(freq * 2.0, dur * 0.65, "triangle", vol * 0.28, undefined, delay, 2000);
  warmTone(freq * 2.98, dur * 0.32, "sine", vol * 0.14, undefined, delay, 2200);
}

let cachedNoiseBuf: AudioBuffer | null = null;

function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === c.sampleRate) {
    return cachedNoiseBuf;
  }
  const len = Math.floor(c.sampleRate * 0.45);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuf = buf;
  return buf;
}

/** Mechanical filtered noise puff/thud */
function softNoise(dur: number, vol = 0.05, filterFreq = 800, q = 1.1, delay = 0): void {
  const c = ensureCtx();
  if (!c) return;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = q;
  const gain = c.createGain();
  const now = c.currentTime + delay;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(now);
  src.stop(now + dur + 0.02);
}

function jitter(base: number, pct = 0.06): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

const ECHO_NOTES = [293.66, 369.99, 440.0, 587.33]; // D4 F#4 A4 D5 warm harp notes

export const sfx = {
  jump(): void {
    // Tactile coil spring release + soft air whoosh
    warmTone(jitter(195), 0.14, "sine", 0.08, 360, 0, 1200);
    softNoise(0.09, 0.03, 950, 0.9, 0.01);
  },
  spring(): void {
    warmTone(175, 0.24, "sine", 0.095, 560, 0, 1600);
    warmTone(350, 0.18, "triangle", 0.04, 720, 0.02, 1400);
    softNoise(0.14, 0.035, 1300, 0.8);
  },
  land(): void {
    warmTone(jitter(105), 0.09, "sine", 0.075, 52, 0, 520);
    softNoise(0.055, 0.035, 420, 1.0);
  },
  stomp(): void {
    // Crunchy mechanical spring bounce on drone top
    warmTone(jitter(165), 0.14, "triangle", 0.1, 70, 0, 750);
    softNoise(0.1, 0.06, 950, 1.4, 0);
    brassBell(520, 0.16, 0.055, 0.02);
  },
  step(): void {
    const now = performance.now();
    if (now - lastStepAt < 185) return;
    lastStepAt = now;
    softNoise(0.035, 0.022, jitter(540), 1.6);
    warmTone(jitter(140), 0.04, "sine", 0.025, 85, 0, 600);
  },
  oil(): void {
    warmTone(jitter(493.88), 0.12, "sine", 0.075, 740, 0, 1800);
    brassBell(739.99, 0.18, 0.045, 0.045);
  },
  save(): void {
    [329.63, 440, 554.37, 659.25].forEach((f, i) => {
      brassBell(f, 0.34, 0.05, i * 0.065);
    });
  },
  gear(): void {
    // Authentic mechanical ratchet click + deep brass latch
    softNoise(0.045, 0.05, jitter(1450), 2.8);
    warmTone(jitter(155), 0.08, "triangle", 0.055, 110, 0, 720);
    warmTone(jitter(420), 0.045, "sine", 0.035, 310, 0.012, 1200);
  },
  tick(): void {
    // Short wooden/brass escapement tick
    softNoise(0.028, 0.04, jitter(1950), 3.0);
    warmTone(jitter(540), 0.04, "sine", 0.045, 420, 0, 1500);
  },
  steam(): void {
    softNoise(0.24, 0.065, 1550, 0.8);
    warmTone(135, 0.14, "sine", 0.03, 75, 0, 600);
  },
  clank(): void {
    // Tactile brass weight settling into scale pan
    warmTone(jitter(240), 0.1, "triangle", 0.06, 155, 0, 950);
    softNoise(0.055, 0.04, 1100, 2.2, 0.01);
  },
  click(): void {
    // Crisp mechanical brass detent (pipe rotation / vial select)
    softNoise(0.026, 0.038, jitter(1650), 2.5);
    warmTone(jitter(460), 0.045, "sine", 0.04, 340, 0, 1400);
  },
  note(idx: number): void {
    const f = ECHO_NOTES[idx % ECHO_NOTES.length];
    brassBell(f, 0.38, 0.075);
  },
  beat(): void {
    warmTone(130, 0.12, "sine", 0.11, 82, 0, 600);
    brassBell(523.25, 0.2, 0.055, 0.015);
  },
  solve(): void {
    // Short refined clockwork lock-open chime (not retro arcade fanfare)
    softNoise(0.05, 0.045, 1300, 1.8, 0);
    brassBell(440, 0.22, 0.065, 0.02);
    brassBell(659.25, 0.34, 0.07, 0.11);
  },
  memory(): void {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      brassBell(f, 0.58, 0.06, i * 0.095);
    });
  },
  hurt(): void {
    warmTone(145, 0.22, "triangle", 0.09, 55, 0, 520);
    softNoise(0.16, 0.065, 420, 0.9);
  },
  fail(): void {
    warmTone(220, 0.18, "triangle", 0.065, 155, 0, 650);
    warmTone(155, 0.28, "sine", 0.065, 92, 0.13, 500);
  },
  telegraph(): void {
    warmTone(380, 0.16, "sine", 0.03, 540, 0, 1100);
  },
  chapterClear(): void {
    [329.63, 440, 554.37, 659.25, 880].forEach((f, i) => {
      brassBell(f, 0.45, 0.068, i * 0.09);
    });
  },
  sunrise(): void {
    // Act 1: Key strain -> sudden tragic wind-up snap -> sorrowful fall
    softNoise(0.08, 0.055, 1100, 1.8, 0.3);
    softNoise(0.08, 0.06, 980, 1.8, 1.3);
    // Sudden spring unwind / heart stop at t=2.7s
    warmTone(320, 0.45, "triangle", 0.085, 65, 2.7, 900);
    softNoise(0.22, 0.07, 1300, 1.3, 2.7);
    warmTone(140, 0.55, "sine", 0.065, 58, 3.85, 420);

    // Act 2: Bittersweet tragic dawn progression -> City of Robots wakes up (~18s)
    const progression: Array<{ t: number; notes: number[]; dur: number; vol: number }> = [
      // Straining key at the Giant Screw
      { t: 0.0, notes: [220, 261.63, 329.63], dur: 2.3, vol: 0.048 },
      // Sudden empty wind & sorrowful collapse (Dm -> Am falling cadence)
      { t: 2.75, notes: [293.66, 349.23, 440], dur: 2.4, vol: 0.05 },
      { t: 4.35, notes: [220, 261.63, 329.63], dur: 2.2, vol: 0.042 },
      // Camera pans to City of Robots as sunrise sweeps across frost
      { t: 6.4, notes: [174.61, 261.63, 440, 523.25], dur: 2.8, vol: 0.058 },
      { t: 9.0, notes: [261.63, 392.0, 523.25, 659.25], dur: 3.0, vol: 0.062 },
      { t: 11.8, notes: [246.94, 392.0, 587.33, 783.99], dur: 3.0, vol: 0.058 },
      { t: 14.7, notes: [174.61, 329.63, 440, 659.25], dur: 3.2, vol: 0.052 },
      { t: 17.5, notes: [110, 220, 329.63, 493.88], dur: 3.6, vol: 0.042 },
    ];
    progression.forEach((ch) => {
      ch.notes.forEach((freq, idx) => {
        brassBell(freq, ch.dur, ch.vol, ch.t + idx * 0.11);
      });
    });
  },
};
