"""Atun aleta amarilla (Thunnus albacares).

Perfil lateral: silueta de PhyloPic. Ancho y pedunculo: FishShapes.
Natacion: envolvente de GUIA_AVES_PECES.md con longitud de onda 1,17 L.
"""
import numpy as np
from comun import *

L = 1.5                  # largo total (m); las curvas van de 0 (hocico) a 1 (punta de la cola)
LAMBDA, HZ, FPS, N = 1.17, 2.0, 24, 12
Y0 = 0.243               # altura del eje del cuerpo en la silueta

# x, borde superior, borde inferior (de la silueta), ancho / alto (FishShapes: 0,187 / 0,283)
P = np.array([
    [0.000, .2700, .2760, .90], [0.006, .2600, .2850, .84], [0.025, .2430, .3020, .74], [0.050, .2240, .3130, .70],
    [0.075, .2070, .3230, .68], [0.100, .1930, .3340, .67], [0.150, .1660, .3490, .66], [0.200, .1460, .3560, .66],
    [0.250, .1310, .3590, .66], [0.300, .1210, .3600, .66], [0.350, .1160, .3570, .66], [0.400, .1170, .3520, .66],
    [0.450, .1230, .3450, .66], [0.500, .1330, .3380, .66], [0.550, .1470, .3270, .66], [0.600, .1640, .3110, .68],
    [0.650, .1810, .2910, .70], [0.700, .1955, .2715, .74], [0.750, .2065, .2540, .82], [0.800, .2145, .2430, 1.05],
    [0.830, .2175, .2395, 1.30], [0.860, .2180, .2390, .95], [0.890, .2205, .2360, .40]])


def seccion(x):
    s, i, r = (interp(x, P[:, 0], P[:, k]) for k in (1, 2, 3))
    return s, i, (i - s) / 2 * r


def punto(x, y, lado=0.0):
    """Coordenadas de silueta -> metros."""
    x, y, lado = np.broadcast_arrays(np.asarray(x, float), y, lado)
    return np.stack([lado * L, (Y0 - y) * L, (0.45 - x) * L], -1)


esq = Esqueleto()
JX = np.linspace(0.06, 0.90, 13)
for i, x in enumerate(JX):
    esq.add(f"columna_{i:02}", None if i == 0 else f"columna_{i - 1:02}", punto(x, Y0))
PEC = [esq.add(f"pectoral_{s}", "columna_03", punto(.262, .272, d * .066)) for s, d in (("izq", 1), ("der", -1))]


def pesos(x):
    k = np.clip((np.asarray(x) - JX[0]) / (JX[1] - JX[0]) - .5, 0, len(JX) - 1)
    a = np.minimum(k.astype(int), len(JX) - 2)
    return np.c_[a, a + 1], np.c_[1 - (k - a), k - a]


# ---------- cuerpo ----------
def cuerpo():
    m = Malla(True)
    nu, nv = 150, 73
    u = np.linspace(0, 1, nu) ** 1.25 * .89
    a = np.linspace(0, 2 * np.pi, nv)                  # 0 lomo, pi vientre
    X, A = np.meshgrid(u, a, indexing="ij")
    s, i, w = seccion(X)
    cy, h = (s + i) / 2, (i - s) / 2
    ca, sa = np.cos(A), np.sin(A)
    e = .94
    lado = w * np.sign(sa) * np.abs(sa) ** e
    y = cy - h * np.sign(ca) * np.abs(ca) ** e
    # quilla lateral del pedunculo
    q = np.exp(-((X - .822) / .034) ** 2) * np.exp(-((A % np.pi - np.pi / 2) / .22) ** 2)
    lado = lado + np.sign(sa) * q * .012
    # opérculo: el borde trasero sobresale y cae; boca: surco
    xo = .222 - .030 * ((np.minimum(A, 2 * np.pi - A) - 1.75) / 1.0) ** 2
    am = np.minimum(A, 2 * np.pi - A)
    zona = smoothstep(.65, .95, am) * (1 - smoothstep(2.6, 2.9, am))
    d = X - xo
    rel = zona * np.where(d < 0, .0032 * np.exp(d / .030), -.0016 * np.exp(-d / .012))
    boca = -.0030 * np.exp(-((y - (.281 + .30 * X)) / .0020) ** 2) * (1 - smoothstep(.050, .062, X)) * smoothstep(.002, .008, X)
    esc = 1 + (rel + boca) / np.maximum(np.hypot(lado, y - cy), .004)
    lado, y = lado * esc, cy + (y - cy) * esc
    v = punto(X, y, lado).reshape(-1, 3)
    uv = np.stack([X / .89, A / (2 * np.pi)], -1).reshape(-1, 2)
    j, p = pesos(X.ravel())
    m.add(v, uv, rejilla(nu, nv)[:, ::-1], j, p)
    return m


