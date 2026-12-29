"""Biblioteca de prefabs. Cada capa lleva una nota que explica su función."""
from . import materials
from .model import CATEGORIES, new_effect, new_layer
from .properties import PROPS

AV, MA, EL, CO, SF = CATEGORIES[:5]
# Cámara recomendada para miniatura: nombre -> (segundo, distancia, altura, inclinación, giro)
VIEWS = {}
ALL = []


def L(name, note, material=None, c=None, base=None, **v):
    """Crea una capa: valores del material, luego la plantilla `base` y al final los propios."""
    vals = {}
    if material:
        tmp = {}
        materials.apply(tmp, materials.BY_NAME[material])
        vals = {k: x for k, x in tmp.items() if k in PROPS}
    vals.update(base or {})
    vals.update(v)
    if c:
        vals["color"], vals["color_mid"], vals["color_end"] = c if isinstance(c, tuple) else (c, c, c)
        vals["color"] = materials.tint(vals["color"], vals["color_mid"])
    layer = new_layer(name, note, **vals)
    layer["material"] = material or ""
    return layer


# Pieza única y estable (escudos, círculos): no nace ni muere a la vista.
FIJA = dict(amount=1, lifetime=60, lifetime_random=0, fade_in=0, fade_out=0, speed=0, size_random=0, radius=0)
# Luz constante: dos partículas que se funden una con otra.
LUZ = dict(amount=2, lifetime=1, lifetime_random=0, fade_in=.5, fade_out=.5, speed=0, size_random=0, radius=0)
# Golpe: todo nace a la vez y se frena.
GOLPE = dict(emission="Ráfaga", explosiveness=1, direction="Hacia fuera", spread=30, drag=5, size_end=0)
# Pieza única que aparece una vez por ciclo.
UNA = dict(emission="Ráfaga", explosiveness=1, amount=1, lifetime_random=0, size_random=0, speed=0, radius=0, fade_in=0)


def suelo(size, color, power=1, **v):
    d = dict(LUZ, render="Suelo", size=size, texture="resplandor", emission_power=power, opacity=.5, c=color)
    d.update(v)
    return L("Luz en el suelo", "Mancha de luz que asienta el efecto: sin ella parece flotar sobre la escena.", **d)


def P(name, cat, desc, duration, steps, tips, *layers, view=(1.5, 6, 1, 14)):
    VIEWS[name] = (*view, 14)[:5]
    ALL.append(new_effect(name, cat, desc, list(layers), duration, steps=steps, tips=tips))


# ============================================================ AVENTURA Y ENTORNO
P("Fogata", AV, "Fuego de campamento con brasas, humo y luz cálida.", 3, [
    "Empieza por el cuerpo del fuego: pocas llamas grandes, sin opacidad total, que nacen en un disco pequeño y se encogen al subir.",
    "Añade un núcleo más claro y pequeño en la base: el fuego siempre es más caliente abajo.",
    "Suma brasas con turbulencia. Son diminutas, pero dan toda la sensación de calor.",
    "Pon el humo más arriba, tenue y creciendo. Termina con el resplandor y la luz del suelo.",
], ["Antorcha: baja el radio a 0.08 y el tamaño a la mitad.", "Fuego mágico: aplica «Fuego azul» a las capas de llamas y cambia las brasas a celeste.",
    "Viento: inclina la capa de llamas 10–15°."],
  suelo(4.5, "#ff7a24", 1, flicker=.3),
  L("Humo", "Da altura al efecto. Nace por encima de las llamas para no ensuciar el color.", "Humo gris", amount=16, lifetime=3.2, height=1.2, radius=.15, shape="Disco", speed=.7, spread=12, size=.7, size_start=.5, size_end=2.2, turbulence=.4, turbulence_scale=.5, angle_random=1, spin=14, fade_in=.3, fade_out=.7, opacity=.2),
  L("Llamas", "Cuerpo principal: da la silueta y el color.", "Fuego realista", amount=26, lifetime=.95, shape="Disco", radius=.32, speed=.95, spread=12, gravity=-.6, size=1.15, size_start=.8, size_end=.35, aspect=1.35, height=.38, angle_random=.06, fade_in=.15, fade_out=.45, turbulence=.12, opacity=.8),
  L("Núcleo", "Zona más caliente, en la base.", "Fuego realista", c=("#fffbe0", "#ffd060", "#ff8a24"), amount=12, lifetime=.6, shape="Disco", radius=.14, speed=.6, spread=8, size=.55, size_end=.3, aspect=1.2, height=.25, fade_in=.15, fade_out=.5, emission_power=2.6),
  L("Brasas", "Detalle fino y errático que transmite calor.", "Punto de luz", c=("#ffe2a0", "#ff8a2a", "#c22a08"), amount=34, lifetime=2.2, lifetime_random=.6, shape="Disco", radius=.25, height=.4, speed=1.4, spread=22, gravity=-.4, turbulence=.6, turbulence_scale=1.8, size=.06, size_end=0, emission_power=4),
  L("Resplandor", "Luz que se derrama en el aire. El parpadeo le da vida.", "Resplandor cálido", base=dict(LUZ, lifetime=.7), size=3.2, height=.7, opacity=.28, flicker=.3),
  view=(3, 4.2, .95, 10))

P("Humo", AV, "Columna de humo suave que asciende y se dispersa.", 6, [
    "Usa la textura animada de humo con mezcla Alfa: el humo tapa, no brilla.",
    "Haz que nazca pequeño y crezca al subir, y reparte ángulos al azar para que no se note la repetición.",
    "Baja la opacidad y sube la cantidad hasta que las partículas se fundan entre sí.",
], ["Chimenea: radio 0.1 y velocidad 1.5.", "Señal de humo: cambia los tres colores a rojo o verde.", "Más realista: añade una segunda capa más oscura y pequeña en la base."],
  L("Humo de fondo", "Masa grande y muy tenue: da volumen.", "Nube densa", c=("#6a6d73", "#55585e", "#3d4045"), amount=26, lifetime=5, radius=.2, shape="Disco", speed=.8, speed_random=.3, spread=10, size=1.1, size_start=.5, size_end=2.8, turbulence=.6, turbulence_scale=.4, angle_random=1, spin=10, fade_in=.2, fade_out=.7, opacity=.5),
  L("Humo con detalle", "Volutas más claras y pequeñas que marcan la forma.", "Humo vaporoso", c=("#c4c7cc", "#9a9da3", "#777a80"), amount=34, lifetime=3.6, radius=.14, shape="Disco", speed=.9, speed_random=.3, spread=8, size=.65, size_start=.45, size_end=2.2, turbulence=.45, turbulence_scale=.6, angle_random=1, spin=18, fade_in=.15, fade_out=.65, opacity=.55),
  view=(5, 5.6, 1.7, 6))

P("Polvo mágico", AV, "Motas brillantes que flotan en el ambiente.", 5, [
    "Llena una caja amplia con pocas partículas muy pequeñas.",
    "Deja la velocidad casi a cero y confía el movimiento a la turbulencia.",
    "Añade una segunda capa con estrellas que parpadean: es la que atrae la mirada.",
], ["Luciérnagas: color verde amarillento y parpadeo a 0.9.", "Polvo real bajo el sol: mezcla Suave, color crema e intensidad 1."],
  L("Motas", "Relleno ambiental suave.", "Punto de luz", c=("#fff4ff", "#e2c4ff", "#a88cff"), amount=70, lifetime=5, shape="Caja", radius=2, shape_height=2.4, speed=.12, spread=180, turbulence=.7, turbulence_scale=.8, size=.12, fade_in=.3, fade_out=.4, flicker=.3),
  L("Destellos", "Puntos de interés que titilan.", "Polvo de hadas", amount=22, lifetime=2.2, shape="Caja", radius=1.8, shape_height=2.2, speed=.1, spread=180, turbulence=.4, size=.6, size_start=.5, size_end=0, fade_in=.3, fade_out=.4),
  view=(5, 4, 1.2, 10))

P("Hojas al viento", AV, "Hojas de otoño arrastradas por una brisa.", 6, [
    "Usa una caja ancha como origen y dirección «Adelante» para simular el viento.",
    "La clave está en la rotación propia y la turbulencia: una hoja nunca cae recta.",
    "Añade trazos de viento casi invisibles para explicar por qué se mueven.",
], ["Primavera: aplica «Pétalo de cerezo» y baja la gravedad.", "Vendaval: velocidad 6 y estirado de las rachas a 0.4."],
  L("Hojas", "Protagonistas del efecto.", "Hoja de otoño", amount=34, lifetime=4.5, shape="Caja", radius=2.2, shape_height=2.6, height=.4, speed=1.1, spread=18, direction="Adelante", gravity=.18, turbulence=1, turbulence_scale=.9, size=.34, size_random=.5, angle_random=1, spin=160, fade_in=.12, fade_out=.2),
  L("Hojas verdes", "Un segundo color evita la monotonía.", "Hoja natural", amount=10, lifetime=4.5, shape="Caja", radius=2.2, shape_height=2.4, height=.4, speed=1.3, spread=18, direction="Adelante", gravity=.15, turbulence=1, size=.3, size_random=.5, angle_random=1, spin=200, fade_in=.12, fade_out=.2),
  L("Rachas de viento", "Hacen visible el aire.", texture="resplandor", render="Estela", amount=7, lifetime=2.2, shape="Caja", radius=2, shape_height=2.2, height=.4, direction="Adelante", speed=2.2, spread=5, turbulence=.7, turbulence_scale=.6, stretch=.7, size=.035, fade_in=.3, fade_out=.5, opacity=.28, c="#cfe4ea"),
  view=(5, 4.6, 1.5, 10))

P("Nevada", AV, "Nieve tranquila con copos en primer plano.", 8, [
    "Emite hacia abajo desde una caja elevada.",
    "Separa la nieve en dos capas: puntos pequeños lejanos y copos grandes cercanos. Eso crea profundidad.",
    "Una niebla baja muy tenue une el suelo con el resto.",
], ["Ventisca: velocidad 5, inclinación 40° y modo Estirada.", "Ceniza volcánica: aplica «Ceniza» y tiñe la niebla de rojo."],
  L("Niebla baja", "Une el suelo con la nieve.", "Niebla helada", amount=12, lifetime=6, shape="Disco", radius=2.6, height=.2, speed=.1, size=2.2, size_end=1.4, angle_random=1, spin=5, fade_in=.4, fade_out=.5, opacity=.12),
  L("Nieve lejana", "Muchos puntos simples y baratos.", "Punto de luz", c="#dcecff", amount=220, lifetime=5, shape="Caja", radius=3, height=3.6, speed=.7, speed_random=.4, spread=8, direction="Abajo", turbulence=.5, turbulence_scale=.7, size=.08, emission_power=1.3, core=0, fade_in=.1, fade_out=.2),
  L("Copos", "Pocos y con forma reconocible.", "Copo de nieve", amount=30, lifetime=5, shape="Caja", radius=2.2, height=3.4, speed=.62, speed_random=.3, spread=10, direction="Abajo", turbulence=.7, size=.24, angle_random=1, spin=45, fade_in=.1, fade_out=.2),
  view=(6, 4.6, 1.6, 8))

