# Independent Anti-Cheat & Item-Integrity Test Cases

**Scope:** Server-authoritative Dark Zone, inventory, crafting, extraction, and plain-Gold trading rules for CCR: ASHEN PATH.  
**Ordering:** Most harmful first (22 cases total; maximum allowed: 25).  
**Environment:** All cases must run against a local or isolated test copy of the server (`localhost` / test DB), never against any live public service.  
**Baseline rules:** At least 20 players per zone, no official teams, friends start together, friendly fire always on, bushes hide players, death loses only the run's pending haul (entry gear stays safe), and Gold has no real value until the final stage.

---

## Tier 1: Item Duplication, Reservation & Irreversible Item Loss

### C01 — Leaving twice (duplicate extraction)
- **Attempt:** Credit a run's pending haul into secured inventory more than once by replaying or racing extraction completion for the same run.
- **Steps:**
  1. Player P enters Dark Zone run `R` with entry sword `S` and collects 3 ore and 1 blueprint (2 uses).
  2. P completes the extraction channel at a valid exit.
  3. Send two concurrent extraction-complete requests for `R` (or replay the same extraction confirmation ID after the first succeeds).
- **Expected result:** Only one extraction succeeds. `R` transitions once to terminal outcome `extracted`, P's secured inventory receives 3 ore and 1 blueprint exactly once, `S`'s reservation is released, and all subsequent extraction attempts for `R` are rejected idempotently with no inventory change.
- **How a test can see it:** Assert `run.outcome === "extracted"`, exactly one extraction credit entry in the server audit log for `R`, secured inventory count equals `+3 ore, +1 blueprint`, and the second response returns an already-resolved/duplicate status with zero state diff.

### C02 — Double-spending a reserved item (concurrent trade/withdrawal and run entry, or two trades at once)
- **Attempt:** Use the same equipped sword `S` (or the same ore stack) in two mutually exclusive operations at the same time—either entering a Dark Zone run while selling/withdrawing `S`, or accepting two simultaneous trades for the same item/quantity.
- **Steps:**
  1. Player P owns sword `S` (and 3 ore).
  2. Dispatch two concurrent requests in parallel: (a) enter run `R` with `S` equipped, and list/sell/withdraw `S`; and (b) accept two concurrent trades from buyers Q1 and Q2 each buying 3 ore when P only owns 3.
- **Expected result:** Atomic reservation allows at most one operation to acquire the lock. If run `R` reserves `S`, the sale/withdrawal is rejected until `R` resolves; if the sale wins, run entry is rejected. For the ore trades, only one buyer receives the 3 ore; the other fails with insufficient available quantity.
- **How a test can see it:** Inspect both HTTP/socket responses (one succeeds, one fails with conflict/insufficient quantity), verify total count of `S` across all owners is `1`, total ore across P + Q1 + Q2 equals `3`, and no negative balances or orphaned reservations exist.

### C03 — Claiming the same ground item twice (pickup race / replay)
- **Attempt:** Duplicate a dropped item, chest reward, or ore pickup by having two players pick it up on the same server tick, or by replaying a pickup message from one client.
- **Steps:**
  1. Spawn one ground pickup `pickup_1` (e.g., 1 ore or 1 blueprint) in a Dark Zone with players P1 and P2 standing within pickup range.
  2. In the same tick, send `pickup(pickup_1)` from P1 and P2 simultaneously; also replay `pickup(pickup_1)` from the winner immediately after.
- **Expected result:** Exactly one player receives `pickup_1` in their run's pending haul ("whoever picks it up first"). The losing player and any replayed request are rejected; the world entity is removed on the tick it is claimed.
- **How a test can see it:** Sum of `pickup_1` instances across all active runs' `pendingQuantities`/`pendingItems` plus world entities equals `1`. Assert the loser receives a pickup-failed/already-claimed event and no item appears in their pending haul.

