import { expect, test } from "./setup";

test("the built-in frames keep every word on the card and apart, whatever its shape", async ({ page }) => {
  const bad = await page.evaluate(() => {
    const content = {
      title: "Night Harbour",
      kicker: "Category",
      number: "07 / 12",
      rarity: "rare",
      facts: [{ label: "Power", value: "88" }, { label: "Speed", value: "91" }, { label: "Year", value: "2026" }],
      text: "A sentence or two about this card, long enough to wrap onto a second line.",
    };
    type Box = { what: string; x0: number; y0: number; x1: number; y1: number };
    let boxes: Box[] = [];
    let on: HTMLCanvasElement | null = null;
    const note = (ctx: CanvasRenderingContext2D, what: string, x0: number, y0: number, x1: number, y1: number) => {
      const m = ctx.getTransform();
      const at = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => m.transformPoint({ x, y }));
      const xs = at.map((p) => p.x), ys = at.map((p) => p.y);
      boxes.push({ what, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
    };
    const proto = CanvasRenderingContext2D.prototype;
    const { fillText, drawImage } = proto;
    proto.fillText = function (text, x, y) {
      if (this.canvas === on) {
        const m = this.measureText(text);
        note(this, text, x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent);
      }
      fillText.call(this, text, x, y);
    };
    proto.drawImage = function (this: CanvasRenderingContext2D, image: CanvasImageSource, x: number, y: number, w: number, h: number) {
      if (this.canvas === on) note(this, `pixel text ${boxes.length}`, x, y + h * 0.2, x + w, y + h * 0.8);
      (drawImage as (...a: unknown[]) => void).call(this, image, x, y, w, h);
    } as typeof drawImage;

    const bad: string[] = [];
    const w = 512;
    for (const theme of [F.flagship, F.classic, F.chrome, F.arcade, F.paper, F.playful, F.ticket, F.halftone]) {
      for (const shape of [0.5, 0.6, 0.8, 1, 1.2, 1.3, 1.4, 2, 2.4]) {
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = Math.round(w * shape);
        on = cv;
        boxes = [];
        theme.frame(cv.getContext("2d")!, {
          width: w, height: cv.height, layer: "color", colors: theme.colors as [string, string, string, string], ink: theme.ink, foil: theme.foil,
          font: theme.fontFamily ?? "sans-serif", mono: theme.monoFamily ?? "monospace", content, art: null, hasArt: false, rarity: 2, surface: F.surfaceFor("color"),
        });
        if (boxes.length < 5) bad.push(`${theme.name} at ${shape}: only ${boxes.length} pieces of text were seen`);
        for (const b of boxes) if (b.x0 < 0 || b.y0 < 0 || b.x1 > w || b.y1 > cv.height) bad.push(`${theme.name} at ${shape}: "${b.what}" leaves the card`);
        boxes.forEach((a, i) => {
          for (const b of boxes.slice(i + 1)) {
            const across = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
            const down = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
            const least = Math.min(a.y1 - a.y0, b.y1 - b.y0);
            const sameRow = Math.abs((a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2) < least * 0.35;
            if (a.what !== b.what && !sameRow && across > 1 && down > least * 0.15) bad.push(`${theme.name} at ${shape}: "${a.what}" and "${b.what}" overlap`);
          }
        });
      }
    }
    return bad;
  });
  expect(bad).toEqual([]);
});
