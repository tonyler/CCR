import { Bush, ExtractionZone, Vec2 } from './types.js';

export interface ZoneConfig {
  /** Localhost bind address only (127.0.0.1 or ::1). */
  host: string;
  /** Port to listen on (0 selects an ephemeral localhost port). */
  port: number;
  /** Zone capacity setting (minimum 20, configurable upward). */
  maxPlayers: number;
  /** Proposed max friends entering together at one shared spot. */
  maxGroupSize: number;
  /** Fixed server simulation steps per second. */
  tickRate: number;
  /** Half-width of the square zone around (0, 0). */
  worldHalfExtent: number;
  /** Maximum distance to pick up a ground loot item. */
  pickupRange: number;
  /** Seconds required inside an exit zone to complete extraction. */
  extractionDurationSec: number;
  /** Distance at which nearby players hear an extraction starting. */
  extractionHearRange: number;
  /** Whether taking damage cancels an active extraction channel. */
  cancelExtractOnDamage: boolean;
  /** Seconds a disconnected player's run remains recoverable before resolving. */
  disconnectGraceSec: number;
  /** Per-connection incoming message limit per rolling 1-second window. */
  maxMessagesPerSec: number;
  /** Maximum byte size of a single WebSocket message. */
  maxMessageBytes: number;
  /** Minimum ticks between rustle broadcasts per moving hidden player. */
  bushRustleIntervalTicks: number;
  /** Optional visibility radius (0 disables distance culling; bushes still hide). */
  interestRadius: number;
  /** Static bushes placed in the zone. */
  bushes: Bush[];
  /** Static extraction exits placed in the zone. */
  exits: ExtractionZone[];
  /** Spawn points dedicated to entry groups. */
  groupSpawns: Vec2[];
  /** Spawn points dedicated to solo entrants (placed away from group spawns). */
  soloSpawns: Vec2[];
}

export const DEFAULT_BUSHES: Bush[] = [
  { id: 'bush-1', x: -18, z: -12, radius: 3.2 },
  { id: 'bush-2', x: 16, z: -14, radius: 3.2 },
  { id: 'bush-3', x: -24, z: 20, radius: 3.5 },
  { id: 'bush-4', x: 22, z: 18, radius: 3.5 },
  { id: 'bush-5', x: 0, z: 0, radius: 3.0 },
  { id: 'bush-6', x: -42, z: -30, radius: 3.4 },
  { id: 'bush-7', x: 40, z: -28, radius: 3.4 },
  { id: 'bush-8', x: -38, z: 36, radius: 3.4 },
  { id: 'bush-9', x: 38, z: 34, radius: 3.4 },
  { id: 'bush-10', x: 0, z: -38, radius: 3.2 },
  { id: 'bush-11', x: 0, z: 38, radius: 3.2 },
  { id: 'bush-12', x: -48, z: 0, radius: 3.2 },
];

export const DEFAULT_EXITS: ExtractionZone[] = [
  { id: 'exit-north', x: 0, z: -78, radius: 5.0 },
  { id: 'exit-south', x: 0, z: 78, radius: 5.0 },
  { id: 'exit-west', x: -78, z: 0, radius: 5.0 },
  { id: 'exit-east', x: 78, z: 0, radius: 5.0 },
];

export const DEFAULT_GROUP_SPAWNS: Vec2[] = [
  { x: -60, z: -60 },
  { x: 60, z: -60 },
  { x: -60, z: 60 },
  { x: 60, z: 60 },
  { x: -65, z: -20 },
  { x: 65, z: -20 },
  { x: -65, z: 20 },
  { x: 65, z: 20 },
  { x: -20, z: -65 },
  { x: 20, z: -65 },
];

export const DEFAULT_SOLO_SPAWNS: Vec2[] = [
  { x: -32, z: -55 },
  { x: 32, z: -55 },
  { x: -32, z: 55 },
  { x: 32, z: 55 },
  { x: -55, z: -32 },
  { x: 55, z: -32 },
  { x: -55, z: 32 },
  { x: 55, z: 32 },
  { x: -28, z: -28 },
  { x: 28, z: -28 },
  { x: -28, z: 28 },
  { x: 28, z: 28 },
  { x: -12, z: -50 },
  { x: 12, z: -50 },
  { x: -12, z: 50 },
  { x: 12, z: 50 },
  { x: -50, z: -12 },
  { x: 50, z: -12 },
  { x: -50, z: 12 },
  { x: 50, z: 12 },
];

export function createZoneConfig(overrides: Partial<ZoneConfig> = {}): ZoneConfig {
  const maxPlayers = overrides.maxPlayers ?? parsePositiveInt(process.env.CCR_MAX_PLAYERS, 20);
  const maxGroupSize = overrides.maxGroupSize ?? parsePositiveInt(process.env.CCR_MAX_GROUP_SIZE, 4);
  const tickRate = overrides.tickRate ?? parsePositiveInt(process.env.CCR_TICK_RATE, 20);
  const port = overrides.port ?? parseNonNegativeInt(process.env.CCR_PORT, 8787);

  if (maxPlayers < 1) {
    throw new Error('maxPlayers must be at least 1');
  }
  if (maxGroupSize < 1) {
    throw new Error('maxGroupSize must be at least 1');
  }
  if (tickRate < 1 || tickRate > 120) {
    throw new Error('tickRate must be between 1 and 120');
  }

  return {
    host: overrides.host ?? '127.0.0.1',
    port,
    maxPlayers,
    maxGroupSize,
    tickRate,
    worldHalfExtent: overrides.worldHalfExtent ?? 90,
    pickupRange: overrides.pickupRange ?? 2.5,
    extractionDurationSec: overrides.extractionDurationSec ?? 4.0,
    extractionHearRange: overrides.extractionHearRange ?? 35,
    cancelExtractOnDamage: overrides.cancelExtractOnDamage ?? true,
    disconnectGraceSec: overrides.disconnectGraceSec ?? 10.0,
    maxMessagesPerSec: overrides.maxMessagesPerSec ?? 60,
    maxMessageBytes: overrides.maxMessageBytes ?? 4096,
    bushRustleIntervalTicks: overrides.bushRustleIntervalTicks ?? 10,
    interestRadius: overrides.interestRadius ?? 0,
    bushes: overrides.bushes ?? DEFAULT_BUSHES.map((b) => ({ ...b })),
    exits: overrides.exits ?? DEFAULT_EXITS.map((e) => ({ ...e })),
    groupSpawns: overrides.groupSpawns ?? DEFAULT_GROUP_SPAWNS.map((p) => ({ ...p })),
    soloSpawns: overrides.soloSpawns ?? DEFAULT_SOLO_SPAWNS.map((p) => ({ ...p })),
  };
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}
