// Zone settings. Nothing here is a constant of the design: tests and the load
// script pass their own values. "Proposed" and "open" refer to plan/dark-zone.md.
export const DEFAULTS = {
  port: 8787,
  maxConnections: 200,

  playersPerZone: 20, // decided: at least 20, more later
  groupSize: 4, // proposed

  ticksPerSecond: 30,
  ticksPerSnapshot: 2, // so 15 snapshots per second

  // Placeholder ground: a flat square, not the game's map.
  zoneSize: 120,
  bushes: 40,
  bushRadius: 1.6,
  exits: 6,
  exitRadius: 3,
  spawnSpots: 24,
  loot: 40,
  lootRespawnSeconds: 1, // one new item at most this often, until `loot` are on the ground

  viewRadius: 25,
  hearRadius: 25, // who hears that somebody is leaving
  pickupRadius: 1.5,

  // Open for the owner. The values are proposals.
  extractSeconds: 4,
  hitStopsLeaving: true,
  leavingNeedsConnection: false, // false: a leave that has started goes on, and can still be stopped by a hit
  revealSeconds: 2,
  friendsSeeEachOtherInBushes: false, // friends = those who entered together
  disconnectGraceSeconds: 10, // open
  dropHaulOnDeath: true, // open: who may take it. Here: anyone, first come first served.
};

export type Config = typeof DEFAULTS;

/** Whole numbers only, from the environment. Refuses nonsense instead of guessing. */
export function configFromEnv(env: Record<string, string | undefined>): Config {
  const read = (name: string, fallback: number, max: number): number => {
    const raw = env[name];
    if (raw === undefined) return fallback;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > max) throw new Error(`${name} must be a whole number from 1 to ${max}`);
    return n;
  };
  return {
    ...DEFAULTS,
    port: read('PORT', DEFAULTS.port, 65535),
    playersPerZone: read('PLAYERS_PER_ZONE', DEFAULTS.playersPerZone, 1000),
    viewRadius: read('VIEW_RADIUS', DEFAULTS.viewRadius, 10000),
  };
}
