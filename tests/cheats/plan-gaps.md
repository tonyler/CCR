# Gaps and Contradictions in `plan/` and `buildrules.md`

Independent pre-server review of `buildrules.md`, `README.md`, and `plan/{README,combat,dark-zone,economy,ownership,roster}.md` as of `548ff2c`.

1. **Stack selection contradiction (`plan/README.md` vs. `buildrules.md`)**
   - `plan/README.md` states *"No stack, token network, vendor, fee schedule or launch date is selected here."*
   - `buildrules.md` (**Planned tools**) names a specific proposed stack: TypeScript shared game rules, TypeScript on Node.js for the server, and PostgreSQL for saves—while the current codebase (`package.json`, `src/*.js`) is plain JavaScript.
   - **Risk:** Combat and Server roles can build incompatible module boundaries unless they agree up front whether shared rules are JS or TS.

2. **Power brackets vs. low-power zone economy loop (`plan/dark-zone.md`, `plan/economy.md`, `plan/combat.md`, `buildrules.md`)**
   - `plan/dark-zone.md` proposes *"No power brackets at first"* for v1.
   - `plan/economy.md` bases its proposed loop on *"A new player brings starter gear into a low-power zone"*, while `plan/combat.md` snapshots *"resulting power on Dark Zone entry"* and `buildrules.md` / `plan/README.md` require *"power checks"* on traded gear.
   - **Risk:** Without brackets or a power cap in v1, there is no "low-power zone" to test the proposed economy loop, and "power checks" on traded gear have no testable enforcement rule.

3. **Unresolved test-Gold bootstrap for stage 4 trading (`plan/economy.md`, `plan/roster.md`)**
   - `plan/economy.md` decides that *"Monsters, quests, NPC vendors and extraction never generate [Gold]"* and flags that *"Where the first test Gold comes from is open."*
   - `plan/roster.md` starts Player P at `0` Gold and assumes another player buys ore with test Gold.
   - **Risk:** Stage 4 (plain-Gold trading before USDC exists) cannot run end-to-end player tests until an explicit, wipe-only test-Gold grant/faucet policy is chosen.

4. **"Dropping an item" and corpse looting vs. locked entry gear (`plan/dark-zone.md`)**
   - `plan/dark-zone.md` proposes *"dropping an item"* as a gesture and *"scavenging... take what remains"*, yet leaves *"who can loot a corpse"* open.
   - It does not explicitly state whether: (a) a dead player's pending haul drops as lootable ground/corpse items or vanishes, or (b) the "drop item" gesture is strictly forbidden for locked entry gear `S`.
   - **Risk:** Allowing players to drop locked entry gear would break the entry-gear reservation contract and enable item laundering or unintended gear loss.

5. **Bush leaf-shake cue vs. "never send hidden position" (`plan/dark-zone.md`)**
   - `plan/dark-zone.md` proposes both *"Moving through a bush shakes its leaves"* and *"The server never sends the exact position of a hidden player to others"*, while leaving reveal duration, audience, and attacking-from-cover open.
   - **Risk:** Sending exact coordinates for leaf-shake VFX would leak a hidden player's position on the wire. The spec must require broadcasting only the static bush/prop ID (rate-limited, never sub-bush `(x, z)` or `playerId`) and specify exact reveal triggers/durations.

6. **Missing disconnect / combat-log recovery rule (`plan/dark-zone.md`)**
   - `plan/dark-zone.md` requires *"A lost connection requires a recovery rule, never an automatic duplicate grant"*, but leaves *"disconnect grace"* open.
   - **Risk:** Without a concrete rule (e.g., player stays vulnerable in-world for `N` seconds; disconnect cancels an active extraction channel), anti-cheat tests cannot distinguish legitimate reconnect recovery from combat-logging exploits.

7. **Multi-account collusion vs. always-open single zone (`plan/dark-zone.md`)**
   - `plan/dark-zone.md` decides *"no official teams"*, *"friends who enter together always start at the same spot"*, and proposes *"Fill one zone before opening a second"* with *"Entry groups of up to four."*
   - **Risk:** Filling one zone first makes it trivial for friends with 2+ entry groups (or many alt accounts) to land in the same 20-player zone, outnumber solo players, control all exits, or farm distinct-death refresh counters (Rule A). Needs explicit entry-group formation rules and anti-collusion limits/signals before launch.

8. **Human review requirement vs. AI merge workflow (`buildrules.md` vs. `plan/roster.md`)**
   - `buildrules.md` requires *"a person has reviewed it"* for **Saves, loot, trading** and **Login and payments**.
   - `plan/roster.md` states *"The director plays it, compares it with the current version and merges it"* (with *"Anything that changes the game itself needs the owner's yes first"*).
   - **Risk:** Clarify explicitly in `plan/roster.md` that the **human owner** (not only the AI director) must sign off on saves, loot, trading, login, and payment code before merge.

9. **Block action and shield stance ambiguity (`plan/combat.md`, `plan/README.md`, `README.md`)**
   - `README.md` and `plan/README.md` list stage 2 combat additions as *"sprint, block, parry"*, while `plan/combat.md` lists core verbs as *"sprint, roll, parry and hit"* and leaves *"any separate block action"* and *"shield only in two hands"* open, alongside durability loss on death and mid-run broken-item power changes.
   - **Risk:** Combat and Server stamina/hitbox validation cannot finalize defense-state rules until block vs. parry and shield grip rules are settled.

10. **External NFT transfer vs. server-side Dark Zone reservation (`plan/ownership.md`, `plan/dark-zone.md`)**
    - `plan/ownership.md` correctly notes *"A server flag alone cannot stop an independent external transfer"*, whereas `plan/dark-zone.md` relies on reserving equipped item IDs during runs.
    - **Risk:** Although stage 5 is last, the stage 3–4 reservation model should explicitly account for an external-custody or re-verification hook so it does not require a rewrite later.
