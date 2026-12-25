// Sparring with wooden swords: Hero against Kael. Blows between the two push and stagger but take no health.
// The four lessons come one after another; after the last one they simply go on until someone stops it.
import type { Body } from './body.ts';
import { SPAR, TY, type Foe, type Lesson } from './data.ts';
import type { Event } from './events.ts';
import { swing, type Source } from './fight.ts';
import type { Sim } from './sim.ts';

export interface Spar {
  lesson: Lesson | 'done';
  n: number; need: number; // how often it has worked in this lesson, and how often it has to
  count: Record<Lesson, number>; // everything the hero managed, in any lesson
  touched: number; // blows of Kael's that landed
}
const LESSONS = Object.keys(SPAR.need) as Lesson[];

const sparring = (sim: Sim, a: unknown, b: unknown) => !!sim.spar && (a === sim.hero && b === sim.kael || a === sim.kael && b === sim.hero);
// can a hurt b: enemies always, and the two who spar
export const against = (sim: Sim, a: Source, b: Source) => a.team !== b.team || sparring(sim, a, b);
export const harmless = sparring;

const say = (sim: Sim) => { const { lesson, n, need } = sim.spar!; sim.on({ k: 'spar', lesson, n, need }); };
// is an enemy after someone right now
export const alarm = (sim: Sim) => sim.E.some(e => e.team === 1 && !e.dead && !e.far && !!e.tg && !e.tg.dead
  && Math.hypot(e.tg.x - e.x, e.tg.z - e.z) < TY[e.type as Foe].see);

export function startSpar(sim: Sim): boolean {
  const k = sim.kael;
  if (sim.spar || k.dead || !sim.E.includes(k) || alarm(sim)) return false;
  const was = sim.hero.gear;
  if (!sim.equip('wood')) return false;
  sim.gear0 = was;
  sim.spar = { lesson: LESSONS[0], n: 0, need: SPAR.need[LESSONS[0]], count: { hit: 0, block: 0, parry: 0, roll: 0 }, touched: 0 };
  k.cd = SPAR.rest;
  say(sim);
  return true;
}

// back to normal, whoever or whatever ended it
export function stopSpar(sim: Sim) {
  const s = sim.spar;
  if (!s) return;
  sim.spar = null;
  sim.hero.gear = sim.gear0;
  if (sim.kael.a === 'atkw' || sim.kael.a === 'stun') sim.kael.play('idle');
  sim.on({ k: 'spar', lesson: 'stop', n: s.n, need: s.need });
}
export function watch(sim: Sim) { if (sim.spar && (sim.hero.dead || sim.kael.dead || alarm(sim))) stopSpar(sim); }

function shown(sim: Sim, ev: Event): Lesson | '' {
  if (ev.k === 'hit') return ev.e === sim.kael && ev.from === sim.hero ? 'hit' : '';
  if (ev.k === 'block' || ev.k === 'parry') return ev.e === sim.hero && ev.from === sim.kael ? ev.k : '';
  return ev.k === 'dodge' && ev.e === sim.hero ? 'roll' : '';
}
// every report of the fight passes here; only what the current lesson asks for moves it on
export function learn(sim: Sim, ev: Event) {
  const s = sim.spar;
  if (!s) return;
  if (ev.k === 'hit' && ev.e === sim.hero && ev.from === sim.kael) s.touched++;
  const did = shown(sim, ev);
  if (!did) return;
  s.count[did]++;
  if (did !== s.lesson) return;
  if (++s.n >= s.need) {
    const next = LESSONS[LESSONS.indexOf(did) + 1];
    s.lesson = next || 'done'; s.n = 0; s.need = next ? SPAR.need[next] : 0;
    sim.kael.cd = Math.max(sim.kael.cd, SPAR.rest); // a breath to read what comes next
  }
  say(sim);
}

// Kael as a partner: stands to be hit first, then comes to the hero's side and swings slowly enough to read
export function partner(e: Body, dt: number) {
  const sim = e.sim, h = sim.hero, dx = h.x - e.x, dz = h.z - e.z, s = Math.sign(dx) || 1, near = Math.abs(dx) < SPAR.reach && Math.abs(dz) < .5;
  if (near || sim.spar!.lesson === 'hit' && Math.hypot(dx, dz) < 4) {
    e.move(0, 0, 0, dt); e.turn(s);
    if (e.busy) return;
    e.back = false;
    if (near && e.cd <= 0 && sim.spar!.lesson !== 'hit') { e.face = s; swing(e, 'atkw'); e.cd = SPAR.rest; }
  } else {
    const x = dx - s * SPAR.reach * .75, l = Math.hypot(x, dz) || 1;
    e.move(x / l, dz / l, Math.min(SPAR.walk, .8 + l * 2), dt);
  }
}
