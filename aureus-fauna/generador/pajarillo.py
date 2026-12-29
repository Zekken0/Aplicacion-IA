"""Pajaritos cantores hechos desde cero: petirrojo, gorrion, azulejo, mirlo y canario.

Proporciones y colores tomados de fotos reales (iNaturalist, CC0 y CC-BY). Todo sale de este archivo: un cuerpo liso
esculpido con volumenes que se funden, alas plegadas y abiertas con las plumas pintadas una a una, cola en abanico,
pico y patas propios de cada especie. Unos 6.000 triangulos. Medidas en centimetros de petirrojo; `esc` las pasa a metros.

    python pajarillo.py [ids]      realista, anime y version lejana, con todos sus movimientos
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial.transform import Rotation as Rot
import glb

SAL = Path(__file__).parent.parent / 'modelos'; NADA = .012
def color(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def lineal(x): return np.where(x <= .04045, x / 12.92, ((np.maximum(x, 0) + .055) / 1.055) ** 2.4)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def uni(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def mz(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
def rx(g): return Rot.from_euler('x', g, degrees=True).as_matrix()
def clave(t, *kv): x, y = zip(*kv); return PchipInterpolator(x, y)(t)


# ------------------------------------------------------------------ especies
# pico: largo, alto y ancho en la base, curva hacia abajo. ala: hasta donde llega plegada. cola: largo
E = dict(
    petirrojo=dict(nombre='Petirrojo europeo', cient='Erithacus rubecula', esc=.0100, pico=(1.35, .42, .46, .10), gordo=1.04, cabeza=1.0, ala=-4.7, cola=5.6, ojo=.30, env=21, pata='#7a4c3c', cpico='#2b2522', iris='#1c120d', angulo=0),
    gorrion=dict(nombre='Gorrión común', cient='Passer domesticus', esc=.0108, pico=(1.22, .78, .74, .13), gordo=1.0, cabeza=1.07, ala=-5.0, cola=5.5, ojo=.265, env=22, pata='#a8735c', cpico='#2a2829', iris='#20140d', angulo=-3),
    azulejo=dict(nombre='Azulejo gorjicanelo', cient='Sialia sialis', esc=.0118, pico=(1.12, .40, .46, .08), gordo=.95, cabeza=1.0, ala=-6.2, cola=6.0, ojo=.30, env=26, pata='#2c2625', cpico='#1d1b1d', iris='#1a110d', angulo=8),
    mirlo=dict(nombre='Mirlo común', cient='Turdus merula', esc=.0155, pico=(1.55, .44, .46, .12), gordo=.90, cabeza=.90, ala=-5.0, cola=7.6, ojo=.27, env=24, pata='#4a352a', cpico='#f0931c', iris='#1a110c', angulo=-7),
    canario=dict(nombre='Canario', cient='Serinus canaria', esc=.0093, pico=(.82, .60, .60, .10), gordo=.96, cabeza=.98, ala=-5.0, cola=6.0, ojo=.245, env=22, pata='#dba48d', cpico='#e6b49c', iris='#1c1210', angulo=-2))


# ------------------------------------------------------------------ forma
def elipsoide(P, c, r, g=0):
    R = rx(-g).T; q = (P - np.array(c)) @ R.T; r = np.array(r); a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / r ** 2, axis=-1); return a * (a - 1) / np.maximum(b, 1e-9)


def funde(ds, k):
    h = np.stack(ds); m = h.min(0); return m - k * np.log(np.exp(-(h - m) / k).sum(0))


class Forma:
    def __init__(s, e):
        s.e = e; g, c = e['gordo'], e['cabeza']; s.cab = np.array([0, 9.28, 2.95]); o = s.cab; L, H, W, _ = e['pico']; s.base = o + np.array([0, -.08, 1.28 * c])
        s.vol = [((0, 5.75, .15), (2.42 * g, 2.35 * g, 3.45), 30), ((0, 6.75, 1.25), (2.12 * g, 2.1 * g, 2.2), 45), ((0, 8.05, 2.0), (1.55, 1.75, 1.6), 50), (o, (1.42 * c, 1.36 * c, 1.50 * c), 8), (o + (0, -.42 * c, .35 * c), (1.32 * c, 1.0 * c, 1.15 * c), 0),
                 (s.base + (0, .02, -.18), (max(.46, W * .80), max(.38, H * .72), .62), 0), ((0, 4.95, -2.7), (1.25 * g, .85, 2.3), 16), ((0, 4.25, -1.6), (1.35 * g, 1.0, 1.9), 22), ((0, 4.52, -4.6), (.86, .36, 2.3), 16)]
        if 'vol' in e: s.vol = [v if v is not None else s.vol[k] for k, v in enumerate(e['vol'])]
        s.ang = lambda t: np.interp(t, [-9, -4.6, -1, 1.2, 2.4, 3.2, 4.5], [16, 16, 24, 32, 34, 24, 4])      # inclinacion de cada anillo, por z
        s.ye = PchipInterpolator([-12, -9, -4.9, -3, -1, .8, 1.9, 2.6, 3.4, 4.4, 6], [2.62, 3.48, 4.68, 5.05, 5.62, 6.6, 7.8, 8.75, 9.2, 9.24, 9.24])
        z = np.linspace(-9, 7, 6401); d = s.sdf(np.stack([0 * z, s.ye(z), z], -1)) < 0; s.z0, s.z1 = float(z[d][0]) + .004, float(z[d][-1]) - .004; s.base = np.array([0, float(s.ye(s.z1)) - .04, s.z1 - .16])
    def sdf(s, P, cola=False):
        d = [elipsoide(P, *v) for v in s.vol]
        if cola and s.e.get('cola'): d.append(elipsoide(P, (0, 4.35, -5.6), (1.0, .42, 3.4), 16))
        return funde(d, .30)
    def rayo(s, z, th, cola=False):
        """Punto de la piel del anillo z en el angulo th (0 = lomo, pi = vientre)."""
        z, th = np.broadcast_arrays(np.asarray(z, float), np.asarray(th, float)); g = np.radians(s.ang(z)); O = np.stack([0 * z, s.ye(z), z], -1); D = np.stack([np.sin(th), np.cos(th) * np.cos(g), -np.cos(th) * np.sin(g)], -1); r = np.zeros(z.shape)
        for _ in range(48): r = np.maximum(r - .85 * s.sdf(O + D * r[..., None], cola), 0)
        return O + D * r[..., None], r
    def normal(s, P, cola=False):
        e = .02; return uni(np.stack([s.sdf(P + d, cola) - s.sdf(P - d, cola) for d in np.eye(3) * e], -1))
    def zs(s, u): return s.z0 + (s.z1 - s.z0) * (.45 * (.5 - .5 * np.cos(np.pi * u)) + .55 * np.sin(np.pi / 2 * u) ** 1.05)


# ------------------------------------------------------------------ ruido y plumas
_R = np.random.default_rng(7).random((256, 256))
def ruido(x, y): return map_coordinates(_R, [np.mod(y, 256), np.mod(x, 256)], order=1, mode='grid-wrap')


def pluma(C, a, b, w, col, borde=None, ab=.16, flat=False, sombra=.42, raq=.20, punta=.30, tinta=None):
    """Una pluma pintada de a (raiz) a b (punta), en pixeles. col, borde: color o funcion(u, v)."""
    H, W = C.shape[:2]; a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); t = (b - a) / L; n = np.array([-t[1], t[0]]); m = w * 1.5 + 3; x0, y0 = np.floor(np.minimum(a, b) - m).astype(int).clip(0); x1, y1 = np.ceil(np.maximum(a, b) + m).astype(int); x1, y1 = min(x1, W), min(y1, H)
    if x1 <= x0 or y1 <= y0: return
    y, x = np.mgrid[y0:y1, x0:x1]; u = ((x - a[0]) * t[0] + (y - a[1]) * t[1]) / L; v = ((x - a[0]) * n[0] + (y - a[1]) * n[1]); lp = punta * min(1, 2.2 * w / L / punta) if punta * L > 2.2 * w else punta
    k = np.clip((u - (1 - lp)) / lp, 0, 1); hw = w * (.72 + .28 * np.clip(u / .35, 0, 1)) * np.sqrt(np.clip(1 - k ** 2.4, 0, 1)); d = np.minimum(hw - np.abs(v), np.minimum((1 - u) * L, u * L + 2)); M = np.clip(d + .5, 0, 1); T = C[y0:y1, x0:x1]
    if sombra and not flat: S = np.clip((d + .30 * w) / (.55 * w), 0, 1) * (u > .1); T[..., :3] *= (1 - sombra * S * (1 - M))[..., None]
    vn = np.clip(v / np.maximum(hw, 1), -1, 1); q = (col(u, vn) if callable(col) else np.broadcast_to(col, u.shape + (3,))).copy()
    if borde is not None: q = mz(q, borde(u, vn) if callable(borde) else np.broadcast_to(borde, q.shape), (1 - sm(ab * w * .45, ab * w * 1.25, d)) * (u > .05))
    if tinta is not None: q = mz(q, np.broadcast_to(tinta, q.shape), 1 - sm(1.2, 2.8, d))
    elif not flat:
        barb = .5 + .5 * np.sin((u * L * .85 - np.abs(v) * 1.1) * 1.15); q = q * (1 + .075 * (barb - .5) + .16 * (ruido(u * L * .05 + a[1], v * .55 + a[0]) - .5) + .10 * vn * np.sign(t[0]))[..., None]; q = q * (1 - raq * np.exp(-(v / max(.045 * w, .8)) ** 2) * (u < .97))[..., None]
    T[..., :3] = mz(T[..., :3], np.clip(q, 0, 1), M); T[..., 3] = np.maximum(T[..., 3], M)


# ------------------------------------------------------------------ plumaje de cada especie
def h(c): return color(c)
def lomo_(y, z): return sm(-.5, .6, y - np.interp(z, [-5, -3, -1, 1, 2.5, 4], [5.2, 5.6, 6.6, 7.6, 9.4, 10.6]))
def cuerpo_color(id, P, u, n, flat):
    """Color del cuerpo en cada punto. P en cm; n: ruido en mechones (0..1), que deshilacha los limites."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; d = (n - .5) * (.55 if not flat else .30); y2, z2 = y + d * .8, z + d; hx, hy, hz = x, y2 - 9.28, z2 - 2.95; b = (lambda a, c, v: ((v > (a + c) / 2) == (a < c)) * 1.) if flat else sm; K = lambda c: np.broadcast_to(h(c), P.shape)
    if id == 'pollito': C = mz(K('#f4cf4e'), K('#fbe9a4'), b(5.8, 4.2, y2)); C = mz(C, K('#e9b43c'), lomo_(y2, z) * .75); return mz(C, K('#f1c545'), b(8.6, 9.6, y2))
    lomo = lambda lim, s=.35: b(-s, s, y2 - np.interp(z, [-6.6, -5, -3.4, -2, 0, 1.5, 2.5, 4.2], [3.75, 4.3, 4.75, *lim[1:]]))
    if id == 'petirrojo':
        C = mz(K('#efe9dc'), K('#c9b795'), b(-.2, .9, x - 1.45 - .1 * (y - 5)) * b(6.6, 5.2, y2)); C = mz(C, K('#9aa0a2'), b(5.6, 6.5, y2) * b(1.0, 1.5, x)); esp = K('#75674c'); C = mz(C, esp, lomo([4.9, 5.3, 6.6, 7.4, 8.4, 9.75])); lim = np.interp(y, [5.4, 6.1, 7, 8, 8.8, 9.6, 10.1, 10.45], [3.4, 1.75, 1.35, 1.75, 2.35, 2.75, 3.3, 4.0])
        C = mz(C, K('#98a0a3'), b(-.55, -.25, z2 - lim) * b(6.2, 6.9, y2) * (1 - lomo([9, 9, 9, 9, 9.6, 10])) ); return mz(C, mz(K('#cf6420'), K('#e07f35'), b(8, 6.2, y)), b(-.14, .14, z2 - lim) * b(5.7, 6.15, y2 + .25 * x))
    if id == 'gorrion':
        C = mz(K('#cfcac0'), K('#b3aca1'), b(.9, 1.7, x) * b(6.5, 5, y)); r = np.sin(x * 5.2 + .8) if not flat else np.sin(x * 4 + .8); esp = mz(K('#8d5a34'), K('#2f241d'), b(.25, .6, r + d)); esp = mz(esp, K('#c39a6c'), b(-.55, -.9, r + d)); esp = mz(esp, K('#8a7d6c'), b(-1.0, -2.0, z)); C = mz(C, esp, lomo([4.9, 5.2, 6.4, 7.1, 7.9, 9.2]))
        cab = b(7.75, 8.15, y2 + .25 * (z - 2)); mej = K('#e6e2da'); Q = mej; cas = b(-.05, .22, hy - .10 * hz) * b(.55, .8, hx + .35 * np.clip(hz, 0, 2) * 0) + b(-.55, -.95, hz) * b(-.95, -.55, hy) * b(.35, .6, hx); Q = mz(Q, K('#6f2f17'), np.clip(cas, 0, 1) * b(1.15, .85, hz)); gris = b(.42, .62, hy + .18 * (hz > 0) * 0) * b(.86, .66, hx); Q = mz(Q, K('#80807d'), np.clip(gris + b(.95, 1.25, hz) * b(.25, .5, hy), 0, 1)); Q = mz(Q, K('#7b7a76'), b(.45, .25, hx) * b(-.7, -1.1, hz)); C = mz(C, Q, cab)
        neg = K('#151213'); lore = b(.75, 1.0, hz) * b(.34, .16, np.abs(hy - .12 - .1 * (hz - 1))) * (x > .15); C = mz(C, neg, lore); an = np.interp(y, [6.2, 6.7, 7.5, 8.3, 8.9, 9.2], [.0, 1.15, 1.35, .85, .62, .55]); return mz(C, neg, b(.12, -.12, x + d * .7 - an) * b(1.8, 2.2, z) * b(9.35, 9.15, y) * b(6.25, 6.6, y2))
    if id == 'azulejo':
        C = mz(K('#f3efe8'), K('#d9d3cc'), b(1.2, 2, x)); her = K('#b5602c'); lim = np.interp(z, [-3, -1.5, 0, 1.5, 2.6, 4], [7, 5.6, 5.3, 5.6, 6.2, 7]); C = mz(C, her, b(-.25, .25, y2 - lim + .55 * (1.25 - x) * -1 * 0) * np.clip(b(.0, .5, z2 + 1.6), 0, 1)); C = mz(C, K('#c27a48'), b(8.2, 8.7, y2) * b(9.2, 8.7, y2)); azul = mz(K('#2d5fb3'), K('#3f7bd0'), b(9.6, 10.4, y)); return mz(C, azul, np.maximum(lomo([4.7, 5.2, 6.7, 7.3, 8.0, 9.0], .2), b(8.75, 9.0, y2 + .12 * hz)))
    if id == 'mirlo': return mz(K('#1d1b1d'), K('#131214'), b(6, 8, y))
    C = mz(K('#f7dc55'), K('#f9ecae'), b(5.6, 4.6, y2)); C = mz(C, K('#e9c12d'), lomo([4.9, 5.2, 6.5, 7.3, 8.2, 9.9])); return mz(C, K('#f5cf33'), b(8.4, 9.2, y2))


