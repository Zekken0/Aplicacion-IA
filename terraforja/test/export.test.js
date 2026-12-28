import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { PRESETS } from '../src/core/generate.js';
import { SETS, replacement } from '../src/core/species.js';
import { makePortable } from '../src/export/portable.js';
import { waterShader, waterProps } from '../src/export/unity.js';
import { sunBasis, waterFiles } from '../src/export/godotMoments.js';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { flattenParts } from '../src/assets/importer.js';
import { toUnity, toUnreal } from '../src/core/coords.js';
import { partsToObj, flattenItems } from '../src/export/common.js';
import { transform3D } from '../src/export/godot.js';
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
it('la base del sol en Godot apunta al sol y es ortonormal', () => { const b = sunBasis(30, 90), z = [b[2], b[5], b[8]]; expect(z[0]).toBeCloseTo(Math.cos(Math.PI / 6)); expect(z[1]).toBeCloseTo(0.5); expect(new THREE.Matrix3().set(...b).determinant()).toBeCloseTo(1); });
it('todas las plantas de los ambientes existen y las antiguas tienen sustituta', () => {
  const L = JSON.parse(readFileSync(new URL('../public/herramientas/lista.json', import.meta.url))), C = JSON.parse(readFileSync(new URL('../public/catalogo.json', import.meta.url))), ok = (r) => { const [a, b, c] = r.split(':'); return a === 'gen' ? !!L[b === 'modelo' ? 'arboles' : 'cesped'][c] : C.models.some((m) => m.id === b); };
  for (const s of Object.values(SETS)) for (const r of [...s.realista, ...s.estilizado]) expect(ok(r), r).toBe(true);
  for (const k of ['tree_palm', 'tree_pineTallA', 'tree_oak', 'plant_bush', 'flower_redA', 'rock_largeA', 'pino', 'risco']) expect(ok(replacement(k)), k).toBe(true); expect(PRESETS.every((p) => !p.trees || SETS[p.trees])).toBe(true);
});

it('hay un control para cada ajuste de árboles, plantas y agua', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url))), A = read('herramientas/ajustes.json');
  for (const k of ['modelo', 'cesped']) { const have = new Set(A[k].secciones.flatMap((s) => s.campos.map((c) => c.k))); for (const v of A[k].valores) for (const n of Object.keys(v)) { const b = n.replace(/\.[rgb]$/, ''); if (!['seed', 'edits'].includes(b) && !/^(crownLeft|crownRight|trunkBend)\d/.test(b)) expect(have.has(b), `${k}: ${b}`).toBe(true); } }
  const W = read('entorno/agua.json'), have = new Set(read('entorno/agua_ajustes.json').flatMap((s) => s.campos.map((c) => c.k))); for (const [n, v] of Object.entries(W)) expect(Object.keys(v).filter((k) => !have.has(k)), n).toEqual([]);
});

it('los cambios del agua llegan a Godot y a Unity', () => {
  const f = new Map([['agua_material.tres', 'shader_parameter/clarity = 5.0\nshader_parameter/deep_color = Color(0, 0, 0, 1.0)\n'], ['bajo_el_agua_material.tres', 'shader_parameter/under_visibility = 16.0\n'], ['salpicadura_material.tres', 'shader_parameter/clarity = 5.0\n'], ['agua.tscn', '[ext_resource path="res://entorno/agua_material.tres" id="2"]\nolas = 0.15\n']].map(([k, v]) => [`godot/entorno/${k}`, v])), v = { clarity: 9, deep_color: ['c', 0.5, 0.25, 0], under_visibility: 3, olas: 1 };
  const o = new Map(waterFiles(f, v, 'res://m/agua')); expect(o.get('agua_material.tres')).toContain('clarity = 9\nshader_parameter/deep_color = Color(0.5, 0.25, 0, 1.0)'); expect(o.get('bajo_el_agua_material.tres')).toContain('= 3'); expect(o.get('agua.tscn')).toBe('[ext_resource path="res://m/agua/agua_material.tres" id="2"]\nolas = 1\n');
  expect(waterShader('\t\tclarity ("Transparencia (m)", Range(0.1, 30.0)) = 5.0\n\t\tdeep_color ("Color", Color) = (0, 0, 0, 1.0)\n', v)).toBe('\t\tclarity ("Transparencia (m)", Range(0.1, 30.0)) = 9\n\t\tdeep_color ("Color", Color) = (0.5, 0.25, 0, 1.0)\n');
});

