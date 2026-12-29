"""Combos de espada y destrucción del terreno.

Convención: el enemigo está en el origen y el atacante a unos 1.2 m, en -X.
Un combo es una lista de golpes; cada golpe es un pequeño efecto con su
instante de contacto, su sacudida y su pausa de impacto.
"""
from .model import CATEGORIES, insert_hit, new_effect
from .prefabs import ALL, GOLPE, UNA, VIEWS, L, by_name

CB, TE = CATEGORIES[5:7]
CELESTE = ("#ffffff", "#4ac8ff", "#1f4aff")
CARMESI = ("#ffffff", "#ff3a4a", "#8a0420")
ESMERALDA = ("#ffffff", "#5affa0", "#0b9a5a")
VIOLETA = ("#ffffff", "#b46aff", "#4a14d0")
DORADO = ("#ffffff", "#ffc84a", "#e0700a")
TIERRA = ("#d8bf9a", "#b09875", "#85735a")


def golpe(name, layers, contact=0.0, shake=.15, stop=.04, flash=0.0, chroma=0.0):
    """Efecto de un solo golpe; `contact` es el instante en que toca al enemigo."""
    e = new_effect(name, CB, "", layers, .1)
    for l in layers:
        l["hit"] = 1
    e["hits"] = [dict(id=1, name=name, time=contact, shake=shake, stop=stop, flash=flash, chroma=chroma, flash_time=.07)]
    return e


def chispas(pal, n=26, power=9, height=1.15, delay=0.0, **v):
    d = dict(GOLPE, drag=2.2, direction="Adelante", spread=62)
    return L("Chispas", "Dirección del golpe: salen por el lado contrario al atacante.", "Chispa incandescente", c=pal, base=d, **{**dict(
        render="Estirada", amount=n, lifetime=.5, delay=delay, height=height, speed=power, speed_random=.75, gravity=11, size=.055, stretch=.05, collision="Rebota"), **v})


def tajo(pal=CELESTE, name="Tajo", roll=0, size=3.0, arc=165, thick=.5, life=.36, x=-1.1, height=1.15, shake=.15, stop=.04, n=20, heavy=False, flash=0.0, toon=0.0):
    """Corte básico: cuerpo de color, filo blanco, marca de contacto y chispas."""
    hit = life * .16
    ls = [
        L("Cuerpo del tajo", "Media luna de color que se barre y se deshace.", "Filo celeste", c=pal, base=dict(UNA, lifetime=life), render="Arco", pos_x=x, height=height,
          size=size, size_start=.94, size_end=1.05, arc=arc, thickness=thick, sweep=.34, roll=roll, fade_out=.55, spin=-40),
        L("Filo", "Línea blanca y fina: marca por dónde pasa la hoja.", "Filo celeste", c=("#ffffff", "#ffffff", pal[1]), base=dict(UNA, lifetime=life * .7), render="Arco",
          pos_x=x, height=height, size=size * 1.02, arc=arc, thickness=.12, sweep=.48, roll=roll, fade_out=.6, emission_power=4.5, erosion=.3),
        L("Marca de contacto", "Destello alargado que cruza al enemigo en el sentido del corte.", "Lente cinematográfica", c=pal, base=dict(UNA, lifetime=.16), delay=hit, height=height,
          size=size * .8, size_end=.35, angle=(roll + 180) % 180 - 90 if abs(roll) > 60 else roll * .8, fade_out=.6, emission_power=4),
        chispas(pal, n, 7 + size, height, hit),
    ]
    if heavy:
        ls.insert(0, L("Sombra del tajo", "Capa oscura debajo: hace que el color destaque también con fondo claro.", "Filo sombrío", base=dict(UNA, lifetime=life * 1.25), render="Arco",
                       pos_x=x, height=height, size=size * 1.06, arc=arc, thickness=min(1, thick * 1.15), sweep=.27, roll=roll, fade_out=.5))
    for l in ls[:-1]:
        l["toon"] = float(toon)
    return golpe(name, ls, hit, shake, stop, flash)


def estocada(pal=CELESTE, name="Estocada", size=.6, length=5.0, height=1.15, shake=.15, stop=.04, rings=1, n=16):
    ls = [L("Lanza de luz", "Trazo afilado que avanza y frena en seco.", "Estocada de luz", c=pal, base=dict(UNA, lifetime=.24, speed=16), render="Estirada", direction="Adelante", spread=0,
            pos_x=-1.5, height=height, drag=14, size=size, size_end=.25, aspect=length, stretch=.04, fade_out=.5),
          L("Punto de impacto", "Contacto muy breve.", "Destello de golpe", c=pal, base=dict(UNA, lifetime=.13), delay=.03, height=height, size=1.1 + size * 1.6, angle_random=1, fade_out=.6),
          chispas(pal, n, 10, height, .03, spread=28)]
    for i in range(rings):
        ls.append(L(f"Anillo de presión {i + 1}", "Plano vertical: comunica que el golpe atraviesa el aire.", "Anillo limpio", c=pal, base=dict(UNA, lifetime=.26 + .06 * i), delay=.03 + .03 * i, render="Suelo",
                    tilt=90, height=height, pos_x=.25 + .55 * i, size=1.3 + size + .5 * i, size_start=.15, size_ease=3, fade_out=.8, emission_power=2))
    return golpe(name, ls, .03, shake, stop)


def poligonos(pal=CELESTE, n=70, delay=0.0, power=5):
    return L("Polígonos", "El enemigo se rompe en cristales de datos que flotan y se apagan.", "Polígono roto", c=pal, base=dict(GOLPE, drag=3.2, size_end=.1), delay=delay, amount=n, lifetime=1.3, shape="Caja",
             radius=.4, shape_height=1.7, speed=power, speed_random=.8, gravity=-1.1, size=.34, size_random=.7, angle_random=1, spin=220, fade_out=.5)


