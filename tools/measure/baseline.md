# Baseline, 2026-12-25

The game at commit 3c6e998. The public page served the same file, byte for byte, on that day. Rebuilding from `src/` gives the same file too.

## Size and drawing

| | Phone mode, draw calls | Phone mode, triangles | Computer mode, draw calls | Computer mode, triangles |
| --- | ---: | ---: | ---: | ---: |
| Riverside | 379 | 595,372 | 400 | 1,562,023 |
| Woods | 297 | 577,986 | 294 | 1,376,025 |
| Cave | 128 | 102,248 | 133 | 154,316 |
| Forge | 201 | 341,172 | 174 | 490,352 |

`index.html` is 5,426,112 bytes. Gzipped at the strongest level it is 3,762,151 bytes. GitHub Pages sent 3,783,771 bytes.

## How the tool was checked

- Three comparisons of the file with a copy, one after the other: every count was the same in all six measurements. They took 60, 32 and 54 seconds on a busy shared machine.
- A changed build with one extra object of 1,000 triangles at the forge: the tool showed +1 draw call and +1,000 triangles there, and no change at the other places. The machine was overloaded and it took 74 seconds.
- A broken page and a page without `window.__g`: both end with an error that names the cause.
- An earlier version of the tool that used a real graphics context, with drawing skipped and shaders emptied, gave the same phone counts. No fully drawn run was completed.

An earlier, unmerged measurement gave higher computer counts (441, 347, 233 and 210 draw calls; 964,929 triangles in the cave). It never let the game take a step after moving the hero, so in the cave it also counted the hidden outside world, and it drew only a few frames. Copying that behaviour here gives 442, 351, 231 and 207. Use the table above.

## Playing the public page at 412x915

Run on https://tonyler.github.io/CCR/ in Chrome on a server without a graphics card, not on a phone. The hero was only moved with the controls, never placed by a script.

| Step | Real touches, picture not drawn | Second browser, simulated touches, picture lost |
| --- | --- | --- |
| Start | One tap. Hero at 120 health, 100 stamina | Space key |
| Fight | Hollow soldier defeated, 3 taps on attack, 27 health lost | Hollow soldier defeated, 6 taps, no health lost |
| Enter the cave by the west mouth | Yes | Yes |
| Leave it again | Yes | Yes |

- **Console errors in the first run:** one kind, the missing `favicon.ico` (404), reported twice. It does no harm. No error came from the game.
- **With the picture drawn:** started with one tap and began walking under the stick, with no game error in the first six minutes. Each frame took many seconds without a graphics card, so the fight and the cave were not reached this way.
- **Suspicion, not a proven fault:** in the second browser the graphics connection was lost while loading. It logged four shader errors with empty messages and the world stayed white, while the game went on underneath with no word to the player. The likely cause is that browser on that overloaded server. Worth one try on a real phone: leave the game for another app and come back.

**Not checked:** a real phone, frame rate, how it looks, sound, controller, the other cave, the Warden, chests, bonfires, flask, map, and dying and starting again.
