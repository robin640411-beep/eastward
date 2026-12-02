#!/usr/bin/env python3
"""Generate crisp 16-bit pixel-art PNGs (160x72 RGBA) for 5 alien highway vehicles & low-altitude UFOs."""
import struct
import zlib
from pathlib import Path

W, H = 160, 72
OUT_DIR = Path(__file__).resolve().parents[1] / "dist/assets/alien-craft"


def make_canvas(w=W, h=H):
    return [[(0, 0, 0, 0) for _ in range(w)] for _ in range(h)]


def px(buf, x, y, c):
    if 0 <= x < W and 0 <= y < H:
        buf[y][x] = c


def rect(buf, x, y, w, h, c):
    for yy in range(int(y), int(y + h)):
        for xx in range(int(x), int(x + w)):
            px(buf, xx, yy, c)


def ellipse(buf, cx, cy, rx, ry, c):
    for yy in range(int(cy - ry - 1), int(cy + ry + 2)):
        for xx in range(int(cx - rx - 1), int(cx + rx + 2)):
            if rx > 0 and ry > 0:
                d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
                if d <= 1.0:
                    px(buf, xx, yy, c)


def line(buf, x0, y0, x1, y1, c, thick=1):
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(steps + 1):
        x = round(x0 + (x1 - x0) * i / steps)
        y = round(y0 + (y1 - y0) * i / steps)
        rect(buf, x - thick // 2, y - thick // 2, thick, thick, c)


def outline(buf, color=(18, 14, 28, 255)):
    copy = [row[:] for row in buf]
    for y in range(H):
        for x in range(W):
            if copy[y][x][3] == 0:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and copy[ny][nx][3] > 200:
                        buf[y][x] = color
                        break


def save_png(path: Path, buf):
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

    ihdr = struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def build_alien_skiff():
    """Sleek violet-obsidian hover skiff facing left/forward on highway with cyan anti-grav pads & twin plasma prongs."""
    b = make_canvas()
    hull_dark = (44, 34, 68, 255)
    hull_mid = (74, 56, 112, 255)
    hull_hi = (118, 92, 168, 255)
    gold = (224, 178, 92, 255)
    cyan = (96, 236, 255, 255)
    cyan_soft = (64, 180, 220, 180)
    plasma = (232, 110, 255, 255)

    # Anti-grav glow underneath
    ellipse(b, 56, 56, 22, 4, cyan_soft)
    ellipse(b, 112, 56, 22, 4, cyan_soft)

    # Twin forward prongs (facing left toward player or highway lane) & swept fuselage
    rect(b, 18, 38, 36, 5, hull_mid)
    rect(b, 22, 45, 32, 4, hull_dark)
    ellipse(b, 86, 40, 48, 11, hull_dark)
    ellipse(b, 88, 38, 44, 9, hull_mid)
    ellipse(b, 92, 35, 32, 5, hull_hi)

    # Alien pilot canopy (glowing amber-green visor dome)
    ellipse(b, 84, 30, 18, 7, (38, 82, 96, 255))
    ellipse(b, 82, 29, 13, 4, (116, 235, 212, 255))
    rect(b, 76, 27, 6, 2, (230, 255, 250, 255))

    # Rear swept stabilizer fin + thruster flame
    line(b, 118, 34, 140, 20, hull_mid, 5)
    line(b, 122, 34, 142, 22, hull_hi, 2)
    rect(b, 134, 36, 12, 6, gold)
    ellipse(b, 148, 39, 7, 3, cyan)

    # Gold alien trim & plasma emitter tips
    rect(b, 52, 39, 58, 2, gold)
    ellipse(b, 16, 40, 4, 3, plasma)
    ellipse(b, 20, 47, 3, 2, plasma)
    # Hover rings
    rect(b, 44, 50, 24, 3, cyan)
    rect(b, 100, 50, 24, 3, cyan)
    outline(b)
    return b


def build_alien_ufo():
    """Classic sinister 16-bit flying saucer with glowing green dome, rotating rim lights & underside tractor emitter."""
    b = make_canvas()
    saucer_dark = (54, 62, 78, 255)
    saucer_mid = (92, 104, 128, 255)
    saucer_hi = (150, 168, 196, 255)
    dome_dark = (42, 126, 108, 255)
    dome_mid = (84, 214, 168, 255)
    dome_hi = (196, 255, 232, 255)
    amber = (255, 202, 88, 255)
    magenta = (238, 108, 245, 255)

    # Top translucent alien glass dome
    ellipse(b, 80, 24, 26, 13, dome_dark)
    ellipse(b, 79, 23, 22, 10, dome_mid)
    ellipse(b, 73, 19, 8, 4, dome_hi)
    # Little alien silhouette inside dome!
    ellipse(b, 81, 23, 5, 5, (28, 54, 48, 255))
    rect(b, 78, 22, 2, 2, (240, 255, 160, 255))
    rect(b, 82, 22, 2, 2, (240, 255, 160, 255))

    # Main metallic disc body
    ellipse(b, 80, 36, 62, 11, saucer_dark)
    ellipse(b, 80, 34, 58, 9, saucer_mid)
    ellipse(b, 78, 31, 44, 5, saucer_hi)

    # Underside tractor-beam core
    ellipse(b, 80, 45, 24, 6, (40, 34, 64, 255))
    ellipse(b, 80, 47, 14, 4, magenta)
    ellipse(b, 80, 47, 7, 2, (255, 225, 255, 255))

    # Rotating rim beacon lights
    for lx in (30, 48, 68, 92, 112, 130):
        rect(b, lx - 3, 34, 6, 3, amber if (lx // 18) % 2 == 0 else dome_mid)

    outline(b)
    return b


def build_alien_strider():
    """Chitin-armored 3-legged alien war strider with crimson eye-core & EMP/death-ray cannon."""
    b = make_canvas()
    shell_dark = (46, 32, 54, 255)
    shell_mid = (82, 54, 94, 255)
    shell_hi = (132, 90, 148, 255)
    leg_metal = (68, 74, 88, 255)
    leg_hi = (118, 128, 148, 255)
    crimson = (246, 78, 98, 255)
    crimson_hi = (255, 210, 210, 255)
    cyan = (104, 232, 255, 255)

    # Three articulated biomechanical legs reaching ground (y=68)
    legs = [
        ((64, 30), (38, 46), (28, 67)),
        ((80, 32), (76, 50), (70, 68)),
        ((98, 30), (122, 47), (132, 67)),
    ]
    for hip, knee, foot in legs:
        line(b, hip[0], hip[1], knee[0], knee[1], leg_metal, 4)
        line(b, knee[0], knee[1], foot[0], foot[1], leg_metal, 3)
        line(b, hip[0], hip[1] - 1, knee[0], knee[1] - 1, leg_hi, 1)
        ellipse(b, knee[0], knee[1], 3, 3, cyan)
        rect(b, foot[0] - 4, foot[1] - 2, 8, 3, shell_dark)

    # Armored cephalopod head carapace
    ellipse(b, 82, 23, 34, 14, shell_dark)
    ellipse(b, 84, 21, 30, 11, shell_mid)
    ellipse(b, 90, 17, 20, 6, shell_hi)

    # Underslung EMP / Death-Ray prong
    rect(b, 38, 26, 24, 4, leg_metal)
    ellipse(b, 36, 28, 4, 3, crimson)

    # Giant glowing crimson cyclops eye
    ellipse(b, 60, 22, 9, 7, (90, 20, 34, 255))
    ellipse(b, 59, 22, 6, 5, crimson)
    rect(b, 56, 20, 3, 2, crimson_hi)

    outline(b)
    return b


def build_alien_prism_cruiser():
    """Crystalline hovering gunship with faceted magenta/cyan wings and forward prism lance."""
    b = make_canvas()
    c_dark = (52, 44, 96, 255)
    c_mid = (96, 84, 172, 255)
    c_hi = (168, 158, 238, 255)
    c_edge = (228, 224, 255, 255)
    mag = (242, 104, 216, 255)
    cyan = (108, 242, 255, 255)

    # Upper & lower crystalline wings
    for sign in (-1, 1):
        line(b, 72, 34, 118, 34 + sign * 20, c_dark, 7)
        line(b, 76, 34, 116, 34 + sign * 18, c_mid, 4)
        line(b, 80, 34, 114, 34 + sign * 16, c_hi, 2)

    # Central diamond prism hull & forward lance
    line(b, 20, 35, 76, 35, c_mid, 6)
    line(b, 22, 34, 76, 34, c_hi, 2)
    ellipse(b, 84, 35, 34, 10, c_dark)
    ellipse(b, 84, 34, 29, 8, c_mid)
    ellipse(b, 82, 32, 18, 4, c_edge)

    # Glowing resonant core & lance tip
    ellipse(b, 74, 35, 8, 6, mag)
    ellipse(b, 74, 35, 4, 3, (255, 232, 252, 255))
    ellipse(b, 18, 35, 4, 3, cyan)
    ellipse(b, 124, 35, 9, 4, cyan)

    outline(b)
    return b


def build_alien_mothership_pod():
    """Heavy armored alien command interceptor with twin shield pylons & ventral plasma cannon."""
    b = make_canvas()
    hull_d = (38, 42, 58, 255)
    hull_m = (68, 76, 104, 255)
    hull_h = (118, 130, 168, 255)
    gold = (232, 188, 96, 255)
    vio = (186, 112, 255, 255)
    cyan = (102, 244, 232, 255)

    # Twin heavy outer shield nacelles
    ellipse(b, 78, 18, 42, 7, hull_d)
    ellipse(b, 80, 17, 36, 5, hull_m)
    rect(b, 44, 16, 56, 2, gold)

    # Main dreadnought command hull
    ellipse(b, 82, 36, 58, 13, hull_d)
    ellipse(b, 82, 35, 52, 10, hull_m)
    ellipse(b, 86, 32, 36, 5, hull_h)

    # Forward command bridge slit + twin plasma cannons
    rect(b, 34, 32, 22, 4, cyan)
    rect(b, 16, 37, 22, 4, hull_m)
    ellipse(b, 15, 39, 4, 3, vio)

    # Ventral tractor/shield emitter array
    ellipse(b, 84, 49, 28, 6, hull_d)
    for x in (66, 78, 90, 102):
        ellipse(b, x, 49, 4, 3, vio if x % 24 == 18 else cyan)

    # Rear engine bank
    rect(b, 132, 28, 10, 16, gold)
    ellipse(b, 145, 36, 7, 6, cyan)

    outline(b)
    return b


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    builders = {
        "alien_skiff.png": build_alien_skiff,
        "alien_ufo.png": build_alien_ufo,
        "alien_strider.png": build_alien_strider,
        "alien_prism_cruiser.png": build_alien_prism_cruiser,
        "alien_mothership_pod.png": build_alien_mothership_pod,
    }
    for name, fn in builders.items():
        save_png(OUT_DIR / name, fn())
        print(f"Wrote {OUT_DIR / name}")


if __name__ == "__main__":
    main()
