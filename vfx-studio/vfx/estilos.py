"""Efectos inspirados en el lenguaje visual de juegos populares.

Son diseños propios: no contienen archivos, símbolos ni nombres de esos juegos.
Cada descripción indica qué estilo se estudia para que sirva de lección.
"""
import math

from .combos import CARMESI, CELESTE, DORADO, ESMERALDA, VIOLETA, carga, chispas, combo, crater, estocada, golpe, poligonos, remate, tajo
from .model import CATEGORIES
from .prefabs import FIJA, GOLPE, LUZ, UNA, L, P, by_name, suelo
from .realistas import BUCLE, llama

AN, SO, AC = CATEGORIES[9:12]
SANGRE = ("#d8202a", "#a00a14", "#5a040a")
AMBAR = ("#fff4d0", "#ffc04a", "#c0780a")
CRIO = ("#ffffff", "#a8ecff", "#4a9af0")
BLANCO = ("#ffffff", "#ffffff", "#e8eeff")


def refraccion(size, t=.45, height=1.1, delay=0.0, power=1.6, **v):
    """Onda invisible que dobla el aire: da fuerza sin añadir brillo."""
    return L("Onda de aire", "Refracción: deforma la imagen de detrás en vez de pintar encima.", "Onda de refracción", base=dict(UNA, lifetime=t), delay=delay, height=height, size=size, size_start=.1, size_ease=3.5,
             fade_out=.6, emission_power=power, **v)


def humo_toon(n, size, c, delay=0.0, height=.4, speed=5.0, life=.9, **v):
    return L("Nubes anime", "Dos tonos planos y silueta redonda.", "Humo anime", c=c, base=dict(GOLPE, size_end=.2, drag=4.5), **{**dict(delay=delay, amount=n, lifetime=life, shape="Anillo", radius=.4, height=height, speed=speed, speed_random=.45, size=size,
             size_start=.7, size_ease=.7, angle_random=1, spin=30, fade_in=0, fade_out=.05), **v})


def _petalo(k, yaw, tilt, size):
    """Pétalo plano que nace en el centro y apunta hacia fuera y hacia arriba."""
    a, t, r = math.radians(yaw), math.radians(tilt), size * .82
    return L(f"Corola {k + 1}", "Pétalos planos repartidos en círculo; cada corola se abre un poco menos que la anterior.", "Pétalo de cerezo", c=("#ffb088", "#e83a24", "#7a0a18"), base=dict(UNA, lifetime=1.05, fade_in=.1), delay=.04 * k,
             render="Suelo", angle=-90, yaw=(yaw + 180) % 360 - 180, tilt=tilt, pos_x=r * math.cos(a) * math.cos(t), pos_z=-r * math.sin(a) * math.cos(t), height=.1 + r * math.sin(t), size=size, aspect=1.7,
             size_start=.25, size_ease=3, fade_out=.08, emission_power=1.25)


# ================================================================ ESTILO ANIME
P("Llamarada anime", AN, "Fuego de tres colores planos con núcleo claro. Estudia el fuego de Genshin Impact y Zelda.", 4, [
    "«Estilo anime» en 1 corta la llama en bandas; «Degradado por calor» asigna un color a cada una.",
    "Usa colores separados de verdad: crema, naranja y rojo. Si se parecen, las bandas no se leen.",
    "Pocas chispas, grandes y cuadradas: el detalle fino rompe el estilo.",
], ["Fuego espectral: blanco, celeste y azul.", "Compáralo con «Hoguera realista»: es la misma simulación con otro acabado."],
  suelo(4.6, "#ff8a3a", .8),
  llama("Llama trasera", "Silueta grande.", "Fuego anime", 1.7, 1.9, 1.25, c=("#ffb040", "#f0501a", "#b81a1a"), pos_z=-.2),
  llama("Llama principal", "Cuerpo.", "Fuego anime", 1.35, 2, 1.1, lifetime=2),
  llama("Llama lateral", "Asimetría.", "Fuego anime", .8, 2, .7, pos_x=.42, pos_z=.15, lifetime=1.7),
  L("Chispas", "Formas simples.", texture="estrella_solida", blend="Alfa", c=("#fff0b0", "#ffa030", "#e84018"), amount=12, lifetime=1.6, shape="Disco", radius=.4, height=.5, speed=1.7, spread=20, turbulence=.5, size=.16, size_end=0, angle_random=1, spin=160, fade_in=0, fade_out=0, emission_power=1.5),
  view=(4, 4.8, 1.2, 6))

combo("Vórtice de viento", "Remolino verde agua que atrae y expulsa. Estudia las habilidades de viento de Genshin Impact.", [
    "El viento no se ve: se dibuja con trazos nítidos que giran sobre dos conos.",
    "Primero absorbe (partículas «Hacia dentro») y luego estalla hacia arriba.",
    "Las hojas y las estelas explican la dirección sin llenar la pantalla.",
], ["Tiñe la capa «Conos» con el color de otro elemento para simular que lo absorbe."],
      [(.9, golpe("Expulsión", [
          L("Estallido de aire", "Anillo limpio.", "Anillo limpio", c=ESMERALDA, base=dict(UNA, lifetime=.45), render="Suelo", height=.1, size=6, size_start=.1, size_ease=4, fade_out=.6),
          refraccion(5, .5, 1), humo_toon(12, 1.2, ("#ffffff", "#c8fff0", "#7ad8c8"), height=.5),
          L("Cuchillas", "Medias lunas que salen girando.", "Filo esmeralda", base=dict(UNA, amount=3, lifetime=.5), render="Arco", height=1, size=4, size_start=.3, size_ease=3, arc=120, thickness=.3, sweep=.2, angle_random=1, spin=240, toon=1, fade_out=.5)], 0, .4, .08), {})],
      (.75, 6, 1.3, 12), cat=AN,
      extra=[L("Cono exterior", "Trazos anchos.", "Viento anime", base=dict(UNA, lifetime=1.25, fade_in=.15), render="Cilindro", size=1.5, aspect=1.7, taper=2.1, fade_out=.2, tile_y=1.3),
             L("Cono interior", "Más rápido y claro.", "Viento anime", c=("#ffffff", "#d0fff0", "#7affd0"), base=dict(UNA, lifetime=1.2, fade_in=.15), render="Cilindro", size=.8, aspect=2.9, taper=2.2, scroll_x=2.4, fade_out=.2),
             L("Absorción", "Todo va al centro.", "Resplandor frío", c=ESMERALDA, base=dict(UNA, amount=16, lifetime=.7, explosiveness=.3), shape="Anillo", radius=2.6, shape_height=1.6, height=.2, direction="Hacia dentro", spread=0, speed=3.6, orbit=.5, render="Estela", stretch=.22, size=.1, opacity=1, emission_power=2.5),
             L("Hojas", "Escala y vida.", "Hoja verde", base=dict(UNA, amount=16, lifetime=1.3, explosiveness=.6), shape="Anillo", radius=.8, height=.3, speed=1.3, orbit=1.1, spread=15, size=.2, angle_random=1, spin=300, fade_out=.2)])

combo("Flor de escarcha", "Loto de hielo que se abre y estalla en pétalos. Estudia el hielo de Genshin Impact.", [
    "Los pétalos son bloques alargados que nacen en anillo, alineados con su dirección.",
    "Dos anillos con distinta apertura dan la forma de flor.",
    "Al romperse salen fragmentos planos y copos: el hielo termina siempre en brillo.",
], ["Flor de fuego: material «Bloque incandescente».", "Prisión: aumenta el radio y sube la apertura."],
      [(.12, golpe("Floración", [
          L("Pétalos exteriores", "Abiertos.", "Bloque de hielo", c=("#e8fbff", "#b0ecff", "#7ac8f8"), base=dict(GOLPE, spread=0, drag=16, size_end=1, speed_random=0), direction="Hacia fuera", render="Bloque", shape="Superficie de esfera", radius=.25, height=.05, amount=26, lifetime=1.2, lifetime_random=0, speed=9, size=.42, size_random=.35, size_start=.15, size_ease=9, aspect=4, fade_out=.06),
          L("Suelo helado", "Base.", "Grietas de lava", c=CRIO, base=dict(UNA, lifetime=1.9), render="Suelo", size=4.2, size_start=.3, size_ease=8, fade_out=.4, emission_power=1.8),
          humo_toon(10, 1, ("#ffffff", "#d8f4ff", "#a0d4f4"))], 0, .3, .06), {}),
       (1.25, golpe("Ruptura", [
           L("Destello", "Golpe de luz.", "Cruz de luz", c=CRIO, base=dict(UNA, lifetime=.25), height=1, size=4.2, fade_out=.7), refraccion(5.5, .5, .9),
           poligonos(CRIO, 60, 0, 7), L("Copos", "Residuo.", "Copo de nieve", base=dict(GOLPE, drag=3), height=.8, amount=30, lifetime=1.6, speed=6, gravity=.6, size=.26, angle_random=1, spin=80)], 0, .55, .12), {})], (.7, 5.6, .9, 14), cat=AN)