P("Lluvia", AV, "Lluvia con salpicaduras y ondas en el suelo.", 4, [
    "Las gotas son trazos: usa «Estirada» y mucha velocidad.",
    "Ajusta la duración para que mueran justo al tocar el suelo (altura ÷ velocidad).",
    "Las ondas y salpicaduras son capas independientes: el ojo las relaciona solo.",
], ["Tormenta: duplica la cantidad, inclina 15° y añade «Rayo celeste» en ráfaga.", "Lluvia ácida: tiñe todo de verde."],
  L("Gotas", "Trazos rápidos.", texture="chispa", render="Estirada", c="#a8cdea", amount=260, lifetime=.42, lifetime_random=0, shape="Caja", radius=3, height=4.2, direction="Abajo", speed=10, speed_random=.1, spread=2, size=.045, aspect=3, stretch=.06, size_random=.3, fade_in=.1, fade_out=.1, opacity=.9, emission_power=1.5),
  L("Ondas", "Círculos donde cae cada gota.", "Anillo limpio", c="#a8d4f0", render="Suelo", amount=46, lifetime=.6, shape="Disco", radius=3, speed=0, size=.42, size_start=0, size_end=1, size_ease=2, fade_in=0, fade_out=.9, emission_power=1.5, opacity=.9),
  L("Salpicaduras", "Gotitas que rebotan.", "Punto de luz", c="#d0e8fa", amount=90, lifetime=.28, shape="Disco", radius=3, speed=1.3, spread=45, gravity=9, size=.05, emission_power=1.6, core=0),
  L("Bruma", "Suaviza el horizonte.", "Niebla helada", c="#8fa8bc", amount=8, lifetime=5, shape="Disco", radius=2.4, height=.3, speed=.1, size=2.4, angle_random=1, fade_in=.4, fade_out=.5, opacity=.1),
  view=(3, 4.4, 1.1, 18))

P("Pétalos de cerezo", AV, "Pétalos que caen con calma, con rayos de sol.", 7, [
    "Caída lenta: gravedad mínima y turbulencia amplia.",
    "Varía el tamaño para simular distancia.",
    "Los rayos de sol en mezcla aditiva dan ambiente con muy pocas partículas.",
], ["Ataque floral: cambia a ráfaga con dirección «Hacia fuera» y giro orbital 0.5."],
  L("Rayos de sol", "Ambiente cálido con solo 5 partículas.", "Rayos de sol", amount=5, lifetime=5, shape="Caja", radius=1.8, height=1.7, speed=.05, size=1.3, aspect=2.6, tilt=-14, fade_in=.4, fade_out=.5, opacity=.26),
  L("Pétalos", "Elemento principal.", "Pétalo de cerezo", amount=60, lifetime=6, shape="Caja", radius=2.4, height=3.2, direction="Abajo", speed=.45, spread=20, turbulence=1, turbulence_scale=.8, size=.22, size_random=.5, angle_random=1, spin=110, fade_in=.08, fade_out=.2, emission_power=1.1),
  L("Motas de luz", "Polen iluminado por el sol.", "Punto de luz", amount=30, lifetime=4, shape="Caja", radius=2.2, shape_height=2.6, speed=.08, spread=180, turbulence=.5, size=.035, fade_in=.3, fade_out=.4, opacity=.7),
  view=(6.5, 4.6, 1.5, 8))

P("Aterrizaje con polvo", AV, "Nube baja de polvo al caer o frenar.", 1.8, [
    "El polvo sale en anillo y a ras de suelo: dirección «Hacia fuera» con poca apertura.",
    "Mucha velocidad y mucha resistencia: sale disparado y se detiene.",
    "Añade piedrecitas con gravedad para dar peso y una onda tenue para marcar el golpe.",
], ["Pisada: divide todo entre tres y deja solo la nube.", "Criatura pesada: añade «Grietas de lava» en el suelo con color marrón."],
  L("Onda en el suelo", "Marca el instante del contacto.", "Onda de choque", c=("#e8d8b8", "#b89c74", "#7a6448"), base=dict(UNA, lifetime=.5), render="Suelo", size=3.4, size_start=.15, size_ease=4, fade_out=.8, emission_power=1, opacity=.5),
  L("Anillo de polvo", "Masa principal.", "Polvo de tierra", base=dict(GOLPE, size_end=1.9), amount=34, lifetime=1.2, shape="Anillo", radius=.35, height=.18, speed=5.5, speed_random=.45, gravity=-.25, size=.62, size_start=.45, size_ease=2, angle_random=1, spin=30, fade_in=.05, fade_out=.75, opacity=.75) ,
  L("Piedrecitas", "Escombros con peso real.", "Roca", base=dict(GOLPE, drag=.4, size_end=.8, direction="Arriba", spread=62), amount=22, lifetime=.8, shape="Anillo", radius=.3, speed=4.2, speed_random=.7, gravity=11, size=.1, size_random=.7, angle_random=1, spin=400, fade_out=.15),
  view=(.4, 5, .7, 14))

# ============================================================ MAGIA Y FANTASÍA
P("Aura arcana", MA, "Energía que envuelve a un personaje.", 3, [
    "Activa el maniquí para tener una referencia de escala.",
    "Rodea al personaje con un cilindro abierto hacia arriba, de contorno suave.",
    "Añade un sello en el suelo que gira despacio y chispas que suben en espiral.",
    "Unas estelas verticales aportan velocidad sin llenar la pantalla.",
], ["Aura de poder: aplica «Llamas en columna» al cilindro.", "Curación: cambia la paleta a verde y dorado y baja la velocidad.", "Subida de nivel: pon todo en ráfaga con columna de luz."],
  suelo(3.6, "#7a3cff"),
  L("Sello del suelo", "Ancla el aura al personaje.", "Círculo mágico", c=("#c8a8ff", "#a56bff", "#7a45ff"), base=dict(LUZ, lifetime=6), render="Suelo", size=2.4, spin=18),
  L("Cortina de energía", "Volumen que envuelve la silueta.", "Columna de luz", c=("#c9a8ff", "#9a5cff", "#5a24e0"), base=LUZ, render="Cilindro", size=1.35, aspect=1.65, taper=1.25, fresnel=-.35, scroll_y=.8, tile_x=3, emission_power=1.6, opacity=.55),
  L("Chispas en espiral", "Dan vida y dirección ascendente.", "Punto de luz", c=("#f4e8ff", "#b98cff", "#6a35ff"), amount=60, lifetime=1.8, shape="Anillo", radius=.7, shape_height=.6, speed=1, orbit=.45, size=.07, size_end=0, fade_in=.15, emission_power=3.5),
  L("Estelas", "Líneas rápidas que elevan la energía.", render="Estela", texture="resplandor", c=("#ffffff", "#b98cff", "#6a35ff"), amount=9, lifetime=1.3, shape="Anillo", radius=.62, speed=1.7, orbit=.7, stretch=.4, size=.06, fade_in=.1, fade_out=.4, emission_power=2.5),
  view=(3, 4.4, 1, 14))

P("Portal mágico", MA, "Portal vertical con vórtice, borde de energía y runas.", 4, [
    "Construye el portal tumbado en el suelo y ponlo de pie con «Inclinación» 90°.",
    "Dos vórtices girando en sentidos opuestos crean la profundidad.",
    "El borde se hace con muchas partículas en anillo que orbitan.",
    "Las partículas «Hacia dentro» indican que el portal absorbe.",
], ["Portal infernal: colores rojo y naranja, y borde con «Fuego realista».", "Portal tecnológico: cambia las runas por «Hexágono»."],
  L("Fondo oscuro", "Una base opaca y oscura hace que el brillo destaque sobre cualquier fondo.", texture="disco", blend="Alfa", c="#080420", base=dict(FIJA), render="Suelo", height=1.3, tilt=90, size=2.15, opacity=.92),
  L("Vórtice lejano", "Capa profunda, lenta y oscura.", "Vórtice", c=("#5a2cff", "#3a1ad0", "#24109a"), base=dict(LUZ, lifetime=8), render="Suelo", height=1.3, tilt=90, size=2.3, spin=-50, emission_power=1.5),
  L("Vórtice cercano", "Capa brillante que gira al revés.", "Vórtice", c=("#a8f0ff", "#48c9ff", "#3a6bff"), base=dict(LUZ, lifetime=5), render="Suelo", height=1.3, tilt=90, size=1.7, spin=110, emission_power=1.7),
  L("Borde de energía", "Define la silueta del portal.", "Punto de luz", c=("#ffffff", "#48c9ff", "#6a35ff"), amount=170, lifetime=.9, shape="Anillo", radius=1.12, height=1.3, tilt=90, direction="Hacia fuera", speed=.18, spread=70, orbit=.35, size=.17, size_end=0, emission_power=2.6),
  L("Aro", "Línea nítida que cierra la forma.", "Anillo limpio", c="#6fd8ff", base=dict(LUZ, lifetime=1.4), render="Suelo", height=1.3, tilt=90, size=2.85, distortion=.12, emission_power=2.4),
  L("Runas", "Detalle narrativo: indica que es magia.", "Runas flotantes", c=("#ffffff", "#8fdcff", "#7a45ff"), amount=12, lifetime=4, shape="Anillo", radius=1.5, height=1.3, tilt=90, speed=0, orbit=.06, size=.24, size_random=.2, fade_in=.25, fade_out=.3),
  L("Absorción", "Partículas que caen hacia el centro.", "Chispa incandescente", c=("#dff8ff", "#7fd8ff", "#7a45ff"), render="Estirada", amount=36, lifetime=1, shape="Anillo", radius=2, height=1.3, tilt=90, direction="Hacia dentro", spread=0, speed=1.9, orbit=.25, size=.04, stretch=.1, fade_in=.3, fade_out=.3),
  view=(4, 5, 1.3, 5, 68))

