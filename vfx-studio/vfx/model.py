"""Modelo de datos: un efecto es una lista de capas (emisores)."""
import copy
import json
import math
import os
import re
import sys
from pathlib import Path

from .properties import BACKDROPS, DURATION, HIT_PROPS, PROPS, SOUND_PROPS

FORMAT, FORMAT_VERSION = "vfx-studio", 11
MAX_LAYERS = 140
CATEGORIES = ["Aventura y entorno", "Magia y fantasía", "Elementos", "Combate e impacto", "Ciencia ficción",
              "Combos de espada", "Terreno y destrucción", "Realistas", "Bases para empezar",
              "Estilo anime", "Estilo soulslike", "Acción y leyendas",
              "Portales", "Iconos de los videojuegos", "Técnicas de espadachín", "Resonancia y definitivas", "Dragones y energía viva", "Naturaleza, tinta y cosmos",
              "Láseres", "Tornados y explosiones", "Campos de energía", "Tajos de tinta"]
USER_CATEGORY = "Mis efectos"
_HEX = re.compile(r"#[0-9a-fA-F]{6}\Z")
_V1_CATEGORIES = {"Aventura": CATEGORIES[0], "Magia": CATEGORIES[1], "Elementos": CATEGORIES[2],
                  "Combate": CATEGORIES[3], "Ciencia ficción": CATEGORIES[4]}


def check(prop, value):
    """Devuelve el valor normalizado o lanza ValueError con un mensaje claro."""
    if prop.kind == "enum":
        if value not in prop.options:
            raise ValueError(f"{prop.es}: «{value}» no es una opción válida.")
        return value
    if prop.kind == "color":
        if not isinstance(value, str) or not _HEX.match(value):
            raise ValueError(f"{prop.es}: el color debe tener el formato #rrggbb.")
        return value.lower()
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{prop.es}: «{value}» no es un número.") from None
    if isinstance(value, bool) or not math.isfinite(number) or not prop.lo <= number <= prop.hi:
        raise ValueError(f"{prop.es} debe estar entre {prop.lo:g} y {prop.hi:g}.")
    return int(round(number)) if prop.kind == "int" else number


def new_layer(name="Capa", note="", **values):
    unknown = set(values) - set(PROPS)
    if unknown:
        raise ValueError(f"Propiedades desconocidas: {', '.join(sorted(unknown))}")
    layer = {k: p.default for k, p in PROPS.items()}
    layer.update({k: check(PROPS[k], v) for k, v in values.items()})
    layer.update(name=name, note=note, visible=True, material="", hit=0)
    return layer


def new_sound(clips, name="Sonido", **values):
    """Una entrada de sonido: varias `clips` son variantes entre las que se elige al azar."""
    s = {k: p.default for k, p in SOUND_PROPS.items()}
    s.update({k: check(SOUND_PROPS[k], v) for k, v in values.items()})
    s.update(name=name, clips=list(clips), muted=False, hit=0)
    return s


def new_effect(name="Efecto nuevo", category=USER_CATEGORY, description="", layers=None, duration=3.0, **extra):
    e = {"name": name, "category": category, "description": description, "duration": float(duration),
         "steps": [], "tips": [], "hits": [], "sounds": [], "camera": [], "backdrop": "", "layers": layers or [new_layer("Partículas")]}
    e.update(extra)
    return e


