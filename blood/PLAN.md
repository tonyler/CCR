# Feasibility and plan

**Verdict: feasible, with a hand-written host layer.** Blood can hold the game's logic and CPU work. It cannot talk to the browser by itself.

## Verified on 26 December 2026 (Blood 0.0.23)

| Check | Result |
|---|---|
| Native hello world and test | pass |
| `wasm32-unknown` build, run in Node and Chrome | pass, no host imports |
| State kept between calls in a `@repr(C)` struct owned by the host | pass |
| `std.compress.deflate` in wasm, on the real shape data | 42 shapes, 55,835 vertices, 467,577 indices, 0 bytes different from the JS decoder |
| Build size | 75.5 KB wasm, 28.7 KB gzip (stage 0, includes inflate) |
| First wasm build time | about 19 s |

## Who does what

- **Blood:** game state, rules (combat, stamina, AI, shield, sparring), movement and collision, camera, level building, asset unpacking, cutscene and quest flow. Output is flat buffers and a draw list.
- **JavaScript host (new, small):** WebGL calls, loading files and pictures, touch, keyboard and gamepad input, sound, writing HUD text.
- **GLSL:** the shaders of `src/sh.js`, reused unchanged. Blood has no shader output for WebGL that we found.
- **HTML and CSS:** the HUD, dialogue and menus, reused from `src/index.src.html`.

The repository will report the line counts of Blood, JS and GLSL at every stage.

## What can match, and what cannot

- **Can match:** lighting, water, grass and pixel look (same shaders and art), rules and numbers, camera, touch controls, dialogue and cutscene flow.
- **Main risk:** the game uses three.js for render targets, shadows, instancing and culling. That must be rewritten by hand as raw WebGL, and small visual differences will come from there.
- **Cannot be Blood today:** DOM, WebGL, audio and input access (no JavaScript target, and `ui.web` is a 2D widget adapter), GPU shaders.
- **Limits:** WebAssembly is single-threaded. Blood is pre-alpha and breaks compatibility between versions, so the version is fixed at 0.0.23.

## Stages

Each stage is a pull request with screenshots next to the live demo.

1. **Scene and camera:** WebGL host, game shaders, textures, terrain, the village of Varnholde, follow camera.
2. **Hero and controls:** sprites and poses, movement, collision, touch, keyboard and gamepad, villagers.
3. **Combat:** port `src/rules/*.ts`, checked against the TypeScript rules with the same inputs.
4. **Story:** dialogue, goals, map, cutscenes, inventory, checkpoints.
5. **Polish:** side by side comparison, speed and size on a phone-sized screen.

Source to port: roughly 250 KB of dense JavaScript and TypeScript, plus 36 KB of shaders that stay as they are. This is a large job, not a quick one.
