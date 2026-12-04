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

  const size =
    n === 3
      ? "w-[min(176px,calc(100dvh-205px),23vw)] h-[min(176px,calc(100dvh-205px),23vw)]"
      : "w-[min(148px,calc(100dvh-205px),18vw)] h-[min(148px,calc(100dvh-205px),18vw)]";

  return (
    <div dir="ltr" className="flex flex-col items-center justify-center gap-3 w-full h-full">
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        {s.map((v, i) => {
          const stepDeg = 360 / mod;
          const ang = (i % 2 ? -1 : 1) * turns[i] * stepDeg;
          const ok = v === 0;
          return (
            <button
              key={i}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                click(i);
              }}
              onClick={(e) => {
                if (e.detail === 0) click(i);
              }}
              aria-label={`چرخ ${i + 1}`}
              className="relative flex flex-col items-center cursor-pointer group focus-visible:outline-amber-300"
            >
              <svg viewBox="0 0 20 14" className="w-4 h-3 -mb-0.5 drop-shadow" aria-hidden="true">
                <polygon points="2,1 18,1 10,13" fill={ok ? "#7fffa0" : "#ffb347"} />
              </svg>
              <div
                className={`relative ${size} transition-transform duration-150 ease-out group-active:scale-95`}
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
          <span key={i} className={`px-2.5 py-0.5 rounded tabular-nums ${v === 0 ? "bg-emerald-500/20 text-emerald-200" : "bg-black/40"}`}>
            {fa(v)}
          </span>
        ))}
        <span dir="rtl" className="text-[11px] sm:text-xs text-amber-300/65">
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
    <div dir="ltr" className="flex flex-col items-center justify-center gap-2 w-full h-full">
      <div className="grid grid-cols-3 gap-2 sm:gap-3 w-[min(360px,calc(100dvh-185px),72vw)] max-w-full">
        {g.map((on, i) => (
          <button
            key={i}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              click(i);
            }}
            onClick={(e) => {
              if (e.detail === 0) click(i);
            }}
            aria-label={`خانه ${i + 1}`}
            className="aspect-square rounded-xl p-1.5 transition-all duration-100 active:scale-90 relative overflow-hidden cursor-pointer bg-[#0e121e]/85 border border-amber-200/20"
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
              className="w-full h-full object-contain transition-all duration-150 pointer-events-none"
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
      <div className="text-xs sm:text-sm text-amber-200/70 tabular-nums">حرکت‌ها: {fa(moves)}</div>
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

  const rotatePipe = (i: number) => {
    if (!win) {
      setRot((x) => x.map((v, j) => (j === i ? v + 1 : v)));
      sfx.click();
    }
  };

  return (
    <div dir="ltr" className="flex items-stretch justify-center gap-2">
      <div className="grid grid-rows-4 gap-1.5 w-8 sm:w-10 shrink-0">
        {Array.from({ length: R }, (_, r) => (
          <div key={r} className="flex items-center justify-end">
            {r === init.rs && (
              <div className="w-8 h-9 rounded-lg bg-gradient-to-r from-[#5a2210] to-[#9a441a] border border-amber-400/60 flex items-center justify-center shadow-[0_0_10px_rgba(255,140,50,0.65)]">
                <span className="w-3.5 h-3.5 rounded-full bg-amber-300 shadow-[0_0_8px_#ffae42]" />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-1.5 w-[min(460px,calc((100dvh-160px)*1.18),72vw)] shrink-0">
        {masks.map((_, i) => {
          const on = lit.has(i);
          const b = init.base[i];
          return (
            <button
              key={i}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                rotatePipe(i);
              }}
              onClick={(e) => {
                if (e.detail === 0) rotatePipe(i);
              }}
              aria-label={`لوله ${i + 1}`}
              className={`relative aspect-square rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                on ? "bg-[#1a3448] border-sky-300/65" : "bg-[#18120e] border-amber-900/50"
              }`}
            >
              <div
                className="w-full h-full transition-transform duration-120 ease-out"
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

      <div className="grid grid-rows-4 gap-1.5 w-8 sm:w-10 shrink-0">
        {Array.from({ length: R }, (_, r) => (
          <div key={r} className="flex items-center justify-start">
            {r === init.re && (
              <div
                className={`w-8 h-9 rounded-lg border flex items-center justify-center transition-all ${
                  reached
                    ? "bg-sky-200/35 border-sky-200 shadow-[0_0_16px_rgba(159,216,255,0.85)]"
                    : "bg-[#1d2938] border-sky-800/60"
                }`}
              >
                <span className={`w-3.5 h-3.5 rounded-full ${reached ? "bg-sky-100 shadow-[0_0_8px_#fff]" : "bg-sky-900"}`} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Echo / Crest Sprites Shared ---------------- */
const ECHO_SPRITES = [
  { src: "/sprites/puzzle_echo_0.png", glow: "rgba(255, 110, 95, 0.85)", border: "border-rose-300/80", name: "یاقوتِ سرخ" },
  { src: "/sprites/puzzle_echo_1.png", glow: "rgba(110, 205, 255, 0.85)", border: "border-sky-300/80", name: "یاقوتِ آبی" },
  { src: "/sprites/puzzle_echo_2.png", glow: "rgba(255, 205, 95, 0.85)", border: "border-amber-300/80", name: "گوهرِ طلایی" },
  { src: "/sprites/puzzle_echo_3.png", glow: "rgba(195, 140, 255, 0.85)", border: "border-violet-300/80", name: "بلورِ بنفش" },
];

/* ---------------- Crests (Frozen Gem Pair Match — replaces Scale) ---------------- */
function Crests({ done }: P) {
  const [cards] = useState<number[]>(() => {
    const deck = [0, 0, 1, 1, 2, 2, 3, 3];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  });
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<boolean[]>(() => Array(8).fill(false));
  const [moves, setMoves] = useState(0);
  const [win, setWin] = useState(false);
  const mismatchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current !== null) clearTimeout(mismatchTimerRef.current);
    };
  }, []);

  const pick = (i: number) => {
    if (win || matched[i] || open.includes(i)) return;
    const gem = cards[i];
    sfx.note(gem);

    if (open.length === 2) {
      // Allow instant fast play: clear pending mismatch immediately and open this new card
      if (mismatchTimerRef.current !== null) {
        clearTimeout(mismatchTimerRef.current);
        mismatchTimerRef.current = null;
      }
      setOpen([i]);
      return;
    }

    if (open.length === 0) {
      setOpen([i]);
      return;
    }

    const first = open[0];
    setMoves((m) => m + 1);
    if (cards[first] === gem) {
      const nextMatched = matched.map((v, j) => v || j === first || j === i);
      setMatched(nextMatched);
      setOpen([]);
      sfx.tick();
      if (nextMatched.every(Boolean)) {
        setWin(true);
        setTimeout(done, 480);
      }
    } else {
      setOpen([first, i]);
      mismatchTimerRef.current = window.setTimeout(() => {
        setOpen([]);
        mismatchTimerRef.current = null;
      }, 520);
    }
  };

  const pairsLeft = matched.filter((v) => !v).length / 2;

  return (
    <div dir="ltr" className="flex flex-col items-center justify-center gap-1.5 w-full h-full">
      <div dir="rtl" className="text-xs sm:text-sm text-sky-200/85 tabular-nums shrink-0">
        جفت‌های باقی‌مانده: {fa(pairsLeft)} · حرکت‌ها: {fa(moves)}
      </div>
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5 w-[min(620px,calc((100dvh-176px)*2.0),94%)] max-w-full">
        {cards.map((gem, i) => {
          const isMatched = matched[i];
          const isFlipped = isMatched || open.includes(i);
          const sp = ECHO_SPRITES[gem];
          return (
            <button
              key={i}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                pick(i);
              }}
              onClick={(e) => {
                if (e.detail === 0) pick(i);
              }}
              aria-label={isFlipped ? sp.name : `نشانِ بسته ${i + 1}`}
              className={`aspect-square rounded-2xl border-2 p-1.5 sm:p-2.5 transition-all duration-150 cursor-pointer flex items-center justify-center relative overflow-hidden ${
                isMatched
                  ? `bg-[#162238]/90 ${sp.border} scale-[0.98]`
                  : isFlipped
                    ? `bg-[#1a1830]/95 ${sp.border} -translate-y-0.5`
                    : "bg-[#0d1424]/90 border-amber-300/35 hover:border-amber-200/70 active:scale-92"
              }`}
              style={{
                boxShadow: isFlipped
                  ? `0 0 18px ${sp.glow}, inset 0 0 14px ${sp.glow}`
                  : "inset 0 2px 10px rgba(0,0,0,0.75)",
              }}
            >
              {isFlipped ? (
                <img
                  src={sp.src}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-contain pointer-events-none"
                  style={{ filter: `drop-shadow(0 0 10px ${sp.glow})` }}
                />
              ) : (
                <img
                  src="/sprites/astrolabe_crest.png"
                  alt=""
                  aria-hidden="true"
                  className="w-3/4 h-3/4 object-contain opacity-45 pointer-events-none"
                />
              )}
            </button>
          );
        })}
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
    <div dir="ltr" className="flex flex-col items-center justify-center w-full h-full">
      <svg viewBox={`-30 0 ${N * S + 40} ${N * S}`} className="w-[min(420px,calc((100dvh-160px)*1.13),78vw)] h-auto max-h-full">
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
              onPointerDown={(e) => {
                e.preventDefault();
                if (!win) {
                  setM((o) => ({ ...o, [k]: o[k] === "/" ? "\\" : "/" }));
                  sfx.click();
                }
              }}
              className="cursor-pointer"
            >
              <rect x={cc * S + 4} y={rr * S + 4} width={S - 8} height={S - 8} rx={6} fill="rgba(214,168,255,0.1)" />
              <g style={{ transform: `translate(${cc * S + S / 2}px,${rr * S + S / 2}px) rotate(${v === "/" ? -45 : 45}deg)`, transition: "transform 0.14s" }}>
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
    setTimeout(() => setLit(-1), 180);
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
    <div dir="ltr" className={`flex flex-col items-center justify-center gap-3 w-full h-full ${bad ? "shake" : ""}`}>
      <div dir="rtl" className="text-xs sm:text-base text-violet-200/85 font-bold tabular-nums">
        {phase === "show" ? "گوش کن و ببین..." : `تکرار کن: ${fa(idx)}/${fa(seq.length)}`} · دور {fa(seq.length - startLen + 1)}/{fa(maxLen - startLen + 1)}
      </div>
      <div className="grid grid-cols-4 gap-2.5 sm:gap-5 w-[min(820px,calc((100dvh-148px)*4.2),96%)] max-w-full">
        {ECHO_SPRITES.map((p, i) => {
          const active = lit === i;
          return (
            <button
              key={i}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                press(i);
              }}
              onClick={(e) => {
                if (e.detail === 0) press(i);
              }}
              aria-label={`نشانه ${p.name}`}
              className="aspect-square rounded-2xl p-1 sm:p-2 transition-all duration-100 active:scale-95 cursor-pointer flex items-center justify-center"
              style={{
                transform: active ? "scale(1.06)" : "scale(1)",
                filter: active ? `brightness(1.35) drop-shadow(0 0 18px ${p.glow})` : "brightness(0.76)",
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

/* ---------------- Order (Potion Chalices) ---------------- */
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
    if (sel === i) {
      setSel(-1);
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
    <div className="flex flex-col items-center justify-center gap-3 w-full h-full">
      <div className="text-xs sm:text-base text-violet-200/90 font-bold">
        {desc ? "از راست به چپ، از پُر تا تهی بچین" : "از راست به چپ، از تهی تا پُر بچین"}
      </div>
      <div className="w-full max-w-[min(660px,96%)] grid grid-cols-5 gap-1.5 sm:gap-4 px-1">
        {arr.map((v, i) => (
          <button
            key={i}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              click(i);
            }}
            onClick={(e) => {
              if (e.detail === 0) click(i);
            }}
            aria-label={`جام معجون ${i + 1}`}
            className={`relative w-full h-[min(220px,calc(100dvh-185px))] rounded-2xl border-2 p-1.5 sm:p-2.5 flex items-center justify-center transition-all duration-120 cursor-pointer ${
              sel === i
                ? "border-amber-300 -translate-y-2 bg-amber-200/15 shadow-[0_0_16px_rgba(255,210,122,0.6)]"
                : v === targetArr[i] && win
                  ? "border-emerald-300 bg-emerald-400/15"
                  : "border-violet-400/40 bg-black/45"
            }`}
          >
            <img
              src={`/sprites/puzzle_vial_${v}.png`}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-contain pointer-events-none drop-shadow-[0_4px_12px_rgba(168,85,247,0.3)]"
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Pulse (Zero React RAF setState lag + full-surface tap) ---------------- */
function Pulse({ done }: P) {
  const [initCfg] = useState(() => ({
    speed: 1.45 + Math.random() * 0.4,
    zone: { c: -45 + Math.random() * 90, w: 32 + rand(7) },
  }));
  const [streak, setStreak] = useState(0);
  const [zone, setZone] = useState(initCfg.zone);
  const [flash, setFlash] = useState<"" | "ok" | "bad">("");
  const needleRef = useRef<SVGGElement>(null);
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
      if (needleRef.current) {
        needleRef.current.setAttribute("transform", `rotate(${s.angle.toFixed(2)} 150 167)`);
      }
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
      s.speed += 0.28;
      s.zone = { c: -54 + Math.random() * 108, w: Math.max(22, s.zone.w - 4) };
    } else {
      s.streak = 0;
      sfx.fail();
      setFlash("bad");
      s.speed = initCfg.speed;
      s.zone = { c: -50 + Math.random() * 100, w: 34 };
    }
    setStreak(s.streak);
    setZone(s.zone);
    setTimeout(() => setFlash(""), 240);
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
    <div
      dir="ltr"
      role="button"
      tabIndex={0}
      aria-label="ضربه برای تثبیت ضربان"
      onPointerDown={(e) => {
        e.preventDefault();
        tap();
      }}
      onKeyDown={(e) => {
        if (e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          tap();
        }
      }}
      className={`w-full h-full flex flex-col items-center justify-center gap-2 cursor-pointer select-none outline-none ${
        flash === "bad" ? "shake" : ""
      }`}
    >
      <div className="relative w-[min(480px,calc((100dvh-185px)*1.42),82vw)] aspect-[3/2]">
        <img
          src="/sprites/puzzle_pulse_dial.png"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-contain pointer-events-none drop-shadow-[0_6px_16px_rgba(0,0,0,0.65)]"
        />
        <svg viewBox="0 0 300 200" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          <path d={arc(-78, 78, 111)} stroke="#281438" strokeWidth={24} strokeLinecap="butt" fill="none" />
          <path d={arc(-78, 78, 111)} stroke="#7b4b1e" strokeWidth={2} fill="none" opacity={0.45} />
          <path
            d={arc(zone.c - zone.w / 2, zone.c + zone.w / 2, 111)}
            stroke={flash === "ok" ? "#ffe99e" : "#ffb347"}
            strokeWidth={24}
            strokeLinecap="butt"
            fill="none"
          />
          <g ref={needleRef} transform="rotate(0 150 167)">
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
      <div dir="rtl" className="flex items-center gap-3">
        <div dir="ltr" className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`w-4 h-4 rounded-full border-2 ${
                i < streak ? "bg-amber-300 border-amber-200 shadow-[0_0_8px_#ffd27a]" : "border-amber-200/40"
              }`}
            />
          ))}
        </div>
        <span className="text-xs sm:text-sm text-amber-200/80">هر جای صفحه ضربه بزن</span>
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
    <div dir="ltr" className="relative flex items-center justify-center gap-4 sm:gap-6 w-full h-full">
      <div className="grid grid-cols-3 gap-1.5 w-[min(230px,calc((100dvh-165px)*0.68),35vw)]">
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
      <div className="w-0.5 self-stretch my-2 border-l-2 border-dashed border-amber-200/80 shadow-[0_0_10px_#ffcf7a]" />
      <div className="grid grid-cols-3 gap-1.5 w-[min(230px,calc((100dvh-165px)*0.68),35vw)]">
        {right.map((on, i) => (
          <button
            key={"r" + i}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              toggle(i);
            }}
            onClick={(e) => {
              if (e.detail === 0) toggle(i);
            }}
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
  crests: { title: "نشانه‌های یخ‌زده", hint: "نشانه‌های بسته را باز کن و هر چهار جفتِ یکسان را پیدا کن." },
  lightpath: { title: "راهِ نور", hint: "آینه‌ها را بچرخان تا پرتو به بلور برسد." },
  echo: { title: "پژواکِ چهار پرده", hint: "دنبالهٔ نشانه‌ها را پس از نمایش تکرار کن." },
  order: { title: "جام‌های معجون", hint: "دو جامِ معجون را پشتِ هم لمس کن تا جابه‌جا شوند." },
  pulse: { title: "ضربانِ گمشده", hint: "سوزن را سه بار روی بخشِ طلایی با لمسِ صفحه متوقف کن." },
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
    case "crests": body = <Crests done={done} />; break;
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
        className="panel pop w-full h-full p-3 sm:px-5 sm:py-3.5 md:py-5 relative overflow-hidden flex flex-col justify-between"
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
        <div className={`flex-1 min-h-0 flex items-center justify-center overflow-hidden ${solved ? "opacity-60 pointer-events-none transition-opacity" : ""}`}>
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
