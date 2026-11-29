# usage: mask-mae.py native native_rest browser browser_rest
# MAE inside the intersection of both glass masks (eroded = interior, ring = 6 pt edge band)
import sys, subprocess, numpy as np
from scipy import ndimage
def rd(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(b, np.uint8).reshape(2622, 1206, 3).astype(float)
n, nr, b, br = map(rd, sys.argv[1:5])
def mask(a, r):
    m = np.abs(a - r).max(2) > 30; m[:640] = 0
    m = ndimage.binary_closing(m, iterations=6); m = ndimage.binary_fill_holes(m)
    lab, k = ndimage.label(m)
    if k == 0: return m
    sizes = ndimage.sum(m, lab, range(1, k + 1)); return lab == (1 + np.argmax(sizes))
mn, mb = mask(n, nr), mask(b, br)
inter = mn & mb; core = ndimage.binary_erosion(inter, iterations=18); ring = inter & ~core
e = np.abs(n - b).mean(2)
ys, xs = np.nonzero(mn); yb, xb = np.nonzero(mb)
print(f'native bbox {xs.min()/3:.0f},{ys.min()/3:.0f}-{xs.max()/3:.0f},{ys.max()/3:.0f} browser {xb.min()/3:.0f},{yb.min()/3:.0f}-{xb.max()/3:.0f},{yb.max()/3:.0f} IoU {inter.sum()/(mn|mb).sum():.3f} core {e[core].mean():.2f} ring {e[ring].mean():.2f}')
