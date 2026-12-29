"""Extrae de EntornoStudio.exe el cielo y el clima: su dibujo, sus controles y los valores de los cielos incluidos.

Uso: python3 tools/cielo.py <script_que_lanza_wine>   (después de tools/entorno.py)
- src/view/cielo.glsl y src/view/clima.glsl: las funciones, tal cual las escribe el programa.
- public/entorno/cielo_ajustes.json y clima_ajustes.json: los controles, con sus nombres y explicaciones.
- public/entorno/clima/: los sonidos del clima.
- public/entorno/ruido_nubes.png: el ruido con el que se forman las nubes.
- public/entorno/cielos.json: añade a cada cielo incluido sus valores.
"""
import json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); PUB = f'{ROOT}/public/entorno'; WINE = sys.argv[1]
moji = lambda s: s.encode().decode('latin1')


def export(d, cielo, clima=None, mezcla=1):
    r = subprocess.run([WINE, f'{ROOT}/herramientas/EntornoStudio.exe', '--estilo', moji(cielo), *(['--clima', moji(clima)] if clima else []), *(['--mezcla', str(mezcla)] if mezcla < 1 else []), '--exportar', 'e'], cwd=d, capture_output=True, text=True, errors='replace', timeout=90)
    if r.returncode: raise SystemExit(f'{cielo}: {r.stdout}{r.stderr}')
    return lambda f: open(f'{d}/e/godot/entorno/{f}', encoding='utf8').read()


HEAD = '// Generado por tools/cielo.py a partir de Entorno Studio: no editar a mano.\n'
uniforms = lambda s: ''.join(f'uniform {t} {n};\n' for t, n in re.findall(r'^uniform (\w+) (\w+)', s, re.M) if t != 'sampler2D' and n not in ('follow_light', 'cloud_steps'))
bare = lambda s: re.sub(r'^uniform (\w+ \w+)[^;]*;', r'uniform \1;', s, flags=re.M)
TITLES = {'Atmsfera': 'Atmósfera', 'Estilo_de_dibujo': 'Estilo de dibujo', 'Movimiento_y_sombras': 'Movimiento y sombras', 'Bruma_y_ambiente': 'Bruma', 'Cielo_inmenso__muy_alto_': 'Cielo inmenso (muy alto)'}


def sky_controls(s):
    out = []
    for block in re.split(r'^group_uniforms ', s, flags=re.M)[1:]:
        title, _, rest = block.partition(';'); items = []
        for doc, kind, name, hint in re.findall(r'/\*\* (.*?) \*/\s*uniform (\w+) (\w+)(?: : ([^=]+?))? =', rest.split('group_uniforms;')[0], re.S):
            label, _, tip = doc.partition('. '); lim = re.search(r'hint_range\(([-\d.]+), ([-\d.]+)', hint)
            items.append({'k': name, 'n': label.strip().rstrip('.'), 'd': tip.strip(), 't': 'c' if kind == 'vec3' else 'n', **({'a': float(lim[1]), 'b': float(lim[2])} if lim else {})})
        if items: out.append({'titulo': TITLES.get(title, title.replace('_', ' ')), 'campos': items})
    out.append({'titulo': 'Exposición y calidad', 'campos': [
        {'k': 'exposicion', 'n': 'Exposición', 'd': 'Como el diafragma de una cámara: aclara u oscurece todo.', 't': 'n', 'a': 0.1, 'b': 6},
        {'k': 'cloud_steps', 'n': 'Calidad de las nubes', 'd': 'Pasos por píxel en el juego. Más es mejor y más lento: de 24 a 40 va bien.', 't': 'n', 'a': 8, 'b': 96, 'e': 1},
        {'k': 'cloud_hd', 'n': 'Nubes a resolución completa', 'd': 'Apagado: más borrosas y mucho más rápidas en el juego. Vale para todo el mapa.', 't': 'b'}]})
    return out


