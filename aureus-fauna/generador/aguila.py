"""Aguila real (Aquila chrysaetos), con plumas individuales.

Planta: silueta de PhyloPic. Pico, tarso, cola y ala: AVONET.
Aleteo: Pennycuick (1990). Los puntos del brazo son una estimacion sobre la silueta.
"""
import numpy as np
from comun import *

B = 2.1                               # envergadura (m)
MASA, FPS, N = 4.25, 24, 10
r_ = np.random.default_rng(7)
# tipos de pluma en el atlas (columnas); 4 variantes (filas)
PRIM, SEC, COB, ORO, CUERPO, COLA, INFRA, CARA = range(8)


def pt(xf, yf, y):
    """Fraccion de silueta (lado, atras) y altura en metros -> metros."""
    return np.array([xf * B, y, (.16 - yf) * B])


# ---------- huesos ----------
esq = Esqueleto()
esq.add("cuerpo", None, pt(0, .17, 0)); esq.add("cuello", "cuerpo", pt(0, .095, .03)); esq.add("cabeza", "cuello", pt(0, .062, .058))
esq.add("cola", "cuerpo", pt(0, .245, .005))
AX = np.array([.036, .125, .255, .365]); AZ = np.array([.100, .132, .082, .064])
alto = lambda xf: .052 + .10 * (xf - .036) + .030 * np.sin(np.clip((xf - .036) / .46, 0, 1) * np.pi)
for s, d in (("izq", 1), ("der", -1)):
    for k, (n, pa) in enumerate((("humero", "cuerpo"), ("cubito", f"humero_{s}"), ("mano", f"cubito_{s}"))):
        esq.add(f"{n}_{s}", pa, pt(d * AX[k], AZ[k], alto(AX[k])))
HUE = {1: 4, -1: 7}


def peso_ala(xf, lado):
    """Reparte entre humero, cubito y mano segun la raiz de la pluma."""
    h = HUE[lado]
    if xf < .07: a = smoothstep(.025, .07, xf) * .999 + .001; return np.array([0, h]), np.array([1 - a, a])
    if xf < .19: a = smoothstep(.095, .155, xf); return np.array([h, h + 1]), np.array([1 - a, a])
    a = smoothstep(.215, .295, xf); return np.array([h + 1, h + 2]), np.array([1 - a, a])


# ---------- plumas ----------
def pluma(m, raiz, punta, ancho, normal, tipo, j, w, arco=0.0, comba=.10, asim=.5, corte=0.0, nl=8, nc=5, caida=0.0, romo=.5):
    """Lamina curva: raquis, dos vanos, comba y punta redondeada."""
    s = np.linspace(0, 1, nl) ** .9
    d = punta - raiz; lon = np.linalg.norm(d); t = d / lon
    n = normal - t * (normal @ t); n /= np.linalg.norm(n); lat = np.cross(n, t)
    eje = raiz + s[:, None] * d + (arco * lon * 4 * s * (1 - s))[:, None] * lat - (caida * lon * s ** 2)[:, None] * n
    per = (.22 + .78 * smoothstep(0, .28, s)) * np.sqrt(np.clip(1 - np.clip((s - (1 - romo * .45)) / (romo * .45), 0, 1) ** 2, 0, 1))
    per[-1] = .05 if nc > 5 else .36 * romo
    s = np.where(s > .8, .8 + (s - .8) * .9, s) if nc <= 5 else s
    c = np.linspace(-1, 1, nc)
    iz, de = asim * 2 * ancho / 2, (1 - asim) * 2 * ancho / 2
    ci = per * iz * (1 - corte * smoothstep(.42, .60, s)); cd = per * de * (1 - corte * .55 * smoothstep(.46, .66, s))
    off = np.where(c[None] < 0, c[None] * ci[:, None], c[None] * cd[:, None])
    v = eje[:, None] + off[..., None] * lat - (comba * ancho * c[None] ** 2 * per[:, None])[..., None] * n
    var = r_.integers(4)
    uu = (tipo + .5 + .47 * off / np.maximum((np.where(c[None] < 0, iz, de) * 1.0), 1e-9)) / 8
    vv = (var + .02 + .96 * s) / 4
    m.add(v.reshape(-1, 3), np.stack([uu, np.repeat(vv[:, None], nc, 1)], -1).reshape(-1, 2), rejilla(nl, nc), j, w)


