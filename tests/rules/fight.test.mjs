// The rules in plain numbers. Dice always show .5, so a blow does exactly its listed damage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { ATK, DUR, STEP, TY } from '../../src/rules/data.ts';
import { swing } from '../../src/rules/fight.ts';
import { newGame } from './new-game.mjs';

const X = -38, Z = 2.5; // open level ground
// the hero, and enemies standing beside; `did` is what the rules reported, with the step it happened in
function fight(foes = [], hero = {}) {
  const did = [], s = newGame(() => .5, ev => did.push({ ...ev, i }));
  let i = 0;
  s.begin({ x: X, z: Z, hp: 120, fl: 3 }, { x: X - 1.4, z: Z });
  s.E = [s.hero];
  s.foes(foes.map(([t, dx]) => [t, X + dx, Z]));
  Object.assign(s.hero, hero);
  s.state = 'play';
  for (const e of s.E) if (e.team) e.cd = 99; // nobody attacks unless told to
  did.length = 0;
  const go = (n, wish = [0, 0, 0]) => { while (n-- > 0) { i++; s.step(STEP, wish); } };
  // steps until something is reported
  const until = (k, max = 600) => { const from = did.length; while (max-- > 0) { go(1); const ev = did.slice(from).find(ev => ev.k === k); if (ev) return ev; } assert.fail('never happened: ' + k); };
  const attack = (e, a) => { e.a = 'idle'; e.back = false; e.face = Math.sign(s.hero.x - e.x); e.tg = s.hero; if (ATK[e.type][a].shot) { e.play(a); e.did = new Set(); } else swing(e, a); };
  return { s, h: s.hero, foe: s.E[1], did, go, until, attack, count: k => did.filter(ev => ev.k === k).length };
}

test('combo: three blows of 21, 24 and 38, the third one heavy', () => {
  const { s, h, foe, did, go } = fight([['warden', 1.4]]);
  for (let i = 0; i < 100; i++) { if (i % 10 === 0) s.press('atk'); go(1); if (did.filter(e => e.k === 'hit').length === 3) break; }
  const hits = did.filter(e => e.k === 'hit' && e.from === h);
  assert.deepEqual(hits.map(e => e.dmg), [21, 24, 38]);
  assert.deepEqual(hits.map(e => !!e.c.big), [false, false, true]);
  assert.equal(foe.hp, 820 - 83);
});
test('a blow lands .075 s after it starts, and only once', () => {
  const { s, foe, until, go, count } = fight([['hollow', 1.3]]);
  s.press('atk');
  const ev = until('hit');
  assert.ok(Math.abs(ev.i * STEP - ATK.hero.atk1.hit) <= 2 * STEP, `after ${ev.i * STEP} s`);
  go(60);
  assert.equal(count('hit'), 1);
  assert.equal(foe.hp, 68 - 21);
});
test('a blow out of reach does nothing', () => {
  const { s, go, count } = fight([['warden', 5]]);
  s.press('atk'); go(60);
  assert.equal(count('swing'), 1);
  assert.equal(count('hit'), 0);
});
test('a press waits a quarter second, no longer', () => {
  const { s, h, go } = fight();
  s.press('roll'); go(20); // rolling
  s.press('flask'); h.hp = 50; go(31);
  assert.equal(s.buf, '');
});

// every enemy attack: listed damage when it lands, none through a roll
const BLOWS = [['hollow', 'atk1', 1.3, 14], ['hollow', 'atk2', 1.3, 14], ['sentinel', 'atk1', 1.6, 20], ['sentinel', 'atk2', 1.1, 11],
  ['wolf', 'atk1', 2.4, 15], ['warden', 'atk1', 2, 34], ['warden', 'atk2', 2, 25], ['archer', 'atk1', 4, 12]];
