import { fork } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';
import { ServerMessage } from '../src/protocol.js';
import { DarkZoneServer, ServerMetrics } from '../src/wsServer.js';
import { ZoneStats } from '../src/zone.js';

interface WorkerReport {
  metrics: ServerMetrics;
  zoneStats: ZoneStats;
  durationSec: number;
  memoryMiB: {
    rssStart: number;
    rssAvg: number;
    rssPeak: number;
    heapUsedStart: number;
    heapUsedAvg: number;
    heapUsedPeak: number;
  };
}

interface WorkerStartMsg {
  kind: 'ready';
  url: string;
}

interface WorkerReportMsg {
  kind: 'report';
  report: WorkerReport;
}

type ParentToWorker =
  | { kind: 'start'; maxPlayers: number; tickRate: number }
  | { kind: 'beginWindow' }
  | { kind: 'stop' };

type WorkerToParent = WorkerStartMsg | WorkerReportMsg;

/**
 * Runs the DarkZoneServer inside an isolated child process so server memory
 * (RSS/heap) and fixed-step CPU timings are never polluted by simulated clients.
 */
async function runServerWorker(): Promise<void> {
  let server: DarkZoneServer | null = null;
  let lootTimer: NodeJS.Timeout | null = null;
  let memTimer: NodeJS.Timeout | null = null;
  let windowStartMs = 0;
  const rssSamples: number[] = [];
  const heapSamples: number[] = [];

  const sampleMemory = () => {
    const m = process.memoryUsage();
    rssSamples.push(m.rss / (1024 * 1024));
    heapSamples.push(m.heapUsed / (1024 * 1024));
  };

  process.on('message', async (msg: ParentToWorker) => {
    if (msg.kind === 'start') {
      server = new DarkZoneServer({
        host: '127.0.0.1',
        port: 0,
        maxPlayers: msg.maxPlayers,
        tickRate: msg.tickRate,
        extractionDurationSec: 3.0,
      });

      const refillLoot = () => {
        if (!server) return;
        const current = server.zone.getAllWorldLoot().length;
        for (let i = current; i < 24; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 8 + Math.random() * 62;
          server.zone.spawnWorldLoot({
            itemType: i % 5 === 0 ? 'blueprint' : 'ore',
            quantity: i % 5 === 0 ? 1 : 2,
            usesLeft: i % 5 === 0 ? 2 : null,
            x: Math.cos(angle) * dist,
            z: Math.sin(angle) * dist,
          });
        }
      };
      refillLoot();

      const addr = await server.start();
      lootTimer = setInterval(refillLoot, 2000);
      process.send!({ kind: 'ready', url: addr.url } satisfies WorkerToParent);
    } else if (msg.kind === 'beginWindow') {
      if (!server) return;
      server.resetMetrics();
      rssSamples.length = 0;
      heapSamples.length = 0;
      sampleMemory();
      memTimer = setInterval(sampleMemory, 1000);
      windowStartMs = Date.now();
    } else if (msg.kind === 'stop') {
      if (lootTimer) clearInterval(lootTimer);
      if (memTimer) clearInterval(memTimer);
      sampleMemory();
      const durationSec = Math.max(0.001, (Date.now() - windowStartMs) / 1000);
      const metrics = server!.getMetrics();
      const zoneStats = { ...server!.zone.stats };
      await server!.stop();

      const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
      const report: WorkerReport = {
        metrics,
        zoneStats,
        durationSec,
        memoryMiB: {
          rssStart: rssSamples[0] ?? 0,
          rssAvg: avg(rssSamples),
          rssPeak: Math.max(...rssSamples, 0),
          heapUsedStart: heapSamples[0] ?? 0,
          heapUsedAvg: avg(heapSamples),
          heapUsedPeak: Math.max(...heapSamples, 0),
        },
      };
      process.send!({ kind: 'report', report } satisfies WorkerToParent);
      process.exit(0);
    }
  });
}

class SimulatedBot {
  readonly id: string;
  readonly groupCode?: string;
  private ws!: WebSocket;
  private alive = false;
  private x = 0;
  private z = 0;
  private haulCount = 0;
  private extracting = false;
  private targetAngle = Math.random() * Math.PI * 2;
  private knownLoot: { id: string; x: number; z: number }[] = [];
  private nearestLoot: { id: string; x: number; z: number } | null = null;
  private nearestPlayer: { x: number; z: number } | null = null;
  private bushes: { x: number; z: number; radius: number }[] = [];
  private exits: { x: number; z: number; radius: number }[] = [];
  private behaviorTick = 0;
  private stopping = false;

  constructor(id: string, groupCode?: string) {
    this.id = id;
    this.groupCode = groupCode;
  }

