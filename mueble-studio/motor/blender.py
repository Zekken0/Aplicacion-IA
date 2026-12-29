"""Acabado en Blender. Lo ejecuta la aplicación, sin ventana:
blender --background --factory-startup --python blender.py -- <carpeta con entrada.zip>
Lee los GLB de entrada.zip según trabajo.json y deja el resultado en salida.zip (o en trabajo["blend"])."""
import hashlib, json, math, os, struct, sys, zipfile
import bmesh, bpy
import numpy as np
from mathutils import Matrix, Vector

WORK = sys.argv[sys.argv.index('--') + 1]
SRC, OUT = zipfile.ZipFile(os.path.join(WORK, 'entrada.zip')), os.path.join(WORK, 'salida')
JOB = json.loads(SRC.read('trabajo.json'))
MOTOR, TEX = JOB['motor'], os.path.join(OUT, 'texturas')
os.makedirs(TEX, exist_ok=True)
scene = bpy.context.scene


def say(text):
    print('FHS:' + text, flush=True)


# ------------------------------------------------------------ lectura de GLB
KIND = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # de Y arriba a Z arriba


class Glb:
    def __init__(self, name):
        b = SRC.read(name)
        n = struct.unpack('<I', b[12:16])[0]
        self.j, self.bin = json.loads(b[20:20 + n]), memoryview(b)[28 + n:]
        self.mats = [self.material(m) for m in self.j.get('materials', [])]
        self.apart = None  # lista: recoge lo que se abre en vez de fundirlo con el resto

    def view(self, i):
        v = self.j['bufferViews'][i]
        return self.bin[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]

    def data(self, i):
        a = self.j['accessors'][i]
        w, t = WIDTH[a['type']], KIND[a['componentType']]
        return np.frombuffer(self.view(a['bufferView']), t, a['count'] * w, a.get('byteOffset', 0)).reshape(-1, w)

    def material(self, m):
        ref = m.get('extras', {}).get('ref')
        if ref in SENT:  # las texturas llegaron con otro nivel
            return SENT[ref]
        p = m.get('pbrMetallicRoughness', {})
        def picture(t):
            return bytes(self.view(self.j['images'][self.j['textures'][t['index']]['source']]['bufferView'])) if t else None
        k = m.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1)
        color = p.get('baseColorFactor', [1, 1, 1, 1])
        done = finish(m.get('name') or 'Material', tuple(color[:3]), color[3] if m.get('alphaMode') == 'BLEND' else 1,
                      p.get('roughnessFactor', 1), p.get('metallicFactor', 1), tuple(c * k for c in m.get('emissiveFactor', (0, 0, 0))),
                      picture(p.get('baseColorTexture')), picture(m.get('normalTexture')), picture(p.get('metallicRoughnessTexture')), picture(m.get('emissiveTexture')))
        if ref:
            SENT[ref] = done
        return done

    def prims(self, node, at=Matrix()):
        """(material, posiciones, normales, uv, índices, color) de un nodo y todo lo que cuelga de él."""
        n = self.j['nodes'][node]
        if 'grados' in n.get('extras', {}) and self.apart is not None:  # se abre: va aparte, ya abierto
            rest = at @ local(n)
            self.apart.append((n['name'], rest, rest @ motion(n['extras'])))
            for p in self.prims_of(node, self.apart[-1][2]):
                yield p + (len(self.apart),)
            return
        yield from self.prims_of(node, at @ local(n))

    def prims_of(self, node, at):
        n = self.j['nodes'][node]
        if 'mesh' in n:
            for p in self.j['meshes'][n['mesh']]['primitives']:
                a = p['attributes']
                P, N = self.data(a['POSITION']).astype(np.float64), self.data(a['NORMAL']).astype(np.float64)
                M = np.array(TO_BLENDER @ at)
                UV = self.data(a['TEXCOORD_0']).astype(np.float64) * (1, -1) + (0, 1) if 'TEXCOORD_0' in a else np.zeros((len(P), 2))
                I = self.data(p['indices']).reshape(-1) if 'indices' in p else np.arange(len(P))
                yield self.mats[p['material']] if 'material' in p else None, P @ M[:3, :3].T + M[:3, 3], N @ M[:3, :3].T, UV, I.reshape(-1, 3).astype(np.int64), self.data(a['COLOR_0'])[:, :3] / 255 if 'COLOR_0' in a else None
        for c in n.get('children', []):
            yield from self.prims(c, at)

    def roots(self):
        return self.j['scenes'][0]['nodes']


def motion(e):
    """Movimiento completo de una hoja, en sus propios ejes."""
    return Matrix.Rotation(math.radians(e['grados']), 4, Vector(e['eje'])) if e.get('eje') else Matrix.Translation(Vector(e['salto']))


def local(n):
    if 'matrix' in n:
        m = n['matrix']
        return Matrix([m[i::4] for i in range(4)])
    from mathutils import Quaternion
    x, y, z, w = n.get('rotation', (0, 0, 0, 1))
    return Matrix.LocRotScale(Vector(n.get('translation', (0, 0, 0))), Quaternion((w, x, y, z)), Vector(n.get('scale', (1, 1, 1))))


