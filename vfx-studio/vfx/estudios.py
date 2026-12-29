"""Naturaleza, tinta y cosmos: cuatro estudios hechos a partir de vídeos de referencia.

Los tiempos se midieron fotograma a fotograma; los dibujos, modelos y sonidos son propios.
"""
from .combos import chispas, combo, golpe
from .estilos import refraccion
from .model import CATEGORIES
from .portales import FRENTE
from .prefabs import ALL, FIJA, GOLPE, LUZ, UNA, L, P, by_name, suelo

NA = CATEGORIES[17]
FUEGO = ("#fff6d8", "#ffb52a", "#ff6a0a")
BLANCO = ("#ffffff", "#ffffff", "#ffffff")


def cielo(world, life, delay=0.0, fade=.12, yaw=0, power=1.0, name="Telón"):
    """Esfera enorme alrededor de la escena: cambia por completo el escenario."""
    return L(name, "Esfera gigante con un mundo pintado: es el decorado. Quítala para usar el efecto en tu juego.", texture="disco", blend="Alfa", c="#ffffff", base=dict(UNA, lifetime=life, fade_in=fade, fade_out=fade), delay=delay,
             render="Esfera", size=50, height=0, world=world, world_yaw=yaw, emission_power=power)


def tomas(name, *shots):
    by_name(name)["camera"] = [list(map(float, s)) for s in shots]


# ================================================================ RAYO SOLAR ORBITAL
def _haz(t0, life, pal, r, flame):
    """Una fase del rayo: núcleo, láminas de plasma, relámpagos, llamas de base y ondas."""
    k = len(pal[1])
    cil = dict(render="Cilindro", height=0, delay=t0, fade_out=.05)
    return [
        L("Luz del suelo", "Tiñe todo el terreno con el color del rayo.", "Resplandor cálido", c=pal, base=dict(UNA, lifetime=life, fade_in=.04), delay=t0, render="Suelo", height=.05, size=17, opacity=.42, flicker=.15, fade_out=.06),
        L("Reflejo", "Franja de luz hacia la cámara.", "Resplandor cálido", c=pal, base=dict(UNA, lifetime=life, fade_in=.05), delay=t0, render="Suelo", height=.06, pos_z=3.4, size=1.6, aspect=5, opacity=.5, flicker=.2, fade_out=.06),
        L("Plasma exterior", "Láminas anchas que caen y se retuercen.", texture="laminas_fuego", blend="Aditiva", c=pal, base=dict(UNA, lifetime=life), **cil, size=r * 2.1, aspect=13 / (r * 2.1), taper=1.3, tile_x=2, tile_y=2, scroll_y=2.6, scroll_x=.15, distortion=.55, fresnel=-1, emission_power=1.9, opacity=.8, size_start=.3, size_ease=9),
        L("Plasma interior", "Segunda capa a otra velocidad.", texture="laminas_fuego", blend="Aditiva", c=(pal[0], pal[0], pal[1]), base=dict(UNA, lifetime=life), **cil, size=r * 1.35, aspect=13 / (r * 1.35), taper=1.2, tile_x=2, tile_y=3, scroll_y=4.2, scroll_x=-.3, distortion=.45, fresnel=-.8, emission_power=1.7, opacity=.8, size_start=.3, size_ease=9),
        L("Núcleo", "Línea casi blanca: la fuente de luz.", "Haz de láser", c=("#ffffff", pal[0], pal[0]), base=dict(UNA, lifetime=life), **cil, size=r * .42, aspect=min(30, 13 / (r * .42)), flicker=.18, distortion=.3, emission_power=3.2, size_start=.3, size_ease=9),
        L("Lenguas del rayo", "Rompen el contorno: sin ellas parecería un tubo.", "Llama desgarrada", c=pal, base=dict(UNA, amount=int(life * 34), lifetime=.42, explosiveness=0, speed=5, size_random=.4), delay=t0, shape="Anillo", radius=r * .72, shape_height=6.5, height=.5, direction="Abajo", spread=8, size=r * 1.7, aspect=2.1, angle_random=.10, fade_in=.2, fade_out=.5, emission_power=1.6, opacity=.6),
        L("Relámpagos", "Trepan por la columna.", "Relámpago grueso", c=pal, base=dict(UNA, amount=int(life * 15), lifetime=.2, explosiveness=0), delay=t0, shape="Anillo", radius=r * .75, shape_height=4.5, height=.6, size=1.1, aspect=2.4, angle_random=.06, emission_power=2.4),
        L("Llamas de la base", "El fuego rebota contra el suelo.", "Llama desgarrada", c=flame, base=dict(UNA, amount=int(life * 24), lifetime=.55, explosiveness=0, speed=2.2), delay=t0, shape="Anillo", radius=r * .65, height=.45, direction="Hacia fuera", spread=25, size=1.0 + r * .55, size_end=1.5, angle_random=.12, fade_in=.15, fade_out=.55, emission_power=1.7, opacity=.75),
        *[L("Onda de fuego", "Frente que raspa el terreno.", texture="onda_aspera", blend="Aditiva", c=pal, base=dict(UNA, lifetime=1.0), delay=t0 + d, render="Suelo", height=.07, size=11 + r * 2, size_start=.12, size_ease=2.6, angle=d * 90, fade_out=.55, emission_power=1.5) for d in ((0, .95) if life > 1.5 else (0,))]]


def _fase(name, pal, shake, stop):
    return golpe(name, [
        L("Estrella de contacto", "Destello del impacto.", "Destello de golpe", c=pal, base=dict(UNA, lifetime=.35), height=.4, size=7, fade_out=.7, emission_power=5),
        L("Corona vertical", "Lenguas que saltan.", texture="flor_fuego", blend="Aditiva", c=pal, base=dict(UNA, lifetime=.6), height=.3, size=5.5, size_start=.15, size_ease=5, erosion=1, dispersion=.2, fade_out=.3),
        L("Anillo de polvo", "La presión barre el suelo.", "Nube densa", c=("#8a6a4a", "#5a4634", "#2a2420"), base=dict(GOLPE, drag=1.7, size_end=1.9), amount=46, lifetime=1.7, shape="Anillo", radius=1.4, height=.35, speed=7, speed_random=.25, size=1.3, angle_random=1, fade_out=.75, opacity=.42),
        refraccion(11, .6, .8, power=2), chispas(pal, 90, 12, .3, direction="Arriba", spread=75, lifetime=1.1)], 0, shake, stop, 0, .55)


