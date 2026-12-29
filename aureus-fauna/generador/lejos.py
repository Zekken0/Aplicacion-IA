"""Version minima de cada animal para cuando esta lejos: modelos/lejos[/anime]/<id>.glb

    python lejos.py [realista|anime] [ids]

Una sola malla de unos 800 triangulos, sin texturas (el color va en los vertices), un material y pocos huesos.
Tiene los mismos movimientos, con la misma duracion, para poder cambiar de una version a otra a mitad de un paso.
Se ejecuta al final, cuando los modelos completos ya estan en modelos/.
"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
import glb
from importar import SAL

CARAS, HUESOS, CELDAS = 800, 24, 110
# Las aves que pliegan las alas y estiran el cuello necesitan mas huesos.
MAS = dict.fromkeys(('ganso', 'ganso_blanco', 'ganso_canada', 'cisne_mudo', 'pato', 'pata', 'patito'), 40)


def lineal(x): return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)


def muestras(m, n, azar):
    """Puntos repartidos por la superficie visible, con su color lineal y sus pesos."""
    P, C, W = [], [], []; M = [x for x in m.mallas if not x['mat']['nombre'].startswith(('linea', 'ojo'))]
    areas = [np.linalg.norm(np.cross(x['v'][x['f'][:, 1]] - x['v'][x['f'][:, 0]], x['v'][x['f'][:, 2]] - x['v'][x['f'][:, 0]]), axis=1) for x in M]; total = sum(a.sum() for a in areas)
    for x, a in zip(M, areas):
        k = max(50, int(n * a.sum() / total)); f = x['f'][azar.choice(len(a), k, p=a / a.sum())]; b = azar.dirichlet((1, 1, 1), k); mz = lambda y: (y[f] * b[..., None]).sum(1); t = x['mat']; c = np.tile(np.array(t['color'][:4], float), (k, 1))
        if t['base'] is not None:
            im = np.asarray(t['base'].convert('RGBA'), float) / 255; h, w = im.shape[:2]; uv = mz(x['uv']) % 1; q = im[(uv[:, 1] * h).astype(int) % h, (uv[:, 0] * w).astype(int) % w]; c[:, :3] *= lineal(q[:, :3]); c[:, 3] *= q[:, 3]
        if 'c' in x: c *= mz(x['c'])
        si = c[:, 3] > .5 if t['alfa'] != 'OPAQUE' else np.ones(k, bool)
        w = np.zeros((k, len(m.nombres)))
        for e in range(3):
            for d in range(4): np.add.at(w, (np.arange(k), x['j'][f[:, e], d]), x['w'][f[:, e], d] * b[:, e])
        P.append(mz(x['v'])[si]); C.append(c[si, :3]); W.append(w[si])
    return np.concatenate(P), np.concatenate(C), np.concatenate(W)


def red(V):
    """Superficie donde V cambia de signo (surface nets): un vertice por celda y dos triangulos por arista cortada."""
    D = V > 0; esq = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]; N = np.array(V.shape) - 1; corte = lambda M, o: M[o[0]:o[0] + N[0], o[1]:o[1] + N[1], o[2]:o[2] + N[2]]
    q = sum(corte(D, o).astype(int) for o in esq); act = (q > 0) & (q < 8); n = np.full(N, -1); n[act] = np.arange(act.sum()); I = np.argwhere(act); suma = np.zeros((len(I), 3)); cuantos = np.zeros(len(I))
    for o in esq:
        for e in range(3):
            if o[e]: continue
            r = list(o); r[e] = 1; a, b = corte(V, o)[act], corte(V, r)[act]; k = (a > 0) != (b > 0); x = np.tile(np.array(o, float), (k.sum(), 1)); x[:, e] = a[k] / (a[k] - b[k]); suma[k] += x; cuantos[k] += 1
    f = []
    for e in range(3):
        u, w = [k for k in range(3) if k != e]; s0 = [slice(1, -1)] * 3; s0[e] = slice(0, -1); s1 = list(s0); s1[e] = slice(1, None); a, b = D[tuple(s0)], D[tuple(s1)]; I0 = np.argwhere(a != b); dentro = a[a != b]; I0 = I0 + np.where(np.arange(3) == e, 0, 1); U, W = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[w]
        c = np.stack([n[tuple((I0 - d).T)] for d in (U + W, W, 0 * U, U)], 1); giro = dentro ^ (e == 1); c = np.where(giro[:, None], c, c[:, ::-1]); f += [c[:, [0, 1, 2]], c[:, [0, 2, 3]]]
    return I + suma / cuantos[:, None], np.concatenate(f)


def malla(P, caras):
    """Superficie cerrada que envuelve los puntos, simplificada."""
    import meshoptimizer as mo
    lo = P.min(0); h = np.ptp(P, 0).max() / CELDAS; N = np.ceil(np.ptp(P, 0) / h).astype(int) + 9; V = np.zeros(N, np.float32); i = np.round((P - lo) / h).astype(int) + 4; V[tuple(i.T)] = 1
    v, f = red(gaussian_filter(V, .85) - .16); v = (lo + (v - 4) * h).astype(np.float32)
    if (np.cross(v[f[:, 0]], v[f[:, 1]]) * v[f[:, 2]]).sum() < 0: f = f[:, ::-1]
    # Las paredes de dentro no se ven nunca: fuera los trozos sueltos encerrados en otro.
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    a = np.r_[f[:, :2], f[:, 1:]]; k, l = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (len(v),) * 2), False); vol = np.bincount(l[f[:, 0]], (np.cross(v[f[:, 0]], v[f[:, 1]]) * v[f[:, 2]]).sum(1), k); f = f[vol[l[f[:, 0]]] > max(vol.max() * 2e-4, 0)]
    f = np.ascontiguousarray(f.astype(np.uint32)); v = np.ascontiguousarray(v); s = np.zeros(f.size, np.uint32); n = mo.simplify(s, f.reshape(-1), v, target_index_count=caras * 3, target_error=1.); f = s[:n].reshape(-1, 3).astype(np.int64); u, r = np.unique(f, return_inverse=True)
    return v[u].astype(float), r.reshape(-1, 3), h


def podar(m, v, w, tope):
    """Quita, de uno en uno, los huesos que menos cambian la figura; sus puntos pasan al hueso padre."""
    G = np.concatenate([g[np.linspace(0, len(g) - 1, 5).astype(int)] for g in m.clips.values()]); K = G @ np.linalg.inv(m.G0); X = np.einsum('fjab,nb->fjna', K, np.c_[v, np.ones(len(v))])[..., :3]; w = w.copy(); vivos = list(range(len(m.nombres))); padre = list(m.padre)
    def coste(i):
        p = padre[i]
        if p < 0: return np.inf
        return float((w[:, i] * np.linalg.norm(X[:, i] - X[:, p], axis=-1)).sum(1).max())
    c = {i: coste(i) for i in vivos}
    while len(vivos) > 1:
        i = min(vivos, key=c.get)
        if c[i] == np.inf or len(vivos) <= tope and c[i] > 1e-6: break
        p = padre[i]; w[:, p] += w[:, i]; w[:, i] = 0; vivos.remove(i)
        for k in vivos:
            if padre[k] == i: padre[k] = p; c[k] = coste(k)
        c[p] = coste(p)
    n = {o: k for k, o in enumerate(vivos)}; m.nombres = [m.nombres[i] for i in vivos]; m.G0 = m.G0[vivos]; m.clips = {k: g[:, vivos] for k, g in m.clips.items()}; m.padre = [n[padre[i]] if padre[i] >= 0 else -1 for i in vivos]
    return w[:, vivos]


def abrir_patas(m, G=14):
    """El gato tiene las patas muy juntas: se le separan mientras se hace la envoltura, para que no se peguen."""
    from scipy.spatial.transform import Rotation as Rot
    H = m.G0.copy()
    for i, n in enumerate(m.nombres):
        if not n.startswith(('Bone_011', 'Bone_023', 'Bone_015', 'Bone_019')): continue
        o = m.G0[i, :3, 3]; R = np.eye(4); R[:3, :3] = Rot.from_euler('z', G * np.sign(o[0]), degrees=True).as_matrix(); R[:3, 3] = o - R[:3, :3] @ o
        for k in range(len(H)):
            p = k
            while p >= 0 and p != i: p = m.padre[p]
            if p == i: H[k] = R @ m.G0[k]
    for x in m.mallas: v = m.piel(H, x); x['n'] = m.piel(H, dict(x, v=x['v'] + x['n'] * 1e-4)) - v; x['v'] = v
    m.G0 = H


def abrir_alas(m, id):
    """Pone el modelo con las alas abiertas y las patas fuera, para que la envoltura no las pegue al cuerpo."""
    r = glb.leer(SAL / f'{id}.glb', {}); H = r.G0[[r.nombres.index(n) for n in m.nombres]]
    if id in ('cisne_mudo', 'pato', 'pata', 'patito'):      # su postura base tiene las alas plegadas: se le abren como al ganso
        g = glb.leer(SAL / 'ganso.glb', {}); Lg = g.locales(g.G0); L = m.locales(H)
        for k, n in enumerate(m.nombres):
            if n.startswith(('Arm', 'Wing')): L[k, :3, :3] = Lg[g.nombres.index(n), :3, :3]
        H = m.globales(L)
    for x in m.mallas:
        v = m.piel(H, x); x['n'] = m.piel(H, dict(x, v=x['v'] + x['n'] * 1e-4)) - v; x['v'] = v
    m.G0 = H


def hacer(a):
    id, anime = a; sub = 'anime/' if anime else ''; ruta = SAL / f'{sub}{id}.glb'; cat = next(x for x in json.loads((SAL / 'catalogo.json').read_text()) if x['id'] == id); m = glb.leer(ruta, 'todos')
    if id in MAS and (anime or id in ('cisne_mudo', 'pato', 'pata', 'patito')): abrir_alas(m, id)
    if id.startswith('gat'): abrir_patas(m)
    P, C, W = muestras(m, 160000, np.random.default_rng(3)); v, f, h = malla(P, CARAS); t = cKDTree(P); d, i = t.query(v, 40)
    # Cada vertice baja hasta la superficie de verdad: la envoltura engorda las alas, las aletas y las patas finas.
    q = np.exp(-(d / h) ** 2 / 2) + 1e-9; q /= q.sum(1, keepdims=True); cerca = (P[i] * q[..., None]).sum(1); w = (W[i] * q[..., None]).sum(1); g = v + (cerca - v) * .75
    zona = t.query(v, 260)[1]; c = C[zona].mean(1); c = c * .6 + (C[i] * q[..., None]).sum(1) * .4
    n = np.zeros_like(v); e = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, k], e) for k in range(3)]
    huesos = len(m.nombres); w = podar(m, g, w, MAS.get(id, HUESOS)); o = np.argsort(-w, 1)[:, :4]
    if o.shape[1] < 4: o = np.pad(o, ((0, 0), (0, 4 - o.shape[1]))); ww = np.take_along_axis(w, o, 1); ww[:, w.shape[1]:] = 0
    else: ww = np.take_along_axis(w, o, 1)
    ww[ww < .04] = 0; ww /= ww.sum(1, keepdims=True)
    m.mallas = [dict(nombre='Cuerpo', v=g, n=n, uv=np.zeros((len(g), 2)), j=o, w=ww, f=f, c=np.c_[c, np.ones(len(c))], mat=dict(nombre='lejos_anime' if anime else 'lejos', base=None, normal=None, mr=None, emi=None, color=[1] * 4, rug=.85, met=0, alfa='OPAQUE', corte=.5, doble=False))]
    s = SAL / 'lejos' / f'{sub}{id}.glb'; s.parent.mkdir(parents=True, exist_ok=True); glb.guardar(m, s, dict(credito=cat['credito']) if 'credito' in cat else None, 64, cat['clips'][-1], 4, True)
    return f"{sub}{id}: {len(f)} triangulos, {huesos} -> {len(m.nombres)} huesos, {ruta.stat().st_size / 1e3:.0f} -> {s.stat().st_size / 1e3:.0f} KB"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    a = sys.argv[1:]; est = [a.pop(0)] if a and a[0] in ('realista', 'anime') else ['realista', 'anime']; ids = a or [x['id'] for x in json.loads((SAL / 'catalogo.json').read_text())]
    with ProcessPoolExecutor(4) as ex:
        for t in ex.map(hacer, [(i, e == 'anime') for e in est for i in ids]): print(t, flush=True)
