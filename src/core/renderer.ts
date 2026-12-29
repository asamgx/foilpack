import { CRIMP } from "./art";
import { CAMERA, NOISE, STUDIO, checkProgram, deletePrograms, makeTexture, programsDone, release, startProgram, uniformsOf } from "./glsl";

/**
 * Draws the pack with one small WebGL 2 program and no 3D engine.
 *
 * Speed comes from three choices:
 * - The wrinkles, crimp ribs and tear line are worked out once and stored in a
 *   texture ("bake"). A frame then costs three texture reads per pixel.
 * - The pack is one grid drawn twice: once for the body, once for the strip
 *   being torn off. The curl is done in the vertex shader, so the CPU sends
 *   only a handful of numbers per frame.
 * - Nothing is drawn unless one of those numbers changed.
 * - There is no depth buffer and no multisampling on sharp screens: triangles are sent in
 *   back-to-front order and edges are smoothed in the shader, which halves and quarters
 *   the memory the canvas needs.
 */

const NX = 56;
const NY = 100;
/** The tear line never drops below this height, so the strip pass draws only the rows above it. */
const STRIP_ROW = Math.floor(0.84 * NY);

/** Settings that shape the creases, the tear and the light. All are already inside their limits. */
export interface FoilSettings {
  creaseAmount: number;
  creaseSize: number;
  pleats: number;
  ribs: number;
  tearAt: number;
  ragged: number;
  curl: number;
  lightAngle: number;
  exposure: number;
}

export const DEFAULT_FOIL_SETTINGS: FoilSettings = { creaseAmount: 1, creaseSize: 1, pleats: 1, ribs: 1, tearAt: 0.12, ragged: 1, curl: 1, lightAngle: 0, exposure: 1 };
/** Largest wrinkle slope the bake can store. */
const SLOPE = "1.4";

// Shader text is made when a renderer is built, not when the file loads, so a bundler can
// drop it from pages that never use this renderer.
const BAKE_VS = () => /* glsl */ `#version 300 es
in vec2 a_uv; out vec2 v_uv;
void main(){ v_uv = a_uv; gl_Position = vec4(a_uv*2.-1., 0., 1.); }`;

