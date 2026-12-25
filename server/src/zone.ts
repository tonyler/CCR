import crypto from 'node:crypto';
import {
  CombatRules,
  PLACEHOLDER_COMBAT_RULES,
  evaluatePlaceholderHit,
  normalizeIntentDirection,
} from './combatPlaceholder.js';
import { ZoneConfig, createZoneConfig } from './config.js';
import { InventoryStore } from './inventory.js';
import { ClientMessage, ServerMessage } from './protocol.js';
import {
  Bush,
  ExtractionZone,
  PlayerState,
  SelfPlayerView,
  Vec2,
  VisiblePlayerView,
  WorldLoot,
  WorldLootView,
} from './types.js';

export interface OutgoingEvent {
  recipientIds: string[];
  message: ServerMessage;
}

export interface ZoneStepResult {
  tick: number;
  snapshots: Map<string, ServerMessage>;
  serializedSnapshots: Map<string, string>;
  events: OutgoingEvent[];
}

export interface JoinResult {
  ok: true;
  player: PlayerState;
  reconnected: boolean;
  joinedMessage: Extract<ServerMessage, { type: 'joined' }>;
  resolvedMessage?: Extract<ServerMessage, { type: 'extracted' }>;
}

export interface JoinFailure {
  ok: false;
  code: string;
  message: string;
}

interface EntryGroup {
  code: string;
  spawn: Vec2;
  members: Set<string>;
}

interface ResolvedSessionInfo {
  playerId: string;
  runId: string;
  reconnectToken: string;
  outcome: 'extracted' | 'died' | 'abandoned';
}

export interface ZoneStats {
  totalHits: number;
  totalDeaths: number;
  totalPickups: number;
  totalExtractions: number;
  totalRolls: number;
  totalBushRustles: number;
}

/**
 * Authoritative fixed-step Dark Zone simulation.
 * All movement, combat, stealth, loot ownership and extraction resolution
 * run exclusively on the server.
 */
export class Zone {
  readonly config: ZoneConfig;
  readonly rules: CombatRules;
  readonly inventory: InventoryStore;

  private tick = 0;
  private readonly dt: number;
  private readonly players = new Map<string, PlayerState>();
  private readonly groups = new Map<string, EntryGroup>();
  private readonly worldLoot = new Map<string, WorldLoot>();
  private readonly resolvedByToken = new Map<string, ResolvedSessionInfo>();
  private readonly pendingEvents: OutgoingEvent[] = [];
  private groupSpawnCursor = 0;
  private soloSpawnCursor = 0;
  private lootSeq = 0;
  private lootVersion = 1;

  readonly stats: ZoneStats = {
    totalHits: 0,
    totalDeaths: 0,
    totalPickups: 0,
    totalExtractions: 0,
    totalRolls: 0,
    totalBushRustles: 0,
  };

  constructor(
    configOverrides: Partial<ZoneConfig> = {},
    inventory = new InventoryStore(),
    rules: CombatRules = PLACEHOLDER_COMBAT_RULES,
  ) {
    this.config = createZoneConfig(configOverrides);
    this.rules = rules;
    this.inventory = inventory;
    this.dt = 1 / this.config.tickRate;
  }

  getTick(): number {
    return this.tick;
  }

  getPlayer(playerId: string): PlayerState | undefined {
    return this.players.get(playerId);
  }

  getActivePlayerCount(): number {
    let count = 0;
    for (const player of this.players.values()) {
      if (player.alive) {
        count++;
      }
    }
    return count;
  }

  getAllWorldLoot(): WorldLoot[] {
    return Array.from(this.worldLoot.values()).map((item) => ({ ...item }));
  }

  spawnWorldLoot(spec: {
    id?: string;
    itemType: string;
    quantity?: number;
    usesLeft?: number | null;
    durability?: number | null;
    x: number;
    z: number;
    droppedByRunId?: string;
  }): WorldLoot {
    const id = spec.id ?? `loot-${++this.lootSeq}`;
    const loot: WorldLoot = {
      id,
      itemType: spec.itemType,
      quantity: spec.quantity ?? 1,
      usesLeft: spec.usesLeft ?? null,
      durability: spec.durability ?? null,
      x: this.clampCoord(spec.x),
      z: this.clampCoord(spec.z),
      droppedByRunId: spec.droppedByRunId,
    };
    this.worldLoot.set(id, loot);
    this.lootVersion++;
    return { ...loot };
  }

  /**
   * Returns true when a player is hidden inside a bush and not currently revealed
   * by recent combat (attacking or taking damage).
   */
  isPlayerHidden(player: PlayerState): boolean {
    return player.alive && player.inBushId !== null && this.tick >= player.revealedUntilTick;
  }