# ------------------------------------------------------------ materiales
FINISH, NAMES, BAKED, MAPS, SENT = {}, set(), set(), {}, {}


def unique(name):
    base = ''.join(c if c.isalnum() or c in ' -' else '_' for c in name).strip()[:40] or 'Material'
    k, i = base, 1
    while file_name(k).lower() in {file_name(n).lower() for n in NAMES}:  # Windows no distingue mayúsculas
        i += 1
        k = f'{base}_{i}'
    NAMES.add(k)
    return k


def to_srgb(v):
    v = np.clip(v, 0, 1)
    return np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)


def to_linear(v):
    return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


def file_name(name):
    import unicodedata
    return unicodedata.normalize('NFD', name).encode('ascii', 'ignore').decode().replace(' ', '_')


def save_image(name, px, data=False):
    """Guarda en texturas/ una matriz de alto × ancho × 4 ya codificada."""
    h, w = px.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(px.astype(np.float32).ravel())
    im.filepath_raw, im.file_format = os.path.join(TEX, file_name(name) + '.png'), 'PNG'
    im.save()
    im.source = 'FILE'
    return im


def load(image):
    path = os.path.join(WORK, 'origen.' + ('jpg' if image[:2] == b'\xff\xd8' else 'png'))
    with open(path, 'wb') as f:
        f.write(image)
    src = bpy.data.images.load(path)
    px = np.empty(src.size[0] * src.size[1] * 4, np.float32)
    src.pixels.foreach_get(px)
    px = px.reshape(src.size[1], src.size[0], 4)
    bpy.data.images.remove(src)
    return px


def packed(orm):
    """Rugosidad y metal en los canales que espera cada motor."""
    if MOTOR == 'Unity':  # rojo: metal, verde: sombra de contacto, alfa: lisura
        return np.dstack([orm[..., 2], orm[..., 0], np.zeros_like(orm[..., 0]), 1 - orm[..., 1]])
    return orm


def save_normal(name, px):
    if MOTOR == 'Unreal Engine':  # cuenta el verde hacia abajo
        px = px.copy()
        px[..., 1] = 1 - px[..., 1]
    return save_image(name, px, True)


SUFFIX = '_mascara' if MOTOR == 'Unity' else '_ORM'


def shared(image, name, normal):
    """El mismo relieve lo usan varios colores: se guarda una vez."""
    if not image:
        return None
    key = hashlib.sha1(image).digest()
    if key not in MAPS:
        px = load(image)
        MAPS[key] = save_normal(name + '_normal', px) if normal else save_image(name + SUFFIX, packed(px), True)
    return MAPS[key]


def finish(name, color, alpha, rough, metal, glow, image, normal, orm, lit=None):
    """Material sencillo que entienden todos los programas. El tinte va ya dentro de la textura."""
    key = (color, alpha, round(rough, 4), round(metal, 4), glow, hashlib.sha1((image or b'') + (normal or b'') + (orm or b'') + (lit or b'')).digest())
    if key in FINISH:
        return FINISH[key]
    name = unique(name)
    im = None
    if image:
        px = load(image)
        px[..., :3] = to_srgb(to_linear(px[..., :3]) * color)
        if alpha == 1:
            px[..., 3] = 1
        im = save_image(name, px)
    m = material(name, im, color, alpha, rough, metal, glow, shared(normal, name, True), shared(orm, name, False), save_image(name + '_luz', load(lit)) if lit else None)
    FINISH[key] = m
    return m


