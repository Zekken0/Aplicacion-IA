"""Extrae de EntornoStudio.exe lo que el editor necesita para enseñar agua y cielos sin abrirlo.

Uso: python3 tools/entorno.py <script_que_lanza_wine>
- src/view/agua.glsl: las funciones de agua, tal cual las escribe el programa.
- public/entorno/agua.json: los valores de cada estilo de agua, con su física y su sonido.
- public/entorno/agua_ajustes.json: los controles, con el nombre y la explicación del programa.
- public/entorno/sonidos/: los sonidos del agua.
- public/entorno/cielos/: panoramas de los momentos del día que trae cada mapa nuevo.
- public/cesped/: césped ligero del Generador de árboles para pintar.
"""
import json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); PUB = f'{ROOT}/public'; WINE = sys.argv[1]
exe = lambda n: f'{ROOT}/herramientas/{n}.exe'
moji = lambda s: s.encode().decode('latin1')
L = json.load(open(f'{PUB}/herramientas/lista.json'))


def run(tool, args, cwd):
    r = subprocess.run([WINE, exe(tool), *args], cwd=cwd, capture_output=True, text=True, timeout=90, errors='replace')
    if r.returncode: raise SystemExit(f'{args}: {r.stdout}{r.stderr}')


def number(v):
    v = v.strip()
    if v.startswith('Color('): return ['c'] + [float(x) for x in v[6:-1].split(',')[:3]]
    return float(v)


def params(text): return {k: number(v) for k, v in re.findall(r'^shader_parameter/(\w+) = (Color\(.*\)|-?[\d.]+(?:e-?\d+)?)$', text, re.M)}


TITLES = {'Color_y_transparencia': 'Color y transparencia', 'Ondas_y_corriente': 'Ondas y corriente', 'Luz_en_el_fondo__custicas_': 'Luz en el fondo (cáusticas)', 'Bajo_el_agua': 'Bajo el agua'}


def controls(shader, water_gd, sound_gd):
    out = []
    for block in re.split(r'^group_uniforms ', shader, flags=re.M)[1:]:
        title, _, rest = block.partition(';'); rest = rest.split('group_uniforms;')[0]
        if title == 'Control_desde_agua_gd': continue
        items = []
        for doc, kind, name, hint in re.findall(r'/\*\* (.*?) \*/\s*uniform (\w+) (\w+)(?: : ([^=]+?))? =', rest, re.S):
            label, _, tip = doc.partition('. '); lim = re.search(r'hint_range\(([-\d.]+), ([-\d.]+)', hint)
            items.append({'k': name, 'n': label.strip().rstrip('.'), 'd': tip.strip(), 't': 'c' if kind == 'vec3' else 'n', **({'a': float(lim[1]), 'b': float(lim[2])} if lim else {})})
        out.append({'titulo': TITLES.get(title, title.replace('_', ' ')), 'campos': items})
    tip = lambda n: re.search(r'((?:^## .*\n)+)@export var ' + n + ' ', water_gd, re.M)
    text = lambda n: ' '.join(l[3:] for l in tip(n)[1].splitlines()) if tip(n) else ''
    out.append({'titulo': 'Física (en el juego)', 'campos': [{'k': k, 'n': n, 'd': text(k), 't': 'n', 'a': a, 'b': b} for k, n, a, b in (('flotacion', 'Flotación', 0, 5), ('resistencia', 'Resistencia', 0, 10), ('salpicadura', 'Tamaño de las ondas al caer algo', 0, 1), ('detalle', 'Separación de la malla (m)', 0.05, 2))]})
    names = {'olas': 'Oleaje', 'magia': 'Campanitas', 'bajo_agua': 'Bajo el agua'}
    out.append({'titulo': 'Sonido', 'campos': [{'k': k, 'n': names.get(k, k.capitalize()), 'd': d.strip(), 't': 'n', 'a': float(a), 'b': float(b)} for a, b, k, d in re.findall(r'^@export_range\(([\d.]+), ([\d.]+), [\d.]+\) var (\w+) := [\d.]+(?:\s*## (.*))?$', sound_gd, re.M)]})
    return out


