import type { StageCardOptions } from "@asamgx/foilpack";
import { seeThrough } from "./crop";

export interface Piece {
  value: unknown;
  name: string;
  ts?: string;
  js?: string;
}
export interface Written {
  stage: Record<string, unknown>;
  card: Record<string, unknown>;
  cards: Pick<StageCardOptions, "content" | "art" | "artMask">[];
  pieces: Piece[];
  faces?: Piece;
  layOut?: Piece;
  opening?: string;
  stagger?: number;
  spring: { stiffness?: number; damping?: number };
  comesForward: "present" | "reveal";
  named?: (picture: HTMLCanvasElement, file: string) => void;
}

const FROM_LIBRARY = /^import (type )?\{ (.+) \} from "@asamgx\/foilpack";\n/gm;
const indent = (text: string, by: number) => text.replace(/\n/g, "\n" + "  ".repeat(by));

export function writeCode(w: Written, kind: "react" | "plain"): string {
  const react = kind === "react";
  const pieces = new Map(w.pieces.map((p) => [p.value, p]));
  const values = new Set<string>();
  const types = new Set<string>();
  const declared = new Map<string, string>();
  const pictures = new Map<unknown, string>();
  let left = false;

  const use = (p: Piece) => {
    if (p.ts === undefined) {
      values.add(p.name);
      return p.name;
    }
    if (declared.has(p.name)) return p.name;
    const body = (react ? p.ts : (p.js ?? p.ts)).replace(FROM_LIBRARY, (_all, type, names: string) => {
      for (const n of names.split(", ")) {
        if (type || n.startsWith("type ")) types.add(n.replace("type ", ""));
        else values.add(n);
      }
      return "";
    });
    declared.set(p.name, body.replace(/^export (?=const|async|function)/gm, "").trim());
    return p.name;
  };
  const text = (v: unknown): string => {
    const known = pieces.get(v);
    if (known) return use(known);
    if (typeof v === "function" || (typeof v === "object" && v !== null && "frame" in v && "back" in v)) {
      left = true;
      return "undefined";
    }
    const own = typeof HTMLCanvasElement !== "undefined" && v instanceof HTMLCanvasElement;
    if (own || (typeof v === "string" && v.startsWith("blob:"))) {
      if (!pictures.has(v)) {
        const file = `your-picture-${pictures.size + 1}.${own && seeThrough(v) ? "png" : "jpg"}`;
        pictures.set(v, `/${file}`);
        if (own) w.named?.(v, file);
      }
      return JSON.stringify(pictures.get(v));
    }
    if (typeof v !== "object" || v === null) return JSON.stringify(v) ?? "undefined";
    if (Array.isArray(v)) {
      const items = v.map(text);
      return items.join(", ").length < 90 ? `[${items.join(", ")}]` : `[\n${items.map((i) => `  ${indent(i, 1)},\n`).join("")}]`;
    }
    const rows = fields(v as Record<string, unknown>);
    const flat = `{ ${rows.join(", ")} }`;
    if (!rows.length) return "{}";
    return flat.length < 90 && !flat.includes("\n") ? flat : `{\n${rows.map((r) => `  ${indent(r, 1)},\n`).join("")}}`;
  };
  const fields = (o: Record<string, unknown>) =>
    Object.entries(o)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => {
        const t = text(v);
        return t === k ? k : `${/^[a-z_$][\w$]*$/i.test(k) ? k : JSON.stringify(k)}: ${t}`;
      });
  const props = (o: Record<string, unknown>) =>
    Object.entries(o)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => {
        const t = text(v);
        return t.startsWith('"') && !/[\\&]/.test(t) ? `${k}=${t}` : `${k}={${t}}`;
      });

  const cards = `[\n${w.cards.map((c) => `  ${indent(text(c), 1)},\n`).join("")}]`;
  const faces = w.faces && use(w.faces);
  [w.opening ? "" : "rise", w.opening === "revealAll" ? "revealAll" : "", w.comesForward].filter(Boolean).forEach((n) => values.add(n));
  values.add("fan");
  const gap = w.stagger === undefined ? "" : `, { stagger: ${w.stagger} }`;
  const layOut = w.layOut ? `${use(w.layOut)}(all)` : `fan(all${gap})`;
  const opening = w.opening === "revealAll" ? "revealAll(all)" : `${w.opening}(all, { contents: cards.map((card) => card.content) })`;
  const spring = text(w.spring);
  if (spring === "{}") values.add("flip");
  const turn = spring === "{}" ? "flip(all[i])" : `all[i].to({ rotY: (Math.round(all[i].pose.rotY / Math.PI) + 1) * Math.PI }, ${spring})`;
  const tall = Number(w.stage.cardAspect ?? 1.4);
  const fit = tall > 1.6 ? `, { scale: Math.min(1, (all[i].room.height * 0.85) / (all[i].room.card * ${tall})) }` : "";
  const front = react ? "inFront.current" : "inFront";
  const all = react ? "stage.current!.cards" : "stage.cards";
  const moves = (deep: number) => ({
    open: indent(`const all = ${all};\n// A turned card can be tapped too.\nfor (const card of all) card.overlay.style.backfaceVisibility = "visible";\n${w.opening ? `await ${opening};\n${front} = -1;` : `await rise(all);\n${w.layOut ? `await ${layOut};\n${front} = -1;` : `${front} = -1;\nawait ${layOut};`}`}`, deep),
    tap: indent(`if (${front} === undefined) return;\nconst all = ${all};\nif (${front} === i) return void ${turn};\n${front} = i;\nvoid fan(all, { stagger: 0 });\nvoid ${w.comesForward}(all[i]${fit});`, deep),
  });

  let main: string;
  if (react) {
    ["Stage", "StageCard"].forEach((n) => values.add(n));
    ["StageCardOptions", "StageHandle"].forEach((n) => types.add(n));
    const m = moves(2);
    const own = [...props(w.card), ...(faces ? [`{...${faces}}`] : []), "{...card}"];
    main = `const cards: StageCardOptions[] = ${cards};

export function CardPack() {
  const stage = useRef<StageHandle>(null);
  const inFront = useRef<number | undefined>(undefined);

  const tap = (i: number) => {
    ${m.tap}
  };

  return (
    <Stage
      ref={stage}
      style={{ width: "100%", height: 600 }}
${props(w.stage).map((p) => `      ${indent(p, 3)}\n`).join("")}      onOpen={async () => {
        ${indent(moves(0).open, 4)}
      }}
    >
      {cards.map((card, i) => (
        <StageCard key={i}${own.map((p) => `\n          ${indent(p, 5)}`).join("")}
        >
          <button
            type="button"
            aria-label={card.content?.title ?? \`Card \${i + 1}\`}
            onClick={() => tap(i)}
            style={{ position: "absolute", inset: 0, padding: 0, border: 0, background: "none", cursor: "pointer" }}
          />
        </StageCard>
      ))}
    </Stage>
  );
}`;
  } else {
    values.add("mountStage");
    const own = [...fields(w.card), ...(faces ? [`...${faces}`] : []), "...card"];
    main = `const cards = ${cards};

let inFront;
const stage = mountStage(document.getElementById("pack"), {
${fields(w.stage).map((f) => `  ${indent(f, 1)},\n`).join("")}  onOpen: async () => {
    ${moves(2).open}
  },
});

function tap(i) {
  ${moves(1).tap}
}

cards.forEach((card, i) => {
  const { overlay } = stage.addCard({
${own.map((f) => `    ${indent(f, 2)},\n`).join("")}  });
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", card.content?.title ?? \`Card \${i + 1}\`);
  button.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; background: none; cursor: pointer";
  button.addEventListener("click", () => tap(i));
  overlay.append(button);
});`;
  }

  const names = [...[...values].sort(), ...(react ? [...types].sort().map((t) => `type ${t}`) : [])];
  const notes = [
    react ? "" : '// The page needs a place for it: <div id="pack" style="width: 100%; height: 600px"></div>',
    pictures.size ? "// Put your own pictures where the /your-picture paths point, or change the paths." : "",
    left ? "// This style is not part of foilpack, so what it draws itself is left out here." : "",
    w.stage.hidden || w.stage.interactive === false ? "// Nobody can tear this pack by hand, so call open() on the stage yourself." : "",
  ].filter(Boolean);
  return [
    ...notes,
    ...(react ? ['import { useRef } from "react";'] : []),
    `import { ${names.join(", ")} } from "@asamgx/foilpack${react ? "" : "/core"}";`,
    "",
    ...[...declared.values()].map((d) => d + "\n"),
    main,
    "",
  ].join("\n");
}