combo("Tajo del trueno", "Corte violeta que parte el escenario con un fotograma de impacto. Estudia los finales de Genshin y Honkai: Star Rail.", [
    "Todo se apaga un instante y aparece el corte: la calma previa es la mitad del efecto.",
    "El «Fotograma de impacto» pone la imagen en blanco y negro durante unas centésimas.",
    "Los rayos aparecen después del corte y recorren la línea que dejó la hoja.",
], ["Quita el fotograma de impacto y compara.", "Hielo o viento: gira el tono de todo el efecto."],
      [(.62, tajo(VIOLETA, "Corte del trueno", roll=-12, size=6.4, arc=210, thick=.4, life=.75, x=-1.6, shake=.9, stop=.2, n=60, flash=.95, heavy=True), {}),
       (.86, golpe("Descarga", [
           L("Rayos en la línea", "Siguen la trayectoria.", "Descarga ramificada", c=VIOLETA, base=dict(UNA, amount=16, lifetime=.35, explosiveness=.3), shape="Caja", radius=2.4, height=.9, shape_height=.6, size=1.8, angle_random=1, fade_out=.4),
           L("Relámpagos", "Castigo final.", "Relámpago grueso", c=VIOLETA, base=dict(UNA, amount=5, lifetime=.28, explosiveness=.4), shape="Caja", radius=1.8, height=2.4, size=1.1, aspect=4, fade_out=.4),
           refraccion(7, .5, 1.1)], 0, .5, .05), {})], (.82, 8.4, 1.3, 30, 18), cat=AN,
      extra=carga(VIOLETA, .6) + [L("Emblema", "Aparece tras la espada.", "Sello de ocho puntas", c=VIOLETA, base=dict(UNA, lifetime=.9, fade_in=.2), render="Suelo", tilt=90, yaw=-10, pos_x=-2.2, height=1.7, size=2.6, spin=60, fade_out=.3, toon=.6)])

combo("Meteorito ámbar", "Monolito que cae del cielo y deja un sello dorado. Estudia la magia de roca de Genshin Impact.", [
    "El sello avisa de la zona y permanece después: une principio y final.",
    "La caída es rapidísima; la pausa de impacto, larga. Así pesa una montaña.",
    "Colores planos ámbar y marrón: nada de fuego.",
], ["Petrificar: añade «Superficie: Roca» sobre el enemigo.", "Escudo: usa el sello en vertical alrededor del personaje."],
      [(.7, crater(5, .35, .3, "Tierra quebrada", life=2.4, blocks=26, small=50, power=8, hit_shake=1, stop=.22, c=("#8a6a3a", "#ffc04a", "#c0780a"), dust=("#ffe8b8", "#d8ac60", "#a07a40"), name="Impacto"), {}),
       (.7, golpe("Onda ámbar", [L("Onda", "Alcance.", "Onda de choque", c=AMBAR, base=dict(UNA, lifetime=.6), render="Suelo", height=.05, size=9, size_start=.06, size_ease=4, fade_out=.7, toon=.7), refraccion(8, .55, .6),
                                 humo_toon(18, 1.5, ("#fff4dc", "#e8c88a", "#b08a50"), speed=7)], 0, 0, 0, .6), {})], (.6, 10, 2.6, 14), cat=AN,
      extra=[L("Sello del suelo", "Aviso y permanencia.", "Sello pétreo", base=dict(UNA, lifetime=3, fade_in=.08), render="Suelo", height=.03, size=6, size_start=.3, size_ease=9, spin=14, fade_out=.2),
             L("Monolito", "Roca que cae.", "Bloque de roca", c=("#d8a85a", "#c89848", "#c89848"), base=dict(UNA, lifetime=.7, speed=2), direction="Abajo", spread=0, gravity=26, height=8.6, render="Bloque", size=2, aspect=1.7, size_start=.5, size_ease=5, fade_out=0),
             L("Sello del monolito", "Viaja con él.", "Sello pétreo", base=dict(UNA, lifetime=.7, speed=2), direction="Abajo", spread=0, gravity=26, height=7, render="Suelo", size=3, size_start=.3, size_ease=5, spin=200, fade_out=0)])

P("Mariposas carmesí", AN, "Mariposas de fuego que orbitan y se deshacen. Estudia la elegancia de los personajes de Genshin Impact.", 5, [
    "La animación de aleteo son solo cuatro cuadros repetidos muchas veces.",
    "Giro orbital y turbulencia: vuelan, no flotan.",
    "Pétalos y brasas en la misma gama. Un acento de color basta.",
], ["Almas: celeste y blanco, moviéndose hacia arriba.", "Putrefacción: rojo y dorado con humo."],
  suelo(3.4, "#ff3a2a", .9),
  L("Mariposas", "Protagonistas.", "Mariposa de luz", amount=14, lifetime=3.6, lifetime_random=.2, shape="Anillo", radius=.95, shape_height=1.5, height=.3, speed=.35, spread=30, orbit=.16, turbulence=.6, turbulence_scale=.8, size=.42, size_random=.45, angle_random=.12, flipbook=9, fade_in=.15, fade_out=.25),
  L("Pétalos", "Relleno suave.", "Pétalo de cerezo", c=("#ff9a8a", "#e8402a", "#a01a1a"), amount=22, lifetime=3.6, shape="Anillo", radius=1, shape_height=1.6, speed=.3, orbit=.12, turbulence=.6, size=.13, angle_random=1, spin=130, fade_in=.15, fade_out=.25),
  L("Brasas", "Rastro.", "Punto de luz", c=("#ffe0c0", "#ff5a2a", "#a01a10"), amount=44, lifetime=2, shape="Anillo", radius=.9, shape_height=1.2, speed=.7, orbit=.2, turbulence=.4, size=.05, size_end=0, emission_power=4),
  L("Estelas", "Vuelo.", "Resplandor cálido", c=("#ffd0b0", "#ff4a2a", "#a01020"), amount=5, lifetime=2.4, shape="Anillo", radius=1, shape_height=1.2, height=.3, speed=.4, orbit=.45, render="Estela", stretch=.5, size=.08, fade_in=.2, fade_out=.3, opacity=1, emission_power=2.5),
  view=(4.4, 4.2, 1.15, 8))

combo("Ola estilizada", "Muro de agua en bandas planas que rompe sobre el enemigo. Estudia el agua de Genshin y Zelda.", [
    "El agua de dibujos necesita tres tonos: espuma blanca, medio y profundo.",
    "Un arco de pie forma la ola; su barrido la hace avanzar.",
    "La espuma final son nubes blancas que se encogen, no que se desvanecen.",
], ["Curación: más lenta, verde agua y con burbujas."],
      [(.22, golpe("Rompiente", [
          humo_toon(20, 1.1, ("#ffffff", "#d0f0ff", "#8ac8f0"), speed=6),
          L("Gotas", "Vuelven a caer.", "Gota de agua", c=("#ffffff", "#8ad4ff", "#3a8ae0"), base=dict(GOLPE, direction="Arriba", spread=48, drag=.4, size_end=.5), render="Estirada", amount=60, lifetime=1, height=.4, speed=7, speed_random=.6, gravity=13, size=.2, size_random=.6, stretch=.03, toon=1, collision="Se posa"),
          L("Ondas", "Suelo mojado.", "Anillo limpio", c=("#ffffff", "#8ad4ff", "#3a8ae0"), base=dict(UNA, amount=3, lifetime=.9, explosiveness=.6), render="Suelo", height=.03, size=5, size_start=.1, size_ease=2.5, fade_out=.6, toon=.8, emission_power=1.2),
          L("Burbujas", "Residuo.", "Burbuja", base=dict(GOLPE, direction="Arriba", spread=50, drag=3, size_end=1), amount=16, lifetime=1.5, height=.6, speed=3, gravity=-.6, size=.28, size_random=.7, fade_out=.05)], .05, .4, .08), {})], (.24, 6, 1, 14, 24), cat=AN,
      extra=[L("Ola", "Cuerpo con espuma.", "Ola japonesa", base=dict(UNA, lifetime=.7), render="Arco", pos_x=-1, height=1.1, roll=90, size=4, arc=230, thickness=.75, sweep=.4, tile_x=2, scroll_x=-1, fade_out=.25),
             L("Ola trasera", "Profundidad.", "Ola japonesa", c=("#c8ecff", "#2a7ad0", "#12307a"), base=dict(UNA, lifetime=.75), delay=.04, render="Arco", pos_x=-1.2, pos_z=-.35, height=1.1, roll=84, size=4.5, arc=220, thickness=.7, sweep=.4, tile_x=2, fade_out=.25)])

