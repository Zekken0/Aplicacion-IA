"""Pone huesos y animaciones a modelos que venian sin ellos.

chital y carnero: el esqueleto y los movimientos del uapiti, llevados a sus proporciones.
rata: esta sentada, asi que lleva un esqueleto y unos movimientos propios; para andar se pone a cuatro patas.
    python adaptar.py CARPETA_DE_ORIGINALES
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
import glb
from importar import SAL, UAPITI, F, credito, ficha, al_catalogo


def soldar(m):
    """Indices de vertices unicos por posicion y matriz de vecindad entre ellos."""
    v = np.concatenate([x['v'] for x in m.mallas]); o = np.cumsum([0] + [len(x['v']) for x in m.mallas]); f = np.concatenate([x['f'] + k for x, k in zip(m.mallas, o)])
    u, r = np.unique(np.round(v / np.ptp(v, 0).max() * 2e4).astype(int), axis=0, return_inverse=True); r = r.reshape(-1); f = r[f]; n = len(u); e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.r_[e, e[:, ::-1]]
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1; p = np.zeros((n, 3)); p[r] = v
    return p, r, A


def poner_pesos(m, W, r):
    """W: pesos por vertice unico [n, J]; se guardan los cuatro mayores."""
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); i = 0
    for x in m.mallas: q = r[i:i + len(x['v'])]; x['j'], x['w'] = k[q], w[q]; i += len(x['v'])


def suavizar(W, A, n):
    d = np.maximum(np.asarray(A.sum(1)), 1)
    for _ in range(n): W = .5 * W + .5 * (A @ W) / d
    return W


def patas(p, alto, y0=0):
    """Centro de cada pata (IT, DT, ID, DD) a una altura, con las cuatro separadas por cuadrantes."""
    q = p[np.abs(p[:, 1] - alto) < .012]; zm = (q[:, 2].min() + q[:, 2].max()) / 2; o = {}
    for z, a in ((q[:, 2] < zm, 'B'), (q[:, 2] >= zm, 'F')):
        c = q[z]; orden = np.sort(c[:, 0]); h = np.argmax(np.diff(orden)); xm = (orden[h] + orden[h + 1]) / 2
        for l, s in (('L', c[:, 0] > xm), ('R', c[:, 0] <= xm)): t = c[s]; o[l + a] = (t.min(0) + t.max(0)) / 2
    return o


HIJO = dict(RigPelvis='RigSpine1', RigSpine1='RigSpine2', RigSpine2='RigChest', RigChest='RigNeck1', RigNeck1='RigNeck2', RigNeck2='RigNeck3', RigNeck3='RigHead', RigHead='RigTongue3', RigTail1='RigTail2')
for l in 'LR':
    for a, b in (('Leg1', 'Leg2'), ('Leg2', 'Leg3'), ('Leg3', 'LegAnkle')): HIJO[f'Rig{l}B{a}'] = f'Rig{l}B{b}'; HIJO[f'Rig{l}F{a}'] = f'Rig{l}F{b}'
    HIJO[f'Rig{l}FLegCollarbone'] = f'Rig{l}FLeg1'


def bajar(m, L, meta):
    """Baja mas el cuello, solo cuando la cabeza ya baja, hasta que el hocico llegue a la altura `meta`. La cabeza no cambia de inclinacion."""
    N = [m.nombres.index(x) for x in ('RigNeck1', 'RigNeck2', 'RigHead')]; b = m.nombres.index('RigTongue3'); base = L.copy()
    def girar(a):
        for i, k in zip(N, (1, .6, -1.6)): L[:, i, :3, :3] = base[:, i, :3, :3] @ Rot.from_rotvec(np.radians(a * k)[:, None] * (m.G0[i, :3, :3].T @ [1, 0, 0])).as_matrix()
        return m.globales(L)[:, b, 1, 3]
    lo, hi = np.zeros(len(L)), np.full(len(L), 34.)
    for _ in range(9): a = (lo + hi) / 2; y = girar(a) > np.maximum(meta, .03); lo, hi = np.where(y, a, lo), np.where(y, hi, a)
    f = np.clip((m.G0[b, 1, 3] * .75 - meta) / (m.G0[b, 1, 3] * .4), 0, 1); girar(np.convolve(np.pad((lo + hi) / 2 * f, 7, 'edge'), np.ones(15) / 15, 'valid'))


def mover(m, base, k, tronco, cuello=False):
    """Pasa a m los clips de base: mismos giros con las medidas de m, y las patas sobre el mismo suelo. k: escala del tronco."""
    L0, N0 = base.locales(base.G0), m.locales(m.G0); piso = lambda M, G: np.array([min(M.piel(g, x)[:, 1].min() for x in M.mallas) for g in G[::3]])
    for c, G in base.clips.items():
        L = base.locales(G); H = L.copy(); H[..., :3, 3] = N0[:, :3, 3] + (L[..., :3, 3] - L0[:, :3, 3]) * k
        for i in range(tronco + 1): H[:, i, :3, 3] = L[:, i, :3, 3] * k
        if cuello and c == 'pastar': bajar(m, H, base.globales(L)[:, base.nombres.index(next(n for n in base.nombres if n.startswith('RigTongue3'))), 1, 3] * k)
        H = m.globales(H); y = piso(base, G) * k - piso(m, H); y = np.interp(np.arange(len(H)), np.arange(len(y)) * 3, y); n = 5; y = np.convolve(np.pad(y, n, 'wrap' if c in ('caminar', 'trotar', 'correr') else 'edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid') if len(y) > 12 else np.full(len(y), y.mean())
        H[..., 1, 3] += y[:, None]; m.clips[c] = H


def vestir(m, base, pos, rigidos=None, suave=5, propio=()):
    """Da a m el esqueleto de base con las articulaciones en pos {hueso: xyz} (sin el numero final del nombre).
    Los huesos de `propio` conservan la inclinacion del animal nuevo; solo se les corrige el giro hacia un lado."""
    corto = [n.rsplit('_', 1)[0] for n in base.nombres]; J = len(corto); P0 = base.G0[:, :3, 3]; id = {n: i for i, n in enumerate(corto)}
    k = pos['RigPelvis'][1] / P0[id['RigPelvis'], 1]; P = np.full((J, 3), np.nan); R = np.tile(np.eye(3), (J, 1, 1))
    for i, n in enumerate(corto):
        if n in pos: P[i] = pos[n]
    for i, n in enumerate(corto):
        h = HIJO.get(n); p = base.padre[i]
        if np.isnan(P[i, 0]): P[i] = P[p] + R[p] @ (P0[i] - P0[p]) * k if p >= 0 else 0
        if h:
            a, b = P0[id[h]] - P0[i], np.array(pos[h]) - P[i]; a = b * (0, 1, 1) if n in propio else a; a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); e = np.cross(a, b); s = np.linalg.norm(e)
            if s > 1e-6: R[i] = Rot.from_rotvec(e / s * np.arctan2(s, a @ b)).as_matrix()
        elif p >= 0: R[i] = R[p]
    m.nombres, m.padre = corto, list(base.padre); m.G0 = base.G0.copy(); m.G0[:, :3, :3] = R @ base.G0[:, :3, :3]; m.G0[:, :3, 3] = P
    # Pesos: se deforma el uapiti hasta el animal nuevo y cada punto copia a sus vecinos.
    T = np.tile(np.eye(4), (J, 1, 1)); T[:, :3, :3] = R * k; T[:, :3, 3] = P - np.einsum('jab,jb->ja', T[:, :3, :3], P0); q, w = [], []
    for x in base.mallas:
        if x['mat']['nombre'] in ('Chifre', 'material'): continue
        q.append(sum(np.einsum('nij,nj->ni', T[x['j'][:, c]], np.c_[x['v'], np.ones(len(x['v']))]) * x['w'][:, c:c+1] for c in range(4))[:, :3]); z = np.zeros((len(x['v']), J))
        for c in range(4): np.add.at(z, (np.arange(len(z)), x['j'][:, c]), x['w'][:, c])
        w.append(z)
    q, w = np.concatenate(q), np.concatenate(w); p, r, A = soldar(m); d, i = cKDTree(q).query(p, 6); d = 1 / (d + .004) ** 2; W = suavizar((w[i] * (d / d.sum(1, keepdims=True))[..., None]).sum(1), A, suave)
    if rigidos is not None: s = suavizar(rigidos(p, A).astype(float)[:, None], A, 2); W = W * (1 - s); W[:, id['RigHead']] += s[:, 0]
    poner_pesos(m, W, r); m.clips = {}; mover(m, base, k, id['RigPelvis'], 'RigTongue3' in id); return m


def chital(o):
    m = glb.leer(f'{o}/chital.glb', C=np.array([[1, 0, 0, 0], [0, 1, 0, .4753], [0, 0, 1, 0], [0, 0, 0, 1.]])); p = soldar(m)[0]; h, f, g = patas(p, .30), patas(p, .055), patas(p, .235); c = .02; q = {}
    for l, s in (('L', 1), ('R', -1)):
        b, r = h[l + 'B'], f[l + 'B']; q[f'Rig{l}BLeg1'] = (c + s * .055, .60, -.33); q[f'Rig{l}BLeg2'] = (b[0] + s * .005, .455, -.265 + (b[2] + .40) * .5); q[f'Rig{l}BLeg3'] = tuple(b); q[f'Rig{l}BLegAnkle'] = tuple(r)
        b, r = g[l + 'F'], f[l + 'F']; q[f'Rig{l}FLegCollarbone'] = (c + s * .035, .63, .04); q[f'Rig{l}FLeg1'] = (c + s * .07, .53, .115); q[f'Rig{l}FLeg2'] = (b[0], .43, .035); q[f'Rig{l}FLeg3'] = tuple(b); q[f'Rig{l}FLegAnkle'] = tuple(r)
    q.update(RigPelvis=(c, .625, -.34), RigSpine1=(c, .64, -.25), RigSpine2=(c, .635, -.12), RigChest=(c, .62, 0), RigNeck1=(c, .56, .15), RigNeck2=(c, .64, .215), RigNeck3=(c - .002, .72, .255), RigHead=(c - .005, .80, .29), RigJaw1=(c - .02, .765, .315), RigTongue3=(-.115, .715, .425), RigLEar1=(.055, .845, .275), RigREar1=(-.05, .85, .315), RigTail1=(c, .645, -.425), RigTail2=(c, .56, -.455))
    return m, q, None, 1.35, dict(nombre='Chital hembra', cient='Axis axis')


def carnero(o):
    m = glb.leer(f'{o}/carnero.glb'); p = soldar(m)[0]; h, f, g = patas(p, .20), patas(p, .07), patas(p, .165); c = 0; q = {}
    for l, s in (('L', 1), ('R', -1)):
        b, r = h[l + 'B'], f[l + 'B']; q[f'Rig{l}BLeg1'] = (c + s * .075, .50, -.34); q[f'Rig{l}BLeg2'] = (b[0] * .8 + s * .02, .33, -.27 + (b[2] + .38) * .4); q[f'Rig{l}BLeg3'] = tuple(b); q[f'Rig{l}BLegAnkle'] = tuple(r)
        b, r = g[l + 'F'], f[l + 'F']; q[f'Rig{l}FLegCollarbone'] = (c + s * .05, .56, .20); q[f'Rig{l}FLeg1'] = (c + s * .08, .43, .29); q[f'Rig{l}FLeg2'] = (b[0] * .9 + s * .01, .31, .21); q[f'Rig{l}FLeg3'] = tuple(b); q[f'Rig{l}FLegAnkle'] = tuple(r)
    q.update(RigPelvis=(c, .53, -.35), RigSpine1=(c, .55, -.25), RigSpine2=(c, .55, -.10), RigChest=(c, .54, .06), RigNeck1=(c, .52, .24), RigNeck2=(c - .005, .59, .31), RigNeck3=(c - .01, .65, .36), RigHead=(-.02, .70, .385), RigJaw1=(-.04, .66, .40), RigTongue3=(-.095, .61, .485), RigLEar1=(.05, .71, .39), RigREar1=(-.10, .71, .42), RigTail1=(c, .55, -.45), RigTail2=(c, .42, -.47))
    def cuernos(p, A):
        # Todo lo que queda en la caja de la cara y los cuernos va con la cabeza.
        a = (p[:, 1] > .60) & (p[:, 2] > .20) & (p[:, 0] > .02) & (np.hypot(p[:, 2] - .305, p[:, 1] - .725) < .115); b = (p[:, 1] > .575) & (p[:, 2] > .36) & (p[:, 0] < .06); n, k = connected_components(A, False); s = np.bincount(k, minlength=n); return b | a & (p[:, 1] > .70) | a & (s[k] < len(p) * .3)
    return m, q, cuernos, 1.3, dict(nombre='Carnero', cient='Ovis aries')


def rata(o):
    """Mira hacia -X y la cola le rodea el cuerpo. Se gira para que mire hacia +Z y se centra."""
    C = np.array([[0, 0, 1, .24], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1.]]); m = glb.leer(f'{o}/rata.glb', C=C); p, r, A = soldar(m)
    # Linea central de la cola, desde la grupa hasta la punta.
    cola = [(.03, .05, -.44)]; t = p[(p[:, 1] < .115) & (p[:, 0] > .23)]
    for z in np.linspace(-.40, .47, 9):
        c = t[np.abs(t[:, 2] - z) < .03]
        if len(c): c = c[c[:, 0] > c[:, 0].max() - .10]; cola.append(tuple((c.min(0) + c.max(0)) / 2))
    H = [('raiz', None, (0, 0, -.2)), ('cadera', 'raiz', (0, .16, -.27)), ('lomo', 'cadera', (0, .33, -.27)), ('pecho', 'lomo', (0, .47, -.15)), ('cuello', 'pecho', (0, .60, -.05)), ('cabeza', 'cuello', (0, .69, .03)), ('hocico', 'cabeza', (0, .70, .27))]
    for l, s in (('_i', 1), ('_d', -1)): H += [('brazo' + l, 'pecho', (s * .085, .42, 0)), ('codo' + l, 'brazo' + l, (.105 if s > 0 else -.085, .36, 0)), ('mano' + l, 'codo' + l, (.115 if s > 0 else -.068, .29, .045)), ('oreja' + l, 'cabeza', (s * .10, .73, .05)), ('muslo' + l, 'cadera', (s * .13, .20, -.17)), ('pie' + l, 'raiz', (s * .15, .035, -.17))]
    H += [(f'cola{i}', f'cola{i-1}' if i else 'raiz', c) for i, c in enumerate(cola)]
    nm = [h[0] for h in H]; id = {n: i for i, n in enumerate(nm)}; m.nombres, m.padre = nm, [id[h[1]] if h[1] else -1 for h in H]; P = np.array([h[2] for h in H], float); m.G0 = np.tile(np.eye(4), (len(H), 1, 1)); m.G0[:, :3, 3] = P
    # Segmento y grosor de cada hueso: el peso cae con la distancia medida en grosores.
    fin = dict(raiz=None, cadera='lomo', lomo='pecho', pecho='cuello', cuello='cabeza', cabeza='hocico'); g = dict(cadera=.17, lomo=.17, pecho=.13, cuello=.10, cabeza=.10, hocico=.05); E = P.copy(); gr = np.full(len(H), .05)
    for i, n in enumerate(nm):
        b = n.split('_')[0]; l = n[len(b):]; gr[i] = g.get(b, dict(brazo=.045, codo=.035, mano=.03, oreja=.05, muslo=.12, pie=.04).get(b, .035))
        if fin.get(b): E[i] = P[id[fin[b]]]
        elif b == 'hocico': E[i] = P[i] + (0, .02, .11)
        elif b in ('brazo', 'codo'): E[i] = P[id[dict(brazo='codo', codo='mano')[b] + l]]
        elif b == 'mano': E[i] = P[i] + (0, -.06, .02)
        elif b == 'oreja': E[i] = P[i] + ((.05 if l == '_i' else -.05), .10, .0)
        elif b == 'pie': E[i] = P[i] + (0, 0, .13)
        elif b == 'muslo': E[i] = P[i] + (0, -.05, .05)
        elif b.startswith('cola') and i + 1 < len(nm): E[i] = P[i + 1]
        elif b.startswith('cola'): E[i] = P[i] + (P[i] - P[i - 1])
    d = E - P; f = np.clip(((p[:, None] - P) * d).sum(2) / np.maximum((d ** 2).sum(1), 1e-9), 0, 1); D = np.linalg.norm(p[:, None] - P - f[..., None] * d, axis=2) / gr; W = 1 / np.maximum(D, .15) ** 5; W[:, 0] = 0
    encola = (p[:, 1] < .115) & (p[:, 0] > .21) & ((p[:, 0] > .33) | (p[:, 2] < -.28)); q = np.array([n.startswith('cola') for n in nm]); W[np.ix_(encola, ~q)] = 0; W[np.ix_(~encola & ((p[:, 1] > .13) | (p[:, 2] > -.28)), q)] = 0; mano = (p[:, 1] < .36) & (p[:, 2] > .0) & (p[:, 1] > .14); W[np.ix_(~(mano | (p[:, 2] > -.06) & (p[:, 1] < .5)), [n.startswith(('codo', 'mano')) for n in nm])] = 0
    # Manos y pies: cada uno es solo de su propio lado, para que los dedos no se estiren hacia la otra mano ni hacia la barriga.
    W /= W.sum(1, keepdims=True)
    for l, s in (('_i', 1), ('_d', -1)):
        i = np.flatnonzero((p[:, 1] < .335) & (p[:, 1] > .17) & (p[:, 2] > 0) & (p[:, 0] * s > .015)); f = np.clip((P[id['mano' + l], 1] + .02 - p[i, 1]) / .035, 0, 1); W[i] = 0; W[i, id['mano' + l]] = f; W[i, id['codo' + l]] = 1 - f
        i = np.flatnonzero((p[:, 1] < .075) & (p[:, 2] > -.215) & (p[:, 0] * s > .065) & (p[:, 0] * s < .262)); W[i] = 0; W[i, id['pie' + l]] = 1
    W = suavizar(W, A, 4); poner_pesos(m, W, r)
    F0 = glb.FPS
    def clip(seg, f):
        n = int(seg * F0) + 1; t = np.linspace(0, 1, n); L = np.tile(m.locales(m.G0), (n, 1, 1, 1)); g = {}; esc = {}; f(t, g, esc)
        for h, (x, y, z) in g.items():
            for k in ([h] if h in id else [h + '_i', h + '_d']): s = -1 if k.endswith('_d') and h not in id else 1; L[:, id[k], :3, :3] = Rot.from_euler('YXZ', np.stack([s * y + 0 * t, x + 0 * t, s * z + 0 * t], 1), degrees=True).as_matrix()
        for h, s in esc.items(): L[:, id[h], :3, :3] *= s[:, None, None]
        return m.globales(L)
    S = lambda t, k, f=0: np.sin(2 * np.pi * (k * t + f)); bulto = lambda t, a, b: np.clip(np.minimum((t - a) / .08, (b - t) / .08), 0, 1) ** 2 * (3 - 2 * np.clip(np.minimum((t - a) / .08, (b - t) / .08), 0, 1))
    def cola_(t, g, a, k):
        for i in range(2, len(cola)): g[f'cola{i}'] = (0, a * S(t, k, -i * .11), 0)
    def respira(t, esc, k): esc['pecho'] = 1 + .018 * S(t, k); esc['cuello'] = 1 / esc['pecho']
    def reposo(t, g, esc): respira(t, esc, 6); g['hocico'] = (2.5 * S(t, 24) * bulto(t, .1, .7), 0, 0); g['cabeza'] = (2 * S(t, 2), 3 * S(t, 1), 0); g['oreja'] = (0, 8 * S(t, 3) * bulto(t, .4, .7), 0); g['mano'] = (4 * S(t, 3), 0, 0); cola_(t, g, 3, 1)
    def olfatear(t, g, esc): b = bulto(t, .05, .95); respira(t, esc, 8); g['lomo'] = (6 * b, 0, 0); g['cuello'] = (-14 * b + 4 * S(t, 3) * b, 14 * S(t, 1) * b, 0); g['cabeza'] = (-10 * b + 3 * S(t, 6) * b, 10 * S(t, 1) * b, 0); g['hocico'] = (4 * S(t, 30) * b, 0, 0); g['oreja'] = (0, -10 * b, 0); cola_(t, g, 4, 1)
    def asearse(t, g, esc): b = bulto(t, .04, .96); s = S(t, 9) * b; respira(t, esc, 6); g['brazo'] = (-38 * b + 8 * s, 0, -8 * b); g['codo'] = (-72 * b + 12 * s, 0, 0); g['mano'] = (-10 * b + 10 * s, 0, 0); g['lomo'] = (5 * b, 0, 0); g['cuello'] = (14 * b, 0, 0); g['cabeza'] = (20 * b + 5 * s, 6 * S(t, 3) * b, 8 * S(t, 3) * b); cola_(t, g, 3, 1)
    def mirar(t, g, esc): b = bulto(t, .06, .45) - bulto(t, .52, .92); respira(t, esc, 5); g['cuello'] = (0, 18 * b, 0); g['cabeza'] = (-4 * abs(b), 30 * b, 0); g['lomo'] = (0, 5 * b, 0); g['oreja'] = (0, 10 * S(t, 4), 0); cola_(t, g, 5, 1)
    m.clips = dict(mirar=clip(5, mirar), olfatear=clip(5, olfatear), asearse=clip(4, asearse), quieta=andar(m, id, P, cola, 4, 0, 0), reposo=clip(6, reposo), correr=andar(m, id, P, cola, .40, .30, 1), caminar=andar(m, id, P, cola, .67, .19, 1)); return m


def andar(m, id, P, cola, seg, paso, mov):
    """A cuatro patas: el tronco se inclina, las manos y los pies siguen un ciclo sobre el suelo y la cola queda atras.
    paso: largo del paso (en unidades del original). mov: 0 parada, 1 andando."""
    n = max(int(seg * glb.FPS), 8) + 1; t = np.linspace(0, 1, n); J = len(m.nombres); L0 = m.locales(m.G0); G = np.tile(m.G0, (n, 1, 1, 1)); rx = lambda a: Rot.from_euler('x', np.broadcast_to(a, (n,))[:, None], degrees=True).as_matrix(); ry = lambda a: Rot.from_euler('y', np.broadcast_to(a, (n,))[:, None], degrees=True).as_matrix(); S = lambda k, f=0: np.sin(2 * np.pi * (k * t + f)); corre = paso > .15
    # Inclinacion total de cada tramo del tronco (0 = sentada) y vaiven. Al correr, el lomo se encoge y se estira en cada salto.
    enc = S(1, .06) if corre else 0 * t      # 1 encogida (pies delante), -1 estirada
    incl = dict(cadera=50 - 10 * enc, lomo=44 + 4 * enc, pecho=66 + 12 * enc, cuello=50 + 6 * enc, cabeza=20 + 0 * t, hocico=20 + (0 if mov else 2.5) * S(20)); bal = 0 if corre else 2 * mov; giro = mov * (1 if corre else 6); est = 1.14 - .05 * enc
    base = dict(cadera=np.stack([0 * t + mov * (0 if corre else .010) * S(1, .25), .212 + (.030 * S(1, .80) if corre else mov * .007 * S(2, .1) + (1 - mov) * .003 * S(2)), -.27 + .02 * enc], 1)); D = {}
    for h, pa in (('cadera', None), ('lomo', 'cadera'), ('pecho', 'lomo'), ('cuello', 'pecho'), ('cabeza', 'cuello'), ('hocico', 'cabeza')):
        i = id[h]; fase = dict(cadera=0, lomo=-.05, pecho=-.12, cuello=-.2, cabeza=-.25, hocico=-.25)[h]; lado = dict(cadera=1, lomo=.3, pecho=-.7, cuello=-.35, cabeza=0, hocico=0)[h]; e = est if h in ('lomo', 'pecho') else 1.
        D[h] = ry(giro * lado * S(1, fase) + (1 - mov) * (h == 'cabeza') * 8 * S(1)) @ rx(incl[h] + bal * S(2, fase) * (h not in ('hocico', 'cabeza'))); c = base['cadera'] if pa is None else G[:, id[pa], :3, 3] + np.einsum('nab,b->na', G[:, id[pa], :3, :3], P[i] - P[id[pa]]) * np.reshape(e, (-1, 1)); G[:, i, :3, :3] = D[h]; G[:, i, :3, 3] = c
    for o in ('oreja_i', 'oreja_d'): i = id[o]; G[:, i, :3, :3] = D['cabeza']; G[:, i, :3, 3] = G[:, id['cabeza'], :3, 3] + np.einsum('nab,b->na', D['cabeza'], P[i] - P[id['cabeza']])
    def ciclo(f):
        """Posicion del paso (-.5 a .5) y altura: apoyo hacia atras, vuelo hacia delante."""
        q = (t + f) % 1; ap = .36 if corre else .62; v = np.clip((q - ap) / (1 - ap), 0, 1); s = v * v * (3 - 2 * v); return np.where(q < ap, .5 - q / ap, -.5 + s) * mov, np.sin(np.pi * v ** .8) * mov
    # Andando: cada mano sigue al pie de su lado. Corriendo: salto, con los dos pies casi juntos y despues las dos manos.
    for l, s, fi, fd in (('_i', 1, .72, .16), ('_d', -1, .66, .27)) if corre else (('_i', 1, 0, .78), ('_d', -1, .5, .28)):
        z, a = ciclo(fi); pie, mus = id['pie' + l], id['muslo' + l]; ang = 12 * a + 55 * np.clip(-z - .25, 0, 1) * (1 - .5 * a); G[:, pie, :3, 3] = np.stack([s * .125 + 0 * t, P[pie, 1] + a * (.060 if corre else .035) + .13 * np.sin(np.radians(ang)), -.275 + z * paso], 1); G[:, pie, :3, :3] = rx(ang)
        ca = G[:, id['cadera'], :3, 3] + np.einsum('nab,b->na', D['cadera'], (P[mus] - P[id['cadera']]) * (.86, 1, 1)); G[:, mus, :3, 3] = ca * .6 + (G[:, pie, :3, 3] + (0, .165, -.03)) * .4; G[:, mus, :3, :3] = rx(20 - 110 * z * paso)
        # Brazo: dos tramos resueltos hasta la muneca; la palma queda plana.
        z, a = ciclo(fd); br, co, ma = id['brazo' + l], id['codo' + l], id['mano' + l]; hom = G[:, id['pecho'], :3, 3] + np.einsum('nab,b->na', D['pecho'], P[br] - P[id['pecho']]); hom += (0, .02, .055); hom[:, 1] = np.maximum(hom[:, 1], .185); mu = np.stack([s * .07 + 0 * t, .034 + a * (.075 if corre else .045), (.125 if mov else .135) + z * paso * .85], 1); v = mu - hom; d = np.linalg.norm(v, axis=1); l1, l2 = np.linalg.norm(P[co] - P[br]), np.linalg.norm(P[ma] - P[co]); e = np.maximum(1, d / (l1 + l2) * 1.02); A1, A2 = l1 * e, l2 * e; x = (A1 ** 2 - A2 ** 2 + d ** 2) / (2 * d); h = np.sqrt(np.maximum(A1 ** 2 - x ** 2, 0)); u = v / d[:, None]; w = np.cross(u, [1., 0, 0]); w *= np.sign(-w[:, 2:]); w /= np.linalg.norm(w, axis=1, keepdims=True); cod = hom + u * x[:, None] + w * h[:, None]
        for i, a0, b0, r0 in ((br, hom, cod, P[co] - P[br]), (co, cod, mu, P[ma] - P[co])): G[:, i, :3, 3] = a0; G[:, i, :3, :3] = np.stack([Rot.align_vectors(q[None], r0[None])[0].as_matrix() for q in b0 - a0])
        G[:, ma, :3, 3] = mu; G[:, ma, :3, :3] = rx(-72 + 45 * a)
    # Cola: tramos rectos hacia atras, a ras del suelo, con una onda.
    c = G[:, id['cadera'], :3, 3] + np.einsum('nab,b->na', D['cadera'], np.array([0, -.075, -.13])); N = len(cola)
    for q in range(N):
        i = id[f'cola{q}']; b = P[i + 0]; r0 = P[id[f'cola{q+1}']] - b if q + 1 < N else b - P[id[f'cola{q-1}']]; la = np.linalg.norm(r0); al = np.interp(q, [0, 1, 2, 4], [-28, -26, -10, 0]); an = np.radians((6 if mov else 3) * (1 + q * .35) * S(1, -q * .10)) ; el = np.radians(al + 0 * t); el = np.where((c[:, 1] + la * np.sin(el)) < .022, np.arcsin(np.clip((.022 - c[:, 1]) / la, -1, 1)), el); d = np.stack([np.sin(an) * np.cos(el), np.sin(el), -np.cos(an) * np.cos(el)], 1)
        # Giro sin torsion acumulada: el lomo de la cola sigue mirando arriba.
        def marco(z_): x_ = np.cross([0, 1., 0], z_); x_ /= np.linalg.norm(x_, axis=-1, keepdims=True); return np.stack([x_, np.cross(z_, x_), z_], -1)
        G[:, i, :3, :3] = marco(d) @ marco((r0 / la)[None])[0].T; G[:, i, :3, 3] = c; c = c + d * la
    v = np.array([np.sort(np.concatenate([m.piel(g, x)[:, 1] for x in m.mallas]))[40] for g in G[::2]]); G[..., 1, 3] -= np.median(v) - .004
    return G


def hacer(o, id):
    if id == 'rata':
        m = rata(o); e = .19; m.G0[:, :3, 3] *= e
        for x in m.mallas: x['v'] = x['v'] * e; x['mat'].update(met=0, rug=.8, mr=None)
        for G in m.clips.values(): G[..., :3, 3] *= e
        cr = credito(f'{o}/rata.glb'); glb.guardar(m, SAL / 'rata.glb', dict(credito=cr), inicio='caminar'); return dict(ficha('rata', m, 'Rata parda', 'Rattus norvegicus', 'Mamíferos', cred=cr), medida=.16, eje='alto')
    base = glb.leer(f'{o}/uapiti.glb', {k: v for k, v in UAPITI.items()}, quieto=F['uapiti']['quieto'].split()); m, q, rig, e, d = dict(chital=chital, carnero=carnero)[id](o); vestir(m, base, q, rig, propio=('RigNeck1', 'RigNeck2', 'RigNeck3', 'RigHead') if id == 'chital' else ())
    D = np.diag([e, e, e, 1.]); m.G0[:, :3, 3] *= e
    for x in m.mallas: x['v'] = x['v'] * e; x['mat'].update(met=0, rug=.85, mr=None)
    for c, G in m.clips.items(): G[..., :3, 3] *= e
    cr = credito(f'{o}/{id}.glb'); cr['ademas'] = [dict(credito(f'{o}/uapiti.glb'), parte='esqueleto y animaciones')]; glb.guardar(m, SAL / f'{id}.glb', dict(credito=cr), inicio='caminar')
    return ficha(id, m, d['nombre'], d['cient'], 'Mamíferos', F['uapiti']['una'].split(), cr)


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(2) as ex: ids = sys.argv[2:] or ['chital', 'carnero', 'rata']; al_catalogo(list(ex.map(hacer, [sys.argv[1]] * len(ids), ids)))