ORO, AZUL, PURPURA = ("#fff0b8", "#ffb81e", "#ff8a0a"), ("#d8f8ff", "#2aa8ff", "#1a5aff"), ("#ffe8ff", "#b04aff", "#6a1aff")
_eclipse = [
    cielo("Cielo de tormenta", 13.2, fade=.03, power=.85),
    L("Nubes encendidas", "El sol tiñe las nubes que lo rodean.", "Resplandor cálido", c=("#c0602a", "#b0501e", "#a04418"), base=dict(UNA, lifetime=3.0, fade_in=.05), pos_z=-8.4, height=7.4, size=24, opacity=.36, fade_out=.25),
    L("Jirones", "Nubes oscuras que giran despacio.", "Nebulosa", c=("#c88a68", "#a86a50", "#604038"), base=dict(UNA, amount=9, lifetime=3.0, fade_in=.08, size_random=.3), pos_z=-8.2, height=7.4, shape="Esfera", radius=4.5, size=8, angle_random=1, spin=5, opacity=.13, fade_out=.25),
    L("Halo del sol", "Resplandor cercano.", "Resplandor cálido", c=("#ffe0a0", "#ffb050", "#ff9030"), base=dict(UNA, lifetime=2.35), pos_z=-7.8, height=7.4, size=10, opacity=.55, fade_out=.12),
    L("Corona", "Llamaradas y bucles de plasma alrededor del disco.", texture="corona_solar", blend="Aditiva", c=("#fff0c0", "#ffb850", "#ff8a2a"), base=dict(UNA, lifetime=2.35, fade_in=.3), pos_z=-7.4, height=7.4, size=8.6, size_start=.86, spin=5, distortion=.10, emission_power=2.1, fade_out=.1),
    L("Sol", "Superficie de estrella que hierve.", texture="plasma_solar", blend="Alfa", c=("#fff4d0", "#ffd070", "#ffb040"), base=dict(UNA, lifetime=2.3), pos_z=-7, height=7.4, render="Esfera", size=4.5, tile_x=2, scroll_x=.03, emission_power=1.5, heat=.55, fade_out=.03),
    L("Luna", "Disco negro que avanza hasta tapar el sol.", texture="disco", blend="Alfa", c="#0a0607", base=dict(UNA, lifetime=2.12, speed=5.5), direction="Adelante", spread=0, drag=1.6, pos_x=-3.25, pos_z=-4.4, height=6.72, size=3.95, fade_out=0),
    L("Luna que se contrae", "Se encoge hasta desaparecer: aspira la energía.", texture="disco", blend="Alfa", c=("#0a0607", "#4a1a10", "#ff7a3a"), base=dict(UNA, lifetime=.5), delay=2.1, pos_x=.1, pos_z=-4.4, height=6.72, size=3.95, size_end=.05, size_ease=2.2, fade_out=0),
    L("Punto de ignición", "Una luz mínima en pleno centro anuncia el disparo.", "Resplandor cálido", c=("#ffffff", "#ffe0b0", "#ffb060"), base=dict(UNA, lifetime=1.25, fade_in=.2), delay=1.7, pos_x=.05, pos_z=-4.2, height=6.7, size=1.5, size_start=.15, size_end=1.4, emission_power=5, fade_out=.1),
    L("Remolino de fuego", "El sol se deshace en espiral hacia el centro.", texture="galaxia_fuego", blend="Aditiva", c=("#ffd070", "#ffb040", "#fff0c0"), base=dict(UNA, lifetime=.95, fade_in=.2), delay=2.05, pos_z=-6.8, height=7.4, size=13, size_end=.12, size_ease=.55, spin=-260, emission_power=2.4, fade_out=.1),
    L("Cinturón de escombros", "Rocas a contraluz que orbitan el eclipse.", "Bloque de roca", c="#2a2220", base=dict(UNA, amount=60, lifetime=3.0, size_random=.6), pos_z=-6, height=7.2, render="Bloque", surface="Roca oscura", shape="Anillo", radius=4.6, tilt=76, yaw=78, orbit=.03, size=.34, angle_random=1, spin=30, emission_power=.5, fade_out=.05),
    L("Satélites", "Piezas grandes que rompen el anillo.", "Bloque de roca", c="#2a2220", base=dict(UNA, amount=7, lifetime=3.0, size_random=.2), pos_z=-6, height=7.2, render="Bloque", surface="Roca oscura", shape="Anillo", radius=4.7, tilt=76, yaw=78, orbit=.03, size=.42, aspect=2.6, angle_random=1, emission_power=.5, fade_out=.05)]
_suelo = [
    L("Grietas incandescentes", "Relámpagos de lava que se quedan en el suelo hasta el final.", texture="grietas_rayo", blend="Aditiva", c=("#fff0c0", "#ff9a2a", "#ff5a0a"), base=dict(UNA, lifetime=10), delay=3.05, render="Suelo", height=.06, size=14, size_start=.10, size_ease=9, flicker=.2, emission_power=1.6, fade_out=.12),
    L("Rocas del borde", "El terreno se levanta alrededor del rayo.", "Bloque de roca", c="#4a3a34", base=dict(UNA, amount=54, lifetime=8.2, size_random=.6), delay=4.9, render="Bloque", surface="Roca oscura", shape="Anillo", radius=1.75, height=.08, size=.62, size_start=.05, size_ease=9, angle_random=1, emission_power=.8, fade_out=.04),
    L("Piedras que flotan", "La energía anula la gravedad.", "Bloque de roca", c="#3a2e2a", base=dict(UNA, amount=60, lifetime=1.8, explosiveness=.05, speed=1.7, size_random=.7), delay=3.3, render="Bloque", surface="Roca oscura", shape="Anillo", radius=1.7, height=.1, direction="Arriba", spread=18, size=.24, angle_random=1, spin=90, emission_power=.8, fade_out=.1),
    L("Chispas ascendentes", "Brasas que suben con el calor.", "Punto de luz", c=("#ffffff", "#ffc060", "#ff6a1a"), base=dict(UNA, amount=170, lifetime=1.3, explosiveness=.02, speed=3.4, speed_random=.6), delay=3.1, shape="Disco", radius=2.2, direction="Arriba", spread=28, turbulence=.6, size=.07, size_end=0, emission_power=3.5)]
