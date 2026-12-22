// 3D stage, part 1: render setup, toon materials, ink outlines, geometry helpers (Three.js, runs in a headless browser).
// The 3D world uses three.js Y-up coordinates, so the camera plan from the story drops straight in.
// Characters stay 2D cards; everything else is real 3D.
// Run (after build.py):  node render.mjs --data data --out frames --frames 0-449 [--quality high|standard|preview] [--scale 1.0] [--samples 16] [--resume]
//              demo:     node render.mjs --demo --out demo        (no browser export needed: renders 3 stills of each example set)
import * as THREE from 'three';
import { GTAOPass } from './lib/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from './lib/addons/postprocessing/Pass.js';
import { RoundedBoxGeometry } from './lib/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from './lib/addons/lights/RectAreaLightUniformsLib.js';

const Q = new URLSearchParams(location.search);
const arg = (k, d) => Q.get(k) ?? d;
const QUALITY = arg('quality', 'standard');   // preview = fast motion proxy | standard | high
const SCALE = +arg('scale', 1);
const SAMPLES = QUALITY === 'preview' ? 1 : +arg('samples', QUALITY === 'high' ? 64 : 16);
const INKX = +arg('ink', 2.6);
const DEMO = Q.has('demo');
const ASPECT = arg('aspect', '9:16');   // 9:16 Shorts or 16:9 longform
const [W, H] = (ASPECT === '9:16' ? [1080, 1920] : [1920, 1080]).map((v) => Math.round(v * SCALE));
const EXPOSURE = 2 ** 0.08;

RectAreaLightUniformsLib.init();
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); document.body.appendChild(renderer.domElement);
renderer.useLegacyLights = false;
renderer.shadowMap.enabled = QUALITY !== 'preview'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;   // exposure + sRGB happen in the final pass
const S = new THREE.Scene();

// canvas textures exported by export.mjs (render.mjs tells us which exist)
const TEX = {};
await Promise.all(arg('tex', '').split(',').filter(Boolean).map(async (n) => {
  const t = await new THREE.TextureLoader().loadAsync(`/data/tex/${n}.png`);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; TEX[n] = t;
}));

const hexc = (h, s = 1) => new THREE.Color(h).multiplyScalar(s);   // THREE.Color converts sRGB -> linear

// ---------------- materials ----------------
const MATS = {};
function mat_toon(col, rough = 0.62, spec = 0.18, emit = null, emit_s = 0) {
  const key = ['t', col, rough, spec, emit, emit_s].join();
  if (!MATS[key]) MATS[key] = new THREE.MeshPhysicalMaterial({ color: hexc(col), roughness: rough, specularIntensity: spec * 2,
    emissive: emit ? hexc(emit) : new THREE.Color(0), emissiveIntensity: emit_s });
  return MATS[key];
}
function mat_emit(col, s = 3) {
  const key = ['e', col, s].join();
  if (!MATS[key]) MATS[key] = new THREE.MeshBasicMaterial({ color: hexc(col, s) });
  return MATS[key];
}
function mat_tex(name, { rep = [1, 1], alpha = false, unlit = false, rough = 0.62 } = {}) {
  const key = ['x', name, rep, alpha, unlit].join();
  if (MATS[key]) return MATS[key];
  if (!TEX[name]) return mat_toon(name === 'coin' ? '#d9a32e' : name === 'bill' ? '#8fbf6a' : '#e9e1d2');
  let t = TEX[name];
  if (rep[0] !== 1 || rep[1] !== 1) { t = t.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.needsUpdate = true; }
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: rough, specularIntensity: 1 });
  if (unlit) { m.emissive.set('#ffffff'); m.emissiveMap = t; m.emissiveIntensity = 0.12; }
  if (alpha) { m.alphaTest = 0.5; m.userData.cutout = t; }
  return (MATS[key] = m);
}
function mat_fade(col, emit = false) {   // one material per object, so each can fade on its own
  return new THREE.MeshPhysicalMaterial({ color: hexc(col), roughness: 0.8, transparent: true, depthWrite: false,
    emissive: emit ? hexc(col) : new THREE.Color(0), emissiveIntensity: emit ? 1.2 : 0 });
}
const set_alpha = (m, a) => { m.opacity = Math.max(0, Math.min(1, a)); };

// ink outline (inverted hull): back faces pushed out along smoothed normals
const inkVert = `attribute vec3 inkNormal; uniform float thick; varying float vD;
  void main(){ vec4 mv = modelViewMatrix*vec4(position + inkNormal*thick, 1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`;
const INKCOL = hexc('#1c1410');
function inkShell(geo, thick) {
  const u = { thick: { value: thick }, col: { value: INKCOL } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, vertexShader: inkVert,
    fragmentShader: `uniform vec3 col; void main(){ gl_FragColor = vec4(col,1.); }` }));
  m.userData.ink = u; return m;
}
function addInkNormals(geo) {   // average the normals of vertices that share a position, so hard edges do not split
  if (geo.attributes.inkNormal) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; keys.push(k);
    let e = sum.get(k); if (!e) sum.set(k, (e = { v: new THREE.Vector3(), seen: new Set() }));
    const v = new THREE.Vector3().fromBufferAttribute(n, i), id = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!e.seen.has(id)) { e.seen.add(id); e.v.add(v); }
  }
  const out = new Float32Array(p.count * 3);
  keys.forEach((k, i) => { const v = sum.get(k).v.clone().normalize(); v.toArray(out, i * 3); });
  geo.setAttribute('inkNormal', new THREE.BufferAttribute(out, 3)); return geo;
}

