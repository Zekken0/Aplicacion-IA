"""Dragones, cadenas y cintas de energía: efectos construidos sobre trayectorias.

Estudian tres referencias del estilo de Wuthering Waves: el portal de hilos plegados,
la cadena de cubos de Möbius y la definitiva del dragón. Modelo, texturas y curvas propios.
"""
from .combos import CELESTE, chispas, combo, golpe, remate
from .estilos import refraccion
from .model import CATEGORIES
from .portales import FRENTE, ventana
from .prefabs import FIJA, GOLPE, LUZ, UNA, L, P, suelo

DR = CATEGORIES[16]
HILO = ("#a8dcff", "#4a9cff", "#2a4aff")
ORO = ("#fff4d0", "#ffc458", "#ff962a")
JADE = ("#157a9c", "#46f0ff", "#ffc85a")
CEREZO = ("#ecc8d8", "#ff4a8a", "#ffc85a")
SIEMPRE = dict(amount=1, lifetime=60, explosiveness=1, lifetime_random=0, fade_in=0, fade_out=0, speed=0, size_random=0, radius=0)


def cinta(name, note, c=HILO, base=None, **v):
    d = dict(texture="hilos", blend="Aditiva", c=c, base=base or SIEMPRE, render="Cinta", path="Círculo", path_radius=1, path_length=1, path_speed=.05, wave=.8, wave_freq=3, wave_speed=.5, size=.8, height=1.5, tilt=90,
             emission_power=1.5, tile_x=3)
    d.update(v)
    return L(name, note, **d)


def dragon(name, note, c=JADE, base=None, **v):
    d = dict(texture="punto", c=c, base=base or dict(UNA, lifetime=5), render="Modelo 3D", model="Dragón", path="Ataque", path_radius=2.2, path_length=.62, path_speed=.42, wave=.3, wave_freq=2.5, wave_speed=.35, size=1, fade_in=0, fade_out=.14, height=0)
    d.update(v)
    return L(name, note, **d)


def cadena(name, note, c, n=56, base=None, **v):
    d = dict(texture="pixel", c=c, base=dict(base or SIEMPRE, amount=n), render="Cubo", path="Infinito", path_radius=1.85, path_length=1, path_speed=.12, wave=0, path_twist=1, size=.25, height=1.7)
    d.update(v)
    return L(name, note, **d)


def anillo_hilos(z=0.0, x=0.0, r=1.0, c=HILO, y=1.55, base=None, delay=0.0):
    """Las capas del portal de resonancia, reutilizables en otros efectos."""
    b = dict(base=base, pos_x=x, pos_z=z, height=y, delay=delay)
    return [
        ventana("Abismo estelar", 0, y, 2.32 * r, base=base or FIJA, pos_x=x, pos_z=z, delay=delay, distortion=.10, emission_power=1.4),
        L("Remolino interior", "Velo casi invisible que gira: da profundidad al vacío.", texture="remolino_suave", blend="Aditiva", c=("#3a3a9a", "#2a2a80", "#1a1a50"), base=dict(base or SIEMPRE), delay=delay, render="Suelo", tilt=90, pos_x=x + .02, pos_z=z, height=y, size=2.7 * r, spin=-25, opacity=.5),
        cinta("Hilos plegados", "Cuerpo del portal. Donde los hilos se juntan, brillan.", c, path_radius=.94 * r, size=.62 * r, wave=.95, **b),
        cinta("Pliegue frontal", "Segunda cinta inclinada hacia ti: volumen real al mover la cámara.", c, path_radius=1.0 * r, size=.85 * r, wave=1.3, wave_freq=2, wave_speed=.35, angle=48, path_speed=-.04, opacity=.75, **b),
        cinta("Velo exterior", "Hilos amplios y tenues.", c, path_radius=1.18 * r, size=1.0 * r, wave=.8, wave_freq=2, wave_speed=.25, opacity=.32, angle=-20, **b),
        cinta("Labio brillante", "Línea casi blanca que separa el vacío de la energía.", ("#ffffff", c[0], c[1]), path_radius=.96 * r, size=.20 * r, wave=1.6, wave_freq=4, wave_speed=.6, emission_power=1.8, **b)]


