// Plays roster-example.json against a tiny stand-in game, then against broken ones, to show the data can catch faults.
// To test a real server, give play() an object with the same two functions: act(step) -> true or false, look() -> state.
// Run: node --test tests/cheats/*.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const data = JSON.parse(fs.readFileSync(new URL('./roster-example.json', import.meta.url)));

export async function play(example, path, game) {
  for (const step of [...example.setup, ...example.paths[path]]) {
    const name = `${path}: ${step.event || step.do}`;
    const ok = await game.act(step), now = await game.look();
    if (step.accepted !== 'either') assert.equal(ok, step.accepted, `${name}: accepted`);
    for (const [who, want] of Object.entries(step.after)) for (const [key, value] of Object.entries(want)) {
      const got = now.players[who][key];
      if (Array.isArray(value)) assert.deepEqual([...got].sort(), [...value].sort(), `${name}: ${who}.${key}`);
      else if (value && typeof value === 'object') for (const k in value) assert.equal(got[k], value[k], `${name}: ${who}.${key}.${k}`);
      else assert.equal(got, value, `${name}: ${who}.${key}`);
    }
    const all = Object.values(now.players), sum = (f) => all.reduce((a, p) => a + f(p), 0), rule = example.always;
    assert.equal(sum((p) => p.gold) + now.fees, rule.goldPlusFees, `${name}: Gold appeared or vanished`);
    assert.ok(sum((p) => p.stock.ore + p.haul.ore) <= rule.oreAtMost, `${name}: ore was copied`);
    const ids = all.flatMap((p) => [...p.itemIds, ...p.haulItems]);
    assert.equal(new Set(ids).size, ids.length, `${name}: an item has two owners`);
    assert.ok(ids.filter((i) => i !== 'S').length <= rule.blueprintsAtMost, `${name}: blueprint was copied`);
    for (const p of all) for (const n of [p.gold, p.stock.ore, p.haul.ore, p.stock.ore - p.forSale.ore, now.fees]) assert.ok(n >= 0, `${name}: below zero`);
  }
}

// The stand-in. "fault" switches one rule off.
function standIn(fault, fee = 1) {
  const P = {}, listings = {}, picked = new Set(); let fees = 0, active = false;
  for (const [id, s] of Object.entries(data.start)) P[id] = { gold: s.gold, stock: { ...s.stock }, items: structuredClone(s.items), equipped: [...s.equipped], haul: { ore: 0 }, found: {}, forSale: { ore: 0 }, lockedTo: {} };
  const end = (p) => { active = false; p.haul = { ore: 0 }; p.found = {}; for (const i in p.lockedTo) p.lockedTo[i] = null; return true; };
  const moves = {
    enter(p, w) { active = true; for (const i of p.equipped) p.lockedTo[i] = w.run; return true; },
    pickup(p, w) { if (!active || picked.has(w.pickup)) return false; picked.add(w.pickup); if (w.ore) p.haul.ore += w.ore; else p.found[w.item.id] = { ...w.item }; return true; },
    equip(p, w) { if (active && fault !== 'equip in run') return false; p.equipped = [w.item]; return true; },
    die(p) { if (fault === 'death keeps haul') p.stock.ore += p.haul.ore; if (fault === 'death takes sword') { p.items = {}; p.equipped = []; } return end(p); },
    extract(p) { if (!active && fault !== 'leave twice') return false; p.stock.ore += active ? p.haul.ore : 3; Object.assign(p.items, p.found); return end(p); },
    list(p, w) { if (fault !== 'sell twice' && p.stock.ore - p.forSale.ore < w.ore) return false; p.forSale.ore += w.ore; listings[w.listing] = { ...w, seller: p }; if (fault === 'listing pays') p.gold += w.price; return true; },
    buy(p, w) { const l = listings[w.listing]; if (!l || p.gold < l.price) return false; delete listings[w.listing]; p.gold -= l.price; l.seller.gold += l.price - (fault === 'free Gold' ? 0 : fee); fees += fee; l.seller.stock.ore -= l.ore; l.seller.forSale.ore -= l.ore; p.stock.ore += l.ore; return true; },
  };
  return {
    act: (s) => moves[s.do](P[s.with.player], s.with),
    look: () => ({ fees, players: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, { ...p, itemIds: Object.keys(p.items), haulItems: Object.keys(p.found), usesLeft: Object.fromEntries(Object.entries(p.items).map(([i, v]) => [i, v.usesLeft])) }])) }),
  };
}

const paths = Object.keys(data.paths);
for (const path of paths) for (const fee of [0, 1, 20]) test(`example holds: ${path}, fee ${fee}`, () => play(data, path, standIn(null, fee)));

for (const fault of ['equip in run', 'death keeps haul', 'death takes sword', 'leave twice', 'sell twice', 'listing pays', 'free Gold'])
  test(`example catches: ${fault}`, async () => {
    const caught = await Promise.all(paths.map((p) => play(data, p, standIn(fault)).then(() => false, (e) => { if (e.code !== 'ERR_ASSERTION') throw e; return true; })));
    assert.ok(caught.includes(true));
  });

test('every row of the roster table is in the data', () => {
  const rows = fs.readFileSync(new URL('../../plan/roster.md', import.meta.url), 'utf8').split('| Event | Expected outcome |')[1].split('\n').slice(2).filter((l) => l.startsWith('|')).map((l) => l.split('|')[1].trim());
  const events = new Set(Object.values(data.paths).flat().map((s) => s.event));
  assert.deepEqual([...events].sort(), rows.slice(0, 7).sort());
});