P("Hechizo de energía", MA, "Carga de energía que se acumula y estalla.", 2.4, [
    "Divide el efecto en tres tiempos: carga, estallido y disipación.",
    "En la carga, las partículas van «Hacia dentro» y la esfera crece.",
    "Con un retraso de 1 s llega el destello: muy corto, muy brillante.",
    "Después, onda y chispas «Hacia fuera». El contraste entre calma y golpe es lo que da fuerza.",
], ["Kamehameha: cambia el estallido por un «Haz de láser» en cilindro inclinado 90°.", "Hechizo de sombra: paleta violeta oscura y una capa Alfa negra detrás."],
  L("Absorción", "Carga: la energía viaja hacia el centro.", "Chispa incandescente", c=("#5a7dff", "#8fa8ff", "#ffffff"), render="Estirada", emission="Ráfaga", explosiveness=.25, amount=70, lifetime=.6, shape="Superficie de esfera", radius=1.5, height=1.2, direction="Hacia dentro", spread=0, speed=3, orbit=.3, size=.05, stretch=.12, fade_in=.3, fade_out=.1),
  L("Núcleo que crece", "Muestra cuánta energía se ha acumulado.", "Punto de luz", c=("#7d8cff", "#a8b8ff", "#ffffff"), base=dict(UNA, lifetime=1.05, fade_in=.1), height=1.2, size=1.5, size_start=0, size_end=1, fade_out=.05, emission_power=2.2, flicker=.25),
  L("Arcos", "Energía inestable alrededor del núcleo.", "Arcos eléctricos", c=("#dfe4ff", "#7d8cff", "#5a45ff"), emission="Ráfaga", explosiveness=0, amount=12, lifetime=.5, height=1.2, speed=0, size=1.2, angle_random=1),
  L("Destello", "Instante del estallido: dura menos de 0.2 s.", "Destello de golpe", c=("#ffffff", "#b8c4ff", "#5a6bff"), base=dict(UNA, lifetime=.22), delay=1.02, height=1.2, size=5, size_start=.5, size_ease=3, fade_out=.8),
  L("Onda", "Expansión de la energía.", "Onda de choque", c=("#ffffff", "#8f9cff", "#4a35ff"), base=dict(UNA, lifetime=.55), delay=1.03, height=1.2, size=4.4, size_start=.1, size_ease=4, fade_out=.7),
  L("Chispas", "Restos que se dispersan.", "Punto de luz", c=("#ffffff", "#8f9cff", "#4a35ff"), base=GOLPE, delay=1.03, amount=90, lifetime=.95, height=1.2, radius=.1, shape="Esfera", speed=9, speed_random=.75, turbulence=.4, size=.13, emission_power=3.5),
  view=(1.14, 5.5, 1.2, 8))

P("Círculo de invocación", MA, "Sello en el suelo que se dibuja y libera pilares de luz.", 4, [
    "Dos sellos superpuestos que giran en sentidos opuestos: sencillo y siempre eficaz.",
    "Haz que aparezcan creciendo, con aceleración de escala alta.",
    "Los pilares llegan 0.6 s después: el jugador lee primero el aviso y luego el poder.",
    "Runas y motas suben para llenar el espacio vertical.",
], ["Zona de daño: paleta roja y sin pilares.", "Invocar enemigo: añade «Humo mágico» en el centro al segundo 1.5."],
  suelo(5.5, "#7a24ff", **dict(emission="Ráfaga", explosiveness=1, amount=1, lifetime=3.8, fade_in=.15, fade_out=.25)),
  L("Sello exterior", "Aviso visual principal.", "Sello floral", c=("#e8c8ff", "#c070ff", "#7a24ff"), base=dict(UNA, lifetime=3.8), render="Suelo", size=4, size_start=.2, size_ease=9, spin=-14, fade_in=.08, fade_out=.2),
  L("Sello interior", "Gira al contrario para dar profundidad.", "Círculo mágico", c=("#ffffff", "#e09cff", "#9a45ff"), base=dict(UNA, lifetime=3.6), delay=.15, render="Suelo", height=.03, size=2.6, size_start=.2, size_ease=9, spin=26, fade_in=.08, fade_out=.2),
  L("Muro de luz", "Volumen que delimita la zona.", "Columna de luz", c=("#f0d0ff", "#b45cff", "#6a1ae0"), base=dict(UNA, lifetime=3), delay=.5, render="Cilindro", size=3.8, aspect=.55, fresnel=0, tile_x=6, tile_y=.5, scroll_y=.5, emission_power=1.4, fade_in=.15, fade_out=.4, opacity=.7),
  L("Pilares", "Líneas de luz que suben.", render="Estirada", texture="chispa", c=("#ffffff", "#d08cff", "#7a24ff"), emission="Ráfaga", explosiveness=.2, delay=.6, amount=46, lifetime=1.2, shape="Disco", radius=1.8, speed=2.4, spread=0, size=.06, aspect=6, stretch=.25, fade_in=.2, emission_power=2.6),
  L("Runas ascendentes", "Refuerzan el tema mágico.", "Runas flotantes", c=("#ffffff", "#e09cff", "#9a45ff"), emission="Ráfaga", explosiveness=.2, delay=.5, amount=20, lifetime=1.6, shape="Anillo", radius=1.6, speed=.7, spread=0, size=.24, fade_in=.2),
  view=(1.7, 6, .8, 28))

P("Orbe de sombra", MA, "Esfera oscura rodeada de energía violeta.", 3, [
    "Lo oscuro no se puede hacer con mezcla Aditiva: el centro usa Alfa y color casi negro.",
    "Rodea la oscuridad con brillo: el contraste es lo que la hace visible.",
    "Humo que orbita y partículas que caen hacia dentro indican gravedad.",
], ["Agujero negro: añade un disco inclinado con «Vórtice».", "Proyectil: reduce el tamaño y añade una Estela con dirección «Adelante»."],
  suelo(3.4, "#5a14c8", .8),
  L("Halo", "Hace visible la silueta oscura.", "Resplandor frío", c="#7a24ff", base=LUZ, height=1.3, size=3, opacity=.6),
  L("Humo violeta", "Da masa y movimiento.", "Humo mágico", amount=26, lifetime=1.8, shape="Superficie de esfera", radius=.55, height=1.3, direction="Hacia fuera", speed=.12, orbit=.3, size=.85, size_end=.5, angle_random=1, spin=30, fade_in=.3, fade_out=.5),
  L("Núcleo negro", "Centro opaco y oscuro.", texture="disco", blend="Alfa", c="#05010c", base=FIJA, height=1.3, size=.95, opacity=.97),
  L("Superficie", "Filamentos sobre la esfera.", "Energía pura", c=("#e8b8ff", "#a03cff", "#5a14e0"), base=dict(LUZ, lifetime=3), render="Esfera", height=1.3, size=1.05, fresnel=.75, spin=30, emission_power=2.2),
  L("Absorción", "Materia que cae hacia el orbe.", "Chispa incandescente", c=("#5a24ff", "#c88cff", "#ffffff"), render="Estirada", amount=44, lifetime=.9, shape="Superficie de esfera", radius=1.5, height=1.3, direction="Hacia dentro", spread=0, speed=1.5, orbit=.4, size=.04, stretch=.12, fade_in=.3, fade_out=.2),
  L("Rayos", "Inestabilidad.", "Arcos eléctricos", c=("#ffffff", "#c070ff", "#6a14ff"), amount=3, lifetime=.35, height=1.3, speed=0, size=2.2, angle_random=1, emission_power=2.5),
  view=(3, 4.4, 1.25, 8))

P("Curación", MA, "Luz verde y dorada que asciende suavemente.", 3, [
    "La curación es amable: sin golpes, sin rojos, con todo subiendo despacio.",
    "Usa apariciones graduales altas para que nada salte.",
    "Mezcla verde con un poco de dorado para que no parezca veneno.",
], ["Maná: paleta azul.", "Resurrección: añade «Pluma blanca» cayendo y una columna dorada."],
  suelo(3.4, "#3cff8a"),
  L("Círculo", "Zona de efecto.", "Sello arcano", c=("#d8ffd0", "#6aff9a", "#2cd46a"), base=dict(LUZ, lifetime=5), render="Suelo", size=2.3, spin=12, emission_power=1.7),
  L("Columna suave", "Luz que envuelve al personaje.", "Columna de luz", c=("#eaffd8", "#7affa0", "#2cd47a"), base=dict(LUZ, lifetime=2), render="Cilindro", size=1.5, aspect=1.5, scroll_y=.35, emission_power=1.1, opacity=.5),
  L("Destellos", "Brillos limpios que suben.", "Estrella brillante", c=("#ffffff", "#c8ffb0", "#5affa0"), amount=30, lifetime=2, shape="Disco", radius=.75, speed=.85, spread=5, size=.22, size_start=0, size_end=0, fade_in=.2),
  L("Motas doradas", "El dorado separa curación de veneno.", "Punto de luz", c=("#fffbe0", "#ffe48a", "#ffc84a"), amount=40, lifetime=2.2, shape="Disco", radius=.8, speed=.7, orbit=.12, turbulence=.25, size=.06, size_end=0, fade_in=.2),
  view=(3, 4.4, 1, 14))

P("Meteorito arcano", MA, "Proyectil que cae y explota en el suelo.", 2.6, [
    "El proyectil es una Estela que cae en diagonal gracias a «Inclinación».",
    "Calcula el retraso del impacto: altura ÷ velocidad.",
    "Al impactar: destello, onda, chispas y grietas, en ese orden y muy juntos.",
], ["Lluvia de meteoritos: cantidad 6, explosividad 0.2 y origen «Disco».", "Bola de fuego: aplica materiales de fuego a la estela y a las chispas."],
  L("Estela", "Recorrido del proyectil.", render="Estela", texture="resplandor", c=("#e8d0ff", "#c08cff", "#ffffff"), emission="Ráfaga", explosiveness=1, amount=5, lifetime=.62, lifetime_random=0, height=6.2, shape="Esfera", radius=.12, direction="Abajo", spread=0, speed=10, speed_random=.02, size=.5, size_random=.6, stretch=.35, fade_in=0, fade_out=0, emission_power=3, core=.8),
  L("Destello", "Golpe de luz.", "Destello de golpe", c=("#ffffff", "#d8b0ff", "#7a35ff"), base=dict(UNA, lifetime=.25), delay=.6, height=.4, size=5.5, size_start=.5, size_ease=3, fade_out=.8),
  L("Grietas", "Consecuencia: el suelo recuerda el golpe.", "Grietas de lava", c=("#ffffff", "#b06cff", "#4a14b8"), base=dict(UNA, lifetime=1.8), delay=.62, render="Suelo", size=3.4, size_start=.6, size_ease=9, fade_out=.6),
  L("Onda", "Expansión a ras de suelo.", "Onda de choque", c=("#ffffff", "#c08cff", "#5a24ff"), base=dict(UNA, lifetime=.6), delay=.61, render="Suelo", height=.05, size=6, size_start=.1, size_ease=4, fade_out=.7),
  L("Humo", "Disipación.", "Humo mágico", base=dict(GOLPE, size_end=2.4), delay=.62, amount=18, lifetime=1.6, shape="Disco", radius=.4, height=.3, speed=3.4, size=.9, size_start=.6, angle_random=1, spin=25, fade_out=.8, opacity=.3),
  L("Chispas", "Energía que salta.", "Chispa incandescente", c=("#ffffff", "#c890ff", "#6a24ff"), base=dict(GOLPE, direction="Arriba", spread=75, drag=1.5), render="Estirada", delay=.61, amount=70, lifetime=.9, speed=8, speed_random=.7, gravity=9, size=.07, stretch=.06),
  view=(.72, 6.5, 1, 14))

