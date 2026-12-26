// CCR: Ashen Path — Production v2 Hi-Bit Prologue Sprite & Animation Generator
// Built on the approved v2.1 organic 3D-SDF-with-displacement pipeline, upgraded with:
//   - Full screen-space normal map (NM) + emissive (B=255) output for src/sh.js HD-2D lighting
//   - Fixed one-knee kneel rig, capped-pitch sky_vow with skyward fists, grounded slumped shoved_down
//   - Wooden-sword combat cycles (wood_sword, wood_sword_attack, wood_sword_block, wood_sword_parry — no shield)
//   - Full Prologue cast matching content/scenes/prologue-yard-raid.json & prologue-square.json
//   - Worker-thread baking and a machine-readable clip catalog
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);

// ==================== MATH & COLOR HELPERS ====================
const V = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a + (b - a) * t;
const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const hex = h => [h >> 16, h >> 8 & 255, h & 255];
const R = (...c) => c.map(hex);
const TAU = Math.PI * 2;

// ==================== V2 7-TONE HUE-SHIFTED PALETTES ====================
export const MAT = {
 // Metals
 steel:   { r: R(0x192034,0x2d3752,0x485672,0x6d7d94,0x99a9b6,0xcbd4d3,0xfbf8e6), m: 1, p: 'metal' },
 dsteel:  { r: R(0x111320,0x1f2336,0x33394c,0x4c5364,0x6e7580,0x9ca39d,0xd6d6be), m: 1, p: 'metal' },
 iron:    { r: R(0x120f1a,0x211c2b,0x372f3d,0x55484f,0x7a6861,0xa69079,0xd9c39b), m: 1, p: 'worn' },
 gold:    { r: R(0x3a1c1b,0x66331e,0x965624,0xc5812d,0xe6ae41,0xfada72,0xfff7c8), m: 1 },
 blade:   { r: R(0x25304f,0x43567c,0x7188a5,0xa5bac9,0xd2e1e3,0xf2f8f0,0xffffff), m: 1 },
 mail:    { r: R(0x16192a,0x262d42,0x3c475e,0x576479,0x788695,0x9fabaf,0xcbd2c9), p: 'mail', m: 1 },
 // Cloths & Fabrics
 red:     { r: R(0x2b0d25,0x4e1331,0x7c1b36,0xab2b37,0xd3463b,0xee704b,0xfaa26d), p: 'weave' },
 crimson: { r: R(0x23081a,0x420e24,0x6d1528,0x98202c,0xbb3333,0xdc5743,0xf38962), p: 'weave' },
 blue:    { r: R(0x11153a,0x1b275a,0x27407f,0x3564a4,0x498ec0,0x72b9d3,0xace2e2), p: 'weave' },
 teal:    { r: R(0x0f1f2b,0x1a3742,0x27545a,0x3b7674,0x5a9a8e,0x85bda5,0xbadfc2), p: 'weave' },
 cloth:   { r: R(0x1d192a,0x342b3c,0x51434e,0x74615f,0x9a8476,0xc0a98f,0xdfd0ae), p: 'weave' },
 linen:   { r: R(0x2d2433,0x4e414e,0x75656a,0x9d8d86,0xc5b5a3,0xe2d6be,0xf8f1dd), p: 'weave' },
 ochre:   { r: R(0x2b191d,0x4d2e23,0x754b2a,0x9f6e34,0xc59546,0xe2bc67,0xf6e198), p: 'weave' },
 plum:    { r: R(0x211128,0x3b1e43,0x5b2f60,0x7e477b,0xa36796,0xc78eb3,0xe6bcd2), p: 'weave' },
 slate:   { r: R(0x171a28,0x282f43,0x3e4a60,0x5a6980,0x7a8ba0,0xa1b1bd,0xcdd8df), p: 'weave' },
 olive:   { r: R(0x16181d,0x282a2a,0x403f34,0x5e5940,0x817751,0xa79a69,0xcfc28f), p: 'weave' },
 rag:     { r: R(0x1b1423,0x30222f,0x4b343b,0x6a4c46,0x8a6854,0xa78869,0xc6ab83), p: 'worn' },
 // Leather, Wood, Stone, Organic
 leather: { r: R(0x1f121e,0x3a2027,0x5b3430,0x804e3b,0xa66f4b,0xc99562,0xe6be87), p: 'leather' },
 dleather:{ r: R(0x130c16,0x24151c,0x3a2123,0x54322b,0x704737,0x8f6249,0xb08463), p: 'leather' },
 bark:    { r: R(0x191118,0x2d2023,0x46332e,0x614b3c,0x806750,0xa0886b,0xc1ab8b), p: 'wood' },
 wood:    { r: R(0x23151c,0x402725,0x633e30,0x895a3d,0xae7c50,0xcfa16e,0xeac694), p: 'wood' },
 basalt:  { r: R(0x11121c,0x1f212f,0x323646,0x4a4f62,0x686e80,0x8c92a2,0xb6bac7), p: 'worn' },
 bone:    { r: R(0x2d2132,0x51404a,0x7d6761,0xa7917c,0xcbb899,0xe7dab8,0xfcf6dc), p: 'worn' },
 fur:     { r: R(0x161725,0x272a3c,0x3f4458,0x5e6578,0x838b96,0xadb3b4,0xdedfd2), p: 'fur' },
 furd:    { r: R(0x0f0f19,0x191a2a,0x282b3c,0x3c4152,0x565c6d,0x757b88,0x9ba0a6), p: 'fur' },
 horse:   { r: R(0x1c0f18,0x341b21,0x542c28,0x774334,0x9b6043,0xbe835b,0xdca97d), p: 'fur' },
 dark:    { r: R(0x07060e,0x0c0b16,0x12111f,0x191728,0x221f33,0x2d2940,0x3c3750) },
 // Skin tones + Warm Blush + Lips
 skin:      { r: R(0x4a2030,0x7d3d3f,0xb36652,0xdb926f,0xf2b98e,0xfcd7ac,0xfff2d2) },
 skin_blush:{ r: R(0x521d2d,0x86363d,0xba5750,0xe07e6c,0xf3a38a,0xfcc4a6,0xffe4c6) },
 skin_tan:  { r: R(0x3a1924,0x632e30,0x924d3e,0xbc7355,0xdc9971,0xf0bc93,0xfcdcc3) },
 skin_tan_b:{ r: R(0x421824,0x6e2a2e,0x9e453c,0xc56652,0xe18a6d,0xf2ad8d,0xfcd0b4) },
 lip:       { r: R(0x3e1524,0x662332,0x923842,0xb85256,0xd67472,0xeb9b94,0xf8c4bc), f: 1 },
 // Hair ramps
 hair:      { r: R(0x3b2440,0x66415c,0x9c727a,0xc9a89d,0xe6d0bb,0xf7ead6,0xffffff), p: 'hair' },
 hair_dark: { r: R(0x0c0a15,0x191627,0x2a253b,0x3f3851,0x5a526b,0x7b738a,0xa49eae), p: 'hair' },
 hair_brown:{ r: R(0x1f101a,0x3b2025,0x5c342e,0x7e4d39,0xa16c4b,0xc29067,0xe0b98e), p: 'hair' },
 hair_grey: { r: R(0x242636,0x414558,0x63697d,0x8990a2,0xb0b7c4,0xd5dae1,0xf4f6f7), p: 'hair' },
 // Expressive Face Feature Materials (high priority in 2x2 subsample resolve!)
 sclera:    { r: R(0x7e7a8c,0xa39fae,0xc6c3ce,0xdfe0e6,0xf0f1f4,0xfafafa,0xffffff), f: 2 },
 eyelash:   { r: R(0x0b0814,0x120d1e,0x1a1328,0x221933,0x2b203e,0x36284a,0x43335a), f: 3 },
 iris_blue: { r: R(0x12224d,0x1b3a78,0x2659a4,0x397ec9,0x5ba8e4,0x8ed1f5,0xd2f2ff), f: 3 },
 iris_hazel:{ r: R(0x1f140d,0x3c2614,0x5e3f1d,0x845c2a,0xaa7e3d,0xcda55b,0xebd08a), f: 3 },
 iris_grey: { r: R(0x1b2230,0x2f3b4f,0x475770,0x657892,0x899cb4,0xb4c4d6,0xe0e9f2), f: 3 },
 iris_amber:{ r: R(0x32140a,0x5c2710,0x8c4218,0xbe6422,0xe48d32,0xf8bc56,0xffe494), f: 3 },
 // Emissives (a=255 in tPal => c = a * 2.4 in src/sh.js)
 eye:       { r: R(0xffb03a,0xffb03a,0xffb03a,0xffc85a,0xffe08a,0xfff0b0,0xffffff), e: 1, f: 3 },
 eyer:      { r: R(0xff4222,0xff4a26,0xff5d2c,0xff7d3c,0xffa45c,0xffd28c,0xffffff), e: 1, f: 3 },
};

// Priority RGB colors for palette finalizer so eyes/brows/blush/lips stay razor-crisp inside 256 slots
function getProtectedColors() {
 const keep = [];
 for (const key of ['sclera', 'eyelash', 'iris_blue', 'iris_hazel', 'iris_grey', 'iris_amber', 'lip', 'skin', 'skin_blush']) {
  for (const rgb of MAT[key].r) keep.push(rgb);
 }
 return keep;
}

class Body {
 constructor(yaw) {
  this.p = [];
  this.c = Math.cos(yaw);
  this.s = Math.sin(yaw);
  this.xf = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), V(0, 0, 0)];
 }
 R(v) {
  const x = this.xf;
  const u = [
   x[0][0] * v[0] + x[1][0] * v[1] + x[2][0] * v[2],
   x[0][1] * v[0] + x[1][1] * v[1] + x[2][1] * v[2],
   x[0][2] * v[0] + x[1][2] * v[1] + x[2][2] * v[2],
  ];
  return [u[0] * this.c - u[2] * this.s, u[1], u[0] * this.s + u[2] * this.c];
 }
 P(v) {
  const o = this.xf[3];
  const u = this.R(v);
  return [u[0] + o[0] * this.c, u[1] + o[1], u[2] + o[0] * this.s];
 }
 cone(g, m, a, b, r1, r2 = r1, o = {}) { this.p.push({ t: 0, g, m, a: this.P(a), b: this.P(b), r1, r2, ...o }); }
 ell(g, m, c, r, F, o = {}) { this.p.push({ t: 1, g, m, a: this.P(c), B: F.map(v => this.R(v)), r, ...o }); }
 box(g, m, c, r, F, rd = 0.6, o = {}) { this.p.push({ t: 2, g, m, a: this.P(c), B: F.map(v => this.R(v)), r, rd, ...o }); }
}

// 3D Organic Surface Displacement directly in SDF distance (zero bare primitives)
function dispVal(kind, u, v, w, x, y, z) {
 if (kind === 1) { // Cloth drapery folds
  const a = Math.atan2(w, u);
  return (Math.sin(a * 6 + v * 0.16) * 0.34 + Math.sin(a * 11 - v * 0.11 + 1.3) * 0.18 + Math.cos(v * 0.55) * 0.08);
 }
 if (kind === 2) { // Craggy basalt
  const f1 = Math.abs(Math.sin(x * 0.24 + y * 0.17 - z * 0.21));
  const f2 = Math.abs(Math.sin(x * 0.47 - y * 0.39 + z * 0.33 + 1.7));
  const f3 = Math.sin(x * 0.13 + z * 0.15) * Math.cos(y * 0.19);
  return (f1 * 0.95 + f2 * 0.48 + f3 * 0.42) - 0.75;
 }
 if (kind === 3) { // Bark / wood grain
  const a = Math.atan2(w, u);
  return Math.sin(a * 7 + v * 0.34) * 0.38 + Math.sin(a * 13 - v * 0.22) * 0.18;
 }
 if (kind === 4) { // Shaggy fur / hide tufts
  return Math.sin(x * 0.65 + y * 0.42) * 0.26 + Math.cos(z * 0.72 - y * 0.58) * 0.22;
 }
 if (kind === 5) { // Flowing hair locks
  const a = Math.atan2(w, u);
  return Math.sin(a * 10 + v * 0.14) * 0.24 + Math.sin(a * 19 - v * 0.09) * 0.11;
 }
 if (kind === 6) { // Fluted hammered armor
  return Math.sin(w * 0.55) * 0.14 + Math.sin(u * 0.42 + v * 0.45) * 0.08;
 }
 if (kind === 8) { // Recessed eye-socket + cheek anatomy relief
  const az = Math.abs(w) - 2.25;
  const ey = v - 0.35;
  const sock = Math.exp(-(az * az * 0.55 + ey * ey * 0.65)) * (u > 1.8 ? 0.55 : 0);
  const cheek = Math.exp(-((Math.abs(w) - 3.1) ** 2 * 0.32 + (v + 1.7) ** 2 * 0.45)) * (u > 1.6 ? -0.26 : 0);
  return sock + cheek;
 }
 return 0;
}

const DISP_ID = { fold: 1, rock: 2, bark: 3, fur: 4, hair: 5, armor: 6, face: 8 };

function evalD(P, x, y, z, K, out) {
 let best = 1e9, bm = null, cur = null, cd = 1e9, cb = 1e9, cp = null;
 for (let i = 0; i < P.length; i++) {
  const p = P[i]; let d, u = 0, v = 0, w = 0;
  let X = x - p.a[0], Y = y - p.a[1], Z = z - p.a[2];
  if (p.t === 0) {
   const bx = p.bx, by = p.by, bz = p.bz;
   let t = (X * bx + Y * by + Z * bz) * p.il; t = t < 0 ? 0 : t > 1 ? 1 : t;
   const rx = X - bx * t, ry = Y - by * t, rz = Z - bz * t;
   d = Math.sqrt(rx * rx + ry * ry + rz * rz) - (p.r1 + (p.r2 - p.r1) * t);
   if (p.dp) { u = rx; v = t * 20; w = rz; }
  } else {
   const B = p.B, r = p.r;
   u = X * B[0][0] + Y * B[0][1] + Z * B[0][2];
   v = X * B[1][0] + Y * B[1][1] + Z * B[1][2];
   w = X * B[2][0] + Y * B[2][1] + Z * B[2][2];
   if (p.t === 1) {
    const a = u / r[0], b = v / r[1], c = w / r[2];
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const k1 = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (c / r[2]) ** 2);
    d = k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
   } else {
    const tap = p.taper ? 1 - p.taper * clamp((u / r[0] + 1) * 0.5, 0, 1) : 1;
    const a = Math.abs(u) - r[0] + p.rd, b = Math.abs(v) - r[1] * tap + p.rd, c = Math.abs(w) - r[2] * tap + p.rd;
    const A = a > 0 ? a : 0, Bb = b > 0 ? b : 0, C = c > 0 ? c : 0;
    d = Math.sqrt(A * A + Bb * Bb + C * C) + Math.min(Math.max(a, b, c), 0) - p.rd;
   }
  }
  if (p.dp && d < 3.2) d += dispVal(p.dp, u, v, w, x, y, z) * (p.da || 1);
  if (p.g !== cur) { if (cd < best) { best = cd; bm = cp; } cur = p.g; cd = d; cb = d; cp = p; }
  else {
   const k = p.k;
   const h = Math.max(k - Math.abs(cd - d), 0) / k;
   cd = Math.min(cd, d) - h * h * k * 0.25;
   if (d < cb) { cb = d; cp = p; }
  }
 }
 if (cd < best) { best = cd; bm = cp; }
 out.p = bm;
 return best;
}

const PIT = 0.38, cp = Math.cos(PIT), sp = Math.sin(PIT);
const L = nrm([-0.32, 0.78, 0.54]);
const RIM = nrm([0.55, 0.35, -0.75]);

