"""Mezcla los sonidos de abrir y cerrar de web/audio con grabaciones CC0 de OpenGameArt.org.
Uso: python3 -I tools/sonidos.py <carpeta>, con los paquetes descomprimidos en:
  a: /content/100-cc0-sfx · b: /content/80-cc0-rpg-sfx · c: /content/100-cc0-metal-and-wood-sfx
  d: /content/100-cc0-sfx-2 · e: /content/chain-winch-sounds · k: /content/50-rpg-sound-effects (Kenney)
  f: /content/iron-door · g: /content/light-switch-turn-on-and-off-sfx-0, /content/fireplace-sound-loop (fire.wav) y /content/fire-crackling
El movimiento dura 0,7 s: en los de cerrar, el golpe cae en GOLPE para que coincida con el final."""
import os, subprocess, sys
import numpy as np
R, GOLPE = 44100, .64
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'audio')


def lee(f, tono=1.0, desde=0, dura=None, grave=None):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(src, f), '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True, check=True).stdout, np.int16) / 32768
    x = x[int(desde * R):int((desde + dura) * R) if dura else None]
    x = np.interp(np.arange(0, len(x) - 1, tono), np.arange(len(x)), x)
    if grave:  # quita los agudos por encima de `grave` Hz
        s, q = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / R)
        x = np.fft.irfft(s / (1 + (q / grave) ** 4), len(x))
    return x / (abs(x).max() + 1e-9)


def mezcla(capas):
    y = np.zeros(int(R * 2.2))
    for f, cuando, fuerza, o in capas:
        o = dict(o); roce = o.pop('roce', 0); x = lee(f, **o) * fuerza
        if roce:  # sube y baja poco a poco, como algo que corre
            n = len(x); x = x * np.sin(np.pi * np.linspace(0, 1, n)) ** .7
        i = int((GOLPE if cuando is None else cuando) * R) - (int(abs(x).argmax()) if cuando is None else 0)
        if i < 0: x, i = x[-i:], 0
        x = x[:len(y) - i]; m = min(200, len(x)); x[-m:] *= np.linspace(1, 0, m); y[i:i + len(x)] += x
    fin = np.nonzero(abs(y) > .004)[0][-1] + int(.03 * R); y = y[:fin]; n = min(int(.12 * R), fin); y[-n:] *= np.linspace(1, 0, n)
    return y / abs(y).max() * .8


