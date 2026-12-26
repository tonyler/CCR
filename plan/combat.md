# Combat and equipment

## Decisions

- Aim for the depth and atmosphere of Octopath Traveler's visual presentation with an original world and art. Keep combat in real time, demanding and readable. Avoid a sprawling build system.
- Core verbs are sprint, roll, parry and hit. Stamina constrains actions. Weapon choice and timing must matter even against expensive gear.
- Equipment changes stats. XP and skill trees are [undecided](README.md). Separate a weapon's attack speed, stamina use per hit, reach and effects. Support one-handed and two-handed use where applicable.
- Both stances are supported, in the style of Dark Souls: one-handed (weapon and shield) and two-handed. The player chooses in the inventory as part of the loadout. One-handed sword and shield is the default test loadout for block and parry.
- The stance changes only in the inventory, never during a fight. It is part of the loadout, so it is locked in the Dark Zone.
- A two-handed weapon has a weak block: it stops less damage and costs more stamina than a shield. It cannot parry. Exact numbers come from testing.
- Parry belongs to the shield, with one exception: the wooden training sword blocks and parries by itself, because Hero and Kael start in Varnholde without armor or shields.
- No passive shield protection from carrying a shield on the back. A shield parry can cost some health based on shield protection and stamina based on the enemy weapon.
- Snapshot the equipped items and resulting power on Dark Zone entry. The player cannot equip loot or substitute items during the run. See [run rules](dark-zone.md).

## Rules now in the game

Every number is in `src/rules/data.ts`. Times are in seconds.

**Commitment.** A started attack is finished. It can be left only late in its recovery: the light blows from .42 for a roll or the shield and from .38 for the next blow, the third blow from .70 for anything. A roll can become an attack or a block from .40 and another roll only at its end, .46. Drinking takes 1 second and holds until .92. A press up to .18 early is remembered, and one for the next blow up to .3, so a steady tap keeps the three blows going. The hero's blow also reaches someone standing diagonally in front: before, a blow at 1.8 to 2.1 m past the corner went through them.

**Shield.** One input. Pressing it opens a parry, holding it keeps the shield up. Keyboard K, right mouse button, gamepad LB. On a phone, the Block button. It has a bright ring for as long as a press would parry.

| Moment after the press | What happens |
|---|---|
| 0 to .04 | Shield on its way up |
| .04 to .22 | A blow from the front is parried |
| .22 to .62 | Missed: open and stuck, unless the button is still held, then the shield is up and blocks |
| .62 | Free again. A press within .4 only blocks |

- **Parry.** No damage, 20% of the stamina a block would cost, and the attacker stands open: Hollow 1.3, archer 1.3 (arrows are turned away too, which does not open an archer far off), wolf 1.2, Sentinel 1.5. Open enemies take 35% more damage.
- **Warden.** A parry ends his blow, fills his stagger by 80 of 150 and gives 25 stamina. Two parries, or one and enough damage, open him for 1.6. The shock wave of his slam can be blocked, not parried. Whoever the hammer itself struck is spared the wave.
- **Block.** Front half only. Walking 1.5 m/s. The shield takes 90% of the damage and 40% of the weight; the rest of the weight is stamina.
- **Guard break.** When a block costs more stamina than is left: half the damage comes through and the player stands open for .9. It leaves the player spent to nothing, see Stamina. The same for every kind of gear.
- **Stamina.** Nothing comes back during an attack, roll, drink, parry or guard break, nor for .6 counted from the moment it was spent. The wait runs on during the move, so after a blow the bar moves again as soon as the hero is free, and being hurt does not start the wait over. Then 26 a second, a fifth of that behind the shield. Spent to nothing, also by a broken guard: 1.9 from the last spending (1 after a sprint), and no move that costs stamina until 15 is back. The shield cannot be raised either.

**What you defend with** (`GEAR`):

| | Damage stopped by a block | Weight it takes (the rest is stamina) | Parry |
|---|---|---|---|
| Shield, one-handed weapon | 90% | 40% | Yes |
| Two-handed weapon | 60% | 15% | No, the button only blocks |
| Wooden sword | 50% | 10% | Yes, same timing as the shield |

It changes only with free hands and no enemy near (`Sim.equip`). In the open game there is no inventory yet, so players always have the shield outside sparring. In Sequence 1 the bag decides it, see below. Attack speed does not depend on it yet.

**Sprint.** Hold Roll: the roll starts on the press and runs on into a sprint at 6.2 m/s (running is 4.4) for 18 stamina a second. It ends on release, when the stick is let go, during any other move, and at no stamina. After running out, a new press is needed. Kael keeps up. The legs follow the ground really covered, in every direction, so nobody skates or runs on the spot.

