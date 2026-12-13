#!/usr/bin/env python3
"""
Studio Art Processor for 《一抽带一串：连锁收杂物》 (wc-chain-tidy).
- Converts Nano Banana 9:16 desk backgrounds into crisp 720x960 progressive JPEGs.
- Performs continuous chroma-key matting + edge despill + bounding-box auto-centering
  on the 3x3 sprite sheets -> packs into razor-clean 576x576 (192x192/cell) RGBA PNG atlases.
"""
import os
from pathlib import Path
import numpy as np
from PIL import Image

BRAIN_DIR = Path(r"C:\Users\pc\.gemini\antigravity-cli\brain\d500f627-7822-44e5-ac7f-7a300e3a460d")
OUT_DIR = Path(r"E:\code\GameCollections\projects\wc-chain-tidy\assets\textures")
OUT_DIR.mkdir(parents=True, exist_ok=True)

DESK_FILES = {
    "desk_warm_oak.jpg": "desk_warm_oak_1797087158952.jpg",
    "desk_kitchen.jpg": "desk_kitchen_1797087153957.jpg",
    "desk_nordic.jpg": "desk_nordic_1797087151013.jpg",
    "desk_vanity.jpg": "desk_vanity_1797087150934.jpg",
    "desk_sakura.jpg": "sakura_tatami_hinoki_bg_1797131265434.jpg",
    "desk_cafe.jpg": "vintage_coffee_shop_walnut_counter_1797131263697.jpg",
    "desk_studio.jpg": "sunlit_studio_drafting_desk_bg_1797131267316.jpg",
    "desk_attic.jpg": "cozy_starry_attic_desk_bg_1797131265373.jpg",
}

SHEETS = [
    ("atlas_anchors_tech.png", "sheet_anchors_tech_1797087211407.jpg", "green", 3, 192, True),
    ("atlas_clothing_metal.png", "sheet_clothing_metal_v2_1797087176568.jpg", "green", 3, 192, True),
    ("atlas_daily_special.png", "sheet_daily_special_1797087160013.jpg", "magenta", 3, 192, True),
    ("atlas_extras.png", "cozy_desk_items_2x2_sprites_1797088076019.jpg", "magenta", 2, 192, False),
    ("atlas_bins_ui.png", "organizer_trays_trophy_sheet_1797088305086.jpg", "green", 2, 256, False),
    ("atlas_boosters.png", "booster_coin_spritesheet_v3_1797088412164.jpg", "green", 2, 192, False),
    ("atlas_v4_items.png", "cozy_desktop_items_3x3_spritesheet_1797131268946.jpg", "green", 3, 192, False),
    ("atlas_v4_boosters_pets.png", "tidying_game_boosters_pets_sheet_1797131278936.jpg", "green", 3, 192, False),
]


