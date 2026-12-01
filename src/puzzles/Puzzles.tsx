import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PuzzleId } from "../game/levels";
import { sfx } from "../game/audio";
import { applyGearsMove, applyLightsMove } from "../game/rules";
import { fa } from "../game/storage";

type P = { done: () => void };
const rand = (n: number) => Math.floor(Math.random() * n);

/* ---------------- Gears ---------------- */
function Gears({ n, done }: P & { n: number }) {
  const [mod] = useState(() => [4, 5, 6][rand(3)]);
  const [s, setS] = useState(() => {
    let st = Array(n).fill(0);
    do {
      for (let k = 0; k < 5 + rand(3); k++) st = applyGearsMove(st, rand(n), -1 - rand(2), mod);
    } while (st.every((v) => v === 0));
    return st;
  });
  const [turns, setTurns] = useState<number[]>(() => [...s]);
  const [win, setWin] = useState(false);

  const click = (i: number) => {
    if (win) return;
    const ns = applyGearsMove(s, i, 1, mod);
    setS(ns);
    setTurns((t) => t.map((v, j) => (Math.abs(j - i) <= 1 ? v + 1 : v)));
    sfx.gear();
    if (ns.every((v) => v === 0)) {
      setWin(true);
      setTimeout(done, 420);
    }
  };

  return (
    <div dir="ltr" className="flex flex-col items-center gap-2">
      <div className="flex items-center justify-center gap-2 sm:gap-3 pt-2">
        {s.map((v, i) => {
          const stepDeg = 360 / mod;
          const ang = (i % 2 ? -1 : 1) * turns[i] * stepDeg;
          const ok = v === 0;
          const size =
            n === 3
              ? "w-[min(84px,24dvh)] h-[min(84px,24dvh)] md:w-32 md:h-32"
              : "w-[min(70px,21dvh)] h-[min(70px,21dvh)] md:w-28 md:h-28";
          return (
            <button
              key={i}
              type="button"
              onClick={() => click(i)}
              aria-label={`چرخ ${i + 1}`}
              className="relative flex flex-col items-center cursor-pointer group focus-visible:outline-amber-300"
            >
              <svg viewBox="0 0 20 14" className="w-3.5 h-2.5 -mb-0.5 drop-shadow" aria-hidden="true">
                <polygon points="2,1 18,1 10,13" fill={ok ? "#7fffa0" : "#ffb347"} />
              </svg>
              <div
                className={`relative ${size} transition-transform duration-250 ease-out group-active:scale-95`}
                style={{
                  transform: `rotate(${ang}deg)`,
                  filter: ok
                    ? "drop-shadow(0 0 12px rgba(127,255,160,0.65))"
                    : "drop-shadow(0 4px 10px rgba(0,0,0,0.7))",
                }}
              >
                <img
                  src={ok ? "/sprites/puzzle_gear_on.png" : "/sprites/puzzle_gear_off.png"}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-contain pointer-events-none"
                />
                {!ok && (
                  <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                    <polygon points="50,11 43,45 50,41 57,45" fill="#ffd27a" stroke="#2a1608" strokeWidth="2.2" />
                    <circle cx="50" cy="50" r="8.5" fill="#d9a441" stroke="#2a1608" strokeWidth="2" />
                  </svg>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-200/85">
        {s.map((v, i) => (
          <span key={i} className={`px-2 py-0.5 rounded tabular-nums ${v === 0 ? "bg-emerald-500/20 text-emerald-200" : "bg-black/40"}`}>
            {fa(v)}
          </span>
        ))}
        <span dir="rtl" className="text-[11px] text-amber-300/65">
          (دور {fa(mod)} تایی)
        </span>
      </div>
    </div>
  );
}

/* ---------------- Lights (ice pattern / valves) ---------------- */
function Lights({ target, done }: P & { target: boolean }) {
  const [g, setG] = useState(() => {
    let a = Array(9).fill(target);
    const steps = 4 + rand(3);
    do {
      for (let k = 0; k < steps; k++) a = applyLightsMove(a, rand(9), 3);
    } while (a.every((v) => v === target));
    return a;
  });
  const [win, setWin] = useState(false);
  const [moves, setMoves] = useState(0);

  const click = (i: number) => {
    if (win) return;
    const n = applyLightsMove(g, i, 3);
    setG(n);
    setMoves((m) => m + 1);
    target ? sfx.tick() : sfx.steam();
    if (n.every((v) => v === target)) {
      setWin(true);
      setTimeout(done, 420);
    }
  };

  return (
    <div dir="ltr" className="flex flex-col items-center gap-2">
      <div className="grid grid-cols-3 gap-2 w-[min(210px,48dvh)] max-w-full">
        {g.map((on, i) => (
          <button
            key={i}
            type="button"
            onClick={() => click(i)}
            aria-label={`خانه ${i + 1}`}
            className="aspect-square rounded-xl p-1 transition-all duration-150 active:scale-90 relative overflow-hidden cursor-pointer bg-[#0e121e]/85 border border-amber-200/20"
            style={{
              boxShadow: target
                ? on
                  ? "0 0 14px rgba(135, 220, 255, 0.72), inset 0 0 12px rgba(180, 240, 255, 0.45)"
                  : "inset 0 2px 8px rgba(0, 0, 0, 0.7)"
                : on
                  ? "0 0 14px rgba(255, 165, 68, 0.7), inset 0 0 12px rgba(255, 190, 96, 0.35)"
                  : "inset 0 2px 8px rgba(0, 0, 0, 0.7)",
            }}
          >
            <img
              src={target ? "/sprites/puzzle_ice_tile.png" : "/sprites/puzzle_valve_wheel.png"}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-contain transition-all duration-200 pointer-events-none"
              style={
                target
                  ? {
                      filter: on ? "brightness(1.22) saturate(1.15)" : "brightness(0.36) saturate(0.55)",
                    }
                  : {
                      transform: `rotate(${on ? 45 : 0}deg)`,
                      filter: on ? "brightness(1.2) saturate(1.2)" : "brightness(0.45) grayscale(0.5)",
                    }
              }
            />
          </button>
        ))}
      </div>
      <div className="text-xs text-amber-200/70 tabular-nums">حرکت‌ها: {fa(moves)}</div>
    </div>
  );
}

/* ---------------- Pipes ---------------- */
const rotM = (m: number, k: number) => {
  let r = m;
  for (let i = 0; i < ((k % 4) + 4) % 4; i++) r = ((r << 1) | (r >> 3)) & 15;
  return r;
};
const DIRS = [
  { b: 1, dr: -1, dc: 0, o: 4 },
  { b: 2, dr: 0, dc: 1, o: 8 },
  { b: 4, dr: 1, dc: 0, o: 1 },
  { b: 8, dr: 0, dc: -1, o: 2 },
];

function PipeSprite({ baseMask, lit }: { baseMask: number; lit: boolean }) {
  const [teeMissing, setTeeMissing] = useState(false);
  const [crossMissing, setCrossMissing] = useState(false);
  const glow = lit ? "brightness(1.25) drop-shadow(0 0 6px rgba(159,216,255,0.85))" : "brightness(0.82)";

  if (baseMask === 15 && !crossMissing) {
    return (
      <img
        src="/sprites/puzzle_pipe_cross.png"
        alt=""
        aria-hidden="true"
        onError={() => setCrossMissing(true)}
        className="w-full h-full object-fill pointer-events-none"
        style={{ filter: glow }}
      />
    );
  }
  if (baseMask === 5 || baseMask === 10) {
    return (
      <img
        src="/sprites/puzzle_pipe_straight.png"
        alt=""
        aria-hidden="true"
        className="w-full h-full object-fill pointer-events-none"
        style={{ transform: baseMask === 5 ? "rotate(90deg)" : undefined, filter: glow }}
      />
    );
  }
  if (baseMask === 7 || baseMask === 15) {
    if (baseMask === 7 && !teeMissing) {
      return (
        <img
          src="/sprites/puzzle_pipe_tee.png"
          alt=""
          aria-hidden="true"
          onError={() => setTeeMissing(true)}
          className="w-full h-full object-fill pointer-events-none"
          style={{ filter: glow }}
        />
      );
    }
    return (
      <div className="relative w-full h-full pointer-events-none" style={{ filter: glow }}>
        <img
          src="/sprites/puzzle_pipe_straight.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-fill"
          style={{ transform: "rotate(90deg)" }}
        />
        <img
          src="/sprites/puzzle_pipe_straight.png"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-fill"
          style={baseMask === 7 ? { clipPath: "inset(0 0 0 42%)" } : undefined}
        />
      </div>
    );
  }
  // Elbows: sprite opens LEFT (8) + BOTTOM (4) = mask 12
  let deg = 0;
  if (baseMask === 9) deg = 90;
  else if (baseMask === 3) deg = 180;
  else if (baseMask === 6) deg = 270;
  return (
    <img
      src="/sprites/puzzle_pipe_elbow.png"
      alt=""
      aria-hidden="true"
      className="w-full h-full object-fill pointer-events-none"
      style={{ transform: `rotate(${deg}deg)`, filter: glow }}
    />
  );
}

function Pipes({ done }: P) {
  const R = 4;
  const C = 5;
  const [init] = useState(() => {
    const rs = rand(R);
    const re = rand(R);
    let path: [number, number][] = [];
    const seen = new Set<string>();
    const dfs = (r: number, c: number): boolean => {
      seen.add(r + "," + c);
      path.push([r, c]);
      if (r === re && c === C - 1 && path.length >= 7) return true;
      const ds = [...DIRS].sort(() => Math.random() - 0.5);
      for (const d of ds) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= R || nc < 0 || nc >= C || seen.has(nr + "," + nc)) continue;
        if (dfs(nr, nc)) return true;
      }
      path.pop();
      seen.delete(r + "," + c);
      return false;
    };
    if (!dfs(rs, 0)) path = Array.from({ length: C }, (_, i) => [rs, i] as [number, number]);
    const base = Array(R * C)
      .fill(0)
      .map(() => [5, 3, 7, 15, 3, 5][rand(6)]);
    path.forEach(([r, c], i) => {
      let m = 0;
      const pr = i === 0 ? [r, c - 1] : path[i - 1];
      const nx = i === path.length - 1 ? [r, c + 1] : path[i + 1];
      for (const q of [pr, nx]) {
        const d = DIRS.find((dd) => dd.dr === q[0] - r && dd.dc === q[1] - c)!;
        m |= d.b;
      }
      base[r * C + c] = m;
    });
    const rot = base.map(() => rand(4));
    if (rot.every((v, i) => rotM(base[i], v) === base[i])) rot[path[0][0] * C] = (rot[path[0][0] * C] + 1) % 4;
    return { base, rot, rs, re };
  });

  const [rot, setRot] = useState<number[]>(init.rot);
  const [win, setWin] = useState(false);
  const masks = init.base.map((b, i) => rotM(b, rot[i]));

  const lit = new Set<number>();
  let reached = false;
  if (masks[init.rs * C] & 8) {
    const q = [init.rs * C];
    lit.add(init.rs * C);
    while (q.length) {
      const i = q.shift()!;
      const r = Math.floor(i / C);
      const c = i % C;
      if (r === init.re && c === C - 1 && masks[i] & 2) reached = true;
      for (const d of DIRS) {
        if (!(masks[i] & d.b)) continue;
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
        const j = nr * C + nc;
        if (masks[j] & d.o && !lit.has(j)) {
          lit.add(j);
          q.push(j);
        }
      }
    }
  }

  useEffect(() => {
    if (reached && !win) {
      setWin(true);
      sfx.steam();
      setTimeout(done, 600);
    }
  }, [reached, win, done]);

  return (
    <div dir="ltr" className="flex items-stretch justify-center gap-1.5">
      <div className="grid grid-rows-4 gap-1 w-7 sm:w-8 shrink-0">
        {Array.from({ length: R }, (_, r) => (
          <div key={r} className="flex items-center justify-end">
            {r === init.rs && (
              <div className="w-7 h-8 rounded-lg bg-gradient-to-r from-[#5a2210] to-[#9a441a] border border-amber-400/60 flex items-center justify-center shadow-[0_0_10px_rgba(255,140,50,0.65)]">
                <span className="w-3 h-3 rounded-full bg-amber-300 shadow-[0_0_8px_#ffae42]" />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-1 w-[min(290px,54dvh)] shrink-0">
        {masks.map((_, i) => {
          const on = lit.has(i);
          const b = init.base[i];
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (!win) {
                  setRot((x) => x.map((v, j) => (j === i ? v + 1 : v)));
                  sfx.click();
                }
              }}
              aria-label={`لوله ${i + 1}`}
              className={`relative aspect-square rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                on ? "bg-[#1a3448] border-sky-300/65" : "bg-[#18120e] border-amber-900/50"
              }`}
            >
              <div
                className="w-full h-full transition-transform duration-180 ease-out"
                style={{ transform: `rotate(${rot[i] * 90}deg)` }}
              >
                <PipeSprite baseMask={b} lit={on} />
              </div>
              {on && (
                <span className="absolute inset-0 m-auto w-2 h-2 rounded-full bg-sky-100/90 shadow-[0_0_8px_#9fd8ff] pointer-events-none" />
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-rows-4 gap-1 w-7 sm:w-8 shrink-0">
        {Array.from({ length: R }, (_, r) => (
          <div key={r} className="flex items-center justify-start">
            {r === init.re && (
              <div
                className={`w-7 h-8 rounded-lg border flex items-center justify-center transition-all ${
                  reached
                    ? "bg-sky-200/35 border-sky-200 shadow-[0_0_16px_rgba(159,216,255,0.85)]"
                    : "bg-[#1d2938] border-sky-800/60"
                }`}
              >
                <span className={`w-3 h-3 rounded-full ${reached ? "bg-sky-100 shadow-[0_0_8px_#fff]" : "bg-sky-900"}`} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Scale ---------------- */
const WEIGHT_SPRITE = (w: number) =>
  w <= 1 ? "/sprites/puzzle_weight_0.png" : w <= 3 ? "/sprites/puzzle_weight_1.png" : "/sprites/puzzle_weight_2.png";

function makeScaleSetup() {
  const target = 6 + rand(8); // 6..13
  const a = Math.max(1, Math.min(5, 1 + rand(Math.min(5, target - 2))));
  const b = Math.max(1, Math.min(6, target - a));
  const rem = target - a - b;
  const solution = rem > 0 ? [a, b, rem] : [a, b];
  const pool = [...solution];
  while (pool.length < 5) {
    pool.push(1 + rand(5));
  }
  return {
    target,
    weights: pool.sort(() => Math.random() - 0.5),
  };
}

function Scale({ done }: P) {
  const [setup] = useState(makeScaleSetup);
  const { target, weights: W } = setup;
  const [on, setOn] = useState<boolean[]>(() => W.map(() => false));
  const [win, setWin] = useState(false);
  const sum = W.reduce((a, w, i) => a + (on[i] ? w : 0), 0);
  const tilt = Math.max(-18, Math.min(18, (sum - target) * 3));

  const toggle = (i: number) => {
    if (win) return;
    const n = on.map((v, j) => (j === i ? !v : v));
    setOn(n);
    sfx.clank();
    if (W.reduce((a, w, j) => a + (n[j] ? w : 0), 0) === target) {
      setWin(true);
      setTimeout(done, 650);
    }
  };

  return (
    <div dir="ltr" className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-5">
      <div className="relative w-[min(215px,52dvh)] aspect-[916/863] shrink-0">
        <img
          src="/sprites/puzzle_scale.png"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-contain pointer-events-none drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
        />

        <svg
          viewBox="0 0 100 100"
          className="absolute left-1/2 top-[19%] w-12 sm:w-14 h-12 sm:h-14 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "50px 50px", transition: "transform 0.45s cubic-bezier(.3,1.5,.5,1)" }}>
            <polygon points="50,10 46,48 54,48" fill={sum === target ? "#7fffa0" : "#ffcf7a"} stroke="#1d1208" strokeWidth="1.5" />
            <circle cx="50" cy="50" r="5" fill={sum === target ? "#7fffa0" : "#ffd27a"} />
          </g>
        </svg>

        <div
          className="absolute left-[11%] top-[44%] w-[18%] flex flex-col items-center justify-end pointer-events-none transition-transform duration-450"
          style={{ transform: `translateY(${Math.max(-8, Math.min(8, (target - sum) * 1.1))}px)` }}
        >
          <div className="relative flex flex-col items-center">
            <img src="/sprites/puzzle_weight_2.png" alt="" className="w-7 sm:w-8 h-9 sm:h-10 object-contain drop-shadow" />
            <span className="-mt-3 px-1.5 py-0.5 rounded bg-[#14202e]/90 border border-sky-200/70 text-[11px] font-black text-white tabular-nums">
              {fa(target)}
            </span>
          </div>
        </div>

        <div
          className="absolute right-[8%] top-[47%] w-[24%] h-10 flex items-end justify-center gap-0.5 pointer-events-none transition-transform duration-450"
          style={{ transform: `translateY(${Math.max(-8, Math.min(8, (sum - target) * 1.1))}px)` }}
        >
          {W.map((w, i) =>
            on[i] ? (
              <img
                key={i}
                src={WEIGHT_SPRITE(w)}
                alt=""
                className="object-contain drop-shadow"
                style={{ height: w >= 5 ? 32 : w >= 2 ? 26 : 20 }}
              />
            ) : null,
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-2">
        <div dir="rtl" className={`text-sm sm:text-base font-bold tabular-nums ${sum === target ? "text-emerald-300" : "text-sky-200"}`}>
          هدف: {fa(target)} | کفهٔ راست: {fa(sum)}
        </div>
        <div className="flex gap-1.5 flex-wrap justify-center max-w-[270px]">
          {W.map((w, i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              className={`w-11 h-12 sm:w-12 sm:h-14 rounded-xl border-2 flex flex-col items-center justify-center gap-0.5 font-black transition-all active:scale-90 cursor-pointer ${
                on[i]
                  ? "bg-sky-300/25 border-sky-200 text-white -translate-y-0.5 shadow-[0_0_12px_rgba(125,211,252,0.45)]"
                  : "bg-black/45 border-sky-900/70 text-sky-200"
              }`}
            >
              <img src={WEIGHT_SPRITE(w)} alt="" aria-hidden="true" className="h-6 sm:h-7 object-contain pointer-events-none" />
              <span className="text-[11px] leading-none tabular-nums">{fa(w)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Light path ---------------- */
interface LightLayout {
  entryRow: number;
  target: [number, number];
  mirrors: Record<string, "/" | "\\">;
}

const LIGHT_LAYOUTS: LightLayout[] = [
  {
    entryRow: 0,
    target: [4, 1],
    mirrors: { "0,3": "/", "2,3": "\\", "2,1": "\\", "1,4": "/", "3,2": "\\", "4,3": "/", "3,0": "/", "1,1": "\\" },
  },
  {
    entryRow: 1,
    target: [3, 4],
    mirrors: { "1,2": "/", "4,2": "/", "4,4": "\\", "3,1": "/", "0,2": "/", "1,4": "/" },
  },
  {
    entryRow: 4,
    target: [0, 3],
    mirrors: { "4,1": "\\", "1,1": "/", "1,3": "\\", "3,3": "\\", "0,1": "\\", "2,4": "/" },
  },
  {
    entryRow: 2,
    target: [4, 4],
    mirrors: { "2,3": "\\", "0,3": "\\", "0,4": "/", "1,1": "/", "3,1": "\\", "4,1": "/" },
  },
];

function LightPath({ done }: P) {
  const N = 5;
  const [layout] = useState(() => LIGHT_LAYOUTS[rand(LIGHT_LAYOUTS.length)]);
  const [m, setM] = useState<Record<string, "/" | "\\">>(() => ({ ...layout.mirrors }));
  const [win, setWin] = useState(false);

  let r = layout.entryRow;
  let c = -1;
  let dr = 0;
  let dc = 1;
  const S = 60;
  const pts: [number, number][] = [[-20, layout.entryRow * S + S / 2]];
  let hit = false;

  for (let k = 0; k < 40; k++) {
    r += dr;
    c += dc;
    if (r < 0 || r >= N || c < 0 || c >= N) {
      pts.push([c * S + S / 2 - (dc * S) / 2, r * S + S / 2 - (dr * S) / 2]);
      break;
    }
    pts.push([c * S + S / 2, r * S + S / 2]);
    if (r === layout.target[0] && c === layout.target[1]) {
      hit = true;
      break;
    }
    const mm = m[r + "," + c];
    if (mm === "/") [dr, dc] = [-dc, -dr];
    else if (mm === "\\") [dr, dc] = [dc, dr];
  }

  useEffect(() => {
    if (hit && !win) {
      setWin(true);
      setTimeout(done, 600);
    }
  }, [hit, win, done]);

  return (
    <div dir="ltr" className="flex flex-col items-center">
      <svg viewBox={`-30 0 ${N * S + 40} ${N * S}`} className="w-[min(325px,54dvh)] h-auto">
        {Array.from({ length: N * N }, (_, i) => (
          <rect key={i} x={(i % N) * S + 2} y={Math.floor(i / N) * S + 2} width={S - 4} height={S - 4} rx={6} fill="#181228" stroke="#3a2f50" />
        ))}
        <circle cx={-14} cy={layout.entryRow * S + S / 2} r={10} fill="#ffcf7a" />
        <image
          href="/sprites/puzzle_prism.png"
          x={layout.target[1] * S + 6}
          y={layout.target[0] * S + 6}
          width={S - 12}
          height={S - 12}
          opacity={hit ? 1 : 0.72}
        />
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#ffcf7a" strokeWidth={10} strokeLinejoin="round" opacity={0.35} />
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#fff6d4" strokeWidth={3.2} strokeLinejoin="round" />
        {Object.entries(m).map(([k, v]) => {
          const [rr, cc] = k.split(",").map(Number);
          return (
            <g
              key={k}
              onClick={() => {
                if (!win) {
                  setM((o) => ({ ...o, [k]: o[k] === "/" ? "\\" : "/" }));
                  sfx.click();
                }
              }}
              className="cursor-pointer"
            >
              <rect x={cc * S + 4} y={rr * S + 4} width={S - 8} height={S - 8} rx={6} fill="rgba(214,168,255,0.1)" />
              <g style={{ transform: `translate(${cc * S + S / 2}px,${rr * S + S / 2}px) rotate(${v === "/" ? -45 : 45}deg)`, transition: "transform 0.18s" }}>
                <image href="/sprites/puzzle_mirror.png" x={-23} y={-7} width={46} height={14} preserveAspectRatio="none" />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------- Echo (Simon) ---------------- */
const ECHO_SPRITES = [
  { src: "/sprites/puzzle_echo_0.png", glow: "rgba(255, 110, 95, 0.85)", name: "سرخ" },
  { src: "/sprites/puzzle_echo_1.png", glow: "rgba(110, 205, 255, 0.85)", name: "آبی" },
  { src: "/sprites/puzzle_echo_2.png", glow: "rgba(255, 205, 95, 0.85)", name: "طلایی" },
  { src: "/sprites/puzzle_echo_3.png", glow: "rgba(195, 140, 255, 0.85)", name: "بنفش" },
];

function Echo({ done }: P) {
  const [startLen] = useState(() => 2 + rand(2));
  const [maxLen] = useState(() => startLen + 2);
  const [seq, setSeq] = useState<number[]>(() => Array.from({ length: startLen }, () => rand(4)));
  const [phase, setPhase] = useState<"show" | "input">("show");
  const [lit, setLit] = useState(-1);
  const [idx, setIdx] = useState(0);
  const [bad, setBad] = useState(false);
  const [win, setWin] = useState(false);

  useEffect(() => {
    if (phase !== "show") return;
    let i = 0;
    const timers: number[] = [];
    const run = () => {
      if (i >= seq.length) {
        setPhase("input");
        setIdx(0);
        return;
      }
      const v = seq[i];
      setLit(v);
      sfx.note(v);
      timers.push(window.setTimeout(() => setLit(-1), 350));
      i++;
      timers.push(window.setTimeout(run, 560));
    };
    timers.push(window.setTimeout(run, 650));
    return () => timers.forEach(clearTimeout);
  }, [phase, seq]);

  const press = (v: number) => {
    if (phase !== "input" || win) return;
    setLit(v);
    sfx.note(v);
    setTimeout(() => setLit(-1), 200);
    if (seq[idx] !== v) {
      sfx.fail();
      setBad(true);
      setTimeout(() => {
        setBad(false);
        setPhase("show");
      }, 600);
      return;
    }
    if (idx + 1 === seq.length) {
      if (seq.length >= maxLen) {
        setWin(true);
        setTimeout(done, 520);
      } else {
        setTimeout(() => {
          setSeq((s) => [...s, rand(4)]);
          setPhase("show");
        }, 520);
      }
    } else setIdx(idx + 1);
  };

  return (
    <div dir="ltr" className={`flex flex-col items-center gap-2 ${bad ? "shake" : ""}`}>
      <div dir="rtl" className="text-xs sm:text-sm text-violet-200/80 tabular-nums">
        {phase === "show" ? "گوش کن و ببین..." : `تکرار کن: ${fa(idx)}/${fa(seq.length)}`} | دور {fa(seq.length - startLen + 1)}/{fa(maxLen - startLen + 1)}
      </div>
      <div className="grid grid-cols-2 gap-2 w-[min(195px,44dvh)] max-w-full">
        {ECHO_SPRITES.map((p, i) => {
          const active = lit === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => press(i)}
              aria-label={`نشانه ${p.name}`}
              className="aspect-square rounded-2xl p-1.5 transition-all duration-100 active:scale-95 cursor-pointer flex items-center justify-center"
              style={{
                transform: active ? "scale(1.06)" : "scale(1)",
                filter: active ? `brightness(1.35) drop-shadow(0 0 16px ${p.glow})` : "brightness(0.72)",
              }}
            >
              <img src={p.src} alt="" aria-hidden="true" className="w-full h-full object-contain pointer-events-none" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Order (breath) ---------------- */
const VIAL_CROP_TOP = [100, 68, 54, 40, 0];

function Order({ done }: P) {
  const [desc] = useState(() => Math.random() > 0.5);
  const targetArr = desc ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4];
  const [arr, setArr] = useState<number[]>(() => {
    let a: number[];
    do a = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
    while (a.every((v, i) => v === targetArr[i]));
    return a;
  });
  const [sel, setSel] = useState(-1);
  const [win, setWin] = useState(false);

  const click = (i: number) => {
    if (win) return;
    if (sel < 0) {
      setSel(i);
      sfx.click();
      return;
    }
    const a = [...arr];
    [a[sel], a[i]] = [a[i], a[sel]];
    setArr(a);
    setSel(-1);
    sfx.tick();
    if (a.every((v, j) => v === targetArr[j])) {
      setWin(true);
      setTimeout(done, 520);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="text-xs sm:text-sm text-violet-200/85">
        {desc ? "از راست به چپ، از پُر تا تهی بچین" : "از راست به چپ، از تهی تا پُر بچین"}
      </div>
      <div className="flex gap-2.5 sm:gap-4">
        {arr.map((v, i) => (
          <button
            key={i}
            type="button"
            onClick={() => click(i)}
            aria-label={`جام معجون ${i + 1}`}
            className={`relative w-[min(58px,14vw)] h-[min(88px,26dvh)] sm:w-20 sm:h-28 md:w-24 md:h-36 rounded-xl border-2 p-1.5 sm:p-2 flex items-center justify-center transition-all cursor-pointer ${
              sel === i
                ? "border-amber-300 -translate-y-1.5 bg-amber-200/15 shadow-[0_0_14px_rgba(255,210,122,0.55)]"
                : v === targetArr[i] && win
                  ? "border-emerald-300 bg-emerald-400/15"
                  : "border-violet-400/40 bg-black/40"
            }`}
          >
            <div className="relative w-full h-full">
              <img
                src="/sprites/puzzle_vial_empty.png"
                alt=""
                aria-hidden="true"
                className="w-full h-full object-contain pointer-events-none"
              />
              {v > 0 && (
                <img
                  src="/sprites/puzzle_vial_full.png"
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  style={{ clipPath: `inset(${VIAL_CROP_TOP[v]}% 0 0 0)` }}
                />
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Pulse ---------------- */
function Pulse({ done }: P) {
  const [initCfg] = useState(() => ({
    speed: 1.45 + Math.random() * 0.45,
    zone: { c: -45 + Math.random() * 90, w: 30 + rand(7) },
  }));
  const [angle, setAngle] = useState(0);
  const [streak, setStreak] = useState(0);
  const [zone, setZone] = useState(initCfg.zone);
  const [flash, setFlash] = useState<"" | "ok" | "bad">("");
  const st = useRef({
    t: Math.random() * 2,
    speed: initCfg.speed,
    angle: 0,
    streak: 0,
    zone: initCfg.zone,
    win: false,
  });

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const f = (now: number) => {
      const s = st.current;
      s.t += ((now - last) / 1000) * s.speed;
      last = now;
      s.angle = Math.sin(s.t * 2) * 70;
      setAngle(s.angle);
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, []);

  const tap = () => {
    const s = st.current;
    if (s.win) return;
    if (Math.abs(s.angle - s.zone.c) <= s.zone.w / 2) {
      s.streak++;
      sfx.beat();
      setFlash("ok");
      if (s.streak >= 3) {
        s.win = true;
        setStreak(3);
        setTimeout(done, 450);
        return;
      }
      s.speed += 0.3;
      s.zone = { c: -54 + Math.random() * 108, w: Math.max(20, s.zone.w - 5) };
    } else {
      s.streak = 0;
      sfx.fail();
      setFlash("bad");
      s.speed = initCfg.speed;
      s.zone = { c: -50 + Math.random() * 100, w: 32 };
    }
    setStreak(s.streak);
    setZone(s.zone);
    setTimeout(() => setFlash(""), 250);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter" || e.code === "KeyE") {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number) => [150 + Math.sin((a * Math.PI) / 180) * r, 167 - Math.cos((a * Math.PI) / 180) * r];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };

  return (
    <div dir="ltr" className={`flex flex-col items-center gap-1.5 ${flash === "bad" ? "shake" : ""}`}>
      <div className="relative w-[min(340px,62dvh)] aspect-[3/2] cursor-pointer" onPointerDown={tap}>
        <img
          src="/sprites/puzzle_pulse_dial.png"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-contain pointer-events-none drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
        />
        <svg viewBox="0 0 300 200" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          {/* Uniform opaque track background covering baked highlight evenly */}
          <path d={arc(-78, 78, 111)} stroke="#281438" strokeWidth={24} strokeLinecap="butt" fill="none" />
          <path d={arc(-78, 78, 111)} stroke="#7b4b1e" strokeWidth={2} fill="none" opacity={0.45} />
          {/* Active target sector: solid warm gold ONLY (never green) */}
          <path
            d={arc(zone.c - zone.w / 2, zone.c + zone.w / 2, 111)}
            stroke={flash === "ok" ? "#ffe99e" : "#ffb347"}
            strokeWidth={24}
            strokeLinecap="butt"
            fill="none"
          />
          <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "150px 167px" }}>
            <polygon
              points="150,36 144,158 150,152 156,158"
              fill={flash === "bad" ? "#ff6a4a" : "#ffe8a6"}
              stroke="#2d1706"
              strokeWidth="2"
            />
          </g>
          <circle cx={150} cy={167} r={11} fill="#d9a441" stroke="#3a200a" strokeWidth={2} />
        </svg>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`w-4 h-4 rounded-full border-2 ${i < streak ? "bg-amber-300 border-amber-200" : "border-amber-200/40"}`} />
          ))}
        </div>
        <button type="button" onPointerDown={tap} className="btn btn-sm">
          لمس کن
        </button>
      </div>
    </div>
  );
}

/* ---------------- Mirror sun ---------------- */
function Mirror({ done }: P) {
  const [dims] = useState(() => (Math.random() > 0.5 ? { R: 4, H: 3 } : { R: 3, H: 3 }));
  const { R, H } = dims;
  const [left] = useState(() => {
    let l: boolean[];
    do l = Array.from({ length: R * H }, () => Math.random() > 0.5);
    while (l.filter(Boolean).length < 4 || l.filter(Boolean).length >= R * H - 1);
    return l;
  });
  const [right, setRight] = useState<boolean[]>(() => Array(R * H).fill(false));
  const [win, setWin] = useState(false);

  const goal = (r: number, c: number) => left[r * H + (H - 1 - c)];
  const toggle = (i: number) => {
    if (win) return;
    const n = right.map((v, j) => (j === i ? !v : v));
    setRight(n);
    sfx.tick();
    if (n.every((v, j) => v === goal(Math.floor(j / H), j % H))) {
      setWin(true);
      setTimeout(done, 600);
    }
  };

  return (
    <div dir="ltr" className="relative flex items-center justify-center gap-2.5 sm:gap-3">
      <div className="grid grid-cols-3 gap-1 w-[min(144px,32dvh)]">
        {left.map((on, i) => (
          <div key={"l" + i} className="aspect-square rounded-lg overflow-hidden">
            <img
              src={on ? "/sprites/puzzle_mirror_on.png" : "/sprites/puzzle_mirror_off.png"}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-contain pointer-events-none"
            />
          </div>
        ))}
      </div>
      <div className="w-0.5 self-stretch border-l-2 border-dashed border-amber-200/80 shadow-[0_0_10px_#ffcf7a]" />
      <div className="grid grid-cols-3 gap-1 w-[min(144px,32dvh)]">
        {right.map((on, i) => (
          <button
            key={"r" + i}
            type="button"
            onClick={() => toggle(i)}
            aria-label={`مربع آینه ${i + 1}`}
            className="aspect-square rounded-lg overflow-hidden cursor-pointer transition-transform active:scale-90"
          >
            <img
              src={on ? "/sprites/puzzle_mirror_on.png" : "/sprites/puzzle_mirror_off.png"}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-contain pointer-events-none"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Shell ---------------- */
const META: Record<PuzzleId, { title: string; hint: string }> = {
  gears3: { title: "سه چرخ، یک قفل", hint: "هر چرخ همسایه‌هایش را هم می‌چرخاند. همه را روی صفر بگذار." },
  gears4: { title: "چرخ‌های کوپل‌شده", hint: "چهار چرخِ کوپل‌شده را به صفر هم‌آهنگ برسان." },
  lightsOff: { title: "نقشِ یخ و شیرها", hint: "هر شیر خودش و همسایه‌هایش را برمی‌گرداند. همه را خاموش کن." },
  lightsOn: { title: "ترک‌های یخ", hint: "هر ضربه ترک را به همسایه‌ها می‌برد. همه را روشن کن." },
  pipes: { title: "بخار", hint: "لوله‌ها را بچرخان تا بخار از کوره به دریچه برسد." },
  scale: { title: "ترازوی یخی", hint: "وزنه‌های سمت راست را با کفهٔ چپ برابر کن." },
  lightpath: { title: "راهِ نور", hint: "آینه‌ها را بچرخان تا پرتو به بلور برسد." },
  echo: { title: "پژواکِ چهار پرده", hint: "دنبالهٔ نشانه‌ها را پس از نمایش تکرار کن." },
  order: { title: "جام‌های معجون", hint: "دو جامِ معجون را پشتِ هم لمس کن تا جابه‌جا شوند." },
  pulse: { title: "ضربانِ گمشده", hint: "سوزن را سه بار روی بخشِ طلایی لمس کن." },
  mirror: { title: "خورشید نیمه است", hint: "نیمهٔ راست را قرینهٔ نیمهٔ چپ بساز." },
};

export function PuzzleModal({ id, onSolve, onClose }: { id: PuzzleId; onSolve: () => void; onClose: () => void }) {
  const [solved, setSolved] = useState(false);
  const doneRef = useRef(false);
  const done = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setSolved(true);
    sfx.solve();
    setTimeout(onSolve, 900);
  };
  const meta = META[id];
  let body: ReactNode = null;
  switch (id) {
    case "gears3": body = <Gears n={3} done={done} />; break;
    case "gears4": body = <Gears n={4} done={done} />; break;
    case "lightsOff": body = <Lights target={false} done={done} />; break;
    case "lightsOn": body = <Lights target={true} done={done} />; break;
    case "pipes": body = <Pipes done={done} />; break;
    case "scale": body = <Scale done={done} />; break;
    case "lightpath": body = <LightPath done={done} />; break;
    case "echo": body = <Echo done={done} />; break;
    case "order": body = <Order done={done} />; break;
    case "pulse": body = <Pulse done={done} />; break;
    case "mirror": body = <Mirror done={done} />; break;
  }

  return (
    <div
      data-testid="puzzle-backdrop"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-[20px]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        data-testid="puzzle-panel"
        className="panel pop w-full h-full p-3 sm:p-6 relative overflow-hidden flex flex-col justify-between"
      >
        <div className="shrink-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-[11px] text-amber-300/75 shrink-0">قفل ·</span>
              <h2 className="text-base sm:text-xl font-black text-amber-100 truncate">{meta.title}</h2>
            </div>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-sm shrink-0">
              ترک ✕
            </button>
          </div>
          <p className="text-xs sm:text-sm text-amber-100/75 mb-1 leading-snug">{meta.hint}</p>
        </div>
        <div className={`flex-1 min-h-0 flex items-center justify-center ${solved ? "opacity-60 pointer-events-none transition-opacity" : ""}`}>
          {body}
        </div>
        {solved && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="pop flex items-center gap-2.5 text-2xl sm:text-3xl font-black text-amber-100 bg-black/85 px-5 py-2.5 rounded-2xl border-2 border-amber-300/70 shadow-[0_0_24px_rgba(255,195,90,0.45)]">
              <img
                src="/sprites/solved_emblem.png"
                alt=""
                aria-hidden="true"
                onError={(e) => {
                  const img = e.currentTarget as HTMLImageElement;
                  if (!img.dataset.fb) {
                    img.dataset.fb = "1";
                    img.src = "/sprites/truth_seal.png";
                  }
                }}
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
              />
              <span>گشوده شد!</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
