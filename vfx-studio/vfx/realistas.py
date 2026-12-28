"""Efectos realistas (con simulaciones CC0) y bases sencillas para empezar."""
from .combos import CELESTE, chispas, combo, crater, golpe, tajo
from .model import CATEGORIES
from .prefabs import FIJA, GOLPE, LUZ, UNA, L, P, suelo

RE, BA = CATEGORIES[7:9]
NARANJA = ("#fff0b0", "#ff8a2a", "#a01a04")
# Bucle sin cortes: dos copias de la animación que se funden una con otra.
BUCLE = dict(LUZ, lifetime=2.4, flipbook=1)


def llama(name, note, mat, size, aspect, height, **v):
    return L(name, note, mat, base=BUCLE, size=size, aspect=aspect, height=height, **v)


# ==================================================================== REALISTAS
P("Hoguera realista", RE, "Fuego simulado con humo, brasas y luz sobre el suelo.", 4, [
    "La base son animaciones de fuego simulado: con dos partículas que se funden no se ve dónde empieza el bucle.",
    "Superpón tres llamas de tamaños distintos y desplázalas un poco: así no parece una sola imagen.",
    "«Degradado por calor» en 1 pinta el centro amarillo y los bordes rojos dentro de cada llama.",
    "El humo, las brasas y la luz del suelo la integran en la escena.",
], ["Fuego azul: cambia los tres colores a blanco, celeste y azul oscuro.", "Más viento: inclina las llamas 12° y desplaza el humo.", "Móvil: deja solo una llama y las brasas."],
  suelo(5, "#ff7a24", 1.1, flicker=.25),
  L("Humo", "Nace sobre las llamas y se abre al subir.", "Humo vaporoso", c=("#6a6460", "#54504e", "#3c3a3a"), amount=14, lifetime=4, height=1.9, shape="Disco", radius=.15, speed=.8, spread=9, size=1.1, size_start=.6, size_end=2.4, turbulence=.4, angle_random=1, spin=10, fade_in=.3, fade_out=.6, opacity=.5),
  llama("Llama trasera", "Grande y oscura: da volumen.", "Llama desgarrada", 1.5, 1.6, 1.05, pos_x=-.12, pos_z=-.2, opacity=.6),
  llama("Llama principal", "Cuerpo del fuego.", "Llama grande", 1.35, 2, 1.2, pos_x=.05),
  llama("Llama lateral", "Rompe la simetría.", "Llama viva", .85, 2, .78, pos_x=.3, pos_z=.15, lifetime=1.9),
  llama("Llama lateral 2", "Tamaño distinto al otro lado.", "Llama viva", .7, 2, .64, pos_x=-.32, pos_z=.18, lifetime=2.2),
  L("Brasas", "Calor que escapa.", "Punto de luz", c=NARANJA, amount=36, lifetime=2.4, lifetime_random=.6, shape="Disco", radius=.3, height=.4, speed=1.6, spread=18, gravity=-.4, turbulence=.7, turbulence_scale=1.6, size=.055, size_end=0, emission_power=4),
  view=(4, 5, 1.2, 8))

P("Antorcha", RE, "Llama fina y viva para paredes y mazmorras.", 3, [
    "Una sola llama animada basta; la segunda, más pequeña, evita que se note la repetición.",
    "El resplandor con parpadeo es lo que ilumina la pared.",
    "Pocas chispas: una antorcha es tranquila.",
], ["Antorcha mágica: aplica «Fuego espectral» o «Fuego maldito».", "Vela: escala 0.2 y sin chispas."],
  L("Resplandor", "Luz en el aire.", "Resplandor cálido", base=dict(LUZ, lifetime=.6), height=1.25, size=2.6, opacity=.35, flicker=.35),
  llama("Llama", "Protagonista.", "Llama viva", .8, 2, 1.2),
  llama("Llama interior", "Más clara y pequeña.", "Llama viva", .5, 2, .95, c=("#ffffe8", "#ffd060", "#ff7a1c"), lifetime=1.7),
  L("Humo", "Hilo que se pierde.", "Humo de vela", base=dict(BUCLE, lifetime=4), height=2.7, size=1, aspect=2.4, opacity=.35),
  L("Chispas", "Sueltas y escasas.", "Punto de luz", c=NARANJA, amount=9, lifetime=1.6, height=1.1, radius=.08, shape="Esfera", speed=.9, spread=20, gravity=-.4, turbulence=.4, size=.035, size_end=0),
  view=(3, 3.4, 1.35, 4))

