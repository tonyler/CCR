#!/usr/bin/env node
// Measures size, load time hint, and per-place WebGL draw calls / triangles / memory for CCR index.html.
// Zero external dependencies: uses Node built-ins + installed Chrome/Chromium over CDP.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const PLACES = [
  { id: 'riverside', label: 'Riverside', x: -6.6, z: -1.7, y: 0 },
  { id: 'woods',     label: 'Woods',     x: -45.6, z: 1.2, y: 0 },
  { id: 'cave',      label: 'Cave',      x: 0.0, z: -13.6, y: -0.35 },
  { id: 'forge',     label: 'Forge',     x: 39.0, z: 1.0, y: 0 },
];

const VIEWPORT = { width: 1280, height: 720 };

function parseArgs(argv) {
  const opts = { build: false, json: false, out: null, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--build') opts.build = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--help' || a === '-h') {
      console.log(`Usage:
  node tools/measure/measure.mjs [options] [file.html]
  node tools/measure/measure.mjs [options] <base.html|base.json> <head.html|head.json>

Options:
  --build        Run "npm run build" before measuring index.html
  --json         Print raw JSON result instead of tables
  --out <path>   Write JSON report to a file`);
      process.exit(0);
    } else if (!a.startsWith('-')) {
      opts.files.push(a);
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  return opts;
}

function findChrome() {
  if (process.env.CHROME && fs.existsSync(process.env.CHROME)) return process.env.CHROME;
  const candidates = [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  for (const c of candidates) {
    if (c.startsWith('/')) {
      if (fs.existsSync(c)) return c;
      continue;
    }
    try {
      const p = execFileSync('which', [c], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (p) return p;
    } catch {}
  }
  throw new Error('No Chrome/Chromium binary found. Set CHROME=/path/to/chrome.');
}

function serveHtml(htmlBuffer) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/' || req.url?.startsWith('/?')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': htmlBuffer.length });
        res.end(htmlBuffer);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

function launchChrome(chromePath) {
  return new Promise((resolve, reject) => {
    const args = [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--enable-precise-memory-info',
      '--autoplay-policy=no-user-gesture-required',
      `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
      '--remote-debugging-port=0',
      'about:blank',
    ];
    const proc = spawn(chromePath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    const timeout = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error(`Timed out waiting for Chrome DevTools URL.\n${stderr}`));
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timeout);
        resolve({ proc, wsUrl: m[1] });
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Chrome exited early with code ${code}.\n${stderr}`));
    });
  });
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else resolve(msg.result);
      }
    });
  }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    return new CDP(ws);
  }
  send(method, params = {}, sessionId = undefined) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function measureHtml(filePath) {
  const absPath = path.resolve(filePath);
  const buf = fs.readFileSync(absPath);
  const sizeBytes = buf.length;
  const gzipBytes = zlib.gzipSync(buf, { level: 9 }).length;

  const chromePath = findChrome();
  const { server, url } = await serveHtml(buf);
  const { proc, wsUrl } = await launchChrome(chromePath);
  let cdp;

  try {
    cdp = await CDP.connect(wsUrl);
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: 1,
      mobile: false,
    }, sessionId);

    const t0 = performance.now();
    await cdp.send('Page.navigate', { url: `${url}#step` }, sessionId);

    // Wait until the game finishes loading and displays the title prompt.
    const waitTitleExpr = `new Promise((resolve, reject) => {
      const deadline = performance.now() + 120000;
      const tick = () => {
        const el = document.querySelector('#load');
        const txt = el ? el.textContent.trim() : '';
        if (txt.startsWith('Could not start:')) return reject(new Error(txt));
        if (window.__g && txt === 'Press any key or tap to begin') {
          window.__pause = true;
          return resolve(true);
        }
        if (performance.now() > deadline) return reject(new Error('Timed out waiting for title: ' + txt));
        setTimeout(tick, 25);
      };
      tick();
    })`;

    const titleRes = await cdp.send('Runtime.evaluate', {
      expression: waitTitleExpr,
      awaitPromise: true,
      returnByValue: true,
    }, sessionId);
    if (titleRes.exceptionDetails) {
      throw new Error(titleRes.exceptionDetails.exception?.description || 'Error waiting for title');
    }
    const titleMs = Math.round(performance.now() - t0);

    // Measure each of the 4 fixed places deterministically.
    const evalPlacesExpr = `(() => {
      const g = window.__g;
      window.__pause = true;
      g.start();
      g.setQ(1);
      const places = ${JSON.stringify(PLACES)};
      const out = {};
      for (const p of places) {
        g.warp(p.x, p.z, p.y);
        g.snap();
        // Settle sunMap, mood, visibility, and camera over 1 warmup frame.
        window.__pause = false;
        g.render(1 / 60);
        // Capture one full steady-state frame across all render passes.
        const prevAuto = g.info.autoReset;
        g.info.autoReset = false;
        g.info.reset();
        g.render(1 / 60);
        const calls = g.info.render.calls;
        const triangles = g.info.render.triangles;
        const geometries = g.info.memory.geometries;
        const textures = g.info.memory.textures;
        g.info.autoReset = prevAuto;
        window.__pause = true;
        const mem = performance.memory ? performance.memory.usedJSHeapSize : null;
        out[p.id] = {
          label: p.label,
          area: g.where(p.x, p.z, p.y),
          calls,
          triangles,
          geometries,
          textures,
          jsHeapBytes: mem,
        };
      }
      return out;
    })()`;

    const placesRes = await cdp.send('Runtime.evaluate', {
      expression: evalPlacesExpr,
      returnByValue: true,
    }, sessionId);
    if (placesRes.exceptionDetails) {
      throw new Error(placesRes.exceptionDetails.exception?.description || 'Error measuring places');
    }

    return {
      file: path.relative(REPO_ROOT, absPath) || absPath,
      sizeBytes,
      gzipBytes,
      titleMs,
      places: placesRes.result.value,
    };
  } finally {
    if (cdp) cdp.close();
    proc.kill('SIGKILL');
    server.close();
  }
}

