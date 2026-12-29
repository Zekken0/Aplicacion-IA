"""Tajos de tinta: cortes negros con raíces, filo blanco y sangre de color.

Estudio de un combo de referencia medido a 60 fotogramas por segundo. La receta de cada corte:
cuerpo de tinta («Alfa»), estela oscura, venas brillantes que se apagan y un filo que solo vive en la punta.
"""
import math

from .combos import combo, golpe
from .estilos import refraccion
from .model import CATEGORIES
from .prefabs import GOLPE, UNA, L, by_name

TI = CATEGORIES[21]
# (filo, venas, brillo del suelo, estela oscura, tinta)
MENTA = ("#f4fff8", "#a8ffd8", "#3aff9a", "#0a6a44", "#020504")
CARMIN = ("#fff4f0", "#ffb0a0", "#ff2a3a", "#8a0a1a", "#050102")
VIOLETA = ("#fbf4ff", "#dcb0ff", "#a03aff", "#4a0a90", "#030106")
ABISMO = ("#f0fbff", "#a0e4ff", "#2a9aff", "#0a3a90", "#010306")
ORO = ("#fffbe8", "#ffe29a", "#ffb01a", "#8a5a0a", "#040301")


def corte(pal, at=(0, 1.7), phi=0, size=5.2, arc=78, thick=.62, inverso=False, yaw=0, life=.85, plano=False, tilt=0, roll=0, z=0.0, name="Corte de tinta", variante=0, shake=.14, stop=.012, gotas=8, contacto=.03):
    """Un tajo. El filo pasa por `at` (lateral, altura) y `phi` indica hacia dónde mira su curva.

    plano=True lo tumba: gira alrededor del personaje en lugar de dibujarse de frente.
    """
    filo, vena, luz, estela, tinta = pal
    r, a = size / 2, math.radians(phi)
    if plano:
        base = dict(render="Arco", pos_x=at[0], height=at[1], pos_z=z, angle=(phi + 180) % 360 - 180, yaw=yaw, tilt=tilt, roll=roll)
    else:
        base = dict(render="Arco", pos_x=at[0] - r * math.cos(a) * math.cos(math.radians(yaw)), height=at[1] - r * math.sin(a), pos_z=z + r * math.cos(a) * math.sin(math.radians(yaw)), roll=-90 if inverso else 90,
                    angle=((-phi if inverso else phi) + 180) % 360 - 180, yaw=yaw)
    raiz = ("tinta_raices", "tinta_raices_b")[variante % 2]
    capa = lambda n, note, tex, blend, c, t, **v: L(n, note, texture=tex, blend=blend, c=c, base=dict(UNA, lifetime=t), **{**base, **dict(size=size, arc=arc, thickness=thick, fade_out=.45), **v})
    return golpe(name, [
        capa("Estela oscura", "Color apagado que asoma cuando el brillo se va.", "tinta_estela", "Suave", (estela, estela, estela), life * 1.05, sweep=.10, thickness=min(1, thick * .8), size=size * 1.01, fade_in=.12, fade_out=.6, emission_power=1.5, opacity=.9),
        capa("Cuerpo de tinta", "Negro con raíces que cuelgan hacia dentro. Se deshace por erosión, como tinta en agua.", raiz, "Alfa", (tinta, tinta, tinta), life, sweep=.09, erosion=.95, erosion_soft=.35, emission_power=1, fade_out=.25, distortion=.03),
        capa("Venas", "Hilos de luz atrapados en la tinta.", "tinta_venas", "Aditiva", (filo, vena, luz), life * .42, sweep=.20, thickness=min(1, thick * .95), fade_out=.7, emission_power=1.5),
        capa("Filo", "Hoja blanca: solo brilla mientras pasa el arma.", "tinta_filo", "Aditiva", (filo, filo, vena), life * .20, sweep=.52, thickness=thick * .42, size=size * 1.005, fade_out=.55, emission_power=1.7),
        L("Gotas", "Salpican desde la punta.", texture="punto", blend="Aditiva", c=(filo, vena, luz), base=dict(GOLPE, drag=2.5), delay=contacto, amount=gotas, lifetime=.55, shape="Esfera", radius=r * .55, pos_x=at[0], height=max(.3, at[1]), pos_z=z, spread=180, speed=2.4, gravity=3, size=.055, size_random=.5, emission_power=2.6),
        L("Humo negro", "Tinta que se evapora.", "Humo vaporoso", c=("#0a0c0b", "#101312", "#181b1a"), blend="Alfa", base=dict(UNA, amount=3, lifetime=life * 1.1, size_random=.4), delay=.05, shape="Esfera", radius=r * .5, pos_x=at[0], height=at[1], pos_z=z - .1, speed=.35, spread=60, size=1.0, size_end=1.6, angle_random=1, fade_in=.2, fade_out=.65, opacity=.38),
        L("Reflejo en el suelo", "Luz de color bajo cada corte.", "Resplandor frío", c=(luz, luz, luz), base=dict(UNA, lifetime=.35), render="Suelo", pos_x=at[0], pos_z=z, height=.03, size=4.2, opacity=.17, fade_out=.8)], contacto, shake, stop)


