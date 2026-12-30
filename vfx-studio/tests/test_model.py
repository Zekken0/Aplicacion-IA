import copy
import json
import re

import pytest

from vfx import godot_export, guides, materials, model, prefabs, sound
from vfx.app import TEXTURES, THUMBS
from vfx.properties import GROUPS, MODELS, PROPS, TEXTURES as TEX

V1 = {"name": "Fogata", "category": "Aventura", "description": "x", "amount": 180, "lifetime": 1.6, "speed": 95,
      "gravity": -22, "size": 7, "color": "#ff8a24"}


@pytest.mark.parametrize("p", PROPS.values(), ids=lambda p: p.key)
def test_help_is_complete(p):
    h = p.help
    for text in (h.what, h.how, h.when, h.up, h.down, h.perf, h.tip):
        assert len(text) > 12
    assert p.group in GROUPS and len(p.samples) == 2
    for v in (p.default, *p.samples):
        model.check(p, v)
    html = guides.help_html(p)
    for q in ("¿Qué hace", "¿Cómo modifica", "¿Cuándo conviene", "¿Qué sucede si aumentas o disminuyes", "¿Cómo afecta al rendimiento"):
        assert q in html


def test_library_content():
    assert len(prefabs.ALL) >= 222 and len(materials.ALL) >= 154
    assert len({e["name"] for e in prefabs.ALL}) == len(prefabs.ALL)
    for c in model.CATEGORIES:
        assert sum(e["category"] == c for e in prefabs.ALL) >= 7
    used = {m["values"]["texture"] for m in materials.ALL}
    assert used <= set(TEX)
    for t in TEX:
        assert (TEXTURES / f"{t}.png").exists()


@pytest.mark.parametrize("e", prefabs.ALL, ids=lambda e: e["name"])
def test_prefab(e):
    assert model.validate(copy.deepcopy(e)) == e
    assert len(e["steps"]) >= 3 and e["tips"] and len(e["layers"]) >= 2
    assert all(l["note"] for l in e["layers"])
    assert (THUMBS / f"{model.slug(e['name'])}.png").exists()
    ids = {h["id"] for h in e["hits"]}
    assert {l["hit"] for l in e["layers"]} - {0} == ids
    assert all(h["time"] < e["duration"] for h in e["hits"])
    # En un ciclo, ninguna ráfaga debe cortarse antes de terminar.
    for l in e["layers"]:
        if l["emission"] == "Ráfaga":
            assert l["delay"] + l["lifetime"] * (2 - l["explosiveness"]) <= e["duration"] + 1e-6, l["name"]


def test_v1_projects_still_open():
    e = model.loads(json.dumps({"format": "vfx-studio", "version": 1, "effect": V1}))
    l = e["layers"][0]
    assert e["category"] == model.CATEGORIES[0]
    assert (l["amount"], l["lifetime"], l["color"], l["speed"]) == (180, 1.6, "#ff8a24", .95)
    assert l["gravity"] < 0          # sigue subiendo
    for speed, gravity, size in ((2000, 2000, 200), (0, -2000, .1)):
        model.migrate_v1(dict(V1, speed=speed, gravity=gravity, size=size))


@pytest.mark.parametrize("text", ["[]", "{}", '{"layers": []}', '{"layers": [3]}', '{"layers": [{"amount": "NaN"}]}',
                                  '{"layers": [{"amount": 1e9}]}', '{"layers": [{"color": "red"}]}', '{"layers": [{"render": "x"}]}',
                                  '{"layers": [{"size": true}]}', '{"format": "vfx-studio", "version": 99, "effect": {}}', "no json"])
def test_bad_projects_are_rejected(text):
    with pytest.raises(ValueError):
        model.loads(text)


def test_round_trip_and_library(tmp_path):
    e = prefabs.by_name("Portal mágico")
    assert model.loads(model.dumps(e)) == e
    model.save_user_effect(e)
    (model.user_dir() / "efectos" / "roto.vfx.json").write_text("{")
    assert [x["name"] for _, x in model.user_effects()] == ["Portal mágico"]
    model.save_user_material(materials.capture(e["layers"][1], "Mío"))
    model.save_user_material(materials.capture(e["layers"][2], "Mío"))
    assert len(model.user_materials()) == 1


def test_tools():
    e = copy.deepcopy(prefabs.by_name("Fogata"))
    model.scale(e, 20)
    model.shift_hue(e, 120)
    model.validate(e)
    w = model.new_effect(layers=[model.new_layer(color="#ff0000", color_mid="#808080")])
    model.shift_hue(w, 120)
    assert (w["layers"][0]["color"], w["layers"][0]["color_mid"]) == ("#00ff00", "#808080")


