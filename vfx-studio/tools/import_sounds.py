"""Convierte los sonidos CC0 descargados en la biblioteca de la app (data/sounds).

Uso:  python tools/import_sounds.py <carpeta con un directorio por paquete>
Orígenes y autores en data/CREDITOS.md. Necesita numpy, scipy, soundfile y ffmpeg.
"""
import io
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

SRC, OUT, RATE = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "data" / "sounds", 44100
B = "150-combat-sound-effects/"
SW, SK = "20-sword-sound-effects-attacks-and-clashes/", "fantasy-weapons-and-apparel-sfx-library/sword-knife-clash-"
SF, R80, C1, C2, BF = "sci-fi-sounds/", "80-cc0-rpg-sfx/", "100-cc0-sfx/", "100-cc0-sfx-2/sfx100v2_", "75-cc0-breaking-falling-hit-sfx/bfh1_"
FW, WA = "25-cc0-bang-firework-sfx/", "40-cc0-water-splash-slime-sfx/"
ESP, GOL, EXP, FUE, HIE, RAY, AGU, VIE, TIE, MAG, SCI, AMB, TEN = (
    "Espadas y filos", "Golpes e impactos", "Explosiones", "Fuego", "Hielo y cristal", "Electricidad", "Agua", "Viento", "Tierra y rocas",
    "Magia", "Ciencia ficción", "Ambiente (bucles)", "Tensión y graves")


def F(ident, name, cat, desc, files, loop=False, limit=0.0, start=0.0):
    return dict(id=ident, name=name, category=cat, description=desc, files=files if isinstance(files, list) else [files], loop=loop, limit=limit, start=start)


