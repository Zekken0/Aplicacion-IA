"""Láseres, tornados, explosiones y campos de energía: 33 efectos con una misma receta por familia.

Cada familia es una función: cambia los colores y el dibujo y tendrás otro miembro.
Diseños y texturas propios, inspirados en las colecciones de referencia.
"""
from .combos import chispas, combo, golpe
from .model import CATEGORIES
from .prefabs import FIJA, GOLPE, LUZ, UNA, L, P, by_name, suelo

LA, TO, CA = CATEGORIES[18:21]
BLANCO = ("#ffffff", "#ffffff", "#ffffff")

# ================================================================ LÁSERES
X0, X1, ALTO = -3.4, 1.1, 1.15
LARGO = X1 - X0
_LUZ = dict(LUZ, lifetime=1.6)


def tubo(name, note, texture, size, c, base=None, render="Cilindro", **v):
    """Cilindro tumbado que va del origen al impacto; los colores se reparten a lo largo."""
    d = dict(texture=texture, blend="Aditiva", c=c, base=base or FIJA, render=render, tilt=-90, pos_x=X0, height=ALTO, size=size, aspect=min(30, LARGO / size), gradient="Forma", tile_x=1, tile_y=2, scroll_y=1.6, fresnel=-.8, emission_power=1.7)
    if render == "Tornado":
        d.update(taper=1, flare=1, wave=0)
    d.update(v)
    return L(name, note, **d)


def paraguas(c, texture="haz", size=.45, taper=5.6, length=2.1, **v):
    """El rayo choca y se abre alrededor del objetivo."""
    d = dict(texture=texture, blend="Aditiva", c=c, base=FIJA, render="Tornado", tilt=-90, pos_x=X1 - .1, height=ALTO, size=size, aspect=length / size, taper=taper, flare=.40, wave=.12, wave_freq=2, wave_speed=.8, tile_x=11, tile_y=.7, scroll_y=1.3, scroll_x=.03, gradient="Forma", distortion=.35, fresnel=0,
             soft_ends=1, emission_power=1.6, opacity=.75)
    d.update(v)
    return L("Salpicadura", "Forma de paraguas: rodea al objetivo como el agua contra una roca.", **d)


def laser(name, desc, c, steps, tips, layers, motas=None, origen=None, choque=None, skin=True, splash=True, nucleo=BLANCO, **sp):
    """c = (color en el origen, color a mitad, color en el impacto)."""
    a, m, b = c
    out = ([
        L("Luz del suelo", "Franja que acompaña al rayo.", "Resplandor cálido", c=(a, m, b), base=dict(_LUZ), render="Suelo", pos_x=(X0 + X1) / 2, height=.03, size=LARGO * 1.7, aspect=.32, opacity=.28, flicker=.12),
        L("Luz del impacto", "El punto de contacto ilumina más.", "Resplandor cálido", c=(b, b, b), base=dict(_LUZ), render="Suelo", pos_x=X1 + .3, height=.04, size=3.8, opacity=.36, flicker=.2),
        tubo("Halo", "Suaviza el borde del rayo.", "energia_suave", .95, c, opacity=.20, fresnel=-1, emission_power=1.0)] if skin else [])
    if skin:
        out.append(tubo("Cuerpo", "Energía que corre hacia el objetivo.", "energia", .46, c, distortion=.35, tile_x=2, scroll_y=2.6, opacity=.6))
    out += layers
    out += [
        tubo("Núcleo", "Línea casi blanca: la parte más caliente.", "haz", .15 if skin else .09, nucleo, base=dict(_LUZ, lifetime=.6), fresnel=0, flicker=.15, emission_power=3, scroll_y=0),
        L("Origen", "Esfera de luz de la que nace.", "Resplandor frío", c=(a, a, a), base=dict(_LUZ, lifetime=.8), pos_x=X0, height=ALTO, size=1.5, flicker=.2, emission_power=2.6),
        L("Punto de origen", "Centro blanco.", "Punto de luz", c=("#ffffff", "#ffffff", a), base=dict(_LUZ), pos_x=X0, height=ALTO, size=.40, emission_power=3)]
    if splash:
        out.append(paraguas((b, b, m), **sp))
    out += [
        L("Destello del impacto", "Tiembla: dos fuerzas que chocan.", "Destello de golpe", c=("#ffffff", b, b), base=dict(FIJA, amount=5, lifetime=.22, explosiveness=0), pos_x=X1, height=ALTO, size=1.6, angle_random=1, emission_power=2.2, opacity=.6),
        L("Bola de impacto", "Acumula la energía.", "Resplandor frío", c=("#ffffff", b, b), base=dict(_LUZ, lifetime=.5), pos_x=X1, height=ALTO, size=1.5, flicker=.25, emission_power=2.6),
        L("Motas", "Viajan con el rayo.", **{**dict(texture="punto", blend="Aditiva", c=("#ffffff", m, b), amount=34, lifetime=1.1, shape="Esfera", radius=.30, pos_x=X0, height=ALTO, direction="Adelante", spread=4, speed=4.4, speed_random=.3, turbulence=.35, size=.07, size_random=.6, fade_in=.1, fade_out=.15, emission_power=3), **(motas or {})})]
    out += [L("Emblema del origen", "Firma del rayo.", **{**dict(blend="Aditiva", c=(a, a, a), base=dict(_LUZ, lifetime=4), pos_x=X0, height=ALTO, size=.95, spin=30, emission_power=1.8), **origen})] if origen else []
    out += [L("Emblema del impacto", "La misma firma, más grande.", **{**dict(blend="Aditiva", c=("#ffffff", b, b), base=dict(_LUZ, lifetime=4), pos_x=X1 - .05, height=ALTO, size=1.7, spin=-30, emission_power=1.8), **choque})] if choque else []
    P(name, LA, desc, 4, steps, tips, *out, view=(2.2, 7.2, 1.0, 24, 32))


def helice(c, turns, size, tiles=2, v=1.2, **k):
    return tubo("Hélice", "Hilos que se enroscan: la torsión convierte líneas rectas en espirales.", "haz", size, c, render="Tornado", **{**dict(path_twist=turns, tile_x=tiles, tile_y=1, scroll_y=0, scroll_x=v, fresnel=0, wave=.18, wave_freq=2, wave_speed=.6, emission_power=1.6), **k})


_receta = "El rayo son cuatro tubos: halo, cuerpo, dibujo y núcleo blanco. El color cambia a lo largo gracias al degradado «Forma»."
laser("Láser de savia", "Rayo verde envuelto en tallos de luz que lo rodean en espiral.", ("#5aff3a", "#6aff4a", "#3affa0"), [_receta,
    "Los tallos son líneas rectas en la geometría «Tornado» con torsión: se vuelven hélices.", "Dos hélices con giros opuestos parecen una planta que trepa."], ["Curativo: dirígelo a un aliado y cambia el impacto por hojas."],
      [helice(("#c8ff7a", "#8aff4a", "#d8ff9a"), 2.6, .62), helice(("#9affb0", "#c8ff6a", "#eaffb0"), -1.7, .80, 1, -.8), L("Hojas de luz", "Se desprenden.", "Hoja verde", blend="Aditiva", c=("#eaffb0", "#8aff4a", "#3ad06a"), amount=12, lifetime=1.6, shape="Esfera", radius=.35, pos_x=X0, height=ALTO, direction="Adelante", spread=10, speed=2.8, turbulence=.6, size=.16, angle_random=1, spin=140, fade_in=.1, fade_out=.3, emission_power=2)],
      choque=dict(texture="anillo", size=1.9))
