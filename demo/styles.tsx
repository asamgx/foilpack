import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Card, Pack, classic, defineTheme, flagship, type Theme } from "foilpack";
import { CARDS, MARK, PICTURES, sceneMask } from "./sample";
import "./demo.css";

// A third look made from Flagship by changing a few values, to show styles are plain config.
const royal = defineTheme(flagship, { name: "royal", colors: ["#071447", "#1c46c9", "#7dd3fc", "#e0f2fe"], ink: "#eaf2ff", foil: "#e6ebf5" });

const ROWS: { label: string; theme: Theme; page: string; ink: string }[] = [
  { label: "Flagship", theme: flagship, page: "#0c0c11", ink: "#f3ead7" },
  { label: "Classic", theme: classic, page: "#f3ecdc", ink: "#1d1a16" },
  { label: "Flagship, recoloured with defineTheme", theme: royal, page: "#060a1e", ink: "#eaf2ff" },
];

function App() {
  const params = new URLSearchParams(location.search);
  const [orbit, setOrbit] = useState(params.has("orbit"));
  const still = params.has("still");
  const tilt = still ? { x: Number(params.get("tx") ?? 0.35), y: Number(params.get("ty") ?? -0.25) } : undefined;
  const only = params.get("only");
  return (
    <div style={{ fontFamily: "system-ui, sans-serif" }}>
      <p style={{ position: "fixed", right: 16, top: 8, zIndex: 5, margin: 0 }}>
        <button type="button" aria-pressed={orbit} onClick={() => setOrbit((o) => !o)} style={{ background: "#fff", color: "#111" }}>
          {orbit ? "Turn freely: on" : "Turn freely: off"}
        </button>
      </p>
      {ROWS.filter((r) => !only || r.theme.name === only).map((row) => (
        <section key={row.label} style={{ background: row.page, color: row.ink, padding: "18px 24px 8px" }}>
          <h2 style={{ margin: "0 0 4px", fontSize: 15, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.7 }}>{row.label}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4, maxWidth: 1240, margin: "0 auto" }}>
            <Pack
              theme={row.theme}
              control={orbit ? "orbit" : "tear"}
              idle={!still}
              hint={!still}
              design={{ title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "12 stories inside", logo: MARK }}
            />
            {CARDS.map((content, i) => (
              <Card key={content.title} theme={row.theme} content={content} art={PICTURES[i]} artMask={i === 0 ? sceneMask : undefined} control={orbit ? "orbit" : "tilt"} idle={!still} tilt={tilt} flipped={params.has("back")} />
            ))}
          </div>
        </section>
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
