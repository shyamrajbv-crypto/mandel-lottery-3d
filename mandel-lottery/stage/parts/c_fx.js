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
