import type { Config } from './config.ts';
import { Ledger, type ItemType } from './ledger.ts';
import type { Intent } from './protocol.ts';
import { FIGHT } from './test-values.ts';

// One shared zone. Knows nothing about connections: it takes wishes in,
// moves the world forward in fixed steps, and says what each player may see.

export interface Point { x: number; z: number }
export interface GameMap { size: number; bushes: Point[]; exits: Point[]; spawns: Point[] }

/** Seen by others: public id, x, z, health, what they are doing, direction faced. */
export type SeenPlayer = [id: number, x: number, z: number, hp: number, action: Action, face: number];
export type SeenItem = [id: string, type: ItemType, x: number, z: number];

export interface Snapshot {
  t: 'world';
  tick: number;
  you: { x: number; z: number; hp: number; st: number; act: Action; hidden: boolean; leaving: number };
  players: SeenPlayer[];
  items?: SeenItem[]; // came into view
  gone?: string[]; // left view, or taken
}

export type ZoneEvent =
  | { t: 'no'; what: string; why: string }
  | { t: 'got'; item: string; type: ItemType }
  | { t: 'leaving'; exit: number } // heard nearby: names the exit, never the player
  | { t: 'stayed'; why: string }
  | { t: 'ended'; run: string; outcome: 'extracted' | 'died' | 'abandoned' };

type Action = 'idle' | 'attack' | 'roll';

interface Player extends Point {
  readonly account: string;
  readonly runId: string;
  readonly id: number; // new on every run, so it cannot be used to follow an account
  readonly party: number; // who entered together. Used for bushes only, never for damage.
  hp: number;
  stamina: number;
  move: Point;
  face: number;
  action: Action;
  since: number; // tick on which the action started
  rollDir: Point;
  revealedUntil: number;
  exit: number; // -1 when not leaving
  leaveAt: number;
  goneSince: number | null; // tick on which the connection was lost
  seenItems: Set<string>;
}

const dist2 = (a: Point, b: Point): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const near = (a: Point, b: Point, r: number): boolean => dist2(a, b) <= r * r;
const cm = (n: number): number => Math.round(n * 100) / 100;

export function makeMap(c: Config, random: () => number = Math.random): GameMap {
  const spot = (): Point => ({ x: cm((random() - 0.5) * c.zoneSize), z: cm((random() - 0.5) * c.zoneSize) });
  const ring = (n: number, r: number): Point[] =>
    Array.from({ length: n }, (_, i) => ({ x: cm(Math.cos((i / n) * 2 * Math.PI) * r), z: cm(Math.sin((i / n) * 2 * Math.PI) * r) }));
  return {
    size: c.zoneSize,
    bushes: Array.from({ length: c.bushes }, spot),
    exits: ring(c.exits, c.zoneSize * 0.45),
    spawns: Array.from({ length: c.spawnSpots }, spot),
  };
}

export class Zone {
  tick = 0;
  readonly map: GameMap;
  private players = new Map<string, Player>();
  private ground = new Map<string, Point>();
  private queue: { account: string; intent: Intent }[] = [];
  private nextId = 1;
  private nextLootTick = 0;
  private readonly config: Config;
  private readonly ledger: Ledger;
  private readonly emit: (account: string, event: ZoneEvent) => void;
  private readonly random: () => number;

  constructor(config: Config, ledger: Ledger, emit: (account: string, event: ZoneEvent) => void, map?: GameMap, random: () => number = Math.random) {
    this.config = config;
    this.ledger = ledger;
    this.emit = emit;
    this.random = random;
    this.map = map ?? makeMap(config, random);
    for (let i = 0; i < config.loot; i++) this.spawnLoot();
  }

  get size(): number {
    return this.players.size;
  }

  private ticks(seconds: number): number {
    return Math.ceil(seconds * this.config.ticksPerSecond - 1e-9);
  }

  /** Everyone in the list starts at one spot, or nobody enters. */
  enter(accounts: string[]): 'ok' | 'zone_full' | 'group_too_big' | 'already_inside' {
    if (accounts.length > this.config.groupSize) return 'group_too_big';
    if (this.players.size + accounts.length > this.config.playersPerZone) return 'zone_full';
    if (accounts.some((a) => this.ledger.activeRun(a))) return 'already_inside';
    const at = this.quietestSpawn();
    const party = this.nextId;
    for (const account of accounts) {
      const run = this.ledger.enter(account)!;
      this.players.set(account, {
        account, runId: run.id, id: this.nextId++, party, x: at.x, z: at.z,
        hp: FIGHT.maxHp, stamina: FIGHT.maxStamina, move: { x: 0, z: 0 }, face: 0,
        action: 'idle', since: 0, rollDir: { x: 0, z: 0 }, revealedUntil: 0,
        exit: -1, leaveAt: 0, goneSince: null, seenItems: new Set(),
      });
    }
    return 'ok';
  }

