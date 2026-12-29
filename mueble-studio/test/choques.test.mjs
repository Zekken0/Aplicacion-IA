import test from 'node:test';
import assert from 'node:assert/strict';
import { guion, escena } from '../web/js/suave.js';
import { guionCerca } from '../web/js/cerca.js';
import { DEF } from '../web/js/catalog.js';

const carga = { colision: true, caja: [0, 0, 0, 1, 1, 1], niveles: ['a_LOD0.glb', 'a_LOD1.glb'], salas: [], vanos: [], fotos: null };
test('la casa lleva sus colisiones siempre puestas, no solo de cerca', () => { const t = escena('a', 3, [], carga); assert.match(t, /path="a_colision\.glb" id="choca"/); assert.match(t, /\[node name="Colision" parent="\." instance=ExtResource\("choca"\)\]/); assert.ok(!escena('a', 3, [], { ...carga, colision: false }).includes('_colision')); });
test('al llegar la versión detallada no se repiten', () => assert.match(guionCerca, /has_node\("Colision"\)[^]*?StaticBody3D[^]*?c\.free\(\)/));
test('las capas de física se ponen solas para el personaje', () => { assert.match(guion, /@export_flags_3d_physics var capas := 0/); assert.match(guion, /node_added\.connect\(_nuevo\)/); assert.match(guion, /node_added\.disconnect\(_nuevo\)/); });
test('lo que se pisa en la entrada existe', () => { for (const t of ['escalones', 'tarima', 'porche']) assert.ok(DEF[t], t); });
