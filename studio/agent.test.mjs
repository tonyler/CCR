import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {validate} from './world.js'
import map from '../src/village/varnholde.json' with {type:'json'}

function run(args,input,fail=false) {
  const r=spawnSync(process.execPath,[fileURLToPath(new URL('./cli.mjs',import.meta.url)),...args],{input,encoding:'utf8'})
  assert.equal(r.status,fail?1:0,r.stderr)
  if (fail) assert.equal(r.stdout,'')
  return r.stdout
}
test('native additions preserve story and reject unknown assets',()=>{
  const add=props=>JSON.stringify({props})
  const args=['extend','map','-','-']
  const result=JSON.parse(run(args,add([{asset:'rk1',at:[9,-25]}])))
  assert.deepEqual(result.stages,map.stages)
  assert.equal(result.props.length,map.props.length+1)
  run(args,add([{asset:'missing',at:[1,2]}]),true)
  run(args,add([{asset:'v_house_a',at:map.routes[0].points[0]}]),true)
  run(args,add([map.props[0]]),true)
  assert.throws(()=>validate({...map,streets:[]}))
})
test('scene edit pipeline and invalid length',()=>{
  const a=run(['line','yard','-','after_spar','0','insert','father','Hello'])
  const b=run(['line','-','-','after_spar','0','down'],a)
  const c=run(['line','-','-','after_spar','1','remove'],b)
  assert.equal(run(['show','-','after_spar'],c),run(['show','yard','after_spar']))
  run(['line','square','-','arrival','0','set','kael','x'.repeat(77)],null,true)
})
test('street and goal limits',()=>{
  assert.equal(JSON.parse(run(['street','map','-','market','North'])).streets[0].name,'North')
  assert.equal(JSON.parse(run(['goal','story','-','square','Go'])).squareGoal,'Go')
  run(['goal','story','-','well','x'.repeat(44)],null,true)
})
test('spawn, house spacing and disconnected paths',()=>{
  const j=structuredClone(map)
  j.props.push({asset:'v_cart',at:[29,.6]})
  assert.throws(()=>validate(j),/spawn/)
  j.props.pop()
  j.buildings.push({asset:'v_house_a',at:[8,-24]})
  assert.throws(()=>validate(j),/too close/)
  j.buildings.pop()
  j.routes=[]
  j.props.push({asset:'v_fence',at:[27,0],rot:Math.PI/2,n:7})
  assert.throws(()=>validate(j),/Unreachable/)
})
