"""Exporta los modelos: python exportar.py [atun aguila]  ->  ../modelos/<nombre>.glb"""
import importlib, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from comun import guardar_glb

for n in sys.argv[1:] or ["atun", "aguila"]:
    a = importlib.import_module(n); p = a.partes(); r = Path(__file__).parent.parent / "modelos" / f"{n}.glb"
    guardar_glb(r, p, a.esq, a.clips(), a.FPS)
    print(n, sum(len(f) for m, _ in p.values() for f in m.f), "triangulos", len(a.esq.pos), "huesos", f"{r.stat().st_size / 1e6:.1f} MB")
