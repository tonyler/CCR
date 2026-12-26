# Cutscenes

**Status: proposed design.** Covers the lightweight in-engine cutscene runner, timeline data schema, skip and handoff rules, and exact integration hooks across the team. No `src/game.js` edits are made in this branch.

## Goals and constraints

- **Live in-engine only.** Every cutscene runs in the Three.js scene with live pixel sprites, water reflections, shadows, particles and shaders. No pre-rendered video.
- **Data-driven and testable.** Cutscenes live as plain JSON under `content/cutscenes/` and are executed by a small headless runner in `src/cutscenes/runner.js`, wired to the renderer through a thin adapter (`src/cutscenes/bridge.js`). Schema, timing, choice routing and skip final-state commits run under `node --test` with no browser required.
- **Solo and story mode only.** Cutscenes never pause or hijack the shared Dark Zone (`plan/dark-zone.md`). Any trigger inside a Dark Zone run is ignored.
- **Small bundle impact.** No third-party timeline library; reuse existing `Spr`, `Ent`, `RG` lighting moods, `#fade`, `#dlg`, `#area`, particles and Web Audio `sfx`.

## Architecture

```
content/cutscenes/*.json   ──►  src/cutscenes/check.mjs  (offline schema & asset validator)
                           ──►  src/cutscenes/runner.js  (pure state machine, cue clock, skip resolver)
                                         │
                                         ▼ (thin host interface)
                                src/cutscenes/bridge.js  ──►  src/game.js + UI + audio
```

1. **Runner (`src/cutscenes/runner.js`).** Pure JS/TS module with zero DOM or Three.js imports. Owns the active scene state (`idle | playing | wait_input | wait_choice | fading_out`), timeline cursor, parallel track interpolation, actor walk-waypoint progress, pause-on-dialogue gates, and deterministic skip commit.
2. **Bridge (`src/cutscenes/bridge.js`).** Implements the narrow host adapter against `src/game.js` (camera override, actor movement/poses, mood override, VFX/SFX, fade, dialogue/skip UI).
3. **Validator (`src/cutscenes/check.mjs`).** Runs in CI alongside `content/check.mjs`. Verifies every cutscene file against known places (`content/places.json`), sprite looks, pose IDs, audio cues, Story dialogue length limits (`MAX.line = 76`, `MAX.choice = 30`), and valid skip end-states.

## Timeline schema (`content/cutscenes/<id>.json`)

A cutscene is a list of **segments** (ordered beats) so dialogue pauses, choices and choreography stay easy to read, diff and test without hand-computing brittle global timestamps. Within a segment, **cues** run in parallel from `at` (seconds from segment start); the segment advances once all its blocking cues finish (or `wait` resolves).

```json
{
  "id": "warden_aftermath",
  "version": 1,
  "area": "CINDER HALL",
  "skippable": true,
  "skipMode": "toEnd",
  "letterbox": true,
  "hideHud": true,
  "camBlendIn": 0.45,
  "camBlendOut": 0.55,
  "cast": {
    "hero": { "bind": "hero" },
    "kael": { "bind": "kael" },
    "warden": { "bind": "warden", "optional": true },
    "osk": { "spawn": "hollow", "at": [41.5, 1.8], "face": -1, "temp": true }
  },
  "segments": [
    {
      "id": "approach",
      "cues": [
        { "type": "fade", "at": 0, "to": 0, "dur": 0.35 },
        { "type": "mood", "at": 0, "preset": "cinder", "grade": [0.92, 0.94, 1.02], "ray": [0.55, 0.50, 0.65], "exp": 0.92, "dur": 1.2 },
        { "type": "music", "at": 0, "mode": "dark", "gain": 0.6, "dur": 0.8 },
        { "type": "cam", "at": 0, "focus": { "actor": "hero", "dx": 1.4, "dz": -0.4 }, "zoom": 0.86, "pitch": 0.42, "dur": 1.4, "ease": "smooth" },
        { "type": "move", "at": 0.1, "actor": "hero", "to": [[43.0, 1.8], [45.2, 1.6]], "speed": 2.4, "faceEnd": 1 },
        { "type": "move", "at": 0.25, "actor": "kael", "to": [[42.2, 2.3]], "speed": 2.6, "faceEnd": 1 }
      ]
    },
    {
      "id": "vow",
      "cues": [
        { "type": "pose", "at": 0, "actor": "hero", "pose": "kneel", "mode": "hold", "view": 0, "face": 1 },
        { "type": "sfx", "at": 0.12, "name": "thud" },
        { "type": "say", "at": 0.35, "who": "kael", "text": "The forge is out. Feel the air?", "wait": "input" }
      ]
    },
    {
      "id": "sky_rage",
      "cues": [
        { "type": "pose", "at": 0, "actor": "hero", "pose": "sky_vow", "mode": "hold", "view": 0, "face": 1 },
        { "type": "cam", "at": 0, "focus": { "actor": "hero", "dy": 0.8 }, "zoom": 0.78, "pitch": 0.36, "dur": 0.9, "ease": "out" },
        { "type": "shake", "at": 0.18, "amp": 0.28, "kick": [0, -2.5] },
        { "type": "sfx", "at": 0.18, "name": "betray" },
        { "type": "vfx", "at": 0.2, "kind": "burst", "actor": "hero", "n": 18, "color": [1.8, 1.2, 0.45] },
        { "type": "wait", "at": 0, "dur": 1.6 }
      ]
    },
    {
      "id": "recover",
      "cues": [
        { "type": "pose", "at": 0, "actor": "hero", "pose": "idle", "mode": "loop" },
        { "type": "mood", "at": 0, "release": true, "dur": 0.8 }
      ]
    }
  ],
  "onEnd": {
    "actors": {
      "hero": { "at": [45.2, 1.6], "face": 1, "pose": "idle" },
      "kael": { "at": [42.2, 2.3], "face": 1, "pose": "idle" }
    },
    "despawnTemp": true,
    "setFlags": { "warden_aftermath_seen": true }
  }
}
```