  /**
   * Enters the zone (solo or in an entry group of up to maxGroupSize) or
   * reconnects an existing run with its reconnectToken.
   */
  joinPlayer(params: {
    playerId: string;
    groupCode?: string;
    loadoutIds?: string[];
    reconnectToken?: string;
  }): JoinResult | JoinFailure {
    const { playerId, groupCode, loadoutIds = [], reconnectToken } = params;

    // 1. Reconnect to an already-active run without duplicating anything.
    const existing = this.players.get(playerId);
    if (existing) {
      if (reconnectToken && existing.reconnectToken === reconnectToken) {
        existing.connected = true;
        existing.disconnectDeadlineTick = null;
        existing.lastSentLootVersion = 0;
        return {
          ok: true,
          player: existing,
          reconnected: true,
          joinedMessage: this.buildJoinedMessage(existing, true),
        };
      }
      return {
        ok: false,
        code: 'PLAYER_ALREADY_IN_ZONE',
        message: 'Player already has an active run in this zone. Provide reconnectToken to resume.',
      };
    }

    // 2. Reconnect after extraction/resolution: return idempotent outcome, never credit twice.
    if (reconnectToken) {
      const resolved = this.resolvedByToken.get(reconnectToken);
      if (resolved && resolved.playerId === playerId && resolved.outcome === 'extracted') {
        const res = this.inventory.resolveRunExtraction(resolved.runId, this.tick);
        if (res.ok) {
          const fakePlayer: PlayerState = this.createResolvedPlaceholderPlayer(
            playerId,
            resolved.runId,
            reconnectToken,
            res.data.keptEquipmentIds,
          );
          return {
            ok: true,
            player: fakePlayer,
            reconnected: true,
            joinedMessage: this.buildJoinedMessage(fakePlayer, true),
            resolvedMessage: {
              type: 'extracted',
              tick: this.tick,
              runId: resolved.runId,
              outcome: 'extracted',
              alreadyResolved: true,
              keptEquipmentIds: res.data.keptEquipmentIds,
              creditedItems: res.data.creditedItems,
            },
          };
        }
      }
    }

    // 3. Enforce configurable zone capacity.
    if (this.players.size >= this.config.maxPlayers) {
      return {
        ok: false,
        code: 'ZONE_FULL',
        message: `Zone is full (${this.config.maxPlayers} players max).`,
      };
    }

    // 4. Validate group capacity before touching inventory reservations.
    let spawn: Vec2;
    let group: EntryGroup | undefined;
    if (groupCode) {
      group = this.groups.get(groupCode);
      if (group && group.members.size >= this.config.maxGroupSize) {
        return {
          ok: false,
          code: 'GROUP_FULL',
          message: `Entry group '${groupCode}' already has ${this.config.maxGroupSize} players.`,
        };
      }
      if (!group) {
        spawn = this.pickGroupSpawn();
        group = { code: groupCode, spawn: { ...spawn }, members: new Set() };
        this.groups.set(groupCode, group);
      } else {
        spawn = { ...group.spawn };
      }
    } else {
      spawn = this.pickSoloSpawn();
    }

    // 5. Lock entry equipment and create authoritative RunRecord.
    const runStart = this.inventory.startRun(playerId, loadoutIds, this.tick);
    if (!runStart.ok) {
      // Clean up newly created empty group on failure.
      if (group && group.members.size === 0) {
        this.groups.delete(group.code);
      }
      return { ok: false, code: runStart.code, message: runStart.message };
    }

    if (group) {
      group.members.add(playerId);
    }

    const token = crypto.randomBytes(12).toString('hex');
    const inBush = this.findBushAt(spawn.x, spawn.z);

    const player: PlayerState = {
      id: playerId,
      runId: runStart.data.runId,
      reconnectToken: token,
      groupCode: groupCode ?? null,
      entryEquipmentIds: [...runStart.data.entryEquipmentIds],
      x: spawn.x,
      z: spawn.z,
      facingX: 1,
      facingZ: 0,
      vx: 0,
      vz: 0,
      hp: this.rules.maxHp,
      maxHp: this.rules.maxHp,
      stamina: this.rules.maxStamina,
      maxStamina: this.rules.maxStamina,
      alive: true,
      inBushId: inBush?.id ?? null,
      revealedUntilTick: 0,
      lastRustleTick: -999,
      moveDirX: 0,
      moveDirZ: 0,
      sprinting: false,
      rollTicksLeft: 0,
      rollDirX: 1,
      rollDirZ: 0,
      invulnerableTicksLeft: 0,
      rollCooldownTicks: 0,
      attackCooldownTicks: 0,
      attackWindupTicks: 0,
      attackDirX: 1,
      attackDirZ: 0,
      attackPending: false,
      staminaRegenDelayTicks: 0,
      extractingExitId: null,
      extractionTicksLeft: 0,
      connected: true,
      disconnectDeadlineTick: null,
      lastSentLootVersion: 0,
    };

    this.players.set(playerId, player);

    return {
      ok: true,
      player,
      reconnected: false,
      joinedMessage: this.buildJoinedMessage(player, false),
    };
  }

