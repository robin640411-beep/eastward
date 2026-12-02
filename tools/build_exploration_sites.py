#!/usr/bin/env python3
"""Generate 16-bit pixel-art PNGs for 8 new explorable roadside exteriors (203x142 RGBA)
and 6 deep alien/ruin interiors (256x160 RGBA) in dist/assets/sites/."""
import math
import struct
import zlib
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parents[1] / "dist/assets/sites"


def make_canvas(w, h, bg=(0, 0, 0, 0)):
    return [[bg for _ in range(w)] for _ in range(h)]


def px(buf, x, y, c):
    h = len(buf)
    w = len(buf[0])
    ix, iy = int(x), int(y)
    if 0 <= ix < w and 0 <= iy < h:
        buf[iy][ix] = c


def rect(buf, x, y, rw, rh, c):
    h = len(buf)
    w = len(buf[0])
    x0 = max(0, int(x))
    y0 = max(0, int(y))
    x1 = min(w, int(x + rw))
    y1 = min(h, int(y + rh))
    for yy in range(y0, y1):
        row = buf[yy]
        for xx in range(x0, x1):
            row[xx] = c


def ellipse(buf, cx, cy, rx, ry, c):
    if rx <= 0 or ry <= 0:
        return
    h = len(buf)
    w = len(buf[0])
    x0 = max(0, int(cx - rx - 1))
    x1 = min(w - 1, int(cx + rx + 1))
    y0 = max(0, int(cy - ry - 1))
    y1 = min(h - 1, int(cy + ry + 1))
    for yy in range(y0, y1 + 1):
        dy = (yy - cy) / ry
        for xx in range(x0, x1 + 1):
            dx = (xx - cx) / rx
            if dx * dx + dy * dy <= 1.0:
                buf[yy][xx] = c