def tex_cuerpo(H=1024, W=2048):
    x = np.linspace(0, .89, W)[None, :].repeat(H, 0)
    a = np.linspace(0, 2 * np.pi, H)[:, None].repeat(W, 1)
    am = np.minimum(a, 2 * np.pi - a) / np.pi           # 0 lomo, 1 vientre
    n1, n2 = ruido(H, W, (6, 10), 1), ruido(H, W, (90, 160), 2, 2)
    q = am + (n1 - .5) * .05
    lomo, azul, oro, plata, blanco = map(color, ("#0d1624", "#1f3f63", "#b99a3e", "#a9b4ba", "#dfe4e4"))
    c = lomo + (azul - lomo) * smoothstep(.10, .30, q)[..., None]
    c = c + (oro - c) * (smoothstep(.29, .335, q) * (1 - smoothstep(.36, .43, q)) * smoothstep(.10, .24, x) * .80)[..., None]
    c = c + (plata - c) * smoothstep(.355, .45, q)[..., None]
    c = c + (blanco - c) * smoothstep(.55, .85, q)[..., None]
    # hileras verticales de puntos palidos en el vientre, inclinadas
    s = (x - .30 + .05 * (am - .7)) * 46
    lin = np.exp(-(((s % 1) - .5) / .13) ** 2)
    punt = np.where((np.floor(s) % 2) == 0, np.cos(am * 210) * .5 + .5, 1.0)
    fr = lin * punt * smoothstep(.52, .60, am) * (1 - smoothstep(.86, .95, am)) * smoothstep(.28, .36, x) * (1 - smoothstep(.72, .80, x))
    c = c + (color("#8a979f") - c) * (.38 * (1 - fr) * smoothstep(.50, .58, am) * (1 - smoothstep(.80, .92, am)) * smoothstep(.27, .34, x) * (1 - smoothstep(.72, .80, x)))[..., None]
    c = c * (.93 + .14 * n2)[..., None]
    # boca, operculo y pedunculo oscuro
    S, I, _ = seccion(x)
    y = (S + I) / 2 - (I - S) / 2 * np.cos(a)
    c = c * (1 - .75 * np.exp(-((y - (.281 + .30 * x)) / .0016) ** 2) * (1 - smoothstep(.052, .062, x)))[..., None]
    xo = .222 - .030 * ((am * np.pi - 1.75) / 1.0) ** 2
    zona = smoothstep(.65, .95, am * np.pi) * (1 - smoothstep(2.6, 2.9, am * np.pi))
    c = c * (1 - .28 * zona * np.exp(-((x - xo - .0025) / .0028) ** 2))[..., None]
    c = c * (1 - .35 * smoothstep(.76, .84, x) * (1 - smoothstep(.6, .9, am)))[..., None]
    return np.clip(c, 0, 1)


# ---------- aletas ----------
def aleta(m, ataque, salida, grosor, u0, u1, nl=22, nc=9, lado=None, hueso=None):
    """Lamina con volumen entre el borde de ataque y el de salida (raiz -> punta)."""
    s = np.linspace(0, 1, nl)
    par = lambda q: interp(s, np.linspace(0, 1, len(q)), np.asarray(q, float))
    a, b = par(ataque), par(salida)
    c = np.linspace(0, 1, nc)
    pl = a[:, None] + (b - a)[:, None] * c[None, :, None]
    g = grosor * (1 - s ** 2 * .9)[:, None] * np.sqrt(np.clip(c * (1 - c) * 4, 0, 1))[None] * np.where(c < .35, 1, 1 - (c - .35) * 1.2)[None]
    base = np.zeros_like(g) if lado is None else lado(pl[..., 0], pl[..., 1], s[:, None])
    for sg in (1, -1):
        v = punto(pl[..., 0], pl[..., 1], base + sg * g).reshape(-1, 3)
        uv = np.stack(np.broadcast_arrays(u0 + (u1 - u0) * c[None], s[:, None]), -1).reshape(-1, 2)
        j, p = pesos(pl[..., 0].ravel())
        if hueso is not None:
            j, p = np.array([hueso, 3]), np.array([1.0, 0.0])
        f = rejilla(nl, nc)
        m.add(v, uv, f if sg > 0 else f[:, ::-1], j, p)


