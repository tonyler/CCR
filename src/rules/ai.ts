// What enemies and Kael decide to do.
import * as L from '../land.js';
import type { Body } from './body.ts';
import { ATK, KAEL, SPRINT, TY, type Foe } from './data.ts';
import { swing } from './fight.ts';
import { cl, deckAt, mix, ss, yd } from './ground.ts';
import { partner } from './spar.ts';

// is the straight way from a to b open to walk
export interface Spot { x: number; z: number; y: number; br: number }
export function reach(a: Spot, b: Spot) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .4);
  let y = a.y;
  for (let i = 1; i <= n; i++) {
    const x = mix(a.x, b.x, i / n), z = mix(a.z, b.z, i / n), d = !L.inCave(x, z, y) && deckAt(x, z, .95);
    if (d && Math.abs(d[2] + yd(x - d[0]) - y) < .6 && (a.br || b.br || Math.abs(x - d[0]) > 4.4)) { y = d[2] + yd(x - d[0]); continue; }
    const m = L.mouth(x, z, y);
    if (!m) { if (L.inCave(x, z, y) ? L.cdist(x, z) > -.25 : L.wdist(x, z) < .22) return false; }
    else if (Math.abs(x - m[0]) > 1) return false;
    const s = L.surf(x, z, y);
    if (Math.abs(s - y) > .6) return false;
    y = s;
  }
  return Math.abs(y - b.y) < 1;
}

// Kael walks where the hero walked, and only cuts corners when the straight way is open
function follow(e: Body, dt: number): [number, number] {
  const sim = e.sim, hero = sim.hero, CR = sim.crumbs, side = hero.z > e.z + .2 ? -.9 : .9;
  const tx = hero.x - hero.face * 1.4, tz = hero.z + (hero.br ? 0 : side);
  if ((e.rc -= dt) < 0) { e.rc = .2; e.straight = reach(e, { x: tx, z: tz, y: hero.y, br: hero.br }) ? 1 : reach(e, hero) ? 2 : 0; }
  const far = Math.hypot(hero.x - e.x, hero.z - e.z);
  if (e.mvx === undefined || Math.hypot(e.x - e.mvx, e.z - e.mvz) > .35) { e.mvx = e.x; e.mvz = e.z; e.mt = 0; } else e.mt += dt;
  if (far < 2.4 && e.straight) e.mt = 0;
  if (far > 17 || e.mt > 2.2 && far > 3.2) {
    const c = CR[Math.max(0, CR.length - 6)];
    if (c) { sim.on({ k: 'vanish', e }); sim.put(e, c.x, c.z, c.y); e.br = c.br; e.mt = 0; e.lost = 0; }
    return [hero.x, hero.z];
  }
  e.lost = 0;
  if (e.straight === 1) return [tx, tz];
  if (e.straight === 2) return far < 1.4 ? [e.x, e.z] : [hero.x, hero.z];
  let k = -1, b = 1e9;
  for (let i = CR.length - 1; i >= 0; i--) {
    const c = CR[i], d = Math.hypot(c.x - e.x, c.z - e.z);
    if (Math.abs(c.y - e.y) < .9 && d < 1.3) { k = Math.min(CR.length - 1, i + 2); break; }
    if (d < b && Math.abs(c.y - e.y) < 1.2) { b = d; k = i; }
  }
  e.lost = 1;
  return k < 0 ? [hero.x, hero.z] : [CR[k].x, CR[k].z];
}

function home(e: Body, sp: number, dt: number) {
  const d = Math.hypot(e.hx - e.x, e.hz - e.z);
  if (d > .9) e.fw = true;
  if (d < .3) e.fw = false;
  if (e.fw) e.move((e.hx - e.x) / d, (e.hz - e.z) / d, sp, dt); else e.move(0, 0, 0, dt);
}