combo("Cruz descendente", "Una cruz de luz se contrae y tres pilares caen en triángulo. Estudia las definitivas de Wuthering Waves.", [
    "La cruz se encoge mientras brilla más: acumular es contraer.",
    "Los tres impactos forman un triángulo y caen con un ritmo desigual.",
    "El suelo se oscurece con refracción y el remate usa un fotograma de impacto.",
], ["Cambia los pilares por «Espada espectral»."],
      [(.85 + d, golpe("Pilar", [
          L("Pilar de luz", "Cae y se afina.", "Columna de luz", c=("#ffffff", "#ffe08a", "#5a9aff"), base=dict(UNA, lifetime=.6), render="Cilindro", size=1.1, size_end=.1, size_ease=.6, aspect=5, tile_x=2, scroll_y=-3, fade_out=.3, emission_power=2.6),
          L("Sello", "Contacto.", "Sello lunar", c=("#ffffff", "#ffe08a", "#5a9aff"), base=dict(UNA, lifetime=1.2), render="Suelo", height=.02, size=2.6, size_start=.2, size_ease=8, spin=40, fade_out=.5),
          chispas(DORADO, 20, 7, .2, direction="Arriba", spread=60)], 0, .3, .04), dict(x=x, z=z)) for d, x, z in ((0, -1.3, .8), (.12, 1.3, .8), (.3, 0, -1.2))]
      + [(1.55, remate(DORADO, 6.5, .9, .18, "Juicio", shards=False, flash=.8), {})], (1.02, 8.5, 1.8, 16), cat=AN,
      extra=[L("Cruz", "Carga que se contrae.", "Cruz de luz", base=dict(UNA, lifetime=.9, fade_in=.25), height=3, size=5.5, size_end=.25, size_ease=1.6, fade_out=.08),
             L("Partículas", "Convergen en la cruz.", "Polvo de hadas", c=("#ffffff", "#ffe08a", "#5a9aff"), base=dict(UNA, amount=50, lifetime=.7, explosiveness=.5), shape="Superficie de esfera", radius=2.2, height=3, direction="Hacia dentro", spread=0, speed=3, size=.2, fade_in=.2)])

combo("Impacto anime", "Golpe definitivo con líneas de velocidad y nubes planas. Estudia los impactos de Zenless Zone Zero y Honkai.", [
    "Formas grandes, planas y con borde duro. Nada de humo realista.",
    "Las líneas radiales llevan la mirada al centro.",
    "Fotograma de impacto, pausa larga y después todo se encoge.",
], ["Úsalo como último golpe de cualquier combo."],
      [(.08, golpe("Impacto", [
          L("Líneas de velocidad", "Encuadran el golpe.", "Líneas de velocidad", base=dict(UNA, lifetime=.3), height=1.2, size=9, size_start=1.2, size_end=.9, spin=30, fade_out=.3),
          L("Estallido", "Bola plana.", "Bola de fuego anime", c=("#fffce0", "#ffd23a", "#ff5a2a"), base=dict(UNA, lifetime=.5), height=1.2, size=3.6, size_start=.4, size_ease=5, fade_out=0, erosion=1, erosion_soft=.03),
          L("Estrella", "Forma gráfica.", texture="estrella_mira", blend="Aditiva", c=BLANCO, base=dict(UNA, lifetime=.22), height=1.2, size=5.5, size_end=.2, angle=20, fade_out=0, toon=1, emission_power=2.5),
          humo_toon(16, 1.3, ("#ffffff", "#ffe8b8", "#e8a860"), height=1.1, speed=8, shape="Superficie de esfera", direction="Hacia fuera"), refraccion(7, .4, 1.2),
          chispas(DORADO, 30, 14, 1.2, spread=180, size=.12, stretch=.04)], 0, 1, .2, .9), {})], (.2, 6, 1.2, 6), cat=AN)

# ============================================================ ESTILO SOULSLIKE
combo("Desvío perfecto", "Choque de espadas con lluvia de chispas naranjas. Estudia los desvíos de Sekiro.", [
    "El destello es enorme y dura un parpadeo: así el jugador sabe que acertó.",
    "Muchísimas chispas finas, muy rápidas, que botan en el suelo.",
    "Un anillo de refracción transmite la vibración del metal.",
    "La pausa es corta: el combate no debe detenerse.",
], ["Desvío normal: mitad de chispas y sin refracción.", "Tres seguidos: en «Combo», pulsa «Repetir» dos veces."],
      [(.05, golpe("Choque", [
          L("Destello", "Confirmación inmediata.", "Destello de golpe", c=("#fffdf0", "#ffc060", "#ff6a14"), base=dict(UNA, lifetime=.12), height=1.35, size=3.2, fade_out=.5, emission_power=4.5),
          L("Lente", "Filo contra filo.", "Lente cinematográfica", c=("#fffdf0", "#ffb050", "#ff6a14"), base=dict(UNA, lifetime=.2), height=1.35, size=4.4, size_end=.3, angle=32, fade_out=.6),
          chispas(("#fff8e0", "#ffa838", "#e8480a"), 130, 12, 1.35, spread=110, direction="Arriba", lifetime=1, size=.04, stretch=.045, drag=1.2),
          chispas(("#fff8e0", "#ffc870", "#ff7a1c"), 34, 20, 1.35, spread=180, lifetime=.22, size=.05, stretch=.06, drag=5),
          refraccion(3.4, .3, 1.35, power=1.3), L("Humo", "Rastro mínimo.", "Jirones de humo", base=dict(GOLPE, size_end=2), height=1.35, amount=5, lifetime=.7, speed=1.4, size=.5, angle_random=1, fade_out=.8, opacity=.25)], 0, .35, .07), {})], (.2, 4.6, 1.2, 5), cat=SO)

combo("Golpe de gracia", "Estocada mortal en rojo y negro. Estudia las ejecuciones de Sekiro.", [
    "Primero, un punto rojo: indica dónde se clavará la hoja.",
    "La estocada es una sola línea limpia; la violencia llega después.",
    "Tinta roja estilizada en lugar de sangre realista: más elegante y más fácil de publicar.",
    "Pausa muy larga: es el momento de mayor premio.",
], ["Sin sangre: usa pétalos rojos en su lugar.", "Edad para todos: cambia el rojo por blanco."],
      [(.5, estocada(CARMESI, "Estocada", size=.7, length=7, rings=0, shake=.4, stop=.24, n=20), {}),
       (.62, golpe("Tinta", [
           L("Manchas", "Salpicadura gráfica.", "Mancha de tinta", c=SANGRE, base=dict(UNA, amount=4, lifetime=.7, explosiveness=.9, size_random=.4), pos_x=.4, height=1.25, size=2.6, size_start=.3, size_ease=7, angle_random=1, fade_out=.2),
           L("Trazo", "Dirección del corte.", "Pincelada", c=SANGRE, base=dict(UNA, lifetime=.7), pos_x=.9, height=1.3, size=3.8, size_start=.5, size_ease=7, fade_out=.2),
           L("Gotas", "Caen con peso.", "Gota de agua", c=SANGRE, base=dict(GOLPE, direction="Adelante", spread=40, drag=.5, size_end=.6), render="Estirada", amount=60, lifetime=1.1, height=1.25, speed=7, speed_random=.7, gravity=12, size=.1, size_random=.7, stretch=.03, collision="Se posa", emission_power=.9)], 0, .3, .05), {})], (.72, 5, 1.2, 6, 14), cat=SO,
      extra=[L("Punto vital", "Aviso.", "Punto de luz", c=("#ffd0c8", "#ff2a1a", "#a00a0a"), base=dict(UNA, lifetime=.5, fade_in=.1), height=1.25, size=.9, size_end=.3, flicker=.5, fade_out=.05),
             L("Aro", "Se cierra sobre el punto.", "Anillo limpio", c=CARMESI, base=dict(UNA, lifetime=.45), height=1.25, size=2.4, size_start=1, size_end=.1, fade_out=.05)])

combo("Aviso mortal", "Símbolo rojo que advierte de un ataque imbloqueable. Estudia los avisos de peligro de Sekiro.", [
    "Un aviso debe leerse en 0.2 s: un símbolo, un color y contraste máximo.",
    "Aparece grande y se asienta, en vez de crecer: capta la mirada de inmediato.",
    "Se coloca sobre la cabeza, donde no lo tapa el ataque.",
], ["Diseña tu propio símbolo con «Runas flotantes».", "Acompáñalo siempre de un sonido: no todo el mundo distingue el rojo."],
      [(.02, golpe("Aviso", [
          L("Símbolo", "Mensaje.", "Aviso de peligro", base=dict(UNA, lifetime=.95), height=2.5, size=1.3, size_start=1.9, size_end=1, size_ease=9, fade_out=.2),
          L("Resplandor", "Contraste.", "Resplandor cálido", c=("#ff5a4a", "#d0100a", "#5a0205"), base=dict(UNA, lifetime=.95), height=2.5, size=3, fade_out=.4, opacity=.6),
          L("Tinta", "Fondo oscuro.", "Mancha de tinta", base=dict(UNA, lifetime=.9), height=2.5, size=2.4, size_start=.4, size_ease=9, opacity=.7, fade_out=.3),
          L("Aura", "Quién ataca.", "Fuego espectral", c=("#ff8a7a", "#d0180a", "#3a0204"), base=dict(UNA, amount=6, lifetime=.8, explosiveness=.5, size_random=.3), shape="Anillo", radius=.35, height=.9, size=1.1, aspect=2, fade_out=.5)], 0, .15, 0), {})], (.35, 5, 1.6, 5), cat=SO)
