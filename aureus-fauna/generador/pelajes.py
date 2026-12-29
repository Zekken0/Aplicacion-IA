"""Colores, melenas y crias de los animales de nuevos.py."""
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import glb, traspaso as t
from variantes import pintar, mezcla, grano, ruido

def h(c): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def sm(a, b, x): q = np.clip((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q)
def lin(x): return np.where(x <= .04045, x / 12.92, ((np.maximum(x, 0) + .055) / 1.055) ** 2.4)
def A3_(*c): return np.array(c, float)
def lum(C): return C @ [.3, .59, .11]
def reposo(m): return m.clips['reposo'][0]
def sitio(m, G, n): return G[t.indices(m, dict(a=n))['a'], :3, 3]


def mechones_tex(azar, n=1):
    """Una tira de pelo: hebras finas que se abren hacia la punta, con alfa."""
    L, A = 512, 256; a = np.zeros((L, A)); v = np.ones((L, A)); y = np.linspace(0, 1, L)
    for _ in range(210):
        x0 = azar.uniform(.05, .95); fin = np.clip(1 - .30 * abs(x0 - .5) * 2 * azar.uniform(.3, 1.2) - azar.uniform(0, .34), .3, 1); x = (x0 + (x0 - .5) * -.28 * y ** 1.6 + .02 * np.sin(y * azar.uniform(4, 9) + azar.uniform(0, 6))) * A; g = azar.uniform(1.4, 3.6) * (1 - (y / fin) ** 3).clip(0) ; k = azar.uniform(.72, 1.22); d = np.abs(np.arange(A)[None] - x[:, None]); q = np.clip(g[:, None] - d + .5, 0, 1) * (y[:, None] < fin); a = np.maximum(a, q); v = np.where(q > .3, k * (1 - .25 * np.clip(d / np.maximum(g[:, None], .5), 0, 1)), v)
    v = np.clip(v, 0, 1.2) / 1.2; return Image.fromarray((np.dstack([v, v, v, a]) * 255).astype(np.uint8), 'RGBA')


def pelo(m, raiz, dire, largo, ancho, col, normal=None, cae=.5, seg=4, nombre='melena', tex=None, piel_=.016, raiz_=(.62, .5), suave=0):
    """Mechones: tiras curvas que nacen en `raiz`, salen hacia `dire` y caen. Los pesos, los de la piel mas cercana (en la postura de reposo)."""
    G = reposo(m); azar = np.random.default_rng(5); K = G @ np.linalg.inv(m.G0); V = np.concatenate([m.piel(G, x) for x in m.mallas]); J = np.concatenate([x['j'] for x in m.mallas]); W = np.concatenate([x['w'] for x in m.mallas]); T = cKDTree(V); N = len(raiz); dire = t.uni(dire); normal = dire if normal is None else t.uni(normal); u = np.linspace(0, 1, seg + 1)
    lado = t.uni(np.cross(dire, normal) + azar.normal(0, .15, (N, 3)) + 1e-6); mal = np.linalg.norm(np.cross(dire, normal), axis=1) < .2; lado[mal] = t.uni(np.cross(dire[mal], [0, 1, .01])); v, uv, c, f, n, rr = [], [], [], [], [], []
    for i in range(N):
        d = dire[i].copy(); p = raiz[i].copy(); o = len(v) * 1
        for k, s in enumerate(u):
            w = ancho[i] * (.55 + .75 * np.sin(np.pi * min(s * .8 + .12, 1))) * (1 if s < 1 else .5)
            for e in (-1, 1): v.append(p + lado[i] * w * e / 2); uv.append(((e + 1) / 2, .01 + .98 * s)); c.append(col[i] * (raiz_[0] + raiz_[1] * s)); n.append(normal[i] * .8 + np.array([0, .3, 0])); rr.append(i)
            d = t.uni(d + np.array([0, -cae / seg, 0])); p = p + d * largo[i] / seg
        for k in range(seg): a = o + 2 * k; f += [(a, a + 1, a + 3), (a, a + 3, a + 2)]
    v = np.array(v)      # ningun mechon se mete en el cuerpo
    NV = np.concatenate([t.uni(np.einsum('nab,nb->na', np.einsum('njab,nj->nab', K[x['j']], x['w'])[:, :3, :3], x['n'])) for x in m.mallas]); alza = np.tile(np.repeat(np.linspace(.2, 1, seg + 1), 2), N) * piel_
    for _ in range(4): ds, q = T.query(v, 6); wq = 1 / (ds + 1e-3) ** 2; wq /= wq.sum(1, keepdims=True); s0 = (V[q] * wq[..., None]).sum(1); nq = t.uni((NV[q] * wq[..., None]).sum(1)); hh = ((v - s0) * nq).sum(1); v = v + nq * np.where((hh < alza) & (ds[:, 0] < .16), alza - hh, 0)[:, None]
    q = v.reshape(N, seg + 1, 2, 3); [q.__setitem__((slice(None), slice(1, -1)), q[:, 1:-1] * .4 + .3 * (q[:, :-2] + q[:, 2:])) for _ in range(suave)]
    _, q = T.query(raiz); rr = np.array(rr); j, w = J[q][rr], W[q][rr]; inv = np.linalg.inv(np.einsum('nkab,nk->nab', K[j], w)); v = np.einsum('nab,nb->na', inv, np.c_[v, np.ones(len(v))])[:, :3]; nn = t.uni(np.einsum('nab,nb->na', inv[:, :3, :3], np.array(n)))
    m.mallas.append(dict(nombre=nombre, v=v, n=nn, uv=np.array(uv), j=j, w=w, f=np.array(f), c=np.c_[lin(np.clip(np.array(c) * 1.2, 0, 1)), np.ones(len(v))], mat=dict(nombre=nombre, base=tex or mechones_tex(azar), normal=None, mr=None, emi=None, color=[1, 1, 1, 1], rug=.95, met=0, alfa='MASK', corte=.42, doble=True)))


def superficie(m, n, azar):
    """n puntos de la piel, en reposo, con su normal y sus pesos."""
    G = reposo(m); P, Q, W = [], [], []
    for x in m.mallas:
        v = m.piel(G, x); f = x['f']; e = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); a = np.linalg.norm(e, axis=1); k = azar.choice(len(f), n, p=a / a.sum()); b = azar.dirichlet((1, 1, 1), n); P.append((v[f[k]] * b[..., None]).sum(1)); Q.append(t.uni(e[k])); w = np.zeros((n, len(m.nombres))); [np.add.at(w, (np.arange(n), x['j'][f[k, 0], q]), x['w'][f[k, 0], q]) for q in range(4)]; W.append(w)
    return np.concatenate(P), np.concatenate(Q), np.concatenate(W)


