// The rules in plain numbers. Dice always show .5, so a blow does exactly its listed damage.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { ATK, DUR, HERO, STEP, TY } from '../../src/rules/data.ts';
import { FIT, pose } from '../../src/poses.js';
import { fight, near, X, Z } from './arena.mjs';
import { newGame } from './new-game.mjs';

test('combo: three blows of 20, 22 and 34, the third one heavy', () => {
  const { s, h, foe, did, go } = fight([['warden', 1.4]]);
  for (let i = 0; i < 200; i++) { if (i % 10 === 0) s.press('atk'); go(1); if (did.filter(e => e.k === 'hit').length === 3) break; }
  const hits = did.filter(e => e.k === 'hit' && e.from === h);
  assert.deepEqual(hits.map(e => e.dmg), [20, 22, 34]);
  assert.deepEqual(hits.map(e => !!e.c.big), [false, false, true]);
  assert.equal(foe.hp, 580 - 76);
});
test('a blow lands .16 s after it starts, and only once', () => {
  const { s, foe, until, go, count } = fight([['hollow', 1.3]]);
  s.press('atk');
  const ev = until('hit');
  assert.ok(Math.abs(ev.i * STEP - ATK.hero.atk1.hit) <= 2 * STEP, `after ${ev.i * STEP} s`);
  go(60);
  assert.equal(count('hit'), 1);
  assert.equal(foe.hp, 100 - 20);
});
test('a blow at an enemy within two meters lands, wherever it stands', () => {
  for (const d of [.9, 1.5, 2.1]) for (let k = 0; k < 16; k++) for (const stick of [0, 1]) {
    const f = fight([['hollow', 2]]), x = Math.cos(k * Math.PI / 8), z = Math.sin(k * Math.PI / 8);
    f.s.put(f.foe, f.h.x + x * d, f.h.z + z * d); f.s.press('atk'); f.go(2, stick ? [x, z, 1] : [0, 0, 0]); f.go(40);
    assert.equal(f.count('hit'), 1, `${d} m, direction ${k}, stick ${stick}`);
  }
});
test('a blow out of reach does nothing', () => {
  const { s, go, count } = fight([['warden', 5]]);
  s.press('atk'); go(60);
  assert.equal(count('swing'), 1);
  assert.equal(count('hit'), 0);
});
test('a press waits .18 s, no longer', () => {
  const { s, h, go } = fight();
  s.press('roll'); go(20); // rolling
  s.press('flask'); h.hp = 50; go(20); assert.equal(s.buf, 'flask'); go(3);
  assert.equal(s.buf, '');
});

// every enemy attack: listed damage when it lands, none through a roll
const BLOWS = [['hollow', 'atk1', 1.3, 25], ['hollow', 'atk2', 1.3, 25], ['sentinel', 'atk1', 1.6, 40], ['sentinel', 'atk2', 1.1, 24],
  ['wolf', 'atk1', 2.4, 25], ['warden', 'atk1', 2, 42], ['warden', 'atk2', 2, 32], ['archer', 'atk1', 4, 22]];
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
    assert.equal(h.hp, 100 - dmg);
  });
  test(`${t} ${a} passes through a roll`, () => {
    const plain = fight([[t, d]]);
    plain.attack(plain.foe, a);
    const at = plain.until('hit').i;
    const { s, h, foe, did, go, attack } = fight([[t, d]]);
    attack(foe, a);
    go(at - 12); s.press('roll'); go(16); // the same moment now falls inside the roll
    assert.equal(h.hp, 100);
    assert.equal(did.filter(e => e.k === 'dodge').length, 1);
  });
}
test('a roll cannot be hurt for .24 s, then it can', () => {
  for (const [wait, safe] of [[.05, true], [.22, true], [.26, false]]) {
    const { s, h, foe, go } = fight([['hollow', 1.3]]);
    s.press('roll'); go(1 + Math.round(wait / STEP));
    h.hurt(10, foe, ATK.hollow.atk1);
    assert.equal(h.hp, safe ? 100 : 90, `${wait} s into the roll`);
  }
});
test('rolling through a blow gives 12 stamina back, once', () => {
  const { s, h, foe, go, count } = fight([['hollow', 1.3]], { st: 60 });
  s.press('roll'); go(5);
  const st = h.st;
  h.hurt(10, foe, ATK.hollow.atk1); h.hurt(10, foe, ATK.hollow.atk1);
  assert.equal(h.st, st + 12);
  assert.equal(count('dodge'), 1);
});

