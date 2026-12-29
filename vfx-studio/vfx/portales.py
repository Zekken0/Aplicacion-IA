"""Portales. La silueta es una textura; dentro se ve un panorama que se mueve con la cámara."""
from .combos import CELESTE, VIOLETA, chispas, combo, golpe
from .estilos import BLANCO, refraccion
from .model import CATEGORIES
from .prefabs import FIJA, GOLPE, LUZ, UNA, L, P, suelo
from .realistas import BUCLE, llama

PO = CATEGORIES[12]
AZUL, NARANJA = ("#ffffff", "#3aa8ff", "#0a4aff"), ("#ffffff", "#ff9a2a", "#ff4a0a")
FRENTE = 68         # giro de cámara para ver de cara un plano puesto en pie


def ventana(world, yaw=0, height=1.4, size=2.4, texture="disco", aspect=1.0, base=None, **v):
    d = dict(texture=texture, blend="Alfa", c="#ffffff", base=base or FIJA, render="Suelo", tilt=90, angle=-90, height=height, size=size, aspect=aspect, world=world, world_yaw=yaw, emission_power=1.15, distortion=.12)
    d.update(v)
    return L("Interior", "Ventana a otro mundo: cambia «Mundo interior» para llevarlo a donde quieras.", **d)


def aro(texture, size, c, height=1.4, aspect=1.0, base=None, name="Borde", note="Dibuja el contorno y separa los dos mundos.", **v):
    d = dict(texture=texture, c=c, base=base or dict(LUZ, lifetime=2), render="Suelo", tilt=90, angle=-90, height=height, size=size, aspect=aspect, emission_power=2.6, core=.5)
    d.update(v)
    return L(name, note, **d)


def orbitas(c, radius, height=1.4, n=60, **v):
    return L("Partículas del borde", "Recorren el contorno: mantienen vivo el portal.", "Punto de luz", c=c, **{**dict(amount=n, lifetime=1.4, shape="Anillo", radius=radius, height=height, tilt=90, direction="Hacia fuera", speed=.25, spread=60, orbit=.25, size=.09, size_end=0, emission_power=3.2), **v})


P("Portales gemelos", PO, "Un óvalo azul y otro naranja conectados: por cada uno se ve otro lugar. Estudia los de Portal.", 5, [
    "Dos capas «Interior» con el mismo mundo y distinto giro: parecen conectados.",
    "El borde es una sola textura ovalada con distorsión; el color identifica cada extremo.",
    "Chispas pequeñas que caen del borde le dan peso.",
], ["Cambia el mundo de uno de ellos para unir dos lugares distintos.", "En tu juego, coloca cada portal en su pared duplicando el efecto."],
  *[x for z, c, yaw, hexa in ((1.25, AZUL, 20, "#3aa8ff"), (-1.25, NARANJA, 150, "#ff8a1a")) for x in (
      ventana("Selva", yaw, 1.35, 1.45, "forma_ovalo", 1.75, pos_z=z),
      aro("borde_ovalo", 1.5, c, 1.35, 1.75, pos_z=z, distortion=.10),
      aro("borde_ovalo", 1.62, c, 1.35, 1.72, pos_z=z, distortion=.30, opacity=.6, name="Llama del borde", note="Segunda copia más deformada: el contorno parece plasma."),
      L("Chispas", "Gotean del borde.", "Punto de luz", c=c, amount=16, lifetime=1, shape="Anillo", radius=.72, height=1.35, pos_z=z, tilt=90, speed=.5, spread=90, gravity=1.2, size=.05, size_end=0, emission_power=3.5),
      suelo(2.6, hexa, .9, pos_z=z))],
  view=(3, 5.4, 1.35, 3, FRENTE))

