"""Generador de peces: cada especie es una ficha (medidas, aletas, cara y pintura).

Proporciones de alto, ancho y pedunculo: datos/peces.csv (FishShapes) cuando existe; aletas y
colores, a ojo sobre siluetas y fotos de referencias/. Nivel buscado: reconocible, no exacto.
Coordenadas: x de 0 (hocico) a 1 (punta de la cola), y hacia arriba, ambas en largos totales.
"""
import numpy as np
from comun import *
from ojos import ojo_pez

S = smoothstep
C = lambda h: color(h) if isinstance(h, str) else np.asarray(h, float)
mez = lambda a, b, t: C(a) + (C(b) - C(a)) * np.asarray(t)[..., None]
gau = lambda x, c, s: np.exp(-((x - c) / s) ** 2)


def deg(v, *p):
    """Degradado de color en v: pares (posicion, color) en orden creciente."""
    xs = [a for a, _ in p]; cs = np.array([C(b) for _, b in p]); return np.stack([np.interp(v, xs, cs[:, k]) for k in range(3)], -1)


def manchas(x, y, paso, r, semilla=0, azar=.35, var=.0):
    """Lunares redondos: 1 dentro, 0 fuera."""
    g = np.random.default_rng(semilla).random((97, 89, 3)); i, j = np.floor(x / paso).astype(int), np.floor(y / paso).astype(int); o = np.zeros_like(x)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            q = g[(i + a) % 97, (j + b) % 89]; cx, cy = (i + a + .5 + azar * (q[..., 0] - .5) * 2) * paso, (j + b + .5 + azar * (q[..., 1] - .5) * 2) * paso; rr = r * (1 - var * q[..., 2])
            o = np.maximum(o, 1 - S(rr * .8, rr * 1.15, np.hypot(x - cx, y - cy)))
    return o


def escamas(x, s, paso):
    """Luminosidad de escamas en tresbolillo (s = arco sobre el costado)."""
    f = np.floor(s / paso * 2); u = (x / paso + .5 * (f % 2)) % 1; v = (s / paso * 2) % 1; d = np.hypot(u - .1, (v - .5) * .9); return 1 - .16 * S(.55, .85, d) + .07 * (1 - S(0, .5, d))