// ---------------- geometry ----------------
const ROOT = new THREE.Group(); S.add(ROOT);
function grp(name, { loc = [0, 0, 0], rot = [0, 0, 0], parent = ROOT } = {}) {
  const e = new THREE.Group(); e.name = name; e.position.set(...loc); e.rotation.set(...rot); parent.add(e); return e;
}
const g_box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const g_cyl = (rt, rb, h, seg = 20, caps = true) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, !caps);
const g_sphere = (r, u = 16, v = 10) => new THREE.SphereGeometry(r, u, v).rotateX(Math.PI / 2);
const g_plane = (w, h) => new THREE.PlaneGeometry(w, h);
const g_circle = (r, seg = 48) => new THREE.CircleGeometry(r, seg);
const g_ring = (ri, ro, seg = 32) => new THREE.RingGeometry(ri, ro, seg);
const g_torus = (R_, r, tseg = 32, rseg = 8, arc = 2 * Math.PI) => new THREE.TorusGeometry(R_, r, rseg, tseg, arc);
const g_cone = (r, h, seg = 12, open_end = false) => new THREE.ConeGeometry(r, h, seg, 1, open_end);
const g_octa = (r) => new THREE.OctahedronGeometry(r);
function g_tube(pts, r, seg = 8) {
  const path = new THREE.CurvePath(), v = pts.map((p) => new THREE.Vector3(...p));
  for (let i = 0; i < v.length - 1; i++) path.add(new THREE.LineCurve3(v[i], v[i + 1]));
  return new THREE.TubeGeometry(path, (v.length - 1) * 4, r, seg, false);
}
const MESHES = {};
function obj(name, geo, mats, { loc = [0, 0, 0], rot = [0, 0, 0], parent = ROOT, ink = 0.012, share = null, smooth = false, shadow = true } = {}) {
  let me = share && MESHES[share];
  if (!me) {
    me = geo;
    if (!smooth && /^(Cylinder|Cone|Sphere|Torus)/.test(geo.type)) { me = geo.index ? geo.toNonIndexed() : geo; me.computeVertexNormals(); }
    if (ink) addInkNormals(me);
    if (share) MESHES[share] = me;
  }
  const o = new THREE.Mesh(me, mats); o.name = name; o.position.set(...loc); o.rotation.set(...rot); parent.add(o);
  const first = Array.isArray(mats) ? mats[0] : mats;
  o.castShadow = shadow && !first.transparent; o.receiveShadow = true;
  if (ink) { addInkNormals(me); o.add(inkShell(me, ink * INKX)); }
  return o;
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R = rng(11);
const P2 = Math.PI / 2;
const rad = THREE.MathUtils.degToRad;

// 3D stage, part 2a: free downloaded assets (glTF models, PBR textures, HDRI sky light).
// Get them with get_asset.py; they are listed in assets/assets.json. Everything here is optional.
const { GLTFLoader } = await import('./lib/addons/loaders/GLTFLoader.js');
const { RGBELoader } = await import('./lib/addons/loaders/RGBELoader.js');
const res = await fetch('/assets/assets.json');
const LIB = res.ok ? await res.json() : {};
const MODELS = {}, PBR = {}, HDRI = {};
const url = (p) => '/assets/' + p;
await Promise.all([
  ...Object.entries(LIB.models || {}).map(async ([n, p]) => { MODELS[n] = (await new GLTFLoader().loadAsync(url(p))).scene; }),
  ...Object.entries(LIB.textures || {}).map(async ([n, maps]) => {
    PBR[n] = {};
    for (const [slot, p] of Object.entries(maps)) {
      const t = await new THREE.TextureLoader().loadAsync(url(p));
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (slot === 'map') t.colorSpace = THREE.SRGBColorSpace; PBR[n][slot] = t;
    }
  }),
  ...Object.entries(LIB.hdris || {}).map(async ([n, p]) => { const t = await new RGBELoader().loadAsync(url(p)); t.mapping = THREE.EquirectangularReflectionMapping; HDRI[n] = t; }),
]);
const need = (lib, name, kind) => { if (!lib[name]) throw new Error(`${kind} "${name}" is not in assets/assets.json`); return lib[name]; };

// material from a downloaded texture set. rep = how many times it tiles
function mat_pbr(name, { rep = [1, 1], tint = '#ffffff', rough = 1 } = {}) {
  const key = ['p', name, rep, tint, rough].join();
  if (!MATS[key]) {
    const m = new THREE.MeshPhysicalMaterial({ color: hexc(tint), roughness: rough });
    for (const [slot, src] of Object.entries(need(PBR, name, 'texture'))) { const t = src.clone(); t.repeat.set(...rep); t.needsUpdate = true; m[slot] = t; }
    MATS[key] = m;
  }
  return MATS[key];
}

// place a downloaded model: its base sits at loc, scaled to `height` metres, with the same ink outline as the built shapes
function place_model(name, { loc = [0, 0, 0], rot = [0, 0, 0], parent = ROOT, height = null, ink = 0.008, shadow = true } = {}) {
  const src = need(MODELS, name, 'model').clone(true);
  src.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(src), size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
  const k = height ? height / size.y : 1;
  const holder = grp(name, { loc, rot, parent }), fit = new THREE.Group();
  fit.scale.setScalar(k); fit.position.set(-mid.x * k, -bb.min.y * k, -mid.z * k); fit.add(src); holder.add(fit);
  const meshes = []; src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const m = o.material;
    o.castShadow = shadow && !m.transparent; o.receiveShadow = true;
    if (m.alphaTest > 0 && m.map) m.userData.cutout = m.map;
    if (ink && !m.transparent && !m.alphaTest && !o.isSkinnedMesh) {
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      addInkNormals(o.geometry);
      // thickness is in the mesh's own units, so undo the model's scale
      const s = o.getWorldScale(new THREE.Vector3());
      o.add(inkShell(o.geometry, ink * INKX / Math.max(Math.abs(s.x), 1e-6)));
    }
  }
  return holder;
}

// 3D stage, part 2: reusable props (rooms, lamps, desks, shelves, books, rounded boxes, a cartoon car).
const DARKW = mat_toon('#2a1d16');
function sign_mat(name, lines, bg, fg, w = 1024, h = 320, border = '#f0c75a') {
  // signs are generated by the exporter (tex/<name>.png); fall back to a solid colour
  return TEX[name] ? mat_tex(name, { unlit: true }) : mat_toon(bg);
}
function room(parent, w, d, h, wallmat, floormat, ceilcol = '#3a2a2a', ink_trim = '#e0b04a') {
  obj('fl', g_plane(w, d), floormat, { rot: [-P2, 0, 0], parent, ink: 0 });
  obj('wb', g_plane(w, h), wallmat, { loc: [0, h / 2, -d / 2], parent, ink: 0 });
  obj('wl', g_plane(d, h), wallmat, { loc: [-w / 2, h / 2, 0], rot: [0, P2, 0], parent, ink: 0 });
  obj('wr', g_plane(d, h), wallmat, { loc: [w / 2, h / 2, 0], rot: [0, -P2, 0], parent, ink: 0 });
  obj('NOCEIL', g_plane(w, d), mat_toon(ceilcol), { loc: [0, h, 0], rot: [P2, 0, 0], parent, ink: 0 });
  obj('bb', g_box(w, 0.18, 0.06), mat_toon(ink_trim), { loc: [0, 0.09, -d / 2 + 0.03], parent, ink: 0.006 });
}
function lamp(parent, x, y, z, energy = 80, col = [1.0, 0.88, 0.7], r = 0.3) {   // energy in watts
  const L = new THREE.PointLight(new THREE.Color(...col), energy / (4 * Math.PI), 0, 2);
  L.position.set(x, y, z); L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.002; L.shadow.normalBias = 0.02; L.shadow.camera.near = 0.05;
  L.userData.lamp = { r, home: L.position.clone() }; parent.add(L); return L;
}
function desk(parent, x, z, col = '#8a5a34', w = 1.0, d = 0.6, h = 0.72) {
  const g = grp('desk', { loc: [x, 0, z], parent }); obj('top', g_box(w, 0.05, d), mat_toon(col), { loc: [0, h, 0], parent: g, ink: 0.008 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) obj('leg', g_box(0.05, h, 0.05), mat_toon('#4a3020'), { loc: [sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05)], parent: g, ink: 0.004 });
  return g;
}
function books(parent, x, y, z, n = 8, w = 0.9) {
  const cols = ['#b8282b', '#2a4f9c', '#2fa35a', '#e0b04a', '#8a3fd1', '#c98a3a', '#1f6f73'];
  for (let i = 0; i < n; i++) { const hgt = 0.22 + (i * 37 % 9) / 60; obj('bk', g_box(w / n * 0.9, hgt, 0.18), mat_toon(cols[i % cols.length]), { loc: [x - w / 2 + (i + 0.5) * w / n, y + hgt / 2, z], parent, ink: 0.004 }); }
}
function shelf(parent, x, z, ry = 0, rows = 4, w = 1.4) {
  const g = grp('shelf', { loc: [x, 0, z], rot: [0, ry, 0], parent }); const wood = mat_toon('#5a3420');
  obj('back', g_box(w, 2.2, 0.04), wood, { loc: [0, 1.1, -0.18], parent: g, ink: 0.01 });
  obj('top', g_box(w, 0.05, 0.36), wood, { loc: [0, 2.2, -0.02], parent: g, ink: 0.008 });
  for (const s of [-1, 1]) obj('side', g_box(0.05, 2.2, 0.36), wood, { loc: [s * (w / 2 - 0.025), 1.1, -0.02], parent: g, ink: 0.008 });
  for (let r = 0; r < rows; r++) { obj('board', g_box(w - 0.08, 0.04, 0.3), mat_toon('#8a5a34'), { loc: [0, 0.3 + r * 0.5, 0], parent: g, ink: 0 }); books(g, 0, 0.32 + r * 0.5, 0.02, 7 + r, w - 0.2); }
  return g;
}

