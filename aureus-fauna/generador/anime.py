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


def ojo(m, o, n, arriba, R, dibujo, hueso, sobre, aspecto=1.0, sube=.03):
    """Pega el dibujo sobre la piel, siguiendo su curva. o: centro; n: hacia fuera (lado izquierdo; el derecho sale por simetria)."""
    P, N = [], []
    for x in m.mallas:
        if x['mat']['nombre'] in sobre: f = x['f']; q = x['v'][f]; P += [q.mean(1), q.reshape(-1, 3), (q + np.roll(q, 1, 1)).reshape(-1, 3) / 2]; a = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); a *= np.sign((a * x['n'][f[:, 0]]).sum(1, keepdims=True)); a = uni(a); N += [a, np.repeat(a, 3, 0), np.repeat(a, 3, 0)]
    P, N = np.concatenate(P), np.concatenate(N); mat = material('ojo', dibujo, alfa='MASK', plano=True)
    for L in (1, -1):
        e = np.array([L, 1, 1.]); oo, nn, up = np.array(o) * e, uni(np.array(n) * e), np.array(arriba, float); up = uni(up - nn * (up @ nn)); t = np.cross(up, nn) * 1.; t = t if t[2] > 0 else -t; k = 17; a, b = np.meshgrid(np.linspace(-1, 1, k), np.linspace(1, -1, k), indexing='xy'); A, Bb = a.ravel() * R * aspecto, b.ravel() * R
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


PELAJE = dict(lobo_gris=("#66646b", "#4b494f", "#efede6", "#d9c24a", "#f0e08a"))      # manto, manto oscuro, claro, iris, iris claro


