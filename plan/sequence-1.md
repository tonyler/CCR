# Sequence 1: Varnholde

**Status: first version is live at `/seq1`. Second version is in production, top priority.** Owned by the director. This is the shared contract for everyone building it.

## Owner direction (second version)

- Less fighting at the start. The friends do not fight Varos's forces until they want revenge.
- After the deaths they go home for real weapons and armour. Picking them up and equipping them teaches the inventory.
- A cutscene explains how to reach Varos.
- Then the game proper: reach a guarded way out, fight, climb the hills as night falls, and get completely outside the city walls.
- The sequence must be longer.
- Dialogue uses normal, modern English that is easy to understand.

## Player flow

| Part | # | Beat | Type |
|---|---|---|---|
| A. Home | 1 | Walk through the busy village to Kael's yard | Playable, no combat |
| | 2 | Sparring with wooden swords | Playable tutorial |
| | 3 | Cavalry raid | Cutscene |
| | 4 | Shuttered streets to the square. Soldiers and closed doors, no fights | Playable, no combat |
| | 5 | Hanging and sky-vow | Cutscene |
| B. Gear up | 6 | Go back home at dusk | Playable, no combat |
| | 7 | Take a real weapon and armour; the game shows them entering the inventory | Tutorial |
| | 8 | Open the inventory and equip them; the change shows on the characters | Tutorial |
| | 9 | How to reach Varos: out of the city, over the hills, past the walls | Cutscene |
| C. Break out | 10 | Cross the city to the guarded gate to the hills. First real fights | Playable |
| | 11 | Climb through terraces and farms as night falls | Playable |
| | 12 | Get through the outer wall. End card | Playable, short scene |

Director's proposals, open to the owner's change:

- **Length:** 20 to 30 minutes for a first play, mostly in part C. Measure it in play-throughs.
- **Fights:** the five fights now in parts A move to part C, reworked for their new places. Part C adds hill and farm fights and a guard captain at the outer wall.
- **Husks before the vow:** none. The first blade drawn in anger comes after part B.
- **Sparring** stays as the only combat lesson before the vow. Part C's first fight is small, so the real weapon can be learned safely.

## Gear and inventory (first version of the system)

- A small inventory: weapon slot, armour slot, a bag list and the flask. No crafting, trading or durability yet.
- Each item has a unique ID, as [ownership.md](ownership.md) expects later.
- The tutorial cannot be failed or skipped past without gear equipped. Works with touch, keyboard and controller.
- Part C keeps the equipped set after death and on reload of a checkpoint.

## Access

- Opens at `/seq1` (`?seq1`). The default game does not change until the owner says so.
- The village and the hills are their own levels, not part of the open world.

## Layout

Village (parts A, B and the start of C): unchanged. Metres, x east, z south. The camera looks north (-z).

| Place | Around (x, z) | Notes |
|---|---|---|
| East gate, start | 30, 0 | Way in |
| Market Street | east to west along z = 0 | Main street, 6-7 m wide, stalls |
| Great Crossroads | 0, 0 | Four ways, landmark in the middle |
| Square | 0, -18 | Stage origin `square`, gallows on the north side |
| Well Crossroads | -18, 0 | Second junction, well, side lanes north and south |
| Kael's yard and house | -34, 4 | Stage origin `yard` |
| Side lanes | from both crossroads | At least two dead ends or loops worth a look |

New for part C, laid out by Story with Combat: the guarded hill gate, the climb (farm terraces, barns, orchards, field walls, still inside the city), and the outer wall gate. Checkpoints at each.

## Look

- Weathered walled town built over the fallen world: timber and old stone, slate and thatch, reused scrap metal, broken old columns.
- North side of a street: tall facades. South side: low walls, fences and stalls, so nothing hides the player.
- Before the raid: warm late afternoon, lit windows, smoke, laundry, people working and talking.
- After the raid: cold dusk, shutters closed, few people, a dropped lantern, distant drums.
- The climb: dusk turns to night as the player goes up. Moonlight, lanterns, farm fires, the city lights falling away below.
- No grey boxes, flat ground or placeholder shapes in anything shown to the owner.

## Words

- Normal, modern English. Short sentences. No old-fashioned grammar or wording.
- Keep names and world terms (Varos, Varnholde, Wayfire, Husk) and make each clear from context the first time.
- Covers every visible line: dialogue, scenes, examine text, goals, tutorial hints and end cards.

## Neutral people

- 14 to 20 on screen on a phone at most, at least 5 looks.
- They walk routes, pause, turn to look and step aside. They cannot be attacked and never block the path.
- A few short lines when close.

## Budget

- The default first load grows by at most 20 KB gzip. About 18 KB is already used, so new sequence code and data **load only for `/seq1`**. Combat does this first.
- Art stays in chapter packs under `assets/chapter1/`, at most 2 MB gzip per pack. The hills may be a second pack, loaded when needed.
- Phone view must not draw more than the heaviest place in today's map (`tools/measure/baseline.md`).

## Who owns which files

| Role | Delivers | Files |
|---|---|---|
| Models | Weapons and armour (worn on the characters and as item icons), hill and farm art, gates, guards, night look of props | `art/`, `assets/`, `plan/models.md` |
| Story | Plain-English rewrite, new flow, hill layout as data, route cutscene script | `content/`, `src/village/story.json`, `src/village/varnholde.json` |
| Combat | Lazy loading, moving the fights, inventory and equip rules, hill level, night, checkpoints | `src/game.js`, `src/rules/`, `src/village/*.js`, `build.mjs`, `tests/rules/`, `package.json` |
| Cutscenes | Updated raid and square scenes, route cutscene, outer wall ending | `src/cutscenes/`, `tests/cutscenes/` |
| Interface | Inventory and equip screens, tutorial hints, touch controls | `src/index.src.html`, `plan/interface.md` |
| Testing | Independent play-through, length, size and speed | `tools/measure/`, `tests/cheats/` |

Ask the file's owner for changes. Agree on asset and item IDs with Models and Story before using them.

## Order

1. **Words and pacing:** plain-English rewrite, fights removed from part A, lazy loading.
2. **Gear up:** items, inventory, equip tutorial, route cutscene.
3. **Break out:** hill gate, climb, night, outer wall.
4. **Polish and check:** Testing on phone size, then the director shows the owner.

Each step is a small pull request with a screenshot from the running game. `/seq1` stays playable after every merge.