// Production v2 renderer outputting BOTH crisp Hi-Bit Albedo (A) and Screen-Space Normals + Emissive (NM)
export function render(P0, W, H, ox, oy, K = 2.1, Zm = 1.45) {
 const Z3 = [0, 0, 0];
 const P = P0.map(p => ({
  t: p.t, g: p.g, m: p.m, a: p.a, b: p.b || Z3, r1: p.r1 || 0, r2: p.r2 || 0, B: p.B || null, r: p.r || Z3,
  rd: p.rd || 0, taper: p.taper || 0, tx: p.tx || null, k: p.k || K,
  dp: p.disp ? (DISP_ID[p.disp] || 0) : 0, da: p.da || 1,
  bx: 0, by: 0, bz: 0, il: 0, cx: 0, cy: 0, cr: 0,
 }));
 let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
 for (const p of P) {
  const c = p.t === 0 ? mul(add(p.a, p.b), 0.5) : p.a;
  p.cx = c[0]; p.cy = c[1] * cp - c[2] * sp;
  p.cr = (p.t === 0 ? len(sub(p.a, p.b)) * 0.5 + Math.max(p.r1, p.r2) : p.t === 1 ? Math.max(p.r[0], p.r[1], p.r[2]) : len(p.r)) + (p.dp ? 2.2 : 0);
  minX = Math.min(minX, p.cx - p.cr - 3); maxX = Math.max(maxX, p.cx + p.cr + 3);
  minY = Math.min(minY, p.cy - p.cr - 3); maxY = Math.max(maxY, p.cy + p.cr + 3);
  if (p.t === 0) {
   p.bx = p.b[0] - p.a[0]; p.by = p.b[1] - p.a[1]; p.bz = p.b[2] - p.a[2];
   p.il = 1 / (p.bx * p.bx + p.by * p.by + p.bz * p.bz + 1e-9);
  }
 }
 const S = 2, w = W * S, h = H * S;
 const dep = new Float32Array(w * h).fill(1e9);
 const N = new Float32Array(w * h * 3);
 const tone = new Float32Array(w * h);
 const mt = new Array(w * h);
 const pcx = new Int16Array(w * h), pcy = new Int16Array(w * h);
 const grp = new Array(w * h);

 const ix0 = Math.max(0, Math.floor((ox + minX * Zm) * S) - 2);
 const ix1 = Math.min(w - 1, Math.ceil((ox + maxX * Zm) * S) + 2);
 const iy0 = Math.max(0, Math.floor((oy - maxY * Zm) * S) - 2);
 const iy1 = Math.min(h - 1, Math.ceil((oy - minY * Zm) * S) + 2);
 const o = {}, oo = {};

 for (let j = iy0; j <= iy1; j++) {
  const sy = (oy - (j + 0.5) / S) / Zm;
  for (let i = ix0; i <= ix1; i++) {
   const sx = ((i + 0.5) / S - ox) / Zm;
   const Q = []; let any = 0;
   for (let c = 0; c < P.length; c++) {
    const p = P[c], dx = sx - p.cx, dy = sy - p.cy, d2 = dx * dx + dy * dy;
    const rad = p.cr + 4.5;
    if (d2 < rad * rad) { Q.push(p); if (d2 < (p.cr + 1.1) * (p.cr + 1.1)) any = 1; }
   }
   if (!any) continue;
   const bx = sx, by = sy * cp + 125 * sp, bz = -sy * sp + 125 * cp;
   let t = 0, hit = 0;
   for (let n = 0; n < 52; n++) {
    const d = evalD(Q, bx, by - sp * t, bz - cp * t, K, o);
    if (d < 0.035) { hit = 1; break; }
    t += d * 0.86;
    if (t > 270) break;
   }
   if (!hit) continue;
   const q = j * w + i, x = bx, y = by - sp * t, z = bz - cp * t;
   evalD(Q, x, y, z, K, o); const pr = o.p;
   const e = 0.22;
   const n = nrm([
    evalD(Q, x + e, y, z, K, oo) - evalD(Q, x - e, y, z, K, oo),
    evalD(Q, x, y + e, z, K, oo) - evalD(Q, x, y - e, z, K, oo),
    evalD(Q, x, y, z + e, K, oo) - evalD(Q, x, y, z - e, K, oo),
   ]);
   let ao = 0;
   for (const s of [1.4, 3.2, 6.5]) ao += Math.max(0, s - evalD(Q, x + n[0] * s, y + n[1] * s, z + n[2] * s, K, oo)) / s;
   ao = 1 - Math.min(1, ao * 0.34);
   let sh = 1;
   for (let s = 1.8, k = 0; k < 6; k++) {
    const d = evalD(P, x + L[0] * s, y + L[1] * s, z + L[2] * s, K, oo);
    sh = Math.min(sh, Math.max(0, 0.35 + d / s * 3.4));
    s += Math.max(2.6, d); if (s > 34) break;
   }
   let m = MAT[pr.m], mn = pr.m;
   const df = Math.max(0, dot(n, L));
   const rim = Math.pow(Math.max(0, dot(n, RIM)), 2.6) * 0.14;
   let v = 0.14 + 0.60 * df * (0.46 + 0.54 * sh) + 0.19 * (n[1] * 0.5 + 0.5) + rim;
   v *= 0.45 + 0.55 * ao;
   if (pr.tx) {
    const X = [x - pr.a[0], y - pr.a[1], z - pr.a[2]];
    const lc = pr.t ? [dot(X, pr.B[0]), dot(X, pr.B[1]), dot(X, pr.B[2])] : [(X[0] * pr.bx + X[1] * pr.by + X[2] * pr.bz) * pr.il, 0, 0];
    const r = pr.tx(lc, n, [x, y, z]);
    if (r) {
     if (r.kill) continue;
     if (r.m) { mn = r.m; m = MAT[mn]; }
     if (r.v) v += r.v;
     if (r.abs !== undefined) v = r.abs;
    }
   }
   if (m.m) {
    const hv = nrm(add(L, [0, sp, cp]));
    v = v * 0.90 + Math.pow(Math.max(0, dot(n, hv)), 18) * 0.62 - (1 - df) * 0.06;
   }
   tone[q] = v; mt[q] = mn; grp[q] = pr.g;
   pcx[q] = Math.round(ox + pr.cx * Zm); pcy[q] = Math.round(oy - pr.cy * Zm);
   dep[q] = t;
   N[q * 3] = n[0];
   N[q * 3 + 1] = n[1] * cp - n[2] * sp;
   N[q * 3 + 2] = n[1] * sp + n[2] * cp;
  }
 }

 const A = new Uint8ClampedArray(W * H * 4);
 const NM = new Uint8ClampedArray(W * H * 4);
 const D = new Float32Array(W * H).fill(1e9);
 const TI = new Int8Array(W * H).fill(-1);
 const MM = new Array(W * H);
 const GG = new Array(W * H);
 const nn = new Float32Array(W * H * 3);

 for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const c = {}; let k = 0;
  for (let a = 0; a < 4; a++) {
   const q = (y * S + (a >> 1)) * w + x * S + (a & 1);
   if (mt[q]) {
    k++;
    const mat = MAT[mt[q]];
    const wgt = mat.f ? (1 + mat.f * 1.45) : (mat.e ? 2.6 : 1);
    c[mt[q]] = (c[mt[q]] || 0) + wgt;
   }
  }
  if (k < 2) continue;
  let bestM = null, bestW = -1;
  for (const key in c) if (c[key] > bestW) { bestW = c[key]; bestM = key; }
  let v = 0, kk = 0, ax = 0, ay = 0, dd = 1e9, gg = null;
  const nv = [0, 0, 0];
  for (let a = 0; a < 4; a++) {
   const q = (y * S + (a >> 1)) * w + x * S + (a & 1);
   if (mt[q] === bestM) {
    v += tone[q]; ax = x - pcx[q] + 400; ay = y - pcy[q] + 400; kk++;
    if (dep[q] < dd) { dd = dep[q]; gg = grp[q]; }
    nv[0] += N[q * 3]; nv[1] += N[q * 3 + 1]; nv[2] += N[q * 3 + 2];
   }
  }
  v /= kk;
  const mm = MAT[bestM];
  if (mm.p === 'mail') v += ((ax + (ay >> 1)) & 1) ? 0.075 : -0.075;
  else if (mm.p === 'weave') v += (((ax ^ ay) & 1) ? 0.028 : -0.028) + (hash(ax >> 2, ay >> 2) - 0.5) * 0.045;
  else if (mm.p === 'leather') v += (hash(ax >> 1, ay >> 1) - 0.5) * 0.085 + (((ax + ay * 2) % 5 === 0) ? 0.035 : 0);
  else if (mm.p === 'worn') v += (hash(ax >> 1, ay >> 1) - 0.5) * 0.145;
  else if (mm.p === 'wood') v += Math.sin(ax * 0.75 + hash(ay >> 2, ax >> 2) * 2) * 0.065;
  else if (mm.p === 'fur') v += (((ax + ay * 3) & 3) === 0 ? 0.075 : ((ax * 2 + ay) & 3) === 1 ? -0.065 : 0);
  else if (mm.p === 'hair') v += Math.sin(ax * 1.4 + ay * 0.35) * 0.055;
  else if (mm.p === 'metal') v += (hash(ax >> 1, ay >> 2) - 0.5) * 0.07;

  const i = y * W + x;
  TI[i] = clamp(Math.floor(v * 7.3), 0, 6);
  MM[i] = bestM; D[i] = dd; GG[i] = gg;
  const nr = nrm(nv);
  nn[i * 3] = nr[0]; nn[i * 3 + 1] = nr[1]; nn[i * 3 + 2] = nr[2];
 }

 // Interior depth contour + layer separation + upper rim glint (skip over delicate face features!)
 const T2 = TI.slice();
 for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  const i = y * W + x; if (TI[i] < 0) continue;
  const mat = MAT[MM[i]];
  if (mat.f || mat.e) continue;
  let md = 0, diffMat = 0;
  for (const j of [i - 1, i + 1, i - W, i + W]) {
   if (TI[j] >= 0) {
    md = Math.max(md, D[i] - D[j]);
    if (GG[j] !== GG[i] && D[i] - D[j] > 0.8) diffMat = 1;
   }
  }
  if (md > 4.2) T2[i] = Math.max(0, TI[i] - 2);
  else if (md > 1.9 || diffMat) T2[i] = Math.max(0, TI[i] - 1);
  else if (TI[i - W] < 0 && TI[i] < 6 && TI[i] > 1) T2[i] = TI[i] + 1;
 }

 // Selective dark hue-shifted outline + screen-space normal map
 for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  let c, nx, ny, em = 0;
  if (TI[i] >= 0) {
   const m = MAT[MM[i]];
   c = m.r[T2[i]];
   nx = nn[i * 3]; ny = nn[i * 3 + 1];
   em = m.e ? 255 : 0;
  } else {
   let s = null;
   for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = x + a, Y = y + b;
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const j = Y * W + X;
    if (TI[j] >= 0 && !MAT[MM[j]].e) { s = j; break; }
   }
   if (s === null) continue;
   const base = MAT[MM[s]].r[0];
   c = [Math.round(base[0] * 0.48), Math.round(base[1] * 0.46), Math.round(base[2] * 0.54)];
   nx = nn[s * 3]; ny = nn[s * 3 + 1];
  }
  A[i * 4] = c[0]; A[i * 4 + 1] = c[1]; A[i * 4 + 2] = c[2]; A[i * 4 + 3] = 255;
  NM[i * 4] = clamp(Math.round(nx * 127 + 128), 0, 255);
  NM[i * 4 + 1] = clamp(Math.round(ny * 127 + 128), 0, 255);
  NM[i * 4 + 2] = em;
  NM[i * 4 + 3] = 255;
 }
 return { A, NM, W, H };
}

// ==================== RIG & KINEMATICS ====================
function ik(a, b, l1, l2, hint) {
 const d = sub(b, a); let D = len(d); const mx = l1 + l2 - 0.05;
 if (D > mx) { b = add(a, mul(d, mx / D)); D = mx; }
 const u = nrm(d);
 const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
 const p = nrm(sub(hint, mul(u, dot(hint, u))));
 return [add(add(a, mul(u, x)), mul(p, h)), b];
}
const rotZ = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
const rotY = (v, a) => [v[0] * Math.cos(a) - v[2] * Math.sin(a), v[1], v[0] * Math.sin(a) + v[2] * Math.cos(a)];

const BASE = {
 hx: 0, hy: 0, lean: 0.06, tw: 0.16, hp: 0,
 fL: [5.5, 0, 0], fR: [-5.5, 0, 0],
 hR: [8.5, -9.5, 9], hL: [7.5, -9.5, -9],
 eR: [-0.55, -0.7, 0.55], eL: [-0.55, -0.7, -0.55],
 w: [0.85, -0.35, 0.3],
 cs: 0, cl: 0, cph: 0, curl: 0, nk: 0,
 rot: 0, ry: 0, gnd: 0, wrap: 0, up: 0,
 kneel: 0, slump: 0, shout: 0, sword: 0, yaw: 0,
};

// ==================== SCULPTED EXPRESSIVE HUMAN HEAD V2.1 ====================
function humanHead(opts = {}) {
 const sk = opts.skin || 'skin';
 const blush = sk === 'skin_tan' ? 'skin_tan_b' : 'skin_blush';
 const lipM = 'lip';
 const hr = opts.hair || 'hair_brown';
 const iris = opts.iris || 'iris_hazel';
 const style = opts.style || 'short';
 const fem = !!opts.fem, child = !!opts.child, elder = !!opts.elder;
 return (b, h, H, s, p) => {
  const expr = p.expr || opts.expr || 'calm';
  const headS = child ? 1.12 : 1.0;
  const S = s * headS;
  const hO = b.P(h(0, 0, 0));
  const hX = b.R(H[0]), hY = b.R(H[1]), hZ = b.R(H[2]);
  const toHead = wp => {
   const dx = wp[0] - hO[0], dy = wp[1] - hO[1], dz = wp[2] - hO[2];
   return [
    (dx * hX[0] + dy * hX[1] + dz * hX[2]) / S,
    (dx * hY[0] + dy * hY[1] + dz * hY[2]) / S,
    (dx * hZ[0] + dy * hZ[1] + dz * hZ[2]) / S,
   ];
  };

  const faceTx = (_lc, _n, wp) => {
   const [x, y, z] = toHead(wp);
   if (x < 1.8) return null;

   const cheekD = Math.hypot(Math.abs(z) - 2.9, y + 1.4);
   let skinMod = null;
   if (cheekD < 1.45 && x > 3.0) skinMod = { m: blush, v: 0.02 };

   const eyeY = 0.55, eyeZ = 2.25;
   for (const sd of [1, -1]) {
    const dz = z - sd * eyeZ;
    const dy = y - eyeY;
    let browTilt = 0, browOff = 0;
    if (expr === 'rage' || p.shout > 0.5) { browTilt = -0.44 * sd; browOff = -0.18; }
    else if (expr === 'grief') { browTilt = 0.40 * sd; browOff = 0.22; }
    else if (expr === 'focus') { browTilt = -0.26 * sd; browOff = -0.12; }
    else if (expr === 'shock') { browTilt = 0.16 * sd; browOff = 0.42; }
    else if (fem) { browTilt = 0.07 * sd; browOff = 0.12; }
    const by = dy - (1.75 + browOff) + dz * browTilt;
    const browThick = elder ? 0.55 : fem ? 0.34 : 0.44;
    if (Math.abs(dz) < 1.48 && Math.abs(by) < browThick && x > 2.8) {
     return { m: hr, v: hr === 'hair' || hr === 'hair_grey' ? -0.28 : -0.22 };
    }

    const openH = (expr === 'shock' ? 1.08 : expr === 'grief' ? 0.72 : expr === 'focus' ? 0.78 : fem ? 0.94 : 0.85);
    const ex = dz / 1.32, ey = dy / openH;
    const eDist = ex * ex + ey * ey;
    if (eDist < 1.14 && x > 3.1) {
     if (dy > openH * 0.40 && ey < 1.14) return { m: 'eyelash', abs: 0.14 };
     if (dy < -openH * 0.72) return { m: sk, v: -0.20 };
     const gazeZ = sd * eyeZ + 0.08 * sd;
     const idz = z - gazeZ, idy = y - (eyeY - (expr === 'grief' ? 0.14 : 0));
     const irD = Math.hypot(idz, idy);
     if (Math.hypot(idz + 0.26, idy - 0.26) < 0.25) return { m: 'sclera', abs: 0.98 };
     if (irD < 0.44) return { m: 'eyelash', abs: 0.08 };
     if (irD < 0.86) return { m: iris, abs: 0.58 + (idy < 0 ? 0.16 : 0) };
     return { m: 'sclera', abs: 0.72 - Math.abs(ex) * 0.12 };
    }
   }

   if (Math.abs(z) < 0.85 && y < -1.15 && y > -1.85 && x > 4.2) return { m: sk, v: -0.22 };

   if (elder && x > 3.0) {
    if (y > 2.6 && y < 3.1 && Math.abs(z) < 2.5) return { m: sk, v: -0.14 };
    if (Math.abs(Math.abs(z) - 1.9) < 0.32 && y < -1.4 && y > -2.8) return { m: sk, v: -0.16 };
   }

   if (opts.scar && Math.abs((z - 2.2) + (y - 0.1) * 0.45) < 0.24 && y < 2.6 && y > -2.2 && x > 3.0) {
    return { m: lipM, v: -0.10 };
   }

   if (p.shout > 0.5 || expr === 'rage') {
    const md = Math.hypot(z / 1.55, (y + 2.95) / 1.25);
    if (md < 1.0 && x > 2.8) {
     if (y > -2.25) return { m: 'sclera', abs: 0.78 };
     if (y < -3.65) return { m: lipM, abs: 0.40 };
     return { m: 'dark', abs: 0.06 };
    }
    if (md < 1.18 && x > 2.8) return { m: lipM, v: -0.14 };
   } else if (expr === 'shock') {
    const md = Math.hypot(z / 0.95, (y + 2.95) / 0.95);
    if (md < 1.0 && x > 2.8) return { m: 'dark', abs: 0.10 };
    if (md < 1.22 && x > 2.8) return { m: lipM, v: -0.10 };
   } else if (expr === 'grief') {
    const my = y + 2.95 + Math.abs(z) * 0.24;
    if (Math.abs(z) < 1.35 && Math.abs(my) < 0.38 && x > 2.8) return { m: lipM, v: -0.20 };
   } else {
    const smile = (expr === 'smile' || fem || child) ? -0.14 : expr === 'focus' ? 0.06 : 0;
    const my = y + 2.85 + z * z * smile;
    if (Math.abs(z) < (fem ? 1.25 : 1.45) && x > 2.8) {
     if (my > 0.02 && my < 0.38) return { m: lipM, v: -0.16 };
     if (my > -0.36 && my <= 0.02) return { m: lipM, v: 0.04 };
     if (my > -0.75 && my <= -0.36 && Math.abs(z) < 0.75) return { m: sk, v: -0.16 };
    }
   }
   return skinMod;
  };

  const jawW = (fem ? 4.1 : child ? 4.4 : 4.8) * S;
  b.ell('fc', sk, h(0.6, 0.8, 0), [5.6 * S, 6.0 * S, 5.4 * S], H, { k: 2.2 * S, disp: 'face', da: 0.75, tx: faceTx });
  b.ell('fc', sk, h(1.3, -2.8, 0), [4.6 * S, 3.8 * S, jawW], H, { k: 2.4 * S, tx: faceTx });
  b.ell('fc', sk, h(2.2, -4.7, 0), [2.6 * S, 1.9 * S, 2.3 * S], H, { k: 1.8 * S });
  b.cone('fc', sk, h(4.4, 2.1, -2.8), h(4.4, 2.1, 2.8), 1.05 * S, 1.05 * S, { k: 1.7 * S, tx: faceTx });
  b.cone('fc', sk, h(5.0, 0.5, 0), h(6.4, -1.0, 0), 0.95 * S, 0.80 * S, { k: 1.2 * S });
  for (const sd of [1, -1]) b.ell('fc', sk, h(-0.6, -0.2, sd * 5.3), [1.1 * S, 1.9 * S, 1.0 * S], H, { k: 0.9 * S });

  if (style === 'short') {
   b.ell('hr', hr, h(-1.1, 2.9, 0), [6.3 * S, 5.2 * S, 6.0 * S], H, { k: 1.8 * S, disp: 'hair', da: 1.0 });
   for (let i = 0; i < 9; i++) {
    const u = i / 8 * 2 - 1, z = u * 5.2;
    b.cone('hr', hr, h(1.6, 6.6, z * 0.62), h(5.4 - Math.abs(u) * 2.1, 2.9 + hash(i, 4) * 1.6, z * 0.96), 1.55 * S, 0.52 * S, { k: 0.9 * S, disp: 'hair', da: 0.7 });
   }
   for (const sd of [1, -1]) b.cone('hr', hr, h(-0.4, 3.2, sd * 5.0), h(0.7, -1.6, sd * 5.3), 1.5 * S, 0.65 * S, { k: 1.1 * S });
  } else if (style === 'kael') {
   b.ell('hr', hr, h(-1.1, 2.8, 0), [6.5 * S, 5.4 * S, 6.2 * S], H, { k: 1.8 * S, disp: 'hair', da: 1.1 });
   for (let i = 0; i < 10; i++) {
    const u = i / 9 * 2 - 1, z = u * 5.4;
    const sweep = p.shout > 0.5 ? -1.4 : 0;
    b.cone('hr', hr, h(1.8 + sweep, 6.8, z * 0.60), h(5.7 - Math.abs(u) * 2.2 + sweep, 2.4 + hash(i, 4) * 1.6, z * 1.0), 1.55 * S, 0.50 * S, { k: 0.9 * S, disp: 'hair', da: 0.7 });
   }
   for (let i = 0; i < 7; i++) {
    const u = i / 6 * 2 - 1;
    b.cone('hr', hr, h(-3.8, 3.6, u * 4.6), h(-5.8 + Math.abs(u) * 0.8, -4.2 + hash(i, 8) * 1.5, u * 5.4), 1.8 * S, 0.65 * S, { k: 1.1 * S, disp: 'hair', da: 0.7 });
   }
   for (const sd of [1, -1]) b.cone('hr', hr, h(1.6, 4.2, sd * 4.6), h(2.5, -2.6, sd * 5.2), 1.2 * S, 0.45 * S, { k: 0.8 * S });
  } else if (style === 'long') {
   b.ell('hr', hr, h(-1.2, 2.8, 0), [6.6 * S, 5.6 * S, 6.3 * S], H, { k: 1.8 * S, disp: 'hair', da: 1.1 });
   for (let i = 0; i < 11; i++) {
    const a = -1.65 + i * 0.33;
    b.cone('hr', hr, h(-1.5, 5.2, Math.sin(a) * 5.2), h(-4.6 + Math.cos(a) * 1.4, -10.2 - hash(i, 2) * 2.8, Math.sin(a) * 6.8), 1.9 * S, 0.75 * S, { k: 1.3 * S, disp: 'hair', da: 0.8 });
   }
   for (const sd of [1, -1]) b.cone('hr', hr, h(2.2, 5.2, sd * 3.6), h(3.4, -6.0, sd * 5.6), 1.35 * S, 0.52 * S, { k: 0.9 * S });
   for (let i = 0; i < 6; i++) { const z = -3.8 + i * 1.52; b.cone('hr', hr, h(2.2, 6.4, z * 0.62), h(5.0, 3.2 + hash(i, 5) * 1.0, z * 0.92), 1.25 * S, 0.42 * S, { k: 0.8 * S }); }
  } else if (style === 'bun') {
   b.ell('hr', hr, h(-1.0, 2.9, 0), [6.4 * S, 5.4 * S, 6.1 * S], H, { k: 1.8 * S, disp: 'hair', da: 1.0 });
   b.ell('hr', hr, h(-6.4, 2.4, 0), [3.4 * S, 3.3 * S, 3.4 * S], H, { k: 1.3 * S, disp: 'hair', da: 1.0 });
   b.ell('hrb', opts.band || 'linen', h(-5.2, 2.5, 0), [1.05 * S, 2.7 * S, 2.8 * S], H);
   for (const sd of [1, -1]) b.cone('hr', hr, h(2.0, 4.8, sd * 3.9), h(3.2, -1.5, sd * 5.0), 1.15 * S, 0.42 * S, { k: 0.8 * S });
  } else if (style === 'twintails') {
   b.ell('hr', hr, h(-1.0, 2.9, 0), [6.4 * S, 5.3 * S, 6.1 * S], H, { k: 1.8 * S, disp: 'hair', da: 1.0 });
   for (let i = 0; i < 5; i++) { const z = -3.0 + i * 1.5; b.cone('hr', hr, h(2.2, 6.3, z * 0.58), h(4.9, 3.2, z * 0.88), 1.22 * S, 0.42 * S, { k: 0.8 * S }); }
   for (const z of [1, -1]) {
    b.ell('hrb', 'crimson', h(-2.0, 4.0, z * 5.6), [1.35 * S, 1.55 * S, 1.35 * S], H);
    b.cone('hr', hr, h(-2.0, 3.8, z * 5.6), h(-3.8, -5.2, z * 7.5), 2.0 * S, 0.80 * S, { k: 1.1 * S, disp: 'hair' });
   }
  } else if (style === 'shaved') {
   b.ell('hr', hr, h(-0.9, 3.6, 0), [5.8 * S, 4.1 * S, 5.6 * S], H, { k: 1.6 * S, disp: 'hair', da: 0.6 });
  } else if (style === 'hood') {
   const hc = opts.hood || 'cloth';
   for (let i = 0; i < 7; i++) {
    const a = -1.6 + i * 0.53;
    b.cone('hd', hc, h(-3.2, 7.2, Math.sin(a) * 1.6), h(1.8, 1.2 + Math.cos(a) * 6.8, Math.sin(a) * 7.5), 2.4 * S, 1.8 * S, { k: 2.2 * S, disp: 'fold', da: 0.8 });
   }
   b.ell('hd', hc, h(-2.8, 1.5, 0), [6.5 * S, 8.3 * S, 7.6 * S], H, { k: 2.2 * S, disp: 'fold', da: 1.0 });
   b.cone('hd', hc, h(-4.8, 5.2, 0), h(-12.2, 2.4, 0), 3.5 * S, 1.1 * S, { k: 2.0 * S, disp: 'fold', da: 0.8 });
  }

  if (opts.beard) {
   const long = opts.beard === 'long';
   for (const sd of [1, -1]) {
    b.cone('bd', hr, h(1.3, -0.6, sd * 4.7), h(3.3, -4.1, sd * 3.0), 1.55 * S, 1.75 * S, { k: 1.2 * S, disp: 'hair' });
    b.cone('bd', hr, h(4.5, -2.0, sd * 0.45), h(4.0, -2.8, sd * 2.4), 0.95 * S, 0.65 * S, { k: 0.85 * S });
   }
   b.ell('bd', hr, h(3.4, -4.7, 0), [3.2 * S, long ? 4.2 * S : 2.5 * S, 3.5 * S], H, { k: 1.3 * S, disp: 'hair', da: 1.0 });
   if (long) {
    for (let i = -1; i <= 1; i++) {
     b.cone('bd', hr, h(3.9, -5.2, i * 1.7), h(4.7 - Math.abs(i) * 0.7, -12.5 + Math.abs(i) * 1.8, i * 1.4), 1.95 * S, 0.60 * S, { k: 1.0 * S, disp: 'hair' });
    }
   }
  }
 };
}

