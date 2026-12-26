// One fighter: how it walks, turns, stands on the ground and takes a blow.
import * as L from '../land.js';
import { ATK, DUR, FREE, HERO, MV, POISE, SPRINT, STAMINA, TY, type Foe, type Gear, type Kind } from './data.ts';
import type { Blow } from './events.ts';
import { onDeath, type Source } from './fight.ts';
import { cl, DECKS, depth } from './ground.ts';
import { defend, isOpen, openDmg } from './shield.ts';
import type { Sim } from './sim.ts';
import { harmless } from './spar.ts';

export interface Lunge { x: number; z: number; t0: number; T: number }

export class Body {
  sim: Sim;
  type: Kind;
  team = 1; // 0 hero and Kael, 1 enemies
  x: number; z: number; y!: number;
  px: number; pz: number; // one step ago
  hx: number; hz: number; // home
  gx?: number; gz?: number; // last good place to stand
  br = 0; // on bridge 1, 2 or 3
  stuck = 0;
  r = .42;
  hp = 0; mhp = 0; st = 0; fl = 0;
  face = 1; vw = 0; _b = false;
  a = 'idle'; t: number; // action, and how long it has run
  post = false; // true: stays where he is and waits
  rp = 0; tn = 0; hop = 0; alpha = 1; // pose: run cycle, turn, height of a jump, fading after death
  fc = 0; // cannot turn yet
  stop = 0; // frozen by contact
  cd = 0; inv = 0;
  vx = 0; vz = 0; kx = 0; kz = 0; // own speed, and speed from a push
  L: Lunge | null = null;
  did: Set<Body> | null = null; // already struck by this blow
  sw = false; th = false; // this blow has swung, has met the ground
  pd = false; dr = false; // this roll has dodged, this flask has worked
  rx = 0; rz = 0; v0 = 0; // roll
  far = false; wet = false; dead = false; dt = 0;
  rd = 0; ex = false; // wait before stamina returns, spent to nothing
  gear: Gear = 'shield'; sprint = false; // the player only
  pr = 0; wh = false; // no new parry before this moment, this parry has missed
  fed = 0; ft = -9; // blows in a row that stopped this enemy, and when it was last hit
  po = 0; gd = 0; alt = false; lj = false; vt0 = 0;
  // enemies and Kael
  ag = false; fw = false; bk = 0; or?: number; tz = 0;
  tg: Body | null = null; vt: Body | null = null; vc = 0; vs = false;
  rc = 0; straight = 0; mvx?: number; mvz = 0; mt = 0; lost = 0;

  constructor(sim: Sim, type: Kind, x: number, z: number, o: { hp: number; team?: number; r?: number; face?: number; st?: number; fl?: number }) {
    this.sim = sim; this.type = type;
    this.x = this.px = this.hx = x; this.z = this.pz = this.hz = z;
    this.t = sim.rnd() * 1.5;
    Object.assign(this, o);
    this.mhp = this.hp;
    sim.on({ k: 'spawn', e: this });
    sim.E.push(this);
  }

  // vw is set while the body faces straight up (3) or down (2); ax, az is where it points
  get back() { return this._b; }
  set back(v: boolean) { this._b = v; this.vw = 0; }
  get view() { return this.vw || (this._b ? 1 : 0); }
  get ax() { return this.vw ? 0 : this.face; }
  get az() { return this.vw === 2 ? 1 : this.vw === 3 ? -1 : 0; }
  get busy() { return !FREE[this.a]; }
  get dur() { return DUR[this.type][this.a]; }

  play(a: string, t = 0) {
    this.a = a; this.t = t; this.did = null; this.sw = false; this.L = null;
    if (!FREE[a]) { this.tn = 0; this.sprint = false; }
  }

  turn(s: number) {
    if (!s || s === this.face || this !== this.sim.hero && this.fc > 0) return;
    this.face = s;
    this.fc = TY[this.type as Foe] ? TY[this.type as Foe].tc : .22;
    if (!this.busy) { this.tn = .1; this.sim.on({ k: 'turn', e: this, s }); }
  }

  // velocity runs towards the wanted velocity: a hard first push, quick pick-up, harder braking on a reversal
  steer(tx: number, tz: number, dt: number, b?: number) {
    const m = MV[this.type], l = Math.hypot(tx, tz), v = Math.hypot(this.vx, this.vz);
    if (l > .4 && v < l * .35) { this.vx = tx * .35; this.vz = tz * .35; }
    const ex = tx - this.vx, ez = tz - this.vz, d = Math.hypot(ex, ez);
    if (d < 1e-5) return;
    const a = l < .05 ? (b || m.br) : this.vx * tx + this.vz * tz < 0 ? m.ac * 1.8 : m.ac, k = Math.min(1, a * dt / d);
    this.vx += ex * k; this.vz += ez * k;
  }

