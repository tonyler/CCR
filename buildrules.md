# Build rules

Much of this game is written with AI. These are the rules that work has to follow, so that "it seems to work" is never the only check.

**Status:** these are rules for what comes next. Today the game is a single-player prototype with no server, accounts, saved progress, trading or payments, and no automatic tests in this repository yet. Reviewers: please tell us what is missing or wrong.

## The five rules

### 1. Never trust the player's device

- The game on the phone or computer sends only what the player wants to do, such as "attack" or "pick up".
- The server decides movement limits, hits, damage, stamina, drops and trades.
- The server checks every message: is it well formed, is it allowed right now, is it coming too often?
- Drop chances and dice rolls stay on the server.

### 2. Do not build our own login or payments

- Use established services for both. We never store card details or passwords.
- A purchase counts only when the payment service confirms it to our server, never because the player's device says so.
- A repeated confirmation must not give the item twice.
- The [current plan](plan/README.md) allows players to trade functional gear with one another. Keep studio sales cosmetic only. Apply server-side ownership, reservation and power checks to traded gear.

### 3. Keep secrets out of the game and out of this repository

- This repository is public, and everything sent to a browser can be read by the player.
- Keys and passwords live only in the server's private settings.
- If one is ever published, replace it at once. Deleting it from the files is not enough.

### 4. Test every change automatically

- Combat, stats, loot and skill rules have tests that run before a change is accepted.
- Tests also try to cheat: claim the same item twice, trade an item in two places at once, attack too fast, move too far, spend stamina that is not there, disconnect in the middle of a trade.
- Moving or trading an item either happens completely or not at all, and is written to a history that can be checked later.
- A failing test blocks the change. Tests are not removed or weakened to make a change pass.

### 5. Try it on a test copy first

- Changes to the server, saves or trading go to a separate test copy before real players get them.
- The test copy never uses real player data or real payments.
- Saves are backed up automatically, and restoring a backup is practised before real players join.
- Every release can be rolled back.

## How careful each part needs to be

| Part | AI-written code is fine when | What could go wrong |
|---|---|---|
| Graphics, map, sound | It has been looked at and runs well on a phone | Looks wrong, runs slowly |
| Stats, equipment, quests, dialogue | Automatic tests pass | Unbalanced builds |
| Dark Zone server | Rules 1, 4 and 5 are met | Cheating, crashes |
| Saves, loot, trading | Rules 1, 4 and 5 are met, and a person has reviewed it | Copied items, lost progress |
| Login and payments | We only connect an established service, and a person has reviewed it | Stolen accounts, lost money |

## Before we take real money

An independent security expert reviews the server, accounts, trading and payments. Whoever or whatever wrote the code does not count as the reviewer. Serious findings are fixed and checked again before launch.

## Planned tools

Proposed, not built yet:

- **Graphics:** Three.js, as now
- **Game rules:** TypeScript, shared by the game and the server
- **Items, quests, dialogue:** plain data files
- **Server:** TypeScript on Node.js
- **Saves:** PostgreSQL

## Questions for reviewers

1. Which way of cheating or losing data have we missed?
2. Is any rule too weak, or too heavy for a small team?
3. Would you change any of the planned tools, and why?

Please answer in an [issue](../../issues). If you find a real security hole, do not post the details in public: open an issue that only asks for a private contact.
