# Stage 1: village scene and camera

Stage 1 renders a fixed view of Varnholde at the same camera target and 640×360 canvas size as the live Sequence 1 demo. It is a scene viewer, not a playable port. The live game remains untouched.

| Live Sequence 1 | Blood stage 1 |
|---|---|
| ![Live scene at 640×360](reports/stage1/live-640x360.png) | ![Blood scene at 640×360](reports/stage1/blood-640x360.png) |

The live capture was taken at `?seq1&low&raw#step`, after entering the scene and setting the hero to `(29, .6)`. The Blood capture used `?low`, with camera target `(29, .39760074, 1.15)`. Both title/status overlays were hidden for the screenshots. The village composition, bridge, wall, market and camera angle are close. The Blood image has darker ground and grass that appears shorter and less dense. The live image also contains the hero, which belongs to stage 2. This is **not** a pixel match.

## Implementation boundary

- **Blood WebAssembly:** builds village shapes and their placement, terrain and masking textures, grass/flower/tree instance buffers, and camera pose. It also unpacks the game's 42 packed 3D models. The scene builder reports 43 populated shape slots, 309 placed prop instances, 80 terrain pieces and 150,858 grass tufts in low quality mode.
- **JavaScript and three.js:** load the existing art, issue WebGL draw calls, configure the original shaders, draw shadow and postprocess passes, and apply the pose to the browser camera. There are 1,837 Blood source lines and 82 compactly formatted authored JavaScript lines (18,288 bytes). The 254-line, 36,032-byte GLSL source at `src/sh.js` is reused by the bundle, not ported to Blood.
- **Still missing:** hero and movement, touch controls, combat, dialogue, quests and cutscene flow. Water, reflections, particles, character rendering and the full game lighting cycle are not yet matched in this viewer.

## Checks and measurements

| Check | Result |
|---|---:|
| Blood tests (`blood test --all-reaching`) | 2 passed |
| Packed shape comparison against JS (`node tools/verify-shapes.mjs ..`) | 42 shapes; 55,835 vertices; 467,577 indices; 0 differences in 5 data channels |
| Grass near camera, Blood vs live | 1,148 tufts in both; same mean size 0.515565855 and mean base height 0.340322050 |
| Blood WebAssembly file | 227,727 bytes; 70,372 bytes gzip |
| JavaScript bundle, including three.js and game shaders | 526,999 bytes; 139,461 bytes gzip |
| Two compiled files together | 754,726 bytes; 209,833 bytes gzip, excluding existing game assets |
| Blood scene build on browser load | 806 ms in one measured load |
| First browser frame in that load | 1,031 ms, including initial shader work |
| Repeated render + GPU sync, five samples | median 17.0 ms; range 5.8–35.1 ms |

Browser timing was measured at 640×360 in OpenBot's Linux browser with software WebGL. It is a local comparison, not a phone performance claim. The first frame includes startup costs, while repeated samples use an already loaded scene. Repeated reloads triggered WebGL context loss and automatic restoration in that browser; a fresh load still rendered successfully. The live demo, measured in the same browser with its full game renderer, took 15.8–50.5 ms on four warm samples after a much slower first call; the two renderers do different work, so that range is context rather than a speed ranking.

The matching grass instance data isolates the remaining grass difference to rendering or pass setup, not Blood's grass placement. The next visual pass should compare shadow maps and foliage shader uniforms against the live renderer before work on movement. The main game's size budget is unaffected by this branch.
