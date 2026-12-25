import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Config } from './config.ts';
import { Ledger } from './ledger.ts';
import { MAX_MESSAGE_BYTES, parse, type ClientMessage } from './protocol.ts';
import { Zone, type GameMap } from './zone.ts';

const HELLO_WITHIN_MS = 5000;
const HEARTBEAT_MS = 5000;
const MESSAGES_PER_SECOND = 60; // the rest is ignored
const FLOOD_PER_SECOND = 300; // beyond this the connection is closed
const MAX_BAD_MESSAGES = 20;
const SLOW_BYTES = 64 * 1024; // skip snapshots for a device that cannot keep up
const STUCK_BYTES = 1024 * 1024;

interface Group { code: string; members: string[] } // the first member decides when to enter

export interface Stats {
  stepMs: number[]; // by the clock, so it includes waiting for a busy computer
  cpuMs: number[]; // processor time only: what the step itself costs
  lateMs: number[];
  skippedTicks: number;
}

export interface RunningServer {
  port: number;
  zone: Zone;
  ledger: Ledger;
  stats: Stats;
  close(): Promise<void>;
}

export async function startServer(config: Config, map?: GameMap): Promise<RunningServer> {
  const ledger = new Ledger();
  const accounts = new Map<string, string>(); // token -> player. Not a login: a random ticket for this test server.
  const sockets = new Map<string, WebSocket>(); // player -> the one live connection
  const groups = new Map<string, Group>(); // player -> group

  const send = (player: string, message: object): void => {
    const ws = sockets.get(player);
    if (ws?.readyState === ws?.OPEN) ws?.send(JSON.stringify(message));
  };

  const zone = new Zone(config, ledger, (player, event) => {
    send(player, event.t === 'ended' ? { ...event, inventory: ledger.inventory(player) } : event);
  }, map);

  const wss = new WebSocketServer({
    host: '127.0.0.1', // this computer only
    port: config.port,
    maxPayload: MAX_MESSAGE_BYTES,
    perMessageDeflate: false,
    // A web page from elsewhere must not reach a server on the player's own computer.
    verifyClient: ({ origin }: { origin?: string }) => {
      if (wss.clients.size >= config.maxConnections) return false;
      return !origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    },
  });
  await new Promise<void>((ok, fail) => wss.once('listening', ok).once('error', fail));

  const leaveGroup = (player: string): void => {
    const group = groups.get(player);
    if (!group) return;
    groups.delete(player);
    group.members = group.members.filter((m) => m !== player);
    for (const m of group.members) send(m, { t: 'group', code: group.code, size: group.members.length, leader: m === group.members[0] });
  };

  const sendEntered = (player: string): void => {
    const run = ledger.activeRun(player)!;
    send(player, { t: 'entered', run: run.id, id: zone.peek(player)!.id, haul: run.haul, map: zone.map });
  };

  const handle = (player: string, m: Exclude<ClientMessage, { t: 'hello' }>): void => {
    const no = (why: string): void => send(player, { t: 'no', what: m.t, why });
    const inside = zone.has(player);
    switch (m.t) {
      case 'equip': {
        const result = ledger.equip(player, m.item);
        return result === 'ok' ? send(player, { t: 'equipped', item: m.item }) : no(result);
      }
      case 'group': {
        if (inside) return no('already_inside');
        leaveGroup(player);
        const group: Group = { code: randomBytes(5).toString('hex'), members: [player] };
        groups.set(player, group);
        return send(player, { t: 'group', code: group.code, size: 1, leader: true });
      }
      case 'join': {
        if (inside) return no('already_inside');
        const group = [...groups.values()].find((g) => g.code === m.code);
        if (!group) return no('no_such_group');
        if (group.members.includes(player)) return;
        if (group.members.length >= config.groupSize) return no('group_full');
        leaveGroup(player);
        group.members.push(player);
        groups.set(player, group);
        for (const p of group.members) send(p, { t: 'group', code: group.code, size: group.members.length, leader: p === group.members[0] });
        return;
      }
      case 'enter': {
        const group = groups.get(player);
        if (group && group.members[0] !== player) return no('not_group_leader');
        const party = group ? group.members : [player];
        const result = zone.enter(party);
        if (result !== 'ok') return no(result);
        for (const p of party) {
          groups.delete(p); // friends only share the start: inside, everyone is alone
          sendEntered(p);
        }
        return;
      }
      default:
        if (inside) return zone.intent(player, m);
        // A late or repeated "extract" gets the result that already stands.
        if (m.t === 'extract' && ledger.lastRun(player)) {
          const run = ledger.lastRun(player)!;
          return send(player, { t: 'no', what: 'extract', why: 'already_resolved', run: run.id, outcome: run.outcome });
        }
        return no('not_inside');
    }
  };

  wss.on('connection', (ws) => {
    let player: string | null = null;
    let windowStart = 0;
    let count = 0;
    let bad = 0;
    let alive = true;
    const helloTimer = setTimeout(() => ws.close(1008, 'say hello first'), HELLO_WITHIN_MS);
    const heartbeat = setInterval(() => {
      if (!alive) return ws.terminate();
      alive = false;
      ws.ping();
    }, HEARTBEAT_MS);
    ws.on('pong', () => { alive = true; });
    ws.on('error', () => {}); // "close" always follows

    ws.on('message', (data, isBinary) => {
      if (ws.readyState !== ws.OPEN) return;
      const now = performance.now();
      if (now - windowStart >= 1000) { windowStart = now; count = 0; }
      count++;
      if (count > FLOOD_PER_SECOND) return ws.close(1008, 'too many messages');
      if (count > MESSAGES_PER_SECOND) return;

      const m = isBinary ? null : parse(data.toString());
      if (!m || (m.t === 'hello') !== (player === null)) {
        if (++bad >= MAX_BAD_MESSAGES) return ws.close(1008, 'too many bad messages');
        return ws.send(JSON.stringify({ t: 'no', what: 'message', why: 'bad_message' }));
      }
      if (m.t !== 'hello') return handle(player!, m);

      let token = m.token;
      if (token === null) {
        token = randomBytes(24).toString('base64url');
        accounts.set(token, ledger.createPlayer());
      }
      const known = accounts.get(token);
      if (!known) return ws.close(1008, 'unknown token');
      clearTimeout(helloTimer);
      player = known;
      const old = sockets.get(player);
      sockets.set(player, ws);
      old?.close(1000, 'connected from elsewhere');
      const last = ledger.lastRun(player);
      send(player, {
        t: 'welcome', token,
        inventory: ledger.inventory(player),
        lastRun: last && { run: last.id, outcome: last.outcome },
      });
      if (zone.has(player)) {
        zone.connected(player, true);
        sendEntered(player);
      }
    });

    ws.on('close', () => {
      clearTimeout(helloTimer);
      clearInterval(heartbeat);
      // An old connection that closes late must not disturb the new one.
      if (player === null || sockets.get(player) !== ws) return;
      sockets.delete(player);
      leaveGroup(player);
      zone.connected(player, false);
    });
  });

  const keepsUp = (player: string): boolean => {
    const ws = sockets.get(player);
    if (!ws) return false;
    if (ws.bufferedAmount > STUCK_BYTES) ws.terminate();
    return ws.bufferedAmount < SLOW_BYTES;
  };

  // Fixed step. Time comes from the server's own clock, never from a message.
  const stats: Stats = { stepMs: [], cpuMs: [], lateMs: [], skippedTicks: 0 };
  const stepEvery = 1000 / config.ticksPerSecond;
  let due = performance.now() + stepEvery;
  let timer: NodeJS.Timeout;
  const loop = (): void => {
    let start = performance.now();
    stats.lateMs.push(Math.max(0, start - due));
    for (let i = 0; i < 5 && start >= due; i++) {
      const cpu = process.cpuUsage();
      zone.step();
      if (zone.tick % config.ticksPerSnapshot === 0) {
        for (const [player, snapshot] of zone.snapshots(keepsUp)) send(player, snapshot);
      }
      const end = performance.now();
      stats.stepMs.push(end - start);
      const used = process.cpuUsage(cpu);
      stats.cpuMs.push((used.user + used.system) / 1000);
      due += stepEvery;
      start = end;
    }
    // After a long stall, slow down instead of racing to catch up.
    if (start - due > stepEvery) {
      const behind = Math.floor((start - due) / stepEvery);
      stats.skippedTicks += behind;
      due += behind * stepEvery;
    }
    if (stats.stepMs.length > 100_000) stats.stepMs.splice(0, 50_000);
    if (stats.cpuMs.length > 100_000) stats.cpuMs.splice(0, 50_000);
    if (stats.lateMs.length > 100_000) stats.lateMs.splice(0, 50_000);
    timer = setTimeout(loop, Math.max(0, due - performance.now()));
  };
  timer = setTimeout(loop, stepEvery);

  return {
    port: (wss.address() as AddressInfo).port,
    zone, ledger, stats,
    close: () => new Promise((done) => {
      clearTimeout(timer);
      for (const ws of wss.clients) ws.terminate();
      wss.close(() => done());
    }),
  };
}