const BAKE_FS = () => /* glsl */ `#version 300 es
precision highp float;
const float CR = ${CRIMP};
uniform float u_seed, u_dir, u_aspect, u_seam, u_film, u_creaseAmt, u_creaseSize, u_pleats, u_ribs, u_tearAt, u_ragged;
uniform vec3 u_calm[4];
uniform sampler2D u_mask;
in vec2 v_uv; out vec4 o;
${NOISE}
float tri(float x){ return abs(fract(x)-.5)*2.; }
float sq(float x){ return x*x; }
// A straight fold: flat faces meeting at sharp creases, with a slope of one.
float fold(vec2 p, float ang, float f, float ph){ return tri(dot(p, vec2(cos(ang), sin(ang)))*f+ph)/(2.*f); }

// Places with small print can ask for fewer creases. v is measured from the top.
float calmAt(float v){
  float calm = 1.;
  for (int i = 0; i < 4; i++) calm -= u_calm[i].z*smoothstep(u_calm[i].x-.02, u_calm[i].x+.01, v)*(1.-smoothstep(u_calm[i].y-.01, u_calm[i].y+.02, v));
  return max(calm, 0.);
}

// The "film" finish: thin plastic film rather than stiff foil. Fine straight folds of
// varied length, most running in from the two sealed ends, short pleats under each seal,
// soft dents and a light puff of air. Heights are in pixels of a 330 wide pack.
float filmSurface(vec2 uv){
  const float W = 330.;
  float u = uv.x, v = 1.-uv.y, e = min(v, 1.-v);
  if (e < CR) return sin(u*W*.92)*.9*u_ribs/W;
  float calm = calmAt(v);
  float air = pow(1.-pow(abs(2.*u-1.), 5.), .6)*min(1., sqrt((e-CR)/.16));
  float h = air*W*.055+sin(u*58.+sin(u*17.)*2.4)*2.3*u_pleats*exp(-(e-CR)/.045);
  h += vnoise(vec2(u*11.99, v*18.99)+u_seed*13.)*3.4;
  for (int i = 0; i < 46; i++) {
    float f = float(i);
    float r0 = hash21(vec2(f, u_seed)), r1 = hash21(vec2(f, u_seed+1.7)), r2 = hash21(vec2(f, u_seed+3.1)), r3 = hash21(vec2(f, u_seed+4.9));
    float r4 = hash21(vec2(f, u_seed+6.3)), r5 = hash21(vec2(f, u_seed+8.2)), r6 = hash21(vec2(f, u_seed+9.6)), r7 = hash21(vec2(f, u_seed+11.4));
    bool end = i < 20;
    float y = end ? (r1 < .5 ? CR+r2*.05 : 1.-CR-r2*.05) : .15+r1*.7;
    float ang = end ? 1.5708+(r3-.5)*1.1 : r3*3.14159;
    float lng = W*(.1+r4*(end ? .3 : .24))*u_creaseSize, wide = W*(.006+r5*.022)*u_creaseSize, tall = (r6 < .5 ? -1. : 1.)*(1.1+r7*2.5)*u_creaseAmt;
    vec2 d = vec2(u-r0, (v-y)*u_aspect)*W;
    float c = cos(ang), sn = sin(ang);
    float al = abs(d.x*c+d.y*sn)/lng, off = abs(d.y*c-d.x*sn)/wide;
    if (al < 1. && off < 4.) h += tall*exp(-off)*(1.-al*al)*calm;
  }
  return h/W;
}

float surface(vec2 uv){
  if (u_film > .5) return filmSurface(uv);
  float s = u_seed;
  vec2 q = vec2(uv.x, uv.y*u_aspect);
  float inCrimp = max(smoothstep(1.-CR-.002, 1.-CR+.002, uv.y), 1.-smoothstep(CR-.002, CR+.002, uv.y));
  float dEnd = min(uv.y-CR, 1.-CR-uv.y);
  float near = pow(1.-smoothstep(0., .5, dEnd), 1.4);

  // Crumpled foil: a few folds at different angles, bent by slow noise so no line is straight.
  vec2 w = q+.09*vec2(fbm(q*2.6+s*3.), fbm(q*2.6+s*3.+19.));
  float cs = 1./u_creaseSize;
  float c = .075*fold(w, .12+s, 2.6*cs, s*.7)+.055*fold(w, -.38, 4.3*cs, .37+s)+.035*fold(w, .55, 7.1*cs, .11)
          + .05*fold(w, 1.35, 1.9*cs, .6+s*.3)+.018*fold(w, -.2, 12.*cs, .23);
  float ridged = 1.-abs(2.*fbm(vec2(q.x*8.+s*7., q.y*.9+s))-1.);
  c += ridged*ridged*ridged*.006;
  float calm = calmAt(1.-uv.y);
  float body = c*(.22+.78*near)*calm*u_creaseAmt;
  // Pleats pulled tight where the foil runs into the seal.
  body += (.5+.5*sin(uv.x*6.28318*27.+4.*fbm(vec2(uv.x*6., s))))*exp(-max(dEnd, 0.)/.035)*.0022*calm*u_pleats;

  // The seal: flat-topped ribs crossed by two pressed bars.
  float r = fract(uv.x*46.);
  float rib = smoothstep(.08, .3, r)*smoothstep(.92, .7, r);
  float dv = min(uv.y, 1.-uv.y)/CR;
  float bars = clamp(smoothstep(.02, 0., abs(dv-.36)-.05)+smoothstep(.02, 0., abs(dv-.72)-.05), 0., 1.);
  float seal = rib*.0032*u_ribs*(1.-.8*bars);

  // On the back, the wrapper is sealed to itself down the middle: one edge lies over the other.
  body += u_seam*(smoothstep(.498, .502, uv.x)*.0016+exp(-sq((uv.x-.5)/.012))*.0024);
  float emboss = textureLod(u_mask, uv, 1.6).b*.0035;
  return mix(body+emboss, seal, inCrimp);
}
float tearLine(float u){
  return 1.-u_tearAt + ((vnoise(vec2(u*4.+u_seed*11., u_seed*5.))-.5)*.036
       + (vnoise(vec2(u*33., u_seed*17.))-.5)*.010)*u_ragged + (u-.5)*.02*u_dir;
}
void main(){
  float e = 1./700.;
  float hu = (surface(v_uv+vec2(e,0.))-surface(v_uv-vec2(e,0.)))/(2.*e);
  float hv = (surface(v_uv+vec2(0.,e))-surface(v_uv-vec2(0.,e)))/(2.*e);
  float vary = fbm(vec2(v_uv.x, v_uv.y*u_aspect)*3.+u_seed*5.);
  o = vec4(clamp(vec2(hu,hv)/${SLOPE}, -1., 1.)*.5+.5, vary, (tearLine(v_uv.x)-.6)/.4);
}`;

