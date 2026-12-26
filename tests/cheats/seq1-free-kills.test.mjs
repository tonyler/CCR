// Sequence 1: enemies stand frozen ("post") until the hero steps into the fight's trigger circle.
// A player who walks round that circle can kill them while they cannot fight back.
// Run: node --test tests/cheats/seq1-free-kills.test.mjs   (a failing test = the hole is open)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as L from '../../src/land.js';
import { DECKS } from '../../src/rules/ground.ts';
import { Sim } from '../../src/rules/sim.ts';
import { STEP } from '../../src/rules/data.ts';
import { plan } from '../../src/village/plan.js';

const read = n => JSON.parse(fs.readFileSync(new URL('../../' + n, import.meta.url)));
const J = read('src/village/varnholde.json'), T = read('src/village/story.json');
for (const m of L.MOUTHS) m[0] = m[1] = 1e4;
for (const d of DECKS) d[0] = d[1] = 1e4;
L.lay(plan(J));
const G = 4, inside = (F, x, z) => Math.hypot(x - F.at[0], z - F.at[1]) < F.r;

// shortest walk from where the fight is retried to beside a foe, never touching the trigger circle
function sneak(F, foe) {
  const s = F.back.map(v => Math.round(v * G)), from = new Map([[s + '', null]]), q = [s];
  while (q.length) {
    const c = q.shift(), x = c[0] / G, z = c[1] / G;
    if (Math.hypot(x - foe[1], z - foe[2]) < 1.3) { const path = []; for (let p = c; p; p = from.get(p + '')) path.unshift([p[0] / G, p[1] / G]); return path; }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [c[0] + a, c[1] + b], X = n[0] / G, Z = n[1] / G;
      if (!from.has(n + '') && L.wdist(X, Z) > .34 && !inside(F, X, Z)) { from.set(n + '', c); q.push(n); }
    }
  }
  return null;
}

// walk there with the real rules, then tap attack; returns what happened
function attempt(F) {
  const sim = new Sim({ rnd: () => .5 });
  sim.ease = .55;
  sim.begin({ x: F.back[0], z: F.back[1] }, { x: F.back[0] - 1.2, z: F.back[1] + .3 });
  sim.kael.post = true; // hero alone
  sim.foes(F.foes.map(q => q.slice(0, 3)));
  sim.state = 'play';
  const foes = sim.E.filter(e => e.team);
  foes.forEach((e, i) => { e.hp = e.mhp = F.foes[i][4]; e.post = true; });
  const h = sim.hero;
  for (let i = 0; i < foes.length; i++) {
    const path = sneak(F, F.foes[i]);
    if (!path) continue;
    for (const [x, z] of path) for (let n = 0; n < 60 && Math.hypot(h.x - x, h.z - z) > .2; n++) sim.step(STEP, [x - h.x, z - h.z, 1]);
    for (let n = 0; n < 4800 && !foes[i].dead; n++) {
      const X = foes[i].x - h.x, Z = foes[i].z - h.z;
      if (n % 12 === 0) sim.press('atk');
      sim.step(STEP, [X, Z, h.busy ? 0 : Math.hypot(X, Z) > 1.2 ? 1 : .01]);
      assert.ok(!inside(F, h.x, h.z), 'walked into the circle, this route proves nothing');
    }
  }
  return { dead: foes.filter(e => e.dead).length, of: foes.length, lost: h.mhp - h.hp };
}

for (const F of T.fights) test(`no foe of "${F.id}" dies before the fight has started`, () => {
  const r = attempt(F);
  assert.equal(r.dead, 0, `${r.dead}/${r.of} killed without entering the circle, hero lost ${r.lost} health`);
});