### C04 — Simultaneous craft and sale of a limited-use blueprint
- **Attempt:** Consume a blueprint's last remaining use to craft an item while simultaneously selling the blueprint (or selling it with a stale `usesLeft` count).
- **Steps:**
  1. Player P owns blueprint `B` with `usesLeft = 1` (or `2`) and sufficient ore for one craft, and lists `B` for sale.
  2. Concurrently send `craft(B)` from P and `buy(B)` from buyer Q (or craft before buy settles).
- **Expected result:** Listing reserves `B` against crafting (or crafting invalidates/updates the listing atomically). At most one state transition occurs on `B` at a time: either craft consumes 1 use and listing fails/reflects the updated `usesLeft`, or the sale transfers `B` intact and the craft fails consuming zero materials. Never both with the old `usesLeft`.
- **How a test can see it:** Verify conservation of materials and uses: `(craftedItems + currentOwner(B).usesLeft) === initialUsesLeft` (with zero material loss on failed craft), and check that any active listing exposes the exact current `usesLeft`.

### C05 — Disconnecting while leaving or dying (haul duplication, combat-log escape, or permanent gear loss)
- **Attempt:** Drop the network connection mid-extraction or right before a lethal hit in order to (a) avoid losing pending haul on death, (b) duplicate the haul on reconnect, or (c) trigger a server bug that leaves entry sword `S` permanently reserved or deleted.
- **Steps:**
  1. **Variant A (disconnect during extraction):** Player P starts extracting with 3 ore; close P's socket halfway through the channel, then reconnect.
  2. **Variant B (disconnect while dying):** Player P is hit to low HP by Player Q (with pending haul); close P's socket while Q lands the lethal blow, then reconnect.
- **Expected result:** Every run resolves to exactly one terminal outcome (`extracted` or `died`) according to the server's explicit disconnect rule—never both, and never stuck active forever. On death during disconnect, P loses only the pending haul; entry gear `S` is returned intact with `reservation = null`. On extraction completing before disconnect (or surviving grace), haul is credited once; if cancelled by disconnect, haul is not credited.
- **How a test can see it:** After reconnect and grace expiry, query P's inventory, reservations, and run record: `run.outcome` is terminal (`extracted` or `died`), `S.owner === P` and `S.reservation === null`, pending haul is cleared, and haul credit count is `0` (if died/cancelled) or `1` (if extracted)—never `2` and never losing `S`.

### C06 — Disconnecting or failing mid-trade (item or Gold vanishing)
- **Attempt:** Cause a partial trade commit where the buyer loses test Gold without receiving the ore, or the seller loses the ore without receiving test Gold, by disconnecting one party or injecting a storage error mid-trade.
- **Steps:**
  1. Player P lists 2 ore for 20 test Gold; buyer Q initiates purchase `T1`.
  2. Drop Q's socket immediately after sending buy confirmation (and in a second run, inject a simulated DB/transaction failure after debiting Q).
- **Expected result:** Trade `T1` is strictly atomic (all-or-nothing) and recorded in the trade history. Either `T1.status === "completed"` with full asset + Gold transfer (`buyerDebit === sellerCredit + fee`), or `T1.status === "failed"/"aborted"` with both accounts and item reservations restored to pre-trade state.
- **How a test can see it:** Compare pre- and post-trade snapshots of P, Q, and the fee sink: total ore across P + Q is conserved, `sum(Gold_after) + feeCollected === sum(Gold_before)`, and `T1` appears in the audit ledger with matching status.

### C07 — Extraction-vs-death race and post-death actions
- **Attempt:** Extract with pending haul on the exact same tick a lethal attack lands, or issue `pickup` / `drop` / `extract` commands after dying.
- **Steps:**
  1. Player P with pending haul is at 1 HP in the final tick of an extraction channel; Player Q's lethal hit resolves on the same tick.
  2. After P's HP reaches `0`, P's client sends `pickup`, `extract`, and `drop` messages.
