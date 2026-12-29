"""El pollito: el cuerpo de pajarillo.py, mas redondo, sin cola y con plumon. Anda y corre a dos patas.

    python pollito.py
"""
import json
import numpy as np
import glb, pajarillo as p, golpes as g
from pajarillo import clave, sm, SAL

p.E['pollito'] = dict(nombre='Pollito', cient='Gallus domesticus', esc=.0072, pico=(.72, .46, .50, .06), gordo=1.0, cabeza=1.16, ala=-2.1, cola=0, ojo=.30, env=8, pata='#e39a4c', cpico='#e8a45c', iris='#120c0a', angulo=0,
    vol=[((0, 5.75, -.10), (2.60, 2.45, 2.75), 18), ((0, 6.5, .95), (2.15, 2.0, 1.95), 40), ((0, 7.9, 1.75), (1.55, 1.6, 1.5), 50), None, None, None, ((0, 5.6, -2.0), (1.5, 1.35, 1.35), 10), ((0, 4.5, -1.0), (1.7, 1.1, 1.8), 10), ((0, 5.9, -2.7), (.8, .7, .75), -20)])
UNA = ['herido', 'morir']


def movimientos(q):
    r = p.Rig(q); C = {}; s2 = lambda t, k=1, f=0: np.sin(2 * np.pi * (k * t + f)); T = dict(tilt=-4, sube=-.55); pos = lambda **k: r(**dict(T, **dict(k, sube=k.get('sube', 0) + T['sube'], tilt=k.get('tilt', 0) + T['tilt'])))
    def clip(n, seg, fn, ciclo=True):
        N = int(round(seg * 30)); C[n] = np.stack([fn(k / N) for k in range(N + 1)])
        if ciclo: C[n][-1] = C[n][0]
    clip('reposo', 4, lambda t: pos(cab=(clave(t, (0, 0), (.12, 0), (.15, 36), (.32, 36), (.35, 6), (.50, 6), (.53, -36), (.74, -36), (.77, 0), (1, 0)), 2 * s2(t, 2), clave(t, (0, 0), (.36, 0), (.39, 13), (.48, 13), (.51, 0), (1, 0))), sube=.04 * s2(t, 5)))
    al = lambda b: (lambda G: ((G[p.I['cabeza']] @ np.linalg.inv(r.G0[p.I['cabeza']]))[:3, :3] @ r.punta + (G[p.I['cabeza']] @ np.linalg.inv(r.G0[p.I['cabeza']]))[:3, 3])[1])(r(tilt=52 * b, cuello=44 * b, sube=-.55 - .2 * b, cab=(0, 62 * b, 0))); bs = np.linspace(0, 1.3, 53); h = np.array([al(b) for b in bs]); ok = np.flatnonzero(h < .10); bm = bs[ok[0]] if len(ok) else bs[h.argmin()]
    def pica(t): a = clave(t, (0, 0), (.09, 1), (.46, 1), (.55, 0), (.64, 0), (.72, 1), (.93, 1), (1, 0)); b = bm * (a - .10 * max(0, s2(t, 10)) ** 2 * (a > .97)); return r(tilt=52 * b - 4 * (1 - a), cuello=44 * b, sube=-.55 - .2 * b, cab=(0, 62 * b, 0), pico=10 * max(0, s2(t, 10)) * (a > .97))
    clip('pastar', 3.6, pica); clip('descansar', 5, lambda t: r(tilt=-6, sube=-2.45 + .06 * s2(t, 2), cuello=-6, cab=(10, 16 + 2 * s2(t, 2), 0), pies=[(.5, 0)] * 2))
    def anda(seg, paso, alza, tilt, bob):
        def f(t):
            P = []
            for d in (0, .5):
                v = (t + d) % 1; ap = .58 if seg > .3 else .40
                if v < ap: P.append((paso * (.5 - v / ap), 0))
                else: k = (v - ap) / (1 - ap); e = k * k * (3 - 2 * k); P.append((paso * (e - .5), alza * np.sin(np.pi * k)))
            c = (t * 2) % 1; av = c / .62 if c < .62 else 1 - (c - .62) / .38; return pos(pies=P, tilt=tilt + 2 * s2(t, 2), cuello=bob * (.5 - av), cab=(0, 0, 0), sube=.10 * s2(t, 2, .15) - .08, lado=.14 * s2(t, 1, .05), balanceo=4 * s2(t, 1, .05))
        return f
    clip('correr', .27, anda(.27, 3.4, 1.1, 12, 6)); clip('caminar', .42, anda(.42, 2.0, .75, 2, 14)); return C, r


def modelo(estilo, det):
    q = p.Pajaro('pollito', estilo, det); C, r = movimientos(q); m = glb.Modelo(); m.fps = 30; m.nombres, m.padre = list(p.H_), r.padre; k = q.e['esc']; m.mallas = q.M; m.G0 = q.G0.copy(); m.G0[:, :3, 3] *= k; [x.__setitem__('v', x['v'] * k) for x in m.mallas]; m.clips = {}
    for c, G in C.items(): G = G.copy(); G[..., :3, 3] *= k; m.clips[c] = G
    b = m.clips['reposo'][0]; H = 10 * k; X, Y = (1, 0, 0), (0, 1, 0); an = m.clips.pop('caminar'); m.clips['herido'] = g.sacude(m, b, .4, {'cuerpo': (X, -10.), 'cuello': (X, -10.), 'cabeza': (Y, 26.), 'pata_': (X, 10.)}, (0, -.03 * H, -.05 * H)); m.clips['morir'] = g.tumba(m, b, .8, -90, {'cuello': (X, 20.), 'pata_izq': (X, 26.), 'pata_der': (X, 44.), 'pie_': (X, 38.)}); m.clips['caminar'] = an
    if det == 0: m.mallas = [p.junta(m.mallas, 'lejos_anime' if estilo == 'anime' else 'lejos')]
    else:
        gr = {}; [gr.setdefault(x['mat']['nombre'], []).append(x) for x in m.mallas]; m.mallas = [p.junta(v, None) for v in gr.values()]
    return m, q


if __name__ == '__main__':
    from importar import ficha
    for est, det, sub in (('real', 2, ''), ('anime', 2, 'anime/'), ('real', 0, 'lejos/'), ('anime', 0, 'lejos/anime/')):
        m, q = modelo(est, det)
        if est == 'anime' and det: p.anime_(m, q)
        d = SAL / f'{sub}pollito.glb'; glb.guardar(m, d, None, 1024 if det else 64, 'caminar', 2 if det else 3); print(sub or 'real', sum(len(x['f']) for x in m.mallas), 'tri', d.stat().st_size // 1000, 'KB')
        if est == 'real' and det: fi = dict(ficha('pollito', m, 'Pollito', 'Gallus domesticus', 'Aves', UNA, None, 'caminar'), anime=True, voz=True)
    f = SAL / 'catalogo.json'; c = json.loads(f.read_text()); f.write_text(json.dumps([fi if x['id'] == 'pollito' else x for x in c], ensure_ascii=False, indent=0))
