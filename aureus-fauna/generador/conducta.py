"""Ficha de conducta de cada animal para plantillas/cerebro.gd y AureusCerebro.cs: modelos/conducta.json

    python conducta.py

Las velocidades salen de los propios movimientos: es a lo que hay que avanzar para que las patas no patinen.
"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
import glb
from importar import SAL

# grupo: ids; tope de carrera (m/s), miedo al jugador (m), manada (cuantos metros se separan como mucho; 0 = solitario), agua, con el jugador
VENADOS = ('uapiti', 'ciervo_rojo', 'cierva', 'venado_cola_blanca', 'alce', 'reno', 'chital', 'chital_macho', 'cervatillo', 'corzo'); OVINOS = ('carnero', 'carnero_blanco', 'carnero_negro', 'oveja', 'oveja_negra', 'muflon'); VACAS = ('vaca', 'vaca_frisona', 'vaca_jersey', 'toro_angus', 'ternero')
LOBOS = ('lobo_gris', 'lobo_artico', 'lobo_negro'); ZORROS = ('zorro_rojo', 'zorro_artico'); OSOS = ('oso_polar', 'oso_pardo', 'oso_negro', 'panda', 'osezno'); ROEDORES = ('rata', 'rata_blanca', 'raton'); COCOS = ('cocodrilo', 'cocodrilo_nilo', 'aligator_blanco')
CABALLOS = ('caballo', 'caballo_negro', 'caballo_blanco', 'potro'); PERROS = ('perro', 'perro_negro', 'perro_pastor', 'cachorro'); GATOS = ('gato', 'gato_negro', 'gato_gris', 'gatito'); GALLINAS = ('gallina', 'gallina_blanca', 'gallo', 'pollito'); CERDOS = ('cerdo', 'lechon'); CONEJOS = ('conejo', 'conejo_blanco', 'conejo_gris'); LEONES = ('leon', 'leona', 'cachorro_leon'); TIGRES = ('tigre', 'tigre_blanco'); ELEFANTES = ('elefante', 'cria_elefante')
PAJAROS = ('petirrojo', 'gorrion', 'azulejo', 'mirlo', 'canario'); GANSOS = ('ganso', 'ganso_blanco', 'ganso_canada', 'cisne_mudo', 'pato', 'pata', 'patito'); RANAS = ('rana', 'rana_ojos_rojos', 'rana_bermeja', 'rana_dardo_azul', 'rana_dardo_dorada')
T = {**{i: dict(tope=15, miedo=16, manada=9, agua='vadea') for i in VENADOS}, **{i: dict(tope=9, miedo=9, manada=6, agua='evita') for i in OVINOS}, **{i: dict(tope=7.5, miedo=3, manada=10, agua='vadea', jugador='ignorar') for i in VACAS},
     **{i: dict(tope=9, miedo=14, manada=8, agua='evita') for i in LOBOS}, 'coyote': dict(tope=8, miedo=14, manada=0, agua='evita'), **{i: dict(tope=6, miedo=12, manada=0, agua='evita') for i in ZORROS}, **{i: dict(tope=8, miedo=5, manada=0, agua='vadea', jugador='defenderse') for i in OSOS},
     **{i: dict(tope=1.4, miedo=4, manada=1.5, agua='evita') for i in ROEDORES}, **{i: dict(tope=3.5, miedo=4, manada=0, agua='flota', jugador='defenderse') for i in COCOS}, **{i: dict(tope=0, miedo=5, manada=5, agua='flota') for i in GANSOS}, **{i: dict(tope=0, miedo=1.5, manada=0, agua='evita') for i in RANAS},
     **{i: dict(tope=14, miedo=6, manada=10, agua='vadea') for i in CABALLOS}, **{i: dict(tope=10, miedo=2, manada=6, agua='vadea', jugador='ignorar') for i in PERROS}, **{i: dict(tope=9, miedo=2.5, manada=0, agua='evita') for i in GATOS}, **{i: dict(tope=3.2, miedo=2, manada=4, agua='evita') for i in GALLINAS}, **{i: dict(tope=5, miedo=2.5, manada=6, agua='evita') for i in CERDOS}, **{i: dict(tope=7, miedo=8, manada=5, agua='evita') for i in CONEJOS},
     **{i: dict(tope=14, miedo=7, manada=10, agua='evita', jugador='defenderse') for i in LEONES}, **{i: dict(tope=14, miedo=7, manada=0, agua='vadea', jugador='defenderse') for i in TIGRES}, **{i: dict(tope=6, miedo=5, manada=12, agua='vadea', jugador='defenderse') for i in ELEFANTES}}
T['cachorro_leon'].update(jugador='huir'); T['cria_elefante'].update(jugador='huir'); T['gatito'].update(tope=5); T['cachorro'].update(tope=6)
T['patito'].update(manada=1.2, miedo=4); T['pato'].update(manada=3); T['pata'].update(manada=3)
T['panda'].update(jugador='ignorar', miedo=3); T['osezno'].update(jugador='huir', miedo=8); T['muflon'].update(miedo=18, tope=11); T['cervatillo'].update(tope=9); T['alce'].update(jugador='defenderse', miedo=7)
GRANDES = [x for x in VENADOS if x != 'alce'] + ['vaca', 'vaca_frisona', 'vaca_jersey', 'ternero', 'cerdo', 'lechon', *CABALLOS]
CAZA = {**{i: [x for x in VENADOS if x != 'alce'] + list(OVINOS) + ['ternero', 'lechon', 'potro', *CONEJOS, *GALLINAS] for i in LOBOS}, 'coyote': ['cervatillo', 'oveja', 'oveja_negra', 'lechon', *ROEDORES, *GANSOS, *CONEJOS, *GALLINAS], **{i: [*ROEDORES, *GANSOS, *PAJAROS, *CONEJOS, *GALLINAS] for i in ZORROS}, **{i: GRANDES + list(OVINOS) for i in ('leon', 'leona', *TIGRES)}, **{i: [*ROEDORES, *PAJAROS, 'pollito'] for i in GATOS[:3]}, 'oso_pardo': ['cervatillo', 'oveja', 'oveja_negra'], 'oso_polar': ['cervatillo', 'reno'], **{i: ['cervatillo', 'corzo', 'chital', 'oveja', 'ternero'] for i in COCOS},
        'tiburon_blanco': ['atun', 'salmon', 'bacalao', 'caballa', 'pinguino_rey'], 'tiburon_azul': ['caballa', 'atun', 'bacalao'], 'tiburon_martillo': ['raya_latigo', 'raya_aguila', 'pargo_rojo'], 'barracuda': ['caballa', 'pargo_rojo'], 'lucio': ['perca', 'trucha_arcoiris', 'carpa'], 'pirana': ['tetra_neon']}
# descansos: movimiento -> [cuanto le gusta, segundos minimos, segundos maximos]
CALMA = {'reposo': (3, 3, 9), 'pastar': (7, 6, 18), 'descansar': (1.2, 18, 45), 'alerta': (.6, 0, 0), 'olfatear': (2.5, 3, 8), 'sentarse': (1.2, 8, 22), 'echarse': (.9, 15, 40), 'aullar': (.25, 4, 7), 'jadear': (1.5, 4, 9), 'mirar': (2, 2, 6), 'asearse': (1.5, 3, 8), 'quieta': (2, 2, 6), 'bostezar': (.4, 0, 0)}
# Las crias van detras de su madre.
SIGUE = {'patito': ['pata', 'pato'], 'cervatillo': ['chital'], 'ternero': ['vaca', 'vaca_frisona', 'vaca_jersey'], 'osezno': ['oso_pardo'], 'potro': ['caballo', 'caballo_negro', 'caballo_blanco'], 'cachorro': ['perro', 'perro_negro'], 'gatito': ['gato', 'gato_gris', 'gato_negro'], 'pollito': ['gallina', 'gallina_blanca'], 'lechon': ['cerdo'], 'cachorro_leon': ['leona'], 'cria_elefante': ['elefante']}
# Aves que vuelan y se posan: segundos de vuelo seguidos y donde les gusta parar (0 suelo, 1 da igual, 2 en alto)
POSA = dict(aguila=((25, 60), 2), arpia=((12, 30), 2), halcon_peregrino=((20, 50), 2), condor_andino=((40, 90), 2), buho_real=((8, 20), 2), lechuza=((8, 22), 2), albatros=((40, 100), 0), gaviota=((15, 40), 1), pelicano=((15, 40), 1), fragata=((40, 100), 2), flamenco=((8, 18), 0), garza_azulada=((8, 18), 0),
            anade_real=((8, 18), 0), cisne=((8, 18), 0), paloma=((6, 18), 1), guacamayo=((8, 22), 2), tucan=((5, 14), 2), ave_del_paraiso=((5, 12), 2), colibri=((8, 22), 2), golondrina=((20, 50), 2), petirrojo=((3, 8), 1), gorrion=((3, 8), 1), azulejo=((4, 10), 2), mirlo=((3, 9), 1), canario=((3, 9), 2), cuervo=((8, 25), 1), pavo_real=((2, 5), 0), martin_pescador=((4, 10), 2), picamaderos=((4, 12), 2))
NOCHE = ('buho_real', 'lechuza', *LOBOS, 'coyote', *ZORROS, *ROEDORES, *RANAS); SIEMPRE = (*COCOS, *GATOS, *LEONES, *TIGRES)
# Vida y dano de cada golpe. Lo que no esta aqui sale de su tamano y no ataca.
VIDA = {**{i: (60, 16) for i in LOBOS}, 'coyote': (35, 10), **{i: (20, 6) for i in ZORROS}, **{i: (180, 34) for i in OSOS}, 'osezno': (40, 6), **{i: (150, 40) for i in COCOS}, **{i: (85, 12) for i in VENADOS}, 'cervatillo': (18, 0), 'corzo': (30, 4), 'alce': (170, 26), **{i: (50, 9) for i in OVINOS}, **{i: (150, 14) for i in VACAS}, 'toro_angus': (190, 30), 'ternero': (45, 0), **{i: (4, 1) for i in ROEDORES}, **{i: (140, 18) for i in CABALLOS}, 'potro': (55, 4), **{i: (40, 10) for i in PERROS}, 'cachorro': (12, 2), **{i: (16, 4) for i in GATOS}, 'gatito': (5, 1), **{i: (10, 2) for i in GALLINAS}, 'pollito': (2, 0), 'cerdo': (70, 9), 'lechon': (14, 0), **{i: (8, 0) for i in CONEJOS}, 'leon': (170, 38), 'leona': (150, 34), 'cachorro_leon': (30, 5), **{i: (180, 40) for i in TIGRES}, 'elefante': (500, 60), 'cria_elefante': (160, 12), **{i: (3, 0) for i in RANAS}, **{i: (4, 0) for i in PAJAROS}, **{i: (16, 3) for i in GANSOS}, 'patito': (3, 0), 'aguila': (30, 10), 'arpia': (32, 11), 'condor_andino': (40, 6), 'buho_real': (18, 6), 'tiburon_blanco': (260, 55), 'tiburon_azul': (120, 28), 'tiburon_martillo': (160, 32), 'tiburon_ballena': (600, 0), 'barracuda': (30, 14), 'pirana': (6, 5), 'lucio': (16, 6), 'manta': (160, 0)}
CARDUMEN = ('caballa', 'atun', 'tetra_neon', 'pirana', 'salmon', 'bacalao', 'perca', 'cirujano_azul', 'cirujano_amarillo', 'pargo_rojo', 'escalar', 'pez_disco', 'barracuda', 'raya_aguila'); FONDO = ('raya_latigo', 'morena', 'siluro', 'anguila', 'caballito_de_mar'); PLANEADORAS = ('aguila', 'arpia', 'condor_andino', 'albatros', 'pelicano', 'fragata', 'gaviota', 'halcon_peregrino', 'cuervo', 'garza_azulada')


def pasos(id):
    """Velocidad de cada marcha: la de las suelas mientras tocan el suelo."""
    m = glb.leer(SAL / f'{id}.glb', 'todos'); ms = [x for x in m.mallas if x['mat']['nombre'] not in ('melena', 'crin')]; o = {}
    if id in ELEFANTES: q = [i for i, n in enumerate(m.nombres) if n.startswith(('pie_', 'Ruka', 'Noga'))]; ms = [dict(x, v=x['v'][k], j=x['j'][k], w=x['w'][k]) for x in ms if (k := (x['w'] * np.isin(x['j'], q)).sum(1) > .5).sum() > 50]      # la trompa tambien toca el suelo
    for c in ('caminar', 'trotar', 'correr'):
        if c not in m.clips: continue
        G = m.clips[c]; W = [np.stack([m.piel(g, x) for g in G[::max(1, len(G) // 40)]]) for x in ms]; mn = min(t[..., 1].min() for t in W); h = max(np.ptp(t[0][:, 1]) for t in W); sel = []
        for x, t in zip(ms, W):
            k = np.where(t[..., 1].min(0) < mn + .03 * h)[0]
            if len(k): r = np.random.default_rng(0).permutation(k)[:300]; sel.append(dict(v=x['v'][r], j=x['j'][r], w=x['w'][r]))
        P = np.stack([np.concatenate([m.piel(g, s) for s in sel]) for g in G]); V = np.diff(P[..., 2], axis=0) * m.fps; y = np.maximum(P[1:, :, 1], P[:-1, :, 1]); q = y <= P[..., 1].min(0) + .12 * np.ptp(P[..., 1], 0) + 1e-6; v = -V[q]; o[c] = float(np.median(v[v > 0]))
    nada = None
    if 'nadar' in m.clips:      # hasta donde se hunde: un tercio del cuerpo, sin contar patas ni cuello
        G = m.clips['reposo'][0]; t = [k for k, n in enumerate(m.nombres) if n.startswith(('Chest', 'Spine', 'Pelvis'))]; y = np.concatenate([m.piel(G, x)[(x['w'] * np.isin(x['j'], t)).sum(1) > .7, 1] for x in ms]); nada = float(np.quantile(y, .02) + .36 * (np.quantile(y, .98) - np.quantile(y, .02)))
    return id, dict(o, **({'calado': nada} if nada else {}))


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    cat = json.loads((SAL / 'catalogo.json').read_text())
    with ProcessPoolExecutor(4) as e: V = dict(e.map(pasos, [x['id'] for x in cat if 'caminar' in x['clips'] and x['id'] not in POSA]))
    tam = {x['id']: x['medida'] for x in cat}
    for i in OSOS: V[i]['caminar'] = .352 * tam[i]      # el oso apoya toda la planta y la medida automatica se queda corta
    for i in ZORROS: V[i]['correr'] = V['lobo_gris']['correr'] * V[i]['caminar'] / V['lobo_gris']['caminar']      # mismo movimiento que el lobo
    teme = {}
    for c, l in CAZA.items():
        for p in l: teme.setdefault(p, []).append(c)
    R = {}
    for x in cat:
        i, m, cl = x['id'], x['medida'], x['clips']; caja = x['caja']; alto = caja[1]; una = x.get('una', []); f = T.get(i, {})
        d = dict(alto=round(alto, 3), radio=round(max(min(caja[0], caja[2]) * .5, .01), 3), largo=round(caja[2], 3), caza=CAZA.get(i, []), teme=teme.get(i, []), manada=f.get('manada', 0), miedo=f.get('miedo', 0), agua=f.get('agua', 'evita'), jugador=f.get('jugador', 'huir'))
        d['sigue'] = SIGUE.get(i, [])
        if i in GANSOS:
            v = V[i]; d.update(tipo='suelo', velocidad=[round(v['caminar'] * (2.2 if i == 'patito' else 1), 3), 0, 8 if m < .8 else 11], paso=[round(v['caminar'], 3), 1, 1], nado=round(.75 * m ** .5 * .62, 3), calado=round(v['calado'], 4), terreno=30 if m < .8 else 45, crucero=5 if m < .8 else 7, calma={'reposo': (2, 4, 10), 'pastar': (4, 8, 20)}, anda=.6, saltitos=False)
            if i == 'patito': d.update(tipo='tierra', velocidad=[d['velocidad'][0], 0, .55])      # aun no sabe volar
        elif i in V and i not in POSA:
            v = V[i]; r = min(v['correr'] * 1.15 if v['correr'] < f['tope'] else v['correr'], f['tope']); k = 2.2 if i in ROEDORES else 1.7 if i in CONEJOS else 1.5 if i in (*PERROS, *GATOS) else 1; d.update(tipo='tierra', paso=[round(v['caminar'], 3), round(v.get('trotar', 0), 3), round(v['correr'], 3)], velocidad=[round(v['caminar'] * (min(k, 1.5) if i in ROEDORES else 1), 3), round(min(v.get('trotar', 0), f['tope'] * .45), 3), round(r * k, 3)], terreno=6 if i in ROEDORES else 35)
            d['calma'] = {c: CALMA[c] for c in cl if c in CALMA and not (c == 'echarse' and c in una)}; d['anda'] = .35 if i in COCOS + OSOS[3:4] else .5
        elif i in RANAS: d.update(tipo='salta', velocidad=[round(m * 6, 3), 0, round(m * 11, 3)], paso=[1, 1, 1], terreno=4, calma={'reposo': (1, 2, 9)}, anda=.5)
        elif i in POSA:
            (v0, v1), pe = POSA[i]; anda = x['paso'] if x['paso'] > 0 else x['patas'] * .9 if 'saltar' in cl else 0; ca = {'posado': (5, 3, 9), 'acicalarse': (2, 0, 0)}
            if pe < 2: ca['beber'] = (3, 0, 0)      # picotea
            d.update(tipo='suelo', velocidad=[round(anda, 3), 0, round(float(np.clip(3.2 + 4.0 * m ** .6, 4, 10)), 2)], paso=[round(anda, 3) or 1, 1, 1], alto=round(x['alto'], 3), terreno=60 if m > .8 else 28, crucero=round(float(np.clip(m * 7, 3, 16)), 1), planea=i in PLANEADORAS, miedo=7 if m > .8 else 4, manada=6 if i in ('flamenco', 'paloma', 'gorrion', 'anade_real', 'gaviota', 'golondrina', 'cisne') else 0, calma=ca, anda=.4 if anda else 0, saltitos='saltar' in cl, vuela=[v0, v1], percha=pe, radio_suelo=round(x['cuerpo_r'] * .9, 4), agua='flota' if x['flota'] else 'evita')
            if x['flota']: d.update(calado=x['hondo'], nado=round(.4 * m ** .5, 3))
        elif x['grupo'] == 'Aves' and 'aletear' in cl: d.update(tipo='vuela', velocidad=[round(float(np.clip(3.5 + 4.2 * m ** .6, 4, 12)), 2), 0, round(float(np.clip(5 + 7 * m ** .6, 6, 20)), 2)], paso=[1, 1, 1], terreno=60 if m > .8 else 25, crucero=round(float(np.clip(m * 9, 3, 22)), 1), planea=i in PLANEADORAS, miedo=4, manada=6 if i in ('flamenco', 'paloma', 'gorrion', 'anade_real', 'gaviota', 'golondrina', 'vencejo', 'cisne') else 0, calma={}, anda=1)
        else: b = 1.1 if m < .5 else .55 if m < 3 else .3; d.update(tipo='nada', agua='vive', velocidad=[round(m * b, 3), 0, round(min(m * b * 4, 14), 3)], paso=[round(m * b * 1.2, 3), 1, 1], terreno=round(float(np.clip(m * 14, 4, 45)), 1), manada=round(m * 3.2, 2) if i in CARDUMEN else 0, miedo=round(float(np.clip(m * 4, 1, 4)), 2), fondo=i in FONDO, calma={}, anda=1, jugador='ignorar' if x['grupo'] == 'Tiburones' or m > 3 else 'huir')
        d['actividad'] = 2 if d['tipo'] in ('nada', 'vuela') or i in SIEMPRE else 1 if i in NOCHE else 0
        d['bebe'] = '' if d['tipo'] in ('nada', 'vuela') or i in RANAS + COCOS + GANSOS else next((c for c in ('beber', 'pastar', 'olfatear', 'mirar') if c in cl), '')
        d['duerme'] = '' if d['actividad'] == 2 else next((c for c in ('dormir', 'descansar', 'echarse', 'sentarse', 'quieta', 'reposo') if c in cl and not (c == 'echarse' and c in una)), '')
        d['vida'], d['dano'] = VIDA.get(i) or (int(np.clip(round(42 * max(caja[2], .6 * caja[0]) ** 1.5), 2, 300)), 0); d['una'] = una; R[i] = d
    (SAL / 'conducta.json').write_text(json.dumps(R, ensure_ascii=False, indent=0)); [x.update(calado=R[x['id']]['calado']) for x in cat if 'calado' in R[x['id']] and 'nadar' in x['clips']]; (SAL / 'catalogo.json').write_text(json.dumps(cat, ensure_ascii=False, indent=0)); import collections; print(len(R), collections.Counter(d['tipo'] for d in R.values()))
    for i in ('lobo_gris', 'oso_pardo', 'raton', 'rana', 'mirlo', 'ganso', 'aguila', 'koi', 'tiburon_ballena', 'alce', 'zorro_artico'): print(i, R[i]['velocidad'], R[i]['radio'], R[i]['alto'], R[i]['terreno'])