P("Runas protectoras", MA, "Anillos de runas que giran alrededor de un aliado.", 6, [
    "Emite desde un anillo sin velocidad y deja que «Giro orbital» haga el trabajo.",
    "Usa tres anillos a distinta altura y con sentidos opuestos.",
    "Un cilindro muy tenue une los anillos en una sola idea.",
], ["Barrera de hielo: aplica «Copo de nieve» y paleta celeste.", "Maldición: paleta roja, runas hacia abajo y parpadeo."],
  suelo(3, "#ffa838", .7),
  L("Velo", "Une los anillos.", "Columna de luz", c=("#ffe8b0", "#ffc05a", "#ff8a24"), base=dict(LUZ, lifetime=3), render="Cilindro", size=1.75, aspect=1.05, fresnel=.4, scroll_y=.15, opacity=.3, emission_power=1),
  L("Anillo bajo", "Primer nivel.", "Runas flotantes", c=("#ffffff", "#ffd47a", "#ff9a2a"), amount=11, lifetime=6, lifetime_random=0, shape="Anillo", radius=.95, height=.4, speed=0, orbit=.1, size=.24, size_random=0, fade_in=.15, fade_out=.15),
  L("Anillo medio", "Gira al contrario.", "Runas flotantes", c=("#ffffff", "#ffe6a8", "#ffb84a"), amount=13, lifetime=6, lifetime_random=0, shape="Anillo", radius=1.1, height=1, speed=0, orbit=-.14, size=.28, size_random=0, fade_in=.15, fade_out=.15),
  L("Anillo alto", "Cierra la silueta.", "Runas flotantes", c=("#ffffff", "#ffd47a", "#ff9a2a"), amount=11, lifetime=6, lifetime_random=0, shape="Anillo", radius=.95, height=1.6, speed=0, orbit=.1, size=.24, size_random=0, fade_in=.15, fade_out=.15),
  L("Aros de luz", "Guían la mirada alrededor.", render="Estela", texture="resplandor", c="#ffc860", amount=6, lifetime=2.5, shape="Anillo", radius=1.02, shape_height=1.5, height=.2, speed=0, orbit=.6, stretch=.5, size=.05, fade_in=.2, fade_out=.3, emission_power=2.5),
  view=(6, 4.2, 1, 12))

# ==================================================================== ELEMENTOS
P("Llamarada", EL, "Explosión breve de fuego que se vuelve humo.", 2, [
    "La textura «Explosión de fuego» ya contiene la evolución de fuego a humo: úsala con ángulo aleatorio.",
    "Acompaña con lenguas de fuego hacia arriba para romper la forma redonda.",
    "Chispas estiradas con gravedad y humo negro retrasado para la salida.",
], ["Más estilizada: sube «Erosión» a 0.9 y baja su suavidad a 0.05.", "Lanzallamas: cambia a continuo, dirección «Adelante» y apertura 10°."],
  L("Humo negro", "Fondo oscuro que hace resaltar el fuego.", "Humo negro", base=dict(GOLPE, size_end=2.2, explosiveness=.8), delay=.08, amount=16, lifetime=1.6, height=1, shape="Esfera", radius=.3, speed=2.6, gravity=-1.2, size=1.1, size_start=.6, angle_random=1, spin=20, fade_in=.15, fade_out=.7, opacity=.5),
  L("Bola de fuego", "Masa principal.", "Explosión de fuego", base=dict(GOLPE, size_end=1.5), amount=16, lifetime=.85, height=1, shape="Esfera", radius=.25, speed=5, gravity=-1, size=1.3, size_start=.4, size_ease=3, angle_random=1, spin=25, fade_out=.3),
  L("Lenguas", "Rompen la silueta circular.", "Fuego realista", base=dict(GOLPE, direction="Arriba", spread=70, drag=3, size_end=.4), amount=20, lifetime=.6, height=.9, speed=5, size=1, aspect=1.4, angle_random=.2, fade_out=.4),
  L("Destello", "Primer fotograma: atrae la mirada.", "Destello de golpe", c=("#ffffff", "#ffd27a", "#ff7a24"), base=dict(UNA, lifetime=.18), height=1, size=4.5, fade_out=.8),
  L("Brasas", "Detalle que permanece al final.", "Chispa incandescente", base=dict(GOLPE, drag=1.6), render="Estirada", amount=70, lifetime=1.2, height=1, speed=8, speed_random=.75, gravity=6, turbulence=.4, size=.06, stretch=.05),
  view=(.3, 5.5, 1.2, 8))

P("Explosión de hielo", EL, "Fragmentos fríos despedidos radialmente.", 2, [
    "El hielo es duro: usa esquirlas opacas con bordes definidos, no brillos suaves.",
    "Las púas grandes nacen de golpe en el suelo y desaparecen con erosión.",
    "La niebla helada a ras de suelo es la firma del elemento.",
], ["Lanza de hielo: una sola púa muy alta con retraso 0.", "Congelar enemigo: deja solo niebla, copos y una esfera con «Agua ondulante»."],
  L("Suelo helado", "Marca el área congelada.", "Grietas de lava", c=("#ffffff", "#8fe4ff", "#3a9cf0"), base=dict(UNA, lifetime=1.8), render="Suelo", size=3.8, size_start=.4, size_ease=8, fade_out=.5, emission_power=2),
  L("Niebla", "Frío que se arrastra.", "Niebla helada", base=dict(GOLPE, size_end=2.2), amount=22, lifetime=1.7, shape="Anillo", radius=.3, height=.2, speed=5, size=.9, size_start=.5, angle_random=1, spin=15, fade_out=.8, opacity=.3),
  L("Púas", "Silueta agresiva y dura.", "Fragmento de hielo", base=dict(GOLPE, size_end=.85, direction="Arriba", spread=50, drag=14), amount=16, lifetime=1.5, lifetime_random=.15, render="Estirada", shape="Disco", radius=.5, height=.1, speed=7, speed_random=.4, size=.45, size_start=.2, size_ease=9, aspect=3, stretch=0, erosion=.8, erosion_soft=.1, fade_out=.2),
  L("Esquirlas", "Fragmentos que vuelan.", "Fragmento de hielo", base=dict(GOLPE, drag=1, size_end=.6, direction="Arriba", spread=75), amount=46, lifetime=1, height=.4, speed=6.5, speed_random=.6, gravity=9, size=.2, size_random=.6, aspect=1.6, angle_random=1, spin=300, fade_out=.2),
  L("Destello", "Golpe inicial frío.", "Destello de golpe", c=("#ffffff", "#b0f0ff", "#4ab8ff"), base=dict(UNA, lifetime=.2), height=.7, size=4.2, fade_out=.8),
  L("Escarcha", "Brillo fino suspendido.", "Copo de nieve", base=dict(GOLPE, drag=4, size_end=.5), amount=26, lifetime=1.6, height=.7, speed=5.5, gravity=.8, size=.17, angle_random=1, spin=60, emission_power=2),
  view=(.35, 5.5, .8, 12))

P("Descarga eléctrica", EL, "Relámpago vertical con arcos y chispas.", 1.6, [
    "El rayo es una sola textura alta que cambia de forma varias veces en décimas de segundo.",
    "Repite dos o tres veces con pequeños retrasos: los rayos reales parpadean.",
    "El suelo debe reaccionar: arcos, destello y chispas.",
], ["Torre eléctrica: emisión continua, cantidad 2 y duración 0.15.", "Cadena entre enemigos: usa «Adelante» e inclina 90°."],
  L("Luz ambiental", "Todo se ilumina un instante.", "Resplandor frío", base=dict(UNA, lifetime=.35), height=1.4, size=6, opacity=.4, flicker=.6, fade_out=.8),
  L("Rayo principal", "Trazo que cambia de forma.", "Rayo celeste", emission="Ráfaga", explosiveness=.35, amount=6, lifetime=.22, lifetime_random=.4, height=2, speed=0, radius=.05, shape="Disco", size=1.7, size_random=.15, aspect=2.4, fade_in=0, fade_out=.4, emission_power=6),
  L("Arcos en el suelo", "La energía se reparte por la superficie.", "Arcos eléctricos", emission="Ráfaga", explosiveness=.5, amount=9, lifetime=.35, render="Suelo", shape="Disco", radius=.5, speed=0, size=2.2, angle_random=1, fade_in=0),
  L("Destello de impacto", "Punto de contacto.", "Destello de golpe", c=("#ffffff", "#b8e8ff", "#3f7dff"), base=dict(UNA, lifetime=.25), height=.15, size=3, fade_out=.8),
  L("Chispas", "Material que salta.", "Chispa incandescente", c=("#ffffff", "#a8e0ff", "#3f7dff"), base=dict(GOLPE, direction="Arriba", spread=70, drag=1), render="Estirada", amount=50, lifetime=.7, speed=6, speed_random=.7, gravity=11, size=.05, stretch=.06),
  L("Marca", "Quemadura que se enfría.", "Grietas de lava", c=("#ffffff", "#6ab8ff", "#1f3ac8"), base=dict(UNA, lifetime=1.2), render="Suelo", size=1.9, fade_out=.8, emission_power=2),
  view=(.1, 6.5, 1.8, 6))