laser("Láser musical", "Un pentagrama luminoso que cambia de color y dispara notas.", ("#b04aff", "#ffe04a", "#ff7ae0"), [_receta,
    "Los tubos llevan una partitura como textura: las notas viajan hasta el objetivo.", "Notas sueltas se escapan por los lados y dan personalidad."], ["Sincroniza el desplazamiento con el tempo de tu música."],
      [tubo("Partitura", "Pentagrama que avanza.", "pentagrama", .85, ("#6ad0ff", "#ffe86a", "#ffa0f0"), tile_x=1, tile_y=1, angle=90, scroll_y=0, scroll_x=.35, fresnel=0, emission_power=1.6),
       tubo("Arcoíris", "Segundo color que recorre el rayo.", "energia", .5, ("#4ac8ff", "#a8ff6a", "#ffb04a"), scroll_y=.8, opacity=.45, distortion=.4),
       L("Notas", "Escapan bailando.", texture="nota", blend="Aditiva", c=("#8ae8ff", "#ffe86a", "#ff9af0"), amount=16, lifetime=1.7, shape="Esfera", radius=.35, pos_x=X0, height=ALTO, direction="Adelante", spread=12, speed=2.7, gravity=-.35, turbulence=.7, size=.24, size_random=.4, angle_random=.08, fade_in=.1, fade_out=.25, emission_power=2)],
      texture="pentagrama", tile_x=2, tile_y=1, scroll_y=0, scroll_x=.2, distortion=0)
laser("Láser cibernético", "Un canal holográfico cuadrado con circuitos rojos y una compuerta que avanza.", ("#7a6aff", "#6a7aff", "#8a8aff"), [
    "Aquí no hay cilindros: cuatro paneles planos forman un túnel cuadrado.", "El circuito rojo se desplaza por los paneles; el marco azul no se mueve.", "Cada segundo una compuerta blanca recorre el túnel: marca el ritmo del disparo.", "En el impacto, piezas de anillo giran en sentidos opuestos."],
      ["Alarma: invierte los colores, marco rojo y circuito blanco."],
      [*[L(f"Panel {k + 1}", "Pared del canal.", texture="circuito", blend="Aditiva", c=c, base=FIJA, render="Suelo", roll=r, angle=90, pos_x=(X0 + X1) / 2, height=ALTO + dy, pos_z=dz, size=.72, aspect=LARGO / .72, tile_y=3, scroll_y=.45, emission_power=1.5, opacity=o) for k, (r, dy, dz, c, o) in enumerate(((0, .36, 0, ("#ff5a6a", "#ff3a5a", "#ff3a5a"), .95), (0, -.36, 0, ("#ff5a6a", "#ff3a5a", "#ff3a5a"), .6), (90, 0, .36, ("#8a7aff", "#7a6aff", "#6a6aff"), .8), (90, 0, -.36, ("#8a7aff", "#7a6aff", "#6a6aff"), .5)))],
       *[L(f"Arista {k + 1}", "Borde del túnel.", texture="haz", blend="Aditiva", c=("#b8c0ff", "#7a8aff", "#7a6aff"), base=FIJA, render="Suelo", roll=45, angle=90, pos_x=(X0 + X1) / 2, height=ALTO + a, pos_z=b, size=.14, aspect=30, emission_power=2.2) for k, (a, b) in enumerate(((.36, .36), (.36, -.36), (-.36, .36), (-.36, -.36)))],
       L("Compuerta", "Pulso que recorre el canal.", texture="pixel", blend="Aditiva", c=("#d8e0ff", "#a8b8ff", "#ffffff"), base=dict(FIJA, lifetime=1, fade_in=.08, fade_out=.1, speed=LARGO), direction="Abajo", spread=0, pos_x=X0, height=ALTO, render="Suelo", tilt=90, size=.92, emission_power=1.4, opacity=.7),
       L("Bloques", "Fragmentos que saltan del choque.", texture="pixel", c=("#b8c0ff", "#7a7aff", "#3a2a9a"), amount=22, lifetime=.9, render="Cubo", shape="Esfera", radius=.4, pos_x=X1, height=ALTO, direction="Adelante", spread=80, speed=2.6, size=.16, size_random=.7, size_end=0, angle_random=1, spin=160)],
      skin=False, splash=False, nucleo=("#ff9aa8", "#ff3a5a", "#ff5a7a"), origen=dict(texture="anillo_tec", size=1.1, spin=60), choque=dict(texture="anillo_tec", size=2.1, spin=-70, c=("#c8d0ff", "#6a8aff", "#ff5a5a")), motas=dict(texture="pixel", size=.05))
laser("Láser de loto", "Seda rosa que ondula hacia una flor de loto de luz.", ("#ff3a8a", "#ff5ac8", "#d07aff"), [_receta,
    "Una cinta ancha y suave ondula alrededor: el rayo parece tela.", "El mismo loto aparece en el origen y, más grande, en el impacto."], ["Curación: cámbialo a verde agua y ralentiza el desplazamiento."],
      [tubo("Velo de seda", "Ondula despacio.", "velos", .95, ("#ff4a9a", "#ff6ad0", "#c08aff"), render="Tornado", wave=1.1, wave_freq=1.2, wave_speed=.7, path_twist=.8, tile_y=1, scroll_y=.8, opacity=.7),
       L("Flores pequeñas", "Vuelan junto al rayo.", texture="loto", blend="Aditiva", c=("#ffd0f0", "#ff9ae0", "#e0a0ff"), amount=16, lifetime=1.5, shape="Esfera", radius=.4, pos_x=X0, height=ALTO, direction="Adelante", spread=7, speed=3, turbulence=.4, size=.22, size_random=.5, angle_random=1, spin=60, fade_in=.1, fade_out=.25, emission_power=2)],
      origen=dict(texture="loto", size=1.1), choque=dict(texture="loto", size=2.0, c=("#ffffff", "#ffb0f0", "#ff7ae0")))
laser("Láser de facetas", "Placas de cristal técnico que pasan de turquesa a oro.", ("#2ae8f0", "#5affa0", "#ffe84a"), [_receta,
    "El dibujo son placas inclinadas en espejo que avanzan en bloque.", "El cambio de turquesa a oro indica cuánta energía ha acumulado al llegar."], ["Más agresivo: duplica la velocidad de desplazamiento."],
      [tubo("Facetas", "Placas que envuelven el rayo.", "facetas", .82, ("#3af0ff", "#7affa8", "#fff06a"), tile_x=2, tile_y=2, scroll_y=.9, fresnel=0, emission_power=1.6)],
      origen=dict(texture="anillo_tec", size=1.2, spin=50), choque=dict(texture="anillo_tec", size=2.2, spin=-50, c=("#ffffff", "#ffe86a", "#6af0ff")), texture="facetas", tile_x=3, tile_y=1, distortion=0)
laser("Láser astral", "Rayo celeste con velos de aurora que nace violeta y llega azul.", ("#e04aff", "#5ad8ff", "#7a8aff"), [_receta,
    "Velos largos alrededor del núcleo, sin dibujo: pura luz.", "Un aro fino rodea el impacto y le da escala."], ["Es la mejor base para crear el tuyo: solo cambia los tres colores."],
      [tubo("Aurora", "Láminas alargadas.", "laminas_fuego", .74, ("#d05aff", "#6ae0ff", "#8aa0ff"), tile_x=2, tile_y=.5, scroll_y=.9, distortion=.4, opacity=.7)], choque=dict(texture="anillo", size=2.1, c=("#e0a0ff", "#b08aff", "#8a8aff")))
