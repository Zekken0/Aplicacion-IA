// Escena de luz para Godot, a juego con el aspecto: sol con penumbra, cielo, oclusión ambiental y tono de imagen.
import { light } from './luz.js';
const COL = (c, a = 1) => `Color(${[1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(', ')}, ${a})`;
const RECETA = {
  Ilustrado: { ssao: 1.4, radio: 1, tono: 2, sat: 1.05, blando: .8, brillo: 1.15, resplandor: 0 },
  Realista: { ssao: 2.4, radio: 1.3, tono: 4, sat: 1.04, blando: .9, brillo: 1.35, resplandor: .25 },
  Estilizado: { ssao: 1.2, radio: 1.8, tono: 2, sat: 1.18, blando: 2.2, brillo: 1.2, resplandor: .4 },
  Toon: { ssao: 0, radio: 1, tono: 0, sat: 1.08, blando: 0, brillo: 1.1, resplandor: 0 },
  Cartoon: { ssao: 0, radio: 1, tono: 0, sat: 1.12, blando: 0, brillo: 1.15, resplandor: 0 },
};
/** Texto de ambiente.tscn. hora: la del proyecto. */
export function ambiente(aspecto, hora) {
  const q = RECETA[aspecto] || RECETA.Ilustrado, L = light(hora), d = [L.dir[0], L.dir[2], -L.dir[1]], n = Math.hypot(...d), z = d.map(v => v / n), k = Math.hypot(z[0], z[2]) || 1, x = [z[2] / k, 0, -z[0] / k], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], f = v => (Math.round(v * 1e4) / 1e4 || 0).toString(), m = [0, 1, 2].flatMap(i => [x[i], y[i], z[i]]).map(f).join(', ');
  return `[gd_scene format=3]

[sub_resource type="ProceduralSkyMaterial" id="cielo"]
sky_top_color = ${COL(L.cielo[0])}
sky_horizon_color = ${COL(L.cielo[1])}
ground_bottom_color = ${COL(L.cielo[2])}
ground_horizon_color = ${COL(L.cielo[1])}

[sub_resource type="Sky" id="sky"]
sky_material = SubResource("cielo")

[sub_resource type="Environment" id="amb"]
background_mode = 2
sky = SubResource("sky")
ambient_light_source = 3
ambient_light_sky_contribution = 0.85
ambient_light_color = ${COL('#fff4e6')}
ambient_light_energy = ${f(.55 + L.entorno * .8)}
reflected_light_source = 2
tonemap_mode = ${q.tono}
tonemap_exposure = ${f(q.tono === 4 ? 1.25 : 1)}
ssao_enabled = ${q.ssao > 0}
ssao_radius = ${f(q.radio)}
ssao_intensity = ${f(q.ssao)}
ssao_light_affect = 0.15
ssao_ao_channel_affect = 0.6
glow_enabled = ${q.resplandor > 0}
glow_intensity = ${f(q.resplandor)}
adjustment_enabled = true
adjustment_saturation = ${f(q.sat)}

[node name="Ambiente" type="Node3D"]

[node name="Entorno" type="WorldEnvironment" parent="."]
environment = SubResource("amb")

[node name="Sol" type="DirectionalLight3D" parent="."]
transform = Transform3D(${m}, 0, 12, 0)
light_color = ${COL(L.color)}
light_energy = ${f(Math.max(.08, L.fuerza / 2.6 * q.brillo))}
light_angular_distance = ${f(q.blando)}
shadow_enabled = true
shadow_bias = 0.04
shadow_normal_bias = 1.2
shadow_blur = ${f(q.blando ? 1.2 : .3)}
directional_shadow_mode = 2
directional_shadow_blend_splits = true
directional_shadow_max_distance = 70.0
`;
}
export const GUIA_AMBIENTE = 'Luz: arrastra ambiente.tscn a tu escena (una sola vez, y quita tu sol y tu WorldEnvironment) para tener el sol con sombras suaves, el cielo y la oclusión ambiental de la app. La oclusión de pantalla (SSAO) y la penumbra funcionan en Forward+; en Móvil y Compatibilidad se usan la oclusión que ya va en los materiales y en los rincones de la casa. Si tu juego va justo, baja «Light Angular Distance» del sol a 0. En la escena _juego.tscn, «Variación» regula el ruido que rompe la repetición de las texturas.';
