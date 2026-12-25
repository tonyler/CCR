// Simulated players against a real server in its own process.
//   npm run load -- 20 60          20 players for 60 seconds
//   npm run load -- 40 60 crowd    40 players who all see each other (worst case for data)
import { fork } from 'node:child_process';
import { once } from 'node:events';
import os from 'node:os';
import { WebSocket } from 'ws';
import type { GameMap, Snapshot } from '../src/zone.ts';

const players = Number(process.argv[2] ?? 20);
const seconds = Number(process.argv[3] ?? 60);
const crowd = process.argv[4] === 'crowd';
if (!(players >= 1 && seconds >= 1)) throw new Error('usage: npm run load -- <players> <seconds> [crowd]');

const server = fork(new URL('../src/main.ts', import.meta.url), {
  env: { ...process.env, PORT: '18787', PLAYERS_PER_ZONE: String(players), ...(crowd && { VIEW_RADIUS: '1000' }) },
});
process.on('exit', () => server.kill());
server.on('exit', (code) => { if (code) { console.error('server stopped', code); process.exit(1); } });
const [{ port }] = (await once(server, 'message')) as [{ port: number }];

let measuring = false;
let bytesDown = 0;
let bytesUp = 0;
let closed = 0;
const gaps: number[] = [];
const seenCounts: number[] = [];

function bot(friends: { code?: string }, leader: boolean, partySize: number): WebSocket {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const send = (m: object): void => {
    if (ws.readyState !== ws.OPEN) return;
    const raw = JSON.stringify(m);
    if (measuring) bytesUp += raw.length + 6; // plus the WebSocket header
    ws.send(raw);
  };
  let map: GameMap | null = null;
  let haul = 0;
  let last = 0;
  let n = 0;
  let goal = { x: 0, z: 0 };
  const items = new Map<string, { x: number; z: number }>();
  const wander = (): void => {
    const s = map!.size;
    // One time in five the bot goes to sit in a bush.
    goal = Math.random() < 0.2 ? map!.bushes[Math.floor(Math.random() * map!.bushes.length)]! : { x: (Math.random() - 0.5) * s, z: (Math.random() - 0.5) * s };
  };
  ws.on('open', () => send({ t: 'hello' }));
  ws.on('close', () => { closed++; });
  ws.on('message', (data) => {
    const raw = data as Buffer;
    if (measuring) bytesDown += raw.length + (raw.length < 126 ? 2 : 4);
    const m = JSON.parse(raw.toString());
    if (m.t === 'welcome') {
      if (partySize === 1) send({ t: 'enter' });
      else if (leader) send({ t: 'group' });
      else {
        const wait = setInterval(() => { if (friends.code) { clearInterval(wait); send({ t: 'join', code: friends.code }); } }, 20);
      }
    } else if (m.t === 'group' && leader) {
      friends.code = m.code;
      if (m.size === partySize) send({ t: 'enter' });
    } else if (m.t === 'entered') {
      map = m.map; haul = 0; items.clear(); wander();
    } else if (m.t === 'got') haul++;
    else if (m.t === 'ended') { last = 0; setTimeout(() => send({ t: 'enter' }), 1000); }
    else if (m.t === 'world') think(m);
  });

  function think(w: Snapshot): void {
    const now = performance.now();
    if (measuring && last) gaps.push(now - last);
    last = now;
    if (measuring) seenCounts.push(w.players.length);
    for (const [id, , x, z] of w.items ?? []) items.set(id, { x, z });
    for (const id of w.gone ?? []) items.delete(id);
    if (++n % 2) return; // about 7 decisions a second
    const d = (p: { x: number; z: number }): number => Math.hypot(p.x - w.you.x, p.z - w.you.z);
    const foe = w.players.map(([, x, z]) => ({ x, z })).sort((a, b) => d(a) - d(b))[0];
    if (foe && d(foe) < 6 && w.you.st > 40) {
      send({ t: 'move', x: foe.x - w.you.x, z: foe.z - w.you.z });
      if (d(foe) < 1.7) send({ t: Math.random() < 0.7 ? 'attack' : 'roll' });
      return;
    }
    if (haul >= 2) {
      const exit = map!.exits.toSorted((a, b) => d(a) - d(b))[0]!;
      if (d(exit) < 2) {
        send({ t: 'move', x: 0, z: 0 });
        send({ t: 'extract' }); // repeated on purpose while waiting
      } else send({ t: 'move', x: exit.x - w.you.x, z: exit.z - w.you.z });
      return;
    }
    const [id, at] = [...items].sort((a, b) => d(a[1]) - d(b[1]))[0] ?? [];
    if (id && at && d(at) < 12) {
      if (d(at) < 1.3) send({ t: 'pickup', item: id });
      goal = at;
    } else if (d(goal) < 1.5 && Math.random() < 0.1) wander();
    send(d(goal) < 0.5 ? { t: 'move', x: 0, z: 0 } : { t: 'move', x: goal.x - w.you.x, z: goal.z - w.you.z });
  }
  return ws;
}

