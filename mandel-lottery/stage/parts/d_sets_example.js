// 3D stage, part 4: "The Guy Who Legally Hacked the Lottery 14 Times" (Stefan Mandel, Virginia 1992)
// Every physical object & surface uses real downloaded CC0 assets (Poly Haven & ambientCG) listed in assets/CREDITS.md.
// All models are placed flush on their support surface via place_model (Box3 base alignment = zero floating/sinking).
// All hanging lamps connect via real cords to visible ceiling beams. Characters stand at y = 0.

const SETS = {};
const SET_X = {};
const SET_LOOK = {};

function make_sign(parent, texName, w, h, loc, rot = [0, 0, 0], frameCol = '#3b2618') {
  const g = grp('sign_' + texName, { loc, rot, parent });
  obj('frame', g_box(w + 0.14, h + 0.14, 0.06), mat_toon(frameCol, 0.5), { loc: [0, 0, -0.02], parent: g, ink: 0.008 });
  const m = TEX[texName] ? mat_tex(texName, { unlit: true }) : mat_toon('#fff4d6');
  obj('face', g_plane(w, h), m, { loc: [0, 0, 0.015], parent: g, ink: 0 });
  return g;
}

function hang_ind_lamp(parent, x, z, ceilH, dropLen, energy, col = [1.0, 0.9, 0.72]) {
  const yLight = ceilH - dropLen;
  // Visible ceiling beam anchor -> cord -> industrial pendant lamp model
  obj('beam', g_box(0.22, 0.14, 9.0), mat_toon('#3e2a1e', 0.8), { loc: [x, ceilH - 0.07, 0], parent, ink: 0.008 });
  obj('cord', g_cyl(0.014, 0.014, dropLen - 0.15, 6), mat_toon('#1c1718'), { loc: [x, ceilH - (dropLen - 0.15) / 2, z], parent, ink: 0 });
  place_model('ind_lamp', { loc: [x, yLight, z], height: 0.42, parent, ink: 0.008 });
  lamp(parent, x, yLight - 0.06, z, energy, col, 0.28);
}

// ============================================================================
// SET 1: STEFAN'S 1992 STUDY (X = 0) — Warm tungsten + morning blue plaster
// ============================================================================
SET_X.study = 0; const SD = grp('set_study', { loc: [0, 0, 0] }); SETS.study = SD;
SET_LOOK.study = ['#d9e4f2', 0.85, 1.5, [1.0, 0.9, 0.74], 'hdri_study'];
room(SD, 9.2, 8.2, 3.6, mat_pbr('blue_plaster', { rep: [3, 2], tint: '#e4eef5' }), mat_pbr('planks', { rep: [4, 4] }), '#2b323d', '#c89b4b');
// Wainscot trim strips for richer architecture
obj('wainscot_b', g_box(9.2, 0.95, 0.05), mat_toon('#4d3527', 0.7), { loc: [0, 0.475, -4.07], parent: SD, ink: 0.006 });
obj('wainscot_rail', g_box(9.2, 0.07, 0.08), mat_toon('#d9b55a', 0.45), { loc: [0, 0.96, -4.05], parent: SD, ink: 0.005 });

// Hero furniture (all grounded at y = 0)
place_model('table', { loc: [0, 0, -1.65], height: 0.76, parent: SD, ink: 0.008 });
place_model('chair', { loc: [-1.1, 0, -1.55], rot: [0, 0.45, 0], height: 0.88, parent: SD, ink: 0.008 });
place_model('armchair', { loc: [2.35, 0, -2.15], rot: [0, -0.55, 0], height: 0.95, parent: SD, ink: 0.008 });
place_model('cabinet', { loc: [-2.85, 0, -3.5], height: 1.45, parent: SD, ink: 0.008 });
place_model('rack', { loc: [2.95, 0, -3.55], height: 2.05, parent: SD, ink: 0.008 });
place_model('plant', { loc: [-3.5, 0, -1.4], height: 1.15, parent: SD, ink: 0.006 });
place_model('crate', { loc: [3.35, 0, -1.3], rot: [0, -0.35, 0], height: 0.52, parent: SD, ink: 0.008 });

