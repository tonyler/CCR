// Numbers of the fight. Times in seconds, distances in meters, never in pictures or frames.
export type Kind = 'hero' | 'kael' | 'hollow' | 'archer' | 'sentinel' | 'wolf' | 'warden';
export type Foe = Exclude<Kind, 'hero' | 'kael'>;

export const STEP = 1 / 120; // one fixed step of the game
export const RUN = 4.4; // top speed of the hero
// holding the roll button runs on out of the roll
export const SPRINT = {
  speed: 6.2, drain: 18, // meters and stamina a second
  tilt: .5, // the stick has to be at least this far out
  D: 2.8, // ground covered by one run cycle
};

export interface Attack {
  hit: number; // first moment the blow can land
  end: number; // last moment it can land
  dmg: number;
  wt: number; // weight: the stamina it asks from whoever blocks it, before the shield helps
  kb: number; // how hard it pushes
  st: number; // how long both bodies freeze on contact
  rg: number; // reach
  dz?: number; // half width, .85 if not given
  up?: 1; big?: 1; shot?: 1; bash?: 1; leap?: 1; slam?: 1; wide?: 1;
  lp?: number; // longest lunge
}
const atk = (hit: number, dmg: number, wt: number, kb: number, st: number, o?: Partial<Attack>): Attack =>
  ({ hit, end: hit + .055, dmg, wt, kb, st, rg: 1.5, ...o });

export const ATK: Record<Kind, Record<string, Attack>> = {
  hero: {
    atk1: atk(.16, 20, 30, 4.2, .055, { rg: 1.75 }),
    atk2: atk(.15, 22, 30, 4.6, .06, { rg: 1.75, up: 1 }),
    atk3: atk(.28, 34, 55, 9.5, .10, { rg: 2.0, big: 1 }),
  },
  kael: { atk1: atk(.075, 5, 20, 3, .045), atk2: atk(.075, 6, 20, 3.4, .045, { up: 1 }),
    atkw: atk(.5, 5, 20, 3, .05) }, // the slow blow he spars with
  hollow: { atk1: atk(.42, 25, 36, 4.5, .07), atk2: atk(.42, 25, 36, 4.5, .07, { up: 1 }) },
  archer: { atk1: atk(.668, 22, 18, 3, .05, { shot: 1 }) },
  sentinel: { atk1: atk(.505, 40, 62, 6, .08, { rg: 1.95 }), atk2: atk(.38, 24, 50, 9, .07, { rg: 1.3, up: 1, bash: 1 }) },
  wolf: { atk1: atk(.42, 25, 38, 5, .06, { end: .54, rg: 1.0, leap: 1, lp: 3.3 }) },
  warden: {
    atk1: atk(.86, 42, 90, 10, .12, { rg: 2.7, dz: 1.15, big: 1, slam: 1, lp: 1.6 }),
    atk2: atk(.72, 32, 68, 9, .10, { end: .79, rg: 2.7, dz: 1.5, lp: 1.0, wide: 1 }),
  },
};
// the shock wave after the Warden's slam. It can be blocked but not parried
export const WAVE = { dmg: 14, wt: 30, kb: 6, st: .05, hit: 0, low: 1 as const };

// ---- the player
export const HERO = {
  hp: 100, flasks: 3,
  sip: 40, sipAt: .55, sipWalk: 1.2, // a flask: health, when it works, walking speed meanwhile
  safe: .24, // a roll cannot be hurt for this long from its start
  dodge: 12, // stamina back for rolling through a blow
  hurtSafe: .45, // cannot be hurt again for this long after a hit
};
export const KAEL = { hp: 120, cd: 1.3 }; // cd: rest between his blows

