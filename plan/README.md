# CCR · Ashen Path | Product plan

Owner discussion through 2026-12-25. Planning baseline for the browser prototype at 60f832a. Read [the prototype overview](../README.md) and [build rules](../buildrules.md) first. These documents describe intended behavior. They do not authorize deployment, purchases, wallet creation or real transactions.

**Direction.** A free browser action RPG with pixel characters in a richly lit 3D world. Learn a few actions, master timing, choose equipment and decide how much loot to risk. A player should enjoy the game without paying, trading or knowing what a blockchain is.

**Current build.** Single player, connected regions, Kael, combo attacks, rolling, stamina, flasks, bonfires, chests and the Warden. Keyboard, touch and controller paths exist. No persistent progress, multiplayer or settlement yet. Performance and combat feel need device tests.

## Reading order

1. [Combat and equipment](combat.md) covers the solo foundation.
2. [Dark Zone](dark-zone.md) owns run rules, visibility and extraction.
3. [Items and economy](economy.md) covers crafting, demand and market rules.
4. [Ownership and settlement](ownership.md) covers USDC, NFTs and recovery.
5. [Parallel work](roster.md) proposes boundaries, shared examples and acceptance tests.

**Status convention.** Decisions reflect owner direction. Proposals and tests are starting points for evaluation. Open questions have no approved default. An example number is never a production constant.

## Current rules

- No character levels or XP progression. Solo exploration and the Dark Zone share equipment progression.
- Players can trade functional gear with each other. Include purchased equipment in the same power checks as earned equipment.
- The Dark Zone death rule is settled. Outside it, the original currency loss without reclaim needs reconsideration now that Gold represents USDC. See [ownership](ownership.md).
- Existing engineering safeguards apply throughout. No stack, token network, vendor, fee schedule or launch date is selected here.
