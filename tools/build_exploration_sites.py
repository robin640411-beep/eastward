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
# 6 DEEP INTERIORS (256 x 160 opaque-backed scenes matching pixel-interiors.png)
# =====================================================================
IW, IH = 256, 160


def int_alien_corridor():
    """Ribbed bio-metallic alien spaceship corridor with holographic star-map & glowing floor strips."""
    b = make_canvas(IW, IH, (20, 18, 36, 255))
    rib_d = (36, 32, 64, 255)
    rib_h = (68, 60, 112, 255)
    floor_c = (28, 26, 48, 255)
    cyan = (88, 234, 255, 255)
    vio = (188, 108, 255, 255)

    rect(b, 0, 112, IW, 48, floor_c)
    # Ribbed alien arches along corridor
    for x in (16, 56, 184, 224):
        rect(b, x, 8, 16, 106, rib_d)
        rect(b, x + 3, 12, 6, 100, rib_h)
        line(b, x + 8, 12, 128, 2, rib_d, 4)

    # Central iris bulkhead door + holographic star map
    ellipse(b, 128, 66, 36, 36, rib_h)
    ellipse(b, 128, 66, 26, 26, (26, 46, 68, 255))
    ellipse(b, 128, 66, 10, 10, cyan)
    # Floating star-chart dots
    for sx, sy in ((114, 56), (138, 52), (124, 76), (142, 70)):
        rect(b, sx, sy, 3, 3, vio)

    # Glowing floor guide strips
    line(b, 88, 114, 42, 158, cyan, 2)
    line(b, 168, 114, 214, 158, cyan, 2)
    rect(b, 0, 112, IW, 2, vio)
    return b


def int_alien_core():
    """Deepest alien ship reactor & cryo-pod chamber with levitating amber-cyan energy sphere."""
    b = make_canvas(IW, IH, (16, 14, 30, 255))
    rect(b, 0, 114, IW, 46, (26, 22, 44, 255))
    # Cryo-stasis pods on left & right walls
    for x in (22, 54, 178, 210):
        rect(b, x, 38, 24, 74, (44, 52, 82, 255))
        rect(b, x + 3, 44, 18, 56, (62, 158, 176, 255))
        rect(b, x + 6, 50, 5, 44, (176, 248, 255, 255))

    # Central levitating reactor sphere + containment rings
    ellipse(b, 128, 62, 30, 30, (92, 56, 168, 255))
    ellipse(b, 128, 62, 20, 20, (96, 238, 255, 255))
    ellipse(b, 128, 62, 11, 11, (255, 224, 132, 255))
    rect(b, 92, 60, 72, 4, (218, 172, 92, 255))
    rect(b, 112, 104, 32, 10, (74, 66, 118, 255))
    rect(b, 0, 114, IW, 2, (96, 238, 255, 255))
    return b


def int_alien_sanctum():
    """Obsidian geometric alien temple chamber with floating crystal monoliths & light beam."""
    b = make_canvas(IW, IH, (18, 16, 32, 255))
    rect(b, 0, 116, IW, 44, (30, 26, 48, 255))
    # Vertical light shaft from ceiling
    rect(b, 108, 0, 40, 116, (42, 36, 76, 255))
    rect(b, 118, 0, 20, 116, (76, 64, 132, 255))
    # Carved rune pillars
    for x in (28, 68, 172, 212):
        rect(b, x, 14, 16, 102, (46, 40, 72, 255))
        for ry in range(26, 104, 16):
            rect(b, x + 5, ry, 6, 4, (112, 244, 232, 255))
    # Floating crystal altar
    for dy in range(-18, 19):
        w = 18 - abs(dy)
        rect(b, 128 - w, 68 + dy, w * 2, 1, (224, 152, 255, 255) if abs(dy) > 6 else (255, 238, 255, 255))
    rect(b, 96, 108, 64, 8, (88, 76, 136, 255))
    return b


def int_bio_chamber():
    """Alien xenobiology incubation conservatory with glowing spore trees & specimen tanks."""
    b = make_canvas(IW, IH, (16, 28, 32, 255))
    rect(b, 0, 114, IW, 46, (24, 42, 44, 255))
    # Specimen cylinders
    for x in (28, 196):
        rect(b, x, 28, 32, 86, (44, 88, 92, 255))
        rect(b, x + 4, 34, 24, 72, (88, 212, 186, 255))
        ellipse(b, x + 16, 70, 7, 12, (232, 116, 208, 255))
    # Central bioluminescent mother-flora canopy
    line(b, 128, 114, 128, 48, (68, 156, 118, 255), 8)
    ellipse(b, 128, 44, 46, 18, (64, 186, 164, 255))
    ellipse(b, 128, 40, 30, 11, (176, 255, 228, 255))
    for sx, sy in ((92, 62), (164, 58), (108, 82), (150, 78)):
        ellipse(b, sx, sy, 5, 4, (244, 138, 224, 255))
    return b


def int_bunker_vault():
    """Pre-war underground command & radio bunker with reel-to-reel tape banks & green CRT monitors."""
    b = make_canvas(IW, IH, (30, 34, 38, 255))
    rect(b, 0, 114, IW, 46, (44, 48, 52, 255))
    # Concrete ceiling beams
    rect(b, 0, 0, IW, 16, (52, 58, 62, 255))
    # Server / tape reel cabinets
    for x in (20, 56, 172, 208):
        rect(b, x, 32, 28, 82, (62, 70, 76, 255))
        ellipse(b, x + 9, 46, 5, 5, (186, 194, 198, 255))
        ellipse(b, x + 19, 46, 5, 5, (186, 194, 198, 255))
        rect(b, x + 4, 62, 20, 14, (42, 128, 86, 255))
        rect(b, x + 6, 64, 16, 10, (118, 242, 164, 255))
    # Central world-map board & heavy vault safe
    rect(b, 94, 30, 68, 42, (24, 54, 62, 255))
    line(b, 100, 56, 154, 42, (248, 196, 98, 255), 2)
    rect(b, 100, 80, 56, 34, (78, 86, 94, 255))
    return b


def int_subway_tunnel():
    """Flooded subterranean metro platform with stranded silent railcar & dim emergency signs."""
    b = make_canvas(IW, IH, (20, 24, 32, 255))
    # Tiled station wall + arched tunnel
    rect(b, 0, 20, IW, 76, (42, 52, 60, 255))
    for x in range(0, IW, 32):
        rect(b, x, 20, 1, 76, (32, 40, 48, 255))
    # Stranded subway car in background
    rect(b, 28, 46, 200, 48, (86, 98, 112, 255))
    rect(b, 28, 68, 200, 5, (196, 82, 78, 255))
    for wx in (44, 78, 116, 154, 188):
        rect(b, wx, 52, 22, 14, (36, 62, 74, 255) if wx != 116 else (218, 196, 128, 255))
    # Platform edge + flooded track reflection
    rect(b, 0, 96, IW, 22, (66, 72, 78, 255))
    rect(b, 0, 96, IW, 3, (214, 182, 76, 255))
    rect(b, 0, 118, IW, 42, (22, 38, 48, 255))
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
    }
    for name, fn in {**exteriors, **interiors}.items():
        save_png(OUT_DIR / name, fn())
        print(f"Wrote {OUT_DIR / name}")


if __name__ == "__main__":
    main()
