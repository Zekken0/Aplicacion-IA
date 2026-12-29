"""Modela las piezas 3D de data/models (todas procedurales) además del dragón.

Usa el mismo formato que make_dragon.py. Las «plantas» y «criaturas» se anclan a una
trayectoria (0 = punta o cabeza, 1 = raíz o cola); los objetos fijos usan ancla 0.
Piezas nuevas: 6 superficie lisa (color por altura), 7 luz propia.
"""
from pathlib import Path

import numpy as np

import make_dragon as D
from make_dragon import ball, grid, leaf, spline, tube, unit

OUT = Path(__file__).resolve().parent.parent / "data" / "models"
rng = np.random.default_rng(12)


def save(name):
    a = np.array(D.V, np.float16)
    np.save(OUT / f"{name}.npy", a)
    print(name, len(a) // 3, "triángulos", (OUT / f"{name}.npy").stat().st_size // 1024, "KB")
    D.V.clear()


def cone(base, direction, length, r, anchor, part, tip=(0, 1), sides=5, bend=(0, 0, 0)):
    t = np.linspace(0, 1, 5)[:, None]
    P = np.asarray(base, float) + np.asarray(direction, float) * length * t + np.asarray(bend, float) * length * t ** 2
    n = len(D.V)
    tube(P, r * (1 - t[:, 0]) ** .8 + 1e-5, anchor, part, sides=sides)
    for k in range(n, len(D.V)):
        D.V[k][9] = tip[0] + (tip[1] - tip[0]) * D.V[k][9]


def liana():
    """Tallo con espinas curvas. Radio máximo .03 de su longitud."""
    a = np.linspace(0, 1, 64)
    g = np.linspace(0, 1, 9, endpoint=False)
    rad = .004 + .026 * a ** .75
    knot = 1 + .10 * np.sin(a * 71) + .08 * np.sin(a * 43 + 1)
    r = (rad * knot)[:, None] * (1 + .16 * np.cos(g * 2 * np.pi * 3 + a[:, None] * 26))
    P = np.dstack([np.sin(g * 2 * np.pi)[None] * r, -np.cos(g * 2 * np.pi)[None] * r, np.zeros((64, 9))])
    grid(P, a[:, None], 6, tip=(1 - a)[:, None], ang=g[None], closed=True, straight=True)
    for k in range(30):
        p = .06 + .90 * k / 29
        w = .004 + .026 * p ** .75
        f = k * 2.399
        o = np.array([np.sin(f), np.cos(f), 0])
        cone(o * w * .7, o, w * (2.0 + .8 * rng.random()), w * .55, p, 6, tip=(1 - p, 1.25), bend=(0, 0, .8))
    save("liana")


def koi():
    """Carpa: cuerpo con escamas, cola y aletas de velo. Longitud 1."""
    a = np.linspace(0, .80, 34)
    g = np.linspace(0, 1, 14, endpoint=False)
    h = np.interp(a, [0, .04, .12, .28, .45, .65, .80], [.006, .045, .085, .115, .098, .050, .026])
    w = h * np.interp(a, [0, .2, .8], [.95, .78, .45])
    P = np.dstack([np.sin(g * 2 * np.pi)[None] * w[:, None], -np.cos(g * 2 * np.pi)[None] * h[:, None], np.zeros((34, 14))])
    grid(P, a[:, None], 0, tip=a[:, None], ang=g[None], closed=True, straight=True)
    t = np.linspace(0, 1, 12)[:, None]
    for s in (1, -1):
        for k in range(3):                       # cola en abanico
            L = .34 - .06 * k
            c = np.array([0, s * (.012 + .01 * k), 0]) + np.array([.03 * (k - 1), s * (.52 - .16 * k), -1]) * L * t + np.array([0, s * .10, 0]) * L * t ** 2
            leaf(c, np.array([0, 1, .35 * s]), .060, .79, sway=.5, ridge=.08, follow=True)
        for p, L in ((.20, .20), (.50, .12)):    # aletas pares
            c = np.array([s * .055, -.05, 0]) + np.array([s * .85, -.45, -.7]) * L * t + np.array([0, .25, -.3]) * L * t ** 2
            leaf(c, np.array([.3 * s, .2, 1]), L * .30, p, sway=.3, ridge=.08)
        ball((s * .052, .018, 0), .013, 3)
        for k in range(len(D.V) - 6 * 10 * 6, len(D.V)):
            D.V[k][3] = .065
        tube(spline([(s * .022, -.02, 0), (s * .05, -.045, .03), (s * .075, -.06, -.01)], 8), np.linspace(.004, .001, 8), .015, 2, sway=.2, sides=5)
    for k in range(7):                           # dorsal
        p = .22 + .05 * k
        L = .13 * (1 - .09 * k)
        c = np.array([0, np.interp(p, [.12, .28, .45, .65], [.080, .110, .094, .048]), 0]) + np.array([0, .9, -.75]) * L * t
        leaf(c, np.array([0, .25, 1]), .034, p, sway=.2, ridge=.06)
    save("koi")


def noise1(x, seed):
    r = np.random.default_rng(seed).random(64)
    i = np.floor(x).astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return r[i % 64] * (1 - f) + r[(i + 1) % 64] * f


def peak(cx, cz, height, width, seed, n=17, m=16):
    """Pico afilado de pintura china: laderas con pliegues y cresta luminosa."""
    a = np.linspace(0, 2 * np.pi, m, endpoint=False)
    t = np.linspace(0, 1, n)
    fold = sum(noise1(a / (2 * np.pi) * f + 5, seed + f) * w for f, w in ((5, 1), (11, .6)))[None]
    R = width * (1 - t[:, None]) ** 1.35 * (.62 + .50 * fold * (.4 + .6 * (1 - t[:, None]))) + 1e-4
    lean = (noise1(t * 4 + seed, seed)[:, None] - .5) * width * .55 * t[:, None]
    y = height * t[:, None] + height * .05 * (noise1(t * 9, seed + 3)[:, None] - .5)
    P = np.dstack([cx + lean + np.cos(a)[None] * R, np.broadcast_to(y, R.shape), cz + np.sin(a)[None] * R * .72])
    grid(P, 0, 6, tip=t[:, None], ang=(a / 2 / np.pi)[None], closed=True)
    ridge = np.argsort(-(fold[0] + rng.random(m) * .2))[:4]
    for j in ridge:                              # trazos dorados en las aristas
        q = P[:, j] + unit(np.array([np.cos(a[j]), .2, np.sin(a[j])])) * width * .012
        tube(q[1:], np.interp(t[1:], [0, .1, .8, 1], [.002, .014, .010, .002]) * width, 0, 7, tip=.5, sides=4)


def pagoda(cx, cz, y, s, floors=4):
    for k in range(floors):
        w = s * (1 - .17 * k)
        h = y + k * s * .62
        for r0, r1, y0, y1, part in ((.42, .40, 0, .36, 6), (.86, .30, .34, .62, 6)):
            a = np.arange(8) / 8 * 2 * np.pi + np.pi / 8
            t = np.linspace(0, 1, 3)[:, None]
            R = w * (r0 + (r1 - r0) * t ** (.6 if part else 1))
            P = np.dstack([cx + np.cos(a)[None] * R, np.broadcast_to(h + s * (y0 + (y1 - y0) * t), (3, 8)), cz + np.sin(a)[None] * R])
            grid(P, 0, part, tip=.35 + .5 * t, closed=True)
        q = np.arange(9) / 8 * 2 * np.pi + np.pi / 8
        tube(np.stack([cx + np.cos(q) * w * .87, np.full(9, h + s * .35), cz + np.sin(q) * w * .87], 1), np.full(9, s * .022), 0, 7, tip=.5, sides=4)
    cone((cx, y + floors * s * .60, cz), (0, 1, 0), s * .9, s * .07, 0, 7)


def montanas():
    """Paisaje en miniatura. Ancho aproximado 2, altura 1."""
    for x, z, h, w, sd in ((-.42, .05, 1.0, .42, 1), (.22, -.05, .78, .38, 2), (.62, .10, .56, .30, 3), (-.02, .22, .50, .26, 4), (-.85, .10, .46, .28, 5), (.95, -.02, .34, .24, 6), (.40, .26, .30, .20, 7), (-.62, .30, .28, .20, 8)):
        peak(x, z, h, w, sd)
    pagoda(-1.12, .06, 0, .11)
    pagoda(.80, .30, .02, .085)
    save("montanas")


def castillo():
    """Castillo flotante de torres estilizadas. Altura 1."""
    def tower(x, z, r, y0, y1, roof):
        a = np.linspace(0, 2 * np.pi, 12, endpoint=False)
        prof = [(y0, r * 1.1), (y0 + .02, r), (y1 - .04, r * .92), (y1 - .02, r * 1.25), (y1, r * 1.25), (y1 + .001, r * 1.35), (y1 + roof * .5, r * .55), (y1 + roof, .001)]
        for lo, hi, part in ((0, 5, 6), (5, 8, 6)):
            q = np.array(prof[lo:hi])
            P = np.dstack([x + np.cos(a)[None] * q[:, 1:], np.broadcast_to(q[:, :1], (len(q), 12)), z + np.sin(a)[None] * q[:, 1:]])
            grid(P, 0, part, tip=(.35 if lo == 0 else .85) + 0 * q[:, :1], closed=True)
        for k in range(3):
            f = k * 2.1 + x * 9
            for yy in np.arange(y0 + .08, y1 - .06, .10):
                ball((x + np.cos(f) * r, yy, z + np.sin(f) * r), .008, 7, (1, 1.9, 1))
    for args in ((0, 0, .085, .20, .72, .27), (-.17, .05, .055, .20, .55, .20), (.16, .06, .060, .20, .50, .20), (.06, .17, .045, .20, .42, .16), (-.09, -.13, .05, .20, .60, .19), (.27, -.03, .035, .20, .36, .14), (-.27, .02, .035, .20, .38, .14)):
        tower(*args)
    a = np.linspace(0, 2 * np.pi, 18, endpoint=False)
    t = np.linspace(0, 1, 9)
    R = np.interp(t, [0, .15, .5, .85, 1], [.01, .10, .24, .36, .37])[:, None] * (1 + .25 * (noise1(a * 3 + t[:, None] * 5, 9) - .5))
    P = np.dstack([np.cos(a)[None] * R, np.broadcast_to(t[:, None] * .22 - .02, R.shape), np.sin(a)[None] * R])
    grid(P, 0, 6, tip=.05 + .1 * t[:, None], closed=True)
    save("castillo")


def farol():
    a = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    q = np.array([(0, .20), (.10, .30), (.35, .38), (.60, .36), (.80, .27), (.86, .20)])
    P = np.dstack([np.cos(a)[None] * q[:, 1:], np.broadcast_to(q[:, :1], (6, 14)), np.sin(a)[None] * q[:, 1:]])
    grid(P, 0, 7, tip=q[:, :1], closed=True)
    for y, r in ((0, .205), (.86, .205)):
        b = np.linspace(0, 2 * np.pi, 15)
        tube(np.stack([np.cos(b) * r, np.full(15, y), np.sin(b) * r], 1), np.full(15, .022), 0, 2, sides=5)
    tube([(0, 0, 0), (0, -.12, 0), (0, -.30, .01)], [.02, .028, .004], 0, 2, sides=5)
    save("farol")


if __name__ == "__main__":
    D.V.clear()
    liana(); koi(); montanas(); castillo(); farol()
