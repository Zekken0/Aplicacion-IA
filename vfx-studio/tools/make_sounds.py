"""Sonidos sintetizados para efectos concretos. Se añaden a data/sounds sin tocar el resto.

No reutilizan audio ajeno: imitan el perfil medido (graves, brillo y tiempos) de referencias.
Uso:  python tools/make_sounds.py
"""
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

OUT, RATE = Path(__file__).resolve().parent.parent / "data" / "sounds", 44100
MAG, TEN, TIE, SCI, AGU = "Magia", "Tensión y graves", "Tierra y rocas", "Ciencia ficción", "Agua"
rng = np.random.default_rng(31)
t = lambda s: np.arange(int(s * RATE)) / RATE


def band(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, 20000)], "bandpass", fs=RATE, output="sos"), x)


def low(x, f, order=2):
    return sosfilt(butter(order, f, "lowpass", fs=RATE, output="sos"), x)


def unit(x):
    return x / (np.abs(x).max() + 1e-9)


def brown(s, lo=28, hi=400):
    return unit(band(np.cumsum(rng.standard_normal(int(s * RATE))) * .02, lo, hi))


def slow(s, rate, depth):
    """Modulación aleatoria suave alrededor de 1."""
    k = np.interp(t(s) * rate, np.arange(int(s * rate) + 3), rng.uniform(-1, 1, int(s * rate) + 3))
    return 1 + depth * k


def crackle(s, density, lo=900, hi=7000):
    x = np.zeros(int(s * RATE))
    for p in rng.integers(0, max(1, len(x) - 900), int(s * density)):
        n = rng.integers(60, 900)
        x[p:p + n] += rng.standard_normal(n) * np.exp(-np.arange(n) / n * 6) * rng.uniform(.15, 1) ** 2
    return unit(band(x, lo, hi))


def boom(s, f0, f1, k=7):
    q = t(s)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-q * k)) / RATE) * 2.4) * np.exp(-q * 4.2 / s)


def pluck(f, s=2.2, bright=.5):
    """Cuerda pulsada (Karplus-Strong) con vibrato leve, a la manera de una cítara china."""
    n, N = int(s * RATE), int(RATE / f)
    buf = band(rng.standard_normal(N * 3), 200, 9000 * bright + 1500)[-N:]
    out = np.zeros(n)
    out[:N] = buf
    for a in range(N, n, N):                  # por bloques de un periodo
        prev = out[a - N:a]
        nxt = (.5 + .20 * bright) * prev + (.496 - .20 * bright) * np.roll(prev, 1)
        out[a:a + N] = nxt[:len(out[a:a + N])]
    q = t(s)
    warp = np.clip(np.arange(n) + 7 * np.sin(2 * np.pi * 5.2 * q) * np.minimum(1, q * 3), 0, n - 1)
    return unit(np.interp(warp, np.arange(n), out)) * np.exp(-q * 1.7)


def bell(f, s=2.4):
    q = t(s)
    return unit(sum(np.sin(2 * np.pi * f * m * q) * a * np.exp(-q * d) for m, a, d in ((1, 1, 2), (2.76, .5, 3.4), (5.4, .28, 5.5), (8.93, .12, 8))))


def echo(x, tail=1.2, mix=.35):
    n = int(tail * RATE)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / n * 6)
    ir = band(ir, 250, 6500)
    y = np.r_[x, np.zeros(n)]
    size = 1 << int(np.ceil(np.log2(len(y) + n)))
    wet = np.fft.irfft(np.fft.rfft(y, size) * np.fft.rfft(ir, size), size)[:len(y)]
    return unit(y) + unit(wet) * mix


def at(length, *parts):
    out = np.zeros(int(length * RATE))
    for when, x, g in parts:
        i = int(when * RATE)
        x = x[:max(0, len(out) - i)]
        out[i:i + len(x)] += x * g
    return out


def fade(x, a=.005, b=.2):
    n, m = max(1, int(a * RATE)), max(1, int(b * RATE))
    x = x.copy()
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m) ** 1.5
    return x