P("Columna de fuego", EL, "Pilar de fuego que brota del suelo.", 3, [
    "Un cilindro con «Llamas en columna» y desplazamiento vertical ya da el 80 % del efecto.",
    "Superpón un segundo cilindro más estrecho y claro como núcleo.",
    "Las llamas en cartel rompen el borde recto del cilindro.",
    "En la base, un anillo de fuego y luz para conectarlo con el suelo.",
], ["Pilar sagrado: aplica «Columna de luz» a los cilindros.", "Géiser: usa «Agua ondulante» y gotas."],
  suelo(5, "#ff6a1a", 1.2, flicker=.25),
  L("Columna exterior", "Volumen y color.", "Llamas en columna", base=dict(LUZ, lifetime=2), render="Cilindro", size=1.5, aspect=2.4, taper=.85, opacity=1),
  L("Columna interior", "Núcleo incandescente.", "Llamas en columna", c=("#fffbe0", "#ffd860", "#ffa030"), base=dict(LUZ, lifetime=1.6), render="Cilindro", size=.85, aspect=3.6, taper=.7, scroll_y=1.8, emission_power=2.6),
  L("Llamas sueltas", "Rompen el contorno.", "Fuego realista", amount=30, lifetime=.9, shape="Anillo", radius=.6, height=.3, shape_height=1, speed=2.6, spread=8, size=.95, size_end=.3, aspect=1.5, fade_in=.15, fade_out=.45, opacity=.7),
  L("Anillo de la base", "Conecta con el suelo.", "Onda de choque", c=("#ffe9a0", "#ff8a24", "#b81f05"), base=dict(LUZ, amount=3, lifetime=1.2), render="Suelo", size=3.2, size_start=.5, size_end=1, fade_in=.3, fade_out=.7, erosion=.5),
  L("Brasas", "Suben con fuerza.", "Punto de luz", c=("#ffe2a0", "#ff8a2a", "#c22a08"), amount=60, lifetime=1.8, shape="Disco", radius=.7, speed=3, spread=14, turbulence=.7, turbulence_scale=1.5, size=.08, size_end=0, emission_power=4),
  view=(3, 7, 1.8, 8))

P("Salpicadura de agua", EL, "Agua que salta y vuelve a caer.", 1.8, [
    "El agua necesita gravedad fuerte: sube rápido y cae igual de rápido.",
    "Haz una corona con partículas estiradas en anillo.",
    "Ondas en el suelo y gotas pequeñas completan la escala.",
], ["Zambullida grande: multiplica tamaño y velocidad por 2.", "Sangre estilizada o lodo: cambia solo la paleta."],
  L("Ondas", "Superficie que reacciona.", "Anillo limpio", c=("#e6f8ff", "#8fd4ff", "#4aa3e0"), emission="Ráfaga", explosiveness=.55, amount=3, lifetime=1, lifetime_random=0, render="Suelo", speed=0, radius=0, size=3.2, size_start=.1, size_random=.2, size_ease=2, fade_out=.8, emission_power=1.1),
  L("Mancha", "Centro del impacto.", "Salpicadura", base=dict(UNA, lifetime=.7), render="Suelo", size=2, size_start=.3, size_ease=5, fade_out=.5),
  L("Corona", "Lámina de agua que se levanta.", "Gota de agua", base=dict(GOLPE, direction="Arriba", spread=20, drag=.6, size_end=.6), render="Estirada", amount=60, lifetime=.85, shape="Anillo", radius=.35, speed=5, speed_random=.35, gravity=11, size=.2, size_random=.7, aspect=1.2, stretch=.04, fade_out=.3),
  L("Chorro central", "Columna que rebota después.", "Gota de agua", base=dict(GOLPE, direction="Arriba", spread=9, drag=.3, size_end=.5), render="Estirada", delay=.12, amount=30, lifetime=1, speed=6, speed_random=.6, gravity=12, size=.24, size_random=.7, aspect=1.2, stretch=.03, fade_out=.3),
  L("Rocío", "Niebla fina.", "Niebla helada", c="#d8f0ff", base=dict(GOLPE, size_end=2), amount=12, lifetime=.9, height=.5, speed=3, size=.8, angle_random=1, fade_out=.8, opacity=.2),
  view=(.33, 4.6, .7, 14))

P("Tornado", EL, "Embudo de viento con polvo y escombros.", 4, [
    "Usa cilindros con «Apertura superior» alta: se convierten en un embudo.",
    "Superpón dos a distinta velocidad para que no se vea la repetición.",
    "Los escombros orbitan con «Giro orbital». Un poco de turbulencia los separa del movimiento perfecto.",
], ["Tornado de fuego: aplica «Llamas en columna» a los dos embudos.", "Remolino mágico: paleta violeta y runas en lugar de rocas."],
  L("Polvo de la base", "Contacto con el suelo.", "Polvo de tierra", c=("#a8967a", "#84745c", "#5f5342"), amount=30, lifetime=1.6, shape="Anillo", radius=.7, height=.2, direction="Hacia fuera", speed=.5, orbit=.5, size=.8, size_end=1.5, angle_random=1, spin=40, fade_in=.25, fade_out=.6, opacity=.45),
  L("Masa de polvo", "Rellena el embudo y le quita el aspecto de tubo.", "Polvo de tierra", c=("#c8c0ae", "#a8a090", "#857e70"), amount=90, lifetime=2.4, shape="Anillo", radius=.28, height=.2, speed=1.6, speed_random=.25, spread=20, orbit=.8, size=.75, size_random=.3, size_start=.7, size_end=2.2, angle_random=1, spin=40, fade_in=.15, fade_out=.45, opacity=.75),
  L("Embudo exterior", "Silueta principal.", "Ráfaga de viento", c=("#d8d4c8", "#b8b2a2", "#94907f"), base=dict(LUZ, lifetime=4), blend="Suave", render="Cilindro", size=.9, aspect=3.6, taper=3, opacity=.32, tile_x=1, tile_y=1.4, scroll_x=1.1),
  L("Embudo interior", "Gira más rápido: da profundidad.", "Ráfaga de viento", c=("#ffffff", "#dcd8cc", "#b0ab9c"), base=dict(LUZ, lifetime=3), blend="Suave", render="Cilindro", size=.55, aspect=5.6, taper=3, opacity=.35, tile_x=1, tile_y=2, scroll_x=1.9),
  L("Escombros", "Escala y peligro.", "Roca", amount=36, lifetime=2.4, shape="Anillo", radius=.75, speed=1.3, spread=16, orbit=1, turbulence=.4, size=.13, size_random=.6, angle_random=1, spin=300, fade_in=.1, fade_out=.2),
  L("Estelas de aire", "Refuerzan el giro.", render="Estela", texture="resplandor", c="#dcd8cc", amount=12, lifetime=1.8, shape="Anillo", radius=.8, speed=1.5, spread=18, orbit=1.1, stretch=.25, size=.07, fade_in=.2, fade_out=.4, opacity=.6),
  view=(4, 7.5, 1.8, 8))

P("Golpe de tierra", EL, "Rocas que brotan con grietas y polvo.", 2.2, [
    "Las rocas grandes suben de golpe y se detienen: velocidad alta con resistencia altísima.",
    "Las pequeñas salen con gravedad: dan la escala.",
    "Grietas en el suelo y polvo en anillo cierran el conjunto.",
], ["Magma: deja las grietas en naranja e intensidad 5.", "Terremoto: emisión continua en una caja amplia."],
  L("Grietas", "Suelo que se rompe.", "Grietas de lava", c=("#ffd8a0", "#c87a3a", "#4a2a14"), base=dict(UNA, lifetime=2), render="Suelo", size=4.2, size_start=.4, size_ease=8, fade_out=.4, emission_power=1.6),
  L("Rocas grandes", "Masa principal.", "Roca", base=dict(GOLPE, direction="Arriba", spread=45, drag=12, size_end=.9), amount=13, lifetime=1.6, lifetime_random=.15, shape="Disco", radius=.8, height=.1, speed=9, speed_random=.5, gravity=.5, size=.75, size_start=.4, size_ease=9, size_random=.6, angle_random=1, fade_out=.15),
  L("Escombros", "Trayectorias con peso.", "Roca", base=dict(GOLPE, direction="Arriba", spread=55, drag=.3, size_end=.8), amount=46, lifetime=1.2, shape="Disco", radius=.5, speed=7, speed_random=.6, gravity=13, size=.17, size_random=.7, angle_random=1, spin=360, fade_out=.1),
  L("Polvo", "Da volumen y oculta el nacimiento de las rocas.", "Polvo de tierra", base=dict(GOLPE, size_end=2), amount=30, lifetime=1.6, shape="Anillo", radius=.6, height=.2, speed=5, gravity=-.3, size=.85, size_start=.5, angle_random=1, spin=20, fade_out=.75, opacity=.6),
  view=(.3, 6, .8, 14))

P("Nube venenosa", EL, "Gas tóxico con burbujas que estallan.", 5, [
    "El gas es humo con mezcla Alfa y brillo leve: denso abajo y tenue arriba.",
    "Las burbujas suben despacio y desaparecen de golpe: eso las hace creíbles.",
    "Limita la altura con velocidades muy bajas: el veneno es pesado.",
], ["Pantano: radio 3 y menos cantidad.", "Ácido: añade «Salpicadura» verde en el suelo."],
  suelo(4.4, "#5aff2a", .7),
  L("Gas", "Masa principal, a ras de suelo.", "Humo tóxico", amount=40, lifetime=3.6, shape="Disco", radius=1, height=.35, speed=.25, spread=60, size=1.3, size_start=.5, size_end=1.5, turbulence=.5, turbulence_scale=.6, angle_random=1, spin=14, fade_in=.3, fade_out=.6, opacity=.42),
  L("Vapores", "Jirones que se elevan.", "Humo tóxico", amount=16, lifetime=3, shape="Disco", radius=.8, height=.7, speed=.6, spread=14, size=.8, size_end=1.6, turbulence=.6, angle_random=1, fade_in=.3, fade_out=.7, opacity=.28, erosion=.7, erosion_soft=.4),
  L("Burbujas", "Ritmo y detalle.", "Burbuja", c=("#eaffb0", "#a8ff4a", "#6fe02a"), amount=18, lifetime=2, shape="Disco", radius=1.1, height=.2, speed=.65, spread=6, turbulence=.25, size=.26, size_random=.7, size_start=.3, fade_out=.03, fade_in=.1),
  L("Esporas", "Puntos brillantes flotando.", "Punto de luz", c=("#f4ffc8", "#a8ff4a", "#3ac81a"), amount=40, lifetime=3, shape="Disco", radius=1.2, shape_height=.8, speed=.3, turbulence=.6, size=.07, size_end=0, fade_in=.2),
  view=(5, 5, .9, 12))

