// Breaks a good quest in one way at a time; the check must notice. Run: node content/check.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkQuest, checkWorld, loadWorld } from './check.mjs';

const world = loadWorld();
const good = () => JSON.parse(fs.readFileSync(new URL('quests/the-lamps-below.json', import.meta.url), 'utf8'));
const breaks = (name, change, expected) => test(name, () => {
  const q = good();
  change(q);
  assert.match(checkQuest(q, world).join('\n'), expected);
});

test('the real quest passes', () => assert.deepEqual(checkQuest(good(), world), []));
breaks('empty line', q => { q.scenes.grave.lines[0].text = ' '; }, /scene:grave line 1: missing text/);
breaks('scene without lines', q => { q.scenes.grave.lines = []; }, /scene:grave: has no lines/);
breaks('line too long for a phone', q => { q.scenes.grave.lines[0].text = 'a'.repeat(77); }, /limit is 76/);
breaks('scene that leads nowhere', q => { delete q.scenes.grave.to; }, /scene:grave: dead end/);
breaks('link to a missing scene', q => { q.scenes.return.choices[0].to = 'scene:nope'; }, /unknown "scene:nope"/);
breaks('loop with no way out', q => { q.scenes.shore.to = 'step:shore'; }, /step:shore: dead end, no ending/);
breaks('scene nobody reaches', q => { q.scenes.lost = q.scenes.fire; }, /scene:lost: can never be reached/);
breaks('unknown place', q => { q.steps.arch.place = 'moon'; }, /step:arch: unknown place "moon"/);
breaks('unknown speaker', q => { q.scenes.arch.lines[0].who = 'bob'; }, /unknown speaker "bob"/);
breaks('unknown look', q => { q.speakers.osk.look = 'dragon'; }, /unknown look "dragon"/);
breaks('unknown flag value', q => { q.scenes.return.choices[0].set.osk = 'x'; }, /unknown flag osk=x/);
test('renamed area', () => assert.match(checkWorld(world, 'ASHEN RIVER').join('\n'), /"GRAVEWOOD" is not in src/));
