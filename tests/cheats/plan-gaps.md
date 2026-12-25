# Where the plan disagrees with itself

Read on 2026-12-25 at commit 1658633: `buildrules.md`, `README.md` and every file in `plan/`. Items 1 to 5 are contradictions. Items 6 to 12 are gaps that stop a test from having one right answer.

## Contradictions

1. **Stamina.** `buildrules.md` says tests must try to "spend stamina that is not there". The game does that today: an attack costs 15 but starts from just over 6, and a roll costs 22 but starts from just over 8 (`src/game.js:417` and `:418`). The first job in `plan/README.md` is a split where "behavior stays identical". Decide whether this kindness to the player is the rule or a fault. Until then case 19 has no right answer.
2. **Low-power zone.** `economy.md` starts its loop with a new player entering "a low-power zone". `dark-zone.md` proposes one zone and "no power brackets at first". The first economy test has no such place to run in.
3. **Power checks.** `buildrules.md` and `plan/README.md` ask for power checks on traded gear. With no brackets, nothing says what is checked or what happens when a check fails.
4. **Block.** `plan/README.md` step 2 builds "sprint, block, parry". `combat.md` lists sprint, roll, parry and hit as the core actions and leaves "any separate block action" open.
5. **Attacking from a bush.** The decision in `dark-zone.md` makes an exception only "for recent damage". Its proposal and `README.md` also reveal a player who attacks, and the open list still asks how attacking from cover works.

## Gaps

6. **Lost connection.** `dark-zone.md` asks for a rule and leaves the grace time open. Case 5 needs it: does the player stay in the zone, for how long, and does leaving go on?
7. **What a dead player drops.** "Take what remains" is decided, but "death removes the pending haul" does not say whether it falls to the ground or is gone, and who can loot a corpse is open. If it falls, killing your own accounts becomes a way to pass loot along (case 23).
8. **Dropping an item.** It is proposed as a gesture, while entry gear is locked. Say plainly that entry gear cannot be dropped.
9. **Bush leaves.** Leaves shake when a player moves in a bush, and the exact position is never sent. That works only if the cue names the bush and not a point inside it, and bushes are small enough or large enough for that to be fair.
10. **First Gold.** Only sales create Gold, so nobody can make the first purchase. `economy.md` says this is open. The example gives buyer Q 100 test Gold only so that it can run.
11. **One person, many accounts.** Groups of four, no official teams and "fill one zone before opening a second" let 12 friends or 12 accounts meet in one zone of 20. Nothing says what is forbidden, limited or only reported.
12. **The example's pickup.** The roster refuses "equip a pickup", but its only pickups are ore and a blueprint, which nobody can wear. A found weapon would make the row a real test.

## Smaller points

- `buildrules.md` proposes TypeScript for rules shared by game and server, while the code today is plain JavaScript. Combat and Server should agree before they share rules.
- `dark-zone.md` keeps entry gear on death, but leaves durability on death open. Keeping a sword that breaks is a different promise.
- `ownership.md` says a server flag cannot stop a transfer outside the game, while a run depends on reserving gear. This matters only at the last stage.