laser("Láser de agua", "Chorro a presión con burbujas y una piel que ondula.", ("#3a8aff", "#3ae0ff", "#4affe8"), [_receta,
    "La piel exterior es un tubo irregular: el agua nunca es un cilindro perfecto.", "Las burbujas viajan más lentas que el chorro.", "Al chocar se abre en láminas de espuma."], ["Veneno: verdes y burbujas más grandes."],
      [tubo("Piel de agua", "Contorno que ondula.", "causticas", .72, ("#4a9aff", "#4ae0ff", "#6affe8"), render="Tornado", wave=.9, wave_freq=2.5, wave_speed=1.1, tile_x=2, tile_y=3, scroll_y=1.6, fresnel=.55, emission_power=1.6),
       L("Burbujas", "Suben y revientan.", "Burbuja", c=("#d8ffff", "#6ae8ff", "#4ac8ff"), blend="Aditiva", amount=24, lifetime=1.5, shape="Esfera", radius=.38, pos_x=X0, height=ALTO, direction="Adelante", spread=6, speed=2.9, gravity=-.25, turbulence=.4, size=.16, size_random=.6, fade_in=.1, fade_out=.1, emission_power=1.8),
       L("Espuma", "Láminas que se rompen.", texture="espuma", blend="Aditiva", c=("#c8ffff", "#5ae0ff", "#2a9aff"), amount=9, lifetime=.7, shape="Esfera", radius=.25, pos_x=X1 + .3, height=ALTO, direction="Adelante", spread=70, speed=1.6, size=1.2, size_end=1.5, angle_random=1, fade_in=.15, fade_out=.5)], texture="causticas", tile_x=3)
laser("Láser de fuego", "Lanza ígnea con un aro incandescente donde golpea.", ("#ff6a2a", "#ffb03a", "#ff8a1a"), [_receta,
    "Láminas de plasma estiradas: el fuego empujado por la presión pierde sus lenguas y se vuelve líneas.", "Un aro horizontal en el impacto lo distingue de los demás láseres."], ["Fuego azul: el mismo rayo a otra temperatura."],
      [tubo("Llamas estiradas", "Fuego a presión.", "laminas_fuego", .70, ("#ff5a1a", "#ffa03a", "#ffc85a"), tile_x=2, tile_y=1, scroll_y=2.8, distortion=.45),
       L("Aro ardiente", "Corona del impacto.", texture="corona_fuego", blend="Aditiva", c=("#fff0b0", "#ffa03a", "#ff5a1a"), base=dict(_LUZ, lifetime=2), render="Suelo", pos_x=X1, height=ALTO, size=2.5, spin=60, distortion=.2, emission_power=1.6),
       L("Brasas", "Caen del rayo.", "Punto de luz", c=("#fff0b0", "#ff8a2a", "#c0300a"), amount=30, lifetime=1.2, shape="Esfera", radius=.3, pos_x=X0, height=ALTO, direction="Adelante", spread=14, speed=3.2, gravity=1.2, size=.06, size_end=0, emission_power=3.5)])
laser("Láser carmesí", "Empieza azul, se enciende en rojo y termina en brasa.", ("#3a4aff", "#ff1a5a", "#ff8a4a"), [_receta,
    "Tres tonos muy distintos en un solo rayo: azul de carga, rojo de poder y naranja de impacto.", "Los sellos giratorios de los extremos lo convierten en un conjuro."], ["Prueba verde, amarillo y blanco."],
      [tubo("Filamentos", "Hilos paralelos.", "hilos", .85, ("#5a5aff", "#ff3a6a", "#ffb06a"), angle=0, tile_x=2, tile_y=1, scroll_y=1.4, path_twist=0, fresnel=-.3, emission_power=1.5), helice(("#6a6aff", "#ff5a7a", "#ffc07a"), 1.2, .60, 2, .6, opacity=.7)],
      origen=dict(texture="sello_sol", size=1.0, spin=70, c=("#ff4a8a", "#ff4a8a", "#ff4a8a")), choque=dict(texture="sello_sol", size=1.8, spin=-60, c=("#ffffff", "#ff9a8a", "#ff6a4a")))
laser("Láser del vacío", "Energía violeta que atraviesa una corteza negra agrietada.", ("#7a2aff", "#c04aff", "#d07aff"), [
    "Una capa negra en «Alfa» tapa parte del rayo: lo oscuro hace que lo luminoso queme.", _receta, "Las manchas avanzan a otra velocidad que el núcleo y parece que algo lucha por salir."], ["Sube la opacidad de la corteza para un rayo casi negro."],
      [tubo("Corteza oscura", "Manchas que tapan la luz.", "espuma", .42, ("#0a0214", "#12041f", "#1a062a"), blend="Alfa", tile_x=1, tile_y=2.5, scroll_y=1.1, distortion=.6, fresnel=0, opacity=.95, emission_power=1), tubo("Grietas", "Luz que escapa.", "fisura", .80, ("#8a3aff", "#d06aff", "#f0b0ff"), tile_x=2, tile_y=2, scroll_y=1.1, fresnel=0, emission_power=1.5, opacity=.7),
       L("Jirones", "Sombras que se desprenden.", "Humo vaporoso", c=("#2a0a4a", "#1a0630", "#0a0214"), blend="Alfa", amount=16, lifetime=1.3, shape="Esfera", radius=.3, pos_x=X0, height=ALTO, direction="Adelante", spread=8, speed=3.2, size=.7, angle_random=1, fade_in=.2, fade_out=.5, opacity=.45)])

_capas = by_name("Láser del vacío")["layers"]
_capas.append(_capas.pop(next(i for i, l in enumerate(_capas) if l["name"] == "Corteza oscura")))   # tapa también el núcleo

# ================================================================ TORNADOS
_giro = dict(render="Tornado", base=FIJA)


def coloso(name, desc, c, claro, steps, tips, extra, blend="Aditiva", fondo=1.0, luz=None):
    """Tornado gigante: tubo escalonado, gran embudo abierto, base que hierve y atmósfera."""
    a, m, b = c
    P(name, TO, desc, 6, steps, tips,
      L("Atmósfera", "Tiñe toda la escena.", "Resplandor cálido", c=(b, b, b), base=dict(_LUZ, lifetime=4), pos_z=-3, height=4, size=17, opacity=.32 * fondo),
      L("Embudo exterior", "La nube: se abre muchísimo arriba y gira despacio.", texture="velos", blend=blend, c=(m, m, b), **_giro, size=1.5, aspect=5.4, taper=9.5, flare=3.4, wave=.25, wave_freq=1, wave_speed=.25, path_twist=1.1, tile_x=3, scroll_x=.22, scroll_y=.10, gradient="Forma", distortion=.35, opacity=.55, emission_power=1.3, soft_ends=.25),
      L("Embudo medio", "Filamentos que se estiran hacia fuera.", texture="laminas_fuego", blend=blend, c=(claro, m, b), **_giro, size=1.35, aspect=5.8, taper=7, flare=3, wave=.3, wave_freq=1, wave_speed=.3, path_twist=1.6, tile_x=3, scroll_x=.35, gradient="Forma", distortion=.45, opacity=.6, emission_power=1.2, soft_ends=.2),
      *[L(f"Tubo {k + 1}", "Anillos escalonados que giran a toda velocidad.", texture="vetas_giro", blend=blend, c=(claro, a, m), **_giro, size=s, aspect=6.4 / s, taper=t, flare=f, wave=1.15, wave_freq=8, wave_speed=.7, tile_x=1 + k, tile_y=1.5, scroll_x=v, gradient="Forma", distortion=.25, opacity=o, emission_power=e) for k, (s, t, f, v, o, e) in enumerate(((.95, 3.1, 1.25, 1.5, .62, 1.25), (.78, 3.0, 1.25, 2.1, .45, 1.4)))],
      L("Base que hierve", "Donde toca el suelo todo se derrama.", texture="corona_fuego", blend=blend, c=(claro, a, m), base=dict(_LUZ, lifetime=2.4), render="Suelo", height=.10, size=4.6, spin=150, distortion=.35, emission_power=1.3, opacity=.85),
      L("Oleaje", "Segunda corona, más ancha y lenta.", texture="velos", blend=blend, c=(m, m, b), base=dict(_LUZ, lifetime=3), render="Suelo", height=.05, size=9, spin=60, distortion=.4, mask="Círculo", opacity=.55),
      L("Espuma de la base", "Volumen alrededor del pie.", "Nube densa", c=(claro, a, m), base=dict(amount=16, lifetime=1.3, speed=1.2), blend="Suave" if blend == "Aditiva" else blend, shape="Anillo", radius=.7, height=.3, direction="Hacia fuera", spread=30, orbit=.5, size=1.3, size_end=1.6, angle_random=1, fade_in=.2, fade_out=.6, opacity=.35),
      *extra, suelo(12, luz or m, 1.0 * fondo), view=(3, 11.8, 3.2, 3, 12))