def water(name):
    with tempfile.TemporaryDirectory() as d:
        run('EntornoStudio', ['--estilo', moji(f'agua:{name}'), '--exportar', 'e'], d); e = f'{d}/e/godot/entorno'
        read = lambda f: open(f'{e}/{f}', encoding='utf8').read(); p = params(read('agua_material.tres')); p.update({k: float(v) for k, v in re.findall(r'^(\w+) = (-?[\d.]+)$', read('agua.tscn'), re.M) if k not in ('cast_shadow', 'extra_cull_margin')})
        if name == L['agua'][0][0]:
            shutil.copytree(f'{e}/sonidos', f'{PUB}/entorno/sonidos', dirs_exist_ok=True, ignore=shutil.ignore_patterns('*.import'))
            json.dump(controls(read('agua.gdshader'), read('agua.gd'), read('sonido_agua.gd')), open(f'{PUB}/entorno/agua_ajustes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        return name, p, read('agua.gdshader')


def sky(combo):
    cielo, clima = combo; key = re.sub(r'[^a-z0-9]+', '_', f'{cielo}__{clima or ""}'.lower().translate(str.maketrans('áéíóúñ', 'aeioun'))).strip('_')
    with tempfile.TemporaryDirectory() as d:
        run('EntornoStudio', ['--estilo', moji(cielo), *(['--clima', moji(clima)] if clima else []), '--exportar', 'e'], d); e = f'{d}/e/godot/entorno'
        shutil.copy(f'{e}/cielo_panorama.hdr', f'{PUB}/entorno/cielos/{key}.hdr')
        return {'cielo': cielo, 'clima': clima, 'archivo': key, 'escena': open(f'{e}/cielo.tscn', encoding='utf8').read()}


def grass(i):
    with tempfile.TemporaryDirectory() as d:
        s = json.load(open(f'{PUB}/herramientas/ajustes.json'))['cesped']; v = {**s['valores'][i], 'soil': 0}  # sin placa de tierra: ya hay terreno
        open(f'{d}/p.cesped', 'w').write(s['cabecera'] + '\n' + ''.join(f'{k} = {x}\n' for k, x in v.items()))
        run('GeneradorArboles', ['--cesped', '0', '--terreno', 'p.cesped', '--exportar', 'x.glb', '--lods'], d); shutil.copy(f'{d}/x_LOD2.glb', f'{PUB}/cesped/{i}.glb')


for d in ('entorno/cielos', 'cesped'): os.makedirs(f'{PUB}/{d}', exist_ok=True)
SKIES = [('Amanecer de ensueño', None), ('Día despejado', None), ('Atardecer', None), ('Día despejado', 'Niebla densa'), ('Nubes de verano', None), ('Cielo aborregado', None)]
with ThreadPoolExecutor(4) as ex:
    a, b, c = ex.map(water, [n for n, _ in L['agua']]), ex.map(sky, SKIES), ex.map(grass, [i for i, (_, g) in enumerate(L['cesped']) if g == 'Césped'])
    W, S, _ = list(a), list(b), list(c)
json.dump({n: p for n, p, _ in W}, open(f'{PUB}/entorno/agua.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(S, open(f'{PUB}/entorno/cielos.json', 'w'), ensure_ascii=False)
src = W[0][2]
print('mismo shader en todos:', len({re.sub(r' = [^;]*;', ';', s.split('float hash21')[0]) + s.split('float hash21')[1] for _, _, s in W}) == 1)
uni = [f'uniform {t} {n};' for t, n in re.findall(r'^uniform (float|vec3) (\w+)', src, re.M) if n not in ('tiempo',)]
body = src[src.index('// Ruido y utilidades'):src.index('// En Compatibility la pantalla')]
# Sin golpes en marcha, los bucles de ondas no cuestan nada.
body = re.sub(r'(for \(int i = 0; i < 16; i\+\+\) \{\n)', r'\1\t\tif (i >= uGolpes) { break; }\n', body)
open(f'{ROOT}/src/view/agua.glsl', 'w').write('// Generado por tools/entorno.py a partir de Entorno Studio: no editar a mano.\n' + '\n'.join(uni) + '\nuniform vec4 drops[16];\nuniform int uGolpes;\n\n' + body)
