import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, type Config } from '../src/config.ts';
import { Ledger } from '../src/ledger.ts';
import { FIGHT } from '../src/test-values.ts';
import { Zone, type GameMap, type Snapshot, type ZoneEvent } from '../src/zone.ts';

const MAP: GameMap = { size: 120, bushes: [{ x: 20, z: 0 }], exits: [{ x: 0, z: 0 }], spawns: [{ x: 0, z: 0 }] };

function world(options: Partial<Config> = {}, map = MAP) {
  const config = { ...DEFAULTS, loot: 0, ...options };
  const ledger = new Ledger();
  const events: { to: string; e: ZoneEvent }[] = [];
  const zone = new Zone(config, ledger, (to, e) => events.push({ to, e }), map);
  const player = (x = 0, z = 0): string => {
    const id = ledger.createPlayer();
    assert.equal(zone.enter([id]), 'ok');
    Object.assign(zone.peek(id)!, { x, z });
    return id;
  };
  const steps = (n: number): void => { for (let i = 0; i < n; i++) zone.step(); };
  const seconds = (s: number): void => steps(Math.ceil(s * config.ticksPerSecond));
  const view = (id: string): Snapshot => new Map(zone.snapshots()).get(id)!;
  const refusals = (id: string): string[] => events.flatMap(({ to, e }) => (to === id && e.t === 'no' ? [e.why] : []));
  return { config, ledger, zone, events, player, steps, seconds, view, refusals };
}

test('the zone limit is a setting, and a group enters whole or not at all', () => {
  const w = world({ playersPerZone: 5 });
  const group = [1, 2, 3, 4].map(() => w.ledger.createPlayer());
  assert.equal(w.zone.enter(group), 'ok');
  assert.equal(new Set(group.map((g) => `${w.zone.peek(g)!.x},${w.zone.peek(g)!.z}`)).size, 1, 'friends share one spot');
  const pair = [w.ledger.createPlayer(), w.ledger.createPlayer()];
  assert.equal(w.zone.enter(pair), 'zone_full');
  assert.equal(w.zone.size, 4);
  assert.equal(w.ledger.activeRun(pair[0]!), null, 'refused entry locks nothing');
  assert.equal(w.zone.enter([pair[0]!]), 'ok');
  assert.equal(world().zone.enter(Array(5).fill('x')), 'group_too_big');
});

test('solo players start away from others', () => {
  const w = world({}, { ...MAP, spawns: [{ x: 0, z: 0 }, { x: 50, z: 50 }] });
  const a = w.ledger.createPlayer();
  const b = w.ledger.createPlayer();
  w.zone.enter([a]);
  w.zone.enter([b]);
  assert.notEqual(w.zone.peek(a)!.x, w.zone.peek(b)!.x);
});

test('nobody moves faster than the rules, whatever they send', () => {
  const w = world();
  for (const [x, z] of [[1000, 0], [1e308, 1e308], [-1, 1]] as const) {
    const p = w.player();
    for (let i = 0; i < 50; i++) w.zone.intent(p, { t: 'move', x, z });
    w.seconds(1);
    const at = w.zone.peek(p)!;
    assert.ok(Math.hypot(at.x, at.z) <= FIGHT.runSpeed + 0.001);
  }
  const p = w.player(59, 0);
  w.zone.intent(p, { t: 'move', x: 1, z: 0 });
  w.seconds(5);
  assert.equal(w.zone.peek(p)!.x, 60, 'stops at the edge');
});

test('attacks cannot be sped up and stamina never goes below zero', () => {
  const w = world();
  const a = w.player();
  const b = w.player(1, 0);
  let hits = 0;
  let hp = FIGHT.maxHp;
  for (let i = 0; i < 30; i++) {
    for (let k = 0; k < 20; k++) w.zone.intent(a, { t: k % 2 ? 'attack' : 'roll' });
    w.zone.peek(a)!.x = 0; // rolls would carry it away
    w.steps(1);
    assert.ok(w.zone.peek(a)!.stamina >= 0);
    const now = w.zone.peek(b)?.hp ?? 0;
    if (now < hp) hits++;
    hp = now;
  }
  assert.ok(hits <= Math.ceil(1 / FIGHT.attackSeconds), `${hits} hits in a second`);
  w.zone.peek(a)!.stamina = 0;
  w.zone.peek(a)!.action = 'idle';
  w.zone.intent(a, { t: 'attack' });
  w.zone.intent(a, { t: 'roll' });
  w.steps(1);
  assert.equal(w.zone.peek(a)!.action, 'idle');
  assert.deepEqual(w.refusals(a).slice(-2), ['tired', 'tired']);
});

