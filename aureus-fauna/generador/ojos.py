"""Ojo de pez: casi plano, hundido en un borde de piel, con pupila grande e iris metalico."""
import numpy as np
from comun import *

_n = lambda v: v / np.linalg.norm(v)
_mz = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
_lin = lambda c: lineal(color(c)) if isinstance(c, str) else np.asarray(c, float)


def ojo_pez(m, o, n, R, iris, piel, hueso=0, delante=(0, 0, 1), pupila=.50, domo=.30, semilla=1):
    """o: centro sobre la piel; n: hacia fuera; R: radio; piel: color lineal, o funcion(P) -> color lineal."""
    o, n = np.asarray(o, float), _n(np.asarray(n, float)); t = np.asarray(delante, float); t = _n(t - n * (t @ n)); b = np.cross(n, t); b = b if b[1] >= 0 else -b
    j, w = np.array([hueso]), np.array([1.0]); ns = 44; ph = np.linspace(0, 2 * np.pi, ns + 1); iris = _lin(iris); az = np.random.default_rng(semilla).normal(0, 1, ns); az = np.append(az, az[0])

    def malla(r, h, c, desp=(0, 0)):
        r_, p_ = np.broadcast_to(r, (len(r), ns + 1)) if np.ndim(r) == 2 else np.repeat(np.asarray(r)[:, None], ns + 1, 1), np.repeat(ph[None], len(r), 0)
        X, Y = r_ * np.cos(p_) + desp[0], r_ * np.sin(p_) + desp[1]; P = o + R * (X[..., None] * t + Y[..., None] * b + np.broadcast_to(h, X.shape)[..., None] * n); C = c(r_, p_, P); f = rejilla(len(r), ns + 1); no = normales(P.reshape(-1, 3), f)
        if (no @ n).sum() < 0: f, no = f[:, ::-1], -no
        m.add(P.reshape(-1, 3), np.zeros((X.size, 2)), f, j, w, no, C.reshape(-1, 3))

    alt = lambda r: .05 + domo * np.clip(1 - np.asarray(r) ** 2, 0, 1) ** .75

    def globo(r, p, P):
        # la pupila se alarga un poco hacia delante, como en la mayoria de los peces oseos
        rp = r / (pupila * (1 + .10 * np.exp(-(np.minimum(p, 2 * np.pi - p) / .55) ** 2))); estrias = 1 + .10 * az[None] * smoothstep(1.05, 1.5, rp)
        arriba = smoothstep(.15, .95, np.sin(p)); c = _mz(iris * 1.10, iris * .55, smoothstep(.62, .92, r)) * estrias[..., None]; c = _mz(c, iris * .16, .75 * arriba * smoothstep(1.1, 1.5, rp)); brillo = np.minimum(iris * 1.5 + .06, 1)
        c = _mz(c, brillo, np.exp(-((rp - 1.10) / .07) ** 2) * .85); c = _mz(np.array([.0022, .0024, .003]), c, smoothstep(.97, 1.04, rp)); return np.clip(_mz(c, iris * .05 + .002, smoothstep(.88, .98, r)), 0, 1)
    k = pupila; r = np.concatenate([[1e-3, .2, .38], np.linspace(k * .94, k * 1.28, 13), np.linspace(k * 1.4, .98, 9), [1.03]]); malla(r, alt(r)[:, None], globo)

    def borde(r, p, P): c = piel(P) if callable(piel) else np.broadcast_to(_lin(piel), P.shape); return np.clip(c * (.42 + .60 * smoothstep(.98, 1.14, r))[..., None], 0, 1)
    r = np.array([.95, .98, 1.02, 1.07, 1.13, 1.20, 1.28, 1.38]); malla(r, np.array([.02, .065, .090, .092, .072, .038, -.01, -.12])[:, None], borde)
    # reflejo: pequeno, arriba y delante
    r0 = np.array([1e-3, .06, .10, .125]); q = (.20, .27); X = r0[:, None] * np.cos(ph) + q[0]; Y = r0[:, None] * np.sin(ph) + q[1]; malla(r0, alt(np.hypot(X, Y)) + .008, lambda r, p, P: np.ones(P.shape) * .80, q)
