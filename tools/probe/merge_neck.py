#!/usr/bin/env python3
"""Measure GlassEffectContainer neck height between two 80pt circles (SCREEN=merge GAP=g BG=probe-k64).
usage: merge_neck.py out/merge/ios-g{g}.png ... ; prints gap, diameter, neck height and the
smooth-union radius k a polynomial smin would need to produce that neck."""
import math, subprocess, sys, re

def gray(path):
    info = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip().split(',')
    w, h = int(info[0]), int(info[1])
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    return w, h, raw

for path in sys.argv[1:]:
    g = float(re.search(r'g(\d+)', path).group(1))
    w, h, px = gray(path)
    s = w / 402
    m = lambda x, y: px[int(y) * w + int(x)] > 80
    lx = (201 - 40 - g / 2) * s
    ys = [y for y in range(int(150 * s), h) if m(lx, y)]
    y0 = ys[0]; y1 = max(y for y in ys if y < y0 + 120 * s)
    yc = (y0 + y1) / 2
    neck = sum(m(201 * s, y) for y in range(int(yc - 50 * s), int(yc + 50 * s))) / s
    r, c = 40, 40 + g / 2
    k = 4 * (math.sqrt((neck / 2) ** 2 + c * c) - r) if neck else float('nan')
    print(f'gap {g:4.0f}  dia {(y1 - y0) / s:5.1f}  neck {neck:5.1f}  k_poly {k:5.1f}')
