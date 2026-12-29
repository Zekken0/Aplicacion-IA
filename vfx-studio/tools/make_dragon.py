"""Modela el dragón oriental (data/models/dragon.npy). Todo es procedural: sin modelos de terceros.

Cada vértice guarda dónde se ancla en el cuerpo (0 = cuello, 1 = cola) y su desplazamiento
respecto a ese punto. El sombreador coloca el ancla sobre una trayectoria, así que el mismo
modelo puede volar por cualquier curva. Unidad: la longitud del cuerpo.

Columnas: lado, arriba, adelante, ancla, nx, ny, nz, balanceo, pieza, punta, ángulo, 0
Piezas: 0 cuerpo, 1 melena y aletas, 2 cuernos y bigotes, 3 ojos, 4 dientes y garras, 5 boca
"""
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parent.parent / "data" / "models" / "dragon.npy"
rng = np.random.default_rng(8)
V = []


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def grid(P, anchor, part, sway=0.0, tip=0.0, ang=0.0, closed=False, straight=False, follow=False):
    """Malla de una rejilla P[i, j, 3] con normales suaves."""
    n, m = P.shape[:2]
    full = lambda x: np.broadcast_to(np.asarray(x, float), (n, m)).copy()
    A, W, T, G = full(anchor), full(sway), full(tip), full(ang)
    Q = P.copy()
    if straight:                       # el eje del cuerpo no está en «adelante»: se añade para las normales
        Q[..., 2] -= A
    du = np.gradient(Q, axis=0)
    dv = (np.roll(Q, -1, 1) - np.roll(Q, 1, 1)) if closed else np.gradient(Q, axis=1)
    N = unit(np.cross(dv, du))
    for i in list(range(1, n)) + [0]:                 # puntas y polos: heredan la normal vecina
        flat = np.linalg.norm(N[i], axis=1) < .5
        N[i][flat] = N[i - 1 if i else 1][flat]
    N[np.linalg.norm(N, axis=2) < .5] = [0, 1, 0]
    if follow:                         # la cola prolonga la curva en lugar de salir recta
        A, P = A - P[..., 2], P * [1, 1, 0]
    data = np.dstack([P, A, N, W, np.full((n, m), float(part)), T, G, np.zeros((n, m))])
    for i in range(n - 1):
        for j in range(m if closed else m - 1):
            k = (j + 1) % m
            a, b, c, d = data[i, j], data[i, k], data[i + 1, k], data[i + 1, j]
            if closed and k == 0:      # el ángulo sigue de 1 a 1+paso: sin costura
                b, c = b.copy(), c.copy()
                b[10] += 1
                c[10] += 1
            V.extend((a, b, c, a, c, d))


def tube(points, radii, anchor, part, sway=0.0, tip=None, sides=7):
    p, r = np.asarray(points, float), np.asarray(radii, float)
    t = unit(np.gradient(p, axis=0))
    ref = np.where(np.abs(t[:, :1]) < .9, [[1, 0, 0]], [[0, 1, 0]])
    x = unit(np.cross(t, ref))
    y = np.cross(t, x)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    P = p[:, None] + r[:, None, None] * (x[:, None] * np.cos(a)[None, :, None] + y[:, None] * np.sin(a)[None, :, None])
    u = np.linspace(0, 1, len(p))
    grid(P, anchor, part, (np.asarray(sway) * u ** 1.5)[:, None], (u if tip is None else np.full(len(p), tip))[:, None], (a / 2 / np.pi)[None], closed=True)