P("Círculo de chispas", PO, "Aro de fuego giratorio que abre un paso a la montaña. Estudia los portales de hechicero de Marvel.", 5, [
    "El aro son cientos de chispas estiradas que nacen en anillo y salen en tangente.",
    "El giro orbital alto y la gravedad crean la lluvia de centellas.",
    "El interior no necesita borde propio: las chispas lo recortan.",
], ["Ábrelo poco a poco: usa ráfaga y haz crecer el interior.", "Verde: portal de tiempo."],
  ventana("Bosque nevado", 60, 1.5, 2.55),
  aro("anillo", 3.25, ("#fff4c0", "#ffa020", "#ff5a0a"), 1.5, distortion=.18, emission_power=3, name="Aro incandescente"),
  L("Chispas del aro", "Giran con el aro y salen despedidas.", "Chispa incandescente", c=("#fff6d0", "#ffb030", "#ff5a0a"), render="Estirada", amount=340, lifetime=.75, lifetime_random=.6, shape="Anillo", radius=1.3, height=1.5, tilt=90, direction="Hacia fuera", spread=35, speed=1.3, speed_random=.8, orbit=.75,
    size=.035, stretch=.05, size_end=.2),
  L("Centellas que caen", "Peso y escala.", "Chispa incandescente", c=("#fff6d0", "#ffa020", "#e04a08"), render="Estirada", amount=110, lifetime=1.3, lifetime_random=.5, shape="Anillo", radius=1.32, height=1.5, tilt=90, yaw=0, speed=1.4, spread=180, gravity=0, turbulence=.4, size=.03, stretch=.06, size_end=0),
  L("Estelas", "Trazos largos que cierran el círculo.", "Resplandor cálido", c=("#fff6d0", "#ffa020", "#ff5a0a"), amount=7, lifetime=1.4, shape="Anillo", radius=1.3, height=1.5, tilt=90, speed=0, orbit=1.1, render="Estela", stretch=.4, size=.12, opacity=1, emission_power=3, fade_in=.15, fade_out=.2),
  suelo(4.2, "#ff8a1a", 1, flicker=.25),
  view=(3, 5.2, 1.45, 3, FRENTE))

P("Puerta de obsidiana", PO, "Marco de piedra oscura con remolinos violetas cuadriculados. Estudia el portal del Nether de Minecraft.", 6, [
    "El marco son bloques de roca oscura colocados uno a uno.",
    "La superficie usa una textura de píxeles que se desplaza y se tiñe de violeta.",
    "Partículas cuadradas que entran flotando completan el lenguaje de cubos.",
], ["Quita la superficie y pon un mundo interior.", "Marco de hielo: superficie «Hielo»."],
  ventana("Infierno", 30, 1.55, 1.9, "forma_puerta", 1.35, emission_power=.8),
  *[L("Velo violeta" if k == 0 else "Segundo velo", "Textura de píxeles que se desplaza." if k == 0 else "Otra velocidad: da profundidad.", texture="bloques", c=("#d8a0ff", "#8a2aff", "#5a10d0"), base=FIJA, render="Suelo", tilt=90, angle=-90, height=1.55, pos_x=.03 * (k + 1), size=1.42, aspect=1.52,
      tile_x=2, tile_y=3, scroll_y=(.12, -.07)[k], scroll_x=(.03, .05)[k], distortion=.10, emission_power=1.3, opacity=(.62, .4)[k]) for k in range(2)],
  *[L(f"Obsidiana {i + 1}", "Pieza del marco.", "Bloque de roca", c="#3a2c52", base=FIJA, render="Bloque", surface="Roca oscura", pos_z=z, height=y, size=.5, aspect=1, angle_random=0, emission_power=1.1) for i, (y, z) in enumerate([(y * .47 + .24, z) for y in range(6) for z in (-.95, .95)] + [(y, z * .47) for y in (.24, 2.85) for z in (-1, 0, 1)])],
  L("Motas cuadradas", "Atraídas por el portal.", "Bits digitales", c=("#f0d0ff", "#a03aff", "#5a10d0"), amount=46, lifetime=2, shape="Esfera", radius=1.7, height=1.5, direction="Hacia dentro", spread=10, speed=.8, size=.13, size_end=.3, fade_in=.3),
  suelo(3.6, "#8a2aff", 1),
  view=(4, 5.4, 1.5, 6, FRENTE - 14))

