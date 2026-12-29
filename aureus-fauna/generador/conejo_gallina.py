"""Movimientos propios del conejo (salta) y de la gallina (camina a dos patas y picotea)."""
import numpy as np
import glb, traspaso as t
from pajarillo import clave, sm
FPS = 30
s2 = lambda u, k=1, f=0: np.sin(2 * np.pi * (k * u + f))


def hacer(fn, seg, ciclo=True):
    n = int(round(seg * FPS)); G = np.stack([fn(i / n) for i in range(n + 1)])
    if ciclo: G[-1] = G[0]
    return G


def conejo(m):
    I = t.indices(m, {k: k for k in ('frontToes_L', 'frontToes_R')}); [m.G0.__setitem__((I[f'frontToes_{l}'], slice(0, 3), 3), [x * 1.7, .4, 7.4]) for l, x in (('L', 1), ('R', -1))]
    T = t.Titere(m, 'Root_M', {'DI': ['frontHip_L', 'frontKnee_L', 'frontAnkle_L'], 'DD': ['frontHip_R', 'frontKnee_R', 'frontAnkle_R'], 'TI': ['backHip_L', 'backKnee_L', 'backAnkle_L'], 'TD': ['backHip_R', 'backKnee_R', 'backAnkle_R']}); C = {}
    def pose(lomo=0, cab=(0, 0, 0), ore=(0, 0), nariz=0, cuello=0, raiz=(0, 0, 0), cola=0, **k):
        oi, od = ore if np.ndim(ore) else (ore, ore); return T({'Root_M': raiz, 'Spine1_M': (lomo * .4, 0, 0), 'Spine2_M': (lomo * .6, 0, 0), 'Neck_M': (cuello, cab[1] * .3, 0), 'Head_M': (cab[0], cab[1] * .7, cab[2]), 'Nose_M': (nariz, 0, 0), 'Ear_L': (oi, 0, 0), 'Ear_R': (od, 0, 0), 'Tail0_M': (cola, 0, 0)}, **k)
    na = lambda u, k: 3.5 * s2(u, k)      # la nariz no para
    def reposo(u): y = clave(u, (0, 0), (.30, 0), (.34, 16), (.55, 16), (.59, -14), (.80, -14), (.84, 0), (1, 0)); return pose(cab=(2 * s2(u, 2), y, 0), nariz=na(u, 20), ore=(6 * s2(u, 2) - 8 * max(0, s2(u, 1, .1)) ** 6, 6 * s2(u, 2, .2) - 10 * max(0, s2(u, 1, .55)) ** 6), mueve=(0, .10 * s2(u, 5), 0), lomo=.8 * s2(u, 5))
    C['reposo'] = hacer(reposo, 5)
    C['pastar'] = hacer(lambda u: (lambda a: pose(cuello=30 * a, cab=(18 * a + 4 * s2(u, 16) * a, 0, 0), nariz=na(u, 20), lomo=10 * a, ore=4 * s2(u, 3), mueve=(0, 0, .5 * a), pies={q: (0, 0, .6 * a) for q in ('DI', 'DD')}))(clave(u, (0, 0), (.08, 1), (.42, 1), (.50, .55), (.60, .55), (.68, 1), (.92, 1), (1, 0))), 5)
    def alerta(u): a = clave(u, (0, 0), (.10, 1), (.90, 1), (1, 0)); y = clave(u, (0, 0), (.22, 0), (.27, 30), (.45, 30), (.50, -30), (.72, -30), (.77, 0), (1, 0)); m_ = a * 6.2; return pose(raiz=(-46 * a, 0, 0), lomo=-14 * a, cuello=26 * a, cab=(26 * a, y, 0), ore=-20 * a + 6 * s2(u, 3), nariz=na(u, 16), mueve=(0, -1.2 * a, -.8 * a), pies={q: (0, m_ + .2 * s2(u, 6) * a, -2.2 * a) for q in ('DI', 'DD')}, planta={q: 60 * a for q in ('DI', 'DD')})
    C['alerta'] = hacer(alerta, 4)
    def salto(seg, z, alto, vuelo, lom):      # las traseras empujan a la vez, las delanteras reciben una tras otra
        def f(u):
            def pie(f0, dur, za, zd, al):      # apoyado va de za a -zd; en el aire vuelve
                v = (u - f0) % 1
                if v < dur: k = v / dur; return za + (zd - za) * k, 0., 0.
                k = (v - dur) / (1 - dur); e = k * k * (3 - 2 * k); return zd + (za - zd) * e, al * np.sin(np.pi * k) ** .8, np.sin(np.pi * k)
            h = [pie(.02 + d, vuelo, 5.2 * z, -3.0 * z, 2.6 * alto) for d in (0, .02)]; d = [pie(.50 + e, vuelo * .9, 2.6 * z, -3.6 * z, 2.4 * alto) for e in (0, .08)]; ext = s2(u, 1, -.12); y = alto * (1.0 * max(0, s2(u, 1, -.22)) + .35 * max(0, s2(u, 1, .28)))
            return pose(raiz=(-7 * alto * s2(u, 1, -.10), 0, 0), lomo=-lom * ext + 3, cuello=5 * alto * s2(u, 1, -.05), cab=(6 * alto * s2(u, 1, .05), 0, 0), ore=26 * alto + 10 * alto * s2(u, 1, .3), nariz=0, cola=-20 * alto, mueve=(0, y * 1.7 - .3, 0), pies={'TI': (0, h[0][1], h[0][0]), 'TD': (0, h[1][1], h[1][0]), 'DI': (0, d[0][1], d[0][0]), 'DD': (0, d[1][1], d[1][0])}, planta={'TI': 42 * h[0][2] * alto, 'TD': 42 * h[1][2] * alto, 'DI': 50 * d[0][2], 'DD': 50 * d[1][2]})
        return hacer(f, seg)
    C['descansar'] = hacer(lambda u: pose(mueve=(0, -1.6 + .10 * s2(u, 3), -.3), lomo=6, cuello=10, cab=(8, 0, 0), ore=46 + 2 * s2(u, 3), nariz=na(u, 6) * .5, pies={'DI': (0, 0, 1.2), 'DD': (0, 0, 1.2)}), 5)
    def herido(u): a = clave(u, (0, 0), (.15, 1), (.45, .5), (1, 0)); return pose(raiz=(8 * a, 14 * a, -10 * a), lomo=12 * a, cab=(-16 * a, 18 * a, 0), ore=40 * a, mueve=(-.8 * a, -1.2 * a, -.8 * a))
    C['herido'] = hacer(herido, .55, False)
    def morir(u): a = float(sm(.08, .55, u)); b = float(sm(.0, .22, u) - sm(.22, .5, u)); q = {f: (-(1 if f[1] == 'I' else -1) * 0 - 3.5 * a, 1.6 * a * (1 if f[1] == 'I' else .3), (2.2 if f[0] == 'D' else -2.8) * a) for f in ('DI', 'DD', 'TI', 'TD')}; return pose(raiz=(0, 0, 84 * a), lomo=-10 * a, cuello=-10 * a, cab=(-12 * a - 14 * b, 0, 0), ore=30 * a, mueve=(-3.0 * a, -5.0 * a + 1.2 * b, 0), pies=q, planta={f: 30 * a for f in q})
    C['morir'] = t.apoyar(m, hacer(morir, .9, False)); C['correr'] = salto(.32, 1.6, 1.15, .24, 26); C['caminar'] = salto(.62, .42, .45, .42, 8); return C


