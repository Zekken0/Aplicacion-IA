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



# ---------------------------------------------------------- estilos de juegos
def styles():
    x, y, r, th = grid()

    def brush(i, n):
        g = np.random.default_rng(60 + i)
        x, y, r, th = grid(n)
        c = .22 * np.sin((x + 1) * 1.5 + i) - .1
        v = (y - c) / (.24 * np.sin(np.pi * np.clip((x + 1) / 2, 0, 1)) ** .4 + .03)
        bristle = np.interp((v + 1) / 2 * 255 + (fbm(n, 4, 70 + i) - .5) * 14, np.arange(256), norm(fbm(256, 32, 71 + i, 3)[10]))
        dry = ss(-1, 1, x)
        a = ss(1.05, .85, np.abs(v)) * ss(dry * .75 - .25, dry * .75 + .05, bristle)
        for _ in range(12):
            p = g.uniform(-.9, .9), g.uniform(-.7, .7)
            a = np.maximum(a, ss(.03, 0, np.hypot(x - p[0], y - p[1]) - g.uniform(.004, .03)))
        return a, None

    def ink(i, n):
        g = np.random.default_rng(90 + i)
        x, y, r, th = grid(n)
        k = norm(np.interp((th + np.pi) / TAU * 255, np.arange(256), norm(fbm(256, 16, 91 + i, 4)[33]), period=256))
        a = ss(.03, -.02, r - (.2 + .55 * k ** 3))
        for _ in range(30):
            t, q = g.random() * TAU, g.uniform(.35, .92)
            a = np.maximum(a, ss(.02, 0, np.hypot(x - np.cos(t) * q, y - np.sin(t) * q) - g.uniform(.004, .05) * (1.2 - q)))
        return a, None

    def two(name, fn, n=256):
        A = np.zeros((n * 2, n * 2))
        for i in range(4):
            q, c = divmod(i, 2)
            A[q * n:q * n + n, c * n:c * n + n] = fn(i, n)[0] * border(n)
        save(name, A)
    two("pincel", brush)
    two("tinta", ink)

    # ola: x recorre el arco (repetible); arriba, garras de espuma; debajo, franjas
    N2 = 512
    u = np.arange(N2) / N2
    v = 1 - (np.arange(256) + .5) / 256
    U, V = np.meshgrid(u, v)
    wob = .03 * np.sin(U * TAU * 3) + .02 * np.sin(U * TAU * 7 + 1)
    W = V + wob
    bands = (np.sin(W * 34) > -.15) * .42 + .1
    teeth = .74 + .13 * np.abs(np.sin(U * np.pi * 11)) ** .5 + .05 * np.abs(np.sin(U * np.pi * 29))
    foam = (W > teeth - .1) & (W < teeth + .05)
    lum = np.where(foam, 1.0, bands)
    for k in range(70):
        g = np.random.default_rng(500 + k)
        d = np.hypot((U - g.random()) * 2, V - g.uniform(.83, .97))
        s = g.uniform(.006, .018)
        lum = np.where(d < s, 1.0, lum)
        foam = foam | (d < s)
    a = np.where(foam, 1.0, ss(.0, .5, V) * (W < teeth))
    im = Image.fromarray((np.dstack([lum, a]) * 255).astype(np.uint8), "LA").filter(ImageFilter.GaussianBlur(.7))
    im.save(OUT / "ola.png", optimize=True)

    def fly(i, n):
        s = [1, .72, .34, .66][i]
        x, y, r, th = grid(n)
        X = np.abs(x) / s
        t, q = np.arctan2(y, X), np.hypot(X, y)
        up = ss(.03, -.03, q - .92 * np.clip(np.cos((t - .62) * 1.55), 0, 1) ** .6)
        lo = ss(.03, -.03, q - .66 * np.clip(np.cos((t + .75) * 1.8), 0, 1) ** .6)
        w = np.maximum(up, lo)
        vein = .55 + .45 * np.abs(np.sin(t * 9)) ** .4
        edge = ss(.45, .9, q)
        return np.clip(w * (vein * .65 + edge * .5) + np.exp(-(x / .035) ** 2) * ss(.5, .35, np.abs(y)), 0, 1), None
    two("mariposa", fly, 128)

    # vidrio roto: grietas radiales y anillos irregulares
    rng = np.random.default_rng(17)

    def glass(d, s):
        c, k = s / 2, 13
        an = np.sort(rng.random(k) * .6 + np.arange(k)) / k * TAU
        rings = [np.r_[rng.uniform(.8, 1.2, k) * q] for q in (.07, .17, .31, .46)]
        P = [[(c + s * q[j] * np.cos(an[j]), c + s * q[j] * np.sin(an[j])) for j in range(k)] for q in rings]
        for j in range(k):
            d.line([(c, c)] + [p[j] for p in P], fill=255, width=int(s * .006))
            for m, p in enumerate(P[:3]):
                if rng.random() < .8:
                    d.line([p[j], p[(j + 1) % k]], fill=220, width=int(s * .004))
                if rng.random() < .5:
                    d.line([p[j], P[m + 1][(j + 1) % k]], fill=170, width=int(s * .003))
    save("vidrio_roto", glow_line(draw(glass, 512, scale=2), 1, 5) * ss(1, .8, grid(512)[2]))

    n = norm(np.interp(r * 200 % 255, np.arange(256), norm(fbm(256, 16, 41, 4)[9])))
    sw = .55 + .45 * np.sin(th * 2 + r * 14)
    save("acrecion", ss(.34, .42, r) * ss(1, .5, r) ** 1.4 * (.3 + .9 * n) * (.45 + .75 * sw) + np.exp(-((r - .4) / .025) ** 2))
    cr = np.exp(-(x / .035) ** 2) * ss(1, .1, np.abs(y)) ** 1.5 + np.exp(-((y - .28) / .03) ** 2) * ss(.6, .05, np.abs(x)) ** 1.5
    save("cruz_luz", np.clip(cr + .55 * np.exp(-(x / .09) ** 2) * ss(1, 0, np.abs(y)) ** 2 + .7 * np.exp(-(x ** 2 + (y - .28) ** 2) * 26), 0, 1) * border())
    X, Y, R, T = grid(512)
    k = np.interp((T + np.pi) / TAU * 1023, np.arange(1024), norm(np.random.default_rng(3).random(1024) ** 5), period=1024)
    k2 = np.interp((T + np.pi) / TAU * 255, np.arange(256), np.random.default_rng(6).random(256), period=256)
    save("lineas_velocidad", ss(.12, .3, k) * ss(.42 + .3 * k2, .7 + .3 * k2, R) * ss(1, .93, R))

    def sword(d, s):
        P = lambda q: [(s * (.5 + a), s * b) for a, b in q]
        d.polygon(P([(0, .03), (.055, .16), (.05, .7), (-.05, .7), (-.055, .16)]), fill=235)
        d.polygon(P([(-.17, .69), (.17, .69), (.13, .735), (-.13, .735)]), fill=255)
        d.polygon(P([(-.025, .73), (.025, .73), (.02, .9), (-.02, .9)]), fill=200)
        d.ellipse([s * .465, s * .885, s * .535, s * .955], fill=255)
        d.line(P([(0, .06), (0, .69)]), fill=130, width=int(s * .012))
    save("espada", glow_line(draw(sword), 1, 6) * border())

    def geo(d, s):
        c = s / 2
        sq = lambda q, o: [(c + s * q * np.cos(o + j * TAU / 4), c + s * q * np.sin(o + j * TAU / 4)) for j in range(5)]
        for q, o, w in ((.47, 0, .012), (.40, 0, .005), (.33, np.pi / 4, .01), (.24, 0, .008), (.17, np.pi / 4, .006), (.09, 0, .012)):
            d.line(sq(q, o), fill=255, width=int(s * w), joint="curve")
        for j in range(4):
            a = j * TAU / 4
            d.line([(c + s * .24 * np.cos(a), c + s * .24 * np.sin(a)), (c + s * .40 * np.cos(a), c + s * .40 * np.sin(a))], fill=255, width=int(s * .008))
            b = a + np.pi / 4
            d.polygon([(c + s * (.30 * np.cos(b) + e * np.cos(b + f)), c + s * (.30 * np.sin(b) + e * np.sin(b + f))) for e, f in ((.04, 0), (.04, np.pi / 2), (.04, np.pi), (.04, -np.pi / 2))], fill=255)
    save("sello_geo", glow_line(draw(geo, 512, scale=3), 1, 6))

    # símbolo propio de alerta, a pinceladas
    def danger(d, s):
        for q, w in (([(.5, .1), (.17, .82)], .06), ([(.5, .1), (.83, .82)], .055), ([(.12, .8), (.88, .8)], .065), ([(.5, .34), (.5, .58)], .07)):
            pts = [np.array(q[0]) + (np.array(q[1]) - q[0]) * t for t in np.linspace(-.04, 1.04, 160)]
            for t, p in zip(np.linspace(0, 1, 160), pts):
                m = s * w * (.55 + .5 * np.sin(np.pi * (.15 + .75 * t))) * .62
                d.ellipse([p[0] * s - m, p[1] * s - m, p[0] * s + m, p[1] * s + m], fill=255)
        d.ellipse([s * .455, s * .64, s * .545, s * .73], fill=255)
    a = draw(danger)
    save("sello_peligro", glow_line(a * ss(.24, .4, fbm(N, 16, 5, 3) + .1), .8, 7) * border())



