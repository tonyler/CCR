import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MAX} from '../content/check.mjs'
import {check} from '../src/cutscenes/check.mjs'
import {limit, lines, problem, swap} from './lines.js'

for (const id of ['prologue-yard-raid','prologue-square']) {
  test(id, () => {
    const scene = JSON.parse(readFileSync(new URL('../content/scenes/'+id+'.json',import.meta.url)))
    assert.equal(limit, MAX.line)
    assert.equal(problem(scene),'')
    const original = structuredClone(scene)
    const [a,b] = lines(scene.segments[1])
    const delay = a.at
    swap(a,b)
    assert.equal(a.at,delay)
    assert.deepEqual(check(scene),[])
    swap(a,b)
    assert.deepEqual(scene,original)
    for (const size of [0,1,76,77]) {
      a.text = 't'.repeat(size)
      assert.equal(Boolean(problem(scene)),check(scene).length > 0)
    }
    a.text = 'Hello'
    a.who = 'missing'
    assert.ok(problem(scene) && check(scene).length)
  })
}
