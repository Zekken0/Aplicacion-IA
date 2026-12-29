"""Biblioteca de materiales: textura + mezcla + color + comportamiento."""
from .properties import PROPS

GROUPS = ["Luz y energía", "Fuego y humo", "Agua y hielo", "Electricidad", "Naturaleza y tierra",
          "Magia y símbolos", "Impacto", "Ciencia ficción",
          "Espada y combate", "Terreno", "Realistas", "Estilos de juegos", "Portales", "Sol, tinta y cristal", "Láseres, tornados y campos"]

# Propiedades que un material puede guardar y sobrescribir.
KEYS = ("texture", "blend", "emission_power", "core", "erosion", "erosion_soft", "distortion", "scroll_x", "scroll_y",
        "tile_x", "tile_y", "fresnel", "soft_ends", "flipbook", "color", "color_mid", "color_end", "opacity", "flicker", "heat", "surface", "toon", "world", "world_yaw", "dispersion", "gradient", "mask")
# Al aplicar un material se parte de estos valores, para no heredar restos del anterior.
BASE = {k: PROPS[k].default for k in KEYS}


def tint(start, mid, amount=.4):
    """Tiñe el blanco puro hacia el color medio: brilla igual, pero conserva el tono."""
    if start != "#ffffff" or mid == "#ffffff":
        return start
    m = [int(mid[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(255 + (v - 255) * amount):02x}" for v in m)


def M(name, group, texture, colors, use, desc, **v):
    a, b, c = colors
    a = tint(a, b)
    return dict(name=name, group=group, use=use, description=desc,
                values=dict(texture=texture, color=a, color_mid=b, color_end=c, **v))


ALL = [
    # ----------------------------------------------------- Luz y energía
    M("Resplandor cálido", 0, "resplandor", ("#fff0c4", "#ffa640", "#ff5a14"), "Halo de fogatas, antorchas y lámparas.", "Luz difusa sin bordes.", emission_power=1.4, opacity=.7),
    M("Resplandor frío", 0, "resplandor", ("#e6fbff", "#58c8ff", "#2255ff"), "Halo de magia, hielo o tecnología.", "Luz difusa sin bordes.", emission_power=1.4, opacity=.7),
    M("Punto de luz", 0, "punto", ("#fffbe8", "#ffd27a", "#ff9a3c"), "Motas, luciérnagas y brasas.", "Núcleo nítido con halo.", emission_power=2.5, core=.6),
    M("Chispa incandescente", 0, "chispa", ("#fff6d8", "#ffb84a", "#ff5a14"), "Chispas de metal. Úsalo con geometría «Estirada».", "Trazo fino con centro caliente.", emission_power=4, core=.8),
    M("Estrella brillante", 0, "estrella", ("#ffffff", "#ffe9a8", "#ffb347"), "Brillos de recompensa y curación.", "Destello de cuatro puntas.", emission_power=3, core=.7),
    M("Lente cinematográfica", 0, "lente", ("#ffffff", "#9fd8ff", "#3f7dff"), "Destello de disparos y láseres.", "Línea horizontal de lente anamórfica.", emission_power=4, core=.8),
    M("Rayos de sol", 0, "rayo_luz", ("#fff6d6", "#ffe39a", "#ffc860"), "Luz entre los árboles o por una ventana.", "Haz que se abre y se difumina.", opacity=.3),
    M("Columna de luz", 0, "haz", ("#ffffff", "#ffe9a0", "#ffb84a"), "Subir de nivel o puntos de control. Úsalo en «Cilindro».", "Vetas verticales que fluyen hacia arriba.", emission_power=2, scroll_y=.6, tile_x=2, tile_y=.4, fresnel=-.5, soft_ends=.9),
    M("Energía pura", 0, "energia", ("#ffffff", "#7fe0ff", "#3a6bff"), "Esferas y campos de fuerza.", "Red de filamentos luminosos.", emission_power=2.5, core=.6, scroll_y=.2, tile_x=2, distortion=.3),
    # ----------------------------------------------------- Fuego y humo
    M("Fuego realista", 1, "fuego", ("#ffe9a0", "#ff8a24", "#b81f05"), "Fogatas, antorchas e incendios.", "Lenguas animadas de 16 cuadros.", blend="Suave", emission_power=2.2, core=.5),
    M("Fuego azul", 1, "fuego", ("#e4fbff", "#3fa8ff", "#1b2bd8"), "Fuego mágico, gas o espectros.", "Igual que el fuego realista, en frío.", emission_power=2.2, core=.6),
    M("Fuego verde", 1, "fuego", ("#f3ffd0", "#5dff5a", "#0b8a3c"), "Brujería, veneno y maldiciones.", "Llama venenosa.", emission_power=2, core=.5),
    M("Fuego oscuro", 1, "fuego", ("#ffc0f4", "#b02cff", "#2a0563"), "Magia prohibida y jefes finales.", "Llama violeta profunda.", emission_power=2.2, core=.45),
    M("Llamas en columna", 1, "llamas", ("#fff0b0", "#ff7a1c", "#a01a04"), "Pilares y tornados de fuego. Úsalo en «Cilindro».", "Fuego repetible que sube sin parar.", emission_power=2.4, core=.5, scroll_y=1.1, tile_x=2, tile_y=.8, distortion=.5, fresnel=-.6, soft_ends=1, blend="Suave"),
    M("Explosión de fuego", 1, "explosion", ("#ffb050", "#ff6a1c", "#6a200a"), "Bola de fuego que se convierte en humo.", "Animación completa de 16 cuadros.", blend="Suave", emission_power=3.2, core=.3),
    M("Humo gris", 1, "humo", ("#8b8f96", "#6d7178", "#4a4d52"), "Fogatas, motores y restos.", "Humo suave con volumen.", blend="Alfa", opacity=.35),
    M("Humo negro", 1, "humo", ("#3a3634", "#24211f", "#141210"), "Incendios, aceite y explosiones.", "Humo denso y oscuro.", blend="Alfa", opacity=.6),
    M("Humo tóxico", 1, "humo", ("#c8ff6a", "#6fc832", "#2c5a14"), "Veneno, pantanos y alquimia.", "Nube verde.", blend="Alfa", opacity=.45, emission_power=1.1),
    M("Humo mágico", 1, "humo", ("#e7c4ff", "#9a5cff", "#3a1a8a"), "Invocaciones y teletransportes.", "Humo que brilla.", emission_power=1.3, opacity=.4),
    M("Ceniza", 1, "roca", ("#5a5550", "#3d3936", "#262321"), "Restos que flotan tras un incendio.", "Fragmentos oscuros.", blend="Alfa", flipbook=0, opacity=.9),
    # ------------------------------------------------------ Agua y hielo
    M("Gota de agua", 2, "gota", ("#e6f8ff", "#8fd4ff", "#4aa3e0"), "Salpicaduras y fuentes. Úsalo «Estirada».", "Gota con brillo.", blend="Alfa", opacity=.85, emission_power=1.2),
    M("Burbuja", 2, "burbuja", ("#ffffff", "#b8ecff", "#7fd0ff"), "Mundo submarino y pociones.", "Esfera transparente con reflejo.", emission_power=1.1, opacity=.8),
    M("Salpicadura", 2, "salpicadura", ("#f2fcff", "#a6dcff", "#5aaee6"), "Impactos contra el agua.", "Mancha líquida que se rompe.", blend="Alfa", erosion=.8, erosion_soft=.08, opacity=.85),
    M("Agua ondulante", 2, "causticas", ("#ffffff", "#6fd0ff", "#1f7de0"), "Superficies, escudos y esferas de agua.", "Reflejos cáusticos en movimiento.", emission_power=1.5, scroll_y=.15, tile_x=2, distortion=.5),
    M("Copo de nieve", 2, "copo", ("#ffffff", "#d6f2ff", "#a6dcff"), "Nevadas y golpes de hielo.", "Cristal hexagonal.", emission_power=1.4),
    M("Fragmento de hielo", 2, "cristal", ("#f4fdff", "#9be4ff", "#4aa8f0"), "Explosiones y púas de hielo.", "Esquirla tallada.", blend="Alfa", flipbook=0, emission_power=1.25),
    M("Niebla helada", 2, "humo", ("#f0fbff", "#bfe6ff", "#8cc4ee"), "Suelo congelado y aliento frío.", "Vapor muy tenue.", blend="Alfa", opacity=.22, emission_power=1.1),
    # ------------------------------------------------------ Electricidad
    M("Rayo celeste", 3, "rayo", ("#ffffff", "#8fdcff", "#3f7dff"), "Relámpagos y torres eléctricas.", "Rayos que cambian de forma sin parar.", emission_power=5, core=.9, flipbook=3, flicker=.5),
    M("Rayo dorado", 3, "rayo", ("#ffffff", "#ffe25a", "#ff9a14"), "Trueno divino.", "Rayo cálido.", emission_power=5, core=.9, flipbook=3, flicker=.5),
    M("Rayo violeta", 3, "rayo", ("#ffffff", "#d08cff", "#7a2cff"), "Magia oscura y tormentas mágicas.", "Rayo violeta.", emission_power=5, core=.8, flipbook=3, flicker=.5),
    M("Arcos eléctricos", 3, "arcos", ("#ffffff", "#8fdcff", "#3f7dff"), "Objetos electrificados y cortocircuitos.", "Descargas que nacen del centro.", emission_power=4, core=.8, flipbook=2, flicker=.4),
    # ------------------------------------------------ Naturaleza y tierra
    M("Hoja verde", 4, "hoja", ("#9fdb5a", "#5fa832", "#3d7a24"), "Bosques y magia de la naturaleza.", "Hoja con nervadura.", blend="Alfa"),
    M("Hoja de otoño", 4, "hoja", ("#ffc04a", "#e0702a", "#9a3a18"), "Viento otoñal.", "Hoja seca.", blend="Alfa"),
    M("Pétalo de cerezo", 4, "petalo", ("#ffe6f0", "#ffb3d0", "#f58ab4"), "Escenas tranquilas y ataques elegantes.", "Pétalo rosado.", blend="Alfa"),
    M("Pluma blanca", 4, "pluma", ("#ffffff", "#f2f0ea", "#d8d4cc"), "Ángeles, aves y saltos dobles.", "Pluma suave.", blend="Alfa"),
    M("Roca", 4, "roca", ("#a08a70", "#7d6a54", "#5a4b3a"), "Escombros y magia de tierra.", "16 piedras talladas distintas.", blend="Alfa", flipbook=0),
    M("Polvo de tierra", 4, "humo", ("#d8bf9a", "#b09875", "#85735a"), "Pisadas, aterrizajes y derrapes.", "Polvo suave con volumen.", blend="Alfa", opacity=.6),
    M("Nube de caricatura", 4, "nube", ("#ffffff", "#ece8e0", "#c8c4bc"), "Saltos y desapariciones de estilo cartoon.", "Nubecilla redonda que se rompe.", blend="Alfa", flipbook=0, erosion=.9, erosion_soft=.05),
    M("Polvo en el aire", 4, "polvo", ("#e0d2b4", "#c0ae8c", "#94866a"), "Tormentas de arena y ambiente.", "Velo granulado.", blend="Alfa", flipbook=0, opacity=.35),
    M("Ráfaga de viento", 4, "viento", ("#ffffff", "#dff4ee", "#a8d8cc"), "Tornados y corrientes. Úsalo en «Cilindro».", "Trazos horizontales que se desplazan.", scroll_x=1.2, tile_x=1, tile_y=1, opacity=.6, soft_ends=.8),
    # -------------------------------------------------- Magia y símbolos
    M("Círculo mágico", 5, "circulo_magico", ("#ffffff", "#b98cff", "#6a35ff"), "Invocaciones y zonas de hechizo. Úsalo en «Suelo».", "Sello con runas y estrella.", emission_power=2.4, core=.3),
    M("Sello arcano", 5, "sello_arcano", ("#ffffff", "#ffd47a", "#ff9a2a"), "Segundo anillo del círculo mágico.", "Reloj arcano de ocho puntas.", emission_power=2.2, core=.3),
    M("Runas flotantes", 5, "runas", ("#ffffff", "#c79cff", "#7a45ff"), "Auras y portales.", "16 símbolos distintos.", emission_power=2.5, flipbook=0),
    M("Vórtice", 5, "espiral", ("#ffffff", "#a56bff", "#3a14b8"), "Centro de portales y agujeros negros.", "Espiral de tres brazos.", emission_power=1.8, core=.4, distortion=.15),
    M("Polvo de hadas", 5, "estrella", ("#ffffff", "#ffd9f4", "#c79cff"), "Curaciones y objetos encantados.", "Brillo titilante.", emission_power=2.6, flicker=.8),
    # ----------------------------------------------------------- Impacto
    M("Destello de golpe", 6, "destello", ("#ffffff", "#ffe6a0", "#ff9a3c"), "Primer instante de cualquier impacto.", "Explosión de rayos de luz.", emission_power=5, core=.8),
    M("Onda de choque", 6, "onda", ("#ffffff", "#ffd9a0", "#ff9a4a"), "Expansión de explosiones y aterrizajes.", "Frente nítido con estela interior.", emission_power=2, erosion=.7, erosion_soft=.2),
    M("Anillo limpio", 6, "anillo", ("#ffffff", "#a6e4ff", "#4a9cff"), "Pulsos, radares y golpes estilizados.", "Círculo fino.", emission_power=2.4),
    M("Corte de espada", 6, "corte", ("#ffffff", "#bfe8ff", "#4a9cff"), "Ataques cuerpo a cuerpo.", "Media luna que se deshace.", emission_power=3, core=.6, erosion=.9, erosion_soft=.15),
    M("Grietas de lava", 6, "grieta", ("#fff0b0", "#ff7a1c", "#8a1604"), "Golpes contra el suelo.", "Fisuras incandescentes.", emission_power=3, core=.5),
    # --------------------------------------------------- Ciencia ficción
    M("Escudo hexagonal", 7, "panel_hex", ("#c8fbff", "#42d9ff", "#1f7dff"), "Barreras de energía. Úsalo en «Esfera».", "Panal con borde brillante.", emission_power=1.8, tile_x=6, tile_y=3, fresnel=.8),
    M("Holograma", 7, "holograma", ("#d6fff8", "#3fffd8", "#1fa8c8"), "Proyecciones e interfaces.", "Líneas de barrido.", emission_power=1.3, scroll_y=.4, flicker=.35, opacity=.6),
    M("Rejilla digital", 7, "rejilla", ("#d6fbff", "#3fc8ff", "#1f5aff"), "Escaneos y realidad virtual.", "Malla técnica.", emission_power=1.8),
    M("Hexágono", 7, "hexagono", ("#ffffff", "#5fe0ff", "#2f7dff"), "Fragmentos de escudo e interfaz.", "Marco hexagonal.", emission_power=2.2),
    M("Bits digitales", 7, "digital", ("#ffffff", "#5affc8", "#14a88a"), "Teletransporte, pirateo y fallos.", "Bloques pixelados.", emission_power=2.2, flipbook=0, flicker=.5),
    M("Haz de láser", 7, "haz", ("#ffffff", "#ff5a6a", "#ff1430"), "Armas de energía. Úsalo en «Cilindro».", "Haz veloz de centro blanco.", emission_power=4, core=.9, scroll_y=4, tile_x=1, tile_y=.4, fresnel=-1),
    M("Llama de propulsor", 7, "haz", ("#ffffff", "#5ab4ff", "#3a35ff"), "Naves y mochilas propulsoras. Úsalo en «Cilindro».", "Chorro azul muy rápido.", emission_power=3.5, core=.8, scroll_y=3, tile_x=1, tile_y=.4, fresnel=-.9, soft_ends=1),
    # -------------------------------------------------- Espada y combate
    M("Filo celeste", 8, "filo", ("#ffffff", "#4ac8ff", "#1f4aff"), "Técnicas de una mano. Úsalo en «Arco».", "Tajo con vetas y borde brillante.", emission_power=2.6, core=.5, erosion=.9, erosion_soft=.2),
    M("Filo carmesí", 8, "filo", ("#ffffff", "#ff3a4a", "#8a0420"), "Técnicas pesadas y críticos. Úsalo en «Arco».", "Tajo rojo intenso.", emission_power=2.8, core=.5, erosion=.9, erosion_soft=.2),
    M("Filo esmeralda", 8, "filo", ("#ffffff", "#5affa0", "#0b9a5a"), "Embestidas y armas ágiles. Úsalo en «Arco».", "Tajo verde.", emission_power=2.4, core=.45, erosion=.9, erosion_soft=.2),
    M("Filo violeta", 8, "filo", ("#ffffff", "#b46aff", "#4a14d0"), "Estoques y técnicas definitivas. Úsalo en «Arco».", "Tajo violeta.", emission_power=2.6, core=.5, erosion=.9, erosion_soft=.2),
    M("Filo dorado", 8, "filo", ("#ffffff", "#ffc84a", "#e0700a"), "Espadas sagradas y mandobles. Úsalo en «Arco».", "Tajo cálido.", emission_power=2.5, core=.5, erosion=.9, erosion_soft=.2),
    M("Filo sombrío", 8, "filo", ("#5a3a8a", "#1c0f33", "#05020c"), "Armas malditas. Ponlo bajo un filo de color.", "Tajo oscuro que tapa el fondo.", blend="Alfa", erosion=.9, erosion_soft=.15, opacity=.9),
    M("Estocada de luz", 8, "estocada", ("#ffffff", "#8fd8ff", "#2f6aff"), "Estocadas y lanzas. Úsalo con «Estirada».", "Punta afilada con estrías.", emission_power=3, core=.7),
    M("Polígono roto", 8, "poligono", ("#ffffff", "#6ad8ff", "#2a6aff"), "Enemigos que se deshacen en cristales de datos.", "16 fragmentos de vidrio digital.", emission_power=1.8, flipbook=0),
    # ----------------------------------------------------------- Terreno
    M("Tierra quebrada", 9, "grieta", ("#6b5a48", "#2a1c10", "#120b06"), "Cráteres naturales. Úsalo en «Terreno».", "El color inicial es la tierra; el medio y el final, sus fisuras.", blend="Alfa", emission_power=.6, surface="Tierra"),
    M("Magma", 9, "grieta", ("#3a2a24", "#ff7a1c", "#7a1404"), "Cráteres ardientes. Úsalo en «Terreno».", "Roca oscura con fisuras que se enfrían.", blend="Alfa", emission_power=4, surface="Roca oscura"),
    M("Suelo arcano", 9, "energia", ("#2a2440", "#a56bff", "#2a14a0"), "Cráteres mágicos. Úsalo en «Terreno».", "Roca oscura con vetas de energía.", blend="Alfa", emission_power=3),
    M("Fisura ardiente", 9, "fisura", ("#fff0b0", "#ff7a1c", "#6a1004"), "Grietas que avanzan en línea. Úsalo en «Suelo».", "Corte recto con ramas.", emission_power=3, core=.5),
    M("Bloque de roca", 9, "roca", ("#8a7a66", "#80705c", "#6e6050"), "Escombros con volumen. Úsalo en «Bloque».", "Piedra con luz y sombra.", blend="Alfa", surface="Roca"),
    M("Bloque de hielo", 9, "roca", ("#c8f0ff", "#9adcff", "#6ab8f0"), "Púas y pilares helados. Úsalo en «Bloque».", "Hielo claro y facetado.", blend="Alfa", emission_power=1.35, surface="Hielo"),
    M("Bloque incandescente", 9, "roca", ("#ffb04a", "#c8401a", "#3a2420"), "Restos de meteorito. Úsalo en «Bloque».", "Roca al rojo que se enfría.", blend="Alfa", emission_power=1.8, surface="Lava"),
    # --------------------------------------------------------- Realistas
    M("Explosión cinematográfica", 10, "explosion_real", ("#fffefa", "#fffefa", "#fffefa"), "Explosiones principales. Con 1–4 partículas basta.", "Simulación de 25 cuadros: fuego que se vuelve humo.", blend="Alfa", emission_power=2.2),
    M("Explosión sucia", 10, "explosion_sucia", ("#fffefa", "#fffefa", "#fffefa"), "Combustible, bombas y vehículos.", "Mucho humo negro con fuego interior.", blend="Alfa", emission_power=2),
    M("Humo de explosión", 10, "humo_explosion", ("#d8d4ce", "#a8a49e", "#77736e"), "Derrumbes y restos de explosión.", "Humo denso que se expande. Admite cualquier tinte.", blend="Alfa", opacity=.9),
    M("Bola de fuego real", 10, "bola_fuego", ("#fff4c0", "#ff8a1c", "#7a1204"), "Hechizos de fuego y proyectiles.", "64 cuadros de fuego que hierve.", blend="Alfa", emission_power=1.25, heat=1),
    M("Llama grande", 10, "llama_grande", ("#fff4c0", "#ff8a1c", "#7a1204"), "Hogueras, incendios y lanzallamas. Usa proporción 2.", "64 cuadros de llama alta.", blend="Suave", emission_power=2.2, heat=1),
    M("Llama viva", 10, "llama_real", ("#fff4c0", "#ff8a1c", "#7a1204"), "Antorchas, velas y objetos en llamas. Usa proporción 2.", "60 cuadros de llama fina.", blend="Suave", emission_power=2.2, heat=1),
    M("Llama desgarrada", 10, "llama_hueca", ("#fff4c0", "#ff8a1c", "#7a1204"), "Bordes de incendios y auras. Usa proporción 1.6.", "80 cuadros de llama hueca y rota.", emission_power=1.8, heat=1),
    M("Fuego espectral", 10, "llama_real", ("#f0ffff", "#3fb8ff", "#1a1aa8"), "Fantasmas y magia fría. Usa proporción 2.", "Llama real con paleta azul.", emission_power=2.2, heat=1),
    M("Fuego maldito", 10, "llama_grande", ("#f4ffd0", "#4aff5a", "#0a4a2a"), "Veneno, brujería y no muertos. Usa proporción 2.", "Llama real con paleta verde.", emission_power=2, heat=1),
    M("Nebulosa", 10, "nebulosa", ("#ffe8ff", "#c04aff", "#2a0a8a"), "Portales, magia cósmica y orbes.", "Gas filamentoso en movimiento.", emission_power=1.6, heat=1),
    M("Nube densa", 10, "nube_real", ("#f4f4f2", "#d4d4d0", "#aaaaa6"), "Polvo, vapor y nieve.", "Volumen redondo con luz real.", blend="Alfa", opacity=.7),
    M("Columna de humo", 10, "humo_columna", ("#b8bac0", "#93969c", "#6f7278"), "Chimeneas y fogatas. Usa proporción 2.", "Humo que sube, 64 cuadros.", blend="Alfa", opacity=.7),
    M("Humo de vela", 10, "humo_vela", ("#d8dce4", "#b0b6c0", "#8a909a"), "Incienso, velas y cañones de arma. Usa proporción 2.5.", "Hilo de humo delicado.", blend="Alfa", opacity=.8),
    M("Humo vaporoso", 10, "humo_fino", ("#c4c8ce", "#9ca0a8", "#74787f"), "Niebla, vapor y ambiente.", "Humo ligero de 64 cuadros.", blend="Alfa", opacity=.55),
    M("Jirones de humo", 10, "jirones", ("#d4d8de", "#a8acb4", "#7c8088"), "Finales de efecto y magia.", "Humo que se deshilacha.", blend="Alfa", opacity=.6),
    M("Tierra suelta", 10, "tierra_suelta", ("#8a6e4e", "#6e5640", "#4e3e30"), "Impactos de bala y pisadas.", "Terrones y grava.", blend="Alfa", flipbook=0),
    M("Descarga ramificada", 10, "chispazos", ("#ffffff", "#8fd8ff", "#3a6aff"), "Objetos electrificados y orbes.", "Cuatro redes de rayos.", emission_power=3.5, core=.6, flipbook=2, flicker=.4),
    M("Relámpago grueso", 10, "rayo_grueso", ("#ffffff", "#a8d8ff", "#4a7aff"), "Tormentas y castigo divino. Usa proporción 4.", "Haces de rayos trenzados.", emission_power=4, core=.7, flipbook=3, flicker=.4),
    M("Haz eléctrico", 10, "haz_electrico", ("#ffffff", "#8fd8ff", "#3a5aff"), "Cadenas eléctricas y armas. Úsalo en «Estela».", "Corriente continua repetible.", emission_power=3.5, core=.6),
    M("Fogonazo", 10, "fogonazo", ("#fff8e0", "#ffc060", "#ff7a1c"), "Cañones, géiseres y chorros. Usa «Estirada».", "Chorro con base que salpica.", emission_power=3.5, core=.7),
    M("Quemadura", 10, "quemadura", ("#1c1512", "#14100e", "#0e0b0a"), "Marca en el suelo tras una explosión. Úsalo en «Suelo».", "Mancha radial oscura.", blend="Alfa", opacity=.85),
    M("Sello floral", 10, "sello_flor", ("#ffffff", "#8affc8", "#1fb87a"), "Magia de la vida. Úsalo en «Suelo».", "Círculo rúnico con la flor de la vida.", emission_power=2.2, core=.3),
    M("Sello lunar", 10, "sello_luna", ("#ffffff", "#b8c8ff", "#4a5aff"), "Magia lunar y del tiempo. Úsalo en «Suelo».", "Círculo rúnico de lunas crecientes.", emission_power=2.2, core=.3),
    M("Sello de ocho puntas", 10, "sello_octogono", ("#ffffff", "#ff8a6a", "#d01a2a"), "Invocaciones y magia de sangre. Úsalo en «Suelo».", "Círculo rúnico con estrella.", emission_power=2.2, core=.3),
    M("Hoja natural", 10, "hojas_reales", ("#ffffff", "#ffffff", "#e8e0c0"), "Bosques realistas.", "Ocho hojas fotografiadas.", blend="Alfa", flipbook=0),
    M("Zarpazo", 10, "aranazo", ("#ffffff", "#ff5a4a", "#8a0a14"), "Bestias, garras y heridas.", "Tres marcas paralelas.", emission_power=3, core=.6, erosion=.8, erosion_soft=.15),
    M("Corazón", 10, "corazon", ("#ffe0ec", "#ff6aa0", "#e02a6a"), "Afecto, curas y mascotas.", "Símbolo limpio.", emission_power=1.6),
    # -------------------------------------------------- Estilos de juegos
    M("Fuego anime", 11, "llama_grande", ("#fff6c8", "#ff9a2a", "#e0301a"), "Juegos de estilo anime. Usa proporción 2.", "Llama en tres bandas de color planas.", blend="Alfa", emission_power=1.35, heat=1, toon=1),
    M("Bola de fuego anime", 11, "bola_fuego", ("#fff6c8", "#ff9a2a", "#e0301a"), "Hechizos y explosiones estilizadas.", "Fuego hirviente recortado.", blend="Alfa", emission_power=1.3, heat=1, toon=1),
    M("Humo anime", 11, "nube_real", ("#ffffff", "#c8d4e4", "#8a9ab4"), "Polvo y explosiones de dibujos.", "Nube en dos tonos.", blend="Alfa", heat=1, toon=1),
    M("Viento anime", 11, "viento", ("#ffffff", "#7affd0", "#1fb89a"), "Remolinos y tajos de aire. Úsalo en «Cilindro».", "Trazos nítidos que giran.", blend="Suave", scroll_x=1.2, soft_ends=.7, toon=1, emission_power=1.4),
    M("Ola japonesa", 11, "ola", ("#ffffff", "#5ab0e8", "#1a3a8a"), "Técnicas de agua. Úsalo en «Arco».", "Franjas y espuma de grabado japonés.", blend="Alfa", heat=1, erosion=.7, erosion_soft=.05, emission_power=1.15),
    M("Pincelada", 11, "pincel", ("#101014", "#0a0a0e", "#050508"), "Tajos y caligrafía. Úsalo en «Cartel».", "Trazo de tinta seca.", blend="Alfa", flipbook=0, erosion=.8, erosion_soft=.1),
    M("Mancha de tinta", 11, "tinta", ("#101014", "#0a0a0e", "#050508"), "Golpes de estilo sumi-e. Tíñelo de rojo para sangre estilizada.", "Salpicadura densa.", blend="Alfa", flipbook=0, erosion=.8, erosion_soft=.08),
    M("Mariposa de luz", 11, "mariposa", ("#fff0f0", "#ff5a4a", "#a01028"), "Magia delicada y almas.", "Aletea en cuatro cuadros.", emission_power=2.4, core=.4, flipbook=6),
    M("Llama negra", 11, "llama_grande", ("#040206", "#1c0a16", "#ff4a2a"), "Fuego maldito de jefes. Usa proporción 2.", "Cuerpo negro con borde encendido.", blend="Alfa", heat=1, emission_power=1.3),
    M("Espacio roto", 11, "vidrio_roto", ("#ffffff", "#8ab8ff", "#3a4aff"), "Cortes dimensionales y barreras que se rompen.", "Grietas de cristal.", emission_power=2.4, core=.5),
    M("Onda de refracción", 11, "anillo", ("#ffffff", "#ffffff", "#ffffff"), "Ondas de choque que doblan el aire.", "No pinta: deforma el fondo.", blend="Refracción", emission_power=1.6),
    M("Lente de refracción", 11, "resplandor", ("#ffffff", "#ffffff", "#ffffff"), "Calor, gravedad y burbujas de tiempo.", "Curva suavemente el fondo.", blend="Refracción", emission_power=1.6, distortion=.3),
    M("Disco de acreción", 11, "acrecion", ("#fffaf0", "#ffb05a", "#b02a0a"), "Agujeros negros y portales oscuros. Úsalo en «Suelo».", "Anillo de materia en rotación.", emission_power=2.4, core=.4),
    M("Cruz de luz", 11, "cruz_luz", ("#ffffff", "#ffe08a", "#5a9aff"), "Magia sagrada y cargas definitivas.", "Cruz alargada con halo.", emission_power=3, core=.6),
    M("Líneas de velocidad", 11, "lineas_velocidad", ("#ffffff", "#ffffff", "#c8d8ff"), "Fondo de golpes definitivos.", "Líneas radiales de manga.", blend="Suave", emission_power=1.2, opacity=.7),
    M("Espada espectral", 11, "espada", ("#ffffff", "#7ab0ff", "#2a3aff"), "Espadas invocadas. Usa «Estirada» y proporción 4.", "Hoja de luz apuntando hacia delante.", emission_power=2.6, core=.5),
    M("Sello pétreo", 11, "sello_geo", ("#fff4d0", "#ffc04a", "#c0780a"), "Magia de tierra y escudos de piedra.", "Rombos geométricos concéntricos.", emission_power=2, core=.3),
    M("Aviso de peligro", 11, "sello_peligro", ("#ffe0d8", "#ff2a1a", "#8a0508"), "Ataques que no se pueden bloquear.", "Símbolo de alerta a pinceladas.", emission_power=2.6, core=.3),
    # ---------------------------------------------------------- Portales
    M("Ventana a la galaxia", 12, "disco", ("#ffffff", "#ffffff", "#ffffff"), "Portales espaciales. Úsalo en «Suelo» con inclinación 90.", "Interior con planetas y nebulosas que se mueve con la cámara.", blend="Alfa", world="Galaxia", emission_power=1.25),
    M("Ventana al infierno", 12, "forma_arco", ("#ffffff", "#ffffff", "#ffffff"), "Puertas demoníacas.", "Desierto ardiente con ríos de lava.", blend="Alfa", world="Infierno", world_yaw=40, emission_power=1.3),
    M("Ventana a la selva", 12, "forma_ovalo", ("#ffffff", "#ffffff", "#ffffff"), "Portales entre lugares reales.", "Selva luminosa.", blend="Alfa", world="Selva"),
    M("Grieta dimensional", 12, "forma_grieta", ("#ffffff", "#ffffff", "#ffffff"), "Desgarros en el espacio.", "Rotura irregular que deja ver otra dimensión.", blend="Alfa", world="Dimensión oscura", emission_power=1.3, distortion=.3),
    M("Horizonte de sucesos", 12, "causticas", ("#ffffff", "#5ab4ff", "#1a4ac0"), "Superficie de portal líquido.", "Agua vertical que ondula.", emission_power=1.4, distortion=.8, tile_x=1.5, tile_y=1.5),
    M("Borde de grieta", 12, "borde_grieta", ("#ffffff", "#c08aff", "#5a1aff"), "Contorno de la grieta dimensional.", "Filo luminoso con halo.", emission_power=3, core=.6),
    M("Espectro de dragón", 12, "dragon", ("#ffffff", "#5ae0ff", "#1a5aff"), "Técnicas definitivas e invocaciones.", "Dragón serpentino de energía.", emission_power=2.2, core=.4),
    M("Espectro de fénix", 12, "fenix", ("#fff4c0", "#ff8a2a", "#c01a14"), "Renacimientos y técnicas de fuego.", "Ave de energía con las alas abiertas.", emission_power=2.2, core=.4),
    M("Hilos de resonancia", 12, "hilos", ("#a8dcff", "#4a9cff", "#2a4aff"), "Geometría «Cinta»: portales y lazos.", "Líneas finísimas que brillan al plegarse.", emission_power=1.5, tile_x=3),
    M("Seda de luz", 12, "hilos", ("#e8fffa", "#7ae8e0", "#3aa0d0"), "Cintas de armas y danzas.", "Hilos suaves con un toque irisado.", emission_power=1.6, tile_x=3, dispersion=.2),
    M("Flor de fuego dorado", 11, "flor_fuego", ("#fff4d0", "#ffc458", "#ff962a"), "Explosiones de energía estilizadas.", "Pétalos con filo encendido, filamentos y borde de prisma.", emission_power=1.6, erosion=1, erosion_soft=.18, dispersion=.3),
    M("Corona de fuego", 11, "corona_fuego", ("#fff4d0", "#ffc458", "#ff962a"), "Fuego a ras de suelo alrededor de un impacto.", "Lenguas radiales con el centro vacío.", emission_power=1.5, erosion=1, dispersion=.25),
    M("Píxel de luz", 12, "pixel", ("#ffffff", "#8ad4ff", "#3a6aff"), "Partículas de simulación y mundos digitales.", "Cuadrado nítido con borde brillante.", emission_power=3),
    M("Plasma solar", 11, "plasma_solar", ("#fff4d0", "#ffb040", "#c0400a"), "Superficie de estrellas en «Esfera».", "Granulado que hierve.", blend="Alfa", heat=.5, tile_x=2, scroll_x=.05, emission_power=1.6),
    M("Corona solar", 11, "corona_solar", ("#fff0c0", "#ffb03a", "#ff6a1a"), "Eclipses y novas.", "Anillo con llamaradas y bucles de plasma.", emission_power=2.1, distortion=.1),
    M("Láminas de plasma", 11, "laminas_fuego", ("#fff0b8", "#ffb81e", "#ff8a0a"), "Rayos colosales en «Cilindro».", "Cortinas que caen y se retuercen.", emission_power=1.8, tile_x=2, tile_y=2, scroll_y=2.6, distortion=.5, fresnel=-1),
    M("Grietas incandescentes", 11, "grietas_rayo", ("#fff0c0", "#ff9a2a", "#ff5a0a"), "Suelo tras un impacto.", "Ramas de lava desde el centro.", emission_power=1.6, flicker=.2),
    M("Tinta dorada", 11, "pincelada_tinta", ("#fff6b8", "#ffd84a", "#4ae0a0"), "Tajos en «Arco» de estilo oriental.", "De oro a jade a lo largo del trazo.", emission_power=1.6, gradient="Forma", dispersion=.15),
    M("Remolino de contornos", 11, "contornos", ("#2a9ab0", "#1a6a90", "#1a3a70"), "Fondo de portales estilizados.", "Líneas concéntricas recortadas por una silueta.", emission_power=1.2, mask="Gota"),
    M("Esquirla de cristal", 11, "esquirla", ("#e8f0ff", "#b8c8ff", "#a0a0ff"), "Aire roto y ventanas.", "Cristal con facetas.", emission_power=1),
    M("Partitura luminosa", 12, "pentagrama", ("#6ad0ff", "#ffe86a", "#ffa0f0"), "Láseres y muros musicales.", "Pentagrama con notas que avanza.", tile_x=2, scroll_x=.1, gradient="Forma", emission_power=1.6),
    M("Circuito rojo", 12, "circuito", ("#ff8a9a", "#ff3a5a", "#a0142a"), "Paneles de ciencia ficción.", "Pistas de circuito que se desplazan.", tile_y=2, scroll_y=.45, emission_power=1.6),
    M("Facetas técnicas", 12, "facetas", ("#3af0ff", "#7affa8", "#fff06a"), "Rayos y escudos.", "Placas inclinadas en espejo.", tile_x=2, scroll_y=.6, gradient="Forma", emission_power=1.6),
    M("Loto de neón", 12, "loto", ("#ffffff", "#ffb0f0", "#ff5ac8"), "Emblemas y flores.", "Loto de líneas.", emission_power=2),
    M("Anillo técnico", 12, "anillo_tec", ("#ffffff", "#8ab8ff", "#4a5aff"), "Miras e impactos.", "Anillos de interfaz.", spin=40, emission_power=1.8),
    M("Calabaza de neón", 12, "calabaza", ("#e08aff", "#c04aff", "#6a1aff"), "Noche de brujas.", "Contorno de calabaza.", emission_power=2),
    M("Ojo de la pirámide", 12, "ojo_piramide", ("#fffbe0", "#ffe86a", "#e0a02a"), "Zonas y trampas.", "Emblema con ojo y rayos.", emission_power=2),
    M("Estrella de trama", 12, "estrella_trama", ("#d8ffb0", "#a8ff5a", "#4ae0c0"), "Escenarios y premios.", "Estrella hecha de puntos.", gradient="Forma", emission_power=1.8),
    M("Lazo de neón", 12, "lazo", ("#ffe0f8", "#ff8ae0", "#ff3ab8"), "Partículas dulces.", "Lazo dibujado con luz.", emission_power=2),
    M("Vetas de tornado", 12, "vetas_giro", ("#fff0a0", "#ffa82a", "#c0400a"), "Geometría «Tornado».", "Franjas horizontales que giran.", scroll_x=1.4, distortion=.25, gradient="Forma", emission_power=1.4),
    M("Espuma con borde", 12, "espuma", ("#e8ffff", "#6ad8ff", "#1a7af0"), "Láminas de agua y manchas.", "Contorno brillante e interior tenue.", erosion=1, erosion_soft=.1, emission_power=1.8),
    M("Valla de flores", 12, "banda_flores", ("#c8a0ff", "#8ac8ff", "#ffffff"), "Muros circulares.", "Flores repetidas.", tile_x=3, gradient="Forma", emission_power=1.7),
    M("Tinta con raíces", 11, "tinta_raices", ("#020504", "#020504", "#020504"), "Tajos oscuros con «Arco».", "Cuerpo negro del que cuelgan filamentos.", blend="Alfa", erosion=.95, erosion_soft=.35),
    M("Venas de luz", 11, "tinta_venas", ("#f4fff8", "#a8ffd8", "#3aff9a"), "Encima de la tinta.", "Hilos brillantes que la recorren.", emission_power=1.5),
    M("Filo blanco", 11, "tinta_filo", ("#f4fff8", "#f4fff8", "#a8ffd8"), "La hoja de un tajo.", "Fibras de luz en el borde.", emission_power=1.7),
    M("Salpicón luminoso", 11, "salpicon", ("#f4fff8", "#a8ffd8", "#3aff9a"), "Impactos líquidos.", "Líquido que revienta con agujeros.", erosion=1, erosion_soft=.12, emission_power=1.7),
    M("Chorros en el suelo", 11, "tinta_radial", ("#020504", "#020504", "#020504"), "Marcas de un golpe.", "Manchas alargadas desde el centro.", blend="Alfa", erosion=1, erosion_soft=.4),
]
for _m in ALL:
    _m["group"] = GROUPS[_m["group"]]
BY_NAME = {m["name"]: m for m in ALL}


def apply(layer, material):
    """Aplica un material sobre una capa (modifica la capa)."""
    layer.update(BASE)
    layer.update(material["values"])
    layer["material"] = material["name"]


def capture(layer, name):
    return dict(name=name, group="Mis materiales", use="Creado por ti.", description="Material propio.",
                values={k: layer[k] for k in KEYS})
