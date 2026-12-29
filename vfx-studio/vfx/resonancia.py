"""Resonancia y definitivas: el lenguaje visual de Wuthering Waves, con diseños propios.

Recursos que lo definen: sellos en varias alturas, bandas verticales con un toque
irisado, estelas dobles (una ancha y otra fina), cruces que se contraen, refracción
y un fotograma de impacto antes del golpe grande.
"""
from .combos import CARMESI, CELESTE, DORADO, VIOLETA, carga, chispas, combo, crater, estocada, golpe, poligonos, remate, tajo
from .estilos import BLANCO, humo_toon, refraccion
from .model import CATEGORIES
from .prefabs import GOLPE, LUZ, UNA, L, P, suelo

RE = CATEGORIES[15]
ALBA = ("#ffffff", "#ffe6a0", "#7ab8ff")
FENIX = ("#fff0c0", "#ff6a2a", "#c0142a")
CAMELIA = ("#ffd8dc", "#e0203a", "#5a0418")
JADE = ("#f0fff8", "#4affb8", "#0a9a80")
CRISTAL = ("#ffffff", "#b8e4ff", "#8a9aff")
MAREA = ("#ffffff", "#6ad0ff", "#3a4aff")
IRIS = ("#8af0ff", "#ffffff", "#ff9ae0")


def sello_alto(pal, delay, life, size=4.2, y=.03, textures=("sello_octogono", "sello_estrella", "circulo_magico"), gap=.35):
    """Sello en tres alturas con giros opuestos y bandas verticales de luz."""
    out = [L(f"Sello, nivel {k + 1}", "Cada anillo flota a una altura: da profundidad que un dibujo plano no tiene.", texture=t, blend="Aditiva", c=pal, base=dict(UNA, lifetime=life, fade_in=.05), delay=delay + .07 * k, render="Suelo", height=y + gap * k,
              size=size * (1, .74, .5)[k], size_start=.15, size_ease=6, spin=(24, -36, 60)[k], fade_out=.2, emission_power=2.4) for k, t in enumerate(textures)]
    out.append(L("Bandas verticales", "Placas de luz irisada que suben por el borde del sello.", "Columna de luz", c=IRIS, base=dict(UNA, lifetime=life, fade_in=.1), delay=delay + .05, render="Cilindro", size=size * .86, aspect=.34, tile_x=5, scroll_y=.9, soft_ends=.5, fade_out=.3,
                 opacity=.45, emission_power=1.6))
    return out


def doble(pal, fina, name, roll, size=3.4, **v):
    """Tajo con dos estelas: ancha de un color, fina de otro."""
    g = tajo(pal, name, roll=roll, size=size, **v)
    ancho = g["layers"][0] if g["layers"][0]["name"] == "Cuerpo del tajo" else g["layers"][1]
    g["layers"].insert(0, dict(ancho, name="Estela fina", note="Segundo color, más fino y por fuera: firma del estilo.", thickness=.14, size=min(20, ancho["size"] * 1.16), color=fina[0], color_mid=fina[1], color_end=fina[2], sweep=.42, emission_power=3))
    return g


