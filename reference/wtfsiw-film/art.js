// What's printed on a pack. One drawing for both packs, so only the foil differs. layer "mask": red = metal, green = holo, blue = raised.
export const LOOKS = {
  noir: { name: "Noir", bg: ["#23242e", "#0b0c10"], ink: "#fdfcf5", foil: "#dffb08", deep: "#0b0c10", line: "rgba(253,252,245,.09)", glow: "#dffb08" },
  lime: { name: "Lime", bg: ["#ecff4a", "#b9d400"], ink: "#0e0f13", foil: "#15161c", deep: "#7f9200", line: "rgba(14,15,19,.13)", glow: "#dffb08" },
  curtain: { name: "Curtain", bg: ["#8d74e6", "#33246b"], ink: "#fdfcf5", foil: "#fdf3c8", deep: "#1d1442", line: "rgba(255,255,255,.1)", glow: "#bca6ff" },
};
const wrap = (ctx, text, width, most) => {
  const out = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  if (out.length > most) { out.length = most; out[most - 1] = out[most - 1].replace(/\s?\S*$/, "…"); }
  return out;
};
export function draw(ctx, { width: w, height: h, crimp, layer = "color" }, { look, name, note, count, only }) {
  const L = LOOKS[look], color = layer === "color", text = layer === "text", metal = "#ff00ff", holo = "#00ff00";
  const u = w / 100;
  const paint = (c, m) => (text ? "transparent" : color ? c : m); // "text": only the small words, laid over the light so they stay readable
  const g = ctx.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.4, h * 0.7);
  g.addColorStop(0, L.bg[0]); g.addColorStop(1, L.bg[1]);
  ctx.fillStyle = paint(g, "#000"); ctx.fillRect(0, 0, w, h);
  if (look === "curtain") {
    for (let i = 0; i < 11; i++) {
      const x = (i / 11) * w, f = ctx.createLinearGradient(x, 0, x + w / 11, 0);
      f.addColorStop(0, "rgba(16,8,48,.62)"); f.addColorStop(0.45, "rgba(226,214,255,.34)"); f.addColorStop(1, "rgba(16,8,48,.62)");
      ctx.fillStyle = paint(f, "#000"); ctx.fillRect(x, 0, w / 11 + 1, h);
    }
  } else {
    // A projector's beam, out of the letters
    ctx.save(); ctx.translate(w / 2, h * 0.37);
    for (let i = 0; i < 40; i++) {
      ctx.rotate((Math.PI * 2) / 40); ctx.fillStyle = paint(L.line, i % 2 ? "#003300" : "#000");
      if (i % 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(h, -h * 0.038); ctx.lineTo(h, h * 0.038); ctx.fill(); }
    }
    ctx.restore();
  }
  // The two crimped ends
  for (const y of [0, h - crimp]) {
    ctx.fillStyle = paint(L.foil, "#ff0000"); ctx.fillRect(0, y, w, crimp);
    ctx.fillStyle = paint("rgba(0,0,0,.26)", "#000"); ctx.fillRect(0, y ? y : crimp - u * 0.6, w, u * 0.6);
  }
  // Small words under the top end
  ctx.textBaseline = "alphabetic"; ctx.fillStyle = text ? L.ink : paint(L.ink, "#000");
  ctx.font = `700 ${u * 3.5}px "Space Grotesk"`; ctx.letterSpacing = `${u * 0.12}px`;
  const top = crimp + h * 0.105;
  ctx.textAlign = "left"; ctx.fillText("One sealed evening", u * 9, top);
  ctx.textAlign = "right"; ctx.fillText(`${count} ${count === 1 ? "pick" : "picks"}`, w - u * 9, top);
  // The name, as big as it goes
  ctx.letterSpacing = "0px"; ctx.textAlign = "center";
  const big = (text, y, wide) => {
    ctx.font = '100px "WTFSIW Cut"';
    const m = ctx.measureText(text), k = (w * wide) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight), size = 100 * k, tall = 1.16;
    ctx.save(); ctx.translate(w / 2 - ((m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) * k, y); ctx.scale(1, tall); ctx.font = `${size}px "WTFSIW Cut"`;
    if (color) { ctx.fillStyle = look === "lime" ? "rgba(255,255,255,.4)" : "rgba(0,0,0,.42)"; ctx.fillText(text, 0, u * 0.9); }
    ctx.fillStyle = paint(L.foil, metal); ctx.fillText(text, 0, 0); ctx.restore();
    return m.actualBoundingBoxAscent * k * tall;
  };
  const probe = (text, wide) => { ctx.font = '100px "WTFSIW Cut"'; const m = ctx.measureText(text); return (m.actualBoundingBoxAscent * 1.16 * w * wide) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight); };
  const one = probe("WTF", 0.82), two = probe("SIW", 0.82), start = top + h * 0.035;
  big("WTF", start + one, 0.82); big("SIW", start + one + two + h * 0.018, 0.82);
  // The stub: who it's from
  const y0 = Math.max(start + one + two + h * 0.055, h * 0.665), y1 = h - crimp - h * 0.04, x0 = u * 8, x1 = w - u * 8, r = u * 2.6;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0);
  const mid = (y0 + y1) / 2;
  ctx.lineTo(x1, mid - r); ctx.arc(x1, mid, r, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, mid + r); ctx.arc(x0, mid, r, Math.PI / 2, -Math.PI / 2, true); ctx.closePath();
  ctx.fillStyle = paint("#fdfcf5", "#000"); ctx.fill();
  if (!color && !text) return;
  ctx.textAlign = "left"; ctx.fillStyle = "#0e0f13"; ctx.letterSpacing = "0px";
  const x = x0 + u * 6, wide = x1 - x0 - u * 12;
  let size = 7.2; const who = name ? `From ${name}` : "From somebody";
  do ctx.font = `700 ${u * size}px "Space Grotesk"`; while (ctx.measureText(who).width > wide && (size -= 0.3) > 3.5);
  ctx.fillText(who, x, y0 + u * 10);
  ctx.font = `600 ${u * 4.1}px Manrope`; ctx.fillStyle = "#43444f";
  wrap(ctx, note || (only ? "Fate picks. No arguing." : "Tear here. Watch that."), wide, 2).forEach((l, i) => ctx.fillText(l, x, y0 + u * (16.6 + i * 5.4)));
}
export const fonts = () => Promise.all(['100px "WTFSIW Cut"', '700 20px "Space Grotesk"', "600 20px Manrope"].map((f) => document.fonts.load(f, "WTFSIW")));
