// Renders the 3D stage frame by frame in a headless browser on your GPU.  Resumable.
// node render.mjs --data data --out frames --frames 0-449 [--quality high|standard|preview] [--samples 16] [--scale 1.0] [--ink 2.6] [--aspect 9:16|16:9] [--resume]
// node render.mjs --demo --out demo --aspect 16:9
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const DEMO = argv.includes('--demo'), RESUME = argv.includes('--resume');
const data = path.resolve(arg('--data', 'out')), out = path.resolve(arg('--out', 'frames'));
const here = path.dirname(fileURLToPath(import.meta.url)), web = path.join(here, 'web'), assets = path.join(here, 'assets');
fs.mkdirSync(out, { recursive: true });
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const [root, rel] = u.startsWith('/data/') ? [data, u.slice(6)] : u.startsWith('/assets/') ? [assets, u.slice(8)] : [web, u.slice(1)];
  const p = path.join(root, rel);
  if (!p.startsWith(root + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.on('listening', r));
const GPU = [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const brave = ['ProgramFiles', 'LOCALAPPDATA'].map((e) => (process.env[e] || '') + '\\BraveSoftware\\Brave-Browser\\Application\\brave.exe');
let br = null;
for (const opt of [{ channel: 'msedge' }, ...brave.filter((p) => fs.existsSync(p)).map((executablePath) => ({ executablePath })), {}]) {
  try { br = await chromium.launch({ ...opt, args: GPU }); break; } catch (e) { if (!Object.keys(opt).length) throw e; }
}
const pg = await br.newPage();
let failed = '';
pg.on('pageerror', (e) => { failed = e.message; console.log('ERR', e.message); });
const texDir = path.join(data, 'tex');
const qs = new URLSearchParams({ tex: !DEMO && fs.existsSync(texDir) ? fs.readdirSync(texDir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).join() : '' });
for (const k of ['quality', 'samples', 'scale', 'ink', 'aspect']) if (arg('--' + k)) qs.set(k, arg('--' + k));
if (DEMO) qs.set('demo', '1');
await pg.goto(`http://127.0.0.1:${srv.address().port}/render.html?${qs}`);
for (let i = 0; i < 600 && !(await pg.evaluate(() => window.ready)); i++) { if (failed) break; await pg.waitForTimeout(200); }
if (failed || !(await pg.evaluate(() => window.ready))) { console.log('scene failed to load'); process.exit(1); }
console.log('GPU:', await pg.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const d = g && g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown'; }));
const frames = DEMO ? await pg.evaluate(() => window.demoFrames()) : JSON.parse(fs.readFileSync(path.join(data, 'frames.json')));
const byF = new Map(frames.map((f) => [f.f, f]));
let list = [];
if (DEMO) list = frames.map((f) => f.f);
else for (const part of arg('--frames', '0-449').split(',')) { const [a, b = a] = part.split('-').map(Number); for (let f = a; f <= b; f++) list.push(f); }
const t0 = Date.now(); let n = 0;
for (const f of list) {
  const file = path.join(out, `f${String(f).padStart(4, '0')}.jpg`);
  if (RESUME && fs.existsSync(file)) continue;
  if (!byF.has(f)) { console.log(`frame ${f} is not in frames.json`); process.exit(1); }
  const d = await pg.evaluate((fr) => window.renderFrame(fr), byF.get(f));
  fs.writeFileSync(file + '.part', Buffer.from(d.split(',')[1], 'base64')); fs.renameSync(file + '.part', file);
  if (++n % 25 === 0) console.log(`frame ${f}  avg ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame`);
}
console.log(`done ${n} frames, ${((Date.now() - t0) / Math.max(n, 1) / 1000).toFixed(2)} s/frame`);
await br.close(); srv.close();
