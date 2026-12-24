"""Aguila real (Aquila chrysaetos), con plumas individuales.

Planta: silueta de PhyloPic. Pico, tarso, cola y ala: AVONET.
Cabeza y pico: trazados sobre fotos CC BY de iNaturalist (ver referencias/fuentes_aves_peces.json).
Aleteo: Pennycuick (1990). Los puntos del brazo son una estimacion sobre la silueta.

Las plumas de contorno se apoyan en la piel y heredan su normal, asi el plumaje se ve continuo;
el borde deshilachado lo da la transparencia de la textura. El color va por vertice.
"""
import numpy as np
from comun import *

B = 2.1                               # envergadura (m)
MASA, FPS, N = 4.25, 24, 10
r_ = np.random.default_rng(7)
PRIM, SEC, COLA, COB, CUERPO, LANZA, CARA, PLUMON = range(8)     # columnas del atlas


def pt(xf, yf, y):
    """Fraccion de silueta (lado, atras) y altura en metros -> metros."""
    return np.array([xf * B, y, (.16 - yf) * B])


def tono(h, var=0.0):
    """Color por vertice; compensa la luminosidad media de la textura."""
    return lineal(color(h)) / .60 * np.exp(r_.normal(0, var))


def mezcla(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


# ---------- huesos ----------
esq = Esqueleto()
esq.add("cuerpo", None, pt(0, .17, 0)); esq.add("cuello", "cuerpo", pt(0, .095, .03)); esq.add("cabeza", "cuello", pt(0, .062, .058))
esq.add("cola", "cuerpo", pt(0, .245, .005))
AX = np.array([.036, .125, .255, .365]); AZ = np.array([.100, .132, .082, .064])
alto = lambda xf: .046 + .10 * (xf - .036) + .030 * np.sin(np.clip((xf - .036) / .46, 0, 1) * np.pi)
for s, d in (("izq", 1), ("der", -1)):
    for k, (n, pa) in enumerate((("humero", "cuerpo"), ("cubito", f"humero_{s}"), ("mano", f"cubito_{s}"))):
        esq.add(f"{n}_{s}", pa, pt(d * AX[k], AZ[k], alto(AX[k])))
HUE = {1: 4, -1: 7}


def peso_ala(xf, lado):
    h = HUE[lado]
    if xf < .07: a = smoothstep(.020, .07, xf) * .999 + .001; return np.array([0, h]), np.array([1 - a, a])
    if xf < .19: a = smoothstep(.095, .155, xf); return np.array([h, h + 1]), np.array([1 - a, a])
    a = smoothstep(.215, .295, xf); return np.array([h + 1, h + 2]), np.array([1 - a, a])


def peso_cuerpo(yf):
    if yf < .070: a = float(smoothstep(.050, .078, yf)); return np.array([2, 1]), np.array([1 - a, a])
    if yf < .150: a = float(smoothstep(.078, .135, yf)); return np.array([1, 0]), np.array([1 - a, a])
    a = float(smoothstep(.235, .275, yf)); return np.array([0, 3]), np.array([1 - a, a])


# ---------- plumas ----------
def uv_pluma(tipo, u, s):
    """u de -1 a 1 a lo ancho, s de 0 (raiz) a 1 (punta)."""
    return np.stack([(tipo + .5 + .47 * u) / 8, (r_.integers(4) + .015 + .97 * s) / 4], -1).reshape(-1, 2)


def poner(m, v, nor, tipo, u, s, j, w, col):
    """Anade una lamina de plumas con la cara buena hacia su normal."""
    nl, nc = v.shape[:2]; f = rejilla(nl, nc); p = v.reshape(-1, 3); n = nor.reshape(-1, 3)
    if (np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]) * n[f[:, 0]]).sum() < 0: f = f[:, ::-1]
    m.add(p, uv_pluma(tipo, u, s), f, j, w, n, np.broadcast_to(col, (nl, nc, 3)).reshape(-1, 3))


def apoyada(m, F, a0, b0, da, db, wa, wb, tipo, j, w, col, alza=.0012, sube=.004, nl=6, nc=3, fuera=None, rizo=.22, combado=.0009):
    """Pluma de contorno sobre la superficie F(a, b): raiz (a0, b0), avance (da, db), medio ancho (wa, wb)."""
    s = np.linspace(0, 1, nl)[:, None] * np.ones((1, nc)); c = np.linspace(-1, 1, nc)[None] * np.ones((nl, 1))
    a, b = a0 + s * da + c * wa, b0 + s * db + c * wb; e = 2e-4
    P = F(a, b); n = np.cross(F(a + e, b) - P, F(a, b + e) - P); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)
    if (n * (fuera if fuera is not None else P - P.mean((0, 1)))).sum() < 0: n = -n
    lat = np.gradient(P, axis=1); lat /= np.maximum(np.linalg.norm(lat, axis=-1, keepdims=True), 1e-12)
    v = P + n * (alza + sube * s - combado * c ** 2 * (.3 + s))[..., None]
    poner(m, v, n + rizo * c[..., None] * lat, tipo, c, s, j, w, col)


