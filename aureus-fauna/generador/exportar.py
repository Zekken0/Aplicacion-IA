"""Exporta los modelos y el catalogo del visor.

    python exportar.py                 # todos
    python exportar.py koi atun        # solo esos
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import numpy as np
from comun import guardar_glb

SAL = Path(__file__).parent.parent / "modelos"


def especies():
    """id -> funcion que devuelve algo con partes(), clips(), esq y FPS."""
    import peces
    o = {"atun": None}; o.update(peces.fichas())
    try:
        import aves; o = {**aves.fichas(), **o}
    except ImportError: pass
    return {"aguila": None, **o}


def uno(n):
    f = especies()[n]
    if f is None:
        import importlib; a = importlib.import_module(n)
        a.nombre, a.cient, a.grupo, a.medida = {"atun": ("Atún aleta amarilla", "Thunnus albacares", "Peces", 1.5), "aguila": ("Águila real", "Aquila chrysaetos", "Aves", 2.1)}[n]
    else: a = f()
    p, c = a.partes(), a.clips(); guardar_glb(SAL / f"{n}.glb", p, a.esq, c, a.FPS)
    v = np.concatenate([x for m, _ in p.values() for x in m.v]); lo, hi = v.min(0), v.max(0)
    ficha = dict(id=n, nombre=a.nombre, cient=a.cient, grupo=a.grupo, medida=round(float(a.medida), 3), centro=[round(float(x), 4) for x in (lo + hi) / 2], caja=[round(float(x), 4) for x in hi - lo], clips=list(c))
    return ficha, f"{n}: {sum(len(f) for m, _ in p.values() for f in m.f)} triangulos, {(SAL / f'{n}.glb').stat().st_size / 1e6:.1f} MB"


if __name__ == "__main__":
    todos = list(especies()); pedir = sys.argv[1:] or todos; cat = SAL / "catalogo.json"; d = {x["id"]: x for x in json.loads(cat.read_text())} if cat.exists() else {}
    with ProcessPoolExecutor(4) as ex:
        for ficha, txt in ex.map(uno, pedir): d[ficha["id"]] = ficha; print(txt)
    cat.write_text(json.dumps([d[k] for k in todos if k in d] + [x for k, x in d.items() if k not in todos], ensure_ascii=False, indent=0))
