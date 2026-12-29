"""Momentos icónicos de los videojuegos y del anime jugable, recreados con diseño propio."""
from .combos import CARMESI, CELESTE, DORADO, ESMERALDA, VIOLETA, chispas, combo, crater, golpe, poligonos, remate, tajo
from .estilos import BLANCO, humo_toon, refraccion
from .model import CATEGORIES
from .prefabs import FIJA, GOLPE, LUZ, UNA, L, P, suelo
from .realistas import BUCLE, llama

IC = CATEGORIES[13]
KI = ("#ffffff", "#7ad8ff", "#2a6aff")
ORO = ("#fffce0", "#ffe04a", "#ffa01a")


def haz(pal, delay=0.0, life=1.6, x=-3.2, y=1.4, size=1.3, length=9, name="Haz"):
    """Haz horizontal en tres capas: núcleo, cuerpo y envoltura que gira."""
    cil = dict(render="Cilindro", tilt=-90, pos_x=x, height=y, fade_out=.18, size_start=.15, size_ease=8, delay=delay, soft_ends=.04)
    return [L(f"{name}: núcleo", "Blanco y sólido.", texture="disco", tile_x=1, blend="Aditiva", c=("#ffffff", "#ffffff", pal[1]), base=dict(UNA, lifetime=life), **dict(cil, size=size * .5, aspect=min(30, length / (size * .5)), emission_power=3.2)),
            L(f"{name}: cuerpo", "Energía que corre a gran velocidad.", "Energía pura", c=pal, base=dict(UNA, lifetime=life), **dict(cil, size=size, aspect=length / size, tile_x=2, tile_y=2.5, scroll_y=6, emission_power=2.4)),
            L(f"{name}: envoltura", "Turbulencia exterior.", "Llamas en columna", c=pal, base=dict(UNA, lifetime=life), **dict(cil, size=size * 1.5, aspect=length / size / 1.5, tile_x=2, tile_y=2, scroll_y=5, scroll_x=.8, emission_power=1.6, opacity=.6))]


P("Esfera en espiral", IC, "Bola de viento azul comprimido que gira en todas direcciones. Estudia el Rasengan de los juegos de Naruto.", 3, [
    "Una esfera con el borde marcado hace de cáscara y un núcleo blanco le da presión.",
    "Varias estelas orbitan con ladeos distintos: eso crea el giro caótico.",
    "Trazos de viento alrededor: el aire también obedece.",
], ["Gigante: escala 3× y añade refracción.", "Roja y negra: versión maldita."],
  L("Cáscara", "Volumen.", "Energía pura", c=KI, base=dict(LUZ, lifetime=1.6), render="Esfera", height=1.3, size=1.5, fresnel=1, tile_x=2, scroll_x=1.4, scroll_y=.5, distortion=.3, emission_power=1.8),
  L("Núcleo", "Presión.", "Resplandor frío", c=("#ffffff", "#d8f4ff", "#7ad8ff"), base=dict(LUZ, lifetime=.8), height=1.3, size=1.5, flicker=.2, emission_power=3),
  *[L(f"Corriente {k + 1}", "Estelas que orbitan en planos distintos.", "Resplandor frío", c=KI, amount=6, lifetime=.7, lifetime_random=0, shape="Anillo", radius=.62, height=1.3, tilt=t, roll=r, orbit=1.9 * s, render="Estela", stretch=.28, size=.075, opacity=1, emission_power=3, fade_in=.1, fade_out=.2) for k, (t, r, s) in enumerate(((0, 0, 1), (70, 0, -1), (0, 65, 1), (50, 50, -1)))],
  *[L(f"Viento {k + 1}", "Aire arrastrado.", texture="remolino", blend="Aditiva", c=("#ffffff", "#c8f0ff", "#8ac8ff"), base=dict(LUZ, lifetime=1), render="Suelo", tilt=t, yaw=40 * k, height=1.3, size=2.6, spin=(360, -330)[k], opacity=.5) for k, t in enumerate((12, 80))],
  L("Partículas absorbidas", "Alimentan la esfera.", "Punto de luz", c=KI, amount=40, lifetime=.7, shape="Superficie de esfera", radius=1.7, height=1.3, direction="Hacia dentro", spread=0, speed=1.6, orbit=.4, size=.05, fade_in=.3, emission_power=3.5),
  suelo(3.4, "#4ab0ff", .9), view=(1.6, 4, 1.25, 8))

