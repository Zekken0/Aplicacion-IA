"""Árboles añadidos por TerraForja: recetas para el Generador de árboles.

Cada una parte de un modelo del programa y cambia sus controles, así que después se puede retocar igual que los demás.
Uso: python3 tools/arboles_extra.py <script_que_lanza_wine> <carpeta_temporal> [parte del nombre…]
Con nombres solo dibuja esas recetas; sin ellos, además las añade a public/herramientas (ajustes.json, lista.json y arboles.webp).
Se ejecuta después de tools/ajustes.py: quita las que hubiera y vuelve a ponerlas detrás de los modelos del programa.
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); H = f'{ROOT}/public/herramientas'; WINE, TMP, ONLY = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3:]
GROUP = 'De cuento'; OLD_CELL = 160  # alto de cada miniatura
L, S = (json.load(open(f'{H}/{f}.json', encoding='utf8')) for f in ('lista', 'ajustes'))
M = S['modelo']; own = [i for i, x in enumerate(L['arboles']) if x[1] != GROUP]
BASE = {L['arboles'][i][0]: M['valores'][i] for i in own}
CROWN = dict(cono=0, esfera=1, paraguas=2, cilindro=3, llama=4, abierta=5, sombrilla=7); LEAF = dict(ancha=0, redonda=1, aguja=2, arce=4, alargada=5, roble=6, abeto=7, corazon=9, dentada=10, mango=11)
BARK = dict(roble=0, abedul=1, lisa=2, pino=3, fibrosa=4, surcos=9, palmera=10)


def make(base, **o):
    v = dict(BASE[base])
    for k, x in o.items():
        k = {'n1': 'level1', 'n2': 'level2', 'n3': 'level3'}.get(k, k)
        if isinstance(x, dict): v.update({f'{k}.{a}': float(b) for a, b in x.items()})
        elif isinstance(x, str) and x[0] == '#': v.update({f'{k}.{c}': round(int(x[i:i + 2], 16) / 255, 4) for c, i in (('r', 1), ('g', 3), ('b', 5))})
        else: v[k] = float({'crown': CROWN, 'leaf': LEAF, 'bark': BARK}.get(k, {}).get(x, x))
        assert k in v or any(q.startswith(k + '.') for q in v), k
    return v


def fir(n1, **o): return make(**{**dict(base='Abeto de bosque estilizado', crown='cono', leaf='abeto', moss=0, roots=0, gravity=0.1, leafDroop=0.6, normalBlend=0.4, colorVar=0.35, leafCount=6, leafSizeVar=0.25), **o}, n1=dict(dict(end=1, lengthVar=0.35, angle=108, angleTop=72, upward=-0.28), **n1))
# Copas en masas separadas, con las hojas sueltas en el borde y la sombra marcada por debajo.
def cloud(n1, **o): return make(**{**dict(base='Abedul (estilizado)', style=1, trunkSides=14, trunkSegments=16, foliage=3, leafCount=150, leafSize=0.58, blobDetail=2, blobSize=0.95, blobNoise=0.45, blobFlatten=0.25, normalBlend=0.85, colorVar=0.2, bark='lisa', roots=0), **o}, n1=dict(dict(end=0.98, lengthVar=0.35, angle=62, angleTop=33, upward=0.4), **n1))
def pine(**o): return make(**{**dict(base='Pino', style=2, bark='pino', colorVar=0.35, normalBlend=0.6, moss=0, leafCount=20), **o})
def bamboo(n1, **o): return make(**{**dict(base='Abeto de bosque estilizado', crown='llama', leaf='alargada', bark='palmera', barkColor='#3f8f4a', deadTwigs=0, roots=0, crackTint=0.9, crackColor='#c4e3a6', barkDepth=1.6, relief=0, knots=0, trunkGnarl=0.02, flare=0.02, taper=0.55, gravity=0.1, colorVar=0.35, normalBlend=0.5, leafDroop=0.35), **o}, n1=dict(dict(end=0.99, lengthVar=0.35, angle=82, angleTop=45, upward=0.05, radius=0.16), **n1))
def maple(n1, **o): return make(**{**dict(base='Arce de otoño (estilizado)', leaf='arce', foliage=3, trunkGnarl=0.5, leafSize=0.85, leafScale=1.25, leafCount=130, blobSize=1.15, blobNoise=0.5, blobFlatten=0.3, colorVar=0.35, barkColor='#6b4634', relief=0.8), **o}, n1=dict(dict(end=0.99, lengthVar=0.3, angle=78, angleTop=42, upward=0.35, gnarl=0.6, radius=0.45), **n1))
def palm(**o): return make(**{**dict(base='Cocotero (estilizado)', dry=0), **o})
WIDE = dict(frond=2, frondTear=0.85, frondWidth=1.5, frondStalk=0.1, leafDroop=0.95, fruits=0, barkColor='#c08a62', leafColor='#1c5f3c', leafColor2='#b4c44c')
BIRCH = dict(bark='abedul', barkColor='#e6e0da', leafColor='#1f6b3c', leafColor2='#86bd55')
TAN = dict(leaf='roble', barkColor='#c08a5c', leafColor='#17603a', leafColor2='#7cb04c')

T = {
    # Abetos puntiagudos de ramas en abanico
    'Abeto de cuento oliva': fir(dict(count=60, start=0.16, length=0.23), seed=3, height=8, trunkRadius=0.17, lean=3, leafSize=0.64, deadTwigs=6, barkColor='#6b4f45', leafColor='#4f6a10', leafColor2='#c3cf2e'),
    'Abeto de cuento esmeralda': fir(dict(count=60, start=0.15, length=0.22), seed=8, height=9, trunkRadius=0.17, leafSize=0.68, deadTwigs=8, barkColor='#6b4a40', leafColor='#0b6a55', leafColor2='#2fc98a'),
    'Abeto de cuento verde': fir(dict(count=58, start=0.14, length=0.22, lengthVar=0.5), seed=14, height=9.5, trunkRadius=0.17, trunkGnarl=0.12, leafSize=0.7, deadTwigs=8, barkColor='#6e4b3c', leafColor='#12613a', leafColor2='#4fd080'),
    'Abeto azulado': fir(dict(count=62, start=0.13, length=0.23, upward=-0.12), seed=9, height=10, trunkRadius=0.19, leafSize=0.74, deadTwigs=10, barkColor='#a56a3c', leafColor='#0f4d4c', leafColor2='#55a088'),
    'Abeto azulado gigante': fir(dict(count=70, start=0.32, length=0.17, upward=-0.15), seed=5, height=20, trunkRadius=0.4, flare=0.6, leafSize=1.1, deadTwigs=34, barkColor='#b9773f', leafColor='#0e4a4a', leafColor2='#4f9b82'),
    # Pinos silvestres de tronco anaranjado y copa alta en masas
    'Pino silvestre anaranjado': pine(seed=7, height=17, trunkRadius=0.3, lean=4, trunkGnarl=0.18, barkColor='#c98746', deadTwigs=22, leafSize=0.95, crownWidth=0.24, n1=dict(start=0.42), leafColor='#1f5a34', leafColor2='#8fae4a'),
    'Pino silvestre inclinado': pine(seed=12, height=14, trunkRadius=0.28, lean=14, trunkGnarl=0.3, barkColor='#c08044', deadTwigs=18, leafSize=0.9, crownWidth=0.27, n1=dict(start=0.42), leafColor='#1c5634', leafColor2='#86a848'),
    'Pino joven de sotobosque': fir(dict(count=26, start=0.05, length=0.34, angle=70, angleTop=35, upward=0.35, segments=4), seed=4, height=3, trunkRadius=0.05, leaf='aguja', leafCount=4, leafSize=0.42, deadTwigs=0, leafDroop=0, barkColor='#7a5a3c', leafColor='#2f6a34', leafColor2='#a3bf55'),
    # Abedules
    'Abedul soleado': cloud(dict(count=22, start=0.24, length=0.3, angle=70, upward=0.3), seed=4, height=7.5, trunkRadius=0.17, bark='abedul', crown='cono', blobSize=0.75, leafCount=80, leafSize=0.5, barkColor='#dcd8e6', leafColor='#6d8a1c', leafColor2='#dfe045'),
    'Abedul naranja de otoño': cloud(dict(count=20, start=0.26, length=0.3, angle=70, upward=0.3), seed=11, height=7, trunkRadius=0.16, bark='abedul', crown='cono', blobSize=0.75, leafCount=80, leafSize=0.5, barkColor='#dcd8e6', leafColor='#c05c1e', leafColor2='#ffb347'),
    'Abedul de copas en nube': cloud(dict(count=11, start=0.24, length=0.27), seed=5, height=9, trunkRadius=0.16, crown='esfera', **BIRCH),
    'Abedul alto de copas en nube': cloud(dict(count=15, start=0.26, length=0.21, angle=66), seed=16, height=12, trunkRadius=0.19, crown='cilindro', blobSize=1.1, **BIRCH),
    # Frondosos de copas en nube
    'Árbol de copas en nube': cloud(dict(count=10, start=0.3, length=0.3, angle=58), seed=6, height=9.5, trunkRadius=0.18, crown='esfera', blobSize=1.1, **TAN),
    'Árbol en nube de dos troncos': cloud(dict(count=8, start=0.22, length=0.32), seed=9, height=8, trunkRadius=0.15, trunks=2, lean=6, crown='esfera', leafCount=120, **TAN),
    'Arbolito en nube de varios troncos': cloud(dict(count=5, start=0.35, length=0.32, angle=55, upward=0.5), seed=13, height=5, trunkRadius=0.09, trunks=4, lean=10, crown='esfera', blobSize=0.75, leafCount=100, leafSize=0.48, **TAN),
    'Roble verde de pradera': cloud(dict(count=11, start=0.36, length=0.5, angle=70, angleTop=25, upward=0.5, gnarl=0.45), seed=2, height=7.5, trunkRadius=0.3, trunkGnarl=0.2, flare=0.5, crown='paraguas', bark='roble', n2=dict(count=3), blobSize=1.25, leafSize=0.6, barkColor='#96684e', leafColor='#0f6a44', leafColor2='#4fc257'),
    # Arces de colores
    'Arce curvo dorado': maple(dict(count=11, start=0.42, length=0.72), seed=5, height=8, trunkRadius=0.42, lean=30, trunkCurve=0.25, crown='sombrilla', roots=9, rootLength=3, flare=1.4, moss=0.35, leafColor='#e08a1e', leafColor2='#ffd84a'),
    'Arce rojo encendido': maple(dict(count=11, start=0.46, length=0.55, angle=66, upward=0.55), seed=8, height=7.5, trunkRadius=0.36, lean=14, trunkCurve=0.12, crown='paraguas', roots=7, rootLength=2, flare=1, leafColor='#a81f1c', leafColor2='#ff6a3c'),
    'Arbolito dorado': maple(dict(count=9, start=0.3, length=0.32, angle=66, angleTop=30), seed=7, height=3, trunkRadius=0.06, trunkGnarl=0.15, crown='cono', blobSize=0.5, leafCount=50, leafSize=0.36, leafScale=1, roots=0, leafColor='#e07a1a', leafColor2='#ffd040'),
    # Bambú
    'Bambú gigante': bamboo(dict(count=34, start=0.42, length=0.2), seed=3, height=14, trunkRadius=0.16, lean=4, leafCount=6, leafSize=0.8, leafColor='#14663c', leafColor2='#6fcf6a'),
    'Bambú dorado': bamboo(dict(count=32, start=0.4, length=0.21), seed=9, height=12, trunkRadius=0.13, lean=6, barkColor='#6f9a3c', leafCount=6, leafSize=0.75, leafColor='#4a7a1e', leafColor2='#c3d24a'),
    'Bambú joven': bamboo(dict(count=22, start=0.25, length=0.22, angle=70, angleTop=35, upward=0.2, radius=0.2), seed=5, height=4.5, trunkRadius=0.045, lean=3, trunkSides=10, n2=dict(count=3), leafSize=0.45, leafColor='#16703f', leafColor2='#74d470'),
    # Trópico
    'Cocotero alto de playa': palm(seed=4, height=9.5, trunkRadius=0.24, lean=12, leafCount=28, leafSize=3.9, frondParts=34, frondWidth=1.15, barkColor='#a98f7c', leafColor='#17603a', leafColor2='#8ccf4a'),
    'Palmera de hoja ancha': palm(seed=6, height=9, trunkRadius=0.22, lean=14, leafCount=30, leafSize=3.1, frondOpen=130, **WIDE),
    'Palmera tumbada al mar': palm(seed=11, height=8.5, trunkRadius=0.25, lean=52, light=1, leafCount=30, leafSize=3.1, frondOpen=130, **WIDE),
    'Banano gigante': make('Platanero (estilizado)', seed=6, height=5, trunkRadius=0.24, leafCount=20, leafSize=3.5, frondOpen=110, leafDroop=0.9, frondTear=0.12, frondWidth=1.5, frondStalk=0.22, barkColor='#7fa03a', leafColor='#1f6b2e', leafColor2='#b9d850'),
    'Banano joven': make('Platanero (estilizado)', seed=3, height=0.9, trunkRadius=0.08, leafCount=9, leafSize=1.6, frondOpen=62, leafDroop=0.55, frondTear=0.1, frondWidth=1.6, barkColor='#8fae48', leafColor='#1f6f3a', leafColor2='#9fdc5a'),
    'Pandano de playa': make('Yuca (drácena)', style=2, seed=8, height=2.4, trunkRadius=0.12, leafCount=46, leafSize=1.3, leafDroop=0.6, frondWidth=1.5, frondOpen=128, frondSkirt=6, barkColor='#7a6a55', leafColor='#1d5240', leafColor2='#7fb07a'),
}


text = lambda v: M['cabecera'] + '\n' + ''.join(f'{k} = {x:g}\n' for k, x in v.items())


def shot(name):
    i = list(T).index(name); d = f'{TMP}/{i}'; os.makedirs(d, exist_ok=True); open(f'{d}/p.arbol', 'w').write(text(T[name]))
    r = subprocess.run([WINE, f'{ROOT}/herramientas/GeneradorArboles.exe', '--proyecto', 'p.arbol', '--captura', 'c.png', '--solo-vista', '--tamano', '640'], cwd=d, capture_output=True, text=True, timeout=100, errors='replace')
    if r.returncode or not os.path.exists(f'{d}/c.png'): raise SystemExit(f'{name}: {r.stdout}{r.stderr}')
    return f'{d}/c.png'


if __name__ == '__main__':
    from PIL import Image, ImageDraw
    os.makedirs(TMP, exist_ok=True); json.dump({n: text(v) for n, v in T.items()}, open(f'{TMP}/recetas.json', 'w'))
    if ONLY == ['-']: raise SystemExit
    names = [n for n in T if not ONLY or any(o in n for o in ONLY)]
    with ThreadPoolExecutor(4) as ex: shots = list(ex.map(shot, names))
    print(Image.open(shots[0]).size); W = 6; sheet = Image.new('RGB', (W * 330, -(-len(names) // W) * 230))
    for i, (n, p) in enumerate(zip(names, shots)): im = Image.open(p).convert('RGB'); im.thumbnail((326, 226)); sheet.paste(im, (i % W * 330, i // W * 230)); ImageDraw.Draw(sheet).text((i % W * 330 + 6, i // W * 230 + 4), n, fill='white')
    sheet.save(f'{TMP}/hoja.png')
    if ONLY: raise SystemExit
    # A la biblioteca: detrás de los modelos del programa, para que estos conserven su número.
    n = len(own); assert own == list(range(n)), 'los añadidos deben ir al final'
    L['arboles'] = L['arboles'][:n] + [[x, GROUP] for x in T]; M['valores'] = M['valores'][:n] + [{k: float(f'{x:.6g}') for k, x in v.items()} for v in T.values()]
    for f, d in (('lista', L), ('ajustes', S)): json.dump(d, open(f'{H}/{f}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    old = Image.open(f'{H}/arboles.webp').convert('RGB'); c, h = old.width // 8, OLD_CELL; rows = -(-(n + len(T)) // 8); out = Image.new('RGB', (old.width, rows * h)); out.paste(old.crop((0, 0, old.width, -(-n // 8) * h)), (0, 0))
    for i, p in enumerate(shots): im = Image.open(p).convert('RGB'); k = im.height; im = im.crop(((im.width - k) // 2, 0, (im.width + k) // 2, k)).resize((c, h), Image.LANCZOS); out.paste(im, ((n + i) % 8 * c, (n + i) // 8 * h))
    out.save(f'{H}/arboles.webp', quality=82, method=6)