def spline(ctrl, n):
    c = np.asarray(ctrl, float)
    c = np.vstack([2 * c[0] - c[1], c, 2 * c[-1] - c[-2]])
    out = []
    for t in np.linspace(0, len(c) - 3 - 1e-6, n):
        i, f = int(t), t - int(t)
        p0, p1, p2, p3 = c[i:i + 4]
        out.append(.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    return np.array(out)


def leaf(center, width_dir, width, anchor, part=1, sway=0.0, ridge=.25, power=.75, follow=False):
    """Lengua afilada con nervio central: melena, espinas y cola."""
    n = len(center)
    t = np.linspace(0, 1, n)
    w = width * np.sin(np.pi * np.clip(t * .86 + .14, 0, 1) ** power) ** .9
    w[-1] = 0
    along = unit(np.gradient(center, axis=0))
    d = unit(np.broadcast_to(width_dir, (n, 3)) - along * np.sum(np.broadcast_to(width_dir, (n, 3)) * along, 1, keepdims=True))
    nrm = np.cross(along, d)
    P = np.stack([center - d * w[:, None], center + nrm * (w * ridge)[:, None], center + d * w[:, None]], 1)
    grid(P, anchor, part, (sway * t ** 1.6)[:, None], t[:, None], np.array([[0, .5, 1]]), follow=follow)


radius = lambda a: np.interp(a, [0, .06, .2, .38, .6, .8, .93, 1], [.0165, .0185, .0235, .026, .0225, .014, .0065, .0025])


def body():
    a = np.linspace(-.004, 1, 170)
    g = np.linspace(0, 1, 18, endpoint=False)          # 0 = vientre, .5 = lomo
    r = radius(a)[:, None]
    P = np.dstack([np.sin(g * 2 * np.pi)[None] * r * .92, -np.cos(g * 2 * np.pi)[None] * r * 1.08, np.zeros((len(a), 18))])
    grid(P, a[:, None], 0, tip=a[:, None], ang=g[None], closed=True, straight=True)


def spikes():
    for k, a in enumerate(np.linspace(.07, .965, 74)):
        r = radius(a)
        h = r * np.interp(a, [0, .1, .5, 1], [1.7, 1.55, 1.25, 2.2]) * (1 + .18 * (-1) ** k)
        t = np.linspace(0, 1, 7)[:, None]
        c = np.hstack([np.zeros_like(t), r * .96 + h * (1.05 * t - .28 * t ** 2), -h * (.10 * t + 1.0 * t ** 1.7)])
        leaf(c, np.array([0, .25, 1.0]), h * .36, a, sway=.05, ridge=.5, power=.55)


def strand(a, phi, length, back=.8, out=.6, width=.085, sway=.35, lift=0.0, n=11):
    r = radius(a) * .85
    o = np.array([np.sin(phi), np.cos(phi), 0])
    tg = np.array([np.cos(phi), -np.sin(phi), 0])
    t = np.linspace(0, 1, n)[:, None]
    wob = rng.uniform(-1, 1)
    c = o * (r + length * (out * t - .25 * out * t ** 2)) + np.array([0, 1, 0]) * lift * length * t ** 1.5
    c = c + np.array([0, 0, -1]) * length * back * (.35 * t + .75 * t ** 1.6) + tg * length * .13 * wob * np.sin(t * np.pi * 1.6)
    c = c + o * length * .06 * np.sin(t * np.pi * 2.3 + wob)
    leaf(c, unit(tg + rng.normal(0, .45, 3)), length * width * rng.uniform(.8, 1.35), a, sway=sway, ridge=.35)


def mane():
    for ring in range(9):
        a = .001 + ring * .017
        for k in range(17 - ring):
            f = (k + .5 + rng.uniform(-.3, .3)) / (17 - ring) * 2 - 1
            phi = f * np.radians(128 - ring * 7)
            top = np.cos(phi * .7)
            strand(a, phi, (.092 + .078 * top) * rng.uniform(.8, 1.25) * (1 - ring * .035), out=.45 + .30 * top, back=.8, lift=.22 * top)


def tail():
    for k in range(17):
        phi = k / 17 * 2 * np.pi
        L = rng.uniform(.13, .30)
        t = np.linspace(0, 1, 14)[:, None]
        o = np.array([np.sin(phi), np.cos(phi), 0])
        c = o * (.003 + L * .24 * np.sin(t * np.pi * .8) * rng.uniform(.4, 1.1)) + np.array([0, 0, -1]) * L * t + np.array([0, 1, 0]) * L * .10 * np.sin(t * 5 + k)
        leaf(c, unit(np.array([np.cos(phi), -np.sin(phi), 0]) + rng.normal(0, .4, 3)), L * .062, 1.0, sway=.6, ridge=.3, follow=True)
    for k in range(12):
        strand(.9 + k * .008, rng.uniform(-2.8, 2.8), rng.uniform(.05, .09), out=.4, back=1, width=.09)


def legs():
    for a, s in ((.235, 1.0), (.60, .92)):
        for side in (1, -1):
            r = radius(a)
            P = lambda x, y, l: np.array([side * x, y, l]) * s
            hip, knee, ankle, paw = P(r / s * .55, -r / s * .35, 0), P(.050, -.030, -.020), P(.054, -.064, .010), P(.058, -.077, .024)
            tube(spline([hip, (hip + knee) / 2 + P(0, .004, -.004), knee, (knee + ankle) / 2, ankle, paw], 15), np.interp(np.linspace(0, 1, 15), [0, .3, .5, .8, 1], [.0145, .0115, .0075, .0052, .0068]) * s, a, 0, sway=.04, tip=.3, sides=9)
            for toe in range(4):
                f = (toe - 1.2) * .5
                d = P(np.sin(f) * .02, -.003, np.cos(f) * .02) if toe < 3 else P(-.006, -.004, -.016)
                q = paw + d
                tube(spline([paw, paw + d * .55 + P(0, .005, 0), q], 6), np.linspace(.0045, .0030, 6) * s, a, 0, sway=.04, tip=.3, sides=6)
                tube(spline([q, q + d * .45 + P(0, -.001, 0), q + d * .72 + P(0, -.010, 0)], 6), np.linspace(.0030, .0002, 6) * s, a, 4, sway=.04, sides=5)
            for k in range(6):
                t = np.linspace(0, 1, 8)[:, None]
                L = rng.uniform(.045, .075)
                c = knee * (1 - .15 * k / 6) + np.array([side * .25, .35 + .1 * k, -1]) * L * t + np.array([0, 1, 0]) * L * .25 * t ** 2
                leaf(c, np.array([side * .3, 1, .2]), L * .12, a, sway=.2)


def loft(sections, part, tip, pivot=None, pitch=0.0, sides=16, power=.8):
    """Volumen que une secciones (adelante, medio ancho, arriba, abajo)."""
    s = np.array(sections, float)
    u, uu = np.linspace(0, 1, len(s)), np.linspace(0, 1, 30)
    s = np.stack([np.interp(uu, u, s[:, i]) for i in range(4)], 1)
    for _ in range(2):
        s[1:-1] = (s[:-2] + 2 * s[1:-1] + s[2:]) / 4
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ca, sa = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** power, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** power
    mid, half = (s[:, 2] + s[:, 3]) / 2, (s[:, 2] - s[:, 3]) / 2
    P = np.dstack([s[:, 1:2] * sa[None], mid[:, None] - half[:, None] * ca[None], np.broadcast_to(s[:, :1], (30, sides))])
    if pivot is not None:
        q = P - pivot
        c, z = np.cos(pitch), np.sin(pitch)
        P = np.dstack([q[..., 0], q[..., 1] * c - q[..., 2] * z, q[..., 1] * z + q[..., 2] * c]) + pivot
    grid(P, 0, part, tip=tip, ang=(a / 2 / np.pi)[None], closed=True)


def ball(c, r, part, squash=(1, 1, 1)):
    t, a = np.linspace(-np.pi / 2, np.pi / 2, 7), np.linspace(0, 2 * np.pi, 10, endpoint=False)
    P = np.dstack([np.cos(t)[:, None] * np.cos(a), np.sin(t)[:, None] * np.ones(10), np.cos(t)[:, None] * np.sin(a)]) * r * np.array(squash) + np.array(c)
    grid(P, 0, part, closed=True)


def head():
    skull = [(-.018, .0155, .017, -.017), (-.004, .0195, .0205, -.014), (.010, .0220, .0240, -.010), (.022, .0215, .0245, -.007), (.032, .0165, .0195, -.006), (.043, .0128, .0135, -.0055),
             (.056, .0115, .0115, -.0055), (.068, .0128, .0128, -.0060), (.077, .0128, .0140, -.0050), (.084, .0090, .0105, -.0030), (.087, .0010, .0040, .0020)]
    loft(skull, 0, .02)
    pivot, pitch = np.array([0, -.010, .006]), np.radians(24)
    jaw = [(-.004, .0150, -.006, -.018), (.012, .0150, -.008, -.0185), (.028, .0115, -.0085, -.0165), (.045, .0092, -.0080, -.0150), (.060, .0090, -.0075, -.0140), (.069, .0055, -.0070, -.0120), (.072, .0008, -.0085, -.0095)]
    loft(jaw, 0, .02, pivot, pitch)
    loft([(.004, .010, -.003, -.010), (.03, .0085, -.004, -.0125), (.05, .006, -.005, -.0105), (.062, .001, -.007, -.008)], 5, 0, pivot, pitch * .45)      # interior y lengua
    c, z = np.cos(pitch), np.sin(pitch)
    for side in (1, -1):
        ball((side * .0170, .0148, .0285), .0046, 3, (.8, .75, 1.2))
        # arco superciliar y mejilla
        leaf(spline([(side * .013, .0150, .044), (side * .0205, .0235, .030), (side * .025, .034, .008), (side * .029, .047, -.022)], 10), np.array([0, 1, .4]), .0062, 0, sway=.03, ridge=.6)
        for k in range(5):
            f = k / 4
            leaf(spline([(side * .019, .004 - .012 * f, .008 - .004 * k), (side * (.036 + .004 * k), .010 - .022 * f, -.012), (side * (.052 + .003 * k), .020 - .040 * f, -.050 - .010 * f)], 9), np.array([0, 1, .2]), .0075, 0, sway=.12, ridge=.4)
        # cuernos ramificados
        horn = spline([(side * .010, .020, .010), (side * .015, .036, -.004), (side * .024, .055, -.026), (side * .027, .075, -.056), (side * .040, .098, -.078), (side * .047, .124, -.086)], 26)
        tube(horn, np.linspace(.0042, .0007, 26), 0, 2, sides=8)
        for i, d, L in ((7, (.55, .70, .35), .034), (13, (.15, .85, .55), .040), (18, (.85, .25, -.5), .032), (21, (-.35, .8, .3), .026)):
            b = horn[i]
            d = unit(np.array([side * d[0], d[1], d[2]]))
            tube(spline([b, b + d * L * .5 + np.array([side * .003, 0, .002]), b + d * L + np.array([0, .006, -.004])], 9), np.linspace(.0029, .0005, 9), 0, 2, sides=6)
        # bigotes largos
        tube(spline([(side * .0115, .003, .076), (side * .030, .008, .092), (side * .060, -.004, .082), (side * .082, .010, .030), (side * .078, .002, -.040), (side * .098, .018, -.105)], 34), np.linspace(.0017, .0003, 34), 0, 2, sway=.55, sides=5)
        tube(spline([(side * .010, .007, .080), (side * .018, .026, .094), (side * .034, .040, .080), (side * .042, .036, .046)], 16), np.linspace(.0011, .0002, 16), 0, 2, sway=.3, sides=5)
        ball((side * .0065, .0125, .0785), .0032, 0)            # aletas de la nariz
        for l, L in ((.079, .0085), (.072, .0048), (.066, .0042), (.060, .0056), (.053, .0036), (.046, .0034)):
            w = np.interp(l, [.046, .056, .077, .084], [.0118, .0108, .0112, .0068])
            tube([(side * w, -.0035, l), (side * w, -.0035 - L * .6, l), (side * w * .97, -.0035 - L, l - L * .15)], [.0017, .0012, .0001], 0, 4, sides=5)
        for l, L in ((.066, .0072), (.058, .0040), (.050, .0038), (.042, .0034)):
            w = np.interp(l, [.04, .06, .068], [.0088, .0080, .0050])
            q = np.array([side * w, -.009, l]) - pivot
            p0 = np.array([q[0], q[1] * c - q[2] * z, q[1] * z + q[2] * c]) + pivot
            up = np.array([0, c, z]) * L
            tube([p0, p0 + up * .6, p0 + up], [.0016, .0011, .0001], 0, 4, sides=5)
    for k in range(13):                                          # barba
        x = (k - 6) / 6
        L = .062 * (1.15 - .5 * abs(x)) * rng.uniform(.8, 1.2)
        base = np.array([x * .010, -.030 + .004 * abs(x), .034 - .024 * abs(x)])
        t = np.linspace(0, 1, 9)[:, None]
        leaf(base + np.array([x * .35, -.75, -.25]) * L * t + np.array([0, 0, -1]) * L * .6 * t ** 2, np.array([1, 0, .4]), L * .08, 0, sway=.2, ridge=.4)
    for k in range(6):                                           # cresta de la nariz
        leaf(spline([(0, .0125 + .0019 * k, .062 - .008 * k), (0, .020 + .0025 * k, .054 - .010 * k), (0, .026 + .003 * k, .042 - .012 * k)], 6), np.array([0, .3, 1]), .0032, 0, ridge=.6)


def main():
    for f in (body, spikes, mane, tail, legs, head):
        n = len(V)
        f()
        print(f.__name__, (len(V) - n) // 3)
    a = np.array(V, np.float16)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    np.save(OUT, a)
    print(a.shape, a.min(0).round(3), a.max(0).round(3), OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