def process_desks():
    for out_name, src_name in DESK_FILES.items():
        src = BRAIN_DIR / src_name
        img = Image.open(src).convert("RGB")
        # Crop cleanly to 720x960 aspect (3:4) centered vertically so plank proportions stay natural
        sw, sh = img.size
        target_ratio = 720 / 960
        cur_ratio = sw / sh
        if cur_ratio < target_ratio:
            new_h = int(sw / target_ratio)
            top = max(0, (sh - new_h) // 2)
            img = img.crop((0, top, sw, top + new_h))
        else:
            new_w = int(sh * target_ratio)
            left = max(0, (sw - new_w) // 2)
            img = img.crop((left, 0, left + new_w, sh))
        img = img.resize((720, 960), Image.Resampling.LANCZOS)
        out_path = OUT_DIR / out_name
        img.save(out_path, format="JPEG", quality=84, optimize=True, progressive=True)
        print(f"  [DESK] {out_name}: {out_path.stat().st_size / 1024:.1f} KB")


def chroma_cutout_cell(cell_img: Image.Image, key: str) -> Image.Image:
    arr = np.asarray(cell_img.convert("RGBA"), dtype=np.float32)
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    if key == "green":
        # Pure chroma green #00FF00: G >> max(R, B)
        chroma = g - np.maximum(r, b)
        lo, hi = 24.0, 92.0
    else:
        # Pure chroma magenta #FF00FF: min(R, B) >> G
        chroma = np.minimum(r, b) - g
        lo, hi = 24.0, 92.0

    # Smooth anti-aliased alpha matte
    alpha = np.clip((hi - chroma) / (hi - lo), 0.0, 1.0)
    # Slightly tighten fringe alpha so outer glow disappears completely
    alpha = np.where(alpha < 0.06, 0.0, alpha)

    # Color-spill decontamination on edge pixels (replace residual green/magenta spill with clean dark espresso ink!)
    if key == "green":
        spill_mask = chroma > 6.0
        max_rb = np.maximum(r, b)
        g_clean = np.where(spill_mask, np.minimum(g, max_rb * 0.94), g)
        # Blend semi-transparent edge pixels slightly toward dark ink outline (#2B1B12)
        edge = (alpha > 0.0) & (alpha < 0.85)
        r_out = np.where(edge, r * alpha + 43.0 * (1.0 - alpha), r)
        g_out = np.where(edge, g_clean * alpha + 27.0 * (1.0 - alpha), g_clean)
        b_out = np.where(edge, b * alpha + 18.0 * (1.0 - alpha), b)
    else:
        spill_mask = chroma > 6.0
        # On magenta key, clamp excess R & B above G on spill pixels and darken fringe toward ink
        edge = (alpha > 0.0) & (alpha < 0.88)
        r_clean = np.where(spill_mask & ~edge, np.minimum(r, np.maximum(g * 1.15, b * 0.92)), r)
        b_clean = np.where(spill_mask & ~edge, np.minimum(b, np.maximum(g * 1.15, r * 0.92)), b)
        r_out = np.where(edge, 43.0 + (r_clean - 43.0) * alpha * 0.65, r_clean)
        g_out = np.where(edge, 27.0 + (g - 27.0) * alpha * 0.65, g)
        b_out = np.where(edge, 18.0 + (b_clean - 18.0) * alpha * 0.65, b_clean)

    out = np.zeros_like(arr, dtype=np.uint8)
    out[:, :, 0] = np.clip(r_out, 0, 255).astype(np.uint8)
    out[:, :, 1] = np.clip(g_out, 0, 255).astype(np.uint8)
    out[:, :, 2] = np.clip(b_out, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def process_sheets():
    for out_name, src_name, key, grid, cell_out, strip_seam in SHEETS:
        pad = 8 if cell_out >= 256 else 10
        inner = cell_out - pad * 2
        src = BRAIN_DIR / src_name
        img = Image.open(src).convert("RGB")
        w, h = img.size
        cw = w // grid
        ch = h // grid

        atlas = Image.new("RGBA", (cell_out * grid, cell_out * grid), (0, 0, 0, 0))
        for row in range(grid):
            for col in range(grid):
                x0 = col * cw
                y0 = row * ch
                x1 = w if col == grid - 1 else (col + 1) * cw
                y1 = h if row == grid - 1 else (row + 1) * ch
                cell = img.crop((x0, y0, x1, y1))
                cut = chroma_cutout_cell(cell, key)

                # Strip tiny stray slivers touching split seams when enabled
                alpha_np = np.asarray(cut)[:, :, 3].copy()
                if strip_seam:
                    mask = alpha_np > 36
                    h_c, w_c = mask.shape
                    col_sum = mask.sum(axis=0)
                    mid_x = w_c // 2
                    x_left = mid_x
                    gap = 0
                    for x in range(mid_x, -1, -1):
                        if col_sum[x] > 2:
                            x_left = x
                            gap = 0
                        else:
                            gap += 1
                            if gap > 14 and x < mid_x - 24:
                                break
                    x_right = mid_x
                    gap = 0
                    for x in range(mid_x, w_c):
                        if col_sum[x] > 2:
                            x_right = x
                            gap = 0
                        else:
                            gap += 1
                            if gap > 14 and x > mid_x + 24:
                                break
                    if x_left > 0 or x_right < w_c - 1:
                        cut_arr = np.asarray(cut).copy()
                        cut_arr[:, :x_left, 3] = 0
                        cut_arr[:, x_right + 1 :, 3] = 0
                        cut = Image.fromarray(cut_arr, mode="RGBA")
                        alpha_np = cut_arr[:, :, 3]

                # Tight bounding box around opaque pixels for razor-centered placement!
                ys, xs = np.where(alpha_np > 36)
                if len(xs) > 10 and len(ys) > 10:
                    bx0 = max(0, int(xs.min()) - 2)
                    by0 = max(0, int(ys.min()) - 2)
                    bx1 = min(cut.width, int(xs.max()) + 3)
                    by1 = min(cut.height, int(ys.max()) + 3)
                    cropped = cut.crop((bx0, by0, bx1, by1))
                    scale = min(inner / cropped.width, inner / cropped.height)
                    nw = max(1, int(round(cropped.width * scale)))
                    nh = max(1, int(round(cropped.height * scale)))
                    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
                    dx = col * cell_out + (cell_out - nw) // 2
                    dy = row * cell_out + (cell_out - nh) // 2
                    atlas.paste(resized, (dx, dy), resized)
                else:
                    resized = cut.resize((inner, inner), Image.Resampling.LANCZOS)
                    atlas.paste(resized, (col * cell_out + pad, row * cell_out + pad), resized)

        out_path = OUT_DIR / out_name
        # Save crisp optimized RGBA PNG (palette-quantized 256-color RGBA via FastOctree cuts size 60%+ with near-lossless visual quality!)
        quant = atlas.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        quant.save(out_path, format="PNG", optimize=True)
        print(f"  [ATLAS] {out_name}: {out_path.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    print("[process-chain-tidy-art] Generating optimized textures...")
    process_desks()
    process_sheets()
    total_kb = sum(p.stat().st_size for p in OUT_DIR.glob("*")) / 1024
    print(f"[process-chain-tidy-art] DONE! Total texture payload: {total_kb:.1f} KB")