def remate(pal, size=5.0, shake=.8, stop=.16, name="Remate", height=1.1, shards=True, flash=0.0):
    ls = [L("Fogonazo", "El fotograma más brillante de todo el combo.", "Destello de golpe", c=pal, base=dict(UNA, lifetime=.2), height=height, size=size, size_start=.6, size_ease=3, fade_out=.8, emission_power=6),
          L("Onda esférica", "Presión en el aire.", "Anillo limpio", c=pal, base=dict(UNA, lifetime=.34), height=height, size=min(size * .95, height * 2.4), size_start=.1, size_ease=4, fade_out=.8, emission_power=2),
          L("Onda en el suelo", "Lleva la fuerza al escenario.", "Onda de choque", c=pal, base=dict(UNA, lifetime=.6), render="Suelo", height=.03, size=size * 1.3, size_start=.08, size_ease=4, fade_out=.8, opacity=.75),
          chispas(pal, 80, 13, height, 0, spread=150, lifetime=.8)]
    if shards:
        ls.append(poligonos(pal, 60, .04))
    return golpe(name, ls, 0, shake, stop, flash)


def crater(size=4.0, depth=.5, rim=.3, tierra="Tierra quebrada", life=3.0, delay=0.0, blocks=26, small=60, power=6, hit_shake=.8, stop=.14, dust=TIERRA, block="Bloque de roca", name="Cráter", c=None):
    s = size / 4
    return golpe(name, [
        L("Suelo hundido", "Malla que se deforma: hueco, borde levantado y transición.", tierra, c=c, base=dict(UNA, lifetime=life), delay=delay, render="Terreno", size=size, size_start=.25, size_ease=9,
          terrain_depth=depth, terrain_rim=rim, terrain_rough=.55, fade_out=.18),
        L("Placas levantadas", "Bloques grandes que salen hacia fuera y se quedan clavados en el borde.", block, base=dict(GOLPE, direction="Hacia fuera", spread=24, drag=16, size_end=.9), delay=delay, render="Bloque",
          amount=blocks, lifetime=life * .95, lifetime_random=.12, shape="Anillo", radius=size * .29, height=.02, speed=3.4 * s, size=.62 * s, size_random=.6, size_start=.3, size_ease=9, aspect=1.5, fade_out=.12),
        L("Escombros", "Vuelan, botan y se detienen: el rebote les da peso.", block, base=dict(GOLPE, direction="Arriba", spread=52, drag=.25, size_end=.9), delay=delay, render="Bloque", amount=small,
          lifetime=life * .85, lifetime_random=.25, shape="Disco", radius=size * .2, height=.15, speed=power + 1.5 * s, speed_random=.65, gravity=15, size=.2 * s, size_random=.75, angle_random=1, spin=420, collision="Rebota", fade_out=.12),
        L("Polvo", "Oculta el instante en que cambia el suelo y da volumen.", "Polvo de tierra", c=dust, base=dict(GOLPE, size_end=2.1), delay=delay, amount=30, lifetime=1.5, shape="Anillo", radius=size * .22, height=.25,
          speed=5.5 * s, gravity=-.35, size=1.0 * s, size_start=.5, angle_random=1, spin=20, fade_in=.03, fade_out=.75, opacity=.6),
        L("Onda", "Alcance del golpe a ras de suelo.", "Onda de choque", c=("#fff0d8", "#d8b484", "#8a6a48"), base=dict(UNA, lifetime=.5), delay=delay, render="Suelo", height=.04, size=size * 1.9, size_start=.08, size_ease=4, fade_out=.8,
          emission_power=1.1, opacity=.55),
    ], delay, hit_shake, stop)


def combo(name, desc, steps, tips, seq, view, cat=CB, extra=(), duration=.5):
    """seq: lista de (instante, golpe, {ajustes de insert_hit})."""
    e = new_effect(name, cat, desc, [], duration, steps=steps, tips=tips)
    e["layers"] = list(extra)
    for t, g, kw in seq:
        insert_hit(e, g, t, **kw)
    for i, h in enumerate(e["hits"], 1):
        if len(e["hits"]) > 1:
            h["name"] = f"{i}. {h['name']}"
    for l in e["layers"]:
        if l["render"] in ("Bloque", "Terreno"):
            l["fade_in"] = 0.0          # lo sólido no se funde: aparece y crece
    e["duration"] = round(e["duration"] + .4, 2)
    VIEWS[name] = (*view, 14)[:5]
    ALL.append(e)


def carga(pal, t=.45, height=1.15):
    """Postura previa: la hoja brilla y absorbe energía antes de lanzar la técnica."""
    return [L("Hoja cargada", "Anticipación: un brillo crece junto al arma antes del primer corte.", "Lente cinematográfica", c=pal, base=dict(UNA, lifetime=t, fade_in=.3), pos_x=-1.3, height=height, size=1.9, size_start=.2, size_end=1, fade_out=.12, angle=62),
            L("Energía hacia la hoja", "Partículas «Hacia dentro»: avisan de que viene algo fuerte.", "Punto de luz", c=pal, base=dict(UNA, amount=34, lifetime=t * .7, explosiveness=.55), pos_x=-1.3, height=height, shape="Superficie de esfera", radius=.8,
              direction="Hacia dentro", spread=0, speed=2.6, size=.07, fade_in=.3, fade_out=.1, emission_power=3.5)]