// archer, sentinel, wolf and Warden
function foe(e: Body, tg: Body | null, bd: number, dt: number) {
  const sim = e.sim, rnd = sim.rnd, ty = TY[e.type as Foe];
  if (!tg || bd > ty.see * (e.ag ? 1.4 : 1)) { e.ag = false; home(e, ty.sp * .7, dt); return; }
  if (!e.ag) { e.ag = true; sim.on({ k: 'notice', e }); }
  const dx = tg.x - e.x, dz = tg.z - e.z, ax = Math.abs(dx), s = Math.sign(dx) || 1;
  const hold = () => { e.move(0, 0, 0, dt); e.turn(s); if (!e.busy) e.back = false; };
  const hit = (a: string) => { e.back = false; e.face = s; swing(e, a); };
  const rest = () => ty.cd[0] + rnd() * ty.cd[1];
  if (ty.tc > .4) { if (s !== e.face) { e.bk += dt; if (e.bk < ty.tc) e.fc = Math.max(e.fc, .03); } else e.bk = 0; }

  if (e.type === 'archer') { // keeps its distance, lines up, shoots
    const cor = !L.inCave(e.x, e.z, e.y) && L.wdist(e.x - s * 1.1, e.z) < .4;
    if (ax < 2.7 && !cor && bd < 3.4 && e.cd > -.6) { e.move(-s, -Math.sign(dz) * .25, ty.sp, dt); return; }
    if (ax < 8.2 && Math.abs(dz) < 1.5 && e.cd <= 0) {
      e.back = false; e.face = s; e.play('atk1'); e.did = new Set(); e.sw = false; e.cd = rest();
      return;
    }
    if (ax > 7) e.move(s, dz * .5, ty.sp * .8, dt);
    else if (Math.abs(dz) > .5) e.move(0, Math.sign(dz), ty.sp * .6, dt);
    else hold();
    return;
  }
  if (e.type === 'sentinel') {
    if (ax < 1.55 + tg.r * .6 && Math.abs(dz) < .6) {
      if (e.cd <= 0 && e.face === s) { hit(ax < 1.15 && rnd() < .65 ? 'atk2' : 'atk1'); e.cd = rest(); } else hold();
    } else e.move(dx - s * 1.2, dz * 1.5, ty.sp, dt);
    if (!e.busy) e.back = false;
    return;
  }
  if (e.type === 'wolf') { // circles at the edge of reach, then leaps
    if (e.or === undefined) { e.or = rnd() < .5 ? -1 : 1; e.cd = .6 + rnd() * 1.2; }
    if (e.cd <= 0) {
      if (ax < 3.1 && ax > .9 && Math.abs(dz) < .45 && !sim.E.some(o => o !== e && o.type === 'wolf' && o.a === 'atk1')) {
        hit('atk1'); e.cd = rest(); e.or *= -1;
        return;
      }
      e.move(dx - s * 2.1, dz * 2.2, ty.sp * .9, dt);
      if (!e.busy) e.back = false;
      return;
    }
    const gx = tg.x - s * 3.3, gz = tg.z + e.or * (1.3 + .5 * Math.sin(sim.t * 1.3 + e.hx)), d = Math.hypot(gx - e.x, gz - e.z);
    if (d > .5) e.move((gx - e.x) / d, (gz - e.z) / d, Math.min(ty.sp, 1.4 + d * 1.7), dt);
    else { e.or *= rnd() < dt * 1.2 ? -1 : 1; hold(); }
    return;
  }
  // warden; angrier below half health
  const p2 = e.hp < e.mhp * .5;
  if (e.cd <= 0 && p2 && ax > 2.9 && ax < 6.4 && Math.abs(dz) < 2) {
    hit('atk1'); e.lj = true; e.L = { x: s * cl(ax - 1.7, 1, 4.6), z: dz * .85, t0: .42, T: .44 };
    sim.on({ k: 'growl', e });
    e.cd = 1.0 + rnd() * .6;
    return;
  }
  if (ax < 2.5 && Math.abs(dz) < 1.0) {
    if (e.cd <= 0) { hit(rnd() < .5 ? 'atk1' : 'atk2'); e.lj = false; e.cd = rest() * (p2 ? .6 : 1); sim.on({ k: 'growl', e }); } else hold();
  } else e.move(dx - s * 1.7, dz * 1.4, ty.sp * (p2 ? 1.25 : 1), dt);
  if (!e.busy) e.back = false;
}

