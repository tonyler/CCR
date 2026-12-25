# Dark Zone

## Decisions

Free entry in the sense that no purchase is required. Lock the equipped set through the run. Keep entry gear on death. Lose only the loot gathered during this run. Existing inventory and settled Gold stay safe. Successful extraction secures the haul.

Bushes hide players from nearby NPCs and players, with an exception for recent damage. Scavenging is intentional. A player can wait near a fight, take what remains and leave without winning a duel.

- Every player is alone by rule. There are no official teams. Friends may enter together and strangers may cooperate informally.
- Friends who enter together always start at the same spot.
- Friendly fire is always on.
- Entry gear cannot be dropped, swapped or lost during a run. Only items found on that run can be dropped.
- At least 20 players per zone from the first version, with a larger number later. The limit is a setting, not a constant in the code.

## Proposed for the first version

- Entry groups of up to four. Solo players start away from groups.
- An area about three times today's map, loaded in pieces, with many exits.
- Always open. Fill one zone before opening a second. Add enemies when few players are inside.
- No power brackets at first, since splitting a small population leaves zones empty. Matching by total equipped power was the earlier direction. Return to it once there are enough players.
- Gestures ("hello", "come", "peace") and dropping an item, instead of chat. Only an item found on this run can be dropped, never entry gear.
- Loot belongs to whoever picks it up first.
- Extraction takes four seconds and is heard nearby. Others learn which exit, not who. Walking away or being hit stops it.
- Attacking or being hit reveals a hidden player for two seconds to everyone in view. Friends do not see each other in bushes either.
- Moving through a bush shakes leaves. The server never sends the position or name of a hidden player to others, only a rough area: one square, 8 by 8 units, of a fixed grid (about two seconds of running across), at most once a second. The square must hold at least two bushes, otherwise nothing is sent, because one bush alone would give the player away.
- Losing the connection is not an escape. The character stands still in the zone for ten seconds and can be hurt. Returning in time continues the run. After that the run ends like a death: the haul drops, the entry gear is unlocked and kept. A leave that had already started goes on and can still be stopped by a hit. The server ends every run by itself, so entry gear never stays locked.

## Proposed run contract

1. Preview locked gear. Check eligibility and reserve equipped item IDs against simultaneous sale or withdrawal.
2. Enter with an empty haul. Camps, resources and bosses create contested opportunities. Pickups belong to the run until extraction.
3. Resolve one terminal outcome. Death removes the pending haul from the player. Extraction credits it once. Release the gear reservation on resolution. A lost connection requires a recovery rule, never an automatic duplicate grant.
4. Return to safety for repairs, gear changes, crafting and trading.

**Open for the owner:** who can loot a corpse (proposed: anyone, first come first served), exit time and whether a hit stops it, how long a hidden player is revealed, whether friends see each other in bushes, and the lost connection rule. The proposals above are settings in `server/src/config.ts`.

**Also open:** camping protections, durability on death and whether a broken item changes effective power mid-run.

## Open risks

Nothing is built against these yet. Measure first.

- **One person with several accounts.** They can fill places, scout, or feed deaths and loot to one another. Measure: accounts that repeatedly enter within seconds of each other, how often the same accounts meet, loot passed between them, deaths without a fight, and the share of places they hold.
- **A group blocking the exits.** With one zone and few exits, two groups of friends can hold them all. Measure: time each player spends near an exit without leaving, deaths and stopped leaves per exit, the share of kills at exits by the same players, and how many runs die within sight of an exit.

## Population and scarcity experiment

The owner proposed zone missions with camps and bosses, refreshes after distinct player deaths or a day change, and possibly a daily entry limit. The goal is to prevent uncontested boss farming. None of these triggers is final.

Compare two simulated rules on identical activity logs.

- A. Refresh after distinct deaths with a daily reset. Check colluding accounts, repeat deaths and players arriving just after reset.
- B. Unlimited attempts, a finite replenishing resource budget, modest solo activities and contested bosses gated by active participants. Check idle accounts and whether a quiet zone becomes pointless.

Start with one zone and no brackets. Compare solo, two rivals and a coordinated group. Track extracted units per active hour, time to first useful pickup, encounters per run and voluntary re-entry after death. Test whether a veteran can dominate beginners with an extreme loadout, since that decides whether brackets return. Keep thresholds, timers and resource budgets configurable.

**Failure signals:** repeated uncontested rare drops, empty zones with nothing useful to do, deliberate deaths outperforming encounters, or the same group controlling every exit.