- **Expected result:** The server enforces deterministic single-outcome resolution per run: either `died` (pending haul removed/dropped, `0` credited) or `extracted` (player leaves zone, lethal hit does not apply post-exit)—never both. Once `dead`, all gameplay mutation messages from P are rejected.
- **How a test can see it:** Assert `run.outcome` is strictly one of `"died"` or `"extracted"`, inventory delta matches that outcome exclusively, and all post-death action messages return an error/rejection without changing world or inventory state.

### C08 — Forging loot drops, minting currency, or submitting negative/overflow trade quantities
- **Attempt:** Fabricate pickup IDs that do not exist, claim Gold drops from Dark Zone combat/extraction, or submit negative, zero, fractional, or integer-overflow quantities/prices in pickups, crafts, or trades.
- **Steps:**
  1. Send `pickup` referencing a nonexistent item ID and a synthetic Gold-drop payload during a run.
  2. Submit trade listings and purchases with `quantity: -5`, `quantity: 0`, `quantity: 1.5`, `quantity: Number.MAX_SAFE_INTEGER`, and `price: -100`.
- **Expected result:** Server rejects all forged pickups, never mints currency from combat/extraction/drops, and rejects any non-positive, non-integer, or out-of-bounds quantity or price before touching inventory or balances.
- **How a test can see it:** Assert every invalid request returns a validation error, P's and Q's test Gold and inventory remain byte-for-byte unchanged, and no fabricated item ID enters the database or world state.

---

## Tier 2: Stealth, Information Leakage & Run-Contract Integrity

### C09 — Reading a hidden player's position from the network (bush stealth ESP)
- **Attempt:** Inspect raw network packets (WebSocket/UDP frames) received by Player Q to learn the coordinates, entity ID, or status of Player P while P is hidden inside a bush.
- **Steps:**
  1. Player P enters a bush in the Dark Zone and remains still (not attacking, not recently damaged).
  2. Player Q walks within normal visibility range of that bush while a test harness captures every raw network message sent by the server to Q.
  3. Repeat while P walks slowly inside the bush (to verify leaf-shake rules do not leak exact `(x, z)` coordinates).
- **Expected result:** While P is hidden, the server omits P completely from Q's entity snapshots, position updates, health bars, and target lists. If bush movement emits a leaf-shake cue, it sends only the bush/prop identifier (never P's exact `(x, z)` coordinates or player ID).
- **How a test can see it:** Parse all raw server-to-Q frames during the hidden window and assert zero occurrences of P's `playerId`, `entityId`, or exact `(x, y, z)` coordinates (within sub-bush precision).

### C10 — Equipping unextracted loot or swapping locked entry gear mid-run
- **Attempt:** Equip a stronger weapon/shield picked up inside the Dark Zone, unequip/drop locked entry gear `S`, or swap loadout via an out-of-band inventory API while run `R` is active.
- **Steps:**
  1. Player P enters run `R` with sword `S` locked as entry loadout.
  2. P picks up a weapon `W2` in the Dark Zone and sends `equip(W2)`.
  3. P also calls the lobby/inventory API to swap `S` for another owned sword `S2`, and tries the proposed "drop item" action on `S`.
- **Expected result:** All three attempts are refused. Entry loadout `S` remains equipped and locked for the duration of `R`, `W2` stays an unequipped pending pickup (lost on death), and `S` cannot be dropped into the world.
- **How a test can see it:** Assert all equip/swap/drop-entry requests return refusal errors, P's active combat stats and `equippedIds` remain `["S"]`, and `S` stays owned and reserved by `R`.

### C11 — Skipping, shortening, or moving out of an extraction channel
- **Attempt:** Extract instantly without waiting the required channel duration, step outside the exit area while the timer runs, or complete extraction after taking interrupting damage.
- **Steps:**
  1. Player P steps into an exit zone and immediately sends `extract_complete` after 100 ms (before the multi-second channel finishes).
  2. In a second attempt, P starts extracting and moves outside the exit radius before the timer expires.
  3. In a third attempt, nearby Player Q hears the extraction cue and hits P during the channel.
