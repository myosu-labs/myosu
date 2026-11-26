#!/usr/bin/env python3
"""Generate 묘수 app-icon SVGs from shared geometric marks."""
from __future__ import annotations

import math
from pathlib import Path

ROOT = Path("/workspace/myosu-wireframes/icon")
SVG = ROOT / "svg"

TEAL = "#0E7C72"
TEAL_EMPHASIS = "#0B675F"
TEAL_MUTED = "#E7F6F4"
WHITE = "#FFFFFF"
NEUTRAL_100 = "#E8E8EA"
NEUTRAL_200 = "#D4D4D8"
NEUTRAL_900 = "#18181B"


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

# Three toe circles sit on a wide palm. They do not overlap, so the palm
# top (y = PALM_TOP) is visible as a short valley between toes.
TOE_L = (48.0, 100.0, 36.0)
TOE_M = (128.0, 96.0, 40.0)
TOE_R = (208.0, 100.0, 36.0)
PALM_TOP = 108.0
PALM_LEFT = 12.0
PALM_RIGHT = 244.0
PALM_RX = 36.0
PALM_BOTTOM = 232.0  # complete (F / avatar)
PALM_CROP = 256.0


def circle_x_at(cx, cy, r, y, side: str):
    dy = y - cy
    half = math.sqrt(max(r * r - dy * dy, 0.0))
    return cx + half if side == "right" else cx - half


def circle_y_at(cx, cy, r, x, side: str):
    dx = x - cx
    half = math.sqrt(max(r * r - dx * dx, 0.0))
    return cy + half if side == "lower" else cy - half


def palm_path(complete: bool) -> str:
    if complete:
        # Bottom corners only (rx = PALM_RX). Top edge is the valley line.
        y_before = PALM_BOTTOM - PALM_RX
        return (
            f"M{PALM_LEFT:.2f},{PALM_TOP:.2f} "
            f"L{PALM_RIGHT:.2f},{PALM_TOP:.2f} "
            f"L{PALM_RIGHT:.2f},{y_before:.2f} "
            f"A{PALM_RX:.2f},{PALM_RX:.2f} 0 0 1 {PALM_RIGHT - PALM_RX:.2f},{PALM_BOTTOM:.2f} "
            f"L{PALM_LEFT + PALM_RX:.2f},{PALM_BOTTOM:.2f} "
            f"A{PALM_RX:.2f},{PALM_RX:.2f} 0 0 1 {PALM_LEFT:.2f},{y_before:.2f} "
            "Z"
        )
    # Slight taper, cropped at the bottom of the viewBox.
    return (
        f"M{PALM_LEFT + 4:.2f},{PALM_CROP:.2f} "
        f"C{PALM_LEFT:.2f},210.00 {PALM_LEFT:.2f},150.00 {PALM_LEFT:.2f},{PALM_TOP:.2f} "
        f"L{PALM_RIGHT:.2f},{PALM_TOP:.2f} "
        f"C{PALM_RIGHT:.2f},150.00 {PALM_RIGHT:.2f},210.00 {PALM_RIGHT - 4:.2f},{PALM_CROP:.2f} "
        "Z"
    )


