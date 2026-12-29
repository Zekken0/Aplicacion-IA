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
    skies(v, u)
    print(sum(p.stat().st_size for p in OUT.glob("*.jpg")) // 1024, "KB")



def skies(v, u):
    """Cielos completos: sirven como telón (esfera enorme) o dentro de un portal."""
    W1 = lambda a, w=9: gaussian_filter(a, w)
    r1 = np.random.default_rng(9)

    def ridge(seed, base, amp, octaves=6, f0=5, spike=0.0, wide=.16):
        """Silueta de montañas periódica: altura (0 arriba, 1 abajo) por columna."""
        x = np.arange(W) / W
        g = np.random.default_rng(seed)
        h = sum(np.sin(2 * np.pi * (x * f0 * 2 ** k + g.random())) * .55 ** k for k in range(octaves))
        h = base - amp * (h / 2.2)
        if spike:                              # copas de abeto
            flat = h.copy()
            for _ in range(int(2.0 / spike) if wide > .2 else int(9 / spike)):
                c, k = g.integers(0, W), g.uniform(.4, 1) * spike
                w = max(2, int(k * W * wide))
                d = np.abs(np.arange(-w, w + 1)) / w
                h[(c + np.arange(-w, w + 1)) % W] = np.minimum(h[(c + np.arange(-w, w + 1)) % W], flat[c] - k * (1 - d) ** 1.2)
        return h[None]
    # noche de tormenta sobre un bosque
    a, b = fbm(400, 4, 7), fbm(420, 9, 5)
    c = ss(.30, .85, a * .75 + b * .35)
    sky = np.dstack([.035 + c * .15, .042 + c * .155, .062 + c * .185]) * (.9 + 1.0 * ss(0, .5, v))[..., None]
    for sd, base, col, sp in ((31, .492, (.050, .062, .080), .012), (32, .507, (.030, .038, .050), .020), (33, .525, (.014, .017, .023), .032)):
        m = ss(-.0012, .0012, v - ridge(sd, base, .016, spike=sp))[..., None]
        sky = sky * (1 - m) + np.array(col) * m
    ground = ss(.53, .60, v)[..., None]
    save("tormenta", sky * (1 - ground) + ground * np.dstack([.030 + .03 * b, .032 + .03 * b, .038 + .03 * b]))
    # reino de tinta: mar de jade, niebla, picos y estrellas
    a, b = fbm(440, 3, 6), fbm(450, 8, 5)
    top = np.array([.02, .13, .36])
    hor = np.array([.36, .74, .86])
    k = ss(.05, .50, v)[..., None]
    img = top * (1 - k) + hor * k + (ss(.52, .80, a) * ss(.10, .42, v) * .35)[..., None] * np.array([.75, .92, 1])
    st = np.zeros((H, W))
    st[r1.integers(0, int(H * .42), 900), r1.integers(0, W, 900)] = r1.uniform(.3, 1.6, 900)
    img += (st + W1(st, 1.1) * 4)[..., None] * [1, .98, .85]
    for sd, base, amp, col, sp in ((51, .455, .050, (.36, .70, .82), .05), (52, .478, .055, (.18, .52, .68), .07), (53, .498, .040, (.06, .28, .44), .06)):
        h = ridge(sd, base, amp, 7, 4, sp * 1.6, .36)
        d = v - h
        m = ss(-.001, .001, d)[..., None]
        rock = np.array(col) * (.75 + .5 * b[..., None]) + np.exp(-(d / .0022) ** 2)[..., None] * np.array([.95, .85, .45]) * .8
        img = img * (1 - m) + rock * m
        fog = (np.exp(-((v - .505) / .022) ** 2) * (.45 + .55 * a))[..., None]
        img = img * (1 - fog) + np.array([.86, .96, .98]) * fog
    sea = ss(.505, .515, v)[..., None]
    rip = ss(.56, .70, np.asarray(zoom(fbm(470, 6, 5)[:, :W // 1], (1, 1), order=1))[np.abs((np.arange(H) * 5) % (2 * H - 2) - (H - 1))]) * .30 * ss(.51, .60, v) * ss(1, .62, v)
    water = np.array([.02, .42, .55]) * (1.25 - .9 * ss(.5, 1, v))[..., None] + rip[..., None] * np.array([.35, .75, .7]) * .6
    img = img * (1 - sea) + water * sea
    for _ in range(46):                        # farolillos
        cx, cy, q = r1.integers(0, W), r1.uniform(.20, .47) * H, r1.uniform(1.6, 4.2)
        y, x = np.mgrid[max(0, int(cy - 30)):int(cy + 30), 0:60]
        g = np.exp(-(((x - 30) / q) ** 2 + ((y - cy) / (q * 1.4)) ** 2)) + .28 * np.exp(-(((x - 30) ** 2 + (y - cy) ** 2) / (q * 4) ** 2))
        img[y[:, :1], (x[:1] + cx) % W] += g[..., None] * [1.1, .55, .18]
    save("tinta", img)
    # reino violeta: niebla, resplandor turquesa e islas con torres
    a, b, c = fbm(480, 3, 6), fbm(490, 6, 6), fbm(495, 12, 4)
    glow = np.exp(-((v - .50) / .13) ** 2)
    img = np.dstack([.13 + .42 * a * (1 - glow * .5), .05 + .10 * b + .30 * glow * ss(.35, .8, b), .34 + .38 * a + .20 * glow])
    img += (glow * ss(.45, .85, b) ** 1.4)[..., None] * [.45, .85, .80]
    img *= (.42 + .75 * ss(.30, .75, .55 * a + .45 * c))[..., None]
    for sd, base, amp, col in ((61, .56, .05, (.30, .10, .52)), (62, .62, .06, (.15, .04, .34))):
        h = ridge(sd, base, amp, 6, 6)
        m = ss(-.0015, .0015, v - h)[..., None]
        img = img * (1 - m) + (np.array(col) * (.7 + .7 * c[..., None]) + np.exp(-((v - h) / .003) ** 2)[..., None] * np.array([.75, .35, 1]) * .6) * m
    for cx, s in ((.10, 1.0), (.29, .62), (.47, .85), (.66, 1.1), (.86, .7)):
        X, Y = (u - cx) * 2 / s, (v - .50) / s
        m = np.zeros((H, W))
        for dx, w, h0, roof in ((0, .016, .17, .05), (-.030, .010, .11, .035), (.028, .011, .125, .04), (.052, .007, .07, .03), (-.054, .007, .075, .03)):
            m = np.maximum(m, (np.abs(X - dx) < w) & (Y > -h0) & (Y < .03))
            t = (Y + h0 + roof) / roof
            m = np.maximum(m, (t > 0) & (t < 1) & (np.abs(X - dx) < w * 1.7 * t))
        isle = (Y > .02) & (np.abs(X) < .085 * (1 - ((Y - .02) / .12)) * (.8 + .5 * c)) & (Y < .14)
        m = gaussian_filter(np.maximum(m, isle).astype(float), .8)[..., None]
        rim = np.clip(np.roll(m[..., 0], 3, 1) - m[..., 0], -1, 0) * -1
        img = img * (1 - m) + np.array([.15, .06, .40]) * m + rim[..., None] * [.6, .9, 1]
    save("violeta", img)


if __name__ == "__main__":
    main()
