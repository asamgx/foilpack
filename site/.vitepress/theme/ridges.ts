/** A landscape of ridges, drawn from five colours: sky, sun, then ridges from far to near. */
export function ridges([sky, sun, ...hills]: string[], seed: number) {
  return (ctx: CanvasRenderingContext2D, { width: w, height: h, layer }: { width: number; height: number; layer: "color" | "mask" }) => {
    const color = layer === "color";
    ctx.fillStyle = color ? sky : "#000";
    ctx.fillRect(0, 0, w, h);
    const sx = w * (0.5 + 0.2 * Math.sin(seed * 2.4)), sy = h * 0.34, r = w * 0.17;
    if (color) {
      const g = ctx.createRadialGradient(sx, sy, r * 0.8, sx, sy, w * 0.75);
      g.addColorStop(0, sun);
      g.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = color ? sun : "#00cc00";
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    hills.forEach((hill, k) => {
      const base = h * (0.42 + k * 0.1);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += w / 96) {
        const t = x / w;
        const y = Math.sin(t * 5.1 + seed * 1.7 + k * 2.3) * 0.045 + Math.sin(t * 11.3 + seed * 3.1 + k) * 0.018 + Math.abs(Math.sin(t * 3.2 + seed + k * 1.4)) * -0.06;
        ctx.lineTo(x, base + y * h);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = color ? hill : "#000";
      ctx.fill();
    });
  };
}
