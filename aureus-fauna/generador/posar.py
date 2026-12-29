"""Hace que las aves voladoras sepan posarse: patas, ala plegada y los movimientos para estar en tierra o en una rama.

    python posar.py [ids]

Se ejecuta al final, cuando ya estan hechas las versiones realista, anime, ligera y lejana: anade lo mismo a todas.
El ala abierta va hecha de plumas rigidas y no se puede doblar bien. Por eso hay otra ya plegada, encogida dentro del
cuerpo mientras vuela: al posarse, la abierta se recoge y encoge a la vez que crece la plegada.
El origen del modelo queda en los pies; el cuerpo, `patas` metros por encima (va en el catalogo).
"""
import json, struct, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
import glb
from comun import *
import aguila as ag
from importar import SAL

NADA = .012      # escala de lo que no se tiene que ver
sv = lambda a, b, x: smoothstep(a, b, np.asarray(x, float))
# cuerpo: cuanto se levanta el pecho; cuello: su inclinacion; patas: de que tipo si la ficha no lo dice; anda: camina, salta o nada
P = dict(
    aguila=dict(cuerpo=44, cuello=60), arpia=dict(cuerpo=44, cuello=62), halcon_peregrino=dict(cuerpo=42, cuello=58), condor_andino=dict(cuerpo=38, cuello=58), buho_real=dict(cuerpo=62, cuello=78), lechuza=dict(cuerpo=62, cuello=78),
    albatros=dict(cuerpo=14, cuello=62, anda='camina', flota=True), gaviota=dict(cuerpo=12, cuello=48, anda='camina', flota=True), pelicano=dict(cuerpo=20, cuello=72, anda='camina', flota=True), fragata=dict(cuerpo=20, cuello=44),
    flamenco=dict(cuerpo=8, cuello=80, anda='camina'), garza_azulada=dict(cuerpo=22, cuello=76, anda='camina'), anade_real=dict(cuerpo=10, cuello=66, anda='camina', flota=True), cisne=dict(cuerpo=8, cuello=82, anda='camina', flota=True),
    paloma=dict(cuerpo=24, cuello=60, anda='camina'), guacamayo=dict(cuerpo=38, cuello=56), tucan=dict(cuerpo=34, cuello=50), ave_del_paraiso=dict(cuerpo=28, cuello=46), colibri=dict(cuerpo=46, cuello=50), golondrina=dict(cuerpo=26, cuello=38),
    cuervo=dict(cuerpo=26, cuello=46, anda='camina'), pavo_real=dict(cuerpo=14, cuello=78, anda='camina'), martin_pescador=dict(cuerpo=46, cuello=52), picamaderos=dict(cuerpo=38, cuello=54))
PATA = dict(colibri=('dedo', '#3a3432'), golondrina=('dedo', '#3b302c'), guacamayo=('garra', '#4a4644'), tucan=('dedo', '#5c86a8'), ave_del_paraiso=('dedo', '#8a6f62'), picamaderos=('garra', '#4c4c4e'), fragata=('palma', '#7a4a4a'), aguila=('garra', '#d9ab35'))
OTRO_NOMBRE = {}


class Ficha:
    """Medidas del ave en el sistema de aves.py (k = metros hacia atras desde el pico)."""
    def __init__(s, id, gordo=1.0):
        import csv; datos = {r['especie']: r for r in csv.DictReader(open(Path(__file__).parent.parent / 'datos/aves_avonet.csv'))}
        if id == 'aguila':
            B = ag.B; s.zc, s.k1, s.k2, s.tronco, s.R, s.W, s.TL, s.env, cient = .16 * B, .062 * B, .100 * B, .325, .085, .603, .307, B, 'Aquila chrysaetos'
            s.yc, s.hh, s.hw = (lambda k: (ag.LOMO(k / B) + ag.VIEN(k / B)) / 2), (lambda k: (ag.LOMO(k / B) - ag.VIEN(k / B)) / 2), (lambda k: ag.ANCH(k / B)); s.BA, s.TE = (lambda x: ag.BA(x / B) * B), (lambda x: ag.TE(x / B) * B); s.xh, s.xm, s.xf = .036 * B, .262 * B, .37 * B; s.patas = None
        else:
            import aves; a = aves.fichas()[id](); s.zc, s.k1, s.k2, s.tronco, s.R, s.W, s.TL, s.env, s.yc, s.hh, s.hw, s.BA, s.TE, s.xh, s.xm, s.xf, s.patas, cient = a.zc, a.k1, a.k2, a.tronco, a.radio, a.W, a.TL, a.env, a.yc, a.hh, a.hw, a.BA, a.TE, a.xh, a.xm, a.xf, a.patas, a.cient
        s.gordo = gordo; s.k3 = s.k2 + s.tronco; s.tarso = float(datos[cient]['tarsus_length']) / 1000; t = s.patas; tp, col = PATA.get(id, (t and t[0], t and t[3])); s.tp, s.colp = tp, lineal(color(col)); s.rp = max((t[2] if t and id not in PATA else s.tarso * (.105 if tp == 'garra' else .06)), .035 * s.tarso); s.rp = min(s.rp, .14 * s.tarso)
        s.Ld = s.tarso * dict(larga=.27, garra=.66, palma=.80, dedo=.80)[tp]; s.Lt = min(s.tarso * (1.05 if tp == 'larga' else 1.25), s.R * 2.2 + .3 * s.tarso)
        # ala plegada: el doblez va junto al pecho y la punta, tan atras como mide el ala
        s.ka = s.k2 + .11 * s.tronco; s.La = s.W

    def seccion(s, k):
        """Centro y semiejes del ovalo en el que se apoya el ala plegada; mas alla del cuerpo se afina sobre la cola."""
        k = np.asarray(k, float); q = sv(s.k2 + .62 * s.tronco, max(s.ka + s.La * .95, s.k3), k); kb = np.clip(k, s.ka, s.k2 + .84 * s.tronco); hx = np.maximum(s.hw(kb), .60 * s.R) * s.gordo; hy = np.maximum(s.hh(kb), .56 * s.R) * s.gordo; yk = s.yc(kb); yt = float(s.yc(s.k3 * .97)) + .10 * s.R
        return yk + (yt - yk) * q, hx + (.30 * s.R - hx) * q, hy + (.34 * s.R - hy) * q

    def ala(s, L):
        AR, AB = tabla([0, .12, .38, .7, 1.], [1.05, .78, .44, .50, .80]), tabla([0, .08, .22, .45, .7, .9, 1.], [1.25, 1.72, 1.95, 1.80, 1.50, 1.18, .95]); s.arco = lambda a: float(AB(a) - AR(a)) * .85 * s.R
        def F(a, q):
            a, q = np.broadcast_arrays(np.asarray(a, float), np.asarray(q, float)); ac = np.clip(a, 0, 1); k = s.ka + a * s.La; yc, hx, hy = s.seccion(k); th = AR(ac) + q * (AB(ac) - AR(ac)); g = s.R * (.05 + .13 * np.sin(np.pi * np.clip(q, 0, 1)) ** .6 * (1 - .65 * ac) * sv(-.05, .10, a)); return np.stack([L * (hx + g) * np.sin(th), yc + (hy + g) * np.cos(th), s.zc - k], -1)
        return F


