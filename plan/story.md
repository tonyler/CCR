# Story & Campaign Bible

**Follow the [accepted route](roadmap.md) for geography and pacing.** Act timings below are earlier estimates. Names, side quests and exact lines are drafts.

## World and Tone

- **Post-apocalyptic fallen world:** The old civilization broke generations ago. Survivors scavenge roads, ruins and salvage to stay alive.
- **Grounded, melancholic, morally grey tone:** Nobody is purely good or evil. People make hard compromises to keep roofs standing and roads open. Short lines fit a phone (`MAX.line = 76`); characters say what they want, never lore speeches.
- **Magic in the world, never in the player's hands:** Magic explains creatures, strange silence and anomalies (such as the mirror lake). There is **no player spellcasting**. Combat stays grounded in steel, timing, stamina, block, parry and sprint (see [combat.md](combat.md)).
- **Originality:** Every name, faction and line is original.

## Proposed Original Names (open for owner approval)

| Role / Term | Current placeholder | Proposed original name | Note |
|---|---|---|---|
| The Dictator | Warden of the Forge | **Archon Varos** | Iron-fisted ruler at Cinder Hall |
| Starting City | City square | **Varnholde** | Weathered walled town with Kael's home |
| Secret Brotherhood | Brotherhood | **The Briar Pact** | Hidden magical-creature order plotting dominion |
| Hollow soldier | `hollow` | **Relic Husk** | Matches v2 sprite sheet |
| Bonfire | `bonfire` | **Wayfire** | Road camp/hearth |
| Ashen Knight | `Ashen` | **The Runner** (or custom Hero) | Starts unarmed, earns gear along the way |
| Kael's family (7) | Family | **Bren** (father), **Lina** (mother), **Elder Toma** (grandpa), **Dara, Jori, Mina, Tov** (siblings) | Warm on first play; clues pay off in Act 3 |

## Core Premise & Twist (decided)

Across the valley, **Archon Varos** rules from **Cinder Hall** with brutal discipline, using human soldiers alongside loyal magical creatures. Every surface sign paints Varos as a cruel dictator crushing ordinary people.

The player begins unarmed beside childhood friend **Kael**—not as a chosen hero, but as Kael's **sidekick**. After Varos's cavalry raids Kael's home and hangs all seven members of his family in Varnholde's square, Kael vows revenge. The hero decides to follow him during preparations in Sequence 2.

Mid-way through the 2-hour journey, **Kael is killed** in a scripted scene before the solo duel believing his family were innocent. Alone, you push onward—and uncover two truths that invert everything:

1. **The Dictator's peace:** Varos's harsh rule was the only thing keeping humanity and the world's magic in a fragile balance.
2. **The family's secret:** Kael's family were secretly **magical creatures** belonging to **The Briar Pact**, an order plotting for creatures to rule the world. Kael never knew because **he was human**—and that is why Varos's captain spared his life in the square.

You still refuse to turn back because you swore a vow to your dead friend. At **Cinder Hall**, you kill Varos. In a dying cutscene, Varos calls you a fool who never understood what you broke. The fragile harmony collapses overnight: raids, theft, murder, hostile humans and wild creatures erupt everywhere. **The Dark Zone begins.**

---

## 2-Hour Campaign Structure *(pacing estimates, not yet playtested)*

### Prologue: Varnholde (~10–15 min) — *New biome*

