import { CAMERA, NOISE, STUDIO, checkProgram, deletePrograms, makeTexture, programsDone, release, startProgram, uniformsOf } from "./glsl";
import { warn, within } from "./limits";
import { pageIsLight, themeFor, wantsLight, type Scheme } from "./scheme";
import { FINISH } from "./pack";
import { DEFAULT_FONT, DEFAULT_MONO } from "./art";
import { RARITIES, rarityLevel, surfaceFor, type CardContent, type FrameDraw, type FrameInfo, type Theme } from "./theme";
import type { PackFinish, StageLight } from "./types";

/** A picture for one layer of a card face: an image, a canvas, SVG markup, a URL, or a function that draws it. */
export type ArtSource =
  | TexImageSource
  | string
  | ((ctx: CanvasRenderingContext2D, info: { width: number; height: number; layer: "color" | "mask" }) => void);

/** One face of a card: the printed picture and, if you want foil, what it is made of. */
export interface CardFace {
  /** The printed picture. */
  color?: ArtSource;
  /** What the surface is made of, on black: red bare metal, green holo, blue raised. */
  mask?: ArtSource;
}

/** The shape of the rainbow patches on a card. */
export type HoloPattern = "plain" | "ice" | "lines" | "dots";
/** A fine texture pressed into the card's surface. */
export type CardTexture = "none" | "linen" | "brushed" | "etched";
/** The four numbers behind a card's finish, each 0 to 1. */
export interface CardFinish {
  /** How much the foil shows through the print. */
  metal?: number;
  /** How much rainbow shows where the light catches the card. Dark ink blocks it; foil shows all of it. */
  holo?: number;
  /** How much clear lacquer lies over the print. */
  coat?: number;
  /** How blurred the reflections are. */
  rough?: number;
}

/** Every setting of a card. All are optional. */
export interface CardOptions {
  /**
   * Dresses the card: frame, back, finish, edge. With a theme, give `content` and `art`
   * and the theme draws the front. Any other prop here still wins over the theme.
   */
  theme?: Theme;
  /** "auto" (the default) follows the page: a theme's light look on a light page. "dark" or "light" fixes it. */
  scheme?: Scheme;
  /** The words for the theme's frame. */
  content?: CardContent;
  /** The picture for the theme's frame. */
  art?: ArtSource;
  /** What the picture is made of (red metal, green holo, blue raised). Optional. */
  artMask?: ArtSource;
  /** Set false to skip the theme's frame and draw the whole face yourself with `front`. */
  frame?: boolean;
  /** "tilt" follows the pointer. "orbit" lets the visitor turn the card right round by dragging. Default "tilt". */
  control?: "tilt" | "orbit";
  /** Soft shadow under the card: on, off, or how strong from 0 to 1. Default true. */
  shadow?: boolean | number;
  /** How thick the card is. A multiplier: 0 to 3, default 1. */
  thickness?: number;
  /** How much the card bows. A multiplier: 0 is perfectly flat. 0 to 3, default 1. */
  bend?: number;
  /** How far the card tilts towards the pointer. A multiplier: 0 to 2, default 1. */
  tiltRange?: number;
  /** The room the card is lit by: turn the lights, change the exposure. */
  light?: StageLight;
  /** The front, drawn by you. With this the theme's frame is not used. */
  front?: CardFace;
  /** The back, drawn by you. Default: the theme's back. */
  back?: CardFace;
  /** A preset name, or the four numbers (0 to 1 each). */
  finish?: PackFinish | CardFinish;
  /** The shape of the rainbow patches. Default: the theme's. */
  holoPattern?: HoloPattern;
  /** A fine texture on the surface. Default: the theme's. */
  texture?: CardTexture;
  /** How deep `texture` is pressed in. A multiplier: 0 to 3, default 1. */
  textureDepth?: number;
  /** Color of the card's edge. Any CSS color. */
  edge?: string;
  /** Corner radius as a share of the card's width. Default 0.045. */
  corner?: number;
  /** Height divided by width, 0.5 to 2.4. Below 1 the card is wider than it is tall. Default 1.4 (5:7). */
  aspect?: number;
  /** Share of the element's height the card takes up, 0.2 to 1. Default 0.8. */
  fit?: number;
  /** Same seed, same rainbow patches and texture. Default 1. */
  seed?: number;
  /** Width in pixels the art is drawn at, 64 to 4096. Default: sized to how large the card is shown. */
  resolution?: number;
  /** Show the back. Changing it turns the card over. */
  flipped?: boolean;
  /** Tilt set from outside, each from -1 to 1. Leave out to follow the pointer. */
  tilt?: { x: number; y: number };
  /** Set false to ignore the pointer. Default true. */
  interactive?: boolean;
  /** Sway gently when nobody is touching it. Default true. */
  idle?: boolean;
  /** Stops moving and drawing. */
  paused?: boolean;
  /** "auto" follows the visitor's system setting. Default "auto". */
  reducedMotion?: boolean | "auto";
  /** Called whenever the tilt changes, each value from -1 to 1. */
  onTilt?: (x: number, y: number) => void;
  /** Called when the card turns over. `flipped` is true when the back is showing. */
  onFlip?: (flipped: boolean) => void;
  /** Called once the art has loaded and the first frame is drawn. */
  onReady?: () => void;
}

/** What `mountCard`, `createCard` and a `<Card>` ref give back: the card, to drive from code. */
export interface CardHandle {
  /** Turn the card over, or to the face given: true for the back. */
  flip(to?: boolean): void;
  /** Change any options. What you leave out stays as it is. */
  update(options: CardOptions): void;
  /** A PNG of the card at a fixed angle. HTML children are not part of it. */
  toBlob(options?: { tilt?: { x: number; y: number }; width?: number }): Promise<Blob | null>;
  /** Stop everything and give the graphics memory back. */
  destroy(): void;
  /** False when WebGL 2 is missing, in which case nothing is drawn. */
  readonly webgl: boolean;
}