combo("Horizonte de sucesos", "Anillo antiguo que se enciende: el agua estalla hacia fuera y se calma. Estudia el portal de Stargate.", [
    "El anillo gira y se ilumina: la anticipación dura más de un segundo.",
    "El estallido es un cilindro de agua que crece hacia delante y se retrae.",
    "Después queda una superficie líquida ondulante, tranquila y azul.",
], ["Quita el agua y pon «Mundo interior: Galaxia» para ver el destino."],
      [(1.35, golpe("Estallido de agua", [
          L("Surtidor", "Cono de agua que avanza y vuelve.", texture="causticas", c=BLANCO, base=dict(UNA, lifetime=.9), render="Cilindro", tilt=-90, pos_x=0, height=1.6, size=2.0, size_end=.7, aspect=1.1, taper=.35, tile_x=3, scroll_y=2.5, soft_ends=.6, fade_out=.6, emission_power=2, distortion=.5),
          L("Espuma", "Salpicaduras.", "Nube densa", c=("#ffffff", "#c8e8ff", "#7ab8f0"), base=dict(GOLPE, direction="Adelante", spread=30, size_end=1.6), amount=18, lifetime=.9, shape="Disco", radius=.4, height=1.6, speed=5, size=.9, angle_random=1, fade_out=.7, opacity=.6),
          L("Destello", "Se abre el paso.", "Destello de golpe", c=CELESTE, base=dict(UNA, lifetime=.3), height=1.6, size=6, fade_out=.8), refraccion(5, .6, 1.6)], 0, .7, .1), {})],
      (2.6, 6, 1.6, 5, FRENTE - 8), cat=PO,
      extra=[L("Anillo de piedra", "Marco antiguo.", "Bloque de roca", c="#5a6478", base=dict(UNA, amount=34, lifetime=5), render="Bloque", surface="Roca oscura", shape="Anillo", radius=1.55, height=1.6, tilt=90, size=.5, size_random=.15, angle_random=1, fade_out=.06),
             L("Símbolos", "Se encienden al girar.", "Runas flotantes", c=("#fff0c0", "#ff9a2a", "#ff5a0a"), base=dict(UNA, amount=15, lifetime=4.8, explosiveness=.8), shape="Anillo", radius=1.55, pos_x=.3, height=1.6, tilt=90, orbit=.05, size=.3, fade_in=.05, fade_out=.1, emission_power=3),
             L("Superficie", "Agua vertical.", "Horizonte de sucesos", c=("#e8f8ff", "#5ab8ff", "#2a6aff"), base=dict(UNA, lifetime=3.6, fade_in=.03), delay=1.38, texture="disco", tile_x=1, tile_y=1, scroll_x=0, scroll_y=0, render="Suelo", tilt=90, angle=-90, height=1.6, size=2.9, opacity=.55, emission_power=.9, fade_out=.08),
             L("Ondas", "Reflejos en movimiento.", "Horizonte de sucesos", base=dict(UNA, amount=3, lifetime=3.6, explosiveness=.97, fade_in=.05), delay=1.38, render="Cilindro", tilt=-90, height=1.6, pos_x=-.03, size=2.75, aspect=.05, taper=0, tile_x=2, scroll_x=.1, scroll_y=.2, fade_out=.1, emission_power=2)])

P("Portal azul del aventurero", PO, "Óvalo de energía con runas que te devuelve a casa. Estudia el portal de ciudad de Diablo.", 5, [
    "Un óvalo oscuro detrás, nebulosa azul en medio y un borde nítido delante.",
    "La energía sube como una llama: usa el degradado por calor.",
    "Un sello en el suelo lo ancla al escenario.",
], ["Rojo: portal a la guarida del jefe.", "Muéstralo a medio abrir bajando el tamaño a la mitad."],
  ventana("Noche estrellada", 130, 1.45, 1.6, "forma_ovalo", 1.75, distortion=.35, emission_power=.9, c="#8ac0ff"),
  L("Energía interior", "Gas que gira.", "Nebulosa", c=("#e8f8ff", "#2a8aff", "#0a1a9a"), base=dict(BUCLE, lifetime=2.6), render="Suelo", tilt=90, angle=-90, height=1.45, pos_x=.02, size=1.55, aspect=1.7, spin=0, opacity=.65),
  aro("borde_ovalo", 1.72, AZUL, 1.45, 1.75, distortion=.22),
  llama("Llamas del borde", "Suben por los lados.", "Fuego espectral", 1.5, 2, 1.55, opacity=.35, pos_x=-.05),
  L("Runas", "Orbitan despacio.", "Runas flotantes", c=AZUL, amount=9, lifetime=5, shape="Anillo", radius=1.35, height=1.45, tilt=90, orbit=.05, size=.22, fade_in=.2, fade_out=.2),
  L("Sello", "Ancla el portal.", "Sello lunar", c=AZUL, base=dict(LUZ, lifetime=5), render="Suelo", height=.02, size=2.6, spin=12),
  L("Motas", "Ascienden.", "Punto de luz", c=AZUL, amount=30, lifetime=2.2, shape="Disco", radius=.9, speed=.9, turbulence=.3, size=.06, size_end=0, emission_power=3.5),
  suelo(3.6, "#2a8aff", 1),
  view=(4, 5, 1.4, 6, FRENTE - 6))

