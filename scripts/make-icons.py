#!/usr/bin/env python3
"""Render toolbar/store icons: the leaf from icons/leaf-source.png in white on a
green rounded tile. Pure standard library (no Pillow needed).

Usage: python3 scripts/make-icons.py
"""
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'icons' / 'leaf-source.png'
GREEN = (26, 127, 55)
SIZES = (16, 32, 48, 128)
SS = 512  # supersampled canvas


def read_png(path):
    data = path.read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    pos, idat, w = 8, b'', None
    while pos < len(data):
        length, kind = struct.unpack('>I4s', data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b'IHDR':
            w, h, depth, ctype, _, _, interlace = struct.unpack('>IIBBBBB', body)
            assert depth == 8 and ctype == 6 and interlace == 0, 'expects 8-bit RGBA'
        elif kind == b'IDAT':
            idat += body
    raw, bpp, stride = zlib.decompress(idat), 4, w * 4
    rows, prev, i = [], bytearray(stride), 0
    for _ in range(h):
        f, line = raw[i], bytearray(raw[i + 1:i + 1 + stride])
        i += 1 + stride
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0
            b, c = prev[x], prev[x - bpp] if x >= bpp else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + b) & 255
            elif f == 3: line[x] = (line[x] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line); prev = line
    # Leaf coverage = darkness × opacity (source is a dark leaf, possibly on white).
    def cover(row, x):
        r, g, b, a = row[x * 4:x * 4 + 4]
        return (1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255) * a / 255
    return w, h, [[cover(row, x) for x in range(w)] for row in rows]


def write_png(path, size, px):
    raw = b''.join(b'\x00' + bytes(v for p in px[y * size:(y + 1) * size] for v in p) for y in range(size))
    chunk = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
                     + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def main():
    sw, sh, alpha = read_png(SRC)
    radius, leaf, off = SS * 0.22, SS * 0.64, SS * 0.18
    # Coverage of tile and leaf on the supersampled canvas.
    tile = [[0.0] * SS for _ in range(SS)]
    mark = [[0.0] * SS for _ in range(SS)]
    for y in range(SS):
        for x in range(SS):
            cx = min(max(x + .5, radius), SS - radius); cy = min(max(y + .5, radius), SS - radius)
            tile[y][x] = 1.0 if (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= radius ** 2 else 0.0
            u, v = (x + .5 - off) / leaf, (y + .5 - off) / leaf
            if 0 <= u < 1 and 0 <= v < 1:
                mark[y][x] = alpha[int(v * sh)][int(u * sw)]
    for size in SIZES:
        k = SS // size
        px = []
        for y in range(size):
            for x in range(size):
                t = m = 0.0
                for yy in range(y * k, (y + 1) * k):
                    for xx in range(x * k, (x + 1) * k):
                        t += tile[yy][xx]; m += mark[yy][xx] * tile[yy][xx]
                t /= k * k; m /= k * k
                if t == 0: px.append((0, 0, 0, 0)); continue
                f = m / t  # fraction of the tile that is leaf (white)
                px.append(tuple(round(g + (255 - g) * f) for g in GREEN) + (round(255 * t),))
        write_png(ROOT / 'icons' / f'icon{size}.png', size, px)
        print(f'icons/icon{size}.png')


if __name__ == '__main__':
    main()
