"""Recorta y limpia las voces de los animales: modelos/voces/<voz>-<n>.ogg, modelos/voces/paq<k>.mp3 y modelos/voces.json

    python voces.py <carpeta con las grabaciones originales y meta.json>

Las grabaciones no se guardan en el repositorio; en meta.json esta de donde sale cada una (autor, licencia y enlace).
Necesita ffmpeg, numpy, scipy y soundfile.
"""
import io, json, re, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import butter, istft, sosfiltfilt, stft
from scipy.ndimage import gaussian_filter

SAL = Path(__file__).parent.parent / 'modelos'
# voz: [(grabacion, desde, hasta)], graves que se quitan (Hz)[, agudos que se quitan, donde canta otro animal]
V = {
    'aguila': ([('aguila_00', 1.95, 3.35), ('aguila_01', 1.0, 1.5), ('aguila_m078', 2.45, 3.5)], 700), 'arpia': ([('arpia_17', 5.1, 6.35), ('arpia_17', 7.2, 8.5)], 700),
    'halcon': ([('halcon_01', 10.45, 12.45), ('halcon_05', 5.0, 7.4)], 900), 'buho': ([('buho_g17', 6.1, 7.2), ('buho_g17', 14.4, 15.7), ('buho_g05', 1.3, 3.5)], 150, 2500),
    'lechuza': ([('lechuza_09', 17.7, 18.55), ('lechuza_05', 7.65, 9.05)], 700), 'gaviota': ([('gaviota_02', 7.2, 8.2), ('gaviota_01', 10.4, 12.6), ('gaviota_01', 36.15, 38.5)], 400),
    'flamenco': ([('flamenco_06', 23.8, 25.15), ('flamenco_02', 2.55, 4.3)], 250), 'pato': ([('pato_09', 5.2, 7.4), ('pato_11', 13.1, 13.85)], 250),
    'cisne_mudo': ([('cisne_mudo_m003', 0.05, 2.4), ('cisne_mudo_m004', 1.4, 2.65)], 120),
    'pinguino': ([('pinguino_00', 29.1, 32.45), ('pinguino_02', 28.6, 32.95), ('pinguino_02', 4.2, 7.0)], 250), 'paloma': ([('paloma_07', 13.6, 14.8), ('paloma_07', 19.55, 20.95), ('paloma_00', 7.95, 10.6)], 120, 2200),
    'guacamayo': ([('guacamayo_01', 5.8, 7.15), ('guacamayo_12', 19.35, 21.65)], 400), 'tucan': ([('sulfuratus_p030', 10.5, 13.05), ('sulfuratus_p019', 0.0, 2.55), ('sulfuratus_p029', 1.4, 2.6)], 250),
    'cuervo': ([('cuervo_n15', 5.5, 8.0), ('cuervo_00', 37.8, 40.7), ('cuervo_01', 3.4, 4.2)], 300), 'gorrion': ([('gorrion_04', 4.85, 6.45), ('gorrion_04', 1.75, 2.45), ('gorrion_06', 13.2, 14.45)], 1200),
    'pavo': ([('pavo_04', 2.3, 4.1), ('pavo_10', 0.2, 1.35)], 300), 'petirrojo': ([('petirrojo_04', 7.65, 10.35), ('petirrojo_07', 36.9, 39.9), ('petirrojo_04', 25.7, 28.25)], 1300),
    'ganso': ([('ganso_m058', 0.3, 1.5), ('ganso_m056', 20.05, 21.0)], 250), 'ganso_canada': ([('canada_02', 4.3, 5.4), ('canada_00', 0.85, 1.35), ('canada_01', 26.8, 28.1)], 200),
    'azulejo': ([('azulejo_06', 5.8, 7.1), ('azulejo_07', 40.15, 41.5)], 1000), 'mirlo': ([('mirlo_07', 17.8, 19.45), ('mirlo_07', 26.65, 29.4), ('mirlo_04', 5.9, 8.6)], 900),
    'canario': ([('canario_00', 0.0, 4.6), ('canario_12', 0.0, 3.1)], 1300),
    'lobo-aullar': ([('lobo_n02', 3.1, 6.9), ('lobo_n00', 36.0, 41.7), ('lobo_n00', 12.7, 14.4)], 200), 'lobo-grunir': ([('oso_n03', 64.4, 66.6)], 70),
    'coyote': ([('coyote_n18', 40.8, 44.25), ('coyote_n18', 46.8, 47.8), ('coyote_03', 7.85, 9.25)], 300), 'zorro': ([('zorro_00', 17.55, 19.25), ('zorro_15', 8.7, 10.75), ('zorro_10', 7.75, 8.75)], 300),
    'zorro_artico': ([('artico_m052', 0.1, 2.2), ('artico_m052', 6.8, 7.95)], 200), 'vaca': ([('vaca_e13', 0.15, 1.3), ('vaca_e26', 2.3, 3.15), ('vaca_e21', 0.0, 2.75), ('vaca_e23', 0.6, 3.45)], 80, 4000), 'ternero': ([('ternero_m095', 31.05, 32.0), ('ternero_m095', 34.75, 35.8)], 100),
    'oveja': ([('oveja_e07', 1.0, 2.3), ('oveja_e32', 0.2, 1.45), ('oveja_e11', 4.25, 5.2)], 130), 'carnero': ([('oveja_e26', 0.0, 1.75), ('oveja_e01', 0.2, 2.15)], 100),
    'uapiti': ([('uapiti_n10', 1.8, 5.6), ('uapiti_n10', 12.4, 16.7), ('uapiti_n09', 2.6, 8.9)], 150), 'cierva': ([('uapiti_08', 5.0, 8.1), ('uapiti_08', 9.25, 10.2)], 400), 'uapiti_cria': ([('uapiti_n12', 0.1, 1.1), ('uapiti_n12', 6.75, 9.05)], 250), 'ciervo': ([('ciervo_00', 55.1, 58.95), ('ciervo_00', 70.1, 71.95)], 80),
    'cola_blanca': ([('cola_blanca_01', 13.05, 13.95), ('cola_blanca_01', 11.65, 12.55)], 300), 'alce': ([('alce_01', 2.6, 3.9), ('alce_01', 9.0, 11.2)], 80), 'reno': ([('alce_02', 2.0, 3.15), ('alce_02', 11.8, 12.85)], 90, 4000),
    'chital': ([('chital_11', 17.25, 18.4), ('chital_11', 19.4, 20.3)], 250), 'corzo': ([('corzo_09', 61.25, 62.2), ('corzo_09', 1.4, 2.4), ('corzo_08', 0.6, 2.55)], 200),
    'oso': ([('oso_15', 1.2, 3.5), ('oso_15', 3.8, 4.85), ('oso_n06', 3.4, 4.9)], 60), 'oso_negro': ([('negro_00', 1.25, 2.1)], 120, 3200),
    'rata': ([('rata_19', 26.4, 27.95), ('rata_19', 21.3, 22.6), ('rata_m042', 69.95, 70.85)], 900), 'raton': ([('raton_03', 27.3, 28.9), ('raton_03', 29.0, 30.5)], 4000),
    'cocodrilo': ([('cocodrilo_02', 0.7, 2.05)], 50), 'aligator': ([('aligator_14', 2.6, 3.6), ('aligator_m033', 40.7, 42.75)], 50),
    'rana': ([('perezi_p010', 41.4, 43.7), ('perezi_p005', 5.65, 6.6), ('perezi_p004', 11.75, 13.5)], 300), 'rana_ojos_rojos': ([('rana_roja_00', 2.35, 4.15), ('rana_roja_08', 3.0, 3.8)], 400), 'rana_dardo': ([('dardo_m014', 6.25, 7.5), ('dardo_m014', 10.5, 12.85)], 1500),
    'caballo': ([('caballo_i11', 0.01, 1.6), ('caballo_i31', 7.19, 8.87), ('caballo_i04', 0.42, 2.22)], 200), 'perro': ([('perro_i12', 19.28, 20.74), ('perro_i12', 13.95, 14.97), ('perro_i24', 0.0, 0.43)], 180), 'gato': ([('gato_i19', 3.61, 4.37), ('gato_i19', 1.57, 2.25), ('gato_i23', 2.23, 3.49)], 300),
    'gallina': ([('gallina_i16', 1.35, 1.82), ('gallina_i16', 2.07, 3.03), ('gallina_i37', 0.08, 1.62)], 250), 'gallo': ([('gallina_i40', 0.83, 4.96), ('gallina_i40', 15.52, 19.27)], 300), 'cerdo': ([('cerdo_i18', 0.65, 1.03), ('cerdo_i18', 3.98, 4.48), ('cerdo_i26', 17.81, 19.91)], 100),
    'leon': ([('leon_i30', 0.03, 2.0), ('leon_i31', 0.11, 1.38), ('leon_i22', 4.47, 5.79)], 50), 'tigre': ([('tigre_i10', 18.55, 20.53), ('tigre_i10', 23.72, 25.02)], 60), 'elefante': ([('elefante_c00', 0.05, 1.0), ('elefante_c00', 0.05, 1.3)], 90),
    'rana_dorada': ([('dorada_m021', 3.7, 7.7), ('dorada_m021', 15.2, 16.2)], 1200), 'rana_bermeja': ([('bermeja_09', 59.5, 60.4), ('bermeja_10', 5.4, 7.25)], 150, 3000)}