def material(name, image, color=(1, 1, 1), alpha=1, rough=.5, metal=0, glow=(0, 0, 0), normal=None, orm=None, lit=None):
    m = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    flat = (1, 1, 1) if image else color
    p.inputs['Base Color'].default_value = (*flat, 1)
    p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value, p.inputs['Alpha'].default_value = rough, metal, alpha
    if any(glow):
        k = max(1, *glow)
        p.inputs['Emission Color'].default_value, p.inputs['Emission Strength'].default_value = (*(c / k for c in glow), 1), k
    if lit:  # pantallas: la imagen es la que brilla
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image, t.location = lit, (-320, -360)
        m.node_tree.links.new(t.outputs['Color'], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = max(glow)
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image, t.location = image, (-320, 280)
        m.node_tree.links.new(t.outputs['Color'], p.inputs['Base Color'])
    if normal:
        wire_normal(m, p, normal)
    if orm:
        wire_orm(m, p, orm)
    m.diffuse_color = (*color, alpha)
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    m['fhs'] = {'color': color, 'alpha': alpha, 'rough': rough, 'metal': metal, 'glow': glow, 'image': image.name if image else '', 'normal': normal.name if normal else '', 'orm': orm.name if orm else '', 'luz': lit.name if lit else ''}
    return m


def wire_normal(m, p, image):
    n, l = m.node_tree.nodes, m.node_tree.links
    t, k = n.new('ShaderNodeTexImage'), n.new('ShaderNodeNormalMap')
    t.image, t.location, k.location = image, (-900, -560), (-320, -560)
    src = t.outputs[0]
    if MOTOR == 'Unreal Engine':
        s, i, c = n.new('ShaderNodeSeparateColor'), n.new('ShaderNodeInvert'), n.new('ShaderNodeCombineColor')
        l.new(src, s.inputs[0]), l.new(s.outputs[0], c.inputs[0]), l.new(s.outputs[1], i.inputs['Color']), l.new(i.outputs[0], c.inputs[1]), l.new(s.outputs[2], c.inputs[2])
        src = c.outputs[0]
    l.new(src, k.inputs['Color'])
    l.new(k.outputs[0], p.inputs['Normal'])


def wire_orm(m, p, image):
    n, l = m.node_tree.nodes, m.node_tree.links
    i, s = n.new('ShaderNodeTexImage'), n.new('ShaderNodeSeparateColor')
    i.image, i.location, s.location = image, (-620, -60), (-320, -60)
    l.new(i.outputs[0], s.inputs[0])
    if MOTOR == 'Unity':
        v = n.new('ShaderNodeInvert')
        v.location = (-320, -220)
        l.new(i.outputs['Alpha'], v.inputs['Color'])
        l.new(v.outputs[0], p.inputs['Roughness'])
        l.new(s.outputs[0], p.inputs['Metallic'])
    else:
        l.new(s.outputs[1], p.inputs['Roughness'])
        l.new(s.outputs[2], p.inputs['Metallic'])
    return s


# ------------------------------------------------------------ mallas
def build(name, prims, bevel):
    """Une vértices, conserva los cantos vivos del original y, si se pide, los suaviza."""
    prims = list(prims)
    mats = list(dict.fromkeys(p[0] for p in prims))
    V, F, L, S, N, C, H, off = [], [], [], [], [], [], [], 0
    for mat, P, Nn, UV, I, K, *leaf in prims:
        _, first, inv = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1)
        f = inv[I]
        ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])
        V.append(P[first]); F.append(f[ok] + off); L.append(UV[I[ok]].reshape(-1, 2)); N.append(Nn[I[ok]].reshape(-1, 3))
        S.append(np.full(int(ok.sum()), mats.index(mat)))
        H.append(np.full(int(ok.sum()), leaf[0] if leaf else 0))
        C.append((np.ones_like(P) if K is None else K)[I[ok]].reshape(-1, 3))
        off += len(first)
    V, F, L, S, N = (np.concatenate(a) for a in (V, F, L, S, N))
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], F.tolist())
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', S.astype(np.int32))
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', L.astype(np.float32).ravel())
    if any(h.any() for h in H):
        me.attributes.new('Hoja', 'INT', 'FACE').data.foreach_set('value', np.concatenate(H).astype(np.int32))
    if any(p[5] is not None for p in prims):  # sombra, humedad y chorretones de los castillos
        C = np.concatenate(C)
        me.color_attributes.new('Patina', 'BYTE_COLOR', 'CORNER').data.foreach_set('color', np.hstack([C, np.ones((len(C), 1))]).astype(np.float32).ravel())
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    N = N.reshape(-1, 3, 3)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:  # canto vivo: el original daba normales distintas a cada lado
        if len(e.link_loops) != 2:
            e.smooth = False
            continue
        a, b = e.link_loops
        na, nb = N[a.face.index], N[b.face.index]
        i, j = a.face.loops[:].index(a), b.face.loops[:].index(b)
        e.smooth = bool(na[i] @ nb[(j + 1) % 3] > .94 and na[(i + 1) % 3] @ nb[j] > .94)
    if bevel:
        soften(bm, {i for i, m in enumerate(mats) if m and m['fhs']['alpha'] < 1})
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(me)
    bm.free()
    me.validate()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    w = ob.modifiers.new('Normales', 'WEIGHTED_NORMAL')
    w.keep_sharp, w.weight = True, 60
    return apply(ob)


