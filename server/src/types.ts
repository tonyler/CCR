export interface Vec2 {
  x: number;
  z: number;
}

/**
 * Proposed common item record aligned with plan/roster.md.
 */
export interface ItemRecord {
  id: string;
  ownerId: string;
  type: string;
  durability: number | null;
  usesLeft: number | null;
  quantity: number;
  /** Run ID or Trade ID reserving this item, or null when free. */
  reservedBy: string | null;
}

export interface PendingLootItem {
  lootId: string;
  itemType: string;
  quantity: number;
  usesLeft: number | null;
  durability: number | null;
}

export type RunOutcome = 'active' | 'extracted' | 'died' | 'abandoned';

/**
 * Proposed common run record aligned with plan/roster.md.
 */
export interface RunRecord {
  runId: string;
  playerId: string;
  entryEquipmentIds: string[];
  pendingHaul: PendingLootItem[];
  outcome: RunOutcome;
  startedAtTick: number;
  resolvedAtTick: number | null;
  resolutionReason: string | null;
}

export type TradeStatus = 'open' | 'settled' | 'cancelled';

/**
 * Proposed common trade record aligned with plan/roster.md.
 * Uses plain test Gold only (integer units, zero real value).
 */
export interface TradeRecord {
  tradeId: string;
  assetType: string;
  sourceItemId: string;
  quantity: number;
  buyerId: string | null;
  sellerId: string;
  amount: number;
  fee: number;
  status: TradeStatus;
}

export interface LedgerEntry {
  seq: number;
  kind:
    | 'ACCOUNT_CREATED'
    | 'ITEM_GRANTED'
    | 'RUN_STARTED'
    | 'LOOT_PICKED_UP'
    | 'RUN_DIED'
    | 'RUN_EXTRACTED'
    | 'RUN_ABANDONED'
    | 'TRADE_LISTED'
    | 'TRADE_SETTLED'
    | 'TRADE_CANCELLED';
  timestampMs: number;
  playerId: string;
  refId: string;
  detail: Record<string, unknown>;
}

export interface Bush {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface ExtractionZone {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface WorldLoot {
  id: string;
  itemType: string;
  quantity: number;
  usesLeft: number | null;
  durability: number | null;
  x: number;
  z: number;
  droppedByRunId?: string;
}

export interface PlayerState {
  id: string;
  runId: string;
  reconnectToken: string;
  /** Entry group code only: no official teams, friendly fire always on. */
  groupCode: string | null;
  entryEquipmentIds: string[];
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  alive: boolean;
  inBushId: string | null;
  revealedUntilTick: number;
  lastRustleTick: number;
  moveDirX: number;
  moveDirZ: number;
  sprinting: boolean;
  rollTicksLeft: number;
  rollDirX: number;
  rollDirZ: number;
  invulnerableTicksLeft: number;
  rollCooldownTicks: number;
  attackCooldownTicks: number;
  attackWindupTicks: number;
  attackDirX: number;
  attackDirZ: number;
  attackPending: boolean;
  staminaRegenDelayTicks: number;
  extractingExitId: string | null;
  extractionTicksLeft: number;
  connected: boolean;
  disconnectDeadlineTick: number | null;
  lastSentLootVersion: number;
}

export interface VisiblePlayerView {
  id: string;
  x: number;
  z: number;
  fx: number;
  fz: number;
  hp: number;
  mhp: number;
  act: 'idle' | 'move' | 'roll' | 'atk' | 'extract';
}

export interface SelfPlayerView extends VisiblePlayerView {
  runId: string;
  st: number;
  mst: number;
  alive: boolean;
  inBush: boolean;
  hidden: boolean;
  extractingExitId: string | null;
  extractionSecLeft: number;
  haulCount: number;
}

export interface WorldLootView {
  id: string;
  t: string;
  q: number;
  u: number | null;
  x: number;
  z: number;
}
