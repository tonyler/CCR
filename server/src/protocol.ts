import {
  Bush,
  ExtractionZone,
  PendingLootItem,
  RunOutcome,
  SelfPlayerView,
  VisiblePlayerView,
  WorldLootView,
} from './types.js';

/**
 * Client-to-server messages carry ONLY player intent.
 * Authoritative state (position, speed, hits, stamina, loot) is never accepted
 * from clients.
 */
export type ClientMessage =
  | {
      type: 'join';
      playerId: string;
      groupCode?: string;
      loadoutIds?: string[];
      reconnectToken?: string;
    }
  | {
      type: 'move';
      dirX: number;
      dirZ: number;
      sprint?: boolean;
    }
  | {
      type: 'attack';
      dirX?: number;
      dirZ?: number;
    }
  | {
      type: 'roll';
      dirX?: number;
      dirZ?: number;
    }
  | {
      type: 'pickup';
      lootId: string;
    }
  | {
      type: 'equip';
      itemId: string;
    }
  | {
      type: 'extract';
      action: 'start' | 'cancel' | 'confirm';
      requestId?: string;
    }
  | {
      type: 'ping';
      clientTime: number;
    };

export type ServerMessage =
  | {
      type: 'joined';
      playerId: string;
      runId: string;
      reconnectToken: string;
      reconnected: boolean;
      spawn: { x: number; z: number };
      tickRate: number;
      maxPlayers: number;
      worldHalfExtent: number;
      extractionDurationSec: number;
      bushes: Bush[];
      exits: ExtractionZone[];
      entryEquipmentIds: string[];
    }
  | {
      type: 'snapshot';
      tick: number;
      self: SelfPlayerView;
      players: VisiblePlayerView[];
      /** Sent on first snapshot after join/reconnect and whenever ground loot changes. */
      loot?: WorldLootView[];
    }
  | {
      type: 'hit';
      tick: number;
      attackerId: string;
      targetId: string;
      damage: number;
      targetHp: number;
    }
  | {
      type: 'death';
      tick: number;
      playerId: string;
      killerId: string | null;
      runId: string;
      keptEquipmentIds: string[];
      droppedLootCount: number;
    }
  | {
      type: 'pickupOk';
      tick: number;
      lootId: string;
      item: PendingLootItem;
    }
  | {
      type: 'bushRustle';
      tick: number;
      /** Only the static bush ID is shared — never the hidden player's ID or exact position. */
      bushId: string;
    }
  | {
      type: 'extractionStarted';
      tick: number;
      exitId: string;
      durationSec: number;
    }
  | {
      type: 'extractionCancelled';
      tick: number;
      reason: string;
    }
  | {
      type: 'extracted';
      tick: number;
      runId: string;
      outcome: RunOutcome;
      alreadyResolved: boolean;
      keptEquipmentIds: string[];
      creditedItems: { id: string; type: string; quantity: number; usesLeft: number | null }[];
    }
  | {
      type: 'error';
      code: string;
      message: string;
    }
  | {
      type: 'pong';
      clientTime: number;
      serverTick: number;
    };

export type ParseResult =
  | { ok: true; message: ClientMessage }
  | { ok: false; code: string; message: string };

const SAFE_ID_RE = /^[a-zA-Z0-9._:-]{1,64}$/;

/**
 * Strictly validates an untrusted JSON payload from a player's device.
 * Any unrecognized state-spoofing fields (x, z, hp, damage, gold, etc.) are rejected.
 */