test('stamina: a blow costs 18, a roll 28', () => {
  for (const [k, cost] of [['atk', 18], ['roll', 28]]) { const { s, h, go } = fight(); s.press(k); go(1); near(h.st, 100 - cost); }
});
test('stamina: too tired for anything at 6', () => {
  for (const [k, st] of [['atk', 5.5], ['roll', 5.5], ['block', 5.5]]) {
    const { s, h, go, count } = fight([], { st });
    s.press(k); go(1);
    assert.equal(count('tired'), 1);
    assert.equal(h.busy, false);
  }
});
test('flask: one sip gives 40 health at .55 s', () => {
  const { s, h, go, until } = fight([], { hp: 20 });
  s.press('flask'); go(1);
  assert.equal(h.fl, 2); assert.equal(h.hp, 20);
  near(until('drink').i * STEP, .55, .03);
  assert.equal(h.hp, 60);
});
test('flask: never over full health, not drunk when full or empty', () => {
  const a = fight([], { hp: 80 }); a.s.press('flask'); a.go(90); assert.equal(a.h.hp, 100);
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
  for (let i = 0; i < 260; i++) { if (i % 10 === 0) s.press('atk'); go(1); if (did.some(e => e.k === 'guardbreak')) break; }
  assert.deepEqual(did.filter(e => ['block', 'guardbreak', 'hit'].includes(e.k)).map(e => e.k), ['block', 'block', 'guardbreak']);
  assert.equal(foe.a, 'open');
  assert.equal(foe.hp, 210 - 13);
});

test('Warden: the hammer sends a shock wave of 14, 3 m far, 4.3 m under half health', () => {
  for (const [hp, R] of [[580, 3], [280, 4.3]]) {
    const { s, h, foe, attack, until, go } = fight([['warden', 4.4]]);
    foe.hp = hp; attack(foe, 'atk1');
    until('slam');
    assert.equal(s.waves.length, 1); assert.equal(s.waves[0].R, R);
    h.x = s.waves[0].x - 2; h.z = s.waves[0].z; // out of the hammer's way, in the way of the wave
    const ev = until('hit', 60);
    assert.equal(ev.from.type, 'wave'); assert.equal(ev.dmg, 14);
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
  for (const t in DUR) for (const a in DUR[t]) if (!FIT[t]?.[a] && a !== 'open') assert.equal(DUR[t][a], atlas[t].d[a], `${t} ${a}`);
  for (const t in atlas) for (const a in atlas[t].d) if (t !== 'arrow') assert.ok(DUR[t][a], `${t} ${a} is drawn but has no length`);
});
test('every action has a picture at every moment, and a swing shows its blow when it lands', () => {
  const { atlas } = JSON.parse(fs.readFileSync(new URL('../../assets/assets.json', import.meta.url)));
  for (const t in DUR) for (const a in DUR[t]) for (let s = 0; s <= Math.min(DUR[t][a], 2); s += .01) {
    const [b, u] = pose(t, a, s);
    assert.ok(atlas[t][b + 0] && u >= 0 && u <= atlas[t].d[b] + .01, `${t} ${a} at ${s}: ${b} ${u}`);
  }
  for (const [a, hit] of [['atk1', .075], ['atk2', .075], ['atk3', .15]]) near(pose('hero', a, ATK.hero[a].hit)[1], hit); // where the drawn blade meets
});
test('what the game draws from a report names every part of it that it uses', () => {
  const src = fs.readFileSync(new URL('../../src/game.js', import.meta.url), 'utf8');
  const list = src.slice(src.indexOf('const SHOW={')).split(/\n(?! )/)[0].split(/\n (?=\w+\()/).slice(1);
  assert.ok(list.length > 15);
  for (const one of list) {
    const [, k, args] = one.match(/^(\w+)\((?:\{(.*?)\})?\)/), body = one.slice(one.indexOf(')') + 1).replace(/'[^']*'/g, '');
    for (const part of ['from', 'dmg', 'dead', 'open'])
      if (new RegExp(`(?<![.\\w])${part}(?!\\w|:)`).test(body)) assert.match(args ?? '', new RegExp(`\\b${part}\\b`), `${k} uses ${part}`);
  }
});
test('the rules know nothing of graphics, page, sound, clock or their own dice', () => {
  const dir = new URL('../../src/rules/', import.meta.url), files = [...fs.readdirSync(dir).map(f => 'rules/' + f), 'land.js'];
  for (const f of files) {
    const code = fs.readFileSync(new URL('../' + f, dir), 'utf8').replace(/\/\/.*/g, '');
    for (const m of code.matchAll(/from\s*'([^']+)'/g)) assert.match(m[1], /^\.\.?\/(land\.js|\w+\.ts)$/, f);
    assert.doesNotMatch(code, /\b(THREE|document|window|navigator|AudioContext|performance|Date|setTimeout|setInterval|requestAnimationFrame)\b|Math\.random/, f);
  }
});
