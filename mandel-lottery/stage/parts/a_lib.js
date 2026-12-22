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