# ---------- pez oseo o tiburon ----------
class Pez:
    def __init__(s, n, c, L, alto, an, pinta, xm=.38, ped=.25, xe=.84, e=.62, arr=.5, g=1.15, ojo=(.09, .02, .016), iris="#c9a94a", boca=(.06, -.01, .1), branq=.21, medianas=(), caudal=None, pect=None, pelv=None,
                 modo="car", brillo=.35, metal=.1, esc=0, sec=1.0, barbas=(), puas=0, pico=None, nh=12, hz=None, cefalo=False, y0=None, amp=1.0, perfil=None, grupo="Peces"):
        s.__dict__.update({k: v for k, v in locals().items() if k != "s"}); s.nombre, s.cient = n, c
        t = np.linspace(0, 1, 60); u = np.clip((t - xm) / (1 - xm), 0, 1)
        h = np.where(t < xm, (1 - (1 - np.clip(t / xm, 0, 1)) ** 2) ** e, ped + (1 - ped) * (.5 + .5 * np.cos(np.pi * u ** g)))
        sup, inf = h * alto * arr, h * alto * (1 - arr)
        if perfil is not None: p = np.array(perfil, float); sup, inf = interp(t * xe, p[:, 0], p[:, 1]), -interp(t * xe, p[:, 0], p[:, 2])
        sup[0] = inf[0] = 0; a = np.array(an, float) if np.ndim(an) else np.array([[0, an], [1, an]]); w = (sup + inf) / 2 * np.interp(t, a[:, 0], a[:, 1])
        s.sup, s.inf, s.anc = tabla(t * xe, sup), tabla(t * xe, inf), tabla(t * xe, w); s.z0 = .45
        s.esq = Esqueleto(); s.JX = np.linspace(.05, xe, nh)
        for i, x in enumerate(s.JX): s.esq.add(f"columna_{i:02}", None if i == 0 else f"columna_{i - 1:02}", s.p(x, 0))
        px = pect["x"] if pect else .25; py = pect["y"] if pect else 0; k = f"columna_{int(np.argmin(abs(s.JX - px))):02}"
        s.PEC = [s.esq.add(f"pectoral_{q}", k, s.p(px, py, d * s.lat(px, py))) for q, d in (("izq", 1), ("der", -1))]
        s.LOB = [s.esq.add(q, k, s.p(.62, y)) for q, y in (("dorsal", .30), ("anal", -.30))] if modo == "luna" else []
        s.hz = hz or float(np.clip(1.9 / L ** .45, .5, 4)); s.N = 16; s.FPS = s.hz * s.N

    def p(s, x, y, lado=0.0):
        x, y, lado = np.broadcast_arrays(np.asarray(x, float), y, lado); return np.stack([lado * s.L, y * s.L, (s.z0 - x) * s.L], -1)

    def lat(s, x, y):
        c, h = (s.sup(x) - s.inf(x)) / 2, np.maximum((s.sup(x) + s.inf(x)) / 2, 1e-4); return s.anc(x) * np.sqrt(np.clip(1 - ((y - c) / h) ** 2, .02, 1))

    def costado(s, x, y):
        """Como lat, pero con la seccion y el opérculo que tiene de verdad la malla."""
        c, h = (s.sup(x) - s.inf(x)) / 2, np.maximum((s.sup(x) + s.inf(x)) / 2, 1e-4); ca = np.clip(np.abs((y - c) / h), 0, .995) ** (1 / s.sec); am = np.arccos(ca * np.sign(y - c)); d = x - (s.branq - .03 * (am - 1.7) ** 2)
        g = 1 + (S(.6, 1.0, am) * (1 - S(2.5, 2.9, am)) * np.where(d < 0, .06 * np.exp(d / .03), -.02 * np.exp(-d / .012)) if s.grupo == "Peces" else 0); return s.anc(x) * np.sqrt(1 - ca ** 2) ** s.sec * g

    def piel(s, P):
        """Color lineal de la piel en puntos del costado, leido de la textura del cuerpo."""
        t = s.textura; H, W = t.shape[:2]; x, y = s.z0 - P[..., 2] / s.L, P[..., 1] / s.L; v = np.clip((y - (s.sup(x) - s.inf(x)) / 2) / np.maximum((s.sup(x) + s.inf(x)) / 2, 1e-4), -1, 1)
        return lineal(t[np.clip(np.arccos(v) / (2 * np.pi) * H, 0, H - 1).astype(int), np.clip(x / s.xe * W, 0, W - 1).astype(int)])

    def pesos(s, x):
        k = np.clip((np.asarray(x) - s.JX[0]) / (s.JX[1] - s.JX[0]) - .5, 0, len(s.JX) - 1); a = np.minimum(k.astype(int), len(s.JX) - 2); return np.c_[a, a + 1], np.c_[1 - (k - a), k - a]

    def cuerpo(s):
        m = Malla(True); nu, nv = 72 if s.nh < 16 else 120, 41; u = np.linspace(0, 1, nu) ** 1.2 * s.xe; X, A = np.meshgrid(u, np.linspace(0, 2 * np.pi, nv), indexing="ij")
        cy, h, w = (s.sup(X) - s.inf(X)) / 2, (s.sup(X) + s.inf(X)) / 2, s.anc(X); ca, sa = np.cos(A), np.sin(A); k = s.sec
        lado, y = w * np.sign(sa) * np.abs(sa) ** k, cy + h * np.sign(ca) * np.abs(ca) ** k
        am = np.minimum(A, 2 * np.pi - A); zona = S(.6, 1.0, am) * (1 - S(2.5, 2.9, am)); d = X - (s.branq - .03 * (am - 1.7) ** 2)
        if s.grupo == "Peces": lado = lado * (1 + zona * np.where(d < 0, .06 * np.exp(d / .03), -.02 * np.exp(-d / .012)))
        j, q = s.pesos(X.ravel()); m.add(s.p(X, y, lado).reshape(-1, 3), np.stack([X / s.xe, A / (2 * np.pi)], -1).reshape(-1, 2), rejilla(nu, nv), j, q); return m

    def tex_cuerpo(s, H=512, W=1024):
        x = np.linspace(0, s.xe, W)[None].repeat(H, 0); a = np.linspace(0, 2 * np.pi, H)[:, None].repeat(W, 1); v = np.cos(a); h = (s.sup(x) + s.inf(x)) / 2; y = (s.sup(x) - s.inf(x)) / 2 + h * v; am = np.minimum(a, 2 * np.pi - a)
        n = ruido(H, W, (5, 10), 1); fino = ruido(H, W, (60, 120), 2, 2); c = s.pinta(x, v, y, n)
        if s.esc: c = c * escamas(x, am * s.alto * .5, s.esc)[..., None] ** (S(s.branq - .02, s.branq + .02, x) * (.3 + .7 * S(-1, -.5, v)))[..., None]
        c = c * (.93 + .14 * fino)[..., None]; bl, by, bp = s.boca
        c = c * (1 - .8 * gau(y, by + bp * x, .0022) * (1 - S(bl * .92, bl, x)))[..., None]
        zona = S(.65, 1.0, am) * (1 - S(2.5, 2.8, am))
        if s.grupo == "Tiburones":
            for k in range(5): c = c * (1 - .55 * gau(x, s.branq - .014 * k, .0018) * S(-.75, -.55, v) * (1 - S(.25, .45, v)))[..., None]
        else: c = c * (1 - .30 * zona * gau(x, s.branq - .03 * (am - 1.7) ** 2 + .003, .004))[..., None]
        return np.clip(c, 0, 1)

    # aletas: filas de radios (t a lo largo de la base, r de la raiz al borde)
    def lamina(s, m, P, col, borde=None, banda=None, radios=16, flecos=False, hueso=None, xb=None, grueso=0.0, bpos=.72):
        nt, nr = P.shape[:2]; t, r = np.meshgrid(np.linspace(0, 1, nt), np.linspace(0, 1, nr), indexing="ij"); c = np.broadcast_to(lineal(C(col)), (nt, nr, 3))
        if borde is not None: c = c + (lineal(C(borde)) - c) * S(bpos, min(bpos + .14, 1), r)[..., None]
        if banda is not None: c = c + (lineal(C(banda[1])) - c) * S(.45, .55, .5 + .5 * np.cos(r * banda[0] * 2 * np.pi))[..., None]
        c = c / .78 * (.80 + .25 * r)[..., None]; f = rejilla(nt, nr); V = P.reshape(-1, 3); n = normales(V, f); uv = np.stack([(.5 + t * (0 if grueso else radios)) / 8, (r * .96 + .02) / 2 + (.5 if flecos else 0)], -1).reshape(-1, 2)
        j, q = (np.array([hueso]), np.array([1.0])) if hueso is not None else s.pesos(xb.ravel())
        if grueso:
            g = grueso * s.L * (np.sqrt(np.clip(4 * t * (1 - t), 0, 1)) * (1 - r ** 2 * .9)).reshape(-1, 1); m.add(V + n * g, uv, f, j, q, n, c.reshape(-1, 3)); m.add(V - n * g, uv, f[:, ::-1], j, q, -n, c.reshape(-1, 3))
        else: m.add(V, uv, f, j, q, n, c.reshape(-1, 3))

    def aletas(s):
        m = Malla(); gr = .006 if s.grupo == "Tiburones" else 0
        for d in s.medianas:
            d = dict(d); lado = 1 if d.pop("d", 1) > 0 else -1; x0, x1, h, sw = d.pop("x0"), d.pop("x1"), d.pop("h"), d.pop("sw", 0); hu = d.pop("hueso", None); nt = max(12, len(h) * 4); t = np.linspace(0, 1, nt); fun = lambda q: interp(t, np.linspace(0, 1, len(q)), np.asarray(q, float)) if np.ndim(q) else np.full(nt, float(q))
            xb = x0 + (x1 - x0) * t; H, W = fun(h), fun(sw); base = (s.sup(xb) if lado > 0 else s.inf(xb)) * .93 - .002; r = np.linspace(0, 1, 7)[None]
            X = xb[:, None] + W[:, None] * r; Y = lado * (base[:, None] + (H[:, None]) * r + .07 * s.alto * 0); s.lamina(m, s.p(X, Y), xb=X, grueso=gr, hueso=s.LOB[hu] if hu is not None and s.LOB else None, **d)
        if s.caudal:
            d = dict(s.caudal); H, xn, p, inf = d.pop("h"), d.pop("xn"), d.pop("p", 1.5), d.pop("inf", 1.0); xi, red, sube = d.pop("xi", 1.0), d.pop("red", 0), d.pop("sube", 0); v = np.linspace(-1, 1, 25)
            x = xn + (1 - xn) * np.abs(v) ** p - red * v ** 2; x = np.where(v < 0, xn + (x - xn) * xi, x); y = H * np.where(v < 0, v * inf, v) + sube; x0 = s.xe - .02; r = np.linspace(0, 1, 8)[None]
            hp = float(s.sup(s.xe)) * .9; X = x0 + (x - x0)[:, None] * r; Y = (hp * v)[:, None] * (1 - r) + y[:, None] * r ** (1.0 if p < 3 else .8); s.lamina(m, s.p(X, Y), xb=np.minimum(X, .999), grueso=gr, **d)
        for spec, esh in ((s.pect, True), (s.pelv, False)):
            if not spec: continue
            for q, sg in enumerate((1, -1)):
                d = dict(spec); x, y, l, a0, a1 = d.pop("x"), d.pop("y"), d.pop("l"), np.radians(d.pop("a0", -15)), np.radians(d.pop("a1", 50)); ab = np.radians(d.pop("abre", 35)); nt = 17; t = np.linspace(0, 1, nt)
                ls = interp(t, np.linspace(0, 1, len(l)), np.asarray(l, float)); a = a0 + (a1 - a0) * t; r = np.linspace(0, 1, 7)[None]; raiz = d.pop("raiz", .025)
                X0, Y0 = x + raiz * .3 * t, y - raiz * (t - .5); at = ls[:, None] * np.cos(a)[:, None] * r; ba = ls[:, None] * np.sin(a)[:, None] * r
                X = X0[:, None] + at * np.cos(ab); Y = Y0[:, None] - ba * (.9 if esh else 1); La = sg * (s.lat(x, y) * (.93 if esh else .75) + at * np.sin(ab) + (.25 if esh else .15) * np.abs(ba)); s.lamina(m, s.p(X, Y, La), xb=X * 0 + x, hueso=s.PEC[q] if esh else None, grueso=gr, **d)
        return m

    def detalle(s):
        m = Malla(True); x, y, r = s.ojo; r *= 1.30 if r < .0165 else 1.15 if r < .021 else 1.05; e2 = r * .5; dx, dy = [(s.costado(x + u * e2, y + v * e2) - s.costado(x - u * e2, y - v * e2)) / (2 * e2) for u, v in ((1, 0), (0, 1))]
        for sg in (1, -1):
            n, o, piel = np.array([sg, -dy, dx]), s.p(x, y, sg * s.costado(x, y)), s.piel
            if s.cefalo: n, o, piel = np.array([sg, .12, .10]), s.p(.0465, .004, sg * .1235), "#7c7667"
            ojo_pez(m, o, n, r * s.L, s.iris, piel, domo=.45 if s.cefalo else .30)

        def tubo(pts, rad, col, n=7):
            p = np.asarray(pts, float); k = np.linspace(0, 1, len(p)); q = np.linspace(0, 1, 10); c_, r_ = interp(q, k, p), interp(q, k, np.asarray(rad, float)); T = np.gradient(c_, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); a = np.linspace(0, 2 * np.pi, n); V = []
            for ci, ri, ti in zip(c_, r_, T):
                e1 = np.cross(ti, [0, 1, 0.1]); e1 /= np.linalg.norm(e1); V.append(ci + ri * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(ti, e1)))
            m.add(np.concatenate(V) * 1.0, np.zeros((10 * n, 2)), rejilla(10, n), np.array([0]), np.array([1.0]), None, np.broadcast_to(lineal(C(col)), (10 * n, 3)))
        for (x0, y0, l0), (x1, y1, l1), col in s.barbas:
            for sg in ((1, -1) if l1 or l0 else (1,)): tubo([s.p(x0, y0, sg * l0), s.p((x0 + x1) / 2, (y0 + y1) / 2 - .012, sg * (l0 + l1) * .6), s.p(x1, y1, sg * l1)], [.004 * s.L, .003 * s.L, .0007 * s.L], col)
        if s.pico: tubo([s.p(.03, 0), s.p(0, .002), s.p(-s.pico[0] * .5, .003), s.p(-s.pico[0], .004)], [.014 * s.L, .010 * s.L, .005 * s.L, .0008 * s.L], s.pico[1], 11)
        if s.puas:
            r_ = np.random.default_rng(1)
            for _ in range(s.puas):
                x, a = r_.uniform(.16, .72), r_.uniform(0, 2 * np.pi); h = (s.sup(x) + s.inf(x)) / 2; cy = (s.sup(x) - s.inf(x)) / 2; w = s.anc(x); o = s.p(x, cy + h * np.cos(a), w * np.sin(a)); n = np.array([np.sin(a), np.cos(a), -.55]); n /= np.linalg.norm(n); tubo([o - n * .004 * s.L, o + n * .02 * s.L, o + n * .045 * s.L], [.004 * s.L, .0028 * s.L, .0004 * s.L], "#d9cfae", 5)
        return m

    def martillo(s):
        """Cefalofoil del pez martillo."""
        m = Malla(True); q = np.linspace(-1, 1, 33); c = np.linspace(0, 2 * np.pi, 21); Q, A = np.meshgrid(q, c, indexing="ij"); cu = .046 * (1 - .22 * np.abs(Q)) * np.clip(1 - np.abs(Q) ** 9, .02, 1) ** .5; xc = .048 + .022 * Q ** 2 - .006 * np.cos(Q * 9)
        X = xc - cu * np.cos(A); Y = .004 + .016 * np.clip(1 - np.abs(Q) ** 6, .05, 1) * np.sin(A) * (1 - .25 * np.cos(A)); c = mez(lineal(C("#e4e2da")), lineal(C("#7c7667")), S(-.35, .1, np.sin(A)))
        m.add(s.p(X, Y, Q * .125).reshape(-1, 3), np.zeros((Q.size, 2)), rejilla(33, 21), np.array([0]), np.array([1.0]), None, c.reshape(-1, 3)); return m

    def partes(s):
        s.textura = s.tex_cuerpo(); o = {"cuerpo": (s.cuerpo(), dict(tex=s.textura, rugoso=s.brillo, metal=s.metal)), "aletas": (s.aletas(), dict(tex=tex_radios(), rugoso=.5, doble=True)), "detalle": (s.detalle(), dict(color=[1, 1, 1], rugoso=.15))}
        if s.cefalo: o["martillo"] = (s.martillo(), dict(color=[1, 1, 1], rugoso=.45))
        return o

    def nado(s, f):
        A, lam = {"atun": (lambda x: .02 - .0825 * x + .1625 * x * x, 1.17), "car": (lambda x: .02 - .06 * x + .135 * x * x, 1.0), "tib": (lambda x: .025 - .05 * x + .13 * x * x, 1.0), "ang": (lambda x: .025 + .065 * x, .62), "cofre": (lambda x: .075 * S(.72, 1, x), 2.0), "luna": (lambda x: 0 * x, 1.0)}[s.modo]
        y = lambda x: s.amp * A(x) * np.sin(2 * np.pi * (x / lam - f)); e = np.append(s.JX, 1.0); yy = y(e); an = np.arctan2(np.diff(yy), np.diff(e)); r = {i: rot((0, 1, 0), -(an[i] - (an[i - 1] if i else 0))) for i in range(len(s.JX))}
        al = (.35 if s.modo in ("cofre", "luna") else .14) * np.sin(2 * np.pi * f); r[s.PEC[0]], r[s.PEC[1]] = rot((0, 1, 0), al) @ rot((0, 0, 1), al * .5), rot((0, 1, 0), -al) @ rot((0, 0, 1), -al * .5)
        for k, h in enumerate(s.LOB): r[h] = rot((0, 0, 1), .38 * np.sin(2 * np.pi * f) * (1 if k == 0 else -1))
        return r, {0: np.array([yy[0] * s.L, 0, 0])}

    clips = lambda s: {"nadar": [s.nado(k / s.N) for k in range(s.N + 1)]}
    medida = property(lambda s: s.L * (1 + (s.pico[0] if s.pico else 0)))