# ------------------------------------------------------------------ portales
def portals():
    """Siluetas (se rellenan con un mundo) y sus bordes luminosos, a 512 px."""
    n = 512
    x, y, r, th = grid(n)

    def pair(name, d):
        """d: distancia con signo aproximada (negativa dentro)."""
        save(f"forma_{name}", ss(.012, -.012, d))
        nz = fbm(n, 6, 610, 4)
        save(f"borde_{name}", np.clip(np.exp(-(d / .012) ** 2) + .65 * np.exp(-(np.abs(d) / .05)) * (.5 + nz) + .3 * np.exp(-(np.abs(d) / .13)) * nz, 0, 1) * border(n))
    # grieta: desgarro vertical de bordes quebrados
    rng = np.random.default_rng(44)
    ys = np.linspace(-1, 1, 23)
    side = lambda s: np.interp(y[:, 0], ys, s * (.34 * np.clip(np.cos(ys * 1.62), 0, 1) ** 1.2 + rng.uniform(-.09, .09, 23)) * (np.abs(ys) < .86) + 0)
    mid = np.interp(y[:, 0], ys, rng.uniform(-.07, .07, 23))
    a, b = np.maximum(side(1), 0) + mid, np.minimum(side(-1), 0) + mid
    pair("grieta", np.maximum(np.maximum(x - a[:, None], b[:, None] - x), np.abs(y) - .84) + np.where((a - b)[:, None] < .02, .02, 0))
    pair("puerta", np.maximum(np.abs(x) - .5, np.abs(y) - .82))
    arch = np.where(y > .3, np.hypot(x, y - .3) - .52, np.maximum(np.abs(x) - .52, -.86 - y))
    pair("arco", arch)
    pair("ovalo", (np.hypot(x / .55, y / .88) - 1) * .62)
    # bloques: textura cuadriculada de remolinos, repetible, al estilo de los mundos de cubos
    m = 32
    g = np.random.default_rng(9)
    v, u = np.mgrid[0:m, 0:m] / m * TAU
    q = np.sin(u + 1.7 * np.sin(v + .5)) * .5 + np.sin(2 * v + 1.3 * np.sin(u)) * .35 + g.random((m, m)) * .5
    q = np.floor(norm(q) * 6) / 5
    im = Image.fromarray((np.dstack([np.full((m, m), 255), 60 + q * 195])).astype(np.uint8), "LA").resize((256, 256), Image.NEAREST)
    im.save(OUT / "bloques.png", optimize=True)

    # dragón y fénix: siluetas de energía dibujadas con trazos propios
    def dragon(d, s):
        t = np.linspace(0, 1, 90)
        px, py = .5 + .20 * np.sin(t * 9) * (1 - t * .25), .90 - .66 * t
        for k, (a, b) in enumerate(zip(px, py)):
            w = s * (.012 + .050 * np.sin(np.pi * min(1, t[k] * 1.05)) ** .8)
            d.ellipse([a * s - w, b * s - w, a * s + w, b * s + w], fill=205)
            if k % 5 == 0 and k:
                nx, ny = py[k] - py[k - 1], -(px[k] - px[k - 1])
                l = np.hypot(nx, ny) + 1e-6
                for q in (1, -1):
                    d.polygon([(a * s + q * nx / l * w, b * s + q * ny / l * w), (a * s + q * nx / l * w * 2.3, (b + .02) * s + q * ny / l * w * 2.3), ((a + .015) * s + q * nx / l * w, (b + .035) * s + q * ny / l * w)], fill=255)
        hx, hy = px[-1], py[-1]
        P = lambda pts: [((hx + a) * s, (hy + b) * s) for a, b in pts]
        d.polygon(P([(-.05, .05), (.05, .05), (.085, -.03), (.055, -.085), (.022, -.16), (0, -.175), (-.022, -.16), (-.055, -.085), (-.085, -.03)]), fill=240)
        for q in (1, -1):
            d.polygon(P([(q * .05, -.02), (q * .20, .06), (q * .15, .10), (q * .06, .03)]), fill=255)
            d.line(P([(q * .03, -.12), (q * .15, -.17), (q * .22, -.12)]), fill=255, width=int(s * .008))
            d.polygon(P([(q * .02, -.055), (q * .055, -.075), (q * .045, -.04)]), fill=0)
    save("dragon", glow_line(draw(dragon, 512, scale=2) * (.7 + .5 * fbm(n, 8, 71)), 1, 8) * border(n))

    def fenix(d, s):
        P = lambda pts: [((.5 + a) * s, (.5 + b) * s) for a, b in pts]
        for q in (1, -1):
            for k in range(9):
                a = .15 + k * .13
                l = .47 - .025 * k
                tip = (q * l * np.cos(a), -l * np.sin(a) * 1.0 + .02 + k * .012)
                d.polygon(P([(q * .03, .02 + k * .006), (q * (l * .55) * np.cos(a + .10), -(l * .55) * np.sin(a + .10)), tip, (q * (l * .6) * np.cos(a - .09), -(l * .6) * np.sin(a - .09) + .03)]), fill=int(150 + 11 * k))
        for k in range(-3, 4):
            d.polygon(P([(k * .012 - .01, .08), (k * .055, .46 - abs(k) * .045), (k * .012 + .012, .08)]), fill=215)
        d.polygon(P([(-.045, .10), (.045, .10), (.05, -.05), (.02, -.19), (0, -.24), (-.02, -.19), (-.05, -.05)]), fill=255)
        for k in (-1, 0, 1):
            d.line(P([(0, -.22), (k * .05, -.31)]), fill=255, width=int(s * .008))
    save("fenix", glow_line(draw(fenix, 512, scale=2) * (.6 + .6 * fbm(n, 8, 72)), 1, 8) * border(n))



