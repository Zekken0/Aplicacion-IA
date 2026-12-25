import test from 'node:test';
import assert from 'node:assert/strict';
import { escena, guion, conFundido, GUION } from '../web/js/suave.js';

test('la escena de Godot junta todos los niveles', () => {
  for (const n of [2, 3]) {
    const t = escena('Casa_1', n);
    for (let l = 0; l < n; l++) { assert.ok(t.includes(`path="Casa_1_LOD${l}.glb" id="${l}"`)); assert.ok(t.includes(`[node name="LOD${l}" parent="." instance=ExtResource("${l}")]`)); }
    assert.ok(!t.includes(`LOD${n}`));
  }
});
test('cada carpeta lleva su escena y el guion del fundido', () => {
  assert.deepEqual(Object.keys(conFundido('objetos/', 'Silla', 3)), ['objetos/Silla_juego.tscn', 'objetos/' + GUION]);
});
test('el guion conserva sus barras y no deja huecos de plantilla', () => {
  assert.ok(guion.includes('ALPHA = c.a;\\n\\tALPHA_SCISSOR_THRESHOLD'));
  assert.ok(!guion.includes('undefined') && !guion.includes('${'));
});
test('los cristales que importa Godot siguen siendo transparentes', () => assert.match(guion, /cristal := .*TRANSPARENCY_ALPHA_DEPTH_PRE_PASS/));