def gallina(m, talla=1.0):
    for l in 'LR': pass
    T = t.Titere(m, 'Root_M', {'I': ['Hip_L', 'Knee_L', 'Ankle_L'], 'D': ['Hip_R', 'Knee_R', 'Ankle_R']}); C = {}; al = m.G0[t.indices(m, dict(a='Hip_L'))['a'], 1, 3] - m.G0[t.indices(m, dict(a='Ankle_L'))['a'], 1, 3]; N = [f'Neck{k}_M' for k in range(3)]
    def pose(tilt=0, cue=0, cab=(0, 0, 0), adel=0, cola=0, y=0, rol=0, gira=0, x=0, z=0, **k):
        """adel: la cabeza va hacia delante sin inclinarse."""
        a = {'Root_M': (tilt, gira, rol), N[0]: (cue * .4 + adel, cab[1] * .2, 0), N[1]: (cue * .35, cab[1] * .3, 0), N[2]: (cue * .25 - adel, cab[1] * .3, 0), 'Head_M': (cab[0] - tilt * (cue == 0), cab[1] * .4, cab[2]), 'Tail1_M': (cola, 0, 0)}; return T(a, mueve=(x * al, y * al, z * al), pies={q: np.array(v, float) * al for q, v in k.get('pies', {}).items()}, planta=k.get('planta', {}))
    def reposo(u): y = clave(u, (0, 0), (.10, 0), (.125, 38), (.28, 38), (.305, 8), (.42, 8), (.445, -40), (.64, -40), (.665, -10), (.86, -10), (.885, 0), (1, 0)); l = clave(u, (0, 0), (.30, 0), (.32, 14), (.41, 14), (.43, 0), (1, 0)); return pose(cab=(2 * s2(u, 2), y, l), y=.012 * s2(u, 3), tilt=.8 * s2(u, 3), cola=2 * s2(u, 2))
    C['reposo'] = hacer(reposo, 5)
    def picar(u): a = clave(u, (0, 0), (.08, 1), (.44, 1), (.52, 0), (.62, 0), (.70, 1), (.93, 1), (1, 0)); p = max(0, s2(u, 11)) ** 3 * (a > .97); return pose(tilt=50 * a, cue=(100 - 14 * p) * a, cab=(14 * a + 10 * p, clave(u, (0, 0), (.54, 0), (.57, 30), (.61, 30), (.64, 0), (1, 0)), 0), cola=10 * a, y=-.08 * a)
    C['pastar'] = hacer(picar, 4.5)
    def anda(seg, paso, alza, tilt, bob):
        def f(u):
            P, Q = {}, {}
            for q, d in (('I', 0), ('D', .5)):
                v = (u + d) % 1; ap = .60 if seg > .4 else .42
                if v < ap: P[q] = (0, 0, paso * (.5 - v / ap)); Q[q] = 0
                else: k = (v - ap) / (1 - ap); e = k * k * (3 - 2 * k); P[q] = (0, alza * np.sin(np.pi * k), paso * (e - .5)); Q[q] = 48 * np.sin(np.pi * k) ** 1.2
            c = (u * 2) % 1; av = c / .62 if c < .62 else 1 - (c - .62) / .38      # la cabeza espera quieta y luego se adelanta de golpe
            return pose(tilt=tilt + 1.5 * s2(u, 2), adel=bob * (.5 - av), y=-.03 + .025 * s2(u, 2, .15), x=.05 * s2(u, 1, .05), rol=3 * s2(u, 1, .05), cola=3 * s2(u, 2), pies=P, planta=Q)
        return hacer(f, seg)
    def dormir(u): return pose(y=-.80 + .012 * s2(u, 2), z=-.05, cue=-14, cab=(6 + 1.5 * s2(u, 2), 0, 0), cola=-6)
    C['descansar'] = hacer(dormir, 5)
    def herido(u): a = clave(u, (0, 0), (.16, 1), (.5, .4), (1, 0)); return pose(tilt=-14 * a, rol=-12 * a, cue=-10 * a, cab=(-18 * a, 24 * a, 0), y=-.18 * a, z=-.15 * a, cola=16 * a)
    C['herido'] = hacer(herido, .5, False)
    def morir(u): a = float(sm(.10, .62, u)); b = float(sm(0, .25, u) - sm(.25, .55, u)); return pose(tilt=8 * a - 16 * b, rol=88 * a, cue=20 * a, cab=(-20 * b + 16 * a, 0, 0), y=-1.2 * a, x=-.6 * a, cola=-8 * a, pies={q: (-1.1 * a, (.75 if q == 'I' else .35) * a, .55 * a) for q in 'ID'}, planta={q: 70 * a for q in 'ID'})
    C['morir'] = t.apoyar(m, hacer(morir, .95, False)); C['correr'] = anda(.30, 1.9, .55, 16, 6); C['caminar'] = anda(.62, 1.05, .34, 2, 17); return C