# Donde la voz casi no para, el ruido se mide en este tramo en silencio.
CALMA = {'lobo_n00': (0, 3), 'uapiti_n10': (6.5, 11), 'uapiti_n09': (.2, 1.6), 'lobo_n02': (0, 2.6)}

# animal: (voz, tono, alcance en metros, cada cuantos segundos suena[, por que no es exactamente su especie])
_L, _C = 'lobo-aullar', 'carnero'
A = {
    'aguila': ('aguila', 1, 90, (14, 40)), 'arpia': ('arpia', 1, 90, (14, 40)), 'halcon_peregrino': ('halcon', 1, 90, (12, 35)), 'buho_real': ('buho', 1, 80, (10, 25)), 'lechuza': ('lechuza', 1, 60, (14, 40)), 'gaviota': ('gaviota', 1, 70, (6, 20)),
    'flamenco': ('flamenco', 1, 50, (6, 20)), 'anade_real': ('pato', 1, 45, (6, 22)), 'cisne': ('cisne_mudo', .97, 40, (12, 35)), 'cisne_mudo': ('cisne_mudo', 1, 40, (12, 35)), 'pinguino_rey': ('pinguino', 1, 60, (10, 30)), 'paloma': ('paloma', 1, 25, (6, 20)),
    'guacamayo': ('guacamayo', 1, 70, (8, 25)), 'tucan': ('tucan', 1, 60, (5, 16)), 'cuervo': ('cuervo', 1, 70, (8, 25)), 'gorrion': ('gorrion', 1, 25, (3, 10)), 'pavo_real': ('pavo', 1, 90, (14, 40)), 'petirrojo': ('petirrojo', 1, 35, (4, 12)), 'azulejo': ('azulejo', 1, 35, (4, 12)),
    'pato': ('pato', 1, 45, (8, 28)), 'pata': ('pato', 1.04, 45, (6, 22)), 'patito': ('pato', 1.7, 22, (3, 11), 'es la voz de un pato adulto, más aguda'),
    'mirlo': ('mirlo', 1, 40, (4, 12)), 'canario': ('canario', 1, 35, (4, 12)), 'ganso': ('ganso', 1, 55, (8, 25)), 'ganso_blanco': ('ganso', 1.05, 55, (8, 25)), 'ganso_canada': ('ganso_canada', 1, 60, (8, 25)),
    'lobo_gris': (_L, 1, 160, (35, 90)), 'lobo_artico': (_L, 1.06, 160, (35, 90)), 'lobo_negro': (_L, .94, 160, (35, 90)), 'coyote': ('coyote', 1, 120, (25, 70)), 'zorro_rojo': ('zorro', 1, 70, (18, 50)), 'zorro_artico': ('zorro_artico', 1, 60, (18, 50)),
    'vaca': ('vaca', 1, 80, (12, 40)), 'vaca_frisona': ('vaca', .97, 80, (12, 40)), 'vaca_jersey': ('vaca', 1.07, 80, (12, 40)), 'toro_angus': ('vaca', .8, 90, (15, 45)), 'ternero': ('ternero', 1, 60, (10, 30)),
    'carnero': (_C, .93, 60, (10, 30)), 'carnero_blanco': (_C, .97, 60, (10, 30)), 'carnero_negro': (_C, .9, 60, (10, 30)), 'muflon': (_C, .82, 60, (14, 45), 'es la voz de un carnero doméstico, su pariente'), 'oveja': ('oveja', 1, 55, (7, 25)), 'oveja_negra': ('oveja', 1.05, 55, (7, 25)),
    'uapiti': ('uapiti', 1, 160, (30, 80)), 'ciervo_rojo': ('ciervo', 1, 130, (25, 70)), 'cierva': ('cierva', .9, 60, (15, 45), 'es la voz de una hembra de uapití, su pariente'), 'venado_cola_blanca': ('cola_blanca', 1, 60, (20, 60)), 'alce': ('alce', 1, 90, (18, 55)), 'reno': ('reno', 1.35, 60, (15, 45), 'es la voz de un alce, más aguda'),
    'chital': ('chital', 1.1, 80, (18, 50)), 'chital_macho': ('chital', 1, 80, (18, 50)), 'cervatillo': ('uapiti_cria', 1.25, 40, (12, 35), 'es la voz de una cría de uapití, más aguda'), 'corzo': ('corzo', 1, 80, (18, 55)),
    'oso_polar': ('oso', .9, 90, (18, 50), 'es la voz de un oso pardo, más grave'), 'oso_pardo': ('oso', 1, 90, (18, 50)), 'oso_negro': ('oso_negro', 1, 60, (15, 45)), 'panda': ('oso_negro', 1.15, 40, (15, 45), 'es la voz de un oso negro, más aguda'), 'osezno': ('oso', 1.55, 40, (12, 35), 'es la voz de un oso adulto, más aguda'),
    'rata': ('rata', 1, 15, (8, 25)), 'rata_blanca': ('rata', 1.06, 15, (8, 25)), 'raton': ('raton', 1, 10, (6, 20)),
    'cocodrilo': ('aligator', 1, 80, (18, 55)), 'cocodrilo_nilo': ('cocodrilo', .92, 70, (20, 60), 'es la voz de un cocodrilo marino'), 'aligator_blanco': ('aligator', 1, 80, (18, 55)),
    'caballo': ('caballo', 1, 110, (15, 45)), 'caballo_negro': ('caballo', .95, 110, (15, 45)), 'caballo_blanco': ('caballo', 1.04, 110, (15, 45)), 'potro': ('caballo', 1.3, 70, (12, 35), 'es la voz de un caballo adulto, más aguda'),
    'perro': ('perro', 1, 90, (10, 35)), 'perro_negro': ('perro', .92, 90, (10, 35)), 'perro_pastor': ('perro', .88, 100, (10, 35)), 'cachorro': ('perro', 1.45, 45, (8, 25), 'es la voz de un perro adulto, más aguda'),
    'gato': ('gato', 1, 35, (10, 35)), 'gato_negro': ('gato', .94, 35, (10, 35)), 'gato_gris': ('gato', 1.05, 35, (10, 35)), 'gatito': ('gato', 1.4, 20, (7, 22), 'es la voz de un gato adulto, más aguda'),
    'gallina': ('gallina', 1, 40, (4, 14)), 'gallina_blanca': ('gallina', 1.06, 40, (4, 14)), 'gallo': ('gallo', 1, 140, (20, 60)), 'pollito': ('gallina', 1.9, 15, (3, 10), 'es la voz de una gallina, mucho más aguda'),
    'cerdo': ('cerdo', 1, 45, (6, 22)), 'lechon': ('cerdo', 1.45, 25, (5, 18), 'es la voz de un cerdo adulto, más aguda'),
    'leon': ('leon', 1, 200, (25, 80)), 'leona': ('leon', 1.1, 160, (30, 90)), 'cachorro_leon': ('leon', 1.7, 40, (15, 45), 'es la voz de un león adulto, más aguda'), 'tigre': ('tigre', 1, 170, (25, 80)), 'tigre_blanco': ('tigre', 1.04, 170, (25, 80)),
    'elefante': ('elefante', 1, 220, (25, 80)), 'cria_elefante': ('elefante', 1.35, 110, (18, 55), 'es la voz de un elefante adulto, más aguda'),
    'rana': ('rana', 1, 35, (3, 9)), 'rana_ojos_rojos': ('rana_ojos_rojos', 1, 25, (4, 12)), 'rana_bermeja': ('rana_bermeja', 1, 20, (4, 12)), 'rana_dardo_azul': ('rana_dardo', 1, 20, (4, 12), 'es la voz de otra rana de su familia'), 'rana_dardo_dorada': ('rana_dorada', 1, 20, (4, 12), 'es la voz de otra rana de su género')}
