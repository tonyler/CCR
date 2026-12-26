#!/usr/bin/env python3
"""Extract the 8 approved v2 Hi-Bit cutscene portraits from sheet3_cutscene_portraits.png.

Outputs crisp 128x128 WebP portraits under assets/prologue/portraits/, a JSON
portrait manifest, and a labeled verification contact sheet under
media/models/prologue-v2/portraits_verify.png.
"""

import argparse
import json
import os
from PIL import Image, ImageDraw, ImageFont

# Exact inner-frame square crops (266x266) inside the ornate gold borders of
# sheet3_cutscene_portraits.png (1344x756, 4 cols x 2 rows), zero border bleed.
PORTRAITS = [
    {"id": "HERO",         "key": "face_hero_v2",     "file": "hero.webp",         "actor": "hero_unarmored", "storyName": "The Runner (Hero)", "box": (63, 52, 329, 318)},
    {"id": "KAEL CALM",    "key": "face_kael_calm",   "file": "kael_calm.webp",    "actor": "kael_unarmored", "storyName": "Kael (Calm)",       "box": (382, 52, 648, 318)},
    {"id": "KAEL GRIEF",   "key": "face_kael_grief",  "file": "kael_grief.webp",   "actor": "kael_unarmored", "storyName": "Kael (Grief)",      "box": (701, 52, 967, 318)},
    {"id": "KAEL SKY VOW", "key": "face_kael_sky_vow","file": "kael_sky_vow.webp", "actor": "kael_unarmored", "storyName": "Kael (Sky Vow)",    "box": (1020, 52, 1286, 318)},
    {"id": "FATHER",       "key": "face_father",      "file": "father.webp",       "actor": "kael_father",    "storyName": "Bren (Father)",     "box": (63, 416, 329, 682)},
    {"id": "MOTHER",       "key": "face_mother",      "file": "mother.webp",       "actor": "kael_mother",    "storyName": "Lina (Mother)",     "box": (382, 416, 648, 682)},
    {"id": "GRANDPA",      "key": "face_grandpa",     "file": "grandpa.webp",      "actor": "kael_grandpa",   "storyName": "Elder Toma",        "box": (701, 416, 967, 682)},
    {"id": "CAPTAIN",      "key": "face_captain",     "file": "captain.webp",      "actor": "army_captain",   "storyName": "Regime Captain",    "box": (1020, 416, 1286, 682)},
]


def main():
    ap = argparse.ArgumentParser(description="Extract v2 cutscene portraits into assets/prologue/portraits/")
    ap.add_argument("--src", default="art/prologue-v2/portrait-source.png")
    ap.add_argument("--out-dir", default="assets/prologue/portraits")
    ap.add_argument("--verify-sheet", default="media/models/prologue-v2/portraits_verify.png")
    ap.add_argument("--size", type=int, default=128, help="Output portrait square dimension (px)")
    ap.add_argument("--quality", type=int, default=90, help="WebP quality (0-100)")
    args = ap.parse_args()

    src_im = Image.open(args.src).convert("RGB")
    if src_im.size != (1344, 756):
        ap.error("Expected the approved 1344 x 756 portrait sheet")
    os.makedirs(args.out_dir, exist_ok=True)
    os.makedirs(os.path.dirname(args.verify_sheet), exist_ok=True)

    manifest = {}
    crops = []
    total_bytes = 0

    for entry in PORTRAITS:
        crop = src_im.crop(entry["box"]).resize((args.size, args.size), Image.Resampling.LANCZOS)
        out_path = os.path.join(args.out_dir, entry["file"])
        crop.save(out_path, format="WEBP", quality=args.quality, method=6)
        size_b = os.path.getsize(out_path)
        total_bytes += size_b
        manifest[entry["id"]] = {
            "key": entry["key"],
            "file": f"portraits/{entry['file']}",
            "actor": entry["actor"],
            "storyName": entry["storyName"],
            "width": args.size,
            "height": args.size,
            "bytes": size_b,
        }
        with Image.open(out_path) as packed:
            crops.append((entry, packed.convert("RGB"), size_b))

    # Build verification contact sheet (4x2, 2x zoom so every pixel can be audited cleanly)
    scale = 2
    tile = args.size * scale
    pad = 24
    head_h = 50
    label_h = 34
    cw = tile + 20
    ch = tile + label_h + 16
    sheet_w = 4 * cw + pad * 2
    sheet_h = head_h + 2 * ch + pad * 2
    sheet = Image.new("RGB", (sheet_w, sheet_h), (18, 22, 32))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default()

    draw.text(
        (pad, 18),
        f"PROLOGUE V2 CUTSCENE PORTRAITS ({args.size}x{args.size} WEBP q={args.quality}, TOTAL {total_bytes/1024:.1f} KB)",
        fill=(238, 214, 162),
        font=font,
    )

    for idx, (entry, crop, size_b) in enumerate(crops):
        col = idx % 4
        row = idx // 4
        x0 = pad + col * cw
        y0 = head_h + pad + row * ch
        draw.rectangle([x0 + 4, y0 + 4, x0 + cw - 5, y0 + ch - 5], fill=(26, 30, 44), outline=(140, 122, 86))
        up = crop.resize((tile, tile), Image.Resampling.NEAREST)
        sheet.paste(up, (x0 + 10, y0 + 10))
        lbl = f"{entry['id']} ({size_b/1024:.1f} KB)"
        draw.text((x0 + 12, y0 + tile + 18), lbl, fill=(225, 228, 238), font=font)

    sheet.save(args.verify_sheet, optimize=True)
    with open(os.path.join(args.out_dir, "portraits.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)

    print(f"Extracted {len(PORTRAITS)} portraits ({args.size}x{args.size} WebP) -> {total_bytes:,} B total ({total_bytes/1024:.1f} KB)")
    print(f"Wrote verification sheet: {args.verify_sheet}")


if __name__ == "__main__":
    main()