P("Incendio", RE, "Frente de llamas ancho con humo denso.", 5, [
    "Reparte llamas en una caja estrecha para formar una línea de fuego.",
    "Las llamas usan 1 ciclo con cantidad alta: siempre hay varias en fases distintas.",
    "El humo negro ocupa más que el fuego: es lo que transmite peligro.",
], ["Casa en llamas: sube la altura del origen y coloca varias copias.", "Bosque: añade «Ceniza» cayendo."],
  suelo(8, "#ff6a1a", 1, flicker=.25),
  L("Humo negro", "Techo oscuro.", "Humo de explosión", c=("#3a3533", "#2a2725", "#1a1817"), amount=20, lifetime=4.5, shape="Caja", radius=1.2, height=1.8, speed=1.2, spread=12, size=1.6, size_start=.5, size_end=2.2, angle_random=.4, spin=8, flipbook=1, fade_in=.25, fade_out=.6, opacity=.55),
  L("Llamas altas", "Silueta irregular.", "Llama grande", amount=12, lifetime=1.8, lifetime_random=.2, shape="Caja", radius=1.5, height=1.15, speed=.15, size=1.3, size_random=.5, aspect=2, fade_in=.2, fade_out=.35),
  L("Llamas rotas", "Relleno.", "Llama desgarrada", amount=12, lifetime=1.5, shape="Caja", radius=1.6, height=.8, speed=.3, size=1.2, size_random=.4, aspect=1.6, fade_in=.2, fade_out=.4, opacity=.7),
  L("Pavesas", "Viajan lejos.", "Punto de luz", c=NARANJA, amount=90, lifetime=3, shape="Caja", radius=1.6, height=.6, speed=1.9, spread=24, turbulence=1, turbulence_scale=1.2, size=.06, size_end=0, emission_power=4),
  view=(5, 8, 1.8, 7))

P("Explosión cinematográfica", RE, "Bola de fuego simulada que se convierte en humo.", 3.4, [
    "El protagonista es una animación de 25 cuadros: una partícula grande vale más que veinte pequeñas.",
    "Añade dos copias menores, giradas y retrasadas, para que la forma sea irregular.",
    "Destello, onda y chispas dan el impacto que la simulación no tiene.",
    "Una quemadura permanece en el suelo cuando el humo ya se ha ido.",
], ["Explosión lejana: quita chispas y sube la duración a 3 s.", "Mágica: usa «Bola de fuego real» con otra paleta en lugar de la simulación en color."],
  L("Quemadura", "El suelo conserva la marca.", "Quemadura", base=dict(UNA, lifetime=3.2), render="Suelo", size=4.6, size_start=.5, size_ease=8, fade_out=.3),
  L("Luz en el suelo", "El entorno se ilumina.", "Resplandor cálido", base=dict(UNA, lifetime=1), render="Suelo", height=.02, size=10, fade_out=.9, opacity=.8),
  L("Explosión principal", "Fuego que se enfría.", "Explosión cinematográfica", base=dict(UNA, lifetime=2), delay=.03, height=1.5, size=4.4, size_start=.7, size_end=1.15, size_ease=3, fade_out=.35),
  L("Explosiones menores", "Rompen el contorno.", "Explosión cinematográfica", base=dict(GOLPE, size_end=1.2, explosiveness=.85, drag=6), delay=.06, amount=4, lifetime=1.6, height=1.1, speed=6, size=2.4, size_random=.3, size_start=.6, size_ease=3, angle_random=1, fade_in=0, fade_out=.4),
  L("Destello", "Primer fotograma.", "Destello de golpe", base=dict(UNA, lifetime=.16), height=1.3, size=7.5, fade_out=.7, emission_power=6),
  L("Onda", "Alcance.", "Onda de choque", base=dict(UNA, lifetime=.5), delay=.02, render="Suelo", height=.04, size=8, size_start=.08, size_ease=4, fade_out=.8, emission_power=1.2, opacity=.6),
  chispas(("#fff0c0", "#ff9a3a", "#c02a08"), 70, 13, 1.2, .02, spread=120, lifetime=1.2, direction="Arriba"),
  L("Escombros", "Peso.", "Bloque de roca", c="#5a5048", base=dict(GOLPE, direction="Arriba", spread=60, drag=.2, size_end=.9, fade_in=0), delay=.02, render="Bloque", amount=26, lifetime=2, height=.3, speed=9, speed_random=.6, gravity=14, size=.18, size_random=.7, angle_random=1, spin=420, collision="Rebota", fade_out=.15),
  view=(.42, 8.5, 1.7, 8))

P("Explosión de combustible", RE, "Estallido sucio con hongo de humo negro.", 4.4, [
    "Tres estallidos seguidos, cada uno más alto: así se forma el hongo.",
    "El humo dura el doble que el fuego y sube con gravedad negativa.",
    "La mancha de fuego en el suelo sigue ardiendo.",
], ["Barril: escala 0.6 y un solo estallido.", "Depósito: añade «Incendio» al terminar."],
  L("Quemadura", "Marca duradera.", "Quemadura", base=dict(UNA, lifetime=4.2), render="Suelo", size=5, size_start=.5, size_ease=8, fade_out=.25),
  L("Humo del hongo", "Masa negra que asciende.", "Humo de explosión", c=("#4a423c", "#2e2a28", "#1c1a19"), base=dict(GOLPE, direction="Arriba", spread=24, drag=2, size_end=1.9, explosiveness=.7), delay=.12, amount=11, lifetime=2.8, height=1.4, speed=5, gravity=-.6, size=2.2, size_start=.6, angle_random=1, spin=8, fade_in=.08, fade_out=.55),
  L("Estallido 1", "A ras de suelo.", "Explosión sucia", base=dict(UNA, lifetime=1.8), height=1.2, size=4, size_start=.7, size_ease=3, fade_out=.4),
  L("Estallido 2", "Más alto.", "Explosión sucia", base=dict(UNA, lifetime=1.9), delay=.12, height=2.3, size=3.8, size_start=.6, size_end=1.2, size_ease=3, angle=120, fade_out=.4),
  L("Estallido 3", "Corona del hongo.", "Explosión cinematográfica", base=dict(UNA, lifetime=2.1), delay=.24, height=3.4, size=4, size_start=.6, size_end=1.2, size_ease=3, angle=60, fade_out=.4),
  L("Destello", "Golpe de luz.", "Destello de golpe", base=dict(UNA, lifetime=.18), height=1.3, size=8, fade_out=.7, emission_power=6),
  L("Llamas del suelo", "Combustible que sigue ardiendo.", "Llama viva", base=dict(GOLPE, speed=0, size_end=.6, explosiveness=.8), delay=.3, amount=9, lifetime=3, shape="Disco", radius=1.6, height=.42, size=.6, size_random=.4, aspect=2, flipbook=2, fade_in=.15, fade_out=.4),
  chispas(("#fff0c0", "#ff9a3a", "#c02a08"), 60, 14, 1.2, .02, spread=70, lifetime=1.3, direction="Arriba"),
  view=(.62, 11, 2.7, 6))

