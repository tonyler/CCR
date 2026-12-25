# Suggested parallel work

These are roles for the owner to assign. No agents are assigned by this plan. Each role can begin with a design artifact and synthetic examples. No production service is needed.

| Role | Owns | First deliverable | Handoff |
| --- | --- | --- | --- |
| Combat | [Combat](combat.md) | Two loadout comparisons and parry cases | Power inputs to Zone |
| Zone | [Dark Zone](dark-zone.md) | Run transitions, stealth cases and spawn comparison | Haul outcomes to Economy |
| Economy | [Economy](economy.md) | Recipes, repairs and a supply ledger | Item state to Ownership |
| Ownership | [Settlement](ownership.md) | Mock balances, locks, transfer and recovery states | Failure cases to QA |
| QA | Test scenarios | Cross-system cases below with expected outcomes | Findings to each owner |
| Integration | [Index](README.md) and shared decisions | Record open conflicts and agreed data definitions | Coordinate changes to shared files |

## Shared example for independent work

Use fictional identifiers. Player P enters run R with sword S equipped, zero Gold and an empty haul. P finds three ore and one blueprint with two uses. No currency drops.

| Event | Expected outcome |
| --- | --- |
| Equip a pickup mid-run | Refused, original loadout retained |
| Die before extraction | Keep S, no new ore or blueprint, zero Gold |
| Extract successfully instead | Keep S, credit three ore and one blueprint once |
| Repeat extraction confirmation | Inventory unchanged |
| List ore without a buyer | No Gold earned |
| Another player buys ore in a mock trade | Buyer debit equals seller credit plus any modeled fee |
| Attempt to sell the same ore again | Only the remaining quantity is available |

Proposed common records: item ID, owner, type, durability, uses left and reservation. Run ID, player, entry equipment IDs, power bracket, pending quantities and outcome. Trade ID, asset quantities, buyer, seller, amount, fee and status. Agree units and version changes before integration.

## Integration order

1. Compare combat and run rules with test equipment. Simultaneously simulate economy and ownership with the shared example.
2. Connect one solo encounter to one extraction and one repair. Then test a contested extraction, stealth and a failed run.
3. Test a simulated player sale and failure recovery. Observe whether players voluntarily return after a loss and whether buyers actually need the goods.

Keep one editor per document. Propose cross-role changes through the integration owner. The prototype concentrates many systems in src/game.js. Coordinate edits there and regenerate index.html through the existing build process rather than editing generated output in parallel. Keep unresolved design choices explicit.

**Owner decisions needed before affected work:** shield stance, paid gear policy, external transfer locks, non-zone death rules and population triggers. Other isolated tests can proceed independently.
