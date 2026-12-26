#!/usr/bin/env bash
# Wooden-sword sparring pictures for the armoured Hero and Kael -> assets/spar/ (loaded only when sparring).
# Same file layout as assets/chapter1/: cast.json {pal, atlas}, cast.webp (indices), cast_n.webp (half-size normals).
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
mkdir "$scratch/work"
cd "$scratch/work"   # sprites.mjs bakes into ../out/spr
rig="$root/art/sprites.mjs"
node "$rig" list-spar | xargs -P "${JOBS:-$(nproc)}" -n 4 node "$rig" bake
python3 "$root/art/finalize-atlas.py" --spr-dir "$scratch/out/spr" \
    --width 2048 --webp-quality 100 --webp-method 6 --out-dir "$scratch/packed"
out="$root/assets/spar"
mkdir -p "$out"
cp "$scratch/packed/ix.webp" "$out/cast.webp"
cp "$scratch/packed/h4.webp" "$out/cast_n.webp"
node -e 'const fs=require("fs"),d=process.argv[1],J=f=>JSON.parse(fs.readFileSync(d+"/"+f));fs.writeFileSync(process.argv[2],JSON.stringify({pal:J("pal.json"),atlas:J("atlas.json")}))' "$scratch/packed" "$out/cast.json"
