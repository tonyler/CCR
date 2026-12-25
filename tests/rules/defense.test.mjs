// Commitment, parry, block and stamina
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ATK, BUFFER, CUT, DUR, GEAR, GUARD, HERO, OPEN, PARRY, POISE, SHIELD, STAMINA, STEP, TY, WAVE } from '../../src/rules/data.ts';
import { fight, near } from './arena.mjs';

const steps = s => Math.round(s / STEP), HIT = ATK.hollow.atk1;
// the hero swings `a`, and `k` is pressed `at` seconds into it. When did k's move start, seconds into the swing? 0 if it never did
function cancel(a, k, at) {
  const { s, h, go } = fight();
  s.press('atk'); go(1);
  h.play(a); h.did = new Set(); h.t = at;
  s.press(k);
  if (k === 'block') s.release(k);
  for (let i = 0; i < 200; i++) { const t = h.t; go(1); if (h.a !== a) return h.a === (k === 'block' ? 'parry' : k === 'atk' ? 'atk2' : k) ? t + STEP : 0; }
}

// ---- (a) commitment
for (const a of ['atk1', 'atk2', 'atk3']) test(`${a}: no roll or shield before its recovery is nearly over`, () => {
  for (const k of ['roll', 'block']) {
    for (const at of [0, .05, ATK.hero[a].hit - .04, ATK.hero[a].hit, ATK.hero[a].end + .01, CUT[a][k] - BUFFER - .03]) assert.equal(cancel(a, k, at), 0, `${k} pressed at ${at}`);
    near(cancel(a, k, CUT[a][k] - BUFFER + .03), CUT[a][k], .02); // a little early: kept, and starts at the first allowed moment
    near(cancel(a, k, CUT[a][k] + .02), CUT[a][k] + .02, .02); // after that: at once
  }
});
test('the heavy third blow holds the player longest', () => {
  for (const k of ['atk', 'roll', 'block', 'walk']) assert.ok(CUT.atk3[k] - ATK.hero.atk3.hit > CUT.atk1[k] - ATK.hero.atk1.hit, k);
});
test('the stick does not walk out of a swing early', () => {
  const { s, h, go } = fight();
  s.press('atk'); go(steps(CUT.atk1.walk) - 3, [1, 0, 1]); assert.equal(h.a, 'atk1');
  go(6, [1, 0, 1]); assert.equal(h.a, 'run');
});
test('a roll ends before the next one, a flask is drunk to the end', () => {
  const a = fight(); a.s.press('roll'); a.go(steps(.30)); a.s.press('roll'); a.go(steps(DUR.hero.roll - .30) - 3); assert.equal(a.count('roll'), 1); a.go(8); assert.equal(a.count('roll'), 2);
  const b = fight([], { hp: 40 }); b.s.press('flask'); b.go(steps(.4)); b.s.press('roll'); b.go(60); assert.equal(b.count('roll'), 0); assert.equal(b.h.hp, 40 + HERO.sip);
});

