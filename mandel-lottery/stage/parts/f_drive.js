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
