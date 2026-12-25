import { DarkZoneServer } from './wsServer.js';

async function main(): Promise<void> {
  const server = new DarkZoneServer();

  // Seed a few sample ground loot items for manual local testing.
  server.zone.spawnWorldLoot({ itemType: 'iron_ore', quantity: 3, x: -10, z: -10 });
  server.zone.spawnWorldLoot({ itemType: 'iron_ore', quantity: 2, x: 12, z: 8 });
  server.zone.spawnWorldLoot({
    itemType: 'blade_blueprint',
    quantity: 1,
    usesLeft: 2,
    x: 0,
    z: 16,
  });

  const addr = await server.start();
  console.log(
    `CCR Dark Zone local test server listening on ${addr.url} ` +
      `(maxPlayers=${server.zone.config.maxPlayers}, tickRate=${server.zone.config.tickRate}Hz)`,
  );

  const shutdown = async () => {
    await server.stop();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start local test server:', err);
  process.exit(1);
});
