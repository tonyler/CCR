// Varnholde: the streets lead where they should, and its people keep to them and out of the way
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as L from '../../src/land.js';
import { DECKS } from '../../src/rules/ground.ts';
import { Sim } from '../../src/rules/sim.ts';
import { STEP } from '../../src/rules/data.ts';
import { Folk } from '../../src/village/folk.js';
import { plan } from '../../src/village/plan.js';

const url = n => new URL('../../' + n, import.meta.url), real = url('content/village/varnholde.json');
const J = JSON.parse(fs.readFileSync(fs.existsSync(real) ? real : url('src/village/stand-in.json')));
const dice = (s = 9) => () => (s = s * 16807 % 2147483647) / 2147483647;
for (const m of L.MOUTHS) m[0] = m[1] = 1e4;
for (const d of DECKS) d[0] = d[1] = 1e4;
const pl = plan(J); L.lay(pl);
const START = [29, .6], G = 2.5; // cells of 40 cm
// everywhere a body can walk to from the gate
const seen = new Set(), key = (x, z) => Math.round(x * G) + ',' + Math.round(z * G);
{ const q = [START.map(v => Math.round(v * G) / G)]; seen.add(key(...q[0]));
  while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a / G, Z = z + b / G, k = key(X, Z); if (!seen.has(k) && L.wdist(X, Z) > .3) { seen.add(k); q.push([X, Z]); } } } }
const reach = ([x, z]) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (seen.has(key(x + a / G, z + b / G))) return true; return false; };
const folk = (o = {}) => new Folk(J, { rnd: dice(), keep: (x, z) => { L.fix(x, z, 1); return L.OUT; }, ...o });
const FAR = { x: 500, z: 500 };

test('village: from the gate one can walk to the yard, the square and the end of every street', () => {
  for (const t of J.triggers) assert.ok(reach(t.at), t.id);
  for (const r of J.routes) for (const p of r.points) assert.ok(reach(p), r.id + ' ' + p);
  for (const s of J.streets) if (s.to[0] < 32 && s.from[0] < 32) for (const k of [.25, .75]) assert.ok(reach([s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k]), s.id);
});
test('village: nobody walks out of the town', () => {
  for (const k of seen) { const [x, z] = k.split(',').map(v => v / G); assert.ok(x < 33 && x > -44 && z > -34 && z < 21, k); }
});
test('village: 14 to 20 people of five looks', () => {
  const f = folk(); assert.ok(f.P.length >= 14 && f.P.length <= 20, String(f.P.length)); assert.equal(new Set(f.P.map(p => p.look)).size, 5);
  f.set('dusk'); const n = f.P.filter(p => p.on).length; assert.ok(n >= 2 && n <= 6, 'few after dusk: ' + n);
});
test('village: people walk on for two minutes, stay on the ground and get round their routes', () => {
  const f = folk(), first = f.P.map(p => p.to), been = f.P.map(() => new Set());
  for (let i = 0; i < 120 / STEP; i++) { f.step(STEP, FAR); if (i % 30) continue; f.P.forEach((p, k) => { been[k].add(p.to); assert.ok(L.wdist(p.x, p.z) > -.05, p.look + ' at ' + p.x + ',' + p.z); }); }
  f.P.forEach((p, k) => assert.ok(been[k].size >= 3, `${p.look} on ${p.r.id} saw ${been[k].size} from ${first[k]}`));
});
test('village: people give way to a hero who runs through them', () => {
  const s = new Sim({ rnd: dice(3) }); s.begin({ x: START[0], z: START[1] }, { x: -34, z: 4 });
  const f = folk(), h = s.hero; let near = 9;
  s.state = 'play'; s.kael.post = true;
  for (let i = 0; i < 40 / STEP && h.x > -13; i++) { const to = h.x > 4 ? 0 : 2.2, dz = to - h.z; s.step(STEP, [-1, Math.max(-1, Math.min(1, dz)), 1]); f.step(STEP, h); for (const p of f.P) near = Math.min(near, Math.hypot(p.x - h.x, p.z - h.z)); }
  assert.ok(h.x <= -13, 'got through, at ' + h.x.toFixed(1)); assert.ok(near > .2, 'nobody inside the hero: ' + near.toFixed(2));
});
test('village: Kael waits in his yard until he is asked', () => {
  const s = new Sim({ rnd: dice(3) }); s.begin({ x: START[0], z: START[1] }, { x: -34, z: 4 }); s.state = 'play'; s.kael.post = true;
  const x = s.kael.x; for (let i = 0; i < 600; i++) s.step(STEP, [0, 0, 0]); assert.ok(Math.abs(s.kael.x - x) < .05);
  s.put(s.hero, -31, 4); s.kael.post = false; assert.equal(s.startSpar(), true);
});
test('village: someone close by says a line, not all at once and not twice in a row', () => {
  const said = [], f = folk({ on: e => said.push([f.t, e.text]) }); const p = f.P[0];
  for (let i = 0; i < 60 / STEP; i++) f.step(STEP, { x: p.x + 1.4, z: p.z });
  assert.ok(said.length > 0); for (let i = 1; i < said.length; i++) { assert.ok(said[i][0] - said[i - 1][0] >= 5.9); assert.notEqual(said[i][1], said[i - 1][1]); }
});