# alas: [primarias, borde], [secundarias, borde], [terciarias, borde], [coberteras, borde], [medianas, borde], [pequenas, borde], cola, borde, debajo
A = dict(
    pollito=[('#f0c84a', '#fbe69a'), ('#f0c84a', '#fbe69a'), ('#eec245', '#f8dd84'), ('#f0c84a', '#f8dd84'), ('#f1ca4e', '#f7da7c'), ('#f1ca4e', '#f5d670'), '#f0c84a', '#fbe69a', '#f8e08c'],
    petirrojo=[('#5a4c38', '#948059'), ('#665740', '#8f7a56'), ('#6a5b44', '#8b7855'), ('#6c5d45', '#a88c5b'), ('#716249', '#87755a'), ('#75674c', '#84755a'), '#6a5338', '#8a6f4c', '#b9ab95'],
    gorrion=[('#3d3028', '#a88260'), ('#43342a', '#b98c60'), ('#33271f', '#c99c6c'), ('#3a2c23', '#bd8a58'), ('#2f2520', '#efe8da'), ('#7d4526', '#99603a'), '#4a3b30', '#9a8066', '#bdb3a6'],
    azulejo=[('#22355f', '#3a6fc6'), ('#2a4c93', '#4583d8'), ('#2a4a8c', '#4a86d8'), ('#2e5aae', '#4c8ae0'), ('#2f60b8', '#4884d8'), ('#2f62ba', '#437dd0'), '#2b55a5', '#4a86da', '#98a3b5'],
    mirlo=[('#1a1716', '#2c2826'), ('#1b1918', '#2b2826'), ('#1b191a', '#2a2829'), ('#1b191a', '#2a282a'), ('#1b1a1b', '#272527'), ('#1b1a1b', '#252425'), '#161516', '#272526', '#34302e'],
    canario=[('#efe6bd', '#fffbe6'), ('#f3e08a', '#fff6cf'), ('#efd45c', '#fbeeb0'), ('#eecb42', '#faea9e'), ('#edc737', '#f6de78'), ('#ebc433', '#f2d358'), '#f3e6a6', '#fffbe2', '#f8efc8'])


