import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PuzzleId } from "../game/levels";
import { sfx } from "../game/audio";
import { fa } from "../game/storage";

type P = { done: () => void };
const rand = (n: number) => Math.floor(Math.random() * n);

function gearPts(r: number, teeth: number, th: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const b = i * step;
    [[b - step * 0.5, r], [b - step * 0.22, r], [b - step * 0.14, r + th], [b + step * 0.14, r + th], [b + step * 0.22, r]].forEach(([a, rr]) =>
      pts.push(`${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`),
    );
  }
  return pts.join(" ");
}

/* ---------------- Gears ---------------- */
function Gears({ n, done }: P & { n: number }) {
  const N = 6;
  const apply = (st: number[], i: number, d: number) => {
    const a = [...st];
    for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < n) a[j] = (((a[j] + d) % N) + N) % N;
    return a;
  };
  const [s, setS] = useState(() => {
    let st = Array(n).fill(0);
    do {
      for (let k = 0; k < 5; k++) st = apply(st, rand(n), -1 - rand(2));
    } while (st.every((v) => v === 0));
    return st;
  });
  const [turns, setTurns] = useState<number[]>(() => [...s]);
  const [win, setWin] = useState(false);
  const click = (i: number) => {
    if (win) return;
    const ns = apply(s, i, 1);
    setS(ns);
    setTurns((t) => t.map((v, j) => (Math.abs(j - i) <= 1 ? v + 1 : v)));
    sfx.gear();
    if (ns.every((v) => v === 0)) {
      setWin(true);
      setTimeout(done, 500);
    }
  };
  const R = n === 3 ? 52 : 42;
  const W = n * R * 2.15 + 30;
  return (
    <div dir="ltr" className="flex flex-col items-center gap-3">
      <svg viewBox={`0 0 ${W} ${R * 3}`} className="w-full max-w-[460px]">
        {s.map((v, i) => {
          const cx = 20 + R + i * R * 2.15, cy = R * 1.6;
          const ang = (i % 2 ? -1 : 1) * turns[i] * 60;
          const ok = v === 0;
          return (
            <g key={i} onClick={() => click(i)} className="cursor-pointer">
              <polygon points={`${cx - 7},${cy - R - 22} ${cx + 7},${cy - R - 22} ${cx},${cy - R - 10}`} fill={ok ? "#7fffa0" : "#ffb347"} />
              <g style={{ transform: `translate(${cx}px, ${cy}px) rotate(${ang}deg)`, transition: "transform 0.35s cubic-bezier(.3,1.6,.5,1)" }}>
                <polygon points={gearPts(R - 8, 12, 9)} fill={ok ? "#d9a441" : "#8a5a30"} stroke="#2a1a10" strokeWidth="2" />
                <circle r={R * 0.5} fill="#3a2618" />
                <circle r={R * 0.16} fill="#d9a441" />
                <rect x={-4} y={-R + 4} width={8} height={R * 0.45} rx={3} fill={ok ? "#7fffa0" : "#ffe6b0"} />
              </g>
            </g>
          );
        })}
      </svg>
      <div className="flex gap-2 text-sm text-amber-200/70">
        {s.map((v, i) => (
          <span key={i} className={`px-2 py-0.5 rounded ${v === 0 ? "bg-emerald-500/20 text-emerald-200" : "bg-black/30"}`}>{fa(v)}</span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Lights (ice pattern / valves) ---------------- */
function Lights({ target, done }: P & { target: boolean }) {
  const press = (a: boolean[], i: number) => {
    const b = [...a];
    const r = Math.floor(i / 3), c = i % 3;
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < 3 && cc >= 0 && cc < 3) b[rr * 3 + cc] = !b[rr * 3 + cc];
    });
    return b;
  };
  const [g, setG] = useState(() => {
    let a = Array(9).fill(target);
    do {
      for (let k = 0; k < 4; k++) a = press(a, rand(9));
    } while (a.every((v) => v === target));
    return a;
  });
  const [win, setWin] = useState(false);
  const [moves, setMoves] = useState(0);
  const click = (i: number) => {
    if (win) return;
    const n = press(g, i);
    setG(n);
    setMoves((m) => m + 1);
    target ? sfx.tick() : sfx.steam();
    if (n.every((v) => v === target)) {
      setWin(true);
      setTimeout(done, 500);
    }
  };
  return (
    <div dir="ltr" className="flex flex-col items-center gap-3">
      <div className="grid grid-cols-3 gap-2 w-64 max-w-full">
        {g.map((on, i) => (
          <button
            key={i}
            onClick={() => click(i)}
            className="aspect-square rounded-xl border-2 transition-all duration-200 active:scale-90 relative overflow-hidden"
            style={
              target
                ? { background: on ? "radial-gradient(circle,#e6fbff,#7fd0ff 60%,#2a6a9a)" : "linear-gradient(135deg,#1a2a3a,#0e1824)", borderColor: on ? "#bff0ff" : "#3a5a7a", boxShadow: on ? "0 0 22px #7fd0ff" : "none" }
                : { background: on ? "radial-gradient(circle,#fff0c0,#ff9a3a 55%,#7a2a10)" : "linear-gradient(135deg,#2a2420,#14100c)", borderColor: on ? "#ffcf7a" : "#4a3a2a", boxShadow: on ? "0 0 22px #ff9a3a" : "none" }
            }
          >
            {target ? (
              <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full opacity-60">
                <path d={on ? "M20 2 L22 18 L38 20 L22 22 L20 38 L18 22 L2 20 L18 18Z" : "M5 8 L15 20 L10 32 M15 20 L30 14 M30 14 L36 30"} stroke={on ? "#fff" : "#6a9aca"} fill="none" strokeWidth="1.5" />
              </svg>
            ) : (
              <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full opacity-70">
                <circle cx="20" cy="20" r="11" fill="none" stroke={on ? "#fff3d0" : "#6a5a48"} strokeWidth="3" />
                <path d="M20 9 V31 M9 20 H31" stroke={on ? "#fff3d0" : "#6a5a48"} strokeWidth="3" />
              </svg>
            )}
          </button>
        ))}
      </div>
      <div className="text-xs text-amber-200/60">حرکت‌ها: {fa(moves)}</div>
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
function Pipes({ done }: P) {
  const R = 4, C = 5;
  const [init] = useState(() => {
    const rs = rand(R), re = rand(R);
    let path: [number, number][] = [];
    const seen = new Set<string>();
    const dfs = (r: number, c: number): boolean => {
      seen.add(r + "," + c);
      path.push([r, c]);
      if (r === re && c === C - 1 && path.length >= 7) return true;
      const ds = [...DIRS].sort(() => Math.random() - 0.5);
      for (const d of ds) {
        const nr = r + d.dr, nc = c + d.dc;
        if (nr < 0 || nr >= R || nc < 0 || nc >= C || seen.has(nr + "," + nc)) continue;
        if (dfs(nr, nc)) return true;
      }
      path.pop();
      seen.delete(r + "," + c);
      return false;
    };
    if (!dfs(rs, 0)) path = Array.from({ length: C }, (_, i) => [rs, i] as [number, number]);
    const base = Array(R * C).fill(0).map(() => [5, 3, 7, 3, 5][rand(5)]);
    path.forEach(([r, c], i) => {
      let m = 0;
      const pr = i === 0 ? [r, c - 1] : path[i - 1];
      const nx = i === path.length - 1 ? [r, c + 1] : path[i + 1];
      for (const q of [pr, nx]) {
        const d = DIRS.find((d) => d.dr === q[0] - r && d.dc === q[1] - c)!;
        m |= d.b;
      }
      base[r * C + c] = m;
    });
    const rot = base.map(() => rand(4));
    if (rot.every((v, i) => rotM(base[i], v) === base[i])) rot[path[0][0] * C] = 1;
    return { base, rot, rs, re };
  });
  const [rot, setRot] = useState<number[]>(init.rot);
  const [win, setWin] = useState(false);
  const masks = init.base.map((b, i) => rotM(b, rot[i]));
  // flow
  const lit = new Set<number>();
  let reached = false;
  if (masks[init.rs * C] & 8) {
    const q = [init.rs * C];
    lit.add(init.rs * C);
    while (q.length) {
      const i = q.shift()!;
      const r = Math.floor(i / C), c = i % C;
      if (r === init.re && c === C - 1 && masks[i] & 2) reached = true;
      for (const d of DIRS) {
        if (!(masks[i] & d.b)) continue;
        const nr = r + d.dr, nc = c + d.dc;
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
      setTimeout(done, 700);
    }
  }, [reached, win, done]);
  const S = 64;
  return (
    <div dir="ltr" className="flex flex-col items-center">
      <svg viewBox={`-40 0 ${C * S + 80} ${R * S}`} className="w-full max-w-[460px]">
        <rect x={-40} y={init.rs * S + 8} width={38} height={S - 16} rx={8} fill="#5a2a18" />
        <text x={-21} y={init.rs * S + S / 2 + 6} textAnchor="middle" fontSize="18">🔥</text>
        <rect x={C * S + 2} y={init.re * S + 8} width={38} height={S - 16} rx={8} fill={reached ? "#e8f8ff" : "#2a3a4a"} />
        <text x={C * S + 21} y={init.re * S + S / 2 + 6} textAnchor="middle" fontSize="16">{reached ? "💨" : "⬚"}</text>
        {masks.map((_, i) => {
          const r = Math.floor(i / C), c = i % C;
          const on = lit.has(i);
          const col = on ? "#e8f4ff" : "#8a6a48";
          const b = init.base[i];
          return (
            <g key={i} onClick={() => { if (!win) { setRot((x) => x.map((v, j) => (j === i ? v + 1 : v))); sfx.click(); } }} className="cursor-pointer">
              <rect x={c * S + 2} y={r * S + 2} width={S - 4} height={S - 4} rx={8} fill={on ? "#2a4a5e" : "#221a14"} stroke="#4a3a2a" />
              <g style={{ transform: `translate(${c * S + S / 2}px,${r * S + S / 2}px) rotate(${rot[i] * 90}deg)`, transition: "transform 0.18s ease-out" }}>
                {DIRS.map((d) => (b & d.b ? <line key={d.b} x1={0} y1={0} x2={d.dc * S / 2} y2={d.dr * S / 2} stroke={col} strokeWidth={14} strokeLinecap="round" /> : null))}
                {DIRS.map((d) => (b & d.b ? <line key={"i" + d.b} x1={0} y1={0} x2={d.dc * S / 2} y2={d.dr * S / 2} stroke={on ? "#ffffff" : "#5a3a20"} strokeWidth={5} strokeLinecap="round" /> : null))}
                <circle r={9} fill={on ? "#bfe8ff" : "#6a4a2a"} />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------- Scale ---------------- */
function Scale({ done }: P) {
  const W = [2, 3, 1, 5, 2];
  const [on, setOn] = useState<boolean[]>(W.map(() => false));
  const [win, setWin] = useState(false);
  const sum = W.reduce((a, w, i) => a + (on[i] ? w : 0), 0);
  const tilt = Math.max(-18, Math.min(18, (sum - 9) * 3));
  const toggle = (i: number) => {
    if (win) return;
    const n = on.map((v, j) => (j === i ? !v : v));
    setOn(n);
    sfx.clank();
    if (W.reduce((a, w, j) => a + (n[j] ? w : 0), 0) === 9) {
      setWin(true);
      setTimeout(done, 800);
    }
  };
  return (
    <div dir="ltr" className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 400 220" className="w-full max-w-[420px]">
        <rect x={192} y={60} width={16} height={150} fill="#5a7896" />
        <rect x={150} y={200} width={100} height={14} rx={4} fill="#3a5a76" />
        <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "200px 60px", transition: "transform 0.5s cubic-bezier(.3,1.5,.5,1)" }}>
          <rect x={40} y={56} width={320} height={8} rx={4} fill="#cfeaff" />
          <line x1={70} y1={60} x2={70} y2={120} stroke="#9fc8e8" strokeWidth={2} />
          <line x1={330} y1={60} x2={330} y2={120} stroke="#9fc8e8" strokeWidth={2} />
          <path d="M30 120 H110 L95 140 H45Z" fill="#7aa8d0" />
          <path d="M290 120 H370 L355 140 H305Z" fill="#7aa8d0" />
          <rect x={52} y={92} width={36} height={28} rx={4} fill="#2a4a6a" stroke="#bff0ff" />
          <text x={70} y={112} textAnchor="middle" fill="#fff" fontSize="16" fontWeight="bold">{fa(9)}</text>
          {(() => {
            let x = 296;
            return W.map((w, i) => {
              if (!on[i]) return null;
              const el = <rect key={i} x={x} y={120 - 8 - w * 3} width={12} height={8 + w * 3} rx={2} fill="#d9e8f8" stroke="#5a7896" />;
              x += 15;
              return el;
            });
          })()}
        </g>
        <circle cx={200} cy={60} r={8} fill="#d9a441" />
      </svg>
      <div className={`text-lg font-bold ${sum === 9 ? "text-emerald-300" : "text-sky-200"}`}>
        چپ: {fa(9)} — راست: {fa(sum)}
      </div>
      <div className="flex gap-2 flex-wrap justify-center">
        {W.map((w, i) => (
          <button key={i} onClick={() => toggle(i)} className={`w-14 h-14 rounded-xl border-2 font-black text-xl transition-all active:scale-90 ${on[i] ? "bg-sky-300/30 border-sky-200 text-white -translate-y-1" : "bg-black/30 border-sky-900 text-sky-200"}`}>
            {fa(w)}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Light path ---------------- */
function LightPath({ done }: P) {
  const N = 5;
  const target = [4, 1];
  const [m, setM] = useState<Record<string, "/" | "\\">>({ "0,3": "/", "2,3": "\\", "2,1": "\\", "1,4": "/", "3,2": "\\", "4,3": "/", "3,0": "/", "1,1": "\\" });
  const [win, setWin] = useState(false);
  let r = 0, c = -1, dr = 0, dc = 1;
  const S = 60;
  const pts: [number, number][] = [[-20, S / 2]];
  let hit = false;
  for (let k = 0; k < 40; k++) {
    r += dr; c += dc;
    if (r < 0 || r >= N || c < 0 || c >= N) { pts.push([c * S + S / 2 - dc * S / 2, r * S + S / 2 - dr * S / 2]); break; }
    pts.push([c * S + S / 2, r * S + S / 2]);
    if (r === target[0] && c === target[1]) { hit = true; break; }
    const mm = m[r + "," + c];
    if (mm === "/") [dr, dc] = [-dc, -dr];
    else if (mm === "\\") [dr, dc] = [dc, dr];
  }
  useEffect(() => {
    if (hit && !win) { setWin(true); setTimeout(done, 700); }
  }, [hit, win, done]);
  return (
    <div dir="ltr" className="flex flex-col items-center">
      <svg viewBox={`-30 0 ${N * S + 40} ${N * S}`} className="w-full max-w-[400px]">
        {Array.from({ length: N * N }, (_, i) => (
          <rect key={i} x={(i % N) * S + 2} y={Math.floor(i / N) * S + 2} width={S - 4} height={S - 4} rx={6} fill="#1e1830" stroke="#3a2f50" />
        ))}
        <circle cx={-14} cy={S / 2} r={10} fill="#ffcf7a" />
        <polygon points={`${target[1] * S + S / 2},${target[0] * S + 12} ${target[1] * S + S - 14},${target[0] * S + S / 2} ${target[1] * S + S / 2},${target[0] * S + S - 12} ${target[1] * S + 14},${target[0] * S + S / 2}`} fill={hit ? "#fff6d0" : "#7a5aa8"} stroke="#d6a8ff" strokeWidth={2} style={{ filter: hit ? "drop-shadow(0 0 10px #ffcf7a)" : "none" }} />
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#ffcf7a" strokeWidth={9} strokeLinejoin="round" opacity={0.35} />
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#fff3c8" strokeWidth={3} strokeLinejoin="round" />
        {Object.entries(m).map(([k, v]) => {
          const [rr, cc] = k.split(",").map(Number);
          return (
            <g key={k} onClick={() => { if (!win) { setM((o) => ({ ...o, [k]: o[k] === "/" ? "\\" : "/" })); sfx.click(); } }} className="cursor-pointer">
              <rect x={cc * S + 4} y={rr * S + 4} width={S - 8} height={S - 8} rx={6} fill="rgba(214,168,255,0.12)" />
              <g style={{ transform: `translate(${cc * S + S / 2}px,${rr * S + S / 2}px) rotate(${v === "/" ? -45 : 45}deg)`, transition: "transform 0.2s" }}>
                <rect x={-22} y={-4} width={44} height={8} rx={3} fill="#cfe8ff" stroke="#5a7aa8" />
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
  const PADS = [
    { s: "◆", c: "#ff7a6a" },
    { s: "●", c: "#7ad0ff" },
    { s: "▲", c: "#ffd27a" },
    { s: "✦", c: "#c49aff" },
  ];
  const [seq, setSeq] = useState<number[]>(() => [rand(4), rand(4), rand(4)]);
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
      if (i >= seq.length) { setPhase("input"); setIdx(0); return; }
      const v = seq[i];
      setLit(v);
      sfx.note(v);
      timers.push(window.setTimeout(() => setLit(-1), 380));
      i++;
      timers.push(window.setTimeout(run, 600));
    };
    timers.push(window.setTimeout(run, 800));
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
      setTimeout(() => { setBad(false); setPhase("show"); }, 700);
      return;
    }
    if (idx + 1 === seq.length) {
      if (seq.length >= 5) { setWin(true); setTimeout(done, 600); }
      else setTimeout(() => { setSeq((s) => [...s, rand(4)]); setPhase("show"); }, 600);
    } else setIdx(idx + 1);
  };
  return (
    <div dir="ltr" className={`flex flex-col items-center gap-3 ${bad ? "shake" : ""}`}>
      <div className="text-sm text-violet-200/80">{phase === "show" ? "گوش کن و ببین..." : `تکرار کن: ${fa(idx)}/${fa(seq.length)}`} — دور {fa(seq.length - 2)}/{fa(3)}</div>
      <div className="grid grid-cols-2 gap-3 w-64 max-w-full">
        {PADS.map((p, i) => (
          <button key={i} onClick={() => press(i)} className="aspect-square rounded-2xl text-5xl font-black transition-all duration-100 active:scale-95 border-2"
            style={{ background: lit === i ? p.c : "#1a1428", color: lit === i ? "#1a1428" : p.c, borderColor: p.c, boxShadow: lit === i ? `0 0 40px ${p.c}` : "inset 0 0 20px rgba(0,0,0,0.5)" }}>
            {p.s}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Order (breath) ---------------- */
function Order({ done }: P) {
  const [arr, setArr] = useState<number[]>(() => {
    let a: number[];
    do a = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
    while (a.every((v, i) => v === i));
    return a;
  });
  const [sel, setSel] = useState(-1);
  const [win, setWin] = useState(false);
  const click = (i: number) => {
    if (win) return;
    if (sel < 0) { setSel(i); sfx.click(); return; }
    const a = [...arr];
    [a[sel], a[i]] = [a[i], a[sel]];
    setArr(a);
    setSel(-1);
    sfx.tick();
    if (a.every((v, j) => v === j)) { setWin(true); setTimeout(done, 600); }
  };
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-sm text-violet-200/80">از راست به چپ: از تهی تا پُر — یک دمِ کامل ←</div>
      <div className="flex gap-2">
        {arr.map((v, i) => (
          <button key={i} onClick={() => click(i)} className={`w-14 h-20 rounded-xl border-2 flex items-center justify-center transition-all ${sel === i ? "border-amber-300 -translate-y-2 bg-amber-200/10" : v === i && win ? "border-emerald-300" : "border-violet-400/50 bg-black/30"}`}>
            <svg viewBox="0 0 40 40" className="w-10 h-10">
              <circle cx="20" cy="20" r="16" fill="#1a1428" stroke="#d6a8ff" strokeWidth="2" />
              <clipPath id={`c${i}`}><rect x="0" y={36 - v * 8} width="40" height="40" /></clipPath>
              <circle cx="20" cy="20" r="15" fill="#d6a8ff" clipPath={`url(#c${i})`} />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Pulse ---------------- */
function Pulse({ done }: P) {
  const [angle, setAngle] = useState(0);
  const [streak, setStreak] = useState(0);
  const [zone, setZone] = useState({ c: 25, w: 34 });
  const [flash, setFlash] = useState<"" | "ok" | "bad">("");
  const st = useRef({ t: 0, speed: 1.6, angle: 0, streak: 0, zone: { c: 25, w: 34 }, win: false });
  useEffect(() => {
    let raf = 0, last = performance.now();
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
      if (s.streak >= 3) { s.win = true; setStreak(3); setTimeout(done, 500); return; }
      s.speed += 0.35;
      s.zone = { c: -55 + Math.random() * 110, w: Math.max(18, s.zone.w - 7) };
    } else {
      s.streak = 0;
      sfx.fail();
      setFlash("bad");
      s.speed = 1.6;
      s.zone = { c: -50 + Math.random() * 100, w: 34 };
    }
    setStreak(s.streak);
    setZone(s.zone);
    setTimeout(() => setFlash(""), 250);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "Enter" || e.code === "KeyE") { e.preventDefault(); tap(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number) => [150 + Math.sin((a * Math.PI) / 180) * r, 170 - Math.cos((a * Math.PI) / 180) * r];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  return (
    <div dir="ltr" className={`flex flex-col items-center gap-3 ${flash === "bad" ? "shake" : ""}`}>
      <svg viewBox="0 0 300 190" className="w-full max-w-[380px]" onPointerDown={tap}>
        <path d={arc(-75, 75, 120)} stroke="#2a2040" strokeWidth={26} fill="none" />
        <path d={arc(zone.c - zone.w / 2, zone.c + zone.w / 2, 120)} stroke={flash === "ok" ? "#7fffa0" : "#ffcf7a"} strokeWidth={26} fill="none" style={{ filter: "drop-shadow(0 0 8px #ffcf7a)" }} />
        {Array.from({ length: 11 }, (_, i) => -75 + i * 15).map((a) => (
          <path key={a} d={arc(a - 0.6, a + 0.6, 136)} stroke="#6a5a88" strokeWidth={8} fill="none" />
        ))}
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "150px 170px" }}>
          <line x1={150} y1={170} x2={150} y2={40} stroke={flash === "bad" ? "#ff6a4a" : "#fff3d8"} strokeWidth={4} strokeLinecap="round" />
        </g>
        <circle cx={150} cy={170} r={10} fill="#d9a441" />
      </svg>
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`w-5 h-5 rounded-full border-2 ${i < streak ? "bg-amber-300 border-amber-200 shadow-[0_0_12px_#ffcf7a]" : "border-amber-200/40"}`} />
        ))}
      </div>
      <button onPointerDown={tap} className="btn">لمس (فاصله)</button>
    </div>
  );
}

/* ---------------- Mirror sun ---------------- */
function Mirror({ done }: P) {
  const R = 4, H = 3;
  const [left] = useState(() => {
    let l: boolean[];
    do l = Array.from({ length: R * H }, () => Math.random() > 0.5);
    while (l.filter(Boolean).length < 4);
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
    if (n.every((v, j) => v === goal(Math.floor(j / H), j % H))) { setWin(true); setTimeout(done, 700); }
  };
  const S = 50;
  return (
    <div dir="ltr" className="flex flex-col items-center">
      <svg viewBox={`0 0 ${H * 2 * S + 10} ${R * S}`} className="w-full max-w-[380px]">
        <defs>
          <radialGradient id="sunbg"><stop offset="0%" stopColor="#ffcf7a" stopOpacity="0.35" /><stop offset="100%" stopColor="#ffcf7a" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={H * S + 5} cy={R * S / 2} r={R * S * 0.62} fill="url(#sunbg)" />
        {left.map((on, i) => (
          <rect key={"l" + i} x={(i % H) * S + 3} y={Math.floor(i / H) * S + 3} width={S - 6} height={S - 6} rx={8} fill={on ? "#ffd27a" : "#2a1e14"} style={{ filter: on ? "drop-shadow(0 0 6px #ffb347)" : "none" }} />
        ))}
        <line x1={H * S + 5} y1={0} x2={H * S + 5} y2={R * S} stroke="#fff3c8" strokeDasharray="4 4" />
        {right.map((on, i) => (
          <rect key={"r" + i} onClick={() => toggle(i)} className="cursor-pointer" x={H * S + 10 + (i % H) * S + 3} y={Math.floor(i / H) * S + 3} width={S - 6} height={S - 6} rx={8}
            fill={on ? "#ffd27a" : "#14100c"} stroke="#6a5030" style={{ filter: on ? "drop-shadow(0 0 6px #ffb347)" : "none", transition: "fill 0.15s" }} />
        ))}
      </svg>
    </div>
  );
}

/* ---------------- Shell ---------------- */
const META: Record<PuzzleId, { title: string; hint: string }> = {
  gears3: { title: "سه چرخ، یک قفل", hint: "هر چرخ، همسایه‌هایش را هم می‌چرخاند. همه را به هم‌آهنگی (صفر) برسان." },
  gears4: { title: "وزنه‌ها بی‌تعادل‌اند", hint: "چهار چرخِ کوپل‌شده. نشانه‌ها را رو به بالا (صفر) هم‌تراز کن." },
  lightsOff: { title: "نقشِ یخ — شیرها", hint: "هر شیر خودش و چهار همسایه‌اش را برمی‌گرداند. همه را خاموش کن." },
  lightsOn: { title: "ترک‌های یخ", hint: "هر ضربه، ترک را به همسایه‌ها می‌برد. همهٔ خانه‌ها را روشن کن." },
  pipes: { title: "بخار", hint: "لوله‌ها را بچرخان تا بخار از کوره به دریچه برسد." },
  scale: { title: "ترازوی یخی", hint: "وزنه‌ها را در کفهٔ راست بگذار تا با کفهٔ چپ (۹) برابر شود." },
  lightpath: { title: "راهِ نور", hint: "آینه‌ها را بچرخان تا پرتو به بلور برسد." },
  echo: { title: "چهار پرده — پژواک", hint: "دنبالهٔ نشانه‌ها را پس از نمایش، تکرار کن." },
  order: { title: "ترتیبِ نفس", hint: "دو نشانه را پشتِ هم لمس کن تا جابه‌جا شوند." },
  pulse: { title: "ضربانِ گمشده", hint: "سوزن را سه بار پشتِ سرِ هم در ناحیهٔ روشن لمس کن." },
  mirror: { title: "خورشید نیمه است", hint: "نیمهٔ تاریک را آینهٔ نیمهٔ روشن کن." },
};

export function PuzzleModal({ id, onSolve, onClose }: { id: PuzzleId; onSolve: () => void; onClose: () => void }) {
  const [solved, setSolved] = useState(false);
  const doneRef = useRef(false);
  const done = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setSolved(true);
    sfx.solve();
    setTimeout(onSolve, 1100);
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
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-3" onPointerDown={(e) => e.stopPropagation()}>
      <div className="panel pop w-full max-w-lg p-4 sm:p-6 relative max-h-full overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div>
            <div className="text-xs text-amber-300/70 tracking-wider">قفل</div>
            <h2 className="text-xl sm:text-2xl font-black text-amber-100">{meta.title}</h2>
          </div>
          <button onClick={onClose} className="btn btn-ghost !px-3 !py-1 text-sm">ترک ✕</button>
        </div>
        <p className="text-sm text-amber-100/70 mb-4 leading-7">{meta.hint}</p>
        <div className={solved ? "opacity-60 pointer-events-none transition-opacity" : ""}>{body}</div>
        {solved && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="pop text-3xl sm:text-4xl font-black text-emerald-200 title-glow bg-black/60 px-6 py-3 rounded-2xl border-2 border-emerald-300/60">گشوده شد! ✦</div>
          </div>
        )}
      </div>
    </div>
  );
}