def aletas():
    m = Malla()       # u: 0-.25 amarillo, .25-.5 oscuro, .5-.75 primera dorsal, .75-1 aletillas
    am, os_, d1, al = (.01, .24), (.26, .49), (.51, .74), (.76, .99)
    aleta(m, [(.450, .127), (.482, .092), (.500, .078), (.550, .047), (.600, .024), (.650, .010), (.712, .001)],
             [(.545, .150), (.527, .098), (.555, .070), (.602, .041), (.652, .024), (.714, .003)], .0040, *am)
    aleta(m, [(.474, .338), (.505, .363), (.520, .375), (.550, .389), (.600, .405), (.650, .411), (.704, .408)],
             [(.562, .320), (.546, .350), (.566, .371), (.603, .389), (.650, .401), (.706, .406)], .0040, *am)
    aleta(m, [(.252, .135), (.262, .088), (.274, .055)], [(.470, .130), (.345, .104), (.283, .058)], .0022, *d1)
    # caudal en media luna
    aleta(m, [(.822, .2280), (.846, .186), (.875, .155), (.900, .126), (.925, .102), (.950, .081), (.975, .067), (1.0, .058)],
             [(.912, .2280), (.914, .180), (.920, .160), (.934, .138), (.949, .120), (.966, .100), (.984, .080), (1.002, .062)], .0065, *os_, nl=30)
    aleta(m, [(.822, .2280), (.846, .264), (.875, .295), (.900, .322), (.925, .346), (.950, .365), (.975, .381), (1.0, .393)],
             [(.912, .2280), (.914, .258), (.920, .272), (.934, .292), (.949, .312), (.966, .342), (.984, .368), (1.002, .390)], .0065, *os_, nl=30)
    for x in np.linspace(.578, .790, 9):
        s, i, _ = seccion(x); h = .017 * (1.25 - (x - .578) * 2.4)
        aleta(m, [(x, s + .004), (x + .010, s - h * .8), (x + .024, s - h)], [(x + .012, s + .004), (x + .015, s - h * .35), (x + .026, s - h * .95)], .0016, *al, nl=8, nc=5)
    for x in np.linspace(.592, .790, 8):
        s, i, _ = seccion(x); h = .017 * (1.25 - (x - .578) * 2.4)
        aleta(m, [(x, i - .004), (x + .010, i + h * .8), (x + .024, i + h)], [(x + .012, i - .004), (x + .015, i + h * .35), (x + .026, i + h * .95)], .0016, *al, nl=8, nc=5)
    for sg, hu in ((1, PEC[0]), (-1, PEC[1])):
        # pectoral larga, casi hasta la segunda dorsal, algo separada del costado
        def lp(x, y, s, sg=sg): return sg * (.0600 + .058 * s ** .7 - .016 * s ** 3)
        aleta(m, [(.246, .269), (.264, .2605), (.290, .260), (.360, .266), (.430, .280), (.492, .300)],
                 [(.247, .275), (.268, .2865), (.300, .291), (.365, .294), (.430, .299), (.494, .303)], .0032, *os_, nl=26, lado=lp, hueso=hu)
        # pelvicas
        def lv(x, y, s, sg=sg): return sg * (.012 + .016 * s)
        aleta(m, [(.256, .350), (.284, .382), (.312, .404), (.345, .418)], [(.326, .352), (.334, .378), (.342, .398), (.350, .417)], .0028, *d1, nl=14, lado=lv)
    return m


def tex_aletas(H=512, W=1024):
    u = np.linspace(0, 4, W, endpoint=False)[None].repeat(H, 0); k, c = np.floor(u), u % 1
    v = np.linspace(0, 1, H)[:, None].repeat(W, 1)
    base = np.array([color("#e8b51c"), color("#27313c"), color("#a7903f"), color("#f0c62a")])[k.astype(int)]
    base = np.where((k == 0)[..., None], base * (.80 + .25 * smoothstep(0, .35, v))[..., None], base)
    borde = (k == 3) * (smoothstep(.62, .92, c) + (1 - smoothstep(.0, .12, c)))
    base = base * (1 - .85 * np.clip(borde, 0, 1))[..., None]
    base = np.where((k == 2)[..., None], base * (1 - .35 * v)[..., None], base)
    rad = .5 + .5 * np.cos(c * 2 * np.pi * np.where(k == 1, 22, 14))
    return np.clip(base * (.84 + .20 * rad + .08 * (ruido(H, W, (30, 40), 5) - .5))[..., None], 0, 1)


