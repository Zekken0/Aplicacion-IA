"""Convierte los controles del Generador de árboles en los de TerraForja.

Uso: python3 tools/ajustes.py <código del generador> <volcado de modelos>
El volcado contiene, para cada modelo, '@A|nombre' (árbol), '@C|nombre' (planta) o '@R|nombre' (roca) y su
proyecto serializado. Comprobado con la versión 0.18 del generador.
"""
import json, os, re, sys

SRC, DUMP = sys.argv[1:3]; PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
models = {'modelo': [], 'cesped': [], 'roca': []}
for block in re.split(r'^@', open(DUMP, encoding='utf8').read(), flags=re.M)[1:]:
    head, _, rest = block.partition('\n'); vals = dict(l.split(' = ', 1) for l in rest.splitlines() if ' = ' in l)
    models[{'A': 'modelo', 'C': 'cesped', 'R': 'roca'}[head[0]]].append({k: float(f'{float(v):.6g}') for k, v in vals.items() if k != 'edit'})

# Un límite condicional («i == 0 ? 80 : 20») se queda con el mayor.
num = lambda s: max(float(x) for x in re.findall(r'-?\d*\.?\d+', s.partition('?')[2] or s))
ITEM = re.compile(r'CollapsingHeader\("(?P<h>[^"]+)"|slider\((?:[^",]*\? *)?"(?P<s>[^"]+)"[^,]*(?:, *"[^"]*")*, *(?P<sf>[\w.\[\]]+), *(?P<lo>[^,]+), *(?P<hi>[^,)]+?)[,)]|combo\((?:[^",]*\? *)?"(?P<c>[^"]+)", *(?P<cf>[\w.\[\]]+), *(?:.*?)"(?P<o>(?:[^"\\]|\\0)+\\0)"|Checkbox\("(?P<b>[^"]+)", *&(?P<bf>[\w.\[\]]+)\)|(?<![\w])color\((?:[^",]*\? *)?"(?P<k>[^"]+)", *(?P<kf>[\w.\[\]]+)\)|ColorEdit3\("(?P<e>[^"]+)", *&(?P<ef>[\w.\[\]]+)\.x|\bhelp\("(?P<help>[^"]+)"\)')


def lines_of(path, begin, end):
    """Líneas entre dos textos del código, para no depender de números de línea."""
    text = open(f'{SRC}/src/app/{path}', encoding='utf8').read(); a = text.index(begin); b = text.index(end, a); return text[a:b].replace('kRockKinds', '5').splitlines()


def parse(path, a, b, prefix, start):
    lines = lines_of(path, a, b); out = [{'titulo': start, 'campos': []}]
    for m in ITEM.finditer('\n'.join(lines)):
        g = m.groupdict()
        if g['h']: out.append({'titulo': g['h'], 'campos': []}); continue
        if g['help']:
            if out[-1]['campos']: out[-1]['campos'][-1].setdefault('d', g['help'].replace('\\n', ' '))
            continue
        f = g['sf'] or g['ef'] or g['cf'] or g['bf'] or g['kf']; f = re.sub(r'^p\.level\[(\d)\]\.', lambda x: f'level{int(x[1]) + 1}.', f)
        var, _, name = f.partition('.')
        if f.startswith('level'): key = f
        elif var in prefix: key = prefix[var] + name
        else: continue
        label = re.sub(r'#.*', '', g['s'] or g['c'] or g['b'] or g['k'] or g['e'])
        c = {'k': key, 'n': label}
        if g['s']: c.update(t='n', a=num(g['lo']), b=num(g['hi']))
        elif g['c']: c.update(t='o', o=[x for x in g['o'].split('\\0') if x])
        elif g['b']: c['t'] = 'b'
        else: c['t'] = 'c'
        if not any(key == x['k'] for s in out for x in s['campos']): out[-1]['campos'].append(c)
    return [s for s in out if s['campos']]


tree = parse('main.cpp', 'Ver la foto al lado', 'title("Guardar y exportar")', {'p': '', 'l': 'level{n}.'}, 'General')
# Los niveles de ramas se repiten para cada nivel.
for s in list(tree):
    lv = [c for c in s['campos'] if '{n}' in c['k']]
    if lv:
        s['campos'] = [c for c in s['campos'] if c not in lv]; at = tree.index(s) + 1
        for n in (3, 2, 1): tree.insert(at, {'titulo': f'Ramas, nivel {n}', 'campos': [dict(c, k=c['k'].replace('{n}', str(n)), b=20 if n > 1 and c['k'].endswith('count') else c.get('b')) for c in lv]})
grass = parse('grass_section.cpp', 'picker_.button(preset_', 'dropStaleEdits(was, p);', {'p': ''}, 'General')
# El generador separa estos grupos con títulos sueltos, no con cabeceras plegables.
allg = [c for s in grass[1:] for c in s['campos']]; cut = {'layout': 'Reparto', 'shape': 'Hojas', 'rootColor': 'Color', 'clovers': 'Tréboles y piedras', 'wind': 'Viento'}; grass = grass[:1]
for c in allg:
    if c['k'] in cut: grass.append({'titulo': cut[c['k']], 'campos': []})
    grass[-1]['campos'].append(c)
