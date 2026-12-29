"""Lleva los movimientos de un cuadrupedo a otro con distinto esqueleto y proporciones.

Cada esqueleto se describe por papeles: col (de la cadera al pecho), cue (cuello), cab, cola, orejas y cuatro patas
(DI, DD, TI, TD: hombro o cadera, codo o rodilla, muneca o corvejon, menudillo). El giro de cada hueso respecto a su
postura de pie pasa de uno a otro, y despues cada pie se lleva a donde pisaba el original, a escala.
"""
import numpy as np
from scipy.spatial.transform import Rotation as Rot
import glb

UAPITI = dict(col=['RigPelvis', 'RigSpine1', 'RigSpine2', 'RigChest'], cue=['RigNeck1', 'RigNeck2', 'RigNeck3'], cab='RigHead', man='RigJaw1', cola=['RigTail1', 'RigTail2'], ore=['RigLEar1', 'RigREar1'],
              **{f'D{s}': [f'Rig{l}FLeg{k}' for k in '123'] + [f'Rig{l}FLegAnkle'] for s, l in (('I', 'L'), ('D', 'R'))}, **{f'T{s}': [f'Rig{l}BLeg{k}' for k in '123'] + [f'Rig{l}BLegAnkle'] for s, l in (('I', 'L'), ('D', 'R'))}, cla=['RigLFLegCollarbone', 'RigRFLegCollarbone'])
LOBO = dict(col=['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05'], cue=['neck_01', 'neck_02', 'neck_03'], cab='head', man='jaw', cola=['tail_01', 'tail_02', 'tail_03', 'tail_04', 'tail_05', 'tail_06', 'tail_07', 'tail_08'], ore=['ear_01_L', 'ear_01_R'],
            **{f'D{s}': [f'{b}_{l}' for b in ('upperarm', 'forearm', 'hand', 'fingers')] for s, l in (('I', 'L'), ('D', 'R'))}, **{f'T{s}': [f'{b}_{l}' for b in ('thigh', 'shin', 'foot', 'toes')] for s, l in (('I', 'L'), ('D', 'R'))}, cla=['scapula_L', 'scapula_R'])
PATAS = ('DI', 'DD', 'TI', 'TD'); ACOSTADO = ('descansar', 'echarse', 'levantarse', 'morir', 'sentarse'); CICLO = ('caminar', 'trotar', 'correr')


def corto(n):
    q = n.rsplit('_', 1); return q[0] if len(q) == 2 and q[1].isdigit() else n
