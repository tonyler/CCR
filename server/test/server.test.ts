import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { configFromEnv, DEFAULTS } from '../src/config.ts';
import { startServer, type RunningServer } from '../src/server.ts';

let server: RunningServer;
before(async () => {
  server = await startServer(
    { ...DEFAULTS, port: 0, loot: 0, extractSeconds: 0.5, disconnectGraceSeconds: 2 },
    { size: 120, bushes: [], exits: [{ x: 0, z: 0 }], spawns: [{ x: 0, z: 0 }] },
  );
});
after(() => server.close());

class Client {
  ws: WebSocket;
  got: any[] = [];
  closed: Promise<number>;
  private wake = (): void => {};
  constructor(options = {}) {
    this.ws = new WebSocket(`ws://127.0.0.1:${server.port}`, options);
    this.closed = new Promise((r) => this.ws.on('close', r));
    this.ws.on('error', () => {});
    this.ws.on('message', (d) => { this.got.push(JSON.parse(d.toString())); this.wake(); });
  }
  send(m: unknown): void { this.ws.send(typeof m === 'string' || Buffer.isBuffer(m) ? m : JSON.stringify(m)); }
  /** Waits for a message of this kind and removes it. */
  async next(t: string, where: (m: any) => boolean = () => true): Promise<any> {
    const until = Date.now() + 5000;
    for (;;) {
      const i = this.got.findIndex((m) => m.t === t && where(m));
      if (i >= 0) return this.got.splice(i, 1)[0];
      if (Date.now() > until) throw new Error(`no "${t}" message`);
      await new Promise<void>((r) => { this.wake = r; setTimeout(r, 100); });
    }
  }
  async hello(token?: string): Promise<any> {
    if (this.ws.readyState !== WebSocket.OPEN) await new Promise((r) => this.ws.once('open', r));
    this.send({ t: 'hello', token });
    return this.next('welcome');
  }
}

/** The server-side account of the player holding this sword. */
const accountOf = (welcome: any): string => server.ledger.items.get(welcome.inventory.items[0].id)!.owner!;

test('enter, pick up, leave, and get the loot once after repeated requests', async () => {
  const c = new Client();
  const w = await c.hello();
  c.send({ t: 'enter' });
  await c.next('entered');
  const ore = server.zone.placeLoot('ore', { x: 0, z: 0 });
  const seen = await c.next('world', (m) => m.items);
  assert.equal(seen.items[0][0], ore);
  for (let i = 0; i < 3; i++) c.send({ t: 'pickup', item: ore });
  await c.next('got');
  for (let i = 0; i < 10; i++) c.send({ t: 'extract' });
  const ended = await c.next('ended');
  assert.equal(ended.outcome, 'extracted');
  assert.equal(ended.inventory.items.length, 2);
  for (let i = 0; i < 5; i++) c.send({ t: 'extract' });
  const no = await c.next('no', (m) => m.why === 'already_resolved');
  assert.equal(no.run, ended.run);
  assert.equal(server.ledger.inventory(accountOf(w)).items.length, 2);
  assert.deepEqual(server.ledger.audit(), []);
  c.ws.close();
});

test('connection lost while leaving: loot is credited once and shown on return', async () => {
  const c = new Client();
  const { token } = await c.hello();
  c.send({ t: 'enter' });
  await c.next('entered');
  const ore = server.zone.placeLoot('ore', { x: 0, z: 0 });
  c.send({ t: 'pickup', item: ore });
  await c.next('got');
  c.send({ t: 'extract' });
  await c.next('leaving');
  c.ws.terminate();
  await new Promise((r) => setTimeout(r, 800));
  const again = new Client();
  const w = await again.hello(token);
  assert.equal(w.lastRun.outcome, 'extracted');
  assert.equal(w.inventory.items.filter((i: any) => i.id === ore).length, 1);
  again.send({ t: 'extract' });
  await again.next('no', (m) => m.why === 'already_resolved');
  assert.equal(server.ledger.history.filter((h) => h.event === 'credited' && h.item === ore).length, 1);
  assert.deepEqual(server.ledger.audit(), []);
  again.ws.close();
});

