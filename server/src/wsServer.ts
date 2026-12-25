import { AddressInfo } from 'node:net';
import { WebSocket, WebSocketServer } from 'ws';
import { CombatRules, PLACEHOLDER_COMBAT_RULES } from './combatPlaceholder.js';
import { ZoneConfig } from './config.js';
import { InventoryStore } from './inventory.js';
import { ServerMessage, parseClientMessage } from './protocol.js';
import { Zone } from './zone.js';

interface ClientSession {
  socket: WebSocket;
  playerId: string | null;
  msgWindowStartMs: number;
  msgCountInWindow: number;
}

export interface ServerMetrics {
  ticks: number;
  missedTicks: number;
  stepTimeMs: {
    avg: number;
    p50: number;
    p95: number;
    p99: number;
    max: number;
  };
  inboundBytes: number;
  outboundBytes: number;
  inboundMessages: number;
  outboundMessages: number;
  connectedClients: number;
  activePlayers: number;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * Localhost-only WebSocket server driving a fixed-step Dark Zone simulation.
 */
export class DarkZoneServer {
  readonly zone: Zone;
  private wss: WebSocketServer | null = null;
  private readonly sessions = new Map<WebSocket, ClientSession>();
  private readonly socketByPlayerId = new Map<string, WebSocket>();
  private loopTimer: NodeJS.Timeout | null = null;
  private nextTickNs = 0n;
  private running = false;

  private readonly stepTimesMs: number[] = [];
  private ticks = 0;
  private missedTicks = 0;
  private inboundBytes = 0;
  private outboundBytes = 0;
  private inboundMessages = 0;
  private outboundMessages = 0;

  constructor(
    configOverrides: Partial<ZoneConfig> = {},
    inventory = new InventoryStore(),
    rules: CombatRules = PLACEHOLDER_COMBAT_RULES,
  ) {
    this.zone = new Zone(configOverrides, inventory, rules);
    if (!LOOPBACK_HOSTS.has(this.zone.config.host)) {
      throw new Error(
        `Local test server only binds localhost (received host '${this.zone.config.host}').`,
      );
    }
  }

  async start(): Promise<{ host: string; port: number; url: string }> {
    if (this.running) {
      return this.getAddress();
    }

    const { host, port, maxMessageBytes } = this.zone.config;

    await new Promise<void>((resolve, reject) => {
      const wss = new WebSocketServer({
        host,
        port,
        maxPayload: maxMessageBytes,
      });
      this.wss = wss;

      wss.once('listening', () => {
        wss.removeListener('error', reject);
        resolve();
      });
      wss.once('error', reject);

      wss.on('connection', (socket) => this.handleConnection(socket));
    });

    this.running = true;
    const stepIntervalNs = BigInt(Math.round(1_000_000_000 / this.zone.config.tickRate));
    this.nextTickNs = process.hrtime.bigint() + stepIntervalNs;

    // Schedule fixed-step loop with high-resolution monotonic clock.
    const pollMs = Math.max(1, Math.floor(1000 / this.zone.config.tickRate / 4));
    this.loopTimer = setInterval(() => {
      if (!this.running) return;
      const nowNs = process.hrtime.bigint();
      let stepsThisWake = 0;
      while (nowNs >= this.nextTickNs && stepsThisWake < 5) {
        this.runSingleStep();
        this.nextTickNs += stepIntervalNs;
        stepsThisWake++;
      }
      // If we fell behind by more than 5 steps, resync to avoid spiral of death.
      if (nowNs >= this.nextTickNs) {
        const skipped = Number((nowNs - this.nextTickNs) / stepIntervalNs);
        this.missedTicks += Math.max(1, skipped);
        this.nextTickNs = nowNs + stepIntervalNs;
      }
    }, pollMs);

    return this.getAddress();
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }

    for (const socket of this.sessions.keys()) {
      try {
        socket.terminate();
      } catch {
        // Ignore close races during shutdown.
      }
    }
    this.sessions.clear();
    this.socketByPlayerId.clear();

    if (this.wss) {
      const wss = this.wss;
      this.wss = null;
      await new Promise<void>((resolve) => wss.close(() => resolve()));
    }
  }

  getAddress(): { host: string; port: number; url: string } {
    if (!this.wss) {
      throw new Error('Server is not started');
    }
    const addr = this.wss.address() as AddressInfo;
    return {
      host: addr.address,
      port: addr.port,
      url: `ws://${addr.address}:${addr.port}`,
    };
  }

  resetMetrics(): void {
    this.stepTimesMs.length = 0;
    this.ticks = 0;
    this.missedTicks = 0;
    this.inboundBytes = 0;
    this.outboundBytes = 0;
    this.inboundMessages = 0;
    this.outboundMessages = 0;
  }

