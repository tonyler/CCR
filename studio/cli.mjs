import {readFileSync, writeFileSync, existsSync} from 'node:fs'
import {MAX} from '../content/check.mjs'
import {check} from '../src/cutscenes/check.mjs'
import {lines, problem, swap} from './lines.js'
import {assets, validate} from './world.js'

const root = new URL('../',import.meta.url)
const read = file => JSON.parse(readFileSync(file==='-'?0:file,'utf8'))
const input = file => read(file==='map'?new URL('src/village/varnholde.json',root):
  file==='story'?new URL('src/village/story.json',root):
  ['square','yard'].includes(file)?new URL('content/scenes/prologue-'+(file==='yard'?'yard-raid':'square')+'.json',root):file)
function ensure(ok,msg) { if (!ok) throw Error(msg) }
function byId(items,id,kind) {
  const item = items.find(o=>o.id===id)
  ensure(item,'Unknown '+kind+' ID: '+id)
  return item
}
function verify(j) {
  if (j.segments) {
    const art = {atlas:read(new URL('assets/chapter1/cast.json',root)).atlas,
      portrait:n=>/^[a-z0-9_ ]+$/i.test(n) && existsSync(new URL('assets/chapter1/portraits/'+n.toLowerCase().replaceAll(' ','_')+'.webp',root))}
    const errors = check(j,art)
    ensure(!errors.length && !problem(j),errors.join('\n') || problem(j))
  } else if (j.fights) {
    for (const goal of [j.squareGoal,...j.fights.map(f=>f.goal)])
      ensure(typeof goal==='string' && goal.trim() && goal.length<=MAX.goal,'Goal must be 1–'+MAX.goal+' characters')
  } else validate(j)
}
async function run([cmd,file,...args]) {
  if (!cmd || cmd==='help') return console.log(`studio/cli.mjs
assets | show FILE [segment or list] | check FILE | serve [MAP]
line FILE OUT SEGMENT INDEX set|insert WHO TEXT
line FILE OUT SEGMENT INDEX remove|up|down
goal FILE OUT FIGHT_ID|square TEXT
street FILE OUT STREET_ID NAME
place FILE OUT ASSET X Z [RADIANS]
extend FILE OUT ADDITIONS.json
FILE = map, story, yard, square, path or - (stdin). Zero-based. OUT = new file or -.`)
  if (cmd==='assets') return console.log(assets.join(' '))
  const j = input(file || 'map')
  if (cmd==='show') {
    const key = args[0]
    const value = j.segments ? (key ? lines(byId(j.segments,key,'segment')).map(c=>[c.who,c.text]) :
      j.segments.map(s=>[s.id,lines(s).length])) : j.fights ? [...j.fights.map(f=>[f.id,f.goal]),['square',j.squareGoal]] :
      key ? j[key] : Object.fromEntries(Object.entries(j).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))
    ensure(value!==undefined,'Unknown list')
    return console.log(JSON.stringify(value))
  }
  if (cmd==='serve') return (await import('./serve.mjs')).serve(validate(j))
  if (cmd==='check') { verify(j); return console.log('OK') }
  const [out,id,num,action,who,text] = args
  ensure(out && id,'Missing arguments. Run help')
  if (cmd==='line') {
    const s = j.segments.find(s=>s.id===id)
    ensure(s,'Unknown segment')
    const list = lines(s), i = Number(num), c = list[i]
    ensure(Number.isInteger(i) && i>=0 && (c || action==='insert' && i===list.length),'Invalid line index')
    if (action==='insert') {
      const pos = c?s.cues.indexOf(c):list.length?s.cues.indexOf(list.at(-1))+1:s.cues.length
      s.cues.splice(pos,0,{type:'say',at:0.1,who,text,wait:'input'})
    } else if (action==='set') {
      if (c.who!==who) delete c.portrait
      Object.assign(c,{who,text})
    } else if (action==='remove') s.cues.splice(s.cues.indexOf(c),1)
    else {
      const other = list[i+(action==='up'?-1:1)]
      ensure(['up','down'].includes(action) && other,'Invalid move')
      swap(c,other)
    }
  } else if (cmd==='goal') {
    if (id==='square') j.squareGoal=num
    else byId(j.fights,id,'fight').goal=num
  } else if (cmd==='street') {
    ensure(num?.trim(),'Missing street name')
    byId(j.streets,id,'street').name=num
  } else if (cmd==='extend') {
    const additions = read(id)
    for (const [key,items] of Object.entries(additions)) {
      ensure(['props','buildings','streets','routes'].includes(key) && Array.isArray(items),'Expected map arrays: '+key)
      j[key].push(...items)
    }
  } else if (cmd==='place') {
    j[id.includes('house')?'buildings':'props'].push({asset:id,at:[Number(num),Number(action)],rot:Number(who??0)})
  } else throw Error('Unknown command. Run help')
  if (cmd==='goal') ensure(Array.isArray(j.fights),'Expected story')
  else if (cmd!=='line') validate(j)
  verify(j)
  const data = JSON.stringify(j,null,2)+'\n'
  if (out==='-') process.stdout.write(data)
  else writeFileSync(out,data,{flag:'wx'})
}
run(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
