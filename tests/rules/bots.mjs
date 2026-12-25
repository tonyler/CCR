// Pretend players, to see whether a way of playing wins. They see what a person sees: what an enemy is doing, a moment late.
import { ATK, STEP } from '../../src/rules/data.ts';
import { dice } from './scenarios.mjs';

const X = -38, Z = 2.5; // open level ground
const SWING = { hollow: 1.45, archer: 1.45, wolf: 1.5, sentinel: 1.6, warden: 1.9 }; // how close to stand to hit it

function nearest(s) {
  let b = null, bd = 1e9;
  for (const e of s.E) if (e.team && !e.dead) { const d = Math.hypot(e.x - s.hero.x, e.z - s.hero.z); if (d < bd) { bd = d; b = e; } }
  return b;
}
const to = (h, e, d) => { const dx = e.x - Math.sign(e.x - h.x || 1) * d - h.x, dz = e.z - h.z, l = Math.hypot(dx, dz); return l < .15 ? [0, 0, 0] : [dx / l, dz / l, 1]; };
const isDown = e => e.a === 'stun' || e.a === 'open';
const away = (h, e) => { const x = Math.sign(h.x - e.x) || 1; return [x, 0, 1]; };

// Presses attack over and over and walks at whoever is closest
export const spam = () => s => { const e = nearest(s); if (!e) return [0, 0, 0]; s.press('atk'); return to(s.hero, e, SWING[e.type] - .3); };
// The old winning trick: one or two blows, then roll out while the swing is still going
export const hitAndRoll = () => { let n = 0; return (s, i) => {
  const h = s.hero, e = nearest(s); if (!e) return [0, 0, 0];
  if (Math.hypot(e.x - h.x, e.z - h.z) > SWING[e.type] + .4) return to(h, e, SWING[e.type] - .3);
  if (i % 40 === 0) { if (++n % 3) s.press('atk'); else { s.press('roll'); s.release('roll'); return away(h, e); } }
  return n % 3 ? [0, 0, 0] : away(h, e);
}; };
// Holds the shield up and only strikes back now and then
export const turtle = () => s => { if (!s.hold) s.press('block'); const e = nearest(s); return e ? to(s.hero, e, 1.2) : [0, 0, 0]; };
// Waits for the enemy to swing, answers with `how` (parry, block or roll) with a hand that is `off` seconds unsure,
// then punishes, but keeps enough stamina for the next answer. With off = .12 about one parry in four comes at the wrong time.
// `keep`: does so also while the enemy stands open. Without it an opening is hit until the stamina is gone
// A player with the shield still rolls from the Warden's hammer
const LEAD = { parry: .13, block: .25, roll: .12 };
export const careful = (how, r, off = how === 'parry' ? .12 : .08, keep = false) => {
  let done = null, at = 0, up = 0, foe = null, act = how;
  const spare = e => how === 'roll' ? 30 : how === 'parry' ? 12 : Math.max(...Object.values(ATK[e.type]).map(a => a.wt || 0)) * .6;
  return s => {
    const h = s.hero, e = nearest(s);
    if (up && s.t > up) { s.release('block'); up = 0; }
    if (!e) return [0, 0, 0];
    const c = ATK[e.type][e.a], d = Math.hypot(e.x - h.x, e.z - h.z), wave = e.type === 'warden' && e.a === 'atk1';
    if (e !== foe) { foe = e; done = null; }
    if (!c) done = null;
    else if (done !== c && e.t < c.hit) { done = c; act = how === 'block' && wave ? 'roll' : how; at = s.t + c.hit - e.t - LEAD[act] + (r() - .5) * 2 * off; }
    if (at && s.t >= at) {
      at = 0; s.press(act === 'roll' ? 'roll' : 'block'); s.release('roll'); // a tap
      if (act === 'parry') up = s.t + .05; else if (act === 'block') up = s.t + .5;
      if (act === 'roll') return [Math.sign(e.x - h.x) || 1, 0, 1];
    }
    const open = isDown(e) || c && e.t > c.end + .05 && e.t < e.dur - .45;
    if (h.hp < 45 && h.fl && !c && d > 2.5) { s.press('flask'); return away(h, e); }
    if (h.a === 'drink') return away(h, e);
    if (open && !at) {
      if (d < SWING[e.type] + .5) { if (h.st > 20 + spare(e) || !keep && h.st > 20 && isDown(e)) s.press('atk'); return [0, 0, 0]; }
      return to(h, e, SWING[e.type] - .2);
    }
    if (up || at) return [0, 0, 0];
    if (h.hp < 45 && h.fl) return away(h, e);
    return e.type === 'archer' ? to(h, e, 1.3) : to(h, e, SWING[e.type]);
  };
};

// Plays one fight to the end, without Kael unless asked. Health left, seconds it took, and whether the player won
export function duel(newGame, foes, bot, seed, { kael = false, hp, max = 150, shield = true } = {}) {
  const s = newGame(dice(seed * 7919 + 11));
  s.release ||= () => {};
  s.begin({ x: X, z: Z, hp, fl: 3 }, { x: X - 1.4, z: Z });
  if (!kael) s.E = s.E.filter(e => e !== s.kael);
  s.foes(foes.map(([t, dx, dz]) => [t, X + dx, Z + dz]));
  s.state = 'play';
  const play = bot(dice(seed * 104729 + 3));
  let i = 0;
  for (; i < max / STEP && s.state === 'play' && s.E.some(e => e.team && !e.dead); i++) s.step(STEP, play(s, i));
  return { won: s.state === 'play' && !s.E.some(e => e.team && !e.dead), hp: s.hero.hp / s.hero.mhp, flasks: 3 - s.hero.fl, time: i * STEP, foe: s.E.filter(e => e.team).reduce((a, e) => a + e.hp / e.mhp, 0) };
}
export function many(newGame, foes, bot, n = 40, o) {
  const all = Array.from({ length: n }, (_, i) => duel(newGame, foes, bot, i + 1, o)), avg = k => all.reduce((a, r) => a + r[k], 0) / n;
  return { won: avg('won'), hp: avg('hp'), flasks: avg('flasks'), time: avg('time'), foe: avg('foe') };
}
