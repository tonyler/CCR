# Models, sprites, poses and textures

**Status: handoff baseline & production plan.** Owned by **CCR · Models**. Covers the live HD-2D art pipeline, measured mobile bundle and GPU limits, a full inventory and visual quality audit of the handed-off `cast.mjs` workbench, and the prioritized modeling backlog. No changes to `src/`, `assets/assets.json`, or `index.html` are made in this branch.

## 1. Current art pipeline & mobile budget constraints

Everything ships in a single built `index.html` via `build.mjs` (`esbuild` + embedded `assets/assets.json`). Every sprite, normal map, material tile, and 3D world prop adds directly to first-load wire size and mobile GPU memory.

### Measured bundle & asset footprint (`main` @ `1658633`)

| Asset key | Format & dimensions | Raw size | Gzip-9 size | Share of `index.html` gzip | Notes |
| --- | --- | ---: | ---: | ---: | --- |
| `spr` (`ix.webp`) | WebP `2048×4092` (8-bit indexed `RedFormat`) | 1,949 KB (1,496 KB bin) | 1,467 KB | 39.0% | Sprite albedo indices; index `0` = transparent |
| `sprn` (`h4.webp`) | WebP `1024×2046` (half-res `RGFormat`) | 1,146 KB (880 KB bin) | 863 KB | 22.9% | Screen-space normals `(nx, ny)`; `nz` reconstructed in shader |
| **Sprites + normals subtotal** | **`spr` + `sprn`** | **3,095 KB** | **2,330 KB** | **61.9%** | **~65.2% of `assets.json` gzip** |
| `geo` (+ `shapes`) | Deflated zigzag-delta buffers (42 props) | 890 KB | 669 KB | 17.8% | 55,835 verts; 103,670 near tris / 52,189 far tris |
| `mat` + `matn` | WebP `2048×1024` (4×2 × 512px tileables) | 620 KB (476 KB bin) | 467 KB | 12.4% | 8 world materials + normal/AO (`matn2.webp`) |
| `atlas` | JSON frame rects (2,091 frames, 8 actors) | 62.5 KB | 18.2 KB | 0.5% | Frame rects, anchors `(ox, oy)`, timestamps |
| `face_hero`, `face_kael` | PNG `72×72` RGBA | 3.9 KB (2.9 KB bin) | ~3.0 KB | 0.1% | Dialogue portraits |
| `pal` | Base64 RGBA (`256×1` `DataTexture`) | 1.0 KB (752 B bin) | <1 KB | <0.1% | **188 / 256** palette entries used; `a > 0.5` = emissive |
| **Total `assets/assets.json`** | — | **4,785 KB** | **3,573 KB** | **95.0%** | — |
| **Total `index.html`** | Single-file build | **5,426 KB** | **3,762 KB** | **100.0%** | ~3.78 MB over the wire on GitHub Pages (`testing/baseline`) |

### Four hard mobile & shader constraints

1. **First-load wire budget (~4.0 MB gzip ceiling):** `index.html` is already **3.76 MB gzip**, and `spr + sprn` account for **61.9%** of it. Small combat/cutscene clip additions must stay tight (target **< +150 KB gzip** for Sprint 1); large new cast chapters (Prologue / Army / Mobs) cannot be stuffed into the single upfront `index.html` without lazy-loaded or chapter-split atlases.
2. **4096 px GPU texture ceiling (4 pixels of vertical headroom left):** Live `spr` is **`2048×4092`**. Many mobile GPUs cap `maxTextureSize` at `4096` (already respected for shadow maps in `src/game.js:521`). Adding even 1–2 rows to a `2048`-wide shelf pack pushes height past `4096`. Options:
   - *Short-term (Sprint 1):* widen the shelf pack to `4096×2048+` (stays <= 4096 on both axes) and/or trim redundant 60 fps in-betweens (`hero` alone currently holds 587 frames).
   - *Medium-term (Cast expansion):* split into a core atlas (`hero`, `kael`, shared effects) plus on-demand act/biome atlases.
