"""Estilo anime: proporciones exageradas, colores planos, ojos grandes dibujados y contorno de tinta.

    python anime.py [ids]        # escribe modelos/anime/<id>.glb

El contorno es malla (una copia inflada y del reves), asi se ve igual en cualquier motor.
Las sombras en dos tonos las pone el visor o el motor. Mismo esqueleto y mismos clips que el realista.
"""
import inspect, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import glb
from comun import Malla, color, guardar_glb, lineal, normales, rejilla
from importar import SAL, aligerar

TINTA = "#1d1a2b"
id_ = id
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
corte = lambda a, x, b=.003: sm(a - b, a + b, x)          # borde nitido
mezcla = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
uni = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
pico = lambda x, p: 2 * np.abs(x / p - np.floor(x / p + .5))      # zigzag 0-1


def material(nombre, base=None, col="#ffffff", alfa='OPAQUE', doble=False, plano=False):
    return dict(nombre=nombre, base=base, normal=None, mr=None, emi=None, color=[*lineal(color(col)), 1], rug=.9, met=0, alfa=alfa, corte=.5, doble=doble, plano=plano)


# ---------------------------------------------------------------- contorno
def soldados(v): _, i = np.unique(np.round(v, 5), axis=0, return_inverse=True); return i.ravel()


def linea(m, g, cuales, grosor=None, quitar=None):
    """Copia inflada y del reves de las mallas cerradas. grosor(v) -> factor por punto; quitar(v, material) -> puntos sin tinta."""
    tinta = material('linea', col=TINTA, plano=True)
    for x in [x for x in m.mallas if x['mat']['nombre'] in cuales]:
        n = normales(x['v'], x['f']); n = x['n'] if x.get('liso') else np.where((n * x['n']).sum(1, keepdims=True) < 0, -n, n); k = g * (grosor(x['v'])[:, None] if grosor else 1)
        m.mallas.append(dict(nombre='linea', v=x['v'] + n * k, n=n, uv=np.zeros_like(x['uv']), j=x['j'], w=x['w'], f=x['f'][:, ::-1] if quitar is None else x['f'][~quitar(x['v'], x['mat']['nombre'])[x['f']].any(1)][:, ::-1], mat=tinta))


def ribete(m, g, cuales):
    """Tinta en el borde de las laminas abiertas: plumas y aletas."""
    tinta = material('linea_doble', col=TINTA, plano=True, doble=True)
    for x in [x for x in m.mallas if x['mat']['nombre'] in cuales]:
        f, v = x['f'], x['v']; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); op = np.concatenate([f[:, 2], f[:, 0], f[:, 1]]); k = np.sort(e, 1); _, i, c = np.unique(k[:, 0] * len(v) + k[:, 1], return_inverse=True, return_counts=True); b = c[i.ravel()] == 1; e, op = e[b], op[b]
        t = uni(v[e[:, 1]] - v[e[:, 0]]); h = v[e[:, 0]] - v[op]; d = uni(h - t * (h * t).sum(1, keepdims=True)); D = np.zeros_like(v)
        for q in (0, 1): np.add.at(D, e[:, q], d)
        u, r = np.unique(e, return_inverse=True); r = r.reshape(-1, 2); D = uni(D[u]); N = x['n'][u]; n = len(u); hondo = N * g * .35
        P = np.concatenate([v[u] - D * g * .25 - hondo, v[u] + D * g - hondo]); F = np.concatenate([np.c_[r[:, 0], r[:, 1], r[:, 1] + n], np.c_[r[:, 0], r[:, 1] + n, r[:, 0] + n]])
        m.mallas.append(dict(nombre='linea', v=P, n=np.tile(N, (2, 1)), uv=np.zeros((2 * n, 2)), j=np.tile(x['j'][u], (2, 1)), w=np.tile(x['w'][u], (2, 1)), f=F, mat=tinta))


# ---------------------------------------------------------------- ojos
def dibujo_ojo(iris, claro, parpado=.16, enfado=0.0, pupila=(.20, .30), redondo=False, L=256):
    """Ojo de frente a la derecha (x crece hacia delante). enfado: el parpado de arriba baja hacia el pico o el hocico."""
    y, x = np.mgrid[1:-1:L * 1j, -1:1:L * 1j]; s = 2.5 / L; b = lambda d: np.clip(.5 - d / s, 0, 1); C = np.ones((L, L, 3)) * color(TINTA)
    ex, ey = .82, .82; forma = np.hypot(x / ex, y / ey) - 1; techo = y - (.62 - enfado * (x + .3)); d = np.maximum(forma * .8, techo)
    blanco = np.maximum(np.hypot(x / (ex - .10), (y + .02) / (ey - .08)) * .75 - .75, techo + parpado); C = mezcla(C, color("#fbfaf5"), b(blanco))
    cx = .10; rx, ry = (.60, .66) if not redondo else (.70, .72); ri = np.maximum(np.hypot((x - cx) / rx, (y + .04) / ry) * .63 - .63, blanco); C = mezcla(C, color(TINTA), b(ri)); r2 = np.maximum(np.hypot((x - cx) / (rx - .07), (y + .04) / (ry - .07)) * .56 - .56, blanco + .01)
    g = mezcla(np.broadcast_to(color(iris), C.shape), color(claro), sm(.15, -.5, y)); g = g * (1 - .45 * corte(.22, y, .02))[..., None]; C = mezcla(C, g, b(r2)); C = mezcla(C, color("#120f1c"), b(np.maximum(np.hypot((x - cx) / pupila[0], (y + .02) / pupila[1]) * .25 - .25, blanco)))
    for hx, hy, hr in ((cx + .22, .26, .17), (cx - .24, -.34, .085)): C = mezcla(C, np.ones(3), b(np.maximum(np.hypot(x - hx, y - hy) - hr, blanco)))
    return Image.fromarray((np.dstack([C, b(d)]) * 255 + .5).astype(np.uint8))


def ojo(m, o, n, arriba, R, dibujo, hueso, sobre, aspecto=1.0, sube=.03, lados=None):
    """Pega el dibujo sobre la piel, siguiendo su curva. o: centro; n: hacia fuera (lado izquierdo; el derecho sale por simetria)."""
    P, N = [], []
    for x in m.mallas:
        if x['mat']['nombre'] in sobre: f = x['f']; q = x['v'][f]; P += [q.mean(1), q.reshape(-1, 3), (q + np.roll(q, 1, 1)).reshape(-1, 3) / 2]; a = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); a *= np.sign((a * x['n'][f[:, 0]]).sum(1, keepdims=True)); a = uni(a); N += [a, np.repeat(a, 3, 0), np.repeat(a, 3, 0)]
    P, N = np.concatenate(P), np.concatenate(N); mat = material('ojo', dibujo, alfa='MASK', plano=True)
    for oo, nn, up in lados or [(np.array(o) * e, uni(np.array(n) * e), np.array(arriba, float)) for e in (np.array([1, 1, 1.]), np.array([-1, 1, 1.]))]:
        up = uni(up - nn * (up @ nn)); t = np.cross(up, nn) * 1.; t = t if t[2] > 0 else -t; k = 17; a, b = np.meshgrid(np.linspace(-1, 1, k), np.linspace(1, -1, k), indexing='xy'); A, Bb = a.ravel() * R * aspecto, b.ravel() * R
        d = P - oo; h = d @ nn; ok = (np.linalg.norm(d, axis=1) < 2.2 * R) & (N @ nn > .05); T = cKDTree(np.c_[d[ok] @ t, d[ok] @ up]); ds, i = T.query(np.c_[A, Bb], 12); w = 1 / (ds + .06 * R) ** 2; alt = (h[ok][i] * w).sum(1) / w.sum(1); M = np.c_[np.ones(k * k), A, Bb, A * A, Bb * Bb, A * Bb]; c = np.linalg.lstsq(M, alt, rcond=None)[0]; liso = M @ c; liso = np.maximum(liso, alt - .02 * R) + sube * R
        v = oo + A[:, None] * t + Bb[:, None] * up + liso[:, None] * nn; f = rejilla(k, k); q = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); f = f if (q @ nn).sum() > 0 else f[:, ::-1]
        m.mallas.append(dict(nombre='ojo', v=v, n=np.tile(nn, (k * k, 1)), uv=np.c_[(a.ravel() + 1) / 2, (1 - b.ravel()) / 2], j=np.tile([hueso, 0, 0, 0], (k * k, 1)), w=np.tile([1., 0, 0, 0], (k * k, 1)), f=f, mat=mat))


# ---------------------------------------------------------------- mechones
def mechon(m, nombre, raiz, d, largo, ancho, normal, col, cae=.25, punta=None, plano=.42, sobre=None):
    """Mechon macizo terminado en punta. Toma los huesos del punto de piel mas cercano a la raiz."""
    d, N = uni(np.array(d, float)), np.array(normal, float); N = uni(N - d * (N @ d)); l = np.cross(d, N); ns, na = 9, 9; s = np.linspace(0, 1, ns); eje = np.array(raiz) + s[:, None] * d * largo - (cae * largo * s ** 2)[:, None] * N; r = ancho * np.interp(s, [0, .3, .65, 1], [.75, 1, .62, .01]); a = np.linspace(0, 2 * np.pi, na)
    v = (eje[:, None] + r[:, None, None] * (np.cos(a)[:, None] * l + plano * np.sin(a)[:, None] * N)).reshape(-1, 3); f = rejilla(ns, na); n = normales(v, f)
    if ((v - np.repeat(eje, na, 0)) * n).sum() < 0: f, n = f[:, ::-1], -n
    x = min((x for x in m.mallas if x['mat']['nombre'] in sobre), key=lambda x: np.linalg.norm(x['v'] - raiz, axis=1).min()); i = np.linalg.norm(x['v'] - raiz, axis=1).argmin(); c = lineal(color(col)) if isinstance(col, str) else col; C = np.repeat(np.where((s > .62)[:, None] & (punta is not None), lineal(color(punta or "#000000")), c), na, 0)
    m._mech = getattr(m, '_mech', {}); m._mech.setdefault(nombre, []).append((v, n, f, np.tile(x['j'][i], (len(v), 1)), np.tile(x['w'][i], (len(v), 1)), C))


def juntar(m):
    for nombre, L in getattr(m, '_mech', {}).items():
        k = np.cumsum([0] + [len(a[0]) for a in L]); v, n, j, w, c = (np.concatenate([a[i] for a in L]) for i in (0, 1, 3, 4, 5)); m.mallas.append(dict(nombre=nombre, v=v, n=n, uv=np.zeros((len(v), 2)), j=j, w=w, f=np.concatenate([a[2] + q for a, q in zip(L, k)]), c=np.c_[c, np.ones(len(v))], mat=material(nombre)))
    m._mech = {}


def alisar(x, r):
    """Normales suavizadas en un radio r: las sombras salen en manchas limpias."""
    a = soldados(x['v']); u, i = np.unique(a, return_index=True); V, N = x['v'][i], x['n'][i]; T = cKDTree(V); o = np.empty_like(N)
    for k, q in enumerate(T.query_ball_point(V, r)): q = np.array(q); q = q[N[q] @ N[k] > 0]; o[k] = N[q].sum(0) if len(q) else N[k]
    x['n'] = uni(o)[a]; x['liso'] = True