test('a hit needs reach and direction, and hurts friends too', () => {
  const w = world();
  const [a, friend] = [w.ledger.createPlayer(), w.ledger.createPlayer()];
  w.zone.enter([a, friend]);
  const far = w.player(3, 0);
  const behind = w.player(-1, 0);
  w.zone.intent(a, { t: 'attack' });
  w.seconds(0.3);
  assert.equal(w.zone.peek(friend)!.hp, FIGHT.maxHp - FIGHT.attackDamage);
  assert.equal(w.zone.peek(far)!.hp, FIGHT.maxHp);
  assert.equal(w.zone.peek(behind)!.hp, FIGHT.maxHp);
});

test('a roll protects only during its first part', () => {
  for (const [wait, hurt] of [[0, false], [0.3, true]] as const) {
    const w = world();
    const a = w.player();
    const b = w.player(0.5, 0);
    w.zone.intent(b, { t: 'roll' });
    w.steps(1);
    w.seconds(wait);
    w.zone.peek(b)!.x = 0.5;
    w.zone.intent(a, { t: 'attack' });
    for (let i = 0; i < 5; i++) { w.steps(1); w.zone.peek(b)!.x = 0.5; }
    assert.equal(w.zone.peek(b)!.hp < FIGHT.maxHp, hurt);
  }
});

test('two players can strike each other down on the same tick', () => {
  const w = world();
  const a = w.player();
  const b = w.player(1, 0);
  w.zone.peek(b)!.face = Math.PI;
  for (const p of [a, b]) { w.zone.peek(p)!.hp = 1; w.zone.intent(p, { t: 'attack' }); }
  w.seconds(0.3);
  assert.equal(w.zone.size, 0);
});

test('one item goes to one player, also when both ask on the same tick', () => {
  const w = world();
  const a = w.player();
  const b = w.player();
  const ore = w.zone.placeLoot('ore', { x: 0, z: 0 });
  const far = w.zone.placeLoot('ore', { x: 10, z: 0 });
  w.zone.intent(a, { t: 'pickup', item: ore });
  w.zone.intent(b, { t: 'pickup', item: ore });
  w.zone.intent(a, { t: 'pickup', item: ore });
  w.zone.intent(a, { t: 'pickup', item: far });
  w.zone.intent(a, { t: 'pickup', item: 'made-up' });
  w.steps(1);
  assert.deepEqual(w.ledger.activeRun(a)!.haul, [ore]);
  assert.deepEqual(w.ledger.activeRun(b)!.haul, []);
  assert.deepEqual(w.refusals(a), ['not_there', 'not_there', 'not_there']);
  assert.deepEqual(w.refusals(b), ['not_there']);
  assert.deepEqual(w.ledger.audit(), []);
});

test('leaving takes the full time, however often it is asked for', () => {
  const w = world();
  const p = w.player();
  const near = w.player(10, 0);
  for (let i = 0; i < 100; i++) w.zone.intent(p, { t: 'extract' });
  w.seconds(3.9);
  assert.ok(w.zone.has(p));
  assert.deepEqual(w.events.filter(({ to }) => to === near).map(({ e }) => e), [{ t: 'leaving', exit: 0 }]);
  w.seconds(0.2);
  assert.equal(w.ledger.lastRun(p)!.outcome, 'extracted');
});

test('walking away, being hit, or standing elsewhere stops the leaving', () => {
  const w = world();
  const p = w.player();
  const foe = w.player(-1, 0);
  w.zone.intent(p, { t: 'extract' });
  w.zone.intent(foe, { t: 'attack' });
  w.seconds(0.3);
  assert.equal(w.zone.peek(p)!.exit, -1);
  w.zone.intent(p, { t: 'extract' });
  w.zone.intent(p, { t: 'move', x: 1, z: 0 });
  w.seconds(5);
  assert.ok(w.zone.has(p));
  w.zone.intent(p, { t: 'extract' });
  w.steps(1);
  assert.deepEqual(w.refusals(p), ['not_at_exit']);
});

test('dying on the last tick of leaving is a death, and the loot stays in the zone', () => {
  const w = world();
  const p = w.player();
  const foe = w.player(-1, 0);
  const ore = w.zone.placeLoot('ore', { x: 0, z: 0 });
  w.zone.intent(p, { t: 'pickup', item: ore });
  w.zone.intent(p, { t: 'extract' });
  w.steps(1);
  w.zone.peek(p)!.hp = 1;
  const left = w.zone.peek(p)!.leaveAt - w.zone.tick;
  w.steps(left - 4); // the blow lands on the fourth tick, the last one
  w.zone.intent(foe, { t: 'attack' });
  w.steps(3);
  assert.ok(w.zone.has(p));
  w.steps(1);
  assert.equal(w.ledger.lastRun(p)!.outcome, 'died');
  assert.equal(w.ledger.inventory(p).items.length, 1, 'only the sword');
  assert.deepEqual(w.zone.groundItems(), [ore]);
  w.zone.intent(p, { t: 'extract' });
  w.zone.intent(p, { t: 'pickup', item: ore });
  w.seconds(5);
  assert.deepEqual(w.zone.groundItems(), [ore], 'the dead do nothing');
  assert.deepEqual(w.ledger.audit(), []);
});

