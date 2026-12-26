"""Modelo de datos: un efecto es una lista de capas (emisores)."""
import copy
import json
import math
import os
import re
import sys
from pathlib import Path

from .properties import DURATION, PROPS

FORMAT, FORMAT_VERSION = "vfx-studio", 2
MAX_LAYERS = 24
CATEGORIES = ["Aventura y entorno", "Magia y fantasía", "Elementos", "Combate e impacto", "Ciencia ficción"]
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
    layer.update(name=name, note=note, visible=True, material="")
    return layer


def new_effect(name="Efecto nuevo", category=USER_CATEGORY, description="", layers=None, duration=3.0, **extra):
    e = {"name": name, "category": category, "description": description, "duration": float(duration),
         "steps": [], "tips": [], "layers": layers or [new_layer("Partículas")]}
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
    out["layers"] = []
    for i, raw in enumerate(d["layers"], 1):
        if not isinstance(raw, dict):
            raise ValueError(f"La capa {i} no es válida.")
        try:
            layer = new_layer(str(raw.get("name") or f"Capa {i}"), str(raw.get("note") or ""),
                              **{k: raw[k] for k in PROPS if k in raw})
        except ValueError as e:
            raise ValueError(f"Capa {i}: {e}") from None
        layer["visible"] = bool(raw.get("visible", True))
        layer["material"] = str(raw.get("material") or "")
        out["layers"].append(layer)
    return out


def dumps(effect):
    return json.dumps({"format": FORMAT, "version": FORMAT_VERSION, "effect": effect}, ensure_ascii=False, indent=2)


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


# ---------------------------------------------------------------- rendimiento
def layer_cost(l):
    """Píxeles cubiertos aproximados (m²) que pinta una capa en su peor momento."""
    mean = 1 - l["size_random"] / 2
    s0, s1 = l["size_start"], l["size_end"]
    area = (l["size"] * mean) ** 2 * (s0 * s0 + s0 * s1 + s1 * s1) / 3
    if l["render"] == "Esfera":
        area *= 1.6
    elif l["render"] == "Estela":
        area = l["size"] * mean * max(s0, s1) * (l["speed"] * l["stretch"] + .1)
    elif l["render"] == "Estirada":
        area = l["size"] * mean * max(s0, s1) * (l["size"] * l["aspect"] + l["speed"] * l["stretch"])
    else:
        area *= l["aspect"] * (.4 if l["render"] == "Suelo" else 1)     # el suelo se ve en escorzo
        if l["render"] == "Cilindro":
            area *= (1 + l["taper"])
    alive = l["amount"] * (1 - l["lifetime_random"] / 2)
    return alive * area


def performance(effect):
    """(nivel 0-3, resumen, consejos) para el medidor de la interfaz."""
    layers = [l for l in effect["layers"] if l["visible"]]
    count = sum(l["amount"] for l in layers)
    costs = [(layer_cost(l), l) for l in layers]
    fill = sum(c for c, _ in costs)
    score = fill / 60 + count / 2500 + len(layers) / 14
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
    if any(l["opacity"] < .04 for l in layers):
        tips.append("Hay capas casi invisibles: cuestan igual que las visibles, quizá sobren.")
    return level, count, len(layers), tips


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
    for l in effect["layers"]:
        for k in ("size", "radius", "shape_height", "height", "speed", "gravity", "turbulence"):
            p = PROPS[k]
            l[k] = min(p.hi, max(p.lo, l[k] * factor))
        p = PROPS["turbulence_scale"]
        l["turbulence_scale"] = min(p.hi, max(p.lo, l["turbulence_scale"] / factor))
