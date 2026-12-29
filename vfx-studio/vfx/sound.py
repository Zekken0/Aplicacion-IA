"""Sonido: biblioteca, combinaciones, reproducción y mezcla.

Los audios son archivos aparte. El efecto solo guarda cuáles suenan, cuándo y
cómo; así el mismo sonido sirve para muchos efectos.
"""
import json
import math
import random
import shutil
import threading
import wave
from collections import OrderedDict
from pathlib import Path

import numpy as np

from . import model

try:
    import miniaudio
except Exception:           # sin la biblioteca nativa la app funciona, pero en silencio
    miniaudio = None

RATE, MAX_VOICES = 44100, 40
IMPORTABLE = (".wav", ".ogg", ".mp3", ".flac")
OWN = "Mis sonidos"


class Library:
    """Familias de sonidos incluidas y audios importados por el usuario."""

    def __init__(self, folder):
        self.folder = Path(folder)
        self.families = json.loads((self.folder / "index.json").read_text(encoding="utf-8"))
        self.clips = {c["id"]: dict(c, path=self.folder / c["file"], loop=f["loop"], family=f["id"], label=f"{f['name']} {i}")
                      for f in self.families for i, c in enumerate(f["clips"], 1)}
        self.by_id = {f["id"]: f for f in self.families}
        self.categories = list(OrderedDict.fromkeys(f["category"] for f in self.families))
        self._data = OrderedDict()
        self.reload_own()

    # ---------------------------------------------------------- importados
    @staticmethod
    def own_dir():
        return model.user_dir() / "sonidos"

    def reload_own(self):
        self.own = []
        for k in [k for k in self.clips if k.startswith("mio/")]:
            del self.clips[k]
        meta = self._own_meta()
        for p in sorted(self.own_dir().glob("*")) if self.own_dir().is_dir() else []:
            if p.suffix.lower() in IMPORTABLE and p.name in meta:
                c = dict(id=f"mio/{p.name}", file=p.name, path=p, loop=False, family="", label=p.stem, seconds=meta[p.name][0], peak=meta[p.name][1])
                self.clips[c["id"]] = c
                self.own.append(c)

    def _own_meta(self):
        try:
            d = json.loads((self.own_dir() / "sonidos.json").read_text(encoding="utf-8"))
            return {str(k): (float(v[0]), float(v[1])) for k, v in d.items()}
        except (OSError, ValueError, TypeError, AttributeError, IndexError):
            return {}

    def import_file(self, path):
        """Copia un audio a la biblioteca propia y devuelve su identificador."""
        path = Path(path)
        if path.suffix.lower() not in IMPORTABLE:
            raise ValueError("Formato no compatible. Usa WAV, OGG, MP3 o FLAC.")
        data = decode(path)
        if len(data) < RATE // 50:
            raise ValueError("El audio está vacío o es demasiado corto.")
        if len(data) > RATE * 120:
            raise ValueError("El audio dura más de 2 minutos. Recórtalo antes de importarlo.")
        folder = self.own_dir()
        folder.mkdir(parents=True, exist_ok=True)
        stem, n = model.slug(path.stem), 2
        target = folder / (stem + path.suffix.lower())
        while target.exists():
            target, n = folder / f"{stem}_{n}{path.suffix.lower()}", n + 1
        shutil.copyfile(path, target)
        meta = self._own_meta()
        meta[target.name] = (round(len(data) / RATE, 3), strongest(data))
        model.write_atomic(folder / "sonidos.json", json.dumps(meta, ensure_ascii=False, indent=1))
        self.reload_own()
        return f"mio/{target.name}"

    # --------------------------------------------------------------- datos
    def data(self, clip):
        """Muestras mono en float32, con una pequeña memoria de los últimos usados."""
        if clip in self._data:
            self._data.move_to_end(clip)
            return self._data[clip]
        x = decode(self.clips[clip]["path"])
        self._data[clip] = x
        while sum(len(d) for d in self._data.values()) > RATE * 400 and len(self._data) > 1:
            self._data.popitem(last=False)
        return x

    def family_clips(self, ident):
        return [c["id"] for c in self.by_id[ident]["clips"]]

    def label(self, clip):
        return self.clips[clip]["label"] if clip in self.clips else f"{clip} (no encontrado)"


def decode(path):
    if miniaudio is None:
        raise ValueError("Falta el componente de audio.")
    try:
        d = miniaudio.decode(Path(path).read_bytes(), output_format=miniaudio.SampleFormat.FLOAT32, nchannels=1, sample_rate=RATE)
    except miniaudio.MiniaudioError as e:
        raise ValueError(f"No se pudo leer el audio: {e}") from None
    return np.frombuffer(d.samples, dtype=np.float32).copy()