# Movimientos que suenan en el acto. Los lobos aullan y gruñen; los demas usan su voz de siempre.
AL_ACTO = ('alerta', 'atacar', 'aullar', 'embestir', 'grunir', 'herido', 'morder', 'zarpazo')
# No hay una grabacion limpia y libre de un lobo gruñendo: es un oso, mas agudo.
AGUDO = {'lobo-grunir': 1.35}; NOTA = {'lobo-grunir': 'el gruñido es de un oso, más agudo'}
GRUNIDO = dict.fromkeys(('grunir', 'morder', 'atacar'), 'lobo-grunir')


def limpiar(x, t0, t1, corte, techo=None, calma=None, sr=48000):
    """Recorta con margen, quita graves y el ruido de fondo constante, y deja todas las voces con un volumen parecido."""
    x = sosfiltfilt(butter(4, corte, 'highpass', fs=sr, output='sos'), x[:, 0] if x.ndim > 1 else x); x = sosfiltfilt(butter(4, techo, 'lowpass', fs=sr, output='sos'), x) if techo else x; f, t, Z = stft(x, sr, nperseg=2048, noverlap=1536); M = abs(Z); ruido = np.percentile(M, 25, axis=1, keepdims=True) if not calma else np.median(M[:, (t >= calma[0]) & (t < calma[1])], axis=1, keepdims=True); ruido = gaussian_filter(ruido, (3, 0)); g = np.clip(1 - 1.7 * (ruido / np.maximum(M, 1e-9)) ** 1.5, .06, 1); g = gaussian_filter(g, (1.2, 1.2)); y = istft(Z * g, sr, nperseg=2048, noverlap=1536)[1]
    y = y[int(max(t0, 0) * sr):int(t1 * sr)].copy(); a, b = int(.025 * sr), int(min(.18, (t1 - t0) * .2) * sr); y[:a] *= np.linspace(0, 1, a); y[-b:] *= np.linspace(1, 0, b) ** 1.5
    e = np.sqrt(np.convolve(y ** 2, np.ones(4800) / 4800, 'same')).max(); y *= .20 / max(e, 1e-6); p = abs(y).max(); lim = .89; return np.where(abs(y) > .6, np.sign(y) * (.6 + (lim - .6) * np.tanh((abs(y) - .6) / (lim - .6))), y) if p > .6 else y


