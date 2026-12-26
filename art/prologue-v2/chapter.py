"""Pack, verify and preview the on-demand Prologue chapter. Run from the repo root."""
import argparse
import gzip
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

OUTPUT = Path("assets/prologue")
PROOF = Path("media/models/prologue-v2")
RIG = Path("art/prologue_v2.mjs")
POSES = {"SHOVED DOWN": "shoved_down", "KNEEL": "kneel", "SKY VOW": "sky_vow"}
BINDINGS = {"hero": {"unarmored": "hero_unarmored"}, "kael": {"unarmored": "kael_unarmored"}}
PORTRAITS = {"HERO", "KAEL CALM", "KAEL GRIEF", "KAEL SKY VOW", "FATHER", "MOTHER", "GRANDPA", "CAPTAIN"}


def read(path):
    return json.loads(path.read_text())


def run(*args):
    subprocess.run(args, check=True)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def pack(frames, catalog):
    """Use the same indexed albedo and half-resolution normal packer as the core game."""
    known = {f"{actor}__{clip}__{view}.json" for actor, meta in catalog["actors"].items()
             for clip, spec in meta["clips"].items() for view in spec["views"]}
    require({p.name for p in frames.iterdir()} == known, "Unexpected or missing baked tracks")
    with tempfile.TemporaryDirectory() as temp:
        protected = Path(temp, "protected.json")
        protected.write_text(json.dumps(catalog["protectedColors"]))
        run(sys.executable, "art/finalize-atlas.py", "--spr-dir", frames, "--out-dir", temp,
            "--protect-rgb", protected, "--width", "2048")
        OUTPUT.mkdir(parents=True, exist_ok=True)
        for src, dst in (("ix.webp", "spr.webp"), ("h4.webp", "sprn.webp"),
                         ("atlas.json", "atlas.json"), ("pal.json", "pal.json")):
            (OUTPUT / dst).write_bytes(Path(temp, src).read_bytes())
    run(sys.executable, "art/extract-portraits.py")
    manifest = {
        "chapter": "prologue", "version": 1,
        "spr": "spr.webp", "sprn": "sprn.webp", "atlas": "atlas.json", "pal": "pal.json",
        "portraits": "portraits/portraits.json", "bindings": BINDINGS, "poseAliases": POSES,
        "moveClips": {"army_cavalry": "run"}, "actors": catalog["actors"],
    }
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


def verify_scenes(m, atlas, portraits):
    require(set(portraits) == PORTRAITS, "Portrait inventory mismatch")
    for entry in portraits.values():
        path = OUTPUT / entry["file"]
        with Image.open(path) as portrait:
            require(portrait.size == (128, 128) and entry["bytes"] == path.stat().st_size,
                    f"Invalid portrait {path}")
        require(entry["actor"] in atlas, f"Unknown portrait actor {entry['actor']}")
    for path in sorted(Path("content/scenes").glob("prologue-*.json")):
        scene = read(path)
        actors = {}
        for role, spec in scene["cast"].items():
            actor = spec["spawn"] if "spawn" in spec else m["bindings"][spec["bind"]][spec["variant"]]
            require(actor in atlas, f"{path}: missing {actor}")
            actors[role] = actor
        cues = [cue for segment in scene["segments"] for cue in segment["cues"]]
        for cue in cues:
            if "portrait" in cue:
                require(cue["portrait"] in portraits, f"{path}: missing {cue['portrait']}")
            if cue["type"] in ("move", "pose"):
                actor = actors[cue["actor"]]
                pose = cue.get("pose", m["moveClips"].get(actor, "walk"))
                key = m["poseAliases"].get(pose, pose) + str(cue.get("view", 0))
                require(key in atlas[actor], f"{path}: {actor}/{key}")
        for role, end in scene["onEnd"]["actors"].items():
            require(end["pose"] + "0" in atlas[actors[role]], f"{path}: invalid end pose")
        require(set(scene["portraits"]) <= portraits.keys(), f"{path}: invalid portrait declaration")
        print(f"{scene['id']}: {len(actors)} cast slots, {len(cues)} cues checked")