test('a second connection takes over, and the old one closing does not remove the player', async () => {
  const a = new Client();
  const w = await a.hello();
  a.send({ t: 'enter' });
  const first = await a.next('entered');
  const b = new Client();
  await b.hello(w.token);
  const second = await b.next('entered');
  assert.equal(second.run, first.run, 'the same run goes on');
  assert.equal(await a.closed, 1000);
  await new Promise((r) => setTimeout(r, 2300)); // longer than the grace time
  assert.ok(server.zone.has(accountOf(w)));
  b.ws.close();
});

test('friends enter together with a code; a fifth is refused', async () => {
  const c = Array.from({ length: 5 }, () => new Client());
  const welcomes = await Promise.all(c.map((x) => x.hello()));
  c[0]!.send({ t: 'group' });
  const { code } = await c[0]!.next('group');
  for (const x of c.slice(1, 4)) { x.send({ t: 'join', code }); await x.next('group'); }
  c[4]!.send({ t: 'join', code });
  assert.equal((await c[4]!.next('no')).why, 'group_full');
  c[1]!.send({ t: 'enter' });
  assert.equal((await c[1]!.next('no')).why, 'not_group_leader');
  c[0]!.send({ t: 'enter' });
  await Promise.all(c.slice(0, 4).map((x) => x.next('entered')));
  assert.equal(server.zone.has(accountOf(welcomes[4])), false);
  c[0]!.send({ t: 'equip', item: welcomes[0].inventory.items[0].id });
  assert.equal((await c[0]!.next('no')).why, 'loadout_locked');
  for (const x of c) x.ws.close();
});

test('nonsense, forged fields and floods do not disturb the others', async () => {
  const honest = new Client();
  const hw = await honest.hello();
  honest.send({ t: 'enter' });
  await honest.next('entered');

  const bad = new Client();
  const bw = await bad.hello();
  const junk = ['', '{', '[]', 'null', '7', '{"t":"move"}', '{"t":"move","x":"1","z":0}', '{"t":"move","x":1e999,"z":0}',
    '{"t":"__proto__"}', '{"t":"constructor"}', '{"t":"pickup","item":{}}', '{"t":"teleport","x":1}', Buffer.from([1, 2, 3])];
  for (const j of junk) bad.send(j);
  for (let i = 0; i < junk.length; i++) assert.equal((await bad.next('no')).why, 'bad_message');
  bad.send({ t: 'enter' });
  await bad.next('entered');
  bad.send({ t: 'move', x: 0, z: 0, position: { x: 50 }, damage: 9999, player: accountOf(hw), dt: 100 });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(server.zone.peek(accountOf(bw))!.x, 0);
  assert.equal(server.zone.peek(accountOf(hw))!.hp, 120);
  for (let i = 0; i < 2000; i++) bad.send({ t: 'attack' });
  assert.equal(await bad.closed, 1008);

  const big = new Client();
  await big.hello();
  big.send('x'.repeat(100_000));
  assert.equal(await big.closed, 1009);

  honest.got.length = 0;
  await honest.next('world');
  honest.ws.close();
});

test('other web pages, unknown tokens and bad settings are refused', async () => {
  assert.equal(await new Client({ origin: 'https://example.com' }).closed, 1006);
  const c = new Client();
  await assert.rejects(Promise.race([c.hello('made-up'), c.closed.then((code) => { throw new Error(String(code)); })]), /1008/);
  assert.throws(() => configFromEnv({ PLAYERS_PER_ZONE: 'many' }));
  assert.equal(configFromEnv({ PLAYERS_PER_ZONE: '40' }).playersPerZone, 40);
});