def remera(m, raiz, punta, ancho, normal, tipo, j, w, col, arco=0.0, comba=.07, asim=.5, corte=0.0, nl=8, nc=5, caida=0.0, romo=.5):
    """Pluma de vuelo o de cola: raquis, dos vanos, comba y escotadura."""
    s = np.linspace(0, 1, nl) ** .9; d = punta - raiz; lon = np.linalg.norm(d); t = d / lon
    n = normal - t * (normal @ t); n /= np.linalg.norm(n); lat = np.cross(n, t)
    eje = raiz + s[:, None] * d + (arco * lon * 4 * s * (1 - s))[:, None] * lat - (caida * lon * s ** 2)[:, None] * n
    per = (.22 + .78 * smoothstep(0, .28, s)) * np.sqrt(np.clip(1 - np.clip((s - (1 - romo * .45)) / (romo * .45), 0, 1) ** 2, 0, 1)); per[-1] = .10
    c = np.linspace(-1, 1, nc); iz, de = asim * ancho, (1 - asim) * ancho
    ci = per * iz * (1 - corte * smoothstep(.42, .60, s)); cd = per * de * (1 - corte * .55 * smoothstep(.46, .66, s))
    off = np.where(c[None] < 0, c[None] * ci[:, None], c[None] * cd[:, None])
    v = eje[:, None] + off[..., None] * lat - (comba * ancho * c[None] ** 2 * per[:, None])[..., None] * n
    nor = n + .30 * c[None, :, None] * lat * np.ones((nl, 1, 1))
    poner(m, v, nor, tipo, np.repeat(c[None], nl, 0), np.repeat(s[:, None], nc, 1), j, w, col(s)[:, None] if callable(col) else col)


# ---------- superficie del ala ----------
BX = [.0, .03, .06, .10, .15, .20, .25, .30, .35, .40, .43]
BA = tabla(BX, [.104, .088, .079, .077, .076, .073, .068, .063, .059, .060, .064])                          # borde de ataque
TE = tabla([.03, .08, .15, .20, .25, .30, .35, .43], [.246, .250, .259, .258, .254, .246, .236, .218])      # borde de salida
DIR = tabla([.03, .20, .26, .30, .34, .40], [.02, .10, .22, .50, .85, 1.10])                                # angulo hacia fuera
espesor = tabla([.0, .03, .12, .25, .37, .43], [.040, .040, .034, .024, .012, .007])
_c = np.linspace(0, .7, 1500)
_arr = np.interp(_c, _c, np.where(_c < .14, np.sqrt(np.clip(1 - (1 - _c / .14) ** 2, 0, 1)), 1 - smoothstep(.14, .62, _c)))
_aba = np.interp(_c, _c, np.where(_c < .10, np.sqrt(np.clip(1 - (1 - _c / .10) ** 2, 0, 1)), 1 - smoothstep(.10, .42, _c))) * -.42
cuerda = lambda u: np.where(np.abs(u) < .12, u * u / .24, np.abs(u) - .06)      # u con signo: + arriba, - abajo, 0 = canto


def ala_y(x, c, cara=1):
    return alto(x) + espesor(x) * np.where(cara > 0, np.interp(c, _c, _arr), np.interp(c, _c, _aba))


def F_ala(lado):
    def F(x, u):
        c = cuerda(u); y = ala_y(x, c, np.where(u >= 0, 1, -1)); b = BA(x); y = y - .022 * (1 - smoothstep(.004, .034, x))
        return np.stack([lado * x * B, y, (.16 - b - c * (TE(x) - b)) * B], -1)
    return F


PR = [(.262, .092), (.273, .090), (.284, .088), (.295, .086), (.306, .083), (.318, .080), (.330, .076), (.342, .072), (.353, .068), (.363, .064)]
PP = [(.312, .247), (.350, .241), (.388, .231), (.424, .216), (.458, .203), (.482, .194), (.500, .170), (.497, .133), (.488, .104), (.476, .079)]