def migrate_v1(d):
    """Convierte un efecto de VFX Studio 1.x (un emisor, 6 parámetros en píxeles)."""
    limits = {"amount": (1, 10000), "lifetime": (.05, 60), "speed": (0, 2000), "gravity": (-2000, 2000), "size": (.1, 200)}
    v = {}
    for key, (lo, hi) in limits.items():
        if key not in d:
            raise ValueError(f"Falta el parámetro requerido: {key}")
        try:
            v[key] = float(d[key])
        except (TypeError, ValueError):
            raise ValueError(f"El valor de «{key}» no es un número válido.") from None
        if not math.isfinite(v[key]) or not lo <= v[key] <= hi:
            raise ValueError(f"«{key}» debe estar entre {lo:g} y {hi:g}.")
    color = check(PROPS["color"], d.get("color"))
    # La v1 emitía en todas direcciones desde el centro, a 1/100 m por píxel.
    layer = new_layer("Partículas", "Importada de VFX Studio 1.x", amount=int(v["amount"]), lifetime=v["lifetime"],
                      speed=v["speed"] / 100, gravity=v["gravity"] / 40, size=min(50, max(.01, v["size"] / 45)),
                      direction="Hacia fuera", spread=30, height=1, radius=.1, shape="Esfera",
                      color=color, color_mid=color, color_end=color, texture="punto")
    cat = str(d.get("category", ""))
    return new_effect(str(d.get("name", "Mi efecto")), _V1_CATEGORIES.get(cat, USER_CATEGORY),
                      str(d.get("description", "")), [layer], max(1.0, min(60.0, v["lifetime"] * 2)))


def validate(d):
    """Valida un efecto completo y devuelve una copia limpia."""
    if not isinstance(d, dict):
        raise ValueError("El proyecto no contiene un efecto válido.")
    if "layers" not in d:
        return migrate_v1(d)
    if not isinstance(d["layers"], list) or not d["layers"]:
        raise ValueError("El efecto no tiene capas.")
    if len(d["layers"]) > MAX_LAYERS:
        raise ValueError(f"El efecto tiene demasiadas capas (máximo {MAX_LAYERS}).")
    out = new_effect(str(d.get("name") or "Efecto"), str(d.get("category") or USER_CATEGORY),
                     str(d.get("description") or ""), duration=check(DURATION, d.get("duration", 3)))
    for k in ("steps", "tips"):
        v = d.get(k, [])
        out[k] = [str(x) for x in v] if isinstance(v, list) else []
    if not isinstance(d.get("hits", []), list):
        raise ValueError("La lista de golpes no es válida.")
    for raw in d.get("hits", []):
        if not isinstance(raw, dict) or not isinstance(raw.get("id"), int) or raw["id"] < 1 or raw["id"] in {h["id"] for h in out["hits"]}:
            raise ValueError("Hay un golpe no válido en el combo.")
        out["hits"].append({"id": raw["id"], "name": str(raw.get("name") or f"Golpe {raw['id']}"),
                            **{k: check(HIT_PROPS[k], raw.get(k, HIT_PROPS[k].default)) for k in ("time", "shake", "stop", "flash", "chroma", "flash_time")}})
    ids = {h["id"] for h in out["hits"]}
    if not isinstance(d.get("sounds", []), list):
        raise ValueError("La lista de sonidos no es válida.")
    for i, raw in enumerate(d.get("sounds", []), 1):
        if not isinstance(raw, dict) or not isinstance(raw.get("clips"), list) or not raw["clips"] or not all(isinstance(c, str) and c for c in raw["clips"]):
            raise ValueError(f"El sonido {i} no es válido.")
        s = new_sound(raw["clips"], str(raw.get("name") or f"Sonido {i}"), **{k: raw[k] for k in SOUND_PROPS if k in raw})
        s["muted"], s["hit"] = bool(raw.get("muted", False)), raw.get("hit") if raw.get("hit") in ids else 0
        out["sounds"].append(s)
    out["backdrop"] = d.get("backdrop") if d.get("backdrop") in BACKDROPS else ""
    shots = d.get("camera", [])
    if not isinstance(shots, list) or len(shots) > 64:
        raise ValueError("Las tomas de cámara no son válidas.")
    for c in shots:
        if not isinstance(c, (list, tuple)) or len(c) != 5 or not all(isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x) for x in c):
            raise ValueError("Hay una toma de cámara no válida.")
        t, dist, height, pitch, yaw = map(float, c)
        out["camera"].append([min(60.0, max(0.0, t)), min(45.0, max(.8, dist)), min(30.0, max(-5.0, height)), min(88.0, max(-30.0, pitch)), min(720.0, max(-720.0, yaw))])
    out["camera"].sort(key=lambda c: c[0])
    out["layers"] = []
    for i, raw in enumerate(d["layers"], 1):
        if not isinstance(raw, dict):
            raise ValueError(f"La capa {i} no es válida.")
        if raw.get("render") == "Dragón":      # formato 7: el dragón era una geometría propia
            raw = dict(raw, render="Modelo 3D", model="Dragón")
        try:
            layer = new_layer(str(raw.get("name") or f"Capa {i}"), str(raw.get("note") or ""),
                              **{k: raw[k] for k in PROPS if k in raw})
        except ValueError as e:
            raise ValueError(f"Capa {i}: {e}") from None
        layer["visible"] = bool(raw.get("visible", True))
        layer["material"] = str(raw.get("material") or "")
        layer["hit"] = raw.get("hit") if raw.get("hit") in ids else 0
        out["layers"].append(layer)
    return out