def verify(m, catalog, atlas, palette, indices, normals):
    require(catalog["actors"] == m["actors"], "Chapter does not match the rig")
    require(atlas.keys() == m["actors"].keys(), "Actor inventory mismatch")
    require(max(indices.size) <= 4096 and normals.size == tuple(v // 2 for v in indices.size),
            "Texture size outside the mobile contract")
    require(0 < len(palette) <= 256 and indices.getextrema()[1] < len(palette), "Palette overflow")
    require(palette[0] == [0, 0, 0, 0], "Index zero is reserved for transparency")
    total = 0
    tracks = 0
    for actor, meta in m["actors"].items():
        for clip, spec in meta["clips"].items():
            require(atlas[actor]["d"][clip] == spec["duration"], f"{actor}/{clip}: duration mismatch")
            for view in spec["views"]:
                tracks += 1
                frames = atlas[actor][clip + str(view)]
                require(len(frames) == spec["frames"], f"{actor}/{clip}: missing frames")
                times = [f[6] for f in frames]
                require(times[0] == 0 and times == sorted(set(times)) and times[-1] <= spec["duration"],
                        f"{actor}/{clip}: invalid times")
                for x, y, w, h, ox, oy, t in frames:
                    require(x % 2 == y % 2 == 0 and 0 <= x < x+w <= indices.width
                            and 0 <= y < y+h <= indices.height, f"{actor}/{clip}: invalid rectangle")
                    require(indices.crop((x,y,x+w,y+h)).getbbox(), f"{actor}/{clip}: empty frame")
                total += len(frames)
    verify_scenes(m, atlas, read(OUTPUT / m["portraits"]))
    sizes = {p.relative_to(OUTPUT): p.stat().st_size for p in OUTPUT.rglob("*") if p.is_file()}
    wire = sum(len(gzip.compress((OUTPUT / p).read_bytes(), mtime=0)) if p.suffix == ".json" else n
               for p, n in sizes.items())
    print(f"{len(atlas)} actors, {tracks} tracks, {total} frames, {len(palette)} palette entries")
    print(f"Albedo {indices.size}, normals {normals.size}. Raw {sum(sizes.values())} B, WebP + gzip-9 JSON {wire} B.")
    for p in sorted(sizes):
        print(f"{p}: {sizes[p]} B")


def sheets(m, atlas, indices, palette, normals):
    """Read back final WebP texels. Keep a common ground origin and pixel scale along each strip."""
    PROOF.mkdir(parents=True, exist_ok=True)
    colors = [v for color in palette for v in color[:3]]

    def sprite(actor, clip, i, normal=False):
        x,y,w,h,ox,oy,_ = atlas[actor][clip][i]
        texels = indices.crop((x,y,x+w,y+h))
        if normal:
            im = normals.crop((x//2,y//2,(x+w+1)//2,(y+h+1)//2)).resize(
                (2*((w+1)//2),2*((h+1)//2)), Image.Resampling.NEAREST).crop((0,0,w,h))
        else:
            im = texels.copy()
            im.putpalette(colors)
        im = im.convert("RGBA")
        im.putalpha(texels.point(lambda p: 255 if p else 0))
        return im, ox, oy

    def draw_sheet(name, title, rows, zoom):
        rendered = [(label, [sprite(*item) for item in items]) for label, items in rows]
        sprites = [s for _, row in rendered for s in row]
        left = max(s[1] for s in sprites)
        top = max(s[2] for s in sprites)
        cell_w = (left + max(s[0].width-s[1] for s in sprites))*zoom + 14
        cell_h = (top + max(s[0].height-s[2] for s in sprites))*zoom + 14
        label_w, heading = 126, 38
        canvas = Image.new("RGB", (label_w + max(len(row) for _,row in rendered)*cell_w+6,
                                   heading + len(rows)*cell_h+6), "#141a24")
        draw = ImageDraw.Draw(canvas)
        draw.text((10,12), title, fill="#ecce97")
        for r,(label,row) in enumerate(rendered):
            y = heading + r*cell_h
            draw.text((9,y+cell_h//2-6), label, fill="#c6cede")
            for c,(im,ox,oy) in enumerate(row):
                x = label_w + c*cell_w
                draw.rectangle((x+1,y+1,x+cell_w-2,y+cell_h-2), fill="#222b38")
                im = im.resize((im.width*zoom, im.height*zoom),Image.Resampling.NEAREST)
                canvas.paste(im, (x+7+(left-ox)*zoom,y+7+(top-oy)*zoom), im)
        canvas.save(PROOF / (name+".png"), optimize=True)

    for actor in ("hero_unarmored","kael_unarmored"):
        rows = [(clip, [(actor,clip+"0",i) for i in range(len(atlas[actor][clip+"0"]))])
                for clip in m["actors"][actor]["clips"]]
        draw_sheet(actor, actor.upper()+"   /   PROLOGUE   /   VIEW 0", rows, 1)
    cast = [a for a in m["actors"] if a not in ("hero_unarmored","kael_unarmored")]
    rows = []
    for actor in cast:
        track = m["moveClips"].get(actor, "walk") + "0"
        if track not in atlas[actor]:
            track = "idle0"
        frames = atlas[actor][track]
        rows.append((actor.replace("kael_sibling_", "sibling_"), [(actor,"idle0",0)] +
                     [(actor,track,i) for i in (0,len(frames)//2,len(frames)-1)]))
    draw_sheet("cast", "CAST   /   IDLE AND MOVEMENT", rows, 1)
    rows = []
    for actor,clip in (("hero_unarmored","wood_sword_block"),("hero_unarmored","wood_sword_parry"),
                       ("kael_unarmored","kneel"),("kael_unarmored","sky_vow")):
        frames = atlas[actor][clip+"0"]
        peak = len(frames)//2 if "sword" in clip else -1
        rows.append((clip, [(actor,clip+"0",i,n) for i in (0,peak) for n in (False,True)]))
    draw_sheet("detail", "DETAIL   /   INDEXED COLOR AND SURFACE NORMALS   /   2X", rows, 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--frames", type=Path, help="Pack an existing complete frame bake")
    source.add_argument("--verify", action="store_true", help="Check shipped files without rebuilding")
    args = parser.parse_args()
    catalog = json.loads(subprocess.check_output(["node", RIG, "catalog"]))
    if not args.verify:
        with tempfile.TemporaryDirectory() as temp:
            frames = args.frames or Path(temp)
            if args.frames is None:
                run("node", RIG, "bake-all", frames, "4")
            pack(frames, catalog)
    m = read(OUTPUT / "manifest.json")
    atlas, palette = read(OUTPUT / m["atlas"]), read(OUTPUT / m["pal"])
    with Image.open(OUTPUT / m["spr"]) as packed, Image.open(OUTPUT / m["sprn"]) as normals:
        indices = packed.getchannel("R")
        verify(m, catalog, atlas, palette, indices, normals)
        if not args.verify:
            sheets(m, atlas, indices, palette, normals)


if __name__ == "__main__":
    main()