/** The elements a card is built on, for when you create them yourself and call `createCard`. */
export interface CardElements {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Holds the HTML children. It is turned with the card. */
  overlay?: HTMLElement | null;
}

const SLOPE = "1.4";
const THICK = 0.012;
const IDLE_FPS = 30;

const BAKE_VS = () => /* glsl */ `#version 300 es
in vec2 a_uv; out vec2 v_uv;
void main(){ v_uv = a_uv; gl_Position = vec4(a_uv*2.-1., 0., 1.); }`;

const BAKE_FS = () => /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D u_mask;
uniform float u_texture, u_depth, u_pattern, u_seed, u_aspect;
in vec2 v_uv; out vec4 o;
${NOISE}
float tri(float x){ return abs(fract(x)-.5)*2.; }
float surf(vec2 uv){
  vec2 q = vec2(uv.x, uv.y*u_aspect);
  float h = textureLod(u_mask, uv, 1.3).b*.0035, t = 0.;
  if (u_texture > 2.5) t = tri(dot(q, vec2(.7071))*64.)*.0005;
  else if (u_texture > 1.5) t = fbm(vec2(q.x*3., q.y*150.))*.00035;
  else if (u_texture > .5) t = (.5+.5*sin(q.x*289.))*(.5+.5*sin(q.y*289.))*.00022;
  return h+t*u_depth;
}
void main(){
  float e = 1./700.;
  float hu = (surf(v_uv+vec2(e,0.))-surf(v_uv-vec2(e,0.)))/(2.*e);
  float hv = (surf(v_uv+vec2(0.,e))-surf(v_uv-vec2(0.,e)))/(2.*e);
  vec2 q = vec2(v_uv.x, v_uv.y*u_aspect);
  vec2 c = q-vec2(.5, .5*u_aspect);
  float phase = 0., amt = 1.;
  if (u_pattern > 3.5) {
    vec2 g = q*24.;
    amt = 1.-smoothstep(.3, .36, length(fract(g)-.5));
    phase = hash21(floor(g)+u_seed)*.35;
  } else if (u_pattern > 2.5) {
    float band = floor(dot(q, vec2(.7071,-.7071))*22.);
    phase = hash21(vec2(band, u_seed))*.5;
    amt = .55+.45*hash21(vec2(band, u_seed+9.));
  } else if (u_pattern > 1.5) {
    vec2 g = q*6.5; vec2 id = floor(g); float best = 9.; vec2 cell = id;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 n = id+vec2(float(i), float(j));
      highp ivec2 ni = ivec2(n);
      vec2 d = g-(n+vec2(cellValue(ni, u_seed), cellValue(ni, u_seed+31.)));
      float dist = abs(d.x)+abs(d.y)*.8+.35*length(d);
      if (dist < best) { best = dist; cell = n; }
    }
    phase = cellValue(ivec2(cell), u_seed+7.);
    amt = .5+.5*cellValue(ivec2(cell), 13.);
  } else if (u_pattern > .5) {
    float band = floor((atan(c.y, c.x)/6.28318+.5)*36.);
    phase = hash21(vec2(band, u_seed))*.6;
    amt = .5+.5*hash21(vec2(band, u_seed+5.));
  }
  o = vec4(clamp(vec2(hu,hv)/${SLOPE}, -1., 1.)*.5+.5, phase, amt);
}`;

const SHEEN_BOW = "3.";

const VS = () => /* glsl */ `#version 300 es
const float CAM = ${CAMERA};
in vec2 a_uv;
uniform vec2 u_size;
uniform vec3 u_rot, u_pos;
uniform float u_layer, u_bend, u_canvasAR, u_viewH, u_grow;
out vec2 v_uv; out vec3 v_p; out vec3 v_n; out vec3 v_t; out vec3 v_b; out vec3 v_ng;
void main(){
  vec2 c = (a_uv-.5)*u_grow;
  vec3 p = vec3(c*u_size, u_layer-u_bend*4.*c.x*c.x);
  vec3 t = vec3(u_size.x, 0., -u_bend*8.*c.x);
  vec3 b = vec3(0., u_size.y, 0.);
  float cx = cos(u_rot.x), sx = sin(u_rot.x), cy = cos(u_rot.y), sy = sin(u_rot.y);
  float cz = cos(u_rot.z), sz = sin(u_rot.z);
  mat3 r = mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy)*mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx)*mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
  vec3 wp = r*p+u_pos;