def alas_textura(id, flat):
    """Atlas de 2048x1024 con alfa: ala plegada, ala abierta por arriba y por debajo, y dos plumas de cola."""
    C = np.zeros((1024, 2048, 4)); P = [(h(a), h(b)) if isinstance(x, tuple) else h(x) for x in A[id] for a, b in [x if isinstance(x, tuple) else (x, x)]]; ink = None if not flat else color('#1c1622') if id != 'mirlo' else color('#4a4652'); az = np.random.default_rng(3)
    if flat: P = [tuple(np.clip(c * 1.10, 0, 1) for c in x) if isinstance(x, tuple) else np.clip(x * 1.1, 0, 1) for x in P]
    pr, se, te, co, me, pe, cc, cb, de = P
    def g(T, x0, y0, w_, h_):      # (a, b) del ala -> pixeles
        return lambda a, b: (x0 + a * w_, y0 + b * h_)
    def f(T, q, a, b, w, c, v=0, **k):
        e = np.exp(az.normal(0, .03 if not flat else 0)); c, bo = c; pluma(T, q(*a), q(*b), w, c * e, bo * e, flat=flat, tinta=ink if k.pop('ink', True) else None, **k)
    # --- plegada: a = del hombro a la punta, b = del lomo al vientre
    T = C[0:512, 0:1152]; q = g(T, 0, 0, 1152, 512)
    for i in range(7): f(T, q, (.26, .90 - .035 * i), (.995 - .052 * i, .80 - .075 * i), 30, pr, ab=.14)
    for i in range(6): f(T, q, (.24, .80 - .07 * i), (.70 - .016 * i, .76 - .085 * i), 34, se, ab=.16)
    for i in range(4): f(T, q, (.22, .42 - .10 * i), (.70 - .055 * i, .40 - .085 * i), 46, te, ab=.20)
    for i in range(3): f(T, q, (.10, .86 + .02 * i), (.36 - .05 * i, .93 - .04 * i), 22, pr, ab=.14)      # alula y coberteras primarias
    for i in range(8): f(T, q, (.10, .90 - .105 * i), (.40 - .008 * abs(i - 2), .90 - .108 * i), 37, co, ab=.17)
    for i in range(8): f(T, q, (.05, .88 - .10 * i), (.255 - .004 * i, .86 - .104 * i), 34, me, ab=.20 if id != 'gorrion' else .34)
    for r in range(4):
        for i in range(9): f(T, q, (-.05 + .02 * r * 0, .92 - .10 * i - .05 * (r % 2)), (.175 - .043 * r, .90 - .10 * i - .05 * (r % 2)), 32, pe, ab=.2, sombra=.25)
    # --- abierta: x = envergadura, y = cuerda (0 delante). Arriba y debajo
    for x0, y0, w_, h_, deb in ((0, 512, 1152, 512, 0), (1152, 0, 896, 398, 1)):
        T = C[y0:y0 + h_, x0:x0 + w_]; q = g(T, 0, 0, w_, h_); z = w_ / 1152; tn = (lambda c: tuple(mz(x, np.broadcast_to(de, x.shape), .72) * (1 if x is c[1] else .93) for x in c)) if deb else (lambda c: c)
        for i in range(9):      # secundarias, de dentro hacia fuera
            a = .02 + .052 * i; f(T, q, (a + .02, .22), (a + .0 + .012 * i, .90 + .02 * np.sin(i)), 31 * z, tn(se if i > 1 else te), ab=.15)
        for i in range(9):      # primarias en abanico
            t = i / 8; f(T, q, (.50 + .022 * i, .22 - .021 * i), (.565 + .43 * np.sin(t * 1.35) / np.sin(1.35), .94 - .75 * t ** 1.6), (33 - 8 * t) * z, tn(pr), ab=.14)
        for i in range(10): f(T, q, (.03 + .052 * i, .08), (.035 + .054 * i, .50 - .008 * i), 30 * z, tn(co), ab=.17)
        for i in range(5): f(T, q, (.53 + .03 * i, .12), (.60 + .045 * i, .46 - .055 * i), 21 * z, tn(pr), ab=.16)
        for r in range(4):
            for i in range(17): f(T, q, (.0 + .045 * i + .02 * (r % 2), -.02), (.01 + .046 * i + .02 * (r % 2), .33 - .075 * r - .004 * i), 27 * z, tn(me if r == 0 else pe), ab=.2, sombra=.25)
    for k, (c, b_) in enumerate(((cc, cb), (cc * .92, cb))): T = C[420 + 130 * k:540 + 130 * k, 1160:2040]; pluma(T, (4, 60), (876, 60), 54, c, b_, ab=.13, punta=.10, flat=flat, tinta=ink)
    m = C[..., 3] < .5; pes = gaussian_filter((~m).astype(float), 5) + 1e-6; rel = np.stack([gaussian_filter(C[..., i] * ~m, 5) / pes for i in range(3)], -1); media = C[~m][:, :3].mean(0); C[..., :3] = np.where(m[..., None], np.where((pes > 1e-3)[..., None], rel, media), C[..., :3]); return C


# ------------------------------------------------------------------ mallas
def rejilla(a, b):
    i, j = np.meshgrid(np.arange(a - 1), np.arange(b - 1), indexing='ij'); p = (i * b + j).ravel(); return np.r_[np.c_[p, p + 1, p + b + 1], np.c_[p, p + b + 1, p + b]]


def norm(v, f):
    n = np.zeros_like(v); e = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, k], e) for k in range(3)]; return uni(n)


def mat(nombre, base=None, rug=.85, alfa='OPAQUE', doble=False): return dict(nombre=nombre, base=base, normal=None, mr=None, emi=None, color=[1, 1, 1, 1], rug=rug, met=0, alfa=alfa, corte=.45, doble=doble)