def codifica(y, sr, *op): b = io.BytesIO(); sf.write(b, y, sr, 'PCM_16', format='WAV'); return subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-map_metadata', '-1', *op, '-'], input=b.getvalue(), capture_output=True, check=True).stdout


def una(a):
    voz, n, g, t0, t1, corte, techo = a; x, sr = sf.read(f'{sys.argv[1]}/orig/{g}.wav'); y = limpiar(x, t0, min(t1, len(x) / sr), corte, techo, CALMA.get(g), sr); k = AGUDO.get(voz, 1); y = np.interp(np.arange(0, len(y) - 1, k), np.arange(len(y)), y) if k != 1 else y
    (SAL / 'voces' / f'{voz}-{n}.ogg').write_bytes(codifica(y, sr, '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '4', '-f', 'ogg')); return voz, n, codifica(y, sr, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '80k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3'), len(y) / sr


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    d = SAL / 'voces'; d.mkdir(exist_ok=True); [f.unlink() for f in d.glob('*')]; T = [(v, n + 1, *c, h, *(t or (None,))) for v, (l, h, *t) in V.items() for n, c in enumerate(l)]
    with ProcessPoolExecutor(4) as e: R = list(e.map(una, T))
    # Para la galeria: los mp3 van juntos en unos pocos archivos.
    M = json.loads(Path(sys.argv[1], 'meta.json').read_text()); paq = [bytearray() for _ in range(12)]; voces = {}; orden = {v: k for k, v in enumerate(V)}
    for voz, n, mp3, dur in R:
        g = V[voz][0][n - 1][0]; m = M[g]; q = orden[voz] % 12; aut = m.get('aut') or 'National Park Service'; aut = re.sub(r'(^|,\s*)(some rights|no rights|alcuni|algunos|certains|einige).*', '', aut.split('(c) ')[-1]).strip() or 'Colaborador de iNaturalist'
        assert 'ND' not in m['lic'], g; voces.setdefault(voz, []).append(dict(f=f'{voz}-{n}', dur=round(dur, 2), autor=aut, fuente=m['pag'], licencia={'PD': 'dominio público'}.get(m['lic'], m['lic']), nc='-NC' in m['lic'], **({'nota': NOTA[voz]} if voz in NOTA else {}), paq=[q, len(paq[q]), len(mp3)])); paq[q] += mp3
    for k, b in enumerate(paq): (d / f'paq{k}.mp3').write_bytes(b)
    cat = json.loads((SAL / 'catalogo.json').read_text()); fichas = {}
    for x in cat:
        x.pop('voz', None)
        if x['id'] not in A: continue
        voz, tono, alcance, cada, *aprox = A[x['id']]; mov = {c: GRUNIDO.get(c, voz) if voz == 'lobo-aullar' else voz for c in x['clips'] if c in AL_ACTO}
        fichas[x['id']] = dict(voz=voz, tono=tono, alcance=alcance, cada=list(cada), mov=mov, **({'aprox': aprox[0]} if aprox else {})); x['voz'] = True
    assert set(fichas) == set(A), set(A) - set(fichas); (SAL / 'voces.json').write_text(json.dumps(dict(voces=voces, animales=fichas), ensure_ascii=False, indent=0)); (SAL / 'catalogo.json').write_text(json.dumps(cat, ensure_ascii=False, indent=0))
    print(len(R), 'grabaciones,', len(fichas), 'animales,', sum(f.stat().st_size for f in d.glob('*.ogg')) // 1000, 'KB; paquetes', sum(map(len, paq)) // 1000, 'KB; sin uso comercial:', sorted({v for v, l in voces.items() if all(a['nc'] for a in l)}))
