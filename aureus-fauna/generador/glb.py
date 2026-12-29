"""Lee cualquier GLB con huesos y lo deja en una forma comun: metros, Y arriba, Z adelante, un solo esqueleto.

Modelo.mallas[i] = dict(nombre, v, n, uv, j, w, f, mat[, c])   mat = dict(base, normal, mr, emi (PIL), color, rug, met, alfa, doble)
Modelo.G0[j]     = matriz global de reposo (rigida) de cada hueso
Modelo.clips[c]  = matrices globales por fotograma [F, J, 4, 4] a FPS
"""
import io, json, struct
from pathlib import Path
import numpy as np
from PIL import Image
FPS = 30
CICLOS = ('caminar', 'trotar', 'correr', 'volar', 'nadar', 'aletear')
LENTOS = ('reposo', 'pastar', 'descansar', 'alerta', 'acechar', 'mirar', 'olfatear', 'quieta', 'jadear', 'sentarse', 'echarse', 'levantarse', 'aullar', 'grunir', 'bostezar', 'planear', 'posado', 'acicalarse', 'dormir', 'beber')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)


def quat_mat(q):
    q = q / np.linalg.norm(q, axis=-1, keepdims=True); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1).reshape(q.shape[:-1] + (3, 3))


def mat_quat(m):
    from scipy.spatial.transform import Rotation
    return Rotation.from_matrix(m.reshape(-1, 3, 3)).as_quat().reshape(m.shape[:-2] + (4,))


def rigida(M):
    """Quita escala y sesgo de matrices 4x4."""
    U, s, V = np.linalg.svd(M[..., :3, :3]); R = U @ V; o = M.copy(); d = np.linalg.det(R) < 0
    if np.any(d): U = U.copy(); U[d, :, 2] *= -1; R = U @ V
    o[..., :3, :3] = R; return o


class Modelo:
    fps = FPS
    def copia(s):
        m = Modelo(); m.mallas = [dict(x, mat=dict(x['mat'])) for x in s.mallas]; m.nombres, m.padre, m.G0, m.clips = list(s.nombres), list(s.padre), s.G0.copy(), dict(s.clips); m.fps = s.fps; return m

    def locales(s, G):
        L = G.copy(); inv = np.linalg.inv(G)
        for i, p in enumerate(s.padre):
            if p >= 0: L[..., i, :, :] = inv[..., p, :, :] @ G[..., i, :, :]
        return L

    def globales(s, L):
        G = L.copy()
        for i, p in enumerate(s.padre):
            if p >= 0: G[..., i, :, :] = G[..., p, :, :] @ L[..., i, :, :]
        return G

    def piel(s, G, malla):
        K = G @ np.linalg.inv(s.G0); v = np.c_[malla['v'], np.ones(len(malla['v']))]
        return sum((np.einsum('nij,nj->ni', K[malla['j'][:, k]], v) * malla['w'][:, k:k+1] for k in range(4)))[:, :3]


def partir(L):
    """Matriz local -> traslacion, giro (3x3) y escala."""
    e = np.linalg.norm(L[..., :3, :3], axis=-2); R = rigida(L)[..., :3, :3] if np.abs(e - 1).max() < 1e-4 else L[..., :3, :3] / np.maximum(e, 1e-9)[..., None, :]
    neg = np.linalg.det(R) < 0; e = np.where(neg[..., None], -e, e); R = np.where(neg[..., None, None], -R, R)
    return L[..., :3, 3], rigida(np.concatenate([np.concatenate([R, np.zeros(R.shape[:-1] + (1,))], -1), np.broadcast_to([0, 0, 0, 1.], R.shape[:-2] + (1, 4))], -2))[..., :3, :3], e