def apply(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    name = old.name
    bpy.data.meshes.remove(old)
    me.name = name
    return ob


def soften(bm, skip):
    """Bisel de unos milímetros en cada pieza cerrada, según su grosor. El resto se queda como estaba."""
    seen, pieces = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        seen.add(f)
        stack, faces, closed = [f], [], True
        while stack:
            q = stack.pop()
            faces.append(q)
            for e in q.edges:
                if len(e.link_faces) != 2:
                    closed = False
                for g in e.link_faces:
                    if g not in seen:
                        seen.add(g)
                        stack.append(g)
        if closed and f.material_index not in skip:
            pieces.append(faces)
    use = {}
    for faces in pieces:
        P = np.array([v.co for f in faces for v in f.verts])
        size = np.sort(P.max(0) - P.min(0))
        if size[0] < .012 or size[2] < .06 or size[2] > 9:
            continue
        for v in {v for f in faces for v in f.verts}:
            use[v] = use.get(v, 0) + 1
    groups = {}
    for faces in pieces:
        if any(use.get(v, 0) != 1 for f in faces for v in f.verts):  # comparte un vértice con otra pieza
            continue
        P = np.array([v.co for f in faces for v in f.verts])
        w = min(.008, (P.max(0) - P.min(0)).min() * .14)
        edges = {e for f in faces for e in f.edges}
        flat = [e for e in edges if e.smooth and e.calc_face_angle(1) < .002]
        sharp = [e for e in edges if not e.smooth and e.calc_face_angle_signed(0) > .5]
        if not sharp or min(e.calc_length() for e in sharp) < w * 2.2:
            continue
        g = groups.setdefault(round(w, 3) or .001, ([], []))
        g[0].extend(flat)
        g[1].extend(sharp)
    keep = {w: sharp for w, (_, sharp) in groups.items()}
    flat = [e for f, _ in groups.values() for e in f]
    if flat:
        bmesh.ops.dissolve_edges(bm, edges=flat, use_verts=False, use_face_split=False)
    for w, sharp in keep.items():
        r = bmesh.ops.bevel(bm, geom=[e for e in sharp if e.is_valid], offset=w, offset_type='OFFSET', segments=1, profile=.5,
                            affect='EDGES', clamp_overlap=True, loop_slide=True, material=-1)
        for f in r['faces']:
            f.smooth = True
            for e in f.edges:
                e.smooth = True


def leaves(ob, apart):
    """Separa puertas, cajones y tapas en objetos hijos con el origen en su bisagra, y los cierra."""
    out = []
    if not apart or 'Hoja' not in ob.data.attributes:
        return out
    for i, (name, rest, opened) in enumerate(apart, 1):
        o = ob.copy()
        o.data = ob.data.copy()
        o.name = o.data.name = name
        scene.collection.objects.link(o)
        prune(o, lambda k, i=i: k != i)
        if not len(o.data.polygons):
            bpy.data.objects.remove(o)
            continue
        o.data.transform((TO_BLENDER @ opened @ TO_BLENDER.inverted()).inverted())
        o.parent = ob
        o.matrix_local = TO_BLENDER @ rest @ TO_BLENDER.inverted()
        out.append(o)
    prune(ob, lambda k: k != 0)
    return out


def prune(ob, drop):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    tag = bm.faces.layers.int['Hoja']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if drop(f[tag])], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()
    me = ob.data
    me.attributes.remove(me.attributes['Hoja'])
    used = {p.material_index for p in me.polygons}
    for i in reversed(range(len(me.materials))):  # sin huecos de material que nadie usa
        if i not in used:
            me.materials.pop(index=i)


def tris(ob):
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def area(ob):
    return sum(p.area for p in ob.data.polygons)


# ------------------------------------------------------------ UV y horneado
def select(*obs):
    for o in bpy.context.view_layer.objects:
        o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[0]


def unwrap(ob, layer, margin):
    """Reparte la superficie en un cuadrado, sin que se pisen trozos."""
    me = ob.data
    me.uv_layers.active = me.uv_layers.get(layer) or me.uv_layers.new(name=layer)
    select(ob)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def split_glass(ob):
    clear = {i for i, m in enumerate(ob.data.materials) if m and m['fhs']['alpha'] < 1}
    if not clear or all(p.material_index in clear for p in ob.data.polygons):
        return (ob, None) if not clear else (None, ob)
    other = ob.copy()
    other.data = ob.data.copy()
    scene.collection.objects.link(other)
    for o, drop in ((ob, True), (other, False)):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.material_index in clear) == drop], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
    return ob, other


