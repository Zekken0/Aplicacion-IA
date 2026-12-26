"""Prepara web/objetos: modelos de Poly Haven (CC0) aligerados y figuras propias fundidas en una sola piel.
  1. blender --background --factory-startup --python tools/objetos.py -- <carpeta con los glTF a 1K> <figuras.json> <carpeta de salida>
  2. python3 -I tools/objetos.py texturas <carpeta con los glTF a 1K> <carpeta de salida>
Formato de objetos.bin: longitud de la cabecera (uint32), cabecera JSON y datos: posiciones uint16 x3, normales int8 x3 (+1), uv uint16 x2, índices uint16."""
import json, math, os, struct, sys

# id: triángulos de cerca, lado de la textura
TALLA = {'electric_stove': (4500, 1024), 'brass_pan_01': (1800, 512), 'brass_pot_01': (1800, 512), 'brass_pot_02': (1700, 512), 'pot_enamel_01': (2600, 512), 'wooden_cutting_board': (900, 512), 'wooden_spoon': (900, 512), 'wooden_bucket_01': (2400, 512), 'painted_wooden_cabinet': (2200, 1024), 'painted_wooden_cabinet_02': (960, 1024), 'drawer_cabinet': (4500, 1024), 'vintage_cabinet_01': (5200, 1024), 'wicker_basket_02': (4000, 512), 'croissant': (1400, 512), 'food_apple_01': (900, 512), 'bananas': (2400, 512), 'lemon': (800, 512), 'metal_jug': (2000, 512), 'plunger': (1200, 512), 'all_purpose_cleaner': (1600, 512), 'ceramic_pot': (1500, 512), 'scandinavian_masonry_heater': (4500, 1024), 'wooden_display_shelves_01': (3000, 1024), 'wall_clock': (2000, 512), 'strawberry_chocolate_cake': (3200, 512),
         'Sofa_01': (3600, 1024), 'sofa_02': (2700, 1024), 'sofa_03': (5000, 1024), 'painted_wooden_sofa': (3800, 1024), 'chinese_sofa': (700, 1024), 'chinese_armchair': (2600, 1024), 'GreenChair_01': (3600, 1024), 'dining_chair_02': (3600, 1024), 'WoodenChair_01': (3600, 1024), 'gallinera_chair': (3800, 1024), 'gallinera_table': (3000, 1024), 'dining_table': (1000, 1024), 'painted_wooden_chair_01': (700, 1024), 'plastic_monobloc_chair_01': (3000, 1024), 'round_wooden_table_01': (3400, 1024), 'gothic_coffee_table': (4500, 1024), 'modern_coffee_table_01': (3400, 1024), 'coffee_table_round_01': (3400, 1024), 'WoodenTable_03': (2300, 1024), 'metal_stool_02': (3000, 1024),
         'marble_bust_01': (5200, 1024), 'horse_statue_01': (4200, 1024), 'treasure_chest': (5000, 1024), 'tea_set_01': (5200, 512), 'Camera_01': (4000, 1024), 'ornate_mirror_01': (4200, 1024), 'wicker_basket_01': (4000, 512), 'Ukulele_01': (3200, 512), 'mantel_clock_01': (4200, 1024), 'garden_gnome': (3800, 1024), 'lion_head': (3600, 1024), 'throw_pillows_01': (3000, 512), 'vintage_grandfather_clock_01': (4200, 1024),
         'Chandelier_01': (6500, 1024), 'Chandelier_02': (6000, 1024), 'Chandelier_03': (6500, 1024), 'chinese_chandelier': (3600, 1024), 'street_lamp_01': (3600, 1024), 'street_lamp_02': (3600, 1024), 'mid_century_lounge_chair': (3600, 1024), 'modern_arm_chair_01': (3600, 1024), 'ArmChair_01': (4000, 1024), 'Rockingchair_01': (4000, 1024),
         'vintage_day_bed': (2700, 1024), 'GothicCabinet_01': (4500, 1024), 'GothicCommode_01': (3600, 1024), 'chinese_cabinet': (4500, 1024), 'ClassicConsole_01': (3600, 1024), 'barrel_stove': (3800, 1024), 'spinning_wheel_01': (6000, 1024), 'outdoor_table_chair_set_01': (4500, 1024), 'planter_box_01': (3000, 1024)}