P("Lanzallamas", RE, "Chorro de fuego continuo hacia delante.", 3, [
    "Bolas de fuego que salen «Adelante» y crecen: el chorro se abre solo.",
    "El origen lleva partículas estiradas y muy brillantes, para dar presión.",
    "El humo aparece al final del recorrido, nunca en la boca.",
], ["Aliento de dragón: escala 2 y tono verde o violeta.", "Aliento helado: «Nube densa» celeste con copos."],
  L("Humo", "Fuego que se apaga.", "Humo vaporoso", c=("#4a4440", "#3a3532", "#282524"), amount=18, lifetime=1.6, delay=.4, direction="Adelante", spread=10, pos_x=2.4, height=1.4, speed=2.4, gravity=-1, size=1.3, size_end=2, angle_random=1, fade_in=.25, fade_out=.6, opacity=.6),
  L("Fuego", "Cuerpo del chorro.", "Bola de fuego real", amount=34, lifetime=.75, lifetime_random=.2, direction="Adelante", spread=7, pos_x=-1.8, height=1.2, speed=8, speed_random=.25, drag=.8, gravity=-1.2, size=1.7, size_random=.3, size_start=.18, size_end=1, angle_random=1, spin=60, fade_in=.03, fade_out=.45),
  L("Núcleo del chorro", "Presión en la boca.", "Chispa incandescente", amount=50, lifetime=.28, direction="Adelante", spread=5, pos_x=-1.9, height=1.2, speed=11, render="Estirada", size=.15, stretch=.05),
  L("Boca", "Punto de origen.", "Punto de luz", c=NARANJA, base=dict(LUZ, lifetime=.25), pos_x=-1.85, height=1.2, size=.7, flicker=.4),
  suelo(5, "#ff6a1a", .9, flicker=.3),
  view=(2.5, 7, 1.3, 8))

P("Bola de fuego", RE, "Proyectil ardiente con cola, listo para lanzar.", 2, [
    "La esfera es una simulación de fuego hirviendo con degradado por calor.",
    "La cola son las mismas bolas, más pequeñas, que se quedan atrás.",
    "En el juego, mueve el nodo: la cola ya está orientada hacia atrás.",
], ["Bola de sombra: aplica «Nebulosa».", "Al impactar, lanza «Explosión cinematográfica»."],
  L("Humo de la cola", "Rastro que se enfría.", "Jirones de humo", c=("#6a5a50", "#4a403a", "#302a28"), amount=16, lifetime=1, direction="Adelante", yaw=180, spread=6, height=1.3, speed=4, size=.9, size_end=1.6, angle_random=1, fade_in=.3, fade_out=.6, opacity=.5),
  L("Cola", "Fuego que se queda atrás.", "Bola de fuego real", amount=22, lifetime=.55, direction="Adelante", yaw=180, spread=5, height=1.3, speed=4.6, size=1.25, size_end=.15, angle_random=1, fade_in=.05, fade_out=.5),
  L("Esfera", "Cuerpo del proyectil.", "Bola de fuego real", base=dict(BUCLE, lifetime=1.3), height=1.3, size=1.8, spin=40, emission_power=1.6),
  L("Núcleo", "Centro más caliente.", "Resplandor cálido", c=("#fffbe0", "#ffd060", "#ff8a24"), base=dict(LUZ, lifetime=.4), height=1.3, size=1.6, flicker=.2),
  L("Chispas", "Se desprenden.", "Chispa incandescente", render="Estirada", amount=30, lifetime=.6, direction="Adelante", yaw=180, spread=26, height=1.3, speed=5, gravity=3, size=.05, stretch=.06),
  suelo(3, "#ff6a1a"),
  view=(2, 4.6, 1.25, 6))