combo("Dragón del alba", "Un dragón de luz asciende en espiral y cae convertido en columna solar. Estudia la definitiva de Jinhsi en Wuthering Waves.", [
    "Un sello en tres alturas prepara el escenario: nada es plano.",
    "El dragón es una silueta que sube, y dos estelas que giran a su alrededor le dan cuerpo.",
    "Arriba del todo hay un instante vacío. Después, la columna cae de golpe.",
    "Oro y celeste desaturados con un toque irisado: elegante, nunca chillón.",
], ["Violeta y negro para un dragón enemigo.", "Coloca al personaje en el centro del sello."],
      [(2.05, golpe("Caída solar", [
          L("Columna solar", "Todo el cielo cae.", "Columna de luz", c=ALBA, base=dict(UNA, lifetime=1.1), render="Cilindro", size=3.2, size_end=.05, size_ease=.6, aspect=3, tile_x=3, scroll_y=-4, fade_out=.3, emission_power=2.6),
          L("Núcleo", "Más fino y blanco.", "Columna de luz", c=BLANCO, base=dict(UNA, lifetime=.9), render="Cilindro", size=1.4, size_end=.05, size_ease=.6, aspect=6.5, tile_x=2, scroll_y=-6, fade_out=.3, emission_power=3), refraccion(9, .7, 1),
          L("Escamas de luz", "Restos del dragón.", "Polígono roto", c=ALBA, base=dict(GOLPE, drag=2), amount=70, lifetime=1.9, shape="Anillo", radius=.8, height=.5, spread=70, speed=5, gravity=-1, size=.24, angle_random=1, spin=160, fade_out=.5)] + remate(ALBA, 7.5, 1, .22, shards=False)["layers"], 0, 1, .22, .85), {})],
      (1.55, 9.5, 2.6, 10, 26), cat=RE, extra=sello_alto(ALBA, 0, 3.4, 5) + [
          L("Dragón", "Sube serpenteando.", "Espectro de dragón", c=ALBA, base=dict(UNA, lifetime=1.35, fade_in=.15, speed=1.6), delay=.5, direction="Arriba", spread=0, height=1.6, size=3, size_start=.4, size_ease=2.5, distortion=.12, fade_out=.25),
          L("Estelas en espiral", "Cuerpo del dragón.", "Resplandor cálido", c=ALBA, base=dict(UNA, amount=6, lifetime=1.5, explosiveness=.75, speed=2.9), delay=.45, shape="Anillo", radius=1.25, height=.1, direction="Arriba", spread=0, orbit=.9, render="Estela", stretch=.4, size=.2, opacity=1, emission_power=2.8, fade_in=.1, fade_out=.25),
          L("Motas", "Luz que asciende.", "Punto de luz", c=ALBA, base=dict(UNA, amount=70, lifetime=2, explosiveness=.3, speed=1.8), delay=.2, shape="Disco", radius=2.2, direction="Arriba", spread=10, size=.07, size_end=0, fade_in=.2, emission_power=3.5)])

combo("Plumas del fénix", "Cuatro tajos en llamas dejan plumas suspendidas que se clavan a la vez; un fénix cierra el combo. Estudia el estilo de Changli.", [
    "Cada tajo lleva dos estelas: una ancha roja y otra fina dorada.",
    "Las plumas quedan flotando: es una promesa de daño que el jugador espera cobrar.",
    "El fénix abre las alas en el remate y se eleva mientras se deshace.",
], ["Plumas azules y hielo: otro personaje con la misma estructura."],
      [(.2 + t, doble(FENIX, DORADO, "Tajo de pluma", r, 3.2 + .15 * k, shake=.14 + .04 * k, stop=.03, n=16), dict(yaw=y)) for k, (t, r, y) in enumerate(((0, -35, 0), (.22, 150, 15), (.42, 20, -15), (.68, -160, 0)))]
      + [(1.35, golpe("Clavar plumas", [L("Plumas que se clavan", "Convergen en el enemigo.", "Pluma blanca", c=FENIX, base=dict(UNA, amount=16, lifetime=.24, lifetime_random=0), blend="Aditiva", shape="Superficie de esfera", radius=2.3, height=1.4, direction="Hacia dentro", spread=0, speed=9, render="Estirada", size=.4, aspect=2.4, stretch=.03, emission_power=3),
                                        chispas(FENIX, 40, 8, 1.3, .2, spread=180)], .2, .4, .08), {}),
         (1.75, golpe("Fénix", [
             L("Ave de fuego", "Abre las alas.", "Espectro de fénix", c=FENIX, base=dict(UNA, lifetime=1.3, speed=1.3), direction="Arriba", spread=0, height=1.9, size=4.6, size_start=.25, size_ease=5, distortion=.18, erosion=.9, erosion_soft=.25, fade_out=.3, emission_power=2.6),
             L("Llamarada", "Fuego que sostiene el vuelo.", "Bola de fuego real", base=dict(GOLPE, size_end=1.3, drag=4), amount=9, lifetime=.8, shape="Anillo", radius=.5, height=.6, speed=3, size=1.8, angle_random=1, fade_out=.4), refraccion(7, .6, 1.4),
             L("Plumas al aire", "Caen despacio.", "Pluma blanca", c=FENIX, blend="Aditiva", base=dict(GOLPE, drag=3, size_end=.8), amount=26, lifetime=2, shape="Esfera", radius=.6, height=1.6, spread=180, speed=5, gravity=.7, turbulence=.6, size=.3, angle_random=1, spin=70, fade_out=.4, emission_power=2)] + remate(FENIX, 6, 1, .2, shards=False)["layers"], 0, 1, .2, .7), {})],
      (2.05, 7.4, 1.7, 9, 24), cat=RE, extra=[
          L("Plumas suspendidas", "Marcan el daño pendiente.", "Pluma blanca", c=FENIX, blend="Aditiva", base=dict(UNA, amount=14, lifetime=1.15, explosiveness=.35, size_random=.2), delay=.25, shape="Anillo", radius=1.7, shape_height=1.5, height=.7, orbit=.08, size=.42, angle_random=.2, fade_in=.15, fade_out=.1, emission_power=2.6),
          L("Luz cálida", "Tiñe el suelo.", "Resplandor cálido", c=FENIX, base=dict(UNA, lifetime=2.9, fade_in=.1), render="Suelo", height=.03, size=5.5, opacity=.35, fade_out=.3)])

