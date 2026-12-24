"""Piezas comunes: mallas con UV y huesos, GLB animado y renders con bob.

Ejes: X izquierda del animal, Y arriba, Z hacia delante. Metros.
"""
import io, json, struct, subprocess
from pathlib import Path
import numpy as np
from PIL import Image


def interp(x, xs, ys):
    """Interpolacion monotona (sin rebotes) de una curva."""
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(xs, ys, axis=0)(np.clip(x, xs[0], xs[-1]))


def tabla(xs, ys, n=3000):
    """interp() precalculada: para llamarla miles de veces."""
    g = np.linspace(xs[0], xs[-1], n); y = interp(g, np.asarray(xs, float), np.asarray(ys, float))
    return lambda x: np.interp(x, g, y)


def lineal(c):
    """sRGB -> lineal (los colores por vertice de glTF son lineales)."""
    return np.asarray(c, float) ** 2.2


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ruido(h, w, escala, semilla=0, octavas=4):
    """Ruido suave de 0 a 1 que se repite en horizontal y vertical."""
    from scipy.ndimage import zoom
    r = np.random.default_rng(semilla)
    out, amp, tot = np.zeros((h, w)), 1.0, 0.0
    for o in range(octavas):
        gy, gx = max(2, int(escala[0] * 2 ** o)), max(2, int(escala[1] * 2 ** o))
        g = np.pad(r.random((gy, gx)), 2, mode="wrap")
        z = zoom(g, (h / gy, w / gx), order=1, mode="nearest", grid_mode=True)
        oy, ox = int(2 * h / gy), int(2 * w / gx)
        out += amp * z[oy:oy + h, ox:ox + w]
        tot += amp
        amp *= 0.5
    return out / tot


def color(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0


def rejilla(nu, nv):
    """Caras de una rejilla de nu x nv puntos (fila por fila)."""
    i = np.arange((nu - 1) * nv).reshape(nu - 1, nv)[:, :-1].ravel()
    return np.concatenate([np.c_[i, i + 1, i + nv + 1], np.c_[i, i + nv + 1, i + nv]])


class Malla:
    """Una malla por material: v, uv, caras, y pesos de hasta 4 huesos."""

    def __init__(self, hacia_fuera=False):
        """hacia_fuera: orienta cada pieza cerrada para que se vea su cara exterior."""
        self.fuera = hacia_fuera
        self.v, self.t, self.f, self.j, self.w, self.n = [], [], [], [], [], 0
        self.nor, self.col = [], []

    def add(self, v, uv, f, j, w, nor=None, col=None):
        """nor: normales propias; col: color lineal que multiplica la textura (en todas las piezas o en ninguna)."""
        v = np.asarray(v, float)
        j, w = np.asarray(j), np.asarray(w, float)
        f = np.asarray(f)
        if self.fuera:
            fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            if (fn * (v[f].mean(1) - v.mean(0) if nor is None else np.asarray(nor)[f].mean(1))).sum() < 0: f = f[:, ::-1]
        if j.ndim == 1:
            j, w = np.tile(j, (len(v), 1)), np.tile(w, (len(v), 1))
        jj, ww = np.zeros((len(v), 4), int), np.zeros((len(v), 4))
        jj[:, :j.shape[1]], ww[:, :w.shape[1]] = j, w
        self.v.append(v); self.t.append(np.asarray(uv, float)); self.f.append(np.asarray(f) + self.n)
        self.j.append(jj); self.w.append(ww / ww.sum(1, keepdims=True)); self.n += len(v)
        self.nor.append(None if nor is None else nor / np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-12))
        if col is not None: self.col.append(np.broadcast_to(col, v.shape))

    def normales(self, v, f):
        """Las propias donde se dieron; calculadas en las demas piezas."""
        n = normales(v, f); i = 0
        for q, p in zip(self.nor, self.v):
            if q is not None: n[i:i + len(p)] = q
            i += len(p)
        nulas = np.linalg.norm(n, axis=1) < .5; n[nulas] = (0, 1, 0); return n        # caras degeneradas en las puntas

    def cerrar(self):
        return tuple(np.concatenate(a) for a in (self.v, self.t, self.f, self.j, self.w))


def normales(v, f):
    """Normales suaves; une vertices que comparten posicion (costuras de UV)."""
    _, inv = np.unique(np.round(v, 6), axis=0, return_inverse=True)
    inv = inv.ravel()
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    acc = np.zeros((inv.max() + 1, 3))
    for k in range(3):
        np.add.at(acc, inv[f[:, k]], fn)
    n = acc[inv]
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


# ---------- huesos ----------

def quat(R):
    from scipy.spatial.transform import Rotation
    return Rotation.from_matrix(R).as_quat()


def rot(eje, ang):
    from scipy.spatial.transform import Rotation
    return Rotation.from_rotvec(np.asarray(eje, float) * ang).as_matrix()