// ---- rounded / tapered boxes for the car and props ----
function g_rbox(w, h, d, r = 0.05, seg = 3, top_x = 1, top_z = 1, top_dz = 0) {
  r = Math.min(r, Math.min(w, h, d) * 0.499);
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d);
  if (top_x !== 1 || top_z !== 1 || top_dz !== 0) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, Math.min(1, p.getY(i) / h + 0.5));
      p.setX(i, p.getX(i) * (1 + (top_x - 1) * t)); p.setZ(i, p.getZ(i) * (1 + (top_z - 1) * t) + top_dz * t);
    }
    g.computeVertexNormals();
  }
  return g;
}
function tire(parent, loc, R_ = 0.34, white = true) {
  const w = grp('wheel', { loc, parent });
  obj('tyre', g_torus(R_ - 0.1, 0.11, 28, 10), mat_toon('#1a1418', 0.8), { rot: [0, P2, 0], parent: w, ink: 0.008, smooth: true });
  if (white) obj('ww', g_torus(R_ - 0.13, 0.035, 28, 6), mat_toon('#f6f3ee'), { loc: [0.075, 0, 0], rot: [0, P2, 0], parent: w, ink: 0 });
  obj('hub', g_cyl(R_ - 0.17, R_ - 0.17, 0.16, 20), mat_toon('#e8edf2', 0.15, 0.95), { rot: [0, 0, P2], parent: w, ink: 0.004 });
  obj('hubs', g_box(0.18, 0.04, 0.03), mat_toon('#d8282f'), { loc: [0.085, 0, 0], parent: w, ink: 0 });   // makes the spin visible
  return w;
}
function make_car(parent, body = '#3fc1c9', roof = '#f6efe0', loc = [0, 0, 0], ry = 0) {
  const car = grp('car', { loc, rot: [0, ry, 0], parent });
  const B_ = mat_toon(body, 0.28, 0.55), RF = mat_toon(roof, 0.3, 0.4), CH = mat_toon('#eef3f8', 0.12, 0.95), GL = mat_toon('#9fd6f5', 0.08, 0.6, '#9fd6f5', 0.25);
  const at = (x, y, z, extra = {}) => ({ loc: [x, y, z], parent: car, ...extra });
  obj('body', g_rbox(1.9, 0.55, 4.7, 0.16, 4), B_, at(0, 0.6, 0, { ink: 0.016 }));
  obj('belt', g_rbox(1.94, 0.06, 4.5, 0.02, 2), CH, at(0, 0.74, 0, { ink: 0 }));
  obj('cabin', g_rbox(1.66, 0.5, 2.2, 0.08, 3, 0.9, 0.72), GL, at(0, 1.1, -0.25, { ink: 0.012 }));
  obj('roof', g_rbox(1.56, 0.08, 1.72, 0.04, 2), RF, at(0, 1.37, -0.25, { ink: 0.01 }));
  for (const sx of [-1, 1]) {
    obj('pillar', g_box(0.06, 0.48, 0.1), RF, at(sx * 0.74, 1.1, -0.27, { ink: 0.004 }));
    obj('fin', g_rbox(0.16, 0.34, 1.2, 0.05, 2, 0.6, 0.6, -0.25), B_, at(sx * 0.84, 0.92, -1.75, { ink: 0.008 }));
    obj('tail', g_sphere(0.07, 10, 8), mat_emit('#ff3a3a', 4), at(sx * 0.84, 0.95, -2.37, { ink: 0.003 }));
    obj('hlr', g_torus(0.11, 0.025, 20, 6), CH, at(sx * 0.66, 0.7, 2.36, { ink: 0 }));
    obj('hl', g_sphere(0.1, 12, 10), mat_emit('#fff6c8', 3), at(sx * 0.66, 0.7, 2.33, { ink: 0.003 }));
    obj('stripe', g_box(0.02, 0.1, 2.6), CH, at(sx * 0.96, 0.55, 0.2, { ink: 0 }));
  }
  for (const z of [2.42, -2.42]) obj('bump', g_rbox(2.0, 0.16, 0.16, 0.06, 3), CH, at(0, 0.4, z, { ink: 0.006 }));
  obj('grille', g_box(1.1, 0.22, 0.04), mat_toon('#2a2a30'), at(0, 0.58, 2.36, { ink: 0.004 }));
  for (let i = 0; i < 5; i++) obj('gbar', g_box(1.08, 0.025, 0.03), CH, at(0, 0.5 + i * 0.04, 2.38, { ink: 0 }));
  obj('orn', g_cone(0.04, 0.16, 8), CH, at(0, 0.92, 2.15, { rot: [P2 * 0.9, 0, 0], ink: 0.002 }));
  obj('ant', g_cyl(0.006, 0.006, 0.8, 4), CH, at(0.8, 1.2, 1.2, { rot: [0.25, 0, 0], ink: 0 }));
  const wheels = []; for (const sx of [-1, 1]) for (const z of [1.45, -1.45]) wheels.push(tire(car, [sx * 0.86, 0.34, z]));
  return [car, wheels];
}

// 3D stage, part 3: 3D FX pool (coins, bills, smoke puffs, sweat drops, shock rings, sparks, a fly). Hidden until a shot uses them.
const FXG = grp('FXG');
const COINM = [mat_toon('#d9a32e', 0.3, 0.6), mat_tex('coin', { rough: 0.3 })];
const COINS = [];
for (let i = 0; i < 64; i++) {
  // cylinder groups: 0 side, 1 top cap, 2 bottom cap -> the $ texture goes on the caps only
  const o = obj('coin', g_cyl(0.065, 0.065, 0.014, 22), [COINM[0], COINM[1], COINM[1]], { parent: FXG, ink: 0.004, share: 'coin' });
  COINS.push({ o, r: [R(), R(), R(), R(), R()] });
}
const BILLS = Array.from({ length: 12 }, () => ({ o: obj('bill', g_plane(0.2, 0.094), mat_tex('bill'), { parent: FXG, ink: 0, share: 'bill' }), r: [R(), R(), R(), R()] }));
const PUFFS = [];
for (let i = 0; i < 26; i++) {
  const m = mat_fade('#f1eadf'), o = obj('puff', g_sphere(1.0, 14, 10), m, { parent: FXG, ink: 0, smooth: true, shadow: false }); PUFFS.push({ o, m, r: [R(), R(), R()] });
}
const SMOKE = PUFFS.slice(0, 6), SLAMP = PUFFS.slice(6, 14), CRASHP = PUFFS.slice(14, 26);
const SW = mat_toon('#8fd4ff', 0.15, 0.7);
const SWEAT = [];
for (let i = 0; i < 2; i++) {
  const g = grp('drop', { parent: FXG }); obj('dr', g_sphere(0.03, 12, 10), SW, { parent: g, ink: 0.004, smooth: true }); obj('dc', g_cone(0.029, 0.06, 12), SW, { loc: [0, 0.04, 0], parent: g, ink: 0.004 }); SWEAT.push(g);
}
const RINGS = [];
for (let i = 0; i < 4; i++) {
  const m = mat_fade('#7af0ff', true); RINGS.push({ o: obj('ring', g_torus(1.0, 0.06, 40, 8, Math.PI * 0.9), m, { parent: FXG, ink: 0, shadow: false }), m });
}
const TAG = grp('TAG', { parent: FXG });
obj('tagp', g_plane(0.3, 0.13), mat_tex('tag', { alpha: true, unlit: true }), { loc: [-0.15, 0, 0], parent: TAG, ink: 0 });
obj('tags', g_cyl(0.003, 0.003, 0.12, 4), DARKW, { loc: [0.02, 0.05, 0], rot: [0, 0, 1.0], parent: TAG, ink: 0 });
const BANG = grp('BANG', { parent: FXG }), BM = mat_toon('#ffd84a', 0.4);
obj('bang1', g_cyl(0.07, 0.035, 0.32, 14), BM, { loc: [0, 0.2, 0], parent: BANG, ink: 0.01 }); obj('bang2', g_sphere(0.05, 12, 10), BM, { loc: [0, -0.04, 0], parent: BANG, ink: 0.01, smooth: true });
const AMB = Array.from({ length: 14 }, () => ({ o: obj('spark', g_octa(1.0), mat_emit('#fff6c8', 5), { parent: FXG, ink: 0, share: 'spark', shadow: false }), p: [(R() - 0.5) * 5, 1.6 + R() * 3, -4 + R() * 5], k: R() * 6 }));
const FLY = grp('FLY', { parent: FXG }); obj('flyb', g_sphere(0.018, 10, 8), mat_toon('#1a1418'), { parent: FLY, ink: 0.003 });
const WM = mat_fade('#e8f4ff'); set_alpha(WM, 0.8); WM.side = THREE.DoubleSide;
const WINGS = [-1, 1].map((s) => obj('wing', g_plane(0.03, 0.018), WM, { loc: [s * 0.016, 0.01, 0], parent: FLY, ink: 0, shadow: false }));

