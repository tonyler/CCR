// A small set fight for the tests. Dice always show .5, so a blow does exactly its listed damage.
import assert from 'node:assert/strict';
import { ATK, STEP } from '../../src/rules/data.ts';
import { swing } from '../../src/rules/fight.ts';
import { newGame } from './new-game.mjs';

export const X = -38, Z = 2.5; // open level ground
// the hero, and enemies standing beside; `did` is what the rules reported, with the step it happened in
export function fight(foes = [], hero = {}) {
  const did = [], s = newGame(() => .5, ev => did.push({ ...ev, i }));
  let i = 0;
  s.begin({ x: X, z: Z }, { x: X - 1.4, z: Z });
  s.E = [s.hero];
  s.foes(foes.map(([t, dx]) => [t, X + dx, Z]));
  Object.assign(s.hero, hero);
  s.state = 'play';
  for (const e of s.E) if (e.team) e.cd = 99; // nobody attacks unless told to
  did.length = 0;
  const go = (n, wish = [0, 0, 0]) => { while (n-- > 0) { i++; s.step(STEP, wish); } };
  // steps until something is reported
  const until = (k, max = 600) => { const from = did.length; while (max-- > 0) { go(1); const ev = did.slice(from).find(ev => ev.k === k); if (ev) return ev; } assert.fail('never happened: ' + k); };
  const attack = (e, a) => { e.a = 'idle'; e.back = false; e.face = Math.sign(s.hero.x - e.x); e.tg = s.hero; if (ATK[e.type][a].shot) { e.play(a); e.did = new Set(); } else swing(e, a); };
  return { s, h: s.hero, foe: s.E[1], did, go, until, attack, count: k => did.filter(ev => ev.k === k).length };
}
export const near = (a, b, d = .01) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
// hero and Kael alone, the way they spar: Kael `dx` beside the hero. land() has him swing and returns the step before the blow arrives
export function pair({ dx = 1.6, foes = [], hero = {} } = {}) {
  const did = [], s = newGame(() => .5, ev => did.push({ ...ev }));
  s.begin({ x: X, z: Z, ...hero }, { x: X + dx, z: Z });
  s.foes(foes); s.state = 'play'; did.length = 0;
  const h = s.hero, k = s.kael, go = (n, wish = [0, 0, 0]) => { while (n-- > 0) s.step(STEP, wish); };
  const come = (before, max = 900) => { while (max-- > 0) { if (k.a === 'atkw' && k.t >= ATK.kael.atkw.hit - before && k.t < ATK.kael.atkw.hit) return; go(1); } assert.fail('Kael never swings'); };
  return { s, h, k, did, go, come, count: n => did.filter(ev => ev.k === n).length, spars: () => did.filter(ev => ev.k === 'spar').map(ev => `${ev.lesson} ${ev.n}/${ev.need}`) };
}
