import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isMuted, setMusicEnabled, setMuted, sfx, unlockAudio } from "./game/audio";
import { Game, type Hud } from "./game/engine";
import { LEVELS, MEMORIES, TRUTH, type Obj, type PuzzleId } from "./game/levels";
import {
  DEFAULT_SETTINGS,
  clampButtonScale,
  clearSave,
  fa,
  loadBestScore,
  loadSave,
  loadSettings,
  saveBestScore,
  saveSettings,
  type ControlKey,
  type GameSettings,
  type GraphicsQuality,
} from "./game/storage";
import { PuzzleModal } from "./puzzles/Puzzles";
import { ENDING_ART, ENDING_TOTAL, endingFrameAlpha, endingFrameIndexAt } from "./game/endingArt";

type Screen = "menu" | "game" | "credits";
type Ending = null | "cine" | "menu" | "watch" | "credits";

const CH_NAMES = LEVELS.map((f) => f().name);
const CH_GOALS = LEVELS.map((f) => f().goal);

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
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingLayout, setEditingLayout] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [loadPct, setLoadPct] = useState(12);
  const [assetsReady, setAssetsReady] = useState(false);

  const st = useRef({
    puzzle,
    paused,
    settingsOpen,
    editingLayout,
    confirmNewOpen,
    assetsReady,
    memory,
    truth,
    gameOver,
    chDone,
    ending,
    intro,
    screen,
  });
  st.current = {
    puzzle,
    paused,
    settingsOpen,
    editingLayout,
    confirmNewOpen,
    assetsReady,
    memory,
    truth,
    gameOver,
    chDone,
    ending,
    intro,
    screen,
  };

  const showToast = useCallback((text: string) => setToast({ id: Date.now() + Math.random(), text }), []);

  const showIntro = useCallback((i: number) => {
    setIntro(i);
    window.setTimeout(() => setIntro((v) => (v === i ? null : v)), 2700);
  }, []);

  const syncBest = useCallback((score: number) => {
    setBestScore(saveBestScore(score));
  }, []);

  // Sync settings to localStorage, audio music & graphics quality
  useEffect(() => {
    saveSettings(settings);
    setMusicEnabled(settings.musicEnabled);
    gameRef.current?.setGraphicsQuality(settings.graphics);
  }, [settings]);

  // Sync document.body.dataset.state
  useEffect(() => {
    if (gameOver || chDone || ending === "menu") {
      document.body.dataset.state = "gameover";
    } else if (!assetsReady || paused || settingsOpen || editingLayout || confirmNewOpen || puzzle || memory !== null || truth || intro !== null) {
      document.body.dataset.state = "paused";
    } else if (screen === "game") {
      document.body.dataset.state = "playing";
    } else {
      document.body.dataset.state = "title";
    }
  }, [assetsReady, screen, paused, settingsOpen, editingLayout, confirmNewOpen, puzzle, memory, truth, gameOver, chDone, ending, intro]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const startMs = performance.now();
    const MIN_LOAD_MS = 2000;
    let imgsDone = false;
    let fontsDone = typeof document.fonts === "undefined";
    let minTimeDone = false;
    let assetPct = 12;
    let unmounted = false;

    const maybeReady = () => {
      if (!unmounted && imgsDone && fontsDone && minTimeDone) {
        setLoadPct(100);
        setAssetsReady(true);
      }
    };

    const tickTimer = window.setInterval(() => {
      if (unmounted) return;
      const elapsed = performance.now() - startMs;
      const timePct = Math.min(100, Math.round(12 + (elapsed / MIN_LOAD_MS) * 88));
      const readyAssets = imgsDone && fontsDone ? 100 : assetPct;
      setLoadPct(Math.min(readyAssets, timePct));
      if (elapsed >= MIN_LOAD_MS) {
        minTimeDone = true;
        window.clearInterval(tickTimer);
        maybeReady();
      }
    }, 45);

    if (!fontsDone) {
      document.fonts.ready.then(() => {
        fontsDone = true;
        maybeReady();
      }).catch(() => {
        fontsDone = true;
        maybeReady();
      });
    }
    const safetyTimer = window.setTimeout(() => {
      if (!unmounted) {
        imgsDone = true;
        fontsDone = true;
        minTimeDone = true;
        window.clearInterval(tickTimer);
        setLoadPct(100);
        setAssetsReady(true);
      }
    }, 5500);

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
      endingTick: (t) => {
        if (st.current.ending !== "cine") return;
        setEndT((prev) => (Math.abs(t - prev) >= 0.08 ? t : prev));
        if (t > ENDING_TOTAL) {
          setEnding("menu");
          const g2 = gameRef.current!;
          syncBest(g2.run.score);
        }
      },
      pauseToggle: () => {
        const s = st.current;
        if (!s.assetsReady) return;
        if (s.confirmNewOpen) {
          setConfirmNewOpen(false);
          return;
        }
        if (s.editingLayout) {
          setEditingLayout(false);
          return;
        }
        if (s.settingsOpen) {
          setSettingsOpen(false);
          return;
        }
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
      loadProgress: (loaded, total, ready) => {
        if (unmounted) return;
        assetPct = ready ? 100 : Math.max(12, Math.min(99, Math.round((loaded / Math.max(1, total)) * 100)));
        if (ready) {
          imgsDone = true;
          maybeReady();
        }
      },
    });
    g.setGraphicsQuality(settings.graphics);
    setMusicEnabled(settings.musicEnabled);
    gameRef.current = g;

    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    // Support ?autostart=1, ?ending=1, and optional ?puzzle=<id> for automated checks
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      setScreen("game");
      g.newGame();
      document.body.dataset.state = "playing";
    } else if (params.get("ending") === "1") {
      setScreen("game");
      g.previewEnding();
      document.body.dataset.state = "playing";
    }
    const p = params.get("puzzle") as PuzzleId | null;
    if (p) {
      setScreen("game");
      g.newGame();
      setPuzzle({ id: "preview", kind: "puzzle", x: 0, y: 0, w: 0, h: 0, puzzle: p });
    }

    return () => {
      unmounted = true;
      window.clearInterval(tickTimer);
      window.clearTimeout(safetyTimer);
      g.destroy();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast, syncBest]);

  // Engine pause sync (pauses cleanly during loading screen, chapter intro banner & modals)
  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    const isPaused = !!(
      !assetsReady ||
      paused ||
      settingsOpen ||
      editingLayout ||
      confirmNewOpen ||
      puzzle ||
      memory !== null ||
      truth ||
      chDone ||
      gameOver ||
      intro !== null
    );
    g.paused = isPaused;
    if (isPaused) g.clearInputs();
  }, [assetsReady, paused, settingsOpen, editingLayout, confirmNewOpen, puzzle, memory, truth, chDone, gameOver, intro]);

  const resetOverlays = () => {
    setPuzzle(null);
    setPaused(false);
    setSettingsOpen(false);
    setEditingLayout(false);
    setConfirmNewOpen(false);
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
    setHasSave(true);
    document.body.dataset.state = "playing";
    gameRef.current?.newGame();
    (document.activeElement as HTMLElement | null)?.blur?.();
    showIntro(0);
  }, [showIntro]);

  const requestStartNew = useCallback(() => {
    if (hasSave || loadSave()) {
      setConfirmNewOpen(true);
    } else {
      startNew();
    }
  }, [hasSave, startNew]);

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
      if (!s.assetsReady) return;
      if (s.confirmNewOpen) {
        if (e.code === "Escape") {
          e.preventDefault();
          setConfirmNewOpen(false);
        }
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
      } else if (s.screen === "menu" && !s.settingsOpen && (e.code === "Enter" || e.code === "Space")) {
        e.preventDefault();
        if (hasSave) continueGame();
        else startNew();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [continueGame, hasSave, nextChapter, restartChapter, startNew, toggleMute]);

  const setTouchKey = useCallback((key: keyof Game["touch"], v: boolean) => {
    gameRef.current?.setTouchInput(key, v);
  }, []);

  const playing = screen === "game" && !ending;
  const energy = hud?.energy ?? 100;

  return (
    <main className="relative w-full h-dvh overflow-hidden bg-[#060913] vignette select-none">
      {/* Isolated Canvas Mount */}
      <div className="absolute inset-0">
        <canvas ref={canvasRef} data-testid="game-canvas" className="block w-full h-full" />
      </div>

      {/* ---------- LANDSCAPE ASSET & FONT LOADING OVERLAY ---------- */}
      {!assetsReady && (
        <div
          data-testid="loading-overlay"
          className="fixed inset-0 z-[70] flex flex-col justify-between items-center py-4 sm:py-7 px-6 bg-[#060913] overflow-hidden select-none"
        >
          <img
            src="/assets/aistudio/_1___0acdeccf.png"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,179,71,0.14)_0%,rgba(6,9,19,0.72)_56%,rgba(4,6,14,0.94)_100%)] pointer-events-none"
          />

          <span className="relative z-10 h-2 shrink-0" aria-hidden="true" />

          {/* Centerpiece rotating astrolabe */}
          <div className="relative z-10 flex flex-col items-center justify-center">
            <img
              src="/sprites/astrolabe_crest.png"
              alt=""
              aria-hidden="true"
              className="w-24 h-24 sm:w-32 sm:h-32 object-contain spin-slow drop-shadow-[0_0_28px_rgba(255,179,71,0.65)] mb-2 sm:mb-3"
            />
            <h1 className="font-display text-3xl sm:text-5xl text-amber-100 leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]">
              آخرین کوک
            </h1>
          </div>

          {/* Bottom animated progress bar */}
          <div className="relative z-10 w-[min(86vw,440px)] flex flex-col items-center gap-1.5">
            <div className="w-full flex items-center justify-between text-xs text-amber-200/85 px-1">
              <span>در حالِ آماده‌سازیِ چرخ‌دنده‌ها...</span>
              <span className="tabular-nums font-bold text-amber-100">{fa(loadPct)}٪</span>
            </div>
            <div className="relative w-full h-4 rounded-full bg-[#0e1222]/90 border-2 border-amber-300/50 shadow-[0_0_18px_rgba(0,0,0,0.8),inset_0_2px_6px_rgba(0,0,0,0.85)] overflow-hidden p-0.5">
              <div
                className="relative h-full rounded-full transition-[width] duration-150 overflow-hidden"
                style={{
                  width: `${loadPct}%`,
                  background: "linear-gradient(90deg, #b85c14 0%, #ffb347 55%, #ffe69a 100%)",
                  boxShadow: "0 0 14px rgba(255, 195, 90, 0.85)",
                }}
              >
                <div
                  aria-hidden="true"
                  className="shimmer-sweep absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- TITLE SCREEN (Fits Android landscape & desktop without clipping) ---------- */}
      {screen === "menu" && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between items-center p-3 sm:p-5 bg-gradient-to-b from-[#060913]/55 via-[#060913]/15 to-[#060913]/82">
          <div className="w-full flex items-center justify-between gap-2 shrink-0 min-h-8">
            {bestScore > 0 ? (
              <div className="hud-cluster px-3 py-1 text-xs sm:text-sm text-amber-200 tabular-nums">
                بیشترین امتیاز: <b className="text-amber-50">{fa(bestScore)}</b>
              </div>
            ) : (
              <span />
            )}
            <span />
          </div>

          <div className="relative text-center max-w-xl w-full fade-up flex flex-col items-center justify-center min-h-0 px-4 py-2 sm:py-4 rounded-3xl bg-[radial-gradient(ellipse_at_center,rgba(8,10,20,0.68)_0%,rgba(8,10,20,0.28)_58%,transparent_80%)]">
            <img
              src="/sprites/astrolabe_crest.png"
              alt=""
              aria-hidden="true"
              className="w-12 h-12 [@media(min-height:520px)]:w-24 [@media(min-height:520px)]:h-24 object-contain mb-1 spin-slow drop-shadow-[0_0_24px_rgba(255,179,71,0.45)]"
            />

            <h1 className="font-display text-4xl [@media(min-height:520px)]:text-6xl md:text-7xl text-amber-100 leading-none tracking-wide drop-shadow-[0_6px_24px_rgba(0,0,0,0.92)]">
              آخرین کوک
            </h1>

            <div className="mt-3 [@media(min-height:520px)]:mt-5 flex flex-col items-center gap-2">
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
                  <button type="button" className="btn btn-ghost btn-sm" onClick={requestStartNew}>
                    شروعِ تازه
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScreen("credits")}>
                  سازندگان
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="تنظیمات"
                title="تنظیمات"
                className="touch-btn w-12 h-12 [@media(min-height:520px)]:w-14 [@media(min-height:520px)]:h-14 rounded-full cursor-pointer mt-0.5"
              >
                <SettingsIcon />
              </button>
            </div>
          </div>

          <span className="h-2 shrink-0" aria-hidden="true" />
        </div>
      )}

      {(screen === "credits" || ending === "credits") && (
        <Modal onClose={() => (ending === "credits" ? setEnding("menu") : setScreen("menu"))} title="سازندگان">
          <div className="text-center space-y-3 text-amber-50/85 leading-8">
            <p className="text-amber-200 font-bold text-lg">آخرین کوک</p>
            <p>
              سفری سکویی و معمایی در دلِ یخ و چرخ‌دنده‌ها، برای بیدار کردنِ خورشید و بازگرداندنِ روشنایی به شهرِ خاموش.
            </p>
            <p className="text-amber-300/90 pt-2">
              سازنده: <b className="text-amber-200 tracking-wide">VibeGame</b>
            </p>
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
          <div className="text-center cine-fade hud-cluster px-8 py-5 max-w-lg">
            <div className="text-amber-300/85 text-sm">فصل {fa(intro + 1)}</div>
            <div className="font-display text-4xl sm:text-6xl text-amber-100 my-1.5">{CH_NAMES[intro]}</div>
            <div className="text-amber-50/85 text-sm sm:text-base">{CH_GOALS[intro]}</div>
          </div>
        </div>
      )}

      {/* ---------- ANDROID / MOBILE TOUCH CONTROLS (Scaled & Custom-Positioned) ---------- */}
      {playing && intro === null && !puzzle && !paused && !settingsOpen && !editingLayout && !gameOver && !chDone && memory === null && !truth && (
        <div
          dir="ltr"
          className="absolute inset-x-0 bottom-0 z-20 flex justify-between items-end px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] pointer-events-none"
        >
          {/* Left: Left & Right movement buttons ONLY */}
          <div className="flex items-end gap-3 pointer-events-auto">
            <TouchBtn
              src="/sprites/touch_left.png"
              aria="چپ"
              k="left"
              set={setTouchKey}
              sizePx={Math.round(64 * settings.buttonScale)}
              offset={settings.buttonOffsets.left}
            />
            <TouchBtn
              src="/sprites/touch_right.png"
              aria="راست"
              k="right"
              set={setTouchKey}
              sizePx={Math.round(64 * settings.buttonScale)}
              offset={settings.buttonOffsets.right}
            />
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
              sizePx={Math.round(64 * settings.buttonScale)}
              offset={settings.buttonOffsets.interact}
              className={`transition-all ${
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
              sizePx={Math.round(74 * settings.buttonScale)}
              offset={settings.buttonOffsets.up}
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

      {paused && playing && !settingsOpen && !editingLayout && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-4">
          <div className="panel pop p-4 sm:p-6 w-full max-w-sm max-h-[94dvh] overflow-y-auto text-center">
            <h2 className="text-xl sm:text-3xl font-black text-amber-100 mb-0.5">توقف</h2>
            <p className="text-amber-200/70 text-xs sm:text-sm mb-3 sm:mb-4">چرخ‌ها لحظه‌ای نفس می‌کشند.</p>
            <div className="flex flex-col gap-2 sm:gap-2.5">
              <button type="button" className="btn py-2 sm:py-3 text-sm sm:text-base" onClick={() => setPaused(false)}>
                ادامه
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
              <div className="flex items-center justify-center gap-5 pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="تنظیمات"
                  title="تنظیمات"
                  className="touch-btn w-12 h-12 sm:w-14 sm:h-14 rounded-full cursor-pointer"
                >
                  <SettingsIcon />
                </button>
                <button
                  type="button"
                  onClick={toMenu}
                  aria-label="منوی اصلی"
                  title="منوی اصلی"
                  className="touch-btn w-12 h-12 sm:w-14 sm:h-14 rounded-full cursor-pointer"
                >
                  <HomeMedallionIcon />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && !editingLayout && (
        <SettingsModal
          settings={settings}
          muted={muted}
          onToggleMute={toggleMute}
          onChange={setSettings}
          onOpenLayoutEditor={() => setEditingLayout(true)}
          onReset={() => setSettings(DEFAULT_SETTINGS)}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {editingLayout && (
        <LayoutEditorOverlay
          settings={settings}
          onChange={(nextOffsets) => setSettings((prev) => ({ ...prev, buttonOffsets: nextOffsets }))}
          onResetOffsets={() => setSettings((prev) => ({ ...prev, buttonOffsets: DEFAULT_SETTINGS.buttonOffsets }))}
          onDone={() => setEditingLayout(false)}
        />
      )}

      {memory !== null && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/85 p-3"
          onClick={() => setMemory(null)}
        >
          <div
            className="panel pop p-4 sm:p-6 w-full max-w-md text-center max-h-[94dvh] overflow-y-auto"
            style={{ borderColor: "#d6a8ff88" }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src="/sprites/memory_shard.png"
              alt=""
              aria-hidden="true"
              className="w-[clamp(2.4rem,10dvh,3.5rem)] h-[clamp(2.4rem,10dvh,3.5rem)] object-contain mx-auto mb-1.5 sm:mb-2 drop-shadow-[0_0_16px_rgba(214,168,255,0.75)]"
            />
            <div className="text-violet-300/80 text-xs sm:text-sm">
              {`پارهٔ خاطره ${fa(memory)} از ${fa(4)}`}
            </div>
            <h2 className="text-xl sm:text-3xl font-black text-violet-100 my-1 sm:my-1.5">{MEMORIES[memory].title}</h2>
            <p className="text-violet-50/90 text-[13px] sm:text-base leading-6 sm:leading-7">{MEMORIES[memory].text}</p>
            <button type="button" className="btn mt-3 sm:mt-4" onClick={() => setMemory(null)}>
              به یاد آوردم
            </button>
          </div>
        </div>
      )}

      {truth && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/85 p-3">
          <div className="panel pop p-4 sm:p-6 w-full max-w-md text-center max-h-[94dvh] overflow-y-auto" style={{ borderColor: "#d6a8ff88" }}>
            <img
              src="/sprites/truth_seal.png"
              alt=""
              aria-hidden="true"
              className="w-[clamp(2.6rem,11dvh,4rem)] h-[clamp(2.6rem,11dvh,4rem)] object-contain mx-auto mb-1.5 sm:mb-2 drop-shadow-[0_0_18px_rgba(192,132,252,0.85)]"
            />
            <div className="text-violet-300/80 text-xs sm:text-sm mb-1">مُهر شکست</div>
            <h2 className="text-xl sm:text-3xl font-black text-violet-100 mb-2">حقیقتِ خاطره</h2>
            <p className="text-violet-50/90 text-[13px] sm:text-base leading-6 sm:leading-7">{TRUTH}</p>
            <button type="button" className="btn mt-3 sm:mt-4" onClick={() => setTruth(false)}>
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
              <button type="button" className="btn btn-ghost" onClick={requestStartNew}>
                از آغاز
              </button>
              <button type="button" className="btn btn-ghost" onClick={toMenu}>
                منوی اصلی
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmNewOpen && (
        <div
          data-testid="confirm-new-modal"
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setConfirmNewOpen(false)}
        >
          <div
            className="panel pop p-4 sm:p-6 w-full max-w-sm text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl sm:text-2xl font-black text-amber-100 mb-2">مطمئنی؟</h2>
            <p className="text-amber-50/85 text-xs sm:text-sm leading-6 mb-4">
              با شروعِ تازه از ابتدا، ذخیرهٔ قبلی و جای امنی که تا اینجا پیش رفته‌ای پاک می‌شود. ادامه می‌دهی؟
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                data-testid="confirm-new-yes"
                className="btn flex-1 py-2 text-sm"
                onClick={startNew}
              >
                بله، از ابتدا شروع کن
              </button>
              <button
                type="button"
                data-testid="confirm-new-no"
                className="btn btn-ghost flex-1 py-2 text-sm"
                onClick={() => setConfirmNewOpen(false)}
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- ENDING: consistent story captions for every cinematic frame ---------- */}
      {ending === "cine" && (
        <div className="absolute inset-x-0 bottom-[6.5%] z-30 flex flex-col items-center gap-2 px-6 pointer-events-none">
          {(() => {
            const idx = endingFrameIndexAt(endT);
            if (idx < 0) return null;
            const alpha = endingFrameAlpha(idx, endT);
            if (alpha <= 0.02) return null;
            return (
              <p
                key={idx}
                style={{
                  opacity: alpha,
                  transition: "opacity 150ms linear",
                  color: "#f3e9d2",
                  fontSize: "clamp(0.82rem, 1.25vw, 1.05rem)",
                  fontWeight: 600,
                  lineHeight: 1.8,
                  letterSpacing: "normal",
                  textAlign: "center",
                  textShadow: "0 2px 8px rgba(0, 0, 0, 0.95)",
                }}
                className="w-fit max-w-2xl rounded-2xl bg-black/55 px-5 py-2.5"
              >
                {ENDING_ART[idx].caption}
              </p>
            );
          })()}
        </div>
      )}

      {ending === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/45">
          <div className="panel pop p-5 sm:p-7 w-full max-w-md text-center max-h-[94dvh] overflow-y-auto">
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

function HomeMedallionIcon() {
  return (
    <img
      src="/sprites/touch_home.png"
      alt=""
      aria-hidden="true"
      className="w-full h-full object-contain pointer-events-none"
    />
  );
}

function SettingsIcon() {
  return (
    <img
      src="/sprites/touch_settings.png"
      alt=""
      aria-hidden="true"
      className="w-full h-full object-contain pointer-events-none"
    />
  );
}

function TouchBtn({
  src,
  caption,
  aria,
  k,
  set,
  disabled = false,
  sizePx = 64,
  offset = { dx: 0, dy: 0 },
  className = "",
}: {
  src: string;
  caption?: string;
  aria: string;
  k: keyof Game["touch"];
  set: (k: keyof Game["touch"], v: boolean) => void;
  disabled?: boolean;
  sizePx?: number;
  offset?: { dx: number; dy: number };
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
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        transform: `translate(${offset.dx}px, ${offset.dy}px)`,
      }}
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

const GFX_OPTIONS: Array<{ id: GraphicsQuality; label: string }> = [
  { id: "low", label: "کم" },
  { id: "medium", label: "متوسط" },
  { id: "high", label: "بالا" },
];

function SettingsModal({
  settings,
  muted,
  onToggleMute,
  onChange,
  onOpenLayoutEditor,
  onReset,
  onClose,
}: {
  settings: GameSettings;
  muted: boolean;
  onToggleMute: () => void;
  onChange: (next: GameSettings) => void;
  onOpenLayoutEditor: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 sm:p-4">
      <div className="panel pop p-3.5 sm:p-5 w-full max-w-xl max-h-[95dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 inline-flex">
              <SettingsIcon />
            </span>
            <h2 className="text-lg sm:text-2xl font-black text-amber-100">تنظیمات</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            بازگشت
          </button>
        </div>

        <div className="space-y-2.5 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Master Sound + Background Music */}
            <div className="flex items-center justify-between gap-2 bg-black/35 border border-amber-300/20 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? "روشن کردن صدا" : "خاموش کردن صدا"}
                  title={muted ? "روشن کردن صدا" : "خاموش کردن صدا"}
                  className="touch-btn w-10 h-10 sm:w-11 sm:h-11 rounded-full shrink-0 cursor-pointer"
                >
                  <SoundIcon muted={muted} />
                </button>
                <div>
                  <div className="font-bold text-amber-100">صدا و موسیقی</div>
                  <div className="text-[11px] text-amber-200/70">
                    {muted ? "کلِ صدا خاموش" : "صدا روشن"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange({ ...settings, musicEnabled: !settings.musicEnabled })}
                className={`px-3 py-1.5 rounded-lg font-bold border transition cursor-pointer shrink-0 ${
                  settings.musicEnabled
                    ? "bg-amber-400/25 border-amber-300 text-amber-100"
                    : "bg-slate-900/60 border-slate-500/40 text-slate-300"
                }`}
              >
                موسیقی: {settings.musicEnabled ? "روشن" : "خاموش"}
              </button>
            </div>

            {/* Graphics Quality */}
            <div className="bg-black/35 border border-amber-300/20 rounded-xl px-3 py-2">
              <div className="font-bold text-amber-100 mb-1.5">کیفیتِ گرافیک</div>
              <div className="grid grid-cols-3 gap-1.5">
                {GFX_OPTIONS.map((opt) => {
                  const active = settings.graphics === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ ...settings, graphics: opt.id })}
                      className={`py-1.5 rounded-lg font-bold border transition cursor-pointer ${
                        active
                          ? "bg-amber-400/25 border-amber-300 text-amber-50 shadow-[0_0_10px_rgba(255,195,90,0.3)]"
                          : "bg-black/30 border-amber-300/20 text-amber-200/75"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Touch Button Size */}
          <div className="bg-black/35 border border-amber-300/20 rounded-xl px-3 py-2">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-amber-100">ابعادِ دکمه‌های لمسی</span>
              <span className="text-amber-200 font-bold tabular-nums">
                {fa(Math.round(settings.buttonScale * 100))}٪
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0.75}
                max={1.45}
                step={0.05}
                value={settings.buttonScale}
                onChange={(e) => onChange({ ...settings, buttonScale: clampButtonScale(Number(e.target.value)) })}
                aria-label="ابعادِ دکمه‌های لمسی"
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div
                className="shrink-0 rounded-full border border-amber-300/45 bg-black/40 flex items-center justify-center p-1"
                style={{
                  width: `${Math.round(38 * settings.buttonScale)}px`,
                  height: `${Math.round(38 * settings.buttonScale)}px`,
                }}
              >
                <img src="/sprites/touch_up.png" alt="" aria-hidden="true" className="w-full h-full object-contain" />
              </div>
            </div>
          </div>

          {/* Touch Button Position Editor */}
          <div className="flex gap-2 pt-0.5">
            <button
              type="button"
              className="btn flex-1 py-2 text-xs sm:text-sm min-h-[40px]"
              onClick={onOpenLayoutEditor}
            >
              تنظیمِ جای دکمه‌ها در صفحه
            </button>
            <button
              type="button"
              className="btn btn-ghost py-2 px-5 text-xs sm:text-sm min-h-[40px]"
              onClick={onReset}
            >
              پیش‌فرض
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LayoutEditorOverlay({
  settings,
  onChange,
  onResetOffsets,
  onDone,
}: {
  settings: GameSettings;
  onChange: (nextOffsets: GameSettings["buttonOffsets"]) => void;
  onResetOffsets: () => void;
  onDone: () => void;
}) {
  const dragRef = useRef<{
    key: ControlKey;
    startX: number;
    startY: number;
    baseDx: number;
    baseDy: number;
  } | null>(null);
  const [activeKey, setActiveKey] = useState<ControlKey | null>(null);

  const items: Array<{ key: ControlKey; src: string; label: string; baseSize: number }> = [
    { key: "left", src: "/sprites/touch_left.png", label: "چپ", baseSize: 64 },
    { key: "right", src: "/sprites/touch_right.png", label: "راست", baseSize: 64 },
    { key: "interact", src: "/sprites/touch_interact.png", label: "تعامل", baseSize: 64 },
    { key: "up", src: "/sprites/touch_up.png", label: "پرش", baseSize: 74 },
  ];

  const onBtnDown = (key: ControlKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setActiveKey(key);
    dragRef.current = {
      key,
      startX: e.clientX,
      startY: e.clientY,
      baseDx: settings.buttonOffsets[key].dx,
      baseDy: settings.buttonOffsets[key].dy,
    };
  };

  const onBtnMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const rawDx = Math.round(d.baseDx + (e.clientX - d.startX));
    const rawDy = Math.round(d.baseDy + (e.clientY - d.startY));
    const maxW = Math.max(220, Math.round(window.innerWidth * 0.45));
    const maxH = Math.max(160, Math.round(window.innerHeight * 0.55));
    const clampedDx = Math.max(-maxW, Math.min(maxW, rawDx));
    const clampedDy = Math.max(-maxH, Math.min(48, rawDy));
    onChange({
      ...settings.buttonOffsets,
      [d.key]: { dx: clampedDx, dy: clampedDy },
    });
  };

  const onBtnUp = () => {
    dragRef.current = null;
    setActiveKey(null);
  };

  const renderDraggable = (it: (typeof items)[number]) => {
    const sz = Math.round(it.baseSize * settings.buttonScale);
    const off = settings.buttonOffsets[it.key];
    const isActive = activeKey === it.key;
    return (
      <button
        key={it.key}
        type="button"
        onPointerDown={onBtnDown(it.key)}
        onPointerMove={onBtnMove}
        onPointerUp={onBtnUp}
        onPointerCancel={onBtnUp}
        aria-label={`جابجایی ${it.label}`}
        style={{
          width: `${sz}px`,
          height: `${sz}px`,
          transform: `translate(${off.dx}px, ${off.dy}px)`,
        }}
        className={`relative rounded-full border-2 border-dashed cursor-grab active:cursor-grabbing flex items-center justify-center touch-none transition-shadow ${
          isActive
            ? "border-amber-200 bg-amber-400/25 shadow-[0_0_24px_rgba(255,210,122,0.85)] z-30"
            : "border-amber-300/75 bg-[#0e101c]/65"
        }`}
      >
        <img src={it.src} alt="" aria-hidden="true" className="w-[88%] h-[88%] object-contain pointer-events-none" />
        <span className="absolute -top-5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-amber-100 pointer-events-none whitespace-nowrap">
          {it.label}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#060913]/82 backdrop-blur-sm select-none overflow-hidden">
      <div className="absolute inset-x-0 top-3 z-40 flex flex-col items-center gap-2 px-4 pointer-events-none">
        <div className="hud-cluster px-4 py-2 text-xs sm:text-sm text-amber-100 font-bold text-center">
          هر دکمه را بگیرید، به جای دلخواه بکشید و رها کنید
        </div>
        <div className="flex items-center gap-3 pointer-events-auto">
          <button type="button" className="btn btn-ghost btn-sm px-8" onClick={onResetOffsets}>
            بازنشانیِ چیدمان
          </button>
          <button type="button" className="btn btn-sm px-8" onClick={onDone}>
            ذخیره و بازگشت
          </button>
        </div>
      </div>

      {/* Interactive mirror of gameplay button dock */}
      <div
        dir="ltr"
        className="absolute inset-x-0 bottom-0 flex justify-between items-end px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-3">
          {renderDraggable(items[0])}
          {renderDraggable(items[1])}
        </div>
        <div className="flex items-end gap-3">
          {renderDraggable(items[2])}
          {renderDraggable(items[3])}
        </div>
      </div>
    </div>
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