// ==================== ORGANIC LAYERED HUMANOID BUILDER V2 (WITH FIXED KNEEL, SLUMP, ROLL) ====================
function buildHuman(C, ps, yaw) {
 const p = { ...BASE, ...ps }, b = new Body(yaw), s = C.s || 1, q = C.bulk || 1, M = C.m, sw = C.shW || 8.2;
 const knl = clamp(p.kneel || 0, 0, 1);
 const slp = clamp(p.slump || 0, 0, 1);

 // Roll transform around body pivot
 if (p.rot) {
  const c = [p.hx, 30 * s], co = Math.cos(p.rot), si = Math.sin(p.rot);
  b.xf = [V(co, si, 0), V(-si, co, 0), V(0, 0, 1), V(c[0] - co * c[0] + si * c[1], c[1] - si * c[0] - co * c[1] + p.ry, 0)];
 }

 const baseHipY = slp > 0 ? mix(23, 8.2, slp) : knl > 0 ? mix(23, 14.2, knl) : 23;
 const hip = V(p.hx, (baseHipY + p.hy) * s, 0);
 const X = rotY(rotZ([1, 0, 0], -p.lean), p.tw), Y = rotZ([0, 1, 0], -p.lean), Z = rotY([0, 0, 1], p.tw), F = [X, Y, Z];
 const at = (o, x, y, z) => add(o, add(add(mul(X, x * s), mul(Y, y * s)), mul(Z, z * s)));
 const ca = p.lean + p.curl, X2 = rotY(rotZ([1, 0, 0], -ca), p.tw), Y2 = rotZ([0, 1, 0], -ca), F2 = [X2, Y2, Z];
 const atc = (o, x, y, z) => add(o, add(add(mul(X2, x * s), mul(Y2, y * s)), mul(Z, z * s)));
 const ch = atc(at(hip, 0, 7, 0), 0, 7, 0), nY = rotZ(Y2, -p.nk), nX = rotZ(X2, -p.nk), NL = C.neck || 16.4;
 const hd = add(atc(ch, 0, 8, 0), add(mul(nX, 1.1 * s), mul(nY, (NL - 8) * s)));

 const ball = mul(add(add(hip, ch), hd), 1 / 3);
 if (p.gnd > 0 || p.wrap > 0) {
  const co = Math.cos(p.rot), si = Math.sin(p.rot), c = [ball[0], ball[1]], w = [mix(c[0], 5 * s, p.gnd), c[1]];
  b.xf = [V(co, si, 0), V(-si, co, 0), V(0, 0, 1), V(w[0] - co * c[0] + si * c[1], w[1] - si * c[0] - co * c[1], 0)];
 }

 const TH = [];
 // Legs: standing IK, true asymmetric one-knee kneel, OR grounded slumped/sprawled legs!
 for (const [sd, f] of [[1, p.fR], [-1, p.fL]]) {
  const h = add(hip, V(0, 0, sd * 4.2 * s * q));
  const ftStand = V(p.hx * 0.4 + f[0] * s, (4 + f[1]) * s, sd * (4.8 + (f[2] || 0)) * s * q);
  let [kn, an] = ik(h, ftStand, 11.5 * s, 11 * s, [1, 0, 0.12 * sd]);
  let toeDir = V(4.4 * s, -1.9 * s, sd * 0.6 * s);

  if (knl > 0.01) {
   // Asymmetric one-knee kneel: right leg (sd=1) planted upright forward; left leg (sd=-1) knee grounded behind!
   let knK, anK, toeK;
   if (sd === 1) {
    const ftF = V((p.hx + 8.6) * s, 4.0 * s, 5.2 * s * q);
    [knK, anK] = ik(h, ftF, 11.5 * s, 11 * s, [1, 0.35, 0.15]);
    toeK = V(4.6 * s, -1.9 * s, 0.5 * s);
   } else {
    knK = V((p.hx - 1.2) * s, 4.4 * s, -4.6 * s * q);
    anK = V((p.hx - 12.0) * s, 3.8 * s, -4.4 * s * q);
    toeK = V(-2.2 * s, -2.0 * s, -0.4 * s);
   }
   kn = mixv(kn, knK, knl);
   an = mixv(an, anK, knl);
   toeDir = mixv(toeDir, toeK, knl);
  } else if (slp > 0.01) {
   // Grounded shoved_down slump: legs visibly splayed forward & bent outside the tunic hem!
   let knS, anS, toeS;
   if (sd === 1) {
    knS = V((p.hx + 9.2) * s, 11.2 * s, 5.8 * s * q);
    anS = V((p.hx + 16.4) * s, 4.0 * s, 6.4 * s * q);
    toeS = V(3.6 * s, 1.4 * s, 0.8 * s);
   } else {
    knS = V((p.hx + 7.0) * s, 9.5 * s, -6.2 * s * q);
    anS = V((p.hx + 12.2) * s, 3.8 * s, -8.2 * s * q);
    toeS = V(3.8 * s, 0.4 * s, -1.2 * s);
   }
   kn = mixv(kn, knS, slp);
   an = mixv(an, anS, slp);
   toeDir = mixv(toeDir, toeS, slp);
  }

  TH.push(nrm(sub(kn, h)));
  const g = 'leg' + sd;
  b.cone(g, M.leg, h, kn, 4.4 * s * q, 3.3 * s * q, { disp: 'fold', da: 0.65 });
  b.cone(g + 'b', M.boot, mixv(kn, an, 0.12), an, 3.2 * s * q, 2.4 * s * q, { disp: C.civil ? 'fold' : 'armor', da: 0.45 });
  b.cone(g + 'cf', M.cuff || M.boot, mixv(kn, an, 0.05), mixv(kn, an, 0.26), 3.85 * s * q, 3.55 * s * q, { k: 0.8 * s });
  b.cone(g + 'f', M.boot, add(an, V(-0.6 * s, -1.4 * s, 0)), add(an, toeDir), 2.4 * s * q, 1.9 * s * q);
  b.cone(g + 'sl', 'dark', add(an, V(-0.8 * s, -2.5 * s, 0)), add(an, add(toeDir, V(0, -0.9 * s, 0))), 1.9 * s * q, 1.6 * s * q);
  if (M.knee) {
   b.ell(g + 'k', M.knee, add(kn, V(1.4 * s, 0, 0)), [2.8 * s * q, 3.3 * s * q, 3.1 * s * q], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], { disp: 'armor', da: 0.8 });
   if (M.trim) b.ell(g + 'kr', M.trim, add(kn, V(1.6 * s, 0, sd * 2.6 * s * q)), [1.3 * s, 1.3 * s, 1.0 * s], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  }
  if (M.trim && !C.civil) b.cone(g + 'c', M.trim, mixv(kn, an, 0.26), mixv(kn, an, 0.35), 3.75 * s * q, 3.65 * s * q);
 }

 // Sculpted Torso with layered garment detail
 const defaultChestTx = l => {
  const x = l[0] / s, y = l[1] / s, z = l[2] / s;
  if (C.civil) {
   if (x > 2.5 && y > 3.2 && Math.abs(z) < (y - 2.5) * 0.78) {
    if (Math.abs(z) < 0.45 && ((Math.floor(y * 2)) & 1)) return { m: 'leather', v: -0.1 };
    return { m: M.under || M.skin, v: -0.06 };
   }
   if (C.vest && x > 1.5) {
    if (Math.abs(z) < 1.35 && y < 4.5) return { m: M.under || M.chest, v: -0.05 };
    if (Math.abs(Math.abs(z) - 1.55) < 0.45 && y < 4.5) return { m: M.buckle || 'leather', v: 0.08 };
    return { m: C.vest };
   }
   if (x > 2.5 && Math.abs(z) < 0.42 && y < 3.5) return { v: -0.16 };
  } else {
   if (x > 3.0 && Math.abs(z) < 0.65) return { v: 0.14 };
   if (x > 2.2 && Math.abs(y - 3.8) < 0.7 && M.trim) return { m: M.trim, v: 0.1 };
   if (x > 2.2 && Math.abs(y + 2.5) < 0.6 && M.trim) return { m: M.trim, v: 0.05 };
  }
  return null;
 };
 const cTx = C.chestTx ? (l => C.chestTx(l.map(v => v / s)) || defaultChestTx(l)) : defaultChestTx;
 b.ell('tor', M.chest, atc(ch, 0.4, -0.4, 0), [6.5 * s * q, 8.2 * s, 7.6 * s * q], F2, { disp: C.civil ? 'fold' : 'armor', da: C.civil ? 0.85 : 0.9, tx: cTx });
 b.ell('tor', M.waist || M.chest, at(hip, 0, 4.5, 0), [5.2 * s * q, 5.8 * s, 5.8 * s * q], F, { disp: 'fold', da: 0.7 });
 b.ell('col', M.collar || (C.civil ? (M.under || M.chest) : M.trim || M.chest), atc(ch, 0.2, 7.2, 0), [4.6 * s * q, 1.9 * s, 5.1 * s * q], F2, { k: 0.8 * s });

 if (C.strap) {
  const stM = C.strap === 1 ? 'leather' : C.strap;
  for (let i = 0; i < 7; i++) {
   const t = i / 6;
   const p1 = atc(ch, mix(4.2, 4.8, Math.sin(t * Math.PI)), mix(6.2, -7.5, t), mix(-5.8 * q, 5.6 * q, t));
   const p2 = atc(ch, mix(4.2, 4.8, Math.sin((t + 0.16) * Math.PI)), mix(6.2, -7.5, Math.min(1, t + 0.16)), mix(-5.8 * q, 5.6 * q, Math.min(1, t + 0.16)));
   b.cone('str', stM, p1, p2, 1.15 * s, 1.15 * s, { k: 0.6 * s });
  }
  b.ell('strb', M.buckle || 'gold', atc(ch, 5.3, 1.2, -0.8), [1.0 * s, 1.3 * s, 1.3 * s], F2);
 }

 if (M.belt) {
  b.ell('belt', M.belt, at(hip, 0, 2.6, 0), [6.2 * s * q, 1.8 * s, 6.8 * s * q], F, {
   tx: l => {
    if (l[0] > 0 && Math.abs(l[2]) < 1.6 * s && Math.abs(l[1]) < 1.2 * s && M.buckle) return { m: M.buckle, v: 0.16 };
    if (Math.abs(l[1]) > 1.1 * s) return { v: -0.18 };
    return null;
   },
  });
  if (C.pouch !== 0) {
   b.box('pch', 'dleather', at(hip, 0.5, 1.2, 7.2 * q), [2.0 * s, 2.6 * s, 1.5 * s], F, 0.8 * s, { disp: 'fold', da: 0.3 });
   b.ell('pchb', M.buckle || 'gold', at(hip, 0.7, 2.0, 8.6 * q), [0.65 * s, 0.75 * s, 0.45 * s], F);
  }
 }

 // Draped pleated skirt / tunic hem (never swallows legs in kneel or slump!)
 if (C.skirt) {
  const sk = C.skirt;
  const cnt = C.dress ? 14 : 12;
  for (let i = 0; i < cnt; i++) {
   const a = (i / cnt) * Math.PI * 2 + 0.15, cx = Math.cos(a), cz = Math.sin(a);
   const l = sk * (0.92 + 0.18 * hash(i, 3));
   const drag = (p.cs || 0) * 0.30 * (1 - cx * 0.3);
   const top = at(hip, cx * 4.5 * q, 2.0, cz * 5.0 * q);
   let bot;
   if (slp > 0.1) {
    // Part front skirt around splayed thighs when slumped in the dirt
    const lenS = Math.min(l, 6.2);
    bot = add(at(hip, cx * 5.8 * q - 1.5 * slp, 0, cz * 6.4 * q), V(cx * 1.4 * s, -lenS * s, 0));
    bot[1] = Math.max(bot[1], 2.2 * s);
   } else if (knl > 0.1) {
    const lenK = Math.min(l, 7.8);
    bot = add(at(hip, cx * 6.4 * q, -0.5, cz * 6.6 * q), V(cx * 2.0 * s, -lenK * s, 0));
    bot[1] = Math.max(bot[1], 3.0 * s);
   } else {
    bot = add(
     at(hip, cx * (C.dress ? 8.8 : 6.9) * q - drag, 0, cz * (C.dress ? 9.2 : 7.2) * q),
     add(
      mul(V(0, 1, 0), (-l * s + Math.abs(p.cs || 0) * 0.05) * (1 - p.wrap)),
      mul(nrm(add(mul(add(TH[0], TH[1]), 0.5), V(0, -0.35, 0))), l * s * 0.9 * p.wrap),
     ),
    );
   }
   b.cone('sk', M.skirt, top, bot, 2.3 * s, C.dress ? 2.0 * s : 1.45 * s, {
    k: 1.4 * s, disp: 'fold', da: 0.65,
    tx: l0 => {
     if (l0[0] > 0.84 && l0[0] < 0.93 && M.skT) return { m: M.skT };
     if (l0[0] > 0.93) return { v: -0.18 };
     return null;
    },
   });
  }
 }

 if (C.apron) {
  for (let i = -2; i <= 2; i++) {
   const z = i * 1.9 * q;
   const top = at(hip, 5.4 * q, 2.2, z);
   const bot = at(hip, 6.4 * q, -10.5 - (i === 0 ? 1.0 : 0), z * 1.12);
   b.cone('ap', M.apron, top, bot, 1.5 * s, 1.35 * s, { k: 1.1 * s, disp: 'fold', da: 0.5, tx: l0 => l0[0] > 0.88 ? { v: -0.16 } : null });
  }
 }

 if (C.scarf) {
  b.ell('scf', M.scarf, atc(ch, 0.2, 6.8, 0), [5.4 * s * q, 2.5 * s, 6.0 * s * q], F2, { k: 1.5 * s, disp: 'fold', da: 1.0 });
  const wv = Math.sin(p.cph || 0) * 1.2;
  const tailEnd = atc(ch, -7.2 - (p.cs || 0) * 0.65 + wv * 0.4, -6.5 + (p.cl || 0) * 0.4, 4.5 * q);
  b.cone('scf2', M.scarf, atc(ch, -3.2, 6.0, 2.8 * q), tailEnd, 2.0 * s, 1.25 * s, { k: 1.3 * s, disp: 'fold', da: 0.75 });
  b.cone('scf3', M.scarf, atc(ch, 3.6, 5.6, 2.2 * q), atc(ch, 5.2, -2.2, 2.8 * q), 1.5 * s, 1.0 * s, { k: 1.2 * s, disp: 'fold', da: 0.6 });
 }

 // Arms with custom elbow hints (eR / eL) for clean sky_vow, block, parry & hand_on_shoulder!
 const hands = [];
 for (const [sd, ho, eh] of [[1, p.hR, p.eR], [-1, p.hL, p.eL]]) {
  const sh = atc(ch, 0, 4.2, sd * sw * q);
  const hint = eh || [-0.55, -0.7, 0.55 * sd];
  const [el, ha] = ik(sh, atc(ch, ...ho), 9.0 * s, 8.8 * s, hint);
  hands.push(ha);
  const g = 'arm' + sd;
  b.cone(g, M.arm, sh, el, 3.0 * s * q, 2.5 * s * q, { disp: C.civil ? 'fold' : 'armor', da: 0.55 });
  if (C.civil && M.forearm !== M.arm) {
   b.cone(g + 'cf', M.arm, mixv(sh, el, 0.78), mixv(el, ha, 0.14), 3.1 * s * q, 2.9 * s * q, { k: 0.7 * s });
  }
  b.cone(g + 'v', M.forearm || M.glove, mixv(el, ha, 0.08), mixv(el, ha, 0.84), 2.6 * s * q, 2.05 * s * q, { disp: C.civil ? null : 'armor', da: 0.4 });
  if (M.cuff || (!C.civil && M.trim)) {
   b.cone(g + 'q', M.cuff || M.trim, mixv(el, ha, 0.64), mixv(el, ha, 0.82), 2.55 * s * q, 2.35 * s * q);
  }
  b.ell(g + 'h', M.hand || M.glove, ha, [2.2 * s * q, 1.9 * s * q, 1.7 * s * q], F2);
  b.cone(g + 'th', M.hand || M.glove, ha, add(ha, V(1.6 * s * q, 1.2 * s * q, -sd * 1.2 * s * q)), 0.95 * s * q, 0.65 * s * q, { k: 0.6 * s });
  if (M.pad) {
   b.ell('pad' + sd, M.pad, atc(sh, 0, 1.6, sd * 0.9), [4.8 * s * q, 3.6 * s * q, 4.5 * s * q], F2, { disp: 'armor', da: 0.9, tx: l => l[1] < -0.5 * s && l[1] > -1.9 * s && M.trim ? { m: M.trim, v: 0.1 } : null });
   if (!C.lightPad) {
    b.ell('pad2' + sd, M.pad, atc(sh, 0, -1.4, sd * 2.0), [4.1 * s * q, 2.5 * s * q, 3.7 * s * q], F2, { disp: 'armor', da: 0.8, tx: l => l[1] < -0.4 * s && M.trim ? { m: M.trim } : null });
    b.ell('pad3' + sd, M.pad, atc(sh, 0, -3.6, sd * 2.4), [3.3 * s * q, 1.8 * s * q, 3.0 * s * q], F2);
   }
  }
 }

 if (M.cape) {
  const n = 11, l0 = C.capeL || 28;
  for (let i = 0; i < n; i++) {
   const u = i / (n - 1) * 2 - 1, l = l0 * (0.86 + 0.26 * hash(i, 7, C.seed || 1));
   const wv = Math.sin(i * 2.1 + (p.cph || 0)) * 1.4;
   const A = atc(ch, -4.8 - 1.1 * (1 - u * u), 4.8, u * 7.6 * q);
   const mid = add(atc(ch, -7.4 - 1.8 * (1 - u * u) - (p.cs || 0) * 0.3 + wv * 0.4, 0, u * 9.5 * q), V(0, -l * 0.45 * s + (p.cl || 0) * 0.25 * s, 0));
   const end = add(atc(ch, -8.6 - 1.4 * (1 - u * u) - (p.cs || 0) * 0.8 + wv, 0, u * 11.4 * q), V(0, (-l * 0.96 + (p.cl || 0)) * s, 0));
   end[1] = Math.max(end[1], 2.0 * s);
   b.cone('cp', M.cape, A, mid, 2.1 * s, 1.8 * s, { k: 1.5 * s, disp: 'fold', da: 0.8 });
   b.cone('cp', M.cape, mid, end, 1.8 * s, 1.15 * s, { k: 1.3 * s, disp: 'fold', da: 0.8, tx: l1 => l1[0] > 0.78 && l1[0] < 0.89 && M.capeT ? { m: M.capeT } : null });
  }
 }
 if (M.mantle) {
  const isFur = M.mantle === 'fur' || M.mantle === 'furd';
  for (let i = 0; i < 13; i++) {
   const a = i / 13 * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
   b.cone('mt', M.mantle, atc(ch, cx * 3.2, 7.8, cz * 3.8), atc(ch, cx * 6.9 * q, 3.2 - (1.8 * hash(i, 9)), cz * 9.4 * q), 2.5 * s, 1.5 * s, { k: 1.7 * s, disp: isFur ? 'fur' : 'fold', da: 0.9 });
  }
  b.ell('brooch', M.buckle || 'gold', atc(ch, 6.8 * q, 4.5, 0), [1.1 * s, 1.6 * s, 1.6 * s], F2);
 }

 const HX = rotZ(nX, -p.hp), HY = rotZ(nY, -p.hp), H = [HX, HY, Z];
 const hat = (x, y, z) => add(hd, add(add(mul(HX, x * s), mul(HY, y * s)), mul(Z, z * s)));
 b.cone('nk', M.neck || M.skin || M.arm, ch, hd, 2.9 * s, 2.7 * s);
 C.head(b, hat, H, s, p);
 C.gear && C.gear(b, hands, p, F2, s, atc, ch, hip, Z);

 // Grounding pass for roll somersault
 if (p.gnd > 0) {
  let lo = 1e9;
  for (const k of b.p) {
   if (/^(cp|sk|hl|bl|gd|pm|pl|sd|scf)/.test(k.g)) continue;
   const e = k.t === 0
    ? Math.min(k.a[1] - k.r1, k.b[1] - k.r2)
    : k.a[1] - Math.hypot(k.r[0] * k.B[0][1], k.r[1] * k.B[1][1], k.r[2] * k.B[2][1]);
   lo = Math.min(lo, e);
  }
  const dy = (-0.7 - lo) * p.gnd + (p.up || 0);
  for (const k of b.p) {
   k.a[1] += dy; if (k.b) k.b[1] += dy;
   if (/^(cp|sk)/.test(k.g)) { k.a[1] = Math.max(k.a[1], 1.6); if (k.b) k.b[1] = Math.max(k.b[1], 1.4); }
  }
 }
 return b.p;
}

