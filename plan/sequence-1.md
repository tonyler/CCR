# Sequence 1: Varnholde

**Status: in production. Top priority.** Owned by the director. This is the shared contract for everyone building it.

## What the owner wants to see

A living village: streets, crossroads, neutral people walking around, real buildings and new assets. The prologue plays inside it from start to finish.

## Player flow

| # | Beat | Type |
|---|---|---|
| 0 | Walk through the busy village to Kael's yard (director's addition, the owner may drop it) | Playable |
| 1 | Sparring with wooden swords in the yard | Playable |
| 2 | Cavalry raid (`prologue-yard-raid.json`) | Cutscene |
| 3 | Shuttered streets to the square | Playable |
| 4 | Hanging and sky-vow (`prologue-square.json`), then stop at an end card | Cutscene |

## Access

- Opens with `?seq1`. The default game does not change until the owner says so.
- The village is its own level, not part of the open world.

## Layout

Metres, x east, z south. The camera looks north (-z).

| Place | Around (x, z) | Notes |
|---|---|---|
| East gate, start | 30, 0 | Way in |
| Market Street | east to west along z = 0 | Main street, 6-7 m wide, stalls |
| Great Crossroads | 0, 0 | Four ways, landmark in the middle |
| Square | 0, -18 | Stage origin `square`, gallows on the north side |
| Well Crossroads | -18, 0 | Second junction, well, side lanes north and south |
| Kael's yard and house | -34, 4 | Stage origin `yard` |
| Side lanes | from both crossroads | At least two dead ends or loops worth a look |

Stage files keep their own local coordinates; the level adds the stage origin. The layout may move when it looks better on screen: change `content/village/varnholde.json`.

## Look

- Weathered walled town built over the fallen world: timber and old stone, slate and thatch, reused scrap metal, broken old columns.
- North side of a street: tall facades. South side: low walls, fences and stalls, so nothing hides the player.
- Before the raid: warm late afternoon, lit windows, smoke, laundry, awnings, people working and talking.
- After the raid: cold dusk, shutters closed, few people hurrying indoors, a dropped lantern, distant drums.
- No grey boxes, flat ground or placeholder shapes in anything shown to the owner.

## Neutral people

- 14 to 20 on screen on a phone at most, at least 5 looks: merchant, elder, woman with basket, labourer, child.
- They walk routes, pause, turn to look and step aside. They cannot be attacked and never block the path.
- A few short lines when close.

## Budget

- Village art is a separate chapter pack under `assets/chapter1/`, loaded only for `?seq1`, at most 2 MB gzip.
- The default first load grows by at most 20 KB gzip.
- Phone view must not draw more than the heaviest place in today's map (`tools/measure/baseline.md`).

## Who owns which files

| Role | Delivers | Files |
|---|---|---|
| Models | Buildings, props, street ground, people, unarmed Hero and Kael, family, soldiers, portraits, chapter pack | `art/`, `assets/`, `plan/models.md` |
| Story | Village layout and routes as data, people's lines, stage and trigger points | `content/` |
| Combat | Level loading, collision, walking people, sparring in the yard, `?seq1` flow, build | `src/game.js`, `src/rules/`, `src/village/`, `build.mjs`, `tests/rules/`, `package.json` |
| Cutscenes | Runner, bridge, both scenes, the hand-over from sparring | `src/cutscenes/`, `tests/cutscenes/` |
| Interface | Phone dialogue, skip, hints, talk button, end card | `src/index.src.html`, `plan/interface.md` |
| Testing | Independent play-through, size and speed | `tools/measure/`, `tests/cheats/` |

Ask the file's owner for changes. Agree on asset IDs with Models and Story before using them.

## Order

1. **Walkable village:** layout data, level loading, first buildings and street ground, walking people.
2. **Story playing:** sparring, raid, walk, square.
3. **Polish and check:** Testing on phone size, then the director plays it and shows the owner.

Each step is a small pull request with a screenshot from the running game.
