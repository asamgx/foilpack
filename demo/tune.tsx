import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Card, Pack, flagship, ticket, classic, type PackHandle, type Theme } from "foilpack";
import { CARDS, MARK, PICTURES } from "./sample";
import "./demo.css";

// Every fine control, with its limits. Slide past a limit in code and the library pulls the value back.
const CONTROLS = [
  ["Creases", "creases.amount", 0, 2, 1], ["", "creases.size", 0.5, 2, 1], ["", "creases.pleats", 0, 2, 1], ["", "creases.ribs", 0, 2, 1],
  ["Tear", "tear.at", 0.09, 0.3, 0.12], ["", "tear.ragged", 0, 2, 1], ["", "tear.curl", 0.5, 2, 1], ["", "tear.seconds", 0.4, 3, 0.95],
  ["Shape", "shape.puff", 0, 0.3, 0.095], ["", "shape.waist", 0, 0.15, 0.045], ["", "shape.teeth", 4, 60, 26],
  ["Motion", "motion.tilt", 0, 2, 1], ["", "motion.sway", 0, 2, 1], ["", "motion.float", 0, 2, 1], ["", "motion.spring", 0.5, 2, 1],
  ["Light", "light.angle", -180, 180, 0], ["", "light.exposure", 0.5, 1.6, 1], ["", "light.lip", 0, 2, 1],
  ["Finish", "finish.metal", 0, 1, 1], ["", "finish.holo", 0, 1, 0], ["", "finish.coat", 0, 1, 0.6], ["", "finish.rough", 0, 1, 0.34],
  ["Card", "card.thickness", 0, 3, 1], ["", "card.bend", 0, 3, 1], ["", "card.shadow", 0, 1, 0.55], ["", "card.tiltRange", 0, 2, 1],
] as const;

const THEMES: Record<string, Theme> = { flagship, ticket, classic };
type Values = Record<string, number>;
const group = (v: Values, name: string) => Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith(name + ".")).map(([k, n]) => [k.slice(name.length + 1), n]));

function App() {
  const [v, setV] = useState<Values>(() => Object.fromEntries(CONTROLS.map(([, key, , , def]) => [key, def])));
  const [themeName, setThemeName] = useState("flagship");
  const [ownFinish, setOwnFinish] = useState(false);
  const pack = useRef<PackHandle>(null);
  const theme = THEMES[themeName];
  const card = group(v, "card");
  return (
    <main style={{ gridTemplateColumns: "minmax(0, 1fr) 380px" }}>
      <section className="stage" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "center", background: themeName === "classic" ? "#f3ecdc" : "#0c0c11" }}>
        <Pack
          ref={pack}
          style={{ width: "100%", aspectRatio: "4 / 5" }}
          theme={theme}
          creases={group(v, "creases")}
          tear={group(v, "tear")}
          shape={group(v, "shape")}
          motion={group(v, "motion")}
          light={group(v, "light")}
          design={{ title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "12 stories inside", logo: MARK, ...(ownFinish ? { finish: group(v, "finish") } : {}) }}
        />
        <Card style={{ width: "min(100%, 300px)", justifySelf: "center" }} theme={theme} content={CARDS[1]} art={PICTURES[1]} light={group(v, "light")} thickness={card.thickness} bend={card.bend} shadow={card.shadow} tiltRange={card.tiltRange} {...(ownFinish ? { finish: group(v, "finish") } : {})} />
      </section>
      <aside className="panel" style={{ overflowY: "auto", maxHeight: "100dvh", gap: 6 }}>
        <h1 style={{ fontSize: 20 }}>Fine control</h1>
        <fieldset className="chips">
          <legend>Style</legend>
          {Object.keys(THEMES).map((n) => (
            <button key={n} type="button" aria-pressed={n === themeName} onClick={() => setThemeName(n)}>{n}</button>
          ))}
          <button type="button" aria-pressed={ownFinish} onClick={() => setOwnFinish((o) => !o)}>finish by numbers</button>
        </fieldset>
        {CONTROLS.map(([heading, key, lo, hi]) => (
          <label key={key} className="slider" style={{ gridTemplateColumns: "150px 1fr 44px", alignItems: "center", gap: 8, marginTop: heading ? 10 : 0 }}>
            <span style={{ opacity: heading ? 1 : 0.6 }}>{heading ? `${heading}: ` : ""}{key.split(".")[1]}</span>
            <input type="range" min={lo} max={hi} step={(hi - lo) / 200} value={v[key]} disabled={key.startsWith("finish.") && !ownFinish} onChange={(e) => setV({ ...v, [key]: Number(e.target.value) })} />
            <code style={{ fontSize: 11, textAlign: "right" }}>{v[key].toFixed(2)}</code>
          </label>
        ))}
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="go" onClick={() => pack.current?.open()}>Open it</button>
          <button type="button" onClick={() => pack.current?.reset()}>Seal again</button>
          <button type="button" onClick={() => setV(Object.fromEntries(CONTROLS.map(([, key, , , def]) => [key, def])))}>Defaults</button>
        </div>
      </aside>
    </main>
  );
}

document.documentElement.dataset.dark = "1";
document.documentElement.style.setProperty("--page", "#0c0c11");
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