P("Chimenea industrial", RE, "Columna de humo densa y continua.", 6, [
    "La nube simulada con cantidad moderada da un volumen que el humo dibujado no alcanza.",
    "Turbulencia amplia y lenta: el viento mueve la columna entera.",
    "La capa clara delante de la oscura separa los volúmenes.",
], ["Vapor de tren: blanco, duración 1.5 s y velocidad 4.", "Señal de socorro: tíñelo de rojo."],
  L("Humo oscuro", "Base densa.", "Nube densa", c=("#5a5652", "#6e6a66", "#807c78"), amount=26, lifetime=5, radius=.15, shape="Disco", speed=1.4, speed_random=.15, spread=6, size=.9, size_random=.25, size_start=.5, size_end=3, turbulence=.9, turbulence_scale=.35, angle_random=1, spin=8, fade_in=.06, fade_out=.6, opacity=.6),
  L("Humo claro", "Luz en los bordes.", "Humo vaporoso", c=("#a8a49e", "#b4b0aa", "#c0bcb6"), amount=18, lifetime=5, radius=.15, shape="Disco", speed=1.5, spread=8, size=.9, size_start=.5, size_end=3.2, turbulence=.9, turbulence_scale=.35, angle_random=1, spin=-10, fade_in=.1, fade_out=.6, opacity=.55),
  L("Pavesas", "Calor en la boca.", "Punto de luz", c=NARANJA, amount=10, lifetime=1.2, speed=1.6, spread=14, turbulence=.4, size=.04, size_end=0),
  view=(6, 9, 3, 2))

P("Granada de humo", RE, "Nube que se expande y oculta la zona.", 6.4, [
    "Empieza con un chorro y termina en una nube baja y ancha.",
    "Resistencia alta: el humo se expande rápido y se queda.",
    "Rota lentamente en ambos sentidos para que siga vivo.",
], ["Gas venenoso: color verde y burbujas.", "Desaparición ninja: duración 1.2 s y «Estallido» al inicio."],
  L("Chorro", "Salida a presión.", "Fogonazo", c=("#ffffff", "#e0e0e0", "#c0c0c0"), base=dict(UNA, lifetime=.35), height=.6, size=1.3, fade_out=.7, emission_power=1.2, core=0),
  L("Nube", "Cuerpo opaco.", "Nube densa", c=("#d8d8d4", "#c4c4c0", "#a8a8a4"), base=dict(GOLPE, drag=2.6, size_end=1.5, explosiveness=.65), amount=36, lifetime=4.2, shape="Disco", radius=.4, height=.7, speed=4.4, speed_random=.7, spread=25, size=1.9, size_start=.25, size_ease=3, angle_random=1, spin=10, fade_in=.05, fade_out=.45, opacity=.75),
  L("Velo", "Bordes que se deshilachan.", "Jirones de humo", c="#c8c8c4", base=dict(GOLPE, drag=2, size_end=1.8, explosiveness=.6), amount=18, lifetime=4.4, shape="Disco", radius=.5, height=1, speed=4.8, size=2, size_start=.4, angle_random=1, spin=14, fade_in=.2, fade_out=.5, opacity=.5),
  view=(1.6, 7.5, 1, 8))

P("Tormenta eléctrica", RE, "Relámpagos gruesos que caen entre nubes.", 3, [
    "Las nubes simuladas forman un techo; los rayos nacen de él.",
    "Dos descargas separadas y otra casi seguida: las tormentas no son regulares.",
    "Cada rayo enciende las nubes y el suelo durante una décima.",
], ["Tormenta mágica: tono violeta y «Sello lunar» en el suelo.", "Lluvia: combínala con el prefab «Lluvia»."],
  L("Nubes", "Techo oscuro.", "Nube densa", c=("#4a5264", "#3e4556", "#343a48"), base=dict(UNA, amount=34, lifetime=2.9, fade_in=.08, speed=.1, size_random=.4, radius=2.6), shape="Disco", height=4.6, spread=80, size=2.6, angle_random=1, spin=5, fade_out=.08, opacity=.8, aspect=.7),
  *[x for t, px, pz in ((.2, -.9, .2), (1.35, 1, -.4), (1.6, 1.15, -.3)) for x in (
      L("Relámpago", "Descarga principal.", "Relámpago grueso", base=dict(UNA, amount=3, lifetime=.24, explosiveness=.5), delay=t, pos_x=px, pos_z=pz, height=2.3, size=1.15, aspect=4, fade_out=.5),
      L("Luz en la nube", "La enciende por dentro.", "Resplandor frío", base=dict(UNA, lifetime=.3), delay=t, pos_x=px, pos_z=pz, height=4.4, size=4.5, fade_out=.9, emission_power=2, opacity=.8),
      L("Impacto", "Reacción del suelo.", "Descarga ramificada", base=dict(UNA, amount=3, lifetime=.35, explosiveness=.6), delay=t, pos_x=px, pos_z=pz, render="Suelo", size=2.4, angle_random=1, fade_out=.6))],
  view=(1.4, 10, 2.5, 4))