// Tabletop props (resting flush on table top at y = 0.76)
place_model('desk_lamp', { loc: [-0.62, 0.76, -1.78], rot: [0, 0.6, 0], height: 0.48, parent: SD, ink: 0.006 });
place_model('books', { loc: [0.55, 0.76, -1.75], rot: [0, -0.25, 0], height: 0.28, parent: SD, ink: 0.005 });
place_model('laptop', { loc: [0.02, 0.76, -1.58], rot: [0, 0.15, 0], height: 0.26, parent: SD, ink: 0.005 });
place_model('cardboard', { loc: [-1.85, 0, -2.6], rot: [0, 0.2, 0], height: 0.45, parent: SD, ink: 0.007 });
place_model('cardboard', { loc: [-1.8, 0.45, -2.62], rot: [0, -0.15, 0], height: 0.42, parent: SD, ink: 0.007 });
place_model('suitcase', { loc: [1.55, 0, -2.75], rot: [0, -0.4, 0], height: 0.42, parent: SD, ink: 0.007 });
place_model('frame', { loc: [-2.45, 2.05, -4.0], height: 0.85, parent: SD, ink: 0.006 });
place_model('clock', { loc: [2.35, 2.35, -4.0], height: 0.55, parent: SD, ink: 0.006 });

// In-world sign: 6 OF 44 = 7,059,052 COMBOS
make_sign(SD, 'sign_math', 2.8, 1.4, [0, 2.05, -4.0], [0, 0, 0], '#b88635');
hang_ind_lamp(SD, 0, -1.4, 3.6, 0.92, 210, [1.0, 0.88, 0.68]);

// ============================================================================
// SET 2: AUSTRALIAN PRINTER WAREHOUSE (X = 60) — Industrial brick & concrete
// ============================================================================
SET_X.warehouse = 60; const WH = grp('set_warehouse', { loc: [60, 0, 0] }); SETS.warehouse = WH;
SET_LOOK.warehouse = ['#c8d8e8', 0.8, 1.3, [0.95, 0.95, 1.0], 'hdri_warehouse'];
room(WH, 10.4, 8.6, 3.8, mat_pbr('red_brick', { rep: [4, 2] }), mat_pbr('concrete', { rep: [4, 4] }), '#2a2e35', '#d99a3a');

// Steel racks & massive stacked ticket boxes
for (const rx of [-3.4, -1.1, 1.2, 3.45]) {
  place_model('rack', { loc: [rx, 0, -3.45], height: 2.2, parent: WH, ink: 0.008 });
}
for (let i = 0; i < 6; i++) {
  const bx = -3.2 + i * 1.25;
  place_model('cardboard', { loc: [bx, 0, -2.55], rot: [0, (i % 2 ? 0.14 : -0.12), 0], height: 0.46, parent: WH, ink: 0.006 });
  place_model('cardboard', { loc: [bx + 0.04, 0.46, -2.55], rot: [0, (i % 2 ? -0.18 : 0.16), 0], height: 0.44, parent: WH, ink: 0.006 });
  if (i % 2 === 0) place_model('crate', { loc: [bx, 0.9, -2.55], rot: [0, 0.08, 0], height: 0.42, parent: WH, ink: 0.006 });
}
// Desks & vintage computer terminals (laptops standing in for compact terminals)
for (const dx of [-1.75, 0.0, 1.75]) {
  place_model('desk', { loc: [dx, 0, -1.55], height: 0.76, parent: WH, ink: 0.008 });
  place_model('laptop', { loc: [dx, 0.76, -1.55], rot: [0, dx < 0 ? 0.25 : dx > 0 ? -0.2 : 0, 0], height: 0.28, parent: WH, ink: 0.005 });
  place_model('chair', { loc: [dx + 0.12, 0, -2.05], rot: [0, 0.1, 0], height: 0.85, parent: WH, ink: 0.006 });
}
place_model('plant', { loc: [4.2, 0, -1.4], height: 1.2, parent: WH, ink: 0.006 });
const WH_CLOCK = place_model('clock', { loc: [0.0, 2.7, -4.18], height: 0.62, parent: WH, ink: 0.006 });
make_sign(WH, 'sign_fund', 3.4, 1.25, [0, 1.85, -4.18], [0, 0, 0], '#2c3e50');
hang_ind_lamp(WH, -2.2, -1.5, 3.8, 0.85, 220, [1.0, 0.92, 0.78]);
hang_ind_lamp(WH, 2.2, -1.5, 3.8, 0.85, 220, [0.9, 0.95, 1.0]);

