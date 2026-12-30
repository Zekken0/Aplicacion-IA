import copy

import pytest
from PySide6.QtCore import Qt
from PySide6.QtGui import QAction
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
    for _, sec in win.sections:
        sec.header.setChecked(True)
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


def test_combo_editor(win, qapp, monkeypatch):
    win.choose(next(win.library.item(i) for i in range(win.library.count()) if win.library.item(i).text() == "Combo de 3 golpes"))
    n, start = len(win.effect["layers"]), copy.deepcopy(win.effect)
    assert win.hits.count() == 3 and len(win.timeline.rows) == 3
    slash = prefabs.by_name("Corte de espada")
    win.insert(slash, time=1.2, x=.5, yaw=90, scale_by=.5, hue=30, shake=.4, stop=.1)
    assert win.hits.count() == 4 and len(win.effect["layers"]) == n + len(slash["layers"])
    win.hit_rows["time"].try_value(1.5)
    h = win._hit()
    assert h["time"] == 1.5 and min(l["delay"] for l in win.effect["layers"] if l["hit"] == h["id"]) == pytest.approx(1.5)
    for r in win.hit_rows.values():
        r.show_help()
        r.popup.close()
    win.repeat_hit()
    assert win.hits.count() == 5
    win.solo_hit()
    assert win.preview.solo and all(win.effect["layers"][i]["hit"] == win._hit()["id"] for i in win.preview.solo)
    win.delete_hit()
    win.delete_hit()
    model.validate(win.effect)
    while win.history and win.effect != start:
        win.undo()
    assert win.effect == start


def test_hit_dialog(win):
    d = A.HitDialog([e for e in prefabs.ALL if model.can_be_hit(e)], win._thumb, .5, win)
    d.rows["yaw"].try_value(45.0)
    d.search.setText("cráter")
    win.insert(d.effect(), **d.values())
    assert win.effect["hits"][-1]["time"] >= .5
    d.deleteLater()


def test_hitstop_and_shake(win):
    p = win.preview
    p.play(False)
    p.effect = e = copy.deepcopy(prefabs.by_name("Tajo cargado"))
    h = e["hits"][0]
    p.seek(h["time"] - .01)
    p.advance(.05)
    assert p.elapsed == pytest.approx(h["time"])        # se detiene justo en el contacto
    p.advance(h["stop"] / 2)
    assert p.elapsed == pytest.approx(h["time"])
    shaken = p.grabFramebuffer()
    p.advance(h["stop"])
    assert p.elapsed > h["time"]
    p.seek(h["time"])
    assert p.grabFramebuffer() != shaken                # la cámara temblaba
    p.impact = False
    p.seek(h["time"] - .01)
    p.advance(.05)
    assert p.elapsed == pytest.approx(h["time"] + .04)


def test_impact_frame_refraction_and_toon(win):
    p = win.preview
    p.play(False)
    p.effect = e = copy.deepcopy(prefabs.by_name("Impacto anime"))
    t = e["hits"][0]["time"]
    p.seek(t - .01)
    p.advance(.02)
    hot = p.grabFramebuffer()
    p.impact = False
    assert p.grabFramebuffer() != hot
    # La refracción deforma la rejilla; sin nada detrás que deformar no pinta nada.
    ring = model.new_layer(texture="anillo", blend="Refracción", size=3, height=1, lifetime=5, fade_in=0, amount=1, speed=0, radius=0)
    p.effect = None
    p.elapsed = 1
    p.pitch = 40
    base = p.grabFramebuffer()
    p.effect = model.new_effect(layers=[ring])
    assert p.grabFramebuffer() != base
    p.show_grid = False
    # Estilo anime cambia el resultado sin apagar la capa.
    for toon in (0, 1):
        p.effect = model.new_effect(layers=[model.new_layer(texture="humo", amount=1, speed=0, size=2, height=1, toon=toon, lifetime=5)])
        shot = p.grabFramebuffer()
        base, previous = shot, base
    assert base != previous
    assert not win.errors


