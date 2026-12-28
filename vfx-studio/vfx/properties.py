"""Definición de cada propiedad editable y su ayuda.

Es la única fuente de verdad: de aquí salen el inspector, la validación, el
botón de ayuda, el glosario y las pruebas. Para añadir una propiedad basta con
añadirla aquí y usarla en el renderizador (y en el exportador si aplica).
"""
from dataclasses import dataclass, field

GROUPS = ["Emisión", "Colocación", "Forma de emisión", "Movimiento", "Aspecto y tamaño", "Arco de espada", "Terreno", "Color", "Material"]
COSTS = {0: "Sin coste", 1: "Coste bajo", 2: "Coste medio", 3: "Coste alto"}


@dataclass(frozen=True)
class Help:
    what: str            # ¿Qué hace?
    how: str             # ¿Cómo modifica el efecto?
    when: str            # ¿Cuándo conviene utilizarla?
    up: str              # ¿Qué pasa si aumenta?
    down: str            # ¿Qué pasa si disminuye?
    cost: int            # 0..3
    perf: str            # ¿Cómo afecta al rendimiento?
    tip: str             # Consejo


@dataclass(frozen=True)
class Prop:
    key: str
    en: str
    es: str
    group: str
    kind: str            # int | float | color | enum
    default: object
    help: Help
    lo: float = 0
    hi: float = 1
    decimals: int = 2
    unit: str = ""
    basic: bool = False  # visible en modo Principiante
    curve: float = 1.0   # >1 da más precisión al deslizador en valores bajos
    options: tuple = ()
    samples: tuple = field(default=())  # (bajo, alto) para "Pruébalo"


TEXTURES = (
    "resplandor", "punto", "disco", "chispa", "estrella", "destello", "lente", "anillo", "onda", "burbuja",
    "gota", "copo", "hoja", "petalo", "pluma", "roca", "cristal", "hexagono", "corte", "grieta", "espiral",
    "salpicadura", "rayo_luz", "circulo_magico", "sello_arcano", "runas", "humo", "fuego", "explosion", "rayo",
    "arcos", "nube", "polvo", "digital", "ruido", "panel_hex", "energia", "causticas", "haz", "llamas",
    "holograma", "rejilla", "viento", "filo", "estocada", "fisura", "poligono",
    # recursos CC0 importados (ver data/CREDITOS.md)
    "explosion_real", "explosion_sucia", "humo_explosion", "bola_fuego", "nebulosa", "llama_grande", "llama_real", "llama_hueca",
    "nube_real", "humo_columna", "humo_vela", "humo_fino", "jirones", "humo_variado", "anillo_humo", "estela_humeante", "velos", "brasero",
    "fogonazo", "fogonazo_suave", "quemadura", "estallido", "tierra_suelta", "chispazos", "rayo_grueso", "haz_electrico", "hilo_energia",
    "estrella_fina", "estrella_mira", "brillo_lente", "energia_suave", "halo_doble", "remolino", "remolino_suave", "sello_estrella", "sello_sol",
    "constelacion", "pentagono", "sello_luna", "sello_heptagono", "sello_flor", "sello_octogono", "aranazo", "zarpazo_dragon", "cortes_multiples",
    "corazon", "estrella_solida", "hojas_reales",
    # estilos de juegos (generadas)
    "pincel", "tinta", "ola", "mariposa", "vidrio_roto", "acrecion", "cruz_luz", "lineas_velocidad", "espada", "sello_geo", "sello_peligro",
)
FLIPBOOKS = {   # textura animada o con variantes -> (columnas, filas)
    **dict.fromkeys(("runas", "humo", "fuego", "explosion", "rayo", "arcos", "nube", "polvo", "digital", "roca", "cristal", "poligono"), (4, 4)),
    "pincel": (2, 2), "tinta": (2, 2), "mariposa": (2, 2),
    **dict.fromkeys(("explosion_real", "explosion_sucia", "humo_explosion"), (5, 5)),
    **dict.fromkeys(("bola_fuego", "nebulosa", "nube_real", "humo_fino", "jirones"), (8, 8)),
    "llama_grande": (16, 4), "llama_real": (15, 4), "llama_hueca": (16, 5), "humo_columna": (16, 4), "humo_vela": (20, 4),
    "velos": (2, 2), "chispazos": (2, 2), "tierra_suelta": (2, 2), "humo_variado": (4, 2), "hojas_reales": (4, 2), "rayo_grueso": (4, 1),
}
# Cuadros sueltos: son variantes, no una secuencia, y no deben fundirse entre sí.
VARIANTS = {"pincel", "tinta", "roca", "cristal", "runas", "nube", "poligono", "digital", "polvo", "rayo", "arcos", "velos", "chispazos", "tierra_suelta",
            "humo_variado", "hojas_reales", "rayo_grueso"}
SURFACES = {"Lisa": None, "Roca": "sup_roca", "Roca oscura": "sup_roca_oscura", "Tierra": "sup_tierra", "Lava": "sup_lava", "Hielo": "sup_hielo",
            "Nieve": "sup_nieve"}
GLOWING = {"Lava"}          # su canal alfa indica qué zonas emiten luz

RENDERS = ("Cartel", "Estirada", "Suelo", "Estela", "Esfera", "Cilindro", "Arco", "Terreno", "Bloque")
SHAPES = ("Punto", "Esfera", "Superficie de esfera", "Caja", "Anillo", "Disco")
DIRECTIONS = ("Arriba", "Abajo", "Hacia fuera", "Hacia dentro", "Adelante")
EMISSIONS = ("Continuo", "Ráfaga")
COLLISIONS = ("Atraviesa", "Se posa", "Rebota")
BLENDS = ("Aditiva", "Suave", "Alfa", "Refracción")

