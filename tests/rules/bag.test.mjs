// The bag: what is found, what is worn, what that does in a fight, and what comes back after a reload
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Bag, KINDS, SLOTS, WOOD_EDGE } from '../../src/rules/bag.ts';
import { Sim } from '../../src/rules/sim.ts';

const story = JSON.parse(fs.readFileSync(new URL('../../content/chapters/sequence-1.json', import.meta.url)));
let last = 0; const no = () => 'n' + ++last;
const all = b => { for (const i of story.items) b.take(i.id, no()); return b; };

test('bag: every item of the story is one we know, in the same slot', () => {
  for (const i of story.items) assert.equal(KINDS[i.id]?.slot, i.slot, i.id);
});
test('bag: each thing found has its own number', () => {
  const b = new Bag(), a = b.take('road_sword', no()), c = b.take('road_sword', no());
  assert.notEqual(a.uid, c.uid); assert.equal(b.take('road_sword', a.uid), null); assert.equal(b.items().length, 2); assert.equal(b.take('toString', no()), null); assert.equal(b.items().length, 2);
});
test('bag: things can be put on in any order, and it is full only with all three', () => {
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
    const b = all(new Bag()); assert.equal(b.equip('nothing'), false);
    order.forEach((n, i) => { assert.equal(b.full(), false); assert.ok(b.equip(story.items[n].id)); assert.equal(SLOTS.filter(s => b.equipped()[s]).length, i + 1); });
    assert.ok(b.full()); assert.equal(b.stats().gear, 'shield');
  }
});
test('bag: a second sword takes the place of the first', () => {
  const b = new Bag(), a = b.take('road_sword', no()), c = b.take('road_sword', no()); b.equip(a.uid); b.equip(c.uid);
  assert.equal(b.equipped().weapon.uid, c.uid); assert.equal(b.worn(a.uid), false);
});
test('bag: a save comes back the same, and a broken one does no harm', () => {
  const b = all(new Bag()); for (const i of story.items) b.equip(i.id);
  assert.deepEqual(Bag.load(JSON.parse(JSON.stringify(b.save()))).save(), b.save());
  for (const d of [null, 5, 'x', {}, { own: 3 }, { own: [null, { uid: 'a' }, { uid: 'a', id: 'gone' }, { uid: 1, id: 'road_sword' }], on: { weapon: 'a' } }]) assert.deepEqual(Bag.load(d).save(), { own: [], on: {} });
  const w = Bag.load({ own: [{ uid: 'a', id: 'road_sword' }, { uid: 'a', id: 'padded_coat' }], on: { armor: 'a', weapon: 'a' } }); assert.equal(w.items().length, 1); assert.equal(w.equipped().armor, null);
});
test('bag: a steel sword hits harder than wood, and a coat lets less through', () => {
  const dmg = s0 => { const s = new Sim({ rnd: () => .5 }); s.begin({ x: 0, z: 2 }, { x: 5, z: 2 }); s.edge = s0.edge; s.coat = s0.coat; s.foes([['hollow', 1, 2]]);
    const f = s.E[2], c = { hit: 0, end: 0, dmg: 20, kb: 1, st: 0 }; f.hurt(20, s.hero, c); s.hero.hurt(20, f, c); s.kael.hurt(20, f, c); return [f.mhp - f.hp, s.hero.mhp - s.hero.hp, s.kael.mhp - s.kael.hp]; };
  const b = all(new Bag()), bare = dmg(b.stats()); for (const i of story.items) b.equip(i.id); const armed = dmg(b.stats());
  assert.deepEqual(bare, [20 * WOOD_EDGE | 0, 20, 20]); assert.deepEqual(armed, [20, 16, 16]);
});