# ------------------------------------------------------------------ energía plegada y fuego de pétalos
def resonance():
    n = 512
    y, x = np.mgrid[0:n, 0:n] / n
    # hilos: líneas finas paralelas de brillo desigual, repetibles a lo largo
    rng, out = np.random.default_rng(21), np.zeros((n, n))
    for k in range(34):
        c = (k + .5) / 34 + .004 * np.sin(2 * np.pi * (x * rng.integers(1, 4) + rng.random()))
        lum = rng.uniform(.25, 1) * (.55 + .45 * np.sin(2 * np.pi * (x * rng.integers(1, 5) + rng.random())))
        out += lum * np.exp(-((y - c) / .0042) ** 2)
    veil = .10 + .10 * np.sin(2 * np.pi * (x + y * 2)) + .22 * np.exp(-((y - .82) / .07) ** 2)
    save("hilos", np.clip((out + veil), 0, 1) * ss(0, .16, y) * ss(1, .90, y))
    # flor de fuego: lenguas radiales con filo brillante e hilos interiores
    gx, gy, r, th = grid(n)

    from scipy.ndimage import map_coordinates

    def flower(name, seed, inner, reach, lobes):
        """Pétalos de energía: silueta en lenguas, filo encendido e hilos que nacen del centro."""
        g = np.random.default_rng(seed)
        a, base = th / TAU % 1, fbm(n, 4, seed + 5, 5)
        polar = lambda u, v, off: map_coordinates(base, [((v + off) * n) % n, (a * u * n) % n], order=1, mode="wrap")
        edge = sum(np.cos(TAU * (a * f + g.random()) + 1.1 * np.sin(TAU * (a * 2 + g.random())) + 1.5 * (r - .5) * s) * w
                   for f, w, s in ((lobes, 1, 1), (lobes + 4, .8, -1), (lobes * 2 + 1, .55, 2), (lobes * 4 + 3, .22, -2)))
        edge = norm(edge)
        rim = inner + (reach - inner) * edge ** 1.15
        d = r - rim
        f1, f2 = norm(polar(3, r * .12, .1)), norm(polar(6, r * .10, .6))
        thread = np.exp(-(np.abs(f1 - .5) / .035) ** 2) + .7 * np.exp(-(np.abs(f2 - .5) / .05) ** 2)
        body = ss(.02, -.05, d)
        glow = np.exp(-(d / .030) ** 2) + .45 * np.exp(-np.abs(d) / .07)
        depth = np.clip(r / np.maximum(rim, 1e-3), 0, 1)
        v = body * (.03 + .34 * depth ** 4 + .80 * thread * (.25 + .75 * ss(.10, .75, depth)) + .16 * f1 * f2) + glow * (.35 + .65 * edge)
        if name == "corona_fuego":
            v = v * ss(inner * .55, inner * 1.15, r)
        save(name, np.clip(v, 0, 1) * border(n))
    flower("flor_fuego", 31, .34, .95, 7)
    flower("corona_fuego", 47, .55, .95, 9)
    save("pixel", ss(.80, .74, np.maximum(np.abs(gx), np.abs(gy))) * (.75 + .25 * ss(.5, .74, np.maximum(np.abs(gx), np.abs(gy)))))



