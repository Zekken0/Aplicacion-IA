"""Extrae de EntornoStudio.exe lo que el editor necesita para enseñar agua y cielos sin abrirlo.

Uso: python3 tools/entorno.py <script_que_lanza_wine>
- src/view/agua.glsl: las funciones de agua, tal cual las escribe el programa.
- public/entorno/agua.json: los valores de cada estilo de agua.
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


def water(name):
    with tempfile.TemporaryDirectory() as d:
        run('EntornoStudio', ['--estilo', moji(f'agua:{name}'), '--exportar', 'e'], d); e = f'{d}/e/godot/entorno'
        return name, params(open(f'{e}/agua_material.tres', encoding='utf8').read()), open(f'{e}/agua.gdshader', encoding='utf8').read()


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
i, j = body.index('float water_drops('), body.index('// 0 = cerca'); body = body[:i] + 'float water_drops(vec2 p, float time) { return 0.0; } // en el editor no cae nada al agua\n' + body[j:]
i, j = body.index('// --- Salpicaduras'), body.index('// Burbujas redondas'); body = body[:i] + 'float splash_foam(vec2 p, float time) { return 0.0; }\n' + body[j:]
i = body.index('// --- Dentro del agua'); body = body[:i]
open(f'{ROOT}/src/view/agua.glsl', 'w').write('// Generado por tools/entorno.py a partir de Entorno Studio: no editar a mano.\n' + '\n'.join(uni) + '\n\n' + body)