// a press made this much too early still counts once the current move lets go
export const BUFFER = .18;
export const COMBO = .3; // the same for the next blow, so two or three quick taps are two or three blows
// The player commits to every move. From when each may be left for a blow, a roll, the shield, or by walking.
// What is not listed has to wait for the end of the move.
export const CUT: Record<string, { atk?: number; roll?: number; block?: number; walk?: number }> = {
  atk1: { atk: .38, roll: .42, block: .42, walk: .46 },
  atk2: { atk: .38, roll: .42, block: .42, walk: .46 },
  atk3: { atk: .70, roll: .70, block: .70, walk: .74 },
  roll: { atk: .40, block: .40 },
  hurt: { atk: .28, roll: .26, block: .26, walk: .26 },
  drink: { atk: .92, roll: .92, block: .92, walk: .92 },
  deflect: { atk: .04, roll: .04, block: .04, walk: .12 },
  guard: { atk: 0, roll: 0 },
};

export const STAMINA = {
  max: 100,
  cost: { atk1: 18, atk2: 20, atk3: 30, roll: 28, parry: 8 } as Record<string, number>,
  low: 6, // at or below this nothing that costs stamina can start
  regen: 26, // a second
  delay: .6, // nothing comes back until this long after stamina was last spent. It runs on while a move ends or a blow staggers
  guard: .2, // share of regen left while the shield is up
  empty: { delay: 1.9, run: 1, until: 15 }, // spent to nothing: a longer wait (run: after a sprint), and no move until this much is back
};

// ---- the shield. One button: the press opens a short parry, holding it on is a block
export const PARRY = {
  from: .04, to: .22, // when it catches a blow
  end: .62, // a miss holds the player until here, unless the button is still down: then the shield stays up
  again: .4, // after a missed window a new press only blocks for this long
  safe: .3, // cannot be hurt for this long after a parry
  share: .2, // stamina a parry costs, as a share of what blocking the same blow would
  stun: { hollow: 1.3, archer: 1.3, wolf: 1.2, sentinel: 1.5, warden: 1.6 } as Record<Foe, number>, // how long the attacker stands open
  boss: { po: 80, st: 25 }, // the Warden is not opened at once: a parry fills his stagger this much, and gives stamina
};
export const GUARD = {
  walk: 1.5, // walking speed behind the shield
  jolt: .18, joltBig: .3, // a blocked blow holds the player this long
  broken: .9, // how long a broken guard stands open
  up: .22, // how long the shield takes to come up, only for the picture
  see: 9, // raising the shield turns to the nearest enemy this close
};
// What the player defends with. It is chosen with the loadout, never during a fight
export interface Shield {
  guard: number; // share of the damage a block takes away
  parry: number; // the same for a parry
  stability: number; // share of a blow's weight the shield carries; the rest is stamina
  parries: boolean; // without it the block button only blocks
}
export type Gear = 'shield' | 'two' | 'wood';
export const GEAR: Record<Gear, Shield> = {
  shield: { guard: .9, parry: 1, stability: .4, parries: true }, // one-handed: weapon and shield
  two: { guard: .6, parry: 0, stability: .15, parries: false }, // two-handed: a weak block and no parry
  wood: { guard: .5, parry: 1, stability: .1, parries: true }, // the wooden sword of the prologue: no shield, the blade does both
};
export const SHIELD = GEAR.shield;

// ---- sparring with Kael
export type Lesson = 'hit' | 'block' | 'parry' | 'roll';
export const SPAR = {
  need: { hit: 3, block: 2, parry: 2, roll: 2 } as Record<Lesson, number>, // in this order, how often each has to work
  rest: 1.6, // between Kael's blows
  reach: 1.7, walk: 3, // how close he comes, and how fast
  stun: 1, // how long a parry leaves him open
};

export const OPEN = 1.35; // damage to an enemy that stands open
export const POISE = 150; // damage that staggers the Warden