// ---- (b) parry
test('parry: no health lost, little stamina, and the attacker stands open', () => {
  for (const [t, a, d] of [['hollow', 'atk1', 1.3], ['hollow', 'atk2', 1.3], ['sentinel', 'atk1', 1.6], ['sentinel', 'atk2', 1.1], ['wolf', 'atk1', 2.4]]) {
    const { s, h, foe, go, until, attack, count } = fight([[t, d]]);
    attack(foe, a); go(steps(ATK[t][a].hit) - 12); s.press('block'); s.release('block');
    const ev = until('parry', 40);
    assert.equal(ev.from, foe); assert.equal(ev.open, true, t);
    assert.equal(h.hp, 100); assert.equal(count('hit'), 0);
    near(h.st, 100 - STAMINA.cost.parry - ATK[t][a].wt * (1 - SHIELD.stability) * PARRY.share, .5);
    assert.ok(foe.a === 'stun' || foe.a === 'open'); assert.ok(h.stop > 0 && foe.stop > 0 && s.slow > 0);
    const left = foe.hp; go(steps(.25)); assert.ok(foe.a === 'stun' || foe.a === 'open');
    s.press('atk'); const blow = until('hit', 60);
    assert.equal(blow.dmg, Math.trunc(20 * OPEN)); assert.equal(foe.hp, left - blow.dmg);
  }
});
test('parry: catches from .04 s to .22 s, not before and not after', () => {
  assert.deepEqual([PARRY.from, PARRY.to, PARRY.end], [.04, .22, .62]);
  for (const [at, ok] of [[.02, false], [.05, true], [.21, true], [.24, false], [.5, false]]) {
    const { s, h, foe, go, count } = fight([['hollow', 1.3]]);
    s.press('block'); s.release('block'); go(steps(at) + 1);
    h.hurt(HIT.dmg, foe, HIT);
    assert.equal(count('parry'), +ok, `${at} s`); assert.equal(h.hp, ok ? 100 : 75, `${at} s`);
  }
});
test('parry: a miss leaves the player open for .4 s, and cannot be tapped again and again', () => {
  const { s, h, go, count } = fight();
  s.press('block'); s.release('block'); go(steps(.3));
  s.press('atk'); s.press('roll'); go(steps(.2)); assert.equal(h.a, 'parry'); // no way out
  go(steps(.15)); assert.equal(h.busy, false);
  const m = fight(); // held: the shield stays up instead, but a quick new tap does not parry
  m.s.press('block'); m.go(steps(.25)); assert.equal(m.h.a, 'guard');
  m.s.release('block'); m.go(2); m.s.press('block'); m.go(1); assert.equal(m.h.a, 'guard'); assert.equal(m.count('raise') >= 1, true);
  assert.equal(count('raise'), 1);
});
test('parry: an arrow is turned away', () => {
  const { s, h, foe, attack, go, until } = fight([['archer', 4]]);
  attack(foe, 'atk1'); until('bow');
  while (Math.abs(s.shots[0].x - h.x) > 1.6) go(1);
  s.press('block'); s.release('block');
  until('parry', 40); go(1); assert.equal(h.hp, 100); assert.equal(s.shots.length, 0);
});
test('parry: the Warden loses his footing only on the second one, and gives stamina', () => {
  const { s, h, foe, attack, go, until } = fight([['warden', 2]], { st: 50 });
  const once = () => { h.x = foe.x - 1.9; attack(foe, 'atk2'); go(steps(ATK.warden.atk2.hit) - 12); s.press('block'); s.release('block'); const st = h.st, ev = until('parry', 40); return [ev.open, h.st - st]; };
  const [open, gain] = once();
  assert.equal(open, false); assert.equal(foe.po, PARRY.boss.po); assert.notEqual(foe.a, 'stun'); assert.ok(gain > 0);
  go(200); assert.equal(h.hp, 100, 'the parried blow is over'); foe.po = POISE - PARRY.boss.po + 1; foe.cd = 99;
  assert.equal(once()[0], true); assert.equal(foe.a, 'stun');
});
test('parry: the shock wave runs under it, the shield still blocks it', () => {
  const { s, h, go, count } = fight([['hollow', 1.3]]);
  s.press('block'); go(steps(.1));
  h.hurt(WAVE.dmg, { x: h.x + 1, z: h.z, face: 1, a: '', stop: 0, t: 0, type: 'wave', team: 1 }, WAVE);
  assert.equal(count('parry'), 0); assert.equal(count('block'), 1); assert.equal(h.hp, 99);
});

// ---- (c) block
const guard = (hero, foes = [['hollow', 1.3]]) => { const f = fight(foes, hero); f.s.press('block'); f.go(steps(.3)); assert.equal(f.h.a, 'guard'); f.did.length = 0; return f; };
test('block: from the front a tenth of the damage gets through, and the blow costs stamina by its weight', () => {
  for (const c of [ATK.hollow.atk1, ATK.sentinel.atk1, ATK.warden.atk1]) {
    const { h, foe, count } = guard(), st = h.st;
    h.hurt(c.dmg, foe, c);
    assert.equal(count('block'), 1); assert.equal(h.hp, 100 - Math.round(c.dmg * (1 - SHIELD.guard)));
    near(st - h.st, c.wt * (1 - SHIELD.stability));
  }
});
test('block: a blow in the back takes everything', () => {
  const { h, foe, count } = guard();
  foe.x = h.x - 1.3; h.hurt(25, foe, HIT);
  assert.equal(count('block'), 0); assert.equal(h.hp, 75); assert.equal(h.a, 'hurt');
});
test('block: arrows count by where they fly', () => {
  for (const [vx, hp] of [[-11.5, 98], [11.5, 78]]) {
    const { h } = guard(), c = ATK.archer.atk1;
    h.hurt(22, { type: 'arrow', team: 1, x: h.x, z: h.z, vx, vz: 0, face: Math.sign(vx), a: '', t: 0, stop: 0 }, c);
    assert.equal(h.hp, hp);
  }
});
test("block: a shield that stopped the Warden's slam is not also hit by its wave", () => {
  const { s, h, foe, did, go, attack } = fight([['warden', 1.6]]);
  s.press('block'); go(30); attack(foe, 'atk1'); go(240);
  assert.deepEqual(did.filter(ev => ev.e === h && ['block', 'hit', 'guardbreak'].includes(ev.k)).map(ev => ev.k), ['block']);
  assert.equal(h.hp, 96);
});
test('block: too little stamina breaks the guard, and leaves the player open', () => {
  const { s, h, foe, go, count } = guard({ st: 100 });
  h.st = 15; h.hurt(40, foe, ATK.sentinel.atk1);
  assert.equal(count('guardbreak'), 1); assert.equal(count('block'), 0); assert.equal(h.a, 'broken'); assert.equal(h.hp, 80); assert.equal(h.st, 0);
  s.press('roll'); go(steps(GUARD.broken - .1)); assert.equal(h.a, 'broken');
  h.inv = 0; h.hurt(25, foe, HIT); assert.equal(h.hp, 55, 'no shield while broken');
});
test('block: walking is slow behind the shield, letting go lowers it, a blow or roll leaves it', () => {
  const { s, h, go } = guard({}, []);
  go(60, [1, 0, 1]); near(Math.hypot(h.vx, h.vz), GUARD.walk, .1); assert.equal(h.a, 'guard');
  s.press('atk'); go(1); assert.equal(h.a, 'atk1'); go(steps(CUT.atk1.block) + 2); assert.equal(h.a, 'guard', 'still held: up again');
  s.press('roll'); go(1); assert.equal(h.a, 'roll');
  s.release('block'); go(90); assert.equal(h.busy, false);
});