  async connect(url: string): Promise<void> {
    this.ws = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });

    const joinedReady = new Promise<void>((resolve) => {
      this.ws.on('message', (data) => {
        const raw = typeof data === 'string' ? data : data.toString('utf8');
        const msg = JSON.parse(raw) as ServerMessage;
        if (msg.type === 'joined') {
          this.alive = true;
          this.x = msg.spawn.x;
          this.z = msg.spawn.z;
          this.bushes = msg.bushes;
          this.exits = msg.exits;
          this.extracting = false;
          this.haulCount = 0;
          resolve();
        } else if (msg.type === 'snapshot') {
          this.x = msg.self.x;
          this.z = msg.self.z;
          this.alive = msg.self.alive;
          this.haulCount = msg.self.haulCount;
          this.extracting = msg.self.extractingExitId !== null;

          if (msg.loot) {
            this.knownLoot = msg.loot.map((item) => ({ id: item.id, x: item.x, z: item.z }));
          }

          let bestLoot: { id: string; x: number; z: number } | null = null;
          let bestLootDist = Infinity;
          for (const item of this.knownLoot) {
            const d = Math.hypot(item.x - this.x, item.z - this.z);
            if (d < bestLootDist) {
              bestLootDist = d;
              bestLoot = item;
            }
          }
          this.nearestLoot = bestLoot;

          let bestPlayer: { x: number; z: number } | null = null;
          let bestPlayerDist = Infinity;
          for (const other of msg.players) {
            const d = Math.hypot(other.x - this.x, other.z - this.z);
            if (d < bestPlayerDist) {
              bestPlayerDist = d;
              bestPlayer = { x: other.x, z: other.z };
            }
          }
          this.nearestPlayer = bestPlayer;
        } else if (msg.type === 'death' && msg.playerId === this.id) {
          this.alive = false;
          this.rejoinSoon();
        } else if (msg.type === 'extracted') {
          this.alive = false;
          this.rejoinSoon();
        }
      });
    });

    this.send({ type: 'join', playerId: this.id, groupCode: this.groupCode });
    await joinedReady;
  }

  act(): void {
    if (this.stopping || !this.alive || this.ws.readyState !== WebSocket.OPEN) return;
    this.behaviorTick++;

    // If holding loot, head toward nearest exit and extract.
    if (this.haulCount > 0 && this.exits.length > 0) {
      let bestExit = this.exits[0];
      let bestDist = Infinity;
      for (const exit of this.exits) {
        const d = Math.hypot(exit.x - this.x, exit.z - this.z);
        if (d < bestDist) {
          bestDist = d;
          bestExit = exit;
        }
      }
      if (bestDist <= bestExit.radius - 0.8) {
        this.send({ type: 'move', dirX: 0, dirZ: 0 });
        if (!this.extracting) {
          this.send({ type: 'extract', action: 'start' });
        }
        return;
      }
      this.send({
        type: 'move',
        dirX: bestExit.x - this.x,
        dirZ: bestExit.z - this.z,
        sprint: true,
      });
      return;
    }

    // Opportunistic melee attack if another visible player is close.
    if (this.nearestPlayer) {
      const dx = this.nearestPlayer.x - this.x;
      const dz = this.nearestPlayer.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d <= 2.6 && this.behaviorTick % 4 === 0) {
        this.send({ type: 'attack', dirX: dx, dirZ: dz });
        return;
      }
    }

    // Pick up nearby loot or walk toward it.
    if (this.nearestLoot) {
      const dx = this.nearestLoot.x - this.x;
      const dz = this.nearestLoot.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d <= 2.2) {
        this.send({ type: 'pickup', lootId: this.nearestLoot.id });
        return;
      }
      if (d < 32) {
        this.send({ type: 'move', dirX: dx, dirZ: dz, sprint: this.behaviorTick % 5 < 2 });
        return;
      }
    }

    // Periodically dive into a bush or roll while roaming.
    if (this.behaviorTick % 19 === 0) {
      this.send({ type: 'roll', dirX: Math.cos(this.targetAngle), dirZ: Math.sin(this.targetAngle) });
      return;
    }
    if (this.behaviorTick % 15 === 0) {
      if (this.bushes.length > 0 && Math.random() < 0.35) {
        const bush = this.bushes[Math.floor(Math.random() * this.bushes.length)];
        this.targetAngle = Math.atan2(bush.z - this.z, bush.x - this.x);
      } else {
        this.targetAngle = Math.random() * Math.PI * 2;
      }
    }
    this.send({
      type: 'move',
      dirX: Math.cos(this.targetAngle),
      dirZ: Math.sin(this.targetAngle),
      sprint: this.behaviorTick % 6 === 0,
    });
  }

  private rejoinSoon(): void {
    if (this.stopping) return;
    setTimeout(() => {
      if (!this.stopping && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'join', playerId: this.id, groupCode: this.groupCode });
      }
    }, 150);
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  async close(): Promise<void> {
    this.stopping = true;
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

async function runScenario(playerCount: number, durationSec: number, tickRate: number): Promise<WorkerReport> {
  const scriptPath = fileURLToPath(import.meta.url);
  const worker = fork(scriptPath, ['--worker'], { stdio: 'inherit' });

  const url = await new Promise<string>((resolve, reject) => {
    worker.once('error', reject);
    worker.on('message', (msg: WorkerToParent) => {
      if (msg.kind === 'ready') resolve(msg.url);
    });
    worker.send({ kind: 'start', maxPlayers: playerCount, tickRate } satisfies ParentToWorker);
  });

  // Create a mix of groups (up to 4) and solo players.
  const bots: SimulatedBot[] = [];
  const groupCount = Math.floor((playerCount * 0.6) / 4);
  let idx = 1;
  for (let g = 1; g <= groupCount; g++) {
    for (let m = 0; m < 4; m++) {
      bots.push(new SimulatedBot(`bot-${idx++}`, `grp-${g}`));
    }
  }
  while (bots.length < playerCount) {
    bots.push(new SimulatedBot(`bot-${idx++}`));
  }

  // Connect all simulated clients.
  await Promise.all(bots.map((bot) => bot.connect(url)));

  // Warmup briefly, then reset server metrics for a clean steady-state measurement window.
  await new Promise((r) => setTimeout(r, 1000));
  worker.send({ kind: 'beginWindow' } satisfies ParentToWorker);

  // Each bot sends intents at ~10 Hz (every 100ms).
  const actionTimer = setInterval(() => {
    for (const bot of bots) bot.act();
  }, 100);

  await new Promise((r) => setTimeout(r, durationSec * 1000));
  clearInterval(actionTimer);

  const reportPromise = new Promise<WorkerReport>((resolve) => {
    worker.on('message', (msg: WorkerToParent) => {
      if (msg.kind === 'report') resolve(msg.report);
    });
  });

  worker.send({ kind: 'stop' } satisfies ParentToWorker);
  const report = await reportPromise;
  await Promise.all(bots.map((bot) => bot.close()));
  return report;
}

function formatReport(playerCount: number, tickRate: number, report: WorkerReport): void {
  const { metrics, zoneStats, durationSec, memoryMiB } = report;
  const outBytesPerPlayerSec = metrics.outboundBytes / playerCount / durationSec;
  const inBytesPerPlayerSec = metrics.inboundBytes / playerCount / durationSec;
  const totalBytesPerPlayerSec = outBytesPerPlayerSec + inBytesPerPlayerSec;
  const stepBudgetMs = 1000 / tickRate;

  console.log(`\n=== ${playerCount} Simulated Players (${durationSec.toFixed(1)}s @ ${tickRate} Hz, budget ${stepBudgetMs.toFixed(1)} ms) ===`);
  console.log(
    `Ticks: ${metrics.ticks} (missed: ${metrics.missedTicks}) | Active at end: ${metrics.activePlayers}`,
  );
  console.log(
    `Server step time (ms): avg=${metrics.stepTimeMs.avg.toFixed(3)}, p50=${metrics.stepTimeMs.p50.toFixed(3)}, ` +
      `p95=${metrics.stepTimeMs.p95.toFixed(3)}, p99=${metrics.stepTimeMs.p99.toFixed(3)}, max=${metrics.stepTimeMs.max.toFixed(3)}`,
  );
  console.log(
    `Server memory (MiB): RSS start=${memoryMiB.rssStart.toFixed(1)}, avg=${memoryMiB.rssAvg.toFixed(1)}, peak=${memoryMiB.rssPeak.toFixed(1)} | ` +
      `HeapUsed start=${memoryMiB.heapUsedStart.toFixed(1)}, avg=${memoryMiB.heapUsedAvg.toFixed(1)}, peak=${memoryMiB.heapUsedPeak.toFixed(1)}`,
  );
  console.log(
    `Data per player/sec: out=${(outBytesPerPlayerSec / 1024).toFixed(2)} KiB/s (${Math.round(outBytesPerPlayerSec)} B/s), ` +
      `in=${(inBytesPerPlayerSec / 1024).toFixed(2)} KiB/s (${Math.round(inBytesPerPlayerSec)} B/s), ` +
      `total=${(totalBytesPerPlayerSec / 1024).toFixed(2)} KiB/s`,
  );
  console.log(
    `Activity: hits=${zoneStats.totalHits}, deaths=${zoneStats.totalDeaths}, pickups=${zoneStats.totalPickups}, ` +
      `extractions=${zoneStats.totalExtractions}, rolls=${zoneStats.totalRolls}, bushRustles=${zoneStats.totalBushRustles}`,
  );
}

async function main(): Promise<void> {
  if (process.argv.includes('--worker')) {
    await runServerWorker();
    return;
  }

  const durationSec = Number(process.env.BENCH_SECONDS ?? 60);
  const tickRate = Number(process.env.BENCH_TICK_RATE ?? 20);
  const countsArg = process.env.BENCH_PLAYERS ?? '20,40';
  const counts = countsArg
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  const cpus = os.cpus();
  console.log('Machine:');
  console.log(`  CPU: ${cpus[0]?.model ?? 'unknown'} (${cpus.length} cores)`);
  console.log(`  RAM: ${(os.totalmem() / (1024 ** 3)).toFixed(2)} GiB`);
  console.log(`  OS: ${os.type()} ${os.release()} (${os.arch()})`);
  console.log(`  Node.js: ${process.version}`);
  console.log(`  Host loadavg (1m/5m/15m): ${os.loadavg().map((v) => v.toFixed(2)).join(' / ')}`);

  for (const count of counts) {
    const report = await runScenario(count, durationSec, tickRate);
    formatReport(count, tickRate, report);
  }
}

main().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