def llamas_tinta(pal, n, radio, life, size, delay=0.0, x=0.0, vuelo=1.4, name="Llamas de tinta"):
    """Fuego negro con corazón de color que brota del suelo."""
    filo, vena, luz, estela, tinta = pal
    d = dict(delay=delay, shape="Disco", radius=radio, pos_x=x, direction="Arriba", spread=22, speed_random=.6, drag=1.2, angle_random=.10)
    return [
        L(name, "Lenguas negras.", "Llama desgarrada", blend="Alfa", c=(estela, tinta, tinta), base=dict(UNA, amount=n, lifetime=life, lifetime_random=.4, explosiveness=.75, size_random=.5), height=size * .35, speed=vuelo, size=size * .85, aspect=2.3, size_end=1.2, fade_in=.05, fade_out=.55, opacity=.95, **d),
        L(name + ": brillo", "Corazón luminoso, más bajo y breve.", "Llama viva", blend="Aditiva", c=(filo, luz, estela), base=dict(UNA, amount=max(3, int(n * .7)), lifetime=life * .55, lifetime_random=.4, explosiveness=.8, size_random=.5), height=size * .28, speed=vuelo * .7, size=size * .62, aspect=1.7, fade_in=.05, fade_out=.6, emission_power=1.2, opacity=.8, **d)]


