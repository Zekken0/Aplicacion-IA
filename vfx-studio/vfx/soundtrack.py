"""Sonido automático: decide qué suena según las capas y los golpes de un efecto."""
from .model import life_span
from .sound import build

# Textura o superficie -> elemento, por orden de prioridad.
_ELEMENTS = (
    ("explosión", ("explosion_real", "explosion_sucia", "explosion", "humo_explosion")),
    ("fuego", ("fuego", "llamas", "bola_fuego", "llama_grande", "llama_real", "llama_hueca", "brasero")),
    ("rayo", ("rayo", "rayo_grueso", "arcos", "chispazos", "haz_electrico")),
    ("agua", ("ola", "gota", "salpicadura", "burbuja")),
    ("hielo", ("copo", "cristal")),
    ("viento", ("viento", "hoja", "hojas_reales", "pluma")),
    ("roto", ("vidrio_roto", "poligono")),
    ("digital", ("digital", "panel_hex", "holograma", "rejilla", "hexagono")),
    ("sagrado", ("cruz_luz", "espada", "sello_flor", "corazon")),
    ("oscuro", ("nebulosa", "acrecion", "espiral")),
    ("magia", ("circulo_magico", "sello_arcano", "sello_luna", "sello_heptagono", "sello_octogono", "sello_geo", "runas", "estrella", "mariposa", "petalo")),
)
_RECIPE = {"explosión": "Explosión grande", "fuego": "Impacto de fuego", "rayo": "Impacto eléctrico", "agua": "Impacto de agua", "hielo": "Impacto de hielo", "viento": "Impacto de viento",
           "roto": "Cristal roto", "digital": "Desintegración digital", "sagrado": "Impacto sagrado", "oscuro": "Impacto oscuro", "magia": "Impacto mágico"}
_LOOP = {"fuego": ("fuego_bucle", 2), "rayo": ("rayo_bucle", -10), "agua": ("agua_bucle", -2), "viento": ("viento_bucle", 0), "digital": ("energia_bucle", -2), "oscuro": ("zumbido_oscuro", 0),
         "sagrado": ("energia_bucle", -4), "magia": ("energia_bucle", -4), "hielo": ("viento_bucle", -4), "explosión": ("fuego_bucle", 0), "roto": ("energia_bucle", -4)}


def element(layers):
    """Elemento dominante de un grupo de capas, o None."""
    solid = [l for l in layers if l["render"] in ("Bloque", "Terreno")]
    if any(l["surface"] == "Hielo" for l in solid):
        return "hielo"
    used = {l["texture"] for l in layers if l not in solid}
    return next((name for name, tex in _ELEMENTS if used & set(tex)), None)


def recipe_for(layers, shake):
    """(combinación, volumen, tono) que mejor describe un golpe."""
    kind = element(layers)
    quiet = max(-11.0, min(0.0, (shake - .45) * 20))        # los golpes pequeños no compiten con el remate
    ink = {l["texture"] for l in layers}
    if ink & {"tinta_raices", "tinta_raices_b"}:
        return "Tajo de tinta", quiet * .55, 1.0 if shake < .3 else .85
    if "salpicon" in ink:
        return "Erupción de tinta", 0.0, 1.0
    if any(l["render"] == "Arco" for l in layers):
        if kind in ("agua", "fuego"):
            return f"Tajo de {kind}", quiet, 1.0
        return ("Tajo pesado", 0.0, 1.0) if shake >= .4 else ("Tajo de espada" if shake >= .15 else "Tajo ligero", quiet, 1.0)
    used = {l["texture"] for l in layers}
    if "estocada" in used:
        return "Estocada", quiet, 1.0
    if kind == "hielo":
        return "Impacto de hielo", quiet, 1.0
    if any(l["render"] == "Terreno" for l in layers):
        return "Impacto en el suelo", quiet * .5, 1.0
    if kind:
        return ("Rayo del cielo" if kind == "rayo" and shake >= .6 else _RECIPE[kind]), quiet, 1.0
    if any(l["render"] == "Bloque" for l in layers):
        return "Roca que brota", quiet, 1.0
    if used & {"pincel", "tinta"}:
        return "Tajo pesado", quiet, .9
    if shake >= .5:
        return "Remate", 0.0, 1.0
    return ("Puñetazo", quiet, 1.0)


