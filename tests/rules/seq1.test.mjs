// Sequence 1: the scenes and talks play to their end, the lines fit their box, and every fight has room and can be reached
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as L from '../../src/land.js';
import { DECKS } from '../../src/rules/ground.ts';
import { STEP } from '../../src/rules/data.ts';
import { Sim } from '../../src/rules/sim.ts';
import { plan } from '../../src/village/plan.js';
import { legs } from '../../src/village/fights.js';
import { heading, HOLD, Scene, talk } from '../../src/cutscenes/runner.js';

const read = n => JSON.parse(fs.readFileSync(new URL('../../' + n, import.meta.url)));
const J = read('src/village/varnholde.json'), T = read('src/village/story.json'), S = read('content/chapters/sequence-1.json'), cast = read('assets/chapter1/cast.json');
const NAMES = { ...S.names, ...T.names }, FIGHTS = legs(T, S).town;
const SCENES = { yard: read('content/scenes/prologue-yard-raid.json'), square: read('content/scenes/prologue-square.json'), wayout: read('content/scenes/prologue-way-out.json') };
const PLACE = { ...J.stages, wayout: J.stages.yard }; // the last one plays in the yard again
const dice = (s = 9) => () => (s = s * 16807 % 2147483647) / 2147483647;
for (const m of L.MOUTHS) m[0] = m[1] = 1e4;
for (const d of DECKS) d[0] = d[1] = 1e4;
L.lay(plan(J));

// a host without a page: remembers what it was asked
function host() {
  const h = { bodies: {}, lines: [], spawned: 0, dropped: 0, ended: null, faded: [] };
  return Object.assign(h, { bind: id => h.bodies[id] ||= { id, x: 0, z: 0 }, spawn: (asset, id) => { h.spawned++; return { id, asset, x: 0, z: 0, rp: 0 }; }, drop: () => h.dropped++,
    stride: () => 1.9, say: c => c && h.lines.push(c), fade: to => h.faded.push(to), sfx() {}, shake() {}, music() {}, end: (s, skipped) => h.ended = skipped });
}
const run = (s, max, press = true) => { let t = 0; for (; t < max && !s.done; t += STEP) { if (press) s.press(); s.step(STEP); } return t; };

for (const [stage, scene] of Object.entries(SCENES)) {
  test(`seq1: ${scene.id} plays to its end and leaves everyone where it says`, () => {
    const h = host(), at = PLACE[stage].at, s = new Scene(scene, at, h), said = scene.segments.flatMap(q => q.cues).filter(c => c.type === 'say');
    const t = run(s, 240); assert.ok(s.done, 'still running after ' + t.toFixed(0) + ' s'); assert.equal(h.ended, false);
    assert.deepEqual(h.lines.map(c => c.text), said.map(c => c.text)); assert.equal(h.dropped, h.spawned);
    for (const [id, e] of Object.entries(scene.onEnd.actors)) { const a = s.A[id]; assert.deepEqual([a.x, a.z], [at[0] + e.at[0], at[1] + e.at[1]], id); }
  });
  test(`seq1: holding skip ends ${scene.id} in the same state`, () => {
    const h = host(), at = PLACE[stage].at, s = new Scene(scene, at, h);
    for (let i = 0; i < 2 / STEP; i++) s.step(STEP);
    s.hold(true); for (let i = 0; i < HOLD * .5 / STEP; i++) s.step(STEP); s.hold(false); s.step(STEP); assert.ok(!s.done, 'a short press does not skip');
    s.hold(true); run(s, 1, false); assert.ok(s.done); assert.equal(h.ended, true); assert.equal(h.dropped, h.spawned);
    for (const [id, e] of Object.entries(scene.onEnd.actors)) assert.deepEqual([s.A[id].x, s.A[id].z], [at[0] + e.at[0], at[1] + e.at[1]], id);
  });
}
test('seq1: a line waits for the player, however long that takes', () => {
  const h = host(), s = new Scene(talk('t', { kael: { bind: 'kael' } }, 'kael', [['kael', '', 'One'], ['kael', '', 'Two']]), [0, 0], h);
  run(s, 60, false); assert.equal(h.lines.length, 1); assert.ok(!s.done); run(s, 10); assert.equal(h.lines.length, 2); assert.ok(s.done);
});
test('seq1: a beaten soldier who speaks stays down', () => {
  const h = host(); h.bodies.soldier = { dead: true, a: 'die', t: .4, x: 1, z: 2 };
  const s = new Scene(talk('t', { soldier: { bind: 'soldier' } }, 'soldier', [['soldier', '', 'Enough']]), [0, 0], h); run(s, 10);
  assert.ok(s.done); assert.equal(h.bodies.soldier.a, 'die'); assert.equal(h.bodies.soldier.t, .4);
});
test('seq1: which way a body looks when it walks', () => { assert.deepEqual([heading(1, 0), heading(0, 1), heading(0, -1), heading(1, -1)], [0, 2, 3, 1]); });

