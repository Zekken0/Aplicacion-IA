"""Generador de aves en vuelo: cada especie es una ficha.

Pico, largo del ala, secundarias, cola y peso: datos/aves_avonet.csv. La envergadura, el tronco, el
cuello y los colores son estimaciones a partir de conocimiento general, siluetas y fotos.
Unidades: metros. k = distancia hacia atras desde el nacimiento del pico.
"""
import csv
from pathlib import Path
import numpy as np
from comun import *
import aguila as ag
from aguila import PRIM, SEC, COLA, COB, CUERPO, LANZA, CARA, PLUMON, apoyada, remera, LISO

S = lambda a, b, x: float(smoothstep(a, b, x))
DAT = {r["especie"]: r for r in csv.DictReader(open(Path(__file__).parent.parent / "datos/aves_avonet.csv"))}
T = lambda h: lineal(color(h)) / .60
mz = lambda a, b, t: a + (b - a) * float(t)
_atlas = None


def atlas():
    global _atlas
    if _atlas is None: a = ag.tex_plumas(128, 256); _atlas = np.stack([np.round(a[..., 0] * 30) / 30, np.round(a[..., 1] * 7) / 7], -1)
    return _atlas


class Ave:
    grupo = "Aves"

    def __init__(s, n, c, env, tronco, radio, cab, cuello, col, ala, pico, cola, lcab=None, rcu=None, flecha=0.0, punta=1.0, redondo=.1, dedos=0, ojo=(.42, .12, .16), iris="#1a1210", frente=.45, romo=.62, patas=None, cresta=(), disco=None, calva=None, collar=None,
                 aleta=False, barras=False, extra=None, tren=None, amp=.62, alto=1.05, clips_=None, cuerda=1.0, wl=None, aguda=None):
        s.__dict__.update({k: v for k, v in locals().items() if k != "s"}); s.nombre, s.cient, s.medida = n, c, env; s.aguda = min(1, flecha * 2.2) if aguda is None else aguda; d = DAT[c]; g = lambda k: float(d[k]) / 1000
        s.W, s.Sec, s.TL, s.m, s.PL, s.PW, s.PD = wl or g("wing_length"), g("secondary1") * cuerda, g("tail_length"), g("mass"), g("beak_length_culmen"), g("beak_width"), g("beak_depth"); s.r_ = ag.r_ = np.random.default_rng(5)
        s.LH = lcab or cab * 2.1; s.k1 = s.LH; s.k2 = s.LH + cuello; s.k3 = s.k2 + tronco; rc = rcu or cab * .72; s.rc = rc; R = radio
        pb = max(s.PD * pico.get('fd', 1) * .56, .10 * cab) / cab; fr = -.16 if not disco else -.03; hm = np.sqrt(np.array([.12, .45, .78])); k = np.concatenate([[fr], fr * np.array([.94, .70, .36]), [0, .10, .28, .52, .80, 1.0]]) * s.LH; s.kini = fr * s.LH
        h = cab * np.array([min(pb, romo * .9) * .9, *(pb + (romo - pb) * hm if pb < romo else [romo * .92, romo * .95, romo * .98]), romo, .80 + .1 * (romo > .7), .96, 1.0, .92 + .08 * min(1, rc / cab), max(.80, rc / cab * 1.04)])
        if disco: h[:8] = cab * np.array([.05, .15, .28, .38, .48, .74, .97, 1.0])
        yc = cab * np.array([-.14, -.14, -.13, -.12, -.10, -.04, 0, 0, -.02, -.05]); K, H, Y, A = list(k), list(h), list(yc), list(h * .92)
        ys = -.10 * R
        if cuello > .6 * rc: K += [s.k1 + .5 * cuello, s.k2 - .02 * tronco]; H += [rc, rc * 1.12]; Y += [ys * .4, ys * .7]; A += [rc * .95, rc * 1.08]
        for f, hh, aa, yy in ((.14, .74, .70, 1.0), (.30, .96, .95, 1.1), (.45, 1, 1, 1.1), (.64, .86, .86, .8), (.82, .56, .60, .1), (.95, .28, .36, -.8), (1.04, .10, .16, -1.4)): K.append(s.k2 + f * tronco); H.append(max(hh * R * alto, rc * .3 * (f < .2))); A.append(aa * R); Y.append(ys * yy)
        s.yc, s.hh, s.hw = tabla(K, Y), tabla(K, H), tabla(K, A); s.kf = K[-1]; s.zc = s.k2 + .30 * tronco
        # ala: hombro, codo, muneca y fin de la mano (lateral, atras, alto)
        bs = env / 2; amax = np.radians(80 - 32 * flecha); s.xh = .45 * R; ln = s.largo(np.linspace(0, 1, 10)); xm = bs - (ln * np.sin(s.ang(np.linspace(0, 1, 10), amax))).max(); xm = max(xm, .20 * bs + s.xh); s.fw = (bs - .33 * s.W * .9 - xm) / max((ln * np.sin(s.ang(np.linspace(0, 1, 10), amax))).max() - .30 * s.W, 1e-3); s.fw = min(1.0, max(.75, s.fw)) if xm > .2 * bs + s.xh + 1e-6 else .95
        ksh = s.k2 + .14 * tronco; br = xm - s.xh; adel = .10 * br - flecha * .02 * br; s.y0 = float(s.yc(ksh + .1 * tronco) + .52 * s.hh(ksh + .1 * tronco)); s.xm, s.amax = xm, amax; s.xf = xm + .33 * s.W * np.cos(.10 + .55 * flecha); kf = ksh - adel + .33 * s.W * np.sin(.02 + .60 * flecha)
        s.JX = [s.xh, s.xh + .48 * br, xm, s.xf]; s.JK = [ksh, ksh + .10 * br, ksh - adel, kf]; kp = kf + (bs - s.xf) * np.tan(.10 + .60 * flecha)
        s.BA = tabla([0, s.xh, s.JX[1], xm, s.xf, bs], [ksh + .02 * tronco, ksh - .01 * tronco, ksh - .35 * adel, ksh - adel - .02 * br, kf - .008 * s.W, kp]); te0 = ksh - adel + s.Sec
        s.TE = tabla([0, s.xh, s.JX[1], xm, s.xf, bs], [ksh + s.Sec * .92, ksh + s.Sec * .95, ksh + .06 * br + s.Sec, te0 + .01 * br, kf + s.Sec * (.85 if not aleta else .5), kp + s.Sec * (.5 if not aleta else .06)])
        s.ce = s.Sec * .92; s.gro = tabla([0, s.JX[1], xm, s.xf, bs], np.array([.115, .10, .070, .034, .016]) * s.ce * (1.25 if aleta else 1)); s.yy = lambda x: s.y0 + .06 * (x - s.xh) + .05 * bs * np.sin(np.clip((x - s.xh) / (bs - s.xh), 0, 1) * np.pi)
        e = s.esq = Esqueleto(); P = s.p; e.add("cuerpo", None, P(0, 0, s.k2 + .45 * tronco)); e.add("cuello", "cuerpo", P(0, s.yc(s.k2), s.k2 - .1 * cuello)); e.add("cabeza", "cuello", P(0, s.yc(s.k1), s.k1 * .95)); e.add("cola", "cuerpo", P(0, s.yc(s.k3 * .97), s.k2 + .86 * tronco))
        for q, sg in (("izq", 1), ("der", -1)):
            for i, (b, pa) in enumerate((("humero", "cuerpo"), ("cubito", f"humero_{q}"), ("mano", f"cubito_{q}"))): e.add(f"{b}_{q}", pa, P(sg * s.JX[i], s.yy(s.JX[i]), s.JK[i]))
        sup = 2 * np.trapezoid(s.TE(np.linspace(0, s.xf, 90)) - s.BA(np.linspace(0, s.xf, 90)), np.linspace(0, s.xf, 90)) + .5 * s.W * s.Sec; s.f = 1.08 * s.m ** (1 / 3) * 9.81 ** .5 / env / sup ** .25 / 1.225 ** (1 / 3); s.f = min(s.f, 7); s.N = 12; s.FPS = 12 * s.f if clips_ is None else 12 * 1.2

    p = lambda s, x, y, k: np.stack(np.broadcast_arrays(np.asarray(x, float), y, s.zc - np.asarray(k, float)), -1)
    def largo(s, t): t = np.asarray(t, float); return s.Sec * .98 + (s.W - s.Sec * .98) * np.where(t < s.punta, smoothstep(0, 1, np.clip(t / max(s.punta, .01), 0, 1)) * .4 + np.clip(t / max(s.punta, .01), 0, 1) * .6, 1 - s.redondo * np.clip((t - s.punta) / max(1 - s.punta, .01), 0, 1) ** 1.5)
    def ang(s, t, amax): return np.radians(6) + (amax - np.radians(6)) * t ** 1.05

    def u(s, k):
        """0-1 cabeza, 1-2 cuello, 2-3 tronco."""
        return float(np.interp(k, [0, s.k1, max(s.k2, s.k1 + 1e-4), s.k3], [0, 1, 2, 3]))

    def pc(s, k):
        if k < s.k1 * 1.1: a = S(s.k1 * .75, s.k1 * 1.1, k); return np.array([2, 1]), np.array([1 - .5 * a, .5 * a])
        q = s.k2 + .22 * s.tronco
        if k < q: a = S(s.k1 * .8, q, k); return np.array([1, 0]), np.array([1 - a, a])
        a = S(s.k2 + .82 * s.tronco, s.k3, k); return np.array([0, 3]), np.array([1 - a, a])

    def pa(s, x, L):
        h = 4 if L > 0 else 7; J = s.JX; b = J[1] - J[0]
        if x < J[0] + .35 * b: a = S(J[0] - .5 * s.xh, J[0] + .3 * b, x) * .999 + .001; return np.array([0, h]), np.array([1 - a, a])
        if x < J[1] + .4 * (J[2] - J[1]): a = S(J[1] - .3 * b, J[1] + .3 * b, x); return np.array([h, h + 1]), np.array([1 - a, a])
        a = S(J[2] - .3 * (J[2] - J[1]), J[2] + .35 * (J[3] - J[2]), x); return np.array([h + 1, h + 2]), np.array([1 - a, a])

    def F(s, k, th): h = s.hh(k); return s.p(s.hw(k) * np.sin(th), s.yc(k) + h * np.cos(th), k)

    def Fa(s, L):
        def F(x, q):
            c = np.where(np.abs(q) < .12, q * q / .24, np.abs(q) - .06); g = s.gro(x); y = s.yy(x) + g * np.where(q >= 0, np.interp(c, ag._c, ag._arr), np.interp(c, ag._c, ag._aba)); y = y - .30 * s.radio * (1 - smoothstep(.2 * s.xh, s.xh * .95, x))
            return s.p(L * x, y, s.BA(x) + c * (s.TE(x) - s.BA(x)))
        return F

    def cuerpo(s, m):
        k = np.concatenate([np.linspace(s.kini, 0, 9)[:-1], np.linspace(0, s.k1, 22), np.linspace(s.k1, s.kf, 34)[1:]]); th = np.linspace(-np.pi, np.pi, 29); Y, H = np.meshgrid(k, th, indexing="ij"); P = s.F(Y, H); f = rejilla(len(k), 29); n = normales(P.reshape(-1, 3), f)
        if (n * (P - s.p(0, s.yc(Y), Y)).reshape(-1, 3)).sum() < 0: f, n = f[:, ::-1], -n
        js, ws = zip(*[s.pc(a) for a in k for _ in th]); co = np.array([T(s.col(s.u(a), np.cos(t))) for a in k for t in th]) * .72; m.add(P.reshape(-1, 3), np.tile(LISO, (P.size // 3, 1)), f, np.array(js), np.array(ws), n, co)
        y = s.kf * .99; r = s.r_; LT = .52 * s.radio
        while y > s.kini * .97:
            q = s.u(y); base = np.interp(q, [0, .3, 1, 1.9, 2.25, 3], [.20 * s.cab, .28 * s.cab, .46 * s.cab, max(.55 * s.rc, .3 * LT), LT, 1.15 * LT]); lar = min(base, LT * 1.15); e_ = .02 * s.LH; pend = np.hypot(1, (s.hh(y + e_) - s.hh(y)) / e_); w, h = s.hw(y), s.hh(y); an = lar * (.62 if q > .5 else .55); nk = int(np.clip(2 * np.pi * np.sqrt((w * w + h * h) / 2) / (an * .56), 7, 46)); fase = r.random()
            for i in range(nk):
                t = (i + fase + r.normal(0, .15)) / nk * 2 * np.pi - np.pi; yy = y + r.normal(0, lar * .07); l2 = lar * (1 + r.normal(0, .1)) / pend; uu, up = s.u(yy), float(np.cos(t))
                if s.calva and yy < s.calva[0] * s.LH: continue
                if s.disco and uu < .13: continue
                kk, yo, ro = s.ojo; dy = (up * h - yo * s.cab); ro = ro * s.cab
                if abs(np.sin(t)) > .3 and uu < 1:
                    while l2 > lar * .3 and min(np.hypot(yy + l2 * z - kk * s.LH, dy) for z in (.5, 1)) < ro * .98: l2 *= .85
                    if np.hypot(yy - kk * s.LH, dy) < ro * .98 or l2 <= lar * .32: continue
                tipo = CARA if uu < .55 else (LANZA if r.random() < .5 and uu < 2.1 else (PLUMON if uu > 2.55 and up < -.2 else CUERPO)); j, w_ = s.pc(yy); c = T(s.col(uu, up)) * np.exp(r.normal(0, .07)) * (.84 + .28 * np.linspace(0, 1, 4)[:, None, None]); ra = max(np.hypot(w * np.cos(t), h * np.sin(t)), .15 * w)
                pp = s.F(yy, t); apoyada(m, s.F, yy, t, l2, r.normal(0, .08) * l2 / ra, 0, an / 2 / ra, tipo, j, w_, c, alza=.012 * lar * (1 + r.random()), sube=.10 * lar, nl=4, fuera=np.array([pp[0], pp[1] - s.yc(yy), 0]), rizo=.28, combado=.02 * lar)
            y -= lar * .36 / pend

    def alas(s, m):
        r = s.r_; A = s.ala; sec, sp, pri, pp = (T(A[k]) for k in ("sec", "sec_p", "pri", "pri_p")); corte = A.get("corte", (.45, .75)); cs = A.get("corte_s", (.72, .88))
        for L in (1, -1):
            F = s.Fa(L); x = np.linspace(0, s.xf * .985, 26); lim = .62 if s.aleta else .44; q = np.concatenate([np.linspace(-lim, -.13, 5), np.linspace(-.12, .12, 9), np.linspace(.13, lim, 5)]); X, U = np.meshgrid(x, q, indexing="ij"); P = F(X, U); P[..., 1] -= np.where(U >= 0, 1, -1) * .012 * s.ce; f = rejilla(26, 19); n = normales(P.reshape(-1, 3), f)
            if (n * np.where(U >= 0, 1, -1).reshape(-1, 1))[:, 1].sum() < 0: f, n = f[:, ::-1], -n
            js, ws = zip(*[s.pa(a, L) for a in x for _ in q]); m.add(P.reshape(-1, 3), np.tile(LISO, (P.size // 3, 1)), f, np.array(js), np.array(ws), n, np.where(U >= 0, 1, 0).reshape(-1, 1) * T(A["cob"][1]) * .6 + np.where(U < 0, 1, 0).reshape(-1, 1) * T(A["inf"]) * .6)
            if not s.aleta:
                nor = np.array([-L * .13, 1, 0.]); nb = PRIM if not s.barras else SEC
                def punta(t):
                    a, ln = float(s.ang(t, s.amax)), float(s.largo(t)) * s.fw; f_ = .08 + .92 * t; return np.array([min(s.xm + ln * np.sin(a), s.env / 2), s.JK[2] + ln * np.cos(a)])
                p0, p9 = punta(0), punta(1); lin = lambda t: p0 + (p9 - p0) * (1 - (1 - t) ** 1.35) + np.array([0, -.07 * s.W * np.sin(np.pi * t)])
                for i, t in enumerate(np.linspace(0, 1, 10)):
                    a = float(s.ang(t, s.amax)); ln = float(s.largo(t)) * s.fw; f_ = .08 + .92 * t; ro = np.array([s.xm + (s.xf - s.xm) * f_, s.JK[2] + (s.JK[3] - s.JK[2]) * f_ + .02 * s.ce]); ti = np.array([s.xm + ln * np.sin(a), s.JK[2] + ln * np.cos(a)]); v = np.exp(r.normal(0, .05)); d = i >= 10 - s.dedos; an = s.W * (.105 if d else .12) * (s.Sec / s.W / .5) ** .5; ti = punta(t) * (1 - s.aguda) + lin(t) * s.aguda; an *= 1 - .18 * s.aguda * t; j, w = s.pa(ro[0], L)
                    remera(m, s.p(L * ro[0], s.yy(ro[0]) - .0015 * i * s.ce, ro[1]), s.p(L * ti[0], s.yy(min(ti[0], s.env / 2)) + (.045 * s.W if d else 0) - .002 * i * s.ce, ti[1]), an, nor, nb, j, w, lambda z, v=v: ag.mezcla(pri * v, pp * v, smoothstep(*corte, z)), asim=(.66 if L > 0 else .34), corte=.48 if d else 0, arco=-.035 * L - .05 * s.flecha * L, nl=9, nc=3, caida=-.05 if d else 0, romo=.55 if d else .75 + .7 * s.aguda * t)
                ns = 13
                for i, x0 in enumerate(np.linspace(s.xm * .985, s.xh * .55, ns)):
                    t = i / (ns - 1); k0 = np.interp(x0, s.JX, s.JK) + .04 * s.ce; x1 = x0 + .06 * s.ce * (1 - t); v = np.exp(r.normal(0, .06)); j, w = s.pa(x0, L); an = max((s.xm - s.xh) / ns * 2.5, .24 * s.Sec)
                    remera(m, s.p(L * x0, s.yy(x0) + .06 * s.ce * t, k0), s.p(L * x1, s.yy(x1) - .01 * s.ce + .015 * s.ce * t, s.TE(x1) + r.normal(0, .006) * s.ce), an, nor, nb, j, w, lambda z, v=v: ag.mezcla(sec * v, sp * v, smoothstep(*cs, z)), asim=.6 if L > 0 else .4, arco=-.02 * L, nl=6, nc=3, romo=.85)
            filas = [(-.045, .085), (.0, .09), (.045, .10), (.10, .12), (.165, .145), (.245, .18), (.345, .24)]; aba = [(.03, .085), (-.02, .09), (-.075, .11), (-.145, .15), (-.24, .22)]
            if s.aleta: filas = [(z, .10) for z in np.arange(-.045, .66, .05)]; aba = [(-z, .10) for z in np.arange(-.03, .66, .055)]
            for cara, fs in ((1, filas), (-1, aba)):
                for i, (q0, lr) in enumerate(fs):
                    lar = lr * s.ce; an = lar * .72; sep = an * .55; kk = i / (len(fs) - 1); xmx = s.xf * (1.0 if s.aleta else .99)
                    if (xmx / sep) > 60: sep = xmx / 60; an = sep / .5
                    for x in np.arange(.25 * s.xh + sep * .5 * (i % 2), xmx, sep):
                        x += r.normal(0, sep * .12); x = max(x, 0); l2 = lar * (1 + r.normal(0, .1)); mano = S(s.xm * .92, s.xf, x); a = (.08 + .85 * mano * (.4 + .6 * kk) * (not s.aleta)) + r.normal(0, .08); ch = s.TE(x) - s.BA(x); qq = q0 + r.normal(0, .008)
                        if cara > 0: c = A["cob"]; z = kk * (len(c) - 1); i0 = min(int(z), len(c) - 2) if len(c) > 1 else 0; c = mz(T(c[i0]), T(c[min(i0 + 1, len(c) - 1)]), z - i0); c = mz(c, T(A["mano"]), mano * .9) if "mano" in A else c
                        else: c = T(A["inf"])
                        c = c * np.exp(r.normal(0, .08)); j, w = s.pa(x, L); apoyada(m, F, x, qq, l2 * np.sin(a), cara * l2 * np.cos(a) / ch, an / 2 * np.cos(a), -cara * an / 2 * np.sin(a) / ch, COB, j, w, c, alza=.010 * lar + .004 * s.ce * r.random(), sube=.07 * lar, nl=5 if abs(q0) < .06 else 3, fuera=np.array([0, cara, .25 if abs(q0) > .05 else 1.5]), combado=.02 * lar)

    def escapulares(s, m):
        r = s.r_
        for L in (1, -1):
            def F(x, k):
                q = np.clip(x / np.maximum(s.hw(k), 1e-4), 0, 1); a = s.yc(k) + s.hh(k) * np.sqrt(1 - q * q * .98); b = s.yy(x) + s.gro(x) * np.interp(np.clip((k - s.BA(x)) / (s.TE(x) - s.BA(x)), 0, .69), ag._c, ag._arr) - .5 * s.radio * (1 - smoothstep(0, s.xh * .8, x)); g = .06 * s.radio; return s.p(L * x, g * np.logaddexp(a / g, b / g), k)
            k0 = s.JK[0]; k9 = min(k0 + .80 * s.Sec, s.k2 + .72 * s.tronco); lar = .55 * s.radio
            for i, x in enumerate(np.linspace(1.7 * s.xh, .30 * s.xh, 6)):
                for k in np.arange(k9, k0, -lar * .26):
                    x2 = x + r.normal(0, .03 * s.radio); j, w = s.pa(x2, L); c = T(s.ala.get("esc", s.col(2.5, 1.0))) * np.exp(r.normal(0, .08)); apoyada(m, F, x2, k + r.normal(0, .04) * lar, .03 * lar, lar, lar * .30, 0, COB, j, w, c, alza=.03 * lar, sube=.07 * lar, nl=4, fuera=np.array([0, 1., 0]), combado=.02 * lar)

    def rabo(s, m):
        c = s.cola; j, w = np.array([3]), np.array([1.0]); r = s.r_; k0 = s.k2 + .88 * s.tronco; y = float(s.yc(k0)); a_, b_ = T(c["col"]), T(c.get("pun", c["col"])); co = c.get("corte", (.75, .85)); fo = c.get("forma", 0); an = c.get("an", .20) * s.TL
        for L in (1, -1):
            for i in range(6):
                q = (i + .42) / 6; a = q * c.get("ang", .35); ln = s.TL * (1 + .06) * (1 + fo * q ** 2 if fo > 0 else 1 + fo * q); fil = c.get("filo", 0) and i == 5; anc = an * (.45 if fil else 1); ln = ln * (1 + c["filo"]) if fil else ln; ex = T(c["ext"]) if "ext" in c and i >= 5 - c.get("n_ext", 1) else None; v = np.exp(r.normal(0, .05)); ro = s.p(L * .10 * s.radio * q, y + .05 * s.radio - .006 * i * s.TL, k0)
                remera(m, ro, ro + ln * np.array([L * np.sin(a), -.03, -np.cos(a)]), anc, np.array([-L * .08, 1., 0]), COLA if s.barras else PRIM, j, w, lambda z, v=v, ex=ex: ag.mezcla(ex if ex is not None else a_, b_, smoothstep(*co, z)) * v, asim=.5 + L * .10 * (i > 0), nl=9, nc=3, romo=.45 if not fil else 1.6)
            for cara in (1, -1):
                for f0, la in ((.0, .42), (-.05, .36), (-.12, .32)):
                    for q in np.linspace(.05, .95, 5):
                        a = q * c.get("ang", .35) * .9; kk = k0 + f0 * s.tronco; la2 = min(la * s.TL, .9 * s.radio); ro = s.p(L * .22 * s.radio * q, s.yc(kk) + cara * .55 * s.hh(kk), kk); remera(m, ro, ro + la2 * np.array([L * np.sin(a), -.10 * cara, -np.cos(a)]), la2 * .45, np.array([L * q * .25, cara, 0.]), COB if cara > 0 else PLUMON, j, w, T(c.get("sob", s.col(2.95, 1.)) if cara > 0 else c.get("sub", s.col(2.95, -1.))) * np.exp(r.normal(0, .08)), nl=4, nc=3, romo=.05)
        if s.tren:
            t = s.tren
            for i in range(t["n"]):
                q = (i + .5) / t["n"]; L = 1 if i % 2 else -1; ln = t["l"] * (.35 + .65 * r.random() ** .6); a = L * q * t["ang"]; ro = s.p(L * q * .3 * s.radio, y + .06 * s.radio + .05 * s.radio * r.random(), k0 - .1 * s.tronco * r.random()); c1, c2, c3 = map(T, t["col"])
                def cc(z): o = ag.mezcla(c1, c2, smoothstep(.2, .8, z)); return ag.mezcla(o, c3, np.exp(-((z - .93) / .035) ** 2)) if t.get("ojo") else ag.mezcla(o, c3, smoothstep(.75, 1, z))
                remera(m, ro, ro + ln * np.array([np.sin(a), -t.get("cae", .06) * r.random(), -np.cos(a)]), t["an"], np.array([r.normal(0, .15), 1, 0]), t.get("tipo", PLUMON), j, w, cc, nl=14, nc=3, romo=.3)
                if t.get("ocelos") and ln > .55 * t["l"]:
                    d = np.array([np.sin(a), -t.get("cae", .06) * .5, -np.cos(a)]); d /= np.linalg.norm(d); fin = m.v[-1].reshape(14, -1, 3); fin = fin[:, fin.shape[1] // 2]; dd = fin[-1] - fin[-3]; dd /= np.linalg.norm(dd); cen = fin[-3]
                    for h, (co, lo, an) in enumerate(t["ocelos"]): remera(m, cen - dd * lo * .5 + (0, .0035 * (h + 1), 0), cen + dd * lo * .5 + (0, .0035 * (h + 1), 0), an, np.array([0, 1., 0]), CUERPO, j, w, T(co), nl=7, nc=3, romo=1.6, comba=.02)

    def adornos(s, m):
        r = s.r_
        for c in s.cresta:      # (u, lado, largo, ancho, elevacion, color, n, tipo)
            for i in range(c["n"]):
                L = (1 if i % 2 else -1) if c.get("lado", 0) or c["n"] > 1 else 0; k = c["u"] * s.LH + r.normal(0, .06) * s.LH * c.get("dis", 1); la = c.get("lado", 0) + r.random() * c.get("azar", .15); th = L * la; p = s.F(k, th); e = c["el"] + r.normal(0, .12); ln = c["l"] * (1 + r.normal(0, .15)); d = np.array([np.sin(th) * .5 * np.sin(e), np.sin(e), -np.cos(e)]); j, w = s.pc(k)
                remera(m, p - d * .1 * ln, p + d * ln, c["an"], np.array([L * .6 + .01, np.cos(e), np.sin(e)]), c.get("tipo", LANZA), j, w, T(c["col"]) * np.exp(r.normal(0, .06)), nl=5, nc=3, romo=.2)
        if s.collar:
            for fila in range(3):
                for t in np.linspace(-np.pi, np.pi, 26, endpoint=False): k = s.collar[0] * s.LH + fila * .10 * s.cab; j, w = s.pc(k); p = s.F(k, t); d = np.array([np.sin(t) * .5, np.cos(t) * .5, -.75]); remera(m, p - d * .02, p + d * s.cab * .75, s.cab * .42, np.array([np.sin(t), np.cos(t), .3]), PLUMON, j, w, T(s.collar[1]) * np.exp(r.normal(0, .05)), nl=4, nc=3, romo=.1)
        if s.disco:             # disco facial de los buhos: plumas en abanico desde los ojos
            c1, c2, fr = s.disco[:3]; R = s.cab * s.disco[3]; j, w = np.array([2]), np.array([1.0])
            def D(L):
                def F(ro, ph): x = L * (.40 * R + ro * np.cos(ph)); y = ro * np.sin(ph); q = np.hypot(x, y) / R; return s.p(x, s.yc(0) + .10 * s.cab + y, -.16 * s.LH + .32 * s.LH * q ** 2)
                return F
            for L in (1, -1):
                for ro in np.linspace(.92, .12, 9) * R * .78:
                    n = int(6 + 26 * ro / R)
                    for i in range(n):
                        ph = (i + r.random() * .6) / n * 2 * np.pi; x = .40 * R + ro * np.cos(ph); 
                        if x < -.02 * R: continue
                        q = np.hypot(x, ro * np.sin(ph)) / R; co = ag.mezcla(T(c1), T(c2), smoothstep(.55, .85, q)); co = ag.mezcla(co, T(fr), smoothstep(.90, 1.02, q)); la = .24 * R; apoyada(m, D(L), ro, ph, la, 0, 0, .55 * la / 2 / max(ro, .1 * R), CARA, j, w, co * np.exp(r.normal(0, .06)), alza=.01 * R * (2 - ro / R), sube=.03 * R, nl=3, fuera=np.array([0, 0, 1.]), combado=0)

    def detalle(s):
        m = Malla(True); cab = np.array([2]), np.array([1.0]); one = lambda n, c: np.broadcast_to(lineal(color(c)) if isinstance(c, str) else c, (n, 3)); y0 = float(s.yc(0)); b = s.pico; LP = s.PL * b.get("fl", 1); DP, WP = s.PD / 2 * b.get("fd", 1), s.PW / 2 * b.get("fw", 1)
        # pico: eje que se curva, media altura arriba y abajo
        n = 40; t = np.linspace(0, 1, n); c0, un = b.get("curva", .15), b.get("una", 0); th = c0 * t ** 1.5 * 1.6 + un * smoothstep(.72, 1, t) ** 1.5; qb = b.get("quiebre", 0); th = th + qb * smoothstep(.38, .56, t); seg = np.diff(t, prepend=0) * LP; cz, cy = np.cumsum(seg * np.cos(th)), -np.cumsum(seg * np.sin(th))
        gr = b.get("perfil", 1.0); hu = DP * 1.1 * np.clip(1 - t ** (1.15 * gr) , 0, 1) ** (.85 if gr < 1.6 else .55) + DP * .02; hl = DP * .85 * np.clip(1 - (t / b.get("inf", .93)) ** (1.2 * gr), 0, 1) ** .9
        an = WP * (np.clip(1 - t ** (1.3 * gr), 0, 1) ** .8 + .03) if not b.get("pala") else WP * (.82 + .30 * smoothstep(.3, .8, t)) * np.sqrt(np.clip(1 - np.clip((t - .82) / .18, 0, 1) ** 2, .0, 1)) + 1e-5
        a = np.linspace(0, np.pi, 13); stops = b["col"]; low = b.get("col_inf", stops)
        def cs(st, tt): xs = [q[0] for q in st]; cc = np.array([lineal(color(q[1])) for q in st]); return np.stack([np.interp(tt, xs, cc[:, k]) for k in range(3)], -1)
        nr = np.stack([np.sin(th), np.cos(th)], -1)
        for cara, hs, st in ((1, hu, stops), (-1, hl, low)):
            V = []
            ring = np.concatenate([np.stack([np.cos(a), np.sin(a)], -1), np.stack([np.linspace(-1, 1, 9)[1:], np.zeros(8)], -1)]); nv = len(ring); aw = an * (1 if cara > 0 else .90)
            for i in range(n):
                h = hs[i] * ring[:, 1] * cara; V.append(np.stack([aw[i] * ring[:, 0], y0 + cy[i] + nr[i, 1] * h - cara * -.0, s.zc + .10 * s.LH * 0 + cz[i] + (.14 if s.disco else .02) * s.LH + nr[i, 0] * h], -1))
            V = np.concatenate(V); C_ = np.repeat(cs(st, t), nv, 0)
            if "banda" in b and cara > 0: C_ = C_ * 1
            m.add(V, np.zeros((len(V), 2)), rejilla(n, nv), *cab, None, C_)
        if b.get("bolsa"):
            q, g = np.meshgrid(np.linspace(0, 1, 22), np.linspace(0, 2 * np.pi, 15), indexing="ij"); rr = np.sin(np.pi * q ** .7) ** .8 * b["bolsa"][0]; V = np.stack([rr * .55 * np.cos(g) , y0 - DP * .4 - rr * .7 + rr * np.sin(g) * .8, s.zc + LP * .80 - q * (LP * .80 + b["bolsa"][2])], -1); m.add(V.reshape(-1, 3), np.zeros((q.size, 2)), rejilla(22, 15), *cab, None, one(q.size, b["bolsa"][1]))
        if b.get("cera"):
            q, g = np.meshgrid(np.linspace(0, np.pi, 9), np.linspace(0, 2 * np.pi, 13), indexing="ij")
            for L in (1, -1): V = np.stack([L * WP * .45 + WP * .5 * np.sin(q) * np.cos(g), y0 + DP * .75 + DP * .35 * np.cos(q), s.zc + .13 * s.LH + LP * .12 + LP * .16 * np.sin(q) * np.sin(g)], -1); m.add(V.reshape(-1, 3), np.zeros((q.size, 2)), rejilla(9, 13), *cab, None, one(q.size, b["cera"]))
        # ojos
        kk, yo, ro = s.ojo; R = ro * s.cab; q, g = np.meshgrid(np.linspace(0, np.pi * .55, 12), np.linspace(0, 2 * np.pi, 21), indexing="ij"); sr = np.sin(q); c = ag.mezcla(lineal(color("#050505")), lineal(color(s.iris)), smoothstep(.46, .54, sr)); c = ag.mezcla(c, lineal(color("#0b0908")), smoothstep(.82, .92, sr))
        for L in (1, -1):
            if s.disco: e = np.array([L * .22, 0, 1.0]); o = s.p(L * .40 * s.cab * s.disco[3], s.yc(0) + .10 * s.cab, -.16 * s.LH + .32 * s.LH * .16)
            else: k_ = kk * s.LH; tt = np.arccos(np.clip(yo * s.cab / s.hh(k_), -1, 1)); o = s.F(k_, L * tt); e = np.array([L * 1.0, .05, s.frente])
            e = e / np.linalg.norm(e); u1 = np.cross([0, 1, 0], e); u1 /= np.linalg.norm(u1); u2 = np.cross(e, u1); d = np.cos(q)[..., None] * e + sr[..., None] * (np.cos(g)[..., None] * u1 + np.sin(g)[..., None] * u2); m.add((o - e * R * .52 + d * R * 1.12).reshape(-1, 3), np.zeros((q.size, 2)), rejilla(12, 21), *cab, None, c.reshape(-1, 3))
        def tubo(p, r, c, j, n=9):
            p = np.asarray(p, float); k = np.linspace(0, 1, len(p)); g = np.linspace(0, 1, (len(p) - 1) * 4 + 1); cc, rr = interp(g, k, p), interp(g, k, np.asarray(r, float)); a = np.linspace(0, 2 * np.pi, n); V = []; TT = np.gradient(cc, axis=0); TT /= np.linalg.norm(TT, axis=1, keepdims=True)
            for ci, ri, ti in zip(cc, rr, TT): e1 = np.cross(ti, [1, .1, 0]); e1 /= np.linalg.norm(e1); V.append(ci + ri * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(ti, e1)))
            m.add(np.concatenate(V), np.zeros((len(g) * n, 2)), rejilla(len(g), n), np.array([j]), np.array([1.0]), None, one(len(g) * n, c))
        if s.patas:
            tp, l, rp, cp = s.patas[:4]; ga = s.patas[4] if len(s.patas) > 4 else "#1a1a1a"
            for L in (1, -1):
                x = L * .32 * s.radio; k0 = s.k2 + (.70 if tp != "garra" else .62) * s.tronco; y1 = float(s.yc(k0) - s.hh(k0) * .80); k1 = k0 + l; y2 = float(s.yc(s.k3)) - (.30 * s.radio if tp == "garra" else .12 * s.radio); tubo([s.p(x, y1, k0), s.p(x, (y1 + y2) / 2 - .05 * s.radio, k0 + .5 * l), s.p(x, y2, k1)], [rp * 1.1, rp * (1.25 if tp == "larga" else .9), rp], cp, 0); de = l * (.28 if tp == "larga" else .55)
                for an_ in (-.32, 0, .32): d = np.array([np.sin(an_), -.05, -np.cos(an_)]); q = s.p(x, y2, k1); tubo([q, q + d * de * .6, q + d * de + np.array([0, -.1 * de, 0])], [rp * .85, rp * .65, rp * .45], cp, 0, 7); (tp == "garra") and tubo([q + d * de, q + d * de * 1.18 + np.array([0, -.16 * de, 0]), q + d * de * 1.14 + np.array([0, -.46 * de, 0])], [rp * .6, rp * .4, rp * .04], ga, 0, 7)
        if s.calva:
            k = np.linspace(s.kini, s.calva[0] * s.LH * 1.06, 24); th = np.linspace(-np.pi, np.pi, 25); Y, H = np.meshgrid(k, th, indexing="ij"); V = s.F(Y, H) ; ru = 1.07 + .022 * np.sin(Y / s.LH * 60)[..., None]; V = s.p(0, s.yc(Y), Y) + (V - s.p(0, s.yc(Y), Y)) * ru; m.add(V.reshape(-1, 3), np.zeros((V.size // 3, 2)), rejilla(24, 25), *cab, None, one(V.size // 3, s.calva[1]))
        if s.extra: s.extra(s, m, tubo)
        return m

    def partes(s):
        s.r_ = ag.r_ = np.random.default_rng(5); m = Malla(); s.cuerpo(m); s.alas(m); s.aleta or s.escapulares(m); s.rabo(m); s.adornos(m); return {"plumas": (m, dict(tex=atlas(), rugoso=.70, doble=True)), "detalle": (s.detalle(), dict(color=[1, 1, 1], rugoso=.28))}

    def pose(s, sube, dobla, giro=0., mano=0.):
        r = {}
        for L, h in ((1, 4), (-1, 7)): r[h] = rot((0, 0, 1), L * sube) @ rot((0, 1, 0), -L * dobla * .5) @ rot((1, 0, 0), giro); r[h + 1] = rot((0, 1, 0), L * dobla * .2) @ rot((0, 0, 1), L * mano * .4); r[h + 2] = rot((0, 0, 1), L * mano) @ rot((0, 1, 0), L * dobla * 1.2)
        return r

    def aleteo(s, f):
        p = 2 * np.pi * f; v = -np.sin(p); up = max(v, 0); r = s.pose(.08 + s.amp * np.cos(p), .32 * up * (not s.aleta), -.12 * v, -.24 * v * (.4 if s.aleta else 1) - .04); r[3] = rot((1, 0, 0), .06 * np.sin(p)); r[2] = rot((1, 0, 0), -.03 * np.cos(p)); return r, {0: np.array([0, -.010 * s.env * np.cos(p - .5) * (not s.aleta), 0])}

    def planeo(s, f): p = 2 * np.pi * f; r = s.pose(.02 + .025 * np.sin(p), 0); r[3] = rot((0, 0, 1), .05 * np.sin(p)); return r, {0: np.array([0, .005 * s.env * np.sin(p), 0])}

    def clips(s):
        if s.clips_: return {"nadar": [s.aleteo(k / s.N) for k in range(s.N + 1)]}
        n = max(12, int(2 * s.FPS)); return {"planear": [s.planeo(k / n) for k in range(n + 1)], "aletear": [s.aleteo(k / s.N) for k in range(s.N + 1)]}


# ---------- pinturas: u (0-1 cabeza, 1-2 cuello, 2-3 tronco), up (1 lomo, -1 vientre) ----------
def ht(h): return color(h) if isinstance(h, str) else h
def M(a, b, t): return ht(a) + (ht(b) - ht(a)) * float(t)
class _C(np.ndarray): pass
_T0 = T
T = lambda h: lineal(ht(h)) / .60
def dos(lomo, vien, corte=-.1, an=.25): return lambda u, up: M(vien, lomo, S(corte - an, corte + an, up))
def capa(base, *cs):
    """cs: (u0, u1, up0, up1, color): zonas con borde suave."""
    def f(u, up):
        c = ht(base(u, up)) if callable(base) else ht(base)
        for u0, u1, a, b, co in cs: c = M(c, co, (1 if u0 <= 0 else S(u0 - .07, u0 + .07, u)) * (1 - S(u1 - .07, u1 + .07, u)) * S(a - .12, a + .12, up) * (1 - S(b - .12, b + .12, up)))
        return c
    return f
def ALA(cob, sec, pri, inf, sec_p=None, pri_p=None, **k): return dict(cob=[cob, cob] if isinstance(cob, str) else list(cob) * (2 if len(cob) == 1 else 1), sec=sec, pri=pri, inf=inf, sec_p=sec_p or sec, pri_p=pri_p or pri, **k)
G_ = lambda *c, **k: dict(col=[(i / max(len(c) - 1, 1), x) for i, x in enumerate(c)], **k)


def bolsa_roja(s, m, tubo):
    q, g = np.meshgrid(np.linspace(0, np.pi, 18), np.linspace(0, 2 * np.pi, 21), indexing="ij"); R = s.cab * 1.25; V = np.stack([R * .8 * np.sin(q) * np.cos(g), s.yc(s.k1) - s.cab * 1.05 + R * .85 * np.sin(q) * np.sin(g), s.zc - s.k1 * .95 + R * 1.25 * np.cos(q)], -1); m.add(V.reshape(-1, 3), np.zeros((q.size, 2)), rejilla(18, 21), np.array([1]), np.array([1.0]), None, np.broadcast_to(lineal(color("#c9201c")), (q.size, 3)))
def caruncula(s, m, tubo): z = lambda k, y: s.p(0, s.yc(max(k, 0)) + y * s.cab, k); tubo([z(-.18 * s.LH, .45), z(.05 * s.LH, 1.0), z(.35 * s.LH, 1.18), z(.6 * s.LH, 1.0)], [s.cab * .05, s.cab * .20, s.cab * .20, s.cab * .05], "#6d4540", 2)


def fichas():
    A = Ave
    return {
     "arpia": lambda: A("Águila arpía", "Harpia harpyja", 2.0, .42, .098, .047, .05, capa(dos("#3b3f45", "#eceae4", -.05), (0, 1.75, -1.2, 1.2, "#a9adb0"), (1.7, 2.25, -1.2, 1.2, "#25272b")), ALA(["#3a3e44", "#44494f", "#2f3237"], "#6b7075", "#74797d", "#d9d8d2", "#2a2c30", "#2a2c30"), G_("#5a5f66", "#33363b", "#16171a", curva=.45, una=1.0, inf=.72, fd=1.1), dict(col="#8a8d8f", pun="#2a2c30", ang=.38), dedos=6, punta=.55, redondo=.25, iris="#7d6a45", barras=True, patas=("garra", .10, .013, "#e3b32a"), cresta=[dict(u=.75, l=.085, an=.026, el=.95, col="#4a4e54", n=12, lado=.25, azar=.5, tipo=COB)]),
     "halcon_peregrino": lambda: A("Halcón peregrino", "Falco peregrinus", 1.02, .21, .058, .029, .012, capa(dos("#4b5a69", "#efe9dc", -.05), (0, 1.0, .05, 1.2, "#20272f"), (.35, .62, -.75, .2, "#20272f")), ALA(["#465564", "#3f4d5b"], "#4a5866", "#3a4551", "#d5d3ca", "#38434f", "#23292f"), G_("#e3c04a", "#6d7f8f", "#1c2026", curva=.6, una=.9, inf=.70), dict(col="#5f6d7a", pun="#2a323b", ang=.20), flecha=.55, punta=.9, redondo=.05, barras=True, iris="#1c120c", patas=("garra", .05, .006, "#e3b32a")),
     "condor_andino": lambda: A("Cóndor andino", "Vultur gryphus", 3.0, .60, .135, .050, .10, lambda u, up: ht("#17181b"), ALA(["#1a1b1f", "#1d1f23", "#d9d9d4"], "#e3e3de", "#17181a", "#1b1c1f", "#c9c9c4", corte_s=(.8, .95), mano="#1a1b1e"), G_("#5b4a40", "#8a7a66", "#e6dcc0", curva=.35, una=1.0, inf=.78, fw=.7), dict(col="#1a1b1e", ang=.38), dedos=7, punta=.60, redondo=.16, calva=(1.12, "#a8685a"), collar=(1.1, "#f3f3ee"), extra=caruncula, iris="#8a5a3a", rcu=.042, patas=("garra", .12, .016, "#6a6660"), amp=.5),
     "buho_real": lambda: A("Búho real", "Bubo bubo", 1.7, .38, .115, .076, .02, capa(dos("#6b5234", "#c79a5c", -.1), (0, 1, .55, 1.2, "#4f3b24")), ALA(["#6e5436", "#7d6240", "#5b4529"], "#a5814e", "#b08a55", "#d3b27e", "#5b4529", "#5b4529"), G_("#3a3a3c", "#1b1b1d", curva=.7, una=.9, inf=.7, fl=.75), dict(col="#a5814e", pun="#6b5234", ang=.35), dedos=4, punta=.6, redondo=.2, barras=True, romo=.94, disco=("#cbb189", "#b08d5b", "#33261a", 1.0), ojo=(.1, .1, .25), iris="#f08a1c", patas=("garra", .06, .015, "#b8935c"), cresta=[dict(u=.22, l=.075, an=.022, el=.95, col="#3a2b1a", n=14, lado=.62, azar=.18, dis=.6, tipo=CUERPO)]),
     "lechuza": lambda: A("Lechuza común", "Tyto alba", .90, .20, .055, .045, .012, dos("#d3a45c", "#fbf8f1", .0), ALA(["#cf9f58", "#c49a5e", "#d9ad6c"], "#dcb67c", "#dfbd88", "#fbf9f4", "#c08e4b", "#c08e4b"), G_("#e9d9c2", "#dcc6a9", curva=.7, una=.8, inf=.7, fl=.75), dict(col="#dfbb84", pun="#d0a366", ang=.35), dedos=0, punta=.7, redondo=.12, barras=True, romo=.94, disco=("#fdfcf8", "#fbf9f3", "#a8743a", 1.0), ojo=(.1, .1, .19), iris="#120c0a", patas=("garra", .05, .005, "#d9c9b0")),
     "albatros": lambda: A("Albatros errante", "Diomedea exulans", 3.1, .62, .140, .066, .10, lambda u, up: ht("#f4f4f0"), ALA(["#f1f1ec", "#e6e6e2", "#5a5c5f"], "#2a2b2e", "#1f2022", "#f3f3ef", mano="#2a2b2e"), G_("#efc3ab", "#f0cbb0", "#e9d2a6", curva=.05, una=1.0, inf=.88, fd=.95, perfil=1.9), dict(col="#efefeb", pun="#2b2c2e", corte=(.85, .95), ang=.35), flecha=.12, punta=1, redondo=0, cuerda=.95, frente=.4, aguda=1, patas=("palma", .10, .010, "#c9b3b0"), amp=.45, wl=.70),
     "gaviota": lambda: A("Gaviota argéntea", "Larus argentatus", 1.38, .30, .068, .034, .03, capa("#f7f7f4", (2.15, 2.75, .25, 1.2, "#a9b4bd")), ALA(["#a9b4bd", "#a4afb8"], "#aeb8c0", "#a4aeb6", "#f4f4f1", "#f4f4f1", "#1a1b1d", corte=(.50, .60), corte_s=(.80, .90), esc="#a9b4bd"), dict(col=[(0, "#f0bd2e"), (.8, "#f0bd2e"), (1, "#f3d46a")], col_inf=[(0, "#f0bd2e"), (.62, "#f0bd2e"), (.74, "#d8301c"), (1, "#f0bd2e")], curva=.05, una=.9, inf=.92, perfil=1.8), dict(col="#f8f8f5", ang=.35), flecha=.32, punta=1, redondo=.0, iris="#e6d77a", patas=("palma", .06, .005, "#e5a99a")),
     "pelicano": lambda: A("Pelícano pardo", "Pelecanus occidentalis", 2.1, .46, .115, .042, .14, capa(dos("#6f675d", "#4d433a", -.1), (0, 1.0, -.2, 1.2, "#efe3b4"), (.95, 2.05, -1.2, 1.2, "#5b3a22")), ALA(["#7d766b", "#8c857a", "#6b645a"], "#5d564d", "#33302c", "#857d72", "#4a443d", "#201e1c"), G_("#8a7a68", "#b59a7a", "#c98a5a", curva=.0, una=.9, inf=.97, perfil=3.2, fd=.55, bolsa=(.040, "#6b5a48", .06)), dict(col="#6b645a", ang=.40), dedos=5, punta=.75, redondo=.12, iris="#d9cfae", lcab=.115, patas=("palma", .10, .010, "#3a3632"), amp=.5),
     "fragata": lambda: A("Fragata", "Fregata magnificens", 2.25, .36, .078, .034, .05, lambda u, up: ht("#17181d"), ALA(["#1b1c22", "#26242a", "#1b1c20"], "#1a1b20", "#141519", "#1a1a1e"), G_("#7a7f86", "#8b9097", "#5b6067", curva=.05, una=1.2, inf=.88, perfil=2.2, fw=.6), dict(col="#17181c", ang=.17, forma=.35, an=.10), flecha=.52, punta=1, redondo=0, extra=bolsa_roja, iris="#1a1210"),
     "flamenco": lambda: A("Flamenco", "Phoenicopterus roseus", 1.55, .36, .085, .034, .46, lambda u, up: M("#f7d9d6", "#f3bfc0", S(.5, 2.4, u)), ALA(["#f0707a", "#e8505f", "#ef8089"], "#1c191b", "#1a1719", "#ee6673", esc="#f3b3b6"), G_("#f4c6c4", "#f2b0b0", "#e98c92", "#1a1718", "#141213", curva=.1, quiebre=1.05, inf=.96, perfil=1.5, fd=1.0), dict(col="#f4c4c4", ang=.30), rcu=.021, dedos=4, punta=.7, redondo=.1, iris="#f0d23a", patas=("larga", .56, .0065, "#ea6f80")),
     "garza_azulada": lambda: A("Garza azulada", "Ardea herodias", 1.9, .36, .082, .036, .16, capa(dos("#7d8b99", "#6b7682", -.2), (0, .95, -1.2, 1.2, "#f2f2ee"), (.15, .95, .45, .95, "#1c2026"), (.95, 2.1, -1.2, 1.2, "#b0a6a4"), (.95, 2.3, -1.2, -.75, "#efeeea")), ALA(["#8493a1", "#8d9ba8", "#7a8997"], "#3a4450", "#262d36", "#8592a0"), G_("#d9b23a", "#d9b23a", "#8a7a3a", curva=0, perfil=1.0, inf=1.0), dict(col="#75838f", ang=.28), rcu=.030, lcab=.095, dedos=5, punta=.6, redondo=.18, iris="#f0cf3a", patas=("larga", .38, .0065, "#6a5f45"), cresta=[dict(u=.85, l=.13, an=.010, el=.10, col="#15181d", n=4, lado=.2, azar=.1, dis=.2)], amp=.55),
     "anade_real": lambda: A("Ánade real", "Anas platyrhynchos", .90, .27, .066, .031, .055, capa(dos("#867b70", "#c9c6bf", .05, .4), (0, 1.62, -1.2, 1.2, "#0f5a3a"), (1.62, 1.86, -1.2, 1.2, "#f4f4f0"), (1.86, 2.34, -1.2, .35, "#5a3020"), (1.86, 2.2, .35, 1.2, "#6f5d50"), (2.78, 3.2, -1.2, 1.2, "#1a1c1b")), ALA(["#8a8178", "#857c73", "#77706a"], "#2b4fc0", "#7d756c", "#efeeea", "#f1f1ee", "#5f5851", corte_s=(.82, .9), esc="#9a9086"), G_("#d9c23a", "#cdb934", "#b9a62e", curva=-.05, pala=True, perfil=2.4, inf=.97, fd=.8), dict(col="#efeeea", ang=.40), rcu=.024, flecha=.35, punta=.95, redondo=.02, patas=("palma", .04, .005, "#e8762a"), amp=.7),
     "cisne": lambda: A("Cisne", "Cygnus olor", 2.25, .58, .135, .046, .52, lambda u, up: ht("#fafaf7"), ALA(["#fafaf7"], "#f7f7f3", "#f5f5f1", "#f3f3ef"), dict(col=[(0, "#141416"), (.10, "#141416"), (.16, "#e87428"), (.9, "#e87428"), (1, "#1b1a1a")], curva=-.03, una=.3, pala=True, perfil=2.2, inf=.96, cera="#111113"), dict(col="#f8f8f5", ang=.35), rcu=.032, lcab=.13, dedos=5, punta=.65, redondo=.14, patas=("palma", .10, .011, "#2b2a2b"), amp=.55),
     "pinguino_rey": lambda: A("Pingüino rey", "Aptenodytes patagonicus", .86, .56, .105, .056, .06, capa(dos("#3a4552", "#f7f6f1", -.10, .12), (0, 1.35, -1.2, 1.2, "#15171b"), (.55, 1.25, -.55, .45, "#f39a1c"), (1.3, 2.0, -1.2, -.45, "#f6b53a")), ALA(["#4a5868", "#4f5e6e"], "#4a5868", "#4a5868", "#f1f1ec"), dict(col=[(0, "#17181b"), (1, "#101113")], col_inf=[(0, "#ef8a3a"), (.7, "#ef8a3a"), (1, "#17181b")], curva=.18, perfil=1.0, inf=.98), dict(col="#2a323c", ang=.25, an=.25), rcu=.056, lcab=.14, aleta=True, cuerda=.60, wl=.27, iris="#5a3a22", patas=("palma", .05, .013, "#2a2a2d"), amp=.55, clips_=1),
     "paloma": lambda: A("Paloma bravía", "Columba livia", .67, .185, .048, .0195, .02, capa("#8f9aa8", (0, 1.05, -1.2, 1.2, "#5a6878"), (1.05, 2.1, -1.2, 1.2, "#3f7a68"), (1.8, 2.15, -1.2, 0, "#7a4f7d"), (2.6, 3, .3, 1.2, "#d9dee2")), ALA(["#98a3b0", "#a0abb7", "#a9b3be"], "#a3adb9", "#7d8792", "#e3e6e8", "#26292e", "#4a525b", corte_s=(.62, .72)), G_("#3a3a3f", "#2a2a2e", curva=.15, una=.4, cera="#e9e6e0", fd=1.15, fw=1.3), dict(col="#8a95a3", pun="#2a2e34", ang=.42), flecha=.30, punta=.9, redondo=.04, iris="#e8641c", patas=("palma", .025, .003, "#c9404a"), amp=.75),
     "guacamayo": lambda: A("Guacamayo rojo", "Ara macao", 1.05, .27, .064, .040, .025, capa("#d8201c", (0, .52, -.75, .55, "#f3e6da"), (2.55, 3.2, -1.2, 1.2, "#3f86d8")), ALA(["#d8201c", "#e33a1c", "#f2c21c"], "#2f62c9", "#2350b8", "#c9301f", "#2a56b8", "#1c3f98", mano="#2f6a9c", esc="#d8201c"), dict(col=[(0, "#f1e8d6"), (.75, "#eadfca"), (1, "#3a332c")], col_inf=[(0, "#161517"), (1, "#161517")], curva=.75, una=.9, inf=.55, fd=.92, perfil=1.3), dict(col="#cf1f1c", pun="#2f62c9", ang=.16, forma=-.72, an=.07, corte=(.82, .95)), punta=.7, redondo=.12, iris="#f0e2a0", ojo=(.36, .28, .14), amp=.7),
     "tucan": lambda: A("Tucán pico iris", "Ramphastos sulfuratus", .60, .19, .050, .030, .015, capa("#17171b", (.12, 2.12, -1.2, .30, "#f2dc2e"), (2.12, 2.24, -1.2, .1, "#d1281e"), (2.72, 3.2, -1.2, -.2, "#c9241c"), (2.72, 3.2, .3, 1.2, "#f4f2ea")), ALA(["#17171b"], "#1a1a1e", "#1a1a1e", "#1d1d21"), dict(col=[(0, "#9fcf3a"), (.55, "#8cc63a"), (.72, "#f0932a"), (.88, "#c9301e"), (1, "#8a1c18")], col_inf=[(0, "#6fc0d8"), (.55, "#7ac6b0"), (.75, "#c9503a"), (1, "#9a1f1a")], curva=.38, una=.25, perfil=2.3, inf=.96, fd=1.05), dict(col="#17171b", ang=.22, forma=-.15), punta=.55, redondo=.25, dedos=3, iris="#3f8f3a", ojo=(.36, .25, .17), wl=.205, amp=.7),
     "ave_del_paraiso": lambda: A("Ave del paraíso", "Paradisaea raggiana", .56, .165, .040, .0205, .012, capa("#7a4326", (0, .85, .15, 1.2, "#f0c832"), (.85, 1.3, .15, 1.2, "#eec22c"), (0, 1.25, -1.2, .10, "#0f5a38"), (1.4, 1.75, -1.2, .1, "#eec22c"), (1.8, 2.35, -1.2, -.1, "#3a2218")), ALA(["#80472a", "#7a4326"], "#74402a", "#6d3b26", "#8a5a40", esc="#80472a"), G_("#a9bccb", "#93a8b8", curva=.15, perfil=1.3), dict(col="#74402a", ang=.25), punta=.6, redondo=.2, iris="#e8c832", tren=dict(n=70, l=.34, ang=.42, an=.030, col=("#d8421c", "#ee6a30", "#f6b89a"), cae=.35), amp=.7),
     "colibri": lambda: A("Colibrí garganta rubí", "Archilochus colubris", .105, .034, .0088, .0052, .002, capa(dos("#1f7038", "#e6e4da", -.1), (0, 1.7, -1.2, -.12, "#d0142c")), ALA(["#1f7038", "#2a7440", "#4a4a48"], "#5a5654", "#4b4745", "#b9c4b4", mano="#4a4a46"), G_("#1b1b1d", "#141416", curva=.04, perfil=1.6, fd=.8, fw=.9), dict(col="#2f6f40", pun="#1c1d20", ang=.35, forma=.12), flecha=.42, punta=1, redondo=0, amp=.85, cuerda=.85),
     "vencejo": lambda: A("Vencejo común", "Apus apus", .41, .100, .0215, .0145, .004, capa("#3a3029", (.0, .9, -1.2, -.5, "#b5a999")), ALA(["#3a302a", "#40362f"], "#453a33", "#2b2420", "#4a3f37"), G_("#1a1817", "#141212", curva=.3, una=.4), dict(col="#332a25", ang=.18, forma=.45, an=.13), flecha=.78, punta=1, redondo=0, amp=.6, ojo=(.32, .15, .20)),
     "golondrina": lambda: A("Golondrina", "Hirundo rustica", .33, .085, .0195, .0122, .004, capa(dos("#1f3470", "#f3e6d3", -.1), (0, .28, .1, 1.2, "#a5401f"), (0, 1.35, -1.2, -.15, "#a5401f"), (1.35, 1.9, -1.2, 0, "#1c2a55")), ALA(["#1f3470", "#24397a", "#22283a"], "#23262f", "#1f2129", "#eadac3", esc="#1f3470"), G_("#1a1a1d", "#131315", curva=.1), dict(col="#1f2638", ang=.32, forma=.35, filo=.75, an=.16), flecha=.50, punta=1, redondo=0, amp=.7),
     "cuervo": lambda: A("Cuervo", "Corvus corax", 1.3, .31, .074, .038, .035, lambda u, up: M("#15161c", "#23263a", S(.2, .9, up) * .7), ALA(["#1c1e2a", "#1a1c26"], "#191b26", "#15161c", "#17181c"), G_("#1d1d20", "#141416", curva=.35, una=.35, perfil=1.7, inf=.95), dict(col="#171820", ang=.33, forma=-.28), dedos=5, punta=.65, redondo=.18, iris="#1b120e", patas=("palma", .03, .005, "#17171a")),
     "gorrion": lambda: A("Gorrión común", "Passer domesticus", .23, .072, .0205, .0118, .004, capa(dos("#7d5836", "#aaa59c", -.15, .35), (0, 1.05, .55, 1.2, "#6b6a68"), (.35, 1.5, .10, .62, "#74401f"), (0, 1.75, -1.2, -.60, "#1b1816"), (.2, 1.3, -.55, .05, "#bdb9b2")), ALA(["#74452a", "#7d4524", "#80471f", "#84502c", "#d9d0c0", "#6f5236", "#665038"], "#54412f", "#54432f", "#d6d1c8", "#a5835a", "#6d573f"), G_("#26231f", "#1a1816", curva=.15, perfil=1.2), dict(col="#5a4735", ang=.28), punta=.65, redondo=.12, amp=.8),
     "pavo_real": lambda: A("Pavo real", "Pavo cristatus", 1.45, .46, .110, .036, .19, capa("#15409a", (.15, .8, .28, .50, "#dfe6ea"), (.15, .8, -.12, .02, "#dfe6ea"), (2.15, 3.2, .0, 1.2, "#246b45"), (2.35, 3.2, -1.2, -.05, "#1a3a33")), ALA(["#8f8264", "#857757", "#6e6047", "#2a4a58"], "#17304c", "#85502c", "#5d4d3d", pri_p="#4f3524", esc="#2c6b4a"), G_("#8a8578", "#6d695f", curva=.35, perfil=1.3), dict(col="#6d5136", ang=.35), rcu=.030, dedos=5, punta=.55, redondo=.25, iris="#2a1a12", tren=dict(n=120, l=1.25, ang=.26, an=.074, col=("#1d6a3c", "#476f2c", "#7a6a2c"), cae=.10, ocelos=(("#8a6a2a", .085, .070), ("#2a9a9a", .060, .050), ("#10246e", .036, .032))), cresta=[dict(u=.55, l=.055, an=.012, el=1.25, col="#1f5fc0", n=13, lado=.05, azar=.35, dis=.7, tipo=CUERPO)], patas=("palma", .08, .008, "#8a8070")),
     "martin_pescador": lambda: A("Martín pescador", "Alcedo atthis", .25, .072, .0215, .0150, .003, capa(dos("#1f9fd0", "#e2702a", -.05), (0, 1.3, .35, 1.2, "#1b8ab8"), (0, 1.2, -1.2, -.60, "#f6f2ea"), (.55, 1.15, -.35, .40, "#e2702a"), (1.1, 1.45, -.3, .3, "#f6f2ea")), ALA(["#17809c", "#1f94b0", "#1a7a94"], "#1a6a86", "#2b4a55", "#e39a62", esc="#1a86a4"), G_("#1b1b1e", "#141416", curva=0, perfil=1.0, fd=1.05), dict(col="#1c6fb0", ang=.3), punta=.65, redondo=.12, amp=.8, patas=("palma", .006, .0012, "#e0482a")),
     "picamaderos": lambda: A("Picamaderos norteamericano", "Dryocopus pileatus", .72, .22, .046, .024, .045, capa("#1b1b1d", (0, 1.0, -.62, -.28, "#f3f1ea"), (.0, 1.0, .28, .52, "#f3f1ea"), (.9, 2.0, -.6, .1, "#f3f1ea"), (0, 1.1, .60, 1.2, "#d5201c"), (.0, .5, -.75, -.5, "#d5201c")), ALA(["#1b1b1d"], "#1c1c1e", "#ecebe5", "#f1f0ea", "#1c1c1e", "#1a1a1c", corte=(.12, .25)), G_("#6a6d70", "#4a4d50", curva=0, perfil=1.1, inf=.97), dict(col="#1a1a1c", ang=.25, forma=-.35), rcu=.0165, lcab=.062, dedos=5, punta=.55, redondo=.22, iris="#e8c23a", cresta=[dict(u=.80, l=.048, an=.014, el=.62, col="#d5201c", n=24, lado=.0, azar=.45, dis=1.6)], amp=.7),
    }
