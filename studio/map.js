import {assets, SIZE, validate} from './world.js'

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(e=>[e.id,e]))
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d')
const form = document.querySelector('form')
const names = {rk1:'Rock · small',rk3:'Rock · large',v_house_a:'House A',v_house_b:'House B',v_house_c:'House C'}
const title = id => names[id] || id.replace(/^v_/,'').replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())
for (const asset of assets) ui.tool.add(new Option('+ '+title(asset),asset))
let map, selected, drag
const history = []
const objects = () => [...map.buildings,...map.props]
function remember() {
  history.push(structuredClone(map))
  if (history.length>60) history.shift()
}
function stroke(points,color,width) {
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.stroke()
}
function draw() {
  ctx.setTransform(18,0,0,18,810,630)
  ctx.fillStyle='#243e38'
  ctx.fillRect(-45,-35,83,58)
  ctx.lineCap='round'
  for (let x=-45;x<38;x+=5) stroke([[x,-35],[x,23]],'#315049',.06)
  for (let z=-35;z<23;z+=5) stroke([[-45,z],[38,z]],'#315049',.06)
  for (const s of map.streets) stroke([s.from,s.to],'#8b795f',s.width)
  if (drag?.road) stroke([drag.start,drag.end],'#e9c07e',4)
  for (const t of map.triggers) {
    ctx.beginPath()
    ctx.arc(...t.at,t.r,0,Math.PI*2)
    ctx.strokeStyle='#ffcf80'
    ctx.lineWidth=.2
    ctx.stroke()
  }
  for (const o of objects()) {
    const [w,d]=SIZE[o.asset] || [1.5,1.5], width=w*(o.n||1)
    ctx.save()
    ctx.translate(...o.at)
    ctx.rotate(-o.rot||0)
    ctx.fillStyle=o===selected?'#ffd18d':o.asset.includes('house')?'#b16d50':'#c6af8a'
    ctx.strokeStyle='#151f20'
    ctx.lineWidth=.15
    ctx.fillRect(-width/2,-d/2,width,d)
    ctx.strokeRect(-width/2,-d/2,width,d)
    if (o.asset.includes('house')) stroke([[-width/2,0],[width/2,0]],'#663c31',.25)
    ctx.restore()
  }
  if (ui.tool.value==='people') for (const r of map.routes) {
    stroke(r.points,'#8ad6ec',.18)
    for (const [x,z] of r.points) stroke([[x,z],[x+.01,z]],'#a4eaff',1.45)
  }
  ctx.font='bold 1.3px system-ui'
  ctx.fillStyle='#fff4d8'
  for (const [id,s] of Object.entries(map.stages)) ctx.fillText(title(id),...s.at)
  ui.undo.disabled=!history.length
  ui.turn.disabled=ui.remove.disabled=!selected
  ui.save.disabled=ui.play.disabled=true
  try {
    validate(map,!drag)
    ui.status.className=''
    ui.status.textContent=selected?title(selected.asset)+' · '+selected.at.join(', ')+' m':
      map.buildings.length+' buildings · '+map.props.length+' props · '+map.streets.length+' streets'
    ui.save.disabled=ui.play.disabled=!!drag
  } catch(e) { ui.status.className='bad'; ui.status.textContent=e.message+' · Move or undo.' }
}
function point(e) {
  const b=canvas.getBoundingClientRect()
  return [(e.clientX-b.left)/b.width*83-45,(e.clientY-b.top)/b.height*58-35].map(n=>Math.round(n*10)/10)
}
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1])
canvas.onpointerdown=e=>{
  if (!map || drag) return
  const p=point(e), tool=ui.tool.value
  selected=null
  canvas.setPointerCapture(e.pointerId)
  if (tool==='road') drag={road:true,start:p,end:p}
  else if (assets.includes(tool)) {
    remember()
    selected={asset:tool,at:p,rot:0}
    map[tool.includes('house')?'buildings':'props'].push(selected)
    ui.tool.value=''
  } else {
    const points=tool==='people'?map.routes.flatMap(r=>r.points):objects().map(o=>o.at)
    const at=points.sort((a,b)=>distance(a,p)-distance(b,p))[0]
    if (at && distance(at,p)<2.6) {
      selected=objects().find(o=>o.at===at)
      drag={at,start:p,origin:[...at]}
    }
  }
  draw()
}
canvas.onpointermove=e=>{
  if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
  const p=point(e)
  if (drag.road) drag.end=p
  else if (distance(p,drag.start)>.2 || drag.moved) {
    if (!drag.moved) remember()
    drag.moved=true
    for (let i=0;i<2;i++) drag.at[i]=Math.round((drag.origin[i]+p[i]-drag.start[i])*10)/10
  }
  draw()
}
canvas.onlostpointercapture=()=>{
  if (drag?.road && distance(drag.start,drag.end)>1) {
    remember()
    let n=map.streets.length+1
    while (map.streets.some(s=>s.id==='road-'+n)) n++
    map.streets.push({id:'road-'+n,name:'Street '+n,from:drag.start,to:drag.end,width:4})
  }
  drag=null
  draw()
}
ui.tool.onchange=()=>{selected=null;draw()}
ui.turn.onclick=()=>{remember();selected.rot=(selected.rot||0)+Math.PI/4;draw()}
ui.remove.onclick=()=>{
  remember()
  for (const k of ['buildings','props']) map[k]=map[k].filter(o=>o!==selected)
  selected=null
  draw()
}
ui.undo.onclick=()=>{map=history.pop();selected=null;draw()}
ui.open.onchange=async()=>{
  const file=ui.open.files[0]
  if (!file) return
  try {
    const next=validate(JSON.parse(await file.text()))
    remember()
    map=next
    selected=null
    draw()
  } catch(e) {ui.status.textContent=e.message}
  ui.open.value=''
}
ui.save.onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(validate(map),null,2)+'\n'],{type:'application/json'}))
  a.download='varnholde.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
ui.play.onclick=()=>{
  form.elements.map.value=JSON.stringify(validate(map))
  form.submit()
}
fetch('/src/village/varnholde.json').then(r=>r.json()).then(j=>{map=validate(j);draw()})
  .catch(e=>{ui.status.textContent='Start the local Studio server. '+e.message})