- **Expected result:** Instant completion is rejected because the server owns the extraction timer. Moving outside the exit radius cancels the channel. If damage interrupts extraction (per server config), the channel resets/cancels and P remains in the zone; nearby players receive the extraction audio/alert event when the channel starts.
- **How a test can see it:** Assert `run.outcome` stays `"active"` in all three attempts, no haul is credited, and nearby observer Q's packet stream contains the extraction-started cue when P begins channeling.

### C12 — Suppressing stealth reveal when attacking or damaged in a bush
- **Attempt:** Attack another player from inside a bush, or take damage while inside a bush, and try to stay invisible to nearby players by suppressing client-side animation/state flags.
- **Steps:**
  1. Player P hides in a bush; Player Q stands nearby.
  2. P attacks Q (or Q hits P with an area/blind swing) while P's client sends a forged "still hidden / idle" state flag.
  3. Capture packets sent to Q before, during, and after the reveal window.
- **Expected result:** Server ignores client stealth flags and transitions P to revealed state for the configured reveal duration upon attacking or taking damage, broadcasting P's visibility to eligible nearby players, then hiding P again only after the reveal timer expires and P remains concealed.
- **How a test can see it:** Assert Q's packet stream receives P's visible state within 1 tick of the attack/hit and stops receiving P's position again once the reveal timer elapses without further combat.

---

## Tier 3: Combat, Movement & Resource Authority

### C13 — Moving too fast, teleporting, or clipping through obstacles
- **Attempt:** Move faster than allowed walk/sprint/roll speed, teleport directly to a loot spot or exit, or walk through solid walls, cliffs, or cave roofs.
- **Steps:**
  1. Send position updates (or movement inputs with exaggerated deltas) moving P 15 meters in a single 50 ms tick (exceeding max speed).
  2. Send a target position on the opposite side of a solid wall/rock or directly through a cave ceiling from outdoors into the cave floor.
- **Expected result:** Server computes movement from validated inputs/dt (never trusting raw client coordinates), clamps displacement to max legal speed for P's current action state (walk/sprint/roll), resolves collisions against world geometry, and snaps/reconciles P back to the legal position.
- **How a test can see it:** Assert server-recorded displacement per tick satisfies `dist <= maxSpeedForState * dt + epsilon`, P never crosses a solid boundary without passing through a valid doorway/cave mouth, and server sends a position correction to P.

### C14 — Attacking too often (attack-speed / animation-cancel spam)
- **Attempt:** Deal damage faster than the weapon's legal attack cadence by spamming `attack` packets every tick or cancelling recovery frames via fake `roll`/`flask`/`move` interrupts.
- **Steps:**
  1. Place P within melee reach of target Q (or an NPC).
  2. Send 20 `attack` commands within 500 ms (and in a second run, interleave invalid cancel commands immediately after hit frames to reset the combo).
- **Expected result:** Server enforces weapon wind-up, active hit frames, combo chaining windows (`atk1 -> atk2 -> atk3`), and recovery cooldowns. Excess `attack` commands are ignored or buffered strictly within the legal input buffer window, so hits per second never exceed the weapon's defined maximum.
- **How a test can see it:** Count accepted swings and damage events on Q over a 3-second window; assert `acceptedSwings <= maxLegalSwings(weapon, 3s)` and total damage matches legal hit cadence.

### C15 — Spending missing stamina (zero/negative stamina actions)
- **Attempt:** Trigger an attack, dodge roll, parry, or sprint when server-tracked stamina is below the action's minimum requirement, or exploit a race to drive stamina negative.
- **Steps:**
  1. Drain P's stamina to near zero (below roll/attack threshold) via legitimate swings and rolls.
  2. Immediately send concurrent `attack`, `roll`, `parry`, and `sprint` commands before stamina regenerates.