class Esqueleto:
    def __init__(self):
        self.nombre, self.padre, self.pos = [], [], []

    def add(self, nombre, padre, pos):
        self.nombre.append(nombre)
        self.padre.append(-1 if padre is None else self.nombre.index(padre))
        self.pos.append(np.asarray(pos, float))
        return len(self.pos) - 1

    def mundo(self, rots, tras):
        """rots {i: matriz local}, tras {i: desplazamiento local} -> (R, p) por hueso."""
        R, p = [], []
        for i, pa in enumerate(self.padre):
            r = rots.get(i, np.eye(3)); d = tras.get(i, np.zeros(3))
            if pa < 0:
                R.append(r); p.append(self.pos[i] + d)
            else:
                R.append(R[pa] @ r); p.append(p[pa] + R[pa] @ (self.pos[i] - self.pos[pa] + d))
        return np.array(R), np.array(p)

    def deformar(self, v, j, w, rots, tras):
        R, p = self.mundo(rots, tras)
        P = np.array(self.pos)
        out = np.zeros_like(v)
        for k in range(4):
            jj = j[:, k]
            out += w[:, k:k + 1] * (np.einsum("nij,nj->ni", R[jj], v - P[jj]) + p[jj])
        return out


# ---------- GLB ----------

def png(a, calidad=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    b = io.BytesIO()
    if calidad:
        im.convert("RGB").save(b, "JPEG", quality=calidad); return b.getvalue(), "image/jpeg"
    im.save(b, "PNG", optimize=True); return b.getvalue(), "image/png"


def enteros(w):
    """Pesos en 8 bits que suman 255 justo."""
    q = np.round(w * 255).astype(int); i = np.arange(len(q)); q[i, w.argmax(1)] += 255 - q.sum(1)
    return q.astype(np.uint8)


def guardar_glb(ruta, partes, esq, clips, fps=24):
    """partes: {nombre: (Malla, material)}; clips: {nombre: [(rots, tras), ...]}."""
    bin_, vistas, acc = bytearray(), [], []

    def vista(b, target=None):
        while len(bin_) % 4: bin_.append(0)
        d = {"buffer": 0, "byteOffset": len(bin_), "byteLength": len(b)}
        if target: d["target"] = target
        bin_.extend(b); vistas.append(d); return len(vistas) - 1

    def dato(a, ct, tipo, target=None, lim=False, nor=False):
        d = {"bufferView": vista(a.tobytes(), target), "componentType": ct, "count": len(a), "type": tipo}
        if lim: d["min"], d["max"] = np.atleast_1d(a.min(0)).tolist(), np.atleast_1d(a.max(0)).tolist()
        if nor: d["normalized"] = True
        acc.append(d); return len(acc) - 1

    nh = len(esq.pos)
    nodos = []
    for i, pa in enumerate(esq.padre):
        o = esq.pos[pa] if pa >= 0 else np.zeros(3)
        n = {"name": esq.nombre[i], "translation": (esq.pos[i] - o).tolist()}
        h = [k for k, q in enumerate(esq.padre) if q == i]
        if h: n["children"] = h
        nodos.append(n)
    ibm = np.tile(np.eye(4, dtype=np.float32), (nh, 1, 1))
    ibm[:, 3, :3] = -np.array(esq.pos)
    imgs, texs, mats, meshes, raices = [], [], [], [], [0]

    def textura(a, q=None):
        b, mime = png(a, q)
        imgs.append({"bufferView": vista(b), "mimeType": mime}); texs.append({"source": len(imgs) - 1, "sampler": 0})
        return {"index": len(texs) - 1}

    for nombre, (m, mat) in partes.items():
        v, t, f, j, w = m.cerrar()
        pbr = {"metallicFactor": mat.get("metal", 0.0), "roughnessFactor": mat.get("rugoso", 0.6)}
        if "tex" in mat: pbr["baseColorTexture"] = textura(mat["tex"], None if mat["tex"].shape[2] in (2, 4) else 92)
        else: pbr["baseColorFactor"] = [float(c) for c in np.asarray(mat["color"]) ** 2.2] + [1.0]
        d = {"name": nombre, "pbrMetallicRoughness": pbr, "doubleSided": mat.get("doble", False)}
        if "tex" in mat and mat["tex"].shape[2] in (2, 4): d["alphaMode"], d["alphaCutoff"] = "MASK", 0.4
        mats.append(d)
        idx = f.astype(np.uint16 if len(v) < 65536 else np.uint32).ravel()
        at = {"POSITION": dato(v.astype(np.float32), 5126, "VEC3", 34962, True),
              "NORMAL": dato(m.normales(v, f).astype(np.float32), 5126, "VEC3", 34962),
              "TEXCOORD_0": dato(t.astype(np.float32), 5126, "VEC2", 34962) if t.min() < 0 or t.max() > 1 else dato(np.round(t * 65535).astype(np.uint16), 5123, "VEC2", 34962, nor=True),
              "JOINTS_0": dato(j.astype(np.uint8), 5121, "VEC4", 34962),
              "WEIGHTS_0": dato(enteros(w), 5121, "VEC4", 34962, nor=True)}
        if m.col: at["COLOR_0"] = dato(np.round(np.clip(np.c_[np.concatenate(m.col), np.ones(m.n)], 0, 1) * 65535).astype(np.uint16), 5123, "VEC4", 34962, nor=True)
        meshes.append({"name": nombre, "primitives": [{"attributes": at, "indices": dato(idx, 5123 if idx.dtype == np.uint16 else 5125, "SCALAR", 34963), "material": len(mats) - 1}]})
        nodos.append({"name": nombre, "mesh": len(meshes) - 1, "skin": 0}); raices.append(len(nodos) - 1)
    anims = []
    for cn, cuadros in clips.items():
        tt = dato((np.arange(len(cuadros)) / fps).astype(np.float32), 5126, "SCALAR", None, True)
        sam, can = [], []
        for i in range(nh):
            if any(i in r for r, _ in cuadros):
                q = np.array([quat(r.get(i, np.eye(3))) for r, _ in cuadros])
                for k in range(1, len(q)):
                    if q[k] @ q[k - 1] < 0: q[k] *= -1
                sam.append({"input": tt, "output": dato(q.astype(np.float32), 5126, "VEC4")}); can.append({"sampler": len(sam) - 1, "target": {"node": i, "path": "rotation"}})
            if any(i in d for _, d in cuadros):
                base = np.array(nodos[i]["translation"])
                q = np.array([base + d.get(i, np.zeros(3)) for _, d in cuadros])
                sam.append({"input": tt, "output": dato(q.astype(np.float32), 5126, "VEC3")}); can.append({"sampler": len(sam) - 1, "target": {"node": i, "path": "translation"}})
        anims.append({"name": cn, "samplers": sam, "channels": can})
    g = {"asset": {"version": "2.0", "generator": "Aureus Fauna"}, "scene": 0, "scenes": [{"nodes": raices}], "nodes": nodos,
         "meshes": meshes, "materials": mats, "skins": [{"joints": list(range(nh)), "skeleton": 0, "inverseBindMatrices": dato(ibm.reshape(nh, 16), 5126, "MAT4")}]}
    if anims: g["animations"] = anims
    if texs: g["textures"], g["images"], g["samplers"] = texs, imgs, [{"wrapS": 10497, "wrapT": 10497, "magFilter": 9729, "minFilter": 9987}]
    while len(bin_) % 4: bin_.append(0)
    g.update(accessors=acc, bufferViews=vistas, buffers=[{"byteLength": len(bin_)}])
    js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    Path(ruta).write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack("<II", len(js), 0x4E4F534A) + js
                           + struct.pack("<II", len(bin_), 0x004E4942) + bytes(bin_))