# Lo que el programa construye por partes y no se puede leer con la expresión de arriba.
BARKS = ['Agrietada (roble)', 'Abedul', 'Lisa (haya)', 'Placas (pino)', 'Fibrosa (ciprés)', 'Bandas (cerezo)', 'Manchas (plátano)', 'Vieja con musgo', 'Tiras (sauce)', 'Surcos finos (fresno)', 'Anillos (palmera)']
CROWNS = ['Cónica', 'Esférica', 'Paraguas', 'Cilíndrica', 'Llama', 'Abierta', '(De una foto)', 'Sombrilla (acacia)']
SOUND = {'titulo': 'Sonido con el viento (en Godot)', 'campos': [{'k': 'sound', 'n': 'Suena con el viento', 't': 'b'}, {'k': 'soundVolume', 'n': 'Volumen', 't': 'n', 'a': 0, 'b': 1}]}
sec = lambda l, t: next(x['campos'] for x in l if x['titulo'] == t)
sec(tree, 'Corteza y madera').insert(0, {'k': 'bark', 'n': 'Tipo de corteza', 't': 'o', 'o': BARKS}); sec(tree, 'Ramas').append({'k': 'crown', 'n': 'Forma de copa', 't': 'o', 'o': CROWNS})
sec(tree, 'Detalle de la malla').extend(c for i in (1, 2, 3) for c in ({'k': f'level{i}.sides', 'n': f'Lados nivel {i}', 't': 'n', 'a': 3, 'b': 16}, {'k': f'level{i}.segments', 'n': f'Tramos nivel {i}', 't': 'n', 'a': 1, 'b': 16}))
tree.append(SOUND)
for c in sec(tree, 'Corteza y madera'):
    if c['k'] == 'woodColor': c.pop('d', None)  # esa ayuda es de «Conservar al cambiar de árbol»
keys = list(models['cesped'][0]); fl = sorted({k.split('.')[0] for k in keys if k.startswith('flower')}); ma = sorted({k.split('.')[0] for k in keys if k.startswith('marine')})
bush = parse('grass_section.cpp', 'void GrassSection::bushPanel', 'void GrassSection::flowerPanel', {'b': 'bush.'}, 'Arbustos'); flower = parse('grass_section.cpp', 'void GrassSection::flowerPanel', 'void GrassSection::partPanel', {'f': '@.'}, 'Flores'); marine = parse('grass_section.cpp', 'void GrassSection::marinePanel', 'void GrassSection::bushPanel', {'c': '@.'}, 'Vida marina')
bush[0]['campos'].append({'k': 'bush.bloomSlot', 'n': 'Qué flor lleva el arbusto', 't': 'o', 'o': ['Flor 1', 'Flor 2', 'Flor 3']}); marine[0]['campos'].append({'k': '@.otherColor', 'n': 'Interior, cuerpo o pólipos', 't': 'c'})
rock = parse('rock_section.cpp', 'void RockSection::shapePanel', 'void RockSection::panel', {'p': ''}, 'General')
rock.insert(0, {'titulo': 'General', 'campos': [{'k': 'style', 'n': 'Estilo', 't': 'o', 'o': ['Realista', 'Anime / toon', 'Estilizado']}]})
for c in rock[1]['campos']:
    if c['k'] in ('width', 'height', 'depth'): c.update(b=60.0, q=2.6)  # el generador admite hasta 60 m escribiéndolo
rep = lambda base, names, title: [{'titulo': f'{title} {i + 1}', 'campos': [dict(c, k=c['k'].replace('@', n)) for s in base for c in s['campos']]} for i, n in enumerate(names)]
grass += rep(flower, fl, 'Flores') + bush + rep(marine, ma, 'Vida marina') + [SOUND]
for kind, schema in (('modelo', tree), ('cesped', grass), ('roca', rock)):
    first = models[kind][0]
    for s in schema:
        for c in s['campos']:
            if c['k'] not in first and c['k'] + '.r' not in first: print('SIN CAMPO', kind, c['k'])
            c.update({k: v for k, v in c.items() if v is not None}); c['e'] = 1 if c['t'] == 'n' and re.search(r'^(seed|trunks|knots|roots|levels|tiers|growthPoints|blades|segments|clovers|cloverLeaves|stones|layers|fruits|nests|hanging|aerialRoots|leafCount|frondParts|frondSkirt|fallCount|deadTwigs|facets|count|kinds|trunkSides|trunkSegments|blobDetail)$|\.(count|sides|segments|petals|layers|leaves|florets|stems|twigs|blooms|berries|parts|forks|polyps|beads)$', c['k']) else 0
for kind, schema in (('modelo', tree), ('cesped', grass), ('roca', rock)):  # ningún ajuste puede quedarse fuera
    have = {c['k'] for s in schema for c in s['campos']}; need = {re.sub(r'\.[rgb]$', '', k) for m in models[kind] for k in m if not re.match(r'(crownLeft|crownRight|trunkBend)\d', k)} - {'seed', 'edits'}
    if need - have: raise SystemExit(f'Faltan controles de {kind}: {sorted(need - have)}')
CAB = dict(zip(('modelo', 'cesped', 'roca'), (re.search(rf'^@{x}.*\n(.+)', open(DUMP, encoding='utf8').read(), re.M)[1] for x in 'ACR')))
json.dump({'modelo': {'cabecera': CAB['modelo'], 'secciones': tree, 'valores': models['modelo']}, 'cesped': {'cabecera': CAB['cesped'], 'secciones': grass, 'valores': models['cesped']}, 'roca': {'cabecera': CAB['roca'], 'secciones': rock, 'valores': models['roca']}}, open(f'{PUB}/herramientas/ajustes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for n, s in (('ARBOL', tree), ('CESPED', grass), ('ROCA', rock)): print(n, [(x['titulo'], len(x['campos'])) for x in s])