P("Relámpago divino", RE, "Rayo colosal sobre un sello, con grietas y chispas.", 2.6, [
    "El sello avisa medio segundo antes: el jugador puede reaccionar.",
    "Tres rayos superpuestos dan grosor sin perder detalle.",
    "Las ramas eléctricas quedan un instante recorriendo el suelo.",
], ["Castigo oscuro: tono violeta y humo negro.", "Bendición: paleta dorada, sin grietas y con «Pluma blanca»."],
  L("Sello", "Aviso.", "Sello de ocho puntas", c=("#ffffff", "#9ad8ff", "#3a6aff"), base=dict(UNA, lifetime=2.2, fade_in=.12), render="Suelo", size=4, size_start=.3, size_ease=8, spin=25, fade_out=.3),
  L("Rayo", "Columna de energía.", "Relámpago grueso", base=dict(UNA, amount=7, lifetime=.3, explosiveness=.35), delay=.55, height=3, size=1.7, size_random=.3, aspect=3.6, fade_out=.4, emission_power=5),
  L("Haz central", "Grosor.", "Columna de luz", c=("#ffffff", "#9ad8ff", "#3a6aff"), base=dict(UNA, lifetime=.5), delay=.55, render="Cilindro", size=1, size_end=.1, aspect=6, tile_x=2, scroll_y=-4, fade_out=.6, emission_power=3),
  L("Destello", "Contacto.", "Destello de golpe", c=CELESTE, base=dict(UNA, lifetime=.22), delay=.56, height=.4, size=6, fade_out=.7),
  L("Ramas", "Recorren el suelo.", "Descarga ramificada", base=dict(UNA, amount=9, lifetime=.5, explosiveness=.4), delay=.58, render="Suelo", shape="Disco", radius=.8, size=2.8, angle_random=1, fade_out=.5),
  L("Grietas", "Daño.", "Grietas de lava", c=("#ffffff", "#6ab8ff", "#1f3ac8"), base=dict(UNA, lifetime=1.8), delay=.57, render="Suelo", height=.02, size=3.6, size_start=.4, size_ease=8, fade_out=.6, emission_power=2),
  L("Rocas", "Suelo que salta.", "Bloque de roca", base=dict(GOLPE, direction="Arriba", spread=45, drag=.2, size_end=.9, fade_in=0), delay=.57, render="Bloque", amount=26, lifetime=1.5, shape="Disco", radius=.5, speed=7, speed_random=.6, gravity=14, size=.18, size_random=.7, angle_random=1, spin=400, collision="Rebota", fade_out=.15),
  chispas(CELESTE, 50, 9, .3, .57, direction="Arriba", spread=70),
  view=(.72, 9, 2.3, 10))

P("Derrumbe", RE, "Rocas que caen y levantan una nube de polvo.", 4.5, [
    "Los bloques caen con gravedad real y botan: la superficie fotográfica les da escala.",
    "El polvo nace cuando llegan al suelo, no antes.",
    "La nube rueda hacia fuera a ras de suelo y tarda en disiparse.",
], ["Avalancha: superficie «Nieve» y polvo blanco.", "Cueva: añade polvo cayendo del techo antes del derrumbe."],
  L("Rocas grandes", "Protagonistas.", "Bloque de roca", base=dict(GOLPE, direction="Abajo", spread=8, drag=0, size_end=1, explosiveness=.75, fade_in=0), render="Bloque", shape="Disco", radius=1.1, height=4.6, amount=13, lifetime=3.2, lifetime_random=.1, speed=1, gravity=11, size=.95, size_random=.5, angle_random=1, spin=130, collision="Rebota", fade_out=.1),
  L("Cascotes", "Acompañan la caída.", "Bloque de roca", base=dict(GOLPE, direction="Abajo", spread=20, drag=0, size_end=1, explosiveness=.6, fade_in=0), render="Bloque", shape="Disco", radius=1.5, height=4.6, amount=50, lifetime=3, speed=1, gravity=11, size=.24, size_random=.7, angle_random=1, spin=300, collision="Rebota", fade_out=.12),
  L("Nube de polvo", "Rueda hacia fuera.", "Humo de explosión", c=("#c8b496", "#a8967c", "#847662"), base=dict(GOLPE, drag=2.4, size_end=1.6, explosiveness=.55), delay=.75, amount=22, lifetime=2.4, shape="Anillo", radius=.7, height=.7, speed=4, size=2, size_start=.3, size_ease=2, angle_random=.3, fade_in=.05, fade_out=.55, opacity=.8),
  L("Polvo fino", "Permanece en el aire.", "Humo vaporoso", c=("#d0bea0", "#b4a48a", "#948672"), base=dict(GOLPE, drag=2, size_end=2, explosiveness=.5), delay=.85, amount=14, lifetime=2.4, shape="Disco", radius=1, height=1.2, speed=2.4, size=2.2, angle_random=1, fade_in=.2, fade_out=.6, opacity=.5),
  view=(1.35, 8.5, 1.4, 8))

P("Portal cósmico", RE, "Nebulosa giratoria con sellos rúnicos.", 5, [
    "Una nebulosa simulada en el centro da profundidad imposible de dibujar a mano.",
    "Dos sellos con runas giran en sentidos opuestos.",
    "La corriente eléctrica del borde usa una estela con textura repetible.",
], ["Portal infernal: paleta amarillo, rojo y granate.", "Puerta celestial: blanco y dorado con plumas."],
  L("Vacío", "Fondo que hace resaltar el gas.", texture="disco", blend="Alfa", c="#060214", base=FIJA, render="Suelo", tilt=90, height=1.5, size=2.7, opacity=.95),
  L("Nebulosa", "Gas en movimiento.", "Nebulosa", base=dict(BUCLE, lifetime=3), render="Suelo", tilt=90, height=1.5, size=3.1, spin=12),
  L("Nebulosa azul", "Segundo tono.", "Nebulosa", c=("#e0ffff", "#3a9aff", "#1a0a7a"), base=dict(BUCLE, lifetime=2.4), render="Suelo", tilt=90, height=1.5, size=2.3, spin=-25, opacity=.8),
  L("Remolino", "Marca el giro.", texture="remolino", c=("#ffffff", "#c08aff", "#5a2aff"), base=dict(LUZ, lifetime=3), render="Suelo", tilt=90, height=1.5, size=3.6, spin=160, emission_power=1.8),
  L("Sello exterior", "Marco rúnico.", "Sello lunar", c=("#f0e0ff", "#b88aff", "#6a3aff"), base=dict(LUZ, lifetime=6), render="Suelo", tilt=90, height=1.5, size=4.2, spin=-10),
  L("Corriente", "Energía que recorre el borde.", "Haz eléctrico", c=("#ffffff", "#b88aff", "#4a2aff"), amount=5, lifetime=1.6, shape="Anillo", radius=1.55, tilt=90, height=1.5, speed=0, orbit=.6, render="Estela", stretch=.7, size=.4, fade_in=.2, fade_out=.3),
  L("Polvo estelar", "Escapa del portal.", "Polvo de hadas", amount=40, lifetime=2.4, shape="Anillo", radius=1.4, tilt=90, height=1.5, direction="Hacia fuera", speed=.5, spread=60, size=.18, size_end=0, fade_in=.2),
  view=(5, 6.8, 1.5, 4, 70))