def dumps(effect):
    # Los proyectos sin el punto intermedio aún se pueden abrir con VFX Studio 11.1.
    version = FORMAT_VERSION if any(l.get("size_mid_at", 0) for l in effect["layers"]) else 10
    return json.dumps({"format": FORMAT, "version": version, "effect": effect}, ensure_ascii=False, indent=2)


def loads(text):
    d = json.loads(text)
    if isinstance(d, dict) and d.get("format") == FORMAT:
        if isinstance(d.get("version"), (int, float)) and d["version"] > FORMAT_VERSION:
            raise ValueError("Este proyecto se creó con una versión más nueva de VFX Studio.")
        d = d.get("effect")
    return validate(d)


def write_atomic(path, text):
    """Escribe sin riesgo de dejar el archivo a medias si algo falla."""
    path = Path(path)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def load_file(path):
    return loads(Path(path).read_text(encoding="utf-8"))


def camera_at(shots, t):
    """Cámara (distancia, altura, inclinación, giro) en el instante t, con movimiento suave entre tomas."""
    if t <= shots[0][0]:
        return shots[0][1:]
    for a, b in zip(shots, shots[1:]):
        if t < b[0]:
            u = (t - a[0]) / max(b[0] - a[0], 1e-6)
            u = u * u * (3 - 2 * u)
            return [x + (y - x) * u for x, y in zip(a[1:], b[1:])]
    return shots[-1][1:]


# -------------------------------------------------------------- curva de tamaño
def size_curve_at(layer, u):
    """Escala relativa a la edad (0–1), igual a la vista GLSL y la gráfica."""
    u = max(0., min(1., float(u)))
    start, end, ease = layer["size_start"], layer["size_end"], layer["size_ease"]
    at = layer.get("size_mid_at", 0) / 100.
    if at > 0:
        mid = layer.get("size_mid", 1.)
        if u <= at:
            end, u = mid, u / at
        else:
            start, u = mid, (u - at) / (1 - at)
    return start + (end - start) * (1 - (1 - u) ** ease)


def size_curve_points(layer):
    """Muestrea cada segmento y conserva exactamente la clave intermedia al exportar."""
    at = layer.get("size_mid_at", 0) / 100.
    edges = (0., at, 1.) if at > 0 else (0., 1.)
    count = 32 if at > 0 else 8
    times = [a + (b - a) * k / count for a, b in zip(edges, edges[1:]) for k in range(count)] + [1.]
    return [(u, size_curve_at(layer, u)) for u in times]


