# CCR: ASHEN PATH

A small action game that runs in a web browser. It pairs hand-shaped pixel art characters with a softly lit 3D world, and slow, careful, souls-like fighting.

This is an early prototype, shared to get honest opinions on the idea before more is built.

**[▶ Play now](https://tonyler.github.io/CCR/)**

[![The first bridge](media/bridge.jpg)](https://tonyler.github.io/CCR/)

## Play

**[Play it in your browser](https://tonyler.github.io/CCR/)**, on a phone or a computer. Nothing to install and no account needed. The first load is about 4 MB, then press any key or tap to begin.

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Move | WASD or arrow keys | Left thumb | Left stick |
| Attack | Click or J | Attack | X or RB |
| Roll | Space or Shift | Roll | B |
| Heal | F | Flask | Y |
| Rest, open, read | E | Button appears when close | A |
| Map | M | Tap the small map | |
| Light: change mood | L | In the map | |

**First goal:** follow the gold dot on the small map to the forge in the east.

## What is in it now

- **One connected map**, walked in every direction with no loading between areas: riverside, autumn woods, snow and ice, a crystal cave and a lava forge. Caves have more than one way out.
- **Fighting** with three-hit combos, a dodge roll, stamina and limited healing. Attacks are announced before they land.
- **Five opponents:** hollow soldiers, archers, shield bearers, wolves and one boss, the Warden of the Forge.
- **Kael**, a companion who follows and fights beside you.
- **Bonfires** to rest at and return to, chests, signs, and a map where you choose your next place.
- **Mirror-like water** that ripples when you wade through it.

| | |
|---|---|
| ![Lake and autumn woods](media/lake.jpg) | ![Frostfall](media/frostfall.jpg) |
| ![Gravewood](media/gravewood.jpg) | ![The forge](media/forge.jpg) |

## Where it could go

None of this is built yet. It is the part we want reviewed.

- **A solo story world:** quests, side missions, dialogue, levels and loot, all playable alone.
- **A Dark Zone for real players:** the best loot is here, and so is everyone else. Team up, or turn on each other. Loot only counts once you get out with it.
- **The link between them:** the story world makes you stronger, and the Dark Zone is where you risk it.

How we plan to build it safely is in the **[build rules](buildrules.md)**. Reviews of those are welcome too.

## Questions for reviewers

1. After five minutes, did you want to keep going? What made you stop?
2. Does the fighting feel fair and responsive?
3. Did you know where to go?
4. Does the Dark Zone idea make you more or less interested? Would you play the story alone?
5. Browser game, or something you would rather install?
6. Which device did you use, and did it run smoothly?

Please answer in a new [issue](../../issues), one per person.

## Known limits

- Slight frame drops on some phones while walking.
- Progress is not saved. Closing the page starts over.
- Single player only.

## For developers

Everything ships as one HTML file, drawn with [Three.js](https://threejs.org) and custom shaders.

```sh
npm install
npm run build   # writes index.html
```

- `src/`: game code, shaders and the page itself
- `assets/`: packed models, textures and characters used by the build
- `tools/pack.mjs`: squeezes the 3D shapes into `assets/assets.json` (needs `meshoptimizer` 0.22 and the original, larger files)
- `art/`: the Blender and Node scripts that made those assets, for reference. They expect the original working folders, so they do not run from here as they are.