def erupcion(pal, x=0.0, k=1.0, name="Erupción", shake=1.0, stop=.10, brasas=520, flash=0.0):
    """El golpe que rompe el suelo: destello, salpicón, placas, grietas, llamas de tinta y nube de brasas."""
    filo, vena, luz, estela, tinta = pal
    return golpe(name, [
        L("Manchas en el suelo", "Chorros de tinta que se quedan pegados.", texture="tinta_radial", blend="Alfa", c=(tinta, tinta, tinta), base=dict(UNA, lifetime=2.1), pos_x=x, render="Suelo", height=.02, size=9.5 * k, size_start=.15, size_ease=5, erosion=1, erosion_soft=.4, opacity=.9, fade_out=.3),
        L("Grietas negras", "Fisuras profundas.", texture="grietas_rayo", blend="Alfa", c=(tinta, tinta, tinta), base=dict(UNA, lifetime=2.2), pos_x=x, render="Suelo", height=.03, size=6.4 * k, size_start=.3, size_ease=9, opacity=.95, fade_out=.3),
        L("Sangre de las grietas", "Color que corre por dentro y se enfría.", texture="grietas_rayo", blend="Aditiva", c=(vena, luz, estela), base=dict(UNA, lifetime=1.15), pos_x=x, render="Suelo", height=.035, size=6.1 * k, size_start=.3, size_ease=9, emission_power=1.7, fade_out=.6),
        L("Placas del suelo", "Losas que se levantan alrededor y no vuelven.", "Bloque de roca", c="#4a4f55", base=dict(UNA, amount=34, lifetime=2.1, size_random=.5, speed=1.5), pos_x=x, render="Bloque", surface="Roca oscura", shape="Anillo", radius=1.15 * k, height=.03, direction="Hacia fuera", spread=22, drag=14, size=.62 * k, size_start=.2, size_ease=9, aspect=.42, fade_in=0, fade_out=.10),
        L("Escombros", "Trozos pequeños que rebotan.", "Bloque de roca", c="#3a3f45", base=dict(GOLPE, direction="Arriba", spread=58, drag=.4, size_end=.9), pos_x=x, render="Bloque", surface="Roca oscura", amount=40, lifetime=1.6, shape="Disco", radius=.8 * k, height=.1, speed=5.2 * k, speed_random=.6, gravity=13, size=.13 * k, size_random=.7, angle_random=1, spin=380, collision="Rebota", fade_out=.12),
        L("Luz", "Tiñe el suelo.", "Resplandor frío", c=(luz, luz, estela), base=dict(UNA, lifetime=.8), pos_x=x, render="Suelo", height=.05, size=9 * k, opacity=.32, fade_out=.8),
        L("Salpicón", "Líquido luminoso que revienta hacia fuera.", texture="salpicon", blend="Aditiva", c=(filo, vena, luz), base=dict(UNA, lifetime=.42), pos_x=x, render="Suelo", height=.10, size=5.4 * k, size_start=.3, size_ease=6, erosion=1, erosion_soft=.12, emission_power=1.7, fade_out=.25),
        L("Corona de salpicaduras", "La misma mancha, de pie.", texture="salpicon", blend="Aditiva", c=(vena, luz, estela), base=dict(UNA, lifetime=.35), pos_x=x, height=.35 * k, size=3.4 * k, size_start=.3, size_ease=6, erosion=1, erosion_soft=.12, emission_power=1.4, fade_out=.3)]
        + llamas_tinta(pal, 34, 2.0 * k, 1.05, 1.15 * k, .03, x, 2.6 * k) + [
        L("Pared de fuego", "Aro que se expande por el suelo.", "Llama viva", blend="Aditiva", c=(filo, luz, estela), base=dict(UNA, amount=34, lifetime=.75, explosiveness=.95, speed=5.5 * k, size_random=.4), delay=.05, pos_x=x, shape="Anillo", radius=.6 * k, height=.28 * k, direction="Hacia fuera", spread=6, drag=2.8, size=.85 * k, aspect=1.25, angle_random=.06, fade_in=.08, fade_out=.55, emission_power=1.3, opacity=.85),
        L("Nube negra", "Tinta en suspensión.", "Nube densa", blend="Alfa", c=("#050706", "#0a0d0c", "#141716"), base=dict(GOLPE, drag=2.2, size_end=1.9), delay=.06, pos_x=x, amount=16, lifetime=1.5, lifetime_random=.4, shape="Anillo", radius=1.0 * k, height=.45, speed=5.2 * k, size=1.2 * k, angle_random=1, fade_in=.15, fade_out=.7, opacity=.30),
        L("Jirones al aire", "Trozos de tinta que suben y se rompen.", "Llama desgarrada", blend="Alfa", c=(tinta, tinta, tinta), base=dict(GOLPE, direction="Arriba", spread=35, drag=1.6, size_end=.6), delay=.04, pos_x=x, amount=20, lifetime=1.3, lifetime_random=.4, shape="Disco", radius=1.5 * k, height=.4, speed=4.6 * k, gravity=1.8, size=.62 * k, size_random=.6, aspect=2.0, angle_random=1, spin=60, erosion=1, erosion_soft=.2, fade_out=.2),
        L("Nube de brasas", "Cientos de puntos que flotan. Son lo último que se va.", texture="punto", blend="Aditiva", c=(filo, luz, estela), base=dict(GOLPE, direction="Arriba", spread=80, drag=2.6, size_end=.4), delay=.08, pos_x=x, amount=brasas, lifetime=2.0, lifetime_random=.6, shape="Disco", radius=1.9 * k, height=.25, speed=4.4 * k, speed_random=.85, gravity=-.22, turbulence=.5, size=.07, size_random=.6, fade_out=.45, emission_power=3),
        L("Chispas alargadas", "Más rápidas: dan dirección a la nube.", "Chispa incandescente", c=(filo, vena, luz), base=dict(GOLPE, direction="Arriba", spread=78, drag=2.4), delay=.05, pos_x=x, render="Estirada", amount=120, lifetime=.9, lifetime_random=.5, shape="Disco", radius=1.5 * k, height=.2, speed=6.5 * k, speed_random=.7, gravity=2, size=.03, stretch=.035),
        L("Destello", "Punto blanco del contacto.", "Destello de golpe", c=(filo, filo, vena), base=dict(UNA, lifetime=.22), pos_x=x, height=.25, size=2.6 * k, fade_out=.7, emission_power=2.6),
        L("Línea de lente", "Raya horizontal finísima.", "Lente cinematográfica", c=(filo, vena, luz), base=dict(UNA, lifetime=.32), pos_x=x, height=.25, size=8 * k, aspect=.35, fade_out=.6, emission_power=3), dict(refraccion(7 * k, .45, .4), pos_x=x)], 0, shake, stop, flash, .35)


