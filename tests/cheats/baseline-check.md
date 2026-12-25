# Live Baseline Check — 2026-12-25

- **Target:** `https://tonyler.github.io/CCR/` (public prototype on `main`)
- **Viewport:** `412x915` (`devicePixelRatio: 1`)
- **Result:** PASS (0 console errors, 0 uncaught page errors, 0 browser diagnostic errors)

## What was actually run

1. **Load & Start (`412x915`):**
   - Loaded `https://tonyler.github.io/CCR/` cleanly at `412x915`.
   - Title screen reached ready state (`"Press any key or tap to begin"`, game state `"title"`).
   - Pressed `Space` to start; state transitioned to `"play"`, hero spawned at `(-6.6, 0.3, -1.7)` with `120` HP, `100` stamina, outdoors (`inCave: 0`).
2. **Combat:**
   - Walked west using keyboard movement (`KeyA`/`KeyW`/`KeyS`) to the nearest Hollow soldier at `(-17.6, 0.3, -0.6)`.
   - Attacked using `KeyJ`: landed 3 hits (enemy HP `68 -> 0`, `dead: true`, `kills: 1`), took return damage (hero HP `120 -> 106`), stamina consumed (`100 -> 59.3`).
3. **Enter & Leave Cave:**
   - Walked northwest to the west cave mouth `(-24.5, -9.3)` and walked inside to `(-24.58, 0.3, -9.45)`: confirmed `inCave: 1`, interior blend `uIn: 1.0`, place index `6` (Crystal Cave).
   - Walked south back out of the cave mouth to `(-24.58, 0.33, -7.99)`: confirmed `inCave: 0`, `uIn: 0.09`, place index `1` (outdoors).
4. **Console & Runtime Errors:**
   - Monitored `console.error`, `window.onerror`, `unhandledrejection`, and browser `diagnosticErrorCount`: all `0`.

## What was not checked

- Physical touch controls (virtual thumbstick, touch Attack/Roll/Flask buttons) and gamepad input—only keyboard controls (`WASD`, `Space`, `KeyJ`) were driven in this browser run.
- Real mobile phone hardware FPS, thermal behavior, and audio playback.
- Other cave mouths, the Warden of the Forge boss fight, chests, bonfires, flask healing, map overlay UI, lighting toggle, and death/respawn flow.
- Any server, multiplayer, or Dark Zone functionality (not implemented yet).
