import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from '../../src/cutscenes/bridge.js';

const J = { id: 'b', cast: { a: { spawn: 'x', at: [0, 0] } }, segments: [{ id: 's', cues: [{ type: 'wait', dur: 1 }] }] };
const host = calls => Object.fromEntries(['bind', 'spawn', 'drop', 'stride', 'say', 'fade', 'sfx', 'shake', 'music', 'end']
  .map(k => [k, () => { calls.push(k); return {}; }]));

test('a Dark Zone run gets no scene and the host is not touched', () => {
  const calls = [];
  assert.equal(open(J, [0, 0], { ...host(calls), zone: 'dark' }), null);
  assert.deepEqual(calls, []);
});

test('a host that lacks a method is named before the scene starts', () => {
  const calls = [], h = host(calls); delete h.fade;
  assert.throws(() => open(J, [0, 0], h), /no fade/);
  const ask = { ...J, segments: [{ id: 's', cues: [{ type: 'choice', options: [] }] }] };
  assert.throws(() => open(ask, [0, 0], host(calls)), /no choice/);
  assert.deepEqual(calls, []);
});

test('a full host gets a running scene', () => assert.equal(open(J, [0, 0], host([])).done, false));