combo("Camelia escarlata", "Brotes y enredaderas rojas azotan en círculo hasta que una flor gigante se cierra sobre el enemigo. Estudia el estilo de Camellya.", [
    "Los latigazos son arcos amplios y curvos, no cortes rectos: se sienten vivos.",
    "La flor crece bajo el enemigo durante todo el combo: la amenaza está a la vista.",
    "Rojo muy oscuro en las sombras y rosa pálido en el filo: contraste sin usar blanco puro.",
], ["Venenosa: verde y violeta."],
      [(.25 + .2 * k, tajo(CAMELIA, "Latigazo", roll=r, size=3.8 + .15 * k, arc=260, thick=.24, life=.46, x=-.5, shake=.12 + .03 * k, stop=.03, n=10, toon=.6), dict(yaw=y)) for k, (r, y) in enumerate(((12, 0), (-28, 70), (22, 150), (-15, -120), (35, -50)))]
      + [(1.75, golpe("La flor se cierra", [
          L("Pétalos gigantes", "Se cierran hacia el centro.", "Pétalo de cerezo", c=CAMELIA, base=dict(UNA, amount=22, lifetime=.5), shape="Anillo", radius=2.3, height=.9, direction="Hacia dentro", spread=0, speed=4.2, size=1.1, angle_random=1, spin=120, fade_out=.2, emission_power=1.6),
          L("Estallido de pétalos", "Consecuencia.", "Pétalo de cerezo", c=CAMELIA, base=dict(GOLPE, drag=2.4, size_end=.8), delay=.42, amount=90, lifetime=2, shape="Esfera", radius=.4, height=1.1, spread=180, speed=6, speed_random=.8, gravity=1, turbulence=.6, size=.24, size_random=.6, angle_random=1, spin=180, fade_out=.3)]
          + [dict(l, delay=l["delay"] + .42) for l in remate(CAMELIA, 5.6, .9, .2, shards=False)["layers"]], .42, .9, .2, .6), {})],
      (1.05, 7, 1.2, 24, 24), cat=RE, extra=[
          L("Flor del suelo", "Crece con cada golpe.", texture="sello_flor", blend="Aditiva", c=CAMELIA, base=dict(UNA, lifetime=2.3, fade_in=.1), render="Suelo", height=.04, size=5.2, size_start=.1, size_ease=1.4, spin=25, fade_out=.1, emission_power=2.4),
          L("Enredaderas", "Raíces.", texture="grieta", blend="Aditiva", c=CAMELIA, base=dict(UNA, lifetime=2.6), render="Suelo", height=.02, size=6.4, size_start=.05, size_ease=1.6, fade_out=.2, emission_power=1.3),
          L("Pétalos en el aire", "Ambiente.", "Pétalo de cerezo", c=CAMELIA, base=dict(UNA, amount=40, lifetime=2.2, explosiveness=.3), shape="Anillo", radius=1.8, shape_height=2, height=.2, orbit=.3, turbulence=.4, size=.16, angle_random=1, spin=120, fade_in=.2, fade_out=.3)])

