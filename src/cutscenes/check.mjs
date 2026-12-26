// Reads every scene file and says what is wrong with it, before a player finds out:  node src/cutscenes/check.mjs
import fs from 'node:fs';
import { MAX } from '../../content/check.mjs';
import { POSE } from './runner.js';

const root = new URL('../../', import.meta.url);
const read = p => JSON.parse(fs.readFileSync(new URL(p, root)));
const num = v => Number.isFinite(v);
const point = p => Array.isArray(p) && p.length === 2 && p.every(num);
const TYPES = ['say', 'choice', 'wait', 'move', 'pose', 'cam', 'fade', 'sfx', 'shake', 'music', 'mood'];

// art: {atlas, portrait(name) -> does it exist}; without it, pictures are not checked
export function check(J, art) {
  const bad = [], cast = J.cast || {}, need = (ok, at, what) => ok || bad.push(`${J.id} ${at}: ${what}`);
  need(J.id, 'file', 'no id'); need(J.segments?.length, 'file', 'no segments');
  for (const [id, c] of Object.entries(cast)) need(c.bind || c.spawn && point(c.at), id, 'needs "bind", or "spawn" and "at"');
  for (const s of J.segments || []) s.cues.forEach((c, i) => {
    const at = `${s.id}[${i}] ${c.type}`;
    need(TYPES.includes(c.type), at, 'unknown cue');
    need(c.at === undefined || num(c.at) && c.at >= 0, at, 'bad "at"');
    if (c.actor !== undefined || c.type === 'move' || c.type === 'pose') need(cast[c.actor], at, `"${c.actor}" is not in the cast`);
    if (c.type === 'move') need(c.to?.length && c.to.every(point) && c.speed > 0, at, 'needs points and a speed above 0');
    if (c.type === 'say') {
      need(cast[c.who], at, `"${c.who}" is not in the cast`);
      need(c.text && c.text.length <= MAX.line, at, `text must be 1 to ${MAX.line} letters`);
      need(c.wait === 'input', at, 'a line waits for the player ("wait": "input")');
      if (art && c.portrait) need(art.portrait(c.portrait), at, `no portrait "${c.portrait}"`);
    }
    if (c.type === 'choice') need(c.options?.length > 1 && c.options.every(o => o.text && o.text.length <= MAX.choice), at, `needs 2 or more options of up to ${MAX.choice} letters`);
    if (c.type === 'wait' || c.type === 'fade') need(c.dur >= 0, at, 'needs "dur"');
    if (c.type === 'cam') need(c.focus && (c.focus.actor ? cast[c.focus.actor] : num(c.focus.x) && num(c.focus.z)), at, 'needs a focus: an actor in the cast, or x and z');
    // only the hero and Kael are posed, and their pictures carry their own names
    if (c.type === 'pose' && art && cast[c.actor]?.bind) {
      const clip = (POSE[c.pose] || c.pose) + (c.view || 0);
      need(art.atlas[cast[c.actor].bind]?.[clip], at, `no picture "${clip}" for ${cast[c.actor].bind}`);
    }
  });
  for (const [id, a] of Object.entries(J.onEnd?.actors || {})) need(cast[id] && point(a.at), 'onEnd ' + id, 'needs to be in the cast and have "at"');
  return bad;
}

export function checkAll() {
  const dir = 'content/scenes/', faces = new URL('assets/chapter1/portraits/', root);
  const art = { atlas: read('assets/chapter1/cast.json').atlas, portrait: n => fs.existsSync(new URL(n.toLowerCase().replaceAll(' ', '_') + '.webp', faces)) };
  const files = fs.readdirSync(new URL(dir, root)).filter(f => f.endsWith('.json'));
  return { files, bad: files.flatMap(f => check(read(dir + f), art)) };
}

if (import.meta.filename === process.argv[1]) {
  const { files, bad } = checkAll();
  console.log(bad.length ? bad.join('\n') : `${files.length} scene files ok`);
  process.exitCode = bad.length ? 1 : 0;
}
