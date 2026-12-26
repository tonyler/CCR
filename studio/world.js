import {plan, SIZE} from '../src/village/plan.js'

export const assets = [...Object.keys(SIZE),'v_yard_ground','v_wall','v_line','v_crow','rk1','rk3']
export {SIZE}
import story from '../src/village/story.json' with {type:'json'}

// Half-metre samples give a quick connectivity check, not a combat simulation.
function reachable(layout, targets) {
  const queue=[[58,1]], seen=new Set()
  for (let i=0;i<queue.length;i++) {
    const [x,z]=queue[i]
    if (x < -90 || x>76 || z < -70 || z>46) continue
    const key=x*256+z
    if (seen.has(key)) continue
    seen.add(key)
    if (layout.blocked(x/2,z/2)) continue
    for (const [id,[a,b]] of targets) if (Math.hypot(a-x/2,b-z/2)<.6) targets.delete(id)
    if (!targets.size) return
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
  }
  throw Error('Unreachable from spawn: '+[...targets.keys()].join(', '))
}

export function validate(j, full=true) {
  function need(ok, message) { if (!ok) throw Error(message) }
  const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    p[0]>=-45 && p[0]<=38 && p[1]>=-35 && p[1]<=23
  const label = s => typeof s === 'string' && s.trim()
  for (const key of ['streets','buildings','props','routes','triggers','barks'])
    need(Array.isArray(j[key]) && j[key].length<=500, 'Invalid list: '+key)
  const ids = new Set()
  need(j.streets.length,'Add a street')
  for (const s of j.streets) {
    need(label(s.id) && !ids.has(s.id) && (s.name===undefined || label(s.name)), 'Check street name or duplicate ID: '+s.id)
    ids.add(s.id)
    need(point(s.from) && point(s.to) && String(s.from)!==String(s.to) &&
      Number.isFinite(s.width) && s.width>0 && s.width<=30,'Invalid street: '+s.id)
  }
  const used = new Set()
  for (const o of [...j.buildings,...j.props]) {
    need(assets.includes(o.asset) && point(o.at) && Number.isFinite(o.rot??0) &&
      (o.n===undefined || Number.isInteger(o.n) && o.n>0 && o.n<=30),'Invalid placement: '+o.asset)
    const key = o.asset+' '+o.at
    need(!used.has(key),'Duplicate placement: '+key)
    used.add(key)
  }
  need(j.props.filter(o=>o.asset==='v_gallows').length===1,'Keep one gallows for the story')
  const houses=[...j.buildings,...j.props].filter(o=>o.asset.includes('house'))
  for (const [i,h] of houses.entries()) for (const other of houses.slice(i+1)) {
    const [x,z]=h.at, [a,b]=other.at
    need(Math.hypot(x-a,z-b)>=4.5,'Houses too close at '+h.at)
  }
  const layout = plan(j)
  const clear = p => point(p) && !layout.blocked(...p)
  for (const id of ['yard','square']) {
    const t = j.triggers.find(t=>t.id===id)
    need(clear(j.stages?.[id]?.at) && clear(t?.at) && Number.isFinite(t.r) && t.r>0,'Blocked or missing stage/trigger: '+id)
  }
  for (const r of j.routes) {
    need(Array.isArray(r.points) && r.points.length>=2 && r.points.every(clear),'Blocked route: '+r.id)
    need(Array.isArray(r.looks) && r.looks.every(l=>['merchant','elder','woman','labourer','child'].includes(l)),'Invalid walkers: '+r.id)
  }
  for (const b of j.barks) need(label(b.text) && label(b.look),'Invalid street dialogue')
  need(clear([29,.6]),'Blocked player spawn')
  const targets = new Map()
  for (const t of [...story.stand,...story.fights,...j.triggers]) {
    need(clear(t.at),'Blocked story point: '+t.id)
    targets.set(t.id,t.at)
  }
  if (full) reachable(layout,targets)
  return j
}
