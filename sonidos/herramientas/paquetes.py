"""Construye paquetes/ a partir de paquetes CC0 de OpenGameArt ya descomprimidos.

Uso: python3 herramientas/paquetes.py <carpeta con una subcarpeta por paquete> <meta.json>
meta.json: {"<id de la página>": {"titulo", "autor", "licencias"}}. Necesita ffmpeg.
Cada regla es (patrón sobre la ruta, categoría, nombre en español[, es bucle]). Gana la primera; «None» descarta.
"""
import concurrent.futures, json, os, re, shutil, subprocess, sys

RETRO = [
    (r'Death Screams/Alien', 'criaturas', 'Alarido alienígena retro'), (r'Death Screams/Android', 'criaturas', 'Robot destruido retro'),
    (r'Death Screams', 'personajes', 'Grito de muerte retro'), (r'Explosions', 'golpes', 'Explosión retro'),
    (r'Alarms?/', 'interfaz', 'Alarma retro'), (r'Buttons?/', 'interfaz', 'Botón retro'), (r'Coins?/', 'objetos', 'Moneda retro'),
    (r'Menu Sounds', 'interfaz', 'Menú retro'), (r'Fanfares', 'interfaz', 'Fanfarria retro'), (r'Impacts', 'golpes', 'Impacto retro'),
    (r'Interactions', 'objetos', 'Objeto recogido retro'), (r'Damage', 'personajes', 'Daño retro'), (r'High Pitched|Neutral|Simple|Weird|Negative|Positive|Pause', 'interfaz', 'Aviso retro'),
    (r'Climbing|Ladder', 'movimiento', 'Trepar retro'), (r'Dooors|Doors|Portals', 'objetos', 'Puerta o portal retro'), (r'Falling', 'movimiento', 'Caída retro'),
    (r'Footsteps', 'pasos', 'Paso retro'), (r'Jump', 'movimiento', 'Salto retro'), (r'Vehicle', 'vehiculos', 'Vehículo retro'),
    (r'Laser', 'golpes', 'Láser retro'), (r'Melee', 'golpes', 'Golpe cuerpo a cuerpo retro'), (r'Weapons', 'golpes', 'Disparo retro'), (r'', 'interfaz', 'Sonido retro')]