# ================================================================ COMBOS DE ESPADA
combo("Tajo cargado", "Un único corte pesado con anticipación: la base de todo lo demás.", [
    "Empieza por la anticipación: 0.4 s de brillo que se concentra en el arma.",
    "El tajo son dos arcos: uno grueso de color y otro fino y blanco. El «Barrido» hace que la hoja se vea viajar.",
    "El contacto llega cuando la hoja va por la mitad, no al principio: ahí van la pausa y la sacudida.",
    "Las chispas salen hacia «Adelante», en la dirección de la fuerza.",
], ["Quita la pausa de impacto y compara: es la diferencia que más se siente.", "Espadón: grosor 0.8, amplitud 220 y barrido 0.45."],
      [(.42, tajo(CELESTE, "Tajo", roll=-38, size=3.6, arc=190, thick=.65, life=.5, shake=.45, stop=.12, n=44, heavy=True), {})],
      (.52, 6, 1.2, 14, 24), extra=carga(CELESTE))

combo("Combo de 3 golpes", "Cadena básica: dos cortes cruzados y un remate horizontal.", [
    "Los dos primeros golpes son cortos y con ladeos opuestos: dibujan una X.",
    "Entre el segundo y el tercero hay más espacio. Ese silencio anuncia el remate.",
    "El tercero es más grande, con más pausa y más sacudida.",
], ["Cuarto golpe: añade una «Estocada relámpago» al final.", "Ritmo más agresivo: acerca los dos primeros a 0.15 s."],
      [(0, tajo(CELESTE, "Corte descendente", roll=-42), {}), (.26, tajo(CELESTE, "Corte ascendente", roll=138, size=3.1), {}),
       (.68, tajo(CELESTE, "Remate horizontal", roll=8, size=4, arc=230, thick=.62, life=.5, shake=.5, stop=.13, n=50, heavy=True), {})], (.79, 6.2, 1.2, 18, 24))

combo("Estocada relámpago", "Embestida recta y precisa, propia de un estoque.", [
    "Todo apunta en una sola dirección: nada de formas redondas en el cuerpo del golpe.",
    "La velocidad alta con resistencia alta hace que la lanza de luz frene en seco sobre el enemigo.",
    "Los anillos verticales, uno tras otro, explican que el golpe atraviesa el aire.",
], ["Ráfaga: añade la misma estocada cada 0.08 s con alturas distintas."],
      [(.3, estocada(CELESTE, "Estocada", size=.9, length=5, rings=3, shake=.35, stop=.09, n=40), {})], (.38, 5.6, 1.2, 10, 24), extra=carga(CELESTE, .32))

combo("Estocada carmesí", "Técnica pesada: lanza de energía roja que perfora.", [
    "Se diferencia de la estocada ligera por la espera: 0.6 s de carga.",
    "El haz es un cilindro tumbado que se afila, con la textura a toda velocidad.",
    "Los anillos crecen hacia delante y el suelo se agrieta debajo: el golpe afecta al escenario.",
], ["Versión de hielo: gira el tono 170° y cambia la fisura por «Bloque de hielo»."],
      [(.62, estocada(CARMESI, "Perforación", size=1.5, length=4.4, rings=4, shake=.75, stop=.16, n=80), {})], (.74, 7, 1.3, 14, 22),
      extra=carga(CARMESI, .62) + [
          L("Haz perforante", "Volumen del ataque.", "Haz de láser", c=CARMESI, base=dict(UNA, lifetime=.42), delay=.62, render="Cilindro", pos_x=-1.2, height=1.15, tilt=-90, size=.75, aspect=6.4, taper=.1, tile_x=2, scroll_y=3, size_start=1, size_end=.4,
            fade_out=.6, emission_power=3),
          L("Fisura en el suelo", "El aire arrancado rompe el terreno.", "Fisura ardiente", c=("#ffd0c0", "#ff3a3a", "#4a0410"), base=dict(UNA, lifetime=1.3), delay=.64, render="Suelo", pos_x=1.3, size=1.5, aspect=3.4, angle=-90, size_start=.6, size_ease=8, fade_out=.7)])

combo("Cuadrado horizontal", "Cuatro cortes que rodean al enemigo y dibujan un cuadrado de luz.", [
    "Es un solo tajo repetido cuatro veces con «Orientación» 0, 90, 180 y 270°.",
    "Los golpes son regulares, cada 0.17 s: aquí la simetría sí funciona.",
    "Al terminar, el cuadrado aparece completo un instante y se expande: el jugador ve la forma que ha trazado.",
], ["Cuadrado vertical: mira el prefab siguiente y compara los ladeos.", "Más estilo: alterna la altura entre 0.9 y 1.4 m."],
      [(.17 * i, tajo(CELESTE, f"Lado {i + 1}", roll=0, size=3.2, arc=130, thick=.42, life=.42, x=-1.25, shake=.12 + .04 * i, stop=.03 + .01 * i, n=16), dict(yaw=90 * i)) for i in range(4)]
      + [(.8, remate(CELESTE, 4.6, .55, .12, "Cierre del cuadrado", shards=False), {})], (.6, 6.6, 1.1, 34, 24),
      extra=[L(f"Trazo {i + 1}", "Lado del cuadrado que queda flotando hasta el final.", texture="chispa", c=CELESTE, base=dict(UNA, lifetime=.95 - .17 * i + .1), delay=.17 * i, render="Suelo", height=1.12, pos_x=(1.05, 0, -1.05, 0)[i], pos_z=(0, 1.05, 0, -1.05)[i],
               size=.34, aspect=7.4, angle=(0, 90, 0, 90)[i], size_start=.6, size_ease=6, fade_out=.25, emission_power=3, core=.7) for i in range(4)])