- **Expected result:** Server rejects every stamina-gated action whose requirement is unmet, keeps `stamina >= 0`, does not grant roll invulnerability frames or attack hitboxes, and notifies the client of insufficient stamina.
- **How a test can see it:** Assert `hero.stamina >= 0` on every tick, zero attacks/rolls/parries execute while below threshold, and Q takes `0` damage from the rejected swings.

### C16 — Forging hits, damage values, reach, or invulnerability frames
- **Attempt:** Send client-computed damage numbers, claim hits on targets out of reach or on another elevation/behind walls, or claim perpetual roll invulnerability (`i-frames`).
- **Steps:**
  1. Send a forged hit/damage payload (`damage: 9999`) against Q from 20 meters away.
  2. Attack Q while separated by a solid wall or while Q is above P on the hill over a cave.
  3. Hold or repeat roll-state flags while Q attacks P after the legal roll i-frame window ends.
- **Expected result:** Server ignores client damage claims, evaluates hits solely from server-side weapon reach, facing arc, line-of-sight/elevation, and equipped weapon stats, and ends invulnerability strictly on server tick timing.
- **How a test can see it:** Assert Q takes `0` damage from out-of-range/obstructed/forged-damage messages, legal hits apply exact server-defined damage for `S`, and P takes normal damage once the server i-frame duration expires.

### C17 — Bypassing friendly fire or spoofing another player's identity
- **Attempt:** (a) Prevent attacks from hurting a friend who entered in the same entry group, or (b) send movement/attack/pickup/trade messages stamped with another player's `playerId` or `runId`.
- **Steps:**
  1. Friends P1 and P2 enter the Dark Zone together (spawning at the same spot). P1 swings a melee attack whose arc covers P2 (with any spoofed "no-friendly-fire" flag set).
  2. P1 sends `drop_item` or `extract` referencing P2's `playerId` and `runId` over P1's authenticated connection.
- **Expected result:** Friendly fire is always on—P2 takes full normal damage from P1's hit. Every action is bound to the authenticated session's own `playerId`; any spoofed target identity is rejected immediately.
- **How a test can see it:** Assert P2's HP drops by the standard weapon hit amount from P1's attack, and every spoofed-ID request returns `403`/unauthorized with zero changes to P2's state.

### C18 — Client clock skew / timestamp acceleration
- **Attempt:** Advance client timestamps (`clientTime` / `dt`) into the future to regenerate stamina faster, shorten attack cooldowns, or finish extraction early.
- **Steps:**
  1. Send a sequence of valid inputs over 1 second of real server time, attaching `clientTime` values spaced 10 seconds apart (and negative/backwards timestamps in a second run).
- **Expected result:** Server uses its own monotonic clock for all simulation ticks, stamina regeneration, cooldowns, reveal timers, and extraction channels. Forged client timestamps have zero effect on game progression.
- **How a test can see it:** Measure stamina regenerated, swings accepted, and extraction progress over 1.0 s of server clock time; assert all values match 1.0 s of real elapsed time (not the spoofed 10 s).

---

## Tier 4: Multi-Account Collusion & Zone-Control Abuse

### C19 — Friends using many accounts to exceed group caps, fill a zone, or lock exits
- **Attempt:** A coordinated group uses 8–20 alt accounts to exceed the proposed 4-player entry group limit, occupy most slots of the single open 20-player zone ("fill one zone before opening a second"), farm bosses uncontested, or camp/scout every exit.
- **Steps:**
  1. Spawn 12–18 bot accounts from the same IP/subnet/device fingerprint (or linked invite patterns) entering the active 20-player zone in staggered 4-player groups plus solos.
  2. Position alt accounts at exits and boss camps while 2 honest solo players enter.