// ---------------- key light + front fill ----------------
const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.95, 0.88), 2.2);
const SUN_DIR = new THREE.Vector3(-0.353, 0.788, 0.504).normalize();   // towards the sun
const SUN_ANGLE = rad(12);   // soft shadow size
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 }); sun.shadow.camera.updateProjectionMatrix();
S.add(sun, sun.target);
const fill = new THREE.RectAreaLight(new THREE.Color(0.58, 0.72, 1.0), 110 / (Math.PI * 36), 8, 8); fill.position.set(0, 5, 10); S.add(fill);

// 3D stage, part 4 (v2 CINEMATIC): Grand, airy 16x14x5.8m inked 3D worlds with:
// - Real CC0 Poly Haven & ambientCG models + PBR textures + HDRIs (assets/CREDITS.md)
// - Tall sunlit/twilight mullioned windows & deep architectural vistas (no claustrophobic boxes!)
// - Custom GLSL volumetric god-rays & overhead pendant light cones
// - Dramatic warm-key vs cool-shadow contrast while character faces stay 100% pure white unlit!

const SETS = {};
const SET_X = {};
const SET_LOOK = {};

function make_sign(parent, texName, w, h, loc, rot = [0, 0, 0], frameCol = '#3b2618') {
  const g = grp('sign_' + texName, { loc, rot, parent });
  obj('frame', g_box(w + 0.18, h + 0.18, 0.08), mat_toon(frameCol, 0.5), { loc: [0, 0, -0.02], parent: g, ink: 0.008 });
  const m = TEX[texName] ? mat_tex(texName, { unlit: true }) : mat_toon('#fff4d6');
  obj('face', g_plane(w, h), m, { loc: [0, 0, 0.025], parent: g, ink: 0 });
  return g;
}

// Custom GLSL soft volumetric light-beam cone (smooth radial + vertical falloff, additive glow)
const VOL_VERT = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const VOL_FRAG = `uniform vec3 col; uniform float alpha; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main(){
    float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.65);
    float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
    gl_FragColor = vec4(col, alpha * edge * fade);
  }`;
function vol_beam(parent, loc, rot, topR, botR, h, col = '#ffdf9e', alpha = 0.18) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(col) }, alpha: { value: alpha } },
    vertexShader: VOL_VERT, fragmentShader: VOL_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, h, 28, 1, true), mat);
  m.position.set(...loc); m.rotation.set(...rot); m.renderOrder = 2; parent.add(m);
  return m;
}

// Tall glowing window with wooden/steel mullions + real diagonal volumetric god-ray shaft
function tall_window(parent, loc, rotY, w, h, skyCol, rayCol, rayDir = 0.45) {
  const g = grp('window', { loc, rot: [0, rotY, 0], parent });
  obj('glow', g_plane(w, h), mat_emit(skyCol, 1.8), { loc: [0, 0, -0.02], parent: g, ink: 0, shadow: false });
  const fr = mat_toon('#2d221c', 0.6);
  for (const s of [-1, 1]) obj('side', g_box(0.14, h + 0.16, 0.14), fr, { loc: [s * w / 2, 0, 0.04], parent: g, ink: 0.006 });
  for (const s of [-1, 1]) obj('bar', g_box(w + 0.28, 0.16, 0.16), fr, { loc: [0, s * h / 2, 0.04], parent: g, ink: 0.006 });
  // Mullions
  obj('mv', g_box(0.06, h, 0.08), fr, { loc: [0, 0, 0.04], parent: g, ink: 0 });
  for (const hy of [-h * 0.18, h * 0.18]) obj('mh', g_box(w, 0.06, 0.08), fr, { loc: [0, hy, 0.04], parent: g, ink: 0 });
  if (rayCol) vol_beam(g, [rayDir * 2.2, -0.9, 2.5], [0.22, 0, -rayDir], 0.65, 2.3, 6.2, rayCol, 0.16);
  return g;
}

function hang_ind_lamp(parent, x, z, ceilH, dropLen, energy, col = [1.0, 0.86, 0.62], beamCol = '#ffe099', beamAlpha = 0.16) {
  const yLight = ceilH - dropLen;
  obj('beam', g_box(0.28, 0.22, 14.0), mat_toon('#2d221c', 0.8), { loc: [x, ceilH - 0.11, 0], parent, ink: 0.008 });
  obj('cord', g_cyl(0.018, 0.018, dropLen - 0.18, 6), mat_toon('#181415'), { loc: [x, ceilH - (dropLen - 0.18) / 2, z], parent, ink: 0 });
  place_model('ind_lamp', { loc: [x, yLight, z], height: 0.52, parent, ink: 0.008 });
  lamp(parent, x, yLight - 0.08, z, energy, col, 0.35);
  if (beamCol) vol_beam(parent, [x, yLight * 0.5 - 0.05, z], [0, 0, 0], 0.26, 2.05, yLight - 0.05, beamCol, beamAlpha);
}

function pillar(parent, x, z, h, col = '#3b2e26') {
  obj('col', g_box(0.42, h, 0.42), mat_toon(col, 0.72), { loc: [x, h / 2, z], parent, ink: 0.008 });
  obj('cap', g_box(0.6, 0.2, 0.6), mat_toon('#c8a256', 0.5), { loc: [x, h - 0.1, z], parent, ink: 0.006 });
  obj('base', g_box(0.6, 0.22, 0.6), mat_toon('#2d231d', 0.7), { loc: [x, 0.11, z], parent, ink: 0.006 });
}

// ============================================================================
// SET 1: STEFAN'S GRAND 1992 STUDY (X = 0) — Moody twilight blue + golden sunbeams
// ============================================================================
SET_X.study = 0; const SD = grp('set_study', { loc: [0, 0, 0] }); SETS.study = SD;
SET_LOOK.study = ['#24344e', 0.42, 2.8, [1.0, 0.78, 0.52], 'hdri_study'];
room(SD, 16.0, 14.0, 5.8, mat_pbr('blue_plaster', { rep: [5, 3], tint: '#9fb8d4' }), mat_pbr('planks', { rep: [6, 6], tint: '#d4ba9e' }), '#1a2433', '#c89b4b');
obj('wainscot_b', g_box(16.0, 1.15, 0.08), mat_toon('#3e2a1f', 0.72), { loc: [0, 0.575, -6.95], parent: SD, ink: 0.006 });
obj('wainscot_rail', g_box(16.0, 0.09, 0.12), mat_toon('#d9b55a', 0.42), { loc: [0, 1.16, -6.92], parent: SD, ink: 0.005 });

// Architectural columns + giant golden sunset windows with volumetric god-rays!
for (const px of [-5.2, -2.5, 2.5, 5.2]) pillar(SD, px, -6.5, 5.8, '#3b2c23');
tall_window(SD, [-4.3, 3.05, -6.88], 0, 2.8, 3.4, '#ffcf7d', '#ffd27d', 0.35);
tall_window(SD, [4.3, 3.05, -6.88], 0, 2.8, 3.4, '#79b3e8', '#7cbdff', -0.35);
tall_window(SD, [-7.85, 3.1, -1.5], P2, 3.8, 3.4, '#ffba66', '#ffc875', 0.48);

