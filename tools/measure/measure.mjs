#!/usr/bin/env node
// Compares two index.html files: size, gzipped size, draw calls and triangles at four fixed places.
// Needs Node 22+ and Chrome or Chromium. No npm packages.
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';

// x, z, y are given to the game's own test hook. "area" is the name the game must report there.
const PLACES = [
  { id: 'riverside', x: -6.6, z: -1.7, y: 0, area: 0 },
  { id: 'woods', x: -45.6, z: 1.2, y: 0, area: 1 },
  { id: 'cave', x: 0, z: -13.6, y: -0.35, area: 6 },
  { id: 'forge', x: 39, z: 1, y: 0, area: 3 },
];
const HOOKS = ['start', 'setQ', 'warp', 'snap', 'update', 'render', 'where'];
const FRAMES = 16; // the game looks for water every 8 frames and spreads tree shadows over several

const args = process.argv.slice(2);
const files = [];
const opt = { desktop: false, json: false };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--desktop') opt.desktop = true;
  else if (args[i] === '--json') opt.json = true;
  else if (args[i].startsWith('-')) usage(`Unknown option ${args[i]}`);
  else files.push(args[i]);
}
const view = opt.desktop ? [1280, 720] : [412, 915]; // the game draws less on phones, which it is told with ?low
if (files.length < 1 || files.length > 2) usage();

function usage(why) {
  if (why) console.error(why);
  console.error('Usage: node tools/measure/measure.mjs <before.html> [after.html] [--desktop] [--json]');
  process.exit(2);
}

function findChrome() {
  const names = [process.env.CHROME, 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  for (const n of names) if (spawnSync(n, ['--version'], { stdio: 'ignore' }).status === 0) return n;
  throw new Error('Chrome not found. Set CHROME=/path/to/chrome');
}

// Runs before the game. Fixed dice make particles repeat. Draw commands are counted as the game gives them.
// The game talks to a stand-in graphics card that only counts: what the game asks to draw is decided before that
// point, and without a real card the drawing takes minutes. The stand-in cannot see a broken shader.
function inject() {
  let s = 1;
  window.__dice = () => { s = 1; };
  Math.random = () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };
  const n = (window.__count = { calls: 0, triangles: 0 });
  const P = WebGL2RenderingContext.prototype;
  const add = (mode, count, times) => {
    n.calls++;
    if (mode === 4) n.triangles += (count / 3) * times;
    else if (mode === 5 || mode === 6) n.triangles += Math.max(0, count - 2) * times;
  };
  const drawing = { drawArrays: [2], drawElements: [1], drawRangeElements: [3], drawArraysInstanced: [2, 3], drawElementsInstanced: [1, 4] };
  const card = {};
  const limits = { MAX_TEXTURE_SIZE: 8192, MAX_CUBE_MAP_TEXTURE_SIZE: 8192, MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 16,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 32, MAX_VERTEX_ATTRIBS: 16, MAX_VERTEX_UNIFORM_VECTORS: 1024, MAX_FRAGMENT_UNIFORM_VECTORS: 1024,
    MAX_VARYING_VECTORS: 15, MAX_SAMPLES: 4, MAX_UNIFORM_BUFFER_BINDINGS: 24, VERSION: 'WebGL 2.0', SHADING_LANGUAGE_VERSION: 'WebGL GLSL ES 3.00' };
  const byNumber = Object.fromEntries(Object.entries(limits).map(([k, v]) => [P[k], v]));
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (typeof d.value === 'number') card[k] = d.value;
    else if (typeof d.value === 'function') card[k] = /^create/.test(k) ? () => ({}) : () => null;
  }
  Object.assign(card, {
    getParameter: (k) => (k === P.SCISSOR_BOX || k === P.VIEWPORT ? new Int32Array([0, 0, innerWidth, innerHeight]) : byNumber[k] ?? 0),
    getExtension: (k) => (/^(EXT_color_buffer_(half_)?float|OES_texture_(half_)?float_linear)$/.test(k) ? {} : null), getSupportedExtensions: () => [], isContextLost: () => false,
    getContextAttributes: () => ({ alpha: true, antialias: false }), getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getShaderParameter: () => true, getProgramParameter: (o, k) => (k === P.ACTIVE_UNIFORMS || k === P.ACTIVE_ATTRIBUTES ? 0 : true),
    getShaderInfoLog: () => '', getProgramInfoLog: () => '', getError: () => 0, checkFramebufferStatus: () => P.FRAMEBUFFER_COMPLETE,
  });
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
    if (kind !== 'webgl2') return real.call(this, kind, ...a);
    return (this.__card ??= Object.assign(Object.create(card), { canvas: this, drawingBufferWidth: this.width, drawingBufferHeight: this.height }));
  };
  for (const [name, [count, times]] of Object.entries(drawing)) {
    const real = card[name];
    card[name] = function (...a) { add(a[0], a[count], times ? a[times] : 1); return real.apply(this, a); };
  }
}

// Runs in the page once the title is up.
function visit(places, frames, hooks) {
  const g = window.__g;
  const gone = hooks.filter((h) => typeof g[h] !== 'function');
  if (gone.length) throw new Error('window.__g no longer has: ' + gone.join(', '));
  const n = window.__count, out = {};
  window.__pause = false; // the paused mode splits drawing into more calls than players get
  g.start(); g.setQ(1);
  for (const p of places) {
    window.__dice(); g.warp(p.x, p.z, p.y); g.snap();
    g.update(1 / 60); g.update(1 / 60); // hides the outside world in a cave; after this nobody moves
    const each = [];
    for (let i = 0; i < frames; i++) {
      n.calls = n.triangles = 0;
      g.render(1 / 60);
      each.push([n.calls, n.triangles]);
    }
    const last = each[frames - 1];
    out[p.id] = { calls: last[0], triangles: last[1], arriveTriangles: Math.max(...each.map((e) => e[1])),
      area: g.where(g.hero.x, g.hero.z, g.hero.y), steady: each[frames - 2][0] === last[0] && each[frames - 2][1] === last[1] };
  }
  window.__pause = true;
  return out;
}

