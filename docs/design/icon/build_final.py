#!/usr/bin/env python3
"""Trace the chosen paw drawing and build final app-icon / avatar SVGs."""
from __future__ import annotations

import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path("/workspace/myosu-wireframes/icon")
REF = ROOT / "reference" / "chosen-paw.png"
SVG = ROOT / "svg"

TEAL = "#0E7C72"
TEAL_EMPHASIS = "#0B675F"
TEAL_MUTED = "#E7F6F4"
WHITE = "#FFFFFF"
NEUTRAL_900 = "#18181B"
NEUTRAL_100 = "#E8E8EA"


def superellipse_path(size: float = 1024, n: float = 5.0, steps: int = 160) -> str:
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps - math.pi / 2
        ct, st = math.cos(t), math.sin(t)
        a = size / 2
        x = a * (1 if ct >= 0 else -1) * abs(ct) ** (2 / n) + a
        y = a * (1 if st >= 0 else -1) * abs(st) ** (2 / n) + a
        pts.append((x, y))
    d = [f"M{pts[0][0]:.2f},{pts[0][1]:.2f}"]
    for x, y in pts[1:]:
        d.append(f"L{x:.2f},{y:.2f}")
    d.append("Z")
    return " ".join(d)


SQUIRCLE = superellipse_path()


def load_contours(path: Path, dilate: int = 0):
    im = np.array(Image.open(path).convert("L"))
    _, bw = cv2.threshold(im, 128, 255, cv2.THRESH_BINARY_INV)
    if dilate > 0:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dilate * 2 + 1, dilate * 2 + 1))
        bw = cv2.dilate(bw, k)
    elif dilate < 0:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (-dilate * 2 + 1, -dilate * 2 + 1))
        bw = cv2.erode(bw, k)
    contours, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    # parent = outer, child = hole
    outer = inner = None
    for i, c in enumerate(contours):
        parent = hier[0][i][3]
        if parent < 0:
            outer = c.reshape(-1, 2).astype(np.float64)
        else:
            inner = c.reshape(-1, 2).astype(np.float64)
    if outer is None or inner is None:
        raise RuntimeError("expected a ring (outer + hole)")
    return outer, inner, im.shape  # (h, w)


def rdp(pts: np.ndarray, eps: float) -> np.ndarray:
    c = pts.reshape(-1, 1, 2).astype(np.float32)
    approx = cv2.approxPolyDP(c, eps, True)
    return approx.reshape(-1, 2).astype(np.float64)


def chaikin(pts: np.ndarray, iters: int = 1) -> np.ndarray:
    for _ in range(iters):
        n = len(pts)
        out = []
        for i in range(n):
            p, q = pts[i], pts[(i + 1) % n]
            out.append(0.75 * p + 0.25 * q)
            out.append(0.25 * p + 0.75 * q)
        pts = np.array(out)
    return pts


def poly_path(pts: np.ndarray, closed: bool = True) -> str:
    """Closed polyline. rdp already follows the drawing closely; cubics overshot the arches."""
    cmds = [f"M{pts[0,0]:.2f},{pts[0,1]:.2f}"]
    for p in pts[1:]:
        cmds.append(f"L{p[0]:.2f},{p[1]:.2f}")
    if closed:
        cmds.append("Z")
    return " ".join(cmds)


def evenodd_d(outer: np.ndarray, inner: np.ndarray) -> str:
    return poly_path(outer) + " " + poly_path(inner)


def bbox(pts_list) -> tuple[float, float, float, float]:
    pts = np.vstack(pts_list)
    return pts[:, 0].min(), pts[:, 1].min(), pts[:, 0].max(), pts[:, 1].max()


def transform_pts(pts: np.ndarray, scale: float, tx: float, ty: float) -> np.ndarray:
    out = pts * scale
    out[:, 0] += tx
    out[:, 1] += ty
    return out


def svg_wrap(inner: str, size: int = 1024, view: int | float = 1024) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'width="{size}" height="{size}" viewBox="0 0 {view} {view}" fill="none">\n'
        f"{inner}\n"
        f"</svg>\n"
    )


