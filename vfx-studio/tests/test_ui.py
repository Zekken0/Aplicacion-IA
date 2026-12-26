import copy

import pytest
from PySide6.QtCore import Qt
from PySide6.QtTest import QTest
from PySide6.QtWidgets import QMessageBox, QPushButton

from vfx import app as A
from vfx import materials, model, prefabs
from vfx.properties import PROPS


@pytest.fixture
def win(qapp, monkeypatch):
    errors = []
    monkeypatch.setattr(A.Main, "_no_gl", lambda self, m: errors.append(m))
    w = A.Main()
    w.show()
    qapp.processEvents()
    w.errors = errors
    yield w
    w._saved = copy.deepcopy(w.effect)
    w.close()


def test_every_prefab_renders(win, qapp):
    assert not win.errors
    win.preview.play(False)
    win.preview.resize(200, 200)
    win.preview.show_grid = False
    empty = win.preview
    for i in range(len(prefabs.ALL)):
        it = win.library.item(i)
        win.choose(it)
        name = win.effect["name"]
        t, *_ = prefabs.VIEWS[name]
        empty.effect, empty.elapsed = None, t
        base = empty.grabFramebuffer()
        empty.effect = win.effect
        assert empty.grabFramebuffer() != base, f"{name} no dibuja nada"
    assert not win.errors


def test_every_property_has_help_and_edits(win, qapp):
    win.mode.setCurrentIndex(1)
    for key, p in PROPS.items():
        row = win.rows[key]
        assert row.isVisibleTo(win) and row.help_button.isVisibleTo(row)
        row.show_help()
        buttons = row.popup.findChildren(QPushButton)
        for b, expected in zip(buttons, p.samples):
            b.click()
            assert win.current()[key] == pytest.approx(expected) if p.kind in ("int", "float") else win.current()[key] == expected
        row.popup.close()
        qapp.processEvents()
        model.validate(win.effect)
        win.preview.grabFramebuffer()
    assert not win.errors


def test_beginner_mode_hides_advanced(win):
    win.mode.setCurrentIndex(0)
    assert win.rows["lifetime"].isVisibleTo(win) and not win.rows["fresnel"].isVisibleTo(win)


def test_undo_redo_and_merge(win):
    start = copy.deepcopy(win.effect)
    for v in (10, 20, 30):
        win.rows["amount"].try_value(v)
    assert win.current()["amount"] == 30 and len(win.history) == 1
    win.undo()
    assert win.effect == start and win._clean()
    win.redo()
    assert win.current()["amount"] == 30


def test_layers(win):
    n = len(win.effect["layers"])
    win.add_layer()
    win.duplicate_layer()
    win.move_layer(-1)
    assert len(win.effect["layers"]) == n + 2
    for _ in range(n + 5):
        win.delete_layer()
    assert len(win.effect["layers"]) == 1
    for _ in range(n + 6):
        win.undo()
    assert len(win.effect["layers"]) == n


def test_apply_material_replaces_everything(win):
    win.mats.setCurrentRow(3)
    win.apply_material()
    m = win.mats.item(3).data(Qt.ItemDataRole.UserRole)
    want = {**materials.BASE, **m["values"]}
    assert {k: win.current()[k] for k in materials.KEYS} == want
    assert win.current()["material"] == m["name"]


def test_decimal_comma(win):
    box = win.rows["lifetime"].input
    box.setFocus()
    box.selectAll()
    QTest.keyClicks(box, "2,5")
    QTest.keyClick(box, Qt.Key.Key_Return)
    assert win.current()["lifetime"] == 2.5


def test_save_open_and_prefab_does_not_overwrite(win, tmp_path, monkeypatch):
    p = tmp_path / "a.vfx.json"
    assert win._write(p)
    win.rows["amount"].try_value(77)
    win.save()
    assert model.load_file(p)["layers"][0]["amount"] == 77
    win.choose(win.library.item(5))
    assert win.path is None
    win.open_path(p)
    assert win.current()["amount"] == 77 and win.path == p
    shown = []
    monkeypatch.setattr(QMessageBox, "critical", lambda *a: shown.append(a))
    p.write_text("{roto")
    win.open_path(p)
    assert shown and win.current()["amount"] == 77


def test_seek_is_deterministic(win):
    win.preview.play(False)
    win.preview.seek(1.3)
    a = win.preview.grabFramebuffer()
    win.preview.seek(2.9)
    win.preview.grabFramebuffer()
    win.preview.seek(1.3)
    assert win.preview.grabFramebuffer() == a


def test_library_search(win):
    win.search.setText("escudo")
    assert {win.library.item(i).text() for i in range(win.library.count())} >= {"Escudo de energía"}
    win.search.setText("zzz")
    assert win.library.count() == 1


def test_app_survives_without_opengl(qapp, monkeypatch):
    """Con un controlador insuficiente la app avisa una vez y sigue siendo usable."""
    from vfx import renderer
    errors = []
    monkeypatch.setattr(A.Main, "_no_gl", lambda self, m: errors.append(m))

    def broken(*_):
        raise RuntimeError("sin OpenGL")
    monkeypatch.setattr(renderer, "Program", broken)
    w = A.Main()
    w.show()
    QTest.qWait(200)
    w.rows["amount"].try_value(5)
    assert errors == ["sin OpenGL"] and w.current()["amount"] == 5
    w._saved = copy.deepcopy(w.effect)
    w.close()