_nova = golpe("Nova solar", [
    L("Halo de la nova", "Ilumina todo el valle.", "Resplandor cálido", c=("#ffd890", "#ff9a3a", "#c0400a"), base=dict(UNA, lifetime=1.9), height=1.2, size=17, opacity=.8, fade_out=.75),
    L("Corona de la nova", "Llamaradas y bucles que nacen de la cúpula.", texture="corona_solar", blend="Aditiva", c=("#fff0c0", "#ffac3a", "#e0500a"), base=dict(UNA, lifetime=1.75), pos_z=-.4, height=.9, size=9.6, size_start=.30, size_ease=3.2, distortion=.16, dispersion=.2, erosion=.9, erosion_soft=.3, emission_power=2.1, fade_out=.3),
    L("Llamas radiales", "Lenguas entre los bucles.", texture="corona_fuego", blend="Aditiva", c=("#fff0c0", "#ff9a2a", "#d0400a"), base=dict(UNA, lifetime=1.6), pos_z=-.5, height=.9, size=8.6, size_start=.30, size_ease=3.2, erosion=1, emission_power=1.5, fade_out=.3),
    L("Cúpula de estrella", "Un sol en miniatura que nace del cráter y se enfría.", texture="plasma_solar", blend="Alfa", c=("#fff8e0", "#ff9a3a", "#7a1e08"), base=dict(UNA, lifetime=1.7), height=.7, render="Esfera", size=5, size_start=.35, size_ease=3.4, tile_x=2, tile_y=1.5, scroll_x=.10, scroll_y=.06, distortion=.35, heat=.5, erosion=1, erosion_soft=.12, emission_power=1.9, fade_out=.08),
    *[L("Onda de la nova", "Frente de fuego.", texture="onda_aspera", blend="Aditiva", c=("#fff0c0", "#ffb04a", "#ff6a1a"), base=dict(UNA, lifetime=1.2), delay=d, render="Suelo", height=.08, size=15, size_start=.15, size_ease=2.4, angle=d * 70, fade_out=.6, emission_power=1.7) for d in (.03, .55)],
    L("Rocas despedidas", "Trozos del borde que vuelan hacia ti.", "Bloque de roca", c="#4a342a", base=dict(GOLPE, direction="Arriba", spread=62, drag=.3, size_end=.9), render="Bloque", surface="Roca oscura", amount=70, lifetime=2.6, lifetime_random=.3, shape="Anillo", radius=1.8, height=.3, speed=9, speed_random=.6, gravity=9, size=.42, size_random=.75, angle_random=1, spin=260, collision="Rebota", fade_out=.1),
    L("Humo que se abre", "Cierra la explosión.", "Humo de explosión", base=dict(GOLPE, size_end=1.8, drag=1.6), delay=.5, amount=22, lifetime=2.6, shape="Anillo", radius=2, height=.7, speed=2.4, gravity=-.4, size=2.6, angle_random=1, fade_in=.15, fade_out=.7, opacity=.32),
    refraccion(16, .9, 1, power=2.4), chispas(FUEGO, 140, 15, .5, direction="Arriba", spread=80, lifetime=1.6)], 0, 1, .06, 0, .8)
_fotograma = golpe("Fotograma de impacto", [
    L("Líneas de velocidad", "Toda la pantalla apunta al cráter.", "Líneas de velocidad", c=("#141414", "#141414", "#141414"), base=dict(UNA, lifetime=.16), height=.6, size=26, fade_out=.1),
    L("Mancha del cráter", "Silueta clara: en el negativo se vuelve negra.", texture="tinta", blend="Aditiva", c=BLANCO, base=dict(UNA, lifetime=.16), render="Suelo", height=.09, size=8, emission_power=3, fade_out=.1)], 0, .8, .13, 1, 0)
_fotograma["hits"][0]["flash_time"] = .15
_crater = [
    L("Cráter de magma", "El suelo hundido sigue al rojo vivo.", "Magma", c=("#33221e", "#ffa030", "#c8380a"), base=dict(UNA, lifetime=3.9), delay=9.36, render="Terreno", size=9, size_start=.4, size_ease=9, terrain_depth=.9, terrain_rim=.42, terrain_rough=.6, emission_power=1.5, fade_out=.08),
    L("Fuego del cráter", "Arde por dentro.", "Llama viva", c=("#fff0b0", "#ff8a1a", "#c0300a"), base=dict(UNA, amount=44, lifetime=1.1, explosiveness=.05, size_random=.5), delay=10.6, shape="Anillo", radius=1.5, height=.25, size=.85, aspect=1.5, fade_in=.2, fade_out=.45, opacity=.8),
    L("Brasas finales", "Ascienden y se apagan.", "Punto de luz", c=("#ffe0a0", "#ff7a1a", "#a0240a"), base=dict(UNA, amount=120, lifetime=1.9, explosiveness=.1, speed=1.6, speed_random=.6), delay=10.4, shape="Disco", radius=2, direction="Arriba", spread=25, turbulence=.7, size=.06, size_end=0, emission_power=3.5),
    L("Luz del magma", "Resplandor que se debilita.", "Resplandor cálido", c=("#ff9a3a", "#ff5a14", "#a0300a"), base=dict(UNA, lifetime=3.6), delay=9.5, render="Suelo", height=.1, size=14, opacity=.4, flicker=.2, fade_out=.5)]
combo("Rayo solar orbital", "Un eclipse se cierra, el sol cae convertido en rayo, cambia de oro a azul y a violeta, y estalla en una nova que deja un cráter de lava.", [
    "Empieza lejos del suelo: el eclipse crea la pregunta y la cámara baja con la respuesta.",
    "Tres fases, tres colores. Cada cambio llega con su golpe, así el rayo parece ganar potencia aunque dure seis segundos.",
    "Las láminas de plasma son dos cilindros con velocidades opuestas; el núcleo casi blanco los une.",
    "Antes de la explosión hay silencio y un fotograma en blanco y negro de 0.15 s. Sin ese vacío, la nova impresionaría la mitad.",
    "La nova es una esfera con superficie de estrella, bucles de plasma alrededor y erosión para enfriarse.",
    "El cráter, las grietas y las brasas se quedan: lo que permanece demuestra lo que pasó.",
], ["Solo el rayo: quita la capa «Telón» y las del eclipse.", "Un único color: borra las fases azul y violeta desde la pestaña «Combo».", "Es un efecto de escena, muy pesado: resérvalo para un jefe o una definitiva."],
      [(3.0, _fase("Impacto dorado", ORO, .9, .05), {}), (4.9, _fase("Fase azul", AZUL, .8, .04), {}), (7.0, _fase("Fase violeta", PURPURA, 1, .05), {}), (9.24, _fotograma, {}), (9.42, _nova, {})],
      (7.6, 11.5, 2.4, 7, 0), cat=NA, duration=13.2, extra=_eclipse + _suelo
      + _haz(3.0, 1.95, ORO, .85, ("#fff6d0", "#ffb82a", "#ff6a0a")) + _haz(4.9, 2.15, AZUL, 1.2, ("#fff0f8", "#ff9ad0", "#ff6a3a")) + _haz(7.0, 2.08, PURPURA, 1.55, ("#fff0ff", "#ffa04a", "#d04aff")) + _crater)
tomas("Rayo solar orbital", (0, 11.5, 4.9, -14, -4), (2.25, 9.6, 5.5, -15, 3), (2.95, 12.5, 2.6, 5, 0), (4.8, 11.6, 2.2, 9, 3), (7, 11, 2.1, 9, -3), (9.0, 10.4, 1.7, 10, 0), (9.42, 11.5, 1.8, 8, 0), (11, 11.8, 1.3, 13, 5), (13.2, 11.5, .8, 21, 12))