def melena_tex(azar):
    """Mechon de melena: muchas hebras finas y juntas, con ondas suaves, que se abren solo en la punta."""
    L, A = 512, 128; a = np.zeros((L, A)); v = np.full((L, A), .8); y = np.linspace(0, 1, L)
    for _ in range(170):
        x0 = azar.uniform(.02, .98); c = x0 - .5; fin = np.clip(1 - .22 * abs(2 * c) ** 2 - .55 * azar.uniform(0, 1) ** 1.6, .35, 1); x = (.5 + c * (1.0 - .10 * y ** 2) + .018 * np.sin(y * 5 + 1) * y + .012 * np.sin(y * azar.uniform(5, 9) + azar.uniform(0, 6))) * A; g = azar.uniform(1.6, 3.4) * (1 - (y / fin) ** 4).clip(0); k = azar.uniform(.62, 1.15); d = np.abs(np.arange(A)[None] - x[:, None]); q = (d < g[:, None]) & (y[:, None] < fin); a = np.maximum(a, np.clip(g[:, None] - d + .5, 0, 1) * (y[:, None] < fin)); v = np.where(q, k * (1 - .22 * d / np.maximum(g[:, None], .5)), v)
    a[-14:] = 0; a[:, :2] = 0; a[:, -2:] = 0; v = np.clip(v, 0, 1.15) / 1.15; return Image.fromarray((np.dstack([v, v, v, a]) * 255).astype(np.uint8), 'RGBA')


