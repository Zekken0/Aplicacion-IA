#!/usr/bin/env python3
"""Genera los sonidos del agua (templates/godot/sonidos/*.ogg). Todo es sintesis: no hay grabaciones de nadie.

Uso: python3 tools/sonidos.py     (necesita numpy y ffmpeg)
Los bucles se construyen de forma circular, asi que empalman sin chasquido.
"""
import os, subprocess
import numpy as np

SR = 32000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "templates", "godot", "sonidos")
rng = np.random.default_rng(11)


def noise(n, lo, hi, tilt=0.0):
    """Ruido periodico entre lo y hi Hz; tilt = caida en dB por octava."""
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.maximum(f, 1.0)
    a = 1 / (1 + (lo / g) ** 6) / (1 + (g / hi) ** 6) * (g / 1000.0) ** (-tilt / 6.02)
    a[0] = 0
    x = np.fft.irfft(a * np.exp(2j * np.pi * rng.random(len(f))), n)
    return x / np.sqrt(np.mean(x * x))


def place(x, s, at, gain=1.0):
    """Suma s en el segundo 'at' dando la vuelta al final: asi el bucle no tiene costura."""
    i = (int(at * SR) + np.arange(len(s))) % len(x)
    np.add.at(x, i, s * gain)


def swell(n, at, rise, fall):
    """Subida y bajada suaves, tambien circular."""
    t = np.arange(n) / SR
    d = (t - at + n / SR / 2) % (n / SR) - n / SR / 2
    return np.where(d < 0, np.exp(-(d / rise) ** 2), np.exp(-(d / fall) ** 2))


def bubble(f, tau, rise=0.6, dur=None):
    """Una burbuja: tono que se apaga y sube un poco, como en el agua de verdad."""
    t = np.arange(int((dur or tau * 7) * SR)) / SR
    ph = 2 * np.pi * f * (t + rise * t * t / (2 * tau * 6))
    return np.sin(ph) * np.exp(-t / tau) * np.minimum(t / 0.0015, 1)


def fade(x, a=0.004, b=0.05):
    n = len(x); t = np.arange(n) / SR
    return x * np.minimum(t / a, 1) * np.minimum((n / SR - t) / b, 1)


def save(name, x, peak=None, rms=None):
    x = x - x.mean()
    if rms: x = x * rms / np.sqrt(np.mean(x * x))
    top = np.abs(x).max()
    if peak: x = x * peak / top
    elif top > 0.9: x = np.tanh(x / 0.9) * 0.9
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libvorbis", "-q:a", "2",
                    "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", os.path.join(OUT, name + ".ogg")], input=x.astype(np.float32).tobytes(), check=True)


# --- Bucles ---
def olas():        # mar abierto: masas de agua graves que suben y bajan
    n = 14 * SR; lo, mid, hi = noise(n, 45, 260, 4), noise(n, 220, 1100, 4), noise(n, 900, 5000, 5)
    a = np.zeros(n); b = np.zeros(n); c = np.zeros(n)
    for at, g in ((1.6, 1.0), (5.3, 0.7), (8.6, 0.95), (12.1, 0.6)):
        a += g * swell(n, at, 1.1, 1.5); b += g * swell(n, at + 0.35, 0.8, 1.4); c += g * swell(n, at + 0.7, 0.6, 1.5)
    save("olas", lo * (0.35 + 0.6 * a) + mid * (0.16 + 0.55 * b) + hi * (0.05 + 0.3 * c), rms=0.13)


def chapoteo():    # lago o piscina: golpecitos de agua
    n = 11 * SR; x = noise(n, 150, 900, 5) * 0.012; t = 0.0
    while t < 10.7:
        g = rng.uniform(0.35, 1.0); w = int(rng.uniform(0.18, 0.4) * SR)
        place(x, noise(w, 250, 1500, 5) * np.hanning(w) ** 1.5, t, 0.05 * g)
        for _ in range(rng.integers(3, 8)):
            place(x, bubble(np.exp(rng.uniform(np.log(330), np.log(1150))), rng.uniform(0.012, 0.035), rng.uniform(0.2, 1)), t + rng.uniform(0.02, 0.38), g * rng.uniform(0.05, 0.22))
        t += rng.uniform(0.45, 1.25)
    save("chapoteo", x, rms=0.06)


