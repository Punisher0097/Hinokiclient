# Cuts the logo (art/rosette.webp, from the project owner) out of its black background and makes every size. Needs Pillow, NumPy and SciPy.
from PIL import Image; import numpy as np
from scipy import ndimage as nd
src = Image.open("art/rosette.webp").convert("RGB"); a = np.asarray(src).astype(float); light = a.max(axis=2)
parts, _ = nd.label(light < 26); edge = set(np.unique(np.r_[parts[0], parts[-1], parts[:, 0], parts[:, -1]])) - {0}  # black that touches the border is background
solid = nd.binary_opening(~np.isin(parts, list(edge)), iterations=2); lab, n = nd.label(solid); solid = lab == 1 + np.argmax(nd.sum(solid, lab, range(1, n + 1))); solid = nd.binary_fill_holes(solid)
alpha = np.clip(nd.gaussian_filter(nd.binary_erosion(solid, iterations=1).astype(float), 1.1) * 1.25 - 0.12, 0, 1); cut = Image.fromarray(np.dstack([a, alpha * 255]).astype("uint8"), "RGBA")
ys, xs = np.nonzero(alpha > 0.02); cx, cy, h = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(np.ptp(xs), np.ptp(ys)) / 2 + 8; cut = cut.crop([round(v) for v in (cx - h, cy - h, cx + h, cy + h)])
def save(size, path, **o): cut.resize((size, size), Image.LANCZOS).save(path, **o)
save(720, "public/art/logo.webp", quality=92, method=6); save(160, "public/art/logo-s.webp", quality=92, method=6); save(128, "app/icon.png", optimize=True)
tile = Image.new("RGBA", (180, 180), "#e7e0d6"); tile.alpha_composite(cut.resize((156, 156), Image.LANCZOS), (12, 12)); tile.convert("RGB").save("app/apple-icon.png", optimize=True)
