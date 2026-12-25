// Fights that are played the same way every time. Each one drives `s`, a Sim.
import { FOES } from './places.mjs';

export const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const none = [0, 0, 0], KINDS = ['hollow', 'archer', 'sentinel', 'wolf', 'warden'];
const tap = s => { s.press('roll'); s.release('roll'); }; // rolls, and does not run on
const SPOT = [-38, 2.5]; // open, level, dry ground in the west

// hero at SPOT; Kael is taken out unless the fight wants him
function setup(s, foes, { kael = false, hp = 120, at = SPOT } = {}) {
  s.begin({ x: at[0], z: at[1], hp, fl: 3 }, { x: at[0] - 1.4, z: at[1] + .4 });
  if (!kael) s.E = s.E.filter(e => e !== s.kael);
  s.foes(foes.map(([t, dx, dz, c]) => [t, at[0] + dx, at[1] + dz, c]));
  s.state = 'play';
}
const combo = kind => ({ steps: 480, setup(s) { setup(s, [[kind, 1.3, 0]]); for (const e of s.E) if (e.team) e.cd = 99; }, play(s, i) { if (i < 200 && i % 10 === 0) s.press('atk'); return none; } });
const attack = (kind, a, dist, roll) => ({ steps: 300, setup(s) { setup(s, [[kind, dist, 0]]); }, play(s, i) {
  const e = s.E[1];
  if (i === 1) { e.a = 'idle'; e.back = false; e.face = -1; e.tg = s.hero; if (kind === 'archer') { e.play(a); e.did = new Set(); } else s.swing(e, a); }
  if (i > 1) e.cd = 99;
  if (i === roll) tap(s);
  return none;
} });

export const scenarios = {};
for (const k of KINDS) scenarios['combo on ' + k] = combo(k);
export const ATTACKS = [['hollow', 'atk1', 1.4], ['hollow', 'atk2', 1.4], ['archer', 'atk1', 4], ['sentinel', 'atk1', 1.6], ['sentinel', 'atk2', 1.1], ['wolf', 'atk1', 2.4], ['warden', 'atk1', 2], ['warden', 'atk2', 2]];
for (const [k, a, d] of ATTACKS) {
  scenarios[`${k} ${a}`] = attack(k, a, d);
  for (const r of [20, 40, 50, 75, 90, 95]) scenarios[`${k} ${a}, roll at step ${r}`] = attack(k, a, d, r);
}
scenarios['stamina: roll until empty, then wait'] = { steps: 900, setup(s) { setup(s, []); }, play(s, i) { if (i < 500 && i % 5 === 0) tap(s); return i < 250 ? [1, 0, 1] : [-1, 0, 1]; } };
scenarios['stamina: attack until empty, then wait'] = { steps: 1200, setup(s) { setup(s, []); }, play(s, i) { if (i < 800 && i % 5 === 0) s.press('atk'); return none; } };
scenarios.flask = { steps: 900, setup(s) { setup(s, []); s.hero.hp = 20; }, play(s, i) { if (i % 150 === 5) s.press('flask'); if (i === 315) tap(s); return i > 100 ? [.5, .5, .7] : none; } };
scenarios['death of the hero'] = { steps: 900, setup(s) { setup(s, [['hollow', 1.4, 0], ['sentinel', -1.6, 0]], { hp: 40 }); }, play: () => none };
scenarios['Warden under half health leaps'] = { steps: 1500, setup(s) { setup(s, [['warden', 5, 0]], { hp: 400 }); s.E[1].hp = 300; }, play: () => none };
scenarios['Warden falls'] = { steps: 1200, setup(s) { setup(s, [['warden', 1.8, 0], ['archer', 6, 0]], { hp: 4000 }); s.E[1].hp = 60; }, play(s, i) { if (i % 12 === 0) s.press('atk'); return none; } };

// the shield: tapped, held, and held for ever, against everything that swings
for (const [k, a, d] of ATTACKS) for (const [how, down, up] of [['parry', 1, 8], ['block', 1, 400]]) {
  const c = attack(k, a, d), at = { hollow: 45, archer: 90, sentinel: a === 'atk1' ? 50 : 36, wolf: 45, warden: a === 'atk1' ? 95 : 78 }[k], from = how === 'parry' ? at : 5;
  scenarios[`${k} ${a}, ${how}`] = { ...c, play(s, i) { if (i === from) s.press('block'); if (i === from + up) s.release('block'); return c.play(s, i); } };
}
// long fights with random buttons, against everybody at once, Kael included
for (let n = 1; n <= 12; n++) scenarios['brawl ' + n] = brawl(n, SPOT);
// the same on real ground: bridge, river, snow, ice, both caves and the forge, with every enemy at home
const SPOTS = [[2, -1.2], [-3, 16], [2.9, -19], [28, -17], [8, -41], [0, -13.6, -9], [-18, -35, -9], [44, 2.2]];
SPOTS.forEach((p, i) => scenarios[`world ${i + 1}`] = brawl(50 + i, p, true));
function brawl(n, at, world) {
  let r, w, hold;
  return { steps: 3600, seed: n * 977, setup(s) {
    r = dice(n * 7919); w = none; hold = 0;
    setup(s, world ? [] : [['hollow', 4, 1], ['archer', 7, -1], ['wolf', -5, 1], ['sentinel', 5, 2], ...(n % 3 ? [] : [['warden', -7, 0]])], { kael: true, hp: 900, at });
    if (world) { s.foes(FOES); s.put(s.hero, at[0], at[1], at[2]); s.put(s.kael, s.hero.x - 1.4, s.hero.z + .4, s.hero.y); }
  }, play(s) {
    if (hold-- <= 0) { hold = 15 + r() * 90; const a = r() * 6.283, m = r() < .25 ? 0 : .3 + r() * .7; w = m ? [Math.cos(a) * m, Math.sin(a) * m, m] : none; }
    const q = r();
    if (q < .05) s.press('atk'); else if (q < .058) tap(s); else if (q < .06) s.press('flask'); else if (q < .07) s.press('block'); else if (q < .085) s.release('block');
    return w;
  } };
}