REGLAS = {
    '100-cc0-metal-and-wood-sfx': [(r'door_open', 'objetos', 'Abrir puerta'), (r'wood_hammer|hammer', 'oficios', 'Martillo'), (r'keys', 'objetos', 'Llaves'), (r'lock', 'objetos', 'Abrir cerradura'),
        (r'metal_(close|slam)', 'objetos', 'Cierre metálico'), (r'metal_open', 'objetos', 'Apertura metálica'), (r'metal_fall', 'golpes', 'Metal que cae'), (r'metal', 'golpes', 'Golpe en metal'), (r'tools', 'oficios', 'Herramientas'),
        (r'wood_(close|slam)', 'objetos', 'Portazo de madera'), (r'wood_(break|crack)', 'golpes', 'Madera que se rompe'), (r'wood_fall', 'golpes', 'Madera que cae'), (r'wood_squeak', 'tension', 'Crujido de madera'), (r'wood', 'golpes', 'Golpe en madera'), (r'', 'objetos', 'Objeto')],
    '100-cc0-sfx': [(r'bell', 'objetos', 'Campana'), (r'gong', 'objetos', 'Gong'), (r'dishes|pot_', 'oficios', 'Cocina: platos y ollas'), (r'door_open|box_open', 'objetos', 'Abrir puerta'), (r'microwave', 'objetos', 'Microondas'), (r'door', 'objetos', 'Cerrar puerta'),
        (r'explosion', 'golpes', 'Explosión'), (r'glass', 'golpes', 'Cristal'), (r'hit|slam', 'golpes', 'Golpe seco'), (r'key_open', 'objetos', 'Llave en cerradura'), (r'machine', 'oficios', 'Máquina'), (r'metal', 'golpes', 'Golpe en metal'),
        (r'paper', 'objetos', 'Papel'), (r'plop', 'agua', 'Gota'), (r'shot', 'golpes', 'Disparo'), (r'splash', 'agua', 'Salpicadura'), (r'spring', 'objetos', 'Muelle'), (r'switch', 'objetos', 'Interruptor'), (r'toilet', None, ''), (r'tools', 'oficios', 'Herramientas'), (r'wood', 'golpes', 'Golpe en madera'), (r'', 'objetos', 'Objeto raro')],
    '100-cc0-sfx-2': [(r'air', 'movimiento', 'Movimiento de aire'), (r'door', 'objetos', 'Puerta'), (r'footstep_wet', 'pasos', 'Paso mojado'), (r'footstep_wood', 'pasos', 'Paso en madera'), (r'footstep', 'pasos', 'Paso'), (r'glass', 'golpes', 'Cristal'), (r'items', 'objetos', 'Recoger objeto'),
        (r'lock', 'objetos', 'Abrir cerradura'), (r'loop_ambient', 'ambientes', 'Ambiente', 1), (r'construction', 'ambientes', 'Ciudad: obra', 1), (r'highway', 'ambientes', 'Ciudad: autopista', 1), (r'loop_machine', 'ambientes', 'Máquina en marcha', 1), (r'loop_water', 'agua', 'Agua corriente', 1),
        (r'metal', 'golpes', 'Golpe en metal'), (r'stones', 'golpes', 'Piedras'), (r'switch', 'objetos', 'Interruptor'), (r'thunder', 'clima', 'Trueno'), (r'wood', 'golpes', 'Golpe en madera'), (r'hit', 'golpes', 'Golpe seco'), (r'', 'objetos', 'Objeto variado')],
    '80-cc0-creature-sfx': [(r'alien', 'criaturas', 'Alienígena'), (r'barking', 'animales', 'Ladrido'), (r'breath|nose', 'personajes', 'Respiración'), (r'bug', 'criaturas', 'Insecto'), (r'burble', 'criaturas', 'Gorgoteo de criatura'), (r'burp', 'personajes', 'Eructo'), (r'cough', 'personajes', 'Tos'), (r'cute', 'criaturas', 'Criatura simpática'), (r'eat', 'personajes', 'Comer'),
        (r'grunt', 'personajes', 'Esfuerzo'), (r'howl', 'animales', 'Aullido'), (r'hurt', 'personajes', 'Quejido de dolor'), (r'monster', 'criaturas', 'Monstruo'), (r'ooh', 'personajes', 'Exclamación'), (r'roar', 'criaturas', 'Rugido'), (r'scream', 'personajes', 'Grito'), (r'snore', 'personajes', 'Ronquido'), (r'spit', 'criaturas', 'Escupitajo'), (r'troll', 'criaturas', 'Trol'), (r'', 'criaturas', 'Criatura')],
    '80-cc0-creture-sfx-2': [(r'alien', 'criaturas', 'Alienígena'), (r'attack', 'criaturas', 'Ataque de criatura'), (r'breath', 'personajes', 'Respiración'), (r'bug', 'criaturas', 'Insecto'), (r'die', 'criaturas', 'Muerte de criatura'), (r'grunt', 'personajes', 'Esfuerzo'), (r'human', 'personajes', 'Voz humana'), (r'monster', 'criaturas', 'Monstruo'), (r'roar', 'criaturas', 'Rugido'), (r'slime', 'criaturas', 'Limo'), (r'snore', 'personajes', 'Ronquido'), (r'stomp', 'criaturas', 'Pisotón de gigante'), (r'', 'criaturas', 'Criatura')],
    '80-cc0-rpg-sfx': [(r'blade', 'golpes', 'Espada'), (r'book', 'objetos', 'Libro y páginas'), (r'chain', 'objetos', 'Cadenas'), (r'creature_die', 'criaturas', 'Muerte de criatura'), (r'creature_hurt', 'criaturas', 'Criatura herida'), (r'creature_monster', 'criaturas', 'Monstruo'), (r'creature_roar', 'criaturas', 'Rugido'), (r'creature_slime', 'criaturas', 'Limo'), (r'creature', 'criaturas', 'Criatura'),
        (r'coins', 'objetos', 'Monedas'), (r'gem', 'objetos', 'Gema'), (r'item_', 'objetos', 'Recoger objeto'), (r'lock', 'objetos', 'Abrir cerradura'), (r'metal', 'golpes', 'Golpe en metal'), (r'spell_fire', 'magia', 'Hechizo de fuego'), (r'spell', 'magia', 'Hechizo'), (r'stones', 'golpes', 'Piedras'), (r'wood', 'golpes', 'Golpe en madera'), (r'', 'objetos', 'Objeto variado')],
    '50-rpg-sound-effects': [(r'belt|leather|cloth', 'movimiento', 'Roce de ropa y cuero'), (r'bookFlip', 'objetos', 'Papel: pasar página'), (r'book', 'objetos', 'Libro'), (r'chop', 'oficios', 'Hachazo'), (r'creak', 'tension', 'Crujido de madera'), (r'doorClose', 'objetos', 'Cerrar puerta'), (r'doorOpen', 'objetos', 'Abrir puerta'), (r'knife', 'golpes', 'Cuchillo'), (r'footstep', 'pasos', 'Paso'), (r'Coins', 'objetos', 'Monedas'), (r'Pot', 'oficios', 'Cocina: olla'), (r'metal', 'objetos', 'Pestillo'), (r'', 'objetos', 'Objeto')],
    '40-cc0-water-splash-slime-sfx': [(r'loop_bubbles', 'agua', 'Burbujas', 1), (r'loop_rain', 'clima', 'Lluvia', 1), (r'loop_water', 'agua', 'Agua corriente', 1), (r'bubble', 'agua', 'Burbuja'), (r'slime', 'criaturas', 'Limo'), (r'', 'agua', 'Salpicadura')],
    '30-cc0-sfx-loops': [(r'alarm', 'interfaz', 'Alarma', 1), (r'ambient', 'ambientes', 'Ambiente', 1), (r'machine|pump', 'ambientes', 'Máquina en marcha', 1), (r'noise', 'tension', 'Ruido inquietante', 1), (r'rain', 'clima', 'Lluvia', 1), (r'rolling', 'objetos', 'Objeto rodando', 1), (r'saw', 'oficios', 'Sierra', 1), (r'boiling', 'oficios', 'Cocina: agua hirviendo', 1), (r'water', 'agua', 'Agua corriente', 1), (r'', 'tension', 'Zumbido extraño', 1)],
    'dark-ambiences': [(r'', 'tension', 'Ambiente oscuro', 1)],
    'monster-sound-pack-volume-1': [(r'', 'criaturas', 'Monstruo')],
    '60-cc0-sci-fi-sfx': [(r'', 'objetos', 'Efecto espacial')],
    '50-cc0-sci-fi-sfx': [(r'beep|terminal', 'interfaz', 'Ordenador espacial'), (r'explosion', 'golpes', 'Explosión espacial'), (r'loop_ambient', 'ambientes', 'Ambiente espacial', 1), (r'loop_machine', 'ambientes', 'Máquina espacial', 1), (r'laser|shoot', 'golpes', 'Láser'), (r'rocket', 'vehiculos', 'Cohete'), (r'teleport', 'magia', 'Teletransporte'), (r'', 'objetos', 'Efecto espacial')],
    '25-cc0-bang-firework-sfx': [(r'cannon', 'golpes', 'Cañonazo'), (r'fw_loop', 'ambientes', 'Fuegos artificiales', 1), (r'fw', 'golpes', 'Fuego artificial'), (r'shot', 'golpes', 'Disparo'), (r'', 'golpes', 'Explosión')],
    '75-cc0-breaking-falling-hit-sfx': [(r'glass_br', 'golpes', 'Cristal roto'), (r'glass', 'golpes', 'Cristal'), (r'metal_fall', 'golpes', 'Metal que cae'), (r'metal', 'golpes', 'Golpe en metal'), (r'rock', 'golpes', 'Piedras'), (r'wood_br', 'golpes', 'Madera que se rompe'), (r'wood_fall', 'golpes', 'Madera que cae'), (r'wood', 'golpes', 'Golpe en madera'), (r'break', 'golpes', 'Rotura'), (r'fall', 'golpes', 'Objeto que cae'), (r'', 'golpes', 'Golpe seco')],
    '512-sound-effects-8-bit-style': RETRO,
    '63-digital-sound-effects-lasers-phasers-space-etc': [(r'laser|phaser', 'golpes', 'Láser'), (r'zap', 'magia', 'Rayo eléctrico'), (r'powerUp', 'interfaz', 'Mejora obtenida'), (r'phaseJump', 'magia', 'Teletransporte'), (r'spaceTrash', 'objetos', 'Chatarra espacial'), (r'', 'interfaz', 'Aviso digital')],
    '42-snow-and-gravel-footsteps': [(r'ice', 'pasos', 'Paso en nieve y hielo'), (r'', 'pasos', 'Paso en grava nevada')],
    'fantozzis-footsteps-grasssand-stone': [(r'/flac/', None, ''), (r'Sand', 'pasos', 'Paso en hierba o arena'), (r'', 'pasos', 'Paso en piedra')],
    'racing-car-engine-sound-loops': [(r'', 'vehiculos', 'Motor de coche', 1)],
    'zombies-sound-pack': [(r'', 'criaturas', 'Zombi')],
    '37-hitspunches': [(r'', 'golpes', 'Puñetazo')],
    'sci-fi-sounds': [(r'computer', 'interfaz', 'Ordenador espacial'), (r'doorC', 'objetos', 'Puerta espacial que se cierra'), (r'doorO', 'objetos', 'Puerta espacial que se abre'), (r'[eE]xplosion', 'golpes', 'Explosión espacial'), (r'forceField', 'magia', 'Escudo de energía'), (r'impactMetal', 'golpes', 'Golpe en metal'), (r'laser', 'golpes', 'Láser'), (r'slime', 'criaturas', 'Limo'), (r'', 'vehiculos', 'Motor de nave')],
    'interface-sounds': [(r'click|tick|select|toggle|switch', 'interfaz', 'Clic de menú'), (r'scroll', 'interfaz', 'Desplazar lista'), (r'open|maximize', 'interfaz', 'Abrir menú'), (r'close|minimize|back', 'interfaz', 'Cerrar menú'), (r'confirm', 'interfaz', 'Confirmar'), (r'error', 'interfaz', 'Error'), (r'question|bong', 'interfaz', 'Notificación'), (r'drop', 'interfaz', 'Pieza que encaja'), (r'glitch', 'interfaz', 'Interferencia'), (r'', 'interfaz', 'Toque de interfaz')],
    'dog-sounds': [(r'/Raw/', None, ''), (r'Sad', 'animales', 'Perro triste'), (r'', 'animales', 'Ladrido de perro')],
    'horse-trotting': [(r'', 'animales', 'Caballo al trote')],
    'cat-purr-meow': [(r'purr\w*_loop', 'animales', 'Ronroneo de gato', 1), (r'', 'animales', 'Maullido de gato')],
    'car-sound-effects-pack-low-quality': [(r'Accel', 'vehiculos', 'Coche acelerando'), (r'Loop', 'vehiculos', 'Motor de coche', 1), (r'Start', 'vehiculos', 'Arranque de coche'), (r'Turning_Off', 'vehiculos', 'Apagar motor'), (r'Horn', 'vehiculos', 'Claxon'), (r'Brake', 'vehiculos', 'Freno de mano'), (r'', 'vehiculos', 'Puerta de coche')],
    'car-engine-start-01': [(r'', 'vehiculos', 'Arranque de coche')],
    '15-vocal-male-strainhurtpainjump-sounds': [(r'', 'personajes', 'Quejido de hombre')],
    'female-hurt-grunts-groans': [(r'', 'personajes', 'Quejidos de mujer (serie)')],
    'heartbeat-sounds': [(r'fast', 'personajes', 'Latido rápido', 1), (r'', 'personajes', 'Latido lento', 1)],
    'horror-breathing': [(r'\.(mp3|wav)$', None, ''), (r'', 'personajes', 'Respiración de terror')],
    'handgun-reload-sound-effect': [(r'', 'golpes', 'Recarga de pistola')],
    'magic-spell-sfx': [(r'', 'magia', 'Hechizo')],
    'ambient-bird-sounds': [(r'', 'animales', 'Aves de fondo', 1)],
    'helicopter-sfx': [(r'', 'vehiculos', 'Helicóptero')],
    'tree-chop-fall-thud': [(r'', 'oficios', 'Talar un árbol')],
    'breaking-rock': [(r'', 'oficios', 'Picar piedra')],
    'footsteps-leather-cloth-armor': [(r'metal', 'pasos', 'Paso con armadura'), (r'lth', 'pasos', 'Paso con botas de cuero'), (r'', 'pasos', 'Paso con calzado de tela')],
    'superpowers-assets-sound-effects': [(r'forest-amb', 'ambientes', 'Bosque', 1), (r'desert-amb', 'ambientes', 'Desierto', 1), (r'monster', 'criaturas', 'Monstruo'), (r'dinosaur', 'criaturas', 'Dinosaurio'), (r'victory|succes', 'interfaz', 'Victoria'), (r'game-over', 'interfaz', 'Derrota'), (r'woosh', 'movimiento', 'Movimiento de aire'), (r'alert', 'interfaz', 'Alerta'), (r'gold', 'objetos', 'Monedas'), (r'boss-death|/death|/kill', 'criaturas', 'Muerte de enemigo'), (r'magic', 'magia', 'Hechizo'), (r'cure', 'magia', 'Curación'), (r'menu', 'interfaz', 'Clic de menú'), (r'power-up', 'interfaz', 'Mejora obtenida'), (r'secret', 'interfaz', 'Secreto descubierto'), (r'sword', 'golpes', 'Espada'), (r'voice', 'personajes', 'Voz de juego'),
        (r'reload|/ammo', 'golpes', 'Recarga de arma'), (r'no-ammo', 'golpes', 'Arma sin munición'), (r'arrow', 'golpes', 'Flecha'), (r'laser', 'golpes', 'Láser'), (r'gun|shoot', 'golpes', 'Disparo'), (r'flame', 'golpes', 'Lanzallamas'), (r'explosion', 'golpes', 'Explosión'), (r'glass|window', 'golpes', 'Cristal roto'), (r'raven', 'animales', 'Cuervo'), (r'bulls', 'animales', 'Toros'), (r'step', 'pasos', 'Paso en arena'), (r'wood', 'golpes', 'Golpe en madera'), (r'hit|impact', 'golpes', 'Golpe seco'),
        (r'rpg-battle', 'golpes', 'Combate de rol'), (r'medieval', 'golpes', 'Combate medieval'), (r'ninja', 'golpes', 'Combate ninja'), (r'space', 'golpes', 'Combate espacial'), (r'', 'objetos', 'Efecto variado')],
    'battle-theme-a': [(r'', 'musica', 'Música de combate', 1)], 'town-theme-rpg': [(r'', 'musica', 'Música de pueblo', 1)], 'creepy': [(r'', 'musica', 'Música de terror')],
    '4-chiptunes-adventure': [(r'Boss', 'musica', 'Música de jefe retro', 1), (r'Select', 'musica', 'Música de menú retro', 1), (r'', 'musica', 'Música de nivel retro', 1)],
    'winning-the-race': [(r'', 'musica', 'Música de carreras')],
    'jrpg-pack-1-exploration': [(r'Military', 'musica', 'Música de infiltración: base militar', 1), (r'Sneaking', 'musica', 'Música de infiltración: a escondidas', 1), (r'Mines', 'musica', 'Música de exploración: minas', 1), (r'Nights', 'musica', 'Música de exploración: noche en la pradera', 1), (r'Tropical', 'musica', 'Música de exploración: isla tropical', 1), (r'', 'musica', 'Música de exploración: praderas', 1)],
    'jrpg-pack-2-towns': [(r'Bazaar', 'musica', 'Música de pueblo: bazar', 1), (r'Coast', 'musica', 'Música de pueblo: costa', 1), (r'', 'musica', 'Música de pueblo', 1)],
    'crystal-cave-song18': [(r'', 'musica', 'Música de puzle: cueva de cristal', 1)], 'happy-lullaby-song17': [(r'', 'musica', 'Música de granja: nana alegre', 1)], 'enchanted-tiki-86': [(r'', 'musica', 'Música de puzle: tiki encantado')],
    'ambience-pack-1-sci-fi-horror': [(r'', 'tension', 'Ambiente de terror espacial')],
    '85-short-music-jingles': [(r'', 'musica', 'Sintonía corta')],
}
# Las voces conservan la frase original (están en inglés).
FRASES = {'voiceover-pack-40-lines', 'voiceover-pack-fighter-40-taunts', 'female-rpg-voice-starter-pack'}