# ================================================================ PORTALES DE REFERENCIA
_v = dict(render="Suelo", tilt=90, angle=-90, base=FIJA)
P("Portal de contornos", NA, "Boca de portal estilizada: borde grueso violeta, filo celeste y un remolino de líneas finas sobre negro.", 8, [
    "El grosor es un truco: la misma silueta repetida hacia atrás. Al girar la cámara se ve el canto.",
    "Dentro, tres remolinos de líneas giran a distinta velocidad, recortados con la máscara «Gota».",
    "Pocos colores y muy separados: negro, violeta y celeste. Así funciona sobre cualquier paisaje.",
    "Las esquirlas que orbitan rompen el contorno y dan vida.",
], ["Cambia la máscara y el borde a «Rasgadura» para otra silueta.", "Pon un mundo interior en la capa «Vacío»."],
  *[L(f"Canto {k + 1}", "Copia de la silueta: forma el grosor.", texture="forma_gota", blend="Alfa", c=("#5a14a0", "#4a1090", "#3a0c78")[k % 3], **_v, pos_x=-.42 + .06 * k, height=1.75, size=3.3 * (1 + .015 * k), emission_power=.8 + .05 * k) for k in range(7)],
  L("Filo violeta", "Marca la arista trasera.", texture="borde_gota", c=("#c070ff", "#a040ff", "#8020ff"), **_v, pos_x=-.02, height=1.75, size=3.64, emission_power=1.6),
  L("Vacío", "Fondo negro.", texture="forma_gota", blend="Alfa", c="#04040c", **_v, pos_x=0, height=1.75, size=3.36),
  *[L(f"Contornos {k + 1}", "Líneas que giran hacia el centro.", texture="contornos", blend="Aditiva", c=c, base=fija, render="Suelo", tilt=90, angle=-90, mask="Gota", pos_x=.015 + .01 * k, height=1.75, size=3.1, spin=0, scroll_x=0, distortion=d, emission_power=1.2, opacity=o, aspect=1) for k, (c, d, o, fija) in enumerate(((("#2a9ab0", "#1a6a90", "#1a3a70"), .10, .9, FIJA), (("#7a3ad0", "#5a1ab0", "#3a0a80"), .22, .7, FIJA)))],
  L("Remolino", "Velo que gira y da sensación de caída.", texture="remolino_suave", blend="Aditiva", c=("#3a2a9a", "#1a5a90", "#1a2a60"), base=FIJA, render="Suelo", tilt=90, pos_x=.03, height=1.75, size=1.9, spin=38, opacity=.55),
  L("Pozo", "Centro sin luz.", texture="resplandor", blend="Alfa", c="#020208", base=FIJA, render="Suelo", tilt=90, pos_x=.04, height=1.75, size=1.5),
  L("Filo interior", "Segunda línea, más tenue.", texture="borde_gota", blend="Suave", c=("#6a9ad0", "#4a7ab0", "#3a5a90"), **_v, pos_x=.05, height=1.75, size=3.06, emission_power=1.0, opacity=.9),
  L("Filo celeste", "Contorno principal.", texture="borde_gota", c=("#c8f8ff", "#5ad8f0", "#2a9ad0"), **_v, pos_x=.06, height=1.75, size=3.36, emission_power=2, distortion=.03),
  L("Esquirlas", "Orbitan alrededor de la boca.", texture="esquirla", blend="Suave", c=("#8af0f0", "#2ab0c0", "#1a6a90"), amount=12, lifetime=5, lifetime_random=0, shape="Anillo", radius=1.75, height=1.75, tilt=90, orbit=.06, speed=0, size=.16, size_random=.5, angle_random=1, spin=40, fade_in=.15, fade_out=.15),
  suelo(3.6, "#5a2ad0", .7),
  view=(3, 6.2, 1.7, 5, FRENTE - 22))

P("Grieta al reino violeta", NA, "El aire se ha roto como un cristal y al otro lado hay un reino de castillos flotantes. Estilizado y muy legible.", 8, [
    "La rotura tiene grosor: cantos violetas escalonados hacia dentro, como la pared de una cueva.",
    "Dentro se ve el «Reino violeta», con castillos sobre un resplandor turquesa. Acércate y gira la cámara.",
    "Los cristales de alrededor no están pintados: refractan el paisaje real que hay detrás.",
    "La grieta sigue por el suelo, y eso une el portal con el escenario.",
    "Pon un fondo claro en la vista previa: se diseñó para verse de día.",
], ["Otro destino: cambia «Mundo interior».", "Ciérrala con «Combinar» y la «Grieta entre dimensiones»."],
  L("Aire tocado", "Halo violeta muy suave detrás.", "Resplandor frío", c=("#b0a0ff", "#8a6aff", "#6a4ad0"), base=FIJA, render="Suelo", tilt=90, pos_x=-.6, height=2.1, size=4.6, opacity=.28),
  L("Reino", "Ventana a otro mundo.", texture="forma_rasgadura", blend="Alfa", c="#ffffff", **_v, pos_x=-.45, height=2.1, size=4.3, world="Reino violeta", world_yaw=-79, emission_power=1.15),
  L("Castillo", "Modelo 3D al otro lado de la rotura: muévete y verás que tiene volumen.", texture="punto", c=("#3a1a8a", "#8af0ff", "#8a5aff"), base=FIJA, render="Modelo 3D", model="Castillo flotante", pos_x=-.42, pos_z=.02, height=1.62, size=.98, yaw=20, emission_power=.9),
  *[L(f"Pared {k + 1}", "Canto de la rotura, cada vez más cerca y más oscuro.", texture="borde_rasgadura", blend="Alfa", c=("#6a2ad0", "#5a1cb8", "#4a14a0", "#3a0e88", "#2c0a6c", "#220654")[k], **_v, pos_x=-.40 + .07 * k, height=2.1, size=4.25 + .02 * k, emission_power=1.1, core=0) for k in range(6)],
  L("Arista magenta", "Línea de luz en el filo.", texture="borde_rasgadura", c=("#ff9aff", "#d04aff", "#9a2aff"), **_v, pos_x=.03, height=2.1, size=4.30, emission_power=1.5, opacity=.8),
  *[L(f"Cristal {k + 1}", "Trozo de aire roto que refracta lo que hay detrás.", texture="esquirla", blend="Refracción", c="#ffffff", base=FIJA, render="Suelo", tilt=90, angle=a, pos_x=.05, pos_z=z, height=y, size=s, emission_power=1.3) for k, (z, y, s, a) in enumerate(((.95, 3.5, 1.1, 20), (-.75, 3.3, 1.0, 140), (1.15, 2.5, .9, -100), (-1.1, 2.4, 1.0, 75), (.95, 1.5, .8, -170), (-.9, 1.4, .8, -40)))],
  *[L(f"Brillo de cristal {k + 1}", "Caras del cristal.", texture="esquirla", blend="Aditiva", c=("#e8f0ff", "#b8c8ff", "#a0a0ff"), base=FIJA, render="Suelo", tilt=90, angle=a, pos_x=.06, pos_z=z, height=y, size=s, opacity=.14) for k, (z, y, s, a) in enumerate(((.95, 3.5, 1.1, 20), (-.75, 3.3, 1.0, 140), (1.15, 2.5, .9, -100), (-1.1, 2.4, 1.0, 75), (.95, 1.5, .8, -170), (-.9, 1.4, .8, -40), (.55, 4.0, .7, 100), (-.35, 4.0, .6, -130)))],
  L("Fragmentos", "Trozos violetas suspendidos.", texture="poligono", blend="Alfa", c=("#5a1cc0", "#3a0e90", "#2a0a70"), amount=26, lifetime=6, shape="Esfera", radius=1.9, height=2.2, speed=.10, spread=180, turbulence=.15, size=.17, size_random=.7, angle_random=1, spin=40, fade_in=.1, fade_out=.1),
  L("Grieta del suelo", "Oscura y profunda.", texture="grieta_larga", blend="Alfa", c="#2a0a6a", base=FIJA, render="Suelo", height=.02, size=5.4, aspect=.9, yaw=70),
  L("Luz de la grieta", "Resplandor violeta.", texture="grieta_larga", blend="Aditiva", c=("#b04aff", "#8a2aff", "#5a1ad0"), base=dict(LUZ, lifetime=3), render="Suelo", height=.03, size=5.5, aspect=.9, yaw=70, distortion=.03, opacity=.7),
  suelo(4, "#8a3aff", .5),
  view=(4, 7.2, 2.0, 5, FRENTE - 14))