coloso("Tornado colosal de fuego", "Columna de llamas doradas que arrastra brasas y papel ardiendo.", ("#ffb01a", "#ff8a14", "#c0400a"), "#fff06a", [
    "El tubo está hecho de anillos escalonados: con la ondulación alta, cada escalón se marca.", "El embudo usa una curva 3.4: fino abajo y enorme arriba.", "Tres capas giran a distinta velocidad. Dentro, rápido; fuera, lento.", "El fondo rojizo y las brasas llenan la pantalla: la escena entera arde."],
      ["Azul para fuego mágico.", "Escala 0.4 para un jefe de tamaño humano."],
      [L("Brasas", "Vuelan alrededor.", "Punto de luz", c=("#fff0b0", "#ff8a2a", "#ff3a1a"), amount=130, lifetime=3, shape="Anillo", radius=2.6, shape_height=4.5, orbit=.22, direction="Arriba", speed=.6, turbulence=.9, size=.09, size_random=.7, flicker=.4, emission_power=3.5, fade_in=.1, fade_out=.2),
       L("Trozos encendidos", "Fragmentos grandes, muy de vez en cuando.", texture="poligono", blend="Aditiva", c=("#fff8d0", "#ffd06a", "#ff7a2a"), amount=6, lifetime=2.6, shape="Anillo", radius=2.8, shape_height=4, orbit=.3, speed=.5, turbulence=.6, size=.30, size_random=.6, angle_random=1, spin=220, fade_in=.1, fade_out=.1, emission_power=2)])
coloso("Tornado colosal de agua", "Tromba marina con relámpagos y chorros que caen del embudo.", ("#3ac8f0", "#2a8ae0", "#1a3ac0"), "#b8f8ff", [
    "La misma estructura que el de fuego, con azules y brillo más contenido.", "Relámpagos dentro del embudo: la tormenta está viva.", "Gotas estiradas caen del borde y revelan el peso del agua."],
      ["Tormenta violeta: gira el tono 60° y sube los relámpagos."],
      [L("Relámpagos", "Recorren la nube.", texture="grietas_rayo", blend="Aditiva", c=("#ffffff", "#9ae8ff", "#4a9aff"), amount=7, lifetime=.28, shape="Caja", radius=2.2, shape_height=1.6, height=4.3, size=2.6, angle_random=1, emission_power=1.6),
       L("Chorros", "Se descuelgan del embudo.", "Gota de agua", c=("#eaffff", "#8ae0ff", "#4a9ae0"), blend="Aditiva", amount=80, lifetime=1.3, render="Estirada", shape="Anillo", radius=2.1, shape_height=1.4, height=3, direction="Abajo", speed=.8, gravity=3.5, orbit=.12, size=.07, stretch=.10, fade_in=.15, fade_out=.3, emission_power=1.6),
       L("Neblina", "Agua pulverizada.", "Niebla helada", c=("#8ad0f0", "#5aa0d8", "#3a6ab0"), amount=18, lifetime=3, shape="Anillo", radius=2.4, height=.8, orbit=.1, size=3.2, angle_random=1, fade_in=.3, fade_out=.4, opacity=.16)])
coloso("Tornado colosal de arena", "Torre de polvo del desierto, mate y pesada.", ("#d8a870", "#b88a58", "#7a5634"), "#f0d0a0", [
    "La arena no emite luz: mezcla «Suave» y poca intensidad.", "Nubes de polvo grandes rodean el tubo y ocultan el fondo.", "Mismos giros que los demás, pero el ojo lo siente más pesado porque no brilla."],
      ["Ceniza volcánica: grises y brasas del tornado de fuego."],
      [L("Polvo flotante", "Nubes enormes y lentas.", "Polvo de tierra", c=("#c89a68", "#a07a50", "#6a4e34"), amount=34, lifetime=3.4, shape="Anillo", radius=1.9, shape_height=3.6, height=.3, orbit=.14, size=2.7, size_random=.4, angle_random=1, fade_in=.3, fade_out=.4, opacity=.24),
       L("Piedras", "Arrastradas por el viento.", "Bloque de roca", c="#8a6a4a", amount=30, lifetime=3, render="Bloque", surface="Roca", shape="Anillo", radius=1.7, shape_height=3.5, orbit=.45, speed=.5, size=.16, size_random=.7, angle_random=1, spin=240, fade_in=.05, fade_out=.05)], blend="Suave", fondo=.7)


def torbellino(name, desc, c, steps, tips, extra):
    """Remolino pequeño: vaso inclinado de luz con anillos arriba y un charco brillante abajo."""
    a, m, b = c
    P(name, TO, desc, 5, steps, tips,
      suelo(5, m, 1.2),
      L("Charco de luz", "Punto de apoyo.", texture="remolino", blend="Aditiva", c=(a, m, b), base=dict(_LUZ, lifetime=3), render="Suelo", height=.04, size=2.5, spin=200, emission_power=2),
      L("Aro del suelo", "Delimita la zona de daño.", texture="halo_doble", blend="Aditiva", c=(a, m, b), base=dict(_LUZ, lifetime=3), render="Suelo", height=.03, size=2.9, spin=-60, distortion=.12, emission_power=1.5),
      L("Pared exterior", "Velos que giran.", texture="velos", blend="Aditiva", c=(m, m, b), **_giro, size=1.25, aspect=1.75, taper=1.75, flare=1.5, wave=.85, wave_freq=2.5, wave_speed=.9, path_twist=.8, tile_x=2, scroll_x=.8, gradient="Forma", distortion=.35, opacity=.8, emission_power=1.6),
      L("Pared interior", "Más rápida y clara.", texture="energia_suave", blend="Aditiva", c=(a, m, m), **_giro, size=1.0, aspect=2.1, taper=1.7, flare=1.5, wave=.85, wave_freq=2.5, wave_speed=.9, path_twist=1.2, tile_x=2, scroll_x=1.3, gradient="Forma", distortion=.4, opacity=.8, emission_power=1.5, soft_ends=.3),
      L("Hilos en espiral", "Líneas que trepan.", texture="haz", blend="Aditiva", c=(a, a, m), **_giro, size=1.32, aspect=1.7, taper=1.8, flare=1.5, wave=.85, wave_freq=2.5, wave_speed=.9, path_twist=2.2, tile_x=2, scroll_x=.9, fresnel=0, opacity=.55, emission_power=1.6, soft_ends=.2),
      *[L(f"Anillo superior {k + 1}", "Aros sueltos en la boca.", texture="hilos", blend="Aditiva", c=(a, m, b), base=dict(FIJA, explosiveness=1), render="Cinta", path="Círculo", path_radius=r, path_length=n, path_speed=v, height=h, tilt=t, size=.16, wave=.7, wave_freq=2, tile_x=2, emission_power=1.6) for k, (r, n, v, h, t) in enumerate(((1.2, .8, .7, 2.15, 6), (1.3, .5, -.5, 2.3, -7), (.75, .6, .9, .45, 5)))],
      L("Corazón", "Luz en la base.", "Resplandor frío", c=("#ffffff", a, m), base=dict(_LUZ, lifetime=.7), height=.35, size=1.5, flicker=.25, emission_power=2.6),
      *extra, view=(2.5, 5.6, 1.15, 14, 20))


