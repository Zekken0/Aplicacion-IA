import copy
import math

import numpy as np
import pytest

from vfx import model, prefabs, sound, soundtrack
from vfx.guides import help_html
from vfx.properties import SOUND_PROPS

L = sound.shared()


def effect(*sounds, duration=2.0, hits=()):
    e = model.new_effect(layers=[model.new_layer(emission="Ráfaga")], duration=duration)
    e["sounds"], e["hits"] = list(sounds), list(hits)
    return e


def test_library_is_complete_and_credited():
    assert len(L.clips) >= 350 and len(L.families) >= 85
    credits = (L.folder.parent / "CREDITOS.md").read_text(encoding="utf-8")
    source = (L.folder.parent.parent / "tools" / "import_sounds.py").read_text(encoding="utf-8")
    for line in credits.split("## Sonidos")[1].splitlines():
        if line.startswith("| ") and "Paquete" not in line:
            assert line.split("|")[1].strip() + "/" in source
    for f in L.families:
        assert f["description"] and f["clips"]
        for c in f["clips"]:
            assert (L.folder / c["file"]).stat().st_size > 500 and 0 <= c["peak"] <= c["seconds"]


@pytest.mark.parametrize("p", SOUND_PROPS.values(), ids=lambda p: p.key)
def test_sound_help(p):
    h = p.help
    assert all(len(t) > 12 for t in (h.what, h.how, h.when, h.up, h.down, h.perf, h.tip)) and "¿Cómo afecta al rendimiento" in help_html(p)
    for v in (p.default, *p.samples):
        model.check(p, v)


@pytest.mark.parametrize("name", list(sound.RECIPES))
def test_recipes_peak_at_the_hit(name):
    e = effect(*sound.build(L, name, 1.2), duration=3)
    model.validate(e)
    x = sound.mixdown(e, L)
    assert np.isfinite(x).all() and .03 < np.abs(x).max() <= 1
    if not name.startswith("Ambiente"):
        assert abs(sound.strongest(x) - 1.2) < .09


@pytest.mark.parametrize("e", prefabs.ALL, ids=lambda e: e["name"])
def test_every_prefab_sounds(e):
    assert e["sounds"], "sin sonido"
    ids = {h["id"] for h in e["hits"]}
    for s in e["sounds"]:
        assert all(c in L.clips for c in s["clips"]) and (s["hit"] == 0 or s["hit"] in ids) and s["time"] <= e["duration"]
        assert (s["mode"] == "Bucle") <= all(L.clips[c]["loop"] for c in s["clips"])
    # Todo golpe con sacudida apreciable debe oírse cerca de su instante.
    for h in e["hits"]:
        if h["shake"] >= .25:
            assert any(abs(s["time"] - h["time"]) <= .17 for s in e["sounds"]), h["name"]
    assert np.abs(sound.mixdown(e, L)).max() > .02


def test_events_fire_once_per_cycle_and_align_the_peak():
    s = model.new_sound(["trueno/1"], time=1.5, pitch_random=0, volume_random=0)
    e = effect(s, duration=2)
    peak = L.clips["trueno/1"]["peak"]
    assert peak > .3
    fired, t = [], 0.0
    while t < 6:
        for i, clip, pitch, gain, skip in sound.events(e, t, t + .016, L, t == 0):
            fired.append(t)
            assert (i, clip, skip) == (0, "trueno/1", 0)
        t += .016
    assert len(fired) == 3 and all(abs(f % 2 - (1.5 - peak)) < .02 for f in fired)
    # En cámara lenta el sonido no se estira: hay que adelantarlo menos segundos de efecto.
    assert sound.choose(s, 0, 0, L, .25)[3] == pytest.approx(1.5 - peak * .25)
    # Si no cabe antes del inicio, se salta el comienzo del archivo.
    s["time"] = 0.0
    assert sound.events(e, 0, .001, L, True)[0][4] == pytest.approx(peak)