def test_performance_levels():
    assert model.performance(prefabs.by_name("Impacto de espada"))[0] == 0
    heavy = model.new_effect(layers=[model.new_layer(amount=5000, size=3)])
    assert model.performance(heavy)[0] == 3 and model.performance(heavy)[3]


@pytest.mark.parametrize("e", prefabs.ALL, ids=lambda e: e["name"])
def test_godot_export(e, tmp_path):
    path, folder = godot_export.export(e, tmp_path / "mi efecto", TEXTURES, sound.shared())
    text = path.read_text(encoding="utf-8")
    assert text.count('type="GPUParticles3D"') == len(e["layers"])
    assert not re.search(r"\bnan\b|\binf\b", text)
    for l in e["layers"]:
        assert (folder / f"{l['texture']}.png").exists()
    assert text.count('type="AudioStreamPlayer3D"') == len(e["sounds"])
    for f in re.findall(r'path="([^"]+_sonidos/[^"]+)"', text):
        assert (tmp_path / f).stat().st_size > 500


def test_godot_export_hostile_names(tmp_path):
    e = model.new_effect('a"b/c:\\', layers=[model.new_layer('"'), model.new_layer('"')])
    text = godot_export.export(e, tmp_path / "x.tscn", TEXTURES)[0].read_text(encoding="utf-8")
    assert '[node name="abc" type="Node3D"]' in text and '"Capa 1"' in text and '"Capa 2"' in text


def test_hit_help_is_complete():
    from vfx.properties import HIT_PROPS
    for p in HIT_PROPS.values():
        assert all(len(t) > 12 for t in (p.help.what, p.help.how, p.help.when, p.help.up, p.help.down, p.help.perf, p.help.tip))


def test_combo_operations():
    e = model.new_effect(layers=[model.new_layer(emission="Ráfaga")])
    hit = prefabs.by_name("Corte de espada")
    pristine = copy.deepcopy(hit)
    a, = model.insert_hit(e, hit, 1.0, x=1.0, yaw=90, shake=.5)
    b = model.insert_hit(e, prefabs.by_name("Combo de 3 golpes"), 2.0)
    assert len(b) == 3 and hit == pristine and model.validate(e) == e
    model.move_hit(e, a, 0.0)
    assert next(h for h in e["hits"] if h["id"] == a)["time"] == 0
    assert all(l["delay"] >= 0 for l in e["layers"])
    model.remove_hit(e, a)
    assert len(e["hits"]) == 3
    with pytest.raises(ValueError):
        model.insert_hit(e, prefabs.by_name("Fogata"), 0)
    with pytest.raises(ValueError):
        for _ in range(20):
            model.insert_hit(e, prefabs.by_name("Torbellino estelar"), 0)
    assert model.validate(e) == e


def test_yaw_moves_layers_around_the_enemy():
    e = model.new_effect(layers=[model.new_layer(emission="Ráfaga")])
    p = model.new_effect(layers=[model.new_layer(emission="Ráfaga", pos_x=2)])
    model.insert_hit(e, p, 0, yaw=90)
    l = e["layers"][-1]
    assert (round(l["pos_x"], 6), round(l["pos_z"], 6), l["yaw"]) == (0, -2, 90)


@pytest.mark.parametrize("hits", ['3', '[4]', '[{"id": 1}, {"id": 1}]', '[{"id": 1, "shake": 9}]'])
def test_bad_hits(hits):
    with pytest.raises(ValueError):
        model.loads('{"layers": [{}], "hits": %s}' % hits)


def test_imported_assets_are_consistent():
    from PySide6.QtGui import QImage

    from vfx.properties import FLIPBOOKS, SURFACES, VARIANTS
    assert VARIANTS <= set(FLIPBOOKS) <= set(TEX)
    credits = (TEXTURES.parent / "CREDITOS.md").read_text(encoding="utf-8")
    for name, (cx, cy) in FLIPBOOKS.items():
        img = QImage(str(TEXTURES / f"{name}.png"))
        assert not img.isNull() and img.width() >= cx * 50 and img.height() >= cy * 50, name
    for file in filter(None, SURFACES.values()):
        assert (TEXTURES / f"{file}.png").exists() and file in credits
    # Todo lo que no genera make_textures.py debe estar acreditado.
    own = (TEXTURES.parent.parent / "tools" / "make_textures.py").read_text(encoding="utf-8")
    for p in TEXTURES.glob("*.png"):
        assert f'"{p.stem}"' in own or p.stem.split("_")[0] in ("forma", "borde", "bloques", "flor", "corona") or p.stem in credits, p.stem


