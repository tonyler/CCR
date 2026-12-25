import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PLACEHOLDER_COMBAT_RULES } from '../src/combatPlaceholder.js';
import { InventoryStore } from '../src/inventory.js';
import { parseClientMessage } from '../src/protocol.js';
import { Zone } from '../src/zone.js';

describe('Zone capacity, groups, and solo spawns', () => {
  it('enforces configurable maxPlayers setting (20, and scales to 40+)', () => {
    const zone20 = new Zone({ maxPlayers: 20 });
    for (let i = 1; i <= 20; i++) {
      const res = zone20.joinPlayer({ playerId: `p-${i}` });
      assert.equal(res.ok, true, `player ${i} should join`);
    }
    const over = zone20.joinPlayer({ playerId: 'p-21' });
    assert.equal(over.ok, false);
    if (!over.ok) assert.equal(over.code, 'ZONE_FULL');

    const zone40 = new Zone({ maxPlayers: 40 });
    for (let i = 1; i <= 40; i++) {
      const res = zone40.joinPlayer({ playerId: `q-${i}` });
      assert.equal(res.ok, true, `player ${i} should join 40-slot zone`);
    }
    assert.equal(zone40.getActivePlayerCount(), 40);
  });

  it('spawns group of up to 4 at the exact same spot, rejects 5th, and places solos away', () => {
    const zone = new Zone({ maxPlayers: 20, maxGroupSize: 4 });

    const g1 = zone.joinPlayer({ playerId: 'g1', groupCode: 'friends-1' });
    const g2 = zone.joinPlayer({ playerId: 'g2', groupCode: 'friends-1' });
    const g3 = zone.joinPlayer({ playerId: 'g3', groupCode: 'friends-1' });
    const g4 = zone.joinPlayer({ playerId: 'g4', groupCode: 'friends-1' });
    assert.equal(g1.ok && g2.ok && g3.ok && g4.ok, true);
    if (g1.ok && g2.ok && g3.ok && g4.ok) {
      assert.deepEqual(g2.joinedMessage.spawn, g1.joinedMessage.spawn);
      assert.deepEqual(g3.joinedMessage.spawn, g1.joinedMessage.spawn);
      assert.deepEqual(g4.joinedMessage.spawn, g1.joinedMessage.spawn);

      // Solo player starts away from the group spawn.
      const solo = zone.joinPlayer({ playerId: 'solo-1' });
      assert.equal(solo.ok, true);
      if (solo.ok) {
        const dist = Math.hypot(
          solo.joinedMessage.spawn.x - g1.joinedMessage.spawn.x,
          solo.joinedMessage.spawn.z - g1.joinedMessage.spawn.z,
        );
        assert.ok(dist > 20, `solo spawn should be well away from group spawn (got ${dist})`);
      }
    }

    const g5 = zone.joinPlayer({ playerId: 'g5', groupCode: 'friends-1' });
    assert.equal(g5.ok, false);
    if (!g5.ok) assert.equal(g5.code, 'GROUP_FULL');
  });
});