combo("Onda definitiva", "Carga en las manos, silencio y un haz colosal que arrasa el terreno. Estudia el Kamehameha de Dragon Ball.", [
    "La mitad del efecto es la carga: la energía converge, la esfera crece y las piedras levitan.",
    "Un instante antes del disparo todo se contrae.",
    "El haz son tres cilindros: núcleo blanco, cuerpo de energía y envoltura turbulenta.",
    "El suelo se abre bajo el haz: así se siente su masa.",
], ["Violeta o dorado para otros personajes.", "Choque de haces: duplica el efecto girado 180°."],
      [(1.7, golpe("Disparo", haz(KI, 0, 1.7) + [
          L("Boca del haz", "Origen.", "Destello de golpe", c=KI, base=dict(UNA, amount=5, lifetime=.6, explosiveness=.3), pos_x=-3.2, height=1.4, size=4, angle_random=1, fade_out=.5),
          *[L(f"Anillo {k + 1}", "Velocidad.", "Anillo limpio", c=KI, base=dict(UNA, amount=3, lifetime=.6, explosiveness=.5), delay=.12 * k, render="Suelo", tilt=90, pos_x=-2.2 + 2 * k, height=1.4, size=3.4, size_start=.35, size_ease=3, fade_out=.7) for k in range(4)],
          L("Escombros", "El haz arranca el suelo.", "Bloque de roca", base=dict(GOLPE, direction="Hacia fuera", spread=50, drag=.5), render="Bloque", amount=60, lifetime=1.6, explosiveness=.4, shape="Caja", radius=2.6, height=.1, speed=4, gravity=9, size=.26, size_random=.7, angle_random=1, spin=300, collision="Rebota", fade_out=.15),
          L("Surco", "Huella.", "Fisura ardiente", c=KI, base=dict(UNA, lifetime=1.9), render="Suelo", pos_x=.8, height=.04, size=2, aspect=4.4, angle=90, fade_out=.3), refraccion(8, .7, 1.4), chispas(KI, 60, 14, 1.4, 0, spread=40, lifetime=.9, pos_x=-2.6)], .04, 1, .14, .7), {})],
      (2.4, 9, 1.4, 10, 24), cat=IC, duration=3.9, extra=[
          L("Esfera de carga", "Crece entre las manos.", "Resplandor frío", c=KI, base=dict(UNA, lifetime=1.72), pos_x=-3.4, height=1.4, size=2.4, size_start=.08, size_ease=1.4, flicker=.3, fade_out=.02, emission_power=4),
          L("Rayos de carga", "Inestable.", "Descarga ramificada", c=KI, base=dict(UNA, amount=16, lifetime=.25, explosiveness=0), delay=.4, pos_x=-3.4, height=1.4, size=1.6, angle_random=1),
          L("Energía absorbida", "Converge.", "Resplandor frío", c=KI, base=dict(UNA, amount=46, lifetime=.6, explosiveness=.1), pos_x=-3.4, height=1.4, shape="Superficie de esfera", radius=2, direction="Hacia dentro", spread=0, speed=3, render="Estela", stretch=.16, size=.06, opacity=1, emission_power=3, fade_in=.2),
          L("Piedras que levitan", "El suelo reacciona.", "Bloque de roca", base=dict(UNA, amount=22, lifetime=1.7, explosiveness=.5, speed=.6, size_random=.6), render="Bloque", pos_x=-3, shape="Disco", radius=1.7, height=.05, direction="Arriba", size=.22, angle_random=1, spin=50, fade_out=.05)])

