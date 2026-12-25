import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { InventoryStore } from '../src/inventory.js';
import { Zone } from '../src/zone.js';

/**
 * Automated verification of the Shared Example in plan/roster.md:
 *
 * Player P enters run R with sword S equipped, zero Gold and an empty haul.
 * P finds three ore and one blueprint with two uses. No currency drops.
 *
 * 1. Equip a pickup mid-run             -> Refused, original loadout retained
 * 2. Die before extraction              -> Keep S, no new ore or blueprint, zero Gold
 * 3. Extract successfully instead       -> Keep S, credit three ore and one blueprint once
 * 4. Repeat extraction confirmation     -> Inventory unchanged
 * 5. List ore without a buyer           -> No Gold earned
 * 6. Another player buys ore (test Gold)-> Buyer debit equals seller credit plus modeled fee
 * 7. Attempt to sell the same ore again -> Only the remaining quantity is available
 */
describe('Shared example from plan/roster.md', () => {
  it('row 1 & 2: refuses mid-run equip and loses only haul on death while keeping sword S and 0 Gold', () => {
    const inv = new InventoryStore();
    inv.ensureAccount('P', 0);
    inv.grantItem('P', { id: 'S', type: 'sword', durability: 100 });

    const zone = new Zone(
      {
        tickRate: 20,
        soloSpawns: [{ x: 0, z: 0 }],
      },
      inv,
    );

    const joined = zone.joinPlayer({ playerId: 'P', loadoutIds: ['S'] });
    assert.equal(joined.ok, true);
    if (!joined.ok) return;

    assert.equal(inv.getTestGold('P'), 0);
    assert.equal(inv.getItem('S')!.reservedBy, joined.player.runId);

    // P finds three ore and one blueprint with two uses. No currency drops.
    const oreLoot = zone.spawnWorldLoot({ itemType: 'ore', quantity: 3, x: 0.5, z: 0 });
    const bpLoot = zone.spawnWorldLoot({
      itemType: 'blueprint',
      quantity: 1,
      usesLeft: 2,
      x: 0.5,
      z: 0.2,
    });
    assert.equal(zone.handleIntent('P', { type: 'pickup', lootId: oreLoot.id })?.type, 'pickupOk');
    assert.equal(zone.handleIntent('P', { type: 'pickup', lootId: bpLoot.id })?.type, 'pickupOk');

    // Row 1: Equip a pickup mid-run -> refused, original loadout retained.
    const equipRes = zone.handleIntent('P', { type: 'equip', itemId: bpLoot.id });
    assert.ok(equipRes && equipRes.type === 'error' && equipRes.code === 'LOADOUT_LOCKED');
    assert.deepEqual(zone.getPlayer('P')!.entryEquipmentIds, ['S']);

    // Row 2: Die before extraction -> keep S, no new ore or blueprint, zero Gold.
    const death = inv.resolveRunDeath(joined.player.runId, zone.getTick(), 'killed');
    assert.equal(death.ok, true);
    assert.equal(inv.getItem('S')!.ownerId, 'P');
    assert.equal(inv.getItem('S')!.reservedBy, null);
    assert.equal(inv.getTotalQuantity('P', 'ore'), 0);
    assert.equal(inv.getTotalQuantity('P', 'blueprint'), 0);
    assert.equal(inv.getTestGold('P'), 0);
  });

  it('rows 3-7: extracts once, ignores duplicate confirmation, and settles mock test-Gold trade with exact conservation', () => {
    const inv = new InventoryStore();
    inv.ensureAccount('P', 0);
    inv.grantItem('P', { id: 'S', type: 'sword', durability: 100 });
    inv.ensureAccount('Buyer', 500);

    const zone = new Zone(
      {
        tickRate: 20,
        extractionDurationSec: 1,
        exits: [{ id: 'exit-main', x: 0, z: 0, radius: 5 }],
        soloSpawns: [{ x: 0, z: 0 }],
      },
      inv,
    );

    const joined = zone.joinPlayer({ playerId: 'P', loadoutIds: ['S'] });
    assert.equal(joined.ok, true);
    if (!joined.ok) return;

    const oreLoot = zone.spawnWorldLoot({ itemType: 'ore', quantity: 3, x: 0.2, z: 0 });
    const bpLoot = zone.spawnWorldLoot({
      itemType: 'blueprint',
      quantity: 1,
      usesLeft: 2,
      x: 0.2,
      z: 0.2,
    });
    assert.equal(zone.handleIntent('P', { type: 'pickup', lootId: oreLoot.id })?.type, 'pickupOk');
    assert.equal(zone.handleIntent('P', { type: 'pickup', lootId: bpLoot.id })?.type, 'pickupOk');

    // Row 3: Extract successfully -> keep S, credit 3 ore and 1 blueprint (2 uses) once.
    zone.handleIntent('P', { type: 'extract', action: 'start' });
    for (let i = 0; i < 25; i++) zone.step();

    assert.equal(inv.getItem('S')!.ownerId, 'P');
    assert.equal(inv.getItem('S')!.reservedBy, null);
    assert.equal(inv.getTotalQuantity('P', 'ore'), 3);
    assert.equal(inv.getTotalQuantity('P', 'blueprint'), 1);
    const bp = inv.getPlayerItems('P').find((item) => item.type === 'blueprint')!;
    assert.equal(bp.usesLeft, 2);
    assert.equal(inv.getTestGold('P'), 0);

    // Row 4: Repeat extraction confirmation -> inventory unchanged.
    const dup1 = inv.resolveRunExtraction(joined.player.runId, zone.getTick(), 'confirm-1');
    const dup2 = zone.handleIntent('P', {
      type: 'extract',
      action: 'confirm',
      requestId: 'confirm-2',
    });
    assert.equal(dup1.ok && dup1.data.alreadyResolved, true);
    assert.ok(dup2 && dup2.type === 'extracted' && dup2.alreadyResolved === true);
    assert.equal(inv.getTotalQuantity('P', 'ore'), 3);
    assert.equal(inv.getTotalQuantity('P', 'blueprint'), 1);

    // Row 5: List 2 ore without a buyer -> no Gold earned.
    const oreStack = inv.getPlayerItems('P').find((item) => item.type === 'ore')!;
    const listing = inv.listItemForSale('P', oreStack.id, 2, 100);
    assert.equal(listing.ok, true);
    if (!listing.ok) return;
    assert.equal(inv.getTestGold('P'), 0);
    assert.equal(inv.getAvailableQuantity('P', 'ore'), 1);

    // Attempting to list 2 more ore while 2 of 3 are reserved fails (only 1 remains).
    const doubleList = inv.listItemForSale('P', oreStack.id, 2, 100);
    assert.equal(doubleList.ok, false);
    if (!doubleList.ok) assert.equal(doubleList.code, 'INSUFFICIENT_QUANTITY');

    // Row 6: Another player buys the 2 ore in a mock trade with test Gold + modeled fee.
    const buyerGoldBefore = inv.getTestGold('Buyer');
    const sellerGoldBefore = inv.getTestGold('P');
    const modeledFee = 5;
    const settled = inv.buyListing(listing.data.tradeId, 'Buyer', modeledFee);
    assert.equal(settled.ok, true);
    if (!settled.ok) return;

    const buyerDebit = buyerGoldBefore - inv.getTestGold('Buyer');
    const sellerCredit = inv.getTestGold('P') - sellerGoldBefore;
    assert.equal(buyerDebit, 100);
    assert.equal(sellerCredit, 95);
    assert.equal(buyerDebit, sellerCredit + modeledFee);
    assert.equal(inv.getTotalQuantity('Buyer', 'ore'), 2);
    assert.equal(inv.getTotalQuantity('P', 'ore'), 1);

    // Repeated buy on the already-settled trade fails.
    const replayBuy = inv.buyListing(listing.data.tradeId, 'Buyer', modeledFee);
    assert.equal(replayBuy.ok, false);

    // Row 7: Attempt to sell the same ore again -> only the remaining quantity (1) is available.
    const remainingOre = inv.getPlayerItems('P').find((item) => item.type === 'ore')!;
    const sellTooMuch = inv.listItemForSale('P', remainingOre.id, 2, 100);
    assert.equal(sellTooMuch.ok, false);
    if (!sellTooMuch.ok) assert.equal(sellTooMuch.code, 'INSUFFICIENT_QUANTITY');

    const sellRemaining = inv.listItemForSale('P', remainingOre.id, 1, 50);
    assert.equal(sellRemaining.ok, true);
    assert.equal(inv.getAvailableQuantity('P', 'ore'), 0);

    // Verify full traceable ledger exists.
    assert.ok(inv.getLedger().some((e) => e.kind === 'RUN_EXTRACTED'));
    assert.ok(inv.getLedger().some((e) => e.kind === 'TRADE_SETTLED'));
  });
});
