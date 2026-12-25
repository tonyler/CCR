import {
  ItemRecord,
  LedgerEntry,
  PendingLootItem,
  RunRecord,
  TradeRecord,
} from './types.js';

export type StoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

export interface ExtractionResolution {
  alreadyResolved: boolean;
  run: RunRecord;
  keptEquipmentIds: string[];
  creditedItems: { id: string; type: string; quantity: number; usesLeft: number | null }[];
}

export interface DeathResolution {
  alreadyResolved: boolean;
  run: RunRecord;
  keptEquipmentIds: string[];
  droppedHaul: PendingLootItem[];
}

export interface AccountRecord {
  playerId: string;
  /** Plain test Gold only (integer units, zero real value). */
  testGold: number;
}

/**
 * In-memory authoritative inventory, run settlement, and mock trade ledger.
 * No database, no wallet, no real money, no keys.
 * Every state transition is atomic and recorded in an append-only ledger.
 */
export class InventoryStore {
  private readonly accounts = new Map<string, AccountRecord>();
  private readonly items = new Map<string, ItemRecord>();
  private readonly runs = new Map<string, RunRecord>();
  private readonly trades = new Map<string, TradeRecord>();
  private readonly extractionResults = new Map<
    string,
    { id: string; type: string; quantity: number; usesLeft: number | null }[]
  >();
  private readonly processedExtractionKeys = new Set<string>();
  private readonly ledger: LedgerEntry[] = [];
  private seq = 0;
  private itemSeq = 0;
  private runSeq = 0;
  private tradeSeq = 0;

  ensureAccount(playerId: string, initialTestGold = 0): AccountRecord {
    const existing = this.accounts.get(playerId);
    if (existing) {
      return existing;
    }
    if (!Number.isInteger(initialTestGold) || initialTestGold < 0) {
      throw new Error('initialTestGold must be a non-negative integer');
    }
    const account: AccountRecord = { playerId, testGold: initialTestGold };
    this.accounts.set(playerId, account);
    this.appendLedger('ACCOUNT_CREATED', playerId, playerId, { testGold: initialTestGold });
    return account;
  }

  getTestGold(playerId: string): number {
    return this.accounts.get(playerId)?.testGold ?? 0;
  }

