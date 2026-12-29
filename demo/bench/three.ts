// The usual way to build the same thing: three.js, a physically based material, a studio
// environment map, a colour map and a normal map. Same box, same grid, same texture size,
// same idle sway. It has no tear, so it does less than foilpack. Named imports, so the
// bundler can drop what is not used.
const t0 = performance.now();
const { WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, Mesh, MeshPhysicalMaterial, CanvasTexture, PMREMGenerator, SRGBColorSpace, ACESFilmicToneMapping, DoubleSide } = await import("three");
const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");

const W = 560, H = 700;
const renderer = new WebGLRenderer({ antialias: !location.search.includes("noaa"), alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(W, H);
renderer.toneMapping = ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new Scene();
scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new PerspectiveCamera(30, W / H, 0.1, 20);
camera.position.z = 4.2;

function art(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 1244;
  draw(c.getContext("2d")!, c.width, c.height);
  return new CanvasTexture(c);
}
const map = art((ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, "#2a2738");
  g.addColorStop(1, "#0d0d12");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#e9c877";
  ctx.font = "800 100px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("UNWRAPPED", w / 2, h * 0.68);
});
map.colorSpace = SRGBColorSpace;
const normalMap = art((ctx, w, h) => {
  ctx.fillStyle = "#8080ff";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgb(${110 + Math.random() * 40},${118 + Math.random() * 20},255)`;
    ctx.fillRect(Math.random() * w, 0, 6 + Math.random() * 30, h);
  }
});

const geo = new PlaneGeometry(1, 1.62, 56, 100);
const pos = geo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i) * 2, y = pos.getY(i) / 0.81;
  pos.setZ(i, 0.095 * Math.pow(Math.max(1 - Math.abs(x) ** 2.2, 0), 0.68) * Math.max(1 - y ** 6, 0));
}
geo.computeVertexNormals();
const mesh = new Mesh(geo, new MeshPhysicalMaterial({ map, normalMap, metalness: 1, roughness: 0.34, clearcoat: 0.6, side: DoubleSide }));
scene.add(mesh);

let frames = 0;
function tick(t: number) {
  const s = t / 1000;
  mesh.rotation.y = Math.sin(s * 0.75) * 0.2;
  mesh.rotation.x = Math.sin(s * 0.95 + 1) * 0.06;
  mesh.position.y = Math.sin(s * 1.5) * 0.016;
  renderer.render(scene, camera);
  if (++frames === 2) {
    const gl = renderer.getContext();
    gl.finish();
    (window as any).bench = { startupMs: +(performance.now() - t0).toFixed(1), canvas: [renderer.domElement.width, renderer.domElement.height], samples: gl.getParameter(gl.SAMPLES), textures: renderer.info.memory.textures };
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// Raw cost of one frame, measured the same way as the foilpack page.
(window as any).throughput = async (n: number) => {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const px = new Uint8Array(4);
  const run = (count: number) => {
    for (let i = 0; i < count; i++) {
      mesh.rotation.y = Math.sin(i * 0.07) * 0.2;
      mesh.rotation.x = Math.sin(i * 0.11) * 0.06;
      renderer.render(scene, camera);
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };
  run(30);
  const t = performance.now();
  run(n);
  return { msPerFrame: +((performance.now() - t) / n).toFixed(3), samples: gl.getParameter(gl.SAMPLES) };
};
export {};