// ==================== WEAPONS & SOLDIER HELMETS ====================
const sword = (b, h, w, s, o) => {
 w = nrm(w); const f = nrm(cross(w, Math.abs(w[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1])); const B = [w, f, cross(w, f)]; const L = o.l;
 b.cone('hl', 'dleather', add(h, mul(w, -4.4 * s)), add(h, mul(w, 2.4 * s)), 1.05 * s, 1.0 * s, { tx: l => ((l[0] * 8 | 0) & 1) ? { v: -0.14 } : null });
 b.ell('pm', o.g, add(h, mul(w, -5.4 * s)), [1.6 * s, 1.7 * s, 1.5 * s], B);
 b.cone('gd', o.g, add(add(h, mul(w, 3.1 * s)), mul(f, -o.gw * s)), add(add(h, mul(w, 3.1 * s)), mul(f, o.gw * s)), 1.05 * s, 0.8 * s);
 b.box('bl', o.m, add(h, mul(w, (3.8 + L / 2) * s)), [L / 2 * s, o.bw * s, 0.85 * s], B, 0.4 * s, {
  taper: 0.58, tx: l => Math.abs(l[1]) < 0.48 * s && l[0] < L * 0.18 * s ? { v: -0.26 } : null,
 });
};
const woodSword = (b, h, w, s) => {
 w = nrm(w); const f = nrm(cross(w, Math.abs(w[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1])); const B = [w, f, cross(w, f)];
 b.cone('hl', 'cloth', add(h, mul(w, -4.2 * s)), add(h, mul(w, 2.4 * s)), 1.15 * s, 1.1 * s, { tx: l => ((l[0] * 9 | 0) & 1) ? { m: 'leather' } : null });
 b.cone('gd', 'bark', add(add(h, mul(w, 3.0 * s)), mul(f, -4.8 * s)), add(add(h, mul(w, 3.0 * s)), mul(f, 4.8 * s)), 1.2 * s, 1.0 * s);
 b.box('bl', 'wood', add(h, mul(w, 16.5 * s)), [13.0 * s, 1.9 * s, 0.9 * s], B, 0.4 * s, { taper: 0.35, disp: 'bark', da: 0.35 });
};
const halberd = (b, h, w, s, len0 = 38, pennant = 0) => {
 w = nrm(w); const f = nrm(cross(w, Math.abs(w[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1])); const B = [w, f, cross(w, f)];
 const e = add(h, mul(w, len0 * s));
 b.cone('sp', 'wood', add(h, mul(w, -20 * s)), e, 1.0 * s, 1.0 * s, { tx: l => ((l[0] * 14 | 0) & 1) ? { v: -0.1 } : null });
 b.ell('spb', 'iron', add(h, mul(w, -20 * s)), [1.4 * s, 1.3 * s, 1.3 * s], B);
 b.box('sph', 'blade', add(e, mul(w, 6.5 * s)), [6.8 * s, 2.1 * s, 0.75 * s], B, 0.35 * s, { taper: 0.92 });
 b.box('spa', 'blade', add(add(e, mul(w, -1.5 * s)), mul(f, 3.8 * s)), [4.2 * s, 3.4 * s, 0.6 * s], B, 0.3 * s, { taper: 0.4 });
 b.cone('spk', 'iron', add(e, mul(w, -1.5 * s)), add(add(e, mul(w, -2.2 * s)), mul(f, -5.0 * s)), 1.0 * s, 0.25 * s);
 if (pennant) {
  for (let i = 0; i < 3; i++) {
   const o = add(e, mul(w, (-5.5 - i * 2.2) * s));
   b.cone('pen', 'crimson', o, add(o, mul(f, (-6.5 + i * 0.8) * s)), 1.3 * s, 0.55 * s, { k: 0.9 * s, disp: 'fold', da: 0.4, tx: l => l[0] > 0.75 ? { m: 'gold' } : null });
  }
 }
};

function soldierHead(kind) {
 return (b, h, H, s, p) => {
  if (kind === 'kettle') {
   humanHead({ skin: 'skin', hair: 'hair_brown', iris: 'iris_grey', style: 'shaved', beard: 'short', expr: 'focus' })(b, h, H, s, p);
   b.ell('cf', 'mail', h(-1.6, -2.5, 0), [6.4 * s, 5.6 * s, 6.2 * s], H, { k: 1.2 * s });
   b.ell('hlm', 'dsteel', h(-0.3, 3.6, 0), [7.4 * s, 5.4 * s, 7.0 * s], H, { disp: 'armor', da: 0.8 });
   b.ell('brim', 'dsteel', h(0.2, 1.9, 0), [10.2 * s, 1.4 * s, 9.8 * s], H, { tx: l => Math.hypot(l[0], l[2]) > 8.6 * s ? { m: 'iron', v: 0.12 } : null });
   b.cone('crd', 'iron', h(-5, 6.8, 0), h(5, 6.8, 0), 1.0 * s, 0.9 * s);
  } else if (kind === 'sallet') {
   b.ell('bv', 'dsteel', h(2.0, -3.4, 0), [6.4 * s, 4.2 * s, 6.0 * s], H, { disp: 'armor', da: 0.6 });
   b.ell('hlm', 'steel', h(-0.4, 1.6, 0), [7.8 * s, 7.6 * s, 7.0 * s], H, { disp: 'armor', da: 0.9, tx: l => {
    const x = l[0] / s, y = l[1] / s, z = l[2] / s;
    if (x > 2.5 && y < 0.4 && y > -1.2 && Math.abs(z) < 5.2) return { m: 'dark', abs: 0.06 };
    if (y > 1.0 && y < 2.0 && x > 1) return { m: 'gold', v: 0.12 };
    if (Math.abs(z) < 0.75 && y > 1.8) return { m: 'gold', v: 0.08 };
    return null;
   } });
   b.cone('tl', 'steel', h(-4.2, 0.2, 0), h(-11.4, -3.8, 0), 4.4 * s, 1.4 * s, { k: 1.4 * s, disp: 'armor', da: 0.6 });
  } else if (kind === 'hoodcap') {
   humanHead({ skin: 'skin_tan', hair: 'hair_dark', iris: 'iris_hazel', style: 'shaved', expr: 'focus' })(b, h, H, s, p);
   b.ell('msk', 'crimson', h(2.2, -3.4, 0), [5.8 * s, 3.8 * s, 5.6 * s], H, { disp: 'fold', da: 0.8 });
   b.ell('hlm', 'dsteel', h(-0.6, 3.2, 0), [7.5 * s, 5.8 * s, 6.9 * s], H, { disp: 'armor', da: 0.8, tx: l => l[1] < 0.6 * s && l[1] > -0.5 * s ? { m: 'iron', v: 0.12 } : null });
   b.cone('hd', 'crimson', h(-4, 5, 0), h(-11.5, 1.5, 0), 3.8 * s, 1.2 * s, { k: 1.8 * s, disp: 'fold', da: 0.8 });
  } else if (kind === 'visor') {
   b.ell('hlm', 'dsteel', h(0, 0.6, 0), [8.2 * s, 8.8 * s, 7.5 * s], H, { disp: 'armor', da: 1.0, tx: l => {
    const x = l[0] / s, y = l[1] / s, z = l[2] / s;
    if (x > 2.2 && y < 1.2 && y > -0.6 && Math.abs(z) < 5.4) return Math.abs(Math.abs(z) - 2.4) < 0.95 ? { m: 'eyer' } : { m: 'dark', abs: 0.05 };
    if (x > 2.4 && y < -1.5 && y > -5.6 && Math.abs(((z + 20) % 1.7) - 0.85) < 0.32) return { m: 'dark', abs: 0.08 };
    if (Math.abs(z) < 0.85 && (y > 1.5 || y < -1.0)) return { m: 'gold', v: 0.1 };
    if (y > 1.4 && y < 2.4 && x > 1) return { m: 'gold', v: 0.14 };
    return null;
   } });
   b.cone('cr', 'gold', h(2, 8.4, 0), h(-4, 9.6, 0), 1.3 * s, 0.8 * s);
   b.cone('col', 'dsteel', h(0, -6.4, 0), h(0, -8.2, 0), 6.4 * s, 7.2 * s);
  } else if (kind === 'handler') {
   humanHead({ skin: 'skin_tan', hair: 'hair_dark', iris: 'iris_amber', style: 'shaved', scar: 1, expr: 'rage' })(b, h, H, s, p);
   b.ell('msk', 'dleather', h(2.3, -3.6, 0), [5.8 * s, 3.6 * s, 5.6 * s], H, { disp: 'fold', da: 0.7 });
   b.ell('hlm', 'iron', h(-0.5, 3.5, 0), [7.5 * s, 5.4 * s, 7.1 * s], H, { disp: 'armor', da: 1.0 });
   for (const z of [1, -1]) {
    b.cone('hn' + z, 'bone', h(1, 5.2, z * 4.8), h(3.2, 8.5, z * 7.5), 1.7 * s, 1.0 * s, { k: 0.9 * s });
    b.cone('hn' + z, 'bone', h(3.2, 8.5, z * 7.5), h(5.2, 11.8, z * 6.8), 1.0 * s, 0.3 * s, { k: 0.9 * s });
   }
  } else if (kind === 'captain') {
   b.ell('hlm', 'dsteel', h(0, 0.6, 0), [8.3 * s, 9.0 * s, 7.6 * s], H, { disp: 'armor', da: 1.0, tx: l => {
    const x = l[0] / s, y = l[1] / s, z = l[2] / s;
    if (x > 2.4 && y < 1.3 && y > -0.7 && Math.abs(z) < 5.5) return Math.abs(Math.abs(z) - 2.4) < 0.95 ? { m: 'eye' } : { m: 'dark', abs: 0.05 };
    if (y > 1.5 && y < 2.7 && x > 1) return { m: 'gold', v: 0.16 };
    if (Math.abs(z) < 0.9 && y > 1.8) return { m: 'gold', v: 0.12 };
    if (x > 2.5 && y < -1.8 && y > -5.0 && Math.abs(z) < 3.6 && ((Math.floor(z * 2.5)) & 1)) return { m: 'gold', v: 0.08 };
    return null;
   } });
   b.cone('gor', 'dsteel', h(0, -6.4, 0), h(0, -8.5, 0), 6.4 * s, 7.5 * s, { tx: l => l[0] > 0.75 ? { m: 'gold' } : null });
   const plW = Math.sin(p.cph || 0) * 1.1;
   for (let i = 0; i < 7; i++) {
    b.cone('pl', 'crimson', h(1.8 - i * 1.9, 9.2 - i * 0.25, 0), h(-4.5 - i * 2.6 - (p.cs || 0) * 0.3, 15.5 - i * 2.7 + plW * 0.5, Math.sin(i * 1.2) * 0.9), 2.3 * s - i * 0.15 * s, 0.8 * s, { k: 1.4 * s, disp: 'hair', da: 0.7 });
   }
  }
 };
}

// ==================== PARAMETERIZED ANIMATED WARHORSE CAVALRY V2 ====================
function buildCavalry(ps, yaw) {
 const p = { by: 0, pit: 0, nb: 0, cph: 0, cs: 0, FL: [2, 0], FR: [-2, 0], BL: [-2, 0], BR: [2, 0], ...ps };
 const b = new Body(yaw), s = 0.96, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
 const at = (x, y, z = 0) => [x * s, (34 + p.by + y + x * p.pit * 0.25) * s, z * s];

 const legs = [
  [14, 5.2, p.FR[0], p.FR[1], 0],
  [14, -5.2, p.FL[0], p.FL[1], 0],
  [-15, 5.0, p.BR[0], p.BR[1], 1],
  [-15, -5.0, p.BL[0], p.BL[1], 1],
 ];
 for (const [x, z, fx, fy, bk] of legs) {
  const h = at(x, -5, z), ft = [(x + fx) * s, (3 + fy) * s, z * 1.05 * s];
  const [kn, an] = ik(h, ft, 15 * s, 15 * s, [bk ? -1 : 0.6, 0, 0]);
  b.cone('hl' + x + z, 'horse', h, kn, (bk ? 5.6 : 4.5) * s, 2.6 * s, { disp: 'fur', da: 0.4 });
  b.ell('hk' + x + z, 'horse', kn, [2.8 * s, 2.8 * s, 2.6 * s], I);
  b.cone('hl' + x + z, 'dleather', kn, an, 2.4 * s, 1.8 * s, { k: 1.5 });
  b.ell('hf' + x + z, 'dark', add(an, [1.2 * s, -1.3 * s, 0]), [2.6 * s, 2.1 * s, 2.3 * s], I);
 }
 b.ell('hb', 'horse', at(10, 3), [12.5 * s, 10.2 * s, 8.2 * s], I, { k: 4, disp: 'fur', da: 0.45 });
 b.ell('hb', 'horse', at(-2, 1.5), [13.5 * s, 9.0 * s, 7.6 * s], I, { k: 4, disp: 'fur', da: 0.4 });
 b.ell('hb', 'horse', at(-14, 3), [10.5 * s, 9.8 * s, 8.1 * s], I, { k: 4, disp: 'fur', da: 0.45 });

 for (let i = 0; i < 11; i++) {
  const u = i / 10 * 2 - 1, x0 = u * 17;
  for (const sd of [1, -1]) {
   b.cone('cap', 'crimson', at(x0, 5, sd * 7.6), at(x0 * 1.06 - p.cs * 0.25, -10 - (Math.abs(u) < 0.3 ? 2 : 0), sd * 9.2), 3.2 * s, 2.4 * s, {
    k: 1.8 * s, disp: 'fold', da: 0.85,
    tx: l => l[0] > 0.82 && l[0] < 0.92 ? { m: 'gold', v: 0.12 } : null,
   });
  }
 }
 b.ell('hbr', 'dsteel', at(18, 3, 0), [5.2 * s, 7.2 * s, 8.4 * s], I, { disp: 'armor', da: 0.8, tx: l => Math.abs(l[1]) < 1.0 * s ? { m: 'gold' } : null });

 const hc = at(23 + p.nb * 1.2, 20 + p.nb * 2.2);
 b.cone('hn', 'horse', at(14, 6), hc, 7.8 * s, 4.8 * s, { k: 3.5, disp: 'fur', da: 0.4 });
 for (let i = 0; i < 8; i++) {
  const u = i / 7, o = mixv(at(12, 11), at(20 + p.nb, 24 + p.nb * 1.8), u);
  b.cone('mn', 'hair_dark', o, add(o, [(-5.2 - p.cs * 0.3) * s, (1.6 + Math.sin(p.cph + i) * 0.7) * s, 1.5 * s]), 2.1 * s, 0.6 * s, { k: 1.2, disp: 'hair' });
 }
 b.ell('hh', 'horse', add(hc, [3 * s, -1 * s, 0]), [6.8 * s, 4.8 * s, 4.4 * s], I, { k: 2 });
 b.cone('hh', 'horse', add(hc, [6 * s, -2 * s, 0]), add(hc, [14.5 * s, -7.5 * s, 0]), 3.4 * s, 2.1 * s, { k: 2 });
 b.cone('chm', 'dsteel', add(hc, [2 * s, 2.6 * s, 0]), add(hc, [11.0 * s, -3.6 * s, 0]), 3.1 * s, 1.4 * s, { k: 1.2, disp: 'armor', da: 0.6, tx: l => l[0] > 0.3 && l[0] < 0.45 ? { m: 'gold' } : null });
 for (const z of [3.2, -3.2]) {
  b.ell('hey' + z, 'dark', add(hc, [5.2 * s, 0.4 * s, z * s]), [1.2 * s, 1.0 * s, 0.9 * s], I);
  b.cone('her' + z, 'horse', add(hc, [-0.5 * s, 4.2 * s, z * 0.8 * s]), add(hc, [0.8 * s, 10.0 * s, z * 1.0 * s]), 1.5 * s, 0.4 * s);
 }
 for (let i = 0; i < 4; i++) {
  const tw = Math.sin(p.cph + i) * 1.5;
  b.cone('htl', 'hair_dark', at(-23, 5, (i - 1.5) * 1.1), at(-32 - i * 1.2 - p.cs * 0.7, -13 - i * 1.8 + p.cs * 0.5 + tw, (i - 1.5) * 2.0), 2.3 * s, 0.8 * s, { k: 1.4, disp: 'hair' });
 }

 const rh = at(-2, 15), rc = at(-1, 29), rhd = at(0, 43.5);
 b.ell('rsad', 'dleather', at(-2, 12), [7.5 * s, 3.5 * s, 6.4 * s], I);
 b.ell('rsad2', 'dleather', at(-8, 16), [2.6 * s, 4.0 * s, 5.6 * s], I);
 b.ell('rtor', 'dsteel', rc, [6.8 * s, 8.2 * s, 7.6 * s], I, { disp: 'armor', da: 0.9, tx: l => Math.abs(l[2]) < 1.2 * s && l[0] > 2 * s ? { m: 'crimson' } : null });
 for (const sd of [1, -1]) {
  b.ell('rpad' + sd, 'dsteel', add(rc, [0, 4.2 * s, sd * 8.5 * s]), [4.6 * s, 3.6 * s, 4.4 * s], I, { disp: 'armor', da: 0.8, tx: l => l[1] < -0.6 * s ? { m: 'gold' } : null });
  const l1 = add(rh, [3 * s, -6 * s, sd * 7.5 * s]), l2 = add(l1, [-2 * s, -11 * s, sd * 1 * s]);
  b.cone('rl' + sd, 'mail', add(rh, [0, 0, sd * 5 * s]), l1, 3.5 * s, 2.8 * s);
  b.cone('rl' + sd, 'dsteel', l1, l2, 2.8 * s, 2.2 * s, { disp: 'armor' });
  b.ell('rft' + sd, 'dsteel', add(l2, [2 * s, -1.5 * s, 0]), [2.6 * s, 1.8 * s, 2.0 * s], I);
 }
 const rsh = add(rc, [0, 4 * s, 8.5 * s]), rha = add(rc, [11 * s, -2 * s, 10 * s]);
 b.cone('ra1', 'mail', rsh, rha, 2.8 * s, 2.3 * s); b.ell('rh1', 'dsteel', rha, [2.4 * s, 2.2 * s, 2.2 * s], I);
 const lsh = add(rc, [0, 4 * s, -8.5 * s]), lha = add(rc, [12 * s, -4 * s, -5 * s]);
 b.cone('ra2', 'mail', lsh, lha, 2.8 * s, 2.3 * s);
 b.cone('rein', 'dleather', lha, add(hc, [10.5 * s, -6.0 * s, -2.5 * s]), 0.55 * s, 0.55 * s);
 halberd(b, rha, [0.42, 0.90, 0.06], s, 34, 1);
 soldierHead('captain')(b, (x, y, z) => add(rhd, [x * s, y * s, z * s]), I, s, p);
 for (let i = 0; i < 7; i++) {
  const u = (i / 6) * 2 - 1, wv = Math.sin(p.cph + i) * 1.3;
  b.cone('rcp', 'crimson', add(rc, [-5 * s, 4 * s, u * 6 * s]), add(rc, [(-19 - p.cs * 0.9) * s, (-14 + p.cs * 0.4 + wv) * s, u * 8.5 * s]), 2.2 * s, 1.2 * s, { k: 1.5 * s, disp: 'fold', da: 0.8, tx: l => l[0] > 0.82 ? { m: 'gold' } : null });
 }
 return b.p;
}

// ==================== PARAMETERIZED ANIMATED CINDER HOUND V2 ====================
function buildCinderHound(ps, yaw) {
 const p = { by: 0, pit: 0, cph: 0, FL: [3, 0], FR: [1, 0], BL: [-2, 0], BR: [-3, 0], ...ps };
 const b = new Body(yaw), s = 1.02, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
 const at = (x, y, z = 0) => [x * s, (26 + p.by + y + x * p.pit * 0.2) * s, z * s];

 for (const [x, z, fx, fy, bk] of [[11, 4.8, p.FR[0], p.FR[1], 0], [11, -4.8, p.FL[0], p.FL[1], 0], [-14, 4.5, p.BR[0], p.BR[1], 1], [-14, -4.5, p.BL[0], p.BL[1], 1]]) {
  const h = at(x, -2.5, z), ft = [(x + fx) * s, (3 + fy) * s, z * 1.08 * s];
  const [kn, an] = ik(h, ft, (bk ? 13 : 11.5) * s, (bk ? 13.5 : 11.5) * s, [bk ? -1 : -0.65, 0, 0]);
  b.cone('l' + x + z, 'basalt', h, kn, (bk ? 5.2 : 4.1) * s, 2.2 * s, { disp: 'fur', da: 0.65 });
  b.cone('l' + x + z, 'dark', kn, an, 2.2 * s, 1.6 * s, { k: 1.8, disp: 'fur', da: 0.5 });
  for (let cl = -1; cl <= 1; cl++) b.cone('p' + x + z + cl, 'bone', an, add(an, [4.2 * s, -1.4 * s, cl * 1.3 * s]), 1.2 * s, 0.35 * s);
 }
 const vein = l => {
  const v = Math.sin(l[0] * 0.36 + l[1] * 0.44) + Math.cos(l[2] * 0.48 - l[0] * 0.26);
  if (v > 1.28) return { m: 'eyer' };
  if (v > 1.02) return { m: 'dark', v: -0.2 };
  return null;
 };
 b.ell('bd', 'basalt', at(9, 2), [10.8 * s, 9.2 * s, 7.2 * s], I, { k: 3.6, disp: 'rock', da: 1.05, tx: vein });
 b.ell('bd', 'basalt', at(-3, 0.2), [10.5 * s, 5.8 * s, 5.0 * s], I, { k: 3.6, disp: 'rock', da: 0.95, tx: vein });
 b.ell('bd', 'basalt', at(-13, 1.8), [7.8 * s, 7.4 * s, 6.2 * s], I, { k: 3.6, disp: 'rock', da: 1.0, tx: vein });
 for (let i = 0; i < 10; i++) {
  const a = i / 10 * Math.PI * 2;
  b.cone('rf', 'furd', at(13, 4, Math.sin(a) * 5.5), at(9, 4 + Math.cos(a) * 7.5, Math.sin(a) * 8.2), 2.2 * s, 0.5 * s, { k: 1.2, disp: 'fur', da: 0.8 });
 }
 for (let i = 0; i < 5; i++) for (const sd of [1, -1]) {
  b.cone('rb', 'basalt', at(10 - i * 3.4, 5.5, sd * 5.0), at(9 - i * 3.4, -2.5, sd * 5.6), 1.3 * s, 0.8 * s, { k: 1.2, tx: l => l[0] > 0.45 && l[0] < 0.65 ? { m: 'eyer' } : null });
 }
 for (let i = 0; i < 8; i++) {
  const x = 12 - i * 3.6, h0 = 8.2 - Math.abs(i - 2) * 0.4;
  b.cone('sp' + i, i % 3 === 1 ? 'eyer' : 'bone', at(x, h0 - 1.5, 0), at(x - 5.5, h0 + 6.5 - i * 0.45, 0), 2.1 * s, 0.35 * s, { k: 1.1, disp: 'rock', da: 0.45 });
 }
 const hc = at(21, 12 + Math.sin(p.cph) * 0.8);
 // Fixed audit issue: clean basalt neck without orange collar band
 b.cone('bd', 'basalt', at(13, 4), hc, 6.8 * s, 4.6 * s, { k: 3.5, disp: 'fur', da: 0.85 });
 b.ell('hd', 'bone', add(hc, [2 * s, 1.2 * s, 0]), [7.4 * s, 5.4 * s, 5.6 * s], I, { k: 1.8, disp: 'rock', da: 0.45 });
 b.cone('hd', 'bone', add(hc, [6 * s, 0.5 * s, 0]), add(hc, [14.8 * s, -1.5 * s, 0]), 3.3 * s, 1.8 * s, { k: 1.6 });
 b.cone('jw', 'bone', add(hc, [4 * s, -2.5 * s, 0]), add(hc, [13.2 * s, -5.4 * s, 0]), 2.1 * s, 1.2 * s);
 b.cone('mo', 'eyer', add(hc, [5 * s, -1.8 * s, 0]), add(hc, [11.5 * s, -3.6 * s, 0]), 1.7 * s, 0.9 * s);
 for (const z of [1.6, -1.6]) {
  b.cone('fgu' + z, 'bone', add(hc, [12.2 * s, -1.4 * s, z * s]), add(hc, [12.6 * s, -4.4 * s, z * s]), 0.7 * s, 0.2 * s);
  b.cone('fgl' + z, 'bone', add(hc, [11.2 * s, -4.6 * s, z * 0.8 * s]), add(hc, [11.6 * s, -2.2 * s, z * 0.8 * s]), 0.6 * s, 0.2 * s);
 }
 for (const z of [3.2, -3.2]) {
  b.cone('hrn' + z, 'bone', add(hc, [-0.5 * s, 4.2 * s, z * s]), add(hc, [-9.2 * s, 11.8 * s, z * 1.8 * s]), 1.8 * s, 0.35 * s, { disp: 'bark', da: 0.4 });
  b.ell('sok' + z, 'dark', add(hc, [5.4 * s, 1.8 * s, z * 1.05 * s]), [2.0 * s, 1.5 * s, 1.4 * s], I);
  b.ell('ey' + z, 'eyer', add(hc, [6.2 * s, 1.8 * s, z * 1.12 * s]), [1.3 * s, 0.95 * s, 1.0 * s], I);
 }
 let q0 = at(-19, 3.5);
 for (let i = 0; i < 5; i++) {
  const nxt = add(q0, [-4.8 * s, (2.4 - Math.abs(i - 2) * 0.7 + Math.sin(p.cph + i * 0.9) * 0.8) * s, Math.sin(i * 1.3 + p.cph) * 1.6 * s]);
  b.cone('tl', i >= 3 ? 'eyer' : 'basalt', q0, nxt, (2.5 - i * 0.4) * s, (2.0 - i * 0.35) * s, { k: 1.4, disp: 'fur', da: 0.5 });
  q0 = nxt;
 }
 return b.p;
}

// ==================== PROLOGUE SQUARE GALLOWS SILHOUETTE (SOMBER, ATMOSPHERIC) ====================
function buildGallows7(ps, yaw) {
 // Moody shadowed gallows timber beam + 7 draped dark silhouettes swaying subtly in the cold wind
 const b = new Body(yaw), s = 0.85, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
 const ph = ps.cph || 0;
 // Timber uprights + crossbeam + angled braces (weathered dark wood/bark)
 for (const x of [-44, 44]) {
  b.cone('post' + x, 'bark', [x * s, 0, 0], [x * s, 78 * s, 0], 3.2 * s, 2.8 * s, { disp: 'bark', da: 0.5 });
  b.cone('br' + x, 'bark', [x * s, 60 * s, 0], [(x - Math.sign(x) * 12) * s, 74 * s, 0], 1.8 * s, 1.6 * s);
 }
 b.cone('beam', 'bark', [-50 * s, 76 * s, 0], [50 * s, 76 * s, 0], 3.0 * s, 3.0 * s, { disp: 'bark', da: 0.5 });
 // 7 somber dark-cloaked silhouettes (varied heights: 5 adults/teens + 2 smaller)
 const heights = [0.95, 0.86, 0.90, 0.88, 0.84, 0.72, 0.68];
 for (let i = 0; i < 7; i++) {
  const x0 = (-33 + i * 11) * s;
  const sc = heights[i] * s;
  const sw = Math.sin(ph + i * 0.9) * 1.4 * s;
  const topY = 74 * s, ropeEnd = (62 - (1 - heights[i]) * 8) * s;
  b.cone('rp' + i, 'rag', [x0, topY, 0], [x0 + sw * 0.4, ropeEnd, 0], 0.55 * s, 0.55 * s);
  // Head tilted down in deep shadow
  b.ell('shh' + i, 'dark', [x0 + sw * 0.6, ropeEnd - 4 * sc, 0.8 * sc], [3.6 * sc, 4.2 * sc, 3.6 * sc], I);
  // Draped motionless cloak silhouette
  b.cone('shb' + i, 'dark', [x0 + sw * 0.7, ropeEnd - 8 * sc, 0], [x0 + sw * 1.1, ropeEnd - 34 * sc, 0], 4.6 * sc, 3.2 * sc, { disp: 'fold', da: 0.6 });
  b.cone('shl' + i, 'furd', [x0 + sw * 1.1, ropeEnd - 33 * sc, 0], [x0 + sw * 1.3, ropeEnd - 44 * sc, 0], 2.8 * sc, 1.8 * sc);
 }
 return b.p;
}

// ==================== PROLOGUE CAST SPECS (EXACT SCENE JSON IDS) ====================
const makeHeroSpec = o => ({
 seed: o.seed, civil: 1, s: o.s || 1.0, bulk: o.bulk || 0.96, shW: o.shW || 8.2, skirt: o.skirt || 9.5,
 vest: o.vest || null, strap: o.strap || 0, scarf: !!o.scarf, pouch: 1,
 m: {
  leg: o.pants || 'cloth', boot: 'leather', cuff: o.cuff || 'dleather',
  chest: o.tunic || 'linen', under: o.under || 'linen', waist: o.tunic || 'linen',
  belt: 'dleather', buckle: o.buckle || 'gold', skirt: o.tunic || 'linen', skT: o.skT || null,
  arm: o.tunic || 'linen', forearm: o.sleeves || o.skin || 'skin', hand: o.skin || 'skin',
  skin: o.skin || 'skin', neck: o.skin || 'skin', cape: o.cape || null, scarf: o.scarf || null,
  mantle: o.mantle || null,
 },
 head: humanHead({ skin: o.skin || 'skin', hair: o.hair || 'hair_brown', iris: o.iris || 'iris_hazel', style: o.style || 'short', beard: o.beard, fem: o.fem, scar: o.scar, expr: o.expr || 'calm' }),
 gear(b, hn, p, F, s) { if (p.sword > 0.5) woodSword(b, hn[0], p.w, s); },
});

export const ACTORS = {
 // Playable unarmored protagonists (Hero + Kael)
 hero_unarmored: {
  storyName: 'The Runner (Unarmored Hero)',
  kind: 'protagonist',
  frame: [220, 200, 110, 168],
  spec: makeHeroSpec({ seed: 1, skin: 'skin', hair: 'hair_brown', iris: 'iris_hazel', style: 'short', tunic: 'linen', vest: 'leather', pants: 'cloth', sleeves: 'linen', strap: 1, skT: 'dleather' }),
 },
 kael_unarmored: {
  storyName: 'Kael (Unarmored)',
  kind: 'protagonist',
  hasCutsceneVow: true,
  frame: [220, 200, 110, 168],
  spec: {
   seed: 5, civil: 1, s: 0.98, bulk: 0.90, shW: 7.7, skirt: 9, scarf: 1, strap: 'dleather', vest: 'slate',
   m: { leg: 'cloth', boot: 'leather', cuff: 'dleather', chest: 'linen', under: 'linen', waist: 'cloth', belt: 'dleather', buckle: 'steel', skirt: 'linen', skT: 'blue', arm: 'linen', forearm: 'linen', hand: 'skin', skin: 'skin', neck: 'skin', scarf: 'blue' },
   head: humanHead({ skin: 'skin', hair: 'hair', iris: 'iris_blue', style: 'kael', expr: 'calm' }),
   gear(b, hn, p, F, s) { if (p.sword > 0.5) woodSword(b, hn[0], p.w, s); },
  },
 },

 // Kael's 7 Family Members (exact spawn IDs from prologue-yard-raid.json + story names)
 kael_father: {
  storyName: 'Bren (Father)',
  kind: 'npc',
  basePose: { lean: 0.05, tw: 0.14, hR: [8, -9, 10], hL: [7, -9, -9.5] },
  spec: {
   seed: 10, civil: 1, s: 1.05, bulk: 1.08, shW: 8.8, skirt: 10, vest: 'leather', strap: 'dleather',
   m: { leg: 'cloth', boot: 'dleather', cuff: 'leather', chest: 'linen', under: 'linen', waist: 'cloth', belt: 'dleather', buckle: 'iron', skirt: 'slate', skT: 'cloth', arm: 'cloth', forearm: 'cloth', hand: 'skin', skin: 'skin', neck: 'skin', mantle: 'slate' },
   head: humanHead({ skin: 'skin', hair: 'hair_brown', iris: 'iris_grey', style: 'short', beard: 'short', expr: 'calm' }),
  },
 },
 kael_mother: {
  storyName: 'Lina (Mother)',
  kind: 'npc',
  basePose: { lean: 0.04, tw: 0.22, hR: [8.5, -8.5, 7], hL: [8, -8.5, -7] },
  spec: {
   seed: 11, civil: 1, s: 0.96, bulk: 0.88, shW: 7.3, skirt: 17, dress: 1, apron: 1, pouch: 0,
   m: { leg: 'cloth', boot: 'leather', chest: 'plum', under: 'linen', waist: 'plum', belt: 'linen', skirt: 'plum', skT: 'linen', apron: 'linen', arm: 'plum', forearm: 'linen', hand: 'skin', skin: 'skin', neck: 'skin', mantle: 'blue', buckle: 'gold' },
   head: humanHead({ skin: 'skin', hair: 'hair_brown', iris: 'iris_blue', style: 'bun', fem: 1, expr: 'smile' }),
  },
 },
 kael_grandpa: {
  storyName: 'Elder Toma (Grandpa)',
  kind: 'npc',
  basePose: { lean: 0.22, curl: 0.15, hp: 0.12, hR: [11, -6, 8], hL: [5, -11, -8] },
  spec: {
   seed: 12, civil: 1, s: 0.96, bulk: 0.86, shW: 7.6, skirt: 16, scarf: 1,
   m: { leg: 'cloth', boot: 'leather', chest: 'slate', under: 'linen', waist: 'slate', belt: 'dleather', buckle: 'iron', skirt: 'slate', skT: 'cloth', arm: 'slate', forearm: 'slate', hand: 'skin', skin: 'skin', neck: 'skin', scarf: 'cloth' },
   head: humanHead({ skin: 'skin', hair: 'hair_grey', iris: 'iris_grey', style: 'short', beard: 'long', elder: 1, expr: 'smile' }),
   gear(b, hn, p, F, s) {
    b.cone('cane', 'bark', add(hn[0], [0, 3.2 * s, 0]), [hn[0][0] + 2 * s, 1, hn[0][2]], 1.15 * s, 0.8 * s, { disp: 'bark', da: 0.4 });
    b.ell('caneh', 'wood', add(hn[0], [1.4 * s, 3.4 * s, 0]), [2.1 * s, 1.1 * s, 1.1 * s], F);
   },
  },
 },
 kael_sibling_old_a: {
  storyName: 'Jori (Older Brother)',
  kind: 'npc',
  basePose: { lean: 0.08, tw: 0.18, hR: [9, -8.5, 9], hL: [6, -9.5, -8.5] },
  spec: {
   seed: 13, civil: 1, s: 0.98, bulk: 0.90, shW: 7.8, skirt: 9, scarf: 1, vest: 'olive',
   m: { leg: 'cloth', boot: 'leather', cuff: 'dleather', chest: 'linen', under: 'linen', waist: 'olive', belt: 'leather', buckle: 'iron', skirt: 'olive', arm: 'linen', forearm: 'skin', hand: 'skin', skin: 'skin', neck: 'skin', scarf: 'teal' },
   head: humanHead({ skin: 'skin', hair: 'hair_brown', iris: 'iris_hazel', style: 'short', expr: 'smile' }),
  },
 },
 kael_sibling_old_b: {
  storyName: 'Dara (Older Sister)',
  kind: 'npc',
  basePose: { lean: 0.04, tw: 0.24, hR: [7.5, -9, 8], hL: [8.5, -8, -7.5] },
  spec: {
   seed: 14, civil: 1, s: 0.93, bulk: 0.84, shW: 7.0, skirt: 16, dress: 1, pouch: 0,
   m: { leg: 'cloth', boot: 'leather', chest: 'teal', under: 'linen', waist: 'teal', belt: 'leather', buckle: 'gold', skirt: 'teal', skT: 'linen', arm: 'linen', forearm: 'linen', hand: 'skin', skin: 'skin', neck: 'skin' },
   head: humanHead({ skin: 'skin', hair: 'hair', iris: 'iris_blue', style: 'long', fem: 1, expr: 'smile' }),
  },
 },
 kael_sibling_young_a: {
  storyName: 'Tov (Younger Brother)',
  kind: 'npc',
  basePose: { lean: 0.10, tw: 0.20, hR: [8.5, -8, 8.5], hL: [7.5, -9, -8] },
  spec: {
   seed: 15, civil: 1, s: 0.79, bulk: 0.84, shW: 7.2, skirt: 7.5, strap: 'leather',
   m: { leg: 'cloth', boot: 'leather', chest: 'ochre', under: 'linen', waist: 'ochre', belt: 'leather', buckle: 'iron', skirt: 'ochre', arm: 'linen', forearm: 'skin', hand: 'skin', skin: 'skin', neck: 'skin' },
   head: humanHead({ skin: 'skin', hair: 'hair', iris: 'iris_blue', style: 'short', child: 1, expr: 'smile' }),
  },
 },
 kael_sibling_young_b: {
  storyName: 'Mina (Younger Sister)',
  kind: 'npc',
  basePose: { lean: 0.05, tw: 0.24, hR: [7.5, -8.5, 7], hL: [8, -8, -7] },
  spec: {
   seed: 16, civil: 1, s: 0.74, bulk: 0.80, shW: 6.8, skirt: 13.5, dress: 1, apron: 1, pouch: 0,
   m: { leg: 'cloth', boot: 'leather', chest: 'blue', under: 'linen', waist: 'blue', belt: 'linen', skirt: 'blue', skT: 'linen', apron: 'linen', arm: 'linen', forearm: 'skin', hand: 'skin', skin: 'skin', neck: 'skin' },
   head: humanHead({ skin: 'skin', hair: 'hair_brown', iris: 'iris_hazel', style: 'twintails', fem: 1, child: 1, expr: 'smile' }),
  },
 },

 // Dictator's Army (Captain + Cavalry + 5 Soldiers)
 army_captain: {
  storyName: 'Regime Captain',
  kind: 'soldier',
  frame: [230, 215, 115, 178],
  basePose: { hR: [9, -7, 10], hL: [8, -8, -9], w: [0.72, 0.66, 0.18] },
  spec: {
   seed: 35, s: 1.15, bulk: 1.12, shW: 9.4, skirt: 13,
   m: { leg: 'dsteel', boot: 'dsteel', knee: 'gold', trim: 'gold', chest: 'dsteel', waist: 'mail', belt: 'gold', buckle: 'gold', skirt: 'crimson', skT: 'gold', arm: 'dsteel', glove: 'dsteel', pad: 'dsteel', cape: 'crimson', capeT: 'gold', mantle: 'crimson' },
   capeL: 32,
   head: soldierHead('captain'),
   gear(b, hn, p, F, s) { sword(b, hn[0], p.w, s, { l: 38, g: 'gold', gw: 6.8, bw: 2.5, m: 'blade' }); },
  },
 },
 army_cavalry: {
  storyName: 'Regime Cavalry Lancer',
  kind: 'cavalry',
  frame: [235, 225, 118, 195],
  Zm: 1.25,
  custom: buildCavalry,
 },
 army_levy: {
  storyName: 'Regime Levy Soldier',
  kind: 'soldier',
  basePose: { hR: [10, -7, 9], hL: [10, -6, -6], w: [0.75, 0.55, 0.2] },
  spec: {
   seed: 30, s: 1.0, bulk: 0.98, shW: 8.2, skirt: 10, lightPad: 1, strap: 'dleather',
   m: { leg: 'cloth', boot: 'leather', cuff: 'dleather', trim: 'iron', chest: 'mail', waist: 'cloth', belt: 'dleather', buckle: 'iron', skirt: 'crimson', skT: 'iron', arm: 'cloth', glove: 'leather', pad: 'dsteel' },
   head: soldierHead('kettle'),
   gear(b, hn, p, F, s, at, ch, hip, Z) {
    sword(b, hn[0], p.w, s, { l: 24, g: 'iron', gw: 4.2, bw: 1.8, m: 'blade' });
    b.ell('bk', 'wood', add(hn[1], mul(Z, -2)), [1.6 * s, 6.6 * s, 6.0 * s], F, { tx: l => { const d = Math.hypot(l[1], l[2]); if (d > 5.0 * s) return { m: 'dsteel' }; if (d < 2.1 * s) return { m: 'iron', v: 0.15 }; return null; } });
   },
  },
 },
 army_pikeman: {
  storyName: 'Regime Pikeman',
  kind: 'soldier',
  frame: [230, 225, 115, 188],
  basePose: { hR: [11, -5, 11], hL: [10, -6, -4], w: [0.24, 0.96, 0.08] },
  spec: {
   seed: 31, s: 1.03, bulk: 1.0, shW: 8.4, skirt: 11,
   m: { leg: 'mail', boot: 'dsteel', knee: 'steel', trim: 'gold', chest: 'steel', waist: 'mail', belt: 'dleather', buckle: 'gold', skirt: 'crimson', skT: 'gold', arm: 'mail', glove: 'dsteel', pad: 'steel' },
   head: soldierHead('sallet'),
   gear(b, hn, p, F, s) { halberd(b, hn[0], p.w, s, 32, 1); },
  },
 },
 army_crossbow: {
  storyName: 'Regime Crossbowman',
  kind: 'soldier',
  basePose: { hR: [9, -4, 8], hL: [15, -3, -3] },
  spec: {
   seed: 32, s: 0.98, bulk: 0.92, shW: 7.8, skirt: 10, strap: 'dleather',
   m: { leg: 'slate', boot: 'leather', cuff: 'dleather', trim: 'dsteel', chest: 'leather', waist: 'slate', belt: 'dleather', buckle: 'iron', skirt: 'crimson', arm: 'slate', glove: 'leather', cape: 'crimson' },
   capeL: 22,
   head: soldierHead('hoodcap'),
   gear(b, hn, p, F, s, at, ch) {
    const h = hn[1];
    b.cone('cb', 'wood', add(h, [-9 * s, 0, 0]), add(h, [14 * s, 0, 0]), 1.5 * s, 1.3 * s, { disp: 'bark', da: 0.3 });
    for (const sd of [1, -1]) {
     b.cone('cba' + sd, 'steel', add(h, [11.5 * s, 0, 0]), add(h, [6.5 * s, 0, sd * 11.5 * s]), 1.25 * s, 0.75 * s);
     b.cone('cbs' + sd, 'linen', add(h, [6.5 * s, 0, sd * 11.5 * s]), add(h, [1.5 * s, 1.0 * s, 0]), 0.32 * s, 0.32 * s);
    }
    b.cone('blt', 'blade', add(h, [2 * s, 1.5 * s, 0]), add(h, [17 * s, 1.5 * s, 0]), 0.65 * s, 0.22 * s);
    b.cone('qv', 'dleather', at(ch, -7.2, -4, -3), at(ch, -8.8, 8, 4), 2.4 * s, 2.9 * s);
    for (let i = 0; i < 3; i++) b.cone('qa' + i, 'crimson', at(ch, -9.0 + i * 0.8, 8.5, 3.2 + i * 0.8), at(ch, -9.5 + i * 0.8, 12, 3.6 + i * 0.8), 0.7 * s, 0.9 * s);
   },
  },
 },
 army_bulwark: {
  storyName: 'Regime Bulwark',
  kind: 'soldier',
  frame: [230, 215, 115, 178],
  basePose: { hR: [6, -5, 12], hL: [13, -5, -2], w: [0.65, 0.72, 0.15] },
  spec: {
   seed: 33, s: 1.10, bulk: 1.14, shW: 9.2, skirt: 13,
   m: { leg: 'mail', boot: 'dsteel', knee: 'dsteel', trim: 'gold', chest: 'dsteel', waist: 'mail', belt: 'dleather', buckle: 'gold', skirt: 'crimson', skT: 'gold', arm: 'mail', glove: 'dsteel', pad: 'dsteel', cape: 'crimson', capeT: 'gold' },
   capeL: 26,
   head: soldierHead('visor'),
   gear(b, hn, p, F, s) {
    const w = nrm(p.w), f = nrm(cross(w, [0, 0, 1])), B = [w, f, cross(w, f)], e = add(hn[0], mul(w, 22 * s));
    b.cone('mc', 'iron', add(hn[0], mul(w, -5 * s)), e, 1.1 * s, 1.15 * s);
    b.ell('mch', 'dsteel', e, [3.4 * s, 3.2 * s, 3.2 * s], B);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.cone('mcs' + i, 'steel', e, add(e, add(mul(f, Math.cos(a) * 5.2 * s), mul(B[2], Math.sin(a) * 5.2 * s))), 1.2 * s, 0.3 * s); }
    const a = nrm([1, 0, 0.08]), u0 = [0, 1, 0], v = nrm(cross(u0, a)), U = cross(a, v), o = add(hn[1], mul(a, 2.2 * s));
    b.box('sd', 'dsteel', add(o, mul(U, -1.5 * s)), [1.6 * s, 16.5 * s, 9.5 * s], [a, U, v], 1.8 * s, {
     disp: 'armor', da: 0.6,
     tx: l => {
      const y = l[1] / s, z = l[2] / s;
      if (y < -4 && Math.abs(z) > 9.5 * (1 - (-4 - y) / 15)) return { kill: 1 };
      if (Math.abs(z) > 7.8 || y > 14.4 || (y < -4 && Math.abs(z) > 9.5 * (1 - (-4 - y) / 15) - 1.5)) return { m: 'gold', v: 0.12 };
      if (Math.abs(z) < 2.1 && y < 10 && y > -10) return { m: 'crimson' };
      if (Math.abs(y - 3.5) < 1.8 && Math.abs(z) < 5.8) return { m: 'crimson' };
      return null;
     },
    });
    b.ell('sdb', 'gold', add(o, mul(a, 1.7 * s)), [1.4 * s, 2.6 * s, 2.6 * s], [a, U, v]);
   },
  },
 },
 army_handler: {
  storyName: 'Regime Beast Handler',
  kind: 'soldier',
  basePose: { hR: [10, -5, 10], hL: [9, -8, -8], w: [0.85, 0.32, 0.22] },
  spec: {
   seed: 34, s: 1.05, bulk: 1.06, shW: 8.8, skirt: 12, strap: 'dleather',
   m: { leg: 'leather', boot: 'iron', knee: 'iron', trim: 'crimson', chest: 'iron', waist: 'dleather', belt: 'iron', buckle: 'gold', skirt: 'leather', skT: 'crimson', arm: 'leather', glove: 'iron', pad: 'iron', mantle: 'furd', cape: 'furd' },
   capeL: 24,
   head: soldierHead('handler'),
   gear(b, hn, p, F, s) {
    halberd(b, hn[0], p.w, s, 24, 0);
    for (let i = 0; i < 6; i++) b.ell('ch' + i, 'steel', add(hn[1], [(0.8 * i) * s, (-2.2 * i) * s, (-i * 0.3) * s]), [1.2 * s, 1.5 * s, 1.1 * s], F);
   },
  },
 },

 // Prologue Square Extras (exact spawn IDs from prologue-square.json)
 cinder_hound: {
  storyName: 'Cinder Hound',
  kind: 'hound',
  frame: [220, 175, 110, 145],
  Zm: 1.35,
  custom: buildCinderHound,
 },
 villager_merchant: {
  storyName: 'Varnholde Merchant',
  kind: 'npc',
  basePose: { lean: 0.14, hR: [10, -8, 9], hL: [7, -10, -9] },
  spec: {
   seed: 20, civil: 1, s: 1.0, bulk: 1.04, shW: 8.2, skirt: 13, strap: 'dleather',
   m: { leg: 'cloth', boot: 'dleather', cuff: 'leather', chest: 'ochre', under: 'linen', waist: 'ochre', belt: 'dleather', buckle: 'gold', skirt: 'rag', skT: 'ochre', arm: 'ochre', forearm: 'leather', hand: 'skin_tan', skin: 'skin_tan', neck: 'skin_tan', cape: 'rag', mantle: 'fur' },
   head: humanHead({ skin: 'skin_tan', hair: 'hair_dark', iris: 'iris_hazel', style: 'hood', hood: 'rag', beard: 'short', expr: 'calm' }),
   gear(b, hn, p, F, s, at, ch) {
    b.ell('pk', 'leather', at(ch, -9.2, 1, 0), [5.2 * s, 8.2 * s, 6.8 * s], F, { disp: 'fold', da: 0.8 });
    b.cone('pkr', 'linen', at(ch, -9.2, 9.5, -6.5), at(ch, -9.2, 9.5, 6.5), 2.4 * s, 2.4 * s, { disp: 'fold', da: 0.5 });
    b.ell('lt', 'eye', add(hn[0], [1, -3.8, 0]), [2.1 * s, 2.7 * s, 2.1 * s], F);
    b.cone('ltc', 'iron', add(hn[0], [1, -1.0, 0]), add(hn[0], [1, -1.8, 0]), 2.4 * s, 2.6 * s);
    b.cone('lt2', 'iron', hn[0], add(hn[0], [1, -1.4, 0]), 0.6 * s);
   },
  },
 },
 villager_elder: {
  storyName: 'Varnholde Elder',
  kind: 'npc',
  basePose: { lean: 0.22, curl: 0.14, hp: 0.12, hR: [11, -5, 8], hL: [6, -10, -8] },
  spec: {
   seed: 23, civil: 1, s: 0.96, bulk: 0.88, shW: 7.6, skirt: 17,
   m: { leg: 'cloth', boot: 'leather', chest: 'cloth', under: 'linen', waist: 'cloth', belt: 'rag', skirt: 'cloth', arm: 'cloth', forearm: 'cloth', hand: 'skin', skin: 'skin', neck: 'skin', cape: 'rag', mantle: 'rag' },
   capeL: 28,
   head: humanHead({ skin: 'skin', hair: 'hair_grey', iris: 'iris_grey', style: 'hood', hood: 'rag', beard: 'long', elder: 1, expr: 'calm' }),
   gear(b, hn, p, F, s) {
    b.cone('stf', 'bark', add(hn[0], [1 * s, 16 * s, 0]), [hn[0][0] + 2 * s, 1, hn[0][2]], 1.15 * s, 0.85 * s, { disp: 'bark', da: 0.5 });
    b.cone('stfc', 'bark', add(hn[0], [1 * s, 16 * s, 0]), add(hn[0], [4.5 * s, 19.5 * s, 0]), 1.1 * s, 0.4 * s);
   },
  },
 },
 kael_family_hanged_7: {
  storyName: 'Gallows Silhouette (7 Family Members)',
  kind: 'gallows',
  frame: [220, 175, 110, 152],
  Zm: 1.25,
  custom: buildGallows7,
 },
};

// ==================== KEYFRAME TRACK ENGINE ====================
function pchip(T, Y, t) {
 const n = T.length;
 if (t <= T[0]) return Y[0];
 if (t >= T[n - 1]) return Y[n - 1];
 let i = 0; while (t > T[i + 1]) i++;
 const s = j => (Y[j + 1] - Y[j]) / (T[j + 1] - T[j]);
 const m = j => {
  if (j === 0 || j === n - 1) return 0;
  const a = s(j - 1), b = s(j);
  if (a * b <= 0) return 0;
  const h0 = T[j] - T[j - 1], h1 = T[j + 1] - T[j], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
  return (w1 + w2) / (w1 / a + w2 / b);
 };
 const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
 return Y[i] * (2 * u3 - 3 * u2 + 1) + h * m(i) * (u3 - 2 * u2 + u) + Y[i + 1] * (3 * u2 - 2 * u3) + h * m(i + 1) * (u3 - u2);
}

function makeTrack(K, exprFn) {
 const T = K.map(k => k[0]);
 const P = K.map(k => {
  const p = { ...BASE, ...k[1] };
  p.w = nrm(p.w);
  for (const f of ['fL', 'fR']) p[f] = [p[f][0], p[f][1], p[f][2] || 0];
  return p;
 });
 const numKeys = Object.keys(BASE);
 return t => {
  const o = {};
  for (const k of numKeys) {
   o[k] = Array.isArray(P[0][k])
    ? P[0][k].map((_, i) => pchip(T, P.map(p => p[k][i]), t))
    : pchip(T, P.map(p => p[k] ?? 0), t);
  }
  if (exprFn) o.expr = exprFn(t);
  return o;
 };
}

const sampleTimes = (d, count, loop = false) => {
 const out = [];
 if (count <= 1) return [0];
 for (let i = 0; i < count; i++) {
  const t = loop ? (i / count) * d : (i / (count - 1)) * d;
  out.push(+t.toFixed(4));
 }
 return out;
};

// Foot-planted stride curve
function footCycle(u, st, sf, lift) {
 u = ((u % 1) + 1) % 1;
 if (u < sf) return [mix(st, -st, u / sf), 0, 0];
 const v = (u - sf) / (1 - sf), e = 0.5 - 0.5 * Math.cos(Math.PI * v);
 return [mix(-st, st, e), lift * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.85)), 1.15), 0];
}