# Material que se enciende en cada lámpara: va como parte «luz», sin texturas
BRILLA = {'Chandelier_01': 'lamps_', 'Chandelier_02': '_bulb', 'lantern_chandelier_01': '_lamp', 'modern_ceiling_lamp_01': 'globe', 'hanging_industrial_lamp': '_glass', 'desk_lamp_arm_01': '_light', 'industrial_wall_sconce': '_bulb', 'street_lamp_01': '_bulb', 'street_lamp_02': '_bulb'}
NORMAL = (2800, 512)
GIRO = {'standing_picture_frame_02': -90, 'wooden_display_shelves_01': 90}  # los que no miran al frente

if len(sys.argv) > 1 and sys.argv[1] == 'texturas':
    from PIL import Image
    src, out = sys.argv[2:4]
    for q in json.load(open(os.path.join(out, 'texturas.json'))):
        for k, s in (('color', 1), ('normal', min(1, 512 / q['lado'])), ('orm', min(.5, 256 / q['lado']))):
            if q.get(k):
                n = max(256, int(q['lado'] * s))
                im = Image.open(q[k]).convert('RGB').resize((n, n), Image.LANCZOS)
                im.save(os.path.join(out, q['nombre'] + {'color': '', 'normal': '_n', 'orm': '_m'}[k] + '.webp'), quality={'color': 80, 'normal': 78, 'orm': 70}[k], method=6)
            else:  # sin mapa: uno liso
                Image.new('RGB', (8, 8), {'color': (200, 200, 200), 'normal': (128, 128, 255), 'orm': (255, 170, 0)}[k]).save(os.path.join(out, q['nombre'] + {'color': '', 'normal': '_n', 'orm': '_m'}[k] + '.webp'))
    sys.exit()

import bpy
import numpy as np
from mathutils import Matrix

src, figs, out = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(out, exist_ok=True)
head, data, tex = {}, bytearray(), []


def clean():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def arrays(o):
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loops)
    P, N, U, L = np.empty(len(me.vertices) * 3, np.float32), np.empty(n * 3, np.float32), np.zeros(n * 2, np.float32), np.empty(len(me.loop_triangles) * 3, np.int32)
    V = np.empty(n, np.int32)
    me.vertices.foreach_get('co', P)
    me.corner_normals.foreach_get('vector', N)
    me.loops.foreach_get('vertex_index', V)
    if me.uv_layers:
        me.uv_layers.active.data.foreach_get('uv', U)
    me.loop_triangles.foreach_get('loops', L)
    P, N, U = P.reshape(-1, 3)[V][L], N.reshape(-1, 3)[L], U.reshape(-1, 2)[L]
    return P, N, U


def pack(parts):
    """parts: [(P, N, U)] de un mismo nivel; todas comparten caja."""
    global data
    lo, hi = np.min([p.min(0) for p, _, _ in parts], 0), np.max([p.max(0) for p, _, _ in parts], 0)
    done = []
    for P, N, U in parts:
        U = U - np.floor(U.min(0) + 1e-4)
        k = max(1., float(U.max()))
        q = np.concatenate([np.round((P - lo) / np.maximum(hi - lo, 1e-9) * 65535), np.round(N * 127) + 128, np.round(np.clip(U / k, 0, 1) * 65535)], 1).astype(np.uint32)
        u, inv = np.unique(q, axis=0, return_inverse=True)
        inv = inv.reshape(-1, 3)
        inv = inv[(inv[:, 0] != inv[:, 1]) & (inv[:, 1] != inv[:, 2]) & (inv[:, 0] != inv[:, 2])].reshape(-1)
        assert len(u) < 65536
        at = len(data)
        data += u[:, :3].astype('<u2').tobytes() + np.concatenate([u[:, 3:6], np.zeros((len(u), 1), np.uint32)], 1).astype(np.uint8).tobytes()
        data += u[:, 6:8].astype('<u2').tobytes() + inv.astype('<u2').tobytes()
        data += bytes(-len(data) % 4)
        done.append([at, len(u), len(inv), round(k, 4)])
    return [round(float(v), 5) for v in (*lo, *hi)], done