def shader(m, target, what, patina=False):
    """Copia del material que solo emite el dato que se va a hornear."""
    d, t = m['fhs'], bpy.data.materials.new('horno')
    if bpy.app.version < (5, 0, 0):
        t.use_nodes = True
    n, l = t.node_tree.nodes, t.node_tree.links
    n.clear()
    out, em = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeEmission')
    l.new(em.outputs[0], out.inputs['Surface'])
    foto = d['image'] if what == 'color' else d['luz'] if what == 'luz' else ''
    if foto:
        uv, tex = n.new('ShaderNodeUVMap'), n.new('ShaderNodeTexImage')
        uv.uv_map, tex.image = 'UVMap', bpy.data.images[foto]
        l.new(uv.outputs[0], tex.inputs[0])
        l.new(tex.outputs[0], em.inputs[0])
    elif what == 'orm':
        ao, mix = n.new('ShaderNodeAmbientOcclusion'), n.new('ShaderNodeCombineColor')
        ao.samples, ao.inputs['Distance'].default_value = 4, .45
        l.new(ao.outputs['AO'], mix.inputs[0])
        mix.inputs[1].default_value, mix.inputs[2].default_value = d['rough'], d['metal']
        if d['orm']:
            uv, tex, s = n.new('ShaderNodeUVMap'), n.new('ShaderNodeTexImage'), n.new('ShaderNodeSeparateColor')
            uv.uv_map, tex.image = 'UVMap', bpy.data.images[d['orm']]
            l.new(uv.outputs[0], tex.inputs[0]), l.new(tex.outputs[0], s.inputs[0])
            if MOTOR == 'Unity':
                v = n.new('ShaderNodeInvert')
                l.new(tex.outputs['Alpha'], v.inputs['Color']), l.new(v.outputs[0], mix.inputs[1]), l.new(s.outputs[0], mix.inputs[2])
            else:
                l.new(s.outputs[1], mix.inputs[1]), l.new(s.outputs[2], mix.inputs[2])
        l.new(mix.outputs[0], em.inputs[0])
    else:
        em.inputs[0].default_value = (*(d['color'] if what == 'color' else d['glow']), 1)
    if what == 'normal':
        n.remove(em)
        b = n.new('ShaderNodeBsdfDiffuse')
        l.new(b.outputs[0], out.inputs['Surface'])
        if d['normal']:
            wire_normal(t, b, bpy.data.images[d['normal']])
            uv = n.new('ShaderNodeUVMap')
            uv.uv_map = 'UVMap'
            for q in list(n):
                if q.type == 'TEX_IMAGE':
                    l.new(uv.outputs[0], q.inputs[0])
                elif q.type == 'NORMAL_MAP':
                    q.uv_map = 'UVMap'
    if what == 'color' and patina:
        multiply(t, em.inputs[0])
    img = n.new('ShaderNodeTexImage')
    img.image = target
    n.active = img
    return t


def multiply(m, socket):
    """El color de los vértices multiplica a lo que ya entra por un conector."""
    n, l = m.node_tree.nodes, m.node_tree.links
    c, x = n.new('ShaderNodeVertexColor'), n.new('ShaderNodeVectorMath')
    c.layer_name, c.location, x.operation, x.location = 'Patina', (-620, 60), 'MULTIPLY', (-160, 160)
    if socket.is_linked:
        l.new(socket.links[0].from_socket, x.inputs[0])
    else:
        x.inputs[0].default_value = tuple(socket.default_value)[:3]
    l.new(c.outputs[0], x.inputs[1])
    l.new(x.outputs[0], socket)