// why: the lacquer reflects with a stronger bow than the card is drawn with, so a lamp crosses the face as a band. With the true shape a turning card flashes white all over.
  vec3 bow = vec3(u_size.x, 0., -u_bend*8.*c.x*${SHEEN_BOW});
  v_uv = c+.5; v_p = wp; v_t = r*t; v_b = r*b; v_n = r*normalize(cross(t, b)); v_ng = r*normalize(cross(bow, b));
  float w = CAM-wp.z;
  gl_Position = vec4(wp.x/(u_viewH*u_canvasAR)*CAM, wp.y/u_viewH*CAM, -wp.z*.4*w, w);
}`;

const FS = () => /* glsl */ `#version 300 es
precision highp float;
const float CAM = ${CAMERA};
uniform sampler2D u_art, u_mask, u_bake;
uniform vec2 u_size;
uniform vec3 u_edge;
uniform float u_corner, u_metal, u_holo, u_coat, u_rough, u_edgePass, u_back, u_shadow, u_alpha, u_viewH, u_canvasAR;
in vec2 v_uv; in vec3 v_p; in vec3 v_n; in vec3 v_t; in vec3 v_b; in vec3 v_ng;
out vec4 o;
${STUDIO}
void main(){
  vec2 q = abs(v_uv-.5)*u_size-(u_size*.5-u_corner);
  float sd = length(max(q, 0.))+min(max(q.x, q.y), 0.)-u_corner;
  if (u_edgePass > 2.5) {
    vec2 at = abs(v_p.xy*CAM/(CAM-v_p.z)/vec2(u_viewH*u_canvasAR, u_viewH));
    float room = (1.-smoothstep(.72, 1., at.x))*(1.-smoothstep(.72, 1., at.y));
    vec2 r = (v_uv-.5)*vec2(u_size.x, u_size.y)/(u_size.x*vec2(.6, .22+.36*u_size.y/u_size.x));
    float g = 1.3*exp(-dot(r, r)*1.2)*(1.-smoothstep(1.5, 2.3, length((v_uv-.5)*2.)))*u_shadow*room;
    vec3 tint = mix(pow(u_edge, vec3(1.35)), vec3(1.), .55*smoothstep(.9, 2.4, g));
    vec3 lit = 1.-exp(-tint*g*1.5);
    lit = max(lit+(fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23)))*43758.5)-.5)/170.*step(.002, g), 0.);