// ============================================================================
// SET 3: 1992 VIRGINIA GROCERY "LUCKY STOP" (X = 120) — Bright checkered floor
// ============================================================================
SET_X.store = 120; const ST = grp('set_store', { loc: [120, 0, 0] }); SETS.store = ST;
SET_LOOK.store = ['#e6f0fa', 0.95, 1.9, [1.0, 0.96, 0.88], 'hdri_store'];
room(ST, 10.0, 8.2, 3.6, mat_toon('#f7eed6', 0.78), mat_pbr('store_tile', { rep: [6, 6] }), '#e8e0cf', '#d9433a');
// Bright colorful stripe accent band around upper wall (adds hue families!)
obj('stripe_r', g_box(10.0, 0.22, 0.05), mat_toon('#d9433a', 0.55), { loc: [0, 1.25, -4.06], parent: ST, ink: 0.004 });
obj('stripe_t', g_box(10.0, 0.14, 0.05), mat_toon('#2e7d6f', 0.55), { loc: [0, 1.06, -4.06], parent: ST, ink: 0.004 });

// Checkout counter + REAL CashRegister_01!
place_model('desk', { loc: [0.0, 0, -1.35], height: 0.82, parent: ST, ink: 0.008 });
place_model('register', { loc: [0.05, 0.82, -1.32], rot: [0, 0.12, 0], height: 0.44, parent: ST, ink: 0.006 });
// Extra counters/tables flanking
place_model('table', { loc: [-2.4, 0, -1.55], height: 0.76, parent: ST, ink: 0.008 });
place_model('cardboard', { loc: [-2.35, 0.76, -1.52], rot: [0, 0.2, 0], height: 0.38, parent: ST, ink: 0.006 });
place_model('crate', { loc: [-1.45, 0, -0.45], rot: [0, 0.28, 0], height: 0.44, parent: ST, ink: 0.007 });
place_model('crate', { loc: [-1.42, 0.44, -0.42], rot: [0, -0.18, 0], height: 0.4, parent: ST, ink: 0.007 });

// Back store shelves & crates packed for rich depth
for (const sx of [-3.3, -1.45, 1.45, 3.3]) {
  place_model('rack', { loc: [sx, 0, -3.45], height: 2.15, parent: ST, ink: 0.008 });
}
place_model('plant', { loc: [3.85, 0, -1.4], height: 1.25, parent: ST, ink: 0.006 });
place_model('cabinet', { loc: [2.55, 0, -1.65], height: 1.2, parent: ST, ink: 0.008 });
place_model('suitcase', { loc: [-0.92, 0, -0.65], rot: [0, 0.45, 0], height: 0.38, parent: ST, ink: 0.006 });

// Signs: LUCKY STOP + TICKET LIMIT: NONE!!
make_sign(ST, 'sign_store', 3.4, 1.22, [-0.55, 2.38, -4.0], [0, 0, 0], '#c92a2a');
make_sign(ST, 'sign_limit', 1.9, 0.8, [2.35, 2.28, -3.96], [0, -0.08, -0.04], '#1c181a');
hang_ind_lamp(ST, 0, -1.25, 3.6, 0.82, 230, [1.0, 0.94, 0.82]);