H_ = ['cuerpo', 'cuello', 'cabeza', 'pico_inf', 'cola', 'cola_izq', 'cola_der'] + [f'{p}_{w}' for w in ('izq', 'der') for p in ('plegada', 'humero', 'cubito', 'mano', 'pata', 'tarso', 'pie')]
PA = dict(cuerpo=None, cuello='cuerpo', cabeza='cuello', pico_inf='cabeza', cola='cuerpo', cola_izq='cola', cola_der='cola', plegada='cuerpo', humero='cuerpo', cubito='humero', mano='cubito', pata='cuerpo', tarso='pata', pie='tarso')
I = {n: i for i, n in enumerate(H_)}


class Pajaro:
    TILT = 28      # inclinacion del cuerpo posado
    def __init__(s, id, estilo='real', detalle=2):
        s.id, s.e, s.det, s.flat = id, E[id], detalle, estilo == 'anime'; s.f = Forma(s.e); s.M = []; e = s.e
        s.cad = np.array([0, 4.35, -.15]); s.rod = lambda sg: np.array([sg * .92, 2.65, -1.0]); s.pie0 = lambda sg: np.array([sg * .98, .16, .15]); s.cadera = lambda sg: np.array([sg * .85, 4.1, .15]); s.hom = lambda sg: np.array([sg * 1.35, 7.15, 1.35]); s.env = e['env'] / 2 - 1.35
        G = np.tile(np.eye(4), (len(H_), 1, 1)); p = dict(cuerpo=s.cad, cuello=(0, 7.55, 1.75), cabeza=(0, 8.85, 2.65), pico_inf=s.f.base + (0, -.05, -.35), cola=(0, 4.85, -3.9), cola_izq=(0, 4.85, -3.9), cola_der=(0, 4.85, -3.9))
        for n, v in p.items(): G[I[n], :3, 3] = v
        R = rx(-s.TILT)
        for w, sg in (('izq', 1), ('der', -1)):
            for n, d in (('plegada', 0), ('humero', 0), ('cubito', .24), ('mano', .50)): G[I[f'{n}_{w}'], :3, 3] = s.hom(sg) + R @ np.array([sg * d * s.env, 0, 0]); G[I[f'{n}_{w}'], :3, :3] = R
            for n, v in (('pata', s.cadera(sg)), ('tarso', s.rod(sg)), ('pie', s.pie0(sg))): G[I[f'{n}_{w}'], :3, 3] = v
        s.G0 = G; s.cuerpo(); s.alas(); e.get('cola') and s.cola(); s.pico(); s.patas(); s.ojos()
    def pon(s, nombre, v, f, m, w, uv=None, n=None, c=None):
        """w: lista de (hueso, peso por punto)."""
        W = np.zeros((len(v), len(H_))); [np.add.at(W, (slice(None), I[b]), p) for b, p in w]; j = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, j, 1); w4 /= w4.sum(1, keepdims=True); x = dict(nombre=nombre, v=v, n=norm(v, f) if n is None else n, uv=np.zeros((len(v), 2)) if uv is None else uv, j=j, w=w4, f=f, mat=m)
        if c is not None: x['c'] = np.c_[lineal(np.broadcast_to(c, (len(v), 3))), np.ones(len(v))]
        s.M.append(x); return x
    def pesos_cuerpo(s, P):
        q = P[:, 1] * .80 + P[:, 2] * .60; a = sm(5.9, 7.6, q); b = sm(7.75, 8.95, q); return [('cuerpo', 1 - a), ('cuello', a * (1 - b)), ('cabeza', a * b)]
    def pinta(s, P, z, th, r):
        F = s.flat; arc = th * np.maximum(r, .3); t = z * 1.12; n1 = ruido(arc * 6 + 9, t * 1.1 + 31); n2 = ruido(arc * 15, t * 2.3); n3 = ruido(arc * 36, t * 4.5); me = .5 * n1 + .32 * n2 + .18 * n3; fi_ = .16 * n1 + .40 * n2 + .44 * n3; C = np.array(cuerpo_color(s.id, P, z, np.clip(.5 + (me - .5) * 1.5, 0, 1), F)); L = C @ [.3, .59, .11]
        if not F:
            fi = np.floor(t / .40); u = t / .40 - fi; vv = arc / .46 + .5 * np.mod(fi, 2); vv = vv - np.floor(vv) - .5; esc = sm(-.55, -.25, -(np.hypot(vv * 1.5, (u - .25) * .9))) ; esc = np.clip(1 - np.hypot(vv * 1.55, np.clip(.75 - u, 0, 1) * 1.05), 0, 1); am = (.11 * (1 - sm(7.2, 8.6, P[..., 1])) + .02) * sm(.0, .5, th); C = C * (1 + am * (esc - .45) + (.62 if s.id != 'mirlo' else .9) * (fi_ - .5))[..., None]
            C = C * (1 - .20 * sm(5.6, 3.6, P[..., 1]))[..., None]; o = s.co; dd = np.linalg.norm(np.stack([np.abs(P[..., 0]) - o[0], P[..., 1] - o[1], P[..., 2] - o[2]], -1), axis=-1); R = s.e['ojo']
            if s.id == 'mirlo': C = mz(C, np.broadcast_to(h('#e79a26'), C.shape), sm(1.38, 1.24, dd / R))
            else: C = mz(C, C * .35, sm(1.45, 1.15, dd / R)); C = mz(C, np.broadcast_to(h('#d8cfbf') if s.id in ('petirrojo', 'canario', 'pollito') else h('#8d8a86') if s.id == 'gorrion' else h('#cfd3da'), C.shape), sm(.13, .05, np.abs(dd / R - 1.32)) * .55)
        elif s.id == 'mirlo': C = mz(C, np.broadcast_to(h('#3a3644'), C.shape), (me + .06 * (P[..., 1] - 7) > .66) * 1.)
        return np.clip(C, 0, 1)
    def cuerpo(s):
        f, e = s.f, s.e; o = f.cab + np.array([0, .30, .80]) * [0, e['cabeza'], e['cabeza']]; X = np.linspace(.2, 2.2, 400); q = np.stack([X, 0 * X + o[1], 0 * X + o[2]], -1); s.co = np.array([X[np.argmin(np.abs(f.sdf(q)))], o[1], o[2]]); s.no = f.normal(s.co)
        nu, nv = {2: (40, 25), 1: (40, 25), 0: (13, 9)}[s.det]; U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); P, r = f.rayo(f.zs(U), V * np.pi); P[0], P[-1] = P[0].mean(0), P[-1].mean(0); n = f.normal(P); v = P.reshape(-1, 3); g = rejilla(nu, nv); q = np.cross(v[g[:, 1]] - v[g[:, 0]], v[g[:, 2]] - v[g[:, 0]]); g = g if (q * n.reshape(-1, 3)[g[:, 0]]).sum() > 0 else g[:, ::-1]; ar = np.linalg.norm(np.cross(v[g[:, 1]] - v[g[:, 0]], v[g[:, 2]] - v[g[:, 0]]), axis=1); g = g[ar > 1e-6]
        if s.det == 0: z = f.zs(U); c = s.pinta(P, z, np.abs(V) * np.pi, r).reshape(-1, 3); s.pon('cuerpo', v, g, mat('lejos'), s.pesos_cuerpo(v), n=n.reshape(-1, 3), c=c); return
        L = 1024; gu, gv = np.meshgrid(np.linspace(0, 1, 160), np.linspace(0, 1, 96), indexing='ij'); Q, rr = f.rayo(f.zs(gu), gv * np.pi); y, x = np.mgrid[0:L, 0:L]; y, x = [np.clip((k / (L - 1) - .004) / .992, 0, 1) * (L - 1) for k in (y, x)]; c_ = [x / (L - 1) * 159, y / (L - 1) * 95]; Pt = np.stack([map_coordinates(Q[..., i], c_, order=1) for i in range(3)], -1); rt = map_coordinates(rr, c_, order=1); im = s.pinta(Pt, f.zs(x / (L - 1)), y / (L - 1) * np.pi, rt)
        s.pon('cuerpo', v, g, mat('cuerpo', Image.fromarray((im * 255 + .5).astype(np.uint8)), .9), s.pesos_cuerpo(v), np.c_[U.ravel(), np.abs(V).ravel()] * .992 + .004, n.reshape(-1, 3))
    def alas(s):
        f, e = s.f, s.e; T = alas_textura(s.id, s.flat); s.T = T
        if s.det: im = Image.fromarray((np.clip(T, 0, 1) * 255 + .5).astype(np.uint8)); s.mp = mat('plumas', im, .8, 'MASK', True)
        def toma(uv): c = [np.clip(uv[:, 1] * 1023, 0, 1023), np.clip(uv[:, 0] * 2047, 0, 2047)]; return np.stack([map_coordinates(gaussian_filter(T[..., i], 9), c, order=1) for i in range(3)], -1)
        na, nb = {2: (15, 9), 1: (15, 9), 0: (5, 3)}[s.det]; a, b = np.meshgrid(np.linspace(0, 1, na), np.linspace(0, 1, nb), indexing='ij'); z = 2.15 + (e['ala'] - 2.15) * a; arr = np.interp(a, [0, .15, .45, .75, 1], [34, 20, 12, 14, 26]); aba = np.interp(a, [0, .12, .35, .6, .85, 1], [82, 104, 112, 98, 74, 56]); th = np.radians(arr + (aba - arr) * b)
        P, _ = f.rayo(z, th, True); n = f.normal(P, True); alto = .10 + .20 * np.sin(np.pi * np.clip(b, 0, 1)) ** .8 * np.interp(a, [0, .2, .8, 1], [.3, 1, .6, .15]); P = P + n * alto[..., None] * (1 if s.det else 1.6); v = P.reshape(-1, 3); g = rejilla(na, nb); uv = np.c_[(8 + a.ravel() * 1136) / 2048, (8 + b.ravel() * 496) / 1024]
        for w, sg in (('izq', 1), ('der', -1)):
            vv = v * [sg, 1, 1]; nn = norm(vv, g); ok = (nn * (n.reshape(-1, 3) * [sg, 1, 1])).sum() > 0; gg = g if ok else g[:, ::-1]; nn = uni(norm(vv, gg) * .6 + n.reshape(-1, 3) * [sg, 1, 1]); pw = [(f'plegada_{w}', np.ones(len(v)))]
            s.pon('ala', vv, gg, s.mp if s.det else mat('lejos'), pw, uv, nn, None if s.det else toma(uv))
        # abierta, tendida a los lados en el plano del cuerpo
        if not e.get('cola'): return      # el pollito no vuela
        na, nb = {2: (13, 6), 1: (13, 6), 0: (5, 3)}[s.det]; a, b = np.meshgrid(np.linspace(0, 1, na), np.linspace(0, 1, nb), indexing='ij'); cu = s.env * .60; B = rx(-s.TILT)
        for w, sg in (('izq', 1), ('der', -1)):
            x = a * s.env - .35 * (1 - a); zz = 1.15 + .55 * np.sin(np.pi * np.clip(a * 1.05, 0, 1)) * (a < .95) - b * cu; y = .30 * np.sin(np.pi * np.clip(b * .9 + .08, 0, 1)) * (1 - .55 * a) - .25 * a ** 2 * 0; L = np.stack([sg * x, y, zz], -1).reshape(-1, 3); vv = L @ B.T + s.hom(sg); k1, k2 = sm(.18, .30, a).ravel(), sm(.44, .56, a).ravel(); pw = [(f'humero_{w}', 1 - k1), (f'cubito_{w}', k1 * (1 - k2)), (f'mano_{w}', k1 * k2)]
            up = B @ np.array([0, 1., 0]); nn = norm(vv, g2 := rejilla(na, nb)); g2 = g2 if (nn @ up).sum() > 0 else g2[:, ::-1]; nn = norm(vv, g2); uv = np.c_[(8 + a.ravel() * 1136) / 2048, (520 + b.ravel() * 496) / 1024]; ub = np.c_[(1160 + a.ravel() * 880) / 2048, (8 + b.ravel() * 382) / 1024]
            if s.det == 0: s.pon('abierta', vv, g2, mat('lejos'), pw, uv, nn, toma(uv)); s.pon('abierta', vv - up * .06, g2[:, ::-1], mat('lejos'), pw, ub, -nn, toma(ub)); continue
            una = dict(s.mp, nombre='plumas_ala', doble=False); una = getattr(s, 'mu', None) or una; s.mu = una; s.pon('abierta', vv, g2, una, pw, uv, nn); s.pon('abierta', vv - up * .03, g2[:, ::-1], una, pw, ub, -nn)
    def cola(s):
        L = s.e['cola']; B = rx(-15); o = np.array([0, 4.72, -3.6]); N = 12 if s.det else 2; nl = 5 if s.det else 2
        for i in range(N):
            t = (i - (N - 1) / 2) / ((N - 1) / 2); k = abs(t); a = np.linspace(0, 1, nl); lar = (L + 1.0) * (1 - .05 * (s.id == 'gorrion') * (1 - k) - .05 * k ** 3); an = .44 if s.det else .8; A_, S_ = np.meshgrid(a, [-1., 0, 1.] if s.det else [-1., 1.], indexing='ij'); g = np.radians(4.2 * t); x = t * .34 + S_ * an; z = -A_ * lar; y = -.030 * k * N / 2 * .5 - .05 * np.abs(S_) - (.22 + .25 * A_) * np.abs(x + A_ * lar * np.sin(g)) ** 1.25; Q = np.stack([x * np.cos(g) - z * np.sin(g) * -1 * 0 + (-z) * np.sin(g), y, z * np.cos(g)], -1).reshape(-1, 3); v = Q @ B.T + o; f = rejilla(nl, 3 if s.det else 2); nn = norm(v, f); f = f if (nn @ (B @ [0, 1., 0])).sum() > 0 else f[:, ::-1]; nn = norm(v, f); fi = 550 if k > .8 else 420; uv = np.c_[(1160 + A_.ravel() * 880) / 2048, (fi + 6 + (S_.ravel() + 1) / 2 * 108) / 1024]; pw = [('cola', np.full(len(v), 1 - k)), ('cola_izq' if t > 0 else 'cola_der', np.full(len(v), k))]
            if s.det: s.pon('cola', v, f, s.mp, pw, uv, nn)
            else: c = np.broadcast_to(h(A[s.id][6]), (len(v), 3)); s.pon('cola', v, f, mat('lejos'), pw, uv, nn, c); s.pon('cola', v - B @ [0, .05, 0], f[:, ::-1], mat('lejos'), pw, uv, -nn, c)
    def pico(s):
        L, H, W, cu = s.e['pico']; o = s.f.base + np.array([0, -.04, -.14]); L = L + .20; c = h(s.e['cpico']); ns, nr = (9, 9) if s.det else (2, 5); m = mat('pico', rug=.42) if s.det else mat('lejos')
        for arr in (1, 0):
            t = np.linspace(0, 1, ns) ** .9; an = np.linspace(0, np.pi, nr); k = (1 - t ** (1.5 if s.id in ('gorrion', 'canario', 'pollito') else 1.15)) if s.det else np.array([1, .04]); k = np.maximum(k, .035); Lz = L * (1 if arr else .93); hh = H * (.60 if arr else .46) * k; ww = W * .5 * (k ** .9); T_, A_ = np.meshgrid(np.arange(ns), an, indexing='ij'); x = np.cos(A_) * ww[T_]; y = np.sin(A_) ** .85 * hh[T_] * (1 if arr else -1) - (cu * t ** 2.4)[T_] * 1.6 + (0 if arr else -.012); z = t[T_] * Lz
            v = (np.stack([x, y, z], -1) + o).reshape(-1, 3); f = rejilla(ns, nr); q = v - (o + np.array([0, 0, 1]) * (v[:, 2:] - o[2])); nn = norm(v, f); f = f if (nn * q).sum() > 0 else f[:, ::-1]; tapa = np.array([[i * nr, i * nr + nr - 1, (i + 1) * nr] for i in range(ns - 1)] + [[i * nr + nr - 1, (i + 1) * nr + nr - 1, (i + 1) * nr] for i in range(ns - 1)]); tapa = tapa if not arr else tapa[:, ::-1]
            cc = np.broadcast_to(c, (len(v), 3)) * (.85 + .3 * np.sin(A_).reshape(-1, 1)) * (1 if arr else .92); cc = np.clip(cc, 0, 1)
            if s.id == 'gorrion' and not arr: cc = cc * 1.25
            s.pon('pico', v, np.r_[f, tapa] if s.det else f, m, [('cabeza' if arr else 'pico_inf', np.ones(len(v)))], n=norm(v, f), c=cc)
    def patas(s):
        c = h(s.e['pata']); m = mat('patas', rug=.55) if s.det else mat('lejos'); nr = 6 if s.det else 3; panza = s.pinta(np.array([[1.2, 4.2, -.4]]), np.array([-.4]), np.array([2.2]), np.array([2.]))[0]
        def tubo(p, r, b, cc, w=None):
            p = np.array(p, float); r = np.array(r); t = uni(np.gradient(p, axis=0)); x = np.array([1., 0, 0]) if abs(t[0][0]) < .8 else np.array([0, 1., 0]); u = uni(np.cross(t, x)); q = np.cross(t, u); a = np.linspace(0, 2 * np.pi, nr, endpoint=False); n = np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * q[:, None]; v = (p[:, None] + n * r[:, None, None]).reshape(-1, 3); k = len(p); i, j = np.meshgrid(np.arange(k - 1), np.arange(nr), indexing='ij'); A_, B_ = (i * nr + j).ravel(), (i * nr + (j + 1) % nr).ravel(); f = np.r_[np.c_[A_, B_, B_ + nr], np.c_[A_, B_ + nr, A_ + nr]]; e = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); f = f if (e * n.reshape(-1, 3)[f[:, 0]]).sum() > 0 else f[:, ::-1]
            s.pon('patas', v, f, m, w(v) if w else [(b, np.ones(len(v)))], n=n.reshape(-1, 3), c=cc if np.ndim(cc) == 1 else np.repeat(cc, nr, 0))
        for w, sg in (('izq', 1), ('der', -1)):
            K, R, F = s.cadera(sg), s.rod(sg), s.pie0(sg); d = R - K; ts = np.linspace(-.1, 1.04, 6 if s.det else 3); rr = np.interp(ts, [0, .35, .75, 1.04], [.62, .60, .27, .13]); tubo([K + d * t for t in ts], rr, f'pata_{w}', np.array([mz(panza, c, sm(.93, 1.02, t)) for t in ts]))
            tubo([R - (F - R) * .02, R + (F - R) * .1, R + (F - R) * .5, F] if s.det else [R, F], [.13, .115, .095, .125] if s.det else [.12, .12], f'tarso_{w}', c * (1 if s.det else .95))
            for g, l in ((0, 1.25), (sg * 27, 1.0), (-sg * 27, .95), (180, 1.0)):
                if not s.det and g in (sg * 27,): continue
                D = np.array([np.sin(np.radians(g)), 0, np.cos(np.radians(g))]); p = [F + D * l * t + np.array([0, y - .16, 0]) for t, y in ((0, .16), (.35, .17), (.72, .11), (.80, .13), (1.02, .02))]; tubo(p if s.det else [p[0], p[3]], [.115, .10, .085, .06, .012] if s.det else [.12, .07], f'pie_{w}', np.array([c, c, c, c * .55, c * .4]) if s.det else c)
    def ojos(s):
        if s.flat and s.det: return
        R = s.e['ojo']; k, r = (6, 16) if s.det else (3, 5); c = h(s.e['iris'])
        for sg in (1, -1):
            n = s.no * [sg, 1, 1]; n = uni(n + [0, .02, .06]); R = s.e['ojo'] * (1.55 if s.det else 1.15); o = s.co * [sg, 1, 1] - n * R * (.76 if s.det else .72); x = uni(np.cross([0, 1., 0], n)); y = np.cross(n, x); a, b = np.meshgrid(np.linspace(0, np.pi * (.30 if s.det else .5), k), np.linspace(0, 2 * np.pi, r), indexing='ij'); q = np.cos(a)[..., None] * n + np.sin(a)[..., None] * (np.cos(b)[..., None] * x + np.sin(b)[..., None] * y); v = (o + q * R).reshape(-1, 3); f = rejilla(k, r); nn = norm(v, f); f = f if (nn * q.reshape(-1, 3)).sum() > 0 else f[:, ::-1]; cc = np.where((a.ravel() < .42)[:, None], c * .25, c * 1.35)
            s.pon('ojo', v, f, mat('ojos', rug=.06) if s.det else mat('lejos'), [('cabeza', np.ones(len(v)))], n=q.reshape(-1, 3), c=np.clip(cc, 0, 1))
            if s.det:      # brillo
                p = o + uni(n * .90 + y * .24 + np.array([0, 0, .16])) * R * 1.012; d = uni(p - o); x2 = uni(np.cross([0, 1., 0], d)); y2 = np.cross(d, x2); a2 = np.linspace(0, 2 * np.pi, 7)[:-1]; v = np.r_[[p + d * .004], p + (np.cos(a2)[:, None] * x2 + np.sin(a2)[:, None] * y2) * R * .085]; f = np.array([[0, 1 + i, 1 + (i + 1) % 6] for i in range(6)]); f = f if (norm(v, f)[0] @ d) > 0 else f[:, ::-1]; s.pon('brillo', v, f, dict(mat('brillo'), plano=True), [('cabeza', np.ones(7))], n=np.tile(d, (7, 1)), c=np.array([.93, .95, 1.]))