def leer(ruta, clips=None, C=np.eye(4), sin=(), quieto=(), fps=None):
    """clips: {nombre nuevo: nombre original}. C: matriz de conversion final. sin: mallas o materiales que se quitan. quieto: clips que avanzan y deben quedarse en el sitio.
    fps: fotogramas por segundo que se toman; si no se dice, los del archivo (o FPS si no son regulares)."""
    b = Path(ruta).read_bytes(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+L]); B = b[28+L:]
    def acc(i):
        a = j['accessors'][i]; n = NC[a['type']]; t = CT[a['componentType']]; bv = j['bufferViews'][a['bufferView']]; o = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', 0) or n * t().nbytes
        x = np.ndarray((a['count'], n), t, B, o, (st, t().nbytes)).copy()
        if a.get('normalized'): x = np.maximum(x / np.iinfo(t).max, -1)
        return x
    N = j['nodes']; T0 = np.zeros((len(N), 3)); Q0 = np.tile([0, 0, 0, 1.], (len(N), 1)); S0 = np.ones((len(N), 3)); fija = {}; pad = [-1] * len(N)
    for i, n in enumerate(N):
        for c in n.get('children', []): pad[c] = i
        if 'matrix' in n: fija[i] = np.array(n['matrix']).reshape(4, 4).T
        T0[i] = n.get('translation', T0[i]); Q0[i] = n.get('rotation', Q0[i]); S0[i] = n.get('scale', S0[i])
    orden = []; pila = [i for i, p in enumerate(pad) if p < 0]
    while pila: i = pila.pop(); orden.append(i); pila += N[i].get('children', [])
    def glob(T, Q, E):
        F = len(T); M = np.zeros((F, len(N), 4, 4)); M[..., 3, 3] = 1; M[..., :3, :3] = quat_mat(Q) * E[..., None, :]; M[..., :3, 3] = T
        for i, m in fija.items(): M[:, i] = m
        for i in orden:
            if pad[i] >= 0: M[:, i] = M[:, pad[i]] @ M[:, i]
        return M
    M0 = glob(T0[None], Q0[None], S0[None])[0]; m = Modelo(); m.mallas = []; m.clips = {}; img = {}
    def imagen(t):
        if t is None: return None
        k = j['textures'][t['index']]['source']
        if k not in img: v = j['bufferViews'][j['images'][k]['bufferView']]; x = Image.open(io.BytesIO(B[v.get('byteOffset', 0):][:v['byteLength']])); img[k] = x.convert('RGBA' if 'transparency' in x.info or x.mode in ('RGBA', 'LA') else 'RGB')
        return img[k]
    def material(k):
        if k is None: return dict(base=None, normal=None, mr=None, emi=None, color=[1]*4, rug=.8, met=0, alfa='OPAQUE', doble=False, nombre='')
        x = j['materials'][k]; p = x.get('pbrMetallicRoughness', {}); s = x.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')
        if s: p = dict(baseColorTexture=s.get('diffuseTexture'), baseColorFactor=s.get('diffuseFactor', [1]*4), roughnessFactor=max(.6, 1 - s.get('glossinessFactor', 1)) , metallicFactor=0)
        return dict(nombre=x.get('name', ''), base=imagen(p.get('baseColorTexture')), normal=imagen(x.get('normalTexture')), mr=imagen(p.get('metallicRoughnessTexture')), emi=None, color=p.get('baseColorFactor', [1]*4), rug=p.get('roughnessFactor', 1), met=p.get('metallicFactor', 1), alfa=x.get('alphaMode', 'OPAQUE').replace('BLEND', 'MASK'), corte=x.get('alphaCutoff', .5), doble=x.get('doubleSided', False))
    sk = j['skins'][0] if j.get('skins') else None; J = sk['joints'] if sk else []
    idx = {n: k for k, n in enumerate(J)}
    ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float) if sk else None
    A = None
    for i in sorted(orden, key=lambda i: 'skin' not in N[i]):
        if 'mesh' not in N[i]: continue
        nom = N[i].get('name', '')
        for p in j['meshes'][N[i]['mesh']]['primitives']:
            mat = material(p.get('material'))
            if any(x in nom or x == mat['nombre'] for x in sin): continue
            t = p['attributes']; v = acc(t['POSITION']).astype(float); f = acc(p['indices']).reshape(-1, 3).astype(np.int64); W = M0[i]
            con = sk is not None and 'skin' in N[i]
            if con:
                if A is None:
                    K = M0[J] @ ibm; A = 0
                    peso = np.zeros(len(J))
                    for q in (q for g in j['meshes'] for q in g['primitives'] if 'JOINTS_0' in q['attributes']): np.add.at(peso, acc(q['attributes']['JOINTS_0']).astype(int), acc(q['attributes']['WEIGHTS_0']).astype(float))
                    A = K[peso.argmax()].copy() if j['asset'].get('generator') != 'Aureus Fauna' else np.eye(4)
                W = A
            jr = 0
            if not con and sk is not None:
                q = i
                while q >= 0 and q not in idx: q = pad[q]
                if q >= 0: jr = idx[q]; W = A @ np.linalg.inv(M0[J[jr]] @ ibm[jr]) @ W
            W = C @ W; n = acc(t['NORMAL']).astype(float) @ np.linalg.inv(W[:3, :3]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            if np.linalg.det(W[:3, :3]) < 0: f = f[:, ::-1]
            w = acc(t['WEIGHTS_0']).astype(float) if con else np.tile([1., 0, 0, 0], (len(v), 1)); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
            m.mallas.append(dict(nombre=nom, v=v @ W[:3, :3].T + W[:3, 3], n=n, uv=acc(t['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in t else np.zeros((len(v), 2)), j=acc(t['JOINTS_0']).astype(int) if con else np.full((len(v), 4), jr), w=w, f=f, mat=mat, **({'c': np.c_[acc(t['COLOR_0']).astype(float), np.ones(len(v))][:, :4]} if 'COLOR_0' in t else {})))
    if not sk: m.nombres, m.padre, m.G0 = ['raiz'], [-1], np.eye(4)[None]; return m
    if A is None: A = np.eye(4)
    def sube(i):
        i = pad[i]
        while i >= 0 and i not in idx: i = pad[i]
        return idx[i] if i >= 0 else -1
    p = [sube(i) for i in J]; prof = [0] * len(J)
    for k in range(len(J)):
        q = p[k]
        while q >= 0: prof[k] += 1; q = p[q]
    o = np.argsort(prof, kind='stable'); inv = np.argsort(o)
    m.nombres = [N[J[k]].get('name', f'h{k}') for k in o]; m.padre = [int(inv[p[k]]) if p[k] >= 0 else -1 for k in o]
    CA = C @ A; m.G0 = rigida((CA @ np.linalg.inv(ibm)))[o]
    for x in m.mallas: x['j'] = inv[x['j']]
    m.todos = {a['name']: max(j['accessors'][s['input']]['max'][0] for s in a['samplers']) for a in j.get('animations', [])}
    if clips == 'todos': clips = {a['name']: a['name'] for a in j.get('animations', [])}
    m.fps = float(fps or FPS)
    if clips and not fps:
        v = []
        for t in (acc(max((s['input'] for s in a['samplers']), key=lambda i: j['accessors'][i]['count']))[:, 0] for a in j['animations'] if a['name'] in clips.values()):
            if len(t) > 4 and np.ptp(np.diff(t)) < .02 * np.diff(t).mean(): v.append((len(t) - 1) / float(t[-1]))
        m.fps = max(v, default=FPS)      # los clips lentos se guardan a la mitad: manda el mas rapido
    for nuevo, viejo in (clips or {}).items():
        a = next(a for a in j['animations'] if a['name'] == viejo); dur = m.todos[viejo]; F = max(2, round(dur * m.fps) + 1); ts = np.linspace(0, dur, F)
        T, Q, E = (np.repeat(x[None], F, 0) for x in (T0, Q0, S0))
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; i = c['target']['node']; pth = c['target']['path']; ti = acc(s['input'])[:, 0]; y = acc(s['output']).astype(float)
            if pth == 'weights': continue
            if s.get('interpolation') == 'CUBICSPLINE': y = y[1::3]
            if pth == 'rotation':
                for k in range(1, len(y)):
                    if y[k] @ y[k-1] < 0: y[k] *= -1
            z = y[np.minimum(np.searchsorted(ti, ts, 'right') - 1, len(ti) - 1).clip(0)] if s.get('interpolation') == 'STEP' else np.stack([np.interp(ts, ti, y[:, d]) for d in range(y.shape[1])], 1)
            dict(translation=T, rotation=Q, scale=E)[pth][:, i] = z
        H = (C @ glob(T, Q, E)[:, J] @ ibm @ np.linalg.inv(CA))[:, o] @ m.G0
        d = np.abs(np.linalg.det(H[..., :3, :3])) < 1e-9; H[d, :3, :3] += np.eye(3) * 1e-3
        t, r, e = partir(m.locales(H)); e = np.where(np.abs(e - 1) < 2e-3, 1, e); L2 = np.zeros_like(H); L2[..., 3, 3] = 1; L2[..., :3, :3] = r * e[..., None, :]; L2[..., :3, 3] = t; H2 = m.globales(L2)
        h = F // 2; m.err = getattr(m, 'err', {}); m.err[nuevo] = max(float(np.abs(m.piel(H[h], x) - m.piel(H2[h], x)).max()) for x in m.mallas); H = H2
        if nuevo in quieto:
            r = next(k for k in range(len(o)) if np.ptp(H[:, k, :3, 3], 0).max() > 1e-6); d = (H[-1, r, :3, 3] - H[0, r, :3, 3]) * (1, 0, 1); H[..., :3, 3] -= (np.linspace(0, 1, F)[:, None] * d)[:, None]
        m.clips[nuevo] = H
    return m


def cerrar(m, G):
    """Si a un ciclo le faltan los ultimos fotogramas (al repetirse da un salto), los completa hasta volver al primero."""
    P = G[:, :, :3, 3]; o = np.median(P[-1] - P[0], 0)
    if np.linalg.norm(P[-1] - P[0] - o, axis=1).max() < .3 * np.linalg.norm(o): G = G.copy(); G[..., :3, 3] -= (np.linspace(0, 1, len(G))[:, None] * o)[:, None]; return G      # se mueve entero: se reparte
    d = np.linalg.norm(P[0] - P[-1], axis=1); b = d.argmax(); talla = np.ptp(P[0], 0).max()
    if d[b] < .006 * talla or d[b] > .15 * talla or (P[0, b] - P[-1, b]) @ (P[1, b] - P[0, b] + P[-1, b] - P[-2, b]) <= 0: return G
    k = int(np.clip(round(2 * d[b] / (np.linalg.norm(P[1, b] - P[0, b]) + np.linalg.norm(P[-1, b] - P[-2, b]))), 1, 8)); L = m.locales(G[[-1, 0]]); t, r, e = partir(L); w = np.linspace(0, 1, k + 1)[1:, None, None]; q = mat_quat(r); q[1] *= np.where((q[0] * q[1]).sum(-1) < 0, -1, 1)[:, None]; mz = lambda x: x[0] * (1 - w) + x[1] * w
    N = np.zeros((k,) + L.shape[1:]); N[..., 3, 3] = 1; Q = mz(q); N[..., :3, :3] = quat_mat(Q / np.linalg.norm(Q, axis=-1, keepdims=True)) * mz(e)[..., None, :]; N[..., :3, 3] = mz(t); return np.concatenate([G, m.globales(N)])


def guardar(m, ruta, extra=None, lado=1024, inicio=None, paso=1, ahorro=False):
    """Escribe el GLB. Rotaciones en int16; los canales que no cambian se omiten. La pose guardada es el principio del clip `inicio`. paso: en los clips lentos se guarda un fotograma de cada `paso`. ahorro: en los demas, si son largos, uno de cada dos."""
    B = bytearray(); bv, ac, im, tx, mt, ims = [], [], [], [], [], {}
    def vista(d, **k):
        B.extend(b'\0' * (-len(B) % 4)); bv.append(dict(buffer=0, byteOffset=len(B), byteLength=len(d), **k)); B.extend(d); return len(bv) - 1
    def acc(x, tipo, lim=False, dest=None, norma=False):
        ct = {np.dtype(v): k for k, v in CT.items()}[x.dtype]; a = dict(bufferView=vista(x.tobytes(), **({'target': dest} if dest else {})), componentType=ct, count=len(x), type=tipo)
        if norma: a['normalized'] = True
        if lim: y = x.reshape(len(x), -1); a['min'] = y.min(0).tolist(); a['max'] = y.max(0).tolist()
        ac.append(a); return len(ac) - 1
    def tex(x, q=88):
        if x is None: return None
        if id(x) not in ims:
            y = x if max(x.size) <= lado else x.resize((lado, lado * x.size[1] // x.size[0]), Image.LANCZOS); s = io.BytesIO(); a = y.mode == 'RGBA'
            y.save(s, 'PNG', optimize=False) if a else y.convert('RGB').save(s, 'JPEG', quality=q, subsampling=0 if q > 88 else 2)
            im.append(dict(bufferView=vista(s.getvalue()), mimeType='image/png' if a else 'image/jpeg')); tx.append(dict(source=len(im) - 1, sampler=0)); ims[id(x)] = len(tx) - 1
        return dict(index=ims[id(x)])
    prims, mats = [], {}
    for x in m.mallas:
        t = x['mat']; k = (t['nombre'], id(t['base']), id(t['normal']))
        if k not in mats:
            base = t['base']
            if t['alfa'] == 'OPAQUE' and base is not None and base.mode == 'RGBA': base = t['_op'] = t.get('_op') or base.convert('RGB')
            p = dict(metallicFactor=t['met'], roughnessFactor=t['rug'], baseColorFactor=list(t['color']))
            if base is not None: p['baseColorTexture'] = tex(base)
            if t['mr'] is not None: p['metallicRoughnessTexture'] = tex(t['mr'], 80)
            e = dict(name=t['nombre'] or 'material', pbrMetallicRoughness=p, doubleSided=bool(t['doble']))
            if t['normal'] is not None: e['normalTexture'] = tex(t['normal'], 90)
            if t['alfa'] != 'OPAQUE': e['alphaMode'] = t['alfa']; e.update(alphaCutoff=t.get('corte', .5)) if t['alfa'] == 'MASK' else None
            if t.get('plano'): e['extensions'] = {'KHR_materials_unlit': {}}
            mt.append(e); mats[k] = len(mt) - 1
        orden = np.argsort(-x['w'], 1); w = np.take_along_axis(x['w'], orden, 1); jj = np.take_along_axis(x['j'], orden, 1); w8 = np.round(w * 65535).astype(int); w8[:, 0] += 65535 - w8.sum(1); jj[w8 == 0] = 0
        n = x['n'] / np.maximum(np.linalg.norm(x['n'], axis=1, keepdims=True), 1e-9); n[np.linalg.norm(n, axis=1) < .5] = (0, 1, 0)
        prims.append(dict(attributes=dict(POSITION=acc(x['v'].astype(np.float32), 'VEC3', True, 34962), NORMAL=acc(n.astype(np.float32), 'VEC3', dest=34962), TEXCOORD_0=acc(x['uv'].astype(np.float32), 'VEC2', dest=34962), JOINTS_0=acc(jj.astype(np.uint8 if len(m.nombres) < 256 else np.uint16), 'VEC4', dest=34962), WEIGHTS_0=acc(w8.astype(np.uint16), 'VEC4', dest=34962, norma=True), **({'COLOR_0': acc(np.round(np.clip(x['c'], 0, 1) * 65535).astype(np.uint16), 'VEC4', dest=34962, norma=True)} if 'c' in x else {})), indices=acc(x['f'].astype(np.uint32 if len(x['v']) > 65534 else np.uint16).reshape(-1), 'SCALAR', dest=34963), material=mats[k]))
    J = len(m.nombres); L0 = m.locales(m.clips[inicio][0] if inicio in m.clips else m.G0); T0, R0, E0 = partir(L0); E0 = np.where(np.abs(E0 - 1) < 2e-3, 1., E0); raices = [i for i, p in enumerate(m.padre) if p < 0]; usados = {}; nodos = []
    for i in range(J):
        nm = m.nombres[i].replace('/', '_').replace(':', '_').replace('.', '_'); usados[nm] = usados.get(nm, -1) + 1; nm += f'_{usados[nm]}' if usados[nm] else ''
        d = dict(name=nm, translation=T0[i].tolist(), rotation=mat_quat(R0[i]).tolist(), scale=E0[i].tolist()); h = [k for k, p in enumerate(m.padre) if p == i]
        if h: d['children'] = h
        nodos.append(d)
    ibm = np.linalg.inv(m.G0).transpose(0, 2, 1).astype(np.float32).reshape(-1, 16); ibm[:, [3, 7, 11]] = 0; ibm[:, 15] = 1
    nodos += [dict(name='Cuerpo', mesh=0, skin=0), dict(name='Animal', children=raices + [J])]; an = []
    for c, G in m.clips.items():
        if c in CICLOS: G = cerrar(m, G)
        sel = np.unique(np.r_[np.arange(0, len(G), paso if c in LENTOS else 2 if ahorro and len(G) > 24 else 1), len(G) - 1]); L = m.locales(G[sel]); F = len(L); ti = {}; ch, sa = [], []
        def tiempo(k):
            if k not in ti: ti[k] = acc((sel.astype(np.float32) / m.fps)[:: 1 if k == F else F - 1], 'SCALAR', True)
            return ti[k]
        TT, RR, EE = partir(L); q = mat_quat(RR)
        esc_p = [np.linalg.norm(G[0, p, :3, 0]) if (p := m.padre[k]) >= 0 else 1 for k in range(J)]      # la tolerancia es en metros, aunque el padre este escalado
        for i in range(J):
            Q = q[:, i].copy(); s = np.sign((Q[1:] * Q[:-1]).sum(1)); s[s == 0] = 1; Q[1:] *= np.cumprod(s)[:, None]; T = TT[:, i]
            for y, pth, tipo, tol in ((Q, 'rotation', 'VEC4', 2e-4), (T, 'translation', 'VEC3', 2e-4 / max(esc_p[i], 1)), (EE[:, i], 'scale', 'VEC3', 3e-3)):
                if np.abs(y - y[0]).max() < tol:
                    ref = nodos[i][pth]
                    if min(np.abs(y[0] - ref).max(), np.abs(y[0] + np.array(ref)).max() if pth == 'rotation' else 9) < tol: continue
                    y = y[[0, -1]]
                d = np.round(y / np.linalg.norm(y, axis=1, keepdims=True) * 32767).astype(np.int16) if pth == 'rotation' else y.astype(np.float32)
                sa.append(dict(input=tiempo(len(y)), output=acc(d, tipo, norma=pth == 'rotation'), interpolation='LINEAR')); ch.append(dict(sampler=len(sa) - 1, target=dict(node=i, path=pth)))
        if not ch: sa.append(dict(input=tiempo(2), output=acc(np.repeat(np.round(np.array(nodos[0]['rotation'])[None] * 32767).astype(np.int16), 2, 0), 'VEC4', norma=True), interpolation='LINEAR')); ch.append(dict(sampler=0, target=dict(node=0, path='rotation')))      # clip quieto: conserva su duracion
        an.append(dict(name=c, channels=ch, samplers=sa))
    for d in nodos: d.pop('scale', None) if d.get('scale') == [1., 1., 1.] else None
    js = dict(asset=dict(version='2.0', generator='Aureus Fauna', **({'extras': extra} if extra else {})), scene=0, scenes=[dict(nodes=[J + 1])], nodes=nodos, meshes=[dict(name='Cuerpo', primitives=prims)], skins=[dict(joints=list(range(J)), inverseBindMatrices=acc(ibm, 'MAT4'), **({'skeleton': raices[0]} if len(raices) == 1 else {}))], materials=mt, accessors=ac, bufferViews=bv)
    if any('extensions' in e for e in mt): js['extensionsUsed'] = ['KHR_materials_unlit']
    if tx: js.update(textures=tx, images=im, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)])
    if an: js['animations'] = an
    B.extend(b'\0' * (-len(B) % 4)); js['buffers'] = [dict(byteLength=len(B))]; h = json.dumps(js, ensure_ascii=False, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    Path(ruta).write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28 + len(h) + len(B), len(h), 0x4e4f534a) + h + struct.pack('<II', len(B), 0x4e4942) + B)
    from repetidos import arreglar
    arreglar(ruta)
