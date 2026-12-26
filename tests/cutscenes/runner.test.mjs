import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { check, checkAll } from '../../src/cutscenes/check.mjs';
import { HOLD, Scene, talk } from '../../src/cutscenes/runner.js';

const file = n => JSON.parse(fs.readFileSync(new URL(`../../content/scenes/${n}.json`, import.meta.url)));
const actor = () => ({ x: 0, z: 0, px: 0, pz: 0, face: 1, vw: 0, a: 'idle', t: 0, rp: 0 });
function stage(J, at = [3, -2]) {
  const log = { lines: [], fades: [], dropped: 0, ended: 0, flags: null, mood: [] };
  const s = new Scene(J, at, {
    bind: actor, spawn: actor, drop: () => log.dropped++, stride: () => 2,
    say: c => c && log.lines.push(c.text), choice: c => log.lines.push(c.options[0].text),
    fade: (to, dur) => log.fades.push([to, dur]), sfx() {}, shake() {}, music() {}, mood: p => log.mood.push(p),
    end: (q, skipped, flags) => { log.ended++; log.skipped = skipped; log.flags = flags; },
  });
  return { s, log };
}
// plays on, tapping whenever a line waits; returns the seconds it took
function play(s, dt = 1 / 60, until = () => false) {
  let t = 0;
  for (; !s.done && !until(s) && t < 300; t += dt) { s.step(dt); s.press(); }
  return t;
}
const world = s => Object.fromEntries(Object.entries(s.A).filter(([, a]) => !a.temp).map(([id, a]) => [id, [a.x, a.z, a.face, a.a]]));

// every scene file, so a new one is held to the same rules the day it lands
const names = fs.readdirSync(new URL('../../content/scenes/', import.meta.url)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
for (const name of names) {
  const J = file(name), lines = J.segments.flatMap(s => s.cues).filter(c => c.type === 'say').map(c => c.text);

  test(`${name}: plays every line in order and ends once`, () => {
    const { s, log } = stage(J); play(s);
    assert.ok(s.done); assert.deepEqual(log.lines, lines); assert.equal(log.ended, 1); assert.equal(log.skipped, false);
    assert.deepEqual(log.flags, J.onEnd.setFlags);
    assert.equal(log.dropped, Object.values(J.cast).filter(c => c.spawn).length);
  });

  test(`${name}: skipping at any moment leaves the same world as watching`, () => {
    const full = stage(J); const length = play(full.s);
    for (const k of [0, .2, .4, .6, .8]) {
      const { s, log } = stage(J); let t = 0; play(s, 1 / 60, () => (t += 1 / 60) > length * k);
      s.hold(true); for (let i = 0; i < 60; i++) s.step(1 / 60);
      assert.ok(log.skipped, 'at ' + k); assert.equal(log.ended, 1);
      assert.deepEqual(world(s), world(full.s)); assert.deepEqual(log.flags, full.log.flags);
      assert.equal(log.dropped, full.log.dropped);
      assert.deepEqual(log.fades.at(-1), [1, 0], 'the screen ends as dark as after watching');
    }
  });

  test(`${name}: a line waits for the player, and a slow phone ends in the same place`, () => {
    const { s, log } = stage(J);
    for (let i = 0; i < 1800; i++) s.step(1 / 60);
    assert.equal(log.lines.length, 1); assert.equal(s.done, false);
    const fast = stage(J), slow = stage(J); play(fast.s, 1 / 120); play(slow.s, 1 / 12);
    assert.deepEqual(world(slow.s), world(fast.s)); assert.deepEqual(slow.log.lines, fast.log.lines);
  });
}

test('letting go of skip early does not skip', () => {
  const { s } = stage(file('prologue-square'));
  s.hold(true); for (let t = 0; t < HOLD - .1; t += 1 / 60) s.step(1 / 60);
  s.hold(false); s.step(1); assert.equal(s.done, false);
});

test('a black screen at the end does not keep the player waiting for people to finish walking', () => {
  const J = { id: 'walk', cast: { a: { spawn: 'x', at: [0, 0] } }, segments: [{ id: 's', cues: [{ type: 'move', at: 0, actor: 'a', to: [[100, 0]], speed: 1 }, { type: 'fade', at: 0, to: 1, dur: 1 }] }] };
  const { s } = stage(J); assert.ok(play(s) < 1.2);
});

test('a choice waits for an answer and remembers it', () => {
  const J = { id: 'ask', cast: {}, segments: [{ id: 's', cues: [{ type: 'choice', options: [{ text: 'Stay', setFlags: { stay: true } }, { text: 'Go', setFlags: { go: true } }] }] }] };
  const { s, log } = stage(J);
  for (let i = 0; i < 600; i++) { s.step(1 / 60); s.press(); }
  assert.equal(s.done, false); s.pick(5); assert.equal(s.done, false); s.pick(1); play(s);
  assert.deepEqual(log.flags, { go: true });
});

test('a talk is a scene of lines', () => {
  const { s, log } = stage(talk('t', { kael: { bind: 'kael' } }, 'kael', [['kael', '', 'One.'], ['kael', '', 'Two.']]));
  play(s); assert.deepEqual(log.lines, ['One.', 'Two.']);
});

test('the scene files pass the check', () => assert.deepEqual(checkAll().bad, []));

test('the check names what is wrong', () => {
  const bad = check({ id: 'x', cast: { a: { spawn: 'y' } }, segments: [{ id: 's', cues: [{ type: 'dance' }, { type: 'move', actor: 'b', to: [[0, 0]], speed: 0 }, { type: 'say', who: 'a', text: 'w'.repeat(99) }] }] });
  for (const part of ['needs "bind"', 'unknown cue', 'not in the cast', 'speed above 0', 'letters', '"wait": "input"']) assert.ok(bad.some(b => b.includes(part)), part);
});

test('holding skip cannot get past a question, and works again once it is answered', () => {
  const ask = { type: 'choice', options: [{ text: 'Stay', setFlags: { stay: true } }] };
  const J = { id: 'ask', cast: {}, segments: [
    { id: 'a', cues: [{ type: 'say', text: 'Well?', wait: 'input' }] },
    { id: 'b', cues: [ask] },
    { id: 'c', cues: [{ type: 'wait', dur: 5 }] },
  ] };
  const { s, log } = stage(J);
  const holdFor = secs => { s.hold(true); for (let t = 0; t < secs; t += 1 / 60) s.step(1 / 60); s.hold(false); };
  holdFor(HOLD * 2); assert.ok(!s.done, 'not before the question');
  s.press(); holdFor(HOLD * 2); assert.ok(!s.done, 'not on the question');
  s.pick(0); holdFor(HOLD * 2); assert.ok(s.done); assert.equal(log.skipped, true); assert.equal(log.flags.stay, true);
});