def pulse_example():
    """Ejercicio original y editable: carga, pulso, onda y chispas."""
    burst = dict(emission="Ráfaga", explosiveness=1, lifetime_random=0, size_random=0, shape="Punto", gravity=0, speed=0)
    return new_effect("Pulso de resonancia", description="Ejercicio de combate: anticipación, impacto expansivo y disipación, con curva de tres puntos.",
        layers=[
            new_layer("01 · Núcleo de resonancia", "Solo esta capa y compara los tres tamaños. La clave intermedia crea la expansión y el colapso.",
                **dict(burst, amount=1, render="Esfera", texture="energia", blend="Aditiva", size=1.45, height=1.1, lifetime=1.2,
                       size_start=.15, size_mid_at=35, size_mid=1.8, size_end=.08, size_ease=1.4, fresnel=.8,
                       color="#e8ffff", color_mid="#52e4f1", color_end="#3864bd", emission_power=2.8, fade_in=.08, fade_out=.35)),
            new_layer("02 · Halo de impacto", "Empieza un poco después: marca el alcance. El núcleo sube y el halo lo rodea.",
                **dict(burst, amount=1, texture="anillo", render="Suelo", height=.09, delay=.32, lifetime=.85, size=3.2,
                       size_start=.12, size_mid_at=42, size_mid=1.6, size_end=.18, size_ease=2.2, fade_in=.02, fade_out=.38,
                       color="#e1ffff", color_mid="#5ce7dc", color_end="#2a5db7", emission_power=2.2)),
            new_layer("03 · Chispas cálidas", "El contraste cálido resalta la energía fría. Ajusta la velocidad al final.",
                **dict(burst, amount=65, direction="Hacia fuera", shape="Esfera", radius=.2, speed=5, speed_random=.7, gravity=1.5,
                       render="Estirada", texture="chispa", size=.1, height=1.1, delay=.38, lifetime=.9, lifetime_random=.6, size_random=.65,
                       size_start=1, size_end=0, fade_out=.5, color="#ffefc6", color_mid="#ffb64f", color_end="#935127", emission_power=3)),
            new_layer("04 · Residuo energético", "Queda un resplandor suave después del golpe; no debe competir con el núcleo.",
                **dict(burst, amount=1, texture="resplandor", height=1.05, delay=.48, lifetime=1.3, size=2.4, size_start=.7, size_end=1.5,
                       fade_in=.12, fade_out=.85, opacity=.26, color="#a5e9ff", color_mid="#49bce0", color_end="#35428c", emission_power=1.2))],
        duration=2.1, steps=["Aísla el núcleo y mira la gráfica de tamaño en «Aspecto y tamaño».",
            "Pausa y busca el punto intermedio al 35 %: la partícula alcanza su mayor escala. Cambia el momento a 70 % para retrasar el impacto.",
            "Activa la onda y las chispas. Sus retrasos dan ritmo al golpe; el residuo deja respirar el efecto.",
            "Reproduce a 0.25×, cambia un solo ajuste cada vez y guarda tu versión con un nombre nuevo."],
        tips=["Desactiva el punto intermedio (0 %) para comparar la antigua curva con el nuevo pulso.",
              "En otra capa prueba una escala intermedia menor que los extremos para crear un colapso.",
              "Exporta a Godot 4 y revisa la curva y la apariencia con el renderizador de tu proyecto."])


# ---------------------------------------------------------------- rendimiento
def layer_cost(l):
    """Píxeles cubiertos aproximados (m²) que pinta una capa en su peor momento."""
    mean = 1 - l["size_random"] / 2
    s0, s1 = l["size_start"], l["size_end"]
    peak_scale = max(s0, s1, l.get("size_mid", 0) if l.get("size_mid_at", 0) else 0)
    # Conservador para el pico: un pulso grande también puede provocar sobrecarga.
    scale_area = peak_scale ** 2 if l.get("size_mid_at", 0) else (s0 * s0 + s0 * s1 + s1 * s1) / 3
    area = (l["size"] * mean) ** 2 * scale_area
    if l["render"] == "Esfera":
        area *= 1.6
    elif l["render"] == "Arco":
        area *= .5 * l["thickness"] * l["arc"] / 360
    elif l["render"] == "Cinta":
        area = l["size"] * peak_scale * l["path_radius"] * l["path_length"] * 6
    elif l["render"] == "Modelo 3D":
        area = l["path_radius"] ** 2 * l["path_length"] * (1.2 if l["model"] == "Dragón" else .25) if l["path"] != "Ninguna" else (l["size"] * peak_scale) ** 2 * .6
    elif l["render"] == "Terreno":
        area *= .4
    elif l["render"] == "Estela":
        area = l["size"] * mean * peak_scale * (l["speed"] * l["stretch"] + .1)
    elif l["render"] == "Estirada":
        area = l["size"] * mean * peak_scale * (l["size"] * l["aspect"] + l["speed"] * l["stretch"])
    else:
        area *= l["aspect"] * (.4 if l["render"] == "Suelo" else 1)     # el suelo se ve en escorzo
        if l["render"] in ("Cilindro", "Tornado"):
            area *= (1 + l["taper"])
    alive = l["amount"] * (1 - l["lifetime_random"] / 2)
    return alive * area


