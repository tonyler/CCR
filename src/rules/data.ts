// Numbers of the fight. Times in seconds, distances in meters, never in pictures or frames.
export type Kind = 'hero' | 'kael' | 'hollow' | 'archer' | 'sentinel' | 'wolf' | 'warden';
export type Foe = Exclude<Kind, 'hero' | 'kael'>;

export const STEP = 1 / 120; // one fixed step of the game
export const RUN = 4.4; // top speed of the hero

export interface Attack {
  hit: number; // first moment the blow can land
  end: number; // last moment it can land
  next: number; // from here the next blow may follow
  go: number; // from here walking may cut it short
  dmg: number;
  kb: number; // how hard it pushes
  st: number; // how long both bodies freeze on contact
  rg: number; // reach
  dz?: number; // half width, .85 if not given
  up?: 1; big?: 1; shot?: 1; bash?: 1; leap?: 1; slam?: 1; wide?: 1;
  lp?: number; // longest lunge
}
const atk = (hit: number, next: number, go: number, dmg: number, kb: number, st: number, o?: Partial<Attack>): Attack =>
  ({ hit, end: hit + .055, next, go, dmg, kb, st, rg: 1.5, ...o });

export const ATK: Record<Kind, Record<string, Attack>> = {
  hero: {
    atk1: atk(.075, .20, .25, 21, 4.2, .055, { rg: 1.75 }),
    atk2: atk(.075, .20, .25, 24, 4.6, .06, { rg: 1.75, up: 1 }),
    atk3: atk(.15, .36, .40, 38, 9.5, .10, { rg: 2.0, big: 1 }),
  },
  kael: { atk1: atk(.075, .3, .3, 10, 3, .045), atk2: atk(.075, .3, .3, 11, 3.4, .045, { up: 1 }) },
  hollow: { atk1: atk(.42, 9, 9, 14, 4.5, .07), atk2: atk(.42, 9, 9, 14, 4.5, .07, { up: 1 }) },
  archer: { atk1: atk(.668, 9, 9, 12, 3, .05, { shot: 1 }) },
  sentinel: { atk1: atk(.505, 9, 9, 20, 6, .08, { rg: 1.95 }), atk2: atk(.38, 9, 9, 11, 9, .07, { rg: 1.3, up: 1, bash: 1 }) },
  wolf: { atk1: atk(.42, 9, 9, 15, 5, .06, { end: .54, rg: 1.0, leap: 1, lp: 3.3 }) },
  warden: {
    atk1: atk(.86, 9, 9, 34, 10, .12, { rg: 2.7, dz: 1.15, big: 1, slam: 1, lp: 1.6 }),
    atk2: atk(.72, 9, 9, 25, 9, .10, { end: .79, rg: 2.7, dz: 1.5, lp: 1.0, wide: 1 }),
  },
};
// the shock wave after the Warden's slam
export const WAVE = { dmg: 16, kb: 6, st: .05, hit: 0 };

// each enemy: health, body size, walking speed, sight, how far a blow pushes it, how fast it turns
export const TY: Record<Foe, { hp: number; r: number; sp: number; see: number; w: number; tc: number }> = {
  hollow: { hp: 68, r: .42, sp: 2.1, see: 6, w: 1, tc: .22 },
  archer: { hp: 46, r: .38, sp: 2.5, see: 9.5, w: 1.15, tc: .3 },
  sentinel: { hp: 170, r: .5, sp: 1.55, see: 6.5, w: .45, tc: .62 },
  wolf: { hp: 42, r: .5, sp: 4.6, see: 8, w: 1.3, tc: .2 },
  warden: { hp: 820, r: .72, sp: 1.75, see: 10, w: .12, tc: .5 },
};
// pick-up, braking, ground covered by one full run cycle (so feet do not slide)
export const MV: Record<Kind, { ac: number; br: number; D: number }> = {
  hero: { ac: 64, br: 50, D: 1.92 }, kael: { ac: 44, br: 36, D: 1.92 }, hollow: { ac: 17, br: 24, D: .90 },
  archer: { ac: 18, br: 24, D: 1.0 }, sentinel: { ac: 12, br: 20, D: .67 }, wolf: { ac: 34, br: 26, D: 1.75 },
  warden: { ac: 9, br: 16, D: 1.29 },
};
// how long each action lasts. Same as the pictures in assets/assets.json; a test compares the two
export const DUR: Record<Kind, Record<string, number>> = {
  hero: { atk3: 0.6, go: 0.066, atk2: 0.42, turn: 0.1, stop: 0.2, rst: 0.26, atk1: 0.42, die: 0.96, idle: 1, rgo: 0.1, run: 1, roll: 0.46, hurt: 0.3, drink: 0.72 },
  kael: { run: 1, atk2: 0.42, turn: 0.1, idle: 1, rst: 0.26, stop: 0.2, go: 0.066, atk1: 0.42, die: 0.96, hurt: 0.3, rgo: 0.1, roll: 0.46 },
  hollow: { atk2: 1, idle: 1, run: 1, hurtb: 0.3, stop: 0.2, die: 0.96, go: 0.066, atk1: 1, turn: 0.1, hurt: 0.3 },
  archer: { run: 1, idle: 1, atk1: 1.15, hurt: 0.3, die: 0.96, go: 0.1, stop: 0.2, turn: 0.1 },
  sentinel: { die: 0.96, idle: 1, run: 1, hurt: 0.3, open: 1.5, atk1: 1.25, atk2: 0.95, block: 0.24, go: 0.1, stop: 0.2, turn: 0.1 },
  wolf: { idle: 1, run: 1, hurt: 0.32, die: 0.8, go: 0.08, stop: 0.2, atk1: 0.95, turn: 0.1 },
  warden: { atk1: 2, run: 1, idle: 1, die: 1.8239999999999998, hurt: 0.7, atk2: 1.65, stop: 0.2, go: 0.1, turn: 0.1 },
};
// actions a body can walk out of at any moment
export const FREE: Record<string, 1> = { idle: 1, run: 1, go: 1, stop: 1, rgo: 1, rst: 1 };
