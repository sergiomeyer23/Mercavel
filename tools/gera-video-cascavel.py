import sys, subprocess, math
from PIL import Image
pasta, saida = sys.argv[1], sys.argv[2]
W, H, FPS = 1280, 720, 24
D, T = 8.0, 1.5   # segundos por cena, dissolvência
# arquivo, foco (x,y) 0..1, direção do pan (dx,dy)
CENAS = [("f1.jpg",(0.5,0.55),(1,0)),("f3.jpg",(0.5,0.5),(-1,0)),
         ("f6.jpg",(0.5,0.5),(1,-1)),("f2.jpg",(0.5,0.62),(0,-1)),("f0.jpg",(0.5,0.6),(-1,0))]
imgs=[Image.open(f"{pasta}/{c[0]}").convert("RGB") for c in CENAS]
N=len(CENAS); total=N*D
def quadro(i, local):
    im=imgs[i]; _,foco,dire=CENAS[i]
    p=min(1,max(0,(local+T)/(D+T)))
    p=p*p*(3-2*p)  # suave
    iw,ih=im.size
    bw=min(iw, ih*16/9); bh=bw*9/16
    z=1.06+0.10*p
    cw,ch=bw/z,bh/z
    cx=foco[0]*iw+dire[0]*(p-0.5)*(iw-cw)*0.5
    cy=foco[1]*ih+dire[1]*(p-0.5)*(ih-ch)*0.5
    x0=min(max(cx-cw/2,0),iw-cw); y0=min(max(cy-ch/2,0),ih-ch)
    return im.resize((W,H),Image.BICUBIC,box=(x0,y0,x0+cw,y0+ch))
ff=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-",
  "-an","-c:v","libx264","-preset","slow","-crf","30","-pix_fmt","yuv420p","-movflags","+faststart",saida+".mp4"],stdin=subprocess.PIPE)
for f in range(int(total*FPS)):
    t=f/FPS; i=int(t//D)%N; local=t-(t//D)*D
    a=quadro(i,local)
    if local>D-T:
        b=quadro((i+1)%N,local-D)
        a=Image.blend(a,b,(local-(D-T))/T)
    ff.stdin.write(a.tobytes())
ff.stdin.close(); ff.wait()
