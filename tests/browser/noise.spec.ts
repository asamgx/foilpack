import { expect, test } from "./setup";

// Draws the foil's noise by itself and looks for jumps between neighbouring pixels. Smooth
// noise changes a little from pixel to pixel; noise whose cells do not meet has cliffs along
// straight lines, which on a pack show as a grid. Some phones round differently depending on
// how a cell was reached, so the test also draws the noise with every neighbouring cell
// reached through a slightly wrong multiplication, as such a phone would.
const biggestJump = (noise: string) => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const gl = c.getContext("webgl2")!;
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader failed");
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, make(gl.VERTEX_SHADER, "#version 300 es\nin vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a*2.-1.,0.,1.);}"));
  // Sixteen cells across, moved well away from zero, as a seed does.
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\n${noise}\nin vec2 v;out vec4 o;void main(){o=vec4(vec3(vnoise(v*16.+vec2(913.,417.))),1.);}`));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const px = new Uint8Array(256 * 256 * 4);
  gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let worst = 0, spread = 0;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 255; x++) {
      const here = px[(y * 256 + x) * 4];
      worst = Math.max(worst, Math.abs(here - px[(y * 256 + x + 1) * 4]), y < 255 ? Math.abs(here - px[((y + 1) * 256 + x) * 4]) : 0);
      spread = Math.max(spread, here);
    }
  return { worst, spread };
};

// The noise as it was up to 0.7.2, kept here to show that this test would have caught it.
const OLD = `
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(NEXT(i+vec2(1,0))),f.x), mix(hash21(NEXT(i+vec2(0,1))),hash21(NEXT(i+vec2(1,1))),f.x), f.y);
}`;
const OFF = "1.0000002";

test("the foil's noise is smooth, with no lines between its cells", async ({ page }) => {
  const r = await page.evaluate((fn) => new Function(`return (${fn})`)()(T.NOISE), biggestJump.toString());
  expect(r.spread).toBeGreaterThan(150);
  expect(r.worst).toBeLessThan(40);
});

test("it stays smooth on a chip that rounds neighbouring cells differently", async ({ page }) => {
  const r = await page.evaluate(
    ([fn, off, old]) => {
      const jump = new Function(`return (${fn})`)();
      // Neighbouring cells reached through a multiplication that is very slightly off.
      const wobbly = T.NOISE.replace(/i\+ivec2\((\d),(\d)\)/g, (_m: string, x: string, y: string) => `ivec2((fl+vec2(${x},${y}))*${off})`);
      if (wobbly === T.NOISE) throw new Error("the noise code changed shape; update this test");
      return { now: jump(wobbly), before: jump(old.replace(/NEXT\(([^)]*\))\)/g, `(($1)*${off})`)), beforeUnperturbed: jump(old.replace(/NEXT/g, "")) };
    },
    [biggestJump.toString(), OFF, OLD] as const,
  );
  expect(r.now.worst).toBeLessThan(40);
  // The old noise is fine on this machine and breaks under the same nudge, so the nudge is a fair stand-in for the phone.
  expect(r.beforeUnperturbed.worst).toBeLessThan(40);
  expect(r.before.worst).toBeGreaterThan(100);
});