_rad = None
def tex_radios(H=256, W=256):
    """Ocho radios que se repiten; mitad de arriba lisa, mitad de abajo con flecos."""
    global _rad
    if _rad is None:
        x = np.linspace(0, 8, W, endpoint=False)[None].repeat(H, 0) % 1; r = (np.linspace(0, 2, H, endpoint=False)[:, None].repeat(W, 1)) % 1; fle = np.arange(H)[:, None].repeat(W, 1) >= H // 2; d = np.abs(x - .5) * 2
        lum = .80 + .16 * (1 - S(.05, .55, d)) - .12 * S(.55, 1, d); a = np.where(fle, d < np.interp(r, [0, .3, .42, 1], [1.1, 1.1, .50, .22]), True); _rad = np.stack([np.round(lum * 40) / 40, a * 1.0], -1)
    return _rad


# ---------- rayas ----------
class Raya:
    grupo = "Rayas"
    def __init__(s, n, c, ancho, ataque, salida, grosor, arriba, abajo, cola, lunares=None, lob=False, hz=.45, amp=.55, ojo=(.10, .10), onda=0.0, nariz=0):
        s.__dict__.update({k: v for k, v in locals().items() if k != "s"}); s.nombre, s.cient = n, c; s.b = ancho / 2; s.N = 20; s.hz = hz; s.FPS = s.N * hz
        q = np.linspace(0, 1, len(ataque)); s.xa, s.xs = tabla(q, ataque), tabla(q, salida); s.esq = Esqueleto(); s.esq.add("cuerpo", None, [0, 0, 0]); s.J = [.18, .42, .68]
        for sd, d in (("izq", 1), ("der", -1)):
            for k, j in enumerate(s.J): s.esq.add(f"ala_{k}_{sd}", "cuerpo" if k == 0 else f"ala_{k - 1}_{sd}", [d * j * s.b, 0, -(s.xa(j) + s.xs(j)) / 2 * ancho + .3 * ancho])

    def pesos(s, q, d):
        k = np.interp(q, [0, .10, .30, .55, .80], [0, 0, 1, 2, 3]); a = np.minimum(k.astype(int), 2); f = k - a; h = np.array([0, 1, 2, 3]) + (0 if d > 0 else np.array([0, 3, 3, 3])); return np.stack([h[a], h[a + 1]], -1), np.stack([1 - f, f], -1)

    def partes(s):
        m = Malla(True); W = s.ancho; q = np.linspace(0, 1, 34); c = np.linspace(0, 1, 26); Q, K = np.meshgrid(q, c, indexing="ij"); xa, xs = s.xa(Q), s.xs(Q); X = xa + (xs - xa) * K
        T = s.grosor * ((1 - Q) ** 1.6 * .75 + .25 * (1 - Q ** 3)) * np.sin(np.pi * K ** .72) ** .8; f = rejilla(34, 26)
        for d in (1, -1):
            j, w = s.pesos(Q.ravel(), d)
            for cara in (1, -1):
                v = np.stack([d * Q * s.b, cara * T * W * (1 if cara > 0 else .55), (.3 - X) * W], -1).reshape(-1, 3); uv = np.stack([.5 + .5 * d * Q, (np.clip(X + .1, 0, 1.0) * .98 + (0 if cara > 0 else 1.0)) / 2.0], -1).reshape(-1, 2)
                n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]).sum(0)[1]; m.fuera = False; m.add(v, uv, f if n * cara > 0 else f[:, ::-1], j, w)
        H = 1024; y, x = np.mgrid[0:1:H * 1j, -1:1:H * 1j]; up = y < .5; yy = np.where(up, y, y - .5) * 2 * W; xx = x * s.b; n = ruido(H, H, (12, 8), 5); t = np.where(up[..., None], C(s.arriba) * (.85 + .3 * n)[..., None], C(s.abajo) * (.94 + .1 * n)[..., None])
        if s.lunares: paso, r, col = s.lunares; t = mez(t, col, manchas(xx + 9 * W, yy, paso * W, r * W, 3, .22, .4) * up)
        if s.lob: t = mez(t, "#e9ecec", up * gau(yy / W, .27, .05) * S(.12, .22, np.abs(x)) * (1 - S(.42, .6, np.abs(x))))
        for k in range(5): t = t * (1 - .6 * (~up) * gau(yy / W, .30 + .028 * k, .003) * gau(np.abs(x), .16, .05))[..., None]
        t = t * (1 - .8 * (~up) * gau(yy / W, .20, .005) * (np.abs(x) < .09))[..., None]
        det = Malla(True); one = np.array([0]), np.array([1.0])
        def tubo(p, r, col, n=9, pl=1.0):
            p = np.asarray(p, float); k = np.linspace(0, 1, len(p)); g = np.linspace(0, 1, 16); cc, rr = interp(g, k, p), interp(g, k, np.asarray(r, float)); a = np.linspace(0, 2 * np.pi, n); V = np.stack([cc[:, None, 0] + rr[:, None] * np.cos(a), cc[:, None, 1] + rr[:, None] * np.sin(a) * pl, np.repeat(cc[:, None, 2], n, 1)], -1)
            det.add(V.reshape(-1, 3), np.zeros((16 * n, 2)), rejilla(16, n), *one, None, np.broadcast_to(lineal(C(col)), (16 * n, 3)))
        x1 = float(s.xs(0)); tubo([(0, 0, (.3 - x1 + .06) * W), (0, .002 * W, (.3 - x1 - s.cola * .4) * W), (0, -.01 * W, (.3 - x1 - s.cola) * W)], [.018 * W, .008 * W, .0015 * W], s.arriba)
        if s.lob:
            for d in (1, -1): tubo([(d * .115 * W, 0, (.3 - .05) * W), (d * .125 * W, -.006 * W, (.3 + .05) * W), (d * .105 * W, -.02 * W, (.3 + .13) * W)], [.030 * W, .024 * W, .008 * W], s.arriba, 11, 1.3)
        th, ph = np.meshgrid(np.linspace(0, np.pi, 13), np.linspace(0, 2 * np.pi, 21), indexing="ij"); r = .021 * W
        for d in (1, -1):       # ojo sobre un bulto de piel, mirando hacia fuera
            xo, lo = s.ojo; o = np.array([d * lo * W, s.grosor * W * (.36 if not s.lob else .05), (.3 - xo) * W]); n = np.array([d * .90, .34 if not s.lob else .05, .28]); n /= np.linalg.norm(n)
            det.add((o + r * np.stack([np.sin(th) * np.cos(ph), np.cos(th), 1.35 * np.sin(th) * np.sin(ph)], -1)).reshape(-1, 3), np.zeros((th.size, 2)), rejilla(13, 21), *one, None, np.broadcast_to(lineal(C(s.arriba)), (th.size, 3))); ojo_pez(det, o + n * r * .93, n, r * .62, "#8a7a4a" if not s.lob else "#3a4048", s.arriba, domo=.4)
        return {"cuerpo": (m, dict(tex=np.clip(t, 0, 1), rugoso=.45, doble=True)), "detalle": (det, dict(color=[1, 1, 1], rugoso=.35))}

    def nado(s, f):
        r = {}
        for k in range(3):
            a = s.amp * (.35, .40, .45)[k] * np.sin(2 * np.pi * f - .75 * k); g = .16 * np.cos(2 * np.pi * f - .75 * k) + s.onda * np.sin(2 * np.pi * f - 1.2 * k)
            for d, o in ((1, 1), (-1, 4)): r[o + k] = rot((0, 0, 1), d * a) @ rot((1, 0, 0), g)
        return r, {0: np.array([0, -.035 * s.ancho * np.sin(2 * np.pi * f), 0])}

    clips = lambda s: {"nadar": [s.nado(k / s.N) for k in range(s.N + 1)]}
    medida = property(lambda s: s.ancho)


