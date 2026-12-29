// A page that React hides and shows again with <Activity>, the way Next.js keeps a page
// you navigated away from. While hidden, effects are cleaned up and state is kept, so the
// pack and the stage are built a second time on the same elements.
import { Activity, StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Pack, Stage, StageCard, flagship } from "foilpack";

function App() {
  const [shown, setShown] = useState(true);
  const [opens, setOpens] = useState(0);
  const [stageOpens, setStageOpens] = useState(0);
  return (
    <StrictMode>
      <button id="toggle" type="button" onClick={() => setShown((s) => !s)}>
        {shown ? "Hide the page" : "Show the page"}
      </button>
      <output id="opens">{opens}</output> <output id="stage-opens">{stageOpens}</output>
      <Activity mode={shown ? "visible" : "hidden"}>
        <div style={{ display: "flex" }}>
          <Pack className="the-pack" style={{ width: 320, height: 400 }} design={{ title: "Unwrapped" }} onOpen={() => setOpens((n) => n + 1)} />
          <Stage className="the-stage" style={{ width: 320, height: 400 }} theme={flagship} onOpen={() => setStageOpens((n) => n + 1)}>
            <StageCard content={{ title: "One" }} />
          </Stage>
        </div>
      </Activity>
    </StrictMode>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