# ---------------------------------------------------------------- lobos
def ojo_lobo(iris, claro, L=256):
    """Ojo rasgado y pequeno, con la esquina de dentro baja. x crece hacia el hocico."""
    y, x = np.mgrid[1:-1:L * 1j, -1:1:L * 1j]; s = 2.6 / L; b = lambda d: np.clip(.5 - d / s, 0, 1); y1 = y + .38 * x; u = np.clip(1 - np.abs(x / .90) ** 1.9, 0, 1) - 2. * np.maximum(np.abs(x) - .90, 0)
    raya = np.maximum(y1 - .54 * u, -y1 - .54 * u); C = np.ones((L, L, 3)) * color("#201c22"); dentro = np.maximum(y1 - .46 * u + .13, -y1 - .50 * u + .02) + .03; C = mezcla(C, color("#efece2"), b(dentro)); r = np.hypot(x - .06, y1 + .02)
    C = mezcla(C, color("#201c22"), b(np.maximum(r - .40, dentro))); C = mezcla(C, mezcla(np.broadcast_to(color(iris), C.shape), color(claro), corte(.02, -y1, .03)), b(np.maximum(r - .34, dentro))); C = mezcla(C, color("#17141a"), b(np.maximum(r - .15, dentro))); C = mezcla(C, np.ones(3), b(np.maximum(np.hypot(x - .20, y1 - .14) - .065, dentro)))
    return Image.fromarray((np.dstack([C, b(raya)]) * 255 + .5).astype(np.uint8))


PELAJE = dict(      # manto, manto oscuro, claro, iris, iris claro; patas, orejas y punta de la cola si cambian
    lobo_gris=("#66646b", "#4b494f", "#efede6", "#d9c24a", "#f0e08a", {}), lobo_artico=("#f4f1ea", "#d8d3ca", "#fffdf8", "#d9b23c", "#f3dc8a", {}), lobo_negro=("#35323a", "#232128", "#57525a", "#e2b32e", "#f6dc7a", {}),
    coyote=("#b08a5e", "#75593f", "#f1e6d2", "#dcb63e", "#f3dc8a", {}), zorro_rojo=("#e8752a", "#cc5a1c", "#fdf6ea", "#d99a2b", "#f6cf74", dict(patas="#2e2326", oreja="#2e2326", punta="#fdf6ea", cola=.62)),
    zorro_artico=("#f6f5f3", "#dfe0e6", "#ffffff", "#d9a036", "#f3d48a", dict(punta="#ffffff", cola=.60)))