BX = np.array([.0, .03, .06, .10, .15, .20, .25, .30, .35, .40, .43])
BA = lambda x: interp(x, BX, np.array([.104, .088, .079, .077, .076, .073, .068, .063, .059, .060, .064]))   # borde de ataque
TE = lambda x: interp(x, np.array([.03, .08, .15, .20, .25, .30, .35, .43]), np.array([.246, .250, .259, .258, .254, .246, .236, .218]))
DIR = lambda x: interp(x, np.array([.03, .20, .26, .30, .34, .40]), np.array([.02, .10, .22, .55, .95, 1.20]))      # angulo hacia fuera
espesor = lambda x: interp(x, np.array([.03, .12, .25, .37, .43]), np.array([.040, .034, .024, .010, .005]))


def sup_ala(x, c, cara):
    """Altura de la superficie del ala; c = fraccion de cuerda."""
    e = espesor(x)
    if cara > 0: p = np.where(c < .14, np.sqrt(np.clip(1 - (1 - c / .14) ** 2, 0, 1)), 1 - smoothstep(.14, .62, c))
    else: p = np.where(c < .10, np.sqrt(np.clip(1 - (1 - c / .10) ** 2, 0, 1)), 1 - smoothstep(.10, .42, c)) * -.42
    return alto(x) + e * p


PR = [(.262, .092), (.273, .090), (.284, .088), (.295, .086), (.306, .083), (.318, .080), (.330, .076), (.342, .072), (.353, .068), (.363, .064)]
PP = [(.312, .247), (.350, .241), (.388, .231), (.424, .216), (.458, .203), (.482, .194), (.500, .170), (.497, .133), (.488, .104), (.476, .079)]


def alas(m):
    for L_ in (1, -1):
        def pon(xr, yr, hr, xp, yp, hp, an, tipo, **k):
            j, w = peso_ala(xr, L_)
            nrm = np.array([0, k.pop("cara", 1), 0.]); 
            if L_ < 0 and "asim" in k: k["asim"] = 1 - k["asim"]
            if L_ < 0 and "arco" in k: k["arco"] = -k["arco"]
            pluma(m, pt(L_ * xr, yr, hr), pt(L_ * xp, yp, hp), an, nrm, tipo, j, w, **k)
        # primarias: las 6 externas con escotadura (dedos)
        for i, ((xr, yr), (xp, yp)) in enumerate(zip(PR, PP)):
            dedo = i >= 4
            pon(xr, yr, alto(xr) - .0016 * i, xp, yp, alto(min(xp, .43)) + (.030 if dedo else .004) - .0016 * i, .058 if dedo else .062, PRIM,
                asim=.70 if dedo else .62, corte=.50 if dedo else 0, arco=-.035, nl=16, nc=7, comba=.09, caida=-.05 if dedo else 0, romo=.55)
        # secundarias y terciarias
        for i, xr in enumerate(np.linspace(.250, .128, 16)):
            yr = np.interp(xr, AX, AZ) + .012; xp = xr + .040 * (xr - .10) / .15
            pon(xr, yr, alto(xr) + .0010 * i, xp, TE(xp) + r_.normal(0, .0012), alto(xp) - .006 + .0010 * i, .060, SEC, asim=.62, arco=-.02, nl=12, nc=7, romo=.8)
        for i, xr in enumerate(np.linspace(.118, .040, 7)):
            pon(xr, np.interp(xr, AX, AZ) + .008, alto(xr) + .017 + .001 * i, xr - .002, TE(xr) - .004 * i * .6, alto(xr) + .004 + .001 * i, .066, SEC, nl=10, nc=5, romo=.9)
        # coberteras: (cuerda de la raiz, largo, separacion, ancho)
        for cara, filas in ((1, [(.34, .058, .0105, .036), (.25, .044, .0095, .031), (.175, .036, .0068, .026), (.115, .030, .0058, .022), (.065, .025, .0050, .019), (.028, .021, .0044, .016), (.004, .016, .0040, .014)]),
                            (-1, [(.30, .052, .0110, .036), (.20, .042, .0100, .032), (.12, .034, .0070, .026), (.06, .026, .0055, .020), (.022, .020, .0046, .016), (.003, .015, .0040, .014)])):
            for q, (c, lar, sep, an) in enumerate(filas):
                for xr in np.arange(.036 + sep * .5 * (q % 2), .374 - .10 * c, sep):
                    xr = xr + r_.normal(0, sep * .08); cu = TE(xr) - BA(xr); a = DIR(xr) * (.55 if c < .08 else 1) + r_.normal(0, .035)
                    l2 = lar * (1 + r_.normal(0, .06)) * (1 - .25 * smoothstep(.30, .40, xr))
                    yr = BA(xr) + c * cu; xp, yp = xr + l2 * np.sin(a), yr + l2 * np.cos(a)
                    cp = (yp - BA(min(xp, .43))) / max(TE(min(xp, .43)) - BA(min(xp, .43)), .05)
                    h1, h2 = sup_ala(xr, c, cara), sup_ala(min(xp, .43), np.clip(cp, 0, 1), cara)
                    pon(xr, yr, h1 - cara * .0008, xp, yp, h2 + cara * (.0022 + .06 * l2), an, (COB if c > .1 else CUERPO) if cara > 0 else (INFRA if c > .1 else CUERPO), cara=cara, nl=6, nc=5, comba=.12, romo=1.0)