def bake(ob, name, density, biggest):
    """Todos los materiales opacos en uno: color, sombra de contacto + rugosidad + metal, y luz propia si la hay."""
    solid, glass = split_glass(ob)
    if not solid:
        return ob
    size = 2 ** min(int(math.log2(biggest)), max(8, math.ceil(math.log2(math.sqrt(area(solid) * 1.7) * density))))
    unwrap(solid, 'Atlas', 3 / size)
    mats = list(solid.data.materials)
    glow = any(any(m['fhs']['glow']) for m in mats)
    name = unique(name)
    for o in scene.objects:
        o.hide_render = o is not solid
    scene.render.engine = 'CYCLES'
    scene.cycles.device, scene.cycles.use_denoising, scene.cycles.use_adaptive_sampling, scene.cycles.max_bounces = 'CPU', False, False, 0
    out = {}
    for what in ('color', 'orm') + (('normal',) if any(m['fhs']['normal'] for m in mats) else ()) + (('luz',) if glow else ()):
        n = size if what == 'color' else size // 2  # la sombra es suave: con la mitad sobra
        im = bpy.data.images.new('horno', n, n, alpha=False, float_buffer=what in ('orm', 'luz'))
        im.colorspace_settings.name = 'Non-Color' if what in ('orm', 'normal') else ('sRGB' if what == 'color' else im.colorspace_settings.name)
        tmp = [shader(m, im, what, 'Patina' in solid.data.color_attributes) for m in mats]
        for i, t in enumerate(tmp):
            solid.data.materials[i] = t
        scene.cycles.samples = {'color': 8, 'orm': 5, 'luz': 1, 'normal': 2}[what]
        select(solid)
        solid.data.uv_layers.active = solid.data.uv_layers['Atlas']
        bpy.ops.object.bake(type='NORMAL' if what == 'normal' else 'EMIT', margin=max(2, n // 256), use_clear=True, uv_layer='Atlas')
        px = np.empty(n * n * 4, np.float32)
        im.pixels.foreach_get(px)
        px = px.reshape(n, n, 4)
        px[..., 3] = 1
        out[what] = px
        for t in tmp:
            bpy.data.materials.remove(t)
        bpy.data.images.remove(im)
    color = save_image(name + '_color', out['color'])
    orm = np.clip(out['orm'], 0, 1)
    mask = save_image(name + SUFFIX, packed(orm), True)
    bump = save_normal(name + '_normal', out['normal']) if 'normal' in out else None
    BAKED.update({color.name, mask.name} | ({bump.name} if bump else set()))
    m = material(name, color, rough=.7, normal=bump)
    t, l = m.node_tree, m.node_tree.links
    p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    s = wire_orm(m, p, mask)
    if MOTOR != 'Unity':
        o = t.nodes.new('ShaderNodeGroup')
        o.node_tree, o.location = bpy.data.node_groups.get('glTF Material Output') or occlusion_group(), (0, -420)
        l.new(s.outputs[0], o.inputs['Occlusion'])
    if glow:
        k = float(max(1, out['luz'][..., :3].max()))
        px = out['luz'] / k
        px[..., :3], px[..., 3] = to_srgb(px[..., :3]), 1
        e = t.nodes.new('ShaderNodeTexImage')
        e.image, e.location = save_image(name + '_luz', px), (-320, -360)
        BAKED.add(e.image.name)
        l.new(e.outputs[0], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = k
    solid.data.materials.clear()
    solid.data.materials.append(m)
    for q in solid.data.polygons:
        q.material_index = 0
    solid.data.uv_layers.remove(solid.data.uv_layers['UVMap'])
    solid.data.uv_layers['Atlas'].name = 'UVMap'
    for o in (solid, glass):  # ya está dentro de la textura
        if o and 'Patina' in o.data.color_attributes:
            o.data.color_attributes.remove(o.data.color_attributes['Patina'])
    if glass:
        keep = [i for i in range(len(glass.data.materials)) if any(p.material_index == i for p in glass.data.polygons)]
        for i in reversed(range(len(glass.data.materials))):
            if i not in keep:
                glass.data.materials.pop(index=i)
        select(solid, glass)
        bpy.ops.object.join()
    return solid


def occlusion_group():
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    return g


# ------------------------------------------------------------ salida
def colliders(path, name):
    g, out = Glb(path), []
    for node in g.j['nodes'][g.roots()[0]].get('children', []):
        _, P, _, _, I, *_ = next(g.prims(node))
        V, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True)
        n = f'{len(out) + 1:03d}'
        me = bpy.data.meshes.new(f'colision_{n}')
        me.from_pydata(V.tolist(), [], inv.reshape(-1)[I].tolist())
        label = {'Unreal Engine': f'UCX_{name}_LOD0_{n}', 'Godot': f'{name}_{n}' + ('-colonly' if g.j['nodes'][node].get('name', '').endswith('_malla') else '-convcolonly')}.get(MOTOR, f'{name}_colision_{n}')
        o = bpy.data.objects.new(label, me)
        o.display_type = 'WIRE'
        scene.collection.objects.link(o)
        out.append(o)
    return out


def fbx(path, obs):
    select(*obs)
    unity = MOTOR != 'Unreal Engine'
    bpy.ops.export_scene.fbx(filepath=path, use_selection=True, object_types={'MESH', 'EMPTY'}, apply_unit_scale=True,
                             apply_scale_options='FBX_SCALE_ALL' if unity else 'FBX_SCALE_NONE', bake_space_transform=unity, axis_forward='-Z', axis_up='Y',
                             mesh_smooth_type='FACE', use_triangles=True, use_tspace=True, use_custom_props=False, bake_anim=False, path_mode='RELATIVE', colors_type='LINEAR')


def glb(path, obs):
    select(*obs)
    ops = bpy.ops.export_scene.gltf.get_rna_type().properties
    extra = {'export_vertex_color': 'ACTIVE'} if 'export_vertex_color' in ops and any(o.type == 'MESH' and 'Patina' in o.data.color_attributes for o in obs) else {}
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_apply=False, **extra)
    if MOTOR == 'Godot':
        share(path)


SHARED = set()


def share(path):
    """Las texturas de un GLB salen a una carpeta común: todos los modelos usan la misma copia, comprimida para la tarjeta."""
    with open(path, 'rb') as f:
        raw = f.read()
    n = struct.unpack_from('<I', raw, 12)[0]
    j, bin_ = json.loads(raw[20:20 + n]), raw[28 + n:]
    if not j.get('images'):
        return
    folder = os.path.dirname(path)
    root = os.path.dirname(folder) if os.path.basename(folder) == 'interior' else folder
    os.makedirs(os.path.join(root, 'texturas'), exist_ok=True)
    bumps = {j['textures'][m['normalTexture']['index']]['source'] for m in j.get('materials', []) if 'normalTexture' in m}
    cut = lambda v: bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    gone = set()
    for i, im in enumerate(j['images']):
        if 'bufferView' not in im:
            continue
        b, bump, jpg = cut(j['bufferViews'][im['bufferView']]), i in bumps, im.get('mimeType') == 'image/jpeg'
        name = ('relieve_' if bump else 't_') + hashlib.md5(b).hexdigest()[:16] + ('.jpg' if jpg else '.png')
        big, to = jpg or max(struct.unpack_from('>II', b, 16)) > 128, os.path.join(root, 'texturas', name)
        with open(to, 'wb') as f:
            f.write(b)
        with open(to + '.import', 'w', encoding='ascii', newline='\n') as f:
            f.write(JOB['importa'][('grande' if big else 'chica') + ('_relieve' if bump else '')])
        SHARED.update((name, name + '.import'))
        gone.add(im.pop('bufferView'))
        im.pop('mimeType', None)
        im['uri'] = ('../texturas/' if root != folder else 'texturas/') + name
    new, views, body = {}, [], b''
    for i, v in enumerate(j['bufferViews']):
        if i not in gone:
            new[i], b = len(views), cut(v)
            views.append({**v, 'byteOffset': len(body)})
            body += b + bytes(-len(b) % 4)
    for a in j.get('accessors', []):
        if 'bufferView' in a:
            a['bufferView'] = new[a['bufferView']]
    j['bufferViews'], j['buffers'] = views, [{'byteLength': len(body)}]
    head = json.dumps(j, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(head) + len(body), len(head), 0x4E4F534A) + head + struct.pack('<II', len(body), 0x004E4942) + body)


