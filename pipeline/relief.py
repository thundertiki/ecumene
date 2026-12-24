"""Hill shading (Natural Earth SR_50M, public domain) -> public/relief/<z>/<x>-<y>.webp, 512 px Web Mercator tiles, z 0-3.

Each tile holds only shadow (black) and light (white) with the strength in alpha, so country colours show through
unchanged on flat land. Tiles with no relief (open sea) are not written; tiles.json lists the ones that exist.
Needs raw/ne/SR_50M.tif (fetch.sh), numpy and ImageMagick.
"""
import json, os, shutil, subprocess
import numpy as np

SRC, OUT, Z = 'pipeline/raw/ne/SR_50M.tif', 'public/relief', 3
W, H = 10800, 5400
raw = subprocess.run(['convert', SRC, '-depth', '8', 'gray:-'], check=True, capture_output=True).stdout
src = np.frombuffer(raw, np.uint8).reshape(H, W).astype(np.float32)
flat = float(np.bincount(src.astype(np.uint8).ravel()).argmax())  # the sea and plains share one grey

shutil.rmtree(OUT, ignore_errors=True)
have = []
for z in range(Z + 1):
    n = 512 * 2**z
    # Average the source down to about this zoom's resolution first, so low zooms do not shimmer.
    k = max(1, round(W / n))
    img = src[: H // k * k, : W // k * k].reshape(H // k, k, W // k, k).mean((1, 3))
    h, w = img.shape
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (np.arange(n) + 0.5) / n))))
    fy, fx = (90 - lat) / 180 * h - 0.5, (np.arange(n) + 0.5) / n * w - 0.5
    y0, x0 = np.floor(fy).astype(int), np.floor(fx).astype(int)
    ty, tx = (fy - y0)[:, None], (fx - x0)[None, :]
    at = lambda y, x: img[np.clip(y, 0, h - 1)][:, x % w]
    m = (at(y0, x0) * (1 - tx) + at(y0, x0 + 1) * tx) * (1 - ty) + (at(y0 + 1, x0) * (1 - tx) + at(y0 + 1, x0 + 1) * tx) * ty
    d = m - flat
    alpha = np.where(d < 0, np.clip(-d * 1.9, 0, 215), np.clip(d * 3.0, 0, 120))
    alpha[np.abs(d) < 2] = 0
    for ty_ in range(2**z):
        for tx_ in range(2**z):
            s = np.s_[ty_ * 512 : (ty_ + 1) * 512, tx_ * 512 : (tx_ + 1) * 512]
            if alpha[s].max() < 12:
                continue
            g = np.where(d[s] < 0, 0, 255)
            os.makedirs(f'{OUT}/{z}', exist_ok=True)
            subprocess.run(['convert', '-size', '512x512', '-depth', '8', 'graya:-', '-quality', '20', '-define', 'webp:alpha-quality=22',
                            f'{OUT}/{z}/{tx_}-{ty_}.webp'], input=np.dstack([g, alpha[s]]).astype(np.uint8).tobytes(), check=True)
            have.append(f'{z}/{tx_}-{ty_}')
json.dump(have, open(f'{OUT}/tiles.json', 'w'))
print('flat', flat, len(have), 'tiles')