test('the list below has every enemy attack', () => {
  assert.deepEqual(BLOWS.map(b => b[0] + b[1]).sort(), Object.keys(TY).flatMap(t => Object.keys(ATK[t]).map(a => t + a)).sort());
});
for (const [t, a, d, dmg] of BLOWS) {
  test(`${t} ${a} takes ${dmg}`, () => {
    const { h, foe, until, attack } = fight([[t, d]]);
    attack(foe, a);
    const ev = until('hit');
    assert.equal(ev.e, h);
    assert.equal(ev.dmg, dmg);
    assert.equal(h.hp, 120 - dmg);
  });
  test(`${t} ${a} passes through a roll`, () => {
    const plain = fight([[t, d]]);
    plain.attack(plain.foe, a);
    const at = plain.until('hit').i;
    const { s, h, foe, did, go, attack } = fight([[t, d]]);
    attack(foe, a);
    go(at - 12); s.press('roll'); go(16); // the same moment now falls inside the roll
    assert.equal(h.hp, 120);
    assert.equal(did.filter(e => e.k === 'dodge').length, 1);
  });
}
test('a roll cannot be hurt for .32 s, then it can', () => {
  for (const [wait, safe] of [[.05, true], [.30, true], [.34, false]]) {
    const { s, h, foe, go } = fight([['hollow', 1.3]]);
    s.press('roll'); go(1 + Math.round(wait / STEP));
    h.hurt(10, foe, ATK.hollow.atk1);
    assert.equal(h.hp, safe ? 120 : 110, `${wait} s into the roll`);
  }
});
test('rolling through a blow gives 22 stamina back, once', () => {
  const { s, h, foe, go, count } = fight([['hollow', 1.3]], { st: 60 });
  s.press('roll'); go(5);
  const st = h.st;
  h.hurt(10, foe, ATK.hollow.atk1); h.hurt(10, foe, ATK.hollow.atk1);
  assert.equal(h.st, st + 22);
  assert.equal(count('dodge'), 1);
});

const near = (a, b, d = .01) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
test('stamina: a blow costs 15, a roll 22', () => {
  for (const [k, cost] of [['atk', 15], ['roll', 22]]) { const { s, h, go } = fight(); s.press(k); go(1); near(h.st, 100 - cost); }
});
test('stamina: 42 a second back at rest, 8 during a blow, never over 100', () => {
  const { s, h, go } = fight([], { st: 20 });
  go(120); near(h.st, 62); go(240); assert.equal(h.st, 100);
  s.press('atk'); go(1); const st = h.st; go(12); near(h.st, st + 12 * STEP * 8);
});
test('stamina: too tired for a blow at 6 and for a roll at 8', () => {
  for (const [k, st] of [['atk', 5.5], ['roll', 7.5]]) {
    const { s, h, go, count } = fight([], { st });
    s.press(k); go(1);
    assert.equal(count('tired'), 1);
    assert.equal(h.busy, false);
  }
});
test('flask: one sip gives 58 health at .34 s', () => {
  const { s, h, go, until } = fight([], { hp: 20 });
  s.press('flask'); go(1);
  assert.equal(h.fl, 2); assert.equal(h.hp, 20);
  near(until('drink').i * STEP, .34, .03);
  assert.equal(h.hp, 78);
});
test('flask: never over full health, not drunk when full or empty', () => {
  const a = fight([], { hp: 100 }); a.s.press('flask'); a.go(90); assert.equal(a.h.hp, 120);
  const b = fight(); b.s.press('flask'); b.go(90); assert.equal(b.h.fl, 3);
  const c = fight([], { hp: 20, fl: 0 }); c.s.press('flask'); c.go(90); assert.equal(c.h.hp, 20);
});
test('flask: a blow before the sip spoils it, and the flask is gone', () => {
  const { s, h, foe, go } = fight([['hollow', 1.3]], { hp: 60 });
  s.press('flask'); go(20); h.hurt(10, foe, ATK.hollow.atk1); go(90);
  assert.equal(h.hp, 50); assert.equal(h.fl, 2);
});