def _peak(effect, costs):
    """Píxeles en el peor instante: los golpes de un combo no se dibujan todos a la vez."""
    spans = [(0, 1e9) if l["emission"] == "Continuo" else (l["delay"], l["delay"] + life_span(l)) for _, l in costs]
    return max((sum(c for (c, _), (a, b) in zip(costs, spans) if a <= t < b) for t, _ in spans), default=0)


def life_span(l):
    """Segundos entre la primera partícula que nace y la última que muere."""
    return l["lifetime"] * (2 - l["explosiveness"])


def performance(effect):
    """(nivel 0-3, resumen, consejos) para el medidor de la interfaz."""
    layers = [l for l in effect["layers"] if l["visible"]]
    count = sum(l["amount"] for l in layers)
    costs = [(layer_cost(l), l) for l in layers]
    fill = _peak(effect, costs)
    score = fill / 60 + count / 2500 + len(layers) / 30
    level = 0 if score < 1 else 1 if score < 2.2 else 2 if score < 4.5 else 3
    tips = []
    if costs:
        worst, l = max(costs, key=lambda c: c[0])
        if level and worst > fill * .4:
            tips.append(f"La capa «{l['name']}» es la que más pinta: reduce su tamaño o su cantidad.")
    if count > 2500:
        tips.append("Hay muchas partículas: prueba con menos y un poco más grandes.")
    if any(l["render"] in ("Esfera", "Cilindro") and l["amount"] > 20 for l in layers):
        tips.append("Hay geometría 3D repetida muchas veces: usa Cartel para las cantidades grandes.")
    if sum(l["amount"] for l in layers if l["render"] == "Modelo 3D" and l["model"] == "Dragón") > 2:
        tips.append("Cada dragón tiene 24 000 triángulos: usa uno o dos a la vez.")
    if any(l["opacity"] < .04 for l in layers):
        tips.append("Hay capas casi invisibles: cuestan igual que las visibles, quizá sobren.")
    return level, count, len(layers), tips


def particle_budget(effect, budget):
    """Crea una variante de densidad con un máximo de partículas configuradas.

    Reserva una partícula por capa (incluidas las ocultas, que Godot exporta),
    reparte el resto proporcionalmente y usa el resto mayor para no perder
    capacidad por redondeo. No modifica el original ni cambia el ritmo,
    materiales, sonidos o geometría. Es un presupuesto, no una medida de FPS.
    """
    layers = effect["layers"]
    if isinstance(budget, bool) or not isinstance(budget, int) or budget < len(layers):
        raise ValueError(f"El presupuesto mínimo es de {len(layers)} partículas (una por capa).")
    result = copy.deepcopy(effect)
    count = sum(l["amount"] for l in layers)
    if budget >= count:
        return result
    extra = budget - len(layers)
    available = count - len(layers)
    allocations = [divmod((l["amount"] - 1) * extra, available) for l in layers]
    remaining = extra - sum(q for q, _ in allocations)
    ranked = sorted(range(len(layers)), key=lambda i: (-allocations[i][1], i))
    bonus = set(ranked[:remaining])
    for i, layer in enumerate(result["layers"]):
        layer["amount"] = 1 + allocations[i][0] + (i in bonus)
    return result


