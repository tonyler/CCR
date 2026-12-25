// What the hero defends with: shield, two-handed weapon, wooden sword
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATK, GEAR, GUARD, PARRY, SHIELD, STAMINA, STEP } from '../../src/rules/data.ts';
import { parryNow } from '../../src/rules/shield.ts';
import { fight, near, X, Z } from './arena.mjs';

const steps = s => Math.round(s / STEP), HIT = ATK.hollow.atk1;
const guard = (gear, hero) => { const f = fight([['hollow', 1.3]], { gear, ...hero }); f.s.press('block'); f.go(steps(.3)); assert.equal(f.h.a, 'guard'); return f; };

test('gear: the shield is the default, and the best at blocking; the wooden sword is the worst', () => {
  assert.equal(fight().h.gear, 'shield'); assert.equal(SHIELD, GEAR.shield);
  assert.ok(GEAR.shield.guard > GEAR.two.guard && GEAR.two.guard > GEAR.wood.guard);
  assert.ok(GEAR.shield.stability > GEAR.two.stability && GEAR.two.stability > GEAR.wood.stability);
  assert.deepEqual(Object.keys(GEAR).filter(g => GEAR[g].parries), ['shield', 'wood']);
});
for (const g in GEAR) test(`gear ${g}: a block lets through its share, and costs stamina by its stability`, () => {
  const { h, foe, count } = guard(g), st = h.st;
  h.hurt(HIT.dmg, foe, HIT);
  assert.equal(count('block'), 1); assert.equal(h.hp, 100 - Math.round(25 * (1 - GEAR[g].guard)));
  near(st - h.st, HIT.wt * (1 - GEAR[g].stability));
  foe.x = h.x - 1.3; h.inv = 0; h.a = 'guard'; const hp = h.hp; h.hurt(25, foe, HIT); assert.equal(h.hp, hp - 25, 'never from behind');
});
test('wooden sword: parries by itself, in the same window as the shield', () => {
  for (const [at, ok] of [[.02, false], [.05, true], [.21, true], [.24, false]]) {
    const { s, h, foe, go, count } = fight([['hollow', 1.3]], { gear: 'wood' });
    s.press('block'); s.release('block'); go(steps(at) + 1); h.hurt(25, foe, HIT);
    assert.equal(count('parry'), +ok, `${at} s`); assert.equal(h.hp, ok ? 100 : 75); assert.equal(foe.a === 'stun', ok);
  }
});
test('wooden sword: its parry costs more stamina than one with a shield', () => {
  const cost = gear => { const { s, h, foe, go } = fight([['hollow', 1.3]], { gear }); s.press('block'); s.release('block'); go(steps(.1)); const st = h.st; h.hurt(25, foe, HIT); return st - h.st; };
  near(cost('wood'), HIT.wt * .9 * PARRY.share); assert.ok(cost('wood') > cost('shield'));
});
test('two-handed: the button only blocks. No parry, no price for one, and no opening after a tap', () => {
  const { s, h, foe, go, count } = fight([['hollow', 1.3]], { gear: 'two' });
  s.press('block'); go(1); assert.equal(h.a, 'guard'); assert.equal(h.st, 100); assert.equal(count('raise'), 1);
  go(steps(.1)); h.hurt(25, foe, HIT); assert.equal(count('parry'), 0); assert.equal(count('block'), 1); assert.equal(foe.busy, false);
  s.release('block'); go(steps(GUARD.jolt) + 10); assert.equal(h.busy, false);
  s.press('block'); s.release('block'); go(5); assert.equal(h.busy, false);
});
test('every gear: too little stamina breaks the guard', () => {
  for (const gear in GEAR) { const { h, foe, count } = guard(gear); h.st = 10; h.hurt(25, foe, HIT); assert.equal(count('guardbreak'), 1); assert.equal(h.a, 'broken'); assert.equal(h.hp, 87); }
});
test('gear: changes only out of a fight and with free hands, and a new life starts with what it is given', () => {
  const { s, h, foe, go } = fight([['hollow', 3]]);
  go(5); assert.equal(foe.tg, h); assert.equal(s.equip('two'), false, 'a Hollow is coming'); assert.equal(h.gear, 'shield');
  s.clearFoes(); assert.equal(s.equip('two'), true); assert.equal(h.gear, 'two');
  s.press('atk'); go(1); assert.equal(s.equip('shield'), false, 'in the middle of a blow');
  const at = [{ x: X, z: Z }, { x: X - 1, z: Z }];
  s.begin(...at); assert.equal(s.hero.gear, 'shield'); s.begin({ ...at[0], gear: 'wood' }, at[1]); assert.equal(s.hero.gear, 'wood');
});
test('gear: an enemy left behind far away does not lock it', () => {
  const { s, h, go } = fight([['hollow', 3]]); go(5); s.put(h, X + 60, Z); go(5); assert.equal(s.equip('two'), true);
});
test('the parry light: on exactly while a press would turn the coming blow away', () => {
  for (const gear of ['shield', 'wood']) for (let at = .1; at < .5; at += .025) {
    const { s, h, foe, go, attack, count } = fight([['hollow', 1.3]], { gear });
    attack(foe, 'atk1'); go(steps(at)); const lit = parryNow(h);
    s.press('block'); s.release('block'); go(60);
    // half a step of doubt at both ends of the window
    const left = HIT.hit - at; if (Math.abs(left - PARRY.from) > .02 && Math.abs(left - PARRY.to) > .02) assert.equal(lit, count('parry') === 1, `${gear} ${at}`);
  }
});
test('the parry light: off with nobody swinging, without a parry, from afar, from behind his back, and when tired', () => {
  const at = (o, d = 1.3, a = 'atk1') => { const f = fight([['hollow', d]], o); f.attack(f.foe, a); f.go(steps(.3)); return f; };
  assert.equal(parryNow(at({}).h), true);
  assert.equal(parryNow(fight([['hollow', 1.3]]).h), false);
  assert.equal(parryNow(at({ gear: 'two' }).h), false); assert.equal(parryNow(at({}, 5).h), false);
  assert.equal(parryNow(at({ st: 3, rd: 9 }).h), false); assert.equal(parryNow(at({ st: 0, ex: true, rd: 9 }).h), false);
  const b = at({}); b.foe.face = 1; assert.equal(parryNow(b.h), false);
  const c = at({}); c.h.play('atk1'); assert.equal(parryNow(c.h), false);
});