def ataque(name, desc, steps, tips, seq, view, **kw):
    combo(name, desc, steps, tips, seq, view, cat=TI, **kw)
    by_name(name)["backdrop"] = "Fondo gris"


# ================================================================ EL COMBO DE REFERENCIA
_rafaga = [(.84, 32, 128, False, 1.9), (.95, 40, 38, True, 1.8), (1.07, 0, 172, True, 2.0), (1.20, 12, 80, False, 1.9), (1.32, 34, 135, False, 1.9), (1.41, 14, 12, True, 1.8), (1.52, 6, 98, False, 1.8), (1.62, 26, 52, True, 1.9), (1.70, 4, 178, True, 1.7), (1.77, 20, 42, True, 1.5)]
ataque("Ráfaga de tinta espectral", "Un barrido, un silencio, diez cortes de tinta en un segundo y un golpe descendente que hace erupcionar el suelo.", [
    "El primer corte está solo y es enorme. Después hay medio segundo de calma: el jugador cree que ha terminado.",
    "La ráfaga lanza un corte cada décima de segundo. Ninguno se apaga antes de que llegue el siguiente, y la tinta se acumula hasta formar una maraña.",
    "El blanco solo existe en la punta del arma durante dos o tres fotogramas. El resto es negro: por eso el brillo impresiona tanto.",
    "El golpe final baja desde arriba y toca el suelo a los 1.98 s: ahí ocurre todo a la vez.",
    "Las brasas tardan casi dos segundos en irse. El combo dura uno; el recuerdo, tres.",
], ["Cambia los cinco colores de la paleta con «Cambiar tono».", "Quita cortes de la ráfaga en «Combo» para una versión corta.", "Usa fondo gris o claro: la tinta negra desaparece sobre negro."],
       [(.16, corte(MENTA, (0, 1.15), -90, 5.0, 172, .60, plano=True, roll=16, tilt=8, life=1.0, name="Barrido", gotas=16, shake=.3, stop=.03), {})]
       + [(t, corte(MENTA, (.10 * math.sin(i * 2.4), h), phi, 5.4 + .25 * (i % 3), 66, .60, inv, yaw, .85, name="Corte", variante=i, shake=.10 + .015 * i), {}) for i, (t, yaw, phi, inv, h) in enumerate(_rafaga)]
       + [(1.38, golpe("Brotes", llamas_tinta(MENTA, 9, .55, .8, .75, 0, 0, .9, "Brotes de tinta"), 0, 0, 0), {}),
          (1.88, corte(MENTA, (-.95, 2.35), 48, 6.0, 128, .80, True, 8, 1.15, name="Golpe descendente", variante=1, gotas=30, shake=.4, stop=.02, contacto=.06), {}),
          (1.98, erupcion(MENTA, .55, 1.05), {})],
       (2.12, 7.4, 1.5, 9, 6), duration=4.2)

# ================================================================ PIEZAS Y VARIACIONES
ataque("Tajo de tinta", "Un solo corte: la pieza básica para construir tus propios combos.", [
    "Cuatro capas en el mismo arco: estela, tinta, venas y filo. Cada una vive menos que la anterior.",
    "La tinta usa mezcla «Alfa»: tapa lo que hay detrás. El filo usa «Aditiva»: suma luz.",
    "El «Barrido» del filo es 0.52 y el de la tinta 0.09: la hoja se ve viajar y la tinta queda atrás.",
], ["Añádelo varias veces desde la pestaña «Combo» con ángulos distintos.", "Más salvaje: sube el grosor a 0.9."],
       [(.10, corte(MENTA, (0, 1.4), 118, 5.4, 105, .72, name="Tajo", gotas=22, shake=.35, stop=.05), {})], (.21, 5.8, 1.5, 6, 12), duration=1.2)