_a = by_name("Aviso mortal")["layers"]
_a.insert(0, _a.pop(2))       # la tinta va detrás del símbolo

P("Cometa celeste", SO, "Haz colosal de energía estelar. Estudia los grandes conjuros de haz de Elden Ring.", 4, [
    "Tres cilindros, uno dentro de otro: funda azul, cuerpo celeste y núcleo blanco.",
    "Una esfera de carga tapa el origen; nunca enseñes dónde empieza un cilindro.",
    "Estrellas que viajan junto al haz le dan velocidad y escala.",
], ["Versión corta: baja la proporción a la mitad.", "Prohibida: rojo oscuro con «Llama negra» en el origen."],
  L("Funda", "Halo exterior.", "Haz de láser", c=("#8ac8ff", "#2a5aff", "#1a1ad0"), base=dict(LUZ, lifetime=.8), render="Cilindro", pos_x=-2.4, height=1.4, tilt=-90, size=1.5, aspect=5, taper=1.25, tile_x=3, emission_power=1.5),
  L("Cuerpo", "Color principal.", "Haz de láser", c=("#ffffff", "#7ad4ff", "#2a7aff"), base=dict(LUZ, lifetime=.6), render="Cilindro", pos_x=-2.4, height=1.4, tilt=-90, size=.95, aspect=7.9, taper=1.2, tile_x=2, scroll_y=5, emission_power=2.6),
  L("Núcleo", "Blanco.", "Haz de láser", c=BLANCO, base=dict(LUZ, lifetime=.5), render="Cilindro", pos_x=-2.4, height=1.4, tilt=-90, size=.45, aspect=16.7, taper=1.2, scroll_y=6, emission_power=5),
  L("Estrellas", "Velocidad.", texture="estrella_fina", c=("#ffffff", "#8ad4ff", "#3a6aff"), amount=60, lifetime=.6, shape="Esfera", radius=.75, pos_x=-2.4, height=1.4, direction="Adelante", spread=3, speed=12, size=.35, size_random=.7, size_end=.3, angle_random=1, emission_power=2.5),
  L("Estelas", "Líneas largas.", "Resplandor frío", amount=14, lifetime=.6, shape="Esfera", radius=.7, pos_x=-2.4, height=1.4, direction="Adelante", spread=2, speed=13, render="Estela", stretch=.16, size=.1, opacity=1, emission_power=2.5),
  L("Esfera de origen", "Tapa el inicio.", "Nebulosa", c=("#ffffff", "#7ad4ff", "#1a2ad0"), base=dict(BUCLE, lifetime=1), pos_x=-2.4, height=1.4, size=2.6, spin=90, emission_power=2),
  L("Destello de origen", "Punto más brillante.", texture="brillo_lente", c=("#ffffff", "#a8e0ff", "#3a7aff"), base=dict(LUZ, lifetime=.5), pos_x=-2.4, height=1.4, size=3.4, spin=40, emission_power=2.4),
  L("Suelo iluminado", "Asienta el haz.", "Resplandor frío", base=LUZ, render="Suelo", pos_x=.8, height=.02, size=9, aspect=.4, opacity=.7),
  view=(3, 9.5, 1.5, 9, 20))

P("Llama negra", SO, "Fuego negro con bordes encendidos. Estudia las llamas malditas de Elden Ring y Dark Souls.", 4, [
    "Lo negro no brilla: usa mezcla Alfa y colores casi negros en los bordes.",
    "El degradado por calor va al revés: negro donde la llama es densa y rojo en el borde.",
    "Un contorno rojo detrás separa la llama de la noche.",
], ["Arma imbuida: tamaño pequeño y emisor sobre la hoja.", "Pruébalo con fondo claro: ahí gana mucho."],
  L("Contorno", "Separa del fondo.", "Llama desgarrada", c=("#ff8a6a", "#a01a14", "#2a0406"), base=BUCLE, size=2.5, aspect=1.6, height=1.6, opacity=.55, emission_power=1.5),
  llama("Llama oscura", "Cuerpo.", "Llama negra", 1.6, 2, 1.35),
  llama("Llama oscura menor", "Asimetría.", "Llama negra", 1, 2, .85, pos_x=.4, pos_z=.15, lifetime=1.8),
  llama("Llama oscura izquierda", "Equilibrio.", "Llama negra", .8, 2, .7, pos_x=-.4, pos_z=.12, lifetime=2.1),
  L("Ceniza", "Asciende sin brillo.", "Bits digitales", blend="Alfa", c=("#2a2028", "#140e14", "#050305"), amount=44, lifetime=2.4, shape="Disco", radius=.5, height=.3, speed=1.4, turbulence=.7, size=.1, size_end=0, angle_random=1, emission_power=1),
  L("Ascuas", "Únicos puntos de color.", "Punto de luz", c=("#ffe8e0", "#ff4a2a", "#7a0a08"), amount=14, lifetime=2, shape="Disco", radius=.4, height=.4, speed=1.3, turbulence=.7, size=.05, size_end=0, emission_power=4),
  suelo(4, "#b02018", .8),
  view=(4, 5, 1.3, 6))

combo("Flor escarlata", "Una flor de podredumbre se abre y estalla en mariposas. Estudia las floraciones de Elden Ring.", [
    "Los pétalos son arcos inclinados repartidos en círculo, no una imagen.",
    "Belleza y amenaza: movimiento lento, color enfermizo.",
    "Tras el estallido queda niebla roja: el peligro no termina con el golpe.",
], ["Flor sagrada: dorado y plumas.", "Trampa: deja solo la niebla y las mariposas en modo Continuo."],
      [(1.0, golpe("Estallido escarlata", [
          L("Fogonazo", "Apertura.", "Destello de golpe", c=("#fff0e0", "#ff6a3a", "#c0101a"), base=dict(UNA, lifetime=.25), height=1, size=7, fade_out=.7),
          L("Niebla", "Peligro persistente.", "Nube densa", c=("#d83a2a", "#a01a1c", "#5a0c12"), base=dict(GOLPE, drag=2.5, size_end=1.6), amount=26, lifetime=2.6, height=.7, shape="Anillo", radius=.5, speed=5, size=1.7, size_start=.4, angle_random=1, spin=12, fade_out=.6, opacity=.5),
          L("Mariposas", "Firma del efecto.", "Mariposa de luz", c=("#fff0c8", "#ff8a4a", "#c01a1a"), base=dict(GOLPE, drag=2, size_end=.6), amount=34, lifetime=2.6, height=1, speed=4.5, speed_random=.6, gravity=-.5, turbulence=.9, size=.4, size_random=.5, angle_random=.2, flipbook=8, fade_out=.3),
          L("Onda", "Alcance.", "Onda de choque", c=("#ffd8b8", "#ff4a2a", "#8a0a14"), base=dict(UNA, lifetime=.6), render="Suelo", height=.05, size=8, size_start=.08, size_ease=4, fade_out=.7), refraccion(7, .5, .9)], 0, .7, .15), {})],
      (.86, 7, 1.2, 16), cat=SO,
      extra=[_petalo(k, 360 * j / n + 18 * k, tilt, size) for k, (n, tilt, size) in enumerate(((9, 12, 1.5), (7, 38, 1.35), (5, 64, 1.05))) for j in range(n)]
      + [L("Polen", "Anticipación.", "Punto de luz", c=("#fff0c8", "#ff9a4a", "#c01a1a"), base=dict(UNA, amount=40, lifetime=.9, explosiveness=.6), shape="Anillo", radius=1.8, height=.4, shape_height=1, direction="Hacia dentro", spread=0, speed=2, orbit=.2, size=.07, fade_in=.3)])