# ------------------------------------------------------------------ movimientos
FPS_ = 60; ALETEO = 8      # fotogramas por aleteo
class Rig:
    def __init__(s, p):
        s.p = p; s.G0 = p.G0; s.nom = list(H_); s.padre = [-1 if PA[(b := n if n in PA else n[:-4])] is None else I[PA[b]] if PA[b] in I else I[PA[b] + n[-4:]] for n in H_]; s.lz = [(np.linalg.norm(p.rod(q) - p.cadera(q)), np.linalg.norm(p.pie0(q) - p.rod(q))) for q in (1, -1)]; inv = np.linalg.inv(s.G0); s.L0 = np.stack([inv[a] @ g if a >= 0 else g for a, g in zip(s.padre, s.G0)])
        v = np.concatenate([x['v'] for x in p.M if x['nombre'] == 'pico']); s.punta = v[v[:, 2].argmax()]
    def __call__(s, tilt=0., sube=0., avanza=0., lado=0., gira=0., balanceo=0., cuello=0., cab=(0, 0, 0), cola=0., abre=0., plegada=1., fase=0., amp=1., pies=None, patas=1., pico=0.):
        """tilt: grados hacia delante respecto a posado. cab: giro, inclinacion y ladeo de la cabeza (0 = mira al frente). patas: 1 en el suelo, 0 recogidas."""
        L = s.L0.copy(); G = np.empty_like(L); pl = plegada; do = float(sm(0, .85, pl)); e1 = max(NADA, 1 - float(sm(.35, .95, pl)) * (1 - NADA)); e2 = max(NADA, float(sm(.30, .92, pl))); R0 = Rot.from_euler('yxz', [gira, tilt, balanceo], degrees=True).as_matrix(); L[0, :3, :3] = R0; L[0, :3, 3] += (lado, sube, avanza); w = 2 * np.pi * fase; up = np.cos(w); y, inc, lad = cab
        L[I['cuello'], :3, :3] = Rot.from_euler('yx', [y * .28, cuello], degrees=True).as_matrix(); L[I['cola'], :3, :3] = rx(-cola); L[I['cola_izq'], :3, :3] = rx(-15) @ Rot.from_euler('y', -abre, degrees=True).as_matrix() @ rx(15); L[I['cola_der'], :3, :3] = rx(-15) @ Rot.from_euler('y', abre, degrees=True).as_matrix() @ rx(15); L[I['pico_inf'], :3, :3] = rx(pico)
        for q, sg in (('izq', 1), ('der', -1)):
            fl = (12 + 52 * up) * amp; sub = np.clip(-np.sin(w), 0, 1) * amp      # sub: al subir recoge la mano
            def J(n, zz, yy, xx=0): L[I[f'{n}_{q}'], :3, :3] = L[I[f'{n}_{q}'], :3, :3] @ Rot.from_euler('yzx', [sg * yy, sg * zz, xx], degrees=True).as_matrix()
            J('humero', fl * (1 - do) - 24 * do, (-8 + 20 * sub) * (1 - do) + 62 * do, (12 * np.sin(w) * amp - 4) * (1 - do)); J('cubito', (-16 * np.sin(w - .5) * amp - 5) * (1 - do), -26 * sub * (1 - do) - 40 * do); J('mano', (-20 * np.sin(w - 1.0) * amp - 4) * (1 - do), 40 * sub * (1 - do) + 85 * do)
            L[I[f'humero_{q}'], :3, :3] *= e1; L[I[f'plegada_{q}'], :3, :3] *= e2
        for i, a in enumerate(s.padre): G[i] = L[i] if a < 0 else G[a] @ L[i]
        c = I['cabeza']; G[c, :3, :3] = Rot.from_euler('yxz', [gira + y, inc, lad], degrees=True).as_matrix(); G[I['pico_inf']] = G[c] @ L[I['pico_inf']]
        for k, (q, sg) in enumerate((('izq', 1), ('der', -1))):
            a, b, f = (I[f'{n}_{q}'] for n in ('pata', 'tarso', 'pie')); hip = G[a, :3, 3].copy(); dz, dy = pies[k] if pies else (0, 0); suelo = s.p.pie0(sg) + (0, dy, dz); rec = G[0, :3, :3] @ (s.p.pie0(sg) * [.75, 0, 0] + np.array([0, -.35, -1.9])) + G[0, :3, 3]; pie = suelo * patas + rec * (1 - patas); l1, l2 = s.lz[k]; v = pie - hip; d = np.clip(np.linalg.norm(v), abs(l1 - l2) * 1.05, (l1 + l2) * .9995); u = uni(v); pie = hip + u * d if np.linalg.norm(v) > d else pie; ca = np.clip((l1 ** 2 + d * d - l2 ** 2) / (2 * l1 * d), -1, 1); atras = uni(np.array([0, 0, -1.]) - u * -u[2]); t1 = u * ca + atras * np.sqrt(1 - ca * ca); rod = hip + t1 * l1; t2 = uni(pie - rod)
            def gira_a(v0, v1): v0, v1 = uni(v0), uni(v1); x = np.cross(v0, v1); n = np.linalg.norm(x); return np.eye(3) if n < 1e-9 else Rot.from_rotvec(x / n * np.arctan2(n, v0 @ v1)).as_matrix()
            es = max(NADA, float(sm(0, .45, patas))); G[a, :3, :3] = es * gira_a(s.p.rod(sg) - s.p.cadera(sg), t1); G[b, :3, :3] = es * gira_a(s.p.pie0(sg) - s.p.rod(sg), t2); G[b, :3, 3] = hip + (rod - hip) * es; G[f, :3, :3] = Rot.from_euler('yx', [0, 75 * (1 - patas)], degrees=True).as_matrix() * es; G[f, :3, 3] = hip + (pie - hip) * es
        return G