P("Portal de resonancia", DR, "Hilos de luz que se pliegan alrededor de un vacío estrellado. Estudia los portales de Wuthering Waves.", 6, [
    "El brillo no se pinta: aparece donde los hilos se juntan al plegarse. Eso hace la geometría «Cinta» con ondulación alta.",
    "El centro es casi negro. Cuanto más oscuro sea, más luz parecen tener los bordes.",
    "Una cinta inclinada hacia ti da volumen; al mover la cámara cambia de forma.",
    "Arcos sueltos orbitan por fuera a otra velocidad y dejan claro que hay energía de sobra.",
    "Unos pocos píxeles cuadrados recuerdan que es una simulación.",
], ["Dorado o carmesí con «Cambiar tono».", "Cambia «Abismo estelar» por otro mundo interior.", "Más tranquilo: baja la ondulación a 0.4."],
  *anillo_hilos(),
  cinta("Arcos en órbita", "Trozos de cinta que persiguen el borde.", ("#c8ecff", "#6ab8ff", "#3a5aff"), base=dict(SIEMPRE, amount=3), path_radius=1.62, path_length=.17, path_speed=.13, size=.40, wave=.9, wave_freq=2, emission_power=1.6, height=1.55),
  cinta("Arcos lejanos", "Más finos y rápidos, en sentido contrario.", ("#ffffff", "#8ad0ff", "#4a7aff"), base=dict(SIEMPRE, amount=2), path_radius=1.95, path_length=.13, path_speed=-.20, size=.16, wave=1.2, emission_power=1.8, height=1.55),
  L("Píxeles", "Fragmentos cuadrados que salen del vacío.", texture="pixel", blend="Aditiva", c=("#ffffff", "#8ad4ff", "#3a6aff"), amount=26, lifetime=3, shape="Disco", radius=1.1, tilt=90, height=1.55, direction="Adelante", yaw=0, speed=.35, spread=90, turbulence=.3, size=.045, size_random=.7, fade_in=.2, fade_out=.3, emission_power=3),
  L("Polvo", "Deriva alrededor.", "Punto de luz", c=("#ffffff", "#8ad4ff", "#3a6aff"), amount=60, lifetime=3, shape="Anillo", radius=1.5, tilt=90, height=1.55, speed=.2, spread=180, orbit=.06, turbulence=.5, size=.05, fade_in=.2, fade_out=.4, emission_power=3),
  suelo(4.6, "#3a7aff", .9),
  view=(4, 5.0, 1.5, 3, FRENTE - 10))