// ==================== ANIMATION DEFINITIONS PER ACTOR ====================
export function getActorAnims(actorId) {
 const actor = ACTORS[actorId];
 const A = {};
 const addClip = (name, dur, count, loop, views, fn) => {
  A[name] = { d: dur, T: sampleTimes(dur, count, loop), loop, views, p: fn };
 };

 if (actor.kind === 'cavalry') {
  addClip('idle', 1.0, 4, true, [0], t => {
   const a = t * TAU;
   return { by: Math.sin(a) * 0.7, nb: Math.sin(a - 0.6) * 0.45, cph: a, cs: 1.5 + Math.sin(a) * 0.8, FR: [3, 0], FL: [-1, 0], BR: [-3, 0], BL: [2, 0] };
  });
  addClip('run', 0.60, 6, true, [0], t => {
   const u = t / 0.60, a = u * TAU;
   const f = (ph, st, lf) => {
    const q = ((u + ph) % 1 + 1) % 1;
    return [Math.sin(q * TAU) * st, Math.max(0, Math.cos(q * TAU)) * lf];
   };
   return {
    by: Math.sin(a * 2) * 1.8, pit: Math.sin(a - 0.4) * 0.12, nb: Math.sin(a + 0.5) * 0.9,
    cph: a, cs: 7.5 + Math.sin(a) * 1.5,
    FR: f(0.0, 10, 7.5), FL: f(0.14, 10, 7.5), BR: f(0.52, 10, 6.5), BL: f(0.66, 10, 6.5),
   };
  });
  return A;
 }

 if (actor.kind === 'hound') {
  addClip('idle', 1.0, 4, true, [0], t => {
   const a = t * TAU;
   return { by: Math.sin(a) * 0.7, cph: a, FR: [3, 0], FL: [0, 0], BR: [-3, 0], BL: [1, 0] };
  });
  addClip('walk', 0.68, 6, true, [0], t => {
   const u = t / 0.68, a = u * TAU;
   const f = ph => {
    const q = ((u + ph) % 1 + 1) % 1;
    return [Math.sin(q * TAU) * 8.5, Math.max(0, Math.cos(q * TAU)) * 5.2];
   };
   return { by: Math.sin(a * 2) * 1.2, pit: Math.sin(a) * 0.08, cph: a, FR: f(0), FL: f(0.5), BR: f(0.25), BL: f(0.75) };
  });
  return A;
 }

 if (actor.kind === 'gallows') {
  addClip('idle', 2.4, 3, true, [0], t => ({ cph: (t / 2.4) * TAU }));
  return A;
 }

 if (actor.kind === 'npc' || actor.kind === 'soldier') {
  const g = { ...BASE, ...(actor.basePose || {}) };
  const isSol = actor.kind === 'soldier';
  addClip('idle', 1.0, 4, true, [0], t => {
   const a = t * TAU, s = Math.sin(a);
   return {
    ...g, hy: (g.hy || 0) - 0.5 + s * 0.6, cs: 1.0 + Math.sin(a - 1) * 1.2, cph: a,
    hR: [g.hR[0], g.hR[1] + Math.sin(a - 0.5) * 0.5, g.hR[2]],
    hL: [g.hL[0], g.hL[1] + Math.sin(a - 0.7) * 0.4, g.hL[2]],
    hp: (g.hp || 0) + Math.sin(a - 0.6) * 0.03,
   };
  });
  addClip('walk', 0.80, 6, true, [0], t => {
   const u = t / 0.80, a = u * TAU, sw = Math.cos(a - 0.25), bob = -Math.cos(2 * a);
   const st = isSol ? 8.5 : 8.0, lf = isSol ? 4.5 : 4.2;
   return {
    ...g, hy: (g.hy || 0) - 0.6 + bob * 0.9, lean: g.lean + 0.06, tw: g.tw + sw * (isSol ? 0.10 : 0.16),
    fL: footCycle(u, st, 0.45, lf), fR: footCycle(u + 0.5, st, 0.45, lf),
    hR: [g.hR[0] + sw * (isSol ? 1.5 : 3.4), g.hR[1] + Math.abs(sw) * 0.6, g.hR[2]],
    hL: [g.hL[0] - sw * (isSol ? 1.2 : 3.2), g.hL[1] + Math.abs(sw) * 0.5, g.hL[2]],
    cs: 3.5 + Math.sin(a * 2) * 1.2, cph: a * 2,
   };
  });
  return A;
 }

 // ==================== PROTAGONISTS (hero_unarmored & kael_unarmored) ====================
 const isKael = actorId === 'kael_unarmored';
 const gUn = isKael
  ? { ...BASE, lean: 0.06, tw: 0.18, hR: [8.5, -9.2, 8.8], hL: [7.8, -9.2, -8.5], expr: 'calm' }
  : { ...BASE, lean: 0.07, tw: 0.19, hR: [8.5, -9.2, 9.2], hL: [7.5, -9.5, -8.5], expr: 'calm' };
 const gSw = {
  ...gUn, lean: 0.15, tw: 0.30, hy: -1.0, sword: 1,
  fL: [8, 0, 0], fR: [-7, 0, 0],
  hR: [11, -3.5, 8.2], hL: [7, -6.5, -7.8],
  w: isKael ? [0.74, 0.64, 0.22] : [0.78, 0.60, 0.18],
  expr: 'focus',
 };

 // 1. idle (unarmed, views 0 & 1)
 addClip('idle', 1.0, 6, true, [0, 1], t => {
  const a = t * TAU, s = Math.sin(a);
  return {
   ...gUn, hy: -0.6 + s * 0.65, cs: 1.4 + Math.sin(a - 1) * 1.5, cph: a,
   hR: [gUn.hR[0], gUn.hR[1] + Math.sin(a - 0.5) * 0.6, gUn.hR[2]],
   hL: [gUn.hL[0], gUn.hL[1] + Math.sin(a - 0.7) * 0.5, gUn.hL[2]],
   hp: Math.sin(a - 0.6) * 0.035,
  };
 });

 // 2. walk (unarmed town walk tutorial, views 0 & 1)
 addClip('walk', 0.76, 8, true, [0, 1], t => {
  const u = t / 0.76, a = u * TAU, sw = Math.cos(a - 0.25), bob = -Math.cos(2 * a);
  return {
   ...gUn, hy: -0.6 + bob * 1.0, lean: 0.14 + bob * 0.02, tw: 0.16 + sw * 0.20,
   fL: footCycle(u, 9.0, 0.42, 5.2), fR: footCycle(u + 0.5, 9.0, 0.42, 5.2),
   hR: [4.5 + sw * 5.2, -9.2 + Math.abs(sw) * 0.8, 9.2],
   hL: [4.5 - sw * 5.2, -9.2 + Math.abs(sw) * 0.8, -8.8],
   hp: -0.02, cs: 3.8 + Math.sin(a * 2) * 1.4, cl: 1.5, cph: a * 2,
  };
 });

 // 3. run (sprint = hold roll, views 0 & 1)
 addClip('run', 0.56, 8, true, [0, 1], t => {
  const u = t / 0.56, a = u * TAU, sw = Math.cos(a - 0.25), bob = -Math.cos(2 * a);
  return {
   ...gUn, hy: -0.4 + bob * 1.5, lean: 0.30 + bob * 0.03, tw: 0.15 + sw * 0.28,
   fL: footCycle(u, 13.5, 0.30, 9.5), fR: footCycle(u + 0.5, 13.5, 0.30, 9.5),
   hR: [2.0 + sw * 8.2, -7.2 + Math.abs(sw) * 2.2, 9.8],
   hL: [2.0 - sw * 8.2, -7.2 + Math.abs(sw) * 2.2, -9.2],
   hp: -0.10, cs: 9.5 + Math.sin(a * 2) * 2.0, cl: 4.5 + Math.sin(a * 2 + 0.6) * 1.5, cph: a * 2,
   expr: 'focus',
  };
 });

 // 4. wood_sword (sparring ready stance, views 0 & 1 — matches prologue-yard-raid.json cue "wood_sword")
 addClip('wood_sword', 1.0, 4, true, [0, 1], t => {
  const a = t * TAU, s = Math.sin(a);
  return {
   ...gSw, hy: gSw.hy + s * 0.6, cs: 1.6 + Math.sin(a - 1) * 1.3, cph: a,
   hR: [gSw.hR[0], gSw.hR[1] + Math.sin(a - 0.4) * 0.6, gSw.hR[2]],
   hL: [gSw.hL[0], gSw.hL[1] + Math.sin(a - 0.6) * 0.5, gSw.hL[2]],
   hp: Math.sin(a - 0.5) * 0.03,
  };
 });

 // 5. wood_sword_attack (wooden sword slash combo strike, views 0 & 1)
 const w1 = { ...gSw, tw: 0.78, lean: -0.06, hy: -1.5, fL: [6, 0, 0], fR: [-9, 0, 0], hR: [-6, 7.5, 9.5], hL: [9.5, -3.5, -6.5], w: [-0.72, 0.66, 0.22], cs: -1 };
 const w2 = { ...w1, tw: 0.94, lean: -0.14, hy: -2.2, hR: [-8, 8.5, 8.5], w: [-0.86, 0.44, 0.22] };
 const m1 = { ...gSw, tw: -0.08, lean: 0.30, hy: -3.2, fL: [12, 0, 0], fR: [-9, 0, 0], hR: [13, 3.0, 6.2], hL: [2, -7.5, -8.5], w: [0.88, 0.42, 0.24], cs: 9, cl: 6 };
 const e1 = { ...gSw, tw: -0.54, lean: 0.38, hy: -4.2, fL: [13, 0, 0], fR: [-10, 0, 0], hR: [9.5, -10.5, -1.0], hL: [-2.5, -7.5, -9.2], w: [0.52, -0.78, -0.32], cs: 7, cl: 4 };
 const e2 = { ...e1, tw: -0.60, lean: 0.42, hy: -4.6, hR: [9, -11.5, 0], w: [0.44, -0.86, -0.22], cs: 4, cl: 2 };
 addClip('wood_sword_attack', 0.44, 9, false, [0, 1], makeTrack([
  [0.00, gSw], [0.055, w1], [0.105, w2], [0.155, m1], [0.215, e1], [0.285, e2], [0.36, { ...e2, lean: 0.26, tw: -0.2 }], [0.44, gSw],
 ], t => (t > 0.11 && t < 0.27) ? 'rage' : 'focus'));

 // 6. wood_sword_block (WOODEN SWORD ONLY GUARD — NO SHIELD! Needed by CCR · Combat)
 // Both hands brace the wooden sword diagonally upright across torso/shoulder, wide low braced stance.
 const blk0 = { ...gSw, hy: -2.0, lean: 0.12, tw: -0.10, fL: [9, 0, 0], fR: [-8, 0, 0], hR: [11.5, 0.5, 6.8], hL: [10.0, -4.0, -1.0], w: [0.10, 0.94, -0.30], eR: [-0.25, -0.85, 0.65], eL: [-0.25, -0.85, -0.55] };
 const blkHold = {
  ...gSw, hy: -2.8, lean: 0.14, curl: 0.06, tw: -0.24, hp: 0.06,
  fL: [10.5, 0, 0], fR: [-9.0, 0, 0],
  hR: [12.0, 2.2, 5.2], hL: [11.2, -2.0, 1.4],
  eR: [0.15, -0.85, 0.70], eL: [0.15, -0.85, -0.45],
  w: [-0.24, 0.91, -0.34], cs: 2.5,
 };
 const blkAbsorb = { ...blkHold, hy: -3.5, lean: 0.08, hR: [10.6, 2.0, 4.8], hL: [10.2, -2.2, 1.2], w: [-0.30, 0.89, -0.35], cs: 4.5 };
 addClip('wood_sword_block', 0.30, 5, false, [0, 1], makeTrack([
  [0.00, blk0], [0.075, blkHold], [0.15, blkAbsorb], [0.225, blkHold], [0.30, blkHold],
 ], () => 'focus'));

 // 7. wood_sword_parry (WOODEN SWORD ACTIVE DEFLECT SWEEP — NO SHIELD! Needed by CCR · Combat)
 // Sharp coil inward -> explosive outward-upward blade deflection with twisting torso & counterweight off-hand!
 const par0 = {
  ...blkHold, hy: -3.0, lean: 0.16, tw: -0.38,
  hR: [9.5, -1.2, 3.2], hL: [9.5, -3.5, -0.5],
  eR: [0.10, -0.80, 0.60], eL: [-0.20, -0.80, -0.60],
  w: [-0.42, 0.80, -0.42], cs: -1,
 };
 const parSnap = {
  ...gSw, hy: -0.4, lean: -0.06, tw: 0.34, hp: -0.06,
  fL: [11.5, 0, 0], fR: [-8.5, 0, 0],
  hR: [14.2, 6.4, 9.2], hL: [1.5, -5.5, -10.5],
  eR: [-0.15, -0.60, 0.85], eL: [-0.65, -0.50, -0.75],
  w: [0.46, 0.85, 0.26], cs: 8.5, cl: 5.0,
 };
 const parPeak = {
  ...parSnap, hy: 0.2, lean: -0.10, tw: 0.52,
  hR: [13.6, 4.8, 11.4], hL: [-1.0, -5.0, -11.2],
  w: [0.84, 0.50, 0.22], cs: 10.0, cl: 6.5,
 };
 const parSettle = {
  ...gSw, hy: -1.4, lean: 0.08, tw: 0.38,
  hR: [12.5, 1.5, 10.2], hL: [4.0, -6.5, -9.2],
  w: [0.82, 0.54, 0.20], cs: 4.0, cl: 2.0,
 };
 addClip('wood_sword_parry', 0.36, 7, false, [0, 1], makeTrack([
  [0.00, par0], [0.06, parSnap], [0.12, parPeak], [0.19, parPeak], [0.27, parSettle], [0.36, gSw],
 ], t => (t >= 0.05 && t <= 0.22) ? 'rage' : 'focus'));

 // 8. roll (tucked forward dodge roll, views 0 & 1)
 const R0 = { ...gUn, lean: 0.60, curl: 0.15, hy: -7, hp: 0.1, fL: [9, 0, 0], fR: [-10, 1, 0], hR: [12, -7, 8], hL: [12, -7, -7], cs: 8, cl: 6 };
 const R1 = { ...R0, lean: 0.84, curl: 0.45, nk: 0.35, hy: -10, hp: 0.25, fL: [4, 1, 0], fR: [-12, 5, 0], hR: [13, -4, 8], hL: [13, -4, -7], wrap: 0.35 };
 const R2 = { ...gUn, lean: 0.62, curl: 1.10, nk: 0.92, hp: 0.45, hy: -5, fL: [6, 11, 0], fR: [-2, 12, 0], hR: [9, -7, 8], hL: [9, -6, -8], cs: 3, cl: 3, wrap: 0.9 };
 const R3 = { ...R2, lean: 0.45, curl: 1.15, hy: -4, fL: [8, 12, 0], fR: [5, 11, 0], wrap: 1.0 };
 const R5 = { ...gUn, lean: 0.60, curl: 0.52, nk: 0.2, hp: 0.1, hy: -9.5, fL: [8, 1, 0], fR: [-3, 2, 0], hR: [6, -9, 9], hL: [10, -7, -8], cs: 5, cl: 4, wrap: 0.35 };
 const R6 = { ...gUn, lean: 0.42, curl: 0.18, hy: -7.5, fL: [9, 0, 0], fR: [-7, 0, 0], hR: [5, -9, 10], hL: [9, -7, -8], cs: 6, cl: 4 };
 addClip('roll', 0.46, 8, false, [0, 1], makeTrack([
  [0.00, { ...R0, gnd: 0, rot: 0 }],
  [0.06, { ...R1, gnd: 0.55, rot: -0.55, up: 1.4 }],
  [0.13, { ...R2, gnd: 1.0, rot: -1.65, up: 1.0 }],
  [0.21, { ...R3, gnd: 1.0, rot: -3.25 }],
  [0.29, { ...R3, gnd: 1.0, rot: -4.70 }],
  [0.36, { ...R5, gnd: 0.85, rot: -5.85 }],
  [0.42, { ...R6, gnd: 0.35, rot: -TAU }],
  [0.46, { ...R6, gnd: 0, rot: -TAU, hy: -5, lean: 0.25, curl: 0.08 }],
 ], () => 'focus'));

 // 9. shoved_down (FIXED grounded slump in dirt — legs splayed visibly, rear arm braced! View 0)
 const sh0 = { ...gUn, lean: -0.22, tw: -0.18, hp: -0.15, hy: -1.5, fL: [8, 1, 0], fR: [-7, 0, 0], hR: [3, -2, 12], hL: [6, -1, -11], cs: -4 };
 const sh1 = { ...gUn, slump: 0.52, lean: -0.36, curl: 0.08, tw: -0.12, hp: -0.05, hR: [-4, -10, 11], hL: [11, 1, -8], eR: [-0.8, -0.3, 0.7], eL: [-0.2, -0.7, -0.7], cs: -5 };
 const sh2 = { ...gUn, slump: 1.0, lean: -0.34, curl: 0.16, tw: -0.05, hp: 0.12, hR: [-7.5, -13.5, 9.5], hL: [11.5, -3.5, -7.5], eR: [-0.85, 0.15, 0.75], eL: [-0.25, -0.75, -0.75], cs: -2 };
 const shHold = { ...sh2, lean: -0.28, curl: 0.14, hp: 0.14, hR: [-7.0, -13.2, 9.2], hL: [10.5, -5.0, -7.8], cs: 0 };
 addClip('shoved_down', 0.44, 5, false, [0], makeTrack([
  [0.00, sh0], [0.12, sh1], [0.28, sh2], [0.44, shHold],
 ], t => (isKael && t > 0.25) ? 'grief' : 'shock'));

 // 10. stagger (recoil step back, view 0 — matches prologue-square.json cue "stagger")
 const st1 = { ...gUn, lean: -0.22, tw: -0.14, hp: -0.14, hy: -2.0, fL: [7, 0, 0], fR: [-9, 0, 0], hR: [5, -4, 11], hL: [6, -4, -10], cs: -3 };
 const st2 = { ...gUn, lean: 0.10, curl: 0.12, tw: 0.06, hp: 0.16, hy: -3.2, fL: [6, 0, 0], fR: [-8, 0, 0], hR: [8, -7, 9.5], hL: [8, -7, -9], cs: 1 };
 addClip('stagger', 0.36, 4, false, [0], makeTrack([
  [0.00, gUn], [0.12, st1], [0.24, st2], [0.36, st2],
 ], () => isKael ? 'grief' : 'shock'));

 // 11. hand_on_shoulder (compassionate reach forward onto Kael's shoulder, view 0 — prologue-square.json)
 const hs1 = { ...gUn, lean: 0.14, curl: 0.04, tw: 0.10, hp: 0.12, hy: -1.0, fL: [7.5, 0, 0], fR: [-6, 0, 0], hR: [12.5, -3.5, 5.0], hL: [6.0, -9.8, -8.5], eR: [-0.25, -0.75, 0.70] };
 const hsHold = { ...gUn, lean: 0.20, curl: 0.08, tw: 0.06, hp: 0.18, hy: -1.6, fL: [8.0, 0, 0], fR: [-6.5, 0, 0], hR: [14.8, -2.6, 2.8], hL: [5.5, -10.2, -8.4], eR: [-0.20, -0.75, 0.75] };
 addClip('hand_on_shoulder', 0.45, 5, false, [0], makeTrack([
  [0.00, gUn], [0.18, hs1], [0.34, hsHold], [0.45, hsHold],
 ], () => 'grief'));

 // 12 & 13. Kael signature cutscene poses: kneel & sky_vow (view 0)
 if (actor.hasCutsceneVow) {
  // FIXED true asymmetric one-knee kneel — keep the grief expression visible from view 0.
  const knMid = { ...gUn, kneel: 0.55, lean: 0.18, curl: 0.08, hp: 0.12, tw: 0.16, hR: [9.5, -9.5, 8.0], hL: [9.0, -9.5, -7.5], cs: 2 };
  const knHold = {
   ...gUn, kneel: 1.0, lean: 0.24, curl: 0.12, nk: 0.06, hp: 0.18, tw: 0.18,
   hR: [10.8, -9.8, 6.2], hL: [9.5, -10.5, -6.5],
   eR: [-0.45, -0.65, 0.70], eL: [-0.45, -0.65, -0.65], cs: 1.5,
  };
  addClip('kneel', 0.48, 6, false, [0], makeTrack([
   [0.00, gUn], [0.16, knMid], [0.32, knHold], [0.48, knHold],
  ], () => 'grief'));

  // FIXED sky_vow — capped total head pitch (~ -0.74 rad) so shouting face reads cleanly, fists thrust high forward-upward!
  const svCoil = {
   ...knHold, lean: 0.10, curl: 0.04, nk: 0.0, hp: 0.0,
   hR: [9.2, -4.5, 7.6], hL: [9.0, -4.5, -7.6],
   eR: [-0.35, -0.80, 0.75], eL: [-0.35, -0.80, -0.75], cs: 3,
  };
  const svRise = {
   ...knHold, lean: -0.10, curl: -0.10, nk: -0.14, hp: -0.26, shout: 1,
   hR: [11.5, 9.0, 9.2], hL: [11.0, 8.5, -9.2],
   eR: [0.35, -0.35, 0.85], eL: [0.35, -0.35, -0.85], cs: 7.5, cl: 3.0,
  };
  const svPeak = {
   ...knHold, lean: -0.14, curl: -0.12, nk: -0.16, hp: -0.32, shout: 1, tw: 0.14,
   hR: [11.0, 12.8, 9.6], hL: [10.6, 12.2, -9.6],
   eR: [0.40, -0.30, 0.85], eL: [0.40, -0.30, -0.85], cs: 9.5, cl: 4.5,
  };
  addClip('sky_vow', 0.65, 7, false, [0], makeTrack([
   [0.00, knHold], [0.14, svCoil], [0.30, svRise], [0.45, svPeak], [0.65, { ...svPeak, cs: 8.5, cph: 1.5 }],
  ], t => t < 0.22 ? 'grief' : 'rage'));
 }

 return A;
}