  private quietestSpawn(): Point {
    let best = this.map.spawns[0]!;
    let bestGap = -1;
    for (const s of this.map.spawns) {
      let gap = Infinity;
      for (const p of this.players.values()) gap = Math.min(gap, dist2(s, p));
      if (gap > bestGap) { bestGap = gap; best = s; }
    }
    return best;
  }

  has(account: string): boolean {
    return this.players.has(account);
  }

  connected(account: string, yes: boolean): void {
    const p = this.players.get(account);
    if (!p) return;
    p.goneSince = yes ? null : this.tick;
    p.move = { x: 0, z: 0 };
    if (!yes && this.config.leavingNeedsConnection && p.exit >= 0) this.stay(p, 'connection_lost');
    p.seenItems.clear(); // a new connection must be told about items again
  }

  /** Wishes wait here, in order of arrival, for the next step. */
  intent(account: string, intent: Intent): void {
    this.queue.push({ account, intent });
  }

  step(): void {
    this.tick++;
    const queue = this.queue;
    this.queue = [];
    for (const { account, intent } of queue) {
      const p = this.players.get(account);
      if (p) this.apply(p, intent);
    }
    for (const p of this.players.values()) this.advance(p);
    this.landHits();
    // Hits come before exits: whoever dies on the last tick of leaving is dead.
    for (const p of [...this.players.values()]) {
      if (p.hp <= 0) this.endRun(p, 'died');
      else if (p.exit >= 0 && this.tick >= p.leaveAt) this.endRun(p, 'extracted');
      else if (p.goneSince !== null && this.tick - p.goneSince >= this.ticks(this.config.disconnectGraceSeconds)) this.endRun(p, 'abandoned');
    }
    if (this.ground.size < this.config.loot && this.tick >= this.nextLootTick) {
      this.spawnLoot();
      this.nextLootTick = this.tick + this.ticks(this.config.lootRespawnSeconds);
    }
  }

  private apply(p: Player, i: Intent): void {
    const no = (why: string): void => this.emit(p.account, { t: 'no', what: i.t, why });
    switch (i.t) {
      case 'move': {
        if (p.goneSince !== null) return; // sent just before the connection was lost: do not run on alone
        const length = Math.hypot(i.x, i.z);
        const k = length > 1 ? 1 / length : 1;
        // Huge finite numbers can still overflow the length.
        p.move = Number.isFinite(length) ? { x: i.x * k, z: i.z * k } : { x: 0, z: 0 };
        return;
      }
      case 'attack':
        if (p.action !== 'idle') return no('busy');
        if (p.stamina < FIGHT.attackCost) return no('tired');
        p.stamina -= FIGHT.attackCost;
        this.turn(p);
        this.start(p, 'attack');
        this.reveal(p);
        return;
      case 'roll':
        if (p.action !== 'idle') return no('busy');
        if (p.stamina < FIGHT.rollCost) return no('tired');
        p.stamina -= FIGHT.rollCost;
        this.turn(p);
        p.rollDir = { x: Math.cos(p.face), z: Math.sin(p.face) };
        this.start(p, 'roll');
        return;
      case 'pickup': {
        const at = this.ground.get(i.item);
        // One answer for "taken", "too far" and "never existed": no hints to a cheater.
        if (!at || !near(p, at, this.config.pickupRadius) || !this.ledger.pickUp(p.runId, i.item)) return no('not_there');
        this.ground.delete(i.item);
        this.emit(p.account, { t: 'got', item: i.item, type: this.ledger.items.get(i.item)!.type });
        return;
      }
      case 'extract': {
        if (p.exit >= 0) return; // asking again does not restart or shorten the wait
        const exit = this.map.exits.findIndex((e) => near(p, e, this.config.exitRadius));
        if (exit < 0) return no('not_at_exit');
        p.exit = exit;
        p.leaveAt = this.tick + this.ticks(this.config.extractSeconds);
        for (const o of this.players.values()) {
          if (near(o, this.map.exits[exit]!, this.config.hearRadius)) this.emit(o.account, { t: 'leaving', exit });
        }
        return;
      }
    }
  }

  private turn(p: Player): void {
    if (p.move.x || p.move.z) p.face = Math.atan2(p.move.z, p.move.x);
  }

  private start(p: Player, action: Action): void {
    p.action = action;
    p.since = this.tick;
  }

  private reveal(p: Player): void {
    p.revealedUntil = this.tick + this.ticks(this.config.revealSeconds);
  }

  private advance(p: Player): void {
    const dt = 1 / this.config.ticksPerSecond;
    const length = p.action === 'attack' ? FIGHT.attackSeconds : FIGHT.rollSeconds;
    if (p.action !== 'idle' && this.tick - p.since >= this.ticks(length)) p.action = 'idle';

    const busy = p.action !== 'idle';
    p.stamina = Math.min(FIGHT.maxStamina, p.stamina + (busy ? FIGHT.staminaPerSecondBusy : FIGHT.staminaPerSecond) * dt);
    if (!busy) this.turn(p);

    const dir = p.action === 'roll' ? p.rollDir : p.move;
    const speed = p.action === 'roll' ? FIGHT.rollSpeed : p.action === 'attack' ? 0 : FIGHT.runSpeed;
    const edge = this.map.size / 2;
    p.x = Math.max(-edge, Math.min(edge, p.x + dir.x * speed * dt));
    p.z = Math.max(-edge, Math.min(edge, p.z + dir.z * speed * dt));

    if (p.exit >= 0 && !near(p, this.map.exits[p.exit]!, this.config.exitRadius)) this.stay(p, 'moved_away');
  }