// Furniture grounded cleanly at y = 0
place_model('table', { loc: [0, 0, -2.4], height: 0.78, parent: SD, ink: 0.008 });
place_model('chair', { loc: [-1.25, 0, -2.25], rot: [0, 0.45, 0], height: 0.9, parent: SD, ink: 0.008 });
place_model('armchair', { loc: [3.4, 0, -3.2], rot: [0, -0.55, 0], height: 1.02, parent: SD, ink: 0.008 });
place_model('cabinet', { loc: [-3.9, 0, -5.8], height: 1.65, parent: SD, ink: 0.008 });
place_model('rack', { loc: [3.8, 0, -5.8], height: 2.35, parent: SD, ink: 0.008 });
place_model('plant', { loc: [-5.6, 0, -2.6], height: 1.35, parent: SD, ink: 0.006 });
place_model('plant', { loc: [5.6, 0, -2.6], height: 1.35, parent: SD, ink: 0.006 });
place_model('crate', { loc: [4.6, 0, -1.4], rot: [0, -0.35, 0], height: 0.62, parent: SD, ink: 0.008 });
place_model('cardboard', { loc: [-2.85, 0, -4.1], rot: [0, 0.2, 0], height: 0.55, parent: SD, ink: 0.007 });
place_model('cardboard', { loc: [-2.78, 0.55, -4.15], rot: [0, -0.15, 0], height: 0.48, parent: SD, ink: 0.007 });
place_model('suitcase', { loc: [2.25, 0, -4.2], rot: [0, -0.4, 0], height: 0.46, parent: SD, ink: 0.007 });

// Tabletop props flush at y = 0.78
place_model('desk_lamp', { loc: [-0.66, 0.78, -2.52], rot: [0, 0.6, 0], height: 0.5, parent: SD, ink: 0.006 });
place_model('books', { loc: [0.6, 0.78, -2.48], rot: [0, -0.25, 0], height: 0.3, parent: SD, ink: 0.005 });
place_model('laptop', { loc: [0.02, 0.78, -2.35], rot: [0, 0.12, 0], height: 0.28, parent: SD, ink: 0.005 });
place_model('frame', { loc: [-2.5, 2.55, -6.82], height: 1.0, parent: SD, ink: 0.006 });
place_model('clock', { loc: [2.5, 3.85, -6.82], height: 0.68, parent: SD, ink: 0.006 });

make_sign(SD, 'sign_math', 3.9, 1.95, [0, 3.05, -6.8], [0, 0, 0], '#c89b4b');
hang_ind_lamp(SD, 0, -1.8, 5.8, 1.35, 320, [1.0, 0.84, 0.58], '#ffd88a', 0.18);
hang_ind_lamp(SD, -3.8, -3.2, 5.8, 1.45, 160, [0.65, 0.82, 1.0], '#85beff', 0.1);
hang_ind_lamp(SD, 3.8, -3.2, 5.8, 1.45, 160, [1.0, 0.86, 0.65], '#ffd485', 0.1);

// ============================================================================
// SET 2: AUSTRALIAN PRINTER WAREHOUSE (X = 60) — Tall industrial skylights + beams
// ============================================================================
SET_X.warehouse = 60; const WH = grp('set_warehouse', { loc: [60, 0, 0] }); SETS.warehouse = WH;
SET_LOOK.warehouse = ['#1c2736', 0.38, 2.6, [0.78, 0.9, 1.0], 'hdri_warehouse'];
room(WH, 18.0, 14.8, 6.2, mat_pbr('red_brick', { rep: [6, 3], tint: '#c29c8e' }), mat_pbr('concrete', { rep: [6, 6], tint: '#b5bec7' }), '#1b2029', '#d99a3a');

for (const px of [-6.0, -3.0, 3.0, 6.0]) pillar(WH, px, -6.9, 6.2, '#2d343f');
tall_window(WH, [-5.0, 3.55, -7.28], 0, 3.4, 3.1, '#8fd1ff', '#8ad0ff', 0.25);
tall_window(WH, [5.0, 3.55, -7.28], 0, 3.4, 3.1, '#ffcf86', '#ffd285', -0.25);
tall_window(WH, [8.85, 3.5, -1.8], -P2, 4.2, 3.2, '#92d4ff', '#8fd0ff', -0.45);

for (const rx of [-5.2, -2.6, 0.0, 2.6, 5.2]) {
  place_model('rack', { loc: [rx, 0, -5.8], height: 2.8, parent: WH, ink: 0.008 });
}
for (let i = 0; i < 7; i++) {
  const bx = -4.8 + i * 1.6;
  place_model('cardboard', { loc: [bx, 0, -4.2], rot: [0, (i % 2 ? 0.14 : -0.12), 0], height: 0.56, parent: WH, ink: 0.006 });
  place_model('cardboard', { loc: [bx + 0.04, 0.56, -4.2], rot: [0, (i % 2 ? -0.18 : 0.16), 0], height: 0.52, parent: WH, ink: 0.006 });
  if (i % 2 === 0) place_model('crate', { loc: [bx, 1.08, -4.2], rot: [0, 0.08, 0], height: 0.48, parent: WH, ink: 0.006 });
}
for (const dx of [-2.4, 0.0, 2.4]) {
  place_model('desk', { loc: [dx, 0, -2.65], height: 0.78, parent: WH, ink: 0.008 });
  place_model('laptop', { loc: [dx, 0.78, -2.65], rot: [0, dx < 0 ? 0.2 : dx > 0 ? -0.2 : 0, 0], height: 0.3, parent: WH, ink: 0.005 });
  place_model('chair', { loc: [dx + 0.12, 0, -3.2], rot: [0, 0.1, 0], height: 0.88, parent: WH, ink: 0.006 });
}
place_model('plant', { loc: [6.4, 0, -2.0], height: 1.4, parent: WH, ink: 0.006 });
place_model('plant', { loc: [-6.4, 0, -2.0], height: 1.4, parent: WH, ink: 0.006 });
const WH_CLOCK = place_model('clock', { loc: [0.0, 4.45, -7.25], height: 0.78, parent: WH, ink: 0.006 });
make_sign(WH, 'sign_fund', 4.6, 1.7, [0, 3.05, -7.25], [0, 0, 0], '#d99a3a');

hang_ind_lamp(WH, -3.4, -2.2, 6.2, 1.5, 300, [1.0, 0.88, 0.68], '#ffda94', 0.18);
hang_ind_lamp(WH, 0.0, -1.9, 6.2, 1.4, 280, [0.76, 0.92, 1.0], '#8dd2ff', 0.16);
hang_ind_lamp(WH, 3.4, -2.2, 6.2, 1.5, 300, [1.0, 0.88, 0.68], '#ffda94', 0.18);

// ============================================================================
// SET 3: 1992 VIRGINIA GROCERY "LUCKY STOP" (X = 120) — Open sunlit storefront
// ============================================================================
SET_X.store = 120; const ST = grp('set_store', { loc: [120, 0, 0] }); SETS.store = ST;
SET_LOOK.store = ['#3b5d85', 0.56, 3.1, [1.0, 0.9, 0.72], 'hdri_store'];
room(ST, 16.8, 14.0, 5.8, mat_toon('#ede1c2', 0.78), mat_pbr('store_tile', { rep: [9, 9] }), '#2c3540', '#d9433a');
obj('stripe_r', g_box(16.8, 0.28, 0.06), mat_toon('#d9433a', 0.55), { loc: [0, 1.45, -6.94], parent: ST, ink: 0.004 });
obj('stripe_t', g_box(16.8, 0.18, 0.06), mat_toon('#2e7d6f', 0.55), { loc: [0, 1.18, -6.94], parent: ST, ink: 0.004 });