test('sentinel: the shield takes light blows, the third blow opens it', () => {
  const { s, foe, did, go } = fight([['sentinel', 1.4]]);
  for (let i = 0; i < 140; i++) { if (i % 10 === 0) s.press('atk'); go(1); if (did.some(e => e.k === 'guardbreak')) break; }
  assert.deepEqual(did.filter(e => ['block', 'guardbreak', 'hit'].includes(e.k)).map(e => e.k), ['block', 'block', 'guardbreak']);
  assert.equal(foe.a, 'open');
  assert.equal(foe.hp, 170 - 15);
});

test('Warden: the hammer sends a shock wave of 16, 3 m far, 4.3 m under half health', () => {
  for (const [hp, R] of [[820, 3], [400, 4.3]]) {
    const { s, h, foe, attack, until, go } = fight([['warden', 4.4]]);
    foe.hp = hp; attack(foe, 'atk1');
    until('slam');
    assert.equal(s.waves.length, 1); assert.equal(s.waves[0].R, R);
    h.x = s.waves[0].x - 2; h.z = s.waves[0].z; // out of the hammer's way, in the way of the wave
    const ev = until('hit', 60);
    assert.equal(ev.from.type, 'wave'); assert.equal(ev.dmg, 16);
    go(120); assert.equal(s.waves.length, 0);
  }
});

test('an enemy dies once, and is counted', () => {
  const { s, foe, until, go, count } = fight([['hollow', 1.3]]);
  foe.hp = 20; s.press('atk');
  assert.equal(until('hit').dead, true);
  assert.equal(foe.dead, true); assert.equal(foe.hp, 0); assert.equal(s.kills, 1); assert.ok(s.slow > 0);
  go(600); // time to fade
  assert.equal(count('death'), 1); assert.equal(foe.alpha, 0);
});
test('the hero dies, and no longer answers', () => {
  const { s, h, foe, until, attack, go } = fight([['hollow', 1.3]], { hp: 10 });
  attack(foe, 'atk1');
  assert.equal(until('death').e, h);
  assert.equal(s.state, 'dead'); assert.equal(h.hp, 0);
  s.press('atk'); go(60);
  assert.equal(h.a, 'die');
});
test('a beaten Warden stays away, and his arrows with him', () => {
  const { s, foe, until } = fight([['warden', 1.8], ['archer', 7]]);
  foe.hp = 5; s.press('atk'); until('death');
  assert.equal(s.felled, true); assert.equal(s.shots.length, 0);
  s.foes([['warden', X, Z], ['hollow', X + 3, Z]]);
  assert.deepEqual(s.E.filter(e => e.team).map(e => e.type), ['hollow']);
});

test('the same dice give the same fight, other dice another', async () => {
  const { record } = await import('./scenarios.mjs');
  const play = k => JSON.stringify(record(r => newGame(() => (r() + k) % 1), 'brawl 1'));
  assert.equal(play(0), play(0));
  assert.notEqual(play(0), play(.37));
});

test('actions last as long as their pictures', () => {
  const { atlas } = JSON.parse(fs.readFileSync(new URL('../../assets/assets.json', import.meta.url)));
  for (const t in DUR) assert.deepEqual(DUR[t], atlas[t].d, t);
});
test('the rules know nothing of graphics, page, sound, clock or their own dice', () => {
  const dir = new URL('../../src/rules/', import.meta.url), files = [...fs.readdirSync(dir).map(f => 'rules/' + f), 'land.js'];
  for (const f of files) {
    const code = fs.readFileSync(new URL('../' + f, dir), 'utf8').replace(/\/\/.*/g, '');
    for (const m of code.matchAll(/from\s*'([^']+)'/g)) assert.match(m[1], /^\.\.?\/(land\.js|\w+\.ts)$/, f);
    assert.doesNotMatch(code, /\b(THREE|document|window|navigator|AudioContext|performance|Date|setTimeout|setInterval|requestAnimationFrame)\b|Math\.random/, f);
  }
});
