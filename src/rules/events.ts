// What the rules report. The game draws and plays sound from these; a server could send them on.
// They are handed over the moment they happen, so everything on `e` is as it was right then.
import type { Attack, Lesson } from './data.ts';
import type { Body } from './body.ts';
import type { Shot, Source } from './fight.ts';

export type Event =
  | { k: 'spawn' | 'gone'; e: Body | Shot } // a body or an arrow appears, or is taken away
  | { k: 'put'; e: Body } // moved somewhere at once
  | { k: 'step'; e: Body } // a foot comes down
  | { k: 'turn'; e: Body; s: number } // turned round on its feet; s is the new side
  | { k: 'halt'; e: Body; v: number } // stopped from this speed
  | { k: 'roll'; e: Body }
  | { k: 'sprint'; e: Body } // a held roll runs on
  | { k: 'tired'; e: Body } // not enough stamina for what was pressed
  | { k: 'raise'; e: Body } // the shield comes up, and may parry
  | { k: 'parry'; e: Body; from: Source; c: Blow; dmg: number; open: boolean } // a blow turned away; open when it leaves the attacker open
  | { k: 'drink'; e: Body } // the flask takes effect
  | { k: 'use'; e: Body } // the use button, with free hands
  | { k: 'swing'; e: Body; c: Attack } // the weapon starts to move, just before it can land
  | { k: 'thud'; e: Body } // a heavy blow meets the ground
  | { k: 'slam'; e: Body; x: number } // the Warden's hammer; x is where the shock wave starts
  | { k: 'dodge'; e: Body } // rolled through a blow
  | { k: 'hit'; e: Body; from: Source; c: Blow; dmg: number; dead: boolean }
  | { k: 'block'; e: Body; from: Source; c: Blow; dmg: number } // a shield takes it; dmg is what still came through
  | { k: 'guardbreak'; e: Body; from: Source; c: Blow; dmg: number } // and opens
  | { k: 'death'; e: Body; from: Source }
  | { k: 'bow'; e: Body; o: Shot } // an arrow leaves
  | { k: 'cutdown'; o: Shot } // an arrow is struck out of the air
  | { k: 'land'; o: Shot } // an arrow meets the ground
  | { k: 'notice'; e: Body } // an enemy sees someone
  | { k: 'growl'; e: Body }
  | { k: 'spar'; lesson: Lesson | 'done' | 'stop'; n: number; need: number } // sparring: a lesson starts, moves on, or all of it ends
  | { k: 'vanish'; e: Body }; // Kael is about to catch up in one jump

export type Blow = Pick<Attack, 'kb' | 'st' | 'hit' | 'wt' | 'big' | 'up'> & { low?: 1 }; // low: runs along the ground, cannot be parried
