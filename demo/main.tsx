import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Pack, type PackFinish, type PackHandle, type PackPattern, type TearDirection } from "foilpack";
import "./demo.css";

// The mark from the personal site, as path data in a 100 by 100 box.
const MARK = "M50 6 5 75 50 94 95 75ZM41 20 50 26 59 20M50 26V94M5 75 50 54 95 75";

const PALETTES: Record<string, { colors: string[]; ink: string; foil: string; page: string }> = {
  Obsidian: { colors: ["#0b0b10", "#2b2838", "#c9a45c", "#f1dfae"], ink: "#f3ead7", foil: "#e9c877", page: "#0e0e13" },
  Royal: { colors: ["#071447", "#1c46c9", "#7dd3fc", "#e0f2fe"], ink: "#eaf2ff", foil: "#e6ebf5", page: "#080d24" },
  Crimson: { colors: ["#4a0611", "#c2122d", "#ff9aa5", "#ffd9c2"], ink: "#ffeedd", foil: "#f0cf85", page: "#16070a" },
  Emerald: { colors: ["#04281e", "#0f8a5f", "#7ff0c0", "#d8ffe9"], ink: "#e8fff4", foil: "#e6ebf5", page: "#06120e" },
  Pearl: { colors: ["#f2efe8", "#cfc9bb", "#b8a26a", "#8a7a4a"], ink: "#22212a", foil: "#d9b869", page: "#ece8df" },
  Sunny: { colors: ["#ffc936", "#ff5b3a", "#f6a9c0", "#12805a"], ink: "#16141f", foil: "#fff4d6", page: "#fff6df" },
  Lime: { colors: ["#0c0b12", "#1c1a27", "#dffb08", "#dffb08"], ink: "#dffb08", foil: "#dffb08", page: "#0c0b12" },
};
const DARK_PAGES = new Set(["Obsidian", "Royal", "Crimson", "Emerald", "Lime"]);
const PATTERNS: PackPattern[] = ["rays", "aurora", "facet", "lines", "plain"];
const FINISHES: PackFinish[] = ["metal", "holo", "gloss", "satin"];

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="chips">
      <legend>{label}</legend>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </fieldset>
  );
}

function useFps() {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let t0 = performance.now();
    const tick = (t: number) => {
      frames++;
      if (t - t0 >= 500) {
        setFps(Math.round((frames * 1000) / (t - t0)));
        frames = 0;
        t0 = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return fps;
}

function App() {
  const params = new URLSearchParams(location.search);
  const [palette, setPalette] = useState(params.get("palette") ?? "Obsidian");
  const [pattern, setPattern] = useState<PackPattern>((params.get("pattern") as PackPattern) ?? "rays");
  const [finish, setFinish] = useState<PackFinish>((params.get("finish") as PackFinish) ?? "metal");
  const [dir, setDir] = useState<TearDirection>("ltr");
  const [progress, setProgress] = useState(Number(params.get("open") ?? 0));
  const [opened, setOpened] = useState(false);
  const [log, setLog] = useState("Drag across the pack to tear it. Or click it.");
  const pack = useRef<PackHandle>(null);
  const fps = useFps();
  const p = PALETTES[palette] ?? PALETTES.Obsidian;
  const still = params.has("still");
  // ?bare leaves the tear amount out of React state, to measure the library by itself.
  const bare = params.has("bare");

  useEffect(() => {
    document.documentElement.style.setProperty("--page", p.page);
    document.documentElement.dataset.dark = DARK_PAGES.has(palette) ? "1" : "";
  }, [p.page, palette]);

  return (
    <main>
      <section className="stage">
        <Pack
          ref={pack}
          className="pack"
          design={{ ...p, pattern, finish, logo: { path: MARK }, title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "12 stories inside" }}
          tearDirection={dir}
          open={bare ? undefined : progress}
          idle={!still}
          onTearStart={() => setLog("onTearStart")}
          onTear={bare ? undefined : (v) => setProgress(v)}
          onTearEnd={(will) => setLog(`onTearEnd(${will ? "will open" : "springs back"})`)}
          onOpen={() => {
            setOpened(true);
            setLog("onOpen");
          }}
        >
          <div className="cards" aria-hidden={!opened}>
            {[0, 1, 2, 3, 4].map((i) => (
              <article key={i} className="card" style={{ "--i": i - 2 } as React.CSSProperties}>
                <b>Story {i + 1}</b>
                <span>Card shells and foils come next.</span>
              </article>
            ))}
          </div>
        </Pack>
      </section>

      <aside className="panel">
        <h1>foilpack</h1>
        <p className="lead">A foil pack you tear open by hand. No 3D engine.</p>
        <Chips label="Colors" value={palette} options={Object.keys(PALETTES)} onChange={setPalette} />
        <Chips label="Artwork" value={pattern} options={PATTERNS} onChange={setPattern} />
        <Chips label="Finish" value={finish} options={FINISHES} onChange={setFinish} />
        <Chips label="Tear from" value={dir} options={["ltr", "rtl"] as const} onChange={setDir} />
        <label className="slider">
          <span>Tear amount {progress.toFixed(2)}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.001}
            value={progress}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v < 0.999) setOpened(false);
              setProgress(v);
            }}
          />
        </label>
        <div className="row">
          <button type="button" className="go" onClick={() => pack.current?.open()}>
            Open it
          </button>
          <button
            type="button"
            onClick={() => {
              pack.current?.reset();
              setProgress(0);
              setOpened(false);
              setLog("Sealed again.");
            }}
          >
            Seal again
          </button>
        </div>
        <p className="log">
          <code>{log}</code>
          <span>{fps} fps</span>
        </p>
      </aside>
    </main>
  );
}

// StrictMode on purpose: it mounts everything twice in development, as Next.js does.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
