import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isMuted, setMuted, sfx, unlockAudio } from "./game/audio";
import { Game, type Hud } from "./game/engine";
import { LEVELS, MEMORIES, TRUTH, type Obj } from "./game/levels";
import {
  addScore,
  clearSave,
  fa,
  loadSave,
  loadScores,
  qualifies,
  type HighScore,
} from "./game/storage";
import { PuzzleModal } from "./puzzles/Puzzles";

type Screen = "menu" | "game" | "scores" | "credits" | "howto";
type Ending = null | "cine" | "menu" | "watch" | "credits";

const CH_NAMES = LEVELS.map((f) => f().name);
const CH_GOALS = LEVELS.map((f) => f().goal);
const END_LINES = [
  { t: 0.8, s: "کلیدِ کوک در دستانِ کوچکت سنگینی می‌کند..." },
  { t: 3.2, s: "عروسک کلید را در دلِ خورشید می‌چرخاند." },
  { t: 5.4, s: "تپش آرام می‌گیرد. چرخ‌ها می‌چرخند، بخار بلند می‌شود." },
  { t: 8.2, s: "ربات‌های شهر یکی‌یکی بیدار می‌شوند..." },
  { t: 12.5, s: "خورشید دوباره می‌چرخد — برای شهری که صبح را از یاد برده بود." },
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
  const [nameEntry, setNameEntry] = useState<{ score: number; chapter: number; won: boolean } | null>(null);
  const [scores, setScores] = useState<HighScore[]>(loadScores());
  const [flashLife, setFlashLife] = useState(0);

  const st = useRef({ puzzle, paused, memory, truth, gameOver, chDone, ending, nameEntry, screen });
  st.current = { puzzle, paused, memory, truth, gameOver, chDone, ending, nameEntry, screen };

  const showToast = useCallback((text: string) => setToast({ id: Date.now() + Math.random(), text }), []);

  const showIntro = useCallback((i: number) => {
    setTimeout(() => {
      setIntro(i);
      setTimeout(() => setIntro((v) => (v === i ? null : v)), 3000);
    }, 350);
  }, []);

  const offerScore = useCallback((score: number, chapter: number, won: boolean) => {
    if (qualifies(score)) setNameEntry({ score, chapter, won });
  }, []);

  // Sync document.body.dataset.state
  useEffect(() => {
    if (gameOver || chDone || ending === "menu") {
      document.body.dataset.state = "gameover";
    } else if (paused || puzzle || memory !== null || truth) {
      document.body.dataset.state = "paused";
    } else if (screen === "game") {
      document.body.dataset.state = "playing";
    } else {
      document.body.dataset.state = "title";
    }
  }, [screen, paused, puzzle, memory, truth, gameOver, chDone, ending]);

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
        showToast(`تپش خاموش شد — از جای امن بیدار شدی. ${fa(lives)} کوکِ یدک مانده.`);
        setFlashLife((x) => x + 1);
      },
      gameOver: () => {
        setGameOver(true);
        sfx.fail();
        const g2 = gameRef.current!;
        offerScore(g2.run.score, g2.chIdx, false);
      },
      chapterDone: (info) => setChDone(info),
      ending: () => {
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
        if (s.gameOver || s.chDone || s.ending) return;
        setPaused((p) => !p);
      },
    });
    gameRef.current = g;

    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    // Support ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      setScreen("game");
      g.newGame();
      document.body.dataset.state = "playing";
    }

    return () => {
      g.destroy();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [showToast, offerScore]);

  // Engine pause sync
  useEffect(() => {
    const g = gameRef.current;
    if (g) g.paused = !!(paused || puzzle || memory !== null || truth || chDone || gameOver);
  }, [paused, puzzle, memory, truth, chDone, gameOver]);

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
        offerScore(g.run.score, 5, true);
      }
    }, 100);
    return () => clearInterval(id);
  }, [ending, offerScore]);

  const resetOverlays = () => {
    setPuzzle(null);
    setPaused(false);
    setMemory(null);
    setTruth(false);
    setGameOver(false);
    setChDone(null);
    setEnding(null);
    setNameEntry(null);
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
    resetOverlays();
    gameRef.current?.loadMenu();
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
      if (s.nameEntry) return;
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
    <main className="relative w-full h-full overflow-hidden bg-[#060913] vignette select-none">
      {/* Isolated Canvas Mount */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} data-testid="game-canvas" className="block w-full h-full" />
      </div>

      {/* ---------- TITLE SCREEN ---------- */}
      {screen === "menu" && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between items-center p-6 bg-gradient-to-b from-[#060913]/55 via-[#060913]/15 to-[#060913]/82">
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "روشن کردن صدا" : "خاموش کردن صدا"}
              className="touch-btn w-12 h-12 cursor-pointer"
            >
              <SoundIcon muted={muted} />
            </button>
          </div>

          <div className="relative text-center max-w-xl w-full fade-up flex flex-col items-center -mt-12 sm:-mt-20 px-6 py-5 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(8,10,20,0.68)_0%,rgba(8,10,20,0.28)_58%,transparent_80%)]">
            <img
              src="/sprites/astrolabe_crest.png"
              alt=""
              aria-hidden="true"
              className="w-24 h-24 sm:w-28 sm:h-28 object-contain mb-2 spin-slow drop-shadow-[0_0_24px_rgba(255,179,71,0.45)]"
            />

            <h1 className="font-display text-6xl sm:text-8xl text-amber-100 leading-none tracking-wide drop-shadow-[0_6px_24px_rgba(0,0,0,0.92)]">
              آخرین کوک
            </h1>
            <div className="text-amber-300/85 tracking-[0.35em] text-xs sm:text-sm mt-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              THE LAST WIND
            </div>

            <div className="mt-8 flex flex-col items-center gap-3">
              {hasSave ? (
                <button
                  type="button"
                  data-start="true"
                  className="btn w-72 text-lg"
                  onClick={continueGame}
                >
                  ادامه از جای امن
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  className="btn w-72 text-lg"
                  onClick={startNew}
                >
                  شروعِ بازی
                </button>
              )}

              <div className="flex gap-2 flex-wrap justify-center mt-1">
                {hasSave && (
                  <button type="button" className="btn btn-ghost text-sm" onClick={startNew}>
                    شروعِ تازه
                  </button>
                )}
                <button type="button" className="btn btn-ghost text-sm" onClick={() => setScreen("howto")}>
                  راهنما
                </button>
                <button
                  type="button"
                  className="btn btn-ghost text-sm"
                  onClick={() => {
                    setScores(loadScores());
                    setScreen("scores");
                  }}
                >
                  جدولِ امتیاز
                </button>
                <button type="button" className="btn btn-ghost text-sm" onClick={() => setScreen("credits")}>
                  سازندگان
                </button>
              </div>
            </div>
          </div>

          <div className="text-xs sm:text-sm text-amber-100/65 text-center">
            کنترل لمسی: حرکت و نردبان · پرش · تعامل
          </div>
        </div>
      )}

      {screen === "howto" && (
        <Modal onClose={() => setScreen("menu")} title="راهنما">
          <ul className="space-y-3 text-sm leading-7 text-amber-50/90">
            <li>
              <b className="text-amber-200">تپش (انرژی کوک):</b> هر حرکت و پرش از کوکِ تو کم می‌کند. ایستادن آرام تپش را برمی‌گرداند و کنارِ <b>بشکهٔ گرم</b> یا <b>چرخ‌دندهٔ ذخیره</b> تند پر می‌شود.
            </li>
            <li>
              <b className="text-amber-200">روغن:</b> قطره‌های روغن را بردار و برای آزاد کردنِ چرخ‌دنده‌های خشک و پل‌ها به کار ببر.
            </li>
            <li>
              <b className="text-violet-200">پاره‌های خاطره:</b> پس از گشودنِ قفلِ اصلی هر فصل ظاهر می‌شوند و برای چرخاندنِ کلیدِ خورشید لازم‌اند.
            </li>
            <li>
              <b className="text-emerald-200">جای امن:</b> چرخ‌دنده‌های ذخیره پیشرفت را ثبت می‌کنند. اگر تپش خاموش شود یا به تله بخوری، یک کوکِ یدک کم می‌شود و از آنجا بیدار می‌شوی.
            </li>
            <li>
              <b className="text-amber-200">کنترل بازی:</b> از دکمه‌های جهت روی صفحه برای حرکت و بالا رفتن از نردبان، و از دکمه‌های پرش و تعامل برای جهش و باز کردن قفل‌ها استفاده کن.
            </li>
          </ul>
        </Modal>
      )}

      {screen === "scores" && (
        <Modal onClose={() => setScreen("menu")} title="جدولِ امتیاز">
          <ScoreTable scores={scores} />
        </Modal>
      )}

      {(screen === "credits" || ending === "credits") && (
        <Modal onClose={() => (ending === "credits" ? setEnding("menu") : setScreen("menu"))} title="سازندگان">
          <div className="text-center space-y-3 text-amber-50/85 leading-8">
            <p>
              <b className="text-amber-200">آخرین کوک</b> — بازیِ معمایی-سکویی دربارهٔ عروسکی کوکی و خورشیدی که از حرکت ایستاد.
            </p>
            <p>گرافیک، انیمیشن و صدا: تمام‌روندی با Canvas2D و WebAudio</p>
            <p className="text-amber-300/85 pt-2">«با دستِ خودش ساخت.»</p>
          </div>
        </Modal>
      )}

      {/* ---------- HUD (WORLD-MATCHED, LOW OCCLUSION) ---------- */}
      {playing && hud && (
        <div className="absolute inset-x-0 top-0 z-20 p-3 flex items-start justify-between gap-2 pointer-events-none">
          {/* Top-right cluster (RTL start) */}
          <div className="hud-cluster px-3.5 py-2.5 flex flex-col gap-2">
            <div className="text-xs text-amber-200/85 font-bold">
              فصل {fa(hud.chapter + 1)} · {CH_NAMES[hud.chapter]}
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

          {/* Top-left cluster (RTL end) */}
          <div className="flex items-center gap-2">
            <div className="hud-cluster px-3.5 py-2 text-left">
              <div className="text-[11px] text-amber-200/70">امتیاز</div>
              <div className="text-xl font-black text-amber-100 tabular-nums leading-tight">
                {fa(Math.round(hud.score))}
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
              aria-label={muted ? "روشن کردن صدا" : "خاموش کردن صدا"}
              className="pointer-events-auto touch-btn w-12 h-12 cursor-pointer"
            >
              <SoundIcon muted={muted} />
            </button>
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

      {playing && hud?.prompt && !puzzle && !paused && (
        <div className="absolute left-1/2 -translate-x-1/2 z-20 bottom-36 sm:bottom-6">
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              setTouchKey("interact", true);
            }}
            onPointerUp={() => setTouchKey("interact", false)}
            onPointerCancel={() => setTouchKey("interact", false)}
            className="hud-cluster px-4 py-2 text-sm sm:text-base text-amber-50 flex items-center gap-2 whitespace-nowrap cursor-pointer active:scale-95 transition-transform border-amber-300/70"
          >
            <span className="bg-amber-300 text-black rounded px-2 py-0.5 text-xs font-black">
              تعامل
            </span>
            <span>{hud.prompt}</span>
          </button>
        </div>
      )}

      {toast && screen === "game" && (
        <div key={toast.id} className="toast absolute left-1/2 top-24 sm:top-20 z-30 pointer-events-none w-[min(92vw,540px)]">
          <div className="hud-cluster px-4 py-3 text-center text-sm sm:text-base leading-7 text-amber-50">
            {toast.text}
          </div>
        </div>
      )}

      {intro !== null && playing && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="text-center fade-up hud-cluster px-8 py-5">
            <div className="text-amber-300/85 text-sm">فصل {fa(intro + 1)}</div>
            <div className="font-display text-4xl sm:text-6xl text-amber-100 my-1.5">{CH_NAMES[intro]}</div>
            <div className="text-amber-50/85 text-sm sm:text-base">{CH_GOALS[intro]}</div>
          </div>
        </div>
      )}

      {/* ---------- ANDROID / MOBILE TOUCH CONTROLS ---------- */}
      {playing && !puzzle && !paused && !gameOver && !chDone && memory === null && !truth && (
        <div
          dir="ltr"
          className="absolute inset-x-0 bottom-0 z-20 flex justify-between items-end px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] pointer-events-none"
        >
          <div className="grid grid-cols-3 grid-rows-2 gap-1.5 sm:gap-2 pointer-events-auto">
            <span />
            <TouchBtn src="/sprites/touch_up.png" aria="بالا" k="up" set={setTouchKey} className="w-14 h-14 sm:w-15 sm:h-15" />
            <span />
            <TouchBtn src="/sprites/touch_left.png" aria="چپ" k="left" set={setTouchKey} className="w-15 h-15 sm:w-16 sm:h-16" />
            <TouchBtn src="/sprites/touch_down.png" aria="پایین" k="down" set={setTouchKey} className="w-14 h-14 sm:w-15 sm:h-15" />
            <TouchBtn src="/sprites/touch_right.png" aria="راست" k="right" set={setTouchKey} className="w-15 h-15 sm:w-16 sm:h-16" />
          </div>
          <div className="flex items-end gap-3 pointer-events-auto">
            <TouchBtn
              src="/sprites/touch_interact.png"
              caption="تعامل"
              aria="تعامل"
              k="interact"
              set={setTouchKey}
              className={`w-16 h-16 sm:w-18 sm:h-18 ${
                hud?.prompt ? "brightness-125 drop-shadow-[0_0_18px_rgba(255,195,90,0.85)]" : ""
              }`}
            />
            <TouchBtn
              src="/sprites/touch_jump.png"
              caption="پرش"
              aria="پرش"
              k="jump"
              set={setTouchKey}
              className="w-20 h-20 sm:w-22 sm:h-22"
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
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="panel pop p-6 w-full max-w-sm text-center">
            <h2 className="text-3xl font-black text-amber-100 mb-1">توقف</h2>
            <p className="text-amber-200/70 text-sm mb-5">چرخ‌ها لحظه‌ای نفس می‌کشند.</p>
            <div className="flex flex-col gap-2.5">
              <button type="button" className="btn" onClick={() => setPaused(false)}>
                ادامه
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setPaused(false);
                  gameRef.current?.returnToSafe();
                }}
              >
                بازگشت به جای امن
              </button>
              <button type="button" className="btn btn-ghost" onClick={restartChapter}>
                شروعِ دوبارهٔ فصل
              </button>
              <button type="button" className="btn btn-ghost" onClick={toggleMute}>
                صدا: {muted ? "خاموش" : "روشن"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={toMenu}>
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
            className="panel pop p-6 sm:p-8 w-full max-w-md text-center"
            style={{ borderColor: "#d6a8ff88" }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src="/sprites/memory_shard.png"
              alt=""
              aria-hidden="true"
              className="w-16 h-16 object-contain mx-auto mb-2 drop-shadow-[0_0_16px_rgba(214,168,255,0.75)]"
            />
            <div className="text-violet-300/80 text-sm">
              {memory === 5 ? "پارهٔ پنهان" : `پارهٔ خاطره ${fa(memory)} از ${fa(4)}`}
            </div>
            <h2 className="text-3xl font-black text-violet-100 my-2">{MEMORIES[memory].title}</h2>
            <p className="text-violet-50/90 leading-8">{MEMORIES[memory].text}</p>
            <button type="button" className="btn mt-5" onClick={() => setMemory(null)}>
              به یاد آوردم
            </button>
          </div>
        </div>
      )}

      {truth && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/85 p-4">
          <div className="panel pop p-6 sm:p-8 w-full max-w-md text-center" style={{ borderColor: "#d6a8ff88" }}>
            <img
              src="/sprites/truth_seal.png"
              alt=""
              aria-hidden="true"
              className="w-20 h-20 object-contain mx-auto mb-2 drop-shadow-[0_0_18px_rgba(192,132,252,0.85)]"
            />
            <div className="text-violet-300/80 text-sm mb-1">مُهر شکست</div>
            <h2 className="text-3xl font-black text-violet-100 mb-3">حقیقتِ خاطره</h2>
            <p className="text-violet-50/90 leading-8">{TRUTH}</p>
            <button type="button" className="btn mt-5" onClick={() => setTruth(false)}>
              ادامه
            </button>
          </div>
        </div>
      )}

      {chDone && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="panel pop p-6 sm:p-8 w-full max-w-sm text-center">
            <div className="text-amber-300/80 text-sm">فصل {fa(chDone.chapter + 1)} کامل شد</div>
            <h2 className="text-3xl font-black text-amber-100 my-2">{CH_NAMES[chDone.chapter]}</h2>
            <div className="grid grid-cols-2 gap-2 my-4 text-sm">
              <Stat
                k="زمان"
                v={`${fa(Math.floor(chDone.time / 60))}:${fa(String(Math.floor(chDone.time % 60)).padStart(2, "0"))}`}
              />
              <Stat k="پاداش" v={`+${fa(chDone.bonus)}`} />
              <Stat k="روغن" v={fa(gameRef.current?.run.oil ?? 0)} />
              <Stat k="امتیاز" v={fa(Math.round(gameRef.current?.run.score ?? 0))} />
            </div>
            <button type="button" data-start="true" className="btn w-full" onClick={nextChapter}>
              به سوی {CH_NAMES[chDone.chapter + 1]} ←
            </button>
          </div>
        </div>
      )}

      {gameOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#100406]/85 p-4">
          <div className="panel pop p-6 sm:p-8 w-full max-w-sm text-center">
            <h2 className="text-3xl font-black text-red-200">کوک تمام شد</h2>
            <p className="text-amber-100/75 text-sm mt-2">تپش خاموش شد و کوکِ یدکی نماند.</p>
            <div className="text-4xl font-black text-amber-100 my-4 tabular-nums">
              {fa(Math.round(gameRef.current?.run.score ?? 0))}
            </div>
            {nameEntry && (
              <NameEntry
                entry={nameEntry}
                onDone={(l) => {
                  setScores(l);
                  setNameEntry(null);
                }}
              />
            )}
            <div className="flex flex-col gap-2.5 mt-3">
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

      {ending === "cine" && (
        <div className="absolute inset-x-0 bottom-[8%] z-30 flex flex-col items-center gap-2 px-6 pointer-events-none">
          {END_LINES.filter((l) => endT >= l.t)
            .slice(-2)
            .map((l) => (
              <p
                key={l.t}
                className={`fade-up text-center font-semibold text-amber-50 drop-shadow-[0_2px_8px_#000] ${
                  l.t > 12 ? "text-2xl sm:text-3xl text-amber-100 font-black" : "text-base sm:text-xl"
                }`}
              >
                {l.s}
              </p>
            ))}
        </div>
      )}

      {ending === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/45">
          <div className="panel pop p-6 sm:p-8 w-full max-w-md text-center">
            <h2 className="font-display text-5xl text-amber-100">طلوع</h2>
            <p className="text-amber-50/85 leading-8 mt-3">
              خورشید دوباره می‌چرخد — برای شهری که صبح را از یاد برده بود.
            </p>
            <div className="text-amber-200/70 text-sm mt-4">امتیازِ نهایی</div>
            <div className="text-4xl font-black text-amber-100 tabular-nums">
              {fa(Math.round(gameRef.current?.run.score ?? 0))}
            </div>
            {nameEntry && (
              <NameEntry
                entry={nameEntry}
                onDone={(l) => {
                  setScores(l);
                  setNameEntry(null);
                }}
              />
            )}
            <div className="flex flex-col gap-2.5 mt-5">
              <button type="button" className="btn" onClick={() => setEnding("watch")}>
                تماشای طلوع
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setEnding("credits")}>
                سازندگان
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setScores(loadScores());
                  setScreen("scores");
                  setEnding(null);
                  gameRef.current?.loadMenu();
                }}
              >
                جدولِ امتیاز
              </button>
              <button type="button" data-start="true" className="btn btn-ghost" onClick={startNew}>
                شروعِ دوباره
              </button>
            </div>
          </div>
        </div>
      )}

      {ending === "watch" && (
        <button
          type="button"
          className="absolute inset-0 z-30 flex items-end justify-center pb-6 text-amber-100/70 text-sm cursor-pointer"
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
  className = "",
}: {
  src: string;
  caption?: string;
  aria: string;
  k: keyof Game["touch"];
  set: (k: keyof Game["touch"], v: boolean) => void;
  className?: string;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => () => set(k, false), [k, set]);
  const down = (e: React.PointerEvent) => {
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
        <span className=" -mt-2.5 px-1.5 py-0.5 rounded bg-[#0c0a14]/88 border border-amber-300/45 text-[10px] font-bold text-amber-100 leading-none pointer-events-none shadow">
          {caption}
        </span>
      )}
    </button>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="panel pop p-6 w-full max-w-lg max-h-full overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-black text-amber-100">{title}</h2>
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

