import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Card, type ArtSource, type HoloPattern } from "foilpack";
import "./demo.css";

const MARK = "M50 6 5 75 50 94 95 75ZM41 20 50 26 59 20M50 26V94M5 75 50 54 95 75";

// Test art as SVG markup: one string for the printed picture, one for the mask.
// Mask: red = bare metal, green = holo, blue = raised.
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 700" width="500" height="700">${body}</svg>`;
const frame = (stroke: string) =>
  `<rect x="22" y="22" width="456" height="656" rx="16" fill="none" stroke="${stroke}" stroke-width="5"/>
   <rect x="34" y="34" width="432" height="632" rx="9" fill="none" stroke="${stroke}" stroke-width="1.5"/>`;
const words = (fill: string) =>
  `<text x="250" y="560" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="800" font-size="46" letter-spacing="7" fill="${fill}">FIRST LIGHT</text>
   <text x="46" y="70" font-family="Helvetica Neue, Arial, sans-serif" font-weight="600" font-size="17" letter-spacing="4" fill="${fill}">07 / 12</text>
   <text x="454" y="70" text-anchor="end" font-family="Helvetica Neue, Arial, sans-serif" font-weight="600" font-size="17" letter-spacing="4" fill="${fill}">RARE</text>`;
const mark = (stroke: string, w: number) => `<g transform="translate(130 140) scale(2.4)" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"><path d="${MARK}"/></g>`;

const SETS: Record<string, { a: string; b: string; foil: string }> = {
  Obsidian: { a: "#2b2838", b: "#08080c", foil: "#e9c877" },
  Royal: { a: "#1c46c9", b: "#071447", foil: "#e6ebf5" },
  Crimson: { a: "#c2122d", b: "#3a050d", foil: "#f0cf85" },
};

function art(set: { a: string; b: string; foil: string }): { front: { color: ArtSource; mask: ArtSource }; back: { color: ArtSource; mask: ArtSource } } {
  const bg = `<defs><linearGradient id="g" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${set.a}"/><stop offset="1" stop-color="${set.b}"/></linearGradient>
    <radialGradient id="r" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="${set.a}"/><stop offset="1" stop-color="${set.b}" stop-opacity="0"/></radialGradient></defs>
    <rect width="500" height="700" fill="url(#g)"/><rect width="500" height="700" fill="url(#r)"/>`;
  return {
    front: {
      color: svg(`${bg}${frame(set.foil)}${mark(set.foil, 3.2)}${words(set.foil)}<rect x="46" y="596" width="408" height="1.5" fill="${set.foil}"/>
        <text x="250" y="632" text-anchor="middle" font-family="Helvetica Neue, Arial, sans-serif" font-weight="500" font-size="15" letter-spacing="3" fill="${set.foil}" opacity=".8">THE YEAR IT ALL STARTED</text>`),
      // Holo across the picture area, stamped metal for frame, mark and title.
      mask: svg(`<rect width="500" height="700" fill="#000"/><rect x="34" y="92" width="432" height="400" fill="#0f0"/>
        ${frame("#f0f")}${mark("#f0f", 3.2)}${words("#f0f")}<rect x="46" y="596" width="408" height="1.5" fill="#f00"/>`),
    },
    back: {
      color: svg(`${bg}${frame(set.foil)}<g transform="translate(-10 20)">${mark(set.foil, 2.2)}</g>`),
      mask: svg(`<rect width="500" height="700" fill="#0f0"/>${frame("#f0f")}<g transform="translate(-10 20)">${mark("#f0f", 2.2)}</g>`),
    },
  };
}

const PATTERNS: HoloPattern[] = ["rays", "ice", "lines", "dots", "plain"];

function App() {
  const params = new URLSearchParams(location.search);
  const [flipped, setFlipped] = useState(params.has("back"));
  const still = params.has("still");
  const names = Object.keys(SETS);
  return (
    <main style={{ display: "block", padding: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, maxWidth: 1200, margin: "0 auto" }}>
        {names.map((n, i) => {
          const a = art(SETS[n]);
          return (
            <Card
              key={n}
              {...a}
              finish={i === 0 ? "gloss" : i === 1 ? "holo" : "metal"}
              holoPattern={(params.get("pattern") as HoloPattern) ?? PATTERNS[i]}
              texture={i === 2 ? "linen" : "none"}
              edge={SETS[n].foil}
              flipped={flipped}
              idle={!still}
              tilt={still ? { x: Number(params.get("tx") ?? 0.5), y: Number(params.get("ty") ?? -0.3) } : undefined}
            >
              <a href="#story" style={{ position: "absolute", left: "9%", bottom: "3.2%", font: "600 11px system-ui", color: SETS[n].foil, letterSpacing: "0.12em" }}>
                READ THE STORY
              </a>
            </Card>
          );
        })}
      </div>
      <p style={{ textAlign: "center" }}>
        <button type="button" onClick={() => setFlipped((f) => !f)}>
          Flip
        </button>
      </p>
    </main>
  );
}

document.documentElement.style.setProperty("--page", "#0c0c11");
document.documentElement.dataset.dark = "1";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
