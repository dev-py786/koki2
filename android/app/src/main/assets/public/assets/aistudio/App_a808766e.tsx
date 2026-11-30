import { useCallback, useEffect, useRef, useState } from "react";
import { Game, type Hud } from "./game/engine";
import { LEVELS, MEMORIES, TRUTH, type Obj } from "./game/levels";
import { PuzzleModal } from "./puzzles/Puzzles";
import { isMuted, setMuted, sfx, unlockAudio } from "./game/audio";
import { addScore, clearSave, fa, loadSave, loadScores, qualifies, type HighScore } from "./game/storage";

type Screen = "menu" | "game" | "scores" | "credits" | "howto";
type Ending = null | "cine" | "menu" | "watch" | "credits";

const CH_NAMES = LEVELS.map((f) => f().name);
const CH_GOALS = LEVELS.map((f) => f().goal);
const END_LINES = [
  { t: 0.8, s: "کلیدِ کوک در دستانِ کوچکت سنگینی می‌کند..." },
  { t: 3.2, s: "عروسک کلید را در دلِ خورشید می‌چرخاند." },
  { t: 5.4, s: "تپش آرام می‌گیرد. چرخ‌ها می‌چرخند، بخار بلند می‌شود." },
  { t: 8.2, s: "رباتهای شهر یکی‌یکی بیدار می‌شوند..." },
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
  const [isTouch, setIsTouch] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches);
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
      setTimeout(() => setIntro((v) => (v === i ? null : v)), 3200);
    }, 600);
  }, []);

  const offerScore = useCallback((score: number, chapter: number, won: boolean) => {
    if (qualifies(score)) setNameEntry({ score, chapter, won });
  }, []);

  useEffect(() => {
    const g = new Game(canvasRef.current!, {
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
        if (s.puzzle) { setPuzzle(null); return; }
        if (s.memory || s.truth) { setMemory(null); setTruth(false); return; }
        setPaused((p) => !p);
      },
    });
    gameRef.current = g;
    const unlock = () => unlockAudio();
    const touch = () => setIsTouch(true);
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    window.addEventListener("touchstart", touch, { passive: true });
    return () => {
      g.destroy();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("touchstart", touch);
    };
  }, [showToast, offerScore]);

  // engine pause sync
  useEffect(() => {
    const g = gameRef.current;
    if (g) g.paused = !!(paused || puzzle || memory || truth);
  }, [paused, puzzle, memory, truth]);

  // ending timeline
  useEffect(() => {
    if (ending !== "cine") return;
    const start = performance.now();
    const id = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      setEndT(t);
      if (t > 17) {
        clearInterval(id);
        setEnding("menu");
        const g = gameRef.current!;
        offerScore(g.run.score, 5, true);
      }
    }, 100);
    return () => clearInterval(id);
  }, [ending, offerScore]);

  const resetOverlays = () => {
    setPuzzle(null); setPaused(false); setMemory(null); setTruth(false); setGameOver(false); setChDone(null); setEnding(null); setNameEntry(null); setHud(null);
  };

  const startNew = () => {
    resetOverlays();
    setScreen("game");
    gameRef.current!.newGame();
    showIntro(0);
  };
  const continueGame = () => {
    const s = loadSave();
    if (!s) return startNew();
    resetOverlays();
    setScreen("game");
    gameRef.current!.continueGame(s);
    showIntro(s.run.chapter);
  };
  const restartChapter = () => {
    const g = gameRef.current!;
    resetOverlays();
    g.restartChapter();
    showIntro(g.chIdx);
  };
  const toMenu = () => {
    resetOverlays();
    gameRef.current!.loadMenu();
    setScreen("menu");
    setHasSave(!!loadSave());
  };
  const nextChapter = () => {
    const g = gameRef.current!;
    setChDone(null);
    g.nextChapter();
    showIntro(g.chIdx + 1);
  };

  // keyboard shortcuts for overlays
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const s = st.current;
      if (s.nameEntry) return;
      if (s.gameOver && (e.code === "KeyR" || e.code === "Enter")) { e.preventDefault(); restartChapter(); }
      else if (s.chDone && (e.code === "Enter" || e.code === "Space")) { e.preventDefault(); nextChapter(); }
      else if ((s.memory || s.truth) && (e.code === "Enter" || e.code === "Space")) { e.preventDefault(); setMemory(null); setTruth(false); }
      else if (s.screen === "menu" && e.code === "Enter") { e.preventDefault(); hasSave ? continueGame() : startNew(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const setTouchKey = useCallback((key: keyof Game["touch"], v: boolean) => {
    const g = gameRef.current;
    if (g) g.touch[key] = v;
  }, []);

  const toggleMute = () => { setMuted(!muted); setMutedS(!muted); };

  const playing = screen === "game" && !ending;
  const energy = hud?.energy ?? 100;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05070f] crt select-none">
      <div className="absolute inset-0">
        <canvas ref={canvasRef} className="block" />
      </div>

      {/* ---------- MENU ---------- */}
      {screen === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-gradient-to-b from-black/60 via-black/30 to-black/70">
          <svg viewBox="-60 -60 120 120" className="absolute w-[70vmin] h-[70vmin] opacity-10 spin-slow pointer-events-none">
            <circle r="40" fill="none" stroke="#d9a441" strokeWidth="10" strokeDasharray="8 6" />
            <circle r="24" fill="none" stroke="#d9a441" strokeWidth="4" />
          </svg>
          <div className="relative text-center max-w-xl w-full fade-up">
            <div className="text-amber-300/70 tracking-[0.4em] text-xs sm:text-sm mb-2">THE LAST WIND</div>
            <h1 className="text-6xl sm:text-8xl font-black text-amber-200 title-glow leading-tight">آخرین کوک</h1>
            <p className="mt-4 text-amber-50/75 text-sm sm:text-base leading-8 max-w-md mx-auto">
              شهر خوابیده و یخ‌زده است. خورشیدِ چرخ‌دنده‌ای بالای برج از حرکت ایستاده. عروسکی کوکی، با تپشی کوچک در سینه، از کارگاهِ خاموش راه می‌افتد...
            </p>
            <div className="mt-7 flex flex-col items-center gap-3">
              {hasSave && <button className="btn w-64 text-lg" onClick={continueGame}>ادامه از جای امن</button>}
              <button className={`btn w-64 text-lg ${hasSave ? "btn-ghost" : ""}`} onClick={startNew}>شروعِ تازه</button>
              <div className="flex gap-2 flex-wrap justify-center">
                <button className="btn btn-ghost text-sm" onClick={() => setScreen("howto")}>راهنما</button>
                <button className="btn btn-ghost text-sm" onClick={() => { setScores(loadScores()); setScreen("scores"); }}>جدولِ امتیاز</button>
                <button className="btn btn-ghost text-sm" onClick={() => setScreen("credits")}>سازندگان</button>
                <button className="btn btn-ghost text-sm" onClick={toggleMute}>{muted ? "🔇" : "🔊"}</button>
              </div>
            </div>
            <div className="mt-6 text-xs text-amber-100/40">{isTouch ? "با دکمه‌های لمسی بازی کن" : "Enter برای شروع — جهت‌ها/WASD حرکت · فاصله پرش · E تعامل · Esc توقف"}</div>
          </div>
        </div>
      )}

      {screen === "howto" && (
        <Modal onClose={() => setScreen("menu")} title="راهنما">
          <ul className="space-y-3 text-sm leading-7 text-amber-50/85">
            <li>💛 <b>تپش</b>: هر قدم و پرش از کوکت کم می‌کند. بایست تا کمی برگردد؛ کنارِ <b>بشکهٔ روغن</b> و <b>چرخ‌دندهٔ ذخیره</b> تند پر می‌شود. نزدیکِ خاموشی تصویر تیره می‌شود.</li>
            <li>🛢️ <b>روغن</b>: قطره‌ها را جمع کن؛ چرخ‌های خشک را با آن آزاد کن.</li>
            <li>✦ <b>پاره‌های خاطره</b>: پس از گشودنِ قفلِ اصلیِ هر فصل ظاهر می‌شوند. کلیدِ کوک تنها با چهار پاره برداشتنی است.</li>
            <li>⚙️ <b>جای امن</b>: چرخ‌دنده‌های ذخیره، پیشرفت را خودکار ذخیره می‌کنند. با خاموش شدنِ تپش، یک کوکِ یدک از دست می‌رود و از آنجا بیدار می‌شوی.</li>
            <li>⌨️ جهت‌ها/WASD: حرکت و نردبان · فاصله/Z: پرش · E/Enter: تعامل · Esc/P: توقف</li>
            <li>🏆 امتیاز: روغن، معماها، خاطره‌ها و سرعتِ پایانِ هر فصل.</li>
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
            <p><b className="text-amber-200">آخرین کوک</b> — بازیِ معمایی-سکویی دربارهٔ عروسکی کوکی و خورشیدی که از حرکت ایستاد.</p>
            <p>طراحی، روایت و کد: کارگاهِ کوچکِ میانِ چرخ‌ها</p>
            <p>گرافیک و صدا: تمام‌روندی (Procedural) با Canvas و WebAudio</p>
            <p>قلم: وزیرمتن</p>
            <p className="text-amber-300/80 pt-2">«با دستِ خودش ساخت.»</p>
          </div>
        </Modal>
      )}

      {/* ---------- HUD ---------- */}
      {playing && hud && (
        <div className="absolute inset-x-0 top-0 z-20 p-2 sm:p-3 flex items-start justify-between gap-2 pointer-events-none">
          <div className="flex flex-col gap-1.5 bg-black/35 rounded-2xl px-3 py-2 border border-amber-300/20 backdrop-blur-sm">
            <div className="text-[11px] sm:text-xs text-amber-200/80 font-semibold">فصل {fa(hud.chapter + 1)} — {CH_NAMES[hud.chapter]}</div>
            <div className="flex items-center gap-2">
              <span className={`text-lg ${hud.low ? "heart text-red-400" : "text-amber-300"}`} style={{ animationDuration: hud.low ? "0.5s" : "1.2s" }}>❤</span>
              <div className="w-28 sm:w-40 h-3 rounded-full bg-black/60 overflow-hidden border border-amber-200/30">
                <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${Math.max(0, energy)}%`, background: hud.low ? "linear-gradient(90deg,#ff4a3a,#ff8a5a)" : "linear-gradient(90deg,#ff9a3a,#ffd27a)", boxShadow: "0 0 10px #ffb347" }} />
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span title="روغن" className="text-amber-300">🛢️ {fa(hud.oil)}</span>
              <span title="خاطره‌ها" className="flex gap-0.5">
                {[1, 2, 3, 4].map((m) => (
                  <span key={m} className={hud.memories.includes(m) ? "text-violet-300 drop-shadow-[0_0_6px_#d6a8ff]" : "text-white/20"}>✦</span>
                ))}
              </span>
              <span key={flashLife} title="کوک‌های یدک" className={`flex gap-0.5 ${flashLife ? "shake" : ""}`}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={i < hud.lives ? "text-amber-200" : "text-white/15"}>⚿</span>
                ))}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="bg-black/35 rounded-2xl px-3 py-2 border border-amber-300/20 text-left backdrop-blur-sm">
              <div className="text-[10px] text-amber-200/60">امتیاز</div>
              <div className="text-lg sm:text-xl font-black text-amber-100 tabular-nums">{fa(hud.score)}</div>
            </div>
            <button className="pointer-events-auto btn btn-ghost !px-3 !py-2" onClick={() => setPaused(true)} aria-label="توقف">❚❚</button>
          </div>
        </div>
      )}

      {playing && hud?.prompt && !puzzle && !paused && (
        <div className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none ${isTouch ? "bottom-36" : "bottom-6"}`}>
          <div className="bg-black/60 border border-amber-300/40 rounded-xl px-4 py-2 text-sm sm:text-base text-amber-50 flex items-center gap-2 whitespace-nowrap">
            <kbd className="bg-amber-300 text-black rounded px-2 font-black">{isTouch ? "✋" : "E"}</kbd>
            {hud.prompt}
          </div>
        </div>
      )}

      {toast && screen === "game" && (
        <div key={toast.id} className="toast absolute left-1/2 top-24 sm:top-20 z-30 pointer-events-none w-[min(92vw,560px)]" style={{ animationDuration: `${Math.min(6, 2.4 + toast.text.length * 0.035)}s` }}>
          <div className="bg-[#120e18]/90 border border-amber-300/40 rounded-xl px-4 py-3 text-center text-sm sm:text-base leading-7 text-amber-50 shadow-2xl">{toast.text}</div>
        </div>
      )}

      {intro !== null && playing && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="text-center fade-up bg-black/40 px-8 py-5 rounded-3xl backdrop-blur-sm">
            <div className="text-amber-300/80 text-sm tracking-widest">فصل {fa(intro + 1)}</div>
            <div className="text-4xl sm:text-6xl font-black text-amber-100 title-glow my-2">{CH_NAMES[intro]}</div>
            <div className="text-amber-50/80 text-sm sm:text-base">{CH_GOALS[intro]}</div>
          </div>
        </div>
      )}

      {/* ---------- TOUCH ---------- */}
      {playing && isTouch && !puzzle && !paused && !gameOver && !chDone && !memory && !truth && (
        <div dir="ltr" className="absolute inset-x-0 bottom-0 z-20 flex justify-between items-end p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none">
          <div className="grid grid-cols-3 grid-rows-2 gap-2 pointer-events-auto">
            <span />
            <TouchBtn label="▲" k="up" set={setTouchKey} className="w-14 h-14" />
            <span />
            <TouchBtn label="◀" k="left" set={setTouchKey} className="w-16 h-16 text-2xl" />
            <TouchBtn label="▼" k="down" set={setTouchKey} className="w-14 h-14" />
            <TouchBtn label="▶" k="right" set={setTouchKey} className="w-16 h-16 text-2xl" />
          </div>
          <div className="flex items-end gap-3 pointer-events-auto">
            <TouchBtn label="✋" k="interact" set={setTouchKey} className="w-16 h-16 text-2xl" />
            <TouchBtn label="پرش" k="jump" set={setTouchKey} className="w-20 h-20 text-lg" />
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
            gameRef.current!.solve(puzzle);
            setPuzzle(null);
          }}
        />
      )}

      {paused && playing && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="panel pop p-6 w-full max-w-sm text-center">
            <h2 className="text-3xl font-black text-amber-100 mb-1">توقف</h2>
            <p className="text-amber-200/60 text-sm mb-5">چرخ‌ها لحظه‌ای نفس می‌کشند.</p>
            <div className="flex flex-col gap-2.5">
              <button className="btn" onClick={() => setPaused(false)}>ادامه</button>
              <button className="btn btn-ghost" onClick={() => { setPaused(false); gameRef.current!.returnToSafe(); }}>بازگشت به جای امن</button>
              <button className="btn btn-ghost" onClick={restartChapter}>شروعِ دوبارهٔ فصل</button>
              <button className="btn btn-ghost" onClick={toggleMute}>صدا: {muted ? "خاموش" : "روشن"}</button>
              <button className="btn btn-ghost" onClick={toMenu}>منوی اصلی</button>
            </div>
          </div>
        </div>
      )}

      {memory !== null && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/80 backdrop-blur-sm p-4" onClick={() => setMemory(null)}>
          <div className="panel pop p-6 sm:p-8 w-full max-w-md text-center crt-on" style={{ borderColor: "#d6a8ff88", boxShadow: "0 0 80px rgba(214,168,255,0.35)" }}>
            <div className="text-5xl text-violet-200 drop-shadow-[0_0_20px_#d6a8ff] mb-2">✦</div>
            <div className="text-violet-300/80 text-sm">{memory === 5 ? "پارهٔ پنهان" : `پارهٔ خاطره ${fa(memory)} از ${fa(4)}`}</div>
            <h2 className="text-3xl font-black text-violet-100 my-2">{MEMORIES[memory].title}</h2>
            <p className="text-violet-50/85 leading-8">{MEMORIES[memory].text}</p>
            <button className="btn mt-5" onClick={() => setMemory(null)}>به یاد آوردم</button>
          </div>
        </div>
      )}

      {truth && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0a0418]/85 backdrop-blur-sm p-4">
          <div className="panel pop p-6 sm:p-8 w-full max-w-md text-center crt-on" style={{ borderColor: "#d6a8ff88" }}>
            <div className="text-violet-300/80 text-sm mb-1">مُهر شکست</div>
            <h2 className="text-3xl font-black text-violet-100 mb-3">حقیقتِ خاطره</h2>
            <p className="text-violet-50/90 leading-8">{TRUTH}</p>
            <button className="btn mt-5" onClick={() => setTruth(false)}>ادامه</button>
          </div>
        </div>
      )}

      {chDone && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="panel pop p-6 sm:p-8 w-full max-w-sm text-center crt-on">
            <div className="text-amber-300/80 text-sm">فصل {fa(chDone.chapter + 1)} کامل شد</div>
            <h2 className="text-3xl font-black text-amber-100 my-2">{CH_NAMES[chDone.chapter]}</h2>
            <div className="grid grid-cols-2 gap-2 my-4 text-sm">
              <Stat k="زمان" v={`${fa(Math.floor(chDone.time / 60))}:${fa(String(Math.floor(chDone.time % 60)).padStart(2, "0"))}`} />
              <Stat k="پاداش" v={`+${fa(chDone.bonus)}`} />
              <Stat k="روغن" v={fa(gameRef.current?.run.oil ?? 0)} />
              <Stat k="امتیاز" v={fa(gameRef.current?.run.score ?? 0)} />
            </div>
            <button className="btn w-full" onClick={nextChapter}>به سوی {CH_NAMES[chDone.chapter + 1]} ←</button>
          </div>
        </div>
      )}

      {gameOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#100406]/80 backdrop-blur-sm p-4">
          <div className="panel pop p-6 sm:p-8 w-full max-w-sm text-center">
            <div className="text-5xl mb-2 opacity-70">⚙</div>
            <h2 className="text-3xl font-black text-red-200">کوک تمام شد</h2>
            <p className="text-amber-100/70 text-sm mt-2">تپش خاموش شد و کوکِ یدکی نماند.</p>
            <div className="text-4xl font-black text-amber-100 my-4 tabular-nums">{fa(gameRef.current?.run.score ?? 0)}</div>
            {nameEntry && <NameEntry entry={nameEntry} onDone={(l) => { setScores(l); setNameEntry(null); }} />}
            <div className="flex flex-col gap-2.5 mt-3">
              <button className="btn" onClick={restartChapter}>دوباره (R)</button>
              <button className="btn btn-ghost" onClick={startNew}>از آغاز</button>
              <button className="btn btn-ghost" onClick={toMenu}>منوی اصلی</button>
            </div>
          </div>
        </div>
      )}

      {ending === "cine" && (
        <div className="absolute inset-x-0 bottom-[8%] z-30 flex flex-col items-center gap-2 px-6 pointer-events-none">
          {END_LINES.filter((l) => endT >= l.t).slice(-2).map((l) => (
            <p key={l.t} className={`fade-up text-center font-semibold text-amber-50 drop-shadow-[0_2px_6px_#000] ${l.t > 12 ? "text-2xl sm:text-3xl text-amber-100 title-glow font-black" : "text-base sm:text-xl"}`}>{l.s}</p>
          ))}
        </div>
      )}

      {ending === "menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/30">
          <div className="panel pop p-6 sm:p-8 w-full max-w-md text-center">
            <h2 className="text-4xl font-black text-amber-100 title-glow">طلوع</h2>
            <p className="text-amber-50/80 leading-8 mt-3">خورشید دوباره می‌چرخد — برای شهری که صبح را از یاد برده بود.</p>
            <div className="text-amber-200/70 text-sm mt-4">امتیازِ نهایی</div>
            <div className="text-4xl font-black text-amber-100 tabular-nums">{fa(gameRef.current?.run.score ?? 0)}</div>
            {nameEntry && <NameEntry entry={nameEntry} onDone={(l) => { setScores(l); setNameEntry(null); }} />}
            <div className="flex flex-col gap-2.5 mt-5">
              <button className="btn" onClick={() => setEnding("watch")}>تماشای طلوع</button>
              <button className="btn btn-ghost" onClick={() => setEnding("credits")}>سازندگان</button>
              <button className="btn btn-ghost" onClick={() => { setScores(loadScores()); setScreen("scores"); setEnding(null); gameRef.current!.loadMenu(); }}>جدولِ امتیاز</button>
              <button className="btn btn-ghost" onClick={startNew}>شروعِ دوباره</button>
            </div>
          </div>
        </div>
      )}

      {ending === "watch" && (
        <button className="absolute inset-0 z-30 flex items-end justify-center pb-6 text-amber-100/50 text-sm" onClick={() => setEnding("menu")}>
          برای بازگشت لمس کن
        </button>
      )}
    </div>
  );
}