def carne(m):
    """Superficie del brazo bajo las plumas."""
    x = np.linspace(0, .388, 42); c = np.concatenate([np.linspace(.60, 0, 14), np.linspace(0, .60, 14)[1:]])
    for L_ in (1, -1):
        v, js, ws = [], [], []
        for xi in x:
            for k, ci in enumerate(c):
                ca = 1 if k < 14 else -1
                y = sup_ala(xi, ci, ca) - ca * .002 - .03 * (1 - smoothstep(0, .04, xi))
                v.append(pt(L_ * xi, BA(xi) + .002 + ci * (TE(xi) - BA(xi)), y)); j, w = peso_ala(xi, L_); js.append(j); ws.append(w)
        f = rejilla(len(x), len(c))
        m.add(np.array(v), np.tile([(CUERPO + .72) / 8, .15], (len(v), 1)), f if L_ > 0 else f[:, ::-1], np.array(js), np.array(ws))


# cuerpo: atras (fraccion), altura del centro, medio ancho, medio alto
C = np.array([[.026, .061, .013, .015], [.031, .063, .024, .026], [.040, .066, .034, .035], [.050, .067, .038, .040], [.062, .061, .044, .045],
              [.078, .046, .058, .055], [.100, .026, .080, .074], [.130, .002, .087, .090], [.165, -.012, .090, .096], [.200, -.012, .080, .084],
              [.235, -.003, .060, .060], [.262, .006, .038, .032], [.285, .010, .012, .010]])
cu = lambda yf: [interp(yf, C[:, 0], C[:, k]) for k in (1, 2, 3)]


def peso_cuerpo(yf):
    if yf < .070: a = float(smoothstep(.050, .078, yf)); return np.array([2, 1]), np.array([1 - a, a])
    if yf < .150: a = float(smoothstep(.078, .135, yf)); return np.array([1, 0]), np.array([1 - a, a])
    a = float(smoothstep(.235, .275, yf)); return np.array([0, 3]), np.array([1 - a, a])


OJO = np.array([.0325, .073, .0425])        # lado (m), altura (m), atras (fraccion)


def torso(m):
    yf = np.linspace(.026, .285, 60); a = np.linspace(0, 2 * np.pi, 33); v, js, ws = [], [], []
    for y in yf:
        cy, w, h = cu(y); j, p = peso_cuerpo(y)
        v.append(np.stack([w * np.sin(a), cy + h * np.cos(a), np.full_like(a, (.16 - y) * B)], -1) * [.97, 1, 1]); js += [j] * 33; ws += [p] * 33
    m.add(np.concatenate(v), np.tile([(CARA + .70) / 8, .62], (60 * 33, 1)), rejilla(60, 33), np.array(js), np.array(ws))
    y = .282
    while y > .0275:
        lar = float(interp(y, np.array([.026, .040, .065, .09, .13, .20, .285]), np.array([.008, .0125, .024, .040, .056, .066, .070])))
        cy, w, h = cu(y); an = lar * .56; n = max(8, int(2 * np.pi * np.sqrt((w * w + h * h) / 2) / (an * .50)))
        for k in range(n):
            t = (k + (hash(round(y, 4)) % 2) * .5) / n * 2 * np.pi + r_.normal(0, .04)
            nr = np.array([np.sin(t) / w, np.cos(t) / h, 0]); nr /= np.linalg.norm(nr)
            p0 = np.array([w * np.sin(t), cy + h * np.cos(t), (.16 - y) * B])
            if y < .062 and np.hypot((y - OJO[2]) * B + lar * .3, p0[1] - OJO[1]) < .0140 and abs(p0[0]) > .02: continue
            y2 = min(y + lar / B, .284); c2, w2, h2 = cu(y2); al = .0016 + lar * .075
            p1 = np.array([(w2 + al) * np.sin(t), c2 + (h2 + al) * np.cos(t), (.16 - y - lar / B) * B])
            if y > .25: p1[1] = c2 + (h2 + al) * np.cos(t) * .8
            up = np.cos(t)
            if y < .036: tipo = CARA
            elif y < .135 and up + r_.normal(0, .16) > -.25 + .95 * float(smoothstep(.055, .125, y)): tipo = ORO
            else: tipo = CARA if y < .075 else CUERPO
            j, q = peso_cuerpo(y); pluma(m, p0, p1, an, nr, tipo, j, q, nl=5, nc=3 if y > .07 else 3, comba=.16, romo=1.0)
        y -= lar / B * .36


