"""Prepara las montañas, árboles y piedras de MontanasParaGodot para TerraForja.

Uso: python3 tools/paquetes.py <carpeta_del_zip>
- public/paquetes/: archivos originales, que se copian tal cual al exportar a Godot.
- public/relieves/: alturas (float16) para usarlas como mapa o como sello.
- public/modelos/propio_*.glb: versión ligera para el editor, Unity y Unreal.
"""
import io, json, os, re, shutil, struct, sys

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, zoom

SRC = sys.argv[1]
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')


def read_glb(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:]


class Glb:
    def __init__(self):
        self.bin = bytearray(); self.j = dict(asset={'version': '2.0'}, scene=0, scenes=[{'nodes': [0]}], nodes=[{'mesh': 0}], meshes=[{'primitives': []}], accessors=[], bufferViews=[], materials=[], images=[], textures=[], samplers=[{'wrapS': 10497, 'wrapT': 10497, 'magFilter': 9729, 'minFilter': 9987}])

    def view(self, data):
        self.bin += b'\0' * (-len(self.bin) % 4)
        self.j['bufferViews'].append({'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}); self.bin += data
        return len(self.j['bufferViews']) - 1

    def accessor(self, a, kind):
        a = np.ascontiguousarray(a); acc = {'bufferView': self.view(a.tobytes()), 'componentType': 5126 if a.dtype == np.float32 else 5125, 'count': len(a), 'type': kind}
        if kind == 'VEC3': acc.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        self.j['accessors'].append(acc); return len(self.j['accessors']) - 1

    def image(self, img, jpg=False):
        f = io.BytesIO(); img.convert('RGB' if jpg else 'RGBA').save(f, 'JPEG' if jpg else 'PNG', quality=88)
        self.j['images'].append({'bufferView': self.view(f.getvalue()), 'mimeType': 'image/jpeg' if jpg else 'image/png'})
        self.j['textures'].append({'source': len(self.j['images']) - 1, 'sampler': 0}); return len(self.j['textures']) - 1

    def part(self, pos, nor, uv, idx, material):
        self.j['materials'].append(material)
        self.j['meshes'][0]['primitives'].append({'attributes': {'POSITION': self.accessor(pos.astype('<f4'), 'VEC3'), 'NORMAL': self.accessor(nor.astype('<f4'), 'VEC3'), 'TEXCOORD_0': self.accessor(uv.astype('<f4'), 'VEC2')}, 'indices': self.accessor(idx.astype('<u4'), 'SCALAR'), 'material': len(self.j['materials']) - 1})

    def save(self, path):
        self.bin += b'\0' * (-len(self.bin) % 4); self.j['buffers'] = [{'byteLength': len(self.bin)}]
        t = json.dumps({k: v for k, v in self.j.items() if v != []}, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
        open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(t) + len(self.bin)) + struct.pack('<I', len(t)) + b'JSON' + t + struct.pack('<I', len(self.bin)) + b'BIN\0' + bytes(self.bin))


def fetch(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); size = np.dtype(t).itemsize * c; stride = v.get('byteStride') or size
    raw = np.frombuffer(b, 'u1', stride * (a['count'] - 1) + size, off); out = np.lib.stride_tricks.as_strided(raw, (a['count'], size), (stride, 1)).copy().view(t)
    return out if c > 1 else out[:, 0]


def tree(name):
    base = f'{SRC}/naturaleza/arboles/{name}'; j, b = read_glb(base + '_mallas.glb'); g = Glb()
    node = next(n for n in j['nodes'] if n.get('name') == 'LOD1')
    tex = {'Corteza': g.image(Image.open(base + '_corteza.png'), True), 'Hojas': g.image(Image.open(base + '_hojas.png'))}
    for p in j['meshes'][node['mesh']]['primitives']:
        kind = j['materials'][p['material']]['name']; A = p['attributes']; uv = fetch(j, b, A['TEXCOORD_0']) if 'TEXCOORD_0' in A else np.zeros((j['accessors'][A['POSITION']]['count'], 2))
        m = {'name': kind, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.9}}
        if kind == 'Copa': m['pbrMetallicRoughness']['baseColorFactor'] = [float(v) for v in re.search(r'tono = Vector3\((.*?)\)', open(base + '_juego.tscn').read())[1].split(',')] + [1]
        else: m['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex[kind]}
        if kind == 'Hojas': m.update(alphaMode='MASK', alphaCutoff=0.4, doubleSided=True)
        g.part(fetch(j, b, A['POSITION']), fetch(j, b, A['NORMAL']), uv, fetch(j, b, p['indices']), m)
    g.save(f'{PUB}/modelos/propio_{name}.glb')


MOUNTAINS = {'montana_cascadas': (1600, 9999, (0.19, 0.31, 0.21), (0.50, 0.62, 0.29), (0.44, 0.46, 0.49)), 'montana_nevada': (1600, 240, (0.19, 0.31, 0.25), (0.45, 0.58, 0.33), (0.42, 0.47, 0.54)), 'fiordo': (2400, 262, (0.2, 0.33, 0.21), (0.5, 0.65, 0.27), (0.43, 0.45, 0.48)), 'lago_entre_colinas': (1600, 9999, (0.2, 0.33, 0.21), (0.5, 0.65, 0.27), (0.43, 0.45, 0.48))}
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def mountain(name):
    side, snow, forest, grass, rock = MOUNTAINS[name]
    h = np.fromfile(f'{SRC}/montanas/datos/{name}_alturas.bin', '<f2').astype(np.float32); m = int(len(h) ** 0.5); h = h.reshape(m, m)
    shutil.copy(f'{SRC}/montanas/datos/{name}_alturas.bin', f'{PUB}/relieves/{name}.f16')
    # Color del shader original, simplificado y fijado en una imagen.
    R = 1024; k = R / m; H = zoom(h, k, order=1); nm = np.asarray(Image.open(f'{SRC}/montanas/datos/{name}_normal.png').convert('RGB').resize((R, R), Image.LANCZOS)) / 127.5 - 1; mask = np.asarray(Image.open(f'{SRC}/montanas/datos/{name}_mascara.png').convert('RGB').resize((R, R), Image.LANCZOS)) / 255
    ny = np.sqrt(np.clip(1 - nm[..., 0] ** 2 - nm[..., 1] ** 2, 0.0025, 1)); rng = np.random.default_rng(3)
    noise = lambda s: np.clip(zoom(rng.random((s, s)), R / s, order=3)[:R, :R], 0, 1)
    a, b, d = noise(12), noise(60), noise(400); mix = lambda x, y, t: x * (1 - t[..., None]) + y * t[..., None]; C = lambda c: np.array(c, float)
    c = mix(C(grass) * 0.75 * np.ones((R, R, 3)), C(grass) * 1.1 * np.ones((R, R, 3)), b) * (0.8 + 0.4 * d)[..., None]
    c = mix(c, C(forest) * (0.6 + 0.9 * d)[..., None], (1 - smooth(170, 240, H + (a - 0.5) * 120)) * smooth(0.24, 0.38, ny) * smooth(0.4, 0.55, a * 0.4 + b * 0.6) * 0.95)
    c = mix(c, C(rock) * (0.6 + 0.8 * (b * 0.5 + d * 0.5))[..., None], 1 - smooth(0.36, 0.54, ny + (b - 0.5) * 0.2)); c *= (0.55 + 0.63 * mask[..., 2])[..., None]
    c = mix(c, C((0.85, 0.89, 0.94)) * np.ones((R, R, 3)), smooth(snow, snow + 54, H + (b - 0.5) * 100) * smooth(0.44, 0.64, ny)); c = mix(c, C((0.88, 0.93, 0.96)) * np.ones((R, R, 3)), smooth(0.12, 0.6, mask[..., 0]) * smooth(1, 6, H) * 0.92)
    img = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8))
    n = 193 if name == 'fiordo' else 129; wall = name.startswith('montana_'); lim = 400 if wall else side / 2
    xs = np.linspace(-side / 2, side / 2, n); zs = xs[np.abs(xs) <= lim + 1]; Z, X = np.meshgrid(zs, xs, indexing='ij'); at = lambda f, z, x: map_coordinates(f, [(z / side + 0.5) * f.shape[0] - 0.5, (x / side + 0.5) * f.shape[1] - 0.5], order=1, mode='nearest')
    Y = at(h, Z, X); pos = np.stack([X, Y, Z], -1).reshape(-1, 3); N = np.stack([at(nm[..., 0], Z, X), at(ny, Z, X), at(nm[..., 1], Z, X)], -1).reshape(-1, 3); N /= np.linalg.norm(N, axis=1, keepdims=True); uv = np.stack([X / side + 0.5, Z / side + 0.5], -1).reshape(-1, 2)
    r, q = len(zs), n; i = (np.arange(r - 1)[:, None] * q + np.arange(q - 1)).ravel(); idx = np.stack([i, i + q, i + 1, i + 1, i + q, i + q + 1], -1)
    if wall: idx = idx[(Y.ravel()[idx] > -13.5).any(1)]
    g = Glb(); g.part(pos, N, uv, idx.ravel(), {'name': 'Relieve', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.95, 'baseColorTexture': {'index': g.image(img, True)}}})
    if not wall:
        s = side / 2; g.part(np.array([[-s, 0, -s], [-s, 0, s], [s, 0, -s], [s, 0, s]]), np.tile([0, 1.0, 0], (4, 1)), np.zeros((4, 2)), np.array([0, 1, 2, 2, 1, 3]), {'name': 'Agua', 'alphaMode': 'BLEND', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.1, 'baseColorFactor': [0.03, 0.16, 0.25, 0.85]}})
    g.save(f'{PUB}/modelos/propio_{name}.glb')