_t = ["Es un «Tornado» pequeño y muy irregular: la ondulación alta le da cintura.", "Tres paredes con torsiones distintas crean profundidad sin partículas."]
torbellino("Torbellino de viento", "Remolino verde con hojas de luz.", ("#c8ffb0", "#3aff6a", "#0ac04a"), _t + ["Las hojas giran con él y salen por arriba."], ["Atrae enemigos: añade «Hacia dentro» a las hojas."],
           [L("Hojas", "Atrapadas en el giro.", "Hoja verde", blend="Aditiva", c=("#eaffb0", "#7aff6a", "#2ac86a"), amount=18, lifetime=2.4, shape="Anillo", radius=1.25, shape_height=.4, direction="Arriba", speed=.9, orbit=.6, turbulence=.4, size=.17, angle_random=1, spin=160, fade_in=.1, fade_out=.2, emission_power=1.8)])
torbellino("Torbellino de agua", "Remolino azul con burbujas.", ("#d8f8ff", "#4ab0ff", "#1a5af0"), _t + ["Las burbujas suben más lentas que el agua: así se nota la profundidad."], ["Congélalo: baja a 0 las velocidades y cambia a blanco azulado."],
           [L("Burbujas", "Ascienden en espiral.", "Burbuja", c=("#eaffff", "#8ad8ff", "#4a9aff"), blend="Aditiva", amount=22, lifetime=2.2, shape="Anillo", radius=1.3, shape_height=.6, direction="Arriba", speed=.7, orbit=.4, turbulence=.3, size=.15, size_random=.6, fade_in=.1, fade_out=.1, emission_power=1.6)])
torbellino("Torbellino ígneo", "Remolino de fuego compacto.", ("#fff0b0", "#ff7a3a", "#e0300a"), _t + ["Brasas que escapan hacia arriba recuerdan que quema."], ["Déjalo avanzar por el suelo moviendo el nodo en tu juego."],
           [L("Brasas", "Suben girando.", "Punto de luz", c=("#fff0b0", "#ff8a2a", "#ff3a1a"), amount=46, lifetime=1.8, shape="Anillo", radius=1.0, direction="Arriba", speed=1.4, orbit=.6, turbulence=.5, size=.07, size_end=0, emission_power=3.5)])
torbellino("Torbellino eléctrico", "Remolino violeta atravesado por rayos.", ("#ffe0ff", "#c04aff", "#7a1af0"), _t + ["Los rayos rompen la suavidad del giro: contraste de ritmo."], ["Aturdimiento: acorta la vida de los rayos a 0.1 s."],
           [L("Rayos", "Saltan por la pared.", texture="grietas_rayo", blend="Aditiva", c=("#ffffff", "#f0b0ff", "#b05aff"), amount=8, lifetime=.24, shape="Superficie de esfera", radius=.75, height=.95, size=1.4, angle_random=1, emission_power=2.2)])
torbellino("Torbellino de arena", "Remolino dorado del desierto.", ("#ffe8a8", "#e0a03a", "#9a641a"), _t + ["Granos finos y muchos: la arena se cuenta por cientos."], ["Ciega al enemigo: combínalo con una capa de polvo grande."],
           [L("Granos", "Arena suelta.", "Punto de luz", c=("#fff0c8", "#e0b060", "#a87028"), amount=90, lifetime=1.9, shape="Anillo", radius=1.2, direction="Arriba", speed=1.1, orbit=.7, turbulence=.5, size=.045, emission_power=2, fade_in=.1, fade_out=.3)])


# ================================================================ EXPLOSIONES ELEMENTALES
def estallido(name, desc, c, steps, tips, interior, resto, brillo=1.0):
    """Medido en la referencia: cúpula blanca en 0.1 s, manto que se abre en 0.3 s y resto del elemento hasta 0.9 s."""
    a, m, b = c
    y = .55
    combo(name, desc, ["Los primeros 0.1 s son una cúpula blanca sin detalle: el cerebro registra fuerza antes que forma.", "Un manto ondulado se abre por fuera, más rápido que la esfera interior."] + steps, tips, [(.08, golpe("Detonación", [
        L("Luz", "Baña el suelo.", "Resplandor cálido", c=(m, m, b), base=dict(UNA, lifetime=.9), render="Suelo", height=.03, size=8, opacity=.7, fade_out=.75),
        L("Manto", "Onda de choque con pliegues, como una falda.", texture="velos", blend="Aditiva", c=(m, m, b), base=dict(UNA, lifetime=.42), render="Esfera", height=y * .6, size=5.2, size_start=.42, size_ease=3, tile_x=3, tile_y=1.5, fresnel=.85, distortion=.35, fade_out=.65, emission_power=1.7),
        L("Borde del manto", "Línea que marca el alcance.", texture="onda_aspera", blend="Aditiva", c=(m, m, b), base=dict(UNA, lifetime=.5), render="Suelo", height=.05, size=6.6, size_start=.35, size_ease=3.2, fade_out=.7, opacity=.8),
        L("Cúpula blanca", "Fogonazo puro.", texture="disco", blend="Aditiva", c=("#ffffff", a, m), base=dict(UNA, lifetime=.19), render="Esfera", height=y, size=2.9, size_start=.75, size_ease=5, fade_out=.8, emission_power=2.6 * brillo),
        L("Esfera de energía", "Cuerpo de la explosión.", **{**dict(texture="energia", blend="Aditiva", c=(a, m, b), base=dict(UNA, lifetime=.62), render="Esfera", height=y, size=3.1, size_start=.80, size_ease=4, tile_x=2, fresnel=.55, distortion=.3, fade_in=.1, fade_out=.45, emission_power=1.8), **interior}),
        L("Estrella central", "Haces finos desde el núcleo.", texture="brillo_lente", blend="Aditiva", c=("#ffffff", a, m), base=dict(UNA, lifetime=.5), height=y + .25, size=3.6, size_end=.6, fade_out=.55, emission_power=3 * brillo),
        L("Chispas", "Puntos que salen y se quedan flotando.", "Punto de luz", c=("#ffffff", a, m), base=dict(GOLPE, drag=5.5, size_end=.3), amount=90, lifetime=1.5, lifetime_random=.5, shape="Superficie de esfera", radius=1.3, height=y, speed=6.5, speed_random=.6, gravity=.4, size=.085, size_random=.6, fade_out=.4, emission_power=3),
        L("Humo tenue", "Anillo de vapor.", "Humo vaporoso", c=("#b0a8b8", "#8a8494", "#5a5664"), base=dict(GOLPE, drag=3, size_end=1.5), delay=.1, amount=16, lifetime=1.1, shape="Anillo", radius=1.5, height=.4, speed=1.8, size=1.1, angle_random=1, fade_in=.2, fade_out=.6, opacity=.30)] + resto, 0, .75, .07, 0, .45), {})], (.30, 7, .85, 20, 12), cat=TO, duration=1.9)


