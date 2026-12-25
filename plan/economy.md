# Items and economy

## Decisions

- Until the game is close to finished, Gold is plain game currency with no real value. Test Gold never becomes USDC, and balances are wiped before real money is enabled.
- In the finished game Gold represents USDC, with no separate game token. Players then earn Gold only by selling goods to other players. Monsters, quests, NPC vendors and extraction never generate it.
- A player may acquire strong equipment from another player and use it to pursue valuable loot in the Dark Zone. Purchases cannot guarantee profit. A sale requires a willing buyer.
- Gear wears down and can be repaired. Blueprints have limited crafting uses. Exact costs, use counts and recipes remain open.
- Resource specialization should give players reasons to visit particular areas. Zone-exclusive ores are a candidate design. No specific ore table is approved.

## Proposed loop

A new player brings starter gear into the Dark Zone, extracts ore and chooses between repairing, crafting or listing it. A veteran needs the same ore for advanced maintenance. This gives newer players a potential customer even after veterans progress. Test the reverse direction too, where newcomers buy crafted gear to save time.

The first version has one zone without power brackets, so beginners and veterans gather ore in the same place. Check that beginners still get enough of it out. If not, [power brackets](dark-zone.md) are the first thing to reconsider.

Keep a usable starter set available at zero Gold. Test free starter repairs and non-transferable starter items. Prefer material repairs with no permanent destruction at zero durability. Confirm these rules before applying them to purchased equipment.

**Example simulation only.** A blueprint with two uses and enough material for one craft produces one item, consumes the recipe quantity and leaves one use. A failed craft consumes nothing. Listing the blueprint must expose remaining uses. A simultaneous craft and sale must resolve only once.

## What to measure

- Compare ore that only beginners use with ore that advanced repairs also need. Track how much of it beginners bring out compared with veterans in the same zone. Track actual sales, time to sale, unsold inventory and concentration among sellers.
- Count equipment produced versus equipment retired. Repairs consume materials but keep weapons circulating. Limited blueprints slow supply without removing existing weapons.
- Test zero buyers, abundant farmers and highly concentrated buyers. A new player must still be able to play with no sale. Separate hypothetical prices from completed trades.
- A marketplace fee is proposed. Model gross fees as settled trade volume times fee rate. Test thin markets, small trades and external transfers. No fee rate or earnings target is a gameplay rule.

Where the first test Gold comes from is open: if only sales create it, nobody can make the first purchase. Other open decisions include material fungibility, blueprint exhaustion, any recycling mechanism, first buyers' funding path and whether materials can be traded before crafting. See [ownership](ownership.md) for settlement boundaries.