P("Aura de guerrero dorado", IC, "Llamas doradas que suben alrededor del cuerpo con descargas. Estudia las transformaciones de Dragon Ball.", 3, [
    "El aura son lenguas de fuego estilizadas con bandas de color y base ancha.",
    "Las descargas cortas y aleatorias añaden violencia sin tapar al personaje.",
    "Piedras que levitan y luz en el suelo: el poder afecta al entorno.",
], ["Azul: calma divina. Roja: furia. Usa «Cambiar tono»."],
  *[llama(f"Aura {k + 1}", "Lengua de energía.", "Fuego anime", w, asp, y, c=ORO, pos_z=z, lifetime=t, opacity=o) for k, (w, asp, y, z, t, o) in enumerate(((2.1, 1.7, 1.75, 0, 1.3, .75), (1.4, 1.9, 1.35, .45, 1.1, .7), (1.4, 1.9, 1.35, -.45, 1.2, .7)))],
  L("Halo", "Envuelve al personaje.", "Resplandor cálido", c=ORO, base=dict(LUZ, lifetime=.7), height=1.3, size=4, opacity=.5, flicker=.2),
  L("Descargas", "Energía que se escapa.", "Descarga ramificada", c=("#ffffff", "#fff0a0", "#ffc83a"), amount=4, lifetime=.22, shape="Superficie de esfera", radius=.75, height=1.2, size=1.1, angle_random=1, emission_power=2.4),
  L("Chispas", "Suben deprisa.", "Resplandor cálido", c=ORO, amount=30, lifetime=.8, shape="Anillo", radius=.85, height=.1, direction="Arriba", spread=4, speed=3.4, render="Estela", stretch=.12, size=.055, opacity=1, emission_power=3, fade_in=.1),
  L("Piedras", "Levitan.", "Bloque de roca", amount=12, lifetime=2, shape="Anillo", radius=1.4, height=.05, speed=.7, spread=5, render="Bloque", size=.18, size_random=.6, angle_random=1, spin=60, fade_out=.1),
  L("Polvo", "Empujado hacia fuera.", "Polvo de tierra", amount=14, lifetime=1, shape="Anillo", radius=.7, height=.1, direction="Hacia fuera", speed=2.4, drag=2, size=.7, size_end=1.6, angle_random=1, opacity=.35, fade_in=.2, fade_out=.6),
  suelo(4.6, "#ffd23a", 1.2, flicker=.2), view=(1.5, 5.4, 1.4, 6))

P("Mil relámpagos", IC, "Electricidad concentrada en la mano que chilla y araña el suelo. Estudia el Chidori de los juegos de Naruto.", 2, [
    "Tres tipos de rayo: ramas cortas, hilos largos y un núcleo cegador.",
    "Vidas de dos décimas: el ojo nunca llega a ver el mismo rayo dos veces.",
    "Luz en el suelo con mucho parpadeo.",
], ["Negro y violeta para una versión corrupta."],
  L("Núcleo", "Cegador.", "Destello de golpe", c=KI, amount=9, lifetime=.16, lifetime_random=.3, speed=0, height=.95, size=1.8, angle_random=1, emission_power=4),
  L("Ramas", "Salen en todas direcciones.", "Descarga ramificada", c=KI, amount=16, lifetime=.2, shape="Superficie de esfera", radius=.3, height=.95, size=1.7, size_random=.5, angle_random=1, emission_power=2.6),
  L("Hilos largos", "Buscan el suelo.", "Relámpago grueso", c=KI, amount=6, lifetime=.17, shape="Esfera", radius=.35, height=.75, size=1.3, aspect=2, angle_random=1, emission_power=2.2),
  L("Arañazos en el suelo", "Lo quema a su paso.", "Arcos eléctricos", c=KI, amount=4, lifetime=.25, render="Suelo", height=.03, shape="Disco", radius=.7, size=2.2, angle_random=1, emission_power=2),
  L("Chispas", "Caen y botan.", "Chispa incandescente", c=KI, amount=60, lifetime=.6, render="Estirada", shape="Esfera", radius=.2, height=.9, spread=180, speed=4.5, gravity=9, size=.045, stretch=.05, collision="Rebota"),
  L("Halo", "Atmósfera.", "Resplandor frío", c=KI, base=dict(LUZ, lifetime=.3), height=.95, size=4, opacity=.5, flicker=.6),
  suelo(4.4, "#5ab8ff", 1.3, flicker=.6), view=(1.1, 4.4, .95, 10))