  /**
   * Marks a player's WebSocket as disconnected and starts the grace window.
   * Run state remains authoritative on the server; loot is never double-credited.
   */
  markDisconnected(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.connected = false;
    player.moveDirX = 0;
    player.moveDirZ = 0;
    player.sprinting = false;
    const graceTicks = Math.max(1, Math.ceil(this.config.disconnectGraceSec * this.config.tickRate));
    player.disconnectDeadlineTick = this.tick + graceTicks;
  }

  /**
   * Applies a validated player intent message. Returns an optional immediate
   * response message (e.g., error, pickupOk, idempotent extraction receipt).
   */
  handleIntent(playerId: string, msg: ClientMessage): ServerMessage | null {
    if (msg.type === 'ping') {
      return { type: 'pong', clientTime: msg.clientTime, serverTick: this.tick };
    }

    const player = this.players.get(playerId);
    if (!player) {
      // Allow idempotent extract confirm even after player left the active zone map.
      if (msg.type === 'extract' && msg.action === 'confirm') {
        const resolved = this.findLatestResolvedForPlayer(playerId);
        if (resolved && resolved.outcome === 'extracted') {
          const res = this.inventory.resolveRunExtraction(resolved.runId, this.tick, msg.requestId);
          if (res.ok) {
            return {
              type: 'extracted',
              tick: this.tick,
              runId: resolved.runId,
              outcome: 'extracted',
              alreadyResolved: true,
              keptEquipmentIds: res.data.keptEquipmentIds,
              creditedItems: res.data.creditedItems,
            };
          }
        }
      }
      return { type: 'error', code: 'NOT_IN_ZONE', message: 'Player is not active in this zone.' };
    }

    switch (msg.type) {
      case 'move': {
        if (!player.alive) {
          return { type: 'error', code: 'PLAYER_DEAD', message: 'Cannot move while dead.' };
        }
        const norm = normalizeIntentDirection(msg.dirX, msg.dirZ);
        player.moveDirX = norm.x;
        player.moveDirZ = norm.z;
        player.sprinting = Boolean(msg.sprint) && (norm.x !== 0 || norm.z !== 0);
        if (norm.x !== 0 || norm.z !== 0) {
          const len = Math.hypot(norm.x, norm.z);
          player.facingX = norm.x / len;
          player.facingZ = norm.z / len;
        }
        return null;
      }

      case 'attack': {
        if (!player.alive) {
          return { type: 'error', code: 'PLAYER_DEAD', message: 'Cannot attack while dead.' };
        }
        if (player.attackCooldownTicks > 0 || player.attackPending || player.rollTicksLeft > 0) {
          return {
            type: 'error',
            code: 'ATTACK_COOLDOWN',
            message: 'Cannot attack yet (action in progress or on cooldown).',
          };
        }
        if (player.stamina < this.rules.attackStaminaCost) {
          return {
            type: 'error',
            code: 'INSUFFICIENT_STAMINA',
            message: 'Not enough stamina to attack.',
          };
        }

        if (msg.dirX !== undefined && msg.dirZ !== undefined) {
          const norm = normalizeIntentDirection(msg.dirX, msg.dirZ);
          const len = Math.hypot(norm.x, norm.z);
          if (len > 1e-5) {
            player.facingX = norm.x / len;
            player.facingZ = norm.z / len;
          }
        }

        player.stamina -= this.rules.attackStaminaCost;
        player.staminaRegenDelayTicks = this.secToTicks(this.rules.staminaRegenDelaySec);
        player.attackPending = true;
        player.attackWindupTicks = Math.max(1, this.secToTicks(this.rules.attackWindupSec));
        player.attackCooldownTicks = Math.max(1, this.secToTicks(this.rules.attackCooldownSec));
        player.attackDirX = player.facingX;
        player.attackDirZ = player.facingZ;

        // Attacking reveals a player hidden in a bush briefly.
        this.revealPlayer(player);

        // Attacking cancels extraction channel.
        if (player.extractingExitId) {
          this.cancelExtraction(player, 'attacked');
        }
        return null;
      }

      case 'roll': {
        if (!player.alive) {
          return { type: 'error', code: 'PLAYER_DEAD', message: 'Cannot roll while dead.' };
        }
        if (player.rollTicksLeft > 0 || player.rollCooldownTicks > 0) {
          return {
            type: 'error',
            code: 'ROLL_COOLDOWN',
            message: 'Cannot roll yet (already rolling or on cooldown).',
          };
        }
        if (player.stamina < this.rules.rollStaminaCost) {
          return {
            type: 'error',
            code: 'INSUFFICIENT_STAMINA',
            message: 'Not enough stamina to roll.',
          };
        }

        let rdx = player.facingX;
        let rdz = player.facingZ;
        if (msg.dirX !== undefined && msg.dirZ !== undefined) {
          const norm = normalizeIntentDirection(msg.dirX, msg.dirZ);
          const len = Math.hypot(norm.x, norm.z);
          if (len > 1e-5) {
            rdx = norm.x / len;
            rdz = norm.z / len;
          }
        } else if (player.moveDirX !== 0 || player.moveDirZ !== 0) {
          const len = Math.hypot(player.moveDirX, player.moveDirZ);
          rdx = player.moveDirX / len;
          rdz = player.moveDirZ / len;
        }

        player.stamina -= this.rules.rollStaminaCost;
        player.staminaRegenDelayTicks = this.secToTicks(this.rules.staminaRegenDelaySec);
        player.rollDirX = rdx;
        player.rollDirZ = rdz;
        player.facingX = rdx;
        player.facingZ = rdz;
        player.rollTicksLeft = Math.max(1, this.secToTicks(this.rules.rollDurationSec));
        player.invulnerableTicksLeft = Math.max(1, this.secToTicks(this.rules.rollInvulnerableSec));
        player.rollCooldownTicks =
          player.rollTicksLeft + Math.max(1, this.secToTicks(this.rules.rollCooldownSec));
        player.attackPending = false;
        this.stats.totalRolls++;

        if (player.extractingExitId) {
          this.cancelExtraction(player, 'rolled');
        }
        return null;
      }

      case 'pickup': {
        if (!player.alive) {
          return { type: 'error', code: 'PLAYER_DEAD', message: 'Cannot pick up loot while dead.' };
        }
        const loot = this.worldLoot.get(msg.lootId);
        if (!loot) {
          return {
            type: 'error',
            code: 'LOOT_NOT_FOUND',
            message: `Loot '${msg.lootId}' is no longer available.`,
          };
        }
        const dist = Math.hypot(loot.x - player.x, loot.z - player.z);
        if (dist > this.config.pickupRange) {
          return {
            type: 'error',
            code: 'LOOT_OUT_OF_RANGE',
            message: 'Too far away to pick up this item.',
          };
        }

        // First-come atomic claim: remove from world before recording on run.
        this.worldLoot.delete(loot.id);
        this.lootVersion++;
        const pendingItem = {
          lootId: loot.id,
          itemType: loot.itemType,
          quantity: loot.quantity,
          usesLeft: loot.usesLeft,
          durability: loot.durability,
        };
        const recorded = this.inventory.recordPickup(player.runId, pendingItem);
        if (!recorded.ok) {
          // Restore on unexpected rejection.
          this.worldLoot.set(loot.id, loot);
          this.lootVersion++;
          return { type: 'error', code: recorded.code, message: recorded.message };
        }

        this.stats.totalPickups++;
        return {
          type: 'pickupOk',
          tick: this.tick,
          lootId: loot.id,
          item: pendingItem,
        };
      }

      case 'equip': {
        // Plan rule (combat.md & roster.md): loadout is snapshotted and locked for the entire run.
        return {
          type: 'error',
          code: 'LOADOUT_LOCKED',
          message: 'Equipped gear is locked during a Dark Zone run; original loadout retained.',
        };
      }

      case 'extract': {
        if (msg.action === 'cancel') {
          if (player.extractingExitId) {
            this.cancelExtraction(player, 'cancelled_by_player');
          }
          return null;
        }

        if (msg.action === 'confirm') {
          const run = this.inventory.getRun(player.runId);
          if (run && run.outcome === 'extracted') {
            const res = this.inventory.resolveRunExtraction(player.runId, this.tick, msg.requestId);
            if (res.ok) {
              return {
                type: 'extracted',
                tick: this.tick,
                runId: player.runId,
                outcome: 'extracted',
                alreadyResolved: true,
                keptEquipmentIds: res.data.keptEquipmentIds,
                creditedItems: res.data.creditedItems,
              };
            }
          }
          return {
            type: 'error',
            code: 'EXTRACTION_IN_PROGRESS',
            message: 'Extraction has not finished channeling yet.',
          };
        }

        // action === 'start'
        if (!player.alive) {
          return { type: 'error', code: 'PLAYER_DEAD', message: 'Cannot extract while dead.' };
        }
        const exit = this.findExitAt(player.x, player.z);
        if (!exit) {
          return {
            type: 'error',
            code: 'NOT_AT_EXIT',
            message: 'Move inside an extraction zone before leaving.',
          };
        }
        if (player.extractingExitId === exit.id) {
          // Idempotent repeat of start while already channeling.
          return null;
        }
        player.extractingExitId = exit.id;
        player.extractionTicksLeft = Math.max(
          1,
          this.secToTicks(this.config.extractionDurationSec),
        );

        // Broadcast extraction sound cue to nearby players (and self).
        const listeners = this.getPlayersNear(exit.x, exit.z, this.config.extractionHearRange);
        if (!listeners.includes(player.id)) {
          listeners.push(player.id);
        }
        this.pendingEvents.push({
          recipientIds: listeners,
          message: {
            type: 'extractionStarted',
            tick: this.tick,
            exitId: exit.id,
            durationSec: this.config.extractionDurationSec,
          },
        });
        return null;
      }

      default:
        return null;
    }
  }