combo("Cuadrado vertical", "Cuatro cortes verticales y un sello que gira y estalla.", [
    "Ladeo de 90° para que la hoja corte de arriba abajo, alternando el sentido.",
    "El sello cuadrado gira mientras se cierra: concentra la mirada en el centro.",
    "El remate rompe el sello.",
], ["Cambia el sello por «Círculo mágico» para una espada encantada."],
      [(.18 * i, tajo(CELESTE, f"Corte {i + 1}", roll=(90, -90)[i % 2], size=3.1, arc=150, thick=.42, life=.4, shake=.12 + .04 * i, stop=.03 + .01 * i, n=16), dict(z=(-.3, .3, -.12, .12)[i], yaw=(-14, 14, -5, 5)[i])) for i in range(4)]
      + [(.86, remate(CELESTE, 5, .6, .13, "Ruptura del sello"), {})], (.62, 6.4, 1.25, 12, 34),
      extra=[L("Sello cuadrado", "Une los cuatro golpes en una sola figura.", texture="rejilla", c=CELESTE, base=dict(UNA, lifetime=.8), delay=.08, render="Suelo", tilt=90, height=1.2, pos_x=.1, size=2.1, size_start=1.35, size_end=.7, spin=150, tile_x=.1, tile_y=.1, fade_in=.3, fade_out=.1, emission_power=2, opacity=.7)])

combo("Embestida esmeralda", "Salto hacia delante con corte ascendente y estela de viento.", [
    "La embestida se cuenta con el rastro: estelas largas desde el punto de salida.",
    "Polvo en el suelo, donde el personaje toma impulso.",
    "Un solo corte vertical ascendente al llegar.",
], ["En tu juego, mueve al personaje durante los primeros 0.25 s para que coincida con las estelas."],
      [(.28, tajo(ESMERALDA, "Corte ascendente", roll=-90, size=3.8, arc=200, thick=.58, life=.52, shake=.45, stop=.11, n=50, heavy=True), {})], (.36, 7, 1.3, 12, 18),
      extra=[L("Impulso", "Polvo que sale hacia atrás al arrancar.", "Polvo de tierra", base=dict(GOLPE, direction="Adelante", spread=35, size_end=2), yaw=180, pos_x=-4, height=.2, amount=14, lifetime=.9, speed=4, size=.55, size_start=.5, angle_random=1, fade_out=.8, opacity=.5),
             L("Estelas de viento", "Dibujan el recorrido de la embestida.", "Resplandor frío", c=ESMERALDA, base=dict(UNA, amount=12, lifetime=.45, speed=12, explosiveness=.7), direction="Adelante", spread=1, pos_x=-4, render="Estela", shape="Caja", radius=.45, shape_height=1.7, height=.15,
               size=.13, stretch=.28, fade_out=.5, opacity=1, emission_power=3)])

_ang = [-40, 140, 15, -165, -65, 115, 40, -140, -15, 165, 70, -110, -35, 145]
combo("Torbellino estelar", "Dieciséis golpes con dos espadas que aceleran hasta un remate cruzado.", [
    "Con 16 golpes no puede destacar cada uno: son finos, rápidos y con pausas mínimas.",
    "El ritmo acelera: empieza a 0.15 s entre golpes y acaba a 0.07 s.",
    "Alterna izquierda y derecha, dos tonos de color y ladeos distintos para que se lean dos espadas.",
    "Antes del remate hay 0.25 s de silencio. Es lo que hace que el final golpee.",
    "El remate son dos tajos cruzados, polígonos y daño en el suelo.",
], ["Quita el silencio previo al remate y verás cómo pierde fuerza.", "Hazlo tuyo: gira el tono de los golpes pares.", "Es el efecto con más capas de la biblioteca: en móvil, quita las chispas de los golpes 2 a 13."],
      [(sum(max(.07, .15 - .008 * k) for k in range(i)), tajo((CELESTE, VIOLETA)[i % 2] if i % 4 else ("#ffffff", "#c8f4ff", "#4ac8ff"), ("Espada derecha", "Espada izquierda")[i % 2], roll=_ang[i], size=2.8 + .06 * i, arc=150, thick=.34, life=.34,
                                                          shake=.06 + .012 * i, stop=.015, n=10), dict(z=(.22, -.22)[i % 2], yaw=(8, -8)[i % 2])) for i in range(14)]
      + [(1.62, tajo(CELESTE, "Remate derecho", roll=-45, size=4.4, arc=230, thick=.7, life=.6, shake=.5, stop=.07, n=40, heavy=True), {}),
         (1.74, tajo(VIOLETA, "Remate izquierdo", roll=45, size=4.6, arc=230, thick=.7, life=.6, shake=.6, stop=.09, n=40), {}),
         (1.86, remate(CELESTE, 6.5, 1, .22, "Estallido estelar", flash=.85), {})], (1.8, 7.6, 1.4, 14, 26))