// why: a colour brighter than its alpha wraps round to its opposite on an iPhone.
    o = vec4(lit, max(lit.r, max(lit.g, lit.b)));
    return;
  }
  if (u_edgePass > 1.5) {
    o = vec4(0., 0., 0., (1.-smoothstep(-.1*u_size.x, .01*u_size.x, sd))*u_shadow);
    return;
  }
  float aa = fwidth(sd)+1e-5;
  float a = 1.-smoothstep(-aa, 0., sd);
  if (a < .004) discard;

  vec3 V = normalize(vec3(0.,0.,CAM)-v_p);
  vec3 N = normalize(v_n);
  vec3 col;
  if (u_edgePass > .5) {
    if (!gl_FrontFacing) N = -N;
    col = u_edge*(.2+.5*env(reflect(-V, N), .6));
  } else {
    float flip = 1.-2.*u_back;
    vec2 uv = vec2(mix(v_uv.x, 1.-v_uv.x, u_back), v_uv.y);
    vec4 bk = texture(u_bake, uv);
    vec2 g = (bk.rg*2.-1.)*${SLOPE};
    vec3 tilt = g.x*flip*v_t/dot(v_t,v_t)+g.y*v_b/dot(v_b,v_b);
    vec3 NG = normalize(normalize(v_ng)*flip-tilt);
    N = normalize(N*flip-tilt);
    vec3 m = texture(u_mask, uv).rgb;
    float holo = clamp(u_holo*(1.-.5*m.r)+m.g, 0., 1.)*bk.a;
    float metal = clamp(u_metal+m.r+m.g*.8, 0., 1.);
    col = foilShade(texture(u_art, uv).rgb, m.r, metal, holo, bk.b+uv.y*.7+uv.x*.25, u_coat, u_rough, N, NG, V);
    vec3 rim = env(reflect(-V, NG), min(u_rough+.3, 1.))*smoothstep(-.01, 0., sd)*.07*u_coat;
    rim /= 1.+rim;
    col = pow(1.-(1.-pow(col, vec3(2.2)))*(1.-rim), vec3(1./2.2));
    o = vec4(col*a, a)*u_alpha;
    return;
  }
  o = vec4(toScreen(col)*a, a)*u_alpha;
}`;

/** A card face as held on the graphics card. */
export interface Face {
  art: WebGLTexture;
  mask: WebGLTexture;
  bake: WebGLTexture;
}

/** Everything `CardLayer.draw` needs to draw one card for one frame. */
export interface CardDraw {
  rotX: number;
  rotY: number;
  /** Turn within the card's own plane, as in a fanned hand. */
  rotZ: number;
  /** Width of the card. The pack is 1 wide. */
  width: number;
  x: number;
  y: number;
  z: number;
  aspect: number;
  corner: number;
  bend: number;
  /** Half the height of the view, in card widths. */
  viewH: number;
  canvasAR: number;
  metal: number;
  holo: number;
  coat: number;
  rough: number;
  edge: [number, number, number];
  /** Strength of the shadow under the card, 0 for none. */
  shadow: number;
  /** Strength of the light behind the card, 0 for none, and its colour. */
  glow: number;
  light: [number, number, number];
  /** Thickness, as a multiple of the usual. */
  thick: number;
  /** The studio lights turned round the card, in radians. */
  lightAngle: number;
  exposure: number;
  /** 1 is solid. Less lets what is underneath show through, for fading a face in. */
  alpha: number;
}

/** Draws cards on a WebGL context it is given, so several cards (and a pack) can share one. */
export class CardLayer {
  private prog: WebGLProgram;
  private bakeProg: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private ub: Record<string, WebGLUniformLocation | null> = {};
  private built = false;
  private quad: WebGLVertexArrayObject;
  private buffers: WebGLBuffer[] = [];

  constructor(readonly gl: WebGL2RenderingContext) {
    this.prog = startProgram(gl, VS(), FS());
    this.bakeProg = startProgram(gl, BAKE_VS(), BAKE_FS());
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    const vb = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.buffers.push(vb);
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

  createFace(): Face {
    const gl = this.gl;
    return { art: makeTexture(gl), mask: makeTexture(gl), bake: makeTexture(gl) };
  }

  /** Uploads a face's two layers and works out its embossing, texture and holo patches. */
  setFace(face: Face, color: TexImageSource, mask: TexImageSource, o: { aspect: number; seed: number; pattern: number; texture: number; depth: number }) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const [tex, src] of [
      [face.art, color],
      [face.mask, mask],
    ] as const) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    const w = 384;
    const h = Math.round((w * o.aspect) / 8) * 8;
    gl.bindTexture(gl.TEXTURE_2D, face.bake);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, face.bake, 0);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.bakeProg);
    gl.uniform1f(this.ub.u_seed, o.seed);
    gl.uniform1f(this.ub.u_aspect, o.aspect);
    gl.uniform1f(this.ub.u_pattern, o.pattern);
    gl.uniform1f(this.ub.u_texture, o.texture);
    gl.uniform1f(this.ub.u_depth, o.depth);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, face.mask);
    gl.uniform1i(this.ub.u_mask, 0);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.bindTexture(gl.TEXTURE_2D, face.bake);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Draws one card: its edge, then whichever face is towards the camera. */
  draw(front: Face, back: Face, d: CardDraw) {
    const gl = this.gl;
    const u = this.u;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.quad);
    const W = d.width;
    gl.uniform2f(u.u_size, W, W * d.aspect);
    gl.uniform3f(u.u_rot, d.rotX, d.rotY, d.rotZ);
    gl.uniform3f(u.u_pos, d.x, d.y, d.z);
    gl.uniform1f(u.u_bend, d.bend * W);
    gl.uniform1f(u.u_canvasAR, d.canvasAR);
    gl.uniform1f(u.u_viewH, d.viewH);
    gl.uniform1f(u.u_corner, d.corner * W);
    gl.uniform3f(u.u_edge, d.edge[0], d.edge[1], d.edge[2]);
    gl.uniform1f(u.u_metal, d.metal);
    gl.uniform1f(u.u_holo, d.holo);
    gl.uniform1f(u.u_coat, d.coat);
    gl.uniform1f(u.u_rough, d.rough);
    gl.uniform1f(u.u_lightAngle, d.lightAngle);
    gl.uniform1f(u.u_exposure, d.exposure);
    gl.uniform1f(u.u_alpha, d.alpha);
    gl.uniform1i(u.u_art, 0);
    gl.uniform1i(u.u_mask, 1);
    gl.uniform1i(u.u_bake, 2);

// why: there is no depth buffer, so everything is drawn back to front: shadow, edge slices, then the face.
    const showsBack = Math.cos(d.rotX) * Math.cos(d.rotY) < 0;
    gl.disable(gl.CULL_FACE);
    gl.uniform1f(u.u_grow, 1);
    if (d.glow > 0.002) {
      gl.uniform1f(u.u_grow, 2.5);
      gl.uniform1f(u.u_edgePass, 3);
      gl.uniform1f(u.u_shadow, d.glow);
      gl.uniform1f(u.u_layer, 0);
      gl.uniform1f(u.u_bend, 0);
      gl.uniform3f(u.u_rot, 0, 0, d.rotZ);
      gl.uniform3f(u.u_edge, d.light[0], d.light[1], d.light[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform1f(u.u_grow, 1);
      gl.uniform1f(u.u_bend, d.bend * W);
      gl.uniform3f(u.u_rot, d.rotX, d.rotY, d.rotZ);
      gl.uniform3f(u.u_edge, d.edge[0], d.edge[1], d.edge[2]);
    }
    if (d.shadow > 0) {
      gl.uniform1f(u.u_edgePass, 2);
      gl.uniform1f(u.u_shadow, d.shadow * (1 - Math.min(1, d.glow)));
      gl.uniform1f(u.u_layer, -0.05 * W);
      gl.uniform3f(u.u_pos, d.x + Math.sin(d.rotY) * 0.03 * W, d.y - 0.05 * W, d.z);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform3f(u.u_pos, d.x, d.y, d.z);
    }
    gl.uniform1f(u.u_edgePass, 1);
    for (let n = 1; n <= 3; n++) {
      const i = showsBack ? n : 4 - n;
      gl.uniform1f(u.u_layer, -THICK * d.thick * W * (i / 4));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.uniform1f(u.u_edgePass, 0);
    gl.enable(gl.CULL_FACE);
    const face = showsBack ? back : front;
    gl.cullFace(showsBack ? gl.FRONT : gl.BACK);
    gl.uniform1f(u.u_back, showsBack ? 1 : 0);
    gl.uniform1f(u.u_layer, showsBack ? -THICK * d.thick * W : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, face.art);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, face.mask);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, face.bake);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE0);
  }

  deleteFace(f: Face) {
    [f.art, f.mask, f.bake].forEach((t) => this.gl.deleteTexture(t));
  }

  dispose() {
    const gl = this.gl;
    deletePrograms(gl, [this.prog, this.bakeProg]);
    gl.deleteVertexArray(this.quad);
    this.buffers.forEach((b) => gl.deleteBuffer(b));
  }
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

async function rasterise(src: ArtSource | undefined, w: number, h: number, layer: "color" | "mask"): Promise<HTMLCanvasElement> {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  if (layer === "mask" || !src) {
    ctx.fillStyle = layer === "mask" ? "#000" : "#15141c";
    ctx.fillRect(0, 0, w, h);
  }
  if (!src) return cv;
  if (typeof src === "function") {
    src(ctx, { width: w, height: h, layer });
    return cv;
  }
  let img: TexImageSource;
  if (typeof src === "string") {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.decoding = "async";
    el.src = src.trimStart().startsWith("<") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}` : src;
    try {
      await el.decode();
    } catch (err) {
      failed(src, err);
      if (layer === "color") {
        ctx.fillStyle = "#15141c";
        ctx.fillRect(0, 0, w, h);
      }
      return cv;
    }
    img = el;
  } else img = src;
  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  return cv;
}