  private stay(p: Player, why: string): void {
    p.exit = -1;
    this.emit(p.account, { t: 'stayed', why });
  }

  private landHits(): void {
    // Collect first, then apply, so two players can strike each other down on the same tick.
    const struck: Player[] = [];
    for (const a of this.players.values()) {
      if (a.action !== 'attack' || this.tick - a.since !== this.ticks(FIGHT.attackHitAt)) continue;
      for (const b of this.players.values()) {
        // No check for friends: a weapon hurts everyone.
        if (a === b || !near(a, b, FIGHT.attackReach)) continue;
        if (b.action === 'roll' && this.tick - b.since < this.ticks(FIGHT.rollSafeSeconds)) continue;
        const angle = Math.atan2(b.z - a.z, b.x - a.x) - a.face;
        const sameSpot = dist2(a, b) < 1e-6;
        if (!sameSpot && Math.cos(angle) < Math.cos(FIGHT.attackHalfAngle)) continue;
        struck.push(b);
      }
    }
    for (const p of struck) {
      p.hp -= FIGHT.attackDamage;
      this.reveal(p);
      if (p.exit >= 0 && this.config.hitStopsLeaving) this.stay(p, 'hit');
    }
  }

  private endRun(p: Player, outcome: 'extracted' | 'died' | 'abandoned'): void {
    const ended = this.ledger.end(p.runId, outcome);
    this.players.delete(p.account);
    if (!ended) return;
    if (outcome !== 'extracted' && this.config.dropHaulOnDeath) {
      for (const id of ended.haul) this.ground.set(id, { x: p.x, z: p.z });
    }
    this.emit(p.account, { t: 'ended', run: p.runId, outcome });
  }

  private spawnLoot(): void {
    const type = this.random() < 0.8 ? 'ore' : 'blueprint';
    const s = this.config.zoneSize;
    this.placeLoot(type, { x: cm((this.random() - 0.5) * s), z: cm((this.random() - 0.5) * s) });
  }

  placeLoot(type: 'ore' | 'blueprint' | 'sword', at: Point): string {
    const item = this.ledger.createLoot(type);
    this.ground.set(item.id, { x: at.x, z: at.z });
    return item.id;
  }

  private hidden(p: Player): boolean {
    return this.tick >= p.revealedUntil && this.map.bushes.some((b) => near(p, b, this.config.bushRadius));
  }

  /** What each connected player may see now. A hidden player is in nobody else's list. */
  *snapshots(wants: (account: string) => boolean = () => true): Generator<[account: string, snapshot: Snapshot]> {
    const c = this.config;
    const all = [...this.players.values()].map((p) => ({ p, hidden: this.hidden(p) }));
    for (const { p, hidden } of all) {
      // Skipped before anything is marked as told, so a slow device misses no item.
      if (p.goneSince !== null || !wants(p.account)) continue;
      const players: SeenPlayer[] = [];
      for (const o of all) {
        if (o.p === p || !near(p, o.p, c.viewRadius)) continue;
        if (o.hidden && !(c.friendsSeeEachOtherInBushes && o.p.party === p.party)) continue;
        players.push([o.p.id, cm(o.p.x), cm(o.p.z), o.p.hp, o.p.action, cm(o.p.face)]);
      }
      const items: SeenItem[] = [];
      for (const [id, at] of this.ground) {
        if (p.seenItems.has(id) || !near(p, at, c.viewRadius)) continue;
        p.seenItems.add(id);
        items.push([id, this.ledger.items.get(id)!.type, cm(at.x), cm(at.z)]);
      }
      const gone: string[] = [];
      for (const id of p.seenItems) {
        const at = this.ground.get(id);
        if (at && near(p, at, c.viewRadius)) continue;
        p.seenItems.delete(id);
        gone.push(id);
      }
      yield [p.account, {
        t: 'world',
        tick: this.tick,
        you: {
          x: cm(p.x), z: cm(p.z), hp: p.hp, st: Math.floor(p.stamina), act: p.action, hidden,
          leaving: p.exit < 0 ? 0 : cm((p.leaveAt - this.tick) / c.ticksPerSecond),
        },
        players,
        ...(items.length > 0 && { items }),
        ...(gone.length > 0 && { gone }),
      }];
    }
  }

  /** For tests only: never reachable from a connection. */
  peek(account: string): Player | undefined {
    return this.players.get(account);
  }

  groundItems(): string[] {
    return [...this.ground.keys()];
  }
}