_cruz = [(-.55, .55), (-.28, .28), (0, 0), (.28, -.28), (.55, -.55), (.55, .55), (.28, .28), (0, .02), (-.28, -.28), (-.55, -.55)]
combo("Cruz de estocadas", "Diez estocadas violetas que forman una X y un golpe final en el centro.", [
    "Cada estocada cae en un punto de la X: primero una diagonal y luego la otra.",
    "Van muy juntas (0.08 s) y sin apenas pausa: el ojo lee la figura, no los golpes sueltos.",
    "Las marcas quedan brillando hasta el final para que la X se reconozca.",
    "El undécimo golpe va al centro y las hace estallar todas.",
], ["Cambia las posiciones para dibujar tu propia figura: una estrella, un círculo, una inicial."],
      [(.08 * i + (.1 if i > 4 else 0), estocada(VIOLETA, "Estocada", size=.42, length=6, rings=0, shake=.07, stop=.012, n=7), dict(y=y, z=z)) for i, (z, y) in enumerate(_cruz)]
      + [(1.3, estocada(VIOLETA, "Golpe final", size=1.4, length=4.6, rings=4, shake=.6, stop=.12, n=60), {}), (1.36, remate(VIOLETA, 5.5, .9, .18, "Florecer"), {})], (1.05, 5.6, 1.2, 8, -58),
      extra=[L(f"Marca {i + 1}", "Herida de luz que permanece y dibuja la X.", "Estrella brillante", c=VIOLETA, base=dict(UNA, lifetime=1.4 - .08 * i - (.1 if i > 4 else 0)), delay=.03 + .08 * i + (.1 if i > 4 else 0), pos_z=z, height=1.15 + y, pos_x=-.32,
               size=.55, size_start=1.8, size_ease=5, size_end=.8, fade_out=.06, emission_power=3.2) for i, (z, y) in enumerate(_cruz)])

combo("Lluvia de puños", "Ráfaga de golpes cuerpo a cuerpo con uppercut final.", [
    "Sin arma no hay arcos: cada golpe es un anillo, una estrella y polvo.",
    "Cambia la altura y el lado de cada puñetazo al azar controlado.",
    "El uppercut sube en columna y levanta escombros del suelo.",
], ["Guantes de fuego: gira el tono y añade «Llamarada» en el último golpe."],
      [(.1 * i, golpe("Puñetazo", [
          L("Estrella de golpe", "Forma dura y corta.", "Destello de golpe", c=DORADO, base=dict(UNA, lifetime=.13), size=1.7, angle_random=1, fade_out=.5),
          L("Anillo", "Presión del puño.", "Anillo limpio", c=DORADO, base=dict(UNA, lifetime=.2), render="Suelo", tilt=90, size=1.25, size_start=.2, size_ease=4, fade_out=.7),
          chispas(DORADO, 8, 7, 0)], 0, .12, .02), dict(y=(1.3, .95, 1.5, 1.1, 1.4, .85, 1.25, 1.55)[i], z=(.2, -.2, -.05, .25, -.25, .1, -.15, .05)[i], x=-.25)) for i in range(8)]
      + [(1.12, golpe("Gancho ascendente", [
          L("Columna", "Fuerza vertical.", "Columna de luz", c=DORADO, base=dict(UNA, lifetime=.55), render="Cilindro", size=1.3, size_start=.4, size_ease=5, aspect=2.8, taper=.6, scroll_y=3, fade_out=.7, emission_power=2.6),
          L("Estrella", "Contacto.", "Destello de golpe", c=DORADO, base=dict(UNA, lifetime=.2), height=1.6, size=4.4, fade_out=.7)], 0, .6, .15), {}),
         (1.12, crater(2.6, .22, .15, life=1.8, blocks=14, small=30, power=7, hit_shake=0, stop=0, name="Suelo levantado"), {})], (.46, 5.4, 1.25, 12, 24))

combo("Combo aéreo devastador", "Lanzamiento, tres cortes en el aire y caída que destroza el terreno.", [
    "El combo tiene tres actos: lanzar, castigar en el aire y estrellar.",
    "La altura de los golpes sube y luego cae: la cámara y el ojo siguen esa curva.",
    "Una estela vertical une el último corte con el suelo.",
    "El cráter llega 0.12 s después de la estela, con la mayor pausa y sacudida del combo.",
], ["Remate elemental: cambia el material del cráter a «Magma» o «Suelo arcano».", "Más tensión: retrasa el cráter 0.15 s más."],
      [(0, tajo(DORADO, "Lanzamiento", roll=-90, size=3.4, arc=200, life=.45, shake=.3, stop=.08, n=30), {}), (.42, tajo(DORADO, "Corte aéreo 1", roll=-35, height=2.7, size=2.9), {}),
       (.6, tajo(DORADO, "Corte aéreo 2", roll=145, height=2.9, size=3), {}), (.78, tajo(DORADO, "Corte aéreo 3", roll=5, height=3.0, size=3.2, arc=210, shake=.25, stop=.06), {}),
       (1.32, crater(4.8, .65, .38, "Magma", life=2.6, blocks=30, small=70, power=8, hit_shake=1, stop=.22, name="Impacto contra el suelo"), {}),
       (1.32, remate(DORADO, 6.5, 0, 0, "Estallido", height=.6, shards=False), {})], (1.52, 8.6, 1.2, 14, 24),
      extra=[L("Caída", "Une el aire con el suelo.", "Resplandor cálido", c=DORADO, base=dict(UNA, amount=7, lifetime=.24, speed=16), delay=1.12, direction="Abajo", spread=0, height=3.6, shape="Disco", radius=.18, render="Estela", size=.36, stretch=.15, fade_out=0, opacity=1, emission_power=4)])