# ================================================================ LIANAS
SAVIA = ("#3f7d1e", "#c8f02a", "#8adf3a")
HOJAS = ("#e8f04a", "#8adf2a", "#3a8a1a")


def lianas(name, note, n, life, delay=0.0, **v):
    d = dict(render="Modelo 3D", model="Liana con espinas", c=SAVIA, base=dict(UNA, amount=n, lifetime=life), delay=delay, path="Tallo", path_radius=1.2, path_speed=1.3, path_length=1, path_random=.7, angle_random=1, wave=.35, wave_freq=1, wave_speed=.35,
             size=1, fade_out=.22, emission_power=1.0, texture="punto")
    d.update(v)
    return L(name, note, **d)


def brote(n=26, radius=.6, x=0.0, z=0.0, delay=0.0, box=0.0, power=1.0):
    """Lo que acompaña a cualquier liana: hojas, tierra, polvo y grietas."""
    place = dict(shape="Caja", radius=box) if box else dict(shape="Disco", radius=radius)
    return [
        L("Hojas arrancadas", "Vuelan al brotar y caen girando.", "Hoja verde", c=HOJAS, base=dict(GOLPE, direction="Arriba", spread=48, drag=1.3, size_end=.8), delay=delay, amount=n, lifetime=1.9, lifetime_random=.4, pos_x=x, pos_z=z, height=.3, **place, speed=5 * power, speed_random=.6, gravity=3.2, turbulence=.6, size=.24, size_random=.4, angle_random=1, spin=260, fade_out=.25),
        L("Terrones", "El suelo se rompe.", "Bloque de roca", c="#5a5048", base=dict(GOLPE, direction="Arriba", spread=50, drag=.3, size_end=.9), delay=delay, render="Bloque", surface="Tierra", amount=n, lifetime=1.7, pos_x=x, pos_z=z, height=.1, **place, speed=4.2 * power, speed_random=.6, gravity=12, size=.17, size_random=.7, angle_random=1, spin=300, collision="Rebota", fade_out=.15),
        L("Polvo", "Oculta el nacimiento del tallo.", "Polvo de tierra", c=("#a89a80", "#847a68", "#5a5448"), base=dict(GOLPE, size_end=2, drag=3), delay=delay, amount=12, lifetime=1.3, pos_x=x, pos_z=z, height=.25, **place, speed=1.6, size=1.0, angle_random=1, fade_out=.75, opacity=.38)]


def suelo_roto(size, life, x=0.0, z=0.0, delay=0.0, angle=0):
    return L("Suelo agrietado", "Marca oscura que se queda bajo las raíces.", texture="grietas_rayo", blend="Alfa", c="#14120e", base=dict(UNA, lifetime=life), delay=delay, render="Suelo", pos_x=x, pos_z=z, height=.012, size=size, size_start=.2, size_ease=8, angle=angle, opacity=.85, fade_out=.2)


combo("Embestida de lianas", "Tallos con espinas entran y salen del suelo a toda velocidad hasta enroscarse en el enemigo. Estudia los hechizos de naturaleza de Le Lu VFX.", [
    "Cada liana es un modelo que crece por la punta: el recorrido «Reptar» entra y sale del suelo.",
    "«Variación entre copias» y un ángulo aleatorio pequeño evitan que parezcan clones.",
    "La raíz brilla en amarillo y la punta es verde oscura: así se lee de dónde viene la magia.",
    "El movimiento nunca para del todo: una ondulación suave las mantiene vivas.",
    "Al final se deshacen con un borde brillante, desde fuera hacia dentro.",
], ["Corrupta: tallo morado y brillo rosa.", "Más larga: sube «Tamaño del recorrido»."],
      [(.3, golpe("Brotar", brote(34, .5, -2.6) + [L("Destello", "Energía de la raíz.", "Resplandor cálido", c=SAVIA[1:] + ("#3f7d1e",), base=dict(UNA, lifetime=.6), pos_x=-2.6, height=.4, size=3.4, fade_out=.7)], 0, .35, .03), {}),
       (.75, golpe("Avance", brote(20, .5, -.8), 0, .3, .02), {}), (1.15, golpe("Atrapar", brote(34, .6, 1.4) + [refraccion(4, .4, .8)], 0, .5, .07), {})],
      (2.2, 7.4, .9, 17, 32), cat=NA, duration=4.4, extra=[
          suelo_roto(3, 3.6, -2.6, 0, .28), suelo_roto(2.6, 3.2, -.4, .2, .7, 50), suelo_roto(3.4, 2.9, 1.4, 0, 1.1, 120),
          L("Luz de la raíz", "Tiñe el suelo de verde lima.", "Resplandor cálido", c=("#d8ff4a", "#a8e02a", "#4a8a1a"), base=dict(UNA, lifetime=3.6, fade_in=.1), delay=.25, render="Suelo", height=.03, pos_x=-1.2, size=6.5, opacity=.32, fade_out=.3),
          lianas("Lianas que avanzan", "Haz principal.", 9, 3.6, .25, path="Reptar", path_radius=1.05, path_speed=1.15, pos_x=-2.8, shape="Caja", radius=.34, angle_random=.12, size=.62, wave=.7, path_random=.6),
          lianas("Lianas de vuelta", "Suben donde las otras bajan.", 7, 3.5, .38, path="Reptar", path_radius=.9, path_speed=1.2, pos_x=-1.7, height=-.12, shape="Caja", radius=.40, angle_random=.14, size=.5, wave=.8, path_random=.7),
          lianas("Lianas finas", "Rellenan los huecos.", 8, 3.4, .32, path="Reptar", path_radius=.95, path_speed=1.3, pos_x=-2.7, shape="Caja", radius=.42, angle_random=.13, size=.36, wave=.4, path_random=.8),
          lianas("Espiral", "Se enrosca en el objetivo.", 1, 2.75, 1.05, path="Trampa", path_radius=.62, path_speed=1.7, pos_x=1.4, size=.42, wave=.1, path_random=0, angle_random=0),
          lianas("Espiral opuesta", "Segunda vuelta.", 1, 2.65, 1.15, path="Trampa", path_radius=.54, path_speed=1.6, pos_x=1.4, yaw=170, size=.42, wave=.1, path_random=0, angle_random=0)])