### Cue reference

| Cue `type` | Fields | Behavior |
| --- | --- | --- |
| `cam` | `focus` (`{ x, y?, z }` or `{ actor, dx?, dy?, dz? }`), `zoom?` (`0.72..1.35`, multiplies `DIST`), `pitch?` (`0.32..0.68` rad), `dofActor?` / `dofZ?`, `dur` (`0` = hard cut), `ease` (`linear\|smooth\|in\|out`) | Overrides `camx/camy/camz`, `DIST`, `PITCH`, DoF focus `uFz` and tree-cutout target `uHero`. Keeps `PXS` integer so pixel sprites stay crisp (world zooms smoothly around sprites; optional integer `pxScale` only on `dur: 0` cuts). |
| `place` | `actor`, `at: [x, z, y?]`, `face?` (`-1\|1`), `view?` (`0\|1\|2\|3`) | Instant snap via `put()` (use under fade or at scene start). |
| `move` | `actor`, `to: [[x, z], ...]`, `speed`, `faceEnd?`, `viewEnd?`, `stopPose?` | Walks/runs waypoints inside the fixed 120 Hz step using `e.move(...)`, preserving ground height, bridges, water ripples, snow footprints and footstep SFX. Segment waits until arrival (with stuck timeout safety). |
| `face` | `actor`, `face?` (`-1\|1`), `view?` (`0\|1\|2\|3`), `toward?` (actor ID) | Turns actor immediately or triggers `turn` animation. |
| `pose` | `actor`, `pose`, `mode` (`once\|hold\|loop\|reverse`), `view?`, `face?`, `speed?`, `startAt?` | Drives custom or existing atlas animations without auto-reverting to `idle` while `mode: "hold"` or `"loop"`. See *Custom cutscene poses* below. |
| `look` | `actor`, `alpha?`, `tint?` (`[r,g,b]`), `ph?` (`0..1`), `dur?` | Smoothly animates existing `Spr` uniforms (`uAlpha`, `uTint`, `uPh`) for fades, ghostly appearances or ember/rage glow. |
| `say` | `who`, `text` (or `storyRef: "<quest>:<scene>:<idx>"`), `wait` (`input\|auto`), `dur?`, `minHold?` (`0.25`) | Displays dialogue box via Interface hook. `wait: "input"` pauses segment completion (leaving idle/held poses, camera settle, water, fire and particles live) until tap/confirm. |
| `choice` | `prompt?`, `options: [{ text, set?, goto }]` | Pauses timeline and presents 2 choices matching Story's schema (`MAX.choice = 30`). Sets flags and jumps to the target segment ID. |
| `mood` | `preset?` (`river\|gravewood\|frostfall\|cinder`), `sun?`, `sky?`, `gnd?`, `fog?`, `ray?`, `grade?`, `skt?`, `exp?`, `dur`, `release?` | Blends a lighting/color-grade override on top of biome `cur` in `mood()`. `release: true` blends back to the live biome mood. |
| `fade` | `to` (`0..1`), `dur`, `color?` (`#07070a` default) | Drives `#fade` overlay opacity and transition duration. |
| `title` | `heading`, `sub?`, `won?`, `dur?` | Triggers the existing `#area` cinematic title banner. |
| `vfx` | `kind` (`flash\|burst\|gust\|drop`), `at?` / `actor?`, params | Calls existing engine VFX (`flash`, `burst`, `gust`, `drop`). |
| `shake` | `amp`, `kick?: [x, y]`, `buzz?: ms` | Adds screen shake (`G.shake`), spring kick (`kick`) and optional haptics (`buzz`). |
| `sfx` | `name`, `args?` | Plays a Web Audio cue via `sfx(name, ...args)`. |
| `music` | `mode?` (`keep\|silent\|river\|gravewood\|frostfall\|dark`), `gain?`, `ambientGain?`, `dur?` | Shifts or ducks the procedural soundtrack (`MU`) and river/wind loops cleanly. |
| `wait` | `dur` | Explicit beat pause in seconds. |