def escapulares(m):
    for L_ in (1, -1):
        for q, x in enumerate((.050, .043, .036, .029, .022)):
            for y in np.linspace(.232, .100, 13):
                y += r_.normal(0, .002); lar = .058 - .020 * float((1 - smoothstep(.10, .16, y)))
                cy, w, h = cu(y); yc = cy + h * np.sqrt(max(0, 1 - min(1, (x * B / w)) ** 2)); ya = sup_ala(x, np.clip((y - BA(x)) / (TE(x) - BA(x)), 0, 1), 1)
                t = float(smoothstep(.020, .050, x)); hh = max(yc, ya) + .004 + .001 * (5 - q)
                j, p = peso_ala(x, L_); pluma(m, pt(L_ * x, y, hh - .003), pt(L_ * (x + .002), y + lar / B, hh + .001 - .012 * (1 - t) * float(smoothstep(.2, .24, y))), .034, np.array([L_ * .35 * (1 - t), 1, 0]), COB if q % 2 else CUERPO, j, p, nl=6, nc=5, comba=.12, romo=1)


def cola(m):
    j, w = np.array([3]), np.array([1.0])
    for L_ in (1, -1):
        for i in range(6):
            q = (i + .42) / 6; a = q * .60
            r = pt(L_ * .010 * q, .250, .008 - .0016 * i); tip = r + .300 * (1 - .07 * q ** 2) * np.array([L_ * np.sin(a), -.03, -np.cos(a)])
            pluma(m, r, tip, .064, np.array([0, 1., 0]), COLA, j, w, asim=.5 + L_ * .10 * (i > 0), nl=12, nc=7, comba=.07, romo=.55)
        for cara in (1, -1):
            for fila, (d0, la) in enumerate(((.262, .110), (.250, .095), (.240, .080))):
                for q in np.linspace(.05, .95, 6):
                    a = q * .50; r = pt(L_ * .016 * q, d0, .008 + cara * .012)
                    pluma(m, r, r + la * np.array([L_ * np.sin(a), -.05 * cara, -np.cos(a)]), .042, np.array([0, cara, 0.]), COB if cara > 0 else INFRA, j, w, nl=6, nc=5, romo=1)