ataque("Cruz de tinta carmesí", "Dos cortes que forman una X y revientan en el centro.", [
    "El segundo corte llega cuando el primero aún está negro y húmedo: la X se ve completa un instante.",
    "Una pausa de dos décimas y la cruz estalla en lugar de desvanecerse.",
    "El rojo aparece poco y muy saturado: parece peligroso porque el resto es negro.",
], ["Tercer corte vertical para una estrella.", "Déjala flotando: retrasa el estallido hasta 1 s."],
       [(.12, corte(CARMIN, (0, 1.6), 128, 5.8, 92, .70, name="Primer trazo", gotas=16, shake=.3, stop=.03, life=1.0), {}), (.34, corte(CARMIN, (0, 1.6), 52, 5.8, 92, .70, True, name="Segundo trazo", variante=1, gotas=16, shake=.35, stop=.04, life=.9), {}),
        (.78, golpe("La cruz estalla", [
            *[L(f"Herida {k + 1}", "Se ilumina desde dentro.", "Lente cinematográfica", c=CARMIN[:3], base=dict(UNA, lifetime=.35), height=1.6, size=6.5, angle=a, fade_out=.6, emission_power=2) for k, a in enumerate((38, -38))],
            L("Salpicón", "Tinta que revienta.", texture="salpicon", blend="Alfa", c=(CARMIN[4],) * 3, base=dict(UNA, lifetime=.7), height=1.6, size=6, size_start=.25, size_ease=6, erosion=1, erosion_soft=.15, fade_out=.2),
            L("Salpicón rojo", "Corazón de la explosión.", texture="salpicon", blend="Aditiva", c=CARMIN[:3], base=dict(UNA, lifetime=.4), height=1.6, size=4.2, size_start=.25, size_ease=6, angle=70, erosion=1, erosion_soft=.12, emission_power=1.8, fade_out=.25),
            L("Jirones", "Vuelan en todas direcciones.", "Llama desgarrada", blend="Alfa", c=(CARMIN[4],) * 3, base=dict(GOLPE, drag=2.2, size_end=.5), amount=26, lifetime=1, shape="Esfera", radius=.4, height=1.6, spread=180, speed=6.5, gravity=3, size=.7, size_random=.6, aspect=2.0, angle_random=1, spin=120, erosion=1, erosion_soft=.2, fade_out=.2),
            L("Brasas", "Quedan flotando.", texture="punto", blend="Aditiva", c=(CARMIN[1], CARMIN[2], CARMIN[3]), base=dict(GOLPE, drag=2.8, size_end=.3), amount=200, lifetime=1.6, lifetime_random=.6, shape="Esfera", radius=.4, height=1.6, spread=180, speed=6, speed_random=.8, gravity=.3, size=.06, size_random=.6, emission_power=2.6, fade_out=.4),
            L("Destello", "Contacto.", "Destello de golpe", c=CARMIN[:3], base=dict(UNA, lifetime=.22), height=1.6, size=3, fade_out=.7, emission_power=2.4), refraccion(7, .45, 1.6)], 0, .9, .12, 0, .6), {})],
       (.50, 7, 1.6, 6, 6), duration=2.3)

