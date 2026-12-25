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
| Roll. Hold to sprint | Space or Shift | Roll | B |
| Block: hold. Parry: press just before a blow lands | Right click or K | Block | LB |
| Heal | F | Flask | Y |
| Rest, open, read | E | Button appears when close | A |
| Map | M | Tap the small map | |
| Light: change mood | L | In the map | |

**First goal:** follow the gold dot on the small map to the forge in the east.

## What is in it now

- **One connected map**, walked in every direction with no loading between areas: riverside, autumn woods, snow and ice, a crystal cave and a lava forge. Caves have more than one way out.
- **Fighting** with three-hit combos, a dodge roll, sprint, block, parry, stamina and limited healing. Attacks are announced before they land.
- **Five opponents:** hollow soldiers, archers, shield bearers, wolves and one boss, the Warden of the Forge.
- **Kael**, a companion who follows and fights beside you.
- **Bonfires** to rest at and return to, chests, signs, and a map where you choose your next place.
- **Sparring** with Kael and wooden swords, for practice: [add `?spar` to the address](https://tonyler.github.io/CCR/?spar). It will open the story later.
- **Mirror-like water** that ripples when you wade through it.

| | |
|---|---|
| ![Lake and autumn woods](media/lake.jpg) | ![Frostfall](media/frostfall.jpg) |
| ![Gravewood](media/gravewood.jpg) | ![The forge](media/forge.jpg) |

## Current plan

None of this is in the game yet. **Decided** comes from the owner. **Proposed** is a starting point we will test. **Open** still needs an answer.

### The idea

A free action RPG in the browser. Alone or with Kael, you explore, fight and follow a story. When you want more risk, you enter the **Dark Zone**: a shared area with better loot, where other players can help you, rob you, or do both.

### The Dark Zone

**Decided**

- Everyone is on their own. There are no official teams.
- Friends can still go in together, and they always start at the same spot. Strangers can cooperate too.
- Your weapon always hurts everyone, friends included. That risk is the point.
- Bushes hide you.
- At least 20 players in one zone from the first version, and more later.
- Dying costs you what you found on that run. The gear you brought in stays yours. Loot is safe once you get out with it.

**Proposed**

- Friends enter in groups of up to four. Solo players start away from groups.
- A zone about three times the size of today's map, with many exits. Leaving takes a few seconds and can be heard nearby.
- The zone is always open, so there is no waiting for a match. One zone fills before a second opens, and more enemies appear when few players are inside.
- Simple gestures such as "hello", "come" and "peace" instead of chat. Loot belongs to whoever picks it up first.
- Attacking or being hit shows you briefly, even inside a bush.

### Story and world

**Decided:** a story mode with quests, side missions, dialogue and cutscenes, in the same world and art style. **Open:** the story itself.

### Build order

1. **Separate the fighting rules from the drawing**, with automatic tests. The game must play exactly as it does now.
2. **Deepen the fighting:** sprint, block, parry, and two weapons that feel different. The first quests are written alongside.
3. **First Dark Zone** for 20 players: cooperation, betrayal and getting out alive.
4. **Bags, saved progress and trading** with plain Gold that has no real value.
5. **Real money last.** Gold backed by USDC and items as NFTs come only when the game is close to finished, after a legal check and an independent security review. Test Gold will never turn into real money.

### Still open

- Should there be XP and skill trees, or should only equipment make you stronger?
- What do you lose when you die outside the Dark Zone?

More detail: [product plan](plan/README.md), [who builds what](plan/roster.md) and [build rules](buildrules.md).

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
npm test        # checks the fighting rules, needs Node 22.18 or newer
```

- `src/`: game code, shaders and the page itself
- `assets/`: packed models, textures and characters used by the build
- `tools/pack.mjs`: squeezes the 3D shapes into `assets/assets.json` (needs `meshoptimizer` 0.22 and the original, larger files)
- `art/`: the Blender and Node scripts that made those assets, for reference. They expect the original working folders, so they do not run from here as they are.