test('a player hidden in a bush appears in nobody else\'s messages', () => {
  const w = world();
  const hider = w.player(20.37, 0.41);
  const watcher = w.player(21.9, 0);
  const id = w.zone.peek(hider)!.id;
  w.zone.intent(hider, { t: 'move', x: 0.05, z: 0 });
  for (let i = 0; i < 60; i++) {
    w.steps(1);
    assert.deepEqual(w.view(watcher).players, []);
  }
  assert.equal(w.view(hider).you.hidden, true);
  assert.equal(w.events.length, 0);

  w.zone.intent(hider, { t: 'attack' });
  w.steps(1);
  assert.equal(w.view(watcher).players[0]?.[0], id, 'attacking gives it away');
  w.zone.peek(watcher)!.x = 30;
  w.seconds(DEFAULTS.revealSeconds);
  assert.deepEqual(w.view(watcher).players, [], 'only for a short time');

  Object.assign(w.zone.peek(watcher)!, { x: 21.9, z: 0, face: Math.PI });
  w.zone.intent(watcher, { t: 'attack' });
  w.seconds(0.2);
  assert.equal(w.view(watcher).players[0]?.[0], id, 'being hit does too');
});

test('players and items out of view are not sent, and items are sent once', () => {
  const w = world();
  const p = w.player();
  w.player(40, 0);
  const near = w.zone.placeLoot('ore', { x: 5, z: 0 });
  w.zone.placeLoot('ore', { x: 40, z: 0 });
  assert.deepEqual([...w.zone.snapshots(() => false)], [], 'a slow device is skipped');
  const first = w.view(p);
  assert.deepEqual(first.players, []);
  assert.deepEqual(first.items?.map((i) => i[0]), [near], 'and still learns of the item afterwards');
  assert.equal(w.view(p).items, undefined);
  w.zone.peek(p)!.x = -40;
  assert.deepEqual(w.view(p).gone, [near]);
});

test('without a connection the character stays, can be hurt, and the run ends by itself', () => {
  const w = world();
  const p = w.player(5, 0);
  const foe = w.player(4, 0);
  const ore = w.zone.placeLoot('ore', { x: 5, z: 0 });
  w.zone.intent(p, { t: 'pickup', item: ore });
  w.zone.intent(p, { t: 'move', x: 1, z: 0 });
  w.steps(1);
  w.zone.intent(p, { t: 'move', x: 1, z: 0 });
  w.zone.connected(p, false);
  const x = w.zone.peek(p)!.x;
  w.zone.intent(foe, { t: 'attack' });
  w.seconds(9.9);
  assert.equal(w.zone.peek(p)!.x, x);
  assert.equal(w.zone.peek(p)!.hp, FIGHT.maxHp - FIGHT.attackDamage);
  w.seconds(0.2);
  assert.equal(w.ledger.lastRun(p)!.outcome, 'abandoned');
  assert.equal(w.ledger.inventory(p).items[0]!.reservation, null, 'the gear is free again');
  assert.deepEqual(w.zone.groundItems(), [ore]);
  assert.equal(w.zone.enter([p]), 'ok');
  assert.deepEqual(w.ledger.audit(), []);
});

test('loot comes back up to its limit', () => {
  const w = world({ loot: 3 });
  const p = w.player();
  const id = w.zone.groundItems()[0]!;
  w.view(p);
  Object.assign(w.zone.peek(p)!, { x: 0, z: 0 });
  const own = w.zone.placeLoot('ore', { x: 0, z: 0 });
  w.zone.intent(p, { t: 'pickup', item: own });
  w.seconds(5);
  assert.equal(w.zone.groundItems().length, 3);
  assert.ok(w.zone.groundItems().includes(id));
});

test('the open questions are settings: both answers work', () => {
  for (const yes of [true, false]) {
    const w = world({ friendsSeeEachOtherInBushes: yes, hitStopsLeaving: yes, leavingNeedsConnection: yes });
    const [a, friend] = [w.ledger.createPlayer(), w.ledger.createPlayer()];
    w.zone.enter([a, friend]);
    const stranger = w.player(20, 0);
    for (const p of [a, friend]) w.zone.peek(p)!.x = 20;
    assert.equal(w.view(a).players.length, yes ? 1 : 0);
    assert.equal(w.view(stranger).players.length, 0, 'strangers never see them');

    for (const p of [a, friend, stranger]) w.zone.peek(p)!.x = 0;
    w.zone.intent(a, { t: 'extract' });
    w.zone.intent(friend, { t: 'attack' });
    w.seconds(0.2);
    assert.equal(w.zone.peek(a)!.hp, FIGHT.maxHp - FIGHT.attackDamage);
    assert.equal(w.zone.peek(a)!.exit, yes ? -1 : 0);
    w.zone.intent(stranger, { t: 'extract' });
    w.steps(1);
    w.zone.connected(stranger, false);
    w.seconds(5);
    assert.equal(w.zone.has(stranger), yes);
  }
});