ataque("Remolino de tinta violeta", "Tres giros completos que suben alrededor del personaje y dejan una espiral negra en el aire.", [
    "Cada giro es un arco de 330° un poco más alto y más pequeño que el anterior.",
    "La tinta de los tres convive y forma una torre.",
    "Al terminar, los jirones salen despedidos por la inercia.",
], ["Úsalo al recibir un ataque: es un contraataque en área."],
       [(.12 + .24 * k, corte(VIOLETA, (0, .55 + .62 * k), (-90, 60, 190)[k], 5.4 - .7 * k, 330, .50, plano=True, tilt=(7, -9, 6)[k], roll=(6, 5, -8)[k], life=1.05, name=f"Giro {k + 1}", variante=k, gotas=18, shake=.25 + .08 * k, stop=.025), {}) for k in range(3)]
       + [(.88, golpe("Inercia", [
           L("Jirones", "Escapan en tangente.", "Llama desgarrada", blend="Alfa", c=(VIOLETA[4],) * 3, base=dict(GOLPE, drag=1.8, size_end=.5), amount=30, lifetime=1.1, shape="Anillo", radius=1.3, shape_height=1.6, height=.4, speed=5.5, gravity=2, size=.7, size_random=.6, aspect=2.0, angle_random=1, spin=160, erosion=1, erosion_soft=.2, fade_out=.2),
           L("Brasas", "Suben en espiral.", texture="punto", blend="Aditiva", c=(VIOLETA[1], VIOLETA[2], VIOLETA[3]), base=dict(GOLPE, direction="Arriba", spread=50, drag=1.6, size_end=.3), amount=180, lifetime=1.6, lifetime_random=.6, shape="Anillo", radius=1.6, shape_height=1.4, height=.2, speed=2.6, orbit=.35, size=.055, emission_power=2.6, fade_out=.4),
           L("Onda", "Alcance del ataque.", texture="onda_aspera", blend="Aditiva", c=VIOLETA[1:4], base=dict(UNA, lifetime=.6), render="Suelo", height=.05, size=7.5, size_start=.2, size_ease=4, fade_out=.7), refraccion(7, .45, 1.1)] + llamas_tinta(VIOLETA, 16, 1.5, .9, .9), 0, .7, .08, 0, .4), {})],
       (.66, 7.6, 1.25, 17, 14), duration=2.4)

ataque("Caída abisal", "Un tajo vertical desde el cielo que clava la tinta en el suelo.", [
    "Solo dos golpes: anticipación corta y un impacto que ocupa toda la escena.",
    "El arco mide casi siete metros y barre en una décima de segundo.",
    "Placas, grietas y llamas llegan en ese orden, con centésimas de diferencia.",
], ["Es el remate perfecto: combínalo detrás de cualquier combo.", "Escala 1.5 para un jefe."],
       [(.30, corte(ABISMO, (-.85, 2.6), 46, 6.8, 140, .85, True, 6, 1.25, name="Tajo vertical", variante=1, gotas=34, shake=.4, stop=.02, contacto=.06), {}), (.41, erupcion(ABISMO, .85, 1.25, "Impacto abisal", 1, .14, 560, .3), {})],
       (.56, 9, 1.7, 10, 6), duration=2.9,
       extra=[L("Tinta que se reúne", "Anticipación en lo alto.", "Llama desgarrada", blend="Alfa", c=(ABISMO[4],) * 3, base=dict(UNA, amount=14, lifetime=.34, explosiveness=.5), pos_x=-2.2, height=3.8, shape="Superficie de esfera", radius=1.1, direction="Hacia dentro", spread=0, speed=3, size=.6, angle_random=1, fade_in=.3, fade_out=.1),
              L("Destello en la hoja", "Aviso.", "Destello de golpe", c=ABISMO[:3], base=dict(UNA, lifetime=.3, fade_in=.4), pos_x=-2.2, height=3.8, size=2.2, fade_out=.2)])

_oro = [(.12 + .085 * i, (i * 47) % 360, bool(i % 2), (-1) ** i * (6 + 3 * i)) for i in range(12)]
ataque("Mil trazos dorados", "Doce cortes de tinta y oro que cierran una esfera alrededor del enemigo.", [
    "Los ángulos avanzan 47° cada vez: nunca se repiten y el ojo los percibe como una esfera.",
    "Todos pasan por el mismo punto. La maraña de tinta es el centro de atención.",
    "Termina con un único corte horizontal, limpio, tras un silencio breve.",
], ["Sube la duración de cada corte para dejar al enemigo encerrado en tinta."],
       [(t, corte(ORO, (0, 1.5), phi, 5.0, 74, .58, inv, yaw, .95, name="Trazo", variante=i, gotas=5, shake=.08 + .012 * i, stop=.008), {}) for i, (t, phi, inv, yaw) in enumerate(_oro)]
       + [(1.42, corte(ORO, (0, 1.45), -90, 6.6, 190, .62, plano=True, roll=6, life=1.1, name="Corte final", gotas=40, shake=.8, stop=.13), {}),
          (1.47, golpe("Se abre la herida", [L("Línea de luz", "Un horizonte dorado.", "Lente cinematográfica", c=ORO[:3], base=dict(UNA, lifetime=.5), height=1.45, size=9, aspect=.5, fade_out=.6, emission_power=2.2),
              L("Tinta que cae", "Gotas pesadas.", texture="gota", blend="Alfa", c=(ORO[4],) * 3, base=dict(GOLPE, direction="Arriba", spread=80, drag=.6), amount=60, lifetime=1.2, shape="Esfera", radius=1, height=1.5, speed=4, gravity=9, size=.16, size_random=.6, fade_out=.2),
              L("Polvo de oro", "Queda suspendido.", texture="punto", blend="Aditiva", c=ORO[1:4], base=dict(GOLPE, drag=2.6, size_end=.3), amount=220, lifetime=1.9, lifetime_random=.6, shape="Esfera", radius=.9, height=1.5, spread=180, speed=5, speed_random=.8, gravity=.25, size=.055, emission_power=2.6, fade_out=.4), refraccion(8, .5, 1.45, power=2)], 0, .6, .04, 0, .6), {})],
       (1.02, 7, 1.5, 6, 4), duration=3.3)