ORO, CANELA, OSCURO, NEGRO = '#c08a48', '#8a5429', '#553320', '#3a2317'
def melena(m):
    """La melena del leon: corona dorada alrededor de toda la cara (frente, mejillas y barbilla), cresta oscura en la nuca,
    cuello canela y pecho oscuro. Se ciñe al cuello: el hombro y la pata quedan libres."""
    azar = np.random.default_rng(11); G = reposo(m); P, N, W = superficie(m, 16000, azar); H, B = sitio(m, G, 'Cabeca'), sitio(m, G, 'Coluna4'); hb = np.mean([sitio(m, G, 'Braco.' + k) for k in 'LR'], 0); oj = [sitio(m, G, 'Orelha.' + k) for k in 'LR']; I = t.indices(m, dict(o=['Orelha.L', 'Orelha.R'], c='Cabeca', x=['Antebraco.L', 'Antebraco.R']))
    x, y, zz = np.abs(P[:, 0] - H[0]), P[:, 1], P[:, 2]; cara = H[2] + .055 + .10 * sm(H[1] + .06, H[1] - .10, y) - .02 * sm(H[1] + .10, H[1] + .18, y)      # hasta donde llega por delante
    atras = np.interp(y, [hb[1] - .22, hb[1] - .02, hb[1] + .12, B[1] + .04], [hb[2] - .02, hb[2] + .02, hb[2] - .10, B[2] + .02]); pecho = np.interp(y, [hb[1] - .24, hb[1] - .05, hb[1] + .02], [.05, .13, .30]); oreja = np.minimum(*[np.linalg.norm(P - o, axis=1) for o in oj])
    ok = (zz < cara) & (zz > atras) & (x < pecho) & (y > hb[1] - .22) & (W[:, I['o']].sum(1) < .15) & (W[:, I['x']].sum(1) < .3); P, N, zz, y, cara, atras, oreja = (q[ok] for q in (P, N, zz, y, cara, atras, oreja))
    k = []; T = cKDTree(P); libre = np.ones(len(P), bool); filo = cara - zz      # mas espeso junto a la cara
    for i in np.argsort(filo + azar.uniform(0, .5, len(P))):
        if libre[i]: k.append(i); libre[T.query_ball_point(P[i], .021 if filo[i] < .07 else .030)] = False
    P, N, y, filo, oreja, zz = P[k], N[k], y[k], filo[k], oreja[k], zz[k]; n = len(P); eje = np.array([H[0], H[1] - .02]); ra = np.c_[P[:, :2] - eje, np.zeros(n)]; ra = t.uni(ra); arriba = sm(.25, .85, ra[:, 1]); abajo = sm(-.25, -.85, ra[:, 1]); co = sm(.13, .035, filo); nuca = sm(H[2] - .02, H[2] - .22, zz) * sm(.15, .7, N[:, 1])
    d_co = ra * 1.0 + np.c_[np.zeros(n), -.12 * (1 - arriba), -.50 - .75 * arriba + .18 * abajo]; d_cu = N * .42 + np.c_[np.zeros(n), -.75 + .75 * sm(.3, .9, N[:, 1]), np.full(n, -.55)] + np.outer(abajo, [0, -.35, .30]); d = d_co * co[:, None] + d_cu * (1 - co[:, None]); d += azar.normal(0, .11, d.shape)
    bajo = sm(hb[1] + .10, hb[1] - .10, y); L = (.175 + .035 * abajo - .01 * arriba) * co + (.185 + .06 * bajo - .05 * nuca) * (1 - co); L *= azar.uniform(.82, 1.18, n) * np.interp(oreja, [.03, .10], [.55, 1])
    o1 = sm(.03, .15, filo); o2 = np.clip(sm(.14, .30, filo) * .75 + bajo * .9 + nuca * .9, 0, 1); c = mezcla(mezcla(np.broadcast_to(h(ORO), (n, 3)), h(CANELA), o1), h(OSCURO), o2); c = mezcla(c, h(NEGRO), np.clip(bajo * .55 + nuca * .6, 0, 1)); c = c * azar.uniform(.90, 1.10, (n, 1)); tex = melena_tex(azar)
    vol = t.uni(P - np.array([H[0], H[1] - .10, H[2] - .16])); pelo(m, P - N * .004, d, L, np.full(n, .066), c, t.uni(vol + .35 * N), cae=.60, tex=tex, piel_=.030, raiz_=(.80, .22), suave=3, seg=5)
    # el borlon de la cola
    K = [sitio(m, G, f'Rabo{k}') for k in (8, 9, 10)]; e = t.uni(K[2] - K[1]); n = 46; u = azar.uniform(-.6, 1.6, n)[:, None]; r = t.uni(np.cross(azar.normal(0, 1, (n, 3)), e)); pelo(m, K[2] + e * .035 * u + r * .012, e + r * .40, azar.uniform(.085, .13, n), np.full(n, .035), np.tile(h(NEGRO), (n, 1)) * azar.uniform(.9, 1.5, (n, 1)), r, cae=.25, tex=tex, seg=3, piel_=.004)