function ScoreTable({ scores }: { scores: HighScore[] }) {
  if (!scores.length) {
    return <p className="text-center text-amber-100/70 py-6">هنوز امتیازی ثبت نشده. نخستین کوک را تو بزن!</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-amber-300/80 text-xs">
          <th className="py-1 text-right">#</th>
          <th className="text-right">نام</th>
          <th>فصل</th>
          <th className="text-left">امتیاز</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((s, i) => (
          <tr
            key={i}
            className={`border-t border-amber-300/15 ${i === 0 ? "text-amber-200 font-bold" : "text-amber-50/85"}`}
          >
            <td className="py-2 tabular-nums">{fa(i + 1)}</td>
            <td>
              {s.name} {s.won && <span title="طلوع">☀</span>}
            </td>
            <td className="text-center tabular-nums">{s.won ? "پایان" : fa(s.chapter + 1)}</td>
            <td className="text-left tabular-nums">{fa(s.score)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function NameEntry({
  entry,
  onDone,
}: {
  entry: { score: number; chapter: number; won: boolean };
  onDone: (l: HighScore[]) => void;
}) {
  const [name, setName] = useState(() => localStorage.getItem("ak-name") || "");
  const submit = () => {
    const n = name.trim() || "عروسک";
    localStorage.setItem("ak-name", n);
    onDone(addScore({ name: n.slice(0, 16), score: entry.score, chapter: entry.chapter, won: entry.won, date: Date.now() }));
  };
  return (
    <form
      className="mt-3 flex gap-2 items-center"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={16}
        placeholder="نامت برای جدولِ امتیاز"
        className="flex-1 min-w-0 bg-black/50 border border-amber-300/45 rounded-lg px-3 py-2 text-amber-50 outline-none focus:border-amber-300"
        onKeyDown={(e) => e.stopPropagation()}
      />
      <button className="btn btn-sm" type="submit">
        ثبت
      </button>
    </form>
  );
}