H = Help
_P = [
    # ------------------------------------------------------------- Emisión
    Prop("amount", "Particle Amount", "Cantidad de partículas", "Emisión", "int", 60, H(
        "Es el número máximo de partículas que esta capa mantiene vivas a la vez.",
        "Cambia la densidad: pocas partículas se leen como elementos sueltos y muchas como una masa continua.",
        "Ajústala al final, cuando el tamaño y la duración ya funcionen. Para capas de un solo elemento (un anillo, un destello, un escudo) usa 1.",
        "El efecto se ve más denso y lleno. En capas aditivas también brilla más y puede quemarse a blanco.",
        "El efecto queda más limpio y ligero, pero puede verse vacío o entrecortado.",
        3, "Es uno de los ajustes que más pesan: el coste crece en proporción a la cantidad, sobre todo si las partículas son grandes.",
        "Antes de duplicar la cantidad, prueba a subir un poco el tamaño: suele llenar igual y cuesta menos."),
        1, 10000, 0, basic=True, curve=3, samples=(8, 400)),
    Prop("lifetime", "Particle Lifetime", "Duración de partículas", "Emisión", "float", 1.5, H(
        "Determina cuánto tiempo permanece viva cada partícula antes de desaparecer.",
        "Marca el ritmo del efecto y también su tamaño total, porque una partícula que vive más llega más lejos.",
        "Es de lo primero que debes decidir. Chispas: 0.2–0.6 s. Fuego: 0.6–1.2 s. Humo: 2–5 s. Ambiente: 4–10 s.",
        "Efectos persistentes, como humo o niebla. Se mueven más lejos y el efecto tarda más en disiparse.",
        "Efectos rápidos y secos, como chispas o impactos.",
        1, "No cuesta por sí sola, pero alarga el tiempo que cada partícula ocupa pantalla. En un juego, efectos largos se acumulan unos con otros.",
        "Aumenta la duración si quieres que el efecto permanezca más tiempo en pantalla. Si lo haces, baja la velocidad para que no se disperse."),
        .05, 60, 2, "s", True, 3, samples=(.3, 4)),
    Prop("lifetime_random", "Lifetime Randomness", "Variación de duración", "Emisión", "float", .3, H(
        "Hace que cada partícula dure un poco menos que las demás, al azar.",
        "Rompe la sincronía: las partículas dejan de desaparecer todas en el mismo instante.",
        "Casi siempre en elementos naturales (fuego, humo, chispas). Déjala en 0 para anillos, runas y escudos.",
        "Más irregular y orgánico; algunas partículas desaparecen muy pronto.",
        "Más uniforme y mecánico; todas desaparecen a la vez.",
        0, "No tiene coste apreciable. Incluso ayuda: valores altos dejan menos partículas vivas a la vez.",
        "Entre 0.3 y 0.5 es un buen punto de partida para casi cualquier efecto natural."),
        0, 1, samples=(0, .8)),
    Prop("emission", "Emission Mode", "Modo de emisión", "Emisión", "enum", "Continuo", H(
        "Elige si la capa emite sin parar o lanza sus partículas una sola vez por ciclo.",
        "«Continuo» crea efectos estables; «Ráfaga» crea golpes con principio y final.",
        "Continuo: fogatas, auras, portales, lluvia. Ráfaga: explosiones, impactos, hechizos lanzados.",
        "Ráfaga concentra la energía en un instante y le da impacto.",
        "Continuo reparte la emisión en el tiempo y mantiene el efecto vivo.",
        1, "Las ráfagas liberan recursos al terminar. Los efectos continuos consumen mientras estén activos en la escena.",
        "En modo Ráfaga, el efecto se repite según «Duración del ciclo», arriba en el inspector."),
        options=EMISSIONS, basic=True, samples=("Continuo", "Ráfaga")),
    Prop("explosiveness", "Explosiveness", "Explosividad", "Emisión", "float", 0.0, H(
        "Controla si las partículas nacen repartidas en el tiempo o todas juntas.",
        "Con 0 salen una tras otra; con 1 salen todas en el mismo instante.",
        "Valores de 0.9–1 para explosiones e impactos; 0 para emisión estable; 0.5–0.8 para ráfagas con un poco de cuerpo.",
        "El nacimiento se concentra: golpe seco y potente.",
        "El nacimiento se reparte: flujo constante.",
        1, "Un valor alto crea un pico: todas las partículas se dibujan a la vez. La media es la misma, pero el peor instante es más caro.",
        "En una explosión, usa 1 para el destello y 0.7 para el humo: así el humo parece brotar del golpe."),
        0, 1, basic=True, samples=(0, 1)),
    Prop("delay", "Start Delay", "Retraso de inicio", "Emisión", "float", 0.0, H(
        "Tiempo que espera la capa antes de empezar a emitir.",
        "Permite escalonar las capas para que el efecto cuente algo: aviso, golpe y disipación.",
        "Cuando varias capas deben ocurrir en orden: primero carga, luego destello, después humo.",
        "La capa entra más tarde dentro del ciclo.",
        "La capa entra antes; con 0 empieza de inmediato.",
        0, "No tiene coste. Repartir las capas en el tiempo incluso evita picos.",
        "Retrasos de 0.03–0.1 s entre destello, anillo y chispas hacen que un impacto se sienta más fuerte."),
        0, 30, 2, "s", curve=3, samples=(0, .6)),
    # -------------------------------------------------------- Colocación
    Prop("pos_x", "Position X", "Posición adelante/atrás", "Colocación", "float", 0.0, H(
        "Mueve la capa a lo largo del eje X, la dirección «Adelante».",
        "Separa las piezas del efecto: el tajo junto al atacante y el impacto sobre el enemigo.",
        "En combos, para colocar cada golpe; en grietas y pilares, para que avancen por el suelo.",
        "La capa se adelanta.",
        "La capa retrocede; con valores negativos queda detrás del centro.",
        0, "No tiene coste.",
        "En los combos incluidos el enemigo está en 0 y el atacante a -1.2 m."),
        -50, 50, 2, "m", samples=(-1.5, 1.5)),
    Prop("pos_z", "Position Z", "Posición lateral", "Colocación", "float", 0.0, H(
        "Mueve la capa hacia los lados, sobre el eje Z.",
        "Reparte los golpes a izquierda y derecha.",
        "Para ataques con dos armas o proyectiles en abanico.",
        "Se mueve hacia un lado.",
        "Se mueve hacia el otro.",
        0, "No tiene coste.",
        "Alterna valores pequeños (0.2 y -0.2) entre golpes: el combo deja de verse robótico."),
        -50, 50, 2, "m", samples=(-1.2, 1.2)),
    Prop("yaw", "Yaw", "Orientación", "Colocación", "float", 0.0, H(
        "Gira la capa completa alrededor del eje vertical.",
        "Cambia hacia dónde apunta el golpe.",
        "Para rodear al enemigo: cuatro golpes a 0, 90, 180 y 270° dibujan un cuadrado.",
        "Gira en un sentido.",
        "Gira en el contrario.",
        0, "No tiene coste.",
        "Afecta también a la dirección «Adelante»: úsalo para apuntar estocadas."),
        -360, 360, 0, "°", samples=(-90, 90)),
    Prop("roll", "Roll", "Ladeo", "Colocación", "float", 0.0, H(
        "Inclina la capa hacia los lados, alrededor de la dirección «Adelante».",
        "Decide la trayectoria del tajo: 0° es horizontal, 90° vertical y 45° diagonal.",
        "En cada corte de un combo. Variar el ladeo es lo que hace que cada golpe se distinga.",
        "El corte se pone vertical y después se invierte.",
        "El corte se acerca a la horizontal o cambia de lado.",
        0, "No tiene coste.",
        "Alterna 35 y -35 para dibujar una X clásica."),
        -180, 180, 0, "°", samples=(-40, 90)),
    # --------------------------------------------------- Forma de emisión
    Prop("shape", "Emission Shape", "Forma de origen", "Forma de emisión", "enum", "Punto", H(
        "Define la zona del espacio donde nacen las partículas.",
        "Da la silueta general del efecto antes de que las partículas empiecen a moverse.",
        "Punto: impactos. Esfera: explosiones y auras. Superficie de esfera: escudos. Anillo: portales. Disco: círculos de suelo. Caja: lluvia y ambiente.",
        "Las formas grandes (Caja, Disco) reparten el efecto por un área.",
        "Punto concentra todo en un solo lugar.",
        0, "La forma no cambia el coste. Eso sí: si las partículas quedan repartidas se tapan menos entre sí, y eso es más barato.",
        "Combina «Anillo» con dirección «Hacia dentro» para efectos de carga o absorción."),
        options=SHAPES, basic=True, samples=("Punto", "Anillo")),
    Prop("radius", "Shape Radius", "Radio de origen", "Forma de emisión", "float", .3, H(
        "Tamaño de la zona donde nacen las partículas, en metros.",
        "Ensancha o concentra la base del efecto.",
        "Para adaptar el efecto al objeto: unos 0.4 m para una fogata, 0.6 m para un personaje, 5 m o más para ambiente.",
        "Nacen más separadas y el efecto ocupa más área.",
        "Nacen más juntas y el efecto se ve más intenso.",
        0, "No cambia el número de partículas. Un radio pequeño puede salir más caro porque se dibujan unas encima de otras.",
        "Si aumentas mucho el radio, sube también la cantidad para mantener la densidad."),
        0, 50, 2, "m", True, 3, samples=(.05, 2)),
    Prop("shape_height", "Shape Height", "Altura de la forma", "Forma de emisión", "float", 0.0, H(
        "Alto de la zona de origen. Afecta a Caja, Anillo y Disco.",
        "Convierte un anillo en un tubo, o un disco en un cilindro lleno de partículas.",
        "Para auras que rodean a un personaje entero, o para llenar el aire de una escena.",
        "Las partículas nacen repartidas en vertical.",
        "Todas nacen a la misma altura.",
        0, "No tiene coste.",
        "Un personaje mide cerca de 1.8 m: usa esa altura para que un aura lo cubra completo."),
        0, 50, 2, "m", curve=3, samples=(0, 2)),
    Prop("height", "Vertical Offset", "Altura de origen", "Forma de emisión", "float", 0.0, H(
        "Sube o baja el punto donde nace la capa respecto al suelo.",
        "Coloca cada capa en su sitio: humo por encima del fuego, destello a la altura del golpe.",
        "Siempre que varias capas deban apilarse o flotar.",
        "La capa aparece más arriba.",
        "La capa aparece más abajo; con valores negativos, bajo el suelo.",
        0, "No tiene coste.",
        "Los impactos sobre personajes suelen ir a 1 m de altura; las ondas de choque, a ras de suelo."),
        -20, 20, 2, "m", samples=(0, 1.5)),
    # -------------------------------------------------------- Movimiento
    Prop("speed", "Initial Speed", "Velocidad inicial", "Movimiento", "float", 1.0, H(
        "Rapidez con la que sale cada partícula al nacer, en metros por segundo.",
        "Define la energía y el alcance del efecto.",
        "Alta en impactos y explosiones; baja en humo, niebla y magia flotante.",
        "Más energía y alcance; el efecto se expande.",
        "Más calma; las partículas se quedan cerca del origen.",
        0, "No tiene coste directo.",
        "Para una explosión convincente usa velocidad alta junto con resistencia alta: sale disparada y frena de golpe."),
        0, 100, 2, "m/s", True, 3, samples=(.2, 8)),
    Prop("speed_random", "Speed Randomness", "Variación de velocidad", "Movimiento", "float", .4, H(
        "Hace que cada partícula salga con una velocidad distinta.",
        "Llena el volumen del efecto en lugar de dibujar un frente perfecto.",
        "En casi todo lo natural. Déjala en 0 si buscas un anillo o una esfera perfecta que se expande.",
        "Unas llegan lejos y otras se quedan cerca: aspecto orgánico.",
        "Todas avanzan igual: aspecto geométrico.",
        0, "No tiene coste.",
        "Para chispas usa 0.6 o más: que unas pocas lleguen lejos da mucha naturalidad."),
        0, 1, samples=(0, .9)),
    Prop("direction", "Direction", "Dirección", "Movimiento", "enum", "Arriba", H(
        "Hacia dónde salen las partículas al nacer.",
        "Orienta todo el movimiento de la capa.",
        "Arriba: fuego y humo. Hacia fuera: explosiones. Hacia dentro: cargas de energía. Abajo: lluvia y nieve. Adelante: propulsores y proyectiles.",
        "«Hacia fuera» transmite liberación y fuerza.",
        "«Hacia dentro» transmite tensión y acumulación.",
        0, "No tiene coste.",
        "Combina una capa «Hacia dentro» y después otra «Hacia fuera» para crear anticipación y descarga."),
        options=DIRECTIONS, basic=True, samples=("Arriba", "Hacia fuera")),
    Prop("spread", "Spread Angle", "Apertura", "Movimiento", "float", 25.0, H(
        "Ángulo máximo con el que cada partícula puede desviarse de la dirección elegida.",
        "Abre o cierra el cono de emisión.",
        "Cerrada (0–10°) para chorros y propulsores; media (20–45°) para fuego y fuentes; 180° para salir en todas direcciones.",
        "El cono se abre y el efecto se dispersa.",
        "El cono se cierra hasta ser un chorro recto.",
        0, "No tiene coste. Las partículas dispersas se solapan menos.",
        "Un impacto contra una superficie se ve bien con 60–80°: salpica sin atravesarla."),
        0, 180, 0, "°", samples=(2, 80)),
    Prop("gravity", "Gravity", "Gravedad", "Movimiento", "float", 0.0, H(
        "Fuerza vertical constante. Positiva hace caer; negativa hace subir.",
        "Curva las trayectorias y transmite el peso del material.",
        "Positiva en chispas, rocas y agua. Negativa en fuego, humo caliente y magia que asciende. Cero en energía y espacio.",
        "Las partículas caen antes y parecen más pesadas.",
        "Parecen ligeras; por debajo de 0 flotan hacia arriba.",
        0, "No tiene coste.",
        "La gravedad real es 9.8, pero en VFX se exagera: prueba 12–20 para escombros con peso."),
        -50, 50, 2, "m/s²", True, samples=(-3, 10)),
    Prop("drag", "Drag / Damping", "Resistencia al aire", "Movimiento", "float", 0.0, H(
        "Frena las partículas poco a poco, como si el aire las sujetara.",
        "Cambia el ritmo: salen rápido y terminan casi quietas.",
        "Imprescindible en explosiones, humo e impactos. Evítala en proyectiles y rocas pesadas.",
        "Frenan antes: estallido seco que se queda flotando.",
        "Conservan la velocidad y siguen alejándose.",
        0, "No tiene coste apreciable.",
        "Si subes la resistencia, sube también la velocidad para conservar el alcance. Ese contraste es lo que da «punch»."),
        0, 20, 2, curve=2, samples=(0, 6)),
    Prop("orbit", "Orbital Velocity", "Giro orbital", "Movimiento", "float", 0.0, H(
        "Hace girar las partículas alrededor del eje vertical, en vueltas por segundo.",
        "Convierte un movimiento recto en espiral.",
        "Portales, tornados, auras y cargas de energía.",
        "Giran más deprisa; con valores negativos, en sentido contrario.",
        "Giran más despacio; con 0 no giran.",
        0, "Coste mínimo.",
        "Dos capas girando en sentidos opuestos dan profundidad a cualquier portal."),
        -10, 10, 2, "v/s", samples=(0, .8)),
    Prop("turbulence", "Turbulence", "Turbulencia", "Movimiento", "float", 0.0, H(
        "Añade ondulación al recorrido, como corrientes de aire.",
        "Rompe las trayectorias rectas y hace que el movimiento parezca vivo.",
        "Humo, brasas, polvo, hojas y magia. No la uses en impactos muy rápidos: apenas se nota.",
        "Movimiento más caótico; en exceso parece un enjambre.",
        "Movimiento más limpio y directo.",
        1, "Un poco más de cálculo por partícula. Solo se nota con miles de partículas.",
        "Con 0.2–0.6 m suele bastar. Si ves claramente el ruido, hay demasiado."),
        0, 10, 2, "m", curve=2, samples=(0, 1.2)),
    Prop("turbulence_scale", "Turbulence Scale", "Detalle de turbulencia", "Movimiento", "float", 1.0, H(
        "Tamaño de los remolinos: cuánto cambia la turbulencia de un punto a otro.",
        "Con valores bajos el grupo ondula junto; con valores altos cada partícula va por su lado.",
        "Solo tiene efecto si «Turbulencia» es mayor que 0.",
        "Remolinos pequeños y nerviosos.",
        "Ondas amplias y suaves, como viento.",
        0, "No cambia el coste.",
        "Humo y niebla: 0.3–0.8. Chispas eléctricas y brasas: 1.5–3."),
        .05, 6, 2, samples=(.3, 4)),
    # -------------------------------------------------- Aspecto y tamaño
    Prop("render", "Render Mode", "Tipo de geometría", "Aspecto y tamaño", "enum", "Cartel", H(
        "Decide sobre qué forma se dibuja la textura.",
        "Cartel: mira siempre a la cámara. Estirada: se alarga con la velocidad. Suelo: plana, a ras de suelo. Estela: cinta que sigue el recorrido. Esfera y Cilindro: volúmenes 3D. Arco: tajo de espada que se barre. Terreno: malla que hunde o levanta el suelo. Bloque: roca 3D con luz.",
        "Cartel: humo y brillos. Estirada: chispas y lluvia. Suelo: círculos mágicos y ondas. Estela: cometas y energía. Esfera: escudos. Cilindro: columnas, tornados y haces. Arco: cortes. Terreno: cráteres y ondas sísmicas. Bloque: escombros y pilares.",
        "Las geometrías 3D dan volumen real al girar la cámara.",
        "«Cartel» es la más sencilla y barata.",
        2, "Cartel, Estirada y Suelo usan 2 triángulos por partícula; Estela, 40; Bloque, 48; Arco, 384; Cilindro y Esfera, 1024; Terreno, 3072. Usa las 3D con muy pocas partículas.",
        "Los efectos profesionales mezclan varias: un cilindro para el volumen, carteles para el detalle y un plano en el suelo para asentarlo."),
        options=RENDERS, basic=True, samples=("Cartel", "Estela")),
    Prop("size", "Particle Size", "Tamaño de partícula", "Aspecto y tamaño", "float", .3, H(
        "Tamaño base de cada partícula, en metros.",
        "Cambia la escala y la cobertura del efecto.",
        "Usa tamaños contrastados entre capas: algo grande y suave, algo mediano con forma y detalles muy pequeños.",
        "Cubre más pantalla y se ve más suave o más masivo.",
        "Más detalle y finura; demasiado pequeño se pierde de lejos.",
        3, "El coste crece con el área: el doble de tamaño son 4 veces más píxeles. Partículas grandes superpuestas son la causa más común de bajones.",
        "Si el efecto se ve plano, casi siempre falta contraste de tamaños entre capas."),
        .01, 50, 2, "m", True, 3, samples=(.08, 1.2)),
    Prop("size_random", "Size Randomness", "Variación de tamaño", "Aspecto y tamaño", "float", .4, H(
        "Reduce al azar el tamaño de cada partícula.",
        "Crea variedad y sensación de profundidad.",
        "En casi todo lo natural. En 0 para anillos, círculos y escudos.",
        "Mezcla de partículas grandes y pequeñas.",
        "Todas del mismo tamaño.",
        0, "No tiene coste; al reducir algunas partículas incluso ahorra.",
        "Muchas pequeñas y pocas grandes: así se distribuyen las chispas y los escombros reales."),
        0, 1, samples=(0, .9)),
    Prop("size_start", "Scale at Start", "Escala al nacer", "Aspecto y tamaño", "float", 1.0, H(
        "Multiplica el tamaño en el momento de nacer.",
        "Junto a «Escala al morir» define si la partícula crece o se encoge.",
        "Menor que 1 para humo y ondas que se expanden; mayor que 1 para destellos que aparecen de golpe.",
        "La partícula aparece ya grande: más impacto.",
        "Aparece pequeña y necesita crecer: entrada suave.",
        1, "Cuenta igual que el tamaño: más grande, más píxeles.",
        "Para un impacto, empieza grande (1.5) y termina pequeño (0)."),
        0, 10, 2, curve=2, samples=(0, 2)),
    Prop("size_end", "Scale at End", "Escala al morir", "Aspecto y tamaño", "float", 1.0, H(
        "Multiplica el tamaño en el momento de desaparecer.",
        "Junto a «Escala al nacer» define la evolución del tamaño.",
        "0 para chispas y fuego que se consumen; 2–4 para humo que se disipa.",
        "La partícula crece al final: se expande y se diluye.",
        "Se encoge; con 0 desaparece sin que se note el corte.",
        2, "El humo que crece mucho al final es caro, porque cubre muchos píxeles casi transparentes.",
        "Si crece al final, haz que también se desvanezca (opacidad), o se notará cuando desaparezca."),
        0, 10, 2, basic=True, curve=2, samples=(0, 3)),
    Prop("size_ease", "Scale Easing", "Aceleración de escala", "Aspecto y tamaño", "float", 1.0, H(
        "Define a qué ritmo cambia el tamaño durante la vida.",
        "1 cambia de forma constante; por encima de 1, casi todo el cambio ocurre al principio.",
        "Valores de 2–5 en ondas de choque y explosiones; 1 en humo tranquilo.",
        "Crece de golpe y luego frena: sensación de impacto.",
        "Por debajo de 1 empieza lento y acelera al final.",
        0, "No tiene coste.",
        "Es el secreto de una buena onda de choque: prueba con 4."),
        .1, 10, 2, curve=2, samples=(.4, 5)),
    Prop("aspect", "Aspect Ratio", "Proporción alto/ancho", "Aspecto y tamaño", "float", 1.0, H(
        "Alarga o achata la partícula respecto a su ancho.",
        "Con 1 es cuadrada; con 4 es cuatro veces más alta que ancha.",
        "Llamas altas, chispas finas, columnas de luz o cúpulas achatadas.",
        "Más alta y estilizada.",
        "Más ancha y aplastada.",
        1, "Cubre más píxeles cuanto mayor es.",
        "En un «Cilindro» es la altura de la columna en relación con su diámetro."),
        .05, 30, 2, curve=3, samples=(.4, 3)),
    Prop("taper", "Top Width", "Apertura superior", "Aspecto y tamaño", "float", 1.0, H(
        "Ancho de la parte superior del cilindro respecto a la base. Solo afecta a «Cilindro».",
        "Transforma el cilindro en cono, embudo o copa.",
        "Tornados (3), auras que se abren (1.5) o columnas que se afilan (0.3).",
        "Se abre hacia arriba, como un embudo.",
        "Se cierra hacia arriba; con 0 termina en punta.",
        0, "No cambia el número de triángulos.",
        "Un aura con 1.3 se siente más poderosa que un cilindro recto."),
        0, 8, 2, curve=2, samples=(.2, 3)),
    Prop("stretch", "Stretch / Trail Length", "Longitud de estirado", "Aspecto y tamaño", "float", .1, H(
        "Cuánto se alarga la partícula al moverse, en segundos de recorrido. Afecta a «Estirada» y «Estela».",
        "Dibuja el rastro del movimiento y transmite velocidad.",
        "Chispas (0.03–0.08), lluvia (0.05), cometas y energía en modo Estela (0.3–0.8).",
        "Rastros más largos: más sensación de velocidad.",
        "Rastros cortos: se ve más la forma original.",
        1, "Alarga la zona dibujada; en Estela no cambia el número de triángulos.",
        "Si las chispas parecen puntos flotando, casi siempre falta estirado."),
        0, 3, 2, "s", curve=3, samples=(.02, .6)),
    Prop("angle", "Start Angle", "Ángulo inicial", "Aspecto y tamaño", "float", 0.0, H(
        "Rotación con la que nace la partícula.",
        "Orienta la textura.",
        "Para colocar cortes de espada, símbolos o hélices en la posición justa.",
        "Gira en sentido contrario a las agujas del reloj.",
        "Gira en el sentido de las agujas del reloj.",
        0, "No tiene coste.",
        "Si quieres que cada partícula salga con un ángulo distinto, usa «Ángulo aleatorio»."),
        -180, 180, 0, "°", samples=(0, 90)),
    Prop("angle_random", "Angle Randomness", "Ángulo aleatorio", "Aspecto y tamaño", "float", 0.0, H(
        "Cuánto puede variar al azar el ángulo inicial de cada partícula.",
        "Evita que se note que todas usan la misma textura.",
        "Siempre en humo, nubes, rocas y explosiones. Nunca en llamas altas ni en símbolos que deban leerse.",
        "Cada partícula tiene una orientación distinta; con 1, cualquiera.",
        "Todas miran en la misma dirección.",
        0, "No tiene coste.",
        "Es la forma más barata de que el humo deje de verse repetido."),
        0, 1, samples=(0, 1)),
    Prop("spin", "Angular Velocity", "Rotación propia", "Aspecto y tamaño", "float", 0.0, H(
        "Velocidad a la que cada partícula gira sobre sí misma.",
        "Da vida a texturas estáticas.",
        "Círculos mágicos (20–40), hojas (90–200), humo (10–30), escombros (200 o más).",
        "Gira más rápido; en negativo, al revés.",
        "Gira más lento o se queda quieta.",
        0, "No tiene coste.",
        "Pon dos círculos mágicos superpuestos con giros opuestos: es un clásico que siempre funciona."),
        -1080, 1080, 0, "°/s", samples=(0, 120)),
    Prop("tilt", "Tilt", "Inclinación de la capa", "Aspecto y tamaño", "float", 0.0, H(
        "Inclina la capa completa hacia un lado, alrededor de su altura de origen.",
        "Pone de pie los planos de «Suelo» y ladea cilindros y anillos.",
        "Cortes de espada en diagonal, portales verticales (90°) o anillos inclinados.",
        "Más inclinada; a 90° queda vertical.",
        "Más horizontal.",
        0, "No tiene coste.",
        "Un corte en modo Suelo con 25–40° de inclinación se ve mucho más dinámico que uno plano."),
        -180, 180, 0, "°", samples=(0, 60)),
    # ---------------------------------------------------- Arco de espada
    Prop("arc", "Arc Angle", "Amplitud del tajo", "Arco de espada", "float", 160.0, H(
        "Ángulo que recorre la espada. Solo afecta a la geometría «Arco».",
        "Alarga o acorta el corte.",
        "Golpes rápidos: 100–140°. Golpes pesados: 180–240°. Giro completo: 360°.",
        "Corte amplio y poderoso.",
        "Corte corto y veloz.",
        0, "No cambia el número de triángulos.",
        "Reserva los 300–360° para el último golpe del combo."),
        10, 360, 0, "°", True, samples=(90, 330)),
    Prop("thickness", "Slash Thickness", "Grosor del tajo", "Arco de espada", "float", .45, H(
        "Ancho de la media luna respecto a su radio. Solo afecta a «Arco».",
        "Cambia el peso visual del arma.",
        "Fino (0.15–0.3) para estoques y dagas; grueso (0.5–0.8) para espadones y hachas.",
        "Corte pesado, que llena más pantalla.",
        "Corte fino y preciso.",
        1, "Pinta más píxeles cuanto más grueso es.",
        "Superpón dos arcos: uno grueso de color y otro fino y blanco como filo."),
        .02, 1, basic=True, samples=(.15, .85)),
    Prop("sweep", "Sweep Time", "Barrido", "Arco de espada", "float", .35, H(
        "Parte de la vida que tarda la hoja en recorrer el arco. Solo afecta a «Arco».",
        "Hace que el tajo se dibuje de un extremo al otro, y que se apague en el mismo orden.",
        "Siempre que quieras que se lea el movimiento. En 0 aparece entero de golpe.",
        "La hoja se ve viajar: golpe más lento y pesado.",
        "Aparición casi instantánea: golpe seco.",
        0, "No tiene coste.",
        "Entre 0.25 y 0.4 se nota la dirección sin perder velocidad. Para invertir el sentido, usa un ladeo de 180°."),
        0, .95, basic=True, samples=(0, .7)),
    # ----------------------------------------------------------- Terreno
    Prop("terrain_depth", "Terrain Depth", "Profundidad del hueco", "Terreno", "float", .4, H(
        "Cuánto se hunde el centro del suelo, en metros. Solo afecta a «Terreno».",
        "Convierte una marca plana en un cráter con volumen.",
        "Golpes pesados, meteoritos y remates de combo. En 0 no hay hueco.",
        "Cráter hondo: impacto devastador.",
        "Huella superficial.",
        0, "No cambia el número de triángulos.",
        "Una profundidad de entre el 10 y el 20 % del diámetro se ve creíble."),
        0, 10, 2, "m", True, 2, samples=(.05, 1.2)),
    Prop("terrain_rim", "Terrain Rim", "Altura del borde", "Terreno", "float", .25, H(
        "Cuánto se levanta la tierra alrededor del hueco. Solo afecta a «Terreno».",
        "La tierra desplazada se acumula en el borde y da la silueta.",
        "Siempre que haya hueco. Sin hueco y con el tamaño creciendo, crea una onda sísmica.",
        "Borde alto, muy visible desde lejos.",
        "Transición suave con el suelo.",
        0, "No cambia el número de triángulos.",
        "Desde una cámara baja el borde se ve más que el hueco: es lo que vende el impacto."),
        0, 10, 2, "m", True, 2, samples=(0, .8)),
    Prop("terrain_rough", "Terrain Roughness", "Irregularidad", "Terreno", "float", .4, H(
        "Rompe la forma perfecta del terreno con bultos y picos. Solo afecta a «Terreno».",
        "Pasa de un molde liso a roca quebrada.",
        "Alta en roca y hielo; baja en arena, barro o energía.",
        "Suelo destrozado y anguloso.",
        "Superficie lisa y regular.",
        1, "Una lectura de textura por vértice. Bajo.",
        "Combínalo con bloques 3D en el borde para que no se note dónde acaba la malla."),
        0, 1, samples=(0, 1)),
    Prop("collision", "Ground Collision", "Choque con el suelo", "Terreno", "enum", "Atraviesa", H(
        "Decide qué ocurre cuando la partícula llega al suelo.",
        "Los escombros pueden atravesarlo, quedarse donde caen o dar un bote antes de parar.",
        "«Rebota» para rocas y chispas; «Se posa» para restos que ensucian la escena; «Atraviesa» para humo, luz y magia.",
        "«Rebota» añade energía y realismo.",
        "«Atraviesa» no llama la atención.",
        1, "Cálculo extra por partícula. Se nota solo con miles.",
        "Dale más duración a las rocas que se posan: que el jugador vea el destrozo un segundo más."),
        options=COLLISIONS, samples=("Atraviesa", "Rebota")),
    # ------------------------------------------------------------- Color
    Prop("color", "Start Color", "Color inicial", "Color", "color", "#ffffff", H(
        "Color de la partícula al nacer.",
        "Marca la temperatura y la personalidad del efecto.",
        "Usa aquí el tono más claro y caliente: es donde está la energía.",
        "Colores claros y saturados transmiten más energía.",
        "Colores oscuros transmiten calma o peligro; en mezcla Aditiva casi no se ven.",
        0, "No tiene coste.",
        "Evita el blanco puro: un amarillo o celeste muy claro se ve blanco al brillar y conserva el color en los bordes."),
        basic=True, samples=("#9fe8ff", "#ff7a2a")),
    Prop("color_mid", "Mid Color", "Color medio", "Color", "color", "#ffffff", H(
        "Color de la partícula a mitad de su vida.",
        "Es el tono que más se ve: define el color principal del efecto.",
        "Pon aquí el color identificativo del elemento: naranja para fuego, celeste para hielo.",
        "Más saturado: el elemento se reconoce al instante.",
        "Más apagado: aspecto realista o suave.",
        0, "No tiene coste.",
        "Desplaza un poco el tono entre inicio, medio y final (amarillo, naranja, rojo) en lugar de solo oscurecerlo."),
        basic=True, samples=("#4ac2ff", "#ff5a1f")),
    Prop("color_end", "End Color", "Color final", "Color", "color", "#ffffff", H(
        "Color de la partícula al desaparecer.",
        "Colorea los bordes y la disipación.",
        "Usa el tono más oscuro o frío de tu paleta.",
        "Tonos claros: se disuelve en luz.",
        "Tonos oscuros: se apaga, se enfría.",
        0, "No tiene coste.",
        "En el fuego, terminar en rojo oscuro hace que parezca que se consume."),
        basic=True, samples=("#1b3cff", "#5a0d05")),
    Prop("opacity", "Opacity", "Opacidad", "Color", "float", 1.0, H(
        "Transparencia máxima de la partícula.",
        "Controla cuánto deja ver lo que hay detrás.",
        "Baja (0.1–0.4) en humo y niebla con muchas partículas; alta en elementos con forma clara.",
        "Más sólida y visible.",
        "Más sutil; varias superpuestas se funden mejor.",
        0, "No ahorra: una partícula casi invisible cuesta igual que una opaca. Si no se ve, bórrala.",
        "Muchas partículas tenues se ven más suaves que pocas opacas, pero cuestan más."),
        0, 1, basic=True, samples=(.15, 1)),
    Prop("fade_in", "Fade In", "Aparición gradual", "Color", "float", .1, H(
        "Parte de la vida que tarda en hacerse visible.",
        "Suaviza el nacimiento de la partícula.",
        "Alta (0.2–0.4) en humo y ambiente. En 0 para impactos y destellos.",
        "Entra poco a poco, sin que se note dónde nace.",
        "Aparece de golpe: más impacto.",
        0, "No tiene coste.",
        "Si ves partículas que «saltan» al aparecer, sube este valor."),
        0, 1, samples=(0, .5)),
    Prop("fade_out", "Fade Out", "Desaparición gradual", "Color", "float", .5, H(
        "Parte final de la vida durante la que se desvanece.",
        "Suaviza la despedida de la partícula.",
        "Casi siempre. 0.5–0.8 en humo; 0.2–0.4 en chispas.",
        "Empieza a desvanecerse antes: final suave.",
        "Se mantiene visible hasta el final y corta de golpe.",
        0, "No tiene coste.",
        "Un corte brusco al final es el error más común en efectos de principiante."),
        0, 1, samples=(0, .9)),
    Prop("flicker", "Flicker", "Parpadeo", "Color", "float", 0.0, H(
        "Variación rápida e irregular del brillo.",
        "Hace que la luz parezca inestable y viva.",
        "Fuego, electricidad, hologramas y magia corrupta.",
        "Parpadeo intenso y nervioso.",
        "Luz estable y tranquila.",
        0, "No tiene coste. Cuidado con la accesibilidad: el parpadeo fuerte a pantalla completa puede afectar a personas fotosensibles.",
        "Con 0.2–0.4 en el resplandor de una fogata, el fuego cobra vida."),
        0, 1, samples=(0, .8)),
    # ---------------------------------------------------------- Material
    Prop("texture", "Texture", "Textura", "Material", "enum", "resplandor", H(
        "Imagen que se dibuja en cada partícula.",
        "Da la forma y el detalle: es lo que diferencia una llama de una burbuja.",
        "Elígela según lo que represente la capa. Las animadas (fuego, humo, explosión) traen entre 16 y 80 cuadros.",
        "Texturas con detalle atraen la mirada.",
        "Texturas suaves sirven de fondo y de relleno.",
        1, "La mayoría son pequeñas (256–512 px); las animadas realistas llegan a 1536 px y ocupan más memoria. Reutilizar la misma textura en varias capas ahorra memoria.",
        "La forma más rápida de empezar es elegir un material completo en la biblioteca y ajustarlo después."),
        options=TEXTURES, basic=True, samples=("punto", "estrella")),
    Prop("blend", "Blend Mode", "Modo de mezcla", "Material", "enum", "Aditiva", H(
        "Cómo se combina la partícula con lo que tiene detrás.",
        "Aditiva suma luz. Alfa tapa el fondo. Suave queda en medio: brilla sin quemarse tanto. Refracción no pinta: deforma lo que hay detrás.",
        "Aditiva: fuego, magia, electricidad. Alfa: humo, rocas, hojas, polvo. Suave: fuego denso y energía sobre fondos claros. Refracción: ondas de choque, calor y cortes en el espacio.",
        "Aditiva: al superponerse se acerca al blanco y brilla.",
        "Alfa: se comporta como un objeto opaco y admite colores oscuros.",
        1, "Aditiva, Suave y Alfa cuestan parecido. Refracción es más cara, porque copia la pantalla: usa una o dos capas. La Aditiva no necesita ordenar partículas, así que evita errores visuales.",
        "Los efectos aditivos casi no se ven sobre fondos claros: añade debajo una capa Alfa oscura."),
        options=BLENDS, basic=True, samples=("Alfa", "Aditiva")),
    Prop("emission_power", "Emission Strength", "Intensidad de brillo", "Material", "float", 1.0, H(
        "Multiplica la luz del color. Por encima de 1 activa el resplandor (bloom).",
        "Decide qué partes del efecto atraen la mirada.",
        "Alta (3–8) en núcleos, destellos y chispas; 1 en el resto.",
        "Brilla más y el resplandor invade alrededor.",
        "Color plano, sin resplandor.",
        0, "No tiene coste propio; el bloom se calcula una sola vez para toda la pantalla.",
        "Si todo brilla, nada destaca: reserva los valores altos para una o dos capas."),
        0, 20, 2, basic=True, curve=2, samples=(.6, 6)),
    Prop("core", "Hot Core", "Núcleo caliente", "Material", "float", 0.0, H(
        "Aclara hacia el blanco las zonas más densas de la textura.",
        "Crea un centro incandescente con bordes de color.",
        "Fuego, rayos, láseres, proyectiles y cualquier energía intensa.",
        "Centro blanco amplio: parece más caliente.",
        "Color uniforme en toda la partícula.",
        0, "No tiene coste.",
        "Centro casi blanco y borde saturado: así se pinta la energía en casi todos los juegos."),
        0, 1, samples=(0, 1)),
    Prop("toon", "Toon Shading", "Estilo anime", "Material", "float", 0.0, H(
        "Convierte los degradados suaves en bandas de color con bordes nítidos.",
        "Pasa de un aspecto realista a uno dibujado a mano, como en los juegos de estilo anime.",
        "Fuego, humo, viento y agua estilizados. Úsalo en todas las capas principales para que el conjunto sea coherente.",
        "Bandas duras y silueta recortada.",
        "Transiciones suaves y difusas.",
        0, "No tiene coste apreciable.",
        "Combínalo con «Degradado por calor» en 1: cada banda toma uno de los tres colores."),
        0, 1, samples=(0, 1)),
    Prop("heat", "Heat Gradient", "Degradado por calor", "Material", "float", 0.0, H(
        "Elige el color según el brillo de cada punto de la textura, en vez de según la edad de la partícula.",
        "Las zonas claras toman el color inicial, las intermedias el medio y las oscuras el final.",
        "En llamas, bolas de fuego, nebulosas y humo mágico: una sola partícula muestra toda la paleta.",
        "Núcleo claro y bordes de otro color dentro de cada llama: aspecto realista.",
        "Color uniforme en toda la partícula, que cambia con el tiempo.",
        0, "No tiene coste.",
        "Con 1 y una paleta amarillo, naranja y granate consigues fuego real; con blanco, celeste y azul, fuego espectral."),
        0, 1, samples=(0, 1)),
    Prop("surface", "Surface", "Superficie", "Terreno", "enum", "Lisa", H(
        "Foto de un material real que cubre los bloques y el terreno. Solo afecta a «Bloque» y «Terreno».",
        "Añade grano, vetas y relieve. El color de la capa lo tiñe.",
        "Cuando la cámara se acerque a los escombros o quieras un acabado realista.",
        "Superficies con contraste (Lava, Roca) atraen la mirada.",
        "«Lisa» da un acabado de dibujo, limpio y estilizado.",
        1, "Una textura de 512 px más por material. Bajo.",
        "«Lava» brilla por sí sola: sube la intensidad de brillo para que ilumine."),
        options=tuple(SURFACES), samples=("Lisa", "Roca")),
    Prop("erosion", "Erosion / Dissolve", "Erosión", "Material", "float", 0.0, H(
        "Deshace la partícula con ruido a medida que envejece.",
        "En lugar de volverse transparente, se rompe en jirones.",
        "Fuego, humo estilizado, ondas de choque, cortes y magia que se disipa.",
        "Se rompe antes y con más agujeros.",
        "Se desvanece de forma uniforme.",
        1, "Una lectura de textura extra por píxel. Bajo en general.",
        "Es la diferencia más visible entre un efecto básico y uno profesional. Prueba 0.8 en ondas y cortes."),
        0, 1, samples=(0, 1)),
    Prop("erosion_soft", "Erosion Softness", "Suavidad de erosión", "Material", "float", .25, H(
        "Dureza del borde que deja la erosión.",
        "Cambia entre un corte nítido estilo anime y una disolución suave.",
        "Solo tiene efecto si «Erosión» es mayor que 0.",
        "Bordes difusos y realistas.",
        "Bordes duros, estilo caricatura.",
        0, "No tiene coste.",
        "Estilo anime: 0.03. Estilo realista: 0.3 o más."),
        .02, 1, samples=(.02, .8)),
    Prop("distortion", "UV Distortion", "Distorsión", "Material", "float", 0.0, H(
        "Deforma la textura con un ruido en movimiento.",
        "Añade ondulación interna sin necesitar texturas nuevas.",
        "Columnas de fuego, portales, energía y agua.",
        "Más ondulación; en exceso la forma se pierde.",
        "La textura se ve tal cual es.",
        1, "Una lectura de textura extra por píxel.",
        "Combínala con «Desplazamiento vertical» en un Cilindro para lograr una columna de fuego."),
        0, 1, samples=(0, .7)),
    Prop("scroll_x", "Scroll X", "Desplazamiento horizontal", "Material", "float", 0.0, H(
        "Mueve la textura de lado, en repeticiones por segundo.",
        "En Cilindro y Esfera hace que la textura gire alrededor.",
        "Tornados, escudos y anillos de energía. Funciona mejor con texturas repetibles (haz, energía, viento, panel hexagonal…).",
        "Se desplaza más rápido.",
        "Más lento; en negativo cambia de sentido.",
        0, "No tiene coste.",
        "En carteles con textura normal déjalo en 0, o verás cortes en los bordes."),
        -10, 10, 2, samples=(0, 1)),
    Prop("scroll_y", "Scroll Y", "Desplazamiento vertical", "Material", "float", 0.0, H(
        "Mueve la textura hacia arriba, en repeticiones por segundo.",
        "Crea flujo continuo aunque la geometría esté quieta.",
        "Columnas de luz, haces, propulsores, cascadas y hologramas.",
        "Fluye hacia arriba más rápido.",
        "Más lento; en negativo fluye hacia abajo.",
        0, "No tiene coste: consigue mucho movimiento con una sola partícula.",
        "Para un láser con fuerza usa valores altos, entre 2 y 5."),
        -10, 10, 2, samples=(0, 2)),
    Prop("tile_x", "Tiling X", "Repetición horizontal", "Material", "float", 1.0, H(
        "Cuántas veces se repite la textura a lo ancho.",
        "Cambia la escala del dibujo sobre la geometría.",
        "Para ajustar hexágonos en escudos o rayos en columnas. Usa números enteros en Cilindro y Esfera para que no se vea la costura.",
        "Dibujo más pequeño y repetido.",
        "Dibujo más grande.",
        0, "No tiene coste.",
        "En una esfera usa el doble de repetición horizontal que vertical para que el dibujo no se deforme."),
        .1, 20, 1, curve=2, samples=(1, 6)),
    Prop("tile_y", "Tiling Y", "Repetición vertical", "Material", "float", 1.0, H(
        "Cuántas veces se repite la textura a lo alto.",
        "Cambia la escala vertical del dibujo.",
        "Con «Cilindro», «Esfera» y «Estela».",
        "Dibujo más comprimido.",
        "Dibujo más alargado: aspecto de velocidad.",
        0, "No tiene coste.",
        "En haces y columnas usa valores bajos (0.3–0.6) para trazos largos y elegantes."),
        .1, 20, 1, curve=2, samples=(.4, 6)),
    Prop("fresnel", "Fresnel", "Brillo de borde", "Material", "float", 0.0, H(
        "Resalta u oculta el contorno de las geometrías 3D según el ángulo de la cámara.",
        "En positivo se ven los bordes; en negativo se ve el centro y el contorno se difumina.",
        "Positivo (0.8–1) en escudos y burbujas; negativo (-0.6 a -1) en columnas de luz y fuego. Solo afecta a Esfera y Cilindro.",
        "Borde brillante y centro transparente.",
        "Centro visible y bordes suaves.",
        0, "No tiene coste apreciable.",
        "Si un cilindro se ve como un tubo de cristal, usa un valor negativo."),
        -1, 1, samples=(-1, 1)),
    Prop("soft_ends", "Soft Ends", "Extremos suaves", "Material", "float", 0.0, H(
        "Difumina la parte de arriba y de abajo de Cilindros y Esferas.",
        "Oculta el corte de la geometría.",
        "Columnas, auras y tornados.",
        "El efecto se funde con el aire.",
        "Bordes superior e inferior nítidos.",
        0, "No tiene coste.",
        "En columnas de energía usa 0.6–1. En cúpulas de escudo, 0."),
        0, 1, samples=(0, 1)),
    Prop("flipbook", "Flipbook Cycles", "Ciclos de animación", "Material", "float", 1.0, H(
        "Cuántas veces se reproduce la animación de una textura animada durante la vida de la partícula.",
        "Con 0, cada partícula muestra un cuadro fijo elegido al azar.",
        "1 para fuego, humo y explosiones; 0 para rocas, runas y nubes; 2 o más para rayos que cambian sin parar.",
        "Animación más rápida.",
        "Animación más lenta; con 0 queda fija, pero variada.",
        0, "No tiene coste.",
        "Solo afecta a las texturas animadas; el resto la ignora."),
        0, 20, 1, curve=2, samples=(0, 3)),
]