function fmtMB(bytes) {
  return `${(bytes / 1e6).toFixed(2)} MB`;
}

function fmtInt(n) {
  return n == null ? 'n/a' : n.toLocaleString('en-US');
}

function fmtDelta(a, b, unit = '') {
  if (a == null || b == null) return 'n/a';
  const d = b - a;
  if (d === 0) return '0';
  const sign = d > 0 ? '+' : '';
  return `${sign}${d.toLocaleString('en-US')}${unit}`;
}

function statusTag(a, b) {
  if (a == null || b == null) return 'n/a';
  if (b > a) return 'WORSE';
  if (b < a) return 'BETTER';
  return 'SAME';
}

function printSingle(r) {
  console.log(`\nCCR Measure: ${r.file}`);
  console.log(`  Size:       ${fmtInt(r.sizeBytes)} bytes (${fmtMB(r.sizeBytes)})`);
  console.log(`  Gzipped:    ${fmtInt(r.gzipBytes)} bytes (${fmtMB(r.gzipBytes)})`);
  console.log(`  Title time: ${r.titleMs} ms (hint only - local machine, not phone speed)\n`);

  const header = ['Place', 'Draw calls', 'Triangles', 'Geoms', 'Textures', 'JS Heap'];
  const rows = PLACES.map((p) => {
    const m = r.places[p.id];
    return [
      m.label,
      fmtInt(m.calls),
      fmtInt(m.triangles),
      fmtInt(m.geometries),
      fmtInt(m.textures),
      m.jsHeapBytes != null ? fmtMB(m.jsHeapBytes) : 'n/a',
    ];
  });
  printTable(header, rows);
}

function printCompare(base, head) {
  console.log(`\nCCR Compare: ${base.file} -> ${head.file}`);
  console.log('Counts (size, draw calls, triangles) are exact. Time is a local hint only.\n');

  const rows = [
    ['Size (bytes)', fmtInt(base.sizeBytes), fmtInt(head.sizeBytes), fmtDelta(base.sizeBytes, head.sizeBytes), statusTag(base.sizeBytes, head.sizeBytes)],
    ['Gzipped (bytes)', fmtInt(base.gzipBytes), fmtInt(head.gzipBytes), fmtDelta(base.gzipBytes, head.gzipBytes), statusTag(base.gzipBytes, head.gzipBytes)],
    ['Title time (ms, hint)', fmtInt(base.titleMs), fmtInt(head.titleMs), fmtDelta(base.titleMs, head.titleMs, ' ms'), 'HINT'],
  ];

  for (const p of PLACES) {
    const a = base.places[p.id];
    const b = head.places[p.id];
    rows.push([`${p.label} draw calls`, fmtInt(a.calls), fmtInt(b.calls), fmtDelta(a.calls, b.calls), statusTag(a.calls, b.calls)]);
    rows.push([`${p.label} triangles`, fmtInt(a.triangles), fmtInt(b.triangles), fmtDelta(a.triangles, b.triangles), statusTag(a.triangles, b.triangles)]);
    if (a.jsHeapBytes != null && b.jsHeapBytes != null) {
      rows.push([`${p.label} JS heap (MB)`, fmtMB(a.jsHeapBytes), fmtMB(b.jsHeapBytes), fmtDelta(Math.round(a.jsHeapBytes / 1e4) / 100, Math.round(b.jsHeapBytes / 1e4) / 100, ' MB'), 'HINT']);
    }
  }

  printTable(['Metric', 'Base', 'Head', 'Delta', 'Status'], rows);
}

function printTable(headers, rows) {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cols) => cols.map((c, i) => (i === 0 ? String(c).padEnd(widths[i]) : String(c).padStart(widths[i]))).join('  ');
  console.log(line(headers));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const r of rows) console.log(line(r));
}

async function loadOrMeasure(target) {
  if (target.endsWith('.json')) {
    return JSON.parse(fs.readFileSync(path.resolve(target), 'utf8'));
  }
  return measureHtml(target);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.build) {
    execFileSync('npm', ['run', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
  }

  if (opts.files.length <= 1) {
    const target = opts.files[0] || path.join(REPO_ROOT, 'index.html');
    const report = await loadOrMeasure(target);
    if (opts.out) fs.writeFileSync(path.resolve(opts.out), JSON.stringify(report, null, 2) + '\n');
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else printSingle(report);
  } else if (opts.files.length === 2) {
    const base = await loadOrMeasure(opts.files[0]);
    const head = await loadOrMeasure(opts.files[1]);
    const out = { base, head };
    if (opts.out) fs.writeFileSync(path.resolve(opts.out), JSON.stringify(out, null, 2) + '\n');
    if (opts.json) console.log(JSON.stringify(out, null, 2));
    else printCompare(base, head);
  } else {
    throw new Error('Pass 0, 1, or 2 file paths.');
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