export function ai(e: Body, dt: number) {
  const sim = e.sim, hero = sim.hero, rnd = sim.rnd, kn = e.type === 'kael';
  if (e.post) { e.move(0, 0, 0, dt); return; }
  if (!e.busy) e.cd -= dt;
  e.inv = Math.max(0, e.inv - dt);
  if (e.busy) {
    if (e.a === 'roll') { const v = (3 + 4.6 * (1 - ss(.08, .46, e.t))) * (.4 + .6 * ss(0, .06, e.t)); e.vx = e.rx * v; e.vz = e.rz * v; }
    else e.steer(0, 0, dt, 26);
    return;
  }
  if (kn && sim.spar && Math.hypot(hero.x - e.x, hero.z - e.z) < 7.5 && Math.abs(hero.y - e.y) < 1) { partner(e, dt); return; }
  let tg: Body | null = null, bd = 1e9;
  for (const o of sim.E) if (o !== e && !o.dead && o.team !== e.team && Math.abs(o.y - e.y) < 1.7 && Math.abs(o.x - e.x) < 13 && Math.abs(o.z - e.z) < 11) {
    const d = Math.hypot(o.x - e.x, (o.z - e.z) * 1.2) - (o === e.tg ? .6 : 0);
    if (d < bd) { bd = d; tg = o; }
  }
  if (kn && (Math.hypot(hero.x - e.x, hero.z - e.z) > 7.5 || e.lost)) tg = null;
  if (!kn && Math.hypot(e.x - e.hx, e.z - e.hz) > (e.type === 'warden' ? 12 : 10)) tg = null;
  if (tg && bd > 1.6) {
    if (tg !== e.vt || (e.vc -= dt) < 0) { e.vt = tg; e.vc = .25; e.vs = reach(e, tg); }
    if (!e.vs) tg = null;
  }
  e.tg = tg;
  if (!kn && e.type !== 'hollow') { foe(e, tg, bd, dt); return; }
  if (tg && bd < (kn ? 6.5 : 6)) {
    const dx = tg.x - e.x, dz = tg.z - e.z, rg = 1.45, ta = ATK[tg.type][tg.a];
    if (kn && ta && !ta.shot && tg.t < ta.hit && tg.t > ta.hit - .2 && bd < (ta.dz ? 3.2 : 2) && rnd() < dt * 9) {
      e.rx = -e.face; e.rz = 0; e.play('roll'); e.back = false; e.inv = .36;
      return;
    }
    if (Math.abs(dx) < rg + tg.r * .6 && Math.abs(dz) < .6) {
      if (e.cd <= 0) { e.back = false; e.face = Math.sign(dx) || 1; swing(e, rnd() < .5 ? 'atk2' : 'atk1'); e.cd = kn ? KAEL.cd : TY.hollow.cd[0] + rnd() * TY.hollow.cd[1]; }
      else { e.move(0, 0, 0, dt); e.turn(Math.sign(dx)); if (!e.busy) e.back = false; }
    } else e.move(tg.x - Math.sign(dx) * rg * .8 - e.x, dz * 1.6, kn ? 4.1 : 2.1, dt);
  } else if (kn) {
    const [tx, tz] = follow(e, dt), d = Math.hypot(tx - e.x, tz - e.z);
    if (e.lost) { e.fw = true; e.move((tx - e.x) / (d || 1), (tz - e.z) / (d || 1), Math.hypot(hero.x - e.x, hero.z - e.z) > 3 ? 7 : 4.75, dt); return; }
    if (d > 1.7) e.fw = true;
    if (d < .55) e.fw = false;
    if (e.fw) e.move((tx - e.x) / d, (tz - e.z) / d, Math.min(hero.sprint ? SPRINT.speed + .2 : 4.7, 1.6 + d * 1.5), dt);
    else { e.move(0, 0, 0, dt); if (e.a === 'idle' && Math.abs(hero.vx) < .1) e.turn(hero.face); }
  } else home(e, 1.5, dt);
}