combo("Desintegración", "El enemigo derrotado se congela y estalla en polígonos de luz.", [
    "Primero, un instante de quietud: contorno brillante y nada más.",
    "Después estalla en polígonos con velocidad alta y mucha resistencia: salen y quedan flotando.",
    "La gravedad negativa los eleva; se apagan sin caer.",
], ["Jefe final: escala 2, tres estallidos seguidos y una columna de luz.", "En el juego, oculta el modelo del enemigo justo en el momento del golpe."],
      [(.38, golpe("Estallido", [
          L("Destello", "Tapa el instante en que desaparece el modelo.", "Resplandor frío", c=CELESTE, base=dict(UNA, lifetime=.25), height=.95, size=3.4, fade_out=.9, emission_power=4, opacity=1),
          poligonos(CELESTE, 120, 0, 6.5),
          L("Polvo de datos", "Residuo fino que tarda más en irse.", "Bits digitales", c=CELESTE, base=dict(GOLPE, drag=3), shape="Caja", radius=.35, shape_height=1.7, amount=50, lifetime=1.7, speed=3, gravity=-.9, size=.09, fade_out=.5),
          L("Onda", "Cierre.", "Anillo limpio", c=CELESTE, base=dict(UNA, lifetime=.4), render="Suelo", height=.03, size=3.4, size_start=.1, size_ease=4, fade_out=.8)], 0, .3, .08), {})], (.62, 5, 1.1, 8, 20),
      extra=[L("Silueta congelada", "Volumen del cuerpo que se enciende.", "Energía pura", c=CELESTE, base=dict(UNA, lifetime=.42, fade_in=.4), render="Esfera", height=.92, size=.85, aspect=2.15, fresnel=.7, tile_x=3, tile_y=2, fade_out=.05, emission_power=2.4)])

# ========================================================== TERRENO Y DESTRUCCIÓN
combo("Cráter de impacto", "El suelo se hunde, el borde se levanta y las rocas botan alrededor.", [
    "«Terreno» deforma una malla: profundidad para el hueco y altura para el borde.",
    "Crece con aceleración de escala 9: el suelo cambia en un par de fotogramas.",
    "Los bloques grandes tapan la unión entre la malla y el suelo.",
    "Los escombros usan «Rebota»: caen, dan un bote y se quedan.",
    "El polvo nace a la vez que el cráter y esconde el cambio.",
], ["Arena: irregularidad 0.1, sin placas y el doble de polvo.", "Impacto mágico: material «Suelo arcano» y destello violeta."],
      [(0, crater(4.6, .6, .36, blocks=30, small=70), {}), (0, golpe("Destello", [L("Destello", "Primer fotograma.", "Destello de golpe", base=dict(UNA, lifetime=.16), height=.4, size=4.5, fade_out=.7)], 0, 0, 0), {})], (.42, 7, .6, 26, 24), cat=TE)

combo("Fisura que avanza", "Una grieta ardiente recorre el suelo levantando rocas a su paso.", [
    "Es el mismo tramo repetido seis veces, cada uno más adelante y 0.09 s después.",
    "El retraso convierte piezas quietas en movimiento: no hay nada viajando de verdad.",
    "Cada tramo crece un poco: la fisura gana fuerza al avanzar.",
], ["Fisura de hielo: bloques de hielo y tono celeste.", "Persecución: aumenta la separación entre tramos."],
      [(.09 * i, golpe("Tramo", [
          L("Grieta", "Luz que sale del suelo.", "Fisura ardiente", base=dict(UNA, lifetime=1.7 - .06 * i), render="Suelo", size=1.25 + .12 * i, aspect=1.5, angle=-90, size_start=.5, size_ease=9, fade_out=.6),
          L("Losas", "Suelo que se abre a los lados.", "Bloque de roca", base=dict(GOLPE, direction="Arriba", spread=48, drag=15, size_end=.9), render="Bloque", shape="Disco", radius=.3 + .04 * i, amount=9, lifetime=1.6 - .05 * i, lifetime_random=.15, speed=3.6, size=.36 + .05 * i, size_random=.6,
            size_start=.3, size_ease=9, aspect=1.6, fade_out=.15),
          L("Escombros", "Saltan con la fuerza.", "Bloque de roca", base=dict(GOLPE, direction="Arriba", spread=38, drag=.2, size_end=.9), render="Bloque", amount=10, lifetime=1.2, speed=5.5 + .4 * i, speed_random=.5, gravity=15, size=.12, size_random=.6, angle_random=1, spin=400, collision="Rebota", fade_out=.15),
          L("Polvo", "Une los tramos.", "Polvo de tierra", base=dict(GOLPE, direction="Arriba", spread=50, size_end=2), amount=6, lifetime=1, height=.2, speed=2.4, size=.7, size_start=.5, angle_random=1, fade_out=.8, opacity=.5)], 0, .12 + .05 * i, 0),
        dict(x=-2.6 + 1.05 * i, z=(0, .14, -.1, .12, -.08, 0)[i])) for i in range(6)], (.62, 8, .5, 22, 26), cat=TE)

combo("Pilares de roca", "Columnas de piedra que brotan en línea y se derrumban.", [
    "Cada pilar es un bloque alargado (proporción 3) que sube con velocidad alta y resistencia altísima.",
    "La escala de los pilares aumenta hacia el objetivo: guía la mirada y anuncia el más grande.",
    "Grietas y polvo en la base evitan que parezcan salir de un suelo intacto.",
], ["Pilares de hielo: ya los tienes en «Púas de hielo»."],
      [(.13 * i, golpe("Pilar", [
          L("Pilar", "Roca que emerge.", "Bloque de roca", base=dict(UNA, lifetime=1.9 - .1 * i, speed=26 + 5 * i), direction="Arriba", spread=9, drag=20, render="Bloque", height=-.7, size=.75 + .14 * i, size_start=.8, aspect=2.9, erosion=0, fade_out=.1),
          L("Rocas de la base", "Suelo desplazado.", "Bloque de roca", base=dict(GOLPE, spread=30, drag=15, size_end=.9), render="Bloque", shape="Anillo", radius=.42 + .05 * i, amount=8, lifetime=1.7 - .1 * i, speed=2.2, size=.34, size_random=.5, size_start=.3, size_ease=9, aspect=1.4, fade_out=.15),
          L("Tierra abierta", "Pequeño levantamiento.", "Tierra quebrada", base=dict(UNA, lifetime=1.9 - .1 * i), render="Terreno", size=2 + .25 * i, size_start=.3, size_ease=9, terrain_depth=0, terrain_rim=.22, terrain_rough=.7, fade_out=.2),
          L("Polvo", "Oculta la salida.", "Polvo de tierra", base=dict(GOLPE, size_end=2), shape="Anillo", radius=.4, amount=10, lifetime=1.1, height=.2, speed=2.6, size=.7, size_start=.5, angle_random=1, fade_out=.8, opacity=.55)], 0, .2 + .1 * i, .02 * (i == 4) + .02),
        dict(x=-2.6 + 1.25 * i, z=(.1, -.15, .12, -.1, 0)[i])) for i in range(5)], (.95, 8.4, 1, 14, 28), cat=TE)

