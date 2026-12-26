// Sparring is drawn from its own pack: every move the two can make in it has to have a wooden-sword picture there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DUR } from '../../src/rules/data.ts';
import { pose, wooden } from '../../src/poses.js';

const { atlas } = JSON.parse(fs.readFileSync(new URL('../../assets/spar/cast.json', import.meta.url), 'utf8'));
const SCENES = ['die', 'kneel', 'sky_vow', 'slump']; // sparring takes no health, and the rest belong to cutscenes
const MOVES = { hero: Object.keys(DUR.hero).concat('idle', 'run', 'turn', 'guard'), kael: ['idle', 'run', 'turn', 'atkw', 'stun', 'hurt'] };

for (const type of ['hero', 'kael']) test(`${type}: every sparring move has a wooden sword`, () => {
  const none = MOVES[type].filter(a => !SCENES.includes(a) && [0, .1, .3, 9].some(t => !wooden(type, a, t, atlas[type])));
  assert.deepEqual(none, []);
});
test('block and parry use the real wooden pictures, not the borrowed swings', () => {
  assert.equal(wooden('hero', 'guard', .3, atlas.hero)[0], 'wood_block');
  assert.equal(wooden('hero', 'parry', .1, atlas.hero)[0], 'wood_parry');
  assert.equal(wooden('hero', 'broken', .1, atlas.hero)[0], 'wood_open');
  assert.equal(pose('hero', 'guard', .3, 'wood')[0], 'atk1');
});
test('a move the pack has no picture for falls back to steel', () => assert.equal(wooden('hero', 'die', .1, atlas.hero), null));
