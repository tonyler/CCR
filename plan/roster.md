# Team and work

CCR is built by eight AI agents: a director and seven specialists created only for this game. The owner decides what the game is. The director manages the team, delegates work, reviews every change, and is the only one who merges.

## Who does what

| Role | Owns | Current focus |
| --- | --- | --- |
| Director | Management, direction, delegation, README, files here that no other role owns, review and merging | Coordinating the team, reviewing PRs, surfacing owner decisions |
| Models | `art/`, `assets/` (built via pipeline), `plan/models.md`, 3D props, character sprites, poses and textures | Adopting character cast workbench, Hero block/parry & cutscene poses |
| Cutscenes | `plan/cutscenes.md`, in-engine cutscene runner, camera & scene choreography | In-engine cutscene schema & playback hooks |
| Combat | `src/rules/`, `tests/rules/`, `src/game.js` until the split is merged, the shared `package.json` and test setup, [combat](combat.md) | Parry, block, action commitment & balance tuning on top of the rules split |
| Story and world | `content/`, `plan/story.md` | Story outline, first quest and dialogue as data files |
| Server | `server/` with its own `package.json`, [Dark Zone](dark-zone.md), [economy](economy.md), [ownership](ownership.md) | Local Dark Zone server with 20-40 simulated players |
| Interface | `plan/interface.md`, `media/interface/`, on-screen controls and menus | Phone screen review, layout and clickable concept |
| Testing | `tests/cheats/`, `tools/measure/`, automatic checks on pull requests once the first tests are merged | Size/drawing baseline, cheat cases and independent PR audits |

## How a change reaches players

1. Work from your own copy, on your own branch: `role/short-name`.
2. Open a pull request. Say what changed, how you checked it and what you did not check.
3. Another role checks it. Nobody approves their own work.
4. The director plays it, compares it with the current version and merges it.
5. Saves, loot, trading, login and payments also need a review by a person before real players use them, as the [build rules](../buildrules.md) say. An agent's check does not replace it.
6. **Merging to `main` changes the live game.** Anything that changes the game itself needs the owner's yes first.

Only one role edits a file at a time. For anything outside your files, ask its owner. Combat has `src/game.js` alone until the split is merged. Never edit `index.html` by hand: the build writes it.

Nobody on the team handles real money, wallets, keys or paid services. That is the last stage and needs the owner. Follow the [build rules](../buildrules.md).

## Shared example for independent work

Use fictional identifiers. Player P enters run R with sword S equipped, zero Gold and an empty haul. P finds three ore and one blueprint with two uses. No currency drops.

| Event | Expected outcome |
| --- | --- |
| Equip a pickup mid-run | Refused, original loadout retained |
| Die before extraction | Keep S, no new ore or blueprint, zero Gold |
| Extract successfully instead | Keep S, credit three ore and one blueprint once |
| Repeat extraction confirmation | Inventory unchanged |
| List ore without a buyer | No Gold earned |
| Another player buys ore in a mock trade with test Gold | Buyer debit equals seller credit plus any modeled fee |
| Attempt to sell the same ore again | Only the remaining quantity is available |

Proposed common records: item ID, owner, type, durability, uses left and reservation. Run ID, player, entry equipment IDs, pending quantities and outcome. Trade ID, asset quantities, buyer, seller, amount, fee and status. Agree units and version changes before integration.

## Integration order

1. Merge the split of rules and drawing. Compare combat and run rules with test equipment.
2. Connect one solo encounter to one extraction and one repair. Then test a contested extraction, stealth and a failed run.
3. Test a simulated player sale and failure recovery. Observe whether players voluntarily return after a loss and whether buyers actually need the goods.

**Owner decisions needed before affected work:** XP and skill trees, shield stance, non-zone death rules and population triggers. Other isolated tests can proceed independently.
