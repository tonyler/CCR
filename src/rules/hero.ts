// What the player's buttons and stick do.
import type { Body } from './body.ts';
import { ATK, CUT, GEAR, GUARD, HERO, PARRY, RUN, SPRINT, STAMINA } from './data.ts';
import { swing } from './fight.ts';
import { depth, mix, ss } from './ground.ts';
import { faceThreat, guarding, spend } from './shield.ts';
import type { Wish } from './sim.ts';
import { against } from './spar.ts';

// where a blow goes: the stick decides; without it, straight ahead, or at the nearest enemy if nobody is ahead
function aim(h: Body, mx: number, mz: number, ml: number) {
  const set = (x: number, z: number, k: number) => {
    if (Math.abs(z) > Math.abs(x) * k) { h.back = false; h.vw = z > 0 ? 2 : 3; }
    else { if (x) h.face = Math.sign(x); h.back = false; }
  };
  if (ml) set(mx, mz, 1.5); else { const w = h.vw; h.back = false; h.vw = w; }
  let bd = 2.3, b: Body | null = null;
  for (const o of h.sim.E) if (o !== h && against(h.sim, h, o) && !o.dead && Math.abs(o.y - h.y) < 1.2) {
    const X = o.x - h.x, Z = o.z - h.z, al = X * h.ax + Z * h.az, la = Math.abs(h.vw ? X : Z);
    if (al > -.3 && al < 2.8 && la < 1.05) return;
    const d = Math.hypot(X, Z);
    if (d < bd) { bd = d; b = o; }
  }
  if (b && (!ml || (b.x - h.x) * mx + (b.z - h.z) * mz > 0)) set(b.x - h.x, b.z - h.z, 1);
}

// Stamina comes back a moment after it was last spent. That moment is counted from the spending itself, not from the end of the move,
// and being hit does not hold it up. During a move of the body's own nothing comes back yet
function breathe(h: Body, dt: number) {
  h.rd -= dt;
  if (h.rd <= 0 && !ATK.hero[h.a] && h.a !== 'roll' && h.a !== 'parry' && h.a !== 'broken' && h.a !== 'drink') {
    h.st = Math.min(STAMINA.max, h.st + dt * STAMINA.regen * (guarding(h) ? STAMINA.guard : 1));
    if (h.st >= STAMINA.empty.until) h.ex = false;
  }
}

export function heroStep(h: Body, dt: number, [mx, mz, ml]: Wish) {
  const sim = h.sim;
  breathe(h, dt);
  if (h.ex) sim.run = false; // spent to nothing: only a new roll sprints again
  h.inv = Math.max(0, h.inv - dt);
  if (h.a === 'parry' && h.t >= PARRY.to && !h.wh) { // the parry caught nothing
    h.pr = sim.t + PARRY.again;
    if (sim.hold) h.play('guard'); else h.wh = true;
  }
  if (h.a === 'guard' && !sim.hold) h.play('idle');

  const was = h.a, free = !h.busy, cut = CUT[h.a], can = (k: 'atk' | 'roll' | 'block' | 'walk') => free || !!cut && h.t >= (cut[k] ?? Infinity);
  const b = sim.buf, move = b === 'atk' || b === 'roll' || b === 'block' ? b : '', ready = !h.ex && h.st > STAMINA.low;
  if (move && can(move) && !ready) { sim.buf = ''; sim.run = false; sim.on({ k: 'tired', e: h }); }
  else if (move === 'roll' && can('roll')) {
    sim.buf = '';
    spend(h, STAMINA.cost.roll);
    sim.run = sim.down && !h.ex; // still held: this roll runs on
    h.rx = ml ? mx / ml : h.face; h.rz = ml ? mz / ml : 0;
    const up = ml ? Math.abs(h.rz) > Math.abs(h.rx) * 1.5 : !!h.vw;
    if (!ml && h.vw) { h.rx = 0; h.rz = h.az; }
    if (!up && Math.abs(h.rx) > .1) h.face = Math.sign(h.rx);
    h.play('roll');
    h.back = !up && h.rz < -.35;
    if (up) h.vw = h.rz > 0 ? 2 : 3;
    h.inv = HERO.safe; h.v0 = Math.max(0, h.vx * h.rx + h.vz * h.rz); h.pd = false; h.hop = 0;
    sim.on({ k: 'roll', e: h });
  } else if (move === 'atk' && can('atk')) {
    sim.buf = '';
    const n = h.a === 'atk1' ? 'atk2' : h.a === 'atk2' ? 'atk3' : 'atk1';
    spend(h, STAMINA.cost[n]);
    aim(h, mx, mz, ml);
    swing(h, n, Math.max(Math.abs(mx), Math.abs(mz)));
  } else if (move === 'block' && can('block')) {
    sim.buf = '';
    if (sim.t >= h.pr && GEAR[h.gear].parries) { // too soon after a miss, or nothing to parry with: the guard comes up below
      faceThreat(h, mx, mz, ml);
      spend(h, STAMINA.cost.parry);
      h.play('parry'); h.wh = false;
      sim.on({ k: 'raise', e: h });
    }
  } else if (b === 'flask' && free && h.fl > 0 && h.hp < h.mhp) {
    sim.buf = ''; h.fl--; h.play('drink'); h.back = false; h.dr = false;
  } else if (b === 'use' && free) { sim.buf = ''; sim.on({ k: 'use', e: h }); }
  if (h.a === was && !sim.buf) { // nothing new began: a held button brings the shield up, the stick walks out of the move
    if (sim.hold && ready && h.a !== 'guard' && can('block')) { faceThreat(h, mx, mz, ml); h.play('guard'); sim.on({ k: 'raise', e: h }); }
    else if (!free && ml && can('walk')) { h.play('run'); h.rp = .106; }
  }

  if (h.a === 'roll') {
    const q = h.t, v = q < .07 ? mix(h.v0, 8.7, ss(-.03, .07, q)) : RUN * .96 + (8.7 - RUN * .96) * (1 - ss(.07, .46, q));
    const e = ml ? 1 : 1 - ss(.24, .50, q) * .80, w = !h.br && depth(h.x, h.z, sim.ly) > .06 ? .85 : 1;
    h.vx = h.rx * v * e * w; h.vz = h.rz * v * e * w;
  } else if (!h.busy) {
    const on = sim.run && !h.ex && ml >= SPRINT.tilt;
    if (on && !h.sprint) sim.on({ k: 'sprint', e: h });
    h.sprint = on;
    h.move(mx, mz, on ? SPRINT.speed : RUN, dt);
    if (on) {
      spend(h, SPRINT.drain * dt);
      if (h.ex) { h.rd = STAMINA.empty.run; sim.run = h.sprint = false; sim.on({ k: 'tired', e: h }); } // out of breath: on at a run, and only a new roll sprints again
    }
  }
  else if (h.a === 'drink') h.move(mx, mz, HERO.sipWalk, dt);
  else if (h.a === 'guard') h.move(mx, mz, GUARD.walk, dt);
  else h.steer(0, 0, dt, 30);
  if (h.a === 'drink' && h.t > HERO.sipAt && !h.dr) { h.dr = true; h.hp = Math.min(h.mhp, h.hp + HERO.sip); sim.on({ k: 'drink', e: h }); }
}