def test_voice_loop_length_and_fades():
    x = np.ones(1000, np.float32)
    v = sound.Voice(x, 1, .5, True, 0, .01, 0)
    assert len(v.render(5000)) == 5000 and v.render(5000).max() == pytest.approx(.5)
    v.stop(.01)
    tail = v.render(1000)
    assert tail[0] > .45 and tail[-1] == 0 and v.render(10) is None
    v = sound.Voice(x, 2, 1, False, .005, .001, 0)
    y = v.render(600)
    assert y[0] == 0 and y[300] == pytest.approx(1) and y[-1] == 0 and v.render(1) is None


def test_player_without_device_and_with_one(monkeypatch):
    p = sound.Player(L)
    monkeypatch.setattr(sound.Player, "open", lambda self: False)
    e = copy.deepcopy(prefabs.by_name("Hoguera realista"))
    p.advance(e, 0, .1, True)
    assert not p.voices
    monkeypatch.setattr(sound.Player, "open", lambda self: True)
    p.advance(e, 0, .1, True)
    p.advance(e, 3.9, 8.1)
    assert len(p.voices) == 1                       # el bucle no se acumula entre ciclos
    out = p.mix(44100)
    assert out.dtype == np.float32 and len(out) == 88200 and np.abs(out).max() > .01
    p.muted = True
    assert np.abs(p.mix(100)).max() == 0
    p.silence()
    p.mix(44100)
    p.mix(10)
    assert not p.voices
    for _ in range(80):
        p.audition("tajo_rapido/1")
    assert len(p.voices) <= sound.MAX_VOICES


def test_import_own_sound(tmp_path):
    lib = sound.Library(L.folder)
    t = np.arange(22050) / 44100
    sound.write_wav(tmp_path / "Mi golpe.wav", np.where(t > .25, np.sin(t * 2000), .01).astype(np.float32))
    a, b = lib.import_file(tmp_path / "Mi golpe.wav"), lib.import_file(tmp_path / "Mi golpe.wav")
    assert a != b and lib.clips[a]["peak"] == pytest.approx(.25, abs=.03)
    (tmp_path / "malo.wav").write_bytes(b"no es audio")
    (tmp_path / "x.txt").write_text("x")
    for bad in ("malo.wav", "x.txt"):
        with pytest.raises(ValueError):
            lib.import_file(tmp_path / bad)
    assert len(sound.Library(L.folder).own) == 2
    assert sound.choose(model.new_sound(["mio/ya_no_esta.wav"]), 0, 0, lib) is None


def test_combo_operations_move_sounds():
    e = effect(duration=1)
    ident = model.insert_hit(e, prefabs.by_name("Tajo cargado"), 1.0)[0]
    mine = [s for s in e["sounds"] if s["hit"] == ident]
    before = [s["time"] for s in mine]
    assert mine and min(before) >= 1
    h = next(h for h in e["hits"] if h["id"] == ident)
    model.move_hit(e, ident, h["time"] + .5)
    assert [s["time"] for s in mine] == pytest.approx([t + .5 for t in before])
    model.validate(e)
    model.remove_hit(e, ident)
    assert not [s for s in e["sounds"] if s["hit"] == ident]


@pytest.mark.parametrize("bad", ['3', '[4]', '[{"clips": []}]', '[{"clips": [5]}]', '[{"clips": ["a"], "volume": 90}]', '[{"clips": ["a"], "mode": "x"}]'])
def test_bad_sounds(bad):
    with pytest.raises(ValueError):
        model.loads('{"layers": [{}], "sounds": %s}' % bad)


def test_auto_respects_original():
    e = copy.deepcopy(prefabs.by_name("Torbellino estelar"))
    old = copy.deepcopy(e)
    new = soundtrack.auto(e, L)
    assert e == old and len(new) <= 40 and {s["hit"] for s in new} >= {h["id"] for h in e["hits"] if h["shake"] >= .25}
    assert not math.isnan(sum(s["volume"] for s in new))