const SHARED = /* glsl */ `
const float CR = ${CRIMP};
const float CAM = ${CAMERA};
uniform float u_aspect, u_open, u_fly, u_pull, u_dir, u_pass, u_bob, u_canvasAR, u_fit, u_side, u_puff, u_waist, u_sink, u_curl;
uniform vec2 u_tilt;
float along(vec2 uv){ return u_dir > 0. ? uv.x : 1.-uv.x; }
float tearFront(){ return u_open*1.12-.06; }
`;

const VS = () => /* glsl */ `#version 300 es
${SHARED}
in vec2 a_uv;
out vec2 v_uv; out vec3 v_n; out vec3 v_p; out vec3 v_t; out vec3 v_b;

float puff(vec2 uv){
  float y = smoothstep(CR*.9, CR+.2, uv.y)*smoothstep(1.-CR*.9, 1.-CR-.2, uv.y);
  float e = abs(uv.x*2.-1.);
  return pow(max(1.-pow(e, 2.2), 0.), .68)*y;
}
/** How far the sides are drawn in by the bulge, like a filled pillow pack. */
float waist(float v){ return smoothstep(CR*.9, CR+.24, v)*smoothstep(1.-CR*.9, 1.-CR-.24, v); }

vec3 shape(vec2 uv){
  vec3 p = vec3((uv.x-.5)*(1.-u_waist*waist(uv.y)), (uv.y-.5)*u_aspect, u_side*u_puff*puff(uv));
  float front = tearFront();
  float d = max(front-along(uv), 0.);
  if (u_pass > .5) {
    if (d > 0.) {
      // The loose end wraps round a cylinder standing at the tear front,
      // curling towards the viewer and back over itself.
      float R = .085*u_curl;
      float th = min(d/R, 2.3);
      float rest = d-th*R;
      float lx = -(R*sin(th)+rest*cos(th));
      float lz = R*(1.-cos(th))+rest*sin(th);
      float fx = u_dir > 0. ? front-.5 : .5-front;
      p.x = (fx+u_dir*lx)*(1.-u_waist*waist(uv.y));
      p.z += lz;
      p.y += d*(.2+.5*u_pull);
    }
    float f = u_fly*u_fly;
    p += vec3(u_dir*.16, .62, .5)*f;
  } else {
    // The mouth of the pack bulges open where the strip has gone.
    p.z += .035*smoothstep(0., .1, d)*smoothstep(.6, .9, uv.y);
  }
  return p;
}

void main(){
  float e = 1./64.;
  vec3 p0 = shape(a_uv);
  vec3 t = (shape(a_uv+vec2(e,0.))-p0)/e;
  vec3 b = (shape(a_uv+vec2(0.,e))-p0)/e;
  float cx = cos(u_tilt.x), sx = sin(u_tilt.x), cy = cos(u_tilt.y), sy = sin(u_tilt.y);
  mat3 rx = mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx);
  mat3 ry = mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
  mat3 r = ry*rx;
  vec3 wp = r*p0; wp.y += u_bob;
  // Once open, the empty wrapper tips over and drops out of the picture.
  float sa = u_sink*.12*-u_dir;
  wp.xy = mat2(cos(sa), sin(sa), -sin(sa), cos(sa))*wp.xy;
  wp.y -= u_sink*u_sink*u_aspect*.55;
  v_uv = a_uv; v_p = wp; v_t = r*t; v_b = r*b; v_n = r*normalize(cross(t, b))*u_side;
  float halfH = u_aspect*.5/u_fit;
  float w = CAM-wp.z;
  gl_Position = vec4(wp.x/(halfH*u_canvasAR)*CAM, wp.y/halfH*CAM, -wp.z*.4*w, w);
}`;