combo("Zarpazo bestial", "Tres marcas de garra con fuerza salvaje.", [
    "La textura ya trae las tres garras: bastan dos zarpazos cruzados.",
    "Erosión alta: las marcas se rasgan en lugar de desvanecerse.",
    "Polvo y tierra levantada, porque una bestia pesa.",
], ["Dragón: usa la textura «zarpazo dragon» y añade llamas.", "Sombra: paleta violeta y humo negro."],
      [(.0, golpe("Zarpazo derecho", [
          L("Garras", "Marca principal.", "Zarpazo", base=dict(UNA, lifetime=.42), height=1.2, size=3.4, size_start=.8, size_ease=6, fade_out=.3),
          L("Destello", "Contacto.", "Lente cinematográfica", c=("#ffffff", "#ff6a5a", "#a00a1a"), base=dict(UNA, lifetime=.15), height=1.2, size=3, angle=45, fade_out=.6),
          chispas(("#ffffff", "#ff6a5a", "#a00a1a"), 26, 9, 1.2)], .02, .3, .07), {}),
       (.32, golpe("Zarpazo izquierdo", [
           L("Garras", "Marca cruzada.", "Zarpazo", base=dict(UNA, lifetime=.5), height=1.2, size=4, size_start=.8, size_ease=6, angle=90, fade_out=.3),
           L("Estallido", "Fuerza.", "Destello de golpe", c=("#ffffff", "#ff5a4a", "#8a0a14"), base=dict(UNA, lifetime=.12), height=1.2, size=2.2, fade_out=.6, emission_power=2),
           L("Tierra", "El suelo sufre.", "Tierra suelta", base=dict(GOLPE, direction="Arriba", spread=40, drag=1, size_end=1.2), amount=8, lifetime=.8, height=.3, speed=4, gravity=8, size=1.1, angle_random=1, fade_out=.4),
           chispas(("#ffffff", "#ff6a5a", "#a00a1a"), 40, 11, 1.2)], .02, .6, .14), {})], (.43, 5.6, 1.2, 8), cat=RE)

P("Afecto", RE, "Corazones que flotan, para mascotas y personajes.", 3, [
    "Pocos elementos, grandes y legibles: el símbolo cuenta la historia.",
    "Crecen con rebote suave y suben sin prisa.",
    "Los destellos rellenan sin competir.",
], ["Estrellas de premio: cambia la textura a «estrella solida» y la paleta a dorado."],
  L("Corazones", "Mensaje principal.", "Corazón", amount=9, lifetime=2.2, shape="Disco", radius=.5, height=1.1, speed=.7, spread=10, turbulence=.25, size=.75, size_random=.5, size_start=.1, size_ease=5, angle_random=.06, fade_out=.35),
  L("Destellos", "Brillo alegre.", "Polvo de hadas", c=("#ffffff", "#ffb8d4", "#ff6aa0"), amount=18, lifetime=1.8, shape="Disco", radius=.6, height=.9, shape_height=1, speed=.5, size=.2, size_end=0, fade_in=.2),
  suelo(2.2, "#ff6aa0", .7),
  view=(3, 3.6, 1.5, 6))

combo("Volcán en erupción", "El suelo se abre y expulsa lava, ceniza y rocas ardientes.", [
    "Un terreno con borde alto y superficie de lava hace de cono.",
    "Las bombas de lava usan bloques incandescentes que botan y se enfrían.",
    "El penacho mezcla explosión simulada con ceniza oscura.",
], ["Géiser: superficie «Tierra», vapor blanco y gotas de agua."],
      [(.25, crater(5.4, .5, 1.0, "Magma", life=4.2, blocks=26, small=40, power=9, hit_shake=.8, stop=.12, block="Bloque incandescente", dust=("#6a5a50", "#4a403a", "#302a28"), name="Ruptura"), {}),
       (.35, golpe("Erupción", [
           L("Penacho", "Columna de ceniza y fuego.", "Explosión sucia", base=dict(GOLPE, direction="Arriba", spread=10, drag=1.6, size_end=1.5, explosiveness=.35, fade_in=0), amount=9, lifetime=2.2, height=1, speed=6, size=2.4, size_start=.5, angle_random=.5, fade_out=.45),
           L("Ceniza", "Techo oscuro.", "Humo de explosión", c=("#4a4440", "#35302e", "#24211f"), base=dict(GOLPE, direction="Arriba", spread=16, drag=1.4, size_end=2, explosiveness=.3), delay=.1, amount=12, lifetime=2.6, height=1.6, speed=6.5, size=2, size_start=.5, angle_random=1, fade_out=.55),
           L("Lava", "Fuente densa.", "Punto de luz", c=NARANJA, base=dict(GOLPE, direction="Arriba", spread=16, drag=.1, size_end=.3, explosiveness=.2), render="Estirada", shape="Disco", radius=.3, amount=110, lifetime=1.7, height=.6, speed=10, speed_random=.5, gravity=11, size=.24, size_random=.6, stretch=.03, collision="Se posa", emission_power=3.4)], 0, .9, .1), {})],
      (1.05, 13, 3, 8), cat=RE)