# -------------------------------------------------------------- biblioteca propia
def user_dir():
    base = os.environ.get("VFX_STUDIO_HOME")
    if base:
        return Path(base)
    if sys.platform == "win32":
        return Path(os.environ.get("APPDATA", Path.home())) / "VFX Studio"
    return Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local/share")) / "vfx-studio"


def slug(name):
    return re.sub(r"[^\w\-]+", "_", name, flags=re.UNICODE).strip("_")[:60] or "efecto"


def user_effects():
    """Efectos propios como [(ruta, efecto)]. Ignora los archivos dañados."""
    out = []
    for p in sorted((user_dir() / "efectos").glob("*.vfx.json")):
        try:
            e = load_file(p)
        except (OSError, ValueError, KeyError):
            continue
        e["category"] = USER_CATEGORY
        out.append((p, e))
    return out


def save_user_effect(effect):
    folder = user_dir() / "efectos"
    folder.mkdir(parents=True, exist_ok=True)
    e = copy.deepcopy(effect)
    e["category"] = USER_CATEGORY
    path = folder / f"{slug(e['name'])}.vfx.json"
    write_atomic(path, dumps(e))
    return path


def user_materials():
    try:
        d = json.loads((user_dir() / "materiales.json").read_text(encoding="utf-8"))
        return [m for m in d if isinstance(m, dict) and isinstance(m.get("name"), str) and _valid_values(m.get("values"))]
    except (OSError, ValueError, TypeError):
        return []


def _valid_values(v):
    try:
        for k, x in v.items():
            check(PROPS[k], x)
        return True
    except (AttributeError, KeyError, ValueError):
        return False


def save_user_material(material):
    folder = user_dir()
    folder.mkdir(parents=True, exist_ok=True)
    mats = [m for m in user_materials() if m["name"] != material["name"]] + [material]
    write_atomic(folder / "materiales.json", json.dumps(mats, ensure_ascii=False, indent=2))


# ----------------------------------------------------- herramientas de efecto
def shift_hue(effect, degrees):
    """Gira el tono de todas las capas. Los grises y blancos no cambian."""
    import colorsys
    for l in effect["layers"]:
        for k in ("color", "color_mid", "color_end"):
            r, g, b = (int(l[k][i:i + 2], 16) / 255 for i in (1, 3, 5))
            h, s, v = colorsys.rgb_to_hsv(r, g, b)
            rgb = colorsys.hsv_to_rgb((h + degrees / 360) % 1, s, v)
            l[k] = "#" + "".join(f"{round(c * 255):02x}" for c in rgb)


def scale(effect, factor):
    """Cambia la escala física del efecto sin alterar su aspecto ni su ritmo."""
    for c in effect["camera"]:
        c[1], c[2] = min(45.0, c[1] * factor), min(30.0, c[2] * factor)
    for l in effect["layers"]:
        for k in ("size", "radius", "shape_height", "height", "pos_x", "pos_z", "speed", "gravity", "turbulence", "terrain_depth", "terrain_rim"):
            p = PROPS[k]
            l[k] = min(p.hi, max(p.lo, l[k] * factor))
        p = PROPS["turbulence_scale"]
        l["turbulence_scale"] = min(p.hi, max(p.lo, l["turbulence_scale"] / factor))


# ----------------------------------------------------------------- combos
def can_be_hit(effect):
    """Solo los efectos con principio y final pueden ser un golpe."""
    return all(l["emission"] == "Ráfaga" for l in effect["layers"])


def _fit_duration(effect):
    end = max([l["delay"] + life_span(l) for l in effect["layers"] if l["emission"] == "Ráfaga"] + [0])
    effect["duration"] = min(DURATION.hi, max(effect["duration"], round(end + .3, 2)))


