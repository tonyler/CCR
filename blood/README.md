# Ashen Path, Sequence 1, in Blood (experiment)

A parallel experiment: how close can [Blood](https://blood-lang.org/) get to the live `?seq1` demo? Nothing outside this folder is changed, and the live game does not use it.

**Status: stage 1 (scene and camera).** The village renders in the browser, but there is no playable character or game loop yet. See [STAGE1.md](STAGE1.md) for the comparison and remaining visual gaps.

## What runs today

- Blood WebAssembly unpacks all 42 packed models, builds the village shapes and placement, terrain, material masks, foliage instances, and the scene camera pose.
- `web/main.js` is the browser host. It uses three.js for WebGL and the existing game's shaders and art for the scene. The host also owns browser image loading and render passes.
- `web/index.html` loads the complete static scene. `?low` uses the game's low quality foliage count; `?x=29&y=.39760074&z=1.15` chooses a camera target for visual checks; `?debug` shows build and frame timing on the scene.

## Build and check

Needs Blood 0.0.23, Clang 16+, `wasm-ld` (tested with LLVM 18 on Linux x86-64), Node.js, and this repository's npm dependencies.

```sh
cd blood
blood test --all-reaching
blood build ashen.root --target wasm32-unknown --emit cdylib -o web/ashen.wasm
node tools/verify-shapes.mjs ..     # Blood's output against the game's JS decoder, byte for byte
node tools/probe-build.mjs 1        # inspect the low quality village buffers
cd ..
node_modules/.bin/esbuild blood/web/main.js --bundle --format=esm --minify --outfile=blood/web/main.bundle.js
python3 -m http.server              # then open /blood/web/
```

If the linker is outside `PATH`, set `BLOOD_WASM_LD=/absolute/path/to/wasm-ld` for the build command. The checked-in `web/ashen.wasm` and `web/main.bundle.js` let reviewers run the stage without a local Blood installation. The page also loads the existing `assets/` and `src/village/` data from this repository.