combo("Pulso gravitatorio", "Rocas que levitan y se desploman con energía violeta. Estudia la magia de gravedad de Elden Ring.", [
    "Dos tiempos: gravedad negativa que levanta y después caída violenta.",
    "La lente de refracción curva el aire y vende la distorsión.",
    "Los rayos violetas oscuros conectan las rocas con el centro.",
], ["Atracción: cambia la dirección de las rocas a «Hacia dentro».", "Repulsión: súbeles la velocidad y quita la gravedad."],
      [(1.15, crater(4.6, .5, .32, "Suelo arcano", life=2.2, blocks=24, small=50, power=7, hit_shake=.9, stop=.18, dust=("#8a7aa8", "#5e5078", "#3a3050"), name="Colapso"), {}),
       (1.15, golpe("Onda oscura", [L("Onda", "Límite.", "Onda de choque", c=VIOLETA, base=dict(UNA, lifetime=.55), render="Suelo", height=.05, size=8, size_start=.06, size_ease=4, fade_out=.7), refraccion(7.5, .5, .8, power=2.2),
                                    L("Estallido", "Centro.", "Nebulosa", base=dict(UNA, lifetime=.6), height=.9, size=4, size_start=.3, size_ease=4, fade_out=.6)], 0, 0, 0), {})], (.85, 6.6, 1.4, 12), cat=SO,
      extra=[L("Lente", "Curva el espacio.", "Lente de refracción", base=dict(UNA, lifetime=1.15, fade_in=.3), height=1.6, size=4.6, fade_out=.05, emission_power=2.4),
             L("Rocas que levitan", "Desafían el peso.", "Bloque de roca", c="#6a5a78", base=dict(UNA, amount=22, lifetime=1.15, explosiveness=.8, size_random=.6), render="Bloque", shape="Disco", radius=2, height=.1, direction="Arriba", spread=6, speed=.4, gravity=-3.6, size=.55, size_start=.4, size_ease=6, angle_random=1, spin=70, fade_out=0),
             L("Núcleo", "Origen de la fuerza.", "Nebulosa", base=dict(UNA, lifetime=1.15, fade_in=.2), height=1.7, size=1.9, spin=120, fade_out=.05),
             L("Arcos", "Unen rocas y centro.", "Descarga ramificada", c=VIOLETA, base=dict(UNA, amount=9, lifetime=.3, explosiveness=0), shape="Esfera", radius=.5, height=1.6, size=2.6, angle_random=1, fade_out=.4),
             L("Círculo", "Zona afectada.", "Sello lunar", c=VIOLETA, base=dict(UNA, lifetime=1.2, fade_in=.15), render="Suelo", height=.02, size=4.6, spin=-40, fade_out=.1)])

_esp = [(-1.5, .9), (1.4, 1.1), (.2, -1.6), (-1.1, -1.1), (1.6, -.6), (-.2, 1.7), (0, 0)]
combo("Juicio dorado", "Espadas sagradas que caen sobre un sello. Estudia los encantamientos dorados de Elden Ring.", [
    "El sello y los rayos de luz anuncian el lugar mucho antes del daño.",
    "Las espadas caen una a una y la última, en el centro, es el doble de grande.",
    "Cada espada queda clavada un momento: el escenario conserva el recuerdo.",
], ["Lluvia continua: añade más golpes con «Repetir».", "Hielo: tono celeste y copos."],
      [(.75 + .13 * i + (.3 if i == 6 else 0), golpe("Espada", [
          L("Espada que cae", "Entra a toda velocidad.", "Espada espectral", c=DORADO, base=dict(UNA, lifetime=.16, speed=30), direction="Abajo", spread=0, render="Estirada", height=5.6, size=.9, aspect=2.6, stretch=.01, fade_out=0),
          L("Espada clavada", "Permanece y se deshace.", "Espada espectral", c=DORADO, base=dict(UNA, lifetime=.9), delay=.15, height=1.05, angle=180, size=.9, aspect=2.6, erosion=.9, fade_out=.3),
          L("Contacto", "Golpe de luz.", "Onda de choque", c=DORADO, base=dict(UNA, lifetime=.4), delay=.15, render="Suelo", height=.03, size=2.4, size_start=.1, size_ease=4, fade_out=.7),
          chispas(DORADO, 12, 6, .2, .15, direction="Arriba", spread=55)], .15, .15 + .1 * (i == 6), .02), dict(x=x, z=z, scale_by=1.9 if i == 6 else 1)) for i, (x, z) in enumerate(_esp)]
      + [(2.0, remate(DORADO, 7, 1, .2, "Sentencia", shards=False), {})], (1.5, 9, 2, 16), cat=SO,
      extra=[L("Sello", "Aviso.", "Sello floral", c=DORADO, base=dict(UNA, lifetime=2.4, fade_in=.12), render="Suelo", size=6, size_start=.4, size_ease=7, spin=14, fade_out=.15),
             L("Rayos de luz", "Bajan del cielo.", "Rayos de sol", base=dict(UNA, amount=7, lifetime=2.2, fade_in=.25, size_random=.4), shape="Disco", radius=2, height=2.6, size=1.6, aspect=3.4, fade_out=.3, opacity=.35),
             L("Motas doradas", "Ascienden.", "Punto de luz", c=DORADO, base=dict(UNA, amount=60, lifetime=1.6, explosiveness=.3), shape="Disco", radius=2.6, speed=1, direction="Arriba", spread=5, size=.08, fade_in=.2, fade_out=.5)])

combo("Lanza del dragón", "Relámpago rojo sujeto como una lanza y clavado en el suelo. Estudia los rayos dracónicos de Elden Ring.", [
    "El rayo rojo se distingue al instante del azul: el color comunica el origen.",
    "Se forma en la mano, viaja en línea recta y estalla en ramas por el suelo.",
    "Un segundo rayo cae del cielo sobre el mismo punto.",
], ["Azul clásico: gira el tono -140°."],
      [(.5, estocada(("#fff0e8", "#ff6a3a", "#c0141a"), "Lanza", size=1.1, length=5.5, rings=2, shake=.5, stop=.1, n=50, height=1), {}),
       (.68, golpe("Rayo del cielo", [
           L("Rayo", "Castigo.", "Relámpago grueso", c=("#fff4ee", "#ff7a4a", "#c0141a"), base=dict(UNA, amount=6, lifetime=.32, explosiveness=.4, size_random=.3), height=2.8, size=1.4, aspect=3.8, fade_out=.4, emission_power=3),
           L("Ramas", "Recorren el suelo.", "Descarga ramificada", c=("#fff4ee", "#ff6a3a", "#c0141a"), base=dict(UNA, amount=10, lifetime=.6, explosiveness=.3), render="Suelo", shape="Disco", radius=1.4, height=.03, size=2.8, angle_random=1, fade_out=.5),
           L("Grietas", "Daño.", "Grietas de lava", c=("#ffe0d0", "#ff4a2a", "#6a0810"), base=dict(UNA, lifetime=1.6), render="Suelo", size=4, size_start=.4, size_ease=8, fade_out=.6),
           refraccion(6, .45, .8), chispas(("#fff4ee", "#ff6a3a", "#c0141a"), 60, 10, .3, direction="Arriba", spread=75)], 0, .8, .14, .5), {})], (.78, 7.6, 1.8, 10, 20), cat=SO,
      extra=[L("Lanza en la mano", "Se forma.", texture="haz_electrico", c=("#fff0e8", "#ff6a3a", "#c0141a"), base=dict(UNA, lifetime=.5, fade_in=.3), pos_x=-1.5, height=1.7, size=.6, aspect=4.6, angle=70, fade_out=.05, flicker=.4, emission_power=3.5),
             L("Chispazos", "Inestable.", "Descarga ramificada", c=("#fff0e8", "#ff6a3a", "#c0141a"), base=dict(UNA, amount=6, lifetime=.25, explosiveness=0), pos_x=-1.5, height=1.7, size=1.6, angle_random=1)])

P("Luz de gracia", SO, "Hebras doradas que nacen del suelo e invitan a descansar. Estudia los puntos de descanso de Elden Ring.", 6, [
    "Un lugar seguro es lento, cálido y pequeño. Nada parpadea.",
    "Las hebras son estelas con giro muy suave que salen todas del mismo punto.",
    "Las motas flotan hacia una dirección: también sirven para guiar al jugador.",
], ["Guía: inclina las motas hacia el objetivo.", "Punto de control de ciencia ficción: celeste y hexágonos."],
  suelo(3.4, "#ffc860", .9),
  L("Hebras", "Forma característica.", "Resplandor cálido", c=("#fffbe8", "#ffd878", "#e09a2a"), amount=12, lifetime=3.2, radius=.05, shape="Disco", speed=.5, speed_random=.5, spread=42, orbit=.05, turbulence=.6, turbulence_scale=.9, render="Estela", stretch=1.5, size=.05, fade_in=.2, fade_out=.4, opacity=1, emission_power=2.6),
  L("Corazón", "Punto de origen.", "Punto de luz", c=("#fffbe8", "#ffd878", "#e09a2a"), base=dict(LUZ, lifetime=2), height=.15, size=.7),
  L("Halo", "Calidez.", "Resplandor cálido", c=("#fff0c0", "#ffc860", "#c0780a"), base=dict(LUZ, lifetime=2.4), height=.5, size=2.6, opacity=.4),
  L("Motas", "Guían la mirada.", "Punto de luz", c=("#fffbe8", "#ffd878", "#e09a2a"), amount=26, lifetime=4, shape="Disco", radius=.5, shape_height=.5, speed=.28, turbulence=.5, size=.05, fade_in=.25, fade_out=.4),
  view=(5.4, 3, .6, 8))

