"""Prepara la biblioteca incluida (texturas y modelos) a partir de las descargas.

Uso: python3 tools/recursos.py <carpeta_de_descargas>
Espera ph/ + ph.json (Poly Haven), acg/ + acg.json (ambientCG), oga/ (OpenGameArt)
y kenney/nk (Nature Kit). Todas las fuentes son CC0.
"""
import json, os, re, struct, sys
from collections import Counter

import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public')
for d in ('texturas/mini', 'modelos/mini'):
    os.makedirs(f'{OUT}/{d}', exist_ok=True)

CATS = [
    ('Lava y luna', 'moon|lava|burned'), ('Nieve', 'snow|ice'),
    ('Suelos', 'asphalt|tile|brick|pavement|cobble|paving|road|floor_(?!peb)|medieval|pattern|pit_lane|concrete|planks'),
    ('Barro', 'mud|riverbed'), ('Bosque', 'forest|forrest|leaves|leaf(?!y)|wood_|moss(?!y_rock)|decay|snips'),
    ('Pasto', 'grass|coast_land'), ('Arena', 'sand(?!stone)|beach|coral|shell|desert'), ('Grava', 'gravel|pebble|small_rocks|rocks_ground|rocks\\d'),
    ('Roca', 'rock|stone|boulder|sandstone|crystal'), ('Tierra', ''),
]
DESC = [('aerial', 'a vista de pájaro'), ('moss', 'con musgo'), ('crack', 'con grietas'), ('dry', 'de zona seca'), ('leaves|leaf', 'con hojas'), ('red|laterite', 'de tono rojo'), ('wall|face', 'de pared'), ('path|trail', 'de sendero'), ('brick', 'de ladrillo'), ('cobble', 'de adoquín'), ('asphalt', 'de asfalto'), ('tile', 'de losas'), ('lava', 'lava'), ('ice', 'hielo'), ('moon', 'lunar'), ('coral', 'de coral'), ('shell', 'con conchas'), ('wood', 'con madera'), ('rocks?_ground|rocky', 'con rocas')]


def category(key):
    k = re.sub(r'(?<=[a-z])(?=[A-Z])', '_', key).lower()
    return next(c for c, p in CATS if re.search(p, k))


def describe(key):
    k = key.lower()
    return next((d for p, d in DESC if re.search(p, k)), '')


def painterly(img, r=5):
    """Filtro de Kuwahara continuo en los bordes: convierte la foto en pintura sin romper la repetición."""
    a = np.asarray(img.resize((512, 512), Image.LANCZOS).convert('RGB')).astype(np.float32) / 255
    for rad in (r, 3):
        lum = a.mean(2); best = np.full(lum.shape, np.inf, np.float32); out = np.zeros_like(a); size = rad + 1
        m = np.stack([uniform_filter(a[..., c], size, mode='wrap') for c in range(3)], -1)
        v = uniform_filter(lum ** 2, size, mode='wrap') - uniform_filter(lum, size, mode='wrap') ** 2
        h = size // 2
        for dy in (-h, h):
            for dx in (-h, h):
                vv = np.roll(v, (dy, dx), (0, 1)); k = vv < best; best[k] = vv[k]; out[k] = np.roll(m, (dy, dx), (0, 1))[k]
        a = out
    mean = a.mean((0, 1)); low = np.stack([uniform_filter(a[..., c], 129, mode='wrap') for c in range(3)], -1)
    a = mean + (a - low) * 0.8 + (low - mean) * 0.4  # menos manchas grandes, menos contraste
    g = a.mean(2, keepdims=True)
    a = np.clip(g + (a - g) * 1.6, 0, 1)
    return Image.fromarray((np.clip(a * 1.12 + 0.03, 0, 1) * 255).astype(np.uint8))


textures, credits, counter = [], [], Counter()


def add(img, tid, key, style, author, source, cat=None, size=1024):
    cat = cat or category(key); d = describe(key); d = '' if d == 'con rocas' and cat in ('Roca', 'Grava') else d; base = f'{cat} {d}' if d and d not in cat.lower() else cat
    counter[base, style] += 1
    textures.append({'id': tid, 'name': f'{base} {counter[base, style]}', 'style': style, 'cat': cat})
    credits.append((tid, author, source))
    if os.path.exists(f'{OUT}/texturas/mini/{tid}.webp'): return  # ya preparada
    img = (img() if callable(img) else img).convert('RGB'); s = min(size, 2 ** int(np.log2(max(img.size)) + 0.01))
    img.resize((s, s), Image.LANCZOS).save(f'{OUT}/texturas/{tid}.webp', quality=80, method=6)
    img.resize((144, 144), Image.LANCZOS).save(f'{OUT}/texturas/mini/{tid}.webp', quality=78)


ph, acg = json.load(open(f'{SRC}/ph.json')), json.load(open(f'{SRC}/acg.json'))
for k, v in sorted(ph.items(), key=lambda e: -e[1]['dl']):
    add(Image.open(f'{SRC}/ph/{k}.jpg'), f'ph_{k}', k, 'Realista', ', '.join(v['authors']), f'https://polyhaven.com/a/{k}')