def mitten_union_path(complete: bool) -> str:
    """Single outline of palm ∪ 3 toes, used by the outlined option B."""
    lx, ly, lr = TOE_L
    mx, my, mr = TOE_M
    rx, ry, rr = TOE_R
    # Where each toe meets the palm top (visible valley bridges).
    l_gap = (circle_x_at(lx, ly, lr, PALM_TOP, "right"), PALM_TOP)
    m_gap_l = (circle_x_at(mx, my, mr, PALM_TOP, "left"), PALM_TOP)
    m_gap_r = (circle_x_at(mx, my, mr, PALM_TOP, "right"), PALM_TOP)
    r_gap = (circle_x_at(rx, ry, rr, PALM_TOP, "left"), PALM_TOP)
    # Where the left/right palm sides meet the outer toes.
    left_join = (PALM_LEFT, circle_y_at(lx, ly, lr, PALM_LEFT, "lower"))
    right_join = (PALM_RIGHT, circle_y_at(rx, ry, rr, PALM_RIGHT, "lower"))

    def arc(r, pt):
        # Major arc, clockwise on screen — over the top of a toe.
        return f"A{r:.2f},{r:.2f} 0 1 1 {pt[0]:.2f},{pt[1]:.2f}"

    if complete:
        y_before = PALM_BOTTOM - PALM_RX
        tail = (
            f"L{PALM_RIGHT:.2f},{y_before:.2f} "
            f"A{PALM_RX:.2f},{PALM_RX:.2f} 0 0 1 {PALM_RIGHT - PALM_RX:.2f},{PALM_BOTTOM:.2f} "
            f"L{PALM_LEFT + PALM_RX:.2f},{PALM_BOTTOM:.2f} "
            f"A{PALM_RX:.2f},{PALM_RX:.2f} 0 0 1 {PALM_LEFT:.2f},{y_before:.2f} "
            "Z"
        )
        head = f"M{PALM_LEFT:.2f},{left_join[1]:.2f} "
    else:
        tail = (
            f"C{PALM_RIGHT:.2f},150.00 {PALM_RIGHT:.2f},210.00 {PALM_RIGHT - 4:.2f},{PALM_CROP:.2f} "
            f"L{PALM_LEFT + 4:.2f},{PALM_CROP:.2f} "
            f"C{PALM_LEFT:.2f},210.00 {PALM_LEFT:.2f},150.00 {PALM_LEFT:.2f},{left_join[1]:.2f} "
            "Z"
        )
        head = f"M{PALM_LEFT:.2f},{left_join[1]:.2f} "

    return (
        head
        + arc(lr, l_gap) + " "
        + f"L{m_gap_l[0]:.2f},{m_gap_l[1]:.2f} "
        + arc(mr, m_gap_r) + " "
        + f"L{r_gap[0]:.2f},{r_gap[1]:.2f} "
        + arc(rr, right_join) + " "
        + tail
    )


def mitten_filled(fill: str, complete: bool) -> str:
    """Compound fill (palm + 3 circles). Same-color shapes union visually."""
    parts = [f'      <path d="{palm_path(complete)}" fill="{fill}"/>']
    for cx, cy, r in (TOE_L, TOE_M, TOE_R):
        parts.append(f'      <circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/>')
    return "\n".join(parts)


PALM_CROP_D = palm_path(complete=False)
PALM_FULL_D = palm_path(complete=True)
UNION_CROP = mitten_union_path(complete=False)
UNION_FULL = mitten_union_path(complete=True)


# Paw-pad beans (top view).
PAD_MAIN = (
    "M128,214 "
    "C92,214 66,194 62,166 "
    "C58,140 76,126 102,126 "
    "C114,126 120,130 128,130 "
    "C136,130 142,126 154,126 "
    "C180,126 198,140 194,166 "
    "C190,194 164,214 128,214 "
    "Z"
)

TOES = [
    (62, 90, 27, 37, -28),
    (104, 54, 26, 40, -7),
    (152, 54, 26, 40, 7),
    (194, 90, 27, 37, 28),
]


def svg_wrap(inner: str, size: int = 1024, view: int = 1024) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'width="{size}" height="{size}" viewBox="0 0 {view} {view}" '
        f'fill="none">\n{inner}\n</svg>\n'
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


def group(inner: str, transform: str) -> str:
    return f'    <g transform="{transform}">\n{inner}\n    </g>'


def beans_group(fill: str, transform: str) -> str:
    parts = [f'      <path d="{PAD_MAIN}" fill="{fill}"/>']
    for cx, cy, rx, ry, rot in TOES:
        parts.append(
            f'      <ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" '
            f'fill="{fill}" transform="rotate({rot} {cx} {cy})"/>'
        )
    return group("\n".join(parts), transform)


