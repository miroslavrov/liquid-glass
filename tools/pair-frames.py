# usage: pair-frames.py <native_dir> <onset_s> <web_dir> <out_dir> [y0=2220]
# Pairs every browser frame (web_dir/*.png + times.json, ms after press) with the native video frame
# (native_dir/f*.png + pts.txt) at the same time after touch-down; writes iOS-over-browser pairs + MAE.
import sys, json, glob, subprocess, numpy as np, os
nd, onset, wd, od = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
y0 = int(sys.argv[5]) if len(sys.argv) > 5 else 2220
os.makedirs(od, exist_ok=True)
nf = sorted(glob.glob(f'{nd}/f*.png')); pts = [float(x) for x in open(f'{nd}/pts.txt').read().split()]
wf = sorted(glob.glob(f'{wd}/*[0-9].png')); tm = json.load(open(f'{wd}/times.json'))
def rd(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(b, np.uint8).reshape(-1, 1206, 3)
def wr(a, f):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{a.shape[1]}x{a.shape[0]}', '-i', '-', f], input=np.ascontiguousarray(a).tobytes())
for i, (f, t) in enumerate(zip(wf, tm)):
    T = onset + t / 1000
    k = max(j for j in range(len(pts)) if pts[j] <= T + 1e-6)  # VFR: last frame shown at T
    w = rd(f); n = rd(nf[k])[y0:y0 + w.shape[0]]
    mae = np.abs(n.astype(float) - w).mean()
    lab = np.zeros((6, 1206, 3), np.uint8) + 255
    wr(np.vstack([n, lab, w]), f'{od}/p{i:03d}.png')
    print(f'{i:3d} t={t:5d}ms native={pts[k]-onset:+.3f}s MAE={mae:5.2f}')
