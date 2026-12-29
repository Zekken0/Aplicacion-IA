"""Junta los pesos de un mismo hueso repetido en un punto (glTF no lo permite). python repetidos.py [archivos]"""
import json, struct, sys
from pathlib import Path
import numpy as np


def arreglar(r):
    b = bytearray(Path(r).read_bytes()); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n; t = 0; vistos = set()
    def ver(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; d = np.dtype({5121: '<u1', 5123: '<u2', 5126: '<f4'}[a['componentType']]); p = v.get('byteStride') or 4 * d.itemsize
        return np.ndarray((a['count'], 4), d, b, o + v.get('byteOffset', 0) + a.get('byteOffset', 0), (p, d.itemsize))
    for m in j['meshes']:
        for p in m['primitives']:
            q = p['attributes']; c = (q.get('JOINTS_0'), q.get('WEIGHTS_0'))
            if c[0] is None or c in vistos: continue
            vistos.add(c); J, W = ver(c[0]), ver(c[1])
            for x in range(4):
                for y in range(x + 1, 4):
                    k = (J[:, x] == J[:, y]) & ((W[:, y] > 0) | (J[:, y] > 0)); t += int((k & (W[:, y] > 0)).sum()); W[k, x] += W[k, y]; W[k, y] = 0; J[k, y] = 0
            z = W == 0; J[z] = 0
    if t: Path(r).write_bytes(b)
    return t


if __name__ == '__main__':
    M = Path(__file__).parent.parent / 'modelos'
    for r in sys.argv[1:] or sorted(M.rglob('*.glb')):
        t = arreglar(r)
        if t: print(r, t)