def lobo(id):
    """Lobo de serie: proporciones reales, manto oscuro, mascara y patas claras, pelo en picos cortos."""
    from comun import interp
    from variantes import bola, deformar, pintar, posiciones
    m = glb.leer(SAL / 'lobo_gris.glb', 'todos'); H = m.clips['reposo'][0]; m.mallas = [x for x in m.mallas if x['mat']['nombre'] not in ('Wolf_Fur', 'Wolf_Eye')]; g, o, b, ir, ic, mas = PELAJE[id]; G, O, B = color(g), color(o), color(b); N = color("#242126"); BR = .0014
    for t in {x['mat']['nombre'] for x in m.mallas} - {'Wolf_Mouth'}:
        ys = [x for x in m.mallas if x['mat']['nombre'] == t]; im = ys[0]['mat']['base'].resize((2048, 2048), Image.BICUBIC)
        for x in ys: x['mat']['base'] = im
    mn = m.copia()
    for x in mn.mallas: x['v'] = x['n']
    NC = posiciones(mn, mn.G0, [i for i, x in enumerate(m.mallas) if x['mat']['nombre'] == 'Wolf_Head'], 2048, True)

    def f(C, P, uv, mat):
        if mat == 'Wolf_Mouth':
            from scipy.ndimage import gaussian_filter; C = gaussian_filter(C, (5, 5, 0)); l = C @ [.3, .59, .11]; r = C[..., 0] - C[..., 2]; return np.where((r > .16)[..., None], color("#a05a64"), np.where((l > .5)[..., None], color("#f4f1e6"), np.where((l > .22)[..., None], color("#5c2f38"), color("#2b1a22"))))
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; zz = .030 * pico(z + .35 * y, .042) + .012 * pico(z, .017); T = np.broadcast_to(B, P.shape)
        borde = np.interp(z, [-.62, -.52, -.44, -.36, -.28, -.10, .05, .16, .26, .34, .42], [.50, .56, .69, .70, .60, .585, .60, .56, .60, .70, .78]); manto = corte(borde + zz - .02, y, BR); T = mezcla(T, G, manto)
        T = mezcla(T, O, corte(.80 + .06 * sm(.05, .32, z) + zz, y, BR) * (z < .36)); T = mezcla(T, G, (z < -.50) * corte(.40, y, BR))
        if 'patas' in mas: T = mezcla(T, color(mas['patas']), 1 - corte(.33 + zz, y, BR))
        if mat == 'Wolf_Head':
            zh = .014 * pico(y + .5 * z, .026); T = np.broadcast_to(G, P.shape)
            mej = 1 - corte(np.interp(z, [.30, .40, .47, .52, .60, .70], [.775, .815, .850, .862, .858, .85]) + zh * (z < .52), y, BR); hoc = corte(.0215 + .10 * sm(.60, .52, z), x, BR) * corte(.545, z, BR) * (1 - corte(.888, y, BR)); T = mezcla(T, B, np.maximum(mej, hoc))
            franja = (1 - corte(np.interp(z, [.50, .56, .62, .69], [.060, .024, .017, .012]), x, BR)) * corte(.53, z, BR) * corte(.10, NC[..., 1], .03) * (y > .80); T = mezcla(T, G, franja)
            ceja = bola(np.stack([x, y, z], -1), (.052, .910, .552), (.023, .034, .044), .04) * corte(.026, x, BR); T = mezcla(T, B, ceja)
            if 'oreja' in mas: T = mezcla(T, color(mas['oreja']), corte(.975 + zh, y, BR))
            T = mezcla(T, O, (1 - corte(.0035 + .16 * np.maximum(y - .925, 0), x, .0008)) * corte(.915, y, BR) * (1 - corte(.972, y, BR)) * corte(.47, z, BR))
            T = mezcla(T, color("#d6cdc6"), corte(.962 + .25 * np.abs(x - .083), y, BR) * corte(.052, x, BR) * (y < 1.028) * corte(.34, NC[..., 2], .03)); l = C @ [.3, .59, .11]; T = mezcla(T, N, corte(.692, z, BR) * (y > .785)); T = mezcla(T, N, (l < .10) * (z > .56) * (y < .80) * 1.)
        return T
    pintar(m, f, H, 2048); VI = lambda z: np.interp(z, [-.42, -.30, -.12, .06], [.60, .605, .56, .53])

    def W(P, mat=None):
        q = P.copy(); y, z = P[:, 1], P[:, 2]; ax = np.interp(z, [-.4, 0, .15, .30, .42], [.70, .68, .70, .80, .86])
        cu = sm(-.02, .22, z) * sm(.475, .36, z) * sm(.46, .60, y) * sm(.97, .92, y); tr = sm(-.60, -.40, z) * sm(.10, -.05, z) * sm(.50, .62, y)                         # melena y tronco
        q[:, 0] *= 1 + .46 * cu + .14 * tr; d = y - ax; q[:, 1] += d * (.24 * cu * np.where(d < 0, 1.15, .65) + .06 * tr); q[:, 2] += .035 * cu * sm(.0, -.15, d)
        v = (np.abs(P[:, 0]) < .07) * (z > -.42) * (z < .06) * (y > .40); q[:, 1] += np.where(v, np.maximum(VI(z) - y, 0) * (1 - sm(.045, .07, np.abs(P[:, 0]))), 0)
        u = sm(.965, 1.05, y); sg = np.sign(P[:, 0]); q[:, 0] += (.094 * sg - q[:, 0]) * .72 * u; q[:, 1] += .030 * u; return q
    m = deformar(m, W, H); tex = {}
    for x in m.mallas:
        nm = x['mat']['nombre']; aligerar(x, .60 if nm != 'Wolf_Mouth' else .35); alisar(x, .020 if nm != 'Wolf_Mouth' else .008); x['mat'].update(normal=None, mr=None, rug=.9, nombre={'Wolf_Head': 'cabeza', 'Wolf_Skin': 'cuerpo', 'Wolf_Mouth': 'boca'}[nm]); tex[id_(x)] = np.asarray(x['mat']['base'].convert('RGB'))
    p = {n: i for i, n in enumerate(m.nombres)}; c1 = ['cabeza', 'cuerpo']; piezas = [x for x in m.mallas if x['mat']['nombre'] in c1]
    # Cola larga y llena, clara por debajo y con la punta oscura.
    J = sorted((i for i, n in enumerate(m.nombres) if n.startswith('tail_')), key=lambda i: m.nombres[i]); E = m.G0[J, :3, 3]; E = np.r_[[E[0] + uni(E[0] - E[1]) * .06 - (0, .050, 0)], E[1:], [E[-1] + (E[-1] - E[-2]) * 1.6 + (0, .02, -.03)]]
    ns, na = 34, 25; s = np.linspace(0, 1, ns); eje = interp(s, np.linspace(0, 1, len(E)), E); T = uni(np.gradient(eje, axis=0)); r = np.interp(s, [0, .12, .35, .60, .80, .92, 1], [.030, .046, .068, .076, .060, .032, .001]) * mas.get('cola', 1); a = np.linspace(0, 2 * np.pi, na); X = np.array([1., 0, 0]); U = uni(np.cross(T, X)); v = (eje[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * X * .9 + np.sin(a)[None, :, None] * U[:, None])).reshape(-1, 3); fc = rejilla(ns, na); n = normales(v, fc)
    if ((v - np.repeat(eje, na, 0)) * n).sum() < 0: fc, n = fc[:, ::-1], -n
    q = np.clip(s * (len(E) - 1), 0, len(J) - 1); i0 = np.minimum(q.astype(int), len(J) - 2); fr = q - i0; jj = np.array(J); A = np.repeat(np.c_[jj[i0], jj[i0 + 1], 0 * i0, 0 * i0], na, 0); Pw = np.repeat(np.c_[1 - fr, fr, 0 * fr, 0 * fr], na, 0); tx = np.linspace(0, 1, 512)[None].repeat(512, 0); ty = np.linspace(0, 1, 512)[:, None].repeat(512, 1); abajo = np.sin(ty * 2 * np.pi) * (1 if U[ns // 2, 1] + U[ns // 2, 2] > 0 else -1)
    im = mezcla(np.broadcast_to(G, (512, 512, 3)), B, corte(.55 + .25 * pico(tx, .07), -abajo, .02) * corte(.12, tx)); im = mezcla(im, color(mas.get('punta', o)), corte(.80 - .06 * pico(ty, 1 / 9), tx, .004)); cola = dict(nombre='cola', v=v, n=n, uv=np.stack([np.repeat(s, na), np.tile(np.linspace(0, 1, na), ns)], 1), j=A, w=Pw, f=fc, mat=material('cola', Image.fromarray((im * 255).astype(np.uint8)))); m.mallas.append(cola); tex[id_(cola)] = (im * 255).astype(np.uint8)
    # Pelo: picos cortos pegados a la piel, del color que tiene debajo.
    rg = np.random.default_rng(3)

    def pelo(c, d, l, an, sobre=('cabeza', 'cuerpo'), hunde=.010, cae=.10):
        c = np.array(c, float); x, i = min(((x, np.linalg.norm(x['v'] - c, axis=1).argmin()) for x in m.mallas if x['mat']['nombre'] in sobre), key=lambda t: np.linalg.norm(t[0]['v'][t[1]] - c)); n = x['n'][i]; d = uni(np.array(d, float)); d = uni(d - n * (d @ n) * .85 + n * .16); t = tex[id_(x)]; h, w = t.shape[:2]; u = x['uv'][i] % 1; co = lineal(t[min(int(u[1] * h), h - 1), min(int(u[0] * w), w - 1)] / 255); mechon(m, 'mechones', x['v'][i] - n * hunde, d, l * rg.uniform(.85, 1.2), an, n, co, plano=.35, cae=cae, sobre=sobre)
    techo = lambda z, x0: max((v for x in piezas for v in x['v'][(np.abs(x['v'][:, 2] - z) < .025) & (np.abs(x['v'][:, 0] - x0) < .025)]), key=lambda v: v[1])
    for z in np.arange(.36, -.02, -.040):
        for x0 in (0, .035, -.035): pelo(techo(z + x0 * .4, x0), (x0 * 2, .10, -1), .070, .020)                            # cruz y melena
    for z in np.arange(-.10, -.50, -.10): pelo(techo(z, 0), (0, .0, -1), .055, .018)
    for L in (1, -1):
        for k, (y, z) in enumerate(((.90, .395), (.86, .405), (.82, .41))): pelo((L * .22, y, z), (L * .5, -.25 - .18 * k, -1), .070, .021)      # mejillas
        for y, z in ((.50, .06), (.46, .07), (.42, .08)): pelo((L * .12, y, z), (0, -.55, -1), .050, .014)                                   # codo
        for y, z in ((.62, -.62), (.56, -.60), (.50, -.585), (.44, -.60)): pelo((L * .12, y, z), (0, -.7, -1), .055, .017)                   # corva
    frente = lambda y, x0: max((v for x in piezas if x['mat']['nombre'] == 'cuerpo' for v in x['v'][(np.abs(x['v'][:, 1] - y) < .02) & (np.abs(x['v'][:, 0] - x0) < .02)]), key=lambda v: v[2])
    for y, xs in ((.74, (-.05, 0, .05)), (.67, (-.07, -.025, .025, .07)), (.60, (-.045, 0, .045)), (.55, (0,))):
        for x0 in xs: pelo(frente(y, x0), (x0 * 2, -1, .10), .080, .024, cae=.05)
    for z in np.arange(.02, -.30, -.07): pelo((0, .40, z), (0, -.45, -1), .050, .016)                                                        # vientre
    for q in np.arange(.22, .97, .095):
        for w in (0, 1, 2, 3): i = int(q * ns); an = np.pi / 2 * w + q * 7; pelo(eje[i] + r[i] * (np.cos(an) * X + np.sin(an) * U[i]), T[i], .060, .017, ('cola',))
    juntar(m); e0 = W(np.array([[.0535, .8945, .5570]]))[0]; hh = p[next(n for n in p if n.startswith('head_'))]
    ojo(m, e0 + np.array([.004, .001, .002]), (.80, .20, .57), (0, 1, -.15), .0265, ojo_lobo(ir, ic), hh, ['cabeza'], 1.25, .24); gr = lambda v: np.interp(v[:, 1], [0, .15, .5], [.8, .85, 1])
    linea(m, .0034, ['cabeza', 'cuerpo', 'cola', 'mechones'], gr, lambda v, n: (n == 'cuerpo') & (v[:, 2] > .33) & (v[:, 1] > .78))
    if id in ('coyote', 'zorro_rojo', 'zorro_artico'):      # el mismo cambio de cuerpo que la version realista, sin repintar
        import variantes; pi, variantes.pintar = variantes.pintar, lambda *a, **k: None
        try: m = variantes.V[id][1](m, m.clips['reposo'][0])
        finally: variantes.pintar = pi
    return m, 'caminar'


# ---------------------------------------------------------------- piezas generadas
def pasar(partes, esq, clips, fps):
    with tempfile.TemporaryDirectory() as t: r = Path(t) / 'x.glb'; guardar_glb(r, partes, esq, clips, fps); return glb.leer(r, 'todos', fps=fps)


def aplanar(im, k=6, junta=.085, sat=1.22, suave=1.6, semilla=0):
    """Reduce una imagen a unos pocos colores planos, con bordes limpios y algo mas vivos."""
    from scipy.cluster.vq import kmeans2
    from scipy.ndimage import gaussian_filter
    im = np.asarray(im, float); M = np.array([[.3, .59, .11], [.9, -.75, -.15], [-.3, -.6, .9]]); L = im @ M.T; q = L.reshape(-1, 3); q = q[np.random.default_rng(semilla).choice(len(q), min(9000, len(q)), False)]
    c, e = kmeans2(q + np.random.default_rng(1).normal(0, 1e-4, q.shape), k, 25, minit='++', seed=semilla); n = np.bincount(e, minlength=k); c = c[n > 0]; n = n[n > 0]
    while len(c) > 1:
        d = np.linalg.norm(c[:, None] - c[None], axis=-1) + np.eye(len(c)) * 9; i, j = np.unravel_index(d.argmin(), d.shape)
        if d[i, j] > junta: break
        c[i] = (c[i] * n[i] + c[j] * n[j]) / (n[i] + n[j]); n[i] += n[j]; c, n = np.delete(c, j, 0), np.delete(n, j)
    e = np.stack([((L - x) ** 2).sum(-1) for x in c], -1).argmin(-1); w = np.stack([gaussian_filter((e == i).astype(np.float32), suave) for i in range(len(c))], -1) ** 6; w /= w.sum(-1, keepdims=True); rgb = c @ np.linalg.inv(M).T; Y = rgb @ [.3, .59, .11]; rgb = np.clip(Y[:, None] + (rgb - Y[:, None]) * sat, 0, 1); return w @ (rgb ** .94)


def aclara(h, t=.45): c = color(h) if isinstance(h, str) else h; return '#%02x%02x%02x' % tuple(int(255 * v) for v in np.clip(c + (1 - c) * t, 0, 1))
def iris_vivo(h, base="#7a4a26"): return base if color(h).max() < .36 else h


# ---------------------------------------------------------------- peces
VIEJO = {}
def sin_ojos(peces): VIEJO.setdefault('o', peces.ojo_pez); peces.ojo_pez = lambda *a, **k: None


def pez(id):
    import peces
    from comun import ruido
    sin_ojos(peces); f = peces.fichas(); koi = id == 'koi'
    if id == 'atun':
        A, Q, FF = peces.A, peces.Q, peces.F; am = "#ffd23a"; pinta = lambda x, v, y, n: peces.mez(peces.deg(v, (-1, "#f1f3f2"), (-.15, "#cfd8dd"), (.12, "#2f5d92"), (1, "#16305a")), "#f3c93a", peces.gau(v, .16, .07) * peces.S(.2, .3, x) * (1 - peces.S(.72, .8, x)))
        s0 = peces.Pez("Atún aleta amarilla", "Thunnus albacares", 1.5, .27, .70, pinta, xm=.36, ped=.10, xe=.87, e=.70, ojo=(.075, .012, .013), iris="#3f74a8", boca=(.075, -.018, 0), branq=.235, modo="atun", medianas=[A(.32, .46, [.10, .06, .035, .02], "#27508a", .05), A(.50, .57, [.05, .15, .08, .02], am, [.05, .13, .10, .04]), A(.55, .62, [.05, .15, .08, .02], am, [.05, .13, .10, .04], -1)] + [A(x, x + .012, [.018, .010], am, .02, d) for x in np.arange(.63, .84, .032) for d in (1, -1)], caudal=Q(.19, .90, "#27508a", 1.15), pect=FF(.25, -.02, [.20, .13, .05], "#27508a", 15, 32), pelv=FF(.30, -.12, [.07, .04], "#cfd8dd", 20, 45))
    else: s0 = f[id]()
    if s0.__class__.__name__ == 'Raya': return raya(s0)
    if s0.__class__.__name__ == 'Caballito': return caballito(s0)
    K = {k: s0.__dict__[k] for k in inspect.signature(peces.Pez.__init__).parameters if k != 's'}; K['hz'] = s0.hz * .85; pinta, tib = K['pinta'], K['grupo'] == 'Tiburones'; larga = K['modo'] == 'ang'; vuela = id in ('betta', 'escalar', 'pez_leon', 'pez_luna', 'pez_vela', 'pez_espada')
    kf = 1.55 if koi else 1.0 if vuela or tib or K['modo'] == 'atun' else 1.12 if larga else 1.28; ka = 1.16 if koi else 1.02 if tib or larga or K['alto'] > .4 else 1.10; lar = lambda d, k: d and dict(d, l=[a * k for a in d['l']])
    ox, oy, ro = K['ojo']; al = K['alto'] * ka; Ro = .036 * 1.12 if koi else float(np.clip(.062 * al, ro * 1.25, .016)) if tib else float(np.clip(.135 * al, ro * 1.30, max(.045, ro * 1.30)))
    if K['cefalo']: Ro = .015
    K.update(alto=al, esc=0, amp=K['amp'] * 1.1, medianas=[dict(a, h=[b * kf for b in np.atleast_1d(a['h'])], sw=a.get('sw', .03) if kf < 1.2 else np.asarray(a.get('sw', .03)) + .05 * (kf - 1) / .55) for a in K['medianas']], caudal=K['caudal'] and dict(K['caudal'], h=K['caudal']['h'] * (1 + (kf - 1) * .9)), pect=lar(K['pect'], 1 + (kf - 1) * .8), pelv=lar(K['pelv'], 1 + (kf - 1) * .8), ojo=(ox + (.022 if koi else .45 * Ro), oy + .006 * koi, .02))
    if koi: K['an'] = .80
    if K['perfil'] is not None: K['perfil'] = [[a, b * ka, c * ka] for a, b, c in np.asarray(K['perfil'])]
    escamas = s0.esc and .16 < al < .45

    class P(peces.Pez):
        def tex_cuerpo(s, H=768, W=1536):
            x = np.linspace(0, s.xe, W)[None].repeat(H, 0); a = np.linspace(0, 2 * np.pi, H)[:, None].repeat(W, 1); v = np.cos(a); h = (s.sup(x) + s.inf(x)) / 2; y = (s.sup(x) - s.inf(x)) / 2 + h * v; am = np.minimum(a, 2 * np.pi - a); t = color(TINTA); e = al / .2726; n = ruido(H, W, (5, 10), 1, 2)
            yo, xo = s0.p, x                                  # la pintura original, en las medidas originales
            c = np.clip(pinta(x, v, y / ka, np.full_like(x, .5) if koi else n), 0, 1)
            if koi:
                pal = np.array([color(q) for q in ("#fffaf0", "#ff5426", "#262033")]); ref = np.array([color(q) for q in ("#f6f1e8", "#e2491d", "#1b1a1c")]); c = pal[((c[..., None, :] - ref) ** 2).sum(-1).argmin(-1)]; c = np.stack([np.asarray(Image.fromarray((c[..., k] * 255).astype(np.uint8)).resize((W * 2, H * 2), Image.BICUBIC).resize((W, H), Image.LANCZOS)) / 255 for k in range(3)], -1)
                eo = np.hypot(x - s.ojo[0], y - s.ojo[1]) < Ro * 1.35; c = mezcla(c, color('#ff5426'), eo * (c.sum(-1) < 1.))
            else: c = aplanar(c, 7, .075)
            if escamas: sar = am * al * .5; p = .050 * e ** .5; fi = np.floor(sar / p * 2); u = (x / p + .5 * (fi % 2)) % 1; w = (sar / p * 2) % 1; d = np.hypot(u - .1, (w - .5) * .9); donde = corte(s.branq + .10, x + .02 * np.sin(sar * 60), .004) * (x < .66) * (v > -.35) * (v < .72); c = c * (1 - .20 * donde * (np.abs(d - .60) < .055))[..., None]
            zona = sm(.65, .85, am) * (1 - sm(2.3, 2.6, am)); bl, by, bp = s.boca; bl = bl * 1.5 if bl < .05 else bl * 1.1; g1, g2 = .0016 * min(1, e), .0032 * min(1.1, e)
            if tib:
                for k in range(5): c = mezcla(c, t, (1 - sm(g1, g2, np.abs(x - s.branq + .014 * k))) * sm(-.75, -.60, v) * (1 - sm(.20, .35, v)) * .8)
            else: c = mezcla(c, t, zona * (1 - sm(g1, g2, np.abs(x - (s.branq + .012 * e - .035 * min(1, e) * (am - 1.6) ** 2)))))
            return mezcla(c, t, (1 - sm(1.3 * g1, 1.3 * g2, np.abs(y - by * ka - bp * x + .6 * x * x))) * (x < bl))

        def lamina(s, m, V, col, borde=None, banda=None, radios=16, flecos=False, hueso=None, xb=None, grueso=0., bpos=.72):
            i = len(s.celdas); nt, nr = V.shape[:2]; c = color(col) if isinstance(col, str) else np.asarray(col, float); osc = color(borde) if borde is not None else np.clip(c * (.62, .60, .72), 0, 1) if not koi else color('#ff7a48'); c = color('#fff6ec') if koi else c; h = 256; r = np.linspace(0, 1, h)[:, None].repeat(48, 1); t = np.linspace(0, 1, 48)[None].repeat(h, 0); n = max(3, min(int(radios * .5), 9)) if radios < 60 else 14; u = (t * n) % 1; I = np.broadcast_to(c, (h, 48, 3))
            if banda is not None: I = mezcla(I, color(banda[1]), corte(.5, .5 + .5 * np.cos(r * banda[0] * 2 * np.pi), .03))
            I = mezcla(I, osc, corte((.58 if koi else bpos) + .10 * pico(u, 1), r, .012)); I = I * np.where((np.abs(u - .5) < .09) & (r > .15) & (r < .90), .84, 1.)[..., None]; s.celdas.append(np.clip(I, 0, 1)); t, r = np.meshgrid(np.linspace(0, 1, nt), np.linspace(0, 1, nr), indexing='ij'); f = rejilla(nt, nr); Q = V.reshape(-1, 3); n = normales(Q, f); uv = np.stack([(i + .04 + .92 * t) / 64, .01 + .98 * r], -1).reshape(-1, 2); j, q = (np.array([hueso]), np.array([1.0])) if hueso is not None else s.pesos(xb.ravel())
            if grueso: g = grueso * s.L * (np.sqrt(np.clip(4 * t * (1 - t), 0, 1)) * (1 - r ** 2 * .9)).reshape(-1, 1); m.add(Q + n * g, uv, f, j, q, n); m.add(Q - n * g, uv, f[:, ::-1], j, q, -n)
            else: m.add(Q, uv, f, j, q, n)

    s = P(**K); s.celdas = []; pa = {k: v for k, v in s.partes().items() if v[0].v}; C = s.celdas + [np.ones((256, 48, 3))] * (64 - len(s.celdas)); pa['aletas'][1]['tex'] = np.concatenate(C, 1)
    m = pasar(pa, s.esq, s.clips(), s.FPS); gr = .0050 * s.L * min(1, max(.45, (al / .27) ** .5)) * (.75 if tib else 1); ribete(m, gr, ['aletas'])
    for x in m.mallas:
        if x['mat']['nombre'] == 'aletas' and not tib: n = len(x['v']); x['n'] = np.tile(uni(x['n'] * .25 + (0, 1, .3)), (2, 1)); x['f'] = np.r_[x['f'], x['f'][:, ::-1] + n]; x['mat']['doble'] = False; x.update({k: np.tile(x[k], (2, 1)) for k in ('v', 'uv', 'j', 'w', 'c') if k in x})
    iris = "#2a9bd6" if koi else iris_vivo(K['iris'], "#3d5f86" if tib else "#6b4a2c"); dib = dibujo_ojo(iris, aclara(iris, .5), parpado=.10, redondo=not tib, enfado=.30 if tib or id in ('barracuda', 'pirana', 'lucio') else -.05)
    if K['cefalo']: ojo(m, s.p(.0465, .004, .1235), (1, .12, .10), (0, 1, 0), Ro * s.L * .85, dib, 0, ['martillo'], sube=.45)
    else:
        x, y, _ = s.ojo; q = s.p(x, y, s.costado(x, y)); e = Ro * .55; dx, dy = [(s.costado(x + a * e, y + b * e) - s.costado(x - a * e, y - b * e)) / (2 * e) for a, b in ((1, 0), (0, 1))]; ojo(m, q, (1, -dy, dx), (0, 1, 0), Ro * s.L, dib, 0, ['cuerpo'])
    linea(m, gr, ['cuerpo', 'detalle', 'martillo']); return m, 'nadar'


def raya(s):
    pa = s.partes(); T = pa['cuerpo'][1]['tex']; H = len(T); pa['cuerpo'][1]['tex'] = np.concatenate([aplanar(T[:H // 2], 5, .09), aplanar(T[H // 2:], 4, .08)]); m = pasar(pa, s.esq, s.clips(), s.FPS); W = s.ancho; xo, lo = s.ojo; o = np.array([lo * W, s.grosor * W * (.36 if not s.lob else .05), (.3 - xo) * W]); n = uni(np.array([.90, .34 if not s.lob else .05, .28])); i = "#3a5f8c" if s.lob else "#b8923a"
    ojo(m, o + n * .021 * W, n, (0, 1, 0), (.021 if s.lob or s.lunares else .034) * W, dibujo_ojo(i, aclara(i, .5), parpado=.12, enfado=.05), 0, ['detalle']); linea(m, .0032 * W, ['cuerpo', 'detalle']); return m, 'nadar'


def caballito(s):
    pa = s.partes(); pa['aletas'][1]['tex'] = np.ones((8, 8, 3)); m = pasar(pa, s.esq, s.clips(), s.FPS); L = s.L
    for x in m.mallas:
        if x['mat']['nombre'] == 'cuerpo': c = x['c'][:, :3]; l = c @ [.3, .59, .11]; q = np.quantile(l, [.35, .7]); x['c'][:, :3] = np.where((l < q[0])[:, None], lineal(color("#e08a1c")), np.where((l < q[1])[:, None], lineal(color("#f6b52c")), lineal(color("#ffd95e"))))
    ribete(m, .0045 * L, ['aletas']); ojo(m, np.array([.046, .402, .057]) * L, (1, 0, .12), (0, 1, 0), .026 * L, dibujo_ojo("#2f8f7a", "#a6f0cf", parpado=.10, redondo=True), 0, ['detalle', 'cuerpo']); linea(m, .0050 * L, ['cuerpo', 'detalle']); return m, 'nadar'


# ---------------------------------------------------------------- aves
def ave(id):
    import aves, aguila as ag
    if id == 'aguila': return aguila(id)
    S = aves.S; aves.T = lambda h: lineal(aves.ht(h)); rem = ag.remera

    def remera(m, raiz, punta, ancho, normal, tipo, j, w, col, **k):
        if callable(col):
            g = col
            def col(z): c = g(z); a, b = c[0], c[-1]; d = b - a; t = np.clip(((c - a) @ d) / max(d @ d, 1e-9), 0, 1); return mezcla(a, b, corte(.5, t, .05)) if d @ d > 1e-4 else c
        k.update(nl=max(k.get('nl', 8), 12), nc=5, romo=min(max(k.get('romo', .5), .7), 1.6)); return rem(m, raiz, punta, ancho, normal, tipo, j, w, col, **k)
    aves.remera = remera; s0 = aves.fichas()[id](); K = {k: s0.__dict__[k] for k in inspect.signature(aves.Ave.__init__).parameters if k != 's'}; K['aguda'] = s0.aguda; buho = K['disco']; ping = K['aleta']; rapaz = id in ('arpia', 'halcon_peregrino', 'condor_andino'); kc = 1.10 if buho else 1.20
    K.update(cab=K['cab'] * kc, lcab=K['lcab'] and K['lcab'] * kc, radio=K['radio'] * 1.05, rcu=K['rcu'] and K['rcu'] * 1.10, pico=dict(K['pico'], fd=K['pico'].get('fd', 1) * (1.20 if not rapaz else 1.4), fw=K['pico'].get('fw', 1) * (1.25 if not rapaz else 1.5)))
    if K['tren']: K['tren'] = dict(K['tren'], n=int(K['tren']['n'] * .42), an=K['tren']['an'] * (1.30 if id == 'pavo_real' else 1.7), tipo=3)
    if K['cresta']: K['cresta'] = [dict(c, n=max(3, int(c['n'] * .65)), an=c['an'] * 1.4) for c in K['cresta']]

    class A(aves.Ave):
        def cuerpo(s, m):
            nt = 45; k = np.concatenate([np.linspace(s.kini, 0, 14)[:-1], np.linspace(0, s.k1, 26)[:-1], np.linspace(s.k1, s.kf, 46)]); nk = len(k); th = np.linspace(-np.pi, np.pi, nt); Y, H = np.meshgrid(k, th, indexing='ij'); V = s.F(Y, H); f = rejilla(nk, nt); n = normales(V.reshape(-1, 3), f)
            if (n * (V - s.p(0, s.yc(Y), Y)).reshape(-1, 3)).sum() < 0: f, n = f[:, ::-1], -n
            U = np.array([s.u(q) for q in k]); U[k < 0] = k[k < 0] / s.LH; js, ws = zip(*[s.pc(a) for a in k for _ in th]); uv = np.stack([(U[:, None].repeat(nt, 1) + .2) / 3.2, (H + np.pi) / (2 * np.pi)], -1).reshape(-1, 2); m.add(V.reshape(-1, 3), uv, f, np.array(js), np.array(ws), n)

        def tex(s, H=384, W=1024):
            o = np.zeros((H, W, 3)); us = np.linspace(-.2, 3, W)
            for i, t in enumerate(np.linspace(-np.pi, np.pi, H)):
                z = .10 * pico(np.array(t), np.pi / 9); zu = .05 * pico(us, .12); o[i] = [aves.ht(s.col(max(q - z * min(1, max(q, 0) / .8), 0), np.cos(t) + y)) for q, y in zip(us, zu - .025)]
            return aplanar(o, 6, .10, 1.18, 1.2)

        def color_en(s, u, t): i = s.im.shape; return lineal(s.im[int((t + np.pi) / (2 * np.pi) * (i[0] - 1)) % i[0], int(np.clip((u + .2) / 3.2, 0, 1) * (i[1] - 1))])

        def pluma(s, m, F, a0, b0, da, db, wa, wb, j, w, c, alza, sube, fuera):
            nl, nc = 8, 5; q = np.linspace(0, 1, nl) ** .8; per = (.55 + .45 * np.clip(q / .3, 0, 1)) * np.sqrt(np.clip(1 - np.clip((q - .55) / .45, 0, 1) ** 2.2, 0, 1)); per[-1] = .06; Sg = q[:, None] * np.ones((1, nc)); C = np.linspace(-1, 1, nc)[None] * per[:, None]; a, b = a0 + Sg * da + C * wa, b0 + Sg * db + C * wb; e = 2e-3 * s.ce; V = F(a, b); n = uni(np.cross(F(a + e, b) - V, F(a, b + 1e-3) - V)); n = -n if (n * fuera).sum() < 0 else n; V = V + n * (alza + sube * Sg)[..., None]; ag.poner(m, V, n, 3, C, Sg, j, w, c)

        def alas(s, m):
            A = s.ala; L_ = lambda h: lineal(aves.ht(h)); sec, sp, pri, pp = (L_(A[k]) for k in ("sec", "sec_p", "pri", "pri_p")); mano_c = L_(A['mano']) if 'mano' in A else None; ct, cs = np.mean(A.get('corte', (.45, .75))), np.mean(A.get('corte_s', (.72, .88))); inf = L_(A['inf']); cob = [L_(q) for q in A['cob']]
            for L in (1, -1):
                F = s.Fa(L); lim = .62 if s.aleta else .46; x = np.linspace(0, s.xf * .985, 30); q = np.concatenate([np.linspace(-lim, -.13, 5), np.linspace(-.12, .12, 9), np.linspace(.13, lim, 5)]); X, U = np.meshgrid(x, q, indexing='ij'); V = F(X, U); f = rejilla(30, 19); n = normales(V.reshape(-1, 3), f)
                if (n * np.where(U >= 0, 1, -1).reshape(-1, 1))[:, 1].sum() < 0: f, n = f[:, ::-1], -n
                js, ws = zip(*[s.pa(a, L) for a in x for _ in q]); cx = np.broadcast_to(cob[0], (X.size, 3)).copy()
                if mano_c is not None: cx[X.ravel() > (s.xm + s.xf) / 2] = mano_c
                s.brazo.add(V.reshape(-1, 3), np.zeros((X.size, 2)), f, np.array(js), np.array(ws), n, np.where(U.reshape(-1, 1) >= -.03, cx, inf)); nor = np.array([-L * .13, 1, 0.])
                if s.aleta: continue
                N = 8; nd = round(s.dedos * .8)
                def punta(t): a, ln = float(s.ang(t, s.amax)), float(s.largo(t)) * s.fw; return np.array([min(s.xm + ln * np.sin(a), s.env / 2), s.JK[2] + ln * np.cos(a)])
                p0, p9 = punta(0), punta(1); lin = lambda t: p0 + (p9 - p0) * (1 - (1 - t) ** 1.35) + np.array([0, -.07 * s.W * np.sin(np.pi * t)])
                for i, t in enumerate(np.linspace(0, 1, N)):
                    f_ = .08 + .92 * t; ro = np.array([s.xm + (s.xf - s.xm) * f_, s.JK[2] + (s.JK[3] - s.JK[2]) * f_ + .02 * s.ce]); ti = punta(t) * (1 - s.aguda) + lin(t) * s.aguda; j, w = s.pa(ro[0], L); d = i >= N - nd
                    ag.remera(m, s.p(L * ro[0], s.yy(ro[0]) - .0022 * i * s.ce - .010 * s.ce, ro[1]), s.p(L * ti[0], s.yy(min(ti[0], s.env / 2)) + (.05 * s.W if d else 0) - .004 * i * s.ce, ti[1]), s.W * .165 * (s.Sec / s.W / .5) ** .5 * (1 - .2 * s.aguda * t), nor, 0, j, w, lambda z: mezcla(pri, pp, corte(ct, z, .01)), arco=-.05 * L * (1 + s.flecha), nl=16, nc=5, caida=-.05 if d else 0, romo=.95 + .5 * s.aguda * t, corte=.25 if d else 0)
                ns = 9
                for i, x0 in enumerate(np.linspace(s.xm * .985, s.xh * .55, ns)):
                    t = i / (ns - 1); k0 = np.interp(x0, s.JX, s.JK) + .04 * s.ce; x1 = x0 + .06 * s.ce * (1 - t); j, w = s.pa(x0, L); ag.remera(m, s.p(L * x0, s.yy(x0) + .05 * s.ce * t - .012 * s.ce, k0), s.p(L * x1, s.yy(x1) - .01 * s.ce + .010 * s.ce * t, s.TE(x1) + .03 * s.ce), max((s.xm - s.xh) / ns * 1.75, .3 * s.Sec), nor, 1, j, w, lambda z: mezcla(sec, sp, corte(cs, z, .01)), nl=12, nc=5, romo=1.1, comba=.04)
                for cara, fs in ((1, [(.10, .20, 1), (.24, .25, 2)]), (-1, [(-.16, .26, None)])):
                    for i, (q0, lr, c_) in enumerate(fs):
                        lar = lr * s.ce; sep = max(lar * .50, s.xf / 26)
                        for h, x in enumerate(np.arange(.5 * s.xh + sep * .5 * (i % 2), s.xf * .98, sep)):
                            mano = S(s.xm * .92, s.xf, x); a = .08 + .62 * mano; ch = s.TE(x) - s.BA(x); c = (cob[min(len(cob) - 1, 1 + (c_ - 1) * (len(cob) - 1) // 1)] if cara > 0 else inf * .86); c = mano_c if mano_c is not None and cara > 0 and mano > .5 else c; j, w = s.pa(x, L); an = max(lar * .64, sep * 1.25); s.pluma(m, F, x, q0, lar * np.sin(a), cara * lar * np.cos(a) / ch, an / 2 * np.cos(a), -cara * an / 2 * np.sin(a) / ch, j, w, c, .012 * s.ce + .002 * s.ce * (h % 2), .03 * lar + .01 * s.ce, np.array([0, cara, .25]))

        def rabo(s, m): super().rabo(m)

        def detalle(s):
            m = super().detalle(); o = Malla(True); q = 0
            for i, v in enumerate(m.v):
                if len(v) != 252: o.add(v + (np.array([0, -.05, .28]) * s.cab if i < 2 and not s.disco else 0), m.t[i], m.f[i] - q, m.j[i], m.w[i], m.nor[i], m.col[i])
                q += len(v)
            return o

        def partes(s):
            ag.r_ = s.r_ = np.random.default_rng(5); c, al = Malla(), Malla(); s.brazo = Malla(); s.cuerpo(c); s.alas(al); s.rabo(al); d, s.disco = s.disco, None; ex, s.collar = s.collar, None; s.adornos(al); s.disco, s.collar = d, ex; s.im = s.tex(); o = {"cuerpo": (c, dict(tex=s.im)), "brazo": (s.brazo, dict(color=[1, 1, 1])), "plumas": (al, dict(color=[1, 1, 1], doble=True)), "detalle": (s.detalle(), dict(color=[1, 1, 1]))}
            if s.disco:
                D = Malla(); R = s.cab * s.disco[3]; c1, fr = lineal(color(s.disco[0])), lineal(color(s.disco[2]))
                for L in (1, -1):
                    ro, ph = np.meshgrid(np.linspace(.01, .74, 9) * R, np.linspace(0, 2 * np.pi, 37), indexing='ij'); X = .36 * R + ro * np.cos(ph); y = ro * np.sin(ph) * 1.12; X = np.maximum(X, 0); q = np.hypot(X, y) / R; V = s.p(L * X, s.yc(0) + .10 * s.cab + y, -.19 * s.LH + .30 * s.LH * q ** 2); f = rejilla(9, 37); n = normales(V.reshape(-1, 3), f)
                    if n[:, 2].sum() < 0: f, n = f[:, ::-1], -n
                    D.add(V.reshape(-1, 3), np.zeros((X.size, 2)), f, np.array([2]), np.array([1.]), n, np.where((ro > .62 * R).reshape(-1, 1), fr, c1))
                o['disco'] = (D, dict(color=[1, 1, 1]))
            return o

    s = A(**K); m = pasar(s.partes(), s.esq, s.clips(), s.FPS); c1 = ['cuerpo']; g = .052 * s.cab
    for kk, l, an, salto in ((np.interp(1.25, [0, 1, 2, 3], [0, s.k1, s.k2, s.k3]), 1.05 * s.rc, .34 * s.rc, .30), (np.interp(2.12, [0, 1, 2, 3], [0, s.k1, s.k2, s.k3]), .62 * s.radio, .22 * s.radio, .2)):
        if ping or s.calva: continue
        for t in np.linspace(-np.pi, np.pi, 13, endpoint=False) + .2:
            q = s.F(kk, t); n = np.array([np.sin(t), np.cos(t), 0]); mechon(m, 'mechones', q - n * an * .45, n * .20 + (0, 0, -1), l, an, n, s.color_en(s.u(kk) - salto * .3, t), cae=.10, sobre=c1)
    if s.collar:
        for t in np.linspace(-np.pi, np.pi, 20, endpoint=False): q = s.F(s.collar[0] * s.LH, t); n = np.array([np.sin(t), np.cos(t), 0]); mechon(m, 'mechones', q - n * .1 * s.cab, n * .5 + (0, 0, -1), s.cab * .95, s.cab * .26, n, s.collar[1], cae=.15, sobre=c1)
    juntar(m); hh = m.nombres.index('cabeza'); kk, yo, _ = s.ojo; i = iris_vivo(s.iris); dib = dibujo_ojo(i, aclara(i, .5), enfado=.5 if rapaz else .22 if buho else .04, parpado=.18 if rapaz else .13, pupila=(.17, .22) if rapaz else (.26, .32) if buho else (.22, .32))
    if s.disco: R = s.cab * s.disco[3]; ojo(m, s.p(.40 * R, s.yc(0) + .12 * s.cab, -.19 * s.LH + .30 * s.LH * .17), (.20, 0, 1), (0, 1, 0), .32 * s.cab, dib, hh, ['disco'], sube=.10)
    else: k_ = kk * s.LH; y = max(yo, .14) * s.cab; t = np.arccos(np.clip(y / s.hh(k_), -1, 1)); ojo(m, s.F(k_, t), (1, .06, .34), (0, 1, 0), (.40 if s.cab > .012 else .44) * s.cab, dib, hh, ['cuerpo'], 1.05 if rapaz else 1.0, sube=.05 if not s.calva else .35)
    linea(m, g, ['cuerpo', 'mechones', 'detalle', 'brazo']); ribete(m, g * 1.05, ['plumas', 'disco']); return m, list(m.clips)[0]


def aguila(id):
    import aves, aguila as ag
    from aves import ALA, G_, T
    S = aves.S
    col = lambda u, up: color("#e9a83e") if u < (1.62 if up > -.2 else .95) else color("#8a5732") if up > -.35 else color("#a87042")
    P = dict(sec="#8a5c3c", pri="#74492f", inf="#a87444", sec_p="#54362a", pri_p="#3d2824", cob=["#9a6236", "#c98a45", "#a86e3c"])

    class A(aves.Ave):
        def cuerpo(s, m):
            nk, nt = 78, 45; k = np.concatenate([np.linspace(s.kini, 0, 14)[:-1], np.linspace(0, s.kf, nk - 13)]); th = np.linspace(-np.pi, np.pi, nt); Y, H = np.meshgrid(k, th, indexing='ij'); V = s.F(Y, H); f = rejilla(nk, nt); n = normales(V.reshape(-1, 3), f)
            if (n * (V - s.p(0, s.yc(Y), Y)).reshape(-1, 3)).sum() < 0: f, n = f[:, ::-1], -n
            js, ws = zip(*[s.pc(a) for a in k for _ in th]); uv = np.stack([(Y - s.kini) / (s.kf - s.kini), (H + np.pi) / (2 * np.pi)], -1).reshape(-1, 2); m.add(V.reshape(-1, 3), uv, f, np.array(js), np.array(ws), n)

        def tex(s, H=512, W=1024):
            o = np.zeros((H, W, 3))
            for i, t in enumerate(np.linspace(-np.pi, np.pi, H)):
                z = .10 * pico(np.array(t), np.pi / 9); o[i] = [col(s.u(q) - z, np.cos(t)) for q in np.linspace(s.kini, s.kf, W)]
            return o

        def pluma(s, m, F, a0, b0, da, db, wa, wb, j, w, c, alza, sube, fuera):
            nl, nc = 8, 5; q = np.linspace(0, 1, nl) ** .8; per = (.55 + .45 * np.clip(q / .3, 0, 1)) * np.sqrt(np.clip(1 - np.clip((q - .55) / .45, 0, 1) ** 2.2, 0, 1)); per[-1] = .06; Sg = q[:, None] * np.ones((1, nc)); C = np.linspace(-1, 1, nc)[None] * per[:, None]; a, b = a0 + Sg * da + C * wa, b0 + Sg * db + C * wb; e = 2e-4; V = F(a, b); n = uni(np.cross(F(a + e, b) - V, F(a, b + e) - V)); n = -n if (n * fuera).sum() < 0 else n; V = V + n * (alza + sube * Sg)[..., None]; ag.poner(m, V, n, 3, C, Sg, j, w, c)

        def alas(s, m):
            A = s.ala; sec, sp, pri, pp = (lineal(color(A[k])) for k in ("sec", "sec_p", "pri", "pri_p"))
            for L in (1, -1):
                F = s.Fa(L); x = np.linspace(0, s.xf * .985, 30); q = np.concatenate([np.linspace(-.46, -.13, 5), np.linspace(-.12, .12, 9), np.linspace(.13, .46, 5)]); X, U = np.meshgrid(x, q, indexing='ij'); V = F(X, U); f = rejilla(30, 19); n = normales(V.reshape(-1, 3), f)
                if (n * np.where(U >= 0, 1, -1).reshape(-1, 1))[:, 1].sum() < 0: f, n = f[:, ::-1], -n
                js, ws = zip(*[s.pa(a, L) for a in x for _ in q]); s.brazo.add(V.reshape(-1, 3), np.zeros((X.size, 2)), f, np.array(js), np.array(ws), n, np.where(U.reshape(-1, 1) >= -.03, lineal(color(A["cob"][0])), lineal(color(A["inf"])))); nor = np.array([-L * .13, 1, 0.])
                N = 8
                for i, t in enumerate(np.linspace(0, 1, N)):
                    a = float(s.ang(t, s.amax)); ln = float(s.largo(t)) * s.fw * 1.04; f_ = .08 + .92 * t; ro = np.array([s.xm + (s.xf - s.xm) * f_, s.JK[2] + (s.JK[3] - s.JK[2]) * f_ + .02 * s.ce]); ti = np.array([s.xm + ln * np.sin(a), s.JK[2] + ln * np.cos(a)]); j, w = s.pa(ro[0], L); d = i >= 3
                    ag.remera(m, s.p(L * ro[0], s.yy(ro[0]) - .0022 * i * s.ce - .010 * s.ce, ro[1]), s.p(L * ti[0], s.yy(min(ti[0], s.env / 2)) + (.05 * s.W if d else 0) - .004 * i * s.ce, ti[1]), s.W * .165, nor, 0, j, w, lambda z: mezcla(pri, pp, corte(.62, z, .01)), arco=-.05 * L, nl=16, nc=5, caida=-.05 if d else 0, romo=.95, corte=.25 if d else 0)
                ns = 9
                for i, x0 in enumerate(np.linspace(s.xm * .985, s.xh * .55, ns)):
                    t = i / (ns - 1); k0 = np.interp(x0, s.JX, s.JK) + .04 * s.ce; x1 = x0 + .06 * s.ce * (1 - t); j, w = s.pa(x0, L); ag.remera(m, s.p(L * x0, s.yy(x0) + .05 * s.ce * t - .012 * s.ce, k0), s.p(L * x1, s.yy(x1) - .01 * s.ce + .010 * s.ce * t - .003 * s.ce * i * 0, s.TE(x1) * 1.0 + .03 * s.ce), max((s.xm - s.xh) / ns * 1.75, .3 * s.Sec), nor, 1, j, w, lambda z: mezcla(sec, sp, corte(.74, z, .01)), nl=12, nc=5, romo=1.1, comba=.04)
                for cara, fs in ((1, [(.10, .20, 1), (.24, .25, 2)]), (-1, [(-.16, .26, None)])):
                    for i, (q0, lr, c_) in enumerate(fs):
                        lar = lr * s.ce; sep = lar * .50
                        for h, x in enumerate(np.arange(.5 * s.xh + sep * .5 * (i % 2), s.xf * .98, sep)):
                            mano = S(s.xm * .92, s.xf, x); a = .08 + .62 * mano; ch = s.TE(x) - s.BA(x); c = lineal(color(A["cob"][1 if c_ == 1 else 2] if cara > 0 else "#c08a52")); j, w = s.pa(x, L); an = lar * .64; s.pluma(m, F, x, q0, lar * np.sin(a), cara * lar * np.cos(a) / ch, an / 2 * np.cos(a), -cara * an / 2 * np.sin(a) / ch, j, w, c, .012 * s.ce + .002 * s.ce * (h % 2), .03 * lar + .01 * s.ce, np.array([0, cara, .25]))

        def escapulares(s, m): pass

        def rabo(s, m):
            j, w = np.array([3]), np.array([1.0]); k0 = s.k2 + .84 * s.tronco; y = float(s.yc(k0)); a, b, c = (lineal(color(h)) for h in ("#f3e6cf", "#6e4428", "#2e1f1d"))
            for i, q in enumerate(np.linspace(0, 1, 5)):
                for L in ((1, -1) if i else (1,)):
                    an = q * .42; ro = s.p(L * .16 * s.radio * q, y + .04 * s.radio - .010 * i * s.TL, k0); ag.remera(m, ro, ro + s.TL * 1.18 * (1 - .06 * q) * np.array([L * np.sin(an), -.03, -np.cos(an)]), .30 * s.TL, np.array([-L * .08, 1., 0]), 2, j, w, lambda z: mezcla(mezcla(b, a, corte(.40, z, .01)), c, corte(.76, z, .01)), nl=14, nc=5, romo=.8, comba=.04)

        def detalle(s):
            m = super().detalle(); k = [i for i, v in enumerate(m.v) if len(v) != 252]; o = Malla(True); q = 0
            for i, v in enumerate(m.v):
                if i in k: o.add(v + (0, -.004, .024) if i < 2 else v, m.t[i], m.f[i] - q, m.j[i], m.w[i], m.nor[i], m.col[i])
                q += len(v)
            return o

        def partes(s):
            ag.r_ = s.r_ = np.random.default_rng(5); c, al = Malla(), Malla(); s.brazo = Malla(); s.cuerpo(c); s.alas(al); s.rabo(al); return {"cuerpo": (c, dict(tex=s.tex())), "brazo": (s.brazo, dict(color=[1, 1, 1])), "plumas": (al, dict(color=[1, 1, 1], doble=True)), "detalle": (s.detalle(), dict(color=[1, 1, 1]))}

    s = A("Águila real", "Aquila chrysaetos", 2.0, .39, .112, .080, .030, col, ALA(**P), G_("#ffc72e", "#ffc72e", "#ffc72e", "#46424f", "#2c2936", curva=.50, una=1.0, inf=.80, fd=1.95, fw=2.1, fl=1.55), dict(col="#6e4428", ang=.38), lcab=.140, rcu=.074, dedos=5, romo=.74, patas=("garra", .08, .013, "#ffc72e"), iris="#ffb020", amp=.66, ojo=(.42, .20, .2))
    m = pasar(s.partes(), s.esq, s.clips(), s.FPS); c1 = ['cuerpo']
    for fila, (k, l) in enumerate(((1.10, .085), (1.55, .10))):              # nuca y pecho en puntas
        kk = np.interp(k, [0, 1, 2, 3], [0, s.k1, s.k2, s.k3])
        for t in np.linspace(-np.pi, np.pi, 13, endpoint=False) + fila * .24:
            q = s.F(kk, t); n = np.array([np.sin(t), np.cos(t), 0]); mechon(m, 'mechones', q - n * .010, n * .28 + (0, 0, -1), l, .025, n, "#e9a83e" if fila == 0 or np.cos(t) > -.2 else "#e9a83e", punta="#c57d28", cae=.10, sobre=c1)
    for h, (t, k) in enumerate(((0, .72), (.42, .80), (-.42, .80))): q = s.F(k * s.LH, t); mechon(m, 'mechones', q - (0, .010, 0), (np.sin(t) * .5, .55, -1), .075, .020, (0, 1, .4), "#e9a83e", punta="#c57d28", sobre=c1)
    juntar(m); kk, yo, _ = s.ojo; k_ = kk * s.LH; t = np.arccos(yo * s.cab / s.hh(k_)); q = s.F(k_, t)
    ojo(m, q, (1, .06, .34), (0, 1, 0), .041, dibujo_ojo("#ff9d1e", "#ffe27a", enfado=.55, parpado=.20, pupila=(.17, .22)), m.nombres.index('cabeza'), ['cuerpo'], 1.10); linea(m, .0042, ['cuerpo', 'mechones', 'detalle', 'brazo'], None); ribete(m, .0045, ['plumas']); return m, 'planear'


# ---------------------------------------------------------------- terrestres
# base -> ojo izquierdo, ojo derecho y hocico (en la postura de reposo), radio del ojo, suavidad de sombras y picos de pelo (relativos al tamano)
BASE = dict(
    caballo=((.11, 1.395, 1.44), (-.04, 1.395, 1.44), (.035, 1.02, 1.60), .034, .010, .004), perro=((.045, .503, .388), (-.045, .503, .388), (0, .470, .455), .021, .012, .004), gato=((.0150, .2455, .2335), (-.0146, .2455, .2335), (0, .231, .254), .0125, .010, .004), cerdo=((.08, .482, .862), (-.07, .482, .862), (.005, .37, 1.02), .026, .010, 0),
    conejo=((.026, .175, .177), (-.026, .175, .177), (0, .150, .205), .0115, .014, .006), gallina=((.012, .3805, .139), (-.012, .3805, .139), (0, .372, .172), .0058, .010, .004), leona=((.08, .935, .70), (-.03, .935, .70), (.022, .865, .82), .024, .010, .005), elefante=((.31, 2.39, 1.93), (-.29, 2.39, 1.93), (.01, 1.95, 2.25), .070, .010, 0),
    chital=((.060, 1.172, .520), (-.066, 1.128, .518), (0, 1.085, .655), .029, .016, .006), carnero=((.068, .945, .690), (-.060, .893, .668), (.02, .85, .785), .028, .030, .012), vaca=((.095, 1.245, 1.07), (-.145, 1.215, 1.07), (-.025, .97, 1.22), .046, .012, .004),
    cocodrilo=((.09, .757, 1.225), (-.09, .757, 1.225), (0, .70, 1.64), .036, .008, .004), rata=((.013, .144, .037), (-.013, .144, .037), (0, .133, .065), .0072, .025, .010), oso_polar=((.105, .600, 1.138), (-.075, .600, 1.138), (.02, .48, 1.20), .034, .020, .010),
    ganso=((.028, .601, .167), (-.018, .601, .167), (.005, .575, .245), .0125, .014, .006), rana=((.0105, .0405, .0195), (-.0115, .0405, .0195), (0, .036, .032), .0066, .012, 0), uapiti=((.11, 1.605, 1.06), (-.11, 1.605, 1.06), (0, 1.36, 1.31), .036, .016, .007))
CAFE = ("#5a3120", "#b9774a")
IRIS = dict(gato=("#6d8f2c", "#d3e27a"), gato_negro=("#c9a21c", "#f7e27a"), leona=("#b8791e", "#f2c860"), tigre=("#b98a1e", "#f4d868"), tigre_blanco=("#3f8fc4", "#b5e2f7"), gallina=("#c0621c", "#f0b060"), conejo_blanco=("#b8324a", "#f58a9a"), carnero=("#c98f2c", "#f0cf7a"), cocodrilo=("#c9b02c", "#f0e58a"), aligator_blanco=("#4f9fd0", "#b9e3f5"), cocodrilo_nilo=("#a9b83a", "#e3ea94"), rana=("#c98a24", "#f2cd72"), rana_ojos_rojos=("#d8231f", "#ff8a5c"), rana_dardo_azul=("#2b2f6e", "#6f86d8"), rana_dardo_dorada=("#6b4a1e", "#c79a4c"), rana_bermeja=("#c98a24", "#f2cd72"), rata=("#3a2630", "#8d5f6e"), rata_blanca=("#d23a4e", "#ff9aa2"))


def enlazar(m, H):
    """La postura H pasa a ser la de enlace; los clips no cambian."""
    K = H @ np.linalg.inv(m.G0)
    for x in m.mallas: v = m.piel(H, x); R = glb.rigida(np.einsum('njab,nj->nab', K[x['j']], x['w']))[:, :3, :3]; x['n'] = uni(np.einsum('nab,nb->na', R, x['n'])); x['v'] = v
    m.G0 = H.copy()


GEMELO = dict(oveja_negra='oveja', carnero_blanco='carnero_negro')      # misma forma, pero con colores donde los ojos se encuentran mejor


def enlazado(id): m = glb.leer(SAL / f'{id}.glb', 'todos'); enlazar(m, m.clips['reposo'][0]); return m


def puntos(m, n, donde, hn, pose=None, semilla=0):
    """n puntos al azar sobre la piel: posicion, normal, uv, material, malla."""
    P, N, U, M, rg = [], [], [], [], np.random.default_rng(semilla); vs = [x['v'] if pose is None else m.piel(pose, x) for x in m.mallas]; ar = [np.linalg.norm(np.cross(v[x['f'][:, 1]] - v[x['f'][:, 0]], v[x['f'][:, 2]] - v[x['f'][:, 0]]), axis=1) * donde(v[x['f']].mean(1)) for v, x in zip(vs, m.mallas)]; tot = sum(a.sum() for a in ar)
    for i, (x, v, a) in enumerate(zip(m.mallas, vs, ar)):
        k = int(n * a.sum() / tot)
        if not k: continue
        q = x['f'][rg.choice(len(a), k, p=a / a.sum())]; b = rg.dirichlet([1, 1, 1], k)[..., None]; P.append((v[q] * b).sum(1)); N.append((x['n'][q] * b).sum(1)); U.append((x['uv'][q] * b).sum(1)); M.append(np.full(k, i))
    return tuple(map(np.concatenate, (P, N, U, M)))


def cabeza(m):
    N = m.nombres; i = next((i for i, n in enumerate(N) if 'head' in n.lower() or n == 'cabeza' or n.startswith(('cab', 'Cabeca', 'Golova', 'Bone_004'))), None); return i if i is not None else m.padre[next(j for j, q in enumerate(N) if q.startswith('eye_L'))]


def cara(m, base, id=None):
    """Ojos y hocico de cualquier variante: se marcan en la base y se buscan por su sitio en la textura."""
    oi, od, ho, R, *_ = BASE[base]
    if base == 'uapiti':
        V = np.concatenate([x['v'] for x in m.mallas if x['mat']['nombre'] == 'material']); I, D = V[V[:, 0] > 0].mean(0), V[V[:, 0] < 0].mean(0); b0 = glb.leer(SAL / 'uapiti.glb', []); k = (I[0] - D[0]) / .22; h = (I + D) / 2 + np.array([0, -.245, .25]) * k; return I, D, h, R * k
    if base == 'leona':      # los globos de los ojos son una pieza aparte
        x = min((x for x in m.mallas if x['mat']['nombre'] == 'Leao'), key=lambda x: len(x['f'])); v = x['v']; q = v[:, 0] > (v[:, 0].min() + v[:, 0].max()) / 2; I, D = [(v[k].min(0) + v[k].max(0)) / 2 for k in (q, ~q)]; k = np.linalg.norm(I - D) / .107; return I, D, (I + D) / 2 + np.array([0, -.075, .12]) * k, .023 * k
    b = glb.leer(SAL / f'{base}.glb', 'todos'); H = b.clips['reposo'][0]; T = np.array([oi, od, ho]); c = T.mean(0); L = np.linalg.norm(T[2] - (T[0] + T[1]) / 2); P, _, U, M = puntos(b, 200000, lambda q: np.linalg.norm(q - c, axis=1) < 2.2 * L, None, H); i = [0, 0, cKDTree(P).query(T[2])[1]]
    for q, L_ in ((0, 1), (1, -1)): d = np.linalg.norm((P - T[q])[:, 1:], axis=1); k = np.flatnonzero((d < .25 * R) & (np.abs(P[:, 0] - T[q][0]) < 2.2 * R)); i[q] = k[np.argmax(P[k, 0] * L_)]
    if id == base: return P[i[0]], P[i[1]], P[i[2]], R
    h0 = cabeza(m); cx = m.G0[h0, 0, 3] + ((T[0] + T[1])[0] / 2 - H[cabeza(b), 0, 3]) * escala_de(m, b) / 1.3; o = []; Pv, _, Uv, Mv = puntos(m, 400000, lambda q: np.linalg.norm(q - m.G0[h0, :3, 3], axis=1) < 5 * L * escala_de(m, b), None, None, 1)
    for q in range(3):
        mt = b.mallas[M[i[q]]]['mat']['nombre']; ok = np.array([x['mat']['nombre'] == mt for x in m.mallas])[Mv]; ok &= (Pv[:, 0] > cx) if q == 0 else (Pv[:, 0] < cx) if q == 1 else True; d = np.linalg.norm(Uv[ok] - U[i[q]], axis=1); pr = (T[q] - H[cabeza(b), :3, 3]) * escala_de(m, b) / 1.3 + m.G0[h0, :3, 3]; k = np.flatnonzero(d <= np.sort(d)[5] * 1.6 + 1e-3); k = k[np.argsort(np.linalg.norm(Pv[ok][k] - pr, axis=1))[:8]]; o.append(np.median(Pv[ok][k], 0))
    return o[0], o[1], o[2], R * np.linalg.norm(o[2] - (o[0] + o[1]) / 2) / L


def escala_de(m, b): e = lambda z: np.ptp(np.concatenate([x['v'] for x in z.mallas]), 0).max(); return max(e(m) / e(b), .3) * 1.3


PELOS = ('feather', 'melena', 'crin')      # tiras con transparencia: un color por tira


def colores3d(m, tam, quita, picos, k=7, junta=.085, sat=1.22, fino=230, luz=(1, .9)):
    """Alisa el color en el espacio (sin costuras entre trozos de textura) y lo reduce a pocos tonos con borde en picos."""
    from scipy.ndimage import gaussian_filter, map_coordinates
    from scipy.cluster.vq import kmeans2
    from variantes import posiciones
    P, _, U, M = puntos(m, 1200000, lambda q: np.ones(len(q)), None); tex = [np.asarray((x['mat']['base'] or Image.new('RGB', (8, 8), tuple(int(255 * v ** (1 / 2.2)) for v in x['mat']['color'][:3]))).convert('RGB'), float) / 255 for x in m.mallas]; C = np.empty_like(P)
    for i, t in enumerate(tex): q = M == i; h, w = t.shape[:2]; C[q] = t[np.minimum((U[q, 1] % 1.00001 * h).astype(int), h - 1), np.minimum((U[q, 0] % 1.00001 * w).astype(int), w - 1)]
    ok = np.array([x['mat']['nombre'] not in PELOS[1:] for x in m.mallas])[M]
    for i, x in enumerate(m.mallas):
        if x['mat']['nombre'] in PELOS: t = np.asarray(x['mat']['base'].convert('RGBA'))[..., 3]; q = np.flatnonzero(M == i); hh, ww = t.shape; ok[q] = t[np.minimum((U[q, 1] % 1.00001 * hh).astype(int), hh - 1), np.minimum((U[q, 0] % 1.00001 * ww).astype(int), ww - 1)] > 140
    for o, r in quita: ok &= np.linalg.norm(P - o, axis=1) > r
    h = tam / fino; a = P.min(0) - 6 * h; n = np.ceil((np.ptp(P, 0) + 12 * h) / h).astype(int); I = ((P[ok] - a) / h + .5).astype(int); j = np.ravel_multi_index(I.T, n); den = gaussian_filter(np.bincount(j, minlength=n.prod()).reshape(n).astype(np.float32), 1.5) + 1e-6; cam = np.stack([gaussian_filter(np.bincount(j, C[ok][:, c], n.prod()).reshape(n).astype(np.float32), 1.5) / den for c in range(3)], -1)
    E = np.array([[.3, .59, .11], [.9, -.75, -.15], [-.3, -.6, .9]]); q = np.random.default_rng(2).choice(len(I), 12000); L = cam[tuple(I[q].T)] @ E.T; c, e = kmeans2(L + np.random.default_rng(1).normal(0, 1e-4, L.shape), k, 30, minit='++', seed=4); nn = np.bincount(e, minlength=k); c, nn = c[nn > 0], nn[nn > 0]
    while len(c) > 2:
        d = np.linalg.norm(c[:, None] - c[None], axis=-1) + np.eye(len(c)) * 9; i, j = np.unravel_index(d.argmin(), d.shape)
        if d[i, j] > junta: break
        c[i] = (c[i] * nn[i] + c[j] * nn[j]) / (nn[i] + nn[j]); nn[i] += nn[j]; c, nn = np.delete(c, j, 0), np.delete(nn, j)
    rgb = c @ np.linalg.inv(E).T; Y = rgb @ [.3, .59, .11]; rgb = np.clip(Y[:, None] + (rgb - Y[:, None]) * sat, 0, 1) ** luz[1] * luz[0]; mx = rgb.max(1, keepdims=True); rgb = np.where(mx > .97, rgb / np.maximum(mx, 1e-6) * .97 + (mx - .97) * .25, rgb).clip(0, 1); hecho = {}
    for x in m.mallas:
        x.pop('c', None); mt = x['mat']
        if mt['nombre'] in PELOS:             # un color por pluma
            _, e = trozos(x); k_ = e.max() + 1; nv = np.bincount(e, minlength=k_); ce = np.stack([np.bincount(e, x['v'][:, i], k_) / nv for i in range(3)], -1); g = ((ce - a) / h).T; f = np.stack([map_coordinates(cam[..., i], g, order=1, mode='nearest') for i in range(3)], -1) @ E.T; x['c'] = np.c_[lineal(np.clip(rgb[np.stack([((f - y) ** 2).sum(-1) for y in c], -1).argmin(-1)], 0, 1))[e], np.ones(len(e))]; continue
        if mt['nombre'] in ('Lana', 'Pala'):      # textura repetida: color por punto
            g = ((x['v'] - a) / h).T; f = np.stack([map_coordinates(cam[..., i], g, order=1, mode='nearest') for i in range(3)], -1) @ E.T; x['c'] = np.c_[lineal(np.clip(rgb[np.stack([((f - y) ** 2).sum(-1) for y in c], -1).argmin(-1)], 0, 1)), np.ones(len(f))]; continue
        ke = (id_(mt['base']), mt['nombre'])
        if ke not in hecho:
            ids = [i for i, y in enumerate(m.mallas) if (id_(y['mat']['base']), y['mat']['nombre']) == ke or y is x]; Q, Qe = (posiciones(m, m.G0, ids, 1024, e) for e in (False, True)); Q = np.where((np.abs(Q[..., 0]) < Qe[..., 0] - 2 * h)[..., None], Qe, Q); z = Q[..., 2] + .4 * Q[..., 1]; Q = Q + np.stack([0 * z, picos * tam * (pico(z, .035 * tam) - .5), 0 * z], -1); g = ((Q - a) / h).reshape(-1, 3).T
            f = np.stack([map_coordinates(cam[..., i], g, order=1, mode='nearest') for i in range(3)], -1).reshape(1024, 1024, 3) @ E.T; e = np.stack([((f - y) ** 2).sum(-1) for y in c], -1).argmin(-1); w = np.stack([gaussian_filter((e == i).astype(np.float32), 2.2) for i in range(len(c))], -1) ** 14; w /= w.sum(-1, keepdims=True); hecho[ke] = [Image.fromarray((np.clip(w @ rgb, 0, 1) * 255).astype(np.uint8)), ids]
    for (_, nom), (im, ids) in hecho.items():
        a_ = m.mallas[ids[0]]['mat']; mt = material('cuerpo', im)
        if a_['alfa'] == 'MASK' and a_['base'] is not None and a_['base'].mode == 'RGBA' and a_.get('nombre') == 'Main': im.putalpha(a_['base'].split()[3].resize(im.size)); mt.update(alfa='MASK', corte=.4)      # gallina: cola y cresta son laminas recortadas
        for i in ids: m.mallas[i]['mat'] = mt
    for x in m.mallas:
        if 'c' in x and x['mat']['nombre'] not in PELOS: x['mat'] = material('cuerpo')
    return cam, a, h


LUZ = dict(oso_polar=(1.55, .8), vaca=(1.45, .85), vaca_frisona=(1.45, .85), vaca_jersey=(1.3, .85), ternero=(1.4, .85), alce=(1.2, .82), reno=(1.3, .8), toro_angus=(1.2, .8), oso_negro=(1.2, .8), aligator_blanco=(1.25, .85), carnero_negro=(1.2, .75), oveja_negra=(1.2, .75), cocodrilo=(1.3, .8), cocodrilo_nilo=(1.25, .8), ganso=(1.2, .8), ganso_canada=(1.15, .85), caballo_negro=(1.25, .72), gato_negro=(1.25, .72), perro_negro=(1.25, .72), elefante=(1.35, .8), cria_elefante=(1.35, .8), caballo_blanco=(1.05, .95), gallina_blanca=(1.05, .95), conejo_blanco=(1.05, .95), tigre_blanco=(1.05, .95), pollito=(1.05, .95), tigre=(1.08, .92), leon=(1.1, .9), leona=(1.1, .9))      # brillo y gamma


def terrestre(id):
    from variantes import V
    from nuevos import ESP
    base = V[id][0] if id in V else ESP[id][0] if id in ESP else id; m = glb.leer(SAL / f'{id}.glb', 'todos'); enlazar(m, m.clips['reposo'][0]); I, D, ho, R = cara(enlazado(GEMELO[id]), base, GEMELO[id]) if id in GEMELO else cara(m, base, id); _, _, _, _, liso, picos = BASE[base]
    pelo_ = [(x, x['c'][:, :3].copy()) for x in m.mallas if x['mat']['nombre'] in PELOS[1:]]
    if base == 'leona':      # sin bigotes ni pestanas: con tinta parecen pinchos
        for x in m.mallas:
            if len(x['f']) > 6300: _, e = trozos(x); k = np.bincount(e[x['f'][:, 0]], minlength=e.max() + 1) > 100; x['f'] = x['f'][k[e[x['f'][:, 0]]]]
        m.mallas = [x for x in m.mallas if len(x['f']) > 1200 or x['mat']['nombre'] in PELOS]
    if base == 'gato': m.mallas = [x for x in m.mallas if x['mat']['nombre'] == 'SHD_frip']
    if base == 'uapiti': m.mallas = [x for x in m.mallas if x['mat']['nombre'] != 'material']
    tam = float(np.ptp(np.concatenate([x['v'] for x in m.mallas]), 0)[1:].max()); med = (I + D) / 2; colores3d(m, tam, [(I, R * 1.05), (D, R * 1.05)], picos, luz=LUZ.get(id, (1.12, .82)), sat=.40 if id == 'alce' or base == 'elefante' else 1.22)
    if base == 'leona': from pelajes import pinta_felino; pinta_felino('leona' if id == 'cachorro_leon' else id, True)(m)
    for x, c in pelo_:
        _, e = trozos(x); q = np.bincount(e, c.mean(1)) / np.bincount(e); u = np.median(c, 0); f_ = np.digitize(q, np.quantile(q, [.33, .67])); K = np.clip(u * np.array([.72, 1.05, 1.45])[f_][:, None], 0, 1)
        if id == 'leon' and x['mat']['nombre'] == 'melena': from pelajes import h, lin; pal = lin(np.array([h(k) for k in ('#e9a648', '#b0642c', '#6b3a22', '#472719')])); cm = np.stack([np.bincount(e, c[:, k]) for k in range(3)], 1) / np.bincount(e)[:, None]; g = lin(np.array([h(k) for k in ('#c08a48', '#8a5429', '#553320', '#3a2317')])); K = pal[np.linalg.norm(cm[:, None] / 1.05 - g[None], axis=2).argmin(1)]      # corona dorada, cuello canela, nuca y pecho oscuros
        x['c'] = np.c_[K[e], np.ones(len(e))]
    n0 = sum(len(x['f']) for x in m.mallas); gorro = [x for x in m.mallas if 'c' in x and base == 'carnero']
    for x in m.mallas:
        if n0 > 22000: aligerar(x, max(.45, 16000 / n0))
        alisar(x, liso * tam)
    hh = cabeza(m)
    ej = uni(I - D); fw = uni(ho - med - ej * ((ho - med) @ ej)); up = np.cross(fw, ej); up = up if up[1] > 0 else -up; lados = []
    P = np.concatenate([x['v'] for x in m.mallas]); N = np.concatenate([x['n'] for x in m.mallas])
    for o, L in ((I, 1), (D, -1)): k = np.linalg.norm(P - o, axis=1); k = np.argsort(k)[:max(12, int((k < R * 1.2).sum()))]; n = N[k][N[k] @ (ej * L) > 0]; n = uni(uni(n.sum(0) if len(n) else ej * L) + ej * L * .8 + fw * .25); n = uni(ej * L * .55 + fw * .80 + up * .22) if base == 'leona' else n; lados.append((o, n, up))
    if base == 'leona':      # la cuenca es honda: el dibujo va sobre un globo que asoma
        th, ph = np.meshgrid(np.linspace(0, np.pi, 25), np.linspace(0, 2 * np.pi, 33), indexing='ij'); e_ = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], -1).reshape(-1, 3); gf = rejilla(25, 33); [m.mallas.append(dict(nombre='globo', v=o + e_ * R * 1.55, n=e_, uv=np.zeros((len(e_), 2)), j=np.zeros((len(e_), 4), int), w=np.tile([1., 0, 0, 0], (len(e_), 1)), f=gf, mat=material('globo'))) for o, _, _ in lados]
    a, b = IRIS.get(id, IRIS.get(base, CAFE)); raja = base == 'cocodrilo'; rana = base == 'rana'; enf = dict(cocodrilo=.55, oso_polar=.30, carnero=.12).get(base, .10 if id in ('uapiti', 'ciervo_rojo', 'alce', 'reno', 'toro_angus') else -.02); enf = -.02 if id in ('panda', 'osezno') else enf
    ojo(m, None, None, None, R * (1.25 if id in ('osezno', 'cervatillo', 'ternero', 'panda') else 1), dibujo_ojo(a, b, parpado=.10, enfado=.28 if base == 'leona' and id != 'cachorro_leon' else enf, redondo=not raja, pupila=(.10, .46) if raja else (.36, .22) if rana else (.42, .16) if base == 'carnero' else (.30, .36)), hh, ['globo' if base == 'leona' else 'cuerpo'], 1.0, .03 if base == 'leona' else .70 if id in ('oveja', 'oveja_negra', 'carnero') else .48 if base == 'carnero' else .30 if base in ('chital', 'ganso', 'cocodrilo', 'vaca') else .14, lados)
    m.mallas = [x for x in m.mallas if x['nombre'] != 'globo']
    if base == 'ganso':      # las puntas de las alas son laminas: a doble cara, para que por debajo no asome la tinta
        for x in m.mallas:
            if x['mat']['nombre'] == 'cuerpo': x['mat'] = dict(x['mat'], doble=True)
    if gorro:      # debajo de la lana postiza la piel tiene huecos: a doble cara, para que no asome la tinta del otro lado
        for x in m.mallas:
            if x['mat']['nombre'] == 'cuerpo': x['mat'] = dict(x['mat'], doble=True)
        for x in gorro: x['mat'] = dict(x['mat'], nombre='gorro')
        linea(m, .0021 * tam, ['gorro'])
    if id in ('pato', 'pata'):      # plumaje de colores vivos: se toma del realista, alisado y en pocos tonos
        from PIL import ImageEnhance, ImageFilter
        b = glb.leer(SAL / f'{id}.glb').mallas[0]['mat']['base'].convert('RGB').filter(ImageFilter.MedianFilter(11)); b = ImageEnhance.Color(ImageEnhance.Brightness(b).enhance(1.28)).enhance(1.35).quantize(11, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE).convert('RGB').filter(ImageFilter.ModeFilter(9))
        if id == 'pato': q = np.asarray(b, float) / 255; r_, g_, b_ = np.moveaxis(q, -1, 0); q = q.copy(); q[(q.max(-1) < .5) & (g_ > r_ + .06) & (b_ > r_)] = (.04, .36, .19); q[(g_ > .55) & (b_ < .4)] = (.98, .80, .16); b = Image.fromarray((q * 255).astype(np.uint8))
        for x in m.mallas:
            if x['mat']['nombre'] == 'cuerpo': x['mat'] = dict(x['mat'], base=b)
    for x in m.mallas:
        if x['mat']['nombre'] in PELOS: im = np.ones((*x['mat']['base'].size[::-1], 4)); a_ = np.asarray(x['mat']['base'].convert('RGBA'), float) / 255; im[..., :3] = np.where(a_[..., :3] > .80, 1, .86); im[..., 3] = a_[..., 3] > .42; x['mat'] = material('mechones', Image.fromarray((im * 255).astype(np.uint8)), alfa='MASK', doble=True)
    fino = None
    if base == 'gallina':      # sin tinta en las laminas
        x = m.mallas[0]; a_ = np.asarray(x['mat']['base'].split()[3], float) / 255; q = np.minimum((x['uv'] % 1.00001)[x['f']].mean(1) * a_.shape[::-1], np.array(a_.shape[::-1]) - 1).astype(int); from scipy.ndimage import uniform_filter; lam = uniform_filter(a_, 41)[q[:, 1], q[:, 0]] < .985; T_ = cKDTree(x['v'][np.unique(x['f'][lam])]); fino = lambda v, n: T_.query(v)[0] < 1e-6
    linea(m, .0021 * tam * dict(rana=1.25, rata=1.25, ganso=.75, gallina=1.2).get(base, 1), ['cuerpo'], quitar=fino); return m, None


def especies():
    import aves, peces
    return {**{i: ave for i in ('aguila', *aves.fichas())}, **{i: pez for i in ('atun', *peces.fichas())}, **{i: lobo for i in PELAJE}, **{i: terrestre for i in terrestres()}}


def trozos(x):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    a = soldados(x['v']); f = x['f']; n = len(a); i = np.r_[f[:, 0], f[:, 1], np.arange(n)]; j = np.r_[f[:, 1], f[:, 2], a + n]; return connected_components(coo_matrix((np.ones(len(i)), (i, j)), (2 * n, 2 * n)), False)[0], connected_components(coo_matrix((np.ones(len(i)), (i, j)), (2 * n, 2 * n)), False)[1][:n]


def terrestres():
    from variantes import V
    from nuevos import ESP
    return [*BASE, *(i for i, v in V.items() if v[0] in BASE), *(i for i in ESP if i not in BASE)]


def hacer(id):
    from fijar_ojos import fijar, mismo_ritmo
    import json
    cat = {x['id']: x for x in json.loads((SAL / 'catalogo.json').read_text())}
    try: m, ini = especies()[id](id)
    except Exception as e: import traceback; return f"ERROR {id}: {traceback.format_exc()[-700:]}"
    ini = cat[id]['clips'][-1]; m.clips = {c: m.clips[c] for c in cat[id]['clips']}; (SAL / 'anime').mkdir(exist_ok=True); r = SAL / 'anime' / f'{id}.glb'; tierra = 'credito' in cat[id]; glb.guardar(m, r, dict(credito=cat[id]['credito']) if tierra else None, 2048 if especies()[id] is lobo else 1024, ini, 2 if tierra else 1); fijar(r); mismo_ritmo(r, SAL / f'{id}.glb'); return f"{id}: {sum(len(x['f']) for x in m.mallas)} triangulos, {r.stat().st_size / 1e6:.1f} MB"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(2) as ex:
        for t in ex.map(hacer, sys.argv[1:] or list(especies())): print(t, flush=True)