combo("Dragón del vendaval", "Lanzadas verdes que terminan con un dragón de viento cruzando el campo. Estudia el estilo de Jiyan.", [
    "Lanza: estocadas largas y barridos amplios, siempre hacia delante.",
    "El dragón viaja en horizontal con estelas y anillos que marcan la velocidad.",
    "Trazos de viento planos para el aire, partículas suaves para la energía.",
], ["Repite el dragón tres veces con distinto giro para una fase especial."],
      [(.2, estocada(JADE, "Lanzada", .7, 7, 1.2, .16, .03, 1, 14), {}), (.4, estocada(JADE, "Lanzada", .7, 7, 1.45, .18, .03, 1, 14), dict(yaw=12)), (.62, doble(JADE, ALBA, "Barrido", 8, 4.4, arc=250, shake=.3, stop=.05, n=26), {}),
       (1.4, golpe("Dragón de viento", [
           L("Dragón", "Cruza el campo.", "Espectro de dragón", c=JADE, base=dict(UNA, lifetime=.9, speed=8, fade_in=.05), direction="Adelante", spread=0, pos_x=-3.4, height=1.5, angle=-90, size=3.6, distortion=.12, fade_out=.3),
           L("Estelas", "Cuerpo del dragón.", "Resplandor frío", c=JADE, base=dict(UNA, amount=12, lifetime=.9, speed=8.5, speed_random=.1, explosiveness=.8), shape="Superficie de esfera", radius=1, direction="Adelante", spread=0, pos_x=-4.6, height=1.5, orbit=.35, render="Estela", stretch=.3, size=.16, opacity=1, emission_power=2.4, fade_out=.3),
           *[L(f"Anillo de viento {k + 1}", "Velocidad.", texture="remolino", blend="Aditiva", c=JADE, base=dict(UNA, lifetime=.6), delay=.08 * k, render="Suelo", tilt=90, pos_x=-2.6 + 1.5 * k, height=1.5, size=2.6 + .3 * k, size_start=.3, size_ease=3, spin=300, fade_out=.5) for k in range(4)],
           humo_toon(12, 1, ("#ffffff", "#c8fff0", "#7ad8c8"), .3, .4), refraccion(6, .5, 1.5, .3)] + [dict(l, delay=l["delay"] + .3) for l in remate(JADE, 5, .8, .14, shards=False)["layers"]], .3, .8, .14, .4), {})],
      (1.62, 7.4, 1.5, 10, 26), cat=RE, extra=[L("Viento a los pies", "El aire se despierta.", texture="remolino", blend="Aditiva", c=JADE, base=dict(UNA, lifetime=1.8), render="Suelo", height=.05, size=5.5, size_start=.5, spin=160, fade_in=.15, fade_out=.3, opacity=.55)])

