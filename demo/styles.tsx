import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Pack, Stage, StageCard, arcade, chrome, classic, deal, defineTheme, flagship, paper, playful, type StageHandle, type Theme } from "foilpack";
import { CARDS, MARK, PICTURES, sceneMask } from "./sample";
import "./demo.css";

// A look made from Flagship by changing a few values, to show styles are plain config.
const royal = defineTheme(flagship, { name: "royal", colors: ["#0a1740", "#16307a", "#7dd3fc", "#e0f2fe"], ink: "#e7eefc", foil: "#dfe6f2" });

const ROWS: { label: string; theme: Theme; page: string; ink: string }[] = [
  { label: "Flagship", theme: flagship, page: "#0c0c11", ink: "#ece6d8" },
  { label: "Classic", theme: classic, page: "#f3ecdc", ink: "#1d1a16" },
  { label: "Chrome", theme: chrome, page: "#dfe3e8", ink: "#0e1a2b" },
  { label: "Arcade", theme: arcade, page: "#0d0b1d", ink: "#f4f1de" },
  { label: "Paper", theme: paper, page: "#dcd6c8", ink: "#1f1d1a" },
  { label: "Playful", theme: playful, page: "#fff3d6", ink: "#16141f" },
  { label: "Flagship, recoloured with defineTheme", theme: royal, page: "#060a1e", ink: "#e7eefc" },
];

function Row({ row, orbit, still }: { row: (typeof ROWS)[number]; orbit: boolean; still: boolean }) {
  const stage = useRef<StageHandle>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Three cards laid out side by side. The pack beside them is a separate element.
    const cards = stage.current?.cards ?? [];
    if (cards.length) void deal(cards, [{ x: -1.0 }, { x: 0 }, { x: 1.0 }], { stagger: 0 });
  }, [ready]);
  return (
    <section style={{ background: row.page, color: row.ink, padding: "14px 24px 6px" }}>
      <h2 style={{ margin: 0, fontSize: 13, fontWeight: 500, opacity: 0.7 }}>{row.label}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 3fr", maxWidth: 1240, margin: "0 auto", alignItems: "center" }}>
        <Pack theme={row.theme} control={orbit ? "orbit" : "tear"} idle={!still} hint={!still} design={{ title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "12 stories inside", logo: MARK }} />
        <Stage ref={stage} theme={row.theme} hidden idle={!still} fit={0.9} style={{ aspectRatio: "11 / 5" }}>
          {CARDS.map((content, i) => (
            <StageCard key={content.title} ref={i === 2 ? () => setReady(true) : undefined} content={content} art={PICTURES[i]} artMask={i === 0 ? sceneMask : undefined} interactive />
          ))}
        </Stage>
      </div>
    </section>
  );
}

function App() {
  const params = new URLSearchParams(location.search);
  const [orbit, setOrbit] = useState(params.has("orbit"));
  const only = params.get("only");
  return (
    <div style={{ fontFamily: "system-ui, sans-serif" }}>
      <p style={{ position: "fixed", right: 16, top: 8, zIndex: 5, margin: 0 }}>
        <button type="button" aria-pressed={orbit} onClick={() => setOrbit((o) => !o)} style={{ background: "#fff", color: "#111" }}>
          {orbit ? "Turn packs freely: on" : "Turn packs freely: off"}
        </button>
      </p>
      {ROWS.filter((r) => !only || only.split(",").includes(r.theme.name)).map((row) => (
        <Row key={row.label} row={row} orbit={orbit} still={params.has("still")} />
      ))}
    </div>
  );
}

document.documentElement.style.setProperty("--page", "#0c0c11");
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