estallido("Explosión de trueno", "Esfera violeta que se vacía y deja una red de rayos.", ("#ffd8ff", "#c06aff", "#6a1ae0"), ["Cuando la esfera desaparece quedan los relámpagos: la forma se recuerda por su esqueleto.", "Los rayos se apagan en trozos, no todos a la vez."], ["Cadena: lánzala en tres puntos con 0.15 s de diferencia."],
          dict(texture="energia"), [
              L("Red de rayos", "Dibuja la esfera.", texture="grietas_rayo", blend="Aditiva", c=("#ffffff", "#e0a0ff", "#8a3aff"), base=dict(UNA, amount=26, lifetime=.5, lifetime_random=.5, explosiveness=.55), delay=.12, shape="Superficie de esfera", radius=1.35, height=.7, size=1.5, angle_random=1, emission_power=2.4),
              L("Rayos del núcleo", "Salen del centro.", texture="grietas_rayo", blend="Aditiva", c=("#ffffff", "#e0a0ff", "#8a3aff"), base=dict(UNA, amount=4, lifetime=.5, explosiveness=.4), delay=.12, height=.8, size=2.7, aspect=1, angle_random=1, emission_power=2.4)])
estallido("Explosión de agua", "Cúpula azul que revienta en láminas y gotas.", ("#e0f8ff", "#5aa8ff", "#1a4af0"), ["El agua se queda suspendida en láminas con borde brillante antes de caer.", "Dos remolinos azules recuerdan el giro inicial."], ["Curación en área: más lenta y en turquesa."],
          dict(texture="causticas"), [
              L("Láminas de agua", "Manchas con contorno que se rompen.", texture="espuma", blend="Aditiva", c=("#e8ffff", "#6ad8ff", "#1a7af0"), base=dict(UNA, amount=22, lifetime=.95, explosiveness=.9), delay=.12, shape="Superficie de esfera", radius=1.35, height=.6, size=1.15, size_random=.4, size_end=.8, angle_random=1, gravity=.7, erosion=1, erosion_soft=.1, emission_power=1.8, fade_out=.2),
              L("Remolino", "Agua que aún gira.", texture="remolino", blend="Aditiva", c=("#a8d8ff", "#4a8aff", "#1a3ad0"), base=dict(UNA, lifetime=.9), delay=.1, render="Suelo", height=.25, size=4.4, spin=170, fade_in=.1, fade_out=.6),
              L("Gotas", "Caen y rebotan.", "Gota de agua", blend="Aditiva", c=("#ffffff", "#8ae0ff", "#3a8aff"), base=dict(GOLPE, direction="Arriba", spread=60, drag=.4), amount=50, lifetime=1, shape="Anillo", radius=1.2, height=.4, speed=4.4, gravity=9, size=.10, collision="Rebota", emission_power=2)])
estallido("Explosión ígnea", "Bola incandescente que se abre en lenguas de fuego.", ("#fff8d0", "#ff9a4a", "#e0300a"), ["La esfera interior es casi blanca y más grande que en los demás elementos: el fuego deslumbra.", "Las lenguas salen en radios desde el centro y el humo naranja las sigue."], ["Deja una quemadura: añade el material «Quemadura» en el suelo."],
          dict(texture="plasma_solar", size=3.4, heat=.4), [
              L("Lenguas de fuego", "Radios de llamas.", texture="flor_fuego", blend="Aditiva", c=("#fff0b0", "#ff8a4a", "#d0300a"), base=dict(UNA, lifetime=.75), delay=.12, height=.55, size=4.4, size_start=.5, size_ease=3, erosion=1, emission_power=1.6, fade_out=.3),
              L("Fuego del suelo", "Se extiende y se apaga.", texture="corona_fuego", blend="Aditiva", c=("#ffd08a", "#ff6a2a", "#a0200a"), base=dict(UNA, lifetime=.9), delay=.08, render="Suelo", height=.06, size=5, size_start=.4, size_ease=3, erosion=1, emission_power=1.4, fade_out=.3),
              L("Llamaradas", "Volumen que sube.", "Llama desgarrada", c=("#fff0b0", "#ff8a3a", "#a0280a"), base=dict(UNA, amount=18, lifetime=.8, explosiveness=.8, speed=.8), delay=.15, shape="Anillo", radius=1.35, height=.45, size=.95, angle_random=.2, fade_in=.15, fade_out=.55)], 1.25)
estallido("Explosión de viento", "Cúpula turquesa que se convierte en aros que giran.", ("#e0fff4", "#3ae8b8", "#0a9a7a"), ["El viento no deja restos: deja movimiento. Los aros siguen girando cuando la luz ya se fue.", "Arcos muy finos cruzan la esfera en diagonal."], ["Empuje: sincroniza la señal «hit» con la fuerza física."],
          dict(texture="velos", tile_x=2), [
              *[L(f"Aro de aire {k + 1}", "Órbita que se abre.", texture="hilos", blend="Aditiva", c=("#e0fff4", "#4af0c0", "#0ab08a"), base=dict(UNA, lifetime=1.05), delay=.08, render="Cinta", path="Círculo", path_radius=r, path_speed=v, path_length=.85, height=h, tilt=t, roll=ro, size=.34, size_start=.5, size_ease=3, wave=.4, wave_freq=2, fade_out=.55, emission_power=1.5) for k, (r, v, h, t, ro) in enumerate(((1.75, 1.1, .35, 0, 0), (1.9, -.9, .6, 9, 5), (1.45, 1.4, .8, 48, 0), (1.45, -1.3, .8, -48, 0)))],
              L("Disco de aire", "Suelo barrido.", texture="remolino_suave", blend="Aditiva", c=("#a8ffe0", "#2ac89a", "#0a8a6a"), base=dict(UNA, lifetime=1), delay=.05, render="Suelo", height=.05, size=4.6, spin=260, fade_out=.6)])
estallido("Explosión cósmica", "Un planeta de nebulosas que nace, gira y se disuelve en estrellas.", ("#e8e0ff", "#7a7aff", "#3a1ad0"), ["La esfera es una ventana al espacio: usa «Mundo interior».", "Un anillo de materia la rodea, como Saturno.", "Al final queda polvo de estrellas en el suelo."], ["Cambia el mundo interior para otra dimensión."],
          dict(texture="velos", tile_x=1, tile_y=3, path_twist=0, scroll_x=.6, opacity=.9), [
              L("Interior estelar", "Galaxia dentro de la esfera.", texture="disco", blend="Alfa", c="#ffffff", base=dict(UNA, lifetime=.62), delay=.05, render="Esfera", height=.55, size=2.9, size_start=.8, size_ease=4, world="Galaxia", world_yaw=70, emission_power=3, fade_in=.15, fade_out=.45),
              *[L(f"Anillo de materia {k + 1}", "Órbita inclinada.", texture="hilos", blend="Aditiva", c=("#d8d0ff", "#6a7aff", "#3a2ae0"), base=dict(UNA, lifetime=1.05), delay=.08, render="Cinta", path="Círculo", path_radius=r, path_speed=v, height=.45, tilt=t, size=s, size_start=.4, size_ease=3, wave=.5, wave_freq=2, fade_out=.5, emission_power=1.7) for k, (r, v, t, s) in enumerate(((1.75, .5, 7, .5), (1.95, -.4, -5, .22)))],
              L("Nebulosa del suelo", "Restos de gas.", "Nebulosa", c=("#a08aff", "#5a4ad0", "#2a1a80"), base=dict(UNA, lifetime=1.2, fade_in=.15), delay=.12, render="Suelo", height=.06, size=4.4, spin=40, opacity=.6, fade_out=.6)])


# ================================================================ CAMPOS DE ENERGÍA
R = 2.3