def colores_ala(m, s):
    """Color del ala abierta (por arriba) en un punto: x hacia la punta, c de delante (0) a detras (1)."""
    V, C = [], []; mano = {m.nombres.index(f'{b}_izq') for b in ('humero', 'cubito', 'mano')}
    for x in m.mallas:
        if x['mat']['nombre'] not in ('plumas', 'lejos', 'lejos_anime') or 'c' not in x: continue
        ok = np.isin(x['j'][np.arange(len(x['v'])), x['w'].argmax(1)], list(mano)) & (x['n'][:, 1] > .25); V.append(x['v'][ok]); C.append(x['c'][ok, :3])
    V, C = np.concatenate(V), np.concatenate(C); t = cKDTree(V[:, [0, 2]])
    def f(x, c):
        x = x * s.env / 2; d, i = t.query([x, s.zc - (s.BA(x) + c * (s.TE(x) - s.BA(x)))], 24); return np.median(C[i], 0)
    def punta(z):      # a lo largo de las primarias
        o = np.array([s.xf, s.zc - float(s.BA(s.xf)) - .03 * s.W]); far = V[:, 0] > s.xf; e = V[far][V[far][:, 0].argmax()][[0, 2]] if far.any() else o; d, i = t.query(o + (e - o) * z, 24); return np.median(C[i], 0)
    return f, punta


