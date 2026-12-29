/** Shader code shared by the pack and the cards, so both are lit by the same room. */

export const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
// A random value for a whole-numbered cell, worked out in whole numbers. Every pixel gets
// exactly the same answer for the same cell, however the cell was reached and whatever the
// graphics chip. hash21 above takes the fraction of a large product, and some phones round
// that differently for "this cell" and "the cell next to that one", so neighbours did not
// meet and a grid of straight lines showed in the foil. Use this wherever cells must agree.
float cellValue(highp ivec2 c, highp float salt){
  highp uvec2 q = uvec2(c)*uvec2(1597334673u, 3812015801u)+floatBitsToUint(salt)*uvec2(2246822519u, 3266489917u);
  highp uint n = (q.x^q.y)*1597334673u;
  n ^= n>>15; n *= 2246822519u; n ^= n>>13;
  return float(n>>8)*(1./16777216.);
}
float vnoise(vec2 p){
  highp vec2 fl = floor(p); highp ivec2 i = ivec2(fl); vec2 f = p-fl; f = f*f*(3.-2.*f);
  return mix(mix(cellValue(i, 0.), cellValue(i+ivec2(1,0), 0.), f.x), mix(cellValue(i+ivec2(0,1), 0.), cellValue(i+ivec2(1,1), 0.), f.x), f.y);
}
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

/** Distance from the camera to the middle of the scene, in pack widths. */
export const CAMERA = "4.2";

export const STUDIO = /* glsl */ `
float sq(float x){ return x*x; }
vec3 spectrum(float t){ return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67))); }

// A photo studio, brighter than a screen can show: a soft box overhead, tall strip
// lights either side of the camera, a dim room between them and a dark floor.
uniform float u_lightAngle, u_exposure;
vec3 env(vec3 r, float rough){
  // The whole studio can be turned round the object, so the key light comes from elsewhere.
  float az = mod(atan(r.x, r.z)+u_lightAngle+3.14159265, 6.2831853)-3.14159265;
  float el = r.y;
  float e = mix(.035, .24, rough);
  float tall = smoothstep(-.85, -.35, el)*smoothstep(.98, .55, el);
  float top = smoothstep(.3-e, .62+e, el);
  float s1 = (1.-smoothstep(.13, .13+e, abs(az-.5)))*tall;
  float s2 = (1.-smoothstep(.07, .07+e, abs(az+.72)))*tall;
  float s3 = (1.-smoothstep(.03, .03+e, abs(az-1.25)))*tall;
  float s4 = (1.-smoothstep(.2, .2+2.*e, abs(az+1.7)))*tall;
  vec3 c = vec3(.30,.31,.34)*(.55+.45*smoothstep(-1., 1., el));
  c += top*vec3(1.5,1.52,1.6);
  c += s1*vec3(3.4,3.25,3.)+s2*vec3(1.5,1.75,2.1)+s3*vec3(1.6)+s4*vec3(.8,.85,1.);
  return c*(1.-.55*smoothstep(-.15, -.75, el))*u_exposure;
}

// Brightness is compressed for the screen without changing the colour: every channel is
// scaled by the same amount, so a yellow stays that yellow however bright it gets.
float curve(float x){ x *= .92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
vec3 toScreen(vec3 c){
  float m = max(max(c.r, c.g), max(c.b, 1e-4));
  return pow(c*(curve(m)/m), vec3(1./2.2));
}

// One surface: ink over foil under lacquer. Takes the printed colour as it is in the
// artwork and returns the colour for the screen.
// srgb: printed colour. bare: 1 where the metal has no ink on it. metal: how much the
// foil shows through the ink. holo and phase: strength and offset of the rainbow.
// NG: the normal the lacquer reflects with, which may differ a little from N.
vec3 foilShade(vec3 srgb, float bare, float metal, float holo, float phase, float coat, float rough, vec3 N, vec3 NG, vec3 V){
  vec3 alb = pow(srgb, vec3(2.2));
  vec3 R = reflect(-V, N);
  float fres = pow(1.-max(dot(N,V), 0.), 5.);
  vec3 E = env(R, mix(rough, .05, bare));
  float diff = .5+.5*dot(N, normalize(vec3(.35,.6,.7)));
  // Print is shown as printed: the ink's own colour where it faces the light, only darker
  // where a crease turns away. No tone curve touches it, so brand colours stay exact.
  vec3 print = srgb*clamp(.55+.53*diff, 0., 1.04);
  vec3 foil = E*alb*mix(.85, 1.25, bare);
  vec3 rainbow = spectrum(dot(R.xy, vec2(.7,.45))+phase);
  vec3 Eh = E/(1.+.6*E);
  foil = mix(foil, E*alb*.75+Eh*rainbow*rainbow*.3, holo*.85);
  vec3 col = mix(print, toScreen(foil), metal);
  // Lacquer over the print reflects a softer room than bare metal does, so its
  // highlights have soft edges, like light on film.
  // It is added as light, not as paint: worked out in linear light and rolled off, so a
  // little lacquer adds a little sheen on any colour, and a lamp never turns a face white.
  vec3 gloss = env(reflect(-V, NG), min(rough+.3, 1.))*coat*(.03+.5*fres)*(1.-bare);
  gloss /= 1.+gloss;
  vec3 lit = 1.-(1.-pow(col, vec3(2.2)))*(1.-gloss);
  return pow(lit, vec3(1./2.2));
}
`;