| Beat | Type | What happens | Gameplay / clue |
|---|---|---|---|
| 1. Kael's yard | Playable + banter | Hero and Kael (both unarmored) spar playfully with wooden swords. Warm glimpse of Kael's 7-member family. | Tutorial: hit, block, parry, roll. Replay clues: grandpa hums to crows; mother hides a charred iron charm; father warns Kael away from the cellar. |
| 2. Cavalry raid | In-engine cutscene (`prologue-yard-raid.json`) | Varos's cavalry and soldiers storm the yard, shove Hero and Kael into the dirt (`SHOVED DOWN`), burst inside and drag all 7 family members out like dogs. | First sight of army gear and cruelty. |
| 3. Walk to the square | Playable | Shaken and unarmed, Hero and Kael hurry through terrified, shuttered streets toward the square. | Walk tutorial + rising dread (slammed shutters, dropped lantern, distant drums). |
| 4. The hanging & sky-vow | In-engine cutscene (`prologue-square.json`) | Captain flanked by soldiers and loyal magical creatures reads the sentence. All 7 are hanged. Soldier asks about Kael; Captain replies: *"Leave the human boy."* Army and crowd leave. Kael kneels (`KNEEL`), stares skyward (`SKY VOW`), swears revenge. Hero silently puts a hand on his shoulder. Fade out. | Key seed planted (`human boy`). Sequence 2 opens at the empty house, then the village smith. |

### Act 1: On the Run (~25 min) — *Sidekick to Kael*

**Biomes:** `ASHEN RIVER`, `GRAVEWOOD`, **Millford Camp** *(new survivor camp)*

- **Mood:** Cold river fog, autumn smoke, empty wagons, fearful whispers. You stay behind Kael's shoulder; he takes the lead in every scene.
- **Bonding beats:** First camp fire at the bridge—sharing stale bread, Kael quietly polishing his wooden practice ring as a keepsake. At Millford Camp, Kael insists on trading his boots to buy bandages for an injured runner.
- **Camps & mini-boss:**
  - **River Toll Post:** Patrol camp blocking the east road.
  - **Mini-boss — Tax Captain Hale:** Collects grain and iron by force; executes a deserter in view. Reinforces *"Varos is a monster."*
- **Environmental cues:** Torn arrest notices, burned roadside shrines, locked supply chests stamped with Varos's crest.
- **Side quest:** **The Lamps Below** ([the-lamps-below.json](../content/quests/the-lamps-below.json)) — Osk & Maren. Grounded human grief that shows Kael's hatred of lies, sharpening the Act 3 irony.

### Act 2: The Iron Border (~25 min) — *Sidekick to Kael*

**Biomes:** `FROSTFALL PASS`, **Sunken Mire / Border Ruins** *(new biome)*

- **Mood:** Cutting wind, wet ash, wooden stakes marking patrol lines. For the first time, you see **humans and loyal magical creatures** fighting side by side under Varos's banner.
- **Bonding beats:** In a wind-break cave before the pass, Kael admits he sometimes forgets his youngest sibling's voice. You promise he will never have to carry the war alone.
- **Camps & mini-bosses:**
  - **Kennel Outpost:** Mixed camp where human soldiers leash and feed Cinder Hounds.
  - **Mini-boss — Handler Vex:** Commands two loyal magical beasts with whistles and collars. Drops a ledger noting *"stray pact sightings near Varnholde."* (Too cryptic to decode yet.)
  - **Mini-boss — Border Commander Dorin *(mid-game scripted boss)*:** At the Frostfall gate the commander kills Kael before the fight. Kael dies believing his family innocent. Hero swears to finish it. Checkpoint, then a solo duel.

### Act 3: Behind the Curtain (~35 min) — *Solo*

**Biomes:** `THE UNDER-ROAD`, `THE STILLMERE`, **Drowned Archive / Quiet Hamlet** *(new biome)*

- **Mood:** Silence feels different now. No Kael beside you—camps are quieter, lines are rarer, music thins. Every discovery lands heavier because you are alone.
- **The double inversion (environmental storytelling + notes + witnesses):**
  - **Quiet Hamlet:** A village that *thrives* on Varos's harsh road patrols. An old smith tells you: *"Before Varos, beasts took a child every winter and men stole the rest."*
  - **Drowned Archive & Briar Pact Hideout:** Hidden underground chambers bearing the **exact same carved thorn mark** hidden in Kael's mother's charm.
  - **Mini-boss — Pact Envoy:** A shape-shifting magical creature speaking calmly in a human voice, carrying sealed letters naming **Bren and Lina** of Varnholde as trusted sleepers—and noting *"the adopted human son remains blind; keep him ignorant."*
  - **The Mirror Lake (`THE STILLMERE`):** Kael's face—and the truth—wait at the water's edge. Hero pauses, refuses to turn back, and grips the steel harder.
