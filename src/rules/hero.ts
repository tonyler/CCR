// What the player's buttons and stick do.
import type { Body } from './body.ts';
import { ATK, RUN } from './data.ts';
import { swing } from './fight.ts';
import { depth, mix, ss } from './ground.ts';
import type { Wish } from './sim.ts';

// where a blow goes: the stick decides; without it, straight ahead, or at the nearest enemy if nobody is ahead
function aim(h: Body, mx: number, mz: number, ml: number) {
  const set = (x: number, z: number, k: number) => {
    if (Math.abs(z) > Math.abs(x) * k) { h.back = false; h.vw = z > 0 ? 2 : 3; }
    else { if (x) h.face = Math.sign(x); h.back = false; }
  };
  if (ml) set(mx, mz, 1.5); else { const w = h.vw; h.back = false; h.vw = w; }
  let bd = 2.3, b: Body | null = null;
  for (const o of h.sim.E) if (o.team && !o.dead && Math.abs(o.y - h.y) < 1.2) {
    const X = o.x - h.x, Z = o.z - h.z, al = X * h.ax + Z * h.az, la = Math.abs(h.vw ? X : Z);
    if (al > -.3 && al < 2.8 && la < 1.05) return;
    const d = Math.hypot(X, Z);
    if (d < bd) { bd = d; b = o; }
  }
  if (b && (!ml || (b.x - h.x) * mx + (b.z - h.z) * mz > 0)) set(b.x - h.x, b.z - h.z, 1);
}

export function heroStep(h: Body, dt: number, [mx, mz, ml]: Wish) {
  const sim = h.sim, at = ATK.hero[h.a], ro = h.a === 'roll', t = h.t, free = !h.busy, hu = h.a === 'hurt', dr = h.a === 'drink';
  h.st = Math.min(100, h.st + dt * (at || ro ? 8 : 42));
  h.inv = Math.max(0, h.inv - dt);
  // which moves may cut the current one short, and from when
  const canRoll = free || at && (t < at.hit - .03 || t > at.end) || ro && t > .35 || hu && t > .13 || dr && (t < .26 || t > .4);
  const canHit = free || at && t >= at.next || ro && t > .26 || hu && t > .18 || dr && t > .46;
  const canWalk = at && t > at.go || hu && t > .19 || dr && t > .46;
  if (sim.buf === 'roll' && canRoll && h.st <= 8 || sim.buf === 'atk' && canHit && h.st <= 6) sim.on({ k: 'tired', e: h });
  if (sim.buf === 'roll' && canRoll && h.st > 8) {
    sim.buf = '';
    h.st = Math.max(0, h.st - 22);
    h.rx = ml ? mx / ml : h.face; h.rz = ml ? mz / ml : 0;
    const up = ml ? Math.abs(h.rz) > Math.abs(h.rx) * 1.5 : !!h.vw;
    if (!ml && h.vw) { h.rx = 0; h.rz = h.az; }
    if (!up && Math.abs(h.rx) > .1) h.face = Math.sign(h.rx);
    h.play('roll');
    h.back = !up && h.rz < -.35;
    if (up) h.vw = h.rz > 0 ? 2 : 3;
    h.inv = .32; h.v0 = Math.max(0, h.vx * h.rx + h.vz * h.rz); h.pd = false; h.hop = 0;
    sim.on({ k: 'roll', e: h });
  } else if (sim.buf === 'atk' && canHit && h.st > 6) {
    sim.buf = '';
    h.st = Math.max(0, h.st - 15);
    const n = h.a === 'atk1' ? 'atk2' : h.a === 'atk2' ? 'atk3' : 'atk1';
    aim(h, mx, mz, ml);
    swing(h, n, Math.max(Math.abs(mx), Math.abs(mz)));
  } else if (sim.buf === 'flask' && free && h.fl > 0 && h.hp < h.mhp) {
    sim.buf = ''; h.fl--; h.play('drink'); h.back = false; h.dr = false;
  } else if (sim.buf === 'use' && free) { sim.buf = ''; sim.on({ k: 'use', e: h }); }
  else if (canWalk && ml && !sim.buf) { h.play('run'); h.rp = .106; }

  if (h.a === 'roll') {
    const q = h.t, v = q < .07 ? mix(h.v0, 8.7, ss(-.03, .07, q)) : RUN * .96 + (8.7 - RUN * .96) * (1 - ss(.07, .46, q));
    const e = ml ? 1 : 1 - ss(.24, .50, q) * .80, w = !h.br && depth(h.x, h.z, sim.ly) > .06 ? .85 : 1;
    h.vx = h.rx * v * e * w; h.vz = h.rz * v * e * w;
  } else if (!h.busy) h.move(mx, mz, RUN, dt);
  else if (h.a === 'drink') h.move(mx, mz, 1.8, dt);
  else h.steer(0, 0, dt, 30);
  if (h.a === 'drink' && h.t > .34 && !h.dr) { h.dr = true; h.hp = Math.min(h.mhp, h.hp + 58); sim.on({ k: 'drink', e: h }); }
}