combo("Disparo de diamante", "Tres balas de cristal y un tiro final que lo convierte todo en diamantes. Estudia el estilo de Carlotta.", [
    "Cada disparo es un haz fino que dura dos fotogramas y deja facetas flotando.",
    "Antes del tiro final aparece una mira que se cierra: precisión y elegancia.",
    "Los cristales se quedan congelados en el aire y después caen.",
], ["Mira roja para un francotirador enemigo."],
      [(.3 + .28 * k, golpe("Bala de cristal", [
          L("Haz", "Trazo instantáneo.", "Haz de láser", c=CRISTAL, base=dict(UNA, lifetime=.18), render="Cilindro", tilt=-90, pos_x=-4, height=1.3, size=.16, size_end=.05, aspect=25, fade_out=.6, emission_power=4),
          L("Fogonazo", "Boca del arma.", "Destello de golpe", c=CRISTAL, base=dict(UNA, lifetime=.14), pos_x=-3.6, height=1.3, size=1.5, fade_out=.6),
          L("Facetas", "Flotan.", "Fragmento de hielo", c=CRISTAL, base=dict(GOLPE, drag=6, size_end=.7), amount=16, lifetime=1.3, height=1.3, spread=70, direction="Adelante", speed=7, size=.26, size_random=.6, angle_random=1, spin=70, fade_out=.3, emission_power=2)], .01, .16, .03), dict(yaw=(0, 7, -7)[k])) for k in range(3)]
      + [(1.75, golpe("Tiro final", [
          L("Haz principal", "Línea pura.", "Haz de láser", c=CRISTAL, base=dict(UNA, lifetime=.5), render="Cilindro", tilt=-90, pos_x=-4.5, height=1.3, size=.6, size_end=.02, size_ease=.5, aspect=18, fade_out=.5, emission_power=4),
          L("Diamantes", "Quedan suspendidos.", "Bloque de hielo", c="#d8ecff", base=dict(GOLPE, drag=7, size_end=.9), render="Bloque", amount=34, lifetime=1.9, height=1.3, shape="Esfera", radius=.3, spread=180, speed=11, gravity=1.2, size=.32, size_random=.7, aspect=1.5, angle_random=1, spin=50, fade_out=.15),
          L("Cristal roto", "El aire se rompe.", "Espacio roto", c=CRISTAL, base=dict(UNA, lifetime=.7), render="Suelo", tilt=90, height=1.3, size=5, size_start=.3, size_ease=6, fade_out=.6), refraccion(7, .5, 1.3)] + remate(CRISTAL, 6, .9, .18, height=1.3, shards=False)["layers"], 0, .9, .2, .8), {})],
      (1.95, 7.4, 1.4, 8, 32), cat=RE, extra=[L("Mira", "Se cierra sobre el objetivo.", texture="constelacion", blend="Aditiva", c=CRISTAL, base=dict(UNA, lifetime=.75, fade_in=.15), delay=1, render="Suelo", tilt=90, pos_x=-.4, height=1.3, size=3.6, size_end=.3, size_ease=2, spin=90, fade_out=.05, emission_power=2.6)])