PROPS = {p.key: p for p in _P}
KEYS = tuple(PROPS)
BY_GROUP = {g: [p for p in _P if p.group == g] for g in GROUPS}

DURATION = Prop("duration", "Cycle Duration", "Duración del ciclo", "Emisión", "float", 3.0, H(
    "Tiempo que dura una pasada completa del efecto antes de repetirse en la vista previa.",
    "Da aire entre repeticiones y establece el tiempo total de las capas en modo Ráfaga.",
    "Ajústala a la capa más larga: retraso + duración × 2 si la explosividad es baja, o retraso + duración si es 1.",
    "Más pausa entre repeticiones.",
    "Repeticiones más seguidas; si es muy corta, corta las partículas que aún viven.",
    0, "No tiene coste. En el juego, un ciclo corto con repetición mantiene el efecto siempre activo.",
    "Un impacto completo rara vez necesita más de 1.5 s."), .1, 60, 2, "s", True, 3, samples=(1, 6))

# ----------------------------------------------------------------- combos
HIT_PROPS = {p.key: p for p in (
    Prop("time", "Hit Time", "Momento del golpe", "Combo", "float", 0.0, H(
        "Instante en que este golpe hace contacto.",
        "Mueve a la vez todas las capas del golpe y define el ritmo del combo.",
        "Para acercar o separar golpes hasta que el combo tenga cadencia.",
        "El golpe llega más tarde: crea expectación.",
        "Se junta con el anterior: ráfaga.",
        0, "No tiene coste, aunque muchos golpes muy juntos se dibujan a la vez.",
        "No los repartas por igual: acelera en el centro y deja una pausa antes del remate."),
        0, 60, 2, "s", True, 3, samples=(0, 1)),
    Prop("shake", "Camera Shake", "Sacudida de cámara", "Combo", "float", .2, H(
        "Fuerza con la que tiembla la cámara al impactar.",
        "Transmite el peso del golpe al jugador.",
        "Suave en golpes normales y fuerte solo en los remates.",
        "Impacto brutal; en exceso marea y oculta la acción.",
        "Golpe ligero y limpio.",
        0, "No tiene coste. Accesibilidad: ofrece siempre una opción para desactivarla en tu juego.",
        "Golpe ligero 0.1, medio 0.3 y remate 0.7–1."),
        0, 1, basic=True, samples=(0, 1)),
    Prop("stop", "Hit Stop", "Pausa de impacto", "Combo", "float", .05, H(
        "Congela la acción un instante justo al golpear.",
        "Da tiempo a que el ojo registre el contacto: el golpe parece más pesado.",
        "En casi todos los golpes cuerpo a cuerpo. No en proyectiles automáticos ni golpes continuos.",
        "Golpe demoledor; por encima de 0.33 s parece que el juego se cuelga.",
        "Golpe ágil; con 0 la espada parece no tocar nada.",
        0, "No tiene coste.",
        "A 60 fotogramas por segundo: ligero 0.03–0.06 s, medio 0.08–0.13 s y remate 0.13–0.33 s. Ajústalo a ojo."),
        0, .6, 2, "s", True, 2, samples=(0, .3)),
    Prop("flash", "Impact Frame", "Fotograma de impacto", "Combo", "float", 0.0, H(
        "Convierte la imagen en alto contraste durante unas centésimas al golpear.",
        "Imita los fotogramas en blanco y negro de la animación japonesa.",
        "Solo en remates y técnicas definitivas: una vez por combo como mucho.",
        "Fotograma muy marcado, casi en blanco y negro.",
        "Impacto sin alterar la imagen.",
        0, "Coste mínimo. Accesibilidad: es un destello a pantalla completa. Limítalo a uno por segundo y ofrece una opción para quitarlo.",
        "Úsalo junto a una pausa de impacto de 0.12 s o más, para que dé tiempo a verlo."),
        0, 1, basic=True, samples=(0, 1)),
    Prop("scale", "Hit Scale", "Escala del golpe", "Combo", "float", 1.0, H(
        "Multiplica el tamaño del prefab al insertarlo.",
        "Hace que el mismo prefab sirva para un golpe menor o para un remate.",
        "Para adaptar un efecto grande a un combo rápido, o al revés.",
        "Golpe más grande y dominante.",
        "Golpe discreto.",
        2, "El doble de escala pinta unas 4 veces más píxeles.",
        "Haz crecer un poco cada golpe (1, 1.1, 1.25…): el jugador siente que el combo va a más."),
        .1, 10, 2, "×", True, 2, samples=(.5, 2)),
    Prop("hue", "Hue Shift", "Giro de tono", "Combo", "float", 0.0, H(
        "Cambia el color del prefab al insertarlo.",
        "Adapta el golpe a la paleta del combo.",
        "Para mezclar prefabs de elementos distintos sin que desentonen.",
        "Avanza por el círculo de color.",
        "Retrocede por el círculo de color.",
        0, "No tiene coste.",
        "Un combo se lee mejor con un solo color y el remate en otro."),
        -180, 180, 0, "°", samples=(-120, 120)),
)}