// Four canonical views: 0 = 3/4 front, 1 = 3/4 back, 2 = straight front, 3 = straight back
const YW = [0.58, -0.75, 1.36, -1.40];
const YS = [1, -1, -1, 1];
const DEFAULT_FRAME = [200, 195, 100, 165];
const DEFAULT_ZM = 1.45;

function renderActorFrame(actorId, clipName, frameIdx, viewIdx) {
 const actor = ACTORS[actorId];
 const anims = getActorAnims(actorId);
 const clip = anims[clipName];
 const t = clip.T[frameIdx];
 const ps = clip.p(t);
 const yaw = YW[viewIdx] + YS[viewIdx] * (ps.yaw || 0);
 const P = actor.custom ? actor.custom(ps, yaw) : buildHuman(actor.spec, ps, yaw);
 const [fw, fh, ox, oy] = actor.frame || DEFAULT_FRAME;
 const zm = actor.Zm || DEFAULT_ZM;
 return { ...render(P, fw, fh, ox, oy, 2.1, zm), ox, oy, t, d: clip.d };
}

function cropFrame(r) {
 const { A, NM, W: w, H: h, ox, oy } = r;
 let x0 = w, y0 = h, x1 = -1, y1 = -1;
 for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  if (A[(y * w + x) * 4 + 3]) {
   if (x < x0) x0 = x; if (x > x1) x1 = x;
   if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
 }
 if (x1 < x0) throw new Error('Actor rendered empty.');
 const clipped = (x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1);
 const W = x1 - x0 + 1, H = y1 - y0 + 1;
 const cut = B => {
  const o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) o.set(B.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + W) * 4), y * W * 4);
  return o;
 };
 return { w: W, h: H, ox: ox - x0, oy: oy - y0, A: cut(A), NM: cut(NM), clipped };
}