combo("Marea de estrellas", "Mariposas azules, un mar de estrellas en el suelo y una lluvia de luz que protege. Estudia el estilo de Shorekeeper.", [
    "Efecto de apoyo: formas redondas, movimiento lento y nada de sacudidas fuertes.",
    "El suelo se convierte en una ventana a la galaxia: usa «Mundo interior» en una capa «Suelo».",
    "Las mariposas orbitan y suben: la zona se siente viva mientras dura.",
], ["Verde y dorado para una zona de curación."],
      [(.6, golpe("Se abre la zona", [L("Anillo", "Límite de la zona.", "Anillo limpio", c=MAREA, base=dict(UNA, lifetime=1), render="Suelo", height=.05, size=6.4, size_start=.1, size_ease=4, fade_out=.6), refraccion(6, .7, .4)], 0, .15, 0), {}),
       (2.5, golpe("Pulso", [L("Pulso", "Efecto periódico.", "Onda de choque", c=MAREA, base=dict(UNA, lifetime=.9), render="Suelo", height=.05, size=6.4, size_start=.1, size_ease=3, fade_out=.6)], 0, .08, 0), {})],
      (1.9, 7.6, 1.1, 24, 20), cat=RE, duration=4.2, extra=[
          L("Mar de estrellas", "Ventana a otro cielo en el suelo.", "Ventana a la galaxia", base=dict(UNA, lifetime=3.4, fade_in=.06), delay=.55, render="Suelo", tilt=0, height=.02, size=5.8, size_start=.1, size_ease=5, fade_out=.12, distortion=.25, emission_power=2.4)] + sello_alto(MAREA, .5, 3.5, 5.4, .05, ("sello_luna", "constelacion", "sello_flor"), .22) + [
          L("Mariposas", "Orbitan y ascienden.", "Mariposa de luz", c=MAREA, base=dict(UNA, amount=22, lifetime=3, explosiveness=.4, speed=.45, size_random=.4), delay=.4, shape="Anillo", radius=1.7, shape_height=1.4, height=.4, direction="Arriba", orbit=.12, turbulence=.5, size=.36, fade_in=.15, fade_out=.25),
          L("Estrellas que suben", "Marea invertida.", "Estrella brillante", c=MAREA, base=dict(UNA, amount=60, lifetime=2, explosiveness=.1, speed=1.1), delay=.6, shape="Disco", radius=2.6, direction="Arriba", spread=8, size=.2, size_end=0, fade_in=.2, emission_power=3)])

combo("Lluvia de arcanos", "Una cruz se contrae, tres cartas de luz caen en triángulo y el sello estalla. Estudia la definitiva de Phoebe.", [
    "La cruz se encoge al cargarse: acumular energía es contraer.",
    "Las cartas caen en triángulo con trayectorias fijas, nunca al azar: se ve intencionado.",
    "Cada impacto lanza un destello alargado y una onda que dobla el aire.",
    "El sello tiene tres alturas y bandas verticales irisadas.",
], ["Cartas distintas: cambia la textura de la capa «Emblema»."],
      [(1.05 + d, golpe("Carta", [
          L("Carta", "Rectángulo luminoso que cae.", texture="forma_puerta", blend="Suave", c=ALBA, base=dict(UNA, lifetime=.9), render="Suelo", tilt=90, angle=-90, yaw=90, height=1.25, size=1.9, aspect=1.05, size_start=1.5, size_ease=8, erosion=1, erosion_soft=.2, opacity=.75, emission_power=1.6),
          L("Marco", "Borde fino.", "Borde de grieta", texture="borde_puerta", c=DORADO, base=dict(UNA, lifetime=1), render="Suelo", tilt=90, angle=-90, yaw=90, height=1.25, pos_z=.03, size=2, aspect=1.05, fade_out=.4),
          L("Emblema", "Dibujo de la carta.", texture=t, blend="Aditiva", c=MAREA, base=dict(UNA, lifetime=.95), render="Suelo", tilt=90, yaw=90, height=1.25, pos_z=.06, size=.9, spin=40, fade_out=.4, emission_power=3),
          L("Estela", "Caída.", "Columna de luz", c=ALBA, base=dict(UNA, lifetime=.5), render="Cilindro", size=.9, size_end=.05, aspect=6, tile_x=2, scroll_y=-4, fade_out=.4, opacity=.7),
          L("Destello alargado", "Contacto.", "Lente cinematográfica", c=ALBA, base=dict(UNA, lifetime=.3), height=.3, size=4, fade_out=.6), refraccion(3.4, .4, .4), chispas(DORADO, 18, 6, .1, direction="Arriba", spread=60)], 0, .32, .05), dict(x=x, z=z)) for d, x, z, t in ((0, .9, -1.3, "sello_luna"), (.16, .9, 1.3, "sello_sol"), (.4, -1.2, 0, "constelacion"))]
      + [(2.15, remate(ALBA, 7, 1, .2, "Juicio de los arcanos", shards=False, flash=.8), {})],
      (1.55, 8.6, 1.8, 14, 24), cat=RE, extra=[
          L("Cruz", "Se contrae mientras brilla más.", "Cruz de luz", c=ALBA, base=dict(UNA, lifetime=1, fade_in=.25), height=3.1, size=6, size_end=.2, size_ease=1.6, fade_out=.06)] + sello_alto(ALBA, .35, 2.4, 5.6))