// Half enter as groups of four, the rest alone.
const sockets: WebSocket[] = [];
for (let i = 0; i < Math.floor(players / 8); i++) {
  const friends = {} as { code?: string };
  for (let k = 0; k < 4; k++) sockets.push(bot(friends, k === 0, 4));
}
while (sockets.length < players) sockets.push(bot({} as { code?: string }, true, 1));

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const ask = async (q: string): Promise<any> => { server.send(q); return (await once(server, 'message'))[0]; };
await pause(3000); // settle first
const before = await ask('reset');
measuring = true;
await pause(seconds * 1000);
measuring = false;
const r = await ask('report');

const wall = (r.at - before.at) / 1000;
const at = (list: number[], q: number): number => +(list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0).toFixed(2);
const count = (o: string): number => r.ended.filter((e: string) => e === o).length;
console.log(JSON.stringify({
  machine: `${os.cpus()[0]?.model}, ${os.cpus().length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB, node ${process.version}`,
  machineLoad: +os.loadavg()[0]!.toFixed(1),
  players, seconds: +wall.toFixed(1), everyoneSeesEveryone: crowd,
  stepMs: { median: at(r.stepMs, 0.5), p95: at(r.stepMs, 0.95), p99: at(r.stepMs, 0.99), max: at(r.stepMs, 1), budget: 33.3 },
  stepCpuMs: { median: at(r.cpuMs, 0.5), p95: at(r.cpuMs, 0.95), p99: at(r.cpuMs, 0.99), max: at(r.cpuMs, 1) },
  ticksPerSecond: +(r.stepMs.length / wall).toFixed(1),
  startedLateMs: { p95: at(r.lateMs, 0.95), max: at(r.lateMs, 1) },
  skippedTicks: r.skippedTicks,
  serverCpuPercentOfOneCore: +((r.cpu.user + r.cpu.system - before.cpu.user - before.cpu.system) / 1e4 / wall).toFixed(1),
  serverCpuMsPerTick: +((r.cpu.user + r.cpu.system - before.cpu.user - before.cpu.system) / 1000 / r.stepMs.length).toFixed(2),
  memoryMB: { total: Math.round(r.memory.rss / 2 ** 20), heap: Math.round(r.memory.heapUsed / 2 ** 20) },
  kBPerPlayerPerSecond: { down: +(bytesDown / players / wall / 1000).toFixed(2), up: +(bytesUp / players / wall / 1000).toFixed(2) },
  othersInView: +(seenCounts.reduce((a, b) => a + b, 0) / seenCounts.length).toFixed(1),
  gapBetweenUpdatesMs: { median: at(gaps, 0.5), p95: at(gaps, 0.95), p99: at(gaps, 0.99) },
  runs: { extracted: count('extracted'), died: count('died'), abandoned: count('abandoned') },
  itemsCredited: r.credited,
  itemProblems: r.problems.length,
  connectionsLost: closed,
}, null, 2));
process.exit(r.problems.length || closed ? 1 : 0);
