"""Convierte los recursos CC0 descargados al formato de la app.

Uso:  python tools/import_assets.py <carpeta de descargas>
Espera las subcarpetas unity/, kenney/, oga/ y acg/ con los .zip originales
(las direcciones están en data/CREDITOS.md). Necesita numpy, scipy y pillow.
"""
import io
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "data" / "textures"


def load(pack, end):
    with zipfile.ZipFile(SRC / pack) as z:
        name = next(n for n in sorted(z.namelist(), key=len) if n.endswith(end) and "__MACOSX" not in n)
        im = Image.open(io.BytesIO(z.read(name)))
        im.load()
        return im


def rgba(im):
    return np.asarray(im.convert("RGBA")).astype(float) / 255


def save(name, lum, a, size=None):
    """lum: HxW (gris) o HxWx3 (color). Rellena el color bajo lo transparente para evitar halos."""
    lum = np.dstack([lum] * 3) if lum.ndim == 2 else lum
    arr = (np.clip(np.dstack([lum, a]), 0, 1) * 255 + .5).astype(np.uint8)
    im = Image.fromarray(arr, "RGBA")
    if size:
        # se reduce con alfa premultiplicado y después se deshace
        p = arr.astype(float) / 255
        p[..., :3] *= p[..., 3:]
        ch = [Image.fromarray(p[..., i].astype(np.float32), "F").resize(size, Image.LANCZOS) for i in range(4)]
        p = np.dstack([np.asarray(c) for c in ch])
        p[..., :3] /= np.maximum(p[..., 3:], .004)
        im = Image.fromarray((np.clip(p, 0, 1) * 255 + .5).astype(np.uint8), "RGBA")
    if np.ptp(np.asarray(im)[..., :3], axis=2).max() < 3:
        im = im.convert("LA")
    im.save(OUT / f"{name}.png", optimize=True)


def unity(name, pack, mode, size=None, luz=1.0):
    d = rgba(load(f"unity/{pack}-flipbooks.zip", ".tga"))
    c, a = d[..., :3], d[..., 3]
    if mode == "color":
        return save(name, c, a, size)
    top = c.max(2)
    if mode == "fuego":          # sin alfa propio o con él: la luz decide la forma
        a = np.clip(top * 1.25, 0, 1) * (a if a.min() < .5 else 1)
        lum = np.clip(c @ [.45, .45, .10] / np.maximum(top, .05) * top ** .5 * 1.05, 0, 1) ** (1 / luz) * (.55 + .45 * luz)
        return save(name, lum, a, size)
    lum = c @ [.33, .34, .33]    # humo: gris normalizado para poder teñirlo
    ref = np.percentile(lum[a > .3], 97)
    save(name, np.clip(lum / ref, 0, 1) ** .8, a, size)


def gray(im):
    d = rgba(im)
    return d[..., :3].max(2) * d[..., 3]


def kenney(n):
    return np.asarray(Image.fromarray(gray(load("kenney/pp.zip", f"/{n}.png")).astype(np.float32), "F").resize((256, 256), Image.LANCZOS)).clip(0, 1)


def fade(a, w=.05):
    n = a.shape[0]
    x = np.abs((np.arange(n) + .5) / n * 2 - 1)
    m = np.clip((1 - x) / w, 0, 1)
    return a * m[:, None] * m[None]