def main(origen, meta):
    meta = json.load(open(meta))
    destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'paquetes')
    paquetes, tareas = [], []
    for pid in [*REGLAS, *sorted(FRASES)]:
        m = meta[pid]
        assert 'CC0' in m['licencias'], pid
        shutil.rmtree(os.path.join(destino, pid), ignore_errors=True)
        os.makedirs(os.path.join(destino, pid))
        rutas = sorted(os.path.relpath(os.path.join(r, f), origen) for r, _, fs in os.walk(os.path.join(origen, pid)) for f in fs
                       if re.search(r'\.(wav|ogg|mp3|flac)$', f, re.I) and not f.startswith('.') and '__MACOSX' not in r)
        elegidos = []
        for ruta in rutas:
            if pid in FRASES:
                if 'Preview' in ruta: continue
                frase = os.path.splitext(os.path.basename(ruta))[0].replace('_', ' ')
                quien = 'mujer' if 'emale' in ruta or pid.startswith('female') else 'hombre' if 'Male' in ruta else 'locutor'
                elegidos.append((ruta, 'personajes', f'Voz de {quien}: {frase}', 0))
                continue
            dentro = ruta[len(pid):]
            regla = next(r for r in REGLAS[pid] if re.search(r[0], dentro))
            if regla[1]: elegidos.append((ruta, regla[1], regla[2], len(regla) > 3))
        total, visto, items = {}, {}, []
        for e in elegidos: total[e[2]] = total.get(e[2], 0) + 1
        for k, (ruta, cat, nombre, bucle) in enumerate(elegidos, 1):
            visto[nombre] = visto.get(nombre, 0) + 1
            ext = os.path.splitext(ruta)[1].lower()
            sale = f'{k:03}' + ('.ogg' if ext != '.mp3' else '.mp3')
            tareas.append((os.path.join(origen, ruta), os.path.join(destino, pid, sale), cat in ('musica', 'tension')))
            items.append({'archivo': sale, 'nombre': nombre if total[nombre] == 1 else f'{nombre} {visto[nombre]}', 'categoria': cat, **({'bucle': True} if bucle else {})})
        paquetes.append({'id': pid, 'titulo': m['titulo'], 'autor': m['autor'], 'licencia': 'CC0 1.0', 'url': 'https://opengameart.org/content/' + pid, 'sonidos': items})

    def convierte(t):
        a, b, largo = t
        misma = os.path.splitext(a)[1].lower() == os.path.splitext(b)[1]
        if misma and not (largo and b.endswith('.ogg') and os.path.getsize(a) > 2_500_000): shutil.copyfile(a, b)
        else: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-vn', '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '3' if largo else '5', b], check=True)
        r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', b], capture_output=True, text=True, check=True)
        return round(float(r.stdout), 2)
    with concurrent.futures.ThreadPoolExecutor(os.cpu_count()) as pool: dur = list(pool.map(convierte, tareas))
    i = 0
    for p in paquetes:
        for s in p['sonidos']: s['duracion'] = dur[i]; i += 1
    with open(os.path.join(destino, 'indice.json'), 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in paquetes) + '\n]\n')
    print(len(paquetes), 'paquetes,', i, 'sonidos')


main(*sys.argv[1:])
