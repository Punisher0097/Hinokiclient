# From the finished logo: its outline as 480 distances from the middle, and a picture whose edge colours run outwards. scene.py builds the 3D logo from both.
import numpy as np
from PIL import Image
from scipy import ndimage as nd
a = np.asarray(Image.open("public/art/logo.webp").convert("RGBA")).astype(float); ix = nd.distance_transform_edt(a[..., 3] <= 230, return_distances=False, return_indices=True)
Image.fromarray(a[..., :3][ix[0], ix[1]].astype("uint8")).save("logo-tex.png"); on, c, out = a[..., 3] > 128, 359.5, []
for k in range(480):
    t = 2 * np.pi * k / 480; r = np.arange(0, 359, 0.25); hit = on[(c - r * np.sin(t)).round().astype(int), (c + r * np.cos(t)).round().astype(int)]; out.append(r[np.nonzero(hit)[0].max()] / 360)
np.save("logo-r.npy", np.array(out))