def beam(s, tone, electric):
    """Chorro de energía colosal: graves saturados, aire y chispazos."""
    q = t(s)
    x = np.tanh(brown(s, 30, 260) * slow(s, 9, .45) * 2.6) + 1.05 * band(rng.standard_normal(len(q)), 260, 1300) / 1.6 * slow(s, 13, .5)
    x += .20 * np.tanh(2 * np.sin(2 * np.pi * tone * q + 2.2 * np.sin(2 * np.pi * 6.5 * q))) + electric * crackle(s, 38)
    x += .12 * band(rng.standard_normal(len(q)), 2500, 9000) / 3 * slow(s, 17, .7)
    return x


def families():
    def F(ident, name, cat, desc, clips, loop=False):
        return dict(id=ident, name=name, category=cat, description=desc, loop=loop), clips

    def rumble(s):
        q = t(s) / s
        x = brown(s, 26, 300) * slow(s, 5, .25) + .75 * low(rng.standard_normal(int(s * RATE)), 1000) * (.4 + .6 * q)
        return fade(np.tanh(x * 1.6) * (.24 + .76 * q ** 1.2), .3, .22)

    def strike(s, tone, e):
        n = beam(s, tone, e) * (.55 + .45 * np.exp(-t(s) * 3))
        return fade(at(s, (0, n, .75), (0, boom(1.4, 130, 30), 1.0), (0, crackle(.5, 90), .5)), .003, .45)

    def nova(s, f0):
        q = t(s)
        body = np.tanh((brown(s, 24, 520) * 2.4 + .95 * low(rng.standard_normal(len(q)), 2000)) * 1.5) * np.exp(-q * 1.1)
        air = band(rng.standard_normal(len(q)), 1200, 9000) / 3 * np.exp(-q * 4.2)
        return fade(at(s, (0, body, 1), (0, boom(2.4, f0, 24, 4), 1.1), (0, air, .55), (.25, crackle(s - .3, 26, 500, 5000) * np.exp(-t(s - .3) * 1.1), .35)), .002, .9)

    def lava(s):
        x = brown(s, 30, 180) * slow(s, 4, .5) * .8 + .55 * crackle(s, 20, 350, 4200)
        for p in rng.uniform(0, s - .4, int(s * 4)):
            q = t(.28)
            f = rng.uniform(70, 170)
            i = int(p * RATE)
            x[i:i + len(q)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * q / .28)) / RATE) * np.sin(np.pi * q / .28) ** 2 * .5
        return x
    scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.26, 739.99, 880.0, 987.77, 1174.7]   # pentatónica de re

    def arp(notes, gap, s=2.6):
        return fade(echo(at(s, *((i * gap, pluck(scale[k], s, .55), .9 - .05 * i) for i, k in enumerate(notes)))), .002, .8)

    def chimes(n, s=2.0):
        return fade(echo(at(s, *((rng.uniform(0, .55), bell(scale[rng.integers(5, 11)] * 2, 1.6), rng.uniform(.3, .9)) for _ in range(n)))), .002, .7)

    def drops(s, n):
        out = np.zeros(int(s * RATE))
        for _ in range(n):
            q = t(rng.uniform(.05, .13))
            f = rng.uniform(600, 1900)
            i = rng.integers(0, len(out) - len(q))
            out[i:i + len(q)] += np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * (q / q[-1]) ** 2)) / RATE) * np.exp(-q * 34) * rng.uniform(.2, 1)
        return out

    def bubble(s):
        q = t(s)
        w = band(rng.standard_normal(len(q)), 300, 2600) / 2 * np.sin(np.pi * np.minimum(1, q / s)) ** 1.5
        g = np.sin(2 * np.pi * np.cumsum(180 + 420 * (q / s) ** 1.5) / RATE) * np.sin(np.pi * q / s)
        return fade(echo(w * .8 + g * .4 + drops(s, 14) * .8), .01, .4)

    def brush(s, f0, f1):
        q = t(s)
        x, y = rng.standard_normal(len(q)), np.zeros(len(q))
        for i in range(0, len(q), 256):
            f = f0 + (f1 - f0) * np.sin(np.pi * min(1, q[i] / s * 1.1)) ** 2
            seg = x[max(0, i - 512):i + 256]
            y[i:i + 256] = band(seg, f * .6, f * 1.6)[-len(y[i:i + 256]):]
        return fade(echo(unit(y) * np.sin(np.pi * (q / s) ** .7) ** 2 + .25 * drops(s, 5), .7, .25), .01, .3)

    def creak(s, n):
        """Madera viva que se retuerce: fricción a tirones y crujidos."""
        x = np.zeros(int(s * RATE))
        for _ in range(n):
            d = rng.uniform(.12, .5)
            q = t(d)
            f = rng.uniform(55, 130) * (1 + rng.uniform(-.3, .8) * q / d)
            tick = np.maximum(0, np.sin(2 * np.pi * np.cumsum(f) / RATE)) ** 24
            g = band(tick * rng.standard_normal(len(q)), rng.uniform(250, 500), rng.uniform(1400, 3200))
            i = rng.integers(0, max(1, len(x) - len(q)))
            x[i:i + len(q)] += unit(g) * np.sin(np.pi * q / d) * rng.uniform(.3, 1)
        leaves = band(rng.standard_normal(len(x)), 2500, 9000) / 3 * np.clip(slow(s, 14, 1) - .4, 0, 2)
        return x + leaves * .28 + brown(s, 40, 160) * .35

    def sprout(s):
        e = np.minimum(1, t(s) / .05) * np.exp(-t(s) * 1.7)
        return fade(at(s, (0, creak(s, 26) * (e + .15), 1), (0, boom(.6, 110, 45), .8), (0, crackle(.7, 60, 500, 5000), .5)), .003, .4)

    def laser(s):
        q = t(s)
        x = sum(np.sin(2 * np.pi * f * q + .8 * np.sin(2 * np.pi * r * q)) * a for f, r, a in ((110, 7, .8), (220.5, 5, .5), (331, 9, .25), (662, 11, .10)))
        return np.tanh(x * 1.3) * (.85 + .15 * np.sin(2 * np.pi * 12 * q)) * .6 + .16 * crackle(s, 45, 2500, 11000) + .12 * band(rng.standard_normal(len(q)), 1500, 6000) / 3

    def tune():
        step, notes = .25, (0, 3, 5, 7, 8, 7, 5, 3, 2, 4, 6, 7, 9, 7, 6, 4)
        n = int(step * len(notes) * RATE)
        x = np.zeros(n + int(2 * RATE))
        for i, k in enumerate(notes):
            v = bell(scale[k] * 2, 1.6) * .8 + .5 * pluck(scale[k], 1.6, .7)
            x[int(i * step * RATE):][:len(v)] += v[:len(x) - int(i * step * RATE)]
        x[:len(x) - n] += x[n:]                        # la cola de la última nota suena al volver a empezar
        return np.r_[x[:n], x[:int(.35 * RATE)]]

    def pad(s):
        q = t(s)
        return sum(np.sin(2 * np.pi * f * q + p) * a * (.7 + .3 * np.sin(2 * np.pi * r * q / s + p)) for f, p, a, r in ((146.8, 0, 1, 1), (220, 1, .7, 2), (293.7, 2, .5, 3), (440, 3, .25, 2), (587.3, 4, .12, 5))) + .10 * band(rng.standard_normal(len(q)), 800, 3000) / 3

    def twister(s):
        q = t(s)
        w = band(rng.standard_normal(len(q)), 120, 900) / 1.5 * (1 + .45 * np.sin(2 * np.pi * 1.5 * q)) + .35 * band(rng.standard_normal(len(q)), 900, 4200) / 2 * (1 + .6 * np.sin(2 * np.pi * 1.5 * q + 1.2))
        return np.tanh(w + 1.3 * brown(s, 28, 140) * slow(s, 4, .3))

    def burst(s, f0):
        q = t(s)
        tone = sum(np.sin(2 * np.pi * f0 * m * q * (1 - .12 * q)) * a * np.exp(-q * d) for m, a, d in ((2, .5, 5), (3.01, .3, 6), (5.03, .18, 8)))
        air = band(rng.standard_normal(len(q)), 700, 8000) / 3 * np.exp(-q * 5)
        return fade(echo(at(s, (0, boom(1.1, f0, 34, 9), 1), (0, tone, .45), (0, air, .6), (.12, crackle(s - .2, 30, 2500, 10000) * np.exp(-t(s - .2) * 3), .3)), .7, .25), .002, .5)

    def rift(s):
        q = t(s)
        x = sum(np.sin(2 * np.pi * f * q + 1.2 * np.sin(2 * np.pi * r * q)) * a for f, r, a in ((48, .17, 1), (72.3, .23, .6), (96.7, .31, .4), (151, .4, .16)))
        w = band(rng.standard_normal(len(q)), 500, 2200) / 2 * np.clip(slow(s, 1.5, .9), 0, 2)
        return x * .5 + w * .16
    return [
        F("retumbo_creciente", "Retumbo creciente", TEN, "Grave que crece durante casi tres segundos: algo colosal se acerca.", [rumble(2.8), rumble(2.2)]),
        F("haz_colosal", "Impacto de haz colosal", SCI, "Un rayo gigante golpea y sigue empujando.", [strike(2.4, 55, .22), strike(2.4, 82, .5), strike(2.6, 65, .36)]),
        F("haz_bucle", "Haz continuo", SCI, "El rugido de un rayo gigante mientras dura.", [beam(4, 55, .3)], True),
        F("nova_solar", "Nova solar", "Explosiones", "Explosión de estrella: grave inmenso y larga cola de fuego.", [nova(4.2, 95), nova(3.6, 120)]),
        F("lava_bucle", "Lava", TIE, "Borboteo denso y crujidos de roca al rojo.", [lava(6)], True),
        F("cuerda_jade", "Cuerda de jade", MAG, "Cuerdas pulsadas de aire oriental, para técnicas de tinta y agua.", [arp(k, g) for k, g in (((0, 3, 5), .07), ((2, 5, 7, 8), .06), ((5, 3, 2, 0), .08), ((3, 5, 8, 10), .05), ((8,), 0), ((5,), 0))]),
        F("campanillas", "Campanillas", MAG, "Destellos cristalinos y afinados.", [chimes(5), chimes(7), chimes(3)]),
        F("burbuja_magica", "Burbuja mágica", AGU, "Esfera de agua que se infla.", [bubble(1.0), bubble(.7)]),
        F("pincelada", "Pincelada", MAG, "Seda y agua que cortan el aire.", [brush(.55, 700, 3200), brush(.5, 900, 4200), brush(.7, 500, 2600), brush(.45, 1100, 5200)]),
        F("lianas_brotar", "Lianas que brotan", TIE, "Tallos que revientan el suelo y se retuercen.", [sprout(1.7), sprout(1.4), sprout(2.0)]),
        F("lianas_bucle", "Lianas vivas", TIE, "Crujido lento de madera que se mueve.", [creak(6, 34)], True),
        F("laser_continuo", "Láser continuo", SCI, "Rayo sostenido: zumbido afinado con chisporroteo.", [laser(4)], True),
        F("melodia_bucle", "Melodía de luz", MAG, "Arpegio que se repite, para magia musical.", [tune()], True),
        F("campo_bucle", "Campo de energía", MAG, "Colchón suave para zonas y escudos.", [pad(6)], True),
        F("tornado_bucle", "Tornado colosal", "Viento", "Rugido de un tornado gigante, con pulsos graves.", [twister(6)], True),
        F("estallido_energia", "Estallido de energía", "Explosiones", "Golpe redondo con cola brillante: explosiones mágicas.", [burst(1.9, 160), burst(1.7, 200), burst(2.1, 130)]),
        F("grieta_bucle", "Grieta dimensional", MAG, "Zumbido inestable con viento de otro mundo.", [rift(6)], True)]


def write(index):
    """Escribe los archivos y devuelve el índice actualizado."""
    from import_sounds import level, loop, strongest
    ids = set()
    rows = []
    for meta, clips in families():
        ids.add(meta["id"])
        cl = []
        for i, x in enumerate(clips, 1):
            x = level(loop(x, 0, 0), -22) if meta["loop"] else level(x)
            f = f"{meta['id']}_{i}.ogg"
            sf.write(OUT / f, np.clip(x, -1, 1).astype(np.float32), RATE, format="OGG", subtype="VORBIS")
            cl.append(dict(id=f"{meta['id']}/{i}", file=f, seconds=round(len(x) / RATE, 3), peak=0 if meta["loop"] else strongest(x)))
        rows.append(meta | {"clips": cl})
    return [f for f in index if f["id"] not in ids] + rows


if __name__ == "__main__":
    import sys
    sys.argv.append(".")                      # import_sounds espera una carpeta de origen
    p = OUT / "index.json"
    new = write(json.loads(p.read_text(encoding="utf-8")))
    p.write_text(json.dumps(new, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(new), "familias,", sum(len(f["clips"]) for f in new), "sonidos")
    for f in new[-12:]:
        print(f["id"], [(c["seconds"], c["peak"]) for c in f["clips"]])
