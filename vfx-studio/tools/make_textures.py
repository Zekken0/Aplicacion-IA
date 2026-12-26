"""Genera todas las texturas de data/textures (PNG LA: luminancia + alfa).

Son 100 % procedurales, así que se pueden usar libremente en cualquier juego.
Uso:  python tools/make_textures.py      (necesita numpy y pillow)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "data" / "textures"
N = 256
TAU = np.pi * 2


def grid(n=N):
    a = (np.arange(n) + .5) / n * 2 - 1
    x, y = np.meshgrid(a, -a)            # y hacia arriba
    return x, y, np.hypot(x, y), np.arctan2(y, x)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(n, freq, seed, octaves=5, z=0.0, gain=.5):
    """Ruido de valor fractal, repetible (tileable) y animable con z."""
    out, amp, tot = np.zeros((n, n)), 1.0, 0.0
    for o in range(octaves):
        f = freq * 2 ** o
        rng = np.random.default_rng(seed + o * 101)
        # Cada punto de la rejilla oscila con z: anima sin saltos.
        ph, sp = rng.random((f, f)) * TAU, rng.uniform(.5, 1.5, (f, f))
        g = np.sin(ph + z * sp * (1 + o * .5)) * .5 + .5
        c = np.arange(n) / n * f
        i, t = c.astype(int), c % 1
        t = t * t * (3 - 2 * t)
        j = (i + 1) % f
        top = g[np.ix_(i, i)] * (1 - t) + g[np.ix_(i, j)] * t
        bot = g[np.ix_(j, i)] * (1 - t) + g[np.ix_(j, j)] * t
        out += amp * (top * (1 - t[:, None]) + bot * t[:, None])
        tot += amp
        amp *= gain
    return out / tot


def norm(a):
    return (a - a.min()) / (a.max() - a.min() + 1e-9)


def save(name, alpha, lum=None):
    a = np.clip(alpha, 0, 1)
    l = np.ones_like(a) if lum is None else np.clip(lum, 0, 1)
    im = Image.fromarray((np.dstack([l, a]) * 255 + .5).astype(np.uint8), "LA")
    im.save(OUT / f"{name}.png", optimize=True)


def border(n=N, w=.06):
    x, y, _, _ = grid(n)
    return ss(1, 1 - w, np.abs(x)) * ss(1, 1 - w, np.abs(y))


def draw(fn, n=N, blur=0.0, scale=4):
    im = Image.new("L", (n * scale, n * scale), 0)
    fn(ImageDraw.Draw(im), n * scale)
    im = im.resize((n, n), Image.LANCZOS)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im) / 255.0


def book(name, frame, n=128):
    """Flipbook 4x4: frame(i, n) -> (alfa, luminancia)."""
    A, L = np.zeros((n * 4, n * 4)), np.ones((n * 4, n * 4))
    for i in range(16):
        a, l = frame(i, n)
        r, c = divmod(i, 4)
        A[r * n:(r + 1) * n, c * n:(c + 1) * n] = a * border(n)
        if l is not None:
            L[r * n:(r + 1) * n, c * n:(c + 1) * n] = l
    save(name, A, L)


def glow_line(mask, tight=1.2, wide=6):
    im = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8))
    g1 = np.asarray(im.filter(ImageFilter.GaussianBlur(tight))) / 255
    g2 = np.asarray(im.filter(ImageFilter.GaussianBlur(wide))) / 255
    return np.clip(mask * .9 + g1 * .6 + g2 * 1.1, 0, 1)


# ------------------------------------------------------------------ básicos
def basics():
    x, y, r, th = grid()
    save("resplandor", np.clip(np.exp(-r * r * 5) - .0067, 0, 1) * ss(1, .8, r))
    save("punto", np.clip(ss(.32, .16, r) + .55 * np.exp(-r * r * 9) * ss(1, .7, r), 0, 1))
    save("disco", ss(.95, .86, r))
    save("chispa", np.clip(np.exp(-(x / .10) ** 2) * ss(1, .1, np.abs(y)) ** 1.5
                           + .3 * np.exp(-(x / .3) ** 2) * ss(1, .0, np.abs(y)) ** 2, 0, 1) * border())
    d = np.abs(x) ** .55 + np.abs(y) ** .55
    save("estrella", np.clip(ss(1, .35, d) + .5 * np.exp(-r * r * 14), 0, 1) * border())
    rng = np.random.default_rng(4)
    rays = np.zeros_like(r)
    for _ in range(26):
        a, w, l = rng.random() * TAU, rng.uniform(.02, .07), rng.uniform(.5, 1)
        dlt = np.abs((th - a + np.pi) % TAU - np.pi)
        rays += np.exp(-(dlt / w) ** 2) * ss(l, .05, r) * rng.uniform(.4, 1)
    save("destello", np.clip(rays * .8 + 1.2 * np.exp(-r * r * 22), 0, 1))
    cross = np.exp(-(y / .025) ** 2) * ss(1, 0, np.abs(x)) + .5 * np.exp(-(x / .02) ** 2) * ss(.6, 0, np.abs(y))
    save("lente", np.clip(cross + np.exp(-r * r * 30), 0, 1) * border())
    save("anillo", np.clip(np.exp(-((r - .8) / .035) ** 2) + .4 * np.exp(-((r - .8) / .1) ** 2), 0, 1) * ss(1, .94, r))
    n1 = np.interp((th + np.pi) / TAU * 512, np.arange(512), norm(fbm(512, 8, 7, 5)[100]), period=512)
    inner = ss(.35, .86, r) ** 2.4 * (.35 + .65 * n1)
    save("onda", np.clip(inner * ss(.95, .87, r) + .8 * np.exp(-((r - .88) / .02) ** 2), 0, 1))
    b = ss(.93, .9, r) * (.10 + .9 * ss(.55, .92, r) ** 3)
    b += .9 * np.exp(-(((x + .38) / .16) ** 2 + ((y - .42) / .1) ** 2) * 1.6)
    b += .35 * np.exp(-(((x - .4) / .1) ** 2 + ((y + .45) / .07) ** 2))
    save("burbuja", b)
    w = np.where(y < -.2, np.sqrt(np.clip(.36 - (y + .2) ** 2, 0, 1)), .6 * np.clip((.95 - y) / 1.15, 0, 1) ** 1.6)
    g = ss(.03, -.03, np.abs(x) - w * .75) * ss(-.86, -.8, y)
    # cola abajo: en modo Estirada la parte superior apunta hacia donde avanza
    save("gota", g[::-1], (.6 + .4 * ss(.5, 0, np.hypot(x + .15, y + .2)))[::-1])


# ------------------------------------------------------------------ formas
def shapes():
    x, y, r, th = grid()

    def flake(d, s):
        c = s / 2
        for k in range(6):
            a = k * TAU / 6
            u = np.array([np.cos(a), np.sin(a)])
            p = lambda t, off=0, l=0: tuple(c + s * .46 * (u * t + l * np.array([np.cos(a + off), np.sin(a + off)])))
            d.line([p(0), p(1)], fill=255, width=int(s * .022))
            for t, l in ((.35, .22), (.6, .28), (.82, .14)):
                for o in (1, -1):
                    d.line([p(t), p(t, o * 1.047, l)], fill=255, width=int(s * .018))
    f = draw(flake)
    save("copo", glow_line(f, 1, 5) * border())

    # hoja con nervadura
    w = .46 * np.sqrt(np.clip(1 - ((y) / .9) ** 2, 0, 1)) * (1 - .35 * y)
    leaf = ss(.02, -.02, np.abs(x) - w)
    vein = np.exp(-(x / .02) ** 2) + .5 * (np.abs(((y - np.abs(x) * .8) * 5) % 1 - .5) < .06)
    save("hoja", leaf, .72 + .28 * ss(-.5, .5, x) - .3 * np.clip(vein, 0, 1))

    px, py = x + .25 * y * y, y
    w = .5 * np.sin(np.clip((py + .9) / 1.8, 0, 1) * np.pi) ** .7 * (.75 + .25 * py)
    save("petalo", ss(.03, -.03, np.abs(px) - w), .75 + .25 * ss(-.9, .6, y))

    def feather(d, s):
        pts = [(.5, .04)]
        for t in np.linspace(.04, .8, 26):
            pts.append((.5 + .17 * np.sin(np.pi * (t / .8) ** .8) + .012 * (-1) ** int(t * 40), t))
        for t in np.linspace(.8, .04, 26):
            pts.append((.5 - .13 * np.sin(np.pi * (t / .8) ** .8), t))
        d.polygon([(a * s, b * s) for a, b in pts], fill=215)
        for t in np.linspace(.1, .75, 22):
            d.line([(.5 * s, (t + .05) * s), (.66 * s, t * s)], fill=150, width=s // 220)
            d.line([(.5 * s, (t + .05) * s), (.38 * s, t * s)], fill=150, width=s // 220)
        d.line([(.5 * s, .05 * s), (.5 * s, .97 * s)], fill=255, width=s // 70)
    save("pluma", draw(feather))

    def polyset(seed, thin):
        def fr(i, n):
            rng = np.random.default_rng(seed + i)
            k = rng.integers(5, 8)
            an = np.sort(rng.random(k)) * .7 + np.arange(k)
            an = an / k * TAU
            rad = rng.uniform(.55, .95, k)
            P = np.c_[np.cos(an) * rad * thin, np.sin(an) * rad]
            c = np.array([rng.uniform(-.15, .15) * thin, rng.uniform(-.2, .2)])
            im, lm = Image.new("L", (n * 4,) * 2, 0), Image.new("L", (n * 4,) * 2, 0)
            da, dl = ImageDraw.Draw(im), ImageDraw.Draw(lm)
            T = lambda q: (n * 4 * (q[0] * .47 + .5), n * 4 * (.5 - q[1] * .47))
            for j in range(k):
                a, b = P[j], P[(j + 1) % k]
                nx = np.arctan2(*(a + b)[::-1])
                sh = int(150 + 105 * np.cos(nx - 2.1))
                da.polygon([T(a), T(b), T(c)], fill=255)
                dl.polygon([T(a), T(b), T(c)], fill=sh)
            f = lambda m: np.asarray(m.resize((n, n), Image.LANCZOS)) / 255
            A = f(im)
            return A, np.where(A > .02, f(lm) / np.maximum(A, .05), 1)
        return fr
    book("roca", polyset(20, 1))
    book("cristal", polyset(60, .42))

    def hexa(d, s):
        for rad, wd in ((.44, .03), (.30, .014)):
            p = [(s * (.5 + rad * np.cos(k * TAU / 6)), s * (.5 + rad * np.sin(k * TAU / 6))) for k in range(7)]
            d.line(p, fill=255, width=int(s * wd), joint="curve")
    save("hexagono", glow_line(draw(hexa), 1, 7) * border())

    # corte de espada: media luna con vetas
    ang = (th + np.pi / 2) % TAU / TAU              # 0..1 a lo largo del arco
    body = ss(.42, .9, r) ** 1.5 * ss(.97, .91, r)
    taper = ss(0, .55, ang) * ss(.78, .66, ang)
    n = fbm(N, 4, 3, 4)
    streak = .55 + .45 * np.sin(r * 70 + n * 9)
    edge = np.exp(-((r - .9) / .03) ** 2)
    save("corte", np.clip(body * streak + edge, 0, 1) * taper)

    # grietas ramificadas
    rng = np.random.default_rng(12)

    def cracks(d, s):
        def walk(p, a, l, w, depth):
            for _ in range(int(l)):
                q = p + s * .035 * np.array([np.cos(a), np.sin(a)])
                if np.hypot(*(q - s / 2)) > s * .47:
                    return
                d.line([tuple(p), tuple(q)], fill=255, width=max(2, int(w)))
                p, a, w = q, a + rng.normal(0, .38), w * .9
                if depth and rng.random() < .3:
                    walk(p, a + rng.choice([-1, 1]) * rng.uniform(.5, 1), l * .5, w * .8, depth - 1)
        for k in range(9):
            walk(np.array([s / 2, s / 2]), k * TAU / 9 + rng.normal(0, .2), 15, s * .022, 3)
    save("grieta", np.clip(glow_line(draw(cracks), 1.2, 6) * ss(1, .5, r), 0, 1))

    n = fbm(N, 4, 9, 5)
    sp = np.sin(th * 3 + np.log(r + .05) * 7 + n * 2.5) * .5 + .5
    save("espiral", np.clip(sp ** 2 * ss(1, .55, r) * ss(.02, .3, r) + .25 * np.exp(-r * r * 8), 0, 1))

    n = np.interp((th + np.pi) / TAU * 512, np.arange(512), norm(fbm(512, 16, 77, 4)[31]), period=512)
    sp = ss(.0, .05, (.35 + .6 * n ** 1.5) - r)
    for _ in range(22):
        a, q = rng.random() * TAU, rng.uniform(.5, .88)
        sp = np.maximum(sp, ss(.02, 0, np.hypot(x - np.cos(a) * q, y - np.sin(a) * q) - rng.uniform(.015, .05)))
    save("salpicadura", sp, .75 + .25 * ss(.8, 0, r))

    ray = np.exp(-(x / (.12 + .45 * (1 - (y + 1) / 2))) ** 2 * 3) * ss(1, .7, y) * ss(-1, .4, y)
    save("rayo_luz", ray * border())


# ------------------------------------------------------------------ magia
def glyph(d, cx, cy, h, seed, w, rot=0.0):
    rng = np.random.default_rng(seed)
    pts = [(-.5, -1), (.5, -1), (-.5, 0), (.5, 0), (-.5, 1), (.5, 1), (0, -.5), (0, .5), (0, -1), (0, 1)]
    c, s = np.cos(rot), np.sin(rot)
    T = lambda p: (cx + h * (p[0] * c - p[1] * s), cy + h * (p[0] * s + p[1] * c))
    stem = [[(0, -1), (0, 1)], [(-.5, -1), (-.5, 1)], [(.5, -1), (.5, 1)]][rng.integers(3)]
    d.line([T(p) for p in stem], fill=255, width=w)
    for _ in range(rng.integers(2, 4)):
        a, b = rng.choice(len(pts), 2, replace=False)
        d.line([T(pts[a]), T(pts[b])], fill=255, width=w)


def magic():
    def circ(d, c, r, w):
        d.ellipse([c - r, c - r, c + r, c + r], outline=255, width=max(1, int(w)))

    def c1(d, s):
        c = s / 2
        for r, w in ((.485, .007), (.46, .003), (.36, .006), (.225, .005), (.09, .005)):
            circ(d, c, s * r, s * w)
        for k in range(24):
            a = k * TAU / 24
            glyph(d, c + s * .41 * np.cos(a), c + s * .41 * np.sin(a), s * .026, 100 + k, int(s * .005), a + np.pi / 2)
        for off in (0, np.pi / 3):
            p = [(c + s * .36 * np.cos(off + k * TAU / 3 - np.pi / 2), c + s * .36 * np.sin(off + k * TAU / 3 - np.pi / 2)) for k in range(4)]
            d.line(p, fill=255, width=int(s * .005))
        for k in range(6):
            a = k * TAU / 6 + np.pi / 6
            q = (c + s * .29 * np.cos(a), c + s * .29 * np.sin(a))
            circ2 = s * .035
            d.ellipse([q[0] - circ2, q[1] - circ2, q[0] + circ2, q[1] + circ2], fill=0, outline=255, width=int(s * .004))
            glyph(d, *q, s * .016, 300 + k, int(s * .004), a)
        p = [(c + s * .09 * np.cos(k * TAU / 4), c + s * .09 * np.sin(k * TAU / 4)) for k in range(5)]
        d.line(p, fill=255, width=int(s * .004))
    save("circulo_magico", glow_line(draw(c1, 512, scale=3), 1, 6))

    def c2(d, s):
        c = s / 2
        for r, w in ((.48, .012), (.33, .005), (.30, .003), (.14, .006)):
            circ(d, c, s * r, s * w)
        for k in range(48):
            a = k * TAU / 48
            l = .43 if k % 4 else .40
            d.line([(c + s * l * np.cos(a), c + s * l * np.sin(a)), (c + s * .46 * np.cos(a), c + s * .46 * np.sin(a))], fill=255, width=int(s * .004))
        for k in range(8):
            a = k * TAU / 8
            b = a + 3 * TAU / 8
            d.line([(c + s * .33 * np.cos(a), c + s * .33 * np.sin(a)), (c + s * .33 * np.cos(b), c + s * .33 * np.sin(b))], fill=255, width=int(s * .004))
        for k in range(12):
            a = (k + .5) * TAU / 12
            glyph(d, c + s * .37 * np.cos(a), c + s * .37 * np.sin(a), s * .02, 500 + k, int(s * .005), a + np.pi / 2)
        for k in range(8):
            a = (k + .5) * TAU / 8
            d.polygon([(c + s * .14 * np.cos(a - .15), c + s * .14 * np.sin(a - .15)), (c + s * .22 * np.cos(a), c + s * .22 * np.sin(a)),
                       (c + s * .14 * np.cos(a + .15), c + s * .14 * np.sin(a + .15))], outline=255, width=int(s * .004))
    save("sello_arcano", glow_line(draw(c2, 512, scale=3), 1, 6))

    book("runas", lambda i, n: (glow_line(draw(lambda d, s: glyph(d, s / 2, s / 2, s * .3, 900 + i, int(s * .06)), n), 1, 5), None))


# ------------------------------------------------------------------ flipbooks
def fluids():
    def smoke(i, n):
        x, y, r, th = grid(n)
        t = i / 15
        w = fbm(n, 3, 40, 4, z=t * 1.6) - .5
        w2 = fbm(n, 3, 50, 4, z=t * 1.6) - .5
        rr = np.hypot(x + w * .55, y + w2 * .55)
        d = ss(.86, .12, rr)
        det = fbm(n, 4, 60, 5, z=t * 2)
        a = np.clip(d * (.35 + 1.0 * det) - t * .22, 0, 1) * ss(1, .75, r)
        h = d * .7 + det * .8
        gy, gx = np.gradient(h)
        lum = .74 + (gy * 1 - gx * .7) * n * .05
        return a, np.clip(lum, .3, 1)
    book("humo", smoke)

    def fire(i, n):
        x, y, r, th = grid(n)
        t = i / 15
        # el ruido sube con el tiempo, la lengua se estrecha y se rompe
        nz = np.roll(fbm(n, 3, 80, 4, z=t * 2.5), -int(t * n * .55), 0)
        nz2 = np.roll(fbm(n, 4, 90, 4, z=t * 3), -int(t * n * .8), 0)
        yy = (y + 1) / 2
        xx = x + (nz - .5) * 1.1 * yy
        width = .62 * np.clip(1 - yy, 0, 1) ** .55 * ss(0, .16, yy)
        f = ss(1.0, .1, np.abs(xx) / (width + 1e-3))
        a = np.clip(f * 1.5 + (nz2 - .5) * 1.5 * (.3 + t) - t * .75, 0, 1) * ss(1, .8, r)
        return a, .45 + .55 * ss(.15, .9, a)
    book("fuego", fire)

    def boom(i, n):
        x, y, r, th = grid(n)
        t = i / 15
        w = fbm(n, 5, 113, 4, z=t * 1.5)
        w2 = fbm(n, 5, 120, 5, z=t * 1.5)
        R = .45 + .42 * (1 - (1 - t) ** 3)
        d = ss(R, R * .45, r + (w - .5) * .6)
        a = np.clip(d * 1.6 - ss(.25, 1, t) * (1.35 - w2), 0, 1) * ss(1, .85, r)
        heat = np.clip(1.0 - t * .85 - (w2 - .42) * 3.2 * (.55 + t * .6) - ss(R * .3, R, r) * .25, .10, 1)
        return a, heat
    book("explosion", boom)

    def bolt_pts(rng, a, b, rough):
        p = [np.array(a, float), np.array(b, float)]
        for _ in range(6):
            q = [p[0]]
            for u, v in zip(p, p[1:]):
                e = v - u
                q += [(u + v) / 2 + np.array([-e[1], e[0]]) * rng.normal(0, rough), v]
            p = q
        return p

    def bolt(i, n):
        rng = np.random.default_rng(700 + i)

        def f(d, s):
            m = bolt_pts(rng, (.5, .01), (.5, .99), .16)
            d.line([tuple(np.clip(q, .03, .97) * s) for q in m], fill=255, width=int(s * .024))
            for _ in range(4):
                k = rng.integers(8, 50)
                e = m[k] + [rng.choice([-1, 1]) * rng.uniform(.12, .32), rng.uniform(.08, .25)]
                d.line([tuple(np.clip(q, .06, .94) * s) for q in bolt_pts(rng, m[k], e, .2)], fill=200, width=int(s * .011))
        return glow_line(draw(f, n), .8, 5), None
    # el rayo debe tocar los bordes superior e inferior: sin borde vertical
    A = np.zeros((512, 512))
    for i in range(16):
        r, c = divmod(i, 4)
        x = grid(128)[0]
        A[r * 128:r * 128 + 128, c * 128:c * 128 + 128] = bolt(i, 128)[0] * ss(1, .85, np.abs(x))
    save("rayo", A)

    def arcs(i, n):
        rng = np.random.default_rng(800 + i)

        def f(d, s):
            for _ in range(rng.integers(3, 6)):
                a = rng.random() * TAU
                l = rng.uniform(.25, .44)
                d.line([tuple(q * s) for q in bolt_pts(rng, (.5, .5), (.5 + l * np.cos(a), .5 + l * np.sin(a)), .2)], fill=255, width=int(s * .017))
        r = grid(n)[2]
        return glow_line(draw(f, n), .8, 5) + .5 * np.exp(-r * r * 30), None
    book("arcos", arcs)

    def cloud(i, n):
        x, y, r, th = grid(n)
        rng = np.random.default_rng(300 + i)
        h = np.zeros((n, n))
        for _ in range(9):
            cx, cy, q = rng.uniform(-.45, .45), rng.uniform(-.2, .25), rng.uniform(.25, .45)
            h = np.maximum(h, np.sqrt(np.clip(q * q - (x - cx) ** 2 - (y - cy) ** 2, 0, None)))
        h += (fbm(n, 6, 310 + i, 4) - .5) * .12
        gy, gx = np.gradient(h)
        return ss(.02, .22, h), np.clip(.72 + (gy - gx * .5) * n * .06, .35, 1)
    book("nube", cloud)

    def dust(i, n):
        x, y, r, th = grid(n)
        a = fbm(n, 5, 400 + i, 5)
        return ss(.42, .8, a) * ss(1, .1, r) * 1.3, None
    book("polvo", dust)

    def digital(i, n):
        rng = np.random.default_rng(1000 + i)
        a = np.zeros((8, 8))
        for _ in range(rng.integers(1, 5)):
            q, w = rng.integers(1, 5, 2), rng.integers(1, 4, 2)
            a[q[0]:q[0] + w[0], q[1]:q[1] + w[1]] = rng.uniform(.4, 1)
        return np.kron(a, np.ones((n // 8, n // 8))), None
    book("digital", digital)


# ------------------------------------------------------------------ repetibles
def tileables():
    y, x = np.mgrid[0:N, 0:N] / N
    save("ruido", np.clip(norm(fbm(N, 4, 1, 6)), 0, 1))
    # panel hexagonal repetible: 4 columnas x 2 filas dobles (celda ~cuadrada)
    u, v = x * 4, y * 4 * 2 / np.sqrt(3) * (np.sqrt(3) / 2)
    s = np.array([1, 1.0])
    def hexd(px, py):
        px, py = np.abs(px), np.abs(py) * np.sqrt(3) / 1.0 * .5 * 1.1547
        return np.maximum(px, px * .5 + py * .866)
    a = hexd((u + .5) % 1 - .5, ((v / 2 + .5) % 1 - .5) * 2)
    b = hexd(u % 1 - .5, (v / 2 % 1 - .5) * 2)
    d = np.minimum(a, b)
    line = ss(.44, .50, d)
    save("panel_hex", np.clip(.10 + .22 * ss(.0, .5, d) + line, 0, 1))
    jit = np.random.default_rng(5).uniform(.12, .88, (25, 2))
    pts = (np.array([(i % 5, i // 5) for i in range(25)]) + jit) / 5
    f = np.full((2, N, N), 9.0)
    for p in pts:
        dx, dy = np.abs(x - p[0]), np.abs(y - p[1])
        dd = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy))
        f[1] = np.where(dd < f[0], f[0], np.minimum(f[1], dd))
        f[0] = np.minimum(f[0], dd)
    e = f[1] - f[0]
    save("energia", np.clip(np.exp(-e * 38) + .25 * np.exp(-e * 9), 0, 1))
    save("causticas", np.clip((norm(f[0]) ** 2.2) * 1.3, 0, 1))
    rng = np.random.default_rng(8)
    beam = np.zeros((N, N))
    for _ in range(46):
        c, w, l0, ln = rng.random(), rng.uniform(.003, .02), rng.random(), rng.uniform(.3, .9)
        dx = np.abs(x - c); dx = np.minimum(dx, 1 - dx)
        yy = (y - l0) % 1 / ln
        beam += np.exp(-(dx / w) ** 2) * np.where(yy < 1, np.sin(np.pi * np.clip(yy, 0, 1)), 0) * rng.uniform(.3, 1)
    save("haz", np.clip(.12 + beam, 0, 1))
    flow = fbm(N, 4, 21, 5)
    save("llamas", ss(.38, .75, np.abs(np.sin((flow * 2.2 + fbm(N, 4, 22, 5)) * np.pi)) ** 1.0 * fbm(N, 4, 23, 5) * 1.6))
    sc = .35 + .65 * (np.sin(y * TAU * 32) * .5 + .5)
    save("holograma", np.clip(sc * (.55 + .45 * (np.sin(y * TAU) * .5 + .5)), 0, 1))
    gx = np.maximum(ss(.93, .98, np.abs((x * 8 % 1) - .5) * 2), ss(.93, .98, np.abs((y * 8 % 1) - .5) * 2))
    save("rejilla", np.clip(.06 + gx, 0, 1))
    wind = fbm(N, 4, 31, 5)
    save("viento", ss(.55, .95, np.sin((y * 5 + wind * 1.6 + x * 1) * TAU) * .5 + .5) * (.3 + .7 * ss(.35, .7, fbm(N, 4, 33, 4))))


# -------------------------------------------------------------------- combate
def combat():
    # filo: x recorre el tajo, la parte superior es el borde cortante
    v = 1 - (np.arange(N) + .5) / N
    n = fbm(N, 4, 51, 5)
    lines = np.interp((v[:, None] + (n - .5) * .05) % 1 * 511, np.arange(512), norm(fbm(512, 16, 52, 4)[200]))
    y = np.repeat(v[:, None], N, 1)
    body = ss(0, .95, y) ** 1.7 * (.25 + .9 * lines ** 1.4)
    save("filo", np.clip(body + np.exp(-((y - .94) / .035) ** 2), 0, 1) * ss(1, .975, y))
    x, y, r, th = grid()
    w = .34 * np.clip((1 - y) / 2, 0, 1) ** .75 * ss(-1, -.2, y)
    st = np.interp((x / (w + 1e-3) * .5 + .5) * 255, np.arange(256), norm(fbm(256, 16, 53, 4)[40]))
    save("estocada", np.clip(ss(1, .5, np.abs(x) / (w + 1e-3)) * (.35 + .8 * st) + np.exp(-(x / .03) ** 2) * ss(1, .8, y) * ss(-1, 0, y), 0, 1) * border())
    rng = np.random.default_rng(33)

    def crack(d, s):
        x0 = s * .5
        p = np.array([x0, s * .01])
        while p[1] < s * .98:
            q = np.array([x0 + rng.normal(0, s * .035), p[1] + rng.uniform(.03, .08) * s])
            wd = int(s * .045 * np.sin(np.pi * np.clip(q[1] / s, .06, .94)) + s * .006)
            d.line([tuple(p), tuple(q)], fill=255, width=wd)
            if rng.random() < .75:
                a, b, sg = q.copy(), rng.uniform(.3, .9), rng.choice([-1, 1])
                for k in range(rng.integers(2, 6)):
                    e = a + s * .045 * np.array([sg * np.cos(b), np.sin(b)])
                    d.line([tuple(a), tuple(e)], fill=255, width=max(2, wd // (k + 2)))
                    a, b = e, b + rng.normal(0, .4)
            p = q
    save("fisura", glow_line(draw(crack), 1.2, 5) * border())

    def poly(i, n):
        g = np.random.default_rng(1200 + i)
        k = 3 if i % 4 else 4
        a = (np.arange(k) + g.uniform(-.28, .28, k)) / k * TAU + g.random() * TAU
        q = [(n * 4 * (.5 + .45 * np.cos(t) * m), n * 4 * (.5 + .45 * np.sin(t) * m)) for t, m in zip(a, g.uniform(.6, 1, k))]
        im, ed = Image.new("L", (n * 4,) * 2, 0), Image.new("L", (n * 4,) * 2, 0)
        ImageDraw.Draw(im).polygon(q, fill=255)
        ImageDraw.Draw(ed).line(q + q[:2], fill=255, width=n // 6, joint="curve")
        f = lambda m: np.asarray(m.resize((n, n), Image.LANCZOS)) / 255
        x, y, r, th = grid(n)
        return np.clip(f(im) * (.35 + .3 * ss(-1, 1, x * .6 + y)) + f(ed) * f(im), 0, 1), None
    book("poligono", poly)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    basics(); shapes(); magic(); fluids(); tileables(); combat()
    print(len(list(OUT.glob("*.png"))), "texturas")