def clips(p):
    r = Rig(p); C = {}; e = p.e; b0 = e['angulo']; T = Pajaro.TILT; z = 2.65; mirlo = p.id == 'mirlo'
    def clip(n, seg, fn, ciclo=True):
        N = int(round(seg * FPS_)); C[n] = np.stack([fn(k / N) for k in range(N + 1)])
        if ciclo: C[n][-1] = C[n][0]
    s2 = lambda t, k=1, f=0: np.sin(2 * np.pi * (k * t + f)); baja = -.15 if mirlo else -.42; pos = lambda **k: r(**dict(dict(tilt=-b0, cola=-b0 * .5), **dict(k, sube=k.get('sube', 0) + baja)))
    vuelo = dict(tilt=T + 2, cuello=26, cab=(0, 8, 0), plegada=0, patas=0, abre=7, cola=4)
    def aletea(t, n): return r(**dict(vuelo, fase=t * n, sube=.22 * np.sin(2 * np.pi * t * n)))
    clip('planear', 2.4, lambda t: r(**dict(vuelo, fase=.25, amp=.12 + .02 * s2(t), abre=15, balanceo=2.5 * s2(t), sube=.10 * s2(t, 1, .2))))
    def posado(t):
        y = clave(t, (0, 0), (.09, 0), (.115, 34), (.27, 34), (.295, 10), (.44, 10), (.465, -38), (.66, -38), (.685, -12), (.86, -12), (.885, 0), (1, 0)); la = clave(t, (0, 0), (.29, 0), (.31, 13), (.42, 13), (.445, 0), (1, 0)); mo = max(0, s2(t, 1, -.62)) ** 24 + max(0, s2(t, 1, -.18)) ** 24      # da un respingo y mueve la cola
        return pos(cab=(y, -2 + 2 * s2(t, 2), la), sube=.035 * s2(t, 6) - .28 * mo, tilt=-b0 + 7 * mo, cola=-b0 * .5 + 14 * mo)
    clip('posado', 5, posado)
    def acicalarse(t): a = clave(t, (0, 0), (.10, 1), (.46, 1), (.54, -1), (.90, -1), (1, 0)); m = abs(a); return pos(cab=(a * 122, m * 30 + 7 * s2(t, 14) * m, -a * 12), cuello=-6 * m, tilt=-b0 - 3 * m, balanceo=-a * 5, sube=.03 * s2(t, 5), abre=3 * m, pico=5 * max(0, s2(t, 14)) * m)
    clip('acicalarse', 5, acicalarse)
    clip('dormir', 6, lambda t: pos(cab=(152, 14, 0), cuello=-10, sube=-.75 + .07 * s2(t, 2), tilt=-b0 - 2 + .5 * s2(t, 2)))
    def agacha(b): return dict(tilt=-b0 + (50 + b0) * b, cuello=44 * b, sube=baja - .15 * b, avanza=-.25 * b, cola=-b0 * .5 + 6 * b)
    inc = lambda b: 62 * b
    def alto(b): G = r(cab=(0, inc(b), 0), **agacha(b)); K = G[I['cabeza']] @ np.linalg.inv(r.G0[I['cabeza']]); return (K[:3, :3] @ r.punta + K[:3, 3])[1]
    bs = np.linspace(0, 1.25, 51); al = np.array([alto(b) for b in bs]); ok = np.flatnonzero(al < .08); bm = bs[ok[0]] if len(ok) else bs[al.argmin()]
    def beber(t): a = clave(t, (0, 0), (.13, 1), (.40, 1), (.50, .42), (.58, .42), (.68, 1), (.85, 1), (1, 0)); b = bm * (a - .07 * max(0, s2(t, 9)) ** 2 * (a > .97)); so = clave(t, (0, 0), (.44, 0), (.52, 1), (.57, 1), (.64, 0), (1, 0)); return r(cab=(0, inc(b) - 52 * so, 0), pico=9 * max(0, s2(t, 9)) * (a > .97), **agacha(b))
    clip('beber', 3.2, beber); n1 = 4; d1 = n1 * ALETEO / FPS_ / .62
    def mezcla_(g, **k): return {q: (np.array(a) * (1 - g) + np.array(vuelo.get(q, 0 if q != 'cab' else (0, 0, 0))) * g) if q != 'cab' else tuple(np.array(a) * (1 - g) + np.array(vuelo['cab']) * g) for q, a in k.items()}
    def despegar(t): b = float(sm(0, .20, t) - sm(.22, .38, t)); g = float(sm(.30, .85, t)); ab = float(sm(.16, .38, t)); f = (t - .38) / .62 * n1; return r(**mezcla_(g, tilt=-b0 + 12 * b, cuello=8 * b, cab=(0, 0, 0), cola=-b0 * .5 + 10 * b, abre=6 * ab), plegada=1 - ab, sube=baja * (1 - g) - .6 * b + .22 * np.sin(2 * np.pi * f) * g, fase=max(f, 0) if t > .38 else 0, amp=1, patas=1 - float(sm(.34, .72, t)))
    clip('despegar', d1, despegar, False); n2 = 5; d2 = n2 * ALETEO / FPS_ / .68
    def aterrizar(t): g = 1 - float(sm(0, .42, t)); fr = clave(t, (0, 0), (.32, 1), (.60, .55), (.85, 0), (1, 0)); c = clave(t, (0, 0), (.52, 0), (.66, 1), (.88, 0), (1, 0)); f = t / .68 * n2; return r(**mezcla_(g, tilt=-b0 - 20 * fr, cuello=6 * fr, cab=(0, 4 * fr, 0), cola=-b0 * .5 - 16 * fr, abre=20 * fr), plegada=float(sm(.62, .92, t)), sube=baja * (1 - g) - .5 * c + .22 * np.sin(2 * np.pi * f) * g, fase=f, amp=1 - .3 * float(sm(.45, .7, t)), patas=float(sm(.04, .40, t)))
    clip('aterrizar', d2, aterrizar, False)
    def salta(t): k = np.clip((t - .25) / .45, 0, 1); a = np.sin(np.pi * k); b = clave(t, (0, 0), (.16, 1), (.27, 0), (.70, 0), (.80, 1), (1, 0)); return pos(pies=[(-.35 * np.sin(2 * np.pi * k) * (k < 1), .95 * a)] * 2, sube=1.05 * a - .62 * b, tilt=-b0 + 7 * b - 5 * a, cab=(0, 2 * b, 0), cola=-b0 * .5 - 5 * a + 6 * b)
    clip('saltar', .42, salta, False); clip('aletear', 6 * ALETEO / FPS_, lambda t: aletea(t, 6)); r.falta = float(alto(bm)); return C, r