  move(dx: number, dz: number, sp: number, dt: number) {
    const sim = this.sim, wet = this.wet = !this.br && depth(this.x, this.z, sim.ly) > .06;
    if (wet) sp *= .74;
    let l = Math.hypot(dx, dz);
    if (l > 1) { dx /= l; dz /= l; l = 1; }
    const go = l > .05 && sp > 0;
    this.steer(go ? dx * sp : 0, go ? dz * sp : 0, dt);
    if (this.busy) return;
    const v = Math.hypot(this.vx, this.vz * .86);
    if (go) {
      const X = Math.abs(dx), Z = Math.abs(dz), v0 = this.vw;
      let vw = Z > X * (v0 ? 1.2 : 1.7) ? (dz > 0 ? 2 : 3) : 0;
      if (this !== sim.hero && vw !== v0 && sim.t < this.vt0) vw = v0;
      if (vw !== v0) { this.vt0 = sim.t + .3; this.tn = .1; }
      if (!vw && X > .15) this.turn(Math.sign(dx));
      this._b = dz < -.35 ? true : dz > -.15 ? false : this._b;
      this.vw = vw;
      if (this.a === 'idle' || this.a === 'stop' || this.a === 'rst') this.play('go');
      else if ((this.a === 'go' || this.a === 'rgo') && this.t >= this.dur) { this.play('run'); this.rp = .106; }
      if (this.a === 'run') {
        const f = Math.floor(this.rp * 2);
        // the legs follow the ground really covered, the same in every direction
        this.rp += Math.max(v, .6) * dt / (this.sprint ? SPRINT.D : MV[this.type].D);
        if (Math.floor(this.rp * 2) !== f) sim.on({ k: 'step', e: this });
      }
    } else if (this.a === 'run' || this.a === 'go' || this.a === 'rgo') {
      this.play(v > 1.6 ? 'stop' : 'idle');
      sim.on({ k: 'halt', e: this, v });
    }
  }

  // keep the body on ground it can stand on: out of walls and solid things, off cliff edges, between the rails of a bridge
  clampPos() {
    const y = this.y ?? this.sim.ly, gx = this.gx ?? this.x, gz = this.gz ?? this.z, cave = L.inCave(gx, gz, y);
    let x = this.x, z = this.z;
    if (!cave) for (let i = 0; i < 3; i++) {
      const [X, Z, b] = DECKS[i];
      if (Math.abs(x - X) >= 5.2 || Math.abs(z - Z) > 1.62 || Math.abs(y - b - .9) > 1.6) { if (this.br === i + 1) this.br = 0; continue; }
      if (Math.abs(x - X) < 4.75) {
        if (this.br === i + 1) z = cl(z, Z - .72, Z + .80);
        else z = Z + (z < Z ? -1.62 : 1.62);
      } else this.br = Math.abs(z - Z) < .95 ? i + 1 : 0;
    } else this.br = 0;
    if (this.br) { this.x = this.gx = x; this.z = this.gz = z; return; }
    for (let k = 0; k < 2; k++) {
      for (const s of this.sim.around(x, z)) {
        if (s[3] !== cave) continue;
        const dx = x - s[0], dz = (z - s[1]) * 1.15, d = Math.hypot(dx, dz), R = s[2] + this.r * .7;
        if (d < R && d > .001) { x = s[0] + dx / d * R; z = s[1] + dz / d * R / 1.15; }
      }
      if (!L.fix(x, z, y)) { x = gx; z = gz; this.stuck++; break; }
      x = L.OUT[0]; z = L.OUT[1];
    }
    if (this.gx !== undefined && Math.abs(L.surf(x, z, y) - y) > .75) { x = gx; z = gz; }
    this.x = this.gx = x; this.z = this.gz = z;
  }