combo("Cadena de Möbius", "Una flor de fuego dorado se abre, una cadena infinita de cubos gira a su alrededor y todo estalla. Estudia las explosiones de estilo Wuthering Waves.", [
    "Primero, la flor: silueta de lenguas grandes con filo encendido. «Dispersión de color» le da el borde irisado.",
    "La cadena usa «Cubo» con recorrido «Infinito» y torsión 1: cada eslabón gira un poco más que el anterior.",
    "Verde contra dorado: los cubos se distinguen aunque la explosión sea cegadora.",
    "Antes del final todo se encoge. Ese medio segundo hace enorme el segundo estallido.",
    "El remate separa los colores de toda la pantalla con «Prisma en pantalla».",
], ["Cubos violetas y energía azul para otra facción.", "Cambia el recorrido a «Círculo» con torsión 0.5: la banda de Möbius clásica."],
      [(.12, golpe("Florecer", [
          L("Flor de fuego", "Pétalos de energía que se abren y se deshacen hacia fuera.", texture="flor_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.62), height=1.7, size=6.6, size_start=.12, size_ease=5, erosion=1, erosion_soft=.18, dispersion=0.32, emission_power=1.6, fade_out=.25),
          L("Pétalos traseros", "Segunda flor girada.", texture="flor_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.8), delay=.05, height=1.7, size=5.4, size_start=.12, size_ease=4, angle=100, erosion=1, erosion_soft=.2, dispersion=0.41, opacity=.6, fade_out=.3),
          L("Fuego del suelo", "La energía se derrama.", texture="corona_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.9), render="Suelo", height=.04, size=8, size_start=.1, size_ease=4, erosion=.9, dispersion=0.27, emission_power=1.5, fade_out=.4),
          L("Esfera de cristal", "Presión contenida.", "Anillo limpio", c=ORO, base=dict(UNA, lifetime=.7), height=1.7, size=2.9, size_start=.2, size_ease=5, fade_out=.6, dispersion=0.36),
          refraccion(8, .55, 1.7), chispas(ORO, 50, 10, 1.7, spread=180, lifetime=.9),
          L("Cubos despedidos", "Fragmentos de la cadena.", texture="pixel", c=("#e8ffc0", "#9ad060", "#1c5a30"), base=dict(GOLPE, drag=3.2, size_end=.2), render="Cubo", amount=34, lifetime=2.6, lifetime_random=.4, shape="Esfera", radius=.5, height=1.7, spread=180, speed=7.5, speed_random=.75, gravity=-.12, size=.24, size_random=.7, angle_random=1, spin=130, fade_out=.25)], 0, .7, .06, 0, .8), {}),
       (3.15, golpe("Colapso", [
          L("Flor final", "Más grande y afilada.", texture="corona_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.8), height=1.7, size=8, size_start=.08, size_ease=5, erosion=1, erosion_soft=.15, dispersion=0.45, emission_power=1.8, fade_out=.3),
          L("Flor interior", "Relleno.", texture="flor_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.55), height=1.7, size=5, size_start=.1, size_ease=5, erosion=1, dispersion=0.36, fade_out=.3),
          L("Fuego del suelo", "Onda.", texture="corona_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.9), render="Suelo", height=.04, size=10, size_start=.1, size_ease=4, erosion=1, dispersion=0.32, fade_out=.4),
          L("Estallido de cubos", "La cadena se rompe.", texture="pixel", c=("#e8ffc0", "#9ad060", "#1c5a30"), base=dict(GOLPE, drag=2.4, size_end=.1), render="Cubo", amount=90, lifetime=2.2, lifetime_random=.5, shape="Esfera", radius=.4, height=1.7, spread=180, speed=9, speed_random=.8, gravity=.3, size=.26, size_random=.7, angle_random=1, spin=200, fade_out=.25),
          L("Estrellas", "Destellos en cruz que se apagan después.", "Estrella brillante", c=ORO, base=dict(GOLPE, drag=3), delay=.1, amount=26, lifetime=1.7, lifetime_random=.6, shape="Esfera", radius=.8, height=1.7, spread=180, speed=5, size=.42, size_end=0, emission_power=3),
          refraccion(10, .7, 1.7, power=2.2)] + remate(ORO, 6, 1, .18, height=1.7, shards=False)["layers"][:3], 0, 1, .16, .55, 1), {})],
      (1.35, 7.4, 1.6, 9, 24), cat=DR, extra=[
          cadena("Cadena infinita", "Cincuenta y seis eslabones que recorren un infinito.", ("#f4ffd8", "#ffe4a0", "#1f6a34"), base=dict(UNA, lifetime=2.95), delay=.2, size_start=.0, size_ease=6, size_end=.8, path_speed=.22, size_random=0, fade_out=.04),
          L("Núcleo de cubos", "Racimo central que gira.", texture="pixel", c=("#f4ffd8", "#ffe4a0", "#1f6a34"), base=dict(UNA, amount=24, lifetime=2.95), delay=.2, render="Cubo", shape="Superficie de esfera", radius=.27, height=1.7, size=.19, size_random=.2, orbit=.25, size_start=.1, size_ease=6, angle_random=0, spin=60, fade_out=.04),
          L("Resplandor central", "Une todo.", "Resplandor cálido", c=ORO, base=dict(UNA, lifetime=3, fade_in=.1), delay=.15, height=1.7, size=3.6, opacity=.55, fade_out=.1),
          L("Llamas a ras de suelo", "Lenguas que respiran.", texture="corona_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=2.7, fade_in=.15), delay=.5, render="Suelo", height=.05, size=6.4, spin=14, distortion=.35, dispersion=0.23, opacity=.8, fade_out=.15),
          L("Fulgor horizontal", "Lente anamórfica.", "Lente cinematográfica", c=ORO, base=dict(UNA, lifetime=2.9, fade_in=.1), delay=.2, height=1.7, size=5, opacity=.6, flicker=.15, fade_out=.1),
          cinta("Lazo de luz", "Pasa por delante y por detrás.", ORO, base=dict(UNA, amount=2, lifetime=2.8, fade_in=.1), delay=.3, path_radius=1.15, path_length=.32, path_speed=.6, tilt=62, roll=20, size=.5, wave=.6, height=1.7, dispersion=0.27, fade_out=.1)])


def _llegada(c, pal, name="Llegada", flash=.6):
    """Rayo celestial que cae cuando el dragón se detiene."""
    return golpe(name, [
        L("Rayo celestial", "Columna de luz sólida.", "Columna de luz", c=pal, base=dict(UNA, lifetime=1.3), render="Cilindro", size=1.0, size_start=.2, size_ease=9, size_end=.1, aspect=12, tile_x=2, scroll_y=-5, fade_out=.35, emission_power=2.4),
        L("Núcleo del rayo", "Blanco puro.", "Haz de láser", c=("#ffffff", "#ffffff", pal[1]), base=dict(UNA, lifetime=1.1), render="Cilindro", size=.42, size_end=.05, aspect=28, fade_out=.4, emission_power=3),
        L("Descargas", "Trepan por la columna.", "Relámpago grueso", c=pal, base=dict(UNA, amount=14, lifetime=.28, explosiveness=.15), shape="Caja", radius=.25, shape_height=4, height=.5, size=1.7, aspect=1.8, angle_random=.1, emission_power=2.2),
        L("Llamas del impacto", "Lenguas a ras de suelo.", texture="corona_fuego", blend="Aditiva", c=pal, base=dict(UNA, lifetime=1.2), render="Suelo", height=.05, size=7, size_start=.1, size_ease=4, erosion=1, dispersion=0.23, fade_out=.4),
        L("Flor vertical", "La luz salpica.", texture="flor_fuego", blend="Aditiva", c=pal, base=dict(UNA, lifetime=.7), height=.7, size=4.4, size_start=.1, size_ease=5, erosion=1, dispersion=0.27, fade_out=.3),
        refraccion(9, .7, .8), chispas(pal, 90, 12, .3, direction="Arriba", spread=75, lifetime=1.1)], 0, 1, .16, flash, .8)


def _cielo(luz, nubes, luna=None, life=4.8):
    """Escenario: rayos de sol o luna, y nubes en espiral alrededor del claro."""
    out = [L("Haces del cielo", "Luz que se abre entre las nubes.", "Rayos de sol", c=luz, base=dict(UNA, amount=6, lifetime=life, fade_in=.25), pos_z=-1.6, height=4.8, size=5, size_random=.3, aspect=1.7, angle=180, angle_random=.10, opacity=.30, fade_out=.25),
           L("Nubes en espiral", "Rodean la escena sin taparla.", "Nube densa", c=nubes, base=dict(UNA, amount=18, lifetime=life, fade_in=.3, size_random=.4), blend="Suave", shape="Anillo", radius=4.6, shape_height=2.2, height=2.2, orbit=.02, size=4.4, angle_random=1, opacity=.24, fade_out=.3)]
    if luna:
        out.insert(0, L("Luna", "Telón de fondo.", texture="disco", blend="Suave", c=luna, base=dict(UNA, lifetime=life, fade_in=.2), pos_x=-2.2, pos_z=-6, height=5.4, size=5, opacity=.9, fade_out=.2))
        out.insert(0, L("Halo lunar", "Atmósfera.", "Resplandor cálido", c=luna, base=dict(UNA, lifetime=life, fade_in=.2), pos_x=-2.2, pos_z=-6.2, height=5.4, size=10, opacity=.35, fade_out=.2))
    return out


combo("Dragón de jade", "Un dragón corre a ras de suelo, gira y se alza en espiral mientras el cielo cae sobre él. Estudia la definitiva de Jinhsi.", [
    "El dragón es un modelo 3D real de 24 000 triángulos que se dobla sobre la curva «Ataque».",
    "Sus tres colores son una paleta: cuerpo, melena y cuernos. Cámbialos y tendrás otro dragón.",
    "Emerge de la nada: lo que aún no ha salido del inicio de la curva no se dibuja.",
    "El rayo cae justo cuando se detiene. La criatura aterriza y el mundo responde.",
    "Cintas de hilos lo acompañan y exageran su velocidad.",
], ["Ígneo: cuerpo granate, melena naranja y cuernos marfil.", "Colosal: «Cambiar escala» a 3 y mitad de velocidad.", "Usa la señal «hit» para lanzar el rugido de tu juego."],
      [(1.75, _llegada(JADE, ("#ffffff", "#ffe6a8", "#8af0ff")), {})],
      (3.1, 9.6, 2.3, 5, 12), cat=DR, duration=5, extra=_cielo(("#ffffff", "#c8f0ff", "#8ad0ff"), ("#9ad0e0", "#6a9ab8", "#4a6a90")) + [
          cinta("Estela del cuerpo", "Hilos que siguen la misma curva.", ("#c8fff4", "#46e0ff", "#1a7ac0"), base=dict(UNA, amount=2, lifetime=2.6), path="Ataque", path_radius=2.2, path_length=.5, path_speed=.46, tilt=0, height=0, size=.8, wave=1, opacity=.6, fade_out=.4),
          dragon("Dragón", "La criatura: recorre la curva y se queda ondulando."),
          L("Agua de luz", "Salpica al paso.", "Punto de luz", c=("#ffffff", "#8af8ff", "#1a9ac0"), base=dict(UNA, amount=120, lifetime=2.4, explosiveness=.2, speed=1.4), shape="Disco", radius=2.6, direction="Arriba", spread=40, turbulence=.6, size=.07, size_end=0, fade_in=.1, emission_power=3)])

combo("Dragón de cerezo", "El mismo dragón bajo la luna, en rosa y nácar, con un relámpago que une cielo y tierra. Estudia las variantes de Jinhsi.", [
    "Solo cambian la paleta y el escenario: es la prueba de que un buen efecto se reutiliza.",
    "Luna dorada contra cielo violeta: el rosa destaca sobre los dos.",
    "En lugar de columna, un relámpago; en lugar de agua, pétalos.",
    "La curva es más grande y lenta, así se aprecian las escamas.",
], ["Invierno: pétalos blancos y luna azul."],
      [(1.95, golpe("Relámpago", [
          L("Relámpago", "Une cielo y tierra.", "Relámpago grueso", c=("#ffffff", "#ff9ac0", "#ff3a7a"), base=dict(UNA, amount=6, lifetime=.45, explosiveness=.35), height=3.4, size=1.7, aspect=4, angle_random=.02, emission_power=3),
          L("Resplandor", "Ilumina la escena.", "Columna de luz", c=("#ffffff", "#ffb0cc", "#ff4a8a"), base=dict(UNA, lifetime=.8), render="Cilindro", size=.7, size_end=.1, aspect=12, tile_x=2, fade_out=.5),
          L("Flor del impacto", "Fuego rosado.", texture="corona_fuego", blend="Aditiva", c=("#ffffff", "#ff8ab4", "#ff2a6a"), base=dict(UNA, lifetime=1.2), render="Suelo", height=.05, size=6.5, size_start=.1, size_ease=4, erosion=1, dispersion=0.18, fade_out=.4),
          L("Pétalos al aire", "Caen despacio después.", "Pétalo de cerezo", base=dict(GOLPE, drag=2.2, size_end=.8, direction="Arriba", spread=70), amount=90, lifetime=2.8, shape="Disco", radius=.6, height=.4, speed=6.5, speed_random=.7, gravity=.9, turbulence=.7, size=.2, size_random=.5, angle_random=1, spin=150, fade_out=.3),
          refraccion(8, .6, .8), chispas(("#ffffff", "#ff9ac0", "#ff3a7a"), 60, 11, .3, direction="Arriba", spread=75)], 0, .9, .14, .5, .7), {})],
      (3.4, 10.4, 2.7, 4, 12), cat=DR, duration=5.4, extra=_cielo(("#ffffff", "#ffd8e8", "#c8a0ff"), ("#8a6aa8", "#5a4488", "#3a2a60"), ("#fff4c8", "#e8cc78", "#b8964a"), 5.2) + [
          cinta("Lazo rosa", "Acompaña al cuerpo.", ("#ffe8f0", "#ff7aa8", "#c02a6a"), base=dict(UNA, amount=2, lifetime=2.8), path="Ataque", path_radius=2.4, path_length=.5, path_speed=.40, tilt=0, height=0, size=.8, wave=1, opacity=.55, fade_out=.4),
          dragon("Dragón", "La criatura.", CEREZO, base=dict(UNA, lifetime=5.2), path_radius=2.4, path_speed=.36, wave=.35),
          L("Pétalos en el viento", "Ambiente.", "Pétalo de cerezo", base=dict(UNA, amount=60, lifetime=4.2, explosiveness=.3), shape="Caja", radius=4, shape_height=4, direction="Adelante", speed=.8, gravity=.25, turbulence=.8, size=.15, angle_random=1, spin=100, fade_in=.15, fade_out=.3)])

combo("Dragón que cruza el portal", "Un portal de hilos se abre y un dragón de fuego sale volando hacia ti.", [
    "Recorrido «Salida»: el cuerpo aparece por el punto de origen, justo donde está el portal.",
    "El portal se abre primero y espera medio segundo: esa pausa crea la pregunta «¿qué va a salir?».",
    "Los dos comparten paleta cálida, así parecen un solo hechizo.",
    "Cuando el dragón termina de pasar, el portal se cierra tras él.",
], ["Usa el portal y el dragón por separado con «Combinar con otro efecto…»."],
      [(.25, golpe("Se abre el portal", [dict(refraccion(6, .6, 1.8), pos_x=-3), L("Destello", "Nace la energía.", "Destello de golpe", c=ORO, base=dict(UNA, lifetime=.35), pos_x=-3, height=1.8, size=5, fade_out=.7)], 0, .4, .04, 0, .5), {}),
       (1.15, golpe("Rugido", [L("Onda del rugido", "El aire tiembla.", "Anillo limpio", c=ORO, base=dict(UNA, amount=3, lifetime=.7, explosiveness=.6), render="Suelo", tilt=90, pos_x=-2.4, height=1.8, size=5, size_start=.2, size_ease=3, fade_out=.7), dict(refraccion(8, .7, 1.8, power=2.2), pos_x=-2.4)], 0, .9, .06, 0, .7), {})],
      (2.35, 9.4, 1.9, 8, 34), cat=DR, duration=5, extra=[
          dict(l, delay=.2 + .02 * i, size_start=.05 if l["render"] != "Cinta" else l["size_start"], size_ease=6.0, fade_out=.12) for i, l in enumerate(anillo_hilos(x=-3, r=1.35, c=("#ffe8b0", "#ffa03a", "#ff4a1a"), y=1.8, base=dict(UNA, lifetime=4.1, fade_in=.06)))] + [
          dragon("Dragón ígneo", "Sale del portal.", ("#a8281a", "#ff9a2a", "#fff0c8"), base=dict(UNA, lifetime=4), path="Salida", path_radius=1.75, path_length=.92, path_speed=.42, pos_x=-3, height=1.8, delay=.95, wave=.45, wave_freq=2, size=1.1, erosion=0),
          L("Brasas", "Estela ardiente.", "Punto de luz", c=("#fff0b0", "#ff7a1a", "#c0200a"), base=dict(UNA, amount=140, lifetime=2, explosiveness=.1, speed=4, speed_random=.7), delay=1, pos_x=-2.8, height=1.8, shape="Esfera", radius=.6, direction="Adelante", spread=22, turbulence=1, size=.08, size_end=0, emission_power=3.5),
          L("Lenguas de fuego", "Envuelven la salida.", "Llama desgarrada", base=dict(UNA, amount=22, lifetime=.9, explosiveness=.15, speed=3.4), delay=1, pos_x=-2.8, height=1.8, shape="Superficie de esfera", radius=.8, direction="Adelante", spread=25, size=1, angle_random=.3, fade_in=.15, fade_out=.5, opacity=.7)])

P("Dragón guardián", DR, "Un dragón nada en círculos alrededor del personaje, sin descanso.", 8, [
    "Recorrido «Vuelo en círculo» con poca velocidad: lo grande se mueve despacio.",
    "La ondulación viaja de la cabeza a la cola y evita que parezca un anillo rígido.",
    "Un sello en el suelo y unas cintas suaves lo convierten en un estado, no en un ataque.",
], ["Dos guardianes: duplica la capa y gira la segunda 180° con otra paleta.", "Espectral: sube la erosión a 0.4."],
  dragon("Dragón", "Ronda al personaje.", JADE, base=SIEMPRE, path="Vuelo en círculo", path_radius=2.5, path_length=.70, path_speed=.07, height=1.5, wave=.35, wave_freq=3, wave_speed=.3, size=.95),
  cinta("Corriente", "El aire que desplaza.", ("#c8fff4", "#46e0ff", "#1a7ac0"), path="Vuelo en círculo", path_radius=2.5, tilt=0, path_speed=.07, size=.9, wave=.7, opacity=.35),
  L("Sello", "Territorio protegido.", "Sello lunar", c=("#c8fff4", "#46e0ff", "#1a7ac0"), base=dict(LUZ, lifetime=5), render="Suelo", height=.02, size=6, spin=8),
  L("Motas", "Ascienden.", "Punto de luz", c=("#ffffff", "#8af8ff", "#1a9ac0"), amount=50, lifetime=3, shape="Disco", radius=2, direction="Arriba", speed=.5, spread=15, turbulence=.3, size=.06, size_end=0, fade_in=.2, emission_power=3),
  suelo(5.4, "#2ac0e0", .7),
  view=(5, 9, 1.5, 14, 15))

combo("Ascenso del dragón", "Un dragón dorado sube en espiral alrededor del personaje y estalla en escamas de luz.", [
    "Recorrido «Espiral»: envuelve al personaje y dirige la mirada hacia arriba.",
    "Las cintas suben con él un poco adelantadas: anuncian por dónde va a pasar.",
    "Se deshace con erosión en el punto más alto y sus escamas caen como lluvia.",
], ["Úsalo como mejora de estado: quita el estallido y deja la subida."],
      [(2.55, golpe("Escamas de luz", [
          L("Flor celeste", "Se deshace en energía.", texture="flor_fuego", blend="Aditiva", c=ORO, base=dict(UNA, lifetime=.8), height=4, size=6, size_start=.1, size_ease=5, erosion=1, dispersion=0.32, fade_out=.3),
          L("Escamas", "Llueven despacio.", "Polígono roto", c=ORO, base=dict(GOLPE, drag=2), amount=110, lifetime=2.2, shape="Esfera", radius=.8, height=4, spread=180, speed=5, gravity=1.2, turbulence=.4, size=.2, size_random=.6, angle_random=1, spin=180, fade_out=.4), refraccion(8, .6, 4)], 0, .6, .1, 0, .7), {})],
      (1.75, 9.2, 2.3, 4, 16), cat=DR, duration=4.6, extra=[
          dragon("Dragón dorado", "Sube y se deshace.", ("#b87a1e", "#ffd870", "#fff6e0"), base=dict(UNA, lifetime=2.9), path="Espiral", path_radius=1.5, path_length=.62, path_speed=.40, height=.2, wave=.15, size=1, erosion=0, fade_out=.25),
          cinta("Lazos que anuncian", "Suben por delante.", ORO, base=dict(UNA, amount=2, lifetime=2.6), path="Espiral", path_radius=1.55, path_length=.45, path_speed=.52, tilt=0, height=.1, size=.5, wave=.8, opacity=.8, dispersion=0.14, fade_out=.3),
          L("Sello", "Punto de partida.", "Sello de ocho puntas", c=ORO, base=dict(UNA, lifetime=3, fade_in=.05), render="Suelo", height=.02, size=4.2, size_start=.1, size_ease=5, spin=30, fade_out=.3),
          L("Motas", "Corriente ascendente.", "Punto de luz", c=ORO, base=dict(UNA, amount=90, lifetime=2, explosiveness=.2, speed=2.2), shape="Anillo", radius=1.3, direction="Arriba", spread=8, orbit=.3, size=.06, size_end=0, fade_in=.15, emission_power=3)])

combo("Danza de cintas", "Tres giros de vara dibujan cintas de luz fría y líneas doradas, y se cierran en un anillo. Estudia los ataques básicos de Jinhsi.", [
    "Cada giro mezcla una cinta ancha y translúcida con una línea dorada muy fina.",
    "Las cintas no son planas: se pliegan, y eso las hace parecer seda.",
    "Cambia el plano de cada giro. Nunca dos seguidos en la misma dirección.",
], ["Rosa y rojo para otra variante.", "Añade «Dragón guardián» debajo con «Combinar con otro efecto…»."],
      [(.12 + .42 * k, golpe("Giro", [
          cinta("Seda", "Cinta ancha y suave.", ("#e8fffa", "#7ae8e0", "#3aa0d0"), base=dict(UNA, lifetime=.85), path_radius=1.05 + .12 * k, path_length=.72, path_speed=1.5 * (-1) ** k, tilt=t, yaw=y, roll=r, size=.75, wave=.7, height=1.25, wave_speed=1, fade_out=.5, emission_power=1.6),
          cinta("Hilo dorado", "Fino y brillante.", ("#ffffff", "#ffe08a", "#ffb03a"), base=dict(UNA, lifetime=.75), path_radius=1.35 + .12 * k, path_length=.8, path_speed=1.6 * (-1) ** k, tilt=t, yaw=y, roll=r, size=.09, wave=.5, height=1.25, fade_out=.5, emission_power=3.5),
          L("Brillo", "Punta de la vara.", "Destello de golpe", c=ORO, base=dict(UNA, lifetime=.2), pos_x=1, height=1.25, size=1.6, fade_out=.7), chispas(ORO, 14, 6, 1.25)], .12, .14 + .05 * k, .03), {}) for k, (t, y, r) in enumerate(((8, 0, 0), (38, 60, 10), (-30, -40, -12)))]
      + [(1.6, golpe("Anillo", [
          cinta("Anillo de seda", "Se expande en horizontal.", ("#e8fffa", "#7ae8e0", "#3aa0d0"), base=dict(UNA, lifetime=1.1), path_radius=2, path_speed=.5, tilt=0, size=1.1, size_start=.2, size_ease=4, wave=1, height=.9, fade_out=.55, emission_power=1.7, dispersion=0.18),
          L("Onda", "Alcance.", "Onda de choque", c=CELESTE, base=dict(UNA, lifetime=.7), render="Suelo", height=.04, size=6.5, size_start=.1, size_ease=4, fade_out=.7), refraccion(6, .5, 1), chispas(ORO, 50, 10, 1.1, spread=180)], 0, .6, .12, 0, .6), {})],
      (.78, 5.6, 1.2, 14, 18), cat=DR)

P("Orbe de hilos", DR, "Esfera de cintas entrelazadas que giran alrededor de un núcleo.", 6, [
    "Cuatro cintas con distinta inclinación encierran un volumen sin usar ninguna esfera.",
    "Cada una gira a su ritmo: el dibujo nunca se repite.",
    "Un puñado de cubos dentro da un punto de enfoque sólido.",
], ["Proyectil: redúcelo a un tercio y combínalo con una estela.", "Núcleo rojo: a punto de explotar."],
  *[cinta(f"Órbita {k + 1}", "Aro de hilos.", c, path_radius=.95 + .06 * k, tilt=t, yaw=y, size=.42, wave=.6, wave_freq=2, path_speed=s, height=1.4) for k, (t, y, s, c) in enumerate(((0, 0, .12, HILO), (60, 30, -.10, ("#e0d0ff", "#8a6aff", "#4a2ad0")), (90, 100, .09, HILO), (45, 200, -.14, ("#c8fff4", "#46e0ff", "#1a7ac0"))))],
  L("Cubos del núcleo", "Foco sólido.", texture="pixel", c=("#e8f4ff", "#8ac4ff", "#1a2a7a"), base=dict(SIEMPRE, amount=16, radius=.2), render="Cubo", shape="Superficie de esfera", height=1.4, size=.15, orbit=.15, angle_random=1, spin=40),
  L("Núcleo", "Luz interior.", "Resplandor frío", c=HILO, base=dict(LUZ, lifetime=1.5), height=1.4, size=2.2, flicker=.15, emission_power=2.4),
  L("Píxeles", "Escapan.", texture="pixel", blend="Aditiva", c=("#ffffff", "#8ad4ff", "#3a6aff"), amount=24, lifetime=2, shape="Superficie de esfera", radius=.9, height=1.4, direction="Hacia fuera", speed=.4, size=.05, fade_in=.2, fade_out=.4, emission_power=3),
  suelo(4, "#4a8aff", .8),
  view=(4, 4.4, 1.35, 12, 20))

combo("Jaula de cubos", "Tres cadenas atrapan al objetivo, se cierran y lo comprimen hasta reventar.", [
    "Las cadenas aparecen eslabón a eslabón gracias al crecimiento desde cero.",
    "Tres planos distintos forman una jaula sin necesidad de dibujar una esfera.",
    "Todo se contrae justo antes de estallar: comprimir es prometer.",
], ["Hielo: colores azules y remate con «Rosa de escarcha»."],
      [(.15, golpe("Encerrar", [L("Pulso", "La jaula se activa.", "Anillo limpio", c=("#ffffff", "#c08aff", "#5a1aff"), base=dict(UNA, lifetime=.5), height=1.3, size=4, size_start=.1, size_ease=4, fade_out=.7), refraccion(5, .4, 1.3)], 0, .2, .02), {}),
       (2.2, golpe("Compresión", [
          L("Flor violeta", "Energía liberada.", texture="flor_fuego", blend="Aditiva", c=("#ffffff", "#b070ff", "#4a1ae0"), base=dict(UNA, lifetime=.7), height=1.3, size=6, size_start=.08, size_ease=5, erosion=1, dispersion=0.36, fade_out=.3),
          L("Cubos rotos", "Salen disparados y rebotan.", texture="pixel", c=("#f0e0ff", "#a86aff", "#2a0a5a"), base=dict(GOLPE, drag=.5, size_end=.6), render="Cubo", amount=80, lifetime=1.9, lifetime_random=.4, shape="Esfera", radius=.3, height=1.3, spread=180, speed=8, speed_random=.7, gravity=9, size=.17, size_random=.6, angle_random=1, spin=300, collision="Rebota", fade_out=.2),
          refraccion(8, .6, 1.3, power=2.2)] + remate(("#ffffff", "#b070ff", "#4a1ae0"), 5.4, 1, .18, height=1.3, shards=False)["layers"][:3], 0, 1, .18, .6, .9), {})],
      (1.3, 5.8, 1.3, 12, 22), cat=DR, extra=[
          *[cadena(f"Cadena {k + 1}", "Plano propio y sentido contrario al de la anterior.", ("#f0e0ff", "#a86aff", "#2a0a5a"), n=40, base=dict(UNA, lifetime=2.05 - .12 * k), delay=.15 + .12 * k, path="Círculo", path_radius=1.35, path_speed=.35 * (-1) ** k, path_twist=2, size=.13, size_start=0, size_ease=5, size_end=.7, tilt=t, yaw=y, height=1.3, fade_out=.04) for k, (t, y) in enumerate(((12, 0), (72, 40), (72, 160)))],
          L("Descargas", "Unen las cadenas.", "Descarga ramificada", c=("#ffffff", "#c08aff", "#5a1aff"), base=dict(UNA, amount=22, lifetime=.25, explosiveness=0), delay=.4, shape="Superficie de esfera", radius=1, height=1.3, size=1, angle_random=1),
          L("Luz atrapada", "Se concentra.", "Resplandor frío", c=("#ffffff", "#c08aff", "#5a1aff"), base=dict(UNA, lifetime=2.1, fade_in=.2), height=1.3, size=3.4, size_end=.3, size_ease=.5, fade_out=.03)])