export function listAllJobs() {
 const jobs = [];
 for (const actorId of Object.keys(ACTORS)) {
  const anims = getActorAnims(actorId);
  for (const [clipName, clip] of Object.entries(anims)) {
   for (const v of clip.views) {
    jobs.push({ actorId, clipName, viewIdx: v, frames: clip.T.length });
   }
  }
 }
 return jobs;
}

function bakeJob(job, outDir) {
 const { actorId, clipName, viewIdx } = job;
 const anims = getActorAnims(actorId);
 const clip = anims[clipName];
 const fr = [];
 for (let i = 0; i < clip.T.length; i++) {
  const raw = renderActorFrame(actorId, clipName, i, viewIdx);
  const c = cropFrame(raw);
  if (c.clipped) throw new Error(`Clipped frame: ${actorId}/${clipName}/${viewIdx}/${i}`);
  fr.push({
   n: actorId,
   k: clipName + viewIdx,
   i,
   t: raw.t,
   d: raw.d,
   w: c.w,
   h: c.h,
   ox: c.ox,
   oy: c.oy,
   A: Buffer.from(c.A).toString('base64'),
   N: Buffer.from(c.NM).toString('base64'),
  });
 }
 fs.writeFileSync(path.join(outDir, `${actorId}__${clipName}__${viewIdx}.json`), JSON.stringify(fr));
 return { job: `${actorId}:${clipName}:${viewIdx}`, frames: fr.length };
}