P("Puerta del infierno", PO, "Arco de roca ardiente con lava al otro lado y calor que deforma el aire. Estudia los portales de Doom y Diablo.", 5, [
    "Un arco de bloques irregulares con superficie de lava.",
    "Dentro, el mundo «Infierno» con un poco de distorsión por el calor.",
    "Llamas en la base y brasas que salen hacia ti: el portal respira.",
], ["Haz salir enemigos por él con «Aviso mortal».", "Hielo eterno: mundo «Bosque nevado», superficie «Hielo»."],
  ventana("Infierno", 45, 1.55, 2.15, "forma_arco", 1.35, distortion=.30, emission_power=1.5),
  aro("borde_arco", 2.2, ("#fff0b0", "#ff6a1a", "#c0140a"), 1.55, 1.35, distortion=.12, emission_power=2.4),
  *[L(f"Roca del arco {i + 1}", "Pieza del marco.", "Bloque de roca", c="#4a3230", base=FIJA, render="Bloque", surface="Roca oscura", pos_z=z, height=y, size=s, aspect=1.25, angle=a, angle_random=.5, emission_power=1) for i, (y, z, s, a) in enumerate(
      [(.3 + .5 * k, q * 1.02, .62, 20 * k) for k in range(4) for q in (1, -1)] + [(2.25, .92, .6, 10), (2.25, -.92, .6, 50), (2.72, .55, .58, 90), (2.72, -.55, .58, 30), (2.92, 0, .7, 70)])],
  L("Llamas de la base", "El umbral arde.", "Llama desgarrada", amount=9, lifetime=1.4, shape="Caja", radius=.55, shape_height=.1, height=.3, pos_x=.15, size=.55, size_random=.3, aspect=1.5, speed=.2, fade_in=.2, fade_out=.4),
  *[llama("Antorcha lateral", "Marca los pilares.", "Llama viva", .7, 2, 2.75, pos_z=z) for z in (1.05, -1.05)],
  L("Brasas", "Salen hacia ti.", "Punto de luz", c=("#ffe8b0", "#ff6a1a", "#a0140a"), amount=70, lifetime=2.4, shape="Disco", radius=.8, height=1, direction="Adelante", spread=40, speed=1.4, gravity=-.4, turbulence=.8, size=.055, size_end=0, emission_power=4),
  suelo(5, "#ff4a14", 1.1, flicker=.25),
  view=(4, 6.2, 1.6, 4, FRENTE - 6))

combo("Grieta entre dimensiones", "El espacio se desgarra, deja ver una playa y se cierra de golpe. Estudia las grietas de Ratchet & Clank.", [
    "La silueta irregular dice «rotura», no «puerta».",
    "El mundo de dentro es luminoso y opuesto al de fuera: el contraste impresiona.",
    "Refracción en el borde: el aire se dobla alrededor.",
    "Se abre en un tercio de segundo y se cierra aún más rápido.",
], ["Cambia «Playa» por «Ciudad» o «Galaxia».", "Varias grietas: repite el golpe en otras posiciones."],
      [(.25, golpe("Desgarro", [
          L("Destello", "Se rasga el aire.", "Destello de golpe", c=VIOLETA, base=dict(UNA, lifetime=.22), height=1.5, size=5, fade_out=.7), refraccion(5.5, .5, 1.5, power=2.4), chispas(VIOLETA, 50, 9, 1.5, spread=180),
          L("Cristales", "Trozos de espacio.", "Polígono roto", c=VIOLETA, base=dict(GOLPE, drag=2), amount=36, lifetime=1.1, shape="Caja", radius=.3, shape_height=2, height=.5, speed=4, size=.26, angle_random=1, spin=240)], 0, .7, .1), {}),
       (3.3, golpe("Cierre", [L("Línea final", "La herida se cierra.", "Lente cinematográfica", c=VIOLETA, base=dict(UNA, lifetime=.25), height=1.5, size=5, angle=90, fade_out=.6), refraccion(4, .35, 1.5, power=2)], 0, .4, .05), {})],
      (1.6, 5, 1.5, 3, FRENTE), cat=PO,
      extra=[ventana("Playa", 95, 1.5, 2.6, "forma_grieta", 1.2, base=dict(UNA, lifetime=3.05), delay=.26, size_start=.05, size_ease=10, distortion=.08, emission_power=1.25, fade_out=.03),
             aro("borde_grieta", 2.6, VIOLETA, 1.5, 1.2, base=dict(UNA, lifetime=3.05), delay=.26, size_start=.05, size_ease=10, fade_out=.05, distortion=.05),
             aro("borde_grieta", 2.8, ("#ffffff", "#ff6ae0", "#5a1aff"), 1.5, 1.2, base=dict(UNA, lifetime=3.05), delay=.26, size_start=.05, size_ease=10, fade_out=.05, distortion=.4, opacity=.5, name="Aura del borde", note="Copia deformada: energía inestable."),
             L("Rayos", "Recorren la herida.", "Descarga ramificada", c=VIOLETA, base=dict(UNA, amount=16, lifetime=.35, explosiveness=0), delay=.4, shape="Caja", radius=.25, shape_height=2, height=.5, size=1.1, angle_random=1, emission_power=2.2)])