3. **Hard 256-entry global palette (`ASSETS.pal` / `tPal`):** `src/sh.js:207` reads an 8-bit red index from `tSp` (`THREE.RedFormat`) and fetches RGBA from a `256×1` `DataTexture` (`tPal`), where `t.a > 0.5` flags emissive pixels (`c = a * 2.4`). Today **188 of 256** slots are occupied (**68 free**). Naive baking of new material ramps (like the 15 added in `cast.mjs`) will overflow 256 unless we enforce palette sharing/quantization or per-atlas palettes.
4. **3D prop triangle & scene draw-call budgets:** The 42 packed props total **55,835 vertices**, **103,670 near-LOD triangles**, and **52,189 far-LOD triangles** (heaviest props: `abbey` 27,844 tris, `bridge` 12,402, `forge` 8,292, `wall` 6,412, `cave` 5,714, `sluice` 4,192, `arcade` 4,026). Coordinate every new prop or scene addition with CCR · Testing's baseline (`tools/measure/baseline.md`, phone mode: Riverside 379 draws / 595k tris, Woods 297 / 578k, Cave 128 / 102k, Forge 201 / 341k).

### Live pipeline stages & current tooling gaps

```
Character sprites:
  art/sprites.mjs (3D SDF -> 2x SS raymarch -> 7-tone hue-shifted albedo + screen-space normal)
    -> ../out/spr/*.json
    -> art/pack.py (2048-wide shelf pack -> full-RGBA spr.webp + sprn.webp + atlas.json)
    -> [GAP: missing palette-indexer & half-res RG normal script -> ix.webp + pal.json + h4.webp]
    -> tools/pack.mjs -> assets/assets.json -> build.mjs -> index.html

3D world props & materials:
  art/props1.py..props4.py (Blender bpy/bmesh sculpt + 28-ray BVH vertex AO -> props.bin / props.json)
    -> tools/pack.mjs (meshoptimizer 0.22 near 0.013m / far 0.04m LOD + oct normals + zigzag delta + deflate)
  art/tex.mjs (procedural FBM/Voronoi 8x512px tileables -> mat.png + matn.png -> WebP)
```

**Tooling gaps to close before first production asset PR:**
- **Missing atlas finalizer script:** `art/pack.py` writes RGBA `spr.webp` and `sprn.webp` (5-bit quantized normals + emissive in B), whereas `tools/pack.mjs` expects palette-indexed `ix.webp`, `pal.json` (<= 256 RGBA entries with emissive alpha), and half-res `h4.webp`. We need a single reproducible `art/finalize-atlas.py` (or `.mjs`) in the repo that turns `../out/spr/*.json` into `ix.webp`, `pal.json`, `h4.webp`, and `atlas.json` deterministically.
- **Hardcoded external paths in `art/props2.py`–`props4.py`:** Those scripts `exec()` `../../ashen-path-v4/src/props.py` instead of a shared local module, and require Blender (`bpy`). Decouple into a shared `art/props_lib.py` before authoring new 3D props.
- **No `p.sd` shield hook on `hero`:** `art/sprites.mjs` supports pose-driven shield orientation `p.sd` on `sentinel` (line 154), but `CH.hero.gear()` (line 126) hardcodes the shield angle relative to `hn[1]` and `Z`.

### Current live atlas inventory (8 actors, 2,091 frames)

| Actor | Tracks (views) | Frames | Animations in live `assets/assets.json` |
| --- | ---: | ---: | --- |
| `hero` | 44 | 587 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `atk2`, `atk3`, `hurt`, `die`, `roll`, `rgo`, `rst`, `drink` |
| `kael` | 33 | 343 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `atk2`, `hurt`, `die`, `roll`, `rgo`, `rst` |
| `hollow` | 25 | 286 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `atk2`, `hurt`, `hurtb`, `die` |
| `sentinel` | 17 | 251 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `atk2`, `block`, `open`, `hurt`, `die` |
| `warden` | 15 | 234 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `atk2`, `hurt`, `die` |
| `wolf` | 14 | 201 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `hurt`, `die` |
| `archer` | 14 | 188 | `idle`, `run`, `go`, `stop`, `turn`, `atk1`, `hurt`, `die` |
| `arrow` | 1 | 1 | `idle` |

---

## 2. Handoff inventory & visual quality audit (`cast.mjs`)

Indie Director handed off `cast.mjs` plus two rendered 4×4 contact sheets (`sheet1_prologue_cast.png`, `sheet2_army_and_mobs.png`), copied into the CCR · Models workspace.