combo("Muro de lianas", "Una barrera de tallos espinosos brota de golpe y se mece con luz dorada en la base.", [
    "Muchas copias del mismo tallo: el tamaño, el giro y la velocidad cambian en cada una.",
    "Crecen en menos de un segundo y luego se balancean: contraste entre violencia y calma.",
    "La luz amarilla de la base separa el muro del fondo y anuncia peligro.",
    "Polvo y terrones ocultan el punto donde atraviesan el suelo.",
], ["Alarga la vida a 8 s para usarlo como obstáculo real.", "Hielo: colores azules y polvo blanco."],
      [(.3, golpe("Erupción", brote(60, .5, box=2.4, power=1.2) + [refraccion(7, .5, 1)], 0, .8, .06), {})],
      (1.9, 8.6, 1.5, 9, 26), cat=NA, duration=4.8, extra=[
          suelo_roto(4.4, 4.2, -1.5, 0, .25), suelo_roto(4.4, 4.2, 1.5, .2, .25, 80), suelo_roto(4, 4.2, 0, -.2, .25, 160),
          L("Luz de la base", "Brillo amarillo entre los tallos.", "Resplandor cálido", c=("#fff04a", "#e0d02a", "#8a9a1a"), base=dict(UNA, amount=6, lifetime=4, fade_in=.12, size_random=.3), delay=.25, shape="Caja", radius=1.9, height=.7, size=3, opacity=.30, fade_out=.3),
          *[lianas(f"Fila {k + 1}", "Tallos de esta fila.", 9, 4 - .1 * k, .24 + .05 * k, pos_x=x, pos_z=z, shape="Caja", radius=.85, path_radius=r, path_speed=1.5, size=s, wave=.4) for k, (x, z, r, s) in enumerate(((-2, 0, 1.5, 1.05), (-.7, .1, 1.7, 1.1), (.6, -.1, 1.65, 1.1), (1.9, .05, 1.45, 1.05), (0, .3, 1.0, .9)))],
          L("Hojas que caen", "Ambiente después del golpe.", "Hoja verde", c=HOJAS, base=dict(UNA, amount=30, lifetime=2.4, explosiveness=.1), delay=.9, shape="Caja", radius=2.4, shape_height=1.5, height=1.6, direction="Abajo", speed=.4, gravity=.3, turbulence=.6, size=.16, angle_random=1, spin=120, fade_in=.1, fade_out=.25)])

combo("Trampa de lianas", "Tres tallos se enroscan alrededor del objetivo y aprietan.", [
    "Recorrido «Trampa»: espiral ancha abajo y estrecha arriba, como en un reloj de arena.",
    "Tres espirales desfasadas 120° forman una jaula orgánica.",
    "El apretón llega tarde, cuando el jugador ya se creía solo atrapado.",
], ["Activa el maniquí en «Ver» para comprobar la escala.", "Combínala con «Desintegración» como remate."],
      [(.25, golpe("Brotar", brote(40, .7), 0, .4, .04), {}), (1.5, golpe("Apretar", [refraccion(4, .4, 1), L("Savia", "Gotas de luz que saltan.", "Punto de luz", c=("#f8ffb0", "#c8f02a", "#5a9a1a"), base=dict(GOLPE, drag=2), amount=50, lifetime=.9, shape="Anillo", radius=.5, shape_height=1.5, height=.2, speed=3.5, gravity=4, size=.08, emission_power=3), L("Pulso", "Energía en el suelo.", "Onda de choque", c=("#f8ffb0", "#c8f02a", "#5a9a1a"), base=dict(UNA, lifetime=.5), render="Suelo", height=.04, size=4, size_start=.1, size_ease=4, fade_out=.7, opacity=.45)], 0, .45, .10), {})],
      (1.35, 4.8, .95, 14, 24), cat=NA, duration=3.6, extra=[
          suelo_roto(4, 3.1, 0, 0, .2),
          L("Luz de la raíz", "Lima bajo los tallos.", "Resplandor cálido", c=("#e8ff4a", "#a8e02a", "#4a8a1a"), base=dict(UNA, lifetime=3, fade_in=.1), delay=.2, render="Suelo", height=.03, size=4.2, opacity=.4, fade_out=.3),
          *[lianas(f"Espiral {k + 1}", "Se enrosca y no suelta.", 1, 3 - .1 * k, .2 + .08 * k, path="Trampa", path_radius=.98 - .09 * k, path_speed=1.35 + .15 * k, yaw=y, size=(.50, .42, .36)[k], wave=.12, path_random=0, angle_random=0) for k, y in enumerate((0, 120, -120))],
          lianas("Brotes", "Tallos pequeños alrededor.", 9, 2.7, .3, shape="Anillo", radius=1.05, path_radius=.42, size=.9)])

# ================================================================ TINTA DE JADE
JADE = ("#0a3af0", "#14c0a8", "#4aff5a")
TINTA = ("#fff6b8", "#ffd84a", "#4ae0a0")
AGUA = ("#e8fff8", "#4ae0d0", "#1a7ad0")


def trazo(name, delay, size, c=TINTA, life=.62, arc=250, thick=.55, **v):
    return L(name, "Pincelada ancha: el color cambia a lo largo del trazo.", texture="pincelada_tinta", blend="Aditiva", c=c, base=dict(UNA, lifetime=life), delay=delay, render="Arco", size=size, arc=arc, thickness=thick, sweep=.45, gradient="Forma", fade_out=.45, spin=-30,
             **{**dict(height=1.2, emission_power=1.6, dispersion=.15), **v})