def uni(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def lleva(a, b):
    """Giros minimos que llevan los vectores a hasta b."""
    a, b = np.broadcast_arrays(uni(np.asarray(a, float)), uni(np.asarray(b, float))); x = np.cross(a, b); s = np.linalg.norm(x, axis=-1, keepdims=True); an = np.arctan2(s, (a * b).sum(-1, keepdims=True)); return Rot.from_rotvec((x / np.maximum(s, 1e-9) * an).reshape(-1, 3)).as_matrix().reshape(a.shape[:-1] + (3, 3))
def indices(m, papeles):
    I = {}; [I.setdefault(corto(n), i) for i, n in enumerate(m.nombres)]; [I.setdefault(n, i) for i, n in enumerate(m.nombres)]
    def b(x): return None if x is None else [b(y) for y in x] if isinstance(x, list) else I[x] if x in I else I[x.replace('.', '_')]
    return {k: b(v) for k, v in papeles.items()}
def mezcla_giros(A, B, t):
    """Punto intermedio entre dos series de giros [F, 3, 3]."""
    d = Rot.from_matrix(np.swapaxes(A, -1, -2) @ B).as_rotvec(); return A @ Rot.from_rotvec(d * t).as_matrix()


def piso(m, G, paso=3):
    n = [np.random.default_rng(0).permutation(len(x['v']))[:900] for x in m.mallas]; X = [dict(v=x['v'][k], j=x['j'][k], w=x['w'][k]) for x, k in zip(m.mallas, n)]; y = np.array([min(m.piel(g, x)[:, 1].min() for x in X) for g in G[::paso]]); return np.interp(np.arange(len(G)), np.arange(len(y)) * paso, y)


def traspasar(m, M, de, S, clips=None, neutro=False, ritmo=None, tronco=1.0, cuello=1.0, abre=1.0, cabeza=0., alza=0.):
    """m: modelo nuevo; M: sus papeles. de, S: modelo de origen y los suyos. clips: {nuevo: original}. neutro: la postura
    del modelo nuevo no es de pie quieto, asi que las patas copian la direccion de las del original.
    alza: grados que lleva el cuello mas levantado (al comer no). ritmo: {clip: veces mas lento}. cuello: cuanto del movimiento del cuello se copia. cabeza: grados que se levanta."""
    M, S = indices(m, M), indices(de, S); P0, R0 = m.G0[:, :3, 3], m.G0[:, :3, :3]; p0, r0 = de.G0[:, :3, 3], de.G0[:, :3, :3]; J = len(m.nombres)
    # A: correccion de la postura de partida
    A = np.tile(np.eye(3), (J, 1, 1)); hijos = {i: [j for j, p in enumerate(m.padre) if p == i] for i in range(J)}
    papel = {}      # hueso -> (tipo, indice(s) de origen)
    nc = len(M['col']); ns = len(S['col'])
    for k, i in enumerate(M['col']): f = k / max(nc - 1, 1) * (ns - 1); a = int(min(f, ns - 2)); papel[i] = (S['col'][a], S['col'][a + 1], f - a, tronco)
    nq = len(M['cue']); nz = len(S['cue'])
    for k, i in enumerate(M['cue']): f = (k + .5) / nq * nz - .5; f = np.clip(f, 0, nz - 1); a = int(min(f, nz - 2)); papel[i] = (S['cue'][a], S['cue'][a + 1], f - a, cuello)
    papel[M['cab']] = (S['cab'], S['cab'], 0, 1.)
    if M.get('man') is not None and S.get('man') is not None: papel[M['man']] = (S['man'], S['man'], 0, 1.)
    if M.get('cola') and S.get('cola'):
        n1, n2 = len(M['cola']), len(S['cola'])
        for k, i in enumerate(M['cola']): a = min(int(k / n1 * n2), n2 - 1); papel[i] = (S['cola'][a], S['cola'][a], 0, 1.)
    if M.get('ore') and S.get('ore'):
        for i, j in zip(M['ore'], S['ore']): papel[i] = (j, j, 0, 1.)
    if M.get('cla') and S.get('cla'):
        for i, j in zip(M['cla'], S['cla']): papel[i] = (j, j, 0, 1.)
    for q in PATAS:
        for i, j in zip(M[q], S[q]): papel[i] = (j, j, 0, 1.)
        if neutro:
            for k in range(3): A[M[q][k]] = lleva(P0[M[q][k + 1]] - P0[M[q][k]], (p0[S[q][k + 1]] - p0[S[q][k]]) * [0, 1, 1] + [abre * 0, 0, 0])
            A[M[q][3]] = np.eye(3)
    orden = sorted(range(J), key=lambda i: prof(m.padre, i)); largo = lambda P, q: np.linalg.norm(np.diff(P[q], axis=0), axis=1).sum(); k = np.mean([largo(P0, M[q]) / largo(p0, S[q]) for q in PATAS]); raiz = M['col'][0]
    def fk(D, pos):
        """D: giro de cada hueso [F, J, 3, 3] respecto a su postura; pos: sitio de la cadera [F, 3]."""
        F = len(pos); R = D @ R0; X = np.zeros((F, J, 3))
        for i in orden:
            p = m.padre[i]
            if i == raiz or p < 0: X[:, i] = pos if i == raiz else pos + (P0[i] - P0[raiz])
            else: X[:, i] = X[:, p] + np.einsum('fab,b->fa', D[:, p], P0[i] - P0[p])
        return R, X
    def giros(G):
        r = G[..., :3, :3] @ np.swapaxes(r0, -1, -2); D = np.tile(np.eye(3), (len(G), J, 1, 1))
        for i in orden:
            if i in papel: a, b, t, w = papel[i]; d = r[:, a] if a == b else mezcla_giros(r[:, a], r[:, b], t); D[:, i] = (d if w == 1. else mezcla_giros(np.tile(np.eye(3), (len(G), 1, 1)), d, w)) @ A[i]
            elif m.padre[i] >= 0 and i not in ANT: D[:, i] = D[:, m.padre[i]]
        return D
    ANT = set(); p = m.padre[raiz]
    while p >= 0: ANT.add(p); p = m.padre[p]
    N = np.tile(np.eye(3), (1, J, 1, 1)); N[0, list(papel)] = A[list(papel)]
    for i in orden:
        if i not in papel and m.padre[i] >= 0 and i not in ANT: N[0, i] = N[0, m.padre[i]]
    _, X0 = fk(N, P0[None, raiz]); X0 = X0[0]; sale = {}; base = np.mean([X0[M[q][3], 1] - p0[S[q][3], 1] * k for q in PATAS]); [X0.__setitem__((M[q][3], 1), base + p0[S[q][3], 1] * k) for q in PATAS]      # los cuatro pies, sobre el mismo suelo
    for nuevo, orig in (clips or {c: c for c in de.clips}).items():
        G = de.clips[orig]; D = giros(G); g = G[..., :3, 3]; pos = P0[raiz] + (g[:, S['col'][0]] - p0[S['col'][0]]) * k
        if alza and nuevo not in ('pastar', *ACOSTADO):
            for n_, i in enumerate(M['cue']): D[:, i] = Rot.from_euler('x', -alza * min(1, .5 + n_ / 2), degrees=True).as_matrix() @ D[:, i]
            [D.__setitem__((slice(None), i), D[:, m.padre[i]]) for i in orden if i not in papel and i not in ANT and m.padre[i] in M['cue']]
        if cabeza: q = M['cab']; D[:, q] = D[:, q] @ Rot.from_euler('x', -cabeza, degrees=True).as_matrix(); [D.__setitem__((slice(None), i), D[:, q]) for i in orden if i not in papel and antepasado(m.padre, i, q)]
        R, X = fk(D, pos); alto = g[:, S['col'][0], 1] / p0[S['col'][0], 1]; w = np.clip((alto - .55) / .30, 0, 1) if nuevo in ACOSTADO else np.ones(len(G)); w = w * w * (3 - 2 * w)
        for q in PATAS:
            a, b, c, d = M[q]; pie = X0[d] + (g[:, S[q][3]] - p0[S[q][3]]) * k; pie = X[:, d] + (pie - X[:, d]) * w[:, None]; mu = pie - (X[:, d] - X[:, c]); h = X[:, a]; v = mu - h; L = np.linalg.norm(v, axis=1); l1, l2 = np.linalg.norm(P0[b] - P0[a]), np.linalg.norm(P0[c] - P0[b]); e = np.clip(L, abs(l1 - l2) * 1.02, (l1 + l2) * .998); u = uni(v); co = X[:, b] - h; co = uni(co - (co * u).sum(1, keepdims=True) * u); ca = np.clip((l1 ** 2 + e ** 2 - l2 ** 2) / (2 * l1 * e), -1, 1)[:, None]
            nb = h + (u * ca + co * np.sqrt(1 - ca ** 2)) * l1; nc_ = h + u * e[:, None]; D[:, a] = lleva(X[:, b] - X[:, a], nb - h) @ D[:, a]; D[:, b] = lleva(X[:, c] - X[:, b], nc_ - nb) @ D[:, b]
            for i in orden:      # los huesos sueltos que cuelgan de la pata la siguen
                if i not in papel and m.padre[i] in (a, b): D[:, i] = D[:, m.padre[i]]
        R, X = fk(D, pos); H = np.tile(np.eye(4), (len(G), J, 1, 1)); H[..., :3, :3] = R; H[..., :3, 3] = X
        y = piso(de, G) * k - piso(m, H); n = 5
        if nuevo in ACOSTADO: y = np.convolve(np.pad(y, n, 'edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid')
        else: y = np.full(len(y), np.median(y) if nuevo not in CICLO else -np.quantile(piso(m, H, 1), .08) + max(0, piso(de, G, 1).min() * k))
        H[..., 1, 3] += y[:, None]; z = (ritmo or {}).get(nuevo, 1)
        if z != 1: H = estira(H, z)
        sale[nuevo] = H
    return sale, k


def prof(padre, i):
    n = 0
    while padre[i] >= 0: i = padre[i]; n += 1
    return n
def antepasado(padre, i, a):
    while i >= 0:
        if i == a: return True
        i = padre[i]
    return False
def estira(G, z):
    n = max(2, round((len(G) - 1) * z)) + 1; t = np.linspace(0, len(G) - 1, n); a = np.minimum(t.astype(int), len(G) - 2); r = (t - a)[:, None, None, None]; return glb.rigida(G[a] * (1 - r) + G[a + 1] * r)


def esqueleto(m, pos, suave=6, rigidos=None):
    """Pone huesos a una malla sin ellos. pos: {nombre: (padre, xyz)} en orden. Los pesos salen de la distancia a cada hueso,
    sin mezclar una pata con otra, y se suavizan sobre la malla."""
    from adaptar import soldar, suavizar, poner_pesos
    n = list(pos); m.nombres = n; m.padre = [n.index(pos[i][0]) if pos[i][0] else -1 for i in n]; m.G0 = np.tile(np.eye(4), (len(n), 1, 1)); m.G0[:, :3, 3] = [pos[i][1] for i in n]; m.clips = {}; p, r, A = soldar(m); P = m.G0[:, :3, 3]; W = np.full((len(p), len(n)), 1e9); alto = np.ptp(p[:, 1])
    for i, a in enumerate(n):
        hs = [j for j, q in enumerate(m.padre) if q == i] or [i]
        for j in hs:
            if a[0] in 'DT' and a[1:2] in 'ID' and n[j][:2] != a[:2] and j != i: continue
            v = P[j] - P[i]; t = np.clip(((p - P[i]) @ v) / max(v @ v, 1e-12), 0, 1); W[:, i] = np.minimum(W[:, i], np.linalg.norm(p - P[i] - t[:, None] * v, axis=1))
    for i, a in enumerate(n):      # cada punto, solo con la pata de su lado
        if a[0] in 'DT' and a[1:2] in 'ID' and len(a) == 3:
            lado = p[:, 0] * (1 if a[1] == 'I' else -1); W[:, i] += np.where(lado < -.01 * alto, 9 * alto, 0); zm = np.mean([P[n.index(b), 2] for b in ('DI1', 'TI1')]); baja = p[:, 1] < min(P[n.index('DI2'), 1], P[n.index('TI2'), 1]); W[:, i] += np.where(baja & ((p[:, 2] > zm) != (a[0] == 'D')), 9 * alto, 0)
        else: baja = p[:, 1] < P[n.index('DI2' if 'DI2' in n else a), 1] * .92; W[:, i] += np.where(baja & (a[:3] not in ('cab', 'man', 'col', 'cue')), 3 * alto, 0)
    d = W.min(1, keepdims=True); w = np.exp(-(W - d) / (.022 * alto)) * (W < d + .12 * alto); w /= w.sum(1, keepdims=True)
    for nombre, f in (rigidos or {}).items(): q = f(p); w[q] = 0; w[q, n.index(nombre)] = 1
    poner_pesos(m, suavizar(w, A, suave), r); return m


def crudo(ruta, C=np.eye(4)):
    """Lee un GLB cuyo esqueleto trae escalas raras: hornea la postura de partida y deja los huesos rigidos."""
    import json; from PIL import Image; import io
    b = open(ruta, 'rb').read(); n = int.from_bytes(b[12:16], 'little'); j = json.loads(b[20:20 + n]); B = b[28 + n:]; T = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; K = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; d = np.dtype('<' + T[a['componentType']]); k = K[a['type']]; p = v.get('byteStride') or d.itemsize * k; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); x = np.ndarray((a['count'], k), d, B, o, (p, d.itemsize)).copy(); return x / np.iinfo(d).max if a.get('normalized') else x
    def loc(x):
        if 'matrix' in x: return np.array(x['matrix'], float).reshape(4, 4).T
        M = np.eye(4); M[:3, :3] = Rot.from_quat(x.get('rotation', [0, 0, 0, 1])).as_matrix() * np.array(x.get('scale', [1, 1, 1])); M[:3, 3] = x.get('translation', [0, 0, 0]); return M
    W = {}
    def baja(i, P): W[i] = P @ loc(j['nodes'][i]); [baja(h, W[i]) for h in j['nodes'][i].get('children', [])]
    for r in j['scenes'][j.get('scene', 0)]['nodes']: baja(r, C)
    s = j['skins'][0]; J = s['joints']; ibm = acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); m = glb.Modelo(); m.nombres = [j['nodes'][i].get('name', f'h{i}') for i in J]; pa = {h: i for i, x in enumerate(j['nodes']) for h in x.get('children', [])}; m.padre = [J.index(pa[i]) if pa.get(i) in J else -1 for i in J]; m.G0 = glb.rigida(np.stack([W[i] for i in J])); m.clips = {}; m.mallas = []; im = {}
    def img(t):
        if t is None: return None
        q = j['textures'][t['index']]['source']; v = j['bufferViews'][j['images'][q]['bufferView']]; im.setdefault(q, Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))); im[q].load(); return im[q]
    for x in j['nodes']:
        if 'mesh' not in x: continue
        for p in j['meshes'][x['mesh']]['primitives']:
            a = p['attributes']; v = acc(a['POSITION']).astype(float); jj = acc(a['JOINTS_0']).astype(int); w = acc(a['WEIGHTS_0']).astype(float); w /= w.sum(1, keepdims=True); M = np.stack([W[i] for i in J]) @ ibm; v = sum(np.einsum('nij,nj->ni', M[jj[:, k]], np.c_[v, np.ones(len(v))])[:, :3] * w[:, k:k + 1] for k in range(4)); f = acc(p['indices']).reshape(-1, 3).astype(int); nn = np.zeros_like(v); e = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); _, r = np.unique(np.round(v / np.ptp(v, 0).max() * 1e5), axis=0, return_inverse=True); r = r.ravel(); q = np.zeros((r.max() + 1, 3)); [np.add.at(q, r[f[:, k]], e) for k in range(3)]; nn = uni(q[r]); t = j['materials'][p['material']]; b_ = t.get('pbrMetallicRoughness', {})
            m.mallas.append(dict(nombre=x.get('name', ''), v=v, n=nn, uv=acc(a['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in a else np.zeros((len(v), 2)), j=jj, w=w, f=f, mat=dict(nombre=t.get('name', ''), base=img(b_.get('baseColorTexture')), normal=img(t.get('normalTexture')), mr=None, emi=None, color=b_.get('baseColorFactor', [1, 1, 1, 1]), rug=.85, met=0, alfa='MASK' if t.get('alphaMode', 'OPAQUE') != 'OPAQUE' else 'OPAQUE', corte=.4, doble=t.get('doubleSided', False))))
    return m


class Titere:
    """Mueve un esqueleto a mano: giros por hueso (en los ejes del mundo, con el animal en su postura) y pies a un sitio."""
    def __init__(s, m, raiz, patas, suelo=0.):
        s.m, s.I = m, {}; [s.I.setdefault(corto(n), i) for i, n in enumerate(m.nombres)]; s.P0, s.R0 = m.G0[:, :3, 3], m.G0[:, :3, :3]; s.raiz = s.I[raiz]; s.patas = {q: [s.I[b] for b in l] for q, l in patas.items()}; s.orden = sorted(range(len(m.nombres)), key=lambda i: prof(m.padre, i)); s.suelo = suelo
    def __call__(s, giros={}, mueve=(0, 0, 0), pies={}, planta={}):
        """giros: {hueso: (x, y, z) grados}. mueve: de la cadera. pies: {pata: (x, y, z) respecto a su sitio}. planta: {pata: giro del pie}."""
        m, J = s.m, len(s.m.nombres); D = np.tile(np.eye(3), (J, 1, 1)); X = np.zeros((J, 3)); g = {s.I[k]: Rot.from_euler('yxz', [v[1], v[0], v[2]], degrees=True).as_matrix() for k, v in giros.items()}; fijo = {}
        def fk():
            for i in s.orden:
                p = m.padre[i]
                if i == s.raiz: X[i] = s.P0[i] + mueve; D[i] = g.get(i, np.eye(3))
                elif p < 0 or i in fuera: X[i] = s.P0[i]
                else: X[i] = X[p] + D[p] @ (s.P0[i] - s.P0[p]); D[i] = fijo[i] if i in fijo else D[p] @ g[i] if i in g else D[p]
        fuera = set(); p = m.padre[s.raiz]
        while p >= 0: fuera.add(p); p = m.padre[p]
        fk()
        for q, (a, b, c) in s.patas.items():
            meta = s.P0[c] + np.array(pies.get(q, (0, 0, 0)), float); h = X[a].copy(); l1, l2 = np.linalg.norm(s.P0[b] - s.P0[a]), np.linalg.norm(s.P0[c] - s.P0[b]); v = meta - h; e = np.clip(np.linalg.norm(v), abs(l1 - l2) * 1.03, (l1 + l2) * .998); u = uni(v); co = X[b] - h; co = uni(co - (co @ u) * u); ca = np.clip((l1 ** 2 + e * e - l2 ** 2) / (2 * l1 * e), -1, 1); nb = h + (u * ca + co * np.sqrt(1 - ca * ca)) * l1; nc = h + u * e; fijo[a] = lleva(X[b] - X[a], nb - h) @ D[a]; fijo[b] = lleva(X[c] - X[b], nc - nb) @ D[b]; fijo[c] = Rot.from_euler('x', planta.get(q, 0), degrees=True).as_matrix()
        fk(); G = np.tile(np.eye(4), (J, 1, 1)); G[:, :3, :3] = D @ s.R0; G[:, :3, 3] = X; return G


def apoyar(m, G, y=0.):
    """Sube o baja cada fotograma para que el cuerpo descanse justo en el suelo."""
    h = piso(m, G, 1); n = 3; h = np.convolve(np.pad(h, n, 'edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid'); G[..., 1, 3] += y - h[:, None]; return G