  /**
   * Advances the zone simulation by exactly one fixed step (1 / tickRate seconds).
   * Pass `serializeOnly = true` in transport mode to pre-serialize each visible
   * player fragment once per tick (O(N) instead of O(N^2) JSON.stringify).
   */
  step(serializeOnly = false): ZoneStepResult {
    this.tick++;

    const playersToRemove: string[] = [];

    // 1. Cooldowns, movement, stamina, bush state.
    for (const player of this.players.values()) {
      if (!player.alive) {
        playersToRemove.push(player.id);
        continue;
      }

      if (player.rollCooldownTicks > 0) player.rollCooldownTicks--;
      if (player.invulnerableTicksLeft > 0) player.invulnerableTicksLeft--;
      if (player.attackCooldownTicks > 0) player.attackCooldownTicks--;
      if (player.staminaRegenDelayTicks > 0) player.staminaRegenDelayTicks--;

      // Disconnect grace timer check.
      if (
        !player.connected &&
        player.disconnectDeadlineTick !== null &&
        this.tick >= player.disconnectDeadlineTick
      ) {
        this.resolveDisconnectTimeout(player);
        playersToRemove.push(player.id);
        continue;
      }

      // Movement calculation (server authoritative).
      let vx = 0;
      let vz = 0;
      if (player.rollTicksLeft > 0) {
        vx = player.rollDirX * this.rules.rollSpeed;
        vz = player.rollDirZ * this.rules.rollSpeed;
        player.rollTicksLeft--;
      } else if (player.moveDirX !== 0 || player.moveDirZ !== 0) {
        let speed = this.rules.moveSpeed;
        if (player.sprinting) {
          const sprintCost = this.rules.sprintStaminaPerSec * this.dt;
          if (player.stamina >= sprintCost) {
            player.stamina -= sprintCost;
            player.staminaRegenDelayTicks = Math.max(player.staminaRegenDelayTicks, 2);
            speed = this.rules.sprintSpeed;
          } else {
            player.sprinting = false;
          }
        }
        vx = player.moveDirX * speed;
        vz = player.moveDirZ * speed;
      }

      player.vx = vx;
      player.vz = vz;
      player.x = this.clampCoord(player.x + vx * this.dt);
      player.z = this.clampCoord(player.z + vz * this.dt);

      // Stamina regeneration.
      if (player.staminaRegenDelayTicks === 0 && player.stamina < player.maxStamina) {
        player.stamina = Math.min(
          player.maxStamina,
          player.stamina + this.rules.staminaRegenPerSec * this.dt,
        );
      }

      // Bush occupancy check.
      const bush = this.findBushAt(player.x, player.z);
      player.inBushId = bush?.id ?? null;

      // Moving inside a bush shakes its leaves (emits only bushId, never player position/ID).
      if (
        bush &&
        this.isPlayerHidden(player) &&
        Math.hypot(vx, vz) > 0.25 &&
        this.tick - player.lastRustleTick >= this.config.bushRustleIntervalTicks
      ) {
        player.lastRustleTick = this.tick;
        this.stats.totalBushRustles++;
        const others = this.getConnectedPlayerIdsExcept(player.id);
        if (others.length > 0) {
          this.pendingEvents.push({
            recipientIds: others,
            message: {
              type: 'bushRustle',
              tick: this.tick,
              bushId: bush.id,
            },
          });
        }
      }
    }

    // 2. Resolve pending melee attacks (friendly fire always on).
    for (const attacker of this.players.values()) {
      if (!attacker.alive || !attacker.attackPending) continue;
      attacker.attackWindupTicks--;
      if (attacker.attackWindupTicks > 0) continue;

      attacker.attackPending = false;
      this.revealPlayer(attacker);

      for (const target of this.players.values()) {
        if (target.id === attacker.id || !target.alive) continue;

        const outcome = evaluatePlaceholderHit(
          attacker.x,
          attacker.z,
          attacker.attackDirX,
          attacker.attackDirZ,
          target,
          this.rules,
        );
        if (!outcome.hit) continue;

        target.hp = Math.max(0, target.hp - outcome.damage);
        this.revealPlayer(target);
        this.stats.totalHits++;

        if (this.config.cancelExtractOnDamage && target.extractingExitId) {
          this.cancelExtraction(target, 'took_damage');
        }

        const hitRecipients = this.getConnectedPlayerIds();
        this.pendingEvents.push({
          recipientIds: hitRecipients,
          message: {
            type: 'hit',
            tick: this.tick,
            attackerId: attacker.id,
            targetId: target.id,
            damage: outcome.damage,
            targetHp: target.hp,
          },
        });

        if (target.hp <= 0) {
          this.handlePlayerDeath(target, attacker.id);
          playersToRemove.push(target.id);
        }
      }
    }

    // 3. Advance extraction channels.
    for (const player of this.players.values()) {
      if (!player.alive || !player.extractingExitId) continue;

      const exit = this.config.exits.find((e) => e.id === player.extractingExitId);
      if (!exit || Math.hypot(player.x - exit.x, player.z - exit.z) > exit.radius) {
        this.cancelExtraction(player, 'left_exit');
        continue;
      }

      player.extractionTicksLeft--;
      if (player.extractionTicksLeft <= 0) {
        this.completeExtraction(player);
        playersToRemove.push(player.id);
      }
    }

    // 4. Remove resolved (dead or extracted) players from active zone map.
    for (const id of playersToRemove) {
      this.removePlayerFromZone(id);
    }

    // 5. Build per-player snapshots respecting bush stealth strictly.
    const snapshots = new Map<string, ServerMessage>();
    const serializedSnapshots = new Map<string, string>();

    let lootViews: WorldLootView[] | null = null;
    let lootJson: string | null = null;
    const ensureLootViews = (): WorldLootView[] => {
      if (lootViews === null) {
        lootViews = [];
        for (const loot of this.worldLoot.values()) {
          lootViews.push({
            id: loot.id,
            t: loot.itemType,
            q: loot.quantity,
            u: loot.usesLeft,
            x: round2(loot.x),
            z: round2(loot.z),
          });
        }
      }
      return lootViews;
    };
    const ensureLootJson = (): string => {
      if (lootJson === null) {
        lootJson = JSON.stringify(ensureLootViews());
      }
      return lootJson;
    };

    // Precompute public view (and optional JSON fragment) for every non-hidden alive player ONCE.
    const visiblePlayers: { player: PlayerState; view: VisiblePlayerView; json: string }[] = [];
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      if (this.isPlayerHidden(player)) continue;
      const view = this.buildVisiblePlayerView(player);
      visiblePlayers.push({
        player,
        view,
        json: serializeOnly ? JSON.stringify(view) : '',
      });
    }

