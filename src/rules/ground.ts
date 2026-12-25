// Where a body can stand. `ly` is the height of whoever is asking: a cave floor and the hill above it can share one spot.
import * as L from '../land.js';

export const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ss = (a: number, b: number, x: number) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// bridges: middle x, middle z, height of the banks
export const DECKS = [[0, L.BZ, 0], [-2.9, 16, 0], [2.9, -19, 2.2]];
export const yd = (x: number) => .30 + 1.15 * (Math.cos(cl(x / 5.2, -1, 1) * Math.PI) + 1) / 2;
export const deckAt = (x: number, z: number, h = 1.12, w = 5.2) => {
  for (const d of DECKS) if (Math.abs(x - d[0]) < w && Math.abs(z - d[1]) < h) return d;
  return null;
};
export const ground = (x: number, z: number, ly: number): number => L.surf(x, z, ly);
export const groundOrDeck = (x: number, z: number, ly: number) => {
  const h = ground(x, z, ly), d = deckAt(x, z);
  return d ? Math.max(d[2] + yd(x - d[0]), h) : h;
};
export const depth = (x: number, z: number, ly: number): number => L.inCave(x, z, ly) ? 0 : L.depth(x, z);

// something solid: x, z, radius, and 1 when it is below ground
export type Solid = [number, number, number, number];
export type Around = (x: number, z: number) => Solid[];
// sorted into 3 m squares, so a body only looks at what is close
export function grid(solids: Solid[]): Around {
  const G = new Map<number, Solid[]>(), none: Solid[] = [];
  for (const s of solids) {
    const r = s[2] + 1.2;
    for (let i = Math.floor((s[0] - r) / 3); i <= Math.floor((s[0] + r) / 3); i++)
      for (let j = Math.floor((s[1] - r) / 3); j <= Math.floor((s[1] + r) / 3); j++) {
        const k = i * 1000 + j, q = G.get(k);
        q ? q.push(s) : G.set(k, [s]);
      }
  }
  return (x, z) => G.get(Math.floor(x / 3) * 1000 + Math.floor(z / 3)) || none;
}
