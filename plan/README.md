# CCR · Ashen Path | Product plan

**Start with the [accepted roadmap](roadmap.md) (26 December 2026).** It sets chapter boundaries, mobile requirements, responsibilities and acceptance criteria for #52–59. Read [the prototype overview](../README.md) and [build rules](../buildrules.md) first. These documents describe intended behavior. They do not authorize deployment, purchases, wallet creation or real transactions.

**Direction.** A free browser action RPG with pixel characters in a richly lit 3D world, with a story mode and a shared Dark Zone where other players can help or betray you. Learn a few actions, master timing, choose equipment and decide how much loot to risk. A player should enjoy the game without paying, trading or knowing what a blockchain is.

**Current build.** Single player, connected regions, Kael, combo attacks, rolling, stamina, flasks, bonfires, chests and the Warden. Keyboard, touch and controller paths exist. No persistent progress, multiplayer or settlement yet. Performance and combat feel need device tests.

## Reading order

1. [Combat and equipment](combat.md) covers the solo foundation.
2. [Dark Zone](dark-zone.md) owns run rules, visibility and extraction.
3. [Items and economy](economy.md) covers crafting, demand and market rules.
4. [Ownership and settlement](ownership.md) covers USDC, NFTs and recovery.
5. [Team and work](roster.md) covers who owns what, the working rules and shared test cases.

**Status convention.** Decisions reflect owner direction. Proposals and tests are starting points for evaluation. Open questions have no approved default. An example number is never a production constant.

## Current rules

- Solo exploration and the Dark Zone share equipment progression. **Reopened:** the owner has asked for XP and skill trees, while earlier notes ruled out character levels. The recommendation is equipment only, so new players can compete. Do not build either until the owner decides.
- Story, quests, side missions, dialogue and cutscenes are part of the game from the start.
- USDC and NFTs come only when the game is close to finished. Until then Gold is plain game currency with no real value.
- Players can trade functional gear with each other. Include purchased equipment in the same power checks as earned equipment.
- The Dark Zone death rule is settled. Outside it, what a player loses is open.
- Existing engineering safeguards apply throughout. The proposed tools are listed in the build rules. No token network, vendor, fee schedule or launch date is selected.

## Long-term systems order

For the immediate production order follow the [campaign and device milestones](roadmap.md#production-order).

1. Separate the combat rules from the drawing, with tests. Behavior stays identical.
2. Sprint, block, parry and two distinct weapons. First quest content alongside.
3. First Dark Zone for at least 20 players, on a test copy.
4. Inventory, saved progress and trading with plain Gold.
5. USDC and NFTs, after a legal check and an independent security review.