# Content is roughly x=12–244, crop y=64–256, full y=56–232.
# Width 232 → scale 3.50 leaves ~106px side margin, safe for the squircle.
# Crop height 192 * 3.50 = 672. ty so the bottom sits on 1024:
# 256*3.50 + ty ≈ 1032 → ty = 136; toes top (64*3.50+136) ≈ 360.
RISING = "translate(80, 136) scale(3.50)"
CENTERED = "translate(92, 92) scale(3.28)"
BEANS = "translate(112, 132) scale(3.125)"
# Smaller inverted crop, with a teal margin at the top so sides do not clip.
# wrist -> ty - 128*s ~= 16; toes -> ty + 64*s
# s=2.70, ty=16+345.6=361.6; toes=361.6+172.8=534.4
TAP = "translate(512, 440.8) scale(2.35) rotate(180) translate(-128, -128)"
# Same bottom alignment as A, shifted left, slightly smaller.
# 256*s + ty ~= 1032 -> ty = 1032 - 256*3.20 = 212.8
RISING_LEFT = "translate(8, 212.8) scale(3.20)"


def option_a() -> str:
    return svg_wrap(icon_shell(group(mitten_filled(WHITE, False), RISING), TEAL))


def option_b() -> str:
    transform = "translate(88, 120) scale(3.32)"
    stroke_w = 8.0
    inner = (
        f'      <path d="{UNION_CROP}" fill="{WHITE}"/>\n'
        f'      <clipPath id="arm">\n'
        f'        <path d="{UNION_CROP}"/>\n'
        f"      </clipPath>\n"
        f'      <g clip-path="url(#arm)">\n'
        f'        <rect x="0" y="200" width="256" height="60" fill="{NEUTRAL_100}"/>\n'
        f'        <path d="M28,200 C80,216 176,216 228,200" stroke="{NEUTRAL_200}" '
        f'stroke-width="3" fill="none" stroke-linecap="round"/>\n'
        f"      </g>\n"
        f'      <path d="{UNION_CROP}" fill="none" stroke="{NEUTRAL_900}" '
        f'stroke-width="{stroke_w}" stroke-linejoin="round" stroke-linecap="round"/>'
    )
    return svg_wrap(icon_shell(group(inner, transform), "#E8E8EA"))


def option_c() -> str:
    return svg_wrap(icon_shell(beans_group(WHITE, BEANS), TEAL))


def option_d() -> str:
    stone = f'    <circle cx="512" cy="720" r="84" fill="{WHITE}"/>'
    content = group(mitten_filled(WHITE, False), TAP) + "\n" + stone
    return svg_wrap(icon_shell(content, TEAL))


def option_e() -> str:
    spark = (
        '    <path d="M680,280 L748,232 L820,168 L886,116" '
        'stroke="#FFFFFF" stroke-width="36" stroke-linecap="round" '
        'stroke-linejoin="round" fill="none"/>'
    )
    content = group(mitten_filled(WHITE, False), RISING) + "\n" + spark
    return svg_wrap(icon_shell(content, TEAL))


def option_f() -> str:
    return svg_wrap(icon_shell(group(mitten_filled(WHITE, True), CENTERED), TEAL))


def avatar_mitten_inner(fill: str) -> str:
    return (
        f'  <g transform="translate(16, 8) scale(0.875)">\n'
        f"{mitten_filled(fill, True)}\n"
        f"  </g>"
    )


def avatar_beans_inner(fill: str) -> str:
    parts = [
        f'  <g transform="translate(12, 14) scale(0.91)">',
        f'    <path d="{PAD_MAIN}" fill="{fill}"/>',
    ]
    for cx, cy, rx, ry, rot in TOES:
        parts.append(
            f'    <ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" '
            f'fill="{fill}" transform="rotate({rot} {cx} {cy})"/>'
        )
    parts.append("  </g>")
    return "\n".join(parts)


def avatar_glyph(kind: str, fill: str = "currentColor") -> str:
    inner = avatar_mitten_inner(fill) if kind == "mitten" else avatar_beans_inner(fill)
    return svg_wrap(inner, size=256, view=256)


def avatar_badge(kind: str, field: str, glyph: str) -> str:
    body = avatar_mitten_inner(glyph) if kind == "mitten" else avatar_beans_inner(glyph)
    inner = f'  <circle cx="128" cy="128" r="128" fill="{field}"/>\n{body}'
    return svg_wrap(inner, size=256, view=256)


OPTIONS = {
    "option-a": option_a,
    "option-b": option_b,
    "option-c": option_c,
    "option-d": option_d,
    "option-e": option_e,
    "option-f": option_f,
}


