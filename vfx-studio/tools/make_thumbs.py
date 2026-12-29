"""Renderiza las miniaturas de la biblioteca (data/thumbs).

Uso:  python tools/make_thumbs.py [nombre ...]
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from PySide6.QtCore import Qt  # noqa: E402
from PySide6.QtGui import QSurfaceFormat, QVector3D  # noqa: E402
from PySide6.QtWidgets import QApplication  # noqa: E402

from vfx import model, prefabs  # noqa: E402
from vfx.properties import BACKDROPS  # noqa: E402
from vfx.renderer import Preview, surface_format  # noqa: E402

DUMMY = {"Combo de 3 golpes", "Tajo cargado", "Cuadrado horizontal", "Cuadrado vertical", "Aura arcana", "Curación", "Runas protectoras", "Aura de furia"}


def main():
    QSurfaceFormat.setDefaultFormat(surface_format())
    app = QApplication(sys.argv[:1])
    p = Preview(ROOT / "data" / "textures")
    p.failed.connect(lambda m: (print(m), app.exit(1)))
    p.resize(512, 512)
    p.show_grid = False
    p.show()
    app.processEvents()
    out = ROOT / "data" / "thumbs"
    out.mkdir(exist_ok=True)
    for e in prefabs.ALL:
        if len(sys.argv) > 1 and e["name"] not in sys.argv[1:]:
            continue
        t, dist, height, pitch, yaw = prefabs.VIEWS[e["name"]]
        p.background = BACKDROPS[e["backdrop"]] or "#0b1018"
        p.effect, p.elapsed, p.show_dummy = e, t, e["name"] in DUMMY
        p.yaw, p.pitch, p.distance, p.target = float(yaw), float(pitch), float(dist), QVector3D(0, height, 0)
        p.grabFramebuffer().scaled(256, 256, Qt.AspectRatioMode.KeepAspectRatio, Qt.TransformationMode.SmoothTransformation).save(
            str(out / f"{model.slug(e['name'])}.png"))
    print(len(list(out.glob("*.png"))), "miniaturas")


if __name__ == "__main__":
    main()
