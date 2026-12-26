import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { flattenParts } from '../src/assets/importer.js';
import { toUnity, toUnreal } from '../src/core/coords.js';
import { partsToObj, flattenItems } from '../src/export/common.js';
import { transform3D, withoutNode } from '../src/export/godot.js';
const { refFor, refPath, projectInfo, insideDir } = createRequire(import.meta.url)('../electron/projects.cjs');

// Convertir y luego transformar debe dar lo mismo que transformar y luego convertir.
describe('conversión de coordenadas', () => {
  for (const [name, C] of [['Unity', toUnity], ['Unreal', toUnreal]]) it(`${name} coloca cada vértice en su sitio`, () => {
    const p = [3, 5, -7], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 1.1, -0.7)), s = [1.5, 2, 0.5], v = [0.3, 1.2, -0.8];
    const world = new THREE.Vector3(...v).multiply(new THREE.Vector3(...s)).applyQuaternion(q).add(new THREE.Vector3(...p));
    const got = new THREE.Vector3(...C.pos(v)).multiply(new THREE.Vector3(...C.scale(s))).applyQuaternion(new THREE.Quaternion(...C.quat(q.toArray()))).add(new THREE.Vector3(...C.pos(p)));
    C.pos(world.toArray()).forEach((e, i) => expect(got.toArray()[i]).toBeCloseTo(e, 4));
  });
});
it('Transform3D de Godot va por filas', () => { expect(transform3D(new THREE.Matrix4().makeTranslation(1, 2, 3).elements)).toBe('Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 2, 3)'); expect(transform3D(new THREE.Matrix4().makeRotationY(Math.PI / 2).elements)).toBe('Transform3D(0, 0, 1, 0, 1, 0, -1, 0, 0, 0, 0, 0)'); });
it('OBJ con índices correctos entre piezas', () => { const m = new THREE.MeshStandardMaterial(), { obj, mtl } = partsToObj([{ geometry: new THREE.PlaneGeometry(1, 1), material: m }, { geometry: new THREE.PlaneGeometry(1, 1), material: m }], 'x', (k) => (k ? 'a.png' : null)); const n = obj.match(/^v /gm).length; expect(n).toBe(8); expect(Math.max(...[...obj.matchAll(/(\d+)\/\d+\/\d+/g)].map((a) => +a[1]))).toBe(8); expect(mtl).toContain('map_Kd a.png'); });
it('los prefabs propios se deshacen en sus piezas', () => {
  const o = (x) => ({ p: [x, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }), assets = new Map([['a', { id: 'a', kind: 'mesh' }], ['g', { id: 'g', kind: 'group', children: [{ asset: 'a', name: 'n', ...o(2) }] }]]);
  const r = flattenItems({ assets, objects: new Map([['1', { id: '1', asset: 'g', name: 'G', ...o(10) }], ['2', { id: '2', asset: 'a', name: 'H', hidden: true, ...o(0) }]]) }); expect(r.length).toBe(1); expect(r[0].m.elements[12]).toBe(12); expect(r[0].name).toBe('G_n');
});
it('reconoce proyectos y rutas de prefab de cada motor', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'tf-')), mk = (p, f) => { mkdirSync(path.join(d, p), { recursive: true }); if (f) writeFileSync(path.join(d, p, f), ''); };
  mk('go/esc', 'casa.tscn'); mk('go', 'project.godot'); mk('un/Assets/P', 'Casa.prefab'); mk('un/ProjectSettings'); mk('ue/Content/BP', 'BP_Casa.uasset'); mk('ue', 'J.uproject');
  expect(refFor(path.join(d, 'go/esc/casa.tscn'))).toEqual({ godot: 'res://esc/casa.tscn' }); expect(refFor(path.join(d, 'un/Assets/P/Casa.prefab'))).toEqual({ unity: 'Assets/P/Casa.prefab' }); expect(refFor(path.join(d, 'ue/Content/BP/BP_Casa.uasset'))).toEqual({ unreal: '/Game/BP/BP_Casa' });
  expect(refPath('unreal', path.join(d, 'ue'), '/Game/BP/BP_Casa')).toBe(path.join(d, 'ue/Content/BP/BP_Casa.uasset')); expect(projectInfo('godot', path.join(d, 'go/esc'), 'm').base).toBe('res://mapas/m'); expect(projectInfo('unity', path.join(d, 'un'), 'm').dir).toBe(path.join(d, 'un/Assets/TerraForja/m')); expect(insideDir('/a/b', '/a/bc')).toBe(false);
});

it('aplanar un modelo conserva los colores por vértice', () => { const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(0.5), 3)); const p = flattenParts(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }))); expect(p[0].geometry.attributes.color.array[0]).toBe(0.5); });
it('quita un nodo de una escena de Godot sin tocar los demás', () => { const s = '[node name="A" type="Node3D"]\nx = 1\n\n[node name="Agua" parent="."]\ny = 2\n\n[node name="B" parent="."]\n'; const r = withoutNode(s, 'Agua'); expect(r).not.toContain('Agua'); expect(r).toContain('x = 1'); expect(r).toContain('name="B"'); });
