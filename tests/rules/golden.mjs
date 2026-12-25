// Plays a share of the fights again and compares them with golden.json, which `record.mjs --write` wrote when the fights last changed on purpose.
// Shared out over golden-*.test.mjs so they run at the same time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { newGame } from './new-game.mjs';
import { record, scenarios } from './scenarios.mjs';

export const SHARES = 3;
const golden = JSON.parse(fs.readFileSync(new URL('./golden.json', import.meta.url)));
const words = s => s.split(/[ ,]+/);
export function share(n) {
  if (n === 0) test('golden.json has every fight', () => assert.deepEqual(Object.keys(golden), Object.keys(scenarios)));
  for (const name of Object.keys(scenarios).filter((_, i) => i % SHARES === n)) test('as recorded: ' + name, () => {
    const now = record(newGame, name), was = golden[name];
    assert.deepEqual(now.log, was.log);
    assert.equal(now.poses.length, was.poses.length);
    now.poses.forEach((p, i) => {
      const a = words(p), b = words(was.poses[i]);
      assert.equal(a.length, b.length);
      a.forEach((v, k) => assert.ok(v === b[k] || Math.abs(v - b[k]) < 1e-4, `${p}\nwas\n${was.poses[i]}`));
    });
  });
}
