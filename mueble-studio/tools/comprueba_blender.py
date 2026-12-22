"""Vuelve a abrir en Blender los FBX y GLB de una carpeta y falla si alguna medida, nivel o textura no cuadra.
blender --background --factory-startup --python-exit-code 3 --python tools/comprueba_blender.py -- <carpeta>"""
import glob, os, re, sys
import bpy
from mathutils import Vector

root, sizes, seen = sys.argv[sys.argv.index('--') + 1], {}, 0
for f in sorted(glob.glob(root + '/**/*.fbx', recursive=True) + glob.glob(root + '/**/*.glb', recursive=True)):
    bpy.ops.wm.read_homefile(use_empty=True)
    (bpy.ops.import_scene.fbx if f.endswith('fbx') else bpy.ops.import_scene.gltf)(filepath=f)
    bpy.context.view_layer.update()
    seen += 1
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        assert all(abs(v - 1) < 1e-3 for v in o.matrix_world.to_scale()), (o.name, 'escala')
        m = re.search(r'(.+)_LOD(\d)$', o.name)
        if not m:
            continue
        P = [o.matrix_world @ Vector(c) for c in o.bound_box]
        size = [max(p[i] for p in P) - min(p[i] for p in P) for i in range(3)]
        assert abs(min(p.z for p in P)) < .12, (o.name, 'no apoya en el suelo')
        first = sizes.setdefault(m[1], size)
        assert m[2] != '0' or first is size or f.endswith('glb')
        assert all(abs(a - b) < .25 for a, b in zip(size, first)), (o.name, size, first)
        assert len(o.data.uv_layers) >= 1 and len(o.data.materials) >= 1, o.name
        for mat in o.data.materials:
            for n in mat.node_tree.nodes:
                assert n.type != 'TEX_IMAGE' or n.image and n.image.size[0], (o.name, mat.name, 'textura rota')
        o.data.calc_loop_triangles()
        print('BIEN', os.path.basename(f), o.name, [round(v, 2) for v in size], len(o.data.loop_triangles), 'triángulos', len(o.data.materials), 'materiales')
assert seen, 'no hay modelos'
