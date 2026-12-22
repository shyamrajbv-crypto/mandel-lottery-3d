// Continuous-flight story timeline v2 (WIDE AIRY CINEMATIC FRAMING — zero cropped heads!)
// Synced to the user's supplied ElevenLabs voiceover (89.36s + 0.3s tail = 89.66s = 2690 frames @ 30 fps).
// 44 moving compositions (~2.04 s avg, strictly <= 2.2 s per Rulebook F29).

export const FPS = 30;
export const TOTAL = 2690;
export const XF = 8;

const SET_X = { study: 0, warehouse: 60, store: 120, hq: 180 };

const BASE_BEATS = [
  ['store',     'HOOK: Stefan slams ticket stack at Lucky Stop, cash flying'],
  ['hq',        'SNAPBACK: FBI agent slams clipboard, shocked at zero crimes'],
  ['study',     'You see, 1992 Stefan at desk with 6-of-44 chalkboard'],
  ['study',     'Wide push on math board 7,059,052 combinations'],
  ['study',     'Skeptical buddy laughs & mocks rent money'],
  ['study',     'Stefan smirks slyly, taps clipboard & raises brow'],
  ['warehouse', '2,500 investors: crowd rallies in Australian printer warehouse'],
  ['warehouse', 'Orbit across humming computer desks & stacked boxes'],
  ['warehouse', 'High crane over massive racks of legal playslips'],
  ['warehouse', 'Stefan checks spinning wall clock & signals ship-out'],
  ['store',     'Crates arrive at Lucky Stop, $27M sign glowing'],
  ['store',     'Wait why didnt stores stop him? Shoppers lean in'],
  ['store',     'Whip to TICKET LIMIT: NONE!! yellow banner'],
  ['store',     'Clerk furiously runs smoking cash register behind counter'],
  ['store',     'Crowd of shoppers gaping while bills & slips swirl'],
  ['store',     'Feb 15 1992 balls drop — shockwave ring & sparks'],
  ['store',     'Stefan beams as gold coins & cash erupt around him'],
  ['study',     'Math receipt: spend $7M to guarantee $27M'],
  ['study',     'Analogy beat: every horse wins when trophy pays 3x'],
  ['hq',        'FBI & tax auditors storm desk with magnifying glasses'],
  ['hq',        'Wide reveal on CASE FILE: MANDEL — CRIMES FOUND: 0'],
  ['hq',        'Panicked lawmaker slams stamp: BULK BUYING BANNED'],
  ['hq',        'Stefan stands beside giant $27,036,142 check grinning'],
  ['hq',        'FINALE: Golden coin & bill shower, agents stunned'],
];

const N_SHOTS = 44;
export const SHOTS = Array.from({ length: N_SHOTS }, (_, i) => {
  const a = Math.round((i * TOTAL) / N_SHOTS);
  const b = Math.round(((i + 1) * TOTAL) / N_SHOTS) - 1;
  const bi = Math.min(BASE_BEATS.length - 1, Math.floor((i * BASE_BEATS.length) / N_SHOTS));
  const [set, desc] = BASE_BEATS[bi];
  return { id: `s${String(i + 1).padStart(2, '0')}`, a, b, set, bi, sub: i % 2, desc };
});

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function shotAt(f) {
  for (const s of SHOTS) if (f >= s.a && f <= s.b) return s;
  return SHOTS[SHOTS.length - 1];
}

