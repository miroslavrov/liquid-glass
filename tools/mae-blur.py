import subprocess,sys
a,b,x,y,w,h=sys.argv[1],sys.argv[2],*map(int,sys.argv[3:7])
s=float(sys.argv[7]) if len(sys.argv)>7 else 4
def L(f): return subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'gblur=sigma={s},crop={w}:{h}:{x}:{y}','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
p,q=L(a),L(b); print(round(sum(abs(i-j) for i,j in zip(p,q))/len(p),2))
