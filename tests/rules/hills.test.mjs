// The farm hill of Sequence 1: one can walk up it from the first step to the last gate, and every fight on it has room
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as L from '../../src/land.js';
import { DECKS } from '../../src/rules/ground.ts';
import { STEP } from '../../src/rules/data.ts';
import { Sim } from '../../src/rules/sim.ts';
import { legs } from '../../src/village/fights.js';
import { plan } from '../../src/village/plan.js';

const read = n => JSON.parse(fs.readFileSync(new URL('../../' + n, import.meta.url)));
const J = read('src/village/hills.json'), T = read('src/village/story.json'), S = read('content/chapters/sequence-1.json'), cast = read('assets/chapter1/cast.json');
const LEGS = legs(T, S), F = LEGS.hills, out = J.triggers.find(t => t.id === 'out'), G = 2.5; // cells of 40 cm
const dice = (s = 9) => () => (s = s * 16807 % 2147483647) / 2147483647;
for (const m of L.MOUTHS) m[0] = m[1] = 1e4;
for (const d of DECKS) d[0] = d[1] = 1e4;
const pl = plan(J); L.lay(pl);
const key = (x, z) => Math.round(x * G) + ',' + Math.round(z * G);
// how many cells it is from a place to everywhere else on foot. shut(x, z): ground nobody may use
function walk(from, shut = () => false) {
  const q = [from.map(v => Math.round(v * G) / G)], far = new Map([[key(...q[0]), 0]]);
  for (let i = 0; i < q.length; i++) { const [x, z] = q[i], d = far.get(key(x, z)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a / G, Z = z + b / G, k = key(X, Z); if (!far.has(k) && !shut(X, Z) && L.wdist(X, Z) > .3) { far.set(k, d + 1); q.push([X, Z]); } } }
  return ([x, z]) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const d = far.get(key(x + a / G, z + b / G)); if (d !== undefined) return d; } };
}

test('hills: the way leads up to every fight, to the fire and out through the last gate', () => {
  const far = walk(F[0].back);
  for (const f of F) { assert.notEqual(far(f.at), undefined, f.id); assert.notEqual(far(f.back), undefined, f.id + ' back'); }
  assert.notEqual(far(out.at), undefined, 'out');
  const steps = F.map(f => far(f.at)); for (let i = 1; i < steps.length; i++) assert.ok(steps[i] > steps[i - 1], `${F[i].id} comes after ${F[i - 1].id}`);
});
test('hills: nobody gets past a fight without waking it', () => {
  F.forEach((f, i) => { if (!f.r) return; const shut = (x, z) => Math.hypot(x - f.at[0], z - f.at[1]) < f.r, far = walk(F[0].back, shut); assert.equal(far((F[i + 1] || out).at), undefined, f.id); });
});
test('hills: it goes up all the way, and never too steeply to walk', () => {
  const h = F.map(f => pl.height(...f.at)); assert.ok(h.at(-1) - h[0] > 4, 'climbs ' + (h.at(-1) - h[0]).toFixed(1));
  for (const s of J.streets) { const l = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]); assert.ok(Math.abs(s.y[1] - s.y[0]) / l < .45, s.id); }
});
test('hills: every fight has room, pictures, and time before it starts', () => {
  for (const f of F) for (const [t, x, z, skin] of f.foes || []) {
    assert.ok(L.wdist(x, z) > .3, `${f.id} ${t} ${x},${z}`); if (skin) assert.ok(cast.atlas[skin], skin);
    assert.ok(Math.hypot(x - f.back[0], z - f.back[1]) > 4, f.id + ' comes back too close');
  }
});
test('hills: striking one waiting enemy wakes all of them', () => {
  for (const f of F.filter(f => f.foes)) {
    const s = new Sim({ rnd: dice(4) }); s.begin({ x: f.back[0], z: f.back[1] }, { x: f.back[0], z: f.back[1] }); s.state = 'play'; s.kael.post = true; s.foes(f.foes.map(q => q.slice(0, 3)));
    const foes = s.E.filter(e => e.team); for (const e of foes) { e.post = true; e.hp = e.mhp = 1e4; }
    const e = foes[0]; s.put(s.hero, e.x + e.face * 1.2, e.z); s.hero.face = -e.face; s.hero.hp = s.hero.mhp = 1e4;
    s.press('atk'); for (let n = 0; n < 8 / STEP; n++) s.step(STEP, [0, 0, 0]);
    assert.ok(foes.every(q => !q.post), f.id); assert.ok(s.hero.hp < 1e4, f.id + ' struck back');
  }
});
test('hills: the Husks wait until after the vow, and the first fight is a small one', () => {
  assert.ok(LEGS.town[0].foes.length <= 2 && LEGS.town[0].foes.every(q => q[4] <= 60));
  for (const f of [...LEGS.town, ...F]) assert.ok(f.goal, f.id + ' says where to go'); assert.equal(new Set([...LEGS.town, ...F].map(f => f.id)).size, LEGS.town.length + F.length);
});
test('hills: everything on the hill has a shape to see', async () => {
  const { shapes, unpack } = await import('../../src/village/shapes.js'), made = { ...shapes(), ...unpack(read('assets/chapter1/yard.json')) };
  for (const o of [...J.buildings, ...J.props]) if (!['v_lamp', 'v_fire'].includes(o.asset)) assert.ok(made[o.asset], o.asset); // these two come from the open game
  for (const n of ['v_shed', 'v_step', 'v_terrace', 'v_crop', 'v_sails']) assert.ok(made[n], n);
});
