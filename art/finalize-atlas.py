#!/usr/bin/env python3
"""Reproducible HD-2D sprite atlas finalizer for CCR (ASHEN PATH).

Converts art/sprites.mjs baked JSON frames (and optionally unchanged tracks from
an existing assets/assets.json) into:
  - ix.webp:    8-bit palette-indexed albedo sheet (R=G=B=index, 0=transparent)
  - pal.json:   <=256 RGBA palette entries sorted by luminance (a=255 => emissive)
  - h4.webp:    half-resolution 4-bit quantized RG normal map (B=0)
  - atlas.json: frame rectangles, anchors, durations, and timestamps

Enforces mobile WebGL limits:
  - Both atlas width and height <= 4096 px (default width 4096)
  - Even (2px-aligned) frame coordinates so half-res h4.webp never bleeds across frames
  - Global palette <= 256 entries (index 0 transparent + <= 255 colors)
"""

import argparse
import base64
import glob
import gzip
import io
import json
import os
import sys
from collections import Counter
from PIL import Image


MAX_TEX = 4096
MAX_PAL = 256
Q4_LUT = [((v + 8) // 17) * 17 for v in range(256)]


def load_base_frames(base_path):
    """Unpack existing frames from assets/assets.json using fast Pillow crops."""
    data = json.load(open(base_path, "r", encoding="utf-8"))
    pal_bytes = base64.b64decode(data["pal"])
    pal = [
        (pal_bytes[i], pal_bytes[i + 1], pal_bytes[i + 2], pal_bytes[i + 3])
        for i in range(0, len(pal_bytes), 4)
    ]
    spr_l = Image.open(io.BytesIO(base64.b64decode(data["spr"].split(",", 1)[1]))).getchannel("R")
    sprn_im = Image.open(io.BytesIO(base64.b64decode(data["sprn"].split(",", 1)[1]))).convert("RGB")
    nw, nh = sprn_im.size

    frames = []
    for actor, tracks in data["atlas"].items():
        durs = tracks.get("d", {})
        for track, flist in tracks.items():
            if track == "d":
                continue
            anim_name = track[:-1]
            dur = durs.get(anim_name, 1.0)
            for idx, (fx, fy, fw, fh, ox, oy, t) in enumerate(flist):
                ix_crop = spr_l.crop((fx, fy, fx + fw, fy + fh))
                hw = (fw + 1) // 2
                hh = (fh + 1) // 2
                hx0, hy0 = fx // 2, fy // 2
                hx1, hy1 = min(nw, hx0 + hw), min(nh, hy0 + hh)
                nh_crop = sprn_im.crop((hx0, hy0, hx1, hy1))
                if nh_crop.size != (hw, hh):
                    padded = Image.new("RGB", (hw, hh), (0, 0, 0))
                    padded.paste(nh_crop, (0, 0))
                    nh_crop = padded
                frames.append(
                    {
                        "n": actor,
                        "k": track,
                        "i": idx,
                        "t": t,
                        "d": dur,
                        "w": fw,
                        "h": fh,
                        "ox": ox,
                        "oy": oy,
                        "src": "base",
                        "ix_im": ix_crop,
                        "nh_im": nh_crop,
                        "base_pal": pal,
                    }
                )
    return frames, data


def downsample_normal_opaque(a_im, n_im):
    """Downsample full-res normal RGBA image to half-res 4-bit RG over opaque pixels only."""
    fw, fh = a_im.size
    hw = (fw + 1) // 2
    hh = (fh + 1) // 2
    a_bytes = a_im.tobytes()
    n_bytes = n_im.tobytes()
    out = bytearray(hw * hh * 3)
    for hy in range(hh):
        y0 = hy * 2
        y1 = fh if y0 + 2 > fh else y0 + 2
        for hx in range(hw):
            x0 = hx * 2
            x1 = fw if x0 + 2 > fw else x0 + 2
            sr = sg = cnt = 0
            for py in range(y0, y1):
                row = py * fw
                for px in range(x0, x1):
                    o4 = (row + px) * 4
                    if a_bytes[o4 + 3]:
                        sr += n_bytes[o4]
                        sg += n_bytes[o4 + 1]
                        cnt += 1
            if cnt:
                o3 = (hy * hw + hx) * 3
                out[o3] = Q4_LUT[(sr + (cnt >> 1)) // cnt]
                out[o3 + 1] = Q4_LUT[(sg + (cnt >> 1)) // cnt]
    return Image.frombytes("RGB", (hw, hh), bytes(out))


def load_baked_frames(spr_dir):
    """Load baked JSON frame files from art/sprites.mjs bake."""
    frames = []
    for path in sorted(glob.glob(os.path.join(spr_dir, "*.json"))):
        for f in json.load(open(path, "r", encoding="utf-8")):
            fw, fh = f["w"], f["h"]
            a_bytes = base64.b64decode(f["A"])
            n_bytes = base64.b64decode(f["N"])
            a_im = Image.frombytes("RGBA", (fw, fh), a_bytes)
            n_im = Image.frombytes("RGBA", (fw, fh), n_bytes)
            nh_im = downsample_normal_opaque(a_im, n_im)

            # Build per-frame (R, G, B, E) RGBA image where A=1 (opaque) or 255 (emissive), 0 (transparent)
            # Store exact pixel list counts fast via Pillow RGBA getcolors() on (R, G, B, tag)
            r_ch, g_ch, b_ch, alpha_ch = a_im.split()
            em_ch = n_im.getchannel("B")
            # Tag: 0 = transparent, 1 = opaque non-emissive, 255 = opaque emissive
            a_raw = alpha_ch.tobytes()
            e_raw = em_ch.tobytes()
            tag = bytes(
                (255 if e_raw[i] >= 128 else 1) if a_raw[i] else 0
                for i in range(fw * fh)
            )
            tag_im = Image.merge("RGBA", (r_ch, g_ch, b_ch, Image.frombytes("L", (fw, fh), tag)))
            frames.append(
                {
                    "n": f["n"],
                    "k": f["k"],
                    "i": f["i"],
                    "t": f["t"],
                    "d": f["d"],
                    "w": fw,
                    "h": fh,
                    "ox": f["ox"],
                    "oy": f["oy"],
                    "src": "baked",
                    "tag_im": tag_im,
                    "nh_im": nh_im,
                }
            )
    return frames


def build_palette(frames, protected_rgb=()):
    """Build deterministic luminance-sorted <=256 RGBA palette (a=255 => emissive)."""
    counts = Counter()
    for f in frames:
        if f["src"] == "base":
            hist = f["ix_im"].histogram()
            bpal = f["base_pal"]
            for idx, cnt in enumerate(hist):
                if idx > 0 and cnt > 0 and idx < len(bpal):
                    counts[bpal[idx]] += cnt
        else:
            cols = f["tag_im"].getcolors(maxcolors=65536)
            for cnt, (r, g, b, tag) in cols:
                if tag == 0:
                    continue
                counts[(r, g, b, 255 if tag > 127 else 0)] += cnt

    unique = list(counts.keys())
    remap = {}
    if len(unique) > MAX_PAL - 1:
        emissives = [c for c in unique if c[3] > 127]
        non_em = sorted((c for c in unique if c[3] <= 127),
                        key=lambda c: (c[:3] not in protected_rgb, -counts[c]))
        budget = (MAX_PAL - 1) - len(emissives)
        if budget < 1:
            raise ValueError(f"Too many emissive colors ({len(emissives)}) for 256-entry palette")
        kept = emissives + non_em[:budget]
        dropped = non_em[budget:]
        for dc in dropped:
            best = min(
                non_em[:budget],
                key=lambda kc: (dc[0] - kc[0]) ** 2 + (dc[1] - kc[1]) ** 2 + (dc[2] - kc[2]) ** 2,
            )
            remap[dc] = best
        unique = kept

    unique.sort(key=lambda c: (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], c[0], c[1], c[2], c[3]))
    pal = [(0, 0, 0, 0)] + unique
    lut = {c: i + 1 for i, c in enumerate(unique)}
    for dc, kc in remap.items():
        lut[dc] = lut[kc]
    return pal, lut, len(remap)


def pack_shelf(frames, width, align=2, gap=2):
    """Deterministic shelf pack with even alignment to prevent half-res normal bleeding."""
    if width > MAX_TEX or width % 4 != 0:
        raise ValueError(f"Atlas width {width} must be a multiple of 4 and <= {MAX_TEX}")

    ordered = sorted(frames, key=lambda f: (-f["h"], f["n"], f["k"], f["i"]))
    x = y = rh = 0
    for f in ordered:
        fw, fh = f["w"], f["h"]
        step_x = ((fw + gap + align - 1) // align) * align
        if x + fw > width:
            x = 0
            y = ((y + rh + gap + align - 1) // align) * align
            rh = 0
        f["x"], f["y"] = x, y
        x += step_x
        if fh > rh:
            rh = fh

    height = ((y + rh + 3) // 4) * 4
    if height > MAX_TEX:
        raise ValueError(
            f"Packed atlas height {height} exceeds mobile GPU ceiling {MAX_TEX}px (width={width})"
        )
    return ordered, width, height


def render_sheets(frames, width, height, lut):
    """Render indexed albedo (ix) and half-res 4-bit RG normals (h4) using C-level Pillow ops."""
    ix_l = Image.new("L", (width, height), 0)
    nw, nh = width // 2, height // 2
    h4_im = Image.new("RGB", (nw, nh), (0, 0, 0))
    atlas = {}

    # Cache base palette -> new index LUT (256-entry point() table)
    base_remap_cache = {}
    tag_lut = {(r, g, b, 255 if e > 127 else 1): ix for (r, g, b, e), ix in lut.items()}

    for f in frames:
        fx, fy, fw, fh = f["x"], f["y"], f["w"], f["h"]
        if f["src"] == "base":
            bpal = f["base_pal"]
            bid = id(bpal)
            if bid not in base_remap_cache:
                table = [0] * 256
                for old_ix, col in enumerate(bpal):
                    if old_ix > 0 and col in lut:
                        table[old_ix] = lut[col]
                base_remap_cache[bid] = table
            frame_ix = f["ix_im"].point(base_remap_cache[bid])
        else:
            raw = f["tag_im"].tobytes()
            out = bytearray(fw * fh)
            for p in range(fw * fh):
                o4 = p * 4
                t = raw[o4 + 3]
                if t:
                    out[p] = tag_lut[(raw[o4], raw[o4 + 1], raw[o4 + 2], t)]
            frame_ix = Image.frombytes("L", (fw, fh), bytes(out))

        ix_l.paste(frame_ix, (fx, fy))
        h4_im.paste(f["nh_im"], (fx // 2, fy // 2))

        t = atlas.setdefault(f["n"], {"d": {}})
        t["d"][f["k"][:-1]] = f["d"]
        t.setdefault(f["k"], {})[f["i"]] = [fx, fy, fw, fh, f["ox"], f["oy"], f["t"]]

    for t in atlas.values():
        for k in list(t.keys()):
            if k != "d":
                t[k] = [t[k][i] for i in range(len(t[k]))]

    ix_im = Image.merge("RGB", (ix_l, ix_l, ix_l))
    return ix_im, h4_im, atlas


def encode_webp(im, quality=80, method=5):
    buf = io.BytesIO()
    im.save(buf, format="WEBP", lossless=True, quality=quality, method=method, exact=False)
    return buf.getvalue()


def main():
    ap = argparse.ArgumentParser(description="Finalize CCR sprite atlas into ix.webp, pal.json, h4.webp, atlas.json")
    ap.add_argument("--spr-dir", default=None, help="Directory of baked *.json frame tracks from art/sprites.mjs")
    ap.add_argument("--base", default=None, help="Existing assets/assets.json to preserve unchanged actor tracks")
    ap.add_argument("--out-dir", default="../out", help="Output directory for ix.webp, h4.webp, pal.json, atlas.json")
    ap.add_argument("--update-assets", default=None, help="Path to assets/assets.json to update in-place")
    ap.add_argument("--portrait", action="append", default=[], help="Portrait override/addition as key=path.png (e.g. face_osk=../out/face_osk.png)")
    ap.add_argument("--width", type=int, default=4096, help="Atlas width in px (multiple of 4, <= 4096)")
    ap.add_argument("--align", type=int, default=2, help="Frame coordinate alignment (default 2 for clean half-res normals)")
    ap.add_argument("--gap", type=int, default=2, help="Minimum gap between frames in px (default 2)")
    ap.add_argument("--webp-quality", type=int, default=80, help="WebP lossless compression effort (0-100)")
    ap.add_argument("--webp-method", type=int, default=5, help="WebP compression method (0-6)")
    ap.add_argument("--protect-rgb", help="JSON list of priority RGB colors, e.g. eyes and skin highlights")
    args = ap.parse_args()

    if not args.spr_dir and not args.base:
        ap.error("Provide at least one of --spr-dir or --base")

    base_data = None
    merged = {}

    if args.base:
        base_frames, base_data = load_base_frames(args.base)
        for f in base_frames:
            merged.setdefault((f["n"], f["k"]), []).append(f)

    new_tracks = 0
    if args.spr_dir:
        baked_frames = load_baked_frames(args.spr_dir)
        by_track = {}
        for f in baked_frames:
            by_track.setdefault((f["n"], f["k"]), []).append(f)
        for key, flist in by_track.items():
            merged[key] = sorted(flist, key=lambda x: x["i"])
            new_tracks += 1

    frames = [f for key in sorted(merged.keys()) for f in merged[key]]
    if not frames:
        sys.exit("No frames found to pack.")

    protected_rgb = set()
    if args.protect_rgb:
        with open(args.protect_rgb, encoding="utf-8") as fh:
            protected_rgb = {tuple(rgb) for rgb in json.load(fh)}
    pal, lut, merged_colors = build_palette(frames, protected_rgb)
    ordered, width, height = pack_shelf(frames, args.width, align=args.align, gap=args.gap)
    ix_im, h4_im, atlas = render_sheets(ordered, width, height, lut)

    ix_bytes = encode_webp(ix_im, quality=args.webp_quality, method=args.webp_method)
    h4_bytes = encode_webp(h4_im, quality=args.webp_quality, method=args.webp_method)
    pal_json = [[r, g, b, e] for (r, g, b, e) in pal]
    pal_raw = bytes([c for entry in pal_json for c in entry])

    os.makedirs(args.out_dir, exist_ok=True)
    with open(os.path.join(args.out_dir, "ix.webp"), "wb") as fh:
        fh.write(ix_bytes)
    with open(os.path.join(args.out_dir, "h4.webp"), "wb") as fh:
        fh.write(h4_bytes)
    with open(os.path.join(args.out_dir, "pal.json"), "w", encoding="utf-8") as fh:
        json.dump(pal_json, fh, separators=(",", ":"))
    with open(os.path.join(args.out_dir, "atlas.json"), "w", encoding="utf-8") as fh:
        json.dump(atlas, fh, separators=(",", ":"))

    if args.update_assets:
        assets = base_data if base_data is not None else json.load(open(args.update_assets, "r", encoding="utf-8"))
        assets["atlas"] = atlas
        assets["pal"] = base64.b64encode(pal_raw).decode("ascii")
        assets["spr"] = "data:image/webp;base64," + base64.b64encode(ix_bytes).decode("ascii")
        assets["sprn"] = "data:image/webp;base64," + base64.b64encode(h4_bytes).decode("ascii")
        for spec in args.portrait:
            if "=" not in spec:
                raise ValueError(f"Invalid --portrait '{spec}', expected key=path")
            pkey, ppath = spec.split("=", 1)
            raw_png = open(ppath, "rb").read()
            im = Image.open(io.BytesIO(raw_png))
            if im.size != (72, 72):
                raise ValueError(f"Portrait {pkey} is {im.size}, expected (72, 72)")
            assets[pkey] = "data:image/png;base64," + base64.b64encode(raw_png).decode("ascii")

        out_str = json.dumps(assets, separators=(",", ":"))
        with open(args.update_assets, "w", encoding="utf-8") as fh:
            fh.write(out_str)
        gz_len = len(gzip.compress(out_str.encode("utf-8"), compresslevel=9))
        print(f"updated {args.update_assets}: raw={len(out_str):,} B, gzip9={gz_len:,} B")

    print(
        f"finalized {len(frames)} frames ({new_tracks} baked tracks) -> "
        f"ix={width}x{height} ({len(ix_bytes):,} B), "
        f"h4={width//2}x{height//2} ({len(h4_bytes):,} B), "
        f"pal={len(pal)}/{MAX_PAL} (merged={merged_colors})"
    )


if __name__ == "__main__":
    main()
