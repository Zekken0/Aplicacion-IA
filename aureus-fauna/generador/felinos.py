"""Andar, trotar y correr de los felinos, hechos a mano (no copiados del lobo).

El gato pisa con la trasera casi en la huella de la delantera, levanta poco los pies, lleva la cabeza quieta y los
omoplatos suben y bajan. Corre a saltos, doblando y estirando el lomo.
"""
import numpy as np
from scipy.spatial.transform import Rotation as Rot
import traspaso as t

uni, lleva = t.uni, t.lleva
Rx = lambda a: Rot.from_euler('x', a, degrees=True).as_matrix()
Rg = lambda x=0, y=0, z=0: Rot.from_euler('yxz', [y, x, z], degrees=True).as_matrix()
def sm(a, b, x): q = np.clip((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q)
def curva(p, *k):
    """Interpola con suavidad entre puntos (fase, valor)."""
    for (a, u), (b, v) in zip(k, k[1:]):
        if p <= b: return u + (v - u) * sm(a, b, p)
    return k[-1][1]


class Felino:
    def __init__(s, m, M):
        s.m, s.M = m, t.indices(m, M); s.B = m.clips['reposo'][0]; s.P, s.R = s.B[:, :3, 3], s.B[:, :3, :3]; J = len(m.nombres); s.orden = sorted(range(J), key=lambda i: t.prof(m.padre, i)); s.raiz = s.M['col'][0]
        s.fuera = set(); p = m.padre[s.raiz]
        while p >= 0: s.fuera.add(p); p = m.padre[p]
        s.pies = {}      # el punto con el que pisa cada pie
        for q in t.PATAS:
            c, d = s.M[q][2:]; hijos = [i for i in range(J) if t.antepasado(m.padre, i, d if s.dedo(q) else c)]; V = []
            for x in m.mallas: w = sum(np.where(np.isin(x['j'][:, k], hijos), x['w'][:, k], 0) for k in range(4)); V.append(np.c_[m.piel(s.B, x), w])
            V = np.concatenate(V); V = V[V[:, 3] > .6 * V[:, 3].max(), :3]; b = V[V[:, 1] < V[:, 1].min() + .25 * np.ptp(V[:, 1])]; s.pies[q] = np.array([s.P[c, 0], V[:, 1].min(), np.quantile(b[:, 2], .55)])
        s.suelo = min(v[1] for v in s.pies.values()); s.medio = {a: np.mean([s.pies[q][2] for q in t.PATAS if q[0] == a]) for a in 'DT'}; s.pata = np.mean([s.P[s.M[q][0], 1] - s.pies[q][1] for q in t.PATAS])
    def dedo(s, q):
        """El hueso de los dedos esta cerca del suelo y separado de la muneca."""
        c, d = s.M[q][2:]; return s.P[c, 1] - s.P[d, 1] > .25 * s.P[c, 1] and max(np.where(x['j'] == d, x['w'], 0).max() for x in s.m.mallas) > .5
    def __call__(s, giros={}, mueve=(0, 0, 0), pies={}, hombro={}, cabeza=(0, 0, 0)):
        """pies: {pata: (z, y, talon, dedos)}: sitio respecto al centro del paso, altura y giros. hombro: {pata: (y, z)}. cabeza: giro en el mundo."""
        m, M = s.m, s.M; J = len(m.nombres); D = np.tile(np.eye(3), (J, 1, 1)); X = s.P.copy(); g = {i: Rg(*v) for i, v in giros.items()}; fijo = {M['cab']: Rg(*cabeza)}; corre = {}
        for k, q in enumerate(('DI', 'DD')): corre[M['cla'][k] if M.get('cla') else M[q][0]] = np.array([0, *hombro.get(q, (0, 0))])
        def fk():
            for i in s.orden:
                p = m.padre[i]
                if i == s.raiz: X[i] = s.P[i] + mueve; D[i] = g.get(i, np.eye(3))
                elif p < 0 or i in s.fuera: X[i] = s.P[i]
                else: X[i] = X[p] + D[p] @ (s.P[i] - s.P[p]) + corre.get(i, 0); D[i] = fijo[i] if i in fijo else D[p] @ g[i] if i in g else D[p]
        fk()
        for q, (z, y, talon, dedos) in pies.items():
            a, b, c, d = M[q]; T0 = s.pies[q]; T = np.array([T0[0] * .82, s.suelo + y, s.medio[q[0]] + z])
            if s.dedo(q): e = T + Rx(dedos) @ (s.P[d] - T0); meta = e + Rx(talon) @ (s.P[c] - s.P[d]); fijo[c], fijo[d] = Rx(talon), Rx(dedos)
            else: meta = T + Rx(talon) @ (s.P[c] - T0); fijo[c] = Rx(talon)
            h = X[a].copy(); meta[1] = min(meta[1], h[1] - .30 * s.pata); l1, l2 = np.linalg.norm(s.P[b] - s.P[a]), np.linalg.norm(s.P[c] - s.P[b]); v = meta - h; L = np.linalg.norm(v); e = np.clip(L, abs(l1 - l2) * 1.03, (l1 + l2) * .985); u = uni(v); s.corto = max(s.corto, L / (l1 + l2)); co = D[m.padre[a]] @ np.array([0, 0, 1. if q[0] == 'T' else -1.]); co = uni(co - (co @ u) * u);      # la rodilla dobla hacia delante; el codo, hacia atras
            ca = np.clip((l1 ** 2 + e * e - l2 ** 2) / (2 * l1 * e), -1, 1); nb = h + (u * ca + co * np.sqrt(1 - ca * ca)) * l1; nc = h + u * e
            fijo[a] = lleva(X[b] - X[a], nb - h) @ D[a]; fijo[b] = lleva(X[c] - X[b], nc - nb) @ D[b]
        fk(); H = np.tile(np.eye(4), (J, 1, 1)); H[:, :3, :3] = D @ s.R; H[:, :3, 3] = X; return H
    corto = 0.


def paso(p, apoyo, A, alza, tras, garra):
    """Un pie en la fase p: apoyado va hacia atras; en el aire, vuelve. -> z, y, giro del talon, giro de los dedos."""
    if p < apoyo: k = p / apoyo; return A * (.5 - k), 0., (34 if tras else 26) * sm(.68, 1, k) * garra, 0.
    k = (p - apoyo) / (1 - apoyo); z = A * (-.5 + sm(-.06, .94, k) * 1.02 - .02 * sm(.9, 1, k)); y = alza * np.sin(np.pi * min(k, 1) ** .80) ** 1.15; return z, y, curva(k, (0, 34 if tras else 26), (.30, 46 if tras else 62), (.72, 6), (.88, -8), (1, 0)) * garra, curva(k, (0, 0), (.25, 38), (.70, 4), (.9, -10), (1, 0)) * garra


def andares(m, M, cola=12., seg=(.72, .46, .40), grande=False):
    """-> {'caminar', 'trotar', 'correr'}. cola: grados que se levanta cada hueso de la cola. grande: leones y tigres, mas pesados."""
    f = Felino(m, M); H = f.pata; I = f.M; C = {}; nc, nk = len(I['col']), len(I['cola']); g_ = .85 if grande else 1.
    def gira(t_, lat, flex, q, menea):
        G = {i: (flex * (-1 if k else .8), lat * np.sin(2 * np.pi * (t_ - .16 * k)) * (1 if k else .8), 0) for k, i in enumerate(I['col'])}
        for k, i in enumerate(I['cue']): G[i] = (q / len(I['cue']), 0, 0)
        for k, i in enumerate(I['cola']): G[i] = (cola * (1 if k < nk * .7 else 1.4) + menea * .4 * np.sin(2 * np.pi * (2 * t_ - .12 * k)), menea * np.sin(2 * np.pi * (t_ - .10 * k)), 0)
        return G
    def clip(n, seg, fn): N = max(8, round(seg * m.fps)); C[n] = np.stack([fn(k / N) for k in range(N)] + [fn(0.)])
    def camina(t_):      # izquierda atras, izquierda delante, derecha atras, derecha delante
        F = dict(TI=0., DI=.76, TD=.5, DD=.26); A = H * (.98 if grande else .92); P = {q: paso((t_ + o) % 1, .63, A, H * (.13 if q[0] == 'T' else .16) * g_, q[0] == 'T', 1) for q, o in F.items()}
        om = {q: (H * (.035 * np.cos(2 * np.pi * ((t_ + F[q]) % 1 - .33))), P[q][0] * .20) for q in ('DI', 'DD')}; G = gira(t_, 3.2, 0, 6 if not grande else 9, 5); G[I['col'][0]] = (0, 3.5 * np.sin(2 * np.pi * (t_ + .02)), 2.4 * np.sin(2 * np.pi * (t_ + .20)))
        return f(G, (H * .018 * np.sin(2 * np.pi * (t_ + .2)), H * (-.055 + .012 * np.cos(4 * np.pi * (t_ - .06))), 0), P, om, (3 + .8 * np.sin(4 * np.pi * t_), 0, 0))
    def trota(t_):
        F = dict(TI=0., DD=.03, TD=.5, DI=.53); A = H * 1.02; P = {q: paso((t_ + o) % 1, .46, A, H * (.20 if q[0] == 'T' else .24) * g_, q[0] == 'T', 1.1) for q, o in F.items()}
        om = {q: (H * .03 * np.cos(2 * np.pi * ((t_ + F[q]) % 1 - .25)), P[q][0] * .20) for q in ('DI', 'DD')}; G = gira(t_, 2.4, 0, 8, 3); G[I['col'][0]] = (0, 2.5 * np.sin(2 * np.pi * t_), 1.5 * np.sin(2 * np.pi * (t_ + .2)))
        return f(G, (0, H * (-.075 - .035 * np.cos(4 * np.pi * (t_ - .23))), 0), P, om, (3, 0, 0))
    def corre(t_):
        F = dict(TI=0., TD=.92, DI=.54, DD=.44); P = {}
        for q, o in F.items(): z, y, a, b = paso((t_ + o) % 1, .30, H * 1.45, H * (.30 if q[0] == 'T' else .34), q[0] == 'T', 1.25); P[q] = (z + H * (.10 if q[0] == 'T' else .06), y, a, b)
        e = np.cos(2 * np.pi * (t_ - .02)); fl = (11 if grande else 8) * e / max(nc - 2, 1) * (1 if nc < 4 else .8)      # +: recogido; -: estirado
        om = {q: (H * .03, P[q][0] * .22) for q in ('DI', 'DD')}; G = gira(t_, 0, -fl, 12, 2); G[I['col'][0]] = ((-9 if grande else -6.5) * e, 0, 0)
        for k, i in enumerate(I['cola']): G[i] = (cola * .45 + 5 * np.sin(2 * np.pi * (t_ - .1 * k)), 0, 0)
        return f(G, (0, H * (-.08 + .085 * np.sin(2 * np.pi * (t_ + .52)) + .02 * np.sin(4 * np.pi * t_)), 0), P, om, (4 + 3 * e, 0, 0))
    clip('correr', seg[2], corre); clip('trotar', seg[1], trota); clip('caminar', seg[0], camina)
    for n, G in C.items(): G[:, :, 1, 3] -= np.quantile(t.piso(m, G, 1), .3)
    return C
