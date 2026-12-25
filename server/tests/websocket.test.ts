import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WebSocket } from 'ws';
import { InventoryStore } from '../src/inventory.js';
import { ServerMessage } from '../src/protocol.js';
import { DarkZoneServer } from '../src/wsServer.js';

class TestClient {
  readonly ws: WebSocket;
  readonly messages: ServerMessage[] = [];
  readonly rawPayloads: string[] = [];
  private readonly waiters: ((msg: ServerMessage) => void)[] = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on('message', (data) => {
      const raw = typeof data === 'string' ? data : data.toString('utf8');
      this.rawPayloads.push(raw);
      const msg = JSON.parse(raw) as ServerMessage;
      this.messages.push(msg);
      const pending = this.waiters.splice(0, this.waiters.length);
      for (const resolve of pending) resolve(msg);
    });
  }

  static async connect(url: string): Promise<TestClient> {
    const ws = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });
    return new TestClient(ws);
  }

  send(payload: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(payload));
  }

  async waitFor<T extends ServerMessage>(
    predicate: (msg: ServerMessage) => msg is T,
    timeoutMs = 5000,
  ): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const existing = this.messages.find(predicate);
      if (existing) return existing;

      const remaining = Math.max(1, deadline - Date.now());
      const next = await new Promise<ServerMessage | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), remaining);
        this.waiters.push((msg) => {
          clearTimeout(timer);
          resolve(msg);
        });
      });
      if (!next) break;
      if (predicate(next)) return next;
    }
    throw new Error(
      `Timed out waiting for matching WebSocket server message (received: ${this.messages.map((m) => m.type).join(', ')})`,
    );
  }

  async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

describe('Live localhost WebSocket server integration', () => {
  it('refuses non-localhost bind hosts', () => {
    assert.throws(() => new DarkZoneServer({ host: '0.0.0.0', port: 0 }));
  });

  it('hides player in a bush on the raw WebSocket wire', async () => {
    const server = new DarkZoneServer({
      host: '127.0.0.1',
      port: 0,
      tickRate: 20,
      bushes: [{ id: 'bush-wire', x: 10, z: 0, radius: 4 }],
      groupSpawns: [{ x: 10, z: 0 }],
      soloSpawns: [{ x: 25, z: 0 }],
    });

    const { url } = await server.start();
    const hider = await TestClient.connect(url);
    const watcher = await TestClient.connect(url);

    try {
      hider.send({ type: 'join', playerId: 'bush-hider', groupCode: 'g1' });
      watcher.send({ type: 'join', playerId: 'wire-watcher' });

      await hider.waitFor((m): m is Extract<ServerMessage, { type: 'joined' }> => m.type === 'joined');
      await watcher.waitFor((m): m is Extract<ServerMessage, { type: 'joined' }> => m.type === 'joined');

      // Wait for at least 5 snapshots to arrive on the wire.
      await watcher.waitFor(
        (m): m is Extract<ServerMessage, { type: 'snapshot' }> =>
          m.type === 'snapshot' && m.tick >= 5,
      );

      for (const raw of watcher.rawPayloads) {
        assert.equal(
          raw.includes('bush-hider'),
          false,
          `Wire payload leaked hidden player: ${raw}`,
        );
      }
    } finally {
      await hider.close();
      await watcher.close();
      await server.stop();
    }
  });

  it('credits extracted loot strictly once across lost connection, reconnect, and duplicate confirms', async () => {
    const inv = new InventoryStore();
    inv.grantItem('escaper', { id: 'starter-blade', type: 'sword', durability: 100 });

    const server = new DarkZoneServer(
      {
        host: '127.0.0.1',
        port: 0,
        tickRate: 20,
        extractionDurationSec: 0.4,
        disconnectGraceSec: 5,
        exits: [{ id: 'exit-ws', x: 0, z: 0, radius: 5 }],
        soloSpawns: [{ x: 0, z: 0 }],
      },
      inv,
    );

    const loot = server.zone.spawnWorldLoot({
      itemType: 'ore',
      quantity: 3,
      x: 0.5,
      z: 0,
    });

    const { url } = await server.start();
    const client1 = await TestClient.connect(url);
    let client2: TestClient | null = null;

    try {
      client1.send({
        type: 'join',
        playerId: 'escaper',
        loadoutIds: ['starter-blade'],
      });
      const joined = await client1.waitFor(
        (m): m is Extract<ServerMessage, { type: 'joined' }> => m.type === 'joined',
      );

      client1.send({ type: 'pickup', lootId: loot.id });
      await client1.waitFor(
        (m): m is Extract<ServerMessage, { type: 'pickupOk' }> => m.type === 'pickupOk',
      );

      // Start extraction and immediately drop the WebSocket connection mid-channel.
      client1.send({ type: 'extract', action: 'start' });
      await client1.waitFor(
        (m): m is Extract<ServerMessage, { type: 'extractionStarted' }> =>
          m.type === 'extractionStarted',
      );
      await client1.close();

      // Wait long enough for server-side extraction channel (0.4s) to complete while disconnected.
      await new Promise((r) => setTimeout(r, 650));

      // Reconnect with the same reconnectToken and also spam duplicate confirm requests.
      client2 = await TestClient.connect(url);
      client2.send({
        type: 'join',
        playerId: 'escaper',
        reconnectToken: joined.reconnectToken,
      });

      const resolved = await client2.waitFor(
        (m): m is Extract<ServerMessage, { type: 'extracted' }> => m.type === 'extracted',
      );
      assert.equal(resolved.alreadyResolved, true);

      client2.send({ type: 'extract', action: 'confirm', requestId: 'dup-a' });
      client2.send({ type: 'extract', action: 'confirm', requestId: 'dup-b' });
      await new Promise((r) => setTimeout(r, 150));

      assert.equal(inv.getTotalQuantity('escaper', 'ore'), 3);
      assert.equal(inv.getItem('starter-blade')!.reservedBy, null);
    } finally {
      await client1.close();
      if (client2) await client2.close();
      await server.stop();
    }
  });

  it('enforces per-client message rate limit cleanly without crashing', async () => {
    const server = new DarkZoneServer({
      host: '127.0.0.1',
      port: 0,
      tickRate: 20,
      maxMessagesPerSec: 10,
    });
    const { url } = await server.start();
    const flooder = await TestClient.connect(url);

    try {
      flooder.send({ type: 'join', playerId: 'flooder' });
      await flooder.waitFor(
        (m): m is Extract<ServerMessage, { type: 'joined' }> => m.type === 'joined',
      );

      for (let i = 0; i < 20; i++) {
        flooder.send({ type: 'move', dirX: 1, dirZ: 0 });
      }
      const err = await flooder.waitFor(
        (m): m is Extract<ServerMessage, { type: 'error' }> =>
          m.type === 'error' && m.code === 'RATE_LIMITED',
      );
      assert.equal(err.code, 'RATE_LIMITED');
    } finally {
      await flooder.close();
      await server.stop();
    }
  });
});