def campo(name, desc, c, steps, tips, layers, fondo=.40, muro=None, vaho=True):
    """Zona circular: borde de neón, disco tenue, centro con emblema y un muro bajo opcional."""
    a, m, b = c
    P(name, CA, desc, 5, ["Borde de neón muy fino y disco casi transparente: se ve el límite sin tapar a los personajes."] + steps, tips,
      suelo(R * 3.1, m, .8),
      L("Disco", "Tinte de la zona.", texture="disco", blend="Suave", c=(b, b, b), base=FIJA, render="Suelo", height=.02, size=R * 2.08, opacity=fondo * .42, emission_power=.5),
      L("Profundidad", "Oscurece hacia el borde.", texture="halo_doble", blend="Aditiva", c=(m, m, b), base=dict(_LUZ, lifetime=4), render="Suelo", height=.025, size=R * 2.2, spin=8, opacity=.18, distortion=.15),
      *layers,
      L("Neón ancho", "Resplandor del borde.", texture="anillo", blend="Aditiva", c=(a, m, a), base=dict(_LUZ, lifetime=2.5), render="Suelo", height=.045, size=R * 2.62, emission_power=1.3, opacity=.32, spin=20, gradient="Vida"),
      L("Neón", "Línea exacta del alcance.", texture="hilos", blend="Aditiva", c=(a, m, a), base=FIJA, render="Cinta", path="Círculo", path_radius=R, path_speed=.05, height=.06, size=.10, wave=0, tile_y=.3, gradient="Forma", emission_power=3),
      *([L("Vaho", "Energía que se eleva del borde.", texture="llamas", blend="Aditiva", c=(m, m, b), base=FIJA, render="Cilindro", size=R * 2.05, aspect=.17, tile_x=6, scroll_y=.35, scroll_x=.02, soft_ends=.9, fresnel=0, opacity=.40)] if vaho else []),
      *([L("Muro", "Banda con dibujos que rodea la zona.", **{**dict(blend="Aditiva", c=(a, m, a), base=FIJA, render="Cilindro", size=R * 2.04, aspect=.15, height=.04, tile_x=3, scroll_x=.02, fresnel=0, emission_power=1.7), **muro})] if muro else []),
      view=(2.5, 7.6, .3, 38, 20))


def emblema(texture, c, size=1.5, y=.75, flat=False, **v):
    d = dict(texture=texture, blend="Aditiva", c=c, base=dict(_LUZ, lifetime=3), height=y, size=size, emission_power=2)
    if flat:
        d.update(render="Suelo", height=.07)
    d.update(v)
    return L("Emblema", "Identifica la zona de un vistazo.", **d)


def polvo(c, texture="punto", n=30, size=.08, **v):
    return L("Partículas", "Flotan sobre la zona.", **{**dict(texture=texture, blend="Aditiva", c=c, amount=n, lifetime=3, shape="Anillo", radius=R, shape_height=.3, height=.1, direction="Arriba", speed=.35, spread=40, orbit=.03, turbulence=.3, size=size, size_random=.6, fade_in=.2, fade_out=.3, emission_power=2.6), **v})


campo("Campo galáctico", "Una galaxia en el suelo con un agujero de luz y planetas en órbita.", ("#c0a0ff", "#7a5aff", "#1a0a5a"), ["El disco es una ventana a la galaxia: gira la cámara y verás profundidad.", "Un anillo cegador en el centro atrae la mirada."], ["Gravedad reducida: haz que los personajes salten más dentro."], [
    L("Espacio", "Ventana al cosmos.", texture="disco", blend="Alfa", c="#ffffff", base=FIJA, render="Suelo", height=.03, size=R * 2.06, world="Galaxia", emission_power=.75, opacity=.75),
    L("Brazos", "Giran despacio.", texture="galaxia_fuego", blend="Aditiva", c=("#8a7aff", "#6a4ae0", "#3a1a9a"), base=FIJA, render="Suelo", height=.04, size=R * 1.9, spin=14, opacity=.65),
    emblema("anillo", ("#ffffff", "#e0d8ff", "#a88aff"), 1.0, flat=True, spin=60, emission_power=3), L("Resplandor central", "Luz del anillo.", "Resplandor frío", c=("#ffffff", "#b09aff", "#6a4aff"), base=dict(_LUZ), render="Suelo", height=.05, size=2.2, opacity=.8),
    L("Planetas", "Esferas en órbita.", texture="disco", blend="Alfa", c=("#ffe8b0", "#a8c8ff", "#8ab0ff"), base=dict(FIJA, amount=9, explosiveness=1, size_random=.6), render="Esfera", shape="Anillo", radius=R * 1.05, shape_height=.5, height=.25, orbit=.05, size=.20, emission_power=1.2), polvo(("#ffffff", "#c8b8ff", "#7a5aff"))])
campo("Campo de la calabaza", "Noche de brujas: calabaza de neón, casas encantadas y murciélagos de sombra.", ("#6ac8ff", "#e04aff", "#2a0a4a"), ["La calabaza y su cara son dos capas: el contorno es violeta y la sonrisa, fuego.", "Un muro bajo de casas con ventanas encendidas rodea la zona."], ["Fuera de temporada: cambia los emblemas y conserva el muro."], [
    emblema("calabaza", ("#e08aff", "#c04aff", "#8a2aff"), 2.0, .95), emblema("calabaza_cara", ("#fff0a0", "#ffb03a", "#ff7a1a"), 2.0, .95, base=dict(_LUZ, lifetime=1.2), flicker=.3, emission_power=2.8),
    polvo(("#ffb04a", "#e04aff", "#6a1aff"), n=24)], muro=dict(texture="banda_casas", c=("#ff9a3a", "#c04aff", "#5a2ad0"), gradient="Forma", aspect=.21, tile_x=2))
campo("Campo de las pirámides", "Arena dorada, bloques antiguos y el ojo que todo lo ve.", ("#fff4a0", "#ffd84a", "#4a3a0a"), ["Pirámides pequeñas en el muro dan ritmo y altura.", "El emblema se apoya en el suelo, como un grabado."], ["Trampa: que el ojo se vuelva rojo al activarse."], [
    emblema("ojo_piramide", ("#fffbe0", "#ffe86a", "#ffc83a"), 1.9, flat=True), emblema("ojo_piramide", ("#fffbe0", "#ffe86a", "#ffc83a"), 1.35, .85, opacity=.55),
    L("Ruedas antiguas", "Grabado que gira.", "Sello arcano", c=("#ffe88a", "#d0a83a", "#8a6a1a"), base=dict(_LUZ, lifetime=5), render="Suelo", height=.035, size=R * 1.8, spin=8, opacity=.35), polvo(("#ffffff", "#ffe88a", "#ffc03a"))], muro=dict(texture="banda_piramides", c=("#fff8c8", "#ffe06a", "#e0b03a"), aspect=.17, tile_x=2))
campo("Campo de la melodía", "Un escenario con estrella de puntos y pentagramas que lo rodean.", ("#4affd8", "#e0ff4a", "#1a3a2a"), ["La estrella está hecha con trama de puntos, como un cartel de concierto.", "Dos pentagramas giran en sentidos opuestos alrededor."], ["Haz latir la estrella con el ritmo cambiando su tamaño."], [
    emblema("estrella_trama", ("#d8ffb0", "#a8ff5a", "#4ae0c0"), 3.0, flat=True, spin=10, gradient="Forma"), L("Trama", "Puntos de luz del suelo.", texture="estrella_trama", blend="Aditiva", c=("#ff9ae0", "#ffe86a", "#4affc8"), base=dict(_LUZ, lifetime=4), render="Suelo", height=.05, size=R * 2, spin=-8, angle=36, gradient="Forma", opacity=.5),
    L("Pentagrama alto", "Gira al revés.", texture="pentagrama", blend="Aditiva", c=("#ffe86a", "#ff9ae0", "#4affe0"), base=FIJA, render="Cilindro", size=R * 2.16, aspect=.10, height=.42, tile_x=3, scroll_x=-.03, fresnel=0, emission_power=1.4, opacity=.7), polvo(("#ffffff", "#e0ff8a", "#4affd8"), "nota", 18, .22, angle_random=.06)], muro=dict(texture="pentagrama", c=("#4affe0", "#a8ff6a", "#ffe04a"), aspect=.12, tile_x=3, gradient="Forma"))
