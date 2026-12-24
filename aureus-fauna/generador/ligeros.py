"""Versiones ligeras para juegos de los animales mas pesados: modelos/ligeros/<id>.glb.

    python ligeros.py [ids]

Quita parte de las plumas o mechones y ensancha los que quedan, simplifica el resto de la malla,
baja las texturas a 512 y guarda uno de cada dos fotogramas. Mismo esqueleto y mismas animaciones.
Se ejecuta al final, cuando el modelo completo ya esta en modelos/.
"""
import json, struct, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import glb
from importar import SAL, aligerar

LOBO = dict(Wolf_Fur=('piezas', .34, 1.5), Wolf_Head=('malla', .40), Wolf_Mouth=('malla', .30), Wolf_Eye=('malla', .40), Wolf_Skin=('malla', .60))
# plumas: (parte que se conserva de las pequenas, cuanto se ensanchan)
L = {'aguila': dict(plumas=('plumas', .40, 1.45), detalle=('malla', .35), ojos=('malla', .25)), **{i: LOBO for i in ('lobo_gris', 'lobo_artico', 'lobo_negro', 'coyote', 'zorro_rojo', 'zorro_artico')}}


def aclarar(x, p, e, grandes=0):
    """Conserva una parte p de las piezas sueltas y ensancha e veces las que quedan. Las `grandes` (mayor tamano) no se tocan."""
    n = len(x['v']); f = x['f']; a = np.r_[f[:, :2], f[:, 1:]]; k, l = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), (n, n)), False); c = np.stack([np.bincount(l, x['v'][:, q], k) for q in range(3)], 1) / np.bincount(l, minlength=k)[:, None]; r = np.zeros(k); np.maximum.at(r, l, np.linalg.norm(x['v'] - c[l], axis=1))
    g = r > np.quantile(r, 1 - grandes) if grandes else np.zeros(k, bool); t = np.bincount(l[f[:, 0]], minlength=k); g = g | (t > 200)
    # Reparto parejo: se ordenan las piezas por una curva en el espacio y se toma una de cada 1/p.
    q = ((c - c.min(0)) / np.ptp(c, 0).max() * 63).astype(int); z = sum(((q[:, d] >> b) & 1) << (3 * b + d) for b in range(6) for d in range(3)); o = np.argsort(z, kind='stable'); o = o[~g[o]]; v = np.zeros(k, bool); v[o] = np.floor(np.arange(1, len(o) + 1) * p) > np.floor(np.arange(len(o)) * p); s = np.where(v & ~g, e, 1.)
    x['v'] = c[l] + (x['v'] - c[l]) * s[l][:, None]; f = f[(v | g)[l[f[:, 0]]]]; u, i = np.unique(f, return_inverse=True); x['f'] = i.reshape(-1, 3)
    for h in {'v', 'n', 'uv', 'j', 'w', 'c'} & set(x): x[h] = x[h][u]


def hacer(id):
    ruta = SAL / f'{id}.glb'; b = ruta.read_bytes(); j = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); m = glb.leer(ruta, 'todos'); antes = sum(len(x['f']) for x in m.mallas)
    for x in m.mallas:
        o = L[id][x['mat']['nombre']]
        if o[0] == 'malla': aligerar(x, o[1])
        elif o[0] == 'piezas': aclarar(x, o[1], o[2])
        else: aclarar(x, o[1], o[2], .06); aligerar(x, .62)
    m.mallas = [x for x in m.mallas if len(x['f'])]; (SAL / 'ligeros').mkdir(exist_ok=True); d = SAL / 'ligeros' / f'{id}.glb'; cat = next(x for x in json.loads((SAL / 'catalogo.json').read_text()) if x['id'] == id); glb.guardar(m, d, j['asset'].get('extras'), 512, cat['clips'][-1], 2)
    return f"{id}: {antes} -> {sum(len(x['f']) for x in m.mallas)} triangulos, {len(b) / 1e6:.1f} -> {d.stat().st_size / 1e6:.1f} MB"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as ex:
        for t in ex.map(hacer, sys.argv[1:] or list(L)): print(t, flush=True)
    p = SAL / 'catalogo.json'; c = json.loads(p.read_text())
    for x in c:
        x.pop('ligera', None)
        if (SAL / 'ligeros' / f"{x['id']}.glb").exists(): x['ligera'] = True
    p.write_text(json.dumps(c, ensure_ascii=False, indent=0))
