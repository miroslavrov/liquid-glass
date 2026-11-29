#!/usr/bin/env python3
"""Ambient probes: backdrop level A everywhere, a level-B square (0.4 x shorter side) centred under
each layout-A glass -> probe-a{A}b{B}.png. Tests whether Regular's tone depends on the surroundings."""
import json, os, struct, zlib
W, H, S = 1206, 2622, 3
HERE = os.path.dirname(os.path.abspath(__file__))
def png(path, rows):
    raw = b''.join(b'\0' + r for r in rows)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
L = json.load(open(f'{HERE}/layout.json'))['A']
for A in (0, 128, 255):
    for B in (0, 64, 128, 192, 255):
        img = [bytearray(bytes([A]) * (W * 3)) for _ in range(H)]
        for c in L:
            s = 0.4 * min(c['gw'], c['gh']) * S
            cx, cy = (c['x'] + c['w'] / 2) * S, (c['y'] + c['h'] / 2) * S
            x0, x1, y0, y1 = int(cx - s / 2), int(cx + s / 2), int(cy - s / 2), int(cy + s / 2)
            for y in range(y0, y1): img[y][x0 * 3:x1 * 3] = bytes([B]) * ((x1 - x0) * 3)
        png(f'{HERE}/bg/probe-a{A}b{B}.png', [bytes(r) for r in img])
print('ok')
