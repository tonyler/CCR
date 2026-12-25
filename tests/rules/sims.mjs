// Whole fights by pretend players (bots.mjs): mindless pressing against answering each blow in time.
// Shared out over sims-*.test.mjs so they run at the same time
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { careful, hitAndRoll, many, spam, turtle } from './bots.mjs';
import { newGame } from './new-game.mjs';

const N = 24, pc = v => Math.round(v * 100) + '%';
const FIGHTS = [
  { name: 'one Hollow', foes: [['hollow', 3, 0]], costly: true }, // the first enemy: a masher may live, but pays for it
  { name: 'two Hollows', foes: [['hollow', 3, 0], ['hollow', 4.5, 1]] },
  { name: 'Sentinel', foes: [['sentinel', 4, 0]] },
  { name: 'Warden', foes: [['warden', 5, 0]], parry: .6 },
];
const play = (t, foes, name, bot) => { const m = many(newGame, foes, bot, N); t.diagnostic(`${name}: won ${pc(m.won)}, health left ${pc(m.hp)}, ${m.time.toFixed(0)} s`); return m; };
export function sims(part) {
  for (const { name, foes, costly, parry = .9 } of FIGHTS.filter((_, i) => [0, 0, 1, 2][i] === part)) test(`${name}: pressing attack loses, defending in time wins`, t => {
    const mash = play(t, foes, 'only attack', spam), dodge = play(t, foes, 'attack and roll', hitAndRoll), good = play(t, foes, 'parry', r => careful('parry', r));
    if (costly) assert.ok(mash.hp < .5 && good.hp > .85); else { assert.ok(mash.won <= .35); assert.ok(dodge.won <= .65); }
    assert.ok(good.won >= parry); assert.ok(good.hp > mash.hp + .3);
  });
  if (part === 1) test('blocking and striking back beats the Sentinel, if stamina is kept for the next block', t => {
    const keeps = play(t, FIGHTS[2].foes, 'block', r => careful('block', r, .08, true)), spends = play(t, FIGHTS[2].foes, 'block, stamina spent on every opening', r => careful('block', r));
    assert.ok(keeps.won >= .8); assert.ok(keeps.hp > spends.hp + .2);
  });
  if (part === 3) test('hiding behind the shield never wins', t => { for (const f of FIGHTS.slice(0, 3)) assert.equal(play(t, f.foes, f.name, turtle).won, 0); });
}