// ==================== CLI & WORKER RUNNER ====================
if (!isMainThread) {
 const { jobs, outDir } = workerData;
 const results = jobs.map(j => bakeJob(j, outDir));
 parentPort.postMessage(results);
} else {
 const args = process.argv.slice(2);
 const cmd = args[0] || 'help';

 if (cmd === 'list') {
  const jobs = listAllJobs();
  const total = jobs.reduce((s, j) => s + j.frames, 0);
  console.log(`${jobs.length} tracks, ${total} total frames across ${Object.keys(ACTORS).length} actors`);
  for (const j of jobs) console.log(`  ${j.actorId}:${j.clipName}:${j.viewIdx} (${j.frames}f)`);
 } else if (cmd === 'catalog') {
  const actors = Object.fromEntries(Object.entries(ACTORS).map(([id, actor]) => [
   id, { name: actor.storyName, clips: Object.fromEntries(Object.entries(getActorAnims(id)).map(
    ([clip, { d, views, T, loop }]) => [clip, { duration: d, views, frames: T.length, loop }]
   )) }
  ]));
  console.log(JSON.stringify({ actors, protectedColors: getProtectedColors() }));
 } else if (cmd === 'bake-all') {
  const outDir = args[1] || '../out/prologue-spr';
  const workers = Math.max(1, Math.min(os.cpus().length, +(args[2] || os.cpus().length)));
  fs.mkdirSync(outDir, { recursive: true });
  if (fs.readdirSync(outDir).length) throw new Error('Use an empty frame directory for a fresh bake.');
  const jobs = listAllJobs();
  const totalFrames = jobs.reduce((s, j) => s + j.frames, 0);
  console.log(`Baking ${jobs.length} tracks (${totalFrames} frames) across ${workers} worker threads -> ${outDir}`);
  const t0 = Date.now();
  // Round-robin sort heavy tracks first for even load balancing
  const sorted = [...jobs].sort((a, b) => b.frames - a.frames);
  const buckets = Array.from({ length: workers }, () => []);
  sorted.forEach((j, idx) => buckets[idx % workers].push(j));
  let doneTracks = 0;
  await Promise.all(buckets.filter(b => b.length).map(bucket => new Promise((resolve, reject) => {
   const w = new Worker(__filename, { workerData: { jobs: bucket, outDir } });
   w.on('message', res => {
    doneTracks += res.length;
    resolve();
   });
   w.on('error', reject);
   w.on('exit', code => { if (code !== 0) reject(new Error(`Worker exited ${code}`)); });
  })));
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Baked ${doneTracks} tracks (${totalFrames} frames) in ${dt}s`);
 } else {
  console.log('Usage: node art/prologue_v2.mjs [list | catalog | bake-all <empty-directory> [workers]]');
 }
}