# ---------- ojos ----------
def ojos():
    m = Malla(True); x, y, r = .068, .262, .0148
    s, i, w = seccion(np.array(x)); cy, h = (s + i) / 2, (i - s) / 2
    lat = float(w * np.sqrt(max(0, 1 - ((y - cy) / h) ** 2)))
    n = np.array([.93, .10, .34]); n /= np.linalg.norm(n)
    th, ph = np.meshgrid(np.linspace(0, np.pi * .6, 16), np.linspace(0, 2 * np.pi, 33), indexing="ij")
    for sg in (1, -1):
        e = np.array([sg * n[0], n[1], n[2]]); t = np.cross([0, 1, 0], e); t /= np.linalg.norm(t); b = np.cross(e, t)
        d = np.cos(th)[..., None] * e * .42 + np.sin(th)[..., None] * (np.cos(ph)[..., None] * t + np.sin(ph)[..., None] * b)
        v = punto(x, y, sg * (lat - .0028)) + d * r * L
        uv = np.stack([.5 + .5 * np.sin(th) * np.cos(ph), .5 + .5 * np.sin(th) * np.sin(ph)], -1)
        m.add(v.reshape(-1, 3), uv.reshape(-1, 2), rejilla(16, 33), np.array([0]), np.array([1.0]))
    return m


def tex_ojo(H=256):
    y, x = np.mgrid[-1:1:H * 1j, -1:1:H * 1j]; r = np.hypot(x, y); n = ruido(H, H, (12, 12), 9)
    c = color("#10131a") + (color("#6d7274") - color("#10131a")) * smoothstep(.70, .73, r)[..., None]
    c = c * (.85 + .3 * n * (r > .5))[..., None]
    return np.clip(c + (color("#2a3440") - c) * smoothstep(.80, .92, r)[..., None], 0, 1)


# ---------- nado ----------
def nado(fase):
    """Onda viajera: cada hueso de la columna sigue la linea media."""
    A = lambda x: .02 - .0825 * x + .1625 * x * x
    y = lambda x: A(x) * np.sin(2 * np.pi * (x / LAMBDA - fase))
    e = np.append(JX, 1.0); yy = y(e)
    ang = np.arctan2(np.diff(yy), np.diff(e))            # rumbo de cada tramo
    r = {i: rot((0, 1, 0), -(ang[i] - (ang[i - 1] if i else 0))) for i in range(len(JX))}
    al = .10 * np.sin(2 * np.pi * fase)
    r[PEC[0]], r[PEC[1]] = rot((0, 0, 1), -.10 + al), rot((0, 0, 1), .10 - al)
    return r, {0: np.array([yy[0] * L, 0, 0])}


def partes():
    return {"cuerpo": (cuerpo(), dict(tex=tex_cuerpo(), rugoso=.30, metal=.25, barniz=.5)),
            "aletas": (aletas(), dict(tex=tex_aletas(), rugoso=.45, barniz=.2, doble=True)),
            "ojos": (ojos(), dict(tex=tex_ojo(), rugoso=.08, barniz=1.0))}


ESCENA = '''
render(size=(1200,700), spp=96, ground=false)
world(top="#7fb4c9", bottom="#0e2a3a", strength=0.9)
light("area", at=(-1.6,-1.2,2.6), look=(0,0,0), power=120, size=1.6)
light("area", at=(2.4,-1.8,1.2), look=(0,0,0), power=55, size=1.4)
light("area", at=(0.5,2.4,0.4), look=(0,0,0), power=40, size=1.4, color="#8fd0ff")
'''
CAMARAS = {"lado": 'camera((3.0,0.075,0.02),(0,0.075,0),fov=31)', "tres": 'camera((2.0,-1.75,0.55),(0,0.06,-0.01),fov=33)',
           "cabeza": 'camera((0.95,-1.15,0.20),(0.0,-0.42,-0.02),fov=30)', "arriba": 'camera((0.01,0.08,3.1),(0,0.08,0),fov=31)'}
REPOSO = ({}, {})
clips = lambda: {"nadar": [nado(k / N) for k in range(N + 1)]}
