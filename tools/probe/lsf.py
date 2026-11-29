#!/usr/bin/env python3
"""Line-spread under glass, native vs browser: thin 1px lines every 8 pt (probe-lv / probe-lh).
For each cell, walks from the edge inward along the centre row (lv) or centre column (lh) in
1 pt bins and prints min (line depth: shallower = more blur) and mean (tone) for iOS and web.
usage: ~/venvs/lg/bin/python tools/probe/lsf.py <layout> <var> <dark> [lv|lh] [web-dir]"""
import json, os, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W, H, S = 1206, 2622, 3
def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W).astype(np.float32)
L, V, D = sys.argv[1:4]; B = sys.argv[4] if len(sys.argv) > 4 else 'lv'
web = sys.argv[5] if len(sys.argv) > 5 else f'{ROOT}/out/probe-web'
nat = load(f'{ROOT}/reference/probe/shots/{L}-{V}-d{D}-{B}.png'); br = load(f'{web}/{L}-{V}-d{D}-{B}.png')
cells = json.load(open(f'{ROOT}/reference/probe/layout.json'))[L]
tot = []
for c in cells:
    x0 = (c['x'] + (c['w'] - c['gw']) / 2) * S; y0 = (c['y'] + (c['h'] - c['gh']) / 2) * S
    gw, gh = c['gw'] * S, c['gh'] * S
    if B == 'lv': a, b = nat[int(y0 + gh / 2) - 1:int(y0 + gh / 2) + 2].mean(0), br[int(y0 + gh / 2) - 1:int(y0 + gh / 2) + 2].mean(0); s0, n = x0, gw
    else: a, b = nat[:, int(x0 + gw / 2) - 1:int(x0 + gw / 2) + 2].mean(1), br[:, int(x0 + gw / 2) - 1:int(x0 + gw / 2) + 2].mean(1); s0, n = y0, gh
    rows = []
    for e in range(0, min(30, int(n / S / 2))):
        i = int(round(s0 + e * S)); sa, sb = a[i:i + S * 2], b[i:i + S * 2]
        rows.append((e, sa.min(), sa.mean(), sb.min(), sb.mean()))
    err = np.mean([abs(r[1] - r[3]) + abs(r[2] - r[4]) for r in rows])
    tot.append(err)
    print(f"{c['shape']} {c['gw']}x{c['gh']} err {err:.1f}  e: ios(min,mean)/web(min,mean)")
    print('  ' + ' '.join(f'{r[0]}:{r[1]:.0f},{r[2]:.0f}/{r[3]:.0f},{r[4]:.0f}' for r in rows))
print(f'MEAN {np.mean(tot):.2f}')