def auto(effect, library, prefer=None):
    """Propone los sonidos de un efecto sin modificarlo. `prefer` fija la combinación de todos los golpes."""
    out, layers = [], effect["layers"]
    hits = effect["hits"]
    for h in hits:
        # Un golpe sin sacudida pegado a otro solo es adorno visual.
        if h["shake"] < .05 and any(o is not h and o["shake"] >= .05 and abs(o["time"] - h["time"]) < .06 for o in hits):
            continue
        r, v, p = recipe_for([l for l in layers if l["hit"] == h["id"]], h["shake"])
        out += build(library, prefer or r, h["time"], h["id"], v, p)
        if h["shake"] >= .7 and r not in ("Remate", "Impacto en el suelo", "Rayo del cielo"):
            out += build(library, "Remate", h["time"], h["id"], -4)
    free = [l for l in layers if not l["hit"]]
    if hits:
        # Anticipación: algo ocurre antes del primer golpe fuerte.
        strong = max(hits, key=lambda h: h["shake"])
        early = [l for l in free if l["emission"] == "Ráfaga" and l["delay"] < hits[0]["time"]]
        if early and hits[0]["time"] >= .22:
            out += build(library, "Carga larga" if hits[0]["time"] >= .8 else "Carga corta", hits[0]["time"], 0, -3)
        elif strong["shake"] >= .8 and strong["time"] >= .5 and strong is not hits[0]:
            out += build(library, "Carga corta", strong["time"], 0, -5)
        return _thin(out)
    bursts = [l for l in free if l["emission"] == "Ráfaga"]
    if bursts:
        # El momento principal es el de la capa más brillante y breve.
        main = max(bursts, key=lambda l: l["emission_power"] * l["size"] / max(.1, life_span(l)))
        r, v, p = recipe_for(bursts, .7)
        out += build(library, r, main["delay"] + .02, 0, v, p)
        if main["delay"] >= .4:
            out += build(library, "Carga larga" if main["delay"] >= .8 else "Carga corta", main["delay"], 0, -3)
        return _thin(out)
    kind = element(free)
    family, volume = _LOOP.get(kind, ("viento_bucle", -4))
    return [_loop(library, family, volume)]


def _loop(library, family, volume=0.0, **extra):
    from .model import new_sound
    return new_sound(library.family_clips(family), library.by_id[family]["name"], mode="Bucle", anchor="Inicio", volume=float(volume), pitch_random=0, volume_random=0, fade_in=.5, fade_out=.6, **extra)


def _thin(sounds, limit=26):
    """En combos muy largos deja solo lo que se distingue: quita primero lo más bajo."""
    while len(sounds) > limit:
        # Nunca se quita el último sonido que le queda a un golpe.
        count = {}
        for s in sounds:
            count[s["hit"]] = count.get(s["hit"], 0) + 1
        spare = [s for s in sounds if count[s["hit"]] > 1]
        if not spare:
            break
        sounds.remove(min(spare, key=lambda s: s["volume"]))
    return sounds


