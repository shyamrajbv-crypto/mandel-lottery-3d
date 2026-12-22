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