export function parseClientMessage(raw: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, code: 'INVALID_JSON', message: 'Message must be valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, code: 'INVALID_MESSAGE', message: 'Message must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  const type = obj.type;
  if (typeof type !== 'string') {
    return { ok: false, code: 'MISSING_TYPE', message: 'Message type must be a string.' };
  }

  // Reject attempts to smuggle authoritative state fields.
  for (const forbidden of ['x', 'z', 'hp', 'stamina', 'damage', 'gold', 'speed', 'position']) {
    if (forbidden in obj) {
      return {
        ok: false,
        code: 'AUTHORITATIVE_FIELD_FORBIDDEN',
        message: `Clients send only intent; field '${forbidden}' is not accepted.`,
      };
    }
  }

  switch (type) {
    case 'join': {
      if (typeof obj.playerId !== 'string' || !SAFE_ID_RE.test(obj.playerId)) {
        return { ok: false, code: 'INVALID_PLAYER_ID', message: 'Invalid playerId.' };
      }
      let groupCode: string | undefined;
      if (obj.groupCode !== undefined) {
        if (typeof obj.groupCode !== 'string' || !SAFE_ID_RE.test(obj.groupCode)) {
          return { ok: false, code: 'INVALID_GROUP_CODE', message: 'Invalid groupCode.' };
        }
        groupCode = obj.groupCode;
      }
      let loadoutIds: string[] | undefined;
      if (obj.loadoutIds !== undefined) {
        if (
          !Array.isArray(obj.loadoutIds) ||
          obj.loadoutIds.length > 16 ||
          !obj.loadoutIds.every((id) => typeof id === 'string' && SAFE_ID_RE.test(id))
        ) {
          return { ok: false, code: 'INVALID_LOADOUT', message: 'Invalid loadoutIds.' };
        }
        loadoutIds = obj.loadoutIds;
      }
      let reconnectToken: string | undefined;
      if (obj.reconnectToken !== undefined) {
        if (typeof obj.reconnectToken !== 'string' || !SAFE_ID_RE.test(obj.reconnectToken)) {
          return { ok: false, code: 'INVALID_TOKEN', message: 'Invalid reconnectToken.' };
        }
        reconnectToken = obj.reconnectToken;
      }
      return {
        ok: true,
        message: { type: 'join', playerId: obj.playerId, groupCode, loadoutIds, reconnectToken },
      };
    }

    case 'move': {
      if (typeof obj.dirX !== 'number' || !Number.isFinite(obj.dirX)) {
        return { ok: false, code: 'INVALID_MOVE', message: 'dirX must be a finite number.' };
      }
      if (typeof obj.dirZ !== 'number' || !Number.isFinite(obj.dirZ)) {
        return { ok: false, code: 'INVALID_MOVE', message: 'dirZ must be a finite number.' };
      }
      if (obj.sprint !== undefined && typeof obj.sprint !== 'boolean') {
        return { ok: false, code: 'INVALID_MOVE', message: 'sprint must be boolean.' };
      }
      return {
        ok: true,
        message: { type: 'move', dirX: obj.dirX, dirZ: obj.dirZ, sprint: obj.sprint },
      };
    }

    case 'attack': {
      const dirX = obj.dirX;
      const dirZ = obj.dirZ;
      if (dirX !== undefined && (typeof dirX !== 'number' || !Number.isFinite(dirX))) {
        return { ok: false, code: 'INVALID_ATTACK', message: 'dirX must be a finite number.' };
      }
      if (dirZ !== undefined && (typeof dirZ !== 'number' || !Number.isFinite(dirZ))) {
        return { ok: false, code: 'INVALID_ATTACK', message: 'dirZ must be a finite number.' };
      }
      return { ok: true, message: { type: 'attack', dirX, dirZ } };
    }

    case 'roll': {
      const dirX = obj.dirX;
      const dirZ = obj.dirZ;
      if (dirX !== undefined && (typeof dirX !== 'number' || !Number.isFinite(dirX))) {
        return { ok: false, code: 'INVALID_ROLL', message: 'dirX must be a finite number.' };
      }
      if (dirZ !== undefined && (typeof dirZ !== 'number' || !Number.isFinite(dirZ))) {
        return { ok: false, code: 'INVALID_ROLL', message: 'dirZ must be a finite number.' };
      }
      return { ok: true, message: { type: 'roll', dirX, dirZ } };
    }

    case 'pickup': {
      if (typeof obj.lootId !== 'string' || !SAFE_ID_RE.test(obj.lootId)) {
        return { ok: false, code: 'INVALID_PICKUP', message: 'Invalid lootId.' };
      }
      return { ok: true, message: { type: 'pickup', lootId: obj.lootId } };
    }

    case 'equip': {
      if (typeof obj.itemId !== 'string' || !SAFE_ID_RE.test(obj.itemId)) {
        return { ok: false, code: 'INVALID_EQUIP', message: 'Invalid itemId.' };
      }
      return { ok: true, message: { type: 'equip', itemId: obj.itemId } };
    }

    case 'extract': {
      if (obj.action !== 'start' && obj.action !== 'cancel' && obj.action !== 'confirm') {
        return {
          ok: false,
          code: 'INVALID_EXTRACT',
          message: "extract action must be 'start', 'cancel', or 'confirm'.",
        };
      }
      let requestId: string | undefined;
      if (obj.requestId !== undefined) {
        if (typeof obj.requestId !== 'string' || !SAFE_ID_RE.test(obj.requestId)) {
          return { ok: false, code: 'INVALID_REQUEST_ID', message: 'Invalid requestId.' };
        }
        requestId = obj.requestId;
      }
      return { ok: true, message: { type: 'extract', action: obj.action, requestId } };
    }

    case 'ping': {
      if (typeof obj.clientTime !== 'number' || !Number.isFinite(obj.clientTime)) {
        return { ok: false, code: 'INVALID_PING', message: 'clientTime must be a finite number.' };
      }
      return { ok: true, message: { type: 'ping', clientTime: obj.clientTime } };
    }

    default:
      return { ok: false, code: 'UNKNOWN_TYPE', message: `Unsupported message type '${type}'.` };
  }
}
