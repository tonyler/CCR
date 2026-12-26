import { lines, limit, problem, swap } from './lines.js'

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(e => [e.id, e]))
const ids = ['prologue-yard-raid', 'prologue-square']
const drafts = new Set()
let scenes, names, scene, segment, index, line

async function load(path) {
  const response = await fetch('../' + path + '.json', {cache:'no-cache'})
  if (!response.ok) throw Error(path)
  return response.json()
}
function options(select, choices) {
  select.replaceChildren(...choices.map(([value, name]) => new Option(name, value)))
}
function openScene() {
  scene = scenes[ui.scene.selectedIndex]
  options(ui.segment, scene.segments.map(s => [s.id, s.id.replaceAll('_',' ')]))
  options(ui.speaker, Object.keys(scene.cast).map(id => [id, names[id] || id + ' (unnamed)']))
  ui.file.textContent = 'content/scenes/' + scene.id + '.json'
  selectLine(0)
}
function selectLine(n) {
  segment = scene.segments[ui.segment.selectedIndex]
  const list = lines(segment)
  index = Math.max(0, Math.min(n, list.length - 1))
  line = list[index]
  ui.prev.disabled = ui.up.disabled = !index
  ui.next.disabled = ui.down.disabled = index >= list.length - 1
  ui.words.disabled = ui.speaker.disabled = ui.remove.disabled = !line
  ui.position.textContent = line ? 'Line ' + (index+1) + ' of ' + list.length : 'No lines'
  ui.words.value = line?.text || ''
  ui.speaker.value = line?.who || ''
  preview()
}
function preview() {
  const error = problem(scene)
  ui.save.disabled = !!error
  ui.status.className = error ? 'bad' : ''
  ui.status.textContent = error || (drafts.has(scene) ? '✓ Valid dialogue · Edited in this tab' : '✓ Valid dialogue · Original scene')
  ui.count.textContent = ui.words.value.length + ' / ' + limit
  ui.who.textContent = names[line?.who] || ''
  ui.copy.textContent = line ? line.text : 'Add a line to this segment.'
  ui.face.hidden = !line?.portrait
  if (line?.portrait) ui.face.src = '../assets/chapter1/portraits/' + line.portrait.toLowerCase().replaceAll(' ','_') + '.webp'
  scenes.forEach((s,i) => ui.scene.options[i].textContent = s.title + (drafts.has(s) ? ' •' : ''))
}
function changed(n) {
  drafts.add(scene)
  if (n === undefined) preview()
  else selectLine(n)
}
ui.scene.onchange = openScene
ui.segment.onchange = () => selectLine(0)
ui.prev.onclick = () => selectLine(index-1)
ui.next.onclick = () => selectLine(index+1)
ui.words.oninput = () => { line.text = ui.words.value; changed() }
ui.speaker.onchange = () => {
  line.who = ui.speaker.value
  delete line.portrait
  changed()
}
for (const [button, step] of [[ui.up,-1],[ui.down,1]]) {
  button.onclick = () => {
    swap(line, lines(segment)[index+step])
    changed(index+step)
  }
}
ui.remove.onclick = () => {
  segment.cues.splice(segment.cues.indexOf(line),1)
  changed(index)
}
ui.add.onclick = () => {
  const at = line ? segment.cues.indexOf(line)+1 : segment.cues.length
  segment.cues.splice(at,0,{type:'say',at:0.1,who:line?.who || 'kael',text:'',wait:'input'})
  changed(line ? index+1 : 0)
  ui.words.focus()
}
ui.save.onclick = () => {
  if (problem(scene)) return
  const link = document.createElement('a')
  link.download = scene.id + '.json'
  link.href = URL.createObjectURL(new Blob([JSON.stringify(scene,null,2)+'\n'],{type:'application/json'}))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href),30000)
}
try {
  const [story,...data] = await Promise.all([load('src/village/story'), ...ids.map(id => load('content/scenes/'+id))])
  names = story.names
  scenes = data
  options(ui.scene, scenes.map(s => [s.id,s.title]))
  openScene()
  ui.workspace.hidden = false
} catch {
  ui.status.textContent = 'Could not open Varnholde. Serve the repository over HTTP and reload.'
}
