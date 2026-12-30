# Joins the rendered frames to the film of the start page. Run it in the folder with the renders: bash film.sh <site folder>
A=$1/public/art; set -e
python3 - <<'P'
# one full picture per frame: the still, the band with the rail, and the corner in front of the machine, with soft seams
from PIL import Image; import numpy as np, glob, os
base=np.asarray(Image.open('still000.png').convert('RGB').resize((1600,900),Image.LANCZOS)).astype(float); os.makedirs('full',exist_ok=True)
def lay(out,p,x,y,k=24,left=False):
    f=np.asarray(Image.open(p).convert('RGB')).astype(float); H,W=f.shape[:2]; m=np.ones((H,W)); r=np.linspace(0,1,k); m[:k]*=r[:,None]; m[:,W-k:]*=r[::-1][None]
    if left: m[:,:k]*=r[None]; m[H-k:]*=r[::-1][:,None]
    m=m[...,None]; out[y:y+H,x:x+W]=out[y:y+H,x:x+W]*(1-m)+f*m
for n in range(48):
    o=base.copy(); a,b=f'film/{n:03d}.png',f'film2/{n:03d}.png'; h=Image.open(a).size[1]; lay(o,a,0,900-h); lay(o,b,800,round(900*(1-.58)),left=True); Image.fromarray(o.round().astype('uint8')).save(f'full/{n:03d}.png')
P
ffmpeg -y -loglevel error -framerate 24 -i full/%03d.png -frames:v 48 -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p loop.mp4
for v in "stage 1600 23" "stage-s 1000 25"; do set -- $v; ffmpeg -y -loglevel error -stream_loop 2 -i loop.mp4 -vf "scale=$2:-2:flags=lanczos" -c:v libx264 -preset veryslow -crf $3 -pix_fmt yuv420p -movflags +faststart -an $A/$1.mp4; done; ls -la $A/*.mp4
