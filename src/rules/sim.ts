// One fight, start to end. No drawing, sound, page or clock in here: dice, solid things and time all come from outside,
// so the browser and a server can run the same rules, and a test can repeat a fight exactly.
import { ai, type Spot } from './ai.ts';
import { Body } from './body.ts';
import { BUFFER, COMBO, GUARD, HERO, KAEL, STAMINA, TY, type Foe, type Gear } from './data.ts';
import type { Event } from './events.ts';
import { atkStep, shotGone, stepShots, stepWaves, type Shot, type Wave } from './fight.ts';
import { DECKS, ground, groundOrDeck, mix, ss, type Around } from './ground.ts';
import { heroStep } from './hero.ts';
import { alarm, learn, startSpar, stopSpar, watch, type Spar } from './spar.ts';

export type Button = 'atk' | 'roll' | 'block' | 'flask' | 'use';
export type Wish = [x: number, z: number, amount: number]; // where the stick points, and how far, 0 to 1
export type Place = [type: Foe, x: number, z: number, below?: number];

export class Sim {
  rnd: () => number; // 0 up to 1, like Math.random
  around: Around;
  on: (ev: Event) => void;
  E: Body[] = [];
  hero!: Body;
  kael!: Body;
  shots: Shot[] = [];
  waves: Wave[] = [];
  crumbs: Spot[] = []; // where the hero walked
  state: 'title' | 'play' | 'dead' = 'title';
  t = 0;
  dt = 0; // length of the last step, shorter in slow motion
  slow = 0; // slow motion left
  kills = 0;
  felled = false; // the Warden is beaten
  ease = 1; // how hard enemies hit: 1 as written, less for a gentler place
  edge = 1; // how hard hero and Kael hit with what they carry
  coat = 1; // how much of a blow gets through what they wear
  buf: Button | '' = '';
  bufT = 0;
  hold = false; // the block button is down
  down = false; // the roll button is down
  run = false; // and its roll goes on into a sprint
  spar: Spar | null = null; // sparring with Kael
  gear0: Gear = 'shield'; // what the hero carried before sparring
  ly = 99; // height of whoever is acting

  constructor(o: { rnd: () => number; around?: Around; on?: (ev: Event) => void }) {
    this.rnd = o.rnd;
    this.around = o.around || (() => []);
    const on = o.on || (() => {});
    this.on = ev => { on(ev); learn(this, ev); };
  }

  // a press a little too early is kept until the current move lets go of the player
  press(k: Button) { this.buf = k; this.bufT = k === 'atk' ? COMBO : BUFFER; if (k === 'block') this.hold = true; if (k === 'roll') this.down = true; }
  // only block and roll care about being let go
  release(k: Button) { if (k === 'block') this.hold = false; if (k === 'roll') this.down = this.run = false; }

  // change what the hero defends with. Not in a fight, not in the middle of a move, not while sparring
  equip(g: Gear): boolean {
    const h = this.hero;
    if (this.spar || h.dead || h.busy || alarm(this)) return false;
    h.gear = g;
    return true;
  }
  startSpar(): boolean { return startSpar(this); }
  stopSpar() { stopSpar(this); }

  // a new life: hero and Kael, nobody else yet
  begin(hero: { x: number; z: number; hp?: number; fl?: number; gear?: Gear }, kael: { x: number; z: number }) {
    stopSpar(this);
    this.run = false;
    for (const e of this.E) this.on({ k: 'gone', e });
    this.E = [];
    for (const o of [...this.shots]) shotGone(this, o);
    this.waves = []; this.crumbs.length = 0; this.ly = 99; this.kills = 0; this.slow = 0;
    this.hero = new Body(this, 'hero', hero.x, hero.z, { hp: hero.hp ?? HERO.hp, team: 0, st: STAMINA.max, fl: hero.fl ?? HERO.flasks });
    this.hero.gear = hero.gear ?? 'shield';
    this.kael = new Body(this, 'kael', kael.x, kael.z, { hp: KAEL.hp, team: 0 });
    this.put(this.hero, hero.x, hero.z);
    this.put(this.kael, kael.x, kael.z);
  }

  clearFoes() {
    for (const e of this.E) if (e.team) this.on({ k: 'gone', e });
    this.E = this.E.filter(e => !e.team);
    for (const o of [...this.shots]) shotGone(this, o);
    this.waves = [];
  }

  // all enemies back to where they live, except a beaten Warden
  foes(list: Place[]) {
    this.clearFoes();
    for (const [t, x, z, c] of list) {
      if (t === 'warden' && this.felled) continue;
      const e = new Body(this, t, x, z, { hp: TY[t].hp, r: TY[t].r, face: x < this.hero.x ? 1 : -1 });
      e.y = ground(x, z, c ? -9 : 99);
      e.cd = .4 + this.rnd() * .6;
      for (let i = 0; i < 6; i++) e.clampPos();
      e.px = e.hx = e.x; e.pz = e.hz = e.z;
    }
  }