describe('Server authority and anti-cheat checks', () => {
  it('rejects authoritative state spoofing and malformed messages', () => {
    const spoofPos = parseClientMessage(JSON.stringify({ type: 'move', dirX: 1, dirZ: 0, x: 999 }));
    assert.equal(spoofPos.ok, false);
    if (!spoofPos.ok) assert.equal(spoofPos.code, 'AUTHORITATIVE_FIELD_FORBIDDEN');

    const spoofHp = parseClientMessage(JSON.stringify({ type: 'attack', hp: 9999 }));
    assert.equal(spoofHp.ok, false);

    const badJson = parseClientMessage('{not-json');
    assert.equal(badJson.ok, false);

    const nanMove = parseClientMessage(JSON.stringify({ type: 'move', dirX: 'fast', dirZ: 0 }));
    assert.equal(nanMove.ok, false);
  });

  it('clamps oversized movement vectors to server max speed', () => {
    const zone = new Zone({ tickRate: 20 });
    const joined = zone.joinPlayer({ playerId: 'speedy' });
    assert.equal(joined.ok, true);
    if (!joined.ok) return;

    const startX = joined.player.x;
    zone.handleIntent('speedy', { type: 'move', dirX: 10000, dirZ: 0, sprint: false });
    zone.step();

    const moved = Math.abs(zone.getPlayer('speedy')!.x - startX);
    const expected = PLACEHOLDER_COMBAT_RULES.moveSpeed / 20;
    assert.ok(
      Math.abs(moved - expected) < 1e-6,
      `expected server-clamped move ${expected}, got ${moved}`,
    );
  });

  it('enforces attack cooldown and stamina costs, and grants roll i-frames', () => {
    const zone = new Zone({ tickRate: 20 });
    const a = zone.joinPlayer({ playerId: 'attacker', groupCode: 'duo' });
    const b = zone.joinPlayer({ playerId: 'defender', groupCode: 'duo' });
    assert.equal(a.ok && b.ok, true);

    // Attack once succeeds; immediate repeat is rejected by cooldown.
    assert.equal(zone.handleIntent('attacker', { type: 'attack', dirX: 1, dirZ: 0 }), null);
    const spam = zone.handleIntent('attacker', { type: 'attack', dirX: 1, dirZ: 0 });
    assert.ok(spam && spam.type === 'error' && spam.code === 'ATTACK_COOLDOWN');

    // Defender rolls before attack windup completes -> i-frames prevent damage.
    assert.equal(zone.handleIntent('defender', { type: 'roll', dirX: 0, dirZ: 1 }), null);
    for (let i = 0; i < 6; i++) zone.step();
    assert.equal(zone.getPlayer('defender')!.hp, PLACEHOLDER_COMBAT_RULES.maxHp);

    // Exhaust stamina and verify attack/roll are refused when stamina is insufficient.
    const attacker = zone.getPlayer('attacker')!;
    attacker.stamina = 5;
    attacker.attackCooldownTicks = 0;
    attacker.attackPending = false;
    const noStamAtk = zone.handleIntent('attacker', { type: 'attack', dirX: 1, dirZ: 0 });
    assert.ok(noStamAtk && noStamAtk.type === 'error' && noStamAtk.code === 'INSUFFICIENT_STAMINA');

    const noStamRoll = zone.handleIntent('attacker', { type: 'roll', dirX: 1, dirZ: 0 });
    assert.ok(noStamRoll && noStamRoll.type === 'error' && noStamRoll.code === 'INSUFFICIENT_STAMINA');
  });

  it('friendly fire hurts and kills friends from the same entry group, dropping only pending haul', () => {
    const inv = new InventoryStore();
    inv.grantItem('friend-b', { id: 'sword-entry', type: 'iron_sword' });

    const zone = new Zone(
      {
        tickRate: 20,
        groupSpawns: [{ x: 0, z: 0 }],
      },
      inv,
    );
    const fa = zone.joinPlayer({ playerId: 'friend-a', groupCode: 'squad' });
    const fb = zone.joinPlayer({
      playerId: 'friend-b',
      groupCode: 'squad',
      loadoutIds: ['sword-entry'],
    });
    assert.equal(fa.ok && fb.ok, true);

    // Friend B picks up one loot item.
    const loot = zone.spawnWorldLoot({ itemType: 'ore', quantity: 2, x: 0.5, z: 0 });
    const pick = zone.handleIntent('friend-b', { type: 'pickup', lootId: loot.id });
    assert.ok(pick && pick.type === 'pickupOk');

    // Friend A repeatedly attacks Friend B (friendly fire is always on).
    let deathEventSeen = false;
    for (let swings = 0; swings < 5 && !deathEventSeen; swings++) {
      zone.handleIntent('friend-a', { type: 'attack', dirX: 1, dirZ: 0 });
      for (let t = 0; t < 15; t++) {
        const res = zone.step();
        if (res.events.some((e) => e.message.type === 'death' && e.message.playerId === 'friend-b')) {
          deathEventSeen = true;
          break;
        }
      }
      // Recover stamina between swings.
      const pA = zone.getPlayer('friend-a');
      if (pA) pA.stamina = pA.maxStamina;
    }

    assert.equal(deathEventSeen, true, 'friend-b must die from friendly fire');
    assert.equal(zone.getPlayer('friend-b'), undefined);

    // Entry sword is kept and unreserved; pending ore is NOT credited to friend-b.
    const sword = inv.getItem('sword-entry')!;
    assert.equal(sword.ownerId, 'friend-b');
    assert.equal(sword.reservedBy, null);
    assert.equal(inv.getTotalQuantity('friend-b', 'ore'), 0);

    // Pending haul dropped on the ground so friend-a (or a scavenger) can pick it up.
    const dropped = zone.getAllWorldLoot();
    assert.equal(dropped.length, 1);
    assert.equal(dropped[0].itemType, 'ore');
    assert.equal(dropped[0].quantity, 2);
  });

  it('first player to claim ground loot wins; second attempt cannot duplicate item', () => {
    const zone = new Zone({ groupSpawns: [{ x: 10, z: 10 }] });
    zone.joinPlayer({ playerId: 'looter-1', groupCode: 'race' });
    zone.joinPlayer({ playerId: 'looter-2', groupCode: 'race' });

    const loot = zone.spawnWorldLoot({ itemType: 'ore', quantity: 1, x: 10.5, z: 10 });
    const first = zone.handleIntent('looter-1', { type: 'pickup', lootId: loot.id });
    const second = zone.handleIntent('looter-2', { type: 'pickup', lootId: loot.id });
    const repeat = zone.handleIntent('looter-1', { type: 'pickup', lootId: loot.id });

    assert.ok(first && first.type === 'pickupOk');
    assert.ok(second && second.type === 'error' && second.code === 'LOOT_NOT_FOUND');
    assert.ok(repeat && repeat.type === 'error' && repeat.code === 'LOOT_NOT_FOUND');
  });
});