def group(name, obs, hidden=False):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    for o in obs:
        for old in list(o.users_collection):
            old.objects.unlink(o)
        c.objects.link(o)
    if hidden:
        bpy.context.view_layer.layer_collection.children[c.name].hide_viewport = c.hide_render = True
    return c


def save_blend(path):
    for m in {m for o in scene.objects if o.type == 'MESH' and 'Patina' in o.data.color_attributes for m in o.data.materials if m and m['fhs']['alpha'] == 1}:
        multiply(m, next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    """Archivo editable, con sol, cámara y vista de materiales."""
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in scene.objects:
        if o.type == 'MESH' and not any(c.hide_render for c in o.users_collection):
            for c in o.bound_box:
                q = o.matrix_world @ Vector(c)
                lo, hi = Vector(map(min, lo, q)), Vector(map(max, hi, q))
    mid, r = (lo + hi) / 2, max(.3, (hi - lo).length / 2)
    sun = bpy.data.objects.new('Sol', bpy.data.lights.new('Sol', 'SUN'))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.5, .02, (.75, .1, .6)
    cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara'))
    cam.data.lens, cam.data.clip_end = 40, 500
    aim = Vector((.6, -1, .62)).normalized()
    cam.location, cam.rotation_euler = mid + aim * r * 2.4, aim.to_track_quat('Z', 'Y').to_euler()
    for o in (sun, cam):
        scene.collection.objects.link(o)
        o.hide_render = False
    scene.camera = cam
    w = scene.world or bpy.data.worlds.new('Cielo')
    scene.world = w
    if bpy.app.version < (5, 0, 0):
        w.use_nodes = True
    bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs[0].default_value, bg.inputs[1].default_value = (.62, .78, .92, 1), .8
    for s in bpy.data.screens:
        for a in s.areas:
            for p in a.spaces:
                if p.type == 'VIEW_3D':
                    p.shading.type, p.clip_end = 'MATERIAL', 1000
                    if p.region_3d:
                        p.region_3d.view_perspective = 'CAMERA'
    for o in scene.objects:
        o.hide_render = False
        o.select_set(False)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)


def clean():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def rename(o):
    """Otro modelo de la misma tanda puede haber usado ya ese nombre: se lo queda este."""
    name = o.name.split('.')[0]
    old = bpy.data.objects.get(name)
    if old is not None and old is not o:
        old.name = name + '.antes'
    o.name = name