### What `cast.mjs` already covers (32 static renders, 39 materials)

- **Pipeline extensions prototyped in `cast.mjs`:**
  - Extended `MAT` palette from 25 to **39 materials** (adds `crimson`, `teal`, `linen`, `ochre`, `plum`, `slate`, `skin_tan`, `skin_deep`, `hair_dark`, `hair_brown`, `hair_red`, `hair_grey`, `bark`, `basalt`, `arcane`).
  - Extended humanoid builder (`buildHuman`) with unarmored civilian toggle (`civil`), dress/apron/scarf geometry, `humanHead` with **9 hair/headgear styles** (`short`, `kael`, `long`, `ponytail`, `bun`, `twintails`, `shaved`, `kerchief`, `hood`), 2 beard lengths, and prototype `kneel` / `shout` pose flags.
  - 5 custom non-standard SDF creature/mounted builders: `buildCavalry`, `buildCinderHound`, `buildBriarFiend`, `buildRelicHusk`, `buildMireCrow`.

| Sheet | Group | Count | Entries in `cast.mjs` |
| --- | --- | ---: | --- |
| Sheet 1 | Starter Hero presets (unarmored) | 4 | `HERO A (SHORT)`, `HERO B (BRAID)`, `HERO C (BROAD)`, `HERO D (WANDERER)` |
| Sheet 1 | Kael unarmored + cutscene prototypes | 3 | `KAEL (NO ARMOR)`, `KAEL: KNEEL`, `KAEL: SKY VOW` |
| Sheet 1 | Kael's family (Prologue) | 7 | `FAM: FATHER`, `FAM: MOTHER`, `FAM: GRANDPA`, `FAM: BROTHER 1`, `FAM: SISTER 1`, `FAM: BROTHER 2`, `FAM: SISTER 2` |
| Sheet 1 | Villagers | 2 | `VIL: MERCHANT`, `VIL: BLACKSMITH` |
| Sheet 2 | Dictator's army (infantry & cavalry) | 7 | `SOL 1: LEVY`, `SOL 2: PIKEMAN`, `SOL 3: CROSSBOW`, `SOL 4: BULWARK`, `SOL 5: HANDLER`, `SOL 6: CAPTAIN`, `SOL 7: CAVALRY` |
| Sheet 2 | Cutscene & sparring prototypes | 3 | `POSE: SHOVED DOWN`, `HERO: WOOD SWORD`, `KAEL: WOOD SWORD` |
| Sheet 2 | Villagers (cont.) | 2 | `VIL: TOWNSWOMAN`, `VIL: ELDER` |
| Sheet 2 | Magical creatures / mobs | 4 | `MOB: CINDER HOUND`, `MOB: BRIAR FIEND`, `MOB: RELIC HUSK`, `MOB: MIRE CROW` |

### Visual & technical quality issues spotted

#### High priority (cutscene pose readability — must fix before baking)

1. **`KAEL: KNEEL` reads as hunched/legless rather than a one-knee kneel:** `buildHuman` plants both knees symmetrically (`kneel: 1`) instead of dropping to one knee as specified in `plan/cutscenes.md`. Combined pitch (`lean: .34, curl: .22, hp: .48`) tilts the white hair completely over the face into a flat bright dome, the hanging hands blend into the linen tunic skirt, and the folded shins disappear behind the hem. **Fix:** build a true asymmetric one-knee rig (front knee bent upright with planted boot, rear knee grounded, torso angled ~0.22–0.28 rad with readable face profile and hands resting on front knee or planted weapon).
2. **`KAEL: SKY VOW` over-rotates the head and twists the arms:** Total backward tilt (`lean: -.24, curl: -.18, nk: -.32, hp: -.66` = `-1.40 rad`) pitches the face past vertical so the shouting mouth faces upward/back and the rear hair cone pokes out horizontally. The elbow IK hint pulls the near elbow down-back while the hand sits beside the ear, reading like clutching the head instead of thrusting fists/blade skyward. Also needs an **armored `hero`** version per `plan/cutscenes.md`. **Fix:** cap total head pitch around `-0.75` to `-0.90 rad` so jaw/visor/eyes read cleanly in 3/4 view, and push raised hands forward-upward (`hR`/`hL` extended high with outward elbow hints).
3. **`POSE: SHOVED DOWN` looks like a floating mannequin:** Hiding kneeling legs under the tunic while leaning back (`lean: -.48`) makes the figure read as a stump-legged torso tipping backward, with `hL` appearing as a floating stump on the chest. **Fix:** replace with a dedicated grounded `slump` pose (hips dropped near `y = 6..8`, legs visibly bent forward/splayed outside the tunic, one arm braced to the ground).