for (const px of [-5.5, -2.8, 2.8, 5.5]) pillar(ST, px, -6.5, 5.8, '#2e7d6f');
tall_window(ST, [-4.8, 2.95, -6.88], 0, 3.2, 3.6, '#b8e4ff', '#ffe9aa', 0.35);
tall_window(ST, [4.8, 2.95, -6.88], 0, 3.2, 3.6, '#b8e4ff', '#ffe9aa', -0.35);

// Checkout counter + CashRegister_01 (clerk stands BEHIND counter at z = -2.25!)
place_model('desk', { loc: [0.0, 0, -1.6], height: 0.84, parent: ST, ink: 0.008 });
place_model('register', { loc: [0.05, 0.84, -1.55], rot: [0, 0.1, 0], height: 0.46, parent: ST, ink: 0.006 });
place_model('table', { loc: [-3.4, 0, -2.2], height: 0.78, parent: ST, ink: 0.008 });
place_model('cardboard', { loc: [-3.35, 0.78, -2.18], rot: [0, 0.2, 0], height: 0.42, parent: ST, ink: 0.006 });
place_model('crate', { loc: [-2.15, 0, -0.9], rot: [0, 0.28, 0], height: 0.48, parent: ST, ink: 0.007 });
place_model('crate', { loc: [-2.12, 0.48, -0.88], rot: [0, -0.18, 0], height: 0.44, parent: ST, ink: 0.007 });

for (const sx of [-4.6, -2.1, 2.1, 4.6]) {
  place_model('rack', { loc: [sx, 0, -5.6], height: 2.55, parent: ST, ink: 0.008 });
}
place_model('plant', { loc: [5.9, 0, -2.1], height: 1.4, parent: ST, ink: 0.006 });
place_model('cabinet', { loc: [3.6, 0, -2.4], height: 1.35, parent: ST, ink: 0.008 });
place_model('suitcase', { loc: [-1.45, 0, -0.85], rot: [0, 0.45, 0], height: 0.42, parent: ST, ink: 0.006 });

make_sign(ST, 'sign_store', 4.6, 1.65, [-0.5, 3.65, -6.82], [0, 0, 0], '#c92a2a');
make_sign(ST, 'sign_limit', 2.4, 1.0, [3.2, 3.3, -6.78], [0, -0.08, -0.04], '#1c181a');
hang_ind_lamp(ST, 0, -1.5, 5.8, 1.35, 330, [1.0, 0.9, 0.72], '#ffe59c', 0.17);
hang_ind_lamp(ST, -3.8, -2.2, 5.8, 1.45, 200, [1.0, 0.94, 0.8], '#fff0bd', 0.12);
hang_ind_lamp(ST, 3.8, -2.2, 5.8, 1.45, 200, [1.0, 0.94, 0.8], '#fff0bd', 0.12);

// ============================================================================
// SET 4: FBI / LOTTERY AUDIT HQ & FINALE (X = 180) — Noir gold dramatic hall
// ============================================================================
SET_X.hq = 180; const HQ = grp('set_hq', { loc: [180, 0, 0] }); SETS.hq = HQ;
SET_LOOK.hq = ['#172030', 0.36, 2.7, [0.95, 0.86, 0.7], 'hdri_hq'];
room(HQ, 16.4, 14.0, 5.8, mat_pbr('red_brick', { rep: [5, 3], tint: '#8e9eb0' }), mat_pbr('planks', { rep: [6, 6], tint: '#9e8268' }), '#141a24', '#e0b04a');
obj('hq_panel', g_box(16.4, 1.35, 0.08), mat_toon('#222e42', 0.65), { loc: [0, 0.675, -6.94], parent: HQ, ink: 0.006 });

for (const px of [-5.2, -2.6, 2.6, 5.2]) pillar(HQ, px, -6.5, 5.8, '#263144');
tall_window(HQ, [-4.5, 3.15, -6.88], 0, 2.8, 3.5, '#6498db', '#79b4ff', 0.32);
tall_window(HQ, [4.5, 3.15, -6.88], 0, 2.8, 3.5, '#f2c16b', '#ffd580', -0.32);

place_model('desk', { loc: [0, 0, -2.25], height: 0.8, parent: HQ, ink: 0.008 });
place_model('desk_lamp', { loc: [0.62, 0.8, -2.32], rot: [0, -0.7, 0], height: 0.5, parent: HQ, ink: 0.006 });
place_model('books', { loc: [-0.6, 0.8, -2.26], rot: [0, 0.18, 0], height: 0.32, parent: HQ, ink: 0.005 });
place_model('suitcase', { loc: [0.02, 0.8, -2.14], rot: [0, 0.08, 0], height: 0.34, parent: HQ, ink: 0.006 });
place_model('armchair', { loc: [-3.2, 0, -2.9], rot: [0, 0.45, 0], height: 1.04, parent: HQ, ink: 0.008 });
place_model('armchair', { loc: [3.2, 0, -2.9], rot: [0, -0.45, 0], height: 1.04, parent: HQ, ink: 0.008 });
place_model('cabinet', { loc: [-4.2, 0, -5.8], height: 1.75, parent: HQ, ink: 0.008 });
place_model('cabinet', { loc: [4.2, 0, -5.8], height: 1.75, parent: HQ, ink: 0.008 });
place_model('cardboard', { loc: [-2.35, 0, -4.4], rot: [0, 0.18, 0], height: 0.52, parent: HQ, ink: 0.007 });
place_model('cardboard', { loc: [2.35, 0, -4.4], rot: [0, -0.22, 0], height: 0.52, parent: HQ, ink: 0.007 });
place_model('plant', { loc: [5.6, 0, -2.1], height: 1.4, parent: HQ, ink: 0.006 });
place_model('plant', { loc: [-5.6, 0, -2.1], height: 1.4, parent: HQ, ink: 0.006 });
place_model('frame', { loc: [-3.4, 2.55, -6.82], height: 1.05, parent: HQ, ink: 0.006 });
place_model('clock', { loc: [3.4, 2.65, -6.82], height: 0.68, parent: HQ, ink: 0.006 });

make_sign(HQ, 'sign_law', 3.9, 1.95, [0, 3.35, -6.8], [0, 0, 0], '#c9a24b');
const HQ_CHECK = make_sign(HQ, 'sign_check', 3.1, 1.28, [0, 2.35, -3.55], [0, 0, 0.02], '#1b5e20');
hang_ind_lamp(HQ, 0, -1.9, 5.8, 1.35, 360, [1.0, 0.88, 0.64], '#ffdf8c', 0.22);
hang_ind_lamp(HQ, -3.6, -2.5, 5.8, 1.5, 180, [0.62, 0.8, 1.0], '#7ab8ff', 0.12);
hang_ind_lamp(HQ, 3.6, -2.5, 5.8, 1.5, 180, [1.0, 0.85, 0.62], '#ffd27a', 0.12);