def crines(m, col='#4a2412', cue=('neck.001', 'neck.002', 'neck.003', 'neck.004'), cab='head', largo=.25):
    azar = np.random.default_rng(3); G = reposo(m); V = np.concatenate([m.piel(G, x) for x in m.mallas]); a, b = sitio(m, G, cue[0]), sitio(m, G, cab); zs = np.linspace(a[2] - .12, b[2] + .05, 46); P = []
    for z in zs: q = V[(np.abs(V[:, 2] - z) < .035) & (np.abs(V[:, 0]) < .05)]; P.append([0, q[:, 1].max() if len(q) else np.nan, z])
    P = np.array(P); P = P[~np.isnan(P[:, 1])]; P[:, 1] = np.convolve(np.pad(P[:, 1], 2, 'edge'), np.ones(5) / 5, 'valid'); R = np.repeat(P, 3, 0) + azar.normal(0, .004, (len(P) * 3, 3)); s = np.tile([1, 1, -.35], len(P)); d = np.c_[s * 1.0, np.full(len(s), .55), azar.normal(-.15, .12, len(s))]; pelo(m, R - [0, .006, 0], d, largo * azar.uniform(.75, 1.1, len(s)) * np.interp(np.linspace(0, 1, len(s)), [0, .2, .85, 1], [.5, 1, 1, .7]), np.full(len(s), .06), np.tile(h(col), (len(s), 1)) * azar.uniform(.75, 1.25, (len(s), 1)), np.tile([1, .3, 0], (len(s), 1)) * np.sign(s)[:, None], cae=1.75, seg=5, nombre='crin')
    f = P[-1] + azar.normal(0, .010, (12, 3)); pelo(m, f, np.c_[azar.normal(0, .3, 12), np.full(12, .1), np.full(12, 1.)], np.full(12, .20), np.full(12, .05), np.tile(h(col), (12, 1)), np.tile([0, 1., .3], (12, 1)), cae=2.4, nombre='crin')

    K = [sitio(m, G, f'tail.00{k}') for k in range(1, 6)]; k = np.sort(azar.uniform(.3, 4, 60)); i = np.minimum(k.astype(int), 3); q = np.array(K)[i] + (np.array(K)[i + 1] - np.array(K)[i]) * (k - i)[:, None]; e = azar.normal(0, 1, (60, 3)) * [.035, .02, .035]; w = t.uni(np.array(K)[i + 1] - np.array(K)[i]); pelo(m, q + e, w + e * 6 + [0, -.2, 0], azar.uniform(.28, .42, 60), np.full(60, .07), np.tile(h(col), (60, 1)) * azar.uniform(.75, 1.25, (60, 1)), e / .035 + [0, 0, -.6], cae=1.0, nombre='crin')


def cria(m, cabeza, f, escala, patas=1.0):
    """Cabeza mas grande y cuerpo mas pequeno."""
    c = t.indices(m, dict(a=cabeza))['a']; D = [t.antepasado(m.padre, i, c) for i in range(len(m.nombres))]; o = m.G0[c, :3, 3].copy(); s = np.where(D, f, 1.)
    for x in m.mallas: e = (s[x['j']] * x['w']).sum(1)[:, None]; x['v'] = o + (x['v'] - o) * e
    L = {k: m.locales(G) for k, G in m.clips.items()}; L0 = m.locales(m.G0)
    for q in [L0, *L.values()]:
        for i in range(len(D)):
            if D[i] and i != c: q[..., i, :3, 3] *= f
    m.G0 = m.globales(L0); m.clips = {k: m.globales(q) for k, q in L.items()}; m.G0[:, :3, 3] *= escala; [x.__setitem__('v', x['v'] * escala) for x in m.mallas]; [G.__setitem__((Ellipsis, slice(0, 3), 3), G[..., :3, 3] * escala) for G in m.clips.values()]; return m