const FS = () => /* glsl */ `#version 300 es
precision highp float;
${SHARED}
uniform sampler2D u_art, u_mask, u_bake, u_text;
uniform float u_metal, u_holo, u_coat, u_rough, u_glow, u_teeth, u_film;
in vec2 v_uv; in vec3 v_n; in vec3 v_p; in vec3 v_t; in vec3 v_b;
out vec4 o;

${STUDIO}

void main(){
  vec2 uv = v_uv;
  // The back is its own sheet with its own artwork, read the right way round from behind.
  vec2 auv = vec2(u_side < 0. ? 1.-uv.x : uv.x, uv.y);
  // When the pack is drawn small, ribs and creases shrink to a pixel or two and would
  // sparkle. The smaller it gets, the softer the creases are read, so they melt into a
  // satin sheen instead. At full size this changes nothing.
  vec2 tex = vec2(textureSize(u_bake, 0));
  float small = clamp(log2(max(fwidth(auv.x)*tex.x, fwidth(auv.y)*tex.y)+1e-6), 0., 2.);
  vec4 bk = texture(u_bake, auv, small*.8);

  // Outline: zigzag cut on both sealed ends.
  float tri = abs(fract(uv.x*u_teeth)-.5)*2.;
  float aa = fwidth(uv.y)*1.2+1e-5;
  float a = (1.-smoothstep(1.-.012*tri-aa, 1.-.012*tri, uv.y))*smoothstep(.012*tri, .012*tri+aa, uv.y);
  float aax = fwidth(uv.x)*1.2+1e-5;
  a *= smoothstep(0., aax, uv.x)*smoothstep(0., aax, 1.-uv.x);

  // Split along the tear line. The body keeps its top until the tear passes.
  float s = uv.y-(bk.a*.4+.6);
  float aat = fwidth(s)+1e-5;
  float d = tearFront()-along(uv);
  float torn = smoothstep(0., .03, d);
  if (u_pass > .5) a *= smoothstep(0., aat, s)*(1.-u_fly*u_fly);
  else if (d > 0.) a *= 1.-smoothstep(-aat, 0., s);
  a *= 1.-smoothstep(.45, 1., u_sink);
  if (a < .004) discard;

  // Creases and embossing bend the surface normal.
  vec2 g = (bk.rg*2.-1.)*${SLOPE};
  vec3 N = normalize(normalize(v_n)-g.x*u_side*v_t/dot(v_t,v_t)-g.y*v_b/dot(v_b,v_b));
  bool inside = gl_FrontFacing == (u_side < 0.);
  if (inside) N = -N;

  vec3 V = normalize(vec3(0.,0.,CAM)-v_p);
  vec3 col;
  bool film = u_film > .5 && !inside;
  if (film) {
    // Thin film: the print keeps its colour everywhere. Creases only darken it, and light is
    // added on top. Worked out in the pack's own flat space and in screen colours, like a
    // drawing, so tilting moves the light across it instead of mirroring a room.
    vec2 sl = vec2(g.x, g.y/u_aspect)*1.24;
    vec3 n = vec3(-sl, 1.)*inversesqrt(dot(sl, sl)+1.);
    float shade = clamp(.5+(n.x*-.35+n.y*.6+n.z*.72)*.74-.05, .12, 1.);
    vec3 c = texture(u_art, auv).rgb*shade;
    float t = clamp(u_tilt.y/.36, -1., 1.), tv = clamp(u_tilt.x/.2, -1., 1.);
    // A wide weak sheen and a tight glint along the creases, tinted by the slope like oil on foil.
    float l = t*.62;
    float hl = max(dot(n, normalize(vec3(l*.6, .36, .72))), 0.);
    float sh = pow(hl, 10.)*.2+pow(hl, 46.)*.5+max(hl-.985, 0.)*34.;
    float hue = (n.x*2.2-n.y*1.4+l)*3.;
    vec3 shine = min(sh*(215.+40.*cos(hue+vec3(0.,2.1,4.2)))/255., 1.);
    c = 1.-(1.-c)*(1.-shine);
    // One broad soft band of light that runs against the tilt.
    vec2 p = vec2(uv.x, (1.-uv.y)*u_aspect);
    vec2 p0 = vec2(.15-t*.75, 0.), dv = vec2(.7, u_aspect*(.3+tv*.2));
    float gt = dot(p-p0, dv)/dot(dv, dv);
    c = mix(c, vec3(1.), .17*max(1.-abs(2.*gt-1.), 0.));
    // Small words go on last, over the light, so they stay readable.
    vec4 tx = texture(u_text, auv);
    col = mix(c, tx.rgb, tx.a*.85);
  } else if (inside) {
    col = env(reflect(-V, N), .2)*vec3(.82,.84,.88);
  } else {
    vec3 m = texture(u_mask, auv).rgb;
    float holo = clamp(u_holo*(1.-.5*m.r)+m.g, 0., 1.);
    // Rainbow is a kind of foil, so asking for it shows some metal even where none was asked for.
    float metal = clamp(u_metal+u_holo*.5+m.r+m.g*.8, 0., 1.);
    col = foilShade(texture(u_art, auv).rgb, m.r, metal, holo, uv.y*.7+uv.x*.25+bk.b*.5, u_coat, u_rough, N, N, V);
    // Light spilling over the lip of the open pack.
    vec3 lip = vec3(1.,.92,.7)*torn*exp(min(s, 0.)/.07)*.55*u_glow*(1.-u_pass);
    col = 1.-(1.-col)*(1.-min(lip, 1.));
    film = true;
  }
  // Torn edge: a thin bright line of bare foil.
  float edge = (1.-smoothstep(.0015, .0055, abs(s)))*torn;
  // By here the flag means: this colour is already for the screen.
  vec3 outc = film ? col : toScreen(col);
  o = vec4(mix(outc, vec3(1.), edge*.85)*a, a);
}`;

