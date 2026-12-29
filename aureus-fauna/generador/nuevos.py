"""Caballo, perro, gato, cerdo, felinos y elefante: modelos de Sketchfab (con permiso de uso y credito) con los
movimientos del uapiti o del lobo, traspasados a sus huesos con traspaso.py.

    python nuevos.py CARPETA_DE_ORIGINALES [ids]
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
import glb, traspaso as t
from importar import SAL, aligerar

X_Z = np.array([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1.]]); GIRO = np.diag([-1., 1, -1, 1])
def lr(d, t_, l=('L', 'R')): return {f'D{s}': [b.replace('#', x) for b in d] for s, x in zip('ID', l)} | {f'T{s}': [b.replace('#', x) for b in t_] for s, x in zip('ID', l)}
PROPIO = dict(col=['col1', 'col2', 'col3', 'col4'], cue=['cue1', 'cue2'], cab='cab', man='man', cola=['cola1', 'cola2', 'cola3'], ore=['ore_I', 'ore_D']) | {q: [f'{q}{k}' for k in '1234'] for q in t.PATAS}


def huesos(**p):
    """Esqueleto propio. Se dan las patas izquierdas; las derechas salen por simetria."""
    e = lambda x: [-x[0], x[1], x[2]]; H = {}; an = None
    for k in ('col1', 'col2', 'col3', 'col4', 'cue1', 'cue2', 'cab'): H[k] = (an, p[k]); an = k
    H['man'] = ('cab', p['man']); H['hocico'] = ('cab', p['hocico']); H['ore_I'] = ('cab', p['ore']); H['ore_D'] = ('cab', e(p['ore'])); an = 'col1'
    H['orp_I'] = ('ore_I', p['orp']); H['orp_D'] = ('ore_D', e(p['orp']))
    for k in ('cola1', 'cola2', 'cola3', 'cola4'): H[k] = (an, p[k]); an = k
    for q, pa in (('D', 'col4'), ('T', 'col1')):
        for s, f in (('I', list), ('D', e)):
            an = pa
            for k in '1234': H[q + s + k] = (an, f(p[q + k])); an = q + s + k
    return H


def caballo(o):
    m = glb.leer(f'{o}/caballo_17.glb', {}, X_Z); R = dict(col=[f'spine.00{k}' for k in range(1, 7)], cue=[f'neck.00{k}' for k in range(1, 5)], cab='head', cola=[f'tail.00{k}' for k in range(1, 6)], cla=['shoulder.L', 'shoulder.R']) | lr(['upper_arm.#', 'forearm.#', 'forefoot.#', 'f_toe.#'], ['thigh.#', 'lower_leg.#', 'hind_foot.#', 'r_toe.#'])
    return m, R, dict(neutro=True, alza=12, cuello=1.15, ritmo=dict(caminar=1.15, trotar=1.1, correr=1.35)), 'uapiti', 1.62


def perro(o):
    m = glb.leer(f'{o}/perro_5.glb', {}, X_Z)
    for x in m.mallas: aligerar(x, .42); x['mat'].update(mr=None, rug=.9)
    t.esqueleto(m, huesos(col1=(0, 14.5, -8.5), col2=(0, 14.6, -5), col3=(0, 14.3, -1), col4=(0, 14, 3.5), cue1=(0, 15, 7), cue2=(0, 17, 9.5), cab=(0, 19.5, 12), man=(0, 19, 14.5), hocico=(0, 19.6, 19), ore=(2.7, 22.2, 12.6), orp=(3.1, 18, 13), cola1=(0, 16, -9.5), cola2=(0, 18, -12), cola3=(0, 20.4, -14.6), cola4=(0, 21.7, -16),
        D1=(2.5, 12.5, 6), D2=(2.8, 8.5, 5), D3=(2.8, 3.2, 6), D4=(2.8, 1.0, 7), T1=(2.3, 13, -7.5), T2=(2.9, 8.5, -5.6), T3=(2.9, 4.2, -10.3), T4=(2.9, 1.0, -9.6)), 5)
    return m, PROPIO, dict(ritmo=dict(caminar=.8, trotar=.8, correr=.8)), 'lobo_gris', .56


def cerdo(o):
    m = glb.leer(f'{o}/cerdo_8.glb', {}); [x['mat'].update(mr=None, rug=.7) for x in m.mallas]
    t.esqueleto(m, huesos(col1=(0, .15, -.09), col2=(0, .155, -.05), col3=(0, .155, 0), col4=(0, .145, .05), cue1=(0, .135, .10), cue2=(0, .13, .13), cab=(0, .12, .165), man=(0, .078, .178), hocico=(0, .085, .23), ore=(.038, .14, .188), orp=(.06, .15, .20), cola1=(0, .17, -.11), cola2=(0, .171, -.13), cola3=(0, .171, -.148), cola4=(0, .171, -.163),
        D1=(.031, .11, .075), D2=(.032, .07, .062), D3=(.030, .035, .07), D4=(.030, .012, .078), T1=(.031, .12, -.075), T2=(.035, .08, -.060), T3=(.032, .045, -.095), T4=(.031, .014, -.092)), 4)
    return m, PROPIO, dict(cuello=.55, tronco=.7, ritmo=dict(caminar=.85, trotar=.8, correr=1.1)), 'uapiti', .88


def endereza_gato(m, ruta):
    """La piel viene torcida respecto a los huesos si se le aplica la postura del archivo. La malla guardada es recta y
    simetrica: se pone sobre el esqueleto con un giro de lado, una escala y un sitio, haciendo coincidir las juntas."""
    import json; b = open(ruta, 'rb').read(); n = int.from_bytes(b[12:16], 'little'); j = json.loads(b[20:20 + n]); B = b[28 + n:]; k = [i for i, x in enumerate(m.mallas) if x['mat']['nombre'] == 'SHD_frip'][0]; x = m.mallas[k]; mk = [q for q in j['nodes'] if 'mesh' in q][k]['mesh']; a = j['accessors'][j['meshes'][mk]['primitives'][0]['attributes']['POSITION']]; v = j['bufferViews'][a['bufferView']]
    P = -np.ndarray((a['count'], 3), '<f4', B, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or 12, 4)).astype(float); W = np.zeros((len(P), len(m.nombres))); [np.add.at(W, (np.arange(len(P)), x['j'][:, q]), x['w'][:, q]) for q in range(4)]; C, D = [], []
    for i, p in enumerate(m.padre):
        w = np.minimum(W[:, p], W[:, i]) if p >= 0 else np.zeros(1)
        if w.sum() > 1: C.append((P * w[:, None]).sum(0) / w.sum()); D.append(m.G0[i, :3, 3])
    C, D = np.array(C), np.array(D); c, d = C.mean(0), D.mean(0); H = (C - c).T @ (D - d); an = np.arctan2(H[2, 0] - H[0, 2], H[0, 0] + H[2, 2]); R = t.Rot.from_euler('y', an).as_matrix(); Q = (C - c) @ R.T; e = (Q * (D - d)).sum() / (Q ** 2).sum(); V = (P - c) @ R.T * e + d; suelo = min(m.G0[i, 1, 3] for i, q in enumerate(m.nombres) if '_end' in q and ('014' in q or '026' in q or '018' in q or '022' in q)); V[:, 1] += suelo - V[:, 1].min(); x['v'] = V * -100      # -100: la escala que gato() quita


def gato(o):
    m = t.crudo(f'{o}/gato_5.glb'); endereza_gato(m, f'{o}/gato_5.glb'); a = np.arctan2(628, 343); R = np.eye(4); R[:3, :3] = t.Rot.from_euler('y', -a).as_matrix()
    for x in m.mallas:      # cada pieza viene a su escala; la piel y los bigotes, ademas, del reves
        z = dict(SHD_eye=1, whiskers=-3.5).get(x['mat']['nombre'], -100); x['v'] = x['v'] / z @ R[:3, :3].T
        if z < 0: x['f'] = x['f'][:, ::-1]; x['n'] = -x['n']
        x['n'] = x['n'] @ R[:3, :3].T; f = x['f']; v = x['v'] - x['v'].mean(0); vol = np.einsum('ij,ij->', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]]))
        if vol < 0: x['f'] = f[:, ::-1]
        c = np.cross(x['v'][x['f'][:, 1]] - x['v'][x['f'][:, 0]], x['v'][x['f'][:, 2]] - x['v'][x['f'][:, 0]]); x['n'] = x['n'] * (1 if (c * x['n'][x['f'][:, 0]]).sum() > 0 else -1)
    m.G0 = R @ m.G0; b = lambda k: 'Bone' if k == 0 else f'Bone.{k:03d}'
    c = m.G0[:, 0, 3].copy(); cx = np.mean([m.G0[t.indices(m, dict(a=b(k)))['a'], 0, 3] for k in (0, 1, 2, 3)]); m.G0[:, 0, 3] -= cx; [x.__setitem__('v', x['v'] - [cx, 0, 0]) for x in m.mallas]
    # los huesos 017 y 021 parten el antebrazo por la mitad: no se doblan
    izq = m.G0[t.indices(m, dict(a=b(15)))['a'], 0, 3] > 0; d = ([b(15), b(16), b(18), 'Bone.018_end'], [b(19), b(20), b(22), 'Bone.022_end']); q = ([b(k) for k in range(11, 15)], [b(k) for k in range(23, 27)]); q = q if m.G0[t.indices(m, dict(a=b(11)))['a'], 0, 3] > 0 else q[::-1]; d = d if izq else d[::-1]
    return m, dict(col=[b(0), b(1), b(2)], cue=[b(3)], cab=b(4), cola=[b(k) for k in range(5, 11)], DI=d[0], DD=d[1], TI=q[0], TD=q[1]), dict(ritmo=dict(caminar=.7, trotar=.7, correr=.7)), 'lobo_gris', .30


def alisar(m):
    """Normales suaves, soldando los puntos que coinciden."""
    v = np.concatenate([x['v'] for x in m.mallas]); o = np.cumsum([0] + [len(x['v']) for x in m.mallas]); f = np.concatenate([x['f'] + a for x, a in zip(m.mallas, o)]); _, r = np.unique(np.round(v / np.ptp(v, 0).max() * 2e4), axis=0, return_inverse=True); r = r.ravel(); e = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); q = np.zeros((r.max() + 1, 3)); [np.add.at(q, r[f[:, k]], e) for k in range(3)]; n = t.uni(q[r]); [x.__setitem__('n', n[a:b]) for x, a, b in zip(m.mallas, o, o[1:])]


def ojos_gato(m):
    """Los ojos y los bigotes venian fuera de su sitio."""
    G = m.clips['reposo'][0]; piel = next(x for x in m.mallas if x['mat']['nombre'] == 'SHD_frip'); V = m.piel(G, piel); h = t.indices(m, dict(a='Bone.004'))['a']; inv = np.linalg.inv(G[h] @ np.linalg.inv(m.G0[h])); cx = G[h, 0, 3]
    for x in m.mallas:
        if x is piel: continue
        v = m.piel(G, x)
        if x['mat']['nombre'] == 'whiskers': v = (v - v.mean(0)) * .8 + [0, .229, .241]
        else:
            k = v[:, 0] > np.median(v[:, 0])
            for q, s in ((k, 1), (~k, -1)): c = (v[q].max(0) + v[q].min(0)) / 2; R = t.Rot.from_euler('y', 20 * s, degrees=True).as_matrix(); v[q] = (v[q] - c) * 1.04 @ R.T + [.0002 + .0148 * s, .2455, .2300]
        x['v'] = v @ inv[:3, :3].T + inv[:3, 3]; x['mat'].update(rug=.15 if x['mat']['nombre'] == 'SHD_eye' else .8)


def leona(o):
    C = np.eye(4); C[0, 3] = 22.5; m = glb.leer(f'{o}/leon_5.glb', {}, C)
    for x in m.mallas: aligerar(x, .5 if len(x['f']) < 2000 else .10); x['mat'].update(mr=None, rug=.85 if x['mat']['nombre'] == 'Leao' else .1, met=0)
    alisar(m)
    return m, dict(col=['Coluna1', 'Coluna2', 'Coluna3', 'Coluna4'], cue=['Pescoco1', 'Pescoco2', 'Pescoco3'], cab='Cabeca', man='Maxilar', cola=[f'Rabo{k}' for k in range(1, 11)], ore=['Orelha.L', 'Orelha.R'], cla=['Clavicula.L', 'Clavicula.R']) | lr(['Braco.#', 'Antebraco.#', 'Mao1.#', 'Mao2.#'], ['Femur.#', 'Canela.#', 'Metatarso.#', 'Pe.#']), dict(ritmo=dict(caminar=1.15, trotar=1.1, correr=1.05)), 'lobo_gris', 1.08


def girar(m, G, giros):
    """Suma giros a unos huesos. giros: {hueso: (eje, grados por fotograma)}; el eje, en el mundo y con el animal de pie."""
    I = t.indices(m, {k: k for k in giros}); L = m.locales(G)
    for k, (eje, a) in giros.items(): i = I[k]; R0 = m.G0[i, :3, :3]; L[:, i, :3, :3] = L[:, i, :3, :3] @ t.Rot.from_rotvec(np.radians(np.broadcast_to(a, len(G)))[:, None] * (R0.T @ np.array(eje, float))).as_matrix()
    return m.globales(L)


def elefante(o):
    m = glb.leer(f'{o}/elefante_2.glb', {'caminar': 'Take 01'}, GIRO); n = lambda *a: [x + '_Armature' for x in a]; I = t.indices(m, {k: k for k in n('Ruka.L', 'Ruka.R', 'Noga.L', 'Noga.R')})
    for x in m.mallas: x['mat'].update(mr=None, rug=.92, met=0)
    for k, q in zip(I, ('DI', 'DD', 'TI', 'TD')):      # un hueso mas en cada pie
        i = I[k]; g = np.eye(4); g[:3, 3] = m.G0[i, :3, 3] * [1, 0, 1] + [0, .22, .10]; m.nombres.append('pie_' + q); m.padre.append(i); K = m.clips['caminar'][:, i] @ np.linalg.inv(m.G0[i]) @ g; m.clips['caminar'] = np.concatenate([m.clips['caminar'], K[:, None]], 1); m.G0 = np.concatenate([m.G0, g[None]])
    lado = {'I': 'L', 'D': 'R'}; P = {f'D{q}': n(f'Plecho.{l}', f'Lokot.{l}', f'Ruka.{l}') + [f'pie_D{q}'] for q, l in lado.items()} | {f'T{q}': n(f'Bedro.{l}', f'Golen.{l}', f'Noga.{l}') + [f'pie_T{q}'] for q, l in lado.items()}
    return m, dict(col=n('Taz', 'Spine3', 'Spine2', 'Spine1'), cue=n('Sheya'), cab='Golova_Armature', man='Chelust_Armature', cola=n('Hvost1', 'Hvost2', 'Hvost3', 'Hvost4'), ore=n('Uho1.L', 'Uho1.R')) | P, dict(cuello=.35, tronco=.45, ritmo=dict(reposo=1.5, herido=1.3, morir=2.0, echarse=1.4, levantarse=1.4)), 'uapiti', 3.1


def trompa(m, propio):
    """La trompa y las orejas del elefante se mueven por su cuenta; come y bebe con ella, sin agachar la cabeza."""
    T = [f'Hobot{k}_Armature' for k in range(1, 6)]; ore = ('Uho1.L_Armature', 'Uho1.R_Armature'); C = m.clips; C['caminar'] = t.estira(propio, .62); C['correr'] = t.estira(propio, .27); [C.pop(k, None) for k in ('trotar', 'acechar', 'saltar', 'echarse', 'levantarse', 'descansar')]; C['pastar'] = np.concatenate([C['reposo'], C['reposo'][1:]]); base = C['pastar']; F = len(base); u = np.linspace(0, 1, F); s = lambda k, f=0: np.sin(2 * np.pi * (k * u + f)); from pajarillo import clave
    a = clave(u, (0, 0), (.12, 1), (.30, 1), (.42, 0), (.50, 0), (.62, 1), (.80, 1), (.92, 0), (1, 0)); b = clave(u, (0, 0), (.30, 0), (.41, 1), (.50, 1), (.58, 0), (.80, 0), (.90, 1), (.96, 1), (1, 0)); X = (1, 0, 0)      # a: abajo, a coger; b: enrollada, a la boca
    C['pastar'] = girar(m, base, {T[0]: (X, -8 * a - 30 * b), T[1]: (X, 6 * a + 5 * s(5) * a - 38 * b), T[2]: (X, 8 * a + 45 * b), T[3]: (X, -14 * a + 72 * b), T[4]: (X, -30 * a + 80 * b), ore[0]: ((0, 1, 0), 9 + 9 * s(6)), ore[1]: ((0, 1, 0), -9 - 9 * s(6))})
    for c in ('reposo', 'caminar', 'correr'):
        G = C[c]; v = np.linspace(0, 1, len(G)); q = lambda k, f=0: np.sin(2 * np.pi * (k * v + f)); w = 1 if c == 'reposo' else .5; C[c] = girar(m, G, {T[k]: ((0, .3, 1), w * (3 + 2.5 * k) * q(1, -.09 * k)) for k in range(5)} | {T[4]: (X, w * 14 * q(2))} | {ore[0]: ((0, 1, 0), 8 + 10 * q(2)), ore[1]: ((0, 1, 0), -8 - 10 * q(2))})


def conejo(o): return t.crudo(f'{o}/conejo_0.glb'), .26
def gallina(o): return t.crudo(f'{o}/gallina_0.glb'), .42


def montar(id, o):
    if id in ('conejo', 'gallina'):
        import conejo_gallina as cg; m, alto = globals()[id](o); m.clips = getattr(cg, id)(m); m.fps = cg.FPS; [x['mat'].update(mr=None, rug=.88) for x in m.mallas]; return medir(m, alto), None
    m, R, k, de, alto = globals()[id](o); u = glb.leer(SAL / f'{de}.glb', 'todos'); C, e = t.traspasar(m, R, u, t.UAPITI if de == 'uapiti' else t.LOBO, **k); m.fps = u.fps
    if de != 'uapiti': v = glb.leer(SAL / 'uapiti.glb', 'todos'); q = {c: x for c, x in k.items() if c not in ('ritmo', 'cuello')}; C.update(t.traspasar(m, R, v, t.UAPITI, {'herido': 'herido', 'morir': 'morir'}, ritmo=dict(herido=.7, morir=.85), **q)[0])
    propio = m.clips.get('caminar'); m.clips = C
    if id == 'elefante': trompa(m, propio)
    medir(m, alto)
    if id == 'gato': ojos_gato(m)
    if id in ('gato', 'leona'): import felinos; A = felinos.andares(m, R, **(dict(cola=11) if id == 'gato' else dict(cola=1.5, seg=(1.12, .70, .56), grande=True))); [C.pop(c) for c in A]; C.update(A)
    if id == 'leona': m.mallas = [x for x in m.mallas if x['mat']['nombre'] != 'Glass']      # la cornea tapaba los ojos pintados
    return m, u


def medir(m, alto):
    """A metros, y con los pies en el suelo."""
    C = m.clips; P = np.concatenate([m.piel(C['reposo'][0], x) for x in m.mallas]); z = alto / np.ptp(P[:, 1]); m.G0[:, :3, 3] *= z; [x.__setitem__('v', x['v'] * z) for x in m.mallas]; [G.__setitem__((Ellipsis, slice(0, 3), 3), G[..., :3, 3] * z) for G in C.values()]
    y = P[:, 1].min() * z; m.G0[:, 1, 3] -= y; [x.__setitem__('v', x['v'] - [0, y, 0]) for x in m.mallas]; [G.__setitem__((Ellipsis, 1, 3), G[..., 1, 3] - y) for G in C.values()]; return m


# ------------------------------------------------------------------ catalogo
CRED = dict(caballo='caballo_17', perro='perro_5', gato='gato_5', cerdo='cerdo_8', conejo='conejo_0', gallina='gallina_0', leona='leon_5', elefante='elefante_2')
NEG, GRIS = '#1d1a19', '#8b867e'
def F_(): import pelajes; return pelajes
def base(m): return m
def pastor(m):
    p = F_(); G = p.reposo(m); B, H = p.sitio(m, G, 'col4'), p.sitio(m, G, 'cab')
    def col(C, P): y, z = P[..., 1] + .02 * p.ruido(P, 9), P[..., 2]; s = p.sm(B[1] - .10, B[1] - .02, y) * p.sm(H[2] + .02, H[2] - .05, z); hoc = p.sm(H[2] + .05, H[2] + .12, z) * p.sm(H[1] + .03, H[1] - .02, y); return p.mezcla(np.broadcast_to(p.h('#a8703a'), C.shape), p.h('#231c18'), np.maximum(s, hoc))
    return p.pelaje(m, col)
def gallo(m):
    p = F_(); G = p.reposo(m); H = p.sitio(m, G, 'Head_M'); Q = p.sitio(m, G, 'Tail1_M'); K = np.linalg.inv(np.eye(4))
    for x in m.mallas:      # cresta y barbas mas grandes, cola mas larga y levantada
        v = x['v']; G0 = m.G0; I = t.indices(m, dict(h='Head_M', c=['Tail1_M', 'Tail2_M'])); wh = (x['w'] * (x['j'] == I['h'])).sum(1); wc = (x['w'] * np.isin(x['j'], I['c'])).sum(1); h0 = G0[I['h'], :3, 3]; c0 = G0[I['c'][0], :3, 3]; s = p.sm(h0[1] + .018, h0[1] + .035, v[:, 1]) * wh; b = p.sm(h0[1] - .004, h0[1] - .020, v[:, 1]) * wh * p.sm(h0[2], h0[2] + .015, v[:, 2]); v = h0 + (v - h0) * (1 + np.c_[0 * s, .75 * s + .6 * b, .30 * s]); d = v - c0; k = wc * p.sm(-.02, -.10, d[:, 2]); x['v'] = c0 + d * (1 + np.c_[.2 * k, .75 * k, .65 * k])
    def f(C, P, uv, mat):
        L = p.lum(C); rojo = p.sm(.18, .32, C[..., 0] - C[..., 1]) * p.sm(.16, .30, C[..., 0] - C[..., 2]); y, z = P[..., 1], P[..., 2]; g = np.clip(L / .33, .35, 1.6)[..., None]; cue = p.sm(H[1] - .14, H[1] - .07, y); col = p.sm(Q[2] + .02, Q[2] - .03, z); D = p.mezcla(np.broadcast_to(p.h('#7c2d12'), C.shape), p.h('#d9902a'), cue); D = p.mezcla(D, p.h('#1c2a24'), p.sm(Q[1] - .02, Q[1] - .08, y) * (1 - cue)); D = p.mezcla(D, p.h('#12372f'), col) * g; pata = p.sm(.115, .095, y); return p.mezcla(D, C, np.maximum(np.maximum(rojo, pata), p.sm(H[2] + .02, H[2] + .03, z) * cue))
    p.tinte(m, f); p.t.traspasar; [G_.__setitem__((Ellipsis, slice(0, 3), 3), G_[..., :3, 3] * 1.18) for G_ in m.clips.values()]; m.G0[:, :3, 3] *= 1.18; [x.__setitem__('v', x['v'] * 1.18) for x in m.mallas]; return m
def V(col, **k): return lambda m: F_().pelaje(m, col, **k)
def caballo_v(col, crin, **k):
    def f(m):
        p = F_(); (col and p.pelaje(m, col, **k)); p.crines(m, crin); return m
    return f
def gato_gris(m):
    p = F_(); return p.pelaje(m, lambda C, P: np.broadcast_to(p.h('#8d8478'), C.shape), .30, 1.6, salva=lambda C, P: p.sm(.13, .05, C[..., 0] - C[..., 2]))
def salva_ojo(C, P): return F_().sm(.10, .05, F_().lum(C))
def salva_rojo(C, P): p = F_(); return np.maximum(p.sm(.18, .32, C[..., 0] - C[..., 1]) * p.sm(.16, .30, C[..., 0] - C[..., 2]), p.sm(.115, .095, P[..., 1]))
def aclara(m): p = F_(); return p.tinte(m, lambda C, P, uv, mat: None if 'eye' in mat or 'tusk' in mat else np.clip(C ** .80 * p.A3_(1.18, 1.14, 1.10), 0, 1))
def cria_de(cab, f, e, antes=None): return lambda m: F_().cria(antes(m) if antes else m, cab, f, e)
def felino(q, mel=False, bebe=False):
    def f(m):
        p = F_(); p.pinta_felino(q)(m); mel and p.melena(p.cria(m, 'Cabeca', 1.13, 1.0)); return p.cria(m, 'Cabeca', 1.28, .42) if bebe else m
    return f
ESP = dict(
    caballo=('caballo', 'Caballo alazán', 'Equus caballus', caballo_v(None, '#5a2c14')), caballo_negro=('caballo', 'Caballo negro', 'Equus caballus', caballo_v('#2a2422', '#141112')), caballo_blanco=('caballo', 'Caballo blanco', 'Equus caballus', caballo_v('#e4dfd6', '#f1ede5', lo=.74, hi=1.12, salva=lambda C, P: F_().sm(.15, .07, F_().lum(C)) * F_().sm(1.36, 1.42, P[..., 2]))), potro=('caballo', 'Potro', 'Equus caballus', lambda m: F_().cria(caballo_v('#a8794a', '#5b3b22', salva=lambda C, P: F_().sm(.15, .07, F_().lum(C)) * F_().sm(1.36, 1.42, P[..., 2]))(m), 'neck.004', 1.18, .60)),
    perro=('perro', 'Labrador', 'Canis familiaris', base), perro_negro=('perro', 'Labrador negro', 'Canis familiaris', V('#2b2725')), perro_pastor=('perro', 'Perro pastor', 'Canis familiaris', pastor), cachorro=('perro', 'Cachorro de labrador', 'Canis familiaris', cria_de('cab', 1.22, .50)),
    gato=('gato', 'Gato naranja', 'Felis catus', base), gato_negro=('gato', 'Gato negro', 'Felis catus', V('#201d1f', lo=.5, hi=1.3)), gato_gris=('gato', 'Gato gris atigrado', 'Felis catus', gato_gris), gatito=('gato', 'Gatito', 'Felis catus', cria_de('Bone.004', 1.32, .52)),
    gallina=('gallina', 'Gallina', 'Gallus domesticus', base), gallina_blanca=('gallina', 'Gallina blanca', 'Gallus domesticus', V('#e9e4da', lo=.72, hi=1.12, salva=salva_rojo)), gallo=('gallina', 'Gallo', 'Gallus domesticus', gallo),
    cerdo=('cerdo', 'Cerdo', 'Sus domesticus', base), lechon=('cerdo', 'Lechón', 'Sus domesticus', cria_de('cab', 1.20, .42)), conejo=('conejo', 'Conejo', 'Oryctolagus cuniculus', base), conejo_blanco=('conejo', 'Conejo blanco', 'Oryctolagus cuniculus', V('#e8e4de', lo=.7, hi=1.12, salva=salva_ojo)), conejo_gris=('conejo', 'Conejo gris', 'Oryctolagus cuniculus', V('#857f79', salva=salva_ojo)),
    leon=('leona', 'León', 'Panthera leo', felino('leon', True)), leona=('leona', 'Leona', 'Panthera leo', felino('leona')), cachorro_leon=('leona', 'Cachorro de león', 'Panthera leo', felino('leona', bebe=True)), tigre=('leona', 'Tigre', 'Panthera tigris', felino('tigre')), tigre_blanco=('leona', 'Tigre blanco', 'Panthera tigris', felino('tigre_blanco')),
    elefante=('elefante', 'Elefante asiático', 'Elephas maximus', aclara), cria_elefante=('elefante', 'Cría de elefante', 'Elephas maximus', cria_de('Golova_Armature', 1.12, .42, aclara)))
UNA = ('morder', 'echarse', 'levantarse', 'saltar', 'herido', 'morir')


def hacer(a):
    id, o = a; from importar import credito, ficha; de, nombre, cient, f = ESP[id]; m, _ = montar(de, o); m = f(m); [m.clips.pop(c, None) for c in ('acechar',)]; cr = credito(f'{o}/{CRED[de]}.glb'); de in ('leona',) and cr.update(variante=True)
    if id != de: cr['variante'] = True
    L = 1024; glb.guardar(m, SAL / f'{id}.glb', dict(credito=cr), L, 'caminar', 2); fi = dict(ficha(id, m, nombre, cient, 'Aves' if de == 'gallina' else 'Mamíferos', [c for c in UNA if not (c == 'echarse' and de in ('perro', 'gato', 'leona'))], cr, 'caminar'), anime=True); return fi, f"{id}: {sum(len(x['f']) for x in m.mallas)} tri, {len(m.nombres)} huesos, {(SAL / f'{id}.glb').stat().st_size / 1e6:.1f} MB"


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    from importar import al_catalogo
    o = sys.argv[1]; r = []
    with ProcessPoolExecutor(3) as ex:
        for fi, x in ex.map(hacer, [(i, o) for i in (sys.argv[2:] or ESP)]): r.append(fi); print(x, flush=True)
    al_catalogo(r)