function TouchBtn({ label, k, set, className = "" }: { label: string; k: keyof Game["touch"]; set: (k: keyof Game["touch"], v: boolean) => void; className?: string }) {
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
    <button className={`touch-btn ${on ? "on" : ""} ${className}`} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={(e) => e.preventDefault()}>
      {label}
    </button>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="panel pop p-6 w-full max-w-lg max-h-full overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-black text-amber-100">{title}</h2>
          <button className="btn btn-ghost !px-3 !py-1" onClick={onClose}>بازگشت</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="bg-black/30 rounded-xl py-2 border border-amber-300/15">
      <div className="text-amber-200/60 text-xs">{k}</div>
      <div className="text-amber-50 font-bold text-lg tabular-nums">{v}</div>
    </div>
  );
}

function ScoreTable({ scores }: { scores: HighScore[] }) {
  if (!scores.length) return <p className="text-center text-amber-100/60 py-6">هنوز امتیازی ثبت نشده. نخستین کوک را تو بزن!</p>;
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-amber-300/70 text-xs">
          <th className="py-1 text-right">#</th>
          <th className="text-right">نام</th>
          <th>فصل</th>
          <th className="text-left">امتیاز</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((s, i) => (
          <tr key={i} className={`border-t border-amber-300/10 ${i === 0 ? "text-amber-200 font-bold" : "text-amber-50/85"}`}>
            <td className="py-2">{fa(i + 1)}</td>
            <td>{s.name} {s.won && <span title="طلوع">☀</span>}</td>
            <td className="text-center">{s.won ? "پایان" : fa(s.chapter + 1)}</td>
            <td className="text-left tabular-nums">{fa(s.score)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function NameEntry({ entry, onDone }: { entry: { score: number; chapter: number; won: boolean }; onDone: (l: HighScore[]) => void }) {
  const [name, setName] = useState(() => localStorage.getItem("ak-name") || "");
  const submit = () => {
    const n = name.trim() || "عروسک";
    localStorage.setItem("ak-name", n);
    onDone(addScore({ name: n.slice(0, 16), score: entry.score, chapter: entry.chapter, won: entry.won, date: Date.now() }));
  };
  return (
    <form className="mt-3 flex gap-2 items-center" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="نامت برای جدولِ امتیاز" className="flex-1 min-w-0 bg-black/40 border border-amber-300/40 rounded-lg px-3 py-2 text-amber-50 outline-none focus:border-amber-300" onKeyDown={(e) => e.stopPropagation()} />
      <button className="btn !py-2" type="submit">ثبت 🏆</button>
    </form>
  );
}
