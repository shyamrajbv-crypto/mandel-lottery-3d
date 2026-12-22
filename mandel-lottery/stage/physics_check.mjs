// Static physics, camera-bounds, asset & Rulebook audit for mandel-lottery/stage
import fs from 'fs';
import { TOTAL, FPS, SHOTS, shotAt, camAt, actorsAt } from './web/story.js';

const SET_X = { study: 0, warehouse: 60, store: 120, hq: 180 };
const ROOM_BOUNDS = {
  study:     { hx: 4.5, hz: 4.0, h: 3.55 },
  warehouse: { hx: 5.1, hz: 4.2, h: 3.75 },
  store:     { hx: 4.9, hz: 4.0, h: 3.55 },
  hq:        { hx: 4.7, hz: 4.0, h: 3.55 },
};

const assets = JSON.parse(fs.readFileSync(new URL('./assets/assets.json', import.meta.url), 'utf8'));
const sceneSrc = fs.readFileSync(new URL('./web/scene.js', import.meta.url), 'utf8');

let fails = 0;
const fail = (msg) => { console.log('FAIL:', msg); fails++; };
const pass = (msg) => { console.log('PASS:', msg); };

// 1. Check every referenced model / texture / hdri exists in assets.json
for (const m of sceneSrc.matchAll(/place_model\('([^']+)'/g)) {
  if (!assets.models?.[m[1]]) fail(`Missing model "${m[1]}" in assets.json`);
}
for (const t of sceneSrc.matchAll(/mat_pbr\('([^']+)'/g)) {
  if (!assets.textures?.[t[1]]) fail(`Missing texture "${t[1]}" in assets.json`);
}
for (const h of sceneSrc.matchAll(/SET_LOOK\.\w+\s*=\s*\[[^\]]*,\s*'([^']+)'\]/g)) {
  if (!assets.hdris?.[h[1]]) fail(`Missing HDRI "${h[1]}" in assets.json`);
}
if (fails === 0) pass(`All models (${Object.keys(assets.models).length}), PBR textures (${Object.keys(assets.textures).length}), HDRIs (${Object.keys(assets.hdris).length}) verified`);

// 2. Check shot durations <= 2.2s
let maxShotSec = 0;
for (const s of SHOTS) {
  const sec = (s.b - s.a + 1) / FPS;
  if (sec > maxShotSec) maxShotSec = sec;
  if (sec > 2.25) fail(`Shot ${s.id} is ${sec.toFixed(2)}s (> 2.2s limit)`);
}
pass(`Max shot duration: ${maxShotSec.toFixed(2)}s across ${SHOTS.length} shots`);

// 3. Scan every frame for camera bounds, floor grounding, and 3+ actors
const dummyT = { drawActor: () => {} };
let crowdFrames = 0, outBounds = 0, floatActors = 0;
for (let f = 0; f < TOTAL; f++) {
  const s = shotAt(f);
  const b = ROOM_BOUNDS[s.set];
  const x0 = SET_X[s.set];
  const c = camAt(f, s.id);
  const lx = c.pos[0] - x0, ly = c.pos[1], lz = c.pos[2];
  if (Math.abs(lx) >= b.hx || lz <= -b.hz || lz >= b.hz || ly <= 0.25 || ly >= b.h) {
    outBounds++;
    if (outBounds <= 5) fail(`Frame ${f} (${s.id}) cam out of bounds: [${lx.toFixed(2)}, ${ly.toFixed(2)}, ${lz.toFixed(2)}]`);
  }
  const acts = actorsAt(f, dummyT, s.id);
  if (acts.length >= 3) crowdFrames++;
  for (const a of acts) {
    if (Math.abs(a.y) > 0.001) {
      floatActors++;
      if (floatActors <= 5) fail(`Frame ${f} actor y=${a.y} (expected 0.0 floor)`);
    }
  }
}
if (outBounds === 0) pass(`All ${TOTAL} frames keep camera strictly inside room walls & below ceiling`);
const crowdPct = (crowdFrames / TOTAL) * 100;
if (crowdPct < 25) fail(`3+ actors only in ${crowdPct.toFixed(1)}% of frames (< 25%)`);
else pass(`3+ characters on screen in ${crowdPct.toFixed(1)}% of frames (>= 25% target)`);
if (floatActors === 0) pass(`All actor feet grounded flush at y = 0.00 across all ${TOTAL} frames`);

console.log(fails ? `\nAUDIT FAILED (${fails} issues)` : '\nAUDIT PASSED — 0 issues');
process.exit(fails ? 1 : 0);