// ============================================================================
// PER-FRAME LIVE ANIMATION (Always active every single frame!)
// ============================================================================
function animate_sets(f, setname) {
  FXG.children.forEach((c) => show(c, false));

  // Floating golden dust motes sparkling inside the volumetric shafts
  AMB.forEach((sp, i) => {
    show(sp.o, true);
    const t = f * 0.03 + sp.k;
    sp.o.position.set(sp.p[0] * 1.6 + Math.sin(t * 0.7) * 0.6, sp.p[1] * 1.25 + Math.cos(t * 0.9) * 0.35, sp.p[2] - 0.8 + Math.sin(t * 0.5) * 0.5);
    sp.o.rotation.set(t, t * 1.3, 0);
    sp.o.scale.setScalar(0.03 + 0.018 * Math.sin(t * 2.1));
  });

  if (setname === 'store') {
    const showBurst = f < 130 || f >= 1340;
    if (showBurst) {
      COINS.forEach((c, i) => {
        if (i >= 44) return;
        show(c.o, true);
        const t = ((f * 0.045 + c.r[0] * 10) % 2.4);
        const ang = c.r[1] * Math.PI * 2;
        const rad_ = 0.4 + t * (0.85 + c.r[2] * 1.1);
        const y = Math.max(0.08, 1.65 + t * 1.6 - 0.95 * t * t);
        c.o.position.set(Math.cos(ang) * rad_, y, -0.9 + Math.sin(ang) * rad_ * 0.7);
        c.o.rotation.set(f * 0.14 + c.r[3] * 6, f * 0.19, 0);
      });
      BILLS.forEach((b, i) => {
        show(b.o, true);
        const t = ((f * 0.035 + b.r[0] * 4) % 2.6);
        b.o.position.set(-2.0 + (i % 6) * 0.8 + Math.sin(f * 0.08 + i) * 0.35, 3.6 - t * 1.15, -0.8 + Math.cos(f * 0.06 + i) * 0.6);
        b.o.rotation.set(Math.sin(f * 0.09 + i) * 0.7, f * 0.06 + i, Math.cos(f * 0.07 + i) * 0.5);
      });
    }
    SMOKE.forEach((p, i) => {
      show(p.o, true);
      const t = ((f * 0.03 + i * 0.17) % 1.0);
      p.o.position.set(0.08 + Math.sin(f * 0.1 + i) * 0.16, 1.36 + t * 1.45, -1.55);
      p.o.scale.setScalar(0.1 + t * 0.3);
      set_alpha(p.m, (1 - t) * 0.55);
    });
    if (f >= 1650 && f <= 1850) {
      const u = ((f - 1650) % 70) / 70;
      const r0 = RINGS[0];
      show(r0.o, true);
      r0.o.position.set(0, 1.65, -1.3);
      r0.o.scale.setScalar(0.4 + u * 2.8);
      set_alpha(r0.m, (1 - u) * 0.85);
    }
  }

  if (setname === 'hq') {
    HQ_CHECK.visible = f >= 2350 || f < 160;
    HQ_CHECK.position.y = 2.35 + Math.sin(f * 0.08) * 0.06;
    if (f >= 2380) {
      COINS.forEach((c, i) => {
        show(c.o, true);
        const t = ((f * 0.04 + c.r[0] * 10) % 2.5);
        c.o.position.set(-2.6 + (i % 12) * 0.48 + Math.sin(f * 0.06 + i) * 0.22, Math.max(0.08, 3.9 - t * 1.55), -1.1 + (c.r[2] - 0.5) * 1.8);
        c.o.rotation.set(f * 0.16 + i, f * 0.12, 0);
      });
      BILLS.forEach((b, i) => {
        show(b.o, true);
        const t = ((f * 0.032 + b.r[0] * 5) % 2.6);
        b.o.position.set(-2.2 + (i % 6) * 0.88 + Math.sin(f * 0.09 + i) * 0.3, Math.max(0.2, 4.0 - t * 1.35), -0.9 + Math.cos(f * 0.05 + i) * 0.55);
        b.o.rotation.set(Math.sin(f * 0.09 + i) * 0.8, f * 0.07 + i, 0.25);
      });
    }
  }

  if (setname === 'warehouse') {
    WH_CLOCK.rotation.z = Math.sin(f * 0.08) * 0.03;
  }
}

// 3D stage, part 5: 2D character cards (unlit + alpha, turned to the camera), camera.
// ---------------- character cards ----------------
const CM = 2.25;
const CARDS = [];
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM).translate(0, CM / 2 - CM * 0.025, 0);
function get_card(i) {
  while (CARDS.length <= i) {
    // 2^-0.45 cancels the exposure, so faces stay pure white
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(2 ** -0.45), transparent: true, alphaTest: 0.02, side: THREE.DoubleSide });
    const o = new THREE.Mesh(cardGeo, m); o.name = `card${CARDS.length}`; o.userData.card = true; o.castShadow = true; o.renderOrder = 2; ROOT.add(o); CARDS.push(o);
  }
  return CARDS[i];
}

// ---------------- camera ----------------
const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 400);

