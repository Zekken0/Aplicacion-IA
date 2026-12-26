"""Convierte los modelos descargados que trajo la usuaria o el usuario al formato de Aureus Fauna.

    python importar.py CARPETA_DE_ORIGINALES [id ...]

La carpeta contiene un GLB por animal, llamado como el id. Los originales no se guardan en el repositorio.
Cada ficha: clips {nuevo: original}; los de `una` se reproducen una sola vez, el resto en bucle.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
import glb
SAL = Path(__file__).parent.parent / "modelos"
X_A_Z = np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1.]])

U = 'Trans_Stand_to_Lying'
UAPITI = dict(reposo='Stand_Breathing_01', pastar='Stand_Eating_01', descansar='Lying_Breathing_01', acechar='Sneak', echarse=U, levantarse='Trans_Lying_to_Stand', saltar='JumpStand', herido='Hit_Stand_L01', morir='Death_Stand_R01', trotar='Trot', correr='Sprint', caminar='Walk')
c = 'SKM_Cow|Cow_'; b = 'PolarBearALL_'; k = lambda n: f'Crocodile-{n}_{n}'
F = dict(
    uapiti=dict(nombre='Uapití', cient='Cervus canadensis', clips=UAPITI, una='echarse levantarse saltar herido morir', quieto='caminar trotar correr acechar saltar'),
    vaca=dict(nombre='Vaca', cient='Bos taurus', clips=dict(reposo=c+'NeutralStand', pastar=c+'Act01', alerta=c+'Alert', descansar=c+'Lying', echarse=c+'StandToLying', levantarse=c+'LyingToStand', herido=c+'Damage', morir=c+'Death', trotar=c+'Trot_300', correr=c+'Sprint_1000', caminar=c+'Walk_100'), una='alerta echarse levantarse herido morir', quieto='caminar trotar correr'),
    lobo_gris=dict(nombre='Lobo gris', cient='Canis lupus', clips=dict(reposo='01_Idle', olfatear='05_Sniff', sentarse='06_Sit', echarse='07_Lie', aullar='08_Howl', grunir='09_Snarl', morder='10_Bite', trotar='03_Trot', correr='04_Gallop', caminar='02_Walk'), una='morder', ligero=dict(Wolf_Fur=.2, Wolf_Head=.3, Wolf_Mouth=.16, Wolf_Eye=.2, Wolf_Skin=.7)),
    oso_polar=dict(nombre='Oso polar', cient='Ursus maritimus', giro=X_A_Z, escala=1.75, clips=dict(jadear=b+'Idle', reposo=b+'Idle2', olfatear=b+'Idle3', atacar=b+'Attack', zarpazo=b+'Attack2', embestir=b+'Attack3', morir=b+'Die', correr=b+'Run', caminar=b+'Walk'), una='atacar zarpazo embestir morir'),
    cocodrilo=dict(nombre='Aligátor americano', cient='Alligator mississippiensis', giro=X_A_Z, escala=1.3, clips=dict(reposo=k('Idle'), descansar=k('SleepLoop'), bostezar=k('Yawning'), morder=k('Bite'), atacar=k('Attack'), coletazo=k('TailWhip'), levantarse=k('GetUp'), morir=k('Die'), correr=k('Running')), rug=.62, una='bostezar morder atacar coletazo levantarse morir', lento=dict(caminar=('correr', 2.1))),
    ganso=dict(nombre='Ganso común', cient='Anser anser', fps=48, clips=dict(reposo='Goose|Goose_Idle', volar='Goose|Goose_Z_FlyFlapping', pastar='Goose|Goose_WalkGrazing')),
    petirrojo=dict(nombre='Petirrojo europeo', cient='Erithacus rubecula', escala=.085, rug=.8, corte=.3, sin=('Plane', 'Cylinder'), clips=dict(reposo='Bird|land_idle_A1', mirar='Bird|land_idle_A2', saltar='Bird|land_hop_1', despegar='Bird|land_fly_start_A', aterrizar='Bird|land_fly_end_A', volar='Bird|air_fly_A0'), una='despegar aterrizar', inicio='reposo'),
    rana=dict(nombre='Rana verde', cient='Pelophylax perezi', escala=.04, clips=dict(saltar='metarig|jump'), quieto='saltar'),
)
GRUPO = dict(ganso='Aves', petirrojo='Aves', rana='Reptiles y anfibios', cocodrilo='Reptiles y anfibios')


def credito(ruta):
    b = Path(ruta).read_bytes(); e = json.loads(b[20:20 + int.from_bytes(b[12:16], 'little')])['asset']['extras']
    return dict(autor=e['author'].split(' (')[0], perfil=e['author'].split(' (')[1].rstrip(')'), titulo=e['title'], fuente=e['source'], licencia=e['license'].split(' (')[0])


def ficha(id, m, nombre, cient, grupo, una=(), cred=None, inicio='caminar', medida=None):
    """Ficha del catalogo; la caja se mide en el clip de inicio y en reposo."""
    posturas = [m.clips['reposo'][0]] * (inicio != 'caminar') + [m.clips[inicio][h] for h in (0, len(m.clips[inicio]) // 2)] * (inicio != 'saltar'); v = np.concatenate([m.piel(G, x) for x in m.mallas for G in posturas]); lo, hi = v.min(0), v.max(0)
    if inicio != 'caminar' or 'reposo' in m.clips: v = np.concatenate([m.piel(m.clips['reposo'][0], x) for x in m.mallas])
    d = dict(id=id, nombre=nombre, cient=cient, grupo=grupo, medida=round(float(medida or np.ptp(v[:, 2])), 3), eje='largo', centro=np.round((lo + hi) / 2, 4).tolist(), caja=np.round(hi - lo, 4).tolist(), clips=[*(c for c in m.clips if c != inicio), inicio])
    if una: d['una'] = [c for c in una if c in m.clips]
    if cred: d['credito'] = cred
    return d


def aligerar(x, p):
    import meshoptimizer as mo
    v = x['v'].astype(np.float32); i = x['f'].astype(np.uint32).reshape(-1); s = np.zeros_like(i); n = mo.simplify(s, i, v, target_index_count=int(len(i) * p) // 3 * 3, target_error=.08)
    f = s[:n].reshape(-1, 3).astype(np.int64); u, r = np.unique(f, return_inverse=True); x['f'] = r.reshape(-1, 3)
    for k in {'v', 'n', 'uv', 'j', 'w', 'c'} & set(x): x[k] = x[k][u]


def estirar(G, f):
    """El mismo movimiento, f veces mas lento."""
    n = round((len(G) - 1) * f) + 1; t = np.linspace(0, len(G) - 1, n); a = np.minimum(t.astype(int), len(G) - 2); r = (t - a)[:, None, None, None]; H = G[a] * (1 - r) + G[a + 1] * r
    return glb.rigida(H)


def convertir(origen, id):
    f = F[id]; C = f.get('giro', np.eye(4)).copy(); C[:3] *= f.get('escala', 1); m = glb.leer(f'{origen}/{id}.glb', f['clips'], C, f.get('sin', ()), f.get('quieto', '').split(), f.get('fps'))
    if id == 'rana':
        # Reposo: la postura de salida del salto, con la garganta y el vientre respirando.
        G = np.repeat(m.clips['saltar'][:1], 61, 0); L = m.locales(G); s = 1 + .05 * np.sin(np.linspace(0, 4 * np.pi, 61))
        for q, n in enumerate(m.nombres):
            if n.startswith(('belly', 'Breast')): L[:, q, :3, :3] *= s[:, None, None]
        m.clips['reposo'] = m.globales(L)
    if id == 'ganso': import remar; m.clips['nadar'] = remar.nadar(m); m.clips['caminar'] = remar.caminar(m)
    for nuevo, (de, k) in f.get('lento', {}).items(): m.clips[nuevo] = estirar(m.clips[de], k)
    for x in m.mallas:
        if x['mat']['nombre'] in f.get('ligero', {}): aligerar(x, f['ligero'][x['mat']['nombre']])
        x['mat']['met'] = 0
        if id == 'lobo_gris': x['mat'].update(mr=None, rug=.25 if 'Eye' in x['mat']['nombre'] else .85, normal=None if 'Fur' in x['mat']['nombre'] else x['mat']['normal'])
        x['mat']['corte'] = f.get('corte', .5)
        if x['mat']['nombre'] == 'Wolf_Fur': pelo = pelo if 'pelo' in locals() else x['mat']['base'].resize((512, 512)); x['mat']['base'] = pelo
        if 'rug' in f: x['mat'].update(mr=None, rug=f['rug'])
    ini = f.get('inicio') or ('caminar' if 'caminar' in m.clips else 'saltar'); suelo = min(m.piel(m.clips['reposo'][0], x)[:, 1].min() for x in m.mallas)
    D = np.eye(4); D[1, 3] = -suelo; m.clips = {c: D @ G for c, G in m.clips.items()}
    m.G0 = D @ m.G0
    for x in m.mallas: x['v'] = x['v'] + D[:3, 3]
    cr = credito(f'{origen}/{id}.glb'); glb.guardar(m, SAL / f'{id}.glb', dict(credito=cr), inicio=ini)
    return ficha(id, m, f['nombre'], f['cient'], GRUPO.get(id, 'Mamíferos'), f.get('una', '').split(), cr, ini), f"{id}: {sum(len(x['f']) for x in m.mallas)} triangulos, {len(m.nombres)} huesos, {(SAL / f'{id}.glb').stat().st_size / 1e6:.1f} MB"


def al_catalogo(fichas):
    p = SAL / 'catalogo.json'; cat = json.loads(p.read_text()); nuevas = {x['id']: x for x in fichas}
    cat = [dict({k: v for k, v in x.items() if k in ('anime', 'ligera', 'voz', 'calado')}, **nuevas.pop(x['id'])) if x['id'] in nuevas else x for x in cat] + list(nuevas.values()); orden = {g: i for i, g in enumerate(dict.fromkeys(x['grupo'] for x in cat))}
    p.write_text(json.dumps(sorted(cat, key=lambda x: orden[x['grupo']]), ensure_ascii=False, indent=0))


if __name__ == '__main__':
    o = sys.argv[1]; ids = sys.argv[2:] or list(F); r = []
    with ProcessPoolExecutor(3) as ex:
        for fi, t in ex.map(convertir, [o] * len(ids), ids): r.append(fi); print(t)
    al_catalogo(r)