// WIDE cinematic camera presets — full rooms, tall windows, volumetric shafts, FULL bodies + headroom!
const PRESETS = [
  { p0: [-2.6, 2.05, 5.85], p1: [0.4, 1.9, 4.95],  l0: [0.0, 1.85, -2.2], l1: [0.1, 1.95, -2.6], fov0: 58, fov1: 52, r0: -1.6, r1: 1.1 },
  { p0: [2.75, 2.25, 5.55], p1: [-0.4, 1.95, 4.75],l0: [0.0, 1.9, -2.5],  l1: [-0.1, 2.05, -2.9],fov0: 56, fov1: 51, r0: 1.5, r1: -1.1 },
  { p0: [-3.2, 2.65, 5.6],  p1: [-0.8, 2.1, 4.65], l0: [0.0, 1.95, -2.8], l1: [0.2, 2.15, -3.2], fov0: 60, fov1: 54, r0: -1.4, r1: 1.0 },
  { p0: [1.3, 2.3, 5.1],    p1: [-0.2, 2.4, 4.15], l0: [0.0, 2.35, -4.6], l1: [0.0, 2.55, -5.0], fov0: 54, fov1: 49, r0: 1.0, r1: -1.0 },
  { p0: [3.1, 2.15, 5.2],   p1: [1.1, 2.0, 4.35],  l0: [0.35, 1.85, -2.0],l1: [0.5, 1.95, -2.4], fov0: 55, fov1: 50, r0: 1.6, r1: -0.9 },
  { p0: [-3.6, 3.25, 5.75], p1: [0.85, 2.35, 4.85],l0: [0.0, 1.75, -2.6], l1: [0.0, 1.95, -3.0], fov0: 62, fov1: 55, r0: -1.5, r1: 1.2 },
  { p0: [-1.8, 1.95, 4.9],  p1: [0.45, 2.05, 4.25],l0: [-0.1, 1.85, -2.2],l1: [0.1, 1.98, -2.6], fov0: 54, fov1: 49, r0: 1.7, r1: -1.2 },
  { p0: [3.4, 2.55, 5.65],  p1: [-0.8, 2.15, 4.8], l0: [0.0, 1.95, -2.4], l1: [-0.1, 2.1, -2.8], fov0: 58, fov1: 53, r0: -1.2, r1: 1.3 },
];

export function camAt(f, sid) {
  const s = SHOTS.find((x) => x.id === sid) || shotAt(f);
  const idx = parseInt(sid.slice(1), 10) - 1;
  const c = PRESETS[(s.bi * 3 + s.sub * 5 + idx) % PRESETS.length];
  const x0 = SET_X[s.set] || 0;
  const u = clamp((f - s.a) / Math.max(1, s.b - s.a));
  const e = ease(Math.min(1, u * 1.45));
  const drift = Math.sin(f * 0.09) * 0.06;
  const impact = (s.bi === 0 && f < 18) || (s.bi === 15 && u < 0.35) || (s.bi === 21 && u > 0.3 && u < 0.65)
    ? Math.sin(f * 2.4) * 0.055 : 0;
  const pos = lerp3(c.p0, c.p1, e);
  const look = lerp3(c.l0, c.l1, e);
  return {
    pos: [x0 + pos[0] + drift + impact, pos[1] + Math.cos(f * 0.07) * 0.025 + impact * 0.5, pos[2] + u * -0.25],
    look: [x0 + look[0] + drift * 0.35, look[1], look[2]],
    fov: lerp(c.fov0, c.fov1, e),
    roll: lerp(c.r0, c.r1, e) + Math.sin(f * 0.055) * 0.55,
  };
}

export function dofAt(f, sid) {
  const s = SHOTS.find((x) => x.id === sid) || shotAt(f);
  if ([3, 5, 13, 20].includes(s.bi)) return { focus: 6.2, cinf: 4 };
  return { focus: 6.8, cinf: 2 };
}

function actor(keyArr, drawFn, x, y, z, s = 0.85) {
  return { key: JSON.stringify(keyArr), draw: drawFn, x, y, z, s };
}