it('en Unity el rumbo del agua se refleja con el mapa', () => { const p = waterProps({ flow_direction: 30, wave_direction: 10, deep_color: ['c', 0, 0.5, 1] }); expect(p.find((x) => x.nombre === 'flow_direction').v).toEqual([-30]); expect(p.find((x) => x.nombre === 'deep_color')).toEqual({ nombre: 'deep_color', color: true, v: [0, 0.5, 1, 1] }); });
it('guardar y abrir conserva cada zona de agua con sus ajustes', async () => {
  const { packProject, unpackProject } = await import('../src/project.js'), { Terrain } = await import('../src/core/terrain.js'), { ENV_DEFAULT } = await import('../src/core/moments.js'), { GRASS_DEFAULT } = await import('../src/core/grass.js');
  const a = { id: 'agua:1', name: 'Lago', kind: 'water', refs: {}, scale: 1, zone: { seed: [1, 2], level: 3 }, water: { estilo: 'Río', propia: { Río: { flow_speed: 4 } } } }, env = ENV_DEFAULT(); env.alrededores.tipo = 'montanas'; env.momentos[1].values.ajustes = { cielo: { cloud_speed: 7, cloud_color: ['c', 1, 0, 0.5] }, clima: { viento_fuerza: 3 }, capasNuevas: 1 }; const skies = new Map([['Día despejado|', { hdr: new Uint8Array([1, 2]), scene: 's', entorno: 'e', tiempo: 't' }]]);
  const d = unpackProject(packProject({ name: 'x', terrain: new Terrain(128, 129), layers: [], assets: new Map([[a.id, a]]), objects: new Map([['o1', { id: 'o1', asset: a.id, p: [0, 3, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }]]), env, grass: { ...GRASS_DEFAULT }, nextId: 2, skies }));
  expect(d.env.momentos[1].values.ajustes).toEqual(env.momentos[1].values.ajustes); expect(d.skies.get('Día despejado|')).toMatchObject({ entorno: 'e', tiempo: 't' });
  expect(d.assets.get(a.id)).toMatchObject({ zone: a.zone, water: a.water }); expect(d.env.alrededores).toEqual(env.alrededores);
});

describe('mapas de Godot que se pueden mover', () => {
  const b = 'res://mapas/M', f = new Map([['mapa.tscn', '[gd_scene format=3 uid="uid://abc"]\n[ext_resource type="Script" uid="uid://x" path="res://mapas/M/mapa.gd" id="1"]\n[ext_resource type="PackedScene" path="res://construcciones/rocas.tscn" id="2"]\n[ext_resource type="PackedScene" path="res://casas/mia.tscn" id="3"]\nclima = "res://mapas/M/ambiente/1_clima.tscn"\n'], ['mapa.gd', 'extends Node\n'], ['ambiente/1_clima.tscn', '[ext_resource path="res://entorno/clima/clima.gd" id="1"]'], ['raiz:entorno/clima/clima.gd', new TextEncoder().encode('class_name Clima\nextends Node\n')], ['raiz:entorno/clima/clima.gd.uid', 'uid://z'], ['raiz:construcciones/rocas.tscn', '[ext_resource path="res://construcciones/r.glb" id="1"]'], ['raiz:construcciones/r.glb', new Uint8Array([1])], ['raiz:construcciones/r.glb.import', '[remap]\nimporter="scene"\nuid="uid://q"\npath="res://.godot/x"\n\n[deps]\nsource_file="res://construcciones/r.glb"\n\n[params]\na=1\n']]);
  const o = makePortable(f, b);
  it('todo queda dentro de la carpeta y con rutas relativas', () => {
    expect([...o.keys()].some((k) => k.startsWith('raiz:') || k.endsWith('.uid'))).toBe(false); const m = o.get('mapa.tscn'); expect(m).toContain('path="mapa.gd"'); expect(m).toContain('path="construcciones/rocas.tscn"'); expect(m).toContain('clima = "ambiente/1_clima.tscn"'); expect(m).not.toContain('uid://');
    expect(o.get('ambiente/1_clima.tscn')).toContain('path="../entorno/clima/clima.gd"'); expect(o.get('construcciones/rocas.tscn')).toContain('path="r.glb"'); expect(o.get('entorno/clima/clima.gd')).toBe('extends Node\n');
  });
  it('los prefabs del propio juego conservan su ruta', () => expect(o.get('mapa.tscn')).toContain('path="res://casas/mia.tscn"'));
  it('los .import conservan solo sus ajustes', () => expect(o.get('construcciones/r.glb.import')).toBe('[remap]\nimporter="scene"\n\n[params]\na=1\n'));
});
