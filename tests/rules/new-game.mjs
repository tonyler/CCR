import fs from 'node:fs';
import { swing } from '../../src/rules/fight.ts';
import { grid } from '../../src/rules/ground.ts';
import { Sim } from '../../src/rules/sim.ts';
import * as L from '../../src/land.js';

L.build(); // the shape of the land, the same every time
// every wall, tree and stone a body bumps into, saved from the running game
const around = grid(JSON.parse(fs.readFileSync(new URL('./solids.json', import.meta.url))));
export function newGame(rnd, on) { const s = new Sim({ rnd, around, on }); s.swing = swing; return s; }