# ------------------------------------------------------------------ archivos
def modelo(id, estilo='real', detalle=2):
    p = Pajaro(id, estilo, detalle); C, r = clips(p); m = glb.Modelo(); m.fps = FPS_; m.nombres, m.padre = list(H_), r.padre; k = p.e['esc']; m.mallas = p.M; m.G0 = p.G0.copy(); m.G0[:, :3, 3] *= k; m.clips = {}
    for x in m.mallas: x['v'] = x['v'] * k
    for c, G in C.items(): G = G.copy(); G[..., :3, 3] *= k; m.clips[c] = G
    if detalle == 0: m.mallas = [junta(m.mallas, 'lejos_anime' if estilo == 'anime' else 'lejos')]
    else:      # una sola malla por material
        g = {}; [g.setdefault(x['mat']['nombre'], []).append(x) for x in m.mallas]; m.mallas = [junta(v, None) for v in g.values()]
    return m, p, r


def junta(xs, nombre):
    n = np.cumsum([0] + [len(x['v']) for x in xs]); o = dict(nombre=xs[0]['nombre'], mat=dict(xs[0]['mat']), f=np.concatenate([x['f'] + a for x, a in zip(xs, n)]), **{k: np.concatenate([x[k] for x in xs]) for k in ('v', 'n', 'uv', 'j', 'w')})
    if any('c' in x for x in xs): o['c'] = np.concatenate([x['c'] if 'c' in x else np.ones((len(x['v']), 4)) for x in xs])
    if nombre: o['mat'] = mat(nombre)
    return o