P("Muro de niebla dorada", PO, "Niebla que cierra el paso a la arena del jefe. Estudia las puertas de niebla de Dark Souls y Elden Ring.", 6, [
    "Una niebla espesa y vertical, sin ver el otro lado: genera respeto.",
    "Tres velos con distinta velocidad de desplazamiento.",
    "Las motas doradas caen despacio y dan escala.",
], ["Blanca: la clásica.", "Cuando el jefe muera, aplica erosión hasta 1 para disolverla."],
  *[L(f"Velo {k + 1}", "Capa de niebla que fluye.", "Columna de humo", c=[("#fff4d0", "#e0b860", "#a07828"), ("#ffe8b0", "#d0a048", "#8a6420"), ("#ffffff", "#f0d088", "#c09840")][k], base=dict(LUZ, lifetime=3 + k, flipbook=1), render="Suelo", tilt=90, angle=-90, height=1.6, pos_x=.12 * k, pos_z=(-.5, .5, 0)[k], size=2.6, aspect=1.35,
      opacity=(.9, .85, .6)[k], blend="Suave", emission_power=1.2) for k in range(3)],
  *[L("Velo lateral", "Cierra los lados.", "Columna de humo", c=("#ffe8b0", "#d0a048", "#8a6420"), base=dict(LUZ, lifetime=3.5, flipbook=1), render="Suelo", tilt=90, angle=-90, height=1.6, pos_x=.05, pos_z=z, size=2.4, aspect=1.4, opacity=.8, blend="Suave", emission_power=1.1) for z in (1.15, -1.15)],
  L("Fondo luminoso", "Une los velos.", texture="resplandor", blend="Suave", c=("#fff0c8", "#d8a850", "#a07828"), base=FIJA, render="Suelo", tilt=90, angle=-90, height=1.65, pos_x=-.1, size=4.6, aspect=1.0, distortion=.6, opacity=.8, spin=0),
  L("Motas", "Caen con calma.", "Punto de luz", c=("#fff8e0", "#ffd070", "#c08a28"), amount=70, lifetime=4, shape="Caja", radius=.25, shape_height=3.2, pos_x=.3, direction="Abajo", speed=.25, spread=40, turbulence=.6, size=.05, fade_in=.2, fade_out=.3, emission_power=3),
  *[L("Pilar", "Marco de la entrada.", "Bloque de roca", c="#8a8070", base=FIJA, render="Bloque", surface="Roca", pos_z=z, height=.35 + .62 * k, size=.95, aspect=1, angle=(0, 90, -90, 180, 40)[k], angle_random=.15) for z in (1.95, -1.95) for k in range(5)],
  suelo(5, "#e0b050", .8),
  view=(5, 6.6, 1.7, 4, FRENTE - 8))