def test_combine_portal_with_combo():
    e = copy.deepcopy(prefabs.by_name("Combo de 3 golpes"))
    n, hits = len(e["layers"]), len(e["hits"])
    portal = prefabs.by_name("Círculo de chispas")
    with pytest.raises(ValueError):
        model.insert_hit(e, portal, 0)
    assert model.insert_hit(e, portal, 0, x=2.0, strict=False) == []
    assert len(e["layers"]) == n + len(portal["layers"]) and len(e["hits"]) == hits
    assert all(l["hit"] == 0 for l in e["layers"][n:]) and e["duration"] >= portal["duration"]
    assert model.validate(e) == e


def test_paths_and_dragon():
    import numpy as np
    from vfx import paths, shaders
    for kind in paths.PATHS[1:]:
        assert 1.5 < paths.length(kind) < 20, kind
        if kind in paths.CLOSED:
            assert np.allclose(paths.point(kind, 0), paths.point(kind, 1), atol=1e-6)
    assert "PATHLIB" not in shaders.PARTICLE_VS and "SOLIDLIB" not in shaders.PARTICLE_FS
    a = np.load(TEXTURES.parent / "models" / "dragon.npy")
    assert a.shape[1] == 12 and len(a) % 3 == 0 and np.isfinite(a).all()
    assert np.abs(np.linalg.norm(a[:, 4:7].astype(float), axis=1) - 1).max() < .02
    obj = godot_export.model_obj(TEXTURES.parent / "models" / "dragon.npy")
    assert obj.count("\nf ") == len(a) // 3


@pytest.mark.parametrize("render", ["Cinta", "Modelo 3D", "Cubo", "Tornado"])
@pytest.mark.parametrize("path", ["Ninguna", "Infinito", "Ataque"])
def test_path_layers_export(render, path):
    e = model.new_effect("x", layers=[model.new_layer("c", render=render, path=path, dispersion=.5)])
    text, _, _ = godot_export.build(e, "t")
    assert ("dragon.obj" in text) == (render == "Modelo 3D") and "path_kind" in text
    assert "%(" not in text


def test_chroma_hit_reaches_godot():
    e = copy.deepcopy(prefabs.by_name("Cadena de Möbius"))
    assert max(h["chroma"] for h in e["hits"]) == 1
    assert "_prism(h[5])" in godot_export.build(e, "t")[0]


def test_v7_dragon_layers_become_models():
    e = model.new_effect("x")
    raw = copy.deepcopy(e)
    raw["layers"][0]["render"] = "Dragón"
    del raw["layers"][0]["model"], raw["camera"]
    v = model.validate(raw)
    assert v["layers"][0]["render"] == "Modelo 3D" and v["layers"][0]["model"] == "Dragón" and v["camera"] == []


def test_camera_shots():
    e = prefabs.by_name("Rayo solar orbital")
    assert model.camera_at(e["camera"], -1) == e["camera"][0][1:] and model.camera_at(e["camera"], 99) == e["camera"][-1][1:]
    assert model.validate(e)["camera"] == e["camera"]
    assert "cinematic_camera" in godot_export.build(e, "t")[0]
    for bad in ([[0, 1, 2]], [[0, 1, 2, 3, float("nan")]], "x", [[True, 1, 1, 1, 1]]):
        with pytest.raises(ValueError):
            model.validate(dict(copy.deepcopy(e), camera=bad))


@pytest.mark.parametrize("name", list(MODELS))
def test_models(name):
    import numpy as np
    file, _ = MODELS[name]
    a = np.load(TEXTURES.parent / "models" / f"{file}.npy")
    assert a.shape[1] == 12 and len(a) % 3 == 0 and np.isfinite(a).all() and set(a[:, 8]) <= set(range(8))
    e = model.new_effect("x", layers=[model.new_layer("c", render="Modelo 3D", model=name, gradient="Forma", mask="Gota")])
    assert f"{file}.obj" in godot_export.build(e, "t")[0]


def test_mask_and_shape_gradient_export():
    e = model.new_effect("x", layers=[model.new_layer("c", mask="Gota", gradient="Forma", texture="contornos")])
    text, textures, _ = godot_export.build(e, "t")
    assert "forma_gota" in textures and "shader_parameter/mask" in text and "spread" in text


def test_backdrop():
    """El fondo recomendado se guarda, se valida y no se exige en proyectos antiguos."""
    e = prefabs.by_name("Tajo de tinta")
    assert model.validate(e)["backdrop"] == "Fondo gris"
    assert model.validate({**e, "backdrop": "inventado"})["backdrop"] == ""
    assert model.validate({k: v for k, v in e.items() if k != "backdrop"})["backdrop"] == ""


