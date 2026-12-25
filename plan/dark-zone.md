# Dark Zone

## Decisions

Free entry in the sense that no purchase is required. Lock the equipped set through the run. Keep entry gear on death. Lose only the loot gathered during this run. Existing inventory and settled Gold stay safe. Successful extraction secures the haul.

Bushes hide players from nearby NPCs and players, with an exception for recent damage. Scavenging is intentional. A player can wait near a fight, take what remains and leave without winning a duel.

- Every player is alone by rule. There are no official teams. Friends may enter together and strangers may cooperate informally.
- Friends who enter together always start at the same spot.
- Friendly fire is always on.
- At least 20 players per zone from the first version, with a larger number later. The limit is a setting, not a constant in the code.

## Proposed for the first version

- Entry groups of up to four. Solo players start away from groups.
- An area about three times today's map, loaded in pieces, with many exits.
- Always open. Fill one zone before opening a second. Add enemies when few players are inside.
- No power brackets at first, since splitting a small population leaves zones empty. Matching by total equipped power was the earlier direction. Return to it once there are enough players.
- Gestures ("hello", "come", "peace") and dropping an item, instead of chat.
- Loot belongs to whoever picks it up first.
- Extraction takes a few seconds and is heard nearby.
- Attacking or being hit reveals a hidden player briefly. Moving through a bush shakes its leaves. The server never sends the exact position of a hidden player to others.

## Proposed run contract

1. Preview locked gear. Check eligibility and reserve equipped item IDs against simultaneous sale or withdrawal.
2. Enter with an empty haul. Camps, resources and bosses create contested opportunities. Pickups belong to the run until extraction.
3. Resolve one terminal outcome. Death removes the pending haul from the player. Extraction credits it once. Release the gear reservation on resolution. A lost connection requires a recovery rule, never an automatic duplicate grant.
4. Return to safety for repairs, gear changes, crafting and trading.

**Open:** who can loot a corpse, exact exit time, camping protections, disconnect grace, durability on death and whether a broken item changes effective power mid-run. Define who sees a recently damaged player, for how long, and how attacking from cover works.

## Population and scarcity experiment

The owner proposed zone missions with camps and bosses, refreshes after distinct player deaths or a day change, and possibly a daily entry limit. The goal is to prevent uncontested boss farming. None of these triggers is final.

Compare two simulated rules on identical activity logs.

- A. Refresh after distinct deaths with a daily reset. Check colluding accounts, repeat deaths and players arriving just after reset.
- B. Unlimited attempts, a finite replenishing resource budget, modest solo activities and contested bosses gated by active participants. Check idle accounts and whether a quiet zone becomes pointless.

Start with one zone and no brackets. Compare solo, two rivals and a coordinated group. Track extracted units per active hour, time to first useful pickup, encounters per run and voluntary re-entry after death. Test whether a veteran can dominate beginners with an extreme loadout, since that decides whether brackets return. Keep thresholds, timers and resource budgets configurable.

**Failure signals:** repeated uncontested rare drops, empty zones with nothing useful to do, deliberate deaths outperforming encounters, or the same group controlling every exit.
