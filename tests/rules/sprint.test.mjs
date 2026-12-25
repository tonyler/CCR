// Sprint: a roll whose button stays down runs on
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATK, DUR, MV, RUN, SPRINT, STAMINA, STEP } from '../../src/rules/data.ts';
import { fight, near } from './arena.mjs';

const steps = s => Math.round(s / STEP), E = [1, 0, 1], speed = h => Math.hypot(h.vx, h.vz);
// a held roll that has just turned into a sprint. In the open, so nothing is in the way
const run = (hero, foes) => { const f = fight(foes, hero); f.s.press('roll');  for (let i = 0; i < 200 && !f.h.sprint; i++) f.go(1, E); assert.equal(f.h.sprint, true); return f; };

test('sprint: the roll starts on the press, and a held button runs on out of it', () => {
  const { s, h, go, count } = fight();
  s.press('roll'); go(1, E);
  assert.equal(h.a, 'roll'); assert.equal(count('roll'), 1); assert.equal(count('sprint'), 0);
  go(steps(DUR.hero.roll) + 2, E);
  assert.equal(h.sprint, true); assert.equal(count('sprint'), 1); assert.equal(count('roll'), 1);
  go(20, E); near(speed(h), SPRINT.speed, .05); assert.ok(SPRINT.speed > RUN * 1.3);
});
test('sprint: a tapped roll does not run on', () => {
  const { s, h, go, count } = fight();
  s.press('roll'); go(5, E); s.release('roll'); go(120, E);
  assert.equal(count('sprint'), 0); assert.equal(h.sprint, false); near(speed(h), RUN, .05);
});
test('sprint: a tap shorter than one step still rolls', () => {
  const { s, go, count } = fight();
  s.press('roll'); s.release('roll'); go(100, E);
  assert.equal(count('roll'), 1); assert.equal(count('sprint'), 0);
});
test('sprint: letting go goes back to running at once', () => {
  const { s, h, go } = run();
  s.release('roll'); go(1, E); assert.equal(h.sprint, false); go(20, E); near(speed(h), RUN, .05);
  const st = h.st; go(steps(STAMINA.delay) + 60, E); assert.ok(h.st > st, 'stamina returns while running');
});
test('sprint: costs 18 stamina a second, and nothing comes back meanwhile', () => {
  const { h, go } = run(), st = h.st;
  go(120, E); near(h.st, st - SPRINT.drain, .2);
});
test('sprint: standing still or barely tilting the stick is no sprint and costs nothing', () => {
  for (const wish of [[0, 0, 0], [.4, 0, .4]]) {
    const { h, go } = run(); go(1, wish); const st = h.st;
    go(30, wish); assert.equal(h.sprint, false); assert.ok(h.st >= st);
    go(3, E); assert.equal(h.sprint, true, 'the stick again: on it goes');
  }
});
test('sprint: ends cleanly at no stamina, and only a new press sprints again', () => {
  const { s, h, go, count, did } = run({ st: 40 });
  for (let i = 0; i < 400 && h.sprint; i++) go(1, E);
  assert.equal(h.sprint, false); assert.equal(h.st, 0); assert.equal(h.ex, true); assert.equal(s.run, false);
  assert.equal(count('tired'), 1); assert.equal(h.busy, false, 'not stuck in anything');
  go(20, E); near(speed(h), RUN, .05); assert.equal(h.st, 0);
  go(steps(STAMINA.empty.run) - 26, E); assert.equal(h.st, 0, 'a full second of rest');
  go(600, E); assert.equal(h.sprint, false, 'the button is still down, but that press is used up'); assert.equal(count('sprint'), 1); assert.equal(count('tired'), 1);
  s.release('roll'); s.press('roll'); go(steps(DUR.hero.roll) + 3, E); assert.equal(h.sprint, true);
  assert.ok(did.every(ev => ev.k !== 'hit'));
});
test('sprint: a roll that takes the last stamina does not run on', () => {
  const { s, h, go, count } = fight([], { st: 20 });
  s.press('roll'); go(120, E); assert.equal(count('roll'), 1); assert.equal(count('sprint'), 0); assert.equal(h.ex, true);
});
test('sprint: stamina never goes below nothing or above full', () => {
  const { s, h, go } = run();
  for (let i = 0; i < 1500; i++) { if (i % 300 === 200) { s.release('roll'); s.press('roll'); } go(1, E); assert.ok(h.st >= 0 && h.st <= 100); }
});
test('sprint: a blow, the shield or a flask interrupts it; the held button takes it up again', () => {
  for (const [k, a] of [['atk', 'atk1'], ['block', 'parry'], ['flask', 'drink']]) {
    const f = run({ hp: 50 });
    f.s.press(k); f.s.release('block'); f.go(1, E);
    assert.equal(f.h.a, a); assert.equal(f.h.sprint, false);
    const st = f.h.st; f.go(20, E); assert.equal(f.h.st, st, 'no drain meanwhile');
    f.go(steps(DUR.hero[a]) + 10, E); assert.equal(f.h.sprint, true, k); assert.equal(f.count('roll'), 1);
  }
});
test('sprint: a blow taken stops it, and the way of the stick can change', () => {
  const { h, foe, go } = run({}, [['hollow', 1.3]]);
  h.inv = 0; h.hurt(10, foe, { kb: 4, st: .05, wt: 30, hit: 0 }); assert.equal(h.a, 'hurt'); assert.equal(h.sprint, false);
  const g = run(); g.go(40, [-1, 0, 1]); assert.equal(g.h.sprint, true); assert.ok(g.h.vx < -5);
});
test('sprint: the death of the hero and a new life clear it', () => {
  const { s, h, foe } = run({}, [['hollow', 1.3]]);
  h.inv = 0; h.hurt(999, foe, { kb: 4, st: .05, wt: 30, hit: 0 }); assert.equal(h.sprint, false);
  s.begin({ x: h.x, z: h.z }, { x: h.x - 1, z: h.z }); assert.equal(s.run, false); assert.equal(s.hero.sprint, false);
});
test('sprint: Kael keeps up', async () => {
  const { pair } = await import('./arena.mjs'), { s, h, k, go } = pair();
  s.press('roll'); go(steps(3.4), E);
  assert.equal(h.sprint, true); assert.ok(Math.hypot(h.x - k.x, h.z - k.z) < 5, `${Math.hypot(h.x - k.x, h.z - k.z)} m behind`);
});
test('sprint: a guard broken with roll still held does not run on into a sprint later', () => {
  const { s, h, foe, go, count } = run({}, [['hollow', 1.3]]);
  s.press('block'); go(steps(.3)); assert.equal(h.a, 'guard'); foe.x = h.x + h.face * 1.3; foe.z = h.z;
  h.st = 10; h.hurt(25, foe, ATK.hollow.atk1); assert.equal(count('guardbreak'), 1); s.release('block'); s.E = [h];
  go(steps(4), E); assert.equal(h.ex, false); assert.equal(count('sprint'), 1);
  s.release('roll'); s.press('roll'); go(90, E); assert.equal(count('sprint'), 2);
});
test('the legs follow the ground: one run cycle for its own length, the same in every direction', () => {
  for (const wish of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [.7, -.7, 1]]) {
    const { h, go } = fight(); go(40, wish); assert.equal(h.a, 'run');
    const x = h.x, z = h.z, rp = h.rp; go(30, wish);
    near(Math.hypot(h.x - x, h.z - z) / (h.rp - rp), MV.hero.D, .05);
  }
});