def test_single_ink_slash_starts_on_time(tmp_path):
    """Una capa de una sola pieza no se ordena por profundidad: en Godot aparecería tarde respecto al filo."""
    path = tmp_path / "tajo.tscn"
    godot_export.export(prefabs.by_name("Tajo de tinta"), path, TEXTURES)
    text = path.read_text(encoding="utf-8")
    node = lambda n: text[text.index(f'[node name="{n}"'):].split("\n\n")[0]
    assert "draw_order" not in node("Cuerpo de tinta") and "draw_order" in node("Humo negro")


def test_particle_budget_exact_proportional_and_non_destructive():
    e = model.new_effect(layers=[model.new_layer(amount=n) for n in (1, 101, 201, 51)])
    e['layers'][3]['visible'] = False
    original = copy.deepcopy(e)
    got = model.particle_budget(e, 179)
    assert [l['amount'] for l in got['layers']] == [1, 51, 101, 26]
    assert e == original and got is not e and model.validate(got) == got
    restored = copy.deepcopy(got)
    for a, b in zip(restored['layers'], e['layers']):
        a['amount'] = b['amount']
    assert restored == e
    assert model.loads(model.dumps(got)) == got
    assert model.particle_budget(e, 4)['layers'][1]['amount'] == 1
    assert model.particle_budget(e, 500) == e
    for bad in (0, 3, 3.5, True, '10'):
        with pytest.raises(ValueError):
            model.particle_budget(e, bad)


def test_particle_budget_all_prefabs_and_export(tmp_path):
    for effect in prefabs.ALL:
        n = len(effect['layers'])
        total = sum(l['amount'] for l in effect['layers'])
        budget = max(n, total // 3)
        variant = model.particle_budget(effect, budget)
        assert sum(l['amount'] for l in variant['layers']) == budget
        assert all(1 <= a['amount'] <= b['amount'] for a, b in zip(variant['layers'], effect['layers']))
        assert model.validate(variant) == variant
    effect = model.new_effect(layers=[model.new_layer(amount=70), model.new_layer(amount=30)])
    variant = model.particle_budget(effect, 50)
    path, _ = godot_export.export(variant, tmp_path / 'variant.tscn', TEXTURES)
    assert sum(map(int, re.findall(r'^amount = (\d+)$', path.read_text(encoding='utf-8'), re.M))) == 50


def test_scale_middle_key_and_legacy_compatibility():
    layer = model.new_layer(size_start=.2, size_end=.4, size_ease=2)
    original = model.new_effect(layers=[layer])
    assert json.loads(model.dumps(original))["version"] == 10
    assert model.size_curve_at(layer, .5) == pytest.approx(.35)
    # Legacy projects have no mid fields; loading supplies disabled defaults.
    raw = copy.deepcopy(original)
    for k in ("size_mid_at", "size_mid"):
        raw["layers"][0].pop(k)
    assert model.loads(json.dumps({"format": model.FORMAT, "version": 10, "effect": raw})) == original
    layer.update(size_mid_at=35, size_mid=2.4, size_ease=1)
    assert model.size_curve_at(layer, 0) == pytest.approx(.2)
    assert model.size_curve_at(layer, .35) == pytest.approx(2.4)
    assert model.size_curve_at(layer, 1) == pytest.approx(.4)
    assert model.size_curve_at(layer, .175) == pytest.approx(1.3)
    assert model.size_curve_at(layer, .675) == pytest.approx(1.4)
    assert json.loads(model.dumps(original))["version"] == 11
    assert model.loads(model.dumps(original)) == original
    pts = model.size_curve_points(layer)
    assert len(pts) == 65 and all(a[0] < b[0] for a,b in zip(pts,pts[1:]))
    assert any(t == .35 and v == pytest.approx(2.4) for t,v in pts)
    layer.update(size_mid=0, size_mid_at=1)
    assert model.size_curve_at(layer, .01) == pytest.approx(0)
    assert all(0 <= v <= 10 for _,v in model.size_curve_points(layer))
    layer.update(size_mid_at=95)
    assert model.size_curve_at(layer,.95) == pytest.approx(0)


def test_pulse_example_and_godot_three_point_curve(tmp_path):
    effect = model.pulse_example()
    assert model.validate(effect) == effect
    assert len(effect["steps"]) >= 3 and len(effect["layers"]) == 4
    assert model.loads(model.dumps(effect)) == effect
    layer = effect["layers"][0]
    disabled = dict(layer, size_mid_at=0)
    assert model.layer_cost(layer) > model.layer_cost(disabled)
    scene, _ = godot_export.export(effect, tmp_path / "pulse.tscn", TEXTURES)
    text = scene.read_text(encoding="utf-8")
    assert 'point_count = 65' in text
    assert re.search(r'Vector2\(0\.35, 1(?:\.0+)?\)', text)
    assert text.count('type="GPUParticles3D"') == 4