  // a blow arrives. False when it did not touch the body
  hurt(dmg: number, from: Source, c: Blow): boolean {
    const sim = this.sim;
    if (this.dead) return false;
    if (this.inv > 0) {
      if (this === sim.hero && this.a === 'roll' && !this.pd) {
        this.pd = true; this.st = Math.min(STAMINA.max, this.st + HERO.dodge); sim.slow = .22;
        sim.on({ k: 'dodge', e: this });
      }
      return false;
    }
    if (from.team && !this.team && sim.ease * sim.coat !== 1) dmg = dmg * sim.ease * sim.coat | 0;
    if (this.team && !from.team && sim.edge !== 1) dmg = Math.max(1, dmg * sim.edge | 0);
    if (harmless(sim, from, this)) dmg = 0;
    if (this.team && this.post) for (const e of sim.E) if (e.team) e.post = false; // whoever waits is woken by a blow, and wakes the rest
    if (this === sim.hero && defend(this, dmg, from, c)) return true;
    if (this.type === 'sentinel' && this.guard(from) && !this.block(dmg, from, c)) return true;
    const ty = TY[this.type as Foe];
    dmg = openDmg(this, dmg);
    this.hp -= dmg;
    const f = Math.sign(this.x - from.x) || from.face, dead = this.hp <= 0;
    const q = c.kb * (dead ? 1.35 : 1) * (ty ? ty.w : 1);
    this.kx = from.vw ? cl((this.x - from.x) * 1.2, -.4, .4) * q : f * q;
    this.kz = from.vw ? from.az! * q * 1.15 : 0;
    this.vx = this.vz = 0;
    from.stop = Math.max(from.stop, c.st + (dead ? .045 : 0));
    if (from.a.startsWith('atk') && !c.big) from.t = Math.max(from.t, c.hit + (from.team ? .0145 : .0085));
    this.stop = this.type === 'warden' && !dead ? .03 : c.st + (dead ? .06 : .02);
    sim.on({ k: 'hit', e: this, from, c, dmg, dead });
    if (dead) { this.hp = 0; this.dead = true; this.play('die'); onDeath(sim, this, from); }
    else if (this.stag(dmg, from, c)) {
      this.turn(-f); this.face = -f; this.alt = !this.alt;
      this.play(this.type === 'sentinel' && c.big ? 'open' : this.type === 'hollow' && this.alt ? 'hurtb' : 'hurt');
      this.back = false;
      if (this === sim.hero) this.inv = HERO.hurtSafe;
    }
    return true;
  }

  // does this blow interrupt what the body is doing
  stag(dmg: number, from: Source, c: Blow): boolean {
    if (isOpen(this)) return false; // already stands open, for as long as it was going to
    const a = this.a.startsWith('atk'), t = this.t, h = a ? ATK[this.type][this.a].hit : 0;
    if (this.type === 'warden') {
      this.po += dmg;
      if (this.po > POISE && !(a && t > h - .2 && t < h + .1)) { this.po = 0; return true; }
      return false;
    }
    if (this.type === 'sentinel') return !!c.big || !a;
    if (!this.team) return true;
    if (from.type === 'kael') return false; // Kael wears enemies down, the player stops them
    const now = this.sim.t, late = now - this.ft > 1.2;
    this.ft = now;
    if (late) this.fed = 0;
    // light blows do not stop one that is already swinging, nor stop anyone for ever
    if (!c.big && (a && t > .2 && t < h + .1 || this.fed >= TY[this.type as Foe].grit)) { this.cd = Math.min(this.cd, 0); return false; }
    this.fed++;
    return true;
  }

  guard(from: Source) {
    return !this.dead && !this.a.startsWith('atk') && this.a !== 'open' && this.a !== 'hurt' && (from.x - this.x) * this.face > -.15;
  }

  block(dmg: number, from: Source, c: Blow): boolean {
    const sim = this.sim, f = Math.sign(this.x - from.x) || from.face;
    this.gd += c.big ? 6 : 1;
    if (this.gd >= 6) {
      this.gd = 0; this.play('open'); this.back = false; this.kx = f * 3.4;
      this.stop = c.st + .03; from.stop = Math.max(from.stop, c.st + .02);
      this.hp = Math.max(1, this.hp - (dmg * .4 | 0));
      sim.on({ k: 'guardbreak', e: this, from, c, dmg: dmg * .4 | 0 });
      return false;
    }
    if (this.a !== 'block' || this.t > .05) this.play('block');
    this.back = false;
    if (from.vw) { this.kz = from.az! * 1.3; from.kz = -from.az! * 1.8; } else { this.kx = f * 1.3; from.kx = -f * 1.6; }
    from.stop = Math.max(from.stop, c.st);
    this.cd = Math.min(this.cd, .6); // strikes back soon, but not before the third blow of a combo
    sim.on({ k: 'block', e: this, from, c, dmg: 0 });
    return false;
  }
}
