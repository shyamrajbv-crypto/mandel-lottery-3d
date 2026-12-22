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