# ============================================================ COMBATE E IMPACTO
P("Impacto de espada", CO, "Chispas y destello del choque entre armas.", .9, [
    "Dura menos de medio segundo: los impactos se sienten, no se contemplan.",
    "Primero un destello grande que se encoge, después las chispas.",
    "Chispas muy estiradas, con velocidades muy distintas y gravedad.",
], ["Golpe crítico: duplica el destello y añade una onda.", "Bloqueo con escudo: apertura 60° y dirección «Adelante»."],
  L("Destello", "Marca el punto exacto del golpe.", "Destello de golpe", base=dict(UNA, lifetime=.14), height=1.1, size=2.4, size_start=1.2, size_end=.4, fade_out=.6),
  L("Lente", "Toque cinematográfico.", "Lente cinematográfica", c=("#ffffff", "#ffe0a0", "#ff9a3c"), base=dict(UNA, lifetime=.2), height=1.1, size=3.6, size_end=.2, angle=20, fade_out=.7),
  L("Chispas largas", "Pocas y rápidas: dirección y violencia.", "Chispa incandescente", base=dict(GOLPE, drag=4), render="Estirada", amount=20, lifetime=.32, height=1.1, speed=14, speed_random=.6, size=.06, stretch=.06),
  L("Chispas cortas", "Muchas, con gravedad.", "Chispa incandescente", base=dict(GOLPE, drag=2), render="Estirada", amount=60, lifetime=.6, height=1.1, speed=7, speed_random=.8, gravity=14, size=.04, stretch=.045),
  view=(.06, 4, 1.1, 6))

P("Explosión de impacto", CO, "Pulso potente para golpes fuertes y finales.", 2, [
    "Ordena las capas en el tiempo: destello (0 s), onda (0.02 s), fuego (0.03 s) y humo (0.1 s).",
    "Contrasta tamaños: destello enorme, fuego mediano, chispas diminutas.",
    "El humo oscuro detrás del fuego evita que todo se queme a blanco.",
], ["Granada: añade el prefab «Golpe de tierra» encima.", "Estilo anime: baja la suavidad de erosión a 0.03 en todas las capas."],
  L("Luz del suelo", "El entorno reacciona.", texture="resplandor", c=("#ffe0a0", "#ff8a2a", "#a02a08"), base=dict(UNA, lifetime=.9), render="Suelo", size=8, fade_out=.9, opacity=.7),
  L("Humo", "Disipación lenta y oscura.", "Humo negro", c=("#8a7f76", "#655c55", "#403a36"), base=dict(GOLPE, size_end=2.3), delay=.08, amount=20, lifetime=1.8, height=.9, shape="Esfera", radius=.4, speed=4, gravity=-1, size=1.2, size_start=.6, angle_random=1, spin=18, fade_in=.1, fade_out=.7, opacity=.55),
  L("Fuego", "Cuerpo de la explosión.", "Explosión de fuego", base=dict(GOLPE, size_end=1.4), delay=.03, amount=18, lifetime=.7, height=.9, shape="Esfera", radius=.3, speed=7, size=1.35, size_start=.4, size_ease=4, angle_random=1, spin=30, fade_out=.3),
  L("Onda en el suelo", "Comunica el alcance.", "Onda de choque", base=dict(UNA, lifetime=.5), delay=.02, render="Suelo", height=.05, size=7, size_start=.08, size_ease=4, fade_out=.8, emission_power=1.3, opacity=.7),
  L("Onda esférica", "Presión en el aire.", "Anillo limpio", c=("#ffffff", "#ffd9a0", "#ff9a4a"), base=dict(UNA, lifetime=.3), delay=.02, height=.9, size=5, size_start=.1, size_ease=3, fade_out=.9, emission_power=1.6),
  L("Destello", "Primer fotograma.", "Destello de golpe", base=dict(UNA, lifetime=.16), height=.9, size=6.5, fade_out=.7, emission_power=6),
  L("Metralla", "Trazos que salen del centro.", "Chispa incandescente", base=dict(GOLPE, drag=1.8), render="Estirada", amount=80, lifetime=1.1, height=.9, speed=13, speed_random=.75, gravity=10, size=.07, stretch=.05),
  view=(.2, 7.5, 1.2, 10))

P("Corte de espada", CO, "Arco luminoso que se deshace en jirones.", 1, [
    "El corte es un plano de «Suelo» inclinado con textura de media luna.",
    "Debe girar mientras aparece: así se lee como movimiento.",
    "La erosión alta es la que consigue el final en jirones.",
    "Una segunda capa blanca, más fina y corta, actúa de filo.",
], ["Corte de fuego: aplica paleta naranja y añade llamas en anillo.", "Combo: duplica las capas con retraso 0.25 e inclinación opuesta."],
  L("Estela del corte", "Cuerpo de color.", "Corte de espada", base=dict(UNA, lifetime=.42), render="Suelo", height=1.1, size=3.2, size_start=.85, size_end=1.05, tilt=24, angle=100, spin=-420, fade_out=.4, emission_power=2.4),
  L("Filo", "Línea blanca que define el borde.", "Corte de espada", c=("#ffffff", "#ffffff", "#bfe8ff"), base=dict(UNA, lifetime=.22), render="Suelo", height=1.11, size=3.3, size_start=.9, tilt=24, angle=100, spin=-420, fade_out=.5, emission_power=5),
  L("Partículas del filo", "Se desprenden del arco.", "Punto de luz", c=("#ffffff", "#8fd0ff", "#3f7dff"), base=dict(GOLPE, drag=4), amount=46, lifetime=.6, shape="Anillo", radius=1.4, height=1.1, tilt=24, speed=2.4, spread=20, orbit=-.4, size=.09, emission_power=3),
  view=(.1, 4.8, 1.1, 24))

P("Golpe crítico", CO, "Impacto exagerado de estilo anime.", 1.1, [
    "Exagera: menos partículas, más grandes y con bordes duros.",
    "Usa la erosión con suavidad mínima (0.03) para el acabado de dibujo.",
    "Colores planos y saturados. Dos tonos y blanco son suficientes.",
], ["Debilidad elemental: cambia la paleta según el elemento.", "Añade una pausa de 2–3 fotogramas en el juego al golpear: multiplica el impacto."],
  L("Estrella de fondo", "Forma gráfica grande.", texture="estrella", c=("#fff04a", "#ff9a14", "#ff3c14"), base=dict(UNA, lifetime=.3), height=1.1, size=4.6, size_start=1.1, size_end=.7, angle=18, erosion=.9, erosion_soft=.04, fade_out=.1, emission_power=1.6),
  L("Estrella blanca", "Centro del golpe.", texture="estrella", c="#ffffff", base=dict(UNA, lifetime=.18), height=1.1, size=3.2, size_end=.3, angle=-14, emission_power=3, fade_out=.2),
  L("Anillo", "Expansión limpia.", "Onda de choque", c=("#ffffff", "#ffd23c", "#ff5a14"), base=dict(UNA, lifetime=.4), height=1.1, size=2.6, size_start=.1, size_ease=5, erosion=1, erosion_soft=.04, fade_out=.1),
  L("Líneas de velocidad", "Recurso clásico del manga.", texture="chispa", c=("#ffffff", "#ffe04a", "#ff7a14"), base=dict(GOLPE, drag=7), render="Estirada", amount=22, lifetime=.35, height=1.1, radius=.5, shape="Superficie de esfera", speed=16, speed_random=.5, spread=0, size=.13, aspect=2, stretch=.06, emission_power=2),
  L("Trozos", "Formas pequeñas que permanecen.", "Estrella brillante", c=("#ffffff", "#ffe04a", "#ff7a14"), base=dict(GOLPE, drag=3), amount=16, lifetime=.8, height=1.1, speed=7, speed_random=.5, gravity=6, size=.34, angle_random=1, spin=200),
  view=(.1, 5, 1.1, 6))

P("Disparo de arma", CO, "Fogonazo, chispas, humo y casquillo.", .7, [
    "El fogonazo dura uno o dos fotogramas (0.05 s): no lo alargues.",
    "Todo va «Adelante» con apertura pequeña.",
    "El humo es discreto y sale después.",
], ["Arma de energía: paleta celeste y «Bits digitales» en lugar de chispas.", "Escopeta: apertura 25° y el doble de chispas."],
  L("Humo del cañón", "Queda flotando un instante.", "Humo gris", base=dict(GOLPE, direction="Adelante", spread=14, size_end=2.4), delay=.03, amount=8, lifetime=.65, height=1.2, speed=4, size=.3, size_start=.5, angle_random=1, fade_out=.8, opacity=.28),
  L("Fogonazo frontal", "Estrella vista de frente.", "Destello de golpe", c=("#ffffff", "#ffdf8a", "#ff8a24"), base=dict(UNA, lifetime=.07), height=1.2, size=1.5, angle_random=1, fade_out=.3, emission_power=5),
  L("Llama del cañón", "Lengua de fuego dirigida.", "Chispa incandescente", base=dict(GOLPE, direction="Adelante", spread=7, drag=6), render="Estirada", amount=9, lifetime=.09, height=1.2, speed=11, speed_random=.6, size=.32, aspect=1.6, stretch=.05, size_end=.4),
  L("Chispas", "Pólvora encendida.", "Chispa incandescente", base=dict(GOLPE, direction="Adelante", spread=15, drag=2), render="Estirada", amount=28, lifetime=.35, height=1.2, speed=13, speed_random=.7, gravity=8, size=.03, stretch=.035),
  L("Casquillo", "Detalle que da credibilidad.", "Roca", c="#d8a83a", base=dict(GOLPE, direction="Arriba", spread=14, drag=0, size_end=1), amount=1, lifetime=.6, height=1.2, speed=2.6, gravity=9.8, size=.07, aspect=2, spin=900, fade_out=.05),
  view=(.035, 3.4, 1.2, 6))

P("Golpe al suelo", CO, "Onda de choque con grietas y luz ascendente.", 1.8, [
    "Efecto de zona: lo más importante es comunicar el área con la onda.",
    "La onda rápida marca el borde y la lenta rellena el interior.",
    "Un cilindro corto que sube y se desvanece aporta altura.",
], ["Ataque de jefe: añade medio segundo de aviso con un «Anillo limpio» rojo.", "Versión sagrada: paleta dorada y plumas."],
  L("Onda rápida", "Límite del área de daño.", "Onda de choque", c=("#ffffff", "#ffb06a", "#ff4a1a"), base=dict(UNA, lifetime=.45), render="Suelo", height=.04, size=7, size_start=.06, size_ease=4, fade_out=.6, emission_power=3),
  L("Onda lenta", "Relleno interior.", "Onda de choque", c=("#ffd8a0", "#ff7a2a", "#8a1a08"), base=dict(UNA, lifetime=.9), delay=.06, render="Suelo", height=.02, size=5, size_start=.1, size_ease=3, fade_out=.8, erosion=.95),
  L("Grietas", "Marca duradera.", "Grietas de lava", base=dict(UNA, lifetime=1.6), render="Suelo", size=4, size_start=.5, size_ease=9, fade_out=.6),
  L("Muro de energía", "Da altura al impacto.", "Columna de luz", c=("#ffe0b0", "#ff8a3a", "#c22a08"), base=dict(UNA, lifetime=.5), render="Cilindro", size=4.2, size_start=.3, size_ease=4, aspect=.32, taper=1.2, tile_x=6, fresnel=0, scroll_y=1, fade_out=.8, emission_power=2),
  L("Destello", "Golpe inicial.", "Destello de golpe", base=dict(UNA, lifetime=.18), height=.3, size=4.5, fade_out=.7),
  L("Escombros", "El suelo salta.", "Roca", base=dict(GOLPE, direction="Arriba", spread=50, drag=.3, size_end=.8), amount=34, lifetime=.95, shape="Disco", radius=.9, speed=6, speed_random=.6, gravity=13, size=.15, size_random=.7, angle_random=1, spin=360, fade_out=.1),
  L("Polvo", "Rastro final.", "Polvo de tierra", base=dict(GOLPE, size_end=1.9), amount=26, lifetime=1.4, shape="Anillo", radius=.8, height=.15, speed=6, size=.7, size_start=.5, angle_random=1, fade_out=.8, opacity=.4),
  view=(.16, 7, .7, 20))