def levels(obs, total):
    now, out_ = sum(tris(o) for o in obs), []
    for f in (1, .45, .2, .07):
        L = []
        for o in obs:
            c = o.copy()
            c.data = o.data.copy()
            bpy.context.scene.collection.objects.link(c)
            r = total * f / now
            if r < 1:
                m = c.modifiers.new('d', 'DECIMATE')
                m.ratio = max(r, 12 / max(1, tris(o)))
                m.use_collapse_triangulate = True
            g = bpy.context.evaluated_depsgraph_get()
            me = bpy.data.meshes.new_from_object(c.evaluated_get(g))
            c.modifiers.clear()
            c.data = me
            L.append(c)
        out_.append(L)
    return out_


def store(name, obs, total, label=None):
    lv = [pack([arrays(o) for o in L]) for L in levels(obs, total)]
    head[name] = {'caja': lv[0][0], 'niveles': [{'c': c, 'p': p} for c, p in lv], **({'partes': label} if label else {})}


for name in sorted(os.listdir(src)):
    f = os.path.join(src, name, name + '.gltf')
    if not os.path.exists(f):
        continue
    clean()
    bpy.ops.import_scene.gltf(filepath=f)
    total, side = TALLA.get(name, NORMAL)
    obs = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.polygons]
    if name == 'alarm_clock_01':
        obs = obs[:]
    for o in obs:
        o.data = o.data.copy()
        o.data.transform(Matrix.Rotation(math.radians(GIRO.get(name, 0)), 4, 'Z') @ o.matrix_world)
        o.parent = None
        o.matrix_world.identity()
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='MATERIAL')
    bpy.ops.object.mode_set(mode='OBJECT')
    parts, labels = [], []
    gltf = json.load(open(f))
    mats = {m['name']: m for m in gltf['materials']}
    img = lambda t: os.path.join(src, name, gltf['images'][gltf['textures'][t['index']]['source']]['uri']) if t else None
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.data.polygons]:
        me = o.data
        mn = me.materials[me.polygons[0].material_index].name if me.materials else ''
        g = mats.get(mn) or next((m for k, m in mats.items() if mn.startswith(k)), None)
        if 'flame' in mn.lower():
            continue
        brilla = name in BRILLA and BRILLA[name] in mn
        glass = not brilla and bool(g and g.get('alphaMode') not in (None, 'OPAQUE'))
        for p in me.polygons:
            p.use_smooth = True
        parts.append(o)
        k = 'luz' if brilla else 'cristal' if glass else f'p{sum(1 for v in labels if v[0] == "p")}'
        labels.append(k)
        if not glass and not brilla:
            pbr = g.get('pbrMetallicRoughness', {})
            tex.append({'nombre': f'{name}_{k}', 'lado': side, 'color': img(pbr.get('baseColorTexture')), 'normal': img(g.get('normalTexture')), 'orm': img(pbr.get('metallicRoughnessTexture'))})
    store(name, parts, total, labels)
    print('OBJ', name, labels, head[name]['caja'], [sum(p[2] for p in v['p']) // 3 for v in head[name]['niveles']], flush=True)

for name, q in json.load(open(figs)).items():
    clean()
    me = bpy.data.meshes.new(name)
    me.from_pydata(q['v'], [], q['f'])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    alto = max(v[2] for v in q['v']) - min(v[2] for v in q['v'])
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', alto / q.get('finura', 150), True
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor, s.iterations = .5, q.get('suave', 9)
    g = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(g))
    o.modifiers.clear()
    o.data = me
    for p in me.polygons:
        p.use_smooth = True
    store('fig_' + name, [o], q.get('tris', 3200))
    print('FIG', name, len(me.polygons), [sum(p[2] for p in v['p']) // 3 for v in head['fig_' + name]['niveles']], flush=True)

h = json.dumps(head, separators=(',', ':')).encode()
h += b' ' * (-len(h) % 4)
with open(os.path.join(out, 'objetos.bin'), 'wb') as f:
    f.write(struct.pack('<I', len(h)) + h + bytes(data))
json.dump(tex, open(os.path.join(out, 'texturas.json'), 'w'))
print('TOTAL', len(head), len(data))