# ------------------------------------------------- bandas sonoras de los prefabs
# Cada elemento: combinación o "familia~" (bucle), instante, volumen y tono.
B, C = "bucle", "combinación"
TRACKS = {
    "Humo": [(B, "viento_bucle", -8)], "Polvo mágico": [(B, "ambiente_misterio", 0)], "Hojas al viento": [(B, "viento_bucle", 0)], "Nevada": [(B, "viento_bucle", -3)],
    "Lluvia": [(B, "lluvia_bucle", 2)], "Pétalos de cerezo": [(B, "viento_bucle", -5)], "Fogata": [(B, "fuego_bucle", 2)],
    "Aterrizaje con polvo": [("golpe_fuerte", .02, -2, .8), ("viento_aire", .02, -8, .8), ("roca_caer", .2, -14, 1.2)],
    "Aura arcana": [(B, "energia_bucle", 0)], "Portal mágico": [(B, "energia_bucle", 0), (B, "torbellino_bucle", -8)], "Orbe de sombra": [(B, "zumbido_oscuro", 2)], "Curación": [(B, "energia_bucle", -6)],
    "Runas protectoras": [(B, "ambiente_misterio", -2)], "Columna de fuego": [(B, "fuego_propulsor", -2), (B, "fuego_bucle", 0)], "Tornado": [(B, "torbellino_bucle", 4), (B, "viento_bucle", 0)],
    "Nube venenosa": [(B, "burbujas_bucle", 0), (B, "viento_bucle", -10)], "Aura de furia": [(B, "fuego_propulsor", -8), (B, "zumbido_oscuro", 0)],
    "Hechizo de energía": [(C, "Carga larga", 1.03, 0), (C, "Impacto mágico", 1.05, 0), (C, "Remate", 1.05, -4)],
    "Círculo de invocación": [("magia_bendicion", .3, -3, .8), ("campana", .05, -9, .8), ("magia_conjuro", .7, -6, .9)],
    "Meteorito arcano": [("viento_rafaga", .55, -6, 1.3), (C, "Impacto mágico", .61, 0), (C, "Impacto en el suelo", .61, -3)],
    "Llamarada": [(C, "Impacto de fuego", .03, 0), (C, "Explosión pequeña", .03, -4)], "Descarga eléctrica": [(C, "Rayo del cielo", .04, 0)],
    "Impacto de espada": [(C, "Choque de armas", .02, 0)], "Corte de espada": [(C, "Tajo de espada", .08, 0)], "Golpe crítico": [(C, "Remate", .02, 0)],
    "Disparo de arma": [("disparo", .01, 0, 1), ("grave_profundo", .01, -12, 1.2)], "Golpe al suelo": [(C, "Impacto en el suelo", .03, 0)],
    "Bloqueo perfecto": [(C, "Choque de armas", .02, 0), ("campo_fuerza", .02, -8, 1.2)], "Golpe de tierra": [(C, "Impacto en el suelo", .03, 0)],
    "Escudo de energía": [(B, "energia_bucle", 0)], "Holograma": [(B, "maquina_bucle", -14), (B, "energia_bucle", -8)], "Propulsor": [(B, "motor_bucle", 0), (B, "fuego_propulsor", -6)],
    "Teletransporte": [(C, "Carga corta", .55, 0), ("magia_teletransporte", .75, -2, 1), (C, "Desintegración digital", 1.45, -5)],
    "Láser continuo": [(B, "energia_bucle", 2), (B, "rayo_bucle", -12)], "Pulso PEM": [("pem", .05, 0, .9), ("onda_expansiva", 0, -5, .8), ("rayo_zap", .3, -12, 1)],
    "Recogida de objeto": [("brillo", .03, -3, 1), ("magia_curar", .1, -8, 1.2)], "Orbe de plasma": [(B, "energia_bucle", 0), (B, "rayo_bucle", -14)],
    "Hoguera realista": [(B, "fuego_bucle", 4)], "Antorcha": [(B, "fuego_bucle", -3)], "Incendio": [(B, "fuego_bucle", 5), (B, "fuego_propulsor", -10)],
    "Explosión cinematográfica": [(C, "Explosión grande", .04, 0), ("explosion_lejana", .1, -7, 1)], "Explosión de combustible": [(C, "Explosión grande", .02, 0), ("fuego_hechizo", .25, -5, .8), ("explosion_lejana", .3, -5, .9)],
    "Lanzallamas": [(B, "fuego_propulsor", 2)], "Bola de fuego": [(B, "fuego_propulsor", -4)], "Chimenea industrial": [(B, "maquina_bucle", -4), (B, "viento_bucle", -8)],
    "Granada de humo": [("petardazo", .02, -8, 1.3), ("viento_aire", .1, -4, .7), ("viento_rafaga", .5, -12, .8)],
    "Tormenta eléctrica": [(B, "viento_bucle", -2), (C, "Rayo del cielo", .22, 0), (C, "Rayo del cielo", 1.37, -2), ("trueno", 1.65, -6, .85)],
    "Relámpago divino": [("campana", .1, -8, .8), (C, "Carga corta", .55, 0), (C, "Rayo del cielo", .57, 2), (C, "Impacto en el suelo", .58, -5)],
    "Derrumbe": [("derrumbe", 1.0, 0, 1), ("roca_golpe", .85, -2, .7), ("grave_profundo", .88, -6, .8), ("roca_caer", 1.5, -8, .9)], "Portal cósmico": [(B, "energia_bucle", 0), (B, "zumbido_oscuro", -2)],
    "Afecto": [("magia_curar", .1, -8, 1.15), ("brillo", .5, -12, 1.2)],
    "Base: fuego": [(B, "fuego_bucle", 2)], "Base: humo": [(B, "viento_bucle", -8)], "Base: explosión": [(C, "Explosión grande", .04, 0)], "Base: chispas": [("choque_agudo", .01, -6, 1.2), ("rayo_zap", .02, -14, 1.3)],
    "Base: rayo": [(C, "Rayo del cielo", .04, 0)], "Base: aura": [(B, "energia_bucle", 0)], "Base: proyectil": [(B, "energia_bucle", -2)], "Base: círculo mágico": [(B, "ambiente_misterio", 0)],
    "Llamarada anime": [(B, "fuego_bucle", 3)], "Mariposas carmesí": [(B, "ambiente_misterio", 0), (B, "fuego_bucle", -8)], "Cometa celeste": [(B, "energia_bucle", 4), (B, "motor_bucle", -3)],
    "Llama negra": [(B, "fuego_bucle", -2), (B, "zumbido_oscuro", 0)], "Luz de gracia": [(B, "ambiente_misterio", -3)], "Duelo entre hojas": [(B, "viento_bucle", 3)],
    # portales
    "Portales gemelos": [(B, "energia_bucle", 0), (B, "motor_bucle", -10)], "Círculo de chispas": [(B, "fuego_propulsor", -6), (B, "rayo_bucle", -14), (B, "energia_bucle", -4)], "Puerta de obsidiana": [(B, "zumbido_oscuro", 0), (B, "ambiente_misterio", 0)],
    "Horizonte de sucesos": [("roca_golpe", .1, -8, .6), ("temblor_bucle", 0, -6, 1.3), (C, "Carga larga", 1.35, 0), (C, "Impacto de agua", 1.37, 2), ("grave_profundo", 1.36, -3, .9), ("agua_ola", 1.7, -8, .8)],
    "Portal azul del aventurero": [(B, "energia_bucle", 0), (B, "ambiente_misterio", 0)], "Puerta del infierno": [(B, "fuego_bucle", 2), (B, "zumbido_oscuro", 0), (B, "temblor_bucle", -8)],
    "Grieta entre dimensiones": [("aspiracion", .23, -6, 1), (C, "Cristal roto", .26, 0), ("grave_profundo", .26, -5, 1), ("agua_ola", 1.2, -8, 1), ("aspiracion", 3.3, -4, 1.2), ("golpe_estallido", 3.32, -6, .8)],
    "Muro de niebla dorada": [(B, "viento_bucle", 0), (B, "ambiente_misterio", 0)], "Arco al bosque encantado": [(B, "ambiente_misterio", 0), (B, "viento_bucle", -6)], "Cuadro ondulante": [(B, "agua_bucle", -2), (B, "ambiente_misterio", -4)],
    "Vórtice del caos": [(B, "torbellino_bucle", 4), (B, "zumbido_oscuro", 0)], "Pasaje de sombras": [("magia_oscura", .35, -3, .8), ("zumbido_oscuro", 0, 0, 1), ("aspiracion", 2.95, -5, .8), (C, "Impacto oscuro", .52, -4)],
    "Invocación estelar": [("viento_rafaga", .98, -8, 1.6), (C, "Impacto sagrado", 1.02, 2), (C, "Remate", 1.02, -5), ("magia_curar", 1.5, -4, 1), ("brillo", 1.9, -8, 1), ("campana", 1.05, -6, 1.2)],
    "Salto hiperespacial": [(B, "motor_bucle", 2), (B, "torbellino_bucle", 2)],
    # iconos y definitivas
    "Esfera en espiral": [(B, "torbellino_bucle", 2), (B, "energia_bucle", 0)], "Aura de guerrero dorado": [(B, "fuego_propulsor", -2), (B, "rayo_bucle", -10), (B, "temblor_bucle", -8)], "Mil relámpagos": [(B, "rayo_bucle", 2), (B, "energia_bucle", -6)],
    "Tesoro legendario": [(B, "ambiente_misterio", 0), (B, "energia_bucle", -10)],
    "Onda definitiva": [("temblor_bucle", 0, -4, 1.1), (C, "Carga larga", 1.7, 1), (C, "Láser", 1.72, 3), (C, "Explosión grande", 1.78, -3), ("grave_profundo", 1.72, -2, .8)],
    "Vacío púrpura": [(C, "Carga larga", 1.35, 0), (C, "Cristal roto", 1.36, -2), ("grave_profundo", 1.36, -1, .7), ("zumbido_oscuro", 1.4, 0, .9), (C, "Impacto oscuro", 2.62, 1)],
    "Esfera de la esperanza": [("energia_bucle", 0, 0, .8), (C, "Carga larga", 2.55, -2), (C, "Explosión grande", 2.62, 1), ("grave_profundo", 2.62, 0, .7)],
    "Subida de nivel": [("campana", .1, -6, 1), ("campana", .28, -6, 1.26), ("campana", .46, -5, 1.5), ("brillo", .5, -6, 1), ("magia_curar", .3, -5, 1.1)],
    "Bomba atómica": [(C, "Explosión grande", .15, 2), ("grave_profundo", .15, 1, .6), (C, "Explosión grande", .5, -4), ("temblor_bucle", .2, 0, .8), ("viento_rafaga", .6, -5, .7)],
    "Dragón del alba": [("rugido", .75, -6, .8), (C, "Carga larga", 2.03, 0), (C, "Impacto sagrado", 2.06, 2), (C, "Remate", 2.06, 0), ("trueno", 2.1, -6, .9)],
    "Dragón del vendaval": [(C, "Estocada", .23, 0), (C, "Estocada", .43, 0), (C, "Tajo de espada", .67, 0), ("rugido", 1.4, -5, 1), (C, "Impacto de viento", 1.45, 2), (C, "Remate", 1.72, 0)],
    "Lanza del árbol negro": [(C, "Carga larga", .8, 0), (C, "Impacto oscuro", .82, 2), ("roca_romper", .84, -8, .7), (C, "Láser", .82, -3)],
    "Absorber el eco": [("ambiente_misterio", 0, 0, 1), (C, "Carga larga", 1.68, -5), (C, "Impacto mágico", 1.72, 0), ("campana", 1.75, -8, 1.5)],
    # dragones y energía viva
    "Portal de resonancia": [(B, "energia_bucle", 0), (B, "zumbido_oscuro", -4), (B, "ambiente_misterio", -4)], "Orbe de hilos": [(B, "energia_bucle", 0), (B, "ambiente_misterio", -4)],
    "Cadena de Möbius": [(C, "Carga corta", .12, -4), (C, "Impacto sagrado", .14, 1), (C, "Cristal roto", .16, -5), ("energia_bucle", .3, -4, 1.2), ("aspiracion", 3.1, -2, 1), (C, "Explosión grande", 3.17, -2), (C, "Cristal roto", 3.18, 0), ("brillo", 3.5, -7, 1.1)],
    "Dragón de jade": [("viento_rafaga", .2, -4, .8), ("rugido", .75, -3, .75), (C, "Carga larga", 1.74, -3), (C, "Rayo del cielo", 1.76, 1), (C, "Remate", 1.76, -2), ("grave_profundo", 1.78, -2, .8), ("rugido", 2.7, -5, .62), ("agua_ola", .5, -9, .8)],
    "Dragón de cerezo": [("viento_rafaga", .3, -5, .9), ("rugido", .9, -4, .85), (C, "Rayo del cielo", 1.96, 2), ("grave_profundo", 1.97, -2, .8), ("campana", 2.1, -8, 1.2), ("rugido", 3, -6, .7), ("ambiente_misterio", 0, -4, 1)],
    "Dragón que cruza el portal": [(C, "Carga corta", .25, -3), ("onda_expansiva", .27, -5, .8), ("rugido", 1.15, 0, .7), ("grave_profundo", 1.15, -4, .8), ("fuego_propulsor", 1, -5, .9), ("viento_rafaga", 1.7, -5, .8), ("aspiracion", 4.1, -6, .8)],
    "Dragón guardián": [(B, "viento_bucle", 0), (B, "ambiente_misterio", 0), (B, "zumbido_oscuro", -8)],
    "Ascenso del dragón": [("rugido", .3, -5, .9), ("viento_rafaga", .8, -5, 1), (C, "Carga larga", 2.54, -1), (C, "Impacto sagrado", 2.56, 2), ("brillo", 2.9, -5, 1)],
    # colecciones
    "Láser de savia": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "lianas_bucle", -8)],
    "Láser musical": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "melodia_bucle", 0)],
    "Láser cibernético": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "maquina_bucle", -6)],
    "Láser de loto": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "ambiente_misterio", -4)],
    "Láser de facetas": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "energia_bucle", -4)],
    "Láser astral": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "campo_bucle", -2)],
    "Láser de agua": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "agua_bucle", 0)],
    "Láser de fuego": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "fuego_propulsor", -2)],
    "Láser carmesí": [(B, "laser_continuo", -2), (B, "haz_bucle", -9), (B, "energia_bucle", -2)],
    "Láser del vacío": [(B, "laser_continuo", -3), (B, "zumbido_oscuro", 0), (B, "haz_bucle", -9)],
    "Tornado colosal de fuego": [(B, "tornado_bucle", 4), (B, "fuego_bucle", 4), (B, "temblor_bucle", -8)],
    "Tornado colosal de agua": [(B, "tornado_bucle", 4), (B, "agua_bucle", 3), (B, "temblor_bucle", -8)],
    "Tornado colosal de arena": [(B, "tornado_bucle", 4), (B, "viento_bucle", 2), (B, "temblor_bucle", -8)],
    "Torbellino de viento": [(B, "torbellino_bucle", 0), (B, "viento_bucle", 0)],
    "Torbellino de agua": [(B, "torbellino_bucle", 0), (B, "agua_bucle", 0)],
    "Torbellino ígneo": [(B, "torbellino_bucle", 0), (B, "fuego_bucle", 2)],
    "Torbellino eléctrico": [(B, "torbellino_bucle", 0), (B, "rayo_bucle", -2)],
    "Torbellino de arena": [(B, "torbellino_bucle", 0), (B, "viento_bucle", -2)],
    "Campo galáctico": [(B, "campo_bucle", 0), (B, "ambiente_misterio", 0)],
    "Campo de la calabaza": [(B, "campo_bucle", 0), (B, "zumbido_oscuro", -4)],
    "Campo de las pirámides": [(B, "campo_bucle", 0), (B, "viento_bucle", -8)],
    "Campo de la melodía": [(B, "campo_bucle", 0), (B, "melodia_bucle", 2)],
    "Campo de la perla": [(B, "campo_bucle", 0), (B, "ambiente_misterio", -2)],
    "Campo floral": [(B, "campo_bucle", 0)],
    "Campo espectral": [(B, "campo_bucle", 0), (B, "zumbido_oscuro", -6)],
    "Campo del farol rojo": [(B, "campo_bucle", 0), (B, "fuego_bucle", -2)],
    "Campo de marea": [(B, "campo_bucle", 0), (B, "agua_bucle", -2)],
    "Campo de lazos": [(B, "campo_bucle", 0), (B, "melodia_bucle", -6)],
    "Explosión de trueno": [("estallido_energia", .1, 1, 1), ("grave_profundo", .1, -3, 1.1), ("rayo_explosion", .1, -3, 1), ("rayo_zap", .35, -9, 1.1), ("rayo_zap", .6, -12, .9)],
    "Explosión de agua": [("estallido_energia", .1, 1, 1), ("grave_profundo", .1, -3, 1.1), (C, "Impacto de agua", .1, 0), ("burbujas", .5, -9, 1)],
    "Explosión ígnea": [("estallido_energia", .1, 1, 1), ("grave_profundo", .1, -3, 1.1), ("fuego_hechizo", .1, -2, 1), ("fuego_soplo", .25, -7, .9)],
    "Explosión de viento": [("estallido_energia", .1, 1, 1), ("grave_profundo", .1, -3, 1.1), ("viento_hechizo", .1, -2, 1), ("viento_rafaga", .3, -6, 1.2)],
    "Explosión cósmica": [("estallido_energia", .1, 1, 1), ("grave_profundo", .1, -3, 1.1), ("gravedad", .1, -3, .9), ("campanillas", .4, -6, 1.1)],
    # estudios de referencia: tiempos medidos en los vídeos originales
    "Rayo solar orbital": [("retumbo_creciente", 2.35, 1, .95), ("zumbido_oscuro", 0, -4, .8, 2.6), ("aspiracion", 2.7, -4, .7),
                           ("haz_colosal", 3.0, 3, .9), ("grave_profundo", 3.0, 0, .8), ("haz_bucle", 3.1, 4, .95, 5.85), ("roca_romper", 3.05, -8, .8), ("rayo_explosion", 4.15, -11, .9),
                           ("haz_colosal", 4.9, 1, 1.12), ("rayo_explosion", 4.92, -7, 1), ("rayo_zap", 6.0, -12, .9), ("haz_colosal", 7.0, 2, 1), ("grave_profundo", 7.0, -1, .7), ("rayo_explosion", 7.9, -10, .8),
                           ("aspiracion", 9.2, -2, .8), ("nova_solar", 9.42, 3, 1), ("explosion_grande", 9.44, -3, .75), ("onda_expansiva", 9.5, -5, .8), ("derrumbe", 9.9, -8, .8), ("lava_bucle", 10.2, 3, 1, 2.8)],
    "Tinta de jade": [("zumbido_oscuro", .5, 0, 1.3, 7.2), ("grave_profundo", .56, 1, 1.1), ("grave_profundo", 1.5, -2, 1.3), ("grave_profundo", 4.76, 0, 1.1), ("grave_profundo", 6.6, 2, 1), ("grave_profundo", 8.75, 1, .8), ("grave_profundo", 11.72, 3, .8), ("agua_bucle", 8.2, 0, .8, 3.4), ("burbuja_magica", .75, 0, 1), ("cuerda_jade", .55, -1, 1), ("agua_salpicar", .6, -8, 1), ("campanillas", 1.0, -9, 1),
                      (C, "Impacto de agua", 2.05, 0), ("grave_profundo", 2.05, 2, 1), ("campanillas", 2.1, -5, 1.1), ("cuerda_jade", 2.1, 0, .75),
                      ("pincelada", 3.5, -1, 1), ("cuerda_jade", 3.52, -6, 1.12), ("pincelada", 4.1, -1, 1.1), ("agua_salpicar", 4.12, -9, 1.2), ("pincelada", 4.75, 0, .9), ("cuerda_jade", 4.77, -5, .9), ("pincelada", 5.7, 0, .85), ("agua_ola", 5.75, -6, 1),
                      ("gong", 6.6, -5, 1), ("roca_golpe", 6.62, -8, .8), ("cuerda_jade", 6.65, 0, 1), ("campanillas", 6.9, -7, 1),
                      ("grave_profundo", 8.25, 2, .9), ("campanillas", 8.3, -3, .9), ("cuerda_jade", 8.35, 1, .67), ("ambiente_misterio", 8.2, 0, 1.1, 3.6), ("viento_rafaga", 9.2, -9, .8), ("cuerda_jade", 10.2, -3, 1), ("aspiracion", 11.5, -5, 1),
                      (C, "Impacto sagrado", 11.7, 0), ("nova_solar", 11.72, -7, 1.3), ("gong", 11.72, -3, .75), ("cuerda_jade", 11.75, 0, .5)],
    "Portal de contornos": [(B, "grieta_bucle", 0), (B, "energia_bucle", -8)], "Grieta al reino violeta": [(B, "grieta_bucle", 1), (B, "viento_bucle", -10)],
    "Embestida de lianas": [("magia_naturaleza", .2, -5, 1), ("lianas_brotar", .3, 1, 1), ("roca_romper", .32, -6, 1), ("lianas_brotar", .75, -2, 1.12), ("lianas_brotar", 1.15, -1, .9), ("roca_golpe", 1.15, -7, .9), ("lianas_bucle", .6, -2, 1, 2.8)],
    "Muro de lianas": [("roca_romper", .3, -3, .9), ("lianas_brotar", .32, 2, .85), ("lianas_brotar", .5, -3, 1.1), ("grave_profundo", .32, -6, 1), ("magia_naturaleza", .6, -6, .9), ("lianas_bucle", .7, 0, .9, 3.4)],
    "Trampa de lianas": [("roca_golpe", .25, -4, 1), ("lianas_brotar", .27, 1, 1), ("lianas_brotar", .8, -3, 1.2), ("golpe_carne", 1.5, -6, .8), ("lianas_bucle", .7, 0, 1.1, 2.2)],
    # combos con una firma sonora propia
    "Desvío perfecto": [(C, "Choque de armas", .05, 2), ("choque_agudo", .06, -8, 1.4), ("golpe_estallido", .05, -10, 1.2)],
    "Aviso mortal": [("gong", .02, -4, 1.4), ("grave_profundo", .02, -5, 1)],
    "Desintegración": [(C, "Carga corta", .38, -3), (C, "Desintegración digital", .38, 3), (C, "Cristal roto", .39, -5)],
    "Corte dimensional": [("desenvainar", .12, -6, 1.1), ("tajo_rapido", .3, -8, 1.5), ("tajo_rapido", .37, -8, 1.7), ("tajo_rapido", .44, -8, 1.6), ("tajo_rapido", .52, -9, 1.8), ("aspiracion", 1.03, -7, .8), (C, "Cristal roto", 1.05, 0), (C, "Remate", 1.05, -4)],
    "Corte de tinta": [("desenvainar", .15, -5, .9), ("tajo_pesado", .26, 0, .8), ("viscoso", .33, -9, .8), ("gong", .3, -12, .8)],
    "Agujero negro": [("zumbido_oscuro", 0, 2, .9), ("aspiracion", 2.08, -4, .5), ("carga_larga", 2.1, -9, .7), ("gravedad", 2.1, 0, .5), (C, "Remate", 2.1, -1)],
    "Golpe de gracia": [("desenvainar", .3, -6, 1), (C, "Estocada", .53, 2), ("viscoso", .64, -5, .9), ("grave_profundo", .55, -4, 1)],
    "Meteorito devastador": [("viento_rafaga", .6, -4, .7), (C, "Explosión grande", .62, 0), (C, "Impacto en el suelo", .62, -2)],
    "Volcán en erupción": [("temblor_bucle", 0, 0, 1), (C, "Impacto en el suelo", .26, 0), (C, "Explosión grande", .38, -1), ("fuego_hechizo", .6, -6, .7)],
    "Eclipse lunar": [("campana", .05, -10, .6), (C, "Carga larga", 1.4, 0), (C, "Impacto oscuro", 1.42, 0)],
    "Zarpazo bestial": [("rugido", .02, -8, 1), ("tajo_pesado", .02, -3, 1.2), ("golpe_carne", .04, -2, .9), ("tajo_pesado", .34, 0, 1), ("golpe_carne", .36, 0, .75), ("grave_profundo", .36, -6, 1)],
}

