# usage: bbox-track.py rest.png frame.png...  |  bbox-track.py --video run.mp4 hold_s
# Glass bbox (pt) of the largest region that differs from the rest frame, menu area only.
import sys, json, subprocess, numpy as np
from scipy import ndimage
def bbox(f, a0):
    m = np.abs(f[300:1260, 0:1000].astype(float) - a0[300:1260, 0:1000]).sum(2) > 60
    m = ndimage.binary_opening(m, iterations=3); lab, n = ndimage.label(m)
    if n == 0: return None
    k = np.argmax(ndimage.sum(m, lab, range(1, n + 1))) + 1; ys, xs = np.where(lab == k)
    return [xs.min() / 3, xs.max() / 3, (ys.min() + 300) / 3, (ys.max() + 300) / 3]
def png(f): return np.asarray(__import__('PIL.Image').Image.open(f).convert('RGB'))
if sys.argv[1] == '--video':
    v, hold = sys.argv[2], float(sys.argv[3])
    ts = [float(x.strip().strip(',')) for x in subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', v], capture_output=True, text=True).stdout.split() if x.strip()]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-fps_mode', 'passthrough', '-vf', 'format=rgb24', '-f', 'rawvideo', '-'], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, 2622, 1206, 3); a0 = fr[0].astype(float)
    d = next(i for i in range(len(fr)) if np.abs(fr[i][495:630, 60:480].astype(float) - a0[495:630, 60:480]).mean() > 5)
    up = ts[d] + hold
    print(json.dumps([[round(ts[i] - up, 4), bbox(fr[i], a0)] for i in range(len(fr)) if 0 < ts[i] - up < 0.8]))
else:
    a0 = png(sys.argv[1]).astype(float)
    print(json.dumps([[f, bbox(png(f), a0)] for f in sys.argv[2:]]))