combo("Vacío púrpura", "Una esfera roja que repele y otra azul que atrae se funden en una violeta que borra lo que toca. Estudia los juegos de Jujutsu Kaisen.", [
    "Rojo y azul se presentan por separado: hay que entender los ingredientes.",
    "Al fundirse, un fotograma de impacto y silencio.",
    "La esfera violeta avanza despacio: lo imparable no necesita prisa.",
    "Deja un surco limpio, sin fuego: no explota, borra.",
], ["Usa solo la azul como técnica de atracción."],
      [(1.35, golpe("Fusión", [
          L("Fogonazo", "Nace el violeta.", "Destello de golpe", c=VIOLETA, base=dict(UNA, lifetime=.3), pos_x=-2.4, height=1.4, size=6, fade_out=.7), dict(refraccion(6, .5, 1.4, power=2.4), pos_x=-2.4)], 0, .5, .16, .9), {}),
       (2.6, golpe("Borrado", [L("Colapso", "Se cierra sobre sí misma.", "Anillo limpio", c=VIOLETA, base=dict(UNA, lifetime=.5), height=1.4, pos_x=2.4, size=5, size_start=.1, size_ease=4, fade_out=.7), dict(refraccion(7, .6, 1.4, power=2.2), pos_x=2.4), poligonos(VIOLETA, 70, 0, 6)], 0, .9, .1, .3), {})],
      (2.0, 8.6, 1.5, 8, 22), cat=IC, duration=3.2, extra=[
          *[x for z, c, d in ((-1.3, ("#ffffff", "#ff4a4a", "#c0102a"), "Hacia fuera"), (1.3, ("#ffffff", "#4a9aff", "#1a3af0"), "Hacia dentro")) for x in (
              L("Esfera", "Se acerca a su opuesta.", "Resplandor frío", c=c, base=dict(UNA, lifetime=1.36, speed=.95, fade_in=.15), pos_x=-2.4, pos_z=z, height=1.4, direction="Adelante", yaw=(90 if z > 0 else -90), spread=0, size=2, flicker=.2, fade_out=.02, emission_power=4),
              L("Corriente", "Repele o atrae.", "Resplandor frío", c=c, base=dict(UNA, amount=26, lifetime=.5, explosiveness=.05), pos_x=-2.4, pos_z=z * .75, height=1.4, shape="Superficie de esfera", radius=.35 if d == "Hacia fuera" else 1.1, direction=d, spread=10, speed=1.8, render="Estela", stretch=.16, size=.05, opacity=1, emission_power=3, fade_in=.2))],
          L("Esfera violeta", "Avanza sin prisa.", "Energía pura", c=VIOLETA, base=dict(UNA, lifetime=1.25, speed=3.8), delay=1.36, pos_x=-2.4, height=1.4, direction="Adelante", spread=0, render="Esfera", size=2.3, size_start=.1, size_ease=8, fresnel=1, tile_x=2, scroll_x=1.5, distortion=.4, fade_out=.05, emission_power=2.6),
          L("Núcleo violeta", "Corazón.", "Resplandor frío", c=VIOLETA, base=dict(UNA, lifetime=1.25, speed=3.8), delay=1.36, pos_x=-2.4, height=1.4, direction="Adelante", spread=0, size=4.4, fade_out=.05, emission_power=4),
          L("Descargas", "Realidad que se rompe.", "Descarga ramificada", c=VIOLETA, base=dict(UNA, amount=22, lifetime=.25, explosiveness=0), delay=1.4, shape="Caja", radius=2.2, shape_height=2, height=.5, size=1.6, angle_random=1),
          L("Surco borrado", "Huella limpia.", texture="fisura", blend="Alfa", c="#0a0414", base=dict(UNA, lifetime=1.6, fade_in=.3), delay=1.5, render="Suelo", height=.03, size=1.7, aspect=3.4, angle=90, fade_out=.25)])