def main() -> None:
    SVG.mkdir(parents=True, exist_ok=True)
    lx, ly, lr = TOE_L
    mx, my, mr = TOE_M
    print("gap LM", round(circle_x_at(mx, my, mr, PALM_TOP, "left") - circle_x_at(lx, ly, lr, PALM_TOP, "right"), 2))
    print("prom side", round(PALM_TOP - (TOE_L[1] - TOE_L[2]), 2), "prom mid", round(PALM_TOP - (TOE_M[1] - TOE_M[2]), 2))
    print("UNION_CROP", UNION_CROP)
    print("UNION_FULL", UNION_FULL)

    debug_inner = (
        f'  <rect width="256" height="256" fill="#F4F4F5"/>\n'
        f'  <path d="M0,64 H256 M0,128 H256 M0,192 H256 M64,0 V256 M128,0 V256 M192,0 V256" stroke="#D4D4D8" stroke-width="0.5"/>\n'
        + mitten_filled("#0E7C72", False).replace("      ", "  ") + "\n"
        + f'  <g fill-opacity="0.0">\n'
        + mitten_filled("#000000", False).replace("      ", "  ") + "\n"
        + f"  </g>\n"
        f'  <path d="{UNION_CROP}" fill="none" stroke="#0E7C72" stroke-width="1.6"/>\n'
        f'  <path d="{UNION_FULL}" fill="none" stroke="#BE123C" stroke-width="1.2" stroke-dasharray="4 3"/>\n'
        + "".join(
            f'  <circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#1A5CDB" stroke-width="0.75"/>\n'
            for x, y, r in (TOE_L, TOE_M, TOE_R)
        )
    )
    # The filled teal palm in debug would hide the grid; use a light fill via a wrapper
    debug = svg_wrap(
        f'  <rect width="256" height="256" fill="#F4F4F5"/>\n'
        f'  <path d="M0,64 H256 M0,128 H256 M0,192 H256 M64,0 V256 M128,0 V256 M192,0 V256" stroke="#D4D4D8" stroke-width="0.5"/>\n'
        f'  <g fill="#0E7C72" fill-opacity="0.22">\n'
        f'    <path d="{PALM_CROP_D}"/>\n'
        + "".join(f'    <circle cx="{x}" cy="{y}" r="{r}"/>\n' for x, y, r in (TOE_L, TOE_M, TOE_R))
        + f"  </g>\n"
        f'  <path d="{UNION_CROP}" fill="none" stroke="#0E7C72" stroke-width="1.6"/>\n'
        f'  <path d="{UNION_FULL}" fill="none" stroke="#BE123C" stroke-width="1.2" stroke-dasharray="4 3"/>\n'
        + "".join(
            f'  <circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#1A5CDB" stroke-width="0.75"/>\n'
            for x, y, r in (TOE_L, TOE_M, TOE_R)
        ),
        size=512,
        view=256,
    )
    (SVG / "_mitten-debug.svg").write_text(debug, encoding="utf-8")

    for name, fn in OPTIONS.items():
        path = SVG / f"{name}.svg"
        path.write_text(fn(), encoding="utf-8")
        print("wrote", path.name)

    avatars = {
        "avatar-mitten.svg": avatar_glyph("mitten"),
        "avatar-beans.svg": avatar_glyph("beans"),
        "avatar-mitten-on-teal.svg": avatar_badge("mitten", TEAL, WHITE),
        "avatar-beans-on-teal.svg": avatar_badge("beans", TEAL, WHITE),
        "avatar-mitten-on-muted.svg": avatar_badge("mitten", TEAL_MUTED, TEAL_EMPHASIS),
        "avatar-beans-on-muted.svg": avatar_badge("beans", TEAL_MUTED, TEAL_EMPHASIS),
        "avatar-mitten-on-white.svg": avatar_badge("mitten", WHITE, TEAL),
        "avatar-beans-on-white.svg": avatar_badge("beans", WHITE, TEAL),
    }
    for name, src in avatars.items():
        path = SVG / name
        path.write_text(src, encoding="utf-8")
        print("wrote", path.name)


if __name__ == "__main__":
    main()