def strongest(x):
    w = max(1, min(len(x), RATE // 50))
    e = np.convolve(x * x, np.ones(w, np.float32) / w, "same")
    return round(float(np.flatnonzero(e >= e.max() * .7)[0]) / RATE, 3) if e.max() > 0 else 0.0


# ------------------------------------------------------------- programación
def choose(s, index, cycle, library, speed=1.0):
    """Variante, tono y volumen de una repetición. Igual para la misma repetición siempre."""
    clips = [c for c in s["clips"] if c in library.clips]
    if not clips:
        return None
    rng = random.Random(f"{index}:{cycle}:{len(clips)}")
    clip = clips[rng.randrange(len(clips))]
    pitch = s["pitch"] * (1 + rng.uniform(-1, 1) * s["pitch_random"])
    gain = 10 ** ((s["volume"] - rng.random() * s["volume_random"]) / 20)
    # El arranque se adelanta para que el pico caiga en el momento elegido.
    lead = library.clips[clip]["peak"] / pitch * speed if s["anchor"] == "Pico" and s["mode"] == "Una vez" else 0.0
    return clip, pitch, gain, s["time"] - lead


def events(effect, old, new, library, include_start=False, speed=1.0):
    """Sonidos que deben arrancar en (old, new]: [(índice, clip, tono, volumen, segundo inicial)]."""
    d, out = max(.1, effect["duration"]), []
    first = int(old // d)
    for cycle in range(first, int(new // d) + 2):
        for i, s in enumerate(effect["sounds"]):
            if s["muted"]:
                continue
            c = choose(s, i, cycle, library, speed)
            if not c:
                continue
            clip, pitch, gain, at = c
            skip = max(0.0, -at) * pitch / speed           # no cabe antes del inicio: se salta esa parte
            t = cycle * d + max(0.0, at)
            if old < t <= new or (include_start and t == old):
                out.append((i, clip, pitch, gain, skip))
    return out


_shared = None


def shared():
    """Biblioteca única de la aplicación."""
    global _shared
    if _shared is None:
        import sys
        _shared = Library(Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent)) / "data" / "sounds")
    return _shared


class Voice:
    def __init__(self, data, pitch, gain, loop, fade_in, fade_out, length, skip=0.0, tag=None):
        self.data, self.pitch, self.gain, self.loop, self.tag = data, pitch, gain, loop, tag
        self.pos, self.age = skip * RATE, 0
        self.fi, self.fo = int(fade_in * RATE), max(int(fade_out * RATE), 1)
        natural = math.inf if loop else max(0.0, (len(data) - self.pos) / pitch)
        self.total = min(natural, length * RATE) if length > 0 else natural

    def stop(self, fade=.03):
        self.fo = max(1, int(fade * RATE))
        self.total = min(self.total, self.age + self.fo)

    def render(self, n):
        """Siguientes n muestras (con interpolación lineal) o None si terminó."""
        left = self.total - self.age
        if left <= 0:
            return None
        idx = self.pos + np.arange(n) * self.pitch
        size = len(self.data)
        if self.loop:
            idx %= size
            i = idx.astype(np.int64)
            j = (i + 1) % size
            ok = 1.0
        else:
            i = np.minimum(idx.astype(np.int64), size - 1)
            j = np.minimum(i + 1, size - 1)
            ok = idx < size - 1
        f = (idx - np.floor(idx)).astype(np.float32)
        out = (self.data[i] * (1 - f) + self.data[j] * f) * ok * self.gain
        t = self.age + np.arange(n)
        if self.age < self.fi:
            out = out * np.minimum(1, t / self.fi)
        if self.total < math.inf and left < n + self.fo:
            out = out * np.clip((self.total - t) / self.fo, 0, 1)
        self.pos += n * self.pitch
        if self.loop:
            self.pos %= size
        self.age += n
        return out


def make_voice(library, s, index, clip, pitch, gain, skip):
    return Voice(library.data(clip), pitch, gain, s["mode"] == "Bucle", s["fade_in"], s["fade_out"], s["length"], skip, index)


def limit(x):
    """Limitador suave: por debajo de 0.7 no toca nada."""
    a = np.abs(x)
    return np.where(a <= .7, x, np.sign(x) * (.7 + .3 * np.tanh((a - .7) / .3)))


def mixdown(effect, library, seconds=None):
    """Mezcla de un ciclo completo, con las colas. Devuelve float32 mono."""
    d = effect["duration"]
    total = int((seconds or d + 3) * RATE)
    out = np.zeros(total, np.float32)
    for i, s in enumerate(effect["sounds"]):
        c = None if s["muted"] else choose(s, i, 0, library)
        if not c:
            continue
        clip, pitch, gain, at = c
        v = make_voice(library, s, i, clip, pitch, gain, max(0.0, -at) * pitch)
        start = int(max(0.0, at) * RATE)
        if v.loop:                               # el bucle termina con el ciclo
            v.total = min(v.total, max(1, d * RATE - start))
        n = total - start if v.total == math.inf else min(total - start, int(v.total) + 1)
        if n > 0:
            out[start:start + n] += v.render(n).astype(np.float32)
    return limit(out).astype(np.float32)


def write_wav(path, samples):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())


class Player:
    """Mezclador en tiempo real. Si no hay dispositivo de audio, no hace nada."""

    def __init__(self, library):
        self.library, self.volume, self.muted = library, .8, False
        self.voices, self.lock, self.device, self.error = [], threading.Lock(), None, ""
        self.missing, self.peak = set(), 0.0      # peak: nivel máximo enviado, para diagnóstico

    def open(self):
        if self.device or self.error:
            return bool(self.device)
        if miniaudio is None:
            self.error = "Falta el componente de audio."
            return False
        B = miniaudio.Backend
        # Si el sistema de audio habitual falla, se prueban los alternativos de Windows.
        for backends in ([], [B.DSOUND], [B.WINMM]):
            try:
                device = miniaudio.PlaybackDevice(output_format=miniaudio.SampleFormat.FLOAT32, nchannels=2, sample_rate=RATE, buffersize_msec=30, backends=backends)
                stream = self._stream()
                next(stream)
                device.start(stream)
                self.device, self.error = device, ""
                return True
            except Exception as e:
                self.error = self.error or str(e) or type(e).__name__
        return False

    def close(self):
        device, self.device = self.device, None
        self.error = self.error or "cerrado"      # no se vuelve a abrir
        if device:
            device.close()

    def _stream(self):
        frames = yield b""
        while True:
            frames = yield self.mix(frames).tobytes()

    def mix(self, n):
        out = np.zeros(n, np.float32)
        with self.lock:
            alive = []
            for v in self.voices:
                x = v.render(n)
                if x is not None:
                    out += x
                    alive.append(v)
            self.voices = alive
        out = limit(out * (0.0 if self.muted else self.volume))
        self.peak = max(self.peak, float(np.abs(out).max(initial=0)))
        return np.repeat(out.astype(np.float32), 2)

    def add(self, voice):
        if not self.open():
            return
        with self.lock:
            self.voices.append(voice)
            if len(self.voices) > MAX_VOICES:           # se sacrifica la más antigua que no sea bucle
                self.voices.pop(next((i for i, v in enumerate(self.voices) if not v.loop), 0))

    def audition(self, clip, volume=0.0, pitch=1.0):
        """Escuchar un sonido suelto, cortando la escucha anterior."""
        with self.lock:
            for v in self.voices:
                if v.tag == "prueba":
                    v.stop()
        c = self.library.clips.get(clip)
        if c:
            self.add(Voice(self.library.data(clip), pitch, 10 ** (volume / 20), c["loop"], 0, .4, 4 if c["loop"] else 0, tag="prueba"))

    def advance(self, effect, old, new, include_start=False, allowed=None, speed=1.0):
        """Dispara lo que toca entre dos instantes. `allowed`: golpes audibles o None = todos."""
        for i, clip, pitch, gain, skip in events(effect, old, new, self.library, include_start, speed):
            s = effect["sounds"][i]
            if allowed is not None and s["hit"] not in allowed:
                continue
            if s["mode"] == "Bucle" and s["length"] <= 0 and any(v.tag == i and v.loop for v in self.voices):
                continue                                 # el bucle ya está sonando
            try:
                self.add(make_voice(self.library, s, i, clip, pitch, gain, skip))
            except (OSError, ValueError):
                self.missing.add(clip)

    def refresh(self, effect):
        """Aplica al momento los cambios sobre los bucles que ya suenan."""
        with self.lock:
            for v in self.voices:
                if v.loop and isinstance(v.tag, int):
                    s = effect["sounds"][v.tag] if v.tag < len(effect["sounds"]) else None
                    if s is None or s["muted"] or s["mode"] != "Bucle":
                        v.stop(.1)
                    else:
                        v.gain, v.pitch = 10 ** (s["volume"] / 20), s["pitch"]

    def silence(self, fade=.08):
        with self.lock:
            for v in self.voices:
                if v.tag != "prueba":
                    v.stop(fade)


# ------------------------------------------------------------ combinaciones
# (familia, desplazamiento respecto al golpe, ajustes)
def _r(desc, *parts):
    return dict(description=desc, parts=parts)


RECIPES = {
    "Tajo ligero": _r("Silbido y choque breve.", ("tajo_rapido", -.04, dict(volume=-5)), ("cuchilla", 0, dict(volume=-7))),
    "Tajo de espada": _r("Hoja, contacto y brillo metálico.", ("tajo_espada", -.05, dict(volume=-3)), ("golpe_carne", 0, dict(volume=-5)), ("metal_vibrante", .02, dict(volume=-20, anchor="Inicio"))),
    "Tajo pesado": _r("Aire, golpe grave y cola metálica.", ("tajo_pesado", -.08, dict(volume=-3, pitch=.75)), ("golpe_estallido", 0, dict(volume=-3, pitch=.85)), ("golpe_fuerte", 0, dict(volume=-4)), ("grave_profundo", 0, dict(volume=-7))),
    "Tajo de tinta": _r("Hoja rápida, pincel mojado y un fondo viscoso.", ("tajo_rapido", -.05, dict(volume=-3)), ("pincelada", -.02, dict(volume=-4, pitch=1.25)), ("viscoso", .03, dict(volume=-11, pitch=.8))),
    "Erupción de tinta": _r("El suelo revienta: graves, roca, líquido y sombra.", ("explosion_grave", 0, dict(volume=-1)), ("roca_romper", .02, dict(volume=-3)), ("magia_oscura", 0, dict(volume=-6, pitch=.8)), ("agua_salpicar", .04, dict(volume=-8, pitch=.7)), ("roca_caer", .35, dict(volume=-11))),
    "Tajo de agua": _r("Hoja envuelta en una ola.", ("tajo_espada", -.05, dict(volume=-6)), ("agua_hechizo", 0, dict(volume=-3)), ("agua_salpicar", .06, dict(volume=-7))),
    "Tajo de fuego": _r("Hoja en llamas.", ("tajo_pesado", -.06, dict(volume=-6)), ("fuego_soplo", 0, dict(volume=-3)), ("fuego_hechizo", 0, dict(volume=-5))),
    "Flor que estalla": _r("Naturaleza corrupta que se abre.", ("magia_naturaleza", 0, dict(volume=-2, pitch=.85)), ("viscoso", .03, dict(volume=-9, pitch=.8)), ("onda_expansiva", 0, dict(volume=-9, anchor="Inicio"))),
    "Estocada": _r("Silbido agudo y punzada.", ("bambu", -.05, dict(volume=-4, pitch=1.2)), ("cuchilla", 0, dict(volume=-3)), ("golpe_medio", 0, dict(volume=-8))),
    "Choque de armas": _r("Metal, chispas y vibración: bloqueos y desvíos.", ("choque_espadas", 0, dict(volume=-1)), ("choque_agudo", .01, dict(volume=-7, pitch=1.15)), ("metal_vibrante", .03, dict(volume=-15, anchor="Inicio"))),
    "Puñetazo": _r("Golpe corto con aire.", ("bambu", -.05, dict(volume=-9)), ("golpe_medio", 0, dict(volume=-1))),
    "Remate": _r("Aspiración, estallido y subgraves.", ("aspiracion", -.03, dict(volume=-8, pitch_random=0)), ("golpe_estallido", 0, dict(volume=0, pitch=.8)), ("explosion_crujiente", .01, dict(volume=-5)), ("grave_profundo", 0, dict(volume=-3)), ("onda_expansiva", .04, dict(volume=-10, anchor="Inicio"))),
    "Explosión pequeña": _r("Estallido seco con algo de cuerpo.", ("petardazo", 0, dict(volume=-3)), ("explosion_crujiente", .01, dict(volume=-6, pitch=1.2))),
    "Explosión grande": _r("Cuatro capas: ataque, cuerpo, graves y escombros.", ("explosion_crujiente", 0, dict(volume=-1)), ("explosion_grande", .02, dict(volume=-4)), ("grave_profundo", 0, dict(volume=-4)), ("roca_caer", .45, dict(volume=-13, anchor="Inicio"))),
    "Impacto en el suelo": _r("Roca, tierra y peso.", ("tierra_hechizo", 0, dict(volume=-3)), ("roca_romper", .02, dict(volume=-4)), ("grave_profundo", 0, dict(volume=-4)), ("roca_caer", .35, dict(volume=-10, anchor="Inicio"))),
    "Roca que brota": _r("Suelo que se abre.", ("roca_romper", 0, dict(volume=-3)), ("roca_golpe", .02, dict(volume=-5)), ("roca_caer", .15, dict(volume=-12, anchor="Inicio"))),
    "Impacto de fuego": _r("Llamarada y golpe.", ("fuego_hechizo", 0, dict(volume=-2)), ("fuego_soplo", .02, dict(volume=-8))),
    "Impacto de hielo": _r("Congelación y fragmentos.", ("hielo_hechizo", 0, dict(volume=-3)), ("hielo_romper", .03, dict(volume=-6)), ("cristal_caer", .2, dict(volume=-15, anchor="Inicio"))),
    "Impacto eléctrico": _r("Descarga y chasquido.", ("rayo_hechizo", 0, dict(volume=-3)), ("rayo_zap", 0, dict(volume=-6))),
    "Rayo del cielo": _r("Chasquido, trueno y graves.", ("rayo_explosion", 0, dict(volume=-3)), ("rayo_zap", 0, dict(volume=-4)), ("trueno", .05, dict(volume=-4)), ("grave_profundo", 0, dict(volume=-6))),
    "Impacto de agua": _r("Ola y salpicadura.", ("agua_hechizo", 0, dict(volume=-3)), ("agua_salpicar", .05, dict(volume=-6))),
    "Impacto de viento": _r("Ráfaga con empuje.", ("viento_hechizo", 0, dict(volume=-3)), ("onda_expansiva", 0, dict(volume=-9, anchor="Inicio"))),
    "Impacto mágico": _r("Conjuro con brillo.", ("magia_conjuro", 0, dict(volume=-3)), ("brillo", .05, dict(volume=-12)), ("golpe_estallido", 0, dict(volume=-9))),
    "Impacto sagrado": _r("Campana, luz y peso.", ("campana", 0, dict(volume=-5, pitch_random=0)), ("magia_bendicion", .02, dict(volume=-6)), ("golpe_estallido", 0, dict(volume=-7))),
    "Impacto oscuro": _r("Gravedad y sombra.", ("gravedad", 0, dict(volume=-3, pitch=.7)), ("magia_oscura", 0, dict(volume=-8)), ("grave_profundo", 0, dict(volume=-4))),
    "Cristal roto": _r("Barreras y espacio que se rompe.", ("cristal_romper", 0, dict(volume=-2)), ("cristal_caer", .12, dict(volume=-10, anchor="Inicio")), ("onda_expansiva", 0, dict(volume=-10, anchor="Inicio"))),
    "Desintegración digital": _r("Datos que se deshacen.", ("pem", 0, dict(volume=-5, pitch=1.2)), ("cristal_romper", 0, dict(volume=-9, pitch=1.3)), ("brillo", .1, dict(volume=-13))),
    "Láser": _r("Disparo de energía.", ("laser_grande", 0, dict(volume=-3)), ("grave_profundo", 0, dict(volume=-9))),
    "Carga corta": _r("Medio segundo de tensión que termina en el momento elegido.", ("carga_corta", 0, dict(volume=-9, pitch_random=0))),
    "Carga larga": _r("Un segundo de tensión para técnicas definitivas.", ("carga_larga", 0, dict(volume=-8, pitch_random=0))),
    "Desenvainar": _r("Preparación con acero.", ("desenvainar", 0, dict(volume=-5))),
    "Ambiente: hoguera": _r("Crepitar en bucle.", ("fuego_bucle", 0, dict(mode="Bucle", volume=2, fade_in=.4, fade_out=.6))),
    "Ambiente: aura": _r("Energía en bucle.", ("energia_bucle", 0, dict(mode="Bucle", volume=-2, fade_in=.6, fade_out=.6))),
    "Ambiente: viento": _r("Viento en bucle.", ("viento_bucle", 0, dict(mode="Bucle", volume=0, fade_in=.6, fade_out=.8))),
}


def build(library, recipe, time=0.0, hit=0, volume=0.0, pitch=1.0):
    """Convierte una combinación en entradas de sonido alrededor de `time`."""
    out = []
    for family, offset, extra in RECIPES[recipe]["parts"]:
        v = dict(extra)
        v["volume"] = max(-40.0, min(12.0, v.get("volume", 0) + volume))
        v["pitch"] = max(.25, min(4.0, v.get("pitch", 1) * pitch))
        s = model.new_sound(library.family_clips(family), library.by_id[family]["name"], time=max(0.0, min(60.0, time + offset)), **v)
        s["hit"] = hit
        out.append(s)
    return out