## Custom cutscene poses

Today `step()` (`src/game.js:458`) forces any non-`FREE` animation back to `'idle'` once `e.t >= e.dur`, and `place()` (`src/game.js:467`) drives `e.s.set(e.a, ...)`.

To support expressive story choreography cleanly:

1. **Pose lock flag on actors (`e.cutPose`).** While a cutscene drives an actor with `{ pose, mode, speed }`:
   - `once`: advance `t` from `0` to `dur`, then clear `cutPose` and return to `idle`.
   - `hold`: advance `t` from `0` to `dur`, clamp `t = dur` (same pattern as `dead`), and hold the final frame until another `pose` or `move` cue replaces it.
   - `loop`: advance `t = (t + dt * speed) % dur`.
   - `reverse`: advance `t` from `dur` down to `0` (lets a single `kneel` clip also play as stand-up without authoring a second clip!).
2. **View fallback keeps `assets.json` small.** `Spr.set(a, f, back)` already falls back from `a+view` to `a+'0'`. Most cutscene poses only need view `0` (three-quarter front, flipped left/right with `uFlip`). Add view `1` (back) or `2/3` only when a shot specifically needs it.
3. **Safe dev fallback.** If a script references a pose name not yet baked into `ASSETS.atlas[type]`, the bridge logs a one-time warning and falls back to a declared stand-in (`rst` for `kneel`, `hurt` for `slump`, `idle` otherwise) so timelines can be blocked and tested before art lands.

## Skip and clean handoff back to gameplay

### Skip rules

- **Accidental-skip guard.** On touch, keyboard (`Esc`) and gamepad (`Start`/`Menu`), skipping uses either a short **hold-to-skip** (`0.5s` progress ring on the Skip pill) or a single tap that reveals "Tap again to skip". Normal dialogue advance (`Tap` / `E` / `Space` / `Click` / `A`) never skips the whole scene.
- **`skipMode: "toChoice"` (default whenever an unresolved `choice` segment lies ahead).** Skipping fast-forwards all visual cues up to the next `choice` segment, snaps cast/camera/mood to that segment's start state, and presents the choice so no narrative decision is bypassed.
- **`skipMode: "toEnd"` (no unresolved choice).** Brief fade-out (`0.18s`), execute the deterministic end-state commit (`onEnd` actor positions, facings, temp actor cleanup, quest flags, mood/music release), snap camera to gameplay follow, fade back in (`0.25s`).

### Clean handoff checklist (runs on both normal finish and skip)