describe('Bush stealth visibility', () => {
  it('never sends the position of a hidden player in a bush to other players, reveals briefly on attack, then hides again', () => {
    const zone = new Zone({
      tickRate: 20,
      bushes: [{ id: 'bush-test', x: 10, z: 0, radius: 4 }],
      groupSpawns: [{ x: 10, z: 0 }],
      soloSpawns: [{ x: 20, z: 0 }],
    });

    const hidden = zone.joinPlayer({ playerId: 'sneak', groupCode: 'b' });
    const observer = zone.joinPlayer({ playerId: 'watcher' });
    assert.equal(hidden.ok && observer.ok, true);

    const step1 = zone.step();
    const watcherSnap = step1.snapshots.get('watcher');
    const sneakSnap = step1.snapshots.get('sneak');
    assert.ok(watcherSnap && watcherSnap.type === 'snapshot');
    assert.ok(sneakSnap && sneakSnap.type === 'snapshot');

    // Hidden player sees themselves in bush, but observer snapshot completely omits them.
    assert.equal(sneakSnap.self.inBush, true);
    assert.equal(sneakSnap.self.hidden, true);
    assert.equal(watcherSnap.players.length, 0);
    assert.equal(JSON.stringify(watcherSnap).includes('sneak'), false);

    // Moving inside bush emits only bushRustle with bushId (never player ID or coordinates).
    zone.handleIntent('sneak', { type: 'move', dirX: 1, dirZ: 0 });
    let rustleSeen = false;
    for (let i = 0; i < 3; i++) {
      const s = zone.step();
      const snap = s.snapshots.get('watcher')!;
      assert.equal(snap.type === 'snapshot' && snap.players.length, 0);
      for (const ev of s.events) {
        if (ev.message.type === 'bushRustle') {
          rustleSeen = true;
          assert.equal(ev.message.bushId, 'bush-test');
          assert.equal(JSON.stringify(ev.message).includes('sneak'), false);
        }
      }
    }
    assert.equal(rustleSeen, true);

    // Stop moving inside bush, then attack -> briefly revealed.
    zone.handleIntent('sneak', { type: 'move', dirX: 0, dirZ: 0 });
    zone.handleIntent('sneak', { type: 'attack', dirX: 1, dirZ: 0 });
    const revealedStep = zone.step();
    const watcherRevealed = revealedStep.snapshots.get('watcher')!;
    assert.ok(watcherRevealed.type === 'snapshot');
    assert.equal(watcherRevealed.players.some((p) => p.id === 'sneak'), true);

    // After bushRevealSec elapses (1.5s = 30 ticks), player is hidden again.
    let lastSnap = watcherRevealed;
    for (let i = 0; i < 40; i++) {
      const s = zone.step();
      const snap = s.snapshots.get('watcher');
      if (snap && snap.type === 'snapshot') lastSnap = snap;
    }
    assert.equal(lastSnap.players.some((p) => p.id === 'sneak'), false);
  });
});