export function actorsAt(f, T, sid) {
  const s = SHOTS.find((x) => x.id === sid) || shotAt(f);
  const x0 = SET_X[s.set] || 0;
  const bi = s.bi;
  const blink = (f % 83) < 4;
  const talk = ((f % 11) < 5) ? 0.7 : 0.0;
  const sway = Math.sin(f * 0.14) * 3;
  const make = (who, x, z, opts = {}, sc = 0.85) => {
    const o = { pose: 'stand', expr: 'neutral', look: 0, L: 'hang', R: 'hang', blink, headTilt: sway * 0.6, ...opts };
    return actor([who, o.expr, o.L, o.R, o.propL || '', o.propR || '', o.blink ? 1 : 0, o.talk ? 1 : 0, Math.round((o.look || 0) * 4), Math.round((o.walk || 0) * 10), Math.round(o.headTilt || 0)],
      (pen) => T.drawActor(pen.g, who, o), x0 + x, 0, z, sc);
  };

  if (s.set === 'study') {
    const exprS = bi === 4 ? 'smirk' : bi === 5 ? 'sly' : bi === 17 ? 'grin' : bi === 18 ? 'wink' : 'think';
    const buddyExpr = bi === 4 ? 'laugh' : bi === 5 ? 'shock' : bi === 18 ? 'beam' : 'smirk';
    return [
      make('stefan', -1.25, -0.5, { expr: exprS, L: 'hold', propL: 'clipboard', R: bi === 5 ? 'chin' : 'point', look: 0.4, talk: bi === 17 ? talk : 0 }),
      make('buddy', 0.95, -0.35, { expr: buddyExpr, L: bi === 4 ? 'point' : 'up', R: 'wave', look: -0.5, talk: bi === 4 ? talk : 0 }),
      make('shopperA', 2.45, -1.65, { expr: bi === 18 ? 'shock' : 'neutral', L: 'hip', R: 'hold', propR: 'coffee', look: -0.6 }, 0.82),
    ];
  }

  if (s.set === 'warehouse') {
    const walk = ((f * 0.04) % 1);
    return [
      make('stefan', -1.55, -0.55, { expr: bi === 9 ? 'grin' : 'smugsmile', L: 'hold', propL: 'clipboard', R: 'point', look: 0.3 }),
      make('shopperA', 0.25 + Math.sin(f * 0.05) * 0.35, -0.45, { expr: 'beam', L: 'holdUp', propL: 'phone', R: 'wave', walk: bi === 7 ? walk : null, look: -0.3 }),
      make('shopperB', 2.15, -1.35, { expr: 'smile', L: 'up', R: 'hold', propR: 'briefcase', look: -0.5 }, 0.82),
      make('buddy', -3.0, -1.45, { expr: 'shock', L: 'mouth', R: 'point', look: 0.6 }, 0.82),
    ];
  }

  if (s.set === 'store') {
    const clerkExpr = bi >= 13 && bi <= 15 ? 'nervous' : 'shock';
    const stefanExpr = bi === 15 || bi === 16 ? 'laugh' : 'grin';
    return [
      make('stefan', -1.35, -0.3, { expr: stefanExpr, L: 'hold', propL: 'briefcase', R: bi === 16 ? 'up' : 'point', look: 0.4 }),
      // Clerk cleanly BEHIND checkout counter (desk is at z = -1.6)
      make('clerk', 0.05, -2.35, { expr: clerkExpr, L: 'up', R: 'holdUp', propR: 'coffee', look: -0.1 }, 0.85),
      make('shopperA', 1.45, -0.25, { expr: bi === 16 ? 'shock' : 'neutral', L: 'mouth', R: 'point', look: -0.6 }),
      make('shopperB', 2.65, -1.45, { expr: 'shock', L: 'up', R: 'hip', look: -0.7 }, 0.82),
    ];
  }

  const agentExpr = bi === 20 || bi === 23 ? 'shock' : 'stern';
  const stefanH = bi >= 22 ? 'laugh' : 'smirk';
  return [
    make('stefan', -1.45, -0.45, { expr: stefanH, L: 'hip', R: bi === 23 ? 'up' : 'thumb', look: 0.4 }),
    make('agent', 0.15, -0.65, { expr: agentExpr, L: 'hold', propL: 'magnifier', R: 'hold', propR: 'clipboard', look: -0.3 }),
    make('lawmaker', 1.65, -0.45, { expr: bi === 21 ? 'angry' : 'nervous', L: 'up', R: 'point', look: -0.5, talk: bi === 21 ? talk : 0 }),
    make('buddy', -2.75, -1.55, { expr: 'beam', L: 'wave', R: 'up', look: 0.6 }, 0.82),
  ];
}