// ---- (d) stamina
test('stamina: comes back 26 a second, .6 s after it was spent, not after the end of the move', () => {
  const { s, h, go } = fight([], { st: 60 });
  s.press('atk'); go(1); const low = h.st; near(low, 42, .3); go(steps(DUR.hero.atk1) - 1); assert.equal(h.st, low);
  go(steps(STAMINA.delay - DUR.hero.atk1) - 4); assert.equal(h.st, low); go(8); assert.ok(h.st > low);
  const st = h.st; go(120); near(h.st, st + STAMINA.regen, .3);
  go(600); assert.equal(h.st, 100);
});
test('stamina: being hit does not hold up its return, nor does a blow just taken', () => {
  const { h, foe, go, count } = fight([['hollow', 1.3]], { st: 50 }); h.rd = .1;
  h.hurt(HIT.dmg, foe, HIT); assert.equal(count('hit'), 1); assert.equal(h.a, 'hurt');
  go(steps(.1 + HIT.st + .02) + 12); assert.equal(h.a, 'hurt'); assert.ok(h.st > 50);
});
test('stamina: after a blocked blow it is back on its way in .6 s', () => {
  const { h, foe, go } = guard({ st: 90 }); h.hurt(HIT.dmg, foe, HIT); const st = h.st;
  go(steps(STAMINA.delay) - 4); assert.equal(h.st, st); go(20); assert.ok(h.st > st);
});
test('two quick taps are two blows, also when the second one comes early', () => {
  for (const at of [.1, .15, .25]) { const { s, go, count } = fight(); s.press('atk'); go(steps(at)); s.press('atk'); go(80); assert.equal(count('swing'), 2, `${at} s`); }
});
test('stamina: stands still during a swing, a roll, a flask, a parry and a broken guard', () => {
  for (const [a, n] of [['atk1', .3], ['atk3', .5], ['roll', .4], ['drink', .8], ['parry', .5], ['broken', .8]]) {
    const { h, go } = fight([], { st: 50 }); h.play(a); h.rd = 0; h.wh = true;
    go(steps(n)); assert.equal(h.a, a); assert.equal(h.st, 50, a);
  }
});
test('stamina: a fifth of the speed behind the shield', () => {
  const { h, go } = guard({}, []); h.st = 50; h.rd = 0; go(120); near(h.st, 50 + STAMINA.regen * STAMINA.guard, .1);
});
test('stamina: spent to nothing, it waits longer and no move starts before 15 are back', () => {
  const { s, h, go, count } = fight([], { st: 10 });
  s.press('atk'); go(1); assert.equal(h.st, 0); assert.equal(h.ex, true);
  go(steps(STAMINA.empty.delay) - 4); assert.equal(h.st, 0);
  go(steps(.4)); assert.ok(h.st > STAMINA.low && h.st < STAMINA.empty.until); s.press('roll'); go(1); assert.equal(count('roll'), 0); assert.equal(count('tired'), 1);
  go(steps(.3)); s.press('roll'); go(1); assert.equal(count('roll'), 1);
});
// a real blow breaks the guard at 15 stamina, and the button is let go
const breaks = gear => {
  const f = fight([['hollow', 1.3]], { st: 15, gear }), { s, h, foe, go, until, attack } = f;
  s.press('block'); go(45); assert.equal(h.a, 'guard');
  attack(foe, 'atk1'); until('guardbreak'); s.release('block');
  assert.equal(h.st, 0); assert.equal(h.ex, true);
  s.E = [h]; // nothing else happens
  return f;
};
// the same, and the player has just got up again
const REST = STAMINA.empty.delay - GUARD.broken; // what is left of the wait then
const broke = gear => { const f = breaks(gear); for (let i = 0; f.h.a === 'broken'; i++) { assert.ok(i < 200); f.go(1); } return f; };
for (const gear in GEAR) {
  test(`a broken guard, ${gear}: 1 second of rest after getting up, then 26 a second`, () => {
    const { h, go } = broke(gear);
    go(steps(REST) - 6); assert.equal(h.st, 0); go(12); assert.ok(h.st > 0);
    const st = h.st; go(60); near(h.st, st + STAMINA.regen / 2, .1);
  });
  test(`a broken guard, ${gear}: an early roll, blow or block is refused, also with more than 6 stamina`, () => {
    for (const k of ['roll', 'atk', 'block']) {
      const { s, h, go, count } = broke(gear);
      s.press(k); go(1); assert.equal(h.busy, false, k); s.release(k);
      go(steps(REST + 10 / STAMINA.regen)); assert.ok(h.st > STAMINA.low && h.st < STAMINA.empty.until);
      s.press(k); go(1); assert.equal(h.busy, false, k); assert.equal(count('tired'), 2, k);
    }
  });
  test(`a broken guard, ${gear}: a roll pressed just before getting up or just before 15 does not start`, () => {
    const { s, h, go, count } = breaks(gear);
    while (h.a === 'broken' && h.t < GUARD.broken - BUFFER / 2) go(1);
    s.press('roll'); go(steps(BUFFER) + 2); assert.notEqual(h.a, 'broken'); assert.equal(count('roll'), 0); assert.equal(count('tired'), 1);
    const g = broke(gear);
    while (g.h.st < STAMINA.empty.until - STAMINA.regen * BUFFER / 2) g.go(1);
    g.s.press('roll'); g.go(steps(BUFFER) + 2); assert.ok(g.h.st > STAMINA.empty.until); assert.equal(g.count('roll'), 0);
  });
  test(`a broken guard, ${gear}: a roll starts again once 15 are back, and not a step earlier`, () => {
    const { s, h, go, count } = broke(gear);
    let n = 0, st = 0;
    while (!count('roll')) { assert.ok(n < 400); st = h.st; s.press('roll'); go(1); n++; } // pressed again on every step
    near(st, STAMINA.empty.until, STAMINA.regen * STEP + .001); assert.ok(st < STAMINA.empty.until);
    near(n * STEP, REST + STAMINA.empty.until / STAMINA.regen, .06);
  });
  test(`a block that holds, ${gear}, does not exhaust: .6 s of rest, and a roll from just over 6`, () => {
    const { s, h, foe, go, count } = guard({ gear }), cost = HIT.wt * (1 - GEAR[gear].stability);
    h.st = cost + STAMINA.low + .5; h.hurt(HIT.dmg, foe, HIT); s.release('block');
    assert.equal(count('block'), 1); assert.equal(h.ex, false); near(h.st, STAMINA.low + .5); near(h.rd, STAMINA.delay);
    const st = h.st; let n = 0; while (h.st === st) { assert.ok(n < 200); go(1); n++; }
    assert.ok(n * STEP >= STAMINA.delay - STEP && n * STEP < STAMINA.empty.delay - .1, `${n * STEP}`);
    assert.ok(h.st < STAMINA.empty.until); s.press('roll'); go(1); assert.equal(count('roll'), 1);
  });
}
test('a full bar pays for one combo and not for the next', () => {
  const { atk1, atk2, atk3, roll } = STAMINA.cost;
  assert.ok(100 - atk1 - atk2 - atk3 >= roll && 100 - atk1 - atk2 - atk3 - roll < atk1);
});

// ---- the balance asked for
test('three to five blows from common enemies, two or three from the big ones', () => {
  for (const t in TY) for (const a in ATK[t]) if (!ATK[t][a].bash) {
    const n = Math.ceil(HERO.hp / ATK[t][a].dmg), big = t === 'warden' || t === 'sentinel';
    assert.ok(big ? n >= 2 && n <= 4 : n >= 3 && n <= 5, `${t} ${a}: ${n}`);
  }
});
test('light blows do not hold an enemy for ever', () => {
  const { s, h, foe, go } = fight([['hollow', 1.3]]);
  h.hp = 1e4; foe.hp = 1e4; foe.cd = 1;
  const c = ATK.hero.atk1; let swung = false;
  for (let i = 0; i < 6 && !swung; i++) { h.x = foe.x - 1.3; foe.hurt(20, h, c); for (let k = 0; k < 40; k++) { go(1); swung ||= foe.a.startsWith('atk'); } }
  assert.ok(swung);
});