AC = {'Grass': 'Pasto', 'Ground': 'Tierra', 'Rock': 'Roca', 'Rocks': 'Grava', 'Gravel': 'Grava', 'Snow': 'Nieve', 'Ice': 'Nieve', 'Moss': 'Bosque', 'Lava': 'Lava y luna', 'PavingStones': 'Suelos'}
for k, v in acg.items():
    add(Image.open(f'{SRC}/acg/{k}.jpg'), f'acg_{k}', k, 'Realista', 'ambientCG (Lennart Demes)', f'https://ambientcg.com/a/{k}', AC[v['q']])

HAND = {
    '8-handpainted-style-textures': ('rubberduck', {'hp_rock': 'Roca', 'hp_cobble_mossy': 'Suelos', 'hp_earth_ground': 'Tierra', 'hp_ground_cracked': 'Tierra', 'hp_floor_tiles': 'Suelos'}),
    'handpainted-grass-texture-pack': ('rubberduck', {f'grass_0{i}': 'Pasto' for i in ('1', '1b', '2', '3', '3b')}),
    'cartoon-outdoor-tileable-textures': ('profpatonildo', {'grass_62': 'Pasto', 'stone_16': 'Roca', 'dirt_18': 'Tierra', 'cobble_1': 'Suelos', 'planks_0': 'Suelos'}),
    '2k-handpainted-style-textures': ('rubberduck', {f'hp_0{i}': None for i in (1, 2, 3, 4)}),
    'handpainted-stone-texture': ('MELLE', {'crystal_stone_0': 'Roca', 'stone_7': 'Roca', 'underwaterstone_0': 'Roca', 'oldstone_0': 'Roca', 'lavastone_0': 'Lava y luna'}),
    'handpainted-rock-textures': ('rubberduck', {f'rock_0{i}': 'Roca' for i in (1, 2, 3, 4)}),
    'hand-painted-grass': ('PamNawi', {'grass_49': 'Pasto', 'grass2_2': 'Pasto', 'grass3_1': 'Pasto'}),
    'simple-hand-painted-rock-texture': ('kleenstudios', {'stonetexturelowdetail_Dark__0': 'Roca', 'stonetexturelowdetail_Light__1': 'Roca'}),
    'simple-stylized-toon-seamless-rock-or-stone-texture': ('Feraly', {'rock_seemless_color_0': 'Roca'}),
    'stylized-grass': ('SangerStudios', {'Stylized_Grass_Texture': 'Pasto'}),
    '4-hand-painted-ground-textures': ('Drummyfish', {'dirt_9': 'Tierra', 'grass_34': 'Pasto', 'sand_8': 'Arena', 'pavement_1': 'Suelos'}),
    '4-cartoony-terrains-textures': ('Danimal', {'suelo_arena': 'Arena', 'suelo_nieve': 'Nieve', 'suelo_tierra': 'Tierra'}),
}
for folder, (author, names) in HAND.items():
    found = {}
    for root, _, files in os.walk(f'{SRC}/oga/{folder}'):
        for f in files:
            n, e = os.path.splitext(f)
            if n in names and e.lower() in ('.png', '.jpg') and os.path.getsize(f'{root}/{f}'):
                found.setdefault(n, f'{root}/{f}')
    for n, cat in names.items():
        if n in found:
            add(Image.open(found[n]), f'oga_{folder[:12].strip("-")}_{n}', n, 'Estilizado', author, f'https://opengameart.org/content/{folder}', cat or 'Roca')

per = Counter()
for t in [t for t in textures if t['style'] == 'Realista']:
    if per[t['cat']] >= 6: continue
    per[t['cat']] += 1
    base = next(c for c in credits if c[0] == t['id']); src = f"{SRC}/{'ph' if t['id'][:3] == 'ph_' else 'acg'}/{t['id'].split('_', 1)[1]}.jpg"
    add(lambda: painterly(Image.open(src)), f"est_{t['id']}", t['id'].split('_', 1)[1], 'Estilizado', base[1] + ' (versión pintada por TerraForja)', base[2], t['cat'], 512)