campo("Campo de la perla", "Luz serena de una perla que flota sobre ondas de agua.", ("#ffffe0", "#ffe89a", "#3a3a3a"), ["Ondas concéntricas muy finas: calma absoluta.", "Pocos colores: marfil y oro sobre gris."], ["Santuario: añade curación con cada onda."], [
    emblema("perla", ("#fffbe0", "#ffe88a", "#ffd04a"), 1.5, .85), L("Ondas", "Agua quieta.", texture="contornos", blend="Aditiva", c=("#d8d8e8", "#a8a8c0", "#7a7a90"), base=FIJA, render="Suelo", height=.04, size=R * 2, spin=6, distortion=.12, opacity=.55),
    L("Anillos que nacen", "Una onda cada segundo.", "Anillo limpio", c=("#fffbe0", "#ffe8a0", "#c0b080"), amount=3, lifetime=3, lifetime_random=0, speed=0, radius=0, render="Suelo", height=.05, size=R * 1.9, size_random=0, size_start=.05, fade_out=.6, opacity=.6), polvo(("#ffffff", "#fff0b0", "#ffd86a"), n=22)])
campo("Campo floral", "Jardín de flores luminosas alrededor de un sol violeta.", ("#6ae0ff", "#b06aff", "#1a1a4a"), ["Las flores forman una valla: el límite de la zona cuenta una historia.", "Un sol de púas gira en el centro y aporta tensión."], ["Primavera: rosas y verdes."], [
    emblema("sol_flor", ("#ffd8ff", "#e05aff", "#a03aff"), 1.7, flat=True, spin=20), L("Sol flotante", "Copia elevada, más tenue.", texture="sol_flor", blend="Aditiva", c=("#ffd8ff", "#e05aff", "#a03aff"), base=dict(_LUZ, lifetime=3), render="Suelo", height=.35, size=1.2, spin=-30, opacity=.55),
    L("Aros internos", "Dividen el espacio.", texture="halo_doble", blend="Aditiva", c=("#ff9a6a", "#a06aff", "#4a8aff"), base=dict(_LUZ, lifetime=4), render="Suelo", height=.04, size=2.9, opacity=.5), polvo(("#ffffff", "#8ae8ff", "#b06aff"))], muro=dict(texture="banda_flores", c=("#c8a0ff", "#8ac8ff", "#e8ffff"), gradient="Forma", aspect=.18, tile_x=3))
campo("Campo espectral", "Zona violeta minimalista con niebla y motas.", ("#b0a0ff", "#a03aff", "#2a0a5a"), ["Sin emblema: la base perfecta para crear el tuyo.", "Niebla baja que se mueve despacio."], ["Añade tu propia textura como «Emblema»."], [
    L("Niebla", "Se arrastra por el suelo.", "Humo vaporoso", c=("#b06aff", "#7a2ad0", "#3a0a7a"), blend="Suave", amount=18, lifetime=4, shape="Disco", radius=R * .9, height=.2, speed=.15, orbit=.02, size=1.5, angle_random=1, fade_in=.3, fade_out=.4, opacity=.22), L("Remolino", "Movimiento lento.", texture="remolino_suave", blend="Aditiva", c=("#a05aff", "#6a1ad0", "#3a0a80"), base=FIJA, render="Suelo", height=.035, size=R * 1.9, spin=16, opacity=.5), polvo(("#ffffff", "#d0a0ff", "#7a3aff"), n=46)])
campo("Campo del farol rojo", "Farol encendido en el centro de un sello carmesí.", ("#ff8a6a", "#ff3a2a", "#4a0a0a"), ["El farol es un modelo 3D: tiene volumen real.", "Las velas del borde son puntos de luz repartidos en anillo."], ["Zona de peligro: acelera el parpadeo de las velas."], [
    L("Farol", "Modelo 3D que ilumina.", texture="punto", c=("#c02a1a", "#ff5a3a", "#8a3a1a"), base=FIJA, render="Modelo 3D", model="Farol", height=.42, size=.9, emission_power=1.4), L("Brillo del farol", "Halo.", "Resplandor cálido", c=("#ffd0a0", "#ff5a3a", "#c01a0a"), base=dict(_LUZ, lifetime=.9), height=.8, size=2.4, flicker=.3),
    L("Sello", "Grabado del suelo.", "Sello lunar", c=("#ff9a7a", "#ff3a2a", "#a0140a"), base=dict(_LUZ, lifetime=5), render="Suelo", height=.04, size=R * 1.8, spin=-10, opacity=.7),
    L("Velas", "Marcan el borde.", texture="llama_real", blend="Aditiva", c=("#fff0b0", "#ff9a3a", "#ff4a1a"), base=dict(FIJA, amount=16, lifetime=1.4, explosiveness=0, fade_in=.3, fade_out=.3), shape="Anillo", radius=R * .97, height=.14, size=.24, aspect=1.6, flicker=.3, emission_power=2.4), polvo(("#ffd0a0", "#ff5a2a", "#c01a0a"))])
campo("Campo de marea", "Olas de tinta y burbujas sobre agua oscura.", ("#8affe0", "#2ad8b0", "#0a1a4a"), ["Las olas del borde son un dibujo repetido: estilo grabado japonés.", "Cáusticas recortadas con la máscara «Círculo»."], ["Ralentiza a quien pisa: baja la velocidad del jugador dentro."], [
    L("Agua", "Reflejos del fondo.", texture="causticas", blend="Aditiva", c=("#2ab8c0", "#1a7ab0", "#0a3a80"), base=FIJA, render="Suelo", height=.03, size=R * 2.05, mask="Círculo", tile_x=2, tile_y=2, scroll_x=.06, scroll_y=.04, distortion=.4, opacity=.6),
    polvo(("#e0ffff", "#5af0d0", "#2ab0c0"), "burbuja", 26, .20)], muro=dict(texture="banda_olas", c=("#d8fff0", "#4affd0", "#2ac0b0"), aspect=.14, tile_x=3, scroll_x=.05))
campo("Campo de lazos", "Lazos rosas, corazones y cintas de seda.", ("#ff9ae8", "#ff4ac8", "#3a0a2a"), ["Cintas de seda dan la vuelta por encima del borde.", "Corazones y lazos flotan en lugar de chispas."], ["Zona de aliados: suma regeneración."], [
    *[L(f"Seda {k + 1}", "Cinta que ondea.", texture="velos", blend="Aditiva", c=("#ffc8f0", "#ff7ad8", "#d03aa0"), base=dict(FIJA, amount=2, explosiveness=1), render="Cinta", path="Círculo", path_radius=R * r, path_length=.24, path_speed=v, height=h, size=.42, wave=.9, wave_freq=2, tile_x=2, emission_power=1.3) for k, (r, v, h) in enumerate(((1.0, .07, .35), (.92, -.05, .5)))],
    emblema("lazo", ("#ffe0f8", "#ff8ae0", "#ff4ac0"), 1.25, .8), polvo(("#ffd8f8", "#ff7ad8", "#ff3aa8"), "corazon", 16, .2, angle_random=.05), L("Lazos sueltos", "Flotan alrededor.", texture="lazo", blend="Aditiva", c=("#ffd8f8", "#ff8ae0", "#ff4ac0"), amount=10, lifetime=3.4, shape="Anillo", radius=R, height=.35, speed=.2, orbit=.05, size=.30, angle_random=.06, fade_in=.2, fade_out=.3, emission_power=2)], muro=dict(texture="banda_lazos", c=("#ffc0f0", "#ff7ad8", "#ff4ac0"), aspect=.11, tile_x=3))