# ---------- caballito de mar ----------
class Caballito:
    grupo = "Peces"; nombre, cient, L, N, FPS = "Caballito de mar", "Hippocampus kuda", .14, 24, 16
    medida = property(lambda s: s.L)
    def __init__(s):
        # eje: de la nuca a la punta de la cola enroscada (adelante, altura)
        s.E = np.array([(.02, .40), (-.035, .33), (-.03, .24), (.03, .13), (.045, .02), (.0, -.08), (-.03, -.18), (-.02, -.28), (.03, -.36), (.10, -.385), (.145, -.33), (.12, -.275), (.075, -.29), (.08, -.325), (.10, -.32)])
        s.R = np.array([.050, .046, .055, .085, .092, .062, .044, .036, .030, .025, .020, .016, .012, .009, .005]); s.esq = Esqueleto(); s.K = [4, 5, 6, 7, 8]
        for i, k in enumerate(s.K): s.esq.add(f"cola_{i}" if i else "cuerpo", None if i == 0 else ("cuerpo" if i == 1 else f"cola_{i - 1}"), [0, s.E[k][1] * s.L, s.E[k][0] * s.L])
        s.esq.add("dorsal", "cuerpo", [0, .06 * s.L, -.04 * s.L])

    def partes(s):
        m = Malla(True); L = s.L; k = np.linspace(0, 1, len(s.E)); g = np.linspace(0, 1, 170); c, r = interp(g, k, s.E), interp(g, k, s.R); T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([T[:, 1], -T[:, 0]], -1); a = np.linspace(0, 2 * np.pi, 25); an = .5 + .5 * np.cos(g * 40 * 2 * np.pi)
        rr = r[:, None] * (1 + .10 * an[:, None] ** 3) * (1 + .07 * np.cos(a * 7)[None]); V = np.stack([rr * np.cos(a) * .62, c[:, None, 1] + rr * np.sin(a) * N[:, None, 1], c[:, None, 0] + rr * np.sin(a) * N[:, None, 0]], -1) * L
        n = ruido(170, 25, (14, 4), 3); col = mez(lineal(C("#c98a1e")), lineal(C("#f0c84a")), n) * (.72 + .35 * an[:, None, None] ** 2); idx = np.interp(g * (len(s.E) - 1), s.K, range(5)); i0 = np.minimum(idx.astype(int), 3); f = idx - i0
        m.add(V.reshape(-1, 3), np.zeros((V.size // 3, 2)), rejilla(170, 25), np.repeat(np.c_[i0, i0 + 1], 25, 0), np.repeat(np.c_[1 - f, f], 25, 0), None, col.reshape(-1, 3))
        def blob(P, R, color_, nn=15):
            P = np.array(P, float); q = np.linspace(0, 1, 26); cc, r2 = interp(q, np.linspace(0, 1, len(P)), P), interp(q, np.linspace(0, 1, len(P)), np.array(R, float)); t = np.gradient(cc, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); nn_ = np.stack([t[:, 1], -t[:, 0]], -1); b = np.linspace(0, 2 * np.pi, nn)
            v = np.stack([r2[:, None] * np.cos(b) * .7, cc[:, None, 1] + r2[:, None] * np.sin(b) * nn_[:, None, 1], cc[:, None, 0] + r2[:, None] * np.sin(b) * nn_[:, None, 0]], -1) * L; m.add(v.reshape(-1, 3), np.zeros((v.size // 3, 2)), rejilla(26, nn), np.array([0]), np.array([1.0]), None, np.broadcast_to(lineal(C(color_)), (v.size // 3, 3)))
        blob([(-.045, .385), (0, .405), (.05, .395), (.09, .365), (.15, .335), (.20, .312), (.212, .306)], [.012, .052, .055, .034, .021, .022, .008], "#dda42e"); blob([(.0, .43), (-.005, .47), (-.012, .492)], [.028, .017, .024], "#b87a1c", 9)
        for i, z in enumerate((.055, .02, -.02)): blob([(-.03 - .01 * i, .36 - .05 * i), (-.075 - .008 * i, .385 - .06 * i)], [.012, .001], "#b87a1c", 7)
        det = Malla(True); th, ph = np.meshgrid(np.linspace(0, np.pi, 9), np.linspace(0, 2 * np.pi, 15), indexing="ij")
        for d in (1, -1):
            det.add(((np.array([d * .026, .402, .055]) + .021 * np.stack([np.cos(th) * d, np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph)], -1)) * L).reshape(-1, 3), np.zeros((th.size, 2)), rejilla(9, 15), np.array([0]), np.array([1.0]), None, np.broadcast_to(lineal(C("#dda42e")), (th.size, 3))); ojo_pez(det, np.array([d * .0445, .402, .057]) * L, [d, 0, .12], .0145 * L, "#e3c878", "#c98f24", pupila=.42, domo=.45)
        al = Malla(); t, r3 = np.meshgrid(np.linspace(0, 1, 14), np.linspace(0, 1, 6), indexing="ij"); b = np.array([(-.03 , .13), (-.045, .06), (-.035, -.01)]); P = interp(t[:, 0], np.array([0, .5, 1]), b); h = .075 * np.sin(np.pi * (t * .8 + .1)); v = np.stack([t * 0, P[:, None, 1] + .01 * r3 + (t - .5) * -.03 * r3, P[:, None, 0] - h * r3 + .012], -1) * L; f = rejilla(14, 6)
        al.add(v.reshape(-1, 3), np.stack([t * 2, (r3 * .96 + .02) / 2], -1).reshape(-1, 2), f, np.array([5]), np.array([1.0]), np.tile([1., 0, 0], (84, 1)), np.broadcast_to(lineal(C("#f3dc92")), (84, 3)))
        return {"cuerpo": (m, dict(color=[1, 1, 1], rugoso=.5)), "aletas": (al, dict(tex=tex_radios(), rugoso=.5, doble=True)), "detalle": (det, dict(color=[1, 1, 1], rugoso=.1))}

    def nado(s, f):
        p = 2 * np.pi * f; r = {i: rot((1, 0, 0), .05 * np.sin(p - .6 * i)) for i in range(1, 5)}; r[0] = rot((1, 0, 0), .05 * np.sin(p)); r[5] = rot((0, 1, 0), .5 * np.sin(p * 6)); return r, {0: np.array([0, .025 * s.L * np.sin(p), 0])}
    clips = lambda s: {"nadar": [s.nado(k / s.N) for k in range(s.N + 1)]}


# ---------- fichas ----------
A = lambda x0, x1, h, col, sw=.03, d=1, **k: dict(x0=x0, x1=x1, h=h, col=col, sw=sw, d=d, **k)
Q = lambda h, xn, col, p=1.5, **k: dict(h=h, xn=xn, col=col, p=p, **k)
F = lambda x, y, l, col, a0=-15, a1=50, **k: dict(x=x, y=y, l=l, col=col, a0=a0, a1=a1, **k)


def barras(c, x, xs, ws, col, suave=.35, y=None, inc=0):
    for a, w in zip(xs, np.broadcast_to(ws, len(xs))): d = np.abs(x - a - (inc * y if y is not None else 0)); c = mez(c, col, 1 - S(w * (1 - suave), w, d))
    return c


def p_dorado(x, v, y, n): return mez(deg(v, (-1, "#f2e58a"), (-.2, "#e8cf3c"), (.35, "#3fae6a"), (.8, "#12629a")), "#1b6fb0", manchas(x, y, .022, .0045, 2) * .8)
def p_caballa(x, v, y, n):
    c = deg(v, (-1, "#f0f2ee"), (.1, "#c9d3d2"), (.25, "#5fa3a0"), (.9, "#14506a")); return mez(c, "#0c2430", S(.25, .55, np.sin(x * 150 + 2.2 * np.sin(y * 170 + n * 5))) * S(.12, .28, v))
def p_barracuda(x, v, y, n):
    c = deg(v, (-1, "#eef0ec"), (0, "#b9c3c4"), (.8, "#4d5f66")); c = barras(c, x, np.arange(.25, .8, .028), .006, "#5b6b70", .6, y, .4) if True else c; return mez(c, "#20282b", manchas(x, y, .05, .008, 5, .5, .5) * (1 - S(-.2, .1, v)) * S(.45, .6, x))
def p_salmon(x, v, y, n): return mez(deg(v, (-1, "#eceeea"), (-.1, "#c3cbcb"), (.35, "#7f949b"), (.9, "#33485a")), "#161c20", manchas(x, y, .026, .0042, 3, .5, .4) * S(.15, .4, v))
def p_trucha(x, v, y, n):
    c = deg(v, (-1, "#ece9dc"), (-.25, "#d3d2bd"), (.35, "#8d9a5c"), (.9, "#4a5a34")); c = mez(c, "#d4626b", gau(v, .05, .22) * .8); return mez(c, "#20221c", manchas(x, y, .015, .0032, 8, .5, .4) * S(-.15, .2, v))
def p_carpa(x, v, y, n): return deg(v, (-1, "#e6d29a"), (-.2, "#c79a44"), (.4, "#94702f"), (.95, "#4d3d20"))
def p_koi(x, v, y, n):
    m = ruido(*x.shape, (4, 7), 12, 2); return mez(mez("#f6f1e8", "#e2491d", S(.49, .52, m) * S(-.45, -.1, v)), "#1b1a1c", S(.72, .74, ruido(*x.shape, (6, 14), 33, 2)) * S(.0, .3, v))
def p_goldfish(x, v, y, n): return deg(v + (n - .5) * .3, (-1, "#ffd27a"), (-.2, "#ff9a26"), (.7, "#ea5a10"))
def p_lucio(x, v, y, n):
    c = deg(v, (-1, "#efe9cd"), (-.35, "#b9b86a"), (.3, "#68733a"), (.95, "#37431f")); return mez(c, "#dfd98f", manchas(x * .7, y, .020, .0062, 4, .35, .3) * S(-.6, -.2, v) * .85)
def p_lobina(x, v, y, n):
    c = deg(v, (-1, "#eeeccf"), (-.2, "#aab56a"), (.4, "#5d7436"), (.95, "#33441f")); return mez(c, "#1f2a18", S(.52, .62, n + .35 * gau(v, .05, .16) - .05) * gau(v, .05, .22))
def p_perca(x, v, y, n): return barras(deg(v, (-1, "#f0ead0"), (-.3, "#c9bd62"), (.4, "#76803a"), (.95, "#3a4722")), x, [.27, .36, .45, .54, .63, .72], .017, "#26301a", .6, y, .1) * 1.0
def p_pirana(x, v, y, n): return mez(mez(deg(v, (-1, "#d8301a"), (-.45, "#d6502a"), (.0, "#97928c"), (.9, "#3d4650")), "#e3dccf", manchas(x, y, .016, .003, 6) * .35 * S(-.2, .2, v)), "#22282d", manchas(x, y, .035, .007, 7, .4) * .4)
def p_escalar(x, v, y, n): return barras(deg(v, (-1, "#e9ebe8"), (.6, "#c4c6b4"), (1, "#a79f74")), x, [.10, .36, .62, .80], [.018, .024, .034, .012], "#17181b", .4)
def p_betta(x, v, y, n): return mez(mez("#1a2f9c", "#0d1440", S(.25, .05, x) if False else 1 - S(.08, .26, x)), "#2bb3d9", manchas(x, y, .018, .0055, 2, .1) * .6 * S(.2, .3, x))
def p_payaso(x, v, y, n):
    c = deg(v, (-1, "#ffa23a"), (.5, "#f4681a"), (1, "#dd4a0e"))
    for a, w in ((.215, .040), (.50, .045 ), (.80, .022)): b = a - .05 * np.cos(np.clip(y / .2, -1, 1) * np.pi / 2) * (a == .50); c = mez(c, "#141012", 1 - S(w * 1.05, w * 1.25, np.abs(x - b))); c = mez(c, "#fbfaf5", 1 - S(w * .82, w * .92, np.abs(x - b)))
    return c
def p_emperador(x, v, y, n):
    c = mez("#20409a", "#f2d23a", S(.45, .55, .5 + .5 * np.sin((y + .22 * x) * 215))); c = mez(c, "#f0c21e", S(.80, .83, x)); c = mez(c, "#b9c7cf", 1 - S(.13, .15, x)); d = np.abs(x - .155 - .05 * v ** 2 * (v > 0)); c = mez(c, "#0f1626", 1 - S(.018, .026, d)); return mez(c, "#0f1626", (1 - S(.05, .07, np.hypot((x - .27), (y + .08) * .7))) )
def p_cirujano(x, v, y, n):
    c = deg(v, (-1, "#2f7df0"), (.6, "#1a55dc")); o = np.hypot((x - .50) / .30, (y - .02) / .105); neg = (1 - S(.95, 1.06, o)) * S(.62, .74, np.hypot((x - .42) / .20, (y + .005) / .075)); neg = np.maximum(neg, S(.62, .68, x) * (1 - S(.045, .065, np.abs(y - .015)))); c = mez(c, "#0b1030", neg); return mez(c, "#ffd91f", S(.74, .79, x) * (1 - S(.018, .034, np.abs(y))))
def p_amarillo(x, v, y, n): return mez(deg(v, (-1, "#ffe34a"), (1, "#f5c90f")), "#ffffff", (1 - S(.008, .012, np.abs(y))) * S(.76, .78, x) * .9)
def p_leon(x, v, y, n):
    f = .5 + .5 * np.sin(x * 118 + 3 * np.sin(y * 28)); return mez(mez("#f3e6d8", "#8e2c1e", S(.30, .42, f)), "#5d1712", S(.80, .92, f))
def p_ballesta(x, v, y, n):
    c = np.broadcast_to(C("#15161f"), x.shape + (3,)); c = mez(c, "#f7f6f0", manchas(x + .02, y, .088, .037, 12, .10, .15) * (1 - S(-.02, .03, y)) * S(.14, .2, x) * (1 - S(.76, .8, x))); d = S(.035, .055, y) * S(.30, .36, x) * (1 - S(.60, .66, x)); c = mez(c, mez("#e9d04a", "#23210f", manchas(x, y, .018, .0055, 3)), d); return mez(mez(c, "#f5b91c", 1 - S(.05, .062, x)), "#e9d04a", gau(x, .11, .006) * (v > -.4) * (v < .6))
def p_globo(x, v, y, n): return mez(deg(v, (-1, "#f7f4ea"), (-.3, "#e9ddbd"), (.3, "#b7a070"), (1, "#83704a")), "#2c2417", manchas(x, y, .034, .0052, 5, .4, .3) * S(-.4, .0, v))
def p_cofre(x, v, y, n): return mez(deg(v, (-1, "#ffe45a"), (1, "#f3c312")), "#15130f", manchas(x, y, .070, .0125, 9, .22, .2))
def p_luna(x, v, y, n): return mez(deg(v, (-1, "#cfd3d3"), (0, "#a4acb0"), (1, "#626d75")), "#e2e6e6", S(.55, .75, ruido(*x.shape, (9, 9), 4)) * .55)
def p_morena(x, v, y, n): return mez(mez("#7b6a45", "#3c2f1c", S(.42, .60, ruido(*x.shape, (14, 34), 6, 2))), "#1a140c", manchas(x, y, .021, .007, 5, .4, .4) * .8)
def p_anguila(x, v, y, n): return deg(v, (-1, "#ece6c4"), (-.35, "#cbbd7c"), (.1, "#6a6440"), (.9, "#35352a"))
def p_pargo(x, v, y, n): return deg(v, (-1, "#f7d9d0"), (-.2, "#ee8a78"), (.4, "#d8422f"), (1, "#a8261d"))
def p_siluro(x, v, y, n): return mez(deg(v, (-1, "#dfd9c4"), (-.5, "#b9b194"), (-.1, "#5d5c48"), (1, "#2b2d28")), "#23241f", S(.50, .68, n) * S(-.4, 0, v) * .7)
def p_bacalao(x, v, y, n):
    c = deg(v, (-1, "#f3efe2"), (-.3, "#d6cba6"), (.3, "#9a8854"), (1, "#5f5533")); c = mez(c, "#5a4a26", manchas(x, y, .017, .0045, 5, .5, .5) * S(-.2, .1, v) * .8); return mez(c, "#f5f1e2", gau(y, .035 - .06 * S(.25, .5, x), .0035) * S(.22, .26, x))
def p_arapaima(x, v, y, n): return mez(deg(v, (-1, "#b7a98a"), (-.2, "#7d7f70"), (.5, "#4a554f"), (1, "#2c3532")), "#c2331f", S(.50, .78, x) * S(.35, .7, .5 + .5 * np.sin(x * 260) * np.cos(y * 200)) * S(-.9, -.3, v) * .9)
def p_vela(x, v, y, n): return barras(deg(v, (-1, "#eceeec"), (-.15, "#b9c4ca"), (.15, "#2f62a0"), (.8, "#122a52")), x, np.arange(.27, .8, .038), .006, "#6fb3dd", .7)
def p_espada(x, v, y, n): return deg(v, (-1, "#d9dcda"), (-.2, "#9aa3a7"), (.3, "#4b545d"), (1, "#25292f"))
def p_neon(x, v, y, n): return mez(mez(deg(v, (-1, "#e8e6dc"), (.3, "#a9a58c"), (1, "#5d5a3a")), "#e3201b", S(.42, .50, x) * (1 - S(-.02, .012, y))), "#25c9f2", gau(y, .022, .013) * (1 - S(.70, .78, x)) * 1.0)
def p_disco(x, v, y, n): return mez(barras(mez("#e98a35", "#c9502a", n), x, [.09, .22, .35, .48, .61, .74], .012, "#5a2413", .8), "#33b6c9", S(.62, .78, .5 + .5 * np.sin(y * 190 + 3.2 * np.sin(x * 34 + n * 5))) * .85)
def tib(lomo, vien, corte=-.15): return lambda x, v, y, n: mez(vien, lomo, S(corte - .10, corte + .10, v + (n - .5) * .3))
def p_ballena(x, v, y, n):
    c = tib("#46586a", "#e6e8e4", -.45)(x, v, y, n); q = S(-.45, -.2, v); c = barras(c, x, np.arange(.13, .85, .030), .0022, "#8fa2ae", .6) * q[..., None] + c * (1 - q)[..., None]; return mez(c, "#e9efef", manchas(x, y * 1.0, .015, .0036, 6, .12, .3) * q)


def fichas():
    az, am, gr, pl = "#1d3f78", "#e8b51c", "#59666b", "#a9b4b6"
    return {
     "pez_vela": lambda: Pez("Pez vela", "Istiophorus platypterus", 2.4, .155, .55, p_vela, xm=.30, ped=.20, xe=.86, e=.8, ojo=(.062, .012, .014), iris="#8fa3b5", boca=(.075, -.012, .02), branq=.17, modo="atun", pico=(.17, "#2b3a55"), metal=.3, brillo=.28,
        medianas=[A(.15, .72, [.12, .22, .235, .24, .235, .21, .16, .06], "#23479a", [.03, .05, .06, .06, .06, .06, .06, .05], borde="#142a63", radios=40), A(.76, .81, [.035, .02], az), A(.58, .68, [.075, .03, .015], az, .05, -1), A(.76, .81, [.035, .02], az, d=-1)], caudal=Q(.19, .885, "#1a2c50", 1.25), pect=F(.19, -.03, [.13, .10, .05], az, 5, 25), pelv=F(.20, -.075, [.17, .15], "#1a2c50", 15, 19, raiz=.006)),
     "pez_espada": lambda: Pez("Pez espada", "Xiphias gladius", 2.8, .185, .75, p_espada, xm=.30, ped=.16, xe=.86, e=.72, ojo=(.065, .014, .022), iris="#4a6f9c", boca=(.07, -.012, 0), branq=.19, modo="atun", pico=(.42, "#3a4048"), metal=.25, brillo=.3,
        medianas=[A(.19, .30, [.16, .08, .03, .012], "#2d333a", [.09, .06, .03, .02]), A(.60, .70, [.085, .03, .012], "#2d333a", .06, -1)], caudal=Q(.20, .89, "#262b31", 1.2), pect=F(.20, -.055, [.16, .12, .05], "#2d333a", 25, 42)),
     "dorado_mahi": lambda: Pez("Dorado (mahi-mahi)", "Coryphaena hippurus", 1.2, .185, .46, p_dorado, xm=.22, ped=.22, xe=.83, e=.50, g=.85, ojo=(.075, -.005, .013), boca=(.07, -.035, 0), branq=.18, modo="car", metal=.25, medianas=[A(.075, .80, [.05, .085, .085, .075, .06, .045, .035], "#1c6db0", .03, radios=56, borde="#184f92"), A(.44, .80, [.045, .035, .028, .022], "#d8c94a", .02, -1, radios=28)], caudal=Q(.17, .865, "#e3cb3a", 1.15), pect=F(.19, -.03, [.12, .10, .04], "#7fb9a0", 5, 35), pelv=F(.21, -.075, [.11, .07], "#3a86a8", 15, 32)),
     "barracuda": lambda: Pez("Barracuda", "Sphyraena barracuda", 1.3, .125, .71, p_barracuda, xm=.45, ped=.50, xe=.84, e=1.0, ojo=(.125, .012, .014), boca=(.115, -.005, -.08), branq=.27, metal=.35, brillo=.25, medianas=[A(.42, .48, [.06, .045, .02], gr), A(.65, .73, [.07, .04, .02], "#394347", .04), A(.66, .73, [.065, .035, .02], "#394347", .04, -1)], caudal=Q(.125, .90, "#30393d", 1.3), pect=F(.29, -.02, [.08, .07, .03], pl), pelv=F(.38, -.055, [.055, .03], pl, 10, 45)),
     "caballa": lambda: Pez("Caballa", "Scomber scombrus", .35, .168, .72, p_caballa, xm=.36, ped=.14, xe=.86, e=.72, ojo=(.075, .010, .014), boca=(.075, -.012, .02), branq=.21, modo="atun", metal=.35, brillo=.22, medianas=[A(.30, .42, [.065, .05, .025, .008], gr, .02), A(.55, .63, [.045, .02, .01], gr)] + [A(x, x + .012, [.014, .006], gr, .014, d) for x in np.linspace(.655, .81, 5) for d in (1, -1)] + [A(.56, .63, [.045, .02, .01], pl, d=-1)], caudal=Q(.115, .895, "#4d5b62", 1.2), pect=F(.225, .0, [.07, .06, .03], gr, 0, 40), pelv=F(.29, -.075, [.055, .03], pl, 10, 45)),
     "salmon": lambda: Pez("Salmón atlántico", "Salmo salar", .9, .195, .5, p_salmon, xm=.40, ped=.36, xe=.87, e=.66, ojo=(.075, .016, .011), boca=(.09, -.008, -.12), branq=.19, metal=.3, esc=.011, medianas=[A(.42, .52, [.075, .07, .045, .02], "#5f717a", .03), A(.71, .735, [.03, .02], "#5f717a", .03), A(.67, .75, [.065, .045, .02], pl, .03, -1)], caudal=Q(.105, .955, "#4d5e68", 2), pect=F(.20, -.055, [.10, .085, .04], "#77878e", 10, 45), pelv=F(.50, -.09, [.07, .05], pl, 10, 45)),
     "trucha_arcoiris": lambda: Pez("Trucha arcoíris", "Oncorhynchus mykiss", .55, .235, .5, p_trucha, xm=.40, ped=.38, xe=.87, e=.62, ojo=(.075, .018, .013), boca=(.085, -.01, -.1), branq=.20, esc=.010, medianas=[A(.42, .53, [.08, .075, .05, .02], "#8c9458", .03, banda=(3, "#3d4326")), A(.72, .745, [.03, .02], "#6d7740", .03), A(.68, .76, [.07, .05, .02], "#c98a72", .03, -1)], caudal=Q(.115, .965, "#7f8850", 2, banda=(5, "#3d4326")), pect=F(.21, -.065, [.10, .085, .04], "#c98a72", 10, 45), pelv=F(.51, -.105, [.07, .05], "#c98a72", 10, 45)),
     "carpa": lambda: Pez("Carpa común", "Cyprinus carpio", .65, .275, .56, p_carpa, xm=.36, ped=.36, xe=.82, e=.70, arr=.56, ojo=(.095, .030, .012), boca=(.03, -.012, -.2), branq=.215, esc=.030, barbas=[((.03, -.022, .012), (.045, -.055, .028), "#a8803a")], medianas=[A(.36, .66, [.10, .085, .055, .05, .045, .03], "#6d5930", .03, radios=24), A(.67, .74, [.09, .06, .03], "#b5702f", .03, -1)], caudal=Q(.15, .90, "#a0632f", 1.4), pect=F(.225, -.075, [.12, .11, .06], "#a87a38", 10, 50), pelv=F(.40, -.115, [.10, .07], "#b5702f", 10, 45)),
     "koi": lambda: Pez("Carpa koi", "Cyprinus rubrofuscus", .6, .235, .72, p_koi, xm=.34, ped=.36, xe=.80, e=.66, arr=.54, ojo=(.09, .026, .011), boca=(.03, -.012, -.2), branq=.21, esc=.026, barbas=[((.03, -.022, .012), (.045, -.055, .028), "#f0dcc8")], medianas=[A(.36, .64, [.09, .08, .055, .05, .045, .03], "#f3eee6", .03, radios=24), A(.65, .72, [.09, .06, .03], "#f3eee6", .03, -1)], caudal=Q(.15, .895, "#f3eee6", 1.4), pect=F(.22, -.06, [.13, .13, .08], "#f6f1ea", 0, 60, abre=60), pelv=F(.40, -.10, [.10, .07], "#f3eee6", 10, 45)),
     "pez_dorado": lambda: Pez("Pez dorado", "Carassius auratus", .18, .34, .55, p_goldfish, xm=.38, ped=.34, xe=.72, e=.62, arr=.54, ojo=(.085, .03, .018), iris="#d9861f", boca=(.03, -.012, -.1), branq=.21, esc=.030, medianas=[A(.32, .60, [.12, .13, .11, .08, .05], "#ff9a3a", .05, radios=20, borde="#ffc27a"), A(.58, .65, [.12, .08, .04], "#ffa84a", .06, -1, borde="#ffd29a")], caudal=Q(.21, .83, "#ff9434", 1.2, borde="#ffcf9a", bpos=.6), pect=F(.23, -.08, [.11, .11, .06], "#ffb35c", 10, 60), pelv=F(.36, -.14, [.12, .08], "#ffa84a", 20, 60)),
     "lucio": lambda: Pez("Lucio", "Esox lucius", .95, .145, .6, p_lucio, xm=.50, ped=.42, xe=.87, e=1.05, ojo=(.125, .024, .011), boca=(.105, -.002, -.02), branq=.245, medianas=[A(.68, .79, [.05, .075, .065, .035], "#a5733a", .03, banda=(3, "#4e3a1e")), A(.70, .79, [.045, .065, .055, .03], "#b0703a", .03, -1, banda=(3, "#4e3a1e"))], caudal=Q(.095, .925, "#a5733a", 1.4, banda=(3, "#4e3a1e")), pect=F(.255, -.045, [.07, .065, .04], "#b5803f", 10, 55), pelv=F(.47, -.065, [.065, .045], "#b0703a", 10, 50)),
     "lobina_negra": lambda: Pez("Lobina negra", "Micropterus salmoides", .45, .255, .6, p_lobina, xm=.36, ped=.42, xe=.84, e=.68, ojo=(.105, .028, .014), boca=(.125, -.004, -.22), branq=.27, esc=.013, medianas=[A(.33, .53, [.035, .06, .06, .05, .03], "#66753c", .02, flecos=True, radios=10), A(.55, .69, [.08, .085, .07, .04], "#6b7a40", .03), A(.61, .71, [.06, .07, .06, .03], "#7c8a4a", .03, -1)], caudal=Q(.115, .955, "#66753c", 2), pect=F(.29, -.05, [.10, .10, .06], "#a5ab72", 5, 50), pelv=F(.32, -.105, [.085, .055], "#a5ab72", 10, 45)),
     "perca": lambda: Pez("Perca", "Perca fluviatilis", .3, .25, .54, p_perca, xm=.36, ped=.34, xe=.85, e=.68, arr=.56, ojo=(.095, .028, .015), boca=(.07, -.012, -.1), branq=.24, esc=.012, medianas=[A(.30, .54, [.06, .115, .12, .095, .05, .02], "#6f7a3c", .02, flecos=True, radios=13, borde="#2b3018"), A(.58, .70, [.075, .07, .05, .03], "#8c9348", .03), A(.62, .71, [.075, .065, .03], "#e0561f", .03, -1)], caudal=Q(.105, .935, "#db5a22", 1.7), pect=F(.26, -.05, [.09, .085, .05], "#d9a24a", 5, 50), pelv=F(.29, -.10, [.095, .065], "#e0561f", 10, 45)),
     "pirana": lambda: Pez("Piraña roja", "Pygocentrus nattereri", .28, .455, .40, p_pirana, xm=.40, ped=.20, xe=.84, e=.55, arr=.50, ojo=(.105, .035, .020), iris="#d63a22", boca=(.075, -.05, .35), branq=.25, metal=.2, esc=.011, medianas=[A(.44, .61, [.12, .11, .07, .04], "#4a5257", .04), A(.70, .73, [.03, .02], "#4a5257", .03), A(.56, .77, [.09, .06, .045, .035], "#c93a22", .04, -1, radios=24)], caudal=Q(.165, .915, "#3c4449", 1.6), pect=F(.26, -.11, [.12, .10, .05], "#d6502a", 15, 50), pelv=F(.40, -.215, [.075, .05], "#d6502a", 10, 45)),
     "escalar": lambda: Pez("Pez ángel (escalar)", "Pterophyllum scalare", .13, .52, .17, p_escalar, xm=.46, ped=.20, xe=.78, e=.72, ojo=(.13, .03, .024), iris="#d9a21f", boca=(.03, .005, 0), branq=.25, hz=1.6, amp=.7, esc=.014, medianas=[A(.30, .70, [.05, .16, .42, .52, .24, .12], "#b9bcae", [.05, .14, .30, .36, .16, .06], borde="#6a6a5c", radios=26), A(.34, .70, [.05, .16, .42, .55, .24, .12], "#b9bcae", [.05, .14, .28, .34, .16, .06], -1, borde="#6a6a5c", radios=26)], caudal=Q(.17, .95, "#c9ccc0", 1.6, banda=(3, "#8c8f82")), pect=F(.29, -.02, [.12, .11, .06], "#dfe2d8", 10, 50), pelv=F(.33, -.22, [.50, .46], "#c9ccc0", 48, 53, raiz=.010, abre=12)),
     "betta": lambda: Pez("Betta", "Betta splendens", .075, .165, .62, p_betta, xm=.36, ped=.62, xe=.56, e=.66, ojo=(.055, .016, .012), iris="#2f8fc9", boca=(.02, .008, 0), branq=.14, hz=1.5, esc=.014, medianas=[A(.28, .50, [.10, .22, .30, .30, .20], "#2238b8", [.06, .12, .18, .22, .20], borde="#c0203a", bpos=.55, radios=22), A(.20, .53, [.08, .20, .28, .32, .30, .22], "#2238b8", [.05, .12, .18, .22, .24, .22], -1, borde="#c0203a", bpos=.55, radios=30)], caudal=Q(.36, 1.0, "#2238b8", 2, red=.16, borde="#c0203a", bpos=.5, radios=34), pect=F(.17, -.01, [.08, .08, .05], "#6f8fe0", 0, 55), pelv=F(.17, -.07, [.22, .16], "#c0203a", 40, 55, raiz=.012)),
     "pez_payaso": lambda: Pez("Pez payaso", "Amphiprion ocellaris", .09, .36, .50, p_payaso, xm=.40, ped=.42, xe=.83, e=.58, ojo=(.105, .035, .020), iris="#d9661f", boca=(.04, -.012, -.1), branq=.235, medianas=[A(.27, .52, [.055, .085, .075, .06], "#f4751f", .03, borde="#141012", radios=12), A(.53, .76, [.08, .11, .10, .06], "#f4751f", .04, borde="#141012", radios=14), A(.55, .75, [.08, .11, .09, .05], "#f4751f", .04, -1, borde="#141012", radios=14)], caudal=Q(.13, 1.0, "#f4751f", 2, red=.06, borde="#141012"), pect=F(.27, -.04, [.14, .15, .10], "#f4751f", -20, 60, borde="#141012", abre=50), pelv=F(.31, -.15, [.12, .09], "#f4751f", 20, 60, borde="#141012")),
     "angel_emperador": lambda: Pez("Pez ángel emperador", "Pomacanthus imperator", .35, .54, .32, p_emperador, xm=.44, ped=.24, xe=.85, e=.58, ojo=(.135, .055, .015), iris="#3a5fc0", boca=(.03, -.012, 0), branq=.22, hz=1.6, medianas=[A(.26, .80, [.03, .06, .09, .12, .15, .10], "#23489c", [.02, .03, .05, .07, .09, .05], radios=32, borde="#e9d04a", bpos=.85), A(.46, .80, [.06, .11, .13, .09], "#23489c", [.03, .05, .07, .04], -1, radios=22, borde="#5b8fe0", bpos=.8)], caudal=Q(.14, 1.0, "#f2b81c", 2, red=.05), pect=F(.27, -.05, [.14, .13, .07], "#2b3f78", 0, 50), pelv=F(.32, -.24, [.13, .08], "#23489c", 20, 50)),
     "cirujano_azul": lambda: Pez("Cirujano azul", "Paracanthurus hepatus", .25, .385, .33, p_cirujano, xm=.42, ped=.21, xe=.83, e=.60, ojo=(.115, .05, .015), iris="#1a2a66", boca=(.025, -.012, 0), branq=.20, hz=1.8, medianas=[A(.20, .77, [.04, .06, .06, .06, .05], "#1b55d8", .03, borde="#0b1030", radios=34), A(.42, .77, [.05, .055, .05, .04], "#1b55d8", .03, -1, borde="#0b1030", radios=24)], caudal=Q(.14, .945, "#ffd91f", 1.8), pect=F(.24, -.02, [.15, .12, .05], "#2f6fe6", 5, 45, borde="#ffd91f", bpos=.6), pelv=F(.27, -.17, [.09, .05], "#1b55d8", 15, 45)),
     "cirujano_amarillo": lambda: Pez("Cirujano amarillo", "Zebrasoma flavescens", .18, .50, .27, p_amarillo, xm=.45, ped=.22, xe=.83, e=.72, ojo=(.155, .065, .015), iris="#b38a12", boca=(.02, -.005, 0), branq=.24, hz=1.8, medianas=[A(.22, .79, [.08, .15, .17, .17, .15, .09], "#ffdb26", .05, radios=30), A(.42, .79, [.10, .14, .13, .08], "#ffdb26", .05, -1, radios=22)], caudal=Q(.14, .945, "#ffdb26", 1.8), pect=F(.28, -.02, [.14, .11, .05], "#ffe55c", 5, 45), pelv=F(.32, -.22, [.10, .05], "#ffdb26", 15, 45)),
     "pez_leon": lambda: Pez("Pez león", "Pterois volitans", .33, .285, .70, p_leon, xm=.36, ped=.36, xe=.80, e=.66, ojo=(.095, .045, .018), iris="#7a2a1c", boca=(.07, -.02, -.1), branq=.26, hz=.9, amp=.7, barbas=[((.09, .075, .02), (.05, .15, .035), "#a8432f")], medianas=[A(.20, .56, [.18, .27, .29, .29, .26, .18, .08], "#a8432f", [.04, .07, .09, .10, .10, .09, .06], flecos=True, radios=12, banda=(6, "#f3e6d8")), A(.58, .72, [.12, .16, .13, .07], "#e6cdb8", .06, banda=(5, "#8e2c1e")), A(.58, .70, [.11, .15, .11, .05], "#e6cdb8", .06, -1, banda=(5, "#8e2c1e"))], caudal=Q(.12, 1.0, "#e6cdb8", 2, red=.05, banda=(5, "#8e2c1e")), pect=F(.27, -.03, [.30, .38, .40, .36, .28, .16], "#f0dcc8", -50, 75, flecos=True, radios=13, banda=(6, "#8e2c1e"), abre=48, raiz=.09), pelv=F(.30, -.12, [.24, .20], "#c9836a", 25, 60, banda=(5, "#5d1712"))),
     "ballesta_payaso": lambda: Pez("Ballesta payaso", "Balistoides conspicillum", .4, .43, .42, p_ballesta, xm=.44, ped=.16, xe=.84, e=.80, ojo=(.215, .095, .014), iris="#4a4636", boca=(.02, 0, 0), branq=.27, hz=1.2, amp=.7, medianas=[A(.27, .36, [.10, .06, .02], "#15161f", .03, flecos=True, radios=4), A(.53, .76, [.10, .09, .07, .04], "#e9e2b0", .04, borde="#e9a01c", radios=22), A(.55, .76, [.10, .09, .07, .04], "#e9e2b0", .04, -1, borde="#e9a01c", radios=20)], caudal=Q(.12, 1.0, "#15161f", 2, red=.04, banda=(2, "#e9e2b0")), pect=F(.29, -.01, [.08, .08, .05], "#d9d2a0", -10, 50)),
     "pez_erizo": lambda: Pez("Pez erizo", "Diodon hystrix", .5, .30, 1.15, p_globo, xm=.36, ped=.20, xe=.85, e=.50, ojo=(.095, .055, .026), iris="#cdbb70", boca=(.02, -.005, 0), branq=.20, modo="cofre", hz=1.4, puas=170, medianas=[A(.66, .75, [.085, .10, .06], "#c9b27c", .04), A(.67, .75, [.08, .09, .05], "#d9c795", .04, -1)], caudal=Q(.085, 1.0, "#c9b27c", 2, red=.04), pect=F(.25, .0, [.10, .12, .10], "#c9b27c", -50, 50, abre=60, raiz=.06)),
     "pez_cofre": lambda: Pez("Pez cofre amarillo", "Ostracion cubicum", .2, .345, .98, p_cofre, xm=.42, ped=.26, xe=.78, e=.42, sec=.62, ojo=(.125, .085, .024), iris="#d9c23a", boca=(.015, -.03, 0), branq=.21, modo="cofre", hz=2, medianas=[A(.60, .67, [.09, .10, .06], "#ffd93a", .05), A(.62, .68, [.08, .09, .05], "#ffd93a", .05, -1)], caudal=Q(.09, 1.0, "#f5c81f", 2, red=.03), pect=F(.24, -.01, [.10, .11, .08], "#ffe05a", -40, 50, abre=55, raiz=.05)),
     "pez_luna": lambda: Pez("Pez luna", "Mola mola", 2.2, .62, .34, p_luna, xm=.42, ped=.62, xe=.90, e=.56, g=1.5, ojo=(.135, .04, .016), iris="#5d6a72", boca=(.025, .0, 0), branq=.27, modo="luna", hz=.4, medianas=[A(.62, .80, [.42, .43, .30, .12], "#717c84", [.16, .13, .10, .06], hueso=0, radios=18), A(.62, .80, [.42, .43, .30, .12], "#717c84", [.16, .13, .10, .06], -1, hueso=1, radios=18)], caudal=Q(.26, 1.0, "#89939a", 2, red=.10, radios=20), pect=F(.29, .02, [.08, .09, .06], "#717c84", -40, 40)),
     "morena": lambda: Pez("Morena gigante", "Gymnothorax javanicus", 2.0, .095, .62, p_morena, xm=.13, ped=.20, xe=.985, e=.60, g=1.7, ojo=(.030, .016, .0045), iris="#cfc39a", boca=(.055, .000, -.08), branq=.115, modo="ang", nh=22, hz=.7, medianas=[A(.10, .975, [.012, .028, .030, .028, .020], "#5f5030", .01, radios=90), A(.45, .975, [.010, .020, .020, .015], "#5f5030", .01, -1, radios=60)]),
     "anguila": lambda: Pez("Anguila europea", "Anguilla anguilla", .8, .064, .75, p_anguila, xm=.20, ped=.22, xe=.985, e=.62, g=1.8, ojo=(.026, .010, .0055), iris="#b79a4a", boca=(.030, -.001, 0), branq=.115, modo="ang", nh=22, hz=.9, brillo=.2, medianas=[A(.33, .98, [.006, .018, .020, .018, .012], "#4a4833", .01, radios=80), A(.45, .98, [.008, .018, .018, .012], "#8a8258", .01, -1, radios=60)], pect=F(.12, .0, [.035, .035, .02], "#4a4833", -20, 40, raiz=.012)),
     "pargo_rojo": lambda: Pez("Pargo rojo", "Lutjanus campechanus", .7, .325, .42, p_pargo, xm=.36, ped=.33, xe=.83, e=.68, arr=.58, ojo=(.13, .045, .017), iris="#c22a1c", boca=(.09, -.025, -.05), branq=.265, esc=.016, medianas=[A(.30, .74, [.05, .09, .085, .07, .065, .06], "#d2402f", .03, radios=24), A(.58, .70, [.075, .08, .07, .03], "#d2402f", .03, -1)], caudal=Q(.15, .925, "#c8372a", 1.6), pect=F(.29, -.05, [.17, .13, .05], "#ea8a7a", 5, 40), pelv=F(.33, -.135, [.11, .07], "#d8503e", 10, 45)),
     "siluro": lambda: Pez("Siluro", "Silurus glanis", 1.9, .150, [[0, 1.7], [.12, 1.45], [.35, .95], [.7, .5], [1, .4]], p_siluro, xm=.20, ped=.24, xe=.92, e=.55, g=.95, ojo=(.060, .020, .0055), iris="#b3a55a", boca=(.055, -.004, 0), branq=.175, modo="ang", amp=.7, nh=16, hz=.8, brillo=.25, barbas=[((.03, .008, .045), (.20, -.03, .16), "#4b4a3a"), ((.045, -.045, .025), (.07, -.10, .045), "#b9b194")], medianas=[A(.27, .295, [.05, .025], "#3a3b32"), A(.42, .915, [.045, .055, .050, .035], "#4b4a3a", .02, -1, radios=70)], caudal=Q(.060, 1.0, "#3a3b32", 2, red=.02), pect=F(.18, -.030, [.09, .085, .05], "#3f4036", 0, 50, abre=55), pelv=F(.38, -.06, [.045, .035], "#5d5c48", 10, 45)),
     "bacalao": lambda: Pez("Bacalao", "Gadus morhua", .9, .200, .72, p_bacalao, xm=.32, ped=.24, xe=.88, e=.62, ojo=(.095, .028, .013), boca=(.07, -.030, -.05), branq=.225, barbas=[((.055, -.058, 0), (.06, -.095, 0), "#cbbf9a")], medianas=[A(.28, .40, [.07, .10, .07, .03], "#87784a", .03), A(.42, .62, [.065, .075, .055, .025], "#87784a", .03), A(.64, .80, [.06, .055, .04, .02], "#87784a", .03), A(.46, .63, [.05, .06, .045, .02], "#a89a6c", .03, -1), A(.65, .80, [.05, .05, .035, .02], "#a89a6c", .03, -1)], caudal=Q(.085, .975, "#87784a", 2.5), pect=F(.24, -.01, [.10, .09, .05], "#93844f", 0, 45), pelv=F(.21, -.085, [.075, .05], "#a89a6c", 15, 45)),
     "arapaima": lambda: Pez("Arapaima", "Arapaima gigas", 2.3, .160, .66, p_arapaima, xm=.42, ped=.38, xe=.92, e=.85, ojo=(.060, .012, .008), iris="#b3863a", boca=(.045, .008, -.05), branq=.155, esc=.024, hz=.8, medianas=[A(.68, .90, [.05, .075, .075, .05], "#5a3a30", .03, radios=26), A(.71, .90, [.05, .07, .07, .045], "#6a3a2c", .03, -1, radios=24)], caudal=Q(.062, 1.0, "#6a2f24", 2, red=.025), pect=F(.17, -.055, [.09, .08, .04], "#4a453a", 10, 45), pelv=F(.52, -.075, [.06, .04], "#5a4438", 10, 45)),
     "tetra_neon": lambda: Pez("Tetra neón", "Paracheirodon innesi", .035, .225, .52, p_neon, xm=.36, ped=.36, xe=.80, e=.60, ojo=(.085, .018, .028), iris="#7fd6ee", boca=(.03, -.004, 0), branq=.20, metal=.3, brillo=.2, hz=4, medianas=[A(.44, .54, [.11, .09, .04], "#dfe6e2", .05), A(.70, .72, [.025, .015], "#dfe6e2"), A(.52, .72, [.09, .05, .03], "#dfe6e2", .04, -1)], caudal=Q(.12, .885, "#dfe6e2", 1.4), pect=F(.22, -.04, [.09, .07], "#eef2ee", 10, 45), pelv=F(.42, -.10, [.08, .05], "#eef2ee", 10, 45)),
     "pez_disco": lambda: Pez("Pez disco", "Symphysodon aequifasciatus", .17, .66, .20, p_disco, xm=.46, ped=.22, xe=.86, e=.52, ojo=(.135, .045, .024), iris="#d8321c", boca=(.025, -.005, 0), branq=.26, hz=1.3, amp=.6, medianas=[A(.24, .82, [.05, .07, .09, .11, .11, .07], "#d9682e", .04, borde="#37a9ba", radios=40), A(.42, .82, [.06, .09, .11, .11, .07], "#d9682e", .04, -1, borde="#37a9ba", radios=32)], caudal=Q(.15, .99, "#d99a5a", 3), pect=F(.30, -.05, [.15, .13, .07], "#e9b98a", 0, 45), pelv=F(.33, -.29, [.14, .07], "#c9502a", 30, 55)),
     # tiburones
     "tiburon_blanco": lambda: Pez("Tiburón blanco", "Carcharodon carcharias", 4.5, .215, .92, tib("#59646c", "#eeeeea", -.20), xm=.36, ped=.13, xe=.86, e=.78, ojo=(.065, .012, .0075), iris="#0b0b0d", boca=(.095, -.040, -.12), branq=.255, modo="tib", brillo=.5, metal=0, grupo="Tiburones", medianas=[A(.355, .465, [.105, .125, .06, .015], "#515c64", [.06, .055, .05, .05]), A(.70, .725, [.018, .008], "#515c64", .02), A(.72, .745, [.018, .008], "#7b858b", .02, -1)], caudal=Q(.155, .895, "#515c64", 1.25, inf=.80, xi=.85), pect=F(.275, -.055, [.23, .17, .11, .075, .06], "#59646c", 32, 62, abre=52, raiz=.075), pelv=F(.59, -.055, [.05, .035], "#8b949a", 20, 60, raiz=.03)),
     "tiburon_azul": lambda: Pez("Tiburón azul", "Prionace glauca", 3.0, .130, .88, tib("#2f5f9e", "#f0f1ee", -.25), xm=.40, ped=.20, xe=.80, e=.85, ojo=(.072, .008, .0095), iris="#15171c", boca=(.080, -.030, -.10), branq=.225, modo="tib", brillo=.45, metal=0, grupo="Tiburones", medianas=[A(.40, .475, [.06, .070, .035, .01], "#2b558f", [.05, .045, .04, .04]), A(.66, .70, [.025, .012], "#2b558f", .025), A(.655, .695, [.025, .012], "#5e86b8", .025, -1)], caudal=Q(.135, .86, "#2b558f", 1.1, inf=.55, xi=.35), pect=F(.24, -.035, [.25, .18, .10, .06, .045], "#2f5f9e", 35, 58, abre=55, raiz=.05), pelv=F(.55, -.045, [.04, .03], "#5e86b8", 20, 60, raiz=.025)),
     "tiburon_martillo": lambda: Pez("Tiburón martillo", "Sphyrna lewini", 3.0, .150, .85, tib("#7c7667", "#e9e7de", -.25), xm=.40, ped=.20, xe=.80, e=.75, ojo=(.05, .0, .0085), iris="#1a1a1a", boca=(.075, -.040, -.02), branq=.225, modo="tib", brillo=.5, metal=0, cefalo=True, grupo="Tiburones", medianas=[A(.285, .375, [.125, .145, .06, .015], "#6f6a5c", [.06, .055, .05, .05]), A(.64, .68, [.030, .015], "#6f6a5c", .03), A(.63, .68, [.035, .015], "#8a8474", .03, -1)], caudal=Q(.165, .855, "#6f6a5c", 1.1, inf=.50, xi=.30), pect=F(.235, -.045, [.14, .11, .08, .06, .045], "#7c7667", 35, 65, abre=50, raiz=.055), pelv=F(.52, -.05, [.045, .035], "#8a8474", 20, 60, raiz=.03)),
     "tiburon_ballena": lambda: Pez("Tiburón ballena", "Rhincodon typus", 9.0, .165, [[0, 2.6], [.10, 1.75], [.3, 1.15], [.7, .95], [1, 1.1]], p_ballena, xm=.33, ped=.20, xe=.82, e=.42, ojo=(.040, -.015, .0050), iris="#101214", boca=(.022, -.008, 0), branq=.225, modo="tib", brillo=.5, metal=0, hz=.5, grupo="Tiburones", medianas=[A(.47, .56, [.075, .085, .045, .015], "#40515f", [.05, .05, .045, .04]), A(.67, .71, [.030, .015], "#40515f", .03), A(.66, .70, [.030, .015], "#40515f", .03, -1)], caudal=Q(.170, .87, "#40515f", 1.15, inf=.62, xi=.55), pect=F(.245, -.050, [.20, .15, .10, .07, .055], "#46586a", 30, 62, abre=52, raiz=.075), pelv=F(.56, -.05, [.045, .035], "#5a6c7a", 20, 60, raiz=.03)),
     # rayas y otros
     "manta": lambda: Raya("Mantarraya gigante", "Mobula birostris", 5.0, [0.02, .035, .07, .13, .21, .32], [.47, .43, .39, .36, .35, .335], .085, "#23282e", "#eceeec", .40, lob=True, hz=.35, amp=.95, ojo=(.055, .145)),
     "raya_aguila": lambda: Raya("Raya águila", "Aetobatus narinari", 1.8, [-.12, .09, .12, .18, .25, .33], [.42, .40, .37, .35, .345, .34], .085, "#2c3440", "#f1f1ec", 1.25, lunares=(.040, .0095, "#eef2f2"), hz=.55, amp=.95, ojo=(-.02, .055)),
     "raya_latigo": lambda: Raya("Raya látigo", "Hypanus americanus", 1.1, [0.0, .06, .13, .22, .33, .46], [.86, .84, .78, .70, .61, .50], .075, "#6b5f47", "#f0ece0", 1.1, hz=.7, amp=.45, onda=.22, ojo=(.17, .075)),
     "caballito_de_mar": Caballito,
    }