# ---- modelos ----
NAMES = {'tree_pine': 'Pino', 'tree_palm': 'Palmera', 'tree_oak': 'Roble', 'tree': 'Árbol', 'plant': 'Arbusto', 'grass': 'Hierba', 'flower': 'Flor', 'mushroom': 'Seta', 'cactus': 'Cactus', 'lily': 'Nenúfar', 'hanging': 'Musgo colgante', 'crop': 'Cultivo', 'crops': 'Cultivo', 'rock': 'Roca', 'stone': 'Piedra', 'cliff': 'Acantilado', 'log': 'Tronco', 'stump': 'Tocón', 'bridge': 'Puente', 'fence': 'Valla', 'path': 'Losas de camino', 'statue': 'Estatua', 'tent': 'Tienda', 'campfire': 'Hoguera', 'canoe': 'Canoa', 'sign': 'Cartel', 'pot': 'Maceta', 'bed': 'Saco de dormir', 'platform': 'Plataforma'}
GROUP = {'Árbol': 'Árboles', 'Pino': 'Árboles', 'Palmera': 'Árboles', 'Roble': 'Árboles', 'Roca': 'Rocas', 'Piedra': 'Rocas', 'Acantilado': 'Acantilados', 'Tronco': 'Rocas', 'Tocón': 'Rocas'}
PLANTS = {'Arbusto', 'Hierba', 'Flor', 'Seta', 'Cactus', 'Nenúfar', 'Musgo colgante', 'Cultivo'}
# Colores más naturales que los originales, para que casen con texturas realistas.
TINT = dict(grass='7fae4e', leafsGreen='6fa045', leafsDark='3f7040', leafsFall='d98a3a', dirt='a9784f', dirtDark='86603f', stone='a3a6a3', stoneDark='7f8380', woodBark='8a6242', woodBarkDark='6c4c35', wood='b98a5a', woodDark='8d6642', woodInner='dcc095', water='5fa8bd')


def retint(src, dst):
    b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); rest = b[20 + n:]
    for m in j['materials']:
        if m['name'] in TINT:
            m['pbrMetallicRoughness']['baseColorFactor'] = [round((int(TINT[m['name']][i:i + 2], 16) / 255) ** 2.2, 4) for i in (0, 2, 4)] + [1]
        m['pbrMetallicRoughness'].update(metallicFactor=0, roughnessFactor=0.9)
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(dst, 'wb').write(b'glTF' + struct.pack('<II', 2, 20 + len(t) + len(rest)) + struct.pack('<I', len(t)) + b'JSON' + t + rest)


models, num = [], Counter()
nk = f'{SRC}/kenney/nk'
for f in sorted(os.listdir(f'{nk}/Models/GLTF format')):
    m = f[:-4]
    if m.startswith('ground_') or not f.endswith('.glb'): continue
    if not m.startswith(('bridge', 'fence', 'path', 'statue', 'tent', 'campfire', 'canoe', 'sign', 'pot', 'bed', 'platform')): continue  # la naturaleza sale del Generador de árboles
    es = next(v for k, v in sorted(NAMES.items(), key=lambda e: -len(e[0])) if m.startswith(k))
    num[es] += 1
    thumb = next((p for p in (f'{nk}/Isometric/{m}_SE.png', f'{nk}/Isometric/{m}_NE.png', f'{nk}/Side/{m}.png') if os.path.exists(p)), None)
    if not os.path.exists(f'{OUT}/modelos/mini/{m}.webp'):  # las definitivas las dibuja la app, con los colores de TINT
        im = Image.open(thumb).convert('RGBA'); im = im.crop(im.getbbox()); side = int(max(im.size) * 1.12); c = Image.new('RGBA', (side, side)); c.paste(im, ((side - im.width) // 2, (side - im.height) // 2)); c.resize((144, 144), Image.LANCZOS).save(f'{OUT}/modelos/mini/{m}.webp', quality=82)
    retint(f'{nk}/Models/GLTF format/{f}', f'{OUT}/modelos/{m}.glb')
    cat = GROUP.get(es) or ('Plantas' if es in PLANTS else 'Aventura')
    models.append({'id': m, 'name': f'{es} {num[es]}', 'cat': cat, 'scale': 4 if cat in ('Árboles', 'Acantilados') else 2.5, 'solid': es not in PLANTS and es not in ('Losas de camino',)})
models.sort(key=lambda m: ['Árboles', 'Rocas', 'Plantas', 'Acantilados', 'Aventura'].index(m['cat']))

R = ['acg_Grass004', 'ph_dirt_aerial_03', 'ph_rock_ground', 'ph_sand_01', 'ph_snow_02', 'ph_floor_pebbles_01', 'ph_brown_mud_03', 'ph_rocky_terrain_02']
ids = {t['id'] for t in textures}
E = ['oga_2k-handpaint_hp_03', 'est_ph_brown_mud_dry', 'oga_2k-handpaint_hp_02', 'est_ph_sand_01', 'est_ph_snow_02', 'est_ph_rocks_ground_01', 'est_ph_brown_mud_03', 'oga_cartoon-outd_grass_62']
print('faltan en los estilos:', [i for i in R + E if i not in ids])
json.dump({'sets': {'realista': R, 'estilizado': E}, 'textures': textures, 'models': models}, open(f'{OUT}/catalogo.json', 'w'), ensure_ascii=False, separators=(',', ':'))
with open(os.path.join(OUT, '..', 'CREDITOS.md'), 'w') as f:
    f.write('# Créditos\n\nTodos los recursos incluidos son CC0 (dominio público): puedes usarlos en juegos comerciales sin citar a nadie. Aun así, gracias a sus autores.\n\n- Modelos 3D: [Nature Kit](https://kenney.nl/assets/nature-kit), de Kenney.\n\n| Textura | Autor | Origen |\n|---|---|---|\n' + ''.join(f'| {a} | {b} | {c} |\n' for a, b, c in credits))
print(len(textures), Counter((t['style'], t['cat']) for t in textures), len(models))
