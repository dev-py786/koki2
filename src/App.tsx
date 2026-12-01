import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isMuted, setMuted, sfx, unlockAudio } from "./game/audio";
import { Game, type Hud } from "./game/engine";
import { LEVELS, MEMORIES, TRUTH, type Obj, type PuzzleId } from "./game/levels";
import {
  clearSave,
  fa,
  loadBestScore,
  loadSave,
  saveBestScore,
} from "./game/storage";
import { PuzzleModal } from "./puzzles/Puzzles";

type Screen = "menu" | "game" | "credits" | "howto";
type Ending = null | "cine" | "menu" | "watch" | "credits";

const CH_NAMES = LEVELS.map((f) => f().name);
const CH_GOALS = LEVELS.map((f) => f().goal);
const END_LINES = [
  { t: 0.8, s: "کلیدِ کوک در دستانِ کوچکت می‌چرخد..." },
  { t: 3.4, s: "خورشیدِ یخ‌زده دوباره جان می‌گیرد و برفِ بام‌ها آب می‌شود." },
  { t: 6.2, s: "ربات‌های شهر یکی‌یکی بیدار می‌شوند و به سوی نور قدم برمی‌دارند..." },
  { t: 9.6, s: "تپشِ سینه‌ات آرام می‌گیرد؛ آخرین کوک وظیفه‌اش را به پایان رسانده است." },
  { t: 13.0, s: "خورشید دوباره می‌چرخد؛ برای شهری که صبح را از یاد برده بود." },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);

  const [screen, setScreen] = useState<Screen>("menu");
  const [hud, setHud] = useState<Hud | null>(null);
  const [puzzle, setPuzzle] = useState<Obj | null>(null);
  const [paused, setPaused] = useState(false);
  const [memory, setMemory] = useState<number | null>(null);
  const [truth, setTruth] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [chDone, setChDone] = useState<{ chapter: number; bonus: number; time: number } | null>(null);
  const [ending, setEnding] = useState<Ending>(null);
  const [endT, setEndT] = useState(0);
  const [intro, setIntro] = useState<number | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [muted, setMutedS] = useState(isMuted());
  const [hasSave, setHasSave] = useState(() => !!loadSave());
  const [bestScore, setBestScore] = useState(() => loadBestScore());
  const [flashLife, setFlashLife] = useState(0);

  const st = useRef({ puzzle, paused, memory, truth, gameOver, chDone, ending, intro, screen });
  st.current = { puzzle, paused, memory, truth, gameOver, chDone, ending, intro, screen };

  const showToast = useCallback((text: string) => setToast({ id: Date.now() + Math.random(), text }), []);

  const showIntro = useCallback((i: number) => {
    setIntro(i);
    window.setTimeout(() => setIntro((v) => (v === i ? null : v)), 2700);
  }, []);

  const syncBest = useCallback((score: number) => {
    setBestScore(saveBestScore(score));
  }, []);

  // Sync document.body.dataset.state
  useEffect(() => {
    if (gameOver || chDone || ending === "menu") {
      document.body.dataset.state = "gameover";
    } else if (paused || puzzle || memory !== null || truth || intro !== null) {
      document.body.dataset.state = "paused";
    } else if (screen === "game") {
      document.body.dataset.state = "playing";
    } else {
      document.body.dataset.state = "title";
    }
  }, [screen, paused, puzzle, memory, truth, gameOver, chDone, ending, intro]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = new Game(canvas, {
      hud: (h) => setHud({ ...h, memories: [...h.memories] }),
      interact: (o) => {
        if (o.kind === "puzzle") setPuzzle(o);
        else if (o.kind === "seal") setTruth(true);
      },
      toast: showToast,
      memory: (id) => setMemory(id),
      died: (lives) => {
        showToast(`تپش خاموش شد و از جای امن بیدار شدی. ${fa(lives)} کوکِ یدک مانده.`);
        setFlashLife((x) => x + 1);
      },
      gameOver: () => {
        setGameOver(true);
        sfx.fail();
        const g2 = gameRef.current!;
        syncBest(g2.run.score);
      },
      chapterDone: (info) => {
        const g2 = gameRef.current!;
        syncBest(g2.run.score);
        setChDone(info);
      },
      ending: () => {
        const g2 = gameRef.current!;
        syncBest(g2.run.score);
        setEnding("cine");
        setEndT(0);
        clearSave();
        setHasSave(false);
      },
      pauseToggle: () => {
        const s = st.current;
        if (s.puzzle) {
          setPuzzle(null);
          return;
        }
        if (s.memory !== null || s.truth) {
          setMemory(null);
          setTruth(false);
          return;
        }
        if (s.gameOver || s.chDone || s.ending || s.intro !== null) return;
        setPaused((p) => !p);
      },
    });
    gameRef.current = g;

    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    // Support ?autostart=1 and optional ?puzzle=<id> for automated checks
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      setScreen("game");
      g.newGame();
      document.body.dataset.state = "playing";
    }
    const p = params.get("puzzle") as PuzzleId | null;
    if (p) {
      setScreen("game");
      g.newGame();
      setPuzzle({ id: "preview", kind: "puzzle", x: 0, y: 0, w: 0, h: 0, puzzle: p });
    }

    return () => {
      g.destroy();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [showToast, syncBest]);

  // Engine pause sync (pauses cleanly during chapter intro banner & modals)
  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    const isPaused = !!(paused || puzzle || memory !== null || truth || chDone || gameOver || intro !== null);
    g.paused = isPaused;
    if (isPaused) g.clearInputs();
  }, [paused, puzzle, memory, truth, chDone, gameOver, intro]);

  // Ending timeline
  useEffect(() => {
    if (ending !== "cine") return;
    const start = performance.now();
    const id = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      setEndT(t);
      if (t > 16.5) {
        clearInterval(id);
        setEnding("menu");
        const g = gameRef.current!;
        syncBest(g.run.score);
      }
    }, 100);
    return () => clearInterval(id);
  }, [ending, syncBest]);

  const resetOverlays = () => {
    setPuzzle(null);
    setPaused(false);
    setMemory(null);
    setTruth(false);
    setGameOver(false);
    setChDone(null);
    setEnding(null);
    setIntro(null);
    setHud(null);
  };

  const startNew = useCallback(() => {
    resetOverlays();
    setScreen("game");
    document.body.dataset.state = "playing";
    gameRef.current?.newGame();
    (document.activeElement as HTMLElement | null)?.blur?.();
    showIntro(0);
  }, [showIntro]);

  const continueGame = useCallback(() => {
    const s = loadSave();
    if (!s) {
      startNew();
      return;
    }
    resetOverlays();
    setScreen("game");
    document.body.dataset.state = "playing";
    gameRef.current?.continueGame(s);
    (document.activeElement as HTMLElement | null)?.blur?.();
    showIntro(s.run.chapter);
  }, [showIntro, startNew]);

  const restartChapter = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    resetOverlays();
    document.body.dataset.state = "playing";
    g.restartChapter();
    (document.activeElement as HTMLElement | null)?.blur?.();
    showIntro(g.chIdx);
  }, [showIntro]);

  const toMenu = () => {
    const g = gameRef.current;
    if (g) syncBest(g.run.score);
    resetOverlays();
    g?.loadMenu();
    setScreen("menu");
    setHasSave(!!loadSave());
  };

  const nextChapter = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    setChDone(null);
    const nextIdx = g.chIdx + 1;
    g.nextChapter();
    showIntro(nextIdx);
  }, [showIntro]);

  const toggleMute = useCallback(() => {
    setMutedS((prev) => {
      const next = !prev;
      setMuted(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts for title & overlays
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const s = st.current;
      if (e.code === "KeyM") {
        e.preventDefault();
        toggleMute();
        return;
      }
      if (s.intro !== null) return;
      if (s.gameOver && (e.code === "KeyR" || e.code === "Enter")) {
        e.preventDefault();
        restartChapter();
      } else if (s.chDone && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        nextChapter();
      } else if ((s.memory !== null || s.truth) && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        setMemory(null);
        setTruth(false);
      } else if (s.screen === "menu" && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        if (hasSave) continueGame();
        else startNew();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [continueGame, hasSave, nextChapter, restartChapter, startNew, toggleMute]);

  const setTouchKey = useCallback((key: keyof Game["touch"], v: boolean) => {
    const g = gameRef.current;
    if (g) g.touch[key] = v;
  }, []);

  const playing = screen === "game" && !ending;
  const energy = hud?.energy ?? 100;

  return (
    <main className="relative w-full h-dvh overflow-hidden bg-[#060913] vignette select-none">
      {/* Isolated Canvas Mount */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} data-testid="game-canvas" className="block w-full h-full" />
      </div>

      {/* ---------- TITLE SCREEN (Fits Android landscape & desktop without clipping) ---------- */}
      {screen === "menu" && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between items-center p-3 sm:p-5 bg-gradient-to-b from-[#060913]/55 via-[#060913]/15 to-[#060913]/82">
          <div className="w-full flex items-center justify-between gap-2 shrink-0">
            {bestScore > 0 ? (
              <div className="hud-cluster px-3 py-1 text-xs sm:text-sm text-amber-200 tabular-nums">
                بیشترین امتیاز: <b className="text-amber-50">{fa(bestScore)}</b>
              </div>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "روشن کردن صدا" : "خاموش کردن صدا"}
              className="touch-btn w-10 h-10 sm:w-11 sm:h-11 cursor-pointer"
            >
              <SoundIcon muted={muted} />
            </button>
          </div>

          <div className="relative text-center max-w-xl w-full fade-up flex flex-col items-center justify-center min-h-0 px-4 py-2 sm:py-4 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(8,10,20,0.68)_0%,rgba(8,10,20,0.28)_58%,transparent_80%)]">
            <img
              src="/sprites/astrolabe_crest.png"
              alt=""
              aria-hidden="true"
              className="w-14 h-14 [@media(min-height:520px)]:w-24 [@media(min-height:520px)]:h-24 object-contain mb-1 spin-slow drop-shadow-[0_0_24px_rgba(255,179,71,0.45)]"
            />

            <h1 className="font-display text-4xl [@media(min-height:520px)]:text-6xl md:text-7xl text-amber-100 leading-none tracking-wide drop-shadow-[0_6px_24px_rgba(0,0,0,0.92)]">
              آخرین کوک
            </h1>
            <div className="text-amber-300/85 tracking-[0.3em] text-[10px] [@media(min-height:520px)]:text-xs mt-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              THE LAST WIND
            </div>

            <div className="mt-3 [@media(min-height:520px)]:mt-6 flex flex-col items-center gap-2">
              {hasSave ? (
                <button
                  type="button"
                  data-start="true"
                  className="btn w-60 [@media(min-height:520px)]:w-72 text-base [@media(min-height:520px)]:text-lg"
                  onClick={continueGame}
                >
                  ادامه از جای امن
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  className="btn w-60 [@media(min-height:520px)]:w-72 text-base [@media(min-height:520px)]:text-lg"
                  onClick={startNew}
                >
                  شروعِ بازی
                </button>
              )}

              <div className="flex gap-2 flex-wrap justify-center">
                {hasSave && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={startNew}>
                    شروعِ تازه
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScreen("howto")}>
                  راهنما
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScreen("credits")}>
                  سازندگان
                </button>
              </div>
            </div>
          </div>

          <div className="text-[11px] sm:text-xs text-amber-100/65 text-center shrink-0">
            کنترل لمسی: چپ و راست · بالا و پرش · تعامل
          </div>
        </div>
      )}

      {screen === "howto" && (
        <Modal onClose={() => setScreen("menu")} title="راهنما">
          <ul className="space-y-2.5 text-xs sm:text-sm leading-6 text-amber-50/90">
            <li>
              <b className="text-amber-200">تپش (انرژی کوک):</b> هر حرکت و پرش از کوکِ تو کم می‌کند. ایستادن آرام تپش را برمی‌گرداند و کنارِ <b>بشکهٔ گرم</b> یا <b>چرخ‌دندهٔ ذخیره</b> تند پر می‌شود.
            </li>
            <li>
              <b className="text-amber-200">روغن:</b> قطره‌های روغن را بردار و برای آزاد کردنِ چرخ‌دنده‌های خشک، بیدار کردنِ ربات‌های یخ‌زده و گرم کردنِ مفاصل کنار بشکه به کار ببر. داشتنِ ۲ روغن هنگام خاموشیِ تپش جانت را نجات می‌دهد.
            </li>
            <li>
              <b className="text-amber-200">پرنده‌های یخی:</b> اگر از بالا روی آن‌ها بپری خاموش می‌شوند و به بالا جهش می‌کنی.
            </li>
            <li>
              <b className="text-violet-200">پاره‌های خاطره:</b> پس از گشودنِ قفلِ اصلی هر فصل ظاهر می‌شوند و برای چرخاندنِ کلیدِ خورشید لازم‌اند.
            </li>
            <li>
              <b className="text-amber-200">کنترل بازی:</b> در سمت چپ برای حرکت به چپ و راست، و در سمت راست دکمهٔ بالا و پرش (همراه با بالارفتن از نردبان) و دکمهٔ تعامل (هنگام نزدیک شدن به دستگاه‌ها فعال می‌شود) قرار دارند.
            </li>
          </ul>
        </Modal>
      )}

      {(screen === "credits" || ending === "credits") && (
        <Modal onClose={() => (ending === "credits" ? setEnding("menu") : setScreen("menu"))} title="سازندگان">
          <div className="text-center space-y-3 text-amber-50/85 leading-8">
            <p>
              <b className="text-amber-200">آخرین کوک</b>: بازیِ معمایی و سکویی دربارهٔ رباتی کوکی و خورشیدی که از حرکت ایستاد.
            </p>
            <p>گرافیک، انیمیشن و صدا: تمام‌روندی با Canvas2D و WebAudio</p>
            <p className="text-amber-300/85 pt-2">«با دستِ خودش ساخت.»</p>
          </div>
        </Modal>
      )}

      {/* ---------- HUD (WORLD-MATCHED, LOW OCCLUSION) ---------- */}
      {playing && hud && intro === null && (
        <div className="absolute inset-x-0 top-0 z-20 p-2.5 sm:p-3 flex items-start justify-between gap-2 pointer-events-none">
          {/* Top-right main cluster (RTL start): Chapter + Score + Energy + Resources */}
          <div className="hud-cluster px-3 py-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-4 text-xs font-bold">
              <span className="text-amber-200/90">
                فصل {fa(hud.chapter + 1)} · {CH_NAMES[hud.chapter]}
              </span>
              <span className="text-amber-100 tabular-nums">
                امتیاز: {fa(Math.round(hud.score))}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`inline-flex ${hud.low ? "heart" : ""}`}>
                <HeartGearIcon low={hud.low} />
              </span>
              <div className="relative w-36 sm:w-44 h-6 shrink-0">
                <div
                  className="absolute rounded-full overflow-hidden bg-[#120d18]"
                  style={{ left: "12.5%", right: "12.5%", top: "24%", bottom: "24%" }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, energy))}%`,
                      background: hud.low
                        ? "linear-gradient(90deg,#e03025,#ff7a52)"
                        : "linear-gradient(90deg,#e67e22,#ffd27a)",
                      boxShadow: hud.low
                        ? "0 0 8px rgba(255,74,58,0.85)"
                        : "0 0 8px rgba(255,195,90,0.75)",
                    }}
                  />
                </div>
                <img
                  src="/sprites/hud_bar_frame.png"
                  alt=""
                  aria-hidden="true"
                  className="relative z-10 w-full h-full object-fill pointer-events-none"
                />
              </div>
              <span className="text-xs font-bold tabular-nums text-amber-100 w-7 text-left">
                {fa(Math.round(energy))}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs sm:text-sm">
              <span title="روغن" className="flex items-center gap-1 text-amber-200 tabular-nums">
                <img src="/sprites/oil_drop.png" alt="" aria-hidden="true" className="w-4 h-5 object-contain" />
                {fa(hud.oil)}
              </span>
              <span title="خاطره‌ها" className="flex items-center gap-1">
                {[1, 2, 3, 4].map((m) => (
                  <img
                    key={m}
                    src="/sprites/memory_shard.png"
                    alt=""
                    aria-hidden="true"
                    className={`w-4 h-4 object-contain transition-opacity ${
                      hud.memories.includes(m) ? "opacity-100 drop-shadow-[0_0_6px_rgba(214,168,255,0.9)]" : "opacity-20 grayscale"
                    }`}
                  />
                ))}
              </span>
              <span key={flashLife} title="کوک‌های یدک" className={`flex items-center gap-1 ${flashLife ? "shake" : ""}`}>
                {[0, 1, 2].map((i) => (
                  <KeyIcon key={i} active={i < hud.lives} />
                ))}
              </span>
            </div>
          </div>

          {/* Top-left cluster (RTL end): Pause ONLY */}
          <div className="flex items-center">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setPaused(true);
              }}
              aria-label="توقف"
              className="pointer-events-auto touch-btn w-12 h-12 cursor-pointer"
            >
              <img src="/sprites/touch_pause.png" alt="" aria-hidden="true" className="w-full h-full object-contain pointer-events-none" />
            </button>
          </div>
        </div>
      )}

      {toast && screen === "game" && !ending && (
        <div key={toast.id} className="toast absolute left-1/2 top-24 sm:top-20 z-30 pointer-events-none w-[min(92vw,540px)]">
          <div className="hud-cluster px-4 py-3 text-center text-sm sm:text-base leading-7 text-amber-50">
            {toast.text}
          </div>
        </div>
      )}

      {/* ---------- CHAPTER INTRO BANNER (Highest Z-order, pauses gameplay until gone) ---------- */}
      {intro !== null && playing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913]/72 backdrop-blur-sm pointer-events-auto px-4">
          <div className="text-center fade-up hud-cluster px-8 py-5 max-w-lg">
            <div className="text-amber-300/85 text-sm">فصل {fa(intro + 1)}</div>
            <div className="font-display text-4xl sm:text-6xl text-amber-100 my-1.5">{CH_NAMES[intro]}</div>
            <div className="text-amber-50/85 text-sm sm:text-base">{CH_GOALS[intro]}</div>
          </div>
        </div>
      )}

      {/* ---------- ANDROID / MOBILE TOUCH CONTROLS ---------- */}
      {playing && intro === null && !puzzle && !paused && !gameOver && !chDone && memory === null && !truth && (
        <div
          dir="ltr"
          className="absolute inset-x-0 bottom-0 z-20 flex justify-between items-end px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] pointer-events-none"
        >
          {/* Left: Left & Right movement buttons ONLY */}
          <div className="flex items-end gap-3 pointer-events-auto">
            <TouchBtn src="/sprites/touch_left.png" aria="چپ" k="left" set={setTouchKey} className="w-16 h-16 sm:w-18 sm:h-18" />
            <TouchBtn src="/sprites/touch_right.png" aria="راست" k="right" set={setTouchKey} className="w-16 h-16 sm:w-18 sm:h-18" />
          </div>

          {/* Right: Interact (active ONLY near interactables) + Up/Jump */}
          <div className="flex items-end gap-3 pointer-events-auto">
            <TouchBtn
              src="/sprites/touch_interact.png"
              caption="تعامل"
              aria="تعامل"
              k="interact"
              set={setTouchKey}
              disabled={!hud?.prompt}
              className={`w-16 h-16 sm:w-18 sm:h-18 transition-all ${
                hud?.prompt
                  ? "brightness-125 drop-shadow-[0_0_20px_rgba(255,195,90,0.92)] scale-105"
                  : "opacity-45 grayscale-[65%] bg-[#090d1a]/55 rounded-full pointer-events-none"
              }`}
            />
            <TouchBtn
              src="/sprites/touch_up.png"
              aria="بالا و پرش"
              k="up"
              set={setTouchKey}
              className="w-18 h-18 sm:w-20 sm:h-20"
            />
          </div>
        </div>
      )}

      {/* ---------- OVERLAYS ---------- */}
      {puzzle && puzzle.puzzle && (
        <PuzzleModal
          key={puzzle.id}
          id={puzzle.puzzle}
          onClose={() => setPuzzle(null)}
          onSolve={() => {
            gameRef.current?.solve(puzzle);
            setPuzzle(null);
          }}
        />
      )}

      {paused && playing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-4">
          <div className="panel pop p-3.5 sm:p-6 w-full max-w-sm max-h-[94dvh] overflow-y-auto text-center">
            <h2 className="text-xl sm:text-3xl font-black text-amber-100 mb-0.5">توقف</h2>
            <p className="text-amber-200/70 text-xs sm:text-sm mb-2.5 sm:mb-4">چرخ‌ها لحظه‌ای نفس می‌کشند.</p>
            <div className="flex flex-col gap-1.5 sm:gap-2.5">
              <button type="button" className="btn py-2 sm:py-3 text-sm sm:text-base" onClick={() => setPaused(false)}>
                ادامه
              </button>
              <button
                type="button"
                className="btn btn-ghost py-2 sm:py-3 text-sm sm:text-base flex items-center justify-center gap-2"
                onClick={toggleMute}
              >
                <span className="w-5 h-5 sm:w-6 sm:h-6 inline-flex shrink-0">
                  <SoundIcon muted={muted} />
                </span>
                <span>{muted ? "صدا: خاموش" : "صدا: روشن"}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost py-2 sm:py-3 text-sm sm:text-base"
                onClick={() => {
                  setPaused(false);
                  gameRef.current?.returnToSafe();
                }}
              >
                بازگشت به جای امن
              </button>
              <button type="button" className="btn btn-ghost py-2 sm:py-3 text-sm sm:text-base" onClick={restartChapter}>
                شروعِ دوبارهٔ فصل
              </button>
              <button type="button" className="btn btn-ghost py-2 sm:py-3 text-sm sm:text-base" onClick={toMenu}>
                منوی اصلی
              </button>
            </div>
          </div>
        </div>
      )}

      {memory !== null && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/85 p-4"
          onClick={() => setMemory(null)}
        >
          <div
            className="panel pop p-5 sm:p-7 w-full max-w-md text-center"
            style={{ borderColor: "#d6a8ff88" }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src="/sprites/memory_shard.png"
              alt=""
              aria-hidden="true"
              className="w-14 h-14 object-contain mx-auto mb-2 drop-shadow-[0_0_16px_rgba(214,168,255,0.75)]"
            />
            <div className="text-violet-300/80 text-sm">
              {memory === 5 ? "پارهٔ پنهان" : `پارهٔ خاطره ${fa(memory)} از ${fa(4)}`}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-violet-100 my-1.5">{MEMORIES[memory].title}</h2>
            <p className="text-violet-50/90 text-sm sm:text-base leading-7">{MEMORIES[memory].text}</p>
            <button type="button" className="btn mt-4" onClick={() => setMemory(null)}>
              به یاد آوردم
            </button>
          </div>
        </div>
      )}

      {truth && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/85 p-4">
          <div className="panel pop p-5 sm:p-7 w-full max-w-md text-center" style={{ borderColor: "#d6a8ff88" }}>
            <img
              src="/sprites/truth_seal.png"
              alt=""
              aria-hidden="true"
              className="w-16 h-16 object-contain mx-auto mb-2 drop-shadow-[0_0_18px_rgba(192,132,252,0.85)]"
            />
            <div className="text-violet-300/80 text-sm mb-1">مُهر شکست</div>
            <h2 className="text-2xl sm:text-3xl font-black text-violet-100 mb-2">حقیقتِ خاطره</h2>
            <p className="text-violet-50/90 text-sm sm:text-base leading-7">{TRUTH}</p>
            <button type="button" className="btn mt-4" onClick={() => setTruth(false)}>
              ادامه
            </button>
          </div>
        </div>
      )}

      {chDone && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="panel pop p-5 sm:p-7 w-full max-w-sm text-center">
            <div className="text-amber-300/80 text-sm">فصل {fa(chDone.chapter + 1)} کامل شد</div>
            <h2 className="text-2xl sm:text-3xl font-black text-amber-100 my-1.5">{CH_NAMES[chDone.chapter]}</h2>
            <div className="grid grid-cols-2 gap-2 my-3 text-sm">
              <Stat
                k="زمان"
                v={`${fa(Math.floor(chDone.time / 60))}:${fa(String(Math.floor(chDone.time % 60)).padStart(2, "0"))}`}
              />
              <Stat k="پاداش" v={`+${fa(chDone.bonus)}`} />
              <Stat k="روغن" v={fa(gameRef.current?.run.oil ?? 0)} />
              <Stat k="امتیاز" v={fa(Math.round(gameRef.current?.run.score ?? 0))} />
            </div>
            <button type="button" data-start="true" className="btn w-full" onClick={nextChapter}>
              به سوی {CH_NAMES[chDone.chapter + 1]}
            </button>
          </div>
        </div>
      )}

      {gameOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#100406]/85 p-4">
          <div className="panel pop p-5 sm:p-7 w-full max-w-sm text-center">
            <h2 className="text-2xl sm:text-3xl font-black text-red-200">کوک تمام شد</h2>
            <p className="text-amber-100/75 text-sm mt-1">تپش خاموش شد و کوکِ یدکی نماند.</p>
            <div className="text-3xl sm:text-4xl font-black text-amber-100 my-3 tabular-nums">
              {fa(Math.round(gameRef.current?.run.score ?? 0))}
            </div>
            <div className="text-xs text-amber-200/80 mb-3 tabular-nums">
              بیشترین امتیاز: {fa(bestScore)}
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" data-start="true" className="btn" onClick={restartChapter}>
                دوباره
              </button>
              <button type="button" className="btn btn-ghost" onClick={startNew}>
                از آغاز
              </button>
              <button type="button" className="btn btn-ghost" onClick={toMenu}>
                منوی اصلی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- ENDING: Subtitles ONLY during cinematic ---------- */}
      {ending === "cine" && (
        <div className="absolute inset-x-0 bottom-[7%] z-30 flex flex-col items-center gap-2 px-6 pointer-events-none">
          {END_LINES.filter((l) => endT >= l.t)
            .slice(-1)
            .map((l) => (
              <p
                key={l.t}
                className={`fade-up text-center font-semibold px-5 py-2.5 rounded-2xl bg-black/55 text-amber-50 drop-shadow-[0_2px_8px_#000] max-w-2xl ${
                  l.t > 12 ? "text-xl sm:text-2xl text-amber-100 font-black" : "text-sm sm:text-lg"
                }`}
              >
                {l.s}
              </p>
            ))}
        </div>
      )}

      {ending === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/45">
          <div className="panel pop p-5 sm:p-7 w-full max-w-md text-center">
            <h2 className="font-display text-4xl sm:text-5xl text-amber-100">طلوع</h2>
            <p className="text-amber-50/85 text-sm sm:text-base leading-7 mt-2">
              خورشید دوباره می‌چرخد؛ برای شهری که صبح را از یاد برده بود.
            </p>
            <div className="grid grid-cols-2 gap-2 my-4">
              <Stat k="امتیازِ نهایی" v={fa(Math.round(gameRef.current?.run.score ?? 0))} />
              <Stat k="بیشترین امتیاز" v={fa(bestScore)} />
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" className="btn" onClick={() => setEnding("credits")}>
                سازندگان
              </button>
              <button type="button" data-start="true" className="btn btn-ghost" onClick={toMenu}>
                بازگشت به منو
              </button>
            </div>
          </div>
        </div>
      )}

      {ending === "watch" && (
        <button
          type="button"
          className="absolute inset-0 z-30 flex items-end justify-center pb-6 text-amber-100/75 text-sm cursor-pointer"
          onClick={() => setEnding("menu")}
        >
          برای بازگشت لمس کن
        </button>
      )}
    </main>
  );
}

/* ---------------- Sprite HUD Icons & Touch Controls ---------------- */

function HeartGearIcon({ low }: { low: boolean }) {
  return (
    <img
      src="/sprites/hud_heart.png"
      alt=""
      aria-hidden="true"
      className={`w-7 h-7 object-contain ${
        low ? "drop-shadow-[0_0_8px_rgba(255,68,54,0.95)]" : "drop-shadow-[0_0_6px_rgba(255,179,71,0.5)]"
      }`}
    />
  );
}

function KeyIcon({ active }: { active: boolean }) {
  return (
    <img
      src={active ? "/sprites/hud_key_on.png" : "/sprites/hud_key_off.png"}
      alt=""
      aria-hidden="true"
      className={`w-5 h-5 object-contain transition-opacity ${
        active ? "opacity-100 drop-shadow-[0_0_6px_rgba(255,210,122,0.7)]" : "opacity-55"
      }`}
    />
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <span className="relative inline-flex w-full h-full items-center justify-center">
      <img
        src="/sprites/touch_sound.png"
        alt=""
        aria-hidden="true"
        className={`w-full h-full object-contain pointer-events-none transition-all ${
          muted ? "opacity-55 grayscale" : "opacity-100"
        }`}
      />
      {muted && (
        <span
          aria-hidden="true"
          className="absolute w-7 h-0.5 bg-red-400 rounded-full rotate-45 shadow-[0_0_4px_rgba(0,0,0,0.9)] pointer-events-none"
        />
      )}
    </span>
  );
}

function TouchBtn({
  src,
  caption,
  aria,
  k,
  set,
  disabled = false,
  className = "",
}: {
  src: string;
  caption?: string;
  aria: string;
  k: keyof Game["touch"];
  set: (k: keyof Game["touch"], v: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => () => set(k, false), [k, set]);
  useEffect(() => {
    if (disabled) {
      setOn(false);
      set(k, false);
    }
  }, [disabled, k, set]);
  const down = (e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setOn(true);
    set(k, true);
  };
  const up = () => {
    setOn(false);
    set(k, false);
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      disabled={disabled}
      aria-label={aria}
      className={`touch-btn ${on ? "on" : ""} ${className}`}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <img src={src} alt="" aria-hidden="true" className="w-full h-full object-contain pointer-events-none" />
      {caption && (
        <span className="-mt-2.5 px-1.5 py-0.5 rounded bg-[#0c0a14]/88 border border-amber-300/45 text-[10px] font-bold text-amber-100 leading-none pointer-events-none shadow">
          {caption}
        </span>
      )}
    </button>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4">
      <div className="panel pop p-4 sm:p-6 w-full max-w-lg max-h-[94dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl sm:text-2xl font-black text-amber-100">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            بازگشت
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="bg-black/40 rounded-xl py-2 border border-amber-300/20">
      <div className="text-amber-200/70 text-xs">{k}</div>
      <div className="text-amber-50 font-bold text-lg tabular-nums">{v}</div>
    </div>
  );
}
