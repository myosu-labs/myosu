#!/usr/bin/env python3
"""Trace the whiskers avatar and build a simplified paw send glyph."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path("/workspace/myosu-wireframes/icon")
SVG = ROOT / "svg"

# Source image is 1254×1254, face and circle centered at (626.5, 626.5).
S = 1024 / 1254
CX, CY = 626.5, 626.5
# Original circle r=520 on 1254. Production avatar is full-bleed (r=512),
# so the face is scaled around the center by 512/(520*S) to keep the same
# relationship to the circle.
FACE_SCALE = 512 / (520 * S)
STROKE = 13.0 * S  # slightly heavier than the ~12.5 mean, to match outer caps


def X(x: float) -> float:
    return (x - CX) * S + 512


def Y(y: float) -> float:
    return (y - CY) * S + 512


def xy(x: float, y: float) -> str:
    return f"{X(x):.2f},{Y(y):.2f}"


# Centerline points in source px, inset for round caps, L/R averaged.
TOP_L = [(276, 563.5), (347, 571), (422, 586), (506, 615)]
MID_L = [(266, 662.5), (337, 653), (412, 649), (503, 654.5)]
BOT_L = [(285, 751.5), (356, 725), (431, 705), (506, 693.5)]


def mirror_x(pts):
    return [(2 * CX - x, y) for x, y in pts]


def catmull_path(pts, space="src") -> str:
    """Open cubic path through pts. space='src' maps through X/Y; 'vb' is already 1024."""
    if space == "src":
        p = [(X(x), Y(y)) for x, y in pts]
    else:
        p = list(pts)
    n = len(p)
    cmds = [f"M{p[0][0]:.2f},{p[0][1]:.2f}"]
    denom = 8.0
    for i in range(n - 1):
        p0 = p[i - 1] if i > 0 else (p[0][0] - (p[1][0] - p[0][0]), p[0][1] - (p[1][1] - p[0][1]))
        p1, p2 = p[i], p[i + 1]
        p3 = p[i + 2] if i + 2 < n else (p[-1][0] + (p[-1][0] - p[-2][0]), p[-1][1] + (p[-1][1] - p[-2][1]))
        c1 = (p1[0] + (p2[0] - p0[0]) / denom, p1[1] + (p2[1] - p0[1]) / denom)
        c2 = (p2[0] - (p3[0] - p1[0]) / denom, p2[1] - (p3[1] - p1[1]) / denom)
        cmds.append(f"C{c1[0]:.2f},{c1[1]:.2f} {c2[0]:.2f},{c2[1]:.2f} {p2[0]:.2f},{p2[1]:.2f}")
    return " ".join(cmds)


def nose_d() -> str:
    """Rounded inverted-triangle cat nose, fitted to the measured width profile."""
    return (
        f"M{xy(626.5, 622)} "
        f"C{xy(612, 622)} {xy(594, 624)} {xy(586, 630)} "
        f"C{xy(581, 638)} {xy(582, 648)} {xy(584, 656)} "
        f"C{xy(590, 668)} {xy(604, 680)} {xy(626.5, 688)} "
        f"C{xy(649, 680)} {xy(663, 668)} {xy(669, 656)} "
        f"C{xy(671, 648)} {xy(672, 638)} {xy(667, 630)} "
        f"C{xy(659, 624)} {xy(641, 622)} {xy(626.5, 622)} Z"
    )


def face_group(ink: str, stroke: float | None = None) -> str:
    sw = stroke if stroke is not None else STROKE
    parts = [f'    <path fill="{ink}" d="{nose_d()}"/>']
    for pts in (TOP_L, MID_L, BOT_L):
        for side in (pts, mirror_x(pts)):
            parts.append(
                f'    <path fill="none" stroke="{ink}" stroke-width="{sw:.2f}" '
                f'stroke-linecap="round" stroke-linejoin="round" d="{catmull_path(side)}"/>'
            )
    return "\n".join(parts)


def face_scaled(ink: str, nose_fill: str | None = None) -> str:
    """Faithful face, scaled to a full-bleed circle."""
    nf = nose_fill or ink
    body = face_group(ink).replace(f'<path fill="{ink}" d="{nose_d()}"/>', f'<path fill="{nf}" d="{nose_d()}"/>', 1)
    s = FACE_SCALE
    return f'  <g transform="translate(512 512) scale({s:.5f}) translate(-512 -512)">\n{body}\n  </g>'


def circle_bg() -> str:
    return '  <circle cx="512" cy="512" r="512" fill="#FFFFFF"/>'


def svg_wrap(inner: str, size: int = 1024) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
        f'viewBox="0 0 1024 1024" fill="none">\n{inner}\n</svg>\n'
    )


def chat_face(ink: str, whiskers: int, stroke: float, pts_left: list) -> str:
    """Larger, heavier face designed to hold at chat sizes. pts_left are already in 1024 space."""
    # Nose, built in 1024 space. 3-whisker: ~170×128; 2-whisker: ~200×150.
    if whiskers == 3:
        # width 170 (427–597), top 464, bottom 592, center 512,528
        nose = (
            "M512.00,464.00 "
            "C478.00,464.00 454.00,468.00 438.00,480.00 "
            "C428.00,492.00 427.00,510.00 431.00,528.00 "
            "C437.00,552.00 464.00,584.00 512.00,592.00 "
            "C560.00,584.00 587.00,552.00 593.00,528.00 "
            "C597.00,510.00 596.00,492.00 586.00,480.00 "
            "C570.00,468.00 546.00,464.00 512.00,464.00 Z"
        )
    else:
        nose = (
            "M512.00,448.00 "
            "C470.00,448.00 440.00,454.00 422.00,470.00 "
            "C410.00,486.00 410.00,508.00 416.00,530.00 "
            "C424.00,560.00 460.00,592.00 512.00,604.00 "
            "C564.00,592.00 600.00,560.00 608.00,530.00 "
            "C614.00,508.00 614.00,486.00 602.00,470.00 "
            "C584.00,454.00 554.00,448.00 512.00,448.00 Z"
        )
    parts = [f'    <path fill="{ink}" d="{nose}"/>']
    for pts in pts_left:
        right = [(1024 - x, y) for x, y in pts]
        for side in (pts, right):
            parts.append(
                f'    <path fill="none" stroke="{ink}" stroke-width="{stroke:.2f}" '
                f'stroke-linecap="round" stroke-linejoin="round" d="{catmull_path(side, space="vb")}"/>'
            )
    return "  <g>\n" + "\n".join(parts) + "\n  </g>"


# 3-whisker chat (32/40): stroke 34 (~1.33px at 40, 1.06px at 32).
# Inner ends at x=388, nose left=427, cap radius=17 → 22 units of air (~0.86px at 40).
CHAT3_L = [
    [(168, 450), (270, 470), (340, 498), (388, 520)],
    [(155, 538), (260, 528), (340, 526), (388, 530)],
    [(168, 630), (270, 592), (340, 560), (388, 548)],
]
# 2-whisker 24px: stroke 50 (~1.17px at 24). Inner 360, nose left=412, cap r=25 → 27 units air (~0.63px).
CHAT2_L = [
    [(145, 430), (250, 458), (320, 498), (360, 520)],
    [(145, 650), (250, 608), (320, 568), (360, 548)],
]



def chat_from_faithful(ink: str, stroke: float, extra_scale: float, whiskers: int = 3, nose_fill: str | None = None) -> str:
    """Same proportions as the trace, scaled a little larger, with a heavier stroke."""
    nf = nose_fill or ink
    sets = (TOP_L, MID_L, BOT_L) if whiskers == 3 else (TOP_L, BOT_L)
    parts = [f'    <path fill="{nf}" d="{nose_d()}"/>']
    for pts in sets:
        for side in (pts, mirror_x(pts)):
            parts.append(
                f'    <path fill="none" stroke="{ink}" stroke-width="{(stroke / (FACE_SCALE * extra_scale)):.2f}" '
                f'stroke-linecap="round" stroke-linejoin="round" d="{catmull_path(side)}"/>'
            )
    # Stroke is in 1024 space after the group scale, so divide by the group scale
    # wait: stroke-width is not scaled... actually in SVG, stroke-width IS scaled by the transform.
    # So I passed stroke / (FACE_SCALE * extra_scale) so after the transform it equals `stroke`.
    s = FACE_SCALE * extra_scale
    return f'  <g transform="translate(512 512) scale({s:.5f}) translate(-512 -512)">\n' + "\n".join(parts) + "\n  </g>"

def paw_send_path() -> str:
    """Filled outer silhouette from final-paw.svg, fitted into a 24×24 viewBox."""
    svg = (SVG / "final-paw.svg").read_text()
    m = re.search(r'd="([^"]+)"', svg)
    d = m.group(1)
    outer = re.split(r"\s*Z\s*", d.strip())[0] + " Z"
    nums = list(map(float, re.findall(r"-?\d+\.?\d*", outer)))
    xs, ys = nums[0::2], nums[1::2]
    minx, miny, maxx, maxy = min(xs), min(ys), max(xs), max(ys)
    w, h = maxx - minx, maxy - miny
    pad = 1.6
    avail = 24 - 2 * pad
    scale = avail / max(w, h)
    tx = pad + (avail - w * scale) / 2 - minx * scale
    ty = pad + (avail - h * scale) / 2 - miny * scale
    tokens = re.findall(r"[MLCZmlcz]|-?\d+\.?\d*", outer)
    i = 0
    cmd = "M"
    out = []
    while i < len(tokens):
        t = tokens[i]
        if t.isalpha():
            cmd = t.upper()
            i += 1
            if cmd == "Z":
                out.append("Z")
            continue
        if cmd in ("M", "L"):
            x, y = float(tokens[i]), float(tokens[i + 1])
            out.append(f"{cmd}{x * scale + tx:.2f},{y * scale + ty:.2f}")
            cmd = "L"
            i += 2
        elif cmd == "C":
            vals = [float(tokens[i + k]) for k in range(6)]
            out.append(
                f"C{vals[0]*scale+tx:.2f},{vals[1]*scale+ty:.2f} "
                f"{vals[2]*scale+tx:.2f},{vals[3]*scale+ty:.2f} "
                f"{vals[4]*scale+tx:.2f},{vals[5]*scale+ty:.2f}"
            )
            i += 6
        else:
            i += 1
    return " ".join(out)


def main() -> None:
    ink = "#18181B"
    teal = "#0E7C72"

    (SVG / "avatar-whiskers.svg").write_text(
        svg_wrap(circle_bg() + "\n" + face_scaled(ink)), encoding="utf-8"
    )
    print("wrote avatar-whiskers.svg")

    (SVG / "avatar-whiskers-teal-nose.svg").write_text(
        svg_wrap(circle_bg() + "\n" + face_scaled(ink, nose_fill=teal)), encoding="utf-8"
    )
    print("wrote avatar-whiskers-teal-nose.svg")

    # 32/40 chat: same proportions, +28% size, stroke 32 in 1024 space (~1.25px at 40, 1.00px at 32)
    (SVG / "avatar-whiskers-small.svg").write_text(
        svg_wrap(circle_bg() + "\n" + chat_from_faithful(ink, stroke=32, extra_scale=1.28, whiskers=3)),
        encoding="utf-8",
    )
    print("wrote avatar-whiskers-small.svg")

    # 24 chat: 2 whiskers, +35% size, stroke 46 (~1.08px at 24)
    (SVG / "avatar-whiskers-24.svg").write_text(
        svg_wrap(circle_bg() + "\n" + chat_from_faithful(ink, stroke=46, extra_scale=1.35, whiskers=2)),
        encoding="utf-8",
    )
    print("wrote avatar-whiskers-24.svg")

    (SVG / "avatar-whiskers-mark.svg").write_text(
        svg_wrap("  <g transform=\"translate(512 512) scale({:.5f}) translate(-512 -512)\">\n".format(FACE_SCALE)
                 + face_group("currentColor") + "\n  </g>"),
        encoding="utf-8",
    )

    paw = paw_send_path()
    (SVG / "send-paw.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">\n'
        f'  <path fill="currentColor" d="{paw}"/>\n'
        "</svg>\n",
        encoding="utf-8",
    )
    print("wrote send-paw.svg")


if __name__ == "__main__":
    main()