// ============================================================================
// SET 4: FBI / LOTTERY AUDIT HQ & FINALE (X = 180) — Deep moody wood + gold
// ============================================================================
SET_X.hq = 180; const HQ = grp('set_hq', { loc: [180, 0, 0] }); SETS.hq = HQ;
SET_LOOK.hq = ['#c9d6ea', 0.82, 1.65, [0.95, 0.92, 1.0], 'hdri_hq'];
room(HQ, 9.6, 8.2, 3.6, mat_pbr('red_brick', { rep: [3, 2], tint: '#cbd5e1' }), mat_pbr('planks', { rep: [4, 4], tint: '#c2a386' }), '#1f2633', '#e0b04a');
obj('hq_panel', g_box(9.6, 1.1, 0.05), mat_toon('#2d3a4e', 0.65), { loc: [0, 0.55, -4.06], parent: HQ, ink: 0.006 });

// Executive desk, banker's lamp, armchairs, cabinets, case boxes
place_model('desk', { loc: [0, 0, -1.6], height: 0.78, parent: HQ, ink: 0.008 });
place_model('desk_lamp', { loc: [0.58, 0.78, -1.68], rot: [0, -0.7, 0], height: 0.48, parent: HQ, ink: 0.006 });
place_model('books', { loc: [-0.55, 0.78, -1.62], rot: [0, 0.18, 0], height: 0.3, parent: HQ, ink: 0.005 });
place_model('suitcase', { loc: [0.02, 0.78, -1.48], rot: [0, 0.08, 0], height: 0.32, parent: HQ, ink: 0.006 });
place_model('armchair', { loc: [-2.15, 0, -2.0], rot: [0, 0.45, 0], height: 0.98, parent: HQ, ink: 0.008 });
place_model('armchair', { loc: [2.15, 0, -2.0], rot: [0, -0.45, 0], height: 0.98, parent: HQ, ink: 0.008 });
place_model('cabinet', { loc: [-3.1, 0, -3.5], height: 1.5, parent: HQ, ink: 0.008 });
place_model('cabinet', { loc: [3.1, 0, -3.5], height: 1.5, parent: HQ, ink: 0.008 });
place_model('cardboard', { loc: [-1.75, 0, -2.85], rot: [0, 0.18, 0], height: 0.46, parent: HQ, ink: 0.007 });
place_model('cardboard', { loc: [1.75, 0, -2.85], rot: [0, -0.22, 0], height: 0.46, parent: HQ, ink: 0.007 });
place_model('plant', { loc: [3.65, 0, -1.2], height: 1.25, parent: HQ, ink: 0.006 });
place_model('frame', { loc: [-2.65, 2.15, -3.98], height: 0.9, parent: HQ, ink: 0.006 });
place_model('clock', { loc: [2.65, 2.25, -3.98], height: 0.56, parent: HQ, ink: 0.006 });

// Giant in-world signs: CASE FILE (0 CRIMES) + $27,036,142 CHECK
make_sign(HQ, 'sign_law', 2.8, 1.4, [0, 2.15, -3.98], [0, 0, 0], '#c9a24b');
const HQ_CHECK = make_sign(HQ, 'sign_check', 2.25, 0.92, [0, 1.52, -2.15], [0, 0, 0.02], '#1b5e20');
hang_ind_lamp(HQ, 0, -1.45, 3.6, 0.85, 240, [1.0, 0.9, 0.72]);

