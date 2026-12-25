# Story content

Quests, dialogue and places as plain data. **The game does not read these files yet.**

```sh
node content/check.mjs     # missing lines, dead ends, unknown places
node content/check.test.mjs       # proves that the check notices broken quests
```

## Places

`places.json` lists what a quest may use. All of it is on today's map: area names, character looks and spots. `at` is `[x, z]` in the game's own coordinates and marks the object itself, so stop the player beside it.

## Quests

One file per quest in `quests/`. The player moves from step to scene to step until an ending.

| Part | Holds |
|---|---|
| `start` | The first step |
| `flags` | What the game remembers, with every allowed value |
| `speakers` | Name on screen and `look`, one of the existing characters. `null` means no portrait |
| `steps` | `goal` for the top of the screen, `place`, what starts it (`on`: `read`, `talk` or `rest`) and the `scene` to play |
| `scenes` | `lines` in order, then `to` or at least two `choices`. A choice can `set` a flag |
| `endings` | Two short lines for the area banner |

`to` is written `step:id`, `scene:id` or `end:id`.

Length limits are in `check.mjs`. They follow the longest texts the game already shows.

## What the game needs before this can be played

- Lines that wait for a tap. Today a line disappears after 4.6 seconds.
- Two choice buttons for thumb, keyboard and gamepad.
- One hollow that stands still, does not fight and cannot be hurt: Osk. No new art.
- A talk can start only when no enemy nearby is fighting.
- Kael stands up for scenes if they were beaten in a fight.
- The quest must not replace the main goal. The player picks which one to follow.
- Osk moves to the boat once `osk` is `told`, and stays below once it is `lied`.