  // stand somewhere at once
  put(e: Body, x: number, z: number, y = 99) {
    Object.assign(e, { x, z, px: x, pz: z, vx: 0, vz: 0, kx: 0, L: null, gx: undefined, gz: undefined, stop: 0, hop: 0, br: 0 });
    for (let i = 0; i < 3; i++) { const q = DECKS[i]; if (Math.abs(x - q[0]) < 4.75 && Math.abs(z - q[1]) < .95) e.br = i + 1; }
    e.y = e.br ? groundOrDeck(x, z, y) : ground(x, z, y);
    for (let i = 0; i < 5; i++) e.clampPos();
    e.px = e.x; e.pz = e.z;
    e.y = e.br ? groundOrDeck(e.x, e.z, e.y) : ground(e.x, e.z, e.y);
    this.on({ k: 'put', e });
  }

  // one fixed step, STEP seconds long
  step(raw: number, wish: Wish) {
    this.t += raw;
    if (this.hero.stop <= 0 && (this.bufT -= raw) < 0) this.buf = '';
    let dt = raw;
    if (this.slow > 0) { this.slow -= raw; dt *= .35; }
    this.dt = dt;
    const hero = this.hero;
    for (const e of this.E) {
      e.px = e.x; e.pz = e.z;
      e.far = e !== hero && (Math.abs(e.x - hero.x) > 24 || Math.abs(e.z - hero.z) > 32);
      if (e.far && e !== this.kael) continue;
      this.ly = e.y;
      if (e.stop > 0) { e.stop -= raw; continue; }
      e.t += dt; e.fc -= dt; e.tn = Math.max(0, e.tn - dt); e.hop = 0;
      if (e.dead) {
        e.t = Math.min(e.t, e.dur);
        e.steer(0, 0, dt, 20);
        if (e !== hero && e.t >= e.dur) { e.dt += dt; if (e.team) e.alpha = 1 - (e.type === 'warden' ? ss(3, 6, e.dt) : ss(1.0, 2.4, e.dt)); }
      } else {
        if ((e.busy || e.a === 'stop' || e.a === 'rst') && e.t >= e.dur) if (e === hero && this.hold && e.a.startsWith('jolt')) e.play('guard', GUARD.up); else e.play(e.a === 'roll' ? e === hero && wish[2] ? 'rgo' : 'rst' : 'idle');
        if (e === hero) heroStep(e, dt, wish);
        else if (this.state === 'play' || this.state === 'dead' && e.team) ai(e, dt);
        else if (!e.busy) e.move(0, 0, 0, dt);
        if (e.a.startsWith('atk') && e.did) atkStep(e);
      }
      if (e.L) {
        const u = (e.t - e.L.t0) / e.L.T;
        if (u >= 0 && u < 1) { const k = 2 * (1 - u) / e.L.T * dt; e.x += e.L.x * k; e.z += e.L.z * k; }
      }
      e.x += (e.vx + e.kx) * dt; e.z += (e.vz + e.kz) * .86 * dt;
      const q = Math.exp(-dt * 9.5);
      e.kx *= q; e.kz *= q;
      if (e.alpha > .02) e.clampPos();
      // bodies push each other apart
      for (const o of this.E) if (o !== e && !o.far && !o.dead && !e.dead && Math.abs(o.y - e.y) < 1.2 && e.a !== 'roll' && o.a !== 'roll') {
        const pals = e.team === 0 && o.team === 0, dx = e.x - o.x, dz = (e.z - o.z) * 1.4, d = Math.hypot(dx, dz), r = (e.r + o.r) * (pals ? 1.1 : .85);
        if (d < r && d > .01) { const m = Math.min(r - d, dt * 5) * (pals ? (e === hero ? 0 : 1) : .5); e.x += dx / d * m; e.z += dz / d * m / 1.4; }
      }
      const y = e.br ? groundOrDeck(e.x, e.z, this.ly) : ground(e.x, e.z, this.ly);
      e.y = mix(e.y, y, 1 - Math.exp(-dt * 22));
    }
    this.ly = hero.y;
    const l = this.crumbs[this.crumbs.length - 1];
    if (!l || Math.hypot(l.x - hero.x, l.z - hero.z) > .45) {
      this.crumbs.push({ x: hero.x, z: hero.z, y: hero.y, br: hero.br });
      if (this.crumbs.length > 70) this.crumbs.shift();
    }
    stepShots(this, dt);
    stepWaves(this, dt);
    watch(this);
  }
}
