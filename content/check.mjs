// Checks the quest files. Run: node content/check.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Longest text that fits the current screens on a phone, in characters.
export const MAX = { goal: 43, line: 76, choice: 30, title: 16, ending: 45 };
const ON = ['read', 'talk', 'rest'];

/** Returns a list of problems. An empty list means the quest is sound. */
export function checkQuest(q, world) {
  const bad = [], say = (at, what) => bad.push(`${at}: ${what}`);
  const has = (o, k) => Object.hasOwn(o ?? {}, k);
  const text = (at, s, max) => {
    if (typeof s !== 'string' || !s.trim()) say(at, 'missing text');
    else if (s.length > max) say(at, `text is ${s.length} characters, the limit is ${max}`);
  };
  const group = { step: q.steps ?? {}, scene: q.scenes ?? {}, end: q.endings ?? {} };
  const links = new Map(); // node -> nodes it leads to
  const link = (from, to) => {
    const [kind, id, more] = String(to).split(':');
    if (!has(group, kind) || more !== undefined || !has(group[kind], id)) return say(from, `leads to unknown "${to}"`);
    links.get(from).push(to);
  };

  for (const k of ['id', 'title', 'summary']) text(k, q[k], 200);
  for (const [id, s] of Object.entries(q.speakers ?? {})) {
    text(`speaker:${id}`, s.name, 24);
    if (s.look !== null && !world.looks.includes(s.look)) say(`speaker:${id}`, `unknown look "${s.look}"`);
  }
  for (const [id, s] of Object.entries(group.step)) {
    const at = `step:${id}`;
    links.set(at, []);
    text(at, s.goal, MAX.goal);
    if (!has(world.places, s.place)) say(at, `unknown place "${s.place}"`);
    if (!ON.includes(s.on)) say(at, `unknown "on": "${s.on}"`);
    link(at, `scene:${s.scene}`);
  }
  for (const [id, s] of Object.entries(group.scene)) {
    const at = `scene:${id}`;
    links.set(at, []);
    if (!s.lines?.length) say(at, 'has no lines');
    s.lines?.forEach((l, i) => {
      text(`${at} line ${i + 1}`, l.text, MAX.line);
      if (!has(q.speakers, l.who)) say(`${at} line ${i + 1}`, `unknown speaker "${l.who}"`);
    });
    if (s.choices && s.to) say(at, 'has both "choices" and "to"');
    if (s.choices) {
      if (s.choices.length < 2) say(at, 'needs at least two choices');
      s.choices.forEach((c, i) => {
        text(`${at} choice ${i + 1}`, c.text, MAX.choice);
        for (const [f, v] of Object.entries(c.set ?? {}))
          if (!has(q.flags, f) || !q.flags[f].includes(v)) say(`${at} choice ${i + 1}`, `unknown flag ${f}=${v}`);
        link(at, c.to);
      });
    } else if (s.to) link(at, s.to);
    else say(at, 'dead end, leads nowhere');
  }
  for (const [id, e] of Object.entries(group.end)) {
    links.set(`end:${id}`, []);
    text(`end:${id}`, e.title, MAX.title);
    text(`end:${id}`, e.text, MAX.ending);
  }

  const walk = (from, next) => {
    const seen = new Set(from);
    for (const n of seen) for (const m of next(n)) seen.add(m);
    return seen;
  };
  if (!has(group.step, q.start)) say('start', `unknown step "${q.start}"`);
  else {
    const reached = walk([`step:${q.start}`], n => links.get(n));
    for (const n of links.keys()) if (!reached.has(n)) say(n, 'can never be reached');
  }
  const ends = [...links.keys()].filter(n => n.startsWith('end:'));
  if (!ends.length) say('endings', 'there is none');
  const finishes = walk(ends, n => [...links.keys()].filter(m => links.get(m).includes(n)));
  for (const n of links.keys()) if (!finishes.has(n)) say(n, 'dead end, no ending can be reached from here');
  return bad;
}

/** Every place must sit in a known area, and the game must still use that area name. */
export function checkWorld(world, source) {
  const bad = [];
  for (const [id, p] of Object.entries(world.places)) {
    if (!world.areas.includes(p.area)) bad.push(`place:${id}: unknown area "${p.area}"`);
    if (p.at?.length !== 2 || !p.at.every(Number.isFinite)) bad.push(`place:${id}: "at" must be two numbers`);
  }
  for (const a of world.areas) if (!source.includes(a)) bad.push(`area "${a}" is not in src/ any more`);
  return bad;
}

const here = new URL('./', import.meta.url), read = u => fs.readFileSync(u, 'utf8');
export const loadWorld = () => JSON.parse(read(new URL('places.json', here)));

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const src = new URL('../src/', here), world = loadWorld();
  const source = fs.readdirSync(src, { recursive: true }).filter(f => /\.[jt]s$/.test(f)).map(f => read(new URL(f, src))).join('\n');
  const files = fs.readdirSync(new URL('quests/', here)).filter(f => f.endsWith('.json'));
  let failed = !files.length;
  for (const [name, bad] of [['places.json', checkWorld(world, source)], ...files.map(f => [f, checkQuest(JSON.parse(read(new URL(`quests/${f}`, here))), world)])]) {
    console.log(bad.length ? `FAIL ${name}\n  ${bad.join('\n  ')}` : `ok   ${name}`);
    failed ||= bad.length > 0;
  }
  process.exitCode = failed ? 1 : 0;
}