combo("Esfera de la esperanza", "La energía de todo el mundo se reúne en una estrella gigante que cae. Estudia la Genki-dama de Dragon Ball.", [
    "Los hilos de luz llegan desde todas partes: el tamaño se gana poco a poco.",
    "Al soltarla, la caída es lenta. La sombra y la luz del suelo crecen con ella.",
    "La explosión es una cúpula de luz: no hay fuego.",
], ["Roja y negra: la versión del villano."],
      [(2.6, golpe("Impacto", [
          L("Cúpula", "Lo envuelve todo.", "Energía pura", c=KI, base=dict(UNA, lifetime=1.4), render="Esfera", height=.2, size=8, size_start=.1, size_ease=3, fresnel=1, tile_x=2, scroll_y=1, fade_out=.5, emission_power=2),
          L("Luz", "Ciega un instante.", "Resplandor frío", c=KI, base=dict(UNA, lifetime=.9), height=1, size=12, fade_out=.8, emission_power=4), refraccion(10, .8, 1)] + crater(5, .7, .4, "Suelo arcano", 2, c=None)["layers"] + remate(KI, 8, 1, .2, shards=False)["layers"], 0, 1, .22, .9), {})],
      (2.25, 9.5, 2.4, 6), cat=IC, extra=[
          L("Estrella", "Crece y cae.", "Energía pura", c=KI, base=dict(UNA, lifetime=2.62, speed=.05, fade_in=.1), height=4.6, direction="Abajo", spread=0, gravity=.95, render="Esfera", size=3, size_start=.1, size_ease=1.3, fresnel=1, tile_x=2, scroll_x=.8, distortion=.3, fade_out=.02, emission_power=2.2),
          L("Corazón de la estrella", "Luz blanca.", "Resplandor frío", c=("#ffffff", "#ffffff", "#b8ecff"), base=dict(UNA, lifetime=2.62, speed=.05, fade_in=.1), height=4.6, direction="Abajo", spread=0, gravity=.95, size=5, size_start=.1, size_ease=1.3, fade_out=.02, emission_power=3),
          L("Hilos de energía", "Llegan de todas partes.", "Resplandor frío", c=KI, base=dict(UNA, amount=60, lifetime=.9, explosiveness=.1), shape="Superficie de esfera", radius=4, height=4.4, direction="Hacia dentro", spread=0, speed=4, render="Estela", stretch=.22, size=.07, opacity=1, emission_power=3, fade_in=.2, fade_out=.1)])

combo("Subida de nivel", "Anillos dorados, columna de luz y estrellas que celebran el progreso. Un clásico de los RPG.", [
    "Todo sube: la dirección «Arriba» significa mejora en cualquier juego.",
    "Dura poco y no tapa al personaje: debe poder ocurrir en pleno combate.",
    "Los anillos marcan el ritmo de la fanfarria.",
], ["Añade tu texto «¡Nivel!» a los 0.4 s."],
      [(.12 + .18 * k, golpe("Anillo", [L("Anillo que sube", "Recorre el cuerpo.", "Anillo limpio", c=ORO, base=dict(UNA, lifetime=.9, speed=2.6), direction="Arriba", spread=0, render="Suelo", height=.05, size=2.4 - .25 * k, fade_out=.6)], 0, 0, 0), {}) for k in range(3)],
      (.62, 5, 1.3, 14), cat=IC, duration=1.8, extra=[
          L("Columna", "Bendición.", "Columna de luz", c=ORO, base=dict(UNA, lifetime=1.6, fade_in=.1), render="Cilindro", size=1.9, size_start=.2, size_ease=6, size_end=.7, aspect=2, tile_x=3, scroll_y=1.6, soft_ends=.55, fade_out=.5, opacity=.75),
          L("Estrellas", "Alegría.", "Estrella brillante", c=ORO, base=dict(UNA, amount=36, lifetime=1.4, explosiveness=.5, speed=2, size_random=.6), shape="Anillo", radius=.85, direction="Arriba", spread=12, size=.34, size_end=0, angle_random=1, spin=90),
          L("Alas de luz", "Remate elegante.", "Pluma blanca", c=ORO, blend="Aditiva", base=dict(UNA, amount=16, lifetime=1.6, explosiveness=.6, speed=.8), delay=.3, shape="Esfera", radius=.9, height=1.6, spread=180, gravity=.3, turbulence=.5, size=.24, angle_random=1, spin=50, fade_out=.5),
          L("Sello", "Base.", "Sello de ocho puntas", c=ORO, base=dict(UNA, lifetime=1.7, fade_in=.05), render="Suelo", height=.03, size=3, size_start=.2, size_ease=6, spin=60, fade_out=.4), L("Luz", "Baña la escena.", "Resplandor cálido", c=ORO, base=dict(UNA, lifetime=1.5, fade_in=.1), height=1.1, size=4, opacity=.4, fade_out=.6)])