- **Side quest idea:** *Salt for the Watch* — deliver medicine to a fearful checkpoint soldier whose family lives behind Varos's wall; shows ordinary people terrified of Varos ever falling.

### Act 4: The Seat of Power (~25 min) — *Solo*

**Biomes:** **Populated capital and outer fortress walls** → `CINDER HALL`

- **Mood:** Heavy iron gates, silent banners, disciplined sentries who do not taunt you—they simply stand their post like men holding back a flood.
- **Camps & mini-boss:**
  - **Gatehouse Barrack:** Loyal human/creature defenders who mourn Commander Dorin.
  - **Mini-boss — The Shield Captain:** Last loyal officer before the forge doors. Says quietly before falling: *"You think you're freeing them."*
- **Final Boss — Archon Varos (`CINDER HALL`):** Grounded, disciplined duel testing every combat verb. Varos fights with precision, not wild rage.
- **Ending Cutscene — *The Collapse*:** As Varos dies, the great seal breaks. Dying words: Varos calls you a fool who killed the cage-keeper because you loved a lie. Outside the hall, torches flare wrong, drums break rhythm, creatures turn wild, and humans draw blades on neighbors. Raids, theft and murder spill across the valley. **Dark Zone begins.** Develop a playable aftermath proposal alongside it.

---

## Sequence 1 as built (`?seq1`)

Lines, people, objects and fights: `src/village/story.json`. Scenes: `content/scenes/`.

1. **Gate and market (day).** Neighbours talk about levies, Husks and the captain riding in.
2. **Kael's yard.** Supper for eight, the bolted cellar, sparring.
3. **Raid.** Lamps are set all round the house; grandpa is gagged for humming.
4. **Five fights (dusk).** Husks at the well, Husks in the north lane, an army hound, soldiers holding the street, a sergeant with a shield.
5. **Square and vow.**

**Planted, never explained (pays off in Act 3):** no thorn over Kael's door; no candles bought; a ring of burnt oil and lamps over the ropes; the crow tied with red thread; soldiers told not to mark Kael and not to meet the family's eyes; the sergeant's warning not to open anything under the house; an old soldier: Varos hanged for one thing only.

---

## Cutscene & Portrait Alignment (`plan/cutscenes.md` PR #9)

All prologue scripts under `content/scenes/` follow the PR #9 timeline format (`version: 1`, `cast`, `segments`, `cues`, `onEnd`) and respect `content/check.mjs` line limits (`MAX.line = 76`).

| Scene file | Key portraits | Key poses |
|---|---|---|
| `content/scenes/prologue-yard-raid.json` | `HERO`, `KAEL CALM`, `FATHER`, `MOTHER`, `GRANDPA`, `CAPTAIN` | `wood_sword`, `SHOVED DOWN` |
| `content/scenes/prologue-square.json` | `HERO`, `KAEL GRIEF`, `KAEL SKY VOW`, `CAPTAIN` | `walk`, `run`, `stagger`, `KNEEL`, `SKY VOW`, `hand_on_shoulder` |

*Note:* `content/scenes/` files are drafts ready for `CCR · Cutscenes` and `CCR · Models` once portrait/pose IDs are baked into `assets/assets.json`.

## Open Decisions for the Owner

1. **Proposed names:** Approve or swap **Archon Varos**, **Varnholde**, **The Briar Pact**, and the 7 family member names.
2. **Dark Souls term replacements:** Confirm replacing `hollow` → **Relic Husk**, `bonfire` → **Wayfire**, `Ashen` → **The Runner** across repo/UI later.
3. **Osk choice memory (`The Lamps Below`):** Should telling Osk the truth vs. lying be referenced in an Act 3 witness line?
