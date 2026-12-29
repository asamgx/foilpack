import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Stage, StageCard, classic, fan, flagship, flip, pile, present, reveal, rise, type CardContent, type StageHandle } from "foilpack";
import { CARDS, MARK, PICTURES, sceneMask } from "./sample";
import "./demo.css";

// Five cards from three pieces of sample content.
const DECK: (CardContent & { picture: string })[] = [0, 1, 2, 0, 1].map((k, i) => ({
  ...CARDS[k],
  number: `0${i + 1} / 05`,
  rarity: ["common", "uncommon", "rare", "epic", "legendary"][i],
  title: ["First Light", "Night Shift", "Summit", "Low Tide", "Encore"][i],
  picture: PICTURES[i % PICTURES.length],
}));

function App() {
  const params = new URLSearchParams(location.search);
  const theme = params.get("theme") === "classic" ? classic : flagship;
  const stage = useRef<StageHandle>(null);
  const [log, setLog] = useState("Tear the pack open.");
  const [shown, setShown] = useState(-1);
  const cards = () => stage.current?.cards ?? [];
  const dark = theme === flagship;

  return (
    <main style={{ display: "block", padding: 16, background: dark ? "#0c0c11" : "#f3ecdc", minHeight: "100dvh", color: dark ? "#f3ead7" : "#1d1a16" }}>
      <Stage
        ref={stage}
        theme={theme}
        fit={0.5}
        style={{ width: "min(100%, 1000px)", aspectRatio: "3 / 2", margin: "0 auto" }}
        design={{ title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "5 stories inside", logo: MARK }}
        onOpen={async () => {
          setLog("onOpen: the stack rises, then fans into a hand");
          await rise(cards());
          await fan(cards());
          setLog("Click a card to bring it forward. Click it again to turn it over.");
        }}
        onContext={(ok) => setLog(ok ? "WebGL is back" : "No WebGL: show a plain version here")}
      >
        {DECK.map(({ picture, ...content }, i) => (
          <StageCard key={i} content={content} art={picture} artMask={i === 0 ? sceneMask : undefined} interactive>
            <button
              type="button"
              aria-label={`${content.title}, ${content.rarity}`}
              style={{ position: "absolute", inset: 0, background: "none", border: 0, borderRadius: "4%", cursor: "pointer" }}
              onClick={async () => {
                const c = cards()[i];
                if (shown === i) return void flip(c);
                if (shown >= 0) await fan(cards(), { stagger: 0 });
                setShown(i);
                setLog(`${content.title} (${content.rarity})`);
                await (i >= 2 ? reveal(c) : present(c));
              }}
            />
          </StageCard>
        ))}
      </Stage>
      <p style={{ textAlign: "center", display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => stage.current?.open()}>Open</button>
        <button type="button" onClick={() => (setShown(-1), fan(cards()))}>Hand</button>
        <button type="button" onClick={() => (setShown(-1), pile(cards(), { x: 0.9, y: -0.2 }))}>Pile</button>
        <button type="button" onClick={() => (setShown(-1), fan(cards(), { spread: 0.34, radius: 2.1, scale: 0.42, y: 0.1 }))}>Wide fan</button>
      </p>
      <p style={{ textAlign: "center", opacity: 0.7, fontSize: 13 }}>{log}</p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
