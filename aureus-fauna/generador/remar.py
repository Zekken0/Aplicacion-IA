"""Nado y andares de los gansos, cisnes y patos: el modelo original solo trae reposo, vuelo y pastar.

El nado es el de un pato de verdad: el cuerpo casi quieto y las patas remando debajo, una detras de otra.
Empujan hacia atras con el pie abierto y vuelven hacia delante con los dedos recogidos.
"""
import numpy as np
from scipy.spatial.transform import Rotation as Rot

LADOS = (('R', 0.), ('L', .5))


def suave(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


class Cuerpo:
    """Una postura que se dobla por sus huesos, en coordenadas del modelo."""
    def __init__(s, m, G):
        s.m, s.G = m, G.copy(); n = len(m.nombres); s.id = {}; s.hijos = np.eye(n, dtype=bool)
        for i, x in enumerate(m.nombres): s.id.setdefault(x.rsplit('_', 1)[0], i)
        for i in range(n):
            p = m.padre[i]
            while p >= 0: s.hijos[p, i] = True; p = m.padre[p]

    def pos(s, h): return s.G[s.id[h], :3, 3].copy()

    def girar(s, h, eje, grados, pivote=None):
        i = s.id[h]; p = s.G[i, :3, 3].copy() if pivote is None else pivote; R = Rot.from_rotvec(np.radians(grados) * np.asarray(eje, float)).as_matrix(); k = s.hijos[i]
        s.G[k, :3, :3] = R @ s.G[k][:, :3, :3]; s.G[k, :3, 3] = (s.G[k][:, :3, 3] - p) @ R.T + p

    def mover(s, h, d): s.G[s.hijos[s.id[h]], :3, 3] += d

    def alcanzar(s, cadena, punta, meta, reparto, vueltas=14):
        """Dobla la cadena, siempre en el plano de la pata, hasta que la punta llega a la meta."""
        for _ in range(vueltas):
            for h, k in zip(cadena, reparto):
                a, b, c = s.pos(h), s.pos(punta), meta; u, v = (b - a)[1:], (c - a)[1:]
                if np.linalg.norm(u) < 1e-6 or np.linalg.norm(v) < 1e-6: continue
                g = np.degrees(np.arctan2(v[1], v[0]) - np.arctan2(u[1], u[0])); g = (g + 180) % 360 - 180; s.girar(h, (1, 0, 0), np.clip(g * k, -9, 9))


def ciclo(m, seg, f):
    n = int(round(seg * m.fps)); base = m.clips['reposo'][0]; sal = []
    for q in range(n + 1): c = Cuerpo(m, base); f(c, q / n); sal.append(c.G)
    sal[-1] = sal[0].copy(); return np.stack(sal)


def pie(c, l, base, plano, dedos):
    """Deja el pie con la inclinacion dada respecto a como apoya parado, y abre o recoge los dedos."""
    a = c.id[f'Leg{l}Ankle']; r = Rot.from_matrix(base[a, :3, :3]) * Rot.from_matrix(c.G[a, :3, :3]).inv(); v = r.as_rotvec(); c.girar(f'Leg{l}Ankle', v / max(np.linalg.norm(v), 1e-9), np.degrees(np.linalg.norm(v))); c.girar(f'Leg{l}Ankle', (1, 0, 0), plano)
    if dedos:
        eje = Rot.from_rotvec(np.radians(plano) * np.array([1., 0, 0])).apply((0, 1., 0))
        for d, s in (('Digit11', 1), ('Digit31', -1)):
            if f'Leg{l}{d}' in c.id: c.girar(f'Leg{l}{d}', eje, (s if l == 'R' else -s) * -dedos)


def nadar(m, e=1.):
    base = m.clips['reposo'][0]; s = lambda t, f=0: np.sin(2 * np.pi * (t + f))
    def f(c, t):
        # Dos remadas por vuelta del cuello: todo muy tranquilo.
        c.mover('Root', (0, .004 * e * s(2 * t, .1), .005 * e * s(2 * t))); c.girar('Pelvis', (1, 0, 0), .8 * s(2 * t, .2)); c.girar('Pelvis', (0, 1, 0), 1.6 * s(t)); c.girar('Pelvis', (0, 0, 1), 1.3 * s(t, .25))
        c.girar('TailM1', (0, 1, 0), 5 * s(t, .35))
        for h, g in (('Neck1', 1.6), ('Neck2', 1.4), ('Neck3', 1.2)): c.girar(h, (1, 0, 0), g * s(2 * t, .3)); c.girar(h, (0, 1, 0), -g * .5 * s(t, .05))
        c.girar('Head', (1, 0, 0), -3.2 * s(2 * t, .3)); c.girar('Head', (0, 1, 0), 1.2 * s(t, .1))
        for l, fase in LADOS:
            u = (t + fase) % 1; cad = c.pos(f'Leg{l}1'); x = base[c.id[f'Leg{l}Ankle'], 0, 3]
            # 55 % empujando hacia atras, 45 % volviendo recogida.
            k = u / .55 if u < .55 else (u - .55) / .45; atras = suave(k) if u < .55 else 1 - suave(k); alza = 0 if u < .55 else np.sin(np.pi * k) ** 1.2
            meta = np.array([x, cad[1] - (.205 - .055 * alza - .035 * atras) * e, cad[2] + (.095 - .215 * atras) * e]); c.alcanzar((f'Leg{l}2', f'Leg{l}3'), f'Leg{l}Ankle', meta, (.8, .8))
            abre = suave(min(u / .10, (.55 - u) / .12, 1)) if u < .55 else 0; pie(c, l, base, 18 + 52 * atras + 28 * alza, 30 * (1 - abre))
    return ciclo(m, 1.25, f)


def caminar(m, e=1.):
    base = m.clips['reposo'][0]; s = lambda t, f=0: np.sin(2 * np.pi * (t + f)); suelo = {l: base[Cuerpo(m, base).id[f'Leg{l}Ankle'], 1, 3] for l, _ in LADOS}; y0 = min(suelo.values()); L = .20 * e
    def f(c, t):
        c.mover('Root', (.012 * e * s(t, .03), (-.010 + .005 * s(2 * t, .15)) * e, 0)); c.girar('Pelvis', (0, 0, 1), -5.5 * s(t, .03)); c.girar('Pelvis', (0, 1, 0), 4 * s(t, .28)); c.girar('TailM1', (0, 1, 0), -9 * s(t, .2))
        c.girar('Neck1', (0, 0, 1), 2.5 * s(t, .03)); c.girar('Neck1', (1, 0, 0), 2.2 * s(2 * t, .1)); c.girar('Neck2', (0, 0, 1), 1.8 * s(t, .03)); c.girar('Neck3', (1, 0, 0), 1.6 * s(2 * t, .2)); c.girar('Head', (0, 0, 1), 1.2 * s(t, .03)); c.girar('Head', (1, 0, 0), -3.6 * s(2 * t, .12)); c.girar('Head', (0, 1, 0), -3 * s(t, .28))
        for l, fase in LADOS:
            u = (t + fase) % 1; x = base[c.id[f'Leg{l}Ankle'], 0, 3] * .8; z0 = -.115 * e
            if u < .60: k = u / .60; z = L / 2 - L * k; y = 0.; punta = 24 * suave((k - .78) / .22); ab = 0.
            else: k = (u - .60) / .40; z = -L / 2 + L * suave(k); y = .050 * e * np.sin(np.pi * k) ** 1.1; punta = 24 * (1 - suave(k * 1.6)) + 26 * np.sin(np.pi * min(k * 1.15, 1)); ab = 22 * np.sin(np.pi * k)
            y += .020 * e * suave((punta - 6) / 24) if u < .60 else .020 * e * (1 - suave(k * 1.6)); c.alcanzar((f'Leg{l}2', f'Leg{l}3'), f'Leg{l}Ankle', np.array([x, y0 + y, z0 + z]), (.8, .8)); pie(c, l, base, punta, ab)
    return ciclo(m, .85, f)