#### Medium priority (silhouette, occlusion & proportion polish)

4. **Shared civilian stance & face/hair reads:** Ten standing civilians share the exact same mid-stride `BASE` pose; `eyeb` uses a flat unshaded blue across all 7 tones that slightly merges with shadow at 3/4 yaw; `HERO B (BRAID)` uses a rear ponytail largely hidden at `yaw = 0.55` (does not read as a braid); `HERO C` shaved scalp highlight (`hair_dark` tone 6) reads slightly metallic-grey; younger siblings (`BROTHER 2`, `SISTER 2`) scale heads linearly with body height instead of using slightly larger child head ratios; `FAM: MOTHER` apron box clips slightly into the skirt cones at the bottom edges.
5. **Weapon & prop occlusion on Army / Villagers:** At `yaw = 0.55`, `SOL 1: LEVY`'s buckler and `SOL 4: BULWARK`'s heavy mace are mostly occluded behind the torso/shield; `SOL 3: CROSSBOW`'s steel prod is viewed nearly end-on and merges into the bolt; `SOL 5: HANDLER`'s chain reads as a rigid grey stick and the spear tip drops below the boot line; `SOL 2: PIKEMAN`'s pike shaft crosses the visor/chest and nearly touches the top frame edge; `VIL: MERCHANT`'s lantern handle barely connects to the glowing bulb; `VIL: BLACKSMITH`'s iron hammer blends into the dark leather apron; `VIL: TOWNSWOMAN`'s basket reads slightly like a smooth stone without a rim/handle.
6. **Creature & cavalry polish:** `MOB: BRIAR FIEND`'s front moss cones almost completely cover its glowing `arcane` chest core (part the front vines so the heart reads as a clear focal point); `MOB: CINDER HOUND`'s neck vein shader produces a bright orange collar band; `MOB: RELIC HUSK`'s shoulders/arms pack too tightly into a single block at 3/4 view (widen shoulder/fist spacing); `MOB: MIRE CROW`'s wing feathers are parallel and comb-like (fan radially and raise far wing slightly); `SOL 7: CAVALRY`'s dark-steel chamfron meets the brown snout abruptly.

#### Pipeline gaps in `cast.mjs`

7. **No normal-map (`NM`) or emissive output:** `cast.mjs`'s `render()` strips `NM` and emissive flags; all production sprites must go through `art/sprites.mjs`'s `{A, NM, W, H}` pipeline so HD-2D lighting, rim lights, and emissives work in `src/sh.js`.
8. **Static single-view builders:** `cast.mjs` renders only `yaw = 0.55` (live game uses 4 views `YW = [0.6, -0.75, 1.36, -1.40]`), and `buildCavalry`, `buildCinderHound`, `buildBriarFiend`, `buildRelicHusk`, and `buildMireCrow` are non-parameterized static functions with no animation rigs yet.
9. **Palette budget overflow risk:** `cast.mjs` introduces 15 new 7-tone ramps (~105+ raw tones + outlines) against only **68 free entries** in `ASSETS.pal`.

---

## 3. Prioritized production backlog

### Cross-team dependencies

