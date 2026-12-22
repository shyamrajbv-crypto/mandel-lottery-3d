# 3D stage (steps 6-7): real 3D sets, rendered with Three.js on your GPU

The browser engine plans every frame (camera path, where each character stands, which pose card it shows).
The 3D stage builds the world from simple shapes with toon materials and an ink outline, drops the 2D character cards
into it, and renders frame by frame in a headless browser. Only the characters are 2D; everything else is real 3D.

## Tools used
| Job | Tool |
|---|---|
| 3D scene, materials, lights, shadows | Three.js r160 (WebGL) |
| Ambient occlusion | Three.js GTAOPass |
| Rounded boxes, area light | Three.js RoundedBoxGeometry, RectAreaLight |
| Ink outline, depth of field, soft shadows, anti-aliasing | custom shaders and sample accumulation (`parts/`) |
| Driving the browser, saving frames | Node + Playwright |
| Glow, captions, sound | ffmpeg |

## Files
- `parts/a_lib.js` renderer setup, toon + emission materials, ink outline, shape builders
- `parts/b_props.js` reusable props: rooms, lamps, desks, shelves, books, rounded boxes, a cartoon car
- `parts/c_fx.js` 3D FX pool: coins, bills, smoke puffs, sweat drops, shock rings, sparks, a fly; sun and fill light
- `parts/d_sets_example.js` **your sets go here** (example: a town street and a study)
- `parts/e_cards_cam.js` character cards, camera
- `parts/f_drive.js` per-frame driver: shows the set, moves the camera, places cards, renders, mixes dissolves
- `build.py` joins `parts/*.js` into `web/scene.js`
- `render.mjs` renders `data/frames.json` to JPG frames. Resumable.
- `export.mjs` + `web/` export your `story.js` from the browser: `frames.json`, character cards (`cards/*.webp`), textures (`tex/*.png`)

## Setup (once)
Node.js, Python, ffmpeg, then in this folder: `npm i playwright@1.49.1`. It uses your installed Edge or Brave.
Without either: `npx playwright install chromium`.

## Quick test (no story needed)
```
python build.py
node render.mjs --demo --out demo --aspect 16:9
```
Renders 6 stills of the example sets into `demo/`.

## Real video
1. Put your `story.js` (exports `TOTAL, SHOTS, XF, shotAt, camAt, dofAt, actorsAt`, each shot `{id, a, b, set}`) and the built `toon.js` in `web/`.
2. `node export.mjs data`
3. Build your sets in `parts/d_sets_example.js` with the same `set` names and X offsets as your story.
4. `python build.py`, then run `RENDER_3D.bat` (or `node render.mjs --data data --out frames --frames 0-N --resume`).
5. The .bat finishes with ffmpeg: soft face glow (screen blend 0.4), captions, sound mix.

## Options
`--quality preview|standard|high` (preview = fast motion check for the QA gate; high = 64 samples),
`--samples N`, `--scale 0.5`, `--ink 2.6`, `--aspect 9:16|16:9`, `--frames 0-99,120`, `--resume`.

## Writing sets
- Coordinates are Y-up (same as the story's camera plan). Light energy is given in watts for lamps.
- `obj(name, geometry, material, { loc, rot, parent, ink, smooth, shadow, share })`
- `grp(name, { loc, rot, parent })`, `show(obj, true/false)`, `set_alpha(material, a)`

## Limits
There is no path tracer and no true bounce light or mirror-like ray-traced reflections. Light inside rooms comes
from the lamps plus a flat sky fill. The sun and lamps give soft shadows by averaging samples.

## Free assets (realistic models, textures, sky light)
`get_asset.py` downloads them into `assets/` and records source and licence in `assets/CREDITS.md`. See its top comment.
In your sets:
```js
place_model('chair', { loc: [1, 0, -2], height: 0.9, parent: SD });      // inked like the built shapes; ink: 0 to turn off
obj('wall', g_plane(9, 3.4), mat_pbr('bricks', { rep: [4, 2] }), { loc: [0, 1.7, -4], parent: SD, ink: 0 });
SET_LOOK.study = ['#e8d8c8', 0.9, 1.6, [1, 0.88, 0.72], 'studio'];        // 5th item: HDRI for real light and reflections
```
Run `python build.py` after editing. Use 1k files unless a close-up needs more. Animated model clips are not played.
