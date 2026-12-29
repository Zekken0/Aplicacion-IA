"""Prepara los panoramas de 360° que se ven a través de los portales (data/worlds).

Uso:  python tools/make_worlds.py <carpeta con los JPG de Poly Haven>
Diez son fotos CC0; galaxia, infierno y dimensión oscura se generan aquí.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, zoom

Image.MAX_IMAGE_PIXELS = None
SRC, OUT, W, H = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "data" / "worlds", 2048, 1024
PHOTOS = dict(selva="rainforest_trail", bosque="misty_pines", nieve="snowy_forest_path_01", desierto="goegap", cascada="blue_grotto", playa="secluded_beach",
              nubes="kloppenheim_06_puresky", noche="rogland_clear_night", ruinas="roofless_ruins", ciudad="shanghai_bund")


def load(name):
    im = Image.open(SRC / f"{name}.jpg")
    im.draft("RGB", (W * 2, H * 2))
    return im.convert("RGB").resize((W, H), Image.LANCZOS)


def fbm(seed, base=6, octaves=6):
    """Ruido continuo en horizontal: el panorama no tiene costura."""
    out, amp, tot = np.zeros((H, W)), 1.0, 0.0
    for o in range(octaves):
        n = base * 2 ** o
        g = np.random.default_rng(seed + o).random((n // 2 + 3, n))
        g = np.concatenate([g[:, -3:], g, g[:, :3]], 1)
        z = zoom(g, (H / (n // 2) , W / n), order=3)
        s = int(3 * W / n)
        out += z[:H, s:s + W] * amp
        tot += amp
        amp *= .52
    out /= tot
    return (out - out.min()) / (out.max() - out.min())


def save(name, a):
    im = a if isinstance(a, Image.Image) else Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    im.save(OUT / f"{name}.jpg", quality=86, optimize=True, progressive=False)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, src in PHOTOS.items():
        im = load(src)
        if name == "noche":                 # la Vía Láctea necesita más luz para leerse en un portal
            a = np.asarray(im) / 255
            im = Image.fromarray((np.clip(a ** .72 * 1.25, 0, 1) * 255).astype(np.uint8))
        save(name, im)
    v, u = np.mgrid[0:H, 0:W] / [[[H]], [[W]]]
    rng = np.random.default_rng(3)
    # galaxia: nebulosa, banda de estrellas y dos planetas
    a, b, c = fbm(1), fbm(20, 4), fbm(40, 10)
    band = np.exp(-((v - .5 - .16 * np.sin(u * 2 * np.pi)) / .16) ** 2)
    neb = np.dstack([a ** 2.2 * .9 + band * b * .5, b ** 3 * .45 + band * a * .35, c ** 1.6 * .85 + band * .5]) * (.25 + band)[..., None]
    stars = np.zeros((H, W))
    for n, p in ((5200, .7), (700, 1.6), (90, 4)):
        stars[rng.integers(0, H, n), rng.integers(0, W, n)] += p * rng.random(n)
    stars = stars + gaussian_filter(stars, 1.2) * 4 + gaussian_filter(np.where(stars > 2.4, stars, 0), 5) * 30
    img = neb + stars[..., None] * [1, .95, .9]
    for cu, cv, r, col, seed in ((.30, .40, 120, (.95, .55, .35), 60), (.78, .60, 62, (.35, .65, .95), 80)):
        y, x = np.mgrid[0:H, 0:W]
        dx, dy = (x - cu * W) / r, (y - cv * H) / r
        d = np.hypot(dx, dy)
        z = np.sqrt(np.clip(1 - d * d, 0, 1))
        light = np.clip(dx * -.6 + dy * -.45 + z * .65, 0, 1)
        tex = .55 + .7 * np.roll(fbm(seed, 12), 0)[(y * 1) % H, (x * 1) % W] * (.7 + .3 * np.sin(dy * 14))
        m = ss(1.0, .98, d)[..., None]
        img = img * (1 - m) + m * (light * tex)[..., None] * col
        img += (np.exp(-np.clip(d - 1, 0, 9) * 9) * (d > 1) * .45)[..., None] * np.array(col)
    save("galaxia", img)
    # infierno: el desierto en rojo, cielo de humo y ríos de lava
    g = np.asarray(load("goegap").convert("L")) / 255
    sky = ss(.52, .44, v)
    smoke = fbm(100, 5)
    glow = np.exp(-((v - .47) / .07) ** 2)
    ground = np.dstack([g ** 1.5 * .55, g ** 2.2 * .16, g ** 2.6 * .08])
    f = fbm(130, 14, 5)
    lava = np.exp(-(np.abs(f - .5) / .018) ** 2) * ss(.52, .60, v)
    heat = gaussian_filter(lava, 9) * 2.2
    img = ground * (1 - sky[..., None]) + sky[..., None] * np.dstack([smoke ** 2 * .75 + .05, smoke ** 3 * .22, smoke ** 4 * .08])
    img += glow[..., None] * [.95, .32, .06] + lava[..., None] * [1.6, .75, .18] + heat[..., None] * [.7, .16, .02]
    save("infierno", img)
    # dimensión oscura: corrientes violetas y ojos de luz
    a, b = fbm(200, 5), fbm(230, 8)
    flow = np.abs(np.sin((a * 3.2 + b * 1.4 + v * 2) * np.pi)) ** 5
    img = np.dstack([a ** 2 * .22 + flow * .55, b ** 3 * .08 + flow * .12, a ** 1.5 * .38 + flow * .95])
    s2 = np.zeros((H, W))
    s2[rng.integers(0, H, 260), rng.integers(0, W, 260)] = 1
    img += (gaussian_filter(s2, 2.5) * 26)[..., None] * [.8, .5, 1]
    save("oscura", img)
    # abismo: casi negro, con un velo añil y pocas estrellas nítidas
    a, b = fbm(300, 4), fbm(320, 7)
    img = np.dstack([a ** 3 * .05 + b ** 4 * .04, a ** 3 * .06, .03 + a ** 2 * .17])
    s3 = np.zeros((H, W))
    s3[rng.integers(0, H, 420), rng.integers(0, W, 420)] = rng.uniform(.5, 2.4, 420)
    s3 = s3 + gaussian_filter(s3, 1.1) * 5
    save("abismo", img + s3[..., None] * [.6, .8, 1])
    print(sum(p.stat().st_size for p in OUT.glob("*.jpg")) // 1024, "KB")


if __name__ == "__main__":
    main()