- **CCR · Combat (`plan/combat.md`, PR #7 `combat/split-rules`):** Implementing Block & Parry next. Needs Hero guard/block/parry/guard-break frames and pose hook names agreed in advance. Owner decision still open on one-hand sword+shield vs two-hand shield-only stance.
- **CCR · Cutscenes (PR #9 `cutscenes/design`, `plan/cutscenes.md`):** Needs P0–P2 pose IDs baked into `ASSETS.atlas[actor]` (view `0` only initially, auto-flipped via `uFlip`, final-frame hold + reverse playback for stand-up) plus optional speaker portraits (`ASSETS['face_<id>']`).
- **CCR · Story (PR #1 `story/first-outline`, `plan/story.md`):** Confirm whether the Prologue Village / Dictator's Army cast from `cast.mjs` is locked before investing full multi-view animation budgets into all 28 new cast members (current Story PR #1 focuses on *The Lamps Below* with Osk, Maren's note, and existing hollows/wolves/sentinels).
- **CCR · Testing (PR #8 `testing/baseline`, `tools/measure/measure.mjs`):** Run size/draw-call/triangle comparison on every asset-packing PR before merge.

### Backlog table

| Priority | Workstream | Scope & concrete deliverables | Estimated atlas impact | Coordination |
| --- | --- | --- | --- | --- |
| **P0 (Enabler)** | **Reproducible atlas finalizer** | Add self-contained `art/finalize-atlas.py` (or `.mjs`) converting `../out/spr/*.json` -> `ix.webp` (<= 255-color palette with emissive alpha), `pal.json`, half-res `h4.webp`, `atlas.json`, plus headroom decision (`4096×2048` pack or Hero 60 fps frame trim). | 0 KB (enables exact byte tracking) | Indie Director, CCR · Testing |
| **P0 (Sprint 1)** | **Hero Block & Parry frames** | Add `p.sd` pose-driven shield normal to `CH.hero.gear()` in `art/sprites.mjs`; sculpt & verify `block` (guard stance/hold), `block_hit` (recoil), `parry` (active deflect sweep), and `open` (stamina-broken stagger). Support views `0, 1, 2, 3` (start with `0, 1` if budget-constrained; confirm with Combat). | ~45–85 frames (~60–110 KB gzip) | CCR · Combat |
| **P0 (Sprint 1)** | **Cutscenes P0 poses + portraits** | Fix and bake view-`0` clips in `art/sprites.mjs`: `kneel` (`hero`, `kael`, ~0.45s, one-knee rig), `sky_vow` (`hero`, ~0.65s, fixed head pitch + raised fists/blade), `slump` (`hero`, `kael`, `hollow`, ~0.55s, grounded seated/braced rig). Render 72×72 PNG portraits `face_osk`, `face_warden`. | ~65–90 frames (~55–80 KB gzip) + ~3 KB portraits | CCR · Cutscenes, CCR · Story |
| **P1 (Sprint 2)** | **Cutscenes P1–P2 poses** | View-`0` clips: P1 `look_up` (`hero`, `kael`, ~0.35s) & `reach` (`hero`, `kael`, `hollow`, ~0.40s); P2 `bow_head` (`hero`, `kael`, `hollow`, ~0.35s). | ~45–60 frames (~35–50 KB gzip) | CCR · Cutscenes |
| **P1 (Sprint 2)** | **Second Hero weapon silhouette** | Once CCR · Combat locks the quick-short vs slow-long weapon comparison (`plan/combat.md`), add clean weapon-variant parameterization (`CH.hero`) so weapon reach reads unmistakably on phone screens. | Depends on shared vs separate weapon layer | CCR · Combat |
| **P2 (Sprint 3)** | **Prologue & Village cast integration** | Design split/lazy chapter-atlas loading with Indie Director first, then rig & polish unarmored Hero starter preset(s), unarmored Kael, wooden-sword sparring, and confirmed Story villagers (`Merchant`, `Blacksmith`, `Elder`, family). Keep non-combat NPCs to compact `idle` + `walk` + talk clips (views `0, 1` only). | Separate chapter atlas (0 KB on initial load) | Indie Director, CCR · Story |
| **P3 (Sprint 4+)** | **Dictator's Army & Magical Mobs** | Polish occluded silhouettes from Section 2; reuse existing animation rigs where possible (`Levy`/`Handler` -> `hollow`, `Crossbow` -> `archer`, `Pikeman`/`Bulwark`/`Captain` -> `sentinel`, `Cinder Hound` -> `buildWolf`). Build new rigs for `Briar Fiend`, `Relic Husk`, `Mire Crow`, and `Cavalry` last. | Biome/act atlases (budget-gated per biome) | Indie Director, CCR · Combat, CCR · Story |
| **P3 (Hygiene)** | **3D prop pipeline cleanup** | Factor shared Blender helpers out of `art/props1.py` into `art/props_lib.py` so `props2.py`–`props4.py` have no external `ashen-path-v4` path dependency; document per-prop LOD triangle budgets. | 0 KB until new props authored | CCR · Testing |

### Recommended first modeling sprint (Sprint 1)

Run Sprint 1 as a tight, visually verified **Combat + Cutscenes P0 + Pipeline Glue** package:

1. **Workbench visual pass (no `assets.json` changes yet):** Prototype and render contact strips for Hero `block`, `block_hit`, `parry`, `open`, plus the fixed P0 cutscene poses (`kneel` on `hero`/`kael`, `sky_vow` on `hero`, `slump` on `hero`/`kael`/`hollow`) and `face_osk` / `face_warden` 72×72 portraits. Share strips with CCR · Combat, CCR · Cutscenes, and Indie Director for sign-off before baking.
2. **Atlas finalizer & budget verification:** Commit the reproducible palette-indexer + half-res normal packer (`<= 255` colors, `<= 4096` px texture bounds) and verify Sprint 1's exact gzip delta stays under **+150 KB** using `tools/measure/measure.mjs` before opening the `assets/assets.json` integration PR.

### Open questions needing alignment before Sprint 1 bake

1. **Shield stance (`plan/combat.md`):** Does Hero block/parry with **sword + shield (one-handed)** or **two-handed shield-only**? (Determines whether right hand holds the blade or grips the shield brace in `block` and `parry` clips.)
2. **Atlas headroom for Sprint 1:** Prefer widening the single atlas to `4096×2048+` (fast, zero shader changes), trimming Hero's 60 fps in-betweens to stay inside `2048×4096`, or introducing a second atlas immediately?
3. **Prologue & Army story alignment:** Should the Prologue Family / Dictator's Army / 4 Magical Mobs from `cast.mjs` wait until Story directions (`plan/story.md`) and chapter-atlas loading are decided?

## Sequence 1: Kael's yard

Dressing for the sparring yard, built by `node art/yard.mjs` (bundle with esbuild first) into `assets/chapter1/yard.json`, loaded only for `?seq1`, placed by `src/village/varnholde.json`.

| Asset | What it is | Triangles |
| --- | --- | --- |
| `v_yard_ground` | trodden earth, rim stones, straw | 1,324 |
| `v_rack` | practice-sword rack with a padded coat | 300 |
| `v_pell` | rope-wrapped striking post | 252 |
| `v_woodpile` | stacked logs, chopping block, hatchet | 900 |
| `v_barrels` | two rain barrels and a bucket | 1,764 |
| `v_bench` | bench with supper set out | 168 |
| `v_hay` | straw bales | 900 |

The five houses on the south side are replaced by fences or open ground: their roofs filled the view and hid the sparring, and `sequence-1.md` asks for low things there. Material id 14 in the prop shader is bare earth (the dirt picture without moss). Screenshots: `media/models/seq1-yard/`.

## Wooden-sword sparring pack (`?spar`, armoured Hero and Kael)

Build: `bash art/build-spar.sh` (clips in `art/sparring.mjs`). Output: `assets/spar/cast.json` (`{pal, atlas}`), `cast.webp`, `cast_n.webp`, the same layout as the Sequence 1 chapter pack. It has its own palette, so it needs its own `tPal`, `tSp`, `tSpN`, `uAtl`. Fetch it only for sparring; the default download does not grow.

Hooks: actors `hero` and `kael`; track names are `wood_<clip><view>`:
`wood_idle`, `wood_run`, `wood_go`, `wood_stop`, `wood_turn`, `wood_roll`, `wood_rgo`, `wood_rst`, `wood_atk1`, `wood_atk2`, `wood_atk3` (views 0-3); `wood_hurt`, `wood_drink`, `wood_block`, `wood_block_hit`, `wood_parry`, `wood_open` (views 0-1).
Kael has no `wood_drink` or `wood_atk3` (he has no such moves).

Wiring (Combat): while `fight.spar` and the gear is `wood`, draw these two from this pack with the `wood_` prefix, and let block, block_hit, parry and open use `FIT.hero` in `src/poses.js`, not the `BLADE` stand-ins.
