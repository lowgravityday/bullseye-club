"""Draws the app icon (a brass-rimmed dartboard on mahogany) as PNGs.

Pure standard library, so it runs with the system python3:
    python3 tools/make_icons.py
"""
import math
import os
import struct
import zlib

MAHOGANY = (42, 20, 13)
BRASS = (201, 162, 74)
CREAM = (243, 230, 196)
FELT = (22, 72, 54)
OXBLOOD = (140, 32, 32)
INK = (20, 10, 6)


def colour_at(x, y, size):
    cx = cy = size / 2
    dx, dy = x - cx, cy - y
    r = math.hypot(dx, dy) / (size / 2)  # 0 at centre, 1 at the edge
    if r > 0.86:
        return MAHOGANY
    if r > 0.80:
        return BRASS
    if r > 0.74:
        return INK
    if r < 0.06:
        return OXBLOOD
    if r < 0.13:
        return FELT
    angle = (math.degrees(math.atan2(dx, dy)) + 9) % 360
    wedge = int(angle // 18)
    even = wedge % 2 == 0
    if 0.66 < r <= 0.74 or 0.40 < r <= 0.47:  # double and treble rings
        return OXBLOOD if even else FELT
    return INK if even else CREAM


def png(size, path, samples=3):
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            acc = [0, 0, 0]
            for sy in range(samples):
                for sx in range(samples):
                    c = colour_at(x + (sx + 0.5) / samples, y + (sy + 0.5) / samples, size)
                    for i in range(3):
                        acc[i] += c[i]
            n = samples * samples
            row.extend(round(v / n) for v in acc)
        rows.append(bytes(row))
    raw = b''.join(rows)

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    out = b'\x89PNG\r\n\x1a\n'
    out += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
    out += chunk(b'IDAT', zlib.compress(raw, 9))
    out += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(out)


if __name__ == '__main__':
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
    # 1024 is the App Store listing icon (no transparency, as Apple requires).
    for size in (180, 192, 512, 1024):
        png(size, os.path.join(here, f'icon-{size}.png'))
        print('wrote', size)
