# Measure

Compares two built games: size, gzipped size, and how much each asks the graphics card to draw at the riverside, in the woods, in the cave and at the forge.

```
node tools/measure/measure.mjs before.html after.html
```

Needs Node 22 and Chrome or Chromium. If Chrome is somewhere unusual, set `CHROME=/path/to/chrome`. To compare with the live version: `git show origin/main:index.html > /tmp/before.html`.

| Option | What it does |
| --- | --- |
| none | Phone mode: 412x915, with the game's `?low` switch |
| `--desktop` | 1280x720 without `?low` |
| `--json` | Numbers for a script |

It ends with an error when a page fails to start, a page reports an error, a place is no longer where it was, or a count does not hold still.

## How to read it

- **Draw calls and triangles** are for one finished frame, after the hero has arrived and nothing is moving. "Heaviest frame on arrival" includes the shadows that are redrawn after a jump.
- **Time to title** is a hint about this computer at this moment. It says nothing about phone speed, and other programs change it a lot.
- The game gets a stand-in graphics card, which counts and draws nothing. Looks, shader faults, memory and frame rate are not checked.
- Phone and computer mode give different counts. Never compare one with the other.

## What it needs from the game

No new hook. It uses what is there: `window.__g` with `start`, `setQ`, `warp`, `snap`, `update`, `render`, `where` and `hero`, the address switches `?low`, `?raw` and `#step`, `window.__pause`, and the "Press any key" text in `#load`. If the split of `src/game.js` drops one, the tool stops and says which.