combo("Púas de hielo", "Hielo que brota del suelo en abanico hacia el enemigo.", [
    "Las púas nacen alineadas con su dirección: por eso apuntan hacia fuera.",
    "Proporción 4 y tamaños muy distintos: el hielo es agresivo e irregular.",
    "Termina con escarcha y niebla baja.",
], ["Prisión de hielo: usa forma «Anillo» y dirección «Hacia dentro»."],
      [(.12 * i, golpe("Brote", [
          L("Púas", "Silueta afilada.", "Bloque de hielo", base=dict(GOLPE, direction="Arriba", spread=34, drag=18, size_end=.95), render="Bloque", shape="Disco", radius=.4 + .1 * i, height=-.1, amount=9 + 2 * i, lifetime=1.8 - .1 * i, lifetime_random=.1, speed=10 + 2 * i, speed_random=.5, size=.3 + .05 * i,
            size_random=.5, size_start=.4, size_ease=9, aspect=4.2, fade_out=.12),
          L("Esquirlas", "Fragmentos que botan.", "Bloque de hielo", base=dict(GOLPE, direction="Arriba", spread=60, drag=.3, size_end=.8), render="Bloque", amount=14, lifetime=1.1, height=.2, speed=5, speed_random=.6, gravity=14, size=.1, size_random=.6, angle_random=1, spin=400, collision="Rebota", fade_out=.2),
          L("Escarcha", "Suelo congelado.", "Grietas de lava", c=("#ffffff", "#8fe4ff", "#3a9cf0"), base=dict(UNA, lifetime=1.8 - .1 * i), render="Suelo", size=2.1 + .3 * i, size_start=.4, size_ease=8, fade_out=.5, emission_power=1.6),
          L("Niebla", "Frío que se arrastra.", "Niebla helada", base=dict(GOLPE, size_end=2.1), shape="Anillo", radius=.3, amount=8, lifetime=1.4, height=.15, speed=2.6, size=.8, angle_random=1, fade_out=.8, opacity=.28)], 0, .15 + .08 * i, .02), dict(x=-2.4 + 1.3 * i)) for i in range(4)],
      (.72, 7.6, .8, 14, 26), cat=TE)

combo("Onda sísmica", "Anillos de tierra que se levantan y viajan hacia fuera.", [
    "Es un «Terreno» sin hueco: solo borde. Al crecer de tamaño, el borde viaja como una ola.",
    "Tres ondas con retraso y altura decreciente se leen como un terremoto.",
    "Las piedras pequeñas saltan cuando pasa la primera onda.",
], ["Pisotón de gigante: escala 2 y sacudida 1.", "Ola de energía: material «Suelo arcano»."],
      [(.2 * i, golpe(f"Onda {i + 1}", [
          L("Cresta de tierra", "Borde que se expande.", "Tierra quebrada", base=dict(UNA, lifetime=.95), render="Terreno", size=8 - i, size_start=.08, size_ease=1.8, terrain_depth=0, terrain_rim=.62 - .14 * i, terrain_rough=.5, fade_out=.55),
          L("Polvo de la cresta", "Viaja con la onda.", "Polvo de tierra", base=dict(GOLPE, spread=8, drag=2.2, size_end=1.8), shape="Anillo", radius=.4, height=.2, amount=26, lifetime=.95, speed=7 - i, speed_random=.15, size=.75, size_start=.4, angle_random=1, fade_out=.7, opacity=.5)], 0, .6 - .18 * i, .06 if i == 0 else 0), {}) for i in range(3)]
      + [(.05, golpe("Piedras", [L("Piedras", "Saltan al paso de la onda.", "Bloque de roca", base=dict(GOLPE, direction="Arriba", spread=25, drag=.2, size_end=.9, explosiveness=.55), render="Bloque", shape="Disco", radius=2.8, amount=60, lifetime=1.1, speed=4, speed_random=.6, gravity=14, size=.15, size_random=.7, angle_random=1, spin=380,
                                 collision="Rebota", fade_out=.15)], 0, 0, 0), {})], (.42, 9, .4, 24, 24), cat=TE)