def ala_plegada(m, s, detalle, azar):
    """Devuelve una Malla con las dos alas. detalle: 2 realista, 1 anime, 0 lejana."""
    col, punta = colores_ala(m, s); o = Malla(); hz = len(m.nombres); XX = np.linspace(.12, .60, 7); med = lambda x, c: col(x, c); luz = 1 if detalle else 1
    for n, L in enumerate((1, -1)):
        F = s.ala(L); j, w = np.array([hz + n]), np.array([1.]); na, nq = ((22, 9) if detalle else (6, 5)); a, q = np.meshgrid(np.linspace(0, .985, na), np.linspace(0, 1, nq), indexing='ij'); V = F(a, q); yc = s.seccion(s.ka + a * s.La)[0]; c0 = np.stack([0 * a, yc, V[..., 2]], -1); borde = (1 - np.clip(np.minimum(q, 1 - q) / .12, 0, 1)) + (a < .02); V = V - (V - c0) * (.10 * np.clip(borde, 0, 1) + .01)[..., None]
        f = rejilla(na, nq); nor = normales(V.reshape(-1, 3), f); fuera = (V - c0).reshape(-1, 3)
        if (nor * fuera).sum() < 0: f, nor = f[:, ::-1], -nor
        def tinte(a, q):
            if a > .62: return punta(.35 + .6 * (a - .62) / .38)
            if a > .40: return med(.30 + .25 * q, .80)
            return med(.18 + .40 * q, .12 + .5 * a / .4)
        C = np.array([tinte(x, y) for x, y in zip(a.ravel(), q.ravel())]); o.add(V.reshape(-1, 3), np.tile(ag.LISO, (V.size // 3, 1)), f, j, w, nor, C * (.62 if detalle == 2 else 1))
        if not detalle: continue
        def pluma(a0, q0, largo, dq, ancho, tipo, c, alza, sube, nl):
            arco = max(s.arco(np.clip(a0 + largo * .6, 0, 1)), .3 * s.R); pp = F(a0, q0); fu = np.array([pp[0], pp[1] - float(s.seccion(s.ka + a0 * s.La)[0]), 0]); v = np.exp(azar.normal(0, .05)) if detalle == 2 else 1
            if detalle == 2: ag.r_ = azar; ag.apoyada(o, F, a0, q0, largo, dq, 0, ancho / 2 / arco, tipo, j, w, (c(np.linspace(0, 1, nl)[:, None] * np.ones((1, 3))) if callable(c) else c) * v, alza=alza, sube=sube, nl=nl, nc=3, fuera=fu, combado=.05 * ancho)
            else:      # lamina con la punta redonda y color plano
                nc = 5; u = np.linspace(0, 1, nl) ** .85; per = (.55 + .45 * np.clip(u / .3, 0, 1)) * np.sqrt(np.clip(1 - np.clip((u - .62) / .38, 0, 1) ** 2.2, 0, 1)); per[-1] = .06; Sg = u[:, None] * np.ones((1, nc)); K = np.linspace(-1, 1, nc)[None] * per[:, None]; A_, B_ = a0 + Sg * largo, q0 + Sg * dq + K * ancho / 2 / arco; e = 1e-3; V = F(A_, B_); nn = np.cross(F(A_ + e, B_) - V, F(A_, B_ + e) - V); nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-12); nn = nn * np.sign((nn * fu).sum()); V = V + nn * (alza + sube * Sg)[..., None]; g = rejilla(nl, nc); vv = V.reshape(-1, 3)
                if (np.cross(vv[g[:, 1]] - vv[g[:, 0]], vv[g[:, 2]] - vv[g[:, 0]]) * nn.reshape(-1, 3)[g[:, 0]]).sum() < 0: g = g[:, ::-1]
                cc = c(Sg) if callable(c) else np.broadcast_to(c, V.shape); o.add(vv, np.zeros((len(vv), 2)), g, j, w, nn.reshape(-1, 3), cc.reshape(-1, 3))
        R = s.R; e = .010 * R; r = lambda x: azar.normal(0, x) if detalle == 2 else 0
        p0, p1 = punta(.30), punta(.90); prim = lambda z: p0 + (p1 - p0) * (sv(.45, .70, z[..., :1]) if detalle == 2 else (z[..., :1] > .55) * 1.) if z.ndim == 3 else p0 + (p1 - p0) * (sv(.45, .70, z) if detalle == 2 else (z > .55) * 1.)[..., None]
        def deg(c0, c1, k):
            def g(z): z = z[..., :1] if z.shape[-1] == 3 and z.ndim == 2 else z[..., None]; t = sv(k - .10, k + .10, z) if detalle == 2 else (z > k) * 1.; x = c0 + (c1 - c0) * t; return x[:, None] if x.ndim == 2 else x
            return g
        N = 9 if detalle == 2 else 5
        for i in range(N):      # primarias: la mas larga, debajo de todas
            z = i / (N - 1); fin = 1 - .27 * z; ini = .46; pluma(ini, .80 - .10 * z, fin - ini, -.26 + .02 * z, .40 * R, 0, deg(p0, p1, .45), e * (1 + .5 * i), .012 * R, 9)
        s0, s1 = col(.30, .60), col(.30, .97); N = 9 if detalle == 2 else 5
        for i in range(N):      # secundarias y, arriba, las terciarias
            z = i / (N - 1); pluma(.20 + .04 * z, .90 - .74 * z, .40 + .10 * z + r(.006), .02 - .06 * z, .42 * R, 1, deg(s0, s1, .78), e * (6 + .6 * i), .02 * R, 8)
        filas = [(.24, .165, .38, 10, .44), (.165, .13, .30, 12, .32), (.105, .10, .23, 13, .22), (.055, .08, .19, 14, .14), (.012, .065, .16, 13, .06), (-.02, .05, .14, 11, .02)] if detalle == 2 else [(.20, .17, .52, 6, .44), (.07, .15, .46, 6, .18)]
        for h, (a0, la, an, k, c) in enumerate(filas):
            for i in range(k):
                q = .04 + .92 * (i + .5 * (h % 2)) / (k - .5); pluma(a0 + r(.006) + .03 * (1 - 4 * (q - .5) ** 2), q, la, -.03, an * R, 3, col(.16 + .40 * q, c) * (.95 if detalle == 2 else 1), e * (12 + 3 * h) + e * azar.random(), .02 * R, 5 if detalle == 2 else 7)
    return o


def tubo(o, pts, rad, c, j, n):
    p = np.asarray(pts, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); a = np.linspace(0, 2 * np.pi, n + 1); V = []
    for pi, ri, ti in zip(p, rad, t): e1 = np.cross(ti, [1, .1, .05]); e1 /= np.linalg.norm(e1); V.append(pi + ri * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(ti, e1)))
    V.append(np.repeat(p[-1:] + t[-1] * rad[-1] * .5, n + 1, 0)); C = np.asarray(c, float); C = np.repeat(np.concatenate([C, C[-1:]]), n + 1, 0) if C.ndim == 2 else np.broadcast_to(C, ((len(p) + 1) * (n + 1), 3)); o.add(np.concatenate(V), np.zeros(((len(p) + 1) * (n + 1), 2)), rejilla(len(p) + 1, n + 1), np.array([j]), np.array([1.]), None, C)


def patas(s, hz, detalle, muslo):
    """Las dos patas, rectas hacia abajo desde la cadera. Huesos: pata, tarso y pie de cada lado."""
    o = Malla(True); H = []; n = 9 if detalle == 2 else 8 if detalle else 4; kh = s.k2 + .60 * s.tronco; r = s.rp * (1.25 if detalle == 1 else 1); rm = min(.34 * s.R, .8 * s.Lt); ga = lineal(color('#1c1a1a')) if s.tp == 'garra' else s.colp * .55
    for i, L in enumerate((1, -1)):
        x = L * (.40 if s.tp != 'larga' else .30) * s.R; c = np.array([x, float(s.yc(kh) - s.hh(kh) * .45), s.zc - kh]); H.append(c); j = hz + 3 * i; b, d = np.array([0, -s.Lt, 0]), np.array([0, -s.tarso, 0]); vestida = .92 if s.tp in ('garra', 'dedo') else .70
        u = np.linspace(0, 1, 6 if detalle else 3); rr = rm * np.sqrt(np.clip(1 - u ** 2.2, 0, 1)) * (.75 + .25 * np.cos(u * 2)) + r * 1.15; tubo(o, [c + b * vestida * q + (0, .1 * rm, 0) for q in u], rr, muslo, j, n)
        if vestida < .9: tubo(o, [c + b * vestida * .9, c + b * .97], [r * 1.15, r * 1.2], s.colp, j, n)
        if detalle: tubo(o, [c + b + (0, r * 1.2, 0), c + b, c + b + d * .08, c + b + d * .5, c + b + d * .96], [r * .7, r * 1.4, r * 1.12, r * .92, r * 1.05], s.colp, j + 1, n)
        else: tubo(o, [c + b, c + b + d], [r * 1.6, r * 1.5], s.colp, j + 1, 3)
        p = c + b + d; D = []
        for g, la in ((-.42 * L, .92), (0, 1.1), (.42 * L, .92), (np.pi, .55 if s.tp != 'palma' else .25)):
            v = np.array([np.sin(g), 0, np.cos(g)]); l = la * s.Ld; D.append(p + v * l); arco = .10 * l if s.tp == 'garra' else .03 * l; g0 = p + v * l + (0, .15 * r, 0)
            if not detalle:
                if la > 1 or g > 1: tubo(o, [p, g0], [r * 1.6, r * .9], s.colp, j + 2, 3)
                continue
            tubo(o, [p - v * r * .4, p + v * l * .35 + (0, arco, 0), p + v * l * .7 + (0, arco * .8, 0), g0], [r * 1.0, r * .86, r * .78, r * .62], s.colp, j + 2, n - 2); lg = r * (3.2 if s.tp == 'garra' else 1.6); tubo(o, [g0, g0 + v * lg * .5 + (0, r * .1, 0), g0 + v * lg * .85 - (0, r * .5, 0)], [r * .5, r * .36, r * .08], ga, j + 2, n - 2)
        if s.tp == 'palma' and detalle:
            for q in (0, 1):
                A = np.linspace(p, D[q], 5); B = np.linspace(p, D[q + 1], 5); mid = (A + B) / 2 - (np.linspace(0, 1, 5)[:, None] ** 2) * (D[q] + D[q + 1] - 2 * p) / 2 * .14; V = np.stack([A, mid, B], 1); up = np.array([0, .25 * r, 0])
                for sg in (1, -1): o.add((V + up * sg).reshape(-1, 3), np.zeros((15, 2)), rejilla(5, 3), np.array([j + 2]), np.array([1.]), np.tile([0, sg, 0.], (15, 1)), s.colp * .85)
    return o, H


def anadir(m, id, detalle):
    """Pone los huesos y las mallas nuevas en un modelo ya leido. Devuelve la ficha."""
    anime = any(x['mat']['nombre'] in ('cuerpo', 'lejos_anime') for x in m.mallas); s = Ficha(id, 1.055 if anime else 1.0); s.anime = anime; azar = np.random.default_rng(9); hz = len(m.nombres); o = ala_plegada(m, s, detalle, azar)
    kh = s.k2 + .6 * s.tronco; V, C = [], []      # color del vientre para los muslos
    for x in m.mallas:
        if x['mat']['nombre'].startswith(('linea', 'ojo', 'detalle')): continue
        c = x['c'][:, :3] if 'c' in x else None
        if c is None: b = np.asarray(x['mat']['base'].convert('RGB'), float) / 255; c = lineal(b[np.clip((x['uv'][:, 1] * b.shape[0]).astype(int), 0, b.shape[0] - 1), np.clip((x['uv'][:, 0] * b.shape[1]).astype(int), 0, b.shape[1] - 1)])
        elif x['mat']['nombre'] == 'plumas' and x['mat']['base'] is not None: c = c * .6
        V.append(x['v']); C.append(c)
    V, C = np.concatenate(V), np.concatenate(C); muslo = np.median(C[cKDTree(V).query([0, float(s.yc(kh) - s.hh(kh)), s.zc - kh], 40)[1]], 0); pt, H = patas(s, hz + 2, detalle, muslo)
    def hueso(n, pa, p): g = np.eye(4); g[:3, 3] = p; m.nombres.append(n); m.padre.append(pa); m.G0 = np.concatenate([m.G0, g[None]])
    kc = s.ka + .30 * s.La; yc = float(s.seccion(min(kc, s.k2 + .55 * s.tronco))[0]); kc = min(kc, s.k2 + .5 * s.tronco)
    for L, q in ((1, 'izq'), (-1, 'der')): hueso(f'plegada_{q}', 0, [L * .15 * s.R, yc, s.zc - kc])
    for i, q in enumerate(('izq', 'der')): h = H[i]; hueso(f'pata_{q}', 0, h); hueso(f'tarso_{q}', hz + 2 + 3 * i, h - (0, s.Lt, 0)); hueso(f'pie_{q}', hz + 3 + 3 * i, h - (0, s.Lt + s.tarso, 0))
    # las patas recogidas de volar se esconden al posarse
    s.vuelo = len(m.nombres); hueso('patas_vuelo', 0, [0, float(s.yc(kh)), s.zc - kh]); viejas = []
    for x in m.mallas:
        if 'detalle' in x['mat']['nombre'] or x['mat']['nombre'].startswith('linea'):
            q = (x['j'][np.arange(len(x['v'])), x['w'].argmax(1)] == 0) & (x['w'].max(1) > .999)
            if x['mat']['nombre'].startswith('linea'): q &= (cKDTree(np.concatenate(viejas)).query(x['v'])[0] < .02 * s.env) & (len(x['v']) in s.largos) if viejas else False
            else: viejas.append(x['v'][q]) if q.any() else None; s.largos = getattr(s, 'largos', set()) | {len(x['v'])}
            x['j'] = np.where(q[:, None], s.vuelo, x['j']) if q is not False else x['j']
    def a_malla(o, mat): v = np.concatenate(o.v); f = np.concatenate(o.f); return dict(nombre='posar', v=v, n=o.normales(v, f), uv=np.concatenate(o.t), j=np.concatenate(o.j), w=np.concatenate(o.w), f=f, c=np.c_[np.concatenate(o.col), np.ones(len(v))], mat=mat)
    if detalle == 0:
        x = m.mallas[0]
        if s.tp == 'larga': q = (x['v'][:, 2] < s.zc - s.k3 - .25 * s.TL) & (np.abs(x['v'][:, 0]) < 1.4 * s.R); x['j'] = np.where(q[:, None], s.vuelo, x['j'])
        y = [x] + [a_malla(p, x['mat']) for p in (o, pt)]; n = np.cumsum([0] + [len(z['v']) for z in y]); m.mallas = [dict(x, **{k: np.concatenate([z[k] for z in y]) for k in ('v', 'n', 'uv', 'j', 'w', 'c')}, f=np.concatenate([z['f'] + q for z, q in zip(y, n)]))]
    else:
        mp = next(x['mat'] for x in m.mallas if x['mat']['nombre'] == 'plumas'); md = next((x['mat'] for x in m.mallas if x['mat']['nombre'] == 'detalle' and x['mat']['base'] is None), None) or dict(mp, nombre='patas', base=None, alfa='OPAQUE', doble=False, rug=.5)
        A, B = a_malla(o, mp), a_malla(pt, md); nuevas = [A, B]
        if anime:
            import anime as an; t = m.copia(); g = .052 * (float(s.hh(s.k1 * .5))) * 1.15; t.mallas = [dict(A)]; an.ribete(t, g * 1.05, ['plumas']); u = m.copia(); u.mallas = [dict(B)]; an.linea(u, g * .8, ['detalle']); nuevas += t.mallas[1:] + u.mallas[1:]
        m.mallas += nuevas; juntar(m)
    return s


def juntar(m):
    """Une las mallas que comparten material."""
    d = {}
    for x in m.mallas: d.setdefault((x['mat']['nombre'], id_(x['mat']['base'])), []).append(x)
    r = []
    for l in d.values():
        if len(l) == 1: r.append(l[0]); continue
        n = np.cumsum([0] + [len(z['v']) for z in l]); y = dict(l[0], f=np.concatenate([z['f'] + q for z, q in zip(l, n)])); [y.__setitem__(k, np.concatenate([z[k] for z in l])) for k in ('v', 'n', 'uv', 'j', 'w')]
        if any('c' in z for z in l): y['c'] = np.concatenate([z.get('c', np.ones((len(z['v']), 4))) for z in l])
        r.append(y)
    m.mallas = r


id_ = id


# ------------------------------------------------------------------ movimientos
class Postura:
    def __init__(s, m, f, d):
        s.m, s.f, s.d = m, f, d; s.i = {n: k for k, n in enumerate(m.nombres)}; s.G0 = m.G0; s.hc = s.G0[0, :3, 3]; F = f; s.A, s.N = d['cuerpo'], d['cuello']; s.vuelo = m.clips['aletear']; s.hz = f.vuelo - 8; s.lt = F.Lt + F.tarso
        # cuello largo: varios tramos en vez de uno
        s.tr = [k for k, n in enumerate(m.nombres) if n.startswith('cuello')]; s.pico = f.zc + (f.pico if hasattr(f, 'pico') else 0)
        c = np.array([0, float(F.yc(F.k2 + .6 * F.tronco) - .45 * F.hh(F.k2 + .6 * F.tronco)), F.zc - F.k2 - .6 * F.tronco]) - s.hc; s.cad = c; flex = dict(larga=.985, palma=.90, garra=.70, dedo=.80)[F.tp]; s.alto = -(s._rx(-s.A) @ c)[1] + s.lt * flex + F.rp      # el origen queda a esta altura de los pies

    @staticmethod
    def _rx(g): return Rot.from_euler('x', g, degrees=True).as_matrix()

    def __call__(s, cuerpo=None, cuello=None, cab=(0, 0, 0), sube=0., avanza=0., lado=0., plegada=1., fase=0., cola=0., pies=None, giro=0., alas=None, patas_=1., lateral=0., balanceo=0., enrosca=0.):
        """cab: giro, inclinacion y ladeo de la cabeza (0 = mira al frente). fase: del aleteo. pies: [(z, y)] de cada pie respecto a su sitio."""
        m, f = s.m, s.f; A = s.A if cuerpo is None else cuerpo; N = s.N if cuello is None else cuello; q = (fase % 1) * (len(s.vuelo) - 1); k = int(q); base = s.vuelo[k] + (s.vuelo[min(k + 1, len(s.vuelo) - 1)] - s.vuelo[k]) * (q - k); L = m.locales(s.G0.copy()); Lv = m.locales(glb.rigida(base)); G = np.empty_like(L)
        Lp = plegada; e1 = max(NADA, 1 - float(sv(.35, .95, Lp)) * (1 - NADA)); do = float(sv(0, .85, Lp)); RC = Rot.from_euler('yxz', [giro, -A, balanceo], degrees=True).as_matrix(); L[0, :3, :3] = RC; L[0, :3, 3] = s.hc + (lateral, sube, avanza)
        for sg, w in ((1, 'izq'), (-1, 'der')):
            h, c, mn = (s.i[f'{b}_{w}'] for b in ('humero', 'cubito', 'mano'))
            for b, eje, g in ((h, (0, 1, 0), 58), (c, (0, 1, 0), -40), (mn, (0, 1, 0), 95)): R = Lv[b, :3, :3] if alas is None else np.eye(3) + (Lv[b, :3, :3] - np.eye(3)) * alas; U, _, V = np.linalg.svd(R); R = U @ V; L[b, :3, :3] = Rot.from_rotvec(np.radians(sg * g * do) * np.array(eje)).as_matrix() @ Rot.from_rotvec(Rot.from_matrix(R).as_rotvec() * (1 - do)).as_matrix()
            L[h, :3, :3] = Rot.from_rotvec([0, 0, -sg * np.radians(28) * do]).as_matrix() @ L[h, :3, :3] * e1; p = s.i[f'plegada_{w}']; e2 = max(NADA, float(sv(.30, .92, Lp))); L[p, :3, :3] = s._rx(max(cola, 0) * .42) * e2
        L[s.i['cola'], :3, :3] = Lv[s.i['cola'], :3, :3] * 0 + s._rx(cola)
        G[0] = L[0]; y, inc, lad = cab; M = len(s.tr); perf = np.linspace(1.12, .72, M) if M > 1 else [1.]
        for i in range(1, len(L)): G[i] = G[m.padre[i]] @ L[i]
        def rama(i): return [i] + [z for k in range(len(L)) if m.padre[k] == i for z in rama(k)]
        for r_, b in enumerate(s.tr):
            t = (r_ + 1) / (M + 1); R = Rot.from_euler('yx', [giro + y * .30 * t, -(A + (N * perf[r_] + enrosca * r_ / max(M - 1, 1) - A) * (1 if M == 1 else min(1, .55 + .45 * (r_ + 1) / min(M, 2))))], degrees=True).as_matrix(); G[b, :3, :3] = R
            for z in rama(b)[1:]: G[z] = G[m.padre[z]] @ L[z]
        c = s.i['cabeza']; G[c, :3, :3] = Rot.from_euler('yxz', [giro + y, inc, lad], degrees=True).as_matrix()
        for z in rama(c)[1:]: G[z] = G[m.padre[z]] @ L[z]
        suelo = -s.alto
        for i, w in enumerate(('izq', 'der')):
            a, b, p = (s.i[f'{n}_{w}'] for n in ('pata', 'tarso', 'pie')); ca = G[a, :3, 3].copy(); dz, dy = pies[i] if pies else (0, 0); sg = 1 if i == 0 else -1; rec = 1 - patas_
            pie = np.array([ca[0] if pies is None else s.G0[a, 0, 3] + lateral * 0, suelo + f.rp + dy, s.hc[2] + s.pz + dz]); pie = pie * patas_ + (ca + RC @ np.array([0, -.35 * f.Lt, -.75 * f.tarso])) * rec
            v = pie - ca; d = np.clip(np.linalg.norm(v), abs(f.Lt - f.tarso) * 1.02 + 1e-6, s.lt * .9995); al = np.arccos(np.clip((f.Lt ** 2 + d * d - f.tarso ** 2) / (2 * f.Lt * d), -1, 1)); u = v / np.linalg.norm(v); ejez = np.cross(u, [0, 0, 1.]); ejez /= np.linalg.norm(ejez)      # la articulacion dobla hacia atras
            t1 = Rot.from_rotvec(-ejez * al).apply(u); rod = ca + t1 * f.Lt; t2 = pie - rod; t2 /= np.linalg.norm(t2)
            def mira(t): z = np.cross([1., 0, 0], -t); z /= np.linalg.norm(z); return np.stack([np.cross(-t, z), -t, z], 1)
            es = max(NADA, float(sv(0, .35, patas_))); G[a, :3, :3] = mira(t1) * es; G[b, :3, :3] = mira(t2) * es; G[b, :3, 3] = ca + (rod - ca) * es; G[p, :3, :3] = (Rot.from_euler('yx', [giro, 0], degrees=True).as_matrix() if patas_ > .98 else s._rx(70 * rec)) * es; G[p, :3, 3] = ca + (pie - ca) * es
        v = f.vuelo; G[v] = G[0] @ L[v]; G[v, :3, :3] = G[v, :3, :3] * max(NADA, 1 - float(sv(0, .35, patas_)))
        return G


def clave(t, *kv):
    """Curva suave por puntos (t, valor)."""
    x, y = zip(*kv); from scipy.interpolate import PchipInterpolator; return PchipInterpolator(x, y)(t)


def movimientos(m, f, id):
    d = P[id]; s = Postura(m, f, d); F = f; s.pz = float((s._rx(-s.A) @ s.cad)[2]) * (.35 if F.tp in ('garra', 'dedo') else .15) + .02 * F.tronco
    if F.tp == 'larga': s.pz = float((s._rx(-s.A) @ s.cad)[2]) - .02 * F.tarso
    # la cola no puede meterse en el suelo
    kr = F.k2 + .86 * F.tronco; rab = np.array([0, float(F.yc(F.k3 * .97)), F.zc - kr]) - s.hc; Lc = F.TL * 1.05 + (1.25 if id == 'pavo_real' else .34 if id == 'ave_del_paraiso' else 0); y0 = (s._rx(-s.A) @ rab)[1] + s.alto; baja = np.degrees(np.arcsin(np.clip((y0 - .03 * F.R) / Lc, -1, 1))); s.cola = max(0, s.A - min(baja * .92, s.A))
    fps = m.fps; C = {}
    def clip(n, seg, fn, ciclo=True):
        N = int(round(seg * fps)); C[n] = np.stack([fn(i / N) for i in range(N + 1)])
        if ciclo: C[n][-1] = C[n][0]
    s2 = lambda t, k=1, p=0: np.sin(2 * np.pi * (k * t + p)); co = s.cola; talla = F.env; vivo = float(np.clip(1.1 - .35 * talla, .35, 1)); buho = id in ('buho_real', 'lechuza'); giro = 60 if buho else 42
    resp = lambda t, k: .012 * F.R * s2(t, k)
    # mira a los lados con giros rapidos y pausas, como las aves de verdad
    def posado(t): y = clave(t, (0, 0), (.10, 0), (.135, giro * .7), (.30, giro * .7), (.33, giro * .25), (.46, giro * .25), (.50, -giro), (.70, -giro), (.735, -giro * .3), (.86, -giro * .3), (.90, 0), (1, 0)); r = clave(t, (0, 0), (.33, 0), (.36, 9), (.45, 9), (.48, 0), (1, 0)); return s(cab=(y, 2 * s2(t, 2), r * vivo), sube=resp(t, 3), cuerpo=s.A + .7 * s2(t, 3), cola=co + 3 * vivo * max(0, s2(t, 2)) ** 6)
    clip('posado', 7 if talla > .5 else 5, posado)
    def acicalarse(t): b = clave(t, (0, 0), (.12, 1), (.88, 1), (1, 0)); n = s2(t, 11) * b; l = 1; return s(cab=(b * 128 * l + 4 * n, b * 34 + 6 * n, -b * 14), cuello=s.N + b * (4 if len(s.tr) == 1 else -10), cuerpo=s.A - 3 * b, balanceo=5 * b, sube=resp(t, 2), cola=co)
    clip('acicalarse', 5, acicalarse)
    def dormir(t): return s(cab=(8, 26, 0) if buho else (150, 16, 0) if len(s.tr) == 1 else (160, -34, 0), cuello=s.N - 6 if len(s.tr) == 1 else s.N + 8, enrosca=0 if len(s.tr) == 1 else 118, sube=-.05 * s.alto * (F.tp != 'larga') + 1.6 * resp(t, 2), cuerpo=s.A - 4 + .6 * s2(t, 2), cola=co)
    clip('dormir', 6, dormir)
    # beber y picotear: se inclina hasta que el pico toca el suelo
    v = np.concatenate([x['v'][x['j'][:, 0] == s.i['cabeza']] for x in m.mallas]); pico = v[v[:, 2].argmax()]
    def agacha(b): return dict(cuerpo=s.A - b * (s.A + (28 if F.tp != 'larga' else 16)), cuello=s.N - b * (s.N + 78), sube=-b * .10 * s.alto * (F.tp != 'larga'))
    def alt(b, inc): G = s(cab=(0, inc, 0), **agacha(b)); K = G[s.i['cabeza']] @ np.linalg.inv(s.G0[s.i['cabeza']]); return (K[:3, :3] @ pico + K[:3, 3])[1] + s.alto
    bs = np.linspace(0, 1, 41); inc = lambda b: 62 * b; h = np.array([alt(b, inc(b)) for b in bs]); ok = np.flatnonzero(h <= .02 * F.R); bmax = bs[ok[0]] if len(ok) else bs[h.argmin()]; s.falta = float(h.min())
    def beber(t):
        a = clave(t, (0, 0), (.14, 1), (.40, 1), (.50, .45), (.58, .45), (.68, 1), (.84, 1), (1, 0)); pic = max(0, s2(t, 9)) ** 2 * (a > .97) * .06; b = bmax * (a - pic); sorbe = clave(t, (0, 0), (.44, 0), (.52, 1), (.57, 1), (.64, 0), (1, 0)); return s(cab=(0, inc(b) - 45 * sorbe, 0), cola=co, **agacha(b))
    clip('beber', 5 if talla > .5 else 3.4, beber)
    N = max(1, round(.75 * F_ale(m))); dur = np.clip(.55 + .22 * talla, .55, 1.1)
    def despegar(t): b = float(sv(0, .28, t)) - float(sv(.28, .55, t)) * 1.0; f_ = float(sv(.22, .50, t)); g = float(sv(.45, 1, t)); return s(plegada=1 - f_, cuerpo=(s.A - 14 * b) * (1 - g), cuello=(s.N - 12 * b) * (1 - g), sube=-.16 * s.alto * b * (F.tp != 'larga' or .5) + .02 * f_, fase=(t - .3) * n_ale * dur / 1 if t > .3 else 0, cola=co * (1 - g), patas_=1 - float(sv(.50, .95, t)), cab=(0, 0, 0))
    n_ale = 1 / ((len(m.clips['aletear']) - 1) / fps)
    clip('despegar', dur, despegar, False)
    fin = np.clip(.75 + .28 * talla, .75, 1.35)
    def aterrizar(t): g = float(sv(0, .30, t)); pl = float(sv(.58, .96, t)); fr = clave(t, (0, 0), (.32, 1), (.62, .55), (1, 0)); c = clave(t, (0, 0), (.50, 0), (.64, 1), (.86, 0), (1, 0)); return s(plegada=pl, cuerpo=(s.A + 0) * g + 24 * fr, cuello=s.N * g + 4 * fr, fase=t * fin * n_ale * 1.05, sube=-.13 * s.alto * c * (1 if F.tp != 'larga' else .5), cola=co * g - 16 * fr, patas_=float(sv(.02, .38, t)), cab=(0, 0, 0))
    clip('aterrizar', fin, aterrizar, False)
    if 'anda' in d:
        z = F.tarso; paso = (1.25 if F.tp == 'larga' else 1.35) * z if d['anda'] == 'camina' else 2.2 * z; seg = float(np.clip(.42 * (s.lt / .10) ** .42, .30, 1.15)); alza = .42 * z; cab_bob = id in ('paloma',)
        def camina(t):
            pp = []
            for i in (0, 1):
                u = (t + .5 * i) % 1
                if u < .6: k = u / .6; pp.append((paso * (.5 - k), 0))
                else: k = (u - .6) / .4; k2 = k * k * (3 - 2 * k); pp.append((paso * (k2 - .5), alza * np.sin(np.pi * k)))
            bob = .28 * F.k1 * s2(t, 2, .1) if cab_bob else 0; return s(pies=pp, sube=(-.05 * z + .025 * z * s2(t, 2, .15)), lateral=.10 * F.R * s2(t, 1, .05), balanceo=2.2 * s2(t, 1, .05), cuerpo=s.A - 2 + 1.0 * s2(t, 2), cuello=s.N + (9 if cab_bob else 2.5) * s2(t, 2, .1), cola=co)
        def salta(t): k = np.clip((t - .25) / .45, 0, 1); a = np.sin(np.pi * k); b = clave(t, (0, 0), (.16, 1), (.27, 0), (.70, 0), (.80, 1), (1, 0)); return s(pies=[(paso * .35 * (np.sin(np.pi * k)) * (1 if k > .5 else -1) * 0, .9 * z * a)] * 2, sube=.9 * z * a - .30 * z * b, cuerpo=s.A - 6 * b + 5 * a, cola=co + 6 * a)
        if d['anda'] == 'camina': clip('caminar', seg, camina); s.paso = paso / (.6 * seg)
        else: clip('saltar', .42, salta, False); s.paso = 0
    return C, s


def F_ale(m): return m.fps / max(len(m.clips['aletear']) - 1, 1)


def cuello_largo(m, f):
    """Reparte el hueso del cuello en tres, para que pueda hacer curva."""
    c, h = m.nombres.index('cuello'), m.nombres.index('cabeza'); a, b = m.G0[c, 2, 3], m.G0[h, 2, 3]
    if b - a < 1.05 * f.R: return
    z = np.linspace(a, b, 5)[:4]; y = np.interp(z, [a, b], [m.G0[c, 1, 3], m.G0[h, 1, 3]]); nuevos = []; pa = c
    for i in (1, 2, 3): g = np.eye(4); g[:3, 3] = (0, y[i], z[i]); m.nombres.append(f'cuello{i + 1}'); m.padre.append(pa); m.G0 = np.concatenate([m.G0, g[None]]); pa = len(m.nombres) - 1; nuevos.append(pa)
    m.padre[h] = pa; K = m.clips; m.clips = {n: np.concatenate([G, np.stack([G[:, c] @ np.linalg.inv(m.G0[c]) @ m.G0[i] for i in nuevos], 1)], 1) for n, G in K.items()}
    ids = np.array([c] + nuevos); an = (b - a) / 4
    for x in m.mallas:
        w = np.zeros((len(x['v']), len(m.nombres)))
        for k in range(4): np.add.at(w, (np.arange(len(w)), x['j'][:, k]), x['w'][:, k])
        # el cuello original compartia peso con el tronco en todo su largo; asi no se podria levantar
        k0 = f.zc - x['v'][:, 2]; tr = w[:, 0] + w[:, c]; en = (w[:, h] < 1) & (k0 > f.k1 * .7) & (k0 < f.k2 + .30 * f.tronco) & (tr > 0) & (w[:, c] > 0); b_ = sv(f.k2 - .10 * f.tronco, f.k2 + .24 * f.tronco, k0); w[:, 0] = np.where(en, tr * b_, w[:, 0]); w[:, c] = np.where(en, tr * (1 - b_), w[:, c])
        wc = w[:, c].copy(); w[:, c] = 0; q = np.clip((x['v'][:, 2] - a) / an, 0, 3.999); i = q.astype(int); t = sv(.62, 1.38, q - i + (q - i < .5)); lo = np.where(q - i < .5, i - 1, i); hi = lo + 1; lo2 = np.clip(lo, 0, 3); hi2 = np.clip(hi, 0, 3); np.add.at(w, (np.arange(len(w)), ids[lo2]), wc * (1 - t)); np.add.at(w, (np.arange(len(w)), ids[hi2]), wc * t)
        o = np.argsort(-w, 1)[:, :4]; x['j'] = o; x['w'] = np.take_along_axis(w, o, 1); x['w'] /= x['w'].sum(1, keepdims=True)


def ordenar(m):
    """Los padres, siempre antes que los hijos."""
    n = len(m.nombres); prof = []
    for i in range(n):
        k, p = 0, m.padre[i]
        while p >= 0: k += 1; p = m.padre[p]
        prof.append(k)
    o = np.argsort(prof, kind='stable'); inv = np.argsort(o); m.nombres = [m.nombres[i] for i in o]; m.padre = [int(inv[m.padre[i]]) if m.padre[i] >= 0 else -1 for i in o]; m.G0 = m.G0[o]; m.clips = {k: G[:, o] for k, G in m.clips.items()}
    for x in m.mallas: x['j'] = inv[x['j']]
    return inv


def hacer(a):
    id, sub, detalle, origen = a; r = Path(origen) / f'{sub}{id}.glb'
    if not r.exists(): return id, sub, None, ''
    b = r.read_bytes(); extra = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])['asset'].get('extras'); m = glb.leer(r, 'todos')
    if 'posado' in m.clips: return id, sub, None, f'{sub}{id}: ya sabe posarse'
    if detalle == 0: devolver_huesos(m, glb.leer(Path(origen) / f"{'anime/' if 'anime' in sub else ''}{id}.glb", {}))
    ordenar(m); f0 = Ficha(id); cuello_largo(m, f0); f = anadir(m, id, detalle); n = len(m.nombres); K = {}
    for c, G in m.clips.items():      # mientras vuela, lo nuevo va encogido dentro del cuerpo
        L = np.tile(np.eye(4), (len(G), n, 1, 1)); L[:, :G.shape[1]] = G
        for i in range(G.shape[1], n): L[:, i] = L[:, m.padre[i]] @ np.linalg.inv(m.G0[m.padre[i]]) @ m.G0[i]
        for i, nm in enumerate(m.nombres):
            if nm.startswith(('plegada', 'pata_')): L[:, i, :3, :3] *= NADA
        for i, nm in enumerate(m.nombres):
            if nm.startswith(('tarso', 'pie_')): p = m.padre[i]; L[:, i] = L[:, p] @ np.linalg.inv(m.G0[p]) @ m.G0[i]
        K[c] = L
    m.clips = K; iv = ordenar(m); f.vuelo = m.nombres.index('patas_vuelo'); C, s = movimientos(m, f, id); al = m.clips.pop('aletear'); m.clips.update(C); m.clips['aletear'] = al; D = np.eye(4); D[1, 3] = s.alto; m.clips = {c: D @ G for c, G in m.clips.items()}; m.G0 = D @ m.G0; [x.update(v=x['v'] + D[:3, 3]) for x in m.mallas]; d = Path(SAL) / f'{sub}{id}.glb'; glb.guardar(m, d, extra, 512 if sub == 'ligeros/' else 64 if detalle == 0 else 2048, 'aletear', max(1, round(m.fps / (9 if detalle == 0 else 20))), detalle == 0)
    pp = np.concatenate([m.piel(m.clips['posado'][0], x) for x in m.mallas]); fi = dict(alto=round(float(pp[:, 1].max()), 4), hondo=round(float(s.alto - .30 * f.R), 4), cuerpo_r=round(float(f.R), 4), patas=round(float(s.alto), 4), paso=round(float(getattr(s, 'paso', 0)), 4), flota=bool(P[id].get('flota')), clips=list(m.clips), una=['despegar', 'aterrizar'] + (['saltar'] if 'saltar' in C else []))
    return id, sub, fi, f"{sub}{id}: {sum(len(x['f']) for x in m.mallas)} triangulos, {n} huesos, {len(b) / 1e6:.2f} -> {d.stat().st_size / 1e6:.2f} MB, patas {s.alto:.3f} m, pico a {s.falta:.3f}"