  getMetrics(): ServerMetrics {
    const sorted = [...this.stepTimesMs].sort((a, b) => a - b);
    const count = sorted.length;
    const sum = sorted.reduce((acc, v) => acc + v, 0);

    return {
      ticks: this.ticks,
      missedTicks: this.missedTicks,
      stepTimeMs: {
        avg: count > 0 ? sum / count : 0,
        p50: percentile(sorted, 0.5),
        p95: percentile(sorted, 0.95),
        p99: percentile(sorted, 0.99),
        max: count > 0 ? sorted[count - 1] : 0,
      },
      inboundBytes: this.inboundBytes,
      outboundBytes: this.outboundBytes,
      inboundMessages: this.inboundMessages,
      outboundMessages: this.outboundMessages,
      connectedClients: this.sessions.size,
      activePlayers: this.zone.getActivePlayerCount(),
    };
  }

  private runSingleStep(): void {
    const startNs = process.hrtime.bigint();
    const result = this.zone.step(true);

    for (const event of result.events) {
      const serialized = JSON.stringify(event.message);
      const byteLen = Buffer.byteLength(serialized, 'utf8');
      for (const playerId of event.recipientIds) {
        this.sendSerializedToPlayer(playerId, serialized, byteLen);
      }
    }

    for (const [playerId, serialized] of result.serializedSnapshots.entries()) {
      const byteLen = Buffer.byteLength(serialized, 'utf8');
      this.sendSerializedToPlayer(playerId, serialized, byteLen);
    }

    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    this.stepTimesMs.push(elapsedMs);
    this.ticks++;
  }

  private handleConnection(socket: WebSocket): void {
    const session: ClientSession = {
      socket,
      playerId: null,
      msgWindowStartMs: Date.now(),
      msgCountInWindow: 0,
    };
    this.sessions.set(socket, session);

    socket.on('message', (data) => {
      const raw = typeof data === 'string' ? data : data.toString('utf8');
      const byteLen = Buffer.byteLength(raw, 'utf8');
      this.inboundBytes += byteLen;
      this.inboundMessages++;

      if (byteLen > this.zone.config.maxMessageBytes) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Message exceeds maximum allowed byte size.',
        });
        return;
      }

      // Per-client rolling 1-second rate limit.
      const now = Date.now();
      if (now - session.msgWindowStartMs >= 1000) {
        session.msgWindowStartMs = now;
        session.msgCountInWindow = 0;
      }
      session.msgCountInWindow++;
      if (session.msgCountInWindow > this.zone.config.maxMessagesPerSec) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'RATE_LIMITED',
          message: 'Too many messages per second.',
        });
        return;
      }

      const parsed = parseClientMessage(raw);
      if (!parsed.ok) {
        this.sendToSocket(socket, {
          type: 'error',
          code: parsed.code,
          message: parsed.message,
        });
        return;
      }

      const msg = parsed.message;
      if (msg.type === 'join') {
        if (session.playerId && session.playerId !== msg.playerId) {
          this.sendToSocket(socket, {
            type: 'error',
            code: 'ALREADY_JOINED',
            message: 'Connection is already bound to another playerId.',
          });
          return;
        }
        const joined = this.zone.joinPlayer({
          playerId: msg.playerId,
          groupCode: msg.groupCode,
          loadoutIds: msg.loadoutIds,
          reconnectToken: msg.reconnectToken,
        });
        if (!joined.ok) {
          this.sendToSocket(socket, {
            type: 'error',
            code: joined.code,
            message: joined.message,
          });
          return;
        }

        // Replace stale socket if reconnecting.
        const prevSocket = this.socketByPlayerId.get(msg.playerId);
        if (prevSocket && prevSocket !== socket) {
          const prevSession = this.sessions.get(prevSocket);
          if (prevSession) prevSession.playerId = null;
          try {
            prevSocket.close(1000, 'Reconnected on a new socket');
          } catch {
            // Ignore.
          }
        }

        session.playerId = msg.playerId;
        this.socketByPlayerId.set(msg.playerId, socket);
        this.sendToSocket(socket, joined.joinedMessage);
        if (joined.resolvedMessage) {
          this.sendToSocket(socket, joined.resolvedMessage);
        }
        return;
      }

      if (msg.type === 'ping') {
        this.sendToSocket(socket, {
          type: 'pong',
          clientTime: msg.clientTime,
          serverTick: this.zone.getTick(),
        });
        return;
      }

      if (!session.playerId) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'NOT_JOINED',
          message: 'Send a join message before sending gameplay intents.',
        });
        return;
      }

      const response = this.zone.handleIntent(session.playerId, msg);
      if (response) {
        this.sendToSocket(socket, response);
      }
    });

    socket.on('close', () => {
      this.sessions.delete(socket);
      if (session.playerId) {
        if (this.socketByPlayerId.get(session.playerId) === socket) {
          this.socketByPlayerId.delete(session.playerId);
          this.zone.markDisconnected(session.playerId);
        }
      }
    });

    socket.on('error', () => {
      // Handled by close event; never crash the server on a client socket error.
    });
  }

  private sendSerializedToPlayer(playerId: string, serialized: string, byteLen: number): void {
    const socket = this.socketByPlayerId.get(playerId);
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(serialized);
    this.outboundBytes += byteLen;
    this.outboundMessages++;
  }

  private sendToSocket(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState !== WebSocket.OPEN) return;
    const serialized = JSON.stringify(message);
    socket.send(serialized);
    this.outboundBytes += Buffer.byteLength(serialized, 'utf8');
    this.outboundMessages++;
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}