def test_sound_panel(win, tmp_path, monkeypatch):
    from vfx import sound
    monkeypatch.setattr(sound.Player, "open", lambda self: True)
    p = win.sounds
    win.choose(next(win.library.item(i) for i in range(win.library.count()) if win.library.item(i).text() == "Combo de 3 golpes"))
    win.preview.play(False)
    n, start = len(win.effect["sounds"]), copy.deepcopy(win.effect)
    assert p.list.count() == n > 5
    # añadir desde la biblioteca, junto a un golpe
    h = win.effect["hits"][1]
    win._seek(h["time"] + .03)
    p.search.setText("trueno")
    p.tree.setCurrentItem(p.tree.topLevelItem(0))
    p._listen(p.tree.topLevelItem(0))
    assert win.player.voices
    p.add()
    s = win.effect["sounds"][-1]
    assert s["hit"] == h["id"] and s["time"] == h["time"] and p.list.currentRow() == n
    # variantes
    p.search.setText("choque agudo")
    p.tree.setCurrentItem(p.tree.topLevelItem(0).child(0))
    p.add_variant()
    p.add_variant()
    assert len(s["clips"]) == 2
    p.variants.setCurrentRow(0)
    p.remove_variant()
    assert win.effect["sounds"][-1]["clips"] == ["choque_agudo/1"]
    # ajustes con ayuda, arrastre y silencio
    for key, row in p.rows.items():
        row.show_help()
        row.popup.close()
    p.rows["volume"].try_value(-10.0)
    win._drag_sound(n, 1.11)
    s = win.effect["sounds"][-1]
    assert (s["volume"], s["time"]) == (-10, 1.11)
    p.list.item(n).setCheckState(Qt.CheckState.Unchecked)
    assert s["muted"]
    p.duplicate()
    p.remove()
    p.add_recipe("Explosión grande")
    assert len(win.effect["sounds"]) == n + 5
    p.automatic()
    model.validate(win.effect)
    while win.history and win.effect != start:
        win.undo()
    assert win.effect == start and p.list.count() == n
    # reproducir dispara voces; pausar y saltar las apaga
    win.player.voices.clear()
    win.preview.seek(0)
    for _ in range(40):
        win.preview.advance(.016)
    assert win.player.voices
    # importar
    sound.write_wav(tmp_path / "a.wav", win.player.library.data("trueno/1"))
    assert p.import_files([str(tmp_path / "a.wav")]) == ["mio/a.wav"]
    assert p.tree.topLevelItemCount() == 1
    sound.shared().own.clear()


def test_timeline_sound_drag(win, qapp):
    t = win.timeline
    y = t.sound_top + t.ROW // 2
    seen = []
    t.sound_moved.connect(lambda i, x: seen.append((i, x)))
    from PySide6.QtCore import QPoint
    QTest.mousePress(t, Qt.MouseButton.LeftButton, pos=QPoint(200, y))
    from PySide6.QtGui import QMouseEvent
    from PySide6.QtCore import QEvent, QPointF
    t.mouseMoveEvent(QMouseEvent(QEvent.Type.MouseMove, QPointF(260, y), QPointF(260, y), Qt.MouseButton.NoButton, Qt.MouseButton.LeftButton, Qt.KeyboardModifier.NoModifier))
    assert seen and seen[-1][0] == 0 and seen[-1][1] > 0 and win.effect["sounds"][0]["time"] == seen[-1][1]


def test_particle_budget_tool_cancel_apply_undo_redo(win, monkeypatch):
    start = copy.deepcopy(win.effect)
    total = sum(l['amount'] for l in start['layers'])
    budget = max(len(start['layers']), total // 2)
    monkeypatch.setattr(A.QInputDialog, 'getInt', lambda *a: (budget, True))
    monkeypatch.setattr(QMessageBox, 'question', lambda *a: QMessageBox.StandardButton.No)
    action = next(a for a in win.findChildren(QAction) if a.text() == "Ajustar presupuesto de partículas…")
    action.trigger()
    assert win.effect == start and not win.history
    monkeypatch.setattr(QMessageBox, 'question', lambda *a: QMessageBox.StandardButton.Yes)
    action.trigger()
    assert sum(l['amount'] for l in win.effect['layers']) == budget
    variant = copy.deepcopy(win.effect)
    assert len(win.history) == 1
    assert win.preview.effect == variant
    win.undo()
    assert win.effect == start
    win.redo()
    assert win.effect == variant


def test_scale_pulse_tool_and_guided_example(win, monkeypatch):
    old = copy.deepcopy(win.effect)
    win.pulse_b.click()
    assert win.current()["size_mid_at"] == 35 and win.current()["size_mid"] == 1.8
    assert win.size_graph.layer["size_mid_at"] == 35
    assert len(win.history) == 1
    win.undo()
    assert win.effect == old
    win.redo()
    assert win.current()["size_mid_at"] == 35
    win.rows["size_mid_at"].try_value(65)
    assert win.size_graph.layer["size_mid_at"] == 65
    # The example is fully editable and uses its own project.
    monkeypatch.setattr(win, "_discard_ok", lambda: True)
    action = next(a for a in win.findChildren(QAction) if a.text() == "Aprender: pulso de resonancia")
    action.trigger()
    assert win.effect == model.pulse_example()
    assert win.path is None and win.info_tabs.currentIndex() == 0
    assert "Cómo se construye" in win.recipe.toPlainText()
    assert win.size_graph.layer["size_mid_at"] == 35