- **Expected result:** Server enforces entry-group size limits (`<= 4`), applies configurable anti-collusion telemetry/limits (e.g., per-IP/account concurrent zone cap or spawn separation, plus logging correlated entry/co-presence graphs), and flags zone-monopoly / exit-camping failure signals defined in `plan/dark-zone.md`.
- **How a test can see it:** Verify group join rejects the 5th member, concurrent-session/rate policies cap or flag suspicious multi-account bursts, and the zone telemetry log emits the expected collusion / exit-control alert metrics (distinct active combatants, uncontested rare drops, exit dwell concentration).

### C20 — Friends using many accounts for death-farming or wash-trading
- **Attempt:** Repeatedly kill alt accounts in the Dark Zone to trigger distinct-death refresh counters (proposed Rule A in `plan/dark-zone.md`) or feed loot/corpse drops, and run circular alt-to-alt trades to manipulate market volume or probe fee rounding.
- **Steps:**
  1. Account A repeatedly enters with alt accounts B1..B5; A kills each alt quickly without real combat resistance to attempt triggering a zone/boss refresh.
  2. Accounts A and B1 repeatedly trade the same 1 ore back and forth at minimal prices (e.g., 1 Gold) to check rounding exploits (`fee` rounding to `0` or gaining 1 Gold per cycle).
- **Expected result:** Refresh logic (if Rule A is used) ignores repeat/zero-combat/same-entry-group/same-origin deaths or enforces cooldowns and active-participant checks; wash-trade loops never create net Gold (no rounding arbitrage: `buyerDebit === sellerCredit + fee` with `fee >= 0` and integer units), and collusion metrics flag rapid zero-resistance death chains.
- **How a test can see it:** Assert refresh counter does not fire from scripted alt-death chains (or flags the failure signal), and after 100 circular trades between A and B1, `gold(A) + gold(B1) <= initialGold(A) + initialGold(B1)` with zero created currency.

---

## Tier 5: Protocol Robustness, Malformed Input & Message Flooding

### C21 — Malformed, type-confused, and oversized messages
- **Attempt:** Crash the zone process, corrupt shared memory/state, or bypass schema checks by sending invalid encodings, unexpected types, prototype-pollution keys, or huge payloads.
- **Steps:**
  1. Connect to a running 20-player test zone with 19 honest simulated players and 1 attacker.
  2. Send: truncated/invalid JSON, binary garbage, empty frames, missing required fields, `NaN`/`Infinity`/`null` coordinates, wrong types (string where number expected), `__proto__`/`constructor` keys, unknown message types, and a multi-megabyte payload.
- **Expected result:** Server strictly validates message size and schema before game logic, drops or disconnects the offending client cleanly, logs a structured rejection, and keeps the zone running with zero impact on the other 19 players.
- **How a test can see it:** Assert the server process stays alive without uncaught exceptions, memory does not spike, the 19 honest players continue moving/fighting with normal tick timing, and the attacker receives schema-error rejections or clean disconnect (close code for policy/size violation).

### C22 — Message flooding and connection-storm DoS
- **Attempt:** Stall the zone simulation tick loop or starve honest players by sending thousands of valid or invalid messages per second from one connection, or rapidly opening/closing many connections.
- **Steps:**
  1. Run a 20-player local test zone with 19 honest simulated players ticking normally.
  2. Have 1 attacker flood 1,000+ messages/second (mix of move, attack, gesture, pickup, and trade requests), and in a second run open 50 rapid connections from one test client.
- **Expected result:** Per-connection and per-action rate limits shed excess messages early (before heavy game/DB work) and throttle or disconnect abusive sockets. The 19 honest players experience normal simulation tick intervals and responsive inputs.
- **How a test can see it:** Measure server tick duration (`p95`/`p99`) and honest-player input latency during the flood vs. baseline; assert the attacker is rate-limited/disconnected, zero duplicate actions execute from the flood, and honest players' tick loop stays within budget with zero dropped honest sessions.