# ---------- render con bob ----------

def escribir_obj(ruta, v, t, f):
    with open(ruta, "w") as o:
        for a in v: o.write(f"v {a[0]:.6f} {-a[2]:.6f} {a[1]:.6f}\n")     # bob: Z arriba, mira a -Y
        for a in t: o.write(f"vt {a[0]:.5f} {1 - a[1]:.5f}\n")
        for a in f + 1: o.write(f"f {a[0]}/{a[0]} {a[1]}/{a[1]} {a[2]}/{a[2]}\n")


def escena_bob(carpeta, nombre, partes, esq, pose, escena):
    """Escribe OBJ + texturas + script de bob para una pose."""
    c = Path(carpeta); c.mkdir(parents=True, exist_ok=True)
    lin = []
    for k, (m, mat) in partes.items():
        v, t, f, j, w = m.cerrar()
        escribir_obj(c / f"{nombre}_{k}.obj", esq.deformar(v, j, w, *pose), t, f)
        if "tex" in mat:
            tx = c / f"tex_{k}.png"
            if not tx.exists(): Image.fromarray((np.clip(mat["tex"][..., :3], 0, 1) * 255).astype(np.uint8)).save(tx)
            col = f'texture="tex_{k}.png"'
        else:
            col = "color=(%.3f,%.3f,%.3f)" % tuple(mat["color"])
        lin.append(f'{k} = load("{nombre}_{k}.obj") | smooth({mat.get("suave", 80)}) | mat("m_{k}", {col}, roughness={mat.get("rugoso", .6)}, metallic={mat.get("metal", 0.0)}, clearcoat={mat.get("barniz", 0.0)}, wear=0)')
    (c / f"{nombre}.pipe").write_text("\n".join(lin) + "\n" + escena)
    return c / f"{nombre}.pipe"


def bob(binario, script, png_, *args):
    r = subprocess.run([binario, "eval", "-q", "--render", str(png_), *args, script.name], cwd=script.parent, capture_output=True, text=True)
    if r.returncode or not Path(png_).exists(): raise RuntimeError(r.stderr + r.stdout)
    return r.stderr
