import { configFromEnv } from './config.ts';
import { startServer } from './server.ts';

const config = configFromEnv(process.env);
const server = await startServer(config);
console.log(`Test zone on ws://127.0.0.1:${server.port}, up to ${config.playersPerZone} players. This computer only.`);

// Numbers for tools/load.ts. Reaches only the process that started this one, never a player.
process.on('message', (question) => {
  if (question === 'reset') {
    server.stats.stepMs.length = server.stats.cpuMs.length = server.stats.lateMs.length = server.stats.skippedTicks = 0;
    process.send?.({ cpu: process.cpuUsage(), at: performance.now() });
  }
  if (question === 'report') {
    process.send?.({
      ...server.stats,
      cpu: process.cpuUsage(),
      at: performance.now(),
      memory: process.memoryUsage(),
      players: server.zone.size,
      problems: server.ledger.audit(),
      ended: [...server.ledger.runs.values()].map((r) => r.outcome).filter((o) => o !== 'active'),
      credited: server.ledger.history.filter((h) => h.event === 'credited').length,
    });
  }
});
if (process.send) process.send({ port: server.port });