# ------------------------------------------------------------------ sol, grietas y tinta
def cosmic():
    from scipy.ndimage import gaussian_filter, map_coordinates
    n = 512
    x, y, r, th = grid(n)
    a = th / TAU % 1

    def polar(seed, u, v, base=4, off=0.0):
        """Ruido estirado en radios: u repeticiones alrededor, v hacia fuera."""
        b = fbm(n, base, seed, 5)
        return norm(map_coordinates(b, [((np.broadcast_to(v, a.shape) + off) * n) % n, (a * u * n) % n], order=1, mode="wrap"))

    def line(px, py, w, lum=1.0, out=None):
        """Trazo suave de grosor variable (coordenadas -1..1)."""
        t = np.linspace(0, 1, 420)
        k = np.linspace(0, 1, len(px))
        X, Y, Wd = np.interp(t, k, px), np.interp(t, k, py), np.interp(t, np.linspace(0, 1, len(w)), w)
        canvas = np.zeros((n, n))
        for i in range(len(t)):
            cx, cy, q = (X[i] + 1) * n / 2, (1 - Y[i]) * n / 2, max(Wd[i] * n / 2, .5)
            R = int(q * 4) + 2
            x0, x1, y0, y1 = max(0, int(cx) - R), min(n, int(cx) + R), max(0, int(cy) - R), min(n, int(cy) + R)
            if x0 < x1 and y0 < y1:
                gy, gx = np.mgrid[y0:y1, x0:x1]
                canvas[y0:y1, x0:x1] = np.maximum(canvas[y0:y1, x0:x1], np.exp(-((gx - cx) ** 2 + (gy - cy) ** 2) / (q * q * 1.3)) * lum)
        return canvas

    g = np.random.default_rng(77)
    # corona solar: borde rugoso, llamaradas y bucles de plasma
    rim = .56 + .05 * polar(1, 3, .1) + .13 * polar(2, 5, .3) ** 3
    d = r - rim
    v = np.exp(-(np.abs(r - .565) / .022) ** 2) + .85 * ss(.06, -.02, d) * ss(.50, .56, r) * (.35 + .9 * polar(3, 6, r * .5)) + .35 * np.exp(-np.clip(r - .56, 0, 9) / .10) * (r > .55)
    for f0, span, h in ((.20, .040, .33), (.44, .050, .28), (.70, .030, .20), (.86, .036, .24), (.06, .022, .16)):
        q = np.linspace(0, np.pi, 40)
        for k in range(3):
            ang = (f0 - span * np.cos(q) * (1 - .12 * k)) * TAU
            rad = .55 + (h * (1 - .13 * k)) * np.sin(q) ** .8 + .012 * np.sin(q * 7 + k)
            v = np.maximum(v, line(rad * np.cos(ang), rad * np.sin(ang), [.011, .006, .006, .011], .95 - .2 * k))
    save("corona_solar", np.clip(v, 0, 1) * border(n))
    # plasma: superficie de estrella, repetible
    p, q = fbm(n, 4, 91, 6), fbm(n, 9, 92, 5)
    cell = 1 - np.abs(2 * p - 1)
    v = norm(cell ** 2.2 * .7 + q * .55)
    save("plasma_solar", .25 + .75 * ss(.18, .85, v), np.ones((n, n)))
    # galaxia de fuego: brazos que caen hacia el centro
    sp = a * 5 + 1.35 * np.log(r + .06) + .30 * (polar(5, 2, r * .3) - .5)
    arm = np.abs(((sp % 1) - .5) * 2)
    fil = polar(6, 6, r * .9 + a * .0, 5)
    v = ss(.55, 1, arm) ** 1.2 * (.25 + 1.1 * fil ** 1.6) * ss(1, .55, r) * ss(.02, .16, r) + .8 * np.exp(-(r / .10) ** 2)
    save("galaxia_fuego", np.clip(v * 1.25, 0, 1) * border(n))
    # anillo áspero: frente de onda que raspa el suelo
    e = .80 + .10 * polar(7, 9, .2) + .06 * polar(8, 16, .4)
    d = r - e
    v = np.exp(-(d / .012) ** 2) + ss(.0, -.55, d) * 0 + ss(.01, -.02, d) * np.exp(np.clip(d, -1, 0) / .20) * (.18 + .62 * polar(9, 12, r * .22) ** 1.7)
    save("onda_aspera", np.clip(v, 0, 1) * border(n))
    # grietas de rayo que salen del centro, con ramas
    v = np.zeros((n, n))
    for k in range(9):
        ang, px, py = k / 9 * TAU + g.uniform(-.25, .25), [0.0], [0.0]
        L = g.uniform(.62, .95)
        for s in range(15):
            ang += g.normal(0, .34)
            aim = k / 9 * TAU
            ang += (aim - ang) * .22
            px.append(px[-1] + np.cos(ang) * L / 15)
            py.append(py[-1] + np.sin(ang) * L / 15)
        v = np.maximum(v, line(px, py, [.020, .013, .009, .003]))
        for b in g.choice(range(4, 13), 3, replace=False):
            aa, bx, by = ang + g.choice([-1, 1]) * g.uniform(.6, 1.2), [px[b]], [py[b]]
            for s in range(6):
                aa += g.normal(0, .5)
                bx.append(bx[-1] + np.cos(aa) * .045)
                by.append(by[-1] + np.sin(aa) * .045)
            v = np.maximum(v, line(bx, by, [.008, .002], .8))
    save("grietas_rayo", np.clip(v + .55 * gaussian_filter(v, 5) + .35 * gaussian_filter(v, 14), 0, 1) * border(n))
    # columna de fuego: láminas verticales repetibles en vertical
    yy, xx = np.mgrid[0:n, 0:n] / n
    b1, b2 = fbm(n, 3, 101, 5), fbm(n, 6, 102, 5)
    wv = map_coordinates(b1, [(yy * .5 * n) % n, (xx * 2 * n) % n], order=1, mode="wrap")
    f = np.abs(np.sin(np.pi * (xx * 4 + 1.6 * (b1 - .5) + .8 * (wv - .5))))
    v = (1 - f) ** 2.6 + .45 * ss(.45, .9, b2) + .25 * b1
    save("laminas_fuego", np.clip(v, 0, 1))
    # tinta: pincelada húmeda con borde encendido e hilos
    u, w = xx, (yy - .5) * 2
    edge = .46 + .30 * norm(fbm(n, 5, 111, 5)) + .10 * np.sin(u * 9)
    d = np.abs(w + .10 * np.sin(u * 5 + 1)) - edge * ss(0, .10, u) * ss(1, .72, u)
    fib = norm(map_coordinates(fbm(n, 4, 112, 5), [(w * 1.6 * n) % n, (u * .5 * n) % n], order=1, mode="wrap"))
    v = ss(.02, -.05, d) * (.22 + .75 * fib ** 1.6) + .95 * np.exp(-(d / .022) ** 2) * ss(0, .1, u) * ss(1, .8, u)
    save("pincelada_tinta", np.clip(v, 0, 1) * ss(1, .97, u) * ss(0, .03, u))
    # siluetas de portal: gota irregular y rasgadura alta
    def shape(name, right, left, w=.010):
        rows = np.linspace(-1, 1, len(right))
        R, Lf = np.interp(-y[:, 0], rows, right)[:, None], np.interp(-y[:, 0], rows, left)[:, None]
        d = np.maximum(x - R, Lf - x)
        d = gaussian_filter(d, 1.2)
        inside = (R - Lf) > .004
        save(f"forma_{name}", ss(.006, -.006, d) * inside)
        save(f"borde_{name}", np.clip((np.exp(-(d / w) ** 2) + .40 * np.exp(-np.abs(d) / .045)) * ss(0, .02, R - Lf + .03), 0, 1) * border(n))
    # de arriba abajo
    shape("gota", [.0, .10, .30, .46, .58, .60, .52, .44, .40, .34, .20, .0], [.0, -.22, -.40, -.52, -.56, -.54, -.50, -.46, -.40, -.26, -.06, .0], .016)
    shape("rasgadura", [.20, .23, .20, .32, .27, .40, .36, .46, .30, .33, .16, .20, .05, .08, .0], [.20, .15, .06, .04, -.08, -.02, -.14, -.12, -.33, -.20, -.22, -.12, -.14, -.05, .0])
    # contornos: remolino de líneas finas para el fondo de un portal
    warp = polar(13, 2, r * .2) - .5
    c = r * 7.5 - a * 1.0 + warp * .9 + .25 * np.sin(th * 3)
    ln = np.exp(-((np.abs((c % 1) - .5)) / .050) ** 2) * (.35 + .65 * polar(14, 2, .3)) + .5 * np.exp(-((np.abs(((c * 1.7 + .3) % 1) - .5)) / .035) ** 2) * polar(15, 3, .1) ** 2
    save("contornos", np.clip(ln, 0, 1) * ss(.03, .22, r) * border(n))
    # grieta larga en el suelo
    px = np.linspace(-.95, .95, 24)
    py = np.cumsum(g.normal(0, .045, 24))
    py -= np.linspace(py[0], py[-1], 24)
    v = line(px, py, [.003, .022, .045, .030, .012, .002])
    for b in (5, 9, 14, 18):
        s = g.choice([-1, 1])
        v = np.maximum(v, line([px[b], px[b] + .10, px[b] + .20], [py[b], py[b] + s * .09, py[b] + s * .13], [.016, .008, .001]))
    save("grieta_larga", ss(.25, .55, v) * border(n))
    # esquirla de cristal facetada
    tri = np.maximum.reduce([x * np.cos(q) + y * np.sin(q) - o for q, o in ((.3, .52), (1.75, .78), (2.9, .44), (4.1, .50), (5.4, .60))])
    fac = np.where(x * .8 + y * .35 > .05, .55, .30) + np.where(y - x * .5 > .18, .22, 0)
    save("esquirla", np.clip(ss(.01, -.01, tri) * fac + .9 * np.exp(-(tri / .014) ** 2) + .35 * np.exp(-((x * .8 + y * .35 - .05) / .008) ** 2) * (tri < 0), 0, 1) * border(n))