P("Tesoro legendario", IC, "Haz de luz dorado que delata un objeto único a cien metros. Estudia el botín de Diablo, Destiny y Borderlands.", 4, [
    "El haz vertical se ve desde lejos; los detalles son para quien se acerca.",
    "El color indica la rareza: por eso solo hay uno dominante.",
    "Un pulso cada segundo llama la atención en la visión periférica.",
], ["Violeta: épico. Azul: raro. Verde: poco común."],
  L("Haz lejano", "Se ve a distancia.", "Columna de luz", c=ORO, base=dict(LUZ, lifetime=2), render="Cilindro", size=.6, aspect=10, tile_x=2, scroll_y=.8, soft_ends=.5, emission_power=1.6, opacity=.6),
  L("Haz fino", "Eje.", "Haz de láser", c=("#ffffff", "#fff0b0", "#ffc84a"), base=dict(LUZ, lifetime=2), render="Cilindro", size=.1, aspect=30, emission_power=3),
  L("Rayos", "Giran detrás del objeto.", texture="estallido", c=ORO, base=dict(LUZ, lifetime=4), height=.95, size=2.6, spin=25, opacity=.45),
  L("Objeto", "Cambia la textura por tu icono.", "Espada espectral", c=ORO, base=FIJA, height=1, size=.8, aspect=1.9, angle=30, emission_power=2.6),
  L("Pulso", "Llama la atención.", "Anillo limpio", c=ORO, amount=1, lifetime=1, lifetime_random=0, speed=0, radius=0, render="Suelo", height=.04, size=2.8, size_start=.1, size_random=0, fade_out=.7),
  L("Destellos", "Brillo del metal.", "Destello de golpe", c=ORO, amount=5, lifetime=.7, shape="Esfera", radius=.5, height=.95, speed=0, size=.55, size_end=0, angle_random=1, emission_power=3),
  L("Motas", "Suben.", "Polvo de hadas", c=ORO, amount=28, lifetime=2, shape="Disco", radius=.8, direction="Arriba", speed=.9, spread=8, size=.13, size_end=0, fade_in=.2),
  suelo(3.6, "#ffc02a", 1.2), view=(2, 6.4, 1.9, 8))

combo("Duelo de plasma", "Dos hojas de energía chocan y saltan chispas fundidas. Estudia los sables de los juegos de Star Wars.", [
    "Cada hoja es un núcleo blanco con halo de color: el color va en el halo, nunca en el centro.",
    "Los barridos dejan una estela suave, casi sin filo.",
    "En el choque la luz crece y tiembla: es una lucha de fuerzas.",
], ["Verde y rojo, o doble hoja con dos arcos opuestos."],
      [(.25, tajo(KI, "Barrido azul", roll=-35, size=3.6, arc=200, thick=.4, life=.45, shake=.15, stop=.03, n=20), {}), (.55, tajo(CARMESI, "Barrido rojo", roll=145, size=3.6, arc=200, thick=.4, life=.45, x=1.1, shake=.15, stop=.03, n=20), {}),
       (1.0, golpe("Choque de hojas", [
           *[L(f"Hoja {n}", "Plasma cruzado.", "Haz de láser", c=c, base=dict(UNA, lifetime=1.1, fade_in=.03), render="Cartel", height=1.3, size=.17, aspect=16, angle=a, fade_out=.1, emission_power=4) for n, c, a in (("azul", KI, 38), ("roja", CARMESI, -38))],
           L("Cruce", "Luz inestable.", "Destello de golpe", c=("#ffffff", "#ffe8d0", "#ffa05a"), base=dict(UNA, amount=16, lifetime=.16, explosiveness=0), height=1.3, size=2.2, angle_random=1, emission_power=5),
           L("Metal fundido", "Lluvia de chispas.", "Chispa incandescente", base=dict(UNA, amount=140, lifetime=.8, explosiveness=.05, speed=5, speed_random=.7), render="Estirada", height=1.3, direction="Arriba", spread=80, gravity=10, size=.045, stretch=.05, collision="Rebota", size_end=.2)], 0, .5, .1), {}),
       (2.05, golpe("Separación", [refraccion(6, .5, 1.3), L("Onda", "Se rechazan.", "Anillo limpio", c=BLANCO, base=dict(UNA, lifetime=.5), height=1.3, size=5, size_start=.1, size_ease=4, fade_out=.7), chispas(DORADO, 60, 11, 1.3, spread=180)], 0, .7, .1, .4), {})],
      (1.35, 5.6, 1.3, 8, 22), cat=IC)