def alas(m):
    gris, negro, pardo, secun = tono("#4a3f35"), tono("#2a211b"), tono("#4a3a2d"), tono("#4d4034")
    for L_ in (1, -1):
        F = F_ala(L_)

        def vuelo(xr, yr, hr, xp, yp, hp, an, tipo, col, **k):
            j, w = peso_ala(xr, L_)
            if L_ < 0:
                k["asim"] = 1 - k.get("asim", .5); k["arco"] = -k.get("arco", 0)
            remera(m, pt(L_ * xr, yr, hr), pt(L_ * xp, yp, hp), an, np.array([-L_ * .13, 1, 0.]), tipo, j, w, col, **k)
        for i, ((xr, yr), (xp, yp)) in enumerate(zip(PR, PP)):
            dedo = i >= 4; v = np.exp(r_.normal(0, .07))
            vuelo(xr, yr, alto(xr) - .0007 * i, xp, yp, alto(min(xp, .43)) + (.030 if dedo else .004) - .0007 * i, .058 if dedo else .062, PRIM,
                  lambda s, v=v: mezcla(gris * v, negro * v, smoothstep(.34, .60, s)), asim=.70 if dedo else .62, corte=.50 if dedo else 0, arco=-.035, nl=16, nc=5, caida=-.05 if dedo else 0, romo=.55)
        for i, xr in enumerate(np.linspace(.250, .128, 16)):
            xp = xr + .040 * (xr - .10) / .15; v = np.exp(r_.normal(0, .08))
            vuelo(xr, np.interp(xr, AX, AZ) + .012, alto(xr), xp, TE(xp) + r_.normal(0, .0016), alto(xp) - .005, .064, SEC,
                  lambda s, v=v: mezcla(mezcla(secun, gris, .35 * (1 - s)) * v, negro * 1.25 * v, smoothstep(.74, .86, s)), asim=.62, arco=-.02, nl=10, nc=5, romo=.8)
        for i, xr in enumerate(np.linspace(.118, .036, 7)):
            vuelo(xr, np.interp(xr, AX, AZ) + .008, alto(xr) + .012 + .001 * i, xr - .002, TE(xr) - .0025 * i, alto(xr) + .003 + .001 * i, .070, SEC, pardo * np.exp(r_.normal(0, .10)), nl=9, nc=5, romo=.9)
        # coberteras: (u de la raiz, largo). La primera fila envuelve el canto del ala
        arriba = [(-.045, .017), (-.015, .018), (.015, .020), (.045, .022), (.075, .025), (.108, .028), (.145, .032), (.185, .037), (.235, .044), (.295, .054), (.360, .070), (.425, .088)]
        abajo = [(.030, .017), (.0, .018), (-.030, .020), (-.065, .024), (-.105, .029), (-.150, .035), (-.205, .043), (-.275, .054), (-.350, .064)]
        for cara, filas in ((1, arriba), (-1, abajo)):
            for q, (u0, lar) in enumerate(filas):
                an = lar * (.62 if lar < .035 else .54); sep = an * .46 / B; k = q / (len(filas) - 1)
                for x in np.arange(.010 + sep * .5 * (q % 2), .428 - .11 * max(0, cuerda(u0)), sep):
                    x = x + r_.normal(0, sep * .15); l2 = lar * (1 + r_.normal(0, .15)) * (1 - .15 * smoothstep(.32, .40, x)); a = DIR(x) * (.35 + .65 * k) + r_.normal(0, .12)
                    ch = (TE(x) - BA(x)) * B; dx, du = l2 * np.sin(a) / B, cara * l2 * np.cos(a) / ch
                    wx, wu = an / 2 * np.cos(a) / B, -cara * an / 2 * np.sin(a) / ch
                    if cara > 0:      # franja leonada de las coberteras medianas, como en las fotos
                        leon = float(np.exp(-((u0 + .5 * du - .27) / .085) ** 2)) * (.55 + .45 * r_.random()) * (1 - .8 * float(smoothstep(.24, .34, x)))
                        col = mezcla(tono("#40301f", .17), tono("#7c5d40", .14), leon)
                    else: col = mezcla(tono("#5c4331", .10), tono("#4b3b30", .10), k)
                    if cara > 0: col = mezcla(col, tono("#6f5030", .12), .75 * (1 - float(smoothstep(.026, .060, x + r_.normal(0, .008)))) * (u0 < .16))
                    ub = u0 + r_.normal(0, .010); j, w = peso_ala(min(max(x, .001), .42), L_)
                    apoyada(m, F, x, ub, dx, du, wx, wu, COB, j, w, col, alza=.0010 + .0004 * r_.random(), sube=.0022 + .045 * lar, nl=5 if abs(u0) < .09 else 4,
                            fuera=np.array([0, cara, .25 if abs(u0) > .05 else 1.5]))


