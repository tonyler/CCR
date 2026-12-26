// Blows, arrows and shock waves.
import type { Body } from './body.ts';
import { ATK, WAVE, type Attack } from './data.ts';
import { cl, ground, groundOrDeck } from './ground.ts';
import type { Sim } from './sim.ts';
import { against } from './spar.ts';

// whatever a blow can come from: a body, an arrow or a shock wave
export interface Source {
  type: string; team: number; x: number; face: number; a: string; t: number; stop: number;
  z?: number; vw?: number; az?: number; kx?: number; kz?: number;
}
export interface Shot extends Source {
  type: 'arrow'; z: number; y: number; px: number; pz: number; vx: number; vz: number;
  c: Attack; miss?: Body; end?: boolean;
}
export interface Wave { x: number; z: number; r: number; R: number; e: Body; did: Set<Body> }

function strike(e: Body, c: Attack) {
  const sim = e.sim;
  for (const o of sim.E) {
    if (!e.did) return; // turned away: this blow is over
    if (o === e || o.dead || !against(sim, e, o) || e.did.has(o) || Math.abs(o.y - e.y) > 1.3) continue;
    const X = o.x - e.x, Z = o.z - e.z, dx = e.vw ? Z * e.az : X * e.face, dz = Math.abs(e.vw ? X : Z);
    if (dx > -.5 && dx < c.rg + o.r && dz < (c.dz || .85) + o.r * .6) {
      e.did.add(o);
      o.hurt(c.dmg * (.9 + sim.rnd() * .2) | 0, e, c);
    }
  }
}

// a strike steps in to meet the enemy in front, so blows land where the player aims
export function swing(e: Body, a: string, push = 0) {
  const own = e === e.sim.hero; // the player steps further aside, so an enemy standing off to a corner is not missed
  let tg: Body | null = null, b = 3.0;
  const vt = e.vw;
  const al = (o: Body) => vt ? (o.z - e.z) * e.az : (o.x - e.x) * e.face, la = (o: Body) => vt ? o.x - e.x : o.z - e.z;
  for (const o of e.sim.E) if (o !== e && against(e.sim, e, o) && !o.dead && Math.abs(o.y - e.y) < 1.2) {
    const d = al(o);
    if (d > -.3 && d < b && Math.abs(la(o)) < (own ? 1.75 : 1.25)) { b = d; tg = o; }
  }
  const c = ATK[e.type][a];
  e.play(a); e.did = new Set(); e.th = false;
  if (c.shot) { e.L = null; return; }
  const late = c.hit > .3, t0 = c.leap ? .33 : late ? c.hit - .09 : 0;
  if (c.leap && tg) e.tz = tg.z - e.z;
  const f = c.leap ? cl(b + .5, 1.6, c.lp) : tg ? cl(b - (vt ? .95 : 1.12), 0, c.lp || (c.big ? 1.7 : 1.25)) : .28 + push * .42;
  const q = tg ? (own ? cl(la(tg), -.9, .9) : cl(la(tg), -.5, .5)) * (c.leap ? 1 : .75) : 0;
  e.L = { x: vt ? q : e.face * f, z: vt ? e.az * f : q, t0, T: c.leap ? .22 : late ? .12 : c.hit + .03 };
}

export function atkStep(e: Body) {
  const c = ATK[e.type][e.a], on = e.sim.on;
  if (c.shot) { bow(e, c); return; }
  if (c.leap) e.hop = .34 * Math.sin(Math.PI * cl((e.t - .33) / .24));
  else if (e.type === 'warden') { if (e.lj) e.hop = 1.5 * Math.sin(Math.PI * cl((e.t - .40) / .44)); }
  else if (c.big) e.hop = .30 * Math.sin(Math.PI * cl((e.t - c.hit + .13) / .13));
  if (!e.sw && e.t >= c.hit - .028) { e.sw = true; on({ k: 'swing', e, c }); }
  if (e.t >= c.hit && e.t <= c.end) {
    strike(e, c);
    if (!e.did) return;
    if (c.slam && !e.th) { e.th = true; e.lj = false; slam(e); }
    if (c.big && !e.th) { e.th = true; on({ k: 'thud', e }); }
  }
}

