"""Prepara web/img/hojas.jpg y web/js/hojas.js: ocho hojas enderezadas en una sola textura y su contorno.
Uso: python3 tools/hojas.py CARPETA    (necesita numpy, scipy y pillow)
CARPETA lleva las imágenes 1K *_diff_1k.png y *_alpha_1k.png de Poly Haven (CC0):
calathea_orbifolia_01, anthurium_botany_01, potted_plant_01, potted_plant_02, pachira_aquatica_01 y fern_02.
La sansevieria y la haworthia se dibujan aquí."""
import glob, json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); W, H = 256, 512
T = 1 - (1 - np.linspace(0, 1, 13)) ** 1.5  # alturas del contorno, más juntas hacia la punta
# nombre: archivo, nacimiento de la hoja, punta, caída de los lóbulos, semiancho máximo (en largos de hoja), claridad
FOTOS = {
    'calathea': ('calathea_orbifolia_01', (246, 420), (210, 26), .12, .62, 1.35),
    'anturio': ('anthurium_botany_01', (72, 104), (463, 170), 0, .34, 1.55),
    'singonio': ('potted_plant_02_leaves', (632, 858), (636, 470), .5, .8, 1.05),
    'begonia': ('potted_plant_01_leaves', (640, 624), (645, 386), .3, .95, 1.15),
    'pachira': ('pachira_aquatica_01_leaves', (287, 380), (206, 53), 0, .3, 1.45),
    'helecho': ('fern_02', (811, 890), (797, 121), 0, .13, 1.3),
}
def lee(n, k): return np.array(Image.open(glob.glob(f'{SRC}/**/{n}_{k}_1k.png', recursive=True)[0]).convert('RGB' if k == 'diff' else 'L')).astype(float)
def foto(n, a, b, k, w, luz):
    rgb, al = lee(n, 'diff'), lee(n, 'alpha') > 110; al = nd.binary_opening(al, iterations=1 if n == 'fern_02' else 4)
    near = nd.distance_transform_edt(~al, return_distances=False, return_indices=True); fondo = rgb[al].mean(0) * .72; hueco = ~al; rgb = rgb[near[0], near[1]]  # el color sigue fuera del borde
    if n == 'fern_02': rgb[hueco] = fondo
    a, b = np.array(a, float), np.array(b, float); up = b - a; side = np.array([-up[1], up[0]])
    v, u = np.mgrid[0:H, 0:W]; u = ((u + .5) / W * 2 - 1) * w; v = 1.02 - (v + .5) / H * 1.04; y = v - k * np.abs(u)  # la fila sigue la caída de los lóbulos
    if n == 'fern_02':  # se endereza el nervio
        m = nd.map_coordinates(al.astype(float), (a[1] + up[1] * y + side[1] * u, a[0] + up[0] * y + side[0] * u), order=1); c = (m * u).sum(1) / np.maximum(m.sum(1), 1e-6); c[m.sum(1) < 4] = 0; u = u + nd.gaussian_filter1d(c, 22)[:, None]
    P = lambda u, y: (a[1] + up[1] * y + side[1] * u, a[0] + up[0] * y + side[0] * u)
    im = np.stack([nd.map_coordinates(rgb[..., c], P(u, y), order=1, mode='nearest') for c in range(3)], -1); im = 255 * (im / 255) ** (1 / luz)
    if n.startswith(('anthurium', 'calathea')): g = im.mean(-1, keepdims=True); im = np.clip(g + (im - g) * 1.45, 0, 255) * [.82, 1.04, .8]  # más verdes
    m = nd.map_coordinates(al.astype(float), P(u, y), order=1) > .5; mid, out = W // 2, []
    for t in T:
        row, q = m[int(min(H - 1, max(0, (1.02 - min(.985, max(.015, t))) / 1.04 * H)))], []
        for d in (-1, 1):
            last, gap = 0, 0
            for i in range(2, mid):
                if row[mid + d * i]: last, gap = i, 0
                else:
                    gap += 1
                    if last and gap > 7 or gap > 24: break
            q.append(round(max(.004, last / mid * w), 3))
        out.append(q)
    q = np.array(out); q = np.minimum(q, q[:, ::-1] * 1.1); q = nd.median_filter(q, (3, 1), mode='nearest') * .97; q[-1] = .003
    if n == 'fern_02': q = np.interp(T, [0, .12, .35, .7, .9, 1], [.03, .062, .068, .055, .03, .004])[:, None].repeat(2, 1)
    out = q.round(3).tolist()
    return im, {'k': k, 'w': w, 'p': out}
