import { randomUUID } from 'node:crypto';

// Who owns what. The only place where items change hands.
// In memory for now: a database replaces the maps later, the rules stay.

export type ItemType = 'sword' | 'ore' | 'blueprint';
export type Outcome = 'active' | 'extracted' | 'died' | 'abandoned';

export interface Item {
  readonly id: string;
  readonly type: ItemType;
  owner: string | null; // a player, once the item is safe
  usesLeft: number | null;
  reservation: string | null; // the run that holds it: locked gear or unsafe loot
}

export interface Run {
  readonly id: string;
  readonly player: string;
  readonly gear: readonly string[];
  haul: string[];
  outcome: Outcome;
}

interface Account {
  equipped: string[];
  owned: Set<string>;
  activeRun: string | null;
  lastRun: string | null;
}

export interface HistoryEntry {
  event: 'created' | 'entered' | 'picked_up' | 'dropped' | 'credited' | 'run_ended';
  item?: string;
  player?: string;
  run?: string;
  outcome?: Outcome;
}

export class Ledger {
  readonly items = new Map<string, Item>();
  readonly runs = new Map<string, Run>();
  readonly history: HistoryEntry[] = [];
  private accounts = new Map<string, Account>();

  /** A new player with one starting sword, equipped. */
  createPlayer(): string {
    const player = randomUUID();
    const sword = this.createItem('sword', player);
    this.accounts.set(player, { equipped: [sword.id], owned: new Set([sword.id]), activeRun: null, lastRun: null });
    return player;
  }

  /** New loot on the ground of a zone. It belongs to nobody yet. */
  createLoot(type: 'ore' | 'blueprint' | 'sword'): Item {
    return this.createItem(type, null);
  }

  private createItem(type: ItemType, owner: string | null): Item {
    const item: Item = { id: randomUUID(), type, owner, usesLeft: type === 'blueprint' ? 2 : null, reservation: null };
    this.items.set(item.id, item);
    this.history.push({ event: 'created', item: item.id, ...(owner && { player: owner }) });
    return item;
  }

  private account(player: string): Account {
    const a = this.accounts.get(player);
    if (!a) throw new Error('unknown player');
    return a;
  }

  inventory(player: string): { equipped: string[]; items: Item[] } {
    const a = this.account(player);
    return { equipped: [...a.equipped], items: [...a.owned].map((id) => ({ ...this.items.get(id)! })) };
  }

  activeRun(player: string): Run | null {
    const id = this.account(player).activeRun;
    return id ? this.runs.get(id)! : null;
  }

  lastRun(player: string): Run | null {
    const id = this.account(player).lastRun;
    return id ? this.runs.get(id)! : null;
  }

  equip(player: string, itemId: string): 'ok' | 'loadout_locked' | 'not_yours' | 'not_equipment' {
    const a = this.account(player);
    if (a.activeRun) return 'loadout_locked';
    if (!a.owned.has(itemId)) return 'not_yours';
    if (this.items.get(itemId)!.type !== 'sword') return 'not_equipment';
    a.equipped = [itemId];
    return 'ok';
  }

  /** Starts a run and locks the equipped gear to it. */
  enter(player: string): Run | null {
    const a = this.account(player);
    if (a.activeRun) return null;
    const run: Run = { id: randomUUID(), player, gear: [...a.equipped], haul: [], outcome: 'active' };
    this.runs.set(run.id, run);
    for (const id of run.gear) this.items.get(id)!.reservation = run.id;
    a.activeRun = run.id;
    this.history.push({ event: 'entered', player, run: run.id });
    return run;
  }

  /** Moves a ground item into a run's unsafe haul. Works for one run only. */
  pickUp(runId: string, itemId: string): boolean {
    const run = this.runs.get(runId);
    const item = this.items.get(itemId);
    if (!run || run.outcome !== 'active' || !item || item.owner !== null || item.reservation !== null) return false;
    item.reservation = runId;
    run.haul.push(itemId);
    this.history.push({ event: 'picked_up', item: itemId, player: run.player, run: runId });
    return true;
  }

  /**
   * Ends a run, once. Every later call changes nothing and returns null.
   * On success the haul becomes the player's. Otherwise it is returned as
   * loose items, and the entry gear is unlocked either way.
   */
  end(runId: string, outcome: Exclude<Outcome, 'active'>): { haul: string[] } | null {
    const run = this.runs.get(runId);
    if (!run || run.outcome !== 'active') return null;
    const a = this.account(run.player);
    run.outcome = outcome;
    a.activeRun = null;
    a.lastRun = runId;
    for (const id of run.gear) this.items.get(id)!.reservation = null;
    for (const id of run.haul) {
      const item = this.items.get(id)!;
      item.reservation = null;
      if (outcome === 'extracted') {
        item.owner = run.player;
        a.owned.add(id);
        this.history.push({ event: 'credited', item: id, player: run.player, run: runId });
      } else {
        this.history.push({ event: 'dropped', item: id, player: run.player, run: runId });
      }
    }
    const haul = run.haul;
    if (outcome !== 'extracted') run.haul = [];
    this.history.push({ event: 'run_ended', player: run.player, run: runId, outcome });
    return { haul };
  }

  /** Checks that every item is in exactly one place and was credited at most once. */
  audit(): string[] {
    const problems: string[] = [];
    const owners = new Map<string, number>();
    for (const [player, a] of this.accounts) {
      for (const id of a.owned) {
        owners.set(id, (owners.get(id) ?? 0) + 1);
        if (this.items.get(id)?.owner !== player) problems.push(`owner mismatch: ${id}`);
      }
    }
    const inHaul = new Map<string, number>();
    for (const run of this.runs.values()) {
      if (run.outcome !== 'active') continue;
      for (const id of run.haul) {
        inHaul.set(id, (inHaul.get(id) ?? 0) + 1);
        if (this.items.get(id)?.reservation !== run.id) problems.push(`haul not reserved: ${id}`);
      }
    }
    for (const item of this.items.values()) {
      const places = (owners.get(item.id) ?? 0) + (inHaul.get(item.id) ?? 0);
      if (places > 1) problems.push(`in ${places} places: ${item.id}`);
      if (item.owner && !owners.has(item.id)) problems.push(`owner has no record of it: ${item.id}`);
      if (item.reservation && this.runs.get(item.reservation)?.outcome !== 'active') problems.push(`stuck lock: ${item.id}`);
    }
    const credited = new Set<string>();
    for (const h of this.history) {
      if (h.event !== 'credited') continue;
      if (credited.has(h.item!)) problems.push(`credited twice: ${h.item}`);
      credited.add(h.item!);
    }
    return problems;
  }
}
