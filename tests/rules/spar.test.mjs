// Sparring with wooden swords
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATK, GUARD, SPAR, STAMINA, STEP } from '../../src/rules/data.ts';
import { pair, X, Z } from './arena.mjs';

const steps = s => Math.round(s / STEP);
const on = o => { const f = pair(o); assert.equal(f.s.startSpar(), true); return f; };
const at = (f, lesson) => { f.s.spar.lesson = lesson; f.s.spar.n = 0; f.s.spar.need = SPAR.need[lesson]; f.did.length = 0; return f; };
const parry = f => { f.come(.12); f.s.press('block'); f.s.release('block'); f.go(steps(.3)); };
const block = f => { f.come(.35); f.s.press('block'); f.go(steps(.6)); f.s.release('block'); f.go(5); };
const roll = f => { f.come(.1); f.s.press('roll'); f.s.release('roll'); f.go(steps(.5)); };

test('spar: starts with the first lesson and a wooden sword, and only once', () => {
  const { s, h, spars } = on();
  assert.equal(h.gear, 'wood'); assert.deepEqual(spars(), ['hit 0/3']); assert.equal(s.startSpar(), false);
  assert.equal(s.equip('shield'), false, 'the sword stays wooden');
});
test('spar: not without Kael, and not while an enemy is near', () => {
  const a = pair(); a.k.dead = true; assert.equal(a.s.startSpar(), false);
  const b = pair(); b.s.E = [b.h]; assert.equal(b.s.startSpar(), false);
  const c = pair({ foes: [['hollow', X + 4, Z]] }); c.go(3); assert.equal(c.s.startSpar(), false); assert.equal(c.s.spar, null); assert.equal(c.h.gear, 'shield');
});
test('spar: outside it Hero and Kael cannot touch each other', () => {
  const f = pair({ dx: 1.2 }); f.s.press('atk'); f.go(60); assert.equal(f.count('swing'), 1); assert.equal(f.count('hit'), 0);
  f.s.swing(f.k, 'atkw'); f.go(120); assert.equal(f.count('hit'), 0);
});
test('spar: all four lessons in order, played with the buttons, and nobody loses health', () => {
  const f = on(), { s, h, k, go } = f;
  for (let i = 0; i < 900 && s.spar.lesson === 'hit'; i++) { if (i % 60 === 0) s.press('atk'); go(1, Math.abs(k.x - h.x) > 1.6 ? [Math.sign(k.x - h.x), 0, 1] : [0, 0, 0]); }
  assert.equal(s.spar.lesson, 'block');
  for (const [l, play] of [['block', block], ['parry', parry], ['roll', roll]]) { assert.equal(s.spar.lesson, l); for (let i = 0; i < 6 && s.spar.lesson === l; i++) play(f); }
  assert.equal(s.spar.lesson, 'done');
  assert.deepEqual(f.spars(), ['hit 0/3', 'hit 1/3', 'hit 2/3', 'block 0/2', 'block 1/2', 'parry 0/2', 'parry 1/2', 'roll 0/2', 'roll 1/2', 'done 0/0']);
  assert.equal(h.hp, h.mhp); assert.equal(k.hp, k.mhp); assert.equal(k.dead, false);
  assert.ok(s.spar.count.hit >= 3 && s.spar.count.block === 2 && s.spar.count.parry === 2 && s.spar.count.roll === 2);
});
test('spar: Kael only stands there in the first lesson, then swings slowly enough to read', () => {
  const f = on(); f.go(steps(6)); assert.equal(f.count('swing'), 0);
  at(f, 'block'); f.go(steps(8)); const n = f.did.filter(ev => ev.k === 'swing' && ev.e === f.k).length;
  assert.ok(n >= 3 && n <= 5, `${n} swings in 8 s`); assert.ok(ATK.kael.atkw.hit >= .45);
});
test('spar: a blow that lands pushes and staggers but takes no health, even at 1', () => {
  const f = at(on(), 'block'); f.h.hp = 1; f.k.hp = 1; f.go(steps(8));
  assert.ok(f.s.spar.touched >= 3); assert.equal(f.h.hp, 1); assert.equal(f.h.dead, false); assert.equal(f.s.spar.n, 0, 'being hit is no block');
  for (let i = 0; i < 400; i++) { if (i % 50 === 0) f.s.press('atk'); f.go(1); }
  assert.ok(f.s.spar.count.hit > 0); assert.equal(f.k.hp, 1); assert.equal(f.count('death'), 0); assert.equal(f.s.kills, 0);
  assert.ok(f.did.filter(ev => ev.k === 'hit').every(ev => ev.dmg === 0));
});
test('spar: a block, a parry and a dodge count only in their own lesson', () => {
  const plays = { block, parry, roll };
  for (const l in plays) for (const p in plays) { const f = at(on(), l); plays[p](f); assert.equal(f.s.spar.count[p], 1, `${p} worked`); assert.equal(f.s.spar.n, +(l === p), `${p} in the ${l} lesson`); }
});
test('spar: stamina is real, and a block with none left still costs no health', () => {
  const f = at(on(), 'block'); f.go(steps(1)); f.come(.35); const st = f.h.st; f.s.press('block'); f.go(steps(.4)); assert.ok(f.h.st < st - STAMINA.cost.parry);
  const g = at(on(), 'block'); g.come(.35); g.s.press('block'); g.go(steps(.25)); g.h.st = 5; g.go(steps(.2)); assert.equal(g.count('guardbreak'), 1); assert.equal(g.h.hp, 100);
});
test('spar: a parry leaves Kael open for a moment, then he goes on', () => {
  const f = at(on(), 'parry'); parry(f); assert.equal(f.k.a, 'stun'); f.go(steps(SPAR.stun)); assert.equal(f.k.busy, false); f.come(.1);
});
test('spar: Kael follows the hero about', () => {
  const f = at(on(), 'block'); f.go(steps(2), [1, 0, 1]); f.go(steps(5)); assert.ok(Math.abs(f.k.x - f.h.x) < 2.5); assert.ok(f.did.some(ev => ev.k === 'hit' && ev.e === f.h));
});
test('spar: stopping gives the old gear back and makes them allies again', () => {
  const f = pair(); f.s.equip('two'); f.s.startSpar(); at(f, 'block'); f.come(.2); f.s.stopSpar();
  assert.equal(f.s.spar, null); assert.equal(f.h.gear, 'two'); assert.equal(f.k.a, 'idle'); assert.deepEqual(f.spars(), ['stop 0/2']);
  f.go(steps(4)); assert.equal(f.count('hit'), 0); f.s.stopSpar(); assert.equal(f.count('spar'), 1, 'stopping twice says nothing');
  assert.equal(f.s.startSpar(), true); assert.equal(f.s.spar.lesson, 'hit'); assert.equal(f.s.spar.count.block, 0);
});
test('spar: a real enemy ends it, and his blows are real', () => {
  const f = on(); f.s.foes([['hollow', X - 4, Z]]); f.go(5);
  assert.equal(f.s.spar, null); assert.ok(f.spars().includes('stop 0/3')); assert.equal(f.h.gear, 'shield');
  const g = on(); g.s.foes([['hollow', X + 9, Z]]); g.s.E[2].tg = null; g.h.hurt(25, g.s.E[2], ATK.hollow.atk1); assert.equal(g.h.hp, 75, 'only the two of them hold back');
});
test('spar: a new life ends it', () => {
  const f = on(); f.s.begin({ x: X, z: Z }, { x: X - 1, z: Z }); assert.equal(f.s.spar, null); assert.equal(f.s.hero.gear, 'shield'); assert.equal(f.count('spar'), 2);
});
test('spar: sprint works in it', () => {
  const f = on(); f.s.press('roll'); f.go(80, [-1, 0, 1]); assert.equal(f.h.sprint, true);
});
test('sparring: a guard broken by Kael takes no health, but exhausts like any other', () => {
  const f = at(on(), 'block'), { s, h, go, come, count } = f;
  come(.35); s.press('block'); go(steps(.25)); assert.equal(h.a, 'guard'); h.st = 5; go(steps(.15)); s.release('block');
  assert.equal(count('guardbreak'), 1); assert.equal(h.hp, h.mhp); assert.equal(h.st, 0); assert.equal(h.ex, true);
  go(steps(GUARD.broken + STAMINA.empty.delay - .2)); assert.equal(h.st, 0);
});