def devolver_huesos(m, r):
    """La version lejana perdio algun hueso que apenas usaba. Se le ponen otra vez, con los pesos del modelo completo."""
    falta = [n for n in r.nombres if n not in m.nombres]
    if not falta: return
    for n in falta:
        i = r.nombres.index(n); pa = m.nombres.index(r.nombres[r.padre[i]]); m.nombres.append(n); m.padre.append(pa); m.G0 = np.concatenate([m.G0, r.G0[i][None]]); m.clips = {c: np.concatenate([G, (G[:, pa] @ np.linalg.inv(m.G0[pa]) @ r.G0[i])[:, None]], 1) for c, G in m.clips.items()}
    for i, n in enumerate(m.nombres): q = r.padre[r.nombres.index(n)]; m.padre[i] = m.nombres.index(r.nombres[q]) if q >= 0 else -1
    M = [x for x in r.mallas if not x['mat']['nombre'].startswith(('linea', 'ojo'))]; V = np.concatenate([x['v'] for x in M]); W = np.zeros((len(V), len(m.nombres))); J = np.array([m.nombres.index(n) for n in r.nombres])[np.concatenate([x['j'] for x in M])]; w = np.concatenate([x['w'] for x in M])
    for k in range(4): np.add.at(W, (np.arange(len(V)), J[:, k]), w[:, k])
    for x in m.mallas: q = W[cKDTree(V).query(x['v'], 16)[1]].mean(1); o = np.argsort(-q, 1)[:, :4]; x['j'] = o; x['w'] = np.take_along_axis(q, o, 1); x['w'] /= x['w'].sum(1, keepdims=True)


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    a = sys.argv[1:]; origen = SAL
    if a and a[0].startswith('--de='): origen = a.pop(0)[5:]      # carpeta con los modelos sin posar
    ids = a or list(P); T = [(i, s, d, origen) for i in ids for s, d in (('', 2), ('anime/', 1), ('ligeros/', 2), ('lejos/', 0), ('lejos/anime/', 0))]; cat = json.loads((SAL / 'catalogo.json').read_text()); X = {x['id']: x for x in cat}
    with ProcessPoolExecutor(4) as ex:
        for id, sub, fi, t in ex.map(hacer, T):
            if t: print(t, flush=True)
            if fi and sub == '': X[id].update(fi); X[id]['centro'][1] = round(X[id]['centro'][1] + fi['patas'], 4) if not X[id].get('en_pies') else X[id]['centro'][1]; X[id]['en_pies'] = True
    (SAL / 'catalogo.json').write_text(json.dumps(cat, ensure_ascii=False, indent=0))
