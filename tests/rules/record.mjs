// node tests/rules/record.mjs          plays every fight in the old game and in the rules, and compares every number of every step
// node tests/rules/record.mjs --write  also writes the old game's results to golden.json, which `npm test` checks against
import fs from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { oldGame, OLD } from './old-game.mjs';
import { newGame } from './new-game.mjs';
import { record, run, scenarios, view } from './scenarios.mjs';

const names = Object.keys(scenarios), read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
if (isMainThread) {
  const write = process.argv.includes('--write');
  const n = Math.max(1, Math.min(4, os.availableParallelism() - 1)), done = {};
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) =>
    new Worker(new URL(import.meta.url), { workerData: [i, n, write] }).on('message', m => { done[m.name] = m; }).on('error', no).on('exit', ok))));
  let steps = 0, bad = 0;
  const golden = {};
  for (const name of names) {
    const m = done[name];
    if (!m) throw Error('not played: ' + name);
    steps += m.steps; golden[name] = m.golden;
    if (m.diff) { bad++; console.log(m.diff); }
  }
  console.log(`${names.length} fights, ${steps} steps, ${bad} different from ${OLD}`);
  if (write) fs.writeFileSync(new URL('./golden.json', import.meta.url), JSON.stringify(golden).replaceAll('],"', '],\n"') + '\n');
  process.exitCode = bad ? 1 : 0;
} else {
  const [i, n, write] = workerData, atlas = read('../../assets/assets.json').atlas, solids = read('./solids.json');
  const old = rnd => oldGame({ rnd, solids, atlas });
  // longest fights are at the end of the list, so dealing them out in turn shares the work evenly
  for (const name of names.filter((_, j) => j % n === i)) {
    const A = [];
    let steps = 0, diff = '';
    run(old, name, s => A.push(view(s)));
    run(newGame, name, (s, k) => {
      steps++;
      if (diff) return;
      const v = view(s), a = A[k];
      if (v.length !== a.length || v.some((r, y) => r.some((q, x) => !Object.is(q, a[y][x])))) diff = `DIFFERENT  ${name}, step ${k}\n  old ${JSON.stringify(a)}\n  new ${JSON.stringify(v)}`;
    });
    parentPort.postMessage({ name, steps, diff, golden: write && record(old, name) });
  }
}