# ============================================================= ACCIÓN Y LEYENDAS
_cd = [(18, 0), (-34, 40), (62, -30), (-8, 80), (40, 120), (-58, -70), (5, -110), (-22, 150), (75, 10)]
combo("Corte dimensional", "Tajos invisibles que rompen el espacio en pedazos. Estudia las técnicas de katana de Devil May Cry 5.", [
    "Primero las líneas, muy finas y casi a la vez: el ojo no puede seguirlas.",
    "Una esfera de refracción contiene la escena: es el espacio que se dobla.",
    "Hay un silencio de 0.35 s, como al envainar la espada, y todo se rompe de golpe.",
    "El cristal roto y los fragmentos cuentan que lo cortado fue el aire.",
], ["Alarga o acorta el silencio: es lo que más cambia la sensación.", "Versión pequeña: escala 0.5 y solo cuatro líneas."],
      [(.3 + .035 * i, golpe("Línea", [L("Línea de corte", "Fina y larguísima.", texture="chispa", c=("#ffffff", "#8ac0ff", "#3a5aff"), base=dict(UNA, lifetime=.75 - .035 * i), height=1.4 + .22 * ((i * 7) % 5 - 2), size=.2, aspect=30, angle=a + 90, size_start=1.4, size_end=.35, fade_out=.12, emission_power=4.5, core=.8)], 0, .04, 0), dict(x=.25 * ((i * 3) % 5 - 2))) for i, (a, _) in enumerate(_cd)]
      + [(1.05, golpe("Ruptura", [
          L("Cristal", "El espacio se agrieta.", "Espacio roto", base=dict(UNA, lifetime=.5), height=1.4, size=5.6, size_start=.8, size_ease=7, fade_out=.6),
          L("Fogonazo", "Liberación.", "Destello de golpe", c=CELESTE, base=dict(UNA, lifetime=.18), height=1.4, size=6, fade_out=.6),
          poligonos(CELESTE, 90, 0, 9), refraccion(8, .5, 1.4, power=2.6), chispas(CELESTE, 60, 13, 1.4, spread=180)], 0, 1, .22, .95), {})], (.72, 7, 1.4, 6), cat=AC,
      extra=[L("Esfera espacial", "El aire se curva.", "Lente de refracción", base=dict(UNA, lifetime=.8, fade_in=.15), delay=.22, height=1.4, size=5.4, fade_out=.05, emission_power=2.2),
             L("Borde", "Límite azul.", "Agua ondulante", c=("#c8e0ff", "#4a7aff", "#1a2ac0"), base=dict(UNA, lifetime=.8, fade_in=.15), delay=.22, render="Esfera", height=1.4, size=4.6, fresnel=1, fade_out=.05, emission_power=2)] + carga(CELESTE, .3))

combo("Espadas espectrales", "Un anillo de hojas de luz que se clava en el enemigo. Estudia las espadas invocadas de Devil May Cry.", [
    "Aparecen una a una alrededor: el jugador entiende la amenaza.",
    "Pausa breve apuntando y disparo casi simultáneo.",
    "Al romperse, dejan cristales azules.",
], ["Círculo giratorio defensivo: no las lances y añade «Giro orbital».", "Dagas doradas: tono 180° y mitad de tamaño."],
      [(.75 + .03 * i, golpe("Hoja", [
          L("Hoja en vuelo", "Hacia el centro.", "Espada espectral", base=dict(UNA, lifetime=.12, speed=15), pos_x=-1.9, height=1.2, direction="Adelante", spread=0, render="Estirada", size=.6, aspect=2.4, stretch=.01, fade_out=0),
          L("Impacto", "Contacto.", "Destello de golpe", c=CELESTE, base=dict(UNA, lifetime=.12), delay=.11, height=1.2, size=1.6, angle_random=1, fade_out=.6)], .11, .1, .008), dict(yaw=45 * i - 180)) for i in range(8)]
      + [(1.15, golpe("Fractura", [poligonos(CELESTE, 60, 0, 6), refraccion(4.6, .4, 1.2), L("Anillo", "Cierre.", "Anillo limpio", c=CELESTE, base=dict(UNA, lifetime=.4), height=1.2, size=3, size_start=.1, size_ease=4, fade_out=.7)], 0, .5, .1), {})], (.6, 6.4, 1.2, 24), cat=AC,
      extra=[L(f"Hoja {i + 1}", "Aparece y apunta al centro.", "Espada espectral", base=dict(UNA, lifetime=.75 + .03 * i - .05 * i, fade_in=.15, speed=.02), delay=.05 * i, pos_x=-1.9 * c, pos_z=1.9 * s, yaw=45 * i - 180 if i else -180, height=1.2, direction="Adelante", spread=0, render="Estirada", size=.6, aspect=2.4, size_start=.2, size_ease=8, stretch=0, fade_out=0)
             for i, (c, s) in enumerate(((-1, 0), (-.7071, -.7071), (0, -1), (.7071, -.7071), (1, 0), (.7071, .7071), (0, 1), (-.7071, .7071)))])

combo("Aliento de agua", "Tajos envueltos en olas de grabado japonés. Estudia las técnicas de agua de Demon Slayer.", [
    "La ola tiene franjas planas y garras de espuma, como los grabados ukiyo-e.",
    "Preparación larga, golpe de un instante y relajación larga: el ritmo de la animación.",
    "Un tercer tajo circular cierra la secuencia con un fotograma de impacto.",
], ["Combínalo con «Aliento de llamas» para un duelo de elementos.", "Más dibujo: baja la velocidad de reproducción de tu animación a 12 fps."],
      [(t, golpe(n, [
          L("Ola", "Agua que sigue la hoja.", "Ola japonesa", base=dict(UNA, lifetime=.8), render="Arco", pos_x=-1, height=1.2, roll=ro, size=sz, arc=ar, thickness=.6, sweep=.35, tile_x=2 if ar < 300 else 3, fade_out=.2, spin=-50),
          L("Ola profunda", "Segundo tono detrás.", "Ola japonesa", c=("#b8e4ff", "#2a6ac0", "#0e2464"), base=dict(UNA, lifetime=.85), delay=.03, render="Arco", pos_x=-1.05, height=1.16, roll=ro, size=sz * 1.1, arc=ar, thickness=.45, sweep=.36, tile_x=2, fade_out=.2, spin=-50),
          L("Filo", "Línea de la espada.", "Filo celeste", c=BLANCO, base=dict(UNA, lifetime=.3), render="Arco", pos_x=-1, height=1.2, roll=ro, size=sz * .9, arc=ar, thickness=.06, sweep=.5, fade_out=.6, emission_power=3),
          L("Espuma", "Gotas grandes.", texture="punto", blend="Alfa", c=("#ffffff", "#d8f0ff", "#8ac4f0"), base=dict(GOLPE, direction="Adelante", spread=70, drag=2, size_end=0), amount=30, lifetime=.8, delay=.08, height=1.2, speed=6, gravity=7, size=.2, size_random=.7, toon=1, core=0)], .08, sh, st, fl), {})
       for t, n, ro, sz, ar, sh, st, fl in ((.3, "Primera ola", -30, 3.8, 200, .2, .06, 0), (.75, "Segunda ola", 150, 4, 200, .25, .06, 0), (1.45, "Rueda de agua", 90, 4.8, 350, .7, .16, .7))], (1.72, 6.4, 1.3, 10, 14), cat=AC,
      extra=carga(CELESTE, .3))

combo("Aliento de llamas", "Embestida con fuego de bandas planas. Estudia las técnicas de llama de Demon Slayer.", [
    "El tajo arde: llamas anime que nacen a lo largo del arco.",
    "Tres tonos bien separados y un filo casi blanco.",
    "La llama se consume encogiéndose, no volviéndose transparente.",
], ["Tigre o dragón: dibuja la silueta con un segundo combo de arcos."],
      [(.35, golpe("Llamarada", [
          L("Arco de fuego", "Cuerpo del tajo.", "Llamas en columna", c=("#fff6c8", "#ff9a2a", "#d8301a"), base=dict(UNA, lifetime=.7), render="Arco", pos_x=-1.1, height=1.2, roll=-24, size=4.6, arc=220, thickness=.7, sweep=.35, tile_x=3, scroll_y=0, heat=1, toon=1, blend="Alfa", erosion=1, erosion_soft=.05, fade_out=0, emission_power=1.4, distortion=.3),
          L("Filo", "Blanco cálido.", "Filo dorado", c=("#fffdf0", "#fff0b0", "#ffb03a"), base=dict(UNA, lifetime=.4), render="Arco", pos_x=-1.1, height=1.2, roll=-24, size=4.7, arc=220, thickness=.12, sweep=.45, fade_out=.5, emission_power=3.5),
          L("Lenguas", "Fuego que queda atrás.", "Bola de fuego anime", base=dict(GOLPE, direction="Arriba", spread=40, drag=3, size_end=.1), shape="Anillo", radius=1.6, pos_x=-.8, height=1.1, tilt=0, amount=14, lifetime=.7, speed=2.6, size=1.2, size_random=.4, angle_random=1, size_ease=.7, fade_in=0, fade_out=0, delay=.08),
          chispas(("#fff6c8", "#ff9a2a", "#d8301a"), 50, 11, 1.2, .08), refraccion(5, .4, 1.2, .08)], .08, .7, .15, .6), {}),
       (.62, golpe("Estela ardiente", [
           L("Fuego en el suelo", "Rastro.", "Fuego anime", base=dict(GOLPE, speed=0, size_end=.2, explosiveness=.7), shape="Caja", radius=1.5, height=.5, amount=9, lifetime=1.1, size=.75, size_random=.4, aspect=2, fade_in=0, fade_out=0)], 0, .1, 0), {})], (.55, 7, 1.1, 30, 20), cat=AC,
      extra=carga(("#fff6c8", "#ff9a2a", "#d8301a"), .35))