P("Arco al bosque encantado", PO, "Arco de piedra con enredaderas de luz y un bosque brumoso detrás. Estudia los portales de World of Warcraft.", 6, [
    "El arco da la forma y el mundo de dentro cuenta el destino.",
    "Hojas y luciérnagas cruzan de un lado a otro: conectan los dos sitios.",
    "Un brillo verde suave en el borde, nunca más fuerte que el paisaje.",
], ["Otoño: hojas naranjas y mundo «Ruinas»."],
  ventana("Bosque brumoso", 25, 1.5, 2.1, "forma_arco", 1.35, emission_power=1.25, distortion=.05),
  aro("borde_arco", 2.15, ("#f0ffe0", "#7aff8a", "#1fa85a"), 1.5, 1.35, emission_power=1.7),
  *[L(f"Piedra {i + 1}", "Pieza del arco.", "Bloque de roca", c="#a8a898", base=FIJA, render="Bloque", surface="Roca", pos_z=z, height=y, size=.56, aspect=1.15, angle=a, angle_random=.35) for i, (y, z, a) in enumerate(
      [(.27 + .46 * k, q * .98, 30 * k) for k in range(4) for q in (1, -1)] + [(2.1, .9, 5), (2.1, -.9, 40), (2.55, .55, 80), (2.55, -.55, 20), (2.78, 0, 60)])],
  L("Hojas", "Cruzan el umbral.", "Hoja natural", amount=16, lifetime=3.4, shape="Caja", radius=.7, shape_height=1.8, height=.4, direction="Adelante", speed=.7, spread=25, turbulence=.8, size=.16, angle_random=1, spin=160, fade_in=.15, fade_out=.2),
  L("Luciérnagas", "Vida.", "Punto de luz", c=("#f8ffd8", "#a8ff6a", "#3ac85a"), amount=36, lifetime=3.4, shape="Esfera", radius=1.6, height=1.3, speed=.2, spread=180, turbulence=.8, size=.07, fade_in=.3, fade_out=.3, flicker=.5, emission_power=3.5),
  suelo(4.4, "#6aff8a", .7),
  view=(5, 5.8, 1.5, 4, FRENTE - 6))

P("Cuadro ondulante", PO, "Un cuadro cuya superficie es agua: detrás hay una cascada. Estudia los cuadros de Super Mario 64.", 5, [
    "La distorsión alta del interior hace que el paisaje ondule como un líquido.",
    "Anillos que nacen del centro cuentan que alguien acaba de cruzar.",
    "Un marco dorado convierte el portal en un objeto cotidiano.",
], ["Espejo: usa «Mar de nubes» y borde plateado."],
  ventana("Cascada", 10, 1.6, 2.3, "forma_puerta", 1.0, distortion=.55, emission_power=1.15),
  *[L("Ondas", "Se expanden por la superficie.", "Anillo limpio", c=("#ffffff", "#c8f0ff", "#7ac8ff"), amount=3, lifetime=2.4, lifetime_random=0, render="Suelo", tilt=90, height=1.6, pos_x=.02, speed=0, radius=0, size=1.1, size_random=0, size_start=0, fade_out=.8, opacity=.5, emission_power=1.2)],
  *[L("Marco", "Listón dorado.", "Bloque de roca", c="#e0a838", base=FIJA, render="Bloque", surface="Lisa", pos_z=z, height=y, size=.24, aspect=a, roll=ro, angle_random=0, emission_power=1.3) for y, z, a, ro in ((1.6, .66, 9, 0), (1.6, -.66, 9, 0), (2.62, 0, 6.2, 90), (.58, 0, 6.2, 90))],
  L("Destellos", "Magia discreta.", "Polvo de hadas", amount=14, lifetime=1.8, shape="Caja", radius=.7, shape_height=2, height=.6, pos_x=.15, speed=.1, size=.2, size_end=0, fade_in=.2),
  suelo(3, "#7ac8ff", .6),
  view=(4, 5, 1.6, 3, FRENTE))

P("Vórtice del caos", PO, "Remolino verde que gira sin fondo y arrastra todo. Estudia el Portal Oscuro de Warcraft.", 5, [
    "Cuatro espirales de tamaños distintos y giros crecientes hacia el centro.",
    "Un disco negro en el medio da la sensación de caída.",
    "Rocas flotantes atraídas alrededor: algo tan fuerte altera la gravedad.",
], ["Violeta o rojo: gira el tono desde Herramientas."],
  ventana("Dimensión oscura", 0, 1.7, 3.0, c="#4aff7a", emission_power=.7, distortion=.4),
  *[L(f"Espiral {k + 1}", "Cada una más pequeña y rápida.", "Vórtice", c=("#f0ffd8", "#5aff5a", "#0a7a3a"), base=dict(LUZ, lifetime=6 - k), render="Suelo", tilt=90, height=1.7, pos_x=-.12 * k, size=3.3 - .72 * k, spin=60 + 55 * k, emission_power=1.5 + .3 * k, distortion=.2) for k in range(4)],
  L("Fondo", "Negro al centro.", texture="resplandor", blend="Alfa", c="#020a04", base=FIJA, render="Suelo", tilt=90, height=1.7, pos_x=-.5, size=1.1),
  aro("anillo", 3.75, ("#f0ffd8", "#5aff5a", "#0a7a3a"), 1.7, distortion=.3, emission_power=2),
  L("Materia arrastrada", "Todo cae dentro.", "Resplandor frío", c=("#0a7a3a", "#5aff5a", "#f0ffd8"), amount=26, lifetime=1.6, shape="Anillo", radius=2.4, height=1.7, tilt=90, direction="Hacia dentro", spread=0, speed=1.4, orbit=.55, render="Estela", stretch=.4, size=.1, opacity=1, emission_power=2.2, fade_in=.2, fade_out=.2),
  L("Rocas flotantes", "Gravedad alterada.", "Bloque de roca", c="#5a6a58", amount=14, lifetime=6, shape="Anillo", radius=2.05, height=1.7, tilt=90, speed=0, orbit=.05, render="Bloque", size=.36, size_random=.6, angle_random=1, spin=30, fade_in=.05, fade_out=.05),
  suelo(5, "#4aff5a", .9),
  view=(5, 7, 1.7, 4, FRENTE))