combo("Esquiva perfecta", "El tiempo se detiene: imagen residual, aro dorado que se cierra y contraataque. Estudia las esquivas de Wuthering Waves.", [
    "Un aro que se contrae enseña la ventana exacta para actuar.",
    "La refracción grande y lenta hace sentir que el tiempo se dilata.",
    "El contraataque es brevísimo: la satisfacción viene del contraste.",
], ["Sincroniza la cámara lenta de tu juego con la señal «hit» de la esquiva."],
      [(.45, golpe("Momento exacto", [
          L("Destello", "Acierto.", "Destello de golpe", c=DORADO, base=dict(UNA, lifetime=.3), pos_x=-1.2, height=1.2, size=3.4, fade_out=.7), refraccion(8, 1.1, 1.2, power=2.2),
          L("Onda del tiempo", "El mundo se frena.", "Anillo limpio", c=("#ffffff", "#ffe8b0", "#8ac8ff"), base=dict(UNA, lifetime=1), height=1.2, size=9, size_start=.05, size_ease=2.5, fade_out=.7, opacity=.6)], 0, .1, .22), {}),
       (1.0, doble(DORADO, CELESTE, "Contraataque", -30, 4, arc=200, shake=.45, stop=.05, n=36), {}), (1.14, doble(DORADO, CELESTE, "Contraataque", 150, 4.3, arc=200, shake=.6, stop=.14, n=50, flash=.5), {})],
      (.38, 6.2, 1.2, 10, 24), cat=RE, extra=[
          L("Aro de aviso", "Se cierra hasta el momento justo.", "Anillo limpio", c=DORADO, base=dict(UNA, lifetime=.46, fade_in=.2), pos_x=-1.2, height=1.2, size=4.2, size_end=.22, size_ease=1, fade_out=.05, emission_power=3),
          L("Aro objetivo", "Tamaño que debe alcanzar.", "Anillo limpio", c=BLANCO, base=dict(UNA, lifetime=.46, fade_in=.2), pos_x=-1.2, height=1.2, size=.95, fade_out=.05, emission_power=2.4),
          L("Imagen residual", "Silueta que se queda atrás.", "Resplandor frío", c=CELESTE, base=dict(UNA, amount=9, lifetime=.5, speed=6, explosiveness=.9), delay=.4, shape="Caja", radius=.25, shape_height=1.5, pos_x=-1.2, height=.2, direction="Hacia fuera", spread=5, render="Estela", stretch=.2, size=.16, opacity=1, fade_out=.4)])