combo("Bomba atómica", "Destello, onda expansiva, cúpula y hongo que crece. Estudia las explosiones de Fallout y Call of Duty.", [
    "El orden lo es todo: luz, después onda, después fuego y al final el hongo.",
    "El tallo sube deprisa y la copa se abre despacio.",
    "Partículas enormes y lentas: la lentitud comunica tamaño.",
], ["Aléjala mucho de la cámara: a escala real impresiona más."],
      [(.15, golpe("Detonación", [
          L("Destello", "Blanco absoluto.", "Resplandor cálido", c=BLANCO, base=dict(UNA, lifetime=.7), height=1, size=18, fade_out=.8, emission_power=6), refraccion(14, 1.1, 1, power=2.4),
          *[L(f"Onda {k + 1}", "Barre el suelo.", "Onda de choque", c=("#ffffff", "#ffd8a0", "#c08a5a"), base=dict(UNA, lifetime=1.6), delay=.08 + .25 * k, render="Suelo", height=.05, size=13, size_start=.05, size_ease=2.2, fade_out=.6) for k in range(2)],
          L("Polvo del suelo", "Arrastrado.", "Polvo de tierra", base=dict(GOLPE, drag=1.2, size_end=2), delay=.15, amount=44, lifetime=2.6, shape="Anillo", radius=.8, height=.3, speed=5, size=1.6, angle_random=1, fade_out=.6, opacity=.55),
          L("Base de fuego", "Corazón.", "Explosión cinematográfica", base=dict(GOLPE, size_end=1.2, drag=4), amount=7, lifetime=2.2, shape="Esfera", radius=.4, height=.9, speed=2, size=3.4, angle_random=1, fade_out=.3),
          L("Tallo", "Sube deprisa.", "Explosión sucia", base=dict(UNA, amount=16, lifetime=3, explosiveness=.7, speed=3.2, size_random=.3), delay=.2, direction="Arriba", spread=3, drag=.9, height=.4, size=1.7, size_end=1.3, angle_random=.2, fade_in=.05, fade_out=.4),
          L("Copa", "Se abre despacio.", "Explosión sucia", base=dict(UNA, amount=22, lifetime=3.4, explosiveness=.8, speed=1.5, size_random=.3), delay=.75, shape="Anillo", radius=.55, height=3.9, direction="Hacia fuera", spread=35, drag=.9, gravity=-.12, size=3.3, size_start=.5, size_end=1.35, angle_random=1, fade_in=.08, fade_out=.4),
          L("Anillo de nubes", "Condensación.", texture="anillo_humo", blend="Suave", c=("#ffffff", "#e8dcd0", "#b8a898"), base=dict(UNA, lifetime=2.6, fade_in=.15), delay=.8, render="Suelo", height=2.9, size=5.4, size_start=.3, size_ease=2, fade_out=.6, opacity=.6)], 0, 1, .2, .9), {})],
      (2.0, 11.5, 2.6, 5), cat=IC, duration=4.2)