def insert_hit(effect, prefab, time, name=None, x=0.0, y=0.0, z=0.0, yaw=0.0, roll=0.0, scale_by=1.0, hue=0.0, shake=.2, stop=.05, flash=0.0, chroma=0.0, flash_time=.07, strict=True):
    """Añade una copia de `prefab` como golpe en el instante `time`. Devuelve los id nuevos.

    Si el prefab ya es un combo, sus golpes se conservan, desplazados. Con strict=False también
    admite efectos continuos (portales, auras): se mezclan sin crear un golpe.
    """
    loose = not can_be_hit(prefab)
    if strict and loose:
        raise ValueError(f"«{prefab['name']}» es un efecto continuo y no puede ser un golpe. Elige uno en modo Ráfaga.")
    if len(effect["layers"]) + len(prefab["layers"]) > MAX_LAYERS:
        raise ValueError(f"El efecto superaría el máximo de {MAX_LAYERS} capas.")
    p = copy.deepcopy(prefab)
    if scale_by != 1:
        scale(p, scale_by)
    if hue:
        shift_hue(p, hue)
    nid = max([h["id"] for h in effect["hits"]], default=0) + 1
    if p["hits"]:
        ids = {h["id"]: nid + i for i, h in enumerate(p["hits"])}
        hits = [dict(h, id=ids[h["id"]], time=min(60.0, h["time"] + time)) for h in p["hits"]]
    elif loose:
        ids, hits = {}, []
    else:
        ids = {}
        hits = [dict(id=nid, name=name or p["name"], time=float(time), shake=float(shake), stop=float(stop), flash=float(flash), chroma=float(chroma), flash_time=float(flash_time))]
    first = 0 if loose else hits[0]["id"]
    a = math.radians(yaw)
    for l in p["layers"]:
        px, pz = l["pos_x"], l["pos_z"]
        moved = dict(pos_x=x + px * math.cos(a) + pz * math.sin(a), pos_z=z - px * math.sin(a) + pz * math.cos(a), height=l["height"] + y,
                     yaw=l["yaw"] + yaw, delay=l["delay"] + time, roll=l["roll"] + (roll if l["render"] == "Arco" else 0))
        moved["yaw"] = (moved["yaw"] + 180) % 360 - 180
        moved["roll"] = (moved["roll"] + 180) % 360 - 180
        l.update({k: min(PROPS[k].hi, max(PROPS[k].lo, float(v))) for k, v in moved.items()})
        l["hit"] = ids.get(l["hit"], first)
    for s in p["sounds"]:
        s["time"] = min(60.0, s["time"] + float(time))
        s["hit"] = ids.get(s["hit"], first)
    effect["sounds"] += p["sounds"]
    effect["layers"] += p["layers"]
    effect["hits"] = sorted(effect["hits"] + hits, key=lambda h: h["time"])
    if loose:
        effect["duration"] = max(effect["duration"], p["duration"])
    _fit_duration(effect)
    return [h["id"] for h in hits]


def move_hit(effect, ident, time):
    """Cambia el momento de un golpe y arrastra todas sus capas."""
    h = next(h for h in effect["hits"] if h["id"] == ident)
    own = [l for l in effect["layers"] if l["hit"] == ident]
    # Una carga previa puede empezar antes del contacto: no puede quedar antes de 0.
    delta = max(time - h["time"], -min([l["delay"] for l in own] + [h["time"]]))
    h["time"] = max(0.0, h["time"] + delta)
    for s in effect["sounds"]:
        if s["hit"] == ident:
            s["time"] = min(60.0, max(0.0, s["time"] + delta))
    for l in own:
        l["delay"] = min(PROPS["delay"].hi, max(0.0, l["delay"] + delta))
    effect["hits"].sort(key=lambda h: h["time"])
    _fit_duration(effect)


def remove_hit(effect, ident):
    rest = [l for l in effect["layers"] if l["hit"] != ident]
    if not rest:
        raise ValueError("El efecto necesita al menos una capa.")
    effect["layers"] = rest
    effect["sounds"] = [s for s in effect["sounds"] if s["hit"] != ident]
    effect["hits"] = [h for h in effect["hits"] if h["id"] != ident]