// Stopping the tool early must not leave a browser running.
const open = new Map();
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => {
  for (const [pid, dir] of open) { try { process.kill(-pid, 'SIGKILL'); } catch {} try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch {} }
  process.exit(130);
});

async function measure(file) {
  const buf = fs.readFileSync(file);
  const result = { file, size: buf.length, gzip: zlib.gzipSync(buf, { level: 9 }).length };
  const server = http.createServer((q, r) => {
    if (!/^\/(\?|$)/.test(q.url)) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(buf);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ccr-measure-'));
  const chrome = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--mute-audio', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    ...(process.env.CHROME_FLAGS || '').split(' ').filter(Boolean), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: true });
  const exited = new Promise((ok) => chrome.once('exit', ok));
  open.set(chrome.pid, profile);
  let ws;
  try {
    const wsUrl = await new Promise((ok, no) => {
      let log = '';
      setTimeout(() => no(new Error('Chrome did not start\n' + log)), 20000).unref();
      chrome.once('exit', () => no(new Error('Chrome stopped early\n' + log)));
      chrome.stderr.on('data', (d) => { log += d; const m = /listening on (ws:\S+)/.exec(log); if (m) ok(m[1]); });
    });
    ws = new WebSocket(wsUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('No connection to Chrome')); });
    let id = 0; const wait = new Map(), errors = [];
    ws.onclose = () => { for (const w of wait.values()) w.no(new Error('Chrome closed the connection')); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.description || a.value).join(' '));
      const w = wait.get(m.id); if (!w) return; wait.delete(m.id);
      m.error ? w.no(new Error(m.error.message)) : w.ok(m.result);
    };
    const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const run = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
    await send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: 1, mobile: false }, sessionId);
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${inject})()` }, sessionId);
    const t0 = performance.now(); // ?raw is the game's own switch to skip painting the paper map, which is most of the wait
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/?${opt.desktop ? '' : 'low&'}raw#step` }, sessionId);
    for (;;) {
      const s = await run(`[document.querySelector('#load')?.textContent || '', !!window.__g]`);
      if (s[0].startsWith('Press any key') && s[1]) break;
      if (s[0].startsWith('Could not start')) throw new Error(s[0]);
      if (errors.length && !s[1]) throw new Error('The game stopped while starting: ' + errors[0]);
      if (s[0].startsWith('Press any key')) throw new Error('window.__g is missing, so nothing can be measured');
      if (performance.now() - t0 > 150000) throw new Error(`Title not reached in 150 s (text "${s[0]}", window.__g ${s[1] ? 'present' : 'missing'})`);
      await new Promise((ok) => setTimeout(ok, 50));
    }
    result.loadMs = Math.round(performance.now() - t0);
    result.places = await run(`(${visit})(${JSON.stringify(PLACES)}, ${FRAMES}, ${JSON.stringify(HOOKS)})`);
    result.visitMs = Math.round(performance.now() - t0) - result.loadMs;
    result.errors = errors;
    result.warnings = PLACES.flatMap((p) => {
      const r = result.places[p.id], w = [];
      if (r.area !== p.area) w.push(`${p.id}: the map changed, this spot is now area ${r.area}, not ${p.area}`);
      if (!r.steady) w.push(`${p.id}: the last two frames differ, so this count may not repeat`);
      return w;
    });
    return result;
  } catch (e) {
    throw new Error(`${file}: ${e.message}`);
  } finally {
    try { ws?.close(); } catch {}
    try { process.kill(-chrome.pid, 'SIGKILL'); } catch {} await exited; open.delete(chrome.pid); // the whole group, or helpers keep writing
    server.close(); server.closeAllConnections();
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { console.error(`Left behind: ${profile}`); }
  }
}

const rows = (r) => [['size, bytes', r.size], ['gzipped, bytes', r.gzip],
  ...PLACES.flatMap((p) => { const q = r.places[p.id]; return [[`${p.id} draw calls`, q.calls], [`${p.id} triangles`, q.triangles], [`${p.id} triangles, heaviest frame on arrival`, q.arriveTriangles]]; }),
  ['time to title here, ms (hint only)', r.loadMs]];

try {
  const got = await Promise.all(files.map(measure));
  if (opt.json) console.log(JSON.stringify(got, null, 1));
  else {
    const [a, b] = got.map(rows), num = (v) => v.toLocaleString('en-US');
    console.log(`${opt.desktop ? 'Computer' : 'Phone'} mode, ${view.join('x')}. ${got.map((r) => r.file).join(' -> ')}\n`);
    console.log(b ? '| Measure | Before | After | Change |\n|---|---:|---:|---:|' : '| Measure | Value |\n|---|---:|');
    a.forEach(([name, v], i) => {
      if (!b) return console.log(`| ${name} | ${num(v)} |`);
      const d = b[i][1] - v;
      console.log(`| ${name} | ${num(v)} | ${num(b[i][1])} | ${d ? `${d > 0 ? '+' : ''}${num(d)} (${d > 0 ? '+' : ''}${((d / v) * 100).toFixed(1)}%)` : 'same'} |`);
    });
  }
  for (const r of got) for (const w of [...r.warnings, ...r.errors.map((e) => 'page error: ' + e)]) console.error(`WARNING ${r.file}: ${w}`);
  if (got.some((r) => r.warnings.length || r.errors.length)) process.exitCode = 1;
} catch (e) { console.error('FAILED ' + e.message); process.exitCode = 1; }