ROSA = ("#fff6fb", "#ffc0e4", "#ff4ab0", "#8a1a5a", "#050104")
ataque("Guadaña del ocaso", "Tres medias lunas enormes, cada una más grande que la anterior, y un silencio antes de la última.", [
    "El tamaño crece 4.4 → 5.6 → 7.4 m: el jugador siente que el arma pesa cada vez más.",
    "Los tres arcos alternan el sentido: izquierda, derecha y de abajo arriba.",
    "La tercera luna llega tras medio segundo de espera y tiene la pausa de impacto más larga.",
], ["Alarga la espera antes del último corte para un ataque cargado.", "Con tono verde o azul parece otra arma."],
       [(.12, corte(ROSA, (0, 1.2), -90, 4.4, 200, .66, plano=True, roll=4, tilt=16, name="Primera luna", gotas=14, shake=.25, stop=.02, life=.9), {}),
        (.42, corte(ROSA, (0, 1.3), -90, 5.6, 210, .72, plano=True, roll=15, tilt=8, name="Segunda luna", variante=1, gotas=20, shake=.35, stop=.03, life=1.0), {}),
        (1.02, corte(ROSA, (0, 2.0), 100, 7.4, 150, .85, True, name="Luna final", gotas=46, shake=.85, stop=.13, life=1.3), {}),
        (1.07, golpe("Rastro en el suelo", [
            L("Surco de tinta", "La marca del arma.", texture="tinta_radial", blend="Alfa", c=(ROSA[4],) * 3, base=dict(UNA, lifetime=1.4), render="Suelo", height=.03, size=7.5, size_start=.2, size_ease=5, erosion=1, erosion_soft=.35, fade_out=.3),
            L("Brasas rosadas", "Suben despacio.", texture="punto", blend="Aditiva", c=ROSA[1:4], base=dict(GOLPE, direction="Arriba", spread=70, drag=2.2, size_end=.3), amount=260, lifetime=1.7, lifetime_random=.6, shape="Disco", radius=2.2, height=.2, speed=3.6, speed_random=.8, gravity=-.2, size=.065, size_random=.6, emission_power=2.8, fade_out=.4), refraccion(7, .45, 1.4)]
            + llamas_tinta(ROSA, 20, 2.0, .9, 1.0, 0, 0, 1.8), 0, .3, 0), {})],
       (1.13, 8, 1.7, 9, 4), duration=2.7)

ataque("Erupción de tinta", "Solo el impacto: placas, grietas, llamas negras y brasas. Pensado para cerrar cualquier combo.", [
    "Destello y línea de lente duran dos décimas: marcan el contacto exacto.",
    "El salpicón luminoso se deshace con «Erosión» mientras nacen las llamas oscuras.",
    "Las placas quedan levantadas hasta el final: el terreno recuerda el golpe.",
], ["Añádelo como último golpe en la pestaña «Combo».", "Cambia «Superficie» a hielo o lava para otro terreno."],
       [(.12, erupcion(VIOLETA, 0, 1.0), {})], (.34, 7.2, 1.0, 14, 8), duration=2.5)