// every list of lines in the story of this chapter, wherever it stands in the file
const inside = o => Array.isArray(o) && o.length && o.every(l => Array.isArray(l) && l.length === 3 && l.every(t => typeof t === 'string')) ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(inside) : [];
const talks = [T.arrive, T.yard, T.after, ...T.stand.map(q => q.lines), ...T.fights.flatMap(f => [f.open, f.won]), ...inside(S)];
test('seq1: every line fits its box, has a name and a portrait that exists', () => {
  assert.ok(inside(S).length > 10);
  for (const [who, face, text] of talks.flat()) {
    assert.ok(text.length <= 76, text.length + ': ' + text); assert.ok(NAMES[who], who);
    if (face) assert.ok(fs.existsSync(new URL(`../../assets/chapter1/portraits/${face.toLowerCase().replaceAll(' ', '_')}.webp`, import.meta.url)), face);
  }
  for (const s of Object.values(SCENES)) for (const c of s.segments.flatMap(q => q.cues)) if (c.type === 'say') assert.ok(NAMES[c.who], c.who);
});
test('seq1: everyone has a picture and stands on open ground', () => {
  const [X, Z] = J.stages.yard.at;
  for (const q of [...T.stand, ...T.family.map(q => ({ ...q, at: [q.at[0] + X, q.at[1] + Z] }))]) { assert.ok(cast.atlas[q.look], q.look); assert.ok(L.wdist(...q.at) > 0, `${q.id} ${L.wdist(...q.at).toFixed(2)}`); }
});
test('seq1: the fights have room, and whoever talks first has time to', () => {
  for (const f of FIGHTS) {
    assert.ok(L.wdist(...f.back) > .3, f.id + ' back'); assert.ok(L.wdist(...f.at) > .3, f.id);
    assert.ok(Math.hypot(f.back[0] - f.at[0], f.back[1] - f.at[1]) < 20);
    for (const [t, x, z, skin] of f.foes) { assert.ok(L.wdist(x, z) > .3, `${f.id} ${t} ${x},${z}`); if (skin) assert.ok(cast.atlas[skin], skin); assert.ok(Math.hypot(x - f.back[0], z - f.back[1]) > 4, f.id + ' comes back too close'); }
  }
});
test('seq1: a gentler place takes less health from hero and Kael, and enemies are hurt as before', () => {
  const taken = ease => { const s = new Sim({ rnd: dice(4) }); s.begin({ x: 0, z: 2 }, { x: 5, z: 2 }); s.ease = ease; s.foes([['hollow', 1, 2]]); const f = s.E[2], c = { hit: 0, end: 0, dmg: 20, kb: 1, st: 0 };
    s.hero.hurt(20, f, c); s.kael.hurt(20, f, c); f.hurt(20, s.hero, c); return [s.hero.mhp - s.hero.hp, s.kael.mhp - s.kael.hp, f.mhp - f.hp]; };
  assert.deepEqual(taken(1), [20, 20, 20]); assert.deepEqual(taken(.55), [11, 11, 20]);
});
test('seq1: striking one waiting enemy wakes all of them, and they fight back', () => {
  for (const f of FIGHTS) for (let i = 0; i < f.foes.length; i++) {
    const s = new Sim({ rnd: dice(4) }); s.begin({ x: f.back[0], z: f.back[1] }, { x: f.back[0], z: f.back[1] }); s.state = 'play'; s.kael.post = true; s.foes(f.foes.map(q => q.slice(0, 3)));
    const foes = s.E.filter(e => e.team); for (const e of foes) { e.post = true; e.hp = e.mhp = 1e4; }
    const e = foes[i]; s.put(s.hero, e.x + e.face * 1.2, e.z); s.hero.face = -e.face; s.hero.hp = 1e4; s.hero.mhp = 1e4;
    for (let n = 0; n < 1 / STEP; n++) s.step(STEP, [0, 0, 0]); assert.ok(foes.every(q => q.post), f.id + ' waits until then');
    s.press('atk'); for (let n = 0; n < 8 / STEP; n++) s.step(STEP, [0, 0, 0]);
    assert.ok(foes.every(q => !q.post), `${f.id} ${i}`); assert.equal(s.kael.post, true); assert.ok(s.hero.hp < 1e4, `${f.id} ${i} struck back`);
  }
});
test('seq1: everything that blocks the way has a shape to see', async () => {
  const { shapes, unpack } = await import('../../src/village/shapes.js'), made = { ...shapes(), ...unpack(JSON.parse(fs.readFileSync(new URL('../../assets/chapter1/yard.json', import.meta.url)))) };
  for (const o of [...J.buildings, ...J.props]) if (o.asset !== 'v_lamp') assert.ok(made[o.asset], o.asset);
});
