// What the hero owns and what he wears. Every single thing has its own number, so two swords of one kind are two things.
// No page and no graphics in here: the bag screen (src/village/bag.js) asks and shows.
import type { Gear } from './data.ts';

export type Slot = 'weapon' | 'shield' | 'armor';
export const SLOTS: Slot[] = ['weapon', 'shield', 'armor'];
export interface Kind { slot: Slot; edge?: number; coat?: number }
export interface Item { uid: string; id: string }

// edge: how hard hero and Kael strike. coat: how much of a blow gets through
export const KINDS: Record<string, Kind> = {
  road_sword: { slot: 'weapon', edge: 1 },
  iron_rim_shield: { slot: 'shield' },
  padded_coat: { slot: 'armor', coat: .8 },
};
export const WOOD_EDGE = .7; // a wooden sword

export class Bag {
  own: Item[] = [];
  on: Partial<Record<Slot, string>> = {}; // uid of what is worn

  // found something. Gives back the new thing, or null when there is no such kind
  // The number comes from outside: the rules have no dice of their own
  take(id: string, uid: string): Item | null {
    if (!Object.hasOwn(KINDS, id) || !uid || this.own.some(q => q.uid === uid)) return null;
    const i = { uid, id };
    this.own.push(i);
    return i;
  }
  items(): Item[] { return this.own.map(i => ({ ...i })); }
  // what is worn in each slot, or null
  equipped(): Record<Slot, Item | null> {
    const at = (s: Slot) => { const i = this.own.find(q => q.uid === this.on[s]); return i ? { ...i } : null; };
    return { weapon: at('weapon'), shield: at('shield'), armor: at('armor') };
  }
  worn(uid: string) { return SLOTS.some(s => this.on[s] === uid); }
  // wear one thing, by its own number or by its kind. It takes the place of what was there
  equip(key: string): boolean {
    const i = this.own.find(q => q.uid === key) || this.own.find(q => q.id === key);
    if (!i) return false;
    this.on[KINDS[i.id].slot] = i.uid;
    return true;
  }
  full(): boolean { const e = this.equipped(); return SLOTS.every(s => e[s]); }
  // what the fight needs to know. Without a real sword and a real shield it is still the wooden ones
  stats(): { gear: Gear; edge: number; coat: number } {
    const e = this.equipped(), k = (s: Slot) => e[s] ? KINDS[e[s]!.id] : null;
    return { gear: e.shield && e.weapon ? 'shield' : 'wood', edge: k('weapon')?.edge ?? WOOD_EDGE, coat: k('armor')?.coat ?? 1 };
  }
  save(): { own: Item[]; on: Bag['on'] } { return { own: this.items(), on: { ...this.on } }; }
  // from an old save. Anything that is not a known thing is left out
  static load(d: any): Bag {
    const b = new Bag(), seen = new Set<string>();
    for (const i of Array.isArray(d?.own) ? d.own : [])
      if (i && typeof i.uid === 'string' && i.uid && !seen.has(i.uid) && typeof i.id === 'string' && Object.hasOwn(KINDS, i.id)) { seen.add(i.uid); b.own.push({ uid: i.uid, id: i.id }); }
    for (const s of SLOTS) { const u = d?.on?.[s], i = b.own.find(q => q.uid === u); if (i && KINDS[i.id].slot === s) b.on[s] = i.uid; }
    return b;
  }
}