P("Aura de furia", CO, "Personaje envuelto en llamas de poder.", 3, [
    "Funciona como el aura arcana, pero agresiva: más velocidad y fuego oscuro.",
    "Las llamas nacen en anillo alrededor del personaje, no encima.",
    "Los rayos esporádicos añaden inestabilidad.",
], ["Forma final: paleta dorada, cantidad ×1.5 y más rayos.", "Estado de envenenamiento: «Fuego verde» a media velocidad."],
  suelo(3.8, "#ff1f3a", 1, flicker=.2),
  L("Cortina", "Volumen base.", "Llamas en columna", c=("#ffb0a0", "#ff2a3a", "#7a0420"), base=dict(LUZ, lifetime=1.6), render="Cilindro", size=1.35, aspect=1.7, taper=1.15, scroll_y=1.6, opacity=.5, emission_power=1.8),
  L("Llamas", "Silueta agresiva.", "Fuego realista", c=("#ffd0b0", "#ff2a3a", "#6a0424"), amount=44, lifetime=.8, shape="Anillo", radius=.55, height=.35, shape_height=.9, speed=2, spread=6, size=.85, size_end=.3, aspect=1.7, fade_in=.15, fade_out=.45, opacity=.65),
  L("Polvo levantado", "La presión empuja el suelo.", "Polvo de tierra", c=("#7a5a55", "#5a403d", "#3a2826"), amount=16, lifetime=1, shape="Anillo", radius=.7, height=.1, direction="Hacia fuera", speed=1.6, drag=1, size=.5, size_end=2, angle_random=1, fade_in=.15, fade_out=.7, opacity=.3),
  L("Rayos", "Poder fuera de control.", "Arcos eléctricos", c=("#ffffff", "#ff6a7a", "#ff1430"), amount=4, lifetime=.3, shape="Anillo", radius=.6, shape_height=1.6, height=.2, speed=0, size=1, angle_random=1, emission_power=3),
  L("Brasas", "Ascenso rápido.", "Chispa incandescente", c=("#ffe0c0", "#ff4a3a", "#a00420"), render="Estirada", amount=44, lifetime=1, shape="Anillo", radius=.75, speed=3.6, spread=8, turbulence=.3, size=.05, stretch=.06),
  view=(3, 4.6, 1.1, 10))

P("Bloqueo perfecto", CO, "Defensa en el momento justo: seco, limpio y brillante.", 1.2, [
    "Un bloqueo rechaza: usa un plano vertical de frente, no una explosión redonda.",
    "El hexágono aparece con erosión dura y desaparece rápido.",
    "Chispas en abanico desde el punto de contacto.",
], ["Bloqueo normal: quita la onda y reduce el destello a la mitad.", "Contraataque: cambia la paleta a dorado y añade «Corte de espada» 0.2 s después."],
  L("Panel", "Superficie que detiene el golpe.", "Hexágono", c=("#ffffff", "#5ad0ff", "#1f6aff"), base=dict(UNA, lifetime=.5), height=1.1, size=2.4, size_start=.7, size_ease=6, angle=30, erosion=1, erosion_soft=.06, fade_out=.2, emission_power=3),
  L("Panel exterior", "Eco que se expande.", "Hexágono", c=("#b8f0ff", "#3f9cff", "#1f3aff"), base=dict(UNA, lifetime=.4), delay=.04, height=1.1, size=2.7, size_start=.4, size_ease=5, angle=30, fade_out=.8, emission_power=1.6),
  L("Destello", "Contacto.", "Lente cinematográfica", base=dict(UNA, lifetime=.22), height=1.1, size=4.6, size_end=.2, fade_out=.6),
  L("Rayos", "Fuerza rechazada.", "Destello de golpe", c=("#ffffff", "#a8e8ff", "#3f7dff"), base=dict(UNA, lifetime=.13), height=1.1, size=2.6, fade_out=.6),
  L("Chispas", "Metal contra metal.", "Chispa incandescente", c=("#ffffff", "#ffe08a", "#ff9a2a"), base=dict(GOLPE, drag=2.5), render="Estirada", amount=50, lifetime=.55, height=1.1, speed=9, speed_random=.75, gravity=12, size=.05, stretch=.05),
  view=(.1, 4.4, 1.1, 5))

# ============================================================== CIENCIA FICCIÓN
P("Escudo de energía", SF, "Cúpula hexagonal con borde brillante.", 4, [
    "La base es una sola esfera con «Escudo hexagonal» y fresnel alto: el centro queda transparente.",
    "Una segunda esfera un poco mayor, solo con borde, crea el grosor.",
    "Añade un aro en el suelo y motas que nacen en la superficie.",
], ["Impacto en el escudo: añade «Hexágono» en ráfaga en el punto de contacto.", "Escudo dañado: paleta roja, parpadeo 0.6 y erosión 0.4."],
  suelo(5, "#1f9cff"),
  L("Panal", "Superficie del escudo.", "Escudo hexagonal", c="#42c9ff", base=dict(FIJA), render="Esfera", size=3.4, height=.2, spin=4, fresnel=.55, emission_power=1.5, opacity=.8),
  L("Borde", "Contorno que da volumen.", texture="causticas", c="#5affd8", base=dict(FIJA), render="Esfera", size=3.46, height=.2, tile_x=2, scroll_y=.1, distortion=.3, fresnel=1, emission_power=2.2),
  L("Aro del suelo", "Contacto con el terreno.", "Anillo limpio", c="#5affe0", base=dict(LUZ, lifetime=1.6), render="Suelo", size=4.2, emission_power=2),
  L("Motas", "Energía que se escapa.", "Hexágono", amount=22, lifetime=1.8, shape="Superficie de esfera", radius=1.75, height=.3, direction="Hacia fuera", speed=.25, size=.14, size_end=0, fade_in=.2, emission_power=2.5),
  view=(4, 5.6, .9, 12))

P("Holograma", SF, "Proyección con líneas de barrido y datos.", 4, [
    "Un cilindro que se abre hacia arriba simula el haz del proyector.",
    "Las líneas de barrido se mueven con desplazamiento vertical.",
    "El parpadeo leve y los bits sueltos sugieren una señal imperfecta.",
], ["Mapa táctico: añade una «Rejilla digital» en modo Suelo a 1 m de altura.", "Señal corrupta: parpadeo 0.8 y paleta magenta."],
  L("Base", "Emisor en el suelo.", "Sello arcano", c="#3fffe0", base=dict(LUZ, lifetime=4), render="Suelo", size=1.3, spin=20, emission_power=2),
  L("Haz de proyección", "Volumen de la luz.", "Holograma", base=dict(LUZ, lifetime=3), render="Cilindro", size=.9, aspect=2.3, taper=1.8, fresnel=.45, soft_ends=.5, opacity=.38),
  L("Esfera de datos", "Contenido proyectado.", "Rejilla digital", c=("#d6fff8", "#3fffd8", "#1fc8c8"), base=dict(LUZ, lifetime=5), render="Esfera", height=1.35, size=1, spin=30, tile_x=2, tile_y=1, emission_power=1.5, fresnel=.3),
  L("Anillo orbital", "Movimiento secundario.", "Anillo limpio", c="#5affe0", base=dict(LUZ, lifetime=3), render="Suelo", height=1.35, size=1.8, tilt=22, emission_power=1.6),
  L("Bits", "Datos que ascienden.", "Bits digitales", amount=34, lifetime=2, shape="Disco", radius=.6, speed=.95, spread=4, size=.16, fade_in=.15, fade_out=.4),
  view=(4, 4, 1.1, 10))

P("Propulsor", SF, "Llama de motor con anillos de choque.", 2, [
    "Un cilindro que se estrecha, con la textura moviéndose muy deprisa.",
    "Núcleo blanco y corto dentro de un chorro largo de color.",
    "Los pequeños discos del interior imitan los «diamantes de choque» de un motor real.",
], ["Cohete químico: paleta naranja y «Humo gris» abundante.", "Turbo: sube la proporción a 6 y añade un destello al activarlo."],
  L("Resplandor", "Luz del motor.", "Resplandor frío", base=dict(LUZ, lifetime=.4), height=2.1, size=2.4, opacity=.5, flicker=.25),
  L("Chorro exterior", "Color y longitud.", "Llama de propulsor", base=dict(LUZ, lifetime=.8), render="Cilindro", height=2.2, tilt=180, size=.62, aspect=3.4, taper=.25, tile_x=2, scroll_y=3, emission_power=2.6),
  L("Núcleo", "Zona más caliente, junto a la tobera.", "Llama de propulsor", c=("#ffffff", "#d8f0ff", "#7ac0ff"), base=dict(LUZ, lifetime=.6), render="Cilindro", height=2.2, tilt=180, size=.36, aspect=3, taper=.15, tile_x=1, scroll_y=5, emission_power=5),
  L("Anillos de choque", "Detalle técnico creíble.", "Anillo limpio", c=("#ffffff", "#8fd0ff", "#3a5aff"), amount=6, lifetime=.35, lifetime_random=0, height=2.15, direction="Abajo", spread=0, speed=4.4, speed_random=0, radius=0, render="Suelo", size=.55, size_random=0, size_end=.2, emission_power=2, opacity=.7),
  L("Partículas", "Velocidad.", "Chispa incandescente", c=("#ffffff", "#7ac0ff", "#3a35ff"), render="Estirada", amount=50, lifetime=.45, shape="Disco", radius=.18, height=2.1, direction="Abajo", spread=8, speed=6, size=.03, stretch=.06),
  view=(2, 4.4, 1.3, 4))

