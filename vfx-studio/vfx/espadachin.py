"""Técnicas de espadachín: combos largos al estilo de los juegos de Sword Art Online.

Ritmo, colores y nombres son propios. Cada combo estudia una idea distinta de composición.
"""
import math

from .combos import CARMESI, CELESTE, DORADO, ESMERALDA, VIOLETA, carga, chispas, combo, crater, estocada, golpe, poligonos, remate, tajo
from .estilos import BLANCO, _petalo, refraccion
from .model import CATEGORIES
from .prefabs import GOLPE, LUZ, UNA, L

EP = CATEGORIES[14]
ROSA = ("#ffffff", "#ff8ac8", "#d0308a")
SOLAR = ("#fffbe0", "#ffb02a", "#f04a0a")
HIELO = ("#ffffff", "#9ae4ff", "#3a8af0")
NOCHE = ("#e8d8ff", "#6a3ae0", "#1a0a5a")


def marca(pal, points, delay, life=.8, size=.5, name="Constelación"):
    """Puntos de luz que quedan donde golpeó la hoja y revelan un dibujo."""
    return [L(f"{name} {i + 1}", "Punto que queda encendido: los golpes dibujan una figura.", texture="estrella_mira", blend="Aditiva", c=pal, base=dict(UNA, lifetime=life, fade_in=.05), delay=d + delay, pos_x=.12, pos_z=z, height=y, size=size, size_end=.6,
              spin=60, fade_out=.3, emission_power=3) for i, (d, y, z) in enumerate(points)]


def paso(pal, x=-3.2, t=.22, delay=0.0):
    """Desplazamiento veloz del atacante hacia el enemigo."""
    return [L("Paso veloz", "Estelas a ras de suelo: explican de dónde viene el atacante.", "Resplandor frío", c=pal, base=dict(UNA, amount=7, lifetime=t + .12, speed=abs(x) / t * .8, speed_random=.2), delay=delay, shape="Caja", radius=.3, shape_height=1.2, pos_x=x, height=.3,
              direction="Adelante", spread=0, render="Estela", stretch=.2, size=.12, opacity=1, emission_power=2.6, fade_out=.3)]


def pose(pal, height=1.15, size=3.2):
    return L("Brillo de postura", "Resplandor breve que anuncia la técnica.", "Resplandor frío", c=pal, base=dict(UNA, lifetime=.5, fade_in=.4), pos_x=-1.2, height=height, size=size, opacity=.5, fade_out=.3)