def icon_shell(content: str, field: str) -> str:
    return f'''  <defs>
    <clipPath id="squircle">
      <path d="{SQUIRCLE}"/>
    </clipPath>
  </defs>
  <g clip-path="url(#squircle)">
    <rect width="1024" height="1024" fill="{field}"/>
{content}
  </g>'''


def fit_in_square(
    outer, inner, square: float = 1024, margin: float = 128, src_size: tuple[int, int] | None = None
):
    """Scale + center the paw into a square, keeping aspect ratio."""
    x0, y0, x1, y1 = bbox([outer, inner])
    w, h = x1 - x0, y1 - y0
    avail = square - 2 * margin
    scale = avail / max(w, h)
    # center the bbox
    tx = (square - w * scale) / 2 - x0 * scale
    ty = (square - h * scale) / 2 - y0 * scale
    return transform_pts(outer, scale, tx, ty), transform_pts(inner, scale, tx, ty), scale, tx, ty


def prepare(dilate: int = 0, eps: float = 0.8, smooth: int = 0):
    outer, inner, shape = load_contours(REF, dilate=dilate)
    outer = rdp(outer, eps)
    inner = rdp(inner, eps)
    if smooth:
        outer = chaikin(outer, smooth)
        inner = chaikin(inner, smooth)
    return outer, inner, shape