P("Teletransporte", SF, "Desintegración digital en columna de luz.", 2.4, [
    "Tres tiempos: los anillos escanean, la columna aparece y el cuerpo se convierte en bits.",
    "Los bits suben con aceleración (gravedad negativa).",
    "Termina con un destello horizontal fino: cierra la acción.",
], ["Llegada: invierte la dirección de los bits a «Abajo» y adelanta el destello.", "Teletransporte mágico: cambia bits por «Polvo de hadas»."],
  L("Anillos de escaneo", "Aviso: algo va a pasar.", "Anillo limpio", c=("#ffffff", "#5affe8", "#1f9cff"), emission="Ráfaga", explosiveness=.4, amount=5, lifetime=.8, lifetime_random=0, render="Suelo", speed=2.6, speed_random=0, spread=0, radius=0, size=1.5, size_random=0, fade_in=.1, fade_out=.3, emission_power=2.6),
  L("Columna", "Momento principal.", "Haz de láser", c=("#ffffff", "#7affee", "#1fa8ff"), base=dict(UNA, lifetime=1), delay=.5, render="Cilindro", size=1.3, size_start=.7, size_end=.05, size_ease=.35, aspect=2.4, tile_x=3, scroll_y=2.5, fade_in=.1, fade_out=.2, soft_ends=.7, fresnel=-.6, emission_power=2, opacity=.8),
  L("Bits", "El cuerpo se deshace.", "Bits digitales", c=("#ffffff", "#5affe8", "#1f7dff"), emission="Ráfaga", explosiveness=.45, delay=.55, amount=130, lifetime=1.1, shape="Disco", radius=.42, shape_height=1.8, speed=.4, gravity=-4.5, size=.2, fade_in=.05, fade_out=.4),
  L("Destello final", "Cierre.", "Lente cinematográfica", c=("#ffffff", "#7affee", "#1fa8ff"), base=dict(UNA, lifetime=.3), delay=1.45, height=1, size=4.5, size_end=.3, fade_out=.6),
  L("Aro de salida", "Eco en el suelo.", "Onda de choque", c=("#ffffff", "#5affe8", "#1f7dff"), base=dict(UNA, lifetime=.6), delay=1.45, render="Suelo", size=3.6, size_start=.1, size_ease=4, fade_out=.7),
  view=(.95, 4.8, 1.2, 10))

P("Láser continuo", SF, "Haz de energía con carga e impacto.", 3, [
    "El láser es un cilindro inclinado 90° con desplazamiento muy rápido.",
    "Dos grosores: núcleo blanco fino y funda de color ancha.",
    "Los dos extremos necesitan atención: brillo en el origen y chispas en el impacto.",
], ["Láser del jefe: tamaño ×3 y espirales con «Estela» y giro orbital.", "Rayo congelante: paleta celeste, copos y niebla en el impacto."],
  L("Funda", "Color del láser.", "Haz de láser", base=dict(LUZ, lifetime=.8), render="Cilindro", height=1.2, tilt=-90, size=.34, aspect=9, tile_x=1, emission_power=2.6, flicker=.15),
  L("Núcleo", "Línea blanca intensa.", "Haz de láser", c=("#ffffff", "#ffd8dc", "#ff9aa4"), base=dict(LUZ, lifetime=.6), render="Cilindro", height=1.2, tilt=-90, size=.13, aspect=23.5, emission_power=6),
  L("Origen", "Tapa el inicio del cilindro.", "Punto de luz", c=("#ffffff", "#ff6a7a", "#ff1430"), base=dict(LUZ, lifetime=.3), height=1.2, size=.85, emission_power=3, flicker=.3),
  L("Partículas del haz", "Refuerzan la dirección.", "Chispa incandescente", c=("#ffffff", "#ff6a7a", "#ff1430"), render="Estirada", amount=40, lifetime=.4, shape="Esfera", radius=.14, height=1.2, direction="Adelante", spread=2, speed=7.5, size=.03, stretch=.06),
  L("Luz de lente", "Toque cinematográfico.", "Lente cinematográfica", c=("#ffffff", "#ff6a7a", "#ff1430"), base=dict(LUZ, lifetime=.5), height=1.2, size=2.6, opacity=.6, flicker=.3),
  suelo(2.6, "#ff1f3a"),
  view=(3, 5.8, 1.1, 10))

P("Pulso PEM", SF, "Onda electromagnética que apaga dispositivos.", 2, [
    "Una esfera que crece con fresnel alto se lee como un campo en expansión.",
    "Los arcos eléctricos aparecen repartidos por la zona, no en el centro.",
    "Acompaña con una rejilla en el suelo para dar un aire técnico.",
], ["Radar: deja solo el anillo del suelo, más lento y en bucle.", "Campo gravitatorio: haz que la esfera se encoja (escala de 1 a 0)."],
  L("Rejilla", "Suelo afectado.", "Rejilla digital", c=("#b8f0ff", "#3fa8ff", "#1f3aff"), base=dict(UNA, lifetime=1.3), render="Suelo", size=7, size_start=.2, size_ease=4, fade_out=.8, emission_power=1.3, opacity=.5, tile_x=1.5, tile_y=1.5, erosion=.9),
  L("Campo", "Frente de la onda.", "Energía pura", c=("#ffffff", "#5ac8ff", "#2a4aff"), base=dict(UNA, lifetime=.9), render="Esfera", height=.6, size=6.4, size_start=.05, size_ease=3, fresnel=.9, tile_x=4, tile_y=2, erosion=.8, fade_out=.5, emission_power=1.7),
  L("Anillo", "Borde nítido.", "Onda de choque", c=("#ffffff", "#7ad8ff", "#2a5aff"), base=dict(UNA, lifetime=.8), render="Suelo", height=.05, size=7.4, size_start=.05, size_ease=3, fade_out=.6),
  L("Destello", "Origen.", "Lente cinematográfica", base=dict(UNA, lifetime=.3), height=.6, size=5, size_end=.3, fade_out=.6),
  L("Arcos residuales", "Aparatos que fallan.", "Arcos eléctricos", emission="Ráfaga", explosiveness=.2, delay=.15, amount=26, lifetime=.35, shape="Disco", radius=2.5, height=.25, speed=0, size=.7, angle_random=1),
  view=(.2, 8, .8, 22))

P("Recogida de objeto", SF, "Pulso de recompensa al conseguir algo.", 1.4, [
    "Las recompensas suben y brillan: transmiten algo positivo.",
    "Un anillo rápido confirma la acción en menos de 0.2 s.",
    "Las estrellas permanecen un poco más para que se disfrute.",
], ["Objeto legendario: añade «Columna de luz» dorada y duplica las estrellas.", "Moneda: reduce todo a la mitad y dura 0.6 s."],
  L("Anillo", "Confirmación inmediata.", "Anillo limpio", c=("#ffffff", "#7affc8", "#1fd8a8"), base=dict(UNA, lifetime=.45), height=.9, size=2.4, size_start=.1, size_ease=4, fade_out=.7),
  L("Brillo central", "El objeto se convierte en luz.", "Estrella brillante", c=("#ffffff", "#b0ffe0", "#3fffb8"), base=dict(UNA, lifetime=.5), height=.9, size=2.4, size_end=0, spin=90, fade_out=.3),
  L("Estrellas", "Celebración.", "Polvo de hadas", c=("#ffffff", "#fff0a0", "#ffc84a"), base=dict(GOLPE, drag=4), amount=22, lifetime=1.1, height=.9, speed=4.5, speed_random=.5, gravity=-.8, size=.32, flicker=.4),
  L("Estelas", "Suben en espiral.", render="Estela", texture="resplandor", c=("#ffffff", "#7affc8", "#1fd8a8"), emission="Ráfaga", explosiveness=.8, amount=7, lifetime=.9, shape="Anillo", radius=.45, height=.3, speed=2, orbit=1, stretch=.3, size=.08, fade_out=.4, emission_power=2.5),
  L("Bits", "Toque digital.", "Bits digitales", base=dict(GOLPE, drag=3), amount=16, lifetime=.8, height=.9, speed=3.4, gravity=-1, size=.16),
  view=(.16, 4, 1, 8))

P("Orbe de plasma", SF, "Proyectil de energía inestable con estela.", 2, [
    "Núcleo casi blanco, funda de color y rayos: tres capas que siempre funcionan para energía.",
    "La esfera con «Energía pura» da la superficie que se mueve.",
    "Unas estelas que orbitan rápido transmiten que está contenido a la fuerza.",
], ["Proyectil: añade una «Estela» con dirección «Adelante» invertida.", "Carga: haz crecer todas las capas con «Escala al nacer» 0."],
  suelo(3, "#14b8ff", .9),
  L("Halo", "Luz alrededor.", "Resplandor frío", c="#1f9cff", base=dict(LUZ, lifetime=.5), height=1.2, size=3, opacity=.5, flicker=.25),
  L("Núcleo", "Centro caliente.", "Punto de luz", c=("#ffffff", "#8fe8ff", "#3fa8ff"), base=dict(LUZ, lifetime=.4), height=1.2, size=1.3, emission_power=2.6, flicker=.2),
  L("Superficie", "Filamentos en movimiento.", "Energía pura", c=("#d8fbff", "#3fc8ff", "#1f5aff"), base=dict(LUZ, lifetime=2), render="Esfera", height=1.2, size=1.3, spin=70, fresnel=.7, tile_x=3, emission_power=2.4),
  L("Rayos", "Inestabilidad.", "Arcos eléctricos", amount=4, lifetime=.28, height=1.2, speed=0, size=2, angle_random=1, emission_power=2.6),
  L("Órbitas", "Energía contenida.", render="Estela", texture="resplandor", c=("#ffffff", "#5ad8ff", "#1f5aff"), amount=8, lifetime=1.1, shape="Superficie de esfera", radius=.85, height=1.2, speed=0, orbit=1.5, turbulence=.5, turbulence_scale=1.5, stretch=.28, size=.09, fade_in=.2, fade_out=.3, emission_power=3),
  L("Chispas", "Fugas.", "Punto de luz", c=("#ffffff", "#5ad8ff", "#1f5aff"), amount=36, lifetime=.9, shape="Superficie de esfera", radius=.6, height=1.2, direction="Hacia fuera", speed=.9, turbulence=.6, size=.08, size_end=0, emission_power=3.5),
  view=(2, 4, 1.15, 8))


def by_name(name):
    return next(e for e in ALL if e["name"] == name)


from . import combos, realistas, estilos, portales, espadachin, resonancia, iconos, invocaciones, estudios, colecciones, tinta  # noqa: E402,F401  (añaden sus prefabs a ALL)

from . import sound, soundtrack  # noqa: E402

soundtrack.fill(ALL, sound.shared())
