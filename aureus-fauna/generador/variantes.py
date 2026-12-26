"""Especies nuevas a partir de los modelos importados: otras proporciones, otro pelaje, con o sin astas.
Conservan el esqueleto y las animaciones del animal de partida, y tambien su licencia y su credito.

    python variantes.py            # todas
    python variantes.py panda alce

Todas las medidas de forma y pintura van en metros del animal de partida, en su postura de reposo.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.sparse.csgraph import connected_components
import glb
from adaptar import mover, soldar
from importar import SAL, ficha, al_catalogo

sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bola = lambda P, c, r, s=.5: 1 - sm(1 - s, 1, np.linalg.norm((P - np.array(c)) / np.array(r), axis=-1))
A3 = lambda *c: np.array(c, float)


def ruido(P, f, s=0):
    """Ruido suave en el espacio, entre -1 y 1."""
    r = np.random.default_rng(s); o = 0
    for _ in range(7): d = r.normal(size=3); d /= np.linalg.norm(d); o = o + np.sin(P @ d * f * r.uniform(.6, 1.6) * 2 * np.pi + r.uniform(0, 6.3))
    return o / 3.2


def mezcla(a, b, m): return a + (b - a) * np.asarray(m)[..., None]


def posiciones(m, H, malla_ids, lado, espejo):
    """Para cada texel, el punto del cuerpo que pinta. espejo: los dos lados comparten textura y se usa |x|."""
    O = np.zeros((lado * lado, 3)); n = np.zeros(lado * lado)
    for i in malla_ids:
        x = m.mallas[i]; v = m.piel(H, x); v = np.c_[np.abs(v[:, 0]), v[:, 1:]] if espejo else v; f = x['f']; uv = (x['uv'] % 1.00001)[f] * lado; p = v[f]; e = uv[:, 1:] - uv[:, :1]; ar = np.abs(e[:, 0, 0] * e[:, 1, 1] - e[:, 0, 1] * e[:, 1, 0]) / 2; ok = np.ptp(uv, 1).max(1) < lado / 2; k = np.ceil(np.where(ok, ar, 0) * 2 + 3).astype(int); q = np.repeat(np.arange(len(f)), k); r = np.random.default_rng(0).random((len(q), 2)); t = r.sum(1) > 1; r[t] = 1 - r[t]; b = np.c_[1 - r.sum(1), r]
        u = np.minimum((uv[q] * b[..., None]).sum(1).astype(int), lado - 1); j = u[:, 1] * lado + u[:, 0]; w = (p[q] * b[..., None]).sum(1)
        for c in range(3): O[:, c] += np.bincount(j, w[:, c], lado * lado)
        n += np.bincount(j, minlength=lado * lado)
    P = (O / np.maximum(n, 1)[:, None]).reshape(lado, lado, 3); d, i = distance_transform_edt((n == 0).reshape(lado, lado), return_indices=True); return P[i[0], i[1]]


def grano(C, s=14, lo=.7, hi=1.3):
    """Luces y sombras del pelo sin el dibujo grande de la textura."""
    L = C @ [.3, .59, .11] + .03; return np.clip(L / gaussian_filter(L, s), lo, hi)[..., None]


def pintar(m, f, H, lado=1024, espejo=True):
    """f(C, P, uv, material) -> color sRGB nuevo. Tambien repinta los colores por vertice."""
    porimg = {}
    for i, x in enumerate(m.mallas):
        if x['mat']['base'] is not None: porimg.setdefault((id(x['mat']['base']), x['mat']['nombre']), []).append(i)
    for (_, nom), ids in porimg.items():
        x = m.mallas[ids[0]]
        if 'c' in x and nom == 'Wolf_Fur':
            for i in ids:
                y = m.mallas[i]; P = m.piel(H, y); s = np.where(y['c'][:, :3] <= .0031308, y['c'][:, :3] * 12.92, 1.055 * np.maximum(y['c'][:, :3], 1e-6) ** (1 / 2.4) - .055); n = np.clip(f(s, P, None, nom), 0, 1); y['c'] = np.c_[np.where(n <= .04045, n / 12.92, ((n + .055) / 1.055) ** 2.4), y['c'][:, 3]]
            continue
        b = x['mat']['base']; b = b if b.size[0] <= lado else b.resize((lado, lado), Image.LANCZOS); a = b.getchannel('A') if b.mode == 'RGBA' else None; C = np.asarray(b.convert('RGB'), float) / 255; h, w = C.shape[:2]
        P = posiciones(m, H, ids, h, espejo) if h == w else None; uv = np.stack(np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h), -1); n = f(C, P, uv, nom)
        if n is None: continue
        o = Image.fromarray((np.clip(n, 0, 1) * 255 + .5).astype(np.uint8)); o.putalpha(a) if a else None
        for i in ids: m.mallas[i]['mat']['base'] = o


def deformar(m, W, H=None, k=1.0, tronco='pelvis', hueso=None):
    """W(P) mueve malla y articulaciones; los clips se recalculan con las medidas nuevas.
    W(P, material) recibe None como material cuando mueve articulaciones.
    H: postura de reposo que pasa a ser la de enlace (hace falta si la original esta torcida)."""
    b = m.copia()
    if H is not None:
        for x in b.mallas: v = x['v']; x['v'] = b.piel(H, x); e = np.zeros((4, 4)); K = H @ np.linalg.inv(b.G0); R = glb.rigida(np.einsum('njab,nj->nab', K[x['j']], x['w']))[:, :3, :3]; x['n'] = np.einsum('nab,nb->na', R, x['n'])
        b.G0 = H.copy()
    m = b.copia()
    for x in m.mallas:
        v = x['v']; mt = x['mat']['nombre']; e = 1e-3 * np.ptp(b.G0[:, :3, 3]); J = np.stack([(W(v + d, mt) - W(v - d, mt)) / (2 * e) for d in np.eye(3) * e], -1); x['v'] = W(v, mt); n = np.einsum('nab,nb->na', np.linalg.inv(J + np.eye(3) * 1e-6).transpose(0, 2, 1), x['n']); x['n'] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    m.G0[:, :3, 3] = W(b.G0[:, :3, 3], None); t = next(i for i, n in enumerate(m.nombres) if tronco in n.lower()); mover(m, b, m.G0[t, 1, 3] / b.G0[t, 1, 3], t); return m


def escalar(m, e):
    for x in m.mallas: x['v'] = x['v'] * e
    m.G0[:, :3, 3] *= e
    for c, G in m.clips.items(): G = G.copy(); G[..., :3, 3] *= e; m.clips[c] = G
    return m


def zona(P, c, r, e, s=.5):
    """Escala e alrededor de c, dentro de un elipsoide de radio r con borde suave."""
    c = np.array(c); w = bola(P, c, r, s)[:, None]; return P + (P - c) * (np.array(e) - 1) * w


def orejas(P, c, r, e, sube=0):
    """Agranda las dos orejas desde su raiz c (la izquierda) y las levanta."""
    q = P.copy()
    for s in (1, -1):
        k = np.array(c) * (s, 1, 1); w = bola(P, k + np.array(r) * (.45 * s, .1, 0), r, .45)[:, None]; d = q - k; q = q + (d * (np.array(e) - 1) + np.stack([0 * d[:, 0], np.maximum(d[:, 0] * s, 0) * sube, 0 * d[:, 0]], 1)) * w
    return q


def sin_malla(m, nombre): m.mallas = [x for x in m.mallas if x['mat']['nombre'] != nombre]; return m


def cortar(m, elegir):
    """Quita los puntos que marca elegir(P, vecinos) -> mascara, en vertices soldados, y tapa el hueco."""
    H = m.clips['reposo'][0]; p, r, A = soldar(m); V = np.concatenate([m.piel(H, x) for x in m.mallas]); P = np.zeros_like(p); P[r] = V; q = elegir(P, A); i = 0
    for x in m.mallas:
        n = len(x['v']); k = r[i:i + n]; i += n; fuera = q[k][x['f']].any(1)
        if not fuera.any(): continue
        g = x['f'][fuera]; x['f'] = x['f'][~fuera]; quedan = {}
        for f in x['f']:
            for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])): quedan[(k[a], k[b])] = (a, b)
        borde = {}
        for f in g:
            for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
                if (k[b], k[a]) in quedan: borde[k[a]] = (k[b], a, b)
        nuevos, ext = [], []
        while borde:
            ini = a = next(iter(borde)); lazo = []
            while a in borde: b, va, vb = borde.pop(a); lazo.append((va, vb)); a = b
            if len(lazo) < 3: continue
            c = n + len(ext); ext.append([v for v, _ in lazo]); nuevos += [(va, vb, c) for va, vb in lazo]
        if ext:
            for c in ('v', 'n', 'c'):
                if c in x: x[c] = np.r_[x[c], [x[c][e].mean(0) for e in ext]]
            for c in ('uv', 'j', 'w'): x[c] = np.r_[x[c], [x[c][e[0]] for e in ext]]
            x['f'] = np.r_[x['f'], np.array(nuevos)]
    return m


def cuernos_vaca(P, A):
    o = np.zeros(len(P), bool); zona_ = (np.abs(P[:, 0] + .02) > .095) & (P[:, 1] > 1.335) & (P[:, 2] > .75)
    for s in (1, -1):
        c = zona_ & (P[:, 0] * s > 0) & (P[:, 1] > 1.42); a = np.zeros(len(P), bool)
        if c.any(): a[np.argmax(np.where(c, P[:, 1] + np.abs(P[:, 0]), -9))] = True
        for _ in range(40): a = a | (A @ a > 0) & zona_
        o |= a
    return o


def unir_astas(m, otro, F, hueso, color=None):
    """Copia las astas del uapiti sobre la cabeza de m. F: punto del uapiti -> punto de m."""
    a = [dict(x, mat=dict(x['mat'])) for x in otro.mallas if x['mat']['nombre'] == 'Chifre']; h = next(i for i, n in enumerate(m.nombres) if n.startswith(hueso))
    for x in a: x['v'] = F(x['v']); x['j'] = np.full((len(x['v']), 4), h); x['w'] = np.tile([1., 0, 0, 0], (len(x['v']), 1)); m.mallas.append(x)
    return m


# ---------------------------------------------------------------- ciervos
def pelo_ciervo(cuerpo, lomo, vientre, patas, cuello, grupa, cara, hocico=(.62, .55, .48), astas=None, garganta=None):
    def f(C, P, uv, mat):
        if mat == 'material': return None
        if mat == 'Chifre': return None if astas is None else np.array(astas) * grano(C, 30, .5, 1.7)
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; T = np.broadcast_to(A3(*cuerpo), C.shape); T = mezcla(T, A3(*lomo), sm(1.28, 1.5, y) * (z < .6)); T = mezcla(T, A3(*vientre), (1 - sm(.74, .92, y)) * sm(-.55, -.4, z) * (1 - sm(.15, .3, z)) * (1 - sm(.12, .22, x) * .6)); T = mezcla(T, A3(*patas), 1 - sm(.45, .85, y)); T = mezcla(T, A3(*cuello), sm(.40, .62, z + (y - 1.1) * -.25) * (y > .85) * (1 - sm(1.42, 1.55, y)))
        if garganta: T = mezcla(T, A3(*garganta), sm(.75, .85, z) * (1 - sm(1.18, 1.32, y - (z - .85) * .2)))
        T = mezcla(T, A3(*grupa), bola(P, (0, 1.12, -.92), (.13, .24, .16), .4)); D = T * grano(C, 16)
        if mat == 'Head': k = sm(.88, 1.0, z) * sm(1.3, 1.42, y); D = mezcla(D, mezcla(np.broadcast_to(A3(*cara), C.shape), A3(*hocico), sm(1.17, 1.24, z) * (1 - sm(1.36, 1.41, y))) * grano(C, 16), k); D = mezcla(D, C, np.maximum(bola(P, (.105, 1.56, 1.10), (.035, .035, .05)) * 1., np.maximum(bola(P, (-.105, 1.56, 1.10), (.035, .035, .05)), np.maximum(sm(1.285, 1.31, z), (C[..., 0] > C[..., 1] * 1.7) & (z > 1.0) & (C[..., 2] > .25)))))
        return mezcla(C, D, sm(.05, .10, y))
    return f


def pala(m, hueso, esc=1.0):
    """Astas en pala del alce: una lamina curva con puntas, a cada lado de la cabeza."""
    h = next(i for i, n in enumerate(m.nombres) if n.startswith(hueso)); V, F_, U = [], [], []; n0 = 0; nu, nv = 40, 15
    for s in (1, -1):
        for cara in (1, -1):
            u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing='ij'); an = .035 + .21 * sm(.22, .55, u) * (1 - .35 * sm(.8, 1, u)); puntas = .15 * sm(.35, .6, u) * np.maximum(0, np.cos(u * 34)) ** 2 * sm(.55, 1, np.abs(v)) * np.where(v > 0, 1, .55)
            frente = .5 * sm(.12, .3, u) * 0; x = .07 + .60 * u ** .85; y = 1.665 + .05 * np.sin(u * 3) + .40 * u ** 1.9 + .10 * np.abs(v) ** 2 * sm(.3, .7, u); z = .99 - .05 * u + v * (an + puntas) + .05 * sm(.5, 1, u); g = (.024 - .012 * sm(.2, .5, u)) * np.sqrt(np.maximum(1 - v ** 2, 0)) * (1 - sm(.97, 1, u)) * cara
            P = np.stack([s * (x + 0 * v), y + g, z], -1).reshape(-1, 3); i = np.arange(nu * nv).reshape(nu, nv); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); f = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]; f = f if s * cara < 0 else f[:, ::-1]
            V.append(P); F_.append(f + n0); U.append(np.stack([.2 + .5 * u, .32 + .06 * v], -1).reshape(-1, 2)); n0 += len(P)
    V, f = np.concatenate(V), np.concatenate(F_); fn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); N = np.zeros_like(V)
    for c in range(3): np.add.at(N, f[:, c], fn)
    if (N * (V - [0, V[:, 1].mean(), 0]))[:nu * nv, 1].sum() < 0: f = f[:, ::-1]; N = -N
    mat = dict(next(x['mat'] for x in m.mallas if x['mat']['nombre'] == 'Chifre'), normal=None, doble=True, nombre='Pala'); m.mallas = [x for x in m.mallas if x['mat']['nombre'] != 'Chifre'] + [dict(nombre='pala', v=V, n=N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9), uv=np.concatenate(U), j=np.full((len(V), 4), h), w=np.tile([1., 0, 0, 0], (len(V), 1)), f=f, mat=mat)]; return m


def ciervo_rojo(m, H):
    pintar(m, pelo_ciervo((.46, .29, .18), (.37, .22, .14), (.56, .43, .32), (.36, .25, .18), (.36, .24, .16), (.80, .66, .48), (.46, .30, .20), astas=(.42, .33, .24)), H)
    def W(P, mat=None): return P + (P - A3(0, 1.66, .98)) * (A3(.82, .80, .80) - 1) if mat == 'Chifre' else P
    return escalar(deformar(m, W), .88)


def cierva(m, H):
    sin_malla(m, 'Chifre'); pintar(m, pelo_ciervo((.53, .32, .19), (.43, .25, .14), (.66, .52, .38), (.45, .31, .21), (.52, .33, .21), (.84, .72, .54), (.50, .35, .25)), H)
    def W(P, mat=None): c = sm(.35, .6, P[:, 2]) * (1 - sm(.88, 1.0, P[:, 2])) * sm(.9, 1.0, P[:, 1]); q = P.copy(); q[:, 0] *= 1 - .24 * c; e = 1.10 + .24 * (P[:, 2] - .4); q[:, 1] += (e - P[:, 1]) * .20 * c; return orejas(q, (.10, 1.615, .95), (.17, .13, .12), (1.55, 1.5, 1.25), .55)
    return escalar(deformar(m, W), .78)


def cola_blanca(m, H):
    pintar(m, pelo_ciervo((.52, .37, .24), (.42, .29, .18), (.90, .87, .82), (.55, .41, .29), (.52, .38, .26), (.93, .90, .86), (.48, .36, .27), (.80, .76, .70), astas=(.66, .55, .42), garganta=(.92, .89, .84)), H)
    def W(P, mat=None):
        q = P.copy(); y, z = P[:, 1], P[:, 2]; c = sm(.35, .6, z) * (1 - sm(.88, 1.0, z)) * sm(.9, 1.0, y); q[:, 0] *= 1 - .26 * c; q[:, 1] += (1.10 + .24 * (z - .4) - y) * .24 * c
        if mat == 'Chifre': d = (P - A3(0, 1.66, 1.0)) * A3(.72, .62, .62); t = np.radians(38); return np.stack([d[:, 0], d[:, 1] * np.cos(t) - d[:, 2] * np.sin(t), d[:, 1] * np.sin(t) + d[:, 2] * np.cos(t)], 1) + A3(0, 1.67, 1.0)
        return orejas(q, (.10, 1.615, .95), (.17, .13, .12), (1.7, 1.7, 1.3), .7)
    return escalar(deformar(m, W), .66)


def alce(m, H):
    pala(m, 'RigHead'); f = pelo_ciervo((.20, .145, .11), (.25, .19, .15), (.17, .13, .10), (.42, .37, .32), (.18, .13, .10), (.24, .18, .14), (.21, .155, .12), (.30, .25, .21), astas=(.52, .42, .30)); pintar(m, lambda C, P, uv, mat: np.array((.50, .40, .29)) * grano(C, 30, .7, 1.3) if mat == 'Pala' else f(C, P, uv, mat), H)
    def W(P, mat=None):
        q = P.copy(); y, z, x = P[:, 1], P[:, 2], P[:, 0]; q[:, 1] += .15 * sm(0, .85, y) + .10 * sm(.8, 1.5, y) * np.exp(-((z - .16) / .36) ** 2); q = zona(q, (0, 1.50, 1.30), (.22, .2, .26), (1.45, 1.35, 1.42), .7)
        b = np.exp(-((z - .84) / .07) ** 2) * (1 - sm(1.16, 1.30, y)) * sm(1.0, 1.1, y) * (np.abs(x) < .1); q[:, 1] -= .20 * b; return q
    return escalar(deformar(m, W), 1.22)


def reno(m, H):
    pintar(m, pelo_ciervo((.40, .34, .29), (.34, .28, .24), (.66, .62, .56), (.30, .25, .22), (.80, .77, .71), (.90, .88, .84), (.38, .32, .28), (.72, .69, .65), astas=(.50, .40, .30), garganta=(.88, .86, .82)), H)
    def W(P, mat=None):
        q = P.copy(); y, z = P[:, 1], P[:, 2]; q[:, 1] -= .15 * sm(0, .8, y); c = sm(.4, .6, z) * (1 - sm(.85, .95, z)) * (y < 1.4); q[:, 1] -= .10 * c * (1 - sm(1.0, 1.25, y)); q = zona(q, (0, 1.36, 1.28), (.2, .2, .2), (1.3, 1.22, 1.05), .7)
        a = sm(1.60, 1.70, y); h = np.maximum(y - 1.66, 0); q[:, 1] += a * h * .12; q[:, 2] += a * .55 * np.clip(h - .25, 0, 1); q[:, 0] *= 1 - .12 * a; return q
    return escalar(deformar(m, W), .80)


def chital_macho(m, H):
    otro = glb.leer(SAL / 'uapiti.glb'); h = m.G0[[i for i, n in enumerate(m.nombres) if n == 'RigHead'][0], :3, 3]
    from scipy.spatial.transform import Rotation as R
    giro = R.from_euler('y', -44, degrees=True).as_matrix(); F = lambda v: ((v - A3(0, 1.66, 1.0)) * A3(.50, .56, .50) @ R.from_euler('x', 6, degrees=True).as_matrix().T) @ giro.T + A3(0, 1.165, .405)
    unir_astas(m, otro, F, 'RigHead'); return escalar(m, 1.12)


def cervatillo(m, H):
    def W(P, mat=None):
        q = P.copy(); y, z = P[:, 1], P[:, 2]; q[:, 1] += .10 * sm(0, .6, y); t = sm(.1, .25, z) * sm(.7, .85, y); q[:, 2] -= .07 * t; return zona(zona(q, (-.02, 1.21, .40), (.34, .36, .33), (1.32, 1.28, 1.16), .6), (0, .82, -.15), (.4, .32, .5), (.92, .90, .95), .6)
    return escalar(deformar(m, W), .50)


def corzo(m, H):
    def f(C, P, uv, mat):
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; lomo = sm(.56, .66, y) * (1 - sm(.36, .46, z)); L = C @ [.3, .59, .11]; T = np.broadcast_to(A3(.56, .33, .18), C.shape); T = mezcla(T, A3(.46, .26, .14), sm(.86, .95, y)); g = np.clip(L / .42, .88, 1.0)[..., None]; D = T * g; D = mezcla(D, np.broadcast_to(A3(.93, .90, .84), C.shape) * grano(C, 10), bola(P, (.03, .80, -.62), (.13, .17, .10), .4)); return mezcla(C * A3(.96, .93, .95), D, np.maximum(lomo * .95, bola(P, (.03, .80, -.62), (.13, .17, .10), .4)))
    pintar(m, f, H)
    def W(P, mat=None): return zona(P, (.02, .77, -.62), (.12, .24, .09), (.6, .35, .5))
    return escalar(deformar(m, W), .80)


# ---------------------------------------------------------------- osos (partida: oso polar)
OR, RO = (.155, 1.10, .86), (.12, .15, .13)  # raiz de la oreja, ya con el cuello acortado
def pelo_oso(f0, claro=None):
    def f(C, P, uv, mat):
        Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); L = C @ [.3, .59, .11]; negro = 1 - sm(.20, .34, L); boca = (C[..., 0] > C[..., 1] * 1.25) & (Q[..., 2] > 1.1); D = f0(Q) * grano(C, 22, .62, 1.45); return mezcla(D, C * .8, np.maximum(negro, boca))
    return f


def cara_oso(P, hocico, frente, h=1.24):
    """Hocico mas corto y ancho, craneo redondo y cuello corto."""
    q = P.copy(); z = P[:, 2]; t = sm(.45, 1.0, z) * (P[:, 1] > .62); q[:, 2] -= .16 * t; q[:, 2] -= np.maximum(z - h, 0) * (1 - hocico); return zona(q, (0, 1.10, .92), (.36, .34, .34), frente, .7)


def pardo(m, H, tono=((.34, .21, .12), (.24, .145, .09), (.55, .38, .23)), e=.92):
    a, b, c = (A3(*x) for x in tono)
    def f0(Q): x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(a, Q.shape); T = mezcla(T, b, 1 - sm(.30, .75, y)); T = mezcla(T, c, .65 * bola(Q, (0, 1.22, .30), (.45, .30, .6), .8)); T = mezcla(T, c, .55 * sm(1.18, 1.32, z)); return mezcla(T, b, bola(Q, (.20, 1.11, 1.01), (.09, .10, .09))) * (1 + .06 * ruido(Q, 5))[..., None]
    pintar(m, pelo_oso(f0), H)
    def W(P, mat=None): q = cara_oso(P, .80, (1.20, 1.18, 1.05)); q[:, 1] += .15 * np.exp(-((P[:, 2] - .42) / .24) ** 2) * sm(.85, 1.15, P[:, 1]); return orejas(q, OR, RO, (1.5, 1.6, 1.3), .2)
    return escalar(deformar(m, W, H), e)


def oso_negro(m, H):
    def f0(Q): x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(A3(.095, .085, .085), Q.shape); T = mezcla(T, A3(.52, .36, .23), sm(1.20, 1.28, z) * (1 - sm(1.10, 1.15, y))); return T
    pintar(m, pelo_oso(f0), H); return escalar(deformar(m, lambda P, mat=None: orejas(cara_oso(P, .86, (1.10, 1.12, 1.05)), OR, RO, (1.4, 1.5, 1.25), .3), H), .74)


def panda(m, H):
    N, B = A3(.075, .07, .075), A3(.93, .91, .86)
    def f0(Q):
        x, y, z = np.moveaxis(Q, -1, 0); r = .03 * ruido(Q, 3); T = np.broadcast_to(B, Q.shape); atras = (1 - sm(.62, .68, y + r)) * (1 - sm(-.05, .02, z)); banda = sm(.24, .30, z + r) * (1 - sm(.56, .62, z + r - .06 * (1.1 - y))); delante = (1 - sm(.68, .74, y + r)) * sm(.05, .12, z) * (1 - sm(.70, .76, z) * (y > .45)); T = mezcla(T, N, np.maximum(np.maximum(atras, banda), delante)); T = mezcla(T, N, bola(Q, (.205, 1.115, 1.015), (.10, .115, .10), .2)); return mezcla(T, N, bola(Q, (.09, 1.13, 1.225), (.055, .062, .062), .35))
    pintar(m, pelo_oso(f0), H)
    def W(P, mat=None): q = cara_oso(P, .55, (1.42, 1.34, 1.12)); q[:, 0] *= 1 + .10 * sm(.6, .9, P[:, 1]) * (1 - sm(.6, .8, P[:, 2])); return orejas(q, OR, RO, (1.4, 1.5, 1.25), .3)
    return escalar(deformar(m, W, H), .78)


def osezno(m, H):
    def f0(Q): x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(A3(.42, .27, .16), Q.shape); T = mezcla(T, A3(.27, .17, .11), 1 - sm(.30, .75, y)); return mezcla(T, A3(.60, .43, .28), .7 * sm(1.16, 1.28, z))
    pintar(m, pelo_oso(f0), H)
    def W(P, mat=None): q = cara_oso(P, .62, (1.55, 1.48, 1.22)); q[:, 2] = np.where(P[:, 2] < .4, q[:, 2] * 1, q[:, 2]); q = zona(q, (0, .8, -.15), (.6, .6, .8), (.92, .92, .86), .7); return orejas(q, OR, RO, (1.4, 1.5, 1.25), .3)
    return escalar(deformar(m, W, H), .40)


# ---------------------------------------------------------------- lobos
def pelo_lobo(f0, iris=None, fuerza=1.0, gr=(.6, 1.45), raya=.28):
    def f(C, P, uv, mat):
        if mat == 'Wolf_Mouth': return None
        if mat == 'Wolf_Eye':
            if iris is None: return None
            r = np.hypot(uv[..., 0] - .5, uv[..., 1] - .5); return mezcla(C, np.array(iris) * (C.max(-1, keepdims=True) * 1.1), (r < .29) & (C.max(-1) > .2))
        Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); T = f0(Q)
        if C.ndim == 2: L = C @ [.3, .59, .11]; return T * np.clip(1 + raya * (L[:, None] - .6), .75, 1.1)
        D = T * grano(C, 12, *gr)
        if mat == 'Wolf_Head': x, y, z = np.moveaxis(Q, -1, 0); L = C @ [.3, .59, .11]; D = mezcla(D, C, np.maximum(np.maximum(bola(Q, (.053, .896, .562), (.024, .018, .03), .3), sm(.672, .684, z) * (L < .3)), (L < .14) & (z > .55) & (y < .80)))
        return mezcla(C, D, fuerza)
    return f


def artico(m, H):
    def f0(Q): x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(A3(.93, .915, .88), Q.shape); return mezcla(T, A3(.80, .755, .68), .55 * sm(.76, .86, y) * (z < .4))
    pintar(m, pelo_lobo(f0, (1.0, .78, .35), gr=(.85, 1.1), raya=.10), H); return m


def lobo_negro(m, H):
    def f0(Q): x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(A3(.095, .09, .09), Q.shape); T = mezcla(T, A3(.20, .18, .17), .7 * bola(Q, (.12, .66, .18), (.10, .16, .2), .8)); T = mezcla(T, A3(.27, .25, .24), .8 * (1 - sm(.74, .80, y)) * sm(.56, .66, z)); return mezcla(T, A3(.62, .60, .57), .7 * bola(Q, (0, .55, .30), (.045, .08, .1)))
    pintar(m, pelo_lobo(f0, (1.0, .80, .25)), H); return m


def coyote(m, H):
    def f0(Q): x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(A3(.60, .47, .33), Q.shape); T = mezcla(T, A3(.40, .345, .28), sm(.70, .82, y) * (z < .45) * (.75 + .25 * ruido(Q, 9))); T = mezcla(T, A3(.86, .80, .71), (1 - sm(.52, .62, y)) * sm(-.35, -.2, z) * (1 - sm(.06, .12, x)) + sm(.35, .45, z) * (1 - sm(.72, .82, y))); T = mezcla(T, A3(.62, .40, .23), .8 * sm(.40, .48, z) * sm(.86, .92, y) + .7 * (1 - sm(.35, .5, y)) * (z > -.6)); return mezcla(T, A3(.10, .09, .08), (1 - sm(-.72, -.64, z)) * (1 - sm(.44, .52, y)))
    pintar(m, pelo_lobo(f0, (1.0, .82, .3)), H)
    def W(P, mat=None): q = P.copy(); c = sm(.42, .5, P[:, 2]); q[:, 0] *= 1 - .10 * c - .14 * sm(.56, .68, P[:, 2]); q[:, 0] *= 1 - .10 * (1 - c); return zona(q, (0, .925, .47), (.16, .20, .09), (1.12, 1.35, 1.15), .7)
    return escalar(deformar(m, W, H), .72)


def zorro(m, H, artico=False):
    N, B, O = (A3(.13, .10, .09), A3(.95, .93, .89), A3(.80, .37, .12)) if not artico else (A3(.90, .89, .87), A3(.96, .955, .94), A3(.94, .935, .92))
    def f0(Q):
        x, y, z = np.moveaxis(Q, -1, 0); T = np.broadcast_to(O, Q.shape); T = mezcla(T, O * A3(.80, .70, .65), .7 * sm(.72, .84, y) * (z < .4) * (not artico)); T = mezcla(T, B, (1 - sm(.50, .60, y)) * sm(-.35, -.2, z) * (1 - sm(.05, .11, x)) * (y > .4)); T = mezcla(T, B, sm(.30, .40, z) * (1 - sm(.70, .78, y - .35 * x))); T = mezcla(T, B, sm(.52, .62, z) * (1 - sm(.80, .84, y - .12 * x))); T = mezcla(T, N, 1 - sm(.24, .38, y)) if True else T
        T = mezcla(T, N, sm(.955, .985, y)); T = mezcla(T, O * .9, (z < -.56) * sm(.3, .4, y) * 1.); return mezcla(T, B, (z < -.6) * (1 - sm(.445, .485, y)) * 1.)
    pintar(m, pelo_lobo(f0, (1.0, .72, .28), gr=(.96, 1.03) if artico else (.75, 1.25), raya=.02 if artico else .16), H)
    def W(P, mat=None):
        q = P.copy(); y, z = P[:, 1], P[:, 2]; q[:, 1] -= (.23 if artico else .16) * sm(0, .5, y); c = sm(.42, .5, z); q[:, 0] *= 1 - .08 * c - .22 * sm(.57, .68, z); q[:, 0] *= 1 - .12 * (1 - c); q = zona(q, (0, .77, .47), (.17, .20, .09), (1.10, 1.45, 1.2) if not artico else (1.10, .72, 1.0), .7)
        if artico:
            # Hocico corto, orejas pequenas, cara redonda y abrigo de invierno.
            q[:, 2] -= .26 * np.maximum(z - .56, 0) + .02 * c; q[:, 0] *= 1 + .02 * sm(.55, .62, z); q = zona(q, (0, .73, .43), (.17, .15, .16), (1.30, 1.18, 1.05), .6); q[:, 1] -= .035 * sm(.90, 1.02, y) * c; q[:, 2] -= .12 * np.clip(z, -.5, .42) + .12 * .5; t = sm(.36, .52, y) * (1 - sm(.36, .50, z)) * sm(-.60, -.46, z); q[:, 0] *= 1 + .26 * t; q[:, 1] -= .03 * t * (1 - sm(.52, .66, y)); q[:, 0] *= 1 + .10 * (1 - sm(.3, .45, y)) * 0
        # Cola: se ensancha en perpendicular a su linea central.
        ct = np.array([[.704, -.475], [.66, -.50], [.619, -.53], [.58, -.57], [.54, -.59], [.493, -.619], [.45, -.65], [.41, -.68]]); u = np.linspace(0, 7, 90); ct = np.stack([0 * u, *(np.interp(u, np.arange(8), ct[:, k]) for k in (0, 1))], 1); tg = np.gradient(ct, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); d = np.linalg.norm(P[:, None] - ct, axis=2); k = d.argmin(1); e = P - ct[k]; e -= (e * tg[k]).sum(1, keepdims=True) * tg[k]
        w = sm(-.49, -.56, z) * (1 - sm(.09, .13, d.min(1))) * (np.abs(P[:, 0]) < .08) * (.55 + .45 * np.sin(np.pi * np.clip(k / 89 * .85 + .1, 0, 1))); q += e * (w * (1.9 if artico else 1.35))[:, None]; return q
    return escalar(deformar(m, W, H), .50)


# ---------------------------------------------------------------- vacas
def sin_ubre(m, H, cuernos=True):
    u = [i for i, n in enumerate(m.nombres) if 'Udder' in n]
    for x in m.mallas:
        w = np.where(np.isin(x['j'], u), x['w'], 0).sum(1); P = m.piel(H, x); K = np.einsum('njab,nj->nab', (H @ np.linalg.inv(m.G0))[x['j']], x['w']); q = P.copy(); q[:, 1] += (.70 - P[:, 1]) * .92 * w
        x['v'] = x['v'] + np.einsum('nab,nb->na', np.linalg.inv(K[:, :3, :3]), q - P)
    return m if cuernos else cortar(m, cuernos_vaca)


def pelo_vaca(f0, cuernos=True):
    def f(C, P, uv, mat):
        Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0] + .01); x, y, z = np.moveaxis(Q, -1, 0); L = C @ [.3, .59, .11]; rosa = (C[..., 0] - C[..., 1] > .16) & (C[..., 2] > .33) & ((y < .85) & (z < -.5) | (z > 1.12)); ojo = bola(Q, (.105, 1.232, 1.08), (.035, .035, .045), .3); pez = 1 - sm(.06, .10, y); D = f0(Q, C, L); cuerno = bola(Q, (.21, 1.45, .93), (.16, .09, .12), .2) * (y > 1.375) * cuernos; return mezcla(D, C, np.maximum(np.maximum(rosa * 1., ojo), np.maximum(pez, cuerno)))
    return f


def frisona(m, H):
    def f0(Q, C, L): r = np.clip((C[..., 0] - C[..., 2] - .10) / .14, 0, 1); return mezcla(np.clip(C * 1.22 + .03, 0, .95), np.broadcast_to(A3(.085, .08, .085), C.shape) * grano(C, 14), r)
    pintar(m, pelo_vaca(f0), H); return m


def angus(m, H):
    sin_ubre(m, H, False); pintar(m, pelo_vaca(lambda Q, C, L: np.broadcast_to(A3(.085, .075, .075), C.shape) * grano(C, 14), False), H)
    return deformar(m, lambda P, mat=None: zona(zona(P, (0, 1.12, .25), (.5, .5, .55), (1.14, 1.10, 1.0), .8), (0, .85, -.2), (.5, .4, .9), (1.05, 1.06, 1), .7), H)


def sin_manchas(C, r, s=14):
    """Grano del pelo comparando cada punto solo con los de su misma mancha (r: 1 pardo, 0 blanco)."""
    L = C @ [.3, .59, .11] + .03; o = 0
    for w in (r, 1 - r): o = o + w * np.clip(L * gaussian_filter(w, s) / np.maximum(gaussian_filter(L * w, s), 1e-4), .82, 1.15)
    borde = np.clip(4 * r * (1 - r), 0, 1); borde = np.clip(gaussian_filter(borde, 2) * 2.5, 0, 1); return (o * (1 - borde) + borde)[..., None]


def jersey(m, H):
    def f0(Q, C, L): x, y, z = np.moveaxis(Q, -1, 0); r = np.clip((C[..., 0] - C[..., 2] - .10) / .14, 0, 1); T = np.broadcast_to(A3(.60, .38, .21), C.shape); T = mezcla(T, A3(.33, .21, .13), .75 * sm(.35, .75, z) + .5 * (1 - sm(.3, .6, y))); T = mezcla(T, A3(.76, .58, .40), .6 * (1 - sm(.72, .95, y)) * (1 - sm(0, .3, z)) * sm(.5, .65, y)); T = mezcla(T, A3(.84, .77, .68), bola(Q, (0, .98, 1.22), (.13, .10, .09), .4)); return T * sin_manchas(C, r)
    pintar(m, pelo_vaca(f0), H); return escalar(m, .92)


def ternero(m, H):
    sin_ubre(m, H, False)
    def f0(Q, C, L): r = np.clip((C[..., 0] - C[..., 2] - .10) / .14, 0, 1); return mezcla(np.clip(C * 1.2 + .04, 0, .95), np.broadcast_to(A3(.52, .29, .16), C.shape) * grano(C, 14), r)
    pintar(m, pelo_vaca(f0, False), H)
    def W(P, mat=None): q = P.copy(); y, z = P[:, 1], P[:, 2]; q[:, 1] += .20 * sm(0, .7, y); q[:, 1] += (1.32 - q[:, 1]) * .24 * sm(.7, .85, y) * (1 - sm(.35, .6, z)); q[:, 2] *= .84; q[:, 0] *= .82; return zona(q, (0, 1.34, .84), (.45, .42, .45), (1.22, 1.12, 1.08), .7)
    return escalar(deformar(m, W, H), .56)


# ---------------------------------------------------------------- ovejas
def lana(lana_, cara, limite=.60):
    def f(C, P, uv, mat):
        x, y, z = np.moveaxis(P, -1, 0); L = C @ [.3, .59, .11]; cab = sm(limite, limite + .03, z) * sm(.74, .79, y); pata = 1 - sm(.26, .33, y); D = np.broadcast_to(A3(*lana_), C.shape) * grano(C, 12, .62, 1.3); D = mezcla(D, np.broadcast_to(A3(*cara), C.shape) * np.clip(L / .62, .35, 1.12)[..., None], np.maximum(cab, pata)); return mezcla(D, C * .9, np.maximum(1 - sm(.035, .05, y), cab * (L < .22)))
    return f


def otra_lana(m, H, lana_=(.91, .87, .79), cara=(.93, .89, .84), e=.95):
    pintar(m, lana(lana_, cara), H, espejo=False); return escalar(m, e)


def capsula(P, a, b, ra, rb):
    """Distancia a una capsula, en radios (menor que 1: dentro)."""
    a, b = A3(*a), A3(*b); t = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1) / (ra + (rb - ra) * t)


CAPUCHA = [((.0, .945, .585), (.100, .088, .085)), ((.015, .875, .50), (.150, .120, .13)), ((.03, .82, .40), (.19, .145, .15))]


def oveja(m, H, lana_=(.91, .87, .79), cara=(.93, .89, .84), e=.84):
    """El carnero sin cuernos: se quitan y una capucha de lana cubre la nuca, como en las razas mochas."""
    from scipy.spatial import cKDTree
    pintar(m, lana(lana_, cara), H, espejo=False); x = m.mallas[0]; P = m.piel(H, x)
    cabeza = np.minimum(capsula(P, (-.012, .945, .60), (.03, .83, .765), .094, .066), capsula(P, (-.01, .87, .62), (.02, .76, .50), .095, .15)) < 1
    oreja = (P[:, 0] > .085) & (P[:, 0] < .195) & (P[:, 1] > .915) & (P[:, 1] < .985) & (P[:, 2] > .575) & (P[:, 2] < .665) | (P[:, 0] < -.055) & (P[:, 0] > -.14) & (P[:, 1] > .895) & (P[:, 1] < .935) & (P[:, 2] > .53) & (P[:, 2] < .61)
    ojos = np.minimum(np.linalg.norm(P - A3(.066, .945, .675), axis=1), np.linalg.norm(P - A3(-.066, .905, .645), axis=1)) < .052; garganta = (P[:, 1] < .835) & (P[:, 2] > .54) & (np.abs(P[:, 0]) < .12)
    cuerno = ~(cabeza | oreja | ojos | garganta) & (P[:, 2] > .375) & (P[:, 1] > .775); x['f'] = x['f'][~cuerno[x['f']].any(1)]
    # Capucha: esfera proyectada sobre la union suave de tres elipsoides, con rizos.
    n = 46; a, b = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, 2 * n), indexing='ij'); d = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3); c0 = A3(.012, .88, .505); lo, hi = np.zeros(len(d)), np.full(len(d), .4)
    F = lambda q: -.10 * np.log(sum(np.exp(-(np.linalg.norm((q - A3(*c)) / A3(*r_), axis=1) - 1) / .10) for c, r_ in CAPUCHA))
    for _ in range(18): t = (lo + hi) / 2; k = F(c0 + d * t[:, None]) < 0; lo, hi = np.where(k, t, lo), np.where(k, hi, t)
    q = c0 + d * lo[:, None]; riz = np.abs(ruido(q, 26, 4)) + .5 * np.abs(ruido(q, 55, 9)); q = q + d * (.011 * (riz - .35))[:, None]
    i = np.arange(n * 2 * n).reshape(n, 2 * n); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); f = np.r_[f[:, [0, 1, 2]], f[:, [0, 2, 3]]]
    if ((np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])) * d[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    N = np.zeros_like(q); fn = np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]])
    for c in range(3): np.add.at(N, f[:, c], fn)
    N[i[:, 0]] = N[i[:, -1]] = N[i[:, 0]] + N[i[:, -1]]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    usa = np.unique(x['f']); D, k = cKDTree(P[usa]).query(q, 24); k = usa[k]; D = 1 / (D + .02) ** 2; W = np.zeros((len(q), len(m.nombres)))
    for c in range(4): np.add.at(W, (np.arange(len(q))[:, None], x['j'][k][..., c]), x['w'][k][..., c] * D)
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True)
    # Color y textura propios: mechones claros y surcos oscuros.
    l = 512; g = np.random.default_rng(2).normal(size=(l, l)); t = sum(gaussian_filter(g, (s_ * 1.7, s_), mode='wrap') * s_ for s_ in (2, 4, 8)); t = (t - t.mean()) / t.std(); im = Image.fromarray((np.clip(np.array(lana_) * (1 + .10 * np.clip(t, -2.2, 1.2))[..., None], 0, 1) * 255).astype(np.uint8))
    K = np.einsum('njab,nj->nab', (H @ np.linalg.inv(m.G0))[o], w); I = np.linalg.inv(K); v = np.einsum('nab,nb->na', I[:, :3, :3], q) + I[:, :3, 3]; N = np.einsum('nba,nb->na', K[:, :3, :3], N)
    m.mallas.append(dict(nombre='capucha', v=v, n=N, uv=np.stack([b / 6.2832 * 5, a / np.pi * 3], -1).reshape(-1, 2), j=o, w=w, f=f, mat=dict(x['mat'], nombre='Lana', base=im, normal=None, mr=None))); return escalar(m, e)


def muflon(m, H):
    def f(C, P, uv, mat): x, y, z = np.moveaxis(P, -1, 0); L = C @ [.3, .59, .11]; T = np.broadcast_to(A3(.33, .20, .12), C.shape); T = mezcla(T, A3(.72, .66, .58), .8 * bola(P, (0, .72, -.05), (.6, .16, .16), .5)); T = mezcla(T, A3(.86, .82, .76), (1 - sm(.28, .36, y)) + (1 - sm(.42, .52, y)) * (z < .3) * (z > -.4)); T = mezcla(T, A3(.20, .13, .09), bola(P, (0, .5, .5), (.2, .22, .18), .5)); cab = sm(.52, .60, z) * (y > .72); return mezcla(T * grano(C, 12, .7, 1.25), C * A3(.82, .74, .70), np.maximum(cab, 1 - sm(.035, .05, y)))
    pintar(m, f, H, espejo=False)
    def W(P, mat=None): q = P.copy(); y, z = P[:, 1], P[:, 2]; c = (1 - sm(.32, .5, z)) * sm(.15, .3, y); q[:, 0] *= 1 - .24 * c; q[:, 1] += np.maximum(.34 - y, 0) * sm(.17, .3, y) * .9 * (np.abs(P[:, 0]) < .3); q[:, 1] += .06 * sm(0, .25, y); return q
    return escalar(deformar(m, W), .92)


# ---------------------------------------------------------------- ratas, reptiles, ranas
def rata_blanca(m, H, raton=False):
    def f(C, P, uv, mat):
        x, y, z = np.moveaxis(P, -1, 0); L = C @ [.3, .59, .11]; piel = np.clip((C[..., 0] - C[..., 2] - .12) / .08, 0, 1) * np.clip((L - .35) / .1, 0, 1) * np.clip((C[..., 0] - C[..., 1] - .09) / .05, 0, 1); cola = ((y < .021) & ((z < -.075) | (x > .04))) * 1.; ojo = bola(P * A3(1, 1, 1), (.0145, .1425, .037), (.006, .007, .007), .3) + bola(P, (-.0125, .1425, .037), (.006, .007, .007), .3); k = np.maximum(piel, cola)
        if raton: D = np.broadcast_to(A3(.47, .44, .41), C.shape); D = mezcla(D, A3(.72, .69, .66), np.clip((L - .5) / .2, 0, 1)) * grano(C, 12, .65, 1.3); return mezcla(D, C, np.maximum(k, ojo))
        return mezcla(mezcla(np.broadcast_to(A3(.95, .935, .91), C.shape) * grano(C, 12, .78, 1.08), np.clip(C * .35 + A3(.93, .74, .71) * .68, 0, 1), k), A3(.62, .07, .08) * np.clip(L * 3 + .55, 0, 1.6)[..., None], ojo)
    pintar(m, f, H, espejo=False)
    if not raton: return m
    return escalar(deformar(m, lambda P, mat=None: orejas(zona(P, (0, .131, .02), (.05, .05, .07), (1.08, 1.08, .96), .6), (.016, .139, .01), (.024, .03, .025), (1.5, 1.5, 1.2), .1), tronco='cadera'), .52)


def nilo(m, H):
    def f(C, P, uv, mat): L = C @ [.3, .59, .11]; ojo = np.hypot(uv[..., 0] - .865, uv[..., 1] - .71) < .085; o = np.clip(1 - L / .34, 0, 1); b = A3(.43, .385, .255) * (.55 + 1.9 * L[..., None]) * (1 + .16 * ruido(P, 3)[..., None]); return mezcla(mezcla(C * A3(1.05, 1.0, .85), b, sm(.1, .5, o)), C, np.maximum(ojo, (C[..., 0] > C[..., 1] * 1.35) & (L > .25)))
    pintar(m, f, H)
    def W(P, mat=None): q = P.copy(); q[:, 0] *= 1 - .20 * sm(1.10, 1.45, P[:, 2]); q[:, 2] += .12 * sm(1.05, 1.6, P[:, 2]); return q
    return escalar(deformar(m, W, H), 1.12)


def aligator_blanco(m, H):
    def f(C, P, uv, mat): L = C @ [.3, .59, .11]; ojo = np.hypot(uv[..., 0] - .865, uv[..., 1] - .71) < .085; return mezcla(np.clip(A3(.93, .895, .82) * (.62 + .85 * np.clip(L, 0, .45))[..., None] * np.clip(grano(C, 18), .8, 1.1), 0, .96), C * A3(1.0, .75, .85) + A3(.1, .05, .08), np.maximum(ojo, (C[..., 0] > C[..., 1] * 1.35) & (L > .25)))
    pintar(m, f, H); return m


def rana(tipo):
    def hacer(m, H):
        def f(C, P, uv, mat):
            x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; L = C @ [.3, .59, .11]; d = np.clip((C[..., 1] - C[..., 0] - .02) / .11, 0, 1); ojo = np.hypot(uv[..., 0] - .275, uv[..., 1] - .905) < .068; pata = np.clip(np.maximum(sm(.017, .022, x), 1 - sm(.004, .007, y)), 0, 1); g = grano(C, 10, .8, 1.15); r = ruido(P, 90, 3)
            if tipo == 'roja':
                T = mezcla(np.broadcast_to(A3(.93, .92, .84), C.shape), A3(.36, .72, .16), d); lado = np.exp(-((d - .30) / .24) ** 2) * (z < .006) * (y > .008); T = mezcla(T, A3(.16, .30, .72), lado); T = mezcla(T, A3(.96, .86, .38), lado * sm(.45, .75, np.sin(z * 1900))); T = mezcla(T, A3(.97, .46, .12), 1 - sm(.0045, .008, y)); iris = A3(.80, .06, .05)
            elif tipo == 'azul':
                T = mezcla(np.broadcast_to(A3(.10, .28, .74), C.shape), A3(.16, .48, .90), sm(.012, .03, y)); T = mezcla(T, A3(.05, .16, .52), pata * .8); T = mezcla(T, A3(.02, .03, .07), sm(.24, .40, ruido(P, 130, 5)) * sm(.012, .02, y)); iris = A3(.04, .04, .05)
            elif tipo == 'oro': T = mezcla(np.broadcast_to(A3(.96, .72, .10), C.shape), A3(.98, .79, .16), sm(.01, .03, y)); iris = A3(.05, .04, .03)
            else:
                T = mezcla(np.broadcast_to(A3(.84, .77, .60), C.shape), A3(.47, .37, .20), d); T = mezcla(T, A3(.20, .14, .08), .85 * sm(.30, .46, ruido(P, 110, 8)) * d); T = mezcla(T, A3(.22, .15, .09), bola(np.stack([x, y, z], -1), (.015, .031, .008), (.007, .006, .009), .5) * .85); iris = A3(.72, .52, .20)
            D = T * g; I = np.where((L > .3)[..., None], iris * (.7 + .5 * L[..., None]), C); I = np.where((L > .82)[..., None], T, I); return mezcla(D, I, ojo)
        pintar(m, f, H, espejo=False)
        if tipo in ('azul', 'oro'): return escalar(m, .55)
        return escalar(m, .85 if tipo == 'roja' else 1.0)
    return hacer


# ---------------------------------------------------------------- aves
def ganso_nuevo(tipo):
    def hacer(m, H):
        def f(C, P, uv, mat):
            x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; L = C @ [.3, .59, .11]; pico = np.clip((C[..., 0] - C[..., 2] - .22) / .12, 0, 1) * (L > .2); alto = sm(.36, .41, y) * (z > .03)
            if tipo == 'canada': D = mezcla(np.clip(C * A3(.92, .83, .72), 0, 1), np.broadcast_to(A3(.075, .07, .07), C.shape) * grano(C, 12, .7, 1.4), alto); D = mezcla(D, A3(.92, .90, .87), bola(np.stack([x, y, z], -1), (.026, .572, .128), (.03, .035, .026), .3)); return mezcla(D, A3(.09, .085, .08) * (.6 + L[..., None]), pico)
            ojo = bola(np.stack([x, y, z], -1), (.02, .600, .171), (.012, .011, .011), .3) * (L < .35); D = np.broadcast_to(A3(.96, .95, .93), C.shape) * np.clip(grano(C, 14, .86, 1.08), 0, 1.05); D = mezcla(D, C * (A3(1.05, 1.0, .9) if tipo != 'cisne' else A3(1.05, .86, .55)), pico); D = mezcla(D, C, ojo)
            if tipo == 'cisne': D = mezcla(D, A3(.09, .08, .08) * (.7 + L[..., None]), np.maximum(pico * (y < .2), bola(np.stack([x, y, z], -1), (0, .612, .200), (.022, .022, .016), .4)))
            return D
        pintar(m, f, H)
        if tipo == 'canada': return escalar(m, 1.15)
        if tipo == 'blanco': return m
        def W(P, mat=None): q = P.copy(); c = sm(.02, .07, P[:, 2]) * (P[:, 1] > .3); q[:, 1] += np.clip(P[:, 1] - .35, 0, .21) * .95 * c; q[:, 0] *= 1 - .12 * c; q[:, 1] -= .045 * sm(0, .15, P[:, 1]); return q
        return escalar(deformar(m, W, H), 1.55)
    return hacer


def pato(tipo):
    """Pato azulon sobre el ganso: cuello corto, cabeza redonda, pico ancho y su plumaje."""
    def hacer(m, H):
        def f(C, P, uv, mat):
            x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; L = C @ [.3, .59, .11]; Q = np.stack([x, y, z], -1); pico = np.clip((C[..., 0] - C[..., 2] - .22) / .12, 0, 1) * (L > .2); pata_ = np.maximum(pico * (y < .24), 1 - sm(.09, .12, y)); pico = np.maximum(pico * (y > .3), sm(.205, .22, z) * (y > .5)) if tipo == 'patito' else pico * (y > .3)
            g = grano(C, 14, .72, 1.3); cab = sm(.455, .475, y) * (z > .02); anillo = sm(.432, .440, y) * (1 - sm(.452, .460, y)) * (z > .02); pecho = sm(.02, .10, z + (y - .3) * .25) * (1 - sm(.41, .44, y)); grupa = sm(.24, .31, -z); cola = sm(.36, .40, -z); ojo = bola(Q, (.02, .600, .171), (.012, .011, .011), .3) * (L < .35)
            if tipo == 'macho':
                fino = .93 + .09 * np.sin(y * 900 + np.sin(z * 160) * 2); D = np.broadcast_to(A3(.70, .69, .67), C.shape) * np.clip(g, .8, 1.15) * np.asarray(fino)[..., None]; ala = sm(.045, .075, x) * sm(.27, .31, y) * (1 - sm(-.02, .05, z)); D = mezcla(D, A3(.50, .44, .38) * g, ala * .75)
                D = mezcla(D, A3(.27, .145, .10) * np.clip(g, .75, 1.3), pecho); D = mezcla(D, A3(.06, .06, .065) * g, grupa * .95); D = mezcla(D, A3(.90, .89, .86) * np.clip(g, .85, 1.1), cola); D = mezcla(D, A3(.93, .92, .90), anillo)
                verde = np.broadcast_to(A3(.035, .25, .13), C.shape) * np.clip(g, .75, 1.35); D = mezcla(D, mezcla(verde, A3(.05, .12, .26), .35 * np.clip(np.sin(y * 60 + z * 40), 0, 1)), cab); D = mezcla(D, A3(.80, .74, .22) * np.clip(.55 + L[..., None], 0, 1.1), pico)
            elif tipo == 'hembra':
                D = np.broadcast_to(A3(.50, .37, .24), C.shape) * np.clip(grano(C, 7, .38, 1.55), .3, 1.5); D = mezcla(D, A3(.62, .50, .36) * np.clip(g, .75, 1.2), cab * .8); ceja = bola(Q, (.022, .606, .155), (.02, .006, .06), .4); D = mezcla(D, A3(.20, .14, .09), np.maximum(ceja, sm(.632, .645, y)) * cab); D = mezcla(D, A3(.78, .47, .18) * np.clip(.5 + L[..., None], 0, 1.1), pico)
            else:
                D = np.broadcast_to(A3(.95, .80, .30), C.shape) * np.clip(grano(C, 10, .82, 1.12), 0, 1.05); lomo = sm(.31, .37, y) * (1 - cab) * (z < .06); D = mezcla(D, A3(.38, .27, .13) * g, np.maximum(lomo * .75, sm(.622, .64, y) * cab * .9)); D = mezcla(D, A3(.33, .23, .12), bola(Q, (.022, .600, .15), (.02, .006, .05), .4) * cab * .8); D = mezcla(D, A3(.42, .34, .26), pico)
            D = mezcla(D, C * (A3(1.12, .82, .45) if tipo != 'patito' else A3(.75, .62, .45)), pata_)
            # Espejuelo azul del ala, con sus dos rayas blancas
            if tipo != 'patito': e = sm(.05, .08, x) * bola(Q, (.105, .30, -.155), (.05, .028, .055), .25); b = sm(.05, .08, x) * bola(Q, (.105, .30, -.155), (.055, .040, .062), .25); D = mezcla(D, A3(.93, .93, .92), b); D = mezcla(D, A3(.10, .16, .52), e)
            return mezcla(D, C * .5, ojo)
        pintar(m, f, H); cria = tipo == 'patito'
        def W(P, mat=None):
            q = P.copy(); c = sm(.0, .08, P[:, 2]) * (P[:, 1] > .33); q[:, 1] -= np.clip(P[:, 1] - .36, 0, .17) * (.62 if not cria else .70) * c; q[:, 0] *= 1 + .10 * c; h = np.array([0, .575 - .17 * (.62 if not cria else .70), .145]); q = zona(q, h, (.09, .085, .13), (1.22, 1.16, 1.12) if not cria else (1.75, 1.7, 1.5), .5)
            if cria: q[:, 2] = np.where(q[:, 2] < -.12, -.12 + (q[:, 2] + .12) * .62, q[:, 2]); q[:, 0] *= 1.08
            return q
        return escalar(deformar(m, W, H), .66 if not cria else .27)
    return hacer


def pajaro(tipo):
    def hacer(m, H):
        def f(C, P, uv, mat):
            if mat == 'eyes': return None
            L = C @ [.3, .59, .11]; na = np.clip((C[..., 0] - C[..., 2] - .32) / .16, 0, 1); osc = 1 - np.clip((L - .10) / .10, 0, 1); cla = np.clip((L - .58) / .18, 0, 1) * (1 - na); lum = np.clip(L / .42, .35, 1.5)[..., None]; pico = np.zeros_like(L)
            if mat == 'body': pico = sm(.0185, .021, P[..., 2]) * (P[..., 1] > .088) * (L < .35)
            if tipo == 'azulejo': D = A3(.17, .33, .58) * lum; D = mezcla(D, A3(.70, .33, .15) * np.clip(L / .55, .6, 1.2)[..., None], na); D = mezcla(D, C * A3(.97, .97, 1.0), cla); return mezcla(D, C, np.maximum(osc, (mat == 'body') * (1 - sm(.035, .045, P[..., 1]))))
            if tipo == 'mirlo': D = A3(.085, .08, .085) * np.clip(L / .45, .5, 1.7)[..., None]; return mezcla(D, A3(.95, .55, .10) * np.clip(.75 + L, 0, 1.1)[..., None], pico)
            D = A3(.86, .72, .16) * np.clip(L / .42, .5, 1.15)[..., None]; D = mezcla(D, A3(.98, .83, .14) * np.clip(L / .6, .75, 1.05)[..., None], np.maximum(na, cla)); D = mezcla(D, C, osc * (mat != 'body')); return mezcla(D, A3(.86, .62, .50) * np.clip(.7 + L, 0, 1.1)[..., None], np.maximum(pico, osc * (mat == 'body')))
        pintar(m, f, H, espejo=False)
        for x in m.mallas:
            if x['mat']['nombre'] == 'eyes' or x['mat']['nombre'] == 'body': x['mat'] = dict(x['mat'])
        return escalar(m, dict(azulejo=1.25, mirlo=1.7, canario=.95)[tipo])
    return hacer


V = dict(
    ciervo_rojo=('uapiti', ciervo_rojo, 'Ciervo rojo', 'Cervus elaphus'), cierva=('uapiti', cierva, 'Cierva', 'Cervus elaphus'), venado_cola_blanca=('uapiti', cola_blanca, 'Venado de cola blanca', 'Odocoileus virginianus'), alce=('uapiti', alce, 'Alce', 'Alces alces'), reno=('uapiti', reno, 'Reno', 'Rangifer tarandus'),
    chital_macho=('chital', chital_macho, 'Chital macho', 'Axis axis'), cervatillo=('chital', cervatillo, 'Cervatillo', 'Axis axis'), corzo=('chital', corzo, 'Corzo hembra', 'Capreolus capreolus'),
    oso_pardo=('oso_polar', pardo, 'Oso pardo', 'Ursus arctos'), oso_negro=('oso_polar', oso_negro, 'Oso negro', 'Ursus americanus'), panda=('oso_polar', panda, 'Panda gigante', 'Ailuropoda melanoleuca'), osezno=('oso_polar', osezno, 'Osezno pardo', 'Ursus arctos'),
    lobo_artico=('lobo_gris', artico, 'Lobo ártico', 'Canis lupus arctos'), lobo_negro=('lobo_gris', lobo_negro, 'Lobo negro', 'Canis lupus'), coyote=('lobo_gris', coyote, 'Coyote', 'Canis latrans'), zorro_rojo=('lobo_gris', zorro, 'Zorro rojo', 'Vulpes vulpes'), zorro_artico=('lobo_gris', lambda m, H: zorro(m, H, True), 'Zorro ártico', 'Vulpes lagopus'),
    carnero_blanco=('carnero', otra_lana, 'Carnero blanco', 'Ovis aries'), carnero_negro=('carnero', lambda m, H: otra_lana(m, H, (.13, .11, .105), (.10, .09, .09)), 'Carnero negro', 'Ovis aries'), oveja=('carnero', oveja, 'Oveja', 'Ovis aries'), oveja_negra=('carnero', lambda m, H: oveja(m, H, (.13, .11, .105), (.10, .09, .09)), 'Oveja negra', 'Ovis aries'), muflon=('carnero', muflon, 'Muflón', 'Ovis gmelini'),
    rata_blanca=('rata', rata_blanca, 'Rata blanca', 'Rattus norvegicus'), raton=('rata', lambda m, H: rata_blanca(m, H, True), 'Ratón gris', 'Mus musculus'),
    cocodrilo_nilo=('cocodrilo', nilo, 'Cocodrilo del Nilo', 'Crocodylus niloticus'), aligator_blanco=('cocodrilo', aligator_blanco, 'Aligátor blanco', 'Alligator mississippiensis'),
    rana_ojos_rojos=('rana', rana('roja'), 'Rana de ojos rojos', 'Agalychnis callidryas'), rana_dardo_azul=('rana', rana('azul'), 'Rana dardo azul', 'Dendrobates tinctorius'), rana_dardo_dorada=('rana', rana('oro'), 'Rana dardo dorada', 'Phyllobates terribilis'), rana_bermeja=('rana', rana('parda'), 'Rana bermeja', 'Rana temporaria'),
    ganso_blanco=('ganso', ganso_nuevo('blanco'), 'Ganso doméstico', 'Anser anser domesticus'), ganso_canada=('ganso', ganso_nuevo('canada'), 'Ganso de Canadá', 'Branta canadensis'), cisne_mudo=('ganso', ganso_nuevo('cisne'), 'Cisne mudo', 'Cygnus olor'),
    pato=('ganso', pato('macho'), 'Pato azulón', 'Anas platyrhynchos'), pata=('ganso', pato('hembra'), 'Pata azulona', 'Anas platyrhynchos'), patito=('ganso', pato('patito'), 'Patito', 'Anas platyrhynchos'),
    azulejo=('petirrojo', pajaro('azulejo'), 'Azulejo gorjicanelo', 'Sialia sialis'), mirlo=('petirrojo', pajaro('mirlo'), 'Mirlo común', 'Turdus merula'), canario=('petirrojo', pajaro('canario'), 'Canario', 'Serinus canaria'),
    vaca_frisona=('vaca', frisona, 'Vaca frisona', 'Bos taurus'), toro_angus=('vaca', angus, 'Toro angus', 'Bos taurus'), vaca_jersey=('vaca', jersey, 'Vaca jersey', 'Bos taurus'), ternero=('vaca', ternero, 'Ternero', 'Bos taurus'),
)


def hacer(id):
    de, f, nombre, cient = V[id]; import json; b = next(x for x in json.loads((SAL / 'catalogo.json').read_text()) if x['id'] == de); m = glb.leer(SAL / f'{de}.glb', 'todos'); r = f(m, (m.clips.get('jadear', m.clips['reposo']))[0])
    cr = dict(b['credito'], variante=True); ini = b['clips'][-1]; glb.guardar(r, SAL / f'{id}.glb', dict(credito=cr), inicio=ini); fi = ficha(id, r, nombre, cient, b['grupo'], b.get('una', ()), cr, ini)
    if b.get('eje') == 'alto': fi.update(eje='alto', medida=round(b['medida'] * dict(raton=.52).get(id, 1), 3))
    return fi, f"{id}: {(SAL / f'{id}.glb').stat().st_size / 1e6:.1f} MB"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    r = []
    with ProcessPoolExecutor(3) as ex:
        for fi, t in ex.map(hacer, sys.argv[1:] or list(V)): r.append(fi); print(t, flush=True)
    al_catalogo(r)
