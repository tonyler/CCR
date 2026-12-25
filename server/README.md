# CCR Dark Zone — Local Test Server

Localhost-only TypeScript + WebSocket server prototype proving that 20+ players can share one Dark Zone under server authority.

## Scope and limits

- Runs only on `127.0.0.1` (non-loopback bind addresses are rejected).
- No public server, deployment, database, wallet, real money, or keys.
- All combat numbers live in a single clearly marked placeholder file: [`src/combatPlaceholder.ts`](src/combatPlaceholder.ts). `CCR · Combat` will replace it once `src/rules/` is merged.
- Does not modify `src/` or `index.html`.

## Commands

```sh
cd server
npm install
npm test        # build TypeScript + run all automated tests
npm run bench   # run 60s simulated benchmarks for 20 and 40 players
npm start       # run localhost server on ws://127.0.0.1:8787
```

Environment settings (optional):

- `CCR_MAX_PLAYERS` (default `20`) — zone player capacity setting
- `CCR_MAX_GROUP_SIZE` (default `4`) — proposed max friends entering together
- `CCR_TICK_RATE` (default `20`) — fixed server simulation steps per second
- `CCR_PORT` (default `8787`) — localhost WebSocket port

## Architecture

- [`src/config.ts`](src/config.ts): configurable zone limits, exits, bushes, and spawn points (group spawns + solo spawns away from groups).
- [`src/combatPlaceholder.ts`](src/combatPlaceholder.ts): isolated placeholder combat values and simple hit evaluation (friendly fire always on).
- [`src/protocol.ts`](src/protocol.ts): intent-only client protocol (`join`, `move`, `attack`, `roll`, `pickup`, `equip`, `extract`, `ping`) with strict validation that rejects state-spoofing fields.
- [`src/inventory.ts`](src/inventory.ts): in-memory authoritative item/run/trade records matching `plan/roster.md`, atomic entry-gear reservations, idempotent extraction settlement, and append-only audit ledger (plain test Gold only).
- [`src/zone.ts`](src/zone.ts): fixed-step authoritative simulation, bush stealth (hidden players' positions are never included in other players' snapshots), corpse haul drops, extraction channeling, and disconnect recovery.
- [`src/wsServer.ts`](src/wsServer.ts): localhost WebSocket transport, per-client rate limiting, payload cap, fixed-step loop, and step/bandwidth telemetry.