# ========================================================== BASES PARA EMPEZAR
P("Base: fuego", BA, "Punto de partida para cualquier fuego.", 3, [
    "Capa 1: la llama animada. Cambia su tamaño y sus tres colores.",
    "Capa 2: las brasas. Dan movimiento con muy poco.",
    "Siguiente paso: duplica la llama, hazla más pequeña y muévela a un lado.",
], ["Añade humo con «Columna de humo».", "Prueba «Fuego espectral» y «Fuego maldito»."],
  llama("Llama", "Animación en bucle con degradado por calor.", "Llama viva", 1.1, 2, 1.0),
  L("Brasas", "Detalle ascendente.", "Punto de luz", c=NARANJA, amount=16, lifetime=1.8, shape="Disco", radius=.15, height=.4, speed=1.1, spread=15, turbulence=.4, size=.05, size_end=0),
  view=(3, 4, 1.1, 6))

P("Base: humo", BA, "Humo limpio y fácil de teñir.", 5, [
    "Capa 1: nubes que nacen pequeñas y crecen.",
    "Capa 2: jirones que rompen el borde.",
    "Siguiente paso: cambia el color y la velocidad para convertirlo en vapor, veneno o polvo.",
], ["Vapor: blanco, duración 1.5 s.", "Polvo: marrón, dirección «Hacia fuera»."],
  L("Cuerpo", "Volumen.", "Nube densa", amount=16, lifetime=3.6, radius=.12, shape="Disco", speed=.8, spread=9, size=.7, size_start=.4, size_end=2, turbulence=.4, turbulence_scale=.5, angle_random=1, spin=10, fade_in=.15, fade_out=.6, opacity=.5),
  L("Jirones", "Borde irregular.", "Jirones de humo", amount=10, lifetime=3.6, radius=.12, shape="Disco", speed=.9, spread=12, size=.8, size_start=.5, size_end=2.2, turbulence=.5, angle_random=1, spin=-12, fade_in=.2, fade_out=.6),
  view=(4, 5, 1.5, 4))

P("Base: explosión", BA, "Lo mínimo para una buena explosión.", 2.6, [
    "Capa 1: la simulación. Una sola partícula.",
    "Capa 2: el destello. Quítalo y verás cuánta fuerza pierde.",
    "Capa 3: las chispas, en todas direcciones.",
    "Siguiente paso: añade una onda en el suelo y escombros.",
], ["Cambia «Explosión cinematográfica» por «Explosión sucia».", "Usa «Retraso de inicio» para encadenar varias."],
  L("Explosión", "Fuego y humo en una animación.", "Explosión cinematográfica", base=dict(UNA, lifetime=1.8), delay=.03, height=1.4, size=3.4, size_start=.7, size_end=1.1, size_ease=3, fade_out=.35),
  L("Destello", "Impacto.", "Destello de golpe", base=dict(UNA, lifetime=.15), height=1.4, size=5, fade_out=.7),
  chispas(("#fff0c0", "#ff9a3a", "#c02a08"), 40, 9, 1.4, .02, spread=180),
  view=(.36, 6, 1.4, 6))

P("Base: chispas", BA, "Chispas que caen y botan.", 1.5, [
    "Geometría «Estirada»: la chispa se alarga con la velocidad.",
    "Variación de velocidad alta: unas pocas llegan lejos.",
    "Gravedad y «Rebota» les dan peso.",
    "Siguiente paso: pásalo a «Continuo» y tendrás una soldadora.",
], ["Eléctricas: paleta celeste y sin gravedad.", "Fuegos artificiales: altura 5 y duración 2 s."],
  chispas(("#fff6d8", "#ffb84a", "#ff5a14"), 60, 7, .8, 0, direction="Arriba", spread=60, lifetime=1.1),
  L("Destello", "Origen.", "Punto de luz", c=NARANJA, base=dict(UNA, lifetime=.2), height=.8, size=1, fade_out=.8),
  view=(.4, 4.6, 1, 6))