/**
 * Starts building a shader program and returns at once. Where the browser can compile
 * in the background the page stays responsive, which matters on phones, where building
 * a shader can take tens of milliseconds.
 */
export function startProgram(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const prog = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.bindAttribLocation(prog, 0, "a_uv");
  gl.linkProgram(prog);
  // The shaders live on inside the program and go when it does.
  for (const sh of gl.getAttachedShaders(prog) ?? []) gl.deleteShader(sh);
  return prog;
}

/** True once every program has finished building. Never waits. */
export function programsDone(gl: WebGL2RenderingContext, progs: WebGLProgram[]): boolean {
  const ext = gl.getExtension("KHR_parallel_shader_compile");
  if (!ext) return true;
  return progs.every((p) => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR));
}

/**
 * Deletes programs once the browser has finished building them. A pack can be destroyed
 * a moment after it was made (React's StrictMode does exactly that), and deleting a
 * program that is still being built in the background makes Chrome log warnings.
 */
export function deletePrograms(gl: WebGL2RenderingContext, progs: WebGLProgram[], tries = 0) {
  if (gl.isContextLost()) return;
  if (tries < 40 && !programsDone(gl, progs)) return void setTimeout(deletePrograms, 50, gl, progs, tries + 1);
  for (const p of progs) gl.deleteProgram(p);
}

/** Throws with the compiler's message if a finished program did not build. */
export function checkProgram(gl: WebGL2RenderingContext, prog: WebGLProgram) {
  if (gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  const log = gl.getProgramInfoLog(prog) ?? "";
  const detail = (gl.getAttachedShaders(prog) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n");
  throw new Error(`foilpack: shader failed to build\n${log}\n${detail}`);
}

export function uniformsOf(gl: WebGL2RenderingContext, prog: WebGLProgram) {
  const out: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i)!;
    out[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return out;
}

/**
 * Gives a context back once its canvas has left the page. A canvas still on the page is
 * left alone: React keeps the element across a remount and a lost context cannot be
 * used again. Browsers allow only a few contexts at a time, so this matters.
 */
export function release(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
  setTimeout(() => {
    if (canvas.isConnected) return;
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
    // Drops the drawing buffer's memory now, without waiting for the garbage collector.
    canvas.width = canvas.height = 1;
  }, 0);
}

export function makeTexture(gl: WebGL2RenderingContext) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return t;
}