P("Duelo entre hojas", AC, "Viento, hojas rojas y tensión antes del combate. Estudia los duelos de Ghost of Tsushima.", 7, [
    "El viento es el protagonista: hojas, estelas y polvo van en la misma dirección.",
    "Hojas en primer plano grandes y desenfocadas; al fondo, muchas y pequeñas.",
    "Un solo color dominante. El rojo sobre grises basta.",
], ["Al desenvainar, detén el efecto y lanza «Corte de tinta».", "Otoño, nieve o pétalos: cambia solo el material de las hojas."],
  L("Bruma", "Separa planos.", "Humo vaporoso", c=("#8a8480", "#7a7470", "#6a6460"), amount=12, lifetime=5, shape="Caja", radius=2.6, height=.4, direction="Adelante", speed=.9, spread=6, size=2.4, angle_random=1, fade_in=.35, fade_out=.4, opacity=.28),
  L("Hojas lejanas", "Cantidad.", "Hoja de otoño", c=("#e0402a", "#c02a1c", "#8a1a14"), amount=130, lifetime=4, shape="Caja", radius=3.2, shape_height=3.4, direction="Adelante", speed=2.2, spread=14, gravity=.15, turbulence=1.1, turbulence_scale=.7, size=.12, size_random=.5, angle_random=1, spin=260, fade_in=.1, fade_out=.15),
  L("Hojas cercanas", "Profundidad.", "Hoja natural", c=("#ff5a3a", "#d8301c", "#a01c14"), amount=12, lifetime=3, shape="Caja", radius=2, shape_height=2.4, pos_z=1.6, direction="Adelante", speed=2.8, spread=14, turbulence=1, size=.38, size_random=.4, angle_random=1, spin=220, fade_in=.1, fade_out=.15, opacity=.9),
  L("Viento", "Trazos visibles.", "Resplandor frío", c=("#ffffff", "#e8e4e0", "#c8c4c0"), amount=9, lifetime=2.2, shape="Caja", radius=2.6, shape_height=2.4, height=.4, direction="Adelante", speed=3.2, spread=4, turbulence=.8, turbulence_scale=.5, render="Estela", stretch=.7, size=.035, fade_in=.25, fade_out=.5, opacity=.4),
  L("Ascuas", "Tensión.", "Punto de luz", c=("#ffe0b0", "#ff7a3a", "#a02010"), amount=20, lifetime=3, shape="Caja", radius=2.4, shape_height=1.8, direction="Adelante", speed=1.6, turbulence=1, size=.04, size_end=0),
  view=(5, 5.6, 1.4, 6))

combo("Corte de tinta", "Un trazo de pincel que parte la escena. Estudia la estética sumi-e de los juegos de samuráis.", [
    "Negro puro sobre un destello blanco: máximo contraste con dos elementos.",
    "La pincelada aparece entera y se deshilacha con erosión.",
    "Un único acento rojo. Más color rompería el estilo.",
], ["Pruébalo con fondo claro: es su hábitat natural.", "Firma final: añade un sello rojo pequeño en una esquina."],
      [(.25, golpe("Trazo", [
          L("Destello blanco", "Papel.", texture="resplandor", blend="Alfa", c=("#f8f6f0", "#ece8e0", "#d0ccc4"), base=dict(UNA, lifetime=.9), height=1.7, size=7.2, size_start=.7, size_ease=6, fade_out=.6, emission_power=1),
          L("Pincelada", "Protagonista.", "Pincelada", base=dict(UNA, lifetime=1.2), height=1.3, size=5.4, size_start=.8, size_ease=9, angle=22, fade_out=.1),
          L("Pincelada fina", "Eco del gesto.", "Pincelada", base=dict(UNA, lifetime=1.1), delay=.05, height=1.1, size=4, size_start=.8, size_ease=9, angle=14, fade_out=.1, opacity=.8),
          L("Salpicaduras", "Energía.", "Mancha de tinta", base=dict(UNA, amount=3, lifetime=1, explosiveness=.9, size_random=.6, radius=.8), shape="Disco", height=1.3, size=1.7, size_start=.4, size_ease=8, angle_random=1, fade_out=.1),
          L("Acento rojo", "Único color.", "Mancha de tinta", c=SANGRE, base=dict(UNA, lifetime=1), delay=.08, pos_x=1, height=1.6, size=1.3, size_start=.3, size_ease=9, fade_out=.15)], 0, .5, .2, 0), {})], (.42, 5.6, 1.3, 4), cat=AC,
      extra=[L("Línea previa", "Silencio antes del corte.", "Lente cinematográfica", c=BLANCO, base=dict(UNA, lifetime=.26, fade_in=.3), height=1.3, size=6, angle=22, fade_out=.1)])

combo("Bomba de caricatura", "Explosión redonda que se deshace en nubes. Estudia las explosiones de Zelda: Breath of the Wild.", [
    "Tres tiempos: esfera blanca, nubes naranjas y nubes grises.",
    "Las nubes desaparecen encogiéndose; nunca se vuelven transparentes.",
    "La disolución con bordes duros da el efecto de recorte.",
], ["Celeste: una bomba de energía antigua.", "Humo de derrota: solo nubes violetas pequeñas."],
      [(.05, golpe("Explosión", [
          L("Esfera", "Primer fotograma.", texture="disco", blend="Suave", c=("#fffef0", "#fff0b0", "#ffc040"), base=dict(UNA, lifetime=.2), height=1.2, size=3.4, size_start=.3, size_ease=5, fade_out=0, erosion=1, erosion_soft=.03, emission_power=1.6),
          humo_toon(20, 1.6, ("#fff2b8", "#ff9a3a", "#e04a20"), .04, 1.2, 7.5, .6, shape="Superficie de esfera", direction="Hacia fuera", emission_power=1.3),
          humo_toon(18, 1.3, ("#f0ece8", "#b8b0ac", "#7a7274"), .16, 1.3, 6.5, 1.1, shape="Superficie de esfera", direction="Hacia fuera", gravity=-1),
          L("Aro", "Alcance.", "Anillo limpio", c=("#fffef0", "#ffd05a", "#ff8a2a"), base=dict(UNA, lifetime=.4), render="Suelo", height=.05, size=7, size_start=.1, size_ease=4, fade_out=0, toon=1, erosion=.9, erosion_soft=.04),
          refraccion(6.5, .45, 1.2), L("Trozos", "Formas simples.", "Bloque de roca", c="#5a5458", base=dict(GOLPE, direction="Arriba", spread=60, drag=.3, size_end=.4, fade_in=0), render="Bloque", surface="Lisa", amount=14, lifetime=1.3, height=.8, speed=7, gravity=13, size=.24, angle_random=1, spin=400, collision="Rebota", fade_out=0)], 0, .7, .12), {})], (.24, 6.8, 1.3, 8), cat=AC)

combo("Hacha glacial", "Golpe pesado que congela el suelo en abanico. Estudia el arma de hielo de God of War.", [
    "Un tajo vertical grueso, sin adornos: el peso está en la pausa.",
    "El hielo brota hacia delante en tres filas crecientes.",
    "Niebla baja y crujidos de luz al final.",
], ["Lanzar el arma: un «Bloque de hielo» girando con estela.", "Regreso: reproduce la estela hacia atrás."],
      [(.3, tajo(CRIO, "Hachazo", roll=90, size=4.6, arc=170, thick=.8, life=.5, x=-1.7, height=1.5, shake=.9, stop=.2, n=40, heavy=True), {})]
      + [(.42 + .1 * i, golpe("Hielo", [
          L("Cristales", "Brotan inclinados.", "Bloque de hielo", base=dict(GOLPE, direction="Adelante", spread=52, drag=18, size_end=.95, fade_in=0), tilt=48, render="Bloque", shape="Disco", radius=.3 + .15 * i, height=-.1, amount=8 + 3 * i, lifetime=1.7 - .1 * i, lifetime_random=.1, speed=10 + 2 * i, speed_random=.5, size=.32 + .06 * i, size_start=.3, size_ease=9, aspect=4, fade_out=.1),
          L("Escarcha", "Congela el suelo.", "Grietas de lava", c=CRIO, base=dict(UNA, lifetime=1.8 - .1 * i), render="Suelo", height=.02, size=2.2 + .4 * i, size_start=.4, size_ease=8, fade_out=.5, emission_power=1.5),
          L("Vaho", "Frío.", "Nube densa", c=("#f4fcff", "#c8e8f8", "#98c4e0"), base=dict(GOLPE, size_end=1.8), shape="Anillo", radius=.3, height=.25, amount=7, lifetime=1.4, speed=2.6, size=.9, size_start=.4, angle_random=1, fade_out=.7, opacity=.35)], 0, .2, .02), dict(x=.2 + 1.2 * i)) for i in range(3)], (.47, 8.2, 1.3, 14, 20), cat=AC)