export interface RenderState {
  open: number;
  fly: number;
  pull: number;
  tiltX: number;
  tiltY: number;
  bob: number;
  dir: 1 | -1;
  metal: number;
  holo: number;
  coat: number;
  rough: number;
  glow: number;
  /** 1 to draw the back panel as well, for a pack that can be turned round. */
  back: number;
  /** 1 for the "film" finish. */
  film: number;
  /** 0 to 1: how far the opened wrapper has dropped away. */
  sink: number;
}

/** Other things drawn in the same picture as the pack, such as cards. */
export interface SceneLayers {
  /** Draw what sits behind the pack's front. */
  behind(): void;
  /** Draw what sits in front of the pack. */
  front(): void;
}

export class PackRenderer {
  readonly gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private bakeProg: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private ub: Record<string, WebGLUniformLocation | null> = {};
  private built = false;
  private vao: WebGLVertexArrayObject;
  private stripVao: WebGLVertexArrayObject;
  private stripCount: number;
  private quad: WebGLVertexArrayObject;
  private texArt: WebGLTexture;
  private texMask: WebGLTexture;
  private texBake: WebGLTexture;
  private indexCount: number;
  private last = new Float64Array(15).fill(NaN);
  private now = new Float64Array(15);
  private texText: WebGLTexture;
  private film = false;
  private calm = new Float32Array(12);
  private set: FoilSettings = { ...DEFAULT_FOIL_SETTINGS };
  private stripRow = STRIP_ROW;
  private stripBuffer: WebGLBuffer | null = null;
  private backArt: WebGLTexture | null = null;
  private backMask: WebGLTexture | null = null;
  private backBake: WebGLTexture | null = null;
  private puff = 0.095;
  private waist = 0.045;
  private teeth = 26;
  private buffers: WebGLBuffer[] = [];

