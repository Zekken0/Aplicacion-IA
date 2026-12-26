import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


@pytest.fixture(autouse=True)
def home(tmp_path, monkeypatch):
    """Ninguna prueba toca la biblioteca real del usuario."""
    monkeypatch.setenv("VFX_STUDIO_HOME", str(tmp_path / "home"))


@pytest.fixture(scope="session")
def qapp():
    if sys.platform.startswith("linux") and not os.environ.get("DISPLAY"):
        pytest.skip("Las pruebas de interfaz necesitan una pantalla (usa xvfb-run)")
    from PySide6.QtGui import QSurfaceFormat
    from PySide6.QtWidgets import QApplication

    from vfx.renderer import surface_format
    QSurfaceFormat.setDefaultFormat(surface_format())
    return QApplication.instance() or QApplication([])