for d in ('paquetes', 'relieves'): os.makedirs(f'{PUB}/{d}', exist_ok=True)
for t in ('abedul_b', 'pino', 'pino_b', 'roble', 'verde'): tree(t)
for m in MOUNTAINS: mountain(m)
shutil.copy(f'{SRC}/construcciones/rocas_LOD1.glb', f'{PUB}/modelos/propio_rocas.glb')
files = []
for d in ('montanas', 'naturaleza', 'construcciones'):
    for r, _, fs in os.walk(f'{SRC}/{d}'):
        for f in sorted(fs):
            rel = os.path.relpath(f'{r}/{f}', SRC).replace(os.sep, '/')
            if rel.endswith('_alturas.bin'): continue  # ya están en relieves/
            os.makedirs(os.path.dirname(f'{PUB}/paquetes/{rel}'), exist_ok=True); shutil.copy(f'{r}/{f}', f'{PUB}/paquetes/{rel}'); files.append(rel)
json.dump(sorted(files), open(f'{PUB}/paquetes/indice.json', 'w'))
cat = json.load(open(f'{PUB}/catalogo.json')); cat['models'] = [m for m in cat['models'] if not m['id'].startswith('propio_')]
own = [('pino', 'Pino', 'Mis árboles'), ('pino_b', 'Pino joven', 'Mis árboles'), ('abedul_b', 'Abedul', 'Mis árboles'), ('roble', 'Roble', 'Mis árboles'), ('verde', 'Árbol verde', 'Mis árboles'), ('rocas', 'Rocas', 'Mis árboles'), ('montana_cascadas', 'Muralla con cascadas', 'Montañas de fondo'), ('montana_nevada', 'Muralla nevada', 'Montañas de fondo'), ('fiordo', 'Fiordo', 'Montañas de fondo'), ('lago_entre_colinas', 'Lago entre colinas', 'Montañas de fondo')]
SCENE = lambda i: f'montanas/{i}.tscn' if i in MOUNTAINS else 'construcciones/rocas.tscn' if i == 'rocas' else f'naturaleza/arboles/{i}_juego.tscn'
cat['models'] = [{'id': f'propio_{i}', 'name': n, 'cat': c, 'scale': 1, 'solid': True, 'pack': SCENE(i), **({'hidden': True} if i in MOUNTAINS else {})} for i, n, c in own] + cat['models']
json.dump(cat, open(f'{PUB}/catalogo.json', 'w'), ensure_ascii=False, separators=(',', ':'))