describe('Extraction and idempotency', () => {
  it('credits extracted loot strictly once, cancels if leaving exit, and ignores duplicate confirm requests', () => {
    const inv = new InventoryStore();
    const zone = new Zone(
      {
        tickRate: 20,
        extractionDurationSec: 2,
        exits: [{ id: 'exit-1', x: 0, z: 0, radius: 5 }],
        soloSpawns: [{ x: 0, z: 0 }],
      },
      inv,
    );

    const joined = zone.joinPlayer({ playerId: 'runner' });
    assert.equal(joined.ok, true);
    if (!joined.ok) return;

    const loot = zone.spawnWorldLoot({ itemType: 'ore', quantity: 3, x: 1, z: 0 });
    assert.equal(zone.handleIntent('runner', { type: 'pickup', lootId: loot.id })?.type, 'pickupOk');

    // Start extraction, then walk out -> cancelled.
    zone.handleIntent('runner', { type: 'extract', action: 'start' });
    zone.handleIntent('runner', { type: 'move', dirX: 1, dirZ: 0, sprint: true });
    let cancelled = false;
    for (let i = 0; i < 30; i++) {
      const res = zone.step();
      if (res.events.some((e) => e.message.type === 'extractionCancelled')) {
        cancelled = true;
        break;
      }
    }
    assert.equal(cancelled, true);
    assert.equal(inv.getTotalQuantity('runner', 'ore'), 0);

    // Move back into exit and finish extraction.
    const p = zone.getPlayer('runner')!;
    p.x = 0;
    p.z = 0;
    zone.handleIntent('runner', { type: 'move', dirX: 0, dirZ: 0 });
    zone.handleIntent('runner', { type: 'extract', action: 'start' });
    // Duplicate start while channeling does not crash or double-credit.
    zone.handleIntent('runner', { type: 'extract', action: 'start' });

    let extractedMsgCount = 0;
    for (let i = 0; i < 50; i++) {
      const res = zone.step();
      for (const ev of res.events) {
        if (ev.message.type === 'extracted') {
          extractedMsgCount++;
          assert.equal(ev.message.alreadyResolved, false);
        }
      }
    }
    assert.equal(extractedMsgCount, 1);
    assert.equal(inv.getTotalQuantity('runner', 'ore'), 3);

    // Repeated extraction confirm or reconnect with old token never credits a second time.
    const dupConfirm = zone.handleIntent('runner', {
      type: 'extract',
      action: 'confirm',
      requestId: 'retry-1',
    });
    assert.ok(dupConfirm && dupConfirm.type === 'extracted' && dupConfirm.alreadyResolved === true);
    assert.equal(inv.getTotalQuantity('runner', 'ore'), 3);

    const reconnectAfter = zone.joinPlayer({
      playerId: 'runner',
      reconnectToken: joined.player.reconnectToken,
    });
    assert.equal(reconnectAfter.ok, true);
    if (reconnectAfter.ok) {
      assert.equal(reconnectAfter.resolvedMessage?.alreadyResolved, true);
    }
    assert.equal(inv.getTotalQuantity('runner', 'ore'), 3);
  });
});
