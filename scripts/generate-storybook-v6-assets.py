#!/usr/bin/env python3
"""
Generate `public/visual-v2/storybook-v6/*.webp` (12 high-craft watercolor storybook
illustrations) and `public/visual-v2/storybook-v6/manifest.json`.

Technique:
- Renders at 2x supersampled resolution (1024x1024 or 1536x1024) using PyCairo
  for anti-aliased Bezier brushwork, multi-stop radial/linear watercolor washes,
  and warm sepia ink contours.
- Applies organic watercolor paper tooth & pigment granulation via NumPy + Pillow
  while keeping alpha=0 background pixels untouched.
- Downsamples via Pillow LANCZOS to 512x512 or 768x512 and saves RGBA WebP <= 80KB.
- Strictly zero embedded text characters inside illustrations.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Dict, List, Tuple

import cairo
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "visual-v2" / "storybook-v6"
MANIFEST_PATH = OUT_DIR / "manifest.json"
MAX_BYTES = 80 * 1024  # <= 80KB hard limit

# Harmonious --qy-* storybook palette
PALETTE = {
    "cream_0": "#FAF7F0",
    "cream_1": "#F3EEE3",
    "cream_2": "#EAE2D3",
    "cream_3": "#DFD4C0",
    "sepia_ink": "#5A3F1B",
    "dark_ink": "#3B2918",
    "umber": "#7A5423",
    "ochre_bg": "#F8F0DF",
    "ochre_light": "#F3D9A4",
    "ochre_mid": "#CFA66B",
    "ochre_deep": "#A87033",
    "moss_bg": "#EBF2EA",
    "sage_light": "#CFE2CE",
    "sage_mid": "#8EB296",
    "sage_deep": "#456F52",
    "twilight_bg": "#EAF1F5",
    "twilight_light": "#D2E3EE",
    "twilight_mid": "#8AAEC3",
    "twilight_deep": "#2E546E",
    "hibiscus_bg": "#F6ECE8",
    "hibiscus_light": "#EFCAC1",
    "hibiscus_mid": "#C98E80",
    "hibiscus_deep": "#8A473D",
    "moonlit_bg": "#ECEFF6",
    "moonlit_light": "#CED6EC",
    "moonlit_mid": "#96A1C7",
    "moonlit_deep": "#2C365C",
    "fur_taupe": "#9B7B5B",
    "fur_taupe_dark": "#6E5238",
    "fur_cream": "#FBF3E2",
    "bear_honey": "#E3B26B",
    "bear_honey_dark": "#B8813E",
    "cheek_rose": "#E7A598",
}


def hex_rgba(hex_color: str, alpha: float = 1.0) -> Tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    return (r, g, b, alpha)


def set_color(ctx: cairo.Context, hex_color: str, alpha: float = 1.0) -> None:
    ctx.set_source_rgba(*hex_rgba(hex_color, alpha))


def cairo_to_pil_rgba(surface: cairo.ImageSurface) -> Image.Image:
    """Convert premultiplied ARGB32 Cairo surface to straight RGBA Pillow Image."""
    w = surface.get_width()
    h = surface.get_height()
    buf = np.frombuffer(surface.get_data(), dtype=np.uint8).reshape((h, w, 4)).copy()
    b = buf[:, :, 0].astype(np.float32)
    g = buf[:, :, 1].astype(np.float32)
    r = buf[:, :, 2].astype(np.float32)
    a = buf[:, :, 3]

    mask = a > 0
    r_out = np.zeros_like(a, dtype=np.uint8)
    g_out = np.zeros_like(a, dtype=np.uint8)
    b_out = np.zeros_like(a, dtype=np.uint8)

    scale = np.zeros_like(b)
    scale[mask] = 255.0 / a[mask].astype(np.float32)
    r_out[mask] = np.clip(np.round(r[mask] * scale[mask]), 0, 255).astype(np.uint8)
    g_out[mask] = np.clip(np.round(g[mask] * scale[mask]), 0, 255).astype(np.uint8)
    b_out[mask] = np.clip(np.round(b[mask] * scale[mask]), 0, 255).astype(np.uint8)

    rgba = np.stack([r_out, g_out, b_out, a], axis=-1)
    return Image.fromarray(rgba, mode="RGBA")


def apply_watercolor_paper_finish(
    img: Image.Image, seed: int, strength: float = 1.0
) -> Image.Image:
    """Add subtle cold-pressed watercolor paper grain & pigment granulation."""
    rng = np.random.default_rng(seed)
    w, h = img.size
    arr = np.array(img, dtype=np.float32)

    # Low-frequency pigment bloom + fine cold-press paper grain (delicate silky paper tooth)
    coarse = rng.normal(0.0, 1.0, (max(8, h // 24), max(8, w // 24))).astype(np.float32)
    coarse_img = Image.fromarray(
        np.clip((coarse * 38 + 128), 0, 255).astype(np.uint8), mode="L"
    ).resize((w, h), Image.Resampling.BICUBIC)
    coarse_arr = (np.array(coarse_img, dtype=np.float32) - 128.0) / 38.0

    fine = rng.normal(0.0, 1.0, (max(16, h // 2), max(16, w // 2))).astype(np.float32)
    fine_img = Image.fromarray(
        np.clip((fine * 32 + 128), 0, 255).astype(np.uint8), mode="L"
    ).resize((w, h), Image.Resampling.BILINEAR)
    fine_arr = (np.array(fine_img, dtype=np.float32) - 128.0) / 32.0

    grain = (coarse_arr * 2.2 + fine_arr * 2.3) * strength
    alpha_norm = arr[:, :, 3:4] / 255.0

    # Modulate RGB subtly only on visible pixels (keeps alpha=0 pure transparent)
    arr[:, :, 0] = np.clip(arr[:, :, 0] + grain * 1.05 * alpha_norm[:, :, 0], 0, 255)
    arr[:, :, 1] = np.clip(arr[:, :, 1] + grain * 0.95 * alpha_norm[:, :, 0], 0, 255)
    arr[:, :, 2] = np.clip(arr[:, :, 2] + grain * 0.78 * alpha_norm[:, :, 0], 0, 255)

    out = Image.fromarray(arr.astype(np.uint8), mode="RGBA")
    # Subtle soft bloom pass on alpha-masked paint for organic watercolor feel
    return out


def rounded_rect_path(
    ctx: cairo.Context, x: float, y: float, w: float, h: float, r: float
) -> None:
    r = min(r, w / 2.0, h / 2.0)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def draw_soft_shadow(
    ctx: cairo.Context, cx: float, cy: float, rx: float, ry: float, alpha: float = 0.22
) -> None:
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    pat = cairo.RadialGradient(0, 0, 0.05, 0, 0, 1.0)
    pat.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["umber"], alpha))
    pat.add_color_stop_rgba(0.65, *hex_rgba(PALETTE["ochre_mid"], alpha * 0.55))
    pat.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["ochre_mid"], 0.0))
    ctx.set_source(pat)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.fill()
    ctx.restore()


def draw_watercolor_blob(
    ctx: cairo.Context,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    color_inner: str,
    color_outer: str,
    alpha: float = 0.75,
) -> None:
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    pat = cairo.RadialGradient(-0.15, -0.15, 0.05, 0, 0, 1.0)
    pat.add_color_stop_rgba(0.0, *hex_rgba(color_inner, alpha))
    pat.add_color_stop_rgba(0.7, *hex_rgba(color_outer, alpha * 0.72))
    pat.add_color_stop_rgba(1.0, *hex_rgba(color_outer, 0.0))
    ctx.set_source(pat)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.fill()
    ctx.restore()


def draw_star_sparkle(
    ctx: cairo.Context,
    cx: float,
    cy: float,
    outer_r: float,
    fill_hex: str = "#F7E3A8",
    stroke_hex: str | None = "#C2813B",
    alpha: float = 0.92,
) -> None:
    ctx.save()
    ctx.translate(cx, cy)
    # Soft glow behind star
    pat = cairo.RadialGradient(0, 0, 0, 0, 0, outer_r * 1.9)
    pat.add_color_stop_rgba(0, *hex_rgba(fill_hex, alpha * 0.5))
    pat.add_color_stop_rgba(1, *hex_rgba(fill_hex, 0.0))
    ctx.set_source(pat)
    ctx.arc(0, 0, outer_r * 1.9, 0, 2 * math.pi)
    ctx.fill()

    inner_r = outer_r * 0.36
    ctx.move_to(0, -outer_r)
    for i in range(8):
        ang = (i + 1) * math.pi / 4.0 - math.pi / 2.0
        r = inner_r if i % 2 == 0 else outer_r
        ctx.line_to(math.cos(ang) * r, math.sin(ang) * r)
    ctx.close_path()
    set_color(ctx, fill_hex, alpha)
    ctx.fill_preserve()
    if stroke_hex:
        set_color(ctx, stroke_hex, alpha * 0.75)
        ctx.set_line_width(max(1.5, outer_r * 0.1))
        ctx.stroke()
    else:
        ctx.new_path()
    ctx.restore()


def draw_ink_stroke(
    ctx: cairo.Context, width: float = 4.0, color: str = "sepia_ink", alpha: float = 0.88
) -> None:
    set_color(ctx, PALETTE[color], alpha)
    ctx.set_line_width(width)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.stroke()


def draw_wooden_block_rect(
    ctx: cairo.Context,
    x: float,
    y: float,
    w: float,
    h: float,
    r: float,
    base_hex: str,
    light_hex: str,
    deep_hex: str,
    ink_width: float = 4.0,
) -> None:
    ctx.save()
    rounded_rect_path(ctx, x, y, w, h, r)
    pat = cairo.LinearGradient(x, y, x + w, y + h)
    pat.add_color_stop_rgba(0.0, *hex_rgba(light_hex, 0.96))
    pat.add_color_stop_rgba(0.55, *hex_rgba(base_hex, 0.96))
    pat.add_color_stop_rgba(1.0, *hex_rgba(deep_hex, 0.96))
    ctx.set_source(pat)
    ctx.fill_preserve()
    ctx.clip()

    # Subtle wood grain arcs
    set_color(ctx, PALETTE["umber"], 0.14)
    ctx.set_line_width(2.0)
    for gy in (y + h * 0.3, y + h * 0.65):
        ctx.move_to(x + 6, gy)
        ctx.curve_to(x + w * 0.35, gy - 5, x + w * 0.7, gy + 5, x + w - 6, gy - 1)
        ctx.stroke()

    # Top bevel highlight
    set_color(ctx, PALETTE["cream_0"], 0.35)
    ctx.set_line_width(3.0)
    ctx.move_to(x + r, y + 3)
    ctx.line_to(x + w - r, y + 3)
    ctx.stroke()
    ctx.restore()

    rounded_rect_path(ctx, x, y, w, h, r)
    draw_ink_stroke(ctx, ink_width)


def draw_postcard_frame(
    ctx: cairo.Context,
    w: int,
    h: int,
    bg_top: str,
    bg_bottom: str,
    border_hex: str,
) -> Tuple[float, float, float, float]:
    """Draws a warm cotton-paper storybook postcard base with soft shadow & returns inner rect."""
    pad_x, pad_y = 66.0, 52.0
    cw, ch = w - 2 * pad_x, h - 2 * pad_y

    # Soft lift shadow underneath card
    for step, a in ((22, 0.08), (12, 0.12), (5, 0.16)):
        rounded_rect_path(ctx, pad_x + 6, pad_y + 14 + step * 0.35, cw, ch, 46)
        set_color(ctx, PALETTE["umber"], a)
        ctx.fill()

    # Cream deckle-paper border
    rounded_rect_path(ctx, pad_x, pad_y, cw, ch, 44)
    set_color(ctx, PALETTE["cream_0"], 0.99)
    ctx.fill_preserve()
    set_color(ctx, border_hex, 0.78)
    ctx.set_line_width(5.0)
    ctx.stroke()

    # Inner watercolor art panel
    inset = 26.0
    ix, iy, iw, ih = pad_x + inset, pad_y + inset, cw - 2 * inset, ch - 2 * inset
    ctx.save()
    rounded_rect_path(ctx, ix, iy, iw, ih, 30)
    pat = cairo.LinearGradient(ix, iy, ix, iy + ih)
    pat.add_color_stop_rgba(0.0, *hex_rgba(bg_top, 1.0))
    pat.add_color_stop_rgba(1.0, *hex_rgba(bg_bottom, 1.0))
    ctx.set_source(pat)
    ctx.fill_preserve()
    ctx.clip()
    return (ix, iy, iw, ih)


def finish_postcard_frame(
    ctx: cairo.Context, ix: float, iy: float, iw: float, ih: float, border_hex: str
) -> None:
    ctx.restore()
    # Delicate inner frame line + tiny corner postage stamp scalloped ornament (no text!)
    rounded_rect_path(ctx, ix, iy, iw, ih, 30)
    set_color(ctx, border_hex, 0.45)
    ctx.set_line_width(3.0)
    ctx.stroke()

    # Top-right decorative botanical stamp rectangle (purely visual, zero text)
    sx, sy, sw, sh = ix + iw - 128, iy + 26, 94, 72
    rounded_rect_path(ctx, sx, sy, sw, sh, 10)
    set_color(ctx, PALETTE["cream_0"], 0.85)
    ctx.fill_preserve()
    set_color(ctx, border_hex, 0.65)
    ctx.set_line_width(2.5)
    ctx.stroke()
    # Tiny golden heart/leaf emblem inside stamp
    draw_star_sparkle(ctx, sx + sw / 2, sy + sh / 2, 17, PALETTE["ochre_light"], PALETTE["ochre_deep"], 0.9)


# =============================================================================
# 1. lele_hedgehog.webp — 小刺猬乐乐 (holding a cozy warm cushion)
# =============================================================================
def paint_lele_hedgehog(ctx: cairo.Context, w: int, h: int) -> None:
    cx, cy = w * 0.50, h * 0.53
    draw_soft_shadow(ctx, cx, h * 0.885, 235, 38, 0.25)

    # Cozy soft aura behind Lele
    draw_watercolor_blob(ctx, cx, cy - 30, 320, 310, PALETTE["ochre_bg"], PALETTE["cream_2"], 0.35)

    # Back quill silhouette (organic layered spikes around top & sides)
    ctx.save()
    ctx.translate(cx, cy - 30)
    num_spikes = 30
    ctx.move_to(-215, 115)
    for i in range(num_spikes + 1):
        t = i / num_spikes
        ang = math.pi * (1.12 - t * 1.24)  # sweeps from left-bottom over top to right-bottom
        base_rx, base_ry = 248, 252
        tip_boost = 34 if (i % 2 == 0) else 22
        if 0.35 < t < 0.65:
            tip_boost += 8
        mx = math.cos(ang) * base_rx
        my = -math.sin(ang) * base_ry
        tx = math.cos(ang - 0.03) * (base_rx + tip_boost)
        ty = -math.sin(ang - 0.03) * (base_ry + tip_boost)
        nx = math.cos(ang - 0.065) * (base_rx - 4)
        ny = -math.sin(ang - 0.065) * (base_ry - 4)
        ctx.line_to(mx, my)
        ctx.line_to(tx, ty)
        ctx.line_to(nx, ny)
    ctx.curve_to(230, 210, 140, 275, 0, 278)
    ctx.curve_to(-140, 275, -230, 210, -215, 115)
    ctx.close_path()

    pat = cairo.RadialGradient(-40, -110, 30, 0, 0, 320)
    pat.add_color_stop_rgba(0.0, *hex_rgba("#BA9A76", 1.0))
    pat.add_color_stop_rgba(0.65, *hex_rgba(PALETTE["fur_taupe"], 1.0))
    pat.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["fur_taupe_dark"], 1.0))
    ctx.set_source(pat)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.8)

    # Individual watercolor quill strokes for fur depth
    for i in range(44):
        ang = math.pi * (0.08 + (i / 43.0) * 0.84)
        r_in = 175 + (i % 3) * 20
        r_out = 235 + (i % 2) * 18
        x1, y1 = math.cos(ang) * r_in, -math.sin(ang) * r_in
        x2, y2 = math.cos(ang) * r_out, -math.sin(ang) * r_out
        set_color(ctx, PALETTE["cream_1"] if i % 3 == 0 else PALETTE["fur_taupe_dark"], 0.35)
        ctx.set_line_width(3.0)
        ctx.move_to(x1, y1)
        ctx.line_to(x2, y2)
        ctx.stroke()

    # Rounded ears
    for side in (-1, 1):
        ex, ey = side * 148, -122
        ctx.save()
        ctx.translate(ex, ey)
        ctx.rotate(side * 0.25)
        ctx.scale(42, 48)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, "#D9C3A5", 1.0)
        ctx.fill_preserve()
        ctx.restore()
        ctx.save()
        ctx.translate(ex, ey)
        ctx.rotate(side * 0.25)
        ctx.scale(42, 48)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        ctx.restore()
        draw_ink_stroke(ctx, 4.5)

        ctx.save()
        ctx.translate(ex + side * 2, ey + 4)
        ctx.rotate(side * 0.25)
        ctx.scale(23, 28)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, PALETTE["hibiscus_light"], 0.95)
        ctx.fill()
        ctx.restore()

    # Little legs & feet at bottom
    for side in (-1, 1):
        fx, fy = side * 88, 282
        ctx.save()
        ctx.translate(fx, fy)
        ctx.scale(44, 24)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        ctx.restore()
        ctx.save()
        ctx.translate(fx, fy)
        ctx.scale(44, 24)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, "#DFC29E", 1.0)
        ctx.fill_preserve()
        ctx.restore()
        draw_ink_stroke(ctx, 4.2)

    # Cream-ivory face & round body tummy
    ctx.save()
    ctx.move_to(0, -182)
    ctx.curve_to(148, -182, 195, -80, 192, 45)
    ctx.curve_to(192, 200, 125, 272, 0, 272)
    ctx.curve_to(-125, 272, -192, 200, -192, 45)
    ctx.curve_to(-195, -80, -148, -182, 0, -182)
    ctx.close_path()
    pat_face = cairo.RadialGradient(-25, -60, 20, 0, 40, 265)
    pat_face.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["cream_0"], 1.0))
    pat_face.add_color_stop_rgba(0.7, *hex_rgba(PALETTE["fur_cream"], 1.0))
    pat_face.add_color_stop_rgba(1.0, *hex_rgba("#ECD9BA", 1.0))
    ctx.set_source(pat_face)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)
    ctx.restore()

    # Rosy cheeks
    for side in (-1, 1):
        draw_watercolor_blob(ctx, side * 102, -18, 36, 22, PALETTE["cheek_rose"], PALETTE["hibiscus_light"], 0.65)

    # Friendly expressive eyes + tiny catchlights
    for side in (-1, 1):
        ex, ey = side * 66, -64
        ctx.arc(ex, ey, 17, 0, 2 * math.pi)
        set_color(ctx, PALETTE["dark_ink"], 1.0)
        ctx.fill()
        ctx.arc(ex - 5, ey - 6, 5.5, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.95)
        ctx.fill()
        ctx.arc(ex + 5, ey + 5, 2.5, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.7)
        ctx.fill()
        # Soft brow arc
        ctx.arc(ex, ey - 28, 18, math.pi * 1.15, math.pi * 1.85)
        draw_ink_stroke(ctx, 3.2, "umber", 0.75)

    # Cute oval button nose & gentle smile
    ctx.save()
    ctx.translate(0, -34)
    ctx.scale(20, 14)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["dark_ink"], 1.0)
    ctx.fill()
    ctx.restore()
    ctx.arc(-4, -38, 4.5, 0, 2 * math.pi)
    set_color(ctx, PALETTE["cream_0"], 0.55)
    ctx.fill()

    ctx.move_to(-32, -8)
    ctx.curve_to(-16, 12, -2, 8, 0, -14)
    ctx.curve_to(2, 8, 16, 12, 32, -8)
    draw_ink_stroke(ctx, 4.0)

    # Cozy knit scarf around neck (twilight-blue & warm ochre stripes)
    ctx.save()
    ctx.move_to(-155, 28)
    ctx.curve_to(-60, 74, 60, 74, 155, 28)
    ctx.curve_to(170, 56, 162, 84, 142, 92)
    ctx.curve_to(50, 126, -50, 126, -142, 92)
    ctx.curve_to(-162, 84, -170, 56, -155, 28)
    ctx.close_path()
    set_color(ctx, PALETTE["twilight_mid"], 0.96)
    ctx.fill_preserve()
    ctx.clip()
    for sx in range(-160, 170, 44):
        ctx.rectangle(sx, 20, 18, 120)
        set_color(ctx, PALETTE["ochre_light"], 0.85)
        ctx.fill()
    ctx.restore()
    ctx.move_to(-155, 28)
    ctx.curve_to(-60, 74, 60, 74, 155, 28)
    ctx.curve_to(170, 56, 162, 84, 142, 92)
    ctx.curve_to(50, 126, -50, 126, -142, 92)
    ctx.curve_to(-162, 84, -170, 56, -155, 28)
    ctx.close_path()
    draw_ink_stroke(ctx, 4.2)

    # Cozy warm stitched star cushion held in front!
    ctx.save()
    ctx.translate(0, 152)
    ctx.rotate(-0.04)
    # Plump pillow shape
    ctx.move_to(-115, -62)
    ctx.curve_to(-45, -78, 45, -78, 115, -62)
    ctx.curve_to(132, -10, 132, 30, 115, 76)
    ctx.curve_to(45, 92, -45, 92, -115, 76)
    ctx.curve_to(-132, 30, -132, -10, -115, -62)
    ctx.close_path()
    pat_cush = cairo.RadialGradient(-25, -20, 10, 0, 10, 150)
    pat_cush.add_color_stop_rgba(0.0, *hex_rgba("#F7DFD6", 1.0))
    pat_cush.add_color_stop_rgba(0.6, *hex_rgba(PALETTE["hibiscus_mid"], 1.0))
    pat_cush.add_color_stop_rgba(1.0, *hex_rgba("#B07063", 1.0))
    ctx.set_source(pat_cush)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)

    # Corner tassels on the cozy cushion
    for tx, ty in ((-115, -62), (115, -62), (-115, 76), (115, 76)):
        ctx.arc(tx, ty, 11, 0, 2 * math.pi)
        set_color(ctx, PALETTE["ochre_light"], 1.0)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 3.2)

    # Embroidered cream stitching border & center golden star
    set_color(ctx, PALETTE["cream_0"], 0.6)
    ctx.set_line_width(2.5)
    ctx.set_dash([8, 7])
    rounded_rect_path(ctx, -98, -50, 196, 116, 26)
    ctx.stroke()
    ctx.set_dash([])
    draw_star_sparkle(ctx, 0, 8, 34, PALETTE["ochre_light"], PALETTE["umber"], 0.95)
    ctx.restore()

    # Little rounded paws hugging the cushion from both sides
    for side in (-1, 1):
        px, py = side * 124, 146
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(side * -0.25)
        ctx.scale(34, 24)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, "#EED8B8", 1.0)
        ctx.fill_preserve()
        ctx.restore()
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(side * -0.25)
        ctx.scale(34, 24)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        ctx.restore()
        draw_ink_stroke(ctx, 4.2)

    ctx.restore()


# =============================================================================
# 2. starlight_rebuild_tower.webp — glowing wooden/crystal tower blocks
# =============================================================================
def paint_starlight_rebuild_tower(ctx: cairo.Context, w: int, h: int) -> None:
    draw_soft_shadow(ctx, w * 0.5, h * 0.85, 440, 52, 0.22)
    draw_watercolor_blob(ctx, w * 0.5, h * 0.45, 460, 320, PALETTE["ochre_bg"], PALETTE["moonlit_bg"], 0.35)

    # Warm cream/oak base mat
    rounded_rect_path(ctx, 290, 790, 956, 66, 26)
    set_color(ctx, PALETTE["cream_1"], 0.95)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)

    # Bottom wooden blocks (sage + ochre + hibiscus)
    draw_wooden_block_rect(ctx, 370, 646, 250, 144, 20, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 4.5)
    draw_wooden_block_rect(ctx, 648, 646, 245, 144, 20, PALETTE["sage_mid"], PALETTE["sage_light"], PALETTE["sage_deep"], 4.5)
    draw_wooden_block_rect(ctx, 920, 646, 240, 144, 20, PALETTE["twilight_mid"], PALETTE["twilight_light"], PALETTE["twilight_deep"], 4.5)

    # Second playful slightly-tilted layer
    ctx.save()
    ctx.translate(640, 560)
    ctx.rotate(-0.07)
    draw_wooden_block_rect(ctx, -180, -70, 360, 134, 20, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"], PALETTE["hibiscus_deep"], 4.5)
    ctx.restore()

    # Third layer: glowing translucent amber crystal prism block!
    ctx.save()
    ctx.translate(710, 405)
    ctx.rotate(0.05)
    # Starlight crystal glow
    draw_watercolor_blob(ctx, 0, 0, 220, 150, "#FFF0BD", PALETTE["ochre_light"], 0.55)
    rounded_rect_path(ctx, -125, -65, 250, 130, 22)
    pat_crys = cairo.LinearGradient(-125, -65, 125, 65)
    pat_crys.add_color_stop_rgba(0.0, *hex_rgba("#FFF5CF", 0.94))
    pat_crys.add_color_stop_rgba(0.5, *hex_rgba("#F2CA74", 0.90))
    pat_crys.add_color_stop_rgba(1.0, *hex_rgba("#D69B42", 0.92))
    ctx.set_source(pat_crys)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)
    # Crystal facets
    set_color(ctx, PALETTE["cream_0"], 0.55)
    ctx.set_line_width(3.0)
    ctx.move_to(-100, -40)
    ctx.line_to(-25, 42)
    ctx.line_to(95, -35)
    ctx.stroke()
    ctx.restore()

    # Top cute wooden triangle spire + star finial
    ctx.save()
    ctx.translate(718, 250)
    ctx.rotate(0.05)
    ctx.move_to(-82, 76)
    ctx.line_to(0, -68)
    ctx.line_to(82, 76)
    ctx.close_path()
    pat_tri = cairo.LinearGradient(-80, -60, 80, 76)
    pat_tri.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["moonlit_light"], 0.98))
    pat_tri.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["moonlit_mid"], 0.98))
    ctx.set_source(pat_tri)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)
    ctx.restore()

    # Playful tumbled little cylinder block on the right + dotted sparkle arc
    ctx.save()
    ctx.translate(1065, 550)
    ctx.rotate(0.28)
    draw_wooden_block_rect(ctx, -65, -45, 130, 90, 18, PALETTE["ochre_light"], PALETTE["cream_0"], PALETTE["ochre_mid"], 4.0)
    ctx.restore()

    set_color(ctx, PALETTE["ochre_deep"], 0.55)
    ctx.set_line_width(4.0)
    ctx.set_dash([10, 12])
    ctx.move_to(885, 320)
    ctx.curve_to(1040, 260, 1140, 360, 1080, 480)
    ctx.stroke()
    ctx.set_dash([])

    draw_star_sparkle(ctx, 722, 136, 36, "#FFF3BD", PALETTE["ochre_deep"], 0.96)
    draw_star_sparkle(ctx, 460, 355, 22, "#FFF3BD", PALETTE["ochre_deep"], 0.85)
    draw_star_sparkle(ctx, 1110, 310, 24, "#FFF3BD", PALETTE["ochre_deep"], 0.85)


# =============================================================================
# 3. starlight_rebuild_arch.webp — rainbow warm wooden arch bridge blocks
# =============================================================================
def paint_starlight_rebuild_arch(ctx: cairo.Context, w: int, h: int) -> None:
    draw_soft_shadow(ctx, w * 0.5, h * 0.85, 480, 52, 0.22)
    draw_watercolor_blob(ctx, w * 0.5, h * 0.45, 480, 320, PALETTE["twilight_bg"], PALETTE["ochre_bg"], 0.35)

    # Two sturdy pillars (sage & twilight)
    draw_wooden_block_rect(ctx, 290, 525, 195, 295, 22, PALETTE["sage_mid"], PALETTE["sage_light"], PALETTE["sage_deep"], 4.8)
    draw_wooden_block_rect(ctx, 1050, 525, 195, 295, 22, PALETTE["twilight_mid"], PALETTE["twilight_light"], PALETTE["twilight_deep"], 4.8)

    # Little stepping wooden blocks under the arch
    draw_wooden_block_rect(ctx, 560, 742, 415, 78, 18, PALETTE["cream_2"], PALETTE["cream_0"], PALETTE["ochre_mid"], 4.2)

    # Multi-band pastel rainbow wooden arch spanning from left pillar to right pillar!
    cx, cy = w * 0.5, 560.0
    bands = [
        (385, 315, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"]),
        (315, 248, PALETTE["ochre_mid"], PALETTE["ochre_light"]),
        (248, 182, PALETTE["sage_mid"], PALETTE["sage_light"]),
        (182, 118, PALETTE["twilight_mid"], PALETTE["twilight_light"]),
    ]
    for r_out, r_in, col_deep, col_light in bands:
        ctx.save()
        ctx.arc(cx, cy, r_out, math.pi, 2 * math.pi)
        ctx.arc_negative(cx, cy, r_in, 2 * math.pi, math.pi)
        ctx.close_path()
        pat = cairo.LinearGradient(cx - r_out, cy - r_out, cx + r_out, cy)
        pat.add_color_stop_rgba(0.0, *hex_rgba(col_light, 0.98))
        pat.add_color_stop_rgba(1.0, *hex_rgba(col_deep, 0.98))
        ctx.set_source(pat)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 4.2)
        ctx.restore()

    # Starlight sparkles above the rainbow bridge
    draw_star_sparkle(ctx, cx, 112, 34, "#FFF3BD", PALETTE["ochre_deep"], 0.96)
    draw_star_sparkle(ctx, 460, 210, 22, "#FFF3BD", PALETTE["ochre_deep"], 0.85)
    draw_star_sparkle(ctx, 1085, 210, 22, "#FFF3BD", PALETTE["ochre_deep"], 0.85)
    draw_star_sparkle(ctx, cx, 615, 24, "#FFF3BD", PALETTE["ochre_deep"], 0.82)


# =============================================================================
# 4. starlight_rebuild_castle.webp — cozy smiling cat-ear starlight castle
# =============================================================================
def paint_starlight_rebuild_castle(ctx: cairo.Context, w: int, h: int) -> None:
    draw_soft_shadow(ctx, w * 0.5, h * 0.86, 460, 52, 0.24)
    draw_watercolor_blob(ctx, w * 0.5, h * 0.45, 470, 320, PALETTE["moonlit_bg"], PALETTE["ochre_bg"], 0.36)

    # Left & Right side towers
    draw_wooden_block_rect(ctx, 315, 425, 200, 395, 20, PALETTE["twilight_mid"], PALETTE["twilight_light"], PALETTE["twilight_deep"], 4.5)
    draw_wooden_block_rect(ctx, 1020, 425, 200, 395, 20, PALETTE["sage_mid"], PALETTE["sage_light"], PALETTE["sage_deep"], 4.5)

    # Main cozy cat-ear wooden castle hall
    draw_wooden_block_rect(ctx, 485, 455, 566, 365, 28, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 4.8)

    # Cat-ear roof turrets on main castle + side tower roofs
    roofs = [
        (300, 430, 415, 260, 530, 430, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"]),
        (1005, 430, 1120, 260, 1235, 430, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"]),
        (515, 460, 610, 230, 725, 460, PALETTE["ochre_deep"], PALETTE["ochre_light"]),
        (810, 460, 925, 230, 1020, 460, PALETTE["ochre_deep"], PALETTE["ochre_light"]),
    ]
    for x1, y1, x2, y2, x3, y3, c_deep, c_light in roofs:
        ctx.move_to(x1, y1)
        ctx.line_to(x2, y2)
        ctx.line_to(x3, y3)
        ctx.close_path()
        pat = cairo.LinearGradient(x1, y2, x3, y1)
        pat.add_color_stop_rgba(0.0, *hex_rgba(c_light, 0.98))
        pat.add_color_stop_rgba(1.0, *hex_rgba(c_deep, 0.98))
        ctx.set_source(pat)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 4.5)

    # Cute smiling cat-castle face on central wall!
    # Happy curved smiling eyes
    for ex in (675, 860):
        ctx.arc(ex, 568, 28, math.pi * 1.12, math.pi * 1.88)
        draw_ink_stroke(ctx, 6.0, "dark_ink", 0.92)
    # Rosy cheeks
    draw_watercolor_blob(ctx, 628, 608, 34, 20, PALETTE["cheek_rose"], PALETTE["hibiscus_light"], 0.72)
    draw_watercolor_blob(ctx, 908, 608, 34, 20, PALETTE["cheek_rose"], PALETTE["hibiscus_light"], 0.72)
    # Little kitty smile
    ctx.move_to(742, 604)
    ctx.curve_to(754, 624, 766, 620, 768, 598)
    ctx.curve_to(770, 620, 782, 624, 794, 604)
    draw_ink_stroke(ctx, 5.0, "dark_ink", 0.9)

    # Glowing cozy arched doorway at bottom center
    ctx.move_to(705, 820)
    ctx.line_to(705, 705)
    ctx.arc(768, 705, 63, math.pi, 2 * math.pi)
    ctx.line_to(831, 820)
    ctx.close_path()
    pat_door = cairo.RadialGradient(768, 745, 10, 768, 745, 110)
    pat_door.add_color_stop_rgba(0.0, *hex_rgba("#FFF5CF", 0.98))
    pat_door.add_color_stop_rgba(1.0, *hex_rgba("#E4B15B", 0.98))
    ctx.set_source(pat_door)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)

    # Starlight sparkles & tiny pennants
    draw_star_sparkle(ctx, 610, 205, 24, "#FFF3BD", PALETTE["ochre_deep"], 0.94)
    draw_star_sparkle(ctx, 925, 205, 24, "#FFF3BD", PALETTE["ochre_deep"], 0.94)
    draw_star_sparkle(ctx, 768, 335, 32, "#FFF3BD", PALETTE["ochre_deep"], 0.95)


# =============================================================================
# 5. postcard_cloud.webp — floating cloud postcard with warm gold ribbon
# =============================================================================
def paint_postcard_cloud(ctx: cairo.Context, w: int, h: int) -> None:
    ix, iy, iw, ih = draw_postcard_frame(
        ctx, w, h, PALETTE["twilight_bg"], "#C5DCEB", PALETTE["twilight_mid"]
    )

    # Soft morning sun glow behind cloud
    draw_watercolor_blob(ctx, ix + iw * 0.72, iy + ih * 0.30, 170, 170, "#FFF4C8", PALETTE["ochre_light"], 0.85)
    ctx.arc(ix + iw * 0.72, iy + ih * 0.30, 78, 0, 2 * math.pi)
    set_color(ctx, "#F7DC94", 0.95)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 3.8, "ochre_deep", 0.75)

    # Fluffy single-path watercolor cloud (fill and ink contour match seamlessly)
    cx, cy = ix + iw * 0.43, iy + ih * 0.52
    draw_watercolor_blob(ctx, cx, cy + 78, 225, 42, PALETTE["twilight_mid"], PALETTE["twilight_light"], 0.32)

    def cloud_path() -> None:
        ctx.move_to(cx - 195, cy + 66)
        ctx.curve_to(cx - 255, cy + 58, cx - 255, cy - 38, cx - 168, cy - 42)
        ctx.curve_to(cx - 164, cy - 144, cx - 32, cy - 172, cx + 28, cy - 118)
        ctx.curve_to(cx + 88, cy - 180, cx + 205, cy - 120, cx + 198, cy - 30)
        ctx.curve_to(cx + 272, cy - 16, cx + 268, cy + 66, cx + 188, cy + 72)
        ctx.curve_to(cx + 68, cy + 84, cx - 78, cy + 84, cx - 195, cy + 66)
        ctx.close_path()

    ctx.save()
    cloud_path()
    pat_cl = cairo.LinearGradient(cx, cy - 150, cx, cy + 84)
    pat_cl.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["cream_0"], 0.99))
    pat_cl.add_color_stop_rgba(0.75, *hex_rgba(PALETTE["cream_1"], 0.98))
    pat_cl.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["twilight_light"], 0.95))
    ctx.set_source(pat_cl)
    ctx.fill_preserve()
    ctx.clip()
    draw_watercolor_blob(ctx, cx + 12, cy + 54, 210, 44, PALETTE["hibiscus_light"], PALETTE["twilight_light"], 0.42)
    ctx.restore()
    cloud_path()
    draw_ink_stroke(ctx, 4.5, "twilight_deep", 0.72)

    # Warm gold silk ribbon wrapping bottom-right corner with cute bow!
    ctx.save()
    ctx.translate(ix + iw * 0.80, iy + ih * 0.76)
    ctx.rotate(-0.62)
    rounded_rect_path(ctx, -320, -20, 640, 40, 4)
    pat_rib = cairo.LinearGradient(-200, -20, 200, 20)
    pat_rib.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["ochre_light"], 0.96))
    pat_rib.add_color_stop_rgba(0.5, *hex_rgba("#E0AF5E", 0.98))
    pat_rib.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["ochre_deep"], 0.96))
    ctx.set_source(pat_rib)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 3.2, "umber", 0.78)
    # Ribbon bow loops & center knot
    for side in (-1, 1):
        ctx.save()
        ctx.scale(side, 1)
        ctx.move_to(0, 0)
        ctx.curve_to(48, -52, 86, -18, 44, 14)
        ctx.close_path()
        set_color(ctx, "#E9BE6B", 0.98)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 3.2, "umber", 0.85)
        ctx.restore()
    ctx.arc(0, 0, 15, 0, 2 * math.pi)
    set_color(ctx, PALETTE["hibiscus_mid"], 0.98)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 3.2, "hibiscus_deep", 0.85)
    ctx.restore()

    # Tiny golden sparkles
    draw_star_sparkle(ctx, ix + 190, iy + 185, 22, "#FFF4C8", PALETTE["ochre_deep"], 0.9)
    draw_star_sparkle(ctx, ix + iw - 190, iy + 470, 20, "#FFF4C8", PALETTE["ochre_deep"], 0.85)

    finish_postcard_frame(ctx, ix, iy, iw, ih, PALETTE["twilight_mid"])


# =============================================================================
# 6. postcard_apple.webp — warm watercolor red-peach apple & leaf postcard
# =============================================================================
def paint_postcard_apple(ctx: cairo.Context, w: int, h: int) -> None:
    ix, iy, iw, ih = draw_postcard_frame(
        ctx, w, h, PALETTE["ochre_bg"], PALETTE["hibiscus_bg"], PALETTE["hibiscus_mid"]
    )

    cx, cy = ix + iw * 0.48, iy + ih * 0.54
    draw_soft_shadow(ctx, cx, cy + 178, 175, 34, 0.24)
    draw_watercolor_blob(ctx, cx, cy, 240, 210, PALETTE["ochre_light"], PALETTE["hibiscus_light"], 0.35)

    # Plump organic apple body
    ctx.save()
    ctx.translate(cx, cy + 20)
    ctx.move_to(0, -135)
    ctx.curve_to(85, -185, 195, -110, 178, 15)
    ctx.curve_to(165, 125, 85, 175, 24, 155)
    ctx.curve_to(8, 150, -8, 150, -24, 155)
    ctx.curve_to(-85, 175, -165, 125, -178, 15)
    ctx.curve_to(-195, -110, -85, -185, 0, -135)
    ctx.close_path()

    pat_app = cairo.RadialGradient(-55, -55, 22, 15, 15, 240)
    pat_app.add_color_stop_rgba(0.0, *hex_rgba("#F8D4C2", 1.0))
    pat_app.add_color_stop_rgba(0.45, *hex_rgba("#DA7E6D", 1.0))
    pat_app.add_color_stop_rgba(1.0, *hex_rgba("#A84B40", 1.0))
    ctx.set_source(pat_app)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.8)

    # Soft creamy specular highlight on upper-left cheek
    draw_watercolor_blob(ctx, -72, -56, 46, 30, PALETTE["cream_0"], "#F8D4C2", 0.62)

    # Stem
    ctx.move_to(-4, -125)
    ctx.curve_to(-10, -175, 8, -210, 26, -225)
    draw_ink_stroke(ctx, 9.0, "umber", 0.95)

    # Sage-green veined leaf
    ctx.move_to(8, -148)
    ctx.curve_to(48, -228, 158, -220, 168, -164)
    ctx.curve_to(120, -115, 42, -118, 8, -148)
    ctx.close_path()
    pat_leaf = cairo.LinearGradient(8, -148, 168, -164)
    pat_leaf.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["sage_light"], 0.98))
    pat_leaf.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["sage_mid"], 0.98))
    ctx.set_source(pat_leaf)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.2)

    # Leaf vein
    ctx.move_to(18, -150)
    ctx.curve_to(65, -172, 115, -174, 148, -165)
    draw_ink_stroke(ctx, 2.8, "sage_deep", 0.65)
    ctx.restore()

    # Tiny cream apple blossom accent on lower left
    bx, by = cx - 220, cy + 125
    for i in range(5):
        ang = i * (2 * math.pi / 5.0)
        ctx.save()
        ctx.translate(bx + math.cos(ang) * 24, by + math.sin(ang) * 24)
        ctx.scale(20, 16)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.95)
        ctx.fill_preserve()
        ctx.restore()
        draw_ink_stroke(ctx, 2.5, "hibiscus_deep", 0.55)
    ctx.arc(bx, by, 11, 0, 2 * math.pi)
    set_color(ctx, PALETTE["ochre_light"], 1.0)
    ctx.fill()

    finish_postcard_frame(ctx, ix, iy, iw, ih, PALETTE["hibiscus_mid"])


# =============================================================================
# 7. postcard_blocks.webp — cozy colorful wooden blocks postcard
# =============================================================================
def paint_postcard_blocks(ctx: cairo.Context, w: int, h: int) -> None:
    ix, iy, iw, ih = draw_postcard_frame(
        ctx, w, h, PALETTE["cream_0"], PALETTE["moss_bg"], PALETTE["ochre_mid"]
    )

    cx, base_y = ix + iw * 0.48, iy + ih * 0.80
    draw_soft_shadow(ctx, cx, base_y + 10, 290, 36, 0.22)

    # Bottom row of wooden blocks
    draw_wooden_block_rect(ctx, cx - 225, base_y - 138, 210, 138, 18, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 4.5)
    draw_wooden_block_rect(ctx, cx + 15, base_y - 138, 210, 138, 18, PALETTE["twilight_mid"], PALETTE["twilight_light"], PALETTE["twilight_deep"], 4.5)

    # Middle row
    draw_wooden_block_rect(ctx, cx - 135, base_y - 268, 270, 130, 18, PALETTE["sage_mid"], PALETTE["sage_light"], PALETTE["sage_deep"], 4.5)

    # Top hibiscus roof triangle block
    ctx.move_to(cx - 160, base_y - 268)
    ctx.line_to(cx, base_y - 420)
    ctx.line_to(cx + 160, base_y - 268)
    ctx.close_path()
    pat_r = cairo.LinearGradient(cx - 160, base_y - 420, cx + 160, base_y - 268)
    pat_r.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["hibiscus_light"], 0.98))
    pat_r.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["hibiscus_mid"], 0.98))
    ctx.set_source(pat_r)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5)

    # Extra cute arch block beside tower
    draw_wooden_block_rect(ctx, cx + 250, base_y - 98, 120, 98, 20, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"], PALETTE["hibiscus_deep"], 4.2)

    draw_star_sparkle(ctx, cx, base_y - 462, 26, "#FFF3BD", PALETTE["ochre_deep"], 0.95)
    finish_postcard_frame(ctx, ix, iy, iw, ih, PALETTE["ochre_mid"])


# =============================================================================
# 8. postcard_goodnight.webp — crescent moon, soft lantern & stars
# =============================================================================
def paint_postcard_goodnight(ctx: cairo.Context, w: int, h: int) -> None:
    ix, iy, iw, ih = draw_postcard_frame(
        ctx, w, h, "#2E3A63", "#6476A6", PALETTE["moonlit_mid"]
    )

    # Soft twilight horizon glow
    draw_watercolor_blob(ctx, ix + iw * 0.5, iy + ih * 0.92, 520, 140, "#9EB4D8", "#506291", 0.55)

    # Glowing crescent moon on upper-left
    mx, my = ix + iw * 0.30, iy + ih * 0.38
    draw_watercolor_blob(ctx, mx, my, 165, 165, "#FFF3BF", "#E5C478", 0.42)
    ctx.save()
    ctx.move_to(mx + 25, my - 102)
    ctx.curve_to(mx - 88, my - 88, mx - 96, my + 82, mx + 25, my + 102)
    ctx.curve_to(mx - 32, my + 58, mx - 30, my - 58, mx + 25, my - 102)
    ctx.close_path()
    pat_m = cairo.LinearGradient(mx - 80, my - 100, mx + 30, my + 100)
    pat_m.add_color_stop_rgba(0.0, *hex_rgba("#FFF7D4", 1.0))
    pat_m.add_color_stop_rgba(1.0, *hex_rgba("#EBC369", 1.0))
    ctx.set_source(pat_m)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.0, "ochre_deep", 0.85)
    ctx.restore()

    # Soft warm hanging paper lantern on right
    lx, ly = ix + iw * 0.68, iy + ih * 0.54
    set_color(ctx, PALETTE["ochre_light"], 0.75)
    ctx.set_line_width(3.5)
    ctx.move_to(lx, iy)
    ctx.line_to(lx, ly - 105)
    ctx.stroke()

    draw_watercolor_blob(ctx, lx, ly, 195, 195, "#FFEBA8", "#DF9F45", 0.52)
    rounded_rect_path(ctx, lx - 68, ly - 92, 136, 178, 52)
    pat_lan = cairo.RadialGradient(lx, ly, 10, lx, ly, 110)
    pat_lan.add_color_stop_rgba(0.0, *hex_rgba("#FFFDF0", 1.0))
    pat_lan.add_color_stop_rgba(0.55, *hex_rgba("#F7CE76", 0.96))
    pat_lan.add_color_stop_rgba(1.0, *hex_rgba("#D68E3E", 0.96))
    ctx.set_source(pat_lan)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.2, "dark_ink", 0.85)
    # Lantern wood caps
    rounded_rect_path(ctx, lx - 44, ly - 104, 88, 18, 6)
    set_color(ctx, PALETTE["umber"], 0.95)
    ctx.fill()
    rounded_rect_path(ctx, lx - 44, ly + 82, 88, 18, 6)
    set_color(ctx, PALETTE["umber"], 0.95)
    ctx.fill()

    # Twinkling stars
    for sx, sy, sr in (
        (ix + iw * 0.52, iy + ih * 0.24, 22),
        (ix + iw * 0.16, iy + ih * 0.72, 16),
        (ix + iw * 0.45, iy + ih * 0.68, 18),
        (ix + iw * 0.84, iy + ih * 0.76, 16),
    ):
        draw_star_sparkle(ctx, sx, sy, sr, "#FFF6CC", PALETTE["ochre_light"], 0.94)

    finish_postcard_frame(ctx, ix, iy, iw, ih, PALETTE["moonlit_mid"])


# =============================================================================
# 9. grove_cameo_cup_size.webp — friendly bear & rabbit comparing big & small cups
# =============================================================================
def _draw_mini_bear(ctx: cairo.Context, cx: float, cy: float, s: float = 1.0) -> None:
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(s, s)
    # Ears
    for side in (-1, 1):
        ctx.arc(side * 86, -108, 36, 0, 2 * math.pi)
        set_color(ctx, PALETTE["bear_honey"], 1.0)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 4.5)
        ctx.arc(side * 86, -108, 18, 0, 2 * math.pi)
        set_color(ctx, PALETTE["ochre_light"], 0.9)
        ctx.fill()
    # Body with sage vest
    ctx.save()
    ctx.translate(0, 125)
    ctx.scale(105, 115)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["sage_mid"], 1.0)
    ctx.fill_preserve()
    ctx.restore()
    ctx.save()
    ctx.translate(0, 125)
    ctx.scale(105, 115)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.restore()
    draw_ink_stroke(ctx, 4.5)
    # Head
    ctx.save()
    ctx.translate(0, -18)
    ctx.scale(116, 102)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["bear_honey"], 1.0)
    ctx.fill_preserve()
    ctx.restore()
    ctx.save()
    ctx.translate(0, -18)
    ctx.scale(116, 102)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.restore()
    draw_ink_stroke(ctx, 4.5)
    # Muzzle
    ctx.save()
    ctx.translate(0, 10)
    ctx.scale(48, 36)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["cream_0"], 0.96)
    ctx.fill()
    ctx.restore()
    # Eyes, nose, cheeks
    for side in (-1, 1):
        draw_watercolor_blob(ctx, side * 64, 4, 24, 15, PALETTE["cheek_rose"], PALETTE["hibiscus_light"], 0.65)
        ctx.arc(side * 44, -32, 11, 0, 2 * math.pi)
        set_color(ctx, PALETTE["dark_ink"], 1.0)
        ctx.fill()
        ctx.arc(side * 44 - 3, -35, 3.5, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.95)
        ctx.fill()
    ctx.save()
    ctx.translate(0, -4)
    ctx.scale(14, 10)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["dark_ink"], 1.0)
    ctx.fill()
    ctx.restore()
    ctx.move_to(-18, 16)
    ctx.curve_to(-8, 28, 8, 28, 18, 16)
    draw_ink_stroke(ctx, 3.8)
    ctx.restore()


def _draw_mini_rabbit(ctx: cairo.Context, cx: float, cy: float, s: float = 1.0) -> None:
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(s, s)
    # Long cozy floppy ears
    for side in (-1, 1):
        ctx.save()
        ctx.translate(side * 48, -145)
        ctx.rotate(side * 0.22)
        ctx.scale(30, 88)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, PALETTE["fur_cream"], 1.0)
        ctx.fill_preserve()
        ctx.restore()
        ctx.save()
        ctx.translate(side * 48, -145)
        ctx.rotate(side * 0.22)
        ctx.scale(30, 88)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        ctx.restore()
        draw_ink_stroke(ctx, 4.5)
        ctx.save()
        ctx.translate(side * 48, -142)
        ctx.rotate(side * 0.22)
        ctx.scale(14, 58)
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        set_color(ctx, PALETTE["hibiscus_light"], 0.9)
        ctx.fill()
        ctx.restore()
    # Body with twilight neckerchief
    ctx.save()
    ctx.translate(0, 125)
    ctx.scale(92, 108)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["fur_cream"], 1.0)
    ctx.fill_preserve()
    ctx.restore()
    ctx.save()
    ctx.translate(0, 125)
    ctx.scale(92, 108)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.restore()
    draw_ink_stroke(ctx, 4.5)
    # Neckerchief
    ctx.move_to(-68, 42)
    ctx.line_to(68, 42)
    ctx.line_to(0, 105)
    ctx.close_path()
    set_color(ctx, PALETTE["twilight_mid"], 0.98)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.0)
    # Head
    ctx.save()
    ctx.translate(0, -14)
    ctx.scale(104, 92)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["fur_cream"], 1.0)
    ctx.fill_preserve()
    ctx.restore()
    ctx.save()
    ctx.translate(0, -14)
    ctx.scale(104, 92)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.restore()
    draw_ink_stroke(ctx, 4.5)
    for side in (-1, 1):
        draw_watercolor_blob(ctx, side * 56, 8, 22, 14, PALETTE["cheek_rose"], PALETTE["hibiscus_light"], 0.65)
        ctx.arc(side * 40, -24, 10, 0, 2 * math.pi)
        set_color(ctx, PALETTE["dark_ink"], 1.0)
        ctx.fill()
        ctx.arc(side * 40 - 3, -27, 3.2, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.95)
        ctx.fill()
    ctx.arc(0, -4, 7, 0, 2 * math.pi)
    set_color(ctx, PALETTE["hibiscus_mid"], 1.0)
    ctx.fill()
    ctx.move_to(-16, 12)
    ctx.curve_to(-6, 24, 6, 24, 16, 12)
    draw_ink_stroke(ctx, 3.6)
    ctx.restore()


def paint_grove_cameo_cup_size(ctx: cairo.Context, w: int, h: int) -> None:
    draw_soft_shadow(ctx, w * 0.5, h * 0.87, 370, 44, 0.23)
    draw_watercolor_blob(ctx, w * 0.5, h * 0.45, 380, 340, PALETTE["ochre_bg"], PALETTE["cream_2"], 0.35)

    _draw_mini_bear(ctx, w * 0.30, h * 0.38, 0.94)
    _draw_mini_rabbit(ctx, w * 0.70, h * 0.39, 0.93)

    # Cozy oak wooden coaster table in front
    draw_wooden_block_rect(ctx, 130, 738, 764, 92, 26, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 4.8)

    # Tall big mug on the left (ochre & cream stripes) — positioned cleanly below bear's chin
    ctx.arc(285, 646, 36, math.pi * 0.5, math.pi * 1.5)
    draw_ink_stroke(ctx, 12.0, "umber", 0.92)
    draw_wooden_block_rect(ctx, 285, 538, 168, 202, 22, PALETTE["cream_0"], PALETTE["cream_0"], PALETTE["ochre_bg"], 4.8)
    # Cozy warm stripe on big mug
    rounded_rect_path(ctx, 290, 602, 158, 44, 4)
    set_color(ctx, PALETTE["ochre_mid"], 0.85)
    ctx.fill()
    # Gentle steam curl cleanly off to the right of the mug rim (never crossing bear face)
    set_color(ctx, PALETTE["ochre_mid"], 0.65)
    ctx.set_line_width(4.0)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(468, 522)
    ctx.curve_to(485, 502, 462, 482, 478, 462)
    ctx.stroke()

    # Small cozy sage teacup on the right!
    ctx.arc(734, 686, 24, -math.pi * 0.5, math.pi * 0.5)
    draw_ink_stroke(ctx, 10.0, "sage_deep", 0.92)
    draw_wooden_block_rect(ctx, 610, 630, 124, 110, 28, PALETTE["sage_mid"], PALETTE["sage_light"], PALETTE["sage_deep"], 4.8)

    # Cute little paws resting beside the cups
    ctx.save()
    ctx.translate(226, 718)
    ctx.scale(26, 18)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["bear_honey"], 1.0)
    ctx.fill_preserve()
    ctx.restore()
    ctx.save()
    ctx.translate(226, 718)
    ctx.scale(26, 18)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.restore()
    draw_ink_stroke(ctx, 3.8)

    ctx.save()
    ctx.translate(788, 720)
    ctx.scale(24, 17)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    set_color(ctx, PALETTE["fur_cream"], 1.0)
    ctx.fill_preserve()
    ctx.restore()
    ctx.save()
    ctx.translate(788, 720)
    ctx.scale(24, 17)
    ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
    ctx.restore()
    draw_ink_stroke(ctx, 3.8)

    # Warm sparkle between the big & small cups
    draw_star_sparkle(ctx, 526, 612, 26, "#FFF3BD", PALETTE["ochre_deep"], 0.94)


# =============================================================================
# 10. grove_cameo_boundary.webp — gentle protective bubble & friends
# =============================================================================
def paint_grove_cameo_boundary(ctx: cairo.Context, w: int, h: int) -> None:
    draw_soft_shadow(ctx, w * 0.5, h * 0.87, 390, 44, 0.22)
    draw_watercolor_blob(ctx, w * 0.5, h * 0.48, 410, 360, PALETTE["twilight_bg"], PALETTE["moss_bg"], 0.35)

    # Two friendly cast pals standing comfortably with space between them
    _draw_mini_bear(ctx, w * 0.27, h * 0.54, 0.86)
    _draw_mini_rabbit(ctx, w * 0.73, h * 0.55, 0.86)

    # Soft translucent warm protective bubbles around each friend!
    for bx, col_a, col_b in (
        (w * 0.27, PALETTE["ochre_light"], PALETTE["ochre_mid"]),
        (w * 0.73, PALETTE["twilight_light"], PALETTE["twilight_mid"]),
    ):
        ctx.save()
        pat = cairo.RadialGradient(bx - 40, h * 0.44, 20, bx, h * 0.53, 215)
        pat.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["cream_0"], 0.04))
        pat.add_color_stop_rgba(0.75, *hex_rgba(col_a, 0.14))
        pat.add_color_stop_rgba(1.0, *hex_rgba(col_b, 0.36))
        ctx.set_source(pat)
        ctx.arc(bx, h * 0.53, 212, 0, 2 * math.pi)
        ctx.fill_preserve()
        set_color(ctx, col_b, 0.82)
        ctx.set_line_width(4.2)
        ctx.set_dash([14, 10])
        ctx.stroke()
        ctx.set_dash([])
        # Soft curved specular arc on bubble
        ctx.arc(bx, h * 0.53, 188, math.pi * 1.15, math.pi * 1.48)
        set_color(ctx, PALETTE["cream_0"], 0.78)
        ctx.set_line_width(6.0)
        ctx.stroke()
        ctx.restore()

    # Friendly glowing little heart-star shield badge in the peaceful gap between them
    draw_watercolor_blob(ctx, w * 0.50, h * 0.33, 72, 72, "#FFF4C8", PALETTE["ochre_light"], 0.65)
    draw_star_sparkle(ctx, w * 0.50, h * 0.33, 30, "#FFF3BD", PALETTE["ochre_deep"], 0.96)


# =============================================================================
# 11. detective_scene_sports.webp — warm storybook meadow/playground (no text)
# =============================================================================
def paint_detective_scene_sports(ctx: cairo.Context, w: int, h: int) -> None:
    # Full warm cream-to-twilight sky
    pat_sky = cairo.LinearGradient(0, 0, 0, h * 0.48)
    pat_sky.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["twilight_bg"], 1.0))
    pat_sky.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["cream_0"], 1.0))
    ctx.set_source(pat_sky)
    ctx.rectangle(0, 0, w, h)
    ctx.fill()

    # Soft storybook clouds in sky
    for cx, cy, sc in ((290, 145, 1.0), (1180, 125, 0.9), (740, 105, 0.7)):
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(sc, sc)
        for dx, dy, r in ((-75, 12, 46), (-20, -18, 58), (50, -8, 52), (98, 18, 38)):
            ctx.arc(dx, dy, r, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.92)
        ctx.fill()
        ctx.restore()

    # Distant rolling sage hills
    ctx.move_to(0, 360)
    ctx.curve_to(320, 250, 620, 290, 940, 355)
    ctx.curve_to(1200, 285, 1380, 300, w, 345)
    ctx.line_to(w, h)
    ctx.line_to(0, h)
    ctx.close_path()
    set_color(ctx, PALETTE["sage_light"], 0.92)
    ctx.fill()

    # Main sunlit meadow playground grass
    pat_grass = cairo.LinearGradient(0, 340, 0, h)
    pat_grass.add_color_stop_rgba(0.0, *hex_rgba("#BDD3BA", 1.0))
    pat_grass.add_color_stop_rgba(0.55, *hex_rgba(PALETTE["sage_mid"], 1.0))
    pat_grass.add_color_stop_rgba(1.0, *hex_rgba("#6E9977", 1.0))
    ctx.set_source(pat_grass)
    ctx.move_to(0, 380)
    ctx.curve_to(480, 345, 1060, 350, w, 385)
    ctx.line_to(w, h)
    ctx.line_to(0, h)
    ctx.close_path()
    ctx.fill()

    # Soft sunlit watercolor pools on meadow
    draw_watercolor_blob(ctx, 520, 650, 360, 140, "#E7F0D8", PALETTE["sage_light"], 0.42)
    draw_watercolor_blob(ctx, 1040, 740, 320, 130, "#D4E4C8", PALETTE["sage_mid"], 0.35)

    # Cream chalk field lines in gentle perspective
    set_color(ctx, PALETTE["cream_0"], 0.85)
    ctx.set_line_width(10.0)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(140, 425)
    ctx.line_to(1395, 425)
    ctx.stroke()
    ctx.move_to(355, 425)
    ctx.line_to(210, 960)
    ctx.stroke()
    ctx.move_to(1180, 425)
    ctx.line_to(1340, 960)
    ctx.stroke()

    # Wooden & cream goal frame in mid-ground
    gx, gy, gw, gh = 615, 200, 320, 215
    # Net mesh lines
    set_color(ctx, PALETTE["cream_0"], 0.42)
    ctx.set_line_width(2.5)
    for nx in range(gx + 28, gx + gw, 32):
        ctx.move_to(nx, gy + 12)
        ctx.line_to(nx - 14, gy + gh)
        ctx.stroke()
    for ny in range(gy + 32, gy + gh, 32):
        ctx.move_to(gx + 10, ny)
        ctx.line_to(gx + gw - 10, ny)
        ctx.stroke()
    rounded_rect_path(ctx, gx, gy, gw, gh + 10, 14)
    set_color(ctx, PALETTE["cream_0"], 0.96)
    ctx.set_line_width(14.0)
    ctx.stroke()
    rounded_rect_path(ctx, gx, gy, gw, gh + 10, 14)
    draw_ink_stroke(ctx, 4.0, "umber", 0.72)

    # Lush organic scalloped sage & holly bush cluster on the right
    draw_soft_shadow(ctx, 1265, 635, 185, 36, 0.22)
    ctx.save()
    ctx.move_to(1110, 610)
    ctx.curve_to(1070, 560, 1095, 465, 1175, 455)
    ctx.curve_to(1200, 365, 1340, 355, 1385, 445)
    ctx.curve_to(1465, 448, 1495, 555, 1435, 612)
    ctx.curve_to(1340, 635, 1195, 635, 1110, 610)
    ctx.close_path()
    pat_bush = cairo.RadialGradient(1235, 455, 25, 1275, 510, 220)
    pat_bush.add_color_stop_rgba(0.0, *hex_rgba("#82AE8A", 1.0))
    pat_bush.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["sage_deep"], 1.0))
    ctx.set_source(pat_bush)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5, "sage_deep", 0.85)
    # Little coral berries on the bush
    for bx, by in ((1185, 515), (1295, 445), (1355, 535), (1245, 555)):
        ctx.arc(bx, by, 8, 0, 2 * math.pi)
        set_color(ctx, PALETTE["hibiscus_mid"], 0.95)
        ctx.fill()
    ctx.restore()

    # Stitched ochre & cream soccer ball resting on grass (left-center)
    draw_soft_shadow(ctx, 565, 760, 85, 24, 0.25)
    ctx.save()
    ctx.translate(565, 695)
    ctx.arc(0, 0, 68, 0, 2 * math.pi)
    pat_ball = cairo.RadialGradient(-22, -24, 8, 0, 0, 72)
    pat_ball.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["cream_0"], 1.0))
    pat_ball.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["cream_2"], 1.0))
    ctx.set_source(pat_ball)
    ctx.fill_preserve()
    ctx.clip()
    for px, py, pr in ((0, -6, 26), (-56, -24, 22), (56, -20, 22), (-32, 54, 22), (38, 52, 22)):
        ctx.arc(px, py, pr, 0, 2 * math.pi)
        set_color(ctx, PALETTE["ochre_mid"], 0.92)
        ctx.fill()
    ctx.restore()
    ctx.arc(565, 695, 68, 0, 2 * math.pi)
    draw_ink_stroke(ctx, 4.5)

    # Coiled pastel skipping rope with TWO wooden handles resting neatly inside court
    ctx.save()
    draw_soft_shadow(ctx, 355, 815, 115, 26, 0.18)
    set_color(ctx, PALETTE["hibiscus_mid"], 0.95)
    ctx.set_line_width(11.0)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(295, 785)
    ctx.curve_to(230, 690, 315, 605, 405, 665)
    ctx.curve_to(465, 705, 425, 800, 360, 795)
    ctx.stroke()
    draw_wooden_block_rect(ctx, 268, 772, 52, 22, 8, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 3.5)
    draw_wooden_block_rect(ctx, 342, 782, 52, 22, 8, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 3.5)
    ctx.restore()

    # Tiny meadow daisies
    for dx, dy in ((145, 515), (960, 620), (1080, 845), (370, 880)):
        ctx.arc(dx, dy, 9, 0, 2 * math.pi)
        set_color(ctx, PALETTE["cream_0"], 0.9)
        ctx.fill()
        ctx.arc(dx, dy, 4, 0, 2 * math.pi)
        set_color(ctx, PALETTE["ochre_light"], 1.0)
        ctx.fill()


# =============================================================================
# 12. detective_scene_puzzle.webp — cozy puzzle table, rug & warm lamp (no text)
# =============================================================================
def paint_detective_scene_puzzle(ctx: cairo.Context, w: int, h: int) -> None:
    # Warm sunlit playroom wall & oak floor
    pat_wall = cairo.LinearGradient(0, 0, 0, h * 0.62)
    pat_wall.add_color_stop_rgba(0.0, *hex_rgba(PALETTE["cream_0"], 1.0))
    pat_wall.add_color_stop_rgba(1.0, *hex_rgba(PALETTE["ochre_bg"], 1.0))
    ctx.set_source(pat_wall)
    ctx.rectangle(0, 0, w, h)
    ctx.fill()

    # Cozy oak floor
    pat_floor = cairo.LinearGradient(0, 520, 0, h)
    pat_floor.add_color_stop_rgba(0.0, *hex_rgba("#E4D5BC", 1.0))
    pat_floor.add_color_stop_rgba(1.0, *hex_rgba("#D0BC9C", 1.0))
    ctx.set_source(pat_floor)
    ctx.rectangle(0, 520, w, h - 520)
    ctx.fill()
    set_color(ctx, PALETTE["umber"], 0.35)
    ctx.set_line_width(4.0)
    ctx.move_to(0, 520)
    ctx.line_to(w, 520)
    ctx.stroke()

    # Sunlit arched storybook window in upper-right wall
    wx, wy, ww, wh = 1040, 82, 240, 270
    ctx.move_to(wx, wy + wh)
    ctx.line_to(wx, wy + 120)
    ctx.arc(wx + ww / 2, wy + 120, ww / 2, math.pi, 2 * math.pi)
    ctx.line_to(wx + ww, wy + wh)
    ctx.close_path()
    set_color(ctx, PALETTE["twilight_bg"], 1.0)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 5.0)
    ctx.move_to(wx + ww / 2, wy)
    ctx.line_to(wx + ww / 2, wy + wh)
    ctx.move_to(wx, wy + 165)
    ctx.line_to(wx + ww, wy + 165)
    draw_ink_stroke(ctx, 4.0)

    # Woven moonlit-blue floor rug with a gently curled corner (cleanly below table legs)
    ctx.move_to(430, 678)
    ctx.line_to(1115, 678)
    ctx.line_to(1195, 935)
    ctx.line_to(345, 935)
    ctx.close_path()
    set_color(ctx, PALETTE["moonlit_light"], 0.94)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.5, "moonlit_deep", 0.72)

    # Rug soft stripe pattern & curled corner
    set_color(ctx, PALETTE["moonlit_mid"], 0.45)
    ctx.set_line_width(6.0)
    ctx.move_to(405, 745)
    ctx.line_to(1135, 745)
    ctx.move_to(375, 855)
    ctx.line_to(1165, 855)
    ctx.stroke()
    ctx.move_to(755, 678)
    ctx.line_to(865, 678)
    ctx.line_to(818, 748)
    ctx.close_path()
    set_color(ctx, PALETTE["cream_1"], 0.96)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 3.8, "moonlit_deep", 0.75)

    # Cozy oak wooden puzzle table (left-midground)
    draw_wooden_block_rect(ctx, 210, 480, 42, 165, 10, PALETTE["ochre_deep"], PALETTE["ochre_mid"], PALETTE["umber"], 4.2)
    draw_wooden_block_rect(ctx, 695, 480, 42, 165, 10, PALETTE["ochre_deep"], PALETTE["ochre_mid"], PALETTE["umber"], 4.2)
    # Tabletop
    draw_wooden_block_rect(ctx, 165, 255, 615, 255, 26, PALETTE["ochre_mid"], PALETTE["ochre_light"], PALETTE["ochre_deep"], 5.0)

    # Warm amber table lamp on left corner of table
    draw_watercolor_blob(ctx, 265, 215, 160, 140, "#FFF2BA", PALETTE["ochre_light"], 0.65)
    draw_wooden_block_rect(ctx, 245, 285, 36, 56, 8, PALETTE["umber"], PALETTE["ochre_mid"], PALETTE["dark_ink"], 3.8)
    ctx.move_to(215, 288)
    ctx.line_to(232, 206)
    ctx.line_to(295, 206)
    ctx.line_to(312, 288)
    ctx.close_path()
    set_color(ctx, "#F9DFA0", 0.98)
    ctx.fill_preserve()
    draw_ink_stroke(ctx, 4.0)

    # Colorful pastel wooden jigsaw pieces arranged on tabletop!
    pieces = [
        (375, 330, PALETTE["sage_mid"], PALETTE["sage_light"]),
        (458, 330, PALETTE["twilight_mid"], PALETTE["twilight_light"]),
        (375, 405, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"]),
        (568, 382, PALETTE["ochre_light"], PALETTE["cream_0"]),
    ]
    for px, py, pc, pl in pieces:
        rounded_rect_path(ctx, px, py, 78, 70, 12)
        set_color(ctx, pc, 0.96)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 3.5)
        ctx.arc(px + 78, py + 35, 14, 0, 2 * math.pi)
        set_color(ctx, pc, 0.96)
        ctx.fill_preserve()
        draw_ink_stroke(ctx, 3.2)

    # Plush hibiscus floor cushion sofa on the right
    draw_soft_shadow(ctx, 1265, 650, 140, 32, 0.22)
    draw_wooden_block_rect(ctx, 1145, 455, 235, 178, 44, PALETTE["hibiscus_mid"], PALETTE["hibiscus_light"], PALETTE["hibiscus_deep"], 4.8)
    rounded_rect_path(ctx, 1175, 488, 175, 112, 32)
    set_color(ctx, PALETTE["hibiscus_light"], 0.55)
    ctx.fill()


# =============================================================================
# Build pipeline & manifest generation
# =============================================================================
ASSET_SPECS: List[Tuple[str, int, int, Callable[[cairo.Context, int, int], None], int]] = [
    ("lele_hedgehog.webp", 512, 512, paint_lele_hedgehog, 101),
    ("starlight_rebuild_tower.webp", 768, 512, paint_starlight_rebuild_tower, 102),
    ("starlight_rebuild_arch.webp", 768, 512, paint_starlight_rebuild_arch, 103),
    ("starlight_rebuild_castle.webp", 768, 512, paint_starlight_rebuild_castle, 104),
    ("postcard_cloud.webp", 768, 512, paint_postcard_cloud, 105),
    ("postcard_apple.webp", 768, 512, paint_postcard_apple, 106),
    ("postcard_blocks.webp", 768, 512, paint_postcard_blocks, 107),
    ("postcard_goodnight.webp", 768, 512, paint_postcard_goodnight, 108),
    ("grove_cameo_cup_size.webp", 512, 512, paint_grove_cameo_cup_size, 109),
    ("grove_cameo_boundary.webp", 512, 512, paint_grove_cameo_boundary, 110),
    ("detective_scene_sports.webp", 768, 512, paint_detective_scene_sports, 111),
    ("detective_scene_puzzle.webp", 768, 512, paint_detective_scene_puzzle, 112),
]


def render_asset(
    filename: str,
    target_w: int,
    target_h: int,
    painter: Callable[[cairo.Context, int, int], None],
    seed: int,
) -> Dict[str, object]:
    hi_w, hi_h = target_w * 2, target_h * 2
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, hi_w, hi_h)
    ctx = cairo.Context(surface)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)

    # Clear transparent background
    ctx.set_operator(cairo.OPERATOR_SOURCE)
    ctx.set_source_rgba(0, 0, 0, 0)
    ctx.paint()
    ctx.set_operator(cairo.OPERATOR_OVER)

    painter(ctx, hi_w, hi_h)
    surface.flush()

    hi_img = cairo_to_pil_rgba(surface)
    hi_img = apply_watercolor_paper_finish(hi_img, seed=seed, strength=1.0)
    final_img = hi_img.resize((target_w, target_h), Image.Resampling.LANCZOS)

    out_path = OUT_DIR / filename
    quality = 88
    while quality >= 64:
        final_img.save(out_path, format="WEBP", quality=quality, method=6)
        size_bytes = out_path.stat().st_size
        if size_bytes <= MAX_BYTES:
            break
        quality -= 4

    raw_bytes = out_path.read_bytes()
    if len(raw_bytes) > MAX_BYTES:
        raise RuntimeError(f"{filename} exceeds {MAX_BYTES} bytes ({len(raw_bytes)})")

    sha256_hex = hashlib.sha256(raw_bytes).hexdigest()
    public_url = f"/visual-v2/storybook-v6/{filename}"
    return {
        "id": Path(filename).stem,
        "path": public_url,
        "publicUrl": public_url,
        "width": target_w,
        "height": target_h,
        "bytes": len(raw_bytes),
        "sha256": sha256_hex,
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    assets_meta: List[Dict[str, object]] = []
    for filename, w, h, painter, seed in ASSET_SPECS:
        meta = render_asset(filename, w, h, painter, seed)
        assets_meta.append(meta)
        print(
            f"[OK] {filename}: {meta['width']}x{meta['height']} "
            f"{meta['bytes']} bytes sha256={str(meta['sha256'])[:12]}..."
        )

    manifest = {
        "version": "wave23-storybook-v6",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "totalAssets": len(assets_meta),
        "assets": assets_meta,
    }
    MANIFEST_PATH.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"[DONE] Wrote {MANIFEST_PATH} ({len(assets_meta)} assets)")


if __name__ == "__main__":
    main()