1. **State & UI:** restore `G.state = 'play'`, remove `body.cutscene`, hide letterbox bars, skip pill and dialogue box.
2. **Input hygiene:** clear `buf = ''`, `bufT = 0`, call `letGo()` (clear held keyboard state) and ignore already-held touch/gamepad buttons until release so the final Advance/Skip tap never fires an attack or roll on frame 1.
3. **Actors:** clear `cutPose` on all bound actors, return `hero` and `kael` to `idle` (or `onEnd` pose/position via `put`), despawn `temp: true` cast actors via `s.kill()`, reset `CR` (Kael's breadcrumb trail) to `hero`'s new position so Kael doesn't warp across the map.
4. **Combat safety:** clear stray `shots`/`waves`, restore normal hit/damage handling, and grant nearby aggro enemies a brief recovery floor (`cd = Math.max(e.cd, 0.8)`) so the player is never hit on the first playable frame.
5. **Camera, mood & audio:** smoothly blend `cam` back to gameplay follow over `camBlendOut` (or snap immediately if hidden behind a fade), release mood/exposure override so `mood()` resumes biome blending, restore music/wind/river gains, clear `G.slow`.
6. **Callback:** resolve the `playCutscene(id, opts)` promise with `{ outcome: 'finished' | 'skipped', flags }` so the quest/story runner advances cleanly.

## Required hooks by owner

### 1. `src/game.js` (owner: CCR · Combat until `combat/split-rules` merges, then Indie Director)

Keep changes minimal (~40-60 lines) behind a single host adapter object passed to `src/cutscenes/bridge.js`:

- **Game state `'cutscene'`:**
  - `step(raw)` (`src/game.js:455-464`, and `Sim.step` in `src/rules/sim.ts` post-split): when `G.state === 'cutscene'`, bypass `heroStep`, `ai`, `stepShots`, `stepWaves`, and damage in `hurt()`; instead tick `cutscene.step(STEP)` so cast `e.move()`/`e.clampPos()`/`e.y` ground-following still run at 120 Hz.
  - `place(k, dt)` (`src/game.js:466-467`): if `e.cutPose` is set, drive `e.s.set(e.cutPose.pose, e.cutPose.t, e.cutPose.view ?? e.view)` and skip the auto-reset-to-idle check in `step()` (`line 458`). Also allow `e.s.u.uTint.value` to be driven by `e.tint`.
  - `tick(raw, dt)` (`src/game.js:363-365`): suppress automatic `#area` place banners and delayed Kael `say()` timers while `G.state === 'cutscene'`.
- **Camera override (`camera(dt)`, `frameG(dt)`, `src/game.js:498-508`):**
  - Accept an optional `camOverride = { x, y, z, zoom, pitch, focusX, focusY, focusZ, blend }` that smoothly overrides `camx/camy/camz`, `DIST * zoom` (recomputing `cam.fov` or zoom factor cleanly), `PITCH`, DoF `uFz` target (`focusZ` instead of `hero.iz`), and tree-cutout `uHero` (`focusX/Y/Z`).
  - Keep `water()`, `wetRect()`, `sunMap()`, and `lods` reading the overridden `camx/camy/camz` (already true for `sunMap` and `lods`; update `water()` line 387 to use `camz` instead of `hero.z` when overridden).
- **Lighting mood & audio overrides (`mood()`, `lightsUp()`, `frame()`, `src/game.js:196, 227, 477, 514`):**
  - Optional `moodOverride` blended into `cur` + exposure scale on `mComp.uniforms.uExp`.
  - Optional `musicOverride` (`mode` index / `silent`, gain multiplier) read by the `MU` interval (`line 227`) and ambient `river`/`wind` gains (`line 514`).
- **Input routing (`press()`, `keydown`, `pointerdown`, `pads2()`, `src/game.js:393-404`):**
  - When `G.state === 'cutscene'`, route confirm/tap/click/`E`/`Space`/`Enter`/Gamepad `A` to `cutscene.onAdvance()`, `Esc`/Gamepad `Start` to `cutscene.onSkipInput(pressed)`, and `1`/`2`/arrow keys to `cutscene.onChoiceInput(...)`. Block `toggleMap()` and prevent `again()` from firing.
- **Cast & world helpers exposed on the adapter:**
  - `spawnActor(type, x, z, y)` / `removeActor(ent)` (wraps `new Ent` + `put` / `s.kill`), `getActor(id)` (`hero`, `kael`, `warden`), `resetCrumbs()`, `clearCombat()`, `setFade(opacity, dur)`, `flash`, `burst`, `gust`, `drop`, `kick`, `buzz`, `sfx`, `area`.

### 2. Indie Director (custom cutscene poses in `art/sprites.mjs` -> `assets/assets.json`)

All pose clips bake through the existing `art/sprites.mjs` keyframe rig into `ASSETS.atlas[actor]`. Start with **view `0` only** (three-quarter front, auto-flipped via `uFlip`) to keep `assets.json` small; add view `1` (back) only if a storyboard requires it.

| Priority | Pose ID | Actors | Motion & hold target | Needed for |
| --- | --- | --- | --- | --- |
| P0 | `kneel` | `hero`, `kael` | Drop smoothly to one knee, weapon planted/lowered (~0.45s, holds final frame; plays in reverse to stand) | Bonfire oath, aftermath, mourning, inspecting shrines |
| P0 | `sky_vow` | `hero` | Head thrown back looking to the sky, torso arched, fists/blade raised in rage/vow (~0.65s, holds final frame) | Climax / Warden aftermath / rage beats |
| P0 | `slump` | `hero`, `kael`, `hollow` | Exhausted / wounded sit or collapse onto knees, head low (~0.55s, holds or slow-breathe loop) | Wounded companion, Osk by the lamps, defeat scenes |
| P1 | `look_up` | `hero`, `kael` | Standing still, head tilted upward toward cliffs/sky/monument (~0.35s, hold) | Landmark reveals, first sight of Cinder Hall / Frostfall |
| P1 | `reach` | `hero`, `kael`, `hollow` | Extend one hand forward to offer/take an object or point (~0.40s, hold) | Handing Osk Maren's oil jar, pointing toward the forge |
| P2 | `bow_head` | `hero`, `kael`, `hollow` | Quiet head-lower / solemn pause (~0.35s, hold) | Gravewood, reading markers, quiet endings |

Also needed from Indie Director as story NPCs expand:
- Optional speaker portraits (`ASSETS['face_<id>']`) for non-hero/kael speakers (e.g., `face_osk`, `face_warden`) with clean fallback to a silhouette or hidden `<img>` when `look === null`.

### 3. CCR · Story (`content/quests/*.json`, `plan/story.md`)

- **Cutscene reference on quest beats:** allow any quest `step` or `scene` in `content/quests/*.json` to declare an optional `"cutscene": "<cutscene_id>"` (e.g., `"on": "talk", "cutscene": "osk_return"` or `"scene": "told", "cutscene": "osk_leaves_cave"`).
- **Dialogue beat IDs (`storyRef`) or inline lines:** to avoid duplicating text between `content/quests/` and `content/cutscenes/`, allow a cutscene `say` or `choice` cue to reference a Story scene directly (`"storyRef": "the-lamps-below:told:0"`) OR hold Story-authored lines that pass `content/check.mjs` limits (`MAX.line = 76`, `MAX.choice = 30`).
- **Beat list for first playable cutscenes:** pick 2-3 high-impact scenes (for example: opening arrival at the bridge, Osk's reveal/departure in *The Lamps Below*, and the Warden of the Forge intro/aftermath) with speaker lines, emotional pose intents (`kneel`, `sky_vow`, `slump`), and flag outcomes.

### 4. CCR · Interface (`plan/interface.md`, `src/index.src.html` cutscene UI)

Extend the existing `#dlg` and `#fade` DOM elements (plus minimal CSS under `body.cutscene`) with:

- **HUD suppression & letterbox (`body.cutscene`):** fade out `#pl`, `#rt`, `#obj`, `#boss`, `#use`, `#ctl` (fight buttons and thumb stick), and animate subtle top/bottom cinema bars (`6%..8%` height, safe-area aware on notched phones) when `letterbox: true`.
- **Cutscene dialogue box (aligned with `plan/interface.md` Dialogue section):**
  - Tap-to-advance prompt indicator (small gold chevron/dot once `minHold` passes) — never auto-dismisses important story lines.
  - Supports `face: null` (hide portrait cleanly for notes/signs/narrator instead of reusing `face_hero`).
  - Two full-width choice buttons (`56px` tall, thumb-friendly) when a `choice` cue pauses the timeline; keyboard `1`/`2` + arrows/`E` and gamepad D-pad/`A`.
- **Skip control:**
  - Compact top-right pill (`Skip`, safe-area inset aware, >= `44px` tap target) visible whenever `skippable: true`.
  - Hold-to-skip progress fill (`0.5s`, works with touch hold, `Esc` hold, or Gamepad `Start` hold) — or tap-twice confirm on touch — to prevent accidental skips.
- **No overlap with portrait phone and landscape desktop layouts:** keep dialogue anchored low-center (`bottom` above safe area) and keep the upper 65%+ of the frame clear for characters and poses.

## Open questions and build order

1. **Skip gesture on phones:** prefer hold-to-skip (`0.5s` ring) or tap-twice ("Skip" -> "Tap again")? Default proposal: hold-to-skip (`0.5s`), with keyboard `Esc` hold matching.
2. **First vertical slice target (after `combat/split-rules` merges):**
   - Implement `src/cutscenes/runner.js` + `src/cutscenes/check.mjs` + unit tests first (zero `src/game.js` edits needed).
   - Coordinate the small `src/game.js` hook PR with Indie Director.
   - Author one end-to-end showcase cutscene (e.g., Warden intro/aftermath or Osk's departure) using `kneel` and `sky_vow` poses and verify on desktop + phone widths.

## What runs today

`src/cutscenes/runner.js` plays the scene files in `content/scenes/`. `src/village/level.js` is the host and opens scenes through `src/cutscenes/bridge.js`, which refuses them in a Dark Zone run. Check the files with `node src/cutscenes/check.mjs`.

- Cues: `say`, `choice`, `wait`, `move`, `pose`, `cam`, `fade`, `sfx`, `shake`, `music`, `mood`. The first three hold the clock.
- Skipping and watching leave the same actors, flags and screen behind.
- The host does not yet act on `choice` or `mood` (no scene needs a choice; the light changes after the raid).