def main():
    SVG.mkdir(parents=True, exist_ok=True)
    (ROOT / "reference").mkdir(exist_ok=True)

    # --- faithful master in a 1024 square, same relative padding as the source
    outer, inner, (src_h, src_w) = prepare(dilate=0, eps=0.8, smooth=0)
    # Scale the original square canvas 1254 → 1024 so padding matches the drawing
    s = 1024 / src_w
    outer_m = transform_pts(outer, s, 0, 0)
    inner_m = transform_pts(inner, s, 0, 0)
    d_master = evenodd_d(outer_m, inner_m)
    paw_path = f'  <path fill-rule="evenodd" fill="#18181B" d="{d_master}"/>'
    (SVG / "final-paw.svg").write_text(svg_wrap(paw_path), encoding="utf-8")
    print("wrote final-paw.svg", "outer", len(outer_m), "inner", len(inner_m))

    # thickened variant for small sizes (dilate ~10px on source ≈ 2.2× half-width add)
    # 10px on 1254 → at 29px that's +10/1254*29 ≈ 0.23px per side, not enough.
    # Want stroke ~2.2px at 29: original ~0.92, need +1.28px at 29 → +1.28/29*1254 ≈ 55px
    # that's dilate radius 27? dilate is in source pixels, radius ~27 is huge (would nearly close the hole).
    # More moderate: target 2.0px stroke at 29 = 2/29*1254 ≈ 86px full stroke, original ~40, add 23/side... still a lot.
    # Let's use a few dilation amounts and decide visually later.
    for name, dil in [("small8", 8), ("small14", 14), ("small20", 20)]:
        o, i, _ = prepare(dilate=dil, eps=1.0, smooth=0)
        o, i = transform_pts(o, s, 0, 0), transform_pts(i, s, 0, 0)
        d = evenodd_d(o, i)
        path = f'  <path fill-rule="evenodd" fill="#18181B" d="{d}"/>'
        (SVG / f"final-paw-{name}.svg").write_text(svg_wrap(path), encoding="utf-8")
        print("wrote", name)

    # --- icon placements: tighter margin so the paw fills the tile well
    # Use the master 1024-space paths, then refit with margin
    o_i, i_i, scale, tx, ty = fit_in_square(outer_m, inner_m, 1024, margin=118)
    d_icon = evenodd_d(o_i, i_i)

    # Variant 1: white outline-only on teal (fill the ink white)
    content_teal_outline = f'    <path fill-rule="evenodd" fill="{WHITE}" d="{d_icon}"/>'
    teal_outline = svg_wrap(icon_shell(content_teal_outline, TEAL))

    # Variant 2: white fill + dark outline/dividers on teal
    # Fill the hole white, draw the ink (ring + dividers) in dark
    hole_only = poly_path(i_i)
    content_teal_filled = (
        f'    <path fill="{WHITE}" d="{hole_only}"/>\n'
        f'    <path fill-rule="evenodd" fill="{NEUTRAL_900}" d="{d_icon}"/>'
    )
    teal_filled = svg_wrap(icon_shell(content_teal_filled, TEAL))

    # Variant 3: dark outline on white tile (faithful to the drawing)
    content_white = f'    <path fill-rule="evenodd" fill="{NEUTRAL_900}" d="{d_icon}"/>'
    white_tile = svg_wrap(icon_shell(content_white, WHITE))

    (SVG / "app-icon-teal-outline.svg").write_text(teal_outline, encoding="utf-8")
    (SVG / "app-icon-teal-filled.svg").write_text(teal_filled, encoding="utf-8")
    (SVG / "app-icon-white-tile.svg").write_text(white_tile, encoding="utf-8")
    print("wrote tile variants")

    # Temporary defaults; will point app-icon.svg / app-icon-alt.svg after review
    (SVG / "app-icon.svg").write_text(teal_outline, encoding="utf-8")
    (SVG / "app-icon-alt.svg").write_text(white_tile, encoding="utf-8")

    # Small-size tile variants (dilated)
    o_s, i_s, _ = prepare(dilate=14, eps=1.0, smooth=0)
    o_s, i_s = transform_pts(o_s, s, 0, 0), transform_pts(i_s, s, 0, 0)
    o_s, i_s, _, _, _ = fit_in_square(o_s, i_s, 1024, margin=118)
    d_small = evenodd_d(o_s, i_s)
    hole_s = poly_path(i_s)
    (SVG / "app-icon-teal-outline-small.svg").write_text(
        svg_wrap(icon_shell(f'    <path fill-rule="evenodd" fill="{WHITE}" d="{d_small}"/>', TEAL)),
        encoding="utf-8",
    )
    (SVG / "app-icon-teal-filled-small.svg").write_text(
        svg_wrap(icon_shell(
            f'    <path fill="{WHITE}" d="{hole_s}"/>\n'
            f'    <path fill-rule="evenodd" fill="{NEUTRAL_900}" d="{d_small}"/>',
            TEAL,
        )),
        encoding="utf-8",
    )
    (SVG / "app-icon-white-tile-small.svg").write_text(
        svg_wrap(icon_shell(f'    <path fill-rule="evenodd" fill="{NEUTRAL_900}" d="{d_small}"/>', WHITE)),
        encoding="utf-8",
    )
    print("wrote small tile variants")

    # --- avatar: single-color mark in a circle (white outline on teal)
    # slightly more padding than the app icon
    o_a, i_a, _, _, _ = fit_in_square(outer_m, inner_m, 1024, margin=150)
    d_av = evenodd_d(o_a, i_a)
    avatar = svg_wrap(
        f'  <circle cx="512" cy="512" r="512" fill="{TEAL}"/>\n'
        f'  <path fill-rule="evenodd" fill="{WHITE}" d="{d_av}"/>'
    )
    (SVG / "avatar-paw.svg").write_text(avatar, encoding="utf-8")
    # also monochrome mark (no circle) for flexibility
    (SVG / "avatar-paw-mark.svg").write_text(
        svg_wrap(f'  <path fill-rule="evenodd" fill="currentColor" d="{d_av}"/>'),
        encoding="utf-8",
    )
    print("wrote avatar-paw.svg")

    # Overlay QA svg (source coordinates) for a later raster compare
    o0, i0, _ = prepare(dilate=0, eps=0.8, smooth=0)
    d0 = evenodd_d(o0, i0)
    qa = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{src_w}" height="{src_h}" viewBox="0 0 {src_w} {src_h}">
  <path fill-rule="evenodd" fill="#000000" d="{d0}"/>
</svg>
'''
    Path("/tmp/paw-trace-src.svg").write_text(qa, encoding="utf-8")
    print("wrote /tmp/paw-trace-src.svg")


if __name__ == "__main__":
    main()
