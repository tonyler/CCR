# tools/measure

Measures whether a change made CCR heavier.

## Requirements

- Node.js 22+ (uses built-in `WebSocket`, no extra npm packages)
- An installed Chrome or Chromium binary (auto-detected, or set `CHROME=/path/to/chrome`)

## Usage

Measure the current `index.html`:

```sh
node tools/measure/measure.mjs
```

Rebuild first, then measure:

```sh
node tools/measure/measure.mjs --build
```

Compare two builds (HTML files or saved `--out` JSON reports) and mark what got worse:

```sh
node tools/measure/measure.mjs base.html head.html
```

Save a baseline to JSON and compare later:

```sh
node tools/measure/measure.mjs --out baseline.json
node tools/measure/measure.mjs baseline.json index.html
```

## What it measures

- **Size & gzipped size**: exact byte counts of `index.html`.
- **Title time (hint only)**: milliseconds until `Press any key or tap to begin` appears. Measured on the local machine with software WebGL, so treat it as a rough hint, never as phone speed.
- **Four fixed places**: `riverside`, `woods`, `cave`, `forge`. At each place, the script warps via `window.__g`, settles two warmup frames, and records one full steady-state frame's WebGL draw calls, triangles, Three.js geometry/texture counts, and JS heap size (when exposed by Chrome).

Count-type numbers (size, draw calls, triangles) repeat exactly across runs and are the primary regression signal.