def orilla():      # fondo de playa: espuma que se deshace y agua que corre por la arena
    n = 10 * SR; e = 0.5 + 0.3 * swell(n, 2.5, 1.2, 2.2) + 0.25 * swell(n, 7.2, 1.0, 2.0)
    x = noise(n, 1500, 8000, 3) * e * 0.5 + noise(n, 350, 1600, 4) * (0.25 + 0.3 * swell(n, 2.0, 1, 1.6) + 0.25 * swell(n, 6.8, 1, 1.6)) * 0.45
    for _ in range(900): place(x, bubble(np.exp(rng.uniform(np.log(1800), np.log(6000))), rng.uniform(0.001, 0.004), 0.2), rng.uniform(0, 10), rng.uniform(0.05, 0.5))
    save("orilla", x, rms=0.07)


def corriente():   # rio: muchisimas burbujas pequeñas
    n = 9 * SR; x = noise(n, 250, 2200, 5) * 0.10 * (1 + 0.25 * np.sin(2 * np.pi * np.arange(n) / n * 3))
    for _ in range(9 * 75):
        f = np.exp(rng.normal(np.log(620), 0.5)); place(x, bubble(min(max(f, 180), 3200), rng.uniform(4, 13) / f, rng.uniform(0.1, 0.9)), rng.uniform(0, 9), 0.5 * rng.random() ** 2.2)
    save("corriente", x, rms=0.09)


def burbujas():    # pantano, acido y lava: burbujas gordas y lentas
    n = 12 * SR; x = noise(n, 50, 260, 4) * 0.015; t = 0.1
    while t < 11.8:
        f = np.exp(rng.uniform(np.log(95), np.log(330))); g = rng.uniform(0.3, 1)
        for k in range(rng.integers(1, 4)):
            place(x, bubble(f * (1 + 0.22 * k), rng.uniform(9, 14) / f, 1.7), t + 0.085 * k * rng.uniform(0.8, 1.4), g * 0.75 ** k)
        w = int(0.03 * SR); place(x, noise(w, 500, 2500, 4) * np.hanning(w), t, 0.05 * g)
        t += rng.uniform(0.16, 0.85)
    save("burbujas", x, rms=0.085)


def magia():       # agua magica: campanitas muy suaves sobre un fondo tenue
    n = 14 * SR; t = np.arange(n) / SR; x = np.zeros(n); scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5]
    for f in (196, 293.66, 392):
        f = round(f * 14) / 14; x += 0.05 * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (1 + 0.6 * np.sin(2 * np.pi * rng.integers(1, 4) * t / 14 + rng.uniform(0, 6)))
    for _ in range(26):
        f = rng.choice(scale) * rng.choice([1, 2, 2]); d = np.arange(int(2.6 * SR)) / SR
        s = (np.sin(2 * np.pi * f * d) + 0.35 * np.sin(2 * np.pi * f * 2.01 * d) * np.exp(-d * 3)) * np.exp(-d * 2.2) * np.minimum(d / 0.012, 1); place(x, fade(s), rng.uniform(0, 14), rng.uniform(0.03, 0.13))
    save("magia", x, rms=0.06)


def bajo_agua():   # con la cabeza dentro: rumor grave y alguna hilera de burbujas
    n = 12 * SR; x = noise(n, 35, 190, 5) * (0.8 + 0.25 * np.sin(2 * np.pi * 2 * np.arange(n) / n)) + noise(n, 180, 600, 6) * 0.12
    for at in (1.3, 4.9, 8.2, 10.4):
        for k in range(rng.integers(4, 10)): place(x, bubble(rng.uniform(260, 780), rng.uniform(0.015, 0.03), 0.8), at + k * rng.uniform(0.05, 0.11), rng.uniform(0.15, 0.55))
    save("bajo_agua", x, rms=0.1)


# --- Sueltos ---
def rompe(k):      # una ola que llega: empuje, rompiente y la espuma que se retira
    n = int((3.4 + 0.4 * k) * SR); t = np.arange(n) / SR; at = 0.55 + 0.1 * k
    up = lambda r, f, d=0.0: np.where(t < at + d, np.exp(-((t - at - d) / r) ** 2), np.exp(-(t - at - d) / f))
    x = noise(n, 60, 350, 4) * up(0.28, 0.45) * 0.5 + noise(n, 300, 1800, 4) * up(0.25, 0.6, 0.06) * 0.6 + noise(n, 1500, 8000, 3) * up(0.3, 1.0, 0.2) * 0.42
    save("rompe_%d" % (k + 1), fade(x, 0.05, 0.5), peak=0.8)