// ============================================================================
// PER-FRAME LIVE ANIMATION (Something moves EVERY frame!)
// ============================================================================
function animate_sets(f, setname) {
  // Always hide FX first, then reveal what belongs to this frame/set
  FXG.children.forEach((c) => show(c, false));

  // Ambient floating golden sparkles / dust motes (always ON in every set = Layer F!)
  AMB.forEach((sp, i) => {
    show(sp.o, true);
    const t = f * 0.03 + sp.k;
    sp.o.position.set(sp.p[0] + Math.sin(t * 0.7) * 0.45, sp.p[1] + Math.cos(t * 0.9) * 0.25, sp.p[2] + Math.sin(t * 0.5) * 0.3);
    sp.o.rotation.set(t, t * 1.3, 0);
    sp.o.scale.setScalar(0.025 + 0.015 * Math.sin(t * 2.1));
  });

  // Store smoking cash register + hook/jackpot coin & bill eruption
  if (setname === 'store') {
    const showBurst = f < 70 || f >= 925;
    if (showBurst) {
      COINS.forEach((c, i) => {
        if (i >= 44) return;
        show(c.o, true);
        const t = ((f * 0.045 + c.r[0] * 10) % 2.4);
        const ang = c.r[1] * Math.PI * 2;
        const rad_ = 0.25 + t * (0.65 + c.r[2] * 0.9);
        const y = Math.max(0.08, 1.35 + t * 1.4 - 0.95 * t * t);
        c.o.position.set(Math.cos(ang) * rad_, y, -0.7 + Math.sin(ang) * rad_ * 0.7);
        c.o.rotation.set(f * 0.14 + c.r[3] * 6, f * 0.19, 0);
      });
      BILLS.forEach((b, i) => {
        show(b.o, true);
        const t = ((f * 0.035 + b.r[0] * 4) % 2.6);
        b.o.position.set(-1.3 + (i % 6) * 0.52 + Math.sin(f * 0.08 + i) * 0.25, 2.8 - t * 0.95, -0.5 + Math.cos(f * 0.06 + i) * 0.4);
        b.o.rotation.set(Math.sin(f * 0.09 + i) * 0.7, f * 0.06 + i, Math.cos(f * 0.07 + i) * 0.5);
      });
    }
    // Smoke puffs rising continuously out of the smoking cash register!
    SMOKE.forEach((p, i) => {
      show(p.o, true);
      const t = ((f * 0.03 + i * 0.17) % 1.0);
      p.o.position.set(0.08 + Math.sin(f * 0.1 + i) * 0.14, 1.28 + t * 1.1, -1.28);
      const sc = 0.08 + t * 0.24;
      p.o.scale.setScalar(sc);
      set_alpha(p.m, (1 - t) * 0.55);
    });
    // Shock ring on Feb 15 winning draw (frames 929..992)
    if (f >= 929 && f <= 992) {
      const u = (f - 929) / 63;
      const r0 = RINGS[0];
      show(r0.o, true);
      r0.o.position.set(0, 1.4, -0.9);
      r0.o.scale.setScalar(0.3 + u * 2.2);
      set_alpha(r0.m, (1 - u) * 0.85);
    }
  }

  // HQ golden coin & bill shower during the finale + gentle check bob
  if (setname === 'hq') {
    HQ_CHECK.visible = f >= 1365 || f < 65;
    HQ_CHECK.position.y = 1.5 + Math.sin(f * 0.08) * 0.04;
    if (f >= 1375) {
      COINS.forEach((c, i) => {
        show(c.o, true);
        const t = ((f * 0.04 + c.r[0] * 10) % 2.4);
        c.o.position.set(-1.9 + (i % 12) * 0.35 + Math.sin(f * 0.06 + i) * 0.18, Math.max(0.06, 3.0 - t * 1.25), -0.8 + (c.r[2] - 0.5) * 1.4);
        c.o.rotation.set(f * 0.16 + i, f * 0.12, 0);
      });
      BILLS.forEach((b, i) => {
        show(b.o, true);
        const t = ((f * 0.032 + b.r[0] * 5) % 2.5);
        b.o.position.set(-1.6 + (i % 6) * 0.65 + Math.sin(f * 0.09 + i) * 0.25, Math.max(0.15, 3.1 - t * 1.1), -0.6 + Math.cos(f * 0.05 + i) * 0.4);
        b.o.rotation.set(Math.sin(f * 0.09 + i) * 0.8, f * 0.07 + i, 0.25);
      });
    }
  }

  // Warehouse spinning clock motion hint
  if (setname === 'warehouse') {
    WH_CLOCK.rotation.z = Math.sin(f * 0.08) * 0.03;
  }
}