# Nombres y explicaciones de la sección Clima del programa. Los límites salen de los guiones exportados.
CLIMA = [
    ('Intensidad', [('intensidad', 'Intensidad', 'Partículas, niebla, rayos, nieve y cambio de cielo, todo a la vez.')]),
    ('Viento', [('viento_direccion', 'Dirección (°)', 'Hacia dónde sopla.'), ('viento_fuerza', 'Fuerza (m/s)', 'Inclina la lluvia y arrastra hojas, nieve y polvo.'), ('rafagas', 'Ráfagas', ''), ('rafagas_frecuencia', 'Frecuencia de las ráfagas', '')]),
    ('Rayos', [('rayos_activos', 'Rayos automáticos', 'Caen solos de vez en cuando.'), ('rayos_por_minuto', 'Rayos por minuto', ''), ('rayos_energia', 'Fuerza del destello', ''), ('rayos_duracion', 'Duración (s)', ''), ('rayos_color', 'Color', '')]),
    ('Niebla del clima', [('niebla_activa', 'Con niebla', 'La cantidad y el color se cambian arriba, en Luz y niebla.'), ('niebla_cielo', 'Sobre el cielo', 'Cuánto tapa el horizonte y las nubes.'), ('niebla_densidad_altura', 'Niebla baja', 'Capa pegada al suelo, en el juego.'), ('niebla_altura', 'Hasta qué altura (m)', 'Altura de la niebla baja.')]),
    ('Suelo: nieve y agua', [('nieve_suelo', 'Nieve acumulada', 'Cubre lo que mira hacia arriba. No cae bajo techo.'), ('nieve_color', 'Color de la nieve', ''), ('humedad', 'Suelo mojado', ''), ('charcos', 'Charcos', 'Necesita suelo mojado.')]),
    ('Fenómenos del cielo', [('aurora', 'Aurora boreal', 'Se ve de noche.'), ('aurora_color_a', 'Aurora: color de abajo', ''), ('aurora_color_b', 'Aurora: color de arriba', ''), ('arcoiris', 'Arcoíris', 'Sale en el lado contrario al sol, y mejor con el sol bajo.'), ('tornado', 'Tornado', ''), ('tornado_azimut', 'Dirección del tornado (°)', '')]),
    ('Sonido', [('sonido_volumen', 'Volumen general', ''), *((f'sonido_{k}', n, '') for k, n in (('lluvia', 'Lluvia'), ('viento', 'Viento'), ('truenos', 'Truenos'), ('granizo', 'Granizo'), ('arena', 'Arena'), ('fuego', 'Fuego'), ('grillos', 'Grillos'), ('pajaros', 'Pájaros'), ('estruendo', 'Estruendo')))]),
]
CAPA = [('activa', 'Activa', ''), ('forma', 'Forma', ''), ('densidad', 'Cantidad', 'Partículas alrededor de la cámara.'), ('area', 'Zona alrededor de la cámara (m)', ''), ('altura', 'Altura de la zona (m)', ''), ('velocidad', 'Velocidad de caída (m/s)', 'En negativo, suben.'), ('variacion_velocidad', 'Variación de velocidad', ''), ('influencia_viento', 'Cuánto la arrastra el viento', ''), ('vaiven', 'Vaivén', ''), ('vaiven_frecuencia', 'Rapidez del vaivén', ''), ('giro', 'Giro', ''), ('volteo', 'Volteo', 'Como una hoja que da vueltas al caer.'), ('tamano', 'Tamaño (m)', ''), ('variacion_tamano', 'Variación de tamaño', ''), ('estiramiento', 'Estiramiento', 'Alarga la partícula en la dirección en que cae.'), ('suavidad', 'Suavidad', ''), ('color_a', 'Color', ''), ('color_b', 'Segundo color', 'Cada partícula sale entre uno y otro.'), ('opacidad', 'Opacidad', ''), ('brillo', 'Brillo propio', 'Para brasas, luciérnagas o magia.'), ('parpadeo', 'Parpadeo', ''), ('parpadeo_frecuencia', 'Rapidez del parpadeo', ''), ('aditivo', 'Sumar luz', 'Para cosas que brillan.'), ('choca', 'Choca con el suelo y los techos', 'En el juego.'), ('salpicaduras', 'Salpicaduras', 'En el juego.'), ('salpicadura_tamano', 'Tamaño de las salpicaduras', ''), ('salpicadura_duracion', 'Duración de las salpicaduras', '')]


def field(gd, k, n, d):
    m = re.search(r'^(@export\S*?)(?:\((.*)\))? var ' + k + r' := (.+?)\s*$', gd, re.M); kind, args, value = m.groups(); out = {'k': k, 'n': n, 'd': d}
    if kind == '@export_enum': return {**out, 't': 'o', 'o': re.findall(r'"([^"]+)"', args)}
    if 'color' in kind: return {**out, 't': 'c'}
    if value in ('true', 'false'): return {**out, 't': 'b'}
    a, b, step = [float(x) for x in args.split(',')[:3]]; wide = {'q': 2.5} if b / max(step, 1e-9) > 2000 and a >= 0 and step < 1 else {}
    return {**out, 't': 'n', 'a': a, 'b': b, **({'e': 1, 'q': 2.5} if step == 1 else wide)}


with tempfile.TemporaryDirectory() as d:
    read = export(d, 'Atardecer', 'Aguacero'); s = read('cielo.gdshader'); ruido, fen, comun = (read(f'clima/{f}.gdshaderinc') for f in ('ruido', 'fenomenos', 'particulas_comun'))
    body = s[s.index('// Ruido y utilidades'):s.index('#include "clima/ruido')]
    open(f'{ROOT}/src/view/cielo.glsl', 'w').write(HEAD + uniforms(s[:s.index('uniform sampler2D ruido_nubes')]) + 'uniform sampler2D ruido_nubes;\nvec4 cloud_tap(vec2 uv) { return textureLod(ruido_nubes, uv, 0.0); }\n' + body + ruido + bare(fen))
    open(f'{ROOT}/src/view/clima.glsl', 'w').write(HEAD + bare(comun[:comun.index('// --- Salpicaduras')]))
    json.dump(sky_controls(s), open(f'{PUB}/cielo_ajustes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    clima, capa = read('clima/clima.gd'), read('clima/clima_capa.gd')
    json.dump({'clima': [{'titulo': t, 'campos': [field(clima, *f) for f in l]} for t, l in CLIMA], 'capa': [field(capa, *f) for f in CAPA]}, open(f'{PUB}/clima_ajustes.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    shutil.copytree(f'{d}/e/godot/entorno/clima/sonidos', f'{PUB}/clima', dirs_exist_ok=True, ignore=shutil.ignore_patterns('*.import'))
    shutil.copy(f'{d}/e/godot/entorno/ruido_nubes.png', f'{PUB}/ruido_nubes.png')
L = json.load(open(f'{PUB}/cielos.json'))
# Un clima neutro, que no cambia el cielo: los cielos listos lo usan para llevar aurora, partículas o sonidos.
if not any(x.get('mezcla') == 0 for x in L):
    day = next(x for x in L if x['cielo'] == 'Día despejado' and not x['clima']); L.append({**day, 'clima': 'Despejado', 'mezcla': 0})
for x in L:
    with tempfile.TemporaryDirectory() as d:
        read = export(d, x['cielo'], x['clima'], x.get('mezcla', 1)); x['entorno'] = read('cielo_environment.tres')
        if x['clima']: x['tiempo'] = read('clima.tscn')
json.dump(L, open(f'{PUB}/cielos.json', 'w'), ensure_ascii=False)
