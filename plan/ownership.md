# Ownership and settlement

**Last stage of the project.** Nothing here is built until the game is close to finished. Earlier work only prepares for it: every item has a unique ID and a history, and all trades go through one place on the server.

## Decisions

The game provides a wallet experience inside the account. No external wallet is required to begin. Players can withdraw externally. Gold is the game display for USDC. The owner wants NFT items, including tradable equipment. Keep ordinary gameplay accessible without blockchain knowledge.

## Proposed separation

| State | Authority | Player consequence |
| --- | --- | --- |
| Combat, visibility, loot rolls | Game server | No wallet interaction per action |
| Unextracted haul | Run record | Lost on death, unavailable for sale |
| Secured inventory | Confirmed ownership record | Available subject to reservations |
| Sale or withdrawal in progress | Settlement record | Cannot spend or transfer twice |
| Completed transfer | Confirmed settlement reconciled with inventory | Previous owner loses use |

The table is a design target. Determine how external transfers and in-game locks coexist before offering transferable equipment. A server flag alone cannot stop an independent external transfer. Decide when to mint, how to verify ownership on re-entry and how mutable durability and remaining blueprint uses follow an item.

## Player-facing requirements to resolve

- Proposed display only: 1,000 Gold = 1 USDC. Show the USDC amount, fees, network and net proceeds before confirmation. Define rounding and minimums. Do not equate an external withdrawal with a bank payout.
- Recommend protecting settled Gold from all deaths. Dark Zone protection is confirmed. Outside the zone, resolve the earlier no-reclaim currency-loss idea before applying any loss.
- Choose custody, account recovery, who can sign, supported network, deposits, fee payer, failed transfers and support processes. Explain what owning an NFT permits, what remains game-dependent and what happens if service ends.
- Decide how stackable materials are represented. Do not assume one NFT per ore unit.

## Before live value

Use simulated balances and fictitious items for design tests. Follow [build rules](../buildrules.md) for established providers, independent review, test isolation and backups. Review applicable marketplace, custody, age and regional requirements before enabling live services.

Test duplicated confirmations, a delayed transfer, a failed withdrawal, a simultaneous sale and run entry, account recovery and restore after a pending settlement. Each must reconcile to one outcome and a traceable history.