# 1 -------------------------------------------------------------- 27 golpes
_t27, _a27 = [], []
_t = .55
for _i in range(26):
    _t27.append(round(_t, 3))
    _t += (.115, .10, .085, .07)[min(3, _i // 6)] + (.12 if _i in (8, 17) else 0)
    _a27.append(((-40, 140, 5, 172, 62, -118, -20, 160, 90)[_i % 9]))
combo("Eclipse de veintisiete golpes", "La cadena más larga: dos espadas solares en tres oleadas y un final que tapa el sol.", [
    "Veintisiete golpes cansan si son iguales. Aquí van en tres oleadas de nueve, con una pausa mínima entre ellas.",
    "Cada oleada es más rápida y un poco más grande que la anterior: la tensión sube sin parar.",
    "Un disco solar crece detrás del enemigo durante todo el combo y se oscurece antes del remate.",
    "El último golpe usa fotograma de impacto, polígonos y suelo quemado.",
], ["Pruébalo a velocidad 0.5× para leer las tres oleadas.", "Es el efecto más pesado de la app: en móvil deja solo «Cuerpo del tajo» en los golpes intermedios."],
      [(t, tajo(SOLAR if i % 2 else ("#ffffff", "#ffe08a", "#ff8a1a"), ("Derecha", "Izquierda")[i % 2], roll=_a27[i], size=2.7 + .05 * i, arc=150, thick=.32, life=.3, shake=.05 + .008 * i, stop=.01, n=6),
        dict(z=(.25, -.25)[i % 2], yaw=(10, -10)[i % 2])) for i, t in enumerate(_t27)]
      + [(_t27[-1] + .42, tajo(SOLAR, "Corte final", roll=-52, size=5, arc=235, thick=.75, life=.65, shake=.8, stop=.12, n=50, heavy=True, flash=.6), {}),
         (_t27[-1] + .55, remate(SOLAR, 7.5, 1, .24, "Eclipse", flash=.9), {}), (_t27[-1] + .56, crater(3.6, .3, .2, "Magma", 2, blocks=14, small=24, hit_shake=.3, stop=0, name="Suelo abrasado"), {})],
      (2.2, 7.8, 1.5, 12, 28), cat=EP, extra=carga(SOLAR, .5) + [
          L("Sol creciente", "Cuenta atrás visual detrás del enemigo.", "Disco de acreción", c=SOLAR, base=dict(UNA, lifetime=3.4, fade_in=.15), delay=.3, pos_z=-1.8, height=1.6, size=5.6, size_start=.2, size_ease=1, spin=40, fade_out=.06, opacity=.55),
          L("Luna que lo cubre", "Oscurece el centro antes del remate.", texture="disco", blend="Alfa", c="#0a0408", base=dict(UNA, lifetime=1.3, fade_in=.3), delay=2.4, pos_z=-1.7, height=1.6, size=2.6, size_start=.1, size_ease=1.5, fade_out=.06)])

# 2 -------------------------------------------------------------- diez golpes ascendentes
_n = [(0, 0), (.13, 150), (.26, -35), (.39, 120), (.52, 10), (.65, 172), (.80, -60), (.92, 128)]
combo("Ascensión nova", "Diez golpes a una mano que suben con el enemigo y terminan en una columna de luz.", [
    "Cada tajo ocurre un poco más alto: el combo cuenta una subida.",
    "El color pasa de azul a blanco a medida que gana energía.",
    "El noveno es una pausa en el aire; el décimo cae con todo.",
], ["Invierte las alturas para un combo de caída."],
      [(.4 + t, tajo((("#ffffff", "#4a8aff", "#1a2ae0"), CELESTE, ("#ffffff", "#b0ecff", "#4ac8ff"))[i // 3], "Corte", roll=r, size=2.9 + .08 * i, arc=165, thick=.42, life=.34, height=.9 + .16 * i, shake=.08 + .03 * i, stop=.02, n=12), {}) for i, (t, r) in enumerate(_n)]
      + [(1.62, tajo(("#ffffff", "#e0f8ff", "#7ad8ff"), "Ascenso", roll=90, size=4.6, arc=220, thick=.6, life=.5, height=2, shake=.4, stop=.08, n=30), {}),
         (2.05, golpe("Nova", [
             L("Columna", "Une cielo y suelo.", "Columna de luz", c=CELESTE, base=dict(UNA, lifetime=.8), render="Cilindro", size=1.8, size_end=.1, size_ease=.7, aspect=4.5, tile_x=2, scroll_y=3, fade_out=.35, emission_power=2.4)] + remate(CELESTE, 6, 1, .2)["layers"], 0, 1, .2, .7), {})],
      (2.1, 8, 1.9, 10, 24), cat=EP, extra=carga(CELESTE, .4))

# 3 -------------------------------------------------------------- estoque
_star = [(math.cos(math.radians(90 + 144 * k)), math.sin(math.radians(90 + 144 * k))) for k in range(5)]
combo("Danza del estoque", "Ocho estocadas rosadas que dibujan una estrella de cinco puntas.", [
    "Un estoque no barre: pincha. Todo son líneas y puntos.",
    "Cinco estocadas marcan los vértices de una estrella; los destellos se quedan encendidos hasta el final.",
    "Las tres últimas van al centro, cada vez más fuertes.",
], ["Cambia los puntos para dibujar otra figura: el emblema de tu personaje, por ejemplo."],
      [(.35 + .11 * k, estocada(ROSA, "Vértice", .42, 4.6, 1.25 + .75 * y, .08, .02, 0, 8), dict(z=.8 * x)) for k, (x, y) in enumerate(_star)]
      + [(1.05 + .1 * k, estocada(ROSA, "Centro", .55 + .1 * k, 5.4, 1.25, .16 + .08 * k, .03, 1, 14), {}) for k in range(3)]
      + [(1.62, golpe("Estrella rota", [L("Estrella", "Se completa la figura.", texture="sello_estrella", c=ROSA, blend="Aditiva", base=dict(UNA, lifetime=.7), render="Suelo", tilt=90, pos_x=.15, height=1.25, size=3.4, size_start=.7, size_ease=4, spin=50, fade_out=.5, emission_power=3)]
                      + remate(ROSA, 4.6, .7, .15)["layers"], 0, .7, .15, .3), {})],
      (1.7, 5.8, 1.3, 8, 38), cat=EP, extra=[pose(ROSA)] + marca(ROSA, [(.35 + .11 * k, 1.25 + .75 * y, .8 * x) for k, (x, y) in enumerate(_star)], .03, 1.35))

# 4 -------------------------------------------------------------- katana
combo("Vals de pétalos", "Desenvaine, cinco cortes de katana y un silencio en el que caen los pétalos.", [
    "Katana: arcos muy finos y largos, con muy pocas chispas.",
    "El daño llega tarde: los cortes se ven, hay silencio y entonces todo se abre a la vez.",
    "Los pétalos salen despedidos en el remate y caen con calma: contraste de velocidades.",
], ["Alarga el silencio hasta 0.6 s para un estilo más teatral.", "Noche: pétalos azules con «Cambiar tono»."],
      [(.45 + .12 * k, tajo(ROSA, "Corte de katana", roll=r, size=4.2, arc=140, thick=.16, life=.42, shake=.08, stop=.02, n=6), dict(z=z)) for k, (r, z) in enumerate(((-12, 0), (165, .2), (48, -.2), (-65, .1), (118, 0)))]
      + [(1.6, golpe("Florecer", [
          *[L(f"Corte abierto {k + 1}", "Las heridas se iluminan a la vez.", "Lente cinematográfica", c=ROSA, base=dict(UNA, lifetime=.35), height=1.15, size=5.5, angle=a, fade_out=.6, emission_power=4) for k, a in enumerate((-12, 48, -65, 20))],
          L("Pétalos", "Estallan y caen despacio.", "Pétalo de cerezo", base=dict(GOLPE, drag=2.6, size_end=.8), amount=70, lifetime=2.4, shape="Esfera", radius=.4, height=1.2, spread=180, speed=5, speed_random=.8, gravity=.8, turbulence=.7, size=.2, size_random=.5, angle_random=1, spin=160, fade_out=.3),
          refraccion(5, .5), chispas(ROSA, 30, 9, spread=160)], 0, .7, .16, .4), {})],
      (2.05, 6, 1.3, 9, 24), cat=EP, extra=[L("Vaina", "Destello al desenvainar.", "Destello de golpe", c=ROSA, base=dict(UNA, lifetime=.2), delay=.36, pos_x=-1.3, height=1, size=1.8, fade_out=.7)])

# 5 -------------------------------------------------------------- rosa azul
combo("Rosa de escarcha", "La espada se clava, el hielo trepa y florecen rosas azules que estallan. Estudia la técnica de hielo de Alicization.", [
    "Tres tiempos: clavar, congelar en silencio y florecer.",
    "La escarcha avanza por el suelo antes de que nada suba: el ojo la sigue.",
    "Los cristales crecen con distinto retraso. Los pétalos azules rompen la rigidez.",
], ["Deja la escarcha más tiempo para inmovilizar enemigos."],
      [(.3, golpe("Clavar la espada", [L("Destello", "Punta contra el suelo.", "Destello de golpe", c=HIELO, base=dict(UNA, lifetime=.25), height=.2, size=2.6, fade_out=.7), chispas(HIELO, 24, 6, .1, direction="Arriba", spread=60)], 0, .35, .08), dict(x=-1.4)),
       (1.0, golpe("Prisión de hielo", [
           L("Cristales", "Brotan alrededor.", "Bloque de hielo", base=dict(GOLPE, direction="Hacia fuera", spread=20, drag=16, size_end=1), render="Bloque", amount=16, lifetime=1.6, lifetime_random=.1, shape="Anillo", radius=.75, height=.35, speed=.8, size=.62, size_random=.6, size_start=.05, size_ease=7, aspect=2.6, fade_out=.08),
           L("Vaho", "Frío.", "Niebla helada", base=dict(GOLPE, size_end=1.7), amount=16, lifetime=1.4, shape="Anillo", radius=.8, height=.4, speed=2, size=1.2, fade_out=.7, opacity=.5)], 0, .3, .05), {}),
       (2.3, golpe("Florecer", [
           *[dict(_petalo(k, 51.4 * (k % 7) + 25 * (k // 7), (22, 52, 74)[k // 7], (1.7, 1.4, 1.05)[k // 7]), name=f"Pétalo de la rosa {k + 1}", color="#f0fbff", color_mid="#5ab8ff", color_end="#1a3ad8", lifetime=1.5, height=_petalo(k, 0, (22, 52, 74)[k // 7], (1.7, 1.4, 1.05)[k // 7])["height"] + .55, emission_power=1.6) for k in range(21)],
           L("Pétalos azules", "Flotan.", "Pétalo de cerezo", c=HIELO, base=dict(GOLPE, drag=2.4, size_end=.8), amount=54, lifetime=2, shape="Esfera", radius=.6, height=1.1, spread=180, speed=4.5, speed_random=.8, gravity=.6, turbulence=.6, size=.2, size_random=.5, angle_random=1, spin=140, fade_out=.4),
           L("Esquirlas", "El hielo estalla.", "Bloque de hielo", base=dict(GOLPE, drag=1), render="Bloque", amount=36, lifetime=1.2, shape="Esfera", radius=.6, height=1, spread=180, speed=6, gravity=11, size=.2, size_random=.7, angle_random=1, spin=300, collision="Rebota", fade_out=.2),
           refraccion(5, .5)] + remate(HIELO, 5, .8, .16, shards=False)["layers"][:3], 0, .8, .16, .4), {})],
      (2.85, 6, 1.1, 20, 26), cat=EP, extra=[
          L("Escarcha", "Avanza por el suelo.", texture="grieta", blend="Aditiva", c=HIELO, base=dict(UNA, lifetime=3), delay=.32, render="Suelo", height=.03, size=6, size_start=.08, size_ease=2.5, fade_out=.25, emission_power=1.8),
          L("Hoja clavada", "Presencia del arma.", "Espada espectral", c=HIELO, base=dict(UNA, lifetime=2.6, fade_in=.04), delay=.2, pos_x=-1.4, height=.95, size=1, aspect=1.9, angle=180, fade_out=.15)])

# 6 -------------------------------------------------------------- lanza de noche
combo("Lanza del árbol negro", "Un tronco de oscuridad brota de la hoja y perfora todo en línea. Estudia la liberación de la espada negra de Alicization.", [
    "La oscuridad brilla por contraste: cuerpo negro en «Alfa» y borde violeta en «Aditiva».",
    "Tres cilindros con giros opuestos parecen raíces retorcidas.",
    "El haz se afina al morir, nunca se apaga sin más.",
], ["Roja y negra: fuego maldito."],
      [(.8, golpe("Lanza negra", [
          *[L(f"Raíz {k + 1}", "Corteza de energía que gira.", "Energía pura", c=NOCHE, base=dict(UNA, lifetime=.95), render="Cilindro", tilt=-90, pos_x=-1.2, height=1.2, size=1.25 + .35 * k, size_end=.1, size_ease=.5, aspect=(5.6, 4.4)[k], tile_x=2, tile_y=1.5, scroll_y=5, scroll_x=(1.4, -1.8)[k], soft_ends=.2, fade_out=.3, emission_power=1.1, opacity=.55, erosion=.4) for k in range(2)],
          L("Núcleo negro", "Silueta sólida.", texture="llamas", blend="Alfa", c=("#180828", "#08020e", "#000000"), base=dict(UNA, lifetime=1), render="Cilindro", tilt=-90, pos_x=-1.2, height=1.2, size=1.05, size_end=.1, size_ease=.5, aspect=7, tile_x=2, tile_y=2, scroll_y=4, fade_out=.2, emission_power=1),
          L("Boca", "Punto de salida.", "Destello de golpe", c=NOCHE, base=dict(UNA, lifetime=.5), pos_x=-1.2, height=1.2, size=3.6, fade_out=.6),
          *[L(f"Anillo {k + 1}", "El haz atraviesa el aire.", "Anillo limpio", c=NOCHE, base=dict(UNA, lifetime=.5), delay=.05 * k, render="Suelo", tilt=90, pos_x=-.4 + 1.4 * k, height=1.2, size=2.4 + .5 * k, size_start=.2, size_ease=3, fade_out=.7) for k in range(3)],
          L("Astillas", "Madera negra.", "Bloque de roca", c="#241438", base=dict(GOLPE, direction="Adelante", spread=22, drag=1), render="Bloque", amount=30, lifetime=1.1, height=1.2, pos_x=-1, speed=11, size=.18, size_random=.7, angle_random=1, spin=400, gravity=8, collision="Rebota", fade_out=.2),
          refraccion(5, .6, 1.2)], 0, .9, .14, .5), {})],
      (1.0, 7.4, 1.3, 8, 34), cat=EP, extra=carga(NOCHE, .75) + [L("Sombras", "La noche se reúne.", "Humo vaporoso", c=("#3a2458", "#1a0a30", "#08020e"), base=dict(UNA, amount=16, lifetime=.8, explosiveness=.3), pos_x=-1.3, height=1.15, shape="Superficie de esfera", radius=1.4, direction="Hacia dentro", speed=1.6, size=1, angle_random=1, fade_in=.3, fade_out=.3)])

# 7 -------------------------------------------------------------- pétalos dorados
combo("Tormenta de olivo dorado", "La hoja se deshace en mil pétalos de oro que giran y cortan. Estudia la espada de pétalos de Alicization.", [
    "El arma desaparece y se convierte en una nube con voluntad propia.",
    "Primero rodean, luego se cierran, luego pasan a través del enemigo.",
    "Muchos elementos pequeños con el mismo movimiento se leen como uno solo.",
], ["Pétalos blancos para magia curativa: reduce la velocidad a la mitad."],
      [(1.25 + .16 * k, golpe("Enjambre", [
          L("Pétalos cortantes", "Pasan a través del enemigo.", "Pétalo de cerezo", c=DORADO, base=dict(GOLPE, direction="Adelante", spread=9, drag=0, size_end=.6), amount=34, lifetime=.6, shape="Esfera", radius=.7, pos_x=-2.4, height=1.2, speed=9, speed_random=.4, size=.22, size_random=.5, angle_random=1, spin=300, fade_out=.3, emission_power=2.4),
          L("Trazos", "Dirección.", "Lente cinematográfica", c=DORADO, base=dict(UNA, lifetime=.22), delay=.2, height=1.2, size=3.6, angle=(-20, 25, -5, 50)[k], fade_out=.6), chispas(DORADO, 14, 8, 1.2, .2)], .2, .18 + .05 * k, .03), dict(yaw=(0, 50, -45, 15)[k])) for k in range(4)]
      + [(2.3, remate(DORADO, 6, .9, .18, "Cosecha de oro", shards=False, flash=.6), {})],
      (1.75, 6.8, 1.4, 14, 24), cat=EP, extra=[
          L("Hoja que se deshace", "Origen de los pétalos.", "Espada espectral", c=DORADO, base=dict(UNA, lifetime=.7, fade_in=.1), pos_x=-1.5, height=1.4, size=1.1, aspect=1.9, erosion=1, fade_out=.2),
          L("Remolino de pétalos", "Rodean al objetivo y se cierran.", "Pétalo de cerezo", c=DORADO, base=dict(UNA, amount=130, lifetime=1.6, explosiveness=.6, size_random=.5), delay=.25, shape="Anillo", radius=2.1, shape_height=2, height=.3, direction="Hacia dentro", spread=8, speed=.7, orbit=.55, size=.2, angle_random=1, spin=240, fade_in=.2, fade_out=.25, emission_power=2.2),
          L("Estelas del enjambre", "Unen los pétalos.", "Resplandor cálido", c=DORADO, base=dict(UNA, amount=9, lifetime=1.6, explosiveness=.8), delay=.25, shape="Anillo", radius=2, shape_height=1.8, height=.4, orbit=.6, render="Estela", stretch=.3, size=.09, opacity=1, emission_power=2.4, fade_in=.2, fade_out=.2)])

# 8 -------------------------------------------------------------- arquera
combo("Flecha del sol", "Se tensa un arco de luz, la flecha rompe el aire y el cielo responde con una lluvia. Estudia a las arqueras de SAO.", [
    "La tensión del arco es la anticipación: el brillo crece y la cámara espera.",
    "El disparo es instantáneo; los anillos cuentan la velocidad.",
    "La lluvia final cae repartida, con un ritmo irregular.",
], ["Quita la lluvia para un ataque básico."],
      [(.85, golpe("Disparo", [
          L("Flecha", "Cruza en un parpadeo.", "Estocada de luz", c=SOLAR, base=dict(UNA, lifetime=.3, speed=22), render="Estirada", direction="Adelante", spread=0, pos_x=-3.4, height=1.4, size=.7, aspect=7, stretch=.03, fade_out=.4),
          *[L(f"Anillo de aire {k + 1}", "Rompe el aire.", "Anillo limpio", c=SOLAR, base=dict(UNA, lifetime=.4), delay=.035 * k, render="Suelo", tilt=90, pos_x=-3 + 1.1 * k, height=1.4, size=1.2 + .5 * k, size_start=.15, size_ease=3, fade_out=.7) for k in range(4)]] + remate(SOLAR, 3.6, .5, .1, height=1.4, shards=False)["layers"], .14, .5, .1), {})]
      + [(1.5 + d, golpe("Flecha del cielo", [
          L("Flecha caída", "Baja casi vertical.", "Estocada de luz", c=SOLAR, base=dict(UNA, lifetime=.22, speed=26), render="Estirada", direction="Abajo", spread=0, height=5, size=.42, aspect=7, stretch=.03, fade_out=.1),
          L("Impacto", "Contacto.", "Destello de golpe", c=SOLAR, base=dict(UNA, lifetime=.25), delay=.18, height=.2, size=1.9, fade_out=.7),
          L("Onda", "Suelo.", "Onda de choque", c=SOLAR, base=dict(UNA, lifetime=.4), delay=.18, render="Suelo", height=.03, size=1.9, size_start=.1, size_ease=3, fade_out=.7), chispas(SOLAR, 12, 6, .1, .18, direction="Arriba", spread=60)], .18, .14, .015), dict(x=x, z=z))
         for d, x, z in ((0, -.9, .7), (.1, .8, -.6), (.17, .1, 1.1), (.29, 1.2, .5), (.36, -.6, -1), (.44, .4, .1), (.55, -1.3, -.2), (.6, .9, 1.2))],
      (1.03, 8, 1.7, 12, 28), cat=EP, extra=[
          L("Arco", "Media luna en vertical.", "Filo dorado", c=SOLAR, base=dict(UNA, lifetime=.9, fade_in=.3), render="Arco", roll=90, pos_x=-4, height=1.4, size=2, arc=170, thickness=.16, sweep=0, fade_out=.1, emission_power=3),
          L("Energía", "Se concentra en la punta.", "Punto de luz", c=SOLAR, base=dict(UNA, amount=36, lifetime=.7, explosiveness=.4), pos_x=-3.2, height=1.4, shape="Superficie de esfera", radius=1, direction="Hacia dentro", spread=0, speed=1.6, size=.08, fade_in=.3, emission_power=3.5)])

# 9 -------------------------------------------------------------- relevo
combo("Relevo perfecto", "Un compañero desvía el ataque y el otro entra con el remate. Estudia los cambios de posición de SAO.", [
    "Dos personajes, dos colores: verde para quien abre y azul para quien remata.",
    "El desvío congela la acción un instante: es la ventana para el relevo.",
    "La segunda persona entra desde el lado contrario: el eje del combate cambia.",
], ["En tu juego, pulsa el botón de relevo justo en la señal «hit» del desvío."],
      [(.15, tajo(ESMERALDA, "Desvío", roll=130, size=3.2, arc=170, life=.36, shake=.35, stop=.12, n=60), {}),
       (.17, golpe("Choque", [L("Anillo de desvío", "Señal de éxito.", "Anillo limpio", c=("#ffffff", "#ffe08a", "#5affa0"), base=dict(UNA, lifetime=.5), height=1.2, size=3.6, size_start=.1, size_ease=4, fade_out=.7), refraccion(4, .4)], 0, .2, 0), {}),
       (.75, tajo(CELESTE, "Entrada", roll=-30, size=3.8, arc=190, thick=.55, life=.42, shake=.35, stop=.05, n=30), dict(yaw=60)), (.93, tajo(CELESTE, "Cruce", roll=150, size=3.8, arc=190, thick=.55, life=.42, shake=.35, stop=.05, n=30), dict(yaw=60)),
       (1.3, estocada(CELESTE, "Remate del relevo", 1, 7, 1.15, .8, .16, 3, 50), dict(yaw=60)), (1.33, remate(CELESTE, 5, .5, .06, flash=.5), {})],
      (.95, 6, 1.2, 14, 20), cat=EP, extra=paso(ESMERALDA) + [L("Entrada del compañero", "Estelas desde el otro lado.", "Resplandor frío", c=CELESTE, base=dict(UNA, amount=7, lifetime=.34, speed=12, speed_random=.2), delay=.5, shape="Caja", radius=.3, shape_height=1.2, pos_x=-1.7, pos_z=2.9, height=.3, yaw=60,
                                                                                       direction="Adelante", spread=0, render="Estela", stretch=.2, size=.12, opacity=1, emission_power=2.6, fade_out=.3)])

# 10 ------------------------------------------------------------- doble giro
combo("Doble círculo", "Embestida con dos giros completos, uno por espada.", [
    "Dos arcos de más de 300° con un retraso mínimo: se leen como un torbellino.",
    "Avanza al girar: el paso veloz explica el desplazamiento.",
    "Celeste y violeta se distinguen aunque los giros se superpongan: cada espada tiene su color.",
], ["Tres vueltas: repite el segundo golpe a los 0.7 s."],
      [(.28, tajo(CELESTE, "Primer giro", roll=6, size=4.2, arc=330, thick=.45, life=.5, x=-.2, shake=.3, stop=.05, n=30), {}), (.46, tajo(VIOLETA, "Segundo giro", roll=-14, size=4.6, arc=330, thick=.45, life=.55, x=-.1, shake=.5, stop=.12, n=44, heavy=True), {})],
      (.56, 6.8, 1.1, 24, 20), cat=EP, extra=paso(CELESTE) + [L("Aire", "Remolino a ras de suelo.", texture="remolino", blend="Aditiva", c=("#ffffff", "#b8e8ff", "#7ab8ff"), base=dict(UNA, lifetime=.9), delay=.28, render="Suelo", height=.06, size=5.4, size_start=.4, size_ease=3, spin=260, fade_out=.5, opacity=.5)])

# 11 ------------------------------------------------------------- mandoble
combo("Ciclón del mandoble", "Tres vueltas de espadón que levantan el suelo y un golpe vertical que lo parte.", [
    "Armas pesadas: menos golpes, más grandes, más lentos y con más pausa.",
    "Cada vuelta levanta polvo y rocas: el terreno reacciona antes del impacto final.",
    "El remate cambia de eje, de horizontal a vertical, y abre un cráter.",
], ["Sube la pausa de impacto a 0.2 s para un arma colosal."],
      [(.35 + t, tajo(DORADO, "Vuelta", roll=r, size=4.8 + .4 * k, arc=300, thick=.75, life=.6, x=-.3, shake=.3 + .1 * k, stop=.06, n=30, heavy=True), {}) for k, (t, r) in enumerate(((0, 4), (.42, -8), (.8, 6)))]
      + [(1.75, tajo(DORADO, "Partir la tierra", roll=-90, size=6, arc=210, thick=.9, life=.6, x=-1.8, shake=1, stop=.1, n=40, heavy=True, flash=.5), {}), (1.86, crater(4.6, .6, .35, hit_shake=1, stop=.2, blocks=24, small=44), {})],
      (2.02, 8.6, 1.2, 20, 26), cat=EP, extra=[L("Polvo del giro", "Levantado por la hoja.", "Polvo de tierra", base=dict(UNA, amount=34, lifetime=1.2, explosiveness=.05, speed=2.4, size_random=.5), delay=.35, shape="Anillo", radius=1.9, height=.2, direction="Hacia fuera", spread=30, orbit=.2, size=1, size_end=1.8, angle_random=1, fade_in=.15, fade_out=.7, opacity=.5),
                                               L("Rocas que levitan", "El ciclón las arrastra.", "Bloque de roca", base=dict(UNA, amount=22, lifetime=1.4, explosiveness=.3, speed=.9, size_random=.7), delay=.4, render="Bloque", shape="Anillo", radius=2.1, height=.1, direction="Arriba", orbit=.5, size=.24, angle_random=1, spin=200, fade_out=.1)])

# 12 ------------------------------------------------------------- final de jefe
combo("Último asalto", "El combo que vence al jefe: seis cortes, estocada, silencio y desintegración total.", [
    "Reúne lo aprendido: anticipación, aceleración, silencio, remate y consecuencia.",
    "Tras la estocada pasa casi medio segundo sin nada: el jugador contiene la respiración.",
    "La desintegración dura más que el combo. La recompensa también es parte del efecto.",
], ["Añade tu rótulo de victoria a los 2.6 s."],
      [(.45 + t, tajo((CELESTE, BLANCO)[k % 2], "Asalto", roll=r, size=3.2 + .12 * k, arc=175, thick=.45, life=.36, shake=.12 + .04 * k, stop=.03, n=14), dict(yaw=(0, 20, -20, 30, -30, 0)[k])) for k, (t, r) in enumerate(((0, -40), (.17, 145), (.32, 15), (.45, -165), (.56, 60), (.66, -70)))]
      + [(1.45, estocada(CELESTE, "Estocada final", 1.1, 8, 1.3, .7, .24, 3, 50), {}),
         (2.15, golpe("Victoria", [poligonos(CELESTE, 170, 0, 6.5), poligonos(("#ffffff", "#b8f0ff", "#ffffff"), 90, .15, 3),
                                   L("Luz que asciende", "Lo que queda del jefe.", "Punto de luz", c=CELESTE, base=dict(UNA, amount=60, lifetime=2.4, explosiveness=.4, speed=1.4), direction="Arriba", spread=30, shape="Caja", radius=.7, shape_height=1.8, turbulence=.5, size=.08, size_end=0, emission_power=4)]
                + remate(CELESTE, 7, .9, .16, shards=False)["layers"], 0, .9, .16, .8), {})],
      (2.4, 7.6, 1.5, 9, 24), cat=EP, extra=carga(CELESTE, .42) + paso(CELESTE, -3, .2, .25))
