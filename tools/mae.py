import subprocess,sys
def rd(f,x,y,w,h): return subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'crop={w}:{h}:{x}:{y}','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
x,y,w,h=map(int,sys.argv[3:7]); a=rd(sys.argv[1],x,y,w,h); b=rd(sys.argv[2],x,y,w,h)
print(round(sum(abs(i-j) for i,j in zip(a,b))/len(a),2))