combo("Absorber el eco", "El enemigo se convierte en un eco dorado que gira y entra en tu mano. Estudia la recogida de ecos de Wuthering Waves.", [
    "Es una recompensa: colores cálidos, curvas y un final suave.",
    "El eco flota un momento para que lo admires antes de ir hacia ti.",
    "Todo converge en un punto y ese punto devuelve un destello.",
], ["Cambia el dibujo del eco por el emblema de cada enemigo."],
      [(1.7, golpe("Absorción", [L("Destello", "El eco es tuyo.", "Destello de golpe", c=DORADO, base=dict(UNA, lifetime=.5), height=1.3, size=3.6, fade_out=.7), L("Aro", "Confirmación.", "Anillo limpio", c=DORADO, base=dict(UNA, lifetime=.7), height=1.3, size=3.4, size_start=.1, size_ease=4, fade_out=.7),
                                  L("Polvo", "Queda flotando.", "Polvo de hadas", c=DORADO, base=dict(GOLPE, drag=3), amount=40, lifetime=1.3, height=1.3, spread=180, speed=3, size=.2, turbulence=.4)], 0, .15, .05), {})],
      (.95, 5.4, 1.3, 8), cat=RE, extra=[
          L("Eco", "Emblema dorado.", texture="sello_heptagono", blend="Aditiva", c=DORADO, base=dict(UNA, lifetime=1.7, fade_in=.15), height=1.3, size=1.7, size_end=.05, size_ease=.35, spin=90, fade_out=.05, emission_power=3),
          L("Halo", "Respira.", texture="halo_doble", blend="Aditiva", c=DORADO, base=dict(UNA, lifetime=1.7, fade_in=.15), height=1.3, size=2.6, size_end=.1, size_ease=.35, fade_out=.05, opacity=.7),
          L("Hebras", "Giran hacia el centro.", "Resplandor cálido", c=DORADO, base=dict(UNA, amount=14, lifetime=1.2, explosiveness=.3), delay=.2, shape="Superficie de esfera", radius=2, height=1.3, direction="Hacia dentro", spread=0, speed=1.5, orbit=.6, render="Estela", stretch=.35, size=.1, opacity=1, emission_power=3, fade_in=.2, fade_out=.1),
          L("Datos", "Restos del enemigo.", "Polígono roto", c=DORADO, base=dict(UNA, amount=50, lifetime=1.3, explosiveness=.4), delay=.1, shape="Superficie de esfera", radius=1.7, height=1.3, direction="Hacia dentro", spread=5, speed=1.1, orbit=.3, size=.18, angle_random=1, spin=120, fade_in=.2, fade_out=.1)])

combo("Luna de sangre", "Hoz carmesí: cinco medias lunas bajo una luna roja y un corte que divide el cielo.", [
    "La luna del fondo enmarca toda la escena y une los golpes.",
    "Medias lunas gruesas con filo claro: la forma de la hoz se repite en cada capa.",
    "El corte final cruza por delante de la luna y la parte en dos.",
], ["Luna azul con hielo.", "Añade «Mariposas carmesí» como ambiente."],
      [(.45 + t, doble(CARMESI, ("#ffffff", "#ffc0c8", "#ff5a6a"), "Media luna", r, 3.8 + .2 * k, arc=230, thick=.7, shake=.18 + .04 * k, stop=.04, n=18), dict(yaw=(0, 25, -25, 12, 0)[k])) for k, (t, r) in enumerate(((0, -48), (.25, 140), (.46, 12), (.66, -150), (.84, 75)))]
      + [(1.85, golpe("Partir la luna", [
          L("Línea", "Un solo trazo.", "Lente cinematográfica", c=CARMESI, base=dict(UNA, lifetime=.7), height=1.9, size=13, angle=-38, fade_out=.6, emission_power=5),
          L("Fragmentos de luna", "Se rompe.", "Polígono roto", c=CARMESI, base=dict(GOLPE, drag=1.6), amount=80, lifetime=1.6, shape="Disco", radius=1.4, height=2, spread=180, speed=4, gravity=1.6, size=.36, size_random=.7, angle_random=1, spin=180, fade_out=.3), refraccion(9, .6, 1.8)] + remate(CARMESI, 6.5, 1, .22, shards=False)["layers"], 0, 1, .22, .9), {})],
      (1.33, 8, 1.8, 8, 22), cat=RE, extra=[
          L("Luna roja", "Telón de fondo.", texture="disco", blend="Suave", c=("#ff9a90", "#d0303a", "#a01420"), base=dict(UNA, lifetime=1.88, fade_in=.15), pos_z=-3, height=2.4, size=5, fade_out=.02, opacity=.85),
          L("Halo de la luna", "Atmósfera.", "Resplandor cálido", c=CARMESI, base=dict(UNA, lifetime=2, fade_in=.15), pos_z=-3.1, height=2.4, size=9, fade_out=.1, opacity=.5)])
