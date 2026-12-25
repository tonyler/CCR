import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ledger } from '../src/ledger.ts';

// The shared example in plan/roster.md, up to the end of the run.
// Its trading lines wait for the trading stage.
function example() {
  const ledger = new Ledger();
  const P = ledger.createPlayer();
  const S = ledger.inventory(P).items[0]!.id;
  const R = ledger.enter(P)!;
  const ore = [1, 2, 3].map(() => ledger.createLoot('ore').id);
  const blueprint = ledger.createLoot('blueprint').id;
  for (const id of [...ore, blueprint]) assert.ok(ledger.pickUp(R.id, id));
  return { ledger, P, S, R, ore, blueprint };
}

test('roster: equipping a pickup mid-run is refused', () => {
  const { ledger, P, S, R } = example();
  const found = ledger.createLoot('sword').id;
  ledger.pickUp(R.id, found);
  assert.equal(ledger.equip(P, found), 'loadout_locked');
  assert.equal(ledger.equip(P, S), 'loadout_locked');
  assert.deepEqual(ledger.inventory(P).equipped, [S]);
  assert.equal(ledger.items.get(S)!.reservation, R.id);
  ledger.end(R.id, 'extracted');
  assert.equal(ledger.equip(P, found), 'ok', 'allowed once it is safely out');
});

test('roster: dying before extraction keeps S and nothing else', () => {
  const { ledger, P, S, R, ore, blueprint } = example();
  assert.deepEqual(ledger.end(R.id, 'died'), { haul: [...ore, blueprint] });
  assert.deepEqual(ledger.inventory(P).items.map((i) => i.id), [S]);
  assert.equal(ledger.items.get(S)!.reservation, null);
  assert.equal(ledger.end(R.id, 'extracted'), null, 'a death cannot become an extraction');
  assert.deepEqual(ledger.audit(), []);
});

test('roster: extraction credits three ore and one blueprint once, also when repeated', () => {
  const { ledger, P, S, R, ore, blueprint } = example();
  assert.ok(ledger.end(R.id, 'extracted'));
  const after = ledger.inventory(P);
  assert.deepEqual(after.items.map((i) => i.id), [S, ...ore, blueprint]);
  assert.equal(after.items.at(-1)!.usesLeft, 2);
  const history = ledger.history.length;
  assert.equal(ledger.end(R.id, 'extracted'), null);
  assert.equal(ledger.end(R.id, 'died'), null);
  assert.deepEqual(ledger.inventory(P), after);
  assert.equal(ledger.history.length, history);
  assert.equal(ledger.history.filter((h) => h.event === 'credited').length, 4);
  assert.deepEqual(ledger.audit(), []);
});

test('an item cannot be in two hauls, and locked gear cannot be picked up', () => {
  const { ledger, S, ore } = example();
  const other = ledger.enter(ledger.createPlayer())!;
  assert.equal(ledger.pickUp(other.id, ore[0]!), false);
  assert.equal(ledger.pickUp(other.id, S), false);
  assert.equal(ledger.enter(other.player), null, 'one run at a time');
});

test('the audit notices a copied item', () => {
  const { ledger, R, ore } = example();
  ledger.enter(ledger.createPlayer())!.haul.push(ore[0]!);
  assert.ok(ledger.audit().length > 0);
  assert.equal(R.outcome, 'active');
});