  /**
   * Grants a test item directly to a player's secured inventory (used in tests and local setup).
   */
  grantItem(
    playerId: string,
    spec: {
      id?: string;
      type: string;
      quantity?: number;
      durability?: number | null;
      usesLeft?: number | null;
    },
  ): ItemRecord {
    this.ensureAccount(playerId);
    const quantity = spec.quantity ?? 1;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error('Item quantity must be a positive integer');
    }
    const id = spec.id ?? `item-${++this.itemSeq}`;
    if (this.items.has(id)) {
      throw new Error(`Item ID '${id}' already exists`);
    }
    const record: ItemRecord = {
      id,
      ownerId: playerId,
      type: spec.type,
      durability: spec.durability ?? null,
      usesLeft: spec.usesLeft ?? null,
      quantity,
      reservedBy: null,
    };
    this.items.set(id, record);
    this.appendLedger('ITEM_GRANTED', playerId, id, {
      type: record.type,
      quantity: record.quantity,
      usesLeft: record.usesLeft,
    });
    return { ...record };
  }

  getItem(itemId: string): ItemRecord | undefined {
    const item = this.items.get(itemId);
    return item ? { ...item } : undefined;
  }

  getPlayerItems(playerId: string): ItemRecord[] {
    const result: ItemRecord[] = [];
    for (const item of this.items.values()) {
      if (item.ownerId === playerId && item.quantity > 0) {
        result.push({ ...item });
      }
    }
    return result;
  }

  getAvailableQuantity(playerId: string, itemType: string): number {
    let total = 0;
    for (const item of this.items.values()) {
      if (item.ownerId === playerId && item.type === itemType && item.reservedBy === null) {
        total += item.quantity;
      }
    }
    return total;
  }

  getTotalQuantity(playerId: string, itemType: string): number {
    let total = 0;
    for (const item of this.items.values()) {
      if (item.ownerId === playerId && item.type === itemType) {
        total += item.quantity;
      }
    }
    return total;
  }

  getRun(runId: string): RunRecord | undefined {
    const run = this.runs.get(runId);
    if (!run) return undefined;
    return {
      ...run,
      entryEquipmentIds: [...run.entryEquipmentIds],
      pendingHaul: run.pendingHaul.map((item) => ({ ...item })),
    };
  }

  getPendingHaulCount(runId: string): number {
    return this.runs.get(runId)?.pendingHaul.length ?? 0;
  }

  getTrade(tradeId: string): TradeRecord | undefined {
    const trade = this.trades.get(tradeId);
    return trade ? { ...trade } : undefined;
  }

  getLedger(): LedgerEntry[] {
    return this.ledger.map((e) => ({ ...e, detail: { ...e.detail } }));
  }

  /**
   * Starts a Dark Zone run: verifies ownership of entry equipment and reserves
   * every equipped item ID against simultaneous sale, trade, or another run.
   */
  startRun(
    playerId: string,
    entryEquipmentIds: string[],
    tick: number,
    explicitRunId?: string,
  ): StoreResult<RunRecord> {
    this.ensureAccount(playerId);

    const uniqueIds = new Set(entryEquipmentIds);
    if (uniqueIds.size !== entryEquipmentIds.length) {
      return {
        ok: false,
        code: 'DUPLICATE_EQUIPMENT',
        message: 'Entry equipment list contains duplicate item IDs.',
      };
    }

    // Validate all items before reserving any (all-or-nothing).
    for (const itemId of entryEquipmentIds) {
      const item = this.items.get(itemId);
      if (!item || item.ownerId !== playerId || item.quantity <= 0) {
        return {
          ok: false,
          code: 'EQUIPMENT_NOT_OWNED',
          message: `Player does not own equipped item '${itemId}'.`,
        };
      }
      if (item.reservedBy !== null) {
        return {
          ok: false,
          code: 'EQUIPMENT_RESERVED',
          message: `Equipped item '${itemId}' is already reserved by '${item.reservedBy}'.`,
        };
      }
    }

    const runId = explicitRunId ?? `run-${++this.runSeq}`;
    if (this.runs.has(runId)) {
      return {
        ok: false,
        code: 'DUPLICATE_RUN_ID',
        message: `Run ID '${runId}' already exists.`,
      };
    }

    for (const itemId of entryEquipmentIds) {
      const item = this.items.get(itemId)!;
      item.reservedBy = runId;
    }

    const run: RunRecord = {
      runId,
      playerId,
      entryEquipmentIds: [...entryEquipmentIds],
      pendingHaul: [],
      outcome: 'active',
      startedAtTick: tick,
      resolvedAtTick: null,
      resolutionReason: null,
    };
    this.runs.set(runId, run);
    this.appendLedger('RUN_STARTED', playerId, runId, {
      entryEquipmentIds: [...entryEquipmentIds],
      tick,
    });

    return { ok: true, data: this.getRun(runId)! };
  }

  recordPickup(runId: string, loot: PendingLootItem): StoreResult<RunRecord> {
    const run = this.runs.get(runId);
    if (!run || run.outcome !== 'active') {
      return {
        ok: false,
        code: 'RUN_NOT_ACTIVE',
        message: 'Cannot pick up loot for a run that is not active.',
      };
    }
    if (run.pendingHaul.some((item) => item.lootId === loot.lootId)) {
      return {
        ok: false,
        code: 'DUPLICATE_LOOT_CLAIM',
        message: `Loot '${loot.lootId}' was already claimed in this run.`,
      };
    }
    run.pendingHaul.push({ ...loot });
    this.appendLedger('LOOT_PICKED_UP', run.playerId, runId, {
      lootId: loot.lootId,
      itemType: loot.itemType,
      quantity: loot.quantity,
      usesLeft: loot.usesLeft,
    });
    return { ok: true, data: this.getRun(runId)! };
  }

  /**
   * Resolves player death: keeps entry gear and releases its reservation,
   * clears pending haul (returned for corpse drop), never touches settled Gold.
   */
  resolveRunDeath(
    runId: string,
    tick: number,
    reason = 'killed',
  ): StoreResult<DeathResolution> {
    const run = this.runs.get(runId);
    if (!run) {
      return { ok: false, code: 'RUN_NOT_FOUND', message: `Run '${runId}' does not exist.` };
    }
    if (run.outcome !== 'active') {
      return {
        ok: true,
        data: {
          alreadyResolved: true,
          run: this.getRun(runId)!,
          keptEquipmentIds: [...run.entryEquipmentIds],
          droppedHaul: [],
        },
      };
    }

    const droppedHaul = run.pendingHaul.map((item) => ({ ...item }));
    run.pendingHaul = [];
    run.outcome = reason === 'disconnect_timeout' ? 'abandoned' : 'died';
    run.resolvedAtTick = tick;
    run.resolutionReason = reason;

    this.releaseRunEquipment(run);
    this.appendLedger(
      run.outcome === 'abandoned' ? 'RUN_ABANDONED' : 'RUN_DIED',
      run.playerId,
      runId,
      {
        keptEquipmentIds: [...run.entryEquipmentIds],
        lostLootCount: droppedHaul.length,
        reason,
        tick,
      },
    );

    return {
      ok: true,
      data: {
        alreadyResolved: false,
        run: this.getRun(runId)!,
        keptEquipmentIds: [...run.entryEquipmentIds],
        droppedHaul,
      },
    };
  }

  /**
   * Atomically resolves extraction and credits pending haul strictly once.
   * Repeated calls (same runId or idempotencyKey) never credit loot again.
   */
  resolveRunExtraction(
    runId: string,
    tick: number,
    idempotencyKey?: string,
  ): StoreResult<ExtractionResolution> {
    const run = this.runs.get(runId);
    if (!run) {
      return { ok: false, code: 'RUN_NOT_FOUND', message: `Run '${runId}' does not exist.` };
    }

    if (run.outcome === 'extracted') {
      return {
        ok: true,
        data: {
          alreadyResolved: true,
          run: this.getRun(runId)!,
          keptEquipmentIds: [...run.entryEquipmentIds],
          creditedItems: (this.extractionResults.get(runId) ?? []).map((x) => ({ ...x })),
        },
      };
    }

    if (run.outcome !== 'active') {
      return {
        ok: false,
        code: 'RUN_ALREADY_CLOSED',
        message: `Run '${runId}' already ended with outcome '${run.outcome}'.`,
      };
    }

    if (idempotencyKey && this.processedExtractionKeys.has(`${runId}:${idempotencyKey}`)) {
      return {
        ok: true,
        data: {
          alreadyResolved: true,
          run: this.getRun(runId)!,
          keptEquipmentIds: [...run.entryEquipmentIds],
          creditedItems: (this.extractionResults.get(runId) ?? []).map((x) => ({ ...x })),
        },
      };
    }

    const haulToCredit = run.pendingHaul.map((item) => ({ ...item }));
    run.pendingHaul = [];
    run.outcome = 'extracted';
    run.resolvedAtTick = tick;
    run.resolutionReason = 'extracted';
    if (idempotencyKey) {
      this.processedExtractionKeys.add(`${runId}:${idempotencyKey}`);
    }

    this.releaseRunEquipment(run);

    const creditedItems: { id: string; type: string; quantity: number; usesLeft: number | null }[] =
      [];

    for (const loot of haulToCredit) {
      const isStackable = loot.usesLeft === null && loot.durability === null;
      if (isStackable) {
        const existingStack = this.findUnreservedStack(run.playerId, loot.itemType);
        if (existingStack) {
          existingStack.quantity += loot.quantity;
          creditedItems.push({
            id: existingStack.id,
            type: existingStack.type,
            quantity: loot.quantity,
            usesLeft: null,
          });
          continue;
        }
      }
      const newId = `item-${++this.itemSeq}`;
      const created: ItemRecord = {
        id: newId,
        ownerId: run.playerId,
        type: loot.itemType,
        durability: loot.durability,
        usesLeft: loot.usesLeft,
        quantity: loot.quantity,
        reservedBy: null,
      };
      this.items.set(newId, created);
      creditedItems.push({
        id: created.id,
        type: created.type,
        quantity: created.quantity,
        usesLeft: created.usesLeft,
      });
    }

    this.extractionResults.set(
      runId,
      creditedItems.map((x) => ({ ...x })),
    );
    this.appendLedger('RUN_EXTRACTED', run.playerId, runId, {
      keptEquipmentIds: [...run.entryEquipmentIds],
      creditedItems,
      tick,
    });

    return {
      ok: true,
      data: {
        alreadyResolved: false,
        run: this.getRun(runId)!,
        keptEquipmentIds: [...run.entryEquipmentIds],
        creditedItems,
      },
    };
  }

  /**
   * Lists an owned item (or partial quantity of a stack) for test Gold.
   * Reserves the listed quantity immediately so it cannot be double-listed or sold twice.
   * Listing without a buyer earns zero Gold.
   */
  listItemForSale(
    sellerId: string,
    itemId: string,
    quantity: number,
    amountGold: number,
  ): StoreResult<TradeRecord> {
    this.ensureAccount(sellerId);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, code: 'INVALID_QUANTITY', message: 'Quantity must be a positive integer.' };
    }
    if (!Number.isInteger(amountGold) || amountGold <= 0) {
      return { ok: false, code: 'INVALID_PRICE', message: 'Price must be a positive integer.' };
    }

    const item = this.items.get(itemId);
    if (!item || item.ownerId !== sellerId) {
      return { ok: false, code: 'ITEM_NOT_OWNED', message: 'Seller does not own this item.' };
    }
    if (item.reservedBy !== null) {
      return {
        ok: false,
        code: 'ITEM_RESERVED',
        message: `Item '${itemId}' is already reserved by '${item.reservedBy}'.`,
      };
    }
    if (item.quantity < quantity) {
      return {
        ok: false,
        code: 'INSUFFICIENT_QUANTITY',
        message: `Only ${item.quantity} available to sell, requested ${quantity}.`,
      };
    }

    const tradeId = `trade-${++this.tradeSeq}`;
    let reservedItemId = item.id;

    if (quantity < item.quantity) {
      // Split listed quantity into its own reserved record so remaining quantity stays free.
      item.quantity -= quantity;
      reservedItemId = `item-${++this.itemSeq}`;
      this.items.set(reservedItemId, {
        id: reservedItemId,
        ownerId: sellerId,
        type: item.type,
        durability: item.durability,
        usesLeft: item.usesLeft,
        quantity,
        reservedBy: tradeId,
      });
    } else {
      item.reservedBy = tradeId;
    }

    const trade: TradeRecord = {
      tradeId,
      assetType: item.type,
      sourceItemId: reservedItemId,
      quantity,
      buyerId: null,
      sellerId,
      amount: amountGold,
      fee: 0,
      status: 'open',
    };
    this.trades.set(tradeId, trade);
    this.appendLedger('TRADE_LISTED', sellerId, tradeId, {
      sourceItemId: reservedItemId,
      assetType: item.type,
      quantity,
      amount: amountGold,
    });

    return { ok: true, data: { ...trade } };
  }

  /**
   * Atomically settles an open listing using plain test Gold.
   * Enforces exact conservation: buyer debit === seller credit + fee.
   */
  buyListing(
    tradeId: string,
    buyerId: string,
    feeGold = 0,
  ): StoreResult<TradeRecord> {
    const trade = this.trades.get(tradeId);
    if (!trade) {
      return { ok: false, code: 'TRADE_NOT_FOUND', message: `Trade '${tradeId}' does not exist.` };
    }
    if (trade.status !== 'open') {
      return {
        ok: false,
        code: 'TRADE_NOT_OPEN',
        message: `Trade '${tradeId}' is already '${trade.status}'.`,
      };
    }
    if (trade.sellerId === buyerId) {
      return {
        ok: false,
        code: 'SELF_TRADE_FORBIDDEN',
        message: 'A player cannot buy their own listing.',
      };
    }
    if (!Number.isInteger(feeGold) || feeGold < 0 || feeGold > trade.amount) {
      return {
        ok: false,
        code: 'INVALID_FEE',
        message: 'Fee must be an integer between 0 and the trade amount.',
      };
    }

    const buyer = this.ensureAccount(buyerId);
    const seller = this.ensureAccount(trade.sellerId);
    if (buyer.testGold < trade.amount) {
      return {
        ok: false,
        code: 'INSUFFICIENT_GOLD',
        message: 'Buyer does not have enough test Gold.',
      };
    }

    const reservedItem = this.items.get(trade.sourceItemId);
    if (!reservedItem || reservedItem.reservedBy !== tradeId) {
      return {
        ok: false,
        code: 'RESERVATION_MISSING',
        message: 'Listed item reservation is missing.',
      };
    }

    // Atomic settlement
    const sellerCredit = trade.amount - feeGold;
    buyer.testGold -= trade.amount;
    seller.testGold += sellerCredit;

    const isStackable = reservedItem.usesLeft === null && reservedItem.durability === null;
    if (isStackable) {
      const buyerStack = this.findUnreservedStack(buyerId, reservedItem.type);
      if (buyerStack) {
        buyerStack.quantity += reservedItem.quantity;
        this.items.delete(reservedItem.id);
      } else {
        reservedItem.ownerId = buyerId;
        reservedItem.reservedBy = null;
      }
    } else {
      reservedItem.ownerId = buyerId;
      reservedItem.reservedBy = null;
    }

    trade.buyerId = buyerId;
    trade.fee = feeGold;
    trade.status = 'settled';

    this.appendLedger('TRADE_SETTLED', buyerId, tradeId, {
      sellerId: trade.sellerId,
      assetType: trade.assetType,
      quantity: trade.quantity,
      buyerDebit: trade.amount,
      sellerCredit,
      fee: feeGold,
    });

    return { ok: true, data: { ...trade } };
  }

  private releaseRunEquipment(run: RunRecord): void {
    for (const itemId of run.entryEquipmentIds) {
      const item = this.items.get(itemId);
      if (item && item.reservedBy === run.runId) {
        item.reservedBy = null;
      }
    }
  }

  private findUnreservedStack(playerId: string, itemType: string): ItemRecord | undefined {
    for (const item of this.items.values()) {
      if (
        item.ownerId === playerId &&
        item.type === itemType &&
        item.reservedBy === null &&
        item.usesLeft === null &&
        item.durability === null
      ) {
        return item;
      }
    }
    return undefined;
  }

  private appendLedger(
    kind: LedgerEntry['kind'],
    playerId: string,
    refId: string,
    detail: Record<string, unknown>,
  ): void {
    this.ledger.push({
      seq: ++this.seq,
      kind,
      timestampMs: Date.now(),
      playerId,
      refId,
      detail,
    });
  }
}