**Sparring.** Hero against Kael with wooden swords (`src/rules/spar.ts`). Blows push and stagger but take no health; stamina is real. Lessons in order: hit 3 times, block 2, parry 2, roll through 2. Kael stands still for the first, then swings every 1.6 with .5 of warning. A parry opens him for 1. After the last lesson it goes on until stopped. An enemy coming near stops it at once. Try it with `?spar` in the address. The wooden swords come from their own pack, `assets/spar/`, fetched only for sparring; until it is there, or if it fails to load, steel is drawn. Kael's lines are placeholders for the story.

## Tuning, before and after

| | Before | Now |
|---|---|---|
| Player health | 120 | 100 |
| Flask | 58 at .34 | 40 at .55 |
| Attack damage | 21 / 24 / 38 | 20 / 22 / 34 |
| Attack lands at | .075 / .075 / .15 | .16 / .15 / .28 |
| Next blow from | .20 / .20 / .36 | .38 / .38 / .70 |
| Attack stamina | 15 each | 18 / 20 / 30 |
| Roll | 22 stamina, safe for .32 | 28 stamina, safe for .24 |
| Stamina for a dodged blow | 22 | 12 |
| Stamina a second | 42, and 8 during moves, at once | 26, .6 after it was spent, none during moves |
| Early press remembered | .25 | .18, for the next blow .3 |
| Hollow | 68 health, 14 damage | 100 health, 25 damage |
| Archer | 46, 12 | 60, 22 |
| Wolf | 42, 15 | 56, 25 |
| Sentinel | 170, 20 and bash 11 | 210, 40 and bash 24 |
| Warden | 820, slam 34, sweep 25, wave 16 | 580, slam 42, sweep 32, wave 14 |
| Kael | 140 health, 10 and 11 damage | 120 health, 5 and 6 damage |

A Hollow, archer or wolf kills in 4 or 5 unblocked hits, the Sentinel and Warden in 3. The Warden has less health because the player hits less often.

Pretend players measure the balance (`tests/rules/bots.mjs`, 20 to 24 fights each, no Kael unless noted). They are not people; a playtest must confirm this.

| Fight | Mashing attack | Parry with human timing errors | Careful blocking |
|---|---|---|---|
| One Hollow | wins 96%, 23% health left | 100%, 95% left | |
| Two Hollows | 13%, 29% with rolls | 100% | |
| Sentinel | 0% | 100% | 96%, or 54% when every opening is hit until the stamina is gone |
| Warden | 0% | 80% | 92%, but 2.6 times as long |
| Warden with Kael | 0% | 85% | 95% |

Before, mashing won against one to three Hollows and the Sentinel with about all health left, and against the Warden half the time with Kael. Known weak spot: two wolves with Kael still fall to mashing, with 69% health left.

## Proposed first playable comparison

Keep the existing bridge, companion, enemy tells and flask controls as a baseline. Use the same encounter for both loadouts. Start with one quick short weapon and one slow long weapon. Show reach, attack commitment and stamina cost in the equipment preview.

In the first 30 seconds, approach one enemy, read the wind-up, choose a defense and punish the opening. The second swing should create a real choice between damage and keeping enough stamina to escape.

Test a light and a heavy incoming attack against the same shield, then repeat with another shield. Record health lost, stamina spent, time to recover and whether the next input was accepted. Check keyboard, touch and gamepad separately. Avoid changing enemy timing between tests.

## Sequence 1

Varnholde (`?seq1`) uses the same rules. The words are the Story's, in `content/chapters/sequence-1.json` and `src/village/story.json`.

- **No fight before the vow.** Until the friends have seen the gallows and gone home there is only the lesson with wooden swords. Soldiers they pass do not attack.
- **The gear.** The chest at home puts a sword, a shield and a padded coat in the bag (`src/rules/bag.ts`). The game says how to open it, and the way on opens once all three are worn. Each thing has a number of its own, and the bag refuses the same number twice.
- **What gear does.** The numbers are in `src/rules/bag.ts`: the sword's edge, the shield as in the table above, the coat's share of damage taken.
- **The fights** are in `src/village/fights.js`, in order: four through the city to the Hill Gate, then five up the farm hill by night, a fire to rest at, and the captain at the outer wall last. Enemies wait until the player comes near or strikes one: a blow wakes them all, from any side. A fight must be won before the next one appears.
- **Falling** brings the player back just before that fight, with the gear. The browser keeps the place and the bag, so a reload does too. `?seq1=new` starts over.
- **Trying one part:** `?seq1=dusk`, `home`, `city` or `hills`, the last two with `&at=N` for the fight. These save nothing.

The code and places are a file of their own, `seq1/seq1.js`, fetched only with `?seq1`. `node build.mjs` writes it together with `index.html`; commit both.

## Open

- Parry, block and stamina are defined above and need a playtest by people. Still open: a picture of its own for the guard (it borrows frames of the first swing).
- Set gear power weights only after testing reach, effects, burst damage and protection together. A cheap armor set must not hide an overpowering weapon.
- Decide Kael's role in competitive areas, if any. Avoid assuming solo companion behavior transfers to PvP.