combo("Pasaje de sombras", "Oscuridad que brota del suelo, forma una puerta y se deshace. Estudia los corredores de Kingdom Hearts y Hollow Knight.", [
    "Llamas negras con borde violeta que suben y dibujan la puerta.",
    "El interior es una dimensión oscura, apenas visible.",
    "Al cerrarse, todo se encoge hacia el centro: nada estalla.",
], ["Para que aparezca un personaje, muéstralo a los 0.9 s."],
      [(.5, golpe("Apertura", [L("Pulso", "La puerta se abre.", "Onda de choque", c=VIOLETA, base=dict(UNA, lifetime=.6), render="Suelo", height=.04, size=5, size_start=.1, size_ease=4, fade_out=.7), refraccion(4, .5, 1.3)], 0, .35, .04), {})],
      (1.5, 5, 1.4, 5, FRENTE - 8), cat=PO,
      extra=[ventana("Dimensión oscura", 0, 1.45, 1.55, "forma_ovalo", 1.75, base=dict(UNA, lifetime=2.6), delay=.45, size_start=.1, size_ease=7, fade_out=.12, emission_power=.6, distortion=.5),
             aro("borde_ovalo", 1.7, VIOLETA, 1.45, 1.75, base=dict(UNA, lifetime=2.6), delay=.45, size_start=.1, size_ease=7, fade_out=.15, distortion=.35, emission_power=1.8),
             L("Llamas oscuras", "Dibujan la puerta.", "Llama negra", c=("#040208", "#1a0a30", "#a04aff"), base=dict(UNA, amount=16, lifetime=1.2, explosiveness=0, size_random=.3), shape="Anillo", radius=.75, height=.75, size=1.1, aspect=2, fade_in=.2, fade_out=.4),
             L("Humo", "Se arrastra por el suelo.", "Humo vaporoso", c=("#3a2458", "#241438", "#120a1c"), base=dict(UNA, amount=16, lifetime=1.8, explosiveness=.2, speed=1.2), shape="Anillo", radius=.6, direction="Hacia fuera", height=.3, size=1.3, size_end=1.8, angle_random=1, fade_in=.2, fade_out=.6),
             L("Vapores", "Suben y se apagan.", "Polvo de hadas", c=VIOLETA, base=dict(UNA, amount=30, lifetime=1.6, explosiveness=0, speed=1), direction="Arriba", shape="Anillo", radius=.8, size=.14, fade_in=.2, size_end=0)])