P("Base: rayo", BA, "Descarga eléctrica entre cielo y suelo.", 1.2, [
    "Capa 1: el rayo. La animación cambia de forma sola.",
    "Capa 2: la descarga en el suelo.",
    "Capa 3: la luz que lo enciende todo.",
], ["Horizontal: ángulo inicial 90.", "Mágico: gira el tono desde Herramientas."],
  L("Rayo", "Trazo principal.", "Relámpago grueso", base=dict(UNA, amount=4, lifetime=.28, explosiveness=.4), height=2, size=1, aspect=4, fade_out=.5),
  L("Suelo", "Reacción.", "Descarga ramificada", base=dict(UNA, amount=3, lifetime=.4, explosiveness=.6), render="Suelo", size=2.2, angle_random=1, fade_out=.6),
  L("Luz", "Ambiente.", "Resplandor frío", base=dict(UNA, lifetime=.35), height=1, size=5, fade_out=.9),
  view=(.12, 6.5, 1.8, 8))

P("Base: aura", BA, "Energía alrededor de un personaje.", 3, [
    "Capa 1: cilindro de luz con contorno suave.",
    "Capa 2: motas que suben girando.",
    "Capa 3: el sello, que ancla el aura al suelo.",
    "Activa el maniquí en «Ver» para ajustar la escala.",
], ["Furia: rojo y desplazamiento vertical 1.5.", "Curación: verde y dorado, más lento."],
  L("Cortina", "Volumen.", "Columna de luz", c=("#c8f0ff", "#5ac0ff", "#2a5aff"), base=LUZ, render="Cilindro", size=1.4, aspect=1.6, taper=1.2, tile_x=3, emission_power=1.5, opacity=.6),
  L("Motas", "Movimiento.", "Punto de luz", c=("#ffffff", "#5ac0ff", "#2a5aff"), amount=36, lifetime=1.8, shape="Anillo", radius=.7, speed=1, orbit=.4, size=.07, size_end=0, fade_in=.15),
  L("Sello", "Base.", "Sello floral", c=("#ffffff", "#5ac0ff", "#2a5aff"), base=dict(LUZ, lifetime=5), render="Suelo", size=2.4, spin=15),
  view=(3, 4.4, 1, 14))

P("Base: proyectil", BA, "Orbe con estela, listo para mover.", 2, [
    "Capa 1: el núcleo brillante.",
    "Capa 2: el halo, que da color.",
    "Capa 3: la cola, emitida hacia atrás.",
    "En tu juego, mueve el nodo hacia «Adelante».",
], ["Flecha mágica: núcleo alargado con «Estocada de luz».", "Combínalo con «Base: explosión» al impactar."],
  L("Halo", "Color.", "Resplandor frío", base=dict(LUZ, lifetime=.5), height=1.2, size=1.6),
  L("Cola", "Dirección.", "Punto de luz", c=("#ffffff", "#5ac0ff", "#2a5aff"), amount=44, lifetime=.6, direction="Adelante", yaw=180, spread=4, height=1.2, speed=4.5, size=.42, size_end=0, fade_in=0),
  L("Núcleo", "Centro.", "Estrella brillante", c=("#ffffff", "#b0e8ff", "#5ac0ff"), base=dict(LUZ, lifetime=.4), height=1.2, size=1.1, spin=60),
  view=(2, 4.4, 1.2, 6))

P("Base: círculo mágico", BA, "Sello en el suelo con luz y motas.", 4, [
    "Capa 1: el sello. Prueba los siete diseños que incluye la app.",
    "Capa 2: un segundo sello que gira al revés.",
    "Capa 3: motas ascendentes.",
], ["Vertical: inclinación 90 y altura 1.2.", "Trampa: rojo, sin motas y parpadeo 0.4."],
  L("Sello principal", "Diseño.", "Sello lunar", base=dict(LUZ, lifetime=5), render="Suelo", size=3, spin=14),
  L("Sello interior", "Contragiro.", "Sello de ocho puntas", c=("#ffffff", "#b8c8ff", "#4a5aff"), base=dict(LUZ, lifetime=4), render="Suelo", height=.02, size=1.7, spin=-24, opacity=.8),
  L("Motas", "Altura.", "Punto de luz", c=("#ffffff", "#b8c8ff", "#4a5aff"), amount=30, lifetime=2, shape="Disco", radius=1.3, speed=.7, size=.07, size_end=0, fade_in=.2),
  suelo(4, "#4a5aff", .8),
  view=(4, 5, .5, 32))

combo("Base: tajo", "Un corte de espada para personalizar.", [
    "Cuerpo, filo, marca de contacto y chispas: las cuatro piezas de cualquier tajo.",
    "Cambia el ladeo para orientar el corte y la amplitud para su tamaño.",
    "Siguiente paso: en la pestaña «Combo», pulsa «Repetir» y cambia el ladeo del segundo.",
], ["Prueba los materiales «Filo carmesí», «Filo dorado» y «Filo violeta»."], [(0, tajo(CELESTE, "Tajo", roll=-35, size=3.4, arc=180, thick=.55, life=.45), {})], (.12, 6, 1.2, 14, 24), cat=BA)

combo("Base: cráter", "Suelo roto para cualquier golpe fuerte.", [
    "Terreno, placas, escombros, polvo y onda: enciende y apaga capas para ver qué hace cada una.",
    "Cambia «Superficie» para pasar de roca a hielo, nieve o lava.",
    "Siguiente paso: añádelo como golpe final de un combo.",
], ["Nieve: superficie «Nieve», polvo blanco.", "Pequeño: usa Herramientas → Cambiar escala."], [(0, crater(3.6, .42, .26, blocks=20, small=36), {})], (.4, 6, .5, 26, 24), cat=BA)