// 3D stage, part 6: the per-frame driver. Takes one entry of data/frames.json (exported from your story.js),
// shows the right set, moves the camera, places the character cards, renders, and mixes dissolves.
function show(o, v) { o.traverse((c) => { c.visible = v; }); }
FXG.children.forEach((c) => show(c, false));          // FX start hidden; reveal them in animate_sets
const NOCEIL = []; S.traverse((o) => { if (o.name.startsWith('NOCEIL')) NOCEIL.push(o); });   // ceilings stay open so the camera can look in
const CS = 1.3;
const CARD_TEX = new Map(), loader = new THREE.TextureLoader();
async function cardTex(id) {
  if (!CARD_TEX.has(id)) { const t = await loader.loadAsync(`/data/cards/c${id}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; CARD_TEX.set(id, t); }
  return CARD_TEX.get(id);
}
// world light: a flat sky colour that also lights and reflects on the scene
const pmrem = new THREE.PMREMGenerator(renderer), ENV = {};
function setWorld(col, strength, hdri) {
  S.background = hexc(col, strength);
  if (hdri) {   // real photographed light and reflections; the visible sky stays the flat colour
    ENV[hdri] ||= pmrem.fromEquirectangular(need(HDRI, hdri, 'hdri')).texture; S.environment = ENV[hdri]; return;
  }
  const k = col + strength;
  if (!ENV[k]) { const s = new THREE.Scene(); s.background = hexc(col, strength); ENV[k] = { bg: s.background, env: pmrem.fromScene(s).texture }; }
  S.background = ENV[k].bg; S.environment = ENV[k].env;
}
let FOCUS = { focus: 6, cinf: 0 };
const sunHome = new THREE.Vector3();
async function apply(f, st) {
  const setname = st.set || st.sid;
  for (const [k, g] of Object.entries(SETS)) show(g, k === setname);
  for (const o of NOCEIL) o.visible = false;
  const [c, s, e, col, hdri] = SET_LOOK[setname]; setWorld(c, s, hdri); sun.intensity = e; sun.color.setRGB(...col);
  S.fog = new THREE.FogExp2(hexc(c), setname === 'warehouse' ? 0.032 : setname === 'hq' ? 0.03 : 0.02);
  const sx = SET_X[setname]; fill.position.set(sx, 4, 9); fill.lookAt(sx, 4 - 0.342, 9 - 0.94); FXG.position.set(sx, 0, 0);
  sunHome.set(sx, 0, -3); sun.target.position.copy(sunHome);
  animate_sets(f, setname);
  const C = st.cam; cam.position.set(...C.pos); cam.up.set(0, 1, 0); cam.lookAt(...C.look); cam.rotateZ(rad(C.roll || 0));
  cam.fov = C.fov; cam.updateProjectionMatrix();
  FOCUS = st.dof || { focus: 6, cinf: 0 };
  for (let i = 0; i < st.actors.length; i++) {
    const a = st.actors[i], o = get_card(i); show(o, true); o.position.set(a.x, a.y, a.z); o.scale.setScalar(a.s * CS);
    o.rotation.set(0, Math.atan2(C.pos[0] - a.x, C.pos[2] - a.z), 0);
    const t = await cardTex(a.id); if (o.material.map !== t) { o.material.map = t; o.material.needsUpdate = true; }
  }
  for (let j = st.actors.length; j < CARDS.length; j++) show(CARDS[j], false);
  return st.actors.map((a) => a.id);
}

// ---------------- render passes ----------------
const rt = (o = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, ...o });
const rtSample = rt(), rtAccum = rt(), rtAO = rt(), rtData = rt({ type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const quadVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const quad = (uniforms, fragmentShader, extra = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: quadVert, fragmentShader, depthTest: false, depthWrite: false, ...extra }));
const addQ = quad({ src: { value: rtSample.texture }, w: { value: 1 } }, `uniform sampler2D src; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(src, vUv).rgb * w, w); }`,
  { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });

const gtao = new GTAOPass(S, cam, W, H);
gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1, thickness: 1, scale: 1, samples: QUALITY === 'high' ? 32 : 16, screenSpaceRadius: false });
gtao.blendIntensity = 0.85;
gtao.overrideVisibility = function () {   // cards, ink shells and see-through FX do not cast ambient occlusion
  S.traverse((o) => { this._visibilityCache.set(o, o.visible); if (o.isMesh && (o.userData.card || o.userData.ink || o.material.transparent)) o.visible = false; });
};

// depth + "this is a character card" mask, for depth of field and to keep AO off the characters
const dataVert = `varying float vD; varying vec2 vUv; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`;
const dataFrag = `uniform float card; uniform sampler2D map; uniform float cut; varying float vD; varying vec2 vUv;
  void main(){ if (cut > 0. && texture2D(map, vUv).a < cut) discard; gl_FragColor = vec4(card, 0., 0., vD); }`;
const dataMat = (card, map = null, cut = 0, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: { card: { value: card }, map: { value: map }, cut: { value: cut } }, vertexShader: dataVert, fragmentShader: dataFrag, side });
const solidData = dataMat(0), solidData2 = dataMat(0, null, 0, THREE.DoubleSide), DM = new Map();
function dataFor(o) {
  const m = o.material;
  if (o.userData.ink) return (o.userData.dm ||= new THREE.ShaderMaterial({ uniforms: o.userData.ink, side: THREE.BackSide, vertexShader: inkVert, fragmentShader: `varying float vD; void main(){ gl_FragColor = vec4(0.,0.,0.,vD); }` }));
  const map = o.userData.card ? m.map : m.userData?.cutout;
  if (map) { const k = map.uuid + !!o.userData.card; if (!DM.has(k)) DM.set(k, dataMat(o.userData.card ? 1 : 0, map, 0.5, THREE.DoubleSide)); return DM.get(k); }
  return Array.isArray(m) || m.side === THREE.FrontSide ? solidData : solidData2;
}
function renderData() {
  const back = [], bg = S.background; S.background = null;
  S.traverse((o) => { if (!o.isMesh) return; back.push([o, o.material, o.visible]); if (!o.userData.card && o.material.transparent) o.visible = false; else o.material = dataFor(o); });
  renderer.setRenderTarget(rtData); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(S, cam);
  for (const [o, m, v] of back) { o.material = m; o.visible = v; }
  S.background = bg;
}
const keepCards = quad({ ao: { value: rtAO.texture }, src: { value: rtAccum.texture }, data: { value: rtData.texture } },
  `uniform sampler2D ao, src, data; varying vec2 vUv; void main(){ gl_FragColor = vec4(mix(texture2D(ao, vUv).rgb, texture2D(src, vUv).rgb, clamp(texture2D(data, vUv).r, 0., 1.)), 1.); }`);
const rtMixed = rt();
// depth of field (same lens maths as a real camera: 24 mm sensor height, f-stop, focus distance) + exposure + sRGB
const final = quad({ src: { value: rtMixed.texture }, data: { value: rtData.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 6 }, coc: { value: 0 }, exposure: { value: EXPOSURE } },
  `uniform sampler2D src, data; uniform vec2 res; uniform float focus, coc, exposure; varying vec2 vUv;
  float radius(vec2 uv){ float d = texture2D(data, uv).a; if (d <= 0.) d = 1e4; return min(coc * abs(d - focus) / d, res.y * .03); }
  vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
  void main(){
    vec3 c = texture2D(src, vUv).rgb; float r0 = radius(vUv);
    if (r0 > .6) { vec3 acc = vec3(0.); float wsum = 0.;
      for (int i=0;i<96;i++){ float fi = float(i); float r = sqrt((fi+.5)/96.) * r0; float a = fi*2.39996;
        vec2 o = vec2(cos(a), sin(a))*r/res; float w = smoothstep(r-1.5, r+.5, radius(vUv+o) + .5);
        acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
      c = acc / max(wsum, 1e-3); }
    gl_FragColor = vec4(srgb(clamp(c*exposure, 0., 1.)), 1.); }`);

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function jitterLights(i) {
  // every sample moves the lights inside their real size: the average gives soft shadows
  const u = SAMPLES > 1 ? halton(i + 1, 5) : 0, v = halton(i + 1, 7) * 2 * Math.PI, a = Math.sqrt(u) * SUN_ANGLE / 2;
  const t = new THREE.Vector3(1, 0, 0).cross(SUN_DIR).normalize(), b = SUN_DIR.clone().cross(t);
  const d = SUN_DIR.clone().addScaledVector(t, Math.cos(v) * a).addScaledVector(b, Math.sin(v) * a).normalize();
  sun.position.copy(sunHome).addScaledVector(d, 50);
  S.traverseVisible((o) => { const L = o.userData.lamp; if (L) { const k = SAMPLES > 1 ? L.r * 0.5 : 0; o.position.set(L.home.x + (halton(i + 1, 11) - 0.5) * k, L.home.y + (halton(i + 1, 13) - 0.5) * k, L.home.z + (halton(i + 1, 17) - 0.5) * k); } });
}
function renderImage() {
  renderer.setRenderTarget(rtAccum); renderer.setClearColor(0x000000, 0); renderer.clear();
  for (let i = 0; i < SAMPLES; i++) {
    jitterLights(i);
    if (SAMPLES > 1) cam.setViewOffset(W, H, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, W, H);   // anti-aliasing
    renderer.setRenderTarget(rtSample); renderer.clear(); renderer.render(S, cam);
    renderer.setRenderTarget(rtAccum); renderer.autoClear = false; addQ.material.uniforms.w.value = 1 / SAMPLES; addQ.render(renderer); renderer.autoClear = true;
  }
  cam.clearViewOffset(); renderData();
  let src = rtAccum;
  if (QUALITY !== 'preview') { gtao.render(renderer, rtAO, rtAccum); renderer.setRenderTarget(rtMixed); keepCards.render(renderer); src = rtMixed; }
  const u = final.material.uniforms, D = FOCUS;
  u.src.value = src.texture; u.focus.value = D.focus;
  const fmm = 24 / (2 * Math.tan(rad(cam.fov) / 2)), N = (D.cinf || 0) > 5 ? 2.2 : 4.5;
  u.coc.value = QUALITY === 'preview' ? 0 : 0.5 * (fmm * fmm / N) / Math.max(D.focus * 1000 - fmm, 1) / 24 * H;   // blur radius at infinity, px
  renderer.setRenderTarget(null); final.render(renderer);
}

const out = document.createElement('canvas'); out.width = W; out.height = H; const g2 = out.getContext('2d');
window.renderFrame = async (fr) => {
  const used = await apply(fr.f, fr); renderImage(); g2.globalAlpha = 1; g2.drawImage(renderer.domElement, 0, 0);
  if (fr.blend) {   // moving dissolve between shots: render both states and mix
    used.push(...await apply(fr.f, fr.blend)); renderImage(); g2.globalAlpha = fr.blend.w; g2.drawImage(renderer.domElement, 0, 0); g2.globalAlpha = 1;
  }
  for (const [id, t] of CARD_TEX) if (!used.includes(id)) { t.dispose(); CARD_TEX.delete(id); for (const [k, m] of DM) if (k.startsWith(t.uuid)) { m.dispose(); DM.delete(k); } }
  return out.toDataURL('image/jpeg', 0.95);
};
window.demoFrames = () => {   // no browser export: a slow orbit over each example set, 3 stills each
  const frames = [];
  Object.entries(SET_X).forEach(([name, x0], k) => [0, 0.5, 1].forEach((u, j) => {
    const a = rad(-25 + 50 * u);
    frames.push({ f: k * 3 + j, sid: name, set: name, actors: [], dof: { focus: 7, cinf: 0 },
      cam: { pos: [x0 + 7 * Math.sin(a), 2.0, 7 * Math.cos(a) - 1], look: [x0, 1.4, -3], fov: 50, roll: 0 } });
  }));
  return frames;
};
window.ready = true;
