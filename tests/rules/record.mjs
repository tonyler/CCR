// node tests/rules/record.mjs          plays every fight and says which ones no longer match golden.json
// node tests/rules/record.mjs --write  writes golden.json anew. Only after a change that is meant to change fights
import fs from 'node:fs';
import { newGame } from './new-game.mjs';
import { record, scenarios } from './scenarios.mjs';

const file = new URL('./golden.json', import.meta.url), was = JSON.parse(fs.readFileSync(file)), now = {};
for (const name in scenarios) now[name] = JSON.parse(JSON.stringify(record(newGame, name)));
const other = Object.keys(now).filter(n => JSON.stringify(now[n]) !== JSON.stringify(was[n]));
for (const n of other) console.log((was[n] ? 'different: ' : 'new: ') + n);
console.log(`${Object.keys(now).length} fights, ${other.length} not as recorded`);
if (process.argv.includes('--write')) fs.writeFileSync(file, JSON.stringify(now).replaceAll('],"', '],\n"') + '\n');
else process.exitCode = other.length ? 1 : 0;
