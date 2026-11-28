import { loadMutedPref, saveMutedPref } from "./storage";

let ctx: AudioContext | null = null;
let muted = typeof window !== "undefined" ? loadMutedPref() : false;
let lastStepAt = 0;

function ensureCtx(): AudioContext | null {
  if (muted || typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function unlockAudio(): void {
  ensureCtx();
}

export function isMuted(): boolean {
  return muted;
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
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = "sine",
  vol = 0.08,
  slideTo?: number,
  delay = 0,
): void {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur: number, vol = 0.05, filterFreq = 900, delay = 0): void {
  const c = ensureCtx();
  if (!c) return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  const gain = c.createGain();
  const now = c.currentTime + delay;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(now);
}

function jitter(base: number, pct = 0.08): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

const ECHO_NOTES = [329.63, 392.0, 493.88, 659.25];

export const sfx = {
  jump(): void {
    tone(jitter(260), 0.14, "triangle", 0.09, 520);
    tone(jitter(540), 0.08, "sine", 0.04, 720, 0.02);
  },
  spring(): void {
    tone(220, 0.22, "triangle", 0.1, 760);
    noise(0.16, 0.04, 1500);
  },
  land(): void {
    tone(jitter(120), 0.09, "sine", 0.07, 65);
    noise(0.06, 0.03, 500);
  },
  step(): void {
    const now = performance.now();
    if (now - lastStepAt < 185) return;
    lastStepAt = now;
    tone(jitter(180), 0.045, "triangle", 0.025, 110);
  },
  oil(): void {
    tone(jitter(587), 0.11, "sine", 0.08, 880);
    tone(jitter(880), 0.14, "triangle", 0.05, 1174, 0.05);
  },
  save(): void {
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      tone(f, 0.28, "triangle", 0.06, undefined, i * 0.06);
    });
  },
  gear(): void {
    tone(jitter(240), 0.09, "sawtooth", 0.045, 180);
    tone(jitter(480), 0.06, "square", 0.025, 420, 0.02);
  },
  tick(): void {
    tone(jitter(720), 0.05, "sine", 0.05, 580);
  },
  steam(): void {
    noise(0.26, 0.065, 1600);
    tone(150, 0.15, "sine", 0.03, 90);
  },
  clank(): void {
    tone(jitter(310), 0.12, "square", 0.045, 190);
    tone(jitter(620), 0.08, "triangle", 0.03, 400, 0.015);
  },
  click(): void {
    tone(jitter(640), 0.045, "triangle", 0.05, 480);
  },
  note(idx: number): void {
    const f = ECHO_NOTES[idx % ECHO_NOTES.length];
    tone(f, 0.32, "sine", 0.09);
    tone(f * 2, 0.24, "triangle", 0.03);
  },
  beat(): void {
    tone(140, 0.12, "sine", 0.12, 95);
    tone(280, 0.16, "triangle", 0.06, 420, 0.03);
  },
  solve(): void {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      tone(f, 0.36, "triangle", 0.075, undefined, i * 0.075);
    });
  },
  memory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, 0.55, "sine", 0.07, undefined, i * 0.09);
    });
  },
  hurt(): void {
    tone(190, 0.24, "sawtooth", 0.1, 65);
    noise(0.18, 0.07, 450);
  },
  fail(): void {
    tone(260, 0.22, "sawtooth", 0.07, 170);
    tone(180, 0.34, "sawtooth", 0.07, 95, 0.16);
  },
  telegraph(): void {
    tone(420, 0.18, "sine", 0.035, 660);
  },
  chapterClear(): void {
    [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
      tone(f, 0.45, "triangle", 0.08, undefined, i * 0.085);
    });
  },
  sunrise(): void {
    [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => {
      tone(f, 1.4, "sine", 0.065, undefined, i * 0.16);
    });
  },
};