def piel_ala(m):
    x = np.linspace(0, .392, 42); u = np.concatenate([np.linspace(-.46, -.13, 6), np.linspace(-.12, .12, 13), np.linspace(.13, .50, 7)]); c = tono("#33271e")
    for L_ in (1, -1):
        X, U = np.meshgrid(x, u, indexing="ij"); P = F_ala(L_)(X, U); P[..., 1] -= np.where(U >= 0, 1, -1) * .0015 + .035 * (1 - smoothstep(0, .035, X))
        js, ws = zip(*[peso_ala(xi, L_) for xi in x for _ in u]); f = rejilla(len(x), len(u)); n = normales(P.reshape(-1, 3), f)
        if (n * np.where(U >= 0, 1, -1).reshape(-1, 1))[:, 1].sum() < 0: f, n = f[:, ::-1], -n
        m.add(P.reshape(-1, 3), np.tile(LISO, (P.size // 3, 1)), f, np.array(js), np.array(ws), n, c)


LISO = [(COB + .5 + .47 * .3) / 8, .125]          # punto opaco del atlas para la piel

# ---------- superficie del cuerpo ----------
# atras (fraccion), lomo, vientre y medio ancho (m). Hasta .07, perfil de la cabeza trazado sobre foto
C = np.array([[.0200, .0660, .0440, .004], [.0215, .0725, .0400, .010], [.0245, .0775, .0365, .0155], [.0300, .0840, .0330, .0215], [.0360, .0880, .0300, .0255], [.0415, .0900, .0270, .0282],
              [.0500, .0905, .0245, .0305], [.0600, .0885, .0180, .0330], [.0720, .0870, .0080, .0385], [.0850, .0880, -.0100, .0475], [.1000, .0905, -.0350, .0610], [.1200, .0935, -.0620, .0770],
              [.1450, .0930, -.0740, .0850], [.1700, .0880, -.0780, .0850], [.2000, .0770, -.0770, .0760], [.2300, .0600, -.0580, .0590], [.2550, .0430, -.0360, .0420], [.2750, .0290, -.0170, .0280], [.2860, .0190, -.0030, .0120]])
LOMO, VIEN, ANCH = (tabla(C[:, 0], C[:, k]) for k in (1, 2, 3))
Y0, F0 = .072, .021                                # arranque del culmen: origen de las medidas de la cabeza (mm)
mm = lambda yf, y: ((yf - F0) * B * 1000, (y - Y0) * 1000)
OJO = (43.0, -3.0)                                 # detras y altura respecto al culmen (mm)


def seg(s, y, a, b):
    """Distancia al segmento a-b y posicion a lo largo (0..1)."""
    a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((s - a[0]) * d[0] + (y - a[1]) * d[1]) / (d @ d), 0, 1)
    return np.hypot(s - a[0] - t * d[0], y - a[1] - t * d[1]), t


def F_cuerpo(yf, th):
    lo, vi, an = LOMO(yf), VIEN(yf), ANCH(yf); x, y = an * np.sin(th), (lo + vi) / 2 + (lo - vi) / 2 * np.cos(th); s, yl = mm(yf, y)
    d, t = seg(s, yl, (13, 2.6), (62, 6.6)); lado = np.abs(np.sin(th))
    x = x + np.sign(np.sin(th)) * lado * .001 * (9.5 * np.exp(-(d / 4.0) ** 2) * np.sin(np.clip(.15 + t * .9, 0, 1) * np.pi) - 3.0 * np.exp(-(np.hypot(s - OJO[0], yl - OJO[1]) / 12) ** 2))
    return np.stack([x, y, (.16 - yf) * B], -1)


def color_cuerpo(yf, up):
    """Cara parda, nuca dorada, pecho y vientre oscuros, muslos y bajo la cola leonados."""
    S = lambda a, b, x: float(smoothstep(a, b, x))
    c = mezcla(tono("#5b4028"), tono("#8c6338"), S(-.1, .8, up))                                    # cara -> corona
    c = mezcla(c, mezcla(tono("#553a25"), tono("#a5733d"), S(-.35, .55, up)), S(.040, .066, yf))     # nuca dorada
    pecho = mezcla(tono("#4d3824"), tono("#544030"), S(-.2, .7, up))
    c = mezcla(c, pecho, S(.074 + .034 * up, .098 + .042 * up, yf + r_.normal(0, .005)))
    c = mezcla(c, tono("#7d5f40"), S(.215, .255, yf) * (1 - S(-.4, .1, up)))
    return c * np.exp(r_.normal(0, .11))


LARGO = tabla([.020, .028, .040, .052, .066, .085, .12, .17, .23, .286], [.0055, .0080, .0110, .0180, .030, .041, .047, .055, .062, .060])


def cuerpo(m):
    yf = np.concatenate([np.linspace(.020, .075, 60), np.linspace(.078, .286, 36)]); th = np.linspace(-np.pi, np.pi, 49)
    Y, T = np.meshgrid(yf, th, indexing="ij"); P = F_cuerpo(Y, T); f = rejilla(len(yf), 49); n = normales(P.reshape(-1, 3), f)
    if (n * (P.reshape(-1, 3) - [0, .02, 0]))[:, :2].sum() < 0: f, n = f[:, ::-1], -n
    js, ws = zip(*[peso_cuerpo(y) for y in yf for _ in th])
    col = np.array([color_cuerpo(y, np.cos(t)) for y in yf for t in th]) * .60
    m.add(P.reshape(-1, 3), np.tile(LISO, (P.size // 3, 1)), f, np.array(js), np.array(ws), n, col)
    y = .284
    while y > .0208:
        lar = float(LARGO(y)); lanza = float(smoothstep(.046, .060, y) * (1 - smoothstep(.105, .135, y)))
        an = lar * (.62 - .30 * lanza) if y > .046 else lar * .50
        h = (LOMO(y) - VIEN(y)) / 2; w = ANCH(y); per = 2 * np.pi * np.sqrt((h * h + w * w) / 2); k_n = max(9, int(per / (an * .44))); fase = r_.random()
        for k in range(k_n):
            t = (k + fase + r_.normal(0, .18)) / k_n * 2 * np.pi - np.pi; yy = y + r_.normal(0, lar / B * .07); l2 = lar * (1 + r_.normal(0, .10)); p = F_cuerpo(yy, t); s, yl = mm(yy, p[1])
            if s < 70 and abs(np.sin(t)) > .25:      # libres el ojo y la comisura
                while l2 > .003 and yl < 4 and (np.hypot(s + l2 * 1000 - OJO[0], yl - OJO[1]) < 9.4 or np.hypot(s + l2 * 500 - OJO[0], yl - OJO[1]) < 9.4): l2 *= .85
                if (yl < 4 and np.hypot(s - OJO[0], yl - OJO[1]) < 9.4) or l2 <= .0032: continue
                if s < 43 and min(seg(s + q, yl, (-6, -19.5), (44, -23))[0] for q in (0, l2 * 500, l2 * 1000)) < 1.6: continue
            up = float(np.cos(t)); hw, hh = w * np.cos(t), h * np.sin(t); dt = an / 2 / max(np.hypot(hw, hh), .004)
            tipo = CARA if y < .046 else (LANZA if r_.random() < lanza else (PLUMON if y > .215 and up < -.2 else CUERPO))
            j, q = peso_cuerpo(yy); c = color_cuerpo(yy, up); g = np.linspace(0, 1, 5)[:, None, None]
            giro = r_.normal(0, .10) * l2 / max(np.hypot(hw, hh), .01)
            apoyada(m, F_cuerpo, yy, t, l2 / B, giro, 0, dt, tipo, j, q, c * (.82 + .30 * g), alza=.0006 + .0005 * r_.random(), sube=.0006 + .050 * lar, fuera=np.array([p[0], p[1] - (LOMO(yy) + VIEN(yy)) / 2, 0]), rizo=.30, nl=5)
        y -= lar / B * (.24 if y < .13 else .28)


def escapulares(m):
    """Tapan la union del ala con el dorso."""
    for L_ in (1, -1):
        def F(x, yf):
            q = np.clip(x * B / ANCH(yf), 0, 1); a = (LOMO(yf) + VIEN(yf)) / 2 + (LOMO(yf) - VIEN(yf)) / 2 * np.sqrt(1 - q * q * .98)
            b = ala_y(x, np.clip((yf - BA(x)) / (TE(x) - BA(x)), 0, .69)) - .06 * (1 - smoothstep(.0, .028, x)); k = .007
            return np.stack([L_ * x * B, k * np.logaddexp(a / k, b / k), (.16 - yf) * B], -1)
        for q, x in enumerate(np.linspace(.060, .014, 9)):
            for y in np.arange(.236, .098, -.0085):
                y2 = y + r_.normal(0, .002); lar = .060 - .022 * (1 - float(smoothstep(.10, .16, y))); x2 = x + r_.normal(0, .0015); j, w = peso_ala(x2, L_)
                col = mezcla(tono("#4a3728", .12), tono("#7a5a3b", .12), .5 * r_.random()) * (.85 + .28 * np.linspace(0, 1, 6)[:, None, None])
                apoyada(m, F, x2, y2, .002 + r_.normal(0, .002), lar / B, lar * .30 / B, 0, COB if r_.random() < .6 else CUERPO, j, w, col, alza=.0015 + .0006 * (9 - q) * .5, sube=.004, fuera=np.array([0, 1., 0]))


def cola(m):
    j, w = np.array([3]), np.array([1.0]); g, o = tono("#6f6153"), tono("#2a211b")
    for L_ in (1, -1):
        for i in range(6):
            q = (i + .42) / 6; a = q * .52; v = np.exp(r_.normal(0, .06)); r = pt(L_ * .010 * q, .250, .008 - .0012 * i)
            remera(m, r, r + .300 * (1 - .07 * q ** 2) * np.array([L_ * np.sin(a), -.03, -np.cos(a)]), .066, np.array([-L_ * .08, 1., 0]), COLA, j, w,
                   lambda s, v=v: mezcla(g * v, o * v, smoothstep(.66, .78, s)), asim=.5 + L_ * .10 * (i > 0), nl=10, nc=5, romo=.55)
        for cara in (1, -1):
            for d0, la, y0 in ((.266, .115, .004), (.256, .100, .008), (.246, .085, .012), (.236, .070, .017)):
                for q in np.linspace(.03, .97, 8):
                    a = q * .46 + r_.normal(0, .03); r = pt(L_ * .017 * q, d0, .006 + cara * y0); la2 = la * (1 + r_.normal(0, .08))
                    remera(m, r, r + la2 * np.array([L_ * np.sin(a), -.05 * cara, -np.cos(a)]), .046, np.array([L_ * q * .25, cara, 0.]), COB if cara > 0 else PLUMON, j, w,
                           tono("#5a4431" if cara > 0 else "#8a6b49", .12), nl=6, nc=3, romo=.05)


# ---------- pico, patas y ojos ----------
def tubo(m, puntos, radios, u, j, w, n=12, sub=5):
    p = np.asarray(puntos, float); k = np.linspace(0, 1, len(p)); s = np.linspace(0, 1, (len(p) - 1) * sub + 1)
    c, r = interp(s, k, p), interp(s, k, np.asarray(radios, float)); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    a = np.linspace(0, 2 * np.pi, n + 1); ref = np.array([1., 0, 0]) if abs(t[0][0]) < .8 else np.array([0, 1., 0]); v = []
    for ci, ri, ti in zip(c, r, t):
        e1 = ref - ti * (ref @ ti); e1 /= np.linalg.norm(e1); e2 = np.cross(ti, e1); v.append(ci + ri * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2))
    m.add(np.concatenate(v), np.stack(np.broadcast_arrays((u + .5) / 5, s[:, None] * np.ones((1, n + 1))), -1).reshape(-1, 2), rejilla(len(s), n + 1), j, w)


def mandibula(m, arriba, abajo, ancho, u, plano):
    """Secciones entre dos perfiles (mm, x = hacia delante del culmen)."""
    U, L, A = np.array(arriba, float), np.array(abajo, float), np.array(ancho, float); k = np.linspace(0, 1, len(U)); q = np.linspace(0, 1, 46)
    U, L, A = interp(q, k, U), interp(q, k, L), interp(q, k, A); a = np.linspace(0, 2 * np.pi, 33); co, se = np.cos(a), np.sin(a); v = []
    for ui, li, ai in zip(U, L, A):
        mid = (ui + li) / 2; h = (ui - li) / 2; cc = np.where(co < 0, np.sign(co) * np.abs(co) ** plano, co); p = mid + h * cc[:, None]
        v.append(np.stack([ai * np.sign(se) * np.abs(se) ** .85 * (1 - .22 * np.clip(co, 0, 1)), Y0 * 1000 + p[:, 1], (.16 - F0) * B * 1000 + p[:, 0]], -1) / 1000)
    uv = np.stack(np.broadcast_arrays((u + .06 + .88 * a[None] / (2 * np.pi)) / 5, q[:, None]), -1).reshape(-1, 2)
    m.add(np.concatenate(v), uv, rejilla(46, 33), np.array([2]), np.array([1.0]))


def en_cara(s, yl, fuera=0.0, lado=1):
    """Punto de la piel de la cabeza a s mm detras del culmen y altura yl."""
    yf = F0 + s / 1000 / B; y = Y0 + yl / 1000; lo, vi = LOMO(yf), VIEN(yf); th = np.arccos(np.clip((y - (lo + vi) / 2) / ((lo - vi) / 2), -1, 1)); p = F_cuerpo(yf, th)
    return np.array([lado * (p[0] + fuera / 1000), y, p[2]])


def detalle():
    m = Malla(True); cab = (np.array([2]), np.array([1.0]))
    mandibula(m, [(-7, 1.5), (0, .8), (8, .5), (15, .2), (24, -1.0), (32, -4.8), (38, -11), (41.3, -18.5), (41.3, -26), (38.6, -32.5), (34, -38.5)],
              [(-7, -20), (0, -20), (8, -19), (15, -18.5), (22, -18.8), (28, -20.4), (31.4, -22.6), (33, -26), (33.6, -30), (33.8, -34.5), (33.4, -38.7)],
              [13.5, 12.4, 11, 9.9, 8.7, 7.4, 6.0, 4.6, 3.2, 1.8, .3], 0, .45)
    mandibula(m, [(-7, -20.5), (0, -20), (8, -19), (15, -18.6), (22, -19.2), (29, -21.6)], [(-7, -34), (0, -34), (8, -32.4), (15, -30), (22, -26.6), (29, -22.6)], [12.2, 11.2, 9.6, 8.0, 5.8, 1.0], 1, .9)
    for L_ in (1, -1):
        tubo(m, [np.array([L_ * .0101, Y0 - .0189, (.16 - F0) * B + .010]), en_cara(1, -20, 1.2, L_), en_cara(12, -20.6, .5, L_), en_cara(28, -21.8, .4, L_), en_cara(43, -23, -.4, L_)], [.0007, .0017, .0019, .0017, .0007], 2, *cab, n=10)
        # narina ovalada
        th, ph = np.meshgrid(np.linspace(0, np.pi, 8), np.linspace(0, 2 * np.pi, 13), indexing="ij"); g = .5
        a, b = 3.9 * np.sin(th) * np.cos(ph), 1.9 * np.sin(th) * np.sin(ph)
        v = np.stack([L_ * (9.55 + .7 * np.cos(th)), Y0 * 1000 - 7.6 + a * np.sin(g) + b * np.cos(g), (.16 - F0) * B * 1000 + 7.5 + a * np.cos(g) - b * np.sin(g)], -1) / 1000
        m.add(v.reshape(-1, 3), np.tile([.9, .1], (v.size // 3, 1)), rejilla(8, 13), *cab)
        # parpado oscuro
        e, c = eje_ojo(L_); t1 = np.cross([0, 1, 0], e); t1 /= np.linalg.norm(t1); t2 = np.cross(e, t1); a = np.linspace(0, 2 * np.pi, 33); bb = np.linspace(0, 2 * np.pi, 11)
        ra = np.cos(a)[:, None] * t1 + np.sin(a)[:, None] * t2 * .94
        v = c + e * .0066 + ra[:, None] * (.0089 + .0012 * np.cos(bb))[None, :, None] + e * (.0011 * np.sin(bb))[None, :, None]
        f = rejilla(33, 11); n = np.cross(v.reshape(-1, 3)[f[0, 1]] - v.reshape(-1, 3)[f[0, 0]], v.reshape(-1, 3)[f[0, 2]] - v.reshape(-1, 3)[f[0, 0]])
        if n @ (v.reshape(-1, 3)[f[0]].mean(0) - (c + e * .0066 + ra[0] * .0092)) < 0: f = f[:, ::-1]
        m.fuera = False; m.add(v.reshape(-1, 3), np.tile([.9, .6], (v.size // 3, 1)), f, *cab); m.fuera = True
        # parpado superior: baja hacia el pico y da la mirada severa
        th, ph = np.meshgrid(np.linspace(0, 1, 12), np.linspace(0, 1, 25), indexing="ij"); az = (ph - .5) * np.pi * 1.1; bajo = .20 + .30 * (ph - .5) * L_ * 1.0
        el = bajo + th * (np.pi * .5 - bajo); d = np.sin(el)[..., None] * t2 * np.sign(t2[1]) + np.cos(el)[..., None] * (np.cos(az)[..., None] * e + np.sin(az)[..., None] * t1)
        m.add((c + d * (.0121 + .0008 * th[..., None])).reshape(-1, 3), np.tile([.9, .6], (300, 1)), rejilla(12, 25), *cab)
        # patas recogidas bajo la cola
        cz = lambda y: (.16 - y) * B
        j, w = np.array([0]), np.array([1.0]); x = L_ * .030; pie = np.array([x, -.052, cz(.262)])
        tubo(m, [(x, -.050, cz(.215)), (x, -.054, cz(.240)), pie], [.0105, .0095, .0100], 3, j, w)
        for ang, la in ((-.30, .046), (0, .056), (.30, .046), (np.pi, .030)):
            d = np.array([np.sin(ang) * .8, 0, -np.cos(ang)]); ab = np.array([0, -1., 0]); g0 = pie + d * la + ab * .012
            tubo(m, [pie, pie + d * la * .5 + ab * .001, g0], [.0088, .0068, .0056], 3, j, w, n=10)
            tubo(m, [g0 - d * .003, g0 + d * .012 + ab * .004, g0 + d * .017 + ab * .017, g0 + d * .010 + ab * .028], [.0050, .0040, .0025, .0003], 4, j, w, n=10)
    return m


def tex_detalle(H=512, W=1280):
    o = np.zeros((H, W, 3)); y = np.linspace(0, 1, H)[:, None]; cw = W // 5; x = np.linspace(0, 1, cw)[None]
    for k in range(5):
        n = ruido(H, cw, (20, 12), 40 + k); g = lambda h: color(h) * (.90 + .20 * n)[..., None]
        if k < 2:       # cera amarilla, cuerno azulado y punta casi negra
            b = y + .025 * np.cos(x * 4 * np.pi) + .02 * (n - .5); f = (.24, .38) if k == 0 else (.16, .40)
            cu = mezcla(g("#98a09c"), g("#1c1d20"), smoothstep(*((.40, .80) if k == 0 else (.55, 1.1)), b + .10 * (n - .5)))
            c = mezcla(g("#c49a35"), cu, smoothstep(*f, b))
        elif k == 2: c = g("#c79c38")
        elif k == 3: c = g("#c99d30") * (.88 + .12 * np.sign(np.sin(y * 110)))[..., None]
        else: c = g("#1b1a1b")
        o[:, k * cw:(k + 1) * cw] = c
    o[:, -cw:][:, int(cw * .35):] = color("#1a1512")
    return np.clip(o, 0, 1)


def eje_ojo(lado):
    e = np.array([lado * .90, .06, .40]); e /= np.linalg.norm(e); p = en_cara(OJO[0], OJO[1], 0, lado)
    return e, p - e * .0068


def ojos():
    m = Malla(True); th, ph = np.meshgrid(np.linspace(0, np.pi * .55, 18), np.linspace(0, 2 * np.pi, 33), indexing="ij")
    for L_ in (1, -1):
        e, c = eje_ojo(L_); t = np.cross([0, 1, 0], e); t /= np.linalg.norm(t); b = np.cross(e, t)
        d = np.cos(th)[..., None] * e + np.sin(th)[..., None] * (np.cos(ph)[..., None] * t + np.sin(ph)[..., None] * b)
        m.add((c + d * .0112).reshape(-1, 3), np.stack([.5 + .5 * np.sin(th) * np.cos(ph), .5 - .5 * np.sin(th) * np.sin(ph)], -1).reshape(-1, 2), rejilla(18, 33), np.array([2]), np.array([1.0]))
    return m


def tex_ojo(H=512):
    y, x = np.mgrid[-1:1:H * 1j, -1:1:H * 1j]; r = np.hypot(x, y); a = np.arctan2(y, x); g = np.random.default_rng(3).random(90); fib = np.interp((a + np.pi) / (2 * np.pi) * 90, np.arange(91), np.r_[g, g[0]])
    iris = mezcla(color("#c98a35"), color("#7a4517"), smoothstep(.45, .74, r)) * (.72 + .45 * fib * (1 - .3 * r))[..., None]
    c = mezcla(color("#060505"), iris, smoothstep(.37, .40, r)); c = mezcla(c, color("#0d0906"), smoothstep(.70, .78, r))
    return np.clip(c * (.55 + .45 * smoothstep(-.70, -.20, y))[..., None], 0, 1)


def muslos(m):
    j, w = np.array([0]), np.array([1.0])
    for L_ in (1, -1):
        c0, c1 = np.array([L_ * .036, -.044, (.16 - .170) * B]), np.array([L_ * .031, -.052, (.16 - .243) * B])
        for s in np.linspace(1, 0, 15):
            c = c0 + (c1 - c0) * s; r = .036 * (1 - s) + .012 * s; n = 13
            for k in range(n):
                t = (k + r_.random()) / n * 2 * np.pi; nr = np.array([np.sin(t), np.cos(t), 0]); p = c + nr * r; la = .046 - .012 * s
                remera(m, p, p + np.array([0, -.004, -la]) - nr * la * .08, .026, nr, PLUMON, j, w, tono("#6e5236", .12), nl=5, nc=3, romo=.05)


# ---------- atlas de plumas: luminosidad + transparencia ----------
def tex_plumas(cw=256, ch=512):
    out = np.zeros((ch * 4, cw * 8, 2)); x = np.linspace(-1.064, 1.064, cw)[None].repeat(ch, 0); y = np.linspace(-.015, 1.015, ch)[:, None].repeat(cw, 1); ax = np.abs(x)
    #        inclinacion, deshilachado, borde claro, centro oscuro
    P = {PRIM: (.16, .03, .00, .0), SEC: (.18, .03, .06, .0), COLA: (.16, .03, .05, .0), COB: (.20, .16, .11, .10), CUERPO: (.24, .32, .14, .10), LANZA: (.30, .30, .16, .14), CARA: (.35, .55, .06, .05), PLUMON: (.35, .60, .10, .05)}
    for t, (inc, des, cla, osc) in P.items():
        for k in range(4):
            r = np.random.default_rng(900 + t * 4 + k); b = y - inc * ax + 1; lado = (x > 0).astype(int)

            def hebra(f):          # ruido a lo largo de las barbas, distinto en cada vano
                g = r.random((2, int(f * 2.2) + 3)); q = b * f; i = q.astype(int); u = q - i; u = u * u * (3 - 2 * u); return g[lado, i] * (1 - u) + g[lado, i + 1] * u
            h1, h2, h3 = hebra(150), hebra(52), hebra(13)
            if t in (PRIM, SEC, COLA): W = np.full_like(y, 1.0); q = hebra(9); W = W - .55 * smoothstep(.90, .985, q)
            elif t == LANZA: W = np.clip((.30 + .70 * smoothstep(0, .30, y)) * np.clip((1 - y) / .72, 0, 1) ** .62, 0, 1) * .95
            elif t == CARA: W = np.clip((.55 + .45 * smoothstep(0, .3, y)) * np.clip((1 - y) / .65, 0, 1) ** .6, 0, 1)
            else:
                y0 = .58 if t == COB else .42; W = (.40 + .60 * smoothstep(0, .28, y)) * np.sqrt(np.clip(1 - (np.clip(y - y0, 0, 1) / (.985 - y0)) ** 2, 0, 1))
            lim = np.clip(W * (1 - des * (.55 * h2 + .45 * h1) * (.5 + .5 * smoothstep(.2, .8, y))), 0, 1); a = np.clip((lim - ax) * cw * .30 + .5, 0, 1)
            if t in (CARA, PLUMON, LANZA): a *= np.clip(1.6 - 1.5 * smoothstep(.62, .92, h1 * .6 + h2 * .4) * smoothstep(.15, .7, y), 0, 1)
            a *= y < .998
            q = ax / np.maximum(W, .05); lum = .80 + .13 * (h1 - .5) + .15 * (h2 - .5) + .10 * (h3 - .5)
            lum += cla * smoothstep(.62, .98, np.maximum(q, smoothstep(.72, 1.0, y))) - osc * (1 - smoothstep(.10, .60, q)) * smoothstep(.2, .5, y)
            if t in (SEC, COLA): lum -= .12 * smoothstep(.52, .66, .5 + .5 * np.sin((b * 6.5 + .5 * h3) * 2 * np.pi)) * (1 - smoothstep(.66, .78, y))
            rq = np.exp(-(x / (.030 * (1.25 - y))) ** 2) * (1 if t in (PRIM, SEC, COLA) else .35); lum = lum + (.93 - lum) * .7 * rq - .10 * np.exp(-((ax - .07) / .03) ** 2) * (t in (PRIM, SEC, COLA))
            lum *= .55 + .45 * smoothstep(0, .38, y)
            out[k * ch:(k + 1) * ch, t * cw:(t + 1) * cw] = np.stack([np.round(lum * 63) / 63, np.round(a * 15) / 15], -1)
    out[int(ch * .4):int(ch * .6), int((COB + .5 + .47 * .3) * cw) - 8:int((COB + .5 + .47 * .3) * cw) + 8] = [.74, 1]
    return np.clip(out, 0, 1)


def partes():
    global r_
    r_ = np.random.default_rng(7); m = Malla(); cuerpo(m); piel_ala(m); alas(m); escapulares(m); cola(m); muslos(m)
    return {"plumas": (m, dict(tex=tex_plumas(), rugoso=.72, doble=True)), "detalle": (detalle(), dict(tex=tex_detalle(), rugoso=.34)), "ojos": (ojos(), dict(tex=tex_ojo(), rugoso=.04))}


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


clips = lambda: {"planear": [({**pose_ala(.02 + .025 * np.sin(2 * np.pi * k / 48), 0, 0), 3: rot((0, 0, 1), .05 * np.sin(2 * np.pi * k / 48))}, {0: np.array([0, .01 * np.sin(2 * np.pi * k / 48), 0])}) for k in range(49)],
                 "aletear": [aleteo(k / N) for k in range(N + 1)]}