# ------------------------------------------------------------------ colores
def rayas_tigre(P, B, H):
    """Rayas que bajan del lomo por los costados, dobles y partidas; anillos en patas y cola."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; w = ruido(P, 3.5, 4) * .35 + ruido(P, 9, 6) * .10; a = z * 1.0 + .22 * (y - B[1]) + .07 * w; r = np.abs(np.sin(np.pi * a / .085 + 1.1 * w)); fino = .80 + .14 * sm(B[1] + .10, B[1] - .30, y) - .08 * ruido(P, 5, 8); s = sm(fino, fino + .10, r); pata = sm(B[1] - .33, B[1] - .40, y); rp = np.abs(np.sin(np.pi * y / .075 + 1.2 * w)); s = s * (1 - pata) + pata * sm(.84, .95, rp) * .85; corte = sm(-.25, .05, ruido(P, 4.2, 12)); return s * (1 - .75 * (1 - corte))


def pinta_felino(tipo, plano=False):
    def hacer(m):
        G = reposo(m); B, H = sitio(m, G, 'Coluna4'), sitio(m, G, 'Cabeca'); Q = sitio(m, G, 'Rabo10'); R1 = sitio(m, G, 'Rabo7'); oj = [sitio(m, G, 'Orelha.L'), sitio(m, G, 'Orelha.R')]
        def f(C, P, uv, mat):
            if mat != ('cuerpo' if plano else 'Leao'): return None
            P = np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1)
            L = lum(C); g = grano(C, 10, .84, 1.05); rojo = sm(.20, .32, C[..., 0] - C[..., 1]) * sm(.10, .20, C[..., 0] - C[..., 2]) * sm(H[2] + .10, H[2] + .16, P[..., 2]); x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; bajo = sm(B[1] - .06, B[1] - .30, y) * sm(.13, .05, x) * (z < B[2] + .25) * sm(B[1] - .46, B[1] - .36, y); hoc = sm(H[2] + .10, H[2] + .20, z) * sm(H[1] - .02, H[1] - .08, y); cola = sm(.16, .05, np.linalg.norm(P - Q, axis=-1)) * (z < Q[2] + .12); ore = np.minimum(np.linalg.norm(P - oj[0], axis=-1), np.linalg.norm(P - oj[1], axis=-1))
            if tipo in ('leon', 'leona'): base = mezcla(np.broadcast_to(h('#c79a5f'), C.shape), h('#a97c45'), sm(B[1] - .02, B[1] + .10, y)); base = mezcla(base, h('#e6d3ae'), np.maximum(bajo, hoc) * .9); base = mezcla(base, h('#24170f'), cola); zc = H[2] + .02 + .10 * sm(H[1] + .06, H[1] - .10, y); base = base if tipo != 'leon' else mezcla(mezcla(base, mezcla(np.broadcast_to(h(CANELA), C.shape), h(NEGRO), np.maximum(sm(H[2] - .06, H[2] - .20, z), sm(H[1] - .16, H[1] - .26, y))), sm(zc + .01, zc - .05, z) * sm(B[2] + .10, B[2] + .24, z) * sm(B[1] - .42, B[1] - .30, y) * .9), h('#e9dcc2'), sm(H[1] - .06, H[1] - .12, y) * sm(H[2] + .12, H[2] + .20, z) * .8)
            else:
                b, w_ = (h('#d67a22'), h('#f1e6d2')) if tipo == 'tigre' else (h('#efece4'), h('#fbfaf6')); base = mezcla(np.broadcast_to(b, C.shape), h('#b85f16') if tipo == 'tigre' else h('#dcd8cf'), sm(B[1] - .05, B[1] + .10, y)); pata = sm(B[1] - .28, B[1] - .45, y); base = mezcla(base, w_, np.clip(np.maximum(bajo, hoc) + .12 * pata + sm(.05, .10, x) * sm(H[1] + .01, H[1] - .07, y) * sm(H[2] - .10, H[2] + .02, z) * .9, 0, 1)); ra = rayas_tigre(P, B, H) * (1 - hoc); base = mezcla(base, h('#17110e') if tipo == 'tigre' else h('#4a4440'), (ra > .42) * 1. if plano else ra); an = np.abs(np.sin(np.pi * (z + y) / .09)); base = mezcla(base, h('#17110e') if tipo == 'tigre' else h('#4a4440'), sm(.75, .9, an) * sm(R1[2] + .32, R1[2] + .26, z) * (x < .06))
            if plano: return mezcla(base, C, np.clip(rojo, 0, 1))
            D = base * g; D = mezcla(D, C, np.clip(rojo + sm(.10, .03, L) * sm(H[2] + .02, H[2] + .06, z) * .8, 0, 1)); return D
        pintar(m, f, G, espejo=True); return m
    return hacer


def tinte(m, f, lado=1024): pintar(m, f, reposo(m), lado, espejo=False); return m
def pelaje(m, col, lo=.55, hi=1.45, ref=None, salva=None):
    """Mismo pelo con otro color. salva(C, P) -> donde se queda como estaba."""
    def f(C, P, uv, mat):
        if 'eye' in mat.lower() or 'whisk' in mat.lower(): return None
        L = lum(C); r = np.median(L[L > .05]) if ref is None else ref; c = col(C, P) if callable(col) else h(col); D = np.clip(c * np.clip(L / r, lo, hi)[..., None], 0, 1); return D if salva is None else mezcla(D, C, salva(C, P))
    return tinte(m, f)