def hacer(id):
    e = E[id]; t = []; una = ['despegar', 'aterrizar', 'saltar']
    for est, det, sub in (('real', 2, ''), ('anime', 2, 'anime/'), ('real', 0, 'lejos/'), ('anime', 0, 'lejos/anime/')):
        m, p, r = modelo(id, est, det)
        if est == 'anime' and det: anime_(m, p)
        d = SAL / f'{sub}{id}.glb'; glb.guardar(m, d, None, 2048 if det else 64, 'aletear', 3 if det else 6, False); t.append(f"{sum(len(x['f']) for x in m.mallas)} tri {d.stat().st_size / 1e6:.2f} MB")
        if est == 'real' and det:
            k = e['esc']; v = np.concatenate([m.piel(m.clips['aletear'][h], x) for x in m.mallas for h in (0, ALETEO // 4, ALETEO // 2)] + [m.piel(m.clips['planear'][0], x) for x in m.mallas]); lo, hi = v.min(0), v.max(0); q = np.concatenate([m.piel(m.clips['posado'][0], x) for x in m.mallas]); fi = dict(id=id, nombre=e['nombre'], cient=e['cient'], grupo='Aves', medida=round(float(hi[0] - lo[0]), 3), centro=np.round((lo + hi) / 2, 4).tolist(), caja=np.round(hi - lo, 4).tolist(), clips=list(m.clips), anime=True, voz=True, patas=round(4.35 * k, 4), paso=0., flota=False, una=una, alto=round(float(q[:, 1].max()), 4), hondo=round(3.6 * k, 4), cuerpo_r=round(2.4 * k, 4), en_pies=True)
    return fi, f"{id}: {' | '.join(t)}, pico a {r.falta * e['esc'] * 1000:.1f} mm"


def anime_(m, p):
    import anime as an
    tam = 9 * p.e['esc']; R = p.e['ojo'] * p.e['esc'] * 1.75; iris = dict(petirrojo=('#3a2216', '#8a5230'), gorrion=('#3a2216', '#8f5a34'), azulejo=('#241c2c', '#5a4a78'), mirlo=('#e08a1a', '#ffc04a'), canario=('#3a1f1a', '#94523a'), pollito=('#2a1a14', '#7a4a30'))[p.id]; up = np.array([0, 1., 0]); n = uni(p.no + [0, .02, .12])
    for x in m.mallas:
        if x['mat']['nombre'] in ('patas', 'pico'): x['mat']['rug'] = .9
    an.ojo(m, p.co * p.e['esc'], n, up, R, an.dibujo_ojo(*iris, parpado=.12, enfado=.04, redondo=True, pupila=(.32, .36)), I['cabeza'], ['cuerpo'], 1, .05); an.linea(m, .0062 * tam, ['cuerpo']); an.linea(m, .0042 * tam, ['patas', 'pico'])


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    ids = sys.argv[1:] or list(E); F = []
    with ProcessPoolExecutor(3) as ex:
        for fi, t in ex.map(hacer, ids): F.append(fi); print(t, flush=True)
    q = SAL / 'catalogo.json'; cat = json.loads(q.read_text()); n = {x['id']: x for x in F}; q.write_text(json.dumps([n.pop(x['id'], x) for x in cat] + list(n.values()), ensure_ascii=False, indent=0))