combo("Invocación estelar", "Una estrella fugaz abre un portal a la galaxia y libera su luz. Estudia los deseos de Genshin Impact y Honkai: Star Rail.", [
    "La estrella fugaz crea expectación; su color puede adelantar la rareza del premio.",
    "El portal nace donde cae y crece con un destello.",
    "Columna de luz y polvo dorado para presentar la recompensa.",
], ["Azul, violeta o dorado según la rareza: usa «Cambiar tono».", "Coloca al personaje obtenido delante del portal a los 1.8 s."],
      [(1.0, golpe("Llegada", [
          L("Fogonazo", "Impacto de la estrella.", texture="brillo_lente", c=("#ffffff", "#ffe08a", "#ffa02a"), base=dict(UNA, lifetime=.45), height=1.6, size=9, fade_out=.8, emission_power=5), refraccion(8, .6, 1.6, power=2.4),
          L("Aro", "Expansión.", "Anillo limpio", c=("#ffffff", "#ffe08a", "#ffa02a"), base=dict(UNA, lifetime=.7), render="Suelo", tilt=90, height=1.6, size=6, size_start=.1, size_ease=4, fade_out=.7), chispas(("#ffffff", "#ffe08a", "#ffa02a"), 80, 11, 1.6, spread=180, lifetime=1.1)], 0, .8, .14, .5), {})],
      (2.3, 6.4, 1.7, 5, FRENTE), cat=PO,
      extra=[L("Estrella fugaz", "Cruza el cielo.", "Resplandor cálido", c=("#ffffff", "#ffe08a", "#ffffff"), base=dict(UNA, amount=5, lifetime=1, speed=9, radius=.1), shape="Esfera", direction="Abajo", spread=0, roll=52, height=7, pos_z=-6.9, render="Estela", size=.55, stretch=.45, fade_out=0, opacity=1, emission_power=4),
             ventana("Galaxia", 25, 1.6, 2.9, base=dict(UNA, lifetime=3), delay=1.02, size_start=.05, size_ease=10, fade_out=.1, emission_power=1.5),
             aro("anillo", 3.65, ("#ffffff", "#ffe08a", "#ff9a2a"), 1.6, base=dict(UNA, lifetime=3), delay=1.02, size_start=.05, size_ease=10, fade_out=.12, spin=0),
             L("Sello exterior", "Marco rúnico.", "Sello de ocho puntas", c=("#ffffff", "#ffe08a", "#ff9a2a"), base=dict(UNA, lifetime=3), delay=1.05, render="Suelo", tilt=90, height=1.6, pos_x=-.05, size=4.6, size_start=.1, size_ease=8, spin=20, fade_out=.15, emission_power=1.6),
             L("Polvo dorado", "Presenta el premio.", "Polvo de hadas", c=("#ffffff", "#ffe08a", "#ff9a2a"), base=dict(UNA, amount=60, lifetime=2, explosiveness=.35, speed=1.1), delay=1.05, direction="Adelante", spread=50, shape="Disco", radius=1, tilt=0, height=1.6, turbulence=.5, size=.22, size_end=0, fade_in=.1),
             L("Haces", "Salen del portal.", "Rayos de sol", c=("#ffffff", "#ffe8a8", "#ffc04a"), base=dict(UNA, amount=9, lifetime=2.8, size_random=.3), delay=1.05, height=1.6, size=2.2, aspect=2.6, angle_random=1, spin=12, fade_in=.1, fade_out=.3, opacity=.28)])

P("Salto hiperespacial", PO, "Túnel de estrellas que se estiran a toda velocidad. Estudia los saltos de No Man's Sky y Star Fox.", 4, [
    "Un cilindro tumbado con un haz que se desplaza muy rápido hace de túnel.",
    "Estelas largas en todas direcciones: velocidad pura.",
    "Al fondo, la galaxia a la que vas.",
], ["Cámara: colócala dentro del túnel mirando hacia «Adelante».", "Rojo: alerta."],
  ventana("Galaxia", -155, 1.6, 2.2, pos_x=-4.5, emission_power=1.7, distortion=.2),
  *[L(f"Pared {k + 1}", "Túnel de energía.", "Columna de luz", c=("#ffffff", ("#5ab0ff", "#a86aff")[k], "#1a2ad0"), base=dict(LUZ, lifetime=1.2), render="Cilindro", tilt=-90, pos_x=-5, height=1.6, size=2.2 + .5 * k, aspect=4, taper=1.5, tile_x=4, tile_y=.3, scroll_y=3 + k, soft_ends=.5, fresnel=0, emission_power=1.6, opacity=.7) for k in range(2)],
  L("Estrellas estiradas", "Pasan a tu lado.", "Resplandor frío", c=("#ffffff", "#8ac8ff", "#3a6aff"), amount=90, lifetime=.8, shape="Esfera", radius=1.1, pos_x=-4.6, height=1.6, direction="Adelante", spread=5, speed=11, render="Estela", stretch=.16, size=.05, opacity=1, emission_power=3, fade_in=.2),
  aro("anillo", 2.8, ("#ffffff", "#8ac8ff", "#3a6aff"), 1.6, pos_x=-4.5, distortion=.2),
  view=(3, 6, 1.6, 2, 90))