def models():
    rows, kept, n = [], [], len(JOB['modelos'])
    for i, q in enumerate(JOB['modelos']):
        name, folder = q['name'], os.path.join(OUT, q['folder'])
        os.makedirs(folder, exist_ok=True)
        where = f' ({i + 1} de {n})' if n > 1 else ''
        lods, sets, house, count = [], [], not q['folder'] and q.get('casa'), []
        for k, path in enumerate(q['lods']):
            say(f'{name}: nivel {k}, ' + ('suavizando cantos' if JOB['biselar'] and not k else 'preparando malla') + where)
            g = Glb(path)
            g.apart = []
            ob = build(f'{name}_LOD{k}', (p for r in g.roots() for p in g.prims(r)), JOB['biselar'] and not k)
            if JOB['hornear']:
                say(f'{name}: nivel {k}, horneando texturas' + where)
                ob = bake(ob, f'{name}_LOD{k}', 150 if house else 420, (4096 if house else 1024) >> k)
            elif not k:
                say(f'{name}: repartiendo la superficie para la luz' + where)
                unwrap(ob, 'Luz', .002)
                ob.data.uv_layers.active = ob.data.uv_layers['UVMap']
            ob.data.uv_layers['UVMap'].active_render = True
            ob.name = ob.data.name = f'{name}_LOD{k}'
            kids = leaves(ob, g.apart)
            lods.append(ob)
            sets.append([ob] + kids)
            count.append([sum(tris(o) for o in sets[-1]), len({m for o in sets[-1] for m in o.data.materials})])
        say(f'{name}: guardando' + where)
        col = colliders(q['colision'], name) if q['colision'] else []
        file = os.path.join(folder, name)
        if MOTOR == 'Godot':
            for k, obs in enumerate(sets):
                for o in obs[1:]:  # Godot busca cada hoja por su nombre exacto
                    rename(o)
                glb(f'{file}_LOD{k}.glb', obs + (col if not k else []))
            if col and (q.get('carga') or {}).get('colision'):  # las que están siempre puestas
                glb(f'{file}_colision.glb', col)
        elif MOTOR == 'Unreal Engine':
            root = bpy.data.objects.new(name, None)
            root['fbx_type'] = 'LodGroup'
            scene.collection.objects.link(root)
            for ob in lods:
                ob.parent = root
            fbx(file + '.fbx', [root] + lods + col)
            for ob in lods:
                ob.parent = None
            bpy.data.objects.remove(root)
        else:
            fbx(file + '.fbx', [o for obs in sets for o in obs])
            if col:
                fbx(file + '_colision.fbx', col)
        rows.append({'archivo': q['folder'] + name, 'lods': count, 'colisiones': len(col)})
        if JOB['blend']:
            kept.append((name, sets, col))
            for o in [o for obs in sets for o in obs] + col:  # fuera de la vista mientras se preparan los demás
                scene.collection.objects.unlink(o)
        else:
            for o in [o for obs in sets for o in obs] + col:
                me = o.data
                bpy.data.objects.remove(o)
                bpy.data.meshes.remove(me)
    if JOB['blend']:
        say('guardando el archivo de Blender')
        x = None
        for name, sets, col in kept:
            lods = [obs[0] for obs in sets]
            w = max(v[0] for v in lods[0].bound_box) - min(v[0] for v in lods[0].bound_box)
            if x is None:
                at, x = 0, max(v[0] for v in lods[0].bound_box) + 1.5
            else:
                at, x = x + w / 2, x + w + .6
            for o in lods + col:
                o.location.x += at
            group(name, sets[0])
            rest = [o for obs in sets[1:] for o in obs] + col
            if rest:
                group(name + ' (niveles y colisiones)', rest, True)
        save_blend(os.path.join(OUT, JOB['nombre'] + '.blend'))
    text = [JOB['titulo'], 'Creado con Furniture & Home Studio y Blender ' + bpy.app.version_string, '', JOB['escala'], '']
    for r in rows:
        text.append(f"{r['archivo']}: " + ', '.join(f'nivel {k} con {t} triángulos y {m} materiales' for k, (t, m) in enumerate(r['lods'])) + f"; {r['colisiones']} colisiones")
    for path, body in JOB.get('textos', {}).items():
        with open(os.path.join(OUT, path), 'w', encoding='utf-8', newline='\n') as f:
            f.write(body)
    for path in JOB.get('sonidos', []):
        to = os.path.join(OUT, path)
        os.makedirs(os.path.dirname(to), exist_ok=True)
        with open(to, 'wb') as f:
            f.write(SRC.read(path))
    with open(os.path.join(OUT, 'LEEME.txt'), 'w', encoding='utf-8', newline='\r\n') as f:
        f.write('\n'.join(text + ['', JOB['guia'], '']))
    return rows


def editable():
    """Cada mueble como objeto propio, con el origen en su base, para seguir en Blender."""
    g = Glb(JOB['escena'])
    kids = g.j['nodes'][g.roots()[0]]['children']
    for i, node in enumerate(kids):
        if i % 10 == 0:
            say(f'preparando objetos: {i} de {len(kids)}')
        n = g.j['nodes'][node]
        at = TO_BLENDER @ local(n) @ TO_BLENDER.inverted()
        n.pop('matrix', None), n.pop('translation', None), n.pop('rotation', None), n.pop('scale', None)
        ob = build(n.get('name', 'Objeto'), g.prims(node), JOB['biselar'])
        ob.matrix_world = at
    say('guardando el archivo de Blender')
    save_blend(os.path.join(OUT, 'escena.blend'))


clean()
if JOB.get('escena'):
    editable()
else:
    report = models()
    with open(os.path.join(WORK, 'informe.json'), 'w', encoding='ascii') as f:
        json.dump({'blender': bpy.app.version_string, 'modelos': report}, f)
    if JOB['hornear']:  # las de partida ya están dentro de las horneadas; se quedan solo las que use algún cristal
        used = BAKED | {m['fhs']['image'] for m in FINISH.values() if m['fhs']['alpha'] < 1}
        for f in os.listdir(TEX):
            if f not in SHARED and f not in {file_name(n) + '.png' for n in used if n}:
                os.remove(os.path.join(TEX, f))
    if MOTOR == 'Godot' and not JOB['blend']:  # los GLB solo usan las comunes
        for f in set(os.listdir(TEX)) - SHARED:
            os.remove(os.path.join(TEX, f))
    if not os.listdir(TEX):
        os.rmdir(TEX)
    say('comprimiendo')
    with zipfile.ZipFile(os.path.join(WORK, 'salida.zip'), 'w', zipfile.ZIP_DEFLATED, compresslevel=5) as z:
        for d, _, files in os.walk(OUT):
            for f in sorted(files):
                p = os.path.join(d, f)
                z.write(p, os.path.relpath(p, OUT).replace(os.sep, '/'))
say('listo')