def tex_plumas(H=2048, W=2048):
    cw, ch = W // 8, H // 4
    base = ["#3a2d24", "#46382c", "#5a4632", "#94703f", "#3f3024", "#6a5f54", "#4a3a2c", "#6b4c2a"]
    borde = ["#2a201a", "#6d583f", "#93754c", "#c39c5e", "#6d5236", "#241c17", "#7a6144", "#a77a42"]
    out = np.zeros((H, W, 3))
    x = np.linspace(-1, 1, cw)[None].repeat(ch, 0); y = np.linspace(0, 1, ch)[:, None].repeat(cw, 1)
    for t in range(8):
        for k in range(4):
            r = np.random.default_rng(100 + t * 4 + k); n = ruido(ch, cw, (10, 6), t * 4 + k)
            c = color(base[t]) * r.uniform(.84, 1.14) * np.ones((ch, cw, 3))
            barba = .5 + .5 * np.sin((y * 150 - np.abs(x) * 26 + n * 5) * 2 * np.pi)
            fila = np.clip(smoothstep(.62, 1.0, np.abs(x)) * .8 + smoothstep(.80, 1.0, y), 0, 1)
            if t in (COB, ORO, CUERPO, INFRA, CARA): c = c + (color(borde[t]) - c) * (fila * (.85 if t != CUERPO else .55))[..., None]
            if t == PRIM: c = c + (color("#8d8072") - c) * (.60 * (1 - smoothstep(.30, .55, y + .25 * (n - .5))) * (.6 + .4 * n))[..., None]; c = c + (color(borde[t]) - c) * smoothstep(.5, .75, y)[..., None]
            if t in (SEC, COLA):
                b = smoothstep(.50, .62, .5 + .5 * np.sin((y * (6 if t == SEC else 5) + .22 * n + .10 * np.abs(x)) * 2 * np.pi)) * (1 - smoothstep(.70, .78, y))
                c = c + (color("#8a7c6c") - c) * (.50 * b * (.5 + n))[..., None]; c = c + (color("#241b15") - c) * smoothstep(.72, .80, y)[..., None]
                c = c + (color("#8f7a5c") - c) * (.6 * smoothstep(.975, .995, y))[..., None]
            c = c * (.86 + .20 * barba + .16 * (n - .5))[..., None]
            rq = np.exp(-(x / (.045 * (1.15 - y))) ** 2); c = c + (color("#a08c70" if t in (PRIM, SEC, COLA) else borde[t]) * .8 - c) * (.75 * rq)[..., None]
            c = c * (.62 + .38 * smoothstep(0, .30, y))[..., None]
            out[k * ch:(k + 1) * ch, t * cw:(t + 1) * cw] = c
    return np.clip(out, 0, 1)


# ---------- pico, ojos y patas (atlas "detalle": 0 cera, 1 pico, 2 pata, 3 garra, 4 boca) ----------
def tubo(m, puntos, radios, u, j, w, n=12, sub=5, plano=1.0):
    p = np.asarray(puntos, float); k = np.linspace(0, 1, len(p)); s = np.linspace(0, 1, (len(p) - 1) * sub + 1)
    c, r = interp(s, k, p), interp(s, k, np.asarray(radios, float)); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    a = np.linspace(0, 2 * np.pi, n + 1); ref = np.array([1., 0, 0]) if abs(t[0][0]) < .8 else np.array([0, 1., 0]); v = []
    for ci, ri, ti in zip(c, r, t):
        e1 = ref - ti * (ref @ ti); e1 /= np.linalg.norm(e1); e2 = np.cross(ti, e1)
        v.append(ci + ri * (np.cos(a)[:, None] * e1 * plano + np.sin(a)[:, None] * e2))
    m.add(np.concatenate(v), np.stack(np.broadcast_arrays((u + .5) / 5, s[:, None] * np.ones((1, n + 1))), -1).reshape(-1, 2), rejilla(len(s), n + 1), j, w)


def detalle():
    m = Malla(True); cab = (np.array([2]), np.array([1.0]))
    z0 = (.16 - .0315) * B                       # base del pico; culmen 57 mm, alto 28, ancho 18,5 (AVONET)
    s = np.array([0, .18, .38, .58, .76, .90, 1.0])
    zz = np.array([-.006, .008, .021, .033, .0415, .0455, .0450]); sup = np.array([.0785, .0790, .0775, .0735, .0665, .0575, .0465]); inf = np.array([.0590, .0585, .0585, .0585, .0565, .0500, .0455])
    an = np.array([.0110, .0100, .0088, .0070, .0048, .0026, .0004])
    q = np.linspace(0, 1, 34); a = np.linspace(0, 2 * np.pi, 25); Z, S_, I, A = (interp(q, s, k) for k in (zz, sup, inf, an)); v = []
    for zi, si, ii, ai in zip(Z, S_, I, A):
        co = np.cos(a); v.append(np.stack([ai * np.sin(a) * (1 - .28 * np.clip(co, 0, 1)), (si + ii) / 2 + (si - ii) / 2 * co, np.full_like(a, z0 + zi)], -1))
    m.add(np.concatenate(v), np.stack([np.where(q < .36, .1, .3)[:, None] * np.ones((1, 25)), q[:, None] * np.ones((1, 25))], -1).reshape(-1, 2), rejilla(34, 25)[:, ::-1], *cab)
    tubo(m, [(0, .0570, z0 - .008), (0, .0555, z0 + .012), (0, .0550, z0 + .026), (0, .0555, z0 + .0345)], [.0088, .0072, .0050, .0010], 1, *cab, n=16)
    for L_ in (1, -1):                           # comisura amarilla, ceja y narina
        tubo(m, [(L_ * .0085, .0590, z0 + .016), (L_ * .0135, .0592, z0 + .002), (L_ * .0200, .0585, z0 - .014)], [.0008, .0021, .0014], 0, *cab, n=8)
        tubo(m, [(L_ * .0088, .0705, z0 + .0085), (L_ * .0092, .0725, z0 + .0105)], [.0016, .0010], 4, *cab, n=8, sub=2)
        # patas recogidas hacia atras bajo la cola
        cz = lambda y: (.16 - y) * B
        j, w = np.array([0]), np.array([1.0]); x = L_ * .036; pie = np.array([x, -.068, cz(.258)])
        tubo(m, [(x, -.070, cz(.215)), (x, -.072, cz(.238)), pie], [.0105, .0095, .0100], 2, j, w, n=12)
        for k, (ang, la) in enumerate(((-.42, .050), (0, .060), (.42, .050), (np.pi, .034))):
            d = np.array([np.sin(ang) * .8, 0, -np.cos(ang)]); ab = np.array([0, -1., 0]); g0 = pie + d * la + ab * .016
            tubo(m, [pie, pie + d * la * .5 + ab * .001, g0], [.0088, .0068, .0056], 2, j, w, n=10)
            tubo(m, [g0 - d * .003, g0 + d * .012 + ab * .006, g0 + d * .014 + ab * .021, g0 + d * .006 + ab * .032], [.0052, .0042, .0026, .0003], 3, j, w, n=10)
    return m