const warned = new Set<string>();
function failed(src: ArtSource, err: unknown) {
  const key = typeof src === "string" ? src.slice(0, 200) : "art";
  if (warned.has(key)) return;
  warned.add(key);
  if (typeof console !== "undefined") console.warn(`foilpack: could not load ${key}; drawing the card without it`, err);
}

async function tryLoad(src: ArtSource, w: number, h: number, layer: "color" | "mask"): Promise<CanvasImageSource | null> {
  try {
    return await load(src, w, h, layer);
  } catch (err) {
    failed(src, err);
    return null;
  }
}

async function load(src: ArtSource, w: number, h: number, layer: "color" | "mask"): Promise<CanvasImageSource> {
  if (typeof src === "function") {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    src(cv.getContext("2d")!, { width: w, height: h, layer });
    return cv;
  }
  if (typeof src !== "string") return src as CanvasImageSource;
  const el = new Image();
  el.crossOrigin = "anonymous";
  el.decoding = "async";
  el.src = src.trimStart().startsWith("<") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}` : src;
  await el.decode();
  return el;
}

/** Any CSS colour, including a variable, as linear red, green and blue from 0 to 1. */
export function parseColor(probe: HTMLElement, value: string): [number, number, number] {
  probe.style.color = "";
  probe.style.color = value;
  const m = getComputedStyle(probe).color.match(/[\d.]+/g);
  if (!m) return [0.9, 0.78, 0.47];
  return [+m[0] / 255, +m[1] / 255, +m[2] / 255].map((c) => Math.pow(c, 2.2)) as [number, number, number];
}

/** Height divided by width of a card, kept in range. `name` is the option it came from. */
export const cardAspect = (value?: number, name = "Card aspect") => within(name, value, 0.5, 2.4, 1.4);

/** Styles for the card's elements, shared by the React component and `mountCard`. */
export function cardStyles(ratio?: number, size?: number) {
  const aspect = cardAspect(ratio);
  const fit = within("fit", size, 0.2, 1, 0.8);
  return {
    host: {
      position: "relative",
      aspectRatio: "4 / 5",
      touchAction: "pan-y",
      WebkitTapHighlightColor: "transparent",
    },
    canvas: { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", display: "block" },
    overlay: {
      position: "absolute",
      top: `${((1 - fit) / 2) * 100}%`,
      left: "50%",
      height: `${fit * 100}%`,
      aspectRatio: `1 / ${aspect}`,
      marginLeft: `calc(${(-fit / aspect) * 50}% * 1)`,
      backfaceVisibility: "hidden",
      WebkitBackfaceVisibility: "hidden",
      transformOrigin: "50% 50%",
    },
  } as const;
}

const GLOWS = ["#ffffff", "#5fd6a8", "#3d9bff", "#8f5bff", "#ffab3d"];

/** What a card is made of: the prop if given, else the theme's setting for this rarity, else the theme's default. */
export function cardLook(opts: CardOptions) {
  const s = opts.theme?.card;
  const by = s?.byRarity?.[RARITIES[rarityLevel(opts.content?.rarity)]];
  return {
    finish: opts.finish ?? by?.finish ?? s?.finish ?? "gloss",
    holoPattern: opts.holoPattern ?? by?.holoPattern ?? s?.holoPattern ?? "plain",
    texture: opts.texture ?? by?.texture ?? s?.texture ?? "none",
    textureDepth: within("textureDepth", opts.textureDepth ?? by?.textureDepth ?? s?.textureDepth, 0, 3, 1),
    edge: opts.edge ?? by?.edge ?? s?.edge ?? opts.theme?.foil ?? "#e9c877",
    corner: opts.corner ?? by?.corner ?? s?.corner ?? 0.045,
    glowColor: by?.glowColor ?? s?.glowColor ?? GLOWS[rarityLevel(opts.content?.rarity)],
  };
}

const CARD_HOLO: [number, number, number, number] = [0.15, 1, 0.9, 0.2];

/** The four finish numbers for a card: metal, holo, lacquer, roughness. Each is kept from 0 to 1. */
export function cardFinish(opts: CardOptions): [number, number, number, number] {
  const f = cardLook(opts).finish;
  if (typeof f === "string") return f === "holo" ? CARD_HOLO : (FINISH[f] ?? FINISH.gloss);
  return [within("finish.metal", f.metal, 0, 1, 0.12), within("finish.holo", f.holo, 0, 1, 0), within("finish.coat", f.coat, 0, 1, 1), within("finish.rough", f.rough, 0, 1, 0.15)];
}

/** Shadow strength from the option: on, off, or a number from 0 to 1. */
export function shadowOf(v: boolean | number | undefined, on = 0.34): number {
  if (v === false) return 0;
  if (typeof v === "number") return within("shadow", v, 0, 1, 1) * 0.6;
  return on;
}

/** The holo patterns in the order the shader numbers them. */
export const HOLO_PATTERNS: (HoloPattern | "")[] = ["plain", "", "ice", "lines", "dots"];
/** The surface textures in the order the shader numbers them. */
export const CARD_TEXTURES: CardTexture[] = ["none", "linen", "brushed", "etched"];

/** The canvases `paintCardFaces` draws: colours and mask for each face asked for. */
export interface PaintedFaces {
  /** Colour layer and mask layer. */
  front?: [HTMLCanvasElement, HTMLCanvasElement];
  back?: [HTMLCanvasElement, HTMLCanvasElement];
}

/**
 * Draws a card's faces to canvases: through the theme's frame when there is one,
 * otherwise from the `front` and `back` layers given. `css` resolves CSS colours.
 */
export async function paintCardFaces(opts: CardOptions, css: (v: string) => string, w: number, h: number, want = { front: true, back: true }): Promise<PaintedFaces> {
  const s = opts.theme;
  const framed = !!s && opts.frame !== false && !opts.front;
  if (!s && !opts.front && (opts.content || opts.art)) warn("card.theme", "a card was given content or art but no theme, so they are not drawn. Pass a theme, such as flagship, or draw the face yourself with front.");
  const palette = s ? { colors: [0, 1, 2, 3].map((i) => css(s.colors[i] ?? s.colors[0])) as FrameInfo["colors"], ink: css(s.ink), foil: css(s.foil) } : null;
  const paint = (draw: FrameDraw, which: "color" | "mask", art: CanvasImageSource | null) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    draw(ctx, { width: w, height: h, layer: which, ...palette!, font: s!.fontFamily ?? DEFAULT_FONT, mono: s!.monoFamily ?? DEFAULT_MONO, content: opts.content ?? {}, art, hasArt: !!opts.art, rarity: rarityLevel(opts.content?.rarity), surface: surfaceFor(which) });
    return cv;
  };
  const out: PaintedFaces = {};
  if (want.front) {
    if (framed) {
      const [art, artMask] = await Promise.all([opts.art ? tryLoad(opts.art, w, h, "color") : null, opts.artMask ? tryLoad(opts.artMask, w, h, "mask") : null]);
      out.front = [paint(s!.frame, "color", art), paint(s!.frame, "mask", artMask)];
    } else out.front = await Promise.all([rasterise(opts.front?.color, w, h, "color"), rasterise(opts.front?.mask, w, h, "mask")]);
  }
  if (want.back) {
    if (s && !opts.back) out.back = [paint(s.back, "color", null), paint(s.back, "mask", null)];
    else out.back = await Promise.all([rasterise(opts.back?.color, w, h, "color"), rasterise(opts.back?.mask, w, h, "mask")]);
  }
  return out;
}

/** Builds a card on elements you provide. `mountCard` creates the elements for you. */
export function createCard(els: CardElements, initial: CardOptions = {}): CardHandle {
  const { host, canvas, overlay } = els;
  let given = initial.theme;
  let pageLight = pageIsLight(host);
  let opts: CardOptions = { ...initial, theme: themeFor(given, wantsLight(initial.scheme, pageLight)) };
  const aspect = () => cardAspect(opts.aspect);
  const fit = () => within("fit", opts.fit, 0.2, 1, 0.8);

  let gl: WebGL2RenderingContext | null = null;
  let layer: CardLayer | null = null;
  try {
    gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: (window.devicePixelRatio || 1) < 1.5, depth: false, stencil: false });
    if (gl) {
      layer = new CardLayer(gl);
      gl.clearColor(0, 0, 0, 0);
    }
  } catch (err) {
    layer = null;
    if (typeof console !== "undefined") console.warn(err);
  }
  let front = layer?.createFace();
  let back = layer?.createFace();
  let lost = false;
  const probe = document.createElement("span");
  canvas.appendChild(probe);
  const css = (v: string) => {
    probe.style.color = "";
    probe.style.color = v;
    return (probe.style.color && getComputedStyle(probe).color) || v;
  };

  const motion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const still = () => (opts.reducedMotion === "auto" || opts.reducedMotion === undefined ? !!motion?.matches : opts.reducedMotion);

  const st = { tx: 0, ty: 0, hx: 0, hy: 0, hover: false, turns: opts.flipped ? 1 : 0, flip: opts.flipped ? Math.PI : 0, flipVel: 0, pitch: 0, t: 0, lastX: 9, lastY: 9, lastFlip: 9 };
  let grab: { id: number; x0: number; y0: number; flip0: number; pitch0: number; moved: boolean; vel: number; at: number; was: number } | null = null;
  let destroyed = false;
  let visible = true;
  let ready = false;
  let raf = 0;
  let prev = 0;
  let quiet = 0;
  let artKey = "";
  let shownSrcs: unknown[] = [];
  let loading = 0;
  let box: DOMRect | null = null;
  let cssW = 1;
  let cssH = 1;
  const odd = (n: number) => ((n % 2) + 2) % 2 === 1;

  const look = () => cardLook(opts);
  const finish = () => cardFinish(opts);

  function artWidth() {
    if (opts.resolution !== undefined) return Math.round(within("resolution", opts.resolution, 64, 4096, 512));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const shown = ((cssH * fit()) / aspect()) * dpr;
    return clamp(Math.ceil((shown * 1.15) / 128) * 128, 512, 1024);
  }

  async function refreshArt() {
    if (!layer || !front || !back) return;
    const L = look();
    const s = opts.theme;
    const framed = !!s && opts.frame !== false && !opts.front;
    const palette = s ? { colors: [0, 1, 2, 3].map((i) => css(s.colors[i] ?? s.colors[0])) as FrameInfo["colors"], ink: css(s.ink), foil: css(s.foil) } : null;
    const w = artWidth();
    const h = Math.round(w * aspect());
    const key = JSON.stringify([L.holoPattern, L.texture, L.textureDepth, opts.seed, aspect(), w, framed, s?.name, palette, s ? opts.content : 0]);
    const srcs = [opts.front?.color, opts.front?.mask, opts.back?.color, opts.back?.mask, opts.art, opts.artMask, s?.frame, s?.back];
    if (ready && key === artKey && srcs.every((v, i) => v === shownSrcs[i])) return;
    artKey = key;
    shownSrcs = srcs;
    const mine = ++loading;
    try {
      const { front: [fc, fm], back: [bc, bm] } = (await paintCardFaces(opts, css, w, h)) as Required<PaintedFaces>;
      while (!destroyed && !layer.ready()) await new Promise((r) => requestAnimationFrame(r));
      if (destroyed || mine !== loading) return;
      const o = { aspect: aspect(), seed: opts.seed ?? 1, pattern: Math.max(0, HOLO_PATTERNS.indexOf(L.holoPattern)), texture: Math.max(0, CARD_TEXTURES.indexOf(L.texture)), depth: L.textureDepth };
      layer.setFace(front, fc, fm, o);
      layer.setFace(back, bc, bm, { ...o, texture: o.texture });
      const first = !ready;
      ready = true;
      kick();
      if (first) requestAnimationFrame(() => opts.onReady?.());
    } catch (err) {
      if (typeof console !== "undefined") console.warn("foilpack: card art failed to load", err);
    }
  }

  function size() {
    box = null;
    const r = host.getBoundingClientRect();
    cssW = r.width || 1;
    cssH = r.height || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    kick();
  }

  let edgeKey = "";
  let edgeRgb: [number, number, number] = [0.8, 0.6, 0.2];
  const drawArgs: CardDraw = { rotX: 0, rotY: 0, rotZ: 0, width: 1, x: 0, y: 0, z: 0, aspect: 1.4, corner: 0.045, bend: 0.012, viewH: 1, canvasAR: 1, metal: 0, holo: 0, coat: 1, rough: 0.15, edge: edgeRgb, shadow: 0.34, glow: 0, light: edgeRgb, thick: 1, lightAngle: 0, exposure: 1, alpha: 1 };

  function draw(rotX: number, rotY: number) {
    if (!gl || !layer || !front || !back || !ready) return;
    const L = look();
    if (L.edge !== edgeKey) {
      edgeKey = L.edge;
      edgeRgb = parseColor(probe, L.edge);
    }
    const [metal, holo, coat, rough] = finish();
    const d = drawArgs;
    d.rotX = rotX;
    d.rotY = rotY;
    d.aspect = aspect();
    d.corner = L.corner;
    d.viewH = (aspect() * 0.5) / fit();
    d.canvasAR = canvas.width / canvas.height;
    d.metal = metal;
    d.holo = holo;
    d.coat = coat;
    d.rough = rough;
    d.edge = edgeRgb;
    d.shadow = shadowOf(opts.shadow);
    d.thick = within("thickness", opts.thickness, 0, 3, 1);
    d.bend = 0.012 * within("bend", opts.bend, 0, 3, 1);
    d.lightAngle = (within("light.angle", opts.light?.angle, -180, 180, 0) * Math.PI) / 180;
    d.exposure = within("light.exposure", opts.light?.exposure, 0.5, 1.6, 1);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    layer.draw(front, back, d);
  }

  function frame(now: number) {
    raf = 0;
    if (destroyed || lost) return;
    const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016);
    prev = now;
    st.t += dt;
    const calm = still();

    let gx = 0;
    let gy = 0;
    if (opts.tilt) {
      gx = clamp(opts.tilt.x, -1, 1);
      gy = clamp(opts.tilt.y, -1, 1);
    } else if (!calm && !grab) {
      if (st.hover) {
        gx = st.hx;
        gy = st.hy;
      } else if (opts.idle ?? true) {
        gx = Math.sin(st.t * 0.8) * 0.45;
        gy = Math.sin(st.t * 1.05 + 1) * 0.25;
      }
    }
    const ease = 1 - Math.exp(-dt * 8);
    st.tx += (gx - st.tx) * ease;
    st.ty += (gy - st.ty) * ease;

    const target = st.turns * Math.PI;
    if (!grab) {
      const steps = Math.ceil(dt / 0.006);
      for (let i = 0; i < steps; i++) {
        const h = dt / steps;
        st.flipVel += (90 * (target - st.flip) - 13 * st.flipVel) * h;
        st.flip += st.flipVel * h;
      }
      if (calm || (Math.abs(target - st.flip) < 0.0008 && Math.abs(st.flipVel) < 0.01)) {
        st.flip = target;
        st.flipVel = 0;
      }
      st.pitch *= Math.exp(-dt * 6);
      if (Math.abs(st.pitch) < 1e-4) st.pitch = 0;
    }

    const range = within("tiltRange", opts.tiltRange, 0, 2, 1);
    const rotX = st.ty * 0.3 * range + st.pitch;
    const rotY = st.tx * 0.42 * range + st.flip;
    const changed = Math.abs(st.tx - st.lastX) > 2e-4 || Math.abs(rotX - st.lastY) > 2e-4 || Math.abs(st.flip - st.lastFlip) > 2e-4;
    if (changed || quiet === 0) {
      st.lastX = st.tx;
      st.lastY = rotX;
      st.lastFlip = st.flip;
      draw(rotX, rotY);
      if (overlay && overlay.firstChild) {
        const pxPerUnit = (cssH * fit()) / aspect();
        overlay.style.transform = `perspective(${(+CAMERA * pxPerUnit).toFixed(1)}px) rotateY(${rotY.toFixed(4)}rad) rotateX(${(-rotX).toFixed(4)}rad)`;
        overlay.style.setProperty("--pk-tilt-x", st.tx.toFixed(3));
        overlay.style.setProperty("--pk-tilt-y", st.ty.toFixed(3));
      }
      if (changed) opts.onTilt?.(st.tx, st.ty);
    }
    quiet = changed ? 0 : quiet + 1;
    idling = !st.hover && !opts.tilt && !grab && Math.abs(target - st.flip) < 1e-3 && st.pitch === 0;
    if (quiet < 20) schedule();
  }

  let nap = 0;
  let idling = false;
  function schedule() {
    if (raf || nap || destroyed || !visible || opts.paused) return;
    if (idling) nap = window.setTimeout(wake, 1000 / IDLE_FPS - 4);
    else raf = requestAnimationFrame(frame);
  }
  function wake() {
    nap = 0;
    if (!raf && !destroyed) raf = requestAnimationFrame(frame);
  }
  function kick() {
    quiet = 0;
    idling = false;
    if (nap) {
      clearTimeout(nap);
      nap = 0;
    }
    if (!raf) prev = 0;
    schedule();
  }

  function setTurns(n: number) {
    const was = odd(st.turns);
    st.turns = n;
    opts.flipped = odd(n);
    if (was !== opts.flipped) opts.onFlip?.(opts.flipped);
    kick();
  }

  const onMove = (e: PointerEvent) => {
    if (opts.interactive === false) return;
    const r = (box ??= host.getBoundingClientRect());
    st.hx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    st.hy = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    st.hover = true;
    if (grab && e.pointerId === grab.id) {
      const dx = e.clientX - grab.x0;
      const dy = e.clientY - grab.y0;
      if (!grab.moved && Math.hypot(dx, dy) > 6) grab.moved = true;
      if (grab.moved) {
        const cardW = (cssH * fit()) / aspect();
        st.flip = grab.flip0 + (dx / cardW) * Math.PI;
        st.pitch = clamp(grab.pitch0 + (dy / (cardW * aspect())) * 1.1, -0.7, 0.7);
        const ms = e.timeStamp - grab.at;
        if (ms > 0) {
          grab.vel = grab.vel * 0.6 + ((st.flip - grab.was) / ms) * 400;
          grab.at = e.timeStamp;
          grab.was = st.flip;
        }
      }
    }
    kick();
  };
  const onDown = (e: PointerEvent) => {
    onMove(e);
    if (opts.interactive === false || opts.control !== "orbit" || e.button > 0 || still()) return;
    grab = { id: e.pointerId, x0: e.clientX, y0: e.clientY, flip0: st.flip, pitch0: st.pitch, moved: false, vel: 0, at: e.timeStamp, was: st.flip };
    st.flipVel = 0;
    host.setPointerCapture?.(e.pointerId);
  };
  const onUp = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    if (g.moved) {
      const carry = e.timeStamp - g.at < 90 ? g.vel : 0;
      st.flipVel = carry;
      setTurns(Math.round((st.flip + carry * 0.16) / Math.PI));
    }
    if (e.pointerType !== "mouse") st.hover = false;
    kick();
  };
  const onLeave = () => {
    if (!grab) st.hover = false;
    kick();
  };
  const forget = () => {
    box = null;
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    if (!gl) return;
    layer = new CardLayer(gl);
    front = layer.createFace();
    back = layer.createFace();
    ready = false;
    shownSrcs = [];
    void refreshArt();
  };
  const onTheme = () => {
    pageLight = pageIsLight(host);
    opts = { ...opts, theme: themeFor(given, wantsLight(opts.scheme, pageLight)) };
    void refreshArt();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointercancel", onUp);
  host.addEventListener("pointerenter", forget);
  window.addEventListener("scroll", forget, { passive: true, capture: true });
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => size()) : null;
  ro?.observe(host);
  const io =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          visible = entries[entries.length - 1].isIntersecting;
          if (visible) kick();
        })
      : null;
  io?.observe(host);
  const mo = typeof MutationObserver === "function" ? new MutationObserver(onTheme) : null;
  mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });

  size();
  void refreshArt();

  return {
    get webgl() {
      return !!layer;
    },
    flip(to) {
      if (to === undefined || to !== odd(st.turns)) setTurns(st.turns + 1);
    },
    update(next) {
      if (next.theme !== undefined) given = next.theme;
      opts = { ...opts, ...next };
      opts.theme = themeFor(given, wantsLight(opts.scheme, pageLight));
      if (next.flipped !== undefined && next.flipped !== odd(st.turns)) {
        st.turns += 1;
      }
      void refreshArt();
      kick();
    },
    async toBlob(o = {}) {
      if (!layer || !ready) return null;
      const keep = [canvas.width, canvas.height];
      if (o.width) {
        canvas.width = o.width;
        canvas.height = Math.round((o.width * keep[1]) / keep[0]);
      }
      draw((o.tilt?.y ?? 0) * 0.3, (o.tilt?.x ?? 0) * 0.42);
// why: read in the same task as the draw. The browser clears the drawing buffer after it.
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      canvas.width = keep[0];
      canvas.height = keep[1];
      kick();
      return blob;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(nap);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("pointerenter", forget);
      window.removeEventListener("scroll", forget, { capture: true });
      ro?.disconnect();
      io?.disconnect();
      mo?.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      probe.remove();
      if (layer && front && back) {
        layer.deleteFace(front);
        layer.deleteFace(back);
        layer.dispose();
      }
      if (gl) release(gl, canvas);
    },
  };
}

/** Builds a card inside any element, for use without React. `overlay` is where HTML on top of the card goes. */
export function mountCard(host: HTMLElement, options: CardOptions = {}): CardHandle & { overlay: HTMLElement } {
  const css = cardStyles(options.aspect, options.fit);
  const keep = host.style.aspectRatio || getComputedStyle(host).aspectRatio;
  const positioned = getComputedStyle(host).position !== "static";
  Object.assign(host.style, css.host, positioned ? { position: host.style.position } : null);
  if (keep && keep !== "auto") host.style.aspectRatio = keep;
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, css.canvas);
  canvas.setAttribute("aria-hidden", "true");
  const overlay = document.createElement("div");
  Object.assign(overlay.style, css.overlay);
  host.append(canvas, overlay);
  const handle = createCard({ host, canvas, overlay }, options);
  return Object.assign(Object.create(handle), {
    overlay,
    destroy() {
      handle.destroy();
      canvas.remove();
      overlay.remove();
    },
  });
}