def lobo(id):
    """Lobo de serie: proporciones reales, manto oscuro, mascara y patas claras, pelo en picos cortos."""
    from comun import interp
    from variantes import bola, deformar, pintar, posiciones
    m = glb.leer(SAL / f'{id}.glb', 'todos'); H = m.clips['reposo'][0]; m.mallas = [x for x in m.mallas if x['mat']['nombre'] not in ('Wolf_Fur', 'Wolf_Eye')]; g, o, b, ir, ic = PELAJE[id]; G, O, B = color(g), color(o), color(b); N = color("#242126"); BR = .0014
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
        if mat == 'Wolf_Head':
            zh = .014 * pico(y + .5 * z, .026); T = np.broadcast_to(G, P.shape)
            mej = 1 - corte(np.interp(z, [.30, .40, .47, .52, .60, .70], [.775, .815, .850, .862, .858, .85]) + zh * (z < .52), y, BR); hoc = corte(.0215 + .10 * sm(.60, .52, z), x, BR) * corte(.545, z, BR) * (1 - corte(.888, y, BR)); T = mezcla(T, B, np.maximum(mej, hoc))
            franja = (1 - corte(np.interp(z, [.50, .56, .62, .69], [.060, .024, .017, .012]), x, BR)) * corte(.53, z, BR) * corte(.10, NC[..., 1], .03) * (y > .80); T = mezcla(T, G, franja)
            ceja = bola(np.stack([x, y, z], -1), (.052, .910, .552), (.023, .034, .044), .04) * corte(.026, x, BR); T = mezcla(T, B, ceja)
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
    ns, na = 34, 25; s = np.linspace(0, 1, ns); eje = interp(s, np.linspace(0, 1, len(E)), E); T = uni(np.gradient(eje, axis=0)); r = np.interp(s, [0, .12, .35, .60, .80, .92, 1], [.030, .046, .068, .076, .060, .032, .001]); a = np.linspace(0, 2 * np.pi, na); X = np.array([1., 0, 0]); U = uni(np.cross(T, X)); v = (eje[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * X * .9 + np.sin(a)[None, :, None] * U[:, None])).reshape(-1, 3); fc = rejilla(ns, na); n = normales(v, fc)
    if ((v - np.repeat(eje, na, 0)) * n).sum() < 0: fc, n = fc[:, ::-1], -n
    q = np.clip(s * (len(E) - 1), 0, len(J) - 1); i0 = np.minimum(q.astype(int), len(J) - 2); fr = q - i0; jj = np.array(J); A = np.repeat(np.c_[jj[i0], jj[i0 + 1], 0 * i0, 0 * i0], na, 0); Pw = np.repeat(np.c_[1 - fr, fr, 0 * fr, 0 * fr], na, 0); tx = np.linspace(0, 1, 512)[None].repeat(512, 0); ty = np.linspace(0, 1, 512)[:, None].repeat(512, 1); abajo = np.sin(ty * 2 * np.pi) * (1 if U[ns // 2, 1] + U[ns // 2, 2] > 0 else -1)
    im = mezcla(np.broadcast_to(G, (512, 512, 3)), B, corte(.55 + .25 * pico(tx, .07), -abajo, .02) * corte(.12, tx)); im = mezcla(im, O, corte(.80 - .06 * pico(ty, 1 / 9), tx, .004)); cola = dict(nombre='cola', v=v, n=n, uv=np.stack([np.repeat(s, na), np.tile(np.linspace(0, 1, na), ns)], 1), j=A, w=Pw, f=fc, mat=material('cola', Image.fromarray((im * 255).astype(np.uint8)))); m.mallas.append(cola); tex[id_(cola)] = (im * 255).astype(np.uint8)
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
    linea(m, .0034, ['cabeza', 'cuerpo', 'cola', 'mechones'], gr, lambda v, n: (n == 'cuerpo') & (v[:, 2] > .33) & (v[:, 1] > .78)); return m, 'caminar'


# ---------------------------------------------------------------- piezas generadas
def pasar(partes, esq, clips, fps):
    with tempfile.TemporaryDirectory() as t: r = Path(t) / 'x.glb'; guardar_glb(r, partes, esq, clips, fps); return glb.leer(r, 'todos')


def pez(id):
    import peces
    s0 = peces.fichas()[id](); K = {k: s0.__dict__[k] for k in inspect.signature(peces.Pez.__init__).parameters if k != 's'}; K['hz'] = s0.hz * .8; pinta = K['pinta']; lar = lambda d, k: d and dict(d, l=[a * k for a in d['l']])
    ox, oy, _ = K['ojo']; Ro = .036; K.update(alto=K['alto'] * 1.16, an=.80, esc=0, amp=1.15, medianas=[dict(a, h=[b * 1.55 for b in a['h']], sw=a.get('sw', .03) + .05) for a in K['medianas']], caudal=dict(K['caudal'], h=K['caudal']['h'] * 1.55, xi=1.0, xn=K['caudal']['xn'] - .01), pect=lar(K['pect'], 1.45), pelv=lar(K['pelv'], 1.5), ojo=(ox + .022, oy + .006, .02))

    class P(peces.Pez):
        def tex_cuerpo(s, H=768, W=1536):
            x = np.linspace(0, s.xe, W)[None].repeat(H, 0); a = np.linspace(0, 2 * np.pi, H)[:, None].repeat(W, 1); v = np.cos(a); y = (s.sup(x) - s.inf(x)) / 2 + (s.sup(x) + s.inf(x)) / 2 * v; am = np.minimum(a, 2 * np.pi - a); c = pinta(x, v, y, np.full_like(x, .5))
            pal = np.array([color(q) for q in ("#fffaf0", "#ff5426", "#262033")]); ref = np.array([color(q) for q in ("#f6f1e8", "#e2491d", "#1b1a1c")]); c = pal[((c[..., None, :] - ref) ** 2).sum(-1).argmin(-1)]; c = np.stack([np.asarray(Image.fromarray((c[..., k] * 255).astype(np.uint8)).resize((W * 2, H * 2), Image.BICUBIC).resize((W, H), Image.LANCZOS)) / 255 for k in range(3)], -1); t = color(TINTA); eo = np.hypot(x - s.ojo[0], y - s.ojo[1]) < Ro * 1.5; c = mezcla(c, color('#ff5426'), eo * (c.sum(-1) < 1.) )
            sar = am * s.alto * .5; p = .050; fi = np.floor(sar / p * 2); u = (x / p + .5 * (fi % 2)) % 1; w = (sar / p * 2) % 1; d = np.hypot(u - .1, (w - .5) * .9); donde = corte(s.branq + .10, x + .02 * np.sin(sar * 60), .004) * (x < .66) * (v > -.35) * (v < .72); c = c * (1 - .20 * donde * (np.abs(d - .60) < .055))[..., None]
            zona = sm(.65, .85, am) * (1 - sm(2.3, 2.6, am)); g = np.abs(x - (s.branq + .012 - .035 * (am - 1.6) ** 2)); c = mezcla(c, t, zona * (1 - sm(.0016, .0032, g))); bl, by, bp = s.boca; bl *= 1.5; c = mezcla(c, t, (1 - sm(.0022, .0040, np.abs(y - by - bp * x + .10 * x * x * 6))) * (x < bl))
            return c

    s = P(**K); viejo = peces.ojo_pez; peces.ojo_pez = lambda *a, **k: None
    try: pa = s.partes()
    finally: peces.ojo_pez = viejo
    h = 256; r = (np.linspace(0, 2, h, endpoint=False) % 1)[:, None].repeat(h, 1); u = np.linspace(0, 8, h, endpoint=False)[None].repeat(h, 0) % 1; pa['aletas'][1]['tex'] = mezcla(np.broadcast_to(color('#fff6ec'), (h, h, 3)), color('#ff7a48'), corte(.58 + .10 * pico(u, 1), r, .012)) * np.where((np.abs(u - .5) < .07) & (r > .18) & (r < .88), .84, 1.)[..., None]
    for i, c in enumerate(pa['aletas'][0].col): pa['aletas'][0].col[i] = np.ones(c.shape)
    m = pasar(pa, s.esq, s.clips(), s.FPS)
    ribete(m, .0048 * s.L, ['aletas'])
    for x in m.mallas:
        if x['mat']['nombre'] == 'aletas':       # puntas naranjas, como un pincel
            n = len(x['v']); x['n'] = np.tile(uni(x['n'] * .25 + (0, 1, .3)), (2, 1)); x['f'] = np.r_[x['f'], x['f'][:, ::-1] + n]; x['mat']['doble'] = False; x.update({k: np.tile(x[k], (2, 1)) for k in ('v', 'uv', 'j', 'w', 'c')})
    x, y, _ = s.ojo; q = s.p(x, y, s.costado(x, y)); e = .02; dx, dy = [(s.costado(x + a * e, y + b * e) - s.costado(x - a * e, y - b * e)) / (2 * e) for a, b in ((1, 0), (0, 1))]
    ojo(m, q, (1, -dy, dx), (0, 1, 0), Ro * s.L * 1.12, dibujo_ojo("#2a9bd6", "#8fe9ff", parpado=.10, redondo=True, enfado=-.05), 0, ['cuerpo']); linea(m, .0050 * s.L, ['cuerpo', 'detalle']); return m, 'nadar'


def ave(id):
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
    ojo(m, q, (1, .06, .34), (0, 1, 0), .041, dibujo_ojo("#ff9d1e", "#ffe27a", enfado=.55, parpado=.20, pupila=(.17, .22)), 2, ['cuerpo'], 1.10); linea(m, .0042, ['cuerpo', 'mechones', 'detalle', 'brazo'], None); ribete(m, .0045, ['plumas']); return m, 'planear'


F = dict(lobo_gris=lobo, koi=pez, aguila=ave)


def hacer(id):
    m, ini = F[id](id); (SAL / 'anime').mkdir(exist_ok=True); r = SAL / 'anime' / f'{id}.glb'; glb.guardar(m, r, None, 2048 if id == 'lobo_gris' else 1024, ini, 2 if id == 'lobo_gris' else 1); return f"{id}: {sum(len(x['f']) for x in m.mallas)} triangulos, {r.stat().st_size / 1e6:.1f} MB"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(3) as ex:
        for t in ex.map(hacer, sys.argv[1:] or list(F)): print(t, flush=True)