combo("Meteorito devastador", "Roca en llamas que cae, abre un cráter de magma y lanza bloques al rojo.", [
    "El aviso ocupa un tercio del efecto: círculo en el suelo y roca que se acerca.",
    "La roca llega al suelo en 0.6 s: el cráter empieza justo ahí.",
    "Tres luces distintas: destello blanco, fuego naranja y fisuras rojas que se enfrían.",
    "Los bloques incandescentes se oscurecen con los colores inicial, medio y final.",
], ["Lluvia de meteoritos: crea un combo con cinco copias a escala 0.4 y posiciones distintas."],
      [(.6, crater(6.4, 1.0, .55, "Magma", life=3.6, blocks=36, small=60, power=9, hit_shake=1, stop=.24, block="Bloque incandescente", dust=("#8a7466", "#5c4c42", "#3a302a"), name="Impacto"), {}),
       (.6, by_name("Explosión de impacto"), dict(y=-.3, scale_by=1.25, shake=0, stop=0, name="Explosión"))], (.42, 13, 3, 12, 24), cat=TE,
      extra=[L("Zona de peligro", "Aviso para el jugador.", "Anillo limpio", c=("#ffd0a0", "#ff4a1a", "#ff1a0a"), base=dict(UNA, lifetime=.6, fade_in=.2), render="Suelo", height=.03, size=6, size_end=.75, fade_out=.05, emission_power=1.8),
             L("Meteorito", "Roca que cae.", "Bloque incandescente", base=dict(UNA, lifetime=.6, speed=15), tilt=-24, direction="Abajo", spread=0, pos_x=3.66, height=8.3, render="Bloque", size=1.7, aspect=1.05, angle_random=1, spin=300, fade_out=0, emission_power=2.4),
             L("Cola de fuego", "Rastro de la caída.", "Explosión de fuego", base=dict(UNA, amount=26, lifetime=.5, explosiveness=.0, size_random=.3, radius=.35), delay=.05, shape="Esfera", tilt=-24, direction="Abajo", spread=8, speed=12, pos_x=3.4, height=7.7, size=1.5, size_end=.4, angle_random=1, fade_out=.5, fade_in=.1, opacity=.8),
             L("Estela", "Línea luminosa.", "Resplandor cálido", base=dict(UNA, amount=5, lifetime=.6, speed=15, radius=.3), shape="Esfera", tilt=-24, direction="Abajo", spread=0, pos_x=3.66, height=8.3, render="Estela", size=1.0, stretch=.3, fade_out=0, emission_power=3)])

combo("Suelo de magma", "El terreno se resquebraja y escupe lava.", [
    "El cráter es poco hondo y muy ancho: el protagonista es el brillo de las fisuras.",
    "La lava sale en dos tandas, con gravedad fuerte para que parezca densa.",
    "El humo oscuro hace que el naranja destaque.",
], ["Trampa: alarga la vida del terreno a 8 s y repite las erupciones."],
      [(0, crater(5.6, .22, .2, "Magma", life=3.2, blocks=20, small=20, power=4, hit_shake=.4, stop=.05, name="Ruptura"), {})]
      + [(t, golpe("Erupción", [
          L("Lava", "Gotas densas y pesadas.", "Punto de luz", c=("#fff0a0", "#ff7a1c", "#a01a04"), base=dict(GOLPE, direction="Arriba", spread=20, drag=.1, size_end=.3), render="Estirada", shape="Disco", radius=.3, amount=46, lifetime=1.2, speed=8, speed_random=.6, gravity=13, size=.2, size_random=.6, stretch=.03, collision="Se posa", emission_power=3.2),
          L("Llamarada", "Fuego de la boca.", "Fuego realista", base=dict(GOLPE, direction="Arriba", spread=16, drag=2, size_end=.4), amount=14, lifetime=.7, height=.3, speed=4, size=1.1, aspect=1.5, fade_out=.5),
          L("Humo", "Contraste oscuro.", "Humo negro", base=dict(GOLPE, direction="Arriba", spread=24, size_end=2.2, drag=2), amount=10, lifetime=1.4, height=.6, speed=3.4, size=.8, angle_random=1, fade_out=.8, opacity=.4)], 0, .3, .03), dict(x=x, z=z)) for t, x, z in ((.35, -.7, .4), (.7, .8, -.3), (1.05, 0, .1))], (.95, 7.6, .9, 22, 24), cat=TE)

combo("Espada que parte la tierra", "Tajo gigante que clava su fuerza en el suelo y abre una fisura.", [
    "Une todo lo aprendido: carga, tajo pesado, cráter y fisura en cadena.",
    "El tajo baja en vertical: la dirección del corte y la de la grieta coinciden.",
    "La fisura avanza después del golpe, así el jugador ve causa y consecuencia.",
], ["Cámbialo a tu gusto en la pestaña «Combo»: cada parte es un golpe independiente."],
      [(.5, tajo(DORADO, "Tajo colosal", roll=90, size=5.6, arc=200, thick=.6, life=.6, x=-1.4, height=1.7, shake=.9, stop=.2, n=60, heavy=True), {}),
       (.6, crater(3.6, .5, .32, "Magma", life=2.6, blocks=22, small=40, power=7, hit_shake=0, stop=0, name="Suelo roto"), dict(x=1.1))]
      + [(.68 + .08 * i, golpe("Fisura", [
          L("Grieta", "Avance de la fuerza.", "Fisura ardiente", base=dict(UNA, lifetime=1.8), render="Suelo", size=1.6 - .15 * i, aspect=1.5, angle=-90, size_start=.5, size_ease=9, fade_out=.6),
          L("Losas", "Bordes levantados.", "Bloque de roca", base=dict(GOLPE, direction="Arriba", spread=45, drag=15, size_end=.9), render="Bloque", shape="Disco", radius=.35, amount=9, lifetime=1.8, lifetime_random=.15, speed=3.4, size=.44 - .05 * i, size_random=.6, size_start=.3, size_ease=9, aspect=1.6, fade_out=.15)], 0, .2, 0), dict(x=2.6 + 1.1 * i)) for i in range(4)],
      (.86, 9.6, 1, 18, 20), cat=TE, extra=carga(DORADO, .5, 1.7))