// sprint, the other ways to defend, and sparring
scenarios['sprint until empty, then wait'] = { steps: 1200, setup(s) { setup(s, []); }, play(s, i) { if (i === 5) s.press('roll'); if (i === 900) s.release('roll'); if (i === 1000) s.press('roll'); return i < 600 ? [1, 0, 1] : [-.6, .8, 1]; } };
scenarios['sprint with Kael, away from a Hollow and back into it'] = { steps: 900, setup(s) { setup(s, [['hollow', -3, 0]], { kael: true }); }, play(s, i) { if (i === 5 || i === 420) s.press('roll'); if (i === 300 || i === 600) s.release('roll'); if (i > 600 && i % 50 === 0) s.press('atk'); return i < 300 ? [1, 0, 1] : i < 600 ? [-1, 0, 1] : none; } };
for (const gear of ['two', 'wood']) for (const how of ['parry', 'block']) { const c = scenarios[`hollow atk1, ${how}`]; scenarios[`hollow atk1, ${how}, ${gear}`] = { ...c, setup(s) { c.setup(s); s.hero.gear = gear; } }; }
scenarios['sparring with random buttons'] = { steps: 6000, seed: 31, setup(s) { setup(s, [], { kael: true }); s.startSpar(); this.r = dice(77); }, play(s) {
  const q = this.r(), d = s.kael.x - s.hero.x;
  if (q < .012) s.press('atk'); else if (q < .018) tap(s); else if (q < .03) s.press('block'); else if (q < .05) s.release('block');
  return Math.abs(d) > 1.6 ? [Math.sign(d), 0, 1] : none;
} };

const T = 1 / 120;
// plays one, calling look after every step
export function run(make, name, look) {
  const c = scenarios[name], s = make(dice(c.seed || 4242));
  c.setup(s);
  for (let i = 0; i < c.steps; i++) { s.step(T, c.play(s, i)); look(s, i); }
  return s;
}
export const view = s => s.E.map(e => [e.type, e.a, e.hp, e.st || 0, e.x, e.z, e.y, e.t, e.vx, e.vz, e.kx, e.kz, e.face, e.view, e.hop, e.stop, e.inv || 0, e.cd, e.alpha, e.br, e.dead ? 1 : 0, e.rp, e.tn])
  .concat(s.shots.map(o => ['arrow', o.x, o.y, o.z, o.vz]), s.waves.map(w => ['wave', w.x, w.z, w.r, w.R]), [['fight', s.state, s.slow, s.kills, s.felled, s.t, s.hero.fl, s.hero.y]]);

// what goes in golden.json: every change of action, health or stamina as it happens, and full positions now and then
export function record(make, name) {
  const log = [], poses = [], was = new Map(), ids = new Map();
  let shots = 0;
  run(make, name, (s, i) => {
    for (const e of s.E) {
      if (!ids.has(e)) ids.set(e, ids.size);
      const o = was.get(e) || {}, n = { a: e.a, hp: e.hp, busy: e.t < (o.t ?? 0) };
      const drop = e === s.hero && e.st < (o.st ?? 100) - 1;
      if (n.a !== o.a || n.hp !== o.hp || n.busy || drop) log.push([i, ids.get(e), e.a, e.hp, ...(e === s.hero ? [+e.st.toFixed(6)] : [])].join(' '));
      was.set(e, { ...n, t: e.t, st: e.st });
    }
    if (s.shots.length !== shots) log.push(`${i} arrows ${shots = s.shots.length}`);
    if ((i + 1) % (scenarios[name].steps / 6) === 0) poses.push(s.E.filter(e => !e.far).map(e => [ids.get(e), +e.x.toFixed(5), +e.z.toFixed(5), +e.y.toFixed(5)].join(' ')).join(', ') + ` | ${s.state} kills ${s.kills}`);
  });
  return { log, poses };
}