function bow(e: Body, c: Attack) {
  const sim = e.sim;
  if (e.t < c.hit - .1 && e.tg && !e.tg.dead) { const s = Math.sign(e.tg.x - e.x); if (s) e.face = s; }
  if (e.sw || e.t < c.hit) return;
  e.sw = true;
  const t = e.tg || sim.hero, d = Math.max(1.5, Math.abs(t.x - e.x)), v = 11.5, x = e.x + e.face * .6;
  const o: Shot = {
    type: 'arrow', x, z: e.z, px: x, pz: e.z, y: groundOrDeck(e.x, e.z, sim.ly) + 1.02,
    vx: e.face * v, vz: cl((t.z - e.z) / d, -.35, .35) * v, t: 0, c, face: e.face, team: e.team, a: '', stop: 0,
  };
  sim.on({ k: 'spawn', e: o });
  sim.shots.push(o);
  sim.on({ k: 'bow', e, o });
}

export function shotGone(sim: Sim, o: Shot) {
  const i = sim.shots.indexOf(o);
  if (i < 0) return;
  sim.shots.splice(i, 1);
  sim.on({ k: 'gone', e: o });
}

export function stepShots(sim: Sim, dt: number) {
  const h = sim.hero;
  for (const o of [...sim.shots]) {
    o.px = o.x; o.pz = o.z; o.t += dt; o.x += o.vx * dt; o.z += o.vz * dt;
    // the hero's blade cuts arrows down
    const a = ATK.hero[h.a];
    if (o.team && a && h.t > a.hit - .06 && h.t < a.end + .07) {
      const al = h.vw ? (o.z - h.z) * h.az : (o.x - h.x) * h.face, la = Math.abs(h.vw ? o.x - h.x : o.z - h.z);
      if (al > -.2 && al < 1.7 && la < .9) { sim.on({ k: 'cutdown', o }); shotGone(sim, o); continue; }
    }
    let hit = false;
    for (const e of sim.E)
      if (e.team !== o.team && !e.dead && Math.abs(e.x - o.x) < e.r * .6 + .12 && Math.abs(e.z - o.z) < .42 && Math.abs(e.y + 1 - o.y) < 1.2 && o.miss !== e) {
        if (e.hurt(o.c.dmg * (.9 + sim.rnd() * .2) | 0, o, o.c)) { hit = true; break; }
        o.miss = e;
      }
    if (!hit && ground(o.x, o.z, o.y - 1) > o.y - .12) { o.t = 1.4; o.end = true; }
    if (hit || o.end || o.t > 1.5) {
      if (!hit && o.t <= 1.5) sim.on({ k: 'land', o });
      shotGone(sim, o);
    }
  }
}

function slam(e: Body) {
  const x = e.x + e.face * 1.75;
  e.sim.waves.push({ x, z: e.z, r: .5, R: e.hp < e.mhp * .5 ? 4.3 : 3.0, e, did: new Set(e.did) }); // whom the hammer itself struck is spared the wave
  e.sim.on({ k: 'slam', e, x });
}

export function stepWaves(sim: Sim, dt: number) {
  for (const w of [...sim.waves]) {
    w.r += dt * 9;
    for (const o of sim.E)
      if (!o.team && !o.dead && !w.did.has(o) && Math.abs(Math.hypot(o.x - w.x, (o.z - w.z) * 1.25) - w.r) < .35) {
        w.did.add(o);
        o.hurt(WAVE.dmg, { x: w.x, z: w.z, face: 1, a: '', stop: 0, t: 0, type: 'wave', team: 1 }, WAVE);
      }
    if (w.r > w.R) sim.waves.splice(sim.waves.indexOf(w), 1);
  }
}

export function onDeath(sim: Sim, e: Body, from: Source) {
  if (e.type === 'warden') {
    sim.kills++; sim.felled = true; sim.slow = .9;
    for (const o of [...sim.shots]) shotGone(sim, o);
  } else if (e === sim.hero) { sim.state = 'dead'; sim.slow = .5; }
  else {
    sim.kills++;
    if (from === sim.hero && !sim.E.some(o => o.team === 1 && !o.dead && o.ag && Math.hypot(o.x - e.x, o.z - e.z) < 12)) sim.slow = .30;
  }
  sim.on({ k: 'death', e, from });
}