# ------------------------------------------------------------------ emblemas, bandas y dibujos técnicos
def emblems():
    from scipy.ndimage import gaussian_filter

    def neon(name, fn, w=512, h=512, glow=7, fill=0.0, wrap=False):
        """Dibujo de líneas con halo de neón. fn(d, W, H, k) recibe coordenadas 0-1."""
        K = 3
        im = Image.new("L", (w * K, h * K), 0)
        d = ImageDraw.Draw(im)

        class T:
            def pts(self, p):
                return [(x * w * K, y * h * K) for x, y in p]

            def line(self, p, t=.008, v=255, close=False):
                q = self.pts(p + [p[0]] if close else p)
                d.line(q, fill=v, width=max(1, int(t * h * K)), joint="curve")
                for x, y in q:
                    r = t * h * K / 2
                    d.ellipse([x - r, y - r, x + r, y + r], fill=v)

            def poly(self, p, v=255):
                d.polygon(self.pts(p), fill=v)

            def dot(self, x, y, r, v=255, ry=None):
                rx, ry = r * h * K, (ry or r) * h * K
                d.ellipse([x * w * K - rx, y * h * K - ry, x * w * K + rx, y * h * K + ry], fill=v)

            def ring(self, x, y, r, t=.008, v=255, a0=0, a1=360):
                q = r * h * K
                d.arc([x * w * K - q, y * h * K - q, x * w * K + q, y * h * K + q], a0, a1, fill=v, width=max(1, int(t * h * K)))
        fn(T())
        a = np.asarray(im.resize((w, h), Image.LANCZOS)) / 255
        mode = ("nearest", "wrap") if wrap else "nearest"
        halo = gaussian_filter(a, glow, mode=mode) * 1.4 + gaussian_filter(a, glow * 2.6, mode=mode) * .9
        out = np.clip(a + halo * .55, 0, 1)
        if not wrap:
            out = out * border(n=w) if w == h else out
        save(name, out)
    R = np.random.default_rng(55)
    cs = lambda f, r, x=.5, y=.5: (x + r * np.cos(f), y + r * np.sin(f))

    def note(d, x, y, s, double=False, k=1.0):
        """Nota musical; k corrige la proporción en las bandas anchas."""
        d.dot(x, y, .16 * s, ry=.115 * s)
        d.line([(x + .145 * s * k, y - .02 * s), (x + .145 * s * k, y - .80 * s)], .045 * s)
        if double:
            d.dot(x + .55 * s * k, y - .08 * s, .16 * s, ry=.115 * s)
            d.line([(x + .695 * s * k, y - .10 * s), (x + .695 * s * k, y - .88 * s)], .045 * s)
            d.poly([(x + .125 * s * k, y - .80 * s), (x + .715 * s * k, y - .90 * s), (x + .715 * s * k, y - .74 * s), (x + .125 * s * k, y - .64 * s)])
        else:
            d.line([(x + .145 * s * k, y - .80 * s), (x + .30 * s * k, y - .60 * s), (x + .36 * s * k, y - .42 * s)], .05 * s)
    neon("nota", lambda d: note(d, .30, .80, .72, True), 256, 256, 5)

    def staff(d):
        for k in range(5):
            d.line([(-.01, .30 + .10 * k), (1.01, .30 + .10 * k)], .010, 200)
        for i, x in enumerate(np.arange(8) / 8 + .05):
            note(d, x, .70 - .10 * ((i * 3) % 5), .30, i % 3 == 0, .25)
        d.line([(.985, .30), (.985, .70)], .02)
    neon("pentagrama", staff, 1024, 256, 4, wrap=True)

    def circuit(d):
        for x, v in ((.03, 255), (.97, 255), (.07, 110), (.93, 110)):
            d.line([(x, -.01), (x, 1.01)], .010 if v > 200 else .005, v)
        d.line([(.5, .02), (.5, .40)], .022)
        d.line([(.5, .58), (.5, .96)], .022)
        for s in (1, -1):
            m = lambda p: [(.5 + s * x, y) for x, y in p]
            d.line(m([(.10, .05), (.10, .30), (.19, .37), (.19, .62), (.11, .70), (.11, .95)]), .008)
            d.line(m([(.05, .44), (.05, .52), (.26, .52)]), .006, 190)
            d.line(m([(.26, .10), (.26, .24), (.33, .30), (.33, .80)]), .005, 150)
            for x, y in ((.10, .05), (.11, .95), (.26, .10), (.33, .80), (.26, .52)):
                d.dot(.5 + s * x, y, .012)
            d.poly(m([(.19, .40), (.22, .43), (.22, .57), (.19, .60)]), 200)
    neon("circuito", circuit, 512, 512, 5, wrap=True)

    def facets(d):
        y = 0
        for h in (.11, .06, .16, .08, .12, .05, .17, .09, .16):
            a, b = y + .012, y + h - .012
            for x0, x1 in ((.0, .46), (.54, 1.0)):
                sk = .07
                p = [(x0 + .02, a + sk * (1 if x0 else 0) * .6), (x1 - .02, a + sk * (0 if x0 else 1) * .6), (x1 - .02, b), (x0 + .02, b)]
                d.line(p, .007, int(R.uniform(140, 255)), True)
                if R.random() < .55:
                    d.poly(p, int(R.uniform(25, 85)))
            y += h
        d.line([(.5, -.01), (.5, 1.01)], .012, 230)
    neon("facetas", facets, 512, 512, 5, wrap=True)

    def lotus(d):
        for n, r, w, v in ((8, .40, .20, 255), (8, .24, .26, 210)):
            for k in range(n):
                f = k / n * TAU + (.39 if r < .3 else 0)
                side = [cs(f - w * np.sin(np.pi * t) ** .9, r * t) for t in np.linspace(.12, 1, 18)]
                other = [cs(f + w * np.sin(np.pi * t) ** .9, r * t) for t in np.linspace(1, .12, 18)]
                d.line(side + other, .009, v)
        d.ring(.5, .5, .07, .010)
        for k in range(16):
            d.dot(*cs(k / 16 * TAU, .455), .008)
    neon("loto", lotus, glow=6)

    def hud(d):
        for r, t, segs in ((.44, .012, ((10, 95), (120, 150), (170, 260), (285, 350))), (.36, .030, ((0, 40), (60, 75), (100, 170), (200, 215), (240, 320))), (.27, .008, ((0, 360),)), (.20, .018, ((20, 110), (140, 230), (260, 350)))):
            for a, b in segs:
                d.ring(.5, .5, r, t, 255 if t < .02 else 150, a, b)
        for k in range(48):
            f = k / 48 * TAU
            d.line([cs(f, .315), cs(f, .33 if k % 4 else .345)], .005, 200)
    neon("anillo_tec", hud, glow=6)

    def pumpkin(d):
        for k, w in ((0, .11), (1, .23), (2, .34)):
            q = np.linspace(0, TAU, 60)
            for s in ((1, -1) if k else (1,)):
                cx = .5 + s * (0, .11, .20)[k]
                d.line([(cx + (.13, .14, .135)[k] * np.cos(a), .57 + (.235, .225, .19)[k] * np.sin(a)) for a in q if k == 0 or s * np.cos(a) > -.35], .010, (150, 200, 255)[k])
        d.line([(.47, .34), (.46, .25), (.40, .19), (.46, .17), (.53, .23), (.55, .34)], .012)
        d.line([(.53, .24), (.62, .20), (.66, .24)], .008)
    neon("calabaza", pumpkin, glow=6)

    def grin(d):
        for s in (1, -1):
            d.poly([(.5 + s * .06, .56), (.5 + s * .22, .44), (.5 + s * .21, .57), (.5 + s * .12, .60)])
        up = [(.27, .63), (.34, .67), (.38, .645), (.43, .685), (.47, .66), (.53, .66), (.57, .685), (.62, .645), (.66, .67), (.73, .63)]
        dn = [(.69, .73), (.63, .755), (.59, .72), (.54, .775), (.5, .74), (.46, .775), (.41, .72), (.37, .755), (.31, .73)]
        d.poly(up + dn)
    neon("calabaza_cara", grin, glow=8)

    def eye(d):
        d.line([(.5, .22), (.76, .66), (.24, .66)], .014, 255, True)
        q = np.linspace(0, 1, 30)
        d.line([(.33 + .34 * t, .52 - .085 * np.sin(np.pi * t)) for t in q] + [(.67 - .34 * t, .52 + .075 * np.sin(np.pi * t)) for t in q], .010)
        d.ring(.5, .518, .052, .010)
        d.dot(.5, .518, .024)
        for f in (-2.6, -2.2, -1.85, -1.3, -.95, -.55, .75, 1.15, 1.57, 2.0, 2.4):
            d.line([cs(f, .34, y=.5), cs(f, .42, y=.5)], .014, 220)
    neon("ojo_piramide", eye, glow=7)

    def bow(d):
        for s in (1, -1):
            d.line([(.5 + s * x, y) for x, y in ((.04, .46), (.16, .33), (.32, .29), (.38, .40), (.33, .53), (.17, .53), (.04, .49))], .022)
            d.line([(.5 + s * x, y) for x, y in ((.03, .52), (.10, .64), (.20, .78), (.13, .76), (.09, .82), (.02, .58))], .018)
            d.line([(.5 + s * .06, .47), (.5 + s * .22, .42)], .012, 180)
        d.dot(.5, .485, .052)
    neon("lazo", bow, 256, 256, 5)

    def pearl(d):
        d.dot(.5, .33, .115)
        d.ring(.5, .33, .155, .008, 190)
        for s in (1, -1):
            d.line([(.5 + s * x, y) for x, y in ((.0, .70), (.12, .69), (.21, .62), (.23, .54), (.17, .52), (.12, .57), (.02, .59))], .022)
            d.line([(.5 + s * x, y) for x, y in ((.05, .76), (.20, .75), (.29, .66))], .012, 200)
    neon("perla", pearl, glow=8)

    def sun(d):
        p = []
        for k in range(24):
            p.append(cs(k / 24 * TAU, .38 if k % 2 == 0 and k % 4 == 0 else .28 if k % 2 == 0 else .20))
        d.line(p, .012, 255, True)
        d.ring(.5, .5, .13, .008, 200)
        d.dot(.5, .5, .06)
    neon("sol_flor", sun, glow=7)

    # estrella con trama de puntos
    n = 512
    x, y, r, th = grid(n)
    f = np.abs(((th / TAU * 5 + .25) % 1) - .5) * 2
    edge = .20 + .24 * f ** 1.4
    d = r - edge
    u, v = (np.arange(n) % 12 - 5.5) / 12, (np.arange(n)[:, None] % 12 - 5.5) / 12
    rad = .46 * np.clip(np.exp(-np.abs(d) / .16) * (d > 0), 0, 1) * ss(.95, .55, r)
    dots = ss(.03, -.03, np.hypot(u, v) - rad)
    save("estrella_trama", np.clip(np.exp(-(d / .012) ** 2) + .4 * np.exp(-np.abs(d) / .04) + dots * .75, 0, 1) * border(n))

    # bandas para muros circulares: 1024 x 256, repetibles
    def houses(d):
        x = 0.0
        for k in range(7):
            w, h = R.uniform(.05, .085), R.uniform(.30, .62)
            x0 = k / 7 + .02
            d.poly([(x0, 1), (x0, 1 - h), (x0 + w, 1 - h), (x0 + w, 1)], 70)
            d.poly([(x0 - .008, 1 - h), (x0 + w / 2, 1 - h - .22), (x0 + w + .008, 1 - h)], 90)
            for i in range(2):
                for j in range(2):
                    a, b = x0 + w * (.18 + .42 * i), 1 - h + .08 + j * .20
                    d.poly([(a, b), (a + w * .24, b), (a + w * .24, b + .12), (a, b + .12)], 255)
            t = x0 + w + .022
            d.line([(t, 1), (t + .003, .70), (t - .010, .52)], .03, 80)
            d.line([(t + .002, .74), (t + .016, .55), (t + .012, .42)], .02, 80)
            d.line([(t + .012, .60), (t + .026, .54)], .012, 80)
    neon("banda_casas", houses, 1024, 256, 4, wrap=True)

    def pyramids(d):
        for k in range(9):
            c, w, h = (k + .5) / 9, (.050, .022, .032)[k % 3], (.72, .30, .45)[k % 3]
            d.poly([(c - w, .97), (c, .97 - h), (c + w, .97)], 120)
            d.poly([(c, .97 - h), (c + w, .97), (c + w * .25, .97)], 215)
            d.line([(c - w, .97), (c, .97 - h), (c + w, .97)], .014)
        for i, yy in enumerate((.10, .19, .28)):
            d.line([(-.01, yy), (1.01, yy)], .006, 100)
            for q in range(26):
                a = (q + .5 * (i % 2)) / 26
                d.line([(a, yy), (a, yy + .09)], .006, 100)
    neon("banda_piramides", pyramids, 1024, 256, 4, wrap=True)

    def flowers(d):
        for k in range(12):
            c = (k + .5) / 12
            h = .34 + .06 * (k % 2)
            d.line([(c, 1), (c, h + .10)], .012, 150)
            for j in range(5):
                f = j / 5 * TAU - np.pi / 2
                d.dot(c + .10 * np.cos(f) * .25, h + .10 * np.sin(f), .058)
            d.dot(c, h, .045, 90)
        d.line([(-.01, .97), (1.01, .97)], .012, 200)
    neon("banda_flores", flowers, 1024, 256, 4, wrap=True)

    def waves(d):
        for k in range(6):
            c = (k + .5) / 6
            q = np.linspace(0, 1, 40)
            d.line([(c - .075 + .13 * t, .92 - .50 * np.sin(np.pi * t * .62) ** 1.5) for t in q], .030)
            d.line([(c + .052 + .050 * (1 - t * .75) * np.cos(-1.6 + t * 6.2) * .55, .58 + .20 * (1 - t * .75) * np.sin(-1.6 + t * 6.2)) for t in q], .024)
            d.line([(c - .055 + .10 * t, .95 - .28 * np.sin(np.pi * t * .7)) for t in q], .014, 170)
    neon("banda_olas", waves, 1024, 256, 4, wrap=True)

    def bows(d):
        for k in range(8):
            c = (k + .5) / 8
            for s in (1, -1):
                d.line([(c + s * a * .25, b) for a, b in ((.03, .52), (.16, .36), (.27, .42), (.26, .62), (.14, .62), (.03, .55))], .028)
                d.line([(c + s * a * .25, b) for a, b in ((.03, .58), (.12, .74), (.17, .86))], .022, 200)
            d.dot(c, .54, .05)
        d.line([(-.01, .95), (1.01, .95)], .012, 190)
    neon("banda_lazos", bows, 1024, 256, 4, wrap=True)

    # anillos horizontales de un tornado, repetibles; y espuma de contornos
    yy, xx = np.mgrid[0:n, 0:n] / n
    b1, b2 = fbm(n, 3, 131, 5), fbm(n, 5, 132, 5)
    from scipy.ndimage import map_coordinates
    st = norm(map_coordinates(b1, [(yy * 7 * n) % n, (xx * n) % n], order=1, mode="wrap"))
    st2 = norm(map_coordinates(b2, [(yy * 11 * n) % n, (xx * 2 * n) % n], order=1, mode="wrap"))
    v = .16 + .62 * ss(.42, .82, st) + .55 * np.exp(-(np.abs(st2 - .52) / .045) ** 2)
    save("vetas_giro", np.clip(v, 0, 1))
    c = fbm(n, 5, 141, 5)
    e = np.exp(-(np.abs(c - .56) / .012) ** 2) + .55 * np.exp(-(np.abs(c - .575) / .035) ** 2)
    save("espuma", np.clip((e + .30 * ss(.56, .62, c)) * ss(.98, .55, r), 0, 1) * border(n))