combo("Cápsula de captura", "La cápsula se abre, el haz rojo absorbe a la criatura y un clic lo confirma. Estudia las capturas de Pokémon.", [
    "Tres sacudidas con silencio entre ellas: la duda es la emoción.",
    "Rojo para absorber, estrellas doradas para celebrar.",
    "Movimientos pequeños y pocas partículas: un momento íntimo entre dos momentos de acción.",
], ["Si escapa: sustituye las estrellas por «Desintegración» en rojo."],
      [(.5, golpe("Se abre", [L("Destello", "Apertura.", "Destello de golpe", c=("#ffffff", "#ff8a8a", "#ff2a3a"), base=dict(UNA, lifetime=.35), height=1.3, size=3.4, fade_out=.7),
                              L("Haz de absorción", "La criatura se vuelve luz.", "Resplandor cálido", c=("#ffffff", "#ff5a5a", "#e01a2a"), base=dict(UNA, amount=60, lifetime=.7, explosiveness=.4), shape="Superficie de esfera", radius=1.7, height=1.3, direction="Hacia dentro", spread=0, speed=2.4, render="Estela", stretch=.25, size=.12, opacity=1, emission_power=3)], 0, .15, .05), {})]
      + [(1.5 + .5 * k, golpe("Sacudida", [L("Latido", "Duda.", "Anillo limpio", c=("#ffffff", "#ff8a8a", "#ff2a3a"), base=dict(UNA, lifetime=.35), render="Suelo", height=.04, size=1.5, size_start=.2, size_ease=3, fade_out=.7), humo_toon(5, .35, ("#ffffff", "#e8dcc8", "#c8b898"), height=.08, speed=1.6, life=.4)], 0, .08, 0), {}) for k in range(3)]
      + [(3.0, golpe("¡Capturada!", [L("Estrellas", "Éxito.", texture="estrella_solida", blend="Alfa", c=ORO, base=dict(GOLPE, drag=2.4, direction="Arriba", spread=55), amount=9, lifetime=1, height=.4, speed=4.4, gravity=5, size=.36, angle_random=1, spin=160, size_end=.3), L("Brillo", "Clic.", "Destello de golpe", c=ORO, base=dict(UNA, lifetime=.3), height=.35, size=2, fade_out=.7)], 0, .1, .05), {})],
      (3.12, 3.4, .7, 10), cat=IC, extra=[
          L("Cápsula", "Esfera roja y brillante.", texture="disco", blend="Alfa", c=("#ff5a5a", "#e02a34", "#a01420"), base=dict(UNA, lifetime=3.6), delay=1.15, render="Esfera", height=.32, size=.62, fade_out=.1, emission_power=1.1),
          L("Botón", "Luz central.", "Resplandor frío", c=BLANCO, base=dict(UNA, lifetime=3.5), delay=1.2, height=.32, size=.45, flicker=.4, fade_out=.1, emission_power=4)])

combo("Remolino de la hoja", "Un giro cargado que corta en 360° y levanta una onda circular. Estudia el ataque giratorio de Zelda.", [
    "La carga cambia de color: azul primero, rojo cuando está lista.",
    "Dos arcos de casi 360° y una onda en el suelo del mismo radio que el daño.",
    "Nubes planas empujadas hacia fuera: el aire también recibe el corte.",
], ["El radio visual debe coincidir con el de daño: ajusta ambos a la vez."],
      [(.95, tajo(("#ffffff", "#ffb04a", "#ff4a1a"), "Giro completo", roll=3, size=5, arc=345, thick=.5, life=.55, x=0, shake=.4, stop=.08, n=40, heavy=True), {}), (1.02, tajo(CELESTE, "Segundo filo", roll=-6, size=5.6, arc=345, thick=.25, life=.55, x=0, shake=.1, stop=0, n=10), {}),
       (1.04, golpe("Onda", [L("Onda", "Alcance.", "Onda de choque", c=("#ffffff", "#ffb04a", "#ff4a1a"), base=dict(UNA, lifetime=.7), render="Suelo", height=.04, size=6.4, size_start=.2, size_ease=4, fade_out=.7), humo_toon(12, .8, ("#ffffff", "#e8dcc8", "#c8b898"), height=.2)], 0, .2, 0), {})],
      (1.12, 7, .9, 26, 16), cat=IC, extra=[
          L("Carga azul", "Primera fase.", "Resplandor frío", c=CELESTE, base=dict(UNA, lifetime=.5, fade_in=.2), pos_x=-1, height=1.1, size=1.6, fade_out=.1), L("Carga roja", "¡Lista!", "Destello de golpe", c=("#ffffff", "#ffb04a", "#ff4a1a"), base=dict(UNA, lifetime=.5), delay=.45, pos_x=-1, height=1.1, size=2.4, flicker=.4, fade_out=.1),
          L("Energía", "Converge.", "Punto de luz", c=CELESTE, base=dict(UNA, amount=36, lifetime=.5, explosiveness=.2), pos_x=-1, height=1.1, shape="Superficie de esfera", radius=1, direction="Hacia dentro", spread=0, speed=2, size=.07, fade_in=.3, emission_power=3.5)])