def line(buf, x0, y0, x1, y1, c, thick=1):
    steps = max(abs(int(x1 - x0)), abs(int(y1 - y0)), 1)
    for i in range(steps + 1):
        x = round(x0 + (x1 - x0) * i / steps)
        y = round(y0 + (y1 - y0) * i / steps)
        rect(buf, x - thick // 2, y - thick // 2, thick, thick, c)


def blend_px(buf, x, y, rgb, alpha):
    if alpha <= 0:
        return
    h = len(buf)
    w = len(buf[0])
    ix, iy = int(x), int(y)
    if 0 <= ix < w and 0 <= iy < h:
        r0, g0, b0, a0 = buf[iy][ix]
        a = max(0.0, min(1.0, alpha))
        buf[iy][ix] = (
            min(255, int(round(r0 * (1 - a) + rgb[0] * a))),
            min(255, int(round(g0 * (1 - a) + rgb[1] * a))),
            min(255, int(round(b0 * (1 - a) + rgb[2] * a))),
            max(a0, 255),
        )


def blend_rect(buf, x, y, rw, rh, rgb, alpha):
    h = len(buf)
    w = len(buf[0])
    x0, y0 = max(0, int(x)), max(0, int(y))
    x1, y1 = min(w, int(x + rw)), min(h, int(y + rh))
    for yy in range(y0, y1):
        for xx in range(x0, x1):
            blend_px(buf, xx, yy, rgb, alpha)


def poly(buf, pts, c):
    if len(pts) < 3:
        return
    h = len(buf)
    w = len(buf[0])
    ys = [p[1] for p in pts]
    y0 = max(0, int(math.floor(min(ys))))
    y1 = min(h - 1, int(math.ceil(max(ys))))
    n = len(pts)
    for yy in range(y0, y1 + 1):
        scan_y = yy + 0.5
        xs = []
        for i in range(n):
            x1p, y1p = pts[i]
            x2p, y2p = pts[(i + 1) % n]
            if (y1p <= scan_y < y2p) or (y2p <= scan_y < y1p):
                xs.append(x1p + (scan_y - y1p) * (x2p - x1p) / (y2p - y1p))
        xs.sort()
        for k in range(0, len(xs) - 1, 2):
            xa = max(0, int(math.floor(xs[k])))
            xb = min(w - 1, int(math.ceil(xs[k + 1])) - 1)
            for xx in range(xa, xb + 1):
                buf[yy][xx] = c


def blend_poly(buf, pts, rgb, alpha):
    if len(pts) < 3 or alpha <= 0:
        return
    h = len(buf)
    w = len(buf[0])
    ys = [p[1] for p in pts]
    y0 = max(0, int(math.floor(min(ys))))
    y1 = min(h - 1, int(math.ceil(max(ys))))
    n = len(pts)
    for yy in range(y0, y1 + 1):
        scan_y = yy + 0.5
        xs = []
        for i in range(n):
            x1p, y1p = pts[i]
            x2p, y2p = pts[(i + 1) % n]
            if (y1p <= scan_y < y2p) or (y2p <= scan_y < y1p):
                xs.append(x1p + (scan_y - y1p) * (x2p - x1p) / (y2p - y1p))
        xs.sort()
        for k in range(0, len(xs) - 1, 2):
            xa = max(0, int(math.floor(xs[k])))
            xb = min(w - 1, int(math.ceil(xs[k + 1])) - 1)
            for xx in range(xa, xb + 1):
                blend_px(buf, xx, yy, rgb, alpha)


def outline_alpha(buf, color=(16, 14, 24, 255)):
    h = len(buf)
    w = len(buf[0])
    snap = [r[:] for r in buf]
    for y in range(h):
        for x in range(w):
            if snap[y][x][3] == 0:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and snap[ny][nx][3] > 200:
                        buf[y][x] = color
                        break


def save_png(path: Path, buf):
    h = len(buf)
    w = len(buf[0])
    raw = bytearray()
    for row in buf:
        raw.append(0)
        for r, g, b, a in row:
            raw.extend((r, g, b, a))

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


# =====================================================================
# 8 EXTERIORS (203 x 142 RGBA, ground baseline near y=132..138)
# =====================================================================
EW, EH = 203, 142


def ext_crashed_ark():
    """Massive crashed alien star-ark tilted into desert earth with breached glowing cyan airlock."""
    b = make_canvas(EW, EH)
    hull_d = (38, 34, 62, 255)
    hull_m = (68, 60, 106, 255)
    hull_h = (112, 102, 162, 255)
    cyan = (96, 238, 255, 255)
    vio = (196, 108, 255, 255)
    dirt = (88, 72, 60, 255)
    dirt_h = (122, 100, 82, 255)

    # Tilted saucer-wing hull embedded into impact crater mound
    for i in range(95):
        cx = 42 + i * 1.3
        cy = 96 - i * 0.42
        ellipse(b, cx, cy, 42 - i * 0.18, 18 - i * 0.06, hull_d if i % 8 == 0 else hull_m)
    line(b, 32, 92, 166, 48, hull_h, 4)
    line(b, 40, 102, 158, 62, (224, 182, 96, 255), 2)

    # Glowing breached airlock hatch near ground (inviting player inside!)
    rect(b, 74, 92, 28, 38, (22, 20, 38, 255))
    rect(b, 78, 96, 20, 34, (40, 96, 122, 255))
    rect(b, 82, 100, 12, 30, cyan)
    rect(b, 85, 104, 6, 26, (216, 255, 255, 255))

    # Alien sensor dome + cracked violet core ribs
    ellipse(b, 122, 62, 20, 9, vio)
    ellipse(b, 120, 60, 12, 5, (245, 210, 255, 255))

    # Impact rubble mound around base (y=124..136)
    ellipse(b, 64, 130, 48, 8, dirt)
    ellipse(b, 128, 131, 44, 7, dirt)
    rect(b, 22, 128, 156, 8, dirt)
    rect(b, 30, 126, 52, 3, dirt_h)
    outline_alpha(b)
    return b


def ext_alien_citadel():
    """Asymmetric obsidian alien monolith spire with levitating amber prism & glowing portal."""
    b = make_canvas(EW, EH)
    ob_d = (28, 24, 44, 255)
    ob_m = (52, 44, 80, 255)
    ob_h = (88, 76, 132, 255)
    gold = (246, 196, 92, 255)
    cyan = (104, 242, 232, 255)

    # Left & right jagged monolith pillars framing levitating core
    for x, top_y, w in ((52, 26, 28), (122, 20, 30), (84, 52, 34)):
        rect(b, x, top_y, w, 134 - top_y, ob_d)
        rect(b, x + 3, top_y + 4, w - 8, 132 - top_y - 4, ob_m)
        rect(b, x + 4, top_y + 4, 3, 126 - top_y - 4, ob_h)

    # Levitating golden diamond prism between spires
    for dy in range(-14, 15):
        span = 14 - abs(dy)
        rect(b, 101 - span, 34 + dy, span * 2, 1, gold if abs(dy) > 4 else (255, 246, 205, 255))

    # Glowing geometric rune lines & cyan portal gate
    for ry in (48, 66, 84):
        rect(b, 58, ry, 16, 2, cyan)
        rect(b, 128, ry - 4, 16, 2, cyan)
    rect(b, 88, 92, 26, 42, (20, 34, 48, 255))
    rect(b, 92, 96, 18, 38, cyan)
    rect(b, 72, 132, 58, 5, ob_h)
    outline_alpha(b)
    return b


def ext_bio_spire():
    """Translucent alien bio-dome overgrown with glowing teal/magenta xenofungi."""
    b = make_canvas(EW, EH)
    frame_c = (56, 74, 86, 255)
    glass_d = (38, 108, 112, 235)
    glass_h = (92, 218, 198, 245)
    spore = (232, 112, 214, 255)
    vine = (72, 166, 118, 255)

    ellipse(b, 102, 92, 64, 46, glass_d)
    ellipse(b, 98, 86, 52, 36, glass_h)
    rect(b, 34, 96, 136, 38, (44, 62, 72, 255))

    # Hexagonal alien geodesic ribs
    for x in (58, 80, 102, 124, 146):
        line(b, x, 50, x - 8, 132, frame_c, 2)
    line(b, 40, 96, 164, 96, frame_c, 3)

    # Glowing giant alien flora visible inside & around airlock
    for cx, cy, r in ((74, 82, 10), (124, 78, 12), (102, 68, 9)):
        ellipse(b, cx, cy, r, r // 2 + 2, spore)
        line(b, cx, cy + 4, cx, 126, vine, 3)

    # Bio-membrane airlock door
    ellipse(b, 102, 116, 16, 18, (28, 38, 46, 255))
    ellipse(b, 102, 116, 11, 14, (156, 255, 220, 255))
    rect(b, 30, 132, 144, 5, frame_c)
    outline_alpha(b)
    return b


def ext_warp_relay():
    """Twin curved alien tuning-fork pylons cradling a shimmering star-gate portal."""
    b = make_canvas(EW, EH)
    alloy_d = (44, 50, 74, 255)
    alloy_m = (84, 96, 138, 255)
    alloy_h = (154, 172, 218, 255)
    vio = (182, 112, 255, 255)
    cyan = (116, 244, 255, 255)

    # Pedestal steps leading to subterranean relay vault
    rect(b, 36, 124, 132, 12, alloy_d)
    rect(b, 48, 116, 108, 10, alloy_m)
    # Curved tuning-fork arms
    for side in (-1, 1):
        bx = 102 + side * 42
        rect(b, bx - 8, 34, 16, 84, alloy_d)
        rect(b, bx - 5, 38, 10, 78, alloy_m)
        rect(b, bx - 2, 24, 6, 18, alloy_h)
        line(b, bx, 30, 102 + side * 20, 18, alloy_m, 5)
        ellipse(b, 102 + side * 20, 18, 5, 5, cyan)

    # Shimmering portal field + vault doorway
    ellipse(b, 102, 74, 24, 32, vio)
    ellipse(b, 102, 74, 16, 24, cyan)
    ellipse(b, 102, 74, 8, 14, (240, 255, 255, 255))
    rect(b, 88, 102, 28, 32, (24, 28, 44, 255))
    rect(b, 93, 106, 18, 28, vio)
    outline_alpha(b)
    return b


def ext_fallout_bunker():
    """Earth-bermed pre-war concrete nuclear vault with heavy round gear-blast door ajar."""
    b = make_canvas(EW, EH)
    earth = (92, 80, 64, 255)
    conc_d = (72, 78, 82, 255)
    conc_m = (108, 116, 120, 255)
    steel = (84, 96, 108, 255)
    warm = (255, 214, 124, 255)
    rust = (164, 92, 58, 255)

    ellipse(b, 102, 104, 74, 36, earth)
    rect(b, 44, 68, 116, 66, conc_d)
    rect(b, 50, 72, 104, 60, conc_m)
    # Yellow/black hazard stripe header
    for x in range(54, 148, 12):
        rect(b, x, 74, 6, 5, (218, 174, 64, 255))
        rect(b, x + 6, 74, 6, 5, (38, 42, 46, 255))

    # Dark stairwell opening leaking warm incandescent bunker light
    rect(b, 68, 86, 44, 46, (24, 26, 30, 255))
    rect(b, 74, 92, 22, 40, warm)
    # Heavy circular gear door rolled to the right
    ellipse(b, 126, 108, 22, 22, steel)
    ellipse(b, 126, 108, 15, 15, conc_d)
    rect(b, 120, 106, 12, 4, rust)
    rect(b, 32, 132, 140, 5, conc_d)
    outline_alpha(b)
    return b


def ext_sunken_subway():
    """Tilted rusty green 'METRO' entrance descending into dark flooded underground station."""
    b = make_canvas(EW, EH)
    roof = (52, 98, 88, 255)
    roof_h = (82, 142, 126, 255)
    brick = (96, 88, 86, 255)
    dark = (18, 24, 32, 255)
    teal_glow = (98, 216, 206, 255)

    # Concrete parapet & tilted METRO canopy
    rect(b, 38, 84, 128, 50, brick)
    line(b, 34, 64, 168, 56, roof, 10)
    line(b, 36, 60, 166, 52, roof_h, 3)
    # Signboard
    rect(b, 68, 44, 68, 14, (28, 46, 44, 255))
    rect(b, 72, 48, 60, 6, teal_glow)

    # Descending steps into shadowy underground
    rect(b, 56, 88, 92, 46, dark)
    for step in range(5):
        rect(b, 60 + step * 4, 126 - step * 6, 84 - step * 8, 3, (68, 76, 84, 255))
    rect(b, 32, 132, 140, 5, (62, 66, 70, 255))
    outline_alpha(b)
    return b


def ext_observatory():
    """Cracked white observatory dome + giant radio dish aimed toward the eastern horizon."""
    b = make_canvas(EW, EH)
    wall_d = (112, 118, 128, 255)
    wall_h = (176, 184, 196, 255)
    steel = (74, 84, 98, 255)
    amber = (248, 194, 96, 255)

    # Dome building
    ellipse(b, 84, 82, 44, 36, wall_d)
    ellipse(b, 80, 78, 36, 28, wall_h)
    line(b, 78, 48, 92, 86, (32, 38, 50, 255), 5)  # Telescope slit
    rect(b, 40, 82, 88, 52, wall_d)
    rect(b, 46, 86, 76, 46, wall_h)

    # Radio telescope dish on right tower
    rect(b, 140, 88, 14, 46, steel)
    line(b, 124, 46, 174, 82, wall_h, 7)
    line(b, 148, 64, 164, 48, steel, 2)
    ellipse(b, 165, 47, 3, 3, (255, 96, 96, 255))

    # Glowing entry door
    rect(b, 72, 102, 24, 32, (28, 34, 46, 255))
    rect(b, 76, 106, 16, 28, amber)
    rect(b, 32, 132, 142, 5, steel)
    outline_alpha(b)
    return b


def ext_amusement_ruin():
    """Old-world amusement park archway & half-wheel frozen inside giant glowing violet crystals."""
    b = make_canvas(EW, EH)
    iron = (88, 72, 84, 255)
    arch = (186, 84, 88, 255)
    gold = (242, 204, 108, 255)
    crys_d = (104, 68, 168, 255)
    crys_h = (196, 152, 255, 255)

    # Broken Ferris wheel rim in background
    for deg in range(0, 181, 6):
        rad = math.radians(deg)
        x = 102 + math.cos(rad) * 56
        y = 96 - math.sin(rad) * 56
        rect(b, x - 2, y - 2, 4, 4, iron)
        if deg % 30 == 0:
            line(b, 102, 96, x, y, iron, 2)

    # Giant violet alien crystal cluster encasing right side
    line(b, 118, 130, 156, 42, crys_d, 16)
    line(b, 122, 128, 154, 46, crys_h, 7)
    line(b, 134, 130, 172, 72, crys_d, 12)

    # Park entrance gate
    rect(b, 52, 84, 14, 50, arch)
    rect(b, 118, 84, 14, 50, arch)
    rect(b, 48, 74, 88, 12, gold)
    rect(b, 70, 92, 44, 42, (24, 20, 36, 255))
    rect(b, 34, 132, 142, 5, (68, 62, 78, 255))
    outline_alpha(b)
    return b


# =====================================================================
# 8 DEEP 3D-PERSPECTIVE INTERIORS (256 x 160 opaque-backed scenes)
# =====================================================================
IW, IH = 256, 160
INK = (14, 16, 26, 255)


def room_3d(
    back=(34, 32, 56, 255),
    side=(24, 22, 42, 255),
    ceil=(18, 16, 34, 255),
    floor=(36, 34, 58, 255),
    seam=(52, 48, 80, 255),
    trim=(78, 74, 118, 255),
):
    """True 1-point perspective 3D interior room box with side walls, ceiling, floor & AO."""
    b = make_canvas(IW, IH, floor)
    # Back wall
    rect(b, 28, 18, 200, 80, back)
    # Ceiling trapezoid & rafters
    poly(b, [(0, 0), (256, 0), (228, 18), (28, 18)], ceil)
    # Left & right receding 3D side walls
    poly(b, [(0, 0), (28, 18), (28, 98), (0, 116)], side)
    poly(b, [(256, 0), (228, 18), (228, 98), (256, 116)], side)
    # Perspective ceiling beams converging toward (128, 56)
    for x in (40, 88, 168, 216):
        bx = 28 + int((x - 0) * 200 / 256)
        line(b, x, 0, bx, 18, seam, 2)
    # Ceiling cornice & side-wall corner seams
    rect(b, 28, 18, 200, 2, trim)
    line(b, 0, 0, 28, 18, INK, 2)
    line(b, 255, 0, 228, 18, INK, 2)
    rect(b, 27, 18, 2, 80, INK)
    rect(b, 227, 18, 2, 80, INK)
    # Baseboard & wall-floor ambient occlusion
    rect(b, 28, 94, 200, 4, INK)
    line(b, 0, 116, 28, 98, INK, 2)
    line(b, 255, 116, 228, 98, INK, 2)
    blend_rect(b, 28, 20, 200, 8, (0, 0, 0), 0.30)
    blend_rect(b, 28, 88, 200, 6, (0, 0, 0), 0.28)
    blend_rect(b, 0, 98, IW, 7, (0, 0, 0), 0.26)
    # Perspective floor grid (subtle low-contrast receding tile lines)
    for y_row in (110, 125, 143):
        rect(b, 0, y_row, IW, 1, seam)
    for fx in (-64, 16, 84, 128, 172, 240, 320):
        bx = max(28, min(228, int(128 + (fx - 128) * 0.36)))
        line(b, bx, 98, fx, 157, seam, 1)
    # Soft corner vignette for 3D depth
    blend_poly(b, [(0, 0), (48, 0), (28, 24), (0, 44)], (0, 0, 0), 0.28)
    blend_poly(b, [(256, 0), (208, 0), (228, 24), (256, 44)], (0, 0, 0), 0.28)
    # Keep bottom 2 scanlines clean solid floor colour for tall phone aspect extension
    rect(b, 0, IH - 2, IW, 2, floor)
    return b


def pillar_3d(b, x, top_y, bot_y, w, front_c, side_c, lit_c, toward_center=True):
    """3-face bevelled architectural column with cast shadow on floor."""
    # Cast shadow on floor
    skew = -10 if x < 128 else 10
    blend_poly(
        b,
        [(x, bot_y), (x + w, bot_y), (x + w + skew, bot_y + 10), (x + skew, bot_y + 10)],
        (6, 8, 16),
        0.42,
    )
    rect(b, x - 1, top_y - 1, w + 2, bot_y - top_y + 2, INK)
    if toward_center:
        # Side plane facing room center (lit!) + front plane
        if x < 128:
            rect(b, x, top_y, w - 4, bot_y - top_y, front_c)
            rect(b, x + w - 4, top_y, 4, bot_y - top_y, side_c)
            rect(b, x + w - 5, top_y, 2, bot_y - top_y, lit_c)
            rect(b, x, top_y, 2, bot_y - top_y, (max(0, front_c[0] - 14), max(0, front_c[1] - 14), max(0, front_c[2] - 14), 255))
        else:
            rect(b, x + 4, top_y, w - 4, bot_y - top_y, front_c)
            rect(b, x, top_y, 4, bot_y - top_y, side_c)
            rect(b, x + 3, top_y, 2, bot_y - top_y, lit_c)
            rect(b, x + w - 2, top_y, 2, bot_y - top_y, (max(0, front_c[0] - 14), max(0, front_c[1] - 14), max(0, front_c[2] - 14), 255))
    # Capital & plinth base
    rect(b, x - 2, top_y, w + 4, 3, side_c)
    rect(b, x - 2, bot_y - 3, w + 4, 4, INK)
    rect(b, x - 1, bot_y - 3, w + 2, 2, lit_c)


def int_alien_corridor():
    """Hexagonal bio-metallic alien spaceship corridor with 3D rib arches, stasis alcoves & star-map."""
    b = room_3d(
        back=(30, 28, 56, 255),
        side=(22, 20, 44, 255),
        ceil=(16, 15, 34, 255),
        floor=(30, 30, 54, 255),
        seam=(46, 46, 82, 255),
        trim=(84, 82, 138, 255),
    )
    cyan = (92, 240, 255, 255)
    vio = (194, 118, 255, 255)
    gold = (244, 198, 108, 255)

    # Recessed side-wall stasis alcoves with glowing cyan trim
    for side_dir in (-1, 1):
        ax = 10 if side_dir < 0 else 234
        poly(
            b,
            [(ax, 30), (ax + 12, 34 if side_dir < 0 else 30), (ax + 12, 90), (ax, 96)],
            (18, 28, 52, 255),
        )
        rect(b, ax + 3, 38, 6, 46, (52, 148, 178, 255))
        rect(b, ax + 5, 42, 2, 38, cyan)

    # 3D perspective octagonal ship rib arches (foreground + mid-ground)
    for rx, top_y, bot_y, rw in ((22, 10, 104, 14), (58, 18, 98, 12), (186, 18, 98, 12), (220, 10, 104, 14)):
        pillar_3d(b, rx, top_y, bot_y, rw, (48, 44, 84, 255), (74, 68, 124, 255), (122, 116, 182, 255))
        # Angled overhead rib brace
        cx_target = 96 if rx < 128 else 160
        line(b, rx + rw // 2, top_y, cx_target, 4, (64, 58, 108, 255), 4)
        line(b, rx + rw // 2, top_y + 1, cx_target, 5, (112, 104, 168, 255), 1)
        # Glowing energy node on rib
        rect(b, rx + 4, (top_y + bot_y) // 2, rw - 8, 3, cyan)

    # Deep recessed circular iris bulkhead airlock + 3D bevel ring
    ellipse(b, 128, 58, 38, 36, INK)
    ellipse(b, 128, 58, 35, 33, (62, 58, 108, 255))
    ellipse(b, 128, 57, 31, 29, (92, 88, 148, 255))
    ellipse(b, 128, 58, 25, 24, (20, 32, 56, 255))
    # Iris mechanical blades
    for angle in (30, 90, 150, 210, 270, 330):
        rad = math.radians(angle)
        line(b, 128, 58, 128 + math.cos(rad) * 24, 58 + math.sin(rad) * 23, (44, 58, 92, 255), 2)
    ellipse(b, 128, 58, 10, 10, vio)
    ellipse(b, 128, 58, 6, 6, cyan)
    ellipse(b, 128, 58, 3, 3, (238, 255, 255, 255))
    # Holographic star-chart projection floating before bulkhead
    for sx, sy, col in ((108, 48, cyan), (146, 46, gold), (116, 68, vio), (142, 66, cyan)):
        rect(b, sx, sy, 3, 3, col)
        line(b, 128, 58, sx + 1, sy + 1, (72, 148, 188, 255), 1)

    # Under-floor glowing plasma trench with perspective grating
    poly(b, [(106, 98), (150, 98), (186, 157), (70, 157)], (20, 26, 48, 255))
    line(b, 110, 98, 76, 157, cyan, 2)
    line(b, 146, 98, 180, 157, cyan, 2)
    for gy in range(104, 154, 8):
        t = (gy - 98) / 60.0
        gx0 = int(108 - t * 34)
        gx1 = int(148 + t * 34)
        blend_rect(b, gx0 + 4, gy, gx1 - gx0 - 8, 3, (88, 232, 255), 0.28)
        rect(b, gx0, gy + 4, gx1 - gx0, 2, (42, 44, 76, 255))

    # Volumetric cyan ceiling light cone & floor sheen
    blend_poly(b, [(104, 0), (152, 0), (188, 146), (68, 146)], (104, 236, 255), 0.10)
    blend_poly(b, [(96, 116), (160, 116), (176, 148), (80, 148)], (124, 244, 255), 0.12)
    rect(b, 0, IH - 2, IW, 2, (30, 30, 54, 255))
    return b


def int_alien_core():
    """Deepest alien ship anti-gravity reactor & cryo-stasis rotunda with volumetric energy core."""
    b = room_3d(
        back=(24, 22, 46, 255),
        side=(18, 16, 36, 255),
        ceil=(14, 12, 28, 255),
        floor=(26, 24, 46, 255),
        seam=(44, 40, 74, 255),
        trim=(88, 80, 142, 255),
    )
    cyan = (96, 242, 255, 255)
    gold = (255, 214, 112, 255)
    vio = (188, 108, 255, 255)

    # 4 3D bevelled cryo-capacitor pylons flanking the central core
    for x, top_y, w in ((30, 28, 24), (62, 34, 20), (174, 34, 20), (202, 28, 24)):
        pillar_3d(b, x, top_y, 99, w, (42, 48, 80, 255), (68, 78, 122, 255), (124, 148, 202, 255))
        rect(b, x + 4, top_y + 8, w - 8, 50, (26, 62, 84, 255))
        rect(b, x + 6, top_y + 11, w - 12, 44, (68, 186, 208, 255))
        rect(b, x + 7, top_y + 14, 4, 38, (196, 252, 255, 255))
        # Conduit cable feeding into central reactor dais
        line(b, x + w // 2, 98, 128 + (-22 if x < 128 else 22), 106, cyan, 2)

    # Upper & lower reactor emitter cones on ceiling and 3D stepped dais on floor
    poly(b, [(102, 0), (154, 0), (140, 24), (116, 24)], INK)
    poly(b, [(106, 0), (150, 0), (137, 22), (119, 22)], (68, 62, 116, 255))
    rect(b, 120, 21, 16, 3, cyan)

    # Vertical energy column linking ceiling emitter -> levitating core -> floor dais
    blend_rect(b, 112, 22, 32, 84, (118, 232, 255), 0.18)
    blend_rect(b, 120, 22, 16, 84, (224, 250, 255), 0.26)

    # Stepped 3D octagonal reactor pedestal + cast floor shadow
    blend_poly(b, [(82, 112), (174, 112), (186, 126), (70, 126)], (6, 8, 16), 0.48)
    poly(b, [(88, 112), (98, 102), (158, 102), (168, 112), (168, 117), (88, 117)], INK)
    poly(b, [(91, 111), (100, 104), (156, 104), (165, 111)], (88, 82, 142, 255))
    rect(b, 90, 111, 76, 5, (54, 48, 94, 255))
    rect(b, 106, 106, 44, 3, cyan)

    # Multi-ringed levitating golden-cyan anti-gravity sphere
    ellipse(b, 128, 60, 32, 30, vio)
    ellipse(b, 128, 60, 24, 23, (56, 148, 198, 255))
    ellipse(b, 128, 60, 17, 16, cyan)
    ellipse(b, 128, 59, 10, 10, gold)
    ellipse(b, 126, 57, 5, 5, (255, 252, 224, 255))
    # Tilted gyroscopic containment rings
    line(b, 88, 66, 168, 54, INK, 4)
    line(b, 89, 66, 167, 54, gold, 2)
    line(b, 94, 52, 162, 68, (152, 226, 255, 255), 2)

    # Radiant specular pool on polished chamber floor
    blend_poly(b, [(74, 116), (182, 116), (206, 152), (50, 152)], (96, 238, 255), 0.16)
    blend_poly(b, [(102, 117), (154, 117), (166, 142), (90, 142)], (255, 222, 138), 0.16)
    rect(b, 0, IH - 2, IW, 2, (26, 24, 46, 255))
    return b


def int_alien_sanctum():
    """3D obsidian alien temple hall with bevelled rune colonnade, stepped altar & volumetric skylight."""
    b = room_3d(
        back=(28, 24, 48, 255),
        side=(20, 17, 36, 255),
        ceil=(14, 12, 26, 255),
        floor=(30, 26, 50, 255),
        seam=(48, 42, 78, 255),
        trim=(92, 80, 144, 255),
    )
    cyan = (108, 246, 234, 255)
    crys_m = (198, 128, 255, 255)
    crys_h = (246, 220, 255, 255)
    gold = (244, 198, 104, 255)

    # Recessed gothic-alien pointed star-niche on back wall
    poly(b, [(96, 98), (96, 36), (128, 20), (160, 36), (160, 98)], INK)
    poly(b, [(99, 98), (99, 38), (128, 23), (157, 38), (157, 98)], (20, 18, 40, 255))
    line(b, 99, 38, 128, 23, gold, 2)
    line(b, 157, 38, 128, 23, (168, 134, 74, 255), 2)

    # Colonnade of 4 3D bevelled obsidian rune pillars (foreground taller/wider than mid-ground!)
    for x, top_y, bot_y, w in ((20, 8, 106, 18), (62, 18, 99, 15), (179, 18, 99, 15), (218, 8, 106, 18)):
        pillar_3d(b, x, top_y, bot_y, w, (44, 38, 72, 255), (68, 58, 108, 255), (114, 98, 168, 255))
        # Recessed glowing rune glyphs with subtle halo
        gx = x + (3 if x < 128 else 5)
        for ry in range(top_y + 12, bot_y - 12, 15):
            blend_rect(b, gx - 2, ry - 2, 9, 7, (96, 238, 228), 0.22)
            rect(b, gx, ry, 5, 3, cyan)
            px(b, gx + 1, ry + 1, (226, 255, 252, 255))

    # Volumetric skylight shaft streaming down from ceiling oculus onto altar
    rect(b, 108, 0, 40, 5, cyan)
    blend_poly(b, [(106, 0), (150, 0), (178, 122), (78, 122)], (168, 128, 255), 0.15)
    blend_poly(b, [(116, 0), (140, 0), (156, 120), (100, 120)], (228, 204, 255), 0.18)

    # 3D 2-stepped obsidian altar dais + shadow
    blend_poly(b, [(80, 113), (176, 113), (188, 125), (68, 125)], (6, 6, 14), 0.50)
    poly(b, [(86, 112), (96, 104), (160, 104), (170, 112), (170, 116), (86, 116)], INK)
    poly(b, [(89, 111), (98, 105), (158, 105), (167, 111)], (86, 74, 136, 255))
    rect(b, 88, 111, 80, 4, (52, 44, 88, 255))
    poly(b, [(102, 105), (108, 100), (148, 100), (154, 105)], (112, 98, 168, 255))
    rect(b, 108, 102, 40, 2, gold)

    # Multi-faceted 3D levitating octahedron crystal (4 distinct shaded facets, never a flat diamond!)
    poly(b, [(128, 39), (147, 62), (128, 87), (109, 62)], INK)
    poly(b, [(128, 42), (112, 62), (128, 62)], crys_h)              # Top-left bright facet
    poly(b, [(128, 42), (144, 62), (128, 62)], crys_m)              # Top-right mid facet
    poly(b, [(128, 84), (112, 62), (128, 62)], (162, 98, 232, 255)) # Bottom-left facet
    poly(b, [(128, 84), (144, 62), (128, 62)], (112, 62, 178, 255)) # Bottom-right shadow facet
    line(b, 112, 62, 144, 62, (255, 245, 255, 255), 1)
    line(b, 128, 42, 128, 84, (242, 212, 255, 255), 1)
    # Orbiting mini crystal shards
    for ox, oy in ((100, 56), (156, 58)):
        poly(b, [(ox, oy - 5), (ox + 4, oy), (ox, oy + 5), (ox - 4, oy)], cyan)

    # Mirror crystal reflection on polished temple floor
    blend_poly(b, [(90, 116), (166, 116), (180, 150), (76, 150)], (198, 138, 255), 0.16)
    blend_poly(b, [(114, 120), (142, 120), (148, 144), (108, 144)], (245, 220, 255), 0.18)
    rect(b, 0, IH - 2, IW, 2, (30, 26, 50, 255))
    return b


def int_bio_chamber():
    """3D geodesic xenobiology conservatory with glass specimen vats, glowing mother-tree & nutrient canal."""
    b = room_3d(
        back=(20, 38, 44, 255),
        side=(15, 28, 34, 255),
        ceil=(12, 24, 30, 255),
        floor=(22, 40, 44, 255),
        seam=(36, 64, 68, 255),
        trim=(68, 118, 118, 255),
    )
    teal = (92, 238, 206, 255)
    spore = (242, 124, 218, 255)
    vine = (56, 148, 108, 255)

    # Geodesic glass dome ribs along upper wall & ceiling
    for x in (44, 76, 108, 148, 180, 212):
        line(b, x, 18, 128 + (x - 128) // 2, 0, (54, 96, 102, 255), 2)
        line(b, x, 18, x, 96, (34, 62, 68, 255), 1)

    # 3D cylindrical glass specimen tanks on left & right with caps, shadows & specular glass highlights
    for x in (26, 194):
        blend_poly(b, [(x - 2, 102), (x + 36, 102), (x + 40, 112), (x - 6, 112)], (6, 12, 16), 0.45)
        rect(b, x, 26, 34, 76, INK)
        rect(b, x + 3, 33, 28, 61, (38, 104, 106, 255))
        rect(b, x + 6, 35, 20, 57, (72, 192, 174, 255))
        rect(b, x + 7, 37, 4, 52, (196, 255, 242, 255))  # 3D glass cylinder highlight
        rect(b, x + 2, 27, 30, 6, (76, 102, 108, 255))
        rect(b, x + 2, 94, 30, 7, (58, 82, 88, 255))
        # Floating alien embryo / jellyfish inside vat
        ellipse(b, x + 17, 62, 7, 10, spore)
        ellipse(b, x + 16, 59, 4, 5, (255, 212, 246, 255))
        for tx in (-3, 0, 3):
            line(b, x + 17 + tx, 71, x + 16 + tx, 82, (186, 92, 178, 255), 1)

    # Sunken glowing nutrient spring pool at base of mother-flora
    poly(b, [(78, 108), (92, 99), (164, 99), (178, 108), (172, 122), (84, 122)], INK)
    poly(b, [(82, 108), (94, 101), (162, 101), (174, 108), (169, 119), (87, 119)], (36, 118, 122, 255))
    poly(b, [(92, 108), (102, 103), (154, 103), (164, 108), (158, 116), (98, 116)], teal)

    # Twisted 3D bioluminescent mother-tree trunk, roots & multi-tier glowing canopy
    for rx, ry in ((106, 110), (150, 110), (116, 114), (140, 114)):
        line(b, 128, 92, rx, ry, (42, 112, 86, 255), 3)
    line(b, 128, 106, 124, 46, (38, 102, 78, 255), 9)
    line(b, 126, 104, 123, 46, vine, 5)
    line(b, 124, 102, 122, 48, (118, 216, 172, 255), 2)
    ellipse(b, 128, 42, 50, 19, (36, 124, 118, 255))
    ellipse(b, 128, 39, 40, 14, (74, 212, 188, 255))
    ellipse(b, 126, 36, 24, 9, (194, 255, 236, 255))
    # Hanging magenta spore lanterns casting warm-pink & cyan light pools
    for sx, sy in ((88, 54), (168, 52), (104, 68), (152, 66)):
        line(b, sx, 44, sx, sy, vine, 1)
        ellipse(b, sx, sy, 6, 5, spore)
        ellipse(b, sx - 1, sy - 1, 3, 2, (255, 224, 248, 255))

    blend_poly(b, [(86, 40), (170, 40), (196, 148), (60, 148)], (92, 238, 206), 0.13)
    blend_poly(b, [(82, 120), (174, 120), (190, 150), (66, 150)], (242, 124, 218), 0.10)
    rect(b, 0, IH - 2, IW, 2, (22, 40, 44, 255))
    return b


def int_bunker_vault():
    """3D reinforced pre-war fallout bunker command room with steel blast door, war-map & CRT consoles."""
    b = room_3d(
        back=(48, 54, 60, 255),
        side=(36, 42, 48, 255),
        ceil=(28, 32, 38, 255),
        floor=(44, 48, 52, 255),
        seam=(58, 64, 70, 255),
        trim=(88, 96, 104, 255),
    )
    amber = (255, 204, 106, 255)
    crt = (112, 244, 158, 255)
    hazard = (218, 172, 58, 255)

    # Heavy concrete ceiling girders & ventilation ducts on left side wall
    for gy in (4, 11):
        rect(b, 12, gy, 232, 3, (40, 46, 52, 255))
        rect(b, 16, gy + 2, 224, 1, (70, 78, 86, 255))
    line(b, 0, 34, 28, 44, (68, 76, 82, 255), 5)
    line(b, 0, 32, 28, 42, (104, 112, 118, 255), 2)

    # Hazard stripe dado rail along back wall
    rect(b, 28, 86, 200, 5, INK)
    for hx in range(30, 224, 12):
        rect(b, hx, 87, 6, 3, hazard)

    # 3D reel-to-reel mainframe & CRT cabinets on left & right with floor shadows
    for x in (30, 62, 166, 198):
        pillar_3d(b, x, 30, 98, 28, (64, 72, 80, 255), (86, 96, 106, 255), (126, 138, 148, 255))
        # Magnetic tape reels
        ellipse(b, x + 9, 43, 5, 5, INK)
        ellipse(b, x + 9, 43, 4, 4, (192, 200, 206, 255))
        ellipse(b, x + 19, 43, 5, 5, INK)
        ellipse(b, x + 19, 43, 4, 4, (192, 200, 206, 255))
        # Recessed green CRT screen + angled control keyboard ledge
        rect(b, x + 4, 55, 20, 14, INK)
        rect(b, x + 6, 57, 16, 10, (28, 86, 56, 255))
        rect(b, x + 7, 58, 12, 2, crt)
        rect(b, x + 7, 62, 9, 1, crt)
        poly(b, [(x + 2, 72), (x + 26, 72), (x + 28, 77), (x, 77)], (102, 112, 120, 255))

    # Central tactical world-map display + circular steel vault safe below
    rect(b, 94, 24, 68, 40, INK)
    rect(b, 97, 27, 62, 34, (20, 46, 56, 255))
    # Map grid & trajectory arc toward the East
    for mx in range(105, 155, 12):
        rect(b, mx, 28, 1, 32, (32, 72, 84, 255))
    line(b, 102, 50, 128, 36, amber, 2)
    line(b, 128, 36, 152, 42, (255, 112, 96, 255), 2)
    rect(b, 150, 40, 4, 4, amber)

    # 3D command desk & vault door base
    blend_poly(b, [(92, 98), (164, 98), (172, 108), (84, 108)], (8, 10, 14), 0.46)
    poly(b, [(96, 72), (160, 72), (164, 78), (164, 98), (92, 98), (92, 78)], INK)
    poly(b, [(97, 73), (159, 73), (162, 77), (94, 77)], (112, 120, 128, 255))
    rect(b, 94, 78, 68, 19, (74, 82, 90, 255))
    ellipse(b, 128, 87, 8, 8, (138, 148, 156, 255))
    ellipse(b, 128, 87, 4, 4, hazard)

    # Twin hanging caged incandescent bunker lamps & warm volumetric light cones
    for lx in (76, 180):
        rect(b, lx - 1, 0, 2, 16, INK)
        poly(b, [(lx - 8, 16), (lx + 8, 16), (lx + 11, 21), (lx - 11, 21)], (88, 94, 100, 255))
        rect(b, lx - 4, 21, 8, 3, (255, 238, 176, 255))
        blend_poly(b, [(lx - 8, 22), (lx + 8, 22), (lx + 42, 146), (lx - 42, 146)], (255, 208, 118), 0.13)
    blend_rect(b, 36, 99, 184, 14, (112, 244, 158), 0.08)
    rect(b, 0, IH - 2, IW, 2, (44, 48, 52, 255))
    return b


def int_subway_tunnel():
    """3D underground metro station with tiled colonnade, stranded train & flooded track mirror reflection."""
    b = make_canvas(IW, IH, (38, 44, 50, 255))
    # Vaulted concrete tunnel ceiling with 3D ribs
    rect(b, 0, 0, IW, 92, (26, 32, 40, 255))
    poly(b, [(0, 0), (256, 0), (236, 22), (20, 22)], (18, 22, 30, 255))
    for rx in (24, 76, 128, 180, 232):
        line(b, rx, 0, rx, 22, (42, 50, 60, 255), 4)
        line(b, rx + 1, 0, rx + 1, 22, (64, 74, 86, 255), 1)

    # Tiled back station wall + green ceramic stripe
    rect(b, 16, 22, 224, 46, (48, 60, 68, 255))
    rect(b, 16, 36, 224, 6, (46, 108, 96, 255))
    rect(b, 16, 36, 224, 1, (92, 176, 158, 255))
    for tx in range(24, 236, 16):
        rect(b, tx, 22, 1, 46, (38, 48, 56, 255))

    # Stranded 3D stainless-steel metro railcar in background track bay
    rect(b, 26, 40, 204, 46, INK)
    rect(b, 28, 42, 200, 42, (98, 110, 124, 255))
    rect(b, 28, 42, 200, 4, (148, 162, 176, 255))  # Curved roof specular highlight
    rect(b, 28, 64, 200, 5, (198, 78, 74, 255))    # Classic red transit stripe
    for wx in (38, 68, 100, 134, 166, 196):
        lit = wx in (100, 134)
        rect(b, wx, 48, 22, 14, INK)
        rect(b, wx + 2, 50, 18, 10, (228, 202, 126, 255) if lit else (34, 54, 66, 255))
        if lit:
            rect(b, wx + 3, 51, 6, 8, (255, 242, 192, 255))
    # Headlight at right front of car
    rect(b, 220, 68, 5, 5, (255, 232, 158, 255))

    # Flooded sunken rail trench (y=84..106) with mirror reflections of lit train windows!
    rect(b, 0, 84, IW, 22, (16, 28, 38, 255))
    for wx in (100, 134):
        blend_rect(b, wx + 2, 86, 18, 16, (238, 208, 128), 0.34)
        for ry in (88, 93, 98):
            rect(b, wx + 4, ry, 14, 1, (255, 236, 176, 255))
    for rx in (24, 92, 176):
        rect(b, rx, 92, 24, 1, (68, 112, 132, 255))

    # Foreground passenger platform (y=106..160) where explorer walks! Yellow tactile safety edge at top!
    rect(b, 0, 104, IW, 4, INK)
    rect(b, 0, 106, IW, 54, (54, 60, 68, 255))
    for sx in range(0, IW, 16):
        rect(b, sx, 106, 10, 3, (226, 188, 68, 255))
        rect(b, sx + 10, 106, 6, 3, (148, 122, 46, 255))
    # Perspective platform tile seams & 3D support columns on extreme left/right
    for fx in (-40, 36, 128, 220, 296):
        bx = max(8, min(248, int(128 + (fx - 128) * 0.65)))
        line(b, bx, 109, fx, 157, (42, 48, 56, 255), 1)
    rect(b, 0, 126, IW, 1, (44, 50, 58, 255))
    rect(b, 0, 144, IW, 1, (44, 50, 58, 255))
    pillar_3d(b, 8, 6, 112, 16, (58, 68, 76, 255), (84, 96, 106, 255), (124, 138, 148, 255))
    pillar_3d(b, 232, 6, 112, 16, (58, 68, 76, 255), (84, 96, 106, 255), (124, 138, 148, 255))

    # Overhead cold fluorescent tube + emergency EXIT sign glow
    rect(b, 92, 14, 72, 4, INK)
    rect(b, 95, 15, 66, 2, (198, 242, 238, 255))
    blend_poly(b, [(94, 17), (162, 17), (196, 148), (60, 148)], (164, 234, 232), 0.11)
    rect(b, 0, IH - 2, IW, 2, (54, 60, 68, 255))
    return b


def int_observatory_hall():
    """3D vaulted astronomical dome with giant brass-steel equatorial telescope, starlight slit & mainframes."""
    b = room_3d(
        back=(34, 40, 54, 255),
        side=(26, 30, 42, 255),
        ceil=(18, 22, 34, 255),
        floor=(38, 42, 52, 255),
        seam=(52, 58, 72, 255),
        trim=(88, 98, 118, 255),
    )
    brass = (218, 174, 88, 255)
    brass_h = (252, 224, 148, 255)
    star_c = (182, 224, 255, 255)

    # Curved geodesic dome ribs & open night-sky observation slit revealing stars!
    poly(b, [(106, 0), (164, 0), (150, 56), (118, 56)], (10, 16, 32, 255))
    for sx, sy in ((124, 10), (146, 16), (132, 28), (142, 40), (122, 44)):
        rect(b, sx, sy, 2, 2, (240, 248, 255, 255) if sx % 4 == 0 else star_c)
    for rx in (48, 84, 172, 208):
        line(b, rx, 96, 128 + (rx - 128) // 3, 0, (62, 72, 92, 255), 3)

    # Mezzanine catwalk railing across back wall
    rect(b, 28, 62, 200, 3, (78, 88, 106, 255))
    rect(b, 28, 54, 200, 1, (108, 120, 142, 255))
    for rx in range(34, 224, 14):
        rect(b, rx, 54, 1, 8, (78, 88, 106, 255))

    # Side-wall star-chart decode banks & glowing green oscilloscope
    for x in (30, 198):
        pillar_3d(b, x, 64, 99, 28, (54, 62, 76, 255), (76, 86, 104, 255), (118, 132, 154, 255))
        rect(b, x + 4, 70, 20, 12, (18, 44, 48, 255))
        line(b, x + 6, 78, x + 22, 73, (116, 244, 196, 255), 1)

    # Giant 3D equatorial refractor telescope on central pier aiming through the open dome slit!
    blend_poly(b, [(96, 104), (160, 104), (170, 116), (86, 116)], (8, 10, 18), 0.48)
    poly(b, [(106, 104), (114, 68), (142, 68), (150, 104)], INK)
    poly(b, [(110, 103), (117, 70), (139, 70), (146, 103)], (74, 84, 102, 255))
    rect(b, 112, 72, 5, 30, (118, 132, 154, 255))
    # Brass counterweight & angled main optical tube
    line(b, 104, 78, 152, 20, INK, 14)
    line(b, 105, 77, 151, 21, (164, 176, 196, 255), 10)
    line(b, 103, 75, 149, 19, (226, 236, 248, 255), 3)
    # Brass lens rings & mount gear
    line(b, 145, 25, 154, 32, brass, 4)
    ellipse(b, 126, 62, 10, 10, brass)
    ellipse(b, 125, 61, 6, 6, brass_h)

    # Diagonal silver-blue starlight shaft streaming from dome slit to floor!
    blend_poly(b, [(110, 0), (162, 0), (134, 148), (68, 148)], (168, 214, 255), 0.15)
    blend_poly(b, [(74, 116), (138, 116), (148, 146), (62, 146)], (188, 228, 255), 0.14)
    rect(b, 0, IH - 2, IW, 2, (38, 42, 52, 255))
    return b


def int_crystal_palace():
    """蒼穹封存樂園 dedicated 3D interior: grand carousel/mirror pavilion encased in glowing violet-cyan crystals!"""
    b = room_3d(
        back=(36, 28, 58, 255),
        side=(26, 20, 44, 255),
        ceil=(18, 14, 34, 255),
        floor=(34, 28, 54, 255),
        seam=(56, 46, 86, 255),
        trim=(122, 98, 168, 255),
    )
    gold = (246, 202, 108, 255)
    crimson = (176, 72, 98, 255)
    crys_d = (98, 56, 168, 255)
    crys_m = (178, 118, 252, 255)
    crys_h = (238, 208, 255, 255)
    cyan = (108, 244, 242, 255)

    # Perspective harlequin diamond-tile carnival floor (subtle 2-tone tiles)
    for row_idx, y0 in enumerate((100, 112, 126, 142)):
        y1 = (112, 126, 142, 157)[row_idx]
        for col_idx in range(-2, 10):
            if (row_idx + col_idx) % 2 == 0:
                t0 = (y0 - 98) / 60.0
                t1 = (y1 - 98) / 60.0
                x_a0 = int(128 + (col_idx * 32 - 128) * (0.42 + 0.58 * t0))
                x_b0 = int(128 + ((col_idx + 1) * 32 - 128) * (0.42 + 0.58 * t0))
                x_a1 = int(128 + (col_idx * 32 - 128) * (0.42 + 0.58 * t1))
                x_b1 = int(128 + ((col_idx + 1) * 32 - 128) * (0.42 + 0.58 * t1))
                poly(b, [(x_a0, y0), (x_b0, y0), (x_b1, y1), (x_a1, y1)], (44, 36, 68, 255))

    # Ornate vintage carnival pavilion arches & scalloped canopy along back wall
    for ax in (36, 94, 152):
        rect(b, ax, 26, 50, 72, INK)
        rect(b, ax + 3, 30, 44, 68, (24, 22, 46, 255))
        # Mirror-palace reflection panes inside arch
        poly(b, [(ax + 5, 32), (ax + 24, 32), (ax + 8, 72), (ax + 5, 72)], (48, 56, 92, 255))
        # Red-and-gold carnival awning scallops
        for sc in range(0, 44, 11):
            rect(b, ax + 3 + sc, 28, 6, 7, crimson)
            rect(b, ax + 9 + sc, 28, 5, 7, gold)
        rect(b, ax + 2, 26, 46, 2, gold)

    # 3D gilded carousel pavilion columns + warm string bulbs
    for px_x in (32, 90, 148, 204):
        pillar_3d(b, px_x, 22, 100, 10, (92, 68, 108, 255), (146, 112, 152, 255), gold)
    for bx in range(44, 212, 18):
        by = 22 + int(abs((bx % 36) - 18) * 0.25)
        rect(b, bx, by, 3, 3, (255, 232, 156, 255) if bx % 36 == 0 else cyan)

    # Centerpiece: Frozen golden carousel dais half-encased in giant 3D faceted violet-cyan crystals!
    blend_poly(b, [(76, 108), (184, 108), (196, 122), (64, 122)], (8, 6, 18), 0.50)
    poly(b, [(86, 108), (96, 99), (160, 99), (170, 108), (170, 113), (86, 113)], INK)
    poly(b, [(89, 107), (98, 101), (158, 101), (167, 107)], crimson)
    rect(b, 88, 108, 80, 4, gold)
    # Carousel brass pole
    rect(b, 118, 42, 4, 60, gold)
    rect(b, 119, 42, 1, 60, (255, 244, 196, 255))

    # Dramatic 3D multi-faceted crystal cluster erupting around centerpiece & right pillar!
    crystals = [
        # (tip_x, tip_y, base_cx, base_y, half_w, left_col, right_col)
        (140, 28, 134, 106, 14, crys_h, crys_m),
        (158, 40, 150, 107, 12, crys_m, crys_d),
        (114, 48, 118, 106, 10, (176, 250, 252, 255), (76, 186, 208, 255)),
        (196, 52, 190, 104, 11, crys_h, crys_d),
        (56, 62, 60, 103, 9, crys_m, crys_d),
    ]
    for tx, ty, bcx, by, hw, col_l, col_r in crystals:
        poly(b, [(tx, ty - 2), (bcx + hw + 2, by + 1), (bcx - hw - 2, by + 1)], INK)
        poly(b, [(tx, ty), (bcx, by), (bcx - hw, by)], col_l)
        poly(b, [(tx, ty), (bcx + hw, by), (bcx, by)], col_r)
        line(b, tx, ty, bcx, by, (255, 248, 255, 255), 1)

    # Diagonal skylight beam through shattered glass roof + glowing crystal reflection on floor
    blend_poly(b, [(96, 0), (146, 0), (186, 148), (82, 148)], (214, 168, 255), 0.15)
    blend_poly(b, [(108, 0), (132, 0), (162, 144), (104, 144)], (255, 232, 210), 0.12)
    blend_poly(b, [(86, 114), (176, 114), (192, 150), (70, 150)], (188, 128, 255), 0.18)
    rect(b, 0, IH - 2, IW, 2, (34, 28, 54, 255))
    return b


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    exteriors = {
        "ext_crashed_ark.png": ext_crashed_ark,
        "ext_alien_citadel.png": ext_alien_citadel,
        "ext_bio_spire.png": ext_bio_spire,
        "ext_warp_relay.png": ext_warp_relay,
        "ext_fallout_bunker.png": ext_fallout_bunker,
        "ext_sunken_subway.png": ext_sunken_subway,
        "ext_observatory.png": ext_observatory,
        "ext_amusement_ruin.png": ext_amusement_ruin,
    }
    interiors = {
        "int_alien_corridor.png": int_alien_corridor,
        "int_alien_core.png": int_alien_core,
        "int_alien_sanctum.png": int_alien_sanctum,
        "int_bio_chamber.png": int_bio_chamber,
        "int_bunker_vault.png": int_bunker_vault,
        "int_subway_tunnel.png": int_subway_tunnel,
        "int_observatory_hall.png": int_observatory_hall,
        "int_crystal_palace.png": int_crystal_palace,
    }
    for name, fn in {**exteriors, **interiors}.items():
        save_png(OUT_DIR / name, fn())
        print(f"Wrote {OUT_DIR / name}")


if __name__ == "__main__":
    main()