# ------------------------------------------------------------------ tinta viva: tajos con raíces
def ink():
    from scipy.ndimage import gaussian_filter, map_coordinates
    n = 512
    y, u = np.mgrid[0:n, 0:n] / n
    v = 1 - y                                       # 1 = filo exterior del tajo, 0 = interior

    def ridges(seed, bx, stretch, warp, slant=.0):
        """Red de filamentos ramificados: ruido con crestas sobre coordenadas torcidas."""
        a, b, c = fbm(n, 4, seed, 5), fbm(n, 4, seed + 1, 5), fbm(n, 9, seed + 2, 4)
        U = u * bx + (a - .5) * warp + slant * v
        V = y * stretch + (b - .5) * warp
        out, amp = np.zeros((n, n)), 1.0
        for k in range(3):
            r = map_coordinates(fbm(n, 4, seed + 5 + k, 3), [(V * 2 ** k * n) % n, (U * 2 ** k * n) % n], order=1, mode="wrap")
            out += amp * (1 - np.abs(2 * r - 1)) ** 2.6
            amp *= .55
        return norm(out + .18 * c)
    ends = ss(0, .05, u) * ss(1, .93, u)
    for name, seed in (("tinta_raices", 301), ("tinta_raices_b", 340)):
        r = ridges(seed, 1.6, .75, .55, .25)
        edge = .955 + .03 * (fbm(n, 7, seed + 20, 4) - .5) * 2
        need = .12 + .80 * np.clip((edge - v) / .92, 0, 1) ** .62          # cuanto más lejos del filo, más fino
        a = ss(need - .05, need + .05, r) * ss(.012, -.012, v - edge)
        body = ss(.78, .93, v) * ss(.012, -.012, v - edge)
        a = np.clip(np.maximum(a, body * (.75 + .25 * r)), 0, 1)
        shade = np.clip(.25 + .9 * ss(.55, .95, r) * ss(.35, .95, v), 0, 1)
        save(name, a * ends * ss(0, .10, v), shade)
    r = ridges(377, 2.2, 1.0, .5, .3)
    q = np.exp(-(np.abs(r - .62) / .035) ** 2) + .8 * ss(.80, .95, r)
    rim = np.exp(-((v - .925 - .07 * (fbm(n, 6, 380, 5) - .5)) / .016) ** 2)
    save("tinta_venas", np.clip((q * ss(.50, .92, v) ** 1.4 * .95 + rim * 1.1) * ss(.985, .955, v), 0, 1) * ends)
    fib = norm(map_coordinates(fbm(n, 5, 391, 5), [(v * 1.5 * n) % n, (u * .35 * n) % n], order=1, mode="wrap"))
    blade = ss(.60, .90, v) * ss(.99, .955, v)
    save("tinta_filo", np.clip(blade * (.45 + .75 * fib) + np.exp(-((v - .945) / .016) ** 2), 0, 1) * ends)
    save("tinta_estela", np.clip(ss(.42, .75, fib) * ss(.35, .9, v) * ss(.99, .95, v), 0, 1) * ends)
    # salpicón: líquido que revienta contra el suelo, con agujeros y puntas
    X, Y, R, th = grid(n)
    a = th / TAU % 1
    b = fbm(n, 4, 401, 5)
    P = lambda k, w, o: norm(map_coordinates(b, [((np.broadcast_to(w, a.shape) + o) * n) % n, (a * k * n) % n], order=1, mode="wrap"))
    lobes = P(3, 0, .2) * .55 + P(7, 0, .5) * .45
    rim = .30 + .62 * norm(lobes) ** 1.7
    d = R - rim
    hole = ss(.60, .72, ridges(420, 2, 2, .5)) * ss(.12, .35, R)
    save("salpicon", np.clip(ss(.015, -.015, d) * (.62 + .25 * P(8, R * .2, .1)) * (1 - .85 * hole) + .9 * np.exp(-(d / .016) ** 2), 0, 1) * border(n))
    # sombra radial: chorros de tinta que se quedan pegados al suelo
    st = P(9, R * .16, .3) ** 1.6
    L = .30 + .66 * norm(P(5, 0, .7) + .8 * P(13, 0, .1)) ** 1.5
    save("tinta_radial", np.clip(ss(L, L * .45, R) * (.35 + 1.0 * st), 0, 1) * border(n))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    basics(); shapes(); magic(); fluids(); tileables(); combat(); styles(); portals(); resonance(); cosmic(); emblems(); ink()
    print(len(list(OUT.glob("*.png"))), "texturas")