def pinceladas(name, trazos, shake=.2, stop=.03):
    return golpe(name, [trazo(f"Trazo {k + 1}", .05 * k, *t[:1], **t[1]) for k, t in enumerate(trazos)] + [
        L("Gotas doradas", "Salpicaduras de tinta.", "Gota de agua", c=TINTA, base=dict(GOLPE, drag=2.2), amount=22, lifetime=.8, shape="Anillo", radius=1.1, height=1.1, speed=4.5, gravity=5, size=.13, size_random=.6, emission_power=2.4, blend="Aditiva"),
        L("Brillos", "Destellos en cruz.", "Estrella brillante", c=("#ffffff", "#fff0a0", "#8affd0"), base=dict(GOLPE, drag=3), amount=9, lifetime=.9, shape="Esfera", radius=1.2, height=1.2, speed=1.5, size=.34, size_end=0, emission_power=3)], .06, shake, stop)


def paisaje(delay, life, size, x=0.0, z=0.0, y=0.0):
    """Montañas de tinta con sol rojo y niebla."""
    return [
        L("Sol de tinta", "Disco rojo, sello del pintor.", texture="disco", blend="Suave", c=("#ff6a4a", "#f0402a", "#c02a1a"), base=dict(UNA, lifetime=life, fade_in=.1), delay=delay + .1, pos_x=x + .5 * size, pos_z=z - .3 * size, height=y + .92 * size, size=.28 * size, size_start=.1, size_ease=5, fade_out=.25, emission_power=1.6),
        L("Montañas", "Paisaje en miniatura que brota del suelo.", texture="punto", c=("#1c3a4a", "#ffd86a", "#d8f4ea"), base=dict(UNA, lifetime=life), delay=delay, render="Modelo 3D", model="Montañas de tinta", pos_x=x, pos_z=z, height=y - .05, size=size, size_start=.05, size_ease=6, fade_out=.28, emission_power=1.0),
        L("Niebla", "Separa las montañas del suelo.", "Nube densa", c=("#e8fff8", "#a8e8e0", "#6ab8c8"), base=dict(UNA, amount=14, lifetime=life, fade_in=.25, size_random=.4), delay=delay, shape="Caja", radius=.9 * size, pos_x=x, pos_z=z, height=y + .12 * size, speed=.15, spread=180, size=.8 * size, angle_random=1, opacity=.22, fade_out=.4)]


_estallido = golpe("Flor de agua", [
    L("Flor de tinta", "Lenguas de agua con borde dorado.", texture="flor_fuego", blend="Aditiva", c=("#eafff0", "#3ad8c8", "#ffc83a"), base=dict(UNA, lifetime=.75), height=1.4, size=6.4, size_start=.15, size_ease=5, gradient="Forma", erosion=1, erosion_soft=.2, dispersion=.45, emission_power=1.7, fade_out=.3),
    L("Corona del suelo", "Agua dentro y oro en el filo.", texture="corona_fuego", blend="Aditiva", c=("#1a5af0", "#2ab8e0", "#ffd04a"), base=dict(UNA, lifetime=1.3), render="Suelo", height=.05, size=8, size_start=.12, size_ease=4, gradient="Forma", erosion=.9, dispersion=.3, emission_power=1.6, fade_out=.45),
    L("Estanque", "Reflejo azul que se queda.", texture="causticas", blend="Aditiva", c=("#1a4ad0", "#1a8ad0", "#0a3a90"), base=dict(UNA, lifetime=2.2, fade_in=.1), render="Suelo", height=.03, size=6.5, mask="Círculo", tile_x=2, tile_y=2, scroll_x=.1, distortion=.4, opacity=.55, fade_out=.5),
    L("Haces", "Luz que escapa hacia arriba.", "Rayos de sol", c=("#eafff0", "#4ae0d0", "#ffd86a"), base=dict(UNA, amount=7, lifetime=.9, size_random=.4), height=1.4, size=3, aspect=2, angle_random=1, opacity=.5, fade_out=.6),
    trazo("Lazo de agua", .05, 4.6, c=("#fff6b8", "#4ae0c0", "#1a7ad0"), life=1.1, arc=330, thick=.4, roll=8), trazo("Lazo dorado", .12, 3.6, life=1.0, arc=300, thick=.35, roll=-24, yaw=140),
    refraccion(9, .6, 1.4), chispas(TINTA, 60, 10, 1.4, spread=180, lifetime=1)], 0, .8, .10, 0, .75)
