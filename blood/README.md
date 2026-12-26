# Ashen Path, Sequence 1, in Blood (experiment)

A parallel experiment: how close can [Blood](https://blood-lang.org/) get to the live `?seq1` demo? Nothing outside this folder is changed, and the live game does not use it.

**Status: stage 0 (feasibility).** There is no playable game here yet. See [PLAN.md](PLAN.md).

## What runs today

- `src/models.blood` unpacks all 42 packed 3D shapes of the game in WebAssembly.
- `src/camera.blood` is the follow camera.
- `web/index.html` draws a few of those shapes with a **test shader**, not the game's look.

## Build and check

Needs Blood 0.0.23, Clang 16+ and `wasm-ld` (tested with LLVM 18 on Linux x86-64).

```sh
cd blood
blood test
blood build ashen.root --target wasm32-unknown --emit cdylib -o web/ashen.wasm
node tools/verify-shapes.mjs ..     # Blood's output against the game's JS decoder, byte for byte
cd .. && python3 -m http.server     # then open /blood/web/
```