def muslos(m):
    j, w = np.array([0]), np.array([1.0])
    for L_ in (1, -1):
        c0, c1 = np.array([L_ * .040, -.050, (.16 - .170) * B]), np.array([L_ * .036, -.071, (.16 - .236) * B])
        for s in np.linspace(1, 0, 13):
            c = c0 + (c1 - c0) * s; r = .036 * (1 - s) + .013 * s; la = .040 - .010 * s; n = 14
            for k in range(n):
                t = (k + .5 * (int(s * 12) % 2)) / n * 2 * np.pi; nr = np.array([np.sin(t), np.cos(t), 0]); p = c + nr * r
                pluma(m, p, p + np.array([0, -.004, -la]) - nr * la * .10, .021, nr, CUERPO if s < .6 else CARA, j, w, nl=5, nc=3, comba=.16, romo=1.1)


def tex_detalle(H=256, W=640):
    cs = ["#e3b32a", "#3a3f46", "#dcaa2c", "#17171a", "#1d1a18"]; o = np.zeros((H, W, 3)); y = np.linspace(0, 1, H)[:, None]
    for k, h in enumerate(cs):
        n = ruido(H, W // 5, (24, 16), 40 + k); c = color(h) * (.88 + .24 * n)[..., None]
        if k == 1: c = c * (1.55 - 1.25 * smoothstep(.36, .75, y))[..., None]
        if k == 2: c = c * (.86 + .14 * np.sign(np.sin(y * 90)))[..., None]
        o[:, k * (W // 5):(k + 1) * (W // 5)] = c
    return np.clip(o, 0, 1)


def ojos():
    m = Malla(True); th, ph = np.meshgrid(np.linspace(0, np.pi * .55, 14), np.linspace(0, 2 * np.pi, 29), indexing="ij")
    for L_ in (1, -1):
        e = np.array([L_ * .88, .05, .47]); e /= np.linalg.norm(e); t = np.cross([0, 1, 0], e); t /= np.linalg.norm(t); b = np.cross(e, t)
        d = np.cos(th)[..., None] * e + np.sin(th)[..., None] * (np.cos(ph)[..., None] * t + np.sin(ph)[..., None] * b)
        o = np.array([L_ * (OJO[0] - .0022), OJO[1], (.16 - OJO[2]) * B])
        m.add((o + d * .0092).reshape(-1, 3), np.stack([.5 + .5 * np.sin(th) * np.cos(ph), .5 + .5 * np.sin(th) * np.sin(ph)], -1).reshape(-1, 2), rejilla(14, 29), np.array([2]), np.array([1.0]))
    return m


def tex_ojo(H=256):
    y, x = np.mgrid[-1:1:H * 1j, -1:1:H * 1j]; r = np.hypot(x, y); n = ruido(H, H, (14, 14), 3)
    c = color("#070606") + (color("#c8842a") * (.8 + .5 * n)[..., None] - color("#070606")) * smoothstep(.40, .44, r)[..., None]
    return np.clip(c + (color("#0c0907") - c) * smoothstep(.76, .84, r)[..., None], 0, 1)


def cejas(m):
    """Arco superciliar: la mirada severa de las rapaces."""
    j, w = np.array([2]), np.array([1.0])
    for L_ in (1, -1):
        for q in np.linspace(0, 1, 9):
            p = np.array([L_ * (.0235 + .0125 * np.sin(q * 2.2)), .0800 + .0035 * q, (.16 - .0355 - .0095 * q) * B])
            pluma(m, p, p + np.array([L_ * .0050, -.0012, -.0150]), .0085, np.array([L_ * .45, .9, 0]), CARA, j, w, nl=5, nc=3, romo=1)


def partes():
    m = Malla(); torso(m); carne(m); alas(m); escapulares(m); cola(m); muslos(m); cejas(m)
    return {"plumas": (m, dict(tex=tex_plumas(), rugoso=.62, doble=True, suave=60)),
            "detalle": (detalle(), dict(tex=tex_detalle(), rugoso=.35, barniz=.3)),
            "ojos": (ojos(), dict(tex=tex_ojo(), rugoso=.05, barniz=1.0))}


# ---------- vuelo ----------
def superficie_alar():
    x = np.linspace(0, .43, 200); return 2 * B * B * (np.trapezoid(TE(np.maximum(x, .03)) - BA(np.maximum(x, .03)), x) + .5 * .07 * .12)


def frecuencia():
    return 1.08 * MASA ** (1 / 3) * 9.81 ** .5 / B / superficie_alar() ** .25 / 1.225 ** (1 / 3)


def pose_ala(sube, codo, muneca, giro=0.0, manodif=0.0):
    r = {}
    for L_, h in HUE.items():
        r[h] = rot((0, 0, 1), L_ * sube) @ rot((0, 1, 0), -L_ * codo * .5) @ rot((1, 0, 0), giro)
        r[h + 1] = rot((0, 1, 0), L_ * codo * .2) @ rot((0, 0, 1), L_ * manodif * .4)
        r[h + 2] = rot((0, 0, 1), L_ * manodif) @ rot((0, 1, 0), L_ * muneca)
    return r


def aleteo(f):
    p = 2 * np.pi * f; sube = .10 + .62 * np.cos(p); vel = -np.sin(p); arriba = np.clip(vel, 0, 1)
    r = pose_ala(sube, .30 * arriba, .38 * arriba, .12 * -vel, -.24 * vel - .05)
    r[3] = rot((1, 0, 0), .06 * np.sin(p)); r[2] = rot((1, 0, 0), -.03 * np.cos(p))
    return r, {0: np.array([0, -.022 * np.cos(p - .5), 0])}


REPOSO = (pose_ala(.02, 0, 0), {})
POSES = {"abajo": aleteo(.5), "arriba": aleteo(0.0), "sube": aleteo(.75), "baja": aleteo(.25)}
clips = lambda: {"planear": [({**pose_ala(.02 + .025 * np.sin(2 * np.pi * k / 48), 0, 0), 3: rot((0, 0, 1), .05 * np.sin(2 * np.pi * k / 48))}, {0: np.array([0, .01 * np.sin(2 * np.pi * k / 48), 0])}) for k in range(49)],
                 "aletear": [aleteo(k / N) for k in range(N + 1)]}
ESCENA = '''
render(size=(1200,700), spp=96, ground=false)
world(top="#6f9fce", bottom="#c9d6de", strength=1.0)
light("sun", at=(0,0,0), dir=(0.5,0.6,-1), power=2.5)
light("area", at=(-1.5,-2.2,1.8), look=(0,0,0), power=90, size=1.6)
light("area", at=(1.5,-1.0,-1.6), look=(0,0,0), power=45, size=1.8)
'''
CAMARAS = {"tres": 'camera((1.5,-2.3,0.75),(0,0.06,0.02),fov=40)', "arriba": 'camera((0.01,0.1,3.0),(0,0.1,0),fov=42)', "cabeza": 'camera((0.42,-0.80,0.19),(0.0,-0.20,0.045),fov=30)',
           "abajo": 'camera((0.6,-1.4,-1.7),(0,0.08,0),fov=46)', "lado": 'camera((1.6,-0.9,0.30),(0,0.05,0),fov=40)'}
