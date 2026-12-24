"""Hace que los ojos dibujados del estilo anime se muevan con la piel que los rodea.

    python fijar_ojos.py modelos/anime/*.glb          # corrige los archivos, sin tocar nada mas que los huesos del ojo
    python fijar_ojos.py --medir modelos/anime/*.glb  # solo dice cuanto resbala cada ojo (en % de su radio)

Cada punto de piel cercano dice adonde iria el ojo si siguiera sus huesos; se usa el que mejor representa a todos.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
import glb


def plan(m):
    """Por cada malla 'ojo': (error actual, error corregido, huesos, pesos)."""
    piel = [x for x in m.mallas if not x['mat']['nombre'].startswith(('ojo', 'linea', 'mechones'))]; V, J, W = (np.concatenate([x[k] for x in piel]) for k in 'vjw')
    K = np.concatenate([H[np.linspace(0, len(H) - 1, 14).astype(int)] for H in m.clips.values()]) @ np.linalg.inv(m.G0); sal = []
    for x in (x for x in m.mallas if x['mat']['nombre'] == 'ojo'):
        v = x['v']; c = (v.min(0) + v.max(0)) / 2; R = np.linalg.norm(v - c, axis=1).max() / 2 ** .5; q = np.stack([v[8 * 17 + 8], v[8 * 17], v[8]]); d = np.linalg.norm(V - c, axis=1); lim = np.sort(d)[min(24, len(d) - 1)]; k = np.flatnonzero((d > .75 * R) & (d < max(2 * R, lim * 1.2))); k = k[np.linspace(0, len(k) - 1, min(len(k), 160)).astype(int)]
        va = lambda j, w: np.einsum('nk,tnkab,pb->ntpa', w, K[:, j][..., :3, :], np.c_[q, np.ones(3)])      # donde acaba el ojo en cada momento segun cada punto
        P = va(J[k], W[k]).reshape(len(k), -1, 3); D = np.linalg.norm(P[:, None] - P[None], axis=3).mean(2); i = D.sum(1).argmin(); cerca = np.argsort(D[i])[:max(3, len(k) // 4)]; T = np.zeros(len(m.nombres)); np.add.at(T, J[k][cerca], W[k][cerca]); b = np.argsort(-T)[:4]; w = T[b] / T[b].sum(); b = np.where(w > 0, b, 0)
        e = lambda j, w: float(np.linalg.norm(va(j[None], w[None])[0].reshape(-1, 3) - np.median(P, 0), axis=1).max() / R * 100); sal.append((e(x['j'][0], x['w'][0]), e(b, w), b, w))
    return sal


def fijar(ruta, escribir=True):
    """Cambia en el propio archivo los huesos y pesos de los ojos que resbalan. Devuelve los errores antes y despues."""
    m = glb.leer(ruta, 'todos'); L = plan(m); b = bytearray(Path(ruta).read_bytes()); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o0 = 28 + n; hueso = {j['nodes'][k]['name']: i for i, k in enumerate(j['skins'][0]['joints'])}
    prim = [p for x in j['meshes'] for p in x['primitives'] if j['materials'][p['material']]['name'] == 'ojo']; assert len(prim) == len(L); r = []
    for p, (antes, desp, h, w) in zip(prim, L):
        r.append((round(antes, 1), round(min(antes, desp), 1)))
        if desp > antes * .8: continue
        ids = [hueso[m.nombres[i]] if q > 0 else 0 for i, q in zip(h, w)]
        for atr, dat in (('JOINTS_0', ids), ('WEIGHTS_0', w)):
            a = j['accessors'][p['attributes'][atr]]; v = j['bufferViews'][a['bufferView']]; letra, tope = {5121: ('B', 255), 5123: ('H', 65535), 5126: ('f', 1)}[a['componentType']]; fmt = '<4' + letra
            if atr == 'WEIGHTS_0' and letra != 'f': dat = np.round(w * tope).astype(int); dat[0] += tope - dat.sum()
            paso = v.get('byteStride') or struct.calcsize(fmt); ini = o0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)
            for k in range(a['count']): struct.pack_into(fmt, b, ini + k * paso, *(map(float if letra == 'f' else int, dat)))
    if escribir: Path(ruta).write_bytes(b)
    return r


def mismo_ritmo(ruta, real):
    """Ajusta en el propio archivo la duracion de cada clip a la del modelo realista."""
    def abrir(r): b = bytearray(Path(r).read_bytes()); n = struct.unpack('<I', b[12:16])[0]; return b, n, json.loads(b[20:20 + n])
    dur = lambda j, a: max(j['accessors'][s['input']]['max'][0] for s in a['samplers']); q = abrir(real)[2]; R = {a['name']: dur(q, a) for a in q['animations']}; b, n, j = abrir(ruta); o0 = 28 + n; r = []
    for a in j['animations']:
        k = R[a['name']] / dur(j, a)
        if abs(k - 1) < .005: continue
        r.append((a['name'], round(k, 2)))
        for i in {s['input'] for s in a['samplers']}:
            c = j['accessors'][i]; ini = o0 + j['bufferViews'][c['bufferView']].get('byteOffset', 0) + c.get('byteOffset', 0); t = (np.frombuffer(b, '<f4', c['count'], ini) * k).astype('<f4'); b[ini:ini + 4 * len(t)] = t.tobytes(); c['min'], c['max'] = [float(t.min())], [float(t.max())]
    if r: h = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); d = bytes(b[20 + n:]); Path(ruta).write_bytes(struct.pack('<4sIIII', b'glTF', 2, 20 + len(h) + len(d), len(h), 0x4e4f534a) + h + d)
    return r


def uno(a): return Path(a[0]).stem, fijar(*a)


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    med = '--medir' in sys.argv; f = [x for x in sys.argv[1:] if x != '--medir']
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(uno, [(x, not med) for x in f], chunksize=2))
    for i, r in sorted(R, key=lambda x: -max(e[0] for e in x[1])): print(i, r)
