"""Convierte los controles del Generador de árboles en los de TerraForja.

Uso: python3 tools/ajustes.py <código del generador> <volcado de modelos>
El volcado contiene, para cada modelo, '@A|nombre' o '@C|nombre' y su proyecto serializado.
"""
import json, os, re, sys

SRC, DUMP = sys.argv[1:3]; PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
models = {'modelo': [], 'cesped': []}
for block in re.split(r'^@', open(DUMP, encoding='utf8').read(), flags=re.M)[1:]:
    head, _, rest = block.partition('\n'); vals = dict(l.split(' = ', 1) for l in rest.splitlines() if ' = ' in l)
    models['modelo' if head[0] == 'A' else 'cesped'].append({k: float(f'{float(v):.6g}') for k, v in vals.items() if k != 'edit'})

# Un límite condicional («i == 0 ? 80 : 20») se queda con el mayor.
num = lambda s: max(float(x) for x in re.findall(r'-?\d*\.?\d+', s.partition('?')[2] or s))
ITEM = re.compile(r'CollapsingHeader\("(?P<h>[^"]+)"|slider\((?:[^",]*\? *)?"(?P<s>[^"]+)"[^,]*(?:, *"[^"]*")*, *(?P<sf>[\w.\[\]]+), *(?P<lo>[^,]+), *(?P<hi>[^,)]+?)[,)]|combo\((?:[^",]*\? *)?"(?P<c>[^"]+)", *(?P<cf>[\w.\[\]]+), *(?:.*?)"(?P<o>(?:[^"\\]|\\0)+\\0)"|Checkbox\("(?P<b>[^"]+)", *&(?P<bf>[\w.\[\]]+)\)|(?<![\w])color\((?:[^",]*\? *)?"(?P<k>[^"]+)", *(?P<kf>[\w.\[\]]+)\)')


def parse(path, a, b, prefix, start):
    lines = open(f'{SRC}/src/app/{path}', encoding='utf8').read().splitlines()[a - 1:b]; out = [{'titulo': start, 'campos': []}]
    for m in ITEM.finditer('\n'.join(lines)):
        g = m.groupdict()
        if g['h']: out.append({'titulo': g['h'], 'campos': []}); continue
        f = g['sf'] or g['cf'] or g['bf'] or g['kf']; f = re.sub(r'^p\.level\[(\d)\]\.', lambda x: f'level{int(x[1]) + 1}.', f)
        var, _, name = f.partition('.')
        if f.startswith('level'): key = f
        elif var in prefix: key = prefix[var] + name
        else: continue
        label = re.sub(r'#.*', '', g['s'] or g['c'] or g['b'] or g['k'])
        c = {'k': key, 'n': label}
        if g['s']: c.update(t='n', a=num(g['lo']), b=num(g['hi']))
        elif g['c']: c.update(t='o', o=[x for x in g['o'].split('\\0') if x])
        elif g['b']: c['t'] = 'b'
        else: c['t'] = 'c'
        if not any(key == x['k'] for s in out for x in s['campos']): out[-1]['campos'].append(c)
    return [s for s in out if s['campos']]


tree = parse('main.cpp', 244, 456, {'p': '', 'l': 'level{n}.'}, 'General')
# Los niveles de ramas se repiten para cada nivel.
for s in list(tree):
    lv = [c for c in s['campos'] if '{n}' in c['k']]
    if lv:
        s['campos'] = [c for c in s['campos'] if c not in lv]; at = tree.index(s) + 1
        for n in (3, 2, 1): tree.insert(at, {'titulo': f'Ramas, nivel {n}', 'campos': [dict(c, k=c['k'].replace('{n}', str(n)), b=20 if n > 1 and c['k'].endswith('count') else c.get('b')) for c in lv]})
grass = parse('grass_section.cpp', 160, 282, {'p': ''}, 'General')
# El generador separa estos grupos con títulos sueltos, no con cabeceras plegables.
allg = [c for s in grass[1:] for c in s['campos']]; cut = {'layout': 'Reparto', 'shape': 'Hojas', 'rootColor': 'Color', 'clovers': 'Tréboles y piedras', 'wind': 'Viento'}; grass = grass[:1]
for c in allg:
    if c['k'] in cut: grass.append({'titulo': cut[c['k']], 'campos': []})
    grass[-1]['campos'].append(c)
keys = list(models['cesped'][0]); fl = sorted({k.split('.')[0] for k in keys if k.startswith('flower')}); ma = sorted({k.split('.')[0] for k in keys if k.startswith('marine')})
bush = parse('grass_section.cpp', 343, 388, {'b': 'bush.'}, 'Arbustos'); flower = parse('grass_section.cpp', 389, 425, {'f': '@.'}, 'Flores'); marine = parse('grass_section.cpp', 285, 341, {'c': '@.'}, 'Vida marina')
rep = lambda base, names, title: [{'titulo': f'{title} {i + 1}', 'campos': [dict(c, k=c['k'].replace('@', n)) for s in base for c in s['campos']]} for i, n in enumerate(names)]
grass += rep(flower, fl, 'Flores') + bush + rep(marine, ma, 'Vida marina')
for kind, schema in (('modelo', tree), ('cesped', grass)):
    first = models[kind][0]
    for s in schema:
        for c in s['campos']:
            if c['k'] not in first and c['k'] + '.r' not in first: print('SIN CAMPO', kind, c['k'])
            c.update({k: v for k, v in c.items() if v is not None}); c['e'] = 1 if c['t'] == 'n' and re.search(r'^(seed|trunks|knots|roots|levels|tiers|growthPoints|blades|segments|clovers|cloverLeaves|stones|layers|fruits|nests|hanging|aerialRoots|leafCount|frondParts|frondSkirt|fallCount|trunkSides|trunkSegments|blobDetail)$|\.(count|sides|segments|petals|layers|leaves|florets|stems|twigs|blooms|berries|parts|forks|polyps|beads)$', c['k']) else 0
json.dump({'modelo': {'cabecera': 'arbol 1', 'secciones': tree, 'valores': models['modelo']}, 'cesped': {'cabecera': 'cesped 1', 'secciones': grass, 'valores': models['cesped']}}, open(f'{PUB}/herramientas/ajustes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for n, s in (('ARBOL', tree), ('CESPED', grass)): print(n, [(x['titulo'], len(x['campos'])) for x in s])