combo("Embestida del inframundo", "Carrera en llamas rojizas con estela de siluetas. Estudia las acciones rápidas de Hades.", [
    "En un juego rápido, el efecto dura menos de medio segundo.",
    "Colores planos y brillantes sobre escenarios oscuros: la acción nunca se pierde.",
    "La estela marca el recorrido y el estallido, el final.",
], ["Dioses del mar: azul y espuma.", "Tormenta: violeta con «Descarga ramificada»."],
      [(.22, golpe("Llegada", [
          L("Estallido", "Cierre del movimiento.", "Bola de fuego anime", c=("#ffe8c0", "#ff5a3a", "#a0103a"), base=dict(UNA, lifetime=.35), height=1, size=3, size_start=.3, size_ease=5, erosion=1, erosion_soft=.03, fade_out=0),
          L("Aro", "Área.", "Anillo limpio", c=("#ffe8c0", "#ff5a3a", "#a0103a"), base=dict(UNA, lifetime=.35), render="Suelo", height=.04, size=4.6, size_start=.1, size_ease=4, toon=1, fade_out=.3),
          chispas(("#ffe8c0", "#ff5a3a", "#a0103a"), 30, 10, 1, spread=90)], 0, .3, .05), {})], (.26, 7, 1, 14, 20), cat=AC,
      extra=[L("Llamas del recorrido", "Quedan un instante.", "Fuego anime", c=("#ffe8c0", "#ff5a3a", "#a0103a"), base=dict(UNA, amount=16, lifetime=.5, explosiveness=.62, speed=24, size_random=.3), direction="Adelante", spread=0, drag=11, pos_x=-3.4, shape="Caja", radius=.25, height=.9, size=1.3, aspect=1.7, size_end=.1, size_ease=.7, fade_out=0),
             L("Estelas", "Velocidad.", "Resplandor cálido", c=("#ffe8c0", "#ff5a3a", "#a0103a"), base=dict(UNA, amount=10, lifetime=.42, explosiveness=.8, speed=14), direction="Adelante", spread=0, pos_x=-3.8, shape="Caja", radius=.4, shape_height=1.5, height=.3, render="Estela", stretch=.22, size=.12, opacity=1, emission_power=2.5, fade_out=.4),
             humo_toon(8, .8, ("#fff0e8", "#e8b0a0", "#a86a78"), 0, .3, 3, .6, pos_x=-3.4)])

combo("Agujero negro", "Disco de acreción que devora la luz y colapsa. Estudia las definitivas cósmicas de Honkai: Star Rail y Destiny.", [
    "El centro es negro de verdad (mezcla Alfa) y lo rodea una lente de refracción.",
    "El disco inclinado y un aro de frente imitan la luz doblada por la gravedad.",
    "Todo gira y cae hacia dentro; el colapso final invierte el movimiento.",
], ["Permanente: pásalo a «Continuo» y quita el colapso.", "Portal: aumenta el tamaño del centro."],
      [(2.1, golpe("Colapso", [
          L("Fogonazo", "Todo sale.", texture="brillo_lente", c=("#ffffff", "#ffc88a", "#8a4aff"), base=dict(UNA, lifetime=.4), height=1.6, size=9, fade_out=.8, emission_power=5), refraccion(10, .6, 1.6, power=3),
          L("Onda", "Expansión.", "Anillo limpio", c=("#ffffff", "#ffb05a", "#8a3aff"), base=dict(UNA, lifetime=.6), height=1.6, size=3.1, size_start=.1, size_ease=4, fade_out=.7),
          L("Nebulosa", "Residuo.", "Nebulosa", base=dict(UNA, lifetime=.9), height=1.6, size=5, size_start=.3, size_ease=3, fade_out=.8), chispas(("#ffffff", "#ffb05a", "#8a3aff"), 80, 14, 1.6, spread=180)], 0, 1, .2, .7), {})], (1.2, 7, 1.6, 9), cat=AC,
      extra=[L("Lente gravitatoria", "Dobla el fondo.", "Lente de refracción", base=dict(UNA, lifetime=2.1, fade_in=.25), height=1.6, size=6, size_end=.3, size_ease=.25, fade_out=.03, emission_power=3),
             L("Disco", "Materia que gira.", "Disco de acreción", base=dict(UNA, lifetime=2.1, fade_in=.2), render="Suelo", height=1.6, tilt=-14, size=6, size_end=.2, size_ease=.25, spin=-260, fade_out=.03),
             L("Aro de fotones", "Luz doblada por delante.", "Disco de acreción", c=("#ffffff", "#ffd8a0", "#ff8a3a"), base=dict(UNA, lifetime=2.1, fade_in=.2), height=1.6, size=3, size_end=.2, size_ease=.25, spin=120, fade_out=.03),
             L("Horizonte", "Negro absoluto.", texture="disco", blend="Alfa", c="#000000", base=dict(UNA, lifetime=2.1, fade_in=.1), height=1.6, size=1.35, size_start=1, size_end=.1, size_ease=.25, fade_out=0),
             L("Materia que cae", "Espiral hacia dentro.", "Resplandor cálido", c=("#8a4aff", "#ffb05a", "#ffffff"), base=dict(UNA, amount=36, lifetime=1, explosiveness=0), shape="Anillo", radius=3.2, height=1.6, tilt=-14, direction="Hacia dentro", spread=0, speed=3.1, orbit=.7, render="Estela", stretch=.25, size=.09, fade_in=.2, fade_out=.15, opacity=1, emission_power=2.6)])

combo("Eclipse lunar", "Zona de peligro con borde nítido y centro tenue. Estudia la guía de claridad de efectos de League of Legends.", [
    "Elemento primario: el borde. Dice exactamente dónde hay peligro.",
    "Elementos secundarios: el interior, oscuro y poco saturado para no distraer.",
    "La cuenta atrás se ve en un segundo aro que crece hasta tocar el borde.",
    "Al estallar, el brillo se reparte por toda el área que hace daño.",
], ["Zona aliada: cambia el rojo violáceo por verde.", "Comprueba con el fondo claro que el borde sigue leyéndose."],
      [(1.4, golpe("Estallido lunar", [
          L("Área", "Muestra el daño.", texture="disco", c=("#ffffff", "#c88aff", "#5a1ad0"), base=dict(UNA, lifetime=.4), render="Suelo", height=.06, size=5.3, fade_out=.9, opacity=.7, emission_power=1.5),
          L("Muro", "Altura.", "Columna de luz", c=("#ffffff", "#c88aff", "#5a1ad0"), base=dict(UNA, lifetime=.6), render="Cilindro", size=5, aspect=.45, tile_x=8, fresnel=0, scroll_y=1, fade_out=.7, emission_power=2.4),
          L("Luna", "Firma visual.", texture="remolino_suave", c=("#ffffff", "#d8b0ff", "#7a3aff"), base=dict(UNA, lifetime=.6), height=1.8, size=3.4, size_start=.5, size_ease=5, spin=140, fade_out=.6, emission_power=2.6),
          chispas(VIOLETA, 40, 8, .4, direction="Arriba", spread=50), refraccion(6, .45, .8)], 0, .6, .1), {})], (1.0, 9, .5, 34), cat=AC,
      extra=[L("Interior", "Secundario: oscuro y discreto.", "Nebulosa", c=("#6a4a9a", "#38205c", "#160a2c"), base=dict(UNA, lifetime=1.4, fade_in=.15), blend="Alfa", render="Suelo", height=.02, size=5.8, spin=12, fade_out=.05, opacity=.55, emission_power=.9),
             L("Borde", "Primario: nítido.", "Anillo limpio", c=("#ffffff", "#d090ff", "#8a3aff"), base=dict(UNA, lifetime=1.45, fade_in=.08), render="Suelo", height=.05, size=6.4, size_start=.9, size_ease=6, fade_out=.05, emission_power=2.8),
             L("Cuenta atrás", "Crece hasta el borde.", "Anillo limpio", c=("#d8b0ff", "#a860ff", "#ffffff"), base=dict(UNA, lifetime=1.4), render="Suelo", height=.04, size=6.4, size_start=0, fade_out=.03, emission_power=1.4, opacity=.6),
             L("Electricidad tenue", "Ambiente.", "Descarga ramificada", c=("#a88ac8", "#6a4a9a", "#38205c"), base=dict(UNA, amount=9, lifetime=.35, explosiveness=0), render="Suelo", shape="Disco", radius=1.6, height=.04, size=1.6, angle_random=1, opacity=.5, emission_power=1.4)])