    const useAoi = this.config.interestRadius > 0;
    const aoiSq = this.config.interestRadius * this.config.interestRadius;

    for (const viewer of this.players.values()) {
      if (!viewer.connected) continue;
      const needsLoot = viewer.lastSentLootVersion !== this.lootVersion;
      if (needsLoot) {
        viewer.lastSentLootVersion = this.lootVersion;
      }

      if (serializeOnly) {
        const otherJsons: string[] = [];
        for (const entry of visiblePlayers) {
          if (entry.player.id === viewer.id) continue;
          if (useAoi) {
            const dx = entry.player.x - viewer.x;
            const dz = entry.player.z - viewer.z;
            if (dx * dx + dz * dz > aoiSq) continue;
          }
          otherJsons.push(entry.json);
        }
        const selfJson = JSON.stringify(this.buildSelfView(viewer));
        const payload = needsLoot
          ? `{"type":"snapshot","tick":${this.tick},"self":${selfJson},"players":[${otherJsons.join(',')}],"loot":${ensureLootJson()}}`
          : `{"type":"snapshot","tick":${this.tick},"self":${selfJson},"players":[${otherJsons.join(',')}]}`;
        serializedSnapshots.set(viewer.id, payload);
      } else {
        const others: VisiblePlayerView[] = [];
        for (const entry of visiblePlayers) {
          if (entry.player.id === viewer.id) continue;
          if (useAoi) {
            const dx = entry.player.x - viewer.x;
            const dz = entry.player.z - viewer.z;
            if (dx * dx + dz * dz > aoiSq) continue;
          }
          others.push(entry.view);
        }
        const msg: ServerMessage = needsLoot
          ? {
              type: 'snapshot',
              tick: this.tick,
              self: this.buildSelfView(viewer),
              players: others,
              loot: ensureLootViews(),
            }
          : {
              type: 'snapshot',
              tick: this.tick,
              self: this.buildSelfView(viewer),
              players: others,
            };
        snapshots.set(viewer.id, msg);
      }
    }