// each enemy: health, body size, walking speed, sight, how far a blow pushes it, how fast it turns, rest between attacks
// (shortest, and how much longer it can be), and how many light blows in a row stop it before it fights on through them
export const TY: Record<Foe, { hp: number; r: number; sp: number; see: number; w: number; tc: number; cd: [number, number]; grit: number }> = {
  hollow: { hp: 100, r: .42, sp: 2.1, see: 6, w: 1, tc: .22, cd: [.6, .6], grit: 1 },
  archer: { hp: 60, r: .38, sp: 2.5, see: 9.5, w: 1.15, tc: .3, cd: [1.0, 1.1], grit: 2 },
  sentinel: { hp: 210, r: .5, sp: 1.55, see: 6.5, w: .45, tc: .62, cd: [.8, .7], grit: 9 },
  wolf: { hp: 56, r: .5, sp: 4.6, see: 8, w: 1.3, tc: .2, cd: [1.2, 1.2], grit: 2 },
  warden: { hp: 580, r: .72, sp: 1.75, see: 10, w: .12, tc: .5, cd: [.7, .6], grit: 9 },
};
// pick-up, braking, ground covered by one full run cycle (so feet do not slide)
export const MV: Record<Kind, { ac: number; br: number; D: number }> = {
  hero: { ac: 64, br: 50, D: 1.92 }, kael: { ac: 44, br: 36, D: 1.92 }, hollow: { ac: 17, br: 24, D: .90 },
  archer: { ac: 18, br: 24, D: 1.0 }, sentinel: { ac: 12, br: 20, D: .67 }, wolf: { ac: 34, br: 26, D: 1.75 },
  warden: { ac: 9, br: 16, D: 1.29 },
};
// How long each action lasts. Same as the pictures in assets/assets.json, except for the actions src/poses.js fits pictures to;
// a test compares the two
export const DUR: Record<Kind, Record<string, number>> = {
  hero: {
    atk1: 0.52, atk2: 0.52, atk3: 0.82, drink: 1,
    parry: PARRY.end, deflect: .3, guard: Infinity, jolt: GUARD.jolt, joltBig: GUARD.joltBig, broken: GUARD.broken,
    go: 0.066, turn: 0.1, stop: 0.2, rst: 0.26, die: 0.96, idle: 1, rgo: 0.1, run: 1, roll: 0.46, hurt: 0.3,
    block: 0.22, block_hit: 0.26, open: 0.85, kneel: 0.45, sky_vow: 0.65, slump: 0.55, // only pictures: poses.js and scenes use them
  },
  kael: { run: 1, atk2: 0.42, turn: 0.1, idle: 1, rst: 0.26, stop: 0.2, go: 0.066, atk1: 0.42, die: 0.96, hurt: 0.3, rgo: 0.1, roll: 0.46,
    atkw: 0.95, stun: SPAR.stun, kneel: 0.45, slump: 0.55 },
  hollow: { atk2: 1, idle: 1, stun: PARRY.stun.hollow, run: 1, hurtb: 0.3, stop: 0.2, die: 0.96, go: 0.066, atk1: 1, turn: 0.1, hurt: 0.3, slump: 0.55 },
  archer: { run: 1, idle: 1, stun: PARRY.stun.archer, atk1: 1.15, hurt: 0.3, die: 0.96, go: 0.1, stop: 0.2, turn: 0.1 },
  sentinel: { die: 0.96, idle: 1, run: 1, hurt: 0.3, open: PARRY.stun.sentinel, atk1: 1.25, atk2: 0.95, block: 0.24, go: 0.1, stop: 0.2, turn: 0.1 },
  wolf: { idle: 1, stun: PARRY.stun.wolf, run: 1, hurt: 0.32, die: 0.8, go: 0.08, stop: 0.2, atk1: 0.95, turn: 0.1 },
  warden: { atk1: 2, run: 1, idle: 1, stun: PARRY.stun.warden, die: 1.8239999999999998, hurt: 0.7, atk2: 1.65, stop: 0.2, go: 0.1, turn: 0.1 },
};
// actions a body can walk out of at any moment
export const FREE: Record<string, 1> = { idle: 1, run: 1, go: 1, stop: 1, rgo: 1, rst: 1 };