def dibujo(n):
    r = np.random.default_rng(7); v, u = np.mgrid[0:H, 0:W]; u = (u + .5) / W * 2 - 1; v = 1 - (v + .5) / H
    noise = nd.gaussian_filter(r.standard_normal((H, W)), (5, 16)); noise /= noise.std(); fina = nd.gaussian_filter(r.standard_normal((H, W)), (40, .8)); fina /= fina.std()
    if n == 'sansevieria':
        w = .07; p = w * np.interp(T, [0, .15, .35, .6, .8, .92, 1], [.55, .74, .95, 1, .82, .5, .05]); u = u * w / np.interp(v, T, p); s = np.sin(v * 95 + noise * 1.5 + np.abs(u) * 2) * .5 + .5; c = np.array([44, 74, 48]) * (1 - s[..., None] ** 2) + np.array([134, 158, 118]) * s[..., None] ** 2
        e = np.clip((np.abs(u) - .8 - noise * .02) / .06, 0, 1)[..., None]; c = c * (1 - e) + np.array([206, 196, 104]) * e
        p = [[q, q] for q in p]
    else:
        w = .17; s = np.clip((np.sin(v * 130 + noise * .5) - .55) * 5, 0, 1) * np.clip(1.1 - .5 * np.abs(np.sin(u * 16)), 0, 1); c = np.array([52, 92, 58]) * (1 - s[..., None]) + np.array([214, 224, 204]) * s[..., None]
        p = [[w * q] * 2 for q in np.interp(T, [0, .2, .45, .7, .9, 1], [.8, 1, .93, .64, .26, .03])]
    return np.clip(c + fina[..., None] * 5, 0, 255), {'k': 0, 'w': w, 'p': [[round(a, 4), round(b, 4)] for a, b in p]}

atlas, info = Image.new('RGB', (4 * W, 2 * H)), {}
for i, n in enumerate([*FOTOS, 'sansevieria', 'haworthia']):
    im, d = foto(*FOTOS[n]) if n in FOTOS else dibujo(n); atlas.paste(Image.fromarray(np.clip(im, 0, 255).astype('uint8')), (i % 4 * W, i // 4 * H)); info[n] = {'c': i, **d}
    info[n]['color'] = '#' + ''.join(f'{int(x):02x}' for x in np.asarray(im)[H // 5:H * 4 // 5, W // 2 - 40:W // 2 + 40].mean((0, 1)))
atlas.save(os.path.join(HERE, '../web/img/hojas.jpg'), quality=88)
with open(os.path.join(HERE, '../web/js/hojas.js'), 'w') as f:
    f.write('// Generado por tools/hojas.py. Contorno de cada hoja: semianchos [izquierda, derecha] del nacimiento a la punta, en largos de hoja, a las alturas ALTURAS.\n// c: casilla de img/hojas.jpg (4 × 2); k: caída de los lóbulos; w: semiancho de la casilla; color: el medio.\nexport const ALTURAS = ' + json.dumps([round(t, 4) for t in T]) + ';\nexport const HOJAS = {\n')
    for n, d in info.items(): f.write(f'  {n}: {json.dumps(d, separators=(",", ":"))},\n')
    f.write('};\n')