    const events = this.pendingEvents.splice(0, this.pendingEvents.length);
    return { tick: this.tick, snapshots, serializedSnapshots, events };
  }

  private handlePlayerDeath(target: PlayerState, killerId: string | null): void {
    target.alive = false;
    target.extractingExitId = null;
    target.extractionTicksLeft = 0;
    this.stats.totalDeaths++;

    const deathRes = this.inventory.resolveRunDeath(target.runId, this.tick, 'killed');
    const droppedHaul = deathRes.ok ? deathRes.data.droppedHaul : [];
    const keptEquipmentIds = deathRes.ok ? deathRes.data.keptEquipmentIds : target.entryEquipmentIds;

    // Drop the run's pending haul on the ground for scavenging.
    for (let i = 0; i < droppedHaul.length; i++) {
      const item = droppedHaul[i];
      const angle = (i / Math.max(1, droppedHaul.length)) * Math.PI * 2;
      const offset = droppedHaul.length > 1 ? 0.6 : 0;
      this.spawnWorldLoot({
        itemType: item.itemType,
        quantity: item.quantity,
        usesLeft: item.usesLeft,
        durability: item.durability,
        x: target.x + Math.cos(angle) * offset,
        z: target.z + Math.sin(angle) * offset,
        droppedByRunId: target.runId,
      });
    }

    this.resolvedByToken.set(target.reconnectToken, {
      playerId: target.id,
      runId: target.runId,
      reconnectToken: target.reconnectToken,
      outcome: 'died',
    });

    this.pendingEvents.push({
      recipientIds: this.getConnectedPlayerIds(),
      message: {
        type: 'death',
        tick: this.tick,
        playerId: target.id,
        killerId,
        runId: target.runId,
        keptEquipmentIds,
        droppedLootCount: droppedHaul.length,
      },
    });
  }

  private resolveDisconnectTimeout(player: PlayerState): void {
    player.alive = false;
    const deathRes = this.inventory.resolveRunDeath(player.runId, this.tick, 'disconnect_timeout');
    const droppedHaul = deathRes.ok ? deathRes.data.droppedHaul : [];
    for (const item of droppedHaul) {
      this.spawnWorldLoot({
        itemType: item.itemType,
        quantity: item.quantity,
        usesLeft: item.usesLeft,
        durability: item.durability,
        x: player.x,
        z: player.z,
        droppedByRunId: player.runId,
      });
    }
    this.resolvedByToken.set(player.reconnectToken, {
      playerId: player.id,
      runId: player.runId,
      reconnectToken: player.reconnectToken,
      outcome: 'abandoned',
    });
  }

  private completeExtraction(player: PlayerState): void {
    const res = this.inventory.resolveRunExtraction(player.runId, this.tick);
    if (!res.ok) return;

    player.extractingExitId = null;
    player.extractionTicksLeft = 0;
    this.stats.totalExtractions++;

    this.resolvedByToken.set(player.reconnectToken, {
      playerId: player.id,
      runId: player.runId,
      reconnectToken: player.reconnectToken,
      outcome: 'extracted',
    });

    if (player.connected) {
      this.pendingEvents.push({
        recipientIds: [player.id],
        message: {
          type: 'extracted',
          tick: this.tick,
          runId: player.runId,
          outcome: 'extracted',
          alreadyResolved: res.data.alreadyResolved,
          keptEquipmentIds: res.data.keptEquipmentIds,
          creditedItems: res.data.creditedItems,
        },
      });
    }
  }

  private cancelExtraction(player: PlayerState, reason: string): void {
    player.extractingExitId = null;
    player.extractionTicksLeft = 0;
    if (player.connected) {
      this.pendingEvents.push({
        recipientIds: [player.id],
        message: {
          type: 'extractionCancelled',
          tick: this.tick,
          reason,
        },
      });
    }
  }

  private removePlayerFromZone(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    if (player.groupCode) {
      const group = this.groups.get(player.groupCode);
      if (group) {
        group.members.delete(playerId);
        if (group.members.size === 0) {
          this.groups.delete(player.groupCode);
        }
      }
    }
    this.players.delete(playerId);
  }

  private revealPlayer(player: PlayerState): void {
    const revealTicks = Math.max(1, this.secToTicks(this.rules.bushRevealSec));
    player.revealedUntilTick = Math.max(player.revealedUntilTick, this.tick + revealTicks);
  }

  private findBushAt(x: number, z: number): Bush | undefined {
    for (const bush of this.config.bushes) {
      if (Math.hypot(x - bush.x, z - bush.z) <= bush.radius) {
        return bush;
      }
    }
    return undefined;
  }

  private findExitAt(x: number, z: number): ExtractionZone | undefined {
    for (const exit of this.config.exits) {
      if (Math.hypot(x - exit.x, z - exit.z) <= exit.radius) {
        return exit;
      }
    }
    return undefined;
  }

  private pickGroupSpawn(): Vec2 {
    const spawns = this.config.groupSpawns;
    const idx = this.groupSpawnCursor % spawns.length;
    this.groupSpawnCursor++;
    return { ...spawns[idx] };
  }

  private pickSoloSpawn(): Vec2 {
    const spawns = this.config.soloSpawns;
    const activeGroupSpawns = Array.from(this.groups.values()).map((g) => g.spawn);

    if (activeGroupSpawns.length === 0) {
      const idx = this.soloSpawnCursor % spawns.length;
      this.soloSpawnCursor++;
      return { ...spawns[idx] };
    }

    // Choose a solo spawn that stays far away from all active group spawns.
    let bestSpawn = spawns[this.soloSpawnCursor % spawns.length];
    let bestScore = -1;
    for (let i = 0; i < spawns.length; i++) {
      const candidate = spawns[(this.soloSpawnCursor + i) % spawns.length];
      let minDist = Infinity;
      for (const gs of activeGroupSpawns) {
        minDist = Math.min(minDist, Math.hypot(candidate.x - gs.x, candidate.z - gs.z));
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        bestSpawn = candidate;
      }
    }
    this.soloSpawnCursor++;
    return { ...bestSpawn };
  }

  private getPlayersNear(x: number, z: number, radius: number): string[] {
    const result: string[] = [];
    for (const player of this.players.values()) {
      if (!player.connected) continue;
      if (Math.hypot(player.x - x, player.z - z) <= radius) {
        result.push(player.id);
      }
    }
    return result;
  }

  private getConnectedPlayerIds(): string[] {
    const ids: string[] = [];
    for (const player of this.players.values()) {
      if (player.connected) ids.push(player.id);
    }
    return ids;
  }

  private getConnectedPlayerIdsExcept(excludeId: string): string[] {
    const ids: string[] = [];
    for (const player of this.players.values()) {
      if (player.connected && player.id !== excludeId) ids.push(player.id);
    }
    return ids;
  }

  private findLatestResolvedForPlayer(playerId: string): ResolvedSessionInfo | undefined {
    let latest: ResolvedSessionInfo | undefined;
    for (const info of this.resolvedByToken.values()) {
      if (info.playerId === playerId) {
        latest = info;
      }
    }
    return latest;
  }

  private buildVisiblePlayerView(player: PlayerState): VisiblePlayerView {
    let act: VisiblePlayerView['act'] = 'idle';
    if (player.rollTicksLeft > 0) act = 'roll';
    else if (player.attackPending) act = 'atk';
    else if (player.extractingExitId) act = 'extract';
    else if (Math.hypot(player.vx, player.vz) > 0.1) act = 'move';

    return {
      id: player.id,
      x: round2(player.x),
      z: round2(player.z),
      fx: round2(player.facingX),
      fz: round2(player.facingZ),
      hp: Math.round(player.hp),
      mhp: player.maxHp,
      act,
    };
  }

  private buildSelfView(player: PlayerState): SelfPlayerView {
    const base = this.buildVisiblePlayerView(player);
    return {
      ...base,
      runId: player.runId,
      st: Math.round(player.stamina),
      mst: player.maxStamina,
      alive: player.alive,
      inBush: player.inBushId !== null,
      hidden: this.isPlayerHidden(player),
      extractingExitId: player.extractingExitId,
      extractionSecLeft: round2(player.extractionTicksLeft * this.dt),
      haulCount: this.inventory.getPendingHaulCount(player.runId),
    };
  }

  private buildJoinedMessage(
    player: PlayerState,
    reconnected: boolean,
  ): Extract<ServerMessage, { type: 'joined' }> {
    return {
      type: 'joined',
      playerId: player.id,
      runId: player.runId,
      reconnectToken: player.reconnectToken,
      reconnected,
      spawn: { x: round2(player.x), z: round2(player.z) },
      tickRate: this.config.tickRate,
      maxPlayers: this.config.maxPlayers,
      worldHalfExtent: this.config.worldHalfExtent,
      extractionDurationSec: this.config.extractionDurationSec,
      bushes: this.config.bushes,
      exits: this.config.exits,
      entryEquipmentIds: [...player.entryEquipmentIds],
    };
  }

  private createResolvedPlaceholderPlayer(
    playerId: string,
    runId: string,
    reconnectToken: string,
    entryEquipmentIds: string[],
  ): PlayerState {
    return {
      id: playerId,
      runId,
      reconnectToken,
      groupCode: null,
      entryEquipmentIds,
      x: 0,
      z: 0,
      facingX: 1,
      facingZ: 0,
      vx: 0,
      vz: 0,
      hp: this.rules.maxHp,
      maxHp: this.rules.maxHp,
      stamina: this.rules.maxStamina,
      maxStamina: this.rules.maxStamina,
      alive: false,
      inBushId: null,
      revealedUntilTick: 0,
      lastRustleTick: 0,
      moveDirX: 0,
      moveDirZ: 0,
      sprinting: false,
      rollTicksLeft: 0,
      rollDirX: 1,
      rollDirZ: 0,
      invulnerableTicksLeft: 0,
      rollCooldownTicks: 0,
      attackCooldownTicks: 0,
      attackWindupTicks: 0,
      attackDirX: 1,
      attackDirZ: 0,
      attackPending: false,
      staminaRegenDelayTicks: 0,
      extractingExitId: null,
      extractionTicksLeft: 0,
      connected: true,
      disconnectDeadlineTick: null,
      lastSentLootVersion: 0,
    };
  }

  private secToTicks(sec: number): number {
    return Math.ceil(sec * this.config.tickRate);
  }

  private clampCoord(v: number): number {
    const limit = this.config.worldHalfExtent;
    if (v < -limit) return -limit;
    if (v > limit) return limit;
    return v;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