FAMILIES = [
    # ------------------------------------------------------------ espadas
    F("tajo_rapido", "Tajo rápido", ESP, "Silbido corto de la hoja. Va un instante antes del contacto.", ["swishes-sound-pack/swish-%d" % i for i in range(1, 9)]),
    F("tajo_pesado", "Tajo pesado", ESP, "Aire desplazado por un arma grande.", ["rpg-sound-pack/swing", "rpg-sound-pack/swing2", "rpg-sound-pack/swing3", "swishes-sound-pack/swish-9", "swishes-sound-pack/swish-11"]),
    F("tajo_espada", "Corte de espada", ESP, "Hoja con brillo metálico.", [SW + "sword.%d" % i for i in range(1, 11)]),
    F("bambu", "Vara veloz", ESP, "Silbido seco para lanzas, bastones y puños.", ["swish-bamboo-stick-weapon-swhoshes/swosh-%02d" % i for i in (1, 5, 9, 14, 20, 27, 33, 40)]),
    F("choque_espadas", "Choque de espadas", ESP, "Metal contra metal: bloqueos y desvíos.", [SW + "sword_clash.%d" % i for i in range(1, 11)]),
    F("choque_agudo", "Choque agudo", ESP, "Choque real de hojas finas, muy brillante.", [SK + "%02d" % i for i in (1, 4, 8, 12, 17, 22, 28, 35)]),
    F("desenvainar", "Desenvainar", ESP, "Anticipación antes de una técnica.", ["rpg-sound-pack/sword-unsheathe"] + ["rpg-sound-pack/sword-unsheathe%d" % i for i in (2, 3, 4, 5)]),
    F("cuchilla", "Cuchilla", ESP, "Corte pequeño de daga.", [R80 + "blade_0%d" % i for i in (1, 2, 3)] + [B + "knife_slice_*", B + "knife_slice2_*"]),
    F("metal_vibrante", "Metal vibrante", ESP, "Resonancia que queda tras un golpe metálico.", ["rpg-sound-pack/metal-ringing", "4-metal-dingsrings/ding.1", "4-metal-dingsrings/ding.2", "4-metal-dingsrings/ding.3"]),
    # ------------------------------------------------------------- golpes
    F("golpe_fuerte", "Puñetazo fuerte", GOL, "Impacto grave contra un cuerpo.", [B + "impact_punch_heavy_00%d_*" % i for i in range(5)]),
    F("golpe_medio", "Puñetazo medio", GOL, "Impacto corto para golpes seguidos.", [B + "impact_punch_medium_00%d_*" % i for i in range(5)]),
    F("golpe_carne", "Golpe a un cuerpo", GOL, "Contacto húmedo y realista.", ["impact/qubodupImpactMeat01", "impact/qubodupImpactMeat02"] + ["punch/qubodupPunch0%d" % i for i in (1, 3, 5)]),
    F("golpe_estallido", "Impacto explosivo", GOL, "Contacto con chasquido: ideal para remates.", [B + "BlastImpact_0%d_*" % i for i in (1, 2, 3)] + [B + "Impact_0%d_*" % i for i in (1, 2)]),
    F("golpe_pequeno", "Impacto pequeño", GOL, "Toques ligeros y proyectiles menores.", [B + "SmallImpact_0%d_*" % i for i in (1, 2, 3)]),
    F("golpe_metal", "Golpe metálico", GOL, "Escudos y armaduras.", [SF + "impactMetal_00%d" % i for i in range(5)] + ["impact/qubodupImpactMetal"]),
    F("golpe_madera", "Golpe en madera", GOL, "Puertas, cajas y barriles.", ["impact/qubodupImpactWood"] + [BF + "wood_hit_0%d" % i for i in (1, 2, 3)]),
    F("rotura_madera", "Madera que se rompe", GOL, "Destrucción de objetos.", [BF + "wood_breaking_0%d" % i for i in (1, 2, 3, 4)]),
    F("rugido", "Rugido", GOL, "Bestias y jefes.", [R80 + "creature_roar_0%d" % i for i in (1, 2, 3)]),
    # -------------------------------------------------------- explosiones
    F("explosion_crujiente", "Explosión crujiente", EXP, "Estallido con mucho detalle.", [SF + "explosionCrunch_00%d" % i for i in range(5)]),
    F("explosion_grande", "Explosión grande", EXP, "Larga y grave, para el momento principal.", ["chunky-explosion/Chunky_20Explosion", "explosion-0/explosion", "synthesized-explosion/synthetic_explosion_1"]),
    F("explosion_lejana", "Explosión lejana", EXP, "Retumbo que da escala.", ["muffled-distant-explosion/nenadsimic*"]),
    F("explosion_grave", "Explosión de baja frecuencia", EXP, "Capa de graves para reforzar otra explosión.", [SF + "lowFrequency_explosion_00%d" % i for i in (0, 1)]),
    F("petardazo", "Petardazo", EXP, "Estallidos secos y disparos grandes.", [FW + "bang_%02d" % i for i in (1, 3, 5, 7, 9)]),
    F("canon", "Cañonazo", EXP, "Artillería y golpes colosales.", [FW + "cannon_0%d" % i for i in range(1, 6)] + ["cannon-fire/cannon_fire"]),
    F("disparo", "Disparo", EXP, "Armas de fuego.", [FW + "shot_0%d" % i for i in (1, 2, 3)] + [C1 + "shot_0%d" % i for i in (1, 2)]),
    # -------------------------------------------------------------- fuego
    F("fuego_hechizo", "Hechizo de fuego", FUE, "Llamarada con impacto.", [B + "Fire_Spell_Impact_%d_*" % i for i in range(1, 6)]),
    F("fuego_soplo", "Llamarada", FUE, "Fuego que pasa cerca.", [R80 + "spell_fire_0%d" % i for i in range(1, 8)]),
    F("fuego_encender", "Encendido", FUE, "Llama que prende.", ["flare-ignition/ignition", "catching-fire/flame"]),
    F("fuego_bucle", "Hoguera", FUE, "Crepitar continuo.", ["fireplace-sound-loop/fire"], True, 12, 4),
    F("fuego_propulsor", "Chorro de fuego", FUE, "Lanzallamas y propulsores.", [SF + "thrusterFire_00%d" % i for i in range(5)], True),
    # -------------------------------------------------------------- hielo
    F("hielo_hechizo", "Hechizo de hielo", HIE, "Cristales que se forman y golpean.", [B + "Ice_Spell_Impact_%d_*" % i for i in range(1, 6)]),
    F("hielo_congelar", "Congelación", HIE, "Superficie que se hiela.", ["freeze-spell-0/freeze", "ice-spells/coldsnap", "ice-spells/ice", "ice-spells/ices"]),
    F("hielo_romper", "Hielo que se rompe", HIE, "Fragmentos cayendo.", ["ice-breakingshattering/LedasLuzta" + x for x in ("", "2", "33", "4", "5")]),
    F("cristal_romper", "Cristal roto", HIE, "Barreras, espacio roto y polígonos.", [BF + "glass_breaking_0%d" % i for i in range(1, 7)]),
    F("cristal_caer", "Trozos de cristal", HIE, "Cola brillante tras la rotura.", [BF + "glass_falling_0%d" % i for i in (1, 2, 3, 4)]),
    # ------------------------------------------------------- electricidad
    F("rayo_hechizo", "Hechizo de rayo", RAY, "Descarga con golpe.", [B + "Lightning_Spell_Impact_%d_*" % i for i in range(1, 6)]),
    F("rayo_zap", "Chispazo", RAY, "Descargas cortas.", [B + x for x in ("ElectroZap_*", "HeavyZap_*", "Retro_Electric_Short_03_*", "Retro_Electric_Short_17_*", "Retro_Electric_Sparks_01_*", "Retro_Electric_Sparks_22_*")]),
    F("rayo_explosion", "Explosión eléctrica", RAY, "Remate de energía.", [B + "ElectricExplosion_*"]),
    F("trueno", "Trueno", RAY, "Tormentas y castigo divino.", [C2 + "thunder_01"]),
    F("rayo_bucle", "Zumbido eléctrico", RAY, "Corriente continua.", ["electric-buzz/buzz"], True),
    # --------------------------------------------------------------- agua
    F("agua_hechizo", "Hechizo de agua", AGU, "Ola o proyectil de agua.", [B + "Water_Spell_Impact_%d_*" % i for i in range(1, 6)]),
    F("agua_salpicar", "Salpicadura", AGU, "Chapuzones y gotas grandes.", [WA + "splash_%02d" % i for i in (1, 3, 4, 5, 7, 11, 12, 13)]),
    F("agua_ola", "Ola", AGU, "Rompiente de mar.", ["beach-ocean-waves/wave_0%d_*" % i for i in (1, 2, 3, 4)]),
    F("burbujas", "Burbujas", AGU, "Veneno, pociones y agua.", [WA + "bubble_0%d" % i for i in (1, 2, 3)]),
    F("viscoso", "Viscoso", AGU, "Veneno, sangre y criaturas.", [WA + "slime_%02d" % i for i in (1, 4, 7, 9, 13, 16)]),
    F("agua_bucle", "Agua que corre", AGU, "Corriente continua.", [WA + "loop_water_02"], True),
    F("burbujas_bucle", "Borboteo", AGU, "Pantanos, lava y calderos.", [WA + "loop_bubbles_02"], True),
    # -------------------------------------------------------------- viento
    F("viento_hechizo", "Hechizo de viento", VIE, "Ráfaga con impulso.", [B + "Wind_Spell_Impact_%d_*" % i for i in range(1, 6)]),
    F("viento_rafaga", "Ráfaga", VIE, "Embestidas y saltos.", ["wind/Wind3", "wind/Wind", "wind/Wind2"], limit=3.5),
    F("viento_aire", "Soplo de aire", VIE, "Aire comprimido.", [C2 + "air_0%d" % i for i in (1, 2, 3)]),
    F("viento_bucle", "Viento", VIE, "Viento constante.", ["wind1/wind3"], True, 12, 10),
    F("torbellino_bucle", "Torbellino", VIE, "Aire que gira.", ["wind-whoosh-loop/wind_20woosh_20loop"], True),
    # -------------------------------------------------------------- tierra
    F("tierra_hechizo", "Hechizo de tierra", TIE, "Suelo que se levanta.", [B + "Earth_Spell_Impact_%d_*" % i for i in range(1, 6)] + ["earth-element-magic-spell/Earth_20Element_20Magic_20Spell_%d" % i for i in (0, 3, 4)]),
    F("roca_romper", "Roca que se rompe", TIE, "Grietas y bloques partidos.", [BF + "rock_breaking_0%d" % i for i in (1, 2, 3)] + ["breaking-rock/rock_break"]),
    F("roca_caer", "Rocas que caen", TIE, "Escombros tras el impacto.", [BF + "rock_falling_0%d" % i for i in range(1, 10)]),
    F("roca_golpe", "Golpe de piedra", TIE, "Bloque pesado contra el suelo.", ["moving-boulder/boulder_drop", "impact/qubodupImpactStone", BF + "rock_hit_01"]),
    F("derrumbe", "Derrumbe", TIE, "Caída larga de rocas.", ["cave-in/cave_in_-_starninjas"]),
    F("temblor_bucle", "Temblor", TIE, "Retumbo continuo del suelo.", ["rumbling-sound-effects/rumbling18demo"], True, 10, 5),
    # --------------------------------------------------------------- magia
    F("magia_curar", "Curación", MAG, "Brillo amable y ascendente.", [B + "Healing_Spell_Impact_%d_*" % i for i in (1, 3, 5, 7, 11, 13)]),
    F("magia_bendicion", "Bendición", MAG, "Mejoras, puntos de control y sellos.", ["cure-magic/Cure%d" % i for i in (1, 3, 5, 6, 7)]),
    F("magia_conjuro", "Conjuro", MAG, "Lanzamiento de magia.", ["magic-spell-sfx/magical_%d" % i for i in (1, 2, 3, 4)] + ["rpg-sound-pack/spell", "rpg-sound-pack/magic1"]),
    F("magia_naturaleza", "Naturaleza", MAG, "Plantas, flores y raíces.", [B + "Plant_Spell_Impact_%d_*" % i for i in range(1, 6)]),
    F("magia_teletransporte", "Teletransporte", MAG, "Aparecer y desaparecer.", ["teleport-spell/teleport", "50-cc0-sci-fi-sfx/teleport_01", "50-cc0-sci-fi-sfx/teleport_02"]),
    F("magia_oscura", "Magia oscura", MAG, "Drenaje y maldiciones.", ["energy-drain/qubodup-PowerDrain"] + ["rpg-sound-pack/shade%d" % i for i in (1, 5, 9, 13)]),
    F("campana", "Campana", MAG, "Avisos y magia sagrada.", ["bell-dingschimes/bell_ding%d" % i for i in (1, 2, 3, 4)] + [C1 + "bell_0%d" % i for i in (1, 2, 3)]),
    F("gong", "Gong", MAG, "Técnicas definitivas y jefes.", [C1 + "gong_0%d" % i for i in (1, 2)]),
    F("brillo", "Brillo", MAG, "Objetos y destellos.", [R80 + "item_gem_0%d" % i for i in (1, 2, 3, 4)]),
    # ----------------------------------------------------- ciencia ficción
    F("laser_grande", "Láser grande", SCI, "Cañones de energía.", [SF + "laserLarge_00%d" % i for i in range(5)]),
    F("laser_pequeno", "Láser pequeño", SCI, "Disparos rápidos.", [SF + "laserSmall_00%d" % i for i in range(5)]),
    F("laser_haz", "Haz láser", SCI, "Rayo sostenido.", [B + "Laser_Beam_%d_*" % i for i in range(1, 6)]),
    F("campo_fuerza", "Campo de fuerza", SCI, "Escudos que se activan o absorben.", [SF + "forceField_00%d" % i for i in range(5)]),
    F("pem", "Pulso electromagnético", SCI, "Apagado de máquinas.", [B + "EMP_0%d_*" % i for i in (1, 2, 3)]),
    F("gravedad", "Bomba de gravedad", SCI, "Espacio que se dobla.", [B + "GravityBomb_0%d_*" % i for i in (1, 2, 3)]),
    F("terminal", "Terminal", SCI, "Interfaces y hologramas.", ["50-cc0-sci-fi-sfx/terminal_%02d" % i for i in (1, 3, 5, 7, 9)]),
    F("carga_retro", "Carga de energía", SCI, "Acumulación antes de un disparo.", [B + x for x in ("Retro_Charge_07_*", "Retro_Charge_13_*", "Retro_Charge_StereoUP_01_*", "Retro_Charge_Magic_11_*")]),
    F("motor_bucle", "Motor espacial", SCI, "Naves y portales.", [SF + "spaceEngineLow_00%d" % i for i in (0, 2, 4)], True),
    F("energia_bucle", "Energía", SCI, "Auras, escudos y orbes.", ["seamless-energy-emission-loop/movingshield_sound"], True),
    # ------------------------------------------------------------ ambiente
    F("lluvia_bucle", "Lluvia", AMB, "Lluvia constante.", ["rain-loopable/1"], True, 12, 3),
    F("maquina_bucle", "Máquina", AMB, "Fábricas y laboratorios.", ["30-cc0-sfx-loops/machine_01", "30-cc0-sfx-loops/machine_05"], True, 8),
    F("ambiente_misterio", "Misterio", AMB, "Cuevas y lugares mágicos.", ["30-cc0-sfx-loops/ambient_01", "30-cc0-sfx-loops/ambient_02", "30-cc0-sfx-loops/ambient_03"], True, 10),
]


