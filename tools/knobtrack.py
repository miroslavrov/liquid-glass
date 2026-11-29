# Track the held knob/lens bbox in a simulator recording (pt). usage: knobtrack.py video.mp4 y0 y1 refA_t refB_t
# A pixel counts if it differs from both reference frames (knob elsewhere in each); track rows can be skipped.
# usage: knobtrack.py video y0 y1 refA_t refB_t [skip_y0 skip_y1 [t0 t1]]
import sys, subprocess, numpy as np
v, y0, y1, ta, tb = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
W, H = 1206, 2622
ts = [float(t.strip(',')) for t in subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', v], capture_output=True, text=True).stdout.split()]
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f'crop={W}:{int((y1-y0)*3)}:0:{int(y0*3)}', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
h = int((y1 - y0) * 3)
F = np.frombuffer(raw, np.uint8).reshape(-1, h, W, 3).astype(np.int16)
ts = ts[:len(F)]
skip = [float(x) for x in sys.argv[6:8]] if len(sys.argv) > 7 else None  # track rows to ignore (pt, absolute)
refs = [int(np.argmin(np.abs(np.array(ts) - float(r)))) for r in (ta, tb)]
T0, T1 = (float(x) for x in (sys.argv[8:10] if len(sys.argv) > 9 else (0, 1e9)))
for i, t in enumerate(ts):
    if not (T0 <= t <= T1): continue
    d = np.minimum(*[np.abs(F[i] - F[r]).max(2) for r in refs]) > 40
    if skip: d[int((skip[0]-y0)*3):int((skip[1]-y0)*3)] = False
    n = d.sum()
    if n < 30: print(f'{t:6.3f} -'); continue
    cols = np.where(d.sum(0) > 2)[0]; rows = np.where(d.sum(1) > 2)[0]
    if not len(cols) or not len(rows): print(f'{t:6.3f} -'); continue
    print(f'{t:6.3f} x {cols.min()/3:6.1f}..{cols.max()/3:6.1f} w {(cols.max()-cols.min())/3:5.1f}  y {rows.min()/3+y0:6.1f}..{rows.max()/3+y0:6.1f} h {(rows.max()-rows.min())/3:5.1f}')