def flip(name, frames, cols):
    rows = -(-len(frames) // cols)
    h, w = frames[0].shape[:2]
    out = np.zeros((rows * h, cols * w) + frames[0].shape[2:])
    for i, f in enumerate(frames):
        r, c = divmod(i, cols)
        out[r * h:r * h + h, c * w:c * w + w] = f
    if out.ndim == 3:
        save(name, out[..., :3], out[..., 3])
    else:
        save(name, np.ones_like(out), out)


def surface(name, asset, glow=False, color=1.0):
    im = np.asarray(load(f"acg/{asset}.zip", "_Color.jpg").convert("RGB").resize((512, 512), Image.LANCZOS)).astype(float) / 255
    g = im.mean(2, keepdims=True)
    im = g + (im - g) * color
    # Se iguala el brillo medio para que el tinte de la capa mande.
    im = np.clip(im * (.5 / max(im.mean(), .05)), 0, 1)
    a = np.zeros((512, 512))
    if glow:
        e = np.asarray(load(f"acg/{asset}.zip", "_Emission.jpg").convert("RGB").resize((512, 512), Image.LANCZOS)).astype(float) / 255
        a = e.max(2)
    arr = (np.dstack([im, a]) * 255 + .5).astype(np.uint8)
    im = Image.fromarray(arr, "RGBA") if glow else Image.fromarray(arr[..., :3], "RGB")
    im.save(OUT / f"{name}.png", optimize=True)


def leaves(name, assets):
    found = []
    for asset in assets:
        c = np.asarray(load(f"acg/{asset}.zip", "_Color.jpg").convert("RGB")).astype(float) / 255
        o = np.asarray(load(f"acg/{asset}.zip", "_Opacity.jpg").convert("L")).astype(float) / 255
        lab, n = ndimage.label(ndimage.binary_opening(o > .5, iterations=2))
        boxes = sorted(((s[0].stop - s[0].start) * (s[1].stop - s[1].start), i, s) for i, s in enumerate(ndimage.find_objects(lab), 1))[::-1][:4]
        for _, i, s in boxes:
            m = np.where(ndimage.binary_dilation(lab[s] == i, iterations=2), o[s], 0)
            p = np.dstack([c[s] * m[..., None], m])
            k = max(p.shape[:2]) + 8
            q = np.zeros((k, k, 4))
            y, x = (k - p.shape[0]) // 2, (k - p.shape[1]) // 2
            q[y:y + p.shape[0], x:x + p.shape[1]] = p
            q = np.dstack([np.asarray(Image.fromarray(q[..., j].astype(np.float32), "F").resize((180, 180), Image.LANCZOS)) for j in range(4)])
            q[..., :3] /= np.maximum(q[..., 3:], .02)
            found.append(q.clip(0, 1))
    flip(name, found[:8], 4)


def main():
    # ------------------------------------------------ Unity Labs (Houdini)
    unity("explosion_real", "Explosion02HD", "color", (1500, 1500))
    unity("explosion_sucia", "Explosion01", "color")
    unity("humo_explosion", "Explosion01-light-nofire", "humo")
    unity("bola_fuego", "FireBall01", "fuego", luz=.62)   # muy saturada en origen
    unity("nebulosa", "FireBall02", "fuego")
    unity("llama_grande", "Flame02", "fuego", (1536, 768))
    unity("llama_real", "SmallFlame01", "fuego", (1536, 768))
    unity("llama_hueca", "Flame03-hollow", "fuego", (1536, 768))
    unity("nube_real", "Cloud01", "humo")
    unity("humo_columna", "DiscSmoke01", "humo", (1536, 768))
    unity("humo_vela", "CandleSmoke01", "humo")
    unity("humo_fino", "WispySmoke01", "humo")
    unity("jirones", "WispySmoke03b", "humo")
    # ------------------------------------------------------------- Kenney
    for name, n in dict(sello_estrella="magic_03", sello_sol="magic_04", constelacion="magic_02", pentagono="magic_01", fogonazo="muzzle_01",
                        fogonazo_suave="muzzle_02", quemadura="scorch_02", estallido="scorch_03", aranazo="scratch_01", anillo_humo="smoke_10",
                        estrella_fina="star_08", estrella_mira="star_07", brillo_lente="star_09", corazon="symbol_01", estrella_solida="symbol_02",
                        hilo_energia="trace_03", estela_humeante="trace_05", remolino="twirl_03", remolino_suave="twirl_01", brasero="fire_01",
                        halo_doble="circle_03", energia_suave="light_01").items():
        a = fade(kenney(n))
        save(name, np.ones_like(a), a)
    flip("velos", [fade(kenney(f"flame_0{i}")) for i in (1, 2, 3, 4)], 2)
    flip("chispazos", [fade(kenney(f"spark_0{i}")) for i in (1, 2, 3, 4)], 2)
    flip("humo_variado", [fade(kenney(f"smoke_0{i}")) for i in (4, 5, 6, 7, 8, 1, 2, 3)], 4)
    flip("tierra_suelta", [fade(kenney(f"dirt_0{i}")) for i in (1, 2, 3, 1)], 2)
    a = np.rot90(kenney("spark_07"))
    save("haz_electrico", np.ones_like(a), a)
    # ------------------------------------------------------- OpenGameArt
    for k, name in ((4, "sello_luna"), (5, "sello_heptagono"), (6, "sello_flor"), (7, "sello_octogono")):
        g = 255 - np.asarray(load("oga/circles.zip", f"circle{k}.png").convert("RGBA").convert("L").resize((512, 512), Image.LANCZOS))
        im = Image.fromarray(g)
        a = g / 255 + np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))) / 255 * .7 + np.asarray(im.filter(ImageFilter.GaussianBlur(6))) / 255 * 1.1
        save(name, np.ones_like(a), a.clip(0, 1))
    bolts = []
    for n in ("lightning.png", "lightning_1.png", "lightning_2.png", "lightning3.png"):
        a = np.rot90(gray(load("oga/lightning.zip", n).resize((512, 128), Image.LANCZOS)))
        x = np.abs((np.arange(128) + .5) / 64 - 1)
        bolts.append(a * np.clip((1 - x) / .12, 0, 1))
    flip("rayo_grueso", bolts, 4)
    for n, name in (("Lunge Thrust.png", "zarpazo_dragon"), ("Slash Gradual.png", "cortes_multiples")):
        im = load("oga/slashes.zip", n).convert("RGBA")
        k = max(im.size)
        sq = Image.new("RGBA", (k, k), (255, 255, 255, 0))
        sq.paste(im, ((k - im.width) // 2, (k - im.height) // 2))
        d = rgba(sq.resize((384, 384), Image.LANCZOS))
        save(name, np.ones(d.shape[:2]), fade(d[..., 3] * (.35 + .65 * d[..., :3].max(2))))
    # --------------------------------------------------------- ambientCG
    surface("sup_roca", "Rock030", color=.5)
    surface("sup_roca_oscura", "Rock058", color=.4)
    surface("sup_tierra", "Ground068", color=.3)
    surface("sup_lava", "Lava004", True)
    surface("sup_hielo", "Ice002", color=.35)
    surface("sup_nieve", "Snow006")
    leaves("hojas_reales", ("LeafSet014", "LeafSet024"))


if __name__ == "__main__":
    main()
    print(len(list(OUT.glob("*.png"))), "texturas,", sum(p.stat().st_size for p in OUT.glob("*.png")) // 1024, "KB")