def read(ref):
    hits = sorted(p for p in (SRC / ref).parent.glob((SRC / ref).name + ("*" if ref.endswith("_*") else ".*")) if p.suffix.lower() in (".wav", ".ogg", ".mp3", ".flac"))
    hits = [p for p in hits if ref.endswith("*") or p.name[:len(Path(ref).name) + 1] == Path(ref).name + "."]
    if not hits:
        raise FileNotFoundError(ref)
    hits.sort(key=lambda p: (".wav", ".flac", ".ogg", ".mp3").index(p.suffix.lower()))
    try:
        d, r = sf.read(hits[0], always_2d=True)
    except Exception:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(hits[0]), "-f", "wav", "-"], capture_output=True, check=True).stdout
        d, r = sf.read(io.BytesIO(raw), always_2d=True)
    # Mono: en 3D la posición la da el motor del juego.
    d = d.mean(1)
    if r != RATE:
        g = np.gcd(r, RATE)
        d = resample_poly(d, RATE // g, r // g)
    return d


def level(x, target=-14.0):
    """Iguala el volumen percibido: 100 ms más fuertes, sin subgraves inaudibles."""
    x = x - x.mean()
    f = sosfilt(butter(2, 60, "highpass", fs=RATE, output="sos"), x)
    w = min(len(f), RATE // 10)
    e = np.convolve(f * f, np.ones(w) / w, "valid")[:: max(1, w // 8)].max()
    x = x * 10 ** ((target - 10 * np.log10(e + 1e-12)) / 20)
    peak = np.abs(x).max()
    return x * min(1, .89 / peak) if peak > 0 else x


def shot(x, limit):
    env = np.abs(x)
    top = env.max()
    on = np.flatnonzero(env > top * .02)
    x = x[max(0, on[0] - 60):min(len(x), np.flatnonzero(env > top * .003)[-1] + 400)]
    if limit and len(x) > limit * RATE:
        x = x[:int(limit * RATE)]
    x[:44] *= np.linspace(0, 1, min(44, len(x)))
    n = min(len(x) // 4, int((.4 if limit else .03) * RATE))
    x[-n:] *= np.linspace(1, 0, n) ** 1.5
    return x


def loop(x, limit, start):
    x = x[int(start * RATE):]
    if limit:
        x = x[:int((limit + .4) * RATE)]
    n = min(len(x) // 4, int(.35 * RATE))       # el final se funde con el principio
    a = np.linspace(0, np.pi / 2, n)
    head = x[:n] * np.sin(a) + x[-n:] * np.cos(a)
    return np.r_[head, x[n:-n]]


def synth():
    """Graves, cargas y silencios de tensión que no encontré con calidad: generados aquí."""
    t = lambda s: np.arange(int(s * RATE)) / RATE
    rng = np.random.default_rng(5)
    out = {}

    def add(ident, name, desc, clips, is_loop=False):
        out[ident] = (dict(id=ident, name=name, category=TEN, description=desc, loop=is_loop), clips)

    def drop(f0, f1, s):
        q = t(s)
        f = f1 + (f0 - f1) * np.exp(-q * 9)
        return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / RATE) * 2.2) * np.exp(-q * 3.2 / s * 1.4)
    add("grave_profundo", "Grave profundo", "Capa de subgraves: da peso a cualquier remate. No se oye en móviles.", [drop(110, 38, 1.1), drop(140, 45, .8), drop(95, 32, 1.5)])

    def noise(n):
        return rng.standard_normal(n)

    def sweep(s, a, b, up=True):
        q = t(s)
        x, y, lo, hi = noise(len(q)), np.zeros(len(q)), 0.0, 0.0
        f = a * (b / a) ** (q / s)
        for i in range(0, len(q), 256):         # filtro de banda que se desplaza por bloques
            sos = butter(2, [f[i] * .7, min(f[i] * 1.4, 20000)], "bandpass", fs=RATE, output="sos")
            seg = x[max(0, i - 512):i + 256]
            y[i:i + 256] = sosfilt(sos, seg)[-len(y[i:i + 256]):]
        return y * ((q / s) ** 2.2 if up else np.exp(-q / s * 5))

    def rise(s, f0, f1):
        q = t(s)
        f = f0 * (f1 / f0) ** (q / s)
        ph = 2 * np.pi * np.cumsum(f) / RATE
        tone = np.sin(ph) + .5 * np.sin(ph * 2.01) + .3 * np.sin(ph * 3.02)
        n = sweep(s, 400, 6000)
        return tone * (q / s) ** 2 * (.75 + .25 * np.sin(2 * np.pi * (6 + 14 * q / s) * q)) * .5 + n / np.abs(n).max() * .8
    add("carga_corta", "Carga corta", "Sube durante 0.5 s: anticipación de una técnica rápida.", [rise(.5, 180, 900), rise(.5, 220, 1200)])
    add("carga_larga", "Carga larga", "Sube durante 1.1 s: técnica definitiva.", [rise(1.1, 110, 880), rise(1.1, 140, 1300)])
    add("aspiracion", "Aspiración", "Aire que se retira antes del golpe: crea silencio de tensión.", [sweep(.45, 5000, 700), sweep(.7, 7000, 500)])
    add("onda_expansiva", "Onda expansiva", "Barrido que se aleja: ondas de choque y refracción.", [sweep(.8, 2600, 160, False), sweep(1.1, 1800, 120, False)])
    q = t(6)
    drone = sum(np.sin(2 * np.pi * f * q + p) * a for f, p, a in ((55, 0, 1), (55.5, 1, .8), (82.5, 2, .5), (110, 3, .35), (165, .5, .15)))
    add("zumbido_oscuro", "Zumbido oscuro", "Presencia amenazante continua.", [drone * (.8 + .2 * np.sin(2 * np.pi * q / 3))], True)
    return out


def strongest(x):
    """Segundo en que llega el golpe: primera vez que la energía alcanza el 70 % del máximo."""
    w = max(1, min(len(x), int(.02 * RATE)))
    e = np.convolve(x * x, np.ones(w) / w, "same")
    return round(float(np.flatnonzero(e >= e.max() * .7)[0]) / RATE, 3)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for p in OUT.glob("*.ogg"):
        p.unlink()
    index, missing = [], []

    def put(meta, clips):
        rows = []
        for i, x in enumerate(clips, 1):
            f = f"{meta['id']}_{i}.ogg"
            sf.write(OUT / f, np.clip(x, -1, 1).astype(np.float32), RATE, format="OGG", subtype="VORBIS")
            rows.append(dict(id=f"{meta['id']}/{i}", file=f, seconds=round(len(x) / RATE, 3), peak=0 if meta["loop"] else strongest(x)))
        index.append({k: meta[k] for k in ("id", "name", "category", "description", "loop")} | {"clips": rows})
    for fam in FAMILIES:
        clips = []
        for ref in fam["files"]:
            try:
                x = read(ref)
            except FileNotFoundError:
                missing.append(ref)
                continue
            clips.append(level(loop(x, fam["limit"], fam["start"]), -22) if fam["loop"] else level(shot(x, fam["limit"] or 6)))
        if clips:
            put(fam, clips)
    for meta, clips in synth().values():
        put(meta, [level(c, -22) if meta["loop"] else level(shot(c, 0)) for c in clips])
    from make_sounds import write                    # familias sintetizadas de make_sounds.py
    index = write(index)
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    n = sum(len(f["clips"]) for f in index)
    print(len(index), "familias,", n, "sonidos,", sum(p.stat().st_size for p in OUT.glob("*.ogg")) // 1024, "KB; faltan:", missing)


if __name__ == "__main__":
    main()