# Combos cuyos golpes comparten una combinación concreta.
PREFER = {"Vórtice de viento": "Impacto de viento", "Espadas espectrales": "Estocada", "Flor escarlata": "Flor que estalla", "Bomba de caricatura": "Explosión grande", "Cruz descendente": "Impacto sagrado", "Marea de estrellas": "Impacto mágico", "Lluvia de arcanos": "Impacto sagrado", "Disparo de diamante": "Láser", "Rosa de escarcha": "Impacto de hielo", "Flecha del sol": "Estocada", "Cápsula de captura": "Impacto mágico", "Danza de cintas": "Tajo de agua", "Jaula de cubos": "Cristal roto", "Subida de nivel": "Impacto sagrado"}


def track(effect, library):
    """Sonidos preparados para un prefab incluido, o los automáticos si no tiene."""
    if effect["name"] not in TRACKS:
        return auto(effect, library, PREFER.get(effect["name"]))
    out, hits = [], effect["hits"]
    for t in TRACKS[effect["name"]]:
        if t[0] == B:
            out.append(_loop(library, t[1], t[2]))
            continue
        at = t[2] if t[0] == C else t[1]
        near = min(hits, key=lambda h: abs(h["time"] - at), default=None)
        ident = near["id"] if near and abs(near["time"] - at) <= .16 else 0
        if t[0] == C:
            out += build(library, t[1], at, ident, t[3])
        elif library.by_id[t[0]]["loop"]:            # un bucle dentro de una ráfaga dura lo que el efecto
            s = _loop(library, t[0], t[2], length=t[4] if len(t) > 4 else max(.5, effect["duration"] - .6), pitch=t[3])
            s["time"] = float(at)
            out.append(s)
        else:
            from .model import new_sound
            s = new_sound(library.family_clips(t[0]), library.by_id[t[0]]["name"], time=at, volume=float(t[2]), pitch=float(t[3]))
            s["hit"] = ident
            out.append(s)
    return out


def fill(effects, library):
    for e in effects:
        e["sounds"] = track(e, library)