  constructor(
    readonly canvas: HTMLCanvasElement,
    private aspect: number,
    private fit: number,
  ) {
    // Multisampling quadruples the memory of the drawing buffer. On sharp screens the
    // shader smooths every outer edge itself, so it is only switched on for 1x displays.
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: (globalThis.devicePixelRatio || 1) < 1.5,
      depth: false,
      stencil: false,
      powerPreference: "default",
    });
    if (!gl) throw new Error("foilpack: WebGL 2 is not available");
    this.gl = gl;
    this.prog = startProgram(gl, VS(), FS());
    this.bakeProg = startProgram(gl, BAKE_VS(), BAKE_FS());

    // Grid for the pack.
    const verts = new Float32Array((NX + 1) * (NY + 1) * 2);
    let k = 0;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) (verts[k++] = i / NX), (verts[k++] = j / NY);
    const idx = new Uint16Array(NX * NY * 6);
    k = 0;
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const a = j * (NX + 1) + i;
        const c = a + NX + 1;
        idx[k++] = a;
        idx[k++] = a + 1;
        idx[k++] = c;
        idx[k++] = a + 1;
        idx[k++] = c + 1;
        idx[k++] = c;
      }
    this.indexCount = idx.length;
    this.vao = this.mesh(verts, idx);

    this.stripVao = this.mesh(verts, new Uint16Array(6));
    this.stripBuffer = this.buffers[this.buffers.length - 1];
    this.stripCount = 0;
    this.buildStrip();
    this.quad = this.mesh(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), new Uint16Array([0, 1, 2, 1, 3, 2]));

    this.texArt = makeTexture(gl);
    this.texMask = makeTexture(gl);
    this.texBake = makeTexture(gl);
    this.texText = makeTexture(gl);
    this.setText(null);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  /**
   * The torn strip folds back over itself. With no depth buffer its triangles must arrive
   * in the order they stack: column by column away from the tear front, so whatever has
   * peeled further is drawn later and lands on top. One list for each tear direction.
   * Only the rows that can be above the tear line are included.
   */
  private buildStrip() {
    const gl = this.gl;
    const from = this.stripRow;
    const rows = NY - from;
    const sidx = new Uint16Array(NX * rows * 6 * 2);
    let k = 0;
    for (const ltr of [true, false])
      for (let n = 0; n < NX; n++) {
        const i = ltr ? NX - 1 - n : n;
        for (let j = from; j < NY; j++) {
          const a = j * (NX + 1) + i;
          const c = a + NX + 1;
          sidx[k++] = a;
          sidx[k++] = a + 1;
          sidx[k++] = c;
          sidx[k++] = a + 1;
          sidx[k++] = c + 1;
          sidx[k++] = c;
        }
      }
    this.stripCount = NX * rows * 6;
    gl.bindVertexArray(this.stripVao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.stripBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sidx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  /**
   * Crease, tear and light settings. Returns true if the creases or the tear line
   * changed, in which case `bake` must run again.
   */
  setFoil(next: FoilSettings): boolean {
    const was = this.set;
    this.set = { ...next };
    this.last.fill(NaN);
    const row = Math.max(2, Math.floor((1 - next.tearAt - 0.045) * NY));
    if (row !== this.stripRow) {
      this.stripRow = row;
      this.buildStrip();
    }
    return was.creaseAmount !== next.creaseAmount || was.creaseSize !== next.creaseSize || was.pleats !== next.pleats || was.ribs !== next.ribs || was.tearAt !== next.tearAt || was.ragged !== next.ragged;
  }

  /** True once the shaders are built. Cheap to call every frame; throws if they failed. */
  ready(): boolean {
    if (this.built) return true;
    const gl = this.gl;
    if (!programsDone(gl, [this.prog, this.bakeProg])) return false;
    checkProgram(gl, this.prog);
    checkProgram(gl, this.bakeProg);
    this.u = uniformsOf(gl, this.prog);
    this.ub = uniformsOf(gl, this.bakeProg);
    this.built = true;
    return true;
  }

  private mesh(verts: Float32Array, idx: Uint16Array) {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.buffers.push(vb, ib);
    return vao;
  }

  /** Works out creases, embossing and the tear line and stores them in a texture. Call after `setArt`. */
  bake(seed: number, dir: 1 | -1) {
    if (!this.ready()) return;
    const gl = this.gl;
    const ub = this.ub;
    const w = 512;
    const h = Math.round((w * this.aspect) / 16) * 16;
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.bakeProg);
    gl.uniform1f(ub.u_dir, dir);
    gl.uniform1f(ub.u_aspect, this.aspect);
    gl.uniform1f(ub.u_film, this.film ? 1 : 0);
    gl.uniform1f(ub.u_creaseAmt, this.set.creaseAmount);
    gl.uniform1f(ub.u_creaseSize, this.set.creaseSize);
    gl.uniform1f(ub.u_pleats, this.set.pleats);
    gl.uniform1f(ub.u_ribs, this.set.ribs);
    gl.uniform1f(ub.u_tearAt, this.set.tearAt);
    gl.uniform1f(ub.u_ragged, this.set.ragged);
    gl.uniform3fv(ub["u_calm[0]"], this.calm);
    gl.uniform1i(ub.u_mask, 1);
    gl.bindVertexArray(this.quad);
    const sides: [WebGLTexture, WebGLTexture, number][] = [[this.texBake, this.texMask, 0]];
    if (this.backBake && this.backMask) sides.push([this.backBake, this.backMask, 1]);
    for (const [target, mask, seam] of sides) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      gl.viewport(0, 0, w, h);
      // The back gets creases of its own, so it is not a mirror image of the front.
      gl.uniform1f(ub.u_seed, seed + seam * 4.37);
      gl.uniform1f(ub.u_seam, seam);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.enable(gl.BLEND);
    this.last.fill(NaN);
  }

  /** Artwork for the back of the pack. Only needed when the pack can be turned round. */
  setBackArt(color: TexImageSource, mask: TexImageSource) {
    const gl = this.gl;
    this.backArt ??= makeTexture(gl);
    this.backMask ??= makeTexture(gl);
    this.backBake ??= makeTexture(gl);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const [tex, src] of [
      [this.backArt, color],
      [this.backMask, mask],
    ] as const) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.last.fill(NaN);
  }

  /** The small-words layer for the "film" finish, or null for none. */
  setText(src: TexImageSource | null) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texText);
    if (src) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.generateMipmap(gl.TEXTURE_2D);
    this.last.fill(NaN);
  }

  /**
   * Switches the crease style for the "film" finish. `calm` lists stretches of the pack,
   * measured from the top, that should get fewer creases: [from, to, amount].
   * Call `bake` afterwards.
   */
  setFilm(on: boolean, calm: number[][] = []) {
    this.film = on;
    this.calm.fill(0);
    calm.slice(0, 4).forEach(([from, to, amount = 0.85], i) => this.calm.set([from, to, amount], i * 3));
  }

  /** The 3D shape: bulge, waist and the number of teeth on the sealed ends. */
  setModel(puff: number, waist: number, teeth: number) {
    if (puff === this.puff && waist === this.waist && teeth === this.teeth) return;
    this.puff = puff;
    this.waist = waist;
    this.teeth = teeth;
    this.last.fill(NaN);
  }

  setArt(color: TexImageSource, mask: TexImageSource) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const [tex, src] of [
      [this.texArt, color],
      [this.texMask, mask],
    ] as const) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.last.fill(NaN);
  }

  setShape(aspect: number, fit: number) {
    this.aspect = aspect;
    this.fit = fit;
    this.last.fill(NaN);
  }

  resize(cssWidth: number, cssHeight: number, dpr: number) {
    const w = Math.max(1, Math.round(cssWidth * dpr));
    const h = Math.max(1, Math.round(cssHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.last.fill(NaN);
    }
  }

  /**
   * Draws a frame. Returns false, and does nothing, when the picture would be identical.
   * `force` draws anyway, for when something else in the scene has changed.
   */
  render(s: RenderState, force = false, scene?: SceneLayers): boolean {
    if (!this.ready()) return false;
    // Compared in place, so a frame allocates nothing.
    const now = this.now;
    const last = this.last;
    now[0] = s.open, now[1] = s.fly, now[2] = s.pull, now[3] = s.tiltX, now[4] = s.tiltY, now[5] = s.bob;
    now[6] = s.dir, now[7] = s.metal, now[8] = s.holo, now[9] = s.coat, now[10] = s.rough, now[11] = s.glow, now[12] = s.back, now[13] = s.film, now[14] = s.sink;
    let same = true;
    for (let i = 0; i < 15; i++) {
      if (!(Math.abs(now[i] - last[i]) < 2e-5)) same = false;
      last[i] = now[i];
    }
    if (same && !force) return false;

    const gl = this.gl;
    const u = this.u;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    scene?.behind();
    if (s.sink < 0.999) this.drawPack(s);
    scene?.front();
    return true;
  }

  private drawPack(s: RenderState) {
    const gl = this.gl;
    const u = this.u;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.prog);
    gl.uniform1f(u.u_sink, s.sink);
    gl.uniform1f(u.u_curl, this.set.curl);
    gl.uniform1f(u.u_lightAngle, this.set.lightAngle);
    gl.uniform1f(u.u_exposure, this.set.exposure);
    gl.uniform1f(u.u_aspect, this.aspect);
    gl.uniform1f(u.u_fit, this.fit);
    gl.uniform1f(u.u_canvasAR, this.canvas.width / this.canvas.height);
    gl.uniform1f(u.u_open, s.open);
    gl.uniform1f(u.u_fly, s.fly);
    gl.uniform1f(u.u_pull, s.pull);
    gl.uniform1f(u.u_dir, s.dir);
    gl.uniform1f(u.u_bob, s.bob);
    gl.uniform2f(u.u_tilt, s.tiltX, s.tiltY);
    gl.uniform1f(u.u_metal, s.metal);
    gl.uniform1f(u.u_holo, s.holo);
    gl.uniform1f(u.u_coat, s.coat);
    gl.uniform1f(u.u_rough, s.rough);
    gl.uniform1f(u.u_glow, s.glow);
    gl.uniform1f(u.u_puff, this.puff);
    gl.uniform1f(u.u_waist, this.waist);
    gl.uniform1f(u.u_teeth, this.teeth);
    gl.uniform1f(u.u_film, s.film);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.texText);
    gl.uniform1i(u.u_text, 3);
    gl.uniform1i(u.u_art, 0);
    gl.uniform1i(u.u_mask, 1);
    gl.uniform1i(u.u_bake, 2);
    const bind = (art: WebGLTexture, mask: WebGLTexture, bake: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, art);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, mask);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, bake);
      gl.activeTexture(gl.TEXTURE0);
    };
    gl.bindVertexArray(this.vao);
    gl.uniform1f(u.u_pass, 0);
    const turning = s.back > 0.5 && !!this.backArt && !!this.backMask && !!this.backBake;
    if (turning) {
      // A sealed pack is two sheets joined at the rim. Each is drawn only where it faces the
      // camera, and since the shape bulges outwards the two never overlap on screen.
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.uniform1f(u.u_side, -1);
      bind(this.backArt!, this.backMask!, this.backBake!);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
      gl.cullFace(gl.BACK);
    }
    gl.uniform1f(u.u_side, 1);
    bind(this.texArt, this.texMask, this.texBake);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE);
    if (s.fly < 1 && !turning) {
      gl.uniform1f(u.u_pass, 1);
      gl.bindVertexArray(this.stripVao);
      gl.drawElements(gl.TRIANGLES, this.stripCount, gl.UNSIGNED_SHORT, s.dir > 0 ? 0 : this.stripCount * 2);
    }
  }

  dispose() {
    const gl = this.gl;
    deletePrograms(gl, [this.prog, this.bakeProg]);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.stripVao);
    gl.deleteVertexArray(this.quad);
    this.buffers.forEach((b) => gl.deleteBuffer(b));
    [this.texText, this.texArt, this.texMask, this.texBake, this.backArt, this.backMask, this.backBake].forEach((t) => t && gl.deleteTexture(t));
    release(gl, this.canvas);
  }
}