W = 'e/winch - Marker #2.wav'
corre = lambda t, g: ('a/door_01.ogg', .03, g, dict(tono=t, desde=.9, dura=.62 * t, roce=1))
S = {
    'puerta_abrir': [('k/doorOpen_1.ogg', 0, 1, {}), ('k/creak1.ogg', .15, .16, dict(tono=.9))],
    'puerta_cerrar': [('k/creak1.ogg', .02, .14, dict(tono=.85)), ('k/doorClose_4.ogg', None, 1, {})],
    'porton_abrir': [('a/key_open_01.ogg', 0, .6, dict(tono=.7)), ('k/creak2.ogg', .1, .6, dict(tono=.6)), ('a/slam_02.ogg', .12, .3, dict(tono=.6, grave=900))],
    'porton_cerrar': [('k/creak2.ogg', 0, .3, dict(tono=.75)), ('a/slam_02.ogg', None, 1, dict(tono=.7, grave=3000))],
    'verja_abrir': [('c/metal_open_01.ogg', 0, 1, {}), ('k/creak1.ogg', .12, .3, dict(tono=1.25))],
    'verja_cerrar': [('k/creak1.ogg', 0, .25, dict(tono=1.2)), ('c/metal_close_01.ogg', None, 1, {})],
    'rastrillo_abrir': [(W, 0, 1, dict(desde=.2, dura=1.1, tono=1.15)), ('b/chain_03.ogg', .1, .35, dict(tono=.7))],
    'rastrillo_cerrar': [(W, 0, .7, dict(desde=.3, dura=.75, tono=1.3)), ('f/iron_door.ogg', None, 1, dict(tono=.8))],
    'corredera_abrir': [corre(1, .9), ('a/wooden_02.ogg', .6, .3, dict(grave=1500))],
    'corredera_cerrar': [corre(1, .7), ('c/wood_close_02.ogg', None, 1, dict(grave=4000))],
    'cajon_abrir': [corre(1.5, .8), ('c/wood_misc_03.ogg', .56, .35, dict(grave=2500))],
    'cajon_cerrar': [corre(1.5, .6), ('a/wooden_03.ogg', None, 1, {})],
    'armario_abrir': [('b/item_wood_02.ogg', 0, 1, {}), ('k/creak3.ogg', .12, .2, dict(tono=1.1))],
    'armario_cerrar': [('k/creak3.ogg', .1, .12, {}), ('c/wood_close_01.ogg', None, 1, {})],
    'nevera_abrir': [('d/sfx100v2_door_03.ogg', 0, 1, dict(tono=1.2, grave=1400)), ('k/dropLeather.ogg', .02, .5, dict(grave=2500)), ('a/dishes_01.ogg', .15, .1, {})],
    'nevera_cerrar': [('a/dishes_01.ogg', .5, .1, {}), ('d/sfx100v2_door_03.ogg', None, 1, dict(grave=1100))],
    'electro_abrir': [('a/microwave_door_open.ogg', 0, 1, dict(desde=.12))],
    'electro_cerrar': [('a/microwave_door_close.ogg', None, 1, {})],
    'tapa_abrir': [('a/wooded_box_open.ogg', 0, .8, {}), ('k/creak2.ogg', .1, .45, dict(tono=1.05))],
    'tapa_cerrar': [('k/creak3.ogg', .05, .2, dict(tono=.8)), ('c/wood_slam_03.ogg', None, 1, dict(tono=.85))],
    'ventana_abrir': [('b/lock_01.ogg', 0, .7, {}), ('k/creak3.ogg', .1, .4, dict(tono=1.3))],
    'ventana_cerrar': [('k/creak3.ogg', .1, .15, dict(tono=1.3)), ('d/sfx100v2_wood_02.ogg', None, 1, dict(tono=1.1)), ('b/lock_02.ogg', GOLPE + .02, .3, {})],
    'luz_abrir': [('g/ls/light_switch_turn_on.mp3', 0, 1, {})],
    'luz_cerrar': [('g/ls/light_switch_turn_off.mp3', 0, 1, {})],
    'fuego_abrir': [('b/spell_fire_01.ogg', 0, .8, dict(grave=3500, dura=1.4)), ('g/f1.ogg', .25, .7, dict(dura=1.6))],
    'fuego_cerrar': [('b/spell_fire_03.ogg', 0, 1, dict(grave=2500, dura=.9))],
}
solo = sys.argv[2:]  # nombres, para rehacer solo algunos
for n, capas in S.items():
    if solo and n not in solo: continue
    y = mezcla(capas); f = os.path.join(out, n + '.ogg')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '3', f], input=(y * 32767).astype(np.int16).tobytes(), check=True)
    print(n, round(len(y) / R, 2), 's', os.path.getsize(f))

# Crepitar continuo de los fuegos: los dos extremos se funden para que no se note la vuelta.
if not solo or 'fuego_sigue' in solo:
    x, m = lee('g/f2.wav', desde=4, dura=9), int(.8 * R); k = np.linspace(0, 1, m); y = x[:-m].copy(); y[:m] = y[:m] * k ** .5 + x[-m:] * (1 - k) ** .5
    f = os.path.join(out, 'fuego_sigue.ogg')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libvorbis', '-q:a', '2', f], input=(y / abs(y).max() * .7 * 32767).astype(np.int16).tobytes(), check=True)
    print('fuego_sigue', round(len(y) / R, 2), 's', os.path.getsize(f))
