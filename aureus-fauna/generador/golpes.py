"""Golpe (`herido`) y muerte (`morir`) para los animales que no los tenian. Se anaden a los GLB ya hechos, sin tocar nada mas.

    python golpes.py [ids]      realista, anime, ligero y lejanos
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as Rot
import glb, traspaso as t
from importar import SAL
from pajarillo import clave, sm

FPS = 30; VERS = ('', 'anime/', 'ligeros/', 'lejos/', 'lejos/anime/')


def anadir(ruta, clips, nombres, fps=FPS, paso=1):
    """Mete clips (matrices globales por hueso, en el orden de `nombres`) en un GLB que ya existe."""
    b = Path(ruta).read_bytes(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = bytearray(b[28 + n:28 + n + struct.unpack('<I', b[20 + n:24 + n])[0]]); J = j['skins'][0]['joints']; nd = j['nodes']; orden = [nombres.index(nd[i]['name']) for i in J]; pa = {h: i for i, x in enumerate(nd) for h in x.get('children', [])}; P = [J.index(pa[i]) if pa.get(i) in J else -1 for i in J]
    j['animations'] = [a for a in j.get('animations', []) if a['name'] not in clips]
    def acc(x, tipo, norma=False, lim=False):
        B.extend(bytes(-len(B) % 4)); j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=x.nbytes)); B.extend(x.tobytes()); a = dict(bufferView=len(j['bufferViews']) - 1, componentType={'f4': 5126, 'i2': 5122}[x.dtype.str[1:]], count=len(x), type=tipo)
        if norma: a['normalized'] = True
        if lim: a['min'], a['max'] = [float(x.min())], [float(x.max())]
        j['accessors'].append(a); return len(j['accessors']) - 1
    for c, G in clips.items():
        k = np.unique(np.r_[np.arange(0, len(G), paso), len(G) - 1]); G = G[k][:, orden]; inv = np.linalg.inv(G); L = np.stack([inv[:, p] @ G[:, i] if p >= 0 else G[:, i] for i, p in enumerate(P)], 1); T, R, E = glb.partir(L); q = glb.mat_quat(R); ti = acc((k / fps).astype('<f4'), 'SCALAR', lim=True); t2 = acc(np.array([0, k[-1] / fps], '<f4'), 'SCALAR', lim=True); ch, sa = [], []
        for i, nodo in enumerate(J):
            Q = q[:, i].copy(); s = np.sign((Q[1:] * Q[:-1]).sum(1)); s[s == 0] = 1; Q[1:] *= np.cumprod(s)[:, None]
            for y, via, tipo, tol in ((Q, 'rotation', 'VEC4', 2e-4), (T[:, i], 'translation', 'VEC3', 1e-5), (E[:, i], 'scale', 'VEC3', 2e-3)):
                x = nd[nodo]; ref = np.array(x.get(via, [0, 0, 0, 1] if via == 'rotation' else [0, 0, 0] if via == 'translation' else [1, 1, 1])); fijo = np.abs(y - y[0]).max() < tol
                if fijo and min(np.abs(y[0] - ref).max(), np.abs(y[0] + ref).max() if via == 'rotation' else 9) < tol: continue
                y = y[[0, -1]] if fijo else y; d = np.round(y / np.linalg.norm(y, axis=1, keepdims=True) * 32767).astype('<i2') if via == 'rotation' else y.astype('<f4'); sa.append(dict(input=t2 if fijo else ti, output=acc(d, tipo, via == 'rotation'), interpolation='LINEAR')); ch.append(dict(sampler=len(sa) - 1, target=dict(node=nodo, path=via)))
        j['animations'].insert(0, dict(name=c, channels=ch, samplers=sa))
    B.extend(bytes(-len(B) % 4)); j['buffers'][0]['byteLength'] = len(B); h = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); Path(ruta).write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28 + len(h) + len(B), len(h), 0x4e4f534a) + h + struct.pack('<II', len(B), 0x4e4942) + bytes(B))


def giro(eje, a, c): M = np.tile(np.eye(4), (len(a), 1, 1)); R = Rot.from_rotvec(np.radians(a)[:, None] * np.array(eje, float)).as_matrix(); M[:, :3, :3] = R; M[:, :3, 3] = np.array(c) - R @ np.array(c); return M


def bajo(m, n):
    """Huesos que cuelgan de los que empiezan por n (ellos incluidos)."""
    r = [i for i, x in enumerate(m.nombres) if x.startswith(tuple(n))]; return [i for i in range(len(m.nombres)) if any(t.antepasado(m.padre, i, k) for k in r)]


def local(m, G, giros):
    """giros: {comienzo del nombre: (eje del mundo, grados por fotograma)}, sobre la postura de cada fotograma."""
    L = m.locales(G)
    for k, (eje, a) in giros.items():
        for i, n in enumerate(m.nombres):
            if n.startswith(k): R0 = glb.rigida(G[0, i])[:3, :3]; L[:, i, :3, :3] = L[:, i, :3, :3] @ Rot.from_rotvec(np.radians(np.broadcast_to(a, len(G)))[:, None] * (R0.T @ np.array(eje, float))).as_matrix()
    return m.globales(L)


def tumba(m, g, seg, ang, giros=None, brinco=0.):
    """Pierde pie, cae de lado y rebota un poco."""
    n = round(seg * FPS); u = np.linspace(0, 1, n + 1); a = np.where(u < .12, -.06 * np.sin(np.pi * u / .12), 0) + np.interp(u, [0, .12, .60, 1], [0, 0, 1, 1]); q = np.clip((u - .12) / .48, 0, 1); a = np.where((u >= .12) & (u <= .60), q ** 2.1, a); a = a - np.where(u > .60, .07 * np.sin(np.pi * np.clip((u - .60) / .26, 0, 1)), 0); G = np.tile(g, (n + 1, 1, 1, 1)); e = sm(.05, .75, u); G = local(m, G, {k: (x, np.array(y) * e) for k, (x, y) in (giros or {}).items()}); P = np.concatenate([m.piel(g, x) for x in m.mallas]); alto = np.ptp(P[:, 1]); G = giro((0, 0, 1), ang * a, (0, .3 * alto, P[:, 2].mean()))[:, None] @ G; G[..., 0, 3] -= np.sign(ang) * .25 * alto * a[:, None]; return t.apoyar(m, G)


def pez(m, g, col, seg=2.6):
    """Coletea cada vez menos y se queda panza arriba."""
    n = round(seg * FPS); u = np.linspace(0, 1, n + 1); f = np.exp(-3.2 * u) * np.sin(2 * np.pi * 4.5 * u) * (1 - sm(.6, .9, u)); G = np.tile(g, (n + 1, 1, 1, 1)); G = local(m, G, {c: ((0, 1, 0), 15 * f * (.5 + .5 * k)) for k, c in enumerate(col)}); c = np.concatenate([m.piel(g, x) for x in m.mallas]).mean(0); a = 172 * sm(.12, .95, u); return giro((0, 0, 1), a, c)[:, None] @ giro((1, 0, 0), -9 * sm(.2, .9, u), c)[:, None] @ G


def sacude(m, g, seg, giros, retro=(0, 0, 0)):
    n = round(seg * FPS); u = np.linspace(0, 1, n + 1); a = clave(u, (0, 0), (.16, 1), (.45, .38), (.70, -.08), (1, 0)); G = local(m, np.tile(g, (n + 1, 1, 1, 1)), {k: (x, y * a) for k, (x, y) in giros.items()}); G[..., :3, 3] += a[:, None, None] * np.array(retro); return G


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
def nuevos(m, x, q):
    """Los clips que le faltan. x: ficha del catalogo; q: su conducta."""
    n = m.nombres; ref = next(c for c in ('posado', 'quieta', 'reposo', 'planear', 'nadar') if c in m.clips); g = m.clips[ref][0]; P = np.concatenate([m.piel(g, z) for z in m.mallas]); H = np.ptp(P[:, 1]); o = {}; hay = lambda k: any(z.startswith(k) for z in n)
    if hay('spine_01_') and hay('hock_helper'):      # lobos, coyote y zorros: los del uapiti
        u = glb.leer(SAL / 'uapiti.glb', 'todos'); C, _ = t.traspasar(m, t.LOBO, u, t.UAPITI, {'herido': 'herido', 'morir': 'morir'}, ritmo=dict(herido=.7, morir=.85)); return {c: C[c] for c in C if c not in m.clips}, ref
    if hay('columna_00'): col = [f'columna_0{k}' for k in range(1, 6)]; d = lambda s: {c: (Y, s * (3 + 2.2 * k)) for k, c in enumerate(col)}; o = dict(morir=pez(m, g, col), herido=sacude(m, g, .45, d(1)))
    elif hay('ala_0_izq'): al = {f'ala_{k}_{l}': (Z, s * (12 + 6 * k)) for k in range(3) for l, s in (('izq', -1), ('der', 1))}; o = dict(morir=pez(m, g, []), herido=sacude(m, g, .5, al))
    elif hay('dorsal') and hay('cola_1'): o = dict(morir=tumba_agua(m, g), herido=sacude(m, g, .45, {'cuerpo': (X, -14.), 'cola_1': (X, 25.), 'cola_2': (X, 25.)}))
    elif hay('Neck1_') and hay('LegR1'):      # gansos y patos
        cu = {k: (Y, 10.) for k in ('Neck1', 'Neck2', 'Neck3', 'Neck4')}; o = dict(morir=tumba(m, g, .95, -86, {k: (X, 20.) for k in ('Neck1', 'Neck2', 'Neck3', 'Neck4', 'Neck5')} | {'LegR1': (X, 25.), 'LegL1': (X, 10.)}), herido=sacude(m, g, .5, cu | {'Spine': (X, -7.)}, (0, -.02 * H, -.03 * H)))
    elif hay('plegada_izq'):      # aves que se posan
        o = dict(morir=tumba(m, g, .9, -92, {'cuello': (X, 26.), 'cabeza': (X, 22.), 'pata_izq': (X, 26.), 'pata_der': (X, 44.), 'pie_': (X, 38.), 'cola': (X, 8.)}), herido=sacude(m, g, .45, {'cuerpo': (X, -9.), 'cuello': (X, -10.), 'cabeza': (Y, 26.), 'pata_': (X, 9.)}, (0, -.03 * H, -.05 * H)))
    elif hay('humero_izq'):      # vencejo y pinguino, siempre en el aire o en el agua
        ag = 'nadar' in m.clips; al = {f'{b}_{l}': (Z, s * a) for b, a in (('humero', 24.), ('cubito', 30.)) for l, s in (('izq', 1), ('der', -1))}; o = dict(morir=pez(m, g, ['cuello', 'cola'], 2.4) if ag else tumba(m, g, .8, -100, al), herido=sacude(m, g, .4, {'cuerpo': (X, -12.), 'cabeza': (Y, 22.)}))
    elif hay('pelvis_L') and hay('r_toe'): o = dict(morir=tumba(m, g, .75, 180, {'shin_L': (X, 25.), 'shin_R': (X, 25.), 'foot_': (X, -20.)}), herido=sacude(m, g, .4, {'spine_01': (X, -8.), 'spine_003': (X, -10.)}))
    elif hay('raiz') and hay('oreja_i'): o = dict(morir=tumba(m, g, .7, -88, {'cabeza': (X, 14.)}), herido=sacude(m, g, .4, {'lomo': (Y, 14.), 'cuello': (Y, 20.), 'cabeza': (X, -16.)}))
    elif hay('Bip01'): o = dict(herido=sacude(m, g, .6, {'Bip01_Spine1': (X, -5.), 'Bip01_Neck': (Y, 14.), 'Bip01_Head': (X, -16.), 'BN_Tail': (Y, 9.)}, (0, -.015 * H, -.03 * H)))
    return {c: G for c, G in o.items() if c not in m.clips}, ref


def tumba_agua(m, g): n = 78; u = np.linspace(0, 1, n + 1); c = np.concatenate([m.piel(g, x) for x in m.mallas]).mean(0); G = local(m, np.tile(g, (n + 1, 1, 1, 1)), {f'cola_{k}': (X, 18. * sm(.1, .8, u)) for k in range(1, 5)}); return giro(Z, 95 * sm(.05, .95, u), c)[:, None] @ G


def hacer(id):
    cat = {x['id']: x for x in json.loads((SAL / 'catalogo.json').read_text())}; x = cat[id]; m = glb.leer(SAL / f'{id}.glb', 'todos'); C, ref = nuevos(m, x, None)
    if not C: return id, [], 'nada que anadir'
    R = m.clips[ref][0]; ok = []
    for v in VERS:
        r = SAL / f'{v}{id}.glb'
        if not r.exists(): continue
        b = glb.leer(r, 'todos') if v else m; q = [m.nombres.index(n) for n in b.nombres]; D = np.linalg.inv(R[q]) @ b.clips[ref][0]; anadir(r, {c: G[:, q] @ D for c, G in C.items()}, b.nombres, m.fps if 'columna' not in m.nombres[0] and any('hock' in n for n in m.nombres) else FPS, 1 if 'lejos' not in v else 2); ok.append(v or 'real')
    return id, list(C), f"{id}: {', '.join(C)} en {len(ok)} versiones"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    p = SAL / 'catalogo.json'; cat = json.loads(p.read_text()); ids = sys.argv[1:] or [x['id'] for x in cat if not {'morir', 'herido'} <= set(x['clips'])]
    with ProcessPoolExecutor(3) as ex:
        for id, C, s in ex.map(hacer, ids):
            print(s, flush=True); x = next(x for x in cat if x['id'] == id)
            if C: x['clips'] = [*(c for c in C if c not in x['clips']), *x['clips']]; x['una'] = list(dict.fromkeys([*x.get('una', []), *C]))
    p.write_text(json.dumps(cat, ensure_ascii=False, indent=0))
