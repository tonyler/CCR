// The player's shield: parry, block, and what happens when it gives way.
import type { Body } from './body.ts';
import { ATK, DUR, GEAR, GUARD, OPEN, PARRY, POISE, STAMINA } from './data.ts';
import type { Blow } from './events.ts';
import type { Shot, Source } from './fight.ts';
import { against } from './spar.ts';

export const guarding = (h: Body) => h.a === 'guard' || h.a === 'jolt' || h.a === 'joltBig';
export const parrying = (h: Body) => h.a === 'parry' && h.t >= PARRY.from && h.t < PARRY.to;

// The shield covers the half of the world the body looks at. An arrow counts by where it flies, a blow by where it comes from
export function covers(h: Body, from: Source) {
  const arrow = from.type === 'arrow' && from as Shot;
  const dx = arrow ? -arrow.vx : from.x - h.x, dz = arrow ? -arrow.vz : (from.z ?? h.z) - h.z;
  return dx * h.ax + dz * h.az >= -.1 * Math.hypot(dx, dz);
}

// look at the nearest enemy; the stick can lean towards another one. With nobody close, look where the stick points
export function faceThreat(h: Body, mx: number, mz: number, ml: number) {
  let b: Body | null = null, bd = 1e9;
  for (const o of h.sim.E) if (o !== h && against(h.sim, h, o) && !o.dead && Math.abs(o.y - h.y) < 1.7) {
    const X = o.x - h.x, Z = o.z - h.z, d = Math.hypot(X, Z);
    if (d > GUARD.see) continue;
    const q = d - 1.2 * (X * mx + Z * mz) / (d || 1);
    if (q < bd) { bd = q; b = o; }
  }
  const x = b ? b.x - h.x : ml ? mx : h.ax, z = b ? b.z - h.z : ml ? mz : h.az;
  h.back = false;
  if (Math.abs(z) > Math.abs(x) * 1.2) h.vw = z > 0 ? 2 : 3; else if (x) h.face = Math.sign(x);
}

export function spend(h: Body, n: number) {
  h.st = Math.max(0, h.st - n);
  if (h.st === 0) h.ex = true;
  h.rd = h.ex ? STAMINA.empty.delay : STAMINA.delay;
}

// would a press at this very moment parry something? The screen lights the button up while it would
export function parryNow(h: Body): boolean {
  const sim = h.sim;
  if (!GEAR[h.gear].parries || h.dead || h.ex || h.st <= STAMINA.low || sim.t < h.pr || h.busy && h.a !== 'guard') return false;
  const soon = (t: number) => t > PARRY.from && t < PARRY.to;
  return sim.shots.some(o => o.team !== h.team && Math.abs(o.z - h.z) < .5 && soon((h.x - o.x) / o.vx))
    || sim.E.some(o => {
      const c = ATK[o.type][o.a];
      return o !== h && !o.dead && !!c && !c.shot && against(sim, o, h) && soon(c.hit - o.t)
        && Math.hypot(o.x - h.x, o.z - h.z) < c.rg + (c.lp ?? 1) + h.r && (h.x - o.x) * o.ax + (h.z - o.z) * o.az > 0;
    });
}

// a blow reaches the player. True when the shield dealt with it
export function defend(h: Body, dmg: number, from: Source, c: Blow): boolean {
  const pa = parrying(h);
  if (!pa && !guarding(h) || !covers(h, from)) return false;
  const sim = h.sim, gear = GEAR[h.gear], foe = sim.E.find(e => e === from), wt = c.wt * (1 - gear.stability), f = Math.sign(h.x - from.x) || from.face;
  if (pa && !c.low) {
    const left = Math.round(dmg * (1 - gear.parry));
    h.hp = Math.max(1, h.hp - left);
    spend(h, wt * PARRY.share);
    h.play('deflect'); h.inv = PARRY.safe; h.pr = 0; h.rd = 0;
    h.stop = .07; from.stop = .12; sim.slow = Math.max(sim.slow, .1);
    const open = !!foe && parried(foe);
    if (foe?.type === 'warden') { h.st = Math.min(STAMINA.max, h.st + PARRY.boss.st); h.ex = false; }
    sim.on({ k: 'parry', e: h, from, c, dmg: left, open });
    return true;
  }
  const broken = h.st - wt <= 0, left = Math.round(dmg * (broken ? .5 : 1 - gear.guard));
  h.hp = Math.max(1, h.hp - left); // the last bit of health is never lost behind a shield
  spend(h, wt);
  h.stop = c.st + (broken ? .05 : .01); from.stop = Math.max(from.stop, c.st);
  const q = c.kb * (broken ? .8 : .4);
  if (from.vw) h.kz = from.az! * q; else h.kx = f * q;
  h.vx = h.vz = 0;
  h.play(broken ? 'broken' : c.big ? 'joltBig' : 'jolt');
  sim.on({ k: broken ? 'guardbreak' : 'block', e: h, from, c, dmg: left });
  return true;
}

// the attacker's side of a parry. True when it now stands open
function parried(e: Body): boolean {
  if (e.type === 'warden') {
    e.po += PARRY.boss.po;
    if (e.po <= POISE) { e.did = null; return false; } // this blow is over, but he keeps his feet
    e.po = 0;
  }
  const a = e.type === 'sentinel' ? 'open' : 'stun';
  if (DUR[e.type][a] === undefined) return false;
  e.play(a); e.back = false; e.hop = 0; e.lj = false; e.vx = e.vz = 0;
  return true;
}

export const isOpen = (e: Body) => e.a === 'stun' || e.a === 'open';
export const openDmg = (e: Body, dmg: number) => isOpen(e) ? dmg * OPEN | 0 : dmg;