combo("Tinta de jade", "Burbuja de agua, pinceladas de oro, montañas que brotan de la tinta y un reino entero que envuelve la escena. Estudia las técnicas de tinta de Wuthering Waves.", [
    "La burbuja usa el degradado «Forma»: azul en la base, jade arriba. Una sola capa con dos estados de ánimo.",
    "Las pinceladas son arcos con textura de tinta: oro donde empieza el gesto y verde donde se diluye.",
    "Cada bloque presenta un elemento nuevo: agua, trazo, paisaje, mundo. La técnica crece como una historia.",
    "La definitiva cambia el escenario completo con un telón: mar, picos, faroles y estrellas.",
    "Los sonidos son cuerdas y campanas afinadas en la misma escala. Por eso siempre combinan.",
], ["Usa solo las pinceladas como combo básico: quita el resto en «Combo».", "Noche roja: gira el tono 150°."],
      [(.6, golpe("Burbuja", [
          L("Esfera de agua", "Jade arriba, azul abajo.", "Energía pura", c=JADE, base=dict(UNA, lifetime=1.5), render="Esfera", height=1.5, size=2.9, size_start=.15, size_ease=4, gradient="Forma", fresnel=.75, tile_x=2, scroll_y=.3, distortion=.4, emission_power=1.7, fade_out=.06),
          L("Charco", "El agua se derrama en el suelo.", texture="onda_aspera", blend="Aditiva", c=("#4a8aff", "#2a6af0", "#1a3ad0"), base=dict(UNA, lifetime=1.6), render="Suelo", height=.04, size=6, size_start=.15, size_ease=4, distortion=.3, opacity=.8, fade_out=.5),
          L("Salpicaduras", "Gotas y pececillos de luz.", "Gota de agua", c=AGUA, base=dict(GOLPE, drag=1.5), amount=40, lifetime=1.1, shape="Esfera", radius=.8, height=1.3, speed=4, gravity=5, size=.14, emission_power=2, blend="Aditiva"),
          trazo("Cinta de oro", .25, 4.4, life=1.1, arc=300, thick=.3, roll=14, height=1.4), trazo("Cinta de jade", .55, 3.8, c=("#fff6b8", "#ffe04a", "#fff0a0"), life=.95, arc=280, thick=.45, roll=-8, yaw=120, height=1.3)], 0, .15, .02), {}),
       (2.05, _estallido, {}),
       (3.5, pinceladas("Primera pincelada", ((4.2, dict(roll=24, yaw=30)), (3.6, dict(roll=-6, yaw=-20, thick=.3, c=("#c8ffb0", "#4ae08a", "#1a9a8a"))))), {}),
       (4.1, pinceladas("Segunda pincelada", ((4.6, dict(roll=-28, yaw=170)), (4.0, dict(roll=8, yaw=150, thick=.3, c=("#c8ffb0", "#4ae08a", "#1a9a8a"))))), {}),
       (4.75, pinceladas("Tercera pincelada", ((5.0, dict(roll=6, yaw=-60, arc=320, thick=.7)), (5.4, dict(roll=-4, yaw=120, arc=300, thick=.3, c=("#c8ffb0", "#4ae08a", "#1a9a8a")))), .3, .04), {}),
       (5.7, pinceladas("Doble cascada", ((5.6, dict(roll=78, yaw=20, arc=200, thick=.45, height=2, life=.8, c=("#fff6b8", "#a8f06a", "#2ad0b0"))), (5.6, dict(roll=100, yaw=-20, arc=200, thick=.45, height=2, life=.8, c=("#fff6b8", "#a8f06a", "#2ad0b0")))), .35, .05), {}),
       (6.6, golpe("Montañas de tinta", [
          L("Fogonazo", "Nace el paisaje.", "Destello de golpe", c=TINTA, base=dict(UNA, lifetime=.4), height=.8, size=6, fade_out=.7),
          L("Anillo de tinta", "Agua oscura con filo de oro.", texture="corona_fuego", blend="Aditiva", c=("#0a3a5a", "#1a8a90", "#ffd84a"), base=dict(UNA, lifetime=1.7), render="Suelo", height=.04, size=7.4, size_start=.1, size_ease=5, gradient="Forma", distortion=.15, emission_power=1.6, fade_out=.5), refraccion(7, .5, .6)] + paisaje(0, 1.75, 1.5), 0, .5, .07), {}),
       (11.7, golpe("El mundo regresa", [
          L("Estallido de tinta", "La pintura se deshace.", texture="flor_fuego", blend="Aditiva", c=("#ffffff", "#7af0d8", "#ffe07a"), base=dict(UNA, lifetime=.9), height=1.6, size=10, size_start=.2, size_ease=4, gradient="Forma", erosion=1, dispersion=.5, emission_power=2, fade_out=.3),
          L("Cinturón de tinta", "Anillo dorado que rodea la escena.", texture="onda_aspera", blend="Aditiva", c=("#0a5a5a", "#4ae0a0", "#ffe04a"), base=dict(UNA, lifetime=1.9), render="Suelo", height=1.0, size=13, size_start=.2, size_ease=4, gradient="Forma", fade_out=.6, emission_power=1.3), refraccion(12, .8, 1.5, power=2.2), chispas(TINTA, 110, 13, 1.5, spread=180, lifetime=1.5)]
          + paisaje(0, 2.2, 1.7, -2.6, -1.4) + paisaje(.08, 2.1, 1.3, 2.8, -1.8), 0, 1, .14, .5, .9), {})],
      (4.85, 7.6, 1.4, 11, 18), cat=NA, duration=14, extra=[
          cielo("Reino de tinta", 3.55, 8.2, .07, 0, 1.15, "Reino de tinta"),
          L("Fogonazo de entrada", "Funde un mundo con otro.", "Resplandor frío", c=("#ffffff", "#c8fff0", "#8ae0ff"), base=dict(UNA, lifetime=.7, fade_in=.35), delay=7.95, height=1.6, size=26, fade_out=.6, emission_power=2.5),
          L("Mar de jade", "Superficie que ondula.", texture="causticas", blend="Aditiva", c=("#2ad0d0", "#1aa0c0", "#0a6a9a"), base=dict(UNA, lifetime=3.5, fade_in=.1), delay=8.2, render="Suelo", height=.02, size=40, tile_x=9, tile_y=9, scroll_x=.05, scroll_y=.04, distortion=.5, opacity=.55, fade_out=.1),
          L("Faroles", "Suben despacio.", texture="punto", c=("#c03a1a", "#ff9a3a", "#7a4a1a"), base=dict(UNA, amount=26, lifetime=3.5, fade_in=.05, speed=.35, size_random=.5), delay=8.2, render="Modelo 3D", model="Farol", shape="Caja", radius=6.5, shape_height=4.5, height=.6, direction="Arriba", size=.34, angle_random=1, fade_out=.08),
          L("Carpas celestes", "Nadan alrededor del personaje.", texture="punto", c=("#a8e8ff", "#e8fff8", "#ffe08a"), base=dict(UNA, amount=3, lifetime=3.5, fade_in=.06), delay=8.2, render="Modelo 3D", model="Pez koi", path="Vuelo en círculo", path_radius=2.6, path_length=.105, path_speed=.16, path_random=.25, wave=.12, height=1.7, size=1, fade_out=.1, emission_power=1.9),
          trazo("Gran pincelada", 8.5, 7.5, life=1.9, arc=300, thick=.4, roll=-14, height=1.8), trazo("Segunda gran pincelada", 9.6, 6.4, c=("#ffffff", "#8af0e0", "#2a9ae0"), life=1.8, arc=290, thick=.35, roll=18, yaw=160, height=1.6),
          L("Polen de luz", "Aire mágico.", "Polvo de hadas", c=("#ffffff", "#fff0a0", "#8affd0"), base=dict(UNA, amount=90, lifetime=3.4, explosiveness=.7), delay=8.2, shape="Esfera", radius=4, height=1.8, speed=.3, spread=180, turbulence=.5, size=.16, fade_in=.15, fade_out=.3),
          L("Peces dorados", "Pequeños destellos vivos durante el combate.", texture="punto", c=("#ffb03a", "#fff0a0", "#ffd86a"), base=dict(UNA, amount=4, lifetime=5.4, fade_in=.06), delay=2.2, render="Modelo 3D", model="Pez koi", path="Vuelo en círculo", path_radius=1.7, path_length=.055, path_speed=.22, path_random=.7, wave=.3, height=1.1, size=1, fade_out=.1, emission_power=1.3)])
tomas("Tinta de jade", (0, 8.4, 1.5, 7, 0), (1.9, 6.2, 1.5, 5, 24), (2.1, 7.4, 1.4, 8, 26), (3.3, 7.6, 1.2, 15, 12), (6.2, 7.8, 1.2, 17, -8), (7.6, 6.4, 1.1, 9, -16), (8.1, 6.6, 1.5, 4, -20), (11.5, 7.6, 1.9, -2, 40), (11.75, 9, 1.8, 5, 8), (14, 8.4, 1.6, 6, -6))
