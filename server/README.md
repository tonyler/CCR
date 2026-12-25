# Dark Zone test server

A small server for one shared zone. It runs on your own computer only and keeps everything in memory: stopping it forgets all players and items. It is not connected to the game yet.

```sh
cd server
npm install
npm start                       # ws://127.0.0.1:8787
npm test
npm run check                   # types
npm run load -- 20 60           # 20 simulated players for 60 seconds
npm run load -- 40 60 crowd     # 40 who all see each other, the worst case
```

Needs Node.js 22.18 or later, which runs TypeScript directly. `PORT`, `PLAYERS_PER_ZONE` and `VIEW_RADIUS` can be set from outside, for example `PLAYERS_PER_ZONE=40 npm start`.

## Files

| File | What it does |
| --- | --- |
| `src/config.ts` | Zone settings, including the proposed answers to open questions |
| `src/test-values.ts` | Fighting numbers. **Test values**, to be replaced by `src/rules/` |
| `src/protocol.ts` | What a device may say, and the check of every message |
| `src/zone.ts` | The world: moves in fixed steps, decides hits, loot, leaving and what each player sees |
| `src/ledger.ts` | Who owns what. The only place where items change hands |
| `src/server.ts` | Connections, groups, limits and the clock |

## Messages

JSON over one WebSocket. A device sends wishes. It has no way to state a position, damage, stamina, time or another player's name.

| Device sends | Meaning |
| --- | --- |
| `{t:"hello", token?}` | First message. Without a token the server makes a new player and returns one. Send it again to return after a lost connection. This is a test ticket, not a login |
| `{t:"group"}`, `{t:"join", code}` | Make a group, or join a friend's. Its maker enters for everyone |
| `{t:"enter"}` | Enter the zone, alone or with the group |
| `{t:"move", x, z}` | Direction, kept until the next one. `0, 0` stops |
| `{t:"attack"}`, `{t:"roll"}` | In the direction the player faces |
| `{t:"pickup", item}` | Take an item within reach |
| `{t:"extract"}` | Start leaving, at an exit |
| `{t:"equip", item}` | Only outside the zone |

| Server sends | Meaning |
| --- | --- |
| `welcome` | Token, inventory and how the last run ended |
| `group`, `equipped` | Confirmations |
| `entered` | Run, public id, haul so far and the map |
| `world` | 15 times a second: `you`, `players` in view as `[id, x, z, health, action, direction]`, `items` that came into view as `[id, type, x, z]`, and `gone` item ids |
| `got` | The item is in the haul |
| `leaving`, `stayed` | Somebody nearby is leaving through this exit. Your own leave was stopped |
| `ended` | `extracted`, `died` or `abandoned`, with the inventory |
| `no` | Refused, with the reason |

## Limits of this version

- Flat square ground with bushes and exits. No walls, heights, water, enemies or Kael.
- No gestures, dropping items, moving leaves, trading or second zone.
- No database: `src/ledger.ts` keeps all items and history in memory and grows until restart.
- Anyone can make any number of players. Real accounts come later from an established service.