def chapuzon(k):   # algo cae: golpe, hueco que se cierra y gotas que vuelven
    n = int(1.5 * SR); t = np.arange(n) / SR
    x = noise(n, 350, 5500, 4) * np.exp(-t / 0.075) * np.minimum(t / 0.004, 1) * 0.35 + noise(n, 700, 4500, 3) * np.exp(-((t - 0.22) / 0.13) ** 2) * 0.09
    b = bubble([165, 205, 140][k], 0.07, 2.2); s = int(0.07 * SR); x[s:s + len(b)] += b * 0.6
    for _ in range(38):
        q = bubble(np.exp(rng.uniform(np.log(650), np.log(3200))), rng.uniform(0.005, 0.02), 0.6); i = int((0.16 + rng.gamma(2.2, 0.14)) * SR)
        if i + len(q) < n: x[i:i + len(q)] += q * rng.uniform(0.02, 0.13)
    save("chapuzon_%d" % (k + 1), fade(x, 0.001, 0.2), peak=0.75)


def gota(k):       # toque leve
    n = int(0.42 * SR); x = np.zeros(n)
    for i, (at, g) in enumerate(((0.0, 1.0), (0.075 + 0.03 * k, 0.45), (0.17, 0.2))):
        b = bubble([520, 690, 860][k] * (1 + 0.35 * i), 0.028, 1.4); s = int(at * SR); x[s:s + len(b)] += b[:n - s] * g
    save("gota_%d" % (k + 1), fade(x, 0.001, 0.05), peak=0.6)


def rana(k):
    if k == 0:     # rana comun: "cro-ac", dos golpes de pulsos rapidos
        x = np.zeros(int(0.75 * SR))
        for at, dur, rate, f in ((0.02, 0.2, 46, 820), (0.29, 0.34, 58, 1000)):
            i = 0.0
            while i < dur:
                u = i / dur; e = np.sin(np.pi * min(u * 1.15 + 0.08, 1)) ** 0.7; d = np.arange(int(0.022 * SR)) / SR; f1 = f * (1 + 0.14 * u)
                p = (np.sin(2 * np.pi * f1 * d) + 0.55 * np.sin(2 * np.pi * f1 * 2.35 * d + 1) + 0.25 * np.sin(2 * np.pi * f1 * 0.5 * d)) * np.exp(-d / 0.0055)
                s = int((at + i) * SR); x[s:s + len(p)] += p * e; i += 1 / rate * rng.uniform(0.96, 1.04)
    elif k == 1:   # rana toro: grave y larga
        n = int(0.95 * SR); t = np.arange(n) / SR; f = 108 + 16 * np.sin(np.pi * t / 0.95); ph = 2 * np.pi * np.cumsum(f) / SR
        x = sum(g * np.sin(h * ph + h) for h, g in ((1, 0.35), (2, 1.0), (3, 0.8), (4, 0.35), (5, 0.2), (8, 0.16), (9, 0.12)))
        x = x * (0.72 + 0.28 * np.sin(2 * np.pi * 27 * t)) * np.sin(np.pi * np.minimum(t / 0.95, 1)) ** 0.6
    else:          # ranita: tres silbidos cortos
        x = np.zeros(int(0.7 * SR))
        for i in range(3):
            t = np.arange(int(0.085 * SR)) / SR; p = np.sin(2 * np.pi * (2150 * t + 1500 * t * t)) * np.sin(np.pi * t / 0.085) ** 1.3; s = int((0.02 + 0.2 * i) * SR); x[s:s + len(p)] += p * (0.75 + 0.12 * i)
    save("rana_%d" % (k + 1), fade(x, 0.004, 0.05), peak=0.5)


if __name__ == "__main__":
    for f in (olas, chapoteo, orilla, corriente, burbujas, magia, bajo_agua): f()
    for f in (rompe, chapuzon, gota, rana):
        for k in range(3): f(k)
