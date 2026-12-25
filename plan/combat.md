# Combat and equipment

## Decisions

- Aim for the depth and atmosphere of Octopath Traveler's visual presentation with an original world and art. Keep combat in real time, demanding and readable. Avoid a sprawling build system.
- Core verbs are sprint, roll, parry and hit. Stamina constrains actions. Weapon choice and timing must matter even against expensive gear.
- Equipment changes stats. XP and skill trees are [undecided](README.md). Separate a weapon's attack speed, stamina use per hit, reach and effects. Support one-handed and two-handed use where applicable.
- Both stances are supported, in the style of Dark Souls: one-handed (weapon and shield) and two-handed. The player chooses in the inventory as part of the loadout. One-handed sword and shield is the default test loadout for block and parry.
- The stance changes only in the inventory, never during a fight. It is part of the loadout, so it is locked in the Dark Zone.
- A two-handed weapon has a weak block: it stops less damage and costs more stamina than a shield. It cannot parry. Parry belongs to the shield. Exact numbers come from testing.
- No passive shield protection from carrying a shield on the back. A shield parry can cost some health based on shield protection and stamina based on the enemy weapon.
- Snapshot the equipped items and resulting power on Dark Zone entry. The player cannot equip loot or substitute items during the run. See [run rules](dark-zone.md).

## Proposed first playable comparison

Keep the existing bridge, companion, enemy tells and flask controls as a baseline. Use the same encounter for both loadouts. Start with one quick short weapon and one slow long weapon. Show reach, attack commitment and stamina cost in the equipment preview.

In the first 30 seconds, approach one enemy, read the wind-up, choose a defense and punish the opening. The second swing should create a real choice between damage and keeping enough stamina to escape.

Test a light and a heavy incoming attack against the same shield, then repeat with another shield. Record health lost, stamina spent, time to recover and whether the next input was accepted. Check keyboard, touch and gamepad separately. Avoid changing enemy timing between tests.

## Open

- Define parry timing, failed parries, stamina exhaustion, unshielded reactions and any separate block action.
- Set gear power weights only after testing reach, effects, burst damage and protection together. A cheap armor set must not hide an overpowering weapon.
- Decide Kael's role in competitive areas, if any. Avoid assuming solo companion behavior transfers to PvP.
